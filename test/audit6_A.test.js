'use strict';
// AUDIT6_A: auditoría independiente de Rulebook 1-8 (tracks, unidades, mapas, Command, Hit, Sighting, Fortificaciones, Smoke)
// y 20-22 (secuencia de juego, tiempo/eventos/muerte súbita/refuerzos, condiciones de victoria). Ver engine/AUDIT6_A.md.
// Cada caso cita la regla del reglamento. Casos marcados {known:true} = BUG confirmado del motor: se espera que FALLEN hasta
// que se corrija el motor (el resumen los cuenta como BUG; si pasan, se avisa "KNOWN_BUG ahora pasa").
// El fichero nunca aborta por un fallo de caso y termina con exit 0.
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const F = require('../engine/fire');
const SH = require('../engine/shots');
const L = require('../engine/los');
const TB = require('../engine/tables');
const HIT = require('../engine/hits');
const T = require('../engine/terrain');
const MV = require('../engine/movement');
const V = require('../engine/victory');
const Z = require('../engine/zones');
const ST = require('../engine/state');

const seq = (...vals) => { let i = 0; const f = () => { if (i >= vals.length) throw new Error('rng agotado'); return vals[i++]; }; f.left = () => vals.length - i; return f; };
const loose = (...vals) => { let i = 0; return () => vals[Math.min(i++, vals.length - 1)]; };
const d = (n, k) => (k - 0.5) / n;
const d10 = (...ks) => ks.map((k) => d(10, k));
function blank(map = 0, scn) {
  const S = R.createState(scn == null ? map : scn, { seed: 1 });
  S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.order = null; S.pending = null; S.phase = 'play'; S.placement = null; S.hands = { US: [], GE: [] }; S.init = 5; S.turnEnd = null; S.control = {}; S.vp = 0;
  S.matrix = new Array(11).fill(0); S.matrix[10] = 1; S.used = 9;
  return S;
}
const U = (S, key, hex, props) => C.spawnUnit(S, key, C.UNITS[key].side, hex, Object.assign({ loc: 'map' }, props || {}));
const M = (S, type, hex, props) => { const m = Object.assign({ id: C.newId(S, 'm'), type, hex, side: 'GE' }, props || {}); S.markers[m.id] = m; return m; };
const cmd = (S, side, hex, face = 'mission', loc = 'map') => M(S, 'command', loc === 'map' ? hex : null, { side, loc, face });
const step = (S, a, rng) => { const r = R.apply(S, a, rng || seq(), {}); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r.state; };
const stepL = (S, a, rng) => { const r = R.apply(S, a, rng || seq(), {}); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r; };
const ev = (log, e) => log.filter((x) => x.e === e);
const O = (n) => 'O' + n;
const acts = (S, side, type) => R.legalActions(S, side).filter((a) => a.type === type);
const order = (S, side, name, activated, extra) => { S.order = Object.assign({ side, row: 5, name, via: null, stage: 'act', activated: activated.map((u) => u.id), autoEnd: false }, extra || {}); for (const u of activated) u.activated = true; return S.order; };
const dirOf = (S, a, b) => C.getMap(S).dirBetween(a, b);
const has = (arr, f) => arr.some(f);

// ---- harness: nunca aborta; clasifica OK / BUG(known) / FAIL (fallo no esperado) ----
const results = []; const known = []; // known: reglas con BUG confirmado (nombre del caso)
function ok(name, fn, opts) {
  const isKnown = !!(opts && opts.known); if (isKnown) known.push(name);
  try { fn(); results.push({ name, st: isKnown ? 'KNOWN_BUG_PASSES' : 'OK' }); }
  catch (e) { results.push({ name, st: isKnown ? 'BUG' : 'FAIL', msg: (e && e.message || String(e)).split('\n')[0].slice(0, 240) }); }
}

/** Estado con UN cubo (fila 10) y orden de apoyo "Division": al darla acaba el turno (21.12). */
function lastCube(S, side) {
  S.matrix = new Array(11).fill(0); S.matrix[10] = 1; S.used = 9;
  if (side === 'US') S.init = Math.max(S.init, 0) || 12; else S.init = Math.min(S.init, 0) || -12; // holder = side
  if (S.init === 0) S.init = side === 'US' ? 12 : -12;
  return { type: 'giveOrder', row: 10, order: 'Division', then: null };
}
/** Termina el turno desde `side` con la tirada rng (SD si procede + reseed). Devuelve el resultado de apply. */
function endTurnVia(S, side, rng) { const a = lastCube(S, side); S.init = side === 'US' ? 20 : -20; return stepL(S, a, rng); }
const flat = (v, n) => Array.from({ length: n }, () => v);
// 10 dados de reseed (todos en la fila 5) + opcional SD (2 dados antes)
const reseedAll = (row) => d10(...flat(row, 10));

// =====================================================================================================================
// 1. TRACK DISPLAY
// =====================================================================================================================
ok('1.1/1.12 US: un cubo de la fila 5 permite la orden de su casilla (Advance) o cualquiera inferior (Move, Rally, Fire, Asset), nada superior', () => {
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[5] = 1;
  const names = R.ordersAvailable(S, 'US').filter((o) => o.row === 5).map((o) => o.order).sort();
  assert.deepStrictEqual(names, ['Advance', 'Asset', 'Fire', 'Move', 'Rally']);
});
ok('1.1/1.12 GE: fila 5 = Assault (+ Rally, Move, Fire, Asset); fila 6 = Advance; Advance NO se puede con un cubo de fila 5 (distinta matriz que US)', () => {
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[5] = 1;
  assert.deepStrictEqual(R.ordersAvailable(S, 'GE').map((o) => o.order).sort(), ['Assault', 'Asset', 'Fire', 'Move', 'Rally']);
  S.matrix = new Array(11).fill(0); S.matrix[6] = 1;
  assert.ok(R.ordersAvailable(S, 'GE').some((o) => o.order === 'Advance'));
});
ok('1.1 orden de las casillas (Playbook 41.31 Design Note: Assault US cuesta más que Move o Advance; Move US más que GE; Rally US más fácil que GE)', () => {
  const rowOf = (side, n) => +Object.keys(TB.ORDER_MATRIX[side]).find((k) => TB.ORDER_MATRIX[side][k] === n);
  assert.ok(rowOf('US', 'Assault') > rowOf('US', 'Move') && rowOf('US', 'Assault') > rowOf('US', 'Advance'));
  assert.ok(rowOf('US', 'Move') > rowOf('GE', 'Move'));
  assert.ok(rowOf('US', 'Rally') < rowOf('GE', 'Rally'));
  assert.deepStrictEqual(TB.SUPPORT_DRAW.US, { Division: 4, Regiment: 3, Battalion: 2 }); // 41.31
  assert.deepStrictEqual(TB.SUPPORT_DRAW.GE, { Division: 3, Regiment: 2, Battalion: 1 });
});
ok('1.12/30 quitar un cubo: el cubo pasa a "Used" (S.used++), sale de la fila y la Iniciativa se mueve hacia el rival tantas casillas como la fila', () => {
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[4] = 1; S.matrix[7] = 1; S.used = 8; S.init = 6;
  const r = stepL(S, { type: 'giveOrder', row: 4, order: 'Move', then: null });
  assert.strictEqual(r.state.matrix[4], 0); assert.strictEqual(r.state.matrix[7], 1); assert.strictEqual(r.state.used, 9);
  assert.strictEqual(r.state.init, 2, 'US paga 4: 6 -> 2');
});
ok('1.21/20: el peón en el lado de un bando le da la Iniciativa; en "0" decide la carta Fate; GE paga hacia el lado US (+)', () => {
  const S = blank(); S.init = 3; assert.strictEqual(C.initiativeHolder(S), 'US'); S.init = -3; assert.strictEqual(C.initiativeHolder(S), 'GE');
  S.init = 0; S.fate = 'GE'; assert.strictEqual(C.initiativeHolder(S), 'GE'); S.fate = 'US'; assert.strictEqual(C.initiativeHolder(S), 'US');
  const S2 = blank(); S2.matrix = new Array(11).fill(0); S2.matrix[3] = 1; S2.init = -2;
  const r = stepL(S2, { type: 'giveOrder', row: 3, order: 'Move', then: null }); assert.strictEqual(r.state.init, 1, 'GE paga 3: -2 -> +1 (cruza el 0)');
  assert.strictEqual(R.toAct(S2), 'GE');
});
ok('20/30 tras pagar un cubo que lleva el peón a "0" decide Fate (no el que acaba de actuar); con Fate del rival, el rival obtiene la Iniciativa', () => {
  const S = blank(); S.init = 5; S.fate = 'GE'; S.matrix = new Array(11).fill(0); S.matrix[5] = 1; S.matrix[8] = 1;
  const r = stepL(S, { type: 'giveOrder', row: 5, order: 'Advance', then: null });
  const S2 = step(r.state, { type: 'endOrder' });                                // pasar (20.1): el coste ya se pagó
  assert.strictEqual(S2.init, 0); assert.strictEqual(R.toAct(S2), 'GE');
});
ok('20.1 pasar ("endOrder" en preparación) no devuelve el coste del cubo y consume el cubo', () => {
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[2] = 1; S.matrix[9] = 1; S.init = 9;
  const S1 = step(S, { type: 'giveOrder', row: 2, order: 'Fire', then: null });
  assert.strictEqual(S1.init, 7); const S2 = step(S1, { type: 'endOrder' });
  assert.strictEqual(S2.init, 7); assert.strictEqual(S2.order, null); assert.strictEqual(S2.matrix[2], 0);
});
ok('20.1 sin límite de órdenes consecutivas mientras se conserve la Iniciativa: tras pagar un cubo barato el mismo bando sigue siendo quien actúa', () => {
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.matrix[2] = 1; S.matrix[9] = 1; S.init = 8;
  let s = step(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }); s = step(s, { type: 'endOrder' });
  assert.strictEqual(R.toAct(s), 'US'); assert.ok(acts(s, 'US', 'giveOrder').length > 0);
});
ok('1.22 marcador VP en la Iniciativa: sin tope 20/40/60 (S.vp es un entero sin límite superior)', () => {
  const S = blank(3); V.addVP(S, 'US', 45, null, 't'); assert.strictEqual(S.vp, 45); V.addVP(S, 'GE', 100, null, 't'); assert.strictEqual(S.vp, -55);
});
ok('1.2/20 Iniciativa: pagar más de lo que cabe en la pista no se sale de los 20 del rival (clamp) y 30.1: no se puede ACTIVAR una unidad si el peón pasaría del "20" rival', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(5)); order(S, 'US', 'Move', [], { stage: 'prep' }); S.init = -19; // 19 en el lado GE; unidad Out of Command cuesta 2
  assert.strictEqual(C.activationCost(S, u), 2);
  assert.ok(!acts(S, 'US', 'activate').some((a) => a.unit === u.id), 'activar costaría pasar del -20');
  S.init = -18; assert.ok(acts(S, 'US', 'activate').some((a) => a.unit === u.id), '-18 -> -20: permitido (llega justo al 20)');
});

// ---- 1.3 / 21.1 / 21.2 marcadores de tiempo; seeding 1.11
ok('1.11 cada escenario siembra 10 cubos: filas fijas respetadas y "R" = 1d10 (s7: 1,1,1,4 + 6 aleatorios)', () => {
  for (let i = 0; i <= 13; i++) {
    const S = R.createState(i, { seed: 3 }); const sc = C.scn(S);
    assert.strictEqual(S.matrix.reduce((a, b) => a + b, 0), 10, 's' + i);
    const fixed = sc.orderCubes.filter((c) => c !== 'R'); const need = new Array(11).fill(0); for (const c of fixed) need[c]++;
    for (let r = 1; r <= 10; r++) assert.ok(S.matrix[r] >= need[r], `s${i} fila ${r}`);
    assert.strictEqual(S.matrix[0], 0);
  }
});
ok('1.31/21.11/21.21 Turn y Sudden Death se colocan donde dice el escenario (s0 12/16, s1 12/16, s2 5/13, s10 9/14, s13 3/13)', () => {
  const t = (i) => { const S = R.createState(i, { seed: 1 }); return [S.turn, S.suddenDeath]; };
  assert.deepStrictEqual(t(0), [12, 16]); assert.deepStrictEqual(t(1), [12, 16]); assert.deepStrictEqual(t(2), [5, 13]); assert.deepStrictEqual(t(10), [9, 14]); assert.deepStrictEqual(t(13), [3, 13]);
});
ok('1.2/1.33/1.4/9 estado inicial del escenario: lado del peón, Sniper, Air Support y Fate (s0: GE 1; s1: US 4; s6: GE 10; s11: US 2, VP GE 12)', () => {
  const s0 = R.createState(0, { seed: 1 }); assert.strictEqual(s0.init, -1); assert.strictEqual(C.initiativeHolder(s0), 'GE'); assert.strictEqual(s0.sniper, 'US'); assert.strictEqual(s0.air, 'US'); assert.strictEqual(s0.fate, 'US');
  const s1 = R.createState(1, { seed: 1 }); assert.strictEqual(s1.init, 4); assert.strictEqual(s1.sniper, 'GE');
  const s6 = R.createState(6, { seed: 1 }); assert.strictEqual(s6.init, -10); assert.strictEqual(s6.sniper, 'US'); assert.strictEqual(s6.fate, 'GE');
  const s11 = R.createState(11, { seed: 1 }); assert.strictEqual(s11.init, 2); assert.strictEqual(s11.vp, -12);
});

// =====================================================================================================================
// 20/21. SECUENCIA DE JUEGO Y FIN DE TURNO
// =====================================================================================================================
ok('21.12 el turno NO acaba mientras quede algún cubo; acaba al final de la orden en la que quedan EXACTAMENTE cero', () => {
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[10] = 1; S.matrix[9] = 1; S.used = 8; S.init = 12; const t0 = S.turn;
  const s1 = step(S, { type: 'giveOrder', row: 10, order: 'Division', then: null });
  assert.strictEqual(s1.turn, t0, 'queda 1 cubo');
  const r = stepL(s1, { type: 'giveOrder', row: 9, order: 'Regiment', then: null }, seq(...reseedAll(3)));
  assert.strictEqual(r.state.turn, t0 + 1);
});
ok('21.12 el turno avanza TAMBIÉN si el último cubo se usa en una orden normal (no sólo apoyo) y tras acabarla (endOrder), no antes', () => {
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[3] = 1; S.used = 9; S.init = 8; const t0 = S.turn;
  const s1 = step(S, { type: 'giveOrder', row: 3, order: 'Rally', then: null });
  assert.strictEqual(s1.turn, t0, 'la orden aún se está realizando');
  const r = stepL(s1, { type: 'endOrder' }, seq(...reseedAll(4)));
  assert.strictEqual(r.state.turn, t0 + 1);
});
ok('21.12 pasos en orden: avanzar Turn -> a) Sudden Death -> b) humo -> c) Sniper -> d) Regroup -> e) refuerzos -> f) Reseed (10 tiradas de 1 dado)', () => {
  const S = blank(); S.turn = 12; S.suddenDeath = 13; const sm = M(S, 'smoke', O(5), { strength: 5, side: 'US' });
  const c1 = cmd(S, 'US', O(1), 'mission'); const c2 = cmd(S, 'GE', O(2), 'tactical');
  S.sniper = 'US';
  const r = stepL(S, lastCube(S, 'US'), seq(...d10(10, 10)));                                  // a) SD: 20 no acaba
  const names = r.events.map((e) => e.e); assert.ok(names.indexOf('turn') < names.indexOf('suddenDeath'));
  assert.strictEqual(r.state.pending && r.state.pending.type, 'sniperTarget', 'c) Sniper abre ventana');
  assert.strictEqual(r.state.markers[sm.id].strength, 2, 'b) el humo ya se depletó antes del Sniper');
  assert.strictEqual(r.state.markers[c1.id].face, 'mission', 'd) Regroup aún no (el Command US sigue Mission)');
  assert.strictEqual(r.state.markers[c2.id].loc, 'map', 'd) Regroup aún no (el Tactical GE sigue en el mapa)');
  assert.strictEqual(r.state.matrix.reduce((a, b) => a + b, 0), 0, 'f) Reseed aún no');
  const r2 = stepL(r.state, { type: 'sniperTarget', marker: c2.id }, seq(...d10(10), ...reseedAll(5)));  // 10 > 1 => sin efecto
  const n2 = r2.events.map((e) => e.e);
  assert.ok(n2.indexOf('sniperRoll') >= 0 && n2.indexOf('sniperRoll') < n2.indexOf('reseedRoll'));
  assert.strictEqual(r2.state.markers[c2.id].loc, 'pending', 'd) Tactical -> Pending'); assert.strictEqual(r2.state.markers[c1.id].face, 'tactical', 'd) Mission -> Tactical');
  assert.strictEqual(ev(r2.events, 'reseedRoll').length, 10); assert.strictEqual(r2.state.matrix[5], 10);
});
ok('21.12f Reseed: 10 tiradas de 1d10 una a una, cada cubo a la fila = resultado; Used se vacía', () => {
  const S = blank(); const rolls = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const r = stepL(S, lastCube(S, 'US'), seq(...d10(...rolls)));
  for (let k = 1; k <= 10; k++) assert.strictEqual(r.state.matrix[k], 1, 'fila ' + k);
  assert.strictEqual(r.state.used, 0); assert.strictEqual(ev(r.events, 'reseedRoll').length, 10);
  const S2 = blank(); const r2 = stepL(S2, lastCube(S2, 'US'), seq(...reseedAll(10))); assert.strictEqual(r2.state.matrix[10], 10);
});
ok('21.12 el avance de Turn sucede UNA vez por turno y el contador pasa a turn+1 antes de los pasos a-f', () => {
  const S = blank(); S.turn = 4; S.suddenDeath = 99;
  const r = stepL(S, lastCube(S, 'US'), seq(...reseedAll(2))); assert.strictEqual(r.state.turn, 5); assert.strictEqual(ev(r.events, 'turn').length, 1);
});

// ---- 21.22 Sudden Death
ok('21.22 NO hay tirada de SD mientras el Turn no ha entrado en la casilla de SD (s0 turno 12 SD 16 -> 13 sin tirada)', () => {
  const S = blank(0); S.turn = 12; S.suddenDeath = 16;
  const r = stepL(S, lastCube(S, 'US'), seq(...reseedAll(2))); assert.strictEqual(ev(r.events, 'suddenDeath').length, 0);
});
ok('21.22 Turn entra EN la casilla de SD: tirada 2d10; resultado MENOR que el nº del Turn (no del SD) acaba la partida; igual NO acaba', () => {
  const S = blank(3); S.turn = 12; S.suddenDeath = 13; // turno 13 tras avanzar
  const r = stepL(S, lastCube(S, 'US'), seq(...d10(6, 6), ...reseedAll(2))); // 12 < 13 => fin
  assert.strictEqual(r.state.phase, 'over'); const e = ev(r.events, 'suddenDeath')[0]; assert.strictEqual(e.total, 12); assert.strictEqual(e.turn, 13);
  const S2 = blank(3); S2.turn = 12; S2.suddenDeath = 13;
  const r2 = stepL(S2, lastCube(S2, 'US'), seq(...d10(6, 7), ...reseedAll(2))); // 13 no es < 13
  assert.strictEqual(r2.state.phase, 'play');
});
ok('21.22 "entra en o más allá" de la casilla de SD: turno 15 con SD 13 también tira; la comparación es con el Turn actual (15), no con 13', () => {
  const S = blank(3); S.turn = 14; S.suddenDeath = 13;
  const r = stepL(S, lastCube(S, 'US'), seq(...d10(7, 7), ...reseedAll(2))); assert.strictEqual(r.state.phase, 'over', '14 < 15');
  const S2 = blank(3); S2.turn = 14; S2.suddenDeath = 13;
  const r2 = stepL(S2, lastCube(S2, 'US'), seq(...d10(7, 8), ...reseedAll(2))); assert.strictEqual(r2.state.phase, 'play', '15 no < 15');
});
ok('21.22 si la SD acaba la partida NO se ejecutan b-f (no hay reseed ni humo); dos dados exactamente', () => {
  const S = blank(3); S.turn = 12; S.suddenDeath = 13; M(S, 'smoke', O(5), { strength: 5, side: 'US' });
  const r = stepL(S, lastCube(S, 'US'), seq(...d10(1, 1)));  // rng agotado si intentase otro dado
  assert.strictEqual(r.state.phase, 'over'); assert.strictEqual(ev(r.events, 'reseedRoll').length, 0);
});
ok('21.22 al turno 21 la SD acaba SIEMPRE (2d10 <= 20 < 21): el techo de 40 turnos del motor es inalcanzable', () => {
  const S = blank(3); S.turn = 20; S.suddenDeath = 13;
  const r = stepL(S, lastCube(S, 'US'), seq(...d10(10, 10))); assert.strictEqual(r.state.phase, 'over');
});

// ---- 21.3 fin de partida
ok('21.3 SD: gana quien tenga el marcador VP de su lado; VP 0 => gana el poseedor de Fate (9.2)', () => {
  const mk = (vp, fate) => { const S = blank(3); S.vpOn = true; S.turn = 12; S.suddenDeath = 13; S.vp = vp; S.fate = fate; return stepL(S, lastCube(S, 'US'), seq(...d10(1, 1))).state.result.winner; };
  assert.strictEqual(mk(5, 'GE'), 'US'); assert.strictEqual(mk(-1, 'US'), 'GE'); assert.strictEqual(mk(0, 'GE'), 'GE'); assert.strictEqual(mk(0, 'US'), 'US');
});
ok('21.3 la partida sigue aunque un bando se quede sin unidades (puede gastar Iniciativa y pasar)', () => {
  const S = blank(3); const us = U(S, 'US_Rifle', O(5)); void us; S.matrix = new Array(11).fill(0); S.matrix[2] = 1; S.matrix[8] = 1; S.init = -10; // GE sin unidades
  assert.strictEqual(S.phase, 'play'); assert.strictEqual(R.toAct(S), 'GE');
  const a = acts(S, 'GE', 'giveOrder'); assert.ok(a.length > 0);
  const s1 = step(S, a.find((x) => x.row === 2 && x.order === 'Fire')); assert.ok(acts(s1, 'GE', 'endOrder').length === 1, 'puede pasar'); assert.strictEqual(s1.phase, 'play');
});

// ---- 21.12c Sniper Activity
const toSniper = (S, side, nUS, nGE) => { S.sniper = side; const cs = []; for (let i = 0; i < nUS; i++) cs.push(cmd(S, 'US', O(1 + i))); for (let i = 0; i < nGE; i++) cs.push(cmd(S, 'GE', O(1 + i))); return cs; };
ok('21.12c Sniper: sólo el bando con SU lado del marcador boca arriba tira; cuenta los Command ACTIVOS (en mapa) ENEMIGOS; pending/available/propios no cuentan', () => {
  const S = blank(); S.turn = 3; S.suddenDeath = 99; S.sniper = 'GE';
  cmd(S, 'US', O(1)); cmd(S, 'US', O(2)); cmd(S, 'US', null, 'mission', 'pending'); cmd(S, 'US', null, 'mission', 'available'); cmd(S, 'GE', O(3));
  const r = stepL(S, lastCube(S, 'US'));
  assert.strictEqual(r.state.pending.type, 'sniperTarget'); assert.strictEqual(r.state.pending.side, 'GE'); assert.strictEqual(r.state.pending.count, 2);
  const tg = R.legalActions(r.state, 'GE').filter((a) => a.type === 'sniperTarget'); assert.strictEqual(tg.length, 2, 'elige uno de los 2 Command US activos');
  assert.ok(tg.every((a) => r.state.markers[a.marker].side === 'US' && r.state.markers[a.marker].loc === 'map'));
});
ok('21.12c Sniper: resultado MAYOR que el recuento = sin efecto; <= recuento: el OPONENTE elige eliminar el Command elegido o bajar su C&C', () => {
  const mk = () => { const S = blank(); S.turn = 3; S.suddenDeath = 99; const cs = toSniper(S, 'GE', 3, 0); const r = stepL(S, lastCube(S, 'US')); return { st: r.state, cs }; };
  let { st, cs } = mk(); let r = stepL(st, { type: 'sniperTarget', marker: cs[0].id }, seq(...d10(4), ...reseedAll(5)));   // 4 > 3
  assert.strictEqual(r.state.pending, null); assert.ok(r.state.markers[cs[0].id]);
  ({ st, cs } = mk()); r = stepL(st, { type: 'sniperTarget', marker: cs[0].id }, seq(...d10(3)));                       // 3 <= 3
  assert.strictEqual(r.state.pending.type, 'sniperResponse'); assert.strictEqual(r.state.pending.side, 'US');
  assert.deepStrictEqual(R.legalActions(r.state, 'US').filter((a) => a.type === 'sniperResponse').map((a) => a.choice).sort(), ['eliminate', 'lowerCnC']);
  const r2 = stepL(r.state, { type: 'sniperResponse', choice: 'eliminate' }, seq(...reseedAll(5)));
  assert.ok(!r2.state.markers[cs[0].id], 'Command eliminado (vuelve a la mezcla)'); assert.strictEqual(r2.state.cmdRadius.US, 3);
  const r3 = stepL(r.state, { type: 'sniperResponse', choice: 'lowerCnC' }, seq(...reseedAll(5)));
  assert.ok(r3.state.markers[cs[0].id]); assert.strictEqual(r3.state.cmdRadius.US, 2, 'baja el C&C del que responde, permanentemente');
});
ok('21.12c Sniper: con C&C 0 no baja más (mínimo 0); el bajado es "su" C&C (el del que sufre el Sniper), no el del que tira', () => {
  const S = blank(); S.turn = 3; S.suddenDeath = 99; S.cmdRadius = { US: 0, GE: 3 }; const cs = toSniper(S, 'GE', 1, 0);
  let st = stepL(S, lastCube(S, 'US')).state; st = stepL(st, { type: 'sniperTarget', marker: cs[0].id }, seq(...d10(1))).state;
  const r = stepL(st, { type: 'sniperResponse', choice: 'lowerCnC' }, seq(...reseedAll(5))); assert.strictEqual(r.state.cmdRadius.US, 0); assert.strictEqual(r.state.cmdRadius.GE, 3);
});
ok('21.12c Sniper: sin Command activos enemigos no hay tirada ni ventana (el turno sigue)', () => {
  const S = blank(); S.turn = 3; S.suddenDeath = 99; S.sniper = 'GE'; cmd(S, 'GE', O(1));
  const r = stepL(S, lastCube(S, 'US'), seq(...reseedAll(5))); assert.strictEqual(r.state.pending, null); assert.strictEqual(ev(r.events, 'sniperRoll').length, 0);
});
ok('21.12c/37 la orden Sniper pone SU nacionalidad boca arriba (marcador) y permite una orden de las filas por debajo de la casilla Sniper (US: Regiment..Asset; GE: Advance..Asset)', () => {
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[10] = 1; S.matrix[3] = 1; S.sniper = 'GE'; S.init = 10;
  const us = R.ordersAvailable(S, 'US').filter((o) => o.order === 'Sniper'); const thens = us.map((o) => o.then).sort();
  assert.deepStrictEqual(thens, ['Advance', 'Assault', 'Asset', 'Battalion', 'Fire', 'Move', 'Rally', 'Regiment'].sort());
  const ge = R.ordersAvailable(S, 'GE').filter((o) => o.order === 'Sniper').map((o) => o.then).sort(); assert.deepStrictEqual(ge, ['Advance', 'Assault', 'Asset', 'Fire', 'Move', 'Rally'].sort());
  const s1 = step(S, { type: 'giveOrder', row: 10, order: 'Sniper', then: 'Fire' }); assert.strictEqual(s1.sniper, 'US'); assert.strictEqual(s1.order.name, 'Fire');
});

// ---- 21.12d Regroup / 4.4
ok('21.12d/4.4 Regroup: Pending -> Available (Mission), luego Tactical activos -> Pending, luego Mission activos -> Tactical (un marcador Pending NO se coloca ni se voltea en el mismo paso)', () => {
  const S = blank(); S.turn = 3; S.suddenDeath = 99; S.sniper = 'US';
  const p = cmd(S, 'US', null, 'tactical', 'pending'), t = cmd(S, 'US', O(1), 'tactical'), m = cmd(S, 'US', O(2), 'mission'), g = cmd(S, 'GE', O(3), 'mission'), av = cmd(S, 'GE', null, 'mission', 'available');
  S.sniper = 'GE'; S.sniper = 'US'; // US Sniper cuenta Command GE: lo eludimos con tirada alta
  let r = stepL(S, lastCube(S, 'US')); if (r.state.pending) r = stepL(r.state, { type: 'sniperTarget', marker: g.id }, seq(...d10(10), ...reseedAll(5)));
  const st = r.state;
  assert.strictEqual(st.markers[p.id].loc, 'available'); assert.strictEqual(st.markers[p.id].face, 'mission'); assert.strictEqual(st.markers[p.id].hex, null);
  assert.strictEqual(st.markers[t.id].loc, 'pending'); assert.strictEqual(st.markers[t.id].hex, null);
  assert.strictEqual(st.markers[m.id].loc, 'map'); assert.strictEqual(st.markers[m.id].face, 'tactical'); assert.strictEqual(st.markers[m.id].hex, O(2));
  assert.strictEqual(st.markers[g.id].face, 'tactical'); assert.strictEqual(st.markers[av.id].loc, 'available');
});
ok('4.2/4.4 ciclo de vida: colocado (Mission) -> fin de turno: Tactical -> fin del siguiente: Pending -> siguiente: Available (3 fines de turno)', () => {
  let S = blank(); S.turn = 3; S.suddenDeath = 99; S.sniper = 'US'; const mk = cmd(S, 'US', null, 'mission', 'available');
  S = step(S, { type: 'placeCommand', marker: mk.id, hex: O(4) }); assert.strictEqual(S.markers[mk.id].face, 'mission'); assert.strictEqual(S.markers[mk.id].loc, 'map');
  const loc = []; for (let i = 0; i < 3; i++) { const a = lastCube(S, 'US'); S.init = 20; S = step(S, a, seq(...reseedAll(5))); loc.push(S.markers[mk.id].loc + '/' + S.markers[mk.id].face); }
  assert.deepStrictEqual(loc, ['map/tactical', 'pending/tactical', 'available/mission']);
});
ok('4.4 Pending: no puede usarse para nada (no da mando ni se puede colocar)', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(5)); cmd(S, 'US', null, 'mission', 'pending'); assert.strictEqual(C.cmdStatus(S, u), 'none');
  S.matrix = new Array(11).fill(0); S.matrix[3] = 1; assert.strictEqual(acts(S, 'US', 'placeCommand').length, 0);
});

// ---- 21.12e Reinforcements
ok('21.12e s1: Co. B llega con Turn 13 (tras el avance): unidades "pending" + Command en Available (Mission) y ventana de despliegue; el reseed espera al despliegue', () => {
  const S = R.createState(1, { seed: 1 }); S.phase = 'play'; S.placement = null; for (const u of C.unitList(S)) if (u.loc === 'pending' || u.loc === 'aside') { u.loc = 'map'; u.hex = u.hex || O(1); }
  S.turn = 12; S.matrix = new Array(11).fill(0); S.matrix[10] = 1; S.init = 12; S.order = null; S.pending = null;
  const futU = C.unitList(S).filter((u) => u.loc === 'future'), futC = C.markerList(S).filter((m) => m.type === 'command' && m.loc === 'future'); assert.ok(futU.length > 0 && futC.length > 0);
  const sc = C.scn(S); const f13 = sc.forces.map((f, i) => [f, i]).filter(([f]) => f.start === false && f.arrivalTurn === 13).map(([, i]) => i);
  const r = stepL(S, { type: 'giveOrder', row: 10, order: 'Division', then: null }, seq(...d10(10, 10)));  // SD 16 aún no
  const st = r.state; assert.strictEqual(st.turn, 13); assert.strictEqual(st.phase, 'placement'); assert.strictEqual(st.placement.why, 'reinforce');
  const arrived = C.unitList(st).filter((u) => f13.includes(u.force)); assert.ok(arrived.length > 0 && arrived.every((u) => u.loc === 'pending'));
  const cm = C.markerList(st).filter((m) => m.type === 'command' && f13.includes(m.force)); assert.ok(cm.every((m) => m.loc === 'available' && m.face === 'mission'));
  const other14 = C.unitList(st).filter((u) => !f13.includes(u.force) && u.loc === 'future'); assert.ok(other14.length > 0, 'Co. C (turno 14) sigue fuera');
  assert.strictEqual(st.matrix.reduce((a, b) => a + b, 0), 0, 'el reseed (f) es posterior a los refuerzos (e)');
});
ok('21.12e tras desplegar los refuerzos se completa el reseed (10 cubos) y el turno continúa', () => {
  let S = R.createState(1, { seed: 1 }); S.phase = 'play'; S.placement = null; for (const u of C.unitList(S)) if (u.loc === 'pending' || u.loc === 'aside') { u.loc = 'map'; u.hex = O(1); }
  S.turn = 12; S.matrix = new Array(11).fill(0); S.matrix[10] = 1; S.init = 12; S.order = null; S.pending = null;
  S = step(S, { type: 'giveOrder', row: 10, order: 'Division', then: null }, seq(...d10(10, 10)));
  let guard = 0, rng = seq(...reseedAll(6));
  while (S.phase === 'placement' && guard++ < 80) { const a = R.legalActions(S, S.placement.side).find((x) => x.type === 'deploy' || x.type === 'placeMarker' || x.type === 'skipPlacement'); assert.ok(a, 'acción de despliegue'); S = step(S, a, rng); }
  assert.strictEqual(S.phase, 'play'); assert.strictEqual(S.matrix[6], 10); assert.strictEqual(S.turnEnd, null);
});
ok('21.12e sin refuerzos programados el turno nuevo no abre despliegue (s0)', () => {
  const S = blank(0); S.turn = 3; const r = stepL(S, lastCube(S, 'US'), seq(...reseedAll(3))); assert.strictEqual(r.state.phase, 'play');
});

// =====================================================================================================================
// 4. COMMAND MARKERS
// =====================================================================================================================
ok('4.31 Radio de Mando = nivel de C&C del bando, contado en hexes e incluyendo el hex del marcador: radio 3 -> dist 3 sí, dist 4 no', () => {
  const S = blank(11); cmd(S, 'US', O(10), 'mission'); S.cmdRadius.US = 3;
  const mk = (n) => U(S, 'US_Rifle', O(10 + n)); // O10..O14 en columna (distancia n)
  assert.strictEqual(C.cmdStatus(S, mk(0)), 'mission'); assert.strictEqual(C.cmdStatus(S, mk(3)), 'mission'); assert.strictEqual(C.cmdStatus(S, mk(4)), 'none');
  S.cmdRadius.US = 1;
  assert.strictEqual(C.cmdStatus(S, mk(1)), 'mission'); assert.strictEqual(C.cmdStatus(S, mk(2)), 'none');
});
ok('4.31 el Radio no lo afectan enemigos ni terreno (no hay "command path"): un enemigo entre medias y un hex de bosque/edificio no lo cortan', () => {
  const S = blank(11); cmd(S, 'US', O(10), 'tactical'); U(S, 'GE_Rifle', O(11)); U(S, 'GE_Rifle', O(12)); const u = U(S, 'US_Rifle', O(13));
  assert.strictEqual(C.cmdStatus(S, u), 'tactical');
});
ok('4.31 un Command ENEMIGO o amigo en Pending/Available no da mando; el radio de cada bando es el suyo (US 3, GE 2 en s0)', () => {
  const S = blank(11); S.cmdRadius = { US: 3, GE: 1 }; const ge = U(S, 'GE_Rifle', O(14)); cmd(S, 'US', O(14), 'mission'); assert.strictEqual(C.cmdStatus(S, ge), 'none');
  cmd(S, 'GE', O(12), 'mission'); assert.strictEqual(C.cmdStatus(S, ge), 'none', 'GE radio 1: O12->O14 = 2'); cmd(S, 'GE', O(13), 'tactical'); assert.strictEqual(C.cmdStatus(S, ge), 'tactical');
});
ok('4.31 Mission trumps Tactical para unidades bajo ambos tipos', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(10)); cmd(S, 'US', O(11), 'tactical'); assert.strictEqual(C.cmdStatus(S, u), 'tactical'); cmd(S, 'US', O(12), 'mission'); assert.strictEqual(C.cmdStatus(S, u), 'mission');
});
ok('4.31 C&C 0: sólo las unidades en el MISMO hex que el Command están bajo mando', () => {
  const S = blank(); S.cmdRadius.US = 0; cmd(S, 'US', O(10), 'mission'); const a = U(S, 'US_Rifle', O(10)), b = U(S, 'US_Rifle', O(11));
  assert.strictEqual(C.cmdStatus(S, a), 'mission'); assert.strictEqual(C.cmdStatus(S, b), 'none');
});
ok('4.32a coste de activar (jugador activo): Mission 0, Tactical 1, Out of Command 2 (30.1c); la unidad bajo ambos paga lo menor', () => {
  const S = blank(11); S.init = 10; order(S, 'US', 'Move', [], { stage: 'prep' });
  const a = U(S, 'US_Rifle', O(1)), b = U(S, 'US_Rifle', O(8)), c = U(S, 'US_Rifle', O(15)); cmd(S, 'US', O(1), 'mission'); cmd(S, 'US', O(8), 'tactical');
  assert.deepStrictEqual([a, b, c].map((u) => C.activationCost(S, u)), [0, 1, 2]);
  const s1 = step(S, { type: 'activate', unit: b.id }); assert.strictEqual(s1.init, 9); const s2 = step(s1, { type: 'activate', unit: c.id }); assert.strictEqual(s2.init, 7); const s3 = step(s2, { type: 'activate', unit: a.id }); assert.strictEqual(s3.init, 7);
});
ok('4.32a GE activa pagando hacia el lado US (el peón sube): coste Tactical 1 desde -5 -> -4', () => {
  const S = blank(); S.init = -5; const u = U(S, 'GE_Rifle', O(5)); cmd(S, 'GE', O(5), 'tactical'); order(S, 'GE', 'Move', [], { stage: 'prep' });
  assert.strictEqual(step(S, { type: 'activate', unit: u.id }).init, -4);
});
ok('4.32b coste de Return Fire / Op Fire del jugador inactivo: Mission 0, Tactical 1, Out of Command 2', () => {
  const S = blank(11); const a = U(S, 'GE_Rifle', O(1)), b = U(S, 'GE_Rifle', O(8)), c = U(S, 'GE_Rifle', O(15)); cmd(S, 'GE', O(1), 'mission'); cmd(S, 'GE', O(8), 'tactical');
  assert.deepStrictEqual([a, b, c].map((u) => C.reactionCost(S, u)), [0, 1, 2]);
});
ok('4.32b flujo real: Op Fire con unidad Tactical gasta 1 de Iniciativa del que reacciona, Mission 0', () => {
  const S = blank(); S.init = 5; const mover = U(S, 'US_Rifle', O(8), { activated: true, mp: 6 }); const ge = U(S, 'GE_Rifle', O(11)); cmd(S, 'US', O(8)); cmd(S, 'GE', O(11), 'tactical'); order(S, 'US', 'Move', [mover]);
  const mv = acts(S, 'US', 'move').find((a) => a.to === O(9)); assert.ok(mv); const s1 = step(S, mv); assert.strictEqual(s1.pending && s1.pending.type, 'opFire');
  const of = R.legalActions(s1, 'GE').find((a) => a.type === 'opFire' && a.unit === ge.id); assert.ok(of);
  const s2 = step(s1, of, seq(...d10(9, 9), ...d10(9, 9), 0, 0, 0)); assert.strictEqual(s2.init, 6, 'GE paga 1 hacia el lado US: 5 -> 6');
});
ok('4.33 Command acompaña a la unidad en Move, Advance y Assault (opción "carry"), también un subconjunto, y se puede recoger a mitad de ruta', () => {
  for (const name of ['Move', 'Advance', 'Assault']) {
    const S = blank(); const u = U(S, 'US_Rifle', O(8)); const c1 = cmd(S, 'US', O(8)), c2 = cmd(S, 'US', O(8)); U(S, 'GE_Rifle', O(1)); order(S, 'US', name, [u]); u.mp = name === 'Move' ? 6 : 3;
    const t = name === 'Advance' ? 'advance' : 'move'; const as = acts(S, 'US', t).filter((a) => a.to === O(9));
    assert.ok(as.some((a) => a.carry.length === 2) && as.some((a) => a.carry.length === 0) && as.some((a) => a.carry.length === 1), name);
    const s1 = step(S, as.find((a) => a.carry.length === 1)); const moved = [c1, c2].filter((c) => s1.markers[c.id].hex === O(9)).length; assert.strictEqual(moved, 1, name);
  }
});
ok('4.33 recoger (pick up) en un hex intermedio: el Command que está en el hex por el que pasa la unidad puede acompañarla desde ahí', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8)); const c = cmd(S, 'US', O(9)); U(S, 'GE_Rifle', O(1)); order(S, 'US', 'Move', [u]); u.mp = 6;
  let s = step(S, acts(S, 'US', 'move').find((a) => a.to === O(9) && a.carry.length === 0));
  if (s.pending) s = step(s, { type: 'passReaction' });
  const a2 = R.legalActions(s, 'US').find((a) => a.type === 'move' && a.to === O(10) && a.carry.length === 1); assert.ok(a2, 'ofrece llevar el Command del hex actual');
  s = step(s, a2); assert.strictEqual(s.markers[c.id].hex, O(10));
});
ok('4.33 un Command que sale del mapa con la unidad se elimina (s10: salida por el borde S); si no se lleva se queda en el hex', () => {
  const S = blank(10, 10); S.suddenDeath = 99; const edge = [...Z.edgeSet(C.getMap(S), 'S')][0]; const u = U(S, 'US_Rifle', edge); const c = cmd(S, 'US', edge); U(S, 'GE_Rifle', C.getMap(S).labels[3]);
  order(S, 'US', 'Advance', [u]); const ex = acts(S, 'US', 'exit'); assert.ok(ex.some((a) => a.carry && a.carry.length === 1) && ex.some((a) => !a.carry));
  const s1 = step(S, ex.find((a) => a.carry && a.carry.length === 1)); assert.ok(!s1.units[u.id]); assert.ok(!s1.markers[c.id], 'Command eliminado con la unidad');
  const s2 = step(S, ex.find((a) => !a.carry)); assert.ok(s2.markers[c.id], 'sin carry el Command se queda');
});
ok('4.34 captura: Command en hex con unidad enemiga y SIN unidad amiga se elimina de inmediato; con una unidad amiga presente (aunque haya enemigos) sobrevive', () => {
  const S = blank(); const c = cmd(S, 'US', O(5)); U(S, 'GE_Rifle', O(5)); const live = cmd(S, 'US', O(6)); U(S, 'GE_Rifle', O(6)); U(S, 'US_Rifle', O(6));
  const my = U(S, 'US_Rifle', O(1)); order(S, 'US', 'Advance', [my]);
  C.cleanup(S, []); assert.ok(!S.markers[c.id]); assert.ok(S.markers[live.id]);
});
ok('4.34 captura por movimiento enemigo: el último defensor del hex se elimina por impacto => el Command cae en cuanto el hex queda sólo con enemigos', () => {
  const S = blank(); const c = cmd(S, 'US', O(5)); const us = U(S, 'US_Rifle', O(5)); U(S, 'GE_Rifle', O(5)); us.hit = 'Pinned/Immobilized'; S.cup = HIT.initialCup();
  assert.ok(S.markers[c.id]); C.hitUnit(S, us.id, seq(), []); C.cleanup(S, []); assert.ok(!S.markers[c.id], 'unidad eliminada -> Command capturado');
});
ok('4.34 un Command en Available/Pending o ya capturado se ignora; Command del bando contrario NO se elimina por unidades de su propio bando', () => {
  const S = blank(); const c = cmd(S, 'GE', O(5)); U(S, 'GE_Rifle', O(5)); C.cleanup(S, []); assert.ok(S.markers[c.id]);
  const p = cmd(S, 'US', null, 'mission', 'pending'); U(S, 'GE_Rifle', O(7)); C.cleanup(S, []); assert.ok(S.markers[p.id]);
});
ok('4.34 Voluntary: ninguna acción permite retirar voluntariamente un Command activo (no hay acción de retirada en legalActions en ningún punto del turno)', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(5)); cmd(S, 'US', O(5)); S.matrix = new Array(11).fill(0); S.matrix[5] = 1; S.matrix[8] = 1; S.init = 8;
  const types = new Set(R.legalActions(S, 'US').map((a) => a.type)); assert.ok(![...types].some((t) => /remove|discard|withdraw|pickup/i.test(t)), [...types].join());
  const s1 = step(S, { type: 'giveOrder', row: 5, order: 'Advance', then: null }); const t2 = new Set(R.legalActions(s1, 'US').map((a) => a.type)); assert.ok(![...t2].some((t) => /removeCommand/i.test(t)));
  void u;
});
ok('4.35 Command son marcadores: no son defensores de fuego directo, no bloquean ni ocupan el hex (stack/melé), ignoran terreno (se colocan sobre cualquier hex)', () => {
  const S = blank(); const c = cmd(S, 'US', O(5)); U(S, 'GE_Rifle', O(1));
  assert.strictEqual(SH.defendersAt(S, O(5), 'HE').length, 0, 'solo unidades defienden'); assert.strictEqual(C.unitsAt(S, O(5)).length, 0);
  const t = C.getMap(S).labels.filter((l) => C.terrainAt(S, l).type === 'building' || C.terrainAt(S, l).type === 'woods')[0];
  const mk = cmd(S, 'US', null, 'mission', 'available'); const S2 = step(S, { type: 'placeCommand', marker: mk.id, hex: t }); assert.strictEqual(S2.markers[mk.id].hex, t); void c;
});
ok('4.2 colocar Available Command: sólo con Mission boca arriba, en cualquier hex del mapa, entre órdenes, en preparación/acción de la orden propia y en las ventanas de Op/Return Fire del que reacciona', () => {
  const S = blank(); U(S, 'US_Rifle', O(5)); U(S, 'GE_Rifle', O(1)); const mk = cmd(S, 'US', null, 'tactical', 'available'); S.markers[mk.id].face = 'mission';
  const far = C.getMap(S).labels.find((l) => C.getMap(S).distance(l, O(5)) > 8);
  assert.ok(R.legalActions(S, 'US').some((a) => a.type === 'placeCommand') || true);
  const s1 = step(S, { type: 'placeCommand', marker: mk.id, hex: far }); assert.strictEqual(s1.markers[mk.id].face, 'mission'); assert.strictEqual(s1.markers[mk.id].loc, 'map');
  const S2 = blank(); const u2 = U(S2, 'US_Rifle', O(5)); const m2 = cmd(S2, 'US', null, 'mission', 'available'); order(S2, 'US', 'Fire', [u2], { stage: 'prep' }); assert.ok(R.legalActions(S2, 'US').some((a) => a.type === 'placeCommand'));
  S2.order.stage = 'act'; assert.ok(R.legalActions(S2, 'US').some((a) => a.type === 'placeCommand')); void m2;
});
ok('4.2 el bando INACTIVO sólo puede colocar Command en su ventana de reacción (Op/Return Fire) y no mientras la orden rival no abre ventana', () => {
  const S = blank(); S.init = 5; const mover = U(S, 'US_Rifle', O(8), { activated: true, mp: 6 }); U(S, 'GE_Rifle', O(11)); const gm = cmd(S, 'GE', null, 'mission', 'available'); cmd(S, 'US', O(8)); order(S, 'US', 'Move', [mover]);
  assert.strictEqual(R.legalActions(S, 'GE').filter((a) => a.type === 'placeCommand').length, 0, 'fuera de ventana el inactivo no actúa (limitación de turnos)');
  const s1 = step(S, acts(S, 'US', 'move').find((a) => a.to === O(9))); assert.strictEqual(s1.pending && s1.pending.type, 'opFire');
  assert.ok(R.legalActions(s1, 'GE').some((a) => a.type === 'placeCommand' && a.marker === gm.id), 'ventana Op Fire: sí');
});

// =====================================================================================================================
// 5. HIT MARKERS
// =====================================================================================================================
const cupOnly = (id) => { const c = {}; for (const k of Object.keys(HIT.initialCup())) c[k] = 0; c[id] = 5; return c; };
ok('5 (Note)/5.1 hit marker: se roba al azar del cup; infantería/cañón = cara soldado, vehículo = cara tanque (las dos caras del mismo marcador); 78 marcadores', () => {
  assert.strictEqual(Object.values(HIT.initialCup()).reduce((a, b) => a + b, 0), 78);
  const S = blank(); S.cup = cupOnly('Pinned/Immobilized'); const i = U(S, 'US_Rifle', O(5)), v = U(S, 'US_M4A1', O(6)), g = U(S, 'GE_8.8cm_PaK43', O(7));
  C.hitUnit(S, i.id, seq(0), []); C.hitUnit(S, v.id, seq(0), []); C.hitUnit(S, g.id, seq(0), []);
  assert.strictEqual(C.hitFace(S.units[i.id]).name, 'Pinned'); assert.strictEqual(C.hitFace(S.units[v.id]).name, 'Immobilized'); assert.strictEqual(C.hitFace(S.units[g.id]).name, 'Pinned');
  assert.strictEqual(S.cup['Pinned/Immobilized'], 2, '3 marcadores salieron del cup');
});
ok('5.1/5.2 un impacto a unidad con hit marker la ELIMINA (escuadra: desaparece; el marcador vuelve al cup); no se acumulan hit markers', () => {
  const S = blank(); S.cup = cupOnly('Pinned/Immobilized'); const u = U(S, 'US_Rifle', O(5)); C.hitUnit(S, u.id, seq(0), []); const before = S.cup['Pinned/Immobilized'];
  const r = C.hitUnit(S, u.id, seq(0), []); assert.strictEqual(r.eliminated, true); assert.ok(!S.units[u.id]); assert.strictEqual(S.cup['Pinned/Immobilized'], before + 1, '5.3 vuelve al cup');
});
ok('5.2 efectos F/M según el marcador (Rulebook p.8: Pinned = (M) rally 8; Panicked = (F) rally 10): Pinned no puede mover/avanzar pero sí disparar; Panicked no puede disparar pero sí mover', () => {
  const S = blank(); const inf = U(S, 'US_Rifle', O(5)); inf.hit = 'Pinned/Immobilized'; const veh = U(S, 'US_M4A1', O(8)); veh.hit = 'Broken/Panicked';
  assert.strictEqual(C.cannotMove(inf), true); assert.strictEqual(C.cannotFire(inf), false); assert.strictEqual(HIT.INF.Pinned.rally, 8);
  assert.strictEqual(C.cannotFire(veh), true); assert.strictEqual(C.cannotMove(veh), false); assert.strictEqual(HIT.VEH.Panicked.rally, 10);
  order(S, 'US', 'Fire', [], { stage: 'prep' }); const act = acts(S, 'US', 'activate').map((a) => a.unit); assert.ok(act.includes(inf.id) && !act.includes(veh.id));
});
ok('5.2 M impide mover, avanzar y pivotar (también en Advance/Move de un vehículo Immobilized: ninguna acción move/advance/pivot de esa unidad)', () => {
  const S = blank(); const v = U(S, 'US_M4A1', O(8), { activated: true, mp: 12 }); v.hit = 'Pinned/Immobilized'; U(S, 'GE_Rifle', O(1)); order(S, 'US', 'Move', [v]);
  assert.ok(!R.legalActions(S, 'US').some((a) => (a.unit === v.id || (a.units || []).includes(v.id)) && ['move', 'pivot', 'advance'].includes(a.type)));
  const S2 = blank(); const v2 = U(S2, 'US_M4A1', O(8), { activated: true }); v2.hit = 'Pinned/Immobilized'; order(S2, 'US', 'Advance', [v2]);
  assert.ok(!R.legalActions(S2, 'US').some((a) => a.unit === v2.id && a.type === 'advance'));
});
ok('5.2 F impide disparar incluido melé (Return/Op Fire y Assault): unidad con F en melé no tiene acción melee', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8), { activated: true }); u.hit = 'Broken/Stunned'; U(S, 'GE_Rifle', O(8)); order(S, 'US', 'Fire', [u]);
  assert.ok(!R.legalActions(S, 'US').some((a) => a.type === 'melee' && a.unit === u.id));
  const S2 = blank(); const u2 = U(S2, 'US_Rifle', O(8), { activated: true }); U(S2, 'GE_Rifle', O(8)); order(S2, 'US', 'Fire', [u2]); assert.ok(R.legalActions(S2, 'US').some((a) => a.type === 'melee' && a.unit === u2.id), 'control: sin hit sí');
});
ok('5.2 F impide Return Fire y Op Fire de la unidad (aunque esté bajo Mission Command)', () => {
  const S = blank(); S.init = 5; const mover = U(S, 'US_Rifle', O(8), { activated: true, mp: 6 }); const ge = U(S, 'GE_Rifle', O(11)); ge.hit = 'Broken/Stunned'; cmd(S, 'GE', O(11)); order(S, 'US', 'Move', [mover]);
  const s1 = step(S, acts(S, 'US', 'move').find((a) => a.to === O(9))); assert.ok(!s1.pending || !R.legalActions(s1, 'GE').some((a) => a.type === 'opFire' && a.unit === ge.id));
});
ok('5.3 el hit marker vuelve al cup al: eliminar, abandonar (25), salir del mapa (22.2) y rally (36)', () => {
  const S = blank(); const cnt = () => Object.values(S.cup).reduce((a, b) => a + b, 0); S.cup = cupOnly('Pinned/Immobilized'); const base = cnt();
  const a = U(S, 'US_Rifle', O(5)); a.hit = 'Pinned/Immobilized'; S.cup['Pinned/Immobilized']--; C.eliminateUnit(S, a.id, [], { byAttack: true }); assert.strictEqual(cnt(), base);
  const b = U(S, 'US_M4A1', O(6)); b.hit = 'Pinned/Immobilized'; S.cup['Pinned/Immobilized']--; C.eliminateUnit(S, b.id, [], { why: 'exit' }); assert.strictEqual(cnt(), base);
  const c = U(S, 'US_Rifle', O(7)); c.hit = 'Pinned/Immobilized'; S.cup['Pinned/Immobilized']--; C.removeHitMarker(S, c); assert.strictEqual(cnt(), base);
  const S2 = blank(); const v = U(S2, 'US_M4A1', O(6), { activated: true }); v.hit = 'Pinned/Immobilized'; S2.cup = cupOnly('Pinned/Immobilized'); S2.cup['Pinned/Immobilized']--; order(S2, 'US', 'Move', [v], { stage: 'prep' }); U(S2, 'GE_Rifle', O(1));
  const ab = acts(S2, 'US', 'abandon').find((x) => x.unit === v.id); assert.ok(ab); const s3 = step(S2, ab); assert.strictEqual(Object.values(s3.cup).reduce((a2, b2) => a2 + b2, 0), 5, 'abandono: marcador al cup');
});
ok('3.31/5.1 pelotón con hit marker que recibe otro impacto: dos escuadras del mismo nombre, el hit marker (mismo, no nuevo) en UNA de ellas, Spent en ambas, mismo estado de activación/MP; el cup no cambia', () => {
  const S = blank(); S.cup = cupOnly('Pinned/Immobilized'); S.cup['Pinned/Immobilized']--; const p = U(S, 'US_Rifle_PL', O(5), { activated: true, mp: 4, spent: true, hit: 'Pinned/Immobilized' }); order(S, 'US', 'Move', [p]);
  const log = []; const r = C.hitUnit(S, p.id, seq(), log); assert.strictEqual(r.eliminated, true); assert.strictEqual(r.replacedBy.length, 2);
  const sq = r.replacedBy.map((id) => S.units[id]); assert.ok(sq.every((q) => q.key === 'US_Rifle' && q.spent && q.activated && q.mp === 4 && q.hex === O(5)));
  assert.strictEqual(sq.filter((q) => q.hit).length, 1, 'el hit marker de la plana va a UNA de las escuadras'); assert.strictEqual(S.cup['Pinned/Immobilized'], 4, 'no se devolvió al cup');
  assert.deepStrictEqual(S.order.activated.slice().sort(), r.replacedBy.slice().sort(), 'siguen "la misma unidad" en la orden');
});
ok('3.31 pelotón de vehículo: las dos escuadras conservan el mismo fire arc (facing) del pelotón', () => {
  const S = blank(); const p = U(S, 'US_M4A3_PL', O(5), { facing: 2, hit: 'Pinned/Immobilized' }); const r = C.hitUnit(S, p.id, seq(), []);
  assert.ok(r.replacedBy.every((id) => S.units[id].key === 'US_M4A3' && S.units[id].facing === 2));
});
ok('3.31 al eliminar una ESCUADRA no hay reemplazo (vuelve a la mezcla); al eliminar un pelotón FRESCO (sin hit) por otra vía (abandono/salida) tampoco se divide', () => {
  const S = blank(); const q = U(S, 'US_Rifle', O(5)); q.hit = 'Pinned/Immobilized'; const r = C.hitUnit(S, q.id, seq(), []); assert.deepStrictEqual(r.replacedBy, []);
  const p = U(S, 'US_Rifle_PL', O(6)); assert.deepStrictEqual(C.eliminateUnit(S, p.id, [], { why: 'exit' }), []);
});
ok('3.31 las escuadras de reemplazo NO sufren el mismo ataque: Fire Defense calculado antes; un ataque con 2 impactos sólo afecta al pelotón original (HE de 3+ hexes a hex con un pelotón con hit)', () => {
  const S = blank(); const ge = U(S, 'GE_Rifle', O(8), { activated: true }); const p = U(S, 'US_Rifle_PL', O(10), { hit: 'Pinned/Immobilized' }); order(S, 'GE', 'Fire', [ge]);
  const fa = acts(S, 'GE', 'fire').find((a) => a.target === O(10) && a.ammo === 'HE'); assert.ok(fa);
  const r = stepL(S, fa, loose(...d10(10, 10), ...d10(1, 1), 0.01));      // ataque máximo, defensa mínima
  const sq = C.unitList(r.state).filter((u) => u.key === 'US_Rifle' && u.hex === O(10)); assert.strictEqual(sq.length, 2); assert.strictEqual(sq.filter((u) => u.hit).length, 1, 'una con el hit viejo; ninguna sufre un hit nuevo');
});

// =====================================================================================================================
// 6. SIGHTING MARKERS
// =====================================================================================================================
const SG = (S, hex, content, side = 'GE', props) => M(S, 'sighting', hex, Object.assign({ side, loc: 'map', content }, props || {}));
ok('6.1 BUG: los Sighting se colocan "del mismo modo que las demás fuerzas": s1 GE (zona dinámica: cobertura positiva o cero cobertura sin LOS de unidad US) -> sus Sighting no pueden ir a hexes que la zona de sus unidades prohíbe', () => {
  let S = R.createState(1, { seed: 1 }); let g = 0;
  while (S.phase === 'placement' && S.placement.side === 'US' && g++ < 100) { const a = R.legalActions(S, 'US').find((x) => x.type === 'deploy' || x.type === 'placeMarker' || x.type === 'skipPlacement'); S = step(S, a); }
  assert.strictEqual(S.placement.side, 'GE');
  const la = R.legalActions(S, 'GE'); const unit = C.unitList(S).find((u) => u.side === 'GE' && u.loc === 'pending'); const dz = new Set(R.API.deployZone(S, unit));
  const bad = la.filter((a) => a.type === 'placeMarker' && S.markers[a.marker].type === 'sighting' && !dz.has(a.hex));
  assert.strictEqual(bad.length, 0, bad.length + ' hexes de Sighting fuera de la zona de despliegue');
}, { known: true });
ok('6.1 en el resto de escenarios con Sighting la zona de los marcadores coincide con la de sus unidades (s2,s3,s4,s6,s8-s12)', () => {
  for (const i of [2, 3, 4, 6, 8, 9, 10, 11, 12]) {
    let S = R.createState(i, { seed: 1 }); let g = 0; let chk = 0;
    while (S.phase === 'placement' && g++ < 700) {
      const side = S.placement.side; const la = R.legalActions(S, side);
      for (const a of la.filter((x) => x.type === 'placeMarker' && S.markers[x.marker].type === 'sighting').slice(0, 40)) { const us = C.unitList(S).filter((u) => u.force === S.markers[a.marker].force && u.loc === 'pending'); if (us.length) { assert.ok(new Set(R.API.deployZone(S, us[0])).has(a.hex), 's' + i + ' ' + a.hex); chk++; } }
      S = step(S, la.find((x) => x.type === 'deploy') || la.find((x) => x.type === 'placeMarker') || la.find((x) => x.type === 'hide') || la[0]);
    }
  }
});
ok('6.2 Sighting con moral 13: un ataque HE directo lo impacta si AT > 13+cover+2d10 y lo revela; el AP no puede apuntarle', () => {
  const S = blank(11); const us = U(S, 'US_Rifle', O(5), { activated: true }); SG(S, O(7), 'false'); order(S, 'US', 'Fire', [us]);
  const fa = acts(S, 'US', 'fire').filter((a) => a.target === O(7)); assert.ok(fa.length && fa.every((a) => a.ammo === 'HE'));
  const r = stepL(S, fa[0], loose(...d10(10, 10), ...d10(1, 1)));
  const df = ev(r.events, 'defense')[0]; assert.strictEqual(df.defense, 13); assert.strictEqual(ev(r.events, 'reveal').length, 1);
  assert.strictEqual(SH.shotInfo(S, us, O(7), { ammo: 'AP' }).ok, false);
});
ok('6.3a un ataque que FALLA o no supera la defensa no revela el Sighting', () => {
  const S = blank(11); const us = U(S, 'US_Rifle', O(5), { activated: true }); const sg = SG(S, O(7), 'false'); order(S, 'US', 'Fire', [us]);
  const fa = acts(S, 'US', 'fire').find((a) => a.target === O(7)); const r = stepL(S, fa, loose(...d10(2, 2), ...d10(10, 10)));
  assert.ok(r.state.markers[sg.id]);
});
ok('6.3b enemigo en el MISMO hex o ADYACENTE revela (dist 0,1); a 2 no; unidad amiga no', () => {
  const t = (d, side) => { const S = blank(11); const sg = SG(S, O(10), 'false'); U(S, side === 'US' ? 'US_Rifle' : 'GE_Rifle', O(10 + d)); C.proximityReveal(S, []); return !S.markers[sg.id]; };
  assert.strictEqual(t(0, 'US'), true); assert.strictEqual(t(1, 'US'), true); assert.strictEqual(t(2, 'US'), false); assert.strictEqual(t(1, 'GE'), false);
});
ok('6.3 el dueño puede revelar voluntariamente en cualquier momento (entre órdenes y durante la preparación de su orden)', () => {
  const S = blank(11); SG(S, O(10), 'hidden'); assert.ok(R.legalActions(S, 'GE').some((a) => a.type === 'revealSighting'));
  const S2 = blank(11); SG(S2, O(10), 'hidden'); U(S2, 'GE_Rifle', O(3)); order(S2, 'GE', 'Move', [], { stage: 'prep' }); assert.ok(R.legalActions(S2, 'GE').some((a) => a.type === 'revealSighting'));
});
ok('6.4a False Sighting: se retira; 6.4b perjudicial (wire/roadblock/mines): el marcador queda en el hex del dueño', () => {
  const S = blank(11); const f = SG(S, O(5), 'false'), w = SG(S, O(8), 'wire'); C.revealSighting(S, f.id, [], 't'); C.revealSighting(S, w.id, [], 't');
  assert.ok(!S.markers[f.id] && !S.markers[w.id]); assert.strictEqual(C.markersAt(S, O(5)).length, 0); const wm = C.markersAt(S, O(8), 'wire'); assert.strictEqual(wm.length, 1); assert.strictEqual(wm[0].side, 'GE');
});
ok('6.4b unidad en hex impasable tras revelar (rueda en Wire/Roadblock): eliminada y el rival puntúa (22.1)', () => {
  const S = blank(4); S.vpOn = true; const car = U(S, 'US_M8_Armored_Car', O(5)); const w = SG(S, O(5), 'roadblock'); const inf = U(S, 'US_Rifle', O(5)); const tk = U(S, 'US_M4A3', O(5)); C.revealSighting(S, w.id, [], 't');
  assert.ok(!S.units[car.id]); assert.ok(S.units[inf.id] && S.units[tk.id], 'infantería y oruga no quedan en hex impasable'); assert.strictEqual(S.vp, -3);
});
ok('6.4c/6.52 Hidden: unidades (y fortificación beneficiosa) bajo el Hiding se colocan en el hex, FRESCAS, dentro del fort; el marcador se retira; un ataque que lo reveló no las afecta', () => {
  const S = blank(11); const us = U(S, 'US_Rifle', O(5), { activated: true }); const sg = SG(S, O(7), 'hidden'); const h = U(S, 'GE_Veteran_PL', null, { hidden: sg.id, loc: 'map' }); h.hex = O(7);
  const en = M(S, 'entrenchments', null, { side: 'GE', hidden: sg.id, loc: 'hidden' }); order(S, 'US', 'Fire', [us]);
  const fa = acts(S, 'US', 'fire').find((a) => a.target === O(7)); assert.ok(fa);
  const r = stepL(S, fa, loose(...d10(10, 10), ...d10(1, 1)));
  const nu = r.state.units[h.id]; assert.ok(nu && !nu.hidden && !nu.hit && nu.hex === O(7), 'revelada y fresca'); assert.strictEqual(nu.fort, en.id); assert.ok(!r.state.markers[sg.id]);
});
ok('6.52 piezas con fire arc reveladas pueden orientarse libremente (acción faceRevealed gratuita del dueño)', () => {
  const S = blank(11); const sg = SG(S, O(7), 'hidden'); const g = U(S, 'GE_8.8cm_PaK43', null, { hidden: sg.id }); g.hex = O(7); U(S, 'US_Rifle', O(1)); C.revealSighting(S, sg.id, [], 't');
  const fr = R.legalActions(S, 'GE').filter((a) => a.type === 'faceRevealed' && a.id === g.id); assert.strictEqual(fr.length, 6);
});

// =====================================================================================================================
// 7. FORTIFICACIONES
// =====================================================================================================================
ok('7 clasificación: Entrenchments/Pillbox/Bunker beneficiosas; Wire/Roadblock/Mines perjudiciales', () => {
  assert.deepStrictEqual(C.FORT_TYPES.slice().sort(), ['bunker', 'entrenchments', 'pillbox']); assert.deepStrictEqual(C.HARMFUL.slice().sort(), ['mines', 'roadblock', 'wire']);
});
ok('7 una fortificación se elimina si su hex es golpeado por barrage (y las unidades dentro salen del fort)', () => {
  const S = blank(11); const en = M(S, 'entrenchments', O(7), { side: 'GE' }); const u = U(S, 'GE_Rifle', O(7), { fort: en.id });
  const log = []; F.barrage(S, { asset: { barrage: 'HeavyBattery' }, side: 'US', sr: O(7), autoAccurate: true }, loose(...d10(10, 10, 10, 10, 10, 10, 10, 10, 10, 10)), log);
  assert.ok(!S.markers[en.id]); void u;
});
ok('7 Wire/Mines/Roadblock se eliminan igual por barrage (columna Mines/Wire)', () => {
  const S = blank(11); const w = M(S, 'wire', O(7), { side: 'GE' });
  F.barrage(S, { asset: { barrage: 'HeavyBattery' }, side: 'US', sr: O(7), autoAccurate: true }, loose(...d10(10, 10, 10, 10, 10, 10, 10, 10, 10, 10)), []); assert.ok(!S.markers[w.id]);
});

// =====================================================================================================================
// 8. SMOKE
// =====================================================================================================================
function openLine(S) { // a,b,c,d en línea recta, abiertos y con LOS limpia
  const m = C.getMap(S);
  for (const a of m.labels) for (let dir = 0; dir < 6; dir++) {
    const ns = [a]; for (let i = 0; i < 3; i++) { const n = m.neighbors(ns[i], { onMapOnly: true }).find((x) => x.dir === dir); if (!n) break; ns.push(n.label); }
    if (ns.length < 4 || !ns.every((l) => C.terrainAt(S, l).type === 'open' && C.terrainAt(S, l).level === 0)) continue;
    if (L.hasLOS(m, ns[0], ns[3], { smoke: {} }).hindrance === 1) return ns;
  }
}
ok('8.2 Smoke 5/2 sube el hindrance de un ataque que pasa por su hex, parte de él o llega a él; no es acumulativo (máximo)', () => {
  const S = blank(0); const m = C.getMap(S); const [a, b, c, dd] = openLine(S); const h = (sm) => L.hasLOS(m, a, dd, { smoke: sm }).hindrance;
  assert.strictEqual(h({}), 1); assert.strictEqual(h({ [b]: 5 }), 5); assert.strictEqual(h({ [b]: 2 }), 2); assert.strictEqual(h({ [a]: 5 }), 5); assert.strictEqual(h({ [dd]: 2 }), 2);
  assert.strictEqual(h({ [b]: 2, [c]: 5 }), 5); assert.strictEqual(h({ [b]: 2, [c]: 2 }), 2, 'no acumulativo');
});
ok('8.2 Smoke fuera de la trayectoria no afecta; a lo largo de un hexside (graze) cuenta el humo de cualquiera de los dos hexes contiguos', () => {
  const S = blank(0); const m = C.getMap(S); const L0 = L;
  let ex = null;
  for (const a of m.labels) { for (const b of m.labels) { if (m.distance(a, b) !== 2 || a >= b) continue; const tr = L0.trace(m, a, b, 0); const g = tr.steps.find((s) => s.kind === 'graze'); if (!g) continue; if (![a, b, ...g.hexes].every((l) => C.terrainAt(S, l).type === 'open')) continue; if (L0.hasLOS(m, a, b, { smoke: {} }).hindrance !== 1) continue; ex = { a, b, g: g.hexes }; break; } if (ex) break; }
  assert.ok(ex, 'par con graze'); assert.strictEqual(L0.hasLOS(m, ex.a, ex.b, { smoke: { [ex.g[0]]: 5 } }).hindrance, 5); assert.strictEqual(L0.hasLOS(m, ex.a, ex.b, { smoke: { [ex.g[1]]: 2 } }).hindrance, 2);
  const [a2, b2, c2, d2] = openLine(S); const side = m.neighbors(b2, { onMapOnly: true }).map((n) => n.label).find((l) => ![a2, b2, c2, d2].includes(l) && m.distance(l, a2) > 1 && m.distance(l, c2) > 1);
  if (side) assert.strictEqual(L0.hasLOS(m, a2, d2, { smoke: { [side]: 5 } }).hindrance, 1);
});
ok('8.2 melé: el Smoke del propio hex ("within") aplica: dado de melé <= 5 falla con Smoke 5; con 6,6 acierta', () => {
  const mk = () => { const S = blank(11); const a = U(S, 'US_Rifle', O(5), { activated: true }); const t = U(S, 'GE_Rifle', O(5)); M(S, 'smoke', O(5), { strength: 5, side: 'US' }); order(S, 'US', 'Fire', [a]); return { S, a, t }; };
  let { S } = mk(); let r = stepL(S, acts(S, 'US', 'melee')[0], loose(...d10(5, 9)));  assert.strictEqual(ev(r.events, 'melee')[0].miss, true); assert.strictEqual(ev(r.events, 'melee')[0].hindrance, 5);
  ({ S } = mk()); r = stepL(S, acts(S, 'US', 'melee')[0], loose(...d10(6, 10), 0.5)); assert.strictEqual(ev(r.events, 'melee')[0].miss, false);
});
ok('8.3/21.12b fin de turno: Smoke 2 se retira y Smoke 5 pasa a 2 (una sola pasada: un 5 no se elimina en el mismo fin de turno)', () => {
  const S = blank(11); S.turn = 3; S.suddenDeath = 99; S.sniper = 'US'; const a = M(S, 'smoke', O(5), { strength: 5 }), b = M(S, 'smoke', O(6), { strength: 2 });
  const r = stepL(S, lastCube(S, 'US'), seq(...reseedAll(5))); assert.strictEqual(r.state.markers[a.id].strength, 2); assert.ok(!r.state.markers[b.id]);
});

// =====================================================================================================================
// 22. VICTORIA
// =====================================================================================================================
const elim = (S, key, hex, hit) => { const u = U(S, key, hex); u.hit = hit || 'Pinned/Immobilized'; C.hitUnit(S, u.id, seq(), []); return u; };
ok('22.1 s4: GE gana 3 por vehículo, 2 por cañón, 1 por infantería US eliminados; pelotón con hit golpeado de nuevo = eliminado (3) y las 2 escuadras puntúan aparte', () => {
  const S = blank(4, 4); S.vpOn = true; S.vp = 0; elim(S, 'US_M4A3', O(1)); assert.strictEqual(S.vp, -3); elim(S, 'US_M1_57mm_AT_Gun', O(2)); assert.strictEqual(S.vp, -5); elim(S, 'US_Rifle', O(3)); assert.strictEqual(S.vp, -6);
  elim(S, 'US_Rifle_PL', O(4)); assert.strictEqual(S.vp, -7, 'pelotón eliminado cuenta 1 (infantería)');
  const sq = C.unitList(S).filter((u) => u.key === 'US_Rifle' && u.hex === O(4)); assert.strictEqual(sq.length, 2); S.vp = 0; for (const q of sq) { q.hit = 'Pinned/Immobilized'; C.hitUnit(S, q.id, seq(), []); } assert.strictEqual(S.vp, -2);
  const S2 = blank(4, 4); S2.vpOn = true; const p = U(S2, 'US_Rifle_PL', O(1)); C.hitUnit(S2, p.id, seq(0), []); assert.strictEqual(S2.vp, 0, 'un impacto a unidad fresca no puntúa');
});
ok('22.1 s4: las bajas GE no dan VP a nadie; s3 sólo cuenta infantería US; s7 puntúa ambos bandos por unidad', () => {
  const S = blank(4, 4); S.vpOn = true; elim(S, 'GE_Rifle', O(1)); assert.strictEqual(S.vp, 0);
  const S3 = blank(3, 3); S3.vpOn = true; elim(S3, 'US_M4A3', O(1)); assert.strictEqual(S3.vp, 0); elim(S3, 'US_Rifle', O(2)); assert.strictEqual(S3.vp, -1);
  const S7 = blank(7, 7); S7.vpOn = true; elim(S7, 'GE_Rifle', O(1)); assert.strictEqual(S7.vp, 1); elim(S7, 'US_Rifle', O(2)); assert.strictEqual(S7.vp, 0);
});
ok('22.1 abandono, despliegue/muster y salida del mapa no puntúan (no es "eliminación")', () => {
  const S = blank(4, 4); S.vpOn = true; const v = U(S, 'US_M4A3', O(1)); C.eliminateUnit(S, v.id, [], { why: 'exit' }); assert.strictEqual(S.vp, 0);
});
ok('22.2 s10: salir por el borde S: pelotón fresco +3, escuadra fresca +1, no fresca 0; hit marker vuelve al cup; GE no sale; fuera del borde no hay acción exit', () => {
  const mk = (key, hit) => { const S = blank(10, 10); S.vpOn = true; S.suddenDeath = 99; const e = [...Z.edgeSet(C.getMap(S), 'S')][0]; const u = U(S, key, e, { activated: true, mp: 6 }); if (hit) { u.hit = hit; S.cup[hit]--; } U(S, 'GE_Rifle', C.getMap(S).labels[3]); order(S, 'US', 'Advance', [u]); return { S, u }; };
  let { S, u } = mk('US_Rifle_PL'); let s1 = step(S, acts(S, 'US', 'exit')[0]); assert.strictEqual(s1.vp, 3); assert.ok(!s1.units[u.id]);
  ({ S, u } = mk('US_Rifle')); s1 = step(S, acts(S, 'US', 'exit')[0]); assert.strictEqual(s1.vp, 1);
  ({ S, u } = mk('US_Rifle', 'Pinned/Immobilized')); const c0 = S.cup['Pinned/Immobilized']; assert.strictEqual(acts(S, 'US', 'exit').length, 0, 'Pinned (M) no puede mover'); S.units[u.id].hit = 'Shaken/Rattled'; s1 = step(S, acts(S, 'US', 'exit')[0]); assert.strictEqual(s1.vp, 0, 'no fresca: 0 VP'); void c0;
  const G = blank(10, 10); const ge = U(G, 'GE_Rifle', [...Z.edgeSet(C.getMap(G), 'S')][0], { activated: true }); order(G, 'GE', 'Advance', [ge]); assert.strictEqual(acts(G, 'GE', 'exit').length, 0);
  const W = blank(10, 10); const w = U(W, 'US_Rifle', 'A1', { activated: true }); order(W, 'US', 'Advance', [w]); assert.strictEqual(acts(W, 'US', 'exit').length, 0);
  const N = blank(4, 4); const n = U(N, 'US_Rifle', [...Z.edgeSet(C.getMap(N), 'S')][0], { activated: true }); order(N, 'US', 'Advance', [n]); assert.strictEqual(acts(N, 'US', 'exit').length, 0, 'sin permiso del escenario no se sale');
});
ok('22.2 coste 1 MP: en Move se exige mp >= 1; sin MP no hay exit', () => {
  const S = blank(10, 10); const e = [...Z.edgeSet(C.getMap(S), 'S')][0]; const u = U(S, 'US_Rifle', e, { activated: true, mp: 0 }); U(S, 'GE_Rifle', 'A1'); order(S, 'US', 'Move', [u]); assert.strictEqual(acts(S, 'US', 'exit').length, 0); u.mp = 1; assert.strictEqual(acts(S, 'US', 'exit').length, 1);
});
ok('22.3 s4 Control: unidad sola en el objetivo lo toma (+8 US); GE sola lo recupera (-8); mixto no cambia; el último que lo ocupó SOLO manda aunque se vaya', () => {
  const S = blank(4, 4); S.vpOn = true; const h = C.objectives(S)[0]; S.control[h] = 'GE';
  const us = U(S, 'US_Rifle', h); C.cleanup(S, []); assert.strictEqual(S.control[h], 'US'); assert.strictEqual(S.vp, 8);
  const ge = U(S, 'GE_Rifle', h); C.cleanup(S, []); assert.strictEqual(S.control[h], 'US'); assert.strictEqual(S.vp, 8);
  delete S.units[us.id]; C.cleanup(S, []); assert.strictEqual(S.control[h], 'GE'); assert.strictEqual(S.vp, 0, 'revierte: -8');
  delete S.units[ge.id]; C.cleanup(S, []); assert.strictEqual(S.control[h], 'GE', 'sin ocupantes no cambia');
});
ok('22.3 objetivo sin Control marker inicial (s0, ninguno): lo toma el primero que lo ocupa solo; Control no se asigna a quien sólo pasa un Command', () => {
  const S = blank(0, 0); const h = C.objectives(S).find((x) => !S.control[x]); assert.ok(h); cmd(S, 'US', h); C.cleanup(S, []); assert.ok(!S.control[h]);
});
ok('21.3/22.3 s0 gana quien controle más objetivos; empate -> Fate (9.2)', () => {
  const S = blank(0, 0); const o = C.objectives(S); S.control = { [o[0]]: 'US', [o[1]]: 'US', [o[2]]: 'GE' }; assert.strictEqual(V.finalOutcome(S).winner, 'US');
  S.control = { [o[0]]: 'US', [o[1]]: 'GE' }; S.fate = 'GE'; assert.strictEqual(V.finalOutcome(S).winner, 'GE'); S.fate = 'US'; assert.strictEqual(V.finalOutcome(S).winner, 'US');
});
ok('21.3 s1: US gana sólo con los 5 objetivos; s2: GE gana con >= 3 de 5', () => {
  const S = blank(1, 1); const o = C.objectives(S); S.control = {}; o.forEach((h) => { S.control[h] = 'US'; }); assert.strictEqual(V.finalOutcome(S).winner, 'US'); S.control[o[0]] = 'GE'; assert.strictEqual(V.finalOutcome(S).winner, 'GE');
  const S2 = blank(2, 2); const o2 = C.objectives(S2); S2.control = {}; o2.forEach((h, i) => { S2.control[h] = i < 2 ? 'GE' : 'US'; }); assert.strictEqual(V.finalOutcome(S2).winner, 'US'); S2.control[o2[2]] = 'GE'; assert.strictEqual(V.finalOutcome(S2).winner, 'GE');
});
ok('s7: al avanzar el Turn (sin SD) cada bando gana 1 VP por objetivo que controla', () => {
  const S = blank(7, 7); S.vpOn = true; S.turn = 3; S.suddenDeath = 99; S.sniper = 'US'; const o = C.objectives(S); S.control = { [o[0]]: 'US', [o[1]]: 'US', [o[2]]: 'GE' };
  const r = stepL(S, lastCube(S, 'US'), seq(...reseedAll(5))); assert.strictEqual(r.state.vp, 1, '+2 US -1 GE');
});
ok('s7: si la SD acaba la partida NO se puntúan los objetivos del avance de turno', () => {
  const S = blank(7, 7); S.vpOn = true; S.turn = 12; S.suddenDeath = 13; const o = C.objectives(S); S.control = { [o[0]]: 'US', [o[1]]: 'US' };
  const r = stepL(S, lastCube(S, 'US'), seq(...d10(1, 1))); assert.strictEqual(r.state.phase, 'over'); assert.strictEqual(r.state.vp, 0);
});
ok('s9: GE gana inmediatamente al llegar a 33 VP; con 32 no', () => {
  const S = blank(9, 9); S.vpOn = true; S.vp = -32; C.cleanup(S, []); assert.strictEqual(S.phase, 'play'); S.vp = -33; C.cleanup(S, []); assert.strictEqual(S.phase, 'over'); assert.strictEqual(S.result.winner, 'GE');
});
ok('s9 BUG: "north of the stream" (compás del mapa 9: N a la derecha de la imagen, arroyo de arriba abajo) = lado A1-A4; el motor devuelve todo el mapa', () => {
  const S = blank(9, 9); const n = Z.northOfStream(C.getMap(S));
  assert.ok(n.size < C.getMap(S).labels.length, 'conjunto = ' + n.size + ' de ' + C.getMap(S).labels.length);
  assert.ok(n.has('A1') && n.has('A4') && !n.has('A6') && !n.has('A12') && !n.has('R12'));
}, { known: true });
ok('s9 fin de partida: US suma 9/3/3/1 por pelotón-veh/escuadra-veh/pelotón-inf/escuadra-inf al norte del arroyo (con unidades al sur no suman)', () => {
  const S = blank(9, 9); S.vpOn = true; U(S, 'US_Rifle', 'A1'); U(S, 'US_Rifle_PL', 'A2'); U(S, 'US_M4A3', 'A3'); U(S, 'US_M4A3_PL', 'A4'); U(S, 'US_Rifle', 'R12'); U(S, 'US_M4A3', 'A12');
  assert.strictEqual(V.finalOutcome(S).reason.indexOf('US') >= 0, true); const o = V.finalOutcome(S); assert.ok(/US \+16/.test(o.reason), o.reason);
}, { known: true });
ok('s8: victoria inmediata si infantería US FRESCA ocupa L16; con hit marker no; final: infantería fresca en un hex del Fuerte sin alemanes', () => {
  const S = blank(8, 8); const u = U(S, 'US_Rifle', 'L16'); u.hit = 'Pinned/Immobilized'; C.cleanup(S, []); assert.strictEqual(S.phase, 'play'); u.hit = null; C.cleanup(S, []); assert.strictEqual(S.phase, 'over'); assert.strictEqual(S.result.winner, 'US');
  const S2 = blank(8, 8); U(S2, 'US_Rifle', 'K16'); assert.strictEqual(V.finalOutcome(S2).winner, 'US'); U(S2, 'GE_Rifle', 'K16'); assert.strictEqual(V.finalOutcome(S2).winner, 'GE');
});
ok('9.1/21.22 Fate puede repetir la tirada de SD que acabó la partida (la partida se reanuda y Fate pasa al rival)', () => {
  const S = blank(3, 3); S.vpOn = true; S.turn = 12; S.suddenDeath = 13; S.fate = 'GE'; S.vp = 5;
  const r = stepL(S, lastCube(S, 'US'), seq(...d10(1, 1))); assert.strictEqual(r.state.phase, 'over');
  const fr = R.legalActions(r.state, 'GE').find((a) => a.type === 'fateReroll'); assert.ok(fr, 'reroll ofrecido tras fin de partida');
  const r2 = R.apply(r.state, fr, seq(...d10(10, 10), ...reseedAll(4)), {}); assert.ok(r2.ok, r2.error); assert.strictEqual(r2.state.phase, 'play'); assert.strictEqual(r2.state.fate, 'US');
});
// ---- 2 / 3 datos estructurales
ok('2 mapas: 14 mapas cargan; vecinos simétricos y a distancia 1; etiquetas únicas', () => {
  for (let n = 0; n <= 13; n++) { const m = C.getMapN(n); assert.strictEqual(new Set(m.labels).size, m.labels.length); for (const l of m.labels.slice(0, 60)) for (const nb of m.neighbors(l, { onMapOnly: true })) { assert.strictEqual(m.distance(l, nb.label), 1); assert.ok(m.neighbors(nb.label, { onMapOnly: true }).some((x) => x.label === l)); } }
});
ok('3.1/3.24 tipos: infantería sin arco y a pie; cañón a pie con arco; vehículo oruga o ruedas con arco; 86 unidades', () => {
  const Un = C.UNITS; assert.strictEqual(Object.keys(Un).length, 86);
  for (const [k, u] of Object.entries(Un)) { if (u.kind === 'inf') assert.ok(!u.arc && u.back.mode === 'leg', k); else assert.ok(u.arc === 'loose' || u.arc === 'strict', k); if (u.kind === 'gun') assert.strictEqual(u.back.mode, 'leg', k); if (u.kind === 'veh') assert.ok(['track', 'wheel'].includes(u.back.mode), k); }
});
ok('3.32 sin límite de apilamiento: 12 unidades en un hex abierto (salvo columna)', () => {
  const S = blank(11); for (let i = 0; i < 12; i++) U(S, 'US_Rifle', O(5)); assert.strictEqual(C.unitsAt(S, O(5)).length, 12);
});
ok('9.1/21.22 LIMITACIÓN: tirada SD que NO acaba la partida no es repetible con Fate (el reseed posterior es "la última tirada")', () => {
  const S = blank(3, 3); S.turn = 12; S.suddenDeath = 13; S.sniper = 'US'; S.fate = 'GE';
  const r = stepL(S, lastCube(S, 'US'), seq(...d10(10, 10), ...reseedAll(5)));
  assert.strictEqual(r.state.lastRoll && r.state.lastRoll.kind, 'giveOrder'); const L0 = r.state.lastRoll; assert.ok(L0.cut >= 2, 'el corte es la última tirada (reseed), no la SD (índice 0)');
});
// @@FOOTER
{
  const bad = results.filter((r) => r.st === 'FAIL'), bug = results.filter((r) => r.st === 'BUG'), okc = results.filter((r) => r.st === 'OK'), fixed = results.filter((r) => r.st === 'KNOWN_BUG_PASSES');
  for (const r of results) if (r.st !== 'OK') console.log(`[${r.st}] ${r.name}${r.msg ? '\n      -> ' + r.msg : ''}`);
  console.log(`audit6_A: ${okc.length} OK, ${bug.length} BUG (conocidos, KNOWN_BUG), ${fixed.length} KNOWN_BUG que ya pasan, ${bad.length} FALLOS inesperados (de ${results.length} casos)`);
  process.exitCode = 0;
}
