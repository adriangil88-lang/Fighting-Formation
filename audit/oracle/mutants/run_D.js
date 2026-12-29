'use strict';
// Prueba de mutación D: aplica cada mutante en una COPIA temporal (engine, ai, audit, data, web, jugar/img) y exige que el oráculo D lo detecte.
// uso: node audit/oracle/mutants/run_D.js [índices...]   (no toca el original).
// Formatos de mutante: {name,file,find,replace,expectCheck,...} (texto) o {name,file,jsonPath:[..],set:valor,expectCheck} (JSON; set === "__delete__" borra la clave).
// `ml:true` ejecuta además el reclasificado de terreno (~50 s); `dyn:{sc,seeds,checks}` ejecuta el harness (mutantes dinámicos).
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const root = path.resolve(__dirname, '../../..');
const muts = JSON.parse(fs.readFileSync(path.join(__dirname, 'D.json'), 'utf8'));
const only = process.argv.slice(2).map(Number);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mutD-'));
function copy(rel, imgs) { fs.cpSync(path.join(root, rel), path.join(tmp, rel), { recursive: true, filter: (s) => (imgs || !/\.(jpg|png|pdf)$/i.test(s)) && !/weights_history/.test(s) }); }
['engine', 'ai', 'audit', 'data', 'web'].forEach((d) => { if (fs.existsSync(path.join(root, d))) try { copy(d); } catch (e) {} });
copy('jugar/img', true);
function apply(m) {
  const f = path.join(tmp, m.file), orig = fs.readFileSync(path.join(root, m.file), 'utf8');
  if (m.jsonPath) {
    const j = JSON.parse(orig); let o = j; m.jsonPath.slice(0, -1).forEach((k) => { o = o[k]; }); const k = m.jsonPath[m.jsonPath.length - 1];
    if (!(k in o) && m.set !== '__delete__' && !m.add) return null; if (m.set === '__delete__') delete o[k]; else o[k] = m.set;
    fs.writeFileSync(f, JSON.stringify(j, null, 1)); return orig;
  }
  if (!orig.includes(m.find)) return null;
  fs.writeFileSync(f, orig.replace(m.find, () => m.replace)); return orig;
}
const res = [];
muts.forEach((m, i) => {
  if (only.length && !only.includes(i)) return;
  const orig = apply(m); if (orig == null) { res.push({ i, name: m.name, status: 'NO-APLICA (find/jsonPath no encontrado)' }); return; }
  const t0 = Date.now(); const viol = new Set();
  const d = spawnSync('node', [path.join(tmp, 'audit/oracle/directed/D.js')].concat(m.ml ? [] : ['--no-ml']), { encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 26 });
  if (process.env.MDBG) console.error((d.stdout || '').slice(-800), (d.stderr || '').slice(-400));
  for (const l of (d.stdout || '').split('\n')) { const x = /^\s*\[[^\]]*\] (D\.[A-Za-z0-9.-]+):/.exec(l); if (x) viol.add(x[1]); const y = /^✗ (D\.[A-Za-z0-9.-]+)/.exec(l); if (y) viol.add(y[1]); if (/^✗ d_terrain_ml/.test(l)) viol.add('ML-FALLO'); }
  const dv = /(\d+) falladas, (\d+) violaciones/.exec(d.stdout || ''); const dirFail = !dv || +dv[1] > 0 || +dv[2] > 0;
  if (!viol.has(m.expectCheck) && m.dyn) {
    const h = spawnSync('node', [path.join(tmp, 'audit/oracle/harness.js'), '--checks', m.dyn.checks || 'D', '--sc', m.dyn.sc, '--seeds', m.dyn.seeds || '1', '--lv', 'mix'], { encoding: 'utf8', timeout: 900000, maxBuffer: 1 << 26 });
    for (const l of (h.stdout || '').split('\n')) { const x = /^✗ (\S+):/.exec(l); if (x) viol.add(x[1]); }
  }
  const detected = viol.has(m.expectCheck);
  res.push({ i, name: m.name, expect: m.expectCheck, status: detected ? 'DETECTADO' : (viol.size ? 'DETECTADO por otro check (' + [...viol].join(',') + ')' : 'NO DETECTADO'), viol: [...viol], dirigidos: dirFail ? 'fallan' : 'ok', s: ((Date.now() - t0) / 1000) | 0 });
  fs.writeFileSync(path.join(tmp, m.file), orig);
});
console.log(JSON.stringify(res, null, 1)); fs.rmSync(tmp, { recursive: true, force: true });
const bad = res.filter((r) => r.status !== 'DETECTADO'); console.log(`mutantes: ${res.length}, detectados exactos ${res.length - bad.length}, otros ${bad.length}`);
if (bad.length) process.exitCode = 1;
