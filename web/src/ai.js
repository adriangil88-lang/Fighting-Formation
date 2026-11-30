'use strict';
// Cliente de IA para la interfaz.
//  * La IA real vive en ai/ai.js (window.FFAI.choose, cargada antes que este archivo desde dist/ai/*.js) y se ejecuta en un Web Worker
//    (dist/ai.worker.js) para que el nivel difícil (rollouts de cientos de ms) no congele la interfaz.
//  * Si el Worker no puede crearse (p. ej. abierto con file://) se ejecuta en el hilo principal, en un setTimeout propio y con un
//    presupuesto de tiempo menor.
//  * `lastResort` (antes fallbackChoose) sólo se usa si la IA falla (excepción, acción ilegal o tiempo agotado).
(function (global) {
  const FFAI = (global.FFAI = global.FFAI || {});
  const rules = () => global.FFEngine.require('./rules.js');
  const core = () => global.FFEngine.require('./core.js');

  // ------------------------------------------------------------------ último recurso (heurística ponderada, no es la IA)
  FFAI.lastResort = function (state, side, level) {
    const R = rules(), C = core();
    const legal = R.legalActions(state, side);
    if (!legal.length) return null;
    if (legal.length === 1) return legal[0];
    const wType = { fire: 4, opFire: 4, returnFire: 4, melee: 4, rally: 3, playAsset: 3, airBarrage: 3, activate: 2.2, begin: 2, deployPlatoon: 0.3, setupDeploy: 0.3, move: 2, advance: 2, exit: 1.5, endOrder: 0.5, doneUnit: 0.4, passReaction: 0.8, pivot: 0.4, abandon: 0.01, enterFort: 0.6, leaveFort: 0.02, insideCrater: 0.3, muster: 0.2, smokeGrenades: 0.5, fateReroll: 0.01, revealSighting: 0.05, panzerfaustRecover: 0.05 };
    const m = C.getMap(state);
    const objs = Object.values(m.hexes).filter((h) => h.terrain && h.terrain.objective).map((h) => h.label);
    const dist = (a, list) => { let d = 99; for (const b of list) { try { d = Math.min(d, m.distance(a, b)); } catch (e) { /* hex desconocido */ } } return d; };
    const weights = legal.map((a) => {
      let w = wType[a.type] == null ? 1 : wType[a.type];
      if (a.type === 'giveOrder') w = 2 / Math.sqrt(a.row);
      if ((a.type === 'move' || a.type === 'advance') && a.to && objs.length) {
        const u = state.units[a.unit || (a.units && a.units[0])];
        if (u && u.hex) w *= 1 + Math.max(0, dist(u.hex, objs) - dist(a.to, objs)) * 1.5;
      }
      return w;
    });
    let r = Math.random() * weights.reduce((x, y) => x + y, 0);
    for (let i = 0; i < legal.length; i++) { r -= weights[i]; if (r <= 0) return legal[i]; }
    return legal[legal.length - 1];
  };
  FFAI.fallbackChoose = FFAI.lastResort; // compatibilidad

  // ------------------------------------------------------------------ cliente (Worker o hilo principal)
  // Presupuesto de la IA difícil (ms por decisión, máx. 2000): configurable con FFAI.config.hardTimeMs (o localStorage 'ff29.ai.hardMs').
  FFAI.config = FFAI.config || { hardTimeMs: 1000 };
  try { const v = +global.localStorage.getItem('ff29.ai.hardMs'); if (v >= 250) FFAI.config.hardTimeMs = v; } catch (e) { /* sin storage */ }
  const hardMs = () => Math.max(250, Math.min(2000, FFAI.config.hardTimeMs || 1000));
  const T_WORKER = { easy: 0, medium: 0, get hard() { return hardMs(); } }, T_MAIN = { easy: 0, medium: 0, get hard() { return Math.min(300, hardMs()); } };
  const WATCHDOG = 25000;
  const S = { worker: null, mode: 'init', seq: 0, pend: new Map(), url: 'ai.worker.js' };

  function toMain(reason) {
    if (S.mode === 'main') return;
    S.mode = 'main'; FFAI.mode = 'main';
    if (S.worker) { try { S.worker.terminate(); } catch (e) { /* nada */ } S.worker = null; }
    console.warn('IA en el hilo principal (' + reason + ').');
    for (const [id, p] of [...S.pend]) { S.pend.delete(id); clearTimeout(p.timer); runMain(p.req, p.res, p.rej); }
  }
  function ensureWorker() {
    if (S.mode !== 'init') return;
    try {
      if (typeof Worker === 'undefined' || /^file:/.test(global.location.protocol)) return toMain(typeof Worker === 'undefined' ? 'sin Web Workers' : 'file://');
      const w = new Worker(S.url); S.worker = w; S.mode = 'worker'; FFAI.mode = 'worker';
      w.onmessage = (ev) => {
        const m = ev.data || {}; const p = S.pend.get(m.id); if (!p) return;
        S.pend.delete(m.id); clearTimeout(p.timer);
        if (m.error) p.rej(new Error(m.error)); else p.res(m.action);
      };
      w.onerror = (ev) => { if (ev.preventDefault) ev.preventDefault(); toMain('el worker falló: ' + (ev.message || 'error de carga')); };
    } catch (e) { toMain(e.message); }
  }
  function runMain(req, res, rej) {
    setTimeout(() => {
      const O = FFAI.online, was = O && O.enabled; if (O) O.enabled = false; // las simulaciones de la IA no cuentan como partidas
      try { res((FFAI.innerChoose || FFAI.choose)(req.state, req.side, req.level, null, Object.assign({}, req.opts, { timeMs: T_MAIN[req.level] || 0 }))); } catch (e) { rej(e); } finally { if (O) O.enabled = was; }
    }, 20);
  }
  /** Devuelve una Promise con la acción elegida (o null). Cancelable con FFAI.cancel(). */
  FFAI.chooseAsync = function (state, side, level) {
    ensureWorker();
    return new Promise((res, rej) => {
      const id = ++S.seq;
      const req = { id, state, side, level, opts: {} };
      try { if (FFAI.adapt) { const w0 = FFAI.getWeights(); req.opts.weights = FFAI.adapt.weightsFor(w0, side, level); } } catch (e) { /* sin adaptación */ }
      try { if (FFAI.online && FFAI.online.observe) FFAI.online.observe(state, side, level); } catch (e) { /* nunca romper la partida */ }
      if (S.mode === 'worker') {
        const timer = setTimeout(() => { S.pend.delete(id); try { S.worker.terminate(); } catch (e) { /* nada */ } S.worker = null; S.mode = 'init'; rej(new Error('tiempo agotado')); }, WATCHDOG);
        S.pend.set(id, { res, rej, timer, req });
        let weights = null; try { weights = FFAI.getWeights(); } catch (e) { /* pesos por defecto */ }
        try { if (FFAI.adapt && weights) weights = FFAI.adapt.weightsFor(weights, side, level); } catch (e) { /* sin adaptación */ }
        S.worker.postMessage({ id, state, side, level, weights, opts: { timeMs: T_WORKER[level] || 0 } });
      } else runMain(req, res, rej);
    });
  };
  /** Descarta las peticiones en curso (deshacer, nueva partida...). Si había una en el worker se reinicia el worker. */
  FFAI.cancel = function () {
    if (S.mode === 'worker' && S.pend.size) {
      for (const p of S.pend.values()) clearTimeout(p.timer);
      S.pend.clear();
      try { S.worker.terminate(); } catch (e) { /* nada */ }
      S.worker = null; S.mode = 'init';
    }
  };
  FFAI.levels = FFAI.levels || ['easy', 'medium', 'hard'];
  FFAI.ready = typeof FFAI.choose === 'function';
  if (!FFAI.ready) console.warn('ai/ai.js no está cargado: la IA usará sólo el último recurso.');
})(window);
