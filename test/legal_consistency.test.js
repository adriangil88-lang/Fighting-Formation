'use strict';
// Consistencia legalActions/apply: ninguna acción ofrecida por legalActions puede ser rechazada por apply (validate:false => sólo reglas internas).
// Partidas aleatorias en los 14 escenarios; en cada paso se prueba una muestra de acciones ofrecidas (todas las especiales/rocket/breach + n al azar).
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const SEEDS = +(process.env.LC_SEEDS || 10), STEPS = +(process.env.LC_STEPS || 150), SAMPLE = +(process.env.LC_SAMPLE || 8);
let tested = 0; const bad = [];
for (let sc = 0; sc <= 13; sc++) for (let seed = 1; seed <= SEEDS; seed++) {
  let S = R.createState(sc, { seed }); const rng = C.makeRng(seed * 101 + sc);
  for (let i = 0; i < STEPS && S.phase !== 'over'; i++) {
    const side = R.toAct(S); const la = R.legalActions(S, side); if (!la.length) break;
    const probe = la.filter((a) => a.special || a.rocket != null || a.breach || a.type === 'breachObstacle');
    for (let k = 0; k < SAMPLE; k++) probe.push(la[Math.floor(rng() * la.length)]);
    for (const a of probe) { tested++; const r = R.apply(S, a, C.makeRng(7), { validate: false }); if (!r.ok && bad.length < 10) bad.push({ sc, seed, i, a, err: r.error }); else if (!r.ok) bad.push(null); }
    const a = la[Math.floor(rng() * la.length)]; const r = R.apply(S, a, rng, { validate: false }); if (!r.ok) { bad.push({ sc, seed, i, a, err: r.error }); break; } S = r.state;
  }
}
assert.strictEqual(bad.length, 0, 'acciones ofrecidas y rechazadas: ' + bad.length + '\n' + JSON.stringify(bad.filter(Boolean).slice(0, 5)));
console.log('legal_consistency ok, acciones probadas:', tested);
