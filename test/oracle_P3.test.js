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
console.log('oracle_P3.test: OK');
