'use strict';
// Mutation testing del oráculo G. Uso: node run_mut.js <bloque> [--only i,j] [--timeout 400]
// Copia engine/ai/oracle_g a /tmp/mut_root (data enlazado), aplica cada mutante (find->replace sobre el fichero del motor), ejecuta el arnés G
// restringido al módulo del bloque y los escenarios del mutante, y marca DETECTADO si alguna regla de G (distinta de G.HARNESS) da violación.
// Mutantes con "equivalent": true quedan documentados (no se esperan detectados). Resultado -> mutants/<bloque>.result.json
const fs = require('fs'), path = require('path'), cp = require('child_process');
const SRC = path.join(__dirname, '..', '..', '..'), MR = '/tmp/mut_root';
const blk = process.argv[2]; const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const only = arg('only', '') ? new Set(arg('only').split(',').map(Number)) : null, TMO = +arg('timeout', 400) * 1000;
const list = JSON.parse(fs.readFileSync(path.join(__dirname, blk + '.json'), 'utf8'));
function setup() {
  fs.rmSync(MR, { recursive: true, force: true }); fs.mkdirSync(MR + '/audit', { recursive: true });
  cp.execSync(`cp -r ${SRC}/engine ${MR}/engine && cp -r ${SRC}/ai ${MR}/ai && cp -r ${SRC}/audit/oracle_g ${MR}/audit/oracle_g && ln -s ${SRC}/data ${MR}/data`);
  for (const f of ['package.json']) if (fs.existsSync(SRC + '/' + f)) fs.copyFileSync(SRC + '/' + f, MR + '/' + f);
}
setup();
const res = [];
list.forEach((m, i) => {
  if (only && !only.has(i)) return;
  const file = path.join(MR, m.file), orig = fs.readFileSync(path.join(SRC, m.file), 'utf8');
  const n = orig.split(m.find).length - 1;
  if (n < 1) { res.push({ i, name: m.name, status: 'NO-APLICA', note: 'find no encontrado' }); console.log(i, 'NO-APLICA', m.name); return; }
  if (n > 1 && !m.all) { res.push({ i, name: m.name, status: 'NO-APLICA', note: `find ambiguo (${n})` }); console.log(i, 'AMBIGUO', m.name); return; }
  fs.writeFileSync(file, m.all ? orig.split(m.find).join(m.replace) : orig.replace(m.find, () => m.replace));
  const t0 = Date.now();
  if (m.directed) { // oráculo dirigido (script con código de salida)
    const rd = cp.spawnSync('node', [MR + '/audit/oracle_g/' + m.directed].concat(m.extra || []), { cwd: MR, encoding: 'utf8', timeout: TMO, env: Object.assign({}, process.env, { G_BAIL: '1' }) }); fs.writeFileSync(file, orig);
    const dd = rd.status !== 0 && rd.status !== null; const st2 = dd ? 'DETECTADO' : m.equivalent ? 'EQUIVALENTE' : 'SOBREVIVE';
    res.push({ i, name: m.name, status: st2, by: dd ? [m.directed] : [], expectOk: true, secs: Math.round((Date.now() - t0) / 1000), equivalent: !!m.equivalent, why: m.why }); console.log(i, st2, m.name, Math.round((Date.now() - t0) / 1000) + 's'); return; }
  const r = cp.spawnSync('node', [MR + '/audit/oracle_g/harness_g.js', '--sc', m.sc || '0,1,3,4,7,8', '--seeds', m.seeds || '600,601', '--lv', m.lv || 'mix', '--checks', m.checks || blk, '--quiet', '--bail', '--json', MR + '/out.json'].concat(m.extra || []), { cwd: MR, encoding: 'utf8', timeout: TMO });
  fs.writeFileSync(file, orig);
  let det = [], crash = false;
  try { const j = JSON.parse(fs.readFileSync(MR + '/out.json', 'utf8')); det = Object.keys(j.V).filter((k) => k !== 'G.HARNESS'); crash = !!j.V['G.HARNESS']; } catch (e) { crash = true; }
  try { fs.unlinkSync(MR + '/out.json'); } catch (e) { /* */ }
  const st = det.length ? 'DETECTADO' : m.equivalent ? 'EQUIVALENTE' : crash ? 'SOLO-CRASH' : 'SOBREVIVE';
  const ok = m.expect ? det.some((k) => k.startsWith(m.expect)) : true;
  res.push({ i, name: m.name, status: st, by: det.slice(0, 4), expectOk: ok, secs: Math.round((Date.now() - t0) / 1000), equivalent: !!m.equivalent, why: m.why });
  console.log(i, st, ok ? '' : '(esperado ' + m.expect + ')', m.name, det.slice(0, 3).join(','), Math.round((Date.now() - t0) / 1000) + 's');
});
const f = path.join(__dirname, blk + '.result.json'); const prev = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : [];
const merged = prev.filter((p) => !res.some((r) => r.i === p.i)).concat(res).sort((a, b) => a.i - b.i); fs.writeFileSync(f, JSON.stringify(merged, null, 1));
const c = {}; for (const r of merged) c[r.status] = (c[r.status] || 0) + 1; console.log(blk, JSON.stringify(c));
