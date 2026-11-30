#!/usr/bin/env node
'use strict';
// Evaluación en paralelo de enfrentamientos.  node ai/eval.js "medium" "random" [--seeds 3] [--sc 0,1,..] [--workers 2] [--seedBase 9000] [--json out.json]
// Especificación de jugador:  nivel[:ruta_pesos.json][~ruta_evalHard.json][@timeMs]   (nivel: easy|medium|hard|random)
// Cada escenario se juega con ambos bandos (A en US y A en GE) y `seeds` semillas => 2·seeds·|sc| partidas.
const fs = require('fs');
const cp = require('child_process');
const M = require('./match');
const AI = require('./ai');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const parse = (s) => {
  const m = /^(\w+)(?::([^@~]+))?(?:~([^@]+))?(?:@(\d+))?$/.exec(s); const o = { level: m[1] };
  if (m[2]) o.weights = JSON.parse(fs.readFileSync(m[2], 'utf8'));
  if (m[4]) o.opts = { timeMs: +m[4] };
  if (m[3]) o.opts = Object.assign(o.opts || {}, { evalHard: JSON.parse(fs.readFileSync(m[3], 'utf8')) });
  if (m[1] === 'hard' && process.env.HEVAL) o.opts = Object.assign(o.opts || {}, { evalHard: JSON.parse(fs.readFileSync(process.env.HEVAL, 'utf8')) });
  if (process.env.HOPTS) o.opts = Object.assign(o.opts || {}, JSON.parse(process.env.HOPTS));
  return o;
};
if (argv.includes('--worker')) {
  process.on('message', (t) => {
    if (t.exit) process.exit(0);
    const other = t.side === 'US' ? 'GE' : 'US'; const pol = {}; pol[t.side] = t.a; pol[other] = t.b; const t0 = Date.now();
    let out;
    try { const r = M.play(t.sc, t.seed, pol, t.maxSteps); out = { win: r.winner === t.side ? 1 : r.winner ? 0 : 0.5, steps: r.steps, ended: !!r.winner, ms: Date.now() - t0, vp: r.vp, fb: r.fallbacks.length ? r.fallbacks[0] : null }; }
    catch (e) { out = { win: 0.5, err: 'sc'+t.sc+' '+t.side+' seed'+t.seed+' '+String(e.stack || e).slice(0, 300), ms: Date.now() - t0 }; }
    process.send({ id: t.id, out });
  });
  process.send({ ready: true }); return;
}
const pos = argv.filter((x, i) => !x.startsWith('--') && (i === 0 || !argv[i - 1].startsWith('--')));
const A = parse(pos[0]), B = parse(pos[1]);
const NW = +arg('workers', 2), SEEDS = +arg('seeds', 3), SB = +arg('seedBase', 9000);
const SC = arg('sc', '0,1,2,3,4,5,6,7,8,9,10,11,12,13').split(',').map(Number);
const workers = [], pend = new Map(), queue = []; let nid = 0;
for (let i = 0; i < NW; i++) { const w = cp.fork(__filename, ['--worker']); w.on('message', (m) => { if (m.ready) { w.ready = true; pump(); return; } const p = pend.get(m.id); pend.delete(m.id); w.busy = false; p(m.out); pump(); }); workers.push(w); }
function pump() { for (const w of workers) if (w.ready && !w.busy && queue.length) { const t = queue.shift(); w.busy = true; w.send(t); } }
const run = (t) => new Promise((r) => { t.id = ++nid; pend.set(t.id, r); queue.push(t); pump(); });
function wilson(p, n) { const z = 1.96, d = 1 + z * z / n, c = p + z * z / (2 * n), s = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [(c - s) / d, (c + s) / d]; }
(async () => {
  const jobs = [];
  for (let s = 0; s < SEEDS; s++) for (const sc of SC) for (const side of arg('side', 'US,GE').split(',')) jobs.push({ a: A, b: B, sc, side, seed: SB + s * 101 + sc, maxSteps: +arg('maxSteps', 6000) });
  const t0 = Date.now(); const rs = await Promise.all(jobs.map(run));
  const n = rs.length, w = rs.reduce((x, r) => x + r.win, 0), p = w / n, ci = wilson(p, n);
  const per = {}; jobs.forEach((j, i) => { const k = j.sc + j.side; per[j.sc] = per[j.sc] || { US: 0, GE: 0, n: 0 }; per[j.sc][j.side] += rs[i].win; });
  const bySide = { US: 0, GE: 0 }; jobs.forEach((j, i) => { bySide[j.side] += rs[i].win; });
  console.log(`${pos[0]} vs ${pos[1]}: ${(p * 100).toFixed(1)}% (${w}/${n}) IC95 ${(ci[0] * 100).toFixed(0)}-${(ci[1] * 100).toFixed(0)}  sinTerminar ${rs.filter((r) => r.ended === false).length} err ${rs.filter((r) => r.err).length} fallbackIA ${rs.filter((r) => r.fb).length}  ${((Date.now() - t0) / 1000).toFixed(0)}s  ms/partida ${(rs.reduce((x, r) => x + r.ms, 0) / n).toFixed(0)}`);
  console.log(' bandos: A=US ' + (bySide.US / Math.max(1, jobs.filter((j) => j.side === 'US').length) * 100).toFixed(0) + '%  A=GE ' + (bySide.GE / Math.max(1, jobs.filter((j) => j.side === 'GE').length) * 100).toFixed(0) + '%');
  console.log(' por escenario (victorias A como US/A como GE, de '+SEEDS+' c/u): ' + SC.map((sc) => `s${sc}:${per[sc].US}/${per[sc].GE}`).join(' '));
  { const f = rs.find((r) => r.fb); if (f) console.log(' FALLBACK', f.fb); }
  const e = rs.find((r) => r.err); if (e) console.log(' ERR', e.err);
  if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify({ A: pos[0], B: pos[1], n, p, ci, per, bySide, seeds: SEEDS, sc: SC, unfinished: rs.filter((r) => r.ended === false).length, ms: Date.now() - t0 }));
  for (const w of workers) w.send({ exit: true }); process.exit(0);
})();
