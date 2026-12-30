'use strict';
// Arnés del oráculo G (ronda G, independiente de audit/oracle). Juega partidas y pasa cada transición a checks/*.js.
// Uso: node audit/oracle_g/harness_g.js [--sc 0,1] [--seeds 100,101] [--lv mix|random|easy|medium|hard] [--checks id,..] [--events auto|on|off] [--max N] [--prefer a,b] [--json f] [--quiet]
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const R = require(ROOT + '/engine/rules'), C = require(ROOT + '/engine/core'), AI = require(ROOT + '/ai/ai');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const scs = arg('sc', '0,1,2,3,4,5,6,7,8,9,10,11,12,13').split(',').map(Number), seeds = arg('seeds', '100').split(',').map(Number);
const evArg = arg('events', 'auto'), lvArg = arg('lv', 'mix'), MAX = +arg('max', 6000), jsonOut = arg('json', '');
const eventsOn = (sc, seed) => evArg === 'on' || (evArg === 'auto' && (sc + seed) % 2 === 1);
const only = arg('checks', '') ? new Set(arg('checks').split(',')) : null;
const PREFER = arg('prefer', '') ? new Set(arg('prefer').split(',')) : null;
const dir = path.join(__dirname, 'checks');
const mods = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort().map((f) => ({ f, m: require(path.join(dir, f)) })).filter((x) => !only || only.has(x.m.id));
const V = {}, checked = {}, skipped = {}; let cur = { tag: '' };
const ctx = {
  viol(id, msg) { const o = V[id] = V[id] || { n: 0, ex: [] }; o.n++; if (o.ex.length < 6) o.ex.push(`[${cur.tag}] ${msg}`); },
  ok(id) { checked[id] = (checked[id] || 0) + 1; },
  skip(id, why) { const o = skipped[id] = skipped[id] || {}; o[why] = (o[why] || 0) + 1; },
  clone: (x) => JSON.parse(JSON.stringify(x)),
};
module.exports = { ctx };
function pick(S, side, lv, rng) {
  if (PREFER) { const la0 = R.legalActions(S, side); const cand = la0.filter((a) => PREFER.has(a.type) || (PREFER.has('special') && a.special)); if (cand.length && rng() < 0.9) return cand[Math.floor(rng() * cand.length)]; }
  if (lv === 'random') { const la = R.legalActions(S, side); return la[Math.floor(rng() * la.length)]; }
  return AI.choose(S, side, lv, rng, {});
}

// --fuzz: tras la colocación se reubican las unidades al azar cerca de dos focos (estados raros: columna, fortificaciones, humo, hit markers, flancos)
const FUZZ = process.argv.includes('--fuzz');
function scramble(S, seed) {
  const fr = C.makeRng(seed * 777 + 5), M = C.getMap(S), all = Object.keys(require('./lib/g_core').geo(S.map).m);
  const pickH = () => all[Math.floor(fr() * all.length)];
  const F1 = pickH(); const near = all.filter((h) => M.distance(F1, h) >= 3 && M.distance(F1, h) <= 6); const F2 = near.length ? near[Math.floor(fr() * near.length)] : pickH();
  const around = (f, r) => { const c = all.filter((h) => M.distance(f, h) <= r); return c[Math.floor(fr() * c.length)]; };
  for (const u of C.unitList(S)) { if (u.loc !== 'map' || !u.hex || u.hidden) continue;
    if (S.special && (S.special.static8 || false)) continue;
    const to = around(u.side === 'US' ? F1 : F2, 2); u.hex = to; u.column = false; u.insideCrater = false; u.fort = null;
    if (C.isLong(u)) u.facing = Math.floor(fr() * 6);
    if (C.isVeh(u)) C.settleColumn(S, u);
    if (!u.hit && fr() < 0.2) { try { C.hitUnit(S, u.id, fr, [], {}); } catch (e) { /* */ } } }
  { const us = C.unitList(S).filter((u) => u.loc === 'map' && u.hex && !u.hidden && u.side === 'US'); // melés: parte de los alemanes se coloca en el hex de un US
    for (const u of C.unitList(S)) if (u.loc === 'map' && u.hex && !u.hidden && u.side === 'GE' && us.length && fr() < 0.3) { const v = us[Math.floor(fr() * us.length)]; u.hex = v.hex; u.column = false; if (C.isVeh(u)) C.settleColumn(S, u); } }
  for (const u of C.unitList(S)) { if (u.loc !== 'map' || !u.hex || u.hidden || u.hit && fr() < 0.5 || !(C.isInf(u) || C.isGun(u)) || fr() > 0.2) continue;
    const t = ['bunker', 'pillbox', 'entrenchments'][Math.floor(fr() * 3)]; const id = C.newId(S, 'm'); S.markers[id] = { id, type: t, side: u.side, hex: u.hex, facing: Math.floor(fr() * 6), loc: 'map' }; u.fort = id; }
  for (let i = 0; i < 3; i++) { const h = around(fr() < 0.5 ? F1 : F2, 3); const id = C.newId(S, 'm'); S.markers[id] = { id, type: 'smoke', hex: h, strength: fr() < 0.5 ? 5 : 2 }; }
}
const LV = ['random', 'easy', 'medium', 'hard'];
const t0 = Date.now(); let games = 0, steps = 0;
outer: for (const sc of scs) for (const seed of seeds) {
  const lvUS = lvArg === 'mix' ? LV[(seed + sc) % 3] : lvArg, lvGE = lvArg === 'mix' ? LV[(seed + sc + 1) % 3] : lvArg, evOn = eventsOn(sc, seed);
  cur = { tag: `s${sc} seed${seed} ${lvUS}/${lvGE}${evOn ? ' +ev' : ''}` };
  try {
    let lastPrev = null, lastAct = null; let S = R.createState(sc, evOn ? { seed, events: true } : { seed }); const rng = C.makeRng(seed * 6007 + 31), rngA = C.makeRng(seed * 90001 + 11); let n = 0;
    for (const x of mods) if (x.m.init) x.m.init(ctx, S, { sc, seed, evOn });
    let scr = false;
    while (S.phase !== 'over' && n < MAX) {
      if (FUZZ && !scr && S.phase === 'play' && !S.pending && !S.order) { scr = true; scramble(S, seed); }
      const side = R.toAct(S); const a = pick(S, side, side === 'US' ? lvUS : lvGE, rng); if (!a) { ctx.viol('G.HARNESS', 'sin acción ' + n); break; }
      const prev = S, r = R.apply(S, a, rngA, { validate: true }); if (!r.ok) { ctx.viol('G.HARNESS', 'apply rechaza ' + R.canon(a).slice(0, 80)); break; }
      cur.tag = `s${sc} seed${seed} ${lvUS}/${lvGE}${evOn ? ' +ev' : ''} paso${n}`;
      const rr = a.type === 'fateReroll' && lastPrev; // Fate re-roll: el resultado sustituye al de la última acción -> base = estado previo a ella
      const t = { prev: rr ? lastPrev : prev, action: rr ? lastAct : a, rawPrev: prev, rawAction: a, reroll: !!rr, next: r.state, events: r.events, side, n, sc, seed, evOn, mid: !!(r.state.pending && r.state.pending.type === 'flakPick') };
      if (process.env.DBG_STEP && +process.env.DBG_STEP === n) { console.log('DBG acción', JSON.stringify(a)); for (const e of r.events) console.log('DBG ev', JSON.stringify(e)); const ids = new Set(r.events.map((e) => e.unit).filter(Boolean)); for (const id of ids) console.log('DBG prev', JSON.stringify(prev.units[id]), '\nDBG next', JSON.stringify(r.state.units[id])); }
      for (const x of mods) if (x.m.step) x.m.step(ctx, t);
      if (a.type !== 'fateReroll') { lastPrev = prev; lastAct = a; }
      S = r.state; n++; steps++;
    }
    cur.tag = `s${sc} seed${seed} final`;
    for (const x of mods) if (x.m.end) x.m.end(ctx, S, { sc, seed, evOn, steps: n, over: S.phase === 'over' });
    if (S.phase !== 'over') ctx.viol('G.HARNESS', `no terminó en ${MAX} pasos`);
  } catch (e) { ctx.viol('G.HARNESS', 'excepción: ' + String(e.stack || e).split('\n').slice(0, 3).join(' | ')); }
  games++;
  if (process.argv.includes('--bail') && Object.keys(V).length) break outer;
}
cur = { tag: 'finish' };
for (const x of mods) if (x.m.finish) { try { x.m.finish(ctx); } catch (e) { ctx.viol('G.HARNESS', 'finish: ' + e.message); } }
const ids = Object.keys(V).sort();
if (!process.argv.includes('--quiet') || ids.length) console.log(`oráculo G: ${games} partidas, ${steps} pasos, ${((Date.now() - t0) / 1000).toFixed(0)}s, ${mods.length} módulos, ${ids.length} reglas con violaciones, ${Object.keys(checked).length} IDs con ok`);
for (const id of ids) { console.log(`✗ ${id}: ${V[id].n}`); for (const e of V[id].ex) console.log('    ' + e); }
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ games, steps, V, checked, skipped }, null, 1));
process.exit(ids.length ? 1 : 0);
