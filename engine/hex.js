'use strict';
// Geometría hexagonal FF:29 (rejilla pointy-top; ver NOTES.md).
// Convenciones:
//  - Direcciones EN LA IMAGEN (las mismas que usan roadSides / fullArtworkSides): E, SE, SW, W, NW, NE.
//    Índice 0..5 en sentido horario (y hacia abajo). Un "facing" de gun/vehículo/bunker (3.4, 43.13) es uno de
//    estos 6 índices: la dirección del hexside al que apunta el borde "frontal" del contador.
//  - Coordenadas axiales (q,r) con x = W*(q + r/2), y = DY*r (r crece hacia abajo). Cubo: {x:q, y:-q-r, z:r}.
//  - Las etiquetas (A1..R25) y la numeración (descendente hacia la derecha en la imagen; en los mapas girados
//    2,8,12,13 la numeración es la inversa) NO se usan para la geometría: q,r se derivan de los píxeles
//    de data/maps/mapNN.json, de modo que las direcciones siempre son "de imagen".
//  - Clave de arista (hexside compartido): "A3|A4" = etiquetas ordenadas por comparación de cadena
//    (misma convención que data/terrain/mapNN.json -> edges).
const fs = require('fs');
const path = require('path');

const SQ3 = Math.sqrt(3);
const W = 130.2;   // paso horizontal en px
const DY = 112.8;  // paso vertical en px
const DIRS = [
  { name: 'E',  dq: 1,  dr: 0  },
  { name: 'SE', dq: 0,  dr: 1  },
  { name: 'SW', dq: -1, dr: 1  },
  { name: 'W',  dq: -1, dr: 0  },
  { name: 'NW', dq: 0,  dr: -1 },
  { name: 'NE', dq: 1,  dr: -1 },
];
const DIR_INDEX = Object.fromEntries(DIRS.map((d, i) => [d.name, i]));
const opposite = (d) => (d + 3) % 6;
const rotate = (d, n) => (((d + n) % 6) + 6) % 6;
const dirIndex = (nameOrIdx) => (typeof nameOrIdx === 'number' ? nameOrIdx : DIR_INDEX[nameOrIdx]);

// ---------- cubos ----------
const cube = (q, r) => ({ x: q, y: -q - r, z: r });
const axial = (c) => ({ q: c.x, r: c.z });
const cubeEq = (a, b) => a.x === b.x && a.y === b.y && a.z === b.z;
const cubeAdd = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const cubeNeighbor = (c, dir) => { const d = DIRS[dirIndex(dir)]; return cube(c.x + d.dq, c.z + d.dr); };
const cubeDistance = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.z - b.z));
function cubeRound(f) {
  let x = Math.round(f.x), y = Math.round(f.y), z = Math.round(f.z);
  const dx = Math.abs(x - f.x), dy = Math.abs(y - f.y), dz = Math.abs(z - f.z);
  if (dx > dy && dx > dz) x = -y - z; else if (dy > dz) y = -x - z; else z = -x - y;
  return { x, y, z };
}
const cubeLerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });

/** Hexes de una línea (a..b inclusive) por interpolación de cubos con nudge anti-empates. NO es la LOS (ver los.js). */
function line(a, b) {
  const n = cubeDistance(a, b);
  const na = { x: a.x + 1e-6, y: a.y + 2e-6, z: a.z - 3e-6 }, nb = { x: b.x + 1e-6, y: b.y + 2e-6, z: b.z - 3e-6 };
  const out = [];
  for (let i = 0; i <= n; i++) out.push(cubeRound(cubeLerp(na, nb, n === 0 ? 0 : i / n)));
  return out;
}
/** Anillo de radio r (r=0 -> [c]). Empieza en c + r*E y recorre en sentido horario en pantalla. */
function ring(c, r) {
  if (r === 0) return [c];
  const out = [];
  let h = c;
  for (let i = 0; i < r; i++) h = cubeNeighbor(h, 'E');
  for (const d of ['SW', 'W', 'NW', 'NE', 'E', 'SE']) for (let i = 0; i < r; i++) { out.push(h); h = cubeNeighbor(h, d); }
  return out;
}
/** Todos los hexes a distancia <= r (centro primero, luego anillos). */
function spiral(c, r) { const out = []; for (let i = 0; i <= r; i++) out.push(...ring(c, i)); return out; }

// ---------- geometría cartesiana (hexágono de circunradio 1, y hacia abajo) ----------
const hexCenter = (c) => ({ x: SQ3 * (c.x + c.z / 2), y: 1.5 * c.z });
/** Ángulo (grados 0..360, horario en pantalla, E=0) del vector centro->centro. */
function angleDeg(a, b) {
  const pa = hexCenter(a), pb = hexCenter(b);
  let t = Math.atan2(pb.y - pa.y, pb.x - pa.x) * 180 / Math.PI;
  if (t < 0) t += 360;
  return t;
}
/** Diferencia angular absoluta (0..180) entre el facing (hexside) y la dirección from->to. */
function angleFromFacing(facing, from, to) {
  const d = Math.abs(((angleDeg(from, to) - dirIndex(facing) * 60 + 540) % 360) - 180);
  return d;
}
/**
 * Arco de fuego (3.4, diagrama): frontal = 120º (el hexside de frente y los dos adyacentes, bordes inclusive:
 * los hexes alineados exactamente a ±60º del facing son FRONT); el resto (240º) es flank. null si from==to.
 */
function arcZone(facing, from, to) {
  if (cubeEq(from, to)) return null;
  return angleFromFacing(facing, from, to) <= 60 + 1e-6 ? 'front' : 'flank';
}
/** Facings (0..5) que dejan `to` en el arco frontal de un unit situado en `from`, ordenados por nº de pivotes. */
function facingsCovering(from, to) {
  const out = [];
  for (let f = 0; f < 6; f++) if (arcZone(f, from, to) === 'front') out.push(f);
  return out;
}
const pivotSteps = (f1, f2) => { const d = Math.abs(f1 - f2) % 6; return Math.min(d, 6 - d); };

// ---------- rango (34.12, 34.13) ----------
/** Rango = nº de hexes contando el objetivo y excluyendo el hex del tirador. */
const range = cubeDistance;
/** 'normal' (<=printed), 'long' (<=2x, -1D), 'extreme' (<=3x, -2D) o 'out' (>3x: no se puede intentar). */
function rangeBand(rng, printed) {
  if (rng <= printed) return 'normal';
  if (rng <= 2 * printed) return 'long';
  if (rng <= 3 * printed) return 'extreme';
  return 'out';
}

// ---------- claves de arista ----------
const edgeKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);

// ---------- mapa ----------
const DATA = path.join(__dirname, '..', 'data');
const pad2 = (n) => String(n).padStart(2, '0');

class HexMap {
  constructor(n, geom, terr, dataDir) {
    this.n = n; this.dataDir = dataDir;
    this.hexes = Object.create(null);   // label -> hex
    this.byCube = new Map();            // "x,z" -> label
    this.edges = (terr && terr.edges) || {};
    this.fullArtworkSides = (terr && terr.fullArtworkSides) || {};
    this.hasTerrain = !!terr;
    const labels = Object.keys(geom.hexes);
    const first = geom.hexes[labels[0]];
    this.maxLatticeError = 0;
    for (const label of labels) {
      const p = geom.hexes[label];
      const r = Math.round((p.y - first.y) / DY);
      const qf = (p.x - first.x) / W - r / 2;
      const q = Math.round(qf);
      this.maxLatticeError = Math.max(this.maxLatticeError, Math.abs(qf - q) * W);
      const m = /^([A-Z])(\d+)$/.exec(label);
      const t = terr && terr.hexes[label];
      const hex = {
        label, row: m ? m[1] : null, num: m ? +m[2] : null, q, r, cube: cube(q, r), x: p.x, y: p.y,
        terrain: t ? {
          // Terrain Chart: Crater es un TIPO por encima de Woods/Rough/Field/Open (24.1): un hex con cráteres no es bosque/monte bajo/campo (en los datos actuales no se da el caso)
          type: (t.craters && ['woods', 'rough', 'field'].includes(t.type)) ? 'open' : t.type, level: t.level, road: !!t.road, roadSides: t.roadSides || [], craters: !!t.craters,
          centerOnArtwork: !!t.centerOnArtwork, objective: !!t.objective,
          fullArtworkSides: this.fullArtworkSides[label] || [],
        } : null,
      };
      if (this.byCube.has(q + ',' + r)) throw new Error(`map ${n}: ${label} duplica la posición de ${this.byCube.get(q + ',' + r)}`);
      this.hexes[label] = hex;
      this.byCube.set(q + ',' + r, label);
    }
    this.labels = labels;
  }
  has(label) { return label in this.hexes; }
  get(label) { const h = this.hexes[label]; if (!h) throw new Error(`map ${this.n}: hex desconocido ${label}`); return h; }
  /** etiqueta -> cubo */
  toCube(label) { return this.get(label).cube; }
  /** cubo -> etiqueta (null si cae fuera del mapa) */
  toLabel(c) { return this.byCube.get(c.x + ',' + c.z) || null; }
  distance(a, b) { return cubeDistance(this.toCube(a), this.toCube(b)); }
  /** Rango (34.12) entre dos etiquetas */
  range(a, b) { return this.distance(a, b); }
  /** Vecino en dirección dir (nombre o índice) -> etiqueta o null */
  neighbor(label, dir) { return this.toLabel(cubeNeighbor(this.toCube(label), dir)); }
  /**
   * Los 6 vecinos: [{dir, name, label|null, cube, edge: clave de arista compartida|null, edgeType: 'bocage'|...|null}]
   * (label null = fuera del mapa; en ese caso no hay clave de arista).
   */
  neighbors(label, { onMapOnly = false } = {}) {
    const c = this.toCube(label);
    const out = DIRS.map((d, i) => {
      const nc = cubeNeighbor(c, i);
      const nl = this.toLabel(nc);
      const edge = nl ? edgeKey(label, nl) : null;
      return { dir: i, name: d.name, label: nl, cube: nc, edge, edgeType: edge ? (this.edges[edge] || null) : null };
    });
    return onMapOnly ? out.filter((x) => x.label) : out;
  }
  /** Dirección (índice) de a hacia b si son adyacentes, si no -1. */
  dirBetween(a, b) {
    const ca = this.toCube(a), cb = this.toCube(b);
    for (let i = 0; i < 6; i++) if (cubeEq(cubeNeighbor(ca, i), cb)) return i;
    return -1;
  }
  /** Arista compartida por dos hexes adyacentes: {key, type, dirFromA, dirFromB} o null. */
  sharedEdge(a, b) {
    const d = this.dirBetween(a, b);
    if (d < 0) return null;
    const key = edgeKey(a, b);
    return { key, type: this.edges[key] || null, dirFromA: d, dirFromB: opposite(d) };
  }
  edgeType(a, b) { const e = this.sharedEdge(a, b); return e ? e.type : null; }
  /** Hexes (etiquetas, en el mapa) a distancia exactamente r. */
  ring(label, r) { return ring(this.toCube(label), r).map((c) => this.toLabel(c)).filter(Boolean); }
  /** Hexes en el mapa a distancia <= r (incluye el centro). */
  within(label, r) { return spiral(this.toCube(label), r).map((c) => this.toLabel(c)).filter(Boolean); }
  /** Hexes de la línea de cubos entre dos etiquetas (aprox. discreta; NO usar para LOS). */
  line(a, b) { return line(this.toCube(a), this.toCube(b)).map((c) => this.toLabel(c)); }
  arcZone(facing, from, to) { return arcZone(facing, this.toCube(from), this.toCube(to)); }
}

/** Carga data/maps/mapNN.json (+ data/terrain/mapNN.json si existe; {terrain:false} para omitirlo). */
function loadMap(n, opts = {}) {
  const dir = opts.dataDir || DATA;
  const geom = JSON.parse(fs.readFileSync(path.join(dir, 'maps', `map${pad2(n)}.json`), 'utf8'));
  let terr = null;
  if (opts.terrain !== false) {
    const f = path.join(dir, 'terrain', `map${pad2(n)}.json`);
    if (fs.existsSync(f)) terr = JSON.parse(fs.readFileSync(f, 'utf8'));
  }
  const map = new HexMap(n, geom, terr, dir);
  // data/crest/mapNN.json: raster de niveles extraído del arte (tools/crest.py); sus fronteras son las Crest Lines (24.511)
  const cf = path.join(dir, 'crest', `map${pad2(n)}.json`);
  if (opts.terrain !== false && fs.existsSync(cf)) {
    const c = JSON.parse(fs.readFileSync(cf, 'utf8')), data = new Int8Array(c.w * c.h);
    c.rows.forEach((row, y) => { let x = 0; for (let i = 0; i < row.length; i += 2) { data.fill(row[i + 1], y * c.w + x, y * c.w + x + row[i]); x += row[i]; } });
    map.crest = { scale: c.scale, w: c.w, h: c.h, data };
  }
  return map;
}
/** Construye un mapa sintético (tests): hexes = {label:{q,r, ...terrain}}; edges = {"A1|A2":"bocage"}. */
function fromAxial(spec) {
  const geom = { hexes: {} }, terr = { hexes: {}, edges: spec.edges || {}, fullArtworkSides: spec.fullArtworkSides || {} };
  for (const [label, h] of Object.entries(spec.hexes)) {
    geom.hexes[label] = { x: W * (h.q + h.r / 2), y: DY * h.r };
    terr.hexes[label] = Object.assign({ type: 'open', level: 0, road: false, roadSides: [], craters: false,
      centerOnArtwork: false, objective: false }, h.t || {});
  }
  return new HexMap(spec.n || -1, geom, terr, null);
}

module.exports = {
  SQ3, W, DY, DIRS, DIR_INDEX, opposite, rotate, dirIndex,
  cube, axial, cubeEq, cubeAdd, cubeNeighbor, cubeDistance, cubeRound, cubeLerp, line, ring, spiral,
  hexCenter, angleDeg, angleFromFacing, arcZone, facingsCovering, pivotSteps, range, rangeBand,
  edgeKey, HexMap, loadMap, fromAxial,
};
