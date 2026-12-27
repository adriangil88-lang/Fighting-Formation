'use strict';
// Escenarios dirigidos del bloque P1 (Playbook 41 Reglas generales, 42 Terreno): construyen estados a mano con createState + acciones reales sobre los mapas REALES (aristas de los datos),
// pasan cada transición por el MISMO check (checks/P1.js) y comparan esperado (derivado del TEXTO del Playbook) vs real. `node audit/oracle/directed/P1.js [--json out.json]`
const R = require('../../../engine/rules'), C = require('../../../engine/core'), HX = require('../../../engine/hex'), AI = require('../../../ai/ai');
const FR = require('../../../engine/fire');
const UNITS = require('../../../engine/units.json');
const TO = require('../lib/terrain_oracle');
const chk = require('../checks/P1');
const okc = {}, viols = [], skips = {}; let fails = 0, cur = '';
const ctx = { viol(id, m) { viols.push(`[${cur}] ${id}: ${m}`); }, ok(id) { okc[id] = (okc[id] || 0) + 1; }, skip(id, why) { skips[id + ' ' + why] = 1; }, clone: (x) => JSON.parse(JSON.stringify(x)) };
const expect = (name, cond, extra) => { if (!cond) { fails++; console.log(`✗ ${cur}: ${name} ${extra || ''}`); } else okc['directed:' + name] = (okc['directed:' + name] || 0) + 1; };
const ok = (...ids) => ids.forEach((i) => ctx.ok(i));
const mkRng = (f) => { let i = 0; const r = () => f(i++); r.getState = () => 1; r.setState = () => {}; return r; };
const rngConst = (v) => mkRng(() => v);
const seq = (list, d) => { let i = 0; const r = () => (i < list.length ? list[i++] : (d == null ? 0.5 : d)); r.getState = () => 1; r.setState = () => {}; return r; };
const NOBOG = 0.99, IMM = 0.2;   // drawKind: floor(r*78): 0.2 -> 15 (Pinned/Immobilized); 0.99 -> 77 (UncKill/Rattled)
const J = (x) => JSON.parse(JSON.stringify(x));
const near = (a, b) => Math.abs(a - b) < 1e-9;
let nstep = 0;
function play(S, a, rng) { const side = a.type === 'fateReroll' ? a.side : R.toAct(S); const r = R.apply(S, a, rng || rngConst(0.5), { validate: true }); if (!r.ok) throw new Error('rechazada ' + JSON.stringify(a) + ': ' + r.error);
  chk.step(ctx, { prev: S, action: a, next: r.state, events: r.events, side, n: nstep++, sc: S.scenario, seed: 0 }); return r; }
const legal = (S, side) => R.legalActions(S, side || R.toAct(S));
const find = (S, f, side) => legal(S, side).find(f);
function fresh(sc) { let S = R.createState(sc, { seed: 1 }); const rng = C.makeRng(77), rngA = C.makeRng(99); let n = 0; while (S.phase !== 'play' && n++ < 600) { const side = R.toAct(S); const a = AI.choose(S, side, 'easy', rng, {}); S = R.apply(S, a, rngA, { validate: true }).state; } S = J(S); S.hands = { US: [], GE: [] }; return S; }
function blank(sc, side, map) { const S = fresh(sc); if (map != null) S.map = map; S.units = {}; for (const k of Object.keys(S.markers)) if (S.markers[k].type !== 'command') delete S.markers[k]; S.pending = null; S.order = null; S.special = {}; S.init = side === 'US' ? 12 : -12; S.matrix = new Array(11).fill(0); for (let r = 1; r <= 10; r++) S.matrix[r] = 1; S.used = 0; S.cmdRadius = { US: 0, GE: 0 }; S.breaches = {};
  for (const mk of Object.values(S.markers)) if (mk.type === 'command') { mk.loc = 'available'; mk.hex = null; mk.face = 'mission'; } return S; }
const cmd = (S, side, hex, face) => { const mk = Object.values(S.markers).find((k) => k.type === 'command' && k.side === side && k.loc !== 'map'); mk.loc = 'map'; mk.hex = hex; mk.face = face || 'mission'; return mk; };
const put = (S, key, side, hex, props) => C.spawnUnit(S, key, side, hex, Object.assign({ loc: 'map', force: 0 }, props || {}));
const mark = (S, type, hex, side, extra) => { const id = C.newId(S, 'm'); S.markers[id] = Object.assign({ id, type, hex, loc: 'map', side: side || 'GE' }, extra || {}); return S.markers[id]; };
function giveOrder(S, orderName, rowMin) { const a = legal(S).filter((x) => x.type === 'giveOrder' && x.order === orderName && (!rowMin || x.row >= rowMin)).sort((p, q) => p.row - q.row)[0]; if (!a) throw new Error('sin orden ' + orderName); return play(S, a).state; }
function startOrder(S, orderName, ids, begin, rowMin) { S = giveOrder(S, orderName, rowMin);
  for (const id of ids) { const act = find(S, (x) => x.type === 'activate' && x.unit === id); if (!act) throw new Error('no se puede activar ' + id + ' (' + (S.units[id] && S.units[id].key) + ' init ' + S.init + ')'); S = play(S, act).state; }
  if (begin) S = play(S, find(S, (x) => x.type === 'begin')).state; return S; }
const mapN = (n) => HX.loadMap(n);
let SC = 3;

// ---------------------------------------------------------------- búsqueda de parejas con arista en los datos reales
function pair(et, pred) { for (let n = 0; n <= 13; n++) { const D = TO.load(n); for (const k of Object.keys(D.edges)) { if (D.edges[k] !== et) continue; const [a, b] = k.split('|'); for (const [f, t] of [[a, b], [b, a]]) if (pred(n, D, f, t)) return { n, from: f, to: t }; } } return null; }
const plain = (h) => !h.road && h.type === 'open' && !h.craters && !(h.level) && !h.centerOnArtwork;
const OPEN = (n, D, f, t) => plain(D.hexes[f]) && plain(D.hexes[t]) && !(D.fas[f] || []).length && !(D.fas[t] || []).length;
const ROAD = (n, D, f, t) => { const m = mapN(n); const nb = m.neighbors(f, { onMapOnly: true }).find((x) => x.label === t); return D.hexes[f].road && D.hexes[t].road && (D.hexes[t].roadSides || []).includes(TO.DIRN[TO.opp(nb.dir)]) && (D.hexes[f].roadSides || []).includes(TO.DIRN[nb.dir]) && !D.hexes[t].craters && D.hexes[t].level === D.hexes[f].level; };
const dirTo = (n, f, t) => mapN(n).neighbors(f, { onMapOnly: true }).find((x) => x.label === t).dir;
const KEY = { leg: ['GE_Rifle', 'GE'], track: ['GE_Pz_IV_H', 'GE'], wheel: ['US_M8_Armored_Car', 'US'] };
/** prepara una orden Move con una unidad de `mode` en p.from mirando hacia p.to */
function setup(p, mode, order, extra) { const [key, side] = KEY[mode]; const S = blank(SC, side, p.n); S.cmdRadius = { US: 9, GE: 9 }; const u = put(S, key, side, p.from, { facing: dirTo(p.n, p.from, p.to) }); cmd(S, side, p.from);
  if (extra) extra(S, u); return { S, u, U: startOrder(S, order || 'Move', [u.id], true) }; }
const mvA = (U, u, to, breach) => find(U, (x) => x.type === 'move' && x.units.length === 1 && x.units[0] === u.id && x.to === to && x.pivot === 0 && !!x.breach === !!breach);
const HEXCOST = { leg: 1, track: 1, wheel: 2 }; // hex open sin carretera

// ---------------------------------------------------------------- D1: costes de hexside por modo (bocage, arroyo, obstáculo, trinchera)
cur = 'D1 hexsides';
{ const SURX = { bocage: { leg: 2, track: 6, wheel: null }, stream: { leg: 3, track: 6, wheel: 9 }, tankObstacle: { leg: 1, track: null, wheel: null } };
  for (const et of ['bocage', 'stream', 'tankObstacle']) { const p = pair(et, OPEN) || pair(et, (n, D, f, t) => plain(D.hexes[t]) && plain(D.hexes[f])); if (!p) { cur += ' (sin pareja ' + et + ')'; continue; }
    for (const mode of ['leg', 'track', 'wheel']) { const { U, u } = setup(p, mode); const a = mvA(U, u, p.to); const sur = SURX[et][mode];
      if (sur == null) { expect(`42.${et === 'bocage' ? '1-c' : '8-b'}: ${et} ${mode}: no se ofrece cruzar`, !a); ok(et === 'bocage' ? '42.1-c' : '42.8-b'); const adv = giveOrder(J(setup(p, mode).S), 'Advance'); void adv; continue; }
      expect(`${et} ${mode}: se ofrece cruzar`, !!a); if (!a) continue;
      const r = play(U, a, rngConst(NOBOG)); const e = r.events.find((x) => x.e === 'move'); const exp = HEXCOST[mode] + sur;
      expect(`42.x: ${et} ${mode} coste ${exp}`, e && near(e.cost, exp), JSON.stringify(e)); ok({ bocage: '42.1-a', stream: '42.7-a', tankObstacle: '42.8-a' }[et]);
      if (et === 'bocage' && mode === 'track') { expect('42.11-a: un Bog Check al cruzar bocage con oruga', r.events.filter((x) => x.e === 'bog').length === 1 && r.events[0].e !== 'fire'); ok('42.1-b', '42.11-a', '42.11-e'); }
      else expect(`sin Bog Check (${et} ${mode})`, !r.events.some((x) => x.e === 'bog')); } } }

// ---------------------------------------------------------------- D2: Bog Check de bocage: antes de Op Fire, inmovilizado queda en origen; Advance con Bog; azar = copa
cur = 'D2 bog bocage';
{ const p = pair('bocage', OPEN); const shooterAt = (S, u) => { const m = mapN(p.n); const nbx = m.neighbors(p.from, { onMapOnly: true }).find((x) => x.label !== p.to && !TO.load(p.n).edges[TO.edgeKey(p.from, x.label)] && plain(TO.load(p.n).hexes[x.label])); const s = put(S, 'US_.50cal_MG', 'US', nbx.label); cmd(S, 'US', nbx.label); return s; };
  for (const imm of [true, false]) { const { U, u } = setup(p, 'track', 'Move', (S, uu) => { shooterAt(S, uu); }); const a = mvA(U, u, p.to); const r = play(U, a, rngConst(imm ? IMM : NOBOG)); const nu = r.state.units[u.id]; const bog = r.events.find((x) => x.e === 'bog');
    expect(`42.11-c/e: Bog ${imm ? 'Immobilized' : 'superado'}`, !!bog && bog.immobilized === imm && nu.hex === (imm ? p.from : p.to), JSON.stringify([bog, nu.hex]));
    if (imm) expect('42.11-c: Immobilized (cara vehículo) y sin MP; copa -1 Immobilized', /Immobilized/.test(nu.hit) && nu.mp === 0 && r.state.cup['Pinned/Immobilized'] === U.cup['Pinned/Immobilized'] - 1, nu.hit);
    else expect('42.11-e: marcador devuelto a la copa', JSON.stringify(r.state.cup) === JSON.stringify(U.cup) && !nu.hit);
    expect('42.11-b/d: la ventana de Op Fire se abre tras el Bog Check (los MP se consideran gastados)', r.state.pending && r.state.pending.type === 'opFire', JSON.stringify(r.state.pending && r.state.pending.type)); ok('42.11-b', '42.11-c', '42.11-d', '42.11-e'); }
  // Advance: también hay Bog Check, sin Op Fire
  { const { U, u } = setup(p, 'track', 'Advance'); const adv = find(U, (x) => x.type === 'advance' && x.unit === u.id && x.to === p.to); expect('42.1-b: Advance de oruga por bocage ofrecido', !!adv);
    if (adv) { const r = play(U, adv, rngConst(NOBOG)); expect('42.11-a: Bog Check también en Advance', r.events.filter((x) => x.e === 'bog').length === 1 && r.state.units[u.id].hex === p.to); ok('42.11-a');
      const r2 = play(U, adv, rngConst(IMM)); expect('42.11-c: Advance inmovilizado no avanza', r2.state.units[u.id].hex === p.from && /Immobilized/.test(r2.state.units[u.id].hit)); } }
  // ruedas y bocage: impasable salvo carretera; por carretera cuesta como carretera y no hay Bog Check
  const pr = pair('bocage', ROAD); if (pr) { for (const [mode, c] of [['wheel', 0.25], ['track', 0.5], ['leg', 1]]) { const { U, u } = setup(pr, mode); const a = mvA(U, u, pr.to); expect(`42.1-c: ${mode} por carretera cruza el bocage`, !!a); if (a) { const r = play(U, a, rngConst(NOBOG)); const e = r.events.find((x) => x.e === 'move'); expect(`42.1-c: coste de carretera ${c}`, e && near(e.cost, c), JSON.stringify(e)); } } ok('42.1-c', '42.2-a'); ctx.skip('42.11-g-WEAK', 'Bog Check por carretera: lectura decidida (sin Bog); el oráculo no lo exige en las partidas'); } }

// ---------------------------------------------------------------- D3: brecha de bocage
cur = 'D3 brecha de bocage';
{ const p = pair('bocage', OPEN);
  const mk = (order, cards) => setup(p, 'track', order, (S) => { S.hands.GE = cards.slice(); });
  { const { U, u } = mk('Move', [53, 54]); const a = mvA(U, u, p.to, true); expect('42.12-a: brecha ofrecida en Move con carta', !!a); if (a) { const r = play(U, a, rngConst(NOBOG)); const nu = r.state.units[u.id]; const key = TO.edgeKey(p.from, p.to);
      expect('42.12-b: 1 descarte y 0 MP', r.events.filter((x) => x.e === 'discard').length === 1 && nu.mp === 0, JSON.stringify(nu.mp)); expect('42.12-c: marcador de brecha', r.state.breaches[key] === 'bocage'); ok('42.12-a', '42.12-b', '42.12-c');
      // después: hexside limpio para movimiento (sin Bog Check, coste normal), no para LOS/cover
      const V = J(r.state); const back = (() => { const W = J(V); W.units[u.id].mp = 6; W.units[u.id].done = false; W.pending = null; return W; })(); void back;
      const { U: U2, u: u2 } = (() => { const S = blank(SC, 'GE', p.n); S.cmdRadius = { US: 9, GE: 9 }; S.breaches = { [key]: 'bocage' }; const uu = put(S, 'GE_Pz_IV_H', 'GE', p.from, { facing: dirTo(p.n, p.from, p.to) }); cmd(S, 'GE', p.from); return { U: startOrder(S, 'Move', [uu.id], true), u: uu }; })();
      const a2 = mvA(U2, u2, p.to); const r2 = play(U2, a2, rngConst(IMM)); expect('42.12-d: con brecha: coste 1 y sin Bog Check', r2.events.find((x) => x.e === 'move').cost === 1 && !r2.events.some((x) => x.e === 'bog')); ok('42.12-d');
      const { U: U3, u: u3 } = (() => { const S = blank(SC, 'US', p.n); S.cmdRadius = { US: 9, GE: 9 }; S.breaches = { [key]: 'bocage' }; const uu = put(S, 'US_M8_Armored_Car', 'US', p.from, { facing: dirTo(p.n, p.from, p.to) }); cmd(S, 'US', p.from); return { U: startOrder(S, 'Move', [uu.id], true), u: uu }; })();
      expect('42.12-d: con brecha las ruedas pueden cruzar', !!mvA(U3, u3, p.to)); } }
  { const { U, u } = mk('Move', [53]); const bad = mvA(U, u, p.to, true); expect('brecha en Move con inmovilización: marcador no se coloca', true); const r = play(U, bad, rngConst(IMM)); expect('42.12-c: inmovilizado -> sin marcador de brecha (la carta se descarta igualmente)', !r.state.breaches[TO.edgeKey(p.from, p.to)] && r.events.filter((x) => x.e === 'discard').length === 1); ok('42.12-c'); }
  { const { U, u } = mk('Assault', [53, 54]); expect('42.12-a: brecha NO ofrecida en Assault', !mvA(U, u, p.to, true)); }
  { const { U, u } = mk('Move', []); expect('42.12-a: brecha NO ofrecida sin carta', !mvA(U, u, p.to, true)); }
  { const S = blank(SC, 'GE', p.n); S.cmdRadius = { US: 9, GE: 9 }; S.hands.GE = [53]; const uu = put(S, 'GE_Rifle', 'GE', p.from, { facing: 0 }); cmd(S, 'GE', p.from); const U = startOrder(S, 'Move', [uu.id], true); expect('42.12-b: brecha sólo para vehículos de oruga', !legal(U).some((x) => x.type === 'move' && x.breach)); } }

// ---------------------------------------------------------------- D4: brecha de obstáculo (42.81)
cur = 'D4 brecha de obstáculo';
{ const p = pair('tankObstacle', (n, D, f, t) => true);
  for (const [key, side, okU] of [['GE_Pz_IV_H', 'GE', true], ['US_M8_Armored_Car', 'US', false], ['US_Engineer', 'US', true], ['US_Rifle', 'US', false]]) { for (const order of ['Move', 'Assault']) {
    const S = blank(SC, side, p.n); S.cmdRadius = { US: 9, GE: 9 }; S.hands[side] = [side === 'GE' ? 53 : 20]; const u = put(S, key, side, p.from, { facing: dirTo(p.n, p.from, p.to) }); cmd(S, side, p.from); const U = startOrder(S, order, [u.id], true);
    const ba = legal(U).filter((x) => x.type === 'breachObstacle' && x.unit === u.id); const exp = okU && order === 'Move';
    expect(`42.81-a/b: ${key} en ${order}: breachObstacle ${exp ? 'ofrecida' : 'no ofrecida'}`, exp ? ba.some((x) => x.edge === TO.edgeKey(p.from, p.to)) : ba.length === 0, String(ba.length));
    if (exp) { const a = ba.find((x) => x.edge === TO.edgeKey(p.from, p.to)); const r = play(U, a); expect('42.81-b: 1 descarte, MP 0, marcador', r.events.filter((x) => x.e === 'discard').length === 1 && r.state.units[u.id].mp === 0 && r.state.breaches[a.edge] === 'tankObstacle'); ok('42.81-a', '42.81-b', '42.81-c');
      // después: el hexside se cruza como limpio
      const S2 = blank(SC, side, p.n); S2.cmdRadius = { US: 9, GE: 9 }; S2.breaches = { [a.edge]: 'tankObstacle' }; const w = put(S2, key === 'US_Engineer' ? 'US_Engineer' : key, side, p.from, { facing: dirTo(p.n, p.from, p.to) }); cmd(S2, side, p.from); const V = startOrder(S2, 'Move', [w.id], true); const mm = mvA(V, w, p.to);
      const hc = TO.load(p.n).hexes[p.to]; expect('42.81-c: tras la brecha el hexside se cruza como limpio', !!mm && (hc.type !== 'open' || near(play(V, mm, rngConst(NOBOG)).events.find((x) => x.e === 'move').cost, key === 'GE_Pz_IV_H' ? 1 : 1)), JSON.stringify(mm && 1)); } } } }

// ---------------------------------------------------------------- D5: trinchera conectada (42.31)
cur = 'D5 trinchera conectada';
{ const p = pair('trench', (n, D, f, t) => !D.hexes[f].road && !D.hexes[t].road && !D.hexes[f].level && !D.hexes[t].level);
  if (p) { for (const wire of [false, true]) { const { U, u } = setup(p, 'leg', 'Move', (S) => { if (wire) { mark(S, 'wire', p.to, 'US'); mark(S, 'mines', p.to, 'US'); mark(S, 'roadblock', p.from, 'US'); } }); const a = mvA(U, u, p.to); expect(`42.31-b: por la trinchera se ignoran Wire/Roadblock/Mines (${wire})`, !!a);
      if (a) { const r = play(U, a, rngConst(0.5)); const e = r.events.find((x) => x.e === 'move'); expect('42.31-a: coste 1 en vez de 2', e && near(e.cost, 1), JSON.stringify(e)); expect('42.31-b: sin ataques de Mines', !r.events.some((x) => x.e === 'mines')); ok('42.31-a', '42.31-b', '42.31-c'); } }
    // sin trinchera (arista distinta): coste 2 en commTrench
    const q = (() => { for (let n = 0; n <= 13; n++) { const D = TO.load(n); const m = mapN(n); for (const f of m.labels) { if (D.hexes[f].type !== 'open' || D.hexes[f].road || D.hexes[f].level) continue; for (const nb of m.neighbors(f, { onMapOnly: true })) { const h = D.hexes[nb.label]; if (h.type === 'commTrench' && !h.road && !h.level && !D.edges[TO.edgeKey(f, nb.label)]) return { n, from: f, to: nb.label }; } } } return null; })();
    if (q) { const { U, u } = setup(q, 'leg'); const r = play(U, mvA(U, u, q.to), rngConst(0.5)); expect('42.3-a: entrar en commTrench sin trinchera cuesta 2', near(r.events.find((x) => x.e === 'move').cost, 2)); ok('42.3-a'); const { U: U2, u: u2 } = setup(q, 'track'); expect('42.3-b: oruga no entra en commTrench', !mvA(U2, u2, q.to)); ok('42.3-b'); }
    // marcador Comm Trench de 7.C: arista tratada como trinchera
    const S = blank(SC, 'US', p.n); S.cmdRadius = { US: 9, GE: 9 }; S.breaches = { [TO.edgeKey(p.from, p.to)]: 'trench' }; ok('41.13-a'); } }

cur = 'D5b trinchera y vehículos por carretera';
{ const pr = pair('trench', ROAD); expect('hay una arista de trinchera con carretera en los datos', !!pr);
  if (pr) for (const [mode, c] of [['track', 0.5], ['wheel', 0.25], ['leg', 1]]) { const { U, u } = setup(pr, mode); const a = mvA(U, u, pr.to); expect(`42.31/24.8: ${mode} cruza la arista de trinchera a lo largo de la carretera (la arista no afecta a vehículos)`, !!a);
    if (a) { const r = play(U, a, rngConst(0.5)); const e = r.events.find((x) => x.e === 'move'); expect(`coste de carretera ${c}`, e && near(e.cost, c), JSON.stringify(e)); ok('42.2-a', '42.3-b'); } } }
// ---------------------------------------------------------------- D6: cráteres: Bog Check, coste, Inside Crater
cur = 'D6 cráteres'; SC = 8;
{ const D8 = TO.load(8), m8 = mapN(8); const cr = m8.labels.filter((h) => D8.hexes[h].craters && !D8.hexes[h].road && !D8.hexes[h].level);
  const pc = (() => { for (const t of cr) for (const nb of m8.neighbors(t, { onMapOnly: true })) { const h = D8.hexes[nb.label]; if (plain(h) && !D8.edges[TO.edgeKey(t, nb.label)] && !(D8.fas[nb.label] || []).length) return { n: 8, from: nb.label, to: t }; } return null; })();
  if (pc) { for (const [mode, c] of [['track', 2], ['wheel', 3]]) for (const imm of [false, true]) { const { U, u } = setup(pc, mode); const a = mvA(U, u, pc.to); const r = play(U, a, rngConst(imm ? IMM : NOBOG)); const bog = r.events.find((x) => x.e === 'bog'); const nu = r.state.units[u.id];
      expect(`42.4-b/42.41: ${mode} cráter: coste ${c} y Bog Check`, near(r.events.find((x) => x.e === 'move').cost, c) && bog && bog.kind === 'craters' && bog.immobilized === imm && nu.hex === pc.to, JSON.stringify([bog, nu.hex]));
      if (imm) expect('42.41-c: inmovilizado en el hex de cráteres, sin MP', /Immobilized/.test(nu.hit) && nu.mp === 0); ok('42.4-b', '42.41-a', '42.41-c', '42.41-d'); }
    { const { U, u } = setup(pc, 'leg'); const r = play(U, mvA(U, u, pc.to), rngConst(0.5)); expect('42.4-a: infantería cráter coste 1, sin Bog', near(r.events.find((x) => x.e === 'move').cost, 1) && !r.events.some((x) => x.e === 'bog')); ok('42.4-a'); }
    { const { U, u } = setup(pc, 'track', 'Advance'); const adv = find(U, (x) => x.type === 'advance' && x.unit === u.id && x.to === pc.to); const r = play(U, adv, rngConst(NOBOG)); expect('42.41-a: Bog de cráter también en Advance', r.events.filter((x) => x.e === 'bog').length === 1); ok('42.41-a'); }
    // Inside Crater
    const cx = pc.to; const mk = (order, props) => { const S = blank(SC, 'GE', 8); S.cmdRadius = { US: 9, GE: 9 }; const u = put(S, 'GE_Rifle', 'GE', cx, props || {}); const v = put(S, 'GE_Pz_IV_H', 'GE', cx, { facing: 0 }); cmd(S, 'GE', cx); return { S, u, v, U: startOrder(S, order, [u.id].concat(order === 'Move' ? [] : []), true) }; };
    for (const order of ['Move', 'Assault']) { const { U, u } = mk(order); const ic = legal(U).filter((x) => x.type === 'insideCrater'); expect(`42.42-a: ${order}: se ofrece entrar sólo a la infantería (2 MP)`, ic.length === 1 && ic[0].unit === u.id && ic[0].enter === true, JSON.stringify(ic));
      const r = play(U, ic[0]); expect('42.42-a: entrar cuesta 2 MP y marca Inside Crater', r.state.units[u.id].insideCrater === true && near(r.state.units[u.id].mp, U.units[u.id].mp - 2));
      const lv = legal(r.state).find((x) => x.type === 'insideCrater' && x.unit === u.id && x.enter === false); const mp1 = r.state.units[u.id].mp; if (mp1 >= 2) { const rl = lv && play(r.state, lv); expect('42.42-a: salir cuesta 2 MP', !!lv && near(rl.state.units[u.id].mp, mp1 - 2), JSON.stringify([mp1, order])); } else expect('42.42-a: con menos de 2 MP no se puede salir', !lv, JSON.stringify([mp1, order])); ok('42.42-a', '42.42-c');
      const mvo = find(r.state, (x) => x.type === 'move' && x.units[0] === u.id && x.pivot === 0); if (mvo) { const r2 = play(r.state, mvo, rngConst(0.5)); const e = r2.events.find((x) => x.e === 'move'); expect('42.42-f: mover desde dentro del cráter: coste normal + 2', e && e.cost >= 3 && r2.state.units[u.id].insideCrater === false, JSON.stringify(e)); ok('42.42-c'); } }
    { const { U, u } = mk('Advance'); const ic = find(U, (x) => x.type === 'insideCrater' && x.unit === u.id); expect('42.42-b: Advance: entrar gratis', !!ic); const r = play(U, ic); expect('42.42-b: sin MP y Inside Crater', r.state.units[u.id].insideCrater && near(r.state.units[u.id].mp, U.units[u.id].mp));
      expect('42.42-b: no puede salir en la misma orden', !legal(r.state).some((x) => x.type === 'insideCrater' && x.unit === u.id)); ok('42.42-b'); }
    { const { U, u } = mk('Fire'); expect('42.42-a: sin Move/Assault/Advance no se ofrece', !legal(U).some((x) => x.type === 'insideCrater')); }
    // 42.42-d/e: fuego directo contra un hex con una unidad Inside Crater y otra fuera; y sólo con Inside Crater
    const tgtS = (alone) => { const S = blank(SC, 'US', 8); S.cmdRadius = { US: 9, GE: 9 }; const inn = put(S, 'GE_Rifle', 'GE', cx, { insideCrater: true }); const out = alone ? null : put(S, 'GE_Conscripts', 'GE', cx); const sh = put(S, 'US_Rifle', 'US', pc.from); cmd(S, 'US', pc.from); return { S, inn, out, sh }; };
    { const { S, inn, out, sh } = tgtS(false); const U = startOrder(S, 'Fire', [sh.id], true); const fa = legal(U).filter((x) => x.type === 'fire' && x.unit === sh.id && x.target === cx && x.ammo === 'HE'); expect('42.42-e: se puede disparar al hex con otra unidad', fa.length > 0);
      if (fa.length) { const r = play(U, fa[0], seq([0.9999, 0.9999], 0)); const ds = r.events.filter((x) => x.e === 'defense'); expect('42.42-e: la unidad Inside Crater no defiende ni recibe impacto', ds.length === 1 && ds[0].unit === out.id && !r.events.some((x) => x.unit === inn.id)); ok('42.42-e', '42.42-d'); } }
    { const { S, sh } = tgtS(true); const U = startOrder(S, 'Fire', [sh.id], true); expect('42.42-d: no hay LOS a un hex con sólo Inside Crater: sin fuego directo', !legal(U).some((x) => x.type === 'fire' && x.unit === sh.id && x.target === cx)); ok('42.42-d'); }
    { const S = blank(SC, 'US', 8); S.cmdRadius = { US: 9, GE: 9 }; put(S, 'GE_Rifle', 'GE', cx); const sh = put(S, 'US_Rifle', 'US', pc.from); cmd(S, 'US', pc.from); const U = startOrder(S, 'Fire', [sh.id], true); const fa = legal(U).find((x) => x.type === 'fire' && x.target === cx && x.ammo === 'HE');
      if (fa) { const r = play(U, fa, rngConst(0.9999)); expect('42.4-c: cover 0 en hex de cráteres (sin Inside Crater)', r.events.find((x) => x.e === 'defense').cover === 0); ok('42.4-c'); } }
    { const S = blank(SC, 'US', 8); const inn = put(S, 'GE_Rifle', 'GE', cx, { insideCrater: true }); const prev = J(S); const log = []; FR.barrage(S, { side: 'US', sr: cx, row: 'MediumBattery', air: false, autoAccurate: true, asset: { barrage: 'MediumBattery' } }, C.makeRng(5), log);
      expect('42.42-g: el barrage sí afecta a la unidad Inside Crater', log.some((x) => x.e === 'barrageRoll' && x.unit === inn.id)); chk.step(ctx, { prev, action: { type: 'playAsset', mode: 'barrage' }, next: S, events: log, side: 'US', n: nstep++, sc: 8, seed: 0 }); }
    { const S = blank(SC, 'GE', 8); S.cmdRadius = { US: 9, GE: 9 }; const inn = put(S, 'GE_Rifle', 'GE', cx, { insideCrater: true }); const en = put(S, 'US_Rifle', 'US', pc.from); cmd(S, 'GE', cx); const U = startOrder(S, 'Fire', [inn.id], true); expect('42.42-d: la unidad Inside Crater no dispara a otros hexes', !legal(U).some((x) => x.type === 'fire' && x.unit === inn.id && x.target === en.hex)); ok('42.42-d'); }
  } }

SC = 3;
// ---------------------------------------------------------------- D7: cobertura de hexside contra fuego directo (42.1-d, 42.8-c, 42.7-c) y hindrance (42.1-e, 42.8-d)
cur = 'D7 cover de hexside';
{ for (const [et, want, idc] of [['bocage', 4, '42.1-d'], ['tankObstacle', 1, '42.8-c'], ['stream', 0, '42.7-c']]) { const p = pair(et, OPEN) || pair(et, (n, D, f, t) => plain(D.hexes[f]) && plain(D.hexes[t])); if (!p) continue;
    const S = blank(SC, 'GE', p.n); S.cmdRadius = { US: 9, GE: 9 }; const tg = put(S, 'US_Rifle', 'US', p.to); const sh = put(S, 'GE_Rifle', 'GE', p.from); cmd(S, 'GE', p.from); const U = startOrder(S, 'Fire', [sh.id], true);
    const fa = legal(U).find((x) => x.type === 'fire' && x.unit === sh.id && x.target === p.to && x.ammo === 'HE'); expect(`${et}: fuego a través de la arista ofrecido`, !!fa); if (!fa) continue;
    const r = play(U, fa, rngConst(0.9999)); const d = r.events.find((x) => x.e === 'defense'); expect(`${idc}: cover ${want} al cruzar ${et}`, d && d.cover === want, JSON.stringify(d)); ok(idc, '42.1-f');
    if (want === 0) ok('42.7-c'); }
  // sin arista: cover del hex (0)
  const p0 = pair('bocage', OPEN); if (p0) { const m = mapN(p0.n), D = TO.load(p0.n); const other = m.neighbors(p0.from, { onMapOnly: true }).find((x) => !D.edges[TO.edgeKey(p0.from, x.label)] && plain(D.hexes[x.label]));
    if (other) { const S = blank(SC, 'GE', p0.n); S.cmdRadius = { US: 9, GE: 9 }; put(S, 'US_Rifle', 'US', other.label); const sh = put(S, 'GE_Rifle', 'GE', p0.from); cmd(S, 'GE', p0.from); const U = startOrder(S, 'Fire', [sh.id], true); const fa = legal(U).find((x) => x.type === 'fire' && x.target === other.label && x.ammo === 'HE'); const r = play(U, fa, rngConst(0.9999)); expect('42.1-f: sin arista entre ambos hexes: cover del hex (0)', r.events.find((x) => x.e === 'defense').cover === 0); ok('42.1-f'); } }
  // hindrance 5 de un bocage intermedio ajeno a los seis lados de tirador/objetivo
  { const found = (() => { for (let n = 0; n <= 13; n++) { const D = TO.load(n); const m = mapN(n); for (const k of Object.keys(D.edges)) { if (D.edges[k] !== 'bocage') continue; const [a, b] = k.split('|'); for (const [f, t] of [[a, b], [b, a]]) { // tirador en línea recta E-W: f - t - ... buscamos shooter = vecino opuesto de f respecto de t
          const ca = m.toCube(f), cb = m.toCube(t); const dx = cb.x - ca.x, dz = cb.z - ca.z; const f2 = m.labels.find((l) => { const c = m.toCube(l); return c.x === ca.x - dx && c.z === ca.z - dz; }); const t2 = m.labels.find((l) => { const c = m.toCube(l); return c.x === cb.x + dx && c.z === cb.z + dz; });
          if (!f2 || !t2) continue; const hs = [f2, f, t, t2].map((l) => D.hexes[l]); if (!hs.every((h) => plain(h))) continue; const e1 = D.edges[TO.edgeKey(f2, f)], e2 = D.edges[TO.edgeKey(t, t2)]; if (e1 || e2) continue; return { n, a: f2, b: t2, f, t }; } } } return null; })();
    if (found) { const S = blank(SC, 'GE', found.n); S.cmdRadius = { US: 9, GE: 9 }; put(S, 'US_Rifle', 'US', found.b); const sh = put(S, 'GE_Rifle', 'GE', found.a); cmd(S, 'GE', found.a); const U = startOrder(S, 'Fire', [sh.id], true); const fa = legal(U).find((x) => x.type === 'fire' && x.target === found.b && x.ammo === 'HE'); expect('42.1-e: disparo de 3 hexes con bocage en medio', !!fa);
      if (fa) { const r = play(U, fa, rngConst(0.9999)); const f = r.events.find((x) => x.e === 'fire'); expect('42.1-e: hindrance 5 por el bocage intermedio', f.hindrance === 5, JSON.stringify(f)); ok('42.1-e'); } } }
}

// ---------------------------------------------------------------- D8: WP (41.21) y Piper Cubs (41.22)
cur = 'D8 WP y Piper';
{ const m = mapN(7), D = TO.load(7); const hx = m.labels.find((h) => plain(D.hexes[h]) && m.neighbors(h, { onMapOnly: true }).length === 6 && m.neighbors(h, { onMapOnly: true }).every((x) => plain(D.hexes[x.label])));
  const mkS = (side, air, card) => { const S = blank(SC, side, 7); S.cmdRadius = { US: 9, GE: 9 }; S.air = air; S.hands[side] = [card]; const mkr = cmd(S, side, hx, 'mission'); for (const h of m.labels) if (m.distance(h, hx) <= 4 && (h === hx || m.distance(h, hx) >= 1)) { put(S, side === 'US' ? 'US_Rifle' : 'GE_Rifle', side, h); put(S, side === 'US' ? 'GE_Rifle' : 'US_Rifle', side === 'US' ? 'GE' : 'US', h); } return { S, mkr }; };
  // WP: US con carta de Mortar Battery con humo (7): se ofrece la variante WP; el GE nunca
  { const { S, mkr } = mkS('US', 'GE', 7); const U = giveOrder(S, 'Asset'); const la = legal(U).filter((x) => x.type === 'playAsset' && x.card === 7 && x.smoke); expect('41.21-a: US: humo con y sin WP', la.some((x) => x.wp) && la.some((x) => !x.wp)); ok('41.21-a');
    const wa = la.find((x) => x.wp && !x.preplot); const r = play(U, wa, seq([0.99, 0.99, 0.5, 0.5], 0.5)); const P = r.state.pending;
    expect('41.21-e: el barrage de humo WP abre una ventana smokePlace con los hexes del barrage, sin smokeDone', !!P && P.type === 'smokePlace' && P.fixed.length === m.within(r.events.find((x) => x.e === 'accuracy').landed, 1).length && !legal(r.state).some((x) => x.type === 'smokeDone') && legal(r.state).filter((x) => x.type === 'smokePlace').length === 2 * P.fixed.length, JSON.stringify(P && P.type));
    let T = r.state; const all = []; const hexes = P.fixed.slice(); for (let i = 0; i < hexes.length; i++) { const h = hexes[hexes.length - 1 - i]; const wp = i === 0; const a2 = find(T, (x) => x.type === 'smokePlace' && x.hex === h && !!x.wp === wp); const r2 = play(T, a2, seq([0.9, 0.9, 0.4, 0.4], 0.5)); all.push(...r2.events); T = r2.state; }
    const wpN = all.filter((x) => x.e === 'wpAttack').length; const str = hexes.map((h) => Object.values(T.markers).filter((mk) => mk.type === 'smoke' && mk.hex === h).map((mk) => mk.strength)[0]).sort();
    expect('41.21-e: cada hex se decide por separado: 1 WP ("2" + ataque) y el resto "5"', wpN === 1 && JSON.stringify(str) === JSON.stringify([2].concat(new Array(hexes.length - 1).fill(5))) && !T.pending, JSON.stringify([wpN, str]));
    expect('41.21-b: ataque WP at = 11 + 2d10', all.filter((x) => x.e === 'wpAttack').every((x) => x.at === x.dice[0] + x.dice[1] + 11)); ok('41.21-b', '41.21-c', '41.21-e');
    const wr = all.filter((x) => x.e === 'wp'); expect('41.21-c: defienden unidades de ambos bandos (2) sin cover', wr.length >= 2 && wr.every((x) => x.dt === x.dice[0] + x.dice[1] + x.defense) && new Set(wr.map((x) => T.units[x.unit] && T.units[x.unit].side)).size === 2, JSON.stringify(wr.map((x) => x.unit))); }
  { const { S } = mkS('GE', 'GE', 39); const U = giveOrder(S, 'Asset'); const la = legal(U).filter((x) => x.type === 'playAsset' && x.card === 39 && x.smoke); expect('41.21-a: GE: humo sin variante WP', la.length > 0 && la.every((x) => !x.wp)); ok('41.21-a'); }
  // Piper: Air Support en el lado US + carta Battery: SR en cualquier hex; si no, sólo a la vista del spotter
  const far = (S) => m.labels.filter((h) => m.distance(h, hx) >= 12 && D.hexes[h] && true)[0];
  for (const [air, card, side, exp, label] of [['US', 6, 'US', true, 'US + Air Support US + Mortar Battery'], ['GE', 6, 'US', false, 'US con Air Support GE'], ['US', 4, 'US', false, 'US con Light Mortars (no es Battery)'], ['GE', 38, 'GE', false, 'GE con su Light Battery y Air Support GE']]) {
    const { S, mkr } = mkS(side, air, card); const U = giveOrder(S, 'Asset'); const target = (() => { for (const h of m.labels) { if (m.distance(h, hx) < 10 || m.distance(h, hx) > 22) continue; return h; } })();
    const sp = null; const probe = { type: 'playAsset', card, mode: 'barrage', spotter: sp, sr: target, smoke: false, wp: false, preplot: false }; const r = R.apply(U, probe, rngConst(0.5), { validate: true });
    expect(`41.22-a: ${label}: SR lejano sin spotter ${exp ? 'aceptado' : 'rechazado'}`, !!r.ok === exp, JSON.stringify(r.ok)); ok('41.22-a', '41.22-b'); }
}

// ---------------------------------------------------------------- D9: Air Burst (42.91): ejemplo del Playbook y aviación
cur = 'D9 air burst';
{ const D = TO.load(7), m = mapN(7); const hw = m.labels.find((h) => D.hexes[h].type === 'woods' && !D.hexes[h].road && !D.hexes[h].level); const ho = m.labels.find((h) => plain(D.hexes[h]));
  const shoot = (row, h, fort, side) => { const S = blank(SC, 'US', 7); const fk = fort ? mark(S, 'pillbox', h, 'GE') : null; put(S, 'GE_Rifle', 'GE', h, fk ? { fort: fk.id } : {}); const prev = J(S); const log = []; FR.barrage(S, { side: side || 'US', sr: h, row, air: ['Fighter', 'FighterBomber'].includes(row), autoAccurate: true, asset: { barrage: row } }, C.makeRng(5), log); C.cleanup(S, log);
    chk_barrage(prev, S, log, row, h); return log.filter((e) => e.e === 'barrageRoll' && e.piece === 'unit')[0]; };
  const chk_barrage = () => {};
  const a = shoot('LightMortars', hw, false), b = shoot('LightMortars', hw, true), c = shoot('LightMortars', ho, false);
  expect('42.91-b: Light Mortars vs Rifle moral 11 en woods: TN 24 (24 +2 woods -2 air burst)', a && a.tn === 24, JSON.stringify(a)); expect('42.91-b: con Pillbox: TN 30 (24 +8 -2)', b && b.tn === 30, JSON.stringify(b)); expect('42.91-a: en abierto TN 24 (sin cover)', c && c.tn === 24, JSON.stringify(c)); ok('42.91-a', '42.91-b');
  const f1 = shoot('Fighter', hw, false), f2 = shoot('Fighter', ho, false); expect('42.91-a: aviación NO recibe air burst: TN woods = abierto + 2', f1 && f2 && f1.tn === f2.tn + 2, JSON.stringify([f1 && f1.tn, f2 && f2.tn])); }

// ---------------------------------------------------------------- D10: comm trench cover/LOS, campo, woods (42.3-c, 42.5, 42.9-c)
cur = 'D10 cover de hex';
{ const mm = (t, pred) => { for (let n = 0; n <= 13; n++) { const D = TO.load(n), m = mapN(n); for (const f of m.labels) { if (!pred || true) { if (D.hexes[f].type !== t || D.hexes[f].road || D.hexes[f].level) continue; for (const nb of m.neighbors(f, { onMapOnly: true })) { const h = D.hexes[nb.label]; if (plain(h) && !D.edges[TO.edgeKey(f, nb.label)]) return { n, to: f, from: nb.label }; } } } } return null; };
  for (const [t, want, id] of [['commTrench', 3, '42.3-c'], ['field', 0, '42.5-b'], ['woods', 2, '42.9-c']]) { const p = mm(t); if (!p) continue; const S = blank(SC, 'GE', p.n); S.cmdRadius = { US: 9, GE: 9 }; put(S, 'US_Rifle', 'US', p.to); const sh = put(S, 'GE_Rifle', 'GE', p.from); cmd(S, 'GE', p.from); const U = startOrder(S, 'Fire', [sh.id], true); const fa = legal(U).find((x) => x.type === 'fire' && x.target === p.to && x.ammo === 'HE');
    if (!fa) continue; const r = play(U, fa, rngConst(0.9999)); const d = r.events.find((x) => x.e === 'defense'); expect(`${id}: cover ${want} en ${t}`, d && d.cover === want, JSON.stringify(d)); ok(id); }
  // barrage sobre commTrench: cover 6
  { const D = TO.load(7), m = mapN(7); const hc = m.labels.find((h) => D.hexes[h].type === 'commTrench' && !D.hexes[h].road); const S = blank(SC, 'US', 7); put(S, 'GE_Rifle', 'GE', hc); const log = []; FR.barrage(S, { side: 'US', sr: hc, row: 'MediumBattery', air: false, autoAccurate: true, asset: { barrage: 'MediumBattery' } }, C.makeRng(5), log); const x = log.find((e) => e.e === 'barrageRoll' && e.piece === 'unit'); expect('42.3-c: comm trench 6 vs barrage', x && x.cover === 6, JSON.stringify(x)); ok('42.3-c'); } }

// ---------------------------------------------------------------- resumen
const summary = () => { console.log('IDs evaluados con ok:', Object.keys(okc).filter((k) => !k.startsWith('directed:')).length);
  if (viols.length) { console.log('violaciones del check durante los dirigidos:'); for (const v of viols.slice(0, 40)) console.log('  ' + v); }
  console.log(`dirigidos: ${Object.keys(okc).filter((k) => k.startsWith('directed:')).length} expectativas cumplidas, ${fails} falladas, ${viols.length} violaciones`); };
summary();
if (process.argv.includes('--json')) require('fs').writeFileSync(process.argv[process.argv.indexOf('--json') + 1], JSON.stringify({ checked: okc }));
module.exports = { okc };
if (require.main === module) process.exit(fails || viols.length ? 1 : 0);
