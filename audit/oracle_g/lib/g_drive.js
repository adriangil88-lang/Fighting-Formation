'use strict';
// Conductor de partidas dirigidas para G: construye un estado (createState + colocación automática + retoques) y lo juega con una política guionizada,
// pasando CADA transición por los mismos módulos checks/*.js que las campañas (así los escenarios raros se juzgan con las mismas reglas).
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..', '..');
const R = require(ROOT + '/engine/rules'), C = require(ROOT + '/engine/core'), AI = require(ROOT + '/ai/ai');
const V = {}, checked = {}, skipped = {}; let tag = '';
const ctx = { viol(id, msg) { const o = V[id] = V[id] || { n: 0, ex: [] }; o.n++; if (o.ex.length < 6) o.ex.push(`[${tag}] ${msg}`); }, ok(id) { checked[id] = (checked[id] || 0) + 1; }, skip(id, why) { skipped[id] = (skipped[id] || 0) + 1; }, clone: (x) => JSON.parse(JSON.stringify(x)) };
const dir = path.join(__dirname, '..', 'checks');
const MODS = fs.readdirSync(dir).filter((f) => f.endsWith('.js') && !/^GL\.js$/.test(f)).sort().map((f) => require(path.join(dir, f)));
/** S: estado ya preparado. pol(S, side, la) -> acción | null (null = política aleatoria). opts: {sc, seed, max, tag} */
function drive(S, pol, opts) {
  tag = opts.tag || 'dir'; const sc = S.scenario, seed = opts.seed || 1; const rng = C.makeRng(seed * 31 + 7), rA = C.makeRng(seed * 71 + 3); let n = 0;
  for (const m of MODS) if (m.init) m.init(ctx, S, { sc, seed, evOn: false, fresh: opts.fresh });
  while (S.phase !== 'over' && n < (opts.max || 200) && !(opts.stop && opts.stop(S))) {
    const side = R.toAct(S); const la = R.legalActions(S, side).filter((a) => a.type !== 'fateReroll'); if (!la.length) break;
    const a = pol(S, side, la) || la[Math.floor(rng() * la.length)];
    const r = R.apply(S, a, rA, { validate: true }); if (!r.ok) { ctx.viol('G.HARNESS', 'apply rechaza ' + R.canon(a).slice(0, 80)); break; }
    const t = { prev: S, action: a, rawPrev: S, rawAction: a, reroll: false, next: r.state, events: r.events, side, n, sc, seed, evOn: false, mid: !!(r.state.pending && r.state.pending.type === 'flakPick') };
    for (const m of MODS) if (m.step) m.step(ctx, t);
    S = r.state; n++;
    if (process.env.G_BAIL && Object.keys(V).length) { console.log('G_BAIL: violación, salgo'); process.exit(1); }
  }
  return { S, n };
}
/** estado en fase de juego: crea, coloca con IA easy y devuelve */
function playable(sc, seed) {
  let S = R.createState(sc, { seed }); const rng = C.makeRng(seed + 5); let n = 0;
  while (S.phase === 'placement' && n++ < 2000) S = R.apply(S, AI.choose(S, R.toAct(S), 'easy', rng, {}), C.makeRng(1), { validate: true }).state;
  return S;
}
module.exports = { R, C, ctx, V, checked, skipped, drive, playable, MODS, report() { const ids = Object.keys(V).sort(); for (const id of ids) { console.log('✗ ' + id + ': ' + V[id].n); for (const e of V[id].ex) console.log('    ' + e); } return ids.length; } };
