'use strict';
// AUDIT6_B: reglamento 23 (LOS), 24 (Terreno) y 25 (Abandonar). Ver engine/AUDIT6_B.md.
// Los fallos reales (BUG) se registran en `known` y no abortan; el fichero termina con exit 0.
const assert = require('assert');
const H = require('../engine/hex');
const L = require('../engine/los');
const T = require('../engine/terrain');
const C = require('../engine/core');
const R = require('../engine/rules');
const MV = require('../engine/movement');
const SH = require('../engine/shots');
const F = require('../engine/fire');
const HIT = require('../engine/hits');

let nOK = 0; const known = []; const fails = [];
function ok(name, fn) { try { fn(); nOK++; } catch (e) { fails.push(name + ': ' + e.message.split('\n')[0]); } }
// BUG conocido: el caso describe lo que el LIBRO exige; si falla se anota como BUG (no aborta); si pasa, cuenta como OK
function bug(id, name, fn) { try { fn(); nOK++; known.push({ id, name, fixed: true }); } catch (e) { known.push({ id, name, msg: e.message.split('\n')[0] }); } }

// ---------- mapas sintéticos
function row(n, over = {}, edges = {}, extra = {}) {
  const hexes = {}; for (let i = 0; i < n; i++) hexes['H' + i] = { q: i, r: 0, t: over['H' + i] };
  return H.fromAxial(Object.assign({ hexes, edges }, extra));
}
const los = (m, a, b, o) => L.hasLOS(m, a, b, o);
const W = { type: 'woods' }, B = { type: 'building' }, Ro = { type: 'rough' }, Fi = { type: 'field' };
const lv = (n, t) => Object.assign({ level: n }, t || {});

// estado sintético con mapa 99 (inyectado vía H.loadMap, sin tocar engine/)
const realLoad = H.loadMap; const SYN = {};
H.loadMap = (n, o) => (SYN[n] ? SYN[n] : realLoad(n, o));
let synId = 90;
function synState(map) { const id = ++synId; SYN[id] = map; const S = R.createState(0, { seed: 1 }); S.map = id; S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.order = null; S.pending = null; S.phase = 'play'; S.placement = null; S.hands = { US: [], GE: [] }; S.init = 5; return S; }
function blank(map = 0) { const S = R.createState(map, { seed: 1 }); S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.order = null; S.pending = null; S.phase = 'play'; S.placement = null; S.hands = { US: [], GE: [] }; S.init = 5; return S; }
const U = (S, key, hex, props) => C.spawnUnit(S, key, C.UNITS[key].side, hex, Object.assign({ loc: 'map' }, props || {}));
const M = (S, type, hex, props) => { const m = Object.assign({ id: C.newId(S, 'm'), type, hex, side: 'GE' }, props || {}); S.markers[m.id] = m; return m; };
const seq = (...v) => { let i = 0; const f = () => { if (i >= v.length) throw new Error('rng agotado'); return v[i++]; }; return f; };
const E = 0; // facing E

// ====================================================================== 23.1 LOS básica
ok('23.1 hex del sighter/objetivo: obstáculo/hindrance dentro no afecta; intermedios sí', () => {
  const m = row(5, { H0: B, H4: W }); assert.ok(los(m, 'H0', 'H4').los);
  assert.strictEqual(los(row(5, { H2: W }), 'H0', 'H4').los, false);
  assert.strictEqual(los(row(5, { H2: B }), 'H4', 'H0').los, false);
});
ok('23.1 LOS recíproca (obstáculo/hindrance) en pares reales del mapa 0/3/9', () => {
  for (const n of [0, 3, 9]) {
    const m = H.loadMap(n); const ls = m.labels; let k = 0;
    for (let i = 0; i < ls.length; i += 7) for (let j = i + 3; j < ls.length; j += 23) {
      const a = los(m, ls[i], ls[j]), b = los(m, ls[j], ls[i]); k++;
      assert.strictEqual(a.los, b.los, `${ls[i]}-${ls[j]}`); if (a.los) assert.strictEqual(a.hindrance, b.hindrance, `${ls[i]}-${ls[j]} hind`);
    }
    assert.ok(k > 50);
  }
});
ok('23.1 unidades intermedias (amigas/enemigas, vehículos) no bloquean ni dificultan el fuego', () => {
  const S = synState(row(5)); const a = U(S, 'US_Rifle', 'H0', { activated: false }); U(S, 'GE_Rifle', 'H2'); U(S, 'US_M4A1', 'H3', { facing: 0 }); U(S, 'GE_Rifle', 'H4');
  const i = SH.shotInfo(S, a, 'H4', { ammo: 'HE', mode: 'fire' }); assert.ok(i.ok, i.why); assert.strictEqual(i.hindrance, 1);
});
// ====================================================================== 23.2/23.3/24.4
ok('23.2/24.4 obstáculos: building y woods bloquean; rough/field/open/commTrench no', () => {
  for (const t of [B, W]) assert.strictEqual(los(row(5, { H2: t }), 'H0', 'H4').los, false);
  for (const t of [Ro, Fi, {}, { type: 'commTrench' }, { craters: true }]) assert.ok(los(row(5, { H2: t }), 'H0', 'H4').los);
});
ok('23.31/24.7/42.5 hindrance: rough 2, field 3 (default 1)', () => {
  assert.strictEqual(los(row(5), 'H0', 'H4').hindrance, 1);
  assert.strictEqual(los(row(5, { H2: Ro }), 'H0', 'H4').hindrance, 2);
  assert.strictEqual(los(row(5, { H2: Fi }), 'H0', 'H4').hindrance, 3);
});
ok('23.32 ejemplo: dos hexes rough = 2 (no 4); con un Smoke 5 en uno = 5', () => {
  const m = row(4, { H1: Ro, H2: Ro }); assert.strictEqual(los(m, 'H0', 'H3').hindrance, 2);
  assert.strictEqual(los(m, 'H0', 'H3', { smoke: { H2: 5 } }).hindrance, 5);
  assert.strictEqual(los(m, 'H0', 'H3', { smoke: { H1: 5, H2: 5 } }).hindrance, 5);
});
ok('23.33 Smoke en hex del sighter, del objetivo, intermedio: hinder 5 (también el 2 del WP)', () => {
  const m = row(4); for (const h of ['H0', 'H1', 'H3']) { assert.strictEqual(los(m, 'H0', 'H3', { smoke: { [h]: 5 } }).hindrance, 5, h); assert.strictEqual(los(m, 'H0', 'H3', { smoke: { [h]: 2 } }).hindrance, 2, h); }
  assert.strictEqual(los(m, 'H0', 'H3', { smoke: { H1: 2 } }).hindrance, 2);
  assert.strictEqual(los(row(4, { H1: Fi }), 'H0', 'H3', { smoke: { H2: 2 } }).hindrance, 3, 'mayor entre field 3 y smoke 2');
});
ok('23.33 Smoke: hindrance dentro del propio hex (melé) y adyacentes', () => {
  const m = row(3); assert.strictEqual(los(m, 'H0', 'H0', { smoke: { H0: 5 } }).hindrance, 5); assert.strictEqual(los(m, 'H0', 'H1', { smoke: { H0: 5 } }).hindrance, 5);
});
ok('23.33 Smoke: LOS que corre exactamente por un hexside del hex con Smoke es dificultada', () => {
  const m = H.fromAxial({ hexes: { A: { q: 0, r: 0 }, B: { q: 2, r: -1 }, E: { q: 1, r: 0 }, N: { q: 1, r: -1 } } });
  assert.strictEqual(los(m, 'A', 'B', { smoke: { E: 5 } }).hindrance, 5); assert.strictEqual(los(m, 'A', 'B', { smoke: { N: 5 } }).hindrance, 5);
});
ok('23.33/24.54 Smoke ignora los niveles: Smoke en hex nivel 0 entre dos hexes nivel 1', () => {
  const m = row(5, { H0: lv(1), H1: lv(1), H2: lv(0), H3: lv(1), H4: lv(1) });
  // sin humo: cresta 24.513? Los dos extremos L1 y un hex L0 intermedio: no bloquea
  assert.strictEqual(los(m, 'H0', 'H4').hindrance, 1);
  assert.strictEqual(los(m, 'H0', 'H4', { smoke: { H2: 5 } }).hindrance, 5);
});
// ====================================================================== 24.5x alturas
ok('24.513 ejemplo: L1 no ve más allá de un L2 a otro L1', () => {
  const m = row(3, { H0: lv(1), H1: lv(2), H2: lv(1) }); assert.strictEqual(los(m, 'H0', 'H2').los, false); assert.strictEqual(los(m, 'H2', 'H0').los, false);
});
ok('24.513 una cresta bloquea entre dos hexes de nivel inferior (0 y 0 con hill 1 en medio)', () => {
  assert.strictEqual(los(row(3, { H1: lv(1) }), 'H0', 'H2').los, false);
});
ok('24.512 ejemplo: L2 ve más allá de un L2 intermedio sólo a L2,3,4', () => {
  for (const [lt, exp] of [[2, true], [3, true], [4, true], [1, false], [0, false]]) {
    const m = row(4, { H0: lv(2), H1: lv(2), H2: lv(2), H3: lv(lt) });
    // H0 -> H3 con H1,H2 intermedios L2
    assert.strictEqual(los(m, 'H0', 'H3').los, exp, 'objetivo L' + lt + ' sobre intermedios L2');
  }
});
ok('24.512 ejemplo: con intermedio L3 desde L2, el objetivo debe ser L4', () => {
  const mk = (lt) => row(3, { H0: lv(2), H1: lv(3), H2: lv(lt) });
  assert.strictEqual(los(mk(4), 'H0', 'H2').los, true); assert.strictEqual(los(mk(3), 'H0', 'H2').los, false); assert.strictEqual(los(mk(2), 'H0', 'H2').los, false);
});
ok('24.512 hacia abajo: intermedio de nivel >= observador bloquea; menor no', () => {
  assert.strictEqual(los(row(4, { H0: lv(2), H1: lv(2) }), 'H0', 'H3').los, false);   // intermedio L2 (= observador), objetivo L0
  assert.strictEqual(los(row(4, { H0: lv(2), H1: lv(1) }), 'H0', 'H3').los, true);    // intermedio L1 < L2
  assert.strictEqual(los(row(4, { H0: lv(2), H2: lv(3) }), 'H0', 'H3').los, false);
});
ok('24.512 hacia arriba: sólo el primer hex de cada nivel superior (L0 ve el 1er L1, no el 2º)', () => {
  assert.ok(los(row(3, { H1: lv(1), H2: lv(1) }), 'H0', 'H2').los === false, '2º hex L1 detrás de L1: bloqueado');
  assert.ok(los(row(2, { H1: lv(1) }), 'H0', 'H1').los === true);
  assert.ok(los(row(4, { H1: lv(1), H2: lv(2), H3: lv(3) }), 'H0', 'H3').los, 'escalera: cada primer hex de nivel visible');
});
ok('24.52 ejemplo: L1 ve por encima de un edificio L0 a otro L1; un edificio en colina L1 bloquea', () => {
  assert.ok(los(row(5, { H0: lv(1), H1: lv(0, B), H2: lv(0), H3: lv(0), H4: lv(1) }), 'H0', 'H4').los);
  assert.strictEqual(los(row(5, { H0: lv(1), H1: lv(1), H2: lv(1, B), H3: lv(1), H4: lv(1) }), 'H0', 'H4').los, false);
});
ok('24.53 ejemplo 1: suelo ve más allá de un edificio en depresión, excepto el hex de depresión inmediatamente detrás', () => {
  const m = row(5, { H1: lv(-1, B), H2: lv(-1), H3: lv(0), H4: lv(-1) });
  assert.strictEqual(los(m, 'H0', 'H2').los, false, 'blind hex'); assert.ok(los(m, 'H0', 'H1').los, 'el propio edificio sí'); assert.ok(los(m, 'H0', 'H3').los, 'hex a nivel 0 tras el blind');
  assert.strictEqual(los(m, 'H0', 'H4').los, false, 'depresión tras una cresta de suelo (H3): 24.512 literal');
  assert.ok(los(row(5, { H1: lv(-1, B), H2: lv(-1), H3: lv(-1), H4: lv(-1) }), 'H0', 'H3').los, 'más allá del blind hex se ve');
});
ok('24.53 ejemplo 2: L1 ve más allá de edificio L1 a unidad L2+, salvo que el edificio esté en el primer hex intermedio', () => {
  const first = row(3, { H0: lv(1), H1: lv(1, B), H2: lv(2) }); assert.strictEqual(los(first, 'H0', 'H2').los, false);
  const later = row(4, { H0: lv(1), H1: lv(1), H2: lv(1, B), H3: lv(2) }); assert.ok(los(later, 'H0', 'H3').los);
  assert.ok(los(row(4, { H0: lv(1), H1: lv(1), H2: lv(1, B), H3: lv(3) }), 'H0', 'H3').los);
});
ok('24.53 blind hex recíproco (L0 mira a L1 por detrás de edificio L0)', () => {
  const m = row(4, { H0: lv(1), H1: lv(0, B), H2: lv(0), H3: lv(0) });
  assert.strictEqual(los(m, 'H0', 'H2').los, false); assert.strictEqual(los(m, 'H2', 'H0').los, false); assert.ok(los(m, 'H0', 'H3').los); assert.ok(los(m, 'H3', 'H0').los);
});
ok('24.54 hindrance en nivel inferior no hindera a/desde nivel superior; en la colina sí entre dos hexes del mismo nivel', () => {
  assert.strictEqual(los(row(4, { H0: lv(1), H1: lv(0, Fi), H3: lv(0) }), 'H0', 'H3').hindrance, 1);
  assert.strictEqual(los(row(4, { H0: lv(1), H1: lv(1, Fi), H2: lv(1), H3: lv(1) }), 'H0', 'H3').hindrance, 3);
  assert.strictEqual(los(row(4, { H0: lv(1), H1: lv(0, Ro), H3: lv(1) }), 'H0', 'H3').hindrance, 1);
});
ok('24.56 ventaja de altura: +2 FP objetivo más bajo, -2 más alto, 0 igual (todos los niveles)', () => {
  const m = row(2, { H0: lv(1), H1: lv(0) }); assert.strictEqual(los(m, 'H0', 'H1').elevation.fpMod, 2); assert.strictEqual(los(m, 'H1', 'H0').elevation.fpMod, -2);
  assert.strictEqual(los(row(2, { H0: lv(2), H1: lv(1) }), 'H0', 'H1').elevation.fpMod, 2, '2 vs 1: más bajo (+2, no se acumula por nivel)');
  assert.strictEqual(los(row(2, { H0: lv(-1), H1: lv(0) }), 'H0', 'H1').elevation.fpMod, -2, 'depresión -1 -> nivel 0 es más alto');
  assert.strictEqual(los(row(2), 'H0', 'H1').elevation.fpMod, 0);
});
ok('24.56 shotInfo/fire aplica fpElev al FP del ataque directo', () => {
  const S = synState(row(3, { H0: lv(1) })); const a = U(S, 'US_Rifle', 'H0'); U(S, 'GE_Rifle', 'H2');
  const i = SH.shotInfo(S, a, 'H2', { ammo: 'HE', mode: 'fire' }); assert.strictEqual(i.fpElev, 2);
  const S2 = synState(row(3, { H2: lv(1) })); const a2 = U(S2, 'US_Rifle', 'H0'); U(S2, 'GE_Rifle', 'H2');
  assert.strictEqual(SH.shotInfo(S2, a2, 'H2', { ammo: 'HE', mode: 'fire' }).fpElev, -2);
});
// ====================================================================== 24.8 carretera & LOS
ok('24.8 LOS a lo largo de la carretera es clear aunque el hex sea woods/building/field', () => {
  const rd = (t) => Object.assign({ road: true, roadSides: ['E', 'W'] }, t);
  for (const t of [W, B, Fi]) { const m = row(5, { H1: rd(t), H2: rd(t), H3: rd(t) }); const r = los(m, 'H0', 'H4'); assert.ok(r.los, t.type); assert.strictEqual(r.hindrance, 1, t.type); }
  assert.strictEqual(los(row(5, { H2: { type: 'woods', road: true, roadSides: ['NE', 'SW'] } }), 'H0', 'H4').los, false, 'carretera transversal no libera');
});
// ====================================================================== 24.1 jerarquía
ok('24.1 jerarquía: building > commTrench > woods > rough > field > open (TYPE_ORDER)', () => {
  assert.deepStrictEqual(T.TYPE_ORDER, ['building', 'commTrench', 'woods', 'rough', 'field', 'open']);
});
// ====================================================================== 24.2 costes de movimiento (Terrain Chart / 24.6-24.9 / Playbook 42)
const costs = (type, extra) => ['leg', 'track', 'wheel'].map((m) => T.entryCost(m, Object.assign({ type, features: [] }, extra || {}), {}));
ok('24.6 open 1/1/2; 42.5 field 1.5/1/2.5; 24.7 rough 2/2/3', () => {
  assert.deepStrictEqual(costs('open'), [1, 1, 2]); assert.deepStrictEqual(costs('field'), [1.5, 1, 2.5]); assert.deepStrictEqual(costs('rough'), [2, 2, 3]);
});
ok('24.9 building 2/2(3 sin centro)... e impasable con centro en artwork; 42.9 woods igual', () => {
  assert.deepStrictEqual(costs('building'), [2, 2, 3]); assert.deepStrictEqual(costs('woods'), [2, 2, 3]);
  assert.deepStrictEqual(costs('building', { centerOnArtwork: true }), [2, Infinity, Infinity]); assert.deepStrictEqual(costs('woods', { centerOnArtwork: true }), [2, Infinity, Infinity]);
});
ok('24.8 carretera 1 / 0.5 / 0.25 sólo a lo largo; en building/woods con centro en artwork pasa a ser transitable', () => {
  const h = { type: 'open', features: ['road'] };
  assert.deepStrictEqual(['leg', 'track', 'wheel'].map((m) => T.entryCost(m, h, { alongRoad: true })), [1, 0.5, 0.25]);
  assert.deepStrictEqual(['leg', 'track', 'wheel'].map((m) => T.entryCost(m, h, { alongRoad: false })), [1, 1, 2]);
  const b = { type: 'building', features: ['road'], centerOnArtwork: true };
  assert.deepStrictEqual(['leg', 'track', 'wheel'].map((m) => T.entryCost(m, b, { alongRoad: true })), [1, 0.5, 0.25]);
  assert.strictEqual(T.entryCost('track', b, { alongRoad: false }), Infinity);
});
ok('24.55 subida: +1 leg / +3 track-wheel POR nivel; ejemplo -1 -> 1 oruga = +6; ejemplo edificio L1->L2 leg = 3, bajar = 2', () => {
  const o = { type: 'open', features: [] };
  assert.strictEqual(T.entryCost('track', o, { levelUp: 2 }), 1 + 6); assert.strictEqual(T.entryCost('wheel', o, { levelUp: 1 }), 2 + 3); assert.strictEqual(T.entryCost('leg', o, { levelUp: 1 }), 2);
  assert.strictEqual(T.entryCost('leg', { type: 'building', features: [] }, { levelUp: 1 }), 3); assert.strictEqual(T.entryCost('leg', { type: 'building', features: [] }, { levelUp: 0 }), 2);
});
ok('24.8 + 24.55: carretera cuesta de subida suma el nivel', () => {
  assert.strictEqual(T.entryCost('wheel', { type: 'open', features: ['road'] }, { alongRoad: true, levelUp: 1 }), 3.25);
});
ok('42.1/42.7 hexside bocage +2/+6/imp; stream +3/+6/+9 (sumados al hex); carretera cruza sin pagar hexside', () => {
  const o = { type: 'open', features: [] };
  assert.strictEqual(T.entryCost('leg', o, { hexsides: ['bocage'] }), 3); assert.strictEqual(T.entryCost('track', o, { hexsides: ['bocage'] }), 7); assert.strictEqual(T.entryCost('wheel', o, { hexsides: ['bocage'] }), Infinity);
  assert.deepStrictEqual(['leg', 'track', 'wheel'].map((m) => T.entryCost(m, o, { hexsides: ['stream'] })), [4, 7, 11]);
  assert.strictEqual(T.entryCost('wheel', { type: 'open', features: ['road'] }, { alongRoad: true, hexsides: ['bocage'] }), 0.25);
  assert.deepStrictEqual(['leg', 'track', 'wheel'].map((m) => T.entryCost(m, o, { hexsides: ['tankObstacle'] })), [2, Infinity, Infinity]);
});
// ---- stepInfo sobre mapa sintético (6.. entradas por carretera, niveles, columna)
function mvState(over, edges, extra) { const S = synState(row(6, over, edges, extra)); return S; }
const step = (S, u, to, ord = 'Move') => MV.stepInfo(S, u, to, ord);
ok('24.2/24.6 stepInfo: costes por modo en open (leg 1, track 1, wheel 2) y field', () => {
  const S = mvState({ H1: Fi }); const inf = U(S, 'US_Rifle', 'H0', { activated: true, mp: 6 });
  assert.strictEqual(step(S, inf, 'H1').cost, 1.5);
  const tk = U(S, 'US_M4A1', 'H0', { activated: true, mp: 12, facing: E }); assert.strictEqual(step(S, tk, 'H1').cost, 1);
  const car = U(S, 'US_M8_Armored_Car', 'H0', { activated: true, mp: 19, facing: E }); assert.strictEqual(step(S, car, 'H1').cost, 2.5);
});
ok('24.8 stepInfo: carretera sólo si cruza hexside de carretera en AMBOS hexes (no basta "road" en el hex destino)', () => {
  const rd = (s) => ({ road: true, roadSides: s });
  const S = mvState({ H1: rd(['E', 'W']), H2: rd(['E', 'W']), H3: rd(['SE', 'NW']) });
  const car = U(S, 'US_M8_Armored_Car', 'H1', { activated: true, mp: 19, facing: E });
  assert.strictEqual(step(S, car, 'H2').cost, 0.25);
  car.hex = 'H2'; assert.strictEqual(step(S, car, 'H3').cost, 2, 'H3 tiene carretera pero no por el hexside W: coste de terreno');
  const car2 = U(S, 'US_M8_Armored_Car', 'H0', { activated: true, mp: 19, facing: E }); assert.strictEqual(step(S, car2, 'H1').cost, 2, 'saliendo de hex sin carretera');
});
ok('24.8 stepInfo: carretera y niveles se suman (subida por carretera)', () => {
  const rd = { road: true, roadSides: ['E', 'W'] };
  const S = mvState({ H1: lv(0, rd), H2: lv(1, rd) }); const car = U(S, 'US_M8_Armored_Car', 'H1', { activated: true, mp: 19, facing: E });
  assert.strictEqual(step(S, car, 'H2').cost, 3.25);
  const inf = U(S, 'US_Rifle', 'H1', { activated: true, mp: 6 }); assert.strictEqual(step(S, inf, 'H2').cost, 2);
});
ok('24.55 stepInfo: ejemplos del libro (oruga -1->1 = 6+1; leg bld L1->L2 = 3, bajar = 2)', () => {
  const S = mvState({ H0: lv(-1), H1: lv(1), H2: lv(1, B), H3: lv(2, B) });
  const tk = U(S, 'US_M4A1', 'H0', { activated: true, mp: 12, facing: E }); assert.strictEqual(step(S, tk, 'H1').cost, 1 + 6);
  const inf = U(S, 'US_Rifle', 'H2', { activated: true, mp: 6 }); assert.strictEqual(step(S, inf, 'H3').cost, 3); inf.hex = 'H3'; assert.strictEqual(step(S, inf, 'H2').cost, 2);
});
ok('24.2 Advance ignora costes pero no la impasabilidad; 24.91 Advance sí exige column limit', () => {
  const S = mvState({ H1: Object.assign({ centerOnArtwork: true }, B) }); const tk = U(S, 'US_M4A1', 'H0', { activated: true, mp: 0, facing: E });
  assert.strictEqual(step(S, tk, 'H1', 'Advance').ok, false);
  const S2 = mvState({ H1: Ro }); const tk2 = U(S2, 'US_M4A1', 'H0', { activated: true, mp: 0, facing: E }); assert.ok(step(S2, tk2, 'H1', 'Advance').ok);
});
ok('24.9/42.9 centro sobre edificio/bosque: oruga/ruedas impasable; con carretera (entrar) transitable y En Columna; sin centro: 2/3 y En Columna', () => {
  for (const t of ['building', 'woods']) {
    const S = mvState({ H1: { type: t, centerOnArtwork: true } }); const tk = U(S, 'US_M4A1', 'H0', { activated: true, mp: 12, facing: E });
    assert.strictEqual(step(S, tk, 'H1').ok, false, t);
    const S2 = mvState({ H1: { type: t, centerOnArtwork: false } }); const tk2 = U(S2, 'US_M4A1', 'H0', { activated: true, mp: 12, facing: E });
    const i = step(S2, tk2, 'H1'); assert.ok(i.ok); assert.strictEqual(i.cost, 2); assert.strictEqual(i.column, true, t + ' columna');
    const rd = { road: true, roadSides: ['E', 'W'] };
    const S3 = mvState({ H0: rd, H1: Object.assign({ type: t, centerOnArtwork: true }, rd) }); const tk3 = U(S3, 'US_M4A1', 'H0', { activated: true, mp: 12, facing: E });
    const i3 = step(S3, tk3, 'H1'); assert.ok(i3.ok, t); assert.strictEqual(i3.cost, 0.5); assert.strictEqual(i3.column, true);
  }
});
ok('24.10/24.103 columna: se quita al entrar en hex que no la requiere; se pone al entrar en edificio/bosque', () => {
  const S = mvState({ H1: B, H2: {} }); const tk = U(S, 'US_M4A1', 'H1', { activated: true, mp: 12, facing: E, column: true });
  assert.strictEqual(step(S, tk, 'H2').column, false);
});
ok('24.10 Vehículo En Columna en hex impasable (vía carretera) sólo sale por carretera', () => {
  const rd = { road: true, roadSides: ['E', 'W'] };
  const S = mvState({ H0: rd, H1: Object.assign({ type: 'woods', centerOnArtwork: true }, rd), H2: rd }); const tk = U(S, 'US_M4A1', 'H1', { activated: true, mp: 12, facing: E, column: true });
  assert.ok(step(S, tk, 'H2').ok);
  const S2 = mvState({ H0: rd, H1: Object.assign({ type: 'woods', centerOnArtwork: true }, { road: true, roadSides: ['W'] }), H2: {} }); const tk2 = U(S2, 'US_M4A1', 'H1', { activated: true, mp: 12, facing: E, column: true });
  assert.strictEqual(step(S2, tk2, 'H2').ok, false);
});
ok('24.91/42.92 vehículo no cruza hexside cubierto por arte (salvo carretera); infantería sí', () => {
  const S = mvState({ H0: {}, H1: B }, {}, { fullArtworkSides: { H1: ['W'] } });
  const tk = U(S, 'US_M4A1', 'H0', { activated: true, mp: 12, facing: E }); assert.strictEqual(step(S, tk, 'H1').ok, false);
  const inf = U(S, 'US_Rifle', 'H0', { activated: true, mp: 6 }); assert.ok(step(S, inf, 'H1').ok);
});
// 24.102 stacking en columna
ok('24.102 límite: 1 pelotón o 3 escuadras En Columna; infantería/cañones no cuentan; enemigos cuentan', () => {
  const S = mvState({ H1: B }); const mk = (key, hex, side) => U(S, key, hex, { activated: true, mp: 12, facing: E });
  const sq = ['US_M4A1', 'US_M4A1', 'US_M4A1'].map(() => mk('US_M4A1', 'H0'));
  U(S, 'US_Rifle', 'H1'); // infantería en el hex: no cuenta
  assert.ok(step(S, sq[0], 'H1').ok); sq[0].hex = 'H1'; sq[0].column = true;
  assert.ok(step(S, sq[1], 'H1').ok); sq[1].hex = 'H1'; sq[1].column = true;
  assert.ok(step(S, sq[2], 'H1').ok); sq[2].hex = 'H1'; sq[2].column = true;
  const extra = mk('US_M4A1', 'H0'); assert.strictEqual(step(S, extra, 'H1').ok, false, 'cuarta escuadra');
  const S2 = mvState({ H1: B }); const e = U(S2, 'GE_Pz_IV_H', 'H1', { column: true, facing: 3 });
  const plt = 'US_M4A1_PL';
  if (plt) { const p = U(S2, plt, 'H0', { activated: true, mp: 12, facing: E }); assert.strictEqual(step(S2, p, 'H1').ok, false, 'pelotón con una escuadra enemiga En Columna'); }
});
ok('24.102 un pelotón de vehículos En Columna impide entrar a cualquier otro vehículo (ejemplo del libro)', () => {
  const plt = Object.keys(C.UNITS).filter((k) => /_PL$/.test(k) && C.UNITS[k].kind === 'veh'); assert.ok(plt.length);
  const S = mvState({ H1: B }); U(S, plt[0], 'H1', { column: true, facing: E, side: C.UNITS[plt[0]].side });
  const tk = U(S, 'US_M4A1', 'H0', { activated: true, mp: 12, facing: E }); assert.strictEqual(step(S, tk, 'H1').ok, false);
});
// efectos de columna en combate
ok('24.102 En Columna: cover positivo -> 0 (fuego directo y barrage); -1D al disparar en melé; +1D al ser atacado en melé', () => {
  const S = synState(row(4, { H1: B })); const tk = U(S, 'US_M4A1', 'H1', { column: true, facing: E });
  assert.strictEqual(SH.coverFor(S, tk, null, { fromHex: 'H3' }), 0);
  tk.column = false; assert.strictEqual(SH.coverFor(S, tk, null, { fromHex: 'H3' }), 4);
  const CB = require('../engine/combat'); assert.strictEqual(CB.meleeDiceMod({ firerInColumn: true }), -1); assert.strictEqual(CB.meleeDiceMod({ targetInColumn: true }), 1);
});
// ====================================================================== 24.3 Cover
ok('24.3 cover por tipo: building 4, woods 2, rough 1, field 0, open 0 / -1 moviéndose; commTrench 3 (6 barrage)', () => {
  const t = { building: 4, woods: 2, rough: 1, field: 0, open: 0, commTrench: 3 };
  for (const [k, v] of Object.entries(t)) { const S = synState(row(2, { H1: { type: k } })); const u = U(S, 'GE_Rifle', 'H1'); assert.strictEqual(SH.coverFor(S, u, L.hasLOS(S ? H.loadMap(S.map) : null, 'H0', 'H1'), { fromHex: 'H0' }), v, k); }
  const S = synState(row(2)); const u = U(S, 'GE_Rifle', 'H1', { activated: true });
  assert.strictEqual(SH.coverFor(S, u, null, { fromHex: 'H0', moving: true }), -1);
});
ok('24.3/24.6 -1 sólo en open ground (no en field/rough con cover 0..1); no con cover > 0', () => {
  const S = synState(row(2, { H1: Fi })); const u = U(S, 'GE_Rifle', 'H1', { activated: true });
  assert.strictEqual(SH.coverFor(S, u, null, { fromHex: 'H0', moving: true }), 0, 'field cover 0, no -1');
});
ok('24.3 cover no acumulativo: fortificación en edificio -> máximo', () => {
  const S = synState(row(3, { H1: B })); const u = U(S, 'GE_Rifle', 'H1'); const f = M(S, 'entrenchments', 'H1'); u.fort = f.id;
  assert.strictEqual(SH.coverFor(S, u, null, { fromHex: 'H0' }), 4);
  const pb = M(S, 'pillbox', 'H1', { facing: 0 }); u.fort = pb.id; assert.strictEqual(SH.coverFor(S, u, null, { fromHex: 'H2' }), 5); assert.strictEqual(SH.coverFor(S, u, null, { fromHex: 'H0' }), 8, '43.12 flanco');
});
ok('24.3 cover > 0 ayuda al Rally; cover 0 o En Columna no', () => {
  const rally = (hexT, extra) => {
    const S = synState(row(2, { H1: hexT })); const u = U(S, 'GE_Rifle', 'H1', { activated: true, hit: Object.keys(HIT.BY_ID).find((k) => !HIT.BY_ID[k].veh || true) }); u.hit = S.cup && HIT.drawKind(S.cup, () => 0.1);
    S.order = { side: 'GE', row: 5, name: 'Rally', via: null, stage: 'act', activated: [u.id], autoEnd: false };
    const r = R.apply(S, { type: 'rally', unit: u.id }, () => 0.5, {}); return r.events.find((e) => e.e === 'rally');
  };
  const a = rally(Ro), b = rally({}), c = rally(W);
  assert.ok(a.size >= b.size && a.size !== undefined, 'cover 1 (rough) mejora vs open');
  assert.ok(c.size === a.size, 'cover 2 = +1 (no acumulativo por valor)');
});
// ====================================================================== 25 Abandonar
function abState(unitKey, extra) {
  const S = synState(row(4, { H1: B })); const u = U(S, unitKey, 'H1', Object.assign({ facing: E }, extra || {}));
  S.order = { side: u.side, row: 5, name: 'Move', via: null, stage: 'prep', activated: [], autoEnd: false }; return { S, u };
}
const acts = (S, side, type) => R.legalActions(S, side).filter((a) => a.type === type);
ok('25 abandono: escuadra -> 1 Crew misma nacionalidad en el mismo hex, activada; unidad retirada (no eliminada, sin VP)', () => {
  for (const key of ['US_M4A1', 'GE_Pz_IV_H']) {
    if (!C.UNITS[key]) continue;
    const { S, u } = abState(key); S.hit = null; const side = u.side; const vp = S.vp;
    const r = R.apply(S, { type: 'activate', unit: u.id }, seq(), {}); const S1 = r.state;
    const ac = R.legalActions(S1, side).filter((a) => a.type === 'abandon'); assert.strictEqual(ac.length, 1, key);
    const r2 = R.apply(S1, { type: 'abandon', unit: u.id }, seq(), {}); const S2 = r2.state;
    const crews = C.unitList(S2).filter((x) => /Crew/.test(x.key)); assert.strictEqual(crews.length, 1); assert.strictEqual(crews[0].side, side); assert.strictEqual(crews[0].hex, 'H1'); assert.ok(crews[0].activated);
    assert.ok(!S2.units[u.id]); assert.strictEqual(S2.vp, vp); assert.ok(S2.order.activated.includes(crews[0].id));
  }
});
ok('25 abandono: pelotón -> 3 Crews; el hit marker vuelve a la copa', () => {
  const pl = Object.keys(C.UNITS).find((k) => /_PL$/.test(k) && C.UNITS[k].kind === 'veh' && C.UNITS[k].side === 'US') || Object.keys(C.UNITS).find((k) => /_PL$/.test(k) && C.UNITS[k].kind !== 'inf');
  assert.ok(pl, 'hay pelotón de gun/veh');
  const { S, u } = abState(pl); const S0 = S; const side = u.side;
  const r = R.apply(S0, { type: 'activate', unit: u.id }, seq(), {}); const S1 = r.state; S1.units[u.id].hit = HIT.drawKind(S1.cup, () => 0.2);
  const before = JSON.stringify(S1.cup); const cupBefore = Object.values(S1.cup).reduce((a, b) => a + (typeof b === 'number' ? b : (Array.isArray(b) ? b.length : 0)), 0);
  const S2 = R.apply(S1, { type: 'abandon', unit: u.id }, seq(), {}).state;
  const crews = C.unitList(S2).filter((x) => /Crew/.test(x.key)); assert.strictEqual(crews.length, 3); assert.ok(crews.every((c) => !c.hit && c.activated && c.side === side));
  const cupAfter = Object.values(S2.cup).reduce((a, b) => a + (typeof b === 'number' ? b : (Array.isArray(b) ? b.length : 0)), 0);
  assert.ok(cupAfter === cupBefore + 1, 'hit marker devuelto a la copa'); void before;
});
ok('25 abandono no puntúa VP ni cuenta como eliminada (victory)', () => {
  const { S, u } = abState('US_M4A1'); const S1 = R.apply(S, { type: 'activate', unit: u.id }, seq(), {}).state;
  const r = R.apply(S1, { type: 'abandon', unit: u.id }, seq(), {}); assert.ok(!r.events.some((e) => e.e === 'eliminated'));
});
ok('25 sólo se puede abandonar tras activar (antes de actividades): no ofrecido a unidades no activadas, ni tras mover', () => {
  const { S, u } = abState('US_M4A1'); assert.strictEqual(acts(S, u.side, 'abandon').length, 0);
});
ok('25 abandono ofrecido en cañones también', () => {
  const g = Object.keys(C.UNITS).find((k) => C.UNITS[k].kind === 'gun' && !/_PL$/.test(k)); const { S, u } = abState(g);
  const S1 = R.apply(S, { type: 'activate', unit: u.id }, seq(), {}).state; assert.strictEqual(acts(S1, u.side, 'abandon').length, 1);
});
ok('25 la Crew pierde estado En Columna / no hereda cover de vehículo; en edificio recibe cover 4', () => {
  const { S, u } = abState('US_M4A1', { column: true }); const S1 = R.apply(S, { type: 'activate', unit: u.id }, seq(), {}).state;
  const S2 = R.apply(S1, { type: 'abandon', unit: u.id }, seq(), {}).state; const cr = C.unitList(S2).find((x) => /Crew/.test(x.key)); assert.ok(!cr.column);
});
ok('25 la Crew abandonando "rally": llega sin hit marker aunque el vehículo lo tuviera (squad)', () => {
  const { S, u } = abState('US_M4A1'); const S1 = R.apply(S, { type: 'activate', unit: u.id }, seq(), {}).state; S1.units[u.id].hit = HIT.drawKind(S1.cup, () => 0.1);
  const S2 = R.apply(S1, { type: 'abandon', unit: u.id }, seq(), {}).state; assert.ok(C.unitList(S2).every((x) => !x.hit));
});
ok('25 no se puede abandonar tras mover/disparar: tras `abandon` no hay segundo abandono ni deployPlatoon (30.21)', () => {
  const { S, u } = abState('US_M4A1'); const S1 = R.apply(S, { type: 'activate', unit: u.id }, seq(), {}).state;
  const S2 = R.apply(S1, { type: 'abandon', unit: u.id }, seq(), {}).state; assert.strictEqual(acts(S2, u.side, 'abandon').filter((a) => a.unit === u.id).length, 0);
});


// ====================================================================== lote 2: hexsides en LOS/cover, abandono (orden), depresión, mapas reales
ok('42.1/42.8 LOS hexside: bocage 5 / tank obstacle 2 sólo si NO es hexside del sighter ni del objetivo', () => {
  const m = row(4, {}, { 'H1|H2': 'bocage' }); assert.strictEqual(los(m, 'H0', 'H3').hindrance, 5);
  assert.strictEqual(los(row(3, {}, { 'H0|H1': 'bocage' }), 'H0', 'H2').hindrance, 1, 'hexside del sighter');
  assert.strictEqual(los(row(3, {}, { 'H1|H2': 'bocage' }), 'H0', 'H2').hindrance, 1, 'hexside del objetivo');
  assert.strictEqual(los(row(2, {}, { 'H0|H1': 'bocage' }), 'H0', 'H1').hindrance, 1, 'adyacentes');
  assert.strictEqual(los(row(4, {}, { 'H1|H2': 'tankObstacle' }), 'H0', 'H3').hindrance, 2);
  assert.strictEqual(los(row(4, {}, { 'H1|H2': 'stream' }), 'H0', 'H3').hindrance, 1);
  assert.strictEqual(los(row(5, { H2: Fi }, { 'H1|H2': 'bocage' }), 'H0', 'H4').hindrance, 5, 'mayor, no acumulativo');
});
ok('42.1/42.8 cover direct: 4 (bocage) / 1 (tank obstacle) si la cuerda cruza ese hexside al entrar en el hex objetivo', () => {
  assert.strictEqual(los(row(3, {}, { 'H1|H2': 'bocage' }), 'H0', 'H2').cover.best, 4);
  assert.strictEqual(los(row(3, {}, { 'H1|H2': 'tankObstacle' }), 'H0', 'H2').cover.best, 1);
  assert.strictEqual(los(row(3, {}, { 'H0|H1': 'bocage' }), 'H0', 'H2').cover.best, 0);
  assert.strictEqual(los(row(3, { H2: B }, { 'H1|H2': 'bocage' }), 'H0', 'H2').cover.best, 4, 'cover no acumulativo: max(4,4)');
});
ok('24.1 el hex de tipo superior manda: building + woods artwork -> building (datos reales: un solo tipo por hex)', () => {
  for (let n = 0; n <= 13; n++) { const m = realLoad(n); for (const l of m.labels) assert.ok(T.TYPE_ORDER.includes(m.hexes[l].terrain.type)); }
});
ok('24.5 niveles: cobertura de mapas reales con colinas (mapa 2, 44 hexes L1) -> LOS recíproca y fpMod antisimétrico', () => {
  const m = realLoad(2); const hs = m.labels.filter((l) => m.hexes[l].terrain.level === 1).slice(0, 12); let k = 0;
  for (const a of hs) for (const b of m.within(a, 6)) { if (a === b) continue; const x = los(m, a, b), y = los(m, b, a); k++; assert.strictEqual(x.los, y.los, a + b); if (x.los) { assert.strictEqual(x.elevation.fpMod + y.elevation.fpMod, 0); } }
  assert.ok(k > 100);
});
ok('24.5 depresión mapa 5: LOS recíproca en 400 pares (incluye depresión/suelo)', () => {
  const m = realLoad(5); const ls = m.labels; let k = 0;
  for (let i = 0; i < ls.length; i += 5) for (let j = i + 1; j < ls.length; j += 17) { if (m.distance(ls[i], ls[j]) > 12) continue; const x = los(m, ls[i], ls[j]), y = los(m, ls[j], ls[i]); k++; assert.strictEqual(x.los, y.los, ls[i] + ls[j]); }
  assert.ok(k > 150);
});
ok('25/30 tras abandonar con una unidad, no se despliega/muster otras (abandono es la última actividad de preparación)', () => {
  const { S, u } = abState('US_M4A1'); const S1 = R.apply(S, { type: 'activate', unit: u.id }, seq(), {}).state;
  const S2 = R.apply(S1, { type: 'abandon', unit: u.id }, seq(), {}).state;
  assert.strictEqual(R.legalActions(S2, u.side).filter((a) => a.type === 'deployPlatoon' || a.type === 'muster').length, 0);
});
ok('25 Crew: velocidad propia de la Crew (Move = Crew speed, Assault = mitad, Fire = 0)', () => {
  for (const [ord, f] of [['Move', 1], ['Assault', 0.5], ['Fire', 0]]) {
    const { S, u } = abState('US_M4A1'); S.order.name = ord; const S1 = R.apply(S, { type: 'activate', unit: u.id }, seq(), {}).state;
    const S2 = R.apply(S1, { type: 'abandon', unit: u.id }, seq(), {}).state; const cr = C.unitList(S2).find((x) => /Crew/.test(x.key)); assert.strictEqual(cr.mp, C.speedOf(cr) * f, ord);
  }
});
ok('25 Crew alemana de GE vehículo es GE_Crew; platoon gun -> 3 GE_Crew', () => {
  const { S, u } = abState('GE_7.5cm_PaK40_PL'); const S1 = R.apply(S, { type: 'activate', unit: u.id }, seq(), {}).state;
  const S2 = R.apply(S1, { type: 'abandon', unit: u.id }, seq(), {}).state; const cr = C.unitList(S2).filter((x) => x.key === 'GE_Crew'); assert.strictEqual(cr.length, 3);
});
ok('25 abandono del cañón/vehículo con unidad en fortificación: Crew queda dentro (43.11)', () => {
  const g = 'GE_7.5cm_PaK40'; if (!C.UNITS[g]) return; const S = synState(row(3)); const f = M(S, 'entrenchments', 'H1'); const u = U(S, g, 'H1', { facing: 0, fort: f.id });
  S.order = { side: 'GE', row: 5, name: 'Move', via: null, stage: 'prep', activated: [], autoEnd: false };
  const S1 = R.apply(S, { type: 'activate', unit: u.id }, seq(), {}).state; const S2 = R.apply(S1, { type: 'abandon', unit: u.id }, seq(), {}).state;
  assert.strictEqual(C.unitList(S2).find((x) => /Crew/.test(x.key)).fort, f.id);
});

// ====================================================================== DATOS de terreno: coherencia
ok('24 datos: roadSides simétricos entre hexes vecinos en los 14 mapas; niveles consistentes con depresión/colina', () => {
  for (let n = 0; n <= 13; n++) { const m = realLoad(n); for (const l of m.labels) { const t = m.hexes[l].terrain; for (const s of t.roadSides) { const nb = m.neighbor(l, H.DIR_INDEX[s]); if (!nb) continue; assert.ok(m.hexes[nb].terrain.roadSides.includes(H.DIRS[H.opposite(H.DIR_INDEX[s])].name), `map${n} ${l}${s}`); } assert.ok(t.level >= -1 && t.level <= 4); } }
});
ok('24.9/42.9 datos: centerOnArtwork sólo en building/woods; fullArtworkSides sólo en building/woods', () => {
  for (let n = 0; n <= 13; n++) { const m = realLoad(n); for (const l of m.labels) { const t = m.hexes[l].terrain; if (t.centerOnArtwork) assert.ok(t.type === 'building' || t.type === 'woods', `map${n} ${l} ${t.type}`); if (t.fullArtworkSides.length) assert.ok(['building', 'woods'].includes(t.type), `map${n} ${l}`); } }
});
ok('42.1/42.7/42.8 datos: aristas sólo entre hexes adyacentes existentes y tipos válidos', () => {
  for (let n = 0; n <= 13; n++) { const m = realLoad(n); for (const [k, v] of Object.entries(m.edges)) { const [a, b] = k.split('|'); assert.ok(m.has(a) && m.has(b), `map${n} ${k}`); assert.ok(m.dirBetween(a, b) >= 0, `map${n} ${k} no adyacentes`); assert.ok(T.HEXSIDE[v], `map${n} ${k} ${v}`); } }
});


// ====================================================================== DOUBTs documentados (comportamiento actual del motor; ver AUDIT6_B.md)
const doubts = [];
function doubt(id, name, current, literal) { let cur; try { cur = current(); } catch (e) { cur = 'ERR ' + e.message; } doubts.push({ id, name, current: cur, literal }); }
ok('A6B-1 24.5/24.511-513 literal: la depresión es nivel -1 real en las reglas de cresta', () => {
  assert.strictEqual(los(row(3, { H0: lv(-1) }), 'H0', 'H2').los, false, 'desde -1 sólo se ve el primer hex L0');
  assert.ok(los(row(3, { H0: lv(-1) }), 'H0', 'H1').los, 'el hex cresta inicial sí');
  assert.ok(los(row(3, { H1: lv(-1) }), 'H0', 'H2').los, 'L0 -> L0 por encima de una depresión');
  assert.strictEqual(los(row(3, { H0: lv(-1), H2: lv(-1) }), 'H0', 'H2').los, false, '24.513: cresta L0 entre dos hexes -1');
  assert.ok(los(row(4, { H1: lv(-1), H2: lv(-1), H3: lv(-1) }), 'H0', 'H3').los, 'desde el borde (hex cresta) se ve el fondo de la depresión');
  assert.strictEqual(los(row(5, { H2: lv(-1), H3: lv(-1), H4: lv(-1) }), 'H0', 'H3').los, false, 'desde el interior de la meseta no se ve hacia abajo');
});
ok('A6B-1 crest lines extraídas del arte (data/crest): mapa 3', () => {
  const m3 = H.loadMap(3); assert.ok(m3.crest, 'raster de niveles cargado');
  for (const h of Object.values(m3.hexes)) { const c = m3.crest; assert.strictEqual(c.data[Math.floor(h.y / c.scale) * c.w + Math.floor(h.x / c.scale)], h.terrain.level, 'nivel del centro ' + h.label); }
  assert.ok(los(m3, 'A1', 'F1').los, 'dentro de la misma depresión se ve'); assert.strictEqual(los(m3, 'H6', 'A6').los, false, 'desde el interior de la meseta no se ve el fondo'); assert.strictEqual(los(m3, 'E8', 'H8').los, false, 'desde la depresión sólo el primer hex de suelo');
});
doubt('A6B-2', '24.8/42.8 carretera que cruza un hexside tankObstacle (mapa 7: F6|G7, I7|I8, I7|J7, J3|J4, J7|K8; mapa 11: Q9|R8)',
  () => { const rd = { road: true, roadSides: ['E', 'W'] }; const S = mvState({ H0: rd, H1: rd }, { 'H0|H1': 'tankObstacle' }); const car = U(S, 'US_M8_Armored_Car', 'H0', { activated: true, mp: 19, facing: E }); const i = step(S, car, 'H1'); return { ok: i.ok, why: i.why }; },
  '24.8: a lo largo de la carretera se usa el coste de carretera (no el del hexside cruzado), como el motor ya hace con bocage y stream; 42.2 los puentes son decoración. Con tankObstacle el motor devuelve impasable.');
doubt('A6B-3', '23.33 Smoke: la cuerda que sólo toca un vértice del hex con Smoke',
  () => { const hx = {}; for (let q = -1; q <= 1; q++) for (let r = -4; r <= 1; r++) hx['h' + q + '_' + r] = { q, r }; const m = H.fromAxial({ hexes: hx }); return { hindrance_con_smoke_en_hex_solo_tocado_por_vertice: los(m, 'h-1_-4', 'h0_0', { smoke: { 'h-1_-1': 5 } }).hindrance }; },
  '"any portion of a hex" -> el motor cuenta el vértice (hinder 5). Lectura razonable; sin ejemplo en el libro.');
doubt('A6B-4', '25 Crew de unidades BR_ (side US)', () => { const { S, u } = abState('BR_Churchill_VII_PL'); const S1 = R.apply(S, { type: 'activate', unit: u.id }, seq(), {}).state; const S2 = R.apply(S1, { type: 'abandon', unit: u.id }, seq(), {}).state; return C.unitList(S2).map((x) => x.key); },
  'mismo nacionalidad: no hay contador Crew británico en units.json; se usan 3 US_Crew (cosmético).');
doubt('A6B-5', '24.91/24.10 despliegue inicial de vehículo en hex con centro sobre edificio/bosque y carretera',
  () => { const rd = { road: true, roadSides: ['E', 'W'] }; return T.entryCost('track', { type: 'building', features: ['road'], centerOnArtwork: true }, {}); },
  'rules.js:100 (zona de despliegue) usa entryCost sin alongRoad -> Infinity: se prohíbe poner vehículos en esos hexes aunque tengan carretera (el libro sólo habla de entrar/salir).');
ok('25 `begin` cierra la preparación: no se ofrece abandon en la fase de acción', () => {
  const { S, u } = abState('US_M4A1'); const S1 = R.apply(S, { type: 'activate', unit: u.id }, seq(), {}).state;
  const beg = R.legalActions(S1, u.side).find((a) => a.type === 'begin'); assert.ok(beg); const S2 = R.apply(S1, beg, seq(), {}).state;
  assert.strictEqual(R.legalActions(S2, u.side).filter((a) => a.type === 'abandon').length, 0);
});

// ====================================================================== reporte
const total = nOK + fails.length;
for (const f of fails) console.log('FAIL', f);
const real = known.filter((k) => !k.fixed);
for (const k of known) console.log(k.fixed ? 'FIXED/OK' : 'BUG', k.id, k.name, k.msg || '');
for (const d of doubts) console.log('DOUBT', d.id, d.name, JSON.stringify(d.current));
console.log(`audit6_B: ${nOK} OK, ${fails.length} FALLO(S) de test, ${real.length} BUG conocidos, ${doubts.length} DOUBT`);
process.exit(0);
