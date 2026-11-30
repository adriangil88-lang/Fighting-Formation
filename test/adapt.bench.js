'use strict';
// Banco: IA con/sin adaptación contra rivales de estilo fijo (aleatorios ponderados). node test/adapt.bench.js [partidas] [nivel] [escenarios...]
const R = require('../engine/rules'), C = require('../engine/core'), AI = require('../ai/ai');
const mkAdapt = require('../ai/adapt');
const MIX = +process.env.MIX || 0.5;
const N = +process.argv[2] || 10, LEVEL = process.argv[3] || 'medium', SCS = (process.argv.slice(4).map(Number)); if (!SCS.length) SCS.push(0, 1);
const FIRE = new Set(['fire', 'opFire', 'returnFire', 'melee', 'assetShot', 'airBarrage']), MOVE = new Set(['move', 'advance', 'exit']);
const STYLES = {
  shooter: (a) => (FIRE.has(a.type) ? 12 : a.type === 'giveOrder' && a.order === 'Fire' ? 6 : MOVE.has(a.type) ? 0.5 : 1),
  pusher: (a) => (MOVE.has(a.type) ? 12 : a.type === 'giveOrder' && /Move|Advance|Assault/.test(a.order) ? 6 : FIRE.has(a.type) ? 0.5 : 1),
  passive: (a) => (a.type === 'rally' ? 8 : a.type === 'endOrder' || a.type === 'doneUnit' ? 6 : FIRE.has(a.type) ? 0.7 : MOVE.has(a.type) ? 0.2 : 1),
};
function game(sc, seed, aiSide, style, adaptOn) {
  const A = mkAdapt({}, () => null, {}); A.enabled = adaptOn;
  let S = R.createState(sc, { seed }); const rng = C.makeRng(seed * 31 + 7), W0 = AI.getWeights(); let steps = 0;
  const wf = STYLES[style];
  while (S.phase !== 'over' && steps++ < 6000) {
    const side = R.toAct(S); let a;
    if (side === aiSide) a = AI.choose(S, side, LEVEL, rng, { weights: A.weightsFor(W0, side, LEVEL) });
    else {
      if (rng() < MIX) { const L = R.legalActions(S, side); const ws = L.map((x) => wf(x)); let t = ws.reduce((p, q) => p + q, 0), r = rng() * t, i = 0;
        while (i < L.length - 1 && (r -= ws[i]) > 0) i++; a = L[i]; } else a = AI.choose(S, side, 'medium', rng, {});
      A.observe(a);
    }
    const r = R.apply(S, a, rng, { validate: false }); if (!r.ok) { const L = R.legalActions(S, side); const r2 = R.apply(S, L[0], rng, { validate: false }); if (!r2.ok) break; S = r2.state; } else S = r.state;
  }
  return S.phase === 'over' && S.result ? (S.result.winner === aiSide ? 1 : S.result.winner ? 0 : 0.5) : 0.5;
}
const out = {};
for (const style of (process.env.STYLES || Object.keys(STYLES).join(',')).split(',')) {
  let on = 0, off = 0, n = 0;
  for (const sc of SCS) for (let k = 0; k < N; k++) for (const aiSide of ['US', 'GE']) {
    const seed = 500 + k * 13 + sc; on += game(sc, seed, aiSide, style, true); off += game(sc, seed, aiSide, style, false); n++;
  }
  out[style] = { games: n, adaptWin: +(on / n).toFixed(3), baseWin: +(off / n).toFixed(3) }; console.log(style, JSON.stringify(out[style]));
}
