#!/usr/bin/env node
'use strict';
// Ajuste supervisado de la función de evaluación de hard: regresión logística del resultado final de la partida sobre las características
// de estados muestreados en partidas medium-vs-medium / medium-vs-easy (semillas 70000+, disjuntas de la validación 50000+).
//   node ai/value_fit.js gen --games 168 --out data.json [--workers 2] [--every 6]
//   node ai/value_fit.js fit data.json [--l2 0.02] [--out weights_value.json]
const fs = require('fs'), cp = require('child_process');
const argv = process.argv.slice(2); const mode = argv[0];
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
if (mode === 'worker') {
  const R = require('../engine/rules'), C = require('../engine/core'), AI = require('./ai');
  process.on('message', (t) => {
    if (t.exit) process.exit(0);
    const rng = C.makeRng(t.seed * 7919 + 13); let S = R.createState(t.sc, { seed: t.seed }); const rows = []; let steps = 0;
    const lv = { US: t.us, GE: t.ge };
    while (S.phase !== 'over' && steps < 6000) {
      const side = R.toAct(S); const a = AI.choose(S, side, lv[side], rng, { history: H });
      if (steps % t.every === 0 && S.phase === 'play') rows.push({ sc: t.sc, g: t.seed, turn: S.turn, f: { US: AI.features(S, 'US'), GE: AI.features(S, 'GE') } });
      const r = R.apply(S, a, rng, { validate: false }); if (!r.ok) break; S = r.state; steps++;
    }
    const w = S.phase === 'over' && S.result ? S.result.winner : null;
    process.send({ id: t.id, out: w ? rows.map((r) => Object.assign(r, { w })) : [] });
  });
  const H = {};
  process.send({ ready: true });
} else if (mode === 'gen') {
  const N = +arg('games', 168), NW = +arg('workers', 2), every = +arg('every', 6); const ws = [], q = []; const res = []; let pend = 0, ids = 0; let done;
  const jobs = []; const mix = process.env.VMIX ? [['medium', 'medium'], ['medium', 'medium'], ['medium', 'medium'], ['medium', 'medium']] : [['medium', 'medium'], ['medium', 'medium'], ['medium', 'easy'], ['easy', 'medium']];
  for (let i = 0; i < N; i++) { const sc = i % 14, m = mix[Math.floor(i / 14) % 4]; jobs.push({ sc, seed: +arg('seedBase', 70000) + i * 13 + sc, us: m[0], ge: m[1], every }); }
  const pump = () => { for (const w of ws) if (w.ready && !w.busy && jobs.length) { w.busy = true; pend++; w.send(jobs.shift()); } if (!pend && !jobs.length) done(); };
  for (let i = 0; i < NW; i++) { const w = cp.fork(__filename, ['worker']); w.on('message', (m) => { if (m.ready) { w.ready = true; return pump(); } w.busy = false; pend--; res.push(...m.out); process.stderr.write('.'); pump(); }); ws.push(w); }
  new Promise((r) => { done = r; }).then(() => { fs.writeFileSync(arg('out', 'value_data.json'), JSON.stringify(res)); console.log('\nmuestras', res.length); ws.forEach((w) => w.send({ exit: true })); process.exit(0); });
} else if (mode === 'fit') {
  const AI = require('./ai'); const FE = AI.FEATS; const rows = JSON.parse(fs.readFileSync(argv[1], 'utf8')); const l2 = +arg('l2', 0.02);
  // conjuntos: partición por partida no disponible => por escenario/turno alternando bloques (hold-out 20% por semilla implícita: índice de bloque)
  const X = [], Y = [], G = [];
  rows.forEach((r, i) => { for (const s of ['US', 'GE']) { X.push(r.f[s]); Y.push(r.w === s ? 1 : 0); G.push(Math.floor(i / 40) % 5); } });
  const D = FE.length; const fit = (train) => {
    const w = new Array(D).fill(0), g = new Array(D), m = new Array(D).fill(0), v = new Array(D).fill(0);
    for (let it = 1; it <= 1500; it++) {
      g.fill(0); let n = 0;
      for (let i = 0; i < X.length; i++) { if (!train(i)) continue; let z = 0; for (let k = 0; k < D; k++) z += w[k] * X[i][k]; const p = (1 + Math.tanh(z)) / 2; const d = (p - Y[i]) * (1 - Math.tanh(z) ** 2) / (p * (1 - p) + 1e-9) * 0.5 * 2; for (let k = 0; k < D; k++) g[k] += d * X[i][k]; n++; }
      for (let k = 0; k < D; k++) { g[k] = g[k] / n + l2 * w[k]; m[k] = 0.9 * m[k] + 0.1 * g[k]; v[k] = 0.999 * v[k] + 0.001 * g[k] * g[k]; w[k] -= 0.05 * (m[k] / (1 - 0.9 ** it)) / (Math.sqrt(v[k] / (1 - 0.999 ** it)) + 1e-8); }
    }
    return w;
  };
  const loss = (w, sel) => { let L = 0, n = 0, acc = 0; for (let i = 0; i < X.length; i++) { if (!sel(i)) continue; let z = 0; for (let k = 0; k < D; k++) z += w[k] * X[i][k]; const p = Math.min(1 - 1e-6, Math.max(1e-6, (1 + Math.tanh(z)) / 2)); L -= Y[i] ? Math.log(p) : Math.log(1 - p); acc += (p > 0.5) === !!Y[i] ? 1 : 0; n++; } return [L / n, acc / n]; };
  const cur = AI.getWeights(); const wc = FE.map((f) => 0.5 * (cur.evalW.US[f] + cur.evalW.GE[f]));
  let hl = 0, hc = 0, ha = 0, hca = 0, hn = 0;
  for (let b = 0; b < 5; b++) { const w = fit((i) => G[i] !== b); const a = loss(w, (i) => G[i] === b), c = loss(wc, (i) => G[i] === b); hl += a[0]; ha += a[1]; hc += c[0]; hca += c[1]; hn++; }
  console.log(`CV 5 bloques: ajustado logloss ${(hl / hn).toFixed(4)} acc ${(ha / hn).toFixed(3)} | actuales logloss ${(hc / hn).toFixed(4)} acc ${(hca / hn).toFixed(3)} | n=${X.length}`);
  const w = fit(() => true); const o = {}; FE.forEach((f, k) => { o[f] = +w[k].toFixed(3); }); console.log(JSON.stringify(o)); console.log(JSON.stringify(Object.fromEntries(FE.map((f, k) => [f, +wc[k].toFixed(3)]))));
  if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify(o, null, 1));
}

if (mode === 'fit2') {
  // valor por escenario/bando: w(sc,side) = global + delta(sc,side) (L2 fuerte sobre delta); hold-out por partida (hash de la semilla)
  const AI = require('./ai'); const FE = AI.FEATS; const D = FE.length;
  const rows = JSON.parse(fs.readFileSync(argv[1], 'utf8')); const l2 = +arg('l2', 0.02), l2d = +arg('l2d', 0.3), ITER = +arg('iter', 1500);
  const X = [], Y = [], K = [], G = [];
  for (const r of rows) for (const s of ['US', 'GE']) { X.push(r.f[s]); Y.push(r.w === s ? 1 : 0); K.push(r.sc * 2 + (s === 'US' ? 0 : 1)); G.push((r.g * 2654435761 >>> 0) % 5); }
  const fit = (train) => {
    const wg = new Array(D).fill(0), dl = Array.from({ length: 28 }, () => new Array(D).fill(0));
    const P = [wg].concat(dl), m = P.map(() => new Array(D).fill(0)), v = P.map(() => new Array(D).fill(0));
    for (let it = 1; it <= ITER; it++) {
      const g = P.map(() => new Array(D).fill(0)); let n = 0;
      for (let i = 0; i < X.length; i++) {
        if (!train(i)) continue; const d = dl[K[i]]; let z = 0; for (let k = 0; k < D; k++) z += (wg[k] + d[k]) * X[i][k];
        const t = Math.tanh(z), p = (1 + t) / 2; const c = (p - Y[i]) * (1 - t * t) / (p * (1 - p) + 1e-9);
        for (let k = 0; k < D; k++) { g[0][k] += c * X[i][k]; g[1 + K[i]][k] += c * X[i][k]; } n++;
      }
      for (let j = 0; j < P.length; j++) for (let k = 0; k < D; k++) {
        const gg = g[j][k] / n * (j ? 1 : 1) + (j ? l2d : l2) * P[j][k] / (j ? 28 : 1); m[j][k] = 0.9 * m[j][k] + 0.1 * gg; v[j][k] = 0.999 * v[j][k] + 0.001 * gg * gg;
        P[j][k] -= 0.05 * (m[j][k] / (1 - 0.9 ** it)) / (Math.sqrt(v[j][k] / (1 - 0.999 ** it)) + 1e-8);
      }
    }
    return { wg, dl };
  };
  const loss = (f, sel, useSc) => { let L = 0, n = 0, acc = 0; for (let i = 0; i < X.length; i++) { if (!sel(i)) continue; let z = 0; for (let k = 0; k < D; k++) z += (f.wg[k] + (useSc ? f.dl[K[i]][k] : 0)) * X[i][k]; const p = Math.min(1 - 1e-6, Math.max(1e-6, (1 + Math.tanh(z)) / 2)); L -= Y[i] ? Math.log(p) : Math.log(1 - p); acc += (p > 0.5) === !!Y[i] ? 1 : 0; n++; } return [L / n, acc / n]; };
  const cur = AI.getWeights(); const wc = FE.map((f) => 0.5 * (cur.evalW.US[f] + cur.evalW.GE[f]));
  let a = [0, 0], b = [0, 0], c = [0, 0];
  for (let h = 0; h < 5; h++) { const f = fit((i) => G[i] !== h); const r1 = loss(f, (i) => G[i] === h, true), r2 = loss(f, (i) => G[i] === h, false), r3 = loss({ wg: wc }, (i) => G[i] === h, false); a[0] += r1[0] / 5; a[1] += r1[1] / 5; b[0] += r2[0] / 5; b[1] += r2[1] / 5; c[0] += r3[0] / 5; c[1] += r3[1] / 5; }
  console.log(`CV5 por partida: valor por escenario/bando logloss ${a[0].toFixed(4)} acc ${a[1].toFixed(3)} | global ajustado ${b[0].toFixed(4)} / ${b[1].toFixed(3)} | actual ${c[0].toFixed(4)} / ${c[1].toFixed(3)} | n=${X.length}`);
  const f = fit(() => true); const out = { global: {}, sc: {} }; FE.forEach((n, k) => { out.global[n] = +f.wg[k].toFixed(3); });
  for (let q = 0; q < 28; q++) { const o = {}; FE.forEach((n, k) => { o[n] = +(f.wg[k] + f.dl[q][k]).toFixed(3); }); out.sc[Math.floor(q / 2) + ':' + (q % 2 ? 'GE' : 'US')] = o; }
  if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify(out, null, 1)); console.log(JSON.stringify(out.global));
}
