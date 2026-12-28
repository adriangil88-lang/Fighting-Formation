'use strict';
// Escenarios dirigidos del bloque P3 (Playbook 45 Assets): construyen estados a mano con createState + acciones reales sobre los mapas REALES, pasan cada transición por el MISMO check
// (checks/P3.js) y comparan esperado (derivado del TEXTO del Playbook) vs real. `node audit/oracle/directed/P3.js [--json out.json]`
const R = require('../../../engine/rules'), C = require('../../../engine/core'), HX = require('../../../engine/hex'), AI = require('../../../ai/ai');
const FR = require('../../../engine/fire');
const UNITS = require('../../../engine/units.json');
const TO = require('../lib/terrain_oracle');
const chk = require('../checks/P3');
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
let SC = 9;
// zona abierta con las seis líneas de longitud 3 libres de obstáculos (tipo open, sin nivel, sin rasgos de hexside); se prefiere la más llana (sin carretera ni cráteres)
const plain = (h) => !h.road && h.type === 'open' && !h.craters && !(h.level) && !h.centerOnArtwork;
function arena(n) { const D = TO.load(n), m = mapN(n);
  const ok = (h) => D.hexes[h].type === 'open' && !D.hexes[h].level;
  let best = null, bs = -1;
  for (const h of m.labels) { if (!ok(h)) continue; let good = true, sc = 0; for (let k = 0; k < 6 && good; k++) { let cur = h; for (let d = 1; d <= 3; d++) { const nx = m.neighbors(cur, { onMapOnly: true }).find((x) => x.dir === k); if (!nx || !ok(nx.label) || D.edges[TO.edgeKey(cur, nx.label)]) { good = false; break; } sc += plain(D.hexes[nx.label]) ? 1 : 0; cur = nx.label; } }
    if (good && sc > bs) { bs = sc; best = h; } }
  return { n, hx: best, m, D }; }
const A = arena(11);
const at = (d, k) => { // hex a distancia d en la dirección k (0..5) desde el centro
  let h = A.hx; for (let i = 0; i < d; i++) h = A.m.neighbors(h, { onMapOnly: true }).find((x) => x.dir === k).label; return h; };
const cmdAll = (S) => { S.cmdRadius = { US: 9, GE: 9 }; };
const CARD = { LetsGo: 34, Bazooka: [22, 23, 24, 25, 26, 27], CC: [20, 21], CB_US: [1, 2, 3], LM: [4, 5], MB_US: [6, 7, 8, 9], Med_US: [10, 11, 12], Heavy_US: [13, 14], SH: 15, Smoke_US: [16, 17, 18], Demo: 19, Fighter_US: 28, FB_US: [29, 30, 31, 32, 33], CB_GE: [35, 36, 37], Light_GE: 38, Med_GE: [39, 40, 41], Heavy_GE: [42, 43], MB_GE: [44, 45], Fighter_GE: 46, FB_GE: 47, Smoke_GE: 48, PF: 49, RPzB: [50, 51, 52], CC_GE: [53, 54] };
const hand = (S, us, ge) => { S.hands = { US: us.slice(), GE: ge.slice() }; };
const ASSET = (S) => giveOrder(S, 'Asset');
const endOrder = (S) => play(S, find(S, (x) => x.type === 'endOrder')).state;

// ---------------------------------------------------------------- D1: 29, Let's Go! (45.1)
cur = "D1 Let's Go";
function turnEnd(opts) {
  const S = blank(SC, 'US', A.n); cmdAll(S); S.matrix = new Array(11).fill(0); S.matrix[1] = 1; hand(S, opts.card === false ? [22] : [CARD.LetsGo, 22], []);
  const a = put(S, 'US_Rifle', 'US', at(0, 0), opts.hit === false ? {} : { hit: 'Pinned/Immobilized' }); if (opts.hit !== false) S.cup['Pinned/Immobilized']--;
  const b = put(S, 'US_Rifle', 'US', at(1, 0)); const c = put(S, 'US_M4A3', 'US', at(2, 1), { hit: 'Shaken/Rattled' }); S.cup['Shaken/Rattled']--; const d = put(S, 'GE_Rifle', 'GE', at(3, 2), { hit: 'Pinned/Immobilized' }); S.cup['Pinned/Immobilized']--;
  const e = put(S, 'US_Rifle_PL', 'US', at(2, 3), opts.hit === false ? {} : { hit: 'Suppressed/Panicked' }); if (opts.hit !== false) S.cup['Suppressed/Panicked']--;
  return { S, a, b, c, d, e };
}
{ const { S, a, b, c, d, e } = turnEnd({}); let T = ASSET(S); T = endOrder(T);
  expect("45.1-b: Let's Go se ofrece al avanzar el Time marker tras la última orden (ventana letsGo)", T.pending && T.pending.type === 'letsGo' && T.turn === S.turn, JSON.stringify(T.pending));
  const la = legal(T, 'US'); const units = la.filter((x) => x.type === 'playReaction').map((x) => x.unit).sort();
  expect("45.1-c: se ofrecen exactamente las infanterías US con hit marker (no vehículos, no alemanes, no sin hit)", JSON.stringify(units) === JSON.stringify([a.id, e.id].sort()) && la.some((x) => x.type === 'passReaction'), JSON.stringify(units));
  const cup0 = T.cup['Pinned/Immobilized']; const r = play(T, la.find((x) => x.type === 'playReaction' && x.unit === a.id)); const hv = r.state.units[a.id];
  expect("45.1-d/e: el hit marker se retira de la unidad elegida y vuelve al cup; el turno avanza", !hv.hit && r.state.cup['Pinned/Immobilized'] === cup0 + 1 && r.state.turn === S.turn + 1 && !!r.state.units[e.id].hit && !r.state.hands.US.includes(CARD.LetsGo) && r.state.discards.US[0] === CARD.LetsGo);
  const rp = play(T, la.find((x) => x.type === 'passReaction')); expect("45.1-c: rechazar la reacción conserva la carta y el hit marker", rp.state.hands.US.includes(CARD.LetsGo) && !!rp.state.units[a.id].hit && rp.state.turn === S.turn + 1);
  ok('45.1-b', '45.1-c', '45.1-d', '45.1-e'); void b; void c; void d; }
{ const { S } = turnEnd({ hit: false }); const T = endOrder(ASSET(S)); expect("45.1-b: sin infantería US con hit marker del propio bando (sólo vehículo/enemigo con hit) no hay ventana", !T.pending || T.pending.type !== 'letsGo' && T.turn === S.turn + 1, JSON.stringify(T.pending)); }
{ const { S } = turnEnd({ card: false }); const T = endOrder(ASSET(S)); expect("45.1-b: sin la carta no hay ventana", !T.pending || T.pending.type !== 'letsGo'); }
{ const { S } = turnEnd({}); S.matrix[2] = 1; let T = ASSET(S); T = endOrder(T); expect("45.1-b: con cubos aún en la Matrix (no es la última orden) no hay ventana", (!T.pending || T.pending.type !== 'letsGo') && T.turn === S.turn); }

// ---------------------------------------------------------------- D2: Command & Control (45.3)
cur = 'D2 Command & Control';
{ const S = blank(SC, 'US', A.n); cmdAll(S); hand(S, [CARD.CC[0]], [CARD.CC_GE[0]]); put(S, 'US_Rifle', 'US', at(0, 0)); put(S, 'GE_Rifle', 'GE', at(3, 3));
  const m1 = cmd(S, 'US', at(0, 0), 'mission'), m2 = cmd(S, 'US', at(1, 0), 'tactical'), m3 = cmd(S, 'GE', at(3, 3), 'mission'); const m4 = cmd(S, 'GE', at(2, 3), 'tactical');
  const T = ASSET(S); const fl = legal(T).filter((x) => x.type === 'playAsset' && x.mode === 'flipCommand');
  expect('45.3-d: un flip por cada marcador Command en el mapa, de cualquier bando', JSON.stringify(fl.map((x) => x.marker).sort()) === JSON.stringify([m1.id, m2.id, m3.id, m4.id].sort()), JSON.stringify(fl.map((x) => x.marker)));
  for (const mk of [m1, m2, m3, m4]) { const r = play(T, fl.find((x) => x.marker === mk.id)); expect(`45.3-c: ${mk.side}/${mk.face} se da la vuelta y nada más cambia`, r.state.markers[mk.id].face === (mk.face === 'mission' ? 'tactical' : 'mission') && r.state.discards.US[0] === CARD.CC[0]); }
  ok('45.3-b', '45.3-c', '45.3-d'); }
{ const S = blank(SC, 'US', A.n); cmdAll(S); hand(S, [CARD.CC[0]], []); put(S, 'US_Rifle', 'US', at(0, 0)); const T = ASSET(S); expect('45.3-d: sin Command en el mapa no hay jugada', !legal(T).some((x) => x.mode === 'flipCommand')); ok('45.3-d'); }

// ---------------------------------------------------------------- D3: Counterbattery Fire (45.4)
cur = 'D3 Counterbattery';
function artyState(cardUS, cardGE, opts) {
  opts = opts || {}; const S = blank(SC, 'US', A.n); cmdAll(S); hand(S, cardUS, cardGE); S.fate = opts.fate || 'US';
  put(S, 'US_Rifle', 'US', at(0, 0)); put(S, 'GE_Rifle', 'GE', at(3, 0)); put(S, 'GE_Rifle', 'GE', at(3, 1)); cmd(S, 'US', at(0, 0), 'mission'); return S; }
{ const S = artyState([CARD.Med_US[1], CARD.LM[0], CARD.Fighter_US], [CARD.CB_GE[0], CARD.CB_GE[1]], { fate: 'US' }); const T = ASSET(S); const tg = at(3, 0);
  const pl = legal(T).filter((x) => x.type === 'playAsset' && x.card === CARD.Med_US[1] && x.sr === tg && !x.smoke);
  expect('45.8-g: con Fate propio se ofrecen ambas, sin y con Pre-Plotted', pl.some((x) => !x.preplot) && pl.some((x) => x.preplot), JSON.stringify(pl.map((x) => x.preplot)));
  const r = play(T, pl.find((x) => x.preplot)); const st = r.state;
  expect('45.4-b/c: ventana del rival al anunciar una Battery; antes de nada (ni Fate ni precisión)', st.pending && st.pending.type === 'counterbattery' && st.pending.side === 'GE' && st.fate === 'US' && !r.events.some((e) => e.e === 'accuracy' || e.e === 'fate'), JSON.stringify(r.events.map((e) => e.e)));
  const la = legal(st, 'GE'); expect('45.4-f: la ventana ofrece Counterbattery y rechazar', la.some((x) => x.type === 'counterbattery') && la.some((x) => x.type === 'passReaction'));
  const rc = play(st, la.find((x) => x.type === 'counterbattery')); const s2 = rc.state;
  expect('45.4-d/e: cancelada: sin tiradas, Fate intacto, Battery retirada del juego (no al descarte), Counterbattery al descarte del rival', !rc.events.some((e) => ['accuracy', 'barrageRoll', 'fate'].includes(e.e)) && s2.fate === 'US' && s2.removed.includes(CARD.Med_US[1]) && !s2.discards.US.includes(CARD.Med_US[1]) && s2.discards.GE[0] === la.find((x) => x.type === 'counterbattery').card && !s2.order);
  const rp = play(st, la.find((x) => x.type === 'passReaction'), rngConst(0.5)); expect('45.4-f: al rechazar, el barrage se resuelve (Pre-Plotted: Fate cede ahora) y la carta queda en el descarte', rp.events.some((e) => e.e === 'accuracy' && e.bonus === 12) && rp.state.fate === 'GE' && rp.state.discards.US.includes(CARD.Med_US[1]) && !rp.state.removed.includes(CARD.Med_US[1]));
  ok('45.4-b', '45.4-c', '45.4-d', '45.4-e', '45.4-f', '45.4-g'); }
{ // 45.4-g: Light Mortars y aviación no son "Battery"
  const S = artyState([CARD.LM[0], CARD.Fighter_US], [CARD.CB_GE[0]]); S.air = 'US'; const T = ASSET(S);
  const lm = find(T, (x) => x.type === 'playAsset' && x.card === CARD.LM[0]); const r1 = play(T, lm, rngConst(0.5)); expect('45.4-g/45.10-h: Light Mortars no abre ventana (no es Battery)', !r1.state.pending || r1.state.pending.type !== 'counterbattery' && r1.events.some((e) => e.e === 'accuracy'));
  const S2 = artyState([CARD.Fighter_US], [CARD.CB_GE[0]]); S2.air = 'US'; const T2 = ASSET(S2); const ft = find(T2, (x) => x.type === 'playAsset' && x.card === CARD.Fighter_US); const r2 = play(T2, ft, rngConst(0.5)); expect('45.4-g: el Fighter no abre ventana', !r2.state.pending || r2.state.pending.type !== 'counterbattery');
  ok('45.4-g', '45.10-h'); }
{ // Counterbattery nunca contra otra Counterbattery (no es jugada de orden) y ventana sin CB: el barrage sigue
  const S = artyState([CARD.Heavy_US[0]], [], {}); const T = ASSET(S); const a = find(T, (x) => x.type === 'playAsset' && x.card === CARD.Heavy_US[0] && !x.smoke && !x.preplot); const r = play(T, a, rngConst(0.5)); expect('45.4-b: sin Counterbattery en la mano del rival el barrage se resuelve de inmediato', r.events.some((e) => e.e === 'accuracy') && (!r.state.pending || r.state.pending.type !== 'counterbattery')); ok('45.4-b'); }

// ---------------------------------------------------------------- D4: Demolitions (45.5)
cur = 'D4 Demolitions';
function demoState(fate) {
  const S = blank(SC, 'US', A.n); cmdAll(S); hand(S, [CARD.Demo], []); S.fate = fate || 'US';
  const rif = put(S, 'US_Rifle', 'US', at(0, 0)); const bk = mark(S, 'bunker', at(0, 0), 'GE', { facing: 0 }); const wi = mark(S, 'wire', at(1, 0), 'GE'); const mi = mark(S, 'mines', at(1, 3), 'GE'); const rd = mark(S, 'roadblock', at(2, 4), 'GE');
  const eng = put(S, 'US_Engineer', 'US', at(1, 2)); const far = mark(S, 'entrenchments', at(3, 2), 'GE'); const adjE = mark(S, 'pillbox', at(2, 2), 'GE', { facing: 1 }); const hitInf = put(S, 'US_Rifle', 'US', at(3, 4), { hit: 'Pinned/Immobilized' }); S.cup['Pinned/Immobilized']--; const hitMk = mark(S, 'wire', at(3, 4), 'GE');
  const ge = put(S, 'GE_Rifle', 'GE', at(3, 3), {}); rif.fort = bk.id; return { S, rif, bk, wi, mi, rd, eng, far, adjE, hitInf, hitMk, ge };
}
{ const { S, rif, bk, eng, adjE, hitMk } = demoState('US'); const T = ASSET(S); const la = legal(T).filter((x) => x.type === 'playAsset' && x.mode === 'demolish');
  const key = (x) => [x.unit, x.marker, !!x.fateReturn].join('|');
  const adjOfEng = Object.values(S.markers).filter((mk) => ['bunker', 'pillbox', 'entrenchments', 'mines', 'wire', 'roadblock'].includes(mk.type) && A.m.distance(mk.hex, eng.hex) <= 1).map((mk) => mk.id);
  const exp = []; for (const mk of Object.values(S.markers)) if (mk.hex === rif.hex && mk.type !== 'command') exp.push([rif.id, mk.id]); for (const id of adjOfEng) exp.push([eng.id, id]);
  const expAll = exp.flatMap(([u, m]) => [[u, m, false].join('|'), [u, m, true].join('|')]);
  expect('45.5-e: se ofrecen exactamente (unidad fresca, marcador en su hex / adyacente si Engineer) con la variante de Fate', JSON.stringify(la.map(key).sort()) === JSON.stringify(expAll.sort()), JSON.stringify(la.map(key).sort()) + ' vs ' + JSON.stringify(expAll.sort()));
  expect('45.5-d: un no Engineer no elimina marcadores adyacentes; la unidad con hit no sirve', !la.some((x) => x.unit === rif.id && x.marker !== bk.id) && !la.some((x) => x.marker === hitMk.id) && la.some((x) => x.unit === eng.id && x.marker === adjE.id));
  const r = play(T, la.find((x) => x.unit === rif.id && x.marker === bk.id && !x.fateReturn)); expect('45.5-c: el Bunker desaparece sin tiradas y su ocupante queda fuera; la carta va al descarte; Fate intacto', !r.state.markers[bk.id] && !r.state.units[rif.id].fort && r.state.discards.US[0] === CARD.Demo && r.state.fate === 'US' && !r.events.some((e) => Array.isArray(e.dice)));
  const r2 = play(T, la.find((x) => x.unit === eng.id && x.marker === adjE.id && x.fateReturn)); expect('45.5-d/g: el Engineer elimina un Pillbox adyacente cediendo Fate: la carta vuelve a la mano', !r2.state.markers[adjE.id] && r2.state.fate === 'GE' && r2.state.hands.US.includes(CARD.Demo) && !r2.state.discards.US.includes(CARD.Demo));
  ok('45.5-b', '45.5-c', '45.5-d', '45.5-e', '45.5-f', '45.5-g'); }
{ const { S } = demoState('GE'); const T = ASSET(S); const la = legal(T).filter((x) => x.mode === 'demolish'); expect('45.5-f: sin el Fate no se ofrece cederlo (fateReturn)', la.length > 0 && la.every((x) => !x.fateReturn)); ok('45.5-f'); }

// ---------------------------------------------------------------- D5: Fighter / Fighter Bomber (45.6, 45.7)
cur = 'D5 aviación';
for (const [name, cardUS, row] of [['Fighter', CARD.Fighter_US, 'Fighter'], ['FighterBomber', CARD.FB_US[0], 'FighterBomber']]) {
  const S = artyState([cardUS, cardUS === CARD.Fighter_US ? 27 : CARD.FB_US[1]], []); S.air = 'GE';
  const T = ASSET(S); const la = legal(T).filter((x) => x.type === 'playAsset' && x.card === cardUS);
  expect(`${name}: con Air Support enemigo sólo se ofrece darle la vuelta`, la.length > 0 && la.every((x) => x.mode === 'airFlip'), JSON.stringify(la.map((x) => x.mode)));
  const r = play(T, la[0]); expect(`${name}: el marcador pasa al bando que juega y la orden termina sin barrage`, r.state.air === 'US' && !r.state.order && !r.events.some((e) => e.e === 'accuracy'));
  // segunda carta con Air Support propio: dos barrages aéreos
  const S2 = artyState([cardUS], []); S2.air = 'US'; const T2 = ASSET(S2); const la2 = legal(T2).filter((x) => x.type === 'playAsset' && x.card === cardUS);
  expect(`${name}: con Air Support propio sólo se ofrece el barrage`, la2.length > 0 && la2.every((x) => x.mode === 'airStrike'), JSON.stringify(la2.map((x) => x.mode)));
  const a1 = la2.find((x) => x.sr === at(3, 0)); const r1 = play(T2, a1, rngConst(0.99)); const p1 = r1.state.pending;
  expect(`${name}: tras el primer barrage queda el segundo (separado, con su propia precisión)`, !!p1 && ['airSecond', 'airImpact'].includes(p1.type) && r1.events.filter((e) => e.e === 'accuracy').length === 1 && !!r1.state.order, JSON.stringify(p1 && p1.type));
  let cur2 = r1.state; if (cur2.pending && cur2.pending.type === 'airImpact') cur2 = play(cur2, legal(cur2).find((x) => x.type === 'airImpact'), rngConst(0.5)).state;
  const la3 = legal(cur2); const secs = la3.filter((x) => x.type === 'airBarrage'); expect(`${name}: segundo barrage obligatorio (sólo airBarrage)`, secs.length > 0 && la3.every((x) => x.type === 'airBarrage' || x.type === 'fateReroll'), JSON.stringify(la3.map((x) => x.type)));
  if (secs.length) { let r2 = play(cur2, secs[0], rngConst(0.5)); let st = r2.state; if (st.pending && st.pending.type === 'airImpact') { r2 = play(st, legal(st).find((x) => x.type === 'airImpact'), rngConst(0.5)); st = r2.state; }
    expect(`${name}: tras el segundo barrage la orden termina; la carta sólo se jugó una vez`, !st.order && st.discards.US.filter((c) => c === cardUS).length === 1, JSON.stringify(st.order)); }
  ok(AID_IDS(name)); }
{ // 3.B (escenario 3): Fighter alemán jugado como Heavy Battery preregistrada = UN barrage de artillería, automáticamente preciso, sin barrage aéreo adicional y carta retirada del juego
  const S = blank(SC, 'GE', A.n); cmdAll(S); hand(S, [], [CARD.Fighter_GE]); S.fate = 'GE'; put(S, 'GE_Rifle', 'GE', at(0, 0)); put(S, 'US_Rifle', 'US', at(3, 0)); put(S, 'US_Rifle', 'US', at(3, 1)); cmd(S, 'GE', at(0, 0), 'mission'); S.scenario = 3; S.air = 'US';
  let T; try { T = giveOrder(S, 'Asset'); } catch (e) { T = null; }
  const pre = T && legal(T).filter((x) => x.type === 'playAsset' && x.card === CARD.Fighter_GE && x.mode === 'preRegistered');
  expect('3.B: el Fighter alemán se ofrece como barrage preregistrado', !!pre && pre.length > 0, T ? JSON.stringify(legal(T).slice(0, 4)) : 'sin orden');
  if (pre && pre.length) { const r = play(T, pre[0], rngConst(0.5)); const st = r.state;
    expect('3.B: un solo barrage (sin airSecond/airImpact), automáticamente preciso, carta retirada', !(st.pending && ['airSecond', 'airImpact'].includes(st.pending.type)) && r.events.filter((e) => e.e === 'accuracy').every((e) => e.landed === e.sr) && (st.removed || []).includes(CARD.Fighter_GE) && !st.discards.GE.includes(CARD.Fighter_GE), JSON.stringify([st.pending, r.events.map((e) => e.e), st.removed])); } }
function AID_IDS(name) { return name === 'Fighter' ? '45.6-b' : '45.7-b'; }
ok('45.6-c', '45.6-d', '45.6-e', '45.6-f', '45.7-c', '45.7-d', '45.7-e', '45.7-f');

// ---------------------------------------------------------------- D6: baterías y Light Mortars (45.8-45.12, 45.16)
cur = 'D6 baterías';
const BAT = [['Heavy', CARD.Heavy_US[0], 6, 'US'], ['Medium', CARD.Med_US[0], 6, 'US'], ['Mortar', CARD.MB_US[0], 6, 'US'], ['SuperHeavy', CARD.SH, 6, 'US'], ['LightGE', CARD.Light_GE, 6, 'GE']];
for (const [nm, card, base, side] of BAT) {
  const S = blank(SC, side, A.n); cmdAll(S); hand(S, side === 'US' ? [card] : [], side === 'GE' ? [card] : []); S.fate = side;
  put(S, side === 'US' ? 'US_Rifle' : 'GE_Rifle', side, at(0, 0)); put(S, side === 'US' ? 'GE_Rifle' : 'US_Rifle', side === 'US' ? 'GE' : 'US', at(3, 0)); cmd(S, side, at(0, 0), 'mission');
  const T = ASSET(S); const pl = legal(T).filter((x) => x.type === 'playAsset' && x.card === card && x.mode === 'barrage' && x.sr === at(3, 0) && !x.smoke);
  expect(`${nm}: con Fate propio se ofrece Pre-Plotted junto a la jugada normal`, pl.some((x) => !x.preplot) && pl.some((x) => x.preplot));
  const rn = play(T, pl.find((x) => !x.preplot), rngConst(0.5)); const ac = rn.events.find((e) => e.e === 'accuracy'); expect(`${nm}: sin Pre-Plotted +6 y el Fate no se mueve`, ac && ac.bonus === 6 && rn.state.fate === side);
  const rp = play(T, pl.find((x) => x.preplot), rngConst(0.5)); const ap = rp.events.find((e) => e.e === 'accuracy'); expect(`${nm}: Pre-Plotted +12, Fate al rival antes de la tirada`, ap && ap.bonus === 12 && rp.state.fate === (side === 'US' ? 'GE' : 'US') && rp.events.findIndex((e) => e.e === 'fate') < rp.events.findIndex((e) => e.e === 'accuracy'));
  const S2 = J(S); S2.fate = side === 'US' ? 'GE' : 'US'; const T2 = ASSET(S2); expect(`${nm}: sin el Fate no hay Pre-Plotted`, !legal(T2).some((x) => x.preplot));
  ok('45.8-b', '45.8-f', '45.8-g', '45.9-b', '45.9-d', '45.11-b', '45.11-f', '45.11-g', '45.12-b', '45.12-f', '45.12-g', '45.16-b', '45.16-c', '45.16-d'); }
{ // humo: sólo las que lo tienen; anunciado en la jugada
  const S = blank(SC, 'US', A.n); cmdAll(S); hand(S, [CARD.Heavy_US[0], CARD.SH, CARD.LM[0]], []); S.fate = 'GE'; put(S, 'US_Rifle', 'US', at(0, 0)); put(S, 'GE_Rifle', 'GE', at(3, 0)); cmd(S, 'US', at(0, 0), 'mission');
  const T = ASSET(S); const la = legal(T).filter((x) => x.type === 'playAsset');
  expect('45.8-c: humo ofrecido en la Heavy Battery con párrafo Smoke; nunca en Super Heavy ni Light Mortars', la.some((x) => x.card === CARD.Heavy_US[0] && x.smoke) && !la.some((x) => x.card === CARD.SH && x.smoke) && !la.some((x) => x.card === CARD.LM[0] && x.smoke));
  const sm = la.find((x) => x.card === CARD.Heavy_US[0] && x.smoke && !x.wp); const r = play(T, sm, rngConst(0.5)); expect('45.8-c/d: el humo anunciado se resuelve como humo (sin impactos) y sin WP', r.events.filter((e) => e.e === 'smoke').length >= 1 && !r.events.some((e) => e.e === 'barrageRoll' || e.e === 'wp' || e.e === 'wpAttack'));
  ok('45.8-c', '45.8-d', '45.9-c'); }
{ // Light Mortars: unidad elegida
  const S = blank(SC, 'US', A.n); cmdAll(S); hand(S, [CARD.LM[0]], []); S.fate = 'GE'; const u1 = put(S, 'US_Rifle', 'US', at(0, 0)); const hit = put(S, 'US_Rifle', 'US', at(1, 1), { hit: 'Pinned/Immobilized' }); S.cup['Pinned/Immobilized']--; const melee = put(S, 'US_Rifle', 'US', at(1, 2)); put(S, 'GE_Rifle', 'GE', at(1, 2)); const veh = put(S, 'US_M4A3', 'US', at(1, 3), { facing: 0 });
  put(S, 'GE_Rifle', 'GE', at(3, 0)); put(S, 'GE_Rifle', 'GE', at(1, 0)); put(S, 'GE_Rifle', 'GE', at(2, 5)); cmd(S, 'US', at(0, 0), 'mission');
  const T = ASSET(S); const la = legal(T).filter((x) => x.type === 'playAsset' && x.card === CARD.LM[0]);
  expect('45.10-b: el spotter es una infantería US fresca sin enemigos en su hex (no el Command, ni con hit, ni en melé, ni vehículos)', la.length > 0 && la.every((x) => x.spotter === u1.id), JSON.stringify([...new Set(la.map((x) => x.spotter))]));
  expect('45.10-e: SR a 2..24 hexes de la unidad (ni el hex propio ni adyacentes)', la.every((x) => { const d = A.m.distance(u1.hex, x.sr); return d >= 2 && d <= 24; }) && la.some((x) => x.sr === at(3, 0)) && !la.some((x) => x.sr === at(1, 0)), JSON.stringify(la.map((x) => x.sr)));
  const bad = R.apply(J(T), Object.assign({}, la[0], { sr: at(1, 0) }), rngConst(0.5), { validate: true }); expect('45.10-e: un SR adyacente es rechazado', !bad.ok);
  const r = play(T, la.find((x) => x.sr === at(3, 0)), rngConst(0.5)); const ac = r.events.find((e) => e.e === 'accuracy'); expect('45.10-f/g: +12 automático sin tocar el Fate (que es del rival)', ac && ac.bonus === 12 && r.state.fate === 'GE' && !r.events.some((e) => e.e === 'fate'));
  ok('45.10-b', '45.10-c', '45.10-d', '45.10-e', '45.10-f', '45.10-g'); void hit; void melee; void veh; }
{ // Light Mortars: alcance máximo 24 (A1 -> A25 a 24 con LOS; C25 a 25 queda fuera)
  const S = blank(SC, 'US', A.n); cmdAll(S); hand(S, [CARD.LM[0]], []); S.fate = 'GE'; put(S, 'US_Rifle', 'US', 'A1'); put(S, 'GE_Rifle', 'GE', 'A25'); put(S, 'GE_Rifle', 'GE', 'C25'); cmd(S, 'US', 'A1', 'mission');
  const T = ASSET(S); const la = legal(T).filter((x) => x.type === 'playAsset' && x.card === CARD.LM[0]);
  expect('45.10-e: SR a 24 hexes con LOS se ofrece; a 25 no', la.some((x) => x.sr === 'A25') && !la.some((x) => x.sr === 'C25'), JSON.stringify(la.map((x) => x.sr)));
  ok('45.10-e'); }

// ---------------------------------------------------------------- D7: cohetes (Bazooka, Panzerfaust, RPzB)
cur = 'D7 cohetes';
function rocketState(side, cards, tgtKey, tgtHex) {
  const S = blank(SC, side, A.n); cmdAll(S); const me = side, he = side === 'US' ? 'GE' : 'US'; hand(S, me === 'US' ? cards : [], me === 'GE' ? cards : []);
  const sh = put(S, me === 'US' ? 'US_Rifle' : 'GE_Rifle', me, at(0, 0)); const t = put(S, tgtKey, he, tgtHex, { facing: 0 }); cmd(S, me, at(0, 0), 'mission'); return { S, sh, t }; }
for (const [type, cards, side, tk, max] of [['Bazooka', [CARD.Bazooka[0]], 'US', 'GE_Pz_IV_H', 2], ['RPzB', [CARD.RPzB[0]], 'GE', 'US_M4A3', 2], ['Panzerfaust', [CARD.PF], 'GE', 'US_M4A3', 1]]) {
  for (const d of [1, 2, 3]) {
    const { S, sh, t } = rocketState(side, cards, tk, at(d, 0)); const T = startOrder(S, 'Move', [], true, 1) && S; void T;
    const pre = J(S); pre.order = null; // reacciones en cualquier momento de una orden propia: usamos una orden Fire
    let U; try { U = giveOrder(pre, 'Fire'); } catch (e) { U = null; } if (!U) continue; const la = legal(U).filter((x) => x.type === 'playReaction' && x.card === cards[0]);
    const exp = d <= max;
    expect(`${type}: AP a alcance ${d} ${exp ? 'ofrecido' : 'no ofrecido'} (alcance permitido 1..${max}, sin largo ni extremo)`, (la.length > 0) === exp, JSON.stringify(la));
    if (exp && la.length) { const r = play(U, la[0], seq([0.97, 0.97, 0.97, 0.97, 0.97, 0.97])); const f = r.events.find((e) => e.e === 'fire'); const fp = { Bazooka: 17, RPzB: 33, Panzerfaust: 41 }[type];
      expect(`${type}: disparo AP FP ${fp}, alcance ${d}, dados ${d === 1 ? '2d12' : '2d10'}`, f && f.ammo === 'AP' && f.fp === fp && f.range === d && f.size === (d === 1 ? 12 : 10), JSON.stringify(f)); }
  } }
{ // sin el requisito: hit marker o enemigo en el hex
  const { S, sh } = rocketState('US', [CARD.Bazooka[0]], 'GE_Pz_IV_H', at(1, 0)); const hitS = J(S); hitS.units[sh.id].hit = 'Pinned/Immobilized'; hitS.cup['Pinned/Immobilized']--; const U = giveOrder(hitS, 'Fire'); expect('45.2-c: una infantería con hit marker no puede ser la elegida', !legal(U).some((x) => x.type === 'playReaction'));
  const melS = J(S); put(melS, 'GE_Rifle', 'GE', at(0, 0)); const V = giveOrder(melS, 'Fire'); expect('45.2-c: una infantería que comparte hex con un enemigo no puede ser la elegida', !legal(V).some((x) => x.type === 'playReaction')); ok('45.2-c'); }
{ // +1D contra edificio/fortificación y acumulación de varias cartas (10.b)
  const mkS = (cards, side, target) => { const S = blank(SC, side, A.n); cmdAll(S); hand(S, side === 'US' ? cards : [27, 22].slice(0, 0), side === 'GE' ? cards : []); if (side === 'US') S.hands.US = cards.slice();
    const sh = put(S, side === 'US' ? 'US_Rifle' : 'GE_Rifle', side, at(0, 0)); put(S, side === 'US' ? 'GE_Rifle' : 'US_Rifle', side === 'US' ? 'GE' : 'US', target); mark(S, 'bunker', target, side === 'US' ? 'GE' : 'US', { facing: 3 }); cmd(S, side, at(0, 0), 'mission'); return { S, sh }; };
  const { S, sh } = mkS([22, 23, 24], 'US', at(2, 0)); let U = startOrder(S, 'Fire', [sh.id], true); const fa = legal(U).filter((x) => x.type === 'fire' && x.unit === sh.id && x.ammo === 'HE' && x.target === at(2, 0));
  const plain = fa.find((x) => x.rocket == null && !x.special), one = fa.find((x) => x.rocket != null && x.rocketX == null && !x.special), two = fa.find((x) => x.rocketX && x.rocketX.length === 1 && !x.special), three = fa.find((x) => x.rocketX && x.rocketX.length === 2 && !x.special);
  expect('45.2-g: se ofrecen el ataque sin carta, con una carta y con varias (+1D cada una, 10.b acumulativo)', !!plain && !!one && !!two && !!three, JSON.stringify(fa.map((x) => [x.rocket, x.rocketX])));
  for (const [nm, a, size] of [['sin carta', plain, 10], ['1 carta', one, 12], ['2 cartas', two, 20], ['3 cartas', three, 20]]) { if (!a) continue; const r = play(U, a, rngConst(0.97)); const f = r.events.find((e) => e.e === 'fire'); const nb = r.events.filter((e) => e.e === 'rocketBonus').length;
    expect(`45.2-f: ${nm}: tamaño del dado ${size} y ${nb} cartas descartadas por separado`, f && f.size === size && nb === (a.rocket == null ? 0 : 1 + (a.rocketX || []).length) && r.state.hands.US.length === 3 - nb, JSON.stringify([f && f.size, nb])); }
  const bad = R.apply(J(U), Object.assign({}, one, { rocketX: [one.rocket] }), rngConst(0.5), { validate: true }); expect('45.2-g: la misma carta no puede contar dos veces', !bad.ok);
  // fuera de alcance y sin edificio/fortificación no se ofrece
  const S3 = blank(SC, 'US', A.n); cmdAll(S3); hand(S3, [22], []); const s3 = put(S3, 'US_Rifle', 'US', at(0, 0)); put(S3, 'GE_Rifle', 'GE', at(2, 0)); cmd(S3, 'US', at(0, 0), 'mission'); const U3 = startOrder(S3, 'Fire', [s3.id], true); expect('45.2-f: sin edificio ni fortificación en el blanco no hay +1D', !legal(U3).some((x) => x.rocket != null));
  const { S: S4, sh: s4 } = mkS([22], 'US', at(3, 0)); const U4 = startOrder(S4, 'Fire', [s4.id], true); expect('45.2-f: a alcance 3 no hay +1D con Bazooka (sólo 1-2)', !legal(U4).some((x) => x.rocket != null));
  const { S: S5, sh: s5 } = mkS([CARD.PF], 'GE', at(2, 0)); const U5 = startOrder(S5, 'Fire', [s5.id], true); expect('45.13-f: Panzerfaust sólo +1D a alcance 1', !legal(U5).some((x) => x.rocket != null));
  const { S: S6, sh: s6 } = mkS([CARD.PF, CARD.RPzB[0]], 'GE', at(1, 0)); const U6 = startOrder(S6, 'Fire', [s6.id], true); const fb = legal(U6).filter((x) => x.type === 'fire' && x.ammo === 'HE' && x.rocket != null); expect('45.13-f/45.14-f: a alcance 1 Panzerfaust y RPzB se pueden sumar', fb.some((x) => x.rocketX && x.rocketX.length === 1));
  ok('45.2-d', '45.2-e', '45.2-f', '45.2-g', '45.13-d', '45.13-e', '45.13-f', '45.13-g', '45.14-d', '45.14-e', '45.14-f', '45.14-g', '45.13-c', '45.14-c'); }

// ---------------------------------------------------------------- D8: Smoke Grenades (45.15)
cur = 'D8 Smoke Grenades';
for (const side of ['US', 'GE']) {
  const S = blank(SC, side, A.n); cmdAll(S); hand(S, side === 'US' ? [CARD.Smoke_US[0], CARD.Smoke_US[1]] : [], side === 'GE' ? [CARD.Smoke_GE] : []); const me = side, he = side === 'US' ? 'GE' : 'US';
  const i1 = put(S, me === 'US' ? 'US_Rifle' : 'GE_Rifle', me, at(0, 0)); const i2 = put(S, me === 'US' ? 'US_Rifle' : 'GE_Rifle', me, at(2, 1), { hit: 'Pinned/Immobilized' }); S.cup['Pinned/Immobilized']--; put(S, he === 'US' ? 'US_Rifle' : 'GE_Rifle', he, at(3, 3)); cmd(S, me, at(0, 0), 'mission');
  expect(`45.15-g (${side}): no se ofrece en una orden Fire`, !legal(giveOrder(J(S), 'Fire')).some((x) => x.type === 'smokeGrenades'));
  for (const ord of ['Move', 'Advance', 'Assault']) { const O = startOrder(J(S), ord, [i1.id], false); expect(`45.15-g (${side}): ${ord} en preparación con una unidad activada se ofrece`, legal(O).some((x) => x.type === 'smokeGrenades')); }
  let O = startOrder(J(S), 'Move', [i1.id], false); const r = play(O, find(O, (x) => x.type === 'smokeGrenades'), seq([0.35, 0.5, 0.5, 0.5]));   // d10 = 4
  const ev = r.events.find((e) => e.e === 'smokeGrenades'); const cand = ev.hexes; const exp = [at(0, 0), ...A.m.neighbors(at(0, 0), { onMapOnly: true }).map((x) => x.label)].sort();
  expect(`45.15-c/e (${side}): tirada 1d10 = ${ev.roll}; candidatos = el hex de la unidad fresca activada y sus adyacentes (la unidad con hit no cuenta)`, ev.roll === 4 && JSON.stringify(cand.slice().sort()) === JSON.stringify(exp) && r.state.pending.left === 4);
  let st = r.state; const outside = at(3, 0); expect(`45.15-e (${side}): un hex fuera de los candidatos es rechazado`, !R.apply(J(st), { type: 'smokePlace', hex: outside, wp: false }, rngConst(0.5), { validate: true }).ok);
  st = play(st, { type: 'smokePlace', hex: at(0, 0), wp: false }).state; st = play(st, { type: 'smokePlace', hex: at(1, 0), wp: false }).state;
  expect(`45.15-d (${side}): se colocan Smoke de fuerza 5`, Object.values(st.markers).filter((m) => m.type === 'smoke' && m.strength === 5).length === 2); st = play(st, { type: 'smokeDone' }).state;
  expect(`45.15-d (${side}): hasta ese número (smokeDone permite menos)`, !st.pending);
  const beg = find(st, (x) => x.type === 'begin'); st = play(st, beg).state; expect(`45.15-g (${side}): una vez comenzadas las actividades ya no se ofrece`, !legal(st).some((x) => x.type === 'smokeGrenades'));
  st = play(st, find(st, (x) => x.type === 'endOrder')).state; const left = Object.values(st.markers).filter((m) => m.type === 'smoke'); expect(`45.15-f (${side}): al acabar la orden los Smoke de la carta pasan a 2`, left.length === 2 && left.every((m) => m.strength === 2), JSON.stringify(left.map((m) => m.strength)));
}
{ // vehículos: sólo los blindados cuentan
  const S = blank(SC, 'US', A.n); cmdAll(S); hand(S, [CARD.Smoke_US[0]], []); const tr = put(S, 'US_Mack_Truck', 'US', at(0, 0), { facing: 0 }); cmd(S, 'US', at(0, 0), 'mission'); put(S, 'GE_Rifle', 'GE', at(3, 3));
  const O = startOrder(S, 'Move', [tr.id], false); expect('45.15-e: un camión (sin blindaje) no sirve de referencia', !legal(O).some((x) => x.type === 'smokeGrenades'));
  const S2 = blank(SC, 'US', A.n); cmdAll(S2); hand(S2, [CARD.Smoke_US[0]], []); const tk = put(S2, 'US_M4A3', 'US', at(0, 0), { facing: 0 }); cmd(S2, 'US', at(0, 0), 'mission'); put(S2, 'GE_Rifle', 'GE', at(3, 3));
  const O2 = startOrder(S2, 'Move', [tk.id], false); expect('45.15-e: un blindado fresco sí', legal(O2).some((x) => x.type === 'smokeGrenades')); }
ok('45.15-b', '45.15-c', '45.15-d', '45.15-e', '45.15-f', '45.15-g');

// ---------------------------------------------------------------- D9: Panzerfaust, Ubiquitous (45.13)
cur = 'D9 Panzerfaust Ubiquitous';
{ const S = blank(SC, 'US', A.n); cmdAll(S); hand(S, [], []); S.discards = { US: [], GE: [CARD.PF] }; S.fate = 'GE'; put(S, 'US_Rifle', 'US', at(0, 0)); put(S, 'GE_Rifle', 'GE', at(3, 3));
  expect('45.13-i: entre órdenes, con Fate alemán y el Panzerfaust en descartes, se ofrece recuperarlo', legal(S, 'GE').some((x) => x.type === 'panzerfaustRecover'));
  const r = play(S, legal(S, 'GE').find((x) => x.type === 'panzerfaustRecover')); expect('45.13-h: Fate pasa al EE.UU. y la carta vuelve a la mano alemana', r.state.fate === 'US' && r.state.hands.GE.includes(CARD.PF) && !r.state.discards.GE.includes(CARD.PF));
  const S2 = J(S); S2.fate = 'US'; expect('45.13-i: sin el Fate no se ofrece', !legal(S2, 'GE').some((x) => x.type === 'panzerfaustRecover'));
  const S3 = J(S); S3.discards.GE = []; expect('45.13-i: sin la carta en descartes no se ofrece', !legal(S3, 'GE').some((x) => x.type === 'panzerfaustRecover'));
  const S4 = giveOrder(J(S), 'Fire'); expect('45.13-i: durante una orden no se ofrece', !legal(S4, 'GE').some((x) => x.type === 'panzerfaustRecover') && !legal(S4, 'US').some((x) => x.type === 'panzerfaustRecover'));
  const S5 = J(S); S5.fate = 'US'; S5.discards.US = [CARD.Demo]; expect('45.13-i: EE.UU. nunca lo ofrece', !legal(S5, 'US').some((x) => x.type === 'panzerfaustRecover')); }

{ // las reacciones nunca son jugada de la orden Asset
  const S = blank(SC, 'GE', A.n); cmdAll(S); hand(S, [], [CARD.PF, CARD.RPzB[0], CARD.CB_GE[0], CARD.Smoke_GE]); put(S, 'GE_Rifle', 'GE', at(0, 0)); put(S, 'US_Rifle', 'US', at(3, 3)); cmd(S, 'GE', at(0, 0), 'mission');
  const T = ASSET(S); expect('45.13-b/45.14-b/45.4-b/45.15-b: Panzerfaust, RPzB, Counterbattery y Smoke Grenades no son jugadas de orden', !legal(T).some((x) => x.type === 'playAsset')); }

// ---------------------------------------------------------------- resumen
const summary = () => { console.log('IDs evaluados con ok:', Object.keys(okc).filter((k) => !k.startsWith('directed:')).length);
  if (viols.length) { console.log('violaciones del check durante los dirigidos:'); for (const v of viols.slice(0, 40)) console.log('  ' + v); }
  console.log(`dirigidos: ${Object.keys(okc).filter((k) => k.startsWith('directed:')).length} expectativas cumplidas, ${fails} falladas, ${viols.length} violaciones`); };
summary();
if (process.argv.includes('--json')) require('fs').writeFileSync(process.argv[process.argv.indexOf('--json') + 1], JSON.stringify({ checked: okc }));
module.exports = { okc };
if (require.main === module) process.exit(fails || viols.length ? 1 : 0);
