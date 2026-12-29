'use strict';
// Regresión del oráculo D (datos vs fuentes): (1) dirigidos del oráculo (sin ML; el ML se ejecuta en audit/oracle/directed/D.js);
// (2) US_M5A1_PL dorso 14/14 (la imagen del vmod es copia de la escuadra: 11/11); (3) correcciones de terreno: mapa 9 K3 open, mapa 2 M4/C3/C13/C14 open, mapa 6 P5 woods;
// (4) la clasificación visual revisada de Q1/C5 sigue en open; (5) generador de cláusulas sin huecos.
const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path'), fs = require('fs');
const UN = require('../engine/units.json');
const R = path.join(__dirname, '..');
const d = spawnSync('node', [path.join(R, 'audit/oracle/directed/D.js'), '--no-ml'], { encoding: 'utf8' });
assert.strictEqual(d.status, 0, d.stdout + d.stderr);
assert(/0 falladas, 0 violaciones/.test(d.stdout), d.stdout.slice(-500));

assert.deepStrictEqual(UN.US_M5A1_PL.back.ap, [14, 7]);
assert.deepStrictEqual(UN.US_M5A1_PL.back.he, [14, 4]);
for (const k of Object.keys(UN)) for (const f of ['ap', 'he']) { const a = UN[k].front[f], b = UN[k].back[f]; if (a && b) assert(b[0] >= a[0], `${k}.${f}: dorso ${b[0]} < frente ${a[0]}`); }

const T = (n) => JSON.parse(fs.readFileSync(path.join(R, 'data/terrain/map' + String(n).padStart(2, '0') + '.json'), 'utf8')).hexes;
assert.strictEqual(T(9).K3.type, 'open');
for (const h of ['M4', 'C3', 'C13', 'C14']) assert.strictEqual(T(2)[h].type, 'open', 'mapa 2 ' + h);
assert.strictEqual(T(6).P5.type, 'woods');
assert.strictEqual(T(11).Q1.type, 'open');
assert.strictEqual(T(8).C5.type, 'open');

const g = spawnSync('node', [path.join(R, 'audit/oracle/clauses/D.src.js')], { encoding: 'utf8' });
assert.strictEqual(g.status, 0, g.stdout + g.stderr);
console.log('oracle_D.test.js: OK (unidades, terreno corregido, dirigidos, cláusulas)');
