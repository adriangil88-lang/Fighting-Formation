'use strict';
// Bloque M — cobertura global por cláusula: para cada cláusula de clauses/*.src.js (todos los bloques) indica si tuvo `ok` en alguna campaña
// (arnés por mitades de escenarios + dirigidos) y cuáles NUNCA se evaluaron.
// uso:
//   node audit/oracle/coverage_global.js --dir /tmp/m_cov [--md audit/oracle/reports/M_cobertura.md]   # lee h_*.json (harness --json) y d_*.json (directed/<B>.js --json) de <dir>
//   node audit/oracle/coverage_global.js --dir /tmp/m_cov --run [--seeds 1,2]   # además LANZA las campañas (con nice): harness --sc 0..6 y --sc 7..13, y todos los dirigidos
// Clases (columna 4 de cada cláusula): D S F E = se espera `ok`; R = DINAMICA cubierta por la referencia a otro bloque, K = campaña (se informan aparte); L = LIMITE (se espera `<id>-WEAK` o check alterno de limits.json);
// X = FLAVOR (descartada, no cuenta). Una cláusula sin ok = hueco: se cubre con un dirigido o se pasa a limits.json como -WEAK.
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const A = require('./lib/m_audit.js');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const dir = arg('dir', '/tmp/m_cov'); fs.mkdirSync(dir, { recursive: true });
const ROOT = path.resolve(__dirname, '../..');
if (process.argv.includes('--run')) {
  const seeds = arg('seeds', '1,2'); const nice = (args, out) => spawnSync('nice', ['-n', '19', 'node', ...args], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
  for (const [tag, sc] of [['a', '0,1,2,3,4,5,6'], ['b', '7,8,9,10,11,12,13']]) { const r = nice([path.join(__dirname, 'harness.js'), '--sc', sc, '--seeds', seeds, '--lv', 'mix', '--json', path.join(dir, `h_${tag}.json`)]); fs.writeFileSync(path.join(dir, `h_${tag}.txt`), r.stdout + r.stderr); }
  for (const f of fs.readdirSync(path.join(__dirname, 'directed'))) { const b = f.replace(/\.js$/, ''); const r = nice([path.join(__dirname, 'directed', f), '--json', path.join(dir, `d_${b}.json`)]); fs.writeFileSync(path.join(dir, `d_${b}.txt`), r.stdout + r.stderr); }
}
const ok = new Map(); // id -> {h: n, d: n}
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^(h|d)_.*\.json$/.test(f)) : [];
for (const f of files) {
  let j; try { j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { console.error('JSON ilegible: ' + f); continue; }
  const src = f[0] === 'h' ? 'h' : 'd', ch = j.checked || j;
  for (const [k, v] of Object.entries(ch)) { if (k[0] === '~' || k.startsWith('directed:')) continue; const o = ok.get(k) || { h: 0, d: 0 }; o[src] += typeof v === 'number' ? v : 1; ok.set(k, o); }
}
const C = A.clauseTable(), lim = JSON.parse(fs.readFileSync(path.join(__dirname, 'limits.json'), 'utf8')), limBy = new Map(lim.map((e) => [e.id.replace(/-WEAK$/, ''), e]));
const rows = [], stat = {};
for (const [b, cl] of Object.entries(C)) {
  const s = stat[b] = { n: 0, ok: 0, never: [], ref: [], refOk: 0, weak: 0, weakNever: [], flavor: 0 };
  for (const [id, , , cls] of cl) {
    if (cls === 'X') { s.flavor++; continue; }
    if (cls === 'L') { const e = limBy.get(id.replace(/-WEAK$/, '')); const ids = [id.replace(/-WEAK$/, '') + '-WEAK'].concat(e && e.check_weak || [], e && e.check_L || []).map((x) => x.replace(/^L\./, 'L.')); s.weak++; const hit = ids.some((x) => ok.has(x) || ok.has(x.replace(/^L\./, ''))); if (!hit) s.weakNever.push(id); continue; }
    if (cls === 'R' || cls === 'K') { if (ok.has(id)) s.refOk++; else s.ref.push(id); continue; }
    s.n++; if (ok.has(id)) s.ok++; else s.never.push(id);
  }
}
const T = { n: 0, ok: 0, never: 0, ref: 0, refOk: 0, weak: 0, weakNever: 0, flavor: 0 };
let md = `# Cobertura global por cláusula (bloque M)\n\nCampañas leídas de \`${dir}\`: ${files.length} ficheros (${files.filter((f) => f[0] === 'h').length} de arnés, ${files.filter((f) => f[0] === 'd').length} de dirigidos).\n\n| Bloque | evaluables | con ok | sin ok | referencia (otro bloque) sin ok propio | LIMITE | LIMITE sin ok del -WEAK/alterno |\n|---|---|---|---|---|---|---|\n`;
for (const [b, s] of Object.entries(stat)) { md += `| ${b} | ${s.n} | ${s.ok} | ${s.never.length} | ${s.ref.length} | ${s.weak} | ${s.weakNever.length} |\n`; T.n += s.n; T.ok += s.ok; T.never += s.never.length; T.ref += s.ref.length; T.refOk += s.refOk; T.weak += s.weak; T.weakNever += s.weakNever.length; T.flavor += s.flavor; }
md += `| **TOTAL** | ${T.n} | ${T.ok} | ${T.never} | ${T.ref} | ${T.weak} | ${T.weakNever} |\n\n(FLAVOR descartadas: ${T.flavor}; cláusulas de referencia con ok propio: ${T.refOk}.)\n\n## Cláusulas que NUNCA se evaluaron\n\n`;
for (const [b, s] of Object.entries(stat)) { if (s.never.length) md += `- **${b}** (${s.never.length}): ${s.never.join(' ')}\n`; }
md += `\n## LIMITE sin ok del -WEAK ni de su check alterno\n\n`; for (const [b, s] of Object.entries(stat)) if (s.weakNever.length) md += `- **${b}**: ${s.weakNever.join(' ')}\n`;
md += `\n## Referencias sin ok propio (cubiertas por el check del bloque referido)\n\n`; for (const [b, s] of Object.entries(stat)) if (s.ref.length) md += `- **${b}** (${s.ref.length}): ${s.ref.join(' ')}\n`;
const mdp = arg('md', ''); if (mdp) fs.writeFileSync(mdp, md);
console.log(md.split('\n').slice(0, 30 + 0).join('\n'));
console.log(`\nresumen: ${T.ok}/${T.n} cláusulas evaluables con ok; sin ok: ${T.never}; LIMITE sin ok: ${T.weakNever}`);
process.exit(0);
