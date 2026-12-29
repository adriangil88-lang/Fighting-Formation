'use strict';
// Reglas especiales de escenario (ganchos). Se enganchan a rules.js por EXT / HANDLERS (api) y a movement.js por MV.HOOKS.
// Texto de referencia: data/scenarios/sN.json (specialRules) y PDF "FF-29 Scenarios". Dudas de interpretación: RULES_DOUBTS.md (SC-*).
//   s4.B Elusive Tank Destroyers (PaK 43)         s4.C Suppression of Hill 192 Artillery -> ya está en rules.js (counterbattery); aquí sólo tests
//   s7.B Mulligan Cuts the Wire                   s7.C Kimbrough Finds the Way In (Comm Trench marker)
//   s8.B Observer Difficulty  s8.C Fort (cañones estáticos)  s8.D Trenchlines  s8.E Naval AA (FlaKvierling)  s8.F AV Minefield  + Obstacle Breach
//   s9.B Bridgehead           s11.B Fields of Fire           s12.C Heavy Tanks & Improved Roads
// Este módulo no requiere rules.js (evita ciclos): shots.js y fire.js sólo usan isStatic / fireBlock / bestOfTwo.
const C = require('./core');
const X = require('./extra');
const CB = require('./combat');
const L = require('./los');

const FORT8 = ['J15', 'J16', 'K15', 'K16', 'K17', 'L14', 'L15', 'L16', 'M15', 'M16'];
const isFlak = (u) => /FlaKvierling/.test(u.key);
const isTiger = (u) => /Tiger/.test(u.key);
const isMack = (u) => /Mack_Truck/.test(u.key);
const isPak43 = (u) => /8\.8cm_PaK43/.test(u.key);
const isRifleUnit = (u) => /^US_Rifle/.test(u.key);
const isEngineer = (u) => /Engineer/.test(u.key);

// ---------------------------------------------------------------- s8 C / E: unidades estáticas
/** s8 E: los FlaKvierling, una vez colocados, nunca se mueven/avanzan/pivotan. s8 C: igual el cañón que se despliega en el Fuerte (u.static, marcado al desplegar). */
const isStatic = (S, u) => !!u && S.scenario === 8 && (!!u.static || isFlak(u));
/** s8 C: un cañón colocado en el Fuerte no puede disparar a (ni a través de) otro hex del Fuerte. Devuelve motivo o null. */
function fireBlock(S, u, target, los) {
  if (S.scenario !== 8 || !u.static || !C.isGun(u) || !FORT8.includes(u.hex)) return null;
  if (FORT8.includes(target)) return 'fort gun may not fire into another Fort hex';
  for (const st of (los && los.path) || []) for (const h of st.hexes) if (h !== u.hex && h !== target && FORT8.includes(h)) return 'fort gun may not fire through another Fort hex';
  return null;
}
/** Aviso interno: el ataque del FlaKvierling ya tiró los dos resultados y el jugador alemán debe elegir (rules.apply abre la ventana flakPick). */
class FlakWindow extends Error { constructor(info) { super('flakPick'); this.info = info; } }
/** s8 E: FlaKvierling, ataque directo (sólo): "the German player rolls the dice twice, selecting one result to use and ignoring the other".
 *  El jugador ELIGE (sc8-E-c): si los dos resultados difieren en algo (fallo/impacto, total, Spent) se lanza FlakWindow y rules.apply abre la ventana
 *  `flakPick`; al elegir se repite la acción con `S.flakUse` = 0 | 1 (las dos tiradas se reproducen igual). Si son equivalentes se usa la primera. */
function bestOfTwo(S, u, shot, first, again, rng, p0) {
  if (S.scenario !== 8 || !isFlak(u) || first.auto) return first;
  const second = again();
  const rof = C.def(u).front.rof || 0;
  const op = shot.mode === 'opfire' || shot.mode === 'return';
  const view = (r) => ({ dice: r.dice, miss: !!r.miss, total: r.miss ? null : r.total, spent: !!(op && !shot.neverSpent && !r.auto && CB.becomesSpent(r.dice, rof)) });
  const rolls = [view(first), view(second)];
  let use = S.flakUse;
  if (use == null) {
    const same = rolls[0].miss === rolls[1].miss && rolls[0].total === rolls[1].total && rolls[0].spent === rolls[1].spent;
    if (!same) throw new FlakWindow({ unit: u.id, rolls, pos0: p0 || 0, pos1: rng && rng.pos ? rng.pos() : 0 });
    use = 0;
  }
  return Object.assign({}, use ? second : first, { twice: [first.dice, second.dice], pick: use });
}

// ---------------------------------------------------------------- utilidades
const hindranceBetween = (S, from, to) => {
  const r = L.hasLOS(C.getMap(S), from, to, { terrainOnly: true, smoke: C.smokeMap(S) });
  return r.los ? r.hindrance : 0;
};
const ASSETS = require('./assets').ASSETS;
const cardsOf = (S, side, type) => S.hands[side].filter((id) => ASSETS[id].type === type);
const inMinefield8 = (hex) => X.s8.minefield.has(hex);
const flankDefense = (u) => { const f = C.face(u); const a = f.armor; if (a != null) return Array.isArray(a) ? a[a.length - 1] : a; return f.morale != null ? (Array.isArray(f.morale) ? f.morale[0] : f.morale) : 0; };

function install(api) {
  const { EXT, MV, HANDLERS, H$, closeWindow, discardCard, asset, A, autoFort } = api;

  // ================================================================ s8: campo de minas AV (F), Trenchlines (D), estáticos (C/E), Observer (B)
  MV.HOOKS.stepInfo.push((S, u, to, orderName, res) => {
    const sc = S.scenario;
    if (sc === 8) {
      if (isStatic(S, u)) return { ok: false, why: 'static unit (s8 C/E)' };
      if (C.isVeh(u) && inMinefield8(to)) {
        if (isMack(u)) return { ok: false, why: 's8 F: Mack Truck may not enter the AV minefield' };
        if (S.special.s8Double && u.side === 'US') res.cost *= 2; // F(b): el jugador US paga el doble de MP (sólo con Combined Arms Movement, ver actHook)
      }
      if (C.isInf(u) && u.fort && !FORT8.includes(u.hex) && !FORT8.includes(to)) { // D: de un Entrenchment/Pillbox a otro adyacente
        const from = S.markers[u.fort];
        const tt = C.terrainAt(S, to), tf = C.terrainAt(S, u.hex);
        if (from && (from.type === 'entrenchments' || from.type === 'pillbox') && (tt.level || 0) === (tf.level || 0)) {
          const need = C.isPlatoon(u) ? 3 : 1;
          const dest = MV.fortMarkersAt(S, to).find((m) => MV.fortCapacityLeft(S, m, u.side) >= need); // el que elegirá autoFort
          if (dest && (dest.type === 'entrenchments' || dest.type === 'pillbox')) { res.cost = Math.min(res.cost, 1); res.trenchline = true; }
        }
      }
    }
    if (sc === 12 && C.isVeh(u)) {
      const here = C.unitsAt(S, to).filter((x) => C.isVeh(x) && x.id !== u.id);
      if (isTiger(u)) {
        if (here.some(isTiger)) return { ok: false, why: 's12 C: Tigers may not stack' };
        if (here.some((x) => x.column)) return { ok: false, why: 's12 C: Tiger may not enter a hex with a vehicle In Column' };
        if (!X.improvedCrossing12(C.getMap(S), u.hex, to)) res.bog = 'bocage'; // 12.C: Bog Check como si fuera un hexside de bocage [42.11]
      } else if (here.some((x) => isTiger(x) && x.column)) return { ok: false, why: 's12 C: vehicle may not enter a hex with a Tiger In Column' };
    }
    return null;
  });
  // F: ataque AV al entrar (salvo Combined Arms + doble coste)
  (EXT.enter = EXT.enter || []).push((S, u, from, to, info, rng, log) => {
    if (S.scenario !== 8 || !C.isVeh(u) || !inMinefield8(to)) return;
    if (S.special.s8Double && u.combinedArms && u.side === 'US') { log.push({ e: 'avMinefield', unit: u.id, hex: to, exempt: true }); return; }
    const d = CB.makeDice(rng);
    const a = d.roll2(10); const at = a[0] + a[1] + 20;                 // 20 FP AP, 2d10
    const dv = flankDefense(u); const r = CB.defenseRoll(d, dv, 0);     // contra la defensa de FLANCO; sin cover (SC-8)
    const hit = CB.isHit(r.dt, at);
    log.push({ e: 'avMinefield', unit: u.id, hex: to, at, dice: a, defense: dv, ddice: r.dice, dt: r.dt, hit });
    if (hit) C.hitUnit(S, u.id, rng, log, { why: 'AV minefield' });
  });
  // F (doble coste) y E (filtro de acciones de unidades estáticas)
  EXT.act.push((S, side, out, name) => {
    if (S.scenario !== 8) return;
    for (let i = out.length - 1; i >= 0; i--) { // E/C: ni mover, ni avanzar, ni pivotar
      const a = out[i]; const ids = a.units || (a.unit ? [a.unit] : []);
      if (!ids.some((id) => S.units[id] && isStatic(S, S.units[id]))) continue;
      if (a.type === 'pivot' || a.type === 'move' || a.type === 'exit' || a.type === 'unhook') out.splice(i, 1);
      else if (a.type === 'advance' && !(a.to == null && a.facing === S.units[a.unit].facing)) out.splice(i, 1);
    }
    if (side !== 'US' || (name !== 'Move' && name !== 'Assault')) return;
    for (const a of out.slice()) { // F(a)+(b): movimiento combinado de un vehículo con infantería a un hex del campo, pagando doble
      if (a.type !== 'move' || a.units.length < 2 || a.double || !inMinefield8(a.to)) continue;
      const v = S.units[a.units[0]]; if (!v || !C.isVeh(v) || v.side !== 'US' || isMack(v)) continue;
      const i = MV.stepInfo(S, v, a.to, name);
      if (i.ok && i.cost * 2 <= v.mp + 1e-9) out.push(Object.assign({}, a, { double: true }));
    }
  });
  const origMove = HANDLERS.move;
  HANDLERS.move = (S, a, rng, log, side) => {
    let tr = null;
    if (S.scenario === 8 && a.units.length === 1) { // D: no puede ser blanco de Op Fire
      const u = S.units[a.units[0]];
      if (u && C.isInf(u)) { const i = MV.stepInfo(S, u, a.to, S.order.name); if (i.ok && i.trenchline) tr = u.id; }
    }
    if (a.double) S.special.s8Double = true;
    try { origMove(S, a, rng, log, side); } finally { delete S.special.s8Double; }
    if (tr && S.pending && S.pending.type === 'opFire' && S.pending.actor === tr) { log.push({ e: 'trenchline', unit: tr }); closeWindow(S); }
  };
  // C/E: se marca como estático al colocarse
  const markPlaced = (S, u) => { if (S.scenario === 8 && u && C.isLong(u) && u.hex && (isFlak(u) || (C.isGun(u) && FORT8.includes(u.hex)))) u.static = true; };
  for (const t of ['deploy', 'hide']) { const o = HANDLERS[t]; HANDLERS[t] = (S, a, rng, log, side) => { o(S, a, rng, log, side); markPlaced(S, S.units[a.unit]); }; }
  EXT.deploy = EXT.deploy || [];
  // 12 (Deployment): los tres Tigers iniciales ocupan O23, O24 y P24; el US (que coloca antes) no puede ocupar esos hexes (un hex enemigo no se comparte)
  const TIGER12_HEXES = ['O23', 'O24', 'P24'];
  EXT.deploy.push((S, u, h) => (S.scenario === 8 && isMack(u) && inMinefield8(h)) || (S.scenario === 12 && isTiger(u) && C.unitsAt(S, h).some(isTiger)) || (S.scenario === 12 && u.side === 'US' && u.loc === 'pending' && S.placement && S.placement.why === 'setup' && TIGER12_HEXES.includes(h)));
  // B: Observer Difficulty
  (EXT.barrage = EXT.barrage || []).push((S, play, c) => {
    if (S.scenario !== 8 || play.side !== 'GE' || !play.spotterHex || !play.sr) return 0;
    if (c.air && !play.smoke) return 0; // sólo barrages de artillería y de humo
    return -hindranceBetween(S, play.spotterHex, play.sr);
  });

  // ================================================================ s9 B: Bridgehead
  MV.HOOKS.edge.push((S, a, b, e) => {
    if (S.scenario !== 9 || e.type !== 'stream' || !X.bHexsides9.has(e.key)) return undefined;
    return (C.unitsAt(S, a).some(isEngineer) || C.unitsAt(S, b).some(isEngineer)) ? null : undefined; // terreno abierto mientras un Engineer ocupe uno de los dos hexes
  });

  // ================================================================ s4 B: Elusive Tank Destroyers
  const origReturn = HANDLERS.returnFire;
  HANDLERS.returnFire = (S, a, rng, log, side) => {
    const P = S.pending;
    if (S.scenario === 4 && P && P.type === 'returnFire' && !P.elusive && !a.melee) {
      const t = S.units[P.actor];
      if (t && t.side === 'GE' && isPak43(t) && S.hands.GE.some((id) => A.isBattery(asset(id)))) {
        S.pending = { type: 'elusiveTD', side: 'GE', unit: t.id, win: P, act: a };
        log.push({ e: 'elusiveOffer', unit: t.id });
        return;
      }
    }
    origReturn(S, a, rng, log, side);
  };
  // s8 E: el alemán elige cuál de las dos tiradas del FlaKvierling usa (la lógica de repetición está en rules.apply)
  EXT.pending.flakPick = (S, side, P) => [{ type: 'flakPick', use: 0 }, { type: 'flakPick', use: 1 }];
  H$('flakPick', () => {});
  EXT.pending.elusiveTD = (S, side, P) => {
    const out = S.hands.GE.filter((id) => A.isBattery(asset(id))).map((card) => ({ type: 'elusiveDiscard', card }));
    out.push({ type: 'elusivePass' });
    return out;
  };
  H$('elusivePass', (S, a, rng, log) => {
    const P = S.pending; const win = P.win; win.elusive = true; S.pending = win;
    origReturn(S, P.act, rng, log, 'US');
  });
  H$('elusiveDiscard', (S, a, rng, log) => {
    const P = S.pending; discardCard(S, 'GE', a.card, log, '4.B elusive');
    log.push({ e: 'elusive', unit: P.unit, canceled: P.act.unit });
    closeWindow(S); // el Return Fire se cancela sin efecto, sin Iniciativa, y no cabe otro contra este disparo
    S.pending = { type: 'elusiveMove', side: 'GE', unit: P.unit };
  });
  const elusiveHexes = (S, u) => {
    const m = C.getMap(S); const T = require('./terrain'); const out = [];
    const us = C.unitList(S).filter((x) => x.side === 'US' && C.onMap(x));
    for (const h of m.within(u.hex, 2)) {
      if (h === u.hex || C.unitsAt(S, h).some((x) => x.side !== u.side)) continue;
      if (T.entryCost(C.modeOf(u), C.terrainForCost(S, h), {}) === Infinity) continue;
      if (us.some((v) => m.distance(h, v.hex) < m.distance(u.hex, v.hex))) continue; // no más cerca de ninguna unidad US
      out.push(h);
    }
    return out;
  };
  EXT.pending.elusiveMove = (S, side, P) => {
    const u = S.units[P.unit]; if (!u) return [{ type: 'elusiveMove', unit: P.unit, to: null }];
    return [{ type: 'elusiveMove', unit: u.id, to: null }].concat(elusiveHexes(S, u).map((to) => ({ type: 'elusiveMove', unit: u.id, to })));
  };
  H$('elusiveMove', (S, a, rng, log) => {
    S.pending = null; const u = S.units[a.unit]; if (!u || !a.to) return;
    log.push({ e: 'elusiveMove', unit: u.id, from: u.hex, to: a.to });
    u.hex = a.to; u.fort = null; u.insideCrater = false; autoFort(S, u);
  });

  // ================================================================ s7 B / C: una vez por partida, en cualquier momento (acciones fuera de turno)
  EXT.offTypes.add('cutWire'); EXT.offTypes.add('commTrench');
  const trenchHexes = (S) => {
    const m = C.getMap(S); const set = new Set(m.labels.filter((l) => m.get(l).terrain && m.get(l).terrain.type === 'commTrench'));
    return set;
  };
  EXT.off.push((S, side) => {
    if (S.scenario !== 7 || side !== 'US' || S.phase !== 'play' || (S.once.s7B && S.once.s7C)) return [];
    const cards = cardsOf(S, 'US', 'CommandControl'); if (!cards.length) return [];
    const m = C.getMap(S); const rifles = C.unitList(S).filter((u) => u.side === 'US' && C.onMap(u) && isRifleUnit(u));
    const out = [];
    if (!S.once.s7B) {
      for (const w of C.markerList(S).filter((x) => x.type === 'wire' && x.hex)) if (rifles.some((u) => m.distance(u.hex, w.hex) === 1)) for (const card of cards) out.push({ type: 'cutWire', side: 'US', card, marker: w.id });
    }
    if (!S.once.s7C && C.markerList(S).some((x) => x.type === 'commTrenchMarker' && x.loc === 'aside')) {
      const th = trenchHexes(S);
      for (const a of th) for (const n of m.neighbors(a, { onMapOnly: true })) {
        if (!th.has(n.label) || a > n.label || m.edges[n.edge] === 'trench' || m.edges[n.edge] === 'tankObstacle' || S.breaches[n.edge] === 'trench') continue;
        if (!rifles.some((u) => u.hex === a || u.hex === n.label)) continue;
        for (const card of cards) out.push({ type: 'commTrench', side: 'US', card, a, b: n.label });
      }
    }
    return out;
  });
  H$('cutWire', (S, a, rng, log) => {
    discardCard(S, 'US', a.card, log, '7.B Mulligan'); delete S.markers[a.marker]; S.once.s7B = true; log.push({ e: 'cutWire', marker: a.marker });
  });
  H$('commTrench', (S, a, rng, log) => {
    discardCard(S, 'US', a.card, log, '7.C Kimbrough');
    const mk = C.markerList(S).find((x) => x.type === 'commTrenchMarker' && x.loc === 'aside'); const key = C.getMap(S).sharedEdge(a.a, a.b).key;
    mk.loc = 'map'; mk.hex = a.a; mk.edge = key; S.breaches[key] = 'trench'; S.once.s7C = true; log.push({ e: 'commTrench', edge: key });
  });

  // ================================================================ s11 B: Fields of Fire
  const fofTargets = (S, win) => {
    const actor = S.units[win.actor]; const FIRE = require('./fire'); const out = [];
    for (const id of new Set([win.actor].concat(win.moved || []))) {
      const t = S.units[id]; if (!t || t.hex !== actor.hex || t.side !== 'US') continue;
      let tn = null; try { tn = CB.meleeTarget('GE', 'MG', FIRE.meleeCol(t)); } catch (e) { tn = null; }
      if (tn != null) out.push(t.id);
    }
    return out;
  };
  const fofCost = (S) => C.CMD_COST[C.cmdStatus(S, { hex: 'I1', side: 'GE' })];
  (EXT.react = EXT.react || []).push((S, side, win) => {
    if (S.scenario !== 11 || side !== 'GE' || win.type !== 'opFire' || win.fof || S.control.I1 !== 'GE') return [];
    const actor = S.units[win.actor]; if (!actor || !actor.hex || actor.side !== 'US') return [];
    const m = C.getMap(S); if (!m.has('H0') || m.distance(actor.hex, 'H0') > 10 || !C.canPay(S, 'GE', fofCost(S))) return [];
    return fofTargets(S, win).map((target) => ({ type: 'fieldsOfFire', target }));
  });
  H$('fieldsOfFire', (S, a, rng, log, side) => {
    const P = S.pending; const t = S.units[a.target]; const FIRE = require('./fire');
    C.pay(S, side, fofCost(S), log, 'fields of fire'); P.fof = true;
    const d = CB.makeDice(rng); const tn = CB.meleeTarget('GE', 'MG', FIRE.meleeCol(t));
    const fort = C.fortOf(S, t);
    const size = CB.dieSize(CB.meleeDiceMod({ targetInColumn: C.isVeh(t) && !!t.column, targetFortified: !!(fort && C.FORT_TYPES.includes(fort.type)) }));
    const hind = Math.max(1, C.smokeMap(S)[t.hex] || 0);
    const rep = { e: 'fieldsOfFire', target: t.id, tn, size, hindrance: hind };
    if (size === 0) { rep.miss = true; rep.why = 'auto miss'; log.push(rep); } else {
      const r = CB.meleeRoll(d, size, hind, tn); rep.dice = r.dice; rep.sum = r.sum; rep.miss = r.miss; log.push(rep);
      if (!r.miss) C.hitUnit(S, t.id, rng, log);
    }
    C.cleanup(S, log);
    if (S.phase === 'over' || !S.pending) return;
    if (!S.units[P.actor] || (!api.reactionActions(S, side, P).length && !api.reactionPlays(S, side, P).length)) closeWindow(S);
  });
}
/** s8 C: ¿`hex` es uno de los diez del Fuerte? (cover de Bunker: shots.coverFor / fire.barrageCover) */
const isFortHex8 = (S, hex) => S.scenario === 8 && FORT8.includes(hex);
module.exports = { install, isStatic, fireBlock, bestOfTwo, FlakWindow, FORT8, flankDefense, isFortHex8 };
