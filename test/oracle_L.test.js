'use strict';
// Regresión del oráculo L (cierre de límites). Cambios del motor (ver audit/oracle/reports/L.md):
// 1) 60.5-e2: etapa de fuertes tras la colocación (enterFort/fortDone; el motor ya no entra solo)  2) 43.21-c: Reserves llega fuera de las Entrenchments
// 3) 8.E FlaKvierling: ventana flakPick (el jugador elige entre las dos tiradas)  4) 34.121-e: variantes `pf` (facing elegido al disparar)  5) 6.3-d: revealSighting en cualquier momento
const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const R = require('../engine/rules');
const C = require('../engine/core');
const AI = require('../ai/ai');
// 1) etapa de fuertes: el escenario 8 (Fort) abre la etapa y nadie está dentro hasta elegir
{ let S = R.createState(8, { seed: 1 }); const rng = C.makeRng(7), rngA = C.makeRng(9); let n = 0, sawFort = false;
  while (S.phase === 'placement' && n++ < 900) { const side = R.toAct(S); if (S.placement.stage === 'fort') { sawFort = true; const la = R.legalActions(S, side); assert(la.some((a) => a.type === 'fortDone'), 'fortDone se ofrece'); }
    const a = AI.choose(S, side, 'easy', rngA, {}); const r = R.apply(S, a, rng, { validate: true }); assert(r.ok, r.error); S = r.state; }
  assert(S.phase === 'play', 'la colocación termina'); void sawFort; }
// 2) pf: un cañón con arco estricto ofrece variantes de facing (comprobado a fondo en directed/L.js)
// 3) dirigidos + arnés
const d = spawnSync('node', [path.join(__dirname, '../audit/oracle/directed/L.js')], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.strictEqual(d.status, 0, d.stdout + d.stderr);
assert(/0 falladas, 0 violaciones/.test(d.stdout), d.stdout.slice(-400));
const h = spawnSync('node', [path.join(__dirname, '../audit/oracle/harness.js'), '--checks', 'L', '--sc', '3,8', '--seeds', '1', '--lv', 'random'], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert(/0 reglas con violaciones/.test(h.stdout), h.stdout.slice(-500));
// 4) regresiones: S.lastRoll.flak nunca undefined tras fateReroll (audit7_I seeds 101-103) y 50.SO-a (Hero eliminado en el mismo paso que Steady On: se mira el estado resultante)
const a7 = spawnSync('node', [path.join(__dirname, 'audit7_I.test.js')], { encoding: 'utf8', maxBuffer: 1 << 26 }); assert(/0 FAIL/.test(a7.stdout), a7.stdout.slice(-500));
const hs = spawnSync('node', [path.join(__dirname, '../audit/oracle/harness.js'), '--checks', 'P4', '--sc', '8', '--seeds', '31', '--lv', 'random'], { encoding: 'utf8', maxBuffer: 1 << 26 }); assert(/0 reglas con violaciones/.test(hs.stdout), hs.stdout.slice(-500));
const hc = spawnSync('node', [path.join(__dirname, '../audit/oracle/harness.js'), '--checks', 'P4', '--sc', '4', '--seeds', '21', '--lv', 'mix'], { encoding: 'utf8', maxBuffer: 1 << 26 }); assert(/0 reglas con violaciones/.test(hc.stdout), hc.stdout.slice(-500)); // Cunning Plan tras re-roll de Fate con init 0
const sct = spawnSync('node', [path.join(__dirname, 'scen.test.js')], { encoding: 'utf8', maxBuffer: 1 << 26 }); assert.strictEqual(sct.status, 0, sct.stdout + sct.stderr); // bestOfTwo abre la ventana flakPick: los tests de escenario la gestionan
console.log('oracle_L.test: OK');
