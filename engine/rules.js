'use strict';
// Reglas de FF:29 (Rulebook + Playbook) como máquina de estados pura:
//   legalActions(state, side) -> [acción]        (acciones JSON, ver STATE_SCHEMA.md)
//   apply(state, acción, rng?, opts?) -> {state, events, ok, error}   (no muta `state`; clona)
// Citas de regla entre corchetes. Dudas de interpretación: RULES_DOUBTS.md. Combate: fire.js (INTERFACES.md).
const C = require('./core');
const SH = require('./shots');
const MV = require('./movement');
const V = require('./victory');
const Z = require('./zones');
const A = require('./assets');
const TB = require('./tables');
const CB = require('./combat');
const L = require('./los');
const ST = require('./state');
const T = require('./terrain');
const X = require('./extra');
const FATE = require('./fate');
const SCN = require('./scen');

// ---- módulo de combate: fire.js (el provisional fire_stub.js fue sustituido)
let FIRE = require('./fire');
const fire = (name) => FIRE[name];
function setFire(mod) { FIRE = mod; }
// Registro de extensiones: módulos que añaden acciones (events.js: eventos del Playbook; scen.js: reglas especiales de escenario).
const EXT = { between: [], prep: [], act: [], pending: {}, off: [], offTypes: new Set(['fateReroll']), turnEnd: {} };

class RuleError extends Error {}
const fail = (m) => { throw new RuleError(m); };
const other = C.other;

// ================================================================== utilidades
const stable = (o) => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((a, x) => { a[x] = v[x]; return a; }, {}) : v));
const FREE = { deploy: ['facing'], placeMarker: ['facing'], fire: ['discard', 'fateReturn', 'flameTarget'], melee: ['discard', 'fateReturn', 'flameTarget'], move: ['discard'], breachObstacle: ['discard'], opFire: ['discard', 'fateReturn', 'flameTarget'], returnFire: ['discard', 'fateReturn', 'flameTarget'], playAsset: [], splitForce: ['cmd'] };
const canon = (a) => { const c = Object.assign({}, a); for (const k of FREE[a.type] || []) delete c[k]; return stable(c); };

function toAct(S) {
  if (S.phase === 'over') return null;
  if (S.phase === 'placement') return S.placement.side;
  if (S.phase === 'split') return S.split.side;
  if (S.pending) return S.pending.side;
  if (S.order) return S.order.side;
  return C.initiativeHolder(S);
}
const noGEOnMap = (S) => !C.unitList(S).some((u) => u.side === 'GE' && C.onMap(u));
const freeMove = (S, side) => S.special.moveToContact && side === 'US' && noGEOnMap(S); // 5.A

function drawCards(S, side, n, rng, log) {
  const got = [];
  for (let i = 0; i < n; i++) {
    if (!S.decks[side].length) { if (!S.discards[side].length) break; S.decks[side] = C.shuffle(S.discards[side], rng); S.discards[side] = []; if (log) log.push({ e: 'reshuffle', side }); }
    got.push(S.decks[side].shift());
    // 38: "If, in the act of drawing, a player's draw pile runs out of cards, they immediately shuffle ... (and resumes drawing, if appropriate)"
    if (!S.decks[side].length && S.discards[side].length) { S.decks[side] = C.shuffle(S.discards[side], rng); S.discards[side] = []; if (log) log.push({ e: 'reshuffle', side }); }
  }
  S.hands[side].push(...got);
  if (log) log.push({ e: 'draw', side, n: got.length, cards: got.map((id) => id) }); // la UI debe ocultar `cards` al oponente
  return got;
}
function discardCard(S, side, id, log, why) {
  const k = S.hands[side].indexOf(id); if (k < 0) fail('card not in hand');
  S.hands[side].splice(k, 1); S.discards[side].unshift(id); if (log) log.push({ e: 'discard', side, card: id, why });
}
function removeCard(S, side, id, log, why) {
  const k = S.hands[side].indexOf(id); if (k < 0) fail('card not in hand');
  S.hands[side].splice(k, 1); S.removed.push(id); if (log) log.push({ e: 'cardRemoved', side, card: id, why });
}
const asset = (id) => A.ASSETS[id];
const handHas = (S, side, type) => S.hands[side].filter((id) => asset(id).type === type);
/** carta elegida para pagar un "enabler" (3.27, 10c): la indicada o la última de la mano */
function pickDiscard(S, side, wanted, exclude) {
  const ex = [].concat(exclude == null ? [] : exclude); const hand = S.hands[side].filter((id) => !ex.includes(id)); // `exclude`: carta ya jugada en la misma acción (Bazooka/Panzerfaust/RPzB +1D): nunca es el descarte
  if (!hand.length) fail('no asset to discard');
  if (wanted != null && hand.includes(wanted)) return wanted;
  return hand[hand.length - 1];
}
const zoneCache = {};
function forceZone(S, force, reinforce) {
  const k = S.scenario + ':' + force + ':' + S.axis + (reinforce ? ':R' : '');
  if (!zoneCache[k]) zoneCache[k] = Z.resolveZone(C.getMap(S), C.scn(S), C.scn(S).forces[force], { axis: S.axis, reinforce: !!reinforce });
  return zoneCache[k];
}
const FORT8 = ['J15', 'J16', 'K15', 'K16', 'K17', 'L14', 'L15', 'L16', 'M15', 'M16'];
/** hexes en que puede desplegarse/entrar la unidad pending `u` (Set) */
function deployZone(S, u) {
  const z = forceZone(S, u.force, u.reinf); const out = []; const m = C.getMap(S);
  // zonas con tres grupos (s2, s6): al menos una unidad por borde. Se cuentan las ya colocadas del mismo force con hex en ese borde
  let need = null;
  if (z.groups) {
    const placed = C.unitList(S).filter((x) => x.side === u.side && x.force === u.force && x.hex && x.loc === 'map');
    const left = C.unitList(S).filter((x) => x.side === u.side && x.force === u.force && x.loc === 'pending').length; // incluye a `u`
    const empty = Object.keys(z.groups).filter((g) => !placed.some((x) => z.groups[g].has(x.hex)));
    if (empty.length && empty.length >= left) need = empty; // quedan tantas unidades como bordes sin cubrir: forzar
  }
  const us = z.dyn === 's1' ? C.unitList(S).filter((x) => x.side === 'US' && C.onMap(x)) : null;
  for (const h of z.all) {
    if (C.unitsAt(S, h).some((v) => v.side !== u.side)) continue;
    if (need && !need.some((g) => z.groups[g].has(h))) continue;
    if (us) { // s1: cover>0 o hex sin LOS de unidad US (setup GE)
      const t = C.terrainAt(S, h);
      if (!((T.TYPES[t.type] ? T.TYPES[t.type].cover : 0) > 0) && us.some((x) => L.hasLOS(m, x.hex, h, { smoke: {} }).los)) continue;
    }
    if (S.scenario === 8 && C.isVeh(u) && u.loc === 'pending' && FORT8.includes(h)) continue; // 8.C: no se coloca ningún vehículo en un hex del Fuerte
    if (C.isVeh(u) && u.loc === 'pending') { const t = C.terrainForCost(S, h); const c = T.entryCost(C.modeOf(u), t, { alongRoad: true }); if (c === Infinity) continue;   // 24.10: en un hex de edificio/bosque con carretera el vehículo puede estar (En Columna, 24.101)
      if (C.columnTerrain(S, h) && C.columnLoad(S, h) + (C.isPlatoon(u) ? 3 : 1) > 3) continue; } // 24.102: límite En Columna también al desplegar
    if ((EXT.deploy || []).some((f) => f(S, u, h))) continue; // scen.js: s8 F (Mack Truck), s12 C (Tigers no se apilan)
    out.push(h);
  }
  return out;
}
/** 43.11/43.21/43.4 "Units may freely enter": al mover/avanzar a un hex con fortificación con sitio, el jugador elige entrar (por defecto)
 *  o quedarse fuera (variante `noFort:true` de la misma acción). */
function fortChoice(S, out) {
  const n = out.length;
  for (let i = 0; i < n; i++) {
    const a = out[i]; if ((a.type !== 'move' && a.type !== 'advance') || !a.to) continue;
    const us = (a.units || [a.unit]).map((id) => S.units[id]).filter((u) => u && !C.isVeh(u)); if (!us.length) continue;
    if (!us.some((u) => MV.fortMarkersAt(S, a.to).some((m) => MV.fortCapacityLeft(S, m, u.side) >= (C.isPlatoon(u) ? 3 : 1)))) continue;
    out.push(Object.assign({}, a, { noFort: true }));
  }
}
/** Entra a la unidad en una fortificación beneficiosa de su hex si cabe (43.11) */
function autoFort(S, u) {
  if (!u.hex || C.isVeh(u) || u.fort) return;
  for (const m of MV.fortMarkersAt(S, u.hex)) if (MV.fortCapacityLeft(S, m, u.side) >= (C.isPlatoon(u) ? 3 : 1)) { u.fort = m.id; return; }
}
/** 43.11/43.21/43.4: entrar libremente en el fort del propio hex (sólo activadas para Advance/Assault/Move) y salir en cualquier momento, sin coste.
 *  S.order.fortLeft = unidades que ya salieron en esta orden (no pueden volver a entrar: evita el ciclo entrar/salir). */
function genFort(S, side, out) {
  const O = S.order; if (!O) return;
  const left = O.fortLeft || [];
  for (const u of C.unitList(S)) {
    if (u.side !== side || !u.hex || u.loc !== 'map' || u.hidden || !u.fort || !S.markers[u.fort]) continue;
    out.push({ type: 'leaveFort', unit: u.id });
  }
  if (!['Advance', 'Assault', 'Move'].includes(O.name)) return;
  for (const id of O.activated) {
    const u = S.units[id]; if (!u || u.done || !u.hex || u.fort || C.isVeh(u) || left.includes(u.id)) continue;
    for (const m of MV.fortMarkersAt(S, u.hex)) if (MV.fortCapacityLeft(S, m, u.side) >= (C.isPlatoon(u) ? 3 : 1)) { out.push({ type: 'enterFort', unit: u.id, fort: m.id }); }
  }
}
const friendlyCmdHexes = (S, side) => C.commandMarkers(S, side, 'map').map((m) => m.hex);

// ================================================================== generación de acciones
function legalActions(S, side) {
  const own = toAct(S) === side;
  let out = [];
  if (S.phase !== 'over' && own) {
    if (S.phase === 'placement') out = genPlacement(S, side);
    else if (S.phase === 'split') out = genSplit(S, side);
    else if (S.pending) out = genPending(S, side);
    else if (S.order) out = S.order.stage === 'prep' ? genPrep(S, side) : genAct(S, side);
    else out = genBetween(S, side);
  }
  if (S.scenario === 5 && own && S.phase === 'play' && !S.pending) out.push(...concealedPlacements(S, side, null)); // 5.B: en cualquier momento tras el primer MP gastado
  { const lim = S.phase === 'split' || S.phase === 'placement'; for (const f of EXT.off) for (const x of f(S, side, own)) if (!lim || x.type === 'fateReroll' || x.type === 'faceRevealed') out.push(x); } // 9.1: "At any time during the game" (también en despliegue/split)
  return out;
}

// ---------------------------------------------------------------- despliegue
/** (antes sólo s12; el s9 seed 27 dejó un Hidden vacío) cada Hidden (6.52) debe poder llenarse con alguna unidad cuya zona de despliegue contenga su hex (emparejamiento); los Hidden aún sin colocar valen para cualquier unidad */
function hiddenMatchOk(S, side, units, hexes, nFree, zc) {
  if (units.length < hexes.length + nFree) return false;
  zc = zc || {}; const zs = (u) => { const k = u.force + u.key; return zc[k] || (zc[k] = new Set(deployZone(S, u))); };
  const owner = new Array(units.length).fill(-1);
  const aug = (mi, seen) => { for (let ui = 0; ui < units.length; ui++) { if (seen[ui] || !zs(units[ui]).has(hexes[mi])) continue; seen[ui] = true; if (owner[ui] < 0 || aug(owner[ui], seen)) { owner[ui] = mi; return true; } } return false; };
  for (let mi = 0; mi < hexes.length; mi++) if (!aug(mi, new Array(units.length).fill(false))) return false;
  return true;
}
function genPlacement(S, side) {
  const out = [];
  if (S.placement.stage === 'fort') { out.push(...fortOptions(S, side)); out.push({ type: 'fortDone' }); return out; }
  const seen = new Set();
  const pendU = C.unitList(S).filter((u) => u.side === side && u.loc === 'pending');
  // 6.51/6.52: cada marcador Hidden esconde "una o más" unidades: no puede quedar vacío => sólo se despliega a la vista si sobran unidades respecto a los Hidden sin rellenar (s11: 12 Hidden = 12 unidades, todas ocultas)
  const unfilledHidden = C.markerList(S).filter((m) => m.side === side && m.type === 'sighting' && m.content === 'hidden' && !C.unitList(S).some((x) => x.hidden === m.id)).length;
  const hid = C.markerList(S).filter((m) => m.side === side && m.type === 'sighting' && m.content === 'hidden' && !C.unitList(S).some((x) => x.hidden === m.id));
  const hidPlaced = hid.filter((m) => m.hex && m.loc === 'map').map((m) => m.hex), hidFree = hid.length - hidPlaced.length;
  const s12 = hid.length > 0; const zcache = {};
  for (const u of pendU) {
    if (pendU.length <= unfilledHidden) break;
    if (s12 && !hiddenMatchOk(S, side, pendU.filter((x) => x !== u), hidPlaced, hidFree, zcache)) continue;
    const k = u.force + u.key; if (seen.has(k)) continue; seen.add(k);
    for (const h of deployZone(S, u)) out.push({ type: 'deploy', unit: u.id, hex: h, facing: C.isLong(u) ? null : null });
  }
  const pendM = C.markerList(S).filter((m) => m.side === side && m.loc === 'pending' && m.type !== 'command'); // 21.12d: loc 'pending' de un Command es la caja Pending (no se coloca en el mapa hasta el siguiente Regroup)
  // 60.51: durante el despliegue INICIAL ("During setup", no en la colocación de refuerzos) cada jugador puede desplegar [30.21] pelotones asignados hasta el nº de sus Command Available (sin contar los de refuerzo)
  { const cap = C.commandMarkers(S, side, 'available').length, used = (S.setupDeployed && S.setupDeployed[side]) || 0;
    if (used < cap && S.placement && S.placement.why === 'setup') for (const u of C.unitList(S).filter((x) => x.side === side && x.loc === 'map' && x.hex && !x.hidden && C.isPlatoon(x) && !!C.UNITS[C.squadKeyOf(x.key)])) out.push({ type: 'setupDeploy', unit: u.id }); }
  const mseen = new Set();
  for (const m of pendM) {
    const k = m.force + m.type + (m.content || ''); if (mseen.has(k)) continue; mseen.add(k);
    if (m.type === 'obstacleBreach') {
      const mp = C.getMap(S); for (const [e, t] of Object.entries(mp.edges)) if (t === 'tankObstacle' && !S.breaches[e]) out.push({ type: 'placeBreach', marker: m.id, edge: e });
      continue;
    }
    const z = forceZone(S, m.force); let hexes = z.aside ? [] : [...z.all];
    if (z.dyn === 's1' && !z.aside) { // 6.1: los Sighting se colocan como el resto de fuerzas (s1: cover>0 o fuera de la LOS de unidades US)
      const mp1 = C.getMap(S), us1 = C.unitList(S).filter((x) => x.side === 'US' && C.onMap(x));
      hexes = hexes.filter((h) => { if (C.unitsAt(S, h).some((v) => v.side !== m.side)) return false; const t = C.terrainAt(S, h); return (T.TYPES[t.type] ? T.TYPES[t.type].cover : 0) > 0 || !us1.some((x) => L.hasLOS(mp1, x.hex, h, { smoke: {} }).los); });
    }
    if (S.scenario === 8 && m.type === 'pillbox') { const mp = C.getMap(S); hexes = hexes.filter((h) => FORT8.every((f) => mp.distance(f, h) >= 3)); } // 8: Pillboxes a >=3 hexes de todo hex del Fuerte
    if (m.type === 'sighting' && m.content === 'hidden') hexes = hexes.filter((h) => hiddenMatchOk(S, side, pendU, hidPlaced.concat([h]), Math.max(0, hidFree - 1), zcache));
    for (const h of hexes) out.push({ type: 'placeMarker', marker: m.id, hex: h, facing: null });
  }
  // ocultar unidades pendientes bajo marcadores Hidden propios ya colocados
  for (const mk of C.markerList(S).filter((m) => m.side === side && m.type === 'sighting' && m.content === 'hidden' && m.hex))
    for (const u of pendU) {
      if (C.unitList(S).some((x) => x.hidden === mk.id) && pendU.length - 1 < unfilledHidden) continue; // otro Hidden quedaría vacío (6.52)
      if (s12 && !C.unitList(S).some((x) => x.hidden === mk.id)) { const rest = hidPlaced.slice(); rest.splice(rest.indexOf(mk.hex), 1); if (!hiddenMatchOk(S, side, pendU.filter((x) => x !== u), rest, hidFree, zcache)) continue; }
      if (!deployZone(S, u).includes(mk.hex)) continue; // 60.52/6.52: la unidad oculta está donde su zona de despliegue lo permite (no en la del marcador Hidden de otro grupo, p. ej. s12 III Bn bajo un Hidden al norte de la carretera)
      const k = 'h' + u.force + u.key + mk.id; if (!seen.has(k)) { seen.add(k); out.push({ type: 'hide', unit: u.id, marker: mk.id }); }
    }
  // fortificaciones beneficiosas ocultas bajo un Hiding marker junto a unidades (6.52, 7)
  for (const mk of C.markerList(S).filter((m) => m.side === side && m.type === 'sighting' && m.content === 'hidden' && m.hex))
    for (const f of pendM) { if (!C.FORT_TYPES.includes(f.type)) continue; const k = 'hf' + f.type + mk.id; if (!mseen.has(k)) { mseen.add(k); out.push({ type: 'hideFort', fort: f.id, marker: mk.id }); } }
  if (!out.length && (pendU.length || pendM.length)) out.push({ type: 'skipPlacement' }); // sin hex legal (datos del mapa incompletos): descarta lo que quede
  return out;
}

// ---------------------------------------------------------------- división de fuerzas y eje (s13: 13.B, 13.D, 13.E)
function genSplit(S, side) {
  const st = S.split; const out = [];
  if (st.kind === 'axis') { for (const c of ['A1', 'R1', 'R24', 'A25']) out.push({ type: 'chooseAxis', corner: c }); return out; }
  const groups = ST.S13_GROUPS[side].filter((f) => C.unitList(S).some((u) => u.side === side && u.force === f));
  const inf = ST.S13_INF[side]; const total = C.commandMarkers(S, side).length; const n = groups.length;
  for (let mask = 1; mask < (1 << n); mask++) {
    const sel = groups.filter((g, i) => mask & (1 << i));
    if (!sel.some((g) => inf.includes(g))) continue; // al menos una Infantry Company entre los refuerzos
    out.push({ type: 'splitForce', reinforce: sel, cmd: Math.round(total * sel.length / n) }); // `cmd` (0..total) es libre
  }
  return out;
}
function advanceSplit(S) {
  const st = S.split; st.i++;
  if (st.i < st.steps.length) { st.side = st.steps[st.i].side; st.kind = st.steps[st.i].kind; return; }
  S.split = null; S.phase = 'play'; ST.startPlacement(S);
}
// ---------------------------------------------------------------- entre órdenes
const ORDER_RANK = { Asset: 1, Fire: 2, Move: 3, Rally: 4, Advance: 5, Assault: 6, Battalion: 7, Sniper: 8, Regiment: 9, Division: 10 };
const SUPPORT = ['Division', 'Regiment', 'Battalion'];
function ordersAvailable(S, side) {
  const names = TB.ORDER_MATRIX[side]; const out = []; const seen = new Set();
  const sniperRow = +Object.keys(names).find((k) => names[k] === 'Sniper');
  for (let r = 1; r <= 10; r++) {
    if (!S.matrix[r]) continue;
    for (let k = 1; k <= r; k++) {
      const order = names[k];
      if (order === 'Sniper') for (let k2 = 1; k2 < sniperRow; k2++) out.push({ row: r, order, then: names[k2] });
      else out.push({ row: r, order, then: null });
    }
  }
  let res = out;
  if (S.special.forceAsset && S.special.forceAsset[side] > 0) { const f = out.filter((o) => o.order === 'Asset'); if (f.length) res = f; } // 2.B
  if (freeMove(S, side)) { const f = out.filter((o) => o.order === 'Move'); if (f.length) res = f; } // 5.A
  return res.filter((o) => { const key = o.row + o.order + o.then; if (seen.has(key)) return false; seen.add(key); return true; });
}
/** 4.2: "en cualquier momento, en uno o varios hexes del mapa": aunque legalActions sólo enumere los hexes útiles (AU-2), apply acepta cualquier hex del mapa
 *  en los momentos en que se ofrece placeCommand (entre órdenes, preparación/acción de la propia orden, ventanas de Return/Op Fire). */
function commandContext(S, side) {
  if (S.phase !== 'play' || toAct(S) !== side) return false;
  if (S.pending) return S.pending.type === 'returnFire' || S.pending.type === 'opFire';
  if (S.order) return S.order.stage === 'prep' || S.order.name !== 'Asset' || !S.order.autoEnd;
  return true;
}
function placeCommandAnywhere(S, side, a) {
  const mk = S.markers[a.marker];
  return !!(mk && mk.type === 'command' && mk.side === side && mk.loc === 'available' && typeof a.hex === 'string' && C.getMap(S).has(a.hex) && commandContext(S, side));
}

/** 26.1: el SR puede colocarse en CUALQUIER hex a la vista del observador (Command; la unidad elegida en Light Mortars; todo el mapa con Piper Cub, 41.22).
 *  legalActions sólo ofrece hexes con enemigos (RULES_DOUBTS 11); apply acepta cualquier otro hex si existe la acción hermana (mismo activo/observador/modo). */
function srAnywhere(S, side, a, legal) {
  if (!a || typeof a.sr !== 'string') return false;
  const m = C.getMap(S); if (!m.has(a.sr)) return false;
  const sib = legal.find((x) => x.type === a.type && x.card === a.card && x.mode === a.mode && (x.spotter || null) === (a.spotter || null)
    && !!x.smoke === !!a.smoke && !!x.wp === !!a.wp && !!x.preplot === !!a.preplot && (a.type === 'airBarrage' || ['barrage', 'airStrike'].includes(a.mode)));
  if (!sib) return false;
  if (!a.spotter) return true;                                                  // Piper Cub (41.22): cualquier hex del mapa
  const sp = S.markers[a.spotter] || S.units[a.spotter]; if (!sp || !sp.hex) return false;
  if (a.card != null && asset(a.card).type === 'LightMortars') { const d = m.distance(sp.hex, a.sr); if (d < asset(a.card).srMin || d > asset(a.card).srMax) return false; }
  return L.hasLOS(m, sp.hex, a.sr, { terrainOnly: true, smoke: {} }).los;
}
function placeCommandActions(S, side) {
  const av = C.commandMarkers(S, side, 'available'); if (!av.length) return [];
  // 4.2: "en uno o varios hexes del mapa" (cualquiera). Se ofrecen los hexes que ponen bajo mando al menos una unidad propia (dentro del Radio de Mando
  // de alguna unidad en mapa) y sin enemigos solos (4.34 captura inmediata); un Command que no alcanza a ninguna unidad no aporta nada (ver RULES_DOUBTS AU-2).
  const m = C.getMap(S); const R = Math.max(0, S.cmdRadius[side]); const hexes = new Set();
  const enemyAt = new Set(C.unitList(S).filter((u) => u.side !== side && C.onMap(u)).map((u) => u.hex));
  for (const u of C.unitList(S)) if (u.side === side && C.onMap(u)) for (const h of m.within(u.hex, R)) if (!enemyAt.has(h) || h === u.hex) hexes.add(h);
  return [...hexes].sort().map((h) => ({ type: 'placeCommand', marker: av[0].id, hex: h }));
}
/** 4.33: un Command del hex puede acompañar a la unidad (todos o sólo algunos): subconjuntos de los marcadores presentes */
function carrySets(cm) {
  const ids = cm.map((m) => m.id).sort(); const out = [[]];
  if (ids.length > 3) { out.push(ids); return out; }
  for (let mask = 1; mask < (1 << ids.length); mask++) out.push(ids.filter((x, i) => mask & (1 << i)));
  return out;
}
function genBetween(S, side) {
  const out = [];
  for (const o of ordersAvailable(S, side)) out.push({ type: 'giveOrder', row: o.row, order: o.order, then: o.then });
  out.push(...placeCommandActions(S, side));
  return out;
}

// ---------------------------------------------------------------- preparación de la orden (activar, desplegar, mustear)
/** 30.21: ¿puede el pelotón desplegarse (en Mando Mission/Tactical y existe su escuadra)? */
const canDeployPlatoon = (S, u) => C.isPlatoon(u) && C.cmdStatus(S, u) !== 'none' && !!C.UNITS[C.squadKeyOf(u.key)];
function canActivate(S, u, name) {
  if (u.activated || !C.onMap(u) || u.done) return false;
  const D = C.def(u);
  if (name === 'Rally') return !!u.hit;
  // 30.1/30.21: la activación es libre de la capacidad de la unidad para la orden; un pelotón con hit marker F/M puede activarse para desplegarse
  // (el motivo principal del despliegue: las otras dos escuadras salen frescas) aunque él mismo no pueda disparar/mover
  if (['Fire', 'Move', 'Assault', 'Advance'].includes(name) && u.hit && canDeployPlatoon(S, u)) return true;
  if (name === 'Fire') return !C.cannotFire(u) && !!(D.front.ap || D.front.he || D.back.ap || D.back.he);
  if (name === 'Move' || name === 'Assault') return !C.cannotMove(u) && D.back.speed > 0;
  if (name === 'Advance') return !C.cannotMove(u);
  return false;
}
function genPrep(S, side) {
  const O = S.order, out = []; const name = O.name;
  for (const u of C.unitList(S)) {
    if (u.side !== side || !canActivate(S, u, name)) continue;
    const cost = freeMove(S, side) ? 0 : C.activationCost(S, u);
    if (!C.canPay(S, side, cost)) continue;
    out.push({ type: 'activate', unit: u.id });
  }
  const act = O.activated.map((id) => S.units[id]).filter(Boolean);
  for (const u of act) {
    if (!O.abandoned && !(O.dm && O.dm[u.id]) && canDeployPlatoon(S, u)) out.push({ type: 'deployPlatoon', unit: u.id });   // 30.21: antes de cualquier actividad, incluida la Abandonment (25)
    if (C.isLong(u) || C.def(u).kind === 'gun') out.push({ type: 'abandon', unit: u.id });
  }
  genFort(S, side, out);
  // muster (30.22): 3 escuadras activadas, mismo hex y nombre, frescas, en mando
  const groups = {};
  if (!O.abandoned) for (const u of act) if (!C.isPlatoon(u) && !(O.dm && O.dm[u.id]) && C.isFresh(u) && C.cmdStatus(S, u) !== 'none' && C.UNITS[C.platoonKeyOf(u.key)]) (groups[u.hex + u.key] = groups[u.hex + u.key] || []).push(u);
  for (const g of Object.values(groups)) if (g.length >= 3) {
    // 30.22: el pelotón lleva "el mismo fire arc que cualquiera de las escuadras": una opción por orientación distinta (sólo cañones/vehículos con facing diferente)
    const fs = C.isLong(g[0]) ? [...new Set(g.map((x) => x.facing))] : [null];
    if (fs.length < 2) out.push({ type: 'muster', units: g.slice(0, 3).map((x) => x.id) });
    else for (const f of fs) out.push({ type: 'muster', units: g.slice().sort((x, y) => (y.facing === f) - (x.facing === f)).slice(0, 3).map((x) => x.id), facing: f });
  }
  out.push(...placeCommandActions(S, side));
  if (['Advance', 'Assault', 'Move'].includes(name)) for (const id of S.hands[side]) if (asset(id).type === 'SmokeGrenades' && smokeTargets(S, side).length) { out.push({ type: 'smokeGrenades', card: id, wp: false }); break; }  // el WP (US) se decide marcador a marcador en la ventana smokePlace
  out.push(...rocketAPPlays(S, side, null)); // 45.2/45.13/45.14: "play during any order"
  out.push({ type: 'begin' }, { type: 'endOrder' }); // endOrder = pasar (20.1: el coste del cubo ya se pagó)
  return out;
}
/** hexes (de unidades activadas de infantería o vehículos blindados frescos) donde Smoke Grenades coloca humo (45.15) */
/** hexes donde Smoke Grenades puede colocar humo: el de cada unidad apta y los adyacentes (45.15) */
function smokeCandidates(S, side) {
  const m = C.getMap(S); const out = new Set();
  for (const h of smokeTargets(S, side)) { out.add(h); for (const n of m.neighbors(h, { onMapOnly: true })) out.add(n.label); }
  return [...out].sort();
}
function smokeTargets(S, side) {
  const hexes = new Set();
  for (const id of S.order.activated) { const u = S.units[id]; if (u && u.side === side && C.isFresh(u) && (C.isInf(u) || (C.isVeh(u) && C.def(u).front.armor))) hexes.add(u.hex); }
  return [...hexes];
}

// ---------------------------------------------------------------- reacciones (Return Fire 34.3, Op Fire 35.6)
/** opciones de reacción [{unit, target, ammo, pivot, special, melee}] del bando `side` contra `actor` */
function reactionOptions(S, side, win) {
  const actor = S.units[win.actor]; if (!actor || !actor.hex) return [];
  const out = [];
  // 34.31/35.61: AP si la unidad contra la que se reacciona es blindada, HE si tiene moral (a elección si ambas). En un movimiento COMBINADO (35.3) hay varias unidades en el hex
  // (vehículo blindado + infantería): se reacciona contra cualquiera de ellas, así que valen las dos munición.
  const grp = win.type === 'opFire' && Array.isArray(win.moved) ? win.moved.map((id) => S.units[id]).filter((x) => x && x.hex === actor.hex) : [];
  if (!grp.includes(actor)) grp.push(actor);
  const anyArmor = grp.some((x) => C.hasArmor(x)), anyMorale = grp.some((x) => C.hasMorale(x));
  const forceAmmo = anyArmor ? (anyMorale ? null : 'AP') : 'HE';
  for (const r of C.unitList(S)) {
    if (r.side !== side || !C.onMap(r) || r.spent || C.cannotFire(r) || r.activated) continue;
    if (win.type === 'opFire' && win.shot[r.id] && !(r.concealed > 0)) continue;
    const cost = C.reactionCost(S, r);
    if (!C.canPay(S, side, cost)) continue;
    { const fr = C.face(r); if (!fr || (!fr.ap && !fr.he)) continue; } // 34 / 34.31: sin FP (Mack Truck) no hay ataque de fuego, tampoco melé de Return/Op Fire
    if (r.hex === actor.hex) { out.push({ unit: r.id, melee: true }); continue; }
    if (C.inMelee(S, r)) continue; // 34.32d / 35.62d
    const mode = win.type === 'opFire' ? 'opfire' : 'return';
    const fo = SH.fireOptions(S, r, mode, [actor.hex], S.hands[side].length > 0);
    for (const o of fo) {
      if (o.special === 'SMOKE') continue;
      if (forceAmmo && o.ammo !== forceAmmo) continue; // 34.31/35.61
      out.push(Object.assign({ unit: r.id, target: o.target, ammo: o.ammo, pivot: o.pivot, special: o.special }, o.pf != null ? { pf: o.pf } : {}));
    }
  }
  return out;
}
function reactionActions(S, side, win) {
  const t = win.type;
  const out = [];
  for (const o of reactionOptions(S, side, win)) {
    if (o.melee) { out.push({ type: t, unit: o.unit, melee: true }); continue; }
    const act = Object.assign({ type: t, unit: o.unit, target: o.target, ammo: o.ammo, pivot: o.pivot, special: o.special }, o.pf != null ? { pf: o.pf } : {});
    out.push(act);
    for (const combo of rocketVariants(S, side, S.units[o.unit], o)) out.push(Object.assign({}, act, rocketFields(combo)));
  }
  return out;
}
/** abre la ventana de reacción del contrario si tiene alguna opción; devuelve true si se abrió */
function openWindow(S, type, actorId, extra = {}) {
  const actor = S.units[actorId]; if (!actor || !actor.hex) return false;
  const side = other(actor.side);
  const win = Object.assign({ type, side, actor: actorId, hex: actor.hex, shot: {} }, extra);
  const acts = reactionActions(S, side, win);
  const extras = reactionPlays(S, side, win).concat(concealedPlacements(S, side, win));
  if (!acts.length && !extras.length) return false;
  S.pending = win; return true;
}
/** Bazooka/Panzerfaust/RPzB (45.2, 45.13, 45.14): disparo AP extra de infantería fresca a alcance mínimo..máximo del hex actor */
function reactionPlays(S, side, win) {
  const out = (EXT.react || []).flatMap((f) => f(S, side, win)); const actor = S.units[win.actor]; // scen.js: s11 B (Fields of Fire)
  if (!actor || !actor.hex) return out;
  return out.concat(rocketAPPlays(S, side, null));   // 45.2/45.13/45.14 "Play during any order": contra cualquier blindado a su alcance, no sólo el que actúa
}
/** Bazooka / Panzerfaust / RPzB, opción (a) (45.2, 45.13, 45.14): "Play during any order. A fresh infantry unit not in melee makes a 17/41/33-FP (AP) attack at range 1-2 (Panzerfaust: 1)".
 *  `onlyHex` = null: cualquier hex con blindados enemigos (durante cualquier orden propia); hex: sólo contra ese hex (ventanas de Op/Return Fire: contra el que actúa). Una acción por (hex tirador, hex blanco). */
function rocketAPPlays(S, side, onlyHex) {
  const out = []; const m = C.getMap(S);
  const cards = []; for (const id of S.hands[side]) if (asset(id).fp && !cards.some((x) => asset(x).type === asset(id).type)) cards.push(id);
  if (!cards.length) return out;
  const targets = [...new Set(C.unitList(S).filter((e) => e.side !== side && C.onMap(e) && C.hasArmor(e) && !e.insideCrater && (!onlyHex || e.hex === onlyHex)).map((e) => e.hex))];
  for (const card of cards) {
    const c = asset(card); const seen = new Set();
    for (const u of C.unitList(S)) {
      if (u.side !== side || !C.onMap(u) || !C.isInf(u) || !C.isFresh(u) || C.inMelee(S, u)) continue;
      for (const h of targets) {
        const r = m.distance(u.hex, h); if (r < c.minRange || r > c.maxRange || seen.has(u.hex + h)) continue;
        if (!L.hasLOS(m, u.hex, h, SH.losOptsFor(S, u)).los) continue;
        seen.add(u.hex + h); out.push({ type: 'playReaction', card, unit: u.id, target: h }); // el AP fijo no depende de la unidad: una por hex
      }
    }
  }
  return out;
}

/** Armas ocultas (1.B, 5.B, 12.B): colocación durante una orden Move/Assault enemiga, justo tras un gasto de MP */
function concealedPlacements(S, side, P) {
  const out = []; if (!S.special.concealed || !S.concealed[side].length) return out;
  const free5 = S.scenario === 5 && (!P || P.type === 'returnFire' || P.type === 'opFire'); // 5.B: "At any time after the first MP of the game has been spent"
  if (!free5 && (!P || P.type !== 'opFire')) return out;
  if (S.scenario === 5 && !S.mpSpent && !(P && P.type === 'opFire')) return out;
  const m = C.getMap(S); const uid = S.concealed[side].find((id) => S.units[id]); if (!uid) return out; const u = S.units[uid];
  const maxR = Math.min(12, Math.max(...['ap', 'he'].map((k) => (C.def(u).front[k] ? C.def(u).front[k][1] * 3 : 0))));
  const actor = P && P.actor ? S.units[P.actor] : null;
  const seers = S.scenario === 5 ? C.unitList(S).filter((x) => x.side !== side && C.onMap(x)) : (actor ? [actor] : []);   // 5.B: "within LOS of a US unit" (cualquiera); 1.B/12.B: el último en gastar MP
  const seen = new Set();
  // 1.B/12.B: "may place ... into any building or woods hex" (sin exigir LOS ni alcance: sólo los disparos los exigen); 5.B: "any hex within LOS of a US unit" (con bocage)
  const cand = S.scenario === 5 ? [...new Set(seers.flatMap((sx) => m.within(sx.hex, maxR)))] : m.labels;
  for (const h of cand) {
    if (seen.has(h)) continue; seen.add(h);
    if (C.unitsAt(S, h).some((x) => x.side !== side) || seers.some((x) => x.hex === h)) continue;
    if (S.scenario === 5 && !concealedSeer(S, h, seers, maxR).length) continue;
    const t = C.terrainAt(S, h);
    if (S.scenario !== 5 && t.type !== 'building' && t.type !== 'woods') continue;
    if (C.isVeh(u) && (T.entryCost(C.modeOf(u), C.terrainForCost(S, h), { alongRoad: true }) === Infinity || (C.columnTerrain(S, h) && C.columnLoad(S, h) + (C.isPlatoon(u) ? 3 : 1) > 3))) continue; // 24.10x: un vehículo no se coloca en hex impasable/sobrecargado
    out.push({ type: 'placeConcealed', unit: uid, hex: h });
  }
  return out;
}
/** unidades enemigas con LOS al hex h de colocación (5.B: además la LOS debe cruzar un hexside de Bocage DEL hex de colocación) */
function concealedSeer(S, h, seers, maxR) {
  const m = C.getMap(S); const sm = C.smokeMap(S);
  return seers.filter((x) => x.hex !== h && m.distance(x.hex, h) <= maxR && L.hasLOS(m, h, x.hex, { smoke: sm }).los &&
    (S.scenario !== 5 || L.trace(m, h, x.hex, 0).crossings.some((c) => c.type === 'bocage' && (c.u === h || c.v === h))));
}
function closeWindow(S) { S.pending = null; for (const u of C.unitList(S)) if (u.concealed) delete u.concealed; }
function genPending(S, side) {
  const P = S.pending, out = [];
  switch (P.type) {
    case 'returnFire': case 'opFire':
      out.push(...reactionActions(S, side, P), ...reactionPlays(S, side, P), ...concealedPlacements(S, side, P), ...placeCommandActions(S, side), { type: 'passReaction' });
      break;
    case 'meleeTarget':
      for (const id of P.options) out.push({ type: 'chooseMeleeTarget', unit: id });
      break;
    case 'counterbattery': {
      for (const id of new Set(S.hands[side])) if (asset(id).type === 'Counterbattery') { out.push({ type: 'counterbattery', card: id }); break; }
      if (S.scenario === 4 && P.card && asset(P.card).type === 'HeavyBattery' && side === 'US') for (const id of S.hands.US) if (asset(id).type === 'FighterBomber') { out.push({ type: 'counterbattery', card: id }); break; } // 4.C
      out.push({ type: 'passReaction' });
      break;
    }
    case 'airSecond': { const t2 = barrageTargets(S, side, P.card, 'airSecond'); out.push(...t2); if (!t2.length) out.push({ type: 'passReaction' }); break; } // 45.6/45.7: "conducts two consecutive aircraft barrages": el segundo no es opcional si hay SR posible
    case 'airImpact': for (const h of P.hexes) out.push({ type: 'airImpact', hex: h }); break; // 26.6
    case 'letsGo':
      for (const u of C.unitList(S)) if (u.side === 'US' && C.isInf(u) && u.hit && C.onMap(u)) out.push({ type: 'playReaction', card: P.card, unit: u.id });
      out.push({ type: 'passReaction' }); break;
    case 'sniperTarget': for (const m of C.commandMarkers(S, other(side), 'map')) out.push({ type: 'sniperTarget', marker: m.id }); break;
    case 'sniperResponse': out.push({ type: 'sniperResponse', choice: 'eliminate' }, { type: 'sniperResponse', choice: 'lowerCnC' }); break;
    case 'reinfElect': out.push({ type: 'reinfElect', take: true }, { type: 'reinfElect', take: false }); break;
    case 'placeMines': out.push(...minePlacementActions(S, P)); break;
    default: if (EXT.pending[P.type]) out.push(...EXT.pending[P.type](S, side, P)); break;
  }
  return out;
}

// ---------------------------------------------------------------- fase de acción
function activeUnits(S) { return S.order.activated.map((id) => S.units[id]).filter((u) => u && !u.done); }
function genAct(S, side) {
  const O = S.order, name = O.name, out = [];
  switch (name) {
    case 'Rally': for (const u of activeUnits(S)) if (u.hit) out.push({ type: 'rally', unit: u.id }); break;
    case 'Fire': case 'Assault': genFire(S, side, out, name === 'Assault'); if (name === 'Assault') { genMove(S, side, out, 'Assault'); fortChoice(S, out); } break;
    case 'Move': genMove(S, side, out, 'Move'); fortChoice(S, out); break;
    case 'Advance': genAdvance(S, side, out); fortChoice(S, out); break;
    case 'Asset': genAsset(S, side, out); break;
    default: break;
  }
  genFort(S, side, out);
  if (!O.autoEnd) out.push(...rocketAPPlays(S, side, null)); // 45.2/45.13/45.14: "play during any order" (también la propia)
  for (const f of EXT.act) f(S, side, out, name); // scen.js: s8 F (movimiento combinado con coste doble), s8 E (unidades estáticas)
  if (name !== 'Asset' || !O.autoEnd) { out.push(...placeCommandActions(S, side)); }
  for (const u of activeUnits(S)) if (name === 'Move' || name === 'Assault') out.push({ type: 'doneUnit', unit: u.id });
  out.push({ type: 'endOrder' });
  return out;
}
function genFire(S, side, out, assault) {
  for (const u of activeUnits(S)) {
    if (u.hit && C.cannotFire(u)) continue;
    if (assault && (u.fired || u.mp < 1)) continue;
    if (C.inMelee(S, u)) {
      out.push({ type: 'melee', unit: u.id });
      if (!u.hit && S.hands[side].length && (C.face(u).sp || '').includes('F') && SH.flameCandidates(S, u).length) out.push({ type: 'melee', unit: u.id, special: 'FLAME', discard: null }); // 44.2
      continue;
    }
    const specials = S.hands[side].length > 0;
    for (const o of SH.fireOptions(S, u, assault ? 'assault' : 'fire', null, specials)) {
      const act = Object.assign({ type: 'fire', unit: u.id, target: o.target, ammo: o.ammo, pivot: o.pivot, special: o.special, discard: null }, o.wp ? { wp: true } : {}, o.pf != null ? { pf: o.pf } : {});
      out.push(act);
      for (const combo of rocketVariants(S, side, u, o)) out.push(Object.assign({}, act, rocketFields(combo))); // 45.2b/45.13b/45.14b (cada carta jugada suma +1D: 10.b, efectos acumulativos)
    }
  }
}
/** Bazooka / Panzerfaust / RPzB, opción (b) (45.2, 45.13, 45.14): "+1D si la unidad hace un ataque HE contra un hex con edificio o fortificación a alcance 1-2 (Panzerfaust: adyacente)".
 *  Es un MODIFICADOR del ataque que la unidad ya hace (orden Fire/Assault propia, Op Fire o Return Fire), no un disparo extra. Devuelve los ids de carta aplicables. */
function rocketVariants(S, side, u, o) {
  if (o.ammo !== 'HE' || !C.isInf(u) || !C.isFresh(u) || C.inMelee(S, u) || !S.hands[side].length) return [];
  const r = C.getMap(S).distance(u.hex, o.target);
  const bld = C.terrainAt(S, o.target).type === 'building' || C.markerList(S).some((x) => x.hex === o.target && (C.FORT_TYPES.includes(x.type) || C.HARMFUL.includes(x.type)));
  if (!bld) return [];
  // 10.b: "Multiple reactions may be conducted in response to the same game situation. All effects of consecutively-played reactions are cumulative": cada carta de cohete elegible suma +1D.
  // Una variante por multiconjunto de tipos (las cartas del mismo tipo son intercambiables: se usan las de menor id); como mucho 4 cartas (más no cambia la escalera de dados).
  const byType = {}; for (const id of S.hands[side].slice().sort((x, y) => x - y)) { const c = asset(id); if (c.fp && r >= c.minRange && r <= c.maxRange) (byType[c.type] = byType[c.type] || []).push(id); }
  const types = Object.keys(byType).sort(); const out = []; const need = o.special ? 1 : 0;   // la acción especial y las cartas de cohete cuestan una carta cada una
  const rec = (i, acc) => {
    if (i === types.length) { if (acc.length && acc.length <= 4 && S.hands[side].length >= acc.length + need) out.push(acc.slice()); return; }
    for (let n = 0; n <= byType[types[i]].length && acc.length + n <= 4; n++) rec(i + 1, acc.concat(byType[types[i]].slice(0, n)));
  };
  rec(0, []);
  return out.sort((x, y) => x.length - y.length || x[0] - y[0]);
}
/** campos de acción de una variante de cohetes: `rocket` = primera carta, `rocketX` = cartas adicionales (cada una +1D) */
const rocketFields = (combo) => (combo.length > 1 ? { rocket: combo[0], rocketX: combo.slice(1) } : { rocket: combo[0] });
const rocketCards = (a) => (a.rocket != null ? [a.rocket].concat(a.rocketX || []) : []);
/** 35.3: reparto de la cobertura 0 en un grupo que mueve. Cada escuadra blindada cubre a UNA escuadra de infantería; cada pelotón blindado, a UN pelotón de infantería o a hasta TRES escuadras.
 *  Devuelve {sq, pl} = nº de escuadras / pelotones blindados del grupo. */
function caAllowance(units) {
  let sq = 0, pl = 0;
  for (const v of units) if (C.isVeh(v) && C.def(v).front.armor) { if (C.isPlatoon(v)) pl++; else sq++; }
  return { sq, pl };
}
/** ¿puede reclamar cobertura 0 este conjunto de unidades de infantería del grupo? (p pelotones de infantería usan p pelotones blindados; las escuadras, primero las escuadras blindadas y luego 3 por pelotón blindado libre) */
function caFeasible(al, infUnits) {
  const p = infUnits.filter((u) => C.isPlatoon(u)).length, q = infUnits.length - p;
  if (p > al.pl) return false;
  return Math.max(0, q - al.sq) <= (al.pl - p) * 3;
}
/** 35.3-d: los conjuntos MAXIMALES de infantería que pueden reclamar (el jugador elige cuál; reclamar menos no le favorece). Sólo hay variantes si existe más de uno. */
function caChoices(units) {
  const al = caAllowance(units); if (!al.sq && !al.pl) return [];
  const inf = units.filter((u) => C.isInf(u)); if (inf.length < 2) return [];
  const ok = [];
  for (let mask = 1; mask < (1 << inf.length); mask++) { const g = inf.filter((_, k) => mask & (1 << k)); if (caFeasible(al, g)) ok.push({ mask, ids: g.map((x) => x.id).sort() }); }
  const maximal = ok.filter((x) => !ok.some((y) => y !== x && (y.mask & x.mask) === x.mask && y.mask !== x.mask));
  return maximal.length > 1 ? maximal.map((x) => x.ids) : [];
}
function genMove(S, side, out, name) {
  const act = moverFilter(S, activeUnits(S)); // 35.1: un movimiento se completa antes de empezar otro (salvo grupo del mismo hex)
  for (const u of act) {
    if (C.cannotMove(u) || u.mp <= 0) continue;
    const cm = C.commandMarkers(S, side, 'map').filter((m) => m.hex === u.hex); const carryOpts = carrySets(cm);
    for (const so of MV.stepOptions(S, u, name)) {
      const pivots = C.isLong(u) ? [0, 1, -1] : [0];
      for (const p of pivots) for (const carry of carryOpts) out.push({ type: 'move', units: [u.id], to: so.to, pivot: p, carry, breach: false, discard: null });
    }
    // brecha de bocage (42.12): sólo Move, vehículo de oruga, descartar un activo; gasta TODOS los MP (aunque el coste supere los MP)
    if (name === 'Move' && C.isVeh(u) && C.modeOf(u) === 'track' && S.hands[side].length) {
      for (const n of C.getMap(S).neighbors(u.hex, { onMapOnly: true })) {
        if ((n.dir !== u.facing && n.dir !== H_opp(u.facing))) continue;
        const bi = MV.stepInfo(S, u, n.label, 'Move');
        if (bi.ok && bi.edge === 'bocage' && bi.bog === 'bocage') for (const p of [0, 1, -1]) for (const carry of carryOpts) out.push({ type: 'move', units: [u.id], to: n.label, pivot: p, carry, breach: true, discard: null }); // 4.33: el Command puede acompañar también en la brecha
      }
    }
    // brecha de obstáculo anticarro (42.81)
    if (name === 'Move' && S.hands[side].length && ((C.isVeh(u) && C.modeOf(u) === 'track') || /Engineer/.test(u.key))) {
      for (const n of C.getMap(S).neighbors(u.hex, { onMapOnly: true })) if (n.edgeType === 'tankObstacle' && !S.breaches[n.edge]) out.push({ type: 'breachObstacle', unit: u.id, edge: n.edge, discard: null });
    }
    // giro estacionario (35.23): 1 MP
    if (C.isLong(u) && u.mp >= 1) for (let f = 0; f < 6; f++) if (f !== u.facing) out.push({ type: 'pivot', unit: u.id, facing: f });
    // salir del mapa (22.2)
    if (V.exitAllowed(S, u) && (name === 'Advance' || u.mp >= 1)) for (const carry of carrySets(C.commandMarkers(S, side, 'map').filter((m) => m.hex === u.hex))) out.push(carry.length ? { type: 'exit', unit: u.id, carry } : { type: 'exit', unit: u.id });
    // desenganchar (44.6)
    if (/U/.test(C.def(u).back.sp || '') && C.isFresh(u) && u.mp >= 6 && C.def(u).unhook) out.push({ type: 'unhook', unit: u.id });
    // cráter (42.42)
    if (C.isInf(u) && C.terrainAt(S, u.hex).craters && u.mp >= 2) { if (u.insideCrater || craterMarkersLeft(S)) out.push({ type: 'insideCrater', unit: u.id, enter: !u.insideCrater }); }
  }
  // movimiento en grupo (35, 3.er párrafo): las unidades activadas que están en el mismo hex pueden mover juntas (cualquier tipo);
  // el grupo puede separarse después. Con un vehículo blindado en el grupo, la infantería reclama cover 0 (35.3; se asigna en `move`).
  const byHex = {};
  for (const u of act) { if (C.cannotMove(u) || u.mp <= 0) continue; (byHex[u.hex] = byHex[u.hex] || []).push(u); }
  for (const hex of Object.keys(byHex)) {
    const all = byHex[hex]; if (all.length < 2) continue;
    const pool = all.slice().sort((a, b) => (C.isVeh(b) ? 1 : 0) - (C.isVeh(a) ? 1 : 0)); // vehículos primero (orden estable)
    const base = pool.slice(0, 6); const subsets = [];
    for (let mask = 1; mask < (1 << base.length); mask++) { const g = base.filter((_, k) => mask & (1 << k)); if (g.length >= 2) subsets.push(g); }
    if (pool.length > 6) subsets.push(pool);   // más de 6 unidades: además, todas juntas
    const carryOpts = carrySets(C.commandMarkers(S, side, 'map').filter((m) => m.hex === hex));
    for (const n of C.getMap(S).neighbors(hex, { onMapOnly: true })) {
      const okU = new Set(pool.filter((g) => { const i = MV.stepInfo(S, g, n.label, name); return i.ok && i.cost <= g.mp + 1e-9; }).map((g) => g.id));
      if (okU.size < 2) continue;
      for (const g of subsets) {
        if (!g.every((x) => okU.has(x.id))) continue;
        { // 24.102: el límite de apilamiento En Columna (3) cuenta a TODO el grupo que entra junto, no sólo a cada unidad por separado
          let load = C.columnLoad(S, n.label), over = false;
          for (const x of g) { const i = MV.stepInfo(S, x, n.label, name); if (i.ok && i.column) { load += C.isPlatoon(x) ? 3 : 1; if (load > 3) over = true; } }
          if (over) continue;
        }
        const pivots = g.some((x) => C.isLong(x)) ? [0, 1, -1] : [0];
        const cas = caChoices(g);   // 35.3-d: el jugador elige qué escuadra(s)/pelotón reclaman la cobertura 0 cuando hay más elegibles que cupo
        for (const p of pivots) for (const carry of carryOpts) {
          if (!cas.length) out.push({ type: 'move', units: g.map((x) => x.id), to: n.label, pivot: p, carry, breach: false, discard: null });
          else for (const ca of cas) out.push({ type: 'move', units: g.map((x) => x.id), to: n.label, pivot: p, carry, breach: false, discard: null, ca });
        }
      }
    }
  }
}
function genAdvance(S, side, out) {
  for (const u of activeUnits(S)) {
    if (C.cannotMove(u)) continue;
    const cm = C.commandMarkers(S, side, 'map').filter((m) => m.hex === u.hex); const carryOpts = carrySets(cm);
    const m = C.getMap(S);
    if (C.isLong(u)) {
      for (let f = 0; f < 6; f++) if (f !== u.facing) out.push({ type: 'advance', unit: u.id, to: null, facing: f, carry: [] }); // sólo pivotar
      out.push({ type: 'advance', unit: u.id, to: null, facing: u.facing, carry: [] });
    }
    if (u.insideCrater && u.craterUsed) continue; // 42.42-b: quien entró en el cráter en esta orden Advance no puede salir de él (no se puede entrar y salir en la misma orden)
    for (const n of m.neighbors(u.hex, { onMapOnly: true })) {
      const info = MV.stepInfo(S, u, n.label, 'Advance'); if (!info.ok) continue;
      if (C.isLong(u)) {
        for (let f = 0; f < 6; f++) { const front = n.dir === u.facing || n.dir === H_opp(u.facing); if (front || f === n.dir || f === H_opp(n.dir)) for (const carry of carryOpts) out.push({ type: 'advance', unit: u.id, to: n.label, facing: f, carry }); }
      } else for (const carry of carryOpts) out.push({ type: 'advance', unit: u.id, to: n.label, facing: null, carry });
    }
    if (V.exitAllowed(S, u)) for (const carry of carrySets(cm)) out.push(carry.length ? { type: 'exit', unit: u.id, carry } : { type: 'exit', unit: u.id });
  }
  // 42.42: infantería activada para Advance entra/sale GRATIS del cráter, pero no ambas cosas en la misma orden (aunque ya haya avanzado)
  for (const id of S.order.activated) {
    const u = S.units[id];
    if (u && C.isInf(u) && C.onMap(u) && !u.craterUsed && C.terrainAt(S, u.hex).craters && !C.inMelee(S, u)) { if (u.insideCrater || craterMarkersLeft(S)) out.push({ type: 'insideCrater', unit: u.id, enter: !u.insideCrater }); }
  }
}
const H_opp = (d) => (d + 3) % 6;

// ---------------------------------------------------------------- órdenes de Asset (33)
function spotterOptions(S, side) { return C.commandMarkers(S, side, 'map').map((m) => m.id); }
/** SR candidatos (heurística: hexes con enemigos visibles desde el spotter) -> [{spotter, sr}] */
function barrageTargets(S, side, cardId, mode) {
  const c = asset(cardId); const out = []; const m = C.getMap(S);
  const enemyHexes = new Set(); for (const u of C.unitList(S)) if (C.onMap(u) && u.side !== side) enemyHexes.add(u.hex); for (const s of C.markerList(S)) if (s.type === 'sighting' && s.side !== side && s.hex) enemyHexes.add(s.hex);
  const smokeOpts = c.smoke ? [false, true] : [false];
  const piper = side === 'US' && S.air === 'US' && /Battery$/.test(c.type);
  const spots = [];
  if (c.type === 'LightMortars') { for (const u of C.unitList(S)) if (u.side === side && C.onMap(u) && C.isInf(u) && C.isFresh(u) && !C.inMelee(S, u)) spots.push({ id: u.id, hex: u.hex }); }
  else { for (const mk of C.commandMarkers(S, side, 'map')) spots.push({ id: mk.id, hex: mk.hex }); if (piper) spots.push({ id: null, hex: null }); }
  for (const sp of spots) {
    for (const h of enemyHexes) {
      if (sp.hex) {
        if (c.type === 'LightMortars') { const d = m.distance(sp.hex, h); if (d < c.srMin || d > c.srMax) continue; }
        if (!L.hasLOS(m, sp.hex, h, { terrainOnly: true, smoke: {} }).los) continue;
      }
      for (const smoke of smokeOpts) {
        const preplots = (c.accuracyFate && !c.air && S.fate === side && c.type !== 'LightMortars') ? [false, true] : [false];
        for (const preplot of preplots) {
          if (mode === 'airSecond') out.push({ type: 'airBarrage', spotter: sp.id, sr: h });
          else out.push({ type: 'playAsset', card: cardId, mode: c.air ? (asset(cardId).air && S.air !== side ? 'airFlip' : 'airStrike') : 'barrage', spotter: sp.id, sr: h, smoke, wp: false, preplot });
          if (smoke && side === 'US') out.push({ type: 'playAsset', card: cardId, mode: 'barrage', spotter: sp.id, sr: h, smoke: true, wp: true, preplot });
        }
      }
    }
  }
  return out;
}
/** 26.1: el Spotting Round puede ponerse en CUALQUIER hex con LOS (sólo terreno, sin hindrances) desde el spotter (Light Mortars: además a 2..24 hexes).
 *  legalActions sólo enumera los hexes con enemigos (acota el número de acciones, RULES_DOUBTS 11); apply acepta además cualquier otro SR válido. */
function srValid(S, c, spotterId, hex) {
  const m = C.getMap(S); if (!hex || !m.has(hex)) return false;
  if (!spotterId) return true; // Air Support propio (45.6/Piper): sin spotter
  const sp = S.markers[spotterId] || S.units[spotterId]; if (!sp || !sp.hex) return false;
  if (c.type === 'LightMortars') { const d = m.distance(sp.hex, hex); if (d < c.srMin || d > c.srMax) return false; }
  return L.hasLOS(m, sp.hex, hex, { terrainOnly: true, smoke: {} }).los;
}
function srRelaxed(S, a, legal) {
  if (!a || (a.type !== 'playAsset' && a.type !== 'airBarrage') || !a.sr) return false;
  const key = (x) => canon(Object.assign({}, x, { sr: null }));
  const k = key(a); if (!legal.some((x) => x.type === a.type && x.sr && key(x) === k)) return false;
  const card = a.card != null ? a.card : (S.pending && S.pending.card);
  return card != null && srValid(S, asset(card), a.spotter, a.sr);
}
/** 41.12: sólo hay doce marcadores Inside Crater */
const craterMarkersLeft = (S) => C.unitList(S).filter((x) => x.insideCrater).length < 12;
function genAsset(S, side, out) {
  if (S.order.autoEnd) return;
  const seen = new Set();
  for (const id of S.hands[side]) {
    const c = asset(id);
    if (c.kind !== 'order') continue;
    const key = c.type + (c.smoke ? 's' : ''); if (seen.has(key)) continue; seen.add(key);
    if (c.barrage) {
      if (S.special.noBarrageTurn && S.special.noBarrageTurn.side === side && S.special.noBarrageTurn.turn === S.turn && !c.air) continue; // 5.C
      if (c.air) {
        if (S.air !== side) {
          out.push({ type: 'playAsset', card: id, mode: 'airFlip', spotter: null, sr: null, smoke: false, wp: false, preplot: false });
          if (S.scenario === 3 && side === 'GE') for (const t of barrageTargets(S, side, id, 'first').filter((x) => x.mode === 'airFlip')) out.push(Object.assign({}, t, { mode: 'preRegistered' }));   // 3.B no depende de quién tenga el Air
          continue;
        }
      }
      out.push(...barrageTargets(S, side, id, 'first'));
      if (S.scenario === 3 && side === 'GE' && c.air) { /* 3.B pre-registered: se ofrece como Heavy Battery automática */
        for (const t of barrageTargets(S, side, id, 'first').filter((x) => x.mode === 'airStrike')) out.push(Object.assign({}, t, { mode: 'preRegistered' }));
      }
    } else if (c.type === 'CommandControl') {
      for (const mk of C.markerList(S).filter((x) => x.type === 'command' && x.loc === 'map')) {
        out.push({ type: 'playAsset', card: id, mode: 'flipCommand', marker: mk.id }); // 45.3: "any one Command marker" en el mapa, amigo o enemigo, a su otra cara (los usos útiles: propio Tactical->Mission, rival Mission->Tactical)
      }
    } else if (c.type === 'Demolitions') {
      for (const u of C.unitList(S)) {
        if (u.side !== 'US' || !C.onMap(u) || !C.isInf(u) || !C.isFresh(u)) continue;
        const hexes = /Engineer/.test(u.key) ? C.getMap(S).within(u.hex, 1) : [u.hex];
        for (const h of hexes) for (const mk of C.markerList(S).filter((x) => x.hex === h && (C.FORT_TYPES.includes(x.type) || C.HARMFUL.includes(x.type)))) {
          out.push({ type: 'playAsset', card: id, mode: 'demolish', marker: mk.id, unit: u.id, fateReturn: false });
          if (S.fate === 'US') out.push({ type: 'playAsset', card: id, mode: 'demolish', marker: mk.id, unit: u.id, fateReturn: true });
        }
      }
    }
  }
  const dup = new Set(); const res = out.filter((a) => { const k = canon(a); if (dup.has(k)) return false; dup.add(k); return true; }); out.length = 0; out.push(...res);
}

// ================================================================== resolución de acciones (handlers)
const HANDLERS = {};
const H$ = (type, fn) => { HANDLERS[type] = fn; };

// ---------------------------------------------------------------- despliegue
function finishPlacementIfDone(S, rng, log) {
  const P = S.placement; const side = P.side;
  const left = C.unitList(S).some((u) => u.side === side && u.loc === 'pending') || C.markerList(S).some((m) => m.side === side && m.loc === 'pending' && m.type !== 'command');
  if (left) return;
  P.i++;
  if (P.i < P.order.length) { P.side = P.order[P.i]; return; }
  // 60.5 "Infantry and gun units MAY set up inside allotted Bunkers, Pillboxes and Entrenchments": entrar es una elección del jugador (L:60.5-e2).
  // Tras colocar el último bando, cada bando (en el orden de colocación) con alguna entrada posible decide qué unidades entran (enterFort) y termina con fortDone.
  const fs = P.order.filter((sd) => fortOptions(S, sd).length);
  if (fs.length) { P.stage = 'fort'; P.fortSides = fs; P.fi = 0; P.side = fs[0]; if (log) log.push({ e: 'fortStage', side: fs[0], options: fortOptions(S, fs[0]).length }); return; }
  closePlacement(S, rng, log);
}
/** 60.5: unidades (infantería/cañón visibles en el mapa) que aún pueden entrar en una fortificación de su hex con sitio */
function fortOptions(S, side) {
  const out = [];
  for (const u of C.unitList(S)) {
    if (u.side !== side || !u.hex || u.loc !== 'map' || u.hidden || u.fort || C.isVeh(u)) continue;
    for (const m of MV.fortMarkersAt(S, u.hex)) if (MV.fortCapacityLeft(S, m, u.side) >= (C.isPlatoon(u) ? 3 : 1)) out.push({ type: 'enterFort', unit: u.id, fort: m.id });
  }
  return out;
}
/** fin de la elección de fuertes de un bando: pasa al siguiente o cierra la colocación */
function fortAdvance(S, rng, log) {
  const P = S.placement; P.fi++;
  if (P.fi < P.fortSides.length) { P.side = P.fortSides[P.fi]; if (log) log.push({ e: 'fortStage', side: P.side, options: fortOptions(S, P.side).length }); return; }
  closePlacement(S, rng, log);
}
function closePlacement(S, rng, log) {
  const P = S.placement;
  const why = P.why; S.placement = null; S.phase = 'play';
  if (log) log.push({ e: 'placementDone', why });
  if (why === 'reinforce') runTurnEnd(S, rng, log);
}
H$('deploy', (S, a, rng, log) => {
  const u = S.units[a.unit]; const m = C.getMap(S);
  u.hex = a.hex; u.loc = 'map'; C.settleColumn(S, u); // 24.101: En Columna al entrar en edificio/bosque
  if (C.isLong(u)) {
    if (a.facing != null) u.facing = ((a.facing % 6) + 6) % 6;
    else {
      const en = C.unitList(S).filter((x) => x.hex && x.side !== u.side && !x.hidden).map((x) => x.hex);
      const tgt = en.length ? en.sort((p, q) => m.distance(u.hex, p) - m.distance(u.hex, q))[0] : m.labels[Math.floor(m.labels.length / 2)];
      u.facing = tgt === u.hex ? 0 : ST.facingToward(m, u.hex, tgt);
    }
  }
  // al desplegar todas las unidades iguales del mismo grupo se pueden seguir colocando: la acción coloca UNA unidad
  log.push({ e: 'deploy', unit: u.id, hex: a.hex, facing: u.facing });
  finishPlacementIfDone(S, rng, log);
});
H$('setupDeploy', (S, a, rng, log, side) => {
  const u = S.units[a.unit]; const sk = C.squadKeyOf(u.key); const ids = [];
  for (let i = 0; i < 3; i++) { const q = C.spawnUnit(S, sk, u.side, u.hex, { facing: u.facing, column: u.column, fort: u.fort, insideCrater: u.insideCrater, force: u.force, loc: 'map', ...(u.static ? { static: true } : {}) }); ids.push(q.id); if (i === 0 && u.hit) { q.hit = u.hit; u.hit = null; } }
  S.setupDeployed = S.setupDeployed || {}; S.setupDeployed[side] = (S.setupDeployed[side] || 0) + 1;
  delete S.units[u.id]; log.push({ e: 'setupDeploy', unit: u.id, squads: ids });
});
H$('placeMarker', (S, a, rng, log) => {
  const mk = S.markers[a.marker]; mk.hex = a.hex; mk.loc = 'map';
  if (mk.type === 'pillbox' || mk.type === 'bunker') mk.facing = a.facing != null ? ((a.facing % 6) + 6) % 6 : 0;
  log.push({ e: 'placeMarker', marker: mk.id, type: mk.type, hex: a.hex });
  finishPlacementIfDone(S, rng, log);
});
H$('placeBreach', (S, a, rng, log) => {
  const mk = S.markers[a.marker]; S.breaches[a.edge] = 'tankObstacle'; delete S.markers[mk.id]; log.push({ e: 'breach', edge: a.edge, type: 'tankObstacle' });
  finishPlacementIfDone(S, rng, log);
});
H$('skipPlacement', (S, a, rng, log, side) => {
  for (const m of C.markerList(S)) if (m.side === side && m.loc === 'pending' && m.type !== 'command') delete S.markers[m.id];
  for (const u of C.unitList(S)) if (u.side === side && u.loc === 'pending') { u.loc = 'future'; u.hex = null; }
  log.push({ e: 'skipPlacement', side }); finishPlacementIfDone(S, rng, log);
});
H$('chooseAxis', (S, a, rng, log) => { S.axis = a.corner; log.push({ e: 'axis', corner: a.corner }); advanceSplit(S); });
H$('splitForce', (S, a, rng, log, side) => {
  const total = C.commandMarkers(S, side).length; const cmd = Math.max(0, Math.min(total, a.cmd == null ? 0 : a.cmd | 0));
  ST.applySplit(S, side, a.reinforce, cmd); log.push({ e: 'split', side, reinforce: a.reinforce, cmd }); advanceSplit(S);
});
H$('hideFort', (S, a, rng, log) => {
  const f = S.markers[a.fort], mk = S.markers[a.marker]; f.hidden = mk.id; f.loc = 'hidden'; f.hex = null; log.push({ e: 'hideFort', fort: f.id, marker: mk.id });
  finishPlacementIfDone(S, rng, log);
});
H$('hide', (S, a, rng, log) => {
  const u = S.units[a.unit], mk = S.markers[a.marker]; u.hex = mk.hex; u.hidden = mk.id; u.loc = 'map'; C.settleColumn(S, u); log.push({ e: 'hide', unit: u.id, marker: mk.id }); // 24.91/24.101: un vehículo bajo un Hidden en un edificio/bosque también está En Columna
  finishPlacementIfDone(S, rng, log);
});

// ---------------------------------------------------------------- órdenes: darlas / terminarlas
H$('giveOrder', (S, a, rng, log, side) => {
  if (!S.matrix[a.row]) fail('no cube');
  S.matrix[a.row]--; S.used++;
  const cost = freeMove(S, side) ? 0 : a.row;
  C.pay(S, side, cost, log, 'cube row ' + a.row);
  S.order = { side, row: a.row, name: a.order, via: null, stage: 'prep', activated: [], autoEnd: false };
  if (a.order === 'Sniper') { S.sniper = side; S.order.name = a.then; S.order.via = 'Sniper'; log.push({ e: 'sniper', side }); }
  const name = S.order.name;
  log.push({ e: 'order', side, row: a.row, order: a.order, then: a.then || null, cost });
  if (SUPPORT.includes(name)) { drawCards(S, side, TB.SUPPORT_DRAW[side][name], rng, log); completeOrder(S, rng, log); return; }
  if (name === 'Asset') S.order.stage = 'act';
});
H$('endOrder', (S, a, rng, log) => completeOrder(S, rng, log));
H$('begin', (S, a, rng, log) => { S.order.stage = 'act'; log.push({ e: 'begin', order: S.order.name }); });
H$('placeCommand', (S, a, rng, log, side) => {
  const mk = S.markers[a.marker]; mk.loc = 'map'; mk.hex = a.hex; mk.face = 'mission'; log.push({ e: 'placeCommand', marker: mk.id, side, hex: a.hex });
});

function completeOrder(S, rng, log) {
  const side = S.order.side;
  for (const u of C.unitList(S)) { u.activated = false; u.done = false; u.mp = 0; u.spent = false; u.fired = false; delete u.combinedArms; delete u.craterUsed; } // 30.3, 34.33, 35.63
  for (const id of S.order.smokeMarkers || []) { const mk = S.markers[id]; if (mk && mk.strength === 5) { mk.strength = 2; log.push({ e: 'smokeDepleted', hex: mk.hex }); } } // 45.15: los Smoke de Smoke Grenades se debilitan al acabar la orden
  if (S.special.s7A === true && side === 'GE') S.special.s7A = 'done'; // 7.A
  if (S.special.forceAsset && S.special.forceAsset[side] > 0 && S.order.name === 'Asset') S.special.forceAsset[side]--; // 2.B
  log.push({ e: 'orderEnd', side, order: S.order.name });
  S.order = null; S.stats.orders++;
  if (S.turnEnd) { runTurnEnd(S, rng, log); return; }   // orden inline de un evento (Dash/Snap Shot): se reanuda el fin de turno
  if (S.matrix.every((c) => !c)) endTurn(S, rng, log, side); // 21.12: turno termina cuando no quedan cubos
}

// ---------------------------------------------------------------- activación (30.1) y especiales previas
H$('activate', (S, a, rng, log, side) => {
  const u = S.units[a.unit]; const O = S.order;
  const cost = freeMove(S, side) ? 0 : C.activationCost(S, u);
  C.pay(S, side, cost, log, 'activate ' + u.id); delete u.malfunction;   // Weapon Malfunction (50): se retira tras la activación
  u.activated = true; u.done = false; u.fired = false;
  u.mp = O.name === 'Move' ? C.speedOf(u) : O.name === 'Assault' ? C.speedOf(u) / 2 : 0;
  O.activated.push(u.id);
  log.push({ e: 'activate', unit: u.id, cost, status: C.cmdStatus(S, u) });
});
H$('deployPlatoon', (S, a, rng, log) => {
  const u = S.units[a.unit]; const sk = C.squadKeyOf(u.key);
  const ids = [];
  for (let i = 0; i < 3; i++) { const q = C.spawnUnit(S, sk, u.side, u.hex, { facing: u.facing, activated: true, mp: u.mp, column: u.column, fort: u.fort, insideCrater: u.insideCrater, force: u.force, loc: 'map', ...(u.static ? { static: true } : {}) }); ids.push(q.id); if (i === 0 && u.hit) { q.hit = u.hit; u.hit = null; } }
  const k = S.order.activated.indexOf(u.id); S.order.activated.splice(k, 1, ...ids);
  S.order.dm = S.order.dm || {}; for (const i of ids) S.order.dm[i] = true; // 30.2: se despliega/reagrupa al activarse; lo resultante no vuelve a hacerlo en la misma orden (evita ciclo sin coste ni progreso)
  delete S.units[u.id]; log.push({ e: 'deployPlatoon', unit: u.id, squads: ids });
});
H$('muster', (S, a, rng, log) => {
  const us = a.units.map((id) => S.units[id]); const pk = C.platoonKeyOf(us[0].key);
  const wasIn = us.find((x) => x.fort); // 43.11: el pelotón hereda el fort sólo si cabe (1 PL = 3 escuadras) una vez retiradas las 3 escuadras
  const p = C.spawnUnit(S, pk, us[0].side, us[0].hex, { facing: a.facing != null ? a.facing : us[0].facing, activated: true, mp: Math.min(...us.map((x) => x.mp)), fort: null, force: us[0].force, loc: 'map', column: us.some((x) => x.column), insideCrater: us.every((x) => x.insideCrater), ...(us.some((x) => x.static) ? { static: true } : {}) });
  const k = S.order.activated.indexOf(us[0].id);
  for (const q of us) { const j = S.order.activated.indexOf(q.id); if (j >= 0) S.order.activated.splice(j, 1); delete S.units[q.id]; }
  const fm = wasIn && S.markers[wasIn.fort];
  if (fm && MV.fortCapacityLeft(S, fm, p.side) >= 3) p.fort = fm.id;
  else if (['Advance', 'Assault', 'Move'].includes(S.order.name)) autoFort(S, p); // se puede entrar en el fort del hex al activarse para Advance/Assault/Move
  S.order.activated.push(p.id); S.order.dm = S.order.dm || {}; S.order.dm[p.id] = true; log.push({ e: 'muster', platoon: p.id, from: a.units }); void k;
});
H$('enterFort', (S, a, rng, log) => { // 43.11/43.21/43.4: entrar gratis en el fort del hex
  const u = S.units[a.unit]; u.fort = a.fort; log.push({ e: 'enterFort', unit: u.id, fort: a.fort });
  if (S.phase === 'placement' && S.placement.stage === 'fort' && !fortOptions(S, S.placement.side).length) fortAdvance(S, rng, log); // nada más que elegir: el turno de fuertes del bando termina
});
H$('fortDone', (S, a, rng, log, side) => { log.push({ e: 'fortDone', side }); fortAdvance(S, rng, log); }); // 60.5: el bando no mete más unidades en fuertes
H$('leaveFort', (S, a, rng, log) => { // 43.11/43.21/43.4: salir en cualquier momento
  const u = S.units[a.unit]; u.fort = null; (S.order.fortLeft = S.order.fortLeft || []).push(u.id); log.push({ e: 'leaveFort', unit: u.id });
});
H$('abandon', (S, a, rng, log) => { // 25
  const u = S.units[a.unit]; const ck = u.side + '_Crew'; const n = C.isPlatoon(u) ? 3 : 1; const ids = [];
  const crewMp = S.order.name === 'Move' ? C.speedOf({ key: ck }) : S.order.name === 'Assault' ? C.speedOf({ key: ck }) / 2 : 0; // la Crew tiene SU velocidad (30.1), no la del vehículo
  for (let i = 0; i < n; i++) { const q = C.spawnUnit(S, ck, u.side, u.hex, { activated: true, mp: crewMp, force: u.force, loc: 'map', fort: u.fort || null }); ids.push(q.id); } // 25: Crew en el mismo hex; un cañón dentro de una fortificación deja a su Crew dentro (mismo tamaño, 43.11)
  const k = S.order.activated.indexOf(u.id); S.order.activated.splice(k, 1, ...ids); S.order.abandoned = true; // 30 paso 4: tras abandonar ya no se despliega ni se muster
  C.removeHitMarker(S, u); delete S.units[u.id]; log.push({ e: 'abandon', unit: u.id, crew: ids });
});
H$('smokeGrenades', (S, a, rng, log, side) => { // 45.15
  discardCard(S, side, a.card, log, 'smoke grenades');  // 45.15 es una reacción: no hay límite de cartas por orden salvo las de la mano
  const n = C.dieRoll(rng, 10); const hexes = smokeCandidates(S, side);
  log.push({ e: 'smokeGrenades', roll: n, hexes });
  // 45.15: hasta n marcadores "5" (US: WP "2" + ataque) en o adyacentes a las unidades frescas activadas: el jugador los elige (ventana smokePlace)
  S.order.smokeMarkers = S.order.smokeMarkers || []; S.pending = { type: 'smokePlace', side, left: n, placed: [] };
});

// ---------------------------------------------------------------- rally (36)
const coverOfUnit = (S, u) => {
  const t = C.terrainAt(S, u.hex); let c = (T.TYPES[t.type] ? T.TYPES[t.type].cover : 0); if (t.type === 'open' && t.craters) c = 0;
  const f = C.fortOf(S, u); if (f && T.FORTS[f.type] && T.FORTS[f.type].cover) c = Math.max(c, T.FORTS[f.type].cover); else if (f && f.type === 'entrenchments') c = Math.max(c, 3);
  if (u.column && c > 0) c = 0; return c;
};
H$('rally', (S, a, rng, log) => {
  const u = S.units[a.unit]; const hf = C.hitFace(u);
  let mod = 0; if (C.inMelee(S, u)) mod -= 2; if (coverOfUnit(S, u) >= 1) mod += 1;
  if (C.commandMarkers(S, u.side, 'map').some((m) => m.hex === u.hex)) mod += 1;
  const size = CB.dieSize(mod);
  let ok = false, roll = null;
  if (size) { roll = [C.dieRoll(rng, size), C.dieRoll(rng, size)]; ok = roll[0] + roll[1] >= hf.rally; }
  log.push({ e: 'rally', unit: u.id, size, roll, target: hf.rally, ok, red: hf.red });
  u.done = true;
  if (ok) C.removeHitMarker(S, u); else if (hf.red) C.eliminateUnit(S, u.id, log, { byAttack: true, why: 'rally failed' });
});

// ---------------------------------------------------------------- fuego (34), melé
function afterActivity(S, rng, log, uid, opts = {}) {
  const u = S.units[uid]; const O = S.order;
  if (O && O.name === 'Fire' && u) u.done = true;
  if (!opts.noWindow) {
    if (O && O.name === 'Fire') openWindow(S, 'returnFire', uid);
    else if (O && (O.name === 'Move' || O.name === 'Assault')) openWindow(S, 'opFire', uid, { moved: opts.moved || [uid] });
  }
}
/** Enabler de una acción especial (3.27, 44): descarta un activo. Flamethrower (44.2) y LMG (44.4): con `fateReturn` el que posee Fate lo cede al
 *  rival y el activo vuelve a su mano en lugar de a descartes (decisión al anunciar la acción). */
function payEnabler(S, a, side, log) {
  const d = pickDiscard(S, side, a.discard, rocketCards(a));
  if (a.fateReturn) {
    if (!['LMG', 'FLAME'].includes(a.special) || S.fate !== side) fail('fateReturn: needs Fate and LMG/Flamethrower');
    S.fate = other(side); log.push({ e: 'fate', to: S.fate, why: 'special ' + a.special + ': asset card back to hand', card: d });
    return;
  }
  discardCard(S, side, d, log, 'special ' + a.special);
}
function doFire(S, a, rng, log, side) {
  const u = S.units[a.unit]; const assault = S.order.name === 'Assault';
  if (a.special) payEnabler(S, a, side, log);
  if (a.flameTarget != null && !(a.special === 'FLAME' && SH.flameCandidates(S, u).includes(a.flameTarget))) fail('flameTarget: not a Flamethrower candidate');
  for (const rc of rocketCards(a)) { discardCard(S, side, rc, log, 'rocket +1D'); log.push({ e: 'rocketBonus', unit: u.id, card: rc }); }
  if (assault) { u.mp -= 1; u.fired = true; if (u.mp <= 0) { u.mp = 0; u.done = true; } }   // 30.3
  const shot = { attacker: u.id, target: a.target, ammo: a.ammo, mode: assault ? 'assault' : 'fire', special: a.special || null, pivot: !!a.pivot, pf: a.pf, wp: !!a.wp, flameTarget: a.flameTarget, bonusD: rocketCards(a).length };
  fire('directFire')(S, shot, rng, log);
  C.cleanup(S, log);
  afterActivity(S, rng, log, u.id);
}
H$('fire', doFire);
H$('melee', (S, a, rng, log, side) => {
  const u = S.units[a.unit]; const assault = S.order.name === 'Assault';
  if (a.special) payEnabler(S, a, side, log);
  if (a.flameTarget != null && !(a.special === 'FLAME' && SH.flameCandidates(S, u).includes(a.flameTarget))) fail('flameTarget: not a Flamethrower candidate');
  if (assault) { u.mp -= 1; u.fired = true; if (u.mp <= 0) { u.mp = 0; u.done = true; } }   // 30.3
  const enemies = C.enemiesIn(S, u.hex, side);
  if (enemies.length === 1) { resolveMeleeAndAfter(S, u.id, enemies[0].id, assault ? 'assault' : 'fire', rng, log, a.special || null, a.flameTarget); return; }
  S.pending = { type: 'meleeTarget', side: other(side), attacker: u.id, mode: assault ? 'assault' : 'fire', special: a.special || null, flameTarget: a.flameTarget != null ? a.flameTarget : null, options: enemies.map((e) => e.id) }; // 34.21: elige el defensor
});
H$('chooseMeleeTarget', (S, a, rng, log) => { const P = S.pending; S.pending = null; resolveMeleeAndAfter(S, P.attacker, a.unit, P.mode, rng, log, P.special || null, P.flameTarget); });
function resolveMeleeAndAfter(S, atk, tgt, mode, rng, log, special, flameTarget) {
  fire('meleeFire')(S, { attacker: atk, target: tgt, mode, special: special || null, flameTarget: flameTarget != null ? flameTarget : undefined }, rng, log);
  C.cleanup(S, log);
  afterActivity(S, rng, log, atk);
}
function doReaction(S, a, rng, log, side) {
  const P = S.pending; const r = S.units[a.unit]; const actor = S.units[P.actor];
  C.pay(S, side, C.reactionCost(S, r), log, P.type + ' ' + r.id);
  if (a.special) payEnabler(S, a, side, log); // 44: la acción especial cuesta un activo también en Op/Return Fire
  if (a.flameTarget != null && !(a.special === 'FLAME' && SH.flameCandidates(S, r).includes(a.flameTarget))) fail('flameTarget: not a Flamethrower candidate');
  for (const rc of rocketCards(a)) { discardCard(S, side, rc, log, 'rocket +1D'); log.push({ e: 'rocketBonus', unit: r.id, card: rc }); }
  if (a.melee) fire('meleeFire')(S, { attacker: r.id, target: P.actor, mode: P.type === 'opFire' ? 'opfire' : 'return' }, rng, log);
  else fire('directFire')(S, { attacker: r.id, target: a.target, ammo: a.ammo, mode: P.type === 'opFire' ? 'opfire' : 'return', special: a.special || null, flameTarget: a.flameTarget, bonusD: rocketCards(a).length, pivot: !!a.pivot, pf: a.pf, noHindrance: r.concealed > 0, neverSpent: r.concealed > 0 }, rng, log);
  C.cleanup(S, log);
  if (S.phase === 'over') return;
  if (P.type === 'returnFire') { closeWindow(S); return; } // sólo un Return Fire por ataque (34.32c)
  const rr = S.units[r.id];
  if (rr && rr.concealed > 0) { rr.concealed--; if (rr.concealed === 0) P.shot[r.id] = true; } else P.shot[r.id] = true;
  const act2 = S.units[P.actor];
  if (!act2 || (!reactionActions(S, side, P).length && !reactionPlays(S, side, P).length)) closeWindow(S);
}
H$('opFire', doReaction); H$('returnFire', doReaction);
H$('passReaction', (S, a, rng, log, side) => {
  const P = S.pending; closeWindow(S);
  if (P.type === 'counterbattery') resolveBarragePlay(S, P.play, rng, log);
  else if (P.type === 'letsGo') runTurnEnd(S, rng, log);
  else if (P.type === 'airSecond') { /* sin segundo barrage */ }
});
H$('playReaction', (S, a, rng, log, side) => {
  const P = S.pending; const c = asset(a.card);
  if (P && P.type === 'letsGo') { // 45.1
    const u = S.units[a.unit]; C.removeHitMarker(S, u); discardCard(S, side, a.card, log, "Let's Go"); log.push({ e: 'letsGo', unit: u.id }); S.pending = null; runTurnEnd(S, rng, log); return;
  }
  discardCard(S, side, a.card, log, c.type);
  fire('assetShot')(S, { shooter: a.unit, target: a.target, fp: c.fp, ammo: 'AP', card: a.card, plusD: !!a.plusD, minRange: c.minRange, maxRange: c.maxRange }, rng, log);
  C.cleanup(S, log);
  if (S.phase === 'over') return;
  if (P && (P.type === 'returnFire' || P.type === 'opFire') && !reactionActions(S, side, P).length && !reactionPlays(S, side, P).length) closeWindow(S); // sin ventana (orden propia): nada que cerrar
});
H$('placeConcealed', (S, a, rng, log, side) => {
  const u = S.units[a.unit]; const P = S.pending; const m = C.getMap(S);
  const seers = S.scenario === 5 ? C.unitList(S).filter((x) => x.side !== side && C.onMap(x)) : [S.units[P.actor]];
  const viewers = concealedSeer(S, a.hex, seers, 12); const actor = P && P.actor ? S.units[P.actor] : null;
  const toward = (actor && viewers.includes(actor) ? actor : viewers[0] || actor || seers[0]);
  u.hex = a.hex; u.loc = 'map'; C.settleColumn(S, u); u.facing = C.isLong(u) ? ST.facingToward(m, a.hex, toward.hex) : null;
  // 1.B/5.B/12.B: hasta tres Op Fire sin fallo por hindrance ni Spent, sólo si se coloca DURANTE una orden Move/Assault enemiga (ventana de Op Fire)
  if (P && P.type === 'opFire') u.concealed = 3;
  S.concealed[side] = S.concealed[side].filter((id) => id !== u.id); log.push({ e: 'placeConcealed', unit: u.id, hex: a.hex });
  C.cleanup(S, log);
});
H$('doneUnit', (S, a) => { const u = S.units[a.unit]; u.done = true; u.activated = false; u.mp = 0; });

// ---------------------------------------------------------------- movimiento (35), avance (31)
/** Bog Check (42.11/42.41): devuelve true si el vehículo queda inmovilizado */
function bogCheck(S, u, rng, log, kind) {
  const k = C.HIT.drawKind(S.cup, rng); if (!k) return false;
  const imm = C.HIT.BY_ID[k].veh === 'Immobilized';
  if (imm) { if (u.hit) C.HIT.returnKind(S.cup, u.hit); u.hit = k; } else C.HIT.returnKind(S.cup, k);
  log.push({ e: 'bog', unit: u.id, kind, immobilized: imm });
  return imm;
}
function relocate(S, u, to, info, rng, log, opts) {
  const from = u.hex;
  const trench = !!(info && info.connectedTrench); // 42.31: por la trinchera se ignoran Mines, Roadblock y Wire de ambos hexes
  const minesFrom = trench ? [] : MV.harmfulAt(S, from).filter((x) => x.type === 'mines');
  if (u.insideCrater) u.craterUsed = true;          // 42.42: en Advance no se puede salir y entrar al cráter en la misma orden
  (S.mineMovers = S.mineMovers || []).push({ unit: u.id, from, to, trench }); // 43.3: quién se movió en esta acción (las Mines reveladas por ese movimiento también les atacan)
  u.hex = to; u.fort = null; u.insideCrater = false;
  if (C.isVeh(u)) u.column = !!info.column;
  const minesTo = trench ? [] : MV.harmfulAt(S, to).filter((x) => x.type === 'mines');
  for (const mk of minesFrom.concat(minesTo)) { if (!S.units[u.id]) break; fire('minesAttack')(S, mk, u.id, rng, log); }
  for (const f of EXT.enter || []) { if (S.units[u.id]) f(S, S.units[u.id], from, to, info, rng, log); } // scen.js: s8 F (campo de minas AV)
  const nu = S.units[u.id];
  if (nu && !(opts && opts.noFort)) autoFort(S, nu);   // 43.11/43.21 "may freely enter": a.noFort = se queda fuera
}
/** 35.1: grupo en movimiento {start, moved}: hasta que sus miembros que ya se movieron terminen, sólo ellos (o los que siguen en el hex de salida) pueden mover */
function noteMover(S, ids) {
  S.mpSpent = true; // 5.B: "after the first MP of the game has been spent"
  const O = S.order; if (!O || (O.name !== 'Move' && O.name !== 'Assault')) return;
  const g = O.grp; const alive = g ? g.moved.filter((id) => S.units[id] && !S.units[id].done && !moveFinished(S.units[id])) : [];
  if (!alive.length) O.grp = { start: S.units[ids[0]].hex, moved: ids.slice() };
  else for (const id of ids) if (!g.moved.includes(id)) g.moved.push(id);
}
/** 35.1: el movimiento de una unidad que ya no puede seguir moviendo (sin MP, o Pinned/Immobilized tras Op Fire) está completado: no bloquea a las demás aunque el jugador no pulse «terminada» */
const moveFinished = (u) => u.mp <= 1e-9 || C.cannotMove(u);
function moverFilter(S, act) {
  const g = S.order && S.order.grp; if (!g) return act;
  const mid = g.moved.filter((id) => S.units[id] && !S.units[id].done && !moveFinished(S.units[id])); if (!mid.length) return act;
  return act.filter((u) => mid.includes(u.id) || (u.hex === g.start && !g.moved.includes(u.id)));   // 35-f/35-g (AU-4): el grupo en curso, o una unidad aún en el hex de salida del grupo (se une al grupo; lectura documentada en limits.json b.35-f)
}
H$('move', (S, a, rng, log, side) => {
  const O = S.order; const name = O.name; const units = a.units.map((id) => S.units[id]);
  const lead = units[0]; noteMover(S, a.units);
  for (const x of C.unitList(S)) if (x.combinedArms && !a.units.includes(x.id)) delete x.combinedArms;   // 35.3: sólo el grupo que mueve ahora
  if (a.breach) { const d = pickDiscard(S, side, a.discard); discardCard(S, side, d, log, 'bocage breach'); }
  const hasVeh = units.some((u) => C.isVeh(u) && C.def(u).front.armor), hasInf = units.some((u) => C.isInf(u));
  // 35.3: cada vehículo blindado escuadra cubre a UNA escuadra de infantería; cada pelotón blindado, a un pelotón o hasta tres escuadras. a.ca = elección del jugador (35.3-d); sin `ca`, no había más elegibles que cupo
  const caSet = new Set(); void hasVeh; void hasInf;
  if (Array.isArray(a.ca)) { for (const id of a.ca) caSet.add(id); }
  else { let sq = 0, pl = 0; for (const v of units) if (C.isVeh(v) && C.def(v).front.armor) { if (C.isPlatoon(v)) pl += 3; else sq++; }
    for (const u of units) { if (!C.isInf(u)) continue;
      if (C.isPlatoon(u)) { if (pl >= 3) { pl -= 3; caSet.add(u.id); } }
      else if (sq > 0) { sq--; caSet.add(u.id); }
      else if (pl > 0) { pl--; caSet.add(u.id); } } }
  const moved = [];
  for (const u of units) {
    const info = MV.stepInfo(S, u, a.to, name);
    const from = u.hex;
    u.mp -= a.breach ? u.mp : info.cost; if (u.mp < 1e-9) u.mp = 0;
    u.combinedArms = caSet.has(u.id) || (caSet.size > 0 && C.isVeh(u) && !!C.def(u).front.armor);
    // acompañar Command (4.33)
    for (const id of a.carry || []) { const mk = S.markers[id]; if (mk && mk.hex === from) mk.hex = a.to; }
    if (info.bog === 'bocage' && C.isVeh(u)) {
      if (bogCheck(S, u, rng, log, 'bocage')) { u.mp = 0; moved.push(u.id); for (const id of a.carry || []) { const mk = S.markers[id]; if (mk && mk.hex === a.to) mk.hex = from; } log.push({ e: 'bogged', unit: u.id, hex: from }); continue; } // 42.11: no entra (el Command que iba con la unidad se queda con ella)
      if (a.breach) S.breaches[C.getMap(S).sharedEdge(from, a.to).key] = 'bocage', log.push({ e: 'breach', edge: C.getMap(S).sharedEdge(from, a.to).key, type: 'bocage' });
    }
    if (C.isLong(u) && a.pivot && !C.cannotMove(u)) u.facing = (((u.facing + a.pivot) % 6) + 6) % 6; // 35.21: el pivote libre precede a las acciones disparadas (minas)
    relocate(S, u, a.to, info, rng, log, { noFort: !!a.noFort });
    const nu = S.units[u.id]; if (!nu) continue;
    log.push({ e: 'move', unit: u.id, from, to: a.to, cost: info.cost, mp: nu.mp, facing: nu.facing, reverse: info.reverse });
    if (info.bog === 'craters' && C.isVeh(nu)) { if (bogCheck(S, nu, rng, log, 'craters')) { nu.mp = 0; } }
    moved.push(u.id);
  }
  for (const u of units) { const nu = S.units[u.id]; if (nu && nu.mp <= 0) nu.done = true; }
  C.cleanup(S, log);
  // 35.6: la ventana se abre contra el hex donde está el grupo que SE MOVIÓ: si un vehículo del grupo se empantana (42.11, no entra) y el resto entra en el hex destino, el actor es uno de los que llegaron (no el empantanado, que se queda en el hex de salida)
  const lastAlive = moved.find((id) => S.units[id] && S.units[id].hex === a.to) || moved.find((id) => S.units[id]);
  // 35.6: el contrario puede disparar con Op Fire contra el hex del actor
  if (lastAlive && S.phase !== 'over') { for (const id of moved) { if (S.units[id] && S.units[id].activated === false && name === 'Move') {/* unactivated */} } openWindow(S, 'opFire', lastAlive, { moved }); }
  void lead;
});
H$('breachObstacle', (S, a, rng, log, side) => { // 42.81
  const u = S.units[a.unit]; noteMover(S, [u.id]); const d = pickDiscard(S, side, a.discard); discardCard(S, side, d, log, 'obstacle breach');
  u.mp = 0; u.done = true; S.breaches[a.edge] = 'tankObstacle'; log.push({ e: 'breach', edge: a.edge, type: 'tankObstacle', unit: u.id });
  openWindow(S, 'opFire', u.id, { moved: [u.id] });
});
H$('pivot', (S, a, rng, log) => {
  const u = S.units[a.unit]; noteMover(S, [u.id]); u.mp -= 1; u.facing = a.facing; log.push({ e: 'pivot', unit: u.id, to: a.facing, why: 'stationary' });
  if (u.mp <= 0) { u.mp = 0; u.done = true; }   // 30.3: sin MPs ha terminado su actividad
  openWindow(S, 'opFire', u.id, { moved: [u.id] });
});
H$('insideCrater', (S, a, rng, log) => {
  const u = S.units[a.unit]; const adv = S.order.name === 'Advance';
  if (adv) u.craterUsed = true; else { noteMover(S, [u.id]); u.mp -= 2; }     // Advance: gratis y sin Op Fire (inmune a fuego); Move/Assault: 2 MP (42.42)
  u.insideCrater = !!a.enter; log.push({ e: 'insideCrater', unit: u.id, enter: !!a.enter });
  if (!adv && u.mp <= 0) { u.mp = 0; u.done = true; }   // 30.3
  if (!adv) openWindow(S, 'opFire', u.id, { moved: [u.id] });
});
H$('unhook', (S, a, rng, log) => { // 44.6
  const u = S.units[a.unit]; const gk = C.def(u).unhook + (C.isPlatoon(u) ? '_PL' : '');
  // 44.6: el cañón se considera activado y que ya ha gastado tantos MP como el vehículo retirado (velocidad impresa del cañón menos esos MP)
  const half = S.order.name === 'Assault' ? 2 : 1; const spentMp = C.speedOf(u) / half - (u.mp - 6);
  const g = C.spawnUnit(S, gk, u.side, u.hex, { facing: (u.facing + 3) % 6, activated: true, mp: 0, force: u.force, loc: 'map' });
  g.mp = Math.max(0, C.speedOf(g) / half - spentMp);
  const k = S.order.activated.indexOf(u.id); S.order.activated.splice(k, 1, g.id); C.removeHitMarker(S, u); delete S.units[u.id];
  log.push({ e: 'unhook', from: u.id, to: g.id });
  openWindow(S, 'opFire', g.id, { moved: [g.id] });
});
H$('exit', (S, a, rng, log) => {
  const u0 = S.units[a.unit];
  for (const mk of MV.harmfulAt(S, u0.hex).filter((x) => x.type === 'mines')) { if (!S.units[a.unit]) break; fire('minesAttack')(S, mk, a.unit, rng, log); }   // 43.3: "moves or advances ... out of its hex"
  C.cleanup(S, log);
  const u = S.units[a.unit]; if (!u || !u.hex) return;
  V.onExit(S, u, log);
  for (const id of a.carry || []) { const mk = S.markers[id]; if (mk && mk.type === 'command' && mk.side === u.side && mk.hex === u.hex) delete S.markers[id]; } // 4.33: el Command que sale del mapa con la unidad se retira (si se lleva; si no, queda en el hex)
  log.push({ e: 'exit', unit: u.id, hex: u.hex }); C.eliminateUnit(S, u.id, log, { why: 'exit' });
});
H$('advance', (S, a, rng, log) => {
  const u = S.units[a.unit]; const from = u.hex;
  if (C.isLong(u) && a.to) { // el pivote antes/después se resume en el facing final (31.1)
    u.facing = a.facing;
  } else if (C.isLong(u)) u.facing = a.facing;
  if (a.to) {
    const info = MV.stepInfo(S, u, a.to, 'Advance');
    for (const id of a.carry || []) { const mk = S.markers[id]; if (mk && mk.hex === from) mk.hex = a.to; }
    let stay = false;
    if (info.bog === 'bocage' && C.isVeh(u)) stay = bogCheck(S, u, rng, log, 'bocage'); // 42.11 también en Advance
    if (stay) for (const id of a.carry || []) { const mk = S.markers[id]; if (mk && mk.hex === a.to) mk.hex = from; } // el Command se queda con la unidad que no entra
    if (!stay) { relocate(S, u, a.to, info, rng, log, { noFort: !!a.noFort }); const nu = S.units[u.id]; if (nu && info.bog === 'craters' && C.isVeh(nu)) bogCheck(S, nu, rng, log, 'craters'); }
    log.push({ e: 'advance', unit: u.id, from, to: stay ? from : a.to, facing: a.facing });
  } else log.push({ e: 'advance', unit: u.id, from, to: null, facing: a.facing });
  const nu = S.units[u.id]; if (nu) nu.done = true;
});

// ---------------------------------------------------------------- activos (33, 45)
function resolveBarragePlay(S, play, rng, log, resume) {
  const side = play.side; const c = asset(play.card);
  // el activo ya salió de la mano al anunciarse
  let req = { card: play.card, asset: c, side, sr: play.sr, smoke: !!play.smoke, wp: !!play.wp, air: !!c.air, accBonus: 0 };
  if (resume) { req.resume = { landed: resume.landed }; req.pick = resume.pick; } // 26.6: tras elegir el hex aéreo empatado (la precisión y el Fate ya se resolvieron)
  else if (play.preplot) { req.accBonus = c.accuracyFate || 12; S.fate = other(side); log.push({ e: 'fate', to: S.fate, why: 'pre-plotted fire' }); }
  else if (c.accuracy) req.accBonus = c.accuracy;
  if (c.type === 'LightMortars') req.accBonus = 12;
  if (S.scenario === 11 && side === 'US' && !c.air && play.spotterHex && ['I14', 'K14'].includes(play.spotterHex)) req.accBonus += 12; // 11.C: sólo "artillery or smoke barrage", no los barrages aéreos
  for (const f of EXT.barrage || []) req.accBonus += f(S, play, c) || 0; // scen.js: s8 B (Observer Difficulty)
  if (play.mode === 'preRegistered') req = Object.assign(req, { autoAccurate: true, asset: Object.assign({}, c, { barrage: 'HeavyBattery' }), air: false, smoke: false });
  if (req.autoAccurate) { req.accBonus = 99; }
  if (play.wp && side === 'US' && play.smoke && !resume) req.wpPerHex = true;   // 41.21: la opción WP se decide hex a hex (ventana smokePlace)
  const res = fire('barrage')(S, req, rng, log);
  if (res && res.wpWindow) { S.pending = { type: 'smokePlace', side, left: res.wpWindow.length, placed: [], fixed: res.wpWindow }; if (S.order) S.order.autoEnd = true; return; }
  if (res && res.airTie) { // 26.6: "If more than one such hex is equidistant, the barraging player chooses which will be affected"
    S.pending = { type: 'airImpact', side, play, landed: res.landed, hexes: res.airTie };
    if (S.order) S.order.autoEnd = true;
    return;
  }
  C.cleanup(S, log);
  if (S.order) S.order.autoEnd = true;
  if (play.air && !play.second) { // 45.6: dos barrages consecutivos y separados
    S.pending = { type: 'airSecond', side, card: play.card };
    if (!barrageTargets(S, side, play.card, 'airSecond').length) S.pending = null;
  }
}
H$('playAsset', (S, a, rng, log, side) => {
  const c = asset(a.card); const O = S.order;
  if (a.mode === 'flipCommand') { const mk = S.markers[a.marker]; mk.face = mk.face === 'mission' ? 'tactical' : 'mission'; discardCard(S, side, a.card, log, c.type); log.push({ e: 'flipCommand', marker: mk.id, face: mk.face }); O.autoEnd = true; return; }
  if (a.mode === 'demolish') {
    const mk = S.markers[a.marker];
    for (const u of C.unitList(S)) if (u.fort === mk.id) u.fort = null;
    delete S.markers[mk.id]; log.push({ e: 'demolish', marker: a.marker });
    if (a.fateReturn && S.fate === 'US') { S.fate = 'GE'; log.push({ e: 'fate', to: 'GE', why: 'Demolitions card back to hand' }); } else discardCard(S, side, a.card, log, 'Demolitions');
    O.autoEnd = true; return;
  }
  if (a.mode === 'airFlip') { S.air = side; discardCard(S, side, a.card, log, 'air support flip'); log.push({ e: 'airSupport', side }); O.autoEnd = true; return; }
  // barrage (artillería, morteros, aire con Air Support propio)
  const spotterHex = a.spotter ? (S.markers[a.spotter] ? S.markers[a.spotter].hex : (S.units[a.spotter] ? S.units[a.spotter].hex : null)) : null;
  const play = { side, card: a.card, sr: a.sr, smoke: a.smoke, wp: a.wp, preplot: a.preplot, mode: a.mode, spotterHex, air: !!c.air && a.mode !== 'preRegistered' };   // 3.B: un Fighter/Fighter Bomber jugado como Heavy Battery es UN barrage de artillería (no los dos barrages aéreos de 45.6/45.7)
  if (a.mode === 'preRegistered') { removeCard(S, side, a.card, log, 'pre-registered fire'); } else discardCard(S, side, a.card, log, c.type);
  log.push({ e: 'asset', side, card: a.card, type: c.type, sr: a.sr });
  // 45.4 Counterbattery sólo contra activos "Battery"
  if (A.isBattery(c) || (S.scenario === 3 && a.mode === 'preRegistered')) {
    const opp = other(side);
    const hasCB = S.hands[opp].some((id) => asset(id).type === 'Counterbattery') || (S.scenario === 4 && c.type === 'HeavyBattery' && opp === 'US' && S.hands.US.some((id) => asset(id).type === 'FighterBomber'));
    if (hasCB) { S.pending = { type: 'counterbattery', side: opp, play, card: a.card }; return; }
  }
  resolveBarragePlay(S, play, rng, log);
});
H$('counterbattery', (S, a, rng, log, side) => { // 45.4
  const P = S.pending; S.pending = null;
  const c = asset(a.card);
  if (c.type === 'Counterbattery') discardCard(S, side, a.card, log, 'counterbattery'); else discardCard(S, side, a.card, log, '4.C fighter-bomber as counterbattery');
  const k = S.discards[P.play.side].indexOf(P.card); if (k >= 0) { S.discards[P.play.side].splice(k, 1); S.removed.push(P.card); }
  log.push({ e: 'counterbattery', by: side, canceled: P.card });
  if (S.order) S.order.autoEnd = true;
});
H$('airImpact', (S, a, rng, log) => { // 26.6: elección del hex de impacto entre los ocupados equidistantes
  const P = S.pending; S.pending = null;
  log.push({ e: 'airImpact', side: P.side, hex: a.hex, from: P.hexes });
  resolveBarragePlay(S, P.play, rng, log, { landed: P.landed, pick: a.hex });
});
H$('airBarrage', (S, a, rng, log, side) => {
  const P = S.pending; S.pending = null; const c = asset(P.card);
  const sp = a.spotter ? (S.markers[a.spotter] || S.units[a.spotter]) : null;
  resolveBarragePlay(S, { side, card: P.card, sr: a.sr, smoke: false, wp: false, preplot: false, mode: 'airStrike', spotterHex: sp ? sp.hex : null, air: true, second: true }, rng, log);
  void c;
});

// ---------------------------------------------------------------- Sniper (21.12c)
H$('sniperTarget', (S, a, rng, log, side) => {
  const P = S.pending; const n = C.commandMarkers(S, other(side), 'map').length;
  const roll = C.dieRoll(rng, 10); log.push({ e: 'sniperRoll', side, roll, count: n, marker: a.marker });
  if (roll <= n) { S.pending = { type: 'sniperResponse', side: other(side), marker: a.marker }; return; }
  S.pending = null; void P; runTurnEnd(S, rng, log);
});
H$('sniperResponse', (S, a, rng, log, side) => {
  const P = S.pending; S.pending = null;
  if (a.choice === 'eliminate') { delete S.markers[P.marker]; log.push({ e: 'commandEliminated', marker: P.marker, side }); }
  else { S.cmdRadius[side] = Math.max(0, S.cmdRadius[side] - 1); log.push({ e: 'cnc', side, level: S.cmdRadius[side] }); }
  runTurnEnd(S, rng, log);
});

// ================================================================== fin de turno (21.12)
// Orden de pasos: [evento opcional, Playbook 50] -> [29 Let's Go, 45.1] -> avanzar marcador -> a) Sudden Death -> b) humo -> c) Sniper ->
// d) Regroup -> e) refuerzos (+ tirada 13.F) -> f) reseed (cada dado es una tirada) -> [Cunning Plan] -> VP por turno (s7).
function endTurn(S, rng, log, trigger) { S.turnEnd = { step: 'event', trigger }; runTurnEnd(S, rng, log); }
function reinforceSide(S, side, log) { // s13: todos los refuerzos disponibles de `side` entran (13.F)
  for (const u of C.unitList(S)) if (u.side === side && u.loc === 'future' && u.reinf) u.loc = 'pending';
  for (const m of C.markerList(S)) if (m.side === side && m.type === 'command' && m.loc === 'future') m.loc = 'available';
  S.reinf[side].received = true; log.push({ e: 'reinforce', side });
  S.phase = 'placement'; S.placement = { order: [side], i: 0, side, why: 'reinforce' };
}
function runTurnEnd(S, rng, log) {
  const te = S.turnEnd; if (!te) return;
  for (;;) {
    switch (te.step) {
      case 'event': { // Playbook 50: evento opcional, justo antes de avanzar el marcador de turno
        te.step = 'start';
        if (S.events && EXT.turnEnd.event && EXT.turnEnd.event(S, rng, log)) return;
        break;
      }
      case 'start': { // reacción "29, Let's Go!" (45.1) justo al avanzar el marcador de turno
        te.step = 'advance';
        const card = S.hands.US.find((id) => asset(id).type === 'LetsGo');
        if (card && C.unitList(S).some((u) => u.side === 'US' && C.isInf(u) && u.hit && C.onMap(u))) { S.pending = { type: 'letsGo', side: 'US', card }; return; }
        break;
      }
      case 'advance': S.turn++; log.push({ e: 'turn', turn: S.turn }); te.step = 'sd'; if (S.turn > 40) { V.endGame(S, log, 'turn limit'); S.turnEnd = null; return; } break;
      case 'sd': { // 21.12a, 21.22
        te.step = 'smoke';
        if (S.turn >= S.suddenDeath) {
          const d = [C.dieRoll(rng, 10), C.dieRoll(rng, 10)]; const r = d[0] + d[1];
          log.push({ e: 'suddenDeath', roll: d, total: r, turn: S.turn, end: r < S.turn });
          if (r < S.turn) { V.endGame(S, log, 'sudden death'); S.turnEnd = null; return; }
        }
        break;
      }
      case 'smoke': // 8.3, 21.12b
        for (const m of C.markerList(S)) if (m.type === 'smoke') { if (m.strength === 2) delete S.markers[m.id]; else m.strength = 2; }
        te.step = 'sniper'; break;
      case 'sniper': { // 21.12c
        te.step = 'regroup';
        const s = S.sniper; const n = C.commandMarkers(S, other(s), 'map').length;
        if (n > 0) { S.pending = { type: 'sniperTarget', side: s, count: n }; return; }
        break;
      }
      case 'regroup': // 4.4, 21.12d
        for (const side of C.SIDES) {
          for (const m of C.commandMarkers(S, side, 'pending')) { m.loc = 'available'; m.face = 'mission'; }
          for (const m of C.commandMarkers(S, side, 'map')) { if (m.face === 'tactical') { m.loc = 'pending'; m.hex = null; } else m.face = 'tactical'; }
        }
        te.step = 'reinf'; break;
      case 'reinf': { // 21.12e
        if (!te.stdDone) {
          te.stdDone = true;
          const sc = C.scn(S); const sides = [];
          sc.forces.forEach((f, fi) => {
            if (f.start !== false || f.arrivalTurn !== S.turn) return;
            for (const u of C.unitList(S)) if (u.force === fi && u.loc === 'future') { u.loc = 'pending'; if (!sides.includes(u.side)) sides.push(u.side); }
            for (const m of C.markerList(S)) if (m.force === fi && m.loc === 'future' && m.type === 'command') { m.loc = 'available'; }
          });
          if (sides.length) { S.phase = 'placement'; S.placement = { order: sides, i: 0, side: sides[0], why: 'reinforce' }; log.push({ e: 'reinforcements', sides }); return; }
        }
        if (S.special.reinforcementRoll) { // 13.F: 2d10 < turno => puede recibir todos los refuerzos disponibles (GE tira y decide primero)
          for (;;) {
            te.ri = te.ri || 0; if (te.ri >= 2) break;
            const side = ['GE', 'US'][te.ri++];
            if (!S.reinf[side] || S.reinf[side].received || !C.unitList(S).some((u) => u.side === side && u.loc === 'future' && u.reinf)) continue;
            const d = [C.dieRoll(rng, 10), C.dieRoll(rng, 10)]; const r = d[0] + d[1];
            log.push({ e: 'reinfRoll', side, roll: d, total: r, turn: S.turn, ok: r < S.turn });
            if (r < S.turn) { S.pending = { type: 'reinfElect', side, total: r }; return; }
          }
        }
        te.step = 'reseed'; break;
      }
      case 'reseed': // 21.12f: cada cubo es una tirada 1d10 (9.1: Fate sólo repite el último dado)
        S.matrix = new Array(11).fill(0); for (let i = 0; i < 10; i++) { const v = C.dieRoll(rng, 10); S.matrix[v]++; log.push({ e: 'reseedRoll', i, roll: [v] }); } S.used = 0;
        te.step = 'cunning'; break;
      case 'cunning': // evento Cunning Plan (50)
        te.step = 'vp';
        if (S.events && S.events.cunning) { S.events.cunning = false; S.pending = { type: 'cunningPlan', side: C.initiativeHolder(S) }; return; }
        break;
      case 'vp': V.onTurnAdvance(S, log); S.turnEnd = null; C.cleanup(S, log); return;
      default: S.turnEnd = null; return;
    }
  }
}
H$('reinfElect', (S, a, rng, log, side) => {
  S.pending = null;
  if (a.take) { reinforceSide(S, side, log); return; }
  runTurnEnd(S, rng, log);
});

// ================================================================== API pública
/** ventana de colocación de Mines recién rereveladas (Playbook 43.3): su dueño las deja en el hex del Sighting o en un adyacente */
function openMinePlacement(S) {
  while (S.minePlace.length && !S.markers[S.minePlace[0]]) S.minePlace.shift();
  if (!S.minePlace.length) return;
  const mk = S.markers[S.minePlace[0]];
  S.pending = { type: 'placeMines', side: mk.side, marker: mk.id };
}
function minePlacementActions(S, P) {
  const mk = S.markers[P.marker]; const m = C.getMap(S);
  return [mk.hex].concat(m.neighbors(mk.hex, { onMapOnly: true }).map((n) => n.label)).map((h) => ({ type: 'placeMines', marker: mk.id, hex: h }));
}
H$('placeMines', (S, a, rng, log) => {
  const mk = S.markers[a.marker]; S.minePlace.shift(); S.pending = null;
  if (mk.hex !== a.hex) { log.push({ e: 'minesMoved', marker: mk.id, from: mk.hex, to: a.hex }); mk.hex = a.hex; }
  // 43.3: "This includes the moving/advancing units that caused the Mines to be revealed initially": las unidades de la acción que reveló las Mines y que entraron o salieron del hex donde quedan, son atacadas
  for (const mv of (S.mineCause && S.mineCause[mk.id]) || []) { if (mv.trench || !S.units[mv.unit]) continue; if (mv.from === mk.hex || mv.to === mk.hex) fire('minesAttack')(S, mk, mv.unit, rng, log); }
  if (S.mineCause) delete S.mineCause[mk.id];
});
H$('fateReroll', () => {}); // la lógica está en apply (9.1)
// 6.52: orientar las piezas reveladas (unidades con arco de fuego, Bunker/Pillbox) "en cualquier dirección": acción gratuita del dueño justo tras el revelado (rf se borra con la siguiente acción)
EXT.offTypes.add('faceRevealed');
EXT.off.push((S, side) => {
  const out = [];
  for (const p of C.unitList(S).concat(C.markerList(S))) if (p.rf && p.side === side && p.hex) for (let f = 0; f < 6; f++) out.push({ type: 'faceRevealed', side, id: p.id, facing: f });
  return out;
});
H$('faceRevealed', (S, a, rng, log) => { const p = S.units[a.id] || S.markers[a.id]; p.facing = a.facing; delete p.rf; log.push({ e: 'faceRevealed', id: p.id, facing: a.facing }); });
const clearRf = (S) => { for (const p of C.unitList(S).concat(C.markerList(S))) if (p.rf) delete p.rf; };
EXT.off.push((S, side) => {
  if (!(S.options && S.options.fateReroll !== false && S.lastRoll && S.fate === side)) return [];
  const out = [{ type: 'fateReroll', side }];   // la última tirada
  const gs = S.lastRoll.groups || [];           // 9.1: o cualquier tirada anterior de la misma acción (su resultado se "implementa" con ella)
  for (let i = 0; i < gs.length - 1; i++) out.push({ type: 'fateReroll', side, group: i, of: gs[i].e || 'roll' });
  return out;
});

function runAction(S, action, side, rng, log) {
  if (action.flakUse != null) S.flakUse = action.flakUse; // s8 E: elección del jugador ya hecha (ventana flakPick)
  try { runAction0(S, action, side, rng, log); } finally { delete S.flakUse; }
}
function runAction0(S, action, side, rng, log) {
  S.mineMovers = [];
  HANDLERS[action.type](S, action, rng, log, side);
  // 30.3: cada unidad activada vuelve a su cara normal al terminar su actividad, tras el Return/Op Fire que la tenga por blanco
  for (const u of C.unitList(S)) if (u.activated && u.done && !(S.pending && (S.pending.actor === u.id || (S.pending.moved || []).includes(u.id)))) u.activated = false;
  if (S.phase !== 'over') C.cleanup(S, log);
  // orden Asset terminada (autoEnd) sin ventanas pendientes
  if (S.order && S.order.autoEnd && !S.pending && S.phase === 'play') completeOrder(S, rng, log);
  if (S.phase === 'play' && !S.pending && S.minePlace && S.minePlace.length) openMinePlacement(S);
}
/** s8 E: estado con la ventana `flakPick` abierta (las dos tiradas del FlaKvierling ya hechas; la acción aún no se ha resuelto) */
function openFlakWindow(Spre, action, side, info, rec, fateTo, log) {
  const W = JSON.parse(JSON.stringify(Object.assign({}, Spre, { lastRoll: null })));
  const un = W.units[info.unit];
  W.pending = { type: 'flakPick', side: un.side, unit: info.unit, rolls: info.rolls, action, actor: side, pos0: info.pos0, pos1: info.pos1, draws: rec.draws.slice(0, info.pos1), prev: W.pending || null };
  if (fateTo) W.fate = fateTo;
  log.push({ e: 'flakRolls', unit: info.unit, rolls: info.rolls });
  return { W, lr: { pre: JSON.stringify(Object.assign({}, Spre, { lastRoll: null })), action, side, draws: rec.draws.slice(0, info.pos1), cut: info.pos0, kind: action.type, groups: [{ start: info.pos0, end: info.pos1, e: 'fire' }] } };
}
function apply(S0, action, rng, opts = {}) {
  const own = !rng; let base = rng; if (own) { base = C.makeRng(1); base.setState(S0.rngState); }
  try {
    if (!action || !HANDLERS[action.type]) fail('unknown action');
    if (S0.phase === 'over' && action.type !== 'fateReroll') fail('game over');
    const side = EXT.offTypes.has(action.type) ? action.side : toAct(S0);
    if (!C.SIDES.includes(side)) fail('no side');
    if (opts.validate !== false) {
      const k = canon(action); const legal = legalActions(S0, side);
      if (!legal.some((x) => canon(x) === k) && !(action.type === 'placeCommand' && placeCommandAnywhere(S0, side, action)) && !((action.type === 'playAsset' || action.type === 'airBarrage') && srAnywhere(S0, side, action, legal))) fail('illegal action ' + action.type);
    }
    let S, rec, log, lr = null;
    const keepRf = action.type === 'faceRevealed';
    if (action.type === 'fateReroll') { // 9.1: restaura el estado previo a la última tirada, la repite y cede Fate al rival
      const L0 = S0.lastRoll; const holder = S0.fate;
      let rep = L0.draws.slice(0, L0.cut), ofK = L0.kind;
      if (action.group != null) { const g = (L0.groups || [])[action.group]; if (!g) fail('fateReroll: no such roll'); rep = L0.draws.slice(); for (let i = g.start; i < g.end; i++) rep[i] = null; ofK = g.e || L0.kind; }
      let act = L0.action;
      if (act.flakUse != null && L0.flak) { // 8.E: si se repite la propia tirada del FlaKvierling, se vuelven a tirar las dos y el alemán elige de nuevo
        const gs0 = action.group != null ? (L0.groups || [])[action.group].start : L0.cut;
        if (gs0 < L0.flak.pos1) { act = Object.assign({}, act); delete act.flakUse; rep = rep.slice(); if (action.group != null) { for (let i = L0.flak.pos0; i < L0.flak.pos1; i++) rep[i] = null; } else rep.length = Math.min(rep.length, L0.flak.pos0); }
      }
      S = JSON.parse(L0.pre); clearRf(S); rec = FATE.recorder(base, rep); log = FATE.logFor(rec);
      log.push({ e: 'fateReroll', side: holder, of: ofK });
      let fw = null;
      try { runAction(S, act, L0.side, rec.r, log); } catch (e) { if (!(e instanceof SCN.FlakWindow)) throw e; fw = e.info; }
      if (fw) { const o = openFlakWindow(JSON.parse(L0.pre), act, L0.side, fw, rec, other(holder), log); S = o.W; log.push({ e: 'fate', to: S.fate, why: 're-roll' }); lr = o.lr; S.stats.actions = S0.stats.actions; S.lastRoll = lr; S.stats.actions++; if (own) S.rngState = base.getState(); return { state: S, events: log, ok: true }; }
      S.fate = other(holder); log.push({ e: 'fate', to: S.fate, why: 're-roll' });
      if (S.pending && S.pending.type === 'cunningPlan') S.pending.side = C.initiativeHolder(S); // 50 Cunning Plan: la decide el poseedor de la Iniciativa DESPUÉS de pasar la carta Fate (init 0)
      if (S.phase === 'over' && S.result && /tie: Fate/.test(S.result.reason || '')) { S.result.winner = S.fate; for (const ev of log) if (ev.e === 'gameOver') ev.winner = S.fate; } // 9.1+21.3: la carta pasa ANTES de la repetición: quien desempata es quien la tiene al acabar la partida
      lr = rec.groups.length ? { pre: L0.pre, action: act, side: L0.side, draws: rec.draws.slice(), cut: rec.groups[rec.groups.length - 1].start, kind: L0.kind, groups: rec.groups.filter((g) => g.end > g.start).map((g) => ({ start: g.start, end: g.end, e: g.e })), flak: (act.flakUse != null && L0.flak) || null } : null;
      S.stats.actions = S0.stats.actions;
    } else if (action.type === 'flakPick') { // 8.E: el alemán elige una de las dos tiradas: se repite la acción reproduciendo las dos y usando la elegida
      const Pd = S0.pending;
      S = C.clone(Object.assign({}, S0, { lastRoll: null })); S.pending = Pd.prev || null; clearRf(S);
      const pre = JSON.stringify(S); const act = Object.assign({}, Pd.action, { flakUse: action.use });
      rec = FATE.recorder(base, Pd.draws.slice()); log = FATE.logFor(rec);
      log.push({ e: 'flakPick', unit: Pd.unit, use: action.use, rolls: Pd.rolls });
      runAction(S, act, Pd.actor, rec.r, log);
      lr = rec.groups.length ? { pre, action: act, side: Pd.actor, draws: rec.draws.slice(), cut: rec.groups[rec.groups.length - 1].start, kind: act.type, groups: rec.groups.filter((g) => g.end > g.start).map((g) => ({ start: g.start, end: g.end, e: g.e })), flak: { pos0: Pd.pos0, pos1: Pd.pos1 } } : null;
    } else {
      S = C.clone(Object.assign({}, S0, { lastRoll: null })); rec = FATE.recorder(base); log = FATE.logFor(rec);
      if (!keepRf) clearRf(S);
      let fw = null;
      try { runAction(S, action, side, rec.r, log); lr = FATE.makeLastRoll(S0, action, side, rec); } catch (e) { if (!(e instanceof SCN.FlakWindow)) throw e; fw = e.info; }
      if (fw) { const o = openFlakWindow(S0, action, side, fw, rec, null, log); S = o.W; lr = o.lr; }
    }
    S.lastRoll = lr;
    S.stats.actions++;
    if (own) S.rngState = base.getState();
    return { state: S, events: log, ok: true };
  } catch (e) { if (e instanceof RuleError) return { state: S0, events: [], ok: false, error: e.message }; throw e; }
}

/** Vista pública para `side`: oculta manos/mazos del rival, contenidos de Sighting y unidades ocultas del rival */
function publicView(S, side) {
  const V2 = C.clone(Object.assign({}, S, { lastRoll: null })); const opp = other(side);
  V2.lastRoll = S.lastRoll ? { kind: S.lastRoll.kind, side: S.lastRoll.side } : null;
  V2.hands[opp] = S.peek && S.peek[side] ? S.peek[side].slice() : V2.hands[opp].map(() => null);  // evento Interrogation (50): el rival ve la mano
  V2.peek = { US: null, GE: null };
  V2.decks = { US: V2.decks.US.map(() => null), GE: V2.decks.GE.map(() => null) };
  if (V2.events) V2.events.cup = V2.events.cup.map(() => null);
  for (const m of Object.values(V2.markers)) if (m.type === 'sighting' && m.side === opp) m.content = null;
  for (const m of Object.values(V2.markers)) if (m.side === opp && m.hidden) m.type = 'hidden'; // 6.52: el rival no ve el tipo de la fortificación oculta
  for (const u of Object.values(V2.units)) if (u.side === opp && u.hidden) { u.key = null; u.hex = null; u.maskedUnder = u.hidden; }
  // s13: los refuerzos que el rival ha elegido en secreto no son públicos hasta que llegan
  if (S.scenario === 13 && S.reinf && S.reinf[opp] && !S.reinf[opp].received) {
    V2.reinf[opp] = { forces: null, cmd: null, received: false };
    for (const u of Object.values(V2.units)) if (u.side === opp && u.loc === 'future' && u.reinf) { u.key = null; u.force = null; u.reinf = null; }
    for (const id of Object.keys(V2.markers)) { const m = V2.markers[id]; if (m.side === opp && m.type === 'command' && m.loc === 'future') delete V2.markers[id]; }
  }
  V2.rngState = null;
  return V2;
}
const isOver = (S) => S.phase === 'over';
const API = { C, V, Z, MV, SH, TB, CB, L, ST, T, A, X, EXT, fail, other, H$, drawCards, discardCard, removeCard, removeCardAny: null, asset, pickDiscard, completeOrder, runTurnEnd, openWindow, closeWindow,
  afterActivity, fire, forceZone, deployZone, autoFort, genPending, canon, RuleError, FORT8, freeMove, smokeTargets, smokeCandidates, canActivate, HANDLERS, reactionActions, reactionPlays };
/** 23.1: "a LOS check may be made at any time by either player" — consulta PURA (no cambia el estado ni gasta Initiative/orden) de la LOS entre dos hexes cualesquiera, sólo con el terreno del mapa y el Smoke en juego (sin unidades: 23.1, las unidades no estorban). */
function losCheck(S, from, to) {
  const m = C.getMap(S); if (!m.has(from) || !m.has(to)) return null;
  const r = L.hasLOS(m, from, to, { smoke: C.smokeMap(S), terrainOnly: true });
  return { from, to, los: r.los, hindrance: r.hindrance, distance: r.distance, reason: r.reason, rule: r.rule, blockedAt: r.blockedAt, elevation: r.elevation };
}
module.exports = { losCheck, legalActions, apply, toAct, publicView, isOver, setFire, deployZone, ordersAvailable, reactionOptions, canon, drawCards, RuleError, createState: ST.createState, makeRng: C.makeRng, forceZone, API, EXT };
require('./events').install(API);
require('./scen').install(API);
