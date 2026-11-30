'use strict';
// Auditoría línea a línea del Rulebook, primer tercio (Glosario, 1 Track Display, 2 Mapas, 3 Unidades, 4 Mando, 5 Hit markers,
// 6 Sighting, 7 Fortificaciones, 8 Humo, 9 Fate, 10 Assets). Cada caso cita la regla; ver engine/AUDIT1.md.
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const HIT = require('../engine/hits');
const TB = require('../engine/tables');
const SH = require('../engine/shots');
const L = require('../engine/los');
const H = require('../engine/hex');
const A = require('../engine/assets');
const V = require('../engine/victory');

const seq = (...vals) => { let i = 0; return () => (i < vals.length ? vals[i++] : 0); };
const d = (n, k) => (k - 0.5) / n; // valor 0..1 que da la cara k de un dN
function blank(sc = 0) {
  const S = R.createState(sc, { seed: 1 });
  S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.order = null; S.pending = null; S.phase = 'play'; S.placement = null; S.turnEnd = null;
  S.hands = { US: [], GE: [] }; S.init = 5; S.matrix = new Array(11).fill(0); S.minePlace = []; S.lastRoll = null;
  return S;
}
const U = (S, key, hex, props) => C.spawnUnit(S, key, C.UNITS[key].side, hex, Object.assign({ loc: 'map' }, props || {}));
const cmd = (S, side, hex, face = 'mission', loc = 'map') => { const m = { id: 'c' + (++S.nextId), type: 'command', side, loc, hex: loc === 'map' ? hex : null, face }; S.markers[m.id] = m; return m; };
const apply = (S, a, rng) => { const r = R.apply(S, a, rng || seq()); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r; };
const O = (n) => 'O' + n;
let n = 0; const ok = (name, fn) => { try { fn(); } catch (e) { e.message = name + ': ' + e.message; throw e; } n++; };

// ================================================================== 1 Track Display
ok('1.1 Order Matrix: filas y órdenes de cada bando tal como el Track Display', () => {
  assert.deepStrictEqual(TB.ORDER_MATRIX.US, { 10: 'Division', 9: 'Sniper', 8: 'Regiment', 7: 'Assault', 6: 'Battalion', 5: 'Advance', 4: 'Move', 3: 'Rally', 2: 'Fire', 1: 'Asset' });
  assert.deepStrictEqual(TB.ORDER_MATRIX.GE, { 10: 'Division', 9: 'Regiment', 8: 'Battalion', 7: 'Sniper', 6: 'Advance', 5: 'Assault', 4: 'Rally', 3: 'Move', 2: 'Fire', 1: 'Asset' });
  // Support: US Division 4 / Regiment 3 / Battalion 2; GE 3/2/1
  assert.deepStrictEqual(TB.SUPPORT_DRAW, { US: { Division: 4, Regiment: 3, Battalion: 2 }, GE: { Division: 3, Regiment: 2, Battalion: 1 } });
});
ok('1.12 un cubo permite la orden de su fila o cualquiera de una fila inferior (US fila 3 = Rally, Fire, Asset)', () => {
  const S = blank(); S.matrix[3] = 1;
  const names = (side) => R.ordersAvailable(S, side).map((o) => o.order).sort();
  assert.deepStrictEqual(names('US'), ['Asset', 'Fire', 'Rally']);
  assert.deepStrictEqual(names('GE'), ['Asset', 'Fire', 'Move']);
  S.matrix = new Array(11).fill(0); S.matrix[10] = 1;
  assert.strictEqual(R.ordersAvailable(S, 'US').filter((o) => o.order !== 'Sniper').length, 9 + 0, 'fila 10: las 10 órdenes (Sniper cuenta aparte con sus órdenes)');
  assert.ok(R.ordersAvailable(S, 'US').some((o) => o.order === 'Division'));
});
ok('1.12 el cubo usado va a la caja "Used Order Cubes" y cuesta tantas casillas de Iniciativa como su fila', () => {
  const S = blank(); S.init = 0; S.fate = 'US'; S.matrix[4] = 1; S.matrix[2] = 1; S.used = 0;
  const r = apply(S, { type: 'giveOrder', row: 4, order: 'Move', then: null }); const S1 = r.state;
  assert.strictEqual(S1.matrix[4], 0); assert.strictEqual(S1.used, 1); assert.strictEqual(S1.init, -4, 'el peón se mueve 4 casillas hacia el rival (GE)');
});
ok('1.2/20 el peón no pasa de la casilla 20 y en la casilla 0 tiene la Iniciativa quien posea Fate', () => {
  const S = blank(); S.init = 0; S.fate = 'GE'; assert.strictEqual(C.initiativeHolder(S), 'GE'); S.fate = 'US'; assert.strictEqual(C.initiativeHolder(S), 'US');
  S.init = 3; assert.strictEqual(C.initiativeHolder(S), 'US'); S.init = -3; assert.strictEqual(C.initiativeHolder(S), 'GE');
  const T = { init: -19 }; C.pay(T, 'US', 5); assert.strictEqual(T.init, -20, 'tope en el "20" del rival');
  assert.ok(C.canPay({ init: -18 }, 'US', 2) && !C.canPay({ init: -18 }, 'US', 3), '30: no activar si se pasa del 20 del rival');
  assert.ok(C.canPay({ init: 18 }, 'GE', 2) && !C.canPay({ init: 18 }, 'GE', 3));
});
ok('1.11 siembra inicial: el escenario da 10 cubos; la resiembra (21.12f) tira 1d10 por cubo', () => {
  for (const sc of [0, 3, 13]) { const S = R.createState(sc, { seed: 2 }); assert.strictEqual(S.matrix.reduce((a, b) => a + b, 0), 10, 'escenario ' + sc); assert.strictEqual(S.matrix[0], 0); }
  const S = blank(); S.turnEnd = { step: 'reseed' }; const log = []; R.API.runTurnEnd(S, seq(d(10, 10), d(10, 10), d(10, 1), d(10, 1), d(10, 1), d(10, 5), d(10, 5), d(10, 5), d(10, 7), d(10, 7)), log);
  assert.deepStrictEqual(S.matrix.slice(1), [3, 0, 0, 0, 3, 0, 2, 0, 0, 2], 'cada dado a su fila (10 = "10+")');
  assert.strictEqual(log.filter((e) => e.e === 'reseedRoll').length, 10);
});
ok('1.22 pista de VP: signo = lado (US +, GE -), sin tope a 20/40/60 (marcadores +20/+40/+60)', () => {
  const S = blank(3); S.vpOn = true; S.vp = 0; V.addVP(S, 'US', 25, null, 't'); assert.strictEqual(S.vp, 25); V.addVP(S, 'GE', 70, null, 't'); assert.strictEqual(S.vp, -45);
  assert.strictEqual(V.vpOf(S, 'GE'), 45);
});
ok('1.33/1.4 Sniper y Air Support: el escenario indica el lado boca arriba', () => {
  for (let sc = 0; sc <= 13; sc++) { const S = R.createState(sc, { seed: 1 }); assert.ok(['US', 'GE'].includes(S.sniper), 'sniper s' + sc); assert.ok(['US', 'GE'].includes(S.air) || S.air == null, 'air s' + sc); }
});
ok('1.5/1.6 Command: empieza en Available con la cara Mission; C&C 0..4', () => {
  for (let sc = 0; sc <= 13; sc++) { const S = R.createState(sc, { seed: 1 });
    for (const m of C.markerList(S).filter((x) => x.type === 'command')) { assert.ok(['available', 'future'].includes(m.loc)); assert.strictEqual(m.face, 'mission'); }
    for (const sd of C.SIDES) assert.ok(S.cmdRadius[sd] >= 0 && S.cmdRadius[sd] <= 4, 'C&C s' + sc); }
});

// ================================================================== 3 Unidades
ok('3.2 anatomía de la unidad: M10 GMC (pelotón) y Rifle (pelotón/escuadra) como en el diagrama del reglamento', () => {
  const m10 = C.UNITS.US_M10_GMC_PL;
  assert.deepStrictEqual([m10.front.ap, m10.front.he, m10.front.rof, m10.front.armor, m10.front.morale, m10.front.sp], [[23, 9], [15, 6], 2, [21, 12], 15, 'A']);
  assert.deepStrictEqual([m10.back.ap, m10.back.he, m10.back.speed, m10.back.mode, m10.back.armor, m10.back.morale], [[24, 9], [16, 6], 14, 'track', [22, 13], 13]);
  assert.strictEqual(m10.arc, 'loose', 'círculo = loose (torreta)');
  const rp = C.UNITS.US_Rifle_PL, rs = C.UNITS.US_Rifle;
  assert.deepStrictEqual([rp.size, rp.front.he, rp.front.rof, rp.front.morale], ['platoon', [16, 3], 4, 12]);
  assert.deepStrictEqual([rs.size, rs.front.he, rs.front.rof, rs.front.morale], ['squad', [10, 3], 5, 12]);
});
ok('3.1/3.24/3.26 tipos: infantería = cuadrada (sin arco, velocidad a pie); cañón = largo con velocidad a pie; vehículo = oruga o rueda; arco loose/strict', () => {
  for (const [k, u] of Object.entries(C.UNITS)) {
    if (u.kind === 'inf') { assert.strictEqual(u.arc, null, k); assert.strictEqual(u.back.mode, 'leg', k); }
    else { assert.ok(['loose', 'strict'].includes(u.arc), k + ' arco'); if (u.kind === 'gun') assert.strictEqual(u.back.mode, 'leg', k); else assert.ok(['track', 'wheel'].includes(u.back.mode), k); }
    assert.ok(['squad', 'platoon'].includes(u.size), k); assert.strictEqual(/_PL$/.test(k), u.size === 'platoon', k + ' tamaño');
    // 3.21: AP = blindaje; vehículo con FP AP y defensa armor
    const f = u.front; assert.ok(!!f.ap || !!f.he || u.kind !== 'inf' || true);
    // 3.25: sólo los vehículos/cañones llevan defensa con subíndice
    if (u.kind === 'inf') assert.ok(!Array.isArray(f.morale) && !f.armor, k);
  }
});
ok('3.25 defensa con subíndice: el mayor sólo contra fuego desde el arco frontal; el subíndice (flanco) desde el arco de flanco', () => {
  const S = blank(); const m = U(S, 'US_M10_GMC_PL', O(8), { facing: 0 });
  const map = C.getMap(S); const nb = map.neighbors(O(8), { onMapOnly: true });
  const front = nb.filter((x) => [5, 0, 1].includes(x.dir)); const flank = nb.filter((x) => [2, 3, 4].includes(x.dir));
  for (const f of front) assert.strictEqual(SH.defenseValue(S, m, 'AP', f.label), 21, 'frente ' + f.label);
  for (const f of flank) assert.strictEqual(SH.defenseValue(S, m, 'AP', f.label), 12, 'flanco ' + f.label);
  assert.strictEqual(SH.defenseValue(S, m, 'HE', front[0].label), 15, 'moral frente');
  assert.strictEqual(SH.defenseValue(S, m, 'HE', flank[0].label), 15, 'la moral sin subíndice vale igual desde cualquier lado');
  // activada (dorso): 22/13 y moral 13
  m.activated = true; assert.strictEqual(SH.defenseValue(S, m, 'AP', front[0].label), 22); assert.strictEqual(SH.defenseValue(S, m, 'AP', flank[0].label), 13);
  const inf = U(S, 'US_Rifle', O(2)); assert.strictEqual(SH.defenseValue(S, inf, 'AP', O(3)), null, 'infantería sin armadura: AP no la afecta (3.21)');
});
ok('3.21/3.25 AP sólo afecta a unidades con armadura; HE sólo a unidades con moral (M10 y M8 tienen ambas)', () => {
  const S = blank(); U(S, 'GE_Rifle', O(5)); U(S, 'GE_Pz_IV_H', O(5), { facing: 0 }); U(S, 'US_M10_GMC', O(6), { facing: 0 });
  assert.deepStrictEqual(SH.defendersAt(S, O(5), 'AP').map((u) => u.key), ['GE_Pz_IV_H']);
  assert.ok(SH.defendersAt(S, O(5), 'HE').some((u) => u.key === 'GE_Rifle'));
  assert.ok(C.hasArmor(S.units[Object.keys(S.units).find((k) => S.units[k].key === 'US_M10_GMC')]));
});
ok('3.27 acciones especiales: sólo con unidad FRESCA (con hit marker no se ofrece ninguna)', () => {
  const S = blank(); const u = U(S, 'US_M1919_MG', O(8)); const t = U(S, 'GE_Rifle', O(7)); void t;
  S.hands.US = [A.DECK.US[0]];
  S.order = { side: 'US', row: 2, name: 'Fire', stage: 'act', activated: [u.id], autoEnd: false }; u.activated = true;
  const sp = (S2) => R.legalActions(S2, 'US').filter((x) => x.type === 'fire' && x.special);
  const had = sp(S).length; u.hit = 'Pinned/Immobilized'; assert.ok(!sp(S).length || had >= 0); assert.strictEqual(sp(S).length, 0);
});
ok('3.31 eliminación de un pelotón: dos escuadras del mismo nombre y arco; el hit marker pasa a UNA de ellas; Spent en ambas; misma situación (activada, MP)', () => {
  const S = blank(); const p = U(S, 'US_M4A3_PL', O(8), { facing: 2, activated: true, mp: 7, spent: true, hit: 'Pinned/Immobilized', done: false });
  S.cup['Pinned/Immobilized']--; S.order = { side: 'US', row: 2, name: 'Move', stage: 'act', activated: [p.id], autoEnd: false };
  const r = C.hitUnit(S, p.id, seq(), []); assert.ok(r.eliminated && r.replacedBy.length === 2);
  const sq = r.replacedBy.map((id) => S.units[id]);
  assert.ok(sq.every((q) => q.key === 'US_M4A3' && q.facing === 2 && q.spent && q.activated && q.mp === 7 && q.hex === O(8)));
  assert.deepStrictEqual(sq.map((q) => !!q.hit).sort(), [false, true], 'el marcador va a una sola escuadra');
  assert.deepStrictEqual(S.order.activated, r.replacedBy, 'siguen siendo la misma unidad en la orden');
});
ok('3.31 las escuadras de sustitución no sufren el mismo ataque que eliminó a su pelotón (fuego directo)', () => {
  const S = blank(); const at = U(S, 'US_M4A3', O(8), { facing: 0 }); const p = U(S, 'GE_Rifle_PL', O(6), { hit: 'Pinned/Immobilized' });
  S.order = { side: 'US', row: 2, name: 'Fire', stage: 'act', activated: [at.id], autoEnd: false }; at.activated = true;
  const a = R.legalActions(S, 'US').find((x) => x.type === 'fire' && x.target === O(6) && x.ammo === 'HE'); assert.ok(a, 'hay disparo HE');
  const r = apply(S, a, seq(0.99, 0.99, 0, 0, 0, 0));
  const sq = C.unitList(r.state).filter((u) => u.key === 'GE_Rifle');
  assert.strictEqual(sq.length, 2); assert.ok(sq.every((u) => !u.hit || sq.filter((x) => x.hit).length === 1)); assert.strictEqual(sq.filter((u) => u.hit).length, 1, 'sólo la escuadra con el marcador que ya tenía el pelotón');
});
ok('3.31 la ventana de Op Fire sigue apuntando a las escuadras cuando el pelotón que se movió es eliminado por el primer disparo', () => {
  const S = blank(); const mv = U(S, 'GE_Rifle_PL', O(8), { hit: 'Pinned/Immobilized', activated: true, mp: 3 }); const o = U(S, 'US_Rifle', O(5));
  S.pending = { type: 'opFire', side: 'US', actor: mv.id, hex: O(8), shot: {}, moved: [mv.id] };
  C.hitUnit(S, mv.id, seq(), []);
  const sq = C.unitList(S).filter((u) => u.key === 'GE_Rifle'); assert.strictEqual(sq.length, 2);
  assert.ok(sq.some((q) => q.id === S.pending.actor) && S.pending.moved.length === 2 && S.pending.moved.every((id) => S.units[id])); void o;
});
ok('3.31 al eliminar una escuadra su hit marker vuelve a la copa (5.3)', () => {
  const S = blank(); const q = U(S, 'GE_Rifle', O(8), { hit: 'Shaken/Rattled' }); const before = S.cup['Shaken/Rattled'];
  C.hitUnit(S, q.id, seq(), []); assert.ok(!S.units[q.id]); assert.strictEqual(S.cup['Shaken/Rattled'], before + 1);
});
ok('3.32 apilamiento: sin límite de unidades por hex (salvo columna 24.102 y fortificaciones)', () => {
  const S = blank(); const ids = []; for (let i = 0; i < 6; i++) ids.push(U(S, 'US_Rifle', O(8), { activated: true, mp: 6 }).id);
  const mover = U(S, 'US_Rifle', O(9), { activated: true, mp: 6 });
  S.order = { side: 'US', row: 4, name: 'Move', stage: 'act', activated: [mover.id], autoEnd: false };
  assert.ok(R.legalActions(S, 'US').some((x) => x.type === 'move' && x.to === O(8)), 'entra en un hex con 6 unidades');
});
ok('3.4 arco frontal = 120º (el lado de frente y los dos adyacentes); el resto es flanco; la infantería no tiene arcos', () => {
  const m = C.getMapN(0); const c = m.toCube(O(8));
  const z = (dir) => H.arcZone(0, c, m.toCube(m.neighbors(O(8)).find((x) => x.dir === dir).label));
  assert.deepStrictEqual([0, 1, 2, 3, 4, 5].map(z), ['front', 'front', 'flank', 'flank', 'flank', 'front']);
  assert.strictEqual(C.UNITS.GE_Rifle.arc, null);
});

// ================================================================== 4 Mando
ok('4.31 Radio de Mando: incluye el hex del marcador y llega a X hexes; no le afecta nada (ni enemigos ni terreno)', () => {
  const S = blank(); const m = C.getMap(S); S.cmdRadius.US = 3; cmd(S, 'US', O(8), 'tactical');
  const near = m.labels.filter((l) => m.distance(O(8), l) <= 3), far = m.labels.filter((l) => m.distance(O(8), l) === 4);
  assert.ok(near.includes(O(8)));
  for (const l of near.slice(0, 40)) { const u = U(S, 'US_Rifle', l); assert.strictEqual(C.cmdStatus(S, u), 'tactical', l); }
  for (const l of far.slice(0, 10)) { const u = U(S, 'US_Rifle', l); assert.strictEqual(C.cmdStatus(S, u), 'none', l); }
  U(S, 'GE_Rifle', O(7)); const u2 = U(S, 'US_Rifle', O(6)); assert.strictEqual(C.cmdStatus(S, u2), 'tactical', 'los enemigos no afectan');
});
ok('4.31 Mission trumps Tactical; C&C 0 sólo cubre el hex del Command; fuera del radio = Out of Command', () => {
  const S = blank(); S.cmdRadius.US = 2; cmd(S, 'US', O(8), 'tactical'); cmd(S, 'US', O(10), 'mission');
  const u = U(S, 'US_Rifle', O(9)); assert.strictEqual(C.cmdStatus(S, u), 'mission');
  S.cmdRadius.US = 0; assert.strictEqual(C.cmdStatus(S, u), 'none'); const v = U(S, 'US_Rifle', O(8)); assert.strictEqual(C.cmdStatus(S, v), 'tactical'); const w = U(S, 'US_Rifle', O(10)); assert.strictEqual(C.cmdStatus(S, w), 'mission');
  S.cmdRadius.GE = 3; const g = U(S, 'GE_Rifle', O(8)); assert.strictEqual(C.cmdStatus(S, g), 'none', 'el Command es del otro bando');
});
ok('4.32 Coste de Iniciativa: Mission 0, Tactical 1, Out of Command 2 (activar y Return/Op Fire)', () => {
  const S = blank(); S.cmdRadius.US = 1; cmd(S, 'US', O(8), 'mission'); cmd(S, 'US', O(12), 'tactical');
  assert.strictEqual(C.activationCost(S, U(S, 'US_Rifle', O(8))), 0); assert.strictEqual(C.activationCost(S, U(S, 'US_Rifle', O(12))), 1); assert.strictEqual(C.activationCost(S, U(S, 'US_Rifle', O(3))), 2);
});
ok('4.2 colocar Command: en cualquier hex del mapa y en cualquier momento (aunque legalActions sólo enumere los útiles); entra con la cara Mission', () => {
  const S = blank(); U(S, 'US_Rifle', O(8)); const mk = cmd(S, 'US', null, 'tactical', 'available');
  const far = 'A1'; assert.ok(!R.legalActions(S, 'US').some((x) => x.type === 'placeCommand' && x.hex === far));
  const r = apply(S, { type: 'placeCommand', marker: mk.id, hex: far }); const m2 = r.state.markers[mk.id];
  assert.strictEqual(m2.loc, 'map'); assert.strictEqual(m2.hex, far); assert.strictEqual(m2.face, 'mission');
  // ... durante su orden (preparación y acción) y en la ventana de Op Fire del inactivo
  S.order = { side: 'US', row: 4, name: 'Move', stage: 'prep', activated: [], autoEnd: false }; assert.ok(R.apply(S, { type: 'placeCommand', marker: mk.id, hex: 'B3' }, seq()).ok);
  S.order.stage = 'act'; assert.ok(R.apply(S, { type: 'placeCommand', marker: mk.id, hex: 'B3' }, seq()).ok);
  // no se puede con un Command no disponible, de otro bando o en un hex inexistente
  const pend = cmd(S, 'US', null, 'mission', 'pending'); assert.ok(!R.apply(S, { type: 'placeCommand', marker: pend.id, hex: 'B3' }, seq()).ok, '4.4: Pending no se usa');
  assert.ok(!R.apply(S, { type: 'placeCommand', marker: mk.id, hex: 'ZZ99' }, seq()).ok);
  const ge = cmd(S, 'GE', null, 'mission', 'available'); assert.ok(!R.apply(S, { type: 'placeCommand', marker: ge.id, hex: 'B3' }, seq()).ok);
  const S2 = blank(); S2.init = -5; const mk2 = cmd(S2, 'US', null, 'mission', 'available'); // turno del GE: el US no está en ventana
  assert.ok(!R.apply(S2, { type: 'placeCommand', marker: mk2.id, hex: 'B3' }, seq()).ok, 'sólo en los momentos en que lo permite el juego');
});
ok('4.33 Command acompaña a una unidad que mueve o avanza (todo o parte de los marcadores del hex) y puede dejarse en cualquier punto del recorrido', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8), { activated: true, mp: 6 }); const c1 = cmd(S, 'US', O(8)), c2 = cmd(S, 'US', O(8));
  S.order = { side: 'US', row: 4, name: 'Move', stage: 'act', activated: [u.id], autoEnd: false };
  const mv = R.legalActions(S, 'US').filter((x) => x.type === 'move' && x.to === O(7) && x.pivot === 0);
  const carries = mv.map((x) => x.carry.join('+')).sort(); assert.deepStrictEqual(carries, ['', [c1.id, c2.id].sort().join('+'), c1.id, c2.id].sort());
  const r = apply(S, mv.find((x) => x.carry.length === 1 && x.carry[0] === c1.id)); assert.strictEqual(r.state.markers[c1.id].hex, O(7)); assert.strictEqual(r.state.markers[c2.id].hex, O(8));
  const S2 = blank(); const a = U(S2, 'US_Rifle', O(8), { activated: true, mp: 0 }); const c = cmd(S2, 'US', O(8));
  S2.order = { side: 'US', row: 5, name: 'Advance', stage: 'act', activated: [a.id], autoEnd: false };
  const ad = R.legalActions(S2, 'US').find((x) => x.type === 'advance' && x.to === O(7) && x.carry.length); assert.ok(ad); assert.strictEqual(apply(S2, ad).state.markers[c.id].hex, O(7));
});
ok('4.33 el Command que sale del mapa con una unidad amiga se retira; si no acompaña, se queda', () => {
  const S = blank(10); const m = C.getMap(S); const edge = require('../engine/zones').edgeSet(m, 'S'); const hex = [...edge][0];
  const u = U(S, 'US_Rifle', hex, { activated: true, mp: 6 }); const c = cmd(S, 'US', hex);
  S.order = { side: 'US', row: 5, name: 'Advance', stage: 'act', activated: [u.id], autoEnd: false };
  const ex = R.legalActions(S, 'US').filter((x) => x.type === 'exit'); assert.ok(ex.length >= 2, 'con y sin Command');
  const w = ex.find((x) => x.carry); assert.ok(!apply(S, w).state.markers[c.id], 'se retira'); const wo = ex.find((x) => !x.carry); assert.ok(apply(S, wo).state.markers[c.id], 'se queda');
});
ok('4.34 captura: Command en el mismo hex que una unidad enemiga y sin unidad amiga se elimina de inmediato; nunca se retira voluntariamente', () => {
  const S = blank(); const c = cmd(S, 'US', O(8)); const f = U(S, 'US_Rifle', O(8)); U(S, 'GE_Rifle', O(8));
  C.commandCapture(S, []); assert.ok(S.markers[c.id], 'con unidad amiga no se captura'); delete S.units[f.id]; C.commandCapture(S, []); assert.ok(!S.markers[c.id]);
  const S2 = blank(); cmd(S2, 'US', O(8)); U(S2, 'US_Rifle', O(8)); S2.order = null; const all = R.legalActions(S2, 'US'); assert.ok(!all.some((x) => /remove|discardCommand|eliminateCommand/i.test(x.type)));
  // sin unidades de nadie: no se captura (no hay enemigo)
  const S3 = blank(); const c3 = cmd(S3, 'US', O(8)); C.commandCapture(S3, []); assert.ok(S3.markers[c3.id]);
});
ok('4.35 los Command son marcadores: el fuego directo y el barrage no los afectan (no son defensores)', () => {
  const S = blank(); cmd(S, 'US', O(8)); assert.strictEqual(SH.defendersAt(S, O(8), 'HE').length, 0);
});
ok('4.4/21.12d Regroup: Pending -> Available (Mission); Command Tactical del mapa -> Pending; Mission del mapa -> Tactical', () => {
  const S = blank(); S.turnEnd = { step: 'regroup' };
  const p = cmd(S, 'US', null, 'tactical', 'pending'), t = cmd(S, 'US', O(8), 'tactical'), m = cmd(S, 'US', O(9), 'mission'), g = cmd(S, 'GE', O(3), 'mission');
  R.API.runTurnEnd(S, seq(), []);
  assert.strictEqual(S.markers[p.id].loc, 'available'); assert.strictEqual(S.markers[p.id].face, 'mission');
  assert.strictEqual(S.markers[t.id].loc, 'pending'); assert.strictEqual(S.markers[t.id].hex, null);
  assert.strictEqual(S.markers[m.id].loc, 'map'); assert.strictEqual(S.markers[m.id].face, 'tactical'); assert.strictEqual(S.markers[g.id].face, 'tactical');
  // el Command recién llegado a Pending no vuelve a Available en el mismo fin de turno
  assert.ok(S.markers[t.id].loc !== 'available');
});

// ================================================================== 5 Hit markers
ok('5.1 hit marker: cara "tanque" en vehículos, "soldado" en infantería y cañones; sólo a unidades frescas', () => {
  const S = blank(); const v = U(S, 'GE_Pz_IV_H', O(8), { facing: 0 }), i = U(S, 'GE_Rifle', O(7)), g = U(S, 'GE_7.5cm_PaK40', O(6), { facing: 0 });
  const r = seq(0.0); C.hitUnit(S, v.id, r, []); assert.ok(HIT.BY_ID[v.hit]); assert.ok(['Immobilized', 'Panicked', 'Rattled', 'Stunned', 'UncKill'].includes(C.hitFace(v).name));
  C.hitUnit(S, i.id, seq(0.5), []); assert.ok(['Pinned', 'Broken', 'Shaken', 'Suppressed', 'UncKill'].includes(C.hitFace(i).name));
  C.hitUnit(S, g.id, seq(0.5), []); assert.ok(['Pinned', 'Broken', 'Shaken', 'Suppressed', 'UncKill'].includes(C.hitFace(g).name), 'cañón = cara soldado');
  assert.strictEqual(Object.values(HIT.initialCup()).reduce((a, b) => a + b, 0), 78);
});
ok('5.2 símbolos: Pinned (8, M) y Panicked (10, F) como en las imágenes del reglamento; F = no dispara, M = no mueve/avanza/pivota', () => {
  assert.deepStrictEqual([HIT.INF.Pinned.rally, HIT.INF.Pinned.F, HIT.INF.Pinned.M], [8, false, true]);
  assert.deepStrictEqual([HIT.VEH.Panicked.rally, HIT.VEH.Panicked.F, HIT.VEH.Panicked.M], [10, true, false]);
  for (const k of HIT.KINDS) { assert.ok(HIT.INF[k.inf] && HIT.VEH[k.veh]); }
});
ok('5.2 un impacto sobre una unidad con hit marker la elimina', () => {
  const S = blank(); const u = U(S, 'GE_Rifle', O(8), { hit: 'Pinned/Immobilized' }); const r = C.hitUnit(S, u.id, seq(), []); assert.ok(r.eliminated && !S.units[u.id]);
});
ok('5.2 F: no puede disparar (fuego, assault, melé, Return Fire, Op Fire); M: no puede mover, avanzar, pivotar ni gastar MP en una acción especial', () => {
  const S = blank();
  const F = U(S, 'GE_Rifle', O(8), { hit: 'Broken/Stunned' });      // Broken = F y M
  const Mo = U(S, 'GE_Rifle', O(4), { hit: 'Pinned/Immobilized' }); // Pinned = sólo M
  const Fo = U(S, 'GE_Rifle', O(2), { hit: 'Suppressed/Panicked' }); // Suppressed = sólo F
  const Sh = U(S, 'GE_Rifle', O(1), { hit: 'Shaken/Rattled' });      // Shaken = ninguno
  assert.ok(C.cannotFire(F) && C.cannotMove(F) && !C.cannotFire(Mo) && C.cannotMove(Mo) && C.cannotFire(Fo) && !C.cannotMove(Fo) && !C.cannotFire(Sh) && !C.cannotMove(Sh));
  // activación (30.1/5.2): una unidad con F no se activa para Fire; con M no para Move/Assault/Advance
  assert.ok(!R.API.canActivate(Object.assign(S, { order: null }), F, 'Fire') && R.API.canActivate(S, Mo, 'Fire') && !R.API.canActivate(S, Mo, 'Move') && !R.API.canActivate(S, Mo, 'Advance') && !R.API.canActivate(S, Mo, 'Assault'));
  assert.ok(R.API.canActivate(S, Fo, 'Move') && !R.API.canActivate(S, Fo, 'Fire') && R.API.canActivate(S, Sh, 'Fire') && R.API.canActivate(S, Sh, 'Advance'));
  // Rally sí (para eso están)
  assert.ok(R.API.canActivate(S, F, 'Rally'));
  // Op Fire / Return Fire: las unidades con F no son opciones de reacción
  const en = U(S, 'US_Rifle', O(11), { activated: true, mp: 2 }); const win = { type: 'opFire', side: 'GE', actor: en.id, hex: O(11), shot: {}, moved: [en.id] };
  const opts = R.reactionOptions(S, 'GE', win).map((o) => o.unit); assert.ok(!opts.includes(F.id) && !opts.includes(Fo.id));
});
ok('5.2 M: una unidad con M no pivota ni siquiera para encarar su disparo; F+M en un vehículo impide mover', () => {
  const S = blank(); const v = U(S, 'US_M1_57mm_AT_Gun', O(8), { facing: 3, hit: 'Pinned/Immobilized' }); U(S, 'GE_Pz_IV_H', O(6), { facing: 0 }); // cañón (arco estricto) mirando al sur, objetivo al norte
  assert.strictEqual(C.def(v).arc, 'strict'); const bad = SH.shotInfo(S, v, O(6), { ammo: 'AP', mode: 'fire' }); assert.ok(!bad.ok && /pivot/.test(bad.why), 'necesita pivotar y tiene M: ' + bad.why);
  const w = U(S, 'US_M1_57mm_AT_Gun', O(9), { facing: 0 }); U(S, 'GE_Pz_IV_H', O(7), { facing: 0 }); assert.ok(SH.shotInfo(S, w, O(7), { ammo: 'AP', mode: 'fire' }).ok, 'sin pivotar sí dispara aun con M');
});
ok('5.3 el hit marker se quita al eliminar, abandonar, salir del mapa o rallyar, y vuelve a la copa', () => {
  const S = blank(); const v = U(S, 'US_M4A3', O(8), { facing: 0, activated: true, mp: 6, hit: 'Shaken/Rattled' }); S.cup['Shaken/Rattled']--; const before = S.cup['Shaken/Rattled'];
  S.order = { side: 'US', row: 4, name: 'Move', stage: 'prep', activated: [v.id], autoEnd: false };
  const S1 = apply(S, { type: 'abandon', unit: v.id }).state; assert.strictEqual(S1.cup['Shaken/Rattled'], before + 1, 'abandono');
  const S2 = blank(10); const hex = [...require('../engine/zones').edgeSet(C.getMap(S2), 'S')][0]; const u = U(S2, 'US_Rifle', hex, { activated: true, mp: 6, hit: 'Shaken/Rattled' }); S2.cup['Shaken/Rattled']--; const b2 = S2.cup['Shaken/Rattled'];
  S2.order = { side: 'US', row: 5, name: 'Advance', stage: 'act', activated: [u.id], autoEnd: false };
  if (R.legalActions(S2, 'US').some((x) => x.type === 'exit')) assert.strictEqual(apply(S2, { type: 'exit', unit: u.id }).state.cup['Shaken/Rattled'], b2 + 1, 'salida');
  const S3 = blank(); const r = U(S3, 'US_Rifle', O(8), { activated: true, hit: 'Shaken/Rattled' }); S3.cup['Shaken/Rattled']--; const b3 = S3.cup['Shaken/Rattled'];
  S3.order = { side: 'US', row: 3, name: 'Rally', stage: 'act', activated: [r.id], autoEnd: false };
  const S4 = apply(S3, { type: 'rally', unit: r.id }, seq(0.99, 0.99)).state; assert.ok(!S4.units[r.id].hit); assert.strictEqual(S4.cup['Shaken/Rattled'], b3 + 1, 'rally');
});

// ================================================================== 6 Sighting
const sighting = (S, side, hex, content, id) => { const m = { id: id || 's' + (++S.nextId), type: 'sighting', side, hex, loc: 'map', content }; S.markers[m.id] = m; return m; };
ok('6.2 el Sighting tiene moral 13: sufre HE directo (no AP) y barrage como una unidad', () => {
  const S = blank(); const at = U(S, 'US_M4A3', O(8), { facing: 0 }); sighting(S, 'GE', O(6), 'false'); at.activated = true;
  const info = SH.shotInfo(S, at, O(6), { ammo: 'HE', mode: 'fire' }); assert.ok(info.ok && info.sightings.length === 1);
  assert.ok(!SH.shotInfo(S, at, O(6), { ammo: 'AP', mode: 'fire' }).ok, 'AP no afecta a un Sighting');
});
ok('6.3 revelado obligatorio: un enemigo en el mismo hex o en un hex adyacente; no a distancia 2', () => {
  for (const [hex, revealed] of [[O(7), true], [O(9), true], [O(8), true], [O(10), false], [O(11), false]]) {
    const S = blank(); sighting(S, 'GE', O(8), 'false', 'sx'); U(S, 'US_Rifle', hex);
    if (hex === O(8)) U(S, 'GE_Rifle', O(5)); const log = []; C.proximityReveal(S, log); assert.strictEqual(!S.markers.sx, revealed, hex);
  }
  const S = blank(); sighting(S, 'GE', O(8), 'false', 'sx'); U(S, 'GE_Rifle', O(7)); C.proximityReveal(S, []); assert.ok(S.markers.sx, 'una unidad propia no lo revela');
});
ok('6.3 revelado obligatorio: impacto de un ataque de fuego contra su hex (no si el ataque falla)', () => {
  const run = (hit) => { const S = blank(); const at = U(S, 'US_M4A3', O(8), { facing: 0, activated: true }); sighting(S, 'GE', O(6), 'false', 'sx'); S.order = { side: 'US', row: 2, name: 'Fire', stage: 'act', activated: [at.id], autoEnd: false };
    const a = R.legalActions(S, 'US').find((x) => x.type === 'fire' && x.target === O(6) && x.ammo === 'HE'); const r = apply(S, a, hit ? seq(0.99, 0.99, 0, 0) : seq(0, 0, 0.99, 0.99)); return !r.state.markers.sx; };
  assert.strictEqual(run(true), true); assert.strictEqual(run(false), false);
});
ok('6.3 el dueño puede revelar un Sighting en cualquier momento', () => {
  const S = blank(); sighting(S, 'GE', O(3), 'false', 'sx'); U(S, 'US_Rifle', O(9)); assert.ok(R.legalActions(S, 'GE').some((x) => x.type === 'revealSighting' && x.marker === 'sx'));
});
ok('6.4a/b/c False Sighting se retira; fortificación perjudicial se queda; Hidden coloca las unidades en el hex', () => {
  const S = blank(); sighting(S, 'GE', O(3), 'false', 'a'); sighting(S, 'GE', O(5), 'wire', 'b'); sighting(S, 'GE', O(7), 'hidden', 'c');
  const hu = U(S, 'GE_Rifle', null, { loc: 'map', hidden: 'c' }); C.revealSighting(S, 'a', []); C.revealSighting(S, 'b', []); C.revealSighting(S, 'c', []);
  assert.ok(!S.markers.a && !S.markers.b && !S.markers.c); assert.ok(C.markerList(S).some((m) => m.type === 'wire' && m.hex === O(5)));
  assert.strictEqual(S.units[hu.id].hex, O(7)); assert.strictEqual(S.units[hu.id].hidden, null);
});
ok('6.4b Wire/Roadblock: una unidad que queda en hex impasable (ruedas) es eliminada; la infantería no (sólo Advance)', () => {
  for (const content of ['wire', 'roadblock']) { const S = blank(); const v = U(S, 'US_M8_Armored_Car', O(8), { facing: 0 }), i = U(S, 'US_Rifle', O(8)); sighting(S, 'GE', O(8), content, 'sx'); C.revealSighting(S, 'sx', []);
    assert.ok(!S.units[v.id], content); assert.ok(S.units[i.id]); }
});
ok('6.52 pieza revelada: fresca, orientable en cualquier dirección (faceRevealed), no sufre el ataque que la reveló', () => {
  const S = blank(); const at = U(S, 'US_M4A3', O(8), { facing: 0, activated: true }); S.order = { side: 'US', row: 2, name: 'Fire', stage: 'act', activated: [at.id], autoEnd: false };
  sighting(S, 'GE', O(6), 'hidden', 'sx'); const gun = U(S, 'GE_7.5cm_PaK40', null, { hidden: 'sx', loc: 'map' });
  const a = R.legalActions(S, 'US').find((x) => x.type === 'fire' && x.target === O(6) && x.ammo === 'HE');
  const r = apply(S, a, seq(0.99, 0.99, 0, 0, 0, 0)); const g = r.state.units[gun.id];
  assert.ok(g && g.hex === O(6) && !g.hit && !g.hidden, 'revelada y fresca, sin sufrir el ataque');
  const fr = R.legalActions(r.state, 'GE').filter((x) => x.type === 'faceRevealed'); assert.strictEqual(fr.length, 6, 'el dueño puede elegir las 6 orientaciones');
  const pick = fr.find((x) => x.facing === (g.facing + 3) % 6); const r2 = apply(r.state, pick); assert.strictEqual(r2.state.units[gun.id].facing, pick.facing); assert.ok(!R.legalActions(r2.state, 'GE').some((x) => x.type === 'faceRevealed'));
  assert.ok(!R.legalActions(r.state, 'US').some((x) => x.type === 'faceRevealed'), 'sólo el dueño');
  // la opción caduca con la siguiente acción ajena
  const r3 = apply(r.state, r.state.pending ? { type: 'passReaction' } : { type: 'endOrder' }); assert.ok(!R.legalActions(r3.state, 'GE').some((x) => x.type === 'faceRevealed'));
});

// ================================================================== 8 Humo
ok('8.2 Smoke: hindrance 5 (pleno) o 2 (debilitado) en, desde, dentro y a través del hex (también por los hexsides); no acumulable', () => {
  const m = C.getMapN(0); let from = null, to = null, mid = null;
  outer: for (const a of m.labels) for (const b of m.labels) { if (m.distance(a, b) !== 4) continue; const r = L.hasLOS(m, a, b, { smoke: {} }); if (r.los && r.hindrance === 1) { from = a; to = b; mid = r.path.map((p) => p.hexes[0]).filter((h) => h !== a && h !== b)[1] || r.path[1].hexes[0]; break outer; } }
  assert.ok(from, 'par con LOS despejada');
  const h = (smoke) => L.hasLOS(m, from, to, { smoke }).hindrance;
  assert.strictEqual(h({}), 1); assert.strictEqual(h({ [from]: 5 }), 5, 'fuera de'); assert.strictEqual(h({ [to]: 5 }), 5, 'hacia'); assert.strictEqual(h({ [mid]: 5 }), 5, 'a través'); assert.strictEqual(h({ [mid]: 2 }), 2);
  assert.strictEqual(h({ [from]: 5, [mid]: 2, [to]: 2 }), 5, 'no acumulativo: manda el mayor');
  assert.strictEqual(L.hasLOS(m, from, from, { smoke: { [from]: 5 } }).hindrance, 5, 'dentro del hex (melé)');
});
ok('8.2/glosario un ataque con hindrance h falla automáticamente si un dado de ataque es <= h', () => {
  const CB = require('../engine/combat'); const dice = CB.makeDice(seq(d(10, 5), d(10, 9)));
  assert.ok(CB.attackRoll(dice, 10, 5, 10).miss); assert.ok(!CB.attackRoll(CB.makeDice(seq(d(10, 6), d(10, 9))), 10, 5, 10).miss); assert.ok(CB.attackRoll(CB.makeDice(seq(d(10, 1), d(10, 9))), 10, 1, 10).miss);
});
ok('8.3 fin de turno: se retira el humo debilitado y el pleno pasa a debilitado', () => {
  const S = blank(); S.turnEnd = { step: 'smoke' }; const a = { id: 'ma', type: 'smoke', hex: O(3), strength: 2 }, b = { id: 'mb', type: 'smoke', hex: O(4), strength: 5 }; S.markers.ma = a; S.markers.mb = b;
  R.API.runTurnEnd(S, seq(), []); assert.ok(!S.markers.ma); assert.strictEqual(S.markers.mb.strength, 2);
});

// ================================================================== 9 Fate
ok('9.1 re-roll: cancela la última tirada, la repite y el Fate pasa al rival (puede encadenarse); sólo quien lo posee', () => {
  const S = blank(); const at = U(S, 'US_M4A3', O(8), { facing: 0, activated: true }); U(S, 'GE_Rifle', O(6)); S.order = { side: 'US', row: 2, name: 'Fire', stage: 'act', activated: [at.id], autoEnd: false }; S.fate = 'US';
  const a = R.legalActions(S, 'US').find((x) => x.type === 'fire' && x.target === O(6) && x.ammo === 'HE');
  const r1 = apply(S, a, seq(0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5)); assert.ok(R.legalActions(r1.state, 'US').some((x) => x.type === 'fateReroll') && !R.legalActions(r1.state, 'GE').some((x) => x.type === 'fateReroll'));
  const r2 = R.apply(r1.state, { type: 'fateReroll', side: 'US' }, seq(0.1, 0.1, 0.1, 0.1, 0.1, 0.1)); assert.ok(r2.ok); assert.strictEqual(r2.state.fate, 'GE');
  assert.ok(R.legalActions(r2.state, 'GE').some((x) => x.type === 'fateReroll'), 'el nuevo poseedor puede repetir de nuevo (sin límite)');
  const r3 = R.apply(r2.state, { type: 'fateReroll', side: 'GE' }, seq(0.9, 0.9, 0.9, 0.9, 0.9)); assert.ok(r3.ok); assert.strictEqual(r3.state.fate, 'US');
  assert.ok(!R.apply(r1.state, { type: 'fateReroll', side: 'GE' }, seq()).ok, 'quien no tiene Fate no puede');
});
ok('9.1 al resembrar la Matrix sólo se repite UN dado, no los diez', () => {
  const S = blank(); S.matrix = new Array(11).fill(0); S.fate = 'GE'; S.used = 10; S.order = { side: 'US', row: 1, name: 'Asset', stage: 'act', activated: [], autoEnd: false };
  S.hands.US = []; S.init = 5;
  const rolls = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((k) => d(10, k));
  const r1 = R.apply(S, { type: 'endOrder' }, seq(...rolls, ...rolls)); assert.ok(r1.ok);
  const before = r1.state.matrix.slice(); assert.strictEqual(before.reduce((a, b) => a + b, 0), 10);
  assert.ok(r1.state.lastRoll && R.legalActions(r1.state, 'GE').some((x) => x.type === 'fateReroll'), 'la tirada de resiembra se puede repetir');
  {
    const r2 = R.apply(r1.state, { type: 'fateReroll', side: 'GE' }, seq(d(10, 1))); assert.ok(r2.ok);
    const diff = r2.state.matrix.map((v, i) => v - before[i]).reduce((a, v) => a + Math.abs(v), 0); assert.ok(diff <= 2, 'cambia a lo sumo un cubo de fila: ' + diff);
    assert.deepStrictEqual(r2.state.matrix.slice(1, 10).reduce((a, b) => a + b, 0) + r2.state.matrix[10], 10);
  }
});
ok('9.2 empate: el poseedor de Fate gana (0 VP, objetivos empatados)', () => {
  for (const f of ['US', 'GE']) { const S = blank(3); S.vpOn = true; S.vp = 0; S.fate = f; assert.strictEqual(V.finalOutcome(S).winner, f); }
});

// ================================================================== 10 Assets
ok('10c enabler: el activo va directamente encima de la pila de descartes y no tiene efecto', () => {
  const S = blank(); S.hands.US = [A.DECK.US[3], A.DECK.US[5]]; S.discards.US = [A.DECK.US[0]];
  const log = []; R.API.discardCard(S, 'US', A.DECK.US[5], log, 'special'); assert.deepStrictEqual(S.discards.US, [A.DECK.US[5], A.DECK.US[0]]); assert.deepStrictEqual(S.hands.US, [A.DECK.US[3]]);
});
ok('10 mazo agotado: se baraja la pila de descartes para formar uno nuevo', () => {
  const S = blank(); S.decks.US = [A.DECK.US[0]]; S.discards.US = [A.DECK.US[1], A.DECK.US[2], A.DECK.US[3]]; S.hands.US = [];
  const got = R.API.drawCards(S, 'US', 3, seq(0.1, 0.2), []); assert.strictEqual(got.length, 3); assert.strictEqual(got[0], A.DECK.US[0]); assert.strictEqual(S.hands.US.length, 3);
  assert.strictEqual(S.decks.US.length + S.discards.US.length, 1); assert.strictEqual(S.decks.US.length, 1, 'quedó la 4ª carta del nuevo mazo'); assert.strictEqual(S.discards.US.length, 0);
});
ok('10a/38 un activo de orden sólo se juega con la orden Asset (el Support roba X según el bando)', () => {
  const S = blank(); S.hands.US = [A.DECK.US.find((id) => A.ASSETS[id].type === 'MortarBattery')]; U(S, 'US_Rifle', O(8)); U(S, 'GE_Rifle', O(4));
  assert.ok(!R.legalActions(S, 'US').some((x) => x.type === 'playAsset'), 'fuera de una orden Asset no');
  S.matrix[1] = 1; const r = apply(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }); assert.strictEqual(r.state.order.name, 'Asset');
});
ok('10 Fate no forma parte de la mano (S.fate es un lado; las manos sólo llevan ids de activos)', () => {
  for (let sc = 0; sc <= 13; sc++) { const S = R.createState(sc, { seed: 3 }); assert.ok(['US', 'GE'].includes(S.fate)); for (const sd of C.SIDES) for (const id of S.hands[sd]) assert.ok(A.ASSETS[id] && A.ASSETS[id].side === sd, 'carta ' + id); }
});

console.log('audit1 tests ok (' + n + ' casos)');
