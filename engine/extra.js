'use strict';
// Datos extraídos de las imágenes de los mapas (data/extra.json, generado a partir de FF-29_Map-NN.jpg; ver RULES_DOUBTS.md):
//  - entry: áreas de entrada marcadas en el borde (bandas verdes/grises) para mapas 3, 4, 5, 11, 12
//  - s8: campo de minas anti-vehículo (hexes dentro de la línea roja discontinua) y hexes al oeste/este
//  - s9B: hexsides con marcador "B" (Bridgehead)
//  - s12: lados de carretera "mejorada" (gris), camino Aldenhoven-Jülich (ajPath) y hexes al norte/sur de él
const X = require('../data/extra.json');
const H = require('./hex');

const entryAreas = (n) => { const e = X.entry[String(n)]; if (!e) return null; const o = {}; for (const [k, v] of Object.entries(e)) o[k] = new Set(v); return o; };
const s8 = { minefield: new Set(X.s8.minefield), west: new Set(X.s8.west), east: new Set(X.s8.east) };
const bHexsides9 = new Set(X.s9B);
const imp12 = X.s12.improved; // hex -> [lados 'E','SE',...]
/** ¿el hex tiene carretera mejorada (gris) en algún lado? */
const improvedHex12 = (label) => !!imp12[label];
/** ¿el cruce entre a y b (adyacentes) discurre por carretera mejorada? (se mira el lado desde ambos hexes) */
function improvedCrossing12(map, a, b) {
  const d = map.dirBetween(a, b); if (d < 0) return false;
  const nA = H.DIRS[d].name, nB = H.DIRS[H.opposite(d)].name;
  return !!((imp12[a] && imp12[a].includes(nA)) || (imp12[b] && imp12[b].includes(nB)));
}
const aj12 = { path: new Set(X.s12.ajPath), north: new Set(X.s12.north), south: new Set(X.s12.south) };

/** Hexes interiores del bucle de la Trinchera de Comunicación (mapa 11): no alcanzables desde el borde sin cruzar hexes commTrench */
function trenchInterior(map) {
  const ct = new Set(map.labels.filter((l) => map.get(l).terrain && map.get(l).terrain.type === 'commTrench'));
  const seen = new Set(); const st = [];
  for (const l of map.labels) if (!ct.has(l) && map.neighbors(l).some((n) => !n.label)) { seen.add(l); st.push(l); }
  while (st.length) { const l = st.pop(); for (const n of map.neighbors(l, { onMapOnly: true })) { if (seen.has(n.label) || ct.has(n.label)) continue; seen.add(n.label); st.push(n.label); } }
  const out = new Set(ct); for (const l of map.labels) if (!seen.has(l)) out.add(l);
  return out;
}
module.exports = { X, entryAreas, s8, bHexsides9, imp12, improvedHex12, improvedCrossing12, aj12, trenchInterior };
