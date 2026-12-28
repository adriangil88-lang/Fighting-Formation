'use strict';
// Regresión del oráculo S3 (escenarios 8-11): (1) escenarios dirigidos del oráculo; (2) 24.91/24.101: un vehículo que se coloca bajo un marcador Hidden en
// un hex de edificio/bosque queda En Columna; (3) 8.C: ningún vehículo se coloca en un hex del Fuerte (la guarda estaba dentro de un comentario).
const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const R = require('../engine/rules'), C = require('../engine/core'), AI = require('../ai/ai');

const d = spawnSync('node', [path.join(__dirname, '../audit/oracle/directed/S3.js')], { encoding: 'utf8' });
assert.strictEqual(d.status, 0, d.stdout + d.stderr);
assert(/0 falladas, 0 violaciones/.test(d.stdout), d.stdout.slice(-400));

// (2) escenario 9: el primer `hide` de un vehículo en un hex de columna (semillas 1..6)
let hit = null;
for (const seed of [1, 2, 3, 4, 5, 6]) { if (hit) break;
  let S = R.createState(9, { seed }); const rng = C.makeRng(seed), ra = C.makeRng(seed + 5); let n = 0;
  while (S.phase !== 'over' && n < 400) { const side = R.toAct(S), all = R.legalActions(S, side);
    const h = all.find((a) => a.type === 'hide' && C.isVeh(S.units[a.unit]) && C.columnTerrain(S, S.markers[a.marker].hex));
    if (h) { hit = { S, h }; break; }
    S = R.apply(S, AI.choose(S, side, 'medium', rng, {}), ra, { validate: true }).state; n++; } }
assert(hit, 'no se encontró un hide de vehículo en edificio/bosque');
const r = R.apply(hit.S, hit.h, C.makeRng(1), { validate: true });
assert(r.state.units[hit.h.unit].column, 'vehículo oculto en edificio/bosque debe quedar En Columna');

// (3) escenario 8: un vehículo GE pendiente no se ofrece en el Fuerte
const FORT = new Set(['J15', 'J16', 'K15', 'K16', 'K17', 'L14', 'L15', 'L16', 'M15', 'M16']);
let S8 = R.createState(8, { seed: 1 }); const rng8 = C.makeRng(3), ra8 = C.makeRng(4); let k = 0;
while (S8.phase !== 'over' && R.toAct(S8) !== 'GE' && k++ < 200) S8 = R.apply(S8, AI.choose(S8, R.toAct(S8), 'medium', rng8, {}), ra8, { validate: true }).state;
const v = C.spawnUnit(S8, 'GE_Stug_III_PL', 'GE', null, { loc: 'pending', force: 7 });
const hs = R.legalActions(S8, 'GE').filter((a) => a.type === 'deploy' && a.unit === v.id).map((a) => a.hex);
assert(hs.length > 0 && !hs.some((x) => FORT.has(x)), 'vehículo GE en el Fuerte: ' + hs.filter((x) => FORT.has(x)));
console.log('oracle_S3.test: OK');

// (4) 8.C: el cañón estático del Fuerte conserva `static` al desplegarse el pelotón en escuadras (setupDeploy); antes las escuadras resultantes disparaban a/a través del Fuerte
{ let done = false;
  for (let seed = 1; seed <= 30 && !done; seed++) { let S = R.createState(8, { seed }); const rng = C.makeRng(seed), ra = C.makeRng(seed + 1); let n = 0;
    while (S.placement && n++ < 900) { const side = R.toAct(S), all = R.legalActions(S, side);
      const sd = all.find((a) => a.type === 'setupDeploy' && S.units[a.unit].static);
      if (sd) { const r = R.apply(S, sd, ra, { validate: true }); const ev = r.events.find((e) => e.e === 'setupDeploy'); assert(ev && ev.squads.length === 3 && ev.squads.every((id) => r.state.units[id].static === true), 'las escuadras heredan static'); done = true; break; }
      const pk = all.find((a) => a.type === 'deploy' && FORT.has(a.hex) && S.units[a.unit] && C.isGun(S.units[a.unit]));
      S = R.apply(S, pk || AI.choose(S, side, 'easy', rng, {}), ra, { validate: true }).state; } }
  assert(done, 'no se llegó a ofrecer setupDeploy de un cañón estático en el Fuerte'); }
console.log('oracle_S3.test (static): OK');
