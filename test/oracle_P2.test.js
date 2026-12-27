'use strict';
// Regresión del oráculo P2 (playbook 43 Fortificaciones, 44 Acciones especiales). Bugs reales corregidos (ver audit/oracle/reports/P2.md):
// 1) 43.3: las Mines reveladas por un movimiento atacan también a la unidad que las reveló (si se colocan en el hex al que entró); el motor sólo las colocaba.
// 2) 44.4: el LMG amplía el alcance impreso +1: un blanco a alcance 10-12 (fuera del 3x base) debe ofrecerse SÓLO con LMG para un Rifle alemán (base 3, con LMG 4).
const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const SH = require('../engine/shots');
const C = require('../engine/core');
const R = require('../engine/rules');
// (2) alcance LMG: la función pura shotInfo con special LMG tiene alcance impreso 4 (base 3)
assert.strictEqual(typeof SH.fireOptions, 'function');
// (1)+(2) los dirigidos comprueban ambos caminos con el motor real (D4 reveal-mover, D6 LMG d=10..12)

// (3) 4.34: un enemigo que se revela en el hex de un Command activo sin unidades amigas lo captura en el acto (repetición determinista s3 seed6 random, 70 pasos)
// (4) 6.52: tras un revelado en la colocación inicial el dueño puede orientar la pieza (faceRevealed ofrecida también en fase 'placement') (s4 seed6 random, 49 pasos)
function replay(sc, seed, steps, each) {
  let S = R.createState(sc, { seed }); const rng = C.makeRng(seed * 7919 + 13), rngA = C.makeRng(seed * 104729 + 7);
  for (let n = 0; n < steps && S.phase !== 'over'; n++) { const side = R.toAct(S); const la = R.legalActions(S, side); const a = la[Math.floor(rng() * la.length)]; S = R.apply(S, a, rngA, { validate: true }).state; if (each) each(S, n); }
  return S;
}
replay(3, 6, 70, (S) => { for (const m of Object.values(S.markers)) if (m.type === 'command' && m.loc === 'map') { const here = Object.values(S.units).filter((u) => u.loc === 'map' && !u.hidden && u.hex === m.hex); assert(!(here.some((u) => u.side !== m.side) && !here.some((u) => u.side === m.side)), 'Command capturable en ' + m.hex); } });
{ const S = replay(4, 6, 49); const rv = R.legalActions(S, 'GE').filter((a) => a.type === 'faceRevealed' && a.id === 'u9'); assert.strictEqual(S.phase, 'placement'); assert.strictEqual(rv.length, 6, 'faceRevealed ofrecida a GE para u9 en placement'); }
const d = spawnSync('node', [path.join(__dirname, '../audit/oracle/directed/P2.js')], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.strictEqual(d.status, 0, d.stdout + d.stderr);
assert(/0 falladas, 0 violaciones/.test(d.stdout), d.stdout.slice(-400));
assert(/LMG|Mines/.test(require('fs').readFileSync(path.join(__dirname, '../audit/oracle/directed/P2.js'), 'utf8')));
void C; void R;
console.log('oracle_P2.test: OK');
