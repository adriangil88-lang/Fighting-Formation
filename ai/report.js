#!/usr/bin/env node
'use strict';
// Torneo de validación -> ai/REPORT.md.   node ai/report.js [--seeds 3] [--hardTime 300] [--hardSeeds 3] [--workers 2] [--seedBase 40000] [--only easy,medium,hard]
// Cada enfrentamiento: 14 escenarios × 2 bandos (A y B intercambiados) × seeds semillas  (>= 60 partidas con seeds >= 3: 84).
// Ganador = S.result.winner del motor (VP finales / victoria por escenario). Empate por límite de pasos = 0,5.
const fs = require('fs'); const path = require('path');
const P = require('./pool'); const AI = require('./ai');
const DIR = __dirname; const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const SEEDS = +arg('seeds', 3), HSEEDS = +arg('hardSeeds', 3), HT = +arg('hardTime', 300), NW = +arg('workers', 2), SB = +arg('seedBase', 40000);
const ONLY = arg('only', 'easy,medium,hard').split(',');
const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
function wilson(p, n) { const z = 1.96, d = 1 + z * z / n, c = p + z * z / (2 * n), s = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [(c - s) / d, (c + s) / d]; }
async function match(name, a, b, seeds) {
  const jobs = []; const meta = [];
  for (let s = 0; s < seeds; s++) for (const sc of ALL) for (const side of ['US', 'GE']) { jobs.push(P.run({ a, b, sc, side, seed: SB + s * 101 + sc, maxSteps: 6000 })); meta.push({ sc, side }); }
  const rs = await Promise.all(jobs); const n = rs.length, w = rs.reduce((x, r) => x + r.win, 0), p = w / n;
  const per = {}; ALL.forEach((sc) => { per[sc] = { US: 0, GE: 0 }; }); meta.forEach((m, i) => { per[m.sc][m.side] += rs[i].win; });
  const bySide = { US: 0, GE: 0 }; meta.forEach((m, i) => { bySide[m.side] += rs[i].win; });
  const r = { name, n, wins: w, p, ci: wilson(p, n), unfinished: rs.filter((x) => x.ended === false).length, errs: rs.filter((x) => x.err).length, per, seeds, bySide, msPerGame: rs.reduce((x, y) => x + y.ms, 0) / n };
  console.log(`${name}: ${(p * 100).toFixed(1)}% (${w}/${n}) IC ${(r.ci[0] * 100).toFixed(0)}-${(r.ci[1] * 100).toFixed(0)}`);
  return r;
}
(async () => {
  P.init(NW); const W = AI.getWeights(); const v = W.version; const t0 = Date.now(); const hist = [];
  const L = (level, opts) => ({ level, weights: W, opts });
  if (ONLY.includes('easy')) { hist.push(await match('easy vs random', L('easy'), { level: 'random' }, SEEDS)); }
  if (ONLY.includes('medium')) { hist.push(await match('medium vs random', L('medium'), { level: 'random' }, SEEDS)); hist.push(await match('medium vs easy', L('medium'), L('easy'), SEEDS)); }
  if (ONLY.includes('hard')) { hist.push(await match(`hard (${HT} ms/decisión) vs random`, L('hard', { timeMs: HT }), { level: 'random' }, HSEEDS)); hist.push(await match(`hard (${HT} ms/decisión) vs medium`, L('hard', { timeMs: HT }), L('medium'), HSEEDS)); }
  const out = path.join(DIR, 'report_data.json'); let prev = []; try { prev = JSON.parse(fs.readFileSync(out, 'utf8')).results || []; } catch (e) { /* nuevo */ }
  const names = new Set(hist.map((h) => h.name)); const all = prev.filter((h) => !names.has(h.name)).concat(hist);
  fs.writeFileSync(out, JSON.stringify({ version: v, generated: new Date().toISOString(), seedBase: SB, results: all }, null, 1));
  console.log('datos guardados en report_data.json (' + ((Date.now() - t0) / 60000).toFixed(1) + ' min)');
  P.close(); process.exit(0);
})();
