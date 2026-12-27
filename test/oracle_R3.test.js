'use strict';
// Regresión del oráculo R3 (rulebook 24 terreno y 25 abandonar + Terrain Chart p. 27).
// El bloque R3 NO encontró fallos reales del motor (ver audit/oracle/reports/R3.md): este test fija como regresión (a) los dirigidos del oráculo
// (ejemplos del texto: 24.55 niveles, 24.102 Columna, 24.513/24.52/24.53 LOS con elevación, 25 abandonar) y (b) la tabla de costes/covers del Chart contra el motor.
const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const d = spawnSync('node', [path.join(__dirname, '../audit/oracle/directed/R3.js')], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.strictEqual(d.status, 0, d.stdout + d.stderr);
assert(/0 falladas, 0 violaciones/.test(d.stdout), d.stdout.slice(-400));
// Tabla del Chart (rulebook p. 27) frente a engine/terrain.js: [leg, track, wheel, cover]
const T = require('../engine/terrain').TYPES;
const chart = { building: [2, 2, 3, 4], commTrench: [2, Infinity, Infinity, 3], woods: [2, 2, 3, 2], rough: [2, 2, 3, 1], field: [1.5, 1, 2.5, 0], open: [1, 1, 2, 0] };
for (const [k, v] of Object.entries(chart)) assert.deepStrictEqual([T[k].leg, T[k].track, T[k].wheel, T[k].cover], v, 'Chart ' + k);
const F = require('../engine/terrain').FEATURES; assert.deepStrictEqual([F.road.leg, F.road.track, F.road.wheel], [1, 0.5, 0.25], 'Chart road');
assert.deepStrictEqual([F.craters.leg, F.craters.track, F.craters.wheel], [1, 2, 3], 'Chart crater');
const E = require('../engine/terrain').ELEVATION; assert.strictEqual(E.upLeg, 1); assert.strictEqual(E.upVehicle, 3); assert.strictEqual(E.firepowerDownhill, 2); assert.strictEqual(E.firepowerUphill, -2);
console.log('oracle_R3.test: OK');
