'use strict';
// Helpers de estado para los checks G (lectura de estado/eventos únicamente).
const G = require('./g_core');
const units = (S) => Object.values(S.units);
const onMap = (S, hex) => units(S).filter((u) => u.loc === 'map' && u.hex === hex);
// Mando (4.3): Mission trumps Tactical; fuera de radio = Out of Command. Radio = C&C del bando (incluye el hex del marcador).
function cmdStatus(S, u) {
  let best = 'ooc';
  for (const m of Object.values(S.markers)) {
    if (m.type !== 'command' || m.side !== u.side || m.loc !== 'map' || !m.hex) continue;
    const r = S.cmdRadius[u.side];
    const d = m.hex === u.hex ? 0 : G.dist(S.map, m.hex, u.hex);
    if (d <= r) { if (m.face === 'mission') return 'mission'; if (m.face === 'tactical') best = 'tactical'; }
  }
  return best;
}
const CMD_COST = { mission: 0, tactical: 1, ooc: 2 };
const tl = (S, hex) => G.ter(S.map).hexes[hex] || null;
const lvl = (S, hex) => { const t = tl(S, hex); return t ? t.level || 0 : 0; };
const edgeType = (S, a, b) => G.ter(S.map).edges[G.ekey(a, b)] || null;
// ángulo (grados 0..180) entre la dirección facing (0..5 = E,SE,SW,W,NW,NE en imagen) y la línea centro->centro
function arcAngle(S, from, to, facing) {
  const ax = G.axial(S.map); const a = ax[from], b = ax[to]; const dq = b[0] - a[0], dr = b[1] - a[1];
  const dx = 130.2 * (dq + dr / 2), dy = 112.8 * dr; // posiciones ideales de la rejilla
  const FD = [[1, 0], [0.5, 0.866025], [-0.5, 0.866025], [-1, 0], [-0.5, -0.866025], [0.5, -0.866025]][facing];
  const L = Math.hypot(dx, dy) || 1; const c = (dx * FD[0] + dy * FD[1]) / L; return Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI;
}
// Lectura G del diagrama 3.4 (decidida): frontal = cuña de 120º alineada con los ejes del hex (los hexes a +-60º exactos cuentan frontales); resto = flanco
function zone(S, from, to, facing) { return arcAngle(S, from, to, facing) <= 60.05 ? 'front' : 'flank';
}
module.exports = { zone, units, onMap, cmdStatus, CMD_COST, tl, lvl, edgeType, arcAngle };
