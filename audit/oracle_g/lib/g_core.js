'use strict';
// Biblioteca G: geometría y tablas de reglas escritas desde el texto/imágenes (NO importa engine/*.js salvo datos JSON).
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..', '..');
const UNITS = JSON.parse(fs.readFileSync(ROOT + '/engine/units.json', 'utf8'));
const _geo = {}, _ter = {};
// ---- geometría: vecinos a partir de los centros en píxeles (paso horizontal 130.2, diagonal 65.1/112.8) ----
function geo(map) {
  if (_geo[map]) return _geo[map];
  const m = JSON.parse(fs.readFileSync(ROOT + `/data/maps/map${String(map).padStart(2, '0')}.json`, 'utf8')).hexes;
  const ks = Object.keys(m), nb = {}, dirs = {};
  for (const k of ks) { nb[k] = []; dirs[k] = [null, null, null, null, null, null]; }
  const DIR = [[130.2, 0], [65.1, 112.8], [-65.1, 112.8], [-130.2, 0], [-65.1, -112.8], [65.1, -112.8]]; // E SE SW W NW NE (imagen)
  for (const a of ks) for (const b of ks) { if (a === b) continue; const dx = m[b].x - m[a].x, dy = m[b].y - m[a].y;
    for (let d = 0; d < 6; d++) if (Math.abs(dx - DIR[d][0]) < 6 && Math.abs(dy - DIR[d][1]) < 6) { nb[a].push(b); dirs[a][d] = b; } }
  return (_geo[map] = { m, nb, dirs, dist: {} });
}
// coordenadas axiales exactas por BFS sobre los vecinos (E,SE,SW,W,NW,NE = (1,0),(0,1),(-1,1),(-1,0),(0,-1),(1,-1)); evita el ruido de píxeles al medir ángulos
const AX = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
function axial(map) { const g = geo(map); if (g.ax) return g.ax; const ks = Object.keys(g.m), ax = {}; for (const s0 of ks) { if (ax[s0]) continue; ax[s0] = [0, 0]; const q = [s0]; for (let i = 0; i < q.length; i++) for (let d = 0; d < 6; d++) { const n = g.dirs[q[i]][d]; if (n && !ax[n]) { ax[n] = [ax[q[i]][0] + AX[d][0], ax[q[i]][1] + AX[d][1]]; q.push(n); } } } return (g.ax = ax); }
function bfs(map, a) { const g = geo(map); if (g.dist[a]) return g.dist[a]; const d = { [a]: 0 }, q = [a]; for (let i = 0; i < q.length; i++) for (const n of g.nb[q[i]]) if (d[n] == null) { d[n] = d[q[i]] + 1; q.push(n); } return (g.dist[a] = d); }
const dist = (map, a, b) => { const d = bfs(map, a)[b]; return d == null ? 99 : d; };
// ---- terreno: datos de entrada (transcripción de mapa), nunca las tablas de reglas ----
function ter(map) { if (!_ter[map]) _ter[map] = JSON.parse(fs.readFileSync(ROOT + `/data/terrain/map${String(map).padStart(2, '0')}.json`, 'utf8')); return _ter[map]; }
const ekey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
// ---- Terrain Chart (lectura propia de FF-29_Terrain.jpg): coste de entrada leg/track/wheel y cobertura ----
const TYPE_COST = { // null = impasable
  building: { leg: 2, track: 2, wheel: 3 }, commTrench: { leg: 2, track: null, wheel: null }, woods: { leg: 2, track: 2, wheel: 3 },
  rough: { leg: 2, track: 2, wheel: 3 }, field: { leg: 1.5, track: 1, wheel: 2.5 }, open: { leg: 1, track: 1, wheel: 2 },
};
const TYPE_COVER = { building: 4, commTrench: 3, woods: 2, rough: 1, field: 0, open: 0 };
const ROAD_COST = { leg: 1, track: 0.5, wheel: 0.25 };
const EDGE_COST = { bocage: { leg: 2, track: 6, wheel: null }, wall: { leg: 1, track: 2, wheel: null }, stream: { leg: 3, track: 6, wheel: 9 }, tankObstacle: { leg: 1, track: null, wheel: null } };
const EDGE_HIND = { bocage: 5, wall: 4, stream: 0, tankObstacle: 2 };
const HIND = { rough: 2, field: 3, building: 'obstacle', woods: 'obstacle', open: 0, commTrench: 0 };
const UPHILL = { leg: 1, track: 3, wheel: 3 };
// ---- tabla de barrage (FF-29_Barrage.jpg): fila = activo, columna = pieza afectada ----
// NOTA G: la imagen (2019) da 25 para Light Mortars vs 11 Morale; el Playbook 2024 (42.91, ejemplo) da 24 y prevalece (más reciente).
const BCOLS = ['Mines/Wire', 'Entrench/Roadblk', 'Pillbox', 'Bunker', '9 Morale', '10 Morale', '11 Morale', '12 Morale', '13 Morale', 'M8 Armored Car', 'M10 GMC', 'M4', 'M5', 'British tank', 'Nashorn / Marder', 'Pz III & Pz IV', 'StuG / JgdPz / Hetzer', 'Panther', 'Jagdpanther', 'Tiger / Jagdtiger'];
const BARRAGE = {
  Fighter: [null, null, null, null, 13, 15, 18, 20, 23, 20, 23, 25, 29, 30, 14, 26, 29, 27, 30, 28],
  FighterBomber: [26, 31, 33, 35, 4, 6, 9, 12, 14, 11, 15, 17, 18, 23, 7, 17, 18, 19, 21, 21],
  LightMortars: [null, null, null, null, 22, 23, 24, 27, 29, 26, 29, 33, 33, 36, 26, 33, 33, 33, 33, 36],
  LightBattery: [34, 35, 37, 39, 13, 15, 17, 20, 22, 23, 26, 30, 30, 33, 23, 30, 30, 30, 30, 33],
  MortarBattery: [32, 34, 36, 38, 11, 13, 15, 18, 21, 21, 24, 28, 28, 31, 21, 28, 28, 28, 28, 31],
  MediumBattery: [30, 33, 35, 37, 8, 9, 12, 15, 18, 18, 21, 25, 25, 28, 18, 25, 25, 25, 25, 28],
  HeavyBattery: [26, 31, 33, 35, 4, 6, 9, 12, 14, 13, 16, 20, 20, 23, 13, 20, 20, 20, 20, 23],
  SuperHeavyBattery: [24, 30, 32, 34, 3, 4, 7, 9, 11, 9, 12, 16, 16, 19, 9, 16, 16, 16, 16, 19],
};
// ---- tablas de melé (FF-29_Melee.jpg, lectura propia con ampliación) ----
const GE_COLS = ['Crew', 'MG', 'Green', 'Rifle', 'Veteran', 'Engineer', 'gun', 'M5', 'M4', 'M10', 'M8', 'British'];
const sp = (a, mid, b) => a.concat([mid, mid, mid], b); // flecha: Veteran..gun comparten valor
const GE_MELEE = {
  Crew: [11, 12, 14, 15, 15, 16, 12, 18, 18, 15, 15, 18], MG: [7, 11, 12, 13, 13, 13, 11, 17, 17, 14, 14, 17],
  Conscripts: [5, 7, 11, 12, 12, 12, 7, 15, 15, 12, 12, 15], Rifle: [5, 7, 11, 12, 12, 12, 7, 14, 14, 11, 11, 14],
  Para: [3, 6, 9, 10, 10, 11, 6, 14, 14, 11, 11, 14], gun: [7, 11, 12, 13, 13, 13, 11, 16, 16, 13, 13, 16],
  PzIII: sp([8, 9, 7, 8], 9, [11, 8, 8, 10, 16]), PzIV: sp([8, 9, 7, 8], 9, [11, 7, 8, 10, 11]),
  Panther: sp([6, 7, 5, 6], 7, [12, 8, 9, 11, 8]), TigerI: sp([6, 7, 5, 6], 7, [12, 8, 9, 11, 9]), TigerII: sp([6, 7, 5, 6], 7, [12, 8, 9, 11, 8]),
  Marder: sp([13, 14, 12, 13], 14, [13, 9, 10, 12, 13]), StuG: sp([12, 13, 11, 12], 13, [13, 9, 10, 12, 13]), JgdPzIV: sp([11, 12, 10, 11], 12, [13, 9, 10, 12, 13]),
  Mines: [11, 12, 10, 11, 12, 13, 12, 13, 14, 13, 11, 15], Jagdpanther: sp([10, 11, 9, 10], 11, [13, 9, 10, 12, 9]),
};
const US_COLS = ['Crew', 'MG', 'Conscripts', 'Rifle', 'Para', 'gun', 'PzIII', 'PzIV', 'Panther', 'TigerI', 'TigerII', 'Marder', 'StuG', 'Jagdpanther'];
const hv = (a, m, b, j) => a.concat([m, m, m, m, m], b, [j]);
const US_MELEE = {
  Crew: hv([11, 12, 14, 14, 15, 12], 18, [12, 17], null), MG: hv([7, 11, 12, 12, 13, 11], 17, [11, 16], null), Green: hv([4, 7, 10, 10, 11, 7], 15, [9, 14], null),
  Rifle: hv([3, 6, 9, 9, 11, 6], 14, [8, 13], null), Engineer: hv([3, 6, 8, 8, 10, 6], 12, [6, 11], null), gun: hv([7, 11, 12, 12, 13, 11], 16, [10, 15], null),
  M8M5: [8, 9, 7, 8, 9, 9, 11, 11, 13, 16, 15, 9, 12, 13], M4: [8, 9, 7, 8, 9, 9, 9, 9, 8, 10, 10, 9, 11, 10], M10: [10, 11, 9, 10, 11, 11, 10, 10, 8, 9, 7, 11, 12, 10],
  Crocodile: [3, 4, 2, 3, 4, 4, 9, 9, 9, 9, 9, 4, 9, 9], Mines: [11, 12, 10, 11, 12, 12, 13, 13, 14, 15, 15, 11, 13, 15],
};
// ---- hit markers (HitMarkers: lectura propia de las 10 caras): kind -> {rally, red, F, M, veh} ----
const HITS = {
  Broken: { r: 12, red: false, F: 1, M: 1, veh: false }, Pinned: { r: 8, red: false, F: 0, M: 1, veh: false }, Shaken: { r: 6, red: false, F: 0, M: 0, veh: false },
  Suppressed: { r: 10, red: false, F: 1, M: 0, veh: false }, UncKillInf: { r: 14, red: true, F: 1, M: 1, veh: false },
  Immobilized: { r: 18, red: true, F: 0, M: 1, veh: true }, Panicked: { r: 10, red: false, F: 1, M: 0, veh: true }, Rattled: { r: 14, red: false, F: 0, M: 0, veh: true },
  Stunned: { r: 12, red: false, F: 1, M: 1, veh: true }, UncKillVeh: { r: 16, red: true, F: 1, M: 1, veh: true },
};
const hitKey = (k, veh) => (k === 'UncKill' || k === 'Unc. Kill' ? (veh ? 'UncKillVeh' : 'UncKillInf') : k);
// ---- dados: escalas de tamaño ----
const SIZES = [0, 6, 8, 10, 12, 20]; // 0 = fallo automático
const stepSize = (base, delta) => { const i = SIZES.indexOf(base) + delta; return i < 0 ? 0 : i >= SIZES.length ? 20 : SIZES[i]; };
const stepIdx = (base, delta) => SIZES.indexOf(base) + delta; // índice neto (<1 = fallo automático por 2d6 mínimo)
const def = (u) => UNITS[u.key];
const faceOf = (u) => (u.activated ? def(u).back : def(u).front);
// Fuerte Montbarey (8.C): diez hexes leídos en la imagen de data/FF-29_Map-08.jpg (estructura gris sobre J15,J16,K15,K16,K17,L14,L15,L16,M15,M16)
const FORT8 = new Set(['J15', 'J16', 'K15', 'K16', 'K17', 'L14', 'L15', 'L16', 'M15', 'M16']);
module.exports = { axial, FORT8, UNITS, geo, dist, ter, ekey, TYPE_COST, TYPE_COVER, ROAD_COST, EDGE_COST, EDGE_HIND, HIND, UPHILL, BCOLS, BARRAGE, GE_COLS, GE_MELEE, US_COLS, US_MELEE, HITS, hitKey, SIZES, stepSize, stepIdx, def, faceOf };
