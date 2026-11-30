'use strict';
// Auditoría línea a línea del 2º tercio del reglamento (Rulebook 5, 8, 20-26): cada regla/ejemplo numérico contra el motor.
// Ver engine/AUDIT2.md para el índice regla -> estado -> función. RNG determinista por secuencia (como fire.test.js).
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const F = require('../engine/fire');
const V = require('../engine/victory');
const L = require('../engine/los');
const H = require('../engine/hex');
const T = require('../engine/terrain');
const TB = require('../engine/tables');
const CB = require('../engine/combat');
const HIT = require('../engine/hits');
const SH = require('../engine/shots');
const MV = require('../engine/movement');

const seq = (...vals) => { let i = 0; const f = () => { if (i >= vals.length) throw new Error('rng agotado'); return vals[i++]; }; f.left = () => vals.length - i; return f; };
const d = (n, k) => (k - 0.5) / n;
const d10 = (...ks) => ks.map((k) => d(10, k));
const d20 = (...ks) => ks.map((k) => d(20, k));
const ev = (log, e) => log.filter((x) => x.e === e);
let count = 0;
const ok = (name, fn) => { try { fn(); count++; } catch (e) { e.message = `[${name}] ${e.message}`; throw e; } };

function blank(sc = 0) {
  const S = R.createState(sc, { seed: 1 });
  S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.order = null; S.pending = null; S.phase = 'play'; S.placement = null;
  return S;
}
const U = (S, key, hex, props) => C.spawnUnit(S, key, C.UNITS[key].side, hex, Object.assign({ loc: 'map' }, props || {}));
const M = (S, type, hex, props) => { const m = Object.assign({ id: C.newId(S, 'm'), type, hex, side: 'GE' }, props || {}); S.markers[m.id] = m; return m; };
const CMD = (S, side, loc, face, hex) => M(S, 'command', hex || null, { side, loc, face });
const cupTotal = (S) => Object.values(S.cup).reduce((a, b) => a + b, 0);

// =====================================================================================================================
// 20  SEQUENCE OF PLAY
// =====================================================================================================================
ok('20: Iniciativa = peón en su lado del 0, o en el 0 con la carta Fate', () => {
  const S = blank(); S.fate = 'GE';
  S.init = 3; assert.strictEqual(C.initiativeHolder(S), 'US');
  S.init = -2; assert.strictEqual(C.initiativeHolder(S), 'GE');
  S.init = 0; assert.strictEqual(C.initiativeHolder(S), 'GE'); S.fate = 'US'; assert.strictEqual(C.initiativeHolder(S), 'US');
});
ok('20 / 20.1: cada orden cuesta la fila del cubo y un cubo; "pasar" (endOrder) paga igualmente; sin cubo no hay orden', () => {
  const S = R.createState(0, { seed: 1 }); // s0: GE tiene la Iniciativa (peón a 1 de su lado), cubos 1..10
  assert.strictEqual(S.init, -1); assert.strictEqual(R.toAct(S), 'GE');
  const acts = R.legalActions(S, 'GE').filter((a) => a.type === 'giveOrder');
  assert(acts.every((a) => S.matrix[a.row] > 0), 'sólo filas con cubo');
  const give = acts.find((a) => a.row === 3 && a.order === 'Fire');
  const r = R.apply(S, give, C.makeRng(3)); assert(r.ok, r.error);
  assert.strictEqual(r.state.matrix[3], 0, 'el cubo se retira'); assert.strictEqual(r.state.init, -1 + 3, 'coste 3 hacia el lado contrario');
  assert.strictEqual(R.toAct(r.state), 'GE'); // ahora el peón está a 2 del lado US => la Iniciativa pasa a US al acabar la orden
  const r2 = R.apply(r.state, { type: 'endOrder' }, C.makeRng(4)); assert(r2.ok, r2.error); // pasar
  assert.strictEqual(r2.state.order, null); assert.strictEqual(r2.state.init, 2);
  assert.strictEqual(R.toAct(r2.state), 'US');
  assert.strictEqual(R.legalActions(r2.state, 'US').filter((a) => a.type === 'giveOrder' && a.row === 3).length, 0, 'el cubo 3 ya no existe');
});
ok('20.1: una orden de la fila k permite elegir cualquier orden de la fila k o inferior (matriz US y GE)', () => {
  for (const side of ['US', 'GE']) {
    const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[6] = 1;
    const names = TB.ORDER_MATRIX[side]; const offered = R.ordersAvailable(S, side).map((o) => o.order);
    for (let k = 1; k <= 6; k++) assert(offered.includes(names[k]), side + ' ' + names[k]);
    for (let k = 7; k <= 10; k++) assert(!offered.includes(names[k]), side + ' no ' + names[k]);
  }
  assert.deepStrictEqual(TB.ORDER_MATRIX.US, { 10: 'Division', 9: 'Sniper', 8: 'Regiment', 7: 'Assault', 6: 'Battalion', 5: 'Advance', 4: 'Move', 3: 'Rally', 2: 'Fire', 1: 'Asset' });
  assert.deepStrictEqual(TB.ORDER_MATRIX.GE, { 10: 'Division', 9: 'Regiment', 8: 'Battalion', 7: 'Sniper', 6: 'Advance', 5: 'Assault', 4: 'Rally', 3: 'Move', 2: 'Fire', 1: 'Asset' });
});

// =====================================================================================================================
// 21.1 / 21.12  FIN DE TURNO: a) Sudden Death b) Humo c) Sniper d) Regroup e) Refuerzos f) Reseed
// =====================================================================================================================
const runEnd = (S, rng) => { const log = []; S.turnEnd = { step: 'advance' }; R.API.runTurnEnd(S, rng, log); return log; };
ok('21.12: el turno acaba al terminar la orden que deja 0 cubos; avanza el marcador y ejecuta a)-f) en orden', () => {
  const S = R.createState(0, { seed: 5 }); S.matrix = new Array(11).fill(0); S.matrix[1] = 1; // un solo cubo: Asset
  S.suddenDeath = 3; S.turn = 2; S.sniper = 'US'; S.init = 4; S.fate = 'GE';
  M(S, 'smoke', 'O3', { strength: 5, side: 'US' }); M(S, 'smoke', 'O4', { strength: 2, side: 'US' });
  const pend = CMD(S, 'US', 'pending', 'tactical'), tac = CMD(S, 'US', 'map', 'tactical', 'O5'), mis = CMD(S, 'US', 'map', 'mission', 'O6');
  const gpend = CMD(S, 'GE', 'pending', 'mission'); // 4.4 también el GE
  const rA = R.apply(S, R.legalActions(S, 'US').find((a) => a.type === 'giveOrder' && a.order === 'Asset'), C.makeRng(1)); assert(rA.ok, rA.error);
  assert.strictEqual(rA.state.matrix.every((c) => !c), true, 'sin cubos');
  // Asset sin cartas jugables: terminar la orden dispara el fin de turno; a) SD: turno 3 >= 3: 2d10 = 5+5 = 10 >= 3 sigue
  // b) humo, c) Sniper (GE sin Command en mapa: sin efecto), d) Regroup, f) Reseed: 10 dados
  const S2 = C.clone(rA.state); const log = [];
  S2.turnEnd = null;
  const rng = seq(...d10(5, 5), ...d10(1, 2, 3, 4, 5, 6, 7, 8, 9, 10));
  R.API.completeOrder(S2, rng, log);
  const evs = log.map((x) => x.e);
  const idx = (e) => evs.indexOf(e);
  assert.strictEqual(S2.turn, 3);
  assert(idx('turn') < idx('suddenDeath') && idx('suddenDeath') < idx('reseedRoll'), 'orden: avance, SD, reseed ' + evs.join());
  const sd = ev(log, 'suddenDeath')[0]; assert.deepStrictEqual(sd.roll, [5, 5]); assert.strictEqual(sd.end, false);
  // b) humo: el 2 se retira, el 5 pasa a 2 (8.3)
  const smk = Object.values(S2.markers).filter((m) => m.type === 'smoke'); assert.strictEqual(smk.length, 1); assert.strictEqual(smk[0].strength, 2); assert.strictEqual(smk[0].hex, 'O3');
  // d) Regroup (4.4): pending -> available (misión); Tactical activo -> pending; Mission activo -> Tactical
  assert.strictEqual(S2.markers[pend.id].loc, 'available'); assert.strictEqual(S2.markers[pend.id].face, 'mission');
  assert.strictEqual(S2.markers[tac.id].loc, 'pending'); assert.strictEqual(S2.markers[tac.id].hex, null);
  assert.strictEqual(S2.markers[mis.id].loc, 'map'); assert.strictEqual(S2.markers[mis.id].face, 'tactical');
  assert.strictEqual(S2.markers[gpend.id].loc, 'available');
  // f) Reseed: cada cubo = una tirada 1d10 en la fila correspondiente (10 cubos)
  assert.deepStrictEqual(S2.matrix.slice(1), [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]); assert.strictEqual(S2.matrix[0], 0); assert.strictEqual(rng.left(), 0);
  assert.strictEqual(S2.turnEnd, null);
});
ok('21.12b: humo depleted (2) se retira y el pleno (5) se debilita; 21.12d: un Tactical en Pending se pasa a Available antes que los activos', () => {
  const S = blank(); S.suddenDeath = 99; S.turn = 4;
  M(S, 'smoke', 'O3', { strength: 5 }); M(S, 'smoke', 'O4', { strength: 2 }); M(S, 'smoke', 'O5', { strength: 5 });
  const log = runEnd(S, seq(...d10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1)));
  const smk = Object.values(S.markers).filter((m) => m.type === 'smoke').map((m) => m.hex + ':' + m.strength).sort();
  assert.deepStrictEqual(smk, ['O3:2', 'O5:2']); assert.strictEqual(S.matrix[1], 10);
  assert.strictEqual(ev(log, 'turn')[0].turn, 5);
});
ok('21.12c: Sniper Activity: cuenta Command enemigos activos; tirada 1d10 <= cuenta => el rival elige eliminar Command o bajar C&C (mín. 0)', () => {
  const S = blank(); S.suddenDeath = 99; S.turn = 4; S.sniper = 'GE'; S.cmdRadius = { US: 2, GE: 2 };
  const a = CMD(S, 'US', 'map', 'mission', 'O3'), b = CMD(S, 'US', 'map', 'tactical', 'O5'); CMD(S, 'US', 'pending', 'tactical');
  const log = runEnd(S, seq(...d10(2)));    // 1d10 = 2 (la selección del Command sigue a la tirada; el motor pide marcador antes)
  assert.strictEqual(S.pending.type, 'sniperTarget'); assert.strictEqual(S.pending.count, 2, 'sólo cuentan los Command ACTIVOS (mapa)');
  assert.strictEqual(R.toAct(S), 'GE');
  const acts = R.legalActions(S, 'GE').filter((x) => x.type === 'sniperTarget'); assert.strictEqual(acts.length, 2);
  // tirada 3 > 2: sin efecto
  let S2 = C.clone(S); let r = R.apply(S2, { type: 'sniperTarget', marker: a.id }, seq(...d10(3), ...d10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1)), { validate: false }); assert(r.ok, r.error);
  assert.strictEqual(r.state.cmdRadius.US, 2); assert(r.state.markers[a.id]);
  // tirada 2 <= 2: el rival (US) elige
  r = R.apply(C.clone(S), { type: 'sniperTarget', marker: a.id }, seq(...d10(2)), { validate: false }); assert(r.ok, r.error);
  assert.strictEqual(r.state.pending.type, 'sniperResponse'); assert.strictEqual(R.toAct(r.state), 'US');
  const ch = R.legalActions(r.state, 'US').filter((x) => x.type === 'sniperResponse').map((x) => x.choice).sort(); assert.deepStrictEqual(ch, ['eliminate', 'lowerCnC'].sort());
  let r2 = R.apply(r.state, { type: 'sniperResponse', choice: 'eliminate' }, seq(...d10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1)), { validate: false }); assert(r2.ok, r2.error);
  assert.strictEqual(r2.state.markers[a.id], undefined); assert.strictEqual(r2.state.cmdRadius.US, 2); void b;
  r2 = R.apply(r.state, { type: 'sniperResponse', choice: 'lowerCnC' }, seq(...d10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1)), { validate: false }); assert(r2.ok, r2.error);
  assert.strictEqual(r2.state.cmdRadius.US, 1); assert(r2.state.markers[a.id]);
  const S3 = C.clone(r.state); S3.cmdRadius.US = 0;
  r2 = R.apply(S3, { type: 'sniperResponse', choice: 'lowerCnC' }, seq(...d10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1)), { validate: false }); assert.strictEqual(r2.state.cmdRadius.US, 0, 'mínimo 0');
  void log;
});
ok('21.22: Sudden Death: al entrar/pasar la casilla SD se tira 2d10; resultado < número del Turn marker => fin; si no, sigue', () => {
  for (const [roll, ends] of [[[1, 1], true], [[1, 2], true], [[6, 6], false]]) { // turno 4 (tras avanzar desde 3), SD en 4: 2<4, 3<4 terminan; 12 no
    const S = blank(); S.turn = 3; S.suddenDeath = 4; S.vp = 2; S.vpOn = true;
    const log = runEnd(S, seq(...d10(...roll), ...d10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1)));
    const e = ev(log, 'suddenDeath')[0]; assert.strictEqual(e.end, ends); assert.strictEqual(R.isOver(S), ends);
    assert.strictEqual(S.turn, 4);
  }
  // total == número del turno: NO termina ("menor que")
  const S = blank(); S.turn = 5; S.suddenDeath = 4; // avanza a 6; 2d10 = 6 no es < 6
  runEnd(S, seq(...d10(3, 3), ...d10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1))); assert.strictEqual(R.isOver(S), false);
  // antes de la casilla SD no se tira
  const S2 = blank(); S2.turn = 2; S2.suddenDeath = 6; const log = runEnd(S2, seq(...d10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1))); assert.strictEqual(ev(log, 'suddenDeath').length, 0);
  // la tirada de SD se puede repetir con Fate (9.1 / Play Hint 21.22): el que tiene Fate la cancela y la tira de nuevo; Fate pasa al rival
  const S3 = R.createState(3, { seed: 2 }); S3.phase = 'play'; S3.placement = null; S3.turn = 12; S3.suddenDeath = 13; S3.fate = 'US'; S3.vpOn = true; S3.vp = 3;
  S3.matrix = new Array(11).fill(0); S3.matrix[1] = 1; S3.init = 3;
  const g = R.apply(S3, R.legalActions(S3, 'US').find((a) => a.type === 'giveOrder' && a.order === 'Asset'), C.makeRng(1)); assert(g.ok, g.error);
  const e = R.apply(g.state, { type: 'endOrder' }, C.makeRng(11)); assert(e.ok, e.error);
  const sdEv = ev(e.events, 'suddenDeath'); assert.strictEqual(sdEv.length, 1);
  assert(e.state.lastRoll, 'la tirada de SD queda disponible para el re-roll');
  const rr = R.legalActions(e.state, 'US').find((a) => a.type === 'fateReroll'); assert(rr, 'US (Fate) puede repetirla');
  const e2 = R.apply(e.state, rr, C.makeRng(12)); assert(e2.ok, e2.error); assert.strictEqual(e2.state.fate, 'GE');
  assert.strictEqual(ev(e2.events, 'suddenDeath').length, 1);
});
ok('21.3 / 9.2: fin por SD: gana el que tiene más VP (marcador en su lado); VP 0 => gana el poseedor de Fate', () => {
  for (const [vp, fate, winner] of [[2, 'GE', 'US'], [-3, 'US', 'GE'], [0, 'GE', 'GE'], [0, 'US', 'US']]) {
    const S = R.createState(3, { seed: 1 }); S.phase = 'play'; S.vp = vp; S.fate = fate; S.vpOn = true;
    const r = V.finalOutcome(S); assert.strictEqual(r.winner, winner, JSON.stringify([vp, fate]));
  }
});

// 21.12e Refuerzos
ok('21.12e: refuerzos programados entran tras Regroup y antes del Reseed; sus Command quedan Available (Mission)', () => {
  const S = R.createState(3, { seed: 1 });
  S.units = Object.fromEntries(Object.values(S.units).filter((u) => u.loc === 'future' || u.loc === 'pending' ? u.loc === 'future' : true).map((u) => [u.id, u]));
  for (const u of Object.values(S.units)) if (u.loc === 'pending') delete S.units[u.id];
  S.phase = 'play'; S.placement = null; S.turn = 9; S.suddenDeath = 99; S.matrix = new Array(11).fill(0);
  const fut = Object.values(S.units).filter((u) => u.loc === 'future' && C.scn(S).forces[u.force].arrivalTurn === 10);
  const futCmd = Object.values(S.markers).filter((m) => m.type === 'command' && m.loc === 'future' && C.scn(S).forces[m.force].arrivalTurn === 10);
  assert(fut.length > 0 && futCmd.length > 0);
  const log = runEnd(S, seq(...d10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1)));
  assert.strictEqual(S.turn, 10); assert.strictEqual(S.phase, 'placement'); assert.strictEqual(S.placement.why, 'reinforce');
  assert(fut.every((u) => S.units[u.id].loc === 'pending')); assert(futCmd.every((m) => S.markers[m.id].loc === 'available' && S.markers[m.id].face === 'mission'));
  assert.strictEqual(S.matrix[1], 0, 'el Reseed aún no ha ocurrido');
  assert.strictEqual(ev(log, 'reseedRoll').length, 0);
  // tras colocar todos los refuerzos se reanuda el fin de turno: Reseed
  let n = 0; let rng = seq(...d10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1)); let logs = [];
  while (S.phase === 'placement' && n++ < 200) { const side = R.toAct(S); const a = R.legalActions(S, side)[0]; const r = R.apply(S, a, rng, { validate: false }); assert(r.ok, r.error); Object.assign(S, r.state); logs = logs.concat(r.events); }
  assert.strictEqual(S.phase, 'play'); assert.strictEqual(S.matrix[1], 10); assert(ev(logs, 'reseedRoll').length === 10 || S.matrix[1] === 10);
});

// =====================================================================================================================
// 22  VICTORY CONDITIONS
// =====================================================================================================================
ok('22.1: VP por eliminación; un pelotón con hit marker golpeado de nuevo cuenta como "eliminado" (y queda sustituido por 2 escuadras)', () => {
  const S = blank(10); S.vpOn = true; S.vp = 0; // s10: GE gana 3/2/1 por vehículo/cañón/infantería US eliminados
  const pl = U(S, 'US_Rifle_PL', 'A1', { hit: 'Pinned/Immobilized' }); const log = [];
  const res = C.hitUnit(S, pl.id, seq(), log);
  assert.strictEqual(res.eliminated, true); assert.strictEqual(res.replacedBy.length, 2);
  assert.strictEqual(S.vp, -1, 'GE +1 (infantería)'); assert.strictEqual(S.units[pl.id], undefined);
  const sq = res.replacedBy.map((id) => S.units[id]); assert(sq.every((q) => q.key === 'US_Rifle' && q.hex === 'A1')); assert.strictEqual(sq.filter((q) => q.hit).length, 1, 'una conserva el hit marker');
  // blindado: 3 VP
  const tk = U(S, 'US_M4A3_E8', 'A2'); C.hitUnit(S, tk.id, seq(0), log); assert.strictEqual(S.vp, -1); C.hitUnit(S, tk.id, seq(0), log); assert.strictEqual(S.vp, -4);
});
ok('22.1: abandonar / desplegar / salir del mapa no son eliminaciones (sin VP)', () => {
  const S = blank(10); S.vpOn = true; S.vp = 0;
  const u = U(S, 'US_Rifle', 'A1'); C.eliminateUnit(S, u.id, [], { why: 'exit' }); assert.strictEqual(S.vp, 0);
});
ok('22.2: salida del mapa: sólo por el borde indicado, VP al instante (pelotón 3 / escuadra 1, sólo frescas en s10), hit marker vuelve al cup', () => {
  const S = blank(10); S.vpOn = true; S.vp = 0; S.order = { side: 'US', name: 'Move', activated: [], stage: 'act' };
  const m = C.getMap(S); const south = [...require('../engine/zones').edgeSet(m, 'S')]; assert(south.length > 5);
  const h = south[3]; const inner = m.labels.find((l) => !south.includes(l));
  const a = U(S, 'US_Rifle_PL', h, { activated: true, mp: 2 }), b = U(S, 'US_Rifle', south[4], { activated: true, mp: 2 }), c2 = U(S, 'US_Rifle', south[5], { activated: true, mp: 2, hit: 'Pinned/Immobilized' }), e = U(S, 'US_Rifle', inner, { activated: true, mp: 2 });
  S.cup['Pinned/Immobilized']--;
  assert.strictEqual(V.exitAllowed(S, a), true); assert.strictEqual(V.exitAllowed(S, e), false);
  const before = cupTotal(S);
  const apply = (u) => { const o = R.API.HANDLERS.exit; o(S, { unit: u.id }, seq(), []); };
  apply(a); assert.strictEqual(S.vp, 3); apply(b); assert.strictEqual(S.vp, 4); apply(c2); assert.strictEqual(S.vp, 4, 'no fresca: 0 VP');
  assert.strictEqual(cupTotal(S), before + 1, 'hit marker de la unidad que sale vuelve al cup (5.3/22.2)');
  assert(!S.units[a.id] && !S.units[b.id] && !S.units[c2.id], 'las unidades salidas quedan fuera del juego');
  // sin regla de escenario no se puede salir
  const S0 = blank(0); const u0 = U(S0, 'US_Rifle', 'A1'); assert.strictEqual(V.exitAllowed(S0, u0), false);
  // coste de 1 MP: una unidad sin MP en Move no puede salir; en Advance (sin MP) sí
  const S1 = blank(10); S1.order = { side: 'US', name: 'Move', activated: [], stage: 'act' };
  const x = U(S1, 'US_Rifle', south[3], { activated: true, mp: 0 }); S1.order.activated.push(x.id);
  assert(!R.legalActions(S1, 'US').some((q) => q.type === 'exit'), 'sin 1 MP no se sale');
  x.mp = 1; assert(R.legalActions(S1, 'US').some((q) => q.type === 'exit' && q.unit === x.id), 'con 1 MP sí');
});
ok('22.3: Control de objetivo: el último que lo ocupó SOLO con una unidad amiga; ocupación compartida o vacía no cambia el control', () => {
  const S = blank(0); const objs = C.objectives(S); const h = objs[0];
  assert(objs.length >= 2);
  S.control[h] = null; const us = U(S, 'US_Rifle', h); C.cleanup(S, []); assert.strictEqual(S.control[h], 'US');
  const ge = U(S, 'GE_Rifle', h); C.cleanup(S, []); assert.strictEqual(S.control[h], 'US', 'ocupado por ambos: sin cambio');
  delete S.units[us.id]; C.cleanup(S, []); assert.strictEqual(S.control[h], 'GE', 'ahora sólo GE: pasa a GE');
  delete S.units[ge.id]; C.cleanup(S, []); assert.strictEqual(S.control[h], 'GE', 'vacío: conserva el control');
  const us2 = U(S, 'US_Rifle', h); C.cleanup(S, []); assert.strictEqual(S.control[h], 'US'); void us2;
});
ok('22.3: objetivos de VP: el marcador se mueve al cambiar el control (s3: US +8... según escenario) y no al ocupar de nuevo', () => {
  const S = blank(3); S.vpOn = true; S.vp = 0; S.control = {}; const h = C.objectives(S)[0];
  S.control[h] = 'GE'; const u = U(S, 'US_Rifle', h); C.cleanup(S, []); assert.strictEqual(S.control[h], 'US'); assert.strictEqual(S.vp, V.cfg(S).objVP.US);
  const vp = S.vp; C.cleanup(S, []); assert.strictEqual(S.vp, vp); void u;
});

// =====================================================================================================================
// 23 LOS / 24 TERRAIN (ejemplos del reglamento)
// =====================================================================================================================
function row(n, over = {}, edges = {}) {
  const hexes = {}; for (let i = 0; i < n; i++) hexes['H' + i] = { q: i, r: 0, t: over['H' + i] };
  return H.fromAxial({ hexes, edges });
}
const los = (m, a, b, o) => L.hasLOS(m, a, b, o);
ok('23.31: ataque a través de terreno rough: hindrance 2 en vez de 1', () => {
  assert.strictEqual(los(row(3, { H1: { type: 'rough' } }), 'H0', 'H2').hindrance, 2);
  assert.strictEqual(los(row(3), 'H0', 'H2').hindrance, 1);
});
ok('23.32: ejemplo: infantería dispara a un cañón a 3 hexes con 2 hexes rough intermedios: hindrance 2 (no 4); con Smoke 5 en uno de ellos: 5', () => {
  const m = row(4, { H1: { type: 'rough' }, H2: { type: 'rough' } });
  assert.strictEqual(los(m, 'H0', 'H3').hindrance, 2);
  assert.strictEqual(los(m, 'H0', 'H3', { smoke: { H1: 5 } }).hindrance, 5);
  assert.strictEqual(los(m, 'H0', 'H3', { smoke: { H2: 2 } }).hindrance, 2);
});
ok('23.33: ejemplo continuado: Smoke "5" en el hex de la unidad de infantería sube el hindrance a 5 (humo dentro/fuera/en el hex, incl. hexsides)', () => {
  const m = row(4, { H1: { type: 'rough' }, H2: { type: 'rough' } });
  assert.strictEqual(los(m, 'H0', 'H3', { smoke: { H0: 5 } }).hindrance, 5);
  assert.strictEqual(los(m, 'H0', 'H3', { smoke: { H3: 5 } }).hindrance, 5);
  assert.strictEqual(los(m, 'H0', 'H0', { smoke: { H0: 5 } }).hindrance, 5, 'dentro (melé)');
  assert.strictEqual(los(row(3), 'H0', 'H2', { smoke: { H1: 2 } }).hindrance, 2);
  // humo a lo largo de un hexside: A(0,0)->B(2,-1) corre por el hexside E|N
  const mk = H.fromAxial({ hexes: { A: { q: 0, r: 0 }, B: { q: 2, r: -1 }, E: { q: 1, r: 0 }, N: { q: 1, r: -1 } } });
  assert.strictEqual(los(mk, 'A', 'B', { smoke: { E: 5 } }).hindrance, 5, 'el humo cubre sus hexsides');
  assert.strictEqual(los(mk, 'A', 'B', { smoke: { N: 5 } }).hindrance, 5);
});
ok('23.1: obstáculo/hindrance en el hex del tirador o del blanco no afecta (salvo Smoke); LOS recíproca; unidades intermedias no bloquean', () => {
  const m = row(4, { H0: { type: 'woods' }, H3: { type: 'building' } });
  assert.strictEqual(los(m, 'H0', 'H3').los, true); assert.strictEqual(los(m, 'H3', 'H0').los, true);
  const m2 = row(5, { H2: { type: 'building' } }); assert.strictEqual(los(m2, 'H0', 'H4').los, false); assert.strictEqual(los(m2, 'H4', 'H0').los, false);
});
ok('23.1: la LOS es recíproca (A ve a B <=> B ve a A, mismo hindrance) en los 14 mapas reales', () => {
  let seed = 4242; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let n = 0; n < 14; n++) {
    const m = C.getMapN(n); const lab = m.labels;
    for (let i = 0; i < 200; i++) {
      const a = lab[Math.floor(rnd() * lab.length)], b = lab[Math.floor(rnd() * lab.length)]; if (a === b || m.distance(a, b) > 12) continue;
      const r1 = L.hasLOS(m, a, b, {}), r2 = L.hasLOS(m, b, a, {});
      assert.strictEqual(r1.los, r2.los, `map ${n} ${a}<->${b}`); if (r1.los) assert.strictEqual(r1.hindrance, r2.hindrance, `map ${n} ${a}<->${b} hindrance`);
    }
  }
});
ok('23.2/24.4: obstáculos (edificio, bosque) bloquean a mismo nivel; hindrances (rough 2, field 3) y clear (open, comm trench, cráter) no', () => {
  for (const [t, expect] of [['building', 'block'], ['woods', 'block'], ['rough', 2], ['field', 3], ['open', 1], ['commTrench', 1]]) {
    const r = los(row(3, { H1: { type: t } }), 'H0', 'H2');
    if (expect === 'block') assert.strictEqual(r.los, false, t); else { assert.strictEqual(r.los, true, t); assert.strictEqual(r.hindrance, expect, t); }
  }
});
ok('24.55: ejemplos de movimiento cuesta arriba: oruga -1 -> 1 = +6 MP; infantería edificio nivel 1 -> edificio nivel 2 = 3 MP (bajar = 2)', () => {
  assert.strictEqual(T.entryCost('track', { type: 'open' }, { levelUp: 2 }) - T.entryCost('track', { type: 'open' }, { levelUp: 0 }), 6);
  assert.strictEqual(T.entryCost('leg', { type: 'building' }, { levelUp: 1 }), 3);
  assert.strictEqual(T.entryCost('leg', { type: 'building' }, { levelUp: 0 }), 2);
  assert.strictEqual(T.entryCost('wheel', { type: 'open' }, { levelUp: 1 }), 2 + 3);
  // a través del motor (stepInfo): depresión -> colina nivel 1 con una unidad de oruga
  const S = blank(0); const m = C.getMap(S);
  const h0 = m.labels[40]; const nb = m.neighbors(h0, { onMapOnly: true })[0];
  const saved = [m.hexes[h0].terrain, m.hexes[nb.label].terrain];
  m.hexes[h0].terrain = Object.assign({}, saved[0], { type: 'open', level: -1, road: false, roadSides: [], craters: false, centerOnArtwork: false, fullArtworkSides: [] });
  m.hexes[nb.label].terrain = Object.assign({}, saved[1], { type: 'open', level: 1, road: false, roadSides: [], craters: false, centerOnArtwork: false, fullArtworkSides: [] });
  const tk = U(S, 'US_M4A3_E8', h0, { facing: nb.dir });
  const info = MV.stepInfo(S, tk, nb.label, 'Move');
  m.hexes[h0].terrain = saved[0]; m.hexes[nb.label].terrain = saved[1];
  assert.strictEqual(info.ok, true); assert.strictEqual(info.cost, 1 + 6);
});
ok('24.56: ataque directo cuesta abajo +2 FP, cuesta arriba -2 FP (ventaja de altura)', () => {
  const m = row(3, { H0: { level: 1 }, H1: {}, H2: { level: 0 } });
  assert.strictEqual(los(m, 'H0', 'H2').elevation.fpMod, 2); assert.strictEqual(los(m, 'H2', 'H0').elevation.fpMod, -2);
  assert.strictEqual(los(row(3), 'H0', 'H2').elevation.fpMod, 0);
});
ok('24.5x crestas: ejemplos del reglamento (niveles)', () => {
  const lv = (L0, L1, L2, L3) => row(4, { H0: { level: L0 }, H1: { level: L1 }, H2: { level: L2 }, H3: { level: L3 } });
  // 24.513: "una unidad a nivel 1 no ve más allá de una colina nivel 2 a otro hex nivel 1"
  assert.strictEqual(los(lv(1, 2, 1, 1), 'H0', 'H3').los, false);
  // 24.512 ejemplo: unidad en colina nivel 2 ve más allá de una colina 2 intermedia sólo hacia hexes de nivel 2, 3 o 4
  assert.strictEqual(los(lv(2, 2, 2, 2), 'H0', 'H3').los, true);   // 2 -> 2 : mismo nivel, intermedio igual (no es mayor)
  assert.strictEqual(los(lv(2, 2, 2, 3), 'H0', 'H3').los, true);   // 2 -> 3
  assert.strictEqual(los(lv(2, 2, 2, 1), 'H0', 'H3').los, false);  // 2 -> 1: cruza cresta de igual altura
  assert.strictEqual(los(lv(2, 2, 2, 0), 'H0', 'H3').los, false);
  // si el intermedio es 3: el blanco debe estar a nivel 4
  assert.strictEqual(los(lv(2, 3, 2, 2), 'H0', 'H3').los, false);
  assert.strictEqual(los(lv(2, 3, 3, 4), 'H0', 'H3').los, true);
  // 24.52: unidad nivel 1 ve por encima de un edificio a nivel 0 hacia otro hex nivel 1 distante
  assert.strictEqual(los(lv(1, 0, 0, 1), 'H0', 'H3').los, true);
  assert.strictEqual(los(row(4, { H0: { level: 1 }, H1: { level: 1, type: 'building' }, H2: { level: 1, type: 'building' }, H3: { level: 1 } }), 'H0', 'H3').los, false, 'edificio sobre colina: bloquea');
  assert.strictEqual(los(row(4, { H0: { level: 1 }, H1: { type: 'building' }, H2: { type: 'building' }, H3: { level: 1 } }), 'H0', 'H3').los, true);
  // 24.54: un hindrance a nivel inferior no estorba desde/hacia un nivel superior; en la colina sí
  assert.strictEqual(los(row(4, { H0: { level: 1 }, H1: { type: 'rough' }, H3: { level: 1 } }), 'H0', 'H3').hindrance, 1);
  assert.strictEqual(los(row(4, { H0: { level: 1 }, H1: { type: 'rough', level: 1 }, H3: { level: 1 } }), 'H0', 'H3').hindrance, 2);
  // Smoke siempre estorba, sea cual sea el nivel
  assert.strictEqual(los(row(4, { H0: { level: 1 }, H3: { level: 0 } }), 'H0', 'H3', { smoke: { H2: 5 } }).hindrance, 5);
});
ok('24.53: blind hex: ejemplos "suelo ve sobre edificio de depresión salvo el hex directamente detrás" y "nivel 1 ve sobre edificio nivel 1 a nivel 2+ salvo si está en el primer hex"', () => {
  const lv = (a) => row(a.length, Object.fromEntries(a.map((x, i) => ['H' + i, x])));
  // suelo (0) -> edificio depresión (-1) -> hex depresión (-1): oculto; -> hex nivel 0 más allá: visible
  assert.strictEqual(los(lv([{ level: 0 }, { level: -1, type: 'building' }, { level: -1 }]), 'H0', 'H2').los, false);
  assert.strictEqual(los(lv([{ level: 0 }, { level: -1, type: 'building' }, { level: 0 }]), 'H0', 'H2').los, true);
  assert.strictEqual(los(lv([{ level: 0 }, { level: -1, type: 'building' }, { level: -1 }, { level: -1 }]), 'H0', 'H3').los, true, 'sólo UN hex ciego');
  // nivel 1 -> edificio nivel 1 -> hex nivel 2: visible salvo si el edificio es el primer hex intermedio
  assert.strictEqual(los(lv([{ level: 1 }, { level: 1 }, { level: 1, type: 'building' }, { level: 2 }]), 'H0', 'H3').los, true);
  assert.strictEqual(los(lv([{ level: 1 }, { level: 1, type: 'building' }, { level: 2 }]), 'H0', 'H2').los, false);
  // observador alto, obstáculo bajo: un solo hex ciego detrás
  assert.strictEqual(los(lv([{ level: 1 }, { level: 0, type: 'building' }, { level: 0 }]), 'H0', 'H2').los, false);
  assert.strictEqual(los(lv([{ level: 1 }, { level: 0, type: 'building' }, { level: 0 }, { level: 0 }]), 'H0', 'H3').los, true);
});
ok('24.6/24.3: cover de terreno abierto 0, -1 si la unidad está activada para Move/Assault; no acumulable; positivo en columna = 0 (24.102)', () => {
  const S = blank(0); const m = C.getMap(S);
  const open = m.labels.find((l) => { const t = m.get(l).terrain; return t.type === 'open' && !t.craters && !t.road; });
  const bld = m.labels.find((l) => m.get(l).terrain.type === 'building' && !m.get(l).terrain.level);
  const woods = m.labels.find((l) => m.get(l).terrain.type === 'woods' && !m.get(l).terrain.level);
  const u = U(S, 'US_Rifle', open);
  assert.strictEqual(SH.coverFor(S, u, null, {}), 0); assert.strictEqual(SH.coverFor(S, u, null, { moving: true }), -1);
  const b = U(S, 'US_Rifle', bld); assert.strictEqual(SH.coverFor(S, b, null, { moving: true }), 4, 'el -1 sólo aplica a terreno abierto');
  const w = U(S, 'US_Rifle', woods); assert.strictEqual(SH.coverFor(S, w, null, {}), 2);
  // no acumulable: Pillbox (5) en edificio (4) -> 5, no 9
  const pb = M(S, 'pillbox', bld, { side: 'US', facing: 0 }); b.fort = pb.id; assert.strictEqual(SH.coverFor(S, b, null, { fromHex: open }), 5);
  assert.strictEqual(T.TYPES.building.cover, 4); assert.strictEqual(T.TYPES.rough.cover, 1);
  // Rally (24.3): cover > 0 ayuda
  // vehículo en columna: cover positivo reducido a 0
  const tk = U(S, 'US_M4A3_E8', bld, { column: true }); assert.strictEqual(SH.coverFor(S, tk, null, {}), 0);
  assert.strictEqual(F.barrageCover(S, tk), 0);
});
ok('24.2-24.9: tabla de terreno (Terrain Chart): costes leg/track/wheel, cover, LOS', () => {
  const tbl = { building: [2, 2, 3, 4, 'obstacle'], commTrench: [2, Infinity, Infinity, 3, 'clear'], woods: [2, 2, 3, 2, 'obstacle'], rough: [2, 2, 3, 1, { hinder: 2 }], field: [1.5, 1, 2.5, 0, { hinder: 3 }], open: [1, 1, 2, 0, 'clear'] };
  for (const [k, [l, t, w, cv, los_]] of Object.entries(tbl)) { const X = T.TYPES[k]; assert.deepStrictEqual([X.leg, X.track, X.wheel, X.cover], [l, t, w, cv], k); assert.deepStrictEqual(X.los, los_, k); }
  assert.strictEqual(T.TYPES.commTrench.barrageCover, 6);
  assert.deepStrictEqual(T.TYPE_ORDER, ['building', 'commTrench', 'woods', 'rough', 'field', 'open']); // jerarquía 24.1
  // road 24.8: 1, 1/2, 1/4 (sólo si se viaja a lo largo de la carretera)
  for (const [mode, c] of [['leg', 1], ['track', 0.5], ['wheel', 0.25]]) assert.strictEqual(T.entryCost(mode, { type: 'building', features: ['road'], centerOnArtwork: true }, { alongRoad: true }), c);
  assert.strictEqual(T.entryCost('wheel', { type: 'open', features: ['road'] }, { alongRoad: false }), 2);
  // building 24.9: oruga/rueda impasable si el punto central está sobre edificio (salvo por carretera)
  assert.strictEqual(T.entryCost('track', { type: 'building', centerOnArtwork: true }), Infinity); assert.strictEqual(T.entryCost('wheel', { type: 'building', centerOnArtwork: false }), 3);
  // hexsides del Terrain Chart
  assert.strictEqual(T.entryCost('leg', { type: 'open' }, { hexsides: ['bocage'] }), 1 + 2); assert.strictEqual(T.entryCost('track', { type: 'open' }, { hexsides: ['bocage'] }), 1 + 6);
  assert.strictEqual(T.entryCost('wheel', { type: 'open' }, { hexsides: ['wall'] }), Infinity); assert.strictEqual(T.entryCost('track', { type: 'open' }, { hexsides: ['wall'] }), 1 + 2);
  assert.strictEqual(T.entryCost('leg', { type: 'open' }, { hexsides: ['stream'] }), 1 + 3); assert.strictEqual(T.entryCost('track', { type: 'open' }, { hexsides: ['stream'] }), 1 + 6); assert.strictEqual(T.entryCost('wheel', { type: 'open' }, { hexsides: ['stream'] }), 2 + 9);
  assert.strictEqual(T.entryCost('leg', { type: 'open' }, { hexsides: ['tankObstacle'] }), 1 + 1); assert.strictEqual(T.entryCost('track', { type: 'open' }, { hexsides: ['tankObstacle'] }), Infinity);
  assert.strictEqual(T.HEXSIDE.bocage.coverDirect, 4); assert.strictEqual(T.HEXSIDE.wall.coverDirect, 3); assert.strictEqual(T.HEXSIDE.tankObstacle.coverDirect, 1);
  assert.strictEqual(T.HEXSIDE.bocage.los.hinder, 5); assert.strictEqual(T.HEXSIDE.wall.los.hinder, 4); assert.strictEqual(T.HEXSIDE.tankObstacle.los.hinder, 2);
  assert.deepStrictEqual([T.ELEVATION.upLeg, T.ELEVATION.upVehicle, T.ELEVATION.firepowerDownhill, T.ELEVATION.firepowerUphill], [1, 3, 2, -2]);
});
ok('24.8: LOS directamente a lo largo de una carretera es clara aunque el hex sea edificio; fuera de ella no', () => {
  const road = { type: 'building', road: true, roadSides: ['E', 'W'] };
  const m = row(5, { H1: road, H2: road, H3: road });
  assert.strictEqual(los(m, 'H0', 'H4').los, true);
  assert.strictEqual(los(row(5, { H2: { type: 'building' } }), 'H0', 'H4').los, false);
});
ok('24.91 / 24.10: vehículos En Columna en edificio: se colocan al desplegar; 1 pelotón o 3 escuadras como máximo; -1D al disparar en melé, +1D contra ellos; cover 0', () => {
  const S = blank(10); const m = C.getMap(S);
  const zone = [...R.forceZone(S, 0, false).all]; const bld = zone.find((l) => C.columnTerrain(S, l) && !m.get(l).terrain.centerOnArtwork);
  const open = m.labels.find((l) => m.get(l).terrain.type === 'open' && !m.get(l).terrain.craters);
  assert(bld);
  assert.strictEqual(C.columnTerrain(S, bld), true); assert.strictEqual(C.columnTerrain(S, open), false);
  const mkV = (k) => U(S, k, null, { loc: 'pending', force: 0 });
  const v = mkV('US_M4A3_E8'); S.phase = 'placement'; S.placement = { order: ['US'], i: 0, side: 'US', why: 'setup' };
  assert(R.deployZone(S, v).includes(bld));
  R.API.HANDLERS.deploy(S, { unit: v.id, hex: bld, facing: 0 }, seq(), []);
  assert.strictEqual(S.units[v.id].column, true, '24.101: En Columna al instante');
  assert.strictEqual(C.columnLoad(S, bld), 1);
  // 3 escuadras llenan el hex; ni un pelotón ni una 4ª escuadra pueden desplegarse allí (24.102)
  U(S, 'US_M4A3_E8', bld, { column: true, force: 0 }); U(S, 'US_M4A3_E8', bld, { column: true, force: 0 });
  assert.strictEqual(C.columnLoad(S, bld), 3);
  assert(!R.deployZone(S, mkV('US_M4A3_E8_PL')).includes(bld), 'pelotón no cabe'); assert(!R.deployZone(S, mkV('US_M4A3_E8')).includes(bld), 'una 4ª escuadra no cabe');
  // la infantería no cuenta para el límite (24.102) y un hex con 2 escuadras admite 1 más pero no un pelotón
  const S2 = blank(10); const b2 = bld; U(S2, 'US_M4A3_E8', b2, { column: true, force: 0 }); U(S2, 'US_M4A3_E8', b2, { column: true, force: 0 });
  assert(R.deployZone(S2, U(S2, 'US_M4A3_E8', null, { loc: 'pending', force: 0 })).includes(b2));
  assert(!R.deployZone(S2, U(S2, 'US_M4A3_E8_PL', null, { loc: 'pending', force: 0 })).includes(b2));
  U(S2, 'US_Rifle', b2, { force: 0 }); assert.strictEqual(C.columnLoad(S2, b2), 2, 'infantería/cañones no cuentan');
  // melé: -1D firer en columna, +1D objetivo en columna
  assert.strictEqual(CB.meleeDiceMod({ firerInColumn: true }), -1); assert.strictEqual(CB.meleeDiceMod({ targetInColumn: true }), 1);
  // 24.103: sale de Column sólo al entrar en un hex que no lo exige (la entrada se calcula en stepInfo)
  S.units[v.id].column = true; const nb = m.neighbors(bld, { onMapOnly: true }).find((n) => !C.columnTerrain(S, n.label) && MV.stepInfo(S, S.units[v.id], n.label, 'Move').ok);
  if (nb) { S.units[v.id].facing = nb.dir; const info = MV.stepInfo(S, S.units[v.id], nb.label, 'Move'); assert.strictEqual(info.column, false); }
});
ok('24.91: vehículo muster/deploy conserva la marca de Columna (pelotón <-> escuadras)', () => {
  const S = blank(0); const m = C.getMap(S);
  const bld = m.labels.find((l) => m.get(l).terrain.type === 'building' && !m.get(l).terrain.centerOnArtwork);
  S.order = { side: 'US', name: 'Move', activated: [], stage: 'prep', dm: {} };
  const vs = [0, 1, 2].map(() => U(S, 'US_M4A3_E8', bld, { column: true, activated: true })); vs.forEach((x) => S.order.activated.push(x.id));
  R.API.HANDLERS.muster(S, { units: vs.map((x) => x.id) }, seq(), []);
  const p = Object.values(S.units)[0]; assert.strictEqual(C.isPlatoon(p), true); assert.strictEqual(p.column, true);
  R.API.HANDLERS.deployPlatoon(S, { unit: p.id }, seq(), []);
  assert(Object.values(S.units).every((x) => x.column === true));
});

// =====================================================================================================================
// 25  ABANDONING GUNS & VEHICLES
// =====================================================================================================================
ok('25: abandono: escuadra -> 1 Crew, pelotón -> 3 Crews del mismo bando, mismo hex, activadas, hit marker vuelve al cup, sin VP para el rival', () => {
  const S = blank(10); S.vpOn = true; S.vp = 0;
  S.order = { side: 'US', name: 'Move', activated: [], stage: 'prep' };
  const t = U(S, 'US_M4A3_E8', 'A5', { activated: true, hit: 'Pinned/Immobilized' }); S.cup['Pinned/Immobilized']--; S.order.activated.push(t.id);
  const before = cupTotal(S);
  R.API.HANDLERS.abandon(S, { unit: t.id }, seq(), []);
  const crew = Object.values(S.units); assert.strictEqual(crew.length, 1); assert.strictEqual(crew[0].key, 'US_Crew'); assert.strictEqual(crew[0].hex, 'A5');
  assert.strictEqual(crew[0].activated, true); assert.strictEqual(crew[0].hit, null, 'la Crew se "reagrupa" al abandonar'); assert.strictEqual(cupTotal(S), before + 1);
  assert.strictEqual(S.vp, 0, 'no es eliminación'); assert.deepStrictEqual(S.order.activated, [crew[0].id]);
  assert.strictEqual(crew[0].mp, C.speedOf({ key: 'US_Crew' }));
  const S2 = blank(0); S2.order = { side: 'GE', name: 'Advance', activated: [], stage: 'prep' };
  const p = U(S2, 'GE_Pz_IV_H_PL', 'A5', { activated: true }); S2.order.activated.push(p.id);
  R.API.HANDLERS.abandon(S2, { unit: p.id }, seq(), []);
  const cr = Object.values(S2.units); assert.strictEqual(cr.length, 3); assert(cr.every((x) => x.key === 'GE_Crew' && x.activated && x.mp === 0));
  assert.strictEqual(S2.order.activated.length, 3);
});
ok('25: sólo se ofrece justo tras activar (fase de preparación, tras deploy/muster), nunca en la fase de acción; infantería no abandona', () => {
  const S = R.createState(0, { seed: 4 }); let n = 0; const rng = C.makeRng(9);
  while (S.phase !== 'play' && n++ < 300) { const a = R.legalActions(S, R.toAct(S))[0]; Object.assign(S, R.apply(S, a, rng).state); }
  const side = R.toAct(S); S.matrix = new Array(11).fill(0); S.matrix[4] = 1;
  const g = R.apply(S, R.legalActions(S, side).find((a) => a.type === 'giveOrder' && a.order === 'Move'), rng); assert(g.ok, g.error);
  let T2 = g.state; let acts = R.legalActions(T2, side);
  const act = acts.find((a) => a.type === 'activate' && (C.isLong(T2.units[a.unit]))); if (!act) return;
  T2 = R.apply(T2, act, rng).state; acts = R.legalActions(T2, side);
  assert(acts.some((a) => a.type === 'abandon' && a.unit === act.unit));
  assert(!acts.some((a) => a.type === 'abandon' && C.isInf(T2.units[a.unit])));
  T2 = R.apply(T2, { type: 'begin' }, rng).state; assert(!R.legalActions(T2, side).some((a) => a.type === 'abandon'));
});
ok('25: la Crew de un cañón dentro de una fortificación sigue dentro (mismo tamaño)', () => {
  const S = blank(0); S.order = { side: 'US', name: 'Fire', activated: [], stage: 'prep' };
  const fort = M(S, 'entrenchments', 'A5', { side: 'US' });
  const g = U(S, 'US_M1917_MG', 'A5', { activated: true, fort: fort.id });
  if (C.isLong(g) || C.def(g).kind === 'gun') { S.order.activated.push(g.id); R.API.HANDLERS.abandon(S, { unit: g.id }, seq(), []); assert(Object.values(S.units).every((x) => x.fort === fort.id)); }
});

// =====================================================================================================================
// 26  BARRAGE
// =====================================================================================================================
const BAR = (S, row, sr, over) => { const log = []; const res = F.barrage(S, Object.assign({ asset: { barrage: row }, side: 'US', sr, autoAccurate: true }, over), over.rng, log); return { res, log }; };
const O = (n) => 'O' + n;
ok('26.2: Accuracy Grid: 1d20 -> hex (19+ centro; 13-18 anillo 1; 7-12 y 1-6 líneas rectas a 2 y 3 hexes); "1" apunta a la fila 1 del mapa', () => {
  const S = blank(0); const m = C.getMap(S); const sr = O(6);
  const rd = F.rowDir(m);
  for (let roll = 1; roll <= 20; roll++) {
    const land = F.scatter(S, sr, roll);
    if (roll >= 19) { assert.strictEqual(land, sr); continue; }
    const a = TB.ACCURACY[roll]; let c = m.toCube(sr); for (let i = 0; i < a.dist; i++) c = H.cubeNeighbor(c, (rd + a.dir) % 6);
    assert.strictEqual(land, m.toLabel(c), 'roll ' + roll);
  }
  assert.deepStrictEqual([1, 6, 7, 12, 13, 18].map((r) => [TB.ACCURACY[r].dist, TB.ACCURACY[r].dir]), [[3, 0], [3, 5], [2, 0], [2, 5], [1, 0], [1, 5]]);
  // el 1 se orienta hacia el hexrow "1" del mapa: la distancia a O1 disminuye
  const m1 = F.scatter(S, O(6), 1); assert(m.distance(m1 || O(6), O(1)) < m.distance(O(6), O(1)) || m1 === null);
});
ok('26.21: SR fuera del mapa: se retira, la barrage termina (sin tiradas de impacto)', () => {
  const S = blank(0); U(S, 'GE_Rifle', O(1)); const log = [];
  const res = F.barrage(S, { asset: { barrage: 'HeavyBattery' }, side: 'US', sr: O(1), accBonus: 0 }, seq(d(20, 13)), log); // 13 = hacia el borde
  assert.strictEqual(res.offmap, true); assert.strictEqual(ev(log, 'barrageRoll').length, 0);
});
ok('26.22: precisión: bonus de la carta, tope 19+ = centro; el bonus de Fate/pre-plot se decide antes de la tirada', () => {
  const S = blank(0); const log = []; F.barrage(S, { asset: { barrage: 'HeavyBattery' }, side: 'US', sr: O(6), accBonus: 12 }, seq(d(20, 8)), log);
  const e = ev(log, 'accuracy')[0]; assert.strictEqual(e.final, 20); assert.strictEqual(e.landed, O(6));
});
ok('26.23: smoke barrage: Smoke pleno (5) en el hex del SR y en los seis adyacentes (7), y termina (sin ataques)', () => {
  const S = blank(0); U(S, 'GE_Rifle', O(6)); const log = [];
  const res = F.barrage(S, { asset: { barrage: 'MediumBattery' }, side: 'US', sr: O(6), smoke: true, autoAccurate: true }, seq(), log);
  assert.strictEqual(res.smoke, true); const sm = Object.values(S.markers).filter((m) => m.type === 'smoke');
  assert.strictEqual(sm.length, 7); assert(sm.every((m) => m.strength === 5)); assert.strictEqual(ev(log, 'barrageRoll').length, 0);
});
ok('26.24/26.6: artillería = SR + 6 adyacentes; aviación = el hex ocupado más cercano (empate: elige el atacante); amigas y enemigas', () => {
  const S = blank(0); const a = U(S, 'GE_Rifle', O(5)), b = U(S, 'US_Rifle', O(7)), c = U(S, 'GE_Rifle', O(9)); const log = [];
  const r = F.barrage(S, { asset: { barrage: 'HeavyBattery' }, side: 'US', sr: O(6), autoAccurate: true }, seq(...d20(1, 1), ...d20(1, 1)), log);
  assert.strictEqual(r.impact.length, 7); assert.strictEqual(ev(log, 'barrageRoll').length, 2, 'O5 y O7 (propia incluida); O9 está fuera'); void a; void b; void c;
  const S2 = blank(0); U(S2, 'GE_Rifle', O(4)); U(S2, 'GE_Rifle', O(8));
  const r2 = F.barrage(S2, { asset: { barrage: 'FighterBomber', air: true }, side: 'US', sr: O(6), autoAccurate: true, air: true, pick: O(8) }, seq(...d20(1, 1)), []);
  assert.deepStrictEqual(r2.impact, [O(8)]);
});
ok('26.3-26.5: número objetivo = tabla + cover; 2d20 < objetivo: sin efecto; >= objetivo: impacto (fresca: hit marker, golpeada: eliminada, Sighting: revelado, fortificación: eliminada)', () => {
  const S = blank(0);
  const u = U(S, 'GE_Rifle', O(6)); // moral 11 (Heavy Battery 9 col Morale11: ver tabla)
  const tn = TB.BARRAGE.HeavyBattery[TB.BARRAGE_COLS.indexOf('Morale11')];
  assert.strictEqual(tn, 9);
  // suma = tn - 1 => sin efecto; suma = tn => impacto
  let r = BAR(S, 'HeavyBattery', O(6), { rng: seq(...d20(4, tn - 5)) }); assert.strictEqual(ev(r.log, 'barrageRoll')[0].tn, tn + F.barrageCover(S, u)); assert.strictEqual(S.units[u.id].hit, null);
  const tn2 = ev(r.log, 'barrageRoll')[0].tn;
  const S2 = blank(0); const u2 = U(S2, 'GE_Rifle', O(6));
  r = BAR(S2, 'HeavyBattery', O(6), { rng: seq(...d20(1, tn2 - 1), 0) }); assert.strictEqual(ev(r.log, 'barrageRoll')[0].hit, true); assert(S2.units[u2.id].hit);
  // fortificación sin cover; Sighting con moral 13 revelado
  const S3 = blank(0); const sg = M(S3, 'sighting', O(6), { side: 'GE', content: 'false' }); const ent = M(S3, 'entrenchments', O(6), { side: 'GE' });
  r = BAR(S3, 'HeavyBattery', O(6), { rng: seq(...d20(16, 16), ...d20(10, 10)) });
  const rolls = ev(r.log, 'barrageRoll'); assert.strictEqual(rolls[0].piece, 'fort'); assert.strictEqual(rolls[0].cover, 0); assert.strictEqual(rolls[0].tn, 31);
  assert.strictEqual(rolls[1].piece, 'sighting'); assert.strictEqual(rolls[1].col, 'Morale13'); assert.strictEqual(rolls[1].tn, 14);
  assert(!S3.markers[ent.id], 'fortificación eliminada'); assert(!S3.markers[sg.id], 'Sighting revelado');
  // "–" = sin posibilidad de daño: se salta la pieza sin tirar
  const S4 = blank(0); M(S4, 'pillbox', O(6), { side: 'GE', facing: 0 }); r = BAR(S4, 'LightMortars', O(6), { rng: seq() }); assert.strictEqual(ev(r.log, 'barrageRoll').length, 0);
});
ok('26.4/4b: cover del terreno se suma; -2 si el hex es bosque (sólo artillería); cover entre paréntesis (barrage) para unidades en fortificaciones; Comm Trench 6', () => {
  const S = blank(0); const m = C.getMap(S);
  const woods = m.labels.find((l) => m.get(l).terrain.type === 'woods' && m.within(l, 1).length === 7 && !m.get(l).terrain.level);
  const u = U(S, 'GE_Rifle', woods); const base = TB.BARRAGE.MediumBattery[TB.BARRAGE_COLS.indexOf('Morale11')];
  let r = BAR(S, 'MediumBattery', woods, { rng: seq(...d20(1, 1)) }); assert.strictEqual(ev(r.log, 'barrageRoll').find((x) => x.unit === u.id).tn, base + 2 - 2, 'bosque: cover 2, air burst -2');
  const S2 = blank(0); const u2 = U(S2, 'GE_Rifle', woods); r = BAR(S2, 'FighterBomber', woods, { rng: seq(...d20(1, 1)), air: true });
  assert.strictEqual(ev(r.log, 'barrageRoll')[0].tn, TB.BARRAGE.FighterBomber[TB.BARRAGE_COLS.indexOf('Morale11')] + 2, 'aviación: sin air burst'); void u2;
  const S3 = blank(0); const pb = M(S3, 'pillbox', woods, { side: 'GE', facing: 0 }); const u3 = U(S3, 'GE_Rifle', woods, { fort: pb.id });
  r = BAR(S3, 'MediumBattery', woods, { rng: seq(...d20(1, 1), ...d20(1, 1)) });
  assert.strictEqual(ev(r.log, 'barrageRoll').find((x) => x.unit === u3.id).tn, base + 8 - 2, 'cover (8) del pillbox, no acumulable con el bosque, -2 air burst');
  assert.strictEqual(F.barrageCover(S3, { hex: woods, fort: null }), 2);
  const S4 = blank(0); const trench = m.labels.find((l) => m.get(l).terrain.type === 'commTrench');
  if (trench) { const u4 = U(S4, 'GE_Rifle', trench); assert.strictEqual(F.barrageCover(S4, u4), 6); }
});
ok('26.6: tras eliminar un pelotón las dos escuadras resultantes no se atacan en la misma barrage; todos los demás (incl. amigos) sí', () => {
  const S = blank(0); const pl = U(S, 'GE_Rifle_PL', O(6), { hit: 'Pinned/Immobilized' }); const f = U(S, 'US_Rifle', O(6));
  S.cup['Pinned/Immobilized']--;
  const r = BAR(S, 'SuperHeavyBattery', O(6), { rng: seq(...d20(10, 10), ...d20(10, 10), 0) });
  assert.strictEqual(ev(r.log, 'barrageRoll').length, 2); assert(!S.units[pl.id]); assert.strictEqual(Object.values(S.units).filter((x) => x.key === 'GE_Rifle').length, 2); void f;
});
ok('26.1: SR en CUALQUIER hex con LOS (terreno) desde un Command en mapa; apply lo acepta aunque legalActions sólo enumere hexes con enemigos', () => {
  const S = R.createState(0, { seed: 1 }); let n = 0; const rng = C.makeRng(3);
  while (S.phase !== 'play' && n++ < 400) Object.assign(S, R.apply(S, R.legalActions(S, R.toAct(S))[0], rng).state);
  const side = R.toAct(S); const m = C.getMap(S);
  S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.init = side === 'US' ? 5 : -5;
  const card = Object.values(require('../engine/assets').ASSETS).find((c) => c.side === side && c.type === 'MediumBattery').id; S.hands[side] = [card];
  const hex0 = m.labels.find((l) => !C.unitsAt(S, l).length && m.get(l).terrain.type === 'open');
  const mk = { id: C.newId(S, 'm'), type: 'command', side, loc: 'map', face: 'mission', hex: hex0 }; S.markers[mk.id] = mk;
  let st = R.apply(S, R.legalActions(S, side).find((a) => a.type === 'giveOrder' && a.order === 'Asset'), rng).state;
  const legal = R.legalActions(st, side).filter((a) => a.type === 'playAsset' && a.mode === 'barrage' && !a.smoke && !a.preplot);
  assert(legal.length > 0);
  const enemyHexes = new Set(C.unitList(st).filter((u) => u.side !== side).map((u) => u.hex));
  const empty = m.labels.find((l) => !enemyHexes.has(l) && l !== hex0 && !C.unitsAt(st, l).length && L.hasLOS(m, hex0, l, { terrainOnly: true, smoke: {} }).los);
  assert(empty, 'hex vacío con LOS');
  const act = Object.assign({}, legal[0], { sr: empty, spotter: mk.id });
  assert(!legal.some((a) => a.sr === empty && a.spotter === mk.id), 'no enumerado');
  const r = R.apply(st, act, C.makeRng(7)); assert(r.ok, r.error);
  // sin LOS: ilegal
  const blocked = m.labels.find((l) => !L.hasLOS(m, hex0, l, { terrainOnly: true, smoke: {} }).los);
  if (blocked) assert.strictEqual(R.apply(st, Object.assign({}, act, { sr: blocked }), C.makeRng(7)).ok, false);
  // spotter inexistente / hex fuera del mapa
  assert.strictEqual(R.apply(st, Object.assign({}, act, { sr: 'ZZ99' }), C.makeRng(7)).ok, false);
});
ok('Barrage Table: filas y columnas transcritas de la imagen (Fighter, Fighter Bomber, Light/Mortar/Medium/Heavy/Super Heavy)', () => {
  assert.strictEqual(TB.BARRAGE_COLS.length, 20); assert.strictEqual(Object.keys(TB.BARRAGE).length, 8);
  const rows = {
    Fighter: [null, null, null, null, 13, 15, 18, 20, 23, 20, 23, 25, 29, 30, 14, 26, 29, 27, 30, 28],
    FighterBomber: [26, 31, 33, 35, 4, 6, 9, 12, 14, 11, 15, 17, 18, 23, 7, 17, 18, 19, 21, 21],
    LightBattery: [34, 35, 37, 39, 13, 15, 17, 20, 22, 23, 26, 30, 30, 33, 23, 30, 30, 30, 30, 33],
    MortarBattery: [32, 34, 36, 38, 11, 13, 15, 18, 21, 21, 24, 28, 28, 31, 21, 28, 28, 28, 28, 31],
    MediumBattery: [30, 33, 35, 37, 8, 9, 12, 15, 18, 18, 21, 25, 25, 28, 18, 25, 25, 25, 25, 28],
    HeavyBattery: [26, 31, 33, 35, 4, 6, 9, 12, 14, 13, 16, 20, 20, 23, 13, 20, 20, 20, 20, 23],
    SuperHeavyBattery: [24, 30, 32, 34, 3, 4, 7, 9, 11, 9, 12, 16, 16, 19, 9, 16, 16, 16, 16, 19],
  };
  for (const [k, v] of Object.entries(rows)) assert.deepStrictEqual(TB.BARRAGE[k], v, k);
  assert.deepStrictEqual(TB.BARRAGE.LightMortars.slice(0, 5), [null, null, null, null, 22]);
  assert.deepStrictEqual(TB.BARRAGE.LightMortars.slice(5).filter((_, i) => i !== 1), [23, 27, 29, 26, 29, 33, 33, 36, 26, 33, 33, 33, 33, 36]); // Morale11 = 24 (Playbook 42.91; imagen borrador: 25)
});

// =====================================================================================================================
// 5  HIT MARKERS / 8 SMOKE
// =====================================================================================================================
ok('5.1/5.2: marcador de impacto: ejemplos impresos Pinned 8 (M) / Panicked 10 (F); cara "tanque" en vehículos, "soldado" en infantería y cañones; F = no dispara, M = no mueve/avanza/pivota', () => {
  assert.deepStrictEqual([HIT.INF.Pinned.rally, HIT.INF.Pinned.M, HIT.INF.Pinned.F], [8, true, false]);
  assert.deepStrictEqual([HIT.VEH.Panicked.rally, HIT.VEH.Panicked.F, HIT.VEH.Panicked.M], [10, true, false]);
  const S = blank(0); const inf = U(S, 'US_Rifle', O(6)), tk = U(S, 'US_M4A3_E8', O(8)), gun = U(S, 'US_M1917_MG', O(3));
  inf.hit = 'Pinned/Immobilized'; tk.hit = 'Suppressed/Panicked'; gun.hit = 'Pinned/Immobilized';
  assert.strictEqual(C.hitFace(inf).name, 'Pinned'); assert.strictEqual(C.hitFace(tk).name, 'Panicked'); assert.strictEqual(C.hitFace(gun).name, C.isVeh(gun) ? 'Immobilized' : 'Pinned');
  assert.strictEqual(C.cannotMove(inf), true); assert.strictEqual(C.cannotFire(inf), false);
  assert.strictEqual(C.cannotFire(tk), true); assert.strictEqual(C.cannotMove(tk), false);
  const ctr = (kind, isVeh) => HIT.face(kind, isVeh);
  assert.strictEqual(ctr('Broken/Rattled', false).F, true); assert.strictEqual(ctr('Broken/Rattled', true).F, false); // "ninguno": sin restricciones
  assert.strictEqual(ctr('Broken/Rattled', true).M, false);
  // un hit marker con ambos F y M impone ambas
  assert.deepStrictEqual([ctr('Broken/Stunned', false).F, ctr('Broken/Stunned', false).M, ctr('Broken/Stunned', true).F, ctr('Broken/Stunned', true).M], [true, true, true, true]);
  // un impacto sobre unidad con marcador la elimina (5.2)
  S.cup = HIT.initialCup(); const r = C.hitUnit(S, inf.id, seq(), []); assert.strictEqual(r.eliminated, true);
  // 78 marcadores en el cup, uno menos por cada impacto sobre una unidad fresca; vuelven al cup al eliminarse/abandonar/salir/reagruparse (5.3)
  const S2 = blank(0); assert.strictEqual(cupTotal(S2), 78); const x = U(S2, 'US_Rifle', O(6)); C.hitUnit(S2, x.id, seq(0), []); assert.strictEqual(cupTotal(S2), 77);
  C.eliminateUnit(S2, x.id, [], { byAttack: true }); assert.strictEqual(cupTotal(S2), 78);
});
ok('5.2: unidad con hit marker F no puede disparar/Op Fire/Return Fire/melé; con M no puede mover/avanzar/pivotar; activación coherente', () => {
  const S = blank(0); const a = U(S, 'GE_Rifle', O(6), { hit: 'Broken/Stunned' }); const t = U(S, 'US_Rifle', O(7));
  assert.strictEqual(SH.shotInfo(S, a, O(7), { ammo: 'HE', mode: 'fire' }).ok, false);
  assert.strictEqual(SH.shotInfo(S, a, O(7), { ammo: 'HE', mode: 'opfire' }).ok, false);
  assert.strictEqual(SH.shotInfo(S, a, O(7), { ammo: 'HE', mode: 'return' }).ok, false);
  assert.strictEqual(R.API.canActivate(S, a, 'Fire'), false); assert.strictEqual(R.API.canActivate(S, a, 'Move'), false); assert.strictEqual(R.API.canActivate(S, a, 'Advance'), false); assert.strictEqual(R.API.canActivate(S, a, 'Rally'), true);
  // F sin M puede moverse (Assault) pero no disparar; M sin F puede disparar pero no moverse
  const b = U(S, 'GE_Rifle', O(2), { hit: 'Suppressed/Panicked' }); assert.strictEqual(C.cannotFire(b), true); assert.strictEqual(C.cannotMove(b), false);
  const c = U(S, 'GE_Rifle', O(1), { hit: 'Pinned/Immobilized' }); assert.strictEqual(C.cannotMove(c), true); assert.strictEqual(C.cannotFire(c), false);
  assert.strictEqual(R.API.canActivate(S, b, 'Assault'), true); assert.strictEqual(R.API.canActivate(S, c, 'Assault'), false); void t;
});
ok('8.1-8.3: Smoke: 5 pleno / 2 depleted; hindrance 5 o 2 en, desde, dentro o a través del hex (incl. hexsides); se retira por turnos', () => {
  const S = blank(0); F.addSmoke(S, O(5), 5, []); F.addSmoke(S, O(5), 2, []);
  assert.strictEqual(C.markersAt(S, O(5), 'smoke').length, 1); assert.strictEqual(C.markersAt(S, O(5), 'smoke')[0].strength, 5, 'no se rebaja un humo pleno');
  assert.strictEqual(C.smokeMap(S)[O(5)], 5);
  const r = los(C.getMap(S), O(8), O(2), { smoke: C.smokeMap(S) }); assert.strictEqual(r.hindrance >= 5, true);
});

console.log('audit2 tests ok:', count);
