'use strict';
// Re-tirada de la carta Fate (Rulebook 9.1): "en cualquier momento el jugador que posea Fate puede cancelar todos los efectos de la
// última tirada de dado(s) -> se repite; antes de que se implementen sus resultados; el jugador cede Fate al contrario; ilimitado".
//
// Diseño (motor atómico: cada acción resuelve todas sus tiradas): tras cada acción que tiró dados, el estado guarda
// `S.lastRoll = {pre, action, side, draws, cut, kind}`: `pre` = estado previo a la acción (JSON), `draws` = los valores 0..1 que consumió
// el RNG, `cut` = índice del primer valor de la ÚLTIMA tirada. `fateReroll` restaura `pre`, repite la acción reutilizando
// draws[0..cut) y tirando de nuevo desde `cut` (todo lo anterior queda igual; lo posterior —p. ej. el hit marker sacado del cup— se recalcula)
// y pasa Fate al rival. Cualquier acción posterior que no tire dados invalida la opción (el resultado ya se "implementó").
// 9.1 "cualquier tirada antes de implementar su resultado": `groups` guarda TODAS las tiradas de la acción; `fateReroll{group:i}` repite sólo la
// tirada i (p. ej. la precisión de un barrage o la Sudden Death) y conserva tal cual los dados posteriores (se reutilizan por posición).
// Límites de agrupación: se detectan por eventos de log con `dice`/`roll`/`rolls` (el que añada fire.js los hereda); fire.js puede llamar
// `rng.mark()` (opcional) tras cada tirada para fijar el límite exacto.

/** Envuelve un rng 0..1. replay: valores a devolver primero. Devuelve {r, draws, groups, note(event)} */
function recorder(base, replay) {
  const draws = []; const groups = []; let i = 0;
  const r = () => { const v = replay && i < replay.length && replay[i] != null ? replay[i] : base(); i++; draws.push(v); return v; };   // replay[i] == null -> tirada nueva
  r.getState = base.getState; r.setState = base.setState; r.pos = () => draws.length;
  let hint = null; r.hint = (p) => { hint = p; };   // s8 E: la tirada elegida (la 2.ª o la 1.ª del FlaKvierling) no es la última de la acción
  r.mark = (n, name) => { if (hint != null) { groups.push({ start: hint, end: hint + (n || 0), e: name || null }); hint = null; return; } const end = draws.length; const prev = groups.length ? groups[groups.length - 1].end : 0; groups.push({ start: Math.max(prev, n ? end - n : prev), end, e: name || null }); };
  const count = (e) => (Array.isArray(e.dice) ? e.dice.length : Array.isArray(e.roll) ? e.roll.length : Array.isArray(e.rolls) ? [].concat(...e.rolls).length : (typeof e.roll === 'number' ? 1 : 0));
  const note = (e) => {
    if (!e || typeof e !== 'object' || !('dice' in e || 'roll' in e || 'rolls' in e)) return;
    if (e.dice === null || e.roll === null || (Array.isArray(e.dice) && !e.dice.length)) return; // sin tirada (fallo automático)
    r.mark(count(e), e.e);
  };
  return { r, draws, groups, note };
}
/** array de log cuyo push avisa al recorder (propiedad no enumerable: el JSON del log no cambia) */
function logFor(rec) {
  const log = []; const push = Array.prototype.push;
  Object.defineProperty(log, 'push', { enumerable: false, value: function (...a) { for (const e of a) rec.note(e); return push.apply(this, a); } });
  return log;
}
/** `lastRoll` a guardar tras una acción: null si no hubo tiradas */
function makeLastRoll(S0, action, side, rec) {
  if (!rec.groups.length) return null;
  const last = rec.groups[rec.groups.length - 1];
  const pre = JSON.stringify(Object.assign({}, S0, { lastRoll: null }));
  return { pre, action, side, draws: rec.draws.slice(), cut: last.start, kind: action.type, groups: rec.groups.filter((g) => g.end > g.start).map((g) => ({ start: g.start, end: g.end, e: g.e })) };
}
module.exports = { recorder, logFor, makeLastRoll };
