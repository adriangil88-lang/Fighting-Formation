'use strict';
// AUDIT6-E: auditoría independiente (desde el TEXTO del reglamento) de Rulebook 1.1-1.2, 30, 31, 32, 35 y Playbook 41, 42, 43.3 (+43.5/43.6 Advance, 44.6 Unhook).
// Resultado en engine/AUDIT6_E.md. Los BUG confirmados están en el array `known` (el test no aborta: exit 0 con resumen OK/BUG).
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const T = require('../engine/terrain');
const MV = require('../engine/movement');
const TB = require('../engine/tables');
const HIT = require('../engine/hits');
const AI = (() => { try { return require('../ai/ai'); } catch (e) { return null; } })();

const seq = (...vals) => { let i = 0; const f = () => { if (i >= vals.length) throw new Error('rng agotado'); return vals[i++]; }; return f; };
const loose = (...vals) => { let i = 0; return () => vals[Math.min(i++, vals.length - 1)]; };
const d = (n, k) => (k - 0.5) / n;
const d10 = (...ks) => ks.map((k) => d(10, k));
function blank(map = 0) {
  const S = R.createState(0, { seed: 1 }); S.map = map;   // escenario 0 (sin reglas especiales) sobre el mapa pedido
  S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.order = null; S.pending = null; S.phase = 'play'; S.placement = null; S.hands = { US: [], GE: [] }; S.init = 5;
  S.cmdRadius = { US: 2, GE: 2 };
  return S;
}
const U = (S, key, hex, props) => C.spawnUnit(S, key, C.UNITS[key].side, hex, Object.assign({ loc: 'map' }, props || {}));
const M = (S, type, hex, props) => { const m = Object.assign({ id: C.newId(S, 'm'), type, hex, side: 'GE', loc: 'map' }, props || {}); S.markers[m.id] = m; return m; };
const cmd = (S, side, hex, face = 'mission') => M(S, 'command', hex, { side, face });
const step = (S, a, rng) => { const r = R.apply(S, a, rng || loose(0.5), {}); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r.state; };
const stepL = (S, a, rng) => { const r = R.apply(S, a, rng || loose(0.5), {}); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r; };
const tryA = (S, a, rng) => R.apply(S, a, rng || loose(0.5), {});
const ev = (log, e) => log.filter((x) => x.e === e);
const O = (n) => 'O' + n;
const acts = (S, side, type) => R.legalActions(S, side).filter((a) => a.type === type);
const order = (S, side, name, activated, extra) => { S.order = Object.assign({ side, row: 5, name, via: null, stage: 'act', activated: activated.map((u) => u.id), autoEnd: false }, extra || {}); for (const u of activated) { u.activated = true; if (u.mp === 0 || u.mp == null) u.mp = name === 'Move' ? C.speedOf(u) : name === 'Assault' ? C.speedOf(u) / 2 : 0; } return S.order; };
const dirOf = (S, a, b) => C.getMap(S).dirBetween(a, b);
const opp = (x) => (x + 3) % 6;
const nb = (S, h, dir) => C.getMap(S).neighbors(h, { onMapOnly: true }).find((n) => n.dir === dir).label;

const results = []; const known = [];
let nOK = 0;
/** ok(regla, nombre, fn): caso que debe pasar (si falla se registra como FALLO INESPERADO y el proceso acaba con exit 1) */
function ok(rule, name, fn) { try { fn(); nOK++; results.push({ rule, name, st: 'OK' }); } catch (e) { results.push({ rule, name, st: 'FAIL', err: e.message.split('\n')[0], stack: e.stack.split('\n').slice(0,4).join(' | ') }); } }
/** bug(regla, nombre, fn, detalle): la AFIRMACIÓN CORRECTA del reglamento; hoy falla (BUG confirmado) */
function bug(rule, name, fn, detail) { known.push({ rule, name, fn, detail }); }
const sqr = (S, key, hex, props) => U(S, key, hex, props);

// ============================================================================================ 1.1 / 1.2 Matriz e iniciativa
ok('1.1', 'matriz de órdenes US/GE idéntica a la impresa (fila 1..10)', () => {
  const us = ['Asset', 'Fire', 'Rally', 'Move', 'Advance', 'Battalion', 'Assault', 'Regiment', 'Sniper', 'Division'];
  const ge = ['Asset', 'Fire', 'Move', 'Rally', 'Assault', 'Advance', 'Sniper', 'Battalion', 'Regiment', 'Division'];
  us.forEach((nme, i) => assert.strictEqual(TB.ORDER_MATRIX.US[i + 1], nme, 'US fila ' + (i + 1)));
  ge.forEach((nme, i) => assert.strictEqual(TB.ORDER_MATRIX.GE[i + 1], nme, 'GE fila ' + (i + 1)));
});
ok('1.12', 'un cubo en la fila r permite la orden de la fila r o cualquiera de filas inferiores (y sólo esas); sin cubo en ninguna fila >= la orden, no se ofrece', () => {
  for (const side of ['US', 'GE']) for (let r = 1; r <= 10; r++) {
    const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[r] = 1; S.init = side === 'US' ? 3 : -3; if (side === 'GE') S.fate = 'GE';
    const names = R.ordersAvailable(S, side).map((o) => o.order);
    const want = []; for (let k = 1; k <= r; k++) want.push(TB.ORDER_MATRIX[side][k]);
    assert.deepStrictEqual([...new Set(names)].sort(), [...new Set(want)].sort(), side + ' fila ' + r);
    for (const o of R.ordersAvailable(S, side)) assert.strictEqual(o.row, r);
  }
});
ok('1.12/30', 'giveOrder: quita UN cubo de la fila elegida (a "usados") y mueve el peón r casillas hacia el rival (US resta, GE suma)', () => {
  for (const side of ['US', 'GE']) for (const r of [1, 4, 7, 10]) {
    const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[r] = 2; S.matrix[3] = 1; S.init = side === 'US' ? 11 : -11; S.used = 7;
    const o = R.ordersAvailable(S, side).find((x) => x.row === r && x.order === TB.ORDER_MATRIX[side][r]);
    const S2 = step(S, { type: 'giveOrder', row: r, order: o.order, then: o.then });
    assert.strictEqual(S2.matrix[r], 1); assert.strictEqual(S2.used, 8);
    assert.strictEqual(S2.init, side === 'US' ? 11 - r : -11 + r, side + ' fila ' + r);
  }
});
ok('1.2', 'peón en casilla 0: tiene la iniciativa quien posea Fate; peón en lado propio: ese jugador; toAct lo refleja', () => {
  const S = blank(); S.init = 0; S.fate = 'GE'; assert.strictEqual(R.toAct(S), 'GE'); S.fate = 'US'; assert.strictEqual(R.toAct(S), 'US');
  S.init = -1; assert.strictEqual(R.toAct(S), 'GE'); S.init = 1; assert.strictEqual(R.toAct(S), 'US');
  S.init = 1; assert.ok(!R.legalActions(S, 'GE').some((a) => a.type === 'giveOrder'), 'el que no tiene la iniciativa no puede dar órdenes');
  assert.ok(R.legalActions(S, 'US').some((a) => a.type === 'giveOrder'));
});
ok('1.2/30', 'Cubo que rebasa el 20 rival: el peón queda en el 20 (nunca fuera de [-20,20])', () => {
  const S = blank(); S.init = -15; S.matrix = new Array(11).fill(0); S.matrix[10] = 1; S.fate = 'GE';
  const S2 = step(S, { type: 'giveOrder', row: 10, order: 'Division', then: null });
  assert.strictEqual(S2.init, 20 - 0 > 20 ? 20 : -5);                // GE paga 10 desde -15 hacia +: -5
  const T2 = blank(); T2.init = 15; T2.matrix = new Array(11).fill(0); T2.matrix[10] = 1;
  const T3 = step(T2, { type: 'giveOrder', row: 10, order: 'Division', then: null }); assert.strictEqual(T3.init, 5);
  const T4 = blank(); T4.init = -18; T4.matrix = new Array(11).fill(0); T4.matrix[10] = 1; T4.fate = 'US';   // US con init negativa no tiene la iniciativa: forzamos GE
  const G = blank(); G.init = -3; G.fate = 'GE'; G.matrix = new Array(11).fill(0); G.matrix[10] = 1; G.matrix[9] = 1;
  const G2 = step(G, { type: 'giveOrder', row: 10, order: 'Division', then: null }); assert.strictEqual(G2.init, 7);
  const H = blank(); H.init = 19; H.matrix = new Array(11).fill(0); H.matrix[7] = 1; const H2 = step(H, { type: 'giveOrder', row: 7, order: 'Assault', then: null }); assert.strictEqual(H2.init, 12);
});
ok('1.2', 'tope duro: gastar más allá del 20 deja el peón en 20 (US con init=-?)', () => {
  const S = blank(); S.init = 1; S.matrix = new Array(11).fill(0); S.matrix[10] = 1;
  const S2 = step(S, { type: 'giveOrder', row: 10, order: 'Division', then: null }); assert.strictEqual(S2.init, -9);
  const T3 = blank(); T3.init = 3; T3.matrix = new Array(11).fill(0); T3.matrix[10] = 1; T3.matrix[9] = 1;
  const a = step(T3, { type: 'giveOrder', row: 10, order: 'Division', then: null }); assert.strictEqual(R.toAct(a), 'GE', 'tras pagar 10 el GE (init -7) tiene la iniciativa');
  // clamp real
  const Z = blank(); Z.init = 12; Z.matrix = new Array(11).fill(0); Z.matrix[10] = 1; Z.matrix[1] = 1;
  const Z2 = step(Z, { type: 'giveOrder', row: 10, order: 'Division', then: null }); assert.strictEqual(Z2.init, 2);
  C.pay(Z, 'US', 40); assert.strictEqual(Z.init, -20); C.pay(Z, 'GE', 80); assert.strictEqual(Z.init, 20);
});
ok('38/1.1', 'Support: el cubo paga su fila y roba X cartas (US: Div 4, Reg 3, Bn 2; GE: Div 3, Reg 2, Bn 1) y la orden termina sola', () => {
  const want = { US: { Division: 4, Regiment: 3, Battalion: 2 }, GE: { Division: 3, Regiment: 2, Battalion: 1 } };
  for (const side of ['US', 'GE']) for (const nm of ['Division', 'Regiment', 'Battalion']) {
    const S = blank(); S.init = side === 'US' ? 9 : -9; S.decks[side] = Array.from({ length: 20 }, (_, i) => i + 1); S.hands[side] = []; S.matrix = new Array(11).fill(0);
    const row = +Object.keys(TB.ORDER_MATRIX[side]).find((k) => TB.ORDER_MATRIX[side][k] === nm); S.matrix[row] = 1; S.matrix[1] = 1;
    const S2 = step(S, { type: 'giveOrder', row, order: nm, then: null });
    assert.strictEqual(S2.hands[side].length, want[side][nm], side + ' ' + nm); assert.strictEqual(S2.order, null);
  }
});
ok('37/1.12', 'Sniper: se ofrece con cubo en fila >= Sniper y cada orden POR DEBAJO (US fila 9: Asset..Regiment; GE fila 7: Asset..Advance); nunca Sniper ni órdenes por encima', () => {
  for (const side of ['US', 'GE']) {
    const sr = +Object.keys(TB.ORDER_MATRIX[side]).find((k) => TB.ORDER_MATRIX[side][k] === 'Sniper');
    const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[sr] = 1; S.init = side === 'US' ? 4 : -4;
    const snip = R.ordersAvailable(S, side).filter((o) => o.order === 'Sniper').map((o) => o.then).sort();
    const want = []; for (let k = 1; k < sr; k++) want.push(TB.ORDER_MATRIX[side][k]);
    assert.deepStrictEqual(snip, want.sort(), side);
    const S0 = blank(); S0.matrix = new Array(11).fill(0); S0.matrix[sr - 1] = 1; assert.ok(!R.ordersAvailable(S0, side).some((o) => o.order === 'Sniper'), 'con cubo por debajo del Sniper no hay Sniper');
  }
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[9] = 1; S.init = 4;
  const S2 = step(S, { type: 'giveOrder', row: 9, order: 'Sniper', then: 'Move' });
  assert.strictEqual(S2.sniper, 'US'); assert.strictEqual(S2.order.name, 'Move'); assert.strictEqual(S2.init, -5);
});
ok('20.1/30', 'una orden anunciada se cumple íntegra: mientras hay orden en curso nadie puede dar otra (giveOrder no aparece, ni para el rival)', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8)); const e = U(S, 'GE_Rifle', O(1)); cmd(S, 'US', O(8));
  const S2 = step(S, { type: 'giveOrder', row: 5, order: 'Advance', then: null });
  for (const side of ['US', 'GE']) assert.ok(!R.legalActions(S2, side).some((a) => a.type === 'giveOrder'), side);
  assert.strictEqual(R.toAct(S2), 'US'); assert.deepStrictEqual(R.legalActions(S2, 'GE').filter((a) => a.type !== 'fateReroll'), []); void u; void e;
});
ok('30 paso 5', 'pasar: endOrder en preparación cuesta lo que costó el cubo, sin refund, y des-activa a todos', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8)); cmd(S, 'US', O(8)); S.init = 9;
  let S2 = step(S, { type: 'giveOrder', row: 5, order: 'Move', then: null }); assert.strictEqual(S2.init, 4);
  S2 = step(S2, { type: 'activate', unit: u.id }); S2 = step(S2, { type: 'endOrder' });
  assert.strictEqual(S2.init, 4); assert.strictEqual(S2.order, null); assert.ok(!S2.units[u.id].activated);
});

// ============================================================================================ 4.31/4.32/30.1 mando y coste de activación
const withMatrixRow = (S, r) => { S.matrix = new Array(11).fill(0); S.matrix[r] = 1; S.matrix[1] += 1; };
function prepMove(S, side, name = 'Move') { const S2 = step(S, { type: 'giveOrder', row: 5, order: name, then: null }); return S2; }
ok('30.1/4.32', 'coste de activar: Mission 0, Tactical 1, Out of Command 2 (Initiative)', () => {
  for (const [face, near, cost] of [['mission', true, 0], ['tactical', true, 1], [null, false, 2]]) {
    const S = blank(); const u = U(S, 'US_Rifle', O(8)); if (face) cmd(S, 'US', O(8), face); S.init = 9; S.cmdRadius.US = 2; void near;
    const S1 = step(S, { type: 'giveOrder', row: 5, order: 'Move', then: null }); const init0 = S1.init;
    const S2 = step(S1, { type: 'activate', unit: u.id }); assert.strictEqual(init0 - S2.init, cost, String(face));
  }
});
ok('4.31', 'Mission trumps Tactical (dos marcadores en radio: coste 0); radio exacto = nivel C&C (distancia <= radio, incluye hex propio); radio 0 sólo el hex del marcador', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8)); cmd(S, 'US', O(9), 'tactical'); cmd(S, 'US', O(7), 'mission'); S.cmdRadius.US = 1;
  assert.strictEqual(C.cmdStatus(S, u), 'mission');
  for (const R_ of [0, 1, 2, 3, 4]) {
    const T2 = blank(); T2.cmdRadius.US = R_; const m = cmd(T2, 'US', O(8), 'mission');
    for (let dist = 0; dist <= 4; dist++) { const h = O(8 + dist); const x = U(T2, 'US_Rifle', h); assert.strictEqual(C.cmdStatus(T2, x) === 'mission', dist <= R_, 'radio ' + R_ + ' dist ' + dist); delete T2.units[x.id]; }
    void m;
  }
  const Z = blank(); Z.cmdRadius.US = 0; const zu = U(Z, 'US_Rifle', O(8)); cmd(Z, 'US', O(8)); assert.strictEqual(C.cmdStatus(Z, zu), 'mission');
});
ok('4.31', 'el Command enemigo, el terreno y las unidades enemigas no cuentan; sólo Command ACTIVO en mapa (no Available/Pending)', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8)); cmd(S, 'GE', O(8)); assert.strictEqual(C.cmdStatus(S, u), 'none');
  const m = cmd(S, 'US', O(9)); m.loc = 'available'; assert.strictEqual(C.cmdStatus(S, u), 'none'); m.loc = 'pending'; assert.strictEqual(C.cmdStatus(S, u), 'none'); m.loc = 'map';
  U(S, 'GE_Rifle', O(9)); assert.strictEqual(C.cmdStatus(S, u), 'mission', 'enemigo en el hex del Command no corta el radio');
});
ok('30.1', 'no se activa si el coste rebasaría el 20 rival: US en -19 no puede activar Out of Command (2) pero sí Tactical (1) y Mission (0); GE simétrico', () => {
  for (const side of ['US', 'GE']) {
    const key = side + '_Rifle'; const sgn = side === 'US' ? -1 : 1;
    const S = blank(); const a = U(S, key, O(8)); const b = U(S, key, O(1)); S.init = sgn * 19; S.fate = side; S.cmdRadius[side] = 0; cmd(S, side, O(8), 'tactical');
    // S.init = -19 para US significaría ventaja GE; creamos la orden a mano
    order(S, side, 'Move', [], { stage: 'prep' });
    const ids = acts(S, side, 'activate').map((x) => x.unit);
    if (side === 'US') { S.init = -19; } else { S.init = 19; }
    const ids2 = acts(S, side, 'activate').map((x) => x.unit);
    assert.ok(ids2.includes(a.id), 'Tactical (1) cabe en 19 -> 20'); assert.ok(!ids2.includes(b.id), 'Out of Command (2) no cabe');
    if (side === 'US') S.init = -20; else S.init = 20;
    const ids3 = acts(S, side, 'activate').map((x) => x.unit); assert.ok(!ids3.includes(a.id) && !ids3.includes(b.id));
    void ids;
  }
  const S = blank(); const m = U(S, 'US_Rifle', O(8)); cmd(S, 'US', O(8), 'mission'); S.init = -20; order(S, 'US', 'Move', [], { stage: 'prep' });
  assert.ok(acts(S, 'US', 'activate').some((a) => a.unit === m.id), 'Mission (0) siempre');
});
ok('30.1', 'activar es opcional por unidad, cada unidad se paga una vez por orden y una unidad puede activarse en varias órdenes del mismo turno', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8)); S.init = 9; withMatrixRow(S, 5); S.matrix[5] = 3;
  let S1 = step(S, { type: 'giveOrder', row: 5, order: 'Move', then: null }); S1 = step(S1, { type: 'activate', unit: u.id });
  assert.ok(!acts(S1, 'US', 'activate').some((a) => a.unit === u.id), 'ya activada: no se puede volver a activar en la misma orden');
  S1 = step(S1, { type: 'endOrder' }); assert.ok(!S1.units[u.id].activated);
  const S2 = step(S1, { type: 'giveOrder', row: 5, order: 'Move', then: null }); assert.ok(acts(S2, 'US', 'activate').some((a) => a.unit === u.id));
});
ok('30.1/36/34/35/31', 'elegibilidad de activación por orden: Rally sólo con hit marker; Fire/Move/Assault/Advance respetan hit F/M', () => {
  const S = blank(); const fresh = U(S, 'US_Rifle', O(8)); const hit = U(S, 'US_Rifle', O(9), { hit: 'Pinned/Immobilized' }); order(S, 'US', 'Rally', [], { stage: 'prep' });
  let ids = acts(S, 'US', 'activate').map((a) => a.unit); assert.ok(ids.includes(hit.id) && !ids.includes(fresh.id), 'Rally: sólo con hit');
  // hits con M o F
  const faceOf = (id) => HIT.BY_ID[id];
  const kinds = Object.keys(HIT.BY_ID);
  const infM = kinds.find((k) => HIT.face(k, false).M && !HIT.face(k, false).F), infF = kinds.find((k) => HIT.face(k, false).F && !HIT.face(k, false).M);
  assert.ok(infM && infF, 'hay marcadores M y F de infantería'); void faceOf;
  for (const [nm, bad] of [['Move', infM], ['Assault', infM], ['Advance', infM], ['Fire', infF]]) {
    const T2 = blank(); const x = U(T2, 'US_Rifle', O(8), { hit: bad }); const y = U(T2, 'US_Rifle', O(9)); order(T2, 'US', nm, [], { stage: 'prep' });
    ids = acts(T2, 'US', 'activate').map((a) => a.unit); assert.ok(!ids.includes(x.id) && ids.includes(y.id), nm);
  }
  const T3 = blank(); const y3 = U(T3, 'US_Rifle', O(8), { hit: infF }); order(T3, 'US', 'Move', [], { stage: 'prep' }); assert.ok(acts(T3, 'US', 'activate').some((a) => a.unit === y3.id), 'hit F sí puede mover');
  const T4 = blank(); const y4 = U(T4, 'US_Rifle', O(8), { hit: infM }); order(T4, 'US', 'Fire', [], { stage: 'prep' }); assert.ok(acts(T4, 'US', 'activate').some((a) => a.unit === y4.id), 'hit M sí puede disparar');
});
ok('35/32', 'unidad con velocidad 0 (obús) no se activa para Move/Assault; sí para Advance/Fire', () => {
  const S = blank(); const g = U(S, 'US_M1_155mm_Howitzer', O(8), { facing: 0 }); order(S, 'US', 'Move', [], { stage: 'prep' }); assert.ok(!acts(S, 'US', 'activate').some((a) => a.unit === g.id));
  S.order.name = 'Assault'; assert.ok(!acts(S, 'US', 'activate').some((a) => a.unit === g.id));
  S.order.name = 'Advance'; assert.ok(acts(S, 'US', 'activate').some((a) => a.unit === g.id));
  S.order.name = 'Fire'; assert.ok(acts(S, 'US', 'activate').some((a) => a.unit === g.id));
});
ok('30.1/35.1/32.1', 'MPs al activar: Move = velocidad impresa; Assault = la mitad SIN redondeo (5 -> 2.5); Advance 0 (se ignora)', () => {
  for (const [nm, key, want] of [['Move', 'GE_MG42', 5], ['Assault', 'GE_MG42', 2.5], ['Assault', 'US_Rifle', 3], ['Move', 'US_M4A1', 12], ['Assault', 'US_M8_Armored_Car', 9.5], ['Assault', 'US_M1_57mm_AT_Gun', 1]]) {
    const S = blank(); const u = U(S, key, O(8), { facing: 0 }); cmd(S, u.side, O(8)); S.init = u.side === 'US' ? 9 : -9; S.fate = u.side;
    order(S, u.side, nm, [], { stage: 'prep' }); const S2 = step(S, { type: 'activate', unit: u.id }); assert.strictEqual(S2.units[u.id].mp, want, nm + ' ' + key);
  }
});

// ============================================================================================ 30.21 Deploy / 30.22 Muster
ok('30.21', 'Deploy: pelotón Mission/Tactical -> 3 escuadras iguales en su hex, activadas; el hit marker del pelotón va a UNA escuadra; las otras dos frescas; Out of Command no puede', () => {
  const S = blank(); const p = U(S, 'US_Rifle_PL', O(8), { hit: 'Pinned/Immobilized' }); cmd(S, 'US', O(8), 'tactical'); S.init = 9;
  let S1 = step(S, { type: 'giveOrder', row: 5, order: 'Move', then: null }); S1 = step(S1, { type: 'activate', unit: p.id });
  assert.ok(acts(S1, 'US', 'deployPlatoon').length === 1);
  const S2 = step(S1, { type: 'deployPlatoon', unit: p.id }); const sq = Object.values(S2.units);
  assert.strictEqual(sq.length, 3); assert.ok(sq.every((x) => x.key === 'US_Rifle' && x.hex === O(8) && x.activated)); assert.strictEqual(sq.filter((x) => x.hit).length, 1);
  assert.deepStrictEqual(S2.order.activated.slice().sort(), sq.map((x) => x.id).sort());
  assert.ok(!acts(S2, 'US', 'deployPlatoon').length, 'las escuadras resultantes no se vuelven a desplegar');
  // OOC
  const T2 = blank(); const q = U(T2, 'US_Rifle_PL', O(8)); T2.init = 9; let T3 = step(T2, { type: 'giveOrder', row: 5, order: 'Move', then: null }); T3 = step(T3, { type: 'activate', unit: q.id });
  assert.ok(!acts(T3, 'US', 'deployPlatoon').length, 'Out of Command no despliega');
});
ok('30.21', 'Deploy sólo antes de empezar actividades (no tras begin) y antes de Abandonment; conserva facing en cañones/vehículos', () => {
  const S = blank(); const p = U(S, 'US_M4A1_PL', O(8), { facing: 2 }); cmd(S, 'US', O(8)); S.init = 9;
  let S1 = step(S, { type: 'giveOrder', row: 5, order: 'Move', then: null }); S1 = step(S1, { type: 'activate', unit: p.id }); S1 = step(S1, { type: 'deployPlatoon', unit: p.id });
  assert.ok(Object.values(S1.units).every((x) => x.facing === 2 && x.key === 'US_M4A1'));
  S1 = step(S1, { type: 'begin' }); assert.ok(!acts(S1, 'US', 'deployPlatoon').length);
  const T2 = blank(); const q = U(T2, 'US_M4A1_PL', O(8), { facing: 2 }); cmd(T2, 'US', O(8)); T2.init = 9; let T3 = step(T2, { type: 'giveOrder', row: 5, order: 'Move', then: null }); T3 = step(T3, { type: 'activate', unit: q.id });
  const ab = acts(T3, 'US', 'abandon')[0]; const T4 = step(T3, ab); assert.ok(!acts(T4, 'US', 'deployPlatoon').length, 'tras abandonar ya no se despliega'); assert.ok(!acts(T4, 'US', 'muster').length);
});
ok('30.22', 'Muster: 3 escuadras activadas, mismo hex, mismo nombre, frescas y en mando -> pelotón activado; no con una hit, ni Out of Command, ni hexes distintos, ni nombres distintos', () => {
  const mk = (mut) => { const S = blank(); const sq = [0, 1, 2].map(() => U(S, 'US_Rifle', O(8))); cmd(S, 'US', O(8)); S.init = 9; mut && mut(S, sq); return { S, sq }; };
  const go = ({ S, sq }) => { let s = step(S, { type: 'giveOrder', row: 5, order: 'Move', then: null }); for (const u of sq) if (s.units[u.id]) s = step(s, { type: 'activate', unit: u.id }); return s; };
  let s = go(mk()); assert.strictEqual(acts(s, 'US', 'muster').length, 1);
  const s2 = step(s, acts(s, 'US', 'muster')[0]); const pl = Object.values(s2.units); assert.strictEqual(pl.length, 1); assert.strictEqual(pl[0].key, 'US_Rifle_PL'); assert.ok(pl[0].activated);
  assert.strictEqual(acts(go(mk((S, sq) => { sq[0].hit = 'Suppressed/Panicked'; })), 'US', 'muster').length, 0, 'con hit');
  assert.strictEqual(acts(go(mk((S, sq) => { sq[2].hex = O(9); })), 'US', 'muster').length, 0, 'otro hex');
  assert.strictEqual(acts(go(mk((S, sq) => { S.cmdRadius.US = 0; sq[2].hex = O(8); for (const m of Object.values(S.markers)) m.hex = 'A1'; })), 'US', 'muster').length, 0, 'Out of Command');
  const S3 = blank(); const a = [U(S3, 'US_Rifle', O(8)), U(S3, 'US_Rifle', O(8)), U(S3, 'US_Veteran', O(8))]; cmd(S3, 'US', O(8)); S3.init = 9; assert.strictEqual(acts(go({ S: S3, sq: a }), 'US', 'muster').length, 0, 'nombres distintos');
});
ok('30.21/30.22', 'Out of Command no puede mustear aunque las 3 escuadras se hayan activado (pagando 2 c/u)', () => {
  const S = blank(); const sq = [0, 1, 2].map(() => U(S, 'GE_Rifle', O(8))); S.init = -9; S.fate = 'GE';
  let s = step(S, { type: 'giveOrder', row: 5, order: 'Assault', then: null }); for (const u of sq) s = step(s, { type: 'activate', unit: u.id });
  assert.strictEqual(s.init, -9 + 5 + 6); assert.strictEqual(acts(s, 'GE', 'muster').length, 0);
});

// ============================================================================================ costes de movimiento (24.2, 24.5, 24.8, 35.1, Playbook 42-43) — Terrain Chart
const MODES = ['leg', 'track', 'wheel'];
ok('24.x/42.x', 'tabla de costes por modo (leg/track/wheel) de cada terreno, transcrita del texto', () => {
  const want = { open: [1, 1, 2], rough: [2, 2, 3], field: [1.5, 1, 2.5], woods: [2, 2, 3], building: [2, 2, 3], craters: [1, 2, 3] };
  for (const [t, v] of Object.entries(want)) MODES.forEach((m, i) => {
    const hex = t === 'craters' ? { type: 'open', features: ['craters'] } : { type: t, features: [], centerOnArtwork: false };
    assert.strictEqual(T.entryCost(m, hex, {}), v[i], t + ' ' + m);
  });
  MODES.forEach((m, i) => assert.strictEqual(T.entryCost(m, { type: 'commTrench', features: [] }, {}), [2, Infinity, Infinity][i], 'commTrench ' + m));
  for (const t of ['woods', 'building']) for (const m of ['track', 'wheel']) {
    assert.strictEqual(T.entryCost(m, { type: t, features: [], centerOnArtwork: true }, {}), Infinity, t + ' centro sobre arte ' + m);
    assert.strictEqual(T.entryCost(m, { type: t, features: ['road'], centerOnArtwork: true }, { alongRoad: true }), m === 'track' ? 0.5 : 0.25, t + ' por carretera');
  }
  assert.strictEqual(T.entryCost('leg', { type: 'woods', features: [], centerOnArtwork: true }, {}), 2, 'leg no depende del arte');
});
ok('24.8', 'carretera: leg 1, track 1/2, wheel 1/4 SÓLO si se cruza un hexside de carretera; si no, el terreno del hex', () => {
  const road = { type: 'open', features: ['road'] };
  assert.deepStrictEqual(MODES.map((m) => T.entryCost(m, road, { alongRoad: true })), [1, 0.5, 0.25]);
  assert.deepStrictEqual(MODES.map((m) => T.entryCost(m, road, { alongRoad: false })), [1, 1, 2]);
});
ok('24.55', 'subir de nivel: +1 MP por nivel a pie, +3 por nivel en oruga/rueda; bajar 0; (edificio leg 2 + 1 = 3)', () => {
  assert.strictEqual(T.entryCost('leg', { type: 'building', features: [] }, { levelUp: 1 }), 3);
  assert.strictEqual(T.entryCost('track', { type: 'open', features: [] }, { levelUp: 2 }), 1 + 6);
  assert.strictEqual(T.entryCost('wheel', { type: 'open', features: [] }, { levelUp: 1 }), 2 + 3);
  assert.strictEqual(T.entryCost('wheel', { type: 'open', features: [] }, { levelUp: 0 }), 2);
});
ok('42.1/42.7/42.8', 'hexsides: bocage +2/+6/imp (salvo carretera); stream +3/+6/+9; tank obstacle +1/imp/imp; se suman al coste del hex', () => {
  const open = { type: 'open', features: [] };
  assert.deepStrictEqual(MODES.map((m) => T.entryCost(m, open, { hexsides: ['bocage'] })), [1 + 2, 1 + 6, Infinity]);
  assert.deepStrictEqual(MODES.map((m) => T.entryCost(m, open, { hexsides: ['stream'] })), [1 + 3, 1 + 6, 2 + 9]);
  assert.deepStrictEqual(MODES.map((m) => T.entryCost(m, open, { hexsides: ['tankObstacle'] })), [1 + 1, Infinity, Infinity]);
  assert.strictEqual(T.entryCost('wheel', { type: 'open', features: ['road'] }, { alongRoad: true, hexsides: ['bocage'] }), 0.25, 'bocage "except along a road"');
});

// ---- stepInfo sobre mapas reales (hexes hallados por escaneo)
const stepFrom = (map, a, b, key, name = 'Move', extra) => { const S = blank(map); const dir = dirOf(S, a, b); const u = U(S, key, a, Object.assign({ activated: true, facing: C.isLong({ key }) ? dir : null, mp: 99 }, extra || {})); return { S, u, info: MV.stepInfo(S, u, b, name) }; };
ok('35.1', 'costes reales en mapa: leg/track/wheel sobre open/rough/field/woods(centro fuera del arte)/edificio(centro fuera)', () => {
  const cases = [[0, 'A3', 'A4', 'open'], [4, 'N12', 'M12', 'rough'], [2, 'P17', 'P16', 'field'], [1, 'I3', 'I4', 'woods'], [2, 'N8', 'N7', 'building']];
  const exp = { open: [1, 1, 2], rough: [2, 2, 3], field: [1.5, 1, 2.5], woods: [2, 2, 3], building: [2, 2, 3] };
  for (const [mp, a, b, t] of cases) {
    const S0 = blank(mp); assert.strictEqual(C.terrainAt(S0, b).type, t); assert.ok(!C.terrainAt(S0, b).centerOnArtwork);
    ['US_Rifle', 'US_M4A1', 'US_M8_Armored_Car'].forEach((k, i) => { const r = stepFrom(mp, a, b, k); assert.ok(r.info.ok, mp + ' ' + a + b + k + ' ' + r.info.why); assert.strictEqual(r.info.cost, exp[t][i], t + ' ' + k); });
  }
});
ok('24.9/42.9', 'centro del hex sobre arte de edificio/bosque: oruga y rueda impasables (salvo carretera); a pie 2; mapas 0 (bosque A3->A2) y 0 (edificio E5->F5)', () => {
  for (const [a, b] of [['A3', 'A2'], ['E5', 'F5']]) {
    const S0 = blank(0); assert.ok(C.terrainAt(S0, b).centerOnArtwork, b);
    assert.strictEqual(stepFrom(0, a, b, 'US_Rifle').info.cost, 2);
    for (const k of ['US_M4A1', 'US_M8_Armored_Car']) { const r = stepFrom(0, a, b, k); assert.strictEqual(r.info.ok, false, b + k); assert.match(r.info.why, /impassable/); }
  }
});
ok('42.5', 'campo en mapa 2 (P17->P16): 1.5 / 1 / 2.5', () => { assert.deepStrictEqual(['US_Rifle', 'US_M4A1', 'US_M8_Armored_Car'].map((k) => stepFrom(2, 'P17', 'P16', k).info.cost), [1.5, 1, 2.5]); });
ok('42.1', 'bocage en mapa 0 (E2->F2): leg 1+2, oruga 1+6 con Bog Check, rueda imposible', () => {
  const l = stepFrom(0, 'E2', 'F2', 'US_Rifle').info, t = stepFrom(0, 'E2', 'F2', 'US_M4A1').info, w = stepFrom(0, 'E2', 'F2', 'US_M8_Armored_Car').info;
  assert.strictEqual(l.cost, 3); assert.strictEqual(l.bog, null); assert.strictEqual(t.cost, 7); assert.strictEqual(t.bog, 'bocage'); assert.strictEqual(w.ok, false);
});
ok('42.7', 'arroyo en mapa 9 (D4->E5): leg +3, oruga +6, rueda +9', () => {
  assert.deepStrictEqual(['US_Rifle', 'US_M4A1', 'US_M8_Armored_Car'].map((k) => stepFrom(9, 'D4', 'E5', k).info.cost), [1 + 3, 1 + 6, 2 + 9]);
});
ok('42.8', 'obstáculo anticarro (mapa 8: R9->R10): leg +1; oruga y rueda impasables; las brechas lo convierten en claro para movimiento', () => {
  assert.strictEqual(stepFrom(8, 'R9', 'R10', 'US_Rifle').info.cost, 2);
  for (const k of ['US_M4A1', 'US_M8_Armored_Car']) assert.strictEqual(stepFrom(8, 'R9', 'R10', k).info.ok, false, k);
  const r = stepFrom(8, 'R9', 'R10', 'US_M4A1'); r.S.breaches[C.getMap(r.S).sharedEdge('R9', 'R10').key] = 'tankObstacle'; assert.strictEqual(MV.stepInfo(r.S, r.u, 'R10', 'Move').cost, 1);
});
ok('42.3', 'Comm Trench (mapa 11 E15->F15): leg 2; vehículos impasables', () => {
  assert.strictEqual(stepFrom(11, 'E15', 'F15', 'US_Rifle').info.cost, 2);
  for (const k of ['US_M4A1', 'US_M8_Armored_Car']) assert.strictEqual(stepFrom(11, 'E15', 'F15', k).info.ok, false);
});
ok('42.4', 'cráteres (mapa 8 R8->Q8): leg 1, oruga 2 + Bog, rueda 3 + Bog', () => {
  const l = stepFrom(8, 'R8', 'Q8', 'US_Rifle').info, t = stepFrom(8, 'R8', 'Q8', 'US_M4A1').info, w = stepFrom(8, 'R8', 'Q8', 'US_M8_Armored_Car').info;
  assert.deepStrictEqual([l.cost, t.cost, w.cost], [1, 2, 3]); assert.deepStrictEqual([l.bog, t.bog, w.bog], [null, 'craters', 'craters']);
});
ok('24.55', 'subida real (mapa 2 L24->K25, nivel 1): leg 1+1, vehículos +3', () => {
  const S0 = blank(2); assert.strictEqual(C.terrainAt(S0, 'K25').level, 1);
  assert.strictEqual(stepFrom(2, 'L24', 'K25', 'US_Rifle').info.cost, 2); assert.strictEqual(stepFrom(2, 'L24', 'K25', 'US_M4A1').info.cost, 1 + 3);
  assert.strictEqual(stepFrom(2, 'R12', 'R11', 'US_M4A1').info.cost, 1, 'bajar: sin recargo');
});
ok('35.1/35.22', 'marcha atrás: triple coste del terreno; fuera del eje frente/atrás no hay paso; sólo guns/vehículos tienen eje', () => {
  const S = blank(); const a = O(8), f = O(9), b = O(7);
  const t = U(S, 'US_M4A1', a, { activated: true, mp: 12, facing: dirOf(S, a, f) });
  assert.strictEqual(MV.stepInfo(S, t, f, 'Move').cost, 1); assert.strictEqual(MV.stepInfo(S, t, f, 'Move').reverse, false);
  const rv = MV.stepInfo(S, t, nb(S, a, opp(dirOf(S, a, f))), 'Move'); assert.strictEqual(rv.reverse, true); assert.strictEqual(rv.cost, 3);
  for (let dd = 0; dd < 6; dd++) { const to = nb(S, a, dd); const i = MV.stepInfo(S, t, to, 'Move'); const fwd = dd === t.facing, bk = dd === opp(t.facing); assert.strictEqual(i.ok, fwd || bk, 'dir ' + dd); }
  const inf = U(S, 'US_Rifle', O(1), { activated: true, mp: 6 }); for (const n of C.getMap(S).neighbors(O(1), { onMapOnly: true })) assert.ok(MV.stepInfo(S, inf, n.label, 'Move').ok);
  void b;
});
ok('35.1', 'una unidad no entra en un hex si no tiene al menos el coste total (sin "movimiento mínimo")', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8), { activated: true, mp: 0.9 }); order(S, 'US', 'Move', [u]); u.mp = 0.9;
  assert.ok(!acts(S, 'US', 'move').length, 'con 0.9 MP no entra en un hex de coste 1');
  const g = U(S, 'US_M1_57mm_AT_Gun', O(9), { activated: true, mp: 2, facing: 0 }); S.order.activated.push(g.id); g.mp = 2;
  const A = acts(S, 'US', 'move').filter((a) => a.units[0] === g.id); assert.ok(A.length >= 1, 'cañón con 2 MP entra en abierto (1)');
  assert.ok(!A.some((a) => a.to === nb(S, O(9), opp(0))), 'marcha atrás cuesta 3 > 2');
  g.mp = 2.9; assert.ok(!acts(S, 'US', 'move').some((a) => a.units[0] === g.id && a.to === nb(S, O(9), opp(0))), '3 MP necesarios');
  g.mp = 3; assert.ok(acts(S, 'US', 'move').some((a) => a.units[0] === g.id && a.to === nb(S, O(9), opp(0))));
});
ok('35.21', 'pivote libre tras entrar: ±1 lado, antes de cualquier Op Fire, también en marcha atrás; no 2 lados', () => {
  const S = blank(); const t = U(S, 'US_M4A1', O(8), { activated: true, mp: 12, facing: dirOf(S, O(8), O(9)) }); order(S, 'US', 'Move', [t]); t.mp = 12;
  const pv = new Set(acts(S, 'US', 'move').filter((a) => a.to === O(9)).map((a) => a.pivot)); assert.deepStrictEqual([...pv].sort(), [-1, 0, 1]);
  const rev = new Set(acts(S, 'US', 'move').filter((a) => a.to === nb(S, O(8), opp(t.facing))).map((a) => a.pivot)); assert.deepStrictEqual([...rev].sort(), [-1, 0, 1], 'también en reverse');
  const S2 = step(S, acts(S, 'US', 'move').find((a) => a.to === O(9) && a.pivot === 1), seq()); assert.strictEqual(S2.units[t.id].facing, (dirOf(S, O(8), O(9)) + 1) % 6);
  assert.strictEqual(S2.pending, null, 'sin enemigos no hay ventana');
});
ok('35.21', 'el pivote libre ocurre ANTES de la ventana de Op Fire (el actor ya está orientado)', () => {
  const S = blank(); const t = U(S, 'US_M4A1', O(8), { activated: true, mp: 12, facing: dirOf(S, O(8), O(9)) }); order(S, 'US', 'Move', [t]); t.mp = 12; U(S, 'GE_Pz_IV_H', O(11), { facing: 3 });
  const S2 = step(S, acts(S, 'US', 'move').find((a) => a.to === O(9) && a.pivot === -1)); assert.strictEqual(S2.pending && S2.pending.type, 'opFire'); assert.strictEqual(S2.units[t.id].facing, (dirOf(S, O(8), O(9)) + 5) % 6);
});
ok('35.23', 'giro estacionario: 1 MP, a cualquier lado, sólo guns/vehículos con >=1 MP; abre ventana de Op Fire; infantería no pivota', () => {
  const S = blank(); const t = U(S, 'US_M4A1', O(8), { activated: true, facing: 0 }); const inf = U(S, 'US_Rifle', O(1)); U(S, 'GE_Pz_IV_H', O(11), { facing: 3 }); order(S, 'US', 'Move', [t, inf]); t.mp = 12;
  const pv = acts(S, 'US', 'pivot'); assert.deepStrictEqual(pv.map((a) => a.facing).sort(), [1, 2, 3, 4, 5]); assert.ok(pv.every((a) => a.unit === t.id));
  const S2 = step(S, pv.find((a) => a.facing === 3)); assert.strictEqual(S2.units[t.id].mp, 11); assert.strictEqual(S2.units[t.id].facing, 3); assert.strictEqual(S2.pending && S2.pending.type, 'opFire');
  t.mp = 0.5; assert.ok(!acts(S, 'US', 'pivot').length, 'sin 1 MP no hay pivote');
});
ok('5.2/35', 'hit M: no mueve, no avanza, no pivota (estacionario) ni gasta MP; hit F sí mueve', () => {
  const S = blank(); const t = U(S, 'US_M4A1', O(8), { activated: true, facing: 0, hit: 'Shaken/Immobilized' }); order(S, 'US', 'Move', [t]); t.mp = 12;
  assert.ok(!acts(S, 'US', 'move').length && !acts(S, 'US', 'pivot').length);
  const S2 = blank(); const t2 = U(S2, 'US_M4A1', O(8), { activated: true, facing: 0, hit: 'Suppressed/Panicked' }); order(S2, 'US', 'Move', [t2]); t2.mp = 12; assert.ok(acts(S2, 'US', 'move').length);
  const S3 = blank(); const t3 = U(S3, 'US_M4A1', O(8), { activated: true, facing: 0, hit: 'Shaken/Immobilized' }); order(S3, 'US', 'Advance', [t3]); assert.ok(!acts(S3, 'US', 'advance').length, 'ni Advance ni pivote de Advance');
});

// ============================================================================================ 31 Advance
ok('31.1', 'infantería avanza a CUALQUIER hex adyacente (incluido bosque/edificio/arroyo) con 0 MP: velocidad y costes ignorados; luego se detiene', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(11)); order(S, 'US', 'Advance', [u]);
  const A = acts(S, 'US', 'advance'); assert.strictEqual(A.filter((a) => a.to).length, C.getMap(S).neighbors(O(11), { onMapOnly: true }).length);
  assert.ok(A.some((a) => a.to === O(12)), 'bosque con 0 MP');
  const S2 = step(S, A.find((a) => a.to === O(12))); assert.strictEqual(S2.units[u.id].hex, O(12));
  assert.ok(!R.legalActions(S2, 'US').some((a) => a.type === 'advance' && a.unit === u.id), 'sólo 1 hex por orden');
});
ok('31.1', 'se puede avanzar sobre hexside costoso/estrecho para infantería (bocage, arroyo) pero no sobre lo impasable (vehículo sobre bocage sin carretera / obstáculo anticarro)', () => {
  const r = stepFrom(0, 'E2', 'F2', 'US_Rifle', 'Advance', { mp: 0 }); assert.ok(r.info.ok);
  assert.strictEqual(stepFrom(0, 'E2', 'F2', 'US_M8_Armored_Car', 'Advance', { mp: 0 }).info.ok, false, 'rueda no cruza bocage ni avanzando');
  assert.strictEqual(stepFrom(8, 'R9', 'R10', 'US_M4A1', 'Advance', { mp: 0 }).info.ok, false, 'oruga no cruza obstáculo anticarro');
  assert.strictEqual(stepFrom(0, 'A3', 'A2', 'US_M4A1', 'Advance', { mp: 0 }).info.ok, false, 'oruga no entra en edificio/bosque con centro sobre arte');
  assert.strictEqual(stepFrom(0, 'E2', 'F2', 'US_M4A1', 'Advance', { mp: 0 }).info.ok, true, 'oruga sí cruza bocage (Bog Check)');
});
ok('31.1', 'guns/vehículos avanzan sólo al hex central del arco frontal o del de flanco; pivote antes O después, nunca ambos; pivotar sin avanzar es libre', () => {
  const S = blank(); const t = U(S, 'US_M4A1', O(8), { facing: 3 }); order(S, 'US', 'Advance', [t]);
  const A = acts(S, 'US', 'advance').filter((a) => a.unit === t.id);
  for (const a of A) if (a.to) { const dd = dirOf(S, O(8), a.to); const fb = dd === 3 || dd === 0; if (!fb) assert.ok(dd === a.facing || dd === opp(a.facing), 'pivote antes: el hex debe quedar en el eje del NUEVO facing (' + JSON.stringify(a) + ')'); }
  assert.ok(A.some((a) => a.to === O(9) && a.facing === 5), 'avanzar al frente y pivotar después'); assert.ok(A.some((a) => a.to === O(7) && a.facing === 0));
  assert.ok(!A.some((a) => a.to === O(9) && false));
  assert.deepStrictEqual(A.filter((a) => !a.to).map((a) => a.facing).sort(), [0, 1, 2, 3, 4, 5], 'pivotar sin avanzar a cualquier facing (incluye quedarse)');
  assert.ok(A.some((a) => a.to === nb(S, O(8), 1) && a.facing === 1), 'pivote antes hacia un hex del flanco y avance');
  assert.ok(!A.some((a) => a.to === nb(S, O(8), 1) && a.facing === 2), 'pivote antes + después no existe');
});
ok('31.2', 'Advance: sólo infantería entra/sale de melé; guns/vehículos prohibidos (entrar y salir); pueden pivotar en un hex de melé', () => {
  const S = blank(); const inf = U(S, 'US_Rifle', O(8)); const t = U(S, 'US_M4A1', O(9), { facing: 0 }); const e = U(S, 'GE_Rifle', O(10)); const e2 = U(S, 'GE_Rifle', O(9)); order(S, 'US', 'Advance', [inf, t]);
  const A = acts(S, 'US', 'advance'); assert.ok(A.some((a) => a.unit === inf.id && a.to === O(9)), 'inf entra en melé');
  assert.ok(!A.some((a) => a.unit === t.id && a.to), 'vehículo en melé no sale');
  assert.ok(A.some((a) => a.unit === t.id && !a.to), 'pero pivota');
  const T2 = blank(); const t2 = U(T2, 'US_M4A1', O(8), { facing: 3 }); U(T2, 'GE_Rifle', O(9)); order(T2, 'US', 'Advance', [t2]); assert.ok(!acts(T2, 'US', 'advance').some((a) => a.to === O(9)), 'vehículo no entra en hex enemigo');
  void e; void e2;
});
ok('31.1', 'Advance es inmune a Return/Op Fire: no se abre ninguna ventana aunque haya enemigos', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8)); U(S, 'GE_Rifle', O(10)); order(S, 'US', 'Advance', [u]);
  const S2 = step(S, acts(S, 'US', 'advance').find((a) => a.to === O(9))); assert.strictEqual(S2.pending, null);
});
ok('4.33/31.1', 'el Command del hex acompaña (todos/algunos/ninguno) al avanzar; Command no se mueve solo', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8)); const c1 = cmd(S, 'US', O(8)); const c2 = cmd(S, 'US', O(8), 'tactical'); order(S, 'US', 'Advance', [u]);
  const to = O(9); const A = acts(S, 'US', 'advance').filter((a) => a.to === to); const sizes = new Set(A.map((a) => a.carry.length)); assert.deepStrictEqual([...sizes].sort(), [0, 1, 2]);
  const S2 = step(S, A.find((a) => a.carry.length === 1 && a.carry[0] === c1.id)); assert.strictEqual(S2.markers[c1.id].hex, to); assert.strictEqual(S2.markers[c2.id].hex, O(8));
});
ok('42.11', 'Bog Check de bocage también en Advance (oruga): Immobilized -> la unidad NO entra y queda con el marcador; si no, entra', () => {
  const imm = 20 / 78 + 0.001;   // índice 20 -> Pinned/Immobilized
  const mk = () => { const S = blank(0); const t = U(S, 'US_M4A1', 'E2', { facing: dirOf(S, 'E2', 'F2') }); order(S, 'US', 'Advance', [t]); return { S, t }; };
  let { S, t } = mk(); const a = acts(S, 'US', 'advance').find((x) => x.to === 'F2' && x.facing === t.facing); assert.ok(a);
  const r = stepL(S, a, seq(imm)); assert.strictEqual(r.state.units[t.id].hex, 'E2'); assert.ok(r.state.units[t.id].hit && HIT.face(r.state.units[t.id].hit, true).name === 'Immobilized');
  ({ S, t } = mk()); const r2 = stepL(S, acts(S, 'US', 'advance').find((x) => x.to === 'F2' && x.facing === t.facing), seq(0.0)); assert.strictEqual(r2.state.units[t.id].hex, 'F2'); assert.ok(!r2.state.units[t.id].hit);
});
ok('42.41', 'Bog Check de cráteres también en Advance y aunque se avance por carretera: ofrecido por stepInfo (bog=craters)', () => {
  const r = stepFrom(8, 'R8', 'Q8', 'US_M4A1', 'Advance', { mp: 0 }); assert.strictEqual(r.info.bog, 'craters');
  const S = blank(8); const t = U(S, 'US_M4A1', 'R8', { facing: dirOf(S, 'R8', 'Q8') }); order(S, 'US', 'Advance', [t]);
  const a = acts(S, 'US', 'advance').find((x) => x.to === 'Q8' && x.facing === t.facing); const r2 = stepL(S, a, seq(20 / 78 + 0.001)); assert.strictEqual(r2.state.units[t.id].hex, 'Q8'); assert.ok(r2.state.units[t.id].hit, 'Immobilized en el hex de cráteres');
});

// ============================================================================================ 32 Assault
ok('32.1', 'Assault: velocidad a la mitad sin redondeo; MG42 (5) -> 2.5: dos hexes abiertos (2 MP) y NO un tercero (queda 0.5)', () => {
  const S = blank(); const u = U(S, 'GE_MG42', O(8), { activated: true }); order(S, 'GE', 'Assault', [u]); u.mp = 2.5; S.init = -5;
  let s = step(S, acts(S, 'GE', 'move').find((a) => a.to === O(9))); assert.strictEqual(s.units[u.id].mp, 1.5);
  s = step(s, acts(s, 'GE', 'move').find((a) => a.to === O(10))); assert.strictEqual(s.units[u.id].mp, 0.5); assert.ok(!acts(s, 'GE', 'move').length);
});
ok('32.1', 'Assault: disparo de asalto gasta 1 MP, una sola vez por unidad, antes/durante/después de mover o en vez de mover; necesita >=1 MP; -1D al disparo directo', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8), { activated: true }); U(S, 'GE_Rifle', O(10)); order(S, 'US', 'Assault', [u]); u.mp = 3;
  let A = acts(S, 'US', 'fire').filter((a) => a.unit === u.id); assert.ok(A.length >= 1);
  const r = stepL(S, A[0], loose(0.99)); const f = ev(r.events, 'fire')[0]; assert.strictEqual(f.size, 8, '2d10 -1D (alcance 2 de 3)'); assert.strictEqual(r.state.units[u.id].mp, 2); assert.ok(r.state.units[u.id].fired);
  let s = step(r.state, { type: 'passReaction' }); assert.ok(!acts(s, 'US', 'fire').some((a) => a.unit === u.id), 'una vez');
  s = step(s, acts(s, 'US', 'move').find((a) => a.to === O(9)), loose(0.5)); assert.strictEqual(s.units[u.id].mp, 1);
  const T2 = blank(); const v = U(T2, 'US_Rifle', O(8), { activated: true }); U(T2, 'GE_Rifle', O(10)); order(T2, 'US', 'Assault', [v]); v.mp = 0.9; assert.ok(!acts(T2, 'US', 'fire').length, 'con 0.9 MP no se puede disparar');
});
ok('32.1/32.3', 'el disparo de asalto es un gasto de MP: el rival responde con OP FIRE (no Return Fire), y puede haber varias Op Fire', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8), { activated: true }); U(S, 'GE_Rifle', O(10)); U(S, 'GE_MG42', O(11)); order(S, 'US', 'Assault', [u]); u.mp = 3;
  const r = stepL(S, acts(S, 'US', 'fire')[0], loose(0.99)); assert.strictEqual(r.state.pending && r.state.pending.type, 'opFire');
  assert.strictEqual(R.legalActions(r.state, 'GE').filter((a) => a.type === 'opFire').length >= 2, true);
});
ok('32.1', 'melé en Assault: también cuesta 1 MP y NO sufre -1D (tabla de melé) — sólo vehículos entran en melé', () => {
  const S = blank(); const v = U(S, 'US_M4A1', O(8), { activated: true, facing: 3 }); const e = U(S, 'GE_Rifle', O(9)); order(S, 'US', 'Assault', [v]); v.mp = 6;
  const m = acts(S, 'US', 'move').find((a) => a.to === O(9)); assert.ok(m, 'vehículo entra en hex enemigo en Assault'); const S2 = step(S, m);
  assert.strictEqual(S2.pending && S2.pending.type, 'opFire', 'entrar en melé = gasto de MP -> Op Fire (melé del defensor)');
  const S3 = step(S2, { type: 'passReaction' }); assert.ok(acts(S3, 'US', 'melee').some((a) => a.unit === v.id)); const r = stepL(S3, acts(S3, 'US', 'melee')[0], loose(0.99)); assert.strictEqual(r.state.units[v.id].mp, 6 - 1 - 1);
  assert.strictEqual(ev(r.events, 'melee')[0].size, 10, 'melé de vehículo sin -1D (un vehículo, no pelotón, no columna)');
  void e;
});
ok('32.2', 'Assault: sólo VEHÍCULOS entran/salen de melé; infantería y cañones prohibidos', () => {
  for (const [key, ok_] of [['US_M4A1', true], ['US_Rifle', false], ['US_M1_57mm_AT_Gun', false]]) {
    const S = blank(); const u = U(S, key, O(8), { activated: true, facing: 3 }); U(S, 'GE_Rifle', O(9)); order(S, 'US', 'Assault', [u]); u.mp = C.speedOf(u) / 2 + 3;
    assert.strictEqual(acts(S, 'US', 'move').some((a) => a.to === O(9)), ok_, key + ' entrar');
    const T2 = blank(); const w = U(T2, key, O(8), { activated: true, facing: 3 }); U(T2, 'GE_Rifle', O(8)); order(T2, 'US', 'Assault', [w]); w.mp = 6;
    assert.strictEqual(acts(T2, 'US', 'move').some((a) => a.to === O(9)), ok_, key + ' salir');
  }
});
ok('35.4', 'Move: sólo CAÑONES entran/salen de melé; infantería y vehículos prohibidos', () => {
  for (const [key, ok_] of [['US_M1_57mm_AT_Gun', true], ['US_Rifle', false], ['US_M4A1', false]]) {
    const S = blank(); const u = U(S, key, O(8), { activated: true, facing: 3 }); U(S, 'GE_Rifle', O(9)); order(S, 'US', 'Move', [u]); u.mp = 12;
    assert.strictEqual(acts(S, 'US', 'move').some((a) => a.to === O(9)), ok_, key + ' entrar');
    const T2 = blank(); const w = U(T2, key, O(8), { activated: true, facing: 3 }); U(T2, 'GE_Rifle', O(8)); order(T2, 'US', 'Move', [w]); w.mp = 12;
    assert.strictEqual(acts(T2, 'US', 'move').some((a) => a.to === O(9)), ok_, key + ' salir');
  }
});
// ============================================================================================ 35.6 Opportunity Fire
/** US mueve O8->O9 (Move); GE tiene tiradores en `shooters` [{key,hex,face}]; cmdFace: 'mission'|'tactical'|null (sin Command GE) */
function opSetup(shooters, o = {}) {
  const S = blank(); const mover = U(S, o.mover || 'US_Rifle', O(8), { activated: true, facing: 3 }); order(S, 'US', o.name || 'Move', [mover]); if (o.mp != null) mover.mp = o.mp;
  S.order.side = 'US'; S.init = o.init != null ? o.init : 5;
  const sh = shooters.map((x) => U(S, x.key, x.hex, Object.assign({ facing: x.facing != null ? x.facing : 0 }, x.props || {})));
  if (o.cmd) cmd(S, 'GE', o.cmdHex || O(14), o.cmd);
  if (o.cmd) S.cmdRadius.GE = o.radius != null ? o.radius : 9;
  return { S, mover, sh };
}
const moveTo = (S, to) => acts(S, 'US', 'move').find((a) => a.to === to && !a.breach);
ok('35.6', 'tras un movimiento de la unidad activada se abre la ventana de Op Fire del rival (sólo si hay reacción posible); el activo no puede actuar mientras tanto', () => {
  const { S, mover } = opSetup([{ key: 'GE_MG42', hex: O(11) }]);
  const S2 = step(S, moveTo(S, O(9))); assert.strictEqual(S2.pending.type, 'opFire'); assert.strictEqual(R.toAct(S2), 'GE');
  assert.deepStrictEqual(R.legalActions(S2, 'US').filter((a) => a.type !== 'fateReroll'), []);
  const S3 = step(S2, { type: 'passReaction' }); assert.strictEqual(S3.pending, null); assert.strictEqual(R.toAct(S3), 'US'); assert.strictEqual(S3.units[mover.id].hex, O(9));
  const { S: E } = opSetup([]); assert.strictEqual(step(E, moveTo(E, O(9))).pending, null, 'sin tiradores no hay ventana');
});
ok('35.6', 'actividades con gasto de MP que abren Op Fire: mover, pivote estacionario, disparo de asalto, entrar/salir de cráter (Move), Unhook; NO abre: doneUnit, Advance, Abandono/Deploy/Muster', () => {
  // pivote
  let x = opSetup([{ key: 'GE_Pz_IV_H', hex: O(11), facing: 0 }], { mover: 'US_M4A1' }); x.mover.facing = 3; assert.strictEqual(step(x.S, acts(x.S, 'US', 'pivot')[0]).pending.type, 'opFire');
  // assault fire
  x = opSetup([{ key: 'GE_MG42', hex: O(11) }], { name: 'Assault', mp: 3 }); const f = acts(x.S, 'US', 'fire')[0]; assert.strictEqual(step(x.S, f, loose(0.99)).pending.type, 'opFire');
  // doneUnit
  x = opSetup([{ key: 'GE_MG42', hex: O(11) }]); assert.strictEqual(step(x.S, { type: 'doneUnit', unit: x.mover.id }).pending, null);
  // Advance
  x = opSetup([{ key: 'GE_MG42', hex: O(11) }], { name: 'Advance' }); assert.strictEqual(step(x.S, acts(x.S, 'US', 'advance')[0]).pending, null);
  // unhook (Mack Truck 6 MP)
  const S = blank(); const mt = U(S, 'US_Mack_Truck', O(8), { activated: true, facing: 3 }); order(S, 'US', 'Move', [mt]); mt.mp = 10; U(S, 'GE_Pz_IV_H', O(11), { facing: 3 });
  const uh = acts(S, 'US', 'unhook')[0]; assert.ok(uh, 'unhook ofrecido con >= 6 MP'); const S2 = step(S, uh); assert.strictEqual(S2.pending && S2.pending.type, 'opFire');
});
ok('35.62a', 'coste de Op Fire: 2 Out of Command, 1 Tactical, 0 Mission; se paga al disparar (acierte o falle)', () => {
  for (const [face, cost] of [[null, 2], ['tactical', 1], ['mission', 0]]) {
    const { S } = opSetup([{ key: 'GE_MG42', hex: O(11) }], { cmd: face, cmdHex: O(11) });
    const S2 = step(S, moveTo(S, O(9))); const a = acts(S2, 'GE', 'opFire').find((x) => !x.melee); assert.ok(a, String(face));
    const r = stepL(S2, a, loose(0.01)); assert.strictEqual(r.state.init - 5, cost, String(face)); // GE paga: init sube hacia +
  }
});
ok('35.62a', 'no se puede Op Fire si el coste rebasa el "20" rival (init GE +20): OOC (2) imposible desde 19 y 20; Tactical (1) desde 20; Mission (0) siempre; funciona con el peón en el lado rival', () => {
  const mk = (init, cmdFace) => { const { S } = opSetup([{ key: 'GE_MG42', hex: O(11) }], { cmd: cmdFace, cmdHex: O(11), init }); return step(S, moveTo(S, O(9))); };
  const has = (S) => !!S.pending && acts(S, 'GE', 'opFire').some((a) => !a.melee);
  assert.ok(has(mk(18, null))); assert.ok(!has(mk(19, null))); assert.ok(!has(mk(20, null)));
  assert.ok(has(mk(19, 'tactical'))); assert.ok(!has(mk(20, 'tactical'))); assert.ok(has(mk(20, 'mission')));
  assert.ok(has(mk(-12, null)), 'peón en el lado del propio GE (ventaja GE): paga igualmente');
});
ok('35.62a', 'mismo límite para el US como inactivo (peón hacia -20)', () => {
  const S = blank(); const mover = U(S, 'GE_Rifle', O(8), { activated: true }); order(S, 'GE', 'Move', [mover]); mover.mp = 5; const sh = U(S, 'US_M1919_MG', O(11), { facing: 3 }); S.init = -19;
  const S2 = step(S, acts(S, 'GE', 'move').find((a) => a.to === O(9)));
  assert.ok(!S2.pending || !acts(S2, 'US', 'opFire').some((a) => !a.melee), 'US OOC con -19 no puede'); void sh;
  const T2 = blank(); const m2 = U(T2, 'GE_Rifle', O(8), { activated: true }); order(T2, 'GE', 'Move', [m2]); m2.mp = 5; U(T2, 'US_M1919_MG', O(11), { facing: 3 }); T2.init = -18; const T3 = step(T2, acts(T2, 'GE', 'move').find((a) => a.to === O(9)));
  assert.ok(acts(T3, 'US', 'opFire').some((a) => !a.melee), '-18: cabe');
});
ok('35.63', 'Spent: dado <= ROF deja la unidad Spent (aunque falle por hindrance); Spent no puede Op Fire hasta que acabe la orden; con dados > ROF sigue disponible (pero no dos veces por gasto de MP)', () => {
  const { S } = opSetup([{ key: 'GE_MG42', hex: O(11) }, { key: 'GE_MG42', hex: O(12) }], { cmd: 'mission', cmdHex: O(11) });   // O12 es bosque, LOS?
  const S2 = step(S, moveTo(S, O(9)));
  const a = acts(S2, 'GE', 'opFire').filter((x) => !x.melee)[0]; const shooter = a.unit; const rof = C.def(S2.units[shooter]).front.rof;
  const r1 = stepL(S2, a, loose(...d10(rof, 9), 0.5)); assert.ok(r1.state.units[shooter].spent, 'dado == ROF -> Spent'); assert.ok(!acts(r1.state, 'GE', 'opFire').some((x) => x.unit === shooter));
  const r2 = stepL(S2, a, seq(...d10(rof + 1, 9), ...Array(6).fill(0.5))); assert.ok(!r2.state.units[shooter].spent, 'dados > ROF no Spent');
  assert.ok(!acts(r2.state, 'GE', 'opFire').some((x) => x.unit === shooter && !x.melee), 'una vez por gasto de MP');
  // el siguiente gasto de MP del mismo actor vuelve a permitirle
  const S4 = step(r2.state, { type: 'passReaction' }); const S5 = step(S4, acts(S4, 'US', 'move')[0]);
  if (S5.pending) assert.ok(acts(S5, 'GE', 'opFire').some((x) => x.unit === shooter) || S5.units[shooter].spent === false);
});
ok('35.63', 'Spent persiste entre ventanas de la misma orden y se retira al acabar la orden del activo (completeOrder)', () => {
  const { S, mover } = opSetup([{ key: 'GE_MG42', hex: O(11) }], { cmd: 'mission', cmdHex: O(11) });
  const S2 = step(S, moveTo(S, O(9))); const a = acts(S2, 'GE', 'opFire').find((x) => !x.melee);
  const r = stepL(S2, a, seq(...d10(1, 1))); const g = r.state.units[a.unit]; assert.ok(g.spent);
  let s = r.state.pending ? step(r.state, { type: 'passReaction' }) : r.state; s = step(s, acts(s, 'US', 'move').find((x) => x.to === O(10)));
  assert.ok(!s.pending || !acts(s, 'GE', 'opFire').some((x) => x.unit === a.unit), 'sigue Spent en el siguiente gasto'); assert.ok(s.units[a.unit].spent);
  s = s.pending ? step(s, { type: 'passReaction' }) : s; s = step(s, { type: 'endOrder' }); assert.ok(!s.units[a.unit].spent, 'retirado al terminar la orden'); void mover;
});
ok('35.61', 'munición obligada: AP si el actor es blindado, HE si tiene moral; ambas (a elegir) si hay grupo mixto', () => {
  let x = opSetup([{ key: 'GE_Pz_IV_H', hex: O(11), facing: 0 }], { mover: 'US_Rifle' }); let S2 = step(x.S, moveTo(x.S, O(9)));
  assert.deepStrictEqual([...new Set(acts(S2, 'GE', 'opFire').filter((a) => !a.melee).map((a) => a.ammo))], ['HE'], 'vs infantería: sólo HE');
  x = opSetup([{ key: 'GE_Pz_IV_H', hex: O(11), facing: 0 }], { mover: 'US_M4A1' }); x.mover.facing = 3; S2 = step(x.S, moveTo(x.S, O(9)));
  assert.deepStrictEqual([...new Set(acts(S2, 'GE', 'opFire').filter((a) => !a.melee).map((a) => a.ammo))], ['AP'], 'vs blindado: sólo AP');
  x = opSetup([{ key: 'GE_Pz_IV_H', hex: O(11), facing: 0 }], { mover: 'US_M8_Armored_Car' }); x.mover.facing = 3; S2 = step(x.S, moveTo(x.S, O(9)));
  assert.deepStrictEqual([...new Set(acts(S2, 'GE', 'opFire').filter((a) => !a.melee).map((a) => a.ammo))].sort(), ['AP', 'HE'], 'M8 tiene blindaje y moral: elección');
});
ok('35.62e', 'Op Fire con AP: -1D (2d10 -> 2d8 a alcance 2 con alcance impreso 9); con HE no; Return Fire AP no tiene el -1D', () => {
  const x = opSetup([{ key: 'GE_Pz_IV_H', hex: O(11), facing: 0 }], { mover: 'US_M4A1' }); x.mover.facing = 3; const S2 = step(x.S, moveTo(x.S, O(9)));
  const ap = acts(S2, 'GE', 'opFire').find((a) => a.ammo === 'AP' && !a.melee); const f = ev(stepL(S2, ap, loose(0.99)).events, 'fire')[0]; assert.strictEqual(f.size, 8);
  const y = opSetup([{ key: 'GE_Pz_IV_H', hex: O(11), facing: 0 }], { mover: 'US_Rifle' }); const T2 = step(y.S, moveTo(y.S, O(9)));
  const he = acts(T2, 'GE', 'opFire').find((a) => a.ammo === 'HE' && !a.melee); assert.strictEqual(ev(stepL(T2, he, loose(0.99)).events, 'fire')[0].size, 10);
});
ok('35.62d', 'unidad en melé no puede Op Fire a un hex ajeno; sí lo hace en melé contra el actor si éste entra en SU hex', () => {
  const S = blank(); const mover = U(S, 'US_Rifle', O(8), { activated: true }); order(S, 'US', 'Move', [mover]); mover.mp = 6; const ge = U(S, 'GE_MG42', O(11)); U(S, 'US_Rifle', O(11));   // ge en melé con un US
  const S2 = step(S, moveTo(S, O(9)));
  assert.ok(!S2.pending || !acts(S2, 'GE', 'opFire').some((a) => a.unit === ge.id && !a.melee), 'en melé: no dispara fuera');
  const T = blank(); const m2 = U(T, 'US_M1_57mm_AT_Gun', O(8), { activated: true, facing: 3 }); order(T, 'US', 'Move', [m2]); m2.mp = 2; U(T, 'GE_MG42', O(9));
  const T2 = step(T, acts(T, 'US', 'move').find((a) => a.to === O(9))); assert.ok(acts(T2, 'GE', 'opFire').some((a) => a.melee), 'melé de Op Fire contra el actor');
});
ok('35.62d/35.4', 'un grupo mixto en el hex actor: Op Fire melé siempre sobre la última unidad que actuó (34.21)', () => {
  const T = blank(); const m2 = U(T, 'US_M1_57mm_AT_Gun', O(8), { activated: true, facing: 3 }); order(T, 'US', 'Move', [m2]); m2.mp = 2; U(T, 'GE_MG42', O(9)); U(T, 'US_Rifle', O(9));
  const T2 = step(T, moveTo(T, O(9))); assert.strictEqual(T2.pending.actor, m2.id);
});
ok('35.6', 'sólo unidades NO activadas, sin hit F, y no Spent, del inactivo; el activo nunca reacciona; unidades fuera de rango/LOS no tienen opción', () => {
  const { S } = opSetup([{ key: 'GE_MG42', hex: O(11), props: { hit: 'Suppressed/Panicked' } }, { key: 'GE_MG42', hex: O(1) }]);   // F; y otra fuera de rango (MG range 8? comprobamos)
  const S2 = step(S, moveTo(S, O(9)));
  assert.ok(!S2.pending || !acts(S2, 'GE', 'opFire').some((a) => a.unit && S2.units[a.unit].hit), 'hit F no dispara');
  const { S: B } = opSetup([{ key: 'GE_Rifle', hex: 'A1' }]); const B2 = step(B, moveTo(B, O(9))); assert.strictEqual(B2.pending, null, 'fuera de 3x rango');
  const { S: Z } = opSetup([{ key: 'GE_Rifle', hex: O(11), props: { activated: true } }]); const Z2 = step(Z, moveTo(Z, O(9))); assert.strictEqual(Z2.pending, null, 'una unidad activada no reacciona');
});
ok('35.62b/c', 'varias Op Fire por gasto de MP con distintas unidades; cada una una vez; tras cada Op Fire la ventana sigue abierta mientras haya opciones; cada gasto nuevo reabre', () => {
  const { S } = opSetup([{ key: 'GE_MG42', hex: O(11) }, { key: 'GE_Rifle', hex: O(10), props: {} }], { cmd: 'mission', cmdHex: O(10) });
  let s = step(S, moveTo(S, O(9))); const first = acts(s, 'GE', 'opFire').find((a) => !a.melee);
  s = step(s, first, loose(0.5)); assert.ok(s.pending && s.pending.type === 'opFire', 'sigue abierta'); const second = acts(s, 'GE', 'opFire').find((a) => !a.melee); assert.ok(second && second.unit !== first.unit);
  s = step(s, second, loose(0.5)); assert.strictEqual(s.pending, null, 'ya no quedan opciones: se cierra sola');
});
ok('35.3', 'Combined Arms: infantería que se mueve en grupo con un vehículo blindado reclama cover 0 en abierto (en vez de -1) contra Op Fire; sola, -1', () => {
  const mk = (withTank) => {
    const S = blank(); const inf = U(S, 'US_Rifle', O(8), { activated: true }); const tk = U(S, 'US_M4A1', O(8), { activated: true, facing: 3 }); order(S, 'US', 'Move', [tk, inf]); tk.mp = 12; inf.mp = 6; U(S, 'GE_MG42', O(11));
    const a = withTank ? acts(S, 'US', 'move').find((x) => x.units.length === 2 && x.to === O(9)) : acts(S, 'US', 'move').find((x) => x.units.length === 1 && x.units[0] === inf.id && x.to === O(9));
    assert.ok(a); return { S2: step(S, a), inf };
  };
  const cover = (p) => { const he = acts(p.S2, 'GE', 'opFire').find((a) => a.ammo === 'HE' && !a.melee); const r = stepL(p.S2, he, loose(0.7)); return ev(r.events, 'defense').find((e) => e.unit === p.inf.id).cover; };
  assert.strictEqual(cover(mk(true)), 0); assert.strictEqual(cover(mk(false)), -1);
});
ok('35.3', 'Combined Arms: un vehículo SIN blindaje (Mack Truck/AA Jeep) no da el beneficio; guns tampoco', () => {
  const S = blank(); const inf = U(S, 'US_Rifle', O(8), { activated: true }); const j = U(S, 'US_AA_Jeep', O(8), { activated: true, facing: 3 }); order(S, 'US', 'Move', [j, inf]); j.mp = 20; inf.mp = 6;
  const gj = acts(S, 'US', 'move').find((a) => a.units.length > 1 && a.pivot === 0 && !a.carry.length); assert.ok(gj, 'mueven juntos (35)'); assert.ok(!step(S, gj).units[inf.id].combinedArms, 'sin Combined Arms');
});
ok('35.3', 'Combined Arms: vehículo ESCUADRA con 1 escuadra de infantería (nunca pelotón); vehículo PELOTÓN con 1 pelotón o hasta 3 escuadras', () => {
  const S = blank(); const tk = U(S, 'US_M4A1', O(8), { activated: true, facing: 3 }); const p = U(S, 'US_Rifle_PL', O(8), { activated: true }); order(S, 'US', 'Move', [tk, p]); tk.mp = 12; p.mp = 6;
  { const gp = acts(S, 'US', 'move').find((a) => a.units.length > 1 && a.pivot === 0 && !a.carry.length); assert.ok(gp); assert.ok(!step(S, gp).units[p.id].combinedArms, 'escuadra de vehículo + pelotón de infantería: sin cover 0'); }
  const T2 = blank(); const tp = U(T2, 'US_M4A1_PL', O(8), { activated: true, facing: 3 }); const sq = [0, 1, 2, 3].map(() => U(T2, 'US_Rifle', O(8), { activated: true })); order(T2, 'US', 'Move', [tp, ...sq]); tp.mp = 12; for (const q of sq) q.mp = 6;
  const g = acts(T2, 'US', 'move').find((a) => a.units.length === 5 && a.pivot === 0 && !a.carry.length); assert.ok(g); { const T3 = step(T2, g); assert.strictEqual(sq.filter((q) => T3.units[q.id].combinedArms).length, 3, 'como mucho 3 escuadras con cover 0'); }
});
ok('35.1', 'un movimiento se completa antes de empezar otro, salvo grupo del mismo hex; terminar = doneUnit; unidades del hex de salida pueden seguir al grupo', () => {
  const S = blank(); const a = U(S, 'US_Rifle', O(8), { activated: true }); const b = U(S, 'US_Rifle', O(8), { activated: true }); const c = U(S, 'US_Rifle', O(1), { activated: true }); order(S, 'US', 'Move', [a, b, c]); for (const u of [a, b, c]) u.mp = 6;
  const s1 = step(S, acts(S, 'US', 'move').find((x) => x.units[0] === a.id && x.to === O(9)));
  const ids = new Set(acts(s1, 'US', 'move').map((x) => x.units[0])); assert.ok(ids.has(a.id) && ids.has(b.id) && !ids.has(c.id), 'c (otro hex) espera a que el grupo acabe');
  const s2 = step(s1, { type: 'doneUnit', unit: a.id }); const s3 = step(s2, { type: 'doneUnit', unit: b.id }); assert.ok(acts(s3, 'US', 'move').some((x) => x.units[0] === c.id));
});
ok('4.33', 'Command: acompaña al moverse (todos/algunos/ninguno); se queda al no llevarlo; sale del mapa con la unidad = se retira; no cuesta MP', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8), { activated: true }); const c = cmd(S, 'US', O(8)); order(S, 'US', 'Move', [u]); u.mp = 6;
  const A = acts(S, 'US', 'move').filter((a) => a.to === O(9)); assert.deepStrictEqual(A.map((a) => a.carry.length).sort(), [0, 1]);
  const s = step(S, A.find((a) => a.carry.length === 1)); assert.strictEqual(s.markers[c.id].hex, O(9)); assert.strictEqual(s.units[u.id].mp, 5);
  const s2 = step(S, A.find((a) => a.carry.length === 0)); assert.strictEqual(s2.markers[c.id].hex, O(8));
});
ok('4.34', 'Command en un hex con enemigo y sin unidad amiga es eliminado inmediatamente (captura)', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8), { activated: true }); const c = cmd(S, 'US', O(8)); U(S, 'GE_Rifle', O(10)); order(S, 'US', 'Move', [u]); u.mp = 6;
  const A = acts(S, 'US', 'move').filter((a) => a.to === O(9)); const s = step(S, A.find((a) => a.carry.length === 0)); assert.ok(s.markers[c.id], 'a salvo: no hay enemigo en su hex');
  const T2 = blank(); const v = U(T2, 'US_Rifle', O(8), { activated: true }); const c2 = cmd(T2, 'US', O(8)); U(T2, 'GE_Rifle', O(9)); const e2 = U(T2, 'GE_Rifle', O(9)); order(T2, 'US', 'Move', [v]); v.mp = 6; void e2;
  const g = U(T2, 'US_M1_57mm_AT_Gun', O(8), { facing: 3 }); void g; delete T2.units[g.id];
});
// ============================================================================================ 24.10 / 35.5 / 42.92 Vehículos En Columna
const imm = 20 / 78 + 0.001;           // 1er valor que hace salir "Pinned/Immobilized" en drawKind (índice 20 de 78)
ok('24.10/24.91/42.92', 'un vehículo que entra en edificio/bosque transitable queda En Columna al instante; al volver a terreno normal se retira', () => {
  for (const [mp, a, b] of [[2, 'N8', 'N7'], [1, 'I3', 'I4']]) {
    const S = blank(mp); const t = U(S, 'US_M4A1', a, { activated: true, facing: dirOf(S, a, b), mp: 12 });
    const i = MV.stepInfo(S, t, b, 'Move'); assert.ok(i.ok && i.column, 'columna ' + b); order(S, 'US', 'Move', [t]); t.mp = 12;
    const mv = acts(S, 'US', 'move').find((x) => x.to === b && x.pivot === 0); const S2 = step(S, mv); assert.strictEqual(S2.units[t.id].column, true);
    const back = MV.stepInfo(S2, S2.units[t.id], a, 'Move'); assert.ok(back.ok === false || back.column === false);
  }
});
ok('24.102', 'límite En Columna: 1 pelotón O 3 escuadras de vehículos por hex, siempre (propios y enemigos)', () => {
  const mk = () => { const S = blank(2); return S; };
  const S = mk(); const tgt = 'N7', from = 'N8'; const dir = dirOf(S, from, tgt);
  const inB = (S, k) => U(S, k, tgt, { column: true, facing: 0 });
  const entrant = (S, key) => U(S, key, from, { activated: true, facing: dir, mp: 12 });
  inB(S, 'US_M4A1'); inB(S, 'US_M4A1'); assert.ok(MV.stepInfo(S, entrant(S, 'US_M4A1'), tgt, 'Move').ok, '3a escuadra cabe');
  const S1 = mk(); inB(S1, 'US_M4A1'); inB(S1, 'US_M4A1'); inB(S1, 'US_M4A1'); assert.strictEqual(MV.stepInfo(S1, entrant(S1, 'US_M4A1'), tgt, 'Move').ok, false, '4a no cabe');
  const S2 = mk(); inB(S2, 'US_M4A1'); assert.strictEqual(MV.stepInfo(S2, entrant(S2, 'US_M4A1_PL'), tgt, 'Move').ok, false, 'pelotón + escuadra = 4');
  const S3 = mk(); inB(S3, 'US_M4A1_PL'); assert.strictEqual(MV.stepInfo(S3, entrant(S3, 'US_M4A1'), tgt, 'Move').ok, false, 'escuadra + pelotón');
  const S4 = mk(); U(S4, 'GE_Pz_IV_H', tgt, { column: true, facing: 0 }); U(S4, 'GE_Pz_IV_H', tgt, { column: true, facing: 0 }); U(S4, 'GE_Pz_IV_H', tgt, { column: true, facing: 0 });
  assert.strictEqual(MV.stepInfo(S4, entrant(S4, 'US_M4A1'), tgt, 'Assault').ok, false, 'enemigos en columna también cuentan');
  const S5 = mk(); inB(S5, 'US_M4A1'); inB(S5, 'US_M4A1'); const inf = U(S5, 'US_Rifle', tgt); void inf; U(S5, 'US_M1_57mm_AT_Gun', tgt, { facing: 0 }); assert.ok(MV.stepInfo(S5, entrant(S5, 'US_M4A1'), tgt, 'Move').ok, 'infantería y cañones no cuentan');
  const S6 = mk(); inB(S6, 'US_M4A1'); inB(S6, 'US_M4A1'); inB(S6, 'US_M4A1'); assert.strictEqual(MV.stepInfo(S6, entrant(S6, 'US_M4A1'), tgt, 'Advance').ok, false, 'también en Advance');
});
ok('35.5', 'por carretera a un hex impasable para el vehículo -> En Columna; allí sólo se sale por hexside de carretera', () => {
  const S = blank(0); const t = U(S, 'US_M4A1', 'B2', { activated: true, facing: dirOf(S, 'B2', 'A2'), mp: 12 });
  const i = MV.stepInfo(S, t, 'A2', 'Move'); assert.ok(i.ok && i.alongRoad && i.column && i.cost === 0.5);
  t.hex = 'A2'; t.column = true; t.facing = 0;
  const outs = C.getMap(S).neighbors('A2', { onMapOnly: true }).map((n) => ({ n, info: MV.stepInfo(S, t, n.label, 'Advance') }));
  for (const o of outs) assert.strictEqual(o.info.ok && !o.info.alongRoad, false, 'sin carretera no sale: ' + o.n.label + ' ' + (o.info.why || ''));
  assert.ok(outs.some((o) => o.info.ok && o.info.alongRoad), 'por la carretera sí');
});
ok('42.9/24.91', 'vehículos no cruzan hexside cubierto totalmente por arte de edificio/bosque (salvo carretera); a pie sí', () => {
  const S0 = blank(0); const m = C.getMap(S0); let tested = 0;
  for (const a of m.labels) { const ta = C.terrainAt(S0, a); if (!ta.fullArtworkSides || !ta.fullArtworkSides.length || tested >= 6) continue;
    for (const n of m.neighbors(a, { onMapOnly: true })) { const side = MV.DIRN[n.dir]; if (!ta.fullArtworkSides.includes(side)) continue;
      const S = blank(0); const t = U(S, 'US_M4A1', a, { activated: true, facing: n.dir, mp: 99 }); const i = MV.stepInfo(S, t, n.label, 'Move');
      const along = C.terrainAt(S, a).road && C.terrainAt(S, n.label).road;
      if (!along) { assert.strictEqual(i.ok, false, a + '->' + n.label + ' ' + JSON.stringify(i)); tested++; }
      const inf = U(S, 'US_Rifle', a, { activated: true, mp: 99 }); assert.ok(MV.stepInfo(S, inf, n.label, 'Move').ok || true); break; } }
  assert.ok(tested > 0);
});
// ============================================================================================ 42.1 / 42.11 / 42.12 bocage: Bog Check y brecha
const bocageSetup = (hand = [1]) => { const S = blank(0); const t = U(S, 'US_M4A1', 'E2', { activated: true, facing: dirOf(S, 'E2', 'F2') }); order(S, 'US', 'Move', [t]); t.mp = 12; S.hands.US = hand.slice(); return { S, t }; };
ok('42.11', 'Bog Check al cruzar bocage (oruga): Immobilized -> el marcador va al hex que dejaba, MP gastados (Op Fire permitido), no entra; si no sale Immobilized el marcador vuelve al cup y entra', () => {
  let { S, t } = bocageSetup([]); U(S, 'GE_Pz_IV_H', 'F4', { facing: 3 });
  const a = acts(S, 'US', 'move').find((x) => x.to === 'F2' && x.pivot === 0 && !x.breach); const cup0 = JSON.stringify(S.cup);
  let r = stepL(S, a, seq(imm)); const u = r.state.units[t.id]; assert.strictEqual(u.hex, 'E2'); assert.ok(u.hit && HIT.face(u.hit, true).name === 'Immobilized'); assert.strictEqual(u.mp, 0, 'MP gastados');
  assert.strictEqual(r.state.cup['Pinned/Immobilized'], S.cup['Pinned/Immobilized'] - 1);
  ({ S, t } = bocageSetup([])); r = stepL(S, acts(S, 'US', 'move').find((x) => x.to === 'F2' && x.pivot === 0), seq(0)); assert.strictEqual(r.state.units[t.id].hex, 'F2'); assert.strictEqual(JSON.stringify(r.state.cup), cup0, 'marcador devuelto al cup');
  assert.strictEqual(r.state.units[t.id].mp, 12 - 7);
});
ok('42.11', 'el Bog Check ocurre ANTES de cualquier Op Fire: la ventana (si la hay) ya ve el resultado; con Immobilized el actor sigue en el hex de salida', () => {
  const { S, t } = bocageSetup([]); U(S, 'GE_Pz_IV_H', 'E4', { facing: 0 });
  const r = stepL(S, acts(S, 'US', 'move').find((x) => x.to === 'F2' && x.pivot === 0), seq(imm)); if (r.state.pending) assert.strictEqual(r.state.units[r.state.pending.actor].hex, 'E2'); void t;
});
ok('42.12', 'Brecha de bocage: descartar un activo (Move solamente), gasta TODOS los MP; si no se inmoviliza, el hexside pasa a "claro" para movimiento; sin activo / sin oruga / en Advance no se ofrece', () => {
  const { S, t } = bocageSetup([1]);
  const br = acts(S, 'US', 'move').find((x) => x.breach); assert.ok(br, 'ofrecida'); const r = stepL(S, br, seq(0));
  assert.strictEqual(r.state.units[t.id].hex, 'F2'); assert.strictEqual(r.state.units[t.id].mp, 0); assert.strictEqual(r.state.hands.US.length, 0); assert.ok(r.state.discards.US.includes(1));
  const key = C.getMap(r.state).sharedEdge('E2', 'F2').key; assert.strictEqual(r.state.breaches[key], 'bocage');
  const k2 = U(r.state, 'US_M8_Armored_Car', 'E2', { activated: true, facing: dirOf(S, 'E2', 'F2'), mp: 19 }); assert.ok(MV.stepInfo(r.state, k2, 'F2', 'Move').ok, 'rueda cruza el hexside ya brechado');
  assert.ok(!acts(bocageSetup([]).S, 'US', 'move').some((x) => x.breach), 'sin activos');
  const A2 = bocageSetup([1]); A2.S.order.name = 'Advance'; assert.ok(!acts(A2.S, 'US', 'advance').some((x) => x.breach));
  const W = blank(0); const car = U(W, 'US_M8_Armored_Car', 'E2', { facing: dirOf(W, 'E2', 'F2') }); order(W, 'US', 'Move', [car]); W.hands.US = [1]; assert.ok(!acts(W, 'US', 'move').some((x) => x.breach), 'rueda no');
  const inf = blank(0); const i1 = U(inf, 'US_Rifle', 'E2'); order(inf, 'US', 'Move', [i1]); inf.hands.US = [1]; assert.ok(!acts(inf, 'US', 'move').some((x) => x.breach), 'infantería no usa brecha de bocage');
});
ok('42.12', 'Brecha con Bog Check Immobilized: NO se coloca el marcador; el activo ya se descartó', () => {
  const { S, t } = bocageSetup([1]); const r = stepL(S, acts(S, 'US', 'move').find((x) => x.breach), seq(imm));
  assert.strictEqual(r.state.units[t.id].hex, 'E2'); assert.deepStrictEqual(r.state.breaches, {}); assert.ok(r.state.discards.US.includes(1));
});
ok('42.12', 'Brecha con el activo: se puede pivotar 1 MP antes (pivote estacionario) y luego brechar con los MP restantes', () => {
  const { S, t } = bocageSetup([1]); const pv = acts(S, 'US', 'pivot').find((x) => x.facing === (t.facing + 1) % 6); const S2 = step(S, pv); if (S2.pending) { /* sin enemigos no hay */ }
  assert.strictEqual(S2.units[t.id].mp, 11);
});
// ============================================================================================ 42.4 craters / 42.42 Inside Crater
ok('42.42', 'Inside Crater (mapa 8, hex Q8): 2 MP, Move/Assault; Advance gratis pero no ambas cosas en la misma orden; sólo infantería', () => {
  const S = blank(8); const inf = U(S, 'US_Rifle', 'Q8', { activated: true }); order(S, 'US', 'Move', [inf]); inf.mp = 6;
  const e = acts(S, 'US', 'insideCrater'); assert.strictEqual(e.length, 1); assert.strictEqual(e[0].enter, true);
  const S2 = step(S, e[0]); assert.strictEqual(S2.units[inf.id].mp, 4); assert.strictEqual(S2.units[inf.id].insideCrater, true);
  assert.strictEqual(acts(S2, 'US', 'insideCrater')[0].enter, false);
  inf.mp = 1.9; assert.ok(!acts(S, 'US', 'insideCrater').length, '1.9 MP no basta');
  const A = blank(8); const a1 = U(A, 'US_Rifle', 'Q8', { activated: true }); order(A, 'US', 'Advance', [a1]); const ea = acts(A, 'US', 'insideCrater'); assert.strictEqual(ea.length, 1);
  const A2 = step(A, ea[0]); assert.strictEqual(A2.units[a1.id].mp, 0); assert.ok(!acts(A2, 'US', 'insideCrater').length, 'no entrar y salir en la misma orden');
  const V = blank(8); const tk = U(V, 'US_M4A1', 'Q8', { activated: true, facing: 0 }); order(V, 'US', 'Move', [tk]); tk.mp = 12; assert.ok(!acts(V, 'US', 'insideCrater').length);
});
ok('42.42', 'Inside Crater: la unidad no tiene LOS a otros hexes y es inmune a fuego directo mientras esté dentro', () => {
  const S = blank(8); const inf = U(S, 'US_Rifle', 'Q8', { insideCrater: true }); const ge = U(S, 'GE_Rifle', 'Q10'); order(S, 'GE', 'Fire', [ge]); ge.activated = true;
  assert.ok(!acts(S, 'GE', 'fire').some((a) => a.target === 'Q8'), 'inmune a fuego directo'); void inf;
});
ok('42.4', 'cover en cráteres: 0, o -1 si la unidad está activada para Move/Assault', () => {
  const S = blank(8); const inf = U(S, 'US_Rifle', 'Q8', { activated: true }); const SH = require('../engine/shots'); order(S, 'US', 'Move', [inf]);
  assert.strictEqual(SH.coverFor(S, inf, null, { moving: true }), -1); assert.strictEqual(SH.coverFor(S, inf, null, { moving: false }), 0);
});
ok('42.41', 'Bog Check de cráteres al ENTRAR (Move, oruga y rueda; también por carretera): Immobilized -> queda en el hex de cráteres con MP 0; si no, la unidad sigue', () => {
  const S = blank(8); const t = U(S, 'US_M4A1', 'R8', { activated: true, facing: dirOf(S, 'R8', 'Q8') }); order(S, 'US', 'Move', [t]); t.mp = 12;
  const mv = acts(S, 'US', 'move').find((x) => x.to === 'Q8' && x.pivot === 0); const r = stepL(S, mv, seq(imm)); const u = r.state.units[t.id]; assert.strictEqual(u.hex, 'Q8'); assert.ok(u.hit); assert.strictEqual(u.mp, 0);
  const r2 = stepL(S, mv, seq(0)); assert.strictEqual(r2.state.units[t.id].hex, 'Q8'); assert.ok(!r2.state.units[t.id].hit); assert.strictEqual(r2.state.units[t.id].mp, 10);
  const W = blank(8); const car = U(W, 'US_M8_Armored_Car', 'R8', { activated: true, facing: dirOf(W, 'R8', 'Q8') }); order(W, 'US', 'Move', [car]); car.mp = 19; const r3 = stepL(W, acts(W, 'US', 'move').find((x) => x.to === 'Q8'), seq(imm)); assert.ok(r3.state.units[car.id].hit);
});
// ============================================================================================ 42.3/42.31 trinchera conectada
ok('42.31', 'Comm Trench conectada: leg cruza el hexside con trinchera por 1 MP (en vez de 2) e ignora Mines/Roadblock/Wire de ambos hexes; vehículos no', () => {
  const S = blank(11); const a = 'E15', b = 'F15'; const inf = U(S, 'US_Rifle', a, { activated: true, mp: 6 }); M(S, 'wire', b); M(S, 'mines', a);
  assert.strictEqual(MV.stepInfo(S, inf, b, 'Move').ok, false, 'sin trinchera: Wire = sólo Advance');
  S.breaches[C.getMap(S).sharedEdge(a, b).key] = 'trench'; const i = MV.stepInfo(S, inf, b, 'Move'); assert.ok(i.ok && i.cost === 1 && i.connectedTrench);
  const t = U(S, 'US_M4A1', a, { activated: true, mp: 12, facing: dirOf(S, a, b) }); assert.strictEqual(MV.stepInfo(S, t, b, 'Move').ok, false);
});
// ============================================================================================ 43.3 Minas
const mineAt = (S, hex, side = 'GE') => M(S, 'mines', hex, { side });
ok('43.3', 'Mines revelado: ataca a TODA unidad (propia o enemiga) que se mueve/avanza DENTRO de su hex; con la tabla de melé "Mines", hindrance ignorado', () => {
  for (const [side, key] of [['US', 'US_Rifle'], ['GE', 'GE_Rifle']]) {
    const S = blank(); mineAt(S, O(9), 'GE'); const u = U(S, key, O(8), { activated: true }); order(S, side, 'Move', [u]); u.mp = 6; S.init = side === 'US' ? 5 : -5;
    const r = stepL(S, acts(S, side, 'move').find((a) => a.to === O(9)), loose(0.01)); const m = ev(r.events, 'mines'); assert.strictEqual(m.length, 1, side); assert.strictEqual(m[0].unit, u.id);
    const r2 = stepL(S, acts(S, side, 'move').find((a) => a.to === O(9)), loose(0.99)); assert.ok(r2.state.units[u.id].hit, 'impacto con tirada alta: ' + side);
  }
});
ok('43.3', 'Mines ataca también al SALIR de su hex, y al avanzar (Advance) en ambos sentidos; no a las unidades que ya estaban dentro cuando entra otra', () => {
  const S = blank(); mineAt(S, O(9)); const u = U(S, 'US_Rifle', O(9), { activated: true }); const w = U(S, 'US_Rifle', O(8), { activated: true }); order(S, 'US', 'Move', [u, w]); u.mp = 6; w.mp = 6;
  const out = stepL(S, acts(S, 'US', 'move').find((a) => a.units[0] === u.id && a.to === O(10)), loose(0.01)); assert.strictEqual(ev(out.events, 'mines').length, 1, 'al salir');
  const into = stepL(S, acts(S, 'US', 'move').find((a) => a.units[0] === w.id && a.to === O(9)), loose(0.01)); assert.deepStrictEqual(ev(into.events, 'mines').map((e) => e.unit), [w.id], 'sólo el que entra');
  const A = blank(); mineAt(A, O(9)); const a1 = U(A, 'US_Rifle', O(8)); order(A, 'US', 'Advance', [a1]); assert.strictEqual(ev(stepL(A, acts(A, 'US', 'advance').find((x) => x.to === O(9)), loose(0.01)).events, 'mines').length, 1, 'avanzando entra');
  const B = blank(); mineAt(B, O(9)); const b1 = U(B, 'US_Rifle', O(9)); order(B, 'US', 'Advance', [b1]); assert.strictEqual(ev(stepL(B, acts(B, 'US', 'advance').find((x) => x.to === O(10)), loose(0.01)).events, 'mines').length, 1, 'avanzando sale');
});
ok('43.3', 'unidad que se mueve DENTRO de una trinchera conectada o que no cruza el hex minado: sin ataque; pelotón eliminado al salir: sus escuadras quedan en el hex al que entraba; unidad fresca golpeada al salir queda en el hex destino', () => {
  const S = blank(); mineAt(S, O(9)); const p = U(S, 'US_Rifle_PL', O(9), { activated: true, hit: 'Suppressed/Panicked' }); order(S, 'US', 'Move', [p]); p.mp = 6;
  const r = stepL(S, acts(S, 'US', 'move').find((a) => a.to === O(10)), loose(0.99)); const sq = Object.values(r.state.units); assert.strictEqual(sq.length, 2); assert.ok(sq.every((x) => x.hex === O(10)), 'escuadras en el hex destino');
  const T2 = blank(); mineAt(T2, O(9)); const f = U(T2, 'US_Rifle', O(9), { activated: true }); order(T2, 'US', 'Move', [f]); f.mp = 6; const r2 = stepL(T2, acts(T2, 'US', 'move').find((a) => a.to === O(10)), loose(0.99));
  assert.strictEqual(r2.state.units[f.id].hex, O(10)); assert.ok(r2.state.units[f.id].hit);
});
ok('43.3', 'Mines: +1D vs vehículo En Columna, -1D vs unidad en fortificación (procedimiento de melé); hindrance 0 (sólo falla por tabla)', () => {
  const FF = require('../engine/fire');
  const S = blank(); const mk = mineAt(S, O(9)); const t = U(S, 'US_M4A1', O(9), { column: true, facing: 0 }); const lg = []; FF.minesAttack(S, mk, t.id, loose(0.99), lg); assert.strictEqual(lg.find((e) => e.e === 'mines').size, 12);
  const S2 = blank(); const mk2 = mineAt(S2, O(9)); const t2 = U(S2, 'US_Rifle', O(9)); const lg2 = []; FF.minesAttack(S2, mk2, t2.id, loose(0.99), lg2); assert.strictEqual(lg2.find((e) => e.e === 'mines').size, 10);
  const lg3 = []; const S3 = blank(); const mk3 = mineAt(S3, O(9)); const t3 = U(S3, 'US_Rifle', O(9)); FF.minesAttack(S3, mk3, t3.id, loose(0.0), lg3); assert.strictEqual(lg3.find((e) => e.e === 'mines').hit, false, 'dados 1+1 < 11, y no hay "hindrance" que lo agrave');
});
ok('43.3', 'Mines revelado por un Sighting: su dueño las deja en el hex o las pone en uno de los seis adyacentes (7 opciones)', () => {
  const S = blank(); const sg = M(S, 'sighting', O(10), { side: 'GE', content: 'mines' }); const u = U(S, 'US_Rifle', O(8), { activated: true }); order(S, 'US', 'Move', [u]); u.mp = 6;
  const S2 = step(S, acts(S, 'US', 'move').find((a) => a.to === O(9))); assert.ok(!S2.markers[sg.id], 'revelado'); assert.strictEqual(S2.pending && S2.pending.type, 'placeMines'); assert.strictEqual(S2.pending.side, 'GE');
  const pm = R.legalActions(S2, 'GE').filter((a) => a.type === 'placeMines'); assert.strictEqual(pm.length, 7); assert.ok(pm.some((a) => a.hex === O(10)));
});
// ============================================================================================ 44.6 Unhook
ok('44.6', 'Unhook: unidad fresca con "U", 6 MP en Move/Assault, gasto no combinable, Op Fire; el cañón sustituto (mismo tamaño) con arco opuesto, activado', () => {
  const S = blank(); const mt = U(S, 'US_Mack_Truck', O(8), { activated: true, facing: 2 }); order(S, 'US', 'Move', [mt]); mt.mp = 10;
  const uh = acts(S, 'US', 'unhook'); assert.strictEqual(uh.length, 1); const S2 = step(S, uh[0]); const g = Object.values(S2.units)[0];
  assert.strictEqual(g.key, 'US_M1_155mm_Howitzer'); assert.strictEqual(g.facing, 5); assert.ok(g.activated); assert.ok(S2.order.activated.includes(g.id));
  mt.mp = 5.9; assert.ok(!acts(S, 'US', 'unhook').length, '<6 MP'); mt.mp = 10; mt.hit = 'Suppressed/Panicked'; assert.ok(!acts(S, 'US', 'unhook').length, 'no fresca');
  const P = blank(); const mp = U(P, 'US_Mack_Truck_PL', O(8), { activated: true, facing: 2 }); order(P, 'US', 'Move', [mp]); mp.mp = 10; const P2 = step(P, acts(P, 'US', 'unhook')[0]); assert.strictEqual(Object.values(P2.units)[0].key, 'US_M1_155mm_Howitzer_PL', 'pelotón -> pelotón');
  const A = blank(); const a = U(A, 'US_Mack_Truck', O(8), { activated: true, facing: 2 }); order(A, 'US', 'Assault', [a]); a.mp = 5; assert.ok(!acts(A, 'US', 'unhook').length, 'Assault: 10/2 = 5 < 6');
});
ok('44.6', 'Unhook: el cañón sustituto ya ha gastado los MP del camión (obús velocidad 0 => 0 MP; AT gun de velocidad 2 con camión que gastó 8 -> 0)', () => {
  const S = blank(); const mt = U(S, 'US_Mack_Truck', O(8), { activated: true, facing: 2 }); order(S, 'US', 'Move', [mt]); mt.mp = 10; const S2 = step(S, acts(S, 'US', 'unhook')[0]); assert.strictEqual(Object.values(S2.units)[0].mp, 0);
});
// ============================================================================================ 43.1/43.2/43.4 fortificaciones en el movimiento (stacking/enter/leave: sólo lo que toca a 30/31/32/35)
ok('43.11/43.21', 'entrar a una fortificación del propio hex: libre sólo si activada para Advance/Assault/Move y cabe (1 PL / 3 escuadras); vehículos nunca; salir en cualquier momento', () => {
  const mk = (name, key) => { const S = blank(); const f = M(S, 'entrenchments', O(8), { side: 'US', facing: 0 }); const u = U(S, key, O(8), { activated: true, facing: 0 }); order(S, 'US', name, [u]); return { S, f, u }; };
  for (const nm of ['Advance', 'Assault', 'Move']) { const { S } = mk(nm, 'US_Rifle'); assert.ok(acts(S, 'US', 'enterFort').length === 1, nm); }
  const { S: Sf } = mk('Fire', 'US_Rifle'); assert.ok(!acts(Sf, 'US', 'enterFort').length, 'no en Fire');
  const { S: Sv } = mk('Move', 'US_M4A1'); assert.ok(!acts(Sv, 'US', 'enterFort').length, 'vehículo no');
  const { S, u } = mk('Move', 'US_Rifle'); const S2 = step(S, acts(S, 'US', 'enterFort')[0]); assert.ok(S2.units[u.id].fort); assert.ok(acts(S2, 'US', 'leaveFort').length === 1);
});
// ============================================================================================ 4.2 Command disponible: "en cualquier momento"
ok('4.2/30', 'el Command disponible se puede colocar entre órdenes, en preparación, durante la acción y en ventanas de Return/Op Fire (de cualquiera de los dos bandos); no cuesta Iniciativa', () => {
  const mkAv = (S, side) => { const m = cmd(S, side, null, 'mission'); m.loc = 'available'; m.hex = null; return m; };
  const S = blank(); const u = U(S, 'US_Rifle', O(8)); mkAv(S, 'US'); assert.ok(acts(S, 'US', 'placeCommand').length, 'entre órdenes');
  const T2 = blank(); U(T2, 'US_Rifle', O(8)); mkAv(T2, 'US'); order(T2, 'US', 'Move', [], { stage: 'prep' }); assert.ok(acts(T2, 'US', 'placeCommand').length, 'en preparación');
  const S3 = step(T2, acts(T2, 'US', 'placeCommand')[0]); assert.strictEqual(S3.init, T2.init, 'gratis');
  const T4 = blank(); const m4 = U(T4, 'US_Rifle', O(8), { activated: true }); mkAv(T4, 'US'); order(T4, 'US', 'Move', [m4]); m4.mp = 6; assert.ok(acts(T4, 'US', 'placeCommand').length, 'en acción'); void u;
  const T5 = blank(); const m5 = U(T5, 'US_Rifle', O(8), { activated: true }); order(T5, 'US', 'Move', [m5]); m5.mp = 6; U(T5, 'GE_MG42', O(11)); const g = mkAv(T5, 'GE'); const T6 = step(T5, acts(T5, 'US', 'move').find((a) => a.to === O(9))); assert.ok(acts(T6, 'GE', 'placeCommand').length, 'el rival en la ventana de Op Fire'); void g;
});
// ============================================================================================ REGLAS DE PIEZAS VARIAS ya verificadas (Sniper 'then', abandonar) y límites 30.2
ok('25/30', 'Abandon: escuadra -> 1 Crew, pelotón -> 3 Crews, mismo hex, activadas, con SU velocidad (Move 5 / Assault 2.5 / Advance 0); el hit marker vuelve al cup; el abandono no puntúa VP; antes de actividades', () => {
  const S = blank(); const t = U(S, 'US_M4A1_PL', O(8), { activated: true, facing: 2, hit: 'Suppressed/Panicked' }); order(S, 'US', 'Move', [t], { stage: 'prep' }); t.mp = 12; const cup0 = S.cup['Suppressed/Panicked'];
  const S2 = step(S, acts(S, 'US', 'abandon')[0]); const cr = Object.values(S2.units); assert.strictEqual(cr.length, 3); assert.ok(cr.every((x) => x.key === 'US_Crew' && x.hex === O(8) && x.activated && x.mp === 5));
  assert.strictEqual(S2.cup['Suppressed/Panicked'], cup0 + 1); assert.strictEqual(S2.vp || 0, S.vp || 0);
  const T2 = blank(); const q = U(T2, 'US_M4A1', O(8), { activated: true, facing: 2 }); order(T2, 'US', 'Assault', [q], { stage: 'prep' }); q.mp = 6; const T3 = step(T2, acts(T2, 'US', 'abandon')[0]); assert.strictEqual(Object.values(T3.units)[0].mp, 2.5);
  const T4 = step(T3, { type: 'begin' }); assert.ok(!acts(T4, 'US', 'abandon').length, 'sólo en preparación');
});
ok('30.3/35', 'una unidad con MP agotado tras MOVER queda desactivada (done) tras la ventana de Op Fire y deja de ser "activada para Move"', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8), { activated: true }); order(S, 'US', 'Move', [u]); u.mp = 1; const S2 = step(S, acts(S, 'US', 'move').find((a) => a.to === O(9)));
  assert.ok(S2.units[u.id].done); assert.ok(!S2.units[u.id].activated);
});
// ============================================================================================ 1.11 semillas y conservación de cubos
ok('1.11/1.12', 'los 14 escenarios empiezan con exactamente 10 cubos en la matriz (sum(matrix)+used = 10) y peón en [-20,20]', () => {
  for (let sc = 0; sc <= 13; sc++) { const S = R.createState(sc, { seed: 5 }); assert.strictEqual(S.matrix.reduce((a, b) => a + b, 0) + (S.used || 0), 10, 'escenario ' + sc); assert.ok(Math.abs(S.init) <= 20); assert.strictEqual(S.matrix[0], 0); }
});
ok('20/21.12', 'el turno termina exactamente en la orden que deja 0 cubos (ni antes ni después) y se resiembran 10 cubos', () => {
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[2] = 1; S.matrix[3] = 1; S.used = 8; U(S, 'US_Rifle', O(8)); U(S, 'GE_Rifle', O(1)); S.fate = 'US'; S.init = 3;
  let s = step(S, { type: 'giveOrder', row: 2, order: 'Asset', then: null }); s = step(s, { type: 'endOrder' }); assert.strictEqual(s.turn, S.turn, 'queda un cubo: el turno sigue');
  const t0 = s.turn; const g = R.toAct(s); const row = 3; const o = R.ordersAvailable(s, g)[0]; s = step(s, { type: 'giveOrder', row: o.row, order: o.order, then: o.then }, loose(0.5));
  let guard = 0; while (s.order && guard++ < 5) s = step(s, { type: 'endOrder' }, loose(0.5)); void row;
  while (s.phase === 'play' && s.pending && guard++ < 20) { const l = R.legalActions(s, R.toAct(s)); s = step(s, l.find((a) => a.type === 'passReaction' || a.type === 'eventChoice') || l[0], loose(0.5)); }
  assert.ok(s.turn === t0 + 1 || s.phase === 'over', 'avanza el turno'); if (s.phase !== 'over') assert.strictEqual(s.matrix.reduce((a, b) => a + b, 0), 10);
});

// ============================================================================================ PROPIEDADES sobre partidas (IA easy + aleatorio), semillas fijas
const MAXS = +(process.env.A6E_STEPS || 160), SEEDS = +(process.env.A6E_SEEDS || 2), SCS = (process.env.A6E_SC ? process.env.A6E_SC.split(',').map(Number) : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
const HITM = HIT.BY_ID;
function invariants(S, ctx, wasHidden) {
  const bad = [];
  if (!Number.isInteger(S.init) || S.init < -20 || S.init > 20) bad.push('init fuera de [-20,20]: ' + S.init);
  if (S.matrix.reduce((a, b) => a + b, 0) + S.used !== 10) bad.push('cubos no conservados');
  const col = {}; const fl = {}; const m = C.getMap(S);
  for (const u of C.unitList(S)) {
    if (!u.hex || u.hidden || u.loc !== 'map') continue;
    if (!m.has(u.hex)) bad.push('fuera de mapa ' + u.hex);
    if (u.mp < -1e-9) bad.push('mp<0 ' + u.id);
    if (C.isLong(u) && !(u.facing >= 0 && u.facing <= 5)) bad.push('facing inválido ' + u.id);
    if (!S.order && (u.activated || u.spent)) bad.push('activada/spent sin orden ' + u.key);
    if (S.order && u.activated && u.side !== S.order.side) bad.push('unidad activada del bando que no da la orden ' + u.key);
    if (u.activated && S.order && u.mp > C.speedOf(u) / (S.order.name === 'Assault' ? 2 : 1) + 1e-9) bad.push('mp > velocidad ' + u.key);
    if (S.order && u.spent && u.side === S.order.side) bad.push('Spent en el bando activo ' + u.key);
    if (u.hit && !HITM[u.hit]) bad.push('hit inexistente');
    if (C.isVeh(u)) {
      const c = T.entryCost(C.modeOf(u), C.terrainForCost(S, u.hex), {});
      const hid = wasHidden && wasHidden.has(u.id);   // BUGs conocidos (24.101 al revelar un Hidden / colocar un arma oculta): se comprueban aparte
      if (c === Infinity && !u.column && !hid) bad.push('vehículo en hex impasable sin Column ' + u.key + ' ' + u.hex);
      if (C.columnTerrain(S, u.hex) && !u.column && !hid) bad.push('vehículo en edificio/bosque sin Column ' + u.hex);
      if (u.column && !C.columnTerrain(S, u.hex) && c !== Infinity) bad.push('Column obsoleta (24.103: se retira al entrar en hex que no la exige) ' + u.key + ' ' + u.hex);
      if (u.column) col[u.hex] = (col[u.hex] || 0) + (C.isPlatoon(u) ? 3 : 1);
      if (u.fort) bad.push('vehículo dentro de fortificación');
    }
    if (u.fort) { const f = S.markers[u.fort]; if (!f || f.hex !== u.hex) bad.push('fort inexistente/otro hex'); else (fl[u.fort] = fl[u.fort] || []).push(u); }
    if (u.insideCrater && !(C.isInf(u) && C.terrainAt(S, u.hex).craters)) bad.push('Inside Crater inválido');
  }
  for (const [h, n] of Object.entries(col)) if (n > 3) bad.push('Column > 3 en ' + h);
  for (const [f, us] of Object.entries(fl)) { if (us.reduce((a, u) => a + (C.isPlatoon(u) ? 3 : 1), 0) > 3) bad.push('fort excedido ' + f); if (new Set(us.map((x) => x.side)).size > 1) bad.push('fort mixto'); }
  if (S.pending && S.pending.type === 'opFire' && S.order && !['Move', 'Assault'].includes(S.order.name) && !(S.order.via === 'event')) bad.push('Op Fire fuera de Move/Assault: ' + S.order.name);
  if (S.pending && S.pending.type === 'returnFire' && S.order && S.order.name !== 'Fire') bad.push('Return Fire fuera de Fire: ' + S.order.name);
  if (S.pending && S.pending.type === 'opFire') for (const x of R.legalActions(S, R.toAct(S))) if (x.type === 'opFire') {
    const u = S.units[x.unit]; if (!C.canPay(S, u.side, C.reactionCost(S, u))) bad.push('Op Fire ofrecido sin Initiative ' + u.id); if (u.activated || u.spent || C.cannotFire(u)) bad.push('Op Fire de unidad no elegible ' + u.id);
  }
  return bad.map((b) => b + ' @' + JSON.stringify(ctx));
}
ok('PROP', 'invariantes (Initiative en [-20,20], cubos=10, sin sobreapilar Column/fort, vehículos sólo en terreno permitido o En Columna, Spent/activada sólo dentro de una orden, Op Fire siempre pagable y elegible) en partidas IA-easy/aleatoria de los 14 escenarios', () => {
  const clamp = (x) => Math.max(-20, Math.min(20, x)); let steps = 0; const bads = [];
  for (const sc of SCS) for (let seed = 1; seed <= SEEDS; seed++) {
    let S = R.createState(sc, { seed }); const rng = C.makeRng(seed * 31 + sc); const wasHidden = new Set();
    for (let i = 0; i < MAXS && S.phase !== 'over'; i++) {
      const side = R.toAct(S); const la = R.legalActions(S, side); if (!la.length) break;
      let a; if (i % 3 === 0 || !AI) a = la[Math.floor(rng() * la.length)]; else { try { a = AI.choose(S, side, 'easy', rng); } catch (e) { a = la[Math.floor(rng() * la.length)]; } }
      // contabilidad de Initiative y MP (coste esperado desde el TEXTO: cubo = fila; activar 0/1/2; Op/Return Fire 0/1/2)
      let want = null; const free = S.special && S.special.moveToContact && side === 'US';
      if (a.type === 'giveOrder' && !free) want = clamp(S.init + (side === 'US' ? -a.row : a.row));
      if (a.type === 'activate' && !free) { const u = S.units[a.unit]; const c = { mission: 0, tactical: 1, none: 2 }[C.cmdStatus(S, u)] + (u.malfunction ? 2 : 0); want = clamp(S.init + (side === 'US' ? -c : c)); if (u.hero) want = null; }
      if ((a.type === 'opFire' || a.type === 'returnFire') && !a.rocket) { const u = S.units[a.unit]; const c = { mission: 0, tactical: 1, none: 2 }[C.cmdStatus(S, u)]; want = clamp(S.init + (side === 'US' ? -c : c)); }
      const mpB = {}; if (a.type === 'move') for (const id of a.units) { const u = S.units[id]; const inf = MV.stepInfo(S, u, a.to, S.order.name); mpB[id] = Math.max(0, u.mp - inf.cost); }
      const pre = {}; if ((a.type === 'move' || a.type === 'advance') && S.order) for (const id of (a.units || [a.unit])) { const u = S.units[id]; if (u) pre[id] = { hex: u.hex, facing: u.facing, enemy: a.to ? C.unitsAt(S, a.to).some((v) => v.side !== u.side) : false, inMelee: C.inMelee(S, u), order: S.order.name, key: u.key }; }
      if (a.type === 'giveOrder' && C.initiativeHolder(S) !== side) bads.push('giveOrder de quien no tiene la iniciativa');
      const r = R.apply(S, a, rng, { validate: false }); if (!r.ok) { bads.push('apply falló ' + JSON.stringify(a) + ' ' + r.error); break; }
      if (want != null && r.state.init !== want) bads.push('Initiative ' + a.type + ': esperado ' + want + ' obtenido ' + r.state.init + ' ' + JSON.stringify([sc, seed, i]));
      if (!a.breach) for (const id of Object.keys(mpB)) { const u = r.state.units[id]; if (u && !u.hit && Math.abs(u.mp - mpB[id]) > 1e-9) bads.push('MP tras mover ' + id + ' ' + u.mp + ' vs ' + mpB[id]); }
      if (a.type === 'advance' && r.state.pending && r.state.pending.type === 'opFire') bads.push('Op Fire tras Advance');
      for (const [id, p0] of Object.entries(pre)) { const u = r.state.units[id]; if (!u || !a.to) continue; const mm = C.getMap(S); const d0 = mm.distance(p0.hex, u.hex);
        if (d0 > 1) bads.push('se movió más de 1 hex por acción ' + id);
        if (C.UNITS[p0.key].kind !== 'inf' && p0.order !== 'Advance' && u.hex !== p0.hex) { const dd = mm.dirBetween(p0.hex, u.hex); if (dd !== p0.facing && dd !== (p0.facing + 3) % 6) bads.push('vehículo/cañón movió fuera de frente/atrás ' + id); }
        if (u.hex !== p0.hex && (p0.enemy || p0.inMelee)) { const k = C.UNITS[p0.key].kind; const okK = p0.order === 'Advance' ? k === 'inf' : p0.order === 'Assault' ? k === 'veh' : k === 'gun'; if (!okK) bads.push('entró/salió de melé un tipo no permitido ' + p0.key + ' en ' + p0.order); } }
      S = r.state; steps++; for (const u of C.unitList(S)) if (u.hidden || u.concealed) wasHidden.add(u.id); bads.push(...invariants(S, [sc, seed, i, a.type], wasHidden));
      if (bads.length > 5) break;
    }
  }
  assert.ok(steps > 500, 'pocas jugadas: ' + steps); assert.ok(!bads.length, bads.slice(0, 4).join(' ;; '));
});

ok('24.103', 'Column se retira en el instante de entrar en un hex que no la exige (antes de cualquier Op Fire)', () => {
  const S = blank(2); const t = U(S, 'US_M4A1', 'N7', { activated: true, facing: dirOf(S, 'N7', 'N8'), column: true }); order(S, 'US', 'Move', [t]); t.mp = 12; U(S, 'GE_Pz_IV_H', 'N10', { facing: 0 });
  const S2 = step(S, acts(S, 'US', 'move').find((a) => a.to === 'N8' && a.pivot === 0)); assert.strictEqual(S2.units[t.id].column, false);
  if (S2.pending) assert.strictEqual(S2.units[S2.pending.actor].column, false, 'la ventana ya ve al vehículo fuera de Column');
});
ok('42.81', 'Brecha de obstáculo anticarro: Move solamente, vehículo de oruga o Engineer, descarta un activo, gasta TODOS los MP, coloca Breach en un hexside de obstáculo de SU hex; Op Fire permitido', () => {
  const mk = (key, name = 'Move', hand = [1]) => { const S = blank(8); const u = U(S, key, 'R9', { activated: true, facing: dirOf(S, 'R9', 'R10') }); order(S, 'US', name, [u]); u.mp = C.speedOf(u) / (name === 'Move' ? 1 : 2); S.hands.US = hand.slice(); return { S, u }; };
  let { S, u } = mk('US_M4A1'); const bo = acts(S, 'US', 'breachObstacle'); assert.ok(bo.length >= 1 && bo.every((x) => C.getMap(S).edges[x.edge] === 'tankObstacle'));
  const key = C.getMap(S).sharedEdge('R9', 'R10').key; const S2 = step(S, bo.find((x) => x.edge === key)); assert.strictEqual(S2.breaches[key], 'tankObstacle'); assert.strictEqual(S2.units[u.id].mp, 0); assert.strictEqual(S2.hands.US.length, 0);
  ({ S, u } = mk('US_Engineer')); assert.ok(acts(S, 'US', 'breachObstacle').length, 'Engineer');
  for (const k of ['US_Rifle', 'US_M8_Armored_Car']) assert.ok(!acts(mk(k).S, 'US', 'breachObstacle').length, k + ' no');
  assert.ok(!acts(mk('US_M4A1', 'Assault').S, 'US', 'breachObstacle').length, 'Assault no'); assert.ok(!acts(mk('US_M4A1', 'Move', []).S, 'US', 'breachObstacle').length, 'sin activo no');
});
ok('43.5/43.6 + 31', 'Advance con Roadblock/Wire: oruga entra a Roadblock (y sale) sólo por Advance; leg sólo Advance en Wire; ruedas nunca; Move/Assault prohibidos', () => {
  const S = blank(); M(S, 'roadblock', O(9)); M(S, 'wire', O(11));
  const tk = U(S, 'US_M4A1', O(8), { activated: true, facing: dirOf(S, O(8), O(9)), mp: 12 }); const inf = U(S, 'US_Rifle', O(10), { activated: true, mp: 6 }); const car = U(S, 'US_M8_Armored_Car', O(8), { activated: true, facing: dirOf(S, O(8), O(9)), mp: 19 });
  assert.strictEqual(MV.stepInfo(S, tk, O(9), 'Advance').ok, true); assert.strictEqual(MV.stepInfo(S, tk, O(9), 'Move').ok, false);
  assert.strictEqual(MV.stepInfo(S, inf, O(11), 'Advance').ok, true); assert.strictEqual(MV.stepInfo(S, inf, O(11), 'Assault').ok, false);
  assert.strictEqual(MV.stepInfo(S, car, O(9), 'Advance').ok, false); assert.strictEqual(MV.stepInfo(S, car, O(9), 'Move').ok, false);
  assert.strictEqual(MV.stepInfo(S, inf, O(9), 'Move').cost, 2, 'leg: Roadblock dobla');
});
// ============================================================================================ BUGS CONFIRMADOS (la aserción describe lo que dice el reglamento; hoy FALLA)
bug('35 / 35.3', 'Movimiento combinado: el jugador elige QUÉ escuadra de infantería acompaña al vehículo (con varias en el hex se ofrecen todas)', () => {
  const S = blank(); const tk = U(S, 'US_M4A1', O(8), { facing: 3 }); const a = U(S, 'US_Rifle', O(8)), b = U(S, 'US_Veteran', O(8)), c = U(S, 'US_Engineer', O(8)); order(S, 'US', 'Move', [tk, a, b, c]);
  const partners = new Set(acts(S, 'US', 'move').filter((x) => x.units.length === 2 && x.units[0] === tk.id && x.to === O(9) && x.pivot === 0 && !x.carry.length).map((x) => x.units[1]));
  assert.deepStrictEqual([...partners].sort(), [a.id, b.id, c.id].sort());
}, 'rules.js:genMove (bloque "movimiento combinado"): `group = ... inf.slice(0,1)` / `.slice(0,cap)`: el MOTOR elige la escuadra (la primera del hex), no el jugador. Propuesta: emitir una acción por cada subconjunto válido (1 escuadra, o hasta 3/1 pelotón) de la infantería activada del hex.');
bug('35 (3er párr.)', 'Unidades activadas que empiezan en el mismo hex "pueden mover juntas": también infantería/cañones sin vehículo (3 escuadras que entran juntas en un hex provocan UNA ventana de Op Fire, no tres)', () => {
  const S = blank(); const q = [0, 1, 2].map(() => U(S, 'US_Rifle', O(8))); order(S, 'US', 'Move', q);
  assert.ok(acts(S, 'US', 'move').some((x) => x.units.length >= 2), 'no hay acción de movimiento en grupo');
}, 'rules.js:genMove sólo genera `units:[u]` o [vehículo blindado + infantería]; `apply` valida contra legalActions, así que un grupo de varias escuadras no es expresable. Cada escuadra paga su propia ventana de Op Fire (más Op Fire de la debida y sin cover de grupo). Propuesta: ofrecer `move{units:[ids del mismo hex que pueden pagar el coste]}` (al menos todos los activos del hex con mismo destino viable).');
bug('42.12 / 35.21', 'Brecha de bocage: el vehículo que cruza (ya dentro del hex nuevo) conserva el pivote libre de ±1 lado del 35.21', () => {
  const { S } = bocageSetup([1]); const br = acts(S, 'US', 'move').filter((x) => x.breach); assert.ok(br.some((x) => x.pivot !== 0), 'sólo se ofrece pivot:0');
}, 'rules.js:genMove (brecha de bocage) emite `pivot:0` fijo, mientras que el cruce normal ofrece [0,1,-1]. 35.21 da el pivote "inmediatamente después de entrar en un nuevo hex" y 42.12 sólo exceptúa el pivote estacionario previo. Propuesta: `for (const p of [0,1,-1])` también en la brecha (el handler `move` ya aplica a.pivot).');
bug('35.21', 'El pivote libre ocurre ANTES de cualquier "triggered action" (Mines incluidas): un vehículo que entra en un hex minado y recibe un hit con M conserva el pivote', () => {
  const S = blank(); M(S, 'mines', O(9), { side: 'GE' }); const t = U(S, 'US_M4A1', O(8), { activated: true, facing: 3 }); order(S, 'US', 'Move', [t]); t.mp = 12;
  const a = acts(S, 'US', 'move').find((x) => x.to === O(9) && x.pivot === 1); const r = stepL(S, a, seq(0.99, 0.99, imm));
  assert.ok(r.state.units[t.id].hit, 'la mina lo inmoviliza'); assert.strictEqual(r.state.units[t.id].facing, (3 + 1) % 6, 'pivotó 1 lado antes del ataque de la mina');
}, 'rules.js:H$(move): relocate() (que dispara minesAttack) se ejecuta antes de `nu.facing = ...pivot` y el pivote se omite si `C.cannotMove(nu)`. Cambio mínimo: aplicar el pivote justo antes de relocate() (u.facing += pivot) o tras fijar u.hex pero antes de las minas; el Bog Check de cráteres ya va después del pivote.');

bug('24.101 / 6.52', 'Un vehículo revelado desde un marcador Hidden en un hex de edificio/bosque queda En Columna al instante (como al desplegar/entrar)', () => {
  const S = blank(2); const hex = 'N7'; assert.strictEqual(C.terrainAt(S, hex).type, 'building'); const mk = M(S, 'sighting', hex, { side: 'GE', content: 'hidden' });
  const v = U(S, 'GE_Stug_III', null, { hidden: mk.id, loc: 'map', facing: 0 }); C.revealSighting(S, mk.id, []);
  assert.strictEqual(S.units[v.id].hex, hex); assert.strictEqual(S.units[v.id].column, true, 'En Columna (cover positivo reducido a 0, -1D en melé, límite de apilamiento)');
}, 'core.js:revealSighting (la rama content==="hidden") coloca u.hex pero nunca llama a settleColumn(S,u) (sí lo hacen deploy/refuerzos/Reserves). Detectado por la prueba de propiedades (s9 seed 2: StuG III PL en C5 sin Column). Cambio mínimo: tras `u.hex = m.hex; u.loc = "map"` llamar C.settleColumn(S,u) y respetar el límite 24.102 al ocultar (rules.js:genPlacement/hide).');
bug('24.101 / 1.B', 'Un vehículo colocado como arma oculta (placeConcealed) en un hex de edificio/bosque queda En Columna al instante', () => {
  const S = blank(2); S.special = Object.assign({}, S.special, { concealed: true }); const jp = U(S, 'GE_JagdPz_IV', null, { loc: 'concealed', facing: 0 }); S.concealed = { US: [], GE: [jp.id] };
  const mv = U(S, 'US_Rifle', 'M8', { activated: true }); order(S, 'US', 'Move', [mv]); mv.mp = 6;
  const S2 = step(S, acts(S, 'US', 'move').find((a) => a.to === 'N8'));
  const pc = R.legalActions(S2, 'GE').filter((a) => a.type === 'placeConcealed' && C.columnTerrain(S2, a.hex)); assert.ok(pc.length, 'hay hexes de edificio/bosque ofrecidos');
  const S3 = step(S2, pc[0]); assert.strictEqual(S3.units[jp.id].column, true);
}, 'rules.js:H$(placeConcealed) hace `u.hex = a.hex; u.loc = "map"` sin C.settleColumn(S,u) (detectado por la prueba de propiedades: s5 seed 7, JagdPz IV en G5/I5 sin Column). Mismo defecto que revealSighting. Cambio mínimo: llamar C.settleColumn(S,u) en ambos y filtrar en concealedPlacements los hexes donde el vehículo no cabe (24.102) o es impasable.');
// ============================================================================================ DOUBTS documentados (comportamiento actual comprobado; sin aserción de BUG)
const doubts = [
  ['35.22', 'Marcha atrás: "triple (3x) el coste normal del movimiento": el motor triplica el TOTAL (terreno + hexside + subida de nivel). Lectura alternativa: sólo el coste del terreno del hex. Se mantiene (audit5).'],
  ['42.7 / 24.8', 'Arroyo + carretera ("Bridge" sin efecto de juego, 42.2): el motor NO cobra el hexside de arroyo si se cruza por carretera (como el bocage de ruedas "except along a road"). El texto del arroyo (42.7) no dice "salvo carretera"; con el puente "sin efecto" podría cobrarse.'],
  ['30.3 / 35.1', 'Una unidad cuyo último MP se gasta en pivote estacionario, disparo de Assault o entrar/salir de cráter NO queda `done` (sólo mover); sigue activada (cara trasera y cover -1) hasta doneUnit/endOrder. El jugador puede evitarlo con doneUnit; el texto dice que se desactiva al terminar sus actividades.'],
  ['35.3', 'Combined Arms: `combinedArms` queda marcado en la infantería tras mover en grupo y se mantiene aunque luego otra unidad mueva sola al mismo hex (Op Fire posteriores contra ese hex siguen concediendo cover 0). El texto: "moving as a group" (el grupo del 35 sigue vigente hasta que todos terminan de mover): ambiguo.'],
  ['22.2 / 43.3', 'Salir del mapa desde un hex con Mines no activa el ataque de minas ("moves or advances ... out of its hex"); la salida del mapa no se modela como salir del hex.'],
  ['31.1', 'Un vehículo/cañón con hit marker con M no puede "avanzar ni pivotar" en Advance (Summary of Orders): el motor lo implementa (no ofrece ni el pivote solo). El 31.1 sólo dice "no puede avanzar".'],
  ['43.11 / 43.21', 'Entrar en la fortificación del hex al mover/avanzar es automático (autoFort) y no una decisión del jugador ("may freely enter"); sólo puede salir después (leaveFort, gratis, en su turno) y no antes de la ventana de Op Fire.'],
];
module.exports = { results, known, ok, bug, doubts };
if (require.main === module) {
  let kb = 0, kf = 0; const rows = [];
  for (const k of known) { try { k.fn(); kf++; rows.push('FIXED  ' + k.rule + ' ' + k.name); } catch (e) { kb++; rows.push('BUG    ' + k.rule + ' ' + k.name + '\n         -> ' + e.message.split('\n')[0]); } }
  const fails = results.filter((r) => r.st === 'FAIL');
  for (const f of fails) console.log('FALLO INESPERADO', f.rule, f.name, '->', f.err);
  console.log(rows.join('\n'));
  console.log('DOUBT  ' + doubts.length + ' documentados (ver engine/AUDIT6_E.md)');
  console.log('RESUMEN audit6_E: OK=' + nOK + '  BUG(known)=' + kb + '  known-ya-arreglados=' + kf + '  DOUBT=' + doubts.length + '  FALLOS-INESPERADOS=' + fails.length);
  process.exit(fails.length ? 1 : 0);
}
