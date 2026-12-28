'use strict';
// Regresión del oráculo S4 (escenarios 12 y 13): (1) escenarios dirigidos del oráculo; (2) datos del mapa 12 (F13 al sur, N16/P15 al norte; Entry Area A con L24, N24, P24);
// (3) `hide` no saca a una unidad de su zona; (4) escenario 12: el US no ocupa los hexes de los Tigers y los tres Tigers se colocan; (5) escenario 12: una unidad
// US oculta cuenta para la victoria; (6) escenario 13: coloca antes el GE y la zona alemana excluye los hexes a distancia <= 2 del borde.
const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const R = require('../engine/rules'), C = require('../engine/core'), AI = require('../ai/ai');
const V = require('../engine/victory');

const d = spawnSync('node', [path.join(__dirname, '../audit/oracle/directed/S4.js')], { encoding: 'utf8' });
assert.strictEqual(d.status, 0, d.stdout + d.stderr);
assert(/0 falladas, 0 violaciones/.test(d.stdout), d.stdout.slice(-400));

const legal = (S, side) => R.legalActions(S, side || R.toAct(S));
// avanza la colocación (IA fácil) hasta que `side` pueda desplegar una unidad que cumpla `uf`
function placeUntil(sc, seed, side, uf) { let S = R.createState(sc, { seed }); const rng = C.makeRng(5); let n = 0;
  const ready = (st) => st.placement && st.placement.side === side && legal(st, side).some((a) => a.type === 'deploy' && (!uf || uf(st.units[a.unit])));
  while (S.placement && !ready(S) && n++ < 900) S = R.apply(S, AI.choose(S, S.split ? S.split.side : S.placement.side, 'easy', rng, {}), C.makeRng(1), { validate: true }).state; return S; }
const hexes = (S, side, uf) => new Set(legal(S, side).filter((a) => a.type === 'deploy' && uf(S.units[a.unit])).map((a) => a.hex));

// (2) mapa 12: reparto Norte/Sur respecto a la carretera Aldenhoven–Jülich medido en la imagen
{ const oN = hexes(placeUntil(12, 1, 'US', (u) => u.force === 1), 'US', (u) => u.force === 1);
  assert(oN.has('N16') && oN.has('P15') && !oN.has('F13'), 'I Bn (norte): N16 y P15 sí, F13 no');
  const oS = hexes(placeUntil(12, 1, 'US', (u) => u.force === 3), 'US', (u) => u.force === 3);
  assert(oS.has('F13') && !oS.has('N16') && !oS.has('P15'), 'III Bn (sur): F13 sí, N16 y P15 no');
  // Entry Area A del escenario 12 (turno 9): también los hexes de borde L24, N24 y P24 (fila par)
  const S = placeUntil(12, 1, 'US', () => true); const S2 = JSON.parse(JSON.stringify(S));
  for (const u of Object.values(S2.units)) if (u.force === 10 && u.loc === 'future') u.loc = 'pending';
  S2.turn = 9; S2.phase = 'placement'; S2.placement = { order: ['GE'], i: 0, side: 'GE', why: 'reinforce' };
  const o = hexes(S2, 'GE', (u) => u.force === 10); for (const h of ['L24', 'N24', 'P24']) assert(o.has(h), 'Entry Area A debe ofrecer ' + h); }

// (3) `hide`: la unidad oculta se queda en la zona de su grupo (III Bn no puede esconderse bajo un Hidden al norte)
{ const S = R.createState(12, { seed: 1 }); const mk = Object.values(S.markers).find((m) => m.side === 'US' && m.type === 'sighting' && m.content === 'hidden'); mk.loc = 'map'; mk.hex = 'N16';
  const hides = legal(S, 'US').filter((a) => a.type === 'hide' && a.marker === mk.id).map((a) => S.units[a.unit]);
  assert(hides.length > 0 && !hides.some((u) => u.force === 3 || u.force === 4), 'ninguna unidad del III Bn (sur) se oculta al norte de la carretera'); }

// (4) escenario 12: tras la colocación inicial los tres Tigers están en O23, O24 y P24 (el US no puede ocuparlos antes)
for (const seed of [1, 2, 3]) { let S = R.createState(12, { seed }); const rng = C.makeRng(5); let n = 0; while (S.phase !== 'play' && n++ < 900) S = R.apply(S, AI.choose(S, R.toAct(S), 'easy', rng, {}), C.makeRng(1), { validate: true }).state;
  assert.deepStrictEqual(Object.values(S.units).filter((u) => u.force === 7).map((u) => u.hex).sort(), ['O23', 'O24', 'P24'], 'Tigers iniciales (semilla ' + seed + ')'); }
{ const S = placeUntil(12, 1, 'US', (u) => u.force === 5 || u.force === 6); const o = hexes(S, 'US', () => true); for (const h of ['O23', 'O24', 'P24']) assert(!o.has(h), 'el US no se ofrece en el hex de salida de los Tigers ' + h); }

// (5) escenario 12: una unidad US fresca y oculta en un edificio con carretera gris cuenta (gana US)
{ const S = R.createState(12, { seed: 1 }); const m = C.getMap(S); const X = require('../engine/extra');
  const h = m.labels.find((l) => m.get(l).terrain.type === 'building' && X.improvedHex12(l)); const u = Object.values(S.units).find((x) => x.side === 'US' && x.force === 1);
  for (const x of Object.values(S.units)) if (x.side === 'US') { x.loc = 'future'; x.hex = null; }
  u.loc = 'map'; u.hex = h; u.hidden = 'mH'; u.hit = null; S.markers.mH = { id: 'mH', type: 'sighting', side: 'US', content: 'hidden', hex: h, loc: 'map', force: 6 };
  const log = []; V.endGame(S, log, 'sudden death'); assert.strictEqual(S.result.winner, 'US', 'la unidad oculta cuenta: ' + JSON.stringify(S.result)); }

// (6) escenario 13: coloca primero el GE y a >= 3 hexes de todo borde
{ let S = R.createState(13, { seed: 1 }); S = R.apply(S, legal(S, 'US').find((a) => a.type === 'chooseAxis' && a.corner === 'A1'), C.makeRng(1), { validate: true }).state;
  const rng = C.makeRng(2); let n = 0; while (S.phase === 'split' && n++ < 5) { const sp = legal(S, S.split.side).filter((a) => a.type === 'splitForce').sort((a, b) => a.reinforce.length - b.reinforce.length)[0]; S = R.apply(S, sp, C.makeRng(1), { validate: true }).state; }
  assert.deepStrictEqual(S.placement.order, ['GE', 'US'], 'orden de colocación del escenario 13'); assert.strictEqual(S.placement.side, 'GE');
  n = 0; while (S.placement && !legal(S, 'GE').some((a) => a.type === 'deploy') && n++ < 400) S = R.apply(S, AI.choose(S, S.placement.side, 'easy', rng, {}), C.makeRng(1), { validate: true }).state;
  assert.strictEqual(S.placement.side, 'GE');
  const m = C.getMap(S); const edge = m.labels.filter((l) => m.neighbors(l).some((q) => !q.label));
  const o = new Set(legal(S, 'GE').filter((a) => a.type === 'deploy').map((a) => a.hex)); assert(o.size > 30, 'oferta GE: ' + o.size);
  for (const hx of o) assert(edge.every((e) => m.distance(hx, e) >= 3), 'GE a distancia <= 2 del borde: ' + hx); }
// (7) 6.52/6.1-a: ningún Hidden queda vacío tras el despliegue (regresión s9 semilla 27, con zonas por grupo + `hide` restringido a la zona)
for (const [sc, seed, lv] of [[9, 27, 'random'], [9, 1, 'easy'], [10, 2, 'easy'], [11, 3, 'easy'], [12, 6, 'easy'], [12, 7, 'easy']]) { let S = R.createState(sc, { seed }); const rng = C.makeRng(seed), ra = C.makeRng(seed + 1); let n = 0;
  while (S.phase !== 'play' && S.phase !== 'over' && n++ < 1500) S = R.apply(S, AI.choose(S, R.toAct(S), lv, rng, {}), ra, { validate: true }).state;
  const empty = Object.values(S.markers).filter((m) => m.type === 'sighting' && m.content === 'hidden' && m.hex && !Object.values(S.units).some((u) => u.hidden === m.id));
  assert.strictEqual(empty.length, 0, `s${sc} semilla ${seed}: Hidden vacíos ${empty.map((m) => m.id)}`); }
{ const h = spawnSync('node', [path.join(__dirname, '../audit/oracle/harness.js'), '--sc', '9', '--seeds', '27', '--lv', 'random', '--checks', 'R1'], { encoding: 'utf8' }); // partida exacta que dejó un Hidden vacío (6.1-a)
  assert(/0 reglas con violaciones/.test(h.stdout), h.stdout.slice(-500)); }
{ const h = spawnSync('node', [path.join(__dirname, '../audit/oracle/harness.js'), '--sc', '8', '--seeds', '19', '--lv', 'mix'], { encoding: 'utf8' }); // Reserves (50) colocaba el Mack Truck en el campo minado (8.F)
  assert(/0 reglas con violaciones/.test(h.stdout), h.stdout.slice(-500)); }
console.log('oracle_S4.test: OK');
