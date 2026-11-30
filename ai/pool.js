'use strict';
// Pool de procesos para jugar partidas en paralelo (usado por train.js, eval.js, report.js).
//   const P = require('./pool'); P.init(n); const r = await P.run({a, b, sc, side, seed, maxSteps}); P.close();
// a/b = {level, weights?, opts?}. Resultado: {win, steps, ended, ms, vp, score, err?}
const cp = require('child_process');
if (process.argv.includes('--pool-worker')) {
  const M = require('./match'); const AI = require('./ai');
  const REF = AI.defaultWeights();
  process.on('message', (t) => {
    if (t.exit) process.exit(0);
    const other = t.side === 'US' ? 'GE' : 'US'; const pol = {}; pol[t.side] = t.a; pol[other] = t.b; const t0 = Date.now(); let out;
    try {
      const r = M.play(t.sc, t.seed, pol, t.maxSteps || 6000, true);
      const win = r.winner === t.side ? 1 : r.winner ? 0 : 0.5;
      const raw = (AI.evaluate(r.state, t.side, REF, true) + 1) / 2;
      out = { win, steps: r.steps, ended: !!r.winner, ms: Date.now() - t0, vp: r.vp, score: 0.5 * win + 0.5 * raw };
    } catch (e) { out = { win: 0.5, score: 0.5, err: String(e.stack || e).slice(0, 300), ms: Date.now() - t0 }; }
    process.send({ id: t.id, out });
  });
  process.send({ ready: true });
} else {
  const workers = [], pend = new Map(), queue = []; let nid = 0;
  const pump = () => { for (const w of workers) if (w.ready && !w.busy && queue.length) { const t = queue.shift(); w.busy = true; w.send(t); } };
  module.exports = {
    init(n) { for (let i = 0; i < n; i++) { const w = cp.fork(__filename, ['--pool-worker']); w.on('message', (m) => { if (m.ready) { w.ready = true; pump(); return; } const p = pend.get(m.id); pend.delete(m.id); w.busy = false; p(m.out); pump(); }); workers.push(w); } },
    run(t) { return new Promise((r) => { t.id = ++nid; pend.set(t.id, r); queue.push(t); pump(); }); },
    close() { for (const w of workers) w.send({ exit: true }); },
  };
}
