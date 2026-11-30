'use strict';
const a = require('assert');
const H = require('../engine/hex');

// --- constantes / direcciones
a.deepEqual(H.DIRS.map((d) => d.name), ['E', 'SE', 'SW', 'W', 'NW', 'NE']);
for (let d = 0; d < 6; d++) { a.equal(H.opposite(H.opposite(d)), d); a.equal(H.rotate(d, 6), d); }
a.equal(H.rotate(0, -1), 5);
a.equal(H.dirIndex('SW'), 2);

// --- cubos
const o = H.cube(0, 0);
a.equal(o.x + o.y + o.z, 0);
for (let d = 0; d < 6; d++) {
  const nb = H.cubeNeighbor(o, d);
  a.equal(H.cubeDistance(o, nb), 1);
  a.equal(nb.x + nb.y + nb.z, 0);
  a.ok(H.cubeEq(H.cubeNeighbor(nb, H.opposite(d)), o));
}
// ángulos: vecinos a k*60º, centro a centro
for (let d = 0; d < 6; d++) a.ok(Math.abs(H.angleDeg(o, H.cubeNeighbor(o, d)) - d * 60) < 1e-9, 'ángulo dir ' + d);
a.equal(H.cubeDistance(H.cube(0, 0), H.cube(3, -1)), 3);
a.equal(H.cubeDistance(H.cube(-2, 3), H.cube(2, -1)), 4);

// --- anillos y spiral
for (let r = 0; r <= 6; r++) {
  const rg = H.ring(o, r);
  a.equal(rg.length, r === 0 ? 1 : 6 * r);
  for (const c of rg) a.equal(H.cubeDistance(o, c), r);
  a.equal(new Set(rg.map((c) => c.x + ',' + c.z)).size, rg.length);
}
a.equal(H.spiral(o, 3).length, 37);
// el anillo es contiguo (cada hex vecino del siguiente, cerrado)
const r4 = H.ring(H.cube(5, -2), 4);
for (let i = 0; i < r4.length; i++) a.equal(H.cubeDistance(r4[i], r4[(i + 1) % r4.length]), 1);

// --- line: longitud n+1, extremos, pasos contiguos, reversible en longitud
const l1 = H.line(H.cube(0, 0), H.cube(5, -3));
a.equal(l1.length, 6);
a.ok(H.cubeEq(l1[0], H.cube(0, 0)) && H.cubeEq(l1[5], H.cube(5, -3)));
for (let i = 1; i < l1.length; i++) a.equal(H.cubeDistance(l1[i - 1], l1[i]), 1);
a.equal(H.line(o, o).length, 1);

// --- arcos de fuego (3.4): frontal 120º inclusive; resto flank
{
  const f = 0; // E
  const E = H.cubeNeighbor(o, 'E'), NE = H.cubeNeighbor(o, 'NE'), SE = H.cubeNeighbor(o, 'SE');
  const W = H.cubeNeighbor(o, 'W'), NW = H.cubeNeighbor(o, 'NW'), SW = H.cubeNeighbor(o, 'SW');
  a.equal(H.arcZone(f, o, E), 'front'); a.equal(H.arcZone(f, o, NE), 'front'); a.equal(H.arcZone(f, o, SE), 'front');
  a.equal(H.arcZone(f, o, W), 'flank'); a.equal(H.arcZone(f, o, NW), 'flank'); a.equal(H.arcZone(f, o, SW), 'flank');
  // a lo largo del borde (60º) sigue siendo frontal a cualquier distancia
  let c = o; for (let i = 0; i < 4; i++) { c = H.cubeNeighbor(c, 'NE'); a.equal(H.arcZone(f, o, c), 'front'); }
  // 2 hexes "hacia el norte" (90º) -> flank
  a.equal(H.arcZone(f, o, H.cube(1, -2)), 'flank');
  // 30º -> front
  a.equal(H.arcZone(f, o, H.cube(2, -1)), 'front');
  a.equal(H.arcZone(f, o, o), null);
  // 3 hexes frontales exactamente por cada facing: contar en anillo 1 y 2
  for (let ff = 0; ff < 6; ff++) {
    const n1 = H.ring(o, 1).filter((x) => H.arcZone(ff, o, x) === 'front').length; a.equal(n1, 3);
    const n2 = H.ring(o, 2).filter((x) => H.arcZone(ff, o, x) === 'front').length; a.equal(n2, 5); // anillo 2: 2 esquinas a ±60º + 3 hexes entre ellas
  }
  a.ok(H.facingsCovering(o, NE).includes(5) && H.facingsCovering(o, NE).length === 3);
  a.equal(H.pivotSteps(0, 5), 1); a.equal(H.pivotSteps(0, 3), 3); a.equal(H.pivotSteps(1, 5), 2);
}

// --- rango (34.12, 34.13)
a.equal(H.rangeBand(3, 3), 'normal'); a.equal(H.rangeBand(4, 3), 'long'); a.equal(H.rangeBand(6, 3), 'long');
a.equal(H.rangeBand(7, 3), 'extreme'); a.equal(H.rangeBand(9, 3), 'extreme'); a.equal(H.rangeBand(10, 3), 'out');
a.equal(H.range(H.cube(0, 0), H.cube(0, 4)), 4);

// --- claves de arista (orden de cadena como en data/terrain)
a.equal(H.edgeKey('A3', 'A4'), 'A3|A4'); a.equal(H.edgeKey('A4', 'A3'), 'A3|A4');
a.equal(H.edgeKey('H9', 'H10'), 'H10|H9');

// --- mapas reales
for (let n = 0; n <= 13; n++) {
  const m = H.loadMap(n);
  a.ok(m.maxLatticeError < 20, `map ${n}: píxeles no encajan en la rejilla (${m.maxLatticeError})`);
  a.ok(m.hasTerrain, `map ${n}: sin terreno`);
  // todos los hexes tienen terreno
  for (const l of m.labels) a.ok(m.hexes[l].terrain, `map ${n}: ${l} sin terreno`);
  // etiqueta <-> cubo biyectivo
  for (const l of m.labels) a.equal(m.toLabel(m.toCube(l)), l);
  // cada letra = una única fila r (las filas no se cruzan)
  const rowR = {}; for (const l of m.labels) { const h = m.hexes[l]; (rowR[h.row] = rowR[h.row] || new Set()).add(h.r); }
  for (const [k, v] of Object.entries(rowR)) a.equal(v.size, 1, `map ${n}: fila ${k} partida`);
  // las claves de arista del terreno son pares adyacentes
  for (const k of Object.keys(m.edges)) { const [x, y] = k.split('|'); a.ok(m.has(x) && m.has(y), `map ${n}: arista ${k}`); a.ok(m.dirBetween(x, y) >= 0, `map ${n}: arista no adyacente ${k}`); a.equal(H.edgeKey(x, y), k); }
  // vecinos: 6 entradas, simetría, ≤6 en el mapa
  for (const l of m.labels) {
    const nb = m.neighbors(l);
    a.equal(nb.length, 6);
    for (const e of nb) if (e.label) {
      a.equal(m.neighbor(e.label, H.opposite(e.dir)), l);
      a.equal(m.distance(l, e.label), 1);
      a.equal(e.edge, H.edgeKey(l, e.label));
    } else a.equal(e.edge, null);
  }
}
// numeración: en mapas no girados el número DISMINUYE al avanzar hacia la derecha (x crece); en los girados (2,8,12,13) aumenta
for (const n of [0, 1, 3, 4, 5, 6, 7, 9, 10]) {
  const m = H.loadMap(n);
  const w = m.neighbor('B3', 'E') || m.neighbor('C3', 'E');
  if (w) a.ok(m.hexes[w].num < 3, `map ${n}: el vecino E debe tener número menor`);
}
// Ejemplo concreto mapa 0: A1 es la esquina NE; A2 está al W de A1
{
  const m = H.loadMap(0);
  a.equal(m.neighbor('A1', 'W'), 'A2');
  a.equal(m.neighbor('A2', 'E'), 'A1');
  a.equal(m.distance('A1', 'A12'), 11);
  a.equal(m.range('A1', 'A1'), 0);
  // A1 es esquina: vecinos en mapa < 6; ring/within recortan al mapa
  a.ok(m.neighbors('A1', { onMapOnly: true }).length < 6);
  a.ok(m.within('A1', 1).length < 7);
  a.ok(m.ring('F5', 2).length === 12);
  a.equal(m.line('F5', 'F8')[0], 'F5');
  // sharedEdge
  const e = m.sharedEdge('B1', 'B2');
  a.equal(e.key, 'B1|B2'); a.equal(e.type, 'bocage');
  a.equal(m.edgeType('B1', 'C2'), 'bocage');
  a.equal(m.sharedEdge('A1', 'A5'), null);
}
console.log('hex ok');
