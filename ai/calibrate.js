'use strict';
// Equilibrio de bandos por nivel: para cada escenario, mide la partida espejo (mismo nivel en ambos bandos) y, si un bando domina,
// busca la probabilidad p de "despiste" (jugada legal al azar) del bando favorecido que deja la partida espejo cerca del 50%.
// uso: node ai/calibrate.js <nivel easy|medium> "<escenarios>" <salida.json> [partidas por punto=20] [semilla base]
const fs = require('fs');
const R = require('../engine/rules'), C = require('../engine/core'), AI = require('./ai');
const level = process.argv[2] || 'medium', scs = (process.argv[3] || '0,1,2,3,4,5,6,7,8,9,10,11,12,13').split(',').map(Number);
const out = process.argv[4] || '/tmp/cal_' + level + '.json', N = +(process.argv[5] || 20), base = +(process.argv[6] || 700000);
function play(sc, seed, pUS, pGE) {
  let S = R.createState(sc, { seed }); const rng = C.makeRng(seed * 7919 + 13); let steps = 0; const hp = { US: pUS, GE: pGE };
  while (S.phase !== 'over' && steps < 7000) { const side = R.toAct(S); const a = AI.choose(S, side, level, rng, { handicap: hp[side] }); S = R.apply(S, a, rng, { validate: false }).state; steps++; }
  return S.phase === 'over' && S.result ? S.result.winner : null;
}
function usRate(sc, pUS, pGE, k) { let w = 0, n = 0; for (let i = 0; i < N; i++) { const win = play(sc, base + k * 1000 + i, pUS, pGE); if (win) { n++; if (win === 'US') w++; } } return n ? w / n : 0.5; }
const res = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : {};
for (const sc of scs) {
  if (res[sc]) continue; const t0 = Date.now();
  const r0 = usRate(sc, 0, 0, 0); const fav = r0 >= 0.5 ? 'US' : 'GE'; const log = [{ p: 0, us: r0 }];
  let p = 0;
  if (Math.abs(r0 - 0.5) > 0.12) {
    let lo = 0, hi = 0.7; // p del bando favorecido
    for (let it = 0; it < 4; it++) {
      const m = (lo + hi) / 2, r = usRate(sc, fav === 'US' ? m : 0, fav === 'GE' ? m : 0, it + 1); log.push({ p: m, us: r });
      const favRate = fav === 'US' ? r : 1 - r;
      if (favRate > 0.5) lo = m; else hi = m;
    }
    // elige el punto probado más cercano a 50%
    p = log.reduce((b, x) => (Math.abs(x.us - 0.5) < Math.abs(b.us - 0.5) ? x : b)).p;
  }
  res[sc] = { fav, p: +p.toFixed(3), log }; fs.writeFileSync(out, JSON.stringify(res, null, 1));
  console.log(`s${sc} ${level}: espejo US ${(r0 * 100).toFixed(0)}% -> favorece ${fav}, p=${p.toFixed(3)} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
}
