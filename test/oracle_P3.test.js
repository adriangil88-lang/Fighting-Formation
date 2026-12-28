'use strict';
// Regresión del oráculo P3 (playbook 45 Assets). Bugs reales corregidos (ver audit/oracle/reports/P3.md):
// 1) 3.B/45.6-45.7: un Fighter/Fighter Bomber jugado como batería preregistrada no abre además un barrage aéreo (airSecond).
// 2) 10.b/45.2: los +1D de varias cartas de cohete (Bazooka/Panzerfaust/RPzB) son acumulativos (rocketX); el motor sólo admitía una carta.
// Los dirigidos (45.2-f/g y 45.6/45.7) comprueban ambos caminos con el motor real.
const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const R = require('../engine/rules');
const rulesSrc = fs.readFileSync(path.join(__dirname, '../engine/rules.js'), 'utf8');
assert(/air: !!c\.air && a\.mode !== 'preRegistered'/.test(rulesSrc), '3.B: el play preRegistered no debe llevar air');
assert(/rocketCards/.test(rulesSrc) && typeof R.legalActions === 'function');
const d = spawnSync('node', [path.join(__dirname, '../audit/oracle/directed/P3.js')], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.strictEqual(d.status, 0, d.stdout + d.stderr);
assert(/0 falladas, 0 violaciones/.test(d.stdout), d.stdout.slice(-400));
const src = fs.readFileSync(path.join(__dirname, '../audit/oracle/directed/P3.js'), 'utf8');
assert(/rocketX/.test(src) && /preRegistered|airSecond/.test(src));
// Bug real de motor 35.1 (s11 seed10 random, paso 760): una unidad del grupo que ya no puede moverse (Pinned/Immobilized tras Op Fire) ha completado su movimiento y no debe bloquear al resto. El harness R6 de abajo (11/10) lo detecta si se revierte `moveFinished` en engine/rules.js
assert(/moveFinished = \(u\) => u\.mp <= 1e-9 \|\| C\.cannotMove\(u\)/.test(rulesSrc));
// Falsos positivos del oráculo corregidos tras la validación del coordinador (replays deterministas): P1 41.21-c con fateReroll de un WP (s8 seed2 random) y R6 35.6-a tras chooseMeleeTarget en Assault (s2 seed7 random)
for (const [sc, seed, chk] of [[8, 2, 'P1'], [2, 7, 'R6'], [4, 8, 'P3'], [12, 7, 'P3'], [11, 8, 'P1'], [3, 9, 'R2'], [8, 9, 'R6'], [11, 10, 'R6'], [3, 10, 'P3']]) {
  const h = spawnSync('node', [path.join(__dirname, '../audit/oracle/harness.js'), '--checks', chk, '--sc', String(sc), '--seeds', String(seed), '--lv', 'random'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  assert(/0 reglas con violaciones/.test(h.stdout), chk + ' s' + sc + ' seed' + seed + ': ' + h.stdout.slice(-500));
}
console.log('oracle_P3.test: OK');
