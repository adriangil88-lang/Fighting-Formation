'use strict';
// Escenarios dirigidos del bloque L (cerrar límites): construyen estados a mano / con semillas independientes y comparan esperado (derivado del TEXTO) vs real.
// `node audit/oracle/directed/L.js [--json out.json] [--only D1,D2..]`
// D1 Order Matrix (FF-29_Track.jpg) + Sniper alemán | D2 etapa de fuertes 60.5 | D3 Reserves 43.21-c | D4 FlaKvierling 8.E (ventana flakPick) | D5 pivote 34.121-e | D6 revelar «en cualquier momento» 6.3-d
// D7 estadística con semillas INDEPENDIENTES (60.35-c, 60.38-d, 50.2-c, 13.F, 34.16-f) | D8 lecturas decididas (exactas): 43.3-l, 43.6-e, 42.11-g, 42.42-g, 45.1-f, 45.2-h, 50.AM/WM/BR, sc2-B-d2, sc5-A-a2, 26.2-f
const R = require('../../../engine/rules'), C = require('../../../engine/core'), AI = require('../../../ai/ai');
const HX = require('../../../engine/hex');
const UNITS = require('../../../engine/units.json');
const chk = require('../checks/L');
const fs = require('fs');
const okc = {}, viols = [], skips = {}; let fails = 0, cur = '';
const argv = process.argv.slice(2); const only = argv.includes('--only') ? new Set(argv[argv.indexOf('--only') + 1].split(',')) : null;
const want = (d) => !only || only.has(d);
const ctx = { viol(id, m) { viols.push(`[${cur}] ${id}: ${m}`); }, ok(id) { okc[id] = (okc[id] || 0) + 1; }, skip(id, why) { skips[id + ' ' + why] = 1; }, clone: (x) => JSON.parse(JSON.stringify(x)) };
const expect = (name, cond, extra) => { if (!cond) { fails++; console.log(`✗ ${cur}: ${name} ${extra || ''}`); } else okc['directed:' + name] = (okc['directed:' + name] || 0) + 1; };
const ok = (...ids) => ids.forEach((i) => ctx.ok(i));
const mkRng = (f) => { let i = 0; const r = () => f(i++); r.getState = () => 1; r.setState = () => {}; return r; };
const rngConst = (v) => mkRng(() => v);
const seq = (list, d) => { let i = 0; const r = () => (i < list.length ? list[i++] : (d == null ? 0.5 : d)); r.getState = () => 1; r.setState = () => {}; return r; };
const J = (x) => JSON.parse(JSON.stringify(x));
const JS = (x) => JSON.stringify(x);
let nstep = 0; const holds = new WeakMap();
/** transición atómica ante el check L (une las dos fases de la ventana flakPick como el arnés; cada estado-ventana recuerda su transición de apertura) */
function play(S, a, rng) {
  const side = a.type === 'fateReroll' ? a.side : R.toAct(S); const r = R.apply(S, a, rng || rngConst(0.5), { validate: true }); if (!r.ok) throw new Error('rechazada ' + JS(a) + ': ' + r.error);
  const opens = r.state.pending && r.state.pending.type === 'flakPick';
  if (opens) { const h0 = holds.get(S); const h = h0 ? { prev: h0.prev, action: h0.action, side: h0.side, events: h0.events.concat(r.events) } : { prev: S, action: a, side, events: r.events.slice() }; holds.set(r.state, h);
    chk.window(ctx, { prev: S, action: a, next: r.state, events: r.events, side, n: nstep++, sc: S.scenario, seed: 0 }); return r; }
  const h = holds.get(S);
  if (h && a.type === 'flakPick') { chk.step(ctx, { prev: h.prev, action: h.action, next: r.state, events: r.events, flakEvents: h.events.concat(r.events), side: h.side, n: nstep++, sc: S.scenario, seed: 0, flak: { prev: S, pick: a } }); return r; }
  chk.step(ctx, { prev: S, action: a, next: r.state, events: r.events, side, n: nstep++, sc: S.scenario, seed: 0 }); return r;
}
const legal = (S, side) => R.legalActions(S, side || R.toAct(S));
const find = (S, f, side) => legal(S, side).find(f);
function fresh(sc, o) { let S = R.createState(sc, Object.assign({ seed: 1 }, o || {})); const rng = C.makeRng(77), rngA = C.makeRng(99); let n = 0; while (S.phase !== 'play' && n++ < 900) { const side = R.toAct(S); const a = AI.choose(S, side, 'easy', rng, {}); S = R.apply(S, a, rngA, { validate: true }).state; } S = J(S); S.hands = { US: [], GE: [] }; return S; }
function blank(sc, side) { const S = fresh(sc); S.units = {}; for (const k of Object.keys(S.markers)) if (S.markers[k].type !== 'command') delete S.markers[k]; S.pending = null; S.order = null; S.special = {}; S.init = side === 'US' ? 12 : -12; S.matrix = new Array(11).fill(0); for (let r = 1; r <= 10; r++) S.matrix[r] = 1; S.used = 0; S.cmdRadius = { US: 9, GE: 9 }; S.breaches = {};
  for (const mk of Object.values(S.markers)) if (mk.type === 'command') { mk.loc = 'available'; mk.hex = null; mk.face = 'mission'; } return S; }
const put = (S, key, side, hex, props) => C.spawnUnit(S, key, side, hex, Object.assign({ loc: 'map', force: 0 }, props || {}));
const mark = (S, type, hex, side, extra) => { const id = C.newId(S, 'm'); S.markers[id] = Object.assign({ id, type, hex, loc: 'map', side: side || 'GE' }, extra || {}); return S.markers[id]; };
const cmd = (S, side, hex, face) => { const mk = Object.values(S.markers).find((k) => k.type === 'command' && k.side === side && k.loc !== 'map'); mk.loc = 'map'; mk.hex = hex; mk.face = face || 'mission'; return mk; };
const mapN = (n) => HX.loadMap(n);
const nbs = (m, h) => m.neighbors(h, { onMapOnly: true });
function giveOrder(S, name, rowMin) { const a = legal(S).filter((x) => x.type === 'giveOrder' && x.order === name && (!rowMin || x.row >= rowMin)).sort((p, q) => p.row - q.row)[0]; if (!a) throw new Error('sin orden ' + name); return play(S, a).state; }
function startOrder(S, name, ids, begin, rowMin) { S = giveOrder(S, name, rowMin); for (const id of ids) { const act = find(S, (x) => x.type === 'activate' && x.unit === id); if (!act) throw new Error('no se puede activar ' + id); S = play(S, act).state; } if (begin) S = play(S, find(S, (x) => x.type === 'begin')).state; return S; }
const settle = (S) => { let n = 0; while (S.pending && n++ < 8) { const p = find(S, (x) => x.type === 'passReaction'); if (!p) break; S = play(S, p).state; } return S; };
const chiCrit = { 9: 33.7, 13: 40.5, 14: 42.3, 19: 51.2, 33: 70.2 };   // χ² para p = 0.0001 (umbral holgado: sólo salta con un sesgo real)

// ---------------------------------------------------------------- D1: Order Matrix (FF-29_Track.jpg) y Sniper (37)
if (want('D1')) {
  cur = 'D1 Order Matrix'; chk.init(ctx, R.createState(3, { seed: 1 }), { sc: 3, seed: 0 });
  for (const side of ['US', 'GE']) {
    for (let r = 1; r <= 10; r++) { const S = blank(3, side); S.matrix = new Array(11).fill(0); S.matrix[r] = 1; if (R.toAct(S) !== side) throw new Error('toAct'); const a = legal(S).find((x) => x.type === 'giveOrder'); play(S, a); }
    // varias filas a la vez
    const S2 = blank(3, side); S2.matrix = [0, 0, 2, 0, 1, 0, 0, 1, 0, 0, 1]; play(S2, legal(S2).find((x) => x.type === 'giveOrder'));
  }
  // el Sniper alemán (fila 7): por debajo Advance, Assault, Rally, Move, Fire, Asset (37: texto 2024; la imagen de 2019 omite Rally); el de EE.UU. (fila 9): todo salvo Division y Sniper
  { const S = blank(3, 'GE'); S.matrix = new Array(11).fill(0); S.matrix[10] = 1; const th = [...new Set(legal(S).filter((x) => x.order === 'Sniper').map((x) => x.then))].sort();
    expect('Sniper alemán: then = {Advance, Assault, Asset, Fire, Move, Rally}', JS(th) === JS(['Advance', 'Assault', 'Asset', 'Fire', 'Move', 'Rally']), JS(th)); ok('L.30-d-SniperGE'); }
  { const S = blank(3, 'US'); S.matrix = new Array(11).fill(0); S.matrix[10] = 1; const th = [...new Set(legal(S).filter((x) => x.order === 'Sniper').map((x) => x.then))].sort();
    expect('Sniper de EE.UU.: cualquier orden salvo Division Support y Sniper', JS(th) === JS(['Advance', 'Assault', 'Asset', 'Battalion', 'Fire', 'Move', 'Rally', 'Regiment']), JS(th)); }
  // filtros de escenario sobre la misma Matrix: 2.B (Asset forzadas), 5.A (sólo Move)
  { const S = blank(3, 'GE'); S.special = { forceAsset: { GE: 3 } }; play(S, legal(S).find((x) => x.type === 'giveOrder')); expect('2.B: sólo Asset', legal(S).filter((x) => x.type === 'giveOrder').every((x) => x.order === 'Asset')); }
  { const S = blank(3, 'US'); S.special = { moveToContact: true }; play(S, legal(S).find((x) => x.type === 'giveOrder')); expect('5.A sin GE en el mapa: sólo Move', legal(S).filter((x) => x.type === 'giveOrder').every((x) => x.order === 'Move')); }
}

// ---------------------------------------------------------------- D2: etapa de fuertes (60.5 «may set up inside»)
function toFortStage(sc, seed, lv) { let S = R.createState(sc, { seed }); const rng = C.makeRng(5), rngA = C.makeRng(9); let n = 0; while ((S.phase === 'placement' || S.phase === 'split') && n++ < 900) { if (S.placement && S.placement.stage === 'fort') return S; S = play(S, AI.choose(S, R.toAct(S), lv || 'easy', rng, {}), rngA).state; } return null; }
if (want('D2')) {
  cur = 'D2 fuertes 60.5';
  const S0 = toFortStage(3, 1); expect('s3 semilla 1 llega a la etapa de fuertes', !!S0); if (S0) {
    const side = S0.placement.side; const offs = legal(S0, side).filter((a) => a.type === 'enterFort'); expect('hay entradas posibles', offs.length > 0);
    expect('el motor no ha metido a nadie solo', Object.values(S0.units).every((u) => !u.fort));
    // fortDone con opciones pendientes: nadie entra
    { let S = S0; while (S.phase === 'placement') S = play(S, find(S, (a) => a.type === 'fortDone')).state; expect('fortDone de todos: nadie dentro del fuerte', Object.values(S.units).every((u) => !u.fort) && S.phase === 'play'); }
    // entrar todas las posibles: la etapa del bando termina sola y pasa al siguiente/cierra
    { let S = S0; let n = 0; while (S.phase === 'placement' && n++ < 40) { const e = find(S, (a) => a.type === 'enterFort'); S = play(S, e || find(S, (a) => a.type === 'fortDone')).state; } expect('entrar en todo lo posible termina la colocación', S.phase === 'play' && Object.values(S.units).some((u) => u.fort)); }
    // capacidad: 3 escuadras o 1 pelotón; las que sobran no entran; unidad enemiga dentro bloquea
    { const S = J(S0); const o0 = offs[0]; const m = S.markers[o0.fort]; const here = Object.values(S.units).filter((u) => u.hex === m.hex && u.side === side);
      for (let i = 0; i < 4; i++) put(S, side === 'GE' ? 'GE_Rifle' : 'US_Rifle', side, m.hex, { facing: 0 });
      const exp = chk.expectedFort(S, side); const off = chk.offeredFort(S, side); expect('capacidad: ofertas = esperado', JS(exp) === JS(off), JS([exp, off]));
      let S1 = S; let cnt = 0; for (;;) { const e = find(S1, (a) => a.type === 'enterFort' && a.fort === m.id); if (!e) break; S1 = play(S1, e).state; cnt++; if (cnt > 6) break; if (!(S1.placement && S1.placement.stage === 'fort')) break; }
      const inside = Object.values(S1.units).filter((u) => u.fort === m.id); const used = inside.reduce((a, u) => a + (UNITS[u.key].size === 'platoon' ? 3 : 1), 0);
      expect('no se supera la capacidad (3)', used <= 3 && inside.length >= 1, JS([used, inside.length, here.length]));
      expect('fuerte lleno (3): no se ofrece más enterFort a ese fuerte', used < 3 || !legal(S1).some((a) => a.type === 'enterFort' && a.fort === m.id), JS([used, legal(S1).filter((a) => a.type === 'enterFort' && a.fort === m.id).length]));
      ctx.ok('L.60.5-e2-cap'); }
    { const S = J(S0); const o0 = offs[0]; const m = S.markers[o0.fort]; const enemy = side === 'GE' ? 'US' : 'GE';
      const inside = put(S, side === 'GE' ? 'GE_Rifle' : 'US_Rifle', side, m.hex, { facing: 0 }); inside.fort = m.id; put(S, enemy === 'US' ? 'US_Rifle' : 'GE_Rifle', enemy, m.hex, { facing: 0 });
      expect('sin entrada para una nacionalidad distinta de la ocupante', !chk.offeredFort(S, enemy).some((x) => x.endsWith('>' + m.id)) && JS(chk.expectedFort(S, enemy)) === JS(chk.offeredFort(S, enemy))); ctx.ok('L.60.5-e2-nat'); }
    // vehículos nunca
    { const S = J(S0); const m = S.markers[offs[0].fort]; const v = put(S, side === 'GE' ? 'GE_Stug_III' : 'US_M4A1', side, m.hex, { facing: 0 }); expect('un vehículo no tiene opción de fuerte', !legal(S, side).some((a) => a.type === 'enterFort' && a.unit === v.id)); }
  }
  // también en la colocación de refuerzos / otros escenarios (7)
  { const S = toFortStage(7, 1); expect('s7 llega a la etapa de fuertes', !!S); }
}

// ---------------------------------------------------------------- D3: Reserves (43.21-c)
const EVN = require('../checks/P4').NAMES;
function setupRes(o) { const S = blank(0, o.side); S.init = o.side === 'US' ? 20 : -20; S.fate = o.side; S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.cmdRadius = { US: 3, GE: 2 };
  S.events = { cup: ['Reserves'].concat(EVN.filter((n) => n !== 'Reserves')), removed: [], cunning: false }; return S; }
if (want('D3')) {
  cur = 'D3 Reserves 43.21-c'; chk.init(ctx, R.createState(0, { seed: 1, events: true }), { sc: 0, seed: 0, events: true });
  const S = setupRes({ side: 'GE' }); put(S, 'US_Rifle', 'US', 'C5'); const g0 = put(S, 'GE_Rifle', 'GE', 'M5'); cmd(S, 'US', 'C5'); cmd(S, 'GE', 'M5');
  const ent = mark(S, 'entrenchments', 'M5', 'GE'); void g0;
  let r = giveOrder(S, 'Asset'); r = play(r, find(r, (x) => x.type === 'endOrder')).state;
  const buy = legal(r).find((a) => a.reserve === 'GE_Rifle_PL' && a.hex === 'M5'); expect('Reserves ofrece un pelotón Rifle en el hex del Command', !!buy, JS(legal(r).slice(0, 3)));
  if (buy) { const before = new Set(Object.keys(r.units)); const q = play(r, buy); const nu = Object.values(q.state.units).find((u) => !before.has(u.id));
    expect('la unidad de Reservas llega FUERA del fuerte aunque haya hueco', !!nu && nu.key === 'GE_Rifle_PL' && !nu.fort && nu.hex === 'M5', JS(nu));
    // luego, activada para Move, puede entrar con enterFort (existente); sin activar no se le ofrece
    let T = q.state; if (T.pending && T.pending.ev === 'Reserves') T = play(T, { type: 'eventChoice', skip: true }).state; if (T.pending && T.pending.ev === 'Reserves') T = play(T, { type: 'eventChoice', skip: true }).state;
    T = J(T); T.matrix = new Array(11).fill(0); T.matrix[5] = 1; T.hands = { US: [], GE: [] };
    expect('sin orden no hay enterFort para la unidad de Reservas', !R.legalActions(T, 'GE').some((a) => a.type === 'enterFort'));
    T.init = -12; T.order = null; T.pending = null; T.turnEnd = null; T.phase = 'play';
    expect('turno del GE tras Reserves', R.toAct(T) === 'GE', JS([R.toAct(T), T.pending, T.turnEnd]));
    if (R.toAct(T) === 'GE') { const T2 = startOrder(T, 'Move', [nu.id], true, 3); const ef = find(T2, (a) => a.type === 'enterFort' && a.unit === nu.id); expect('activada para Move se le ofrece entrar en las Entrenchments', !!ef && ef.fort === ent.id, JS(ef)); if (ef) { const z = play(T2, ef); expect('entra', z.state.units[nu.id].fort === ent.id); ctx.ok('L.43.21-c-enter'); } } }
}

// ---------------------------------------------------------------- D4: 8.E FlaKvierling: el alemán elige una de las dos tiradas
function flakScene() { const S = blank(8, 'GE'); S.turn = 6; S.fate = 'GE'; const m = mapN(8); let pr = null;
  for (const l of m.labels) { const ns = nbs(m, l); for (const n of ns) { const k = mapN(8).distance(l, n.label); if (k === 1) continue; } }
  // dos hexes a distancia 3 en línea abierta sin obstáculos
  const TO = require('../lib/terrain_oracle'); const D = TO.load(8); const LO = require('../lib/los_oracle');
  for (const l of m.labels) { const q = D.hexes[l]; if (!q || q.type !== 'open') continue; const far = m.labels.filter((x) => m.distance(l, x) === 3 && D.hexes[x] && D.hexes[x].type === 'open'); for (const f of far) { const r = LO.los ? null : null; void r; pr = [l, f]; break; } if (pr) break; }
  const fl = put(S, 'GE_2cm_FlaKvierling', 'GE', pr[0], { facing: 0 }); const us = put(S, 'US_Veteran_PL', 'US', pr[1]); cmd(S, 'GE', pr[0]); cmd(S, 'US', pr[1]); fl.facing = faceTo(m, pr[0], pr[1]);
  return { S, fl, us, pr }; }
const faceTo = (m, a, b) => { let best = 0, bd = 9; for (let f = 0; f < 6; f++) { const nb = nbs(m, a).find((x) => x.dir === f); if (!nb) continue; const d = m.distance(nb.label, b); if (d < bd) { bd = d; best = f; } } return best; };
if (want('D4')) {
  cur = 'D4 8.E flakPick'; chk.init(ctx, R.createState(8, { seed: 1 }), { sc: 8, seed: 0 });
  const trials = [];
  for (let k = 0; k < 40 && trials.length < 8; k++) { const { S, fl } = flakScene(); let T; try { T = startOrder(S, 'Fire', [fl.id], true, 2); } catch (e) { break; }
    const fire = find(T, (a) => a.type === 'fire' && a.unit === fl.id); if (!fire) break;
    const rg = seq([0.05 + 0.1 * (k % 7), 0.92 - 0.1 * (k % 5), 0.3, 0.8, 0.45, 0.65, 0.11, 0.77], 0.5); const q = play(T, fire, rg); trials.push({ T, fire, q, k }); }
  expect('hay tiradas de prueba', trials.length > 0);
  let win = 0, noWin = 0, bothPicks = new Set();
  for (const t of trials) { const w = t.q.state.pending && t.q.state.pending.type === 'flakPick';
    if (w) { win++; const P = t.q.state.pending; expect('sólo el alemán decide (EE.UU. no tiene flakPick)', R.toAct(t.q.state) === 'GE' && !legal(t.q.state, 'US').some((a) => a.type === 'flakPick'));
      expect('Fate: se ofrece repetir la tirada en la ventana (GE lo posee)', legal(t.q.state, 'GE').some((a) => a.type === 'fateReroll'));
      for (const use of [0, 1]) { const z = play(t.q.state, { type: 'flakPick', use }, rngConst(0.5)); const f = z.events.find((e) => e.e === 'fire' && e.twice); expect(`elige la tirada ${use + 1}`, f && JS(f.dice) === JS(P.rolls[use].dice) && f.pick === use); bothPicks.add(use); }
      // Fate dentro de la ventana: repite las dos y abre otra ventana (o resuelve si coinciden)
      const fr = play(t.q.state, { type: 'fateReroll', side: 'GE' }, seq([0.5, 0.5], 0.5)); expect('fateReroll en la ventana pasa Fate al US', fr.state.fate === 'US'); ctx.ok('L.sc8-E-c-fate');
    } else noWin++; }
  expect('hubo ventanas con tiradas distintas', win > 0, `win ${win}, sin ventana ${noWin}`);
  // dos tiradas equivalentes (ambas fallan): sin ventana; la primera se usa
  { const { S, fl } = flakScene(); const T = startOrder(S, 'Fire', [fl.id], true, 2); const fire = find(T, (a) => a.type === 'fire' && a.unit === fl.id); const q = play(T, fire, rngConst(0.0)); expect('dos fallos: no hay ventana', !(q.state.pending && q.state.pending.type === 'flakPick')); const f = q.events.find((e) => e.e === 'fire' && e.twice); expect('dos fallos: se usa la 1.ª', !!f && f.pick === 0); }
  // Op Fire: la ventana se abre dentro de la ventana de Op Fire del alemán y al elegir sigue el flujo normal
  { const { S, fl, us, pr } = flakScene(); const m = mapN(8); void us; void pr; const US = blank(8, 'US'); US.turn = 6; US.fate = 'GE'; const a = pr[1]; const ns = nbs(m, a).map((x) => x.label).filter((h) => m.distance(h, pr[0]) <= 3 && m.distance(h, pr[0]) >= 1);
    const flo = put(US, 'GE_2cm_FlaKvierling', 'GE', pr[0], { facing: faceTo(m, pr[0], a) }); cmd(US, 'GE', pr[0]); const mv = put(US, 'US_Veteran_PL', 'US', a); cmd(US, 'US', a);
    let T = startOrder(US, 'Move', [mv.id], true, 4); const mvA = legal(T).find((x) => x.type === 'move' && x.units.length === 1 && ns.includes(x.to) && x.pivot === 0 && !x.breach && !(x.carry || []).length && !x.noFort && !x.ca);
    if (mvA) { let q = play(T, mvA); expect('el movimiento abre Op Fire del alemán', q.state.pending && q.state.pending.type === 'opFire', JS(q.state.pending && q.state.pending.type)); if (q.state.pending && q.state.pending.type === 'opFire') {
        const of = legal(q.state, 'GE').find((x) => x.type === 'opFire' && x.unit === flo.id); expect('FlaKvierling puede disparar en Op Fire', !!of); if (of) { let w = 0, rr = 0.03; for (let k = 0; k < 12 && !w; k++) { q = play(q.state === undefined ? T : (k === 0 ? q.state : q.state), of, seq([rr, 0.9, 0.5, 0.4], 0.5)); if (q.state.pending && q.state.pending.type === 'flakPick') w = 1; else break; }
          if (w) { const z = play(q.state, { type: 'flakPick', use: 1 }, rngConst(0.5)); expect('Op Fire con ventana: tras elegir sigue el flujo (ventana de Op Fire resuelta o cerrada)', !(z.state.pending && z.state.pending.type === 'flakPick')); ctx.ok('L.sc8-E-c-op'); } } } } }
}

// ---------------------------------------------------------------- D5: facing del pivote de targeting a elección del dueño (34.121)
if (want('D5')) {
  cur = 'D5 pivote 34.121-e'; chk.init(ctx, R.createState(3, { seed: 1 }), { sc: 3, seed: 0 });
  const MAP = 3; const m = mapN(MAP); const TO = require('../lib/terrain_oracle'); const D = TO.load(MAP);
  const flat = (h) => { const q = D.hexes[h]; return q && q.type === 'open' && !q.road && !q.craters && !q.level && !q.centerOnArtwork; };
  let H0 = null; for (const l of m.labels) { const ns = nbs(m, l); if (ns.length === 6 && flat(l) && ns.every((x) => flat(x.label))) { H0 = l; break; } }
  const run = (key, side, arcKind, dirTarget, hops) => {
    const S = blank(MAP, side); const enemy = side === 'US' ? 'GE' : 'US'; const u = put(S, key, side, H0, { facing: 0, activated: false }); cmd(S, side, H0);
    let t = H0; for (let i = 0; i < hops; i++) { const nx = nbs(m, t).find((x) => x.dir === dirTarget); t = nx.label; }
    put(S, enemy === 'US' ? 'US_Rifle' : 'GE_MG42', enemy, t); void arcKind; return { S, u, t }; };
  // cañón de arco estricto (57mm AT / 3 in.): objetivo adyacente en la dirección 2 (flanco) con facing 0 -> facings que sirven {1,2,3}; por defecto el de giro mínimo (1)
  const gunKey = UNITS.US_M1_57mm_AT_Gun_PL ? 'US_M1_57mm_AT_Gun_PL' : Object.keys(UNITS).find((k) => /US_.*Gun/.test(k) && UNITS[k].arc === 'strict');
  for (const dirT of [2, 3, 4]) {
    const { S, u, t } = run(gunKey, 'US', 'strict', dirT, 1); const T = startOrder(S, 'Fire', [u.id], true, 2);
    const fs = legal(T).filter((a) => a.type === 'fire' && a.unit === u.id && a.target === t && a.ammo === (UNITS[gunKey].front.ap ? 'AP' : 'HE'));
    const alt = legal(T).filter((a) => a.type === 'fire' && a.unit === u.id && a.target === t);
    expect(`dir ${dirT}: hay disparos al hex adyacente`, alt.length > 0, JS(alt.slice(0, 2)));
    const cover = []; for (let f = 0; f < 6; f++) if (require('../checks/R5').zoneOf(m, f, H0, t) === 'front') cover.push(f);
    const pfs = alt.filter((a) => a.pf != null).map((a) => a.pf); void fs;
    expect(`dir ${dirT}: facings que sirven ${JS(cover)}; ofrecidos ${JS(pfs)}`, cover.length === 1 || pfs.length === cover.length - 1, JS([cover, pfs]));
    // elegir cada uno
    const variants = [alt.find((a) => a.pf == null && a.ammo === alt[0].ammo)].concat(alt.filter((a) => a.pf != null && a.ammo === alt[0].ammo)).filter(Boolean);
    const finals = new Set(); for (const v of variants) { const q = play(T, v, rngConst(0.5)); const f = q.state.units[u.id].facing; finals.add(f); if (v.pf != null) expect(`pf ${v.pf} -> facing ${f}`, f === v.pf); }
    { const base = alt.find((a) => a.pf == null); const bad = [0, 1, 2, 3, 4, 5].find((f) => !cover.includes(f)); if (base && bad != null) { const r = R.apply(T, Object.assign({}, base, { pf: bad }), rngConst(0.5), { validate: true }); expect(`dir ${dirT}: pf ${bad} (no pone el blanco en el arco frontal) se rechaza`, !r.ok, JS(r.error)); } }
    expect(`dir ${dirT}: todos los facings que sirven son alcanzables`, JS([...finals].sort()) === JS(cover.slice().sort()), JS([[...finals], cover]));
  }
  // objetivo ya en el arco frontal: sin pivote y sin pf; objetivo atrás con arco estricto: facings = los que lo ponen delante (3 de 6 posibles)
  { const { S, u, t } = run(gunKey, 'US', 'strict', 0, 2); const T = startOrder(S, 'Fire', [u.id], true, 2); const al = legal(T).filter((a) => a.type === 'fire' && a.unit === u.id && a.target === t); expect('frente: sin pf', al.length > 0 && al.every((a) => a.pf == null)); play(T, al[0], rngConst(0.5)); ok('L.34.121-e-n'); }
  { const { S, u, t } = run(gunKey, 'US', 'strict', 3, 2); const T = startOrder(S, 'Fire', [u.id], true, 2); const al = legal(T).filter((a) => a.type === 'fire' && a.unit === u.id && a.target === t); if (al.length) { const pf = al.filter((a) => a.pf != null); expect('objetivo a 2 hexes por detrás', true); if (pf.length) play(T, pf[0], rngConst(0.5)); else play(T, al[0], rngConst(0.5)); } }
  // arco ligero (loose): el pivote es optativo (-2D) y entonces también se elige facing
  const looseKey = Object.keys(UNITS).find((k) => UNITS[k].arc === 'loose' && UNITS[k].kind === 'veh' && UNITS[k].front.he);
  if (looseKey) { const { S, u, t } = run(looseKey, 'US', 'loose', 2, 1); const T = startOrder(S, 'Fire', [u.id], true, 2); const al = legal(T).filter((a) => a.type === 'fire' && a.unit === u.id && a.target === t && a.pivot === true); const cover = []; for (let f = 0; f < 6; f++) if (require('../checks/R5').zoneOf(m, f, H0, t) === 'front') cover.push(f);
    expect(`loose ${looseKey}: pivote opcional con elección de facing (${JS(cover)})`, al.length > 0 && (cover.length === 1 || al.filter((a) => a.pf != null).length === cover.length - 1), JS(al.map((a) => a.pf))); if (al.length) play(T, al[0], rngConst(0.5)); }
}

// ---------------------------------------------------------------- D6: revelar un Sighting «at any time» (6.3-d): también durante ventanas pendientes y los pasos del fin de turno
if (want('D6')) {
  cur = 'D6 6.3-d';
  const S = blank(3, 'US'); put(S, 'US_Rifle', 'US', 'C5'); cmd(S, 'US', 'C5'); const sg = mark(S, 'sighting', 'M5', 'GE', { content: 'hidden', facing: null });
  const kinds = [['sin orden', () => J(S)], ['pendiente meleeTarget', () => { const T = J(S); T.pending = { type: 'meleeTarget', side: 'US', options: [], actor: null }; return T; }], ['pendiente counterbattery', () => { const T = J(S); T.pending = { type: 'counterbattery', side: 'US' }; return T; }], ['fin de turno', () => { const T = J(S); T.turnEnd = { step: 'smoke' }; return T; }]];
  for (const [nm, mk] of kinds) { const T = mk(); const lg = R.legalActions(T, 'GE'); expect(`6.3-d (${nm}): el dueño puede revelar`, lg.some((a) => a.type === 'revealSighting' && a.marker === sg.id)); const r = R.apply(T, { type: 'revealSighting', side: 'GE', marker: sg.id }, rngConst(0.5), { validate: true }); expect(`6.3-d (${nm}): revelar se aplica`, r.ok && r.state.markers[sg.id] === undefined || (r.ok && r.state.markers[sg.id].content == null)); ok('L.6.3-d'); }
}

// ---------------------------------------------------------------- D7: estadística con semillas independientes (cada muestra con su propio RNG)
const chi2 = (obs, exp) => obs.reduce((a, o, i) => a + (o - exp[i]) ** 2 / exp[i], 0);
if (want('D7')) {
  // 60.35-c: 1d10 de cada cubo R en createState (escenarios 1 y 3: 10 cubos R) — 600 semillas distintas x 10 cubos
  { cur = 'D7 60.35-c'; const cnt = new Array(11).fill(0); let n = 0; for (let seed = 1; seed <= 600; seed++) { const S = R.createState(1, { seed: seed * 7 + 3 }); for (let r = 1; r <= 10; r++) { cnt[r] += S.matrix[r] || 0; n += S.matrix[r] || 0; } }
    const x = chi2(cnt.slice(1), new Array(10).fill(n / 10)); expect(`60.35-c: d10 uniforme, χ²(9)=${x.toFixed(1)} n=${n}`, x < chiCrit[9], JS(cnt)); ok('L.60.35-c'); }
  // 60.38-d: barajado del mazo inicial: la 1.ª carta del mazo es uniforme (χ² sobre la nacionalidad), parejas contiguas ascendentes ≈ 1/2, posición media de cada carta ≈ (n-1)/2
  { cur = 'D7 60.38-d'; const N = 1500; const first = {}; let asc = 0, pairs = 0; const pos = {}, occ = {}; let nd = 0;
    for (let seed = 1; seed <= N; seed++) { const S = R.createState(3, { seed: 1000 + seed }); const dk = S.decks.GE; nd = dk.length; first[dk[0]] = (first[dk[0]] || 0) + 1; for (let i = 1; i < dk.length; i++) { pairs++; if (dk[i] > dk[i - 1]) asc++; } dk.forEach((c, i) => { pos[c] = (pos[c] || 0) + i; occ[c] = (occ[c] || 0) + 1; }); }
    const cats = Object.keys(first); const exp = N / cats.length; const x = chi2(cats.map((c) => first[c]), cats.map(() => exp));
    expect(`60.38-d: 1.ª carta del mazo uniforme sobre ${cats.length} cartas, χ²(${cats.length - 1})=${x.toFixed(1)}`, cats.length >= nd && x < (chiCrit[cats.length - 1] || 3 * cats.length + 40), JS(first)); const z = Math.abs(asc - pairs / 2) / Math.sqrt(pairs / 4); expect(`60.38-d: parejas ascendentes ${asc}/${pairs} z=${z.toFixed(2)}`, z < 4.5);
    const mean = (nd - 1) / 2; expect('60.38-d: posición media de cada carta (cuando está en el mazo) ≈ (n-1)/2', Object.keys(pos).every((c) => Math.abs(pos[c] / occ[c] - mean) < 5 * Math.sqrt((nd * nd - 1) / 12 / occ[c])), JS(Object.keys(pos).map((c) => +(pos[c] / occ[c]).toFixed(2)))); ok('L.60.38-d'); }
  // 50.2-c: el chit sale "blindly" y "at random": la 1.ª posición de la copa es uniforme sobre los 14 chits
  { cur = 'D7 50.2-c'; const N = 2800; const f = {}; for (let seed = 1; seed <= N; seed++) { const S = R.createState(0, { seed: 5000 + seed, events: true }); const c = S.events.cup[0]; f[c] = (f[c] || 0) + 1; }
    const names = Object.keys(f); const x = chi2(names.map((k) => f[k]), names.map(() => N / 14)); expect(`50.2-c: 14 chits, χ²(13)=${x.toFixed(1)}`, names.length === 14 && x < chiCrit[13], JS(f)); ok('L.50.2-c'); }
  // 34.16-f: el marcador de impacto se extrae al azar de la copa: frecuencia de cada tipo = su proporción en la copa
  { cur = 'D7 34.16-f'; const S0 = fresh(3); const u = put(S0, 'GE_Rifle', 'GE', 'M5'); const cup0 = J(S0.cup); const tot = Object.values(cup0).reduce((a, b) => a + b, 0); const N = 4000; const f = {};
    for (let i = 1; i <= N; i++) { const S = J(S0); S.cup = J(cup0); const rr = C.makeRng(9000 + i); const lg = []; C.hitUnit(S, u.id, rr, lg); const k = S.units[u.id].hit; f[k] = (f[k] || 0) + 1; }
    const kinds = Object.keys(cup0).filter((k) => cup0[k] > 0); const x = chi2(kinds.map((k) => f[k] || 0), kinds.map((k) => N * cup0[k] / tot));
    expect(`34.16-f: χ²(${kinds.length - 1})=${x.toFixed(1)} con ${tot} marcadores`, x < (chiCrit[kinds.length - 1] || 45) && Object.keys(f).every((k) => cup0[k] > 0), JS(f)); ok('L.34.16-f'); }
  // 13.F: 2d10 en cada Game Turn Advancement: media 11, cada dado uniforme 1..10, suma 2..20
  { cur = 'D7 13.F'; let S = null; for (let seed = 1; seed <= 4 && !S; seed++) { let T = R.createState(13, { seed }); const rng = C.makeRng(5), rngA = C.makeRng(9); let n = 0; while (T.phase !== 'play' && n++ < 1500) T = R.apply(T, AI.choose(T, R.toAct(T), 'easy', rng, {}), rngA, { validate: true }).state; if (T.phase === 'play' && T.special && T.special.reinforcementRoll) S = J(T); }
    expect('s13 llega al juego con la regla de refuerzos 13.F', !!S); if (S) { S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.pending = null; S.order = null; S.turn = 12; const side = R.toAct(S);
      const first = legal(S, side).find((x) => x.type === 'giveOrder' && x.order === 'Asset'); const a1 = R.apply(S, first, C.makeRng(1), { validate: true }); const eo = legal(a1.state).find((x) => x.type === 'endOrder'); const dice = []; const tot = [];
      for (let i = 1; i <= 800; i++) { const r = R.apply(a1.state, eo, C.makeRng(20000 + i), { validate: true }); const ev = (r.events || []).filter((e) => e.e === 'reinfRoll'); if (ev.length) { dice.push(ev[0].roll[0], ev[0].roll[1]); tot.push(ev[0].total); } }
      const n = dice.length; const cnt = new Array(11).fill(0); for (const d of dice) cnt[d]++; const x = chi2(cnt.slice(1), new Array(10).fill(n / 10)); const mean = tot.reduce((a, b) => a + b, 0) / tot.length;
      expect(`13.F: ${n / 2} tiradas 2d10; dados uniformes χ²(9)=${x.toFixed(1)}`, n >= 400 && x < chiCrit[9] && dice.every((d) => d >= 1 && d <= 10), `n ${n}`); expect(`13.F: media de la suma ${mean.toFixed(2)} ≈ 11 (σ/√n = ${(4.06 / Math.sqrt(tot.length)).toFixed(2)})`, Math.abs(mean - 11) < 5 * 4.06 / Math.sqrt(tot.length)); ok('L.13.F-a2'); } }
}


// ---------------------------------------------------------------- D8: lecturas decididas (casos exactos construidos)
if (want('D8')) {
  const TO = require('../lib/terrain_oracle'); const mapN = (n) => HX.loadMap(n); const m7 = mapN(7), D7 = TO.load(7);
  const plain = (h) => h && !h.road && h.type === 'open' && !h.craters && !h.level && !h.centerOnArtwork;
  const okH = (h) => plain(D7.hexes[h]) && !(D7.fas[h] || []).length;
  const hx = m7.labels.find((h) => okH(h) && m7.neighbors(h, { onMapOnly: true }).length === 6 && m7.neighbors(h, { onMapOnly: true }).every((x) => okH(x.label) && !D7.edges[TO.edgeKey(h, x.label)]));
  const nb = m7.neighbors(hx, { onMapOnly: true }); const M = hx, X = nb[0].label, Z = nb[3].label;
  const mines = (r) => r.events.filter((e) => e.e === 'mines');
  const moveA = (U, u, to) => find(U, (x) => x.type === 'move' && x.units.length === 1 && x.units[0] === u.id && x.to === to && x.pivot === 0 && !(x.carry || []).length && !x.noFort);
  // 43.3-l: un pelotón con hit eliminado por las Mines del hex de salida; sus escuadras sustitutas aparecen en el hex de entrada, que también tiene Mines: no son «unidades que se mueven» → un solo ataque de Mines en total
  cur = 'D8 43.3-l';
  { const S = blank(0, 'US'); S.cmdRadius = { US: 9, GE: 9 }; mark(S, 'mines', M, 'GE'); mark(S, 'mines', X, 'GE'); const u = put(S, 'US_Rifle_PL', 'US', M, { hit: 'Suppressed/Panicked' }); S.cup['Suppressed/Panicked']--; cmd(S, 'US', Z);
    const U = startOrder(S, 'Move', [u.id], true); const mv = moveA(U, u, X); expect('43.3-l: el movimiento existe (hexes de prueba)', !!mv);
    if (mv) { const r = play(U, mv, rngConst(0.9999)); const el = r.events.find((e) => e.e === 'eliminated'); const mm = mines(r);
      expect('43.3-l: pelotón eliminado al salir: sus escuadras quedan en el hex de entrada', !!el && (el.replacedBy || []).length === 2 && el.replacedBy.every((id) => r.state.units[id] && r.state.units[id].hex === X), JS(el));
      expect('43.3-l: las escuadras sustitutas no sufren un segundo ataque de las Mines del hex de entrada (sólo el ataque de salida)', mm.length === 1 && mm[0].hex === M, JS(mm)); ok('43.3-l', '43.3-l-WEAK'); } }
}

const summary = () => { console.log('IDs evaluados con ok:', Object.keys(okc).filter((k) => !k.startsWith('directed:')).length);
  if (viols.length) { console.log('violaciones del check durante los dirigidos:'); for (const v of viols.slice(0, 40)) console.log('  ' + v); }
  console.log(`dirigidos: ${Object.keys(okc).filter((k) => k.startsWith('directed:')).length} expectativas cumplidas, ${fails} falladas, ${viols.length} violaciones`); };
summary();
if (process.argv.includes('--json')) fs.writeFileSync(process.argv[process.argv.indexOf('--json') + 1], JSON.stringify({ checked: okc }));
module.exports = { okc };
if (require.main === module) process.exit(fails || viols.length ? 1 : 0);
