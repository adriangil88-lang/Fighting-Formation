'use strict';
// Regresión del oráculo R4 (rulebook 26 barrage, 30 activación, 31 Advance, 32 Assault). Bugs reales corregidos (ver audit/oracle/reports/R4.md):
// (1) Pre-Registered Fire actuaba como barrage aéreo de 1 hex en vez de artillería de 7; (2) el empate aéreo (26.6) lo elegía el motor, ahora ventana airImpact;
// (3) barrageCol usaba el Morale frontal en vez del de flanco (3.25-c).
const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const d = spawnSync('node', [path.join(__dirname, '../audit/oracle/directed/R4.js')], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.strictEqual(d.status, 0, d.stdout + d.stderr);
assert(/0 falladas, 0 violaciones/.test(d.stdout), d.stdout.slice(-400));
const FR = require('../engine/fire');
assert.strictEqual(typeof FR.barrageCol, 'function');
const rules = require('fs').readFileSync(path.join(__dirname, '../engine/rules.js'), 'utf8');
assert(/airImpact/.test(rules), 'ventana airImpact');
const fire = require('fs').readFileSync(path.join(__dirname, '../engine/fire.js'), 'utf8');
assert(/req\.air != null \? !!req\.air : !!asset\.air/.test(fire), 'Pre-Registered: la carta aérea no fuerza air');
assert(/morale\[f\.morale\.length - 1\]/.test(fire), 'barrage usa Morale de flanco');
console.log('oracle_R4.test: OK');
