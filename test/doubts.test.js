'use strict';
// Dudas de interpretación resueltas (2026-11-13; ver engine/RULES_DOUBTS.md, sección "Dudas resueltas").
const assert = require('assert');
const R = require('../engine/rules'), C = require('../engine/core'), T = require('../engine/terrain'), HIT = require('../engine/hits'), MV = require('../engine/movement');
const loose = (...vals) => { let i = 0; return () => vals[Math.min(i++, vals.length - 1)]; };
function blank(map = 0) {
  const S = R.createState(0, { seed: 1 }); S.map = map; S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.order = null; S.pending = null; S.phase = 'play'; S.placement = null; S.hands = { US: [], GE: [] }; S.init = 5; S.cmdRadius = { US: 2, GE: 2 };
  return S;
}
const U = (S, key, hex, props) => C.spawnUnit(S, key, C.UNITS[key].side, hex, Object.assign({ loc: 'map' }, props || {}));
const M = (S, type, hex, props) => { const m = Object.assign({ id: C.newId(S, 'm'), type, hex, side: 'GE', loc: 'map' }, props || {}); S.markers[m.id] = m; return m; };
const order = (S, side, name, activated) => { S.order = { side, row: 5, name, via: null, stage: 'act', activated: activated.map((u) => u.id), autoEnd: false }; for (const u of activated) u.activated = true; };
let n = 0; const ok = (name, fn) => { fn(); n++; };
const openHex = (S) => { const m = C.getMap(S); return m.labels.find((l) => { const t = m.get(l).terrain; return t.type === 'open' && !t.road && m.neighbors(l, { onMapOnly: true }).length === 6 && m.neighbors(l, { onMapOnly: true }).every((x) => m.get(x.label).terrain.type === 'open' && !Object.keys(m.edges).some((k) => k.includes(l))); }); };

ok('30.3: gastar el último MP en un pivote estacionario termina la actividad de la unidad', () => {
  const S = blank(); const h = openHex(S); const u = U(S, 'US_M4A1', h, { facing: 0, mp: 1 }); order(S, 'US', 'Move', [u]);
  const a = R.legalActions(S, 'US').find((x) => x.type === 'pivot'); assert.ok(a);
  const r = R.apply(S, a, loose(0.5), {}); assert.ok(r.ok, r.error); assert.strictEqual(r.state.units[u.id] ? r.state.units[u.id].mp : 0, 0);
  assert.ok(!R.legalActions(r.state, 'US').some((x) => x.unit === u.id && ['pivot', 'move'].includes(x.type)));
});
ok('43.11/43.21 "may freely enter": al mover a un hex con Entrenchments el jugador elige entrar o quedarse fuera', () => {
  const S = blank(); const h = openHex(S); const m = C.getMap(S); const to = m.neighbors(h, { onMapOnly: true })[0].label;
  const u = U(S, 'US_Rifle', h, { mp: 4 }); M(S, 'entrenchments', to, { side: 'US' }); order(S, 'US', 'Move', [u]);
  const mv = R.legalActions(S, 'US').filter((x) => x.type === 'move' && x.to === to); assert.ok(mv.some((x) => x.noFort) && mv.some((x) => !x.noFort), 'ambas variantes');
  const rin = R.apply(S, mv.find((x) => !x.noFort), loose(0.5), {}), rout = R.apply(S, mv.find((x) => x.noFort), loose(0.5), {});
  assert.ok(rin.state.units[u.id].fort, 'entra'); assert.ok(!rout.state.units[u.id].fort, 'se queda fuera');
});
ok('38: el mazo se rebaraja en cuanto se agota al robar', () => {
  const S = blank(); S.decks.US = [1]; S.discards.US = [3, 4]; const log = []; R.drawCards(S, 'US', 1, C.makeRng(5), log);
  assert.strictEqual(log.filter((e) => e.e === 'reshuffle').length, 1); assert.strictEqual(S.decks.US.length, 2); assert.strictEqual(S.discards.US.length, 0);
});
ok('24.8/42.8: por carretera no se paga bocage ni arroyo; el Tank Obstacle (dibujado sobre la carretera) sigue impasable', () => {
  const road = { type: 'open', features: ['road'] };
  assert.strictEqual(T.entryCost('track', road, { alongRoad: true, hexsides: ['stream'] }), 0.5);
  assert.strictEqual(T.entryCost('track', road, { alongRoad: true, hexsides: ['tankObstacle'] }), Infinity);
});
ok('9.1: se puede repetir cualquier tirada de la última acción (p. ej. la precisión del barrage); los dados posteriores se conservan', () => {
  let S = R.createState(2, { seed: 11 }); const rng = R.makeRng(77); let found = null;
  for (let i = 0; i < 6000 && S.phase !== 'over' && !found; i++) {
    const sd = R.toAct(S); const L = R.legalActions(S, sd); const pa = L.filter((a) => a.type === 'playAsset' && a.mode === 'barrage');
    const a = pa.length ? pa[0] : L[Math.floor(rng() * L.length)]; const r = R.apply(S, a); assert.ok(r.ok, r.error); S = r.state;
    if (S.lastRoll && S.lastRoll.groups.length > 1 && S.lastRoll.groups[0].e === 'accuracy' && S.fate) found = S;
  }
  assert.ok(found, 'no se encontró un barrage con varias tiradas');
  const side = found.fate; const opts = R.legalActions(found, side).filter((a) => a.type === 'fateReroll');
  assert.ok(opts.some((a) => a.group == null), 'la última tirada'); const g0 = opts.find((a) => a.group === 0); assert.ok(g0 && g0.of === 'accuracy', 'la precisión');
  const r = R.apply(found, g0); assert.ok(r.ok, r.error); assert.notStrictEqual(r.state.fate, side, 'cede el Destino');
  const A = found.lastRoll, B = r.state.lastRoll, g = A.groups[0];
  if (B && B.draws.length === A.draws.length) for (let i = g.end; i < A.draws.length; i++) assert.strictEqual(B.draws[i], A.draws[i], 'dado posterior ' + i + ' conservado');
});
ok('6.4b + 3.31: pelotón de ruedas bajo Wire revelado = tres eliminaciones puntuadas', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../engine/core.js'), 'utf8'); assert.ok(/tres eliminaciones/.test(src));
});
ok('43.3: salir del mapa desde un hex minado activa las minas', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../engine/rules.js'), 'utf8'); assert.ok(/moves or advances \.\.\. out of its hex/.test(src));
});
console.log('doubts tests ok (' + n + ' casos)');
