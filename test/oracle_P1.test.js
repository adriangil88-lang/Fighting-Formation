'use strict';
// Regresión del oráculo P1 (playbook 41 Reglas generales, 42 Terreno). Bugs reales corregidos (ver audit/oracle/reports/P1.md):
// 1) 42.31/42.3: la arista "trench" (trinchera conectada) bloqueaba a los vehículos que cruzan a lo largo de una carretera (mapas 7 y 11); la arista sólo afecta a la infantería/cañones.
// 2) 41.21 WP: la opción de colocar el Smoke "2" + ataque HE 11 FP era todo-o-nada en un barrage de humo (7 hexes); debe decidirse en cada colocación (ventana smokePlace por hex).
const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const T = require('../engine/terrain');
// (1) el coste de entrar en un hex commTrench a lo largo de una carretera con arista de trinchera no es infinito para track/wheel
const base = { alongRoad: true, hexsides: ['trench'], levelUp: 0, forts: [] };
const hex = { type: 'commTrench', features: ['road'], centerOnArtwork: false };
assert.strictEqual(T.entryCost('track', hex, base), 0.5);
assert.strictEqual(T.entryCost('wheel', hex, base), 0.25);
assert.strictEqual(T.entryCost('leg', hex, Object.assign({}, base, { connectedTrench: true })), 1);
assert.strictEqual(T.entryCost('track', hex, Object.assign({}, base, { alongRoad: false })), Infinity, 'sin carretera el commTrench sigue siendo impasable para oruga');
const d = spawnSync('node', [path.join(__dirname, '../audit/oracle/directed/P1.js')], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.strictEqual(d.status, 0, d.stdout + d.stderr);
assert(/0 falladas, 0 violaciones/.test(d.stdout), d.stdout.slice(-400));
console.log('oracle_P1.test: OK');
