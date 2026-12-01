'use strict';
// Web Worker de la IA: carga el motor y la IA y responde a {id, state, side, level, weights, opts} con {id, action}.
importScripts('engine.js', 'ai/weights.js', 'ai/ai.js');
onmessage = (ev) => {
  const m = ev.data || {};
  try {
    if (m.weights && self.FFAI.setWeights) self.FFAI.setWeights(m.weights);
    const action = self.FFAI.choose(m.state, m.side, m.level, null, m.opts || {});
    postMessage({ id: m.id, action });
  } catch (e) {
    postMessage({ id: m.id, error: String((e && e.stack) || e) });
  }
};
