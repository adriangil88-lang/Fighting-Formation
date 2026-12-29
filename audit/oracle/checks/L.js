'use strict';
// Oráculo independiente — bloque L: CERRAR LOS LÍMITES. Verificaciones dinámicas (en cada paso de las partidas) de los límites que se han convertido en comprobación real o en mecánica nueva del motor:
//   L.60.5-e2   (60.5 «may set up inside»: elección del jugador de entrar en el fuerte al final de la colocación; etapa `fort` del motor)
//   L.43.21-c   (Reserves: la unidad llega FUERA del fuerte de su hex; sólo entra activada para Advance/Assault/Move)
//   L.sc8-E-c   (8.E FlaKvierling: el JUGADOR alemán elige cuál de las dos tiradas usa: ventana `flakPick`)
//   L.34.121-e  (34.121: el dueño elige el facing final del pivote de targeting: cualquier facing que ponga el hex en el arco frontal)
//   L.6.3-d     (6.3: revelar un Sighting «at any time»: se ofrece en TODO punto de decisión de la partida, no sólo entre órdenes)
// Lo esperado se deriva del TEXTO (60.5; Playbook 43.11/43.21; escenario 8.E; 34.121; 6.3) con código propio: geometría de arcos de R5 (oráculo), capacidades de fuerte por mis reglas (3 escuadras / 1 pelotón de una
// nacionalidad, infantería y cañones), puntuación de las dos tiradas (fallo = algún dado <= hindrance; total = suma). Del motor SÓLO: legalActions/apply (observar), estado y eventos, units.json (ENTRADA).
const R = require('../../../engine/rules');
const HX = require('../../../engine/hex');
const UN = require('../../../engine/units.json');
const R5 = require('./R5');

const evs = (events, t) => events.filter((e) => e.e === t);
const rep = (ctx, ids, good, msg) => { const a = [].concat(ids); if (good) a.forEach((i) => ctx.ok(i)); else ctx.viol(a[0], msg + (a.length > 1 ? ' [' + a.slice(1).join(',') + ']' : '')); };
const J = (x) => JSON.stringify(x);
const _maps = {}; const mapOf = (n) => _maps[n] || (_maps[n] = HX.loadMap(n));
const FORTS = new Set(['bunker', 'pillbox', 'entrenchments']);
const kind = (u) => UN[u.key] && UN[u.key].kind;
const size = (u) => (UN[u.key].size === 'platoon' ? 3 : 1);
const G = { fortDone: {}, nFortStage: 0, nFortEnter: 0, nWindow: 0, nPivotChoice: 0, nReserves: 0 };

/** opciones de entrada en fuerte (60.5/43.11/43.21), por MI lectura: infantería o cañón, visible en el mapa, en el hex del marcador, con sitio (1 pelotón / 3 escuadras, una nacionalidad) */
function expectedFort(S, side) {
  const out = [];
  for (const u of Object.values(S.units)) {
    if (u.side !== side || u.loc !== 'map' || !u.hex || u.hidden || u.fort) continue;
    if (!['inf', 'gun'].includes(kind(u))) continue;
    for (const m of Object.values(S.markers)) {
      if (!FORTS.has(m.type) || m.loc !== 'map' || m.hex !== u.hex || m.hidden) continue;
      const inside = Object.values(S.units).filter((q) => q.fort === m.id);
      if (inside.some((q) => q.side !== u.side)) continue;
      const used = inside.reduce((a, q) => a + size(q), 0);
      if (used + size(u) <= 3) out.push(u.id + '>' + m.id);
    }
  }
  return out.sort();
}
const offeredFort = (S, side) => R.legalActions(S, side).filter((a) => a.type === 'enterFort').map((a) => a.unit + '>' + a.fort).sort();

// ---------------------------------------------------------------- 60.5-e2: etapa de elección de fuertes
function fortStep(ctx, e) {
  const { prev, action, next } = e;
  if (prev.phase !== 'placement') return;
  const P = prev.placement; const side = P.side;
  // (c) nadie entra en un fuerte solo: durante la colocación `fort` sólo cambia por enterFort
  { let good = true, msg = '';
    for (const u of Object.values(next.units)) { const o = prev.units[u.id]; const was = o ? o.fort || null : null, now = u.fort || null; if (was !== now && !(action.type === 'enterFort' && action.unit === u.id) && !(o && o.hidden && !u.hidden && now)) {   // 6.52: una unidad Hidden revelada queda dentro de la fortificación beneficiosa de su marcador (no es una entrada «automática» 60.5)
      good = false; msg += ` ${u.id}:${was}->${now}`; } }
    rep(ctx, ['L.60.5-e2-c'], good, `entrada automática en un fuerte durante la colocación (${action.type}):${msg}`); }
  const inFort = P.stage === 'fort';
  if (inFort) {
    G.nFortStage++;
    const exp = expectedFort(prev, side), off = offeredFort(prev, side);
    rep(ctx, ['L.60.5-e2-a'], J(exp) === J(off), `${side}: opciones de entrada en fuerte esperadas ${J(exp)} ofrecidas ${J(off)}`);
    const la = R.legalActions(prev, side);
    rep(ctx, ['L.60.5-e2-b'], la.some((a) => a.type === 'fortDone') && !la.some((a) => !['enterFort', 'fortDone', 'fateReroll', 'faceRevealed', 'revealSighting', 'placeCommand'].includes(a.type)), `${side}: la etapa de fuertes debe ofrecer fortDone y sólo enterFort/fortDone/off-turn: ${J([...new Set(la.map((a) => a.type))])}`);
    if (action.type === 'enterFort') { G.nFortEnter++; const u = next.units[action.unit]; rep(ctx, ['L.60.5-e2-e'], !!u && u.fort === action.fort && prev.units[action.unit].hex === u.hex, `enterFort ${action.unit}->${action.fort}: fort=${u && u.fort}`); }
    if (action.type === 'fortDone') G.fortDone[side] = true;
    if (next.phase === 'play') { // la colocación se cierra: todo bando con entradas posibles dijo fortDone
      for (const s of (P.fortSides || [])) { const rest = expectedFort(next, s); rep(ctx, ['L.60.5-e2-d'], !rest.length || G.fortDone[s], `la colocación se cierra con ${rest.length} entradas posibles de ${s} sin que ${s} haya dicho fortDone`); }
      G.fortDone = {};
    }
    return;
  }
  // fin de la colocación del último bando: se abre la etapa de fuertes sii algún bando tiene opciones; el primero (orden de colocación) con opciones decide primero
  const opens = next.phase === 'placement' && next.placement && next.placement.stage === 'fort', closes = next.phase !== 'placement';
  if (opens || closes) {
    const sides = P.order.filter((s) => expectedFort(next, s).length); G.fortDone = {};
    if (opens) rep(ctx, ['L.60.5-e2-d'], sides.length > 0 && next.placement.side === sides[0], `etapa de fuertes abierta para ${next.placement.side}; bandos con opciones ${J(sides)} (orden de colocación ${J(P.order)})`);
    else rep(ctx, ['L.60.5-e2-d'], !sides.length, `la colocación se cierra sin etapa de fuertes pero quedan opciones para ${J(sides)}`);
  }
}

// ---------------------------------------------------------------- 43.21-c: Reserves
function reservesStep(ctx, e) {
  const { next, events } = e;
  for (const x of evs(events, 'reserves')) { G.nReserves++; const u = next.units[x.unit]; rep(ctx, ['L.43.21-c'], !!u && !u.fort, `Reserves: ${x.unit} (${x.key}) llega ya dentro de un fuerte (${u && u.fort}); «freely enter ... only during setup or if activated for Advance, Assault or Move»`); }
}

// ---------------------------------------------------------------- 8.E: el alemán elige una de las dos tiradas
const score = (d, hind) => ({ miss: d.some((q) => q <= hind), sum: d[0] + d[1] });
function flakWindow(ctx, e) {
  const { prev, next, events, action } = e; const P = next.pending; if (!P || P.type !== 'flakPick') return;
  G.nWindow++;
  const un = next.units[P.unit];
  const lg = R.legalActions(next, P.side);
  const picks = lg.filter((a) => a.type === 'flakPick').map((a) => a.use).sort();
  rep(ctx, ['L.sc8-E-c-a'], un && un.side === 'GE' && P.side === 'GE' && R.toAct(next) === 'GE' && J(picks) === '[0,1]' && !R.legalActions(next, 'US').some((a) => a.type === 'flakPick'), `ventana flakPick: lado ${P.side}, unidad ${P.unit}, opciones ${J(picks)}`);
  // libertad real: las dos elecciones se aplican y usan la tirada elegida
  const rolls = P.rolls; let good = rolls.length === 2, msg = '';
  for (const k of [0, 1]) { const q = R.apply(next, { type: 'flakPick', use: k }, null, { validate: true }); if (!q.ok) { good = false; msg += ` use${k} rechazada`; continue; }
    const f = q.events.find((x) => x.e === 'fire' && x.unit === P.unit && x.twice);
    if (!f || J(f.dice) !== J(rolls[k].dice) || f.pick !== k || J(f.twice[0]) !== J(rolls[0].dice) || J(f.twice[1]) !== J(rolls[1].dice)) { good = false; msg += ` use${k}: ${J(f && [f.dice, f.pick, f.twice])} vs tiradas ${J(rolls.map((r) => r.dice))}`; }
    if (q.state.pending && q.state.pending.type === 'flakPick') { good = false; msg += ' la ventana sigue abierta'; } }
  rep(ctx, ['L.sc8-E-c-b'], good, `elegir 1.ª / 2.ª tirada no usa la elegida:${msg}`);
  void prev; void action; void events;
}
function flakStep(ctx, e) {
  const { prev } = e; const events = e.flakEvents || e.events;
  for (const x of evs(events, 'fire')) {
    if (!x.twice) continue;
    const hind = x.hindrance; const sc = x.twice.map((d) => score(d, hind));
    const need = sc[0].miss !== sc[1].miss || (!sc[0].miss && !sc[1].miss && sc[0].sum !== sc[1].sum);
    const win = evs(events, 'flakRolls').length > 0;
    if (e.action && e.action.type === 'fateReroll' && e.action.group > 0) { ctx.skip('L.sc8-E-c-c', 'repetición de un grupo posterior: las tiradas del ataque (grupo 0) se conservan, no hay nueva ventana'); continue; }
    rep(ctx, ['L.sc8-E-c-c'], !need || win, `FlaKvierling: las dos tiradas ${J(x.twice)} (hindrance ${hind}) difieren en el resultado pero el motor no dejó elegir`);
    if (win) { const pk = evs(events, 'flakPick'); rep(ctx, ['L.sc8-E-c-d'], pk.length === 1 && J(x.dice) === J(x.twice[pk[0].use]) && x.pick === pk[0].use && !!e.flak && e.flak.pick.use === pk[0].use, `FlaKvierling: tirada usada ${J(x.dice)} vs elegida ${J(pk)} (twice ${J(x.twice)})`); }
    else rep(ctx, ['L.sc8-E-c-e'], !need && J(x.dice) === J(x.twice[x.pick || 0]), `FlaKvierling sin ventana: tiradas ${J(x.twice)}, usada ${J(x.dice)}`);
  }
  void prev;
}

// ---------------------------------------------------------------- 34.121: facing final del pivote de targeting a elección del dueño
const steps = (a, b) => { const d = ((a - b) % 6 + 6) % 6; return Math.min(d, 6 - d); };
function pivotStep(ctx, e) {
  const { prev, action, events } = e;
  if (!['fire', 'opFire', 'returnFire'].includes(action.type) || !action.target) return;
  const u = prev.units[action.unit]; if (!u || !u.hex || u.facing == null) return;
  const m = mapOf(prev.map); const arc = UN[u.key].arc;
  const cover = []; for (let f = 0; f < 6; f++) if (R5.zoneOf(m, f, u.hex, action.target) === 'front') cover.push(f);
  const zone = R5.zoneOf(m, u.facing, u.hex, action.target);
  const hitM = u.hit && /M/.test(String(u.hit).replace(/^.*?:/, '')) ? false : false; void hitM;
  const needs = zone === 'flank' && (arc === 'strict' || (arc === 'loose' && action.pivot === true));
  const piv = evs(events, 'pivot').find((x) => x.unit === u.id && x.why === 'targeting');
  if (!needs) { rep(ctx, ['L.34.121-e-n'], !piv && action.pf == null, `${u.id}: sin necesidad de pivote pero hay pivote/pf (${J(piv)}, pf ${action.pf})`); return; }
  if (!piv) return; // pivote imposible (hit M) o ataque sin ejecutar: lo cubre R5
  if (action.pf != null) rep(ctx, ['L.34.121-e-b'], piv.to === action.pf && cover.includes(action.pf), `${u.id}: pf ${action.pf} elegido, pivote real ${piv.from}->${piv.to}, facings válidos ${J(cover)}`);
  // oferta completa: para la MISMA acción (todo igual salvo pf) los facings ofrecidos (pf + el mínimo por defecto) = TODOS los que ponen el objetivo en el arco frontal
  const side = e.side; const key = (a) => J(Object.assign({}, a, { pf: undefined, discard: undefined })); // discard: carta elegida por el jugador para APCR/HEAT/LMG (la oferta sale con discard null): no distingue la acción
  const k0 = key(action); const same = R.legalActions(prev, side).filter((a) => a.type === action.type && key(a) === k0);
  const pfs = same.filter((a) => a.pf != null).map((a) => a.pf);
  const base = same.filter((a) => a.pf == null);
  const minSteps = Math.min(...cover.map((f) => steps(f, u.facing)));
  const rest = cover.filter((f) => !pfs.includes(f));
  const good = base.length === 1 && rest.length === 1 && steps(rest[0], u.facing) === minSteps && pfs.every((f) => cover.includes(f) && f !== rest[0]);
  G.nPivotChoice++;
  rep(ctx, ['L.34.121-e-a'], good || cover.length === 1, `${u.id}→${action.target}: facings que sirven ${J(cover)}; ofrecidos pf ${J(pfs)} + defecto; sin cubrir ${J(rest)}`);
}

// ---------------------------------------------------------------- 1.12 Order Matrix: posición de cada orden (transcrita por mí de FF-29_Track.jpg, ORDER MATRIX)
// Cada fila: la orden de la columna de EE.UU. (izquierda) y de Alemania (derecha). 10+ = fila 10.
const ROW = {
  US: { 1: 'Asset', 2: 'Fire', 3: 'Rally', 4: 'Move', 5: 'Advance', 6: 'Battalion', 7: 'Assault', 8: 'Regiment', 9: 'Sniper', 10: 'Division' },
  GE: { 1: 'Asset', 2: 'Fire', 3: 'Move', 4: 'Rally', 5: 'Assault', 6: 'Advance', 7: 'Sniper', 8: 'Battalion', 9: 'Regiment', 10: 'Division' },
};
const rowOf = (side, order) => +Object.keys(ROW[side]).find((k) => ROW[side][k] === order);
/** órdenes ofrecibles a `side` con la Matrix de S (1.12: la orden de la fila del cubo o cualquiera de una fila inferior; Sniper -> 37: cualquier orden por debajo del Sniper del bando) y filtros de escenario 2.B/5.A */
function expectedOrders(S, side) {
  const out = new Set(); const sn = rowOf(side, 'Sniper');
  for (let r = 1; r <= 10; r++) { if (!S.matrix[r]) continue;
    for (let k = 1; k <= r; k++) { const o = ROW[side][k]; if (o === 'Sniper') { for (let q = 1; q < sn; q++) out.add(`${r}|Sniper|${ROW[side][q]}`); } else out.add(`${r}|${o}|`); } }
  let list = [...out];
  if (S.special && S.special.forceAsset && S.special.forceAsset[side] > 0) { const f = list.filter((x) => x.split('|')[1] === 'Asset'); if (f.length) list = f; }
  if (S.special && S.special.moveToContact && side === 'US' && !Object.values(S.units).some((u) => u.side === 'GE' && u.loc === 'map' && u.hex)) { const f = list.filter((x) => x.split('|')[1] === 'Move'); if (f.length) list = f; }
  return list.sort();
}
function orderStep(ctx, e) {
  const { prev, action } = e;
  if (action.type !== 'giveOrder' || prev.phase !== 'play' || prev.order || prev.pending) return;
  const side = R.toAct(prev); const off = R.legalActions(prev, side).filter((a) => a.type === 'giveOrder').map((a) => `${a.row}|${a.order}|${a.then || ''}`).sort();
  const exp = expectedOrders(prev, side);
  rep(ctx, ['L.1.12-b', 'L.37-b3', 'L.38-e', 'L.30-d-SniperGE'], J(off) === J(exp), `${side}: matriz ${J(prev.matrix)}; órdenes ofrecidas distintas de las de FF-29_Track.jpg: sobran ${J(off.filter((x) => !exp.includes(x)).slice(0, 6))}, faltan ${J(exp.filter((x) => !off.includes(x)).slice(0, 6))}`);
}
function staticTrack(ctx) {
  // 41.31 notas de diseño, sobre la tabla transcrita: Assault de EE.UU. más caro que Move y Advance; Move de EE.UU. más caro que el alemán; Rally de EE.UU. más fácil que el alemán
  const good = rowOf('US', 'Assault') > rowOf('US', 'Move') && rowOf('US', 'Assault') > rowOf('US', 'Advance') && rowOf('US', 'Move') > rowOf('GE', 'Move') && rowOf('US', 'Rally') < rowOf('GE', 'Rally');
  rep(ctx, ['L.41.31-d'], good, 'la Order Matrix transcrita contradice las notas de diseño de 41.31');
  // Support: US Division > Regiment > Battalion en fila; GE igual (38)
  rep(ctx, ['L.38-e-t'], ['US', 'GE'].every((s) => rowOf(s, 'Division') > rowOf(s, 'Regiment') && rowOf(s, 'Regiment') > rowOf(s, 'Battalion')), 'Support: orden de filas Division > Regiment > Battalion');
}

function step(ctx, e) {
  fortStep(ctx, e); reservesStep(ctx, e); flakStep(ctx, e); pivotStep(ctx, e); orderStep(ctx, e);
}
function init(ctx) { G.fortDone = {}; if (!G.staticDone) { G.staticDone = true; staticTrack(ctx); } }
function finish(ctx) { ctx.ok('L.finish'); }
module.exports = { id: 'L', init, step, window: flakWindow, finish, _g: G, expectedFort, offeredFort, expectedOrders, ROW };
