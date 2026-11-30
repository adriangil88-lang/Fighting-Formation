'use strict';
// Regresiones del motor: ciclo muster<->deployPlatoon (30.2) y resolveBarragePlay/counterbattery con S.order nulo.
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const HIT = require('../engine/hits');

const seq = (...v) => { let i = 0; return () => { if (i >= v.length) throw new Error('rng agotado'); return v[i++]; }; };
function blank(sc = 0) {
  const S = R.createState(sc, { seed: 1 });
  S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.order = null; S.pending = null; S.phase = 'play'; S.placement = null; S.hands = { US: [], GE: [] }; S.init = 5;
  return S;
}
const U = (S, key, hex, props) => C.spawnUnit(S, key, C.UNITS[key].side, hex, Object.assign({ loc: 'map' }, props || {}));
const apply = (S, a, rng) => { const r = R.apply(S, a, rng || seq(), { validate: false }); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r.state; };
let n = 0; const ok = (name, fn) => { fn(); n++; };

const withCmd = (S) => { const cmd = Object.values(R.createState(0, { seed: 1 }).markers).find((m) => m.side === 'US' && m.type === 'command'); S.markers[cmd.id] = Object.assign({}, cmd, { loc: 'map', hex: 'O8', face: 'mission' }); };
const types = (S) => R.legalActions(S, 'US').map((a) => a.type);

ok('30.2: muster -> deployPlatoon no se puede encadenar en una orden (ciclo sin coste ni progreso)', () => {
  let S = blank(); withCmd(S);
  const sq = [0, 1, 2].map(() => U(S, 'US_Rifle', 'O8', { activated: true, mp: 0 }));
  S.order = { side: 'US', row: 4, name: 'Advance', stage: 'prep', activated: sq.map((u) => u.id), autoEnd: false };
  assert.ok(types(S).includes('muster'));
  S = apply(S, R.legalActions(S, 'US').find((a) => a.type === 'muster'));
  assert.strictEqual(C.unitList(S).filter((u) => u.key === 'US_Rifle_PL').length, 1);
  assert.ok(!types(S).includes('deployPlatoon'), 'el pelotón recién reagrupado no se despliega otra vez en la misma orden');
  assert.ok(!types(S).includes('muster'));
});

ok('30.2: deployPlatoon -> muster no se puede encadenar; en otra orden vuelve a ser posible', () => {
  let S = blank(); withCmd(S);
  const pl = U(S, 'US_Rifle_PL', 'O8', { activated: true, mp: 0 });
  S.order = { side: 'US', row: 4, name: 'Advance', stage: 'prep', activated: [pl.id], autoEnd: false };
  assert.ok(types(S).includes('deployPlatoon'));
  S = apply(S, R.legalActions(S, 'US').find((a) => a.type === 'deployPlatoon'));
  assert.strictEqual(C.unitList(S).filter((u) => u.key === 'US_Rifle').length, 3);
  assert.ok(!types(S).includes('muster'), 'las escuadras recién desplegadas no se reagrupan en la misma orden');
  // nueva orden: las marcas (S.order.dm) desaparecen con la orden
  S.order = { side: 'US', row: 4, name: 'Advance', stage: 'prep', activated: C.unitList(S).map((u) => u.id), autoEnd: false };
  assert.ok(types(S).includes('muster'));
});

ok('resolveBarragePlay / counterbattery con S.order nulo no lanzan', () => {
  const S = blank(3);
  U(S, 'GE_Rifle', 'F8', {}); U(S, 'US_Rifle', 'F12', {});
  S.hands.US = [10]; // MediumBattery
  S.order = null;
  assert.doesNotThrow(() => apply(S, { type: 'playAsset', card: 10, mode: 'barrage', spotter: null, sr: 'F8', smoke: false, wp: false, preplot: false }, () => 0.5));
  // counterbattery pendiente y orden ya cerrada
  const S2 = blank(3); S2.hands.GE = [35]; S2.order = null;
  S2.pending = { type: 'counterbattery', side: 'GE', play: { side: 'US', card: 10 }, card: 10 }; S2.discards = S2.discards || { US: [10], GE: [] };
  assert.doesNotThrow(() => apply(S2, { type: 'counterbattery', card: 35 }));
});
ok('descarte por defecto de una acción especial nunca es la carta de Bazooka (+1D) de la misma acción; apply acepta lo que legalActions ofrece', () => {
  const S = blank(); const us = U(S, 'US_Engineer', 'O9', { activated: true }); const ge = U(S, 'GE_Rifle', 'O11', {});
  S.markers.t1 = { id: 't1', type: 'entrenchments', side: 'GE', loc: 'map', hex: 'O11' }; ge.fort = 't1';
  S.order = { side: 'US', row: 4, name: 'Fire', stage: 'act', activated: [us.id], autoEnd: false };
  const A = require('../engine/assets').ASSETS; const baz = Object.keys(A).map(Number).find((id) => A[id].type === 'Bazooka');
  S.hands.US = [10, baz]; // el Bazooka es la ÚLTIMA carta: el descarte por defecto antiguo coincidía con él
  assert.strictEqual(R.API.pickDiscard(S, 'US', null, baz), 10);
  assert.strictEqual(R.API.pickDiscard(S, 'US', baz, baz), 10, 'aunque se pida expresamente');
  const la = R.legalActions(S, 'US').filter((a) => a.type === 'fire' && a.rocket === baz && a.special);
  assert.ok(la.length > 0, 'se ofrece acción especial + Bazooka');
  for (const a of la) { const r = R.apply(S, a, () => 0.5, { validate: false }); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); assert.ok(r.state.discards.US.includes(baz)); }
});
console.log('regress.test.js OK (' + n + ')');
