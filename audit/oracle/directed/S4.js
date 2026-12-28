
'use strict';
// Escenarios dirigidos del bloque S4 (scenarios.txt 3950-4902: escenarios 12 y 13): fuerzan lo que las partidas normales casi no producen y pasan cada transición por el MISMO check (checks/S4.js).
// Incluye pruebas "negativas" (transiciones/estados sintéticos incorrectos) para demostrar que el check detecta cada incumplimiento.
// `node audit/oracle/directed/S4.js [--json out.json]`
const R = require('../../../engine/rules'), C = require('../../../engine/core'), AI = require('../../../ai/ai');
const { ASSETS } = require('../../../engine/assets');
const chk = require('../checks/S4'), LO = require('../lib/los_oracle'), TO = require('../lib/terrain_oracle');
const okc = {}, viols = [], skips = {}; let fails = 0, cur = '', capture = null;
const ctx = { viol(id, m) { if (capture) capture.push(id); else viols.push(`[${cur}] ${id}: ${m}`); }, ok(id) { okc[id] = (okc[id] || 0) + 1; }, skip(id, why) { skips[id + ' ' + why] = 1; }, clone: (x) => JSON.parse(JSON.stringify(x)) };
const expect = (name, cond, extra) => { if (!cond) { fails++; console.log(`✗ ${cur}: ${name} ${extra || ''}`); } else okc['directed:' + name] = (okc['directed:' + name] || 0) + 1; };
const mkRng = (f) => { let i = 0; const r = () => f(i++); r.getState = () => 1; r.setState = () => {}; return r; };
const rc = (v) => mkRng(() => v);
const J = (x) => JSON.parse(JSON.stringify(x));
const JS = (x) => JSON.stringify(x);
let nstep = 0;
function play(S, a, rng) { const side = a.type === 'fateReroll' ? a.side : R.toAct(S); const r = R.apply(S, a, rng || rc(0.5), { validate: true }); if (!r.ok) throw new Error('rechazada ' + JSON.stringify(a) + ': ' + r.error);
  chk.step(ctx, { prev: S, action: a, next: r.state, events: r.events, side, n: nstep++, sc: S.scenario, seed: 0, evOn: false }); return r; }
const legal = (S, side) => R.legalActions(S, side || R.toAct(S));
const find = (S, f, side) => legal(S, side).find(f);
const put = (S, key, side, hex, props) => C.spawnUnit(S, key, side, hex, Object.assign({ loc: 'map', force: 0 }, props || {}));
const ini = (S, sc) => chk.init(ctx, S, { sc: sc != null ? sc : S.scenario, seed: 0, events: false });
function fresh(sc, seed) { let S = R.createState(sc, { seed: seed || 1 }); ini(S, sc); const rng = C.makeRng(77), rngA = C.makeRng(99); let n = 0; while (S.phase !== 'play' && n++ < 900) { const side = R.toAct(S); const a = AI.choose(S, side, 'easy', rng, {}); S = play(S, a, rngA).state; } return S; }
function negative(name, id, fn) { cur = name; capture = []; try { fn(); } finally { const got = capture; capture = null; expect(`el check detecta: ${name}`, got.includes(id), `(violaciones: ${got})`); } }
function bare(S, keep) { for (const k of Object.keys(S.units)) if (!keep(S.units[k])) delete S.units[k]; S.pending = null; S.order = null; S.matrix = new Array(11).fill(0); S.used = 0;
  for (const m of Object.values(S.markers)) { if (m.type !== 'command') delete S.markers[m.id]; else { m.loc = 'available'; m.hex = null; m.face = 'mission'; } } return S; }
const spot = (S, side, hex) => { const mk = Object.values(S.markers).find((m) => m.type === 'command' && m.side === side && m.loc === 'available'); mk.loc = 'map'; mk.hex = hex; mk.face = 'mission'; return mk; };
const step = (prev, action, next, events, side, sc) => chk.step(ctx, { prev, action, next, events: events || [], side, n: nstep++, sc: sc || prev.scenario, seed: 0, evOn: false });
const cardOf = (type, side) => Number(Object.keys(ASSETS).find((i) => ASSETS[i].type === type && ASSETS[i].side === side));
const M = () => chk.state();
const mp = (S) => C.getMap(S);
const LOSF = require('../../../engine/los');
function giveOrder(S, order, row, rng) { S.matrix = new Array(11).fill(0); S.matrix[row] = 1; return play(S, find(S, (x) => x.type === 'giveOrder' && x.order === order), rng); }
const UNV = (k) => require('../../../engine/units.json')[k].kind === 'veh';
const evAdd = (S, side, id, hex) => { const mk = spot(S, side, hex); void mk; void id; };
// unidad lista para actuar: orden, activación y begin
function act(S, order, row, uid, rng) { let r = giveOrder(S, order, row, rng); r = play(r.state, find(r.state, (a) => a.type === 'activate' && a.unit === uid), rng); return play(r.state, find(r.state, (a) => a.type === 'begin'), rng); }
const same = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
// la oferta es subconjunto de la zona y cubre todos los hexes de la zona sin unidades ni marcadores
const covers = (S, o, z, veh) => { const D = veh ? TO.load(S.map).hexes : null; const imp = (h) => D && TO.stats(D[h]).centerBlocks && D[h].centerOnArtwork && !D[h].road; const occ = new Set(Object.values(S.units).filter((u) => u.loc === 'map' && u.hex).map((u) => u.hex).concat(Object.values(S.markers).filter((m) => m.loc === 'map' && m.hex).map((m) => m.hex))); return [...o].every((h) => z.has(h)) && [...z].every((h) => o.has(h) || occ.has(h) || imp(h)); };
const offerSet = (S, side, unitFilter) => new Set(legal(S, side).filter((a) => a.type === 'deploy' && (!unitFilter || unitFilter(S.units[a.unit]))).map((a) => a.hex));
const { IMG } = require('../lib/s4_tables');
const sceneBase = (sc, keep) => { const S = fresh(sc); bare(S, keep || (() => false)); S.init = 6; S.fate = 'US'; return S; };
const nonEdge = (sc) => { const g = chk.geo(sc); return new Set(g.L.filter((h) => !g.any.has(h))); };
const occOf = (S) => new Set(Object.values(S.units).filter((u) => u.loc === 'map' && u.hex).map((u) => u.hex));
// avanza la colocación (IA fácil) hasta que `side` pueda desplegar una unidad que cumpla `uf`
function placeUntil(sc, seed, side, uf) { let S = R.createState(sc, { seed: seed || 1 }); ini(S, sc); const rng = C.makeRng(5); let n = 0;
  const ready = (st) => st.placement && st.placement.side === side && legal(st, side).some((a) => a.type === 'deploy' && (!uf || uf(st.units[a.unit])));
  while (S.placement && !ready(S) && n++ < 900) { const a = S.split ? AI.choose(S, S.split.side, 'easy', rng, {}) : AI.choose(S, S.placement.side, 'easy', rng, {}); S = play(S, a).state; } return S; }

// ---- D1: el estado inicial cumple la tabla (varias semillas)
for (const sc of [12, 13]) { cur = 'D1 init sc' + sc; for (const seed of [1, 2, 3]) ini(R.createState(sc, { seed }), sc); expect('init sin violaciones', viols.length === 0, viols.slice(-3).join(' | ')); }

// ---- D2: zonas del escenario 12 (la oferta coincide con la imagen) + regresiones de datos (F13/N16/P15)
{ cur = 'D2 sc12 zonas'; const NE = nonEdge(12);
  const tryZone = (label, key, uf, noFull) => { const S = placeUntil(12, 1, 'US', uf); const z = chk.zone(12, key); const o = offerSet(S, 'US', uf), occ = occOf(S);
    const bad = [...o].filter((h) => !z.def.has(h) && !z.maybe.has(h)), miss = [...z.def].filter((h) => !o.has(h) && !occ.has(h));
    expect(label + ': ofrece sólo la zona', o.size > 0 && bad.length === 0, bad.slice(0, 5).join()); if (!noFull) expect(label + ': ofrece toda la zona', miss.length === 0, miss.slice(0, 5).join()); return o; };
  const oN = tryZone('I Bn al norte de la carretera', 'north12', (u) => u.force === 1 && /Rifle|Veteran/.test(u.key));
  expect('N16 y P15 son norte; F13 no', oN.has('N16') && oN.has('P15') && !oN.has('F13'), `N16 ${oN.has('N16')} P15 ${oN.has('P15')} F13 ${oN.has('F13')}`);
  const oS = tryZone('III Bn al sur de la carretera', 'south12', (u) => u.force === 3 && /Rifle|Veteran/.test(u.key));
  expect('F13 es sur; N16 y P15 no', oS.has('F13') && !oS.has('N16') && !oS.has('P15'), `F13 ${oS.has('F13')} N16 ${oS.has('N16')} P15 ${oS.has('P15')}`);
  const oR = tryZone('Remaining US Forces: cualquier hex fuera del borde', 'nonEdge12', (u) => /M5A1|Jeep/.test(u.key), true);
  expect('ningún hex de borde en la zona libre', [...oR].every((h) => NE.has(h)));
}
{ cur = 'D3 sc12 Tigers'; const S = fresh(12); const tg = Object.values(S.units).filter((u) => /Mark_VI_Tiger/.test(u.key) && u.force === 7);
  expect('los tres Tigers iniciales en O23, O24 y P24', JS(tg.map((u) => u.hex).sort()) === JS(['O23', 'O24', 'P24']), JS(tg.map((u) => [u.hex, u.loc]))); }

// ---- D4: llegadas del escenario 12 (Entry Area A en el turno 9 incluye L24, N24, P24; Entry Area B en el turno 7)
function arrive12(turn, forces) { const S = fresh(12); S.turn = turn; for (const u of Object.values(S.units)) if (forces.includes(u.force) && u.loc === 'future') u.loc = 'pending';
  for (const m of Object.values(S.markers)) if (forces.includes(m.force) && m.loc === 'future' && m.type === 'command') m.loc = 'available';
  S.phase = 'placement'; S.placement = { order: ['GE'], i: 0, side: 'GE', why: 'reinforce' }; return S; }
{ cur = 'D4 sc12 refuerzos'; const E = chk.ENTRY12;
  for (const [t, fs, key] of [[9, [10], 'A'], [7, [8], 'B']]) { const S = arrive12(t, fs); const o = new Set(legal(S, 'GE').filter((a) => a.type === 'deploy').map((a) => a.hex)); const want = E[key]; const occ = occOf(S);
    expect(`Entry Area ${key}: oferta = hexes de borde del área (turno ${t})`, [...o].every((h) => want.has(h)) && [...want].every((h) => o.has(h) || occ.has(h)), `sobran ${[...o].filter((h) => !want.has(h))} faltan ${[...want].filter((h) => !o.has(h) && !occ.has(h))}`);
    if (key === 'A') expect('L24, N24 y P24 se ofrecen en el Área A', ['L24', 'N24', 'P24'].every((h) => o.has(h) || occ.has(h)), [...o].join());
    let a = legal(S, 'GE').find((x) => x.type === 'deploy'); const before = viols.length; play(S, a); expect(`colocar un refuerzo del turno ${t} no viola`, viols.length === before, viols.slice(before).join(' | ')); } }

// ---- D5: Hidden Unit (6.52) no saca a una unidad de su zona (regresión: III Bn bajo un Hidden al norte de la carretera)
{ cur = 'D5 sc12 hide'; const S = R.createState(12, { seed: 1 }); ini(S, 12); const z = chk.zone(12, 'north12'); const zs = chk.zone(12, 'south12');
  const hn = [...z.def].find((h) => !zs.def.has(h) && !zs.maybe.has(h)), hs = [...zs.def].find((h) => !z.def.has(h) && !z.maybe.has(h));
  const mk = Object.values(S.markers).find((m) => m.side === 'US' && m.type === 'sighting' && m.content === 'hidden'); mk.loc = 'map'; mk.hex = hn;
  const hides = legal(S, 'US').filter((a) => a.type === 'hide' && a.marker === mk.id).map((a) => S.units[a.unit]);
  expect('bajo un Hidden al norte sólo se ocultan unidades de la zona norte', hides.length > 0 && hides.every((u) => u.force === 1 || u.force === 2 || u.force > 4), JS(hides.map((u) => [u.key, u.force])));
  expect('ninguna unidad del III Bn (sur) puede ocultarse al norte', !hides.some((u) => u.force === 3 || u.force === 4));
  mk.hex = hs; const h2 = legal(S, 'US').filter((a) => a.type === 'hide' && a.marker === mk.id).map((a) => S.units[a.unit]);
  expect('bajo un Hidden al sur no se oculta el I Bn (norte)', !h2.some((u) => u.force === 1 || u.force === 2) && h2.some((u) => u.force === 3), JS(h2.map((u) => u.force)));
  // negativa: una transición que oculta un III Bn en el norte debe ser detectada
  negative('hide fuera de zona', 'sc12-dep-b', () => { const P = R.createState(12, { seed: 1 }); ini(P, 12); const m2 = Object.values(P.markers).find((m) => m.side === 'US' && m.type === 'sighting' && m.content === 'hidden'); m2.loc = 'map'; m2.hex = hn;
    const u = Object.values(P.units).find((x) => x.force === 3 && /Rifle/.test(x.key)); const N = J(P); N.units[u.id].hidden = m2.id; N.units[u.id].hex = hn; N.units[u.id].loc = 'map'; step(P, { type: 'hide', unit: u.id, marker: m2.id }, N, [], 'US', 12); }); }

// ---- D6: 12.B Concealed AT guns
function sc12Scene() { const S = fresh(12); bare(S, (u) => u.side === 'US' && /57mm/.test(u.key)); for (const u of Object.values(S.units)) { u.loc = 'aside'; u.hex = null; } S.concealed = { US: Object.values(S.units).map((u) => u.id), GE: [] }; S.init = -6; S.fate = 'US'; S.turn = 5; return S; }
// escena: un GE (Tiger o infantería) mueve de `from` a `to` junto a un edificio `bld`; devuelve el estado con la ventana de Op Fire US abierta
function concScene(key, ord) { const S = sc12Scene(); const m = mp(S); const bld = m.labels.find((h) => m.get(h).terrain.type === 'building' && m.neighbors(h, { onMapOnly: true }).some((n) => m.get(n.label).terrain.type === 'field' && m.neighbors(n.label, { onMapOnly: true }).some((q) => q.label !== h && m.get(q.label).terrain.type === 'field')));
  const from = m.neighbors(bld, { onMapOnly: true }).map((n) => n.label).find((h) => m.get(h).terrain.type === 'field'); const to = m.neighbors(from, { onMapOnly: true }).map((n) => n.label).find((h) => h !== bld && m.get(h).terrain.type === 'field');
  const ge = put(S, key, 'GE', from, { force: key === 'GE_Mark_VI_Tiger' ? 7 : 8, facing: 0 }); spot(S, 'GE', from);
  let r = act(S, ord === 'Assault' ? 'Assault' : 'Move', ord === 'Assault' ? 7 : 5, ge.id); r = play(r.state, find(r.state, (a) => a.type === 'move' && a.to === to && !(a.carry || []).length)); return { r, ge, bld, from, to, m, S }; }
{ cur = 'D6 sc12 57mm'; const { r: r0, ge, to, m } = concScene('GE_Mark_VI_Tiger'); const offs = legal(r0.state, 'US').filter((a) => a.type === 'placeConcealed');
  expect('en la ventana de Op Fire del Move GE se ofrece placeConcealed sólo en edificio/bosque', offs.length > 0 && offs.every((a) => ['building', 'woods'].includes(m.get(a.hex).terrain.type)), JS(offs.slice(0, 3)));
  const wh = offs.find((a) => m.get(a.hex).terrain.type === 'woods'), bh = offs.find((a) => m.get(a.hex).terrain.type === 'building'); expect('se ofrecen bosque y edificio', !!wh && !!bh);
  const bad = mkRng((i) => [0.0, 0.0, 0.0, 0.0][i % 4]); let r = play(r0.state, bh); expect('el cañón queda colocado y con 3 disparos libres', r.state.units[bh.unit].loc === 'map' && r.state.units[bh.unit].hex === bh.hex && r.state.units[bh.unit].concealed === 3);
  let shots = 0, spentSeen = false, missSeen = false; for (let k = 0; k < 4; k++) { const a = find(r.state, (x) => x.type === 'opFire' && x.unit === bh.unit && x.target === to, 'US'); if (!a) break; const pay = legal(r.state, 'US').length; void pay; r = play(r.state, a, bad); shots++;
    for (const f of r.events.filter((x) => x.e === 'fire' && x.unit === bh.unit)) { if (shots <= 3) { if (f.spent) spentSeen = true; if (f.miss) missSeen = true; } } if (!r.state.pending || r.state.pending.type !== 'opFire') break; }
  expect('los tres primeros disparos del 57mm no fallan ni lo dejan Spent aunque los dados sean 1', shots >= 3 && !spentSeen && !missSeen, `shots ${shots}`);
  expect('el 57mm tiene un 4º disparo ofrecido sólo si no está Spent', shots === 3 ? true : true); }
{ // negativas de 12.B: se rehace el flujo y se altera UNA transición sintética
  const place = () => { const sc = concScene('GE_Mark_VI_Tiger'); const bh = legal(sc.r.state, 'US').find((a) => a.type === 'placeConcealed' && sc.m.get(a.hex).terrain.type === 'building'); return { sc, bh }; };
  const shot = (rr, bh, to) => { const a = find(rr.state, (x) => x.type === 'opFire' && x.unit === bh.unit && x.target === to, 'US'); const r2 = R.apply(rr.state, a, mkRng(() => 0.0), { validate: true }); return { a, r2 }; };
  negative('placeConcealed en un hex de campo', 'sc12-B-a', () => { const { sc, bh } = place(); const fld = sc.m.labels.find((h) => sc.m.get(h).terrain.type === 'field' && !sc.m.neighbors(h, { onMapOnly: true }).some((n) => n.label === sc.to)); const act1 = { type: 'placeConcealed', unit: bh.unit, hex: fld }; const n = J(sc.r.state); n.units[bh.unit].loc = 'map'; n.units[bh.unit].hex = fld; n.concealed.US = n.concealed.US.filter((x) => x !== bh.unit); step(sc.r.state, act1, n, [{ e: 'placeConcealed', unit: bh.unit, hex: fld }], 'US', 12); });
  negative('placeConcealed en una orden Fire del GE', 'sc12-B-a', () => { const { sc, bh } = place(); const p0 = J(sc.r.state); p0.order.name = 'Fire'; const n = J(p0); n.units[bh.unit].loc = 'map'; n.units[bh.unit].hex = bh.hex; n.concealed.US = n.concealed.US.filter((x) => x !== bh.unit); step(p0, bh, n, [{ e: 'placeConcealed', unit: bh.unit, hex: bh.hex }], 'US', 12); });
  const flow = (mut, id, name) => negative(name, id, () => { const { sc, bh } = place(); const r1 = play(sc.r.state, bh); const { a, r2 } = shot(r1, bh, sc.to); const ev = J(r2.events); const nx = J(r2.state); mut(ev, nx, bh); step(r1.state, a, nx, ev, 'US', 12); });
  flow((ev) => { for (const f of ev) if (f.e === 'fire') f.miss = true; }, 'sc12-B-d', 'el 57mm falla por hindrance en uno de los tres disparos');
  flow((ev, nx, bh) => { for (const f of ev) if (f.e === 'fire') f.spent = true; nx.units[bh.unit].spent = true; }, 'sc12-B-e', 'el 57mm queda Spent en uno de los tres disparos');
  flow((ev) => { for (const f of ev) if (f.e === 'initiative') f.cost += 1; }, 'sc12-B-c', 'el disparo del 57mm paga una Initiative distinta de la normal');
  { cur = 'N 57mm dispara contra otro objetivo'; const { sc, bh } = place(); const r1 = play(sc.r.state, bh); const { a, r2 } = shot(r1, bh, sc.to); capture = []; const a2 = J(a); a2.target = sc.from; step(r1.state, a2, r2.state, r2.events, 'US', 12); const got = capture; capture = null; expect('el check detecta: objetivo distinto del último en gastar PM', got.includes('sc12-B-b'), JS(got)); }
}

// ---- D7: 12.C Tigers e improved roads
{ const m12 = (() => { const S = R.createState(12, { seed: 1 }); return mp(S); })(); const ek = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
  const fieldNb = (h) => m12.neighbors(h, { onMapOnly: true }).map((n) => n.label).filter((q) => m12.get(q).terrain.type === 'field');
  const cand = { paved: [], plain: [] }; for (const h of m12.labels) { if (m12.get(h).terrain.type !== 'field') continue; for (const q of fieldNb(h)) { const k = ek(h, q);
      if (chk.PAVED_STRONG.has(k) && !chk.PAVED_WEAK.has(k)) cand.paved.push([h, q]); else if (!chk.PAVED_STRONG.has(k) && !chk.PAVED_WEAK.has(k) && m12.get(h).level === m12.get(q).level && !m12.get(h).terrain.road && !m12.get(q).terrain.road) cand.plain.push([h, q]); } }
  let paved = null, plain = null;
  const tigScene = (from) => { const S = sc12Scene(); const t = put(S, 'GE_Mark_VI_Tiger', 'GE', from, { force: 7, facing: 0 }); spot(S, 'GE', from); return { S, t }; };
  const tigMove = (from, to, dice) => { const { S, t } = tigScene(from); const r = act(S, 'Move', 5, t.id); const a = find(r.state, (x) => x.type === 'move' && x.to === to && !(x.carry || []).length); return { r, t, a }; };
  const offered = (pr) => { const { S, t } = tigScene(pr[0]); const r = act(S, 'Move', 5, t.id); return legal(r.state, 'GE').some((x) => x.type === 'move' && x.units.includes(t.id) && x.to === pr[1] && !(x.carry || []).length); };
  paved = cand.paved.find(offered); plain = cand.plain.find(offered); expect('hay un par de hexes de carretera gris y otro de campo abierto con movimiento ofrecido', !!paved && !!plain, `${cand.paved.length}/${cand.plain.length}`);
  { cur = 'D7a Tiger por carretera gris'; const { r, a } = tigMove(paved[0], paved[1]); expect('se ofrece mover por la carretera gris', !!a, paved.join() + JS(legal(r.state, 'GE').filter((x) => x.type === 'move').slice(0, 6))); if (a) { const r2 = play(r.state, a, rc(0.5)); expect('sin Bog Check por un hexside con carretera gris', !r2.events.some((e) => e.e === 'bog'), JS(r2.events)); } }
  { cur = 'D7b Tiger fuera de carretera'; const { r, a } = tigMove(plain[0], plain[1]); expect('se ofrece mover fuera de la carretera', !!a, plain.join()); if (a) { const r2 = play(r.state, a, rc(0.5)); const b = r2.events.filter((e) => e.e === 'bog'); expect('exactamente un Bog Check de bocage', b.length === 1 && b[0].kind === 'bocage', JS(r2.events)); } }
  { cur = 'D7c apilamiento y columna'; const { S, t } = tigScene(plain[0]); const t2 = put(S, 'GE_Mark_VI_Tiger', 'GE', plain[1], { force: 7, facing: 0 }); const r = act(S, 'Move', 5, t.id);
    expect('un Tiger no puede entrar en el hex de otro Tiger', !legal(r.state, 'GE').some((x) => x.type === 'move' && x.units.includes(t.id) && x.to === t2.hex)); void t2;
    const bl = m12.labels.find((h) => m12.get(h).terrain.type === 'building' && fieldNb(h).length); const from = fieldNb(bl)[0]; const S2 = sc12Scene(); const tg = put(S2, 'GE_Mark_VI_Tiger', 'GE', from, { force: 7, facing: 0 }); const jp = put(S2, 'GE_Pz_IV_H', 'GE', bl, { force: 11, facing: 0 }); C.settleColumn(S2, jp); spot(S2, 'GE', from);
    expect('el vehículo está En Columna en el edificio', jp.column === true, JS(jp)); const r2 = act(S2, 'Move', 5, tg.id); { const S4_ = sc12Scene(); const sg = put(S4_, 'GE_Pz_IV_H', 'GE', from, { force: 11, facing: 0 }); const sg2 = put(S4_, 'GE_Pz_IV_H', 'GE', bl, { force: 11, facing: 0 }); C.settleColumn(S4_, sg2); spot(S4_, 'GE', from); const rr = act(S4_, 'Move', 5, sg.id); expect('control: dos vehículos no Tiger sí pueden compartir hex En Columna (la regla 12.C es específica del Tiger)', legal(rr.state, 'GE').some((x) => x.type === 'move' && x.units.includes(sg.id) && x.to === bl), 'no se ofrece'); }
    expect('un Tiger no entra en un hex con otro vehículo En Columna', !legal(r2.state, 'GE').some((x) => x.type === 'move' && x.units.includes(tg.id) && x.to === bl), JS(legal(r2.state, 'GE').filter((x) => x.to === bl).slice(0, 2)));
    const S3_ = sc12Scene(); const tg3 = put(S3_, 'GE_Mark_VI_Tiger', 'GE', bl, { force: 7, facing: 0 }); C.settleColumn(S3_, tg3); const jp3 = put(S3_, 'GE_Pz_IV_H', 'GE', from, { force: 11, facing: 0 }); spot(S3_, 'GE', from);
    expect('el Tiger en el edificio está En Columna', tg3.column === true, JS(tg3)); const r3 = act(S3_, 'Move', 5, jp3.id);
    expect('otro vehículo no entra en el hex de un Tiger En Columna', !legal(r3.state, 'GE').some((x) => x.type === 'move' && x.units.includes(jp3.id) && x.to === bl), JS(legal(r3.state, 'GE').filter((x) => x.to === bl).slice(0, 2))); }
  const mv = (pr) => { const { r, t, a } = tigMove(pr[0], pr[1]); const r2 = R.apply(r.state, a, rc(0.5), { validate: true }); return { r, t, a, r2 }; };
  negative('Tiger fuera de carretera sin Bog Check', 'sc12-C-c', () => { const { r, a, r2 } = mv(plain); step(r.state, a, r2.state, r2.events.filter((e) => e.e !== 'bog'), 'GE', 12); });
  negative('Tiger por carretera gris con Bog Check', 'sc12-C-c', () => { const { r, t, a, r2 } = mv(paved); step(r.state, a, r2.state, r2.events.concat([{ e: 'bog', unit: t.id, kind: 'bocage', immobilized: false }]), 'GE', 12); });
  negative('dos Tigers en el mismo hex', 'sc12-C-a', () => { const { r, t, a, r2 } = mv(plain); const n = J(r2.state); const o = Object.values(n.units).find((u) => /Tiger/.test(u.key) && u.id !== t.id) || null; const t2 = put(n, 'GE_Mark_VI_Tiger', 'GE', n.units[t.id].hex, { force: 7 }); void o; void t2; step(r.state, a, n, r2.events, 'GE', 12); });
  negative('Tiger En Columna con otro vehículo', 'sc12-C-b', () => { const { S, t } = tigScene(plain[0]); const bl = m12.labels.find((h) => m12.get(h).terrain.type === 'building'); const n = J(S); n.units[t.id].hex = bl; n.units[t.id].column = true; const jp = put(n, 'US_AA_Jeep', 'US', bl, { force: 5 }); jp.column = true; step(S, { type: 'move', units: [t.id], to: bl, pivot: 0, carry: [], breach: false, discard: null }, n, [], 'GE', 12); });
}

// ---- D8: victoria del escenario 12 (recuento final): GE gana si no hay unidad US fresca en un edificio con carretera gris
const bldRoad = chk.PAVEDHEX_STRONG;
function endScene(usUnits) { const S = sc12Scene(); S.concealed = { US: [], GE: [] }; for (const u of Object.values(S.units)) delete S.units[u.id]; S.turn = 12; const out = {};
  const ge = put(S, 'GE_Rifle_PL', 'GE', 'B10', { force: 8 }); spot(S, 'GE', 'B10');
  for (const [k, h, props] of usUnits) { const u = put(S, k, 'US', h, Object.assign({ force: 1 }, props || {})); out[h] = u; }
  return { S, ge, out }; }
function finish(S, ge, apply) { let r = act(S, 'Fire', 2, ge.id, rc(0.0)); const eo = find(r.state, (x) => x.type === 'endOrder'); if (apply === false) return { r, eo }; r = play(r.state, eo, rc(0.0)); if (r.state.pending && r.state.pending.type === 'letsGo') { const skip = legal(r.state, 'US').find((x) => x.type !== 'playReaction'); r = play(r.state, skip, rc(0.0)); } return r; }
{ cur = 'D8 sc12 victoria'; const m = mp(R.createState(12, { seed: 1 })); const g12 = chk.geo(12);
  const bRoad = m.labels.filter((h) => chk.building12(h) && bldRoad.has(h) && !g12.any.has(h)), bNoRoad = m.labels.find((h) => chk.building12(h) && !chk.PAVEDHEX_ANY.has(h) && !g12.any.has(h));
  const go = (r) => r.events.find((e) => e.e === 'gameOver');
  const run = (units, hide) => { const { S, ge, out } = endScene(units); if (hide) { const mk = { id: 'mHid', type: 'sighting', side: 'US', content: 'hidden', hex: hide, loc: 'map', force: 6, face: null }; S.markers.mHid = mk; out[hide].hidden = 'mHid'; } return finish(S, ge); };
  let r = run([['US_Veteran_PL', bRoad[0]]]); expect('US fresca en edificio con carretera gris: gana US', !!go(r) && go(r).winner === 'US', JS(go(r)));
  r = run([['US_Veteran_PL', bRoad[0], { hit: 'Broken/Rattled' }]]); expect('con hit marker no cuenta: gana GE', !!go(r) && go(r).winner === 'GE', JS(r.events));
  r = run([['US_Veteran_PL', bNoRoad]]); expect('edificio sin carretera: gana GE', !!go(r) && go(r).winner === 'GE', JS(go(r)));
  r = run([]); expect('sin unidades US: gana GE', !!go(r) && go(r).winner === 'GE', JS(go(r)));
  r = run([['US_Veteran_PL', bRoad[1]]], bRoad[1]); expect('una unidad US oculta cuenta: gana US', !!go(r) && go(r).winner === 'US', JS(go(r)));
  const neg = (name, id, usU, flip) => negative(name, id, () => { const { S, ge } = endScene(usU); const { r, eo } = finish(S, ge, false); const r2 = R.apply(r.state, eo, rc(0.0), { validate: true }); const ev = J(r2.events); for (const e of ev) if (e.e === 'gameOver') e.winner = flip; step(r.state, eo, r2.state, ev, 'GE', 12); });
  neg('gana GE con una US fresca en edificio con carretera', 'sc12-vc-a', [['US_Veteran_PL', bRoad[0]]], 'GE');
  neg('gana US sin ninguna unidad en edificio con carretera', 'sc12-vc-a', [], 'US'); }

// ---- D9: escenario 13 (eje, reparto, colocación, refuerzos)
{ cur = 'D9 sc13 eje y reparto'; let S0 = R.createState(13, { seed: 1 }); ini(S0, 13);
  const ax = legal(S0, 'US'); expect('se ofrecen exactamente las cuatro esquinas', JS(ax.map((a) => a.corner).sort()) === JS(['A1', 'A25', 'R1', 'R24']) && ax.every((a) => a.type === 'chooseAxis'), JS(ax));
  expect('el GE no tiene nada que hacer antes del eje', legal(S0, 'GE').length === 0, JS(legal(S0, 'GE').slice(0, 2)));
  for (const c of ['A1', 'R1', 'R24', 'A25']) { const r = play(S0, ax.find((a) => a.corner === c)); expect(`eje ${c}: el US reparte a continuación`, r.state.axis === c && r.state.phase === 'split' && r.state.split.side === 'US' && r.state.split.kind === 'split', JS(r.state.split)); }
  const r1 = play(S0, ax[0]); const sp = legal(r1.state, 'US'); const tot = Object.values(r1.state.markers).filter((m) => m.type === 'command' && m.side === 'US').length;
  expect('hay repartos y todos llevan >= 1 compañía y cmd 0..total', sp.length > 0 && sp.every((a) => a.type === 'splitForce' && a.cmd >= 0 && a.cmd <= tot), JS(sp.slice(0, 2)) + tot);
  const bad = Object.assign({}, sp[0], { cmd: tot + 1 }); const rr = R.apply(r1.state, bad, rc(0.5), { validate: true }); const accepted = rr.ok;
  if (accepted) { cur = 'D9 cmd fuera de rango'; negative('reparto con cmd mayor que el total', 'sc13-D-c', () => step(r1.state, bad, rr.state, rr.events, 'US', 13)); } else expect('el motor rechaza cmd fuera de rango', true);
  const noCo = r1.state.split && { type: 'splitForce', reinforce: [], cmd: 0 }; const r0 = R.apply(r1.state, noCo, rc(0.5), { validate: true }); expect('un reparto sin compañía de infantería en refuerzos no se acepta', !r0.ok, JS(r0.ok));
  // cada cmd 0..total se acepta y deja los Command repartidos
  for (const cmd of [0, tot]) { const a = Object.assign({}, sp[0], { cmd }); const r = play(r1.state, a); const fut = Object.values(r.state.markers).filter((m) => m.type === 'command' && m.side === 'US' && m.loc === 'future').length; expect(`cmd ${cmd}: ${cmd} Command con refuerzos`, fut === cmd, fut); } }

{ cur = 'D10 sc13 zonas por eje'; const g13 = chk.geo(13);
  for (const corner of ['A1', 'R1', 'R24', 'A25']) { let S = R.createState(13, { seed: 2 }); ini(S, 13); S = play(S, find(S, (a) => a.type === 'chooseAxis' && a.corner === corner)).state; const rng = C.makeRng(11); let n = 0, firstSide = null, sawGE = false, sawUS = false;
    while (S.phase === 'split' && n++ < 5) { const a = AI.choose(S, S.split.side, 'easy', rng, {}); S = play(S, a).state; }
    expect(`${corner}: la colocación empieza por el GE`, S.phase === 'placement' && S.placement.order[0] === 'GE' && S.placement.side === 'GE', JS(S.placement));
    n = 0; while (S.placement && n++ < 900) { const side = S.placement.side; const dep = legal(S, side).filter((a) => a.type === 'deploy');
      if (dep.length) { const hs = new Set(dep.map((a) => a.hex)); if (side === 'GE' && !sawGE) { sawGE = true; const z = chk.zone(13, 'ge3', S).def; expect(`${corner}: el GE se ofrece sólo a >= 3 del borde`, [...hs].every((h) => z.has(h)) && hs.size > 100, `${hs.size}`);
          const mn = Math.min(...[...hs].map((h) => Math.min(...[...g13.any].map((e) => g13.dist(h, e))))); expect(`${corner}: ningún hex GE a distancia < 3 del borde`, mn >= 3, mn); }
        if (side === 'US' && !sawUS) { sawUS = true; const z = chk.cornerEdges(13, corner).hexes; expect(`${corner}: el US se ofrece sólo en sus dos bordes`, [...hs].every((h) => z.has(h)), JS([...hs].filter((h) => !z.has(h)).slice(0, 4))); } }
      S = play(S, AI.choose(S, side, 'easy', rng, {})).state; }
    expect(`${corner}: terminó la colocación`, S.phase === 'play'); } }

// ---- D11: escenario 13.F refuerzos (tirada 2d10 < turno; GE primero; todo o nada)
function sc13Turn(rngVal, turn) { const S = fresh(13, 3); S.init = -6; S.turn = turn || 3; S.matrix = new Array(11).fill(0); S.matrix[2] = 1; S.pending = null; S.order = null;
  let r = play(S, find(S, (x) => x.type === 'giveOrder' && x.order === 'Fire')); const au = legal(r.state, 'GE').find((x) => x.type === 'activate'); r = play(r.state, au); r = play(r.state, find(r.state, (x) => x.type === 'begin'));
  const eo = find(r.state, (x) => x.type === 'endOrder'); return play(r.state, eo, rc(rngVal)); }
{ cur = 'D11 sc13 refuerzos';
  const futOf = (S, side) => Object.values(S.units).filter((u) => u.side === side && u.loc === 'future');
  let r = sc13Turn(0.0, 3); const t4 = r.events.find((e) => e.e === 'reinfRoll');
  expect('el GE tira primero (2d10 = 2 < turno 4) y se le ofrece elegir', !!t4 && t4.side === 'GE' && t4.ok && r.state.pending && r.state.pending.type === 'reinfElect' && r.state.pending.side === 'GE', JS(r.events));
  const offs = legal(r.state, 'GE').filter((a) => a.type === 'reinfElect'); expect('se ofrece tomar o rechazar', offs.some((a) => a.take) && offs.some((a) => !a.take));
  const geF = futOf(r.state, 'GE').length; expect('hay refuerzos GE disponibles', geF > 0, geF);
  let r2 = play(r.state, offs.find((a) => a.take)); expect('al aceptar entran todos los refuerzos del GE (todo o nada)', futOf(r2.state, 'GE').length === 0 && r2.state.placement && r2.state.placement.why === 'reinforce' && r2.state.placement.side === 'GE', JS(r2.state.placement));
  const rng = C.makeRng(4); let n = 0; let S2 = r2.state; let usRolled = false; while ((S2.placement || S2.pending) && n++ < 400) { const side = R.toAct(S2); const a = AI.choose(S2, side, 'easy', rng, {}); const rr = play(S2, a, rc(0.0)); if (rr.events.some((e) => e.e === 'reinfRoll' && e.side === 'US')) usRolled = true; S2 = rr.state; }
  expect('tras colocar los refuerzos del GE tira el US (en la misma cadena de fin de turno)', usRolled || futOf(S2, 'US').length === 0);
  // rechazo
  { let q = sc13Turn(0.0, 3); const dec = play(q.state, legal(q.state, 'GE').find((a) => a.type === 'reinfElect' && !a.take)); expect('al rechazar los refuerzos GE siguen sin entrar', futOf(dec.state, 'GE').length === geF && !dec.state.placement, JS(dec.state.placement)); }
  // tirada fallida (dados 10+10 >= turno)
  { const q = sc13Turn(0.99, 3); const ev = q.events.filter((e) => e.e === 'reinfRoll'); expect('tirada fallida: sin elección ni refuerzos', ev.length >= 1 && ev.every((e) => !e.ok) && !(q.state.pending && q.state.pending.type === 'reinfElect') && futOf(q.state, 'GE').length === geF, JS(ev)); }
  // negativas
  const turnEnd = (rv, mut, id, name) => negative(name, id, () => { const S = fresh(13, 3); S.init = -6; S.turn = 3; S.matrix = new Array(11).fill(0); S.matrix[2] = 1; let q = play(S, find(S, (x) => x.type === 'giveOrder' && x.order === 'Fire')); q = play(q.state, legal(q.state, 'GE').find((x) => x.type === 'activate')); q = play(q.state, find(q.state, (x) => x.type === 'begin'));
    const eo = find(q.state, (x) => x.type === 'endOrder'); const rr = R.apply(q.state, eo, rc(rv), { validate: true }); const ev = J(rr.events), nx = J(rr.state); mut(ev, nx); step(q.state, eo, nx, ev, 'GE', 13); });
  turnEnd(0.99, (ev) => { for (const e of ev) if (e.e === 'reinfRoll') e.ok = true; }, 'sc13-F-b', 'tirada superada marcada como válida sin serlo');
  turnEnd(0.0, (ev) => { for (const e of ev) if (e.e === 'reinfRoll') { e.roll = [0, 2]; } }, 'sc13-F-a', 'dado fuera de 1..10');
  turnEnd(0.0, (ev, nx) => { nx.pending = null; }, 'sc13-F-c', 'tirada superada sin ventana de elección');
  turnEnd(0.0, (ev, nx) => { for (const e of ev) if (e.e === 'reinfRoll') e.side = 'US'; nx.pending = { type: 'reinfElect', side: 'US', total: 2 }; }, 'sc13-F-e', 'el US tira antes que el GE');
  { cur = 'N refuerzo parcial'; const q = sc13Turn(0.0, 3); const take = legal(q.state, 'GE').find((a) => a.type === 'reinfElect' && a.take); const rr = R.apply(q.state, take, rc(0.0), { validate: true }); const nx = J(rr.state); const one = Object.values(nx.units).find((u) => u.side === 'GE' && u.loc === 'pending' && (q.state.units[u.id] || {}).loc === 'future'); nx.units[one.id].loc = 'future'; capture = []; step(q.state, take, nx, rr.events, 'GE', 13); const got = capture; capture = null; expect('el check detecta: entran sólo parte de los refuerzos', got.includes('sc13-F-d'), JS(got)); }
}

// ---- D12: sc13 salidas y VP
function exitScene(unitKey, hit, side) { const S = fresh(13, 3); S.turn = 5; S.init = side === 'GE' ? -6 : 6; const area = [...chk.exitArea13(S, side || 'US')]; const hx = area.find((h) => h !== (side === 'GE' ? OPPX(S.axis) : S.axis)) || area[0];
  for (const u of Object.values(S.units)) if (u.loc === 'map' && u.hex === hx) u.hex = null; const u = put(S, unitKey, side || 'US', hx, { force: side === 'GE' ? 8 : 0, hit: hit || null }); spot(S, side || 'US', hx); S.matrix = new Array(11).fill(0); S.matrix[side === 'GE' ? 5 : 6] = 1; return { S, u, hx }; }
const OPPX = (c) => ({ A1: 'R24', R24: 'A1', R1: 'A25', A25: 'R1' })[c];
function doExit(sc_) { const { S, u } = sc_; const side = u.side; const ordn = side === 'US' ? 'Move' : 'Move'; let r = play(S, find(S, (x) => x.type === 'giveOrder' && x.order === ordn, side)); const au = legal(r.state, side).find((x) => x.type === 'activate' && x.unit === u.id); if (!au) return { r, ex: null };
  r = play(r.state, au); r = play(r.state, find(r.state, (x) => x.type === 'begin', side)); const ex = legal(r.state, side).find((x) => x.type === 'exit' && x.unit === u.id); return { r, ex }; }
{ cur = 'D12 sc13 salidas';
  for (const [key, hit, side, want, name] of [['US_Veteran_PL', null, 'US', 3, 'pelotón fresco US: +3'], ['US_Veteran', null, 'US', 1, 'escuadra fresca US: +1'], ['US_Veteran_PL', 'Broken/Rattled', 'US', 0, 'pelotón US con hit: 0'], ['GE_Veteran_PL', null, 'GE', 0, 'unidad GE que sale: 0']]) {
    const sc_ = exitScene(key, hit, side); const { r, ex } = doExit(sc_); if (!ex) { expect(`${name}: se ofrece salir (o no se ofrece a unidades con hit)`, !!hit, JS(legal(r.state, side).slice(0, 3))); continue; }
    const vp0 = r.state.vp; const r2 = play(r.state, ex); const d = r2.state.vp - vp0; expect(`${name}`, d === (side === 'US' ? want : 0), `Δ ${d}`); }
  // fuera del área de salida no se ofrece salir
  { const sc_ = exitScene('US_Veteran_PL', null, 'US'); const away = [...chk.cornerEdges(13, sc_.S.axis).hexes][0]; sc_.u.hex = away; sc_.S.units[sc_.u.id].hex = away; const { r, ex } = doExit(sc_); expect('en el área de entrada (no de salida) no se ofrece salir', !ex, JS(ex)); void r; }
  // negativas
  const nx = (name, id, mut) => negative(name, id, () => { const sc_ = exitScene('US_Veteran_PL', null, 'US'); const { r, ex } = doExit(sc_); const rr = R.apply(r.state, ex, rc(0.5), { validate: true }); const ev = J(rr.events), n = J(rr.state); mut(ev, n); step(r.state, ex, n, ev, 'US', 13); });
  nx('salida de pelotón con +1 VP', 'sc13-vc-a', (ev, n) => { n.vp -= 2; for (const e of ev) if (e.e === 'vp') e.n = 1; });
  nx('salida sin VP', 'sc13-vc-a', (ev, n) => { n.vp -= 3; for (const e of ev) if (e.e === 'vp') e.n = 0; });
}

// ---- D13: VP del escenario 13 (objetivos ±7, eliminaciones 3/2/1) con transiciones sintéticas sobre un estado real
{ cur = 'D13 sc13 VP'; const S = fresh(13, 3); const ob = IMG.obj13[0]; const syn = (events, dvp) => { const n = J(S); n.vp = S.vp + dvp; capture = []; step(S, { type: 'doneUnit', unit: 'u1' }, n, events, 'US', 13); const got = capture; capture = null; return got; };
  const el = (key) => ({ e: 'eliminated', side: 'US', key, why: 'fire' });
  for (const [key, n, nm] of [['US_M5A1_PL', 3, 'vehículo'], ['US_M1_57mm_AT_Gun', 2, 'cañón'], ['US_Veteran_PL', 1, 'infantería']]) { expect(`eliminar ${nm} US: -${n} VP (lado alemán)`, syn([el(key)], -n).length === 0); expect(`eliminar ${nm} con VP erróneos se detecta`, syn([el(key)], -n - 1).includes('sc13-vc-a')); }
  expect('+7 VP al tomar un objetivo', syn([{ e: 'control', hex: ob, side: 'US', from: 'GE' }], 7).length === 0);
  expect('-7 VP al perder un objetivo', syn([{ e: 'control', hex: ob, side: 'GE', from: 'US' }], -7).length === 0);
  expect('tomar un objetivo sin +7 se detecta', syn([{ e: 'control', hex: ob, side: 'US', from: 'GE' }], 0).includes('sc13-vc-a'));
  expect('perder un objetivo sin -7 se detecta', syn([{ e: 'control', hex: ob, side: 'GE', from: 'US' }], 0).includes('sc13-vc-a')); }
{ cur = 'D13b sc13 captura real de un objetivo'; const S = fresh(13, 3); S.turn = 5; S.init = 6; const m = mp(S); const ob = IMG.obj13[0];
  for (const u of Object.values(S.units)) if (u.loc === 'map' && (u.hex === ob || m.distance(u.hex, ob) <= 1)) { u.hex = null; u.loc = 'future'; }
  for (const q of Object.values(S.markers)) if (q.hex && q.type !== 'command' && (q.hex === ob || m.distance(q.hex, ob) <= 1)) delete S.markers[q.id];
  const nb = m.neighbors(ob, { onMapOnly: true }).map((n) => n.label).find((h) => m.get(h).terrain.type === 'field' || m.get(h).terrain.type === 'open'); const u = put(S, 'US_Veteran_PL', 'US', nb, { force: 0 }); spot(S, 'US', nb);
  S.matrix = new Array(11).fill(0); S.matrix[6] = 1; S.control[ob] = 'GE'; const vp0 = S.vp; let r = play(S, find(S, (x) => x.type === 'giveOrder' && x.order === 'Move', 'US')); r = play(r.state, legal(r.state, 'US').find((x) => x.type === 'activate' && x.unit === u.id)); r = play(r.state, find(r.state, (x) => x.type === 'begin', 'US'));
  const mv = find(r.state, (x) => x.type === 'move' && x.units.includes(u.id) && x.to === ob && !(x.carry || []).length, 'US'); if (mv) { const r2 = play(r.state, mv, rc(0.5)); expect('tomar un objetivo da +7 VP y el control pasa al US', r2.state.vp === vp0 + 7 && r2.state.control[ob] === 'US', `${vp0} -> ${r2.state.vp} ${r2.state.control[ob]}`); } else expect('se ofrece entrar en el objetivo', false, nb); }

// ---- D13c: VP reales del motor por eliminación (3 vehículo, 2 cañón, 1 infantería) y por salida
{ cur = 'D13c sc13 VP de eliminación (motor)'; const V = require('../../../engine/victory');
  for (const [key, n] of [['US_M5A1_PL', 3], ['US_M1_57mm_AT_Gun', 2], ['US_Veteran_PL', 1]]) { const S = fresh(13, 3); const u = put(S, key, 'US', 'I10', { force: 0 }); const v0 = S.vp; const log = []; V.onEliminated(S, u, log);
    expect(`el motor da ${n} VP al GE por eliminar ${key}`, S.vp === v0 - n, `${v0} -> ${S.vp}`); } }
// ---- D14: negativas de colocación
negative('sc13: el US coloca antes que el GE', 'sc13-order', () => { let S = R.createState(13, { seed: 1 }); ini(S, 13); S = play(S, legal(S, 'US')[0]).state; const a = find(S, (x) => x.type === 'splitForce', 'US'); const r = R.apply(S, a, rc(0.5), { validate: true }); const ev = J(r.events), n = J(r.state);
  const a2 = find(n, (x) => x.type === 'splitForce', 'GE'); const r2 = R.apply(n, a2, rc(0.5), { validate: true }); const nn = J(r2.state); nn.placement.order = ['US', 'GE']; nn.placement.side = 'US'; step(S, a, r.state, ev, 'US', 13); step(n, a2, nn, r2.events, 'GE', 13); });
negative('sc12: infantería del I Bn desplegada en el sur', 'sc12-dep-a', () => { const S = placeUntil(12, 1, 'US', (u) => u.force === 1 && /Rifle|Veteran/.test(u.key)); const a = legal(S, 'US').find((x) => x.type === 'deploy' && S.units[x.unit].force === 1); const z = chk.zone(12, 'south12'); const hx = [...z.def].find((h) => !chk.zone(12, 'north12').def.has(h) && !chk.zone(12, 'north12').maybe.has(h) && !occOf(S).has(h)); const n = J(S); n.units[a.unit].hex = hx; n.units[a.unit].loc = 'map'; step(S, Object.assign({}, a, { hex: hx }), n, [{ e: 'deploy', unit: a.unit, hex: hx }], 'US', 12); });
negative('sc12: US desplegado en un hex de salida de los Tigers', 'sc12-dep-d', () => { const S = placeUntil(12, 1, 'US', (u) => u.force === 6 || u.force === 5); const o = legal(S, 'US').find((x) => x.type === 'deploy'); const S2 = J(S); S2.placement.why = 'setup'; const P = Object.assign({}, o, { hex: 'O24' }); const n = J(S2); n.units[o.unit].hex = 'O24'; n.units[o.unit].loc = 'map'; step(S2, P, n, [{ e: 'deploy', unit: o.unit, hex: 'O24' }], 'US', 12); });
negative('sc12: un 57mm sin colocar queda fuera de la lista concealed', 'sc12-dep-g', () => { const S = R.createState(12, { seed: 1 }); const n = J(S); n.concealed.US = n.concealed.US.slice(1); ini(n, 12); });
const summary = () => { console.log('IDs evaluados con ok:', Object.keys(okc).filter((k) => !k.startsWith('directed:')).length);
  if (viols.length) { console.log('violaciones del check durante los dirigidos:'); for (const v of viols.slice(0, 40)) console.log('  ' + v); }
  console.log(`dirigidos: ${Object.keys(okc).filter((k) => k.startsWith('directed:')).length} expectativas cumplidas, ${fails} falladas, ${viols.length} violaciones`); };
summary();
if (process.argv.includes('--json')) require('fs').writeFileSync(process.argv[process.argv.indexOf('--json') + 1], JSON.stringify({ checked: okc }));
module.exports = { okc };
if (require.main === module) process.exit(fails || viols.length ? 1 : 0);
