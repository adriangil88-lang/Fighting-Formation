'use strict';
// Regresión del oráculo R5 (rulebook 33 Asset, 34 Fire: fuego directo, melé, Return Fire). Bug real corregido (ver audit/oracle/reports/R5.md):
// una unidad sin FP (US Mack Truck) se ofrecía como Return Fire/Op Fire en melé contra el actor de su hex (reactionOptions no comprobaba que pudiera hacer un ataque de fuego).
const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const d = spawnSync('node', [path.join(__dirname, '../audit/oracle/directed/R5.js')], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.strictEqual(d.status, 0, d.stdout + d.stderr);
assert(/0 falladas, 0 violaciones/.test(d.stdout), d.stdout.slice(-400));
const rules = require('fs').readFileSync(path.join(__dirname, '../engine/rules.js'), 'utf8');
assert(/sin FP \(Mack Truck\)/.test(rules), 'reactionOptions debe ignorar unidades sin FP');
console.log('oracle_R5.test: OK');
