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

// partida determinista (escenario 5, semilla 3, US medium / GE random) hasta el paso 209: u13 con Command y bocage delante
function pick(S, side, lv, rng) { if (lv === 'random') { const la = R.legalActions(S, side); return la[Math.floor(rng() * la.length)]; } return AI.choose(S, side, lv, rng, {}); }
let S = R.createState(5, { seed: 3 }); const rng = C.makeRng(3 * 7919 + 13), rngA = C.makeRng(3 * 104729 + 7); let n = 0;
while (S.phase !== 'over' && n < 209) { const side = R.toAct(S); const a = pick(S, side, side === 'US' ? 'medium' : 'random', rng); S = R.apply(S, a, rngA, { validate: true }).state; n++; }
const la = R.legalActions(S, 'US').filter((a) => a.type === 'move' && a.breach);
assert(la.some((a) => a.carry.length === 0) && la.some((a) => a.carry.length > 0), 'brecha con y sin Command');
const withCarry = la.find((a) => a.carry.length > 0);
const r = R.apply(S, withCarry, C.makeRng(5), { validate: true });
const mk = r.state.markers[withCarry.carry[0]];
const u = r.state.units[withCarry.units[0]];
assert(mk && mk.hex === u.hex, 'el Command queda con la unidad (hex ' + (mk && mk.hex) + ' vs ' + u.hex + ')');
console.log('oracle_R1.test: OK');
