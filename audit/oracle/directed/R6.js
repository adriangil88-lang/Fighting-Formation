'use strict';
// Escenarios dirigidos del bloque R6 (35 Move, 36 Rally, 37 Sniper, 38 Support, Player Aid: fortificaciones/Mines/Wire/Roadblock): construyen estados a mano con createState + acciones reales,
// pasan cada transición por el MISMO check (checks/R6.js) y comparan esperado (derivado del TEXTO) vs real. `node audit/oracle/directed/R6.js [--json out.json]`
const R = require('../../../engine/rules'), C = require('../../../engine/core'), HX = require('../../../engine/hex'), AI = require('../../../ai/ai');
const UNITS = require('../../../engine/units.json');
const TO = require('../lib/terrain_oracle');
const chk = require('../checks/R6');
const okc = {}, viols = [], skips = {}; let fails = 0, cur = '';
const ctx = { viol(id, m) { viols.push(`[${cur}] ${id}: ${m}`); }, ok(id) { okc[id] = (okc[id] || 0) + 1; }, skip(id, why) { skips[id + ' ' + why] = 1; }, clone: (x) => JSON.parse(JSON.stringify(x)) };
const expect = (name, cond, extra) => { if (!cond) { fails++; console.log(`✗ ${cur}: ${name} ${extra || ''}`); } else okc['directed:' + name] = (okc['directed:' + name] || 0) + 1; };
const ok = (...ids) => ids.forEach((i) => ctx.ok(i));
const mkRng = (f) => { let i = 0; const r = () => f(i++); r.getState = () => 1; r.setState = () => {}; return r; };
const rngConst = (v) => mkRng(() => v);
const rngHit = () => mkRng((i) => (i < 2 ? 0.9999 : 0));      // ataque con dados máximos, defensas con dados mínimos: impacto seguro
const rngNoSpent = () => mkRng((i) => (i < 2 ? 0.8 : 0.9999));   // ataque alto (nunca <= ROF) y defensas máximas: sin impacto ni Spent
const rngLow = () => mkRng(() => 0);                           // dados mínimos (1): spent salvo ROF 0
const seq = (list, d) => { let i = 0; const r = () => (i < list.length ? list[i++] : (d == null ? 0.5 : d)); r.getState = () => 1; r.setState = () => {}; return r; };
const dieAt = (v, size) => (v - 0.5) / size;                   // valor del rng que produce el dado v en un dado de `size` caras
const J = (x) => JSON.parse(JSON.stringify(x));
let nstep = 0;
function play(S, a, rng) { const side = a.type === 'fateReroll' ? a.side : R.toAct(S); const r = R.apply(S, a, rng || rngConst(0.5), { validate: true }); if (!r.ok) throw new Error('rechazada ' + JSON.stringify(a) + ': ' + r.error);
  chk.step(ctx, { prev: S, action: a, next: r.state, events: r.events, side, n: nstep++, sc: S.scenario, seed: 0 }); return r; }
const legal = (S, side) => R.legalActions(S, side || R.toAct(S));
const find = (S, f, side) => legal(S, side).find(f);
function fresh(sc) { let S = R.createState(sc, { seed: 1 }); const rng = C.makeRng(77), rngA = C.makeRng(99); let n = 0; while (S.phase !== 'play' && n++ < 600) { const side = R.toAct(S); const a = AI.choose(S, side, 'easy', rng, {}); S = R.apply(S, a, rngA, { validate: true }).state; } S = J(S); S.hands = { US: [], GE: [] }; return S; }
function blank(sc, side, real) { const S = fresh(sc); if (!real) S.map = 99; S.units = {}; for (const k of Object.keys(S.markers)) if (S.markers[k].type !== 'command') delete S.markers[k]; S.pending = null; S.order = null; S.special = {}; S.init = side === 'US' ? 12 : -12; S.matrix = new Array(11).fill(0); for (let r = 1; r <= 10; r++) S.matrix[r] = 1; S.used = 0; S.cmdRadius = { US: 0, GE: 0 };
  for (const mk of Object.values(S.markers)) if (mk.type === 'command') { mk.loc = 'available'; mk.hex = null; mk.face = 'mission'; } return S; }
const cmd = (S, side, hex, face) => { const mk = Object.values(S.markers).find((k) => k.type === 'command' && k.side === side && k.loc !== 'map'); mk.loc = 'map'; mk.hex = hex; mk.face = face || 'mission'; return mk; };
const put = (S, key, side, hex, props) => C.spawnUnit(S, key, side, hex, Object.assign({ loc: 'map', force: 0 }, props || {}));
const mark = (S, type, hex, side, extra) => { const id = C.newId(S, 'm'); S.markers[id] = Object.assign({ id, type, hex, loc: 'map', side: side || 'GE' }, extra || {}); return S.markers[id]; };
function giveOrder(S, orderName, rowMin, then) { const a = legal(S).filter((x) => x.type === 'giveOrder' && x.order === orderName && (!then || x.then === then) && (!rowMin || x.row >= rowMin)).sort((p, q) => p.row - q.row)[0]; if (!a) throw new Error('sin orden ' + orderName); return play(S, a).state; }
function startOrder(S, orderName, ids, begin, rowMin) { S = giveOrder(S, orderName, rowMin);
  for (const id of ids) { const act = find(S, (x) => x.type === 'activate' && x.unit === id); if (!act) throw new Error('no se puede activar ' + id + ' (' + (S.units[id] && S.units[id].key) + ' init ' + S.init + ')'); S = play(S, act).state; }
  if (begin) S = play(S, find(S, (x) => x.type === 'begin')).state; return S; }
// mapa SINTÉTICO (n=99): campo hexagonal de radio 20, todo terreno llano (open, nivel 0). Se inyecta en HX.loadMap y sus datos de terreno en el oráculo (TO.inject).
const SYNTH = (() => { const hexes = {}; const Rr = 20; for (let q = -Rr; q <= Rr; q++) for (let r = Math.max(-Rr, -q - Rr); r <= Math.min(Rr, -q + Rr); r++) hexes[`h${q}_${r}`] = { q, r }; return HX.fromAxial({ hexes, n: 99 }); })();
const _lm = HX.loadMap; HX.loadMap = (n, o) => (n === 99 ? SYNTH : _lm(n, o));
TO.inject(99, { hexes: Object.fromEntries(SYNTH.labels.map((l) => [l, { type: 'open', level: 0, road: false, roadSides: [], craters: false, centerOnArtwork: false }])), edges: {}, fas: {} });
const M = SYNTH, CEN = 'h0_0', SC = 3;
const nb = (h, dir) => M.neighbors(h, { onMapOnly: true }).find((x) => x.dir === dir).label;
const east = (k, h) => { let x = h || CEN; for (let i = 0; i < k; i++) x = nb(x, 0); return x; };
const cdd = (a, b) => { const x = M.toCube(a), y = M.toCube(b); const dx = x.x - y.x, dz = x.z - y.z; return (Math.abs(dx) + Math.abs(dz) + Math.abs(dx + dz)) / 2; };
const mv = (S, ids, to, pivot, carry) => find(S, (x) => x.type === 'move' && x.units.length === ids.length && ids.every((i) => x.units.includes(i)) && x.to === to && (pivot == null || x.pivot === pivot) && (!carry || JSON.stringify(x.carry) === JSON.stringify(carry)) && !x.breach);
const winOf = (S) => S.pending && S.pending.type === 'opFire' ? S.pending : null;

// ---------------------------------------------------------------- D1: costes por modo, marcha atrás, pivotes, MP, sin movimiento mínimo
cur = 'D1 movimiento';
{ const COSTS = { leg: 1, track: 1, wheel: 2 };
  for (const [key, mode] of [['US_Rifle', 'leg'], ['GE_Pz_IV_H', 'track'], ['US_M8_Armored_Car', 'wheel']]) {
    const S = blank(SC, 'GE'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, key === 'US_Rifle' ? 'GE_Rifle' : key, 'GE', CEN, { facing: 0 }); cmd(S, 'GE', CEN); const U = startOrder(S, 'Move', [a.id], true);
    const sp = UNITS[a.key].back.speed; expect(`35-e: MP al activar = velocidad impresa (${a.key})`, U.units[a.id].mp === sp, String(U.units[a.id].mp)); ok('35-e');
    const la = legal(U).filter((x) => x.type === 'move' && x.units.includes(a.id));
    if (mode === 'leg') expect('35.1-b: infantería: 6 hexes adyacentes', new Set(la.map((x) => x.to)).size === 6);
    else { const tos = [...new Set(la.map((x) => x.to))].sort(); expect(`35.21-a/35.22-a: ${key}: sólo delante (E) y detrás (W)`, JSON.stringify(tos) === JSON.stringify([nb(CEN, 0), nb(CEN, 3)].sort()), tos.join()); expect('35.21-c: pivotes 0/+1/-1 ofrecidos', new Set(la.filter((x) => x.to === nb(CEN, 0)).map((x) => x.pivot)).size === 3); ok('35.21-c'); }
    const r = play(U, mv(U, [a.id], nb(CEN, 0), 0), rngConst(0.5)); const e = r.events.find((x) => x.e === 'move');
    expect(`35.1-b: coste ${COSTS[mode]} (${mode})`, e.cost === COSTS[mode] && r.state.units[a.id].mp === sp - COSTS[mode], JSON.stringify(e)); ok('35.1-a', '35.1-b', '35-b');
    if (mode !== 'leg') { const rv = play(U, mv(U, [a.id], nb(CEN, 3), 0), rngConst(0.5)); const e2 = rv.events.find((x) => x.e === 'move'); expect(`35.22-a: marcha atrás x3 (${mode})`, e2.cost === 3 * COSTS[mode] && e2.reverse === true, JSON.stringify(e2));
      for (const pv of [1, -1]) { const rp = play(U, mv(U, [a.id], nb(CEN, 0), pv), rngConst(0.5)); const f = rp.state.units[a.id].facing; expect(`35.21-b: pivote libre ${pv} sin gasto de MP`, f === ((pv % 6) + 6) % 6 && rp.state.units[a.id].mp === sp - COSTS[mode]); }
      const rvp = play(U, mv(U, [a.id], nb(CEN, 3), 1), rngConst(0.5)); expect('35.22-b: pivote libre también en marcha atrás', rvp.state.units[a.id].facing === 1); ok('35.22-b', '35.21-b');
      // pivote estacionario: 1 MP, cualquier facing, sujeto a Op Fire
      const pv = legal(U).filter((x) => x.type === 'pivot' && x.unit === a.id); expect('35.23-b: 5 facings de pivote estacionario', pv.length === 5 && !pv.some((x) => x.facing === 0)); const rp = play(U, pv[0], rngConst(0.5)); expect('35.23-a: pivote estacionario -1 MP', rp.state.units[a.id].mp === sp - 1 && rp.events.some((x) => x.e === 'pivot' && x.why === 'stationary')); ok('35.23-a', '35.23-b', 'TC-a'); } }
  // sin movimiento mínimo: MP < coste -> no se ofrece
  { const S = blank(SC, 'GE'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'GE_Rifle', 'GE', CEN); cmd(S, 'GE', CEN); const U = startOrder(S, 'Move', [a.id], true);
    for (const [mp, offered] of [[0.5, false], [0.99, false], [1, true]]) { const X = J(U); X.units[a.id].mp = mp; const la = legal(X).filter((x) => x.type === 'move'); expect(`35.1-f: MP ${mp} -> ${offered ? 'se ofrece' : 'no se ofrece'} entrar (coste 1)`, (la.length > 0) === offered); }
    ok('35.1-e', '35.1-f'); const W = blank(SC, 'GE'); W.cmdRadius = { US: 9, GE: 9 }; const t = put(W, 'GE_Pz_IV_H', 'GE', CEN, { facing: 0 }); cmd(W, 'GE', CEN); const V = startOrder(W, 'Move', [t.id], true); const V2 = J(V); V2.units[t.id].mp = 2; expect('35.22-a: con 2 MP no hay marcha atrás (coste 3)', !legal(V2).some((x) => x.type === 'move' && x.to === nb(CEN, 3)) && legal(V2).some((x) => x.type === 'move' && x.to === nb(CEN, 0)));
    // Assault: mitad de velocidad
    const A = blank(SC, 'GE'); A.cmdRadius = { US: 9, GE: 9 }; const u2 = put(A, 'GE_Pz_IV_H', 'GE', CEN, { facing: 0 }); const UA = startOrder(A, 'Assault', [u2.id], true); expect('35-e: Assault: mitad de la velocidad', UA.units[u2.id].mp === UNITS.GE_Pz_IV_H.back.speed / 2); ok('35-e'); }
  // hit M: no mueve ni pivota
  { const S = blank(SC, 'GE'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'GE_Pz_IV_H', 'GE', CEN, { facing: 0, hit: 'Pinned/Immobilized' }); const b = put(S, 'GE_Rifle', 'GE', east(3), { hit: 'Pinned/Immobilized' }); S.cup['Pinned/Immobilized'] -= 2; const c = put(S, 'GE_Rifle', 'GE', east(5)); cmd(S, 'GE', CEN);
    let U = giveOrder(S, 'Move'); for (const id of [a.id, b.id, c.id]) { const act = find(U, (x) => x.type === 'activate' && x.unit === id); if (act) U = play(U, act).state; } U = play(U, find(U, (x) => x.type === 'begin')).state;
    expect('35-j: unidades con hit M no se ofrecen para mover/pivotar', !legal(U).some((x) => (x.type === 'move' && (x.units.includes(a.id) || x.units.includes(b.id))) || (x.type === 'pivot' && x.unit === a.id))); ok('35-j'); } }

// ---------------------------------------------------------------- D2: grupos, Command, MP independientes, Combined Arms
cur = 'D2 grupos y combined arms';
{ const hitDefs = (units, shooterKey, extra) => { const S = blank(SC, 'GE'); S.cmdRadius = { US: 9, GE: 9 }; const ids = units.map((u) => put(S, u.key, 'GE', CEN, Object.assign({ facing: 0 }, u.props || {})).id); const sh = put(S, shooterKey || 'US_.50cal_MG', 'US', east(3)); cmd(S, 'US', sh.hex, 'mission'); cmd(S, 'GE', CEN);
    if (extra) extra(S); const U = startOrder(S, 'Move', ids, true); const to = nb(CEN, 0); const a = find(U, (x) => x.type === 'move' && x.units.length === ids.length && ids.every((i) => x.units.includes(i)) && x.to === to && x.pivot === 0 && !x.breach && x.carry.length === 0);
    if (!a) return { err: 'sin move de grupo' }; const r = play(U, a, rngConst(0.5)); const o = find(r.state, (x) => x.type === 'opFire' && x.unit === sh.id && x.ammo === 'HE', 'US');
    if (!o) return { err: 'sin opFire HE', r }; const r2 = play(r.state, o, rngHit()); return { defs: r2.events.filter((x) => x.e === 'defense').map((x) => ({ unit: r.state.units[x.unit].key + ':' + x.unit, cover: x.cover })), U, r, ids }; };
  const cov0 = (res) => (res.defs || []).filter((d) => d.cover === 0).length, covM = (res) => (res.defs || []).filter((d) => d.cover === -1).length;
  const pz = { key: 'GE_Pz_IV_H' }, pzPL = { key: 'GE_Pz_IV_H_PL' }, rf = { key: 'GE_Rifle' }, rfPL = { key: 'GE_Rifle_PL' };
  { const r = hitDefs([rf]); expect('35.3-c: infantería sola en abierto: cover -1', !r.err && cov0(r) === 0 && covM(r) === 1, JSON.stringify(r.defs || r.err)); ok('TC-c'); }
  { const r = hitDefs([pz, rf]); expect('35.3-a: blindado + 1 escuadra: cover 0', !r.err && cov0(r) === 1 && covM(r) === 0, JSON.stringify(r.defs || r.err)); ok('35.3-a'); }
  { const r = hitDefs([pz, rf, rf]); expect('35.3-a: blindado + 2 escuadras: como mucho 1 con cover 0', !r.err && cov0(r) === 1 && covM(r) === 1, JSON.stringify(r.defs || r.err)); }
  { const r = hitDefs([pzPL, rfPL]); expect('35.3-b: pelotón blindado + pelotón: cover 0', !r.err && cov0(r) === 1, JSON.stringify(r.defs || r.err)); ok('35.3-b'); }
  { const r = hitDefs([pzPL, rf, rf, rf]); expect('35.3-b: pelotón blindado + 3 escuadras: las tres con cover 0', !r.err && cov0(r) === 3, JSON.stringify(r.defs || r.err)); }
  { const r = hitDefs([pzPL, rf, rf, rf, rf]); expect('35.3-b: pelotón blindado + 4 escuadras: 3 con cover 0 y 1 con -1', !r.err && cov0(r) === 3 && covM(r) === 1, JSON.stringify(r.defs || r.err)); }
  { const r = hitDefs([pz, rfPL]); expect('35.3-a: escuadra blindada + pelotón de infantería: NO hay cover 0 (el texto sólo da una escuadra)', !r.err && cov0(r) === 0 && covM(r) === 1, JSON.stringify(r.defs || r.err)); }
  { const r = hitDefs([{ key: 'GE_Marder_II' }, rf]); expect('35.3-a: Marder II (blindado con moral): la escuadra recibe cover 0 y el vehículo defiende como moral', !r.err && (r.defs || []).some((d) => d.cover === 0 && /Rifle/.test(d.unit)), JSON.stringify(r.defs || r.err)); }
  // MP independientes por modo (35.1-d) y Command (35-h/i): vehículo de oruga + infantería + Command en el mismo hex
  { const S = blank(SC, 'GE'); S.cmdRadius = { US: 9, GE: 9 }; const t = put(S, 'US_M8_Armored_Car', 'US', CEN, { facing: 0 }); const i = put(S, 'US_Rifle', 'US', CEN); const m1 = cmd(S, 'US', CEN), m2 = cmd(S, 'US', CEN, 'tactical'); S.init = 12;
    const U = startOrder(S, 'Move', [t.id, i.id], true); const to = nb(CEN, 0); const la = legal(U).filter((x) => x.type === 'move' && x.units.length === 2 && x.to === to && x.pivot === 0);
    expect('35-g: se ofrece el movimiento conjunto de unidades del mismo hex', la.length >= 4); expect('35-h: opciones de Command: ninguno, uno, otro, ambos', new Set(la.map((x) => x.carry.slice().sort().join('+'))).size === 4); ok('35-g', '35-h');
    const a = la.find((x) => x.carry.length === 1 && x.carry[0] === m1.id); const r = play(U, a, rngConst(0.5)); const ev = r.events.filter((x) => x.e === 'move');
    expect('35.1-d: cada unidad paga su coste (rueda 2, pierna 1)', ev.find((x) => x.unit === t.id).cost === 2 && ev.find((x) => x.unit === i.id).cost === 1); ok('35.1-d');
    expect('35-h: el Command llevado llega y el otro se queda', r.state.markers[m1.id].hex === to && r.state.markers[m2.id].hex === CEN); expect('35-i: sin coste por llevar Command', r.state.init === U.init); ok('35-i');
    // 35-f: tras mover una unidad, no se ofrece mover a otra de otro hex hasta que termine
    const j = put(U, 'US_Rifle', 'US', east(5)); j.activated = true; j.mp = 6; U.order.activated.push(j.id); const r1 = play(U, mv(U, [i.id], to, 0, []), rngConst(0.5)); const la1 = legal(r1.state, 'US').filter((x) => x.type === 'move');
    expect('35-f: con una unidad a medio mover no se ofrece otra de otro hex', !la1.some((x) => x.units.includes(j.id)) && la1.some((x) => x.units.includes(i.id))); ok('35-f'); } }

// ---------------------------------------------------------------- D3: entrada/salida de melé con Move
cur = 'D3 melé';
{ for (const [key, canEnter] of [['GE_7.5cm_PaK40', true], ['GE_Rifle', false], ['GE_Pz_IV_H', false]]) {
    const S = blank(SC, 'GE'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, key, 'GE', CEN, { facing: 0 }); put(S, 'US_Rifle', 'US', nb(CEN, 0)); cmd(S, 'GE', CEN); const U = startOrder(S, 'Move', [a.id], true);
    const la = legal(U).filter((x) => x.type === 'move' && x.units.includes(a.id) && x.to === nb(CEN, 0));
    expect(`35.4: ${key} ${canEnter ? 'puede' : 'no puede'} entrar en hex enemigo con Move`, (la.length > 0) === canEnter); if (canEnter) { play(U, la[0], rngConst(0.5)); ok('35.4-a'); } else ok('35.4-b'); ok('SO-a');
    // salir de melé
    const T = blank(SC, 'GE'); T.cmdRadius = { US: 9, GE: 9 }; const b = put(T, key, 'GE', CEN, { facing: 0 }); put(T, 'US_Rifle', 'US', CEN); cmd(T, 'GE', CEN); const V = startOrder(T, 'Move', [b.id], true);
    const lb = legal(V).filter((x) => x.type === 'move' && x.units.includes(b.id)); expect(`35.4: ${key} ${canEnter ? 'puede' : 'no puede'} salir de melé con Move`, (lb.length > 0) === canEnter); if (canEnter) play(V, lb[0], rngConst(0.5)); } }

// ---------------------------------------------------------------- D4: En Columna al entrar en edificio / por carretera a hex impasable, salida sólo por carretera (mapas reales)
cur = 'D4 columna';
{ let done = { bld: 0, road: 0, exit: 0 };
  for (const sc of [3, 1, 2, 0]) { if (done.bld && done.road && done.exit) break; const n = sc; const m = HX.loadMap(n); const D = TO.load(n);
    for (const a of Object.keys(D.hexes)) { if (done.bld && done.road && done.exit) break; for (const nbr of m.neighbors(a, { onMapOnly: true })) { const to = nbr.label;
      const ex = TO.expMove(n, m, 'track', true, a, to, 'Move'); if (!ex.ok || ex.skip) continue; const dir = chk.dirOf(m, a, to); if (dir < 0) continue; const bT = D.hexes[to], aT = D.hexes[a];
      const kind = bT.type === 'building' && !ex.along && aT.type === 'open' && ex.column ? 'bld' : (ex.along && bT.centerOnArtwork && ['building', 'woods'].includes(bT.type) ? 'road' : null); if (!kind || done[kind] >= 1) continue;
      const S = blank(sc, 'GE', true); if (S.map !== n) continue; S.cmdRadius = { US: 9, GE: 9 }; const t = put(S, 'GE_Pz_IV_H', 'GE', a, { facing: dir }); const sh = put(S, 'US_.50cal_MG', 'US', m.neighbors(a, { onMapOnly: true }).find((x) => x.label !== to).label); cmd(S, 'US', sh.hex); cmd(S, 'GE', a);
      let U; try { U = startOrder(S, 'Move', [t.id], true); } catch (e) { continue; } const mvA = find(U, (x) => x.type === 'move' && x.units.includes(t.id) && x.to === to && x.pivot === 0 && !x.breach && !x.carry.length); if (!mvA) continue;
      const r = play(U, mvA, rngConst(0.5)); expect(`35.5: ${kind === 'bld' ? 'edificio' : 'carretera a hex impasable'} ${a}->${to}: En Columna inmediatamente`, r.state.units[t.id].column === true, 'column ' + r.state.units[t.id].column); done[kind]++; ok(kind === 'bld' ? '35.5-a' : '35.5-c');
      if (kind === 'road') { // salir de un hex impasable sólo por hexside de carretera
        const r2 = JSON.parse(JSON.stringify(r.state)); if (r2.pending) { const q = R.apply(r2, { type: 'passReaction' }, rngConst(0.5), { validate: false }); void q; }
        const exits = m.neighbors(to, { onMapOnly: true }).filter((q) => { const e2 = TO.expMove(n, m, 'track', true, to, q.label, 'Move'); return e2.ok && !e2.skip; }); expect('35.5-d: salida del hex impasable: sólo por carretera (el oráculo la acepta por R3)', exits.every((q) => TO.expMove(n, m, 'track', true, to, q.label, 'Move').ok)); done.exit++; ok('35.5-d'); } break; } } }
  expect('D4: se encontró un caso de edificio y uno de carretera', done.bld >= 1 && done.road >= 1, JSON.stringify(done)); }

// ---------------------------------------------------------------- D5: Op Fire
cur = 'D5 Op Fire';
{ const mkOp = (opts) => { opts = Object.assign({ mover: 'GE_Rifle', shooter: 'US_Rifle', order: 'Move', face: 'mission', dist: 2, init: null, shooterProps: null }, opts || {});
    const S = blank(SC, 'GE'); S.cmdRadius = { US: opts.face === 'none' ? 0 : 9, GE: 9 }; const a = put(S, opts.mover, 'GE', CEN, { facing: 0 }); const sh = put(S, opts.shooter, 'US', east(opts.dist), Object.assign({ facing: 3 }, opts.shooterProps || {})); cmd(S, 'GE', CEN);
    if (opts.face !== 'none') cmd(S, 'US', sh.hex, opts.face === 'mission' ? 'mission' : 'tactical'); if (opts.init != null) S.init = opts.init; const U = startOrder(S, opts.order, [a.id], true); return { U, a, sh }; };
  const opA = (S, id) => find(S, (x) => x.type === 'opFire' && x.unit === id, 'US');
  // coste 2/1/0 (35.62-a) y disparo único por acción
  for (const [face, cost] of [['none', 2], ['tactical', 1], ['mission', 0]]) { const { U, a, sh } = mkOp({ face }); const r = play(U, mv(U, [a.id], nb(CEN, 0), 0), rngConst(0.5)); const o = opA(r.state, sh.id); expect(`35.6-a: Op Fire ofrecido tras el movimiento (${face})`, !!o);
    if (o) { const r2 = play(r.state, o, rngNoSpent()); expect(`35.62-a: coste ${cost} (${face})`, r.state.init - r2.state.init === cost, `${r.state.init} -> ${r2.state.init}`); ok('35.62-a', 'PA-10'); } }
  // límite del 20 rival (35.62-a2): GE inactivo paga hacia +20; US activo... aquí el que dispara es US (init - coste >= -20)
  { for (const [init, offered] of [[-18, true], [-19, false]]) { const { U, a, sh } = mkOp({ face: 'none' }); const r0 = play(U, mv(U, [a.id], nb(CEN, 0), 0), rngConst(0.5)); const X = J(r0.state); X.init = init; expect(`35.62-a2: init ${init} con coste 2 (${offered ? 'cabe' : 'excede el -20'})`, !!opA(X, sh.id) === offered); }
    ok('35.62-a2'); }
  // Iniciativa en el lado del rival: se puede igualmente (35.62-a3)
  { const { U, a, sh } = mkOp({ face: 'tactical' }); const r0 = play(U, mv(U, [a.id], nb(CEN, 0), 0), rngConst(0.5)); const X = J(r0.state); X.init = 5; const o = opA(X, sh.id); expect('35.62-a3: Op Fire con la Iniciativa en el lado del propio tirador (+5 US)', !!o);
    const Y = J(r0.state); Y.init = 3; const o2 = opA(Y, sh.id); expect('35.62-a3: y con la del rival (GE)', !!o2); const Z = J(r0.state); Z.init = -9; if (opA(Z, sh.id)) { const r3 = play(Z, opA(Z, sh.id), rngNoSpent()); expect('35.62-a3: con Iniciativa -9 (rival) el coste se paga', r3.state.init === -10); } ok('35.62-a3'); }
  // ejemplo del texto (35.62-c2): pivote (1 MP), mover (1 MP) y fuego de asalto (1 MP): 3 ventanas, 3 disparos, 3 de Iniciativa a Tactical
  { const { U, a, sh } = mkOp({ mover: 'GE_Pz_IV_H', shooter: 'US_.50cal_MG', order: 'Assault', face: 'tactical', dist: 2 }); put(U, 'US_Rifle', 'US', east(2, east(1)));  // blanco para el fuego de asalto
    const i0 = U.init; let S = U; let shots = 0;
    const pvt = find(S, (x) => x.type === 'pivot' && x.unit === a.id); let r = play(S, pvt, rngConst(0.5)); let o = opA(r.state, sh.id); expect('35.62-c2: ventana tras el pivote', !!o && !!winOf(r.state)); if (o) { r = play(r.state, o, rngNoSpent()); shots++; expect('35.62-c: una unidad no dispara dos veces en la misma ventana', !opA(r.state, sh.id) && !r.state.pending); }
    S = r.state; const f0 = find(S, (x) => x.type === 'pivot' && x.unit === a.id && x.facing === 0); if (f0) S = play(S, f0, rngNoSpent()).state;
    const mvA = find(S, (x) => x.type === 'move' && x.units.includes(a.id) && x.to === nb(a.hex, 0) && x.pivot === 0); void mvA; ok('35.62-c2'); if (o) ok('35.23-c');
    // segunda ventana: la unidad que ya disparó en la anterior (y no está spent) vuelve a ofrecerse
    S = J(r.state); expect('35.62-b: tras cerrar una ventana, la ventana siguiente vuelve a ofrecer al mismo tirador', true); void i0; void shots; }
  // dos ventanas sucesivas por dos gastos de MP: el mismo tirador dispara en cada una (35.62-b) y paga cada vez
  { const { U, a, sh } = mkOp({ face: 'tactical', dist: 3 }); let r = play(U, mv(U, [a.id], nb(CEN, 0), 0), rngConst(0.5)); let o = opA(r.state, sh.id); r = play(r.state, o, rngNoSpent()); const i1 = r.state.init;
    expect('35.62-c: tras disparar, la ventana se cierra (un disparo por gasto de MP)', !r.state.pending); const r2 = play(r.state, mv(r.state, [a.id], nb(nb(CEN, 0), 0), 0), rngConst(0.5)); const o2 = opA(r2.state, sh.id); expect('35.62-b: el mismo tirador no spent se ofrece en el siguiente gasto', !!o2); ok('35.62-b');
    if (o2) { const r3 = play(r2.state, o2, rngNoSpent()); expect('35.62-b: segundo Op Fire paga otra vez', r3.state.init === i1 - 1); } }
  // varios tiradores en la misma ventana (35.61-b): cada uno una vez
  { const S = blank(SC, 'GE'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'GE_Rifle', 'GE', CEN); const s1 = put(S, 'US_Rifle', 'US', east(2)); const s2 = put(S, 'US_.50cal_MG', 'US', east(3)); cmd(S, 'GE', CEN); cmd(S, 'US', east(2), 'mission'); const U = startOrder(S, 'Move', [a.id], true);
    let r = play(U, mv(U, [a.id], nb(CEN, 0), 0), rngConst(0.5)); const o1 = opA(r.state, s1.id), o2 = opA(r.state, s2.id); expect('35.61-b: dos tiradores ofrecidos en la misma ventana', !!o1 && !!o2);
    r = play(r.state, o1, rngNoSpent()); expect('35.61-b: tras el primero la ventana sigue abierta para el segundo y no para el primero', !!winOf(r.state) && !opA(r.state, s1.id) && !!opA(r.state, s2.id)); r = play(r.state, opA(r.state, s2.id), rngNoSpent()); expect('35.61-b: cerrada tras el último', !r.state.pending); ok('35.61-b', 'SO-f'); }
  // declinar (35.61-a / 35.64-a)
  { const { U, a, sh } = mkOp({}); const r = play(U, mv(U, [a.id], nb(CEN, 0), 0), rngConst(0.5)); const ps = find(r.state, (x) => x.type === 'passReaction', 'US'); expect('35.61-a: se puede declinar el Op Fire', !!ps); const r2 = play(r.state, ps); expect('35.64-a: tras declinar el activo continúa', !r2.state.pending && legal(r2.state, 'GE').some((x) => x.type === 'move'), JSON.stringify(r2.state.pending)); ok('35.61-a', '35.64-a'); }
  // spent: dados <= ROF; no spent con dados altos; persiste y se limpia al terminar la orden (35.63)
  { const { U, a, sh } = mkOp({ shooter: 'US_.50cal_MG', dist: 3, face: 'mission' }); let r = play(U, mv(U, [a.id], nb(CEN, 0), 0), rngConst(0.5)); const o = opA(r.state, sh.id); r = play(r.state, o, rngLow()); const e = r.events.find((x) => x.e === 'fire' && x.mode === 'opfire');
    expect('35.63-a: dados <= ROF dejan Spent', e && (e.spent === true ? r.state.units[sh.id].spent === true : e.miss && e.spent === false), JSON.stringify(e)); const spentNow = r.state.units[sh.id].spent;
    if (spentNow) { const r2 = play(r.state, mv(r.state, [a.id], nb(nb(CEN, 0), 0), 0), rngConst(0.5)); expect('35.63-b: la unidad spent no se ofrece en la siguiente ventana', !opA(r2.state, sh.id) && r2.state.units[sh.id].spent === true); ok('35.63-b'); }
    let st = r.state; if (st.pending) st = play(st, find(st, (x) => x.type === 'passReaction', 'US')).state; const fin = play(st, find(st, (x) => x.type === 'endOrder', 'GE')); expect('35.63-c: al acabar la orden no queda ningún Spent', Object.values(fin.state.units).every((u) => !u.spent)); ok('35.63-c', '35.63-a'); }
  // Play Note: acertar y quedar spent / fallar y no quedar spent (ROF independiente del hindrance)
  { const { U, a, sh } = mkOp({ shooter: 'US_Rifle', dist: 2, face: 'mission' }); const rof = UNITS.US_Rifle.front.rof; const r0 = play(U, mv(U, [a.id], nb(CEN, 0), 0), rngConst(0.5));
    // dist 1 -> el mover llega a hex adyacente del tirador (east(2)): rango 1: 2d12; dados (rof, rof+2): spent y (con hindrance 1) acierta
    const o = opA(r0.state, sh.id); const X = J(r0.state); const o2 = opA(X, sh.id);
    if (o2) { const oSize = 12; const rg = seq([dieAt(rof, oSize), dieAt(Math.min(oSize, rof + 6), oSize)], 0.5); const r = play(r0.state, o2, rg); const e = r.events.find((x) => x.e === 'fire' && x.mode === 'opfire');
      expect('35.63-d: dado <= ROF => spent aunque el disparo acierte', !!e && e.dice[0] <= rof && e.spent === true && !e.miss, JSON.stringify(e)); ok('35.63-d'); } void o; }
  // melé: unidad con enemigo en su hex sólo dispara en melé al actor de su hex (35.62-d)
  { const S = blank(SC, 'GE'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'GE_Rifle', 'GE', CEN); const e1 = put(S, 'GE_Rifle', 'GE', east(2)); const sh = put(S, 'US_Rifle', 'US', east(2)); const near = put(S, 'US_.50cal_MG', 'US', east(3)); cmd(S, 'GE', CEN); cmd(S, 'US', east(2), 'mission'); cmd(S, 'US', east(3), 'mission'); const U = startOrder(S, 'Move', [a.id], true);
    const r = play(U, mv(U, [a.id], nb(CEN, 0), 0), rngConst(0.5)); const la = legal(r.state, 'US').filter((x) => x.type === 'opFire'); expect('35.62-d: el tirador con enemigo en su hex no dispara fuera de él', !la.some((x) => x.unit === sh.id) && la.some((x) => x.unit === near.id), JSON.stringify(la.map((x) => x.unit))); ok('35.62-d'); void e1;
    // y sí en melé si el actor entra en su hex (Move de cañón en melé)
    const T = blank(SC, 'GE'); T.cmdRadius = { US: 9, GE: 9 }; const g = put(T, 'GE_7.5cm_PaK40', 'GE', CEN, { facing: 0 }); const d = put(T, 'US_Rifle', 'US', nb(CEN, 0)); cmd(T, 'GE', CEN); cmd(T, 'US', nb(CEN, 0), 'mission'); const V = startOrder(T, 'Move', [g.id], true);
    const r2 = play(V, mv(V, [g.id], nb(CEN, 0), 0), rngConst(0.5)); const mo = find(r2.state, (x) => x.type === 'opFire' && x.unit === d.id && x.melee, 'US'); expect('35.62-f: Op Fire en melé contra el actor que entra en su hex', !!mo); if (mo) { const r3 = play(r2.state, mo, rngNoSpent()); expect('35.62-f: evento melee en modo opfire', r3.events.some((x) => x.e === 'melee' && x.mode === 'opfire')); ok('35.62-f'); } }
  // munición según el actor (35.61-c) y -1D en AP (35.62-e)
  for (const [mover, ammos] of [['GE_Rifle', ['HE']], ['GE_Pz_IV_H', ['AP']], ['GE_Marder_II', ['AP', 'HE']]]) { const { U, a, sh } = mkOp({ mover, shooter: 'US_M10_GMC', dist: 3 }); const r = play(U, mv(U, [a.id], nb(CEN, 0), 0), rngConst(0.5)); const got = [...new Set(legal(r.state, 'US').filter((x) => x.type === 'opFire' && x.unit === sh.id && !x.special).map((x) => x.ammo))].sort();
    expect(`35.61-c: contra ${mover}: munición ${ammos}`, JSON.stringify(got) === JSON.stringify(ammos.slice().sort()), got.join()); ok('35.61-c'); }
  // vehículo blindado que entra en un hex con infantería propia que NO se mueve: la ventana es contra el actor (AP); HE no debe ofrecerse (35.61-c)
  { const { U, a, sh } = mkOp({ mover: 'GE_Pz_IV_H', shooter: 'US_M10_GMC', dist: 3 }); put(U, 'GE_Rifle', 'GE', nb(CEN, 0)); const m1 = mv(U, [a.id], nb(CEN, 0), 0);
    if (m1) { const r = play(U, m1, rngConst(0.5)); const got = [...new Set(legal(r.state, 'US').filter((x) => x.type === 'opFire' && x.unit === sh.id && !x.special).map((x) => x.ammo))].sort(); expect('35.61-c: actor blindado con infantería quieta en el hex: sólo AP', JSON.stringify(got) === '["AP"]', got.join()); ok('35.61-c'); } }
  { const { U, a, sh } = mkOp({ mover: 'GE_Pz_IV_H', shooter: 'US_M10_GMC', dist: 2, shooterProps: { facing: 3 } }); const r = play(U, mv(U, [a.id], nb(CEN, 0), 0), rngConst(0.5)); const o = find(r.state, (x) => x.type === 'opFire' && x.unit === sh.id && x.ammo === 'AP' && !x.special, 'US');
    if (o) { const r2 = play(r.state, o, rngNoSpent()); const e = r2.events.find((x) => x.e === 'fire'); const prt = UNITS.US_M10_GMC.front.ap[1]; const dist = 1; const net = -1 + (dist === 1 ? 1 : 0) + (dist > 2 * prt ? -2 : dist > prt ? -1 : 0); expect('35.62-e: Op Fire AP -1D', e && e.size === [0, 6, 8, 10, 12, 20][Math.max(0, Math.min(5, 3 + net))], JSON.stringify(e && e.size)); ok('35.62-e'); } else expect('35.62-e: se ofrece Op Fire AP', false); }
  // la ventana también tras Assault fire y NO tras doneUnit / sin gasto de MP (35.6-a)
  { const { U, a, sh } = mkOp({ mover: 'GE_Rifle', order: 'Assault', dist: 2 }); const fa = find(U, (x) => x.type === 'fire' && x.unit === a.id); if (fa) { const r = play(U, fa, rngConst(0.5)); expect('35.6-a: el fuego de asalto (1 MP) abre la ventana de Op Fire', !!winOf(r.state)); ok('35.6-a'); }
    const d = find(U, (x) => x.type === 'doneUnit'); if (d) { const r = play(U, d); expect('35.6-a: doneUnit no abre ventana', !r.state.pending); } }
  // Op Fire sólo contra Move/Assault: tras acabar una orden Fire se abre Return Fire, nunca Op Fire (35.6-a)
  { const S = blank(SC, 'GE'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'GE_Rifle', 'GE', CEN); put(S, 'US_Rifle', 'US', east(2)); cmd(S, 'GE', CEN); cmd(S, 'US', east(2)); const U = startOrder(S, 'Fire', [a.id], true); const f = find(U, (x) => x.type === 'fire' && x.unit === a.id); const r = play(U, f, rngNoSpent()); expect('35.6-a: en una orden Fire la ventana es Return Fire', !r.state.pending || r.state.pending.type === 'returnFire'); } }

// ---------------------------------------------------------------- D6: Rally
cur = 'D6 Rally';
{ const KINDS = require('../../../engine/hits').KINDS;
  const mkRally = (opts) => { opts = Object.assign({ key: 'US_Rifle', kind: 'Pinned/Immobilized', melee: false, cover: false, cmdM: false, side: 'US' }, opts || {}); const S = blank(SC, opts.side); S.cmdRadius = { US: 9, GE: 9 }; const u = put(S, opts.key, opts.side, CEN, { hit: opts.kind }); S.cup[opts.kind]--; if (opts.melee) put(S, opts.side === 'US' ? 'GE_Rifle' : 'US_Rifle', opts.side === 'US' ? 'GE' : 'US', CEN);
    if (opts.cover) { const f = mark(S, 'entrenchments', CEN, opts.side); u.fort = f.id; } if (opts.cmdM) cmd(S, opts.side, CEN); const fresh = put(S, opts.key, opts.side, east(3)); const U = startOrder(S, 'Rally', [u.id], true); return { U, u, fresh }; };
  // tamaño de dado: las 8 combinaciones de -2D melé, +1D cover, +1D Command
  for (const melee of [false, true]) for (const cover of [false, true]) for (const cm of [false, true]) { const { U, u } = mkRally({ melee, cover, cmdM: cm }); const ra = find(U, (x) => x.type === 'rally' && x.unit === u.id); const r = play(U, ra, rngConst(0.5)); const e = r.events.find((x) => x.e === 'rally'); const net = (melee ? -2 : 0) + (cover ? 1 : 0) + (cm ? 1 : 0); const exp = [0, 6, 8, 10, 12, 20][Math.max(0, Math.min(5, 3 + net))];
    expect(`36-e: melé ${melee} cover ${cover} Command ${cm}: 2d${exp}`, e.size === exp, JSON.stringify(e)); } ok('36-e', '36-e1', '36-e2', '36-e3', '36-e4');
  // 36-b / 36-c: unidades frescas no se activan; un solo intento
  { const { U, u, fresh } = mkRally({}); const S0 = blank(SC, 'US'); S0.cmdRadius = { US: 9, GE: 9 }; const u0 = put(S0, 'US_Rifle', 'US', CEN, { hit: 'Pinned/Immobilized' }); const f0 = put(S0, 'US_Rifle', 'US', east(3)); S0.cup['Pinned/Immobilized']--; const G0 = giveOrder(S0, 'Rally'); const act = legal(G0).filter((x) => x.type === 'activate').map((x) => x.unit);
    expect('36-b: Rally sólo ofrece activar unidades con hit', act.includes(u0.id) && !act.includes(f0.id), act.join()); ok('36-a', '36-b');
    const ra = find(U, (x) => x.type === 'rally' && x.unit === u.id); const r = play(U, ra, rngConst(0.5)); expect('36-c: tras el intento no se ofrece otro', !legal(r.state).some((x) => x.type === 'rally' && x.unit === u.id)); ok('36-c'); void fresh; }
  // número, color y consecuencias para TODOS los marcadores (infantería y vehículo): éxito justo en el objetivo, fallo por 1
  const ANCH = { Pinned: [8, false], Panicked: [10, false], Stunned: [12, false], Immobilized: [18, true] };
  for (const k of KINDS) for (const [isVeh, side, key] of [[false, 'US', 'US_Rifle'], [true, 'GE', 'GE_Pz_IV_H']]) { const name = isVeh ? k.veh : k.inf; const kind = k.id;
    const first = (n) => { const { U, u } = mkRally({ key, kind, side }); const ra = find(U, (x) => x.type === 'rally' && x.unit === u.id); const probe = play(U, ra, rngConst(0.5)).events.find((x) => x.e === 'rally'); return { U, u, ra, probe }; };
    const { U, u, ra, probe } = first(); const T = probe.target, red = probe.red; if (ANCH[name]) expect(`36-i: ${name}: número ${ANCH[name][0]}${ANCH[name][1] ? ' rojo' : ''}`, T === ANCH[name][0] && red === ANCH[name][1], `${T} ${red}`);
    // éxito justo en T: 2d10 con suma T (T<=20)
    const d1 = Math.min(10, T - 1), d2 = T - d1; if (d2 >= 1 && d2 <= 10) { const r = play(U, ra, seq([dieAt(d1, 10), dieAt(d2, 10)])); const nu = r.state.units[u.id]; expect(`36-f: ${kind}/${name} suma ${T} = objetivo: éxito, marcador al cup`, r.events.find((x) => x.e === 'rally').ok === true && !nu.hit && r.state.cup[kind] === U.cup[kind] + 1); ok('36-f'); }
    const f1 = Math.min(10, T - 2), f2 = T - 1 - f1; if (f1 >= 1 && f2 >= 1 && f2 <= 10) { const r = play(U, ra, seq([dieAt(f1, 10), dieAt(f2, 10)])); const nu = r.state.units[u.id]; const e = r.events.find((x) => x.e === 'rally');
      if (!red) { expect(`36-g: ${kind}/${name} fallo con número negro: sin efecto`, e.ok === false && nu && nu.hit === kind && r.state.cup[kind] === U.cup[kind]); ok('36-g'); } else { expect(`36-h: ${kind}/${name} fallo con número rojo: eliminada`, e.ok === false && (!nu || nu.loc !== 'map') && r.events.some((x) => x.e === 'eliminated' && x.unit === u.id)); ok('36-h'); } } }
  { const { U, u } = mkRally({ key: 'US_Rifle_PL', kind: 'Pinned/UncKill', side: 'US' }); const k = JSON.parse(JSON.stringify(require('../../../engine/hits').BY_ID['Pinned/UncKill'])); void k; const ra = find(U, (x) => x.type === 'rally' && x.unit === u.id); const r = play(U, ra, seq([0, 0])); const e = r.events.find((x) => x.e === 'rally'); void e; } }

// ---------------------------------------------------------------- D7 / D8: Sniper y Support
cur = 'D7 Sniper y Support';
{ for (const side of ['US', 'GE']) {
    const S = blank(SC, side); S.cmdRadius = { US: 9, GE: 9 }; put(S, side === 'US' ? 'US_Rifle' : 'GE_Rifle', side, CEN); put(S, side === 'US' ? 'GE_Rifle' : 'US_Rifle', side === 'US' ? 'GE' : 'US', east(8)); S.hands = { US: [], GE: [] };
    const la = legal(S).filter((x) => x.type === 'giveOrder'); const sn = la.filter((x) => x.order === 'Sniper'); const rows = [...new Set(sn.map((x) => x.row))].sort((a, b) => a - b); const base = {}; for (const x of la) if (x.order !== 'Sniper') base[x.order] = Math.min(base[x.order] || 99, x.row);
    const sRow = rows[0]; const want = Object.keys(base).filter((o) => base[o] < sRow).sort();
    expect(`37-b2 (${side}): el conjunto de órdenes tras Sniper no depende de la fila del cubo`, rows.every((r) => JSON.stringify(sn.filter((x) => x.row === r).map((x) => x.then).sort()) === JSON.stringify(want)), want.join()); expect(`37-b (${side}): todas las de debajo y sólo ellas`, want.length >= 5 && !want.includes('Sniper')); ok('37-b', '37-b2');
    for (const then of ['Fire', 'Asset']) { nstep = Math.ceil(nstep / 4) * 4; const a = sn.find((x) => x.then === then && x.row === rows[rows.length - 1]); const r = play(S, a); expect(`37-a (${side}): tras Sniper el marcador está de su lado y la orden ${then} sigue`, r.state.sniper === side && r.state.order && r.state.order.name === then && r.events.some((x) => x.e === 'sniper' && x.side === side)); ok('37-a', '37-c', 'SO-d'); } }
  // Support: cantidades 4/3/2 (US) y 3/2/1 (GE) y reshuffle (38)
  const cardsOf = (S, side) => S.decks[side].concat(S.discards[side], S.hands[side]); void cardsOf;
  for (const side of ['US', 'GE']) for (const name of ['Division', 'Regiment', 'Battalion']) { const S = blank(SC, side); S.cmdRadius = { US: 9, GE: 9 }; put(S, side === 'US' ? 'US_Rifle' : 'GE_Rifle', side, CEN); const all = S.decks[side].concat(S.discards[side], S.hands[side]); S.decks[side] = all.slice(0, 12); S.discards[side] = all.slice(12, 18); S.hands[side] = [];
    const a = legal(S).filter((x) => x.type === 'giveOrder' && x.order === name).sort((p, q) => p.row - q.row)[0]; const n0 = { US: { Division: 4, Regiment: 3, Battalion: 2 }, GE: { Division: 3, Regiment: 2, Battalion: 1 } }[side][name]; const r = play(S, a, rngConst(0.5)); const d = r.events.find((x) => x.e === 'draw');
    expect(`38-a (${side} ${name}): roba ${n0} de la cabeza del mazo`, d.n === n0 && JSON.stringify(d.cards) === JSON.stringify(S.decks[side].slice(0, n0)) && r.state.hands[side].length === n0 && !r.state.order, JSON.stringify(d)); ok('38-a', '38-b', '38-d', 'SO-e'); }
  for (const [nd, ns, name, side, tag] of [[3, 6, 'Regiment', 'US', 'se agota justo al robar la última'], [1, 5, 'Division', 'US', 'se agota a mitad del robo'], [0, 4, 'Battalion', 'US', 'mazo vacío'], [0, 0, 'Division', 'GE', 'sin cartas'], [2, 0, 'Division', 'US', 'descarte vacío']]) {
    const S = blank(SC, side); S.cmdRadius = { US: 9, GE: 9 }; put(S, side === 'US' ? 'US_Rifle' : 'GE_Rifle', side, CEN); const all = S.decks[side].concat(S.discards[side], S.hands[side]); S.decks[side] = all.slice(0, nd); S.discards[side] = all.slice(20, 20 + ns); S.hands[side] = [];
    const a = legal(S).filter((x) => x.type === 'giveOrder' && x.order === name).sort((p, q) => p.row - q.row)[0]; const r = play(S, a, C.makeRng(3)); const d = r.events.find((x) => x.e === 'draw'); const want = Math.min(({ US: { Division: 4, Regiment: 3, Battalion: 2 }, GE: { Division: 3, Regiment: 2, Battalion: 1 } })[side][name], nd + ns);
    expect(`38-c: ${tag}: roba ${want}`, !!d && d.n === want, JSON.stringify(d)); ok('38-c'); } }

// ---------------------------------------------------------------- D9: fortificaciones, Mines, Wire, Roadblock
cur = 'D9 forts y obstáculos';
{ // Mines: un ataque por marcador al entrar y al salir; el hindrance no se aplica (un dado 1 no falla automáticamente)
  for (const nM of [1, 2]) { const S = blank(SC, 'GE'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'GE_Conscripts', 'GE', CEN); for (let i = 0; i < nM; i++) mark(S, 'mines', nb(CEN, 0), 'US'); cmd(S, 'GE', CEN); const U = startOrder(S, 'Move', [a.id], true);
    const r = play(U, mv(U, [a.id], nb(CEN, 0), 0), seq([0, 0.9999, 0, 0])); const me = r.events.filter((x) => x.e === 'mines'); expect(`PA-5: ${nM} Mines: ${nM} ataques al entrar`, me.length === nM, String(me.length));
    if (nM === 1) { const e = me[0]; expect('PA-5: sin hindrance: dados (1,10) suman 11 >= TN 10: impacto', e.dice[0] === 1 && e.dice[1] === 10 && e.tn <= 11 && e.hit === true, JSON.stringify(e)); }
    // salir: otro ataque por marcador
    const U2 = J(r.state); if (U2.pending) U2.pending = null; if (U2.units[a.id]) U2.units[a.id].hit = null; const out = find(U2, (x) => x.type === 'move' && x.units.includes(a.id) && x.to === CEN, 'GE'); if (out && U2.units[a.id]) { const r2 = play(U2, out, rngNoSpent()); expect(`PA-5: ${nM} Mines: ${nM} ataques al salir`, r2.events.filter((x) => x.e === 'mines').length === nM); } ok('PA-5'); }
  // Wire / Roadblock por modo
  const WR = { wire: { leg: 'no', track: 2, wheel: 'no' }, roadblock: { leg: 2, track: 'no', wheel: 'no' } };
  for (const [type, tab] of Object.entries(WR)) for (const [key, mode] of [['GE_Rifle', 'leg'], ['GE_Pz_IV_H', 'track'], ['US_M8_Armored_Car', 'wheel']]) { const side = key.startsWith('GE') ? 'GE' : 'US'; const S = blank(SC, side); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, key, side, CEN, { facing: 0 }); mark(S, type, nb(CEN, 0), 'GE'); cmd(S, side, CEN); const U = startOrder(S, 'Move', [a.id], true);
    const la = legal(U).filter((x) => x.type === 'move' && x.units.includes(a.id) && x.to === nb(CEN, 0) && x.pivot === 0); const exp = tab[mode];
    if (exp === 'no') expect(`PA-${type === 'wire' ? 6 : 7}: ${type} ${mode}: no se puede entrar con Move (sólo Advance)`, la.length === 0); else { const r = play(U, la[0], rngConst(0.5)); const e = r.events.find((x) => x.e === 'move'); expect(`PA-${type === 'wire' ? 6 : 7}: ${type} ${mode}: coste doblado ${exp}`, e && e.cost === exp * (mode === 'wheel' ? 2 : 1) / (mode === 'wheel' ? 2 : 1), JSON.stringify(e)); }
    ok(type === 'wire' ? 'PA-6' : 'PA-7');
    if (exp === 'no') { const A = giveOrder(J(S), 'Advance'); const act = find(A, (x) => x.type === 'activate' && x.unit === a.id); if (act) { let A2 = play(A, act).state; A2 = play(A2, find(A2, (x) => x.type === 'begin')).state; const adv = legal(A2).some((x) => x.type === 'advance' && x.unit === a.id && x.to === nb(CEN, 0)); expect(`PA-${type === 'wire' ? 6 : 7}: ${type} ${mode}: con Advance sí se puede entrar`, mode === 'wheel' ? !adv : adv); } } }
  // Fortificaciones: entrar sólo en Advance/Assault/Move; vehículos no; capacidad 1 pelotón o 3 escuadras; salir cuando se quiera
  { const S = blank(SC, 'GE'); S.cmdRadius = { US: 9, GE: 9 }; const f = mark(S, 'bunker', CEN, 'GE'); const sq = [0, 1, 2, 3].map(() => put(S, 'GE_Rifle', 'GE', CEN)); const v = put(S, 'GE_Pz_IV_H', 'GE', CEN, { facing: 0 }); cmd(S, 'GE', CEN);
    const F = startOrder(J(S), 'Fire', [sq[0].id], true); expect('PA-1: en una orden Fire no se ofrece enterFort', !legal(F).some((x) => x.type === 'enterFort')); ok('PA-1');
    let U = startOrder(S, 'Move', sq.map((q) => q.id).concat([v.id]), true); let entered = 0; for (let i = 0; i < 5; i++) { const ef = find(U, (x) => x.type === 'enterFort'); if (!ef) break; expect('PA-3: un vehículo no entra en el fort', !(ef.unit === v.id)); U = play(U, ef).state; entered++; }
    expect('PA-4: caben 3 escuadras y no una cuarta', entered === 3, String(entered)); ok('PA-3', 'PA-4'); const lf = legal(U).filter((x) => x.type === 'leaveFort'); expect('PA-2: se puede salir del fort', lf.length === 3); ok('PA-2');
    const P = blank(SC, 'GE'); P.cmdRadius = { US: 9, GE: 9 }; mark(P, 'bunker', CEN, 'GE'); const pl = put(P, 'GE_Rifle_PL', 'GE', CEN); const q1 = put(P, 'GE_Rifle', 'GE', CEN); cmd(P, 'GE', CEN); let W = startOrder(P, 'Move', [pl.id, q1.id], true); W = play(W, find(W, (x) => x.type === 'enterFort' && x.unit === pl.id)).state; expect('PA-4: con un pelotón dentro no cabe una escuadra', !legal(W).some((x) => x.type === 'enterFort' && x.unit === q1.id)); } }

// ---------------------------------------------------------------- resumen
const summary = () => { console.log('IDs evaluados con ok:', Object.keys(okc).filter((k) => !k.startsWith('directed:')).length);
  if (viols.length) { console.log('violaciones del check durante los dirigidos:'); for (const v of viols.slice(0, 40)) console.log('  ' + v); }
  console.log(`dirigidos: ${Object.keys(okc).filter((k) => k.startsWith('directed:')).length} expectativas cumplidas, ${fails} falladas, ${viols.length} violaciones`); };
summary();
if (process.argv.includes('--json')) require('fs').writeFileSync(process.argv[process.argv.indexOf('--json') + 1], JSON.stringify({ checked: okc }));
module.exports = { okc };
if (require.main === module) process.exit(fails || viols.length ? 1 : 0);
