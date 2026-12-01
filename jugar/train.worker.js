'use strict';
// Web Worker de AUTOENTRENAMIENTO: juega partidas IA(media) contra IA(media) y ajusta los pesos de evaluación de cada bando
// con un paso TD/regresión logística por partida (misma regla que ai/online.js). Mensajes:
//   in : {cmd:'start', evalW:{US,GE}, base:{US,GE}, games, scenarios:[..], seed, lr, l2, clip, eps}   | {cmd:'stop'}
//   out: {type:'progress', done, total, scenario, winner, turn, evalW} ... {type:'done'|'error'}
importScripts('engine.js', 'ai/weights.js', 'ai/ai.js');
let stopped = false;
onmessage = (ev) => {
  const m = ev.data || {};
  if (m.cmd === 'stop') { stopped = true; return; }
  if (m.cmd !== 'start') return;
  stopped = false;
  try { run(m); } catch (e) { postMessage({ type: 'error', error: String((e && e.stack) || e) }); }
};
function run(m) {
  const AI = self.FFAI, R = self.FFEngine.require('./rules.js'), C = self.FFEngine.require('./core.js');
  const W = JSON.parse(JSON.stringify(AI.getWeights()));
  for (const s of ['US', 'GE']) Object.assign(W.evalW[s], m.evalW[s] || {});
  const names = AI.FEATS, lr = m.lr || 0.02, l2 = m.l2 || 0.01, clip = m.clip || 0.8, eps = m.eps == null ? 0.06 : m.eps;
  const scs = m.scenarios && m.scenarios.length ? m.scenarios : [0];
  const t0 = Date.now(), maxMs = m.maxMs || 8 * 60 * 1000;
  let seed = m.seed || 1;
  for (let g = 0; g < m.games && !stopped && Date.now() - t0 < maxMs; g++, seed++) {
    const sc = scs[g % scs.length];
    AI.setWeights(W);
    let S = R.createState(sc, { seed });
    const rng = C.makeRng(seed * 7919 + 13), snaps = { US: [], GE: [] }, cnt = { US: 0, GE: 0 };
    let steps = 0;
    while (S.phase !== 'over' && steps < 6000) {
      const side = R.toAct(S);
      if (cnt[side]++ % 6 === 0 && snaps[side].length < 60) snaps[side].push(AI.features(S, side));
      let a;
      if (rng() < eps) { const la = R.legalActions(S, side); a = la[Math.floor(rng() * la.length)]; }
      else a = AI.choose(S, side, 'medium', rng, {});
      let r = R.apply(S, a, rng, { validate: false });
      if (!r.ok) { const la = R.legalActions(S, side); for (let k = 0; k < 30 && !r.ok; k++) r = R.apply(S, la[Math.floor(rng() * la.length)], rng, { validate: false }); if (!r.ok) break; }
      S = r.state; steps++;
    }
    const win = S.phase === 'over' && S.result ? S.result.winner : null;
    if (S.phase === 'over') for (const side of ['US', 'GE']) {
      const y = win === side ? 1 : win ? -1 : 0, w = W.evalW[side], n = snaps[side].length;
      snaps[side].forEach((f, i) => {
        const tgt = y * (0.4 + 0.6 * (n === 1 ? 1 : i / (n - 1)));
        let z = 0; names.forEach((k, j) => { z += w[k] * f[j]; });
        const p = Math.tanh(z), d = (tgt - p) * (1 - p * p);
        names.forEach((k, j) => {
          const b = m.base[side][k];
          let v = w[k] + lr * d * f[j] - l2 * lr * (w[k] - b);
          w[k] = +Math.max(b - clip, Math.min(b + clip, v)).toFixed(5);
        });
      });
    }
    postMessage({ type: 'progress', done: g + 1, total: m.games, scenario: sc, winner: win, turn: S.turn, evalW: W.evalW });
  }
  postMessage({ type: 'done', stopped });
}
