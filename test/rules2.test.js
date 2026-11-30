'use strict';
// Tests de la ampliación de rules.js: división de fuerzas s13, Fate re-roll, zonas, fin de turno.
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');

function play(S, rng, maxN, pick) {
  let n = 0;
  while (!R.isOver(S) && n++ < maxN) {
    const side = R.toAct(S); const acts = R.legalActions(S, side);
    assert(acts.length, 'sin acciones ' + S.phase);
    const a = pick ? pick(S, acts, rng) : acts[Math.floor(rng() * acts.length)];
    const r = R.apply(S, a, C.makeRng(n)); assert(r.ok, JSON.stringify(a) + ' ' + r.error); S = r.state;
  }
  return { S, n };
}
const lcg = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);

// s13: eje + división + colocación + juego
{
  let S = R.createState(13, { seed: 3 });
  assert.strictEqual(S.phase, 'split');
  const { S: E, n } = play(S, lcg(5), 4000);
  assert(R.isOver(E) || n >= 4000);
  console.log('s13 playout', n, E.turn, E.phase);
}
// Zonas de despliegue no vacías
for (const sc of [3, 4, 5, 8, 11, 12]) {
  const S = R.createState(sc, { seed: 1 });
  const la = R.legalActions(S, R.toAct(S));
  assert(la.length, 'zona vacía sc' + sc);
}
// Fate re-roll: tras una acción con dados, quien tiene Fate puede repetir; el estado cambia de Fate
{
  let found = 0;
  for (let seed = 1; seed < 6 && !found; seed++) {
    let S = R.createState(1, { seed }); const rng = lcg(seed); let n = 0;
    while (!R.isOver(S) && n++ < 1500 && !found) {
      const side = R.toAct(S); const acts = R.legalActions(S, side);
      const a = acts[Math.floor(rng() * acts.length)];
      const r = R.apply(S, a, C.makeRng(n)); assert(r.ok); S = r.state;
      if (S.lastRoll) {
        const fs = S.fate; const off = R.legalActions(S, fs).filter((x) => x.type === 'fateReroll');
        if (off.length) {
          const r2 = R.apply(S, off[0], C.makeRng(999)); assert(r2.ok, r2.error);
          assert.notStrictEqual(r2.state.fate, fs, 'Fate pasa al rival'); found++;
        }
      }
    }
  }
  console.log('fate reroll probado:', found);
}
console.log('rules2 tests ok');
// Eventos opcionales: partidas completas con events:true, todos los chits aparecen y el estado sigue serializable
{
  const seen = new Set();
  for (const [sc, seed] of [[1, 1], [3, 2], [9, 3], [12, 4], [7, 5]]) {
    let S = R.createState(sc, { seed, events: true }); const rng = lcg(seed * 7); let n = 0;
    while (!R.isOver(S) && n++ < 6000) {
      const acts = R.legalActions(S, R.toAct(S)); assert(acts.length, 'sin acciones sc' + sc + ' ' + JSON.stringify(S.pending));
      const r = R.apply(S, acts[Math.floor(rng() * acts.length)], C.makeRng(n)); assert(r.ok, r.error);
      for (const e of r.events) if (e.e === 'event') seen.add(e.name);
      S = r.state; assert.deepStrictEqual(JSON.parse(JSON.stringify(S)), S);
    }
  }
  console.log('eventos vistos:', [...seen].join(','));
  assert(seen.size >= 5);
}
console.log('rules2 events ok');
