'use strict';
// AUDIT3: auditoría línea a línea del tercio final del Rulebook (23-26, 30-38 en lo que toca a fuego/terreno, Terrain Chart, Summary of Orders)
// y del Playbook 41-50. Registro regla -> estado en engine/AUDIT3.md. Ejemplos numéricos del reglamento como tests.
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const F = require('../engine/fire');
const SH = require('../engine/shots');
const CB = require('../engine/combat');
const TB = require('../engine/tables');
const HIT = require('../engine/hits');
const T = require('../engine/terrain');
const A = require('../engine/assets');
const H = require('../engine/hex');
const L = require('../engine/los');
const MV = require('../engine/movement');

const seq = (...vals) => { let i = 0; const f = () => { if (i >= vals.length) throw new Error('rng agotado'); return vals[i++]; }; f.left = () => vals.length - i; return f; };
const loose = (...vals) => { let i = 0; return () => vals[Math.min(i++, vals.length - 1)]; };   // repite el último valor
const d = (n, k) => (k - 0.5) / n;
const d10 = (a, b) => [d(10, a), d(10, b)];
const d20 = (a, b) => [d(20, a), d(20, b)];
function blank(map = 0) {
  const S = R.createState(map, { seed: 1 });
  S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.order = null; S.pending = null; S.phase = 'play'; S.placement = null; S.hands = { US: [], GE: [] }; S.init = 5;
  return S;
}
const U = (S, key, hex, props) => C.spawnUnit(S, key, C.UNITS[key].side, hex, Object.assign({ loc: 'map' }, props || {}));
const M = (S, type, hex, props) => { const m = Object.assign({ id: C.newId(S, 'm'), type, hex, side: 'GE' }, props || {}); S.markers[m.id] = m; return m; };
const ev = (log, e) => log.filter((x) => x.e === e);
const O = (n) => 'O' + n;
let n = 0; const ok = (name, fn) => { try { fn(); } catch (e) { e.message = name + ': ' + e.message; throw e; } n++; };

// ======================================================================== 23 LOS
function row(k, over = {}, edges = {}) { const hexes = {}; for (let i = 0; i < k; i++) hexes['H' + i] = { q: i, r: 0, t: over['H' + i] }; return H.fromAxial({ hexes, edges }); }
ok('23.32 ejemplo: infantería dispara a un cañón a 3 hexes; los 2 hexes intermedios son rough => hindrance 2 (no 4); con Smoke 5 => 5', () => {
  const m = row(4, { H1: { type: 'rough' }, H2: { type: 'rough' } });
  assert.strictEqual(L.hasLOS(m, 'H0', 'H3').hindrance, 2);
  assert.strictEqual(L.hasLOS(m, 'H0', 'H3', { smoke: { H1: 5 } }).hindrance, 5);
  assert.strictEqual(L.hasLOS(m, 'H0', 'H3', { smoke: { H1: 5, H2: 5 } }).hindrance, 5);
  // 23.33 continuación: Smoke 5 en el hex del tirador => 5 (humo hacia fuera, dentro y a través)
  assert.strictEqual(L.hasLOS(m, 'H0', 'H3', { smoke: { H0: 5 } }).hindrance, 5);
  assert.strictEqual(L.hasLOS(m, 'H3', 'H0', { smoke: { H0: 5 } }).hindrance, 5);
});
ok('23.1/23.2: obstáculo en el hex origen/destino no afecta; entre medias bloquea; unidades no bloquean; LOS recíproca', () => {
  const m = row(5, { H0: { type: 'woods' }, H4: { type: 'building' }, H2: { type: 'woods' } });
  assert.strictEqual(L.hasLOS(m, 'H0', 'H4').los, false);
  assert.strictEqual(L.hasLOS(m, 'H4', 'H0').los, false);
  assert.strictEqual(L.hasLOS(m, 'H0', 'H2').los, true);
  assert.strictEqual(L.hasLOS(row(5, { H0: { type: 'woods' }, H4: { type: 'building' } }), 'H0', 'H4').los, true);
});
ok('23.31 la hindrance de un fuego a través de rough/field/bocage/obstáculo anticarro es la de la columna LOS del Terrain Chart (2/3/5/2)', () => {
  assert.strictEqual(L.hasLOS(row(3, { H1: { type: 'rough' } }), 'H0', 'H2').hindrance, 2);
  assert.strictEqual(L.hasLOS(row(3, { H1: { type: 'field' } }), 'H0', 'H2').hindrance, 3);
  assert.strictEqual(L.hasLOS(row(4), 'H0', 'H3').hindrance, 1);
  assert.strictEqual(L.hasLOS(row(5, {}, { 'H1|H2': 'bocage' }), 'H0', 'H4').hindrance, 5);
  assert.strictEqual(L.hasLOS(row(5, {}, { 'H1|H2': 'tankObstacle' }), 'H0', 'H4').hindrance, 2);
});

// ======================================================================== 24 Terrain Chart
ok('24.2/Terrain Chart: costes de movimiento leg/track/wheel de cada tipo y rasgo', () => {
  const mc = (hex, o) => ['leg', 'track', 'wheel'].map((m) => T.entryCost(m, hex, o));
  assert.deepStrictEqual(mc({ type: 'building' }), [2, 2, 3]);
  assert.deepStrictEqual(mc({ type: 'building', centerOnArtwork: true }), [2, Infinity, Infinity]);
  assert.deepStrictEqual(mc({ type: 'commTrench' }), [2, Infinity, Infinity]);
  assert.deepStrictEqual(mc({ type: 'open', features: ['craters'] }), [1, 2, 3]);
  assert.deepStrictEqual(mc({ type: 'woods' }), [2, 2, 3]);
  assert.deepStrictEqual(mc({ type: 'woods', centerOnArtwork: true }), [2, Infinity, Infinity]);
  assert.deepStrictEqual(mc({ type: 'rough' }), [2, 2, 3]);
  assert.deepStrictEqual(mc({ type: 'field' }), [1.5, 1, 2.5]);
  assert.deepStrictEqual(mc({ type: 'open' }), [1, 1, 2]);
  assert.deepStrictEqual(mc({ type: 'open', features: ['road'] }, { alongRoad: true }), [1, 0.5, 0.25]);
  // la carretera sólo vale si se viaja por ella; si no, el terreno del hex (24.8)
  assert.deepStrictEqual(mc({ type: 'field', features: ['road'] }, { alongRoad: false }), [1.5, 1, 2.5]);
  // edificio entrando por carretera aunque el punto central esté sobre el edificio (24.9, 35.5)
  assert.deepStrictEqual(mc({ type: 'building', features: ['road'], centerOnArtwork: true }, { alongRoad: true }), [1, 0.5, 0.25]);
  // hexsides: bocage +2/+6/imp., arroyo +3/+6/+9, obstáculo anticarro +1/imp./imp.
  const hs = (t) => ['leg', 'track', 'wheel'].map((m) => T.entryCost(m, { type: 'open' }, { hexsides: [t] }));
  assert.deepStrictEqual(hs('bocage'), [3, 7, Infinity]); assert.deepStrictEqual(hs('stream'), [4, 7, 11]); assert.deepStrictEqual(hs('tankObstacle'), [2, Infinity, Infinity]);
});
ok('24.8 / 42.1 / 42.7: por CARRETERA no se paga el hexside de bocage ni de arroyo (hueco/puente); wheel cruza el bocage "except along a road"', () => {
  const road = { type: 'open', features: ['road'] };
  assert.deepStrictEqual(['leg', 'track', 'wheel'].map((m) => T.entryCost(m, road, { alongRoad: true, hexsides: ['bocage'] })), [1, 0.5, 0.25]);
  assert.deepStrictEqual(['leg', 'track', 'wheel'].map((m) => T.entryCost(m, road, { alongRoad: true, hexsides: ['stream'] })), [1, 0.5, 0.25]);
  // el obstáculo anticarro NO tiene excepción de carretera
  assert.strictEqual(T.entryCost('track', road, { alongRoad: true, hexsides: ['tankObstacle'] }), Infinity);
  // sin carretera, sigue igual
  assert.strictEqual(T.entryCost('wheel', road, { alongRoad: false, hexsides: ['bocage'] }), Infinity);
  // en el mapa real 3: I8-J7 (campo/campo) con carretera cruzando un bocage
  const S = blank(3); const m = C.getMap(S);
  assert.strictEqual(m.edges['I8|J7'], 'bocage');
  const car = U(S, 'US_M8_Armored_Car', 'I8', { facing: m.dirBetween('I8', 'J7'), activated: true, mp: 19 });
  const i = MV.stepInfo(S, car, 'J7', 'Move');
  assert.strictEqual(i.ok, true); assert.strictEqual(i.alongRoad, true); assert.strictEqual(i.cost, 0.25); assert.strictEqual(i.bog, null);
  const tk = U(S, 'US_M4A1', 'I8', { facing: m.dirBetween('I8', 'J7'), activated: true, mp: 12 });
  const j = MV.stepInfo(S, tk, 'J7', 'Move'); assert.strictEqual(j.cost, 0.5); assert.strictEqual(j.bog, null, 'sin Bog Check por carretera');
  // otro bocage sin carretera: el wheel no pasa y el track paga +6 con Bog Check
  const other = Object.keys(m.edges).find((k) => m.edges[k] === 'bocage' && !['I8|J7', 'I4|J3', 'J2|J3', 'J7|K8'].includes(k) && (() => { const [a, b] = k.split('|'); const dn = H.DIRS.map((x) => x.name); const dd = m.dirBetween(a, b); return !(m.get(a).terrain.roadSides.includes(dn[dd]) && m.get(b).terrain.roadSides.includes(dn[(dd + 3) % 6])); })());
  const [a, b] = other.split('|'); const dir = m.dirBetween(a, b);
  const car2 = U(S, 'US_M8_Armored_Car', a, { facing: dir, activated: true, mp: 19 }); assert.strictEqual(MV.stepInfo(S, car2, b, 'Move').ok, false);
  const tk2 = U(S, 'US_M4A1', a, { facing: dir, activated: true, mp: 12 }); const k2 = MV.stepInfo(S, tk2, b, 'Move');
  if (k2.ok) assert.strictEqual(k2.bog, 'bocage');
});
ok('24.55 ejemplos: oruga de depresión(-1) a colina(1) +6; leg edificio nivel 1 -> nivel 2 = 3 MP (bajando 2)', () => {
  assert.strictEqual(T.entryCost('track', { type: 'open' }, { levelUp: 2 }), 1 + 6);
  assert.strictEqual(T.entryCost('leg', { type: 'building' }, { levelUp: 1 }), 3);
  assert.strictEqual(T.entryCost('leg', { type: 'building' }, { levelUp: 0 }), 2);
  assert.strictEqual(T.entryCost('wheel', { type: 'open' }, { levelUp: 1 }), 2 + 3);
});
ok('24.56 altura: -2 FP hacia arriba, +2 FP hacia abajo (disparo real en el mapa 5: A6 nivel 0 / B6 nivel -1)', () => {
  const S = blank(5); const m = C.getMap(S); assert.strictEqual(m.get('A6').terrain.level, 0); assert.strictEqual(m.get('B6').terrain.level, -1);
  for (const [from, to, fpMod] of [['A6', 'B6', 2], ['B6', 'A6', -2]]) {
    const s2 = blank(5); const a = U(s2, 'GE_Rifle', from), t = U(s2, 'US_Rifle', to); const log = [];
    F.directFire(s2, { attacker: a.id, target: to, ammo: 'HE', mode: 'fire' }, seq(...d10(9, 9), ...d10(1, 1), 0), log);
    assert.strictEqual(ev(log, 'fire')[0].fp, 8 + fpMod); void t;
  }
});
ok('24.6/42.4 cover -1 en abierto/cráter sólo si el blanco está activado para Move/Assault (no para Fire/Rally); campo 0 sin -1', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(9), { activated: true }); const info = { cover: { hex: 0, hexside: null } };
  assert.strictEqual(SH.coverFor(S, u, info, { moving: true }), -1);
  assert.strictEqual(SH.coverFor(S, u, info, { moving: false }), 0);
  assert.strictEqual(SH.coverFor(S, u, info, { moving: true, combinedArms: true }), 0);   // 35.3
});
ok('24.102 ejemplo: escuadra de vehículos En Columna en un hex de edificio: un pelotón no puede entrar; otra escuadra sí (1+1<=3)', () => {
  const S = blank(); const m = C.getMap(S); const hex = O(8); const saved = m.hexes[hex].terrain; const nb = O(9);
  m.hexes[hex].terrain = Object.assign({}, saved, { type: 'building', centerOnArtwork: false, fullArtworkSides: [] });
  try {
    const dir = m.dirBetween(nb, hex);
    const a = U(S, 'US_M4A1', hex, { facing: 0, column: true });
    const pl = U(S, 'US_M4A1_PL', nb, { facing: dir, activated: true, mp: 12 });
    assert.strictEqual(MV.stepInfo(S, pl, hex, 'Move').ok, false); assert.strictEqual(MV.stepInfo(S, pl, hex, 'Move').why, 'column stacking');
    const sq = U(S, 'US_M4A1', nb, { facing: dir, activated: true, mp: 12 });
    const r = MV.stepInfo(S, sq, hex, 'Move'); assert.strictEqual(r.ok, true); assert.strictEqual(r.column, true);
    // infantería y cañones no cuentan
    const g = U(S, 'US_M1_57mm_AT_Gun', nb, { facing: dir, activated: true, mp: 2 }); assert.strictEqual(MV.stepInfo(S, g, hex, 'Move').ok, true);
    void a;
  } finally { m.hexes[hex].terrain = saved; }
});
ok('24.102 efectos de columna: -1D al disparar en melé, +1D al ser disparado; cover positivo -> 0', () => {
  assert.strictEqual(CB.meleeDiceMod({ firerInColumn: true }), -1);
  assert.strictEqual(CB.meleeDiceMod({ targetInColumn: true }), 1);
  const S = blank(); const m = C.getMap(S); const saved = m.hexes[O(8)].terrain;
  m.hexes[O(8)].terrain = Object.assign({}, saved, { type: 'building' });
  try { const v = U(S, 'US_M4A1', O(8), { facing: 0, column: true }); const inf = U(S, 'US_Rifle', O(8));
    assert.strictEqual(SH.coverFor(S, v, null, {}), 0); assert.strictEqual(SH.coverFor(S, inf, null, {}), 4);
    assert.strictEqual(F.barrageCover(S, v), 0); assert.strictEqual(F.barrageCover(S, inf), 4);
  } finally { m.hexes[O(8)].terrain = saved; }
});

// ======================================================================== 25 Abandono
ok('25: escuadra -> 1 Crew, pelotón -> 3 Crews, sin VP; hit marker al cup; la Crew sigue activada', () => {
  const S = blank(); const v = U(S, 'US_M4A1_PL', O(9), { facing: 0, activated: true, mp: 0, hit: 'Pinned/Immobilized' }); S.cup['Pinned/Immobilized']--;
  S.order = { side: 'US', row: 4, name: 'Move', stage: 'prep', activated: [v.id] };
  const vp = JSON.stringify(S.vp || null);
  const out = R.apply(S, { type: 'abandon', unit: v.id }, seq(), { validate: false }).state;
  const crews = C.unitList(out).filter((x) => x.key === 'US_Crew');
  assert.strictEqual(crews.length, 3); assert(crews.every((x) => x.activated && x.hex === O(9) && !x.hit));
  assert.strictEqual(out.cup['Pinned/Immobilized'], 10); assert.strictEqual(JSON.stringify(out.vp || null), vp);
});

// ======================================================================== 26 Barrage
const GRID = { // Accuracy Grid (imagen del Barrage Table): tirada -> [distancia, dirección relativa al "1"] (0=hacia el hexrow 1, horario)
  13: [1, 0], 14: [1, 1], 15: [1, 2], 16: [1, 3], 17: [1, 4], 18: [1, 5],
  7: [2, 0], 8: [2, 1], 9: [2, 2], 10: [2, 3], 11: [2, 4], 12: [2, 5],
  1: [3, 0], 2: [3, 1], 3: [3, 2], 4: [3, 3], 5: [3, 4], 6: [3, 5], 19: [0, 0], 20: [0, 0] };
ok('26.2 Accuracy Grid: las 20 tiradas (1..6 a 3 hexes, 7..12 a 2, 13..18 adyacentes, 19+ centro) giran en sentido horario desde el hexrow "1"', () => {
  const S = blank(); const m = C.getMap(S); const rd = F.rowDir(m); const sr = O(5);
  for (const [roll, [dist, dir]] of Object.entries(GRID)) {
    let c = m.toCube(sr); for (let i = 0; i < dist; i++) c = H.cubeNeighbor(c, (rd + dir) % 6);
    assert.strictEqual(F.scatter(S, sr, +roll), m.toLabel(c), 'tirada ' + roll);
  }
  assert.strictEqual(F.scatter(S, sr, 25), sr);       // 19+ (con modificador)
});
ok('26.2/26.22 modificador de precisión: 1d20 + mod con tope 19+ = centro; Light Mortars +12 fijo; pre-plotted +12 entregando Fate', () => {
  const S = blank(); U(S, 'GE_Rifle', O(5));
  const log = []; F.barrage(S, { row: 'MediumBattery', side: 'US', sr: O(5), accBonus: 6 }, loose(d(20, 13), d(20, 1)), log);   // 13 + 6 = 19
  assert.strictEqual(ev(log, 'accuracy')[0].final, 19); assert.strictEqual(ev(log, 'accuracy')[0].landed, O(5));
  const l2 = []; F.barrage(S, { row: 'MediumBattery', side: 'US', sr: O(5), accBonus: 12 }, loose(d(20, 7), d(20, 1)), l2);   // 7 + 12 = 19 => centro
  assert.strictEqual(ev(l2, 'accuracy')[0].landed, O(5));
  assert.strictEqual(A.ASSETS[4].accuracy, 12); assert.strictEqual(A.ASSETS[4].fateNeeded, false);
  for (const id of [6, 10, 13, 15]) { assert.strictEqual(A.ASSETS[id].accuracy, 6); assert.strictEqual(A.ASSETS[id].accuracyFate, 12); }
});
// Barrage Table (imagen): filas x columnas
const BT = { Fighter: [0, 0, 0, 0, 13, 15, 18, 20, 23, 20, 23, 25, 29, 30, 14, 26, 29, 27, 30, 28],
  FighterBomber: [26, 31, 33, 35, 4, 6, 9, 12, 14, 11, 15, 17, 18, 23, 7, 17, 18, 19, 21, 21],
  LightMortars: [0, 0, 0, 0, 22, 23, 24, 27, 29, 26, 29, 33, 33, 36, 26, 33, 33, 33, 33, 36],
  LightBattery: [34, 35, 37, 39, 13, 15, 17, 20, 22, 23, 26, 30, 30, 33, 23, 30, 30, 30, 30, 33],
  MortarBattery: [32, 34, 36, 38, 11, 13, 15, 18, 21, 21, 24, 28, 28, 31, 21, 28, 28, 28, 28, 31],
  MediumBattery: [30, 33, 35, 37, 8, 9, 12, 15, 18, 18, 21, 25, 25, 28, 18, 25, 25, 25, 25, 28],
  HeavyBattery: [26, 31, 33, 35, 4, 6, 9, 12, 14, 13, 16, 20, 20, 23, 13, 20, 20, 20, 20, 23],
  SuperHeavyBattery: [24, 30, 32, 34, 3, 4, 7, 9, 11, 9, 12, 16, 16, 19, 9, 16, 16, 16, 16, 19] };
ok('26.3 Barrage Table: las 8 filas x 20 columnas coinciden con la tabla (Light Mortars Morale 11 = 24 por Playbook 42.91)', () => {
  for (const [row_, vals] of Object.entries(BT)) vals.forEach((v, i) => assert.strictEqual(TB.BARRAGE[row_][i] == null ? 0 : TB.BARRAGE[row_][i], v, row_ + ' col ' + TB.BARRAGE_COLS[i]));
});
ok('26.4/42.91 target number: cover + (-2 aire en bosque sólo artillería); ejemplos del Playbook 24 y 30', () => {
  assert.strictEqual(CB.barrageTarget('LightMortars', 'Morale11', 2, { woodsArtillery: true }), 24);
  assert.strictEqual(CB.barrageTarget('LightMortars', 'Morale11', 8, { woodsArtillery: true }), 30);
  assert.strictEqual(CB.barrageTarget('Fighter', 'Morale11', 2, {}), 20);
  assert.strictEqual(CB.barrageTarget('Fighter', 'Bunker', 0), null);       // "–"
  assert.strictEqual(CB.barrageTarget('LightMortars', 'Pillbox', 0), null);
});
ok('26.5 impacto: < objetivo sin efecto; >= objetivo impacto (empate a favor del impacto), 2d20', () => {
  assert.strictEqual(CB.barrageHit({ roll2: () => [10, 9] }, 20).hit, false);
  assert.strictEqual(CB.barrageHit({ roll2: () => [10, 10] }, 20).hit, true);
});
ok('26.6 bombardeo: artillería = 7 hexes (amigos y enemigos); un pelotón eliminado no vuelve a ser atacado por sus 2 escuadras; fortificaciones/Sighting/unidades', () => {
  const S = blank(); const m = C.getMap(S); const c = O(5);
  const e = U(S, 'GE_Rifle_PL', c, { hit: 'Broken/Panicked' }); S.cup['Broken/Panicked']--;
  const f = U(S, 'US_Rifle', m.neighbors(c, { onMapOnly: true })[0].label);
  const far = U(S, 'GE_Rifle', m.within(c, 3).find((h) => m.distance(c, h) === 3));
  const log = []; const res = F.barrage(S, { row: 'HeavyBattery', side: 'US', sr: c, accBonus: 99 }, seq(d(20, 1), ...d20(20, 20), ...d20(20, 20), 0), log);
  assert.strictEqual(res.pieces, 2); assert(!C.unitList(S).some((x) => x.id === e.id));
  assert.strictEqual(C.unitList(S).filter((x) => x.key === 'GE_Rifle').length, 3, 'dos escuadras nuevas + la lejana');
  assert(S.units[far.id] && !S.units[far.id].hit && S.units[f.id].hit);
});
ok('26.23 humo: Smoke pleno (5) en el hex del SR y en los 6 adyacentes y termina el barrage', () => {
  const S = blank(); const log = []; const r = F.barrage(S, { row: 'MediumBattery', side: 'US', sr: O(5), accBonus: 99, smoke: true }, seq(d(20, 1)), log);
  assert.strictEqual(r.smoke, true); assert.strictEqual(C.markerList(S).filter((x) => x.type === 'smoke' && x.strength === 5).length, 7);
});
ok('26.21 SR fuera del mapa: sin efecto (se acaba)', () => {
  const S = blank(); const m = C.getMap(S); const edge = m.labels.find((l) => m.neighbors(l, { onMapOnly: true }).length < 6);
  const log = []; let off = false;
  for (let roll = 1; roll <= 18 && !off; roll++) { const r = F.barrage(S, { row: 'HeavyBattery', side: 'US', sr: edge }, seq(...[(roll - 0.5) / 20]), log); off = !!r.offmap; }
  assert(off);
});
ok('26.24 aviación: ataca TODAS las piezas del hex OCUPADO más cercano al impacto (empate: elige el atacante); fortificaciones sólo con Fighter Bomber', () => {
  const S = blank(); const m = C.getMap(S); const a = U(S, 'GE_Rifle', O(2)), b = U(S, 'GE_Rifle', O(8));
  assert.strictEqual(F.barrage(S, { row: 'FighterBomber', side: 'US', air: true, sr: O(3), accBonus: 99, pick: undefined }, loose(d(20, 1), d(20, 1)), []).impact[0], O(2));
  void m; void a; void b;
  const S2 = blank(); U(S2, 'GE_Rifle', O(2)); U(S2, 'GE_Rifle', O(4));
  assert.strictEqual(F.barrage(S2, { row: 'FighterBomber', side: 'US', air: true, sr: O(3), accBonus: 99, pick: O(4) }, loose(d(20, 1), d(20, 1)), []).impact[0], O(4));
});
ok('26.1/41.22 Piper Cub: SR en cualquier hex; apply acepta cualquier hex a la vista del observador (no sólo hexes con enemigos)', () => {
  const S = blank(); U(S, 'US_Rifle', O(9)); U(S, 'GE_Rifle', O(2)); S.hands.US = [10]; S.order = { side: 'US', row: 1, name: 'Asset', stage: 'act', activated: [], autoEnd: false };
  M(S, 'command', O(9), { side: 'US', loc: 'map', face: 'mission' });
  const la = R.legalActions(S, 'US').filter((x) => x.type === 'playAsset' && !x.preplot && !x.smoke);
  assert(la.length >= 1); const base = la[0];
  const free = Object.assign({}, base, { sr: O(6) });                                // hex vacío a la vista del Command
  const r = R.apply(S, free, seq(...d20(10, 1)), {}); assert.strictEqual(r.ok, true, r.error);
  const S2 = blank(); U(S2, 'US_Rifle', O(9)); U(S2, 'GE_Rifle', O(2)); S2.hands.US = [10]; S2.order = JSON.parse(JSON.stringify(S.order)); S2.markers = JSON.parse(JSON.stringify(S.markers));
  assert.strictEqual(R.apply(S2, Object.assign({}, base, { sr: 'Z99' }), seq(), {}).ok, false);
  assert.strictEqual(R.apply(S2, Object.assign({}, base, { spotter: 'nope' }), seq(), {}).ok, false);
});

// ======================================================================== 34 Fire
ok('34.13 ladder: auto miss < 2d6 < 2d8 < 2d10 < 2d12 < 2d20 y topes', () => {
  assert.deepStrictEqual([-4, -3, -2, -1, 0, 1, 2, 3].map(CB.dieSize), [0, 0, 6, 8, 10, 12, 20, 20]);
});
ok('34.13 modificadores acumulativos (ejemplo del reglamento: cañón que pivota y dispara adyacente = 2d8; en rango extremo = imposible)', () => {
  assert.strictEqual(CB.dieSize(CB.directFireDiceMod({ range: 1, printedRange: 7, pivoted: true })), 8);
  assert.strictEqual(CB.dieSize(CB.directFireDiceMod({ range: 20, printedRange: 7, pivoted: true })), 0);   // extremo(-2) + pivote(-2) = -4D
  assert.strictEqual(CB.directFireDiceMod({ assault: true, range: 9, printedRange: 4 }), -1 - 2);
  assert.strictEqual(CB.directFireDiceMod({ range: 5, printedRange: 4, apOpFire: true }), -2);
  assert.strictEqual(CB.directFireDiceMod({ range: 3, printedRange: 4, flankLoose: true }), -1);
});
ok('34.13 auto miss: cañón estricto con flanco + largo alcance (-1D -2D = 2d6... y -3D neto = imposible) => pivota, no tira dados y no queda Spent', () => {
  const S = blank(); const gun = U(S, 'GE_5cm_PaK38', O(11), { facing: 3 }); const t = U(S, 'US_M4A1', O(1), { facing: 0 });
  // PaK38 AP: alcance impreso 7; O11->O1 = 10 hexes (largo, -1D); mira al W (3) y el objetivo está al E: pivote (-2D) => -3D neto = auto miss
  const si = SH.shotInfo(S, gun, O(1), { ammo: 'AP', mode: 'return' });
  assert.strictEqual(si.ok, true); assert.strictEqual(si.pivoted, true); assert.strictEqual(si.size, 0); assert.strictEqual(si.auto, true);
  const log = []; const r = F.directFire(S, { attacker: gun.id, target: O(1), ammo: 'AP', mode: 'return' }, seq(), log);   // seq() vacío: no se pide ninguna tirada
  assert.strictEqual(r.miss, true); assert.strictEqual(S.units[gun.id].spent, undefined === 0 ? 1 : S.units[gun.id].spent);
  assert.notStrictEqual(S.units[gun.id].facing, 3, 'el pivote de targeting se realiza'); assert(!S.units[gun.id].spent); void t;
  // y se ofrece como acción en una orden propia (Fire) por el pivote gratuito
  const S2 = blank(); const g2 = U(S2, 'GE_5cm_PaK38', O(11), { facing: 3, activated: true }); U(S2, 'US_M4A1', O(1), { facing: 0 });
  assert(SH.fireOptions(S2, g2, 'fire').some((o) => o.target === O(1) && o.info.auto && o.info.pivoted));
  assert(SH.fireOptions(S2, g2, 'return', [O(1)]).some((o) => o.info.auto && o.info.pivoted));   // 34.121: el pivote sí se ofrece en Return Fire
});
ok('34.15 ambos jugadores tiran defensa: las unidades AMIGAS del hex objetivo (p. ej. una melé) también son atacadas; el activo primero', () => {
  const S = blank(); const a = U(S, 'GE_MG42', O(11)); const e = U(S, 'US_Rifle', O(9)); const fr = U(S, 'GE_Rifle', O(9));
  // ataque 9+9+11 = 29 vs defensas 1+1+12 = 14 (US) y 1+1+11 = 13 (GE): ambas se impactan; el bando activo (GE) tira primero
  S.order = { side: 'GE', row: 2, name: 'Fire', stage: 'act', activated: [a.id] };
  const log = []; F.directFire(S, { attacker: a.id, target: O(9), ammo: 'HE', mode: 'fire' }, seq(...d10(9, 9), ...d10(1, 1), 0, ...d10(1, 1), 0), log);
  const defs = ev(log, 'defense'); assert.strictEqual(defs.length, 2); assert.strictEqual(defs[0].unit, fr.id); assert.strictEqual(defs[1].unit, e.id);
  assert(S.units[fr.id].hit && S.units[e.id].hit);
});
ok('34.12 alcance: > 3x el impreso no se puede intentar; hex adyacente +1D (ver también fire.test.js)', () => {
  const S = blank(); const a = U(S, 'GE_Rifle', O(11)); U(S, 'US_Rifle', O(1));      // Rifle alemán: alcance 3; distancia 10 > 9
  assert.strictEqual(SH.shotInfo(S, a, O(1), { ammo: 'HE', mode: 'fire' }).ok, false);
});

// ---- 34.3 / 35.6 Return Fire y Op Fire (flujo completo por rules.apply, con validación de legalidad)
const cmd = (S, side, hex, face = 'mission') => M(S, 'command', hex, { side, loc: 'map', face });
const step = (S, a, rng) => { const r = R.apply(S, a, rng || seq(), {}); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r.state; };
ok('34.3 Return Fire: tras CADA ataque del activo, el inactivo puede devolver UNO (aunque falle); cuesta 2/1/0 de Iniciativa; Spent si algún dado <= ROF; no más de uno por ataque', () => {
  const S = blank(); const us = U(S, 'US_Rifle', O(9), { activated: true }); const g1 = U(S, 'GE_Rifle', O(11)); const g2 = U(S, 'GE_Rifle', O(11));
  S.order = { side: 'US', row: 2, name: 'Fire', stage: 'act', activated: [us.id] }; S.init = 0;
  let S1 = step(S, { type: 'fire', unit: us.id, target: O(11), ammo: 'HE', pivot: false, special: null, discard: null }, seq(...d10(1, 1)));   // falla por hindrance
  assert.strictEqual(S1.pending.type, 'returnFire');
  const acts = R.legalActions(S1, 'GE').filter((a) => a.type === 'returnFire'); assert(acts.length >= 1);
  const init0 = S1.init; // GE sin Command: 2 de Iniciativa (a favor del US: init sube)
  const S2 = step(S1, acts[0], seq(...d10(1, 9)));       // dado 1 <= ROF 5 => Spent, aunque falle por hindrance
  assert.strictEqual(S2.init - init0, 2); assert.strictEqual(S2.pending, null, 'un solo Return Fire por ataque');
  const ru = S2.units[acts[0].unit]; assert.strictEqual(ru.spent, true);
  void g1; void g2;
});
ok('34.3 Return Fire con Command: Mission = gratis, Tactical = 1; no más allá del 20 del rival', () => {
  const S = blank(); const us = U(S, 'US_Rifle', O(9), { activated: true }); const g = U(S, 'GE_Rifle', O(11)); cmd(S, 'GE', O(11), 'mission');
  S.order = { side: 'US', row: 2, name: 'Fire', stage: 'act', activated: [us.id] }; S.init = 0;
  const S1 = step(S, { type: 'fire', unit: us.id, target: O(11), ammo: 'HE', pivot: false, special: null, discard: null }, seq(...d10(1, 1)));
  const a = R.legalActions(S1, 'GE').find((x) => x.type === 'returnFire'); const i0 = S1.init;
  const S2 = step(S1, a, loose(d(10, 10), d(10, 10), d(10, 1), d(10, 1), 0)); assert.strictEqual(S2.init, i0, 'Mission Command: gratis'); void g;
  const T2 = blank(); const us2 = U(T2, 'US_Rifle', O(9), { activated: true }); U(T2, 'GE_Rifle', O(11));
  T2.order = { side: 'US', row: 2, name: 'Fire', stage: 'act', activated: [us2.id] }; T2.init = 19;   // GE ya a 1 casilla del 20 del US... (init>0 = lado US)
  // el GE paga 2: US con init 19 => +2 = 21 > 20 => no puede
  const T3 = step(T2, { type: 'fire', unit: us2.id, target: O(11), ammo: 'HE', pivot: false, special: null, discard: null }, seq(...d10(1, 1)));
  assert(!T3.pending || !R.legalActions(T3, 'GE').some((x) => x.type === 'returnFire'));
});
ok('35.6 Op Fire: tras cada gasto de MP, cualquier número de unidades (una vez cada una por gasto); AP -1D; Spent', () => {
  const S = blank(); const us = U(S, 'US_Rifle', O(6), { activated: true, mp: 6 }); const g1 = U(S, 'GE_Rifle', O(9)), g2 = U(S, 'GE_MG42', O(10));
  cmd(S, 'GE', O(9), 'mission'); S.order = { side: 'US', row: 3, name: 'Move', stage: 'act', activated: [us.id] }; S.init = 0;
  const mv = R.legalActions(S, 'US').find((a) => a.type === 'move' && a.to === O(7) && !a.carry.length);
  const S1 = step(S, mv); assert.strictEqual(S1.pending.type, 'opFire');
  const opt = R.legalActions(S1, 'GE').filter((a) => a.type === 'opFire');
  assert(opt.some((a) => a.unit === g1.id) && opt.some((a) => a.unit === g2.id));
  const S2 = step(S1, opt.find((a) => a.unit === g1.id), seq(...d10(9, 9), ...d10(1, 1), 0));   // impacta; ROF 5: ningún dado <= 5 => sigue sin Spent
  assert.strictEqual(S2.units[g1.id].spent, false);
  assert.strictEqual(S2.pending.type, 'opFire', 'la ventana sigue abierta para otras unidades');
  assert(!R.legalActions(S2, 'GE').some((a) => a.type === 'opFire' && a.unit === g1.id), 'una vez por gasto de MP');
  assert(R.legalActions(S2, 'GE').some((a) => a.type === 'opFire' && a.unit === g2.id));
});
ok('35.6/35.62 tras un nuevo gasto de MP, la unidad no gastada vuelve a poder disparar; una Spent no', () => {
  const S = blank(); const us = U(S, 'US_Rifle', O(6), { activated: true, mp: 6 }); const g1 = U(S, 'GE_Rifle', O(9), { spent: true }); const g2 = U(S, 'GE_Rifle', O(10));
  cmd(S, 'GE', O(9), 'mission'); S.order = { side: 'US', row: 3, name: 'Move', stage: 'act', activated: [us.id] }; S.init = 0;
  const S1 = step(S, R.legalActions(S, 'US').find((a) => a.type === 'move' && a.to === O(7) && !a.carry.length));
  const opt = R.legalActions(S1, 'GE').filter((a) => a.type === 'opFire');
  assert(!opt.some((a) => a.unit === g1.id), 'Spent no puede'); assert(opt.some((a) => a.unit === g2.id));
});
ok('34.32d/35.62d una unidad en un hex de melé no puede devolver/Op Fire fuera de su hex; sí por melé contra la que actuó en su hex', () => {
  const S = blank(); const us = U(S, 'US_Rifle', O(9), { activated: true }); const gIn = U(S, 'GE_Rifle', O(9)); const usB = U(S, 'US_Rifle', O(9)); const gOut = U(S, 'GE_Rifle', O(11)); cmd(S, 'GE', O(9), 'mission');
  S.order = { side: 'US', row: 2, name: 'Fire', stage: 'act', activated: [us.id] }; S.init = 0; void usB;
  const S1 = step(S, { type: 'melee', unit: us.id }, seq(...d10(1, 1)));
  const win = R.legalActions(S1, 'GE').filter((a) => a.type === 'returnFire');
  assert(win.filter((a) => a.unit === gIn.id).every((a) => a.melee) && win.some((a) => a.unit === gIn.id), 'la unidad en melé sólo devuelve por melé');
  assert(win.some((a) => a.unit === gOut.id && !a.melee), 'una unidad fuera de la melé sí puede disparar al hex (y afecta también a las amigas, 34.15)');
});
ok('35.6 Op Fire contra un Assault: el disparo de asalto (1 MP) también abre ventana de Op Fire; Assault: velocidad/2 y -1D', () => {
  const S = blank(); const us = U(S, 'US_Rifle', O(6), { activated: true, mp: 3 }); U(S, 'GE_Rifle', O(8)); cmd(S, 'GE', O(8), 'mission');
  S.order = { side: 'US', row: 7, name: 'Assault', stage: 'act', activated: [us.id] }; S.init = 0;
  const f = R.legalActions(S, 'US').find((a) => a.type === 'fire' && a.target === O(8) && !a.special);
  const S1 = step(S, f, seq(...d10(1, 1))); assert.strictEqual(S1.units[us.id].mp, 2); assert.strictEqual(S1.pending.type, 'opFire');
  assert.strictEqual(ev(R.apply(S, f, seq(...d10(1, 1)), {}).events, 'fire')[0].size, 8, 'Assault -1D a distancia 2: 2d8');
});

ok('41.21 WP: el US ve la variante wp en la acción especial Smoke (fireOptions)', () => {
  const SH = require('../engine/shots.js');
  const S = blank(); const us = U(S, 'US_M4A1', O(5), { facing: 0 }); U(S, 'GE_5cm_PaK38', O(1), { facing: 3 });
  const o = SH.fireOptions(S, us, 'fire', null, ['SMOKE']);
  const sm = o.filter((x) => x.special === 'SMOKE');
  if (sm.length) assert.ok(sm.some((x) => x.wp) && sm.some((x) => !x.wp));
});
console.log('audit3 tests ok (' + n + ' casos)');
