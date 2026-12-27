'use strict';
// Regresión del oráculo R6 (rulebook 35 Move, 36 Rally, 37 Sniper, 38 Support). Bug real corregido (ver audit/oracle/reports/R6.md):
// Combined Arms [35.3]: el motor daba cobertura 0 a TODA la infantería del hex cuando el actor era un vehículo marcado; debe ser por unidad marcada
// (1 escuadra por escuadra blindada; 1 pelotón o 3 escuadras por pelotón blindado).
const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const d = spawnSync('node', [path.join(__dirname, '../audit/oracle/directed/R6.js')], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.strictEqual(d.status, 0, d.stdout + d.stderr);
assert(/0 falladas, 0 violaciones/.test(d.stdout), d.stdout.slice(-400));
const fire = require('fs').readFileSync(path.join(__dirname, '../engine/fire.js'), 'utf8');
assert(!/shot\.combinedArms/.test(fire), 'la cobertura 0 de Combined Arms debe depender sólo de la unidad objetivo marcada');
console.log('oracle_R6.test: OK');
