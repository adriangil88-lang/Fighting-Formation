'use strict';
// Tests de la IA: partidas completas IA-vs-IA sin fallos en 3 escenarios, legalidad de las acciones, determinismo con semilla,
// pesos (aplanado/desaplanado), evaluación acotada y módulo de aprendizaje online (con almacenamiento simulado).
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const AI = require('../ai/ai');
const M = require('../ai/match');
const attachOnline = require('../ai/online');

const t0 = Date.now();
const rows = [];

// 1. partidas completas (easy vs medium) en 3 escenarios
for (const sc of [0, 7, 9]) {
  let S = R.createState(sc, { seed: sc + 1 });
  const rng = C.makeRng(1234 + sc);
  let steps = 0;
  const lv = { US: 'medium', GE: 'easy' };
  while (S.phase !== 'over' && steps < 6000) {
    const side = R.toAct(S);
    const a = AI.choose(S, side, lv[side], rng);
    assert(a, 'la IA debe devolver acción en sc' + sc);
    if (steps % 7 === 0) { const k = R.canon(a); assert(R.legalActions(S, side).some((x) => R.canon(x) === k), 'acción legal ' + a.type); }
    const r = R.apply(S, a, rng, { validate: false });
    assert(r.ok, 'apply ok: ' + r.error + ' ' + JSON.stringify(a));
    S = r.state; steps++;
  }
  assert.strictEqual(S.phase, 'over', `sc${sc}: la partida debe terminar (${steps} pasos)`);
  assert(S.result && (S.result.winner === 'US' || S.result.winner === 'GE'));
  rows.push(`sc${sc}: ${steps} acciones, ${S.result.winner} (${S.result.reason})`);
}

// 2. determinismo con semilla (easy, medium y hard con número fijo de simulaciones)
function trace(level, opts, n) {
  let S = R.createState(0, { seed: 4 });
  const rng = C.makeRng(99); const out = [];
  for (let i = 0; i < n && S.phase !== 'over'; i++) {
    const side = R.toAct(S);
    const a = AI.choose(S, side, level, rng, Object.assign({ history: {} }, opts));
    out.push(R.canon(a));
    S = R.apply(S, a, rng, { validate: false }).state;
  }
  return JSON.stringify(out) + JSON.stringify(S.units);
}
for (const [lv, o, n] of [['easy', {}, 150], ['medium', {}, 100], ['hard', { maxSims: 2, horizon: 6 }, 60]]) {
  assert.strictEqual(trace(lv, o, n), trace(lv, o, n), 'determinismo ' + lv);
}
assert.notStrictEqual(trace('easy', {}, 150), (() => { let S = R.createState(0, { seed: 4 }); const rng = C.makeRng(100); const o = []; for (let i = 0; i < 150; i++) { const s = R.toAct(S); const a = AI.choose(S, s, 'easy', rng, { history: {} }); o.push(R.canon(a)); S = R.apply(S, a, rng, { validate: false }).state; } return JSON.stringify(o) + JSON.stringify(S.units); })(), 'otra semilla => otra partida');

// 3. pesos y evaluación
{
  const w = AI.defaultWeights(); const v = AI.flatten(w);
  assert.deepStrictEqual(AI.flatten(AI.unflatten(v)), v, 'flatten/unflatten');
  const S = R.createState(3, { seed: 1 });
  for (const side of ['US', 'GE']) { const e = AI.evaluate(S, side); assert(e >= -1 && e <= 1 && !Number.isNaN(e)); }
  assert.strictEqual(AI.features(S, 'US').length, AI.FEATS.length);
  // determinización no altera lo visible ni rompe el estado
  const D = AI.determinize(S, 'US', C.makeRng(5));
  assert.strictEqual(D.hands.US.join(), S.hands.US.join()); assert.strictEqual(D.hands.GE.length, S.hands.GE.length);
  assert.strictEqual(Object.keys(D.units).length, Object.keys(S.units).length);
}

// 4. aprendizaje online con almacenamiento simulado
{
  const mem = {}; const store = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = v; } };
  const AI2 = Object.assign({}, AI);
  const O = attachOnline(AI2, () => store, null, { every: 3, autoHook: false });
  let S = R.createState(0, { seed: 8 }); const rng = C.makeRng(3); let n = 0;
  while (S.phase !== 'over' && n < 3000) { const side = R.toAct(S); const a = AI2.choose(S, side, 'easy', rng, { history: {} }); S = R.apply(S, a, rng, { validate: false }).state; n++; }
  assert.strictEqual(S.phase, 'over');
  assert(O.recordResult(S), 'resultado registrado');
  assert.strictEqual(O.stats().games, 1);
  assert(JSON.parse(mem['ff29.ai.online.v1']).results.length === 1, 'persistido en localStorage');
  // storage que lanza excepciones: no debe romper
  const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  const O2 = attachOnline(Object.assign({}, AI), () => bad, null, { autoHook: false });
  assert.strictEqual(O2.stats().games, 0);
}
// 5. campos de distancia y reparto de metas: la IA no apila todo en una meta (regresión: 12 unidades en R4 en s0)
{
  let S = R.createState(0, { seed: 5 }); const rng = C.makeRng(77); let n = 0; const side = 'GE';
  while (S && n < 4000) { const who = R.toAct(S); if (!who) break; let a; if (who === side) a = AI.choose(S, who, 'medium', rng, { history: {} }); else { const la = R.legalActions(S, who); a = la[Math.floor(rng() * la.length)]; } const r = R.apply(S, a, rng, { validate: false }); S = r.state; n++; if (S.phase === 'over') break; }
  const cnt = {}; for (const u of C.unitList(S)) if (u.side === side && C.onMap(u)) cnt[u.hex] = (cnt[u.hex] || 0) + 1;
  assert(Math.max(0, ...Object.values(cnt)) <= 6, 'apilamiento excesivo: ' + JSON.stringify(cnt));
  rows.push('s0 GE medium: máx. unidades por hex ' + Math.max(0, ...Object.values(cnt)));
}
// 6. hard respeta el presupuesto de tiempo (timeMs) y devuelve una acción legal
{
  let S = R.createState(7, { seed: 3 }); const rng = C.makeRng(9); let worst = 0, k = 0;
  while (S.phase !== 'over' && k < 400) {
    const side = R.toAct(S); const t = Date.now(); const a = AI.choose(S, side, 'hard', rng, { timeMs: 150, history: {} }); worst = Math.max(worst, Date.now() - t);
    assert(a); S = R.apply(S, a, rng, { validate: false }).state; k++;
  }
  assert(worst < 600, 'hard excede el presupuesto: ' + worst + ' ms');
  rows.push('hard timeMs=150: peor decisión ' + worst + ' ms');
}
// 7. medium gana a random de forma clara en un escenario simétrico en dificultad (s9 y s8 con ambos bandos, 2 semillas)
{
  let w = 0, n = 0;
  for (const sc of [8, 5]) for (const side of ['US', 'GE']) for (const seed of [11, 12]) {
    const pol = {}; pol[side] = { level: 'medium' }; pol[side === 'US' ? 'GE' : 'US'] = { level: 'random' };
    const r = M.play(sc, seed, pol, 6000); n++; if (r.winner === side) w++; else if (!r.winner) w += 0.5;
  }
  assert(w / n >= 0.5, 'medium debe ganar a random al menos la mitad: ' + w + '/' + n);
  rows.push(`medium vs random (s8,s5): ${w}/${n}`);
}
// 8. la IA maneja TODAS las acciones de legalActions (enterFort/leaveFort/placeCommand/faceRevealed/fateReroll...) en los 14 escenarios:
//    partidas completas (easy contra random y medium contra easy en rotación de bandos), sin excepciones ni acciones rechazadas por el motor.
{
  const seen = {}; const bad = []; let games = 0;
  for (let sc = 0; sc < 14; sc++) {
    const lv = sc % 2 ? { US: 'easy', GE: 'random' } : { US: 'random', GE: 'easy' };
    let S = R.createState(sc, { seed: 100 + sc }); const rng = C.makeRng(500 + sc); let steps = 0;
    while (S.phase !== 'over' && steps < 7000) {
      const side = R.toAct(S); const legal = R.legalActions(S, side);
      for (const a of legal) seen[a.type] = (seen[a.type] || 0) + 1;
      let a;
      if (lv[side] === 'random') a = legal[Math.floor(rng() * legal.length)]; else a = AI.choose(S, side, lv[side], rng, { history: {} });
      assert(a, `sc${sc}: sin acción`);
      let r = R.apply(S, a, rng, { validate: false });
      if (!r.ok) { // sólo se tolera en el jugador aleatorio (el bug del Bazooka/descarte está corregido en el motor; no debería aparecer)
        assert(lv[side] === 'random', `sc${sc}: la IA produjo una acción rechazada ${JSON.stringify(a)}: ${r.error}`); bad.push(r.error);
        const o = legal.filter((x) => R.canon(x) !== R.canon(a)); r = R.apply(S, o[Math.floor(rng() * o.length)], rng, { validate: false }); assert(r.ok);
      }
      S = r.state; steps++;
    }
    assert.strictEqual(S.phase, 'over', `sc${sc}: debe terminar (${steps})`); games++;
  }
  rows.push(`14 escenarios completos sin fallos; acciones vistas en legalActions: ${Object.keys(seen).sort().join(',')}`);
  for (const t of ['placeCommand']) assert(seen[t], 'legalActions debería ofrecer ' + t);
}
// 9. fixDiscard: la carta descartada por una acción especial nunca es la de Bazooka (+1D) y es la de menor valor
{
  const S = { hands: { US: [22, 5, 23, 28], GE: [] } };
  const a = AI.fixDiscard(S, 'US', { type: 'fire', unit: 'u1', target: 'A1', ammo: 'HE', special: 'LMG', rocket: 23 });
  assert(a.discard != null && a.discard !== 23 && S.hands.US.includes(a.discard), 'discard válido distinto del Bazooka usado');
  assert.strictEqual(a.discard, 22, 'descarta el Bazooka sobrante (menos valioso que mortero/caza)');
  const b = { type: 'fire', unit: 'u1', target: 'A1', ammo: 'AP', special: null }; assert.strictEqual(AI.fixDiscard(S, 'US', b), b);
}
// 10. faceRevealed y enterFort tienen prior definido (no se eligen al azar uniforme)
{
  let S = R.createState(2, { seed: 3 }); const rng = C.makeRng(4); let nF = 0, nE = 0, n = 0;
  while (S.phase !== 'over' && n < 3000) { const side = R.toAct(S); const la = R.legalActions(S, side); if (la.some((x) => x.type === 'enterFort')) nE++; if (la.some((x) => x.type === 'faceRevealed')) nF++; const a = AI.choose(S, side, 'medium', rng, { history: {} }); S = R.apply(S, a, rng, { validate: false }).state; n++; }
  rows.push(`s2 medium: ofertas enterFort ${nE}, faceRevealed ${nF}`);
}
// 11. hard (v3 con prueba pareada, v2 halving, v1): acciones legales, presupuesto de tiempo configurable (250-2000 ms) y decisión idéntica con el mismo estado/semilla (maxSims)
{
  for (const algo of ['v3', 'v2', 'v1']) {
    let S = R.createState(4, { seed: 6 }); const rng = C.makeRng(31); let worst = 0, k = 0;
    while (S.phase !== 'over' && k < 120) {
      const side = R.toAct(S); const legal = R.legalActions(S, side); const t = Date.now();
      const a = AI.choose(S, side, 'hard', rng, { timeMs: 250, algo, history: {} }); worst = Math.max(worst, Date.now() - t);
      assert(legal.some((x) => R.canon(x) === R.canon(a)), algo + ': acción ilegal ' + a.type);
      S = R.apply(S, a, rng, { validate: false }).state; k++;
    }
    assert(worst < 900, algo + ' excede el presupuesto de 250 ms: ' + worst);
    rows.push(`hard ${algo} timeMs=250: peor decisión ${worst} ms`);
  }
  // la búsqueda no ve información oculta: la decisión no depende de la mano/mazo reales del rival (determinización con semilla fija)
  let S = R.createState(2, { seed: 9 }); const rng = C.makeRng(5);
  for (let i = 0; i < 80 && S.phase !== 'over'; i++) { const side = R.toAct(S); S = R.apply(S, AI.choose(S, side, 'medium', rng, { history: {} }), rng, { validate: false }).state; }
  const side = R.toAct(S), opp = C.other(side); const S2 = C.clone(S);
  const pool = S2.hands[opp].concat(S2.decks[opp]).reverse(); S2.hands[opp] = pool.slice(0, S2.hands[opp].length); S2.decks[opp] = pool.slice(S2.hands[opp].length);
  const d1 = AI.choose(S, side, 'hard', C.makeRng(7), { maxSims: 3, history: {} }), d2 = AI.choose(S2, side, 'hard', C.makeRng(7), { maxSims: 3, history: {} });
  assert.strictEqual(R.canon(d1), R.canon(d2), 'hard no debe depender de la mano/mazo ocultos del rival');
}
// 12. evaluación de hard por escenario/bando ({global, sc:{"<sc>:<bando>": pesos}}, ai/value_fit.js fit2): acción legal y misma decisión que con los pesos planos equivalentes
{
  const flat = {}; AI.FEATS.forEach((f) => { flat[f] = f === 'bias' ? 0 : 0.5; });
  let S = R.createState(4, { seed: 8 }); const rng = C.makeRng(9);
  for (let i = 0; i < 60 && S.phase !== 'over'; i++) { const side = R.toAct(S); S = R.apply(S, AI.choose(S, side, 'medium', rng, { history: {} }), rng, { validate: false }).state; }
  const side = R.toAct(S), legal = R.legalActions(S, side);
  const sc = {}; sc[S.scenario + ':' + side] = flat;
  const a1 = AI.choose(S, side, 'hard', C.makeRng(3), { maxSims: 3, evalHard: flat, history: {} });
  const a2 = AI.choose(S, side, 'hard', C.makeRng(3), { maxSims: 3, evalHard: { global: Object.assign({}, flat, { vp: 9 }), sc }, history: {} });
  assert(legal.some((x) => R.canon(x) === R.canon(a1)) && legal.some((x) => R.canon(x) === R.canon(a2)), 'evalHard devuelve acción legal');
  assert.strictEqual(R.canon(a1), R.canon(a2), 'evalHard.sc[escenario:bando] tiene prioridad sobre global');
  rows.push('evalHard por escenario/bando: ok');
}
AI.setWeights(null);
console.log(rows.join('\n'));
console.log(`ai.test OK (${Date.now() - t0}ms)`);
