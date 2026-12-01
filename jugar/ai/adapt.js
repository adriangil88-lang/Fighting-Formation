'use strict';
// Adaptación de la IA al ESTILO del rival humano (modelo del oponente). Cargar DESPUÉS de ai.js y online.js.
// Qué hace:
//  * observe(action): cuenta las jugadas del humano: fuego (fire/opFire/returnFire/melee/asset/barrage), movimiento
//    (move/advance/exit/elusive), reagrupar, y qué órdenes da (Fuego, Movimiento, Avance, Asalto, Reagrupar, Apoyo, Batallón).
//  * perfil = mezcla de a priori neutro + historial de partidas anteriores (localStorage, con peso decreciente) + partida actual.
//    La confianza crece con el número de jugadas observadas.
//  * weightsFor(W, side, level): devuelve una COPIA de los pesos con la evaluación de la IA retocada según el perfil
//    (multiplicadores acotados ±20 %, escalados por la confianza). Se aplica a evalW y a evalHard (nivel difícil).
//      - rival muy tirador  -> la IA valora más cobertura/exposición, dispersión y supresión, y se acerca menos.
//      - rival pasivo       -> más empuje a objetivos y a cerrar distancia.
//      - rival avanzador    -> más valor al material y al contacto (castigar con fuego), menos carrera a objetivos.
//      - rival que reagrupa mucho -> más valor a mantenerlo suprimido.
//  API: FFAI.adapt.{enabled, observe(a,state), begin(), end(state), profile(), weightsFor(W,side,level), reset(), rebuild(list)}
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else if (root.FFAI) factory(root.FFAI, () => root.localStorage, root);
})(typeof window !== 'undefined' ? window : globalThis, function attach(AI, getStorage, root, cfg) {
  cfg = Object.assign({ key: 'ff29.ai.adapt.v1', priorN: 12, histMax: 24, clip: 0.2, gain: 0.9 }, cfg || {});
  const A = { enabled: true, cfg };
  const FIRE = new Set(['fire', 'opFire', 'returnFire', 'melee', 'assetShot', 'airBarrage', 'fieldsOfFire']);
  const MOVE = new Set(['move', 'advance', 'exit', 'elusiveMove']);
  const NEUTRAL = { fire: 0.4, move: 0.45, rally: 0.15 };
  const store = () => { try { return getStorage && getStorage(); } catch (e) { return null; } };
  const load = () => { try { const s = store(); const j = s && s.getItem(cfg.key); return j ? JSON.parse(j) : null; } catch (e) { return null; } };
  const save = () => { try { const s = store(); if (s) s.setItem(cfg.key, JSON.stringify(hist)); } catch (e) { /* sin almacenamiento */ } };
  let hist = load() || { games: 0, fire: NEUTRAL.fire, move: NEUTRAL.move, rally: NEUTRAL.rally, n: 0 };
  let cur = { fire: 0, move: 0, rally: 0, orders: {}, n: 0, committed: false };

  A.begin = () => { cur = { fire: 0, move: 0, rally: 0, orders: {}, n: 0, committed: false }; };
  A.observe = function (a) {
    if (!A.enabled || !a) return;
    const t = a.type;
    if (FIRE.has(t)) { cur.fire++; cur.n++; } else if (MOVE.has(t)) { cur.move++; cur.n++; } else if (t === 'rally') { cur.rally++; cur.n++; }
    else if (t === 'giveOrder' && a.order) cur.orders[a.order] = (cur.orders[a.order] || 0) + 1;
  };
  /** Reconstruye el perfil de la partida en curso desde una lista de acciones del humano (cargar partida guardada). */
  A.rebuild = function (list) { A.begin(); for (const a of list || []) A.observe(a); };
  /** Al terminar una partida: incorpora la partida al historial (media móvil, con tope de memoria). */
  A.end = function () {
    if (!A.enabled || cur.committed || cur.n < 6) return false;
    cur.committed = true;
    const g = { fire: cur.fire / cur.n, move: cur.move / cur.n, rally: cur.rally / cur.n };
    const k = 1 / Math.min(hist.games + 1, cfg.histMax);
    for (const x of ['fire', 'move', 'rally']) hist[x] = +(hist[x] * (1 - k) + g[x] * k).toFixed(4);
    hist.games++; hist.n = Math.min(cfg.histMax * 10, (hist.n || 0) + cur.n);
    save(); return true;
  };
  A.reset = () => { hist = { games: 0, fire: NEUTRAL.fire, move: NEUTRAL.move, rally: NEUTRAL.rally, n: 0 }; save(); A.begin(); };
  /** Perfil actual: cuotas (0-1), desviación respecto al estilo neutro y confianza (0-1). */
  A.profile = function () {
    const hw = Math.min(cfg.histMax, hist.games * 4) * (hist.games ? 1 : 0), pw = cfg.priorN, tot = pw + hw + cur.n;
    const sh = {};
    for (const x of ['fire', 'move', 'rally']) sh[x] = (NEUTRAL[x] * pw + hist[x] * hw + cur[x]) / tot;
    const dev = { fire: sh.fire - NEUTRAL.fire, move: sh.move - NEUTRAL.move, rally: sh.rally - NEUTRAL.rally };
    return { share: sh, dev, conf: (hw + cur.n) / tot, actions: cur.n, games: hist.games, orders: cur.orders };
  };
  /** Etiqueta legible del estilo (para la interfaz). */
  A.describe = function () {
    const p = A.profile(), d = p.dev, out = [];
    if (d.fire > 0.07) out.push('tirador'); else if (d.fire < -0.07) out.push('poco tirador');
    if (d.move > 0.07) out.push('avanzador'); else if (d.move < -0.07) out.push('posicional/pasivo');
    if (d.rally > 0.05) out.push('reagrupa mucho');
    return { text: out.length ? out.join(', ') : 'equilibrado', p };
  };

  const clip = (x) => Math.max(-cfg.clip, Math.min(cfg.clip, x));
  /** Retoca (en sitio) un objeto de pesos de evaluación plano. */
  function tweak(ev, p) {
    const f = clip(p.dev.fire * cfg.gain * p.conf * 2), m = clip(p.dev.move * cfg.gain * p.conf * 2), r = clip(p.dev.rally * cfg.gain * p.conf * 2);
    const mul = (k, x) => { if (k in ev) ev[k] = +(ev[k] * (1 + x)).toFixed(5); };
    const add = (k, x) => { if (k in ev) ev[k] = +(ev[k] + x).toFixed(5); };
    mul('expo', f); mul('supp', f + r); mul('stack', f);
    add('enemyProx', -0.5 * f); add('contact', 0.3 * (m - f));
    mul('mat', m * 0.6); mul('objProx', -m * 0.5 - f * 0.2); mul('obj', -f * 0.15); mul('lateObj', -m * 0.4);
    return ev;
  }
  A.weightsFor = function (W, side, level) {
    if (!A.enabled || !W || level === 'easy') return W;
    const p = A.profile(); if (p.conf < 0.15) return W;
    const out = JSON.parse(JSON.stringify(W));
    if (out.evalW && out.evalW[side]) tweak(out.evalW[side], p);
    const eh = out.evalHard;
    if (eh) {
      if (eh.global) { tweak(eh.global, p); for (const k in (eh.sc || {})) tweak(eh.sc[k], p); }
      else tweak(eh, p);
    }
    return out;
  };
  A.hist = () => JSON.parse(JSON.stringify(hist));
  AI.adapt = A;
  return A;
});
