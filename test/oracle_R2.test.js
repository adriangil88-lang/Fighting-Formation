'use strict';
// Regresión del oráculo R2 (rulebook 20-23): dirigidos de R2 (incluyen las regresiones de los 2 bugs reales corregidos):
//  (1) 21.12d/e: los Command de la caja Pending no se ofrecen como placeMarker ni se pierden en la colocación de refuerzos (D3);
//  (2) 9.1/21.3: tras el re-roll de Fate en la Sudden Death, el evento gameOver lleva al ganador tras pasar la carta (D2).
const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const d = spawnSync('node', [path.join(__dirname, '../audit/oracle/directed/R2.js')], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.strictEqual(d.status, 0, d.stdout + d.stderr);
assert(/0 falladas, 0 violaciones/.test(d.stdout), d.stdout.slice(-400));
const src = require('fs').readFileSync(path.join(__dirname, '../engine/rules.js'), 'utf8');
assert(/ev\.e === 'gameOver'\) ev\.winner = S\.fate/.test(src), 'fix gameOver/Fate');
assert((src.match(/m\.type !== 'command'/g) || []).length >= 3, 'fix Pending Command');
console.log('oracle_R2.test: OK');
