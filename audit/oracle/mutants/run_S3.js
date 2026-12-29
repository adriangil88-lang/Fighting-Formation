'use strict';
// Prueba de mutación S3: aplica cada mutante en una COPIA temporal del motor (engine, ai, audit, data/*.json) y exige que el oráculo (harness + dirigidos) lo detecte.
// uso: node audit/oracle/mutants/run_S3.js [índices...]   (no toca el motor original). Un mutante puede tener `edits: [{file,find,replace},...]`.
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const root = path.resolve(__dirname, '../../..');
const muts = JSON.parse(fs.readFileSync(path.join(__dirname, 'S3.json'), 'utf8'));
const only = process.argv.slice(2).map(Number);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mutS3-'));
function copy(rel) { fs.cpSync(path.join(root, rel), path.join(tmp, rel), { recursive: true, filter: (s) => !/\.(jpg|png|pdf)$/i.test(s) && !/weights_history/.test(s) }); }
['engine', 'ai', 'audit', 'data', 'web'].forEach((d) => { if (fs.existsSync(path.join(root, d))) try { copy(d); } catch (e) {} });
const res = [];
muts.forEach((m, i) => {
  if (only.length && !only.includes(i)) return;
  const edits = m.edits || [{ file: m.file, find: m.find, replace: m.replace }]; const origs = edits.map((e) => fs.readFileSync(path.join(root, e.file), 'utf8'));
  if (edits.some((e, k) => !origs[k].includes(e.find))) { res.push({ i, name: m.name, status: 'NO-APLICA (find no encontrado)' }); return; }
  { const cur = {}; edits.forEach((e, k) => { cur[e.file] = (cur[e.file] != null ? cur[e.file] : origs[k]).replace(e.find, () => e.replace); fs.writeFileSync(path.join(tmp, e.file), cur[e.file]); }); }
  const t0 = Date.now(); const viol = new Set();
  const d = viol.has(m.expectCheck) ? { stdout: 'dirigidos (omitidos: el arnés ya detectó el mutante): 0 expectativas, 0 falladas, 0 violaciones', status: 0 } : spawnSync('node', [path.join(tmp, 'audit/oracle/directed/S3.js')], { encoding: 'utf8', timeout: 300000, maxBuffer: 1 << 26 });
  if (process.env.MDBG) console.error(d.stdout.slice(-600), d.stderr.slice(-400));
  const dv = /(\d+) falladas, (\d+) violaciones/.exec(d.stdout || ''); const dirFail = !dv || +dv[1] > 0 || +dv[2] > 0;
  for (const l of (d.stdout || '').split('\n')) { const x = /\] (\S+):/.exec(l); if (x && /^\s*\[/.test(l)) viol.add(x[1]); const y = /^✗ [^:]*: (\S+):/.exec(l); if (y) viol.add(y[1].replace(/:$/, '')); }
  if (d.status !== 0 && !dv) viol.add('DIRIGIDO-EXCEPCION');
  if (!(viol.has(m.expectCheck) || dirFail)) {
  const h = spawnSync('node', [path.join(tmp, 'audit/oracle/harness.js'), '--checks', m.checks || 'S3', '--sc', m.sc || '8,9,10,11', '--seeds', m.seeds || '1', '--lv', 'mix', '--events', 'auto'], { encoding: 'utf8', timeout: 900000, maxBuffer: 1 << 26 });
  for (const l of (h.stdout || '').split('\n')) { const x = /^✗ (\S+):/.exec(l); if (x) viol.add(x[1]); }
  }
  const detected = viol.has(m.expectCheck) || (!!m.alsoDirected && dirFail);
  res.push({ i, name: m.name, expect: m.expectCheck, status: detected ? 'DETECTADO' : (viol.size || dirFail ? 'DETECTADO por otro check (' + [...viol].join(',') + (dirFail ? ' +dirigidos' : '') + ')' : 'NO DETECTADO'), viol: [...viol], dirigidos: dirFail ? 'fallan' : 'ok', s: ((Date.now() - t0) / 1000) | 0 });
  edits.forEach((e, k) => fs.writeFileSync(path.join(tmp, e.file), origs[edits.findIndex((q) => q.file === e.file)]));
});
console.log(JSON.stringify(res, null, 1)); fs.rmSync(tmp, { recursive: true, force: true });
