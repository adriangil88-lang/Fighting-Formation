'use strict';
// Bloque F — regresión: Op Fire tras un movimiento de grupo en que un vehículo se empantana (42.11) y el resto entra en el hex destino (35.6).
// Reproducción determinista (sc 2, semilla 50, mix: US easy / GE medium): en el paso 1817 el GE mueve [u125 (vehículo), u95] a F6; u125 se empantana en E7.
const assert = require('assert');
const R = require('../engine/rules'), C = require('../engine/core'), AI = require('../ai/ai');
const sc = 2, seed = 50, LV = ['random', 'easy', 'medium', 'hard'], lvUS = LV[(seed + sc) % 3], lvGE = LV[(seed + sc + 1) % 3];
let S = R.createState(sc, { seed }); const rng = C.makeRng(seed * 7919 + 13), rngA = C.makeRng(seed * 104729 + 7);
let hit = false;
for (let n = 0; n <= 1817 && S.phase !== 'over'; n++) {
  const side = R.toAct(S); const a = AI.choose(S, side, side === 'US' ? lvUS : lvGE, rng, {}); const r = R.apply(S, a, rngA, { validate: true }); assert(r.ok);
  if (n === 1817) {
    assert.strictEqual(a.type, 'move'); assert(r.events.some((e) => e.e === 'bogged'), 'el vehículo se empantana');
    assert(S.units.u95 && r.state.units.u95.hex === 'F6', 'u95 llega a F6');
    assert(r.state.pending && r.state.pending.type === 'opFire' && r.state.pending.hex === 'F6' && r.state.units[r.state.pending.actor].hex === 'F6', 'la ventana de Op Fire se abre contra el hex destino F6');
    hit = true;
  }
  S = r.state;
}
assert(hit, 'se alcanzó el paso 1817');
console.log('oracle_F.test: OK');
