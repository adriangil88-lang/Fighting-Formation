'use strict';
// Tablas y geometría de TERRENO propias del oráculo (bloque R3). NO importa engine/terrain.js, movement.js ni los.js.
// Fuente: reglamento 24.1-24.10 y TERRAIN CHART (rulebook p. 27, rasterizada; ver clauses/R3.src.js). Datos de entrada: data/terrain/mapNN.json (tipo/nivel/carretera/centro sobre arte por hex).
const fs = require('fs'), path = require('path');
const LO = require('./los_oracle');
const INF = Infinity;
const DIRN = ['E', 'SE', 'SW', 'W', 'NW', 'NE']; // convención de las etiquetas de roadSides/fullArtworkSides (imagen), sentido horario
const opp = (d) => (d + 3) % 6;
// Chart (tipos, de arriba abajo): Building, Comm. Trench, Crater, Woods, Rough, Field, Open Ground
const TYPE = {
  building:   { leg: 2, track: 2, wheel: 3, cover: 4, los: 'obstacle', centerBlocks: true, column: true },        // track/wheel impasable si el centro está sobre edificio (salvo carretera)
  commTrench: { leg: 2, track: INF, wheel: INF, cover: 3, barrage: 6, los: 'clear', column: true },                  // 24.10-b: siempre impasable a vehículos (sólo por carretera, En Columna)
  woods:      { leg: 2, track: 2, wheel: 3, cover: 2, los: 'obstacle', centerBlocks: true, column: true },
  rough:      { leg: 2, track: 2, wheel: 3, cover: 1, los: 2 },
  field:      { leg: 1.5, track: 1, wheel: 2.5, cover: 0, los: 3 },
  open:       { leg: 1, track: 1, wheel: 2, cover: 0, moving: -1, los: 'clear' },
};
const CRATER = { leg: 1, track: 2, wheel: 3, cover: 0, moving: -1, los: 'clear' }; // Chart: Crater (hex de tipo open con craters)
const ROAD = { leg: 1, track: 0.5, wheel: 0.25 };
const SIDE_FEATURES = ['bocage', 'wall', 'stream', 'tankObstacle', 'trench'];      // hexsides: el coste/cover/LOS de estos es de P1 (Playbook 42)
const _data = {};
function load(n) {
  if (_data[n]) return _data[n];
  const j = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../data/terrain/map' + String(n).padStart(2, '0') + '.json'), 'utf8'));
  return (_data[n] = { hexes: j.hexes, edges: j.edges || {}, fas: j.fullArtworkSides || {} });
}
const edgeKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
/** stats de un hex de datos (tipo + feature de cráter) */
function stats(h) { return (h.type === 'open' && h.craters) ? CRATER : (TYPE[h.type] || TYPE.open); }
/** ¿el hex exige vehículos En Columna? (24.10 / 24.91 / 42.92 / 24.10-b) */
const needsColumn = (h) => !!(TYPE[h.type] && TYPE[h.type].column);
/**
 * Movimiento esperado de entrar de `from` a `to` (hexes adyacentes). mp = mapa del motor (sólo geometría: vecinos y dirección).
 * unitMode: 'leg'|'track'|'wheel'; isVeh: bool; order 'Move'|'Assault'|'Advance'.
 * Devuelve {ok, cost, why, column, skip, along, up, kind}. skip != null => no evaluable aquí (hexside con terreno: P1).
 */
function expMove(n, mp, unitMode, isVeh, from, to, order, opts) {
  opts = opts || {};
  const D = load(n), a = D.hexes[from], b = D.hexes[to];
  const nb = mp.neighbors(from, { onMapOnly: true }).find((x) => x.label === to); if (!nb) return { ok: false, why: 'no adyacente' };
  const dir = nb.dir, sn = DIRN[dir], on = DIRN[opp(dir)];
  const ek = edgeKey(from, to), et = D.edges[ek];
  if (et && !opts.noEdge && SIDE_FEATURES.includes(et)) return { skip: 'hexside ' + et };
  const along = !!(b.road && (b.roadSides || []).includes(on));           // 24.8: "crossed a road hexside as it entered the hex"
  const fa = (D.fas[from] || []).includes(sn) || (D.fas[to] || []).includes(on);
  if (isVeh && fa) return { ok: false, why: 'artwork hexside (24.91)', kind: 'art' };
  const st = stats(b);
  let cost, kind;
  if (along) { cost = ROAD[unitMode]; kind = 'road'; }
  else if (unitMode !== 'leg' && st.centerBlocks && b.centerOnArtwork) { cost = INF; kind = 'center-in'; }
  else { cost = st[unitMode]; kind = b.type === 'open' && b.craters ? 'crater' : b.type; }
  // salir de un hex con el centro sobre edificio/bosque por un hexside sin carretera (24.9: "entering/exiting along a road")
  const sa = stats(a); const fromAlong = !!(a.road && (a.roadSides || []).includes(sn));
  const plainFromBlocked = unitMode !== 'leg' && ((sa.centerBlocks && a.centerOnArtwork) || sa[unitMode] === INF);
  if (plainFromBlocked && !fromAlong) return { ok: false, why: 'exit impasable (centro sobre ' + a.type + ')', kind: 'center-out', column: isVeh && needsColumn(b) };
  if (cost === INF) return { ok: false, why: 'impasable ' + kind, kind, column: isVeh && needsColumn(b) };
  const up = Math.max(0, (b.level || 0) - (a.level || 0));
  cost += up * (unitMode === 'leg' ? 1 : 3);                                // 24.55
  return { ok: true, cost, along, up, kind, column: isVeh && needsColumn(b) };
}
// ------------------------------------------------------------ LOS con elevación (24.5x)
// ENTRADA de datos: data/crest/mapNN.json = raster de niveles extraído del arte (1/4 de resolución, sus fronteras son las Crest Lines 24.511). No está en las fuentes de texto: se usa como
// dato de entrada (igual que data/terrain). Las REGLAS 24.512/24.513 aplicadas sobre él se derivan aquí del texto. Modelo de hex completo (nivel único por hex) para obstáculos/hindrances.
const _crest = {};
function crestRaster(n) {
  if (n in _crest) return _crest[n];
  const f = path.join(__dirname, '../../../data/crest/map' + String(n).padStart(2, '0') + '.json');
  if (!fs.existsSync(f)) return (_crest[n] = null);
  const c = JSON.parse(fs.readFileSync(f, 'utf8')), data = new Int8Array(c.w * c.h);
  c.rows.forEach((row, y) => { let x = 0; for (let i = 0; i < row.length; i += 2) { data.fill(row[i + 1], y * c.w + x, y * c.w + x + row[i]); x += row[i]; } });
  return (_crest[n] = { scale: c.scale, w: c.w, h: c.h, data });
}
const PX_W = 130.2; // paso horizontal de hex en px (geometría de data/maps)
/** Crest Lines a lo largo de la cuerda A->B: {def: id|null, maybe: id|null}. def = tramo >= 1/4 de hex; maybe = tramo corto (roce, tolerancia del raster) */
function crestBlock(mp, A, B, lA, lB, candLabels) {
  const cr = crestRaster(mp.n);
  const ha = mp.get(A), hb = mp.get(B), hi = Math.max(lA, lB);
  const cands = [A, B].concat(candLabels).filter((l, i, a) => a.indexOf(l) === i).map((l) => mp.get(l));
  const dist = Math.hypot(hb.x - ha.x, hb.y - ha.y) / PX_W, N = Math.max(8, Math.ceil(dist * 40));
  let run = 0, best = { def: null, maybe: null }, rule = null;
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = ha.x + (hb.x - ha.x) * t, y = ha.y + (hb.y - ha.y) * t; let nb = null, bd = Infinity;
    for (const c of cands) { const d = (c.x - x) * (c.x - x) + (c.y - y) * (c.y - y); if (d < bd) { bd = d; nb = c; } }
    let lv; if (cr) { const px = Math.min(cr.w - 1, Math.max(0, Math.floor(x / cr.scale))), py = Math.min(cr.h - 1, Math.max(0, Math.floor(y / cr.scale))); lv = cr.data[py * cr.w + px]; } else lv = (nb.terrain && nb.terrain.level) || 0;
    let r = null;
    if (nb.label === A || nb.label === B) r = null;                       // 24.512: sólo cuentan las Crest Lines "in an intervening hex"
    else if (lv > hi) r = '24.513-a';                                    // 24.513: bloquea entre dos hexes más bajos
    else if (lA !== lB && lv >= hi) r = lA < lB ? '24.512-a-WEAK' : '24.512-b-WEAK'; // 24.512: cresta de igual o mayor altura en un hex intermedio / sólo el primer hex de cada nivel superior
    if (r) { run++; rule = r; if (run >= 1 && !best.maybe) best.maybe = r; if (run >= 10 && !best.def) best.def = r; } else run = 0;
  }
  void rule; return best;
}
const LOS_CLS = (t) => (t.type === 'building' || t.type === 'woods') ? 'obstacle' : t.type === 'rough' ? 2 : t.type === 'field' ? 3 : 'clear';
/** cotas del resultado esperado: {lo,hi,blockedDef,blockedMaybe,loS,why} (mismo formato que LO.evalLOS) */
function evalLOSE(mp, A, B, smoke) {
  smoke = smoke || {}; const sm = (l) => smoke[l] || 0;
  const ca = mp.toCube(A), cb = mp.toCube(B);
  if (A === B) { const h = Math.max(1, sm(A)); return { sameHex: true, lo: h, hi: h, loS: h, blockedDef: false, blockedMaybe: false }; }
  const lvl = (lab) => (mp.get(lab).terrain.level || 0);
  const lA = lvl(A), lB = lvl(B), M = Math.max(lA, lB), Lw = lA <= lB ? A : B;
  const tr = LO.trace(ca.x, ca.z, cb.x, cb.z);
  const byCell = mp.byCell || (mp.byCell = (() => { const o = {}; for (const l of mp.labels) { const c = mp.toCube(l); o[c.x + ',' + c.z] = l; } return o; })());
  let lo = 1, hi = 1, blockedDef = false, blockedMaybe = false, why = null; let loS = Math.max(1, sm(A), sm(B));
  lo = Math.max(lo, sm(A), sm(B)); hi = Math.max(hi, sm(A), sm(B));
  const cand = [];
  for (const h of tr.hexes) {
    const lab = byCell[h.q + ',' + h.r]; if (!lab) continue; cand.push(lab); const t = mp.get(lab).terrain, s = sm(lab), hl = t.level || 0;
    if (s) { if (h.kind !== 'vtx') { lo = Math.max(lo, s); loS = Math.max(loS, s); } hi = Math.max(hi, s); } // 24.54-c: el Smoke no entiende de niveles
    if (h.kind === 'vtx') { if (LOS_CLS(t) === 'obstacle' && lA !== lB) blockedMaybe = true; continue; }
    const cls = LOS_CLS(t); if (cls === 'clear') continue;
    const optional = !!t.road || h.kind !== 'int';
    if (hl < M) { // terreno de nivel inferior al del extremo alto: no hindra (24.54-a) ni bloquea (24.52-a) salvo hex ciego (24.53)
      if (cls === 'obstacle' && lA !== lB && mp.distance(lab, Lw) === 1 && (mp.get(Lw).terrain.level || 0) <= hl) { if (!optional) { blockedDef = true; why = why || '24.53-a'; } else blockedMaybe = true; }
      continue; }
    if (cls === 'obstacle') { blockedMaybe = true; if (!optional) { blockedDef = true; why = why || '24.52-a'; } } // nivel >= el del extremo alto
    else { hi = Math.max(hi, cls); if (!optional) lo = Math.max(lo, cls); }
  }
  const cb2 = crestBlock(mp, A, B, lA, lB, cand);
  if (cb2.def) { blockedDef = true; why = why || cb2.def; } else if (cb2.maybe) { blockedMaybe = true; }
  if (blockedDef) blockedMaybe = true;
  const ed = mp.edges || {}; const LS = { bocage: 5, wall: 4, tankObstacle: 2 };  // hexsides con terreno: P1 (sólo cota superior)
  for (const key of Object.keys(ed)) { const v = LS[ed[key]]; if (!v) continue; const [a, b] = key.split('|'); if (a === A || a === B || b === A || b === B) continue; hi = Math.max(hi, v); }
  return { sameHex: false, lo, hi, loS, blockedDef, blockedMaybe, why, crestMaybe: cb2.maybe };
}
/** (dirigidos) inyecta datos de terreno de un mapa sintético */
function inject(n, d) { _data[n] = d; }
module.exports = { inject, crestRaster, crestBlock, TYPE, CRATER, ROAD, DIRN, INF, load, edgeKey, stats, needsColumn, expMove, evalLOSE, opp, SIDE_FEATURES };
