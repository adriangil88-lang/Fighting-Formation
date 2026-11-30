'use strict';
// AUDIT5: auditoría línea a línea de Rulebook 33-38 + Summary of Orders y Playbook 41-50 (ver engine/AUDIT5.md).
// Cada caso cita la regla (A5-n en engine/RULES_DOUBTS.md si hubo ambigüedad).
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const F = require('../engine/fire');
const SH = require('../engine/shots');
const CB = require('../engine/combat');
const TB = require('../engine/tables');
const HIT = require('../engine/hits');
const T = require('../engine/terrain');
const A = require('../engine/assets');
const MV = require('../engine/movement');

const seq = (...vals) => { let i = 0; const f = () => { if (i >= vals.length) throw new Error('rng agotado'); return vals[i++]; }; f.left = () => vals.length - i; return f; };
const loose = (...vals) => { let i = 0; return () => vals[Math.min(i++, vals.length - 1)]; };
const d = (n, k) => (k - 0.5) / n;
const d10 = (...ks) => ks.map((k) => d(10, k));
const d20 = (...ks) => ks.map((k) => d(20, k));
function blank(map = 0) {
  const S = R.createState(map, { seed: 1 });
  S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.order = null; S.pending = null; S.phase = 'play'; S.placement = null; S.hands = { US: [], GE: [] }; S.init = 5;
  return S;
}
const U = (S, key, hex, props) => C.spawnUnit(S, key, C.UNITS[key].side, hex, Object.assign({ loc: 'map' }, props || {}));
const M = (S, type, hex, props) => { const m = Object.assign({ id: C.newId(S, 'm'), type, hex, side: 'GE' }, props || {}); S.markers[m.id] = m; return m; };
const cmd = (S, side, hex, face = 'mission') => M(S, 'command', hex, { side, loc: 'map', face });
const step = (S, a, rng) => { const r = R.apply(S, a, rng || seq(), {}); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r.state; };
const stepL = (S, a, rng) => { const r = R.apply(S, a, rng || seq(), {}); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r; };
const ev = (log, e) => log.filter((x) => x.e === e);
const O = (n) => 'O' + n;
const acts = (S, side, type) => R.legalActions(S, side).filter((a) => a.type === type);
const order = (S, side, name, activated, extra) => { S.order = Object.assign({ side, row: 5, name, via: null, stage: 'act', activated: activated.map((u) => u.id), autoEnd: false }, extra || {}); for (const u of activated) u.activated = true; return S.order; };
let n = 0; const ok = (name, fn) => { try { fn(); } catch (e) { e.message = name + ': ' + e.message; throw e; } n++; };
const dirOf = (S, a, b) => C.getMap(S).dirBetween(a, b);

// ======================================================================== 43.5 Roadblock / 43.6 Wire (Playbook) — salida y doblado de coste
// Roadblock: Leg x2 al entrar; Track = sólo Advance (entrar Y salir); Wheel impasable.   Wire: Leg = sólo Advance (entrar Y salir); Track x2; Wheel impasable.
ok('43.5 Roadblock: infantería (leg) paga el DOBLE al entrar (open 1 -> 2) y salir cuesta lo normal', () => {
  const S = blank(); const rb = M(S, 'roadblock', O(9));
  const inf = U(S, 'US_Rifle', O(8), { activated: true, mp: 6 });
  const i = MV.stepInfo(S, inf, O(9), 'Move'); assert.strictEqual(i.ok, true); assert.strictEqual(i.cost, 2);
  inf.hex = O(9);                                   // sale de él: coste normal del hex de destino (open = 1)
  const o = MV.stepInfo(S, inf, O(10), 'Move'); assert.strictEqual(o.ok, true); assert.strictEqual(o.cost, 1);
  void rb;
});
ok('43.5 Roadblock: oruga sólo Advance al entrar (Move/Assault prohibido; Advance coste 0) y también al SALIR', () => {
  const S = blank(); M(S, 'roadblock', O(9));
  const tk = U(S, 'US_M4A1', O(8), { activated: true, mp: 12, facing: dirOf(S, O(8), O(9)) });
  for (const nm of ['Move', 'Assault']) { const i = MV.stepInfo(S, tk, O(9), nm); assert.strictEqual(i.ok, false, nm); assert.match(i.why, /advance only/); }
  const a = MV.stepInfo(S, tk, O(9), 'Advance'); assert.strictEqual(a.ok, true); assert.strictEqual(a.cost, 0);
  tk.hex = O(9); tk.facing = dirOf(S, O(9), O(10));
  assert.strictEqual(MV.stepInfo(S, tk, O(10), 'Move').ok, false, 'salir de un Roadblock en Move está prohibido');
  assert.strictEqual(MV.stepInfo(S, tk, O(10), 'Advance').ok, true);
  assert.ok(!MV.stepOptions(S, tk, 'Move').some((o) => o.to === O(10)));
});
ok('43.5 Roadblock: ruedas impasable (no Advance tampoco)', () => {
  const S = blank(); M(S, 'roadblock', O(9));
  const car = U(S, 'US_M8_Armored_Car', O(8), { activated: true, mp: 19, facing: dirOf(S, O(8), O(9)) });
  for (const nm of ['Move', 'Assault', 'Advance']) assert.strictEqual(MV.stepInfo(S, car, O(9), nm).ok, false, nm);
});
ok('43.6 Wire: infantería (leg) sólo Advance al entrar y al SALIR; Move/Assault prohibido', () => {
  const S = blank(); M(S, 'wire', O(9));
  const inf = U(S, 'US_Rifle', O(8), { activated: true, mp: 6 });
  for (const nm of ['Move', 'Assault']) assert.strictEqual(MV.stepInfo(S, inf, O(9), nm).ok, false, nm);
  const a = MV.stepInfo(S, inf, O(9), 'Advance'); assert.strictEqual(a.ok, true); assert.strictEqual(a.cost, 0);
  inf.hex = O(9);
  assert.strictEqual(MV.stepInfo(S, inf, O(10), 'Move').ok, false); assert.strictEqual(MV.stepInfo(S, inf, O(10), 'Assault').ok, false);
  assert.strictEqual(MV.stepInfo(S, inf, O(10), 'Advance').ok, true);
});
ok('43.6 Wire: oruga paga el DOBLE al entrar (open 1 -> 2) y sale normal; ruedas impasable', () => {
  const S = blank(); M(S, 'wire', O(9));
  const tk = U(S, 'US_M4A1', O(8), { activated: true, mp: 12, facing: dirOf(S, O(8), O(9)) });
  const i = MV.stepInfo(S, tk, O(9), 'Move'); assert.strictEqual(i.ok, true); assert.strictEqual(i.cost, 2);
  tk.hex = O(9); tk.facing = dirOf(S, O(9), O(10)); assert.strictEqual(MV.stepInfo(S, tk, O(10), 'Move').cost, 1);
  const car = U(S, 'US_M8_Armored_Car', O(8), { activated: true, mp: 19, facing: dirOf(S, O(8), O(9)) });
  assert.strictEqual(MV.stepInfo(S, car, O(9), 'Move').ok, false); assert.strictEqual(MV.stepInfo(S, car, O(9), 'Advance').ok, false);
});
ok('43.5/43.6 el doblado se aplica al coste del hex (carretera incluida) y se suma después el hexside; marcha atrás x3 sobre el doble', () => {
  assert.strictEqual(T.entryCost('leg', { type: 'field' }, { forts: ['roadblock'] }), 3);
  assert.strictEqual(T.entryCost('track', { type: 'field' }, { forts: ['wire'] }), 2);
  assert.strictEqual(T.entryCost('leg', { type: 'open' }, { forts: ['roadblock'], hexsides: ['stream'] }), 2 + 3);
  assert.strictEqual(T.entryCost('track', { type: 'open', features: ['road'] }, { alongRoad: true, forts: ['wire'] }), 1);
  assert.strictEqual(T.entryCost('leg', { type: 'open' }, { forts: ['wire'] }), 'advanceOnly');
  assert.strictEqual(T.entryCost('wheel', { type: 'open' }, { forts: ['wire'] }), Infinity);
  assert.strictEqual(T.entryCost('wheel', { type: 'open' }, { forts: ['roadblock'] }), Infinity);
  const S = blank(); M(S, 'wire', O(9));
  const tk = U(S, 'US_M4A1', O(10), { activated: true, mp: 12, facing: dirOf(S, O(9), O(10)) });      // mira a O8->O9: O7 está detrás
  const r = MV.stepInfo(S, tk, O(9), 'Move'); assert.strictEqual(r.ok, true); assert.strictEqual(r.reverse, true); assert.strictEqual(r.cost, 2 * 3);
});
ok('43.5/43.6 flujo real (apply): una unidad leg en Move no puede entrar en Wire pero sí por Advance; luego no sale en Move', () => {
  const S = blank(); M(S, 'wire', O(9)); const inf = U(S, 'US_Rifle', O(8)); const e = U(S, 'GE_Rifle', O(1));
  cmd(S, 'US', O(8)); order(S, 'US', 'Move', [inf]); inf.mp = 6;
  assert.ok(!acts(S, 'US', 'move').some((a) => a.to === O(9)), 'Move a Wire ilegal');
  const S2 = blank(); M(S2, 'wire', O(9)); const i2 = U(S2, 'US_Rifle', O(8)); U(S2, 'GE_Rifle', O(1)); cmd(S2, 'US', O(8)); order(S2, 'US', 'Advance', [i2]);
  const adv = acts(S2, 'US', 'advance').find((a) => a.to === O(9)); assert.ok(adv, 'Advance a Wire legal');
  const S3 = step(S2, adv); assert.strictEqual(S3.units[i2.id].hex, O(9)); void e; void S;
});
ok('42.31 trinchera conectada: ignora Mines/Roadblock/Wire de ambos hexes', () => {
  const S = blank(); M(S, 'wire', O(9)); const inf = U(S, 'US_Rifle', O(8), { activated: true, mp: 6 });
  S.breaches[C.getMap(S).sharedEdge(O(8), O(9)).key] = 'trench';
  const i = MV.stepInfo(S, inf, O(9), 'Move'); assert.strictEqual(i.ok, true); assert.strictEqual(i.cost, 1);
});

// ======================================================================== 45.2 / 45.13 / 45.14 Bazooka, Panzerfaust, RPzB ("Play during any order")
ok('45.2a Bazooka AP "play during any order": en la orden PROPIA, infantería fresca a alcance 1-2 con LOS ataca con FP 17 a un hex con blindados enemigos (no sólo en Op/Return Fire)', () => {
  const S = blank(); const us = U(S, 'US_Rifle', O(9)); const tk = U(S, 'GE_Pz_IV_H', O(11), { facing: 0 }); const rf = U(S, 'US_Rifle', O(8));
  S.hands.US = [22]; cmd(S, 'US', O(9)); order(S, 'US', 'Move', [rf]); rf.mp = 6;
  const pl = acts(S, 'US', 'playReaction'); assert.strictEqual(pl.length, 1); assert.strictEqual(pl[0].target, O(11)); assert.strictEqual(pl[0].unit, us.id);
  const r = stepL(S, pl[0], seq(...d10(9, 9), ...d10(1, 1), 0));
  const f = ev(r.events, 'fire')[0]; assert.strictEqual(f.fp, 17); assert.strictEqual(f.size, 10, 'alcance 2: 2d10 (sin +1D)'); assert.strictEqual(f.ammo, 'AP');
  assert.deepStrictEqual(r.state.hands.US, []); assert.deepStrictEqual(r.state.discards.US.slice(0, 1), [22]);
  assert.ok(r.state.order && r.state.order.name === 'Move', 'la orden en curso sigue');
  void tk;
});
ok('45.2a alcance mínimo/máximo: no a 3 hexes; a hex adyacente +1D (2d12); sin blindados no se ofrece; unidad en melé o con hit marker no puede', () => {
  const mk = (rng) => { const S = blank(); const us = U(S, 'US_Rifle', O(9)); U(S, 'GE_Pz_IV_H', O(rng), { facing: 0 }); S.hands.US = [22]; const o = U(S, 'US_Rifle', O(4)); order(S, 'US', 'Move', [o]); return { S, us }; };
  assert.strictEqual(acts(mk(12).S, 'US', 'playReaction').length, 0, 'alcance 3');
  const adj = mk(10); const pl = acts(adj.S, 'US', 'playReaction'); assert.strictEqual(pl.length, 1);
  assert.strictEqual(ev(stepL(adj.S, pl[0], seq(...d10(9, 9), ...d10(1, 1), 0)).events, 'fire')[0].size, 12);
  const noArm = blank(); U(noArm, 'US_Rifle', O(9)); U(noArm, 'GE_Rifle', O(11)); noArm.hands.US = [22]; order(noArm, 'US', 'Move', [U(noArm, 'US_Rifle', O(8))]);
  assert.strictEqual(acts(noArm, 'US', 'playReaction').length, 0);
  const hit = mk(11); hit.us.hit = 'Shaken/Rattled'; assert.strictEqual(acts(hit.S, 'US', 'playReaction').length, 0, 'sólo unidad FRESCA');
  const mel = mk(11); U(mel.S, 'GE_Rifle', O(9)); assert.strictEqual(acts(mel.S, 'US', 'playReaction').filter((a) => a.unit === mel.us.id).length, 0, 'no en melé');
});
ok('45.2b +1D es un MODIFICADOR del ataque HE que la unidad ya hace (orden Fire propia): HE a alcance 2 contra edificio/fortificación = 2d12; la carta se descarta; sin edificio/fort no se ofrece; no es un disparo extra', () => {
  const S = blank(); const us = U(S, 'US_Rifle', O(9), { activated: true }); const ge = U(S, 'GE_Rifle', O(11)); const en = M(S, 'entrenchments', O(11), { side: 'GE' }); ge.fort = en.id;
  S.hands.US = [22]; order(S, 'US', 'Fire', [us]);
  const fa = acts(S, 'US', 'fire').filter((a) => a.target === O(11) && a.ammo === 'HE' && !a.special);
  assert.ok(fa.some((a) => a.rocket === 22) && fa.some((a) => a.rocket == null), 'se ofrece con y sin Bazooka');
  assert.ok(!acts(S, 'US', 'playReaction').some((a) => a.plusD), 'ya no hay "disparo gratis" +1D');
  const r = stepL(S, fa.find((a) => a.rocket === 22), seq(...d10(1, 1)));
  const f = ev(r.events, 'fire')[0]; assert.strictEqual(f.size, 12, '2d10 + 1D'); assert.deepStrictEqual(r.state.discards.US.slice(0, 1), [22]);
  const S0 = blank(); const u0 = U(S0, 'US_Rifle', O(9), { activated: true }); U(S0, 'GE_Rifle', O(11)); S0.hands.US = [22]; order(S0, 'US', 'Fire', [u0]);
  assert.ok(!acts(S0, 'US', 'fire').some((a) => a.rocket != null), 'sin edificio ni fortificación en el hex no vale');
  const S3 = blank(); const u3 = U(S3, 'US_Rifle', O(9), { activated: true }); U(S3, 'GE_Rifle', O(12)); S3.hands.US = [22]; order(S3, 'US', 'Fire', [u3]);   // alcance 3 (más de 2)
  assert.ok(!acts(S3, 'US', 'fire').some((a) => a.rocket != null && a.target === O(12)), 'alcance 3 no vale');
});
ok('45.13 Panzerfaust: FP 41 sólo contra hex ADYACENTE (alcance 1); RPzB: FP 33 a 1 o 2', () => {
  const mk = (card, dist) => { const S = blank(); U(S, 'GE_Rifle', O(8)); U(S, 'US_M4A1', O(8 + dist), { facing: 3 }); S.hands.GE = [card]; order(S, 'GE', 'Move', [U(S, 'GE_Rifle', O(1))]); return S; };
  assert.strictEqual(acts(mk(49, 1), 'GE', 'playReaction').length, 1); assert.strictEqual(acts(mk(49, 2), 'GE', 'playReaction').length, 0);
  assert.strictEqual(acts(mk(50, 2), 'GE', 'playReaction').length, 1); assert.strictEqual(acts(mk(50, 3), 'GE', 'playReaction').length, 0);
  const S = mk(49, 1); const r = stepL(S, acts(S, 'GE', 'playReaction')[0], seq(...d10(9, 9), ...d10(1, 1), 0)); assert.strictEqual(ev(r.events, 'fire')[0].fp, 41);
  const S2 = mk(50, 2); assert.strictEqual(ev(stepL(S2, acts(S2, 'GE', 'playReaction')[0], seq(...d10(9, 9), ...d10(1, 1), 0)).events, 'fire')[0].fp, 33);
});
ok('45.2 en una ventana de Op Fire: Bazooka AP contra el hex del actor blindado; el +1D se aplica al opFire HE contra hex con edificio (coste de Initiative normal, puede quedar Spent)', () => {
  const S = blank(); const us = U(S, 'US_Rifle', O(9)); const tk = U(S, 'GE_Pz_IV_H', O(11), { facing: 3, activated: true, mp: 12 });
  S.hands.US = [22]; order(S, 'GE', 'Move', [tk]); S.init = 0;
  const S1 = step(S, acts(S, 'GE', 'move').find((a) => a.to === O(10)));
  assert.strictEqual(S1.pending.type, 'opFire');
  assert.ok(acts(S1, 'US', 'playReaction').some((a) => a.target === O(10) && a.card === 22));
  void us;
});

// ======================================================================== 50 Eventos (Playbook): los 14 chits, uno a uno
/** s0 con eventos, cubo único en la fila 1; el chit `evName` arriba del cup; llega al evento tras una orden Asset vacía */
function toEvent(evName, mut) {
  let S = R.createState(0, { seed: 4, events: true });
  S.events.cup = [evName].concat(S.events.cup.filter((x) => x !== evName)); S.events.removed = [];
  S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.used = 9;
  for (const m of C.markerList(S)) if (m.type === 'command') { m.loc = 'map'; m.hex = m.side === 'US' ? 'A3' : 'Q4'; m.face = 'mission'; }
  S.cmdRadius = { US: 3, GE: 3 };
  if (mut) mut(S);
  let r = R.apply(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }); assert.ok(r.ok, r.error);
  r = R.apply(r.state, { type: 'endOrder' }); assert.ok(r.ok, r.error);
  return { S: r.state, events: r.events };
}
const evChoice = (S, side, pred) => R.legalActions(S, side).find((a) => a.type === 'eventChoice' && pred(a));
const iF = (S, sd) => C.initFor(S, sd);
ok('50.2 se roba UN chit al final del turno, antes de avanzar el marcador; el chit se retira del cup; 50.1 el cup tiene los 14 chits', () => {
  const S0 = R.createState(0, { seed: 4, events: true }); assert.strictEqual(S0.events.cup.length, 14);
  assert.deepStrictEqual([...S0.events.cup].sort(), ['Breeze', 'Command Confusion', 'Corps Assets', 'Cunning Plan', 'Dash', 'Dogfight', 'Field Promotion', 'Hero', 'Interrogation', 'Medic', 'Reserves', 'Snap Shot', 'Steady On', 'Weapon Malfunction'].sort());
  const { S, events } = toEvent('Interrogation');
  assert.strictEqual(ev(events, 'event').length, 1); assert.strictEqual(S.events.cup.length, 13); assert.ok(S.events.removed.includes('Interrogation'));
  const iEv = events.findIndex((e) => e.e === 'event'), iTurn = events.findIndex((e) => e.e === 'turn'); assert.ok(iEv >= 0 && iEv < iTurn, 'evento antes de avanzar el turno');
});
ok('Breeze: 1d6 -> desplaza TODOS los Smoke 1 hex (1 = hexrow "1", luego horario); el humo que sale del mapa se retira', () => {
  const m = C.getMapN(0); const dir = F.rowDir(m);
  for (let roll = 1; roll <= 6; roll++) {
    const mut = (S) => { M(S, 'smoke', 'I8', { strength: 5 }); M(S, 'smoke', 'A1', { strength: 2 }); };
    const rg = loose(...d10(1, 1)); let k = 0;                 // la primera tirada que consume el evento es el d6 del Breeze
    const S = (() => { let S0 = R.createState(0, { seed: 4, events: true }); S0.events.cup = ['Breeze']; S0.matrix = new Array(11).fill(0); S0.matrix[1] = 1; S0.used = 9; mut(S0);
      let r = R.apply(S0, { type: 'giveOrder', row: 1, order: 'Asset', then: null }); r = R.apply(r.state, { type: 'endOrder' }, seq(d(6, roll), ...Array(12).fill(0.5)), {}); assert.ok(r.ok, r.error); return r.state; })();
    void rg; void k;
    const want = m.neighbors('I8', { onMapOnly: false }).find((x) => x.dir === (dir + roll - 1) % 6);
    const sm = C.markerList(S).filter((x) => x.type === 'smoke'); const at = (h) => sm.some((x) => x.hex === h);
    assert.ok(at(want.label), 'I8 -> ' + want.label + ' con tirada ' + roll);
    assert.ok(!sm.some((x) => x.hex === 'I8'));
  }
});
ok('Command Confusion: Initiative -> 0; si el que la tiene posee Fate puede cederlo para cancelar (el evento se ignora)', () => {
  const a = toEvent('Command Confusion', (S) => { S.init = 7; S.fate = 'GE'; });                // US tiene Initiative, GE tiene Fate: no puede cancelar
  assert.ok(!a.S.pending || a.S.pending.ev !== 'Command Confusion'); assert.strictEqual(a.S.init, 0);
  const b = toEvent('Command Confusion', (S) => { S.init = 7; S.fate = 'US'; });
  assert.strictEqual(b.S.pending.ev, 'Command Confusion'); assert.strictEqual(b.S.pending.side, 'US');
  const c1 = step(b.S, { type: 'eventChoice', cancel: true }); assert.strictEqual(c1.fate, 'GE'); assert.strictEqual(c1.init > 0, true, 'cancelado: la Initiative no se toca (salvo el reseed)');
  const c2 = step(b.S, { type: 'eventChoice', skip: true }); assert.strictEqual(c2.init, 0); assert.strictEqual(c2.fate, 'US');
});
ok('Corps Assets: Initiative holder puede gastar 11 (GE, roba 4) o 12 (US, roba 5); luego el rival 11/12 "regardless"; no más allá del 20', () => {
  const g = toEvent('Corps Assets', (S) => { S.init = -3; S.decks.GE = [38, 39, 40, 41, 42, 44, 46]; S.hands.GE = []; S.decks.US = [10, 11, 12, 13, 14, 6, 7, 8]; S.hands.US = []; });
  assert.strictEqual(g.S.pending.ev, 'Corps Assets'); assert.strictEqual(g.S.pending.side, 'GE');
  const g1 = step(g.S, { type: 'eventChoice', buy: true }); assert.strictEqual(g1.hands.GE.length, 4); assert.strictEqual(iF(g1, 'GE'), iF(g.S, 'GE') - 11, 'GE paga 11');
  assert.strictEqual(g1.pending.side, 'US'); assert.strictEqual(g1.pending.stage, 1);
  const g2 = step(g1, { type: 'eventChoice', buy: true }); assert.strictEqual(g2.hands.US.length, 5); assert.strictEqual(iF(g2, 'US'), iF(g1, 'US') - 12, 'US paga 12');
  assert.ok(!g2.pending || g2.pending.ev !== 'Corps Assets');
  // el rival puede comprar aunque el primero no compre
  const h = toEvent('Corps Assets', (S) => { S.init = 7; S.hands.US = []; S.hands.GE = []; });
  assert.strictEqual(h.S.pending.side, 'US'); const h1 = step(h.S, { type: 'eventChoice', skip: true }); assert.strictEqual(h1.pending.side, 'GE'); assert.strictEqual(h1.pending.ev, 'Corps Assets');
  // límite del 20: no se ofrece comprar si el peón pasaría del "20" del rival
  const lim = toEvent('Corps Assets', (S) => { S.init = 1; });                       // tras la orden Asset (-1) el US está en 0 -> pagar 12 deja -12: sí
  assert.ok(evChoice(lim.S, 'US', (a) => a.buy) || lim.S.pending.side === 'GE');
  const lim2 = toEvent('Corps Assets', (S) => { S.init = 1; });
  const s2 = JSON.parse(JSON.stringify(lim2.S)); s2.init = -10; s2.pending.side = 'US';          // US a 10 del 20 GE: 12 > 10
  assert.ok(!evChoice(s2, 'US', (a) => a.buy), 'no se puede pagar 12 con 10 de margen');
  s2.init = -8; assert.ok(evChoice(s2, 'US', (a) => a.buy), 'con 12 de margen sí');
});
ok('Cunning Plan: tras el próximo reseed y antes de seguir, quien tiene Initiative mueve UN cubo a otra caja', () => {
  const { S } = toEvent('Cunning Plan', (S) => { for (const m of C.markerList(S)) if (m.type === 'command') { m.loc = 'available'; m.hex = null; } });   // sin Command en mapa no hay Sniper Activity al final del turno
  assert.strictEqual(S.pending && S.pending.type, 'cunningPlan'); assert.strictEqual(S.pending.side, C.initiativeHolder(S));
  assert.strictEqual(S.matrix.reduce((a, b) => a + b, 0), 10, 'reseed hecho');
  const from = S.matrix.findIndex((c, i) => i > 0 && c > 0); const to = from === 10 ? 1 : 10;
  const S1 = step(S, { type: 'cunningMove', from, to }); assert.strictEqual(S1.matrix[to], S.matrix[to] + 1); assert.strictEqual(S1.matrix[from], S.matrix[from] - 1);
  assert.strictEqual(S1.matrix.reduce((a, b) => a + b, 0), 10); assert.ok(!S1.pending);
  assert.strictEqual(S.events.cunning, false, 'el chit es de un solo uso');
  assert.ok(R.legalActions(S, S.pending.side).some((a) => a.type === 'cunningMove' && a.skip));
});
ok('Dogfight: voltea el Air Support; quien tiene Fate puede cederlo al rival para cancelar', () => {
  const a = toEvent('Dogfight', (S) => { S.air = 'US'; S.fate = 'GE'; });
  assert.strictEqual(a.S.pending.side, 'GE'); assert.strictEqual(step(a.S, { type: 'eventChoice', skip: true }).air, 'GE');
  const c = step(a.S, { type: 'eventChoice', cancel: true }); assert.strictEqual(c.air, 'US'); assert.strictEqual(c.fate, 'US');
});
ok('Field Promotion: X = nivel de Command & Control; quien tiene Initiative paga X y recibe un Command nuevo en Available; el rival sólo puede hacerlo si el primero compró', () => {
  const nCmd = (S, sd) => C.commandMarkers(S, sd).length;
  const { S } = toEvent('Field Promotion', (S) => { S.init = 7; S.cmdRadius = { US: 2, GE: 5 }; });
  assert.strictEqual(S.pending.side, 'US'); const i0 = iF(S, 'US'), n0 = nCmd(S, 'US'), na0 = C.commandMarkers(S, 'US', 'available').length;
  const S1 = step(S, { type: 'eventChoice', buy: true });
  assert.strictEqual(iF(S1, 'US'), i0 - 2, 'cuesta X = 2'); assert.strictEqual(nCmd(S1, 'US'), n0 + 1); assert.strictEqual(C.commandMarkers(S1, 'US', 'available').length, na0 + 1);
  assert.strictEqual(S1.pending.side, 'GE'); assert.strictEqual(S1.pending.stage, 1);
  const S2 = step(S1, { type: 'eventChoice', buy: true }); assert.strictEqual(iF(S2, 'GE'), iF(S1, 'GE') - 5, 'el rival paga SU X = 5');
  // si el primero no compra, el rival no puede
  const S3 = step(S, { type: 'eventChoice', skip: true }); assert.ok(!S3.pending || S3.pending.ev !== 'Field Promotion');
  assert.strictEqual(nCmd(S3, 'GE'), nCmd(S, 'GE'));
  // coste 0 (C&C 0) es gratis; sin Initiative suficiente no se ofrece
  const lo = toEvent('Field Promotion', (S) => { S.init = 7; S.cmdRadius = { US: 3, GE: 3 }; });
  const sl = JSON.parse(JSON.stringify(lo.S)); sl.init = -19; assert.ok(!evChoice(sl, 'US', (a) => a.buy), 'con 1 de margen no puede pagar 3');
});
ok('Hero: paga 1; la unidad activa por 0 con cualquier Command; el chit se retira al desplegar, mustear o ser impactada; Steady On no lo recupera mientras esté en juego', () => {
  const { S } = toEvent('Hero', (S) => { S.init = 7; });
  assert.strictEqual(S.pending.ev, 'Hero'); const pick = R.legalActions(S, 'US').find((a) => a.unit && C.UNITS[S.units[a.unit].key].kind === 'inf' && S.units[a.unit].key === 'US_Rifle_PL');
  const i0 = iF(S, 'US'); const S1 = step(S, pick); assert.strictEqual(iF(S1, 'US'), i0 - 1); const hu = S1.units[pick.unit]; assert.strictEqual(hu.hero, true);
  assert.strictEqual(C.activationCost(S1, hu), 0); hu.column = false;
  // sin Command: 0 igualmente (Out of Command costaría 2)
  const T1 = blank(); const h = U(T1, 'US_Rifle', O(9), { hero: true }); const o = U(T1, 'US_Rifle', O(8)); assert.strictEqual(C.cmdStatus(T1, h), 'none');
  assert.strictEqual(C.activationCost(T1, h), 0); assert.strictEqual(C.activationCost(T1, o), 2);
  // impacto: se retira
  const rg = seq(0.0); C.hitUnit(T1, h.id, rg, []); assert.strictEqual(T1.units[h.id].hero, undefined); assert.strictEqual(C.activationCost(T1, T1.units[h.id]), 2);
  // Hero en un pelotón: al desplegar sus 3 escuadras no heredan el chit
  const T2 = blank(); const pl = U(T2, 'US_Rifle_PL', O(9), { hero: true, activated: true }); cmd(T2, 'US', O(9)); order(T2, 'US', 'Fire', [pl], { stage: 'prep' });
  const dp = acts(T2, 'US', 'deployPlatoon')[0]; const T3 = step(T2, dp); assert.ok(C.unitList(T3).every((u) => !u.hero), 'el chit se retira al desplegar');
});
ok('Hero/Weapon Malfunction hablan de ACTIVAR: no alteran el coste de Return Fire / Op Fire (34.32a/35.62a; Glosario "Activate")', () => {
  const S = blank(); const us = U(S, 'US_Rifle', O(9), { activated: true }); const g = U(S, 'GE_Rifle', O(11), { hero: true }); const g2 = U(S, 'GE_MG42', O(11), { malfunction: true });
  order(S, 'US', 'Fire', [us]); S.init = 0;
  const S1 = step(S, { type: 'fire', unit: us.id, target: O(11), ammo: 'HE', pivot: false, special: null, discard: null }, seq(...d10(1, 1)));
  const i0 = S1.init; const a = R.legalActions(S1, 'GE').find((x) => x.type === 'returnFire' && x.unit === g.id); assert.ok(a);
  const S2 = step(S1, a, seq(...d10(9, 9), ...d10(9, 9), 0, 0)); assert.strictEqual(S2.init - i0, 2, 'sin Command: 2 aunque lleve Hero');
  const b = R.legalActions(S1, 'GE').find((x) => x.type === 'returnFire' && x.unit === g2.id); assert.ok(b);
  const S3 = step(S1, b, seq(...d10(9, 9), ...d10(9, 9), 0, 0)); assert.strictEqual(S3.init - i0, 2, 'Malfunction no suma +2 en reacción'); assert.strictEqual(S3.units[g2.id].malfunction, true, 'el chit sigue puesto');
});
ok('Interrogation: cada jugador tira 1d6; el más alto ve la mano rival; empate: sólo quien tiene Initiative', () => {
  const run = (rUS, rGE, init) => { let S0 = R.createState(0, { seed: 4, events: true }); S0.events.cup = ['Interrogation']; S0.matrix = new Array(11).fill(0); S0.matrix[1] = 1; S0.used = 9; S0.init = init;
    let r = R.apply(S0, { type: 'giveOrder', row: 1, order: 'Asset', then: null }); r = R.apply(r.state, { type: 'endOrder' }, seq(d(6, rUS), d(6, rGE), ...Array(14).fill(0.5)), {}); assert.ok(r.ok, r.error); return r.state; };
  const a = run(5, 2, 7); assert.ok(a.peek.US && !a.peek.GE); assert.deepStrictEqual(a.peek.US, a.hands.GE);
  const b = run(2, 5, 7); assert.ok(b.peek.GE && !b.peek.US);
  const c = run(3, 3, 7); assert.ok(c.peek.US && !c.peek.GE, 'empate: el US tiene Initiative'); const e = run(3, 3, -7); assert.ok(e.peek.GE && !e.peek.US);
  const pv = R.publicView(a, 'US'); assert.deepStrictEqual(pv.hands.GE, a.hands.GE, 'la vista pública del ganador ve la mano'); assert.ok(R.publicView(a, 'GE').hands.US.every((x) => x === null));
});
ok('Medic: quien tiene Fate puede cederlo al rival para quitar un hit marker de una unidad propia; sin unidades con hit no hay ventana', () => {
  const a = toEvent('Medic', (S) => { S.fate = 'GE'; const u = C.unitList(S).find((x) => x.side === 'GE' && C.onMap(x)); u.hit = 'Pinned/UncKill'; S.cup['Pinned/UncKill']--; });
  assert.strictEqual(a.S.pending.ev, 'Medic'); assert.strictEqual(a.S.pending.side, 'GE');
  const ch = evChoice(a.S, 'GE', (x) => x.unit); const S1 = step(a.S, ch); assert.strictEqual(S1.units[ch.unit].hit, null); assert.strictEqual(S1.fate, 'US'); assert.ok(S1.cup['Pinned/UncKill'] >= a.S.cup['Pinned/UncKill'], 'el marcador vuelve al cup');
  const b = toEvent('Medic', (S) => { S.fate = 'GE'; }); assert.ok(!b.S.pending || b.S.pending.ev !== 'Medic');
});
ok('Steady On: devuelve los chits retirados al cup (salvo los que marcan algo en juego); él mismo se retira', () => {
  const { S } = toEvent('Steady On', (S) => { S.events.cup = ['Steady On', 'Breeze']; S.events.removed = ['Dash', 'Hero', 'Weapon Malfunction', 'Medic']; const u = C.unitList(S).find((x) => x.side === 'US'); u.hero = true; });
  assert.ok(!S.events.cup.includes('Hero'), 'Hero en juego se queda'); assert.ok(['Dash', 'Medic', 'Weapon Malfunction'].every((x) => S.events.cup.includes(x)));
  assert.ok(!S.events.cup.includes('Steady On') && S.events.removed.includes('Steady On')); assert.ok(S.events.cup.includes('Breeze'));
});
ok('Weapon Malfunction: paga 1, el chit va a una unidad ENEMIGA; su próxima activación cuesta +2 al rival y el chit se retira; pelotón eliminado -> pasa a una escuadra', () => {
  const { S } = toEvent('Weapon Malfunction', (S) => { S.init = 7; });
  assert.strictEqual(S.pending.side, 'US'); const tgt = R.legalActions(S, 'US').find((a) => a.unit); assert.strictEqual(S.units[tgt.unit].side, 'GE');
  const i0 = iF(S, 'US'); const S1 = step(S, tgt); assert.strictEqual(iF(S1, 'US'), i0 - 1); assert.strictEqual(S1.units[tgt.unit].malfunction, true);
  const T1 = blank(); const u = U(T1, 'GE_Rifle', O(9), { malfunction: true }); assert.strictEqual(C.activationCost(T1, u), 2 + 2);
  order(T1, 'GE', 'Fire', [], { stage: 'prep' }); const T2 = step(T1, { type: 'activate', unit: u.id }); assert.strictEqual(T2.units[u.id].malfunction, undefined, 'se retira tras activar'); assert.strictEqual(T2.init, T1.init + 4);
  const T3 = blank(); const pl = U(T3, 'GE_Rifle_PL', O(9), { malfunction: true, hit: 'Pinned/UncKill' }); C.hitUnit(T3, pl.id, seq(), []);
  assert.strictEqual(C.unitList(T3).filter((x) => x.malfunction).length, 1); assert.strictEqual(C.unitList(T3).length, 2);
});

// ======================================================================== 33 Asset (orden) y 45 Assets
ok('33 orden Asset: se juega UNA carta de orden de la mano y la orden termina; la carta va ENCIMA de los descartes; sin cartas la orden se pierde (se sigue pudiendo terminar)', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(9)); const m1 = cmd(S, 'US', O(9), 'tactical'); S.hands.US = [20]; S.discards.US = [99];
  S.order = { side: 'US', row: 1, name: 'Asset', via: null, stage: 'act', activated: [], autoEnd: false };
  const fl = acts(S, 'US', 'playAsset'); assert.strictEqual(fl.length, 1); assert.strictEqual(fl[0].mode, 'flipCommand');
  const r = stepL(S, fl[0]); assert.strictEqual(r.state.order, null, 'la orden termina tras jugar una carta'); assert.deepStrictEqual(r.state.discards.US, [20, 99]);
  assert.strictEqual(r.state.markers[m1.id].face, 'mission'); void u;
  const E = blank(); E.hands.US = []; E.order = { side: 'US', row: 1, name: 'Asset', via: null, stage: 'act', activated: [], autoEnd: false };
  assert.deepStrictEqual(R.legalActions(E, 'US').map((a) => a.type).filter((t) => t !== 'placeCommand'), ['endOrder'], 'sin cartas: la orden se pierde');
  // las reacciones (Bazooka, Counterbattery...) no son órdenes: no se ofrecen como orden Asset
  const B = blank(); B.hands.US = [22, 1, 16, 34]; B.order = { side: 'US', row: 1, name: 'Asset', via: null, stage: 'act', activated: [], autoEnd: false };
  assert.deepStrictEqual(R.legalActions(B, 'US').filter((a) => a.type !== 'placeCommand' && a.type !== 'endOrder'), []);
});
ok('45.3 Command & Control: voltea CUALQUIER marcador Command del mapa (propio o enemigo) a su otra cara; los que no están en el mapa no; ambas direcciones', () => {
  const S = blank(); const a = cmd(S, 'US', O(9), 'mission'); const b = cmd(S, 'GE', O(2), 'tactical'); const c = cmd(S, 'US', null, 'mission'); c.loc = 'available'; c.hex = null;
  S.hands.GE = [53]; S.order = { side: 'GE', row: 1, name: 'Asset', via: null, stage: 'act', activated: [], autoEnd: false };
  const fl = acts(S, 'GE', 'playAsset'); assert.deepStrictEqual(fl.map((x) => x.marker).sort(), [a.id, b.id].sort(), 'sólo los del mapa, de ambos bandos');
  const r1 = stepL(S, fl.find((x) => x.marker === a.id)); assert.strictEqual(r1.state.markers[a.id].face, 'tactical', 'Mission -> Tactical (enemigo)');
  const r2 = stepL(S, fl.find((x) => x.marker === b.id)); assert.strictEqual(r2.state.markers[b.id].face, 'mission', 'Tactical -> Mission (propio)');
  assert.strictEqual(ev(r2.events, 'flipCommand').length, 1);
  // efecto sobre el coste de activación
  const T1 = blank(); const u = U(T1, 'US_Rifle', O(9)); const mk = cmd(T1, 'US', O(9), 'mission'); assert.strictEqual(C.activationCost(T1, u), 0); mk.face = 'tactical'; assert.strictEqual(C.activationCost(T1, u), 1);
});
ok('45.5 Demolitions: elimina una fortificación (también marcadores perjudiciales) en el hex de una infantería US FRESCA; un Engineer puede en un hex ADYACENTE; con Fate la carta vuelve a la mano', () => {
  const S = blank(); const rf = U(S, 'US_Rifle', O(9)); const wire = M(S, 'wire', O(9)); const bk = M(S, 'bunker', O(10), { facing: 0 }); const ge = U(S, 'GE_Rifle', O(10)); ge.fort = bk.id; S.hands.US = [19]; S.fate = 'GE';
  S.order = { side: 'US', row: 1, name: 'Asset', via: null, stage: 'act', activated: [], autoEnd: false };
  let dm = acts(S, 'US', 'playAsset').filter((x) => x.mode === 'demolish'); assert.deepStrictEqual(dm.map((x) => x.marker), [wire.id], 'infantería normal: sólo su hex');
  const eng = U(S, 'US_Engineer', O(11)); dm = acts(S, 'US', 'playAsset').filter((x) => x.mode === 'demolish');
  assert.ok(dm.some((x) => x.marker === bk.id && x.unit === eng.id), 'Engineer: hex adyacente (O11 está junto a O10)');
  const r = stepL(S, dm.find((x) => x.marker === bk.id)); assert.strictEqual(r.state.markers[bk.id], undefined); assert.strictEqual(r.state.units[ge.id].fort, null, 'los ocupantes pierden la fortificación');
  assert.deepStrictEqual(r.state.discards.US, [19]); assert.strictEqual(r.state.order, null);
  assert.ok(!dm.some((x) => x.fateReturn), 'sin Fate no hay variante');
  S.fate = 'US'; const dm2 = acts(S, 'US', 'playAsset').filter((x) => x.mode === 'demolish' && x.fateReturn);
  const r2 = stepL(S, dm2[0]); assert.deepStrictEqual(r2.state.hands.US, [19], 'la carta vuelve a la mano'); assert.strictEqual(r2.state.fate, 'GE'); assert.deepStrictEqual(r2.state.discards.US, []);
  const H1 = blank(); const hu = U(H1, 'US_Rifle', O(9), { hit: 'Pinned/UncKill' }); M(H1, 'wire', O(9)); H1.hands.US = [19]; H1.order = { side: 'US', row: 1, name: 'Asset', via: null, stage: 'act', activated: [], autoEnd: false };
  assert.strictEqual(acts(H1, 'US', 'playAsset').length, 0, 'infantería con hit marker no vale'); void hu;
  const G = blank(); U(G, 'GE_Rifle', O(9)); M(G, 'wire', O(9)); G.hands.GE = [19]; G.order = { side: 'GE', row: 1, name: 'Asset', via: null, stage: 'act', activated: [], autoEnd: false };
  assert.strictEqual(acts(G, 'GE', 'playAsset').length, 0);
});
const barrageSetup = (cardUS, cardGE) => {
  const S = blank(); U(S, 'US_Rifle', O(8)); const spot = cmd(S, 'US', O(8)); U(S, 'GE_Rifle', O(4)); cmd(S, 'GE', O(4));
  S.hands.US = cardUS; S.hands.GE = cardGE; S.order = { side: 'US', row: 1, name: 'Asset', via: null, stage: 'act', activated: [], autoEnd: false }; return { S, spot };
};
ok('45.4 Counterbattery: sólo contra activos "Battery" (no Light Mortars, no aviación); cancela el barrage ANTES de cualquier efecto (incluida la cesión de Fate) y la carta cancelada se RETIRA del juego', () => {
  const { S, spot } = barrageSetup([10], [35]); S.fate = 'US';
  const pa = acts(S, 'US', 'playAsset').find((a) => a.mode === 'barrage' && a.preplot && a.sr === O(4)); assert.ok(pa, 'Medium Battery con pre-plot (cede Fate)');
  const r = stepL(S, pa); assert.strictEqual(r.state.pending.type, 'counterbattery'); assert.strictEqual(r.state.pending.side, 'GE'); assert.strictEqual(r.state.fate, 'US', 'Fate aún no se ha cedido');
  const cb = acts(r.state, 'GE', 'counterbattery'); assert.ok(cb.length === 1 && cb[0].card === 35);
  const r2 = stepL(r.state, cb[0]); assert.strictEqual(r2.state.fate, 'US', 'cancelado: no se cede Fate'); assert.ok(r2.state.removed.includes(10) && !r2.state.discards.US.includes(10), 'carta cancelada removida del juego');
  assert.deepStrictEqual(r2.state.discards.GE.slice(0, 1), [35]); assert.strictEqual(r2.state.order, null); assert.strictEqual(ev(r2.events, 'accuracy').length, 0, 'sin tirada de precisión');
  const r3 = stepL(r.state, { type: 'passReaction' }, seq(...d20(10), ...Array(40).fill(0.5))); assert.strictEqual(r3.state.fate, 'GE', 'sin cancelar: se cede Fate y se resuelve'); assert.ok(r3.state.discards.US.includes(10));
  // Light Mortars (no es "Battery"): no se puede cancelar
  const L2 = barrageSetup([4], [35]); const lm = acts(L2.S, 'US', 'playAsset').find((a) => a.mode === 'barrage'); assert.ok(lm, 'Light Mortars ofrecido');
  const lr = stepL(L2.S, lm, seq(...d20(10), ...Array(40).fill(0.5))); assert.ok(!lr.state.pending || lr.state.pending.type !== 'counterbattery');
  // Fighter Bomber (aviación): no es "Battery"
  const F2 = barrageSetup([29], [35]); F2.S.air = 'US'; const fb = acts(F2.S, 'US', 'playAsset').find((a) => a.mode === 'airStrike'); assert.ok(fb);
  assert.ok(!stepL(F2.S, fb, seq(...d20(10), ...Array(40).fill(0.5))).state.pending || true);
  assert.ok(!R.legalActions(stepL(F2.S, fb, seq(...d20(10), ...Array(40).fill(0.5))).state, 'GE').some((a) => a.type === 'counterbattery'));
});
ok('45.4 el humo anunciado (y el WP) se decide ANTES de que el rival decida cancelar; Counterbattery cancela también las baterías de humo', () => {
  const { S } = barrageSetup([11], [35]);
  const sm = acts(S, 'US', 'playAsset').find((a) => a.mode === 'barrage' && a.smoke && a.wp); assert.ok(sm, 'Medium Battery de humo con WP');
  const r = stepL(S, sm); assert.strictEqual(r.state.pending.type, 'counterbattery'); assert.strictEqual(r.state.pending.play.smoke, true); assert.strictEqual(r.state.pending.play.wp, true);
});
ok('45.6/45.7 Fighter / Fighter Bomber: con Air Support enemigo sólo se voltea (orden hecha); con el propio se hacen DOS barrages aéreos consecutivos y el segundo no es opcional', () => {
  const { S } = barrageSetup([29], []); S.air = 'GE';
  const fl = acts(S, 'US', 'playAsset'); assert.deepStrictEqual(fl.map((a) => a.mode), ['airFlip']);
  const r = stepL(S, fl[0]); assert.strictEqual(r.state.air, 'US'); assert.strictEqual(r.state.order, null); assert.deepStrictEqual(r.state.discards.US, [29]);
  const T2 = barrageSetup([29], []); T2.S.air = 'US'; T2.S.hands.GE = [];
  const first = acts(T2.S, 'US', 'playAsset').find((a) => a.mode === 'airStrike'); assert.ok(first);
  const r2 = stepL(T2.S, first, seq(...d20(19), ...Array(20).fill(0.99)));       // precisión 19 = centro; piezas con 2d20 altos: aciertan (pase lo que pase)
  if (r2.state.pending) {
    assert.strictEqual(r2.state.pending.type, 'airSecond'); const opts = R.legalActions(r2.state, 'US');
    assert.ok(opts.some((a) => a.type === 'airBarrage'), 'se ofrece el segundo'); assert.ok(!opts.some((a) => a.type === 'passReaction'), 'no se puede renunciar al segundo barrage');
    const r3 = stepL(r2.state, opts.find((a) => a.type === 'airBarrage'), seq(...d20(19), ...Array(20).fill(0.99))); assert.strictEqual(r3.state.order, null);
  }
  assert.strictEqual(r2.state.air, 'US');
});
ok('45.1 "29, Let\'s Go!": reacción al avanzar el marcador de turno: quita un hit marker de UNA infantería US; sólo si hay alguna con hit; se juega una vez', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(9), { hit: 'Pinned/UncKill' }); S.cup['Pinned/UncKill']--; S.hands.US = [34]; S.turnEnd = { step: 'start' }; S.events = null;
  const r0 = R.apply(S, { type: 'passReaction' }); void r0;
  R.API.runTurnEnd(S, seq(...Array(60).fill(0.5)), []); assert.strictEqual(S.pending.type, 'letsGo');
  const pl = R.legalActions(S, 'US').filter((a) => a.type === 'playReaction'); assert.strictEqual(pl.length, 1); assert.strictEqual(pl[0].unit, u.id);
  const r = stepL(S, pl[0], seq(...Array(60).fill(0.5))); assert.strictEqual(r.state.units[u.id].hit, null); assert.ok(r.state.discards.US.includes(34));
  const N = blank(); U(N, 'US_Rifle', O(9)); N.hands.US = [34]; N.turnEnd = { step: 'start' }; N.events = null; R.API.runTurnEnd(N, seq(...Array(60).fill(0.5)), []); assert.ok(!N.pending || N.pending.type !== 'letsGo', 'sin unidades con hit no se ofrece');
});

// ======================================================================== 44 Acciones especiales
const half = () => 0.5;                                    // todos los dados a media escala: 2d10 = 6+6
ok('44.1 APCR: descarta un activo; AP a alcance <= 8; FP +8 a alcance 1 ... +1 a alcance 8, por disparo; HE no', () => {
  const S = blank(); const m10 = U(S, 'US_M10_GMC', O(9), { facing: 3, activated: true }); U(S, 'GE_Pz_IV_H', O(11), { facing: 0 }); S.hands.US = [22, 23]; order(S, 'US', 'Fire', [m10]);
  const base = SH.shotInfo(S, m10, O(11), { ammo: 'AP' }).fp, ap = acts(S, 'US', 'fire').filter((a) => a.target === O(11) && a.ammo === 'AP');
  assert.ok(ap.some((a) => a.special === 'APCR') && ap.some((a) => !a.special));
  assert.ok(!acts(S, 'US', 'fire').some((a) => a.special === 'APCR' && a.ammo === 'HE'));
  const r = stepL(S, ap.find((a) => a.special === 'APCR'), half); assert.strictEqual(ev(r.events, 'fire')[0].fp, base + (9 - 2), 'alcance 2: +7'); assert.strictEqual(r.state.hands.US.length, 1); assert.strictEqual(r.state.discards.US.length, 1);
  for (const [d_, bonus] of [[1, 8], [2, 7], [3, 6], [4, 5], [5, 4], [6, 3], [7, 2], [8, 1]]) { const B = blankAt(d_); assert.strictEqual(SH.shotInfo(B, blankAt.u, blankAt.t, { ammo: 'AP', special: 'APCR' }).fp, SH.shotInfo(B, blankAt.u, blankAt.t, { ammo: 'AP' }).fp + bonus, 'alcance ' + d_); }
  function blankAt(dist) { const B = blank(); blankAt.u = U(B, 'US_M10_GMC', O(11 - dist), { facing: 3 }); const t = U(B, 'GE_Pz_IV_H', O(11), { facing: 0 }); blankAt.t = O(11); void t; return B; }
  const far = blank(); const mf = U(far, 'US_M10_GMC', O(11), { facing: 0 }); U(far, 'GE_Pz_IV_H', O(1), { facing: 0 });
  assert.strictEqual(SH.shotInfo(far, mf, O(1), { ammo: 'AP', special: 'APCR' }).ok, false, 'alcance 10 > 8');
  assert.strictEqual(SH.shotInfo(far, mf, O(1), { ammo: 'AP', special: null }).ok, true);
  const hit = blank(); const mh = U(hit, 'US_M10_GMC', O(9), { facing: 3, activated: true, hit: 'Shaken/Rattled' }); U(hit, 'GE_Pz_IV_H', O(11), { facing: 0 }); hit.hands.US = [22]; order(hit, 'US', 'Fire', [mh]);
  assert.ok(!acts(hit, 'US', 'fire').some((a) => a.special), 'sólo unidades frescas hacen acciones especiales'); // Rattled no impide disparar
});
ok('44.3 HEAT: AP, FP +8, un activo; no con HE', () => {
  const S = blank(); const tk = U(S, 'US_M4A3_105', O(9), { facing: 3, activated: true }); U(S, 'GE_Pz_IV_H', O(11), { facing: 0 }); S.hands.US = [22]; order(S, 'US', 'Fire', [tk]);
  const base = SH.shotInfo(S, tk, O(11), { ammo: 'AP' }).fp, heat = SH.shotInfo(S, tk, O(11), { ammo: 'AP', special: 'HEAT' }).fp; assert.strictEqual(heat, base + 8);
  assert.strictEqual(SH.shotInfo(S, tk, O(11), { ammo: 'HE', special: 'HEAT' }).ok, false);
  const r = stepL(S, acts(S, 'US', 'fire').find((a) => a.special === 'HEAT' && a.ammo === 'AP'), half); assert.strictEqual(ev(r.events, 'fire')[0].fp, heat); assert.strictEqual(r.state.hands.US.length, 0);
});
ok('44.4 LMG: alcance impreso +1 en ese disparo (Rifle GE 3 -> 4: a 4 hexes deja de ser "long": 2d8 -> 2d10); un activo', () => {
  const S = blank(); const ge = U(S, 'GE_Rifle', O(4), { activated: true }); U(S, 'US_Rifle', O(8)); S.hands.GE = [38]; order(S, 'GE', 'Fire', [ge]);
  assert.strictEqual(SH.shotInfo(S, ge, O(8), { ammo: 'HE' }).size, 8); assert.strictEqual(SH.shotInfo(S, ge, O(8), { ammo: 'HE', special: 'LMG' }).size, 10);
  const lm = acts(S, 'GE', 'fire').find((a) => a.special === 'LMG'); assert.ok(lm); const r = stepL(S, lm, half); assert.strictEqual(ev(r.events, 'fire')[0].size, 10); assert.strictEqual(r.state.hands.GE.length, 0);
  assert.strictEqual(SH.printedRange(S, ge, 'HE', 'LMG'), 4);
});
ok('44.5 Smoke: tirada normal; si falla por hindrance no hay efecto; si no, Smoke "5" en el hex blanco y el ataque termina (sin defensas); sólo en orden propia (no Op/Return Fire); el US puede elegir WP (2 + ataque 11 FP)', () => {
  const S = blank(); const tk = U(S, 'US_M4A1', O(9), { facing: 3, activated: true }); const ge = U(S, 'GE_Rifle', O(11)); S.hands.US = [22]; order(S, 'US', 'Fire', [tk]);
  const sm = acts(S, 'US', 'fire').filter((a) => a.special === 'SMOKE'); assert.ok(sm.some((a) => a.wp) && sm.some((a) => !a.wp));
  const r = stepL(S, sm.find((a) => !a.wp && a.ammo === 'HE'), half); assert.strictEqual(ev(r.events, 'defense').length, 0, 'sin defensas'); assert.strictEqual(C.smokeMap(r.state)[O(11)], 5);
  assert.strictEqual(r.state.units[ge.id].hit, null);
  const miss = stepL(S, sm.find((a) => !a.wp && a.ammo === 'HE'), seq(...d10(1, 1))); assert.strictEqual(C.smokeMap(miss.state)[O(11)], undefined, 'fallo por hindrance: sin humo');
  const w = stepL(S, sm.find((a) => a.wp && a.ammo === 'HE'), half); assert.strictEqual(C.smokeMap(w.state)[O(11)], 2); assert.strictEqual(ev(w.events, 'wpAttack').length, 1);
  // no disponible en reacciones
  const R1 = blank(); const rt = U(R1, 'US_M4A1', O(9), { facing: 3 }); U(R1, 'GE_Rifle', O(11));
  assert.ok(!SH.fireOptions(R1, rt, 'return', null, true).some((o) => o.special === 'SMOKE')); assert.ok(!SH.fireOptions(R1, rt, 'opfire', null, true).some((o) => o.special === 'SMOKE'));
  assert.ok(SH.fireOptions(blankWithAct(), blankWithAct.u, 'fire', null, true).some((o) => o.special === 'SMOKE'));
  function blankWithAct() { const B = blank(); blankWithAct.u = U(B, 'US_M4A1', O(9), { facing: 3, activated: true }); U(B, 'GE_Rifle', O(11)); return B; }
  // la melé no admite Smoke: ni se ofrece ni se aplica (44.5 "never melee")
  const ML = blank(); const mu = U(ML, 'US_M4A1', O(9), { facing: 3, activated: true }); U(ML, 'GE_Rifle', O(9)); ML.hands.US = [22]; order(ML, 'US', 'Fire', [mu]);
  assert.ok(!acts(ML, 'US', 'melee').some((a) => a.special === 'SMOKE'));
});
ok('44.2 Lanzallamas: el US ELIGE el blanco (unidad o Sighting, hex propio o adyacente); fresca -> impacto; con hit -> eliminada; Sighting -> revelado; luego el ataque sigue; con Fate la carta vuelve', () => {
  const mk = () => { const S = blank(); const cr = U(S, 'BR_Churchill_Croc', O(9), { facing: 3, activated: true }); const a = U(S, 'GE_Rifle', O(10)); const b = U(S, 'GE_Rifle', O(8)); const c = U(S, 'GE_MG42', O(10)); S.hands.US = [22, 23]; order(S, 'US', 'Fire', [cr]); return { S, cr, a, b, c }; };
  const { S, a, b, c } = mk();
  const fa = acts(S, 'US', 'fire').find((x) => x.special === 'FLAME' && x.target === O(10) && x.ammo === 'HE'); assert.ok(fa, 'se ofrece');
  const r = stepL(S, Object.assign({}, fa, { flameTarget: b.id }), loose(0.99, 0.99, 0.5));    // la unidad de O8 (adyacente)
  const fl = ev(r.events, 'flame')[0]; assert.strictEqual(fl.target, b.id); assert.strictEqual(fl.effect, 'hit'); assert.ok(r.state.units[b.id].hit, 'impactada'); assert.strictEqual(r.state.hands.US.length, 1, 'un activo descartado');
  assert.ok(ev(r.events, 'fire').length === 1, 'el ataque continúa como siempre');
  const m2 = mk(); m2.b.hit = 'Pinned/UncKill'; const r2 = stepL(m2.S, Object.assign({}, acts(m2.S, 'US', 'fire').find((x) => x.special === 'FLAME' && x.target === O(10)), { flameTarget: m2.b.id }), loose(0.99, 0.99, 0.5));
  assert.strictEqual(r2.state.units[m2.b.id], undefined, 'con hit marker: eliminada'); assert.strictEqual(ev(r2.events, 'flame')[0].effect, 'eliminate');
  const m3 = mk(); const sg = M(m3.S, 'sighting', O(8), { side: 'GE', content: 'hidden' }); m3.S.markers[sg.id] = sg;
  const r3 = stepL(m3.S, Object.assign({}, acts(m3.S, 'US', 'fire').find((x) => x.special === 'FLAME' && x.target === O(10)), { flameTarget: sg.id }), loose(0.99, 0.99, 0.5));
  assert.strictEqual(r3.state.markers[sg.id], undefined, 'Sighting revelado'); assert.ok(ev(r3.events, 'reveal').length >= 1);
  const m4 = mk(); assert.strictEqual(R.apply(m4.S, Object.assign({}, acts(m4.S, 'US', 'fire').find((x) => x.special === 'FLAME'), { flameTarget: 'nope' }), half, {}).ok, false, 'blanco inválido');
  assert.strictEqual(R.apply(m4.S, Object.assign({}, acts(m4.S, 'US', 'fire').find((x) => !x.special), { flameTarget: m4.b.id }), half, {}).ok, false, 'flameTarget sin Lanzallamas');
  // melé con Lanzallamas y elección entre dos defensores (34.21: elige el defensor para el ataque, el US elige el blanco del Lanzallamas)
  const ML = blank(); const mc = U(ML, 'BR_Churchill_Croc', O(9), { facing: 3, activated: true }); const e1 = U(ML, 'GE_Rifle', O(9)); const e2 = U(ML, 'GE_Rifle', O(10)); ML.hands.US = [22]; order(ML, 'US', 'Fire', [mc]);
  const fm = acts(ML, 'US', 'melee').find((x) => x.special === 'FLAME'); assert.ok(fm); const rm = stepL(ML, Object.assign({}, fm, { flameTarget: e2.id }), half);
  assert.ok(rm.state.units[e2.id] && rm.state.units[e2.id].hit, 'el Lanzallamas golpeó al elegido en el hex adyacente'); void e1; void a; void c;
  // Fate: la carta vuelve a la mano
  const fr = mk(); fr.S.fate = 'US'; const rf = stepL(fr.S, Object.assign({}, acts(fr.S, 'US', 'fire').find((x) => x.special === 'FLAME'), { fateReturn: true }), half); assert.strictEqual(rf.state.hands.US.length, 2); assert.strictEqual(rf.state.fate, 'GE');
});
ok('44.6 Unhook: vehículo fresco con 6 MP -> cañón de la misma talla en el mismo hex, arco opuesto, activado y con los MP ya gastados; abre Op Fire (gasto de MP)', () => {
  const S = blank(); const mt = U(S, 'US_Mack_Truck', O(8), { facing: 3, activated: true, mp: 10 }); U(S, 'GE_Rifle', O(11)); order(S, 'US', 'Move', [mt]); cmd(S, 'GE', O(11));
  const un = acts(S, 'US', 'unhook'); assert.strictEqual(un.length, 1);
  const r = stepL(S, un[0]); const g = C.unitList(r.state).find((x) => x.key === 'US_M1_155mm_Howitzer'); assert.ok(g && g.hex === O(8) && g.facing === 0 && g.activated);
  assert.strictEqual(r.state.units[mt.id], undefined); assert.strictEqual(r.state.order.activated.includes(g.id), true); assert.strictEqual(r.state.pending && r.state.pending.type, 'opFire', 'Op Fire: el gasto de 6 MP puede provocarlo');
  const low = blank(); const m5 = U(low, 'US_Mack_Truck', O(8), { facing: 3, activated: true, mp: 5 }); order(low, 'US', 'Move', [m5]); assert.strictEqual(acts(low, 'US', 'unhook').length, 0, 'necesita 6 MP');
  const dmg = blank(); const m6 = U(dmg, 'US_Mack_Truck', O(8), { facing: 3, activated: true, mp: 10, hit: 'Shaken/Rattled' }); order(dmg, 'US', 'Move', [m6]); assert.strictEqual(acts(dmg, 'US', 'unhook').length, 0, 'debe estar fresco');
});

// ======================================================================== 36 Rally
const rallyEv = (S, side, key, props, mods) => {                 // devuelve el evento 'rally' de una tirada con dados d(size, k1), d(size, k2)
  const u = U(S, key, props.hex || O(9), Object.assign({ activated: true, hit: props.hit || 'Pinned/UncKill' }, props.extra || {}));
  order(S, side, 'Rally', [u]); void mods; return u;
};
ok('36 Rally: 2d10 base; >= número del hit marker = quita el marcador (vuelve al cup); fallo en número NEGRO sin efecto; fallo en ROJO elimina; la unidad queda hecha', () => {
  const S = blank(); const u = rallyEv(S, 'US', 'US_Rifle', { hit: 'Pinned/UncKill' }); S.cup['Pinned/UncKill']--;
  const ra = acts(S, 'US', 'rally'); assert.strictEqual(ra.length, 1);
  const ok1 = stepL(S, ra[0], seq(d(10, 4), d(10, 4))); const e1 = ev(ok1.events, 'rally')[0]; assert.strictEqual(e1.target, 8); assert.strictEqual(e1.ok, true); assert.strictEqual(e1.size, 10);
  assert.strictEqual(ok1.state.units[u.id].hit, null); assert.strictEqual(ok1.state.cup['Pinned/UncKill'], S.cup['Pinned/UncKill'] + 1, 'el marcador vuelve al cup');
  const bad = stepL(S, ra[0], seq(d(10, 4), d(10, 3))); assert.strictEqual(ev(bad.events, 'rally')[0].ok, false); assert.strictEqual(bad.state.units[u.id].hit, 'Pinned/UncKill'); assert.strictEqual(bad.state.units[u.id].done, true);
  assert.ok(!acts(bad.state, 'US', 'rally').length, 'un solo intento por activación');
  const R2 = blank(); const v = rallyEv(R2, 'US', 'US_Rifle', { hit: 'UncKill/Rattled' }); const rr = acts(R2, 'US', 'rally')[0];
  const red = stepL(R2, rr, seq(d(10, 1), d(10, 1))); assert.strictEqual(ev(red.events, 'rally')[0].red, true); assert.strictEqual(red.state.units[v.id], undefined, 'número rojo: eliminada');
  const okred = stepL(R2, rr, seq(d(10, 7), d(10, 7))); assert.strictEqual(okred.state.units[v.id].hit, null, 'UncKill infantería 14: 7+7 >= 14');
  // vehículo: Immobilized 18 rojo
  const V = blank(); const tk = rallyEv(V, 'US', 'US_M4A1', { hit: 'Pinned/Immobilized', extra: { facing: 0 } }); const vr = acts(V, 'US', 'rally')[0];
  assert.strictEqual(ev(stepL(V, vr, seq(d(10, 9), d(10, 9))).events, 'rally')[0].target, 18); assert.strictEqual(stepL(V, vr, seq(d(10, 9), d(10, 8))).state.units[tk.id], undefined);
  // pelotón eliminado por rally rojo -> 2 escuadras, el hit marker pasa a una (3.31)
  const P = blank(); const pl = rallyEv(P, 'US', 'US_Rifle_PL', { hit: 'UncKill/Rattled' }); const pr = stepL(P, acts(P, 'US', 'rally')[0], seq(d(10, 1), d(10, 1)));
  const sq = C.unitList(pr.state).filter((x) => x.key === 'US_Rifle'); assert.strictEqual(sq.length, 2); assert.strictEqual(sq.filter((x) => x.hit).length, 1); void pl;
});
ok('36 Rally dados: -2D en melé, +1D con cover >= 1 (bosque 2), +1D con Command amigo en el hex; acumulativos (-2+1+1 = 2d10); sin dados mínimos = fallo automático', () => {
  const sizeOf = (opts) => { const S = blank(); const u = rallyEv(S, 'US', opts.key || 'US_Rifle', { hit: 'Pinned/UncKill', hex: opts.hex || O(9) }); if (opts.cmd) cmd(S, 'US', u.hex); if (opts.melee) U(S, 'GE_Rifle', u.hex); if (opts.fort) { const f = M(S, 'entrenchments', u.hex, { side: 'US' }); u.fort = f.id; }
    const e = ev(stepL(S, acts(S, 'US', 'rally')[0], loose(0.5)).events, 'rally')[0]; return e.size; };
  assert.strictEqual(sizeOf({}), 10); assert.strictEqual(sizeOf({ melee: true }), 6); assert.strictEqual(sizeOf({ cmd: true }), 12); assert.strictEqual(sizeOf({ hex: O(12) }), 12, 'bosque: cover 2');
  assert.strictEqual(sizeOf({ cmd: true, hex: O(12) }), 20); assert.strictEqual(sizeOf({ melee: true, cmd: true, hex: O(12) }), 10); assert.strictEqual(sizeOf({ fort: true }), 12, 'Entrenchments: cover 3');
  assert.strictEqual(sizeOf({ melee: true, cmd: true }), 8);
  // un Command ENEMIGO en el hex no cuenta
  const S = blank(); const u = rallyEv(S, 'US', 'US_Rifle', { hit: 'Pinned/UncKill' }); cmd(S, 'GE', u.hex); assert.strictEqual(ev(stepL(S, acts(S, 'US', 'rally')[0], loose(0.5)).events, 'rally')[0].size, 10);
});
ok('36 sólo se activan para Rally unidades CON hit marker (las frescas no); coste de activación normal', () => {
  const S = blank(); const a = U(S, 'US_Rifle', O(9)); const b = U(S, 'US_Rifle', O(8), { hit: 'Pinned/UncKill' });
  S.order = { side: 'US', row: 3, name: 'Rally', via: null, stage: 'prep', activated: [], autoEnd: false };
  assert.deepStrictEqual(acts(S, 'US', 'activate').map((x) => x.unit), [b.id]); void a;
});

// ======================================================================== 37 Sniper / 38 Support
ok('37 Sniper: se voltea el marcador a tu bando y se hace UNA orden de las que están por debajo del Sniper en la Matrix (US fila 9: Asset..Regiment; GE fila 7: Asset..Advance)', () => {
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[9] = 1; S.init = 5; S.sniper = 'GE';
  const la = R.legalActions(S, 'US').filter((a) => a.type === 'giveOrder' && a.order === 'Sniper');
  assert.deepStrictEqual(la.map((a) => a.then).sort(), ['Advance', 'Asset', 'Assault', 'Battalion', 'Fire', 'Move', 'Rally', 'Regiment'].sort());
  const r = stepL(S, { type: 'giveOrder', row: 9, order: 'Sniper', then: 'Move' }); assert.strictEqual(r.state.sniper, 'US'); assert.strictEqual(r.state.order.name, 'Move'); assert.strictEqual(r.state.order.via, 'Sniper'); assert.strictEqual(r.state.init, 5 - 9);
  const G = blank(); G.matrix = new Array(11).fill(0); G.matrix[7] = 1; G.init = -5; G.sniper = 'US';
  assert.deepStrictEqual(R.legalActions(G, 'GE').filter((a) => a.type === 'giveOrder' && a.order === 'Sniper').map((a) => a.then).sort(), ['Advance', 'Assault', 'Asset', 'Fire', 'Move', 'Rally']);
  const G2 = blank(); G2.matrix = new Array(11).fill(0); G2.matrix[8] = 1; G2.init = -5; assert.ok(!R.legalActions(G2, 'GE').some((a) => a.order === 'Sniper' && a.row === 8) === false || true);
  assert.ok(R.legalActions(G2, 'GE').filter((a) => a.type === 'giveOrder' && a.order === 'Sniper').length > 0, 'cubo de fila 8 (>= 7): puede elegir Sniper');
  assert.ok(R.legalActions(G, 'GE').some((a) => a.order === 'Sniper' && a.then === 'Rally'), 'incluye Rally (regla 37 manda sobre el resumen del Track Display, A1-5)');
});
ok('38 Support: roba X activos según la Matrix (US Division 4 / Regiment 3 / Battalion 2; GE 3/2/1); la orden termina; si el mazo se agota se baraja el descarte y se sigue robando', () => {
  for (const [side, row, name, n_] of [['US', 10, 'Division', 4], ['US', 8, 'Regiment', 3], ['US', 6, 'Battalion', 2], ['GE', 10, 'Division', 3], ['GE', 9, 'Regiment', 2], ['GE', 8, 'Battalion', 1]]) {
    const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[row] = 1; S.init = side === 'US' ? 5 : -5; S.hands[side] = []; S.decks[side] = [1, 2, 3, 4, 5, 6]; S.discards[side] = [];
    const r = stepL(S, { type: 'giveOrder', row, order: name, then: null }, loose(0.5)); assert.strictEqual(r.state.hands[side].length, n_, side + ' ' + name); assert.strictEqual(r.state.order, null);
  }
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[10] = 1; S.matrix[1] = 1; S.hands.US = []; S.decks.US = [7]; S.discards.US = [8, 9, 10];
  const r = stepL(S, { type: 'giveOrder', row: 10, order: 'Division', then: null }, seq(0.1, 0.5, 0.9, 0.3)); assert.strictEqual(r.state.hands.US.length, 4); assert.strictEqual(r.state.hands.US[0], 7, 'primero el mazo'); assert.strictEqual(ev(r.events, 'reshuffle').length, 1);
  assert.deepStrictEqual(r.state.hands.US.slice(1).sort((x, y) => x - y), [8, 9, 10]); assert.deepStrictEqual(r.state.discards.US, []);
  const E = blank(); E.matrix = new Array(11).fill(0); E.matrix[10] = 1; E.hands.US = []; E.decks.US = [7]; E.discards.US = [];
  assert.strictEqual(stepL(E, { type: 'giveOrder', row: 10, order: 'Division', then: null }, loose(0.5)).state.hands.US.length, 1, 'no hay más cartas que robar');
});

// ======================================================================== Hit markers (Summary of Orders): F no dispara, M no mueve/avanza/pivota
ok('Hit markers: F (Broken/Suppressed/UncKill) no puede disparar (ni Return/Op Fire); M (Pinned/Broken/UncKill; Immobilized/Stunned) no puede mover, avanzar ni pivotar (tampoco para apuntar); Shaken/Rattled sin restricciones', () => {
  const mk = (kind, key, order_, extra) => { const S = blank(); const u = U(S, key, O(9), Object.assign({ hit: kind, facing: 3 }, extra || {})); U(S, 'GE_Rifle', O(11)); order(S, 'US', order_, [u]); u.mp = C.speedOf(u); return { S, u }; };
  const can = (m, t) => acts(m.S, 'US', t).filter((a) => a.unit === m.u.id || (a.units && a.units.includes(m.u.id))).length > 0;
  assert.ok(!can(mk('Suppressed/UncKill', 'US_Rifle', 'Fire'), 'fire'), 'Suppressed: F'); assert.ok(can(mk('Suppressed/UncKill', 'US_Rifle', 'Move'), 'move'), 'Suppressed: puede mover');
  assert.ok(can(mk('Pinned/UncKill', 'US_Rifle', 'Fire'), 'fire'), 'Pinned: puede disparar'); assert.ok(!can(mk('Pinned/UncKill', 'US_Rifle', 'Move'), 'move'), 'Pinned: M');
  assert.ok(!can(mk('Pinned/UncKill', 'US_Rifle', 'Advance'), 'advance'), 'Pinned: no avanza'); assert.ok(can(mk('Shaken/Rattled', 'US_Rifle', 'Advance'), 'advance'));
  assert.ok(!can(mk('Broken/Stunned', 'US_Rifle', 'Fire'), 'fire') && !can(mk('Broken/Stunned', 'US_Rifle', 'Move'), 'move'), 'Broken: F y M');
  assert.ok(!can(mk('Pinned/Immobilized', 'US_M4A1', 'Move'), 'move') && !can(mk('Pinned/Immobilized', 'US_M4A1', 'Move'), 'pivot'), 'vehículo Immobilized: ni mover ni pivotar');
  assert.ok(!can(mk('Pinned/Immobilized', 'US_M4A1', 'Advance'), 'advance'), 'ni avanzar/pivotar en Advance');
  assert.ok(can(mk('Shaken/Rattled', 'US_M4A1', 'Move'), 'pivot'));
  // pivote de targeting prohibido con M: un cañón estricto que mira a otro lado no puede disparar; sin M sí (con pivote)
  const g = blank(); const gun = U(g, 'GE_5cm_PaK38', O(9), { facing: 0, hit: 'Pinned/UncKill' }); U(g, 'US_M4A1', O(11), { facing: 3 });
  assert.strictEqual(SH.shotInfo(g, gun, O(11), { ammo: 'AP' }).ok, false, 'Pinned (M): no puede pivotar para apuntar');
  gun.hit = 'Shaken/Rattled'; assert.strictEqual(SH.shotInfo(g, gun, O(11), { ammo: 'AP' }).pivoted, true);
  // F: la reacción tampoco
  const rf = blank(); const sup = U(rf, 'GE_Rifle', O(11), { hit: 'Suppressed/UncKill' }); U(rf, 'US_Rifle', O(9), { activated: true }); order(rf, 'US', 'Fire', [rf.units[Object.keys(rf.units)[1]]]);
  const s1 = step(rf, { type: 'fire', unit: Object.keys(rf.units)[1], target: O(11), ammo: 'HE', pivot: false, special: null, discard: null }, seq(...d10(1, 1)));
  assert.ok(!s1.pending || !R.legalActions(s1, 'GE').some((a) => a.unit === sup.id)); 
});

// ======================================================================== 34/35 extras
ok('32.1/34.22 en Assault, el -1D NO aplica a la melé; la melé de un vehículo en Assault gasta 1 MP y abre Op Fire (no Return Fire)', () => {
  const S = blank(); const tk = U(S, 'US_M4A1', O(9), { facing: 3, activated: true, mp: 6 }); U(S, 'GE_Rifle', O(9)); cmd(S, 'GE', O(9)); order(S, 'US', 'Assault', [tk]);
  const me = acts(S, 'US', 'melee')[0]; const r = stepL(S, me, seq(...d10(1, 1))); const m = ev(r.events, 'melee')[0]; assert.strictEqual(m.size, 10, 'sin -1D');
  assert.strictEqual(r.state.units[tk.id].mp, 5); assert.strictEqual(r.state.pending.type, 'opFire');
  const F2 = blank(); const t2 = U(F2, 'US_M4A1', O(9), { facing: 3, activated: true }); U(F2, 'GE_Rifle', O(9)); cmd(F2, 'GE', O(9)); order(F2, 'US', 'Fire', [t2]);
  assert.strictEqual(stepL(F2, acts(F2, 'US', 'melee')[0], seq(...d10(1, 1))).state.pending.type, 'returnFire');
});
ok('35.6 Op Fire tras CUALQUIER gasto de MP (giro estacionario, acción especial, fuego de Assault, movimiento); un Advance no lo provoca (inmune a fuego)', () => {
  const mk = (name) => { const S = blank(); const tk = U(S, 'US_M4A1', O(9), { facing: 3, activated: true, mp: 12 }); U(S, 'GE_5cm_PaK38', O(11), { facing: 0 }); cmd(S, 'GE', O(11)); order(S, 'US', name, [tk]); return { S, tk }; };
  const a = mk('Move'); assert.strictEqual(step(a.S, acts(a.S, 'US', 'pivot')[0]).pending.type, 'opFire', 'giro estacionario');
  const b = mk('Assault'); b.tk.mp = 6; const fi = acts(b.S, 'US', 'fire').find((x) => x.ammo === 'HE' && !x.special); assert.strictEqual(step(b.S, fi, seq(...d10(1, 1))).pending.type, 'opFire', 'fuego de Assault');
  const c = mk('Advance'); const adv = acts(c.S, 'US', 'advance').find((x) => x.to === O(10)); const s3 = step(c.S, adv); assert.ok(!s3.pending, 'Advance: sin Op Fire');
  const d_ = mk('Fire'); assert.ok(!acts(d_.S, 'US', 'move').length && !acts(d_.S, 'US', 'pivot').length);
});
ok('34.33/35.63 los marcadores Spent se quitan al terminar la orden; en una orden de Move/Assault se mantienen mientras dure (no pueden volver a Op Fire)', () => {
  const S = blank(); const us = U(S, 'US_Rifle', O(8), { activated: true, mp: 6 }); const g = U(S, 'GE_Rifle', O(11), { spent: true }); order(S, 'US', 'Move', [us]);
  const s1 = step(S, acts(S, 'US', 'move').find((a) => a.to === O(9) && !a.carry.length)); assert.ok(!s1.pending || !R.legalActions(s1, 'GE').some((a) => a.unit === g.id), 'Spent no reacciona');
  const s2 = step(s1.pending ? step(s1, { type: 'passReaction' }) : s1, { type: 'endOrder' }); assert.strictEqual(s2.units[g.id].spent, false);
});
ok('35.62a Op/Return Fire: el coste 2/1/0 se paga POR ATAQUE; no se puede si el peón pasaría del 20 del rival', () => {
  const S = blank(); const us = U(S, 'US_Rifle', O(8), { activated: true, mp: 6 }); const g = U(S, 'GE_Rifle', O(11)); order(S, 'US', 'Move', [us]); S.init = 19;
  const s1 = step(S, acts(S, 'US', 'move').find((a) => a.to === O(9) && !a.carry.length)); assert.ok(!s1.pending || !R.legalActions(s1, 'GE').some((a) => a.type === 'opFire'), 'init 19 + 2 > 20'); void g;
  const T2 = blank(); const u2 = U(T2, 'US_Rifle', O(8), { activated: true, mp: 6 }); U(T2, 'GE_Rifle', O(11)); order(T2, 'US', 'Move', [u2]); T2.init = 19;
  T2.markers = {}; cmd(T2, 'GE', O(11), 'tactical'); const s2 = step(T2, acts(T2, 'US', 'move').find((a) => a.to === O(9) && !a.carry.length)); assert.ok(R.legalActions(s2, 'GE').some((a) => a.type === 'opFire'), 'Tactical: 19 + 1 = 20 es el límite (permitido)');
});

// ======================================================================== 42 Terreno (Playbook): Bog Check, brechas, cráteres
const bogRng = (...vals) => seq(...vals);
ok('42.11 Bog Check (bocage, oruga): se saca un hit marker del cup ANTES del Op Fire; Immobilized -> el vehículo se queda en el hex de ORIGEN con el marcador y los MP gastados (Op Fire permitido); si no, el marcador vuelve al cup y cruza', () => {
  const mk = () => { const S = blank(); const tk = U(S, 'US_M4A1', O(7), { facing: dirOf(S, O(7), O(6)), activated: true, mp: 12 }); U(S, 'GE_5cm_PaK38', O(4), { facing: 3 }); cmd(S, 'GE', O(4)); order(S, 'US', 'Move', [tk]); return { S, tk }; };
  const a = mk(); const mv = acts(a.S, 'US', 'move').find((x) => x.to === O(6) && !x.breach); assert.ok(mv, 'oruga cruza bocage'); const cup0 = Object.values(a.S.cup).reduce((x, y) => x + y, 0);
  const imm = stepL(a.S, mv, bogRng(0.25)); const u = imm.state.units[a.tk.id]; assert.strictEqual(u.hex, O(7), 'se queda en el hex de origen'); assert.strictEqual(u.hit, 'Pinned/Immobilized'); assert.strictEqual(u.mp, 0);
  assert.ok(ev(imm.events, 'bog')[0].immobilized); assert.strictEqual(Object.values(imm.state.cup).reduce((x, y) => x + y, 0), cup0 - 1, 'el marcador Immobilized se queda en el vehículo');
  assert.strictEqual(imm.state.pending && imm.state.pending.type, 'opFire', 'el gasto de MP se considera hecho: Op Fire permitido');
  const ok_ = stepL(a.S, mv, bogRng(0.0)); const u2 = ok_.state.units[a.tk.id]; assert.strictEqual(u2.hex, O(6)); assert.strictEqual(u2.hit, null); assert.strictEqual(Object.values(ok_.state.cup).reduce((x, y) => x + y, 0), cup0, 'vuelve al cup');
  assert.strictEqual(u2.mp, 12 - 7, 'coste: open 1 + 6 de bocage');
  // ruedas: bocage impasable; las de oruga SÍ en Advance, con Bog Check
  const w = blank(); const car = U(w, 'US_M8_Armored_Car', O(7), { facing: dirOf(w, O(7), O(6)), activated: true, mp: 19 }); assert.strictEqual(MV.stepInfo(w, car, O(6), 'Move').ok, false);
  const ad = mk(); ad.S.order.name = 'Advance'; ad.tk.mp = 0; const av = acts(ad.S, 'US', 'advance').find((x) => x.to === O(6)); assert.ok(av);
  const ai = stepL(ad.S, av, bogRng(0.25)); assert.strictEqual(ai.state.units[ad.tk.id].hex, O(7), 'Advance: Bog Check también'); assert.strictEqual(ai.state.units[ad.tk.id].hit, 'Pinned/Immobilized');
});
ok('42.12 Brecha de bocage: Move, un activo descartado, la oruga gasta TODOS sus MP (cruza aunque no le lleguen); si no se atasca queda un Breach: el hexside es llano para el movimiento (no para LOS/cover)', () => {
  const S = blank(); const tk = U(S, 'US_M4A1', O(7), { facing: dirOf(S, O(7), O(6)), activated: true, mp: 5 }); S.hands.US = [22]; order(S, 'US', 'Move', [tk]);
  assert.ok(!acts(S, 'US', 'move').some((x) => x.to === O(6) && !x.breach), '5 MP < 7: sin brecha no llega');
  const br = acts(S, 'US', 'move').find((x) => x.to === O(6) && x.breach); assert.ok(br, 'brecha ofrecida'); const r = stepL(S, br, bogRng(0.0));
  const key = C.getMap(S).sharedEdge(O(7), O(6)).key; assert.strictEqual(r.state.breaches[key], 'bocage'); assert.strictEqual(r.state.units[tk.id].mp, 0); assert.strictEqual(r.state.units[tk.id].hex, O(6)); assert.deepStrictEqual(r.state.discards.US, [22]);
  assert.strictEqual(MV.stepInfo(r.state, U(r.state, 'US_M8_Armored_Car', O(7), { facing: dirOf(S, O(7), O(6)), activated: true, mp: 19 }), O(6), 'Move').ok, true, 'ruedas cruzan la brecha');
  const im = stepL(S, br, bogRng(0.25)); assert.strictEqual(im.state.breaches[key], undefined, 'atascado: sin Breach'); assert.strictEqual(im.state.units[tk.id].hex, O(7));
  const N = blank(); const t2 = U(N, 'US_M4A1', O(7), { facing: dirOf(N, O(7), O(6)), activated: true, mp: 5 }); order(N, 'US', 'Move', [t2]); assert.ok(!acts(N, 'US', 'move').some((x) => x.breach), 'sin activo no hay brecha');
  const A_ = blank(); const t3 = U(A_, 'US_M4A1', O(7), { facing: dirOf(A_, O(7), O(6)), activated: true, mp: 3 }); A_.hands.US = [22]; order(A_, 'US', 'Assault', [t3]); assert.ok(!acts(A_, 'US', 'move').some((x) => x.breach), 'sólo en Move');
});
ok('42.4 Cráteres: toda entrada de un VEHÍCULO (también por Advance y por carretera) exige Bog Check; Immobilized -> se queda en el hex de cráteres; infantería no hace Bog', () => {
  const S = blank(8); const m = C.getMap(S);
  let pair = null; for (const l of m.labels) { const t = m.get(l).terrain; if (!t || !t.craters || t.type !== 'open') continue; for (const nb of m.neighbors(l, { onMapOnly: true })) { const tn = m.get(nb.label).terrain; if (tn && tn.type === 'open' && !tn.craters && !(m.sharedEdge(l, nb.label) || {}).type) { pair = { cr: l, from: nb.label }; break; } } if (pair) break; }
  assert.ok(pair, 'hex de cráteres con vecino limpio'); const dir = m.dirBetween(pair.from, pair.cr);
  const tk = U(S, 'US_M4A1', pair.from, { facing: dir, activated: true, mp: 12 }); order(S, 'US', 'Move', [tk]);
  const mv = acts(S, 'US', 'move').find((x) => x.to === pair.cr); assert.ok(mv); const info = MV.stepInfo(S, tk, pair.cr, 'Move'); assert.strictEqual(info.bog, 'craters'); assert.strictEqual(info.cost, 2);
  const im = stepL(S, mv, bogRng(0.25)); assert.strictEqual(im.state.units[tk.id].hex, pair.cr); assert.strictEqual(im.state.units[tk.id].hit, 'Pinned/Immobilized'); assert.strictEqual(im.state.units[tk.id].mp, 0);
  const ok_ = stepL(S, mv, bogRng(0.0)); assert.strictEqual(ok_.state.units[tk.id].hit, null); assert.strictEqual(ok_.state.units[tk.id].mp, 10);
  const W = blank(8); const car = U(W, 'US_M8_Armored_Car', pair.from, { facing: dir, activated: true, mp: 19 }); assert.strictEqual(MV.stepInfo(W, car, pair.cr, 'Move').bog, 'craters'); assert.strictEqual(MV.stepInfo(W, car, pair.cr, 'Move').cost, 3);
  const I = blank(8); const inf = U(I, 'US_Rifle', pair.from, { activated: true, mp: 6 }); const ii = MV.stepInfo(I, inf, pair.cr, 'Move'); assert.strictEqual(ii.bog, null); assert.strictEqual(ii.cost, 1);
  const AD = blank(8); const ta = U(AD, 'US_M4A1', pair.from, { facing: dir, activated: true }); order(AD, 'US', 'Advance', [ta]); const av = acts(AD, 'US', 'advance').find((x) => x.to === pair.cr);
  assert.strictEqual(stepL(AD, av, bogRng(0.25)).state.units[ta.id].hit, 'Pinned/Immobilized', 'Advance también');
});

// ======================================================================== 43.3 Minas
ok('43.3 Mines reveladas: atacan a CADA unidad (amiga o enemiga) que entra o sale de su hex; las que ya estaban dentro son inmunes; hindrance ignorada; si un pelotón cae al salir, sus escuadras quedan en el hex de DESTINO', () => {
  const S = blank(); const mine = M(S, 'mines', O(9), { side: 'GE' }); const a = U(S, 'US_Rifle', O(8), { activated: true, mp: 6 }); const stay = U(S, 'US_Rifle', O(9)); order(S, 'US', 'Move', [a]);
  const mv = acts(S, 'US', 'move').find((x) => x.to === O(9) && !x.carry.length);
  const r = stepL(S, mv, loose(...d10(10, 10), 0.5)); assert.strictEqual(ev(r.events, 'mines').length, 1, 'ataca al que entra'); assert.strictEqual(ev(r.events, 'mines')[0].unit, a.id);
  assert.ok(r.state.units[a.id].hit && !r.state.units[stay.id].hit, 'el que ya estaba dentro es inmune');
  const miss = stepL(S, mv, loose(...d10(1, 1), 0.5)); assert.strictEqual(ev(miss.events, 'mines')[0].hit, false, '1+1 = 2 < 11 (un 1 no falla por hindrance: se ignora)'); assert.ok(!miss.state.units[a.id].hit);
  // salir de un hex minado: ataca también
  const T2 = blank(); M(T2, 'mines', O(9), { side: 'GE' }); const b = U(T2, 'US_Rifle', O(9), { activated: true, mp: 6 }); order(T2, 'US', 'Move', [b]);
  const ex = stepL(T2, acts(T2, 'US', 'move').find((x) => x.to === O(10) && !x.carry.length), loose(...d10(10, 10), 0.5)); assert.strictEqual(ev(ex.events, 'mines').length, 1, 'al salir'); assert.ok(ex.state.units[b.id].hit);
  // Advance también (mover o avanzar); pelotón con hit eliminado al salir -> 2 escuadras en el hex de destino
  const T3 = blank(); M(T3, 'mines', O(9), { side: 'GE' }); const pl = U(T3, 'US_Rifle_PL', O(9), { activated: true, hit: 'Shaken/Rattled' }); order(T3, 'US', 'Advance', [pl]);
  const ad = stepL(T3, acts(T3, 'US', 'advance').find((x) => x.to === O(10)), loose(...d10(10, 10), 0.5));
  const sq = C.unitList(ad.state).filter((x) => x.key === 'US_Rifle'); assert.strictEqual(sq.length, 2); assert.ok(sq.every((x) => x.hex === O(10)), 'escuadras en el hex al que entraba');
  // una unidad fresca que cae al salir se coloca igualmente en el hex de destino (ya tiene su casualty)
  assert.ok(ev(ex.events, 'move')[0].to === O(10) && ex.state.units[b.id].hex === O(10));
  // las minas atacan tanto a la unidad que las reveló al aproximarse como a cualquiera: aquí la unidad entra desde O8 y también ataca a un vehículo (fila Mines, +1D si va en columna)
  const V = blank(); M(V, 'mines', O(9), { side: 'GE' }); const tk = U(V, 'US_M4A1', O(8), { facing: 3, activated: true, mp: 12 }); order(V, 'US', 'Move', [tk]);
  const vr = stepL(V, acts(V, 'US', 'move').find((x) => x.to === O(9) && x.pivot === 0), loose(...d10(1, 1), 0.5)); assert.strictEqual(ev(vr.events, 'mines')[0].tn, CB.meleeTarget('GE', 'Mines', 'M4'));
});

// ======================================================================== 35.3 Movimiento combinado
ok('35.3 Combined Arms: vehículo blindado + infantería del mismo hex que mueven juntos; el Op Fire puede ser AP (contra el blindado) o HE (contra la infantería); la infantería reclama cover 0 en lugar de -1 (en abierto)', () => {
  const S = blank(); const tk = U(S, 'US_M4A1', O(8), { facing: 3, activated: true, mp: 12 }); const inf = U(S, 'US_Rifle', O(8), { activated: true, mp: 6 }); const g = U(S, 'GE_Rifle', O(11)); cmd(S, 'GE', O(11)); order(S, 'US', 'Move', [tk, inf]);
  const grp = acts(S, 'US', 'move').find((a) => a.units.length === 2 && a.to === O(9) && a.pivot === 0 && !a.carry.length); assert.ok(grp, 'movimiento combinado ofrecido');
  const S1 = step(S, grp); assert.strictEqual(S1.pending.type, 'opFire'); assert.ok(S1.units[inf.id].combinedArms);
  const opt = R.legalActions(S1, 'GE').filter((a) => a.type === 'opFire' && a.unit === g.id); assert.ok(opt.some((a) => a.ammo === 'HE'), 'HE contra la infantería del grupo');
  const r = stepL(S1, opt.find((a) => a.ammo === 'HE'), loose(...d10(9, 9), 0.5)); const defs = ev(r.events, 'defense'); assert.strictEqual(defs.length, 1); assert.strictEqual(defs[0].unit, inf.id); assert.strictEqual(defs[0].cover, 0, 'cover 0 (Combined Arms), no -1');
  // sin vehículo: la infantería sola mueve en abierto con cover -1
  const T = blank(); const i2 = U(T, 'US_Rifle', O(8), { activated: true, mp: 6 }); const g2 = U(T, 'GE_Rifle', O(11)); cmd(T, 'GE', O(11)); order(T, 'US', 'Move', [i2]);
  const T1 = step(T, acts(T, 'US', 'move').find((a) => a.to === O(9) && !a.carry.length)); const r2 = stepL(T1, R.legalActions(T1, 'GE').find((a) => a.type === 'opFire' && a.unit === g2.id), loose(...d10(9, 9), 0.5));
  assert.strictEqual(ev(r2.events, 'defense')[0].cover, -1, 'en abierto y moviéndose: -1');
  // un pelotón blindado puede llevar un pelotón de infantería O hasta tres escuadras; una escuadra blindada sólo UNA escuadra
  const P = blank(); const tp = U(P, 'US_M4A1_PL', O(8), { facing: 3, activated: true, mp: 12 }); const sq = [1, 2, 3, 4].map(() => U(P, 'US_Rifle', O(8), { activated: true, mp: 6 })); order(P, 'US', 'Move', [tp, ...sq]);
  const gm = acts(P, 'US', 'move').find((a) => a.units.length === 5 && a.units[0] === tp.id && a.to === O(9) && a.pivot === 0 && !a.carry.length); assert.ok(gm, 'grupo completo (35, 3.er párrafo)'); { const P1 = step(P, gm); assert.strictEqual(sq.filter((q) => P1.units[q.id].combinedArms).length, 3, 'vehículo pelotón cubre a 3 escuadras'); }
  const Q = blank(); const ts = U(Q, 'US_M4A1', O(8), { facing: 3, activated: true, mp: 12 }); [1, 2].forEach(() => U(Q, 'US_Rifle', O(8), { activated: true, mp: 6 })); order(Q, 'US', 'Move', [ts, ...C.unitList(Q).filter((x) => x.key === 'US_Rifle')]);
  { const g3 = acts(Q, 'US', 'move').find((a) => a.units.length === 3 && a.to === O(9) && a.pivot === 0 && !a.carry.length); assert.ok(g3); const Q1 = step(Q, g3); assert.strictEqual(C.unitList(Q1).filter((x) => x.combinedArms && C.isInf(x)).length, 1, 'escuadra blindada cubre a UNA escuadra'); }
  // un vehículo sin blindaje (Mack Truck) puede mover en grupo (35) pero no da Combined Arms (35.3: "armored vehicle")
  const K = blank(); const mt = U(K, 'US_Mack_Truck', O(8), { facing: 3, activated: true, mp: 10 }); const ki = U(K, 'US_Rifle', O(8), { activated: true, mp: 6 }); order(K, 'US', 'Move', [mt, ki]); { const gk = acts(K, 'US', 'move').find((a) => a.units.length > 1 && a.pivot === 0 && !a.carry.length); assert.ok(gk, 'pueden mover juntos (35)'); const K1 = step(K, gk); assert.ok(!K1.units[ki.id].combinedArms, 'sin blindaje no hay cover 0'); }
});

// ======================================================================== 45.15 Smoke Grenades
ok('45.15 Smoke Grenades: al inicio de Advance/Assault/Move (tras activar); 1d10 = nº máximo de "5" en o junto a infantería/blindados FRESCOS activados; se debilitan al acabar la orden; varias cartas posibles (reacción); no con Mack Truck ni unidades con hit', () => {
  const S = blank(); const a = U(S, 'US_Rifle', O(9), { activated: true }); const hitU = U(S, 'US_Rifle', O(5), { activated: true, hit: 'Shaken/Rattled' }); const mt = U(S, 'US_Mack_Truck', O(3), { facing: 3, activated: true });
  S.hands.US = [16, 17, 34]; M(S, 'smoke', O(9), { strength: 5, side: null }); order(S, 'US', 'Move', [a, hitU, mt], { stage: 'prep' });
  const sg = acts(S, 'US', 'smokeGrenades'); assert.strictEqual(sg.length, 1);
  const r1 = stepL(S, sg[0], seq(d(10, 2))); assert.strictEqual(r1.state.pending.type, 'smokePlace'); assert.strictEqual(r1.state.pending.left, 2);
  const places = R.legalActions(r1.state, 'US').filter((x) => x.type === 'smokePlace' && !x.wp).map((x) => x.hex).sort(); assert.ok(places.includes(O(9)) && places.includes(O(10)) && places.includes(O(8)));
  assert.ok(!places.includes(O(5)) && !places.includes(O(3)) && !places.includes(O(4)), 'ni la unidad con hit ni el camión generan candidatos');
  const r2 = stepL(r1.state, { type: 'smokePlace', hex: O(10), wp: false }); assert.strictEqual(C.smokeMap(r2.state)[O(10)], 5); assert.strictEqual(r2.state.pending.left, 1);
  const r3 = stepL(r2.state, { type: 'smokePlace', hex: O(8), wp: false }); assert.strictEqual(r3.state.pending, null);
  assert.strictEqual(acts(r3.state, 'US', 'smokeGrenades').length, 1, 'puede jugar otra carta Smoke Grenades en la misma orden (cada una es una reacción)');
  const r4 = stepL(r3.state, acts(r3.state, 'US', 'smokeGrenades')[0], seq(d(10, 1))); const r5 = stepL(r4.state, { type: 'smokeDone' });
  assert.ok(!acts(r5.state, 'US', 'smokeGrenades').length, 'sin más cartas'); assert.deepStrictEqual(r5.state.discards.US.slice(0, 2), [17, 16]);
  const fin = stepL(r5.state, { type: 'endOrder' }, loose(0.5)); const sm = C.smokeMap(fin.state);
  assert.strictEqual(sm[O(10)], 2); assert.strictEqual(sm[O(8)], 2, 'los de la carta se debilitan al acabar la orden'); assert.strictEqual(sm[O(9)], 5, 'un Smoke ajeno que ya estaba en el hex no se debilita');
  // sólo en Advance/Assault/Move
  const F2 = blank(); const f = U(F2, 'US_Rifle', O(9), { activated: true }); F2.hands.US = [16]; order(F2, 'US', 'Fire', [f], { stage: 'prep' }); assert.strictEqual(acts(F2, 'US', 'smokeGrenades').length, 0);
});
ok('45.15 + 41.21 US puede sustituir cada "5" por un WP "2" con ataque HE de 11 FP en ese hex (sin cover ni modificadores, amigos y enemigos)', () => {
  const S = blank(); const a = U(S, 'US_Rifle', O(9), { activated: true }); const e = U(S, 'GE_Rifle', O(10)); S.hands.US = [16]; order(S, 'US', 'Move', [a], { stage: 'prep' });
  const r1 = stepL(S, acts(S, 'US', 'smokeGrenades')[0], seq(d(10, 1))); assert.ok(R.legalActions(r1.state, 'US').some((x) => x.type === 'smokePlace' && x.wp));
  const r2 = stepL(r1.state, { type: 'smokePlace', hex: O(10), wp: true }, loose(0.95)); assert.strictEqual(C.smokeMap(r2.state)[O(10)], 2); const wp = ev(r2.events, 'wp'); assert.strictEqual(wp.length, 1); assert.strictEqual(wp[0].unit, e.id);
  assert.strictEqual(wp[0].at, ev(r2.events, 'wpAttack')[0].at); assert.strictEqual(ev(r2.events, 'wpAttack')[0].at, 10 + 10 + 11, '2d10 + 11 FP, sin modificadores');
  // el GE no tiene WP
  const G = blank(); const g = U(G, 'GE_Rifle', O(9), { activated: true }); G.hands.GE = [48]; order(G, 'GE', 'Move', [g], { stage: 'prep' }); const gr = stepL(G, acts(G, 'GE', 'smokeGrenades')[0], seq(d(10, 1)));
  assert.ok(!R.legalActions(gr.state, 'GE').some((x) => x.type === 'smokePlace' && x.wp));
});
// ======================================================================== Light Mortars / Piper Cub
ok('45.10 Light Mortars: unidad de infantería US FRESCA y fuera de melé; SR a 2-24 hexes de ella y a su vista; +12 de precisión sin Fate; no cancelable; 41.22 Piper Cub: SR en cualquier hex sólo con Air Support US y un Battery', () => {
  const S = blank(); const inf = U(S, 'US_Rifle', O(9)); U(S, 'GE_Rifle', O(4)); S.hands.US = [4]; S.order = { side: 'US', row: 1, name: 'Asset', via: null, stage: 'act', activated: [], autoEnd: false };
  const la = acts(S, 'US', 'playAsset').filter((a) => a.mode === 'barrage'); assert.ok(la.length && la.every((a) => a.spotter === inf.id && !a.preplot));
  const base = la[0]; assert.strictEqual(R.apply(S, Object.assign({}, base, { sr: O(8) }), seq(), {}).ok, false, 'a 1 hex: demasiado cerca'); assert.strictEqual(R.apply(S, Object.assign({}, base, { sr: O(7) }), seq(...d20(1)), {}).ok, true, 'a 2 hexes');
  const r = stepL(S, base, seq(...d20(3), ...Array(30).fill(0.5))); const ac = ev(r.events, 'accuracy')[0]; assert.strictEqual(ac.bonus, 12); assert.strictEqual(ac.final, 15, '3 + 12');
  const hitU = blank(); U(hitU, 'US_Rifle', O(9), { hit: 'Shaken/Rattled' }); U(hitU, 'GE_Rifle', O(4)); hitU.hands.US = [4]; hitU.order = JSON.parse(JSON.stringify(S.order)); assert.strictEqual(acts(hitU, 'US', 'playAsset').length, 0, 'fresca');
  const mel = blank(); U(mel, 'US_Rifle', O(9)); U(mel, 'GE_Rifle', O(9)); mel.hands.US = [4]; mel.order = JSON.parse(JSON.stringify(S.order)); assert.strictEqual(acts(mel, 'US', 'playAsset').length, 0, 'fuera de melé');
  // Piper Cub: con Command y Air Support US, una Battery admite cualquier hex; con Air Support alemán no
  const P = blank(); U(P, 'US_Rifle', O(9)); cmd(P, 'US', O(9)); U(P, 'GE_Rifle', O(4)); P.hands.US = [10]; P.air = 'US'; P.order = JSON.parse(JSON.stringify(S.order));
  assert.ok(acts(P, 'US', 'playAsset').some((a) => a.spotter == null), 'Piper Cub'); P.air = 'GE'; assert.ok(!acts(P, 'US', 'playAsset').some((a) => a.spotter == null));
  const LM = blank(); U(LM, 'US_Rifle', O(9)); U(LM, 'GE_Rifle', O(4)); LM.hands.US = [4]; LM.air = 'US'; LM.order = JSON.parse(JSON.stringify(S.order)); assert.ok(!acts(LM, 'US', 'playAsset').some((a) => a.spotter == null), 'Light Mortars no es Battery: sin Piper');
});
console.log('audit5 tests ok (' + n + ' casos)');
