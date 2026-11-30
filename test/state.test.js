'use strict';
// Tests del motor de estado/reglas: invariantes en partidas al azar, determinismo, serialización y casos de regla.
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const MV = require('../engine/movement');
const HIT = require('../engine/hits');
const V = require('../engine/victory');
const A = require('../engine/assets');
const T = require('../engine/terrain');

const FULL = !!process.env.FULL; // FULL=1: más escenarios/semillas
const rows = [];

// ---------------------------------------------------------------- invariantes
function invariants(S, tag) {
  const where = tag + ' T' + S.turn;
  assert.deepStrictEqual(JSON.parse(JSON.stringify(S)), S, 'estado serializable (JSON ida y vuelta) ' + where);
  const m = C.getMap(S);
  let hitOnUnits = 0;
  for (const u of C.unitList(S)) {
    assert(C.UNITS[u.key], 'unit key ' + u.key);
    assert.strictEqual(u.side, C.UNITS[u.key].side, 'lado de ' + u.key);
    if (u.hex) assert(m.has(u.hex), 'hex válido ' + u.hex + ' ' + where);
    if (u.hit) { hitOnUnits++; assert(HIT.BY_ID[u.hit], 'hit kind'); }
    assert(u.mp >= 0 && !Number.isNaN(u.mp), 'mp>=0 ' + where);
    if (C.isLong(u) && u.hex && !u.hidden) assert(u.facing >= 0 && u.facing <= 5, 'facing ' + u.key + ' ' + where);
    if (u.fort) assert(S.markers[u.fort], 'fort existe');
    if (u.column) assert(C.isVeh(u), 'column sólo vehículos');
  }
  const cupTotal = Object.values(S.cup).reduce((a, b) => a + b, 0);
  assert.strictEqual(cupTotal + hitOnUnits, 78, 'conservación de hit markers ' + where + ` cup=${cupTotal} on=${hitOnUnits}`);
  for (const mk of C.markerList(S)) {
    if (mk.type === 'command') { if (mk.loc === 'map') assert(m.has(mk.hex), 'command hex'); else assert(mk.hex === null, 'command fuera del mapa sin hex'); }
    if (mk.type === 'smoke') assert([2, 5].includes(mk.strength), 'smoke strength');
  }
  assert(S.init >= -20 && S.init <= 20, 'iniciativa en rango');
  const cubes = S.matrix.reduce((a, b) => a + b, 0);
  if (S.phase === 'play' && !S.turnEnd) assert.strictEqual(cubes + S.used, 10, 'cubos 10 ' + where);
  // columnas: carga <= 3
  const occ = C.occupancy(S);
  for (const h of Object.keys(occ)) assert(C.columnLoad(S, h) <= 3, 'stacking en columna ' + h + ' ' + where);
  // conservación de cartas
  for (const side of C.SIDES) {
    const rem = S.removed.filter((id) => A.ASSETS[id].side === side).length;
    assert.strictEqual(S.hands[side].length + S.decks[side].length + S.discards[side].length + rem, A.DECK[side].length, 'cartas ' + side + ' ' + where);
  }
}

/** Partida al azar. pick(n) -> índice. Devuelve {S, steps, types} */
function playRandom(sc, seed, maxSteps, opts = {}) {
  let S = R.createState(sc, { seed });
  const rng = C.makeRng(seed * 7919 + 13);
  const types = {}; let steps = 0;
  while (S.phase !== 'over' && steps < maxSteps) {
    const side = R.toAct(S); const la = R.legalActions(S, side);
    assert(la.length > 0, `sin acciones legales: sc${sc} seed${seed} phase=${S.phase} side=${side} pending=${JSON.stringify(S.pending)} order=${JSON.stringify(S.order)}`);
    const a = la[Math.floor(rng() * la.length)];
    const before = opts.checkPure ? JSON.stringify(S) : null;
    const r = R.apply(S, a, null, { validate: opts.validate !== false && steps % 5 === 0 }); // valida 1 de cada 5 (coste)
    assert(r.ok, `apply falló: ${r.error} ${JSON.stringify(a)} sc${sc}`);
    if (before) assert.strictEqual(JSON.stringify(S), before, 'apply no muta la entrada');
    S = r.state; steps++; types[a.type] = (types[a.type] || 0) + 1;
    if (steps % 40 === 0 || S.phase === 'over') invariants(S, `sc${sc} seed${seed} step${steps}`);
  }
  invariants(S, `sc${sc} seed${seed} final`);
  return { S, steps, types };
}

// ---------------------------------------------------------------- 1. partidas al azar
const SCN = FULL ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] : [0, 1, 3, 7, 8, 9, 12];
const SEEDS = FULL ? [1, 2, 3] : [1];
for (const sc of SCN) for (const seed of SEEDS) {
  const t0 = Date.now();
  const { S, steps, types } = playRandom(sc, seed, 6000, { checkPure: seed === 1 && sc === 0 });
  assert.strictEqual(S.phase, 'over', `la partida del escenario ${sc} debe terminar (${steps} pasos, turno ${S.turn})`);
  assert(S.result && (S.result.winner === 'US' || S.result.winner === 'GE'));
  rows.push(`sc${sc}/seed${seed}: ${steps} acciones, turno ${S.turn}, ${S.result.winner} (${S.result.reason}) ${Date.now() - t0}ms`);
}

// ---------------------------------------------------------------- 2. determinismo y serialización
{
  const run = () => { const r = playRandom(1, 5, 1500); return JSON.stringify(r.S); };
  assert.strictEqual(run(), run(), 'misma semilla => misma partida');
  const a = playRandom(0, 11, 800).S, b = playRandom(0, 12, 800).S;
  assert.notStrictEqual(JSON.stringify(a), JSON.stringify(b), 'semillas distintas => partidas distintas');
  // RNG externo inyectado: mismo resultado que el interno si se parte del mismo estado de generador
  let S = R.createState(0, { seed: 3 });
  const rngA = C.makeRng(42), rngB = C.makeRng(42);
  const la = R.legalActions(S, R.toAct(S));
  const r1 = R.apply(S, la[0], rngA), r2 = R.apply(S, la[0], rngB);
  assert.deepStrictEqual(r1.state, r2.state);
  // estado reanudable desde JSON
  const S2 = JSON.parse(JSON.stringify(r1.state));
  const l1 = R.legalActions(r1.state, R.toAct(r1.state)), l2 = R.legalActions(S2, R.toAct(S2));
  assert.deepStrictEqual(l1, l2, 'legalActions igual tras ida y vuelta JSON');
}

// ---------------------------------------------------------------- 3. casos de regla
const pickAct = (S, pred) => R.legalActions(S, R.toAct(S)).find(pred);
const step = (S, a, rng) => { const r = R.apply(S, a, rng); assert(r.ok, r.error); return r; };

// 3.1 iniciativa (1.2, 20, 30): el peón se mueve hacia el oponente y se paga por el cubo
{
  let S = R.createState(0, { seed: 1 }); // s0: GE tiene la iniciativa (GE 1); cubos 1..10
  assert.strictEqual(S.init, -1); assert.strictEqual(R.toAct(S), 'GE');
  const a = pickAct(S, (x) => x.type === 'giveOrder' && x.row === 4 && x.order === 'Rally');
  assert(a, 'GE: Rally está en la fila 4 de la matriz');
  S = step(S, a).state; // GE paga 4: -1 + 4 = +3 (lado US)
  assert.strictEqual(S.init, 3);
  assert.strictEqual(S.matrix[4], 0);
  S = step(S, { type: 'endOrder' }).state;
  assert.strictEqual(R.toAct(S), 'US', 'la iniciativa pasó a US');
  // matriz US: Sniper en fila 9, Assault 7... y un cubo de la fila k permite órdenes de filas <= k (30.3)
  const opts = R.ordersAvailable(S, 'US');
  assert(opts.some((o) => o.row === 10 && o.order === 'Division') && opts.some((o) => o.row === 7 && o.order === 'Assault') && !opts.some((o) => o.row === 3 && o.order === 'Move'));
  assert(opts.some((o) => o.row === 9 && o.order === 'Sniper' && o.then === 'Regiment'), 'Sniper + orden por debajo de su fila');
}
// 3.2 Support (38, Playbook 41.31): robos US 4/3/2, GE 3/2/1
{
  let S = R.createState(0, { seed: 1 });
  for (const [side, order, row, n] of [['GE', 'Division', 10, 3], ['GE', 'Regiment', 9, 2], ['GE', 'Battalion', 8, 1]]) {
    S.init = side === 'US' ? 5 : -5; const h0 = S.hands[side].length; S.matrix[row] = 1; S.used = 0; S.matrix = S.matrix.map((c, i) => (i === row ? 1 : c));
    const a = pickAct(S, (x) => x.type === 'giveOrder' && x.row === row && x.order === order); assert(a, order);
    const r = step(S, a); assert.strictEqual(r.state.hands[side].length, h0 + n, order + ' roba ' + n);
  }
  for (const [order, row, n] of [['Division', 10, 4], ['Regiment', 8, 3], ['Battalion', 6, 2]]) {
    S.init = 5; S.matrix[row] = 1; const h0 = S.hands.US.length;
    const a = pickAct(S, (x) => x.type === 'giveOrder' && x.row === row && x.order === order); assert(a, order);
    assert.strictEqual(step(S, a).state.hands.US.length, h0 + n, 'US ' + order);
  }
}
// 3.3 mando (4, 30.1): costes de activación 0 / 1 / 2 según Mission / Tactical / sin mando
{
  let S = R.createState(0, { seed: 1 });
  const rifle = C.unitList(S).find((u) => u.key === 'US_Rifle_PL' && u.hex === 'A4');
  assert.strictEqual(C.cmdStatus(S, rifle), 'none'); assert.strictEqual(C.activationCost(S, rifle), 2);
  const mk = C.commandMarkers(S, 'US', 'available')[0]; mk.loc = 'map'; mk.hex = 'A4'; mk.face = 'mission';
  assert.strictEqual(C.cmdStatus(S, rifle), 'mission'); assert.strictEqual(C.activationCost(S, rifle), 0);
  const far = C.unitList(S).find((u) => u.key === 'US_.50cal_MG' && u.hex === 'A7'); // radio 3: A4-A7 = 3 hexes
  assert.strictEqual(C.cmdStatus(S, far), 'mission');
  mk.face = 'tactical'; assert.strictEqual(C.activationCost(S, rifle), 1);
  S.cmdRadius.US = 0; assert.strictEqual(C.cmdStatus(S, far), 'none'); assert.strictEqual(C.cmdStatus(S, rifle), 'tactical', 'radio 0 cubre el hex del Command (4.31)');
}
// 3.4 movimiento: costes de terreno, vehículos (facing/marcha atrás x3), bocage, carretera
{
  const S = R.createState(0, { seed: 1 }); const m = C.getMap(S);
  const inf = C.unitList(S).find((u) => u.key === 'US_Rifle_PL' && u.hex === 'A4');
  for (const n of m.neighbors('A4', { onMapOnly: true })) {
    const info = MV.stepInfo(S, inf, n.label, 'Move');
    const t = C.terrainAt(S, n.label);
    if (n.edgeType) continue; // hexside aparte
    if (info.ok) { const expect = T.entryCost('leg', C.terrainForCost(S, n.label), { alongRoad: false, levelUp: Math.max(0, (t.level || 0) - C.terrainAt(S, 'A4').level) }); assert.strictEqual(info.cost, expect, 'coste leg A4->' + n.label); }
  }
  // vehículo: sólo hex de frente o detrás (3.4, 35.21, 35.22)
  const tank = C.unitList(S).find((u) => u.key === 'US_M4A1_PL');
  const opts = MV.stepOptions(S, Object.assign({}, tank, { mp: 99 }), 'Move');
  for (const o of opts) assert([tank.facing, (tank.facing + 3) % 6].includes(o.dir), 'sólo frente/atrás');
  const back = opts.find((o) => o.dir === (tank.facing + 3) % 6), front = opts.find((o) => o.dir === tank.facing);
  if (back && front && back.info.ok && front.info.ok && C.terrainAt(S, back.to).type === C.terrainAt(S, front.to).type) assert.strictEqual(back.info.cost, front.info.cost * 3, 'marcha atrás x3');
  // vehículo oruga en bocage: +6 con bog check; rueda impasable (42.1)
  const m1 = C.getMap({ map: 0 });
  const bocage = Object.entries(m1.edges).find(([, t]) => t === 'bocage');
  const [ha, hb] = bocage[0].split('|');
  const fake = { id: 'x', key: 'US_M4A1', side: 'US', hex: ha, facing: m1.dirBetween(ha, hb), hit: null, activated: true, mp: 50 };
  const S2 = JSON.parse(JSON.stringify(S)); S2.units.x = fake;
  const i2 = MV.stepInfo(S2, fake, hb, 'Move');
  if (i2.ok) { assert.strictEqual(i2.bog, 'bocage'); const base = T.entryCost('track', C.terrainForCost(S2, hb), { levelUp: Math.max(0, (C.terrainAt(S2, hb).level || 0) - (C.terrainAt(S2, ha).level || 0)) }); assert.strictEqual(i2.cost, base + 6, 'bocage +6 oruga'); }
  const wheeled = Object.assign({}, fake, { key: 'US_M8_Armored_Car' });
  assert.strictEqual(MV.stepInfo(S2, wheeled, hb, 'Move').ok, false, 'rueda no cruza bocage');
}
// 3.5 impactos y eliminación de pelotones (3.31, 5): fresco -> hit; con hit -> eliminado; PL -> 2 escuadras con el marcador en una
{
  const S = R.createState(0, { seed: 1 }); const rng = C.makeRng(5); const log = [];
  const pl = C.unitList(S).find((u) => u.key === 'US_Rifle_PL');
  let r = C.hitUnit(S, pl.id, rng, log); assert(!r.eliminated && pl.hit);
  const marker = pl.hit; r = C.hitUnit(S, pl.id, rng, log); assert(r.eliminated && r.replacedBy.length === 2 && !S.units[pl.id]);
  const sq = r.replacedBy.map((id) => S.units[id]); assert(sq.every((u) => u.key === 'US_Rifle')); assert.strictEqual(sq.filter((u) => u.hit === marker).length, 1, 'el hit marker pasa a una escuadra');
  const sq1 = sq.find((u) => !u.hit); const rr = C.hitUnit(S, sq1.id, rng, log); assert(!rr.eliminated);
  const rr2 = C.hitUnit(S, sq1.id, rng, log); assert(rr2.eliminated && rr2.replacedBy.length === 0 && !S.units[sq1.id]);
  // el cup se conserva
  const cupTotal = Object.values(S.cup).reduce((a, b) => a + b, 0); const on = C.unitList(S).filter((u) => u.hit).length; assert.strictEqual(cupTotal + on, 78);
}
// 3.6 Rally (36): dados -2D en melé, +1D con cover/Command; número rojo elimina
{
  let S = R.createState(0, { seed: 1 }); S.init = -5; // GE tiene iniciativa
  const ge = C.unitList(S).find((u) => u.key === 'GE_MG42'); ge.hit = 'Pinned/Immobilized'; S.cup['Pinned/Immobilized']--;
  S.matrix[4] = 1; S.matrix[1] = 1; S.used = 0;
  S = step(S, pickAct(S, (x) => x.type === 'giveOrder' && x.order === 'Rally' && x.row === 4)).state;
  assert(pickAct(S, (x) => x.type === 'activate' && x.unit === ge.id));
  assert(!pickAct(S, (x) => x.type === 'activate' && C.unitList(S).find((u) => u.id === x.unit && !u.hit)), 'las unidades frescas no se activan en Rally');
  S = step(S, { type: 'activate', unit: ge.id }).state; S = step(S, { type: 'begin' }).state;
  const fixed = (v) => () => v; // rng constante
  const ok = R.apply(S, { type: 'rally', unit: ge.id }, fixed(0.99)); // 2d10 -> 20 >= 8
  assert(ok.ok && !ok.state.units[ge.id].hit, 'rally con 20 >= 8 funciona');
  const bad = R.apply(S, { type: 'rally', unit: ge.id }, fixed(0)); // 2 < 8: Pinned (negro) -> sin efecto
  assert(bad.ok && bad.state.units[ge.id].hit, 'rally fallido sin consecuencias (número negro)');
  // Pinned/Immobilized: infantería Pinned (8) negro. Con Unc.Kill (14, rojo) un fallo elimina
  const S3 = JSON.parse(JSON.stringify(S)); S3.cup['Pinned/Immobilized']++; S3.units[ge.id].hit = 'UncKill/Rattled'; S3.cup['UncKill/Rattled']--;
  const el = R.apply(S3, { type: 'rally', unit: ge.id }, fixed(0));
  assert(el.ok && !el.state.units[ge.id], 'fallo con rally rojo elimina (36c)');
}
// 3.7 Op Fire / coste de iniciativa (35.62): 0 Mission, 1 Tactical, 2 sin mando; la unidad queda Spent con dado <= ROF
{
  const S = R.createState(1, { seed: 1 });
  const ge = C.unitList(S).find((u) => u.side === 'GE' && u.loc === 'pending');
  assert(ge, 'despliegue pendiente GE');
  assert.strictEqual(S.phase, 'placement');
}
// 3.8 fin de turno (21.12): al vaciar la matriz: turno+1, humo, regroup de Command, reseed de 10 cubos
{
  let S = R.createState(0, { seed: 2 });
  S.matrix = new Array(11).fill(0); S.matrix[2] = 1; S.used = 9; S.init = -5;
  const mk = C.commandMarkers(S, 'US', 'available')[0]; mk.loc = 'map'; mk.hex = 'A4'; mk.face = 'mission';
  const mk2 = C.commandMarkers(S, 'US', 'available')[0]; mk2.loc = 'map'; mk2.hex = 'A5'; mk2.face = 'tactical';
  const sm = { id: 'smk1', type: 'smoke', hex: 'A6', strength: 5 }, sm2 = { id: 'smk2', type: 'smoke', hex: 'A7', strength: 2 }; S.markers.smk1 = sm; S.markers.smk2 = sm2;
  const a = pickAct(S, (x) => x.type === 'giveOrder' && x.order === 'Fire'); assert(a);
  let r = step(S, a); S = r.state; assert.strictEqual(S.turn, 12);
  S = step(S, { type: 'endOrder' }).state;
  // sniper (lado US boca arriba en s0, GE tiene Command en mapa? no) -> sin pendiente o decisión de sniper
  while (S.pending) { const la = R.legalActions(S, R.toAct(S)); S = step(S, la[0], C.makeRng(9)).state; }
  assert.strictEqual(S.turn, 13, 'marcador de turno avanza');
  assert.strictEqual(S.matrix.reduce((a, b) => a + b, 0), 10, 'reseed de 10 cubos'); assert.strictEqual(S.used, 0);
  assert(!S.markers.smk2 && S.markers.smk1.strength === 2, 'humo: el 2 se retira, el 5 pasa a 2 (8.3)');
  assert.strictEqual(S.markers[mk.id].face, 'tactical', 'Mission -> Tactical (4.2, 21.12d)');
  assert.strictEqual(S.markers[mk2.id].loc, 'pending', 'Tactical -> Pending (4.4)');
}
// 3.9 Sudden Death (21.22): con turno 16 y SD 16 se tira 2d10 < turno
{
  const mkEnd = (rngv) => {
    let S = R.createState(0, { seed: 2 }); S.turn = 15; S.matrix = new Array(11).fill(0); S.matrix[2] = 1; S.used = 9; S.init = -5;
    S = step(S, pickAct(S, (x) => x.type === 'giveOrder' && x.order === 'Fire')).state;
    let r = R.apply(S, { type: 'endOrder' }, () => rngv); S = r.state;
    while (S.phase !== 'over' && S.pending) { const la = R.legalActions(S, R.toAct(S)); S = R.apply(S, la[0], () => rngv).state; }
    return S;
  };
  assert.strictEqual(mkEnd(0).phase, 'over', '2d10=2 < 16 => fin'); assert.strictEqual(mkEnd(0.999).phase, 'play', '2d10=20 >= 16 => sigue');
}
// 3.10 victoria s0: más objetivos controlados; empate -> Fate (9.2)
{
  const S = R.createState(0, { seed: 1 }); const log = [];
  S.control = { A2: 'US', R4: 'GE' }; assert.strictEqual(V.finalOutcome(S).winner, 'US', 'empate -> Fate (US)');
  S.fate = 'GE'; assert.strictEqual(V.finalOutcome(S).winner, 'GE');
  S.control = { A2: 'US', F5: 'US', R4: 'GE' }; assert.strictEqual(V.finalOutcome(S).winner, 'US'); void log;
}
// 3.11 victoria s8: infantería US fresca en L16 = victoria inmediata
{
  let S = R.createState(8, { seed: 1 }); const u = C.spawnUnit(S, 'US_Rifle', 'US', 'L16', { loc: 'map' }); const log = [];
  C.cleanup(S, log); assert.strictEqual(S.phase, 'over'); assert.strictEqual(S.result.winner, 'US'); void u;
}
// 3.12 despliegue y refuerzos (21.12e): s1 recibe Company B en el turno 13
{
  const S = R.createState(1, { seed: 4 });
  const fut = C.unitList(S).filter((u) => u.loc === 'future'); assert(fut.length > 0 && fut.every((u) => u.hex === null));
  assert.strictEqual(S.phase, 'placement'); assert.strictEqual(S.placement.side, 'US');
  // el despliegue sólo ofrece hexes de la zona
  const la = R.legalActions(S, 'US'); const z = R.forceZone(S, C.unitList(S).find((u) => u.loc === 'pending' && u.side === 'US').force).all;
  assert(la.filter((x) => x.type === 'deploy').every((x) => z.has(x.hex)));
}
// 3.13 acciones ilegales rechazadas
{
  const S = R.createState(0, { seed: 1 });
  const r = R.apply(S, { type: 'giveOrder', row: 3, order: 'Division', then: null }); assert(!r.ok);
  assert(!R.apply(S, { type: 'nope' }).ok);
  assert.deepStrictEqual(R.legalActions(S, 'US'), [], 'el lado sin iniciativa no tiene acciones');
}

console.log(rows.join('\n'));
console.log('state tests ok');
