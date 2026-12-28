'use strict';
// Regresión del bloque S2 (escenarios 4-7): dirigidos + campaña corta. Cubre el bug de datos del mapa 5: las franjas de entrada leídas de la imagen
// (Entry A = A1-A6 + B1..G1 en el borde superior y el derecho; Entry B = H1..Q1; franja gris alemana = H12..R12 + R11..R3), antes A1..H1 / I1..Q1 / J12..R12.
const { spawnSync } = require('child_process'); const path = require('path');
const root = path.resolve(__dirname, '..'); let fails = 0;
const X = require(path.join(root, 'engine/extra.js'));
const E = X.entryAreas(5); const eq = (s, l) => s.size === l.length && l.every((h) => s.has(h));
const A = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1'], B = ['H1', 'I1', 'J1', 'K1', 'L1', 'M1', 'N1', 'O1', 'P1', 'Q1'];
const G = ['H12', 'I12', 'J12', 'K12', 'L12', 'M12', 'N12', 'O12', 'P12', 'Q12', 'R12', 'R11', 'R10', 'R9', 'R8', 'R7', 'R6', 'R5', 'R4', 'R3'];
if (!eq(E.A, A)) { fails++; console.log('FAIL 1 mapa 5 Entry A debe ser A1-A6 + B1..G1: ' + [...E.A]); }
if (!eq(E.B, B)) { fails++; console.log('FAIL 1 mapa 5 Entry B debe ser H1..Q1: ' + [...E.B]); }
if (!eq(E.German, G)) { fails++; console.log('FAIL 1 mapa 5 franja gris debe ser H12..R12 + R11..R3: ' + [...E.German]); }
const d = spawnSync('node', [path.join(root, 'audit/oracle/directed/S2.js')], { encoding: 'utf8' });
if (d.status !== 0 || !/ 0 falladas, 0 violaciones/.test(d.stdout)) { fails++; console.log('FAIL 1 directed S2\n' + d.stdout.slice(-800)); }
const h = spawnSync('node', [path.join(root, 'audit/oracle/harness.js'), '--checks', 'S2', '--sc', '4,5,6,7', '--seeds', '1,2', '--lv', 'mix'], { encoding: 'utf8', timeout: 900000 });
if (h.status !== 0) { fails++; console.log('FAIL 1 harness S2 sc4-7\n' + h.stdout.slice(-800)); }
console.log(fails ? `S2: ${fails} FAIL` : 'oracle_S2: OK (FAIL 0)');
process.exit(fails ? 1 : 0);
