'use strict';
// Arnés del oráculo independiente. Juega partidas completas y pasa cada transición (prev, acción, next, eventos) a los
// módulos de audit/oracle/checks/*.js. Los checks NO pueden usar el motor para calcular lo esperado: lo derivan del texto
// de las reglas (audit/oracle/src/*.txt). Sólo leen estado/eventos (ver ../../engine/STATE_SCHEMA.md y EVENTS.md).
// Uso: node audit/oracle/harness.js [--sc 0,1,..] [--seeds 1,2,..] [--lv random|easy|medium|hard|mix] [--checks id1,id2] [--max 6000] [--json out.json]
const fs = require('fs'), path = require('path');
const R = require('../../engine/rules'), C = require('../../engine/core'), AI = require('../../ai/ai');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const scs = arg('sc', '0,1,2,3,4,5,6,7,8,9,10,11,12,13').split(',').map(Number), seeds = arg('seeds', '1').split(',').map(Number);
// --events auto|on|off: reglas opcionales de Eventos (Playbook 50). auto = activadas en las partidas con (escenario+semilla) impar (P4)
const evArg = arg('events', 'auto');
const eventsOn = (sc, seed) => evArg === 'on' || (evArg === 'auto' && (sc + seed) % 2 === 1);
const lvArg = arg('lv', 'mix'), MAX = +arg('max', 6000), only = arg('checks', '') ? new Set(arg('checks').split(',')) : null, jsonOut = arg('json', '');
const dir = path.join(__dirname, 'checks');
const mods = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort().map((f) => ({ f, m: require(path.join(dir, f)) })).filter((x) => !only || only.has(x.m.id));
const V = {}; // id -> {n, ex:[...]}
const checked = {}; // id -> n de comprobaciones positivas (cobertura: cuántas veces se evaluó)
let cur = null;
const ctx = {
  viol(id, msg) { const o = V[id] = V[id] || { n: 0, ex: [] }; o.n++; if (o.ex.length < 6) o.ex.push(`[${cur.tag}] ${msg}`); },
  ok(id) { checked[id] = (checked[id] || 0) + 1; },          // cada vez que una regla se evaluó y cumplió
  skip(id, why) { const o = (checked['~' + id] = checked['~' + id] || {}); o[why] = (o[why] || 0) + 1; }, // regla aplicable pero no evaluable
  clone: (x) => JSON.parse(JSON.stringify(x)),
};
// --prefer opFire,melee,...: cuando se ofrece una acción de esos tipos se elige una al azar (90 %) para ejercitar reglas poco frecuentes (R1b: Op Fire)
const PREFER = arg('prefer', '') ? new Set(arg('prefer').split(',')) : null;
function pick(S, side, lv, rng) {
  if (PREFER) { const la0 = R.legalActions(S, side); const cand = la0.filter((a) => PREFER.has(a.type)); if (cand.length && rng() < 0.9) return cand[Math.floor(rng() * cand.length)]; }
  if (lv === 'random') { const la = R.legalActions(S, side); return la[Math.floor(rng() * la.length)]; }
  return AI.choose(S, side, lv, rng, {});
}
const LV = ['random', 'easy', 'medium', 'hard'];
const t00 = Date.now(); let games = 0, steps = 0, errs = 0; let hold = null;
for (const sc of scs) for (const seed of seeds) {
  const lvUS = lvArg === 'mix' ? LV[(seed + sc) % 3] : lvArg, lvGE = lvArg === 'mix' ? LV[(seed + sc + 1) % 3] : lvArg;
  cur = { tag: `s${sc} seed${seed} ${lvUS}/${lvGE}${eventsOn(sc, seed) ? ' +ev' : ''}` };
  try {
    const evOn = eventsOn(sc, seed); let S = R.createState(sc, evOn ? { seed, events: true } : { seed }); const rng = C.makeRng(seed * 7919 + 13), rngA = C.makeRng(seed * 104729 + 7); let n = 0;
    for (const x of mods) if (x.m.init) x.m.init(ctx, S, { sc, seed, events: evOn });
    while (S.phase !== 'over' && n < MAX) {
      const side = R.toAct(S); const a = pick(S, side, side === 'US' ? lvUS : lvGE, rng); if (!a) { ctx.viol('HARNESS', 'sin acción ' + n); break; }
      const prev = S, r = R.apply(S, a, rngA, { validate: true }); if (!r.ok) { ctx.viol('HARNESS', 'apply rechaza: ' + R.canon(a).slice(0, 90)); break; }
      cur.tag = `s${sc} seed${seed} ${lvUS}/${lvGE}${evOn ? ' +ev' : ''} paso${n}`;
      // Ventana flakPick (8.E: el alemán elige una de las dos tiradas del FlaKvierling): la acción original se resuelve en dos pasos del motor. Los módulos ven UNA transición atómica
      // (estado previo a la acción -> acción original -> estado final, con los eventos de las dos fases); el paso de apertura sólo lo ven los módulos con `window`.
      const opens = r.state.pending && r.state.pending.type === 'flakPick';
      if (opens) {
        if (!(prev.pending && prev.pending.type === 'flakPick')) hold = { prev, action: a, side, events: r.events.slice() };
        else if (a.type !== 'fateReroll' && hold) { // acción fuera de turno con la ventana abierta (p. ej. colocar un Concealed, revelar): es un paso normal; la transición atómica de la ventana parte del estado resultante
          hold = { prev: Object.assign({}, r.state, { pending: r.state.pending.prev || null }), action: hold.action, side: hold.side, events: hold.events }; /* el paso intermedio no se evalúa por separado (la ventana está abierta: el estado es el previo a la acción) */ S = r.state; n++; steps++; continue;
        } else hold.events = hold.events.concat(r.events);
        for (const x of mods) if (x.m.window) x.m.window(ctx, { prev, action: a, next: r.state, events: r.events, side, n, sc, seed, evOn, hold });
        S = r.state; n++; steps++; continue;
      }
      if (hold && a.type === 'flakPick') {
        const h = hold; hold = null; const ev = r.events, fev = h.events.concat(r.events); const fw = { prev: S, pick: a };
        for (const x of mods) if (x.m.step) x.m.step(ctx, { prev: h.prev, action: h.action, next: r.state, events: ev, flakEvents: fev, side: h.side, n, sc, seed, evOn, flak: fw });
        S = r.state; n++; steps++; continue;
      }
      hold = null;
      for (const x of mods) if (x.m.step) x.m.step(ctx, { prev, action: a, next: r.state, events: r.events, side, n, sc, seed, evOn });
      S = r.state; n++; steps++;
    }
    cur.tag = `s${sc} seed${seed} final`;
    for (const x of mods) if (x.m.end) x.m.end(ctx, S, { sc, seed, evOn, steps: n, over: S.phase === 'over' });
    if (S.phase !== 'over') ctx.viol('HARNESS', `no terminó en ${MAX} pasos`);
  } catch (e) { errs++; ctx.viol('HARNESS', 'excepción: ' + String(e.stack || e).split('\n').slice(0, 3).join(' | ')); }
  games++;
}
cur = { tag: 'finish' };
for (const x of mods) if (x.m.finish) { try { x.m.finish(ctx); } catch (e) { ctx.viol('HARNESS', 'finish: ' + e.message); } }
const ids = Object.keys(V).sort();
console.log(`oráculo: ${games} partidas, ${steps} pasos, ${((Date.now() - t00) / 1000).toFixed(0)}s, ${mods.length} módulos, ${ids.length} reglas con violaciones`);
for (const id of ids) { console.log(`✗ ${id}: ${V[id].n}`); for (const e of V[id].ex) console.log('    ' + e); }
const cov = Object.keys(checked).filter((k) => k[0] !== '~').sort(); console.log(`cobertura: ${cov.length} reglas evaluadas con éxito al menos una vez`);
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ games, steps, V, checked }, null, 1));
process.exit(ids.length ? 1 : 0);
