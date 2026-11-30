'use strict';
// AUDIT4: auditoría línea a línea de las reglas 30-32 del Rulebook (General Rules, Advance, Assault), más el Summary of Orders.
// El Rulebook salta de la 10 a la 20 y de la 26 a la 30 (no existen reglas 11-19 ni 27-29: ver engine/AUDIT4.md).
// Cada caso cita la regla. Registro regla -> estado -> función en engine/AUDIT4.md. Dudas: RULES_DOUBTS.md (A4-n).
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const MV = require('../engine/movement');
const HIT = require('../engine/hits');
const TB = require('../engine/tables');
const CB = require('../engine/combat');

const loose = (...vals) => { let i = 0; return () => vals[Math.min(i++, vals.length - 1)]; };
function blank(map = 0) {
  const S = R.createState(map, { seed: 1 });
  S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.order = null; S.pending = null; S.phase = 'play'; S.placement = null; S.hands = { US: [], GE: [] }; S.init = 5;
  return S;
}
const U = (S, key, hex, props) => C.spawnUnit(S, key, C.UNITS[key].side, hex, Object.assign({ loc: 'map' }, props || {}));
const CMD = (S, side, hex, face) => { const m = { id: C.newId(S, 'm'), type: 'command', side, loc: 'map', hex, face: face || 'mission' }; S.markers[m.id] = m; return m; };
const apply = (S, a, rng) => { const r = R.apply(S, a, rng || loose(0.5)); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r; };
const legal = (S, side, type) => R.legalActions(S, side || 'US').filter((a) => !type || a.type === type);
const ORD = (S, side, name, stage, ids) => { S.order = { side, row: 5, name, stage: stage || 'act', activated: ids || [], autoEnd: false, via: null }; return S; };
// hit markers (hits.js): M = no mover; F = no disparar; F+M
const HM = 'Pinned/Immobilized', HF = 'Suppressed/Panicked', HFM = 'Broken/Stunned';
let n = 0; const ok = (name, fn) => { try { fn(); } catch (e) { e.message = `[${name}] ${e.message}`; throw e; } n++; };
const axisOf = (dir) => dir % 3;

// ======================================================================== 30 GENERAL RULES
ok('30 paso 1-3: el cubo mueve el peón (nº de casilla) y se elige la orden de su casilla (según nacionalidad) o cualquiera inferior', () => {
  for (const side of ['US', 'GE']) {
    const S = blank(); S.matrix = [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]; S.init = side === 'US' ? 5 : -5;
    const offered = new Set(legal(S, side, 'giveOrder').map((a) => a.order));
    const names = TB.ORDER_MATRIX[side]; const expect = new Set([1, 2, 3, 4, 5].map((r) => names[r]));
    assert.deepStrictEqual([...offered].sort(), [...expect].sort(), side);
    const a = legal(S, side, 'giveOrder')[0]; const S1 = apply(S, a).state;
    assert.strictEqual(S1.matrix[5], 0, 'cubo retirado'); assert.strictEqual(S1.init, 0, 'peón 5 casillas hacia el rival');
  }
  // las columnas difieren por nacionalidad (Track Display): fila 5 = Advance (US) / Assault (GE); fila 7 = Assault (US) / Sniper (GE)
  assert.strictEqual(TB.ORDER_MATRIX.US[5], 'Advance'); assert.strictEqual(TB.ORDER_MATRIX.GE[5], 'Assault');
  assert.strictEqual(TB.ORDER_MATRIX.US[7], 'Assault'); assert.strictEqual(TB.ORDER_MATRIX.GE[7], 'Sniper');
});
ok('30 inicio: sólo da órdenes quien tiene la Iniciativa (su lado del 0, o el 0 con Fate)', () => {
  const S = blank(); S.init = 3; assert.strictEqual(R.toAct(S), 'US'); S.init = -3; assert.strictEqual(R.toAct(S), 'GE');
  S.init = 0; S.fate = 'GE'; assert.strictEqual(R.toAct(S), 'GE'); S.fate = 'US'; assert.strictEqual(R.toAct(S), 'US');
  S.init = -3; assert.strictEqual(legal(S, 'US').filter((a) => a.type === 'giveOrder').length, 0, 'el que no tiene Iniciativa no da órdenes');
});
ok('30 una orden anunciada se completa entera antes de la siguiente (nadie da otra orden a mitad)', () => {
  const S = blank(); U(S, 'US_Rifle', 'O8'); S.matrix = [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  const S1 = apply(S, legal(S, 'US', 'giveOrder').find((a) => a.order === 'Move')).state;
  assert.ok(S1.order && legal(S1, 'US', 'giveOrder').length === 0 && legal(S1, 'GE', 'giveOrder').length === 0);
});
ok('30 paso 5: "pasar" es posible (endOrder) y el cubo ya se pagó', () => {
  const S = blank(); U(S, 'US_Rifle', 'O8'); S.matrix = [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  const S1 = apply(S, legal(S, 'US', 'giveOrder').find((a) => a.order === 'Fire')).state;
  assert.ok(legal(S1, 'US', 'endOrder').length === 1);
  const S2 = apply(S1, { type: 'endOrder' }).state; assert.strictEqual(S2.order, null);
  assert.strictEqual(S2.matrix.reduce((a, b) => a + b, 0), 9, 'el cubo no vuelve');
});

// ---- 30.1 activación
function costSetup() {
  const S = blank(); CMD(S, 'US', 'O1', 'mission'); CMD(S, 'US', 'O12', 'tactical');
  const m = C.getMap(S);
  const a = U(S, 'US_Rifle', 'O1'); const b = U(S, 'US_Rifle', 'O11'); const c = U(S, 'US_Rifle', 'O6');
  assert.ok(m.distance('O1', 'O11') > 3 && m.distance('O12', 'O11') <= 3 && m.distance('O1', 'O6') > 3 && m.distance('O12', 'O6') > 3);
  return { S, a, b, c };
}
ok('30.1 a/b/c: Mission 0, Tactical 1, Out of Command 2 de Iniciativa por unidad activada', () => {
  const { S, a, b, c } = costSetup();
  assert.deepStrictEqual([a, b, c].map((u) => C.cmdStatus(S, u)), ['mission', 'tactical', 'none']);
  ORD(S, 'US', 'Move', 'prep');
  let r = apply(S, { type: 'activate', unit: a.id }); assert.strictEqual(r.state.init, 5);
  r = apply(r.state, { type: 'activate', unit: b.id }); assert.strictEqual(r.state.init, 4);
  r = apply(r.state, { type: 'activate', unit: c.id }); assert.strictEqual(r.state.init, 2);
  assert.strictEqual(r.state.order.activated.length, 3);
  assert.strictEqual(r.state.units[a.id].activated, true, 'activada = dorso');
});
ok('30.1: no se puede activar una unidad si el peón pasara del "20" del oponente (Tactical 1 sí, OOC 2 no con el peón en -19)', () => {
  const { S, a, b, c } = costSetup(); ORD(S, 'US', 'Move', 'prep'); S.init = -19;
  const ids = legal(S, 'US', 'activate').map((x) => x.unit);
  assert.ok(ids.includes(a.id) && ids.includes(b.id) && !ids.includes(c.id));
  const S1 = apply(S, { type: 'activate', unit: b.id }).state; assert.strictEqual(S1.init, -20);
  assert.ok(!legal(S1, 'US', 'activate').some((x) => x.unit === c.id) && legal(S1, 'US', 'activate').some((x) => x.unit === a.id), 'Mission (0) siempre');
  // GE: espejo
  const T = blank(); const g = U(T, 'GE_Rifle', 'O8'); ORD(T, 'GE', 'Move', 'prep'); T.init = 19; assert.ok(!legal(T, 'GE', 'activate').some((x) => x.unit === g.id), 'OOC +2 -> 21 > 20');
  CMD(T, 'GE', 'O8', 'tactical'); assert.ok(legal(T, 'GE', 'activate').some((x) => x.unit === g.id), 'Tactical +1 -> 20');
});
ok('30.1: una unidad puede activarse en varias órdenes del mismo turno; sólo unidades propias', () => {
  const S = blank(); const a = U(S, 'US_Rifle', 'O8'); const g = U(S, 'GE_Rifle', 'O12'); CMD(S, 'US', 'O8'); S.matrix = [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  let S1 = apply(S, legal(S, 'US', 'giveOrder').find((x) => x.order === 'Move')).state;
  assert.ok(!legal(S1, 'US', 'activate').some((x) => x.unit === g.id));
  S1 = apply(S1, { type: 'activate', unit: a.id }).state; S1 = apply(S1, { type: 'endOrder' }).state; assert.strictEqual(S1.units[a.id].activated, false);
  S1.init = 5; S1 = apply(S1, legal(S1, 'US', 'giveOrder').find((x) => x.order === 'Fire')).state;
  assert.ok(legal(S1, 'US', 'activate').some((x) => x.unit === a.id), 'segunda activación en el mismo turno');
});
ok('30 paso 4: la activación, el despliegue y el muster ocurren antes de actuar (tras "begin" ya no se activa)', () => {
  const S = blank(); U(S, 'US_Rifle', 'O8'); CMD(S, 'US', 'O8'); ORD(S, 'US', 'Move', 'prep');
  assert.ok(legal(S, 'US', 'activate').length === 1);
  const S1 = apply(S, { type: 'begin' }).state; assert.strictEqual(legal(S1, 'US', 'activate').length, 0);
});
ok('Summary ALL / 30.1: las unidades activadas se muestran por su dorso (3.24)', () => {
  const S = blank(); const a = U(S, 'US_Rifle', 'O8'); assert.strictEqual(C.face(a), C.def(a).front); a.activated = true; assert.strictEqual(C.face(a), C.def(a).back);
});

// ---- 30.21 Deploy
ok('30.21 Deploy: el pelotón sale del mapa y 3 escuadras de igual nombre ocupan su hex (mismo arco), activadas y con sus MP; sigue activado para la orden', () => {
  const S = blank(); const p = U(S, 'US_M4A1_PL', 'O8', { facing: 2, activated: true, mp: 5 }); CMD(S, 'US', 'O8'); ORD(S, 'US', 'Move', 'prep', [p.id]);
  const r = apply(S, { type: 'deployPlatoon', unit: p.id }).state;
  assert.ok(!r.units[p.id]); const sq = C.unitList(r);
  assert.strictEqual(sq.length, 3); assert.ok(sq.every((u) => u.key === 'US_M4A1' && u.hex === 'O8' && u.facing === 2 && u.activated && u.mp === 5));
  assert.deepStrictEqual(r.order.activated.slice().sort(), sq.map((u) => u.id).sort());
});
ok('30.21 Deploy: debe estar en Mission/Tactical Command (Out of Command no puede); y sólo en la preparación', () => {
  const S = blank(); const p = U(S, 'US_Rifle_PL', 'O8', { activated: true }); ORD(S, 'US', 'Move', 'prep', [p.id]);
  assert.ok(!legal(S, 'US', 'deployPlatoon').length, 'sin Command: no');
  CMD(S, 'US', 'O8', 'tactical'); assert.ok(legal(S, 'US', 'deployPlatoon').length === 1);
  S.order.stage = 'act'; assert.ok(!legal(S, 'US', 'deployPlatoon').length, 'ya en la acción: no');
});
ok('30.21 Deploy: el hit marker del pelotón pasa a UNA de las tres escuadras; las otras dos salen frescas', () => {
  const S = blank(); const p = U(S, 'US_Rifle_PL', 'O8', { activated: true, hit: HM }); CMD(S, 'US', 'O8'); ORD(S, 'US', 'Move', 'prep', [p.id]);
  const r = apply(S, { type: 'deployPlatoon', unit: p.id }).state; const sq = C.unitList(r);
  assert.strictEqual(sq.filter((u) => u.hit).length, 1); assert.strictEqual(sq.find((u) => u.hit).hit, HM); assert.strictEqual(sq.filter((u) => C.isFresh(u)).length, 2);
});
ok('30.21 Deploy: lo desplegado no vuelve a mustear en la misma orden (A4-1); otro pelotón sí puede desplegarse', () => {
  const S = blank(); const p = U(S, 'US_Rifle_PL', 'O8', { activated: true }); const q = U(S, 'US_Rifle_PL', 'O9', { activated: true }); CMD(S, 'US', 'O8'); ORD(S, 'US', 'Move', 'prep', [p.id, q.id]);
  const r = apply(S, { type: 'deployPlatoon', unit: p.id }).state;
  assert.ok(!legal(r, 'US', 'muster').length); assert.ok(legal(r, 'US', 'deployPlatoon').some((a) => a.unit === q.id));
});
ok('30.1/30.21 un pelotón con hit marker F y/o M puede ACTIVARSE para desplegarse (las otras 2 escuadras salen frescas y actúan)', () => {
  for (const order of ['Fire', 'Move', 'Advance', 'Assault']) {
    const S = blank(); const p = U(S, 'US_Rifle_PL', 'O8', { hit: HFM }); CMD(S, 'US', 'O8'); ORD(S, 'US', order, 'prep');
    assert.ok(C.cannotFire(p) && C.cannotMove(p));
    assert.ok(legal(S, 'US', 'activate').some((a) => a.unit === p.id), order + ': el pelotón con F+M puede activarse');
    let r = apply(S, { type: 'activate', unit: p.id }).state; r = apply(r, { type: 'deployPlatoon', unit: p.id }).state; r = apply(r, { type: 'begin' }).state;
    const fresh = C.unitList(r).filter((u) => C.isFresh(u)); const hitSq = C.unitList(r).find((u) => u.hit); assert.strictEqual(fresh.length, 2);
    if (order === 'Advance') for (const u of fresh) assert.ok(legal(r, 'US', 'advance').some((a) => a.unit === u.id && a.to), 'las frescas pueden avanzar');
    if (order === 'Move' || order === 'Assault') for (const u of fresh) assert.ok(legal(r, 'US', 'move').some((a) => a.units.includes(u.id)), 'las frescas pueden mover');
    if (order === 'Move' || order === 'Assault') assert.ok(!legal(r, 'US', 'move').some((a) => a.units.includes(hitSq.id)), 'la golpeada no mueve');
    if (order === 'Advance') assert.ok(!legal(r, 'US', 'advance').some((a) => a.unit === hitSq.id), 'la golpeada no avanza');
  }
  // Fire: sin enemigos a la vista no hay disparos, así que se comprueba con un blanco
  { const S = blank(); const p = U(S, 'US_Rifle_PL', 'O8', { hit: HFM }); U(S, 'GE_Rifle', 'O10'); CMD(S, 'US', 'O8'); ORD(S, 'US', 'Fire', 'prep');
    let r = apply(S, { type: 'activate', unit: p.id }).state; r = apply(r, { type: 'deployPlatoon', unit: p.id }).state; r = apply(r, { type: 'begin' }).state;
    const f = legal(r, 'US', 'fire').map((a) => a.unit); const hitSq = C.unitList(r).find((u) => u.hit);
    assert.ok(f.length > 0 && !f.includes(hitSq.id)); }
  // sin Command no puede desplegar => no hay motivo para activarla con F/M
  const S = blank(); const p = U(S, 'US_Rifle_PL', 'O8', { hit: HFM }); ORD(S, 'US', 'Fire', 'prep');
  assert.ok(!legal(S, 'US', 'activate').some((a) => a.unit === p.id));
  // Rally (36): sólo con hit marker; una fresca no
  const T = blank(); const f = U(T, 'US_Rifle_PL', 'O8'); CMD(T, 'US', 'O8'); ORD(T, 'US', 'Rally', 'prep'); assert.ok(!legal(T, 'US', 'activate').some((a) => a.unit === f.id));
});

// ---- 30.22 Muster
function musterSetup(mod) {
  const S = blank(); const sq = [0, 1, 2].map(() => U(S, 'US_Rifle', 'O8', { activated: true, mp: 6 })); CMD(S, 'US', 'O8');
  if (mod) mod(S, sq); ORD(S, 'US', 'Move', 'prep', sq.map((u) => u.id)); return { S, sq };
}
ok('30.22 Muster: 3 escuadras activadas, mismo hex y nombre, frescas y bajo Mission/Tactical -> un pelotón activado', () => {
  const { S } = musterSetup(); const m = legal(S, 'US', 'muster'); assert.strictEqual(m.length, 1);
  const r = apply(S, m[0]).state; const pl = C.unitList(r); assert.strictEqual(pl.length, 1);
  assert.ok(pl[0].key === 'US_Rifle_PL' && pl[0].hex === 'O8' && pl[0].activated && pl[0].mp === 6); assert.deepStrictEqual(r.order.activated, [pl[0].id]);
});
ok('30.22 Muster: no con una escuadra con hit marker, fuera de Command, en otro hex, de otro nombre, o sin activar', () => {
  assert.strictEqual(legal(musterSetup((S, sq) => { sq[1].hit = HM; }).S, 'US', 'muster').length, 0, 'hit');
  assert.strictEqual(legal(musterSetup((S) => { S.markers = {}; }).S, 'US', 'muster').length, 0, 'OOC');
  assert.strictEqual(legal(musterSetup((S, sq) => { sq[2].hex = 'O9'; }).S, 'US', 'muster').length, 0, 'otro hex');
  assert.strictEqual(legal(musterSetup((S, sq) => { sq[2].key = 'US_Veteran'; }).S, 'US', 'muster').length, 0, 'otro nombre');
  const { S, sq } = musterSetup(); S.order.activated = sq.slice(0, 2).map((u) => u.id); assert.strictEqual(legal(S, 'US', 'muster').length, 0, 'sólo 2 activadas');
});
ok('30.22 Muster (cañones/vehículos): el pelotón toma el fire arc de CUALQUIERA de las escuadras (una opción por orientación distinta; A4-2)', () => {
  const S = blank(); const sq = [0, 2, 2].map((f) => U(S, 'US_M4A1', 'O8', { facing: f, activated: true, mp: 12 })); CMD(S, 'US', 'O8'); ORD(S, 'US', 'Move', 'prep', sq.map((u) => u.id));
  const m = legal(S, 'US', 'muster'); assert.deepStrictEqual(m.map((a) => a.facing).sort(), [0, 2]);
  assert.strictEqual(C.unitList(apply(S, m.find((a) => a.facing === 0)).state)[0].facing, 0);
  assert.strictEqual(C.unitList(apply(S, m.find((a) => a.facing === 2)).state)[0].facing, 2);
  const T = blank(); const sq2 = [1, 1, 1].map((f) => U(T, 'US_M4A1', 'O8', { facing: f, activated: true, mp: 12 })); CMD(T, 'US', 'O8'); ORD(T, 'US', 'Move', 'prep', sq2.map((u) => u.id));
  assert.strictEqual(legal(T, 'US', 'muster').length, 1); assert.strictEqual(legal(T, 'US', 'muster')[0].facing, undefined);
  assert.strictEqual(C.unitList(apply(T, legal(T, 'US', 'muster')[0]).state)[0].facing, 1);
});
ok('30.22 Muster: conserva "dentro del cráter" si las tres lo estaban (A4-3); no hay pelotones de Crew (Design Note de 25)', () => {
  const { S } = musterSetup((S0, sq) => { for (const u of sq) u.insideCrater = true; });
  assert.strictEqual(C.unitList(apply(S, legal(S, 'US', 'muster')[0]).state)[0].insideCrater, true);
  const T = blank(); const cr = [0, 1, 2].map(() => U(T, 'US_Crew', 'O8', { activated: true })); CMD(T, 'US', 'O8'); ORD(T, 'US', 'Move', 'prep', cr.map((u) => u.id));
  assert.strictEqual(legal(T, 'US', 'muster').length, 0);
});

// ---- 30 paso 4: Deploy/Muster -> Abandon (25)
ok('30 paso 4 / 30.21 / 25: despliegue y muster se hacen ANTES de cualquier Abandonment; después de abandonar ya no (A4-4)', () => {
  const S = blank(); const v = U(S, 'US_M4A1', 'O8', { facing: 0, activated: true, mp: 12 }); const p = U(S, 'US_Rifle_PL', 'O9', { activated: true, mp: 6 });
  const sq = [0, 1, 2].map(() => U(S, 'US_Rifle', 'O10', { activated: true, mp: 6 })); CMD(S, 'US', 'O9'); CMD(S, 'US', 'O10'); ORD(S, 'US', 'Move', 'prep', [v.id, p.id, ...sq.map((u) => u.id)]);
  assert.ok(legal(S, 'US', 'deployPlatoon').length === 1 && legal(S, 'US', 'muster').length === 1 && legal(S, 'US', 'abandon').length === 1);
  const r = apply(S, { type: 'abandon', unit: v.id }).state;
  assert.strictEqual(legal(r, 'US', 'deployPlatoon').length, 0); assert.strictEqual(legal(r, 'US', 'muster').length, 0);
  let r2 = apply(S, legal(S, 'US', 'deployPlatoon')[0]).state; r2 = apply(r2, legal(r2, 'US', 'muster')[0]).state; r2 = apply(r2, { type: 'abandon', unit: v.id }).state;
  assert.ok(C.unitList(r2).some((u) => u.key === 'US_Crew'));
});

// ---- 30.3 Unactivation / orden
ok('30.3: al terminar su actividad la unidad vuelve a su cara normal; al acabar la orden todas; los Spent se retiran (paso 6)', () => {
  const S = blank(); const a = U(S, 'US_Rifle', 'O8', { activated: true, mp: 6 }); const b = U(S, 'US_Rifle', 'O9', { activated: true, mp: 6 }); const g = U(S, 'GE_Rifle', 'O12', { spent: true });
  ORD(S, 'US', 'Move', 'act', [a.id, b.id]);
  let r = apply(S, { type: 'doneUnit', unit: a.id }).state; assert.ok(!r.units[a.id].activated && r.units[b.id].activated);
  r = apply(r, { type: 'endOrder' }).state; assert.ok(!r.units[b.id].activated && r.order === null && r.units[g.id].spent === false);
});
ok('30 paso 7: el turno termina al concluir la orden que deja 0 cubos', () => {
  const S = blank(); S.matrix = [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0]; U(S, 'US_Rifle', 'O8'); U(S, 'GE_Rifle', 'O12');
  const S1 = apply(S, legal(S, 'US', 'giveOrder').find((a) => a.order === 'Fire')).state;
  const r = apply(S1, { type: 'endOrder' }, loose(0.5));
  assert.ok(r.events.some((e) => e.e === 'orderEnd'));
  assert.ok(r.state.turn > S.turn || r.state.turnEnd || r.state.pending || r.state.phase === 'over' || r.state.matrix.some((c) => c > 0), 'turno avanzado o reseed');
});

// ======================================================================== 31 ADVANCE
function advSetup(key, hex, props) {
  const S = blank(); const u = U(S, key, hex, Object.assign({ activated: true, mp: 0 }, props || {}));
  ORD(S, C.UNITS[key].side, 'Advance', 'act', [u.id]); return { S, u };
}
ok('31.1 infantería: avanza a CUALQUIERA de los 6 hexes adyacentes, ignora velocidad (0 MP) y costes (edificio); debe parar', () => {
  const { S, u } = advSetup('US_Rifle', 'E5');
  const to = legal(S, 'US', 'advance').filter((a) => a.unit === u.id && a.to).map((a) => a.to).sort();
  assert.deepStrictEqual(to, C.getMap(S).neighbors('E5', { onMapOnly: true }).map((x) => x.label).sort());
  assert.strictEqual(C.terrainAt(S, 'F5').type, 'building');
  const r = apply(S, { type: 'advance', unit: u.id, to: 'F5', facing: null, carry: [] }).state;
  assert.strictEqual(r.units[u.id].hex, 'F5'); assert.ok(r.units[u.id].done, 'debe parar'); assert.ok(!legal(r, 'US', 'advance').some((a) => a.unit === u.id));
});
ok('31.1 "inmune a fuego": el Advance no abre ventana de Op Fire (ni Return Fire) aunque haya enemigos a la vista', () => {
  const { S, u } = advSetup('US_Rifle', 'O8'); U(S, 'GE_Rifle', 'O10');
  const r = apply(S, { type: 'advance', unit: u.id, to: 'O9', facing: null, carry: [] }).state; assert.strictEqual(r.pending, null);
});
ok('31.1 cañones/vehículos: sólo el hex delante o detrás; pueden cambiar su fire arc antes O después de avanzar, nunca ambos; también sin salir del hex', () => {
  for (const key of ['US_M4A1', 'US_M1_57mm_AT_Gun']) {
    const { S, u } = advSetup(key, 'O8', { facing: 1 }); const m = C.getMap(S); const got = new Set(legal(S, 'US', 'advance').filter((a) => a.unit === u.id).map((a) => (a.to || '-') + '/' + a.facing));
    const want = new Set();
    for (let f = 0; f < 6; f++) want.add('-/' + f);                                       // sólo pivotar (arco libre)
    for (const nb of m.neighbors('O8', { onMapOnly: true })) {
      if (!MV.stepInfo(S, u, nb.label, 'Advance').ok) continue;
      for (let f = 0; f < 6; f++) { const along = axisOf(nb.dir) === axisOf(u.facing); if (along || axisOf(f) === axisOf(nb.dir)) want.add(nb.label + '/' + f); }
    }
    assert.deepStrictEqual([...got].sort(), [...want].sort(), key);
    const diag = m.neighbors('O8', { onMapOnly: true }).find((nb) => axisOf(nb.dir) !== axisOf(u.facing));
    assert.ok(!got.has(diag.label + '/' + u.facing) && got.has(diag.label + '/' + diag.dir), 'hex en diagonal: sólo con pivote previo (facing final alineado)');
  }
});
ok('31.1 un vehículo/cañón aplica el facing resultante; "sólo pivotar" no cambia de hex y termina', () => {
  const { S, u } = advSetup('US_M4A1', 'O8', { facing: 1 });
  const r = apply(S, { type: 'advance', unit: u.id, to: null, facing: 4, carry: [] }).state; assert.strictEqual(r.units[u.id].hex, 'O8'); assert.strictEqual(r.units[u.id].facing, 4); assert.ok(r.units[u.id].done);
  const nb = C.getMap(S).neighbors('O8').find((x) => x.dir === 1);
  const r2 = apply(S, { type: 'advance', unit: u.id, to: nb.label, facing: 3, carry: [] }).state; assert.strictEqual(r2.units[u.id].hex, nb.label); assert.strictEqual(r2.units[u.id].facing, 3);
});
ok('31.1 terreno impasable no se cruza aunque se ignoren los costes (ruedas + bocage); oruga cruza bocage (con Bog Check)', () => {
  const a = advSetup('US_M8_Armored_Car', 'B1', { facing: 2 });
  assert.ok(!legal(a.S, 'US', 'advance').some((x) => x.unit === a.u.id && x.to === 'C2'), 'ruedas: bocage impasable');
  const t = advSetup('US_M4A1', 'B1', { facing: 2 });
  assert.ok(legal(t.S, 'US', 'advance').some((x) => x.unit === t.u.id && x.to === 'C2'), 'oruga: bocage + Bog Check');
});
ok('31.1 Hit Units: con hit marker M no avanza ni pivota (ni se activa para Advance); con sólo F sí avanza', () => {
  const m = advSetup('US_M4A1', 'O8', { facing: 1, hit: HM }); const um = C.unitList(m.S)[0];
  assert.ok(C.cannotMove(um)); assert.ok(!legal(m.S, 'US', 'advance').some((a) => a.unit === um.id), 'M: ni avanzar ni pivotar');
  const f = advSetup('US_Rifle', 'O8', { hit: HM }); assert.ok(!legal(f.S, 'US', 'advance').some((a) => a.unit === C.unitList(f.S)[0].id));
  const g = advSetup('US_Rifle', 'O8', { hit: HF }); const ug = C.unitList(g.S)[0]; assert.ok(C.cannotFire(ug) && !C.cannotMove(ug));
  assert.ok(legal(g.S, 'US', 'advance').some((a) => a.unit === ug.id), 'F: sí avanza');
  const h = blank(); const hu = U(h, 'US_Rifle', 'O8', { hit: HM }); CMD(h, 'US', 'O8'); ORD(h, 'US', 'Advance', 'prep'); assert.ok(!legal(h, 'US', 'activate').some((a) => a.unit === hu.id));
});
ok('31.2 sólo la infantería entra/sale de un hex enemigo en Advance; cañones y vehículos no (sí pueden pivotar en su hex)', () => {
  for (const [key, expect] of [['US_Rifle', true], ['US_M4A1', false], ['US_M1_57mm_AT_Gun', false]]) {
    const { S, u } = advSetup(key, 'O8', { facing: 0 }); U(S, 'GE_Rifle', 'O7');
    assert.strictEqual(legal(S, 'US', 'advance').some((a) => a.unit === u.id && a.to === 'O7'), expect, key + ' entrar');
  }
  for (const [key, expect] of [['US_Rifle', true], ['US_M4A1', false], ['US_M1_57mm_AT_Gun', false]]) {
    const { S, u } = advSetup(key, 'O8', { facing: 0 }); U(S, 'GE_Rifle', 'O8');
    assert.strictEqual(legal(S, 'US', 'advance').some((a) => a.unit === u.id && a.to && a.to !== 'O8'), expect, key + ' salir');
    if (!expect) assert.ok(legal(S, 'US', 'advance').some((a) => a.unit === u.id && !a.to), 'sí puede pivotar');
  }
});
ok('31.1 el Command amigo puede acompañar a las unidades que avanzan', () => {
  const { S, u } = advSetup('US_Rifle', 'O8'); const c = CMD(S, 'US', 'O8');
  assert.ok(legal(S, 'US', 'advance').some((a) => a.unit === u.id && a.to === 'O9' && a.carry.includes(c.id)));
  const r = apply(S, { type: 'advance', unit: u.id, to: 'O9', facing: null, carry: [c.id] }).state; assert.strictEqual(r.markers[c.id].hex, 'O9');
});
ok('Summary Advance: las escuadras resultantes de un despliegue avanzan 1 hex cada una (cada una es una unidad)', () => {
  const S = blank(); const p = U(S, 'US_Rifle_PL', 'O8', { activated: true }); CMD(S, 'US', 'O8'); ORD(S, 'US', 'Advance', 'prep', [p.id]);
  let r = apply(S, { type: 'deployPlatoon', unit: p.id }).state; r = apply(r, { type: 'begin' }).state;
  for (const u of C.unitList(r)) assert.ok(legal(r, 'US', 'advance').some((a) => a.unit === u.id && a.to));
});

// ======================================================================== 32 ASSAULT
ok('32.1 la velocidad impresa se divide por dos sin redondear (Rifle 6 -> 3; Crew 5 -> 2,5; M4A1 12 -> 6; pelotón igual)', () => {
  const S = blank(); const rifle = U(S, 'US_Rifle', 'O8'); const crew = U(S, 'US_Crew', 'O9'); const tank = U(S, 'US_M4A1', 'O10', { facing: 0 }); const pl = U(S, 'US_Rifle_PL', 'O7');
  for (const x of [rifle, crew, tank, pl]) CMD(S, 'US', x.hex);
  ORD(S, 'US', 'Assault', 'prep');
  const exp = { [rifle.id]: 3, [crew.id]: 2.5, [tank.id]: 6, [pl.id]: 3 };
  let r = S; for (const id of Object.keys(exp)) r = apply(r, { type: 'activate', unit: id }).state;
  for (const id of Object.keys(exp)) assert.strictEqual(r.units[id].mp, exp[id], id);
  const T = blank(); const t1 = U(T, 'US_Crew', 'O9'); CMD(T, 'US', 'O9'); ORD(T, 'US', 'Move', 'prep'); assert.strictEqual(apply(T, { type: 'activate', unit: t1.id }).state.units[t1.id].mp, 5);
});
function assaultSetup(key, hex, mp, enemyKey, enemyHex) {
  const S = blank(); const u = U(S, key, hex, { activated: true, mp, facing: C.UNITS[key].kind === 'inf' ? null : 0 }); const e = enemyKey ? U(S, enemyKey, enemyHex, {}) : null;
  ORD(S, 'US', 'Assault', 'act', [u.id]); return { S, u, e };
}
function settle(S) { let st = S; let k = 0; while (st.pending && k++ < 20) st = apply(st, { type: 'passReaction' }).state; return st; }
const mvTo = (st, u, to) => legal(st, 'US', 'move').find((a) => a.units[0] === u.id && a.to === to);
const fireOf = (st, u) => legal(st, 'US', 'fire').find((a) => a.unit === u.id);
ok('32.1 ejemplo: velocidad 6 (3 MP en Assault): (a) sólo mover 3 hexes abiertos; (b) disparar y luego mover; (c) mover, disparar y seguir; (d) mover y luego disparar; (e) sólo disparar', () => {
  const E = ['GE_Rifle', 'O12'];
  // (a)
  let { S, u } = assaultSetup('US_Rifle', 'O8', 3, ...E); let st = S;
  for (let i = 0; i < 3; i++) { const mv = mvTo(st, u, 'O' + (9 + i)); assert.ok(mv, 'mueve ' + i); st = settle(apply(st, mv).state); }
  assert.strictEqual(st.units[u.id].mp, 0); assert.ok(st.units[u.id].done);
  // (b)
  ({ S, u } = assaultSetup('US_Rifle', 'O8', 3, ...E)); st = S;
  assert.ok(fireOf(st, u), 'puede disparar con 3 MP'); st = settle(apply(st, fireOf(st, u), loose(0.99)).state);
  assert.strictEqual(st.units[u.id].mp, 2); assert.ok(!fireOf(st, u), 'sólo una vez');
  for (let i = 0; i < 2; i++) { assert.ok(mvTo(st, u, 'O' + (9 + i))); st = settle(apply(st, mvTo(st, u, 'O' + (9 + i))).state); }
  assert.strictEqual(st.units[u.id].mp, 0);
  // (c)
  ({ S, u } = assaultSetup('US_Rifle', 'O8', 3, ...E)); st = S;
  st = settle(apply(st, mvTo(st, u, 'O9')).state); st = settle(apply(st, fireOf(st, u), loose(0.99)).state); assert.strictEqual(st.units[u.id].mp, 1);
  st = settle(apply(st, mvTo(st, u, 'O10')).state); assert.strictEqual(st.units[u.id].mp, 0);
  // (d)
  ({ S, u } = assaultSetup('US_Rifle', 'O8', 3, ...E)); st = S;
  for (let i = 0; i < 2; i++) st = settle(apply(st, mvTo(st, u, 'O' + (9 + i))).state);
  assert.ok(fireOf(st, u)); st = settle(apply(st, fireOf(st, u), loose(0.99)).state); assert.strictEqual(st.units[u.id].mp, 0);
  // (e)
  ({ S, u } = assaultSetup('US_Rifle', 'O8', 3, ...E)); assert.ok(fireOf(S, u));
});
ok('32.1 el disparo cuesta 1 MP: no se ofrece con menos de 1 MP (Crew con 0,5); una vez por unidad', () => {
  const a = assaultSetup('US_Crew', 'O8', 0.5, 'GE_Rifle', 'O10'); assert.ok(!fireOf(a.S, a.u));
  const T = assaultSetup('US_Crew', 'O8', 2.5, 'GE_Rifle', 'O10'); assert.ok(fireOf(T.S, T.u));
  const r = settle(apply(T.S, fireOf(T.S, T.u), loose(0.99)).state); assert.strictEqual(r.units[T.u.id].mp, 1.5); assert.ok(r.units[T.u.id].fired);
  assert.ok(!fireOf(r, T.u));
});
ok('32.1: -1D al disparar en directo durante un Assault (un escalón menos de dado que en Fire), pero NO en melé', () => {
  const A = assaultSetup('US_Rifle', 'O8', 3, 'GE_Rifle', 'O10');
  const ev1 = apply(A.S, fireOf(A.S, A.u), loose(0.99)).events.find((e) => e.e === 'fire'); assert.ok(ev1);
  const F = blank(); const fu = U(F, 'US_Rifle', 'O8', { activated: true, mp: 6 }); U(F, 'GE_Rifle', 'O10'); ORD(F, 'US', 'Fire', 'act', [fu.id]);
  const ev2 = apply(F, legal(F, 'US', 'fire').find((a) => a.unit === fu.id), loose(0.99)).events.find((e) => e.e === 'fire');
  assert.strictEqual(CB.dieSize(CB.directFireDiceMod({ assault: true, range: 2, printedRange: 3 })), ev1.size);
  assert.ok(ev1.size < ev2.size, 'Assault tira un dado menor: ' + ev1.size + ' vs ' + ev2.size);
  const M1 = blank(); const mu = U(M1, 'US_Rifle', 'O8', { activated: true, mp: 3 }); U(M1, 'GE_Rifle', 'O8'); ORD(M1, 'US', 'Assault', 'act', [mu.id]);
  const mel = legal(M1, 'US', 'melee').find((a) => a.unit === mu.id); assert.ok(mel);
  const r = apply(M1, mel, loose(0.99)); const me = r.events.find((e) => e.e === 'melee'); assert.ok(me && me.size === 10, 'melé: 2d10 sin -1D'); assert.strictEqual(r.state.units[mu.id].mp, 2, 'cuesta 1 MP');
});
ok('32.2 sólo los vehículos entran/salen de hexes enemigos en Assault; infantería y cañones no', () => {
  for (const [key, expect] of [['US_M4A1', true], ['US_Rifle', false], ['US_M1_57mm_AT_Gun', false]]) {
    const { S, u } = assaultSetup(key, 'O8', 6, 'GE_Rifle', 'O7');
    const dirTo = C.getMap(S).dirBetween('O8', 'O7');
    if (!C.UNITS[key].kind.includes('inf')) u.facing = dirTo;
    assert.strictEqual(legal(S, 'US', 'move').some((a) => a.units.includes(u.id) && a.to === 'O7'), expect, key + ' entrar');
  }
  for (const [key, expect] of [['US_M4A1', true], ['US_Rifle', false]]) {
    const { S, u } = assaultSetup(key, 'O8', 6, 'GE_Rifle', 'O8');
    assert.strictEqual(legal(S, 'US', 'move').some((a) => a.units.includes(u.id) && a.to !== 'O8'), expect, key + ' salir');
  }
});
ok('32.3 Op Fire tras CADA gasto de MP del Assault (movimiento y también el disparo de assault): ventana contra el actor', () => {
  const { S, u } = assaultSetup('US_Rifle', 'O8', 3, 'GE_Rifle', 'O11');
  const mv = apply(S, mvTo(S, u, 'O9')).state; assert.ok(mv.pending && mv.pending.type === 'opFire' && mv.pending.actor === u.id);
  const fr = apply(S, fireOf(S, u), loose(0.99)).state; assert.ok(fr.pending && fr.pending.type === 'opFire' && fr.pending.actor === u.id, 'el disparo de Assault también');
});
ok('32.1: el Command amigo puede acompañar en Assault; los vehículos pueden pivotar en su hex (1 MP, 35.23)', () => {
  const { S, u } = assaultSetup('US_Rifle', 'O8', 3); const c = CMD(S, 'US', 'O8');
  assert.ok(legal(S, 'US', 'move').some((a) => a.units[0] === u.id && a.to === 'O9' && a.carry.includes(c.id)));
  const T = assaultSetup('US_M4A1', 'O8', 6); assert.ok(legal(T.S, 'US', 'pivot').some((a) => a.unit === T.u.id));
});
ok('Summary Assault / 25: las Crews abandonadas en Assault tienen la mitad de SU velocidad', () => {
  const S = blank(); const v = U(S, 'US_M4A1', 'O8', { facing: 0, activated: true, mp: 6 }); ORD(S, 'US', 'Assault', 'prep', [v.id]);
  const r = apply(S, { type: 'abandon', unit: v.id }).state; assert.strictEqual(C.unitList(r)[0].mp, C.UNITS.US_Crew.back.speed / 2);
});

console.log('audit4 ok: ' + n + ' casos');
