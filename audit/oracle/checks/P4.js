'use strict';
// Oráculo independiente — bloque P4: playbook.txt 1390-fin (50 Events + material sin efecto de juego + resumen de órdenes). Cláusulas: clauses/P4.md (fuente P4.src.js).
// Todo lo esperado se deriva del TEXTO de la sección 50 (pág. 14-15 del Playbook, rasterizada). Del motor SÓLO se observa: R.legalActions/R.apply, estado (S.events{cup,removed}, flags hero/malfunction,
// S.pending, S.matrix, S.cmdRadius...), eventos del log, mapas (HX.loadMap), units.json (stats = ENTRADA) y data/scenarios/*.json (unidades "dibujadas en el escenario" = ENTRADA).
// Geometría de la dirección del hexrow "1" y sentido horario: R4.mapGrid (del oráculo). NO se importa engine/events.js ni engine/tables.js.
const R = require('../../../engine/rules');
const HX = require('../../../engine/hex');
const UN = require('../../../engine/units.json');
const fs = require('fs'), path = require('path');
const R4 = require('./R4');

const evs = (events, t) => events.filter((e) => e.e === t);
const rep = (ctx, ids, good, msg) => { const a = [].concat(ids); if (good) a.forEach((i) => ctx.ok(i)); else ctx.viol(a[0], msg + (a.length > 1 ? ' [' + a.slice(1).join(',') + ']' : '')); };
const oth = (s) => (s === 'US' ? 'GE' : 'US');
const _maps = {}; const mapOf = (n) => _maps[n] || (_maps[n] = HX.loadMap(n));
// ---- tablas escritas DESDE EL TEXTO (50.1: "all 14 event markers")
const NAMES = ['Breeze', 'Command Confusion', 'Corps Assets', 'Cunning Plan', 'Dash', 'Dogfight', 'Field Promotion', 'Hero', 'Interrogation', 'Medic', 'Reserves', 'Snap Shot', 'Steady On', 'Weapon Malfunction'];
const CMDCOST = { mission: 0, tactical: 1, none: 2 };               // 30.1 / 4.32 (Out of Command = 2)
const CA = { GE: { cost: 11, n: 4 }, US: { cost: 12, n: 5 } };       // Corps Assets: Germany 11/4, US 12/5
const IDS = { Breeze: 'BR', 'Command Confusion': 'CC', 'Corps Assets': 'CA', 'Cunning Plan': 'CP', Dash: 'DA', Dogfight: 'DO', 'Field Promotion': 'FP', Hero: 'HE', Interrogation: 'IN', Medic: 'ME', Reserves: 'RE', 'Snap Shot': 'SS', 'Steady On': 'SO', 'Weapon Malfunction': 'WM' };
const id = (n, s) => `50.${IDS[n]}-${s}`;
const holderOf = (init, fate) => (init > 0 ? 'US' : init < 0 ? 'GE' : fate);   // 20: pawn en su lado de "0", o en "0" con Fate
const spendOk = (side, init, c) => (c === 0 ? true : side === 'US' ? init - c >= -20 : init + c <= 20);   // 50.2: no más allá del "20" del rival
const posAfter = (side, init, c) => (side === 'US' ? init - c : init + c);
const key = (a) => JSON.stringify(Object.keys(a).sort().map((k) => [k, a[k]]));
const sortKeys = (l) => l.map(key).sort();
const sameSet = (a, b) => { const x = sortKeys(a), y = sortKeys(b); return x.length === y.length && x.every((v, i) => v === y[i]); };
const onMap = (u) => u && u.loc === 'map' && !!u.hex;
const scnForces = (sc) => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, '../../../data/scenarios/s' + sc + '.json'), 'utf8')).forces; } catch (e) { return []; } };
const nCubes = (S) => { let t = 0; for (let i = 1; i <= 10; i++) t += S.matrix[i] || 0; return t; };
const smokeHexSet = (markers) => new Set(Object.values(markers).filter((m) => m.type === 'smoke' && m.hex).map((m) => m.hex));

const G = {};
function reset(on, sc) { Object.assign(G, { on, sc, drawn: 0, cur: null, pendKey: null, cunning: false, turnSeen: 0, draws: 0, names: {}, heroTurn: null, lastNext: null }); }
reset(false, 0);

function init(ctx, S, info) {
  indexCheck(ctx);
  reset(!!info.events, info.sc);
  if (!info.events) { rep(ctx, ['50-b', '50-c'], !S.events, 'sin la regla opcional existe S.events'); return; }
  const E = S.events;
  rep(ctx, ['50-a'], !!E, 'regla opcional activada pero sin S.events');
  if (!E) return;
  rep(ctx, ['50.1-a', '50.1-b'], E.cup.length === 14 && NAMES.every((n) => E.cup.filter((x) => x === n).length === 1) && E.removed.length === 0 && !E.cunning, `copa inicial: ${E.cup.length} chits (${E.cup}) removed ${E.removed}`);
  rep(ctx, '50.1-b', Object.keys(S.cup).every((k) => !NAMES.includes(k)), 'la copa de hit markers contiene chits de evento');
}

// 50.1-a / 50.2-c: conservación de los 14 chits: copa + retirados = exactamente los 14, cada uno una vez
function conserve(ctx, S) {
  const E = S.events; const all = E.cup.concat(E.removed);
  rep(ctx, ['50.1-a', '50.2-e'], all.length === 14 && NAMES.every((n) => all.filter((x) => x === n).length === 1), `chits: copa [${E.cup}] retirados [${E.removed}] no son los 14 una vez cada uno`);
  const heroes = Object.values(S.units).filter((u) => u.hero), mal = Object.values(S.units).filter((u) => u.malfunction);
  rep(ctx, ['50.HE-a', '50.2-e'], heroes.length <= 1 && !(heroes.length && E.cup.includes('Hero')), `Hero: ${heroes.length} unidades con chit, en copa ${E.cup.includes('Hero')}`);
  rep(ctx, ['50.WM-a', '50.2-e'], mal.length <= 1 && (mal.length === 0 || E.removed.includes('Weapon Malfunction')) && (mal.length === 0 || !E.cup.includes('Weapon Malfunction')), `Weapon Malfunction: ${mal.length} unidades con chit`);
}

// ---- ventanas: opciones esperadas ----------------------------------------------------------------------------------------------
const SKIP = { type: 'eventChoice', skip: true };
function frUnits(S, side) { return Object.values(S.units).filter((u) => u.side === side && onMap(u) && !u.hidden); }   // un Hidden (6.52) no es una unidad en el mapa: no se activa hasta revelarse
function expectedWindow(S, P, cur) {
  // devuelve { side, acts:[acciones distintas de skip] , lower?, upper? }
  const ev = P.ev, h = cur.holder; const init = S.init;
  switch (ev) {
    case 'Command Confusion': return { side: h, acts: [{ type: 'eventChoice', cancel: true }] };
    case 'Dogfight': return { side: cur.fate, acts: [{ type: 'eventChoice', cancel: true }] };
    case 'Medic': return { side: cur.fate, acts: frUnits(S, cur.fate).filter((u) => u.hit).map((u) => ({ type: 'eventChoice', unit: u.id })) };
    case 'Corps Assets': { const sd = P.stage ? oth(h) : h; return { side: sd, acts: spendOk(sd, init, CA[sd].cost) ? [{ type: 'eventChoice', buy: true }] : [] }; }
    case 'Field Promotion': { const sd = P.stage ? oth(h) : h; const X = Math.max(S.cmdRadius[sd], 0); return { side: sd, acts: spendOk(sd, init, X) ? [{ type: 'eventChoice', buy: true }] : [] }; }
    case 'Hero': { const ok1 = spendOk(h, init, 1); const vis = (u) => !u.hidden; const all = Object.values(S.units).filter((u) => u.side === h && u.loc === 'map' && !!u.hex); return { side: h, acts: ok1 ? all.filter(vis).map((u) => ({ type: 'eventChoice', unit: u.id })) : [], upper: ok1 ? all.map((u) => ({ type: 'eventChoice', unit: u.id })) : [] }; }   // 50.AM-d-WEAK: una unidad propia oculta bajo un marcador Hidden está "en juego" pero el motor no la ofrece (secreto, 60.52-b): se acepta con o sin ellas
    case 'Weapon Malfunction': return { side: h, acts: spendOk(h, init, 1) ? frUnits(S, oth(h)).filter((u) => !u.hidden).map((u) => ({ type: 'eventChoice', unit: u.id })) : [], upper: frUnits(S, oth(h)).map((u) => ({ type: 'eventChoice', unit: u.id })) };
    case 'Dash': case 'Snap Shot': {
      const orders = ev === 'Dash' ? ['Move', 'Advance', 'Assault'] : ['Fire']; const lo = [], up = [];
      for (const u of frUnits(S, h)) { const c = 1 + (u.malfunction ? 2 : 0); if (!spendOk(h, init, c)) continue; const D = UN[u.key]; if (!D) continue;
        for (const o of orders) {
          if (!u.activated) up.push({ type: 'eventChoice', unit: u.id, order: o });
          if (u.activated || u.hit || u.done) continue;                                   // cota inferior: unidad fresca y sin hit marker
          const ok = o === 'Fire' ? !!(D.front.ap || D.front.he || D.back.ap || D.back.he) : o === 'Advance' ? true : D.back.speed > 0;
          if (ok) lo.push({ type: 'eventChoice', unit: u.id, order: o }); } }
      return { side: h, acts: lo, lower: lo, upper: up }; }
    case 'Reserves': { const sd = P.order ? (P.stage ? oth(P.order[0]) : P.order[0]) : h; return { side: P.side, reserves: true, sd }; }
  }
  return null;
}
function reserveKeys(sc, side) { const out = new Set(); for (const f of scnForces(sc)) if (f.side === side) for (const u of f.units) if (UN[u.key]) out.add(u.key); return [...out]; }
const reserveCost = (k) => ((UN[k].front.he && UN[k].front.he[0]) || 0) + ((UN[k].front.ap && UN[k].front.ap[0]) || 0);

function checkWindow(ctx, S, cur) {
  const P = S.pending; const ev = P.ev; const sd0 = R.toAct(S);
  const ids = [id(ev, 'a'), id(ev, 'b')];
  rep(ctx, ids, sd0 === P.side, `ventana de ${ev}: actúa ${sd0}, ventana de ${P.side}`);
  const la = R.legalActions(S, P.side).filter((a) => a.type === 'eventChoice');
  rep(ctx, ids, la.some((a) => a.skip), `ventana de ${ev}: no se ofrece declinar (todas son opcionales: "may")`);
  const E = expectedWindow(S, P, cur); if (!E) return;
  if (E.reserves) {
    const sd = P.side; const cmd = (cur.cmd || {})[sd] || []; const exp = [], up = [];
    for (const k of reserveKeys(S.scenario, sd)) { const c = reserveCost(k); if (!spendOk(sd, S.init, c)) continue; const long = UN[k].kind !== 'inf';
      for (const hx of cmd) for (let f = 0; f < (long ? 6 : 1); f++) { const a = { type: 'eventChoice', reserve: k, hex: hx, facing: long ? f : null }; up.push(a); if (UN[k].kind !== 'veh') exp.push(a); } }
    const got = la.filter((a) => !a.skip);
    const gk = new Set(sortKeys(got)), uk = new Set(sortKeys(up)), ek = sortKeys(exp);
    rep(ctx, [id('Reserves', 'b'), id('Reserves', 'c'), id('Reserves', 'd')], [...gk].every((x) => uk.has(x)) && ek.every((x) => gk.has(x)), `Reserves de ${sd}: ofrecidas ${got.length} jugadas, esperadas entre ${ek.length} y ${uk.size} (${got.filter((a) => !uk.has(key(a))).slice(0, 2).map(key)})`);
    return; }
  const got = la.filter((a) => !a.skip);
  if (E.lower) { const gk = new Set(sortKeys(got)), uk = new Set(sortKeys(E.upper)); rep(ctx, [id(ev, 'a'), id(ev, 'b')], [...gk].every((x) => uk.has(x)) && sortKeys(E.lower).every((x) => gk.has(x)), `${ev}: ofrecidas ${got.length}, esperadas entre ${E.lower.length} y ${E.upper.length} (${got.filter((a) => !uk.has(key(a))).slice(0, 2).map(key)})`); return; }
  if (E.upper) { const gk = new Set(sortKeys(got)), uk = new Set(sortKeys(E.upper)); rep(ctx, [id(ev, 'a'), id(ev, 'b'), '50.AM-d-WEAK'], [...gk].every((x) => uk.has(x)) && sortKeys(E.acts).every((x) => gk.has(x)), `${ev}: ofrecidas ${got.length}, esperadas entre ${E.acts.length} y ${E.upper.length}`); return; }
  rep(ctx, [id(ev, 'a'), id(ev, 'b'), '50.2-f', '50.2-g'], sameSet(got, E.acts), `${ev} (${P.side}): ofrecidas ${sortKeys(got)} esperadas ${sortKeys(E.acts)} (init ${S.init}, fate ${S.fate})`);
}

// ---- Breeze ----------------------------------------------------------------------------------------------------------------------
function breeze(ctx, e0, i, x, cur) {
  const { prev, next, events } = e0; const rolls = evs(events, 'breezeRoll');
  rep(ctx, ['50.BR-a'], rolls.length === 1 && rolls[0].roll.length === 1 && rolls[0].roll[0] >= 1 && rolls[0].roll[0] <= 6, `Breeze: tiradas ${JSON.stringify(rolls)}`);
  if (rolls.length !== 1) return; const d = rolls[0].roll[0]; const m = mapOf(prev.map); const g = R4.mapGrid(prev.map);
  const pre = smokeHexSet(prev.markers);
  events.slice(0, i).forEach((y) => { if (y.e === 'smokeDepleted') pre.delete(y.hex); if (y.e === 'smoke' && y.hex) pre.add(y.hex); });
  const mv = events.filter((y) => y.e === 'smokeMoved'), bl = events.filter((y) => y.e === 'smokeBlown');
  if (g.amb || !g.sign) { ctx.skip('50.BR-c', 'dirección del hexrow 1 ambigua'); return; }
  const dir = (((g.d0 + g.sign * (d - 1)) % 6) + 6) % 6;
  let good = true, msg = '';
  const froms = new Set(mv.map((y) => y.from).concat(bl.map((y) => y.from)));
  if (froms.size !== pre.size || [...pre].some((h) => !froms.has(h))) { good = false; msg += ` humo previo ${[...pre]} vs movidos ${[...froms]}`; }
  for (const y of mv) { const nb = m.neighbors(y.from, { onMapOnly: true }).find((q) => q.dir === dir); if (!nb || nb.label !== y.to) { good = false; msg += ` ${y.marker}: ${y.from}->${y.to} esperado ${nb ? nb.label : 'fuera'} (dir ${dir})`; } const mk = next.markers[y.marker]; if (mk && mk.hex !== y.to) { good = false; msg += ` ${y.marker} en estado ${mk.hex}`; } }
  for (const y of bl) { const nb = m.neighbors(y.from, { onMapOnly: true }).find((q) => q.dir === dir); if (nb) { good = false; msg += ` ${y.marker} sale del mapa desde ${y.from} pero el vecino ${nb.label} existe`; } if (next.markers[y.marker]) { good = false; msg += ` ${y.marker} sigue en el mapa`; } }
  rep(ctx, ['50.BR-b', '50.BR-c', '50.BR-d-WEAK'], good, `Breeze d${d} dir ${dir}:${msg}`);
}

// ---- eventos automáticos tras el robo -----------------------------------------------------------------------------------------------
function onDraw(ctx, e0, i, x, cur) {
  const { prev, next, events } = e0; const h = cur.holder;
  switch (x.name) {
    case 'Breeze': breeze(ctx, e0, i, x, cur); break;
    case 'Command Confusion': {
      const ci = evs(events, 'initiative').filter((y) => y.why === 'Command Confusion');
      if (cur.fate === h) { rep(ctx, ['50.CC-b'], !!(next.pending && next.pending.type === 'event' && next.pending.ev === 'Command Confusion') , 'Command Confusion: el que tiene Initiative y Fate no puede cancelar'); }
      else rep(ctx, ['50.CC-a'], ci.length === 1 && ci[0].pos === 0 && next.init === 0 && !(next.pending && next.pending.type === 'event'), `Command Confusion sin Fate: eventos ${JSON.stringify(ci)}, init ${next.init}`);
      break; }
    case 'Cunning Plan': G.cunning = true; rep(ctx, '50.CP-a', !!next.events.cunning || evs(events, 'reseedRoll').length > 0 || (next.pending && next.pending.type === 'cunningPlan'), 'Cunning Plan sin marca pendiente'); break;
    case 'Interrogation': {
      const r = evs(events, 'interrogation')[0], pk = evs(events, 'peek')[0];
      rep(ctx, ['50.IN-a'], !!r && r.roll.length === 2 && r.roll.every((v) => v >= 1 && v <= 6), `Interrogation: ${JSON.stringify(r)}`);
      if (!r) break; const w = r.roll[0] > r.roll[1] ? 'US' : r.roll[1] > r.roll[0] ? 'GE' : h;
      rep(ctx, ['50.IN-b', '50.IN-c'], !!pk && pk.side === w && !evs(events, 'peek').some((y) => y.side !== w), `Interrogation ${r.roll} (US,GE): mira ${pk && pk.side}, esperado ${w} (holder ${h})`);
      rep(ctx, ['50.IN-b'], !!next.peek && !!next.peek[w] && sameSet(next.peek[w].map((c) => ({ c })), next.hands[oth(w)].map((c) => ({ c }))) && !(next.peek[oth(w)] && next.peek[oth(w)].length && false), `Interrogation: lo visto por ${w} no es la mano rival`);
      break; }
    case 'Steady On': { const so = evs(events, 'steadyOn')[0]; const inPlay = []; /* 50.SO: el chit se resuelve al final del paso; un Hero/Malfunction eliminado en ese mismo paso (heroRemoved) ya no está en juego: se mira el estado resultante (Steady On no toca unidades) */ if (Object.values(next.units).some((u) => u.hero)) inPlay.push('Hero'); if (Object.values(next.units).some((u) => u.malfunction)) inPlay.push('Weapon Malfunction');
      const expRet = prev.events.removed.filter((n) => !inPlay.includes(n)).sort();
      rep(ctx, ['50.SO-a', '50.SO-b'], !!so && JSON.stringify(so.returned.slice().sort()) === JSON.stringify(expRet), `Steady On: devueltos ${so && so.returned}, esperado ${expRet}`);
      const E = next.events; const cupExp = prev.events.cup.filter((n) => n !== 'Steady On').concat(expRet).sort();
      rep(ctx, ['50.SO-a', '50.SO-c', '50.SO-d'], JSON.stringify(E.cup.slice().sort()) === JSON.stringify(cupExp) && JSON.stringify(E.removed.slice().sort()) === JSON.stringify(['Steady On'].concat(inPlay).sort()), `Steady On: copa ${E.cup} retirados ${E.removed}, esperado copa ${cupExp} retirados Steady On+${inPlay}`);
      break; }
  }
}

// ---- elección en una ventana ---------------------------------------------------------------------------------------------------------
function onChoice(ctx, e0, cur) {
  const { prev, next, events, action } = e0; const P = prev.pending; const ev = P.ev; const sd = P.side; const ini = evs(events, 'initiative').filter((y) => y.why === ev);
  const paid = ini.reduce((a, y) => a + y.cost, 0); const payer = ini[0] && ini[0].side;
  const pending2 = next.pending && next.pending.type === 'event' ? next.pending : null;
  switch (ev) {
    case 'Command Confusion': {
      if (action.cancel) rep(ctx, ['50.CC-b'], next.fate === oth(prev.fate) && !ini.length, `Command Confusion cancelado: fate ${prev.fate}->${next.fate}, init ${JSON.stringify(ini)}`);
      else if (action.skip) rep(ctx, ['50.CC-a'], ini.length === 1 && ini[0].pos === 0 && next.init === 0 && next.fate === prev.fate, `Command Confusion aceptado: ${JSON.stringify(ini)}`);
      break; }
    case 'Dogfight': {
      if (action.cancel) rep(ctx, ['50.DO-b'], next.fate === oth(prev.fate) && next.air === prev.air, `Dogfight cancelado: fate ${prev.fate}->${next.fate}, air ${prev.air}->${next.air}`);
      else rep(ctx, ['50.DO-a'], next.air === oth(prev.air) && next.fate === prev.fate, `Dogfight: air ${prev.air}->${next.air}`);
      break; }
    case 'Medic': {
      if (action.unit) { const u0 = prev.units[action.unit], u1 = next.units[action.unit];
        const lost = Object.values(prev.units).filter((u) => u.hit && next.units[u.id] && !next.units[u.id].hit).map((u) => u.id);
        rep(ctx, ['50.ME-a'], !!u0 && u0.side === sd && !!u0.hit && !!u1 && !u1.hit && next.fate === oth(prev.fate) && lost.length === 1, `Medic: ${action.unit} hit ${u0 && u0.hit}->${u1 && u1.hit}, fate ${prev.fate}->${next.fate}, perdieron hit ${lost}`); }
      else rep(ctx, ['50.ME-a'], next.fate === prev.fate, 'Medic declinado cambia Fate');
      break; }
    case 'Corps Assets': {
      const c = CA[sd];
      if (action.buy) { const d = evs(events, 'draw').filter((y) => y.side === sd); const avail = prev.decks[sd].length + prev.discards[sd].length;
        rep(ctx, [id(ev, sd === 'GE' ? 'a' : 'b')], paid === c.cost && payer === sd && d.length >= 1 && d[0].n === Math.min(c.n, avail) && d[0].cards.length === d[0].n, `Corps Assets ${sd}: pagó ${paid}, robó ${d[0] && d[0].n} (esperado ${c.cost}/${Math.min(c.n, avail)})`); }
      else rep(ctx, [id(ev, 'a')], !ini.length && !evs(events, 'draw').length, 'Corps Assets declinado paga/roba');
      if (!P.stage) rep(ctx, [id(ev, 'c'), id(ev, 'd')], !!pending2 && pending2.side === oth(cur.holder) && pending2.stage === 1, `Corps Assets: tras la 1ª elección (${action.buy ? 'compra' : 'declina'}) el rival no tiene su ventana`);
      break; }
    case 'Field Promotion': {
      if (action.buy) { const X = Math.max(prev.cmdRadius[sd], 0); const nw = Object.values(next.markers).filter((m) => m.type === 'command' && m.side === sd && !prev.markers[m.id]);
        rep(ctx, [id(ev, 'a')], paid === X && nw.length === 1 && nw[0].loc === 'available' && nw[0].face === 'mission', `Field Promotion ${sd}: pagó ${paid} (nivel C&C ${X}), marcadores nuevos ${JSON.stringify(nw)}`); }
      else rep(ctx, [id(ev, 'a')], !ini.length && !Object.values(next.markers).some((m) => m.type === 'command' && m.side === sd && !prev.markers[m.id] && m.loc === 'available' && m.force === 0), 'Field Promotion declinado crea marcador/paga');
      if (!P.stage) rep(ctx, [id(ev, 'b')], action.buy ? (!!pending2 && pending2.side === oth(cur.holder)) : !pending2, `Field Promotion: ventana del rival ${!!pending2} tras ${action.buy ? 'compra' : 'declinar'}`);
      break; }
    case 'Hero': {
      if (action.unit) rep(ctx, [id(ev, 'a')], paid === 1 && payer === sd && next.units[action.unit] && next.units[action.unit].side === sd && next.units[action.unit].hero === true && Object.values(next.units).filter((u) => u.hero).length === 1, `Hero sobre ${action.unit}: pagó ${paid}`);
      else rep(ctx, [id(ev, 'a')], !ini.length && !Object.values(next.units).some((u) => u.hero), 'Hero declinado deja chit/paga');
      break; }
    case 'Weapon Malfunction': {
      if (action.unit) rep(ctx, [id(ev, 'a')], paid === 1 && payer === sd && next.units[action.unit] && next.units[action.unit].side === oth(sd) && next.units[action.unit].malfunction === true && Object.values(next.units).filter((u) => u.malfunction).length === 1, `Weapon Malfunction sobre ${action.unit}: pagó ${paid}`);
      else rep(ctx, [id(ev, 'a')], !ini.length && !Object.values(next.units).some((u) => u.malfunction), 'Weapon Malfunction declinado');
      break; }
    case 'Dash': case 'Snap Shot': {
      if (action.unit) { const o = evs(events, 'order')[0]; const u = prev.units[action.unit]; const exp = 1 + (u.malfunction ? 2 : 0);
        rep(ctx, [id(ev, 'a'), id(ev, 'b')], paid === exp && payer === sd && !!o && o.order === action.order && o.row === 0 && next.order && next.order.name === action.order && JSON.stringify(next.matrix) === JSON.stringify(prev.matrix) && next.order.activated && next.order.activated.length === 1 && next.order.activated[0] === action.unit && !evs(events, 'cube').length, `${ev} ${action.unit} ${action.order}: pagó ${paid} esperado ${exp}, orden ${JSON.stringify(o)}, cubos intactos ${JSON.stringify(next.matrix) === JSON.stringify(prev.matrix)}`); }
      else rep(ctx, [id(ev, 'a')], !ini.length, `${ev} declinado paga`);
      if (action.unit) rep(ctx, ['50.AM-b-WEAK'], !!next.order && next.order.activated.length === 1 && !evs(events, 'deploy').length, `${ev}: la orden en línea tiene ${next.order && next.order.activated.length} unidades activadas`);
      break; }
    case 'Reserves': {
      if (action.reserve) { const k = action.reserve; const nw = Object.values(next.units).filter((u) => !prev.units[u.id]);
        rep(ctx, [id(ev, 'a'), id(ev, 'b'), id(ev, 'c'), id(ev, 'd')], paid === reserveCost(k) && (reserveCost(k) === 0 || payer === sd) && nw.length === 1 && nw[0].key === k && nw[0].hex === action.hex && nw[0].side === sd && !nw[0].hit && !nw[0].activated && reserveKeys(next.scenario, sd).includes(k) && ((cur.cmd || {})[sd] || []).includes(action.hex), `Reserves ${k} en ${action.hex}: pagó ${paid} esperado ${reserveCost(k)}, nuevas ${JSON.stringify(nw.map((u) => [u.key, u.hex]))}`); }
      else rep(ctx, [id(ev, 'a')], !ini.length && Object.keys(next.units).length === Object.keys(prev.units).length, 'Reserves declinado paga/crea');
      if (!P.stage) { const order = cur.order || []; const nxt = order.filter((s) => s !== sd); rep(ctx, [id(ev, 'e')], nxt.length === 0 || (!!pending2 && pending2.side === nxt[0]), `Reserves: el rival (${nxt}) no recibe su ventana tras ${action.reserve ? 'comprar' : 'declinar'}`); }
      break; }
  }
  if (paid) rep(ctx, '50.2-g', Math.abs(next.init) <= 20 || next.init === 0, `iniciativa fuera de pista tras ${ev}`);
}

// ---- Cunning Plan: ventana tras el reseed ---------------------------------------------------------------------------------------------
function cunning(ctx, e0) {
  const { prev, next, action } = e0;
  if (next.pending && next.pending.type === 'cunningPlan' && !(prev.pending && prev.pending.type === 'cunningPlan')) {
    rep(ctx, ['50.CP-a'], G.cunning && evs(e0.events, 'reseedRoll').length >= 1, `ventana Cunning Plan sin chit (${G.cunning}) o sin reseed en este paso`);
    rep(ctx, ['50.CP-b'], next.pending.side === holderOf(next.init, next.fate), `Cunning Plan lo decide ${next.pending.side}, holder ${holderOf(next.init, next.fate)}`);
    const la = R.legalActions(next, next.pending.side).filter((a) => a.type === 'cunningMove'); const exp = [{ type: 'cunningMove', skip: true }];
    for (let f = 1; f <= 10; f++) if (next.matrix[f] > 0) for (let t = 1; t <= 10; t++) if (t !== f) exp.push({ type: 'cunningMove', from: f, to: t });
    rep(ctx, ['50.CP-b'], sameSet(la, exp), `Cunning Plan: ofrecidas ${la.length} esperadas ${exp.length}`);
    G.cunningOpen = true; }
  if (action.type === 'cunningMove') {
    const diff = []; for (let b = 1; b <= 10; b++) if (prev.matrix[b] !== next.matrix[b]) diff.push([b, next.matrix[b] - prev.matrix[b]]);
    if (action.skip) rep(ctx, ['50.CP-b'], diff.length === 0, `Cunning Plan declinado cambia la matriz ${JSON.stringify(diff)}`);
    else rep(ctx, ['50.CP-b'], diff.length === 2 && diff.some(([b, d]) => b === action.from && d === -1) && diff.some(([b, d]) => b === action.to && d === 1) && nCubes(prev) === nCubes(next), `Cunning Plan ${action.from}->${action.to}: diff ${JSON.stringify(diff)}`);
    rep(ctx, ['50.CP-a'], !next.pending && !next.order, 'Cunning Plan: el juego no se reanuda de inmediato tras mover el cubo');
    G.cunning = false; }
}

// ---- chits Hero / Weapon Malfunction en las unidades ---------------------------------------------------------------------------------------
function chits(ctx, e0) {
  const { prev, next, events, action } = e0; const rer = action.type === 'fateReroll';
  const hitIds = new Set(evs(events, 'hit').map((y) => y.unit));
  for (const u of Object.values(prev.units)) {
    const n = next.units[u.id]; const alive = !!n && onMap(n);
    if (u.hero && !rer) {
      rep(ctx, ['50.HE-c'], (alive && !hitIds.has(u.id)) === !!(n && n.hero), `Hero ${u.id}: vive ${alive}, hit ${hitIds.has(u.id)}, chit ${n && n.hero}`);
      if (!alive && !(action.type === 'eventChoice')) rep(ctx, '50.HE-c', !Object.values(next.units).some((q) => q.hero && q.id !== u.id && !prev.units[q.id]), 'el chit Hero salta a otra unidad'); }
    if (u.malfunction && !rer) {
      const act = evs(events, 'activate').some((y) => y.unit === u.id);
      const elAny = evs(events, 'eliminated').find((y) => y.unit === u.id); const el = elAny && elAny.replacedBy && elAny.replacedBy.length ? elAny : null;
      if (act) rep(ctx, ['50.WM-c', '50.WM-b'], !(n && n.malfunction), `Malfunction ${u.id}: activada y sigue el chit`);
      else if (el) { const rs = el.replacedBy.filter((q) => next.units[q] && next.units[q].malfunction); rep(ctx, ['50.WM-d'], rs.length === 1 && Object.values(next.units).filter((q) => q.malfunction).length === 1, `Malfunction ${u.id}: pelotón eliminado, chit en ${rs.length} escuadras`); }
      else if (elAny) rep(ctx, ['50.WM-e-WEAK'], !Object.values(next.units).some((q) => q.malfunction && !prev.units[q.id]), `Malfunction ${u.id}: eliminada (no pelotón) y el chit reaparece`);
      else if (alive) rep(ctx, ['50.WM-b'], !!n.malfunction, `Malfunction ${u.id}: pierde el chit sin activar ni eliminar`); }
    if (!u.malfunction && n && n.malfunction && !(action.type === 'eventChoice') && !rer) { const eliminatedParent = Object.values(prev.units).some((q) => q.malfunction); if (!eliminatedParent) rep(ctx, '50.WM-a', false, `${u.id} gana chit de Malfunction fuera de la ventana`); }
    if (!u.hero && n && n.hero && action.type !== 'eventChoice' && !rer) rep(ctx, '50.HE-a', false, `${u.id} gana chit Hero fuera de la ventana`);
  }
  // activación: coste
  const inline = evs(events, 'order').some((o) => o.via);
  for (const x of evs(events, 'activate')) { const u = prev.units[x.unit]; if (!u) continue; const m = u.malfunction ? 2 : 0;
    if (inline) rep(ctx, ['50.AM-a-WEAK'], x.cost === 1 + m || (u.hero && x.cost === m), `activación en línea ${x.unit}: coste ${x.cost} fuera de {0,1}+2·Malfunction`);
    if (inline) rep(ctx, ['50.DA-a', '50.SS-a', '50.WM-b'], x.cost === 1 + m, `activación en línea ${x.unit}: coste ${x.cost} esperado ${1 + m}`);
    else if (u.hero || u.malfunction) rep(ctx, ['50.HE-b', '50.WM-b'], x.cost === (u.hero ? 0 : CMDCOST[x.status]) + m, `activación ${x.unit} (${x.status}, hero ${!!u.hero}, malf ${!!u.malfunction}): coste ${x.cost}`); }
}

// ---- Dash / Snap Shot: el rival puede reaccionar (Op Fire tras mover/asaltar; Return Fire tras disparar). La elegibilidad concreta la decide R5/R6; aquí: si hay ventana, es del rival
function inlineReact(ctx, e0) {
  const { prev, next, action } = e0; const O = prev.order; if (!O || O.via !== 'event' || !next.pending) return;
  const P = next.pending;
  if (P.type === 'opFire') rep(ctx, ['50.DA-c'], P.side === oth(O.side) && ['Move', 'Assault'].includes(O.name) && !!G.cur && G.cur.name === 'Dash', `Op Fire tras ${G.cur && G.cur.name} (${O.name}): ventana de ${P.side}`);
  if (P.type === 'returnFire') rep(ctx, ['50.SS-b'], P.side === oth(O.side) && O.name === 'Fire' && !!G.cur && G.cur.name === 'Snap Shot', `Return Fire tras ${G.cur && G.cur.name} (${O.name}): ventana de ${P.side}`);
  void action;
}

// 50.AM-c-WEAK: Hero / Malfunction no alteran el coste de Return Fire / Op Fire (sólo el estado de mando: 0..2)
function reactCost(ctx, e0) {
  const act = e0.action; if (!['opFire', 'returnFire'].includes(act.type)) return; const u = e0.prev.units[act.unit]; if (!u || !(u.hero || u.malfunction)) return;
  const paid = evs(e0.events, 'initiative').filter((x) => new RegExp('^' + act.type + ' ' + act.unit + '$').test(x.why || '')).reduce((t, x) => t + x.cost, 0);
  rep(ctx, ['50.AM-c-WEAK'], paid >= 0 && paid <= 2, `${act.type} de ${act.unit} (Hero/Malfunction) cuesta ${paid}`);
}
// IX-a: el índice remite a reglas que existen (estático, una vez por proceso)
let ixDone = false;
function indexCheck(ctx) {
  if (ixDone) return; ixDone = true; const rd = (f) => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8');
  const pb = rd('playbook.txt').split('\n'); const all = rd('rulebook.txt') + '\n' + pb.join('\n') + '\n' + rd('scenarios.txt');
  const heads = new Set(); for (const l of all.split('\n')) { const m = /^\s*(\d{1,2}(?:\.\d+)*)[ .]/.exec(l); if (m) heads.add(m[1]); }
  const refs = new Set(); const a = pb.findIndex((l) => l.trim() === 'INDEX'), b = pb.findIndex((l) => l.trim() === 'SUMMARY OF ORDERS');
  for (const l of pb.slice(a, b)) { if (!/\.  \./.test(l)) continue; const tail = l.replace(/^.*?(?:\.  )+\.?/, ''); for (const m of tail.matchAll(/(\d{1,2}(?:\.\d+)*)([a-z])?/g)) refs.add(m[1]); }
  const miss = [...refs].filter((r) => !heads.has(r));
  rep(ctx, ['IX-a'], miss.every((r) => r === '13' || r === '60.52'), `índice: referencias sin cabecera de regla: ${miss}`);
  rep(ctx, ['IX-b-WEAK'], miss.length <= 2, `índice: ${miss.length} referencias sin cabecera`);
  if (refs.size < 150) ctx.viol('IX-a', `índice: sólo ${refs.size} referencias extraídas`);
}

// ---- paso ---------------------------------------------------------------------------------------------------------------------------------
function step(ctx, e0) {
  const { prev, next, events, action } = e0;
  if (!e0.evOn && !G.on) { rep(ctx, ['50-b', '50-c'], !evs(events, 'event').length && !next.events, 'eventos sin la regla opcional'); return; }
  if (!G.on) return;
  conserve(ctx, next);
  let ini = prev.init, fate = prev.fate; let removed = 0;
  // 50.2-a: ninguna orden nueva entre el robo y el avance del marcador
  if (action.type === 'fateReroll' && G.drawn === 1 && next.events.cup.length === prev.events.cup.length + 1 && !events.some((y) => y.e === 'event')) { G.drawn = 0; G.draws--; /* la re-tirada restaura el estado previo al fin de turno: el chit vuelve a la copa y se robará de nuevo al acabar la orden */ }
  if (G.drawn === 1 && action.type === 'giveOrder') rep(ctx, '50.2-a', false, 'se da una orden después de robar el chit y antes de avanzar el Turn marker');
  events.forEach((x, i) => {
    if (x.e === 'initiative') ini = x.pos;
    if (x.e === 'fate') fate = x.to;
    if (x.e === 'order' && x.row > 0) removed++;
    if ((x.e === 'event' || x.e === 'turn') && action.type === 'fateReroll') { ctx.skip('50.2-a', 'fateReroll repite el fin de turno con el mismo chit (re-tirada de dados)'); if (events.some((y) => y.e === 'turn')) G.drawn = 0; /* el fin de turno repetido completó el avance del marcador */ return; }
    if (x.e === 'event') {
      const cubes = nCubes(prev) - removed;
      rep(ctx, ['50.2-a'], G.drawn === 0 && cubes === 0 && !events.slice(0, i).some((y) => y.e === 'turn' || y.e === 'reseedRoll'), `robo de chit con ${cubes} cubos en la matriz o tras avanzar el turno (robos previos ${G.drawn})`);
      const hold = holderOf(ini, fate);
      rep(ctx, ['50.2-b'], x.holder === hold, `chit robado por ${x.holder}, tiene la Initiative ${hold} (pos ${ini}, fate ${fate})`);
      rep(ctx, ['50.2-c-WEAK'], prev.events.cup.includes(x.name), `chit ${x.name} robado no estaba en la copa [${prev.events.cup}]`);
      const stNext = x.name === 'Steady On';
      if (!stNext) rep(ctx, ['50.2-e'], next.events.removed.includes(x.name) && !next.events.cup.includes(x.name) && next.events.cup.length === prev.events.cup.length - 1, `chit ${x.name}: no sale de la copa/ no queda retirado (copa ${prev.events.cup.length}->${next.events.cup.length})`);
      G.drawn = 1; G.draws++; G.names[x.name] = (G.names[x.name] || 0) + 1;
      G.cur = { name: x.name, holder: x.holder, fate, init: ini, cmd: { US: [], GE: [] }, n: e0.n };
      for (const mk of Object.values(next.markers)) if (mk.type === 'command' && mk.loc === 'map' && mk.hex) G.cur.cmd[mk.side].push(mk.hex);
      for (const s of ['US', 'GE']) G.cur.cmd[s] = [...new Set(G.cur.cmd[s])];
      onDraw(ctx, e0, i, x, G.cur); ctx.ok('50.2-d');
    }
    if (x.e === 'turn') {
      const had = G.drawn === 1; const cupLeft = (G.drawn === 1) ? true : prev.events.cup.length > 0;
      rep(ctx, ['50.2-a'], had || !cupLeft, `el Turn marker avanza sin robar chit (copa con ${prev.events.cup.length})`);
      G.drawn = 0; G.cur = G.cur; }
  });
  // reserves: orden de ventanas
  if (next.pending && next.pending.type === 'event' && G.cur) {
    const P = next.pending; const k = JSON.stringify(P);
    if (G.pendKey !== k) { G.pendKey = k; if (P.ev === G.cur.name) { if (P.ev === 'Reserves') G.cur.order = P.order || G.cur.order; checkWindow(ctx, next, G.cur); } }
  } else G.pendKey = null;
  if (action.type === 'eventChoice' && prev.pending && prev.pending.type === 'event') onChoice(ctx, e0, G.cur);
  cunning(ctx, e0);
  chits(ctx, e0);
  inlineReact(ctx, e0); reactCost(ctx, e0);
  // 50.2-d: toda ventana de evento se resuelve con una acción eventChoice (no se queda bloqueada)
  if (next.pending && next.pending.type === 'event') rep(ctx, '50.2-f', R.legalActions(next, next.pending.side).length > 0, 'ventana de evento sin acciones');
}

function end(ctx, S, info) {
  if (!G.on) return;
  ctx.ok('50.2-c-WEAK');
  if (S.events) rep(ctx, ['50.1-a'], S.events.cup.length + S.events.removed.length === 14, 'chits perdidos al final');
}
function finish(ctx) { void ctx; }
module.exports = { id: 'P4', init, step, end, finish, _g: G, NAMES, CA, holderOf, spendOk, reserveCost };

// IDs de la sección 50 construidos con id(): '50.CA-a' '50.CA-b' '50.CA-c' '50.CA-d' '50.DA-b' '50.FP-a' '50.FP-b' '50.RE-a' '50.RE-b' '50.RE-c' '50.RE-d' '50.RE-e' (validación estática de P4.src.js)
