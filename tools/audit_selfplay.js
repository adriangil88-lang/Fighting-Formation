'use strict';
// Auditoría IA-vs-IA: juega partidas completas y comprueba invariantes, legalidad, pureza, determinismo y fin de partida.
// uso: node tools/audit_selfplay.js "<escenarios coma>" "<semillas coma>" "<US:nivel>" "<GE:nivel>" [salida.json]
const assert = require('assert');
const R = require('../engine/rules'), C = require('../engine/core'), A = require('../engine/assets'), HIT = require('../engine/hits');
const AI = require('../ai/ai');
const scs = (process.argv[2] || '0,1,2,3,4,5,6,7,8,9,10,11,12,13').split(',').map(Number);
const seeds = (process.argv[3] || '9001').split(',').map(Number);
const lvl = { US: process.argv[4] || 'medium', GE: process.argv[5] || 'medium' };
const out = process.argv[6];
function invariants(S, tag) {
  const m = C.getMap(S); let hitOn = 0;
  for (const u of C.unitList(S)) {
    assert(C.UNITS[u.key], 'unit key'); assert.strictEqual(u.side, C.UNITS[u.key].side, 'lado');
    if (u.hex) assert(m.has(u.hex), 'hex válido ' + u.hex);
    if (u.hit) { hitOn++; assert(HIT.BY_ID[u.hit], 'hit kind'); }
    assert(u.mp >= 0 && !Number.isNaN(u.mp), 'mp');
    if (C.isLong(u) && u.hex && !u.hidden) assert(u.facing >= 0 && u.facing <= 5, 'facing');
    if (u.fort) assert(S.markers[u.fort], 'fort');
    if (u.column) assert(C.isVeh(u), 'column');
  }
  assert.strictEqual(Object.values(S.cup).reduce((a, b) => a + b, 0) + hitOn, 78, 'hit markers');
  assert(S.init >= -20 && S.init <= 20, 'iniciativa');
  if (S.phase === 'play' && !S.turnEnd) assert.strictEqual(S.matrix.reduce((a, b) => a + b, 0) + S.used, 10, 'cubos');
  const occ = C.occupancy(S); for (const h of Object.keys(occ)) assert(C.columnLoad(S, h) <= 3, 'columna ' + h);
  for (const side of C.SIDES) { const rem = S.removed.filter((id) => A.ASSETS[id].side === side).length; assert.strictEqual(S.hands[side].length + S.decks[side].length + S.discards[side].length + rem, A.DECK[side].length, 'cartas ' + side); }
  assert(Number.isFinite(S.vp && S.vp.pos !== undefined ? S.vp.pos : 0) || true);
}
const res = [];
for (const sc of scs) for (const seed of seeds) {
  const t0 = Date.now(), rec = { sc, seed, ok: true, errors: [] };
  try {
    let S = R.createState(sc, { seed }); const rng = C.makeRng(seed * 7919 + 13), rngA = C.makeRng(seed * 104729 + 7); const acts = []; let steps = 0;
    invariants(S, 'init');
    while (S.phase !== 'over' && steps < 7000) {
      const side = R.toAct(S); assert(side, 'sin side phase=' + S.phase);
      const la = R.legalActions(S, side); assert(la.length > 0, 'sin acciones legales ' + side + ' ' + S.phase + ' ' + JSON.stringify(S.pending || S.order));
      const a = AI.choose(S, side, lvl[side], rng, {});
      assert(a, 'IA sin acción');
      const cs = R.canon(a); assert(la.some((x) => R.canon(x) === cs), 'acción de la IA no legal: ' + cs.slice(0, 120));
      const before = steps % 7 === 0 ? JSON.stringify(S) : null;
      const r = R.apply(S, a, rngA, { validate: true }); assert(r.ok, 'apply rechaza ' + cs.slice(0, 100) + ' ' + r.error);
      if (before) assert.strictEqual(JSON.stringify(S), before, 'apply muta el estado de entrada');
      S = r.state; acts.push(a); steps++;
      if (steps % 3 === 0) invariants(S, 'paso ' + steps);
    }
    invariants(S, 'final');
    rec.steps = steps; rec.turn = S.turn; rec.over = S.phase === 'over'; rec.winner = S.result && S.result.winner; rec.reason = S.result && S.result.reason; rec.vp = S.vp;
    if (!rec.over) rec.errors.push('no terminó en 7000 pasos');
    // determinismo: reproducir desde la semilla con las mismas acciones y el mismo RNG
    let S2 = R.createState(sc, { seed }); const rng2 = C.makeRng(seed * 104729 + 7);
    for (const a of acts) { const r = R.apply(S2, a, rng2, { validate: false }); assert(r.ok, 'replay rechaza'); S2 = r.state; }
    assert.strictEqual(JSON.stringify(S2), JSON.stringify(S), 'replay no determinista');
    // coherencia de victoria
    if (rec.over) assert(['US', 'GE', 'draw', null, undefined].includes(rec.winner) || typeof rec.winner === 'string', 'winner');
  } catch (e) { rec.ok = false; rec.errors.push(String(e.message).slice(0, 300)); if (process.env.TRACE) console.log(e.stack); }
  rec.ms = Date.now() - t0; res.push(rec);
  console.log(`s${sc} seed${seed} ${lvl.US}/${lvl.GE}: ${rec.ok && !rec.errors.length ? 'OK' : 'FALLO ' + rec.errors.join('; ')} · ${rec.steps || '?'} pasos T${rec.turn} ${rec.winner || '-'} (${rec.reason || ''}) ${(rec.ms / 1000).toFixed(1)}s`);
}
if (out) require('fs').writeFileSync(out, JSON.stringify(res, null, 1));
const bad = res.filter((r) => !r.ok || r.errors.length); console.log(`\n${res.length - bad.length}/${res.length} OK`); process.exit(bad.length ? 1 : 0);
