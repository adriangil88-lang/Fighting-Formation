'use strict';
// Movimiento y avance (Rulebook 24.2, 24.55, 24.8, 24.10, 31, 32, 35; Playbook 42, 43). No tira dados.
// stepInfo(S, u, to, orderName) calcula coste, legalidad y efectos colaterales de entrar a un hex adyacente.
const C = require('./core');
const T = require('./terrain');
const H = require('./hex');

const HEXSIDE_MOVE = ['bocage', 'wall', 'stream', 'tankObstacle', 'trench'];
const DIRN = H.DIRS.map((d) => d.name);
const opp = H.opposite;
/** Ganchos de reglas de escenario (scen.js): stepInfo(S,u,to,orderName,res)->null|{ok:false,why}|void (puede mutar res); edge(S,a,b,e)->tipo|null|undefined */
const HOOKS = { stepInfo: [], edge: [] };

/** tipo de arista efectivo para movimiento: las brechas (42.12, 42.81) la convierten en 'clear' */
function edgeMoveType(S, a, b) {
  const e = C.getMap(S).sharedEdge(a, b); if (!e) return null;
  const br = S.breaches[e.key];
  if (br && (e.type === 'bocage' || e.type === 'tankObstacle') && br === e.type) return null;
  if (br === 'trench') return 'trench'; // s7.C: marcador Comm Trench a caballo de dos hexes
  for (const f of HOOKS.edge) { const r = f(S, a, b, e); if (r !== undefined) return r; } // s9.B: Bridgehead
  return e.type;
}
/** ¿el hex requiere estar En Columna? (24.9, 24.10, 35.5, 42.9): edificio o bosque */
const needsColumnType = (t) => t.type === 'building' || t.type === 'woods';
/** Cuenta de fortificaciones beneficiosas que ocupan el hex (marcadores) */
const fortMarkersAt = (S, hex) => C.markersAt(S, hex).filter((m) => C.FORT_TYPES.includes(m.type));
const harmfulAt = (S, hex) => C.markersAt(S, hex).filter((m) => C.HARMFUL.includes(m.type));
/** capacidad de una fortificación (43.11): 1 pelotón o 3 escuadras de la misma nacionalidad; sólo infantería y cañones */
function fortCapacityLeft(S, marker, side) {
  const inside = C.unitList(S).filter((u) => u.fort === marker.id);
  if (inside.some((u) => u.side !== side)) return 0;
  return 3 - inside.reduce((a, u) => a + (C.isPlatoon(u) ? 3 : 1), 0);
}

/**
 * stepInfo(S, u, to, orderName) -> {ok, why, cost, reverse, column, bog, alongRoad, enemy, edge, forts}
 * orderName: 'Move' | 'Assault' | 'Advance'.  El coste es el de entrar (ya x3 si es marcha atrás); en Advance el coste se ignora (31.1).
 */
function stepInfo(S, u, to, orderName) {
  const bad = (why) => ({ ok: false, why });
  const m = C.getMap(S); const from = u.hex;
  const dir = m.dirBetween(from, to); if (dir < 0) return bad('not adjacent');
  const D = C.def(u); const mode = D.back.mode;
  let reverse = false;
  if (C.isLong(u) && orderName !== 'Advance') { // 35.21, 35.22 (en Advance el arco lo comprueba el llamante: 31.1 permite pivotar antes/después)
    if (dir === u.facing) reverse = false; else if (dir === opp(u.facing)) reverse = true; else return bad('arc');
  }
  // ---- melé: entrar/salir (31.2, 32.2, 35.4)
  const enemyThere = C.unitsAt(S, to).some((v) => v.side !== u.side);
  const enemyHere = C.inMelee(S, u);
  if (enemyThere || enemyHere) {
    const ok = orderName === 'Advance' ? C.isInf(u) : orderName === 'Assault' ? C.isVeh(u) : C.isGun(u);
    if (!ok) return bad('melee entry/exit not allowed');
  }
  // ---- hexside y terreno
  const et = edgeMoveType(S, from, to);
  const tt = C.terrainAt(S, to), tf = C.terrainAt(S, from);
  const hexsides = []; if (et && HEXSIDE_MOVE.includes(et)) hexsides.push(et);
  const alongRoad = !!(tt.road && tf.road && tt.roadSides.includes(DIRN[opp(dir)]) && tf.roadSides.includes(DIRN[dir]));
  const connectedTrench = et === 'trench' && mode === 'leg';
  const harm = harmfulAt(S, to);
  const forts = [...new Set(harm.filter((x) => x.type === 'wire' || x.type === 'roadblock').map((x) => x.type))];   // 43.5/43.6: "a hex containing a Roadblock/Wire": el coste se dobla UNA vez aunque haya dos marcadores del mismo tipo
  const levelUp = Math.max(0, (tt.level || 0) - (tf.level || 0));
  let cost = T.entryCost(mode, C.terrainForCost(S, to), { alongRoad, hexsides, levelUp, forts: connectedTrench ? [] : forts, connectedTrench });
  // Minas: sin efecto sobre el movimiento (sólo atacan al entrar/salir, 43.3; ni Rulebook ni Playbook las prohíben a las ruedas)
  // 35.5: un vehículo En Columna en un hex que de otro modo le sería impasable sólo puede salir por un hexside de carretera
  if (C.isVeh(u) && u.column && !alongRoad && T.entryCost(mode, C.terrainForCost(S, from), { alongRoad: false, hexsides: [], levelUp: 0, forts: [] }) === Infinity) return bad('column: leave via road only');
  // 43.5/43.6: "may only Advance into OR OUT OF a hex containing Roadblock (track) / Wire (leg)": también para salir (la trinchera conectada ignora ambos, 42.31)
  if (!connectedTrench && cost !== Infinity && cost !== 'advanceOnly' && harmfulAt(S, from).some((x) => (x.type === 'wire' && mode === 'leg') || (x.type === 'roadblock' && mode === 'track'))) cost = 'advanceOnly';
  if (cost === 'advanceOnly') { if (orderName !== 'Advance') return bad('advance only'); cost = 0; }
  if (cost === Infinity) return bad('impassable');
  // 42.92 / 24.91: vehículos no cruzan hexsides cubiertos por arte (salvo por carretera)
  if (C.isVeh(u) && !alongRoad) {
    const sidesFrom = tf.fullArtworkSides || [], sidesTo = tt.fullArtworkSides || [];
    if (sidesFrom.includes(DIRN[dir]) || sidesTo.includes(DIRN[opp(dir)])) return bad('artwork hexside');
  }
  if (S.scenario === 8 && C.isVeh(u) && ['J15', 'J16', 'K15', 'K16', 'K17', 'L14', 'L15', 'L16', 'M15', 'M16'].includes(to)) return bad('fort: vehicles prohibited');
  if (u.insideCrater) cost += 2;                      // 42.42 (salir del cráter: 2 MP)
  if (reverse) cost *= 3;                              // 35.22
  // ---- columna (24.10, 35.5)
  let column = false;
  if (C.isVeh(u)) {
    column = needsColumnType(tt);
    if (!column && alongRoad) { // vía carretera a un hex que de otro modo sería impasable
      const plain = T.entryCost(mode, C.terrainForCost(S, to), { alongRoad: false, hexsides: [], levelUp: 0, forts: [] });
      if (plain === Infinity) column = true;
    }
    if (column) { const load = C.columnLoad(S, to) + (C.isPlatoon(u) ? 3 : 1); if (load > 3) return bad('column stacking'); }
  }
  const bog = (C.isVeh(u) && mode === 'track' && et === 'bocage' && !alongRoad) ? 'bocage'  /* 42.1: por carretera no hay hexside de bocage (T.entryCost) ni Bog Check */ : (C.isVeh(u) && tt.craters && tt.type === 'open') ? 'craters' : null;
  if (S.special.s7A === undefined) { /* noop */ }
  const res = { ok: true, cost, reverse, column, bog, alongRoad, enemy: enemyThere, edge: et, forts, dir, connectedTrench };
  for (const f of HOOKS.stepInfo) { const r = f(S, u, to, orderName, res); if (r && r.ok === false) return r; } // scen.js: s8 D/E/F, s12 C
  return res;
}

/** Hexes vecinos (en el mapa) de u para los que stepInfo es legal con el MP disponible. */
function stepOptions(S, u, orderName) {
  const out = [];
  for (const n of C.getMap(S).neighbors(u.hex, { onMapOnly: true })) {
    if (C.isLong(u) && orderName !== 'Advance' && n.dir !== u.facing && n.dir !== opp(u.facing)) continue;
    const info = stepInfo(S, u, n.label, orderName);
    if (!info.ok) continue;
    if (orderName !== 'Advance' && info.cost > u.mp + 1e-9) continue;
    out.push({ to: n.label, dir: n.dir, info });
  }
  return out;
}
module.exports = { stepInfo, stepOptions, edgeMoveType, needsColumnType, fortMarkersAt, harmfulAt, fortCapacityLeft, DIRN, HEXSIDE_MOVE, HOOKS };
