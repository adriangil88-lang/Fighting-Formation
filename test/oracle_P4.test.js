'use strict';
// Regresión del bloque P4 (Playbook 50 Events): los dirigidos del oráculo y una campaña corta con eventos deben cumplirse.
// Cubre también el registro de eventos del motor que el oráculo observa (smokeMoved, eventMedic, eventChit, steadyOn, fate de eventos).
const { spawnSync } = require('child_process'); const path = require('path');
const root = path.resolve(__dirname, '..'); let fails = 0;
const d = spawnSync('node', [path.join(root, 'audit/oracle/directed/P4.js')], { encoding: 'utf8' });
if (d.status !== 0 || !/ 0 falladas, 0 violaciones/.test(d.stdout)) { fails++; console.log('FAIL 1 directed P4\n' + d.stdout.slice(-800)); }
const h = spawnSync('node', [path.join(root, 'audit/oracle/harness.js'), '--checks', 'P4,R1,R2,R6', '--sc', '1,3', '--seeds', '2', '--lv', 'mix', '--events', 'on'], { encoding: 'utf8', timeout: 600000 });
if (h.status !== 0) { fails++; console.log('FAIL 1 harness P4\n' + h.stdout.slice(-800)); }
const h2 = spawnSync('node', [path.join(root, 'audit/oracle/harness.js'), '--checks', 'P2', '--sc', '4', '--seeds', '7', '--lv', 'mix'], { encoding: 'utf8', timeout: 600000 });
if (h2.status !== 0) { fails++; console.log('FAIL 1 dos Roadblock en un hex doblan el coste una sola vez (43.5-b)\n' + h2.stdout.slice(-600)); }
console.log(fails ? `P4: ${fails} FAIL` : 'oracle_P4: OK (FAIL 0)');
process.exit(fails ? 1 : 0);
