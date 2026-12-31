'use strict';
// Regresión del oráculo G (ronda G): (1) un grupo que entra En Columna no puede superar el límite de apilamiento 3 (24.102) sumando a todo el grupo;
// (2) el oráculo G pasa limpio en partidas de muestra (directed incluidos).
const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const R = require('../engine/rules'), C = require('../engine/core'), AI = require('../ai/ai'), M = require('../engine/movement');

// (1) sc4 semilla 264 (política del arnés G, easy/medium) paso 560: pelotón + escuadra M4A3 hacia el edificio P4 = carga 4 > 3
{ const sc = 4, seed = 264; let S = R.createState(sc, { seed }); const rng = C.makeRng(seed * 6007 + 31), rA = C.makeRng(seed * 90001 + 11); let n = 0;
  while (n < 560) { const side = R.toAct(S); const lv = side === 'US' ? 'easy' : 'medium'; S = R.apply(S, AI.choose(S, side, lv, rng, {}), rA, { validate: true }).state; n++; }
  const la = R.legalActions(S, R.toAct(S)).filter((a) => a.type === 'move' && a.units.length > 1 && a.to === 'P4');
  for (const a of la) { let load = C.columnLoad(S, a.to); for (const id of a.units) { const u = S.units[id]; const i = M.stepInfo(S, u, a.to, S.order.name); if (i.ok && i.column) load += C.isPlatoon(u) ? 3 : 1; } assert(load <= 3, 'grupo con carga En Columna ' + load + ' en P4'); }
  assert(!la.some((a) => a.units.includes('u58') && a.units.includes('u78')), 'u58+u78 juntos a P4 (carga 4)');
  // y el movimiento individual del pelotón sigue ofrecido
  assert(R.legalActions(S, R.toAct(S)).some((a) => a.type === 'move' && a.units.length === 1 && a.units[0] === 'u58' && a.to === 'P4'), 'el pelotón solo sigue pudiendo entrar'); }

// (1b) escenario 5: "3 VPs per vehicle and 1 VP per infantry" -> un cañón US eliminado NO da VP al alemán (sí en el 4: 2 VP)
{ const V = require('../engine/victory');
  for (const [sc, want] of [[5, 0], [4, 2]]) { const S = R.createState(sc, { seed: 1 }); S.vpOn = true; S.vp = 0; const g = C.spawnUnit(S, 'US_M1_57mm_AT_Gun', 'US', null, {}); V.onEliminated(S, g, []);
    assert.strictEqual(S.vp, want ? -want : 0, `sc${sc}: cañón US eliminado debe dar ${want} VP a GE, vp=${S.vp}`); } }

// (1c) escenario 9: los puntos "al norte del arroyo" cuentan vehículos e infantería; un cañón no es ninguno de los dos (como en las eliminaciones: gun 0)
{ const V = require('../engine/victory'); const Z = require('../engine/zones'); const S = R.createState(9, { seed: 1 }); const north = [...Z.northOfStream(C.getMap(S))][0];
  for (const x of C.unitList(S)) if (x.loc === 'map') delete S.units[x.id];
  C.spawnUnit(S, 'US_M1_57mm_AT_Gun', 'US', north, { facing: 0, loc: 'map' }); S.vp = 0; S.fate = 'GE';
  assert.strictEqual(V.finalOutcome(S).winner, 'GE', 'un cañón US al norte no da VP (net 0 => Fate)');
  C.spawnUnit(S, 'US_Rifle', 'US', north === 'A1' ? 'A2' : north, { loc: 'map' }); }

// (2) oráculo G en una muestra
const h = spawnSync('node', [path.join(__dirname, '../audit/oracle_g/harness_g.js'), '--sc', '4,7,8', '--seeds', '264,211,221', '--lv', 'mix', '--quiet'], { encoding: 'utf8' });
assert.strictEqual(h.status, 0, h.stdout + h.stderr);
assert(!/✗/.test(h.stdout), h.stdout.slice(-600));
console.log('oracle_G.test OK');
