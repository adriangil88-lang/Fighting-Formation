'use strict';
const X = require('./extra');
// Condiciones de victoria por escenario (Rulebook 22, 21.3, 9.2 + victory.text de cada escenario).
// Todas las funciones operan sobre el estado de trabajo S (mutan S.vp / S.control / S.phase / S.result).
// S.vp = posición del marcador VP con signo (+ lado US, - lado GE). Los escenarios sin pista VP (0,1,2,8,12) usan S.vpOn=false.
const C = require('./core');
const Z = require('./zones');

// Configuración por escenario (transcrita de victory.text; ver data/scenarios/sN.json)
//  objVP: {side:n}   el bando gana n por objetivo que pasa a su control y pierde n si lo pierde (22.3)
//  elim:  {gain:'GE'|'US'|'both', veh,gun,inf}   VP por unidad eliminada (22.1); 'both' = el contrario del dueño
//  exit:  {edge|area, pl, sq, freshOnly}   VP por salir del mapa (22.2)
const CFG = {
  0: { kind: 'objectives', mode: 'most' },
  1: { kind: 'objectives', mode: 'allUS' },
  2: { kind: 'objectives', mode: 'geAtLeast', n: 3 },
  3: { vp: true, objVP: { US: 8 }, elim: { gain: 'GE', veh: 0, gun: 0, inf: 1 } },
  4: { vp: true, objVP: { US: 8 }, elim: { gain: 'GE', veh: 3, gun: 2, inf: 1 } },
  5: { vp: true, objVP: { US: 8 }, elim: { gain: 'GE', veh: 3, gun: 0, inf: 1 } },
  6: { vp: true, objVP: { GE: 6 }, elim: { gain: 'US', veh: 3, gun: 2, inf: 1 } },
  7: { vp: true, perTurnObj: 1, elim: { gain: 'both', veh: 1, gun: 1, inf: 1 } },
  8: { kind: 'fort' },
  9: { vp: true, elim: { gain: 'GE', veh: 3, gun: 0, inf: 1 }, geWinAt: 33, endNorthOfStream: true },
  10: { vp: true, elim: { gain: 'GE', veh: 3, gun: 2, inf: 1 }, exit: { side: 'US', edge: 'S', pl: 3, sq: 1, freshOnly: true } },
  11: { vp: true, objVP: { US: 3 }, elim: { gain: 'GE', veh: 3, gun: 0, inf: 1 } },
  12: { kind: 'buildingsRoad' },
  13: { vp: true, objVP: { US: 7 }, elim: { gain: 'GE', veh: 3, gun: 2, inf: 1 }, exit: { side: 'US', area: 'corner', pl: 3, sq: 1, freshOnly: true }, exitGE: { side: 'GE', area: 'cornerGE', pl: 0, sq: 0 } },
};
const cfg = (S) => CFG[S.scenario] || {};
const kindOf = (u) => { const k = C.def(u).kind; return k === 'veh' ? 'veh' : k === 'gun' ? 'gun' : 'inf'; };

function addVP(S, side, n, log, why) {
  if (!n) return;
  S.vp += side === 'US' ? n : -n;
  if (log) log.push({ e: 'vp', side, n, why, track: S.vp });
}
const vpOf = (S, side) => (side === 'US' ? S.vp : -S.vp);

/** Pone Control marker al día (22.3): el último en haber ocupado SOLO el objetivo con una unidad amiga. */
function updateControl(S, log) {
  const objs = C.objectives(S); if (!objs.length) return;
  const c = cfg(S);
  for (const h of objs) {
    const here = C.unitsAt(S, h); const sides = new Set(here.map((u) => u.side));
    let nw = null;
    if (S.special.s7D && !S.lockedControl[h] && here.some((u) => u.side === 'US' && /^US_Rifle/.test(u.key))) { nw = 'US'; S.lockedControl[h] = true; } // s7 D
    else if (S.lockedControl[h]) continue;
    else if (sides.size === 1) nw = [...sides][0];
    if (!nw) continue;
    const old = S.control[h] || null;
    if (old === nw) continue;
    S.control[h] = nw;
    if (log) log.push({ e: 'control', hex: h, side: nw, from: old });
    if (S.vpOn && c.objVP) {
      if (c.objVP[nw]) addVP(S, nw, c.objVP[nw], log, 'objective ' + h);
      if (old && c.objVP[old]) addVP(S, old, -c.objVP[old], log, 'objective lost ' + h);
    }
  }
}
function onEliminated(S, u, log) {
  const c = cfg(S); if (!S.vpOn || !c.elim) return;
  const gain = c.elim.gain === 'both' ? C.other(u.side) : c.elim.gain;
  if (gain === u.side) return;
  const n = c.elim[kindOf(u)] || 0;
  if (n) addVP(S, gain, n, log, 'eliminated ' + u.key);
}
/** Salida del mapa (22.2). Devuelve VP otorgados. */
function exitInfo(S, u) {
  const c = cfg(S); const ex = c.exit && c.exit.side === u.side ? c.exit : (c.exitGE && c.exitGE.side === u.side ? c.exitGE : null); if (!ex) return null;
  const m = C.getMap(S);
  let ok = false;
  if (ex.edge) ok = Z.edgeSet(m, ex.edge).has(u.hex);
  else if (ex.area === 'corner') ok = exitAreaS13(S).has(u.hex);
  else if (ex.area === 'cornerGE') ok = exitAreaS13GE(S).has(u.hex);   // 13.C: "German exit area" (esquina opuesta a la entrada alemana = la de entrada US)
  if (!ok) return null;
  if (ex.freshOnly && !C.isFresh(u)) return { vp: 0, ok: true };
  return { vp: C.isPlatoon(u) ? ex.pl : ex.sq, ok: true };
}
function exitAreaS13GE(S) { return Z.cornerArea(C.getMap(S), S.axis || 'A1', 6); }
function exitAreaS13(S) {
  const ax = S.axis || 'A1'; const opp = { A1: 'R24', R24: 'A1', R1: 'A25', A25: 'R1' }[ax] || 'R24';
  return Z.cornerArea(C.getMap(S), opp, 6);
}
const exitAllowed = (S, u) => !!exitInfo(S, u);
function onExit(S, u, log) {
  const i = exitInfo(S, u); if (!i) return; if (i.vp && S.vpOn) addVP(S, u.side, i.vp, log, 'exit ' + u.key);
}
/** Al avanzar el marcador de turno (21.12), si el juego no acabó por Sudden Death (s7: VP por objetivos controlados) */
function onTurnAdvance(S, log) {
  const c = cfg(S);
  if (S.vpOn && c.perTurnObj) for (const h of C.objectives(S)) { const s = S.control[h]; if (s) addVP(S, s, c.perTurnObj, log, 'objective turn ' + h); }
}

function setWinner(S, winner, reason, log) {
  S.phase = 'over'; S.pending = null; S.order = null; S.placement = null;
  S.result = { winner, reason, vp: S.vp, turn: S.turn };
  if (log) log.push({ e: 'gameOver', winner, reason, vp: S.vp });
}
/** Victoria inmediata (s8: infantería US fresca en el portal este; s9: GE >= 33 VP) */
function checkImmediate(S, log) {
  if (S.phase === 'over') return;
  const c = cfg(S);
  if (S.scenario === 8) {
    const u = C.unitsAt(S, 'L16').find((x) => x.side === 'US' && C.isInf(x) && C.isFresh(x));
    if (u) setWinner(S, 'US', 'fresh US infantry in the east portal (L16)', log);
  }
  if (c.geWinAt && vpOf(S, 'GE') >= c.geWinAt) setWinner(S, 'GE', `GE reached ${c.geWinAt} VP`, log);
}

/** Resultado final (fin del juego por Sudden Death u otra causa). Empates: poseedor de Fate (9.2, 21.3). */
function finalOutcome(S) {
  const c = cfg(S); const objs = C.objectives(S);
  const ctrl = (side) => objs.filter((h) => S.control[h] === side).length;
  const tie = (r) => ({ winner: S.fate, reason: r + ' (tie: Fate)' });
  if (c.kind === 'objectives') {
    if (c.mode === 'most') { const a = ctrl('US'), b = ctrl('GE'); return a === b ? tie(`objectives ${a}-${b}`) : { winner: a > b ? 'US' : 'GE', reason: `objectives US ${a} GE ${b}` }; }
    if (c.mode === 'allUS') { const a = ctrl('US'); return a === objs.length ? { winner: 'US', reason: 'US controls all objectives' } : { winner: 'GE', reason: `US controls ${a}/${objs.length}` }; }
    if (c.mode === 'geAtLeast') { const b = ctrl('GE'); return b >= c.n ? { winner: 'GE', reason: `GE controls ${b} objectives` } : { winner: 'US', reason: `GE controls only ${b}` }; }
  }
  if (c.kind === 'fort') {
    const FORT = ['J15', 'J16', 'K15', 'K16', 'K17', 'L14', 'L15', 'L16', 'M15', 'M16'];
    const ok = FORT.some((h) => { const here = C.unitsAt(S, h); return here.some((u) => u.side === 'US' && C.isInf(u) && C.isFresh(u)) && !here.some((u) => u.side === 'GE'); });
    return ok ? { winner: 'US', reason: 'fresh US infantry holds a Fort hex' } : { winner: 'GE', reason: 'US does not hold a Fort hex' };
  }
  if (c.kind === 'buildingsRoad') {
    // aprox.: "hex de edificio con carretera mejorada" = edificio con carretera (los datos no distinguen la carretera gris)
    const m = C.getMap(S);
    const held = C.unitList(S).some((u) => u.side === 'US' && u.hex && u.loc === 'map' && C.isFresh(u) && m.get(u.hex).terrain.type === 'building' && X.improvedHex12(u.hex)); // una unidad oculta bajo un Hidden sigue estando en su hex (cuenta; C.onMap la excluiría)
    return held ? { winner: 'US', reason: 'fresh US unit in a building hex with improved road' } : { winner: 'GE', reason: 'no fresh US unit in building+road hex' };
  }
  let net = S.vp;
  if (c.endNorthOfStream) {
    const north = Z.northOfStream(C.getMap(S)); let pts = 0;
    for (const u of C.unitList(S)) if (u.side === 'US' && C.onMap(u) && north.has(u.hex) && kindOf(u) !== 'gun') pts += C.isVeh(u) ? (C.isPlatoon(u) ? 9 : 3) : (C.isPlatoon(u) ? 3 : 1);
    net += pts;
  }
  if (net === 0) return tie('VP 0');
  return { winner: net > 0 ? 'US' : 'GE', reason: `VP net ${net > 0 ? 'US +' + net : 'GE +' + -net}` };
}
function endGame(S, log, reason) {
  if (S.phase === 'over') return;
  const r = finalOutcome(S); setWinner(S, r.winner, reason + ': ' + r.reason, log);
}
module.exports = { CFG, cfg, addVP, vpOf, updateControl, onEliminated, onExit, exitInfo, exitAllowed, onTurnAdvance, checkImmediate, finalOutcome, endGame, setWinner };
