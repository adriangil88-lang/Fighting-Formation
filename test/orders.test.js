'use strict';
// Auditoría de órdenes y reglas de unidad (Rulebook 25, 30, 31, 35.1, 42.42, 44.6, 45.15, 6.3, 4.2): casos concretos.
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const HIT = require('../engine/hits');

const seq = (...vals) => { let i = 0; const f = () => { if (i >= vals.length) throw new Error('rng agotado'); return vals[i++]; }; return f; };
const d = (n, k) => (k - 0.5) / n;
function blank(sc = 0) {
  const S = R.createState(sc, { seed: 1 });
  S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.order = null; S.pending = null; S.phase = 'play'; S.placement = null; S.hands = { US: [], GE: [] }; S.init = 5;
  return S;
}
const U = (S, key, hex, props) => C.spawnUnit(S, key, C.UNITS[key].side, hex, Object.assign({ loc: 'map' }, props || {}));
const apply = (S, a, rng) => { const r = R.apply(S, a, rng || seq()); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r; };
const O = (n) => 'O' + n;
let n = 0; const ok = (name, fn) => { fn(); n++; };

ok('25 abandonar: la Crew tiene SU velocidad (no la del vehículo); Advance: 0 MP', () => {
  const S = blank(); const v = U(S, 'US_M4A1', O(8), { facing: 0, activated: true, mp: 12 });
  S.order = { side: 'US', row: 4, name: 'Move', stage: 'prep', activated: [v.id], autoEnd: false };
  const r = apply(S, { type: 'abandon', unit: v.id });
  const crew = C.unitList(r.state).filter((u) => u.key === 'US_Crew'); assert.strictEqual(crew.length, 1);
  assert.strictEqual(crew[0].mp, C.UNITS.US_Crew.back.speed); assert.ok(crew[0].activated);
  S.order.name = 'Advance'; assert.strictEqual(C.unitList(apply(S, { type: 'abandon', unit: v.id }).state).find((u) => u.key === 'US_Crew').mp, 0);
});

ok('35.1 el movimiento de una unidad se completa antes de empezar otra (salvo las del mismo hex)', () => {
  const S = blank(); const a = U(S, 'US_Rifle', O(8), { activated: true, mp: 5 }); const b = U(S, 'US_Rifle', O(8), { activated: true, mp: 5 }); const c = U(S, 'US_Rifle', O(6), { activated: true, mp: 5 });
  S.order = { side: 'US', row: 4, name: 'Move', stage: 'act', activated: [a.id, b.id, c.id], autoEnd: false };
  const moves = (S2) => R.legalActions(S2, 'US').filter((x) => x.type === 'move').map((x) => x.units[0]);
  assert.deepStrictEqual([...new Set(moves(S))].sort(), [a.id, b.id, c.id].sort());
  const to = R.legalActions(S, 'US').find((x) => x.type === 'move' && x.units[0] === a.id).to;
  const S1 = apply(S, { type: 'move', units: [a.id], to, pivot: 0, carry: [], breach: false, discard: null }).state;
  const m1 = new Set(moves(S1));
  assert.ok(m1.has(a.id) && m1.has(b.id) && !m1.has(c.id), 'sólo a (en marcha) y b (sigue en el hex de salida)');
  const S2 = apply(S1, { type: 'doneUnit', unit: a.id }).state;
  assert.ok(new Set(moves(S2)).has(c.id), 'al terminar a queda libre');
});

ok('30.3 una unidad que terminó su actividad vuelve a su cara normal (no queda "activada" hasta el fin de la orden)', () => {
  const S = blank(); const a = U(S, 'US_Rifle', O(8), { activated: true, mp: 5 }); const b = U(S, 'US_Rifle', O(6), { activated: true, mp: 5 });
  S.order = { side: 'US', row: 4, name: 'Move', stage: 'act', activated: [a.id, b.id], autoEnd: false };
  const S1 = apply(S, { type: 'doneUnit', unit: a.id }).state; assert.strictEqual(S1.units[a.id].activated, false); assert.strictEqual(S1.units[b.id].activated, true);
});

ok('45.15 Smoke Grenades: 1d10 marcadores "5" en o junto a unidades frescas activadas (elige el jugador); se debilitan al acabar la orden', () => {
  const A = require('../engine/assets'); const card = Object.keys(A.ASSETS).map(Number).find((id) => A.ASSETS[id].type === 'SmokeGrenades' && A.ASSETS[id].side === 'US');
  const S = blank(); const u = U(S, 'US_Rifle', O(8), { activated: true, mp: 5 }); S.hands.US = [card];
  S.order = { side: 'US', row: 4, name: 'Move', stage: 'prep', activated: [u.id], autoEnd: false };
  assert.ok(R.legalActions(S, 'US').some((x) => x.type === 'smokeGrenades'));
  let r = apply(S, { type: 'smokeGrenades', card, wp: false }, seq(d(10, 2)));          // 1d10 = 2 marcadores
  let S1 = r.state; assert.strictEqual(S1.pending.type, 'smokePlace'); assert.strictEqual(S1.pending.left, 2);
  const la = R.legalActions(S1, 'US'); const hexes = la.filter((x) => x.type === 'smokePlace' && !x.wp).map((x) => x.hex);
  assert.ok(hexes.includes(O(8)) && hexes.includes(O(7)) && hexes.includes(O(9)), 'en su hex y en los adyacentes'); assert.ok(!hexes.includes(O(5)));
  assert.ok(la.some((x) => x.wp), 'WP sólo US');
  S1 = apply(S1, { type: 'smokePlace', hex: O(7), wp: false }).state; assert.strictEqual(S1.pending.left, 1);
  assert.ok(!R.legalActions(S1, 'US').some((x) => x.type === 'smokePlace' && x.hex === O(7)), 'no repite hex');
  S1 = apply(S1, { type: 'smokePlace', hex: O(9), wp: false }).state; assert.strictEqual(S1.pending, null);
  const sm = (S2) => C.markerList(S2).filter((m) => m.type === 'smoke').map((m) => m.hex + ':' + m.strength).sort();
  assert.deepStrictEqual(sm(S1), [O(7) + ':5', O(9) + ':5']);
  const S2 = apply(S1, { type: 'endOrder' }).state; assert.deepStrictEqual(sm(S2), [O(7) + ':2', O(9) + ':2'], 'deplete al final de la orden');
  // "hasta" n: se puede parar antes
  const S3 = apply(apply(S, { type: 'smokeGrenades', card, wp: false }, seq(d(10, 5))).state, { type: 'smokeDone' }).state; assert.strictEqual(S3.pending, null);
});

ok('6.3 revelado voluntario de un Sighting por su dueño en cualquier momento', () => {
  const S = blank(); const m = { id: 'mx', type: 'sighting', side: 'GE', hex: O(3), loc: 'map', content: 'false' }; S.markers.mx = m; U(S, 'US_Rifle', O(9));
  const la = R.legalActions(S, 'GE').filter((x) => x.type === 'revealSighting'); assert.strictEqual(la.length, 1);
  assert.strictEqual(R.legalActions(S, 'US').filter((x) => x.type === 'revealSighting').length, 0, 'el rival no puede');
  const r = apply(S, la[0]); assert.ok(!r.state.markers.mx);
});

ok('4.2 Command: se puede colocar en cualquier hex que ponga bajo mando a una unidad propia (Radio de Mando), no sólo sobre las unidades', () => {
  const S = blank(); S.cmdRadius.US = 2; const u = U(S, 'US_Rifle', O(8));
  const mk = { id: 'c1', type: 'command', side: 'US', loc: 'available', hex: null, face: 'mission' }; S.markers.c1 = mk;
  const hexes = R.legalActions(S, 'US').filter((x) => x.type === 'placeCommand').map((x) => x.hex);
  assert.ok(hexes.includes(O(8)) && hexes.includes(O(6)) && hexes.includes(O(10)), 'a distancia <= Radio');
  assert.ok(!hexes.includes(O(5)), 'fuera del Radio no sirve a nadie');
  const en = U(S, 'GE_Rifle', O(7)); void en; assert.ok(!R.legalActions(S, 'US').filter((x) => x.type === 'placeCommand').some((x) => x.hex === O(7)), 'no en un hex enemigo sin unidad propia');
});

ok('44.6 Unhook: el cañón hereda el gasto de MP del camión (velocidad 0 => sin MP)', () => {
  const S = blank(); const tr = U(S, 'US_Mack_Truck_PL', O(9), { facing: 0, activated: true, mp: 10 });
  S.order = { side: 'US', row: 4, name: 'Move', stage: 'act', activated: [tr.id], autoEnd: false };
  const g = C.unitList(apply(S, { type: 'unhook', unit: tr.id }).state).find((x) => x.key === 'US_M1_155mm_Howitzer_PL');
  assert.strictEqual(g.mp, 0);
});

ok('6.4b una unidad que queda en hex impasable al revelarse una fortificación perjudicial es eliminada y puntúa para el rival', () => {
  const S = blank(4); S.vpOn = true; S.vp = 0;
  const veh = U(S, 'US_M8_Armored_Car', O(8), { facing: 0 }); assert.strictEqual(C.modeOf(veh), 'wheel');
  S.markers.sx = { id: 'sx', type: 'sighting', side: 'GE', hex: O(8), loc: 'map', content: 'wire' };
  C.revealSighting(S, 'sx', [], 'test');
  assert.ok(!S.units[veh.id], 'eliminado'); assert.strictEqual(S.vp, -3, 'el rival (GE) puntúa 3 VP por un vehículo (s4)');
});
console.log('orders tests ok (' + n + ' casos)');
