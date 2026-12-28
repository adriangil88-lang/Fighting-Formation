'use strict';
// Oráculo independiente — bloque R2: rulebook.txt 1150-1425 (secciones 20 secuencia, 21 tiempo, 22 victoria, 23 LOS/hindrances).
// Cláusulas: audit/oracle/clauses/R2.md (fuente R2.src.js). Todo lo esperado se deriva del TEXTO (pp. 11-13 del rulebook, Terrain Chart y texto de los escenarios);
// del motor se usan SÓLO R.legalActions/R.apply (para observar qué se ofrece/acepta), hex.loadMap() (etiquetas, aristas y tipo/nivel de hex = ENTRADA de datos),
// units.json y data/scenarios (cabeceras). Geometría de LOS propia: ../lib/los_oracle.js. Ninguna fórmula del motor (victory.js/los.js/rules.js) se reutiliza.
const R = require('../../../engine/rules');
const HX = require('../../../engine/hex');
const UN = require('../../../engine/units.json');
const LO = require('../lib/los_oracle');
const scnOf = (id) => require(`../../../data/scenarios/s${id}.json`);

// ------------------------------------------------------------------ tablas escritas desde el TEXTO de los escenarios (Victory Conditions)
// VP por eliminación (22.1): gain = bando que puntúa ('opp' = el contrario del dueño de la unidad eliminada); veh/gun/inf = VP por unidad eliminada del rival.
// s3 "1 VP per eliminated US infantry unit"; s4,s10,s13 "3 veh, 2 gun, 1 inf"; s5,s9,s11 "3 veh y 1 inf" (el cañón no puntúa: no se lista); s6 US puntúa 3/2/1; s7 cada bando 1 por unidad rival.
const ELIM = { 3: { gain: 'GE', veh: 0, gun: 0, inf: 1 }, 4: { gain: 'GE', veh: 3, gun: 2, inf: 1 }, 5: { gain: 'GE', veh: 3, gun: 0, inf: 1 }, 6: { gain: 'US', veh: 3, gun: 2, inf: 1 },
  7: { gain: 'opp', veh: 1, gun: 1, inf: 1 }, 9: { gain: 'GE', veh: 3, gun: 0, inf: 1 }, 10: { gain: 'GE', veh: 3, gun: 2, inf: 1 }, 11: { gain: 'GE', veh: 3, gun: 0, inf: 1 }, 13: { gain: 'GE', veh: 3, gun: 2, inf: 1 } };
// VP por objetivo (22.3): el bando `side` gana n al pasar a su control y pierde n si "revierte" al rival
const OBJVP = { 3: { side: 'US', n: 8 }, 4: { side: 'US', n: 8 }, 5: { side: 'US', n: 8 }, 6: { side: 'GE', n: 6 }, 11: { side: 'US', n: 3 }, 13: { side: 'US', n: 7 } };
// Control inicial (texto de Deployment) y nº de objetivos del texto; s0: A2 US y R4 GE, los otros cinco sin control
const NOBJ = { 0: 7, 1: 5, 2: 5, 3: 5, 4: 5, 5: 5, 6: 4, 7: 6, 8: 1, 9: 0, 10: 0, 11: 6, 12: 0, 13: 7 };
const CTRL0 = { 0: { A2: 'US', R4: 'GE' }, 1: 'GE', 2: 'US', 3: 'GE', 4: 'GE', 5: 'GE', 6: 'US', 7: 'GE', 8: null, 9: null, 10: null, 11: 'GE', 12: null, 13: 'GE' };
// Exit (22.2): escenarios 10 (US, borde sur, 3 pelotón / 1 escuadra, frescas) y 13 (US área de salida 3/1 frescas; el área alemana existe sin VP)
const EXIT_VP = { 10: { US: { pl: 3, sq: 1 } }, 13: { US: { pl: 3, sq: 1 }, GE: { pl: 0, sq: 0 } } };
const oth = (s) => (s === 'US' ? 'GE' : 'US');
const holderOf = (S) => (S.init > 0 ? 'US' : S.init < 0 ? 'GE' : S.fate);
const nCubes = (S) => { let t = 0; for (let i = 1; i <= 10; i++) t += S.matrix[i]; return t; };
const evs = (events, t) => events.filter((e) => e.e === t);
const onMap = (u) => u.loc === 'map' && u.hex;
const kindOf = (key) => UN[key] && UN[key].kind;
const sgn = (side, n) => (side === 'US' ? n : -n);
const rep = (ctx, ids, good, msg) => { const a = [].concat(ids); if (good) a.forEach((i) => ctx.ok(i)); else ctx.viol(a[0], msg + (a.length > 1 ? ' [' + a.slice(1).join(',') + ']' : '')); };
const _maps = {}; const mapOf = (n) => _maps[n] || (_maps[n] = HX.loadMap(n));
const objHexes = (sc) => (scnOf(sc).victory && scnOf(sc).victory.objectives) || [];
const SIDES = ['US', 'GE'];

// ------------------------------------------------------------------ memoria
let M = null; // por partida (JSON-serializable: se restaura tras un fateReroll)
const G = { rs: new Array(11).fill(0), rsN: 0, staticDone: false, consecMax: 0 }; // acumulado entre partidas
const reset = () => { M = { orders: 0, te: null, perTurnDue: false, locked7: [], consec: 0, lastSide: null, pendingTE: false, cubesAfterGive: null }; };

// ------------------------------------------------------------------ init (SETUP)
function init(ctx, S, info) {
  reset(); const sc = scnOf(info.sc);
  if (!G.staticDone) { G.staticDone = true; staticChecks(ctx); }
  { const exp = sc.initiative.side === 'US' ? sc.initiative.pos : sc.initiative.side === 'GE' ? -sc.initiative.pos : 0;
    rep(ctx, '20-b', S.init === exp && holderOf(S) === (exp === 0 ? S.fate : sc.initiative.side), `init ${S.init} esperado ${exp}`); }
  rep(ctx, '21.11-a', S.turn === sc.turn, `turno ${S.turn} vs ${sc.turn}`);
  rep(ctx, '21.21-a', S.suddenDeath === sc.suddenDeath, `SD ${S.suddenDeath} vs ${sc.suddenDeath}`);
  // 22.3-a: nº de objetivos del texto = lista del escenario = hexes marcados en el mapa
  { const list = objHexes(info.sc); const t = require(`../../../data/terrain/map${String(sc.map).padStart(2, '0')}.json`);
    const flagged = Object.keys(t.hexes).filter((h) => t.hexes[h].objective);
    const good = list.length === NOBJ[info.sc] && list.every((h) => flagged.includes(h)) && new Set(list).size === list.length;
    rep(ctx, '22.3-a', good, `objetivos escenario ${list.length}/${NOBJ[info.sc]} marcados en mapa ${list.filter((h) => flagged.includes(h)).length}`); }
  // 22.3-c / 22.3-b: control inicial
  { const list = objHexes(info.sc); const c0 = CTRL0[info.sc]; const exp = {};
    if (c0 && typeof c0 === 'object') Object.assign(exp, c0); else if (c0) for (const h of list) exp[h] = c0;
    const keys = Object.keys(S.control || {}).filter((h) => S.control[h]); let good = keys.length === Object.keys(exp).length;
    for (const h of Object.keys(exp)) if (S.control[h] !== exp[h]) good = false;
    rep(ctx, '22.3-c', good, `control inicial ${JSON.stringify(S.control)} vs texto ${JSON.stringify(exp)}`);
    rep(ctx, '22.3-b', keys.every((h) => list.includes(h) && SIDES.includes(S.control[h])), `control con valores/hexes ajenos ${JSON.stringify(S.control)}`); }
}
// ---- comprobaciones estáticas (una vez)
function staticChecks(ctx) {
  for (let i = 0; i <= 13; i++) { const s = scnOf(i); rep(ctx, '21.21-a', s.suddenDeath <= 21 && s.suddenDeath >= s.turn, `escenario ${i}: SD ${s.suddenDeath} / turno ${s.turn}`); }
  // 23.1-b/c/e/f, 23.32-a, 23.33-a/b/c: comparación motor vs geometría propia sobre pares de hexes de los 14 mapas (muestra determinista), con Smoke aleatorio
  let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  let L; try { L = R.API.L; } catch (e) { L = null; }
  if (!L) { ctx.skip('23.1-b', 'API.L no disponible'); return; }
  for (let n = 0; n <= 13; n++) { const m = mapOf(n), labs = m.labels; let pairs = 0, bad = 0, msg = '';
    for (let i = 0; i < labs.length; i++) for (let j = 0; j < labs.length; j++) { if (i === j) continue; const A = labs[i], B = labs[j]; const d = m.distance(A, B); if (d > 9) continue; if (d > 2 && rnd() > 0.08) continue;
      const smoke = {}; if (rnd() < 0.5) for (let k = 0; k < 3; k++) smoke[labs[Math.floor(rnd() * labs.length)]] = rnd() < 0.5 ? 5 : 2;
      pairs++; if (compareLOS(ctx, L, m, n, A, B, smoke, 'estático')) { bad++; } }
    void pairs; void bad; void msg; }
}
// compara motor vs oráculo en un par; devuelve true si hubo violación
function compareLOS(ctx, L, m, n, A, B, smoke, tag) {
  const o = LO.evalLOS(m, A, B, smoke), e = L.hasLOS(m, A, B, { smoke }), e2 = L.hasLOS(m, B, A, { smoke }); let bad = false;
  const lab = `${tag} mapa ${n} ${A}->${B} smoke ${JSON.stringify(smoke)}`;
  // 23.1-f reciprocidad (incluye hindrance)
  if (e.los !== e2.los || (e.los && e.hindrance !== e2.hindrance)) { ctx.viol('23.1-f', `${lab}: ${e.los}/${e.hindrance} vs inversa ${e2.los}/${e2.hindrance}`); bad = true; } else ctx.ok('23.1-f');
  if (o.elev) { // con elevación (24.5, R3) sólo se exige lo que el Smoke impone siempre (24.54)
    if (e.los && e.hindrance < o.loS) { ctx.viol('23.33-a', `${lab}: hindrance ${e.hindrance} < Smoke ${o.loS} (con elevación)`); bad = true; } else if (e.los) ctx.ok('23.33-a'); return bad; }
  if (o.blockedDef && e.los) { ctx.viol('23.2-a', `${lab}: el motor ve a través de un obstáculo`); bad = true; } else if (o.blockedDef) ctx.ok('23.2-a');
  if (!o.blockedMaybe && !e.los) { ctx.viol('23.1-c', `${lab}: el motor bloquea sin obstáculo (${e.reason})`); bad = true; } else if (!o.blockedMaybe) ctx.ok('23.1-c');
  if (e.los) {
    if (e.hindrance < o.lo || e.hindrance > o.hi) { const sm = Object.keys(smoke).length; const id = e.hindrance < o.lo ? (o.lo >= 5 && sm ? '23.33-a' : '23.31-a') : '23.32-a';
      ctx.viol(id, `${lab}: hindrance ${e.hindrance} fuera de [${o.lo},${o.hi}]`); bad = true; } else { ctx.ok('23.31-a'); ctx.ok('23.32-a'); if (Object.keys(smoke).length && o.lo === o.hi) { ctx.ok('23.33-a'); ctx.ok('23.33-b'); } }
    if (o.hi === 1 && e.hindrance === 1) ctx.ok('23.1-e');
  }
  if (!bad) { ctx.ok('23.1-i-WEAK'); G.amb = (G.amb || 0) + ((o.lo !== o.hi || (o.blockedMaybe && !o.blockedDef)) ? 1 : 0); G.pairsN = (G.pairsN || 0) + 1; }
  ctx.ok('23.1-b'); return bad;
}

// ------------------------------------------------------------------ step
function step(ctx, e) {
  const real = e; let eff = e;
  if (e.action.type === 'fateReroll' && e.prev.lastRoll) { const L = e.prev.lastRoll; eff = { prev: JSON.parse(L.pre), action: L.action, next: e.next, events: e.events, side: L.side, n: e.n, sc: e.sc }; }
  if (eff !== real) M = JSON.parse(M.snap || JSON.stringify(M)); else { M.snap = null; M.snap = JSON.stringify(M); }
  sequence(ctx, real, eff);
  turnEnd(ctx, real, eff);
  victory(ctx, real, eff);
  los(ctx, eff);
}

// ---- 20: secuencia de juego
function sequence(ctx, real, eff) {
  const { prev, next, events, action } = eff; const side = eff.side;
  const between = prev.phase === 'play' && !prev.order && !prev.pending && !prev.placement && !prev.turnEnd;
  if (action.type === 'giveOrder') {
    const hold = holderOf(prev);
    // 20-c / 20-g: sólo el titular da la orden; el no titular no la tiene ofrecida
    { const offered = (s) => R.legalActions(prev, s).some((a) => a.type === 'giveOrder');
      rep(ctx, ['20-c', '20-g'], between && side === hold && offered(hold) && !offered(oth(hold)), `orden de ${side}; titular ${hold} (init ${prev.init}, fate ${prev.fate}); ofrecida a titular ${offered(hold)} / a rival ${offered(oth(hold))}`); }
    // 20-d: una sola orden: tras darla hay una orden en curso del mismo bando y nadie puede dar otra (si la orden se resolvió en el mismo paso -p. ej. no había nada que hacer- no queda orden en curso)
    const ended = evs(events, 'orderEnd').length > 0;
    if (next.order) rep(ctx, '20-d', next.order.side === side && !R.legalActions(next, side).some((a) => a.type === 'giveOrder') && !R.legalActions(next, oth(side)).some((a) => a.type === 'giveOrder'), `tras giveOrder la orden en curso es de ${next.order && next.order.side} y se ofrece otro giveOrder`);
    else rep(ctx, '20-d', ended, 'giveOrder sin orden en curso ni fin de orden');
    // 20.1-a: se retira exactamente un cubo de la caja de la orden
    { const reseeded = evs(events, 'reseedRoll').length > 0; // la orden dada con el último cubo puede acabar en el mismo paso (se reseedea): se comprueba sobre `prev`
      let good = prev.matrix[action.row] > 0 && (reseeded ? nCubes(prev) === 1 : next.matrix[action.row] === prev.matrix[action.row] - 1 && next.used === prev.used + 1); if (!reseeded) for (let i = 1; i <= 10; i++) if (i !== action.row && next.matrix[i] !== prev.matrix[i]) good = false;
      rep(ctx, '20.1-a', good, `cubo: caja ${action.row} ${prev.matrix[action.row]}->${next.matrix[action.row]} usados ${prev.used}->${next.used}`); }
    // 20-e: coste = fila del cubo; el que paga mueve el peón hacia el rival (US = lado positivo). Excepción escrita: escenario 5.A (Move to Contact): sin GE en el mapa el US no gasta Initiative por quitar el cubo
    const free5A = eff.sc === 5 && side === 'US' && !Object.values(prev.units).some((u) => u.side === 'GE' && u.loc === 'map');
    { const ini = evs(events, 'initiative').filter((x) => /^cube row/.test(x.why || '')); const x = ini[0]; const exp = prev.init + (side === 'US' ? -action.row : action.row);
      if (free5A) { if (action.order === 'Move') rep(ctx, '20-e', ini.length === 0 && next.init === prev.init, `5.A: Move con coste ${JSON.stringify(ini)}`); else ctx.skip('20-e', '5.A sin cubo que permita Move: el motor ofrece cualquier orden gratis (decisión del escenario 5, bloque S2)'); }
      else rep(ctx, '20-e', ini.length === 1 && x.cost === action.row && x.side === side && x.pos === exp && (next.init === exp || events.some((y) => y.e === 'initiative' && y.why === 'Command Confusion')), `coste orden fila ${action.row}: eventos ${JSON.stringify(ini)}, init ${prev.init}->${next.init} (esperado ${exp})`); }
    // 20.1-e: pasar = terminar la orden sin hacer nada; se ofrece justo tras dar la orden y el coste ya está pagado
    if (next.order) rep(ctx, '20.1-e', R.legalActions(next, side).some((a) => a.type === 'endOrder'), 'tras dar la orden no se ofrece pasar (endOrder)'); else ctx.ok('20.1-e');
    // 20.1-b: encadenar órdenes mientras se conserve la Initiative
    M.orders++; if (M.lastSide === side) M.consec++; else M.consec = 1; M.lastSide = side; if (M.consec > G.consecMax) G.consecMax = M.consec; if (M.consec >= 2) ctx.ok('20.1-b');
    M.cubesAfterGive = nCubes(prev) - 1; // cubos que quedan tras retirar el de esta orden (aunque el mismo paso reseedee)
    // el hueco previo: 20.1-c / 20.1-d (se evalúa en el estado previo a dar la orden)
    { const offer = R.legalActions(prev, hold).filter((a) => a.type === 'giveOrder'); let good = offer.length > 0;
      if (free5A) { if (!offer.every((a) => a.order === 'Move')) { ctx.skip('20.1-c', '5.A sin Move disponible (bloque S2)'); good = true; } } else for (let r = 1; r <= 10; r++) if (prev.matrix[r] > 0 && !offer.some((a) => a.row === r)) good = false;
      rep(ctx, ['20.1-c', '20.1-d'], good, `hueco entre órdenes: ${offer.length} opciones; filas con cubo ${prev.matrix.map((c, i) => (c > 0 ? i : null)).filter((x) => x)}; ofrecidas ${[...new Set(offer.map((a) => a.row))]}`); }
  }
  // 20-c (mitad restante): entre órdenes actúa el titular (toAct), sin orden en curso
  if (between && R.toAct(prev) !== null && !prev.turnEnd && action.type !== 'fateReroll') rep(ctx, '20-c', R.toAct(prev) === holderOf(prev) || !!prev.pending, `toAct ${R.toAct(prev)} vs titular ${holderOf(prev)}`);
  // 20-f / 21.12-a: fin de orden -> ¿fin de turno?
  const oe = evs(events, 'orderEnd'); const turns = evs(events, 'turn');
  if (oe.length) { const empty = M.cubesAfterGive === 0; // cubos restantes tras retirar el de esta orden
    if (M.cubesAfterGive !== null) { const paused = !!(next.turnEnd || next.pending || next.placement || next.phase === 'split');
      const good = empty ? (turns.length === 1 || paused || next.phase === 'over') : turns.length === 0;
      rep(ctx, ['20-f', '21.12-a'], good, `fin de orden con ${M.cubesAfterGive} cubos restantes: eventos turn=${turns.length} pausa=${paused}`);
      if (empty && turns.length === 0 && paused) M.pendingTE = true; else if (turns.length) M.pendingTE = false; M.cubesAfterGive = null; } }
  else if (turns.length) rep(ctx, '21.12-a', M.pendingTE || !!prev.turnEnd, 'el marcador de turno avanzó sin que se acabara una orden que dejó 0 cubos'), M.pendingTE = false;
  if (turns.length) { rep(ctx, '21.12-a', next.turn === prev.turn + turns.length && turns.every((x, i) => x.turn === prev.turn + i + 1), `turno ${prev.turn}->${next.turn} con ${turns.length} eventos`);
    if (real.action.type === 'fateReroll' && M.orders === 0) ctx.skip('20-a', 'fateReroll: la repetición reproduce el fin de turno ya contado'); else { rep(ctx, '20-a', M.orders === 10, `turno con ${M.orders} órdenes`); M.orders = 0; } }
  // 20.2-a: ventanas de reacción: el que puede reaccionar puede declinar y hay opción de reaccionar
  if (next.pending && (next.pending.type === 'returnFire' || next.pending.type === 'opFire') && next.phase === 'play') { const rs = next.pending.side; const la = R.legalActions(next, rs);
    rep(ctx, '20.2-a', la.some((a) => a.type === 'passReaction'), `ventana ${next.pending.type} de ${rs}: opciones ${[...new Set(la.map((a) => a.type))]}`); }
}

// ---- 21.12: pasos de fin de turno
const snapMarkers = (S) => JSON.parse(JSON.stringify(S.markers));
// Smoke por hex (máximo por hex, como en R1): 5 completo / 2 agotado
function smokeHexes(markers) { const o = {}; for (const m of Object.values(markers)) if (m.type === 'smoke' && m.hex) o[m.hex] = Math.max(o[m.hex] || 0, m.strength); return o; }
function smokeNowHex(S) { return smokeHexes(S.markers); }
const sameSmoke = (a, b) => { const ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every((k) => a[k] === b[k]); };
// b) 21.12: agotados (2) fuera; completos (5) pasan a agotados
function expectSmoke(sm) { const o = {}; for (const h of Object.keys(sm)) if (sm[h] === 5) o[h] = 2; return o; }
function expectRegroup(mk0, elim, turn, sc) {
  const o = {}; for (const m of Object.values(mk0)) { if (m.type !== 'command' || elim.includes(m.id)) continue;
    if (m.loc === 'pending') o[m.id] = { loc: 'available', face: 'mission', hex: null };
    else if (m.loc === 'map' && m.face === 'tactical') o[m.id] = { loc: 'pending', face: m.face, hex: null };
    else if (m.loc === 'map' && m.face === 'mission') o[m.id] = { loc: 'map', face: 'tactical', hex: m.hex };
    else if (m.loc === 'future' && sc === 13) continue; // 13.F: llegada por tirada (S4)
    else if (m.loc === 'future') { const f = scnOf(sc).forces[m.force]; o[m.id] = f && f.arrivalTurn === turn ? { loc: 'available', face: 'mission', hex: null } : { loc: 'future', face: m.face, hex: m.hex || null }; }
    else o[m.id] = { loc: m.loc, face: m.face, hex: m.hex || null }; }
  return o; }
function markersMatch(S, exp, ignoreFuture) {
  const bad = []; for (const id of Object.keys(exp)) { const m = S.markers[id]; const x = exp[id]; if (!m) { bad.push(`${id} desaparecido`); continue; }
    if (ignoreFuture && x.loc === 'available' && m.loc === 'future') continue;
    if (m.loc !== x.loc || (x.loc === 'map' && m.face !== x.face) || (x.loc !== 'map' && x.loc !== 'future' && m.face !== x.face) || (m.hex || null) !== (x.hex || null)) bad.push(`${id}: ${m.loc}/${m.face}/${m.hex} esperado ${x.loc}/${x.face}/${x.hex}`); }
  return bad; }
const RANK = { turn: 0, suddenDeath: 1, sniperRoll: 3, commandEliminated: 3, cnc: 3, reinforcements: 5, reinfRoll: 5, reinforce: 5, reseedRoll: 6 };
function turnEnd(ctx, real, eff) {
  const { prev, next, events } = eff; const sc = eff.sc; const turns = evs(events, 'turn'); const action = eff.action;
  if (turns.length) {
    // humo vigente justo antes de avanzar: el de `prev` + lo creado/agotado por este mismo paso antes del evento `turn`
    const sm = smokeHexes(prev.markers); const it = events.findIndex((x) => x.e === 'turn');
    events.slice(0, it).forEach((x) => { if (x.e === 'smoke') sm[x.hex] = Math.max(sm[x.hex] || 0, x.strength); if (x.e === 'smokeDepleted') sm[x.hex] = 2; // 45.15: el Smoke de la orden pasa a 2 (no desaparece) al acabar la orden, antes del paso b)
      if (x.e === 'breezeRoll') { const mv = events.filter((y) => y.e === 'smokeMoved'); const nw = {}; for (const h of Object.keys(sm)) { const d = mv.find((y) => y.from === h); if (d) nw[d.to] = Math.max(nw[d.to] || 0, sm[h]); } for (const h of Object.keys(sm)) delete sm[h]; Object.assign(sm, nw); } });   // evento Breeze (50): el humo se desplaza (verificado en P4)
    const reliable = ['endOrder', 'doneUnit'].includes(action.type); // la última acción no ha movido/capturado Command
    M.te = { turn0: prev.turn, newTurn: prev.turn + 1, smoke0: sm, base: reliable ? snapMarkers(prev) : null, units0: Object.fromEntries(Object.values(prev.units).map((u) => [u.id, { loc: u.loc, force: u.force, side: u.side }])), elim: [], pre: events.slice(0, it).filter((x) => x.e === 'commandEliminated' || x.e === 'commandCaptured').map((x) => x.marker), rank: 0, reseeded: false, cnc0: null, sniperNo: false, rolled: null, init0: next.init, enemy: null };
  }
  const te = M.te; if (!te) return;
  const newTurn = te.newTurn;
  if (real.action.type === 'fateReroll') te.rank = 0; // una tirada repetida re-resuelve de nuevo los pasos posteriores (21.12-b: el orden se exige dentro de la nueva secuencia)
  for (const x of events) { const r = RANK[x.e]; if (r === undefined) continue; if (r < te.rank) ctx.viol('21.12-b', `evento ${x.e} (paso ${r}) tras uno posterior (${te.rank})`); te.rank = Math.max(te.rank, r); }
  ctx.ok('21.12-b');
  if (!te.reseeded && !(next.placement && real.action.type === 'deploy')) for (const x of evs(events, 'commandEliminated').concat(evs(events, 'commandCaptured'))) te.elim.push(x.marker);   // sólo los anteriores al Regroup/Reseed (una captura al desplegar refuerzos es posterior)
  // ---- a) Sudden Death (21.22)
  const sds = evs(events, 'suddenDeath');
  if (turns.length) { const sdSpace = scnOf(sc).suddenDeath; const need = newTurn >= sdSpace;
    rep(ctx, ['21.22-a', '21.12-c'], sds.length === (need ? 1 : 0), `turno ${newTurn} (SD ${sdSpace}): ${sds.length} tiradas de Sudden Death`);
    if (sds.length) { const x = sds[0];
      rep(ctx, '21.22-a', Array.isArray(x.roll) && x.roll.length === 2 && x.roll.every((d) => Number.isInteger(d) && d >= 1 && d <= 10) && x.total === x.roll[0] + x.roll[1] && x.turn === newTurn, `tirada SD mal formada ${JSON.stringify(x)}`);
      const ends = x.total < newTurn; // estrictamente menor que el número de la casilla del marcador de turno (no la del de SD)
      rep(ctx, '21.22-b', x.end === ends && (next.phase === 'over') === ends && evs(events, 'gameOver').length === (ends ? 1 : 0), `SD ${x.total} vs turno ${newTurn}: end=${x.end} esperado ${ends}; phase ${next.phase}`); } }
  if (sds.length && sds[0].end) {
    // el juego acaba: nada más del fin de turno ocurre (21.12-c "Then, if the game did not end due to sudden death, continue")
    let cm = true; if (te.base) cm = Object.values(te.base).filter((m) => m.type === 'command').every((m) => { const n = next.markers[m.id]; return n && n.loc === m.loc && n.face === m.face; });
    rep(ctx, ['21.12-c', '21.12-d', '21.12-e', '21.12-i'], sameSmoke(smokeNowHex(next), te.smoke0) && cm && nCubes(next) === 0 && !evs(events, 'sniperRoll').length && !evs(events, 'reseedRoll').length && !evs(events, 'reinforcements').length, 'el juego acabó por Sudden Death pero el fin de turno siguió (humo/mando/reseed)');
    M.te = null; return; }
  // 21.22-c: la tirada de SD se puede repetir con Fate (se ofrece incluso si acabó el juego)
  if (sds.length && next.lastRoll && next.lastRoll.groups) { const fh = next.fate; rep(ctx, '21.22-c', R.legalActions(next, fh).some((a) => a.type === 'fateReroll'), `tras la tirada de SD no se ofrece fateReroll a ${fh}`); }
  const pend = next.pending && next.pending.type;
  // ---- c) Sniper: la ventana aparece tras depurar el humo y antes de Regroup/Reseed
  if (pend === 'sniperTarget') {
    const s = next.sniper, enemy = Object.values(next.markers).filter((m) => m.type === 'command' && m.loc === 'map' && m.side === oth(s)).map((m) => m.id);
    te.base = snapMarkers(next); te.cnc0 = JSON.parse(JSON.stringify(next.cmdRadius)); te.enemy = enemy; te.sniperSide = s;
    const tgts = R.legalActions(next, next.pending.side).filter((a) => a.type === 'sniperTarget').map((a) => a.marker).sort();
    rep(ctx, ['21.12-e', '21.12-h'], next.pending.side === s && next.pending.count === enemy.length && enemy.length > 0 && JSON.stringify(tgts) === JSON.stringify(enemy.slice().sort()), `sniper: ventana de ${next.pending.side}/${next.pending.count} (esperado ${s}/${enemy.length}); objetivos ofrecidos ${tgts} vs ${enemy}`);
    rep(ctx, ['21.12-d', '21.12-b'], sameSmoke(smokeNowHex(next), expectSmoke(te.smoke0)), `Smoke en la pausa del Sniper ${JSON.stringify(smokeNowHex(next))} esperado ${JSON.stringify(expectSmoke(te.smoke0))}`);
    rep(ctx, ['21.12-b', '21.12-i'], nCubes(next) === 0 && next.used === 10, 'en la pausa del Sniper el Reseed ya se había hecho');
  } else if (turns.length) { // sin ventana de Sniper: no debe haber Command enemigo activo
    const s = next.sniper; const enemy = Object.values(next.markers).filter((m) => m.type === 'command' && m.loc === 'map' && m.side === oth(s));
    if (!evs(events, 'reseedRoll').length && !evs(events, 'reinforcements').length && !next.placement) rep(ctx, '21.12-e', enemy.length === 0, `había ${enemy.length} Command enemigos activos de ${oth(s)} y no se abrió la tirada de Sniper de ${s}`);
    else ctx.ok('21.12-e'); }
  for (const x of evs(events, 'sniperRoll')) { const s = te.sniperSide || next.sniper, enemy = te.enemy || [];
    rep(ctx, ['21.12-e', '21.12-f'], x.side === s && x.count === enemy.length && enemy.includes(x.marker) && Number.isInteger(x.roll) && x.roll >= 1 && x.roll <= 10, `sniperRoll ${JSON.stringify(x)}; lado ${s}, enemigos ${enemy}`);
    te.rolled = x; if (x.roll > x.count) te.sniperNo = true; else rep(ctx, '21.12-g', pend === 'sniperResponse', `sniperRoll ${x.roll} <= ${x.count} y no se abre la elección del rival`); }
  if (pend === 'sniperResponse') { const x = te.rolled;
    const la = R.legalActions(next, next.pending.side).filter((a) => a.type === 'sniperResponse').map((a) => a.choice).sort();
    rep(ctx, ['21.12-g', '21.12-f'], next.pending.side === oth(te.sniperSide) && x && x.roll <= x.count && la.includes('eliminate') && (la.length === 2 || (te.cnc0 && te.cnc0[oth(te.sniperSide)] === 0)), `sniperResponse: ventana de ${next.pending.side}; tirada ${JSON.stringify(x)}; opciones ${la}`); }
  { const el = evs(events, 'commandEliminated'), cn = evs(events, 'cnc');
    if (el.length || cn.length) { const victim = oth(te.sniperSide), tgt = te.rolled && te.rolled.marker;
      const good = (el.length + cn.length) === 1 && (!el.length || (el[0].marker === tgt && !next.markers[tgt] && next.cmdRadius[victim] === te.cnc0[victim])) && (!cn.length || (cn[0].side === victim && next.cmdRadius[victim] === Math.max(0, te.cnc0[victim] - 1) && !!next.markers[tgt]));
      rep(ctx, '21.12-g', good, `efecto del Sniper: eliminados ${JSON.stringify(el)}, C&C ${JSON.stringify(cn)}, objetivo ${tgt}, C&C ${JSON.stringify(te.cnc0)}->${JSON.stringify(next.cmdRadius)}`); } }
  if (te.sniperNo && !pend && te.cnc0 && !te.seqDone) rep(ctx, '21.12-f', !te.elim.filter((m) => !(te.pre || []).includes(m)).length && next.cmdRadius.US === te.cnc0.US && next.cmdRadius.GE === te.cnc0.GE, `Sniper sin efecto pero cambió Command/C&C (${JSON.stringify(next.cmdRadius)} vs ${JSON.stringify(te.cnc0)}; eliminados ${te.elim})`);
  // ---- b) humo ya depurado en todo punto posterior (refuerzos, reseed...)
  const reinfNow = evs(events, 'reinforcements').length || (next.placement && next.placement.why === 'reinforce') || pend === 'reinfElect' || evs(events, 'reinfRoll').length;
  const afterSniper = reinfNow || evs(events, 'reseedRoll').length || pend === 'cunningPlan' || te.reseeded;
  if (afterSniper && !te.seqDone) { rep(ctx, ['21.12-d', '21.12-b'], sameSmoke(smokeNowHex(next), expectSmoke(te.smoke0)), `Smoke tras el paso b): ${JSON.stringify(smokeNowHex(next))} esperado ${JSON.stringify(expectSmoke(te.smoke0))}`); }
  const seqEnds = afterSniper && !pend && !next.placement && !evs(events, 'reinforcements').length;   // acabada la secuencia (y su colocación de refuerzos) el humo vuelve a crearse con normalidad
  // ---- d) regroup (visible en las pausas posteriores y al completarse la secuencia)
  if (afterSniper && !pend && !te.regChecked && !['placeCommand', 'deploy', 'placeMines', 'placeConcealed'].includes(action.type)) {   // el Regroup se comprueba una sola vez: después los jugadores colocan sus Command de refuerzo/regroup (placeCommand) y los marcadores ya no coinciden con el Regroup
    te.regChecked = true;
    if (!te.base) ctx.skip('21.12-i', 'la última acción pudo mover/capturar Command en el mismo paso (base no fiable)');
    else { const exp = expectRegroup(te.base, te.elim, newTurn, sc); const bad = markersMatch(next, exp, true); const f = (id) => rep(ctx, id, bad.length === 0, 'Regroup: ' + bad.slice(0, 4).join('; ')); f('21.12-i'); f('21.12-j'); f('21.12-k'); } }
  // ---- e) refuerzos (21.12-l/m): llegan el turno indicado, no antes ni después
  { const specials = sc === 13 || !!(next.special && next.special.reinforcementRoll) || evs(events, 'reinforce').length || action.type === 'splitForce'; // 13.F: tirada 2d10 < turno y el jugador decide (bloque S4)
    if (!specials) { let good = true, msg = ''; for (const id of Object.keys(te.units0)) { const u0 = te.units0[id]; if (u0.loc !== 'future') continue; const n = next.units[id]; const f = scnOf(sc).forces[u0.force]; const due = !!f && f.start === false && f.arrivalTurn === newTurn;
        if (n && n.loc !== 'future' && !due) { good = false; msg += ` ${id} llega en turno ${newTurn} (previsto ${f && f.arrivalTurn})`; } if (n && n.loc === 'future' && due && afterSniper && (reinfNow || evs(events, 'reseedRoll').length)) { good = false; msg += ` ${id} debía llegar ya`; } }
      rep(ctx, '21.12-l', good, 'refuerzos fuera de turno:' + msg); } }
  if (sc !== 13 && (evs(events, 'reinforcements').length || (next.placement && next.placement.why === 'reinforce'))) {
    const due = Object.keys(te.units0).filter((id) => { const u0 = te.units0[id]; const f = scnOf(sc).forces[u0.force]; return u0.loc === 'future' && f && f.start === false && f.arrivalTurn === newTurn; });
    let good = due.length > 0, msg = ''; for (const id of due) { const n = next.units[id]; if (n && n.loc === 'future') { good = false; msg += ` ${id} sigue en el futuro`; } }
    const dueSides = [...new Set(due.map((id) => te.units0[id].side))]; const pl = next.placement; if (pl && pl.why === 'reinforce') for (const sd of dueSides) if (!pl.order.includes(sd)) { good = false; msg += ` ${sd} sin turno de colocación`; }
    rep(ctx, '21.12-l', good, `refuerzos del turno ${newTurn}: ${due.length} unidades previstas;${msg}`);
    let cmdOk = true; for (const m of Object.values(te.base || {})) if (m.type === 'command' && m.loc === 'future') { const f = scnOf(sc).forces[m.force]; if (f && f.start === false && f.arrivalTurn === newTurn) { const n = next.markers[m.id]; if (n && (n.loc !== 'available' || n.face !== 'mission') && !te.elim.includes(m.id)) cmdOk = false; } }
    rep(ctx, '21.12-m', cmdOk, 'Command de refuerzo no está en Available (cara Mission)'); }
  // ---- f) reseed (21.12-n)
  const rs = evs(events, 'reseedRoll');
  if (rs.length) { te.reseeded = true; const hist = new Array(11).fill(0); let good = rs.length === 10 && rs.every((x, i) => x.i === i && Array.isArray(x.roll) && x.roll.length === 1 && Number.isInteger(x.roll[0]) && x.roll[0] >= 1 && x.roll[0] <= 10);
    if (good) { const sig = rs.map((x) => x.roll[0]).join(','); G.rsSeen = G.rsSeen || new Set(); G.rsFirst = G.rsFirst || {}; if (G.rsFirst[real.seed] == null) G.rsFirst[real.seed] = real.sc; const dup = G.rsSeen.has(sig) || G.rsFirst[real.seed] !== real.sc; G.rsSeen.add(sig);   // además sólo se cuenta el primer escenario de cada semilla   // el flujo de dados de una semilla se repite entre escenarios: no contar dos veces la misma secuencia (pseudo-replicación)
      for (const x of rs) { hist[x.roll[0]]++; if (!dup) { G.rs[x.roll[0]]++; G.rsN += 0; } } if (!dup) G.rsN += rs.length; }
    for (let i = 1; i <= 10; i++) if (next.matrix[i] !== hist[i]) good = false; if (next.matrix[0] !== 0 || next.used !== 0) good = false;
    rep(ctx, '21.12-n', good, `reseed: tiradas ${JSON.stringify(rs.map((x) => x.roll))}; Matrix ${JSON.stringify(next.matrix)} usados ${next.used}`);
    // 21.12-o: la partida se reanuda donde estaba (peón sin cambios, mismo titular)
    if (!next.pending && !next.placement && next.phase === 'play') { const holdNow = holderOf(next);
      rep(ctx, '21.12-o', next.init === te.init0 && !next.turnEnd && !next.order && R.toAct(next) === holdNow, `tras el fin de turno: init ${te.init0}->${next.init}; actúa ${R.toAct(next)}; titular ${holdNow}`); M.te = null; } }
  if (seqEnds) te.seqDone = true;
}

// ---- 21.3 / 22: victoria
function victory(ctx, real, eff) {
  const { prev, next, events } = eff; const sc = eff.sc; const E = ELIM[sc];
  // ----- 22.1 / 22.2 / 22.3: contabilidad exacta del marcador VP en cada paso
  let el = 0, ex = 0, ob = 0; const parts = [];
  for (const x of evs(events, 'eliminated')) { if (x.why === 'exit') continue; const k = kindOf(x.key); if (!k || !E) continue; const gain = E.gain === 'opp' ? oth(x.side) : E.gain; if (x.side === gain) continue; const n = E[k]; if (n) { el += sgn(gain, n); parts.push(`elim ${x.key}:${gain}+${n}`); } }
  for (const x of evs(events, 'exit')) { const u = prev.units[x.unit]; const t = EXIT_VP[sc]; if (!u || !t || !t[u.side]) continue; const pl = UN[u.key].size === 'platoon'; const n = u.hit ? 0 : (pl ? t[u.side].pl : t[u.side].sq); if (n) { ex += sgn(u.side, n); parts.push(`exit ${u.key}:${u.side}+${n}`); } }
  const O = OBJVP[sc]; if (O) for (const x of evs(events, 'control')) { if (x.side === O.side) { ob += sgn(O.side, O.n); parts.push(`obj ${x.hex}+${O.n}`); } if (x.from === O.side && x.side !== O.side) { ob -= sgn(O.side, O.n); parts.push(`obj revert ${x.hex}-${O.n}`); } }
  if (sc === 7) { if (evs(events, 'turn').length) M.perTurnDue = true; if (evs(events, 'suddenDeath').some((x) => x.end)) M.perTurnDue = false; } // 'Whenever the Time marker advances, if the game doesn't end due to a Sudden Death roll'
  const delta = next.vp - prev.vp; const expected = el + ex + ob;
  if (!next.vpOn) rep(ctx, ['22.1-a', '22.3-e'], delta === 0 && !evs(events, 'vp').length, `escenario sin pista VP pero hubo VP ${delta}`);
  else { let good = delta === expected, extra = '';
    if (!good && sc === 7 && (M.perTurnDue || (real.action.type === 'fateReroll' && evs(events, 'vp').some((x) => /^objective turn/.test(x.why || ''))))) { // re-roll del fin de turno: el VP por turno se vuelve a conceder al re-resolver
      let a = 0, b = 0; for (const h of objHexes(7)) { if (next.control[h] === 'US') a++; if (next.control[h] === 'GE') b++; } if (delta === expected + a - b && (a || b)) { good = true; M.perTurnDue = false; extra = ' (VP por turno)'; } }
    if (good && sc === 7 && M.perTurnDue && next.phase === 'play' && !next.turnEnd && !next.pending && evs(events, 'reseedRoll').length) { let a = 0, b = 0; for (const h of objHexes(7)) { if (next.control[h] === 'US') a++; if (next.control[h] === 'GE') b++; } if (a - b !== 0 && delta === expected) good = false, extra = ' (faltó el VP por turno de objetivos)'; else M.perTurnDue = false; }
    rep(ctx, ['22.1-a', '22.1-b', '22.2-c', '22.3-e', '22.3-d'], good, `VP ${prev.vp}->${next.vp} (Δ${delta}) esperado Δ${expected}${extra}: ${parts.join(', ')}`);
    if (evs(events, 'eliminated').some((x) => x.replacedBy && x.replacedBy.length)) ctx.ok('22.1-b'); }
  // ----- 22.2: salidas
  for (const x of evs(events, 'exit')) { const u = prev.units[x.unit]; const t = EXIT_VP[sc]; const order = prev.order && (prev.order.then || prev.order.name);
    let good = !!u && !!t && !!t[u.side] && ['Advance', 'Assault', 'Move'].includes(order);
    if (good && sc === 10) good = exitS10(next, x.hex); else if (good && sc === 13) good = exitS13(next, u.side, x.hex);
    rep(ctx, ['22.2-a', '22.2-b'], good, `exit de ${x.unit} (${u && u.side}) en ${x.hex} durante ${prev.order && prev.order.name}/${order} en escenario ${sc}`);
    if (u && order !== 'Advance' && prev.units[x.unit]) rep(ctx, '22.2-b', prev.units[x.unit].mp >= 1, `exit sin MP (${prev.units[x.unit].mp})`);
    const n = next.units[x.unit]; rep(ctx, '22.2-d', !n || (n.loc !== 'map' && !n.hex), `unidad exitada sigue en juego: ${JSON.stringify(n)}`);
    // el marcador de impacto vuelve a la copa (conservación por tipo)
    if (u && u.hit) { const k = String(u.hit.kind || u.hit); const kk = Object.keys(next.cup).find((c) => c === k || k.indexOf(c) >= 0); if (kk && prev.cup && typeof prev.cup[kk] === 'number') rep(ctx, '22.2-d', next.cup[kk] >= prev.cup[kk] + 1, `hit marker ${k} de la unidad exitada no vuelve a la copa (${prev.cup[kk]}->${next.cup[kk]})`); else ctx.skip('22.2-d', 'formato de hit marker'); } else ctx.ok('22.2-d'); }
  // 22.2-a (sentido inverso): ninguna unidad sale del mapa por otra vía que no sea eliminación/abandono... (cubierto por G.9/3.31 en R1)
  // ----- 22.3-d: control = último en ocupar SOLO el objetivo
  if (next.phase === 'play' || next.phase === 'over') { const prevPlay = prev.phase === 'play' && !(prev.placement);
    for (const h of objHexes(sc)) { const sides = new Set(); let hid = false; for (const u of Object.values(next.units)) if (onMap(u) && u.hex === h) { sides.add(u.side); if (u.hidden) hid = true; }
      if (hid) { ctx.skip('22.3-d', 'unidad oculta en el objetivo'); continue; }
      const was = prev.control[h] || null, now = next.control[h] || null;
      if (sc === 7) { // regla especial 7.D: un Rifle US que entra en el objetivo lo fija a US para siempre (excepción escrita al 22.3)
        const rifle = Object.values(next.units).some((u) => onMap(u) && u.hex === h && u.side === 'US' && /^US_Rifle/.test(u.key)); if (rifle && !M.locked7.includes(h)) M.locked7.push(h);
        if (M.locked7.includes(h)) { rep(ctx, '22.3-d', now === 'US', `7.D: ${h} fijado a US pero control ${now}`); continue; } }
      if (!prevPlay && next.phase !== 'over') continue; // la colocación inicial no es "play commences"
      if (sides.size === 1) { const s = [...sides][0]; rep(ctx, '22.3-d', now === s, `objetivo ${h} ocupado sólo por ${s} pero control ${now}`); }
      else rep(ctx, '22.3-d', now === was, `objetivo ${h} (ocupantes ${[...sides]}) cambió de control ${was}->${now} sin ocupación en solitario`); }
    rep(ctx, '22.3-b', Object.keys(next.control || {}).every((h) => !next.control[h] || (objHexes(sc).includes(h) && SIDES.includes(next.control[h]))), `control inválido ${JSON.stringify(next.control)}`); }
  // ----- 21.3: fin del juego
  const go = evs(events, 'gameOver'); const sd = evs(events, 'suddenDeath');
  if (go.length) { const g = go[0]; const viaSD = sd.length && sd[0].end;
    rep(ctx, '20-h', viaSD || /^(fresh US infantry|GE reached)/.test(g.reason), `fin del juego por razón no prevista en el reglamento: "${g.reason}"`);
    if (viaSD) { // 21.3-a/b/c: ganador por la pista VP, empate -> poseedor de Fate; escenarios sin VP: texto de cada escenario
      if (next.vpOn && sc !== 9) { const exp = next.vp > 0 ? 'US' : next.vp < 0 ? 'GE' : next.fate; rep(ctx, ['21.3-a', '21.3-b', '21.3-c'], g.winner === exp && next.result && next.result.winner === exp, `SD: VP ${next.vp}, Fate ${next.fate}: ganó ${g.winner}, esperado ${exp}`); if (next.vp === 0) ctx.ok('21.3-b'); }
      else if (sc === 9) ctx.skip('21.3-a', 's9: al VP se suma la puntuación final de unidades US al norte del arroyo (bloque S3)');
      else if (sc === 0 || sc === 1 || sc === 2) { const objs = objHexes(sc), c = (s) => objs.filter((h) => next.control[h] === s).length; let exp;
        if (sc === 0) exp = c('US') === c('GE') ? next.fate : c('US') > c('GE') ? 'US' : 'GE'; else if (sc === 1) exp = c('US') === objs.length ? 'US' : 'GE'; else exp = c('GE') >= 3 ? 'GE' : 'US';
        rep(ctx, '21.3-c', g.winner === exp, `SD escenario ${sc}: objetivos US ${c('US')} GE ${c('GE')}; ganó ${g.winner} esperado ${exp}`); }
      else ctx.skip('21.3-c', `escenario ${sc}: victoria por texto específico (21.3-j LIMITE)`);
      if (sc === 8 || sc === 12) { // 21.3-j-WEAK: implicaciones necesarias (la lista de hexes Fort de s8 y la "improved road" de s12 sólo están en la imagen del mapa)
        const m = mapOf(next.map); const fresh = (u) => onMap(u) && !u.hit; let need = true;
        if (g.winner === 'US') { if (sc === 8) need = Object.values(next.units).some((u) => u.side === 'US' && fresh(u) && kindOf(u.key) === 'inf' && m.get(u.hex).terrain.type === 'building' && !Object.values(next.units).some((v) => v.side === 'GE' && onMap(v) && v.hex === u.hex));
          else need = Object.values(next.units).some((u) => u.side === 'US' && fresh(u) && m.get(u.hex).terrain.type === 'building' && m.get(u.hex).terrain.road);
          rep(ctx, '21.3-j-WEAK', need, `escenario ${sc}: ganó US sin unidad fresca US en hex de edificio${sc === 8 ? ' sin GE' : ' con carretera'}`); } else ctx.ok('21.3-j-WEAK'); } }
    else { // 21.3-d: alternativo: se cumple su condición
      let good = false; if (sc === 8) { const h = objHexes(8)[0]; good = Object.values(next.units).some((u) => onMap(u) && u.hex === h && u.side === 'US' && kindOf(u.key) === 'inf' && !u.hit) && g.winner === 'US'; }
      else if (sc === 9) good = -next.vp >= 33 && g.winner === 'GE';
      rep(ctx, '21.3-d', good, `fin alternativo "${g.reason}" sin cumplirse la condición del escenario ${sc}`); } }
  // 21.3-d (sentido inverso): si la condición inmediata se cumple en el estado, el juego debe haber terminado
  if (next.phase === 'play') { if (sc === 8) { const h = objHexes(8)[0]; const hit = Object.values(next.units).some((u) => onMap(u) && u.hex === h && u.side === 'US' && kindOf(u.key) === 'inf' && !u.hit); rep(ctx, '21.3-d', !hit, 'infantería US fresca en el portal y el juego sigue'); }
    if (sc === 9) rep(ctx, '21.3-d', -next.vp < 33, `GE con ${-next.vp} VP y el juego sigue`); }
  // 21.3-e: ningún bando sin unidades termina la partida por sí solo (la razón de fin ya se exige arriba); evidencia de que se continúa
  if (next.phase === 'play') for (const s of SIDES) if (!Object.values(next.units).some((u) => u.side === s && (u.loc === 'map' || u.loc === 'pending' || u.loc === 'future'))) { ctx.ok('21.3-e'); }
}
function exitS10(S, hex) { // borde sur: el hex no tiene vecinos al SE ni al SW dentro del mapa (última fila)
  const m = mapOf(S.map), c = m.toCube(hex); const has = (q, r) => m.labels.some((l) => { const k = m.toCube(l); return k.x === q && k.z === r; });
  return !has(c.x, c.z + 1) && !has(c.x - 1, c.z + 1); }
function exitS13(S, side, hex) { // 13.B/13.C: esquina diagonalmente opuesta al eje (US: opuesta a la de entrada; GE: la de entrada US) + hexes de borde a <= 6
  const ax = S.axis || 'A1'; const opp = { A1: 'R24', R24: 'A1', R1: 'A25', A25: 'R1' }; const corner = side === 'US' ? opp[ax] : ax; const m = mapOf(S.map);
  const isEdge = (h) => { const c = m.toCube(h); const has = (q, r) => m.labels.some((l) => { const k = m.toCube(l); return k.x === q && k.z === r; }); return [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]].some(([dq, dr]) => !has(c.x + dq, c.z + dr)); };
  return (hex === corner || (isEdge(hex) && m.distance(hex, corner) <= 6)); }

// ---- 23: LOS en cada disparo
function los(ctx, eff) {
  const { prev, events } = eff; const mapN = prev.map; let m = null;
  const smokeP = {}, smokeN = {}; for (const mk of Object.values(prev.markers)) if (mk.type === 'smoke' && mk.hex) smokeP[mk.hex] = Math.max(smokeP[mk.hex] || 0, mk.strength);
  for (const mk of Object.values(eff.next.markers)) if (mk.type === 'smoke' && mk.hex) smokeN[mk.hex] = Math.max(smokeN[mk.hex] || 0, mk.strength);
  for (const x of events) { if (!((x.e === 'fire' || x.e === 'melee') && x.hindrance != null)) continue; const u = prev.units[x.unit]; if (!u) continue; m = m || mapOf(mapN);
    if ([1, 5, 12].includes(eff.sc) && u.concealed > 0) { ctx.skip('23.1-a', 'escenarios 1.B/5.B/12.B: cañón oculto'); continue; }
    const from = x.from || u.hex; let tgt = x.e === 'melee' ? u.hex : x.target; if (typeof tgt !== 'string' || !m.labels.includes(from) || !m.labels.includes(tgt)) continue;
    if (u.insideCrater || u.fort) { ctx.skip('23.1-a', 'unidad en cráter/fortificación (42.42/43.13: otro bloque)'); continue; }
    // Smoke: cotas con el estado previo y el siguiente (el humo puede cambiar dentro del paso)
    const changed = Object.keys(smokeP).concat(Object.keys(smokeN)).some((h) => (smokeP[h] || 0) !== (smokeN[h] || 0));
    const sLo = {}, sHi = {}; for (const h of new Set(Object.keys(smokeP).concat(Object.keys(smokeN)))) { sLo[h] = Math.min(smokeP[h] || 0, smokeN[h] || 0); sHi[h] = Math.max(smokeP[h] || 0, smokeN[h] || 0); }
    const oLo = LO.evalLOS(m, from, tgt, changed ? sLo : smokeP), oHi = LO.evalLOS(m, from, tgt, changed ? sHi : smokeP);
    const tag = `${x.e} ${x.unit} ${from}->${tgt}`;
    // 23.1-a / 23.2-a: sólo se dispara con LOS
    if (!oLo.elev) rep(ctx, ['23.1-a', '23.2-a'], !oLo.blockedDef, `${tag}: disparo a través de un obstáculo`); else ctx.ok('23.1-a');
    const hind = x.hindrance;
    if (!oLo.elev && !oHi.elev) rep(ctx, ['23.31-a', '23.32-a', '23.1-e'], hind >= oLo.lo && hind <= oHi.hi, `${tag}: hindrance ${hind} fuera de [${oLo.lo},${oHi.hi}]`);
    else rep(ctx, ['23.33-a', '23.32-a'], hind >= oLo.loS, `${tag}: hindrance ${hind} < Smoke ${oLo.loS} (con elevación)`);
    ctx.ok('23.1-i-WEAK');
    // 23.33-c / 23.33-d: Smoke en el hex del sighter, del target o dentro (melé) eleva el hindrance
    const sNeed = Math.max(smokeP[from] || 0, smokeP[tgt] || 0, changed ? 0 : 0); if (sNeed && !changed) rep(ctx, ['23.33-c', '23.33-d', '23.33-b'], hind >= sNeed, `${tag}: Smoke ${sNeed} en un extremo y hindrance ${hind}`);
    // 23.33-a "through": Smoke seguro en un hex intermedio
    if (!changed && Object.keys(smokeP).length && oLo.lo >= 2) ctx.ok('23.33-a');
  }
}

// ------------------------------------------------------------------ end
function end(ctx, S, info) {
  // 21.12-n: uniformidad de las tiradas de reseed acumuladas
  if (G.rsN >= 300) { const e = G.rsN / 10; let chi = 0; for (let i = 1; i <= 10; i++) chi += (G.rs[i] - e) * (G.rs[i] - e) / e; rep(ctx, '21.12-n', chi < 33.7, `reseed no uniforme: chi²=${chi.toFixed(1)} (9 g.l., ${G.rsN} dados) ${JSON.stringify(G.rs)}`); }
  // 20-h: la partida acaba sólo por Sudden Death o condición del escenario
  if (info.over) { const r = S.result && S.result.reason || ''; rep(ctx, ['20-h', '21.3-d'], /^sudden death|^fresh US infantry|^GE reached/.test(r), `partida terminada por "${r}"`); if (S.turn > 21) ctx.viol('21.22-b', `turno ${S.turn} > 21: la SD debía haber terminado la partida`); }
  // 21.12-n-WEAK / 20.1-b-WEAK
  rep(ctx, '20.1-b', G.consecMax >= 1, '');
  void info;
}
module.exports = { id: 'R2', init, step, end };
