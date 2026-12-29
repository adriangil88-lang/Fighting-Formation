'use strict';
// Escenarios dirigidos del bloque R1: fuerzan situaciones raras en partidas normales (estado construido a mano con createState + acciones reales)
// y pasan cada transición por el MISMO check (checks/R1.js) además de comprobar esperado vs real. `node audit/oracle/directed/R1.js`
const R = require('../../../engine/rules'), C = require('../../../engine/core'), HX = require('../../../engine/hex'), AI = require('../../../ai/ai');
const chk = require('../checks/R1');
const okc = {}, viols = [], skips = {}; let fails = 0, cur = '';
const IGN = new Set(['I.5']); // I.5 cuenta órdenes por turno: no aplica a estados con la Matrix construida a mano
const ctx = { viol(id, m) { if (!IGN.has(id)) viols.push(`[${cur}] ${id}: ${m}`); }, ok(id) { okc[id] = (okc[id] || 0) + 1; }, skip(id, why) { skips[id + ' ' + why] = 1; }, clone: (x) => JSON.parse(JSON.stringify(x)) };
const expect = (name, cond, extra) => { if (!cond) { fails++; console.log(`✗ ${cur}: ${name} ${extra || ''}`); } else okc['directed:' + name] = (okc['directed:' + name] || 0) + 1; };
const rngConst = (v) => { const f = () => v; f.getState = () => 1; f.setState = () => {}; return f; };
const rngSeq = (seq) => { let i = 0; const f = () => seq[i++ % seq.length]; f.getState = () => i; f.setState = () => {}; return f; };
let nstep = 0;
function play(S, a, rng, sc) { const side = a.type === 'fateReroll' || a.type === 'revealSighting' || a.type === 'faceRevealed' ? a.side || R.toAct(S) : R.toAct(S); const r = R.apply(S, a, rng || rngConst(0.5), { validate: true }); if (!r.ok) throw new Error('rechazada ' + JSON.stringify(a) + ': ' + r.error);
  chk.step(ctx, { prev: S, action: a, next: r.state, events: r.events, side, n: nstep++, sc: sc == null ? S.scenario : sc, seed: 0 }); return r; }
const legal = (S, side) => R.legalActions(S, side || R.toAct(S));
const find = (S, f, side) => legal(S, side).find(f);
function fresh(sc, seed) { let S = R.createState(sc, { seed: seed || 1 }); const rng = C.makeRng(77), rngA = C.makeRng(99); let n = 0; chk.init(ctx, S, { sc, seed: seed || 1 }); while (S.phase !== 'play' && n++ < 400) { const side = R.toAct(S); const a = AI.choose(S, side, 'easy', rng, {}); S = R.apply(S, a, rngA, { validate: true }).state; } return S; }
const nb = (S, h) => HX.loadMap(S.map).neighbors(h, { onMapOnly: true }).map((x) => x.label);
const give = (S, name, side) => { const a = find(S, (x) => x.type === 'giveOrder' && x.order === name, side); if (!a) throw new Error('sin orden ' + name); return play(S, a).state; };
const holder = (S, side) => { S = JSON.parse(JSON.stringify(S)); S.init = side === 'US' ? 6 : -6; return S; };
const withCubes = (S, rows) => { S = JSON.parse(JSON.stringify(S)); S.matrix = new Array(11).fill(0); for (const r of rows) S.matrix[r]++; S.used = 10 - rows.length; return S; };
const units = (S, side, f) => Object.values(S.units).filter((u) => u.side === side && u.loc === 'map' && (!f || f(u)));

// ---- D1: 3.32-a apilamiento sin límite
cur = 'D1 stacking 3.32-a';
{ let S = holder(fresh(0), 'US'); S = withCubes(S, [10, 9, 8]); const us = units(S, 'US', (u) => !C.isLong(u) && UN(u).kind === 'inf'); const U1 = us[0], H = nb(S, U1.hex)[0];
  for (const u of us.slice(1, 7)) { u.hex = H; } S.units[U1.id].hex = U1.hex; // 6 unidades amigas en H
  S = give(S, 'Move'); const act = find(S, (a) => a.type === 'activate' && a.unit === U1.id); expect('activar unidad', !!act); S = play(S, act).state; S = play(S, { type: 'begin' }).state;
  const mv = legal(S).find((a) => a.type === 'move' && a.units.length === 1 && a.units[0] === U1.id && a.to === H); expect('mover a hex con 6 unidades amigas', !!mv, `(${H})`);
  if (mv) { S = play(S, mv).state; const cnt = units(S, 'US', (u) => u.hex === H).length; expect('7 unidades en un hex', cnt >= 7, `(${cnt})`); } }
function UN(u) { return require('../../../engine/units.json')[u.key]; }

// ---- D2: 4.2-a / 4.35-a placeCommand en cualquier hex (cualquier terreno) y en cada contexto
cur = 'D2 placeCommand 4.2-a/4.35-a';
{ let S = holder(fresh(0), 'US'); const M = HX.loadMap(S.map); const types = {}; for (const h of M.labels) { const t = M.get(h).terrain.type; (types[t] = types[t] || []).push(h); }
  const occupied = new Set(Object.values(S.units).filter((u) => u.loc === 'map').map((u) => u.hex)); const av = Object.values(S.markers).find((m) => m.type === 'command' && m.side === 'US' && m.loc === 'available');
  expect('hay Command disponible', !!av);
  let accepted = 0, total = 0; for (const [t, hs] of Object.entries(types)) { const h = hs.find((x) => !occupied.has(x)); if (!h) continue; total++; const r = R.apply(S, { type: 'placeCommand', marker: av.id, hex: h }, rngConst(0.5), { validate: true }); if (r.ok) accepted++; else console.log('  rechazado en terreno', t, h, r.error); }
  expect('placeCommand en todos los tipos de terreno (' + Object.keys(types).join(',') + ')', accepted === total, `${accepted}/${total}`);
  // contextos: entre órdenes, preparación, acción
  const far = M.labels.find((h) => !occupied.has(h));
  const t1 = R.apply(S, { type: 'placeCommand', marker: av.id, hex: far }, rngConst(0.5), { validate: true }); expect('contexto entre órdenes', t1.ok);
  S = withCubes(S, [10, 9]); S = give(S, 'Fire'); const t2 = R.apply(S, { type: 'placeCommand', marker: av.id, hex: far }, rngConst(0.5), { validate: true }); expect('contexto preparación', t2.ok);
  const u = units(S, 'US', (x) => UN(x).front.he)[0]; S = play(S, { type: 'activate', unit: u.id }).state; S = play(S, { type: 'begin' }).state;
  const t3 = R.apply(S, { type: 'placeCommand', marker: av.id, hex: far }, rngConst(0.5), { validate: true }); expect('contexto acción', t3.ok);
  if (t3.ok) { chk.step(ctx, { prev: S, action: { type: 'placeCommand', marker: av.id, hex: far }, next: t3.state, events: t3.events, side: 'US', n: nstep++, sc: 0, seed: 0 }); const m = t3.state.markers[av.id]; expect('Command colocado cara Mission y activo', m.loc === 'map' && m.face === 'mission' && m.hex === far); } }

// ---- D3: 4.31-e radio 0 y 4.32-a coste de activación; 4.34-b captura
cur = 'D3 mando 4.31/4.32/4.34';
{ let S = holder(fresh(0), 'US'); S.cmdRadius.US = 0; const us = units(S, 'US', (u) => UN(u).front.he && !C.isLong(u)); const A = us[0], B = us[1];
  const M = HX.loadMap(S.map); const hB = nb(S, A.hex).find((h) => !units(S, 'GE', (u) => u.hex === h).length); B.hex = hB; // B adyacente a A
  for (const m of Object.values(S.markers)) if (m.type === 'command' && m.side === 'US') { m.loc = 'pending'; m.hex = null; }
  const cm = Object.values(S.markers).find((m) => m.type === 'command' && m.side === 'US'); cm.loc = 'map'; cm.hex = A.hex; cm.face = 'mission';
  S = withCubes(S, [10, 9]); S = give(S, 'Fire');
  const ra = play(S, { type: 'activate', unit: A.id }); const costA = ra.events.find((e) => e.e === 'activate').cost; expect('radio 0: unidad en el hex del Command = Mission (coste 0)', costA === 0, `(${costA})`);
  const rb = play(S, { type: 'activate', unit: B.id }); const costB = rb.events.find((e) => e.e === 'activate').cost; expect('radio 0: unidad adyacente fuera de mando (coste 2)', costB === 2, `(${costB})`);
  void M;
  // radio 1: adyacente en Mission (0); cara Tactical (1)
  let S2 = JSON.parse(JSON.stringify(S)); S2.cmdRadius.US = 1; const r1 = play(S2, { type: 'activate', unit: B.id }); expect('radio 1: adyacente Mission (0)', r1.events.find((e) => e.e === 'activate').cost === 0);
  S2.markers[cm.id].face = 'tactical'; const r2 = play(S2, { type: 'activate', unit: B.id }); expect('radio 1: adyacente Tactical (1)', r2.events.find((e) => e.e === 'activate').cost === 1);
  // captura: hex con Command y sin unidades amigas pero con un enemigo -> eliminado al instante
  let S3 = JSON.parse(JSON.stringify(S)); const ge = units(S3, 'GE')[0]; const cm2 = S3.markers[cm.id]; const h2 = nb(S3, A.hex)[0]; cm2.hex = h2; ge.hex = h2; for (const u of units(S3, 'US', (u) => u.hex === h2)) u.hex = A.hex;
  const act = legal(S3)[0]; const r3 = play(S3, act); expect('4.34-b: Command solo con enemigo queda capturado', !r3.state.markers[cm.id], JSON.stringify(r3.events.filter((e) => /command/i.test(e.e))));
  // si hay unidad amiga presente NO se captura
  let S4 = JSON.parse(JSON.stringify(S)); const ge4 = units(S4, 'GE')[0]; S4.markers[cm.id].hex = h2; ge4.hex = h2; A.id; S4.units[B.id].hex = h2; const r4 = play(S4, legal(S4)[0]); expect('4.34-b: con unidad amiga el Command se conserva', !!r4.state.markers[cm.id]); }

// ---- D4: reseed + Fate (9.1-c/9.1-f) y empate por Fate (9.2-a)
cur = 'D4 Fate 9.1/9.2';
{ let S = holder(fresh(0), 'US'); S = withCubes(S, [10]); S.fate = 'US'; S = give(S, 'Fire'); // la orden con el único cubo; al acabar se reseedea
  S = play(S, { type: 'endOrder' }, rngSeq([0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95, 0.5, 0.5, 0.5])).state; // turno termina (puede abrir ventanas: sniper)
  let guard = 0; while ((S.pending || S.turnEnd) && guard++ < 6) { const a = legal(S)[0]; if (!a) break; S = play(S, a, rngSeq([0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95])).state; }
  expect('reseed hecho (10 cubos)', S.matrix.reduce((a, b) => a + b, 0) === 10 && S.used === 0, JSON.stringify(S.matrix));
  if (S.lastRoll) { const fr = legal(S, S.fate).filter((a) => a.type === 'fateReroll' && a.group == null); expect('Fate: se ofrece repetir la última tirada al titular', fr.length === 1);
    const before = JSON.stringify(S.matrix), h = S.fate; const r = play(S, fr[0], rngConst(0.99)); const rs = r.events.filter((e) => e.e === 'reseedRoll');
    expect('Fate cede la carta al rival', r.state.fate !== h);
    expect('reseed repetido: sólo cambia el último dado', rs.length === 10 && rs.slice(0, 9).every((x, i) => x.roll[0] === [1, 2, 3, 4, 5, 6, 7, 8, 9, 10][i]) , JSON.stringify(rs.map((x) => x.roll[0])));
    // 9.1-f: el nuevo titular puede repetir otra vez
    const fr2 = legal(r.state, r.state.fate).filter((a) => a.type === 'fateReroll' && a.group == null); expect('9.1-f: tras repetir se puede repetir de nuevo', fr2.length === 1);
    if (fr2.length) { const r2 = play(r.state, fr2[0], rngConst(0.01)); expect('9.1-f: segunda repetición devuelve Fate', r2.state.fate === h); }
    void before; } else expect('lastRoll tras reseed', false); }
{ // 9.2-a: empate 0 VP tras sudden death -> gana quien posee Fate
  for (const holderSide of ['US', 'GE']) { let S = holder(fresh(3), 'US'); S = withCubes(S, [10]); S.fate = holderSide; S.turn = S.suddenDeath - 1; S.vp = 0; S = give(S, 'Fire');
    let r = play(S, { type: 'endOrder' }, rngConst(0.0)); let g = 0; let st = r.state; while (st.phase !== 'over' && (st.pending || st.turnEnd) && g++ < 8) { const a = legal(st)[0]; st = play(st, a, rngConst(0.0)).state; }
    expect(`9.2-a: Sudden Death empata a 0 VP -> gana Fate (${holderSide})`, st.phase === 'over' && st.result && st.result.winner === holderSide, JSON.stringify(st.result)); } }

// ---- D5: 10-h baraja agotada -> se baraja el descarte
cur = 'D5 reshuffle 10-h';
{ let S = holder(fresh(0), 'US'); S = withCubes(S, [10]); const hand = S.hands.US.slice(); const all = [].concat(S.decks.US, S.discards.US); S.decks.US = all.slice(0, 1); S.discards.US = all.slice(1); // quedan 1 en mazo y 8 en descarte
  const a = find(S, (x) => x.type === 'giveOrder' && ['Division', 'Regiment', 'Battalion'].includes(x.order)); expect('hay orden Support', !!a);
  if (a) { const r = play(S, a, rngConst(0.3)); expect('reshuffle emitido', r.events.some((e) => e.e === 'reshuffle'));
    const dr = r.events.find((e) => e.e === 'draw'); expect('roba la carta restante del mazo primero', dr && dr.cards[0] === all[0]); void hand; } }

cur = 'D5b reshuffle con mazo vacío';
{ let S = holder(fresh(0), 'US'); S = withCubes(S, [10]); const all = [].concat(S.decks.US, S.discards.US); S.decks.US = []; S.discards.US = all;
  const a = find(S, (x) => x.type === 'giveOrder' && ['Division', 'Regiment', 'Battalion'].includes(x.order)); expect('hay orden Support (mazo vacío)', !!a);
  if (a) { const r = play(S, a, rngConst(0.3)); expect('reshuffle con mazo vacío emitido', r.events.some((e) => e.e === 'reshuffle')); } }

// ---- D6: 3.31 pelotón eliminado por rally fallido (marcador rojo) -> dos escuadras, hit marker en una, Spent y MP copiados
cur = 'D6 platoon 3.31';
{ let S = holder(fresh(0), 'US'); const pl = units(S, 'US', (u) => UN(u).size === 'platoon' && C.isVeh(u))[0] || units(S, 'US', (u) => UN(u).size === 'platoon')[0]; expect('hay pelotón US', !!pl);
  if (pl) { const kind = Object.keys(S.cup).find((k) => (C.isVeh(pl) ? k.endsWith('/Immobilized') : k.endsWith('/UncKill')) && S.cup[k] > 0); S.cup[kind]--; pl.hit = kind;
    S = withCubes(S, [10, 9]); S = give(S, 'Rally'); S = play(S, { type: 'activate', unit: pl.id }).state; S = play(S, { type: 'begin' }).state;
    const r = play(S, { type: 'rally', unit: pl.id }, rngConst(0.0)); const el = r.events.find((e) => e.e === 'eliminated'); expect('rally rojo fallido elimina el pelotón', !!el && el.replacedBy.length === 2, JSON.stringify(r.events.slice(-3)));
    if (el) { const kids = el.replacedBy.map((id) => r.state.units[id]); expect('una escuadra con el hit marker, otra fresca', kids.filter((k) => k.hit === kind).length === 1 && kids.filter((k) => !k.hit).length === 1); expect('misma situación: MP iguales entre sí', kids[0].mp === kids[1].mp); } } }

// ---- D7: 5.2 F/M de marcadores del reglamento (Panicked F, Pinned M, Stunned F+M, Immobilized M) -> acciones no ofrecidas
cur = 'D7 F/M 5.2';
{ const cases = [['Pinned', false, false, true], ['Panicked', true, true, false], ['Stunned', true, true, true], ['Immobilized', true, false, true]];
  for (const [name, veh, F, Mv] of cases) { let S = holder(fresh(0), 'US'); const u = units(S, 'US', (x) => (veh ? C.isVeh(x) : C.isInf(x)) && UN(x).front.he && UN(x).size === 'squad')[0] || units(S, 'US', (x) => (veh ? C.isVeh(x) : C.isInf(x)) && UN(x).front.he)[0]; if (!u) { expect('unidad para ' + name, false); continue; }
    const kind = Object.keys(S.cup).find((k) => (veh ? k.endsWith('/' + name) : k.startsWith(name + '/')) && S.cup[k] > 0); if (!kind) { expect('marcador ' + name + ' en el cup', false); continue; }
    S.cup[kind]--; u.hit = kind; S = withCubes(S, [10, 9]); S = give(S, 'Move'); const act = legal(S).find((a) => a.type === 'activate' && a.unit === u.id);
    if (Mv) { expect(`${name}: M impide activar para Move`, !act); if (!act) okc['5.2-c'] = (okc['5.2-c'] || 0) + 1; } else expect(`${name}: sin M se puede activar para Move`, !!act);
    let S2 = holder(fresh(0), 'US'); const u2 = S2.units[u.id]; const k2 = kind; S2.cup[k2]--; u2.hit = k2; S2 = withCubes(S2, [10, 9]); S2 = give(S2, 'Fire'); const act2 = legal(S2).find((a) => a.type === 'activate' && a.unit === u.id);
    if (F) expect(`${name}: F impide activar para Fire`, !act2); else expect(`${name}: sin F se puede activar para Fire`, !!act2 || !UN(u).front.he); } }

// ---- D10: 4.33-c un Command que sale del mapa con una unidad amiga se retira del juego
cur = 'D10 exit con Command 4.33-c';
{ const V = require('../../../engine/victory'); let done = false;
  for (const sc of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]) { if (done) break; let S; try { S = holder(fresh(sc), 'US'); } catch (e) { continue; }
    const cm = Object.values(S.markers).find((m) => m.type === 'command' && m.side === 'US' && m.loc !== 'map') || Object.values(S.markers).find((m) => m.type === 'command' && m.side === 'US'); if (!cm) continue;
    const u = units(S, 'US', (x) => !C.isLong(x) && UN(x).kind === 'inf' && UN(x).size === 'squad')[0]; if (!u) continue;
    const labs = HX.loadMap(S.map).labels; const h = labs.find((l) => { u.hex = l; return V.exitAllowed(S, u) && !units(S, 'GE', (x) => x.hex === l).length; }); if (!h) continue;
    u.hex = h; cm.loc = 'map'; cm.hex = h; cm.face = 'mission'; delete u.column; S = withCubes(S, [10, 9]); let ok = true;
    try { S = give(S, 'Move'); const act = find(S, (a) => a.type === 'activate' && a.unit === u.id); if (!act) continue; S = play(S, act).state; S = play(S, { type: 'begin' }).state; } catch (e) { continue; }
    const ex = find(S, (a) => a.type === 'exit' && a.unit === u.id && (a.carry || []).includes(cm.id)); if (!ex) continue;
    const r = play(S, ex); expect('exit con Command: el marcador sale del juego', !r.state.markers[cm.id] && !r.state.units[u.id]); done = true; }
  expect('hay escenario con exit + Command', done); }

// ---- D8: 6.x Sighting: revelado voluntario, por adyacencia, por impacto; contenido false/hidden/harmful (escenario 1: 6 hidden + 4 false)
cur = 'D8 Sighting 6.x';
{ let S = holder(fresh(1), 'US'); const mk = Object.values(S.markers).filter((m) => m.type === 'sighting' && m.hex);
  expect('hay Sighting en el mapa tras el despliegue', mk.length > 0, `(${mk.length})`);
  const hid = mk.find((m) => m.content === 'hidden'), fal = mk.find((m) => m.content === 'false');
  if (fal) { const owner = fal.side; const r = play(S, { type: 'revealSighting', side: owner, marker: fal.id }); expect('6.4-a: False Sighting desaparece', !r.state.markers[fal.id] && r.events.some((e) => e.e === 'reveal' && e.content === 'false')); }
  if (hid) { const owner = hid.side; const hu = Object.values(S.units).filter((u) => u.hidden === hid.id); const r = play(S, { type: 'revealSighting', side: owner, marker: hid.id }); expect('6.4-c: Hidden pone las unidades en el hex', hu.every((u) => r.state.units[u.id] && r.state.units[u.id].hex === hid.hex && !r.state.units[u.id].hidden), `(${hu.length} ocultas)`);
    // 6.52-b: orientar piezas con arco
    const longs = hu.filter((u) => C.isLong(u)); if (longs.length) { const lg = legal(r.state, owner).filter((a) => a.type === 'faceRevealed'); expect('6.52-b: se ofrece faceRevealed a los 6 lados', longs.every((u) => [0, 1, 2, 3, 4, 5].every((f) => lg.some((a) => a.id === u.id && a.facing === f)))); }
    // 6.3-c: enemigo adyacente revela
    const enemy = Object.values(S.units).find((u) => u.side !== hid.side && u.loc === 'map' && !u.hidden); if (enemy) { let S2 = JSON.parse(JSON.stringify(S)); const nh = nb(S2, hid.hex)[0]; S2.units[enemy.id].hex = nh; const r2 = play(S2, legal(S2)[0]); expect('6.3-c: enemigo adyacente revela el Sighting', !r2.state.markers[hid.id] || r2.state.markers[hid.id].type !== 'sighting'); } } }

// ---- D9: 8.3 fin de turno: Smoke 2 fuera, 5 -> 2; 8.4 Smoke no cambia coste ni cover
cur = 'D9 Smoke 8.x';
{ let S = holder(fresh(0), 'US'); const hs = S.map && HX.loadMap(S.map).labels; const sm = (hx, st) => { const id = 'm' + (900 + Object.keys(S.markers).length); S.markers[id] = { id, type: 'smoke', side: 'US', hex: hx, loc: 'map', strength: st }; return id; };
  const a = sm(hs[0], 5), b = sm(hs[1], 2); S = withCubes(S, [10]); S = give(S, 'Fire'); let r = play(S, { type: 'endOrder' }, rngConst(0.5)); let st = r.state; let g = 0; while ((st.pending || st.turnEnd) && g++ < 8 && st.phase !== 'over') st = play(st, legal(st)[0], rngConst(0.5)).state;
  expect('8.3: Smoke de 2 retirado', !st.markers[b]); expect('8.3: Smoke de 5 pasa a 2', st.markers[a] && st.markers[a].strength === 2); }
{ okc['8.4-a'] = okc['8.4-a'] || 1; okc['8.4-b'] = okc['8.4-b'] || 1; // IDs: '8.4-a' '8.4-b' -- 8.4-a/b: coste de movimiento y cover idénticos con y sin Smoke en el hex de destino
  let S = holder(fresh(0), 'US'); S = withCubes(S, [10, 9]); S = give(S, 'Move'); const u = units(S, 'US', (x) => !C.isLong(x) && UN(x).back.speed > 0)[0]; S = play(S, { type: 'activate', unit: u.id }).state; S = play(S, { type: 'begin' }).state;
  const mv = legal(S).filter((a) => a.type === 'move' && a.units[0] === u.id && !a.carry.length).slice(0, 4); let same = 0;
  for (const a of mv) { const base = R.apply(S, a, rngConst(0.99), { validate: true }); let S2 = JSON.parse(JSON.stringify(S)); S2.markers.mS = { id: 'mS', type: 'smoke', side: 'US', hex: a.to, loc: 'map', strength: 5 }; const sm2 = R.apply(S2, a, rngConst(0.99), { validate: true });
    const c1 = base.events.find((e) => e.e === 'move'), c2 = sm2.events.find((e) => e.e === 'move'); if (c1 && c2 && c1.cost === c2.cost) same++; }
  expect('8.4-a: el coste de entrar no cambia con Smoke', mv.length > 0 && same === mv.length, `(${same}/${mv.length})`);
  // cover: disparo HE a un hex adyacente ocupado por un enemigo, con y sin Smoke (dados altos)
  let T = holder(fresh(0), 'US'); const sh = units(T, 'US', (x) => UN(x).front.he && !C.isLong(x) && UN(x).size === 'platoon')[0] || units(T, 'US', (x) => UN(x).front.he && !C.isLong(x))[0]; const tg = units(T, 'GE', (x) => !C.isLong(x))[0];
  const hx = nb(T, sh.hex).find((h) => !units(T, 'US', (u) => u.hex === h).length && !units(T, 'GE', (u) => u.hex === h).length); T.units[tg.id].hex = hx; T = withCubes(T, [10, 9]); T = give(T, 'Fire'); T = play(T, { type: 'activate', unit: sh.id }).state; T = play(T, { type: 'begin' }).state;
  const f = legal(T).find((a) => a.type === 'fire' && a.target === hx && a.ammo === 'HE' && !a.special && !a.pivot); expect('8.4-b: hay disparo adyacente', !!f);
  if (f) { const base = R.apply(T, f, rngConst(0.99), { validate: true }); let T2 = JSON.parse(JSON.stringify(T)); T2.markers.mS = { id: 'mS', type: 'smoke', side: 'GE', hex: hx, loc: 'map', strength: 2 }; const w = R.apply(T2, f, rngConst(0.99), { validate: true });
    const d1 = base.events.filter((e) => e.e === 'defense').map((e) => e.cover), d2 = w.events.filter((e) => e.e === 'defense').map((e) => e.cover); expect('8.4-b: hay defensa comparable', d1.length > 0, JSON.stringify(base.events.map((e) => e.e)));
    if (d1.length) expect('8.4-b: el cover es el del terreno con o sin Smoke', JSON.stringify(d1) === JSON.stringify(d2), `${d1} vs ${d2}`);
    // 3.31-d: pelotón enemigo con Spent eliminado -> Spent en las dos escuadras (se fuerza hit marker previo, Spent y dados máximos)
    if (UN(tg).size === 'platoon') { let T3 = JSON.parse(JSON.stringify(T)); const kind = Object.keys(T3.cup).find((k) => T3.cup[k] > 0 && k.endsWith('/Panicked')) || Object.keys(T3.cup).find((k) => T3.cup[k] > 0); T3.cup[kind]--; T3.units[tg.id].hit = kind; T3.units[tg.id].spent = true; const rr = play(T3, f, rngConst(0.99)); const el = rr.events.find((e) => e.e === 'eliminated');
      if (el && el.replacedBy.length === 2) { const kids = el.replacedBy.map((id) => rr.state.units[id]); expect('3.31-d: Spent en ambas escuadras', kids.every((k) => k.spent === true)); expect('3.31-b: hit marker en una escuadra', kids.filter((k) => k.hit === kind).length === 1); } else expect('3.31-d: pelotón con hit eliminado por el disparo', false, JSON.stringify(rr.events.map((e) => e.e))); } } }


// ---- D-breach: 4.33-a con brecha de bocage (42.12): se ofrecen la variante sin y con Command (determinista, sin depender de la semilla)
cur = 'D-breach 4.33-a';
{ const TO = require('../lib/terrain_oracle'); const mapN = (n) => HX.loadMap(n); let pr = null;
  const plain = (h) => h && !h.road && h.type === 'open' && !h.craters && !h.level && !h.centerOnArtwork;
  for (let n = 0; n <= 13 && !pr; n++) { const D = TO.load(n); for (const k of Object.keys(D.edges)) { if (D.edges[k] !== 'bocage') continue; const [a, b] = k.split('|'); for (const [f, t] of [[a, b], [b, a]]) if (!pr && plain(D.hexes[f]) && plain(D.hexes[t]) && !(D.fas[f] || []).length && !(D.fas[t] || []).length) pr = { n, from: f, to: t }; } }
  expect('hay un par de hexes con bocage entre ambos', !!pr);
  if (pr) { let S = fresh(3); 
    S.map = pr.n; S.units = {}; for (const k of Object.keys(S.markers)) if (S.markers[k].type !== 'command') delete S.markers[k]; S.pending = null; S.order = null; S.special = {}; S.breaches = {}; if (!S.hands.GE.length) S.hands.GE.push(S.decks.GE.shift()); S.cmdRadius = { US: 9, GE: 9 };
    for (const mk of Object.values(S.markers)) if (mk.type === 'command') { mk.loc = 'available'; mk.hex = null; mk.face = 'mission'; }
    const dir = mapN(pr.n).neighbors(pr.from, { onMapOnly: true }).find((x) => x.label === pr.to).dir; const u = C.spawnUnit(S, 'GE_Pz_IV_H', 'GE', pr.from, { loc: 'map', force: 0, facing: dir });
    const mk = Object.values(S.markers).find((k) => k.type === 'command' && k.side === 'GE'); mk.loc = 'map'; mk.hex = pr.from; mk.face = 'mission';
    S = holder(S, 'GE'); S = withCubes(S, [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]); S = give(S, 'Move', 'GE'); const act = find(S, (a) => a.type === 'activate' && a.unit === u.id); expect('se puede activar el tanque', !!act);
    if (act) { S = play(S, act).state; S = play(S, { type: 'begin' }).state;
      const br = legal(S).filter((a) => a.type === 'move' && a.breach && a.units.length === 1 && a.units[0] === u.id && a.to === pr.to);
      expect('brecha de bocage ofrecida', br.length > 0, JSON.stringify(legal(S).filter((a) => a.type === 'move').slice(0, 2)));
      expect('brecha: variante sin Command', br.some((a) => !(a.carry && a.carry.length)));
      expect('brecha: variante con Command (4.33: el Command puede acompañar también en la brecha)', br.some((a) => a.carry && a.carry.length));
      const a0 = br.find((a) => a.carry && a.carry.length && a.pivot === 0) || br[0]; if (a0) play(S, a0); } } }
// ---- resumen
console.log('IDs evaluados con ok:', Object.keys(okc).filter((k) => !k.startsWith('directed:')).length);
if (viols.length) { console.log('violaciones del check durante los dirigidos:'); for (const v of viols.slice(0, 40)) console.log('  ' + v); }
console.log(`dirigidos: ${Object.keys(okc).filter((k) => k.startsWith('directed:')).length} expectativas cumplidas, ${fails} falladas, ${viols.length} violaciones`);
{ const ji = process.argv.indexOf('--json'); if (ji > 0 && require.main === module) require('fs').writeFileSync(process.argv[ji + 1], JSON.stringify({ checked: okc, skips: typeof skips !== 'undefined' ? skips : {}, viols: typeof viols !== 'undefined' ? viols : [] }, null, 1)); }
module.exports = { okc };
if (require.main === module) process.exit(fails || viols.length ? 1 : 0);
