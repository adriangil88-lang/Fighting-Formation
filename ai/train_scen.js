#!/usr/bin/env node
'use strict';
// Ajuste por escenario/bando de parámetros del prior (ES antitética, números aleatorios comunes) -> weights.json:scen["<sc>:<bando>"].
//   node ai/train_scen.js --sc 1,7,11 --side US [--minutes 40] [--pop 6] [--games 4] [--sigma 0.3] [--workers 2] [--opp random|medium] [--valSeeds 6] [--keys a,b,c]
// * Un único vector de ajustes compartido por todos los escenarios del grupo (generaliza mejor que uno por escenario).
// * Fitness: 0.5·victoria + 0.5·valoración final, `games` partidas por escenario del grupo (mismas para todos los candidatos en una generación).
// * Validación FIJA (semillas 30000+): se guarda sólo si el z pareado de θ frente al ajuste actual supera 1,28 (una cola, ~90%).
const fs = require('fs'); const path = require('path');
const AI = require('./ai'); const P = require('./pool');
const DIR = __dirname; const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const SC = arg('sc', '1,7,11').split(',').map(Number), SIDE = arg('side', 'US'), MIN = +arg('minutes', 40), POP = +arg('pop', 6), GAMES = +arg('games', 4);
const SIGMA = +arg('sigma', 0.3), NW = +arg('workers', 2), OPP = arg('opp', 'random'), VAL_SEEDS = +arg('valSeeds', 6), VAL_EVERY = +arg('valEvery', 4);
const KEYS = arg('keys', 'wPath,wExpoTo,wTakeGoal,wHold,wRush,wEV,wCoverTo,wBegin,wActMove,wActFire,wEnemyGain,wAct,wStack,wMeleeEnter,wMoveNeed,wFireNeed,wObjTarget,wRng').split(',');
const FILE = path.join(DIR, 'weights.json'); const t0 = Date.now(); const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s]`, ...a);
function lcg(seed) { let a = seed >>> 0; return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; }; }
function gauss(r) { let u = 0; for (let i = 0; i < 6; i++) u += r(); return (u - 3) / 0.7071; }
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
function pairedZ(a, b) { const d = a.map((x, i) => x - b[i]); const m = mean(d); const v = d.reduce((x, y) => x + (y - m) * (y - m), 0) / (d.length - 1); return m / Math.sqrt(v / d.length + 1e-12); }
const opp = () => (OPP === 'random' ? { level: 'random' } : { level: OPP });
function withScen(base, ov) { const w = JSON.parse(JSON.stringify(base)); w.scen = w.scen || {}; for (const sc of SC) w.scen[sc + ':' + SIDE] = Object.assign({}, w.scen[sc + ':' + SIDE] || {}, ov); return w; }
const asOv = (th) => { const o = {}; KEYS.forEach((k, i) => { o[k] = th[i]; }); return o; };
function save(w) {
  w.version = (w.version || 0) + 1; w.trainedAt = new Date().toISOString();
  fs.mkdirSync(path.join(DIR, 'weights_history'), { recursive: true });
  const j = JSON.stringify(w, null, 1); fs.writeFileSync(FILE, j); fs.writeFileSync(path.join(DIR, 'weights_history', `v${w.version}.json`), j);
  fs.writeFileSync(path.join(DIR, 'weights.js'), `// generado por ai/train.js / train_scen.js (v${w.version}). Cargar antes de ai.js en el navegador.\n(typeof window !== 'undefined' ? window : globalThis).FFAI_WEIGHTS = ${JSON.stringify(w)};\n`);
}
async function evalGames(w, games) { return Promise.all(games.map((g) => P.run({ a: { level: 'medium', weights: w }, b: opp(), sc: g.sc, side: SIDE, seed: g.seed, maxSteps: 6000 }))); }
(async () => {
  P.init(NW);
  let champ = AI.normW(JSON.parse(fs.readFileSync(FILE, 'utf8')));
  const cur = Object.assign({}, champ.prior, (champ.scen && champ.scen[SC[0] + ':' + SIDE]) || {});
  let theta = KEYS.map((k) => cur[k]); const scale = theta.map((x) => Math.max(0.4, Math.abs(x)));
  const valGames = []; for (let s = 0; s < VAL_SEEDS; s++) for (const sc of SC) valGames.push({ sc, seed: 30000 + s * 101 + sc });
  let champRes = (await evalGames(champ, valGames)).map((r) => r.win); let champW = champ;
  log(`ajuste actual (${SC} ${SIDE}) en validación: ${(mean(champRes) * 100).toFixed(1)}% (${champRes.length} partidas) vs ${OPP}`);
  const rr = lcg(Date.now() & 0xffffff); const deadline = t0 + MIN * 60000; let gen = 0, since = 0;
  while (Date.now() < deadline - 120000) {
    gen++;
    const eps = []; for (let i = 0; i < POP / 2; i++) eps.push(theta.map((_, j) => gauss(rr) * SIGMA * scale[j]));
    const cands = [theta.slice()]; for (const e of eps) { cands.push(theta.map((x, j) => x + e[j])); cands.push(theta.map((x, j) => x - e[j])); }
    const games = []; for (let g = 0; g < GAMES; g++) for (const sc of SC) games.push({ sc, seed: 1000 + Math.floor(rr() * 1e6) });
    const res = await Promise.all(cands.map((c) => evalGames(withScen(champW, asOv(c)), games)));
    const fit = res.map((rs) => mean(rs.map((r) => r.score))), winr = res.map((rs) => mean(rs.map((r) => r.win)));
    const err = res.flat().find((r) => r.err); if (err) log('ERROR', err.err);
    const idx = cands.map((_, i) => i).slice(1).sort((a, b) => fit[a] - fit[b]);
    const util = new Array(cands.length).fill(0); idx.forEach((i, r) => { util[i] = r / (idx.length - 1) - 0.5; });
    const step = new Array(theta.length).fill(0);
    for (let k = 0; k < eps.length; k++) { const up = util[1 + 2 * k], dn = util[2 + 2 * k]; for (let j = 0; j < theta.length; j++) step[j] += (up - dn) * eps[k][j]; }
    theta = theta.map((x, j) => x + (1.0 / (POP / 2)) * step[j]);
    log(`gen ${gen}: base ${fit[0].toFixed(3)} (win ${winr[0].toFixed(2)}) best ${Math.max(...fit.slice(1)).toFixed(3)} (win ${Math.max(...winr.slice(1)).toFixed(2)})`);
    if (++since >= VAL_EVERY || Date.now() > deadline - 400000) {
      since = 0; const wT = withScen(champW, asOv(theta)); const v = (await evalGames(wT, valGames)).map((r) => r.win); const z = pairedZ(v, champRes);
      const ok = z > 1.28; log(`validación θ gen ${gen}: ${(mean(v) * 100).toFixed(1)}% vs actual ${(mean(champRes) * 100).toFixed(1)}%  z=${z.toFixed(2)} ${ok ? '-> GUARDADO' : '(no significativo)'}`);
      if (ok) { save(wT); champW = AI.normW(wT); champRes = v; }
    }
  }
  log('listo'); P.close(); process.exit(0);
})();
