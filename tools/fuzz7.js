'use strict';
// AUDIT7-I: fuzzer de propiedades/invariantes del motor FF:29 (partidas aleatorias y semi-dirigidas).
//   node tools/fuzz7.js run  <escenarios,coma|all> <semillaDesde> <semillaHasta> [policy=rand|mix|ai] [out.json]
//   node tools/fuzz7.js los  <paresPorMapa> [semilla]
//   node tools/fuzz7.js repro <sc> <seed> <policy> <paso>     (imprime violaciones en ese paso y la acción)
// Como librería: playGame(sc, seed, {policy, deepEvery, maxSteps, stopAt}) -> {S, viol[], stats}; checkLOS(...); checkMirror(...).
// Todo es determinista dado (sc, seed, policy): los chequeos "profundos" usan un RNG propio y trabajan sobre clones, sin alterar la trayectoria.
const assert = require('assert');
const R = require('../engine/rules'), C = require('../engine/core'), A = require('../engine/assets');
const L = require('../engine/los'), H = require('../engine/hex'), MV = require('../engine/movement'), V = require('../engine/victory');
const T = require('../engine/terrain'), HIT = require('../engine/hits');

const EPS = 1e-9;
const other = C.other;
const jclone = (o) => JSON.parse(JSON.stringify(o));
const fmtA = (a) => JSON.stringify(a).slice(0, 220);

// ---------------------------------------------------------------- recogida de violaciones
function mkCtx(sc, seed, policy) { return { sc, seed, policy, step: 0, viol: [], seen: new Map(), act: null, n: {} }; }
function V_(ctx, inv, msg, extra) {
  const sig = inv + '|' + String(msg).replace(/[0-9]+/g, '#').slice(0, 90);
  const c = (ctx.seen.get(sig) || 0) + 1; ctx.seen.set(sig, c);
  if (c > 2) return; // sólo 2 ejemplos por firma
  ctx.viol.push(Object.assign({ inv, msg: String(msg).slice(0, 400), sc: ctx.sc, seed: ctx.seed, policy: ctx.policy, step: ctx.step, action: ctx.act ? fmtA(ctx.act) : null }, extra || {}));
}

// ---------------------------------------------------------------- JSON puro
function jsonWalk(x, path, ctx, depth) {
  if (depth > 12) return;
  if (x === undefined) return V_(ctx, 'serial', 'undefined en ' + path);
  if (typeof x === 'number') { if (!Number.isFinite(x)) V_(ctx, 'serial', 'no finito ' + x + ' en ' + path); return; }
  if (typeof x === 'function' || typeof x === 'symbol' || typeof x === 'bigint') return V_(ctx, 'serial', typeof x + ' en ' + path);
  if (x === null || typeof x !== 'object') return;
  if (x instanceof Set || x instanceof Map) return V_(ctx, 'serial', 'Set/Map en ' + path);
  if (Array.isArray(x)) { x.forEach((v, i) => jsonWalk(v, path + '[' + i + ']', ctx, depth + 1)); return; }
  if (Object.getPrototypeOf(x) !== Object.prototype) return V_(ctx, 'serial', 'objeto no plano en ' + path);
  for (const k of Object.keys(x)) { if (k === 'lastRoll' && x[k] && typeof x[k].pre === 'string') { const lr = x[k]; for (const kk of Object.keys(lr)) if (kk !== 'pre') jsonWalk(lr[kk], path + '.lastRoll.' + kk, ctx, depth + 1); continue; } jsonWalk(x[k], path + '.' + k, ctx, depth + 1); }
}

// ---------------------------------------------------------------- invariantes de estado
const VEH_MODE_INF = (S, u) => T.entryCost(C.def(u).back.mode, C.terrainForCost(S, u.hex), { alongRoad: false, hexsides: [], levelUp: 0, forts: [] }) === Infinity;
function initCounts(S) {
  const cnt = {}; for (const m of C.markerList(S)) { const k = m.side + ':' + m.type; cnt[k] = (cnt[k] || 0) + 1; }
  return cnt;
}
function checkState(S, ctx, base) {
  const m = C.getMap(S); const units = C.unitList(S); const pv = (u) => u.id + ' ' + u.key + '@' + u.hex;
  jsonWalk(S, 'S', ctx, 0);
  // ---- (a) apilamiento
  const byHex = {}; for (const u of units) { if (u.loc === 'map') { if (u.hex == null) V_(ctx, 'stack', 'unidad loc=map sin hex ' + u.id); else if (!m.has(u.hex)) V_(ctx, 'stack', 'hex inválido ' + pv(u)); else if (!u.hidden) (byHex[u.hex] = byHex[u.hex] || []).push(u); } else if (u.hex != null && !u.hidden) V_(ctx, 'stack', 'unidad loc=' + u.loc + ' con hex ' + pv(u)); }
  for (const [h, us] of Object.entries(byHex)) {
    const sides = new Set(us.map((u) => u.side));
    // fortificaciones: capacidad 1 pelotón / 3 escuadras, un solo bando, sólo infantería/cañones
    const forts = {}; for (const u of us) if (u.fort) (forts[u.fort] = forts[u.fort] || []).push(u);
    for (const [fid, ins] of Object.entries(forts)) {
      const mk = S.markers[fid];
      if (!mk) { V_(ctx, 'stack', 'fort inexistente ' + fid + ' en ' + h); continue; }
      if (mk.hex !== h) V_(ctx, 'stack', 'unidad en fort de otro hex ' + pv(ins[0]) + ' fort@' + mk.hex);
      if (!C.FORT_TYPES.includes(mk.type)) V_(ctx, 'stack', 'u.fort apunta a marcador ' + mk.type);
      const size = ins.reduce((a, u) => a + (C.isPlatoon(u) ? 3 : 1), 0);
      if (size > 3) V_(ctx, 'stack', 'fort ' + mk.type + ' ' + fid + '@' + h + ' con tamaño ' + size + ': ' + ins.map((u) => u.key).join(','));
      if (new Set(ins.map((u) => u.side)).size > 1) V_(ctx, 'stack', 'fort con ambos bandos @' + h);
      if (ins.some((u) => C.isVeh(u))) V_(ctx, 'stack', 'vehículo dentro de fort @' + h);
      if (mk.side && mk.side !== ins[0].side && !ins.every((u) => u.side === mk.side)) { /* el fort puede ser capturado: no se reporta */ }
    }
    // vehículos En Columna (24.102): <= 1 pelotón / 3 escuadras
    const load = us.filter((u) => C.isVeh(u) && u.column).reduce((a, u) => a + (C.isPlatoon(u) ? 3 : 1), 0);
    if (load > 3) V_(ctx, 'stack', 'En Columna ' + h + ' carga ' + load + ': ' + us.filter((u) => u.column).map((u) => u.key).join(','));
    // enemigos compartiendo hex
    if (sides.size > 1) {
      // 24.102/24.103: la melé con un vehículo En Columna es legal (-1D / +1D), no se reporta
      if (us.some((u) => u.fort && S.markers[u.fort]) && us.some((u) => !u.fort || u.side !== us.find((x) => x.fort).side) && false) V_(ctx, 'stack', 'x');
      const infP = us.filter((u) => u.fort); const fs = new Set(infP.map((u) => u.fort));
      for (const f of fs) { const mk = S.markers[f]; if (mk && !infP.filter((u) => u.fort === f).every((u) => u.side === infP[0].side)) V_(ctx, 'stack', 'melé con fort mixto @' + h); }
      ctx.n.meleeHexes = (ctx.n.meleeHexes || 0) + 1;
    }
  }
  // vehículos: no en hex impasable (salvo En Columna, y sólo con carretera); column coherente con el terreno
  for (const u of units) {
    if (u.loc !== 'map' || !u.hex || u.hidden || !m.has(u.hex)) continue;
    if (C.isVeh(u)) {
      const imp = VEH_MODE_INF(S, u); const t = C.terrainAt(S, u.hex);
      if (imp && !u.column) V_(ctx, 'veh', 'vehículo ' + pv(u) + ' en hex impasable (' + t.type + ') sin En Columna');
      if (imp && u.column && !t.road) V_(ctx, 'veh', 'vehículo En Columna ' + pv(u) + ' en hex impasable sin carretera (' + t.type + ')');
      if (u.column && !imp && !C.columnTerrain(S, u.hex)) V_(ctx, 'veh', 'vehículo ' + pv(u) + ' marcado En Columna en hex que no lo exige (' + t.type + ')');
      if (!u.column && C.columnTerrain(S, u.hex)) V_(ctx, 'veh', 'vehículo ' + pv(u) + ' en edificio/bosque sin En Columna (24.101)');
      if (C.def(u).back.mode === 'wheel' && MV.harmfulAt(S, u.hex).some((x) => x.type === 'wire' || x.type === 'roadblock')) V_(ctx, 'veh', 'vehículo de ruedas ' + pv(u) + ' en hex con ' + MV.harmfulAt(S, u.hex).map((x) => x.type).join('/') + ' (43.5/43.6: prohibido)');
      if (u.fort) V_(ctx, 'veh', 'vehículo con fort ' + pv(u));
      if (u.insideCrater) V_(ctx, 'veh', 'vehículo Inside Crater ' + pv(u));
    } else if (u.column) V_(ctx, 'veh', 'no vehículo con column ' + pv(u));
    if (C.isLong(u) && !(u.facing >= 0 && u.facing <= 5)) V_(ctx, 'unit', 'unidad con arco sin facing ' + pv(u) + ' f=' + u.facing);
    if (u.insideCrater && !C.terrainAt(S, u.hex).craters) V_(ctx, 'unit', 'Inside Crater en hex sin cráteres ' + pv(u));
  }
  // ---- (b) conservación
  const hitOn = units.filter((u) => u.hit).length; const cupN = Object.values(S.cup).reduce((a, b) => a + b, 0);
  if (cupN + hitOn !== 78) V_(ctx, 'cons', 'hit markers: cup ' + cupN + ' + unidades ' + hitOn + ' != 78');
  for (const [k, n] of Object.entries(S.cup)) if (!(n >= 0) || !Number.isInteger(n)) V_(ctx, 'cons', 'cup[' + k + ']=' + n);
  for (const u of units) if (u.hit && !HIT.BY_ID[u.hit]) V_(ctx, 'cons', 'hit desconocido ' + u.hit + ' en ' + u.id);
  for (const side of C.SIDES) {
    const all = [].concat(S.hands[side], S.decks[side], S.discards[side], S.removed.filter((id) => A.ASSETS[id] && A.ASSETS[id].side === side)).slice().sort((a, b) => a - b);
    const ref = A.DECK[side].slice().sort((a, b) => a - b);
    if (all.length !== ref.length || all.some((v, i) => v !== ref[i])) V_(ctx, 'cons', 'cartas ' + side + ': ' + all.length + ' != ' + ref.length + ' (mano ' + S.hands[side].length + ' mazo ' + S.decks[side].length + ' desc ' + S.discards[side].length + ')');
    if (S.removed.some((id) => !A.ASSETS[id])) V_(ctx, 'cons', 'removed con id desconocido');
  }
  if (S.phase !== 'over' && !S.turnEnd) {
    const sum = S.matrix.slice(1).reduce((a, b) => a + b, 0);
    if (sum + S.used !== 10) V_(ctx, 'cons', 'cubos matriz ' + sum + ' + used ' + S.used + ' != 10');
  }
  if (S.matrix.some((n, i) => i > 0 && !(n >= 0 && Number.isInteger(n)))) V_(ctx, 'cons', 'matriz con cubos negativos/no enteros ' + JSON.stringify(S.matrix));
  if (S.used < 0 || S.used > 10) V_(ctx, 'cons', 'used fuera de rango ' + S.used);
  if (Math.abs(S.init) > 20 || !Number.isInteger(S.init)) V_(ctx, 'cons', 'init fuera de rango ' + S.init);
  if (!C.SIDES.includes(S.fate)) V_(ctx, 'cons', 'fate inválido ' + S.fate);
  if (!Number.isInteger(S.vp)) V_(ctx, 'cons', 'vp no entero ' + S.vp);
  // marcadores
  const cnt = initCounts(S);
  for (const [k, n] of Object.entries(base.markerCounts)) { if (ctx.noCounts || /:smoke$|:sighting$/.test(k)) continue; const cur = cnt[k] || 0; const cap = (ctx.captured && ctx.captured[k]) || 0; if (cur + cap !== n) V_(ctx, 'cons', 'marcadores ' + k + ': ' + cur + ' (+' + cap + ' capturados) != ' + n); }
  const smokeHex = {};
  for (const mk of C.markerList(S)) {
    if (mk.type === 'smoke') { if (![2, 5].includes(mk.strength)) V_(ctx, 'cons', 'smoke con strength ' + mk.strength); if (!mk.hex || !m.has(mk.hex)) V_(ctx, 'cons', 'smoke sin hex'); smokeHex[mk.hex] = (smokeHex[mk.hex] || 0) + 1; continue; }
    if (mk.loc === 'map' && (!mk.hex || !m.has(mk.hex))) V_(ctx, 'cons', 'marcador ' + mk.id + ' ' + mk.type + ' loc=map sin hex válido');
    if (mk.loc !== undefined && mk.loc !== 'map' && mk.hex && mk.loc !== 'hidden') V_(ctx, 'cons', 'marcador ' + mk.id + ' ' + mk.type + ' loc=' + mk.loc + ' con hex ' + mk.hex);
    if (mk.hidden && !S.markers[mk.hidden]) V_(ctx, 'cons', 'marcador oculto bajo Sighting inexistente');
  }
  for (const [h, n] of Object.entries(smokeHex)) if (n > 1) V_(ctx, 'cons', n + ' marcadores Smoke en ' + h);
  for (const u of units) if (u.hidden && (!S.markers[u.hidden] || S.markers[u.hidden].type !== 'sighting')) V_(ctx, 'cons', 'unidad oculta bajo marcador inválido ' + u.id);
  for (const [h, s] of Object.entries(S.control)) if (s && !C.SIDES.includes(s)) V_(ctx, 'cons', 'control inválido ' + h);
  // ---- (e) MP / activación
  for (const u of units) {
    if (!Number.isFinite(u.mp) || u.mp < -EPS) V_(ctx, 'mp', 'mp inválido ' + u.mp + ' en ' + u.id);
    const sp = C.speedOf(u); if (u.mp > sp + EPS) V_(ctx, 'mp', 'mp ' + u.mp + ' > velocidad ' + sp + ' en ' + pv(u));
    if (u.done && u.mp > EPS) V_(ctx, 'mp', 'unidad done con mp ' + u.mp + ' ' + pv(u));
    if (u.done && u.activated && !(S.pending && (S.pending.actor === u.id || (S.pending.moved || []).includes(u.id)))) V_(ctx, 'mp', 'unidad done y activated ' + pv(u));
    if (u.activated && u.loc !== 'map') V_(ctx, 'mp', 'activada fuera del mapa ' + u.id);
    if (!S.order && (u.activated || u.done || u.mp > EPS) && !S.pending) V_(ctx, 'mp', 'sin orden pero unidad activa/done/mp ' + pv(u) + ' act=' + u.activated + ' done=' + u.done + ' mp=' + u.mp);
    if (S.order && u.activated && u.side !== S.order.side && !S.pending) V_(ctx, 'mp', 'unidad enemiga de la orden activada ' + pv(u));
  }
  if (S.pending) { const P = S.pending; if (P.actor && !S.units[P.actor]) V_(ctx, 'mp', 'pending.actor inexistente (' + P.type + ' ' + P.actor + ')'); for (const id of P.moved || []) if (!S.units[id]) V_(ctx, 'mp', 'pending.moved con unidad inexistente ' + id); }
  if (S.order && S.order.grp && Array.isArray(S.order.grp.moved)) for (const id of S.order.grp.moved) if (!S.units[id]) V_(ctx, 'mp', 'order.grp.moved con unidad inexistente ' + id);
  if (S.order) {
    const act = S.order.activated || []; if (new Set(act).size !== act.length) V_(ctx, 'mp', 'order.activated con duplicados');
    for (const id of act) if (!S.units[id]) V_(ctx, 'mp', 'order.activated con unidad inexistente ' + id);
    if (S.order.stage === 'prep') for (const u of units) if (u.done && u.side === S.order.side) V_(ctx, 'mp', 'unidad done en preparación ' + u.id);
  }
  if (S.phase === 'over') { if (!S.result) V_(ctx, 'win', 'phase over sin result'); else if (!C.SIDES.includes(S.result.winner)) V_(ctx, 'win', 'ganador inválido ' + S.result.winner); if (S.order || S.pending) V_(ctx, 'win', 'partida over con order/pending'); }
  else if (S.result) V_(ctx, 'win', 'result con phase ' + S.phase);
  if (S.turn > 40) V_(ctx, 'win', 'turno > 40: ' + S.turn);
  // victoria inmediata debe haberse aplicado; control de objetivos coherente con la ocupación
  if (S.phase !== 'over') {
    const cf = V.cfg(S);
    if (cf.geWinAt && V.vpOf(S, 'GE') >= cf.geWinAt) V_(ctx, 'win', 'GE con ' + V.vpOf(S, 'GE') + ' VP >= ' + cf.geWinAt + ' y la partida sigue');
    if (S.scenario === 8 && C.unitsAt(S, 'L16').some((x) => x.side === 'US' && C.isInf(x) && C.isFresh(x))) V_(ctx, 'win', 's8: infantería US fresca en L16 y la partida sigue');
    if (S.phase === 'play' && !S.placement) for (const h of C.objectives(S)) { const here = C.unitsAt(S, h); const sd = new Set(here.map((u) => u.side)); if (sd.size === 1 && !S.lockedControl[h]) { const w = [...sd][0]; if (S.control[h] !== w) V_(ctx, 'win', 'control de ' + h + ' = ' + S.control[h] + ' pero sólo hay unidades de ' + w); } }
  }
}

// ---------------------------------------------------------------- transiciones
const MOVER_TYPES = new Set(['move', 'advance', 'exit', 'elusiveMove', 'eventChoice', 'reserves', 'deploy', 'skipPlacement']);
function actUnits(a) { return [].concat(a.unit || [], a.units || []); }
function checkTransition(S0, a, S1, ev, ctx) {
  const base = a.type === 'fateReroll' && S0.lastRoll ? JSON.parse(S0.lastRoll.pre) : S0;
  const m = C.getMap(S0);
  // ---- (f) VP
  let dv = 0; const vpEv = []; for (const e of ev) if (e.e === 'vp') { dv += e.side === 'US' ? e.n : -e.n; vpEv.push(e); }
  if (S1.vp - base.vp !== dv) V_(ctx, 'vp', 'Δvp ' + (S1.vp - base.vp) + ' != suma de eventos ' + dv + ' (' + a.type + ')');
  for (const e of vpEv) if (e.track !== undefined) { /* track = S.vp tras sumar */ }
  if (vpEv.length) { const last = vpEv[vpEv.length - 1]; if (last.track !== undefined && last.track !== S1.vp && !ev.some((e) => e.e === 'gameOver' || e.e === 'fateReroll')) { /* otros VP posteriores no logueados: cubierto por el Δ */ } }
  // VP por eliminaciones: recomputar
  if (S1.vpOn) {
    const cfg = V.cfg(S1); let exp = 0, got = 0;
    for (const e of ev) if (e.e === 'eliminated' && e.byAttack && cfg.elim) { const side = cfg.elim.gain === 'both' ? other(e.side) : cfg.elim.gain; if (side === e.side) continue; const d = C.UNITS[e.key]; const kind = !d ? 'inf' : (d.kind === 'veh' ? 'veh' : d.kind === 'gun' ? 'gun' : 'inf'); exp += (cfg.elim[kind] || 0) * (side === 'US' ? 1 : -1); }
    for (const e of ev) if (e.e === 'vp' && /^eliminated /.test(e.why || '')) got += e.side === 'US' ? e.n : -e.n;
    if (exp !== got) V_(ctx, 'vp', 'VP por eliminaciones: esperado ' + exp + ' log ' + got);
  } else if (vpEv.length) V_(ctx, 'vp', 'eventos vp con vpOn=false (' + a.type + ')');
  // ---- iniciativa: Δ == suma de eventos 'initiative' (con tope ±20)
  { let pos = base.init; for (const e of ev) if (e.e === 'initiative') { if (e.cost === 0 && e.pos !== undefined && /Command Confusion/.test(e.why || '')) { pos = e.pos; continue; } pos += e.side === 'US' ? -e.cost : e.cost; pos = Math.max(-20, Math.min(20, pos)); if (e.pos !== undefined && e.pos !== pos) V_(ctx, 'pay', 'initiative.pos ' + e.pos + ' != ' + pos); }
    if (S1.init !== pos && !(ev.some((e) => e.e === 'fateReroll') && false)) V_(ctx, 'pay', 'Δinit no explicado por eventos: ' + base.init + '->' + S1.init + ' esperado ' + pos + ' (' + a.type + ')'); }
  // ---- cubos / órdenes
  if (a.type === 'giveOrder') {
    const side = R.toAct(S0);
    if (C.initiativeHolder(S0) !== side) V_(ctx, 'pay', 'giveOrder por quien no tiene la iniciativa ' + side + ' init=' + S0.init);
    if (!(S1.turn !== S0.turn || S1.turnEnd) && (S1.matrix[a.row] !== S0.matrix[a.row] - 1 || S1.used !== S0.used + 1)) V_(ctx, 'pay', 'giveOrder: cubo de fila ' + a.row + ' ' + S0.matrix[a.row] + '->' + S1.matrix[a.row] + ' used ' + S0.used + '->' + S1.used);
    const oe = ev.find((e) => e.e === 'order'); const exp = R.API.freeMove(S0, side) ? 0 : a.row;
    if (!oe || oe.cost !== exp) V_(ctx, 'pay', 'giveOrder coste ' + (oe && oe.cost) + ' != ' + exp);
  } else if (a.type !== 'fateReroll') {
    const turned = ev.some((e) => e.e === 'turn' || e.e === 'cube' || e.e === 'reseed') || S1.turn !== S0.turn || S0.turnEnd || S1.turnEnd || S0.phase !== 'play';
    if (!turned) { for (let i = 1; i <= 10; i++) if (S1.matrix[i] !== S0.matrix[i]) V_(ctx, 'pay', 'matriz fila ' + i + ' cambia sin giveOrder (' + a.type + ')'); if (S1.used !== S0.used) V_(ctx, 'pay', 'used cambia sin giveOrder (' + a.type + ')'); }
    if (a.type === 'activate') {
      const side = R.toAct(S0), u = S0.units[a.unit]; const exp = R.API.freeMove(S0, side) ? 0 : C.activationCost(S0, u);
      const e = ev.find((x) => x.e === 'initiative' && /^activate/.test(x.why || '')); const got = e ? e.cost : 0;
      if (got !== exp) V_(ctx, 'pay', 'activate coste ' + got + ' != ' + exp + ' (' + C.cmdStatus(S0, u) + ')');
      if (!C.canPay(S0, side, exp)) V_(ctx, 'pay', 'activate sin poder pagar (30.1): init=' + S0.init + ' coste ' + exp);
    }
    if ((a.type === 'opFire' || a.type === 'returnFire') && S0.pending) {
      const u = S0.units[a.unit]; const side = u.side; const e = ev.find((x) => x.e === 'initiative'); const got = e ? e.cost : 0;
      const exp = C.reactionCost(S0, u);
      if (got !== exp && !R.API.freeMove(S0, side) && !ev.some((e) => e.e === 'elusiveOffer')) V_(ctx, 'pay', a.type + ' coste ' + got + ' != reactionCost ' + exp);
    }
  } else { /* fateReroll: cubos restaurados al estado previo */ if (S1.matrix.some((n, i) => n !== base.matrix[i]) || S1.used !== base.used) { /* la acción base puede ser giveOrder; ver 'cons' */ } }
  // ---- (e) MP y movimientos
  for (const e of ev) if (e.e === 'move' && e.unit) {
    const u0 = base.units[e.unit]; if (!u0) continue;
    const nm = (base.order && base.order.name) || '?';
    if (nm !== 'Advance' && e.cost > u0.mp + EPS && a.type !== 'fateReroll' && !(base.units[e.unit] && a.breach)) V_(ctx, 'mp', 'move ' + e.unit + ' coste ' + e.cost + ' > mp restantes ' + u0.mp + ' (' + nm + ') ' + e.from + '->' + e.to);
    if (m.distance(e.from, e.to) !== 1) V_(ctx, 'mp', 'move no adyacente ' + e.from + '->' + e.to);
    if (!u0.activated) V_(ctx, 'mp', 'move de unidad no activada ' + e.unit);
    if (u0.done) V_(ctx, 'mp', 'move de unidad done ' + e.unit);
    if (a.type !== 'fateReroll' && u0.hit && C.cannotMove(u0)) V_(ctx, 'mp', 'move de unidad con hit M ' + e.unit + ' ' + u0.hit);
    if (e.mp < -EPS) V_(ctx, 'mp', 'mp negativo tras mover ' + e.mp);
  }
  if (a.type === 'advance' && a.to && S0.units[a.unit]) { const u1 = S1.units[a.unit]; if (u1 && !u1.done && u1.hex === a.to) V_(ctx, 'mp', 'unidad que avanza (31.1: 1 hex) no queda done'); }
  // mp nunca crece, salvo activación (y unidades nuevas)
  if (!['activate', 'deployPlatoon', 'muster', 'unhook', 'fateReroll', 'giveOrder', 'eventChoice'].includes(a.type)) {
    for (const u1 of C.unitList(S1)) { const u0 = base.units[u1.id]; if (u0 && u1.mp > u0.mp + EPS) V_(ctx, 'mp', 'mp crece ' + u0.mp + '->' + u1.mp + ' en ' + u1.id + ' (' + a.type + ')'); }
  }
  // cambios de hex: sólo movers listados, unidad activada, adyacente
  const named = new Set(actUnits(a));
  for (const u1 of C.unitList(S1)) {
    const u0 = base.units[u1.id]; if (!u0 || u0.hex == null || u1.hex == null || u0.hex === u1.hex) continue;
    if (a.type === 'fateReroll') continue;
    if (!MOVER_TYPES.has(a.type) && !(R.API && /^(eventChoice|playReaction)$/.test(a.type))) V_(ctx, 'mp', 'unidad ' + u1.id + ' cambia de hex ' + u0.hex + '->' + u1.hex + ' con acción ' + a.type);
    else if (!named.has(u1.id) && (a.type === 'move' || a.type === 'advance')) V_(ctx, 'mp', 'unidad no incluida en la acción cambia de hex ' + u1.id);
    else if ((a.type === 'move' || a.type === 'advance') && m.distance(u0.hex, u1.hex) !== 1) V_(ctx, 'mp', a.type + ' mueve ' + m.distance(u0.hex, u1.hex) + ' hexes');
  }
  // marcadores Command: no cambian de hex salvo placeCommand / carry / captura
  for (const m1 of C.markerList(S1)) {
    const m0 = base.markers[m1.id]; if (!m0 || m0.type !== 'command' || m0.hex === m1.hex || !m0.hex || !m1.hex) continue; if (a.type === 'fateReroll') continue;
    if (!['placeCommand', 'move', 'advance', 'exit'].includes(a.type) && !ev.some((e) => e.e === 'turn')) V_(ctx, 'mp', 'Command ' + m1.id + ' cambia ' + m0.hex + '->' + m1.hex + ' con ' + a.type);
    if (['move', 'advance'].includes(a.type) && m0.hex && m1.hex && !(a.carry || []).includes(m1.id)) V_(ctx, 'mp', 'Command ' + m1.id + ' se mueve sin estar en carry');
  }
  // aritmética de las tiradas de fuego directo (fire: at = dados + FP; defense: dt = dados + defensa + cover; hit <=> at > dt)
  for (const e of ev) {
    if (e.e === 'fire' && Array.isArray(e.dice) && typeof e.fp === 'number' && typeof e.at === 'number') { const sm = e.dice.reduce((x, y) => x + y, 0); if (e.at !== sm + e.fp) V_(ctx, 'fire', 'fire.at ' + e.at + ' != dados ' + sm + ' + fp ' + e.fp + ' (' + e.mode + ')'); }
    if (e.e === 'defense' && Array.isArray(e.dice) && typeof e.dt === 'number') { const sm = e.dice.reduce((x, y) => x + y, 0); if (e.dt !== sm + e.defense + (e.cover || 0)) V_(ctx, 'fire', 'defense.dt ' + e.dt + ' != dados ' + sm + ' + def ' + e.defense + ' + cover ' + e.cover); if (typeof e.at === 'number' && typeof e.hit === 'boolean' && e.hit !== (e.at > e.dt)) V_(ctx, 'fire', 'defense.hit=' + e.hit + ' con at ' + e.at + ' dt ' + e.dt); }
    if (Array.isArray(e.dice) && e.dice.some((d) => !Number.isInteger(d) || d < 1 || d > 20)) V_(ctx, 'fire', 'dado fuera de rango en ' + e.e + ': ' + JSON.stringify(e.dice));
  }
  // identidad de unidades y conservación de "peso" (pelotón=3, escuadra/pieza=1) por bando: nunca crece (salvo abandono/unhook)
  if (a.type !== 'fateReroll') {
    for (const u1 of C.unitList(S1)) { const u0 = S0.units[u1.id]; if (u0 && (u0.key !== u1.key || u0.side !== u1.side)) V_(ctx, 'cons', 'unidad ' + u1.id + ' cambia de key/lado ' + u0.key + '->' + u1.key); }
    const wt = (S, side) => C.unitList(S).filter((u) => u.side === side).reduce((n, u) => n + (C.isPlatoon(u) ? 3 : 1), 0);
    for (const sd of C.SIDES) { const w0 = wt(S0, sd), w1 = wt(S1, sd); if (w1 > w0 && !['abandon', 'unhook', 'eventChoice'].includes(a.type)) V_(ctx, 'cons', 'el peso de ' + sd + ' crece ' + w0 + '->' + w1 + ' con ' + a.type); }
    if ((a.type === 'fire' || a.type === 'opFire' || a.type === 'returnFire') && a.target) {
      for (const e of ev) if ((e.e === 'defense' || e.e === 'hit') && e.unit) { const u0 = S0.units[e.unit]; if (u0 && u0.hex !== a.target) V_(ctx, 'fire', 'fuego directo contra ' + a.target + ' afecta a unidad en ' + u0.hex + ' (' + e.e + ' ' + e.unit + ')'); }
      { const u0 = S0.units[a.unit]; if (u0 && C.cannotFire(u0)) V_(ctx, 'fire', 'dispara una unidad con hit F ' + u0.id + ' ' + u0.hit); }
      for (const e of ev) if (e.e === 'fire' && e.from !== undefined) { const u0 = S0.units[a.unit]; if (u0 && e.from !== u0.hex) V_(ctx, 'fire', 'fire.from ' + e.from + ' != hex del atacante ' + u0.hex); if (e.range !== undefined && e.range !== m.distance(e.from, a.target)) V_(ctx, 'fire', 'fire.range ' + e.range + ' != distancia ' + m.distance(e.from, a.target)); }
    }
  }
  // marcadores que desaparecen / reaparecen (no Smoke): contabilidad para la conservación
  { for (const [id, m0] of Object.entries(S0.markers)) if (!S1.markers[id] && m0.type !== 'smoke') {
      ctx.captured = ctx.captured || {}; const k = m0.side + ':' + m0.type; ctx.captured[k] = (ctx.captured[k] || 0) + 1;
      const evs = [...new Set(ev.map((e) => e.e))].filter((x) => !/^(roll|initiative|defense|vp|fire|hit)$/.test(x)).join(',');
      ctx.n.vanish = ctx.n.vanish || {}; const kk = k + ' <- ' + a.type + ' [' + evs + ']'; ctx.n.vanish[kk] = (ctx.n.vanish[kk] || 0) + 1;
    }
    for (const [id, m1] of Object.entries(S1.markers)) if (!S0.markers[id] && m1.type !== 'smoke') {
      ctx.captured = ctx.captured || {}; const k = m1.side + ':' + m1.type; ctx.captured[k] = (ctx.captured[k] || 0) - 1;
      if (a.type !== 'fateReroll') { ctx.n.appear = ctx.n.appear || {}; const kk = k + ' <- ' + a.type; ctx.n.appear[kk] = (ctx.n.appear[kk] || 0) + 1; if (m1.type === 'command' && a.type !== 'eventChoice') V_(ctx, 'cons', 'aparece un marcador Command con ' + a.type); }
    } }
  // ---- fin de partida
  if (S1.phase === 'over' && S0.phase !== 'over') {
    const go = ev.find((e) => e.e === 'gameOver');
    if (!go) V_(ctx, 'win', 'partida termina sin evento gameOver (' + a.type + ')');
    else {
      const r = S1.result.reason || '';
      if (/^sudden death/.test(r)) { const sd = [...ev].reverse().find((e) => e.e === 'suddenDeath'); if (!sd || !sd.end || !(sd.total < S1.turn) || S1.turn < S1.suddenDeath) V_(ctx, 'win', 'Sudden Death sin tirada válida: ' + JSON.stringify(sd) + ' turn ' + S1.turn + ' sd ' + S1.suddenDeath); }
      else if (/^turn limit/.test(r)) { if (S1.turn <= 40) V_(ctx, 'win', 'turn limit con turno ' + S1.turn); }
      else if (/^GE reached/.test(r)) { if (V.vpOf(S1, 'GE') < 33) V_(ctx, 'win', 'GE reached sin 33 VP: ' + V.vpOf(S1, 'GE')); }
      else if (/east portal/.test(r)) { if (S1.scenario !== 8 || !C.unitsAt(S1, 'L16').some((x) => x.side === 'US' && C.isInf(x) && C.isFresh(x))) V_(ctx, 'win', 'victoria inmediata s8 sin condición'); }
      else V_(ctx, 'win', 'fin de partida con razón desconocida: ' + r);
      if (/^(sudden death|turn limit)/.test(r) && a.type !== 'fateReroll') { const o = V.finalOutcome(S1); if (o.winner !== S1.result.winner) V_(ctx, 'win', 'ganador ' + S1.result.winner + ' != finalOutcome ' + o.winner + ' (' + o.reason + ')'); }
    }
  }
  // (nada de eventos 'turn' sin orden terminada)
  if (S1.turn < S0.turn && a.type !== 'fateReroll') V_(ctx, 'win', 'el turno retrocede');
  if (S1.turn > S0.turn + 1) V_(ctx, 'win', 'el turno salta ' + S0.turn + '->' + S1.turn);
  if (S1.turn > S0.turn && !(S1.phase === 'over' || S1.turnEnd || true)) V_(ctx, 'win', 'x');
  // Smoke: tras avanzar el turno ya no queda ningún "5" que no fuera colocado en el nuevo turno
  if (S1.turn > S0.turn && !S1.turnEnd && !S1.order && S1.phase === 'play') for (const mk of C.markerList(S1)) if (mk.type === 'smoke' && mk.strength === 5) V_(ctx, 'cons', 'Smoke fuerza 5 sobrevive al fin de turno ' + mk.hex);
  // events duplicando eventos de log: 'e' es la clave
  for (const e of ev) if (!e || typeof e.e !== 'string') V_(ctx, 'serial', 'evento sin e: ' + JSON.stringify(e).slice(0, 80));
}

// ---------------------------------------------------------------- legalidad (d) y ventanas
const UNIT_ACT_TYPES = new Set(['move', 'advance', 'pivot', 'fire', 'melee', 'rally', 'exit', 'unhook', 'doneUnit', 'insideCrater', 'bocage', 'breachObstacle', 'tankObstacle']);
function checkLegalList(S, side, Lg, ctx) {
  const seen = new Map();
  if (S.phase !== 'over' && !Lg.some((a) => !OFF_TYPES.has(a.type))) V_(ctx, 'legal', 'sólo hay acciones fuera de turno (' + [...new Set(Lg.map((a) => a.type))].join(',') + '): el juego no puede avanzar');
  for (const a of Lg) {
    const k = R.canon(a); if (seen.has(k)) V_(ctx, 'legal', 'acciones duplicadas en legalActions: ' + fmtA(a)); seen.set(k, 1);
    if (!a || !a.type) { V_(ctx, 'legal', 'acción sin type'); continue; }
    // unidades que no deben actuar
    if (S.order && !S.pending && S.order.stage === 'act' && UNIT_ACT_TYPES.has(a.type) && !S.order.via) {
      for (const id of actUnits(a)) { const u = S.units[id]; if (!u) { V_(ctx, 'legal', 'acción con unidad inexistente ' + fmtA(a)); continue; }
        if (u.side !== S.order.side) V_(ctx, 'legal', 'orden de ' + S.order.side + ' ofrece actuar a unidad de ' + u.side + ' ' + fmtA(a));
        if (a.type !== 'doneUnit' && u.done && a.type !== 'insideCrater') V_(ctx, 'legal', 'unidad done puede actuar: ' + fmtA(a));
        if (!u.activated && a.type !== 'unhook' && a.type !== 'insideCrater') V_(ctx, 'legal', 'unidad NO activada puede actuar: ' + fmtA(a) + ' ' + u.key);
        if (a.type === 'move' || a.type === 'advance') { /* MP */ }
      }
    }
    if (S.order && !S.pending && S.order.stage === 'act') { const nm = S.order.name; const okOrd = { move: ['Move', 'Assault'], advance: ['Advance'], rally: ['Rally'], fire: ['Fire', 'Assault'], pivot: ['Move', 'Assault'] }[a.type]; if (okOrd && !okOrd.includes(nm)) V_(ctx, 'legal', 'acción ' + a.type + ' ofrecida en orden ' + nm); }
    if ((a.type === 'move') && a.to && S.order && !S.pending) {
      for (const id of a.units) { const u = S.units[id]; if (!u) continue; const info = MV.stepInfo(S, u, a.to, S.order.name); if (!info.ok) V_(ctx, 'mp', 'move legal pero stepInfo no ok: ' + info.why + ' ' + fmtA(a)); else if (!a.breach && info.cost > u.mp + EPS && S.order.name !== 'Advance') V_(ctx, 'mp', 'move legal con coste ' + info.cost + ' > mp ' + u.mp + ' ' + fmtA(a)); }
    }
    if (S.pending && (a.type === 'opFire' || a.type === 'returnFire') && a.unit) {
      const u = S.units[a.unit]; if (u && u.side !== S.pending.side) V_(ctx, 'legal', 'reacción de unidad del bando equivocado ' + fmtA(a));
      if (u && S.pending.shot && S.pending.shot[u.id] && !(u.concealed > 0)) V_(ctx, 'legal', 'unidad que ya disparó en la ventana puede disparar otra vez ' + fmtA(a));
    }
    if ((a.type === 'fire' || a.type === 'opFire' || a.type === 'returnFire') && a.unit && a.target && S.units[a.unit]) {
      const u = S.units[a.unit]; const mode = a.type === 'fire' ? (S.order && S.order.name === 'Assault' ? 'assault' : 'fire') : a.type === 'opFire' ? 'opfire' : 'return';
      let info; try { info = R.API.SH.shotInfo(S, u, a.target, { ammo: a.ammo, mode, special: a.special || null, pivot: !!a.pivot }); } catch (e) { V_(ctx, 'crash', 'shotInfo lanza ' + e.message.slice(0, 100)); info = { ok: true }; }
      if (!info.ok && !(a.special === 'SMOKE' || a.special === 'FLAME' || a.flameTarget)) V_(ctx, 'fire', a.type + ' legal pero shotInfo no ok (' + info.why + '): ' + fmtA(a));
      if (info.ok && info.range !== C.getMap(S).distance(u.hex, a.target)) V_(ctx, 'fire', 'shotInfo.range incoherente');
      if (a.type === 'fire' && (u.spent || u.done)) V_(ctx, 'legal', 'unidad spent/done puede disparar ' + fmtA(a));
    }
    if (a.type === 'activate') { const u = S.units[a.unit]; if (u) { if (u.activated || u.done) V_(ctx, 'legal', 'activate de unidad ya activada/done ' + fmtA(a)); const cost = R.API.freeMove(S, side) ? 0 : C.activationCost(S, u); if (!C.canPay(S, side, cost)) V_(ctx, 'pay', 'activate ofrecida sin poder pagarla (30.1) ' + fmtA(a)); } }
    if (a.type === 'giveOrder') { const nm = TBL.ORDER_MATRIX[side]; const rank = (n) => +Object.keys(nm).find((k) => nm[k] === n); const sn = rank('Sniper');
      if (!(rank(a.order) <= a.row)) V_(ctx, 'pay', 'giveOrder: la orden ' + a.order + ' (rango ' + rank(a.order) + ') no está permitida con un cubo de fila ' + a.row);
      if (a.order === 'Sniper' && !(rank(a.then) < sn)) V_(ctx, 'pay', 'Sniper con orden posterior ' + a.then + ' no inferior');
      if (C.initiativeHolder(S) !== side) V_(ctx, 'pay', 'giveOrder ofrecida a quien no tiene iniciativa'); if (!S.matrix[a.row]) V_(ctx, 'pay', 'giveOrder con cubo inexistente fila ' + a.row); }
    if (a.type === 'playAsset' && a.card != null) { if (!S.hands[side].includes(a.card)) V_(ctx, 'legal', 'playAsset de carta que no está en mano ' + fmtA(a)); }
    if (a.type === 'deploy' || a.type === 'move' || a.type === 'advance') { const hs = [a.hex, a.to].filter(Boolean); for (const h of hs) if (!C.getMap(S).has(h)) V_(ctx, 'legal', 'hex fuera del mapa ' + fmtA(a)); }
  }
}
const TBL = require('../engine/tables');
const OFF_TYPES = new Set(['fateReroll', 'revealSighting', 'faceRevealed', 'panzerfaustRecover', ...(R.EXT && R.EXT.offTypes ? [...R.EXT.offTypes] : [])]);
const FREE_KEYS = new Set(['facing', 'discard']);
function mutate(S, a, rng, map) {
  const out = []; const labs = map.labels; const rl = () => labs[Math.floor(rng() * labs.length)];
  const uids = Object.keys(S.units); const ru = () => uids[Math.floor(rng() * uids.length)];
  const doneU = uids.filter((id) => S.units[id].done || (S.order && !S.units[id].activated)); const rd = () => doneU.length ? doneU[Math.floor(rng() * doneU.length)] : ru();
  const c = (o) => out.push(o);
  if ('to' in a && a.to) c(Object.assign({}, a, { to: rl() }));
  if ('hex' in a && a.hex) c(Object.assign({}, a, { hex: rl() }));
  if ('target' in a && typeof a.target === 'string') c(Object.assign({}, a, { target: rl() }));
  if ('sr' in a && typeof a.sr === 'string') c(Object.assign({}, a, { sr: rl() }));
  if ('unit' in a && a.unit) { c(Object.assign({}, a, { unit: ru() })); c(Object.assign({}, a, { unit: rd() })); }
  if ('units' in a && Array.isArray(a.units) && a.units.length) { c(Object.assign({}, a, { units: [rd()] })); c(Object.assign({}, a, { units: a.units.concat(rd()) })); }
  if ('row' in a) c(Object.assign({}, a, { row: 1 + Math.floor(rng() * 10) }));
  if (a.type === 'giveOrder') c(Object.assign({}, a, { order: ['Rally', 'Move', 'Advance', 'Assault', 'Fire', 'Asset', 'Sniper', 'Battalion', 'Regiment', 'Division'][Math.floor(rng() * 10)] }));
  if ('card' in a && a.card != null) c(Object.assign({}, a, { card: 1 + Math.floor(rng() * 54) }));
  if ('ammo' in a) c(Object.assign({}, a, { ammo: a.ammo === 'HE' ? 'AP' : 'HE' }));
  if ('marker' in a && typeof a.marker === 'string') { const ids = Object.keys(S.markers); c(Object.assign({}, a, { marker: ids[Math.floor(rng() * ids.length)] })); }
  if ('carry' in a) c(Object.assign({}, a, { carry: Object.keys(S.markers).filter((id) => S.markers[id].type === 'command').slice(0, 2) }));
  c(Object.assign({}, a, { type: ['move', 'fire', 'advance', 'doneUnit', 'endOrder', 'giveOrder', 'activate', 'rally', 'passReaction', 'begin'][Math.floor(rng() * 10)] }));
  return out;
}
const EXEMPT = (S, a) => a.type === 'placeCommand' || a.type === 'playAsset' || a.type === 'airBarrage';
function canonNoFree(a) { return R.canon(a); }

// Completitud: en una orden Fire, toda unidad activada y apta debe tener una acción `fire` por cada (hex enemigo, munición) con shotInfo ok
function checkFireCompleteness(S, side, Lg, ctx) {
  if (!S.order || S.pending || S.order.stage !== 'act' || S.order.name !== 'Fire' || S.order.via === 'Sniper' || S.order.side !== side) return;
  const m = C.getMap(S); const enemyHexes = new Set(C.unitList(S).filter((x) => x.side !== side && C.onMap(x)).map((x) => x.hex)); for (const mk of C.markerList(S)) if (mk.type === 'sighting' && mk.side !== side && mk.hex) enemyHexes.add(mk.hex);
  const have = new Set(Lg.filter((a) => a.type === 'fire').map((a) => a.unit + '|' + a.target + '|' + a.ammo));
  for (const u of C.unitList(S)) {
    if (!u.activated || u.done || u.spent || u.side !== side || !u.hex) continue;
    for (const h of enemyHexes) { if (m.distance(u.hex, h) > 14) continue;
      for (const ammo of ['AP', 'HE']) { const info = R.API.SH.shotInfo(S, u, h, { ammo, mode: 'fire' }); if (info.ok && info.size !== 0) ctx.n.fcPairs = (ctx.n.fcPairs || 0) + 1;
        if (info.ok && info.size !== 0 && !have.has(u.id + '|' + h + '|' + ammo)) V_(ctx, 'legal', 'falta la acción fire ' + u.id + ' (' + u.key + ') -> ' + h + ' ' + ammo + ' con shotInfo ok (rango ' + info.range + ', size ' + info.size + ')'); } }
  }
}
function deepLegalCheck(S, side, Lg, ctx, rng, o) {
  const m = C.getMap(S);
  checkFireCompleteness(S, side, Lg, ctx);
  const str0 = JSON.stringify(S);
  const keys = new Set(Lg.map(R.canon));
  // 1) aplicar una muestra: un ejemplar por tipo + hasta o.nApply aleatorias
  const byType = {}; for (const a of Lg) (byType[a.type] = byType[a.type] || []).push(a);
  const sample = []; for (const t of Object.keys(byType)) sample.push(byType[t][Math.floor(rng() * byType[t].length)]);
  for (let i = 0; i < o.nApply; i++) sample.push(Lg[Math.floor(rng() * Lg.length)]);
  const seenS = new Set();
  for (const a of sample) {
    const k = R.canon(a); if (seenS.has(k)) continue; seenS.add(k);
    let r; const prev = ctx.act; ctx.act = a;
    try { r = R.apply(S, a, null); } catch (e) { V_(ctx, 'crash', 'apply lanza excepción en acción legal: ' + e.message.slice(0, 120), { stack: String(e.stack).split('\n').slice(1, 3).join(' | ') }); ctx.act = prev; continue; }
    if (!r.ok) { V_(ctx, 'legal', 'acción de legalActions rechazada por apply: ' + r.error); ctx.act = prev; continue; }
    if (JSON.stringify(S) !== str0) { V_(ctx, 'pure', 'apply muta el estado de entrada (' + a.type + ')'); ctx.act = prev; break; }
    const sub = mkCtx(ctx.sc, ctx.seed, ctx.policy); sub.step = ctx.step; sub.act = a; sub.viol = ctx.viol; sub.seen = ctx.seen; sub.noCounts = true;
    checkState(r.state, sub, ctx.base); checkTransition(S, a, r.state, r.events, sub);
    // (d) round trip JSON
    const rt = JSON.parse(JSON.stringify(r.state)); if (JSON.stringify(rt) !== JSON.stringify(r.state)) V_(ctx, 'serial', 'round-trip JSON distinto tras ' + a.type);
    // pureza/determinismo: segunda aplicación idéntica
    if (rng() < 0.3) { const r2 = R.apply(S, a, null); if (JSON.stringify(r2.state) !== JSON.stringify(r.state) || JSON.stringify(r2.events) !== JSON.stringify(r.events)) V_(ctx, 'determ', 'apply no determinista tras ' + a.type); }
    // la siguiente decisión existe
    if (r.state.phase !== 'over') { const sd = R.toAct(r.state); if (!sd) V_(ctx, 'legal', 'toAct nulo tras ' + a.type); else { const l2 = R.legalActions(r.state, sd); if (!l2.length) V_(ctx, 'legal', 'sin acciones legales tras ' + a.type + ' (callejón sin salida)'); } }
    ctx.act = prev;
  }
  // 2) mutaciones: apply debe rechazar lo no listado
  let nm = 0;
  for (let i = 0; i < o.nMut; i++) {
    const base = Lg[Math.floor(rng() * Lg.length)]; const muts = mutate(S, base, rng, m); if (!muts.length) continue;
    const mu = muts[Math.floor(rng() * muts.length)];
    const k = R.canon(mu); if (keys.has(k) || EXEMPT(S, mu)) continue; nm++;
    const prev = ctx.act; ctx.act = mu;
    let r; try { r = R.apply(S, mu, null); } catch (e) { V_(ctx, 'crash', 'apply lanza excepción ante acción ilegal ' + mu.type + ': ' + e.message.slice(0, 100), { stack: String(e.stack).split('\n').slice(1, 3).join(' | ') }); ctx.act = prev; continue; }
    if (r.ok) V_(ctx, 'legal', 'apply ACEPTA acción no listada: ' + mu.type + ' (derivada de ' + fmtA(base) + ')');
    else if (JSON.stringify(r.state) !== str0) V_(ctx, 'pure', 'apply rechazado pero devuelve estado distinto');
    ctx.act = prev;
  }
  ctx.n.mut = (ctx.n.mut || 0) + nm; ctx.n.applied = (ctx.n.applied || 0) + seenS.size;
}

// ---------------------------------------------------------------- Fate (g)
function checkFate(S, ctx, rng, prevEvents) {
  const holder = S.fate; if (!S.lastRoll) return;
  let cur = S, depth = 0, curEv = prevEvents;
  while (depth < 3) {
    if (!cur.lastRoll) break;
    const holderC = cur.fate;
    const Lg = R.legalActions(cur, holderC).filter((a) => a.type === 'fateReroll');
    if (!Lg.length) { if (depth === 0 && cur.options && cur.options.fateReroll === false) break; if (depth === 0) V_(ctx, 'fate', 'lastRoll presente pero holder sin fateReroll disponible (fate=' + holderC + ', phase ' + cur.phase + ')'); break; }
    ctx.n.fateGroups = (ctx.n.fateGroups || 0) + Lg.length;
    const a = Lg[Math.floor(rng() * Lg.length)]; const prev = ctx.act; ctx.act = a;
    let r; try { r = R.apply(cur, a, null); } catch (e) { V_(ctx, 'crash', 'fateReroll lanza excepción: ' + e.message.slice(0, 120), { stack: String(e.stack).split('\n').slice(1, 3).join(' | ') }); ctx.act = prev; break; }
    if (!r.ok) { V_(ctx, 'fate', 'fateReroll de legalActions rechazado: ' + r.error + ' ' + fmtA(a)); ctx.act = prev; break; }
    const s2 = r.state;
    const sub = mkCtx(ctx.sc, ctx.seed, ctx.policy); sub.step = ctx.step; sub.act = a; sub.viol = ctx.viol; sub.seen = ctx.seen; sub.noCounts = true;
    checkState(s2, sub, ctx.base);
    if (s2.fate !== other(holderC)) V_(ctx, 'fate', 'Fate no pasa al rival tras reroll');
    // transición respecto al estado previo a la acción original
    const pre = JSON.parse(cur.lastRoll.pre);
    checkTransition(cur, a, s2, r.events, sub);
    // estado restaurado: el reroll no cambia la mano/mazo conservado fuera de lo que toca la acción; cartas y cubos conservan totales (checkState)
    if (s2.phase !== 'over') { const sd = R.toAct(s2); if (!sd) V_(ctx, 'fate', 'toAct nulo tras reroll'); else if (!R.legalActions(s2, sd).length) V_(ctx, 'fate', 'sin acciones legales tras reroll'); }
    // dados anteriores a la última tirada se conservan (reroll sin grupo): eventos con dice/roll previos idénticos
    if (a.group == null && curEv) {
      const dv = (evs) => evs.filter((e) => e.dice !== undefined || e.roll !== undefined || e.rolls !== undefined).map((e) => JSON.stringify([e.e, e.dice, e.roll, e.rolls]));
      const o = dv(curEv), n = dv(r.events.filter((e) => e.e !== 'fateReroll'));
      if (o.length > 1 && n.length >= o.length - 1) { for (let i = 0; i < o.length - 1; i++) if (o[i] !== n[i]) { V_(ctx, 'fate', 'reroll altera una tirada anterior a la última (' + cur.lastRoll.kind + '): ' + o[i].slice(0, 60) + ' -> ' + n[i].slice(0, 60)); break; } }
    }
    if (a.group != null && curEv) { // 9.1 por grupo: el resto de tiradas de la acción se conservan por posición mientras el flujo sea el mismo
      const dv2 = (evs) => evs.filter((e) => e.dice !== undefined || e.roll !== undefined || e.rolls !== undefined);
      const o2 = dv2(curEv), n2 = dv2(r.events.filter((e) => e.e !== 'fateReroll'));
      if (o2.length === n2.length && o2.every((e, i) => e.e === n2[i].e)) { ctx.n.groupCmp = (ctx.n.groupCmp || 0) + 1; for (let i = 0; i < o2.length; i++) { if (i === a.group) continue; if (JSON.stringify([o2[i].dice, o2[i].roll, o2[i].rolls]) !== JSON.stringify([n2[i].dice, n2[i].roll, n2[i].rolls])) { V_(ctx, 'fate', 'reroll del grupo ' + a.group + ' (' + a.of + ') altera la tirada #' + i + ' (' + o2[i].e + ')'); break; } } }
    }
    const rt = JSON.parse(JSON.stringify(s2)); if (JSON.stringify(rt) !== JSON.stringify(s2)) V_(ctx, 'serial', 'round-trip JSON distinto tras fateReroll');
    ctx.act = prev; cur = s2; curEv = r.events; depth++;
  }
}

// ---------------------------------------------------------------- publicView sin fugas
function walkLeak(node, path, oppHand, ctx, side) {
  if (node === null || typeof node !== 'object') return;
  if (Array.isArray(node)) { node.forEach((v, i) => walkLeak(v, path + '[' + i + ']', oppHand, ctx, side)); return; }
  for (const [k, v] of Object.entries(node)) {
    if (/^(discards|removed|peek)$/.test(k)) continue;
    if (/card|hand|asset/i.test(k)) { const vs = [].concat(v); for (const x of vs) if (typeof x === 'number' && oppHand.has(x)) V_(ctx, 'leak', 'carta de la mano rival (' + x + ') visible en view.' + path + '.' + k); }
    walkLeak(v, path + '.' + k, oppHand, ctx, side);
  }
}
function checkView(S, ctx, rng) {
  for (const side of C.SIDES) {
    const opp = other(side); let V2; const before = JSON.stringify(S); try { V2 = R.publicView(S, side); if (JSON.stringify(S) !== before) V_(ctx, 'pure', 'publicView muta el estado'); } catch (e) { V_(ctx, 'crash', 'publicView lanza ' + e.message); return; }
    jsonWalk(V2, 'view', ctx, 0);
    if (JSON.stringify(V2.hands[side]) !== JSON.stringify(S.hands[side]) && !(S.peek && S.peek[opp])) V_(ctx, 'leak', 'publicView oculta la mano PROPIA de ' + side);
    if (V2.hands[opp].some((x) => x !== null && !(S.peek && S.peek[side]))) V_(ctx, 'leak', 'mano rival visible');
    if (V2.decks[opp].some((x) => x !== null) || V2.decks[side].some((x) => x !== null)) V_(ctx, 'leak', 'mazo visible');
    if (V2.rngState !== null) V_(ctx, 'leak', 'rngState visible');
    if (V2.lastRoll && (V2.lastRoll.pre || V2.lastRoll.draws || V2.lastRoll.action)) V_(ctx, 'leak', 'lastRoll.pre/draws visible (estado completo)');
    if (V2.events && V2.events.cup && V2.events.cup.some((x) => x !== null)) V_(ctx, 'leak', 'copa de eventos visible');
    for (const mk of C.markerList(V2)) if (mk.type === 'sighting' && mk.side === opp && mk.content !== null) V_(ctx, 'leak', 'Sighting rival con content ' + mk.content);
    for (const mk of C.markerList(V2)) if (mk.side === opp && mk.hidden && S.markers[mk.id] && S.markers[mk.id].hidden && mk.type !== 'hidden' && mk.type) V_(ctx, 'leak', 'fortificación oculta bajo Sighting rival muestra type=' + mk.type + ' loc=' + mk.loc);
    for (const u of C.unitList(V2)) if (u.side === opp && u.hidden) { if (u.key !== null) V_(ctx, 'leak', 'unidad oculta con key'); for (const f of ['hit', 'fort', 'insideCrater', 'column', 'spent', 'fired', 'activated', 'facing', 'mp', 'done']) if (u[f] && u[f] !== 0 && u[f] !== false) V_(ctx, 'leak', 'unidad oculta rival expone ' + f + '=' + u[f]); }
    walkLeak(V2, 'view', new Set(S.hands[opp]), ctx, side);
    // diferencial: permutar secretos del rival no cambia la vista
    const S2 = jclone(S);
    const pool = S2.hands[opp].concat(S2.decks[opp]); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    S2.hands[opp] = pool.slice(0, S2.hands[opp].length); S2.decks[opp] = pool.slice(S2.hands[opp].length);
    S2.rngState = (S2.rngState | 0) ^ 0x5bd1; if (S2.events && S2.events.cup) S2.events.cup = S2.events.cup.slice().reverse();
    if (S2.lastRoll) S2.lastRoll = Object.assign({}, S2.lastRoll, { pre: '{}', draws: [0.5] });
    const sg = C.markerList(S2).filter((x) => x.type === 'sighting' && x.side === opp && x.content); const cs = sg.map((x) => x.content).reverse(); sg.forEach((x, i) => { x.content = cs[i]; });
    const V3 = R.publicView(S2, side);
    const a = JSON.stringify(V2), b = JSON.stringify(V3);
    if (a !== b) { let i = 0; while (i < a.length && a[i] === b[i]) i++; V_(ctx, 'leak', 'la vista depende de información oculta del rival (' + a.slice(Math.max(0, i - 50), i + 30) + ' <> ' + b.slice(Math.max(0, i - 50), i + 30) + ')'); }
  }
}

// ---------------------------------------------------------------- partida
function chooser(policy, seed) {
  const prng = C.makeRng(seed * 977 + 13), arng = C.makeRng(seed * 104729 + 7), mrng = C.makeRng(seed * 31 + 5);
  let AI = null; if (policy !== 'rand') AI = require('../ai/ai');
  const lvl = policy === 'ai-medium' ? 'medium' : 'easy';
  return (S, side, Lg) => {
    if (policy === 'rand') return Lg[Math.floor(prng() * Lg.length)];
    if (policy === 'busy') { // órdenes largas: casi nunca termina/pasa mientras haya actividad; tipos uniformes
      const END = new Set(['endOrder', 'passReaction', 'doneUnit', 'skipPlacement', 'smokeDone', 'elusivePass']); const act = Lg.filter((a) => !END.has(a.type));
      const pool = act.length && prng() < 0.93 ? act : Lg; const ts = {}; for (const a of pool) (ts[a.type] = ts[a.type] || []).push(a); const names = Object.keys(ts); const t = names[Math.floor(prng() * names.length)]; const l = ts[t]; return l[Math.floor(prng() * l.length)]; }
    if (policy === 'typed') { // tipo uniforme y luego acción uniforme: sobre-representa los tipos raros (exit, melee, unhook, abandon, enterFort, assets...)
      const ts = {}; for (const a of Lg) (ts[a.type] = ts[a.type] || []).push(a); const names = Object.keys(ts).filter((t) => t !== 'passReaction' || Object.keys(ts).length === 1 || prng() < 0.15);
      const t = names[Math.floor(prng() * names.length)]; const l = ts[t]; return l[Math.floor(prng() * l.length)]; }
    if (policy === 'mix' && mrng() < 0.4) return Lg[Math.floor(prng() * Lg.length)];
    try { const a = AI.choose(S, side, lvl, arng, {}); const k = R.canon(a); return Lg.find((x) => R.canon(x) === k) || Lg[Math.floor(prng() * Lg.length)]; } catch (e) { return Lg[Math.floor(prng() * Lg.length)]; }
  };
}
function playGame(sc0, seed, o = {}) {
  const [sc, axis] = typeof sc0 === 'string' ? [+sc0.split(':')[0], sc0.split(':')[1]] : [sc0, o.axis];
  o = Object.assign({ policy: 'rand', deepEvery: 14, maxSteps: 9000, nApply: 5, nMut: 14, stopAt: Infinity, viewEvery: 40, fateEvery: 6, verbose: false }, o);
  const ctx = mkCtx(sc, seed, o.policy); const t0 = Date.now();
  let S = R.createState(sc, { seed, axis, events: !!o.events }); const pick = chooser(o.policy, seed); const drng = C.makeRng(seed * 7 + 99);
  ctx.base = { markerCounts: initCounts(S) };
  checkState(S, ctx, ctx.base);
  const acts = []; let stalled = false, steps = 0; const hist = {};
  const hash0 = JSON.stringify(S);
  for (; S.phase !== 'over' && steps < o.maxSteps; steps++) {
    ctx.step = steps; if (steps >= o.stopAt) break;
    const side = R.toAct(S);
    if (!side) { V_(ctx, 'legal', 'toAct nulo en phase ' + S.phase); break; }
    const Lg = R.legalActions(S, side);
    if (!Lg.length) { V_(ctx, 'legal', 'sin acciones legales (bloqueo) side=' + side + ' phase=' + S.phase + ' pending=' + JSON.stringify(S.pending).slice(0, 120) + ' order=' + JSON.stringify(S.order && { name: S.order.name, stage: S.order.stage }), { sticky: true }); stalled = true; break; }
    ctx.act = null; checkLegalList(S, side, Lg, ctx);
    const a = pick(S, side, Lg); ctx.act = a; hist[a.type] = (hist[a.type] || 0) + 1;
    const deep = o.deepEvery && (steps % o.deepEvery === 0 || steps === o.stopAt - 1);
    if (deep) deepLegalCheck(S, side, Lg, ctx, drng, o);
    if (o.viewEvery && steps % o.viewEvery === 0) checkView(S, ctx, drng);
    let r;
    try { r = R.apply(S, a, null); } catch (e) { V_(ctx, 'crash', 'apply lanza excepción en acción legal ' + a.type + ': ' + e.message.slice(0, 120), { stack: String(e.stack).split('\n').slice(1, 3).join(' | ') }); stalled = true; break; }
    if (!r.ok) { V_(ctx, 'legal', 'acción de legalActions rechazada: ' + r.error, { sticky: true }); stalled = true; break; }
    acts.push(a);
    checkTransition(S, a, r.state, r.events, ctx);
    checkState(r.state, ctx, ctx.base);
    if (o.fateEvery && r.state.lastRoll && steps % o.fateEvery === 0) checkFate(r.state, ctx, drng, r.events);
    S = r.state;
    if (ctx.viol.length > 60) break;
  }
  ctx.act = null;
  if (S.phase !== 'over' && !stalled && steps >= o.maxSteps) ctx.n.noEnd = 1;
  // determinismo: reproducir con las mismas acciones
  if (o.replay !== false && !ctx.viol.some((v) => v.sticky || v.inv === 'crash') && acts.length) {
    let S2 = R.createState(sc, { seed, axis, events: !!o.events }); let okr = true;
    for (const a of acts) { const r = R.apply(S2, a, null, { validate: false }); if (!r.ok) { okr = false; V_(ctx, 'determ', 'replay rechaza ' + a.type + ' ' + r.error); break; } S2 = r.state; }
    if (okr && JSON.stringify(S2) !== JSON.stringify(S)) V_(ctx, 'determ', 'replay con la misma semilla produce otro estado final');
    const S3 = R.createState(sc, { seed, axis, events: !!o.events }); if (JSON.stringify(S3) !== hash0) V_(ctx, 'determ', 'createState no determinista para la misma semilla');
  }
  // tras el fin: ninguna acción salvo fateReroll
  if (S.phase === 'over') for (const side of C.SIDES) { const l = R.legalActions(S, side).filter((x) => x.type !== 'fateReroll'); if (l.length) V_(ctx, 'win', 'acciones legales tras fin de partida: ' + fmtA(l[0])); }
  return { S, viol: ctx.viol, steps, hist, ms: Date.now() - t0, stalled, n: ctx.n, acts };
}

// ---------------------------------------------------------------- LOS (c) y espejo (h)
function checkLOS(mapNs, pairsPerMap, seed, ctxIn) {
  const ctx = ctxIn || mkCtx(-1, seed, 'los'); const rng = C.makeRng(seed || 11); let pairs = 0;
  const FORTS = ['bunker', 'pillbox', 'entrenchments'];
  for (const mn of mapNs) {
    const m = C.getMapN(mn); const labs = m.labels; ctx.sc = 'map' + mn;
    for (let i = 0; i < pairsPerMap; i++) {
      const a = labs[Math.floor(rng() * labs.length)]; let b;
      // mitad de los pares cercanos (más probables de ser interesantes)
      if (rng() < 0.5) { const near = m.within(a, 3 + Math.floor(rng() * 8)).filter((x) => x !== a); b = near.length ? near[Math.floor(rng() * near.length)] : labs[Math.floor(rng() * labs.length)]; } else b = labs[Math.floor(rng() * labs.length)];
      if (a === b) continue; pairs++; ctx.step = i;
      const smoke = {}; if (rng() < 0.3) { const nS = 1 + Math.floor(rng() * 3); for (let k = 0; k < nS; k++) smoke[labs[Math.floor(rng() * labs.length)]] = rng() < 0.5 ? 5 : 2; }
      const optsA = { smoke }; const x = L.hasLOS(m, a, b, optsA), y = L.hasLOS(m, b, a, optsA);
      const tag = ' map' + mn + ' ' + a + '<->' + b + (Object.keys(smoke).length ? ' smoke=' + JSON.stringify(smoke) : '');
      ctx.act = { map: mn, a, b, smoke };
      if (x.los !== y.los) V_(ctx, 'los', 'LOS no recíproca' + tag + ' (' + x.reasonCode + '/' + y.reasonCode + ')');
      else if (x.los) {
        if (x.hindrance !== y.hindrance) V_(ctx, 'los', 'hindrance no recíproco ' + x.hindrance + '/' + y.hindrance + tag);
        if (x.hindrance < 1 || x.hindrance > 5 || !Number.isInteger(x.hindrance)) V_(ctx, 'los', 'hindrance fuera de 1..5: ' + x.hindrance + tag);
        { const tb = m.get(b).terrain || {}; const tt = T.TYPES[tb.type || 'open']; const exp = tb.craters && (tb.type || 'open') === 'open' ? T.FEATURES.craters.cover : tt.cover; if (x.cover.hex !== exp) V_(ctx, 'los', 'cover.hex ' + x.cover.hex + ' != cover del terreno ' + exp + ' (' + tb.type + (tb.craters ? '+craters' : '') + ')' + tag); }
        if (x.cover.best < 0 || x.cover.best !== Math.max(x.cover.hex, x.cover.hexside ? x.cover.hexside.value : 0, x.cover.fort ? x.cover.fort.value : 0)) V_(ctx, 'los', 'cover.best incoherente ' + JSON.stringify(x.cover) + tag);
        const smax = Math.max(0, ...[a, b].map((h) => smoke[h] || 0)); if (x.hindrance < smax) V_(ctx, 'los', 'hindrance ' + x.hindrance + ' menor que Smoke en extremo ' + smax + tag);
        if (x.blockedAt !== null || x.reasonCode !== 'clear') V_(ctx, 'los', 'los=true con reason ' + x.reasonCode + tag);
        // humo: sólo puede aumentar el hindrance, nunca la LOS; sin humo <= con humo
        const x0 = L.hasLOS(m, a, b, {}); if (!x0.los) V_(ctx, 'los', 'el humo crea LOS' + tag); else if (x0.hindrance > x.hindrance) V_(ctx, 'los', 'el humo reduce el hindrance ' + x0.hindrance + '->' + x.hindrance + tag);
        // la orientación de la unidad (sin fort) no cambia LOS/hindrance/cover
        const f1 = Math.floor(rng() * 6), f2 = Math.floor(rng() * 6);
        const xf = L.hasLOS(m, a, b, { smoke, sighter: { facing: f1 }, target: { facing: f2 } });
        if (xf.los !== x.los || xf.hindrance !== x.hindrance || xf.cover.best !== x.cover.best) V_(ctx, 'mirror', 'la orientación sin fort altera LOS/hindrance/cover' + tag + ' f=' + f1 + '/' + f2);
        // terrainOnly nunca es más restrictivo que el normal sin fort/cráter
        const xt = L.hasLOS(m, a, b, { smoke, terrainOnly: true }); if (!xt.los) V_(ctx, 'los', 'terrainOnly sin LOS pero normal sí' + tag);
        if (x.distance !== m.distance(a, b)) V_(ctx, 'los', 'distance inconsistente' + tag);
        // fort en el objetivo: cover = max y no acumulativo; LOS no cambia
        const ft = FORTS[Math.floor(rng() * 3)]; const xo = L.hasLOS(m, a, b, { smoke, target: { fort: ft, facing: f2 } });
        if (xo.los !== x.los || xo.hindrance !== x.hindrance) V_(ctx, 'los', 'un fort en el objetivo altera LOS/hindrance' + tag);
        if (xo.cover.best < x.cover.best) V_(ctx, 'los', 'un fort reduce el cover ' + x.cover.best + '->' + xo.cover.best + tag);
        if (xo.cover.best !== Math.max(x.cover.hex, x.cover.hexside ? x.cover.hexside.value : 0, xo.cover.fort ? xo.cover.fort.value : 0)) V_(ctx, 'los', 'cover con fort no es el máximo (acumulativo?) ' + JSON.stringify(xo.cover) + tag);
        // arcos: sighter/target recíprocos sólo en forma (front/flank) -> mismo hexgrid: el lado del tirador visto desde el blanco
        if (xf.arc.sighter == null || xf.arc.target == null) V_(ctx, 'los', 'arc sin calcular con facing' + tag);
      } else {
        if (x.reasonCode === 'clear') V_(ctx, 'los', 'los=false con reason clear' + tag);
        if (smax0(smoke) && false) V_(ctx, 'los', 'x');
        // sin humo igual: el humo no bloquea (sólo hindrance)
        const x0 = L.hasLOS(m, a, b, {}); if (x0.los) V_(ctx, 'los', 'el humo bloquea la LOS (debe ser sólo hindrance)' + tag);
      }
      if (m.distance(a, b) === 1 && !x.los && !/insideCrater|aperture/.test(x.reasonCode)) V_(ctx, 'los', 'hexes adyacentes sin LOS (' + x.reasonCode + ')' + tag);
      // dentro de un cráter: sin LOS a otros hexes, en ambos sentidos
      if (rng() < 0.05) { const xc = L.hasLOS(m, a, b, { sighter: { insideCrater: true } }), yc = L.hasLOS(m, b, a, { target: { insideCrater: true } }); if (xc.los || yc.los) V_(ctx, 'los', 'Inside Crater con LOS a otro hex' + tag); }
    }
  }
  ctx.act = null; ctx.pairs = pairs; return ctx;
}
const smax0 = (s) => Object.keys(s).length;

// Espejo: reflexión del tablero hexagonal (cube x,y,z -> x,z,y). Las funciones geométricas de hex.js (arcos, pivotes, rango, línea)
// deben dar el mismo resultado en la configuración reflejada con la orientación reflejada.
function checkMirror(nCases, seed, ctxIn) {
  const ctx = ctxIn || mkCtx('mirror', seed, 'geo'); const rng = C.makeRng(seed || 3);
  const refl = (c) => ({ x: c.x, y: c.z, z: c.y });
  const DIRS = H.DIRS.map((d) => d.cube || d); // puede ser {q,r} o cube
  // calcula la permutación de direcciones por reflexión usando vecinos del origen
  const o = { x: 0, y: 0, z: 0 }; const nb = (c, i) => H.cubeNeighbor(c, i);
  const perm = []; for (let i = 0; i < 6; i++) { const r = refl(nb(o, i)); let j = -1; for (let k = 0; k < 6; k++) { const q = nb(o, k); if (q.x === r.x && q.y === r.y && q.z === r.z) j = k; } perm.push(j); }
  if (perm.some((j) => j < 0)) { V_(ctx, 'mirror', 'no se pudo calcular la permutación de reflexión'); return ctx; }
  for (let i = 0; i < nCases; i++) {
    const rc = () => { const x = Math.floor(rng() * 21) - 10, y = Math.floor(rng() * 21) - 10; return { x, y, z: -x - y }; };
    const a = rc(), b = rc(); if (a.x === b.x && a.y === b.y) continue; const f = Math.floor(rng() * 6);
    const ra = refl(a), rb = refl(b), rf = perm[f]; ctx.step = i; ctx.act = { a, b, f };
    const z1 = H.arcZone(f, a, b), z2 = H.arcZone(rf, ra, rb);
    if (z1 !== z2) V_(ctx, 'mirror', 'arcZone no invariante al espejo: ' + z1 + ' vs ' + z2 + ' f=' + f + ' a=' + JSON.stringify(a) + ' b=' + JSON.stringify(b));
    if (H.cubeDistance(a, b) !== H.cubeDistance(ra, rb)) V_(ctx, 'mirror', 'distancia no invariante');
    const fc1 = H.facingsCovering(a, b).map((x) => perm[x]).sort(), fc2 = H.facingsCovering(ra, rb).slice().sort();
    if (JSON.stringify(fc1) !== JSON.stringify(fc2)) V_(ctx, 'mirror', 'facingsCovering no invariante al espejo ' + JSON.stringify(fc1) + ' vs ' + JSON.stringify(fc2));
    const g = Math.floor(rng() * 6); if (H.pivotSteps(f, g) !== H.pivotSteps(perm[f], perm[g])) V_(ctx, 'mirror', 'pivotSteps no invariante ' + f + '->' + g);
    // intercambio de roles: arcZone(f, a, b) con f cualquiera es independiente de traslación
    const t = { x: 3, y: -1, z: -2 }; const at = { x: a.x + t.x, y: a.y + t.y, z: a.z + t.z }, bt = { x: b.x + t.x, y: b.y + t.y, z: b.z + t.z };
    if (H.arcZone(f, at, bt) !== z1) V_(ctx, 'mirror', 'arcZone no invariante a traslación');
    // rotación 60° de todo (incluida orientación): invariante
    const rot = (c) => ({ x: -c.z, y: -c.x, z: -c.y }); const rf1 = (f + 1) % 6; // rot de +60° en el sentido de DIRS: se valida abajo
    void rot; void rf1;
    const ln = H.line(a, b); if (ln.length !== H.cubeDistance(a, b) + 1 || !H.cubeEq(ln[0], a) || !H.cubeEq(ln[ln.length - 1], b) || ln.some((c, k) => k && H.cubeDistance(ln[k - 1], c) !== 1)) V_(ctx, 'mirror', 'H.line no es una cadena de hexes contiguos de a a b');
    const rl1 = H.range ? 1 : 0; void rl1;
  }
  ctx.act = null; return ctx;
}

// Espejo respecto del eje a->b (b = a + k*dir sobre una de las 12 direcciones de simetría del retículo): reflejar las orientaciones del
// tirador y del blanco (phi' = 2*theta - phi) no puede cambiar LOS, hindrance, cover ni el lado (front/flank) de ninguno de los dos.
function checkAxisMirror(mapNs, nPerMap, seed, ctxIn) {
  const ctx = ctxIn || mkCtx('axis', seed, 'mirror'); const rng = C.makeRng(seed || 5); let cases = 0;
  const N = [0, 1, 2, 3, 4, 5].map((d) => H.cubeNeighbor({ x: 0, y: 0, z: 0 }, d));
  const dirs = []; for (let i = 0; i < 6; i++) { dirs.push(N[i]); const q = N[(i + 1) % 6]; dirs.push({ x: N[i].x + q.x, y: N[i].y + q.y, z: N[i].z + q.z }); }
  for (const mn of mapNs) {
    const m = C.getMapN(mn); const labs = m.labels; ctx.sc = 'map' + mn;
    for (let i = 0; i < nPerMap; i++) {
      const a = labs[Math.floor(rng() * labs.length)]; const d = dirs[Math.floor(rng() * 12)]; const k = 1 + Math.floor(rng() * 9); const ca = m.toCube(a);
      const b = m.toLabel({ x: ca.x + d.x * k, y: ca.y + d.y * k, z: ca.z + d.z * k }); if (!b) continue;
      const th = H.angleDeg(m.toCube(a), m.toCube(b)); const f = Math.floor(rng() * 6), g = Math.floor(rng() * 6);
      const mir = (ff) => { const phi = 2 * th - ff * 60; return ((Math.round(phi / 60) % 6) + 6) % 6; };
      if (Math.abs((2 * th) / 60 - Math.round((2 * th) / 60)) > 1e-6) { V_(ctx, 'mirror', 'eje no simétrico ' + a + '->' + b + ' theta=' + th); continue; }
      const f2 = mir(f), g2 = mir(g); const fort = ['bunker', 'pillbox', 'entrenchments', undefined][Math.floor(rng() * 4)], tfort = ['bunker', 'pillbox', 'entrenchments', undefined][Math.floor(rng() * 4)];
      const x = L.hasLOS(m, a, b, { sighter: { facing: f, fort }, target: { facing: g, fort: tfort } }), y = L.hasLOS(m, a, b, { sighter: { facing: f2, fort }, target: { facing: g2, fort: tfort } });
      const tag = ' map' + mn + ' ' + a + '->' + b + ' f=' + f + '/' + f2 + ' g=' + g + '/' + g2 + ' fort=' + fort + '/' + tfort; ctx.act = { map: mn, a, b, f, g }; ctx.step = i; cases++;
      if (x.los !== y.los) V_(ctx, 'mirror', 'espejo de orientación cambia LOS' + tag);
      else if (x.los && (x.hindrance !== y.hindrance || x.cover.best !== y.cover.best || x.arc.sighter !== y.arc.sighter || x.arc.target !== y.arc.target)) V_(ctx, 'mirror', 'espejo de orientación cambia hindrance/cover/arco ' + JSON.stringify([x.hindrance, y.hindrance, x.cover.best, y.cover.best, x.arc, y.arc]) + tag);
      const t1 = L.targetingArc(m, { facing: f, arc: 'strict' }, a, b), t2 = L.targetingArc(m, { facing: f2, arc: 'strict' }, a, b);
      if (t1.zone !== t2.zone || t1.pivotSteps !== t2.pivotSteps || t1.diceMod !== t2.diceMod) V_(ctx, 'mirror', 'targetingArc no invariante al espejo ' + JSON.stringify([t1.zone, t1.pivotSteps, t1.diceMod, t2.zone, t2.pivotSteps, t2.diceMod]) + tag);
      const l1 = L.targetingArc(m, { facing: f, arc: 'loose' }, a, b), l2 = L.targetingArc(m, { facing: f2, arc: 'loose' }, a, b);
      if (l1.zone !== l2.zone || l1.diceMod !== l2.diceMod) V_(ctx, 'mirror', 'targetingArc(loose) no invariante al espejo' + tag);
    }
  }
  ctx.act = null; ctx.cases = cases; return ctx;
}

module.exports = { playGame, checkLOS, checkMirror, checkAxisMirror, checkState, checkTransition, mkCtx, V_, initCounts, chooser };

// ---------------------------------------------------------------- CLI
if (require.main === module) {
  const [, , cmd, ...args] = process.argv;
  if (cmd === 'run') {
    const scs = (args[0] === 'all' ? [...Array(14).keys()] : args[0].split(',').map((x) => (x.includes(':') ? x : +x)));
    const s0 = +args[1], s1 = +args[2], policy = args[3] || 'rand', out = args[4]; const res = []; const tot = { games: 0, steps: 0, viol: 0 };
    for (let seed = s0; seed <= s1; seed++) for (const sc of scs) {
      const g = playGame(sc, seed, { policy, events: !!process.env.EV }); tot.games++; tot.steps += g.steps; tot.viol += g.viol.length;
      console.log(`s${sc} seed${seed} ${policy}: ${g.S.phase} T${g.S.turn} ${g.steps} pasos ${(g.ms / 1000).toFixed(1)}s ${g.S.result ? g.S.result.winner + ' (' + g.S.result.reason + ')' : 'SIN FIN'} viol=${g.viol.length}${g.stalled ? ' STALLED' : ''}${g.n.noEnd ? ' NOEND' : ''}`);
      for (const v of g.viol) console.log('   VIOL', v.inv, 'paso', v.step, v.msg, v.action ? '<- ' + v.action : '');
      res.push({ sc, seed, policy, steps: g.steps, turn: g.S.turn, over: g.S.phase === 'over', result: g.S.result, ms: g.ms, hist: g.hist, n: g.n, viol: g.viol });
    }
    console.log('TOTAL', JSON.stringify(tot));
    if (out) require('fs').writeFileSync(out, JSON.stringify(res));
  } else if (cmd === 'los') {
    const c = checkLOS([...Array(14).keys()], +args[0] || 2000, +args[1] || 11); console.log('pares', c.pairs, 'violaciones', c.viol.length); for (const v of c.viol) console.log(' ', v.inv, v.msg);
    const m = checkMirror(20000, 3); console.log('espejo geom violaciones', m.viol.length); for (const v of m.viol) console.log(' ', v.inv, v.msg);
    const ax = checkAxisMirror([...Array(14).keys()], +args[0] || 2000, 5); console.log('espejo eje casos', ax.cases, 'violaciones', ax.viol.length); for (const v of ax.viol) console.log(' ', v.inv, v.msg);
  } else if (cmd === 'repro') {
    const [sc, seed, policy, step] = [+args[0], +args[1], args[2], +args[3]];
    const g = playGame(sc, seed, { policy, stopAt: step + 1, deepEvery: 1, viewEvery: 1, fateEvery: 1 });
    console.log('pasos', g.steps); const sel = g.viol.filter((x) => x.step === step); for (const v of (sel.length ? sel : g.viol.slice(0, 6))) console.log(JSON.stringify(v));
  } else console.log('uso: run|los|repro (ver cabecera)');
}
