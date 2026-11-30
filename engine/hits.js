'use strict';
// Marcadores de impacto (Rulebook 5). Datos leídos de las imágenes del vmod (Hit_Inf_*.png / Hit_Veh_*.png) y del
// recuento de piezas del módulo (78 marcadores, doble cara: infantería/cañón = cara "soldado", vehículo = cara "tanque").
//   rally = número de rally (5.3, 36); red = número ROJO => rally fallido elimina la unidad (36c);
//   F = no puede disparar (5.2); M = no puede mover/avanzar/pivotar/gastar MP (5.2).
// El recuento por tipo procede del módulo VASSAL (NO impreso en el reglamento; ver RULES_DOUBTS.md).
const INF = {
  Pinned:     { rally: 8,  red: false, F: false, M: true },
  Broken:     { rally: 12, red: false, F: true,  M: true },
  Shaken:     { rally: 6,  red: false, F: false, M: false },
  Suppressed: { rally: 10, red: false, F: true,  M: false },
  UncKill:    { rally: 14, red: true,  F: true,  M: true },
};
const VEH = {
  Immobilized: { rally: 18, red: true,  F: false, M: true },
  Panicked:    { rally: 10, red: false, F: true,  M: false },
  Rattled:     { rally: 14, red: false, F: false, M: false },
  Stunned:     { rally: 12, red: false, F: true,  M: true },
  UncKill:     { rally: 16, red: true,  F: true,  M: true },
};
// [infSide, vehSide, count]  (total 78)
const KINDS = [
  ['Broken', 'Panicked', 6], ['Broken', 'Rattled', 2], ['Broken', 'Stunned', 6],
  ['Pinned', 'Immobilized', 10], ['Pinned', 'UncKill', 10],
  ['Shaken', 'Immobilized', 5], ['Shaken', 'Panicked', 1], ['Shaken', 'Rattled', 8], ['Shaken', 'Stunned', 1], ['Shaken', 'UncKill', 5],
  ['Suppressed', 'Immobilized', 5], ['Suppressed', 'Panicked', 5], ['Suppressed', 'Stunned', 5], ['Suppressed', 'UncKill', 5],
  ['UncKill', 'Rattled', 4],
].map(([i, v, c]) => ({ id: i + '/' + v, inf: i, veh: v, count: c }));
const BY_ID = Object.fromEntries(KINDS.map((k) => [k.id, k]));

/** Cup inicial {id: count} */
const initialCup = () => Object.fromEntries(KINDS.map((k) => [k.id, k.count]));
/** Saca un marcador al azar del cup (mutando S.cup). rng() en [0,1). Devuelve id o null si el cup está vacío. */
function drawKind(cup, rng) {
  const total = Object.values(cup).reduce((a, b) => a + b, 0);
  if (!total) return null;
  let r = Math.floor(rng() * total);
  for (const k of KINDS) { const c = cup[k.id] || 0; if (r < c) { cup[k.id] = c - 1; return k.id; } r -= c; }
  return null;
}
const returnKind = (cup, id) => { if (id) cup[id] = (cup[id] || 0) + 1; };
/** Cara visible del marcador para un unit (isVeh: vehículo => cara tanque) -> {name,rally,red,F,M} */
function face(kindId, isVeh) {
  const k = BY_ID[kindId]; const name = isVeh ? k.veh : k.inf; const t = (isVeh ? VEH : INF)[name];
  return Object.assign({ name, kind: kindId }, t);
}
/** Probabilidad (por cup) de sacar Immobilized (cara vehículo) para Bog Check 42.11/42.41 */
function pImmobilized(cup) {
  const total = Object.values(cup).reduce((a, b) => a + b, 0); if (!total) return 0;
  return KINDS.filter((k) => k.veh === 'Immobilized').reduce((a, k) => a + (cup[k.id] || 0), 0) / total;
}
module.exports = { INF, VEH, KINDS, BY_ID, initialCup, drawKind, returnKind, face, pImmobilized };
