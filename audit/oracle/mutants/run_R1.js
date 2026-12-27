'use strict';
// Prueba de mutación R1: aplica cada mutante en una COPIA temporal del motor (engine, ai, audit, data/*.json) y exige que el oráculo (harness + dirigidos) lo detecte.
// uso: node audit/oracle/mutants/run_R1.js [índices...]   (no toca el motor original)
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const root = path.resolve(__dirname, '../../..');
const muts = JSON.parse(fs.readFileSync(path.join(__dirname, 'R1.json'), 'utf8'));
const only = process.argv.slice(2).map(Number);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mutR1-'));
function copy(rel) { fs.cpSync(path.join(root, rel), path.join(tmp, rel), { recursive: true, filter: (s) => !/\.(jpg|png|pdf)$/i.test(s) && !/weights_history/.test(s) }); }
['engine', 'ai', 'audit', 'data', 'web'].forEach((d) => { if (fs.existsSync(path.join(root, d))) try { copy(d); } catch (e) {} });
const res = [];
muts.forEach((m, i) => {
  if (only.length && !only.includes(i)) return;
  const f = path.join(tmp, m.file); const orig = fs.readFileSync(path.join(root, m.file), 'utf8');
  if (!orig.includes(m.find)) { res.push({ i, name: m.name, status: 'NO-APLICA (find no encontrado)' }); return; }
  fs.writeFileSync(f, orig.replace(m.find, m.replace));
  const t0 = Date.now(); const viol = new Set();
  const h = spawnSync('node', [path.join(tmp, 'audit/oracle/harness.js'), '--checks', 'R1', '--sc', m.sc || '0,3,5,8,9,12', '--seeds', m.seeds || '1', '--lv', 'mix'], { encoding: 'utf8', timeout: 900000, maxBuffer: 1 << 26 });
  for (const l of (h.stdout || '').split('\n')) { const x = /^✗ (\S+):/.exec(l); if (x) viol.add(x[1]); }
  const d = spawnSync('node', [path.join(tmp, 'audit/oracle/directed/R1.js')], { encoding: 'utf8', timeout: 300000, maxBuffer: 1 << 26 });
  const dv = /(\d+) falladas, (\d+) violaciones/.exec(d.stdout || ''); let dirFail = !dv || +dv[1] > 0 || +dv[2] > 0;
  for (const l of (d.stdout || '').split('\n')) { const x = /\] (\S+):/.exec(l); if (x && /^\s*\[/.test(l)) viol.add(x[1]); }
  const detected = viol.has(m.expectCheck) || (!!m.alsoDirected && dirFail);
  res.push({ i, name: m.name, expect: m.expectCheck, status: detected ? 'DETECTADO' : (viol.size || dirFail ? 'DETECTADO por otro check (' + [...viol].join(',') + (dirFail ? ' +dirigidos' : '') + ')' : 'NO DETECTADO'), viol: [...viol], dirigidos: dirFail ? 'fallan' : 'ok', s: ((Date.now() - t0) / 1000) | 0 });
  fs.writeFileSync(f, orig);
});
console.log(JSON.stringify(res, null, 1)); fs.rmSync(tmp, { recursive: true, force: true });
