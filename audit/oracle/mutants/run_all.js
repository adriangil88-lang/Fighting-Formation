'use strict';
// Prueba de mutación GLOBAL (bloque M): ejecuta todos los mutants/run_<B>.js y resume por bloque N mutantes / detectados / equivalentes / no detectados.
// uso:
//   node audit/oracle/mutants/run_all.js --list                 # sólo cuenta (sin ejecutar nada): mutantes por bloque y equivalentes declarados
//   node audit/oracle/mutants/run_all.js --summarize <dir>       # resume resultados ya existentes (<dir>/run_<B>.json)
//   node audit/oracle/mutants/run_all.js [--blocks R1,S4] [--limit N] [--out dir]   # EJECUTA (tarda horas con todos los bloques; usa --blocks/--limit para probar)
// Un mutante `NO DETECTADO` que declara `"equivalente": "motivo"` en su <B>.json cuenta como equivalente (no como fallo). `NO-APLICA` cuenta como fallo (el mutante quedó obsoleto).
// Código de salida: 0 si no hay NO DETECTADO ni NO-APLICA sin justificar, 1 si los hay.
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const dir = __dirname, argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const flag = (k) => argv.includes('--' + k);
const blocks = fs.readdirSync(dir).map((f) => /^run_(.+)\.js$/.exec(f)).filter((x) => x && x[1] !== 'all').map((x) => x[1]).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
const want = arg('blocks', '') ? arg('blocks').split(',') : blocks;
function load(b) { return JSON.parse(fs.readFileSync(path.join(dir, b + '.json'), 'utf8')); }
// extrae el primer array JSON de la salida (algunos run_*.js imprimen después una línea de resumen)
function parseOut(s) {
  const a = s.indexOf('['); if (a < 0) return null;
  for (let e = s.lastIndexOf(']'); e > a; e = s.lastIndexOf(']', e - 1)) { try { return JSON.parse(s.slice(a, e + 1)); } catch (x) { /* siguiente */ } }
  return null;
}
function classify(b, res) {
  const muts = load(b); const out = { block: b, total: muts.length, ran: res.length, detected: 0, detectedOther: 0, equivalent: 0, notDetected: [], stale: [], missing: 0 };
  const seen = new Set();
  for (const r of res) {
    seen.add(r.i); const m = muts[r.i] || {};
    if (r.status === 'DETECTADO') out.detected++;
    else if (/^DETECTADO por otro check/.test(r.status)) { out.detectedOther++; out.detected++; }
    else if (/^NO-APLICA/.test(r.status)) out.stale.push(`#${r.i} ${r.name}`);
    else if (m.equivalente) out.equivalent++;
    else out.notDetected.push(`#${r.i} ${r.name}`);
  }
  out.missing = muts.length - seen.size;
  return out;
}
function table(rows) {
  const T = { total: 0, ran: 0, detected: 0, equivalent: 0, bad: 0, missing: 0 };
  console.log('bloque  mutantes  ejecutados  detectados(otro)  equivalentes  no-detectados  obsoletos  sin-ejecutar');
  for (const r of rows) {
    const bad = r.notDetected.length + r.stale.length;
    console.log(`${r.block.padEnd(7)} ${String(r.total).padStart(8)} ${String(r.ran).padStart(11)} ${String(r.detected).padStart(11)}(${r.detectedOther}) ${String(r.equivalent).padStart(12)} ${String(r.notDetected.length).padStart(14)} ${String(r.stale.length).padStart(10)} ${String(r.missing).padStart(13)}`);
    for (const x of r.notDetected) console.log('    ✗ NO DETECTADO ' + x); for (const x of r.stale) console.log('    ✗ NO-APLICA ' + x);
    T.total += r.total; T.ran += r.ran; T.detected += r.detected; T.equivalent += r.equivalent; T.bad += bad; T.missing += r.missing;
  }
  console.log(`TOTAL   ${String(T.total).padStart(8)} ${String(T.ran).padStart(11)} ${String(T.detected).padStart(11)}    ${String(T.equivalent).padStart(12)} ${String(T.bad).padStart(14)}            ${String(T.missing).padStart(13)}`);
  return T;
}
if (flag('list')) {
  const rows = want.map((b) => { const m = load(b); return { block: b, total: m.length, ran: 0, detected: 0, detectedOther: 0, equivalent: m.filter((x) => x.equivalente).length, notDetected: [], stale: [], missing: m.length }; });
  console.log('(--list: no se ha ejecutado nada; «equivalentes» = declarados en el JSON)'); table(rows); process.exit(0);
}
if (arg('summarize', '')) {
  const d = arg('summarize'); const rows = [];
  for (const b of want) { const f = path.join(d, `run_${b}.json`); let res = []; if (fs.existsSync(f)) { res = parseOut(fs.readFileSync(f, 'utf8')) || []; } rows.push(classify(b, res)); }
  const T = table(rows); process.exit(T.bad ? 1 : 0);
}
const outDir = arg('out', fs.mkdtempSync(path.join(os.tmpdir(), 'mutall-'))); fs.mkdirSync(outDir, { recursive: true });
const limit = +arg('limit', 0); const rows = [];
for (const b of want) {
  const n = load(b).length; const idx = limit ? Array.from({ length: Math.min(limit, n) }, (_, i) => String(i)) : [];
  const t0 = Date.now(); const r = spawnSync('node', [path.join(dir, `run_${b}.js`), ...idx], { encoding: 'utf8', maxBuffer: 1 << 28, cwd: path.resolve(dir, '../../..') });
  fs.writeFileSync(path.join(outDir, `run_${b}.json`), r.stdout || ''); if (r.stderr) fs.writeFileSync(path.join(outDir, `run_${b}.err`), r.stderr);
  const res = parseOut(r.stdout || '') || []; const c = classify(b, res); if (limit) c.missing = 0; rows.push(c);
  console.error(`[${b}] ${res.length} mutantes en ${((Date.now() - t0) / 1000) | 0}s`);
}
console.log('resultados en ' + outDir); const T = table(rows); process.exit(T.bad ? 1 : 0);
