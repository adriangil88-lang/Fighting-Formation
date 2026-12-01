'use strict';
// Aprendizaje ONLINE (navegador): registra los resultados de las partidas del usuario en localStorage (con try/catch) y
// refina ligeramente los pesos de evaluación de la IA.  Cargar DESPUÉS de ai.js (y de weights.js):
//     <script src="ai/weights.js"></script><script src="ai/ai.js"></script><script src="ai/online.js"></script>
// Funcionamiento:
//  * FFAI.choose se envuelve: en cada decisión de la IA se guarda (cada `every` decisiones, máx. `maxSnaps`) el vector de
//    características de la posición desde el punto de vista del bando de la IA.
//  * Al terminar la partida (se detecta envolviendo rules.apply; o a mano: FFAI.online.recordResult(state)) se guarda el
//    resultado y se hace un paso de gradiente de regresión logística/TD:  para cada posición i, objetivo
//    y_i = resultado·(0.4 + 0.6·i/n)  (más peso a lo cercano al final), pérdida (y_i − tanh(w·f_i))², w <- w + lr·δ·f,
//    con tirón L2 hacia los pesos entregados y recorte |w − w_base| <= clip.  Sólo se ajustan los pesos del bando de la IA.
//  * Estado persistente en localStorage['ff29.ai.online.v1'] = {base, evalW:{US:{..},GE:{..}}, games, results[]}.
//    Si cambia la versión base (nuevo weights.json) se descartan los deltas.
//  API:  FFAI.online.{enable(bool), stats(), reset(), recordResult(state), exportData()}
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else if (root.FFAI && root.FFAI.features) factory(root.FFAI, () => root.localStorage, root);
})(typeof window !== 'undefined' ? window : globalThis, function attach(AI, getStorage, root, cfg) {
  cfg = Object.assign({ lr: 0.02, l2: 0.01, clip: 0.5, every: 6, maxSnaps: 60, maxResults: 200, key: 'ff29.ai.online.v1', autoHook: true }, cfg || {});
  const O = { enabled: true, cfg };
  const store = () => { try { return getStorage && getStorage(); } catch (e) { return null; } };
  function load() { try { const s = store(); const j = s && s.getItem(cfg.key); return j ? JSON.parse(j) : null; } catch (e) { return null; } }
  function save(d) { try { const s = store(); if (s) s.setItem(cfg.key, JSON.stringify(d)); } catch (e) { /* almacenamiento no disponible */ } }
  const baseW = JSON.parse(JSON.stringify(AI.getWeights())); // pesos entregados (referencia)
  let data = load();
  if (!data || data.base !== baseW.version) data = { base: baseW.version, evalW: {}, games: 0, results: [] };
  function apply() {
    const w = JSON.parse(JSON.stringify(baseW));
    for (const s of ['US', 'GE']) for (const k in (data.evalW[s] || {})) if (k in w.evalW[s]) w.evalW[s][k] = data.evalW[s][k];
    AI.setWeights(w);
  }
  apply();

  let cur = null; // partida en curso
  function observe(state, side, level) {
    if (!O.enabled) return;
    if (!cur || cur.scenario !== state.scenario || state.stats.actions < cur.last || cur.done) cur = { scenario: state.scenario, side, level, snaps: [], n: 0, last: 0, done: false };
    cur.last = state.stats.actions; cur.side = side; cur.level = level;
    if (cur.n++ % cfg.every === 0 && cur.snaps.length < cfg.maxSnaps && state.phase !== 'over') cur.snaps.push(AI.features(state, side));
  }
  function update(g, y) {
    const side = g.side, w = data.evalW[side] || (data.evalW[side] = JSON.parse(JSON.stringify(AI.getWeights().evalW[side])));
    const n = g.snaps.length; if (!n) return;
    const names = AI.FEATS;
    g.snaps.forEach((f, i) => {
      const tgt = y * (0.4 + 0.6 * (n === 1 ? 1 : i / (n - 1)));
      let z = 0; names.forEach((k, j) => { z += w[k] * f[j]; });
      const p = Math.tanh(z), d = (tgt - p) * (1 - p * p);
      names.forEach((k, j) => {
        const b = baseW.evalW[side][k];
        let v = w[k] + cfg.lr * d * f[j] - cfg.l2 * cfg.lr * (w[k] - b);
        v = Math.max(b - cfg.clip, Math.min(b + cfg.clip, v));
        w[k] = +v.toFixed(5);
      });
    });
  }
  /** Registra el resultado de una partida terminada y refina los pesos. */
  function recordResult(state) {
    if (!O.enabled || !state || state.phase !== 'over' || !cur || cur.done) return false;
    const win = state.result && state.result.winner;
    const y = win === cur.side ? 1 : win ? -1 : 0;
    cur.done = true;
    update(cur, y);
    data.games++;
    data.results.push({ t: Date.now(), scenario: state.scenario, level: cur.level, aiSide: cur.side, winner: win || null, turn: state.turn, vp: state.vp, snaps: cur.snaps.length });
    if (data.results.length > cfg.maxResults) data.results.splice(0, data.results.length - cfg.maxResults);
    save(data); apply();
    return true;
  }
  O.recordResult = recordResult; O.observe = observe;
  O.enable = (b) => { O.enabled = b !== false; };
  O.stats = () => {
    const by = {}; for (const r of data.results) { const k = r.level || '?'; const e = by[k] || (by[k] = { games: 0, aiWins: 0 }); e.games++; if (r.winner === r.aiSide) e.aiWins++; }
    return { games: data.games, selfGames: data.selfGames || 0, baseVersion: data.base, byLevel: by };
  };
  O.reset = () => { data = { base: baseW.version, evalW: {}, games: 0, results: [] }; save(data); AI.setWeights(baseW); };
  O.exportData = () => JSON.stringify(data);
  /** Autoentrenamiento (navegador): partidas IA-vs-IA en un Web Worker aparte; los pesos aprendidos se guardan igual que en el aprendizaje online.
   *  opts: {games, scenarios, workerUrl, onProgress(p), onDone(info)}  ->  {stop()} */
  O.selfPlay = function (opts) {
    opts = opts || {};
    const W = root.Worker; if (!W) { if (opts.onDone) opts.onDone({ error: 'sin Web Workers' }); return { stop() {} }; }
    let w; try { w = new W(opts.workerUrl || 'train.worker.js'); } catch (e) { if (opts.onDone) opts.onDone({ error: String(e.message || e) }); return { stop() {} }; }
    const cur0 = AI.getWeights().evalW;
    let n = 0, fin = false;
    const end = (info) => { if (fin) return; fin = true; try { w.terminate(); } catch (e) { /* nada */ } if (opts.onDone) opts.onDone(Object.assign({ games: n }, info || {})); };
    w.onmessage = (ev) => {
      const m = ev.data || {};
      if (m.type === 'progress') {
        n = m.done;
        for (const s of ['US', 'GE']) data.evalW[s] = Object.assign({}, m.evalW[s]);
        data.selfGames = (data.selfGames || 0) + 1; data.games++;
        data.results.push({ t: Date.now(), scenario: m.scenario, level: 'autojuego', aiSide: 'US', winner: m.winner || null, turn: m.turn, self: true });
        if (data.results.length > cfg.maxResults) data.results.splice(0, data.results.length - cfg.maxResults);
        save(data); apply();
        if (opts.onProgress) opts.onProgress({ done: m.done, total: m.total, scenario: m.scenario, winner: m.winner });
      } else if (m.type === 'done') end({ stopped: m.stopped });
      else if (m.type === 'error') end({ error: m.error });
    };
    w.onerror = (ev) => end({ error: ev.message || 'error del worker' });
    w.postMessage({ cmd: 'start', evalW: JSON.parse(JSON.stringify(cur0)), base: JSON.parse(JSON.stringify(baseW.evalW)), games: opts.games || 10, scenarios: opts.scenarios, seed: (Date.now() % 900000) + 1000, lr: 0.02, clip: 0.8 });
    return { stop() { try { w.postMessage({ cmd: 'stop' }); } catch (e) { /* nada */ } setTimeout(() => end({ stopped: true }), 3000); } };
  };

  // envolver choose
  const inner = AI.choose;
  AI.choose = function (state, side, level, rng, opts) { try { observe(state, side, level); } catch (e) { /* nunca romper la partida */ } return inner(state, side, level, rng, opts); };
  AI.innerChoose = inner;
  // detectar fin de partida envolviendo rules.apply del motor empaquetado
  if (cfg.autoHook && root && root.FFEngine) {
    try {
      const R = root.FFEngine.require('./rules.js');
      if (!R.__ffaiHooked) {
        const orig = R.apply; R.__ffaiHooked = true;
        R.apply = function () { const r = orig.apply(this, arguments); try { if (r && r.ok && r.state && r.state.phase === 'over') recordResult(r.state); } catch (e) { /* idem */ } return r; };
      }
    } catch (e) { /* sin motor: usar recordResult a mano */ }
  }
  AI.online = O;
  return O;
});
