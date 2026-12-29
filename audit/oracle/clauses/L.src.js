'use strict';
// Bloque L: cierre de límites. Una cláusula por entrada de limits.json (generada por clauses/L.limits.js). `node audit/oracle/clauses/L.src.js` valida y regenera L.md.
// Validación: toda entrada tiene estado (convertida|irreductible), tipo_cierre, cierre_L; las convertidas citan IDs `L.*` que existen en checks/L.js o directed/L.js; las irreductibles tienen método alterno.
const fs = require('fs'), path = require('path');
const L = JSON.parse(fs.readFileSync(path.join(__dirname, '../limits.json'), 'utf8'));
const src = fs.readFileSync(path.join(__dirname, '../checks/L.js'), 'utf8') + fs.readFileSync(path.join(__dirname, '../directed/L.js'), 'utf8');
const bad = [];
for (const e of L) {
  if (!['convertida', 'irreductible'].includes(e.estado)) bad.push(e.id + ': sin estado');
  if (!e.tipo_cierre || !e.cierre_L) bad.push(e.id + ': sin tipo_cierre/cierre_L');
  if (e.estado === 'irreductible' && !e.metodo_alterno) bad.push(e.id + ': irreductible sin método alterno');
  if (e.estado === 'convertida') for (const c of e.check_L || []) { if (c.startsWith('L.') && !src.includes(c.replace(/^L\./, '')) && !src.includes(c)) bad.push(e.id + ': check inexistente ' + c); }
}
const by = {}; for (const e of L) (by[e.estado + ' / ' + e.tipo_cierre] = by[e.estado + ' / ' + e.tipo_cierre] || []).push(e);
let md = '# Bloque L — cierre de límites\n\nGenerado por `clauses/L.src.js` desde `limits.json` (' + L.length + ' entradas).\n\n';
for (const k of Object.keys(by).sort()) { md += `## ${k} (${by[k].length})\n\n`; for (const e of by[k]) md += `- **${e.id}** (${e.bloque}): ${e.regla}\n  - cierre: ${e.cierre_L}\n` + (e.check_L && e.check_L.length ? `  - checks: ${e.check_L.join(', ')}\n` : '') + (e.metodo_alterno ? `  - método alterno: ${e.metodo_alterno}\n` : ''); md += '\n'; }
fs.writeFileSync(path.join(__dirname, 'L.md'), md);
console.log(L.length + ' cláusulas; ' + (bad.length ? 'ERRORES:\n' + bad.join('\n') : 'validación OK'));
process.exit(bad.length ? 1 : 0);
