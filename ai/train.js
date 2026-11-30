#!/usr/bin/env node
'use strict';
// Entrenamiento por estrategias evolutivas (ES antitética, utilidades por rango) con auto-juego en paralelo.
//   node ai/train.js [--minutes 60] [--pop 8] [--games 14] [--sigma 0.12] [--workers 2] [--level medium] [--valEvery 6] [--valSeeds 3]
//        [--keys regex] [--opp random|champion] [--out ai/weights.json]
// * Fitness de un candidato: partidas contra el rival (por defecto random, que es la referencia del objetivo) con las MISMAS
//   partidas (escenario, bando, semilla) para todos los candidatos (números aleatorios comunes): 0.5·victoria + 0.5·valoración final suave.
// * Validación: conjunto FIJO (semillas 9000+, todos los escenarios, ambos bandos). Se guarda θ sólo si mejora al campeón en la
//   MISMA validación con significación (prueba z pareada unilateral 90%) -> weights.json, weights.js, weights_history/vN.json.
const fs = require('fs'); const path = require('path');
const AI = require('./ai'); const P = require('./pool');
const DIR = __dirname; const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const MIN = +arg('minutes', 60), POP = +arg('pop', 8), GAMES = +arg('games', 14), SIGMA = +arg('sigma', 0.12), NW = +arg('workers', 2);
const VAL_BASE = +arg('valBase', 30000); const LEVEL = arg('level', 'medium'), VAL_EVERY = +arg('valEvery', 6), VAL_SEEDS = +arg('valSeeds', 3), OPP = arg('opp', 'random');
const KEYS = new RegExp(arg('keys', '^(?!t_(deploy|hide|placeMarker|placeConcealed|skipPlacement|sniper|placeMines|abandon|pivot|insideCrater|exit|smoke)|o_(Sniper|Battalion|Regiment|Division))'));
const OUT = arg('out', path.join(DIR, 'weights.json')); const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
const t0 = Date.now(); const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s]`, ...a);
function lcg(seed) { let a = seed >>> 0; return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; }; }
function gauss(r) { let u = 0; for (let i = 0; i < 6; i++) u += r(); return (u - 3) / 0.7071; }
const names = (() => { const o = []; for (const s of ['US', 'GE']) for (const f of AI.FEATS) o.push('e.' + s + '.' + f); for (const k of Object.keys(AI.DEF_PRIOR)) o.push('p.' + k); return o; })();
function save(w, extra) {
  fs.mkdirSync(path.join(DIR, 'weights_history'), { recursive: true });
  const j = JSON.stringify(w, null, 1);
  fs.writeFileSync(OUT, j); fs.writeFileSync(path.join(DIR, 'weights_history', `v${w.version}.json`), j);
  if (OUT === path.join(DIR, 'weights.json')) fs.writeFileSync(path.join(DIR, 'weights.js'), `// generado por ai/train.js (v${w.version}). Cargar antes de ai.js en el navegador.\n(typeof window !== 'undefined' ? window : globalThis).FFAI_WEIGHTS = ${JSON.stringify(w)};\n`);
  if (extra) fs.writeFileSync(path.join(DIR, 'weights_history', `v${w.version}.val.json`), JSON.stringify(extra));
}
const opp = () => (OPP === 'random' ? { level: 'random' } : null);
async function validate(vec, base) {
  const w = AI.unflatten(vec, base); const jobs = [];
  for (let s = 0; s < VAL_SEEDS; s++) for (const sc of ALL) for (const side of ['US', 'GE']) jobs.push(P.run({ a: { level: LEVEL, weights: w }, b: opp(), sc, side, seed: VAL_BASE + s * 101 + sc, maxSteps: 6000 }));
  const rs = await Promise.all(jobs); return rs.map((r) => r.win);
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
function pairedZ(a, b) { const d = a.map((x, i) => x - b[i]); const m = mean(d); const v = d.reduce((x, y) => x + (y - m) * (y - m), 0) / (d.length - 1); return m / Math.sqrt(v / d.length + 1e-12); }
(async () => {
  P.init(NW);
  let champ = AI.normW(fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : null);
  const valFile = path.join(DIR, 'weights_history', `v${champ.version}.val.json`);
  let champVal = fs.existsSync(valFile) ? JSON.parse(fs.readFileSync(valFile, 'utf8')) : null;
  if (!champVal || champVal.length !== VAL_SEEDS * 28) { log('validando campeón v' + champ.version + '...'); champVal = await validate(AI.flatten(champ), champ); fs.mkdirSync(path.join(DIR, 'weights_history'), { recursive: true }); fs.writeFileSync(valFile, JSON.stringify(champVal)); }
  log(`campeón v${champ.version}: validación ${(mean(champVal) * 100).toFixed(1)}% (${champVal.length} partidas)`);
  let theta = AI.flatten(champ); const n = theta.length;
  const scale = AI.flatten(AI.defaultWeights()).map((x) => Math.max(0.4, Math.abs(x)));
  const active = names.map((nm) => nm.startsWith('e.') || KEYS.test(nm.slice(2)));
  const rr = lcg(Date.now() & 0xffffff); const hist = fs.existsSync(path.join(DIR, 'train_log.json')) ? JSON.parse(fs.readFileSync(path.join(DIR, 'train_log.json'), 'utf8')) : { runs: [], promotions: [], generations: [] };
  hist.runs.push({ start: new Date().toISOString(), minutes: MIN, pop: POP, games: GAMES, sigma: SIGMA, level: LEVEL, opp: OPP, from: champ.version });
  const deadline = t0 + MIN * 60000; let gen = 0, sinceVal = 0, best = { z: -9 };
  while (Date.now() < deadline - 150000) {
    gen++;
    const eps = []; for (let i = 0; i < POP / 2; i++) eps.push(theta.map((_, j) => (active[j] ? gauss(rr) * SIGMA * scale[j] : 0)));
    const cands = [theta.slice()]; for (const e of eps) { cands.push(theta.map((x, j) => x + e[j])); cands.push(theta.map((x, j) => x - e[j])); }
    const games = []; const combos = []; for (const sc of ALL) for (const side of ['US', 'GE']) combos.push({ sc, side });
    for (let g = 0; g < GAMES; g++) { const c = combos[Math.floor(rr() * combos.length)]; games.push({ sc: c.sc, side: c.side, seed: 1000 + Math.floor(rr() * 1e6) }); }
    const res = await Promise.all(cands.map((c) => { const w = AI.unflatten(c, champ); return Promise.all(games.map((g) => P.run({ a: { level: LEVEL, weights: w }, b: opp(), sc: g.sc, side: g.side, seed: g.seed, maxSteps: 6000 }))); }));
    const fit = res.map((rs) => mean(rs.map((r) => r.score))), winr = res.map((rs) => mean(rs.map((r) => r.win)));
    const err = res.flat().find((r) => r.err); if (err) log('ERROR', err.err);
    const idx = cands.map((_, i) => i).slice(1).sort((a, b) => fit[a] - fit[b]);
    const util = new Array(cands.length).fill(0); idx.forEach((i, r) => { util[i] = r / (idx.length - 1) - 0.5; });
    const step = new Array(n).fill(0);
    for (let k = 0; k < eps.length; k++) { const up = util[1 + 2 * k], dn = util[2 + 2 * k]; for (let j = 0; j < n; j++) step[j] += (up - dn) * eps[k][j]; }
    theta = theta.map((x, j) => x + (1.0 / (POP / 2)) * step[j]);
    hist.generations.push({ gen, base: +fit[0].toFixed(3), best: +Math.max(...fit.slice(1)).toFixed(3), baseWin: +winr[0].toFixed(3) });
    log(`gen ${gen}: base ${fit[0].toFixed(3)} (win ${winr[0].toFixed(2)}) best ${Math.max(...fit.slice(1)).toFixed(3)} (win ${Math.max(...winr.slice(1)).toFixed(2)}) mean ${mean(fit).toFixed(3)}`);
    if (++sinceVal >= VAL_EVERY || Date.now() > deadline - 400000) {
      sinceVal = 0; const v = await validate(theta, champ); const z = pairedZ(v, champVal); const ok = z > 1.28;
      log(`validación θ(gen ${gen}): ${(mean(v) * 100).toFixed(1)}% vs campeón v${champ.version} ${(mean(champVal) * 100).toFixed(1)}%  z=${z.toFixed(2)} ${ok ? '-> GUARDADO' : '(no significativo)'}`);
      hist.promotions.push({ gen, vs: champ.version, winRate: mean(v), champRate: mean(champVal), z, promoted: ok, games: v.length });
      if (ok) { champ = AI.unflatten(theta, champ); champ.version += 1; champ.trainedAt = new Date().toISOString(); champVal = v; save(champ, v); theta = AI.flatten(champ); }
      fs.writeFileSync(path.join(DIR, 'train_log.json'), JSON.stringify(hist, null, 1));
    }
  }
  fs.writeFileSync(path.join(DIR, 'train_log.json'), JSON.stringify(hist, null, 1));
  log('listo. versión', champ.version); P.close(); process.exit(0);
})();
