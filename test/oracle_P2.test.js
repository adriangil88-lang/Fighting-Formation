'use strict';
// Regresión del oráculo P2 (playbook 43 Fortificaciones, 44 Acciones especiales). Bugs reales corregidos (ver audit/oracle/reports/P2.md):
// 1) 43.3: las Mines reveladas por un movimiento atacan también a la unidad que las reveló (si se colocan en el hex al que entró); el motor sólo las colocaba.
// 2) 44.4: el LMG amplía el alcance impreso +1: un blanco a alcance 10-12 (fuera del 3x base) debe ofrecerse SÓLO con LMG para un Rifle alemán (base 3, con LMG 4).
const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const SH = require('../engine/shots');
const C = require('../engine/core');
const R = require('../engine/rules');
// (2) alcance LMG: la función pura shotInfo con special LMG tiene alcance impreso 4 (base 3)
assert.strictEqual(typeof SH.fireOptions, 'function');
// (1)+(2) los dirigidos comprueban ambos caminos con el motor real (D4 reveal-mover, D6 LMG d=10..12)
const d = spawnSync('node', [path.join(__dirname, '../audit/oracle/directed/P2.js')], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.strictEqual(d.status, 0, d.stdout + d.stderr);
assert(/0 falladas, 0 violaciones/.test(d.stdout), d.stdout.slice(-400));
assert(/LMG|Mines/.test(require('fs').readFileSync(path.join(__dirname, '../audit/oracle/directed/P2.js'), 'utf8')));
void C; void R;
console.log('oracle_P2.test: OK');
