'use strict';
// Geometría de LOS propia del oráculo (bloque R2, regla 23). NO importa engine/los.js.
// Modelo (23.1): "cuerda tensa" entre los puntos centrales de dos hexes sobre una rejilla pointy-top de hexágonos regulares (circunradio 1, apotema √3/2).
// Coordenadas: q = cube.x, r = cube.z (las de HX.loadMap().toCube, sólo para convertir etiqueta->celda). Centro = (√3(q+r/2), 1.5 r).
// Para cada hex distinto de los extremos se clasifica cómo lo toca la cuerda:
//   'int'   = atraviesa el INTERIOR con una cuerda de longitud >= TAU (pasa por el hex "de verdad")
//   'clip'  = atraviesa el interior con una cuerda corta (< TAU: roce de esquina)
//   'edge'  = corre a lo largo de un hexside (solapamiento de longitud > 0 con el borde)
//   'vtx'   = sólo toca un vértice
// El Smoke (23.33) llena el hex entero, hexsides incluidos: cualquier 'int','clip','edge' cuenta SEGURO; 'vtx' es ambiguo (se acepta cualquiera de las dos lecturas).
// El terreno impreso (23.1: "physical depiction") sólo se conoce por TIPO de hex (24.1: el tipo de un hex vale para todo el hex): sólo 'int' cuenta como seguro.
const SQ3 = Math.sqrt(3), APO = SQ3 / 2, TAU = 0.25, EPS = 1e-9;
const NORM = [0, 1, 2, 3, 4, 5].map((k) => ({ x: Math.cos(k * Math.PI / 3), y: Math.sin(k * Math.PI / 3) })); // pointy-top: normales de los lados a 0º,60º,... (lados E/W verticales)
const ctr = (q, r) => ({ x: SQ3 * (q + r / 2), y: 1.5 * r });
// intervalo paramétrico [t0,t1] de la cuerda P0->P1 dentro del hexágono CERRADO de centro C (null si no lo toca)
function clipHex(P0, P1, C) {
  let t0 = 0, t1 = 1; const dx = P1.x - P0.x, dy = P1.y - P0.y;
  for (const n of NORM) {
    const num = APO - (n.x * (P0.x - C.x) + n.y * (P0.y - C.y)) + 1e-9, den = n.x * dx + n.y * dy;
    if (Math.abs(den) < 1e-12) { if (num < 0) return null; continue; }
    const t = num / den; if (den > 0) { if (t < t1) t1 = t; } else if (t > t0) t0 = t;
    if (t0 > t1 + 1e-12) return null;
  }
  return [t0, Math.max(t0, t1)];
}
// clasifica el contacto de la cuerda con el hex de centro C
function touch(P0, P1, C, L) {
  const iv = clipHex(P0, P1, C); if (!iv) return null;
  const len = (iv[1] - iv[0]) * L; if (len < 1e-7) return 'vtx';
  const tm = (iv[0] + iv[1]) / 2, M = { x: P0.x + (P1.x - P0.x) * tm, y: P0.y + (P1.y - P0.y) * tm };
  let inside = true; for (const n of NORM) if (n.x * (M.x - C.x) + n.y * (M.y - C.y) > APO - 1e-6) inside = false;
  if (!inside) return 'edge';
  return len >= TAU ? 'int' : 'clip';
}
/** Hexes (celdas q,r) tocados por la cuerda A->B salvo los extremos: [{q,r,kind}] */
function trace(qa, ra, qb, rb) {
  const P0 = ctr(qa, ra), P1 = ctr(qb, rb), L = Math.hypot(P1.x - P0.x, P1.y - P0.y), out = [];
  for (let q = Math.min(qa, qb) - 2; q <= Math.max(qa, qb) + 2; q++) for (let r = Math.min(ra, rb) - 2; r <= Math.max(ra, rb) + 2; r++) {
    if ((q === qa && r === ra) || (q === qb && r === rb)) continue;
    const C = ctr(q, r); if (Math.hypot(C.x - P0.x, C.y - P0.y) > L + 1.1 || Math.hypot(C.x - P1.x, C.y - P1.y) > L + 1.1) continue;
    const k = touch(P0, P1, C, L); if (k) out.push({ q, r, kind: k });
  }
  return { P0, P1, L, hexes: out };
}
/** ¿la cuerda cruza el lado compartido por los hexes (q1,r1)-(q2,r2) en un punto interior del lado (no vértice)? */
function crossesSide(P0, P1, q1, r1, q2, r2) {
  const A = ctr(q1, r1), B = ctr(q2, r2); const nx = B.x - A.x, ny = B.y - A.y, nl = Math.hypot(nx, ny); const n = { x: nx / nl, y: ny / nl };
  const M = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }, tg = { x: -n.y, y: n.x };
  const d0 = n.x * (P0.x - M.x) + n.y * (P0.y - M.y), d1 = n.x * (P1.x - M.x) + n.y * (P1.y - M.y);
  if (d0 * d1 >= 0) return false; const t = d0 / (d0 - d1); const X = { x: P0.x + (P1.x - P0.x) * t, y: P0.y + (P1.y - P0.y) * t };
  return Math.abs(tg.x * (X.x - M.x) + tg.y * (X.y - M.y)) < 0.5 - 1e-6;
}
// ---- Terrain Chart (imagen FF-29_Terrain.jpg + 24.4/24.6-24.9): columna LOS por tipo de hex y de hexside
const LOS_HEX = { building: 'obstacle', woods: 'obstacle', commTrench: 'clear', rough: 2, field: 3, open: 'clear' };
const LOS_SIDE = { bocage: 5, wall: 4, tankObstacle: 2, stream: 0, trench: 0 };
const KEYS = (q, r) => q + ',' + r;
/**
 * Evalúa la LOS A->B en el mapa `mp` (datos de data/terrain + HX.loadMap para etiquetas) con Smoke {label: 2|5}.
 * Devuelve { dist, sameHex, blockedDef, blockedMaybe, lo, hi, skipStrict, why } donde lo/hi = cotas del hindrance esperado.
 */
function evalLOS(mp, A, B, smoke) {
  const ca = mp.toCube(A), cb = mp.toCube(B); smoke = smoke || {};
  const dist = Math.max(Math.abs(ca.x - cb.x), Math.abs(ca.y - cb.y), Math.abs(ca.z - cb.z));
  const sm = (lab) => smoke[lab] || 0;
  if (A === B) { const h = Math.max(1, sm(A)); return { dist: 0, sameHex: true, blockedDef: false, blockedMaybe: false, lo: h, hi: h }; }
  const tr = trace(ca.x, ca.z, cb.x, cb.z); const byCell = mp.byCell || (mp.byCell = (() => { const o = {}; for (const l of mp.labels) { const c = mp.toCube(l); o[KEYS(c.x, c.z)] = l; } return o; })());
  const lvl = (lab) => (mp.get(lab).terrain.level || 0);
  let lo = 1, hi = 1, blockedDef = false, blockedMaybe = false, elev = lvl(A) !== 0 || lvl(B) !== 0;
  // Smoke en los extremos: "into, out of, within" -> seguro
  lo = Math.max(lo, sm(A), sm(B)); hi = Math.max(hi, sm(A), sm(B)); let loS = Math.max(1, sm(A), sm(B));
  for (const h of tr.hexes) {
    const lab = byCell[KEYS(h.q, h.r)]; if (!lab) continue; // fuera del mapa
    const t = mp.get(lab).terrain, s = sm(lab);
    if (s) { if (h.kind !== 'vtx') { lo = Math.max(lo, s); loS = Math.max(loS, s); } hi = Math.max(hi, s); }       // Smoke: ningún nivel lo ignora (24.54)
    if ((t.level || 0) !== 0) elev = true;
    const cls = LOS_HEX[t.type] !== undefined ? LOS_HEX[t.type] : 'clear'; if (t.type === 'open' || cls === 'clear') continue;
    const optional = !!t.road || h.kind !== 'int'; // carretera (clara "directly along the road depiction") / roces: ambiguos
    if (cls === 'obstacle') { blockedMaybe = true; if (!optional) blockedDef = true; }
    else { hi = Math.max(hi, cls); if (!optional) lo = Math.max(lo, cls); }
  }
  // hexsides con terreno (bocage/muro/obstáculo anticarro): sólo los que NO son de los seis del sighter/target (Playbook 42.12/42.8)
  const kindAt = {}; for (const h of tr.hexes) kindAt[KEYS(h.q, h.r)] = h.kind;
  const ed = mp.edges || {};
  for (const key of Object.keys(ed)) {
    const v = LOS_SIDE[ed[key]]; if (!v) continue; const [a, b] = key.split('|'); if (a === A || a === B || b === A || b === B) continue;
    const c1 = mp.toCube(a), c2 = mp.toCube(b);
    if (crossesSide(tr.P0, tr.P1, c1.x, c1.z, c2.x, c2.z)) { hi = Math.max(hi, v); lo = Math.max(lo, v); continue; }
    // la cuerda corre A LO LARGO del hexside (toca su arte): seguro; sólo roza un vértice: ambiguo
    const k1 = kindAt[KEYS(c1.x, c1.z)], k2 = kindAt[KEYS(c2.x, c2.z)];
    if (k1 === 'edge' && k2 === 'edge') { hi = Math.max(hi, v); lo = Math.max(lo, v); } else if (k1 && k2 && (k1 === 'vtx' || k2 === 'vtx' || k1 === 'edge' || k2 === 'edge')) hi = Math.max(hi, v);
  }
  return { dist, sameHex: false, blockedDef, blockedMaybe, lo, hi, loS, elev };
}
module.exports = { trace, evalLOS, clipHex, touch, crossesSide, ctr, TAU, LOS_HEX, LOS_SIDE };
