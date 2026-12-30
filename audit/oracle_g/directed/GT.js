'use strict';
// G.T — Comparación estática de las TABLAS de datos del motor con las transcripciones propias de G (leídas de las imágenes del módulo / texto).
// Cubre: Order Matrix, Support, escalera de dados, Barrage Table, Melee Tables, hit markers (caras + recuento), costes/cover de terreno, hexsides, fortificaciones.
const path = require('path'), ROOT = path.join(__dirname, '..', '..', '..');
const TB = require(ROOT + '/engine/tables'), TR = require(ROOT + '/engine/terrain'), HT = require(ROOT + '/engine/hits');
const G = require('../lib/g_core'), GO = require('../checks/GO');
let bad = 0, ok = 0; const log = [];
const eq = (id, a, b, what) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { bad++; log.push(`✗ GT.${id} ${what}: motor ${JSON.stringify(a)} vs G ${JSON.stringify(b)}`); } };
// Order Matrix y Support
eq('1.12', TB.ORDER_MATRIX, GO.MATRIX, 'Order Matrix'); eq('38', TB.SUPPORT_DRAW, GO.SUPPORT, 'Support draws');
eq('34.13', TB.DIE_LADDER, G.SIZES, 'escalera de dados');
// Barrage Table (misma disposición de filas; columnas por orden)
for (const row of Object.keys(G.BARRAGE)) eq('26.T-' + row, TB.BARRAGE[row], G.BARRAGE[row], 'Barrage ' + row);
eq('26.T-rows', Object.keys(TB.BARRAGE).sort(), Object.keys(G.BARRAGE).sort(), 'filas Barrage');
eq('26.T-cols', TB.BARRAGE_COLS.length, G.BCOLS.length, 'nº columnas Barrage');
// Melee: nombres de fila/columna del motor -> los de G
const rowMap = { MarderII: 'Marder', M4Churchill: 'M4' }, colMapGE = { }, colMapUS = { Marder: 'MarderII' };
for (const [name, side, GT, GC] of [['GE', 'GE', G.GE_MELEE, G.GE_COLS], ['US', 'US', G.US_MELEE, G.US_COLS]]) {
  const E = TB.MELEE[side];
  eq('34.T-' + name + '-cols', E.cols.map((c) => c === 'MarderII' ? 'Marder' : c), GC, 'columnas melé ' + name);
  eq('34.T-' + name + '-rows', Object.keys(E.rows).map((r) => rowMap[r] || r).sort(), Object.keys(GT).sort(), 'filas melé ' + name);
  for (const r of Object.keys(E.rows)) { const g = GT[rowMap[r] || r]; if (!g) continue; const e = E.rows[r];
    for (let i = 0; i < e.length; i++) { if (g[i] == null) continue; /* G sin dato (Jagdpanther US: la imagen sólo lo da para vehículos) */ eq('34.T-' + name + '-' + r + '-' + GC[i], e[i], g[i], `melé ${name} ${r}→${GC[i]}`); } }
}
// Hit markers: 10 caras (rally, rojo, F, M) y recuento 78
const HK = { Broken: 'Broken', Pinned: 'Pinned', Shaken: 'Shaken', Suppressed: 'Suppressed', UncKill: 'UncKillInf' };
for (const [k, v] of Object.entries(HT.INF || {})) { const g = G.HITS[HK[k]]; if (!g) continue; eq('5.3-' + k, [v.rally, v.red, v.F ? 1 : 0, v.M ? 1 : 0], [g.r, g.red, g.F, g.M], 'hit infantería ' + k); }
for (const [k, v] of Object.entries(HT.VEH || {})) { const g = G.HITS[k === 'UncKill' ? 'UncKillVeh' : k]; if (!g) continue; eq('5.3-V' + k, [v.rally, v.red, v.F ? 1 : 0, v.M ? 1 : 0], [g.r, g.red, g.F, g.M], 'hit vehículo ' + k); }
eq('60.23-total', HT.KINDS.reduce((a, k) => a + k.count, 0), 78, 'recuento total de hit markers (módulo VASSAL: 78; 60.23 dice 80, ver limits_g 60.23-a)');
eq('5.3-faces', HT.KINDS.length, 15, 'combinaciones de caras distintas (15)');
// Terreno: costes y cobertura por tipo, hexsides, carretera
for (const t of Object.keys(G.TYPE_COST)) { const g = G.TYPE_COST[t], e = TR.TYPES[t]; if (!e) { bad++; log.push('✗ GT.24 tipo ' + t + ' ausente en el motor'); continue; }
  for (const m of ['leg', 'track', 'wheel']) { const ev = e[m] === Infinity ? null : e[m]; eq('24.2-' + t + '-' + m, ev, g[m], `coste ${t}/${m}`); }
  eq('24.3-' + t, e.cover, G.TYPE_COVER[t], 'cover ' + t); }
for (const e of Object.keys(G.EDGE_COST)) for (const m of ['leg', 'track', 'wheel']) { const ev = TR.HEXSIDE[e][m] === Infinity ? null : TR.HEXSIDE[e][m]; eq('24.8-' + e + '-' + m, ev, G.EDGE_COST[e][m], `hexside ${e}/${m}`); }
for (const m of ['leg', 'track', 'wheel']) eq('24.8-road-' + m, TR.FEATURES.road[m], G.ROAD_COST[m], 'carretera ' + m);
for (const m of ['leg', 'track', 'wheel']) eq('24.5-up-' + m, m === 'leg' ? TR.ELEVATION.upLeg : TR.ELEVATION.upVehicle, G.UPHILL[m], 'subida ' + m);
eq('24.56', [TR.ELEVATION.firepowerDownhill, TR.ELEVATION.firepowerUphill], [2, -2], 'FP por elevación');
// Fortificaciones (43): cover normal y alternativo (flanco/barrage)
eq('43-bunker', [TR.FORTS.bunker.cover, TR.FORTS.bunker.coverAlt], [8, 11], 'bunker'); eq('43-pillbox', [TR.FORTS.pillbox.cover, TR.FORTS.pillbox.coverAlt], [5, 8], 'pillbox');
eq('43-entrench', [TR.FORTS.entrenchments.cover, TR.FORTS.entrenchments.coverAlt], [3, 6], 'entrenchments');
eq('24.3-trench-barrage', TR.TYPES.commTrench.barrageCover, 6, 'commTrench vs barrage');
// Hexside hindrance de LOS
for (const e of Object.keys(G.EDGE_HIND)) { const v = TR.HEXSIDE[e] && TR.HEXSIDE[e].los; const h = v && v.hinder ? v.hinder : 0; eq('23.3-' + e, h, G.EDGE_HIND[e], 'hindrance hexside ' + e); }
for (const t of ['rough', 'field']) eq('23.3-' + t, TR.TYPES[t].los.hinder, G.HIND[t], 'hindrance ' + t);
console.log(`G.T tablas: ${ok} ok, ${bad} violaciones`); for (const l of log.slice(0, 40)) console.log(l); process.exit(bad ? 1 : 0);
