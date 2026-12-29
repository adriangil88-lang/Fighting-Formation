'use strict';
// Escenarios dirigidos del bloque R1b (cierre de pendientes R1-R6/P1/R2): construyen estados a mano con createState + acciones reales, pasan cada transición por el MISMO check (checks/R1b.js, y R5/R6/P1 en
// las secciones que lo piden) y comparan esperado (derivado del TEXTO) vs real. `node audit/oracle/directed/R1b.js [--json out.json] [--only D1,D2..]`
const R = require('../../../engine/rules'), C = require('../../../engine/core'), HX = require('../../../engine/hex'), AI = require('../../../ai/ai');
const FR = require('../../../engine/fire');
const UNITS = require('../../../engine/units.json');
const TO = require('../lib/terrain_oracle');
const LO = require('../lib/los_oracle');
const HITS = require('../lib/d_hits_img');
const chk = require('../checks/R1b');
const R4 = require('../checks/R4'), R5 = require('../checks/R5'), R6 = require('../checks/R6'), P1 = require('../checks/P1');
const fs = require('fs'), path = require('path');
const okc = {}, viols = [], skips = {}; let fails = 0, cur = '';
const argv = process.argv.slice(2); const only = argv.includes('--only') ? new Set(argv[argv.indexOf('--only') + 1].split(',')) : null;
const want = (d) => !only || only.has(d);
const ctx = { viol(id, m) { viols.push(`[${cur}] ${id}: ${m}`); }, ok(id) { okc[id] = (okc[id] || 0) + 1; }, skip(id, why) { skips[id + ' ' + why] = 1; }, clone: (x) => JSON.parse(JSON.stringify(x)) };
const expect = (name, cond, extra) => { if (!cond) { fails++; console.log(`✗ ${cur}: ${name} ${extra || ''}`); } else okc['directed:' + name] = (okc['directed:' + name] || 0) + 1; };
const ok = (...ids) => ids.forEach((i) => ctx.ok(i));
const mkRng = (f) => { let i = 0; const r = () => f(i++); r.getState = () => 1; r.setState = () => {}; return r; };
const rngConst = (v) => mkRng(() => v);
const seq = (list, d) => { let i = 0; const r = () => (i < list.length ? list[i++] : (d == null ? 0.5 : d)); r.getState = () => 1; r.setState = () => {}; return r; };
const dieAt = (v, size) => (v - 0.5) / size;
const J = (x) => JSON.parse(JSON.stringify(x));
const near = (a, b) => Math.abs(a - b) < 1e-9;
let nstep = 0;
// cada transición pasa por R1b y por los checks de los bloques cuya regla se ejerce (todos con init previo sobre el estado inicial de la sección)
const MODS = [chk, R4, R5, R6, P1];
function play(S, a, rng) { const side = a.type === 'fateReroll' ? a.side : R.toAct(S); const r = R.apply(S, a, rng || rngConst(0.5), { validate: true }); if (!r.ok) throw new Error('rechazada ' + JSON.stringify(a) + ': ' + r.error);
  for (const m of MODS) m.step(ctx, { prev: S, action: a, next: r.state, events: r.events, side, n: nstep++, sc: S.scenario, seed: 0 }); return r; }
const legal = (S, side) => R.legalActions(S, side || R.toAct(S));
const find = (S, f, side) => legal(S, side).find(f);
function fresh(sc) { let S = R.createState(sc, { seed: 1 }); const rng = C.makeRng(77), rngA = C.makeRng(99); let n = 0; while (S.phase !== 'play' && n++ < 900) { const side = R.toAct(S); const a = AI.choose(S, side, 'easy', rng, {}); S = R.apply(S, a, rngA, { validate: true }).state; } S = J(S); S.hands = { US: [], GE: [] }; return S; }
function blank(sc, side, map) { const S = fresh(sc); if (map != null) S.map = map; S.units = {}; for (const k of Object.keys(S.markers)) if (S.markers[k].type !== 'command') delete S.markers[k]; S.pending = null; S.order = null; S.special = {}; S.init = side === 'US' ? 12 : -12; S.matrix = new Array(11).fill(0); for (let r = 1; r <= 10; r++) S.matrix[r] = 1; S.used = 0; S.cmdRadius = { US: 9, GE: 9 }; S.breaches = {};
  for (const mk of Object.values(S.markers)) if (mk.type === 'command') { mk.loc = 'available'; mk.hex = null; mk.face = 'mission'; } return S; }
const cmd = (S, side, hex, face) => { const mk = Object.values(S.markers).find((k) => k.type === 'command' && k.side === side && k.loc !== 'map'); mk.loc = 'map'; mk.hex = hex; mk.face = face || 'mission'; return mk; };
const put = (S, key, side, hex, props) => C.spawnUnit(S, key, side, hex, Object.assign({ loc: 'map', force: 0 }, props || {}));
const mark = (S, type, hex, side, extra) => { const id = C.newId(S, 'm'); S.markers[id] = Object.assign({ id, type, hex, loc: 'map', side: side || 'GE' }, extra || {}); return S.markers[id]; };
function giveOrder(S, orderName, rowMin) { const a = legal(S).filter((x) => x.type === 'giveOrder' && x.order === orderName && (!rowMin || x.row >= rowMin)).sort((p, q) => p.row - q.row)[0]; if (!a) throw new Error('sin orden ' + orderName); return play(S, a).state; }
function startOrder(S, orderName, ids, begin, rowMin) { S = giveOrder(S, orderName, rowMin);
  for (const id of ids) { const act = find(S, (x) => x.type === 'activate' && x.unit === id); if (!act) throw new Error('no se puede activar ' + id + ' (' + (S.units[id] && S.units[id].key) + ' init ' + S.init + ')'); S = play(S, act).state; }
  if (begin) S = play(S, find(S, (x) => x.type === 'begin')).state; return S; }
/** cierra las ventanas de reacción abiertas (el rival pasa) */
const settle = (S) => { let n = 0; while (S.pending && n++ < 8) { const p = find(S, (x) => x.type === 'passReaction'); if (!p) break; S = play(S, p).state; } return S; };
const initAll = (S, sc) => { for (const m of MODS) if (m.init) m.init(ctx, S, { sc: sc != null ? sc : S.scenario, seed: 0, events: false }); };
const mapN = (n) => HX.loadMap(n);
const nbs = (m, h) => m.neighbors(h, { onMapOnly: true });
const cdist = (m, a, b) => { const x = m.toCube(a), y = m.toCube(b); const dx = x.x - y.x, dz = x.z - y.z; return (Math.abs(dx) + Math.abs(dz) + Math.abs(dx + dz)) / 2; };
/** hex abierto llano (sin carretera/cráter/nivel) con sus seis vecinos también llanos: parche para pruebas de movimiento/combate */
function plainHex(n) { const D = TO.load(n), m = mapN(n); const flat = (h) => { const q = D.hexes[h]; return q && q.type === 'open' && !q.road && !q.craters && !q.level && !q.centerOnArtwork && !(D.fas[h] || []).length; };
  for (const l of m.labels) if (flat(l)) { const ns = nbs(m, l); if (ns.length === 6 && ns.every((x) => flat(x.label) && !D.edges[[l, x.label].sort().join('|')])) return l; } return null; }
const SC = 3, MAP = 11;
const H0 = plainHex(MAP);

// ---------------------------------------------------------------- D1: 35.3-d — el JUGADOR elige qué infantería reclama la cobertura 0 (más elegibles que cupo)
if (want('D1')) {
  cur = 'D1 35.3-d';
  const m = mapN(MAP); const ns = nbs(m, H0); const dest = ns.find((x) => x.dir === 0).label; const foe = nbs(m, dest).map((x) => x.label).find((l) => l !== H0 && cdist(m, l, H0) === 2 && TO.load(MAP).hexes[l].type === 'open');
  const mk = (vehs, infs) => { const S = blank(MAP, 'US', MAP); const vs = vehs.map((k) => put(S, k, 'US', H0, { facing: 0 })); const is = infs.map((k) => put(S, k, 'US', H0, { facing: 0 })); cmd(S, 'US', H0); initAll(S, SC);
    const g = put(S, 'GE_MG42', 'GE', foe, { facing: 3 }); S.hands.GE = []; void g; const U = startOrder(S, 'Move', vs.concat(is).map((x) => x.id), true); return { U, vs, is }; };
  const variants = (U, ids, to) => legal(U).filter((x) => x.type === 'move' && x.to === to && x.units.length === ids.length && ids.every((i) => x.units.includes(i)) && x.pivot === 0 && !x.breach && (x.carry || []).length === 0 && !x.noFort);
  const exp = (name, vehs, infs, n, sizeExp) => {
    const { U, vs, is } = mk(vehs, infs); const ids = vs.concat(is).map((x) => x.id); const va = variants(U, ids, dest);
    const sets = chk.maximalSets(vs.concat(is).map((x) => U.units[x.id]));
    expect(`35.3-d ${name}: ${n} reparto(s) maximales (oráculo)`, sets.length === n && sets.every((s) => s.length === sizeExp), JSON.stringify(sets));
    expect(`35.3-d ${name}: variantes ofrecidas == repartos maximales`, new Set(va.map((x) => JSON.stringify((x.ca || []).slice().sort()))).size === n && va.length === n, JSON.stringify(va.map((x) => x.ca)));
    ok('b.35.3-d');
    { const log = []; const act = drive(loadUI(), va, U, (f, vals) => vals[vals.length - 1].v, log);   // UI: el asistente pregunta «ca» con etiquetas distintas
      expect(`35.3-d ${name}: el asistente de la UI pregunta qué infantería reclama (${log.map((x) => x.field)})`, !!act && !log.bad && log.length === 1 && log[0].field === 'ca', (log.bad || '') + J(log)); ok('b.35.3-d-ui'); }
    for (const a of va) { const r = play(U, a, rngConst(0.5)); const flagged = is.filter((x) => r.state.units[x.id].combinedArms).map((x) => x.id).sort();
      expect(`35.3-d ${name}: aplicada la elección ${JSON.stringify(a.ca)}`, JSON.stringify(flagged) === JSON.stringify((a.ca || []).slice().sort()), JSON.stringify(flagged)); }
    return { U, vs, is, va };
  };
  // (a) escuadra blindada + 2 escuadras de infantería: 1 reclama (2 repartos)
  { const t = exp('M4A1 + 2 Rifle', ['US_M4A1'], ['US_Rifle', 'US_Rifle'], 2, 1);
    // la elegida recibe cobertura 0 en Op Fire y la otra -1 (35.3 + Terrain Chart): se comprueba con la ventana real
    for (const a of t.va) { const r = play(t.U, a, rngConst(0.5)); const w = r.state.pending; if (w && w.type === 'opFire') { const of = legal(r.state).filter((x) => x.type === 'opFire'); if (of.length) { const q = play(r.state, of[0], rngConst(0.5)); const d = q.events.filter((e) => e.e === 'defense');
      const claimed = new Set(a.ca); const okC = d.every((e) => (claimed.has(e.unit) ? e.cover === 0 : t.is.some((i) => i.id === e.unit) ? e.cover === -1 : true));
      expect('35.3-d: cobertura 0 sólo para la escuadra elegida', okC, JSON.stringify(d.map((e) => [e.unit, e.cover]))); ok('b.35.3-d'); } } } }
  // (b) pelotón blindado + 4 escuadras: hasta 3 (4 repartos);
  exp('M4A1_PL + 4 Rifle', ['US_M4A1_PL'], ['US_Rifle', 'US_Rifle', 'US_Rifle', 'US_Rifle'], 4, 3);
  // (c) dos escuadras blindadas + 3 escuadras de infantería: 2 reclaman (3 repartos)
  exp('2 M4A1 + 3 Rifle', ['US_M4A1', 'US_M4A1'], ['US_Rifle', 'US_Rifle', 'US_Rifle'], 3, 2);
  // (d) pelotón blindado + pelotón de infantería + escuadra: o el pelotón o la escuadra (2 repartos de tamaño 1)
  exp('M4A1_PL + Rifle_PL + Rifle', ['US_M4A1_PL'], ['US_Rifle_PL', 'US_Rifle'], 2, 1);
  // (e) sin ambigüedad: escuadra blindada + 1 escuadra -> no hay campo `ca` (un solo reparto) y se aplica; blindado + pelotón de infantería con escuadra blindada: nadie reclama
  { const { U, vs, is } = mk(['US_M4A1'], ['US_Rifle']); const va = variants(U, vs.concat(is).map((x) => x.id), dest);
    expect('35.3-d: sin más elegibles que cupo no hay variantes de elección', va.length === 1 && va[0].ca === undefined, JSON.stringify(va.map((x) => x.ca))); const r = play(U, va[0], rngConst(0.5)); expect('35.3-a: la única escuadra reclama', r.state.units[is[0].id].combinedArms === true); ok('b.35.3-a'); }
  { const { U, vs, is } = mk(['US_M4A1'], ['US_Rifle_PL']); const va = variants(U, vs.concat(is).map((x) => x.id), dest); const r = play(U, va[0], rngConst(0.5)); expect('35.3-b: pelotón de infantería con una escuadra blindada no reclama', !r.state.units[is[0].id].combinedArms && va.length === 1); ok('b.35.3-b'); }
  { const { U, vs, is } = mk(['US_Mack_Truck'], ['US_Rifle']); const va = variants(U, vs.concat(is).map((x) => x.id), dest); const r = va.length ? play(U, va[0], rngConst(0.5)) : null; expect('35.3-a: un vehículo no blindado (camión) no da cobertura 0', !!r && !r.state.units[is[0].id].combinedArms); ok('b.35.3-b'); }
  // determinista: sin `ca` (acción sin elección explícita) el cupo sigue vigente: 1 escuadra blindada cubre como mucho a UNA escuadra (35.3-a) / pelotón blindado a 3 escuadras (35.3-b)
  for (const [nm, vv, ii, cap] of [['M4A1 + 2 Rifle', ['US_M4A1'], ['US_Rifle', 'US_Rifle'], 1], ['M4A1_PL + 4 Rifle', ['US_M4A1_PL'], ['US_Rifle', 'US_Rifle', 'US_Rifle', 'US_Rifle'], 3]]) {
    const { U, vs, is } = mk(vv, ii); const va = variants(U, vs.concat(is).map((x) => x.id), dest); const a0 = Object.assign({}, va[0]); delete a0.ca; const r = R.apply(J(U), a0, rngConst(0.5), { validate: false }); if (!r.ok) console.log('ERR', r.error);
    const n = is.filter((x) => r.state.units[x.id].combinedArms).length; expect(`35.3 sin ca (${nm}): cupo ${cap} reclaman cobertura 0`, n === cap, `reclaman ${n}`); ok('b.35.3-a'); }
  // negativo sintético: el check detecta un reparto no ofrecido / aplicado distinto
  { const { U, vs, is } = mk(['US_M4A1'], ['US_Rifle', 'US_Rifle']); const va = variants(U, vs.concat(is).map((x) => x.id), dest); const r = R.apply(U, va[0], rngConst(0.5), { validate: true });
    const bad = J(r.state); bad.units[is[0].id].combinedArms = true; bad.units[is[1].id].combinedArms = true; const cap = []; const c2 = { viol: (id) => cap.push(id), ok() {}, skip() {} };
    chk.step(c2, { prev: U, action: va[0], next: bad, events: r.events, side: 'US', n: 0, sc: SC, seed: 0 }); expect('el check detecta que reclaman las dos escuadras con un solo blindado', cap.includes('b.35.3-b'), JSON.stringify(cap));
    const a2 = Object.assign({}, va[0]); delete a2.ca; const c3 = []; chk.step({ viol: (id) => c3.push(id), ok() {}, skip() {} }, { prev: U, action: a2, next: r.state, events: r.events, side: 'US', n: 0, sc: SC, seed: 0 }); expect('el check detecta que el motor decide sin `ca` cuando hay elección', c3.includes('b.35.3-d'), JSON.stringify(c3)); }
}

// ---------------------------------------------------------------- D2: 35-f/35-g — grupo en curso; quien aún está en el hex de salida puede unirse (lectura documentada); otros hexes no
if (want('D2')) {
  cur = 'D2 35-f/g';
  const m = mapN(MAP); const ns = nbs(m, H0); const d0 = ns.find((x) => x.dir === 0).label, d1 = ns.find((x) => x.dir === 5).label;
  const S = blank(MAP, 'US', MAP); const a = put(S, 'US_Rifle', 'US', H0, { facing: 0 }), b = put(S, 'US_Rifle', 'US', H0, { facing: 0 }), c = put(S, 'US_Rifle', 'US', d1, { facing: 0 }); cmd(S, 'US', H0); initAll(S, SC);
  const U = startOrder(S, 'Move', [a.id, b.id, c.id], true); const moves = (St) => new Set(legal(St).filter((x) => x.type === 'move').flatMap((x) => x.units));
  expect('35-g: se ofrece mover juntas a las unidades del mismo hex', legal(U).some((x) => x.type === 'move' && x.units.length === 2 && x.units.includes(a.id) && x.units.includes(b.id))); ok('b.35-g');
  const mv = find(U, (x) => x.type === 'move' && x.units.length === 1 && x.units[0] === a.id && x.to === d0 && x.pivot === 0 && !x.breach && !x.noFort && (x.carry || []).length === 0);
  const U1 = settle(play(U, mv, rngConst(0.5)).state); const m1 = moves(U1);
  expect('35-f: con `a` a medio mover no se ofrece la unidad de OTRO hex', m1.has(a.id) && !m1.has(c.id)); ok('b.35-f');
  expect('35-f (lectura decidida): una unidad aún en el hex de salida puede unirse al grupo', m1.has(b.id)); ok('b.35-f2-WEAK');
  const U2 = settle(play(U1, { type: 'doneUnit', unit: a.id }, rngConst(0.5)).state); expect('35-f: al terminar `a` (doneUnit) queda libre cualquier unidad', moves(U2).has(c.id) && moves(U2).has(b.id)); ok('b.35-f');
  // grupo de dos que se separa: ambos siguen siendo del grupo hasta terminar
  const g2 = find(U, (x) => x.type === 'move' && x.units.length === 2 && x.units.includes(a.id) && x.units.includes(b.id) && x.to === d0 && x.pivot === 0 && !x.breach && !x.noFort && (x.carry || []).length === 0);
  const V1 = settle(play(U, g2, rngConst(0.5)).state); const mm = moves(V1); expect('35-g: tras mover juntos, los dos miembros pueden seguir por separado y nadie de fuera', mm.has(a.id) && mm.has(b.id) && !mm.has(c.id)); ok('b.35-g', 'b.35-f');
}

// ---------------------------------------------------------------- D3: 8.2-a / 34.231 — Smoke en el hex de la melé (5 pleno, 2 agotado), terreno ignorado
if (want('D3')) {
  cur = 'D3 8.2-a melé';
  let woodsAt = null; for (let n = 0; n <= 13 && !woodsAt; n++) { const D = TO.load(n); const l = mapN(n).labels.find((x) => D.hexes[x].type === 'woods' && !D.hexes[x].road && !D.hexes[x].level && !(D.fas[x] || []).length); if (l) woodsAt = { n, l }; }
  const run = (n, hex, smoke, extra) => { const S = blank(MAP, 'US', n); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'US_Rifle', 'US', hex, { facing: 0 }); put(S, 'GE_Rifle', 'GE', hex, { facing: 3 }); cmd(S, 'US', hex); if (smoke) mark(S, 'smoke', hex, 'US', { strength: smoke }); if (extra) extra(S); initAll(S, SC);
    const U = startOrder(S, 'Fire', [a.id], true); const m1 = find(U, (x) => x.type === 'melee' && x.unit === a.id && !x.special); let r = play(U, m1, rngConst(0.9999)); if (r.state.pending && r.state.pending.type === 'meleeTarget') r = play(r.state, find(r.state, (x) => x.type === 'chooseMeleeTarget'), rngConst(0.9999));
    return r.events.find((e) => e.e === 'melee'); };
  expect('hay un hex de bosque llano para probar que el terreno se ignora', !!woodsAt);
  for (const [n, hex, label] of [[MAP, H0, 'abierto'], woodsAt ? [woodsAt.n, woodsAt.l, 'bosque (hindrance de terreno 2: se ignora en melé)'] : [MAP, null, '']]) {
    if (!hex) continue;
    let e = run(n, hex, 0); expect(`34.231: melé en ${label} sin Smoke: hindrance 1`, e && e.hindrance === 1, J(e)); ok('b.8.2-a');
    e = run(n, hex, 5); expect(`8.2-a: melé en ${label} con Smoke pleno (5): hindrance 5`, e && e.hindrance === 5, J(e)); ok('b.8.2-a', 'b.8.2-a5');
    e = run(n, hex, 2); expect(`8.2-a: melé en ${label} con Smoke agotado (2): hindrance 2`, e && e.hindrance === 2, J(e)); ok('b.8.2-a', 'b.8.2-a2'); }
  // dado <= hindrance: sin efecto (34.232-b) con Smoke 5: dados 5+5 contra TN: la suma 10 no mejora el hindrance 5 -> sigue siendo tirada >= TN decide; dado 1 y 1 -> fallo
  { const S = blank(MAP, 'US', MAP); const a = put(S, 'US_Rifle', 'US', H0, { facing: 0 }); put(S, 'GE_Rifle', 'GE', H0, { facing: 3 }); cmd(S, 'US', H0); mark(S, 'smoke', H0, 'US', { strength: 5 }); initAll(S, SC);
    const U = startOrder(S, 'Fire', [a.id], true); let r = play(U, find(U, (x) => x.type === 'melee' && x.unit === a.id && !x.special), seq([dieAt(5, 10), dieAt(10, 10), 0.5, 0.5, 0.5])); if (r.state.pending && r.state.pending.type === 'meleeTarget') r = play(r.state, find(r.state, (x) => x.type === 'chooseMeleeTarget'), seq([dieAt(5, 10), dieAt(10, 10), 0.5, 0.5, 0.5]));
    const e = r.events.find((x) => x.e === 'melee'); expect('34.232-b con Smoke 5: un dado <= 5 hace fallar (dados 5 y 10)', e && e.miss === true, J(e)); ok('b.8.2-a'); }
  // negativo sintético
  { const S = blank(MAP, 'US', MAP); const a = put(S, 'US_Rifle', 'US', H0, { facing: 0 }); mark(S, 'smoke', H0, 'US', { strength: 5 }); const cap = []; chk.step({ viol: (id) => cap.push(id), ok() {}, skip() {} }, { prev: S, action: { type: 'melee' }, next: S, events: [{ e: 'melee', unit: a.id, hindrance: 1 }], side: 'US', n: 0, sc: SC, seed: 0 });
    expect('el check detecta una melé con Smoke 5 y hindrance 1', cap.includes('b.8.2-a')); }
}

// ---------------------------------------------------------------- D4: escenario 8.B / 26.2-f — Observer Difficulty y accuracy < 1
if (want('D4')) {
  cur = 'D4 8.B / 26.2-f';
  const S0 = fresh(8); const m = mapN(8); const D8 = TO.load(8);
  // hexes adyacentes llanos (terreno-intervalo vacío: hindrance por defecto 1 salvo Smoke)
  let sp = null, sr = null; for (const l of m.labels) { const q = D8.hexes[l]; if (!q || q.type !== 'open' || q.road || q.craters || q.level) continue; for (const n of nbs(m, l)) { const q2 = D8.hexes[n.label]; if (q2 && q2.type === 'open' && !q2.craters && !q2.level) { sp = l; sr = n.label; break; } } if (sp) break; }
  const CARDS = require('../lib/d_cards_img');   // transcripción propia de las cartas (precisión impresa 'acc')
  const GEcards = Object.values(CARDS).filter((c) => c.side === 'GE' && c.acc != null && !c.air).map((c) => [c.n, c]);
  const shoot = (smoke, rollV, cardId, smokeBarrage, side) => { side = side || 'GE'; const S = J(S0); S.hands = { US: side === 'US' ? [cardId] : [], GE: side === 'GE' ? [cardId] : [] }; S.units = {}; for (const k of Object.keys(S.markers)) if (S.markers[k].type !== 'command') delete S.markers[k]; S.pending = null; S.order = null; S.special = Object.assign({}, S.special); S.init = side === 'US' ? 12 : -12; S.matrix = new Array(11).fill(0); for (let r = 1; r <= 10; r++) S.matrix[r] = 1; S.used = 0; S.cmdRadius = { US: 9, GE: 9 };
    for (const mk of Object.values(S.markers)) if (mk.type === 'command') { mk.loc = 'available'; mk.hex = null; mk.face = 'mission'; }
    const c = cmd(S, side, sp); put(S, side === 'GE' ? 'US_Rifle' : 'GE_Rifle', side === 'GE' ? 'US' : 'GE', sr, { facing: 0 }); if (smoke) mark(S, 'smoke', sr, 'US', { strength: smoke }); initAll(S, 8);
    let U = giveOrder(S, 'Asset'); const a = find(U, (x) => x.type === 'playAsset' && x.card === cardId && x.sr === sr && x.spotter === c.id && !!x.smoke === !!smokeBarrage && !x.preplot && !x.wp); const r = play(U, a, seq([dieAt(rollV, 20), 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
    return r.events.find((e) => e.e === 'accuracy'); };
  expect('hexes de prueba llanos adyacentes', !!sp && !!sr, `${sp}-${sr}`);
  if (sp) {
    for (const [card, c] of GEcards) { for (const [smoke, h] of [[0, 1], [2, 2], [5, 5]]) { const e = shoot(smoke, 1, +card);
      expect(`8.B: carta ${card} (${c.title}) con hindrance ${h}: bonus = precisión de la carta (${c.acc}) − ${h}`, e && e.bonus === c.acc - h && e.roll === 1 && e.final === 1 + c.acc - h, J(e)); ok('b.8B-a');
      if (c.smoke) { const e2 = shoot(smoke, 1, +card, true); expect(`8.B: carta ${card} como barrage de HUMO con hindrance ${h}: también resta`, e2 && e2.bonus === c.acc - h, J(e2)); ok('b.8B-b'); }
      // 26.2-f: con la precisión impresa de las cartas alemanas la tirada modificada nunca baja de 1 (mínimo 1 + acc − 5)
      expect(`26.2-f: carta ${card}: tirada modificada >= 1 con la precisión impresa`, e && e.final >= 1, J(e)); } }
    { const e = shoot(5, 1, 10, false, 'US'); expect('8.B: el barrage ESTADOUNIDENSE no resta el hindrance (sólo el alemán)', e && e.bonus === CARDS[10].acc, J(e)); ok('b.8B-a'); }
    ok('b.26.2-f-WEAK');
  }
  // 26.2-f (lectura): un resultado modificado < 1 se trata como 1 (el menor de la rejilla): llamada directa al barrage con precisión −15
  { const S = J(S0); const m8 = C.getMap(S); const sr2 = sr; const log = []; const rng = seq([dieAt(3, 20)]); const res = FR.barrage(S, { side: 'GE', sr: sr2, row: 'MediumBattery', air: false, asset: { barrage: 'MediumBattery', air: false }, accBonus: -15 }, rng, log);
    const e = log.find((x) => x.e === 'accuracy'); const exp = R4.gridTarget(8, m8, sr2, 1);
    expect('26.2-f: modificada < 1 aterriza donde el 1 de la rejilla', e && e.final < 1 ? e.landed === exp : e && e.landed === exp, J(e) + ' esperado ' + exp); ok('b.26.2-f-WEAK'); void res; void m; }
}

// ---------------------------------------------------------------- D5: Melee Tables — filas/columnas Pz III, Tiger II y Jagdpanther (sin contador en units.json: unidades sintéticas)
if (want('D5')) {
  cur = 'D5 melé Pz III / Tiger II / Jagdpanther';
  const SYN = { GE_Pz_III: ['PzIII', 'GE_Stug_III'], GE_Tiger_II: ['TigerII', 'GE_Mark_VI_Tiger'], GE_Jagdpanther: ['Jagdpanther', 'GE_JagdPz_IV'] };
  for (const [k, [, base]] of Object.entries(SYN)) UNITS[k] = J(UNITS[base]);
  try {
    const U1 = (k, side) => ({ key: k, side, id: 'x', loc: 'map' });
    for (const [k, [nm]] of Object.entries(SYN)) {
      expect(`34.2: fila de ${k} = ${nm} (el motor)`, FR.meleeRow(U1(k, 'GE')) === nm && R5.rowOf(U1(k, 'GE')).r === nm, `${FR.meleeRow(U1(k, 'GE'))} / ${J(R5.rowOf(U1(k, 'GE')))}`);
      expect(`34.2: columna de ${k} = ${nm} (el motor)`, FR.meleeCol(U1(k, 'GE')) === nm && R5.colOf(U1(k, 'GE')).c === nm, `${FR.meleeCol(U1(k, 'GE'))} / ${J(R5.colOf(U1(k, 'GE')))}`); ok('b.34.T-names'); }
    // melé real: las celdas impresas (US vehículo vs Pz III/Tiger II/Jagdpanther y GE sintético vs vehículos/infantería US) coinciden con la transcripción de la imagen
    const run = (attKey, attSide, tgtKey, tgtSide) => { const S = blank(MAP, attSide, MAP); const a = put(S, attKey, attSide, H0, { facing: 0 }); const t = put(S, tgtKey, tgtSide, H0, { facing: 3 }); cmd(S, attSide, H0); initAll(S, SC);
      const U = startOrder(S, 'Fire', [a.id], true); const m1 = find(U, (x) => x.type === 'melee' && x.unit === a.id && !x.special); if (!m1) return { a, t, none: true };
      let r = play(U, m1, rngConst(0.5)); if (r.state.pending && r.state.pending.type === 'meleeTarget') r = play(r.state, find(r.state, (x) => x.type === 'chooseMeleeTarget' && x.unit === t.id), rngConst(0.5)); return { a, t, e: r.events.find((e) => e.e === 'melee'), S: U }; };
    let cells = 0, gaps = 0;
    for (const synK of Object.keys(SYN)) {
      for (const usK of ['US_Rifle', 'US_Rifle_PL', 'US_M4A1', 'US_M8_Armored_Car', 'US_M10_GMC', 'US_M4A3_E8', 'BR_Churchill_Croc', 'US_Engineer', 'US_M1917_MG', 'US_M1_57mm_AT_Gun']) { if (!UNITS[usK]) continue;
        const q = run(usK, 'US', synK, 'GE'); if (q.none || !q.e) { continue; } const T = R5.tnOf(q.S.units[q.a.id], q.S.units[q.t.id], false);
        if (T.known) { cells++; expect(`34.2: ${usK} -> ${synK}: TN impreso ${T.tn}`, q.e.tn === T.tn, `${q.e.tn} vs ${T.tn}`); } else gaps++;
        const q2 = run(synK, 'GE', usK, 'US'); if (q2.none || !q2.e) continue; const T2 = R5.tnOf(q2.S.units[q2.a.id], q2.S.units[q2.t.id], false);
        if (T2.known) { cells++; expect(`34.2: ${synK} -> ${usK}: TN impreso ${T2.tn}`, q2.e.tn === T2.tn, `${q2.e.tn} vs ${T2.tn}`); } else gaps++; } }
    expect('34.2: se compararon celdas impresas de las tres filas/columnas nuevas', cells >= 30, String(cells)); ok('b.34.T-cells'); ctx.skip('b.34.T-jagdpanther-WEAK', `${gaps} celdas sin valor impreso (columna Jagdpanther frente a infantería/cañón US)`); ok('b.34.T-jagdpanther-WEAK');
    // mutación del propio oráculo: sin la regla en el motor, el 'Rifle' por defecto daría otra celda
    expect('34.2: Tiger II no cae en Rifle (celda distinta a la de Rifle)', R5.tnOf({ key: 'US_M4A1', side: 'US' }, { key: 'GE_Tiger_II', side: 'GE' }, false).tn !== R5.tnOf({ key: 'US_M4A1', side: 'US' }, { key: 'GE_Rifle', side: 'GE' }, false).tn);
  } finally { for (const k of Object.keys(SYN)) delete UNITS[k]; }
}

// ---------------------------------------------------------------- D6: 42.11-f — Bog Check estadístico (>= 30 tiradas): proporción de Immobilized de la copa (tabla propia de marcadores)
if (want('D6')) {
  cur = 'D6 42.11-f Bog';
  let pr = null; for (let n = 0; n <= 13 && !pr; n++) { const D = TO.load(n); for (const k of Object.keys(D.edges)) { if (D.edges[k] !== 'bocage') continue; const [a, b] = k.split('|'); for (const [f, t] of [[a, b], [b, a]]) { const hf = D.hexes[f], ht = D.hexes[t]; if (hf && ht && hf.type === 'open' && ht.type === 'open' && !hf.road && !ht.road && !hf.level && !ht.level && !hf.craters && !ht.craters && !(D.fas[f] || []).length && !(D.fas[t] || []).length) { pr = { n, from: f, to: t }; break; } } if (pr) break; } }
  expect('hay una pareja de hexes con bocage llano para el Bog Check', !!pr);
  if (pr) {
    const m = mapN(pr.n); const dir = nbs(m, pr.from).find((x) => x.label === pr.to).dir;
    const base = (() => { const S = blank(MAP, 'GE', pr.n); const u = put(S, 'GE_Pz_IV_H', 'GE', pr.from, { facing: dir }); cmd(S, 'GE', pr.from); initAll(S, SC); return { U: startOrder(S, 'Move', [u.id], true), u }; })();
    const mvA = find(base.U, (x) => x.type === 'move' && x.units.length === 1 && x.units[0] === base.u.id && x.to === pr.to && x.pivot === 0 && !x.breach && !x.noFort && (x.carry || []).length === 0);
    expect('el vehículo oruga puede intentar cruzar el bocage', !!mvA);
    const N = 1500; let nImm = 0; const byPair = {}; const mkr = (seed) => { const r0 = C.makeRng(seed); return r0; };
    for (let i = 0; i < N; i++) { const r = R.apply(base.U, mvA, mkr(1000 + i), { validate: true }); const b = r.events.find((e) => e.e === 'bog'); if (!b) { expect('cada cruce de bocage hace un Bog Check', false); break; }
      for (const m2 of [chk]) m2.step(ctx, { prev: base.U, action: mvA, next: r.state, events: r.events, side: 'GE', n: nstep++, sc: SC, seed: 0 });
      if (b.immobilized) { nImm++; const k = r.state.units[base.u.id].hit; byPair[k] = (byPair[k] || 0) + 1; } }
    const p = chk.P_IMM, sd = Math.sqrt(N * p * (1 - p)), z = (nImm - N * p) / sd;
    expect(`42.11-f: ${nImm} inmovilizados de ${N} (esperado ${(N * p).toFixed(1)} = ${(p * 100).toFixed(2)} % de la copa; z=${z.toFixed(2)})`, Math.abs(z) < 4.0, `z=${z}`); ok('b.42.11-f');
    // la copa es una extracción por marcador (78): entre los Immobilized, cada pareja sale en proporción a su recuento
    let chi = 0, df = 0; for (const [k, c] of chk.IMM_PAIRS) { const e = nImm * c / chk.IMM_PAIRS.reduce((s, [, n]) => s + n, 0); const o = Object.entries(byPair).filter(([kk]) => kk === k || (kk.includes('/') ? kk === k : false)).reduce((s, [, v]) => s + v, 0); chi += (o - e) * (o - e) / Math.max(e, 1e-9); df++; }
    const keys = Object.keys(byPair); expect('42.11-f: los marcadores inmovilizados son los de la tabla (Pinned|Shaken/Immobilized)', keys.every((k) => chk.IMM_PAIRS.some(([kk]) => kk === k)), J(keys));
    expect(`42.11-f: reparto por pareja compatible con 10:5 (chi² ${chi.toFixed(2)}, gl ${df - 1})`, chi < 16.3 * Math.max(1, (df - 1) / 1), J(byPair));
    // negativo sintético: el contraste binomial detecta una proporción falsa
    const cap = []; chk.binom({ viol: (id) => cap.push(id), ok() {}, skip() {} }, 'b.42.11-f', 300, 150, 300 * p, 'sintético'); expect('el contraste detecta 50 % de inmovilizados', cap.includes('b.42.11-f')); }
}

// ---------------------------------------------------------------- UI: el asistente de acciones de la web (web/src/app.js) ejecutado SIN navegador: se extrae su lógica pura (diffFields/distinct/hexOfValue) y se alimenta con las acciones legales reales
function loadUI() {
  const src = fs.readFileSync(path.join(__dirname, '../../../web/src/app.js'), 'utf8');
  const a = src.indexOf('  const HEXF = ['), b = src.indexOf('  // ---------------------------------------------------------------- asistente de acciones (wizard)');
  if (a < 0 || b < 0) throw new Error('no se localiza el asistente de acciones en app.js');
  global.window = global; global.FFEngine = { require: (p) => require('../../../engine/' + p.replace(/^\.\//, '')) }; require('../../../web/src/names.js');
  const board = { map: { hexes: new Proxy({}, { get: (t, k) => ({}) }) } };
  const f = new Function('board', src.slice(a, b) + '\nreturn { HEXF, diffFields, distinct, hexOfValue, same, kindOfType };'); const W = f(board); W.FFN = global.FFN; W.src = src; return W;
}
/** recorre el asistente como lo haría el jugador: en cada paso toma el primer campo que difiere, elige el valor `pick(field, vals)` y comprueba que hay texto para el paso (título y etiquetas); devuelve la acción final */
function drive(W, cands, st, pick, log) {
  let c = cands.slice(), n = 0;
  while (c.length > 1 && W.diffFields(c).length && n++ < 12) {
    const field = W.diffFields(c)[0]; const vals = W.distinct(c, field); const title = W.FFN.fieldTitle(field); const labels = vals.map((x) => W.FFN.valueLabel(field, x.v, st));
    log.push({ field, title, labels });
    if (!title || title === field || labels.some((l) => !l || /undefined|\[object|NaN/.test(l)) || new Set(labels).size !== labels.length) { log.bad = `paso "${field}" sin título/etiquetas distintas: ${title} | ${labels}`; return null; }
    const v = pick(field, vals); c = c.filter((a) => W.same(a[field], v));
  }
  return c[0] || null;
}
if (want('D7')) {
  cur = 'D7 ventana WP (41.21) en la UI';
  const W = loadUI();
  // barrage de humo estadounidense con WP: ventana smokePlace hex a hex (41.21: 'whenever the US player would place a 5 Smoke marker in a hex ... option of a 2')
  const S = blank(MAP, 'US', MAP); const h0 = H0; const sr = nbs(mapN(MAP), h0)[0].label; const c = cmd(S, 'US', h0); put(S, 'GE_Rifle', 'GE', sr, { facing: 0 }); S.hands.US = [7]; initAll(S, SC);
  let U = giveOrder(S, 'Asset'); const pa = find(U, (x) => x.type === 'playAsset' && x.card === 7 && x.smoke === true && x.wp === true && x.sr === sr && x.spotter === c.id);
  expect('41.21: se ofrece el barrage de humo con WP', !!pa);
  if (pa) {
    let r = play(U, pa, rngConst(0.99)); // precisión máxima -> 20: centro en el SR
    let T = r.state; expect('41.21: se abre la ventana smokePlace con hexes fijos', !!T.pending && T.pending.type === 'smokePlace' && Array.isArray(T.pending.fixed) && T.pending.fixed.length >= 1, J(T.pending));
    const nHex = T.pending ? T.pending.fixed.length : 0; const WPs = new Set(); let guard = 0; const log = [];
    while (T.pending && T.pending.type === 'smokePlace' && guard++ < 12) {
      const cands = legal(T); const un = cands.filter((x) => x.type === 'smokeDone'); expect('41.21: con hexes fijos no hay «terminar» (hay que resolverlos todos)', un.length === 0);
      const act = drive(W, cands, T, (field, vals) => (field === 'hex' ? vals[0].v : (WPs.size < 2 ? true : false)), log); if (!act) { expect('el asistente construye la acción: ' + (log.bad || ''), false); break; }
      if (act.wp) WPs.add(act.hex); const hexesBefore = T.pending.fixed.length; T = play(T, act, rngConst(0.99)).state; expect('41.21: cada colocación consume un hex de la ventana', !T.pending || T.pending.left < hexesBefore); }
    expect('41.21: el asistente resuelve todos los hexes de la ventana', !T.pending || T.pending.type !== 'smokePlace', J(T.pending));
    const pasos = log.filter((x) => x.field === 'wp'); expect('el paso «wp» ofrece las dos opciones con texto propio (Humo 5 / WP 2)', pasos.length >= 1 && pasos.every((p) => p.labels.length === 2 && /5/.test(p.labels.join(' ')) && /WP|Fósforo/.test(p.labels.join(' '))), J(pasos[0]));
    expect('41.21: hubo WP (marcador 2 + ataque) y humo 5 en la misma ventana', WPs.size >= 1 && nHex > WPs.size, `${WPs.size}/${nHex}`);
    const sm = Object.values(T.markers).filter((m) => m.type === 'smoke'); expect('41.21: marcadores 5 en los hexes no WP y 2 en los WP', sm.length >= nHex - 1 && sm.some((m) => m.strength === 2) && sm.some((m) => m.strength === 5), J(sm.map((m) => [m.hex, m.strength])));
    ok('b.41.21-ui');
    expect('el aviso del jugador explica la ventana fija (sin «termina cuando quieras»)', /Barrage de humo \(41\.21\)/.test(W.src) && /p\.fixed \?/.test(W.src)); ok('b.41.21-ui-msg');
  }
}

// ---------------------------------------------------------------- D8: 23.1-d — herramienta de LOS de la UI (R.losCheck): consulta pura, coincide con el oráculo de LOS de R2 en las 14 mapas
if (want('D8')) {
  cur = 'D8 23.1-d LOS';
  const W = loadUI();
  expect('la UI tiene la herramienta «Comprobar LOS» (menú Más opciones) y usa R.losCheck', /id === 'b-los' \? toggleLosTool\(\)/.test(W.src) && /R\.losCheck\(S\(\), from, to\)/.test(W.src) && /if \(ui\.los\) \{ losToolClick\(p\); return; \}/.test(W.src)); ok('b.23.1-d-ui');
  let n = 0, diff = 0, maybe = 0, rngState = 12345; const rnd = () => { rngState = (rngState * 1103515245 + 12345) & 0x7fffffff; return rngState / 0x7fffffff; };
  for (let mp = 0; mp <= 13; mp++) {
    const S = blank(MAP, 'US', mp); const m = mapN(mp); const L = m.labels; const sm = {};
    for (let k = 0; k < 3; k++) { const l = L[Math.floor(rnd() * L.length)]; mark(S, 'smoke', l, 'US', { strength: rnd() < 0.5 ? 5 : 2 }); sm[l] = Math.max(sm[l] || 0, S.markers[Object.keys(S.markers).pop()].strength); }
    const before = JSON.stringify(S); const rs = S.rngState;
    for (let k = 0; k < 40; k++) { const a = L[Math.floor(rnd() * L.length)], b = L[Math.floor(rnd() * L.length)]; const got = R.losCheck(S, a, b); const exp = LO.evalLOS(m, a, b, sm); n++;
      if (!got) { diff++; continue; }
      if (exp.elev) { if (got.los && got.hindrance < (exp.loS || 1)) diff++; maybe++; continue; }
      if (exp.blockedDef && got.los) diff++;
      else if (!exp.blockedMaybe && !got.los) diff++;
      else if (got.los && (got.hindrance < exp.lo || got.hindrance > exp.hi)) diff++;
      else if (exp.blockedMaybe && !exp.blockedDef) maybe++; }
    expect(`23.1-d: map ${mp}: la consulta no cambia el estado ni consume RNG`, JSON.stringify(S) === before && S.rngState === rs); }
  expect(`23.1-d: ${n} consultas, ${diff} discrepancias con el oráculo de LOS (${maybe} ambiguas omitidas)`, diff === 0); ok('b.23.1-d');
  expect('23.1-d: hex desconocido -> null (la UI avisa)', R.losCheck(blank(MAP, 'US', MAP), 'ZZ99', H0) === null);
  // misma consulta antes y durante una orden activa: no gasta orden, Initiative ni cubos
  { const S = blank(MAP, 'US', MAP); const a = put(S, 'US_Rifle', 'US', H0, { facing: 0 }); cmd(S, 'US', H0); const U = startOrder(S, 'Move', [a.id], true); const s0 = J(U); R.losCheck(U, H0, nbs(mapN(MAP), H0)[1].label); expect('23.1-d: la consulta en plena orden no gasta orden ni Initiative', J(U).init === s0.init && JSON.stringify(U.matrix) === JSON.stringify(s0.matrix) && JSON.stringify(U) === JSON.stringify(s0)); ok('b.23.1-d'); }
}

// ---------------------------------------------------------------- D9: 9.1-g — repetir una tirada anterior de la misma acción (modelo atómico): conserva las tiradas previas y sólo cambia desde la elegida
if (want('D9')) {
  cur = 'D9 9.1-g Fate';
  const S = blank(MAP, 'US', MAP); const a = put(S, 'US_Rifle', 'US', H0, { facing: 0 }); const t = put(S, 'GE_Rifle', 'GE', nbs(mapN(MAP), H0)[0].label, { facing: 3 }); cmd(S, 'US', H0); S.fate = 'US'; initAll(S, SC);
  const U = startOrder(S, 'Fire', [a.id], true); const fa = find(U, (x) => x.type === 'fire' && x.unit === a.id && x.target === t.hex && !x.special && x.ammo === 'HE') || find(U, (x) => x.type === 'fire' && x.unit === a.id && x.target === t.hex);
  expect('hay un disparo con ataque y defensa (dos tiradas) para repetir', !!fa);
  if (fa) {
    const r0 = play(U, fa, seq([dieAt(10, 10), dieAt(10, 10), dieAt(1, 10), dieAt(1, 10), 0.5, 0.5]));
    const groups = (r0.state.lastRoll && r0.state.lastRoll.groups) || []; expect('la acción de fuego tiene al menos 2 tiradas (ataque, defensa)', groups.length >= 2, J(groups));
    const offers = legal(r0.state, 'US').filter((x) => x.type === 'fateReroll'); expect('9.1-a: el titular de Fate ve la última tirada y las anteriores de la acción', offers.some((x) => x.group == null) && offers.some((x) => x.group === 0), J(offers)); ok('b.9.1-g-WEAK');
    const g0 = offers.find((x) => x.group === 0); const dice0 = r0.events.find((e) => e.e === 'fire').dice;
    const r1 = play(r0.state, g0, seq([dieAt(2, 10), dieAt(2, 10), 0.5, 0.5, 0.5, 0.5]));
    expect('9.1: repetir la tirada 0 cambia el ataque (evento fire) y mantiene un solo fateReroll', r1.events.filter((e) => e.e === 'fateReroll').length === 1 && J(r1.events.find((e) => e.e === 'fire').dice) !== J(dice0) && r1.state.fate === 'GE'); ok('b.9.1-g-WEAK');
    // negativo sintético: un reroll que altera una tirada anterior a la elegida
    const cap = []; const evBad = J(r1.events); const ev2 = evBad.find((e) => e.e === 'defense'); const grpIdx = 1; if (ev2) ev2.dice = [9, 9];
    const lastBefore = J(chk._g.last); chk._g.last = { events: r0.events }; chk.step({ viol: (id) => cap.push(id), ok() {}, skip() {} }, { prev: r0.state, action: { type: 'fateReroll', side: 'US', group: grpIdx }, next: r1.state, events: evBad, side: 'US', n: 0, sc: SC, seed: 0 }); chk._g.last = lastBefore;
    expect('el check detecta una repetición por grupo que cambia una tirada anterior', cap.includes('b.9.1-g-WEAK'), J(cap)); }
}

if (want('D8') && want('D7') && want('D1')) ok('b.UI-WEAK');   // la lógica de UI de las tres secciones se ejecutó (más arriba) sin fallos de etiqueta
module.exports = { play };
if (require.main === module) {
  const bad = viols.length, tot = Object.keys(okc).length;
  console.log(`dirigidos R1b: ${Object.keys(okc).filter((k) => k.startsWith('directed:')).reduce((s, k) => s + okc[k], 0)} expectativas, ${fails} falladas, ${bad} violaciones, ${tot} claves ok`);
  for (const v of viols.slice(0, 40)) console.log('  ' + v);
  const j = argv.includes('--json') ? argv[argv.indexOf('--json') + 1] : null; if (j) fs.writeFileSync(j, JSON.stringify({ checked: okc, skips, viols }, null, 1));
  process.exit(fails || bad ? 1 : 0);
}
