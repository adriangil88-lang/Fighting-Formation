'use strict';
// G.LOS — cota inferior y superior del hindrance de un disparo a partir de la geometría (23.1 cuerda entre centros, 23.3/23.32 hindrance = mayor valor, no acumulable).
// El 'dibujo físico' del terreno sólo está en la imagen: por eso se calculan DOS cotas (toca el hexágono / pasa por el centro de un hex con arte en el centro).
const G = require('./g_core');
const A = 65.1; // apotema: paso E-W 130.2
const inside = (dx, dy, k) => Math.abs(dx) <= A * k && Math.abs(dx) * 0.5 + Math.abs(dy) * Math.sqrt(3) / 2 <= A * k;
const smokeVal = (m) => (m.strength === 5 || m.strength === 2) ? m.strength : null;
function bounds(S, from, to) {
  const g = G.geo(S.map), P = g.m[from], Q = g.m[to], th = G.ter(S.map);
  const L = Math.hypot(Q.x - P.x, Q.y - P.y), N = Math.max(50, Math.ceil(L)); // 1 px
  const near = Object.keys(g.m).filter((h) => { const c = g.m[h]; const t = Math.max(0, Math.min(1, ((c.x - P.x) * (Q.x - P.x) + (c.y - P.y) * (Q.y - P.y)) / (L * L))); return Math.hypot(P.x + t * (Q.x - P.x) - c.x, P.y + t * (Q.y - P.y) - c.y) < 90; });
  const touched = new Set(), strict = new Set(), center = new Set();
  for (let i = 0; i <= N; i++) { const x = P.x + (Q.x - P.x) * i / N, y = P.y + (Q.y - P.y) * i / N;
    for (const h of near) { const c = g.m[h]; const dx = x - c.x, dy = y - c.y;
      if (inside(dx, dy, 1.012)) touched.add(h); if (inside(dx, dy, 0.9)) strict.add(h); if (Math.hypot(dx, dy) < 14) center.add(h); } }
  const smoke = Object.values(S.markers).filter((m) => m.type === 'smoke' && (m.loc == null || m.loc === 'map') && smokeVal(m) != null);
  let lo = 1, hi = 1;
  for (const m of smoke) { const v = smokeVal(m); if (m.hex === from || m.hex === to || strict.has(m.hex)) lo = Math.max(lo, v); if (m.hex === from || m.hex === to || touched.has(m.hex)) hi = Math.max(hi, v); }
  const hexH = (h) => { const t = th.hexes[h]; const v = G.HIND[t.type]; return typeof v === 'number' ? v : 0; };
  for (const h of touched) { if (h === from || h === to) continue; hi = Math.max(hi, hexH(h)); }
  for (const h of center) { if (h === from || h === to) continue; if (th.hexes[h].centerOnArtwork) lo = Math.max(lo, hexH(h)); }
  const tl = [...touched]; for (let i = 0; i < tl.length; i++) for (let j = i + 1; j < tl.length; j++) { if (G.dist(S.map, tl[i], tl[j]) !== 1) continue; const e = th.edges[G.ekey(tl[i], tl[j])]; if (e && G.EDGE_HIND[e] != null) hi = Math.max(hi, G.EDGE_HIND[e]); }
  return { lo, hi };
}
module.exports = { bounds };
