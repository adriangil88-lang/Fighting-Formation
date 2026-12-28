'use strict';
// Regresión del bloque S1 (60.x + escenarios 0-3): dirigidos + campaña corta. Cubre el bug 60.51: setupDeploy no se ofrece en la colocación de refuerzos.
const { spawnSync } = require('child_process'); const path = require('path');
const root = path.resolve(__dirname, '..'); let fails = 0;
const d = spawnSync('node', [path.join(root, 'audit/oracle/directed/S1.js')], { encoding: 'utf8' });
if (d.status !== 0 || !/ 0 falladas, 0 violaciones/.test(d.stdout)) { fails++; console.log('FAIL 1 directed S1\n' + d.stdout.slice(-800)); }
const h = spawnSync('node', [path.join(root, 'audit/oracle/harness.js'), '--checks', 'S1', '--sc', '2', '--seeds', '1,2', '--lv', 'mix'], { encoding: 'utf8', timeout: 600000 });
if (h.status !== 0) { fails++; console.log('FAIL 1 harness S1 sc2 (60.51 setupDeploy en refuerzos)\n' + h.stdout.slice(-800)); }
const r = spawnSync('node', [path.join(root, 'audit/oracle/harness.js'), '--checks', 'R2', '--sc', '8', '--seeds', '4', '--lv', 'mix'], { encoding: 'utf8', timeout: 600000 });
if (r.status !== 0) { fails++; console.log('FAIL 1 R2 smokeDepleted 45.15 antes del paso b)\n' + r.stdout.slice(-600)); }
const c = spawnSync('node', [path.join(root, 'audit/oracle/harness.js'), '--checks', 'P1,P2', '--sc', '8', '--seeds', '10,11', '--lv', 'random'], { encoding: 'utf8', timeout: 600000 });
if (c.status !== 0) { fails++; console.log('FAIL 1 42.42-b entrar y salir del cráter en la misma Advance / fateReroll en P1-P2\n' + c.stdout.slice(-600)); }
console.log(fails ? `S1: ${fails} FAIL` : 'oracle_S1: OK (FAIL 0)');
process.exit(fails ? 1 : 0);
