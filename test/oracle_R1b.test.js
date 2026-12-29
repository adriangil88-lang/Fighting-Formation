'use strict';
// Regresión del oráculo R1b (cierre de pendientes de R1-R6/P1/R2). Correcciones del motor/UI (ver audit/oracle/reports/R1b.md):
// 1) 35.3-d: cuando hay más infantería elegible que cupo de Combined Arms, el JUGADOR elige quién reclama la cobertura 0 (acción `move` con `ca`); antes lo asignaba el motor por orden.
// 2) Melee Tables: filas/columnas PzIII, TigerII y Jagdpanther (sin contador) ya no caen en «Rifle» (engine/fire.js).
// 3) 23.1-d: herramienta de LOS en la UI (R.losCheck, consulta pura) y 41.21: textos de la ventana WP (Humo 5 / WP 2 + ataque).
const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const R = require('../engine/rules');
const C = require('../engine/core');
const FR = require('../engine/fire');
const UNITS = require('../engine/units.json');
// 1) el motor ofrece una variante por reparto y aplica la elegida
const S = R.createState(3, { seed: 1 });
{ const S2 = JSON.parse(JSON.stringify(S)); S2.units = {}; S2.pending = null; S2.order = null; S2.phase = 'play';
  const hex = Object.keys(C.getMap(S2).hexes || {})[0] || C.getMap(S2).labels[0];
  const v = C.spawnUnit(S2, 'US_M4A1', 'US', hex, { loc: 'map', force: 0, activated: true, mp: 5 }); const a = C.spawnUnit(S2, 'US_Rifle', 'US', hex, { loc: 'map', force: 0, activated: true, mp: 5 }); const b = C.spawnUnit(S2, 'US_Rifle', 'US', hex, { loc: 'map', force: 0, activated: true, mp: 5 });
  S2.order = { side: 'US', row: 4, name: 'Move', stage: 'act', activated: [v.id, a.id, b.id], autoEnd: false }; S2.init = 12;
  const la = R.legalActions(S2, 'US').filter((x) => x.type === 'move' && x.units.length === 3);
  const cas = new Set(la.map((x) => JSON.stringify(x.ca))); assert(la.length >= 2 && cas.size >= 2 && [...cas].every((c) => c && c !== 'undefined'), '35.3-d: variantes por reparto ' + [...cas]);
  const pick = la.find((x) => x.ca && x.ca[0] === b.id); const r = R.apply(S2, pick, C.makeRng(5), { validate: true }); assert(r.ok, r.error);
  assert(r.state.units[b.id].combinedArms === true && !r.state.units[a.id].combinedArms, '35.3-d: reclama sólo la elegida'); }
// 2) filas/columnas de la Melee Table
for (const [k, nm, base] of [['GE_Pz_III', 'PzIII', 'GE_Stug_III'], ['GE_Tiger_II', 'TigerII', 'GE_Mark_VI_Tiger'], ['GE_Jagdpanther', 'Jagdpanther', 'GE_JagdPz_IV']]) {
  UNITS[k] = JSON.parse(JSON.stringify(UNITS[base]));
  try { assert.strictEqual(FR.meleeRow({ key: k, side: 'GE' }), nm); assert.strictEqual(FR.meleeCol({ key: k, side: 'GE' }), nm); } finally { delete UNITS[k]; }
}
assert.strictEqual(FR.meleeRow({ key: 'GE_Mark_VI_Tiger', side: 'GE' }), 'TigerI'); assert.strictEqual(FR.meleeRow({ key: 'GE_JagdPz_IV', side: 'GE' }), 'JgdPzIV');
// 3) LOS: consulta pura
{ const S3 = R.createState(3, { seed: 1 }); const before = JSON.stringify(S3); const m = C.getMap(S3); const [a, b] = m.labels; const r = R.losCheck(S3, a, b); assert(r && typeof r.los === 'boolean' && r.distance >= 0); assert.strictEqual(JSON.stringify(S3), before); assert.strictEqual(R.losCheck(S3, 'ZZ99', a), null); }
const appSrc = fs.readFileSync(path.join(__dirname, '../web/src/app.js'), 'utf8'), namesSrc = fs.readFileSync(path.join(__dirname, '../web/src/names.js'), 'utf8');
assert(/R\.losCheck\(S\(\), from, to\)/.test(appSrc) && /toggleLosTool/.test(appSrc) && /Barrage de humo \(41\.21\)/.test(appSrc) && /Infantería que reclama cobertura 0 \(35\.3\)/.test(namesSrc) && /humo «2» \+ ataque/.test(namesSrc));
// dirigidos y arnés
const d = spawnSync('node', [path.join(__dirname, '../audit/oracle/directed/R1b.js')], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.strictEqual(d.status, 0, d.stdout + d.stderr);
assert(/0 falladas, 0 violaciones/.test(d.stdout), d.stdout.slice(-400));
const h = spawnSync('node', [path.join(__dirname, '../audit/oracle/harness.js'), '--checks', 'R1b,R6', '--sc', '3', '--seeds', '2', '--lv', 'random'], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert(/0 reglas con violaciones/.test(h.stdout), h.stdout.slice(-500));
console.log('oracle_R1b.test: OK');
