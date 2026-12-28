'use strict';
// Zonas de despliegue / entrada (scenario.forces[].setup.zone). Resuelve a un predicado sobre etiquetas de hex.
// Muchas zonas del PDF son texto ("green map edge hexes labeled US Entry A", "west of the minefield"): los mapas NO llevan
// datos de áreas de entrada ni del campo minado, así que se aproximan (approx=true) y se anotan en RULES_DOUBTS.md.
// Orientación de bordes: la de la IMAGEN del mapa (N arriba, W izquierda), ver NOTES.md.
const H = require('./hex');
const X = require('./extra');

const _geo = new Map();
const COMPASS_RIGHT = new Set([0, 1, 3, 4, 5, 6, 7, 9, 11]);
/** Datos geométricos cacheados por mapa: bordes N/S/E/W, distancia al borde. */
function geo(map) {
  if (_geo.has(map.n)) return _geo.get(map.n);
  const ys = map.labels.map((l) => map.get(l).y);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const rowX = {};
  for (const l of map.labels) { const h = map.get(l); const k = Math.round(h.y); (rowX[k] = rowX[k] || []).push(h.x); }
  const ext = {}; for (const k of Object.keys(rowX)) ext[k] = [Math.min(...rowX[k]), Math.max(...rowX[k])];
  const edge = { N: new Set(), S: new Set(), E: new Set(), W: new Set(), any: new Set() };
  for (const l of map.labels) {
    const h = map.get(l), k = Math.round(h.y);
    if (h.y === minY) edge.N.add(l);
    if (h.y === maxY) edge.S.add(l);
    if (h.x === ext[k][0]) edge.W.add(l);
    if (h.x === ext[k][1]) edge.E.add(l);
    if (map.neighbors(l).some((n) => !n.label)) edge.any.add(l);
  }
  // Brújula impresa: en los mapas 0,1,3,4,5,6,7,9,11 el N apunta a la DERECHA de la imagen (E->abajo, S->izq., W->arriba).
  if (COMPASS_RIGHT.has(map.n)) { const im = { ...edge }; edge.N = im.E; edge.E = im.S; edge.S = im.W; edge.W = im.N; }
  // distancia (en hexes) hasta el borde: BFS desde los hexes de borde
  const dist = {}; let front = [...edge.any]; for (const l of front) dist[l] = 0;
  while (front.length) { const nx = []; for (const l of front) for (const n of map.neighbors(l, { onMapOnly: true })) if (dist[n.label] === undefined) { dist[n.label] = dist[l] + 1; nx.push(n.label); } front = nx; }
  const g = { edge, dist, minX: Math.min(...map.labels.map((l) => map.get(l).x)), maxX: Math.max(...map.labels.map((l) => map.get(l).x)) };
  _geo.set(map.n, g); return g;
}
const isEdge = (map, l) => geo(map).edge.any.has(l);
const edgeDist = (map, l) => geo(map).dist[l];
const edgeSet = (map, side) => geo(map).edge[side];

/** Hexes al N del arroyo (escenario 9): flood-fill desde el borde N sin cruzar aristas stream. */
function northOfStream(map) {
  // Mapa 9: el compás de la imagen apunta el Norte hacia la DERECHA y el arroyo cruza la hoja de arriba abajo; el lado norte es el de A1.
  const seed = map.n === 9 ? ['A1'] : [...geo(map).edge.N]; const seen = new Set(seed); const st = [...seen];
  while (st.length) { const l = st.pop(); for (const n of map.neighbors(l, { onMapOnly: true })) { if (seen.has(n.label) || n.edgeType === 'stream') continue; seen.add(n.label); st.push(n.label); } }
  return seen;
}
/** Hexes de borde "de esquina": los hexes de borde que comparten fila extrema/columna extrema con el hex de esquina dado (13.B) */
function cornerEdges(map, corner) {
  const g = geo(map), out = new Set();
  const sides = ['N', 'S', 'E', 'W'].filter((s) => g.edge[s].has(corner));
  for (const s of sides) for (const l of g.edge[s]) out.add(l);
  return out;
}
function cornerArea(map, corner, radius) { return new Set(edgeHexes(map).filter((l) => map.distance(l, corner) <= radius)); }
const edgeHexes = (map) => [...geo(map).edge.any];

/**
 * Resuelve la zona de una fuerza -> {all:Set<label>, approx:bool, note}
 * scn: escenario JSON; force: forces[i]; opts.axis (escenario 13): esquina de entrada US.
 */
function resolveZone(map, scn, force, opts = {}) {
  const z = force.setup && force.setup.zone, text = (force.setup && force.setup.text) || '';
  const L = map.labels, g = geo(map);
  const S = (pred) => new Set(L.filter(pred));
  const objectives = L.filter((l) => map.get(l).terrain && map.get(l).terrain.objective);
  const out = (set, approx, note) => ({ all: set, approx: !!approx, note: note || '' });
  const edgesUnion = (names) => { const s = new Set(); for (const n of names) for (const l of g.edge[n]) s.add(l); return s; };
  if (z) {
    switch (z.type) {
      case 'hexList': return out(new Set(z.hexes.filter((l) => map.has(l))));
      case 'mapEdge': return out(new Set(g.edge[z.edge]));
      case 'withinOf': {
        const of = Array.isArray(z.of) ? z.of : objectives;
        const s = S((l) => of.some((o) => map.has(o) && map.distance(l, o) <= z.dist) && !(z.excludeMapEdge && g.edge.any.has(l)));
        return out(s);
      }
      case 'roadHexes': {
        if (z.hexes) return out(new Set(z.hexes.filter((l) => map.has(l))));
        return out(S((l) => map.get(l).terrain && map.get(l).terrain.road && g.edge[z.edge || 'W'].has(l)), false);
      }
      case 'notMapEdge': return out(S((l) => !g.edge.any.has(l)));
      case 'threeGroups': case 'threeGroupsMapEdges': { // >=1 unidad por borde: lo impone rules.deployZone con r.groups
        const names = z.type === 'threeGroups' ? z.groups.map((x) => x.edge) : z.edges;
        const r = out(edgesUnion(names)); r.groups = {}; for (const n of names) r.groups[n] = new Set(g.edge[n]); return r;
      }
      default: break;
    }
  }
  const t = (z && z.text) || text;
  const notEdge = (set) => new Set([...set].filter((l) => !g.edge.any.has(l)));
  // ---- áreas de entrada marcadas en el mapa (bandas del borde; data/extra.json)
  const EA = X.entryAreas(map.n);
  if (EA && !/designated/i.test(t)) {
    let names = null; let mm;
    if (/gray map edge/i.test(t)) names = ['German'];
    else if ((mm = /(?:US Entry|Entry Area) ([AB])\b/i.exec(t))) names = [mm[1].toUpperCase()];
    else if (/any green map edge hexes/i.test(t) && !/labeled/i.test(t)) names = ['A', 'B'];
    else if (map.n === 11) names = ['A/747', '175th Infantry', 'C/747', '115th Infantry', 'Lt. Shaw'].filter((nm) => t.includes(nm));
    if (names && names.length && names.every((nm) => EA[nm])) { const s = new Set(); for (const nm of names) for (const l of EA[nm]) if (map.has(l)) s.add(l); return out(s, false, 'banda de entrada de la imagen del mapa'); }
  }
  // ---- escenario 8: campo de minas anti-vehículo (línea roja discontinua)
  if (scn.id === 8 && /anti-vehicular minefield/i.test(t)) {
    const side = /west of/i.test(t) ? X.s8.west : X.s8.east;
    return out(notEdge(side), false, 'campo minado detectado en la imagen del mapa 8');
  }
  // ---- escenario 12: "on or north/south of the Aldenhoven-Jülich road, not along a map edge"
  if (scn.id === 12 && /Aldenhoven/i.test(t)) {
    const north = /north of/i.test(t); const side = north ? X.aj12.north : X.aj12.south;
    const s = new Set([...side, ...X.aj12.path]); return out(notEdge(s), true, 'carretera A-J: camino de carretera gris más corto; norte/sur por geometría de imagen');
  }
  // ---- escenario 11: interior de la Trinchera de Comunicación o a <=2 hexes de I1/O2
  if (scn.id === 11 && /Communication Trench/i.test(t)) {
    const s = X.trenchInterior(map); for (const o of ['I1', 'O2']) if (map.has(o)) for (const l of map.within(o, 2)) s.add(l);
    return out(s, false, 'interior del bucle de la trinchera (hexes no alcanzables desde el borde) + 2 hexes de I1/O2');
  }
  // ---- escenario 7: hexes de edificio o de trinchera (hexsides con arte marrón) "east of the F7-H3 antitank ditch"
  if (scn.id === 7 && /communication trench/i.test(t)) {
    // mapa 7: N a la derecha de la imagen => E = filas crecientes; el foso corre por el borde F|G (F3..F7) hasta H3: "al este" = filas >= G
    const s = new Set(L.filter((l) => ['building', 'commTrench'].includes(map.get(l).terrain.type) && l.charCodeAt(0) >= 71 && l !== 'G8')); // G8: trazo suelto más allá del extremo F7 del foso, no está "al este" de él
    return out(s, false, 'edificios + hexes commTrench (tools/trench7.py) al este del foso F7-H3 (filas >= G, sin G8)');
  }
  // ---- escenario 1: dinámica (positive cover o sin LOS de unidad US): la filtra rules.deployZone
  if (scn.id === 1 && /positive cover/i.test(t)) { const r = out(new Set(L), false, 'dinámica: cover>0 o fuera de LOS de unidades US'); r.dyn = 's1'; return r; }
  // ---- escenario 13: los refuerzos entran por el área de entrada de su bando (13.B, 13.C)
  if (scn.id === 13 && opts.reinforce) {
    const ax = opts.axis || 'A1'; const opp = { A1: 'R24', R24: 'A1', R1: 'A25', A25: 'R1' };
    return out(cornerEdges(map, force.side === 'US' ? ax : opp[ax] || 'R24'), false, 'área de entrada del eje de ' + (force.side === 'US' ? 'avance' : 'defensa'));
  }
  if (/set (this|these) aside|set aside/i.test(t) || /does not set up on map/i.test(t)) return { all: new Set(), aside: true, approx: false, note: 'set aside' };
  if (scn.id === 13) {
    const axis = opts.axis || 'A1';
    if (/US entry area/i.test(t) || /designated US Entry/i.test(t)) return out(cornerEdges(map, axis), true, 'eje de avance por defecto ' + axis);
    if (/not within two hexes of a map edge/i.test(t)) return out(S((l) => g.dist[l] >= 3)); // 13: "within two hexes" es inclusivo (como "within 6 hexes" de 13.B): a distancia <= 2 de un hex de borde queda excluido
  }
  if (/not along a map edge/i.test(t)) {
    if (/on or north of/i.test(t)) return out(S((l) => !g.edge.any.has(l) && map.get(l).row <= 'M'), true, 'carretera Aldenhoven-Jülich aproximada por fila M');
    if (/on or south of/i.test(t)) return out(S((l) => !g.edge.any.has(l) && map.get(l).row >= 'M'), true, 'carretera Aldenhoven-Jülich aproximada por fila M');
    return out(S((l) => !g.edge.any.has(l)));
  }
  if (/not within two hexes of a map edge/i.test(t)) return out(S((l) => g.dist[l] >= 3));
  let m;
  if ((m = /lettered ([A-Z]) through ([A-Z])/i.exec(t))) return out(S((l) => map.get(l).row >= m[1] && map.get(l).row <= m[2]));
  if ((m = /except hex row (\d+)/i.exec(t))) return out(S((l) => map.get(l).num !== +m[1]), true, '"hex row" interpretado como número de columna');
  if (/road hex along the west map edge/i.test(t)) return out(S((l) => g.edge.W.has(l) && map.get(l).terrain && map.get(l).terrain.road), true);
  if (/west of the anti-vehicular minefield/i.test(t)) return out(S((l) => !g.edge.any.has(l) && map.get(l).x > g.minX + (g.maxX - g.minX) * 0.5), true, 'campo minado AV sin datos: mitad "oeste" aproximada');
  if (/east of the anti-vehicular minefield/i.test(t)) return out(S((l) => !g.edge.any.has(l) && map.get(l).x <= g.minX + (g.maxX - g.minX) * 0.5), true, 'campo minado AV sin datos');
  if (/along the west map edge|west map edge/i.test(t)) return out(new Set(g.edge.W));
  if (/Entry Area|green map edge|gray map edge|map-edge entry|map edge hexes|marked map-edge/i.test(t)) return out(new Set(g.edge.any), true, 'áreas de entrada marcadas en el mapa no codificadas: cualquier hex de borde');
  if (/Communication Trench|within two hexes of objective/i.test(t)) return out(S((l) => (map.get(l).terrain && map.get(l).terrain.type === 'commTrench') || objectives.some((o) => map.distance(l, o) <= 2)), true, 'zona de trinchera aproximada');
  return out(new Set(L), true, 'zona en texto no codificada: cualquier hex');
}
module.exports = { geo, isEdge, edgeDist, edgeSet, edgeHexes, northOfStream, cornerEdges, cornerArea, resolveZone };
