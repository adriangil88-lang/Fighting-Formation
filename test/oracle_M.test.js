'use strict';
// Oráculo M (consolidación global): consistencia ligera limits.json ↔ checks ↔ cláusulas ↔ PENDIENTES/RULES_DOUBTS (audit/oracle/lib/m_audit.js),
// el resumen de mutantes (run_all.js --list) y la detección de inconsistencias (pruebas negativas sobre copias en memoria). No ejecuta partidas ni mutantes.
const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const O = path.join(__dirname, '../audit/oracle');
const A = require(path.join(O, 'lib/m_audit.js'));
const L0 = require(path.join(O, 'limits.json'));
// 1) estado real: ninguna inconsistencia
const r = A.audit(); assert.deepStrictEqual(r.errors, [], r.errors.join('\n'));
assert(r.info.limits >= 141 && r.info.irreductibles + r.info.convertidas === r.info.limits);
assert.strictEqual(r.info.pendientesAbiertos, r.info.mapa, 'cada línea abierta de PENDIENTES/RULES_DOUBTS tiene una entrada del mapa');
// 2) negativas: el auditor DETECTA cada tipo de inconsistencia
const clone = (x) => JSON.parse(JSON.stringify(x));
{ const L = clone(L0); L.find((e) => e.id === '34.1-f').id = '34.1-f-fantasma'; const e = A.audit({ limits: L }).errors.join('\n'); assert(/L2 34\.1-f-fantasma/.test(e) && /L4 34\.1-f-WEAK/.test(e), 'WEAK emitido sin entrada / entrada sin WEAK: ' + e.slice(0, 300)); }
{ const L = clone(L0); L.splice(L.findIndex((e) => e.id === 'sc12-place'), 1); const e = A.audit({ limits: L }).errors.join('\n'); assert(/L4 sc12-place-WEAK/.test(e) && /L5 S4:sc12-place/.test(e)); }
{ const L = clone(L0); delete L.find((e) => e.id === '9.1-g').metodo_alterno; delete L.find((e) => e.id === '9.1-g').motivo; const e = A.audit({ limits: L }).errors.join('\n'); assert(/L1 9\.1-g: falta motivo/.test(e) && /L2 9\.1-g: irreductible sin metodo_alterno/.test(e)); }
{ const L = clone(L0); L.find((e) => e.id === '60.23-cup-empty').check_weak = ['NO-EXISTE-ESTE-CHECK']; const e = A.audit({ limits: L }).errors.join('\n'); assert(/L2 60\.23-cup-empty: check_weak inexistente/.test(e)); }
{ const L = clone(L0); L.find((e) => e.id === '43.21-c').check_L = ['L.NO-EXISTE']; const e = A.audit({ limits: L }).errors.join('\n'); assert(/L3 43\.21-c: check_L inexistente/.test(e)); }
{ const M = clone(require(path.join(O, 'pendientes_map.json'))); M.pop(); const e = A.audit({ map: M }).errors.join('\n'); assert(/L6 .*sin mapear/.test(e)); }
{ const M = clone(require(path.join(O, 'pendientes_map.json'))); M[0].limits = ['no-existe']; const e = A.audit({ map: M }).errors.join('\n'); assert(/L6 mapa:.*no existe/.test(e)); }
{ const M = clone(require(path.join(O, 'pendientes_map.json'))); M.push({ file: 'PENDIENTES.md', anchor: 'ancla que no existe', resuelto: 'x' }); const e = A.audit({ map: M }).errors.join('\n'); assert(/mapa obsoleto/.test(e)); }
// 3) run_all.js: cuenta todos los bloques y los equivalentes declarados, sin ejecutar mutantes
{ const o = spawnSync('node', [path.join(O, 'mutants/run_all.js'), '--list'], { encoding: 'utf8' }); assert.strictEqual(o.status, 0, o.stderr); assert(/TOTAL\s+\d+/.test(o.stdout)); const fs = require('fs');
  const blocks = fs.readdirSync(path.join(O, 'mutants')).filter((f) => /^run_.+\.js$/.test(f) && f !== 'run_all.js').map((f) => f.slice(4, -3)); for (const b of blocks) assert(new RegExp('^' + b + '\\s+\\d+', 'm').test(o.stdout), 'bloque ' + b + ' en el resumen'); assert(blocks.length >= 17);
  for (const b of blocks) assert(fs.existsSync(path.join(O, 'mutants', b + '.json'))); }
// 4) cada bloque tiene su informe y aparece en BLOCKS/PROGRESO
{ const fs = require('fs'); const B = fs.readFileSync(path.join(O, 'BLOCKS.md'), 'utf8'); assert(/\| M \|/.test(B)); assert(fs.existsSync(path.join(O, 'reports/M.md'))); }
console.log('oracle_M: OK (' + r.info.limits + ' límites, ' + r.info.weakLiterales + ' IDs -WEAK, ' + r.info.pendientesAbiertos + ' pendientes mapeados)');
