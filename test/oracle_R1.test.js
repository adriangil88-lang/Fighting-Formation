'use strict';
// Regresión del oráculo R1 (rulebook 1-10): (1) escenarios dirigidos del oráculo, (2) 4.33: el Command marker puede acompañar
// también a un movimiento con brecha de bocage, y no se queda solo si la unidad no entra (42.11).
const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const R = require('../engine/rules'), C = require('../engine/core'), AI = require('../ai/ai');

const d = spawnSync('node', [path.join(__dirname, '../audit/oracle/directed/R1.js')], { encoding: 'utf8' });
assert.strictEqual(d.status, 0, d.stdout + d.stderr);
assert(/0 falladas, 0 violaciones/.test(d.stdout), d.stdout.slice(-400));

// partidas deterministas (escenario 5, semillas 3..8, US medium / GE random): se avanza hasta el primer estado con una brecha de bocage ofrecida con y sin Command
// (antes se fijaba semilla 3 y paso 209; la trayectoria cambia con cualquier ajuste de las ofertas de movimiento, p. ej. 35.1 «grupo terminado», y el test quedaba desfasado;
// el motor ofrece siempre la variante con Command cuando hay un Command en el hex: 36 de 36 casos)
function pick(S, side, lv, rng) { if (lv === 'random') { const la = R.legalActions(S, side); return la[Math.floor(rng() * la.length)]; } return AI.choose(S, side, lv, rng, {}); }
let S, la = [];
for (const seed of [3, 4, 5, 6, 7, 8]) { if (la.length) break;
  S = R.createState(5, { seed }); const rng = C.makeRng(seed * 7919 + 13), rngA = C.makeRng(seed * 104729 + 7); let n = 0;
  while (S.phase !== 'over' && n < 3000 && !la.length) { const side = R.toAct(S); const all = R.legalActions(S, side);
    if (side === 'US') { const b = all.filter((x) => x.type === 'move' && x.breach); if (b.some((x) => x.carry.length === 0) && b.some((x) => x.carry.length > 0)) { la = b; break; } }
    const a = side === 'US' ? AI.choose(S, side, 'medium', rng, {}) : all[Math.floor(rng() * all.length)]; S = R.apply(S, a, rngA, { validate: true }).state; n++; } }
assert(la.some((a) => a.carry.length === 0) && la.some((a) => a.carry.length > 0), 'brecha con y sin Command');
const withCarry = la.find((a) => a.carry.length > 0);
const r = R.apply(S, withCarry, C.makeRng(5), { validate: true });
const mk = r.state.markers[withCarry.carry[0]];
const u = r.state.units[withCarry.units[0]];
assert(mk && mk.hex === u.hex, 'el Command queda con la unidad (hex ' + (mk && mk.hex) + ' vs ' + u.hex + ')');
console.log('oracle_R1.test: OK');
