'use strict';
// Utilidades de partida IA-vs-IA (usadas por train.js, report.js y test/ai.test.js)
const R = require('../engine/rules');
const C = require('../engine/core');
const AI = require('./ai');

/** policy: {level:'easy'|'medium'|'hard'|'random', weights?, opts?}  */
function pick(policy, S, side, rng) {
  if (policy.level === 'random') { const la = R.legalActions(S, side); return la[Math.floor(rng() * la.length)]; }
  return AI.choose(S, side, policy.level, rng, Object.assign({ weights: policy.weights }, policy.opts || {}));
}
/** Juega una partida. Devuelve {winner, vp, turn, steps, reason, state?} */
function play(sc, seed, pol, maxSteps = 6000, keep = false) {
  let S = R.createState(sc, { seed });
  const rng = C.makeRng(seed * 7919 + 13);
  let steps = 0; const fallbacks = [];
  while (S.phase !== 'over' && steps < maxSteps) {
    const side = R.toAct(S);
    const a = pick(pol[side], S, side, rng);
    if (!a) throw new Error('sin acción para ' + side);
    let r = R.apply(S, a, rng, { validate: false });
    if (!r.ok) {
      // la política elegida no debe producir acciones que el motor rechaza; si ocurre (p. ej. random con rocket+especial) se registra y se prueba otra legal
      if (pol[side].level !== 'random') fallbacks.push(a.type + ':' + r.error);
      const la = R.legalActions(S, side).filter((x) => R.canon(x) !== R.canon(a));
      for (let k = 0; k < 50 && !r.ok && la.length; k++) r = R.apply(S, la[Math.floor(rng() * la.length)], rng, { validate: false });
      if (!r.ok) throw new Error('acción ilegal ' + JSON.stringify(a) + ' ' + r.error);
    }
    S = r.state; steps++;
  }
  const res = S.result || {};
  return { winner: S.phase === 'over' ? res.winner : null, vp: S.vp, turn: S.turn, steps, reason: res.reason, fallbacks, state: keep ? S : undefined };
}
module.exports = { play, pick };
