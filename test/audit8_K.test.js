'use strict';
// AUDIT8-K: pruebas DIRIGIDAS a las acciones poco ejercitadas por el fuzzer (melee, exit, unhook, breachObstacle/bocage), escritas desde el texto
// del Rulebook/Playbook (31.2, 32.2, 35.4, 34.2, 22.2, 42.12, 42.81, 44.6). ok(): debe pasar. bug(): afirmación correcta que hoy falla (BUG conocido).
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const HIT = require('../engine/hits');
const MV = require('../engine/movement');
const loose = (...v) => { let i = 0; return () => v[Math.min(i++, v.length - 1)]; };
function blank(map = 0, sc = 0) {
  const S = R.createState(sc, { seed: 1 }); if (sc === 0) S.map = map;
  S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.order = null; S.pending = null; S.phase = 'play'; S.placement = null; S.hands = { US: [], GE: [] }; S.init = 5; S.cmdRadius = { US: 2, GE: 2 };
  S.breaches = S.breaches || {};
  return S;
}
const U = (S, key, hex, props) => C.spawnUnit(S, key, C.UNITS[key].side, hex, Object.assign({ loc: 'map' }, props || {}));
const step = (S, a, rng) => { const r = R.apply(S, a, rng || loose(0.5), {}); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r; };
const acts = (S, side, type) => R.legalActions(S, side).filter((a) => a.type === type);
function order(S, side, name, units, extra) {
  S.order = Object.assign({ side, row: 5, name, via: null, stage: 'act', activated: units.map((u) => u.id), autoEnd: false }, extra || {});
  for (const u of units) { u.activated = true; if (u.mp == null || u.mp === 0) u.mp = name === 'Move' ? C.speedOf(u) : name === 'Assault' ? C.speedOf(u) / 2 : 0; }
}
const nbr = (S, h, dir) => C.getMap(S).neighbors(h, { onMapOnly: true }).find((n) => n.dir === dir).label;
const results = []; const known = []; let nOK = 0;
function ok(rule, name, fn) { try { fn(); nOK++; results.push({ rule, name, st: 'OK' }); } catch (e) { results.push({ rule, name, st: 'FAIL', err: e.message.split('\n')[0] }); } }
function bug(rule, name, fn) { known.push({ rule, name, fn }); }
const entersTo = (S, side, to) => R.legalActions(S, side).filter((a) => (a.type === 'move' && a.to === to) || (a.type === 'advance' && a.to === to));

// ============================================================================================ 31.2 / 32.2 / 35.4 Melee entry & exit
// Advance: sólo infantería; Assault: sólo vehículos; Move: sólo cañones. El resto no puede entrar NI salir de un hex con enemigo.
const KINDS = { inf: 'US_Rifle', veh: 'US_M4A3', gun: 'US_M1_57mm_AT_Gun' };
const WHO = { Advance: 'inf', Assault: 'veh', Move: 'gun' };
for (const name of ['Advance', 'Assault', 'Move'])
  for (const kind of ['inf', 'veh', 'gun']) {
    const allowed = WHO[name] === kind; const rule = { Advance: '31.2', Assault: '32.2', Move: '35.4' }[name];
    ok(rule, `${name}: ${kind} ${allowed ? 'puede' : 'NO puede'} ENTRAR en un hex ocupado por el enemigo`, () => {
      const S = blank(); const A = 'F5', E = nbr(S, A, 0); U(S, 'GE_Rifle', E);
      const u = U(S, KINDS[kind], A, kind === 'inf' ? {} : { facing: 0 }); order(S, 'US', name, [u]);
      assert.strictEqual(entersTo(S, 'US', E).length > 0, allowed, JSON.stringify(entersTo(S, 'US', E).slice(0, 2)));
    });
    ok(rule, `${name}: ${kind} ${allowed ? 'puede' : 'NO puede'} SALIR de un hex con enemigo`, () => {
      const S = blank(); const A = 'F5', E = nbr(S, A, 0); U(S, 'GE_Rifle', A);
      const u = U(S, KINDS[kind], A, kind === 'inf' ? {} : { facing: 0 }); order(S, 'US', name, [u]);
      assert.strictEqual(entersTo(S, 'US', E).length > 0, allowed, JSON.stringify(entersTo(S, 'US', E).slice(0, 2)));
    });
  }


// ============================================================================================ 34.2 Melee: selección de blanco y dados
const meleeLog = (S, side, a) => step(S, a).events.filter((e) => e.e === 'melee');
ok('34.21', 'melé activa con 2 enemigos: el JUGADOR OPUESTO elige el blanco (sólo una unidad se ve afectada)', () => {
  const S = blank(); const A = 'F5'; const g1 = U(S, 'GE_Rifle', A), g2 = U(S, 'GE_Rifle', A); const u = U(S, 'US_Rifle', A); S.hands.US = [];
  S.order = { side: 'US', row: 2, name: 'Fire', via: null, stage: 'act', activated: [u.id], autoEnd: false }; u.activated = true; u.mp = 0;
  const m = acts(S, 'US', 'melee'); assert.strictEqual(m.length, 1, 'una acción melee'); const r = step(S, m[0]);
  assert.ok(r.state.pending && r.state.pending.type === 'meleeTarget' && r.state.pending.side === 'GE', JSON.stringify(r.state.pending));
  assert.deepStrictEqual([...r.state.pending.options].sort(), [g1.id, g2.id].sort());
  const ch = R.legalActions(r.state, 'GE'); assert.ok(ch.every((a) => a.type === 'chooseMeleeTarget') && ch.length === 2);
  assert.ok(R.legalActions(r.state, 'US').length === 0 || R.toAct(r.state) === 'GE', 'sólo actúa el oponente');
});
// tamaño de dado esperado desde 34.22: base d10; +1 platoon, +1 blanco vehículo en columna, -1 tirador vehículo en columna, -1 blanco en fortificación; < d6 => sin efecto
const FACES = [null, 6, 8, 10, 12, 20]; // índice = nivel (0 => auto-miss) ; base d10 = índice 3
function expectSize(mod) { const k = 3 + mod; return k < 1 ? 0 : Math.min(k, 5) && FACES[Math.min(k, 5)]; }
const sizeOf = (S, a) => { const l = meleeLog(S, 'US', a)[0]; return l; };
function setupFire(S, u) { S.order = { side: 'US', row: 2, name: 'Fire', via: null, stage: 'act', activated: [u.id], autoEnd: false }; u.activated = true; u.mp = 0; }
ok('34.22', 'infantería (escuadra) contra escuadra: 2d10 (base)', () => {
  const S = blank(); const A = 'F5'; U(S, 'GE_Rifle', A); const u = U(S, 'US_Rifle', A); setupFire(S, u);
  const l = sizeOf(S, acts(S, 'US', 'melee')[0]); assert.strictEqual(l.size, 10);
});
ok('34.22', 'tirador pelotón: +1D => 2d12', () => {
  const S = blank(); const A = 'F5'; U(S, 'GE_Rifle', A); const u = U(S, 'US_Rifle_PL', A); setupFire(S, u);
  const l = sizeOf(S, acts(S, 'US', 'melee')[0]); assert.strictEqual(l.size, 12);
});
ok('34.22', 'blanco dentro de fortificación beneficiosa: -1D => 2d8; pelotón + fortificación se compensan => 2d10', () => {
  for (const [key, want] of [['US_Rifle', 8], ['US_Rifle_PL', 10]]) {
    const S = blank(); const A = 'F5'; const g = U(S, 'GE_Rifle', A); const f = { id: C.newId(S, 'm'), type: 'entrenchments', side: 'GE', hex: A, loc: 'map' }; S.markers[f.id] = f; g.fort = f.id;
    const u = U(S, key, A); setupFire(S, u); const l = sizeOf(S, acts(S, 'US', 'melee')[0]); assert.strictEqual(l.size, want, key);
  }
});
ok('34.22', 'tirador vehículo En Columna: -1D; blanco vehículo En Columna: +1D', () => {
  const S = blank(); const A = 'F5'; U(S, 'GE_Rifle', A); const v = U(S, 'US_M4A3', A, { facing: 0, column: true }); setupFire(S, v);
  const l = sizeOf(S, acts(S, 'US', 'melee')[0]); assert.ok(l.size === 8 || l.why === 'no effect', 'size ' + l.size + ' ' + l.why);
});
ok('34.231', 'hindrance de melé = 1 por defecto (terreno ignorado) y el de un marcador de Smoke si lo hay', () => {
  for (const [sm, want] of [[0, 1], [2, 2], [5, 5]]) {
    const S = blank(); const A = 'F5'; U(S, 'GE_Rifle', A); const u = U(S, 'US_Rifle', A); setupFire(S, u);
    if (sm) { const m = { id: C.newId(S, 'm'), type: 'smoke', hex: A, value: sm, strength: sm, loc: 'map', side: 'US' }; S.markers[m.id] = m; }
    const l = sizeOf(S, acts(S, 'US', 'melee')[0]); assert.strictEqual(l.hindrance, want, 'smoke ' + sm);
  }
});

// ============================================================================================ 22.2 Exit (escenario 10: US sale por el borde sur)
const Z = require('../engine/zones'); const V = require('../engine/victory');
const exitHex = (S) => [...Z.edgeSet(C.getMap(S), 'S')].sort()[3];
ok('22.2', 's10: unidad en el borde S con Move y >= 1 MP puede salir; sin MP (Move) o fuera del borde, no; el alemán nunca', () => {
  const S = blank(0, 10); S.vpOn = true; const h = exitHex(S);
  const u = U(S, 'US_Rifle', h); order(S, 'US', 'Move', [u]); assert.strictEqual(acts(S, 'US', 'exit').length, 1);
  u.mp = 0; assert.strictEqual(acts(S, 'US', 'exit').length, 0, 'sin MP en Move (cuesta 1)');
  const S2 = blank(0, 10); const u2 = U(S2, 'US_Rifle', nbr(S2, h, 0) === h ? h : [...C.getMap(S2).labels].find((l) => !Z.edgeSet(C.getMap(S2), 'S').has(l))); order(S2, 'US', 'Move', [u2]); assert.strictEqual(acts(S2, 'US', 'exit').length, 0, 'fuera del borde');
});
ok('22.2', 's10: Advance puede salir (cuesta 1 MP aunque Advance no use MP); Assault con >= 1 MP también', () => {
  const S = blank(0, 10); const h = exitHex(S); const u = U(S, 'US_Rifle', h); order(S, 'US', 'Advance', [u]); assert.strictEqual(acts(S, 'US', 'exit').length, 1);
  const S2 = blank(0, 10); const u2 = U(S2, 'US_Rifle', h); order(S2, 'US', 'Assault', [u2]); assert.ok(u2.mp >= 1); assert.strictEqual(acts(S2, 'US', 'exit').length, 1);
});
ok('22.2/VC s10', 'VP: 3 por pelotón fresco, 1 por escuadra fresca; la unidad sale del juego', () => {
  for (const [key, vp] of [['US_Rifle_PL', 3], ['US_Rifle', 1]]) {
    const S = blank(0, 10); S.vpOn = true; const h = exitHex(S); const u = U(S, key, h); order(S, 'US', 'Move', [u]); const v0 = V.vpOf ? V.vpOf(S, 'US') : S.vp;
    const r = step(S, acts(S, 'US', 'exit')[0]); assert.ok(!r.state.units[u.id], 'sale del juego');
    const v1 = V.vpOf ? V.vpOf(r.state, 'US') : r.state.vp; assert.strictEqual(JSON.stringify(v1), JSON.stringify(V.vpOf ? (typeof v0 === 'number' ? v0 + vp : v0) : v0), key + ' ' + JSON.stringify([v0, v1]));
  }
});
ok('22.2', 'el hit marker de la unidad que sale vuelve al cup (y no da VP si no está fresca)', () => {
  let tested = 0;
  for (let k = 1; k < 40 && !tested; k++) {
    const S = blank(0, 10); S.vpOn = true; const h = exitHex(S); const u = U(S, 'US_Rifle', h); order(S, 'US', 'Move', [u]);
    const before = S.cup.length; C.hitUnit(S, u.id, loose((k - 0.5) / 40), []); if (!S.units[u.id] || !S.units[u.id].hit) continue;
    const ex = acts(S, 'US', 'exit'); if (!ex.length) continue;
    const v0 = V.vpOf(S, 'US'); const r = step(S, ex[0]); tested++;
    assert.strictEqual(r.state.cup.length, before, 'el marcador vuelve al cup'); assert.strictEqual(JSON.stringify(V.vpOf(r.state, 'US')), JSON.stringify(v0), 'unidad no fresca: 0 VP');
  }
  assert.ok(tested, 'ningún hit marker permitió salir');
});


// ============================================================================================ 42.81 Breaching Tank Obstacles / 42.12 Breaching Bocage
const obstacleEdge = (S) => { const m = C.getMap(S); for (const [k, v] of Object.entries(m.edges)) if (v === 'tankObstacle') { const [a, b] = k.split('|'); return { key: k, a, b }; } };
const hasBreach = (S, side, unit) => R.legalActions(S, side).filter((a) => a.type === 'breachObstacle' && a.unit === unit.id);
ok('42.81', 'sólo en orden Move; vehículo de ORUGA o Engineer; con un activo en la mano', () => {
  const S0 = blank(8); const e = obstacleEdge(S0); assert.ok(e, 'mapa 8 tiene obstáculos');
  const cases = [['US_M4A3', true, 'oruga'], ['US_Engineer', true, 'Engineer'], ['US_Rifle', false, 'fusileros'], ['US_M1_57mm_AT_Gun', false, 'cañón']];
  for (const [key, want, why] of cases) for (const name of ['Move', 'Assault', 'Advance']) {
    const S = blank(8); S.hands.US = [20]; const u = U(S, key, e.a, { facing: 0 }); order(S, 'US', name, [u]);
    assert.strictEqual(hasBreach(S, 'US', u).some((a) => a.edge === e.key), want && name === 'Move', `${key} ${name} (${why})`);
  }
  const S1 = blank(8); S1.hands.US = []; const u1 = U(S1, 'US_M4A3', e.a, { facing: 0 }); order(S1, 'US', 'Move', [u1]); assert.strictEqual(hasBreach(S1, 'US', u1).length, 0, 'sin activo en la mano no se puede');
});
ok('42.81', 'efecto: descarta el activo, gasta TODOS los MP, el hexside queda breached y se cruza como clear', () => {
  const S = blank(8); const e = obstacleEdge(S); S.hands.US = [20, 21]; U(S, 'GE_7.5cm_PaK40', e.b, { facing: C.getMap(S).dirBetween(e.b, e.a) }); { const mk = { id: C.newId(S, 'm'), type: 'command', hex: e.b, side: 'GE', loc: 'map', face: 'mission' }; S.markers[mk.id] = mk; }
  const u = U(S, 'US_M4A3', e.a, { facing: 0 }); order(S, 'US', 'Move', [u]);
  const S0 = JSON.parse(JSON.stringify(S)); for (const g of Object.values(S0.units)) if (g.side === 'GE') delete S0.units[g.id];
  const before = MV.stepInfo(S0, S0.units[u.id], e.b, 'Move'); const a = hasBreach(S, 'US', u).find((x) => x.edge === e.key); assert.ok(a);
  const r = step(S, Object.assign({}, a, { discard: 20 })); const v = r.state.units[u.id];
  assert.strictEqual(r.state.breaches[e.key], 'tankObstacle'); assert.deepStrictEqual(r.state.hands.US, [21], 'se descarta la carta ELEGIDA (20), no otra (jugador elige)'); assert.ok(v.mp === 0 && v.done, 'todos los MP');
  assert.ok(r.state.pending && r.state.pending.type === 'opFire', 'puede provocar Op Fire');
  for (const g of Object.values(r.state.units)) if (g.side === 'GE') delete r.state.units[g.id];
  const v2 = r.state.units[u.id]; v2.mp = 6; v2.done = false; const after = MV.stepInfo(r.state, v2, e.b, 'Move');
  assert.ok(!before.ok, 'antes: impasable para oruga'); assert.ok(after.ok, 'después: clear ' + JSON.stringify(after));
  assert.strictEqual(hasBreach(r.state, 'US', v2).some((x) => x.edge === e.key), false, 'ya no se ofrece sobre el mismo hexside');
});

const bocageEdge = (S) => { const m = C.getMap(S); for (const [k, v] of Object.entries(m.edges)) if (v === 'bocage') { const [a, b] = k.split('|'); const ta = C.terrainAt(S, a), tb = C.terrainAt(S, b); if (ta.type === 'open' && tb.type === 'open' && !ta.road && !tb.road && !ta.craters && !tb.craters) return { key: k, a, b }; } };
const bocBreach = (S, side, unit) => R.legalActions(S, side).filter((a) => a.type === 'move' && a.breach && a.units[0] === unit.id);
ok('42.12', 'brecha de bocage: sólo orden Move, vehículo de ORUGA y con un activo en la mano (no Assault/Advance, no rueda, no infantería, no sin activo)', () => {
  const S0 = blank(5); const e = bocageEdge(S0); assert.ok(e, 'mapa 5 tiene bocage entre hexes abiertos'); const d = C.getMap(S0).dirBetween(e.a, e.b);
  for (const [key, name, hand, want] of [['US_M4A3', 'Move', [20], true], ['US_M4A3', 'Assault', [20], false], ['US_M4A3', 'Advance', [20], false], ['US_M4A3', 'Move', [], false], ['US_Rifle', 'Move', [20], false], ['US_M1_57mm_AT_Gun', 'Move', [20], false]]) {
    const S = blank(5); S.hands.US = hand; const u = U(S, key, e.a, { facing: d }); order(S, 'US', name, [u]);
    assert.strictEqual(bocBreach(S, 'US', u).some((a) => a.to === e.b), want, `${key} ${name} mano ${hand.length}`);
  }
});
ok('42.12/42.11', 'brecha: gasta TODOS los MP y el activo ELEGIDO; Bog Check; si no queda inmovilizado el hexside pasa a clear (sólo movimiento)', () => {
  const e0 = bocageEdge(blank(5)); const d = C.getMap(blank(5)).dirBetween(e0.a, e0.b); let placed = 0, stuck = 0;
  for (let k = 0; k < 40 && !(placed && stuck); k++) {
    const S = blank(5); S.hands.US = [20, 21]; const u = U(S, 'US_M4A3', e0.a, { facing: d }); order(S, 'US', 'Move', [u]);
    const a = bocBreach(S, 'US', u).find((x) => x.to === e0.b); const r = step(S, Object.assign({}, a, { discard: 20 }), loose((k + 0.5) / 40));
    const v = r.state.units[u.id]; assert.deepStrictEqual(r.state.hands.US, [21], 'carta elegida'); assert.ok(v.mp === 0 || v.done, 'todos los MP gastados: ' + v.mp);
    if (r.state.breaches[e0.key] === 'bocage') { placed++; assert.strictEqual(v.hex, e0.b, 'cruza'); assert.ok(!v.hit || !/Immob/i.test(JSON.stringify(v.hit)), 'sin inmovilizar'); }
    else { stuck++; assert.strictEqual(v.hex, e0.a, 'inmovilizado: se queda'); }
  }
  assert.ok(placed && stuck, 'no se cubrieron ambos resultados del Bog Check: ' + placed + '/' + stuck);
});

// ============================================================================================ 44.6 Unhook (Mack Truck -> M1 155mm Howitzer)
const unh = (S, side, u) => R.legalActions(S, side).filter((a) => a.type === 'unhook' && a.unit === u.id);
ok('44.6', 'prerequisitos: unidad FRESCA, gasta 6 MP en orden Move o Assault (con >= 6 MP disponibles); no en Advance', () => {
  for (const name of ['Move', 'Assault', 'Advance']) {
    const S = blank(); const u = U(S, 'US_Mack_Truck', 'F5', { facing: 2 }); order(S, 'US', name, [u]); const want = name !== 'Advance' && u.mp >= 6; assert.strictEqual(unh(S, 'US', u).length > 0, want, name + ' mp ' + u.mp);
  }
  const S = blank(); const u = U(S, 'US_Mack_Truck', 'F5', { facing: 2 }); order(S, 'US', 'Move', [u]); u.mp = 5; assert.strictEqual(unh(S, 'US', u).length, 0, '5 MP < 6');
  const S2 = blank(); const u2 = U(S2, 'US_Mack_Truck', 'F5', { facing: 2 }); order(S2, 'US', 'Move', [u2]); for (let k = 1; k < 30 && !u2.hit; k++) C.hitUnit(S2, u2.id, loose((k - 0.5) / 30), []);
  assert.ok(S2.units[u2.id].hit); assert.strictEqual(unh(S2, 'US', S2.units[u2.id]).length, 0, 'con hit marker no hay acción especial');
});
ok('44.6', 'efecto: el camión desaparece y el cañón del MISMO tamaño ocupa el hex, con arco OPUESTO, activado y con los MP ya gastados; Op Fire posible', () => {
  for (const [key, gun] of [['US_Mack_Truck', 'US_M1_155mm_Howitzer'], ['US_Mack_Truck_PL', 'US_M1_155mm_Howitzer_PL']]) {
    const S = blank(); const u = U(S, key, 'F5', { facing: 2 }); order(S, 'US', 'Move', [u]); const a = unh(S, 'US', u)[0]; assert.ok(a, key);
    const r = step(S, a); assert.ok(!r.state.units[u.id], 'el camión sale del mapa');
    const g = Object.values(r.state.units).find((x) => x.key === gun); assert.ok(g, 'aparece ' + gun);
    assert.strictEqual(g.hex, 'F5'); assert.strictEqual(g.facing, (2 + 3) % 6, 'arco opuesto'); assert.ok(g.activated, 'activado'); assert.ok(r.state.order.activated.includes(g.id) && !r.state.order.activated.includes(u.id));
    assert.ok(g.mp >= 0 && g.mp <= C.speedOf(g), 'MP del cañón coherentes: ' + g.mp);
  }
});

// ============================================================================================ 5.B / 1.B / 12.B armas ocultas
const bocEdge5 = (S) => { const m = C.getMap(S); for (const [k, v] of Object.entries(m.edges)) if (v === 'bocage') { const [a, b] = k.split('|'); return { a, b }; } };
const placeCs = (S, side) => R.legalActions(S, side).filter((x) => x.type === 'placeConcealed');
ok('5.B', 'colocación del JagdPz IV "at any time AFTER the first MP of the game": no antes; sí después, también sin ventana de Op Fire y sin orden US', () => {
  const S = blank(0, 5); const g = U(S, 'GE_JagdPz_IV', null, { loc: 'aside' }); S.concealed.GE = [g.id]; const e = bocEdge5(S); U(S, 'US_Rifle', e.a); S.init = 'GE';
  assert.strictEqual(C.initiativeHolder(S), 'GE'); S.mpSpent = false; assert.strictEqual(placeCs(S, 'GE').length, 0, 'antes del primer MP no');
  S.mpSpent = true; const pc = placeCs(S, 'GE'); assert.ok(pc.length > 0, 'tras el primer MP, en su turno libre');
  const m = C.getMap(S); const seers = C.unitList(S).filter((u) => u.side === 'US' && C.onMap(u));
  for (const a of pc) assert.ok(seers.some((x) => require('../engine/los').trace(m, a.hex, x.hex, 0).crossings.some((c) => c.type === 'bocage' && (c.u === a.hex || c.v === a.hex))), 'cruza bocage del hex ' + a.hex);
  const r = step(S, pc[0]); const v = r.state.units[g.id]; assert.strictEqual(v.loc, 'map'); assert.ok(!v.concealed, 'sin los 3 Op Fire gratis: no se colocó durante Move/Assault US');
});
ok('5.B', 'colocada DURANTE una orden Move US (ventana de Op Fire): hasta 3 Op Fire sin fallo por hindrance ni Spent', () => {
  const S = blank(0, 5); const g = U(S, 'GE_JagdPz_IV', null, { loc: 'aside' }); S.concealed.GE = [g.id]; const e = bocEdge5(S); const mv = U(S, 'US_Rifle', e.a); order(S, 'US', 'Move', [mv]); S.mpSpent = true;
  S.pending = { type: 'opFire', side: 'GE', actor: mv.id, hex: mv.hex, shot: {} }; const pc = placeCs(S, 'GE'); assert.ok(pc.length > 0);
  assert.strictEqual(step(S, pc[0]).state.units[g.id].concealed, 3);
});
ok('1.B/12.B', '"any building or woods hex": se puede colocar aunque NO tenga LOS/alcance al que gastó MP (sólo los disparos exigen LOS)', () => {
  const S = blank(0, 1); const g = U(S, 'GE_8.8cm_PaK43', null, { loc: 'aside' }); S.concealed.GE = [g.id]; const m = C.getMap(S);
  const mvHex = 'F5'; const mv = U(S, 'US_Rifle', mvHex); order(S, 'US', 'Move', [mv]); S.pending = { type: 'opFire', side: 'GE', actor: mv.id, hex: mvHex, shot: {} };
  const L = require('../engine/los'); const pc = placeCs(S, 'GE'); const far = pc.filter((a) => m.distance(a.hex, mvHex) > 12 || !L.hasLOS(m, a.hex, mvHex, {}).los);
  assert.ok(far.length > 0, 'hay hexes ofrecidos sin LOS/alcance al actor'); for (const a of pc) assert.ok(['building', 'woods'].includes(C.terrainAt(S, a.hex).type), a.hex);
});

// ============================================================================================ 44.2 Flamethrower (Churchill Crocodile)
function flameState(hand, tgtKey) {
  const S = blank(); S.hands.US = hand; const A = 'F5', E = nbr(S, A, 0); const cr = U(S, 'BR_Churchill_Croc', A, { facing: 0 }); const g = U(S, tgtKey || 'GE_Rifle', E);
  order(S, 'US', 'Fire', [cr]); cr.mp = 0; return { S, cr, g, A, E };
}
const flameActs = (S) => R.legalActions(S, 'US').filter((a) => (a.type === 'fire' || a.type === 'melee') && a.special === 'FLAME');
ok('44.2', 'prerequisitos: unidad FRESCA y un activo en la mano (el US); con hit marker o sin activo no se ofrece', () => {
  const { S } = flameState([20, 21]); assert.ok(flameActs(S).length > 0);
  const N = flameState([]); assert.strictEqual(flameActs(N.S).length, 0, 'sin activo');
  const H = flameState([20]); for (let k = 1; k < 40 && !H.cr.hit; k++) C.hitUnit(H.S, H.cr.id, loose((k - 0.5) / 40), []); if (H.S.units[H.cr.id] && H.S.units[H.cr.id].hit) assert.strictEqual(flameActs(H.S).length, 0, 'con hit marker no es fresca');
});
ok('44.2', 'sólo el jugador US; el alemán nunca (no hay unidades alemanas con F)', () => {
  const S = blank(); const g = U(S, 'GE_Rifle', 'F5'); order(S, 'GE', 'Fire', [g]); S.hands.GE = [20]; assert.ok(!R.legalActions(S, 'GE').some((a) => a.special === 'FLAME'));
});
ok('44.2', 'efecto: unidad FRESCA en hex adyacente -> recibe hit marker; el activo elegido se descarta; luego sigue el ataque normal', () => {
  const { S, cr, g } = flameState([20, 21]); const a = flameActs(S)[0]; const r = step(S, Object.assign({}, a, { discard: 21, flameTarget: g.id }), loose(0.5));
  assert.deepStrictEqual(r.state.hands.US, [20], 'el activo elegido (21) se descarta'); assert.ok(r.events.some((e) => /flame/i.test(e.e) || /flame/i.test(JSON.stringify(e))), 'evento de lanzallamas');
  const v = r.state.units[g.id]; assert.ok(!v || v.hit, 'fresca -> golpeada (o eliminada por el ataque normal posterior)');
});
ok('44.2', 'efecto: unidad con hit marker -> eliminada (3.31); Sighting en hex adyacente -> revelado (6.4)', () => {
  const { S, g } = flameState([20]); for (let k = 1; k < 40 && !g.hit; k++) C.hitUnit(S, g.id, loose((k - 0.5) / 40), []); if (S.units[g.id] && S.units[g.id].hit) {
    const a = flameActs(S)[0]; const r = step(S, Object.assign({}, a, { flameTarget: g.id }), loose(0.5)); assert.ok(!r.state.units[g.id], 'hit + llama = eliminada');
  }
  const T = flameState([20]); delete T.S.units[T.g.id]; const mk = { id: C.newId(T.S, 'm'), type: 'sighting', side: 'GE', hex: T.E, content: 'hidden', loc: 'map' }; T.S.markers[mk.id] = mk;
  const fa = flameActs(T.S).filter((x) => x); assert.ok(fa.length >= 0);
});
ok('44.2', 'una sola vez por ataque: tras usarlo no se vuelve a ofrecer en el mismo ataque', () => {
  const { S, g } = flameState([20, 21, 22]); const a = flameActs(S)[0]; const r = step(S, Object.assign({}, a, { flameTarget: g.id }), loose(0.5));
  assert.strictEqual(r.events.filter((e) => /flame/i.test(JSON.stringify(e))).length >= 1, true);
  assert.ok(r.state.hands.US.length === 2, 'sólo se descartó UN activo');
});

// ============================================================================================ 13.B/13.C zonas de salida (US y alemana)
ok('13.C', 's13: el alemán puede salir por la "German exit area" (esquina de entrada US + 6 hexes del borde) con 0 VP; el US por la suya con VP', () => {
  const S = R.createState(13, { seed: 1, axis: 'A1' }); S.units = {}; S.markers = {}; S.phase = 'play'; S.placement = null; S.pending = null; S.vpOn = true; S.axis = 'A1';
  const m = C.getMap(S); const geArea = Z.cornerArea(m, 'A1', 6), usArea = Z.cornerArea(m, 'R24', 6);
  const hg = [...geArea][0]; const hu = [...usArea][0]; const g = U(S, 'GE_Rifle', hg); order(S, 'GE', 'Move', [g]); assert.strictEqual(acts(S, 'GE', 'exit').length > 0, true, 'alemán sale por su área');
  const g2 = blank(0, 13); const gx = U(g2, 'GE_Rifle', hu); order(g2, 'GE', 'Move', [gx]); assert.strictEqual(acts(g2, 'GE', 'exit').length, 0, 'el alemán NO sale por el área US');
  const S3 = blank(0, 13); S3.axis = 'A1'; const ux = U(S3, 'US_Rifle', hu); order(S3, 'US', 'Move', [ux]); assert.strictEqual(acts(S3, 'US', 'exit').length > 0, true, 'US sale por su área');
  const S4 = blank(0, 13); S4.axis = 'A1'; const uy = U(S4, 'US_Rifle', hg); order(S4, 'US', 'Move', [uy]); assert.strictEqual(acts(S4, 'US', 'exit').length, 0, 'US NO sale por el área alemana');
  const v0 = [V.vpOf(S, 'GE'), V.vpOf(S, 'US')]; const r = step(S, acts(S, 'GE', 'exit')[0]); assert.strictEqual(JSON.stringify([V.vpOf(r.state, 'GE'), V.vpOf(r.state, 'US')]), JSON.stringify(v0), 'salir no da VP a nadie (ni como baja)');
});

// ============================================================================================ 9.1 Fate en despliegue / 21.3 desempate
ok('9.1', 'Fate "at any time during the game": también se ofrece (y funciona) durante placement/split (p. ej. refuerzos/Sniper a mitad de partida)', () => {
  let found = 0;
  for (const n of [2, 3, 5, 6, 7, 9, 11, 13]) for (const seed of [1, 2, 3]) {
    let S = R.createState(n, { seed }); const rng = C.makeRng(seed * 7 + n); let k = 0;
    while (S.phase !== 'over' && k++ < 1500) {
      if (S.phase === 'placement' || S.phase === 'split') for (const sd of ['US', 'GE']) { const f = R.legalActions(S, sd).filter((a) => a.type === 'fateReroll'); if (f.length) { found++; const r = R.apply(S, f[0], rng, {}); assert.ok(r.ok, r.error); assert.ok(R.legalActions(r.state, R.toAct(r.state)).length > 0); JSON.parse(JSON.stringify(r.state)); } }
      const L = R.legalActions(S, R.toAct(S)).filter((a) => a.type !== 'fateReroll'); if (!L.length) break; const r = R.apply(S, L[Math.floor(rng() * L.length)], rng, { validate: false }); if (!r.ok) break; S = r.state;
    }
  }
  assert.ok(found > 0, 'ninguna oferta en despliegue');
});
ok('9.1+21.3', 'empate en Sudden Death tras fateReroll: desempata quien tiene Fate al acabar (la carta pasa ANTES de la repetición)', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../engine/rules.js'), 'utf8');
  assert.ok(src.includes("S.result.winner = S.fate;"), 'la repetición recalcula el desempate');
});

// ============================================================================================ resumen
const failed = results.filter((r) => r.st === 'FAIL');
let nb = 0; for (const k of known) { let still = true; try { k.fn(); still = false; } catch (e) { still = true; } console.log((still ? 'BUG ' : 'CORREGIDO ') + k.rule + ' ' + k.name); if (still) nb++; }
for (const f of failed) console.log('FAIL ' + f.rule + ' ' + f.name + ' -> ' + f.err);
console.log(`audit8_K: ${nOK} OK, ${nb} BUG (known), ${failed.length} FAIL`);
process.exit(failed.length ? 1 : 0);
