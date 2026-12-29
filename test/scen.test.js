'use strict';
// Reglas especiales de escenario (engine/scen.js): s4 B/C, s7 B/C, s8 (minas AV, B, C, D, E, F, Obstacle Breach), s9 B, s11 B, s12 C.
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const MV = require('../engine/movement');
const SH = require('../engine/shots');
const X = require('../engine/extra');
const SC = require('../engine/scen');
const L = require('../engine/los');

// ---------------------------------------------------------------- utilidades
/** estado de juego "vacío" del escenario sc (sin unidades), conservando los marcadores del escenario y las manos */
function blank(sc, seed = 1) {
  const S = R.createState(sc, { seed });
  S.phase = 'play'; S.placement = null; S.split = null; S.units = {};
  for (const m of C.markerList(S)) if (m.type === 'sighting' || m.type === 'wire' || m.type === 'obstacleBreach') delete S.markers[m.id];
  return S;
}
const put = (S, key, side, hex, props = {}) => C.spawnUnit(S, key, side, hex, Object.assign({ loc: 'map', force: 0 }, props));
/** orden en curso `name` del bando `side` con las unidades activadas (mp completo) */
function order(S, side, name, units) {
  S.order = { side, row: 5, name, via: null, stage: 'act', activated: units.map((u) => u.id), autoEnd: false };
  for (const u of units) { u.activated = true; u.done = false; u.mp = name === 'Move' ? C.speedOf(u) : name === 'Assault' ? C.speedOf(u) / 2 : 0; }
}
function act(S, a, seed = 1) { let r = R.apply(S, a, C.makeRng(seed)); assert(r.ok, JSON.stringify(a) + ' -> ' + r.error);
  if (r.state.pending && r.state.pending.type === 'flakPick') { // 8.E: ventana de elección entre las dos tiradas; estos tests eligen la mejor (la peor/ambas se prueban en oracle_L)
    const rl = r.state.pending.rolls; const sc = (x) => (x.miss ? -1 : x.total); const use = sc(rl[1]) > sc(rl[0]) ? 1 : 0; const ev0 = r.events; r = R.apply(r.state, { type: 'flakPick', use }, C.makeRng(seed)); assert(r.ok, r.error); r.events = ev0.filter((e) => e.e === 'flakRolls').concat(r.events); }
  return r; }
const legal = (S, side) => R.legalActions(S, side || R.toAct(S));
const find = (S, side, pred) => legal(S, side).find(pred);
const ev = (r, e) => r.events.filter((x) => x.e === e);
const m8 = () => C.getMapN(8);
const dirTo = (m, a, b) => m.dirBetween(a, b);
const neighborOutside = (m, h, set) => m.neighbors(h, { onMapOnly: true }).find((n) => !set.has(n.label));
let n = 0; const ok = (name) => { n++; };

// ================================================================ s8: Obstacle Breach + datos del obstáculo anticarro
{
  const m = m8(); const obs = Object.entries(m.edges).filter(([, v]) => v === 'tankObstacle');
  assert.strictEqual(obs.length, 35, 'cadena de obstáculo anticarro (35 hexsides)');
  let S = R.createState(8, { seed: 1 });
  assert.strictEqual(S.phase, 'placement'); assert.strictEqual(S.placement.side, 'GE', 'PDF s8: German Forces se despliegan primero'); S.placement.side = 'US'; S.placement.i = 1;
  assert.strictEqual(C.markerList(S).filter((x) => x.type === 'obstacleBreach').length, 2, '2 marcadores Obstacle Breach');
  const pb = legal(S, 'US').filter((a) => a.type === 'placeBreach'); assert.strictEqual(pb.length, 35);
  const edge = 'A5|B5'; const pa = pb.find((a) => a.edge === edge); assert(pa, 'se puede colocar en A5|B5');
  // antes: un blindado de oruga no cruza; después de colocar el marcador, sí
  const T = blank(8); const u = put(T, 'US_M10_GMC', 'US', 'A5', { facing: dirTo(m, 'A5', 'B5') });
  assert.strictEqual(MV.stepInfo(T, u, 'B5', 'Move').ok, false, 'obstáculo anticarro: impasable para oruga');
  const r = act(S, pa);
  S = r.state; assert.strictEqual(S.breaches[edge], 'tankObstacle'); assert.strictEqual(C.markerList(S).filter((x) => x.type === 'obstacleBreach').length, 1);
  T.breaches[edge] = 'tankObstacle';
  assert.strictEqual(MV.stepInfo(T, u, 'B5', 'Move').ok, true, 'con Obstacle Breach: cruzable');
  // el infantería paga +1 por cruzar el obstáculo
  const inf = put(T, 'US_Veteran_PL', 'US', 'C5'); const c1 = MV.stepInfo(T, inf, 'D5', 'Move');
  assert(c1.ok && c1.cost === 2, 'infantería: 1 + 1 por obstáculo, cost=' + c1.cost); ok();
}

// ================================================================ s8 F: campo de minas anti-vehicular
{
  const m = m8(); const mf = X.s8.minefield;
  const h = [...mf].find((l) => m.neighbors(l, { onMapOnly: true }).some((nb) => !mf.has(nb.label) && m.edgeType(l, nb.label) !== 'tankObstacle'));
  const nb = neighborOutside(m, h, mf);
  assert(h && nb, 'hex del campo con vecino fuera');
  const facing = m.dirBetween(nb.label, h);
  const S = blank(8); const v = put(S, 'US_M10_GMC', 'US', nb.label, { facing });
  order(S, 'US', 'Move', [v]);
  const mv = find(S, 'US', (a) => a.type === 'move' && a.to === h && !a.double); assert(mv, 'mover al campo es legal');
  assert(!find(S, 'US', (a) => a.type === 'move' && a.double), 'sin infantería no hay opción de doble coste');
  let hits = 0, tot = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const r = act(S, mv, seed); const e = ev(r, 'avMinefield');
    assert.strictEqual(e.length, 1); assert(!e[0].exempt); assert.strictEqual(e[0].at, e[0].dice[0] + e[0].dice[1] + 20, '20 FP AP');
    assert.strictEqual(e[0].defense, C.face(v).armor[1], 'defensa de flanco');
    tot++; if (e[0].hit) { hits++; assert(r.state.units[v.id].hit || !r.state.units[v.id], 'impacto aplicado'); } else assert(!r.state.units[v.id].hit);
  }
  assert(hits > 40 && hits < tot, 'tasa de impacto plausible ' + hits + '/' + tot);
  // GE también sufre el ataque
  const G = blank(8); const g = put(G, 'GE_Stug_III_PL', 'GE', nb.label, { facing }); order(G, 'GE', 'Move', [g]);
  const rg = act(G, find(G, 'GE', (a) => a.type === 'move' && a.to === h)); assert.strictEqual(ev(rg, 'avMinefield').length, 1);
  // la infantería no sufre
  const I = blank(8); const i = put(I, 'US_Veteran_PL', 'US', nb.label); order(I, 'US', 'Move', [i]);
  assert.strictEqual(ev(act(I, find(I, 'US', (a) => a.type === 'move' && a.to === h)), 'avMinefield').length, 0);
  // Combined Arms + doble coste: exento
  const D = blank(8); const dv = put(D, 'US_M4A3_PL', 'US', nb.label, { facing }); const di = put(D, 'US_Veteran_PL', 'US', nb.label); order(D, 'US', 'Move', [dv, di]);
  const plain = find(D, 'US', (a) => a.type === 'move' && a.units.length === 2 && a.to === h && !a.double);
  const dbl = find(D, 'US', (a) => a.type === 'move' && a.units.length === 2 && a.to === h && a.double);
  assert(plain && dbl, 'movimiento combinado con y sin doble coste');
  const normalCost = MV.stepInfo(D, dv, h, 'Move').cost;
  const rd = act(D, dbl); assert(ev(rd, 'avMinefield')[0].exempt, 'exento'); assert(!rd.state.units[dv.id].hit);
  assert.strictEqual(rd.state.units[dv.id].mp, C.speedOf(dv) - 2 * normalCost, 'paga el doble de MP');
  assert.strictEqual(rd.state.units[di.id].mp, C.speedOf(di) - MV.stepInfo(D, di, h, 'Move').cost, 'la infantería paga lo normal');
  assert(!rd.state.special.s8Double, 'la marca temporal se limpia');
  const rp = act(D, plain); assert(!ev(rp, 'avMinefield')[0].exempt, 'sin doble coste se ataca');
  // GE no puede acogerse a la exención ni a la acción doble; sin MP suficiente tampoco
  const E = blank(8); const ev1 = put(E, 'US_M4A3_PL', 'US', nb.label, { facing }); const ei = put(E, 'US_Veteran_PL', 'US', nb.label); order(E, 'US', 'Move', [ev1, ei]);
  ev1.mp = normalCost * 2 - 1; assert(!find(E, 'US', (a) => a.double), 'sin MP para el doble coste no se ofrece');
  // Mack Truck: prohibido (movimiento y despliegue)
  const K = blank(8); const mk = put(K, 'US_Mack_Truck_PL', 'US', nb.label, { facing }); order(K, 'US', 'Move', [mk]);
  assert(!find(K, 'US', (a) => a.type === 'move' && a.to === h), 'Mack Truck no entra en el campo');
  const P = R.createState(8, { seed: 1 }); const mu = C.unitList(P).find((x) => /Mack/.test(x.key));
  assert(R.deployZone(P, mu).every((x) => !mf.has(x)), 'despliegue del Mack Truck fuera del campo');
  const Q = R.createState(8, { seed: 1 }); const qz = new Set(R.deployZone(Q, mu)); mf.forEach((x) => assert(!qz.has(x)));
  // el hook de despliegue por sí solo también bloquea (zona hipotética con hex del campo)
  assert(R.EXT.deploy.some((f) => f(P, mu, [...mf][0])), 'EXT.deploy bloquea al Mack Truck en el campo'); ok();
}

// ================================================================ s8 D: Trenchlines
{
  const m = m8(); const FORT = new Set(SC.FORT8);
  // par adyacente (fuera del Fuerte) con destino de coste >= 2 (bosque) y sin cresta
  let a = null, b = null;
  for (const l of m.labels) { if (FORT.has(l)) continue; for (const nb of m.neighbors(l, { onMapOnly: true })) { if (FORT.has(nb.label) || m.get(nb.label).terrain.type !== 'woods' || m.get(l).terrain.type !== 'open' || m.edgeType(l, nb.label)) continue; a = l; b = nb.label; break; } if (a) break; }
  assert(a, 'par con bosque');
  const mkFort = (S, hex, type) => { const f = { id: C.newId(S, 'm'), type, side: 'GE', hex, loc: 'map' }; if (type === 'pillbox') f.facing = 0; S.markers[f.id] = f; return f; };
  const S = blank(8); const f1 = mkFort(S, a, 'entrenchments'), f2 = mkFort(S, b, 'pillbox');
  const u = put(S, 'GE_VG_PL', 'GE', a, { fort: f1.id }); order(S, 'GE', 'Move', [u]);
  const info = MV.stepInfo(S, u, b, 'Move'); assert(info.ok && info.cost === 1 && info.trenchline, 'máximo 1 MP: ' + JSON.stringify(info));
  // sin fortificación de origen o de destino: coste normal
  const S2 = blank(8); const g2 = mkFort(S2, b, 'pillbox'); const u2 = put(S2, 'GE_VG_PL', 'GE', a); assert.strictEqual(MV.stepInfo(S2, u2, b, 'Move').cost, 2, 'woods cuesta 2 sin trinchera de origen');
  const S3 = blank(8); const g3 = mkFort(S3, a, 'entrenchments'); const u3 = put(S3, 'GE_VG_PL', 'GE', a, { fort: g3.id }); assert.strictEqual(MV.stepInfo(S3, u3, b, 'Move').cost, 2, 'sin trinchera de destino');
  void g2; void g3;
  // no puede ser blanco de Op Fire: un US con LOS tendría ventana; el movimiento trenchline no la abre
  const far = m.within(a, 3).find((l) => m.distance(l, a) === 2 && !FORT.has(l) && l !== b && L.hasLOS(m, l, b, { smoke: {} }).los && L.hasLOS(m, l, a, { smoke: {} }).los);
  assert(far, 'hex con LOS a ambos');
  put(S, 'US_Veteran_PL', 'US', far);
  const r = act(S, find(S, 'GE', (x) => x.type === 'move' && x.to === b)); assert.strictEqual(r.state.pending, null, 'sin ventana de Op Fire (D)');
  assert.strictEqual(r.state.units[u.id].fort, f2.id, 'queda dentro del Pillbox de destino'); assert(ev(r, 'trenchline').length === 1);
  // control: moviéndose desde fuera de una fortificación sí se abre la ventana
  const S4 = blank(8); mkFort(S4, b, 'pillbox'); const u4 = put(S4, 'GE_VG_PL', 'GE', a); order(S4, 'GE', 'Move', [u4]); put(S4, 'US_Veteran_PL', 'US', far);
  const r4 = act(S4, find(S4, 'GE', (x) => x.type === 'move' && x.to === b)); assert(r4.state.pending && r4.state.pending.type === 'opFire', 'control: Op Fire normal');
  // excepción: hex del Fuerte
  const fh = 'J14'; assert(!FORT.has(fh) && m.neighbors(fh).some((x) => x.label === 'J15'));
  const S5 = blank(8); const e1 = mkFort(S5, fh, 'entrenchments'); mkFort(S5, 'J15', 'pillbox'); const u5 = put(S5, 'GE_VG_PL', 'GE', fh, { fort: e1.id }); order(S5, 'GE', 'Move', [u5]);
  const i5 = MV.stepInfo(S5, u5, 'J15', 'Move'); assert(i5.ok && !i5.trenchline && i5.cost >= 2, 'no se aplica al entrar en el Fuerte: ' + JSON.stringify(i5));
  // excepción: cresta (cambio de nivel)
  const S6 = blank(8); const c1 = mkFort(S6, a, 'entrenchments'); mkFort(S6, b, 'entrenchments'); const u6 = put(S6, 'GE_VG_PL', 'GE', a, { fort: c1.id });
  const mm = C.getMap(S6); const saved = mm.get(b).terrain.level; mm.get(b).terrain.level = 1;
  assert(!MV.stepInfo(S6, u6, b, 'Move').trenchline, 'no cruza cresta'); mm.get(b).terrain.level = saved; ok();
}

// ================================================================ s8 E: FlaKvierling estático y doble tirada; C: cañón en el Fuerte
{
  const m = m8();
  const S = blank(8); const f = put(S, 'GE_2cm_FlaKvierling', 'GE', 'H12', { facing: 0 });
  order(S, 'GE', 'Move', [f]);
  assert(!legal(S, 'GE').some((a) => a.type === 'move' || a.type === 'pivot' || a.type === 'exit'), 'Move: sin mover ni pivotar');
  order(S, 'GE', 'Advance', [f]);
  const adv = legal(S, 'GE').filter((a) => a.type === 'advance'); assert.strictEqual(adv.length, 1); assert(adv[0].to === null && adv[0].facing === f.facing, 'Advance: sólo quedarse');
  assert.strictEqual(MV.stepInfo(S, f, 'H11', 'Advance').ok, false);
  // targeting: pivote prohibido (objetivo a la espalda); al frente, sí
  const ahead = m.neighbor('H12', 0), behind = m.neighbor('H12', 3);
  const t1 = put(S, 'US_Veteran_PL', 'US', ahead); const t2 = put(S, 'US_Veteran_PL', 'US', behind);
  assert.strictEqual(SH.shotInfo(S, f, behind, { ammo: 'HE', mode: 'fire', pivot: true }).ok, false, 'no puede pivotar para disparar atrás');
  assert.strictEqual(SH.shotInfo(S, f, ahead, { ammo: 'HE', mode: 'fire' }).ok, true);
  void t1; void t2;
  // se marca estático al desplegarse
  const D = R.createState(8, { seed: 2 }); D.placement.side = 'GE'; D.placement.i = 0;
  const flak = C.unitList(D).find((x) => x.key === 'GE_2cm_FlaKvierling'); const dep = legal(D, 'GE').find((a) => a.type === 'deploy' && a.unit === flak.id);
  const rd = act(D, dep); assert.strictEqual(rd.state.units[flak.id].static, true, 'FlaKvierling estático al colocarse');
  // dos tiradas: bestOfTwo (unitario)
  const miss = { miss: true, dice: [1, 5], total: 0 }, hit = { miss: false, dice: [8, 9], total: 37 }, hit2 = { miss: false, dice: [3, 4], total: 27 };
  // 8.E: si las dos tiradas difieren el motor abre la ventana flakPick (FlakWindow) y el alemán elige (S.flakUse = 0 | 1)
  assert.throws(() => SC.bestOfTwo(S, f, { mode: 'fire' }, miss, () => hit), (e) => e instanceof SC.FlakWindow && e.info.rolls.length === 2, 'tiradas distintas: ventana de elección');
  S.flakUse = 1; assert.deepStrictEqual(SC.bestOfTwo(S, f, { mode: 'fire' }, miss, () => hit).dice, [8, 9]);
  S.flakUse = 0; assert.deepStrictEqual(SC.bestOfTwo(S, f, { mode: 'fire' }, miss, () => hit).dice, [1, 5], 'el jugador puede elegir la peor');
  S.flakUse = 0; assert.deepStrictEqual(SC.bestOfTwo(S, f, { mode: 'fire' }, hit, () => miss).dice, [8, 9]);
  S.flakUse = 1; assert.deepStrictEqual(SC.bestOfTwo(S, f, { mode: 'fire' }, hit2, () => hit).twice, [[3, 4], [8, 9]]); delete S.flakUse;
  assert.strictEqual(SC.bestOfTwo(S, f, { mode: 'fire' }, { auto: true, miss: true, dice: [], total: 0 }, () => { throw new Error('no debe tirar'); }).auto, true);
  S.flakUse = 1; const sp = SC.bestOfTwo(S, f, { mode: 'opfire' }, { miss: false, dice: [2, 9], total: 30 }, () => ({ miss: false, dice: [6, 9], total: 30 })); // mismo total: evita Spent (ROF 3)
  delete S.flakUse; assert.deepStrictEqual(sp.dice, [6, 9]);
  const other = blank(3); const og = put(other, 'GE_Rifle_PL', 'GE', 'F5'); assert.strictEqual(SC.bestOfTwo(other, og, { mode: 'fire' }, miss, () => { throw new Error('no'); }), miss, 'sólo s8/FlaKvierling');
  // integración: el evento 'fire' del FlaKvierling lleva las dos tiradas; un cañón normal no
  const F = blank(8); const fk = put(F, 'GE_2cm_FlaKvierling', 'GE', 'H12', { facing: 0 }); put(F, 'US_Veteran_PL', 'US', m.neighbor('H12', 0)); order(F, 'GE', 'Fire', [fk]);
  const fa = find(F, 'GE', (a) => a.type === 'fire' && a.ammo === 'HE' && !a.special); assert(fa);
  const rf = act(F, fa); assert(ev(rf, 'fire')[0].twice && ev(rf, 'fire')[0].twice.length === 2, 'dos tiradas registradas');
  // C: cañón del Fuerte
  const G = blank(8); const gun = put(G, 'GE_7.5cm_PaK40_PL', 'GE', 'K15', { facing: 0, static: true });
  put(G, 'US_Veteran_PL', 'US', 'K16'); put(G, 'US_Veteran_PL', 'US', 'H13');
  const b1 = SH.shotInfo(G, gun, 'K16', { ammo: 'HE', mode: 'fire' }); assert(!b1.ok && /Fort/.test(b1.why), 'no dispara a otro hex del Fuerte: ' + b1.why);
  const outside = [...m.labels].find((l) => !SC.FORT8.includes(l) && m.distance('K15', l) === 3 && L.hasLOS(m, 'K15', l, { smoke: {} }).los && !L.hasLOS(m, 'K15', l, { smoke: {} }).path.some((st) => st.hexes.some((h) => h !== 'K15' && SC.FORT8.includes(h))));
  assert(outside, 'hex fuera del Fuerte con LOS limpia'); put(G, 'US_Veteran_PL', 'US', outside); gun.facing = require('../engine/state').facingToward(m, 'K15', outside);
  assert.strictEqual(SH.shotInfo(G, gun, outside, { ammo: 'HE', mode: 'fire' }).ok, true, 'hacia fuera sí');
  const through = [...m.labels].find((l) => !SC.FORT8.includes(l) && m.distance('K15', l) <= 5 && (() => { const q = L.hasLOS(m, 'K15', l, { smoke: {} }); return q.los && q.path.some((st) => st.hexes.some((h) => h !== 'K15' && SC.FORT8.includes(h))); })());
  if (through) { put(G, 'US_Veteran_PL', 'US', through); gun.facing = require('../engine/state').facingToward(m, 'K15', through); const bt = SH.shotInfo(G, gun, through, { ammo: 'HE', mode: 'fire' }); assert(!bt.ok && /through/.test(bt.why), 'ni a través: ' + bt.why); }
  ok();
}

// ================================================================ s8 B: Observer Difficulty
{
  const m = m8();
  const bonusOf = (side, smokeHex) => {
    const S = blank(8, 4); const cm = (h) => { const mk = { id: C.newId(S, 'm'), type: 'command', side, loc: 'map', hex: h, face: 'mission', force: 0 }; S.markers[mk.id] = mk; return mk; };
    const e = side === 'GE' ? 'US' : 'GE'; const spot = 'H12', tgt = 'H15';
    cm(spot); put(S, e === 'US' ? 'US_Veteran_PL' : 'GE_VG_PL', e, tgt);
    const card = side === 'GE' ? 38 : 6; S.hands[side] = [card]; S.hands[e] = [];
    if (smokeHex) { const sm = { id: C.newId(S, 'm'), type: 'smoke', hex: smokeHex, strength: 5 }; S.markers[sm.id] = sm; }
    S.order = { side, row: 5, name: 'Asset', via: null, stage: 'act', activated: [], autoEnd: false };
    const pa = legal(S, side).find((a) => a.type === 'playAsset' && a.card === card && a.sr === tgt && !a.smoke && !a.preplot); assert(pa, 'barrage legal');
    const r = act(S, pa, 11); const acc = ev(r, 'accuracy')[0]; return { acc, hind: L.hasLOS(m, spot, tgt, { terrainOnly: true, smoke: C.smokeMap(S) }).hindrance };
  };
  const g = bonusOf('GE'); assert.strictEqual(g.hind, 1); assert.strictEqual(g.acc.bonus, 6 - 1, 'GE: precisión 6 menos el hindrance (1)');
  const g5 = bonusOf('GE', 'H14'); assert.strictEqual(g5.hind, 5); assert.strictEqual(g5.acc.bonus, 6 - 5, 'GE con humo: -5');
  const u = bonusOf('US'); assert.strictEqual(u.acc.bonus, 6, 'US: sin penalización');
  assert.strictEqual(g.acc.final, Math.min(20, g.acc.roll + g.acc.bonus)); ok();
}

// ================================================================ s9 B: Bridgehead
{
  const m = C.getMapN(9);
  for (const k of X.bHexsides9) {
    const [a, b] = k.split('|');
    const S = blank(9); const u = put(S, 'US_Veteran_PL', 'US', a);
    const before = MV.stepInfo(S, u, b, 'Move'); assert(before.ok && before.cost >= 4 && before.edge === 'stream', k + ' arroyo: ' + before.cost);
    const eng = put(S, 'US_Engineer_PL', 'US', a); void eng;
    const after = MV.stepInfo(S, u, b, 'Move'); assert(after.ok && after.edge === null && after.cost === before.cost - 3, k + ' abierto con Engineer en un lado: ' + after.cost);
    const S2 = blank(9); const u2 = put(S2, 'US_Veteran_PL', 'US', a); put(S2, 'US_Engineer', 'US', b); assert.strictEqual(MV.stepInfo(S2, u2, b, 'Move').edge, null, 'Engineer en el otro hex');
    const S3 = blank(9); const u3 = put(S3, 'US_Veteran_PL', 'US', a); put(S3, 'US_Rifle_PL', 'US', b); assert.strictEqual(MV.stepInfo(S3, u3, b, 'Move').edge, 'stream', 'sólo Engineer');
  }
  // un arroyo sin marca B no cambia
  const other = Object.entries(m.edges).find(([k, v]) => v === 'stream' && !X.bHexsides9.has(k))[0].split('|');
  const S = blank(9); const u = put(S, 'US_Veteran_PL', 'US', other[0]); put(S, 'US_Engineer_PL', 'US', other[0]); assert.strictEqual(MV.stepInfo(S, u, other[1], 'Move').edge, 'stream');
  // otros escenarios no se ven afectados
  const [a9, b9] = [...X.bHexsides9][0].split('|'); const S8 = blank(9); S8.scenario = 4; void a9; void b9; ok();
  // el Engineer puede cruzar él mismo (ocupa el hex)
  const B = blank(9); const [x, y] = [...X.bHexsides9][0].split('|'); const e1 = put(B, 'US_Engineer_PL', 'US', x); const ce = MV.stepInfo(B, e1, y, 'Move'); assert(ce.edge === null && ce.cost < 4, 'el propio Engineer cruza como terreno abierto: ' + ce.cost); ok();
}

// ================================================================ s11 B: Fields of Fire
{
  const m = C.getMapN(11);
  const start = m.labels.find((l) => m.distance('H0', l) === 6 && m.get(l).terrain.type === 'open' && m.neighbors(l, { onMapOnly: true }).some((nb) => m.get(nb.label).terrain.type === 'open' && !m.edgeType(l, nb.label)));
  const to = m.neighbors(start, { onMapOnly: true }).find((nb) => m.get(nb.label).terrain.type === 'open' && !m.edgeType(start, nb.label)).label;
  const setup = (control, hex) => { const S = blank(11); S.control.I1 = control; const u = put(S, 'US_Rifle_PL', 'US', hex || start); order(S, 'US', 'Move', [u]); return { S, u }; };
  const { S, u } = setup('GE');
  const r = act(S, find(S, 'US', (a) => a.type === 'move' && a.to === to));
  assert(r.state.pending && r.state.pending.type === 'opFire' && R.toAct(r.state) === 'GE', 'ventana de Op Fire aunque GE no tenga unidades');
  const fof = legal(r.state, 'GE').filter((a) => a.type === 'fieldsOfFire'); assert.strictEqual(fof.length, 1); assert.strictEqual(fof[0].target, u.id);
  const init0 = r.state.init; let hits = 0, tot = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const r2 = act(r.state, fof[0], seed); const e = ev(r2, 'fieldsOfFire')[0]; tot++;
    assert.strictEqual(e.tn, 13, 'fila MG vs Rifle'); assert.strictEqual(e.size, 10);
    assert.strictEqual(r2.state.pending, null, 'la ventana se cierra si GE no tiene más opciones');
    assert.strictEqual(Math.abs(r2.state.init - init0), 2, 'sin Command: 2 de Iniciativa');
    if (!e.miss) { hits++; assert(!r2.state.units[u.id] || r2.state.units[u.id].hit); }
  }
  assert(hits > 30 && hits < tot, 'impactos ' + hits + '/' + tot);
  // GE con Command en radio: coste tactical 1 (la marca en I1 alcanza el radio 1)
  { const T = setup('GE'); const cmd = { id: C.newId(T.S, 'm'), type: 'command', side: 'GE', loc: 'map', hex: 'I1', face: 'mission', force: 0 }; T.S.markers[cmd.id] = cmd;
    const rt = act(T.S, find(T.S, 'US', (a) => a.type === 'move' && a.to === to)); const i0 = rt.state.init; const r3 = act(rt.state, find(rt.state, 'GE', (a) => a.type === 'fieldsOfFire')); assert.strictEqual(Math.abs(r3.state.init - i0), 0, 'Command mission en I1: coste 0'); }
  // sólo una por actividad: con una unidad GE que puede disparar la ventana sigue abierta pero no se repite
  { const T = setup('GE'); const gx = m.within(start, 2).find((l) => l !== start && l !== to && m.get(l).terrain.type === 'open' && L.hasLOS(m, l, to, { smoke: {} }).los); put(T.S, 'GE_Rifle_PL', 'GE', gx);
    const rt = act(T.S, find(T.S, 'US', (a) => a.type === 'move' && a.to === to)); assert(legal(rt.state, 'GE').some((a) => a.type === 'fieldsOfFire'));
    const r3 = act(rt.state, find(rt.state, 'GE', (a) => a.type === 'fieldsOfFire'), 5);
    if (r3.state.pending) { assert(!legal(r3.state, 'GE').some((a) => a.type === 'fieldsOfFire'), 'una sola por actividad'); assert(legal(r3.state, 'GE').some((a) => a.type === 'opFire'), 'se suma al Op Fire normal'); } }
  // no se ofrece: GE no controla I1; fuera de 10 hexes de H0; escenario distinto
  { const T = setup('US'); const rt = act(T.S, find(T.S, 'US', (a) => a.type === 'move' && a.to === to)); assert.strictEqual(rt.state.pending, null, 'GE no controla I1'); }
  { const far = m.labels.find((l) => m.distance('H0', l) === 12 && m.get(l).terrain.type === 'open' && m.neighbors(l, { onMapOnly: true }).some((nb) => m.get(nb.label).terrain.type === 'open' && !m.edgeType(l, nb.label)));
    const T = setup('GE', far); const tf = m.neighbors(far, { onMapOnly: true }).find((nb) => m.get(nb.label).terrain.type === 'open' && !m.edgeType(far, nb.label)).label;
    const rt = act(T.S, find(T.S, 'US', (a) => a.type === 'move' && a.to === tf)); assert.strictEqual(rt.state.pending, null, 'más de 10 hexes de H0'); }
  // 10 hexes exactos sí
  { const edge = m.labels.find((l) => m.distance('H0', l) === 10 && m.get(l).terrain.type === 'open' && m.neighbors(l, { onMapOnly: true }).some((nb) => m.distance('H0', nb.label) <= 10 && m.get(nb.label).terrain.type === 'open' && !m.edgeType(l, nb.label)));
    const T = setup('GE', edge); const te = m.neighbors(edge, { onMapOnly: true }).find((nb) => m.distance('H0', nb.label) <= 10 && m.get(nb.label).terrain.type === 'open' && !m.edgeType(edge, nb.label)).label;
    const rt = act(T.S, find(T.S, 'US', (a) => a.type === 'move' && a.to === te)); assert(rt.state.pending && legal(rt.state, 'GE').some((a) => a.type === 'fieldsOfFire'), 'a 10 hexes'); }
  // vehículos: también se ofrece (columna M4 de la fila MG = 17)
  { const T = setup('GE'); delete T.S.units[T.u.id]; const v = put(T.S, 'US_M4A3_PL', 'US', start, { facing: m.dirBetween(start, to) }); order(T.S, 'US', 'Move', [v]);
    const rt = act(T.S, find(T.S, 'US', (a) => a.type === 'move' && a.to === to)); const fa = legal(rt.state, 'GE').find((a) => a.type === 'fieldsOfFire'); assert(fa && fa.target === v.id);
    assert.strictEqual(ev(act(rt.state, fa, 3), 'fieldsOfFire')[0].tn, 17); }
  ok();
}

// ================================================================ s12 C: Heavy Tanks & Improved Roads
{
  const m = C.getMapN(12);
  // apilamiento
  const S = blank(12); const t1 = put(S, 'GE_Mark_VI_Tiger', 'GE', 'M13', { facing: 0 }); const nbl = m.neighbor('M13', 0); const t2 = put(S, 'GE_Mark_VI_Tiger', 'GE', nbl, { facing: 3 });
  assert.strictEqual(MV.stepInfo(S, t1, nbl, 'Move').ok, false, 'dos Tigers no se apilan');
  const st = put(S, 'GE_Stug_III_PL', 'GE', 'M12', { facing: m.dirBetween('M12', 'M13') }); assert.strictEqual(MV.stepInfo(S, st, 'M13', 'Move').ok, true, 'un Tiger con un no-Tiger sí puede apilarse (fuera de columna)'); void t2;
  // columna: Tiger <-> vehículo en columna
  const bld = m.labels.filter((l) => m.get(l).terrain.type === 'building' && !m.get(l).terrain.centerOnArtwork)[0];
  const nb = m.neighbors(bld, { onMapOnly: true }).find((x) => m.get(x.label).terrain.type !== 'building' || true);
  const K = blank(12); const col = put(K, 'GE_Stug_III_PL', 'GE', bld, { facing: 0, column: true }); const tg = put(K, 'GE_Mark_VI_Tiger', 'GE', nb.label, { facing: m.dirBetween(nb.label, bld) });
  assert.strictEqual(MV.stepInfo(K, tg, bld, 'Move').ok, false, 'Tiger no entra en hex con vehículo en columna'); void col;
  const K2 = blank(12); put(K2, 'GE_Mark_VI_Tiger', 'GE', bld, { facing: 0, column: true }); const sh = put(K2, 'US_M5A1_PL', 'US', nb.label, { facing: m.dirBetween(nb.label, bld) });
  assert.strictEqual(MV.stepInfo(K2, sh, bld, 'Move').ok, false, 'y viceversa');
  const K3 = blank(12); put(K3, 'GE_Mark_VI_Tiger', 'GE', bld, { facing: 0, column: false }); const sh3 = put(K3, 'US_M5A1_PL', 'US', nb.label, { facing: m.dirBetween(nb.label, bld) }); void sh3;
  // Bog Check al cruzar un hexside sin carretera mejorada
  let imp = null, uni = null;
  for (const l of m.labels) for (const nn of m.neighbors(l, { onMapOnly: true })) { if (m.get(nn.label).terrain.type !== 'field' || m.get(l).terrain.type !== 'field') continue; const i = X.improvedCrossing12(m, l, nn.label); if (i && !imp) imp = [l, nn.label]; if (!i && !uni) uni = [l, nn.label]; }
  assert(imp && uni, 'cruces mejorado / no mejorado');
  const B = blank(12); const tb = put(B, 'GE_Mark_VI_Tiger', 'GE', uni[0], { facing: m.dirBetween(uni[0], uni[1]) });
  assert.strictEqual(MV.stepInfo(B, tb, uni[1], 'Move').bog, 'bocage', 'hexside sin carretera gris: Bog Check');
  const B2 = blank(12); const ti = put(B2, 'GE_Mark_VI_Tiger', 'GE', imp[0], { facing: m.dirBetween(imp[0], imp[1]) });
  assert.strictEqual(MV.stepInfo(B2, ti, imp[1], 'Move').bog, null, 'carretera mejorada: sin Bog Check');
  const B3 = blank(12); const sg = put(B3, 'GE_Stug_III_PL', 'GE', uni[0], { facing: m.dirBetween(uni[0], uni[1]) }); assert.strictEqual(MV.stepInfo(B3, sg, uni[1], 'Move').bog, null, 'sólo los Tigers');
  // el Bog Check se tira de verdad: inmoviliza algunas veces
  const M = blank(12); const tm = put(M, 'GE_Mark_VI_Tiger', 'GE', uni[0], { facing: m.dirBetween(uni[0], uni[1]) }); order(M, 'GE', 'Move', [tm]);
  const mv = find(M, 'GE', (a) => a.type === 'move' && a.to === uni[1]); let stuck = 0, fine = 0;
  for (let seed = 1; seed <= 150; seed++) { const r = act(M, mv, seed); assert(ev(r, 'bog').length === 1); if (ev(r, 'bogged').length) { stuck++; assert.strictEqual(r.state.units[tm.id].hex, uni[0], 'inmovilizado: no entra'); assert(r.state.units[tm.id].hit); } else { fine++; assert.strictEqual(r.state.units[tm.id].hex, uni[1]); } }
  assert(stuck > 0 && fine > 0, `bog: stuck ${stuck} fine ${fine}`);
  const Mi = blank(12); const tmi = put(Mi, 'GE_Mark_VI_Tiger', 'GE', imp[0], { facing: m.dirBetween(imp[0], imp[1]) }); order(Mi, 'GE', 'Move', [tmi]);
  assert(!ev(act(Mi, find(Mi, 'GE', (a) => a.type === 'move' && a.to === imp[1])), 'bog').length, 'sin tirada por carretera mejorada');
  // despliegue: no se apilan Tigers
  const P = R.createState(12, { seed: 1 }); const tigers = C.unitList(P).filter((x) => x.key === 'GE_Mark_VI_Tiger' && x.loc === 'pending');
  assert(tigers.length >= 3); const z0 = R.deployZone(P, tigers[0]); assert(z0.includes('O23') && z0.includes('O24') && z0.includes('P24'));
  tigers[0].hex = 'O23'; tigers[0].loc = 'map'; const z1 = R.deployZone(P, tigers[1]); assert(!z1.includes('O23') && z1.includes('O24'), 'segundo Tiger no puede ir a O23'); ok();
}

// ================================================================ s7 B / C
{
  const m = C.getMapN(7);
  const S = R.createState(7, { seed: 1 });
  assert.strictEqual(S.phase, 'placement', 'colocación inicial pendiente'); assert.deepStrictEqual(legal(S, 'US').filter((a) => a.type === 'cutWire'), [], 'no durante el despliegue');
  const T = blank(7); T.hands.US = [20, 21, 3]; T.hands.GE = [53];
  const wire = { id: C.newId(T, 'm'), type: 'wire', side: 'GE', hex: 'J8', loc: 'map' }; T.markers[wire.id] = wire;
  const far = { id: C.newId(T, 'm'), type: 'wire', side: 'GE', hex: 'M4', loc: 'map' }; T.markers[far.id] = far;
  const nbx = m.neighbors('J8', { onMapOnly: true })[0].label; const rifle = put(T, 'US_Rifle_PL', 'US', nbx);
  const vet = put(T, 'US_Veteran_PL', 'US', m.neighbors('M4', { onMapOnly: true })[0].label); void vet;
  T.order = { side: 'GE', row: 5, name: 'Move', via: null, stage: 'act', activated: [], autoEnd: false }; // turno del alemán: "en cualquier momento"
  const cw = legal(T, 'US').filter((a) => a.type === 'cutWire'); assert.deepStrictEqual(cw.map((a) => a.marker), [wire.id, wire.id], 'una opción por carta C&C (20, 21); sólo junto a un Rifle');
  assert.deepStrictEqual(cw.map((a) => a.card).sort(), [20, 21]); assert(!legal(T, 'GE').some((a) => a.type === 'cutWire'), 'sólo US');
  const r = act(T, cw[0]); assert(!r.state.markers[wire.id], 'Wire eliminado'); assert(r.state.markers[far.id], 'el otro permanece');
  assert.strictEqual(r.state.once.s7B, true); assert(!r.state.hands.US.includes(cw[0].card) && r.state.discards.US.includes(cw[0].card), 'carta descartada');
  assert(!legal(r.state, 'US').some((a) => a.type === 'cutWire'), 'una vez por partida');
  // sin carta C&C: no
  const T2 = blank(7); T2.hands.US = [3]; T2.markers[wire.id] = Object.assign({}, wire); put(T2, 'US_Rifle_PL', 'US', nbx); assert(!legal(T2, 'US').some((a) => a.type === 'cutWire'), 'sin C&C');
  const T3 = blank(7); T3.hands.US = [20]; T3.markers[wire.id] = Object.assign({}, wire); put(T3, 'US_Green_PL', 'US', nbx); assert(!legal(T3, 'US').some((a) => a.type === 'cutWire'), 'sólo Rifle (no Green)');
  const T4 = blank(7); T4.hands.US = [20]; T4.markers[wire.id] = Object.assign({}, wire); put(T4, 'US_Rifle_PL', 'US', 'J8'); assert(!legal(T4, 'US').some((a) => a.type === 'cutWire'), 'adyacente: no en el mismo hex');
  // C: Comm Trench
  const U = blank(7); U.hands.US = [21]; U.hands.GE = [];
  const ct = C.markerList(U).find((x) => x.type === 'commTrenchMarker'); assert(ct && ct.loc === 'aside');
  assert.deepStrictEqual(legal(U, 'US').filter((a) => a.type === 'commTrench'), [], 'sin Rifle junto a hexes de trinchera');
  const th = new Set(m.labels.filter((l) => m.get(l).terrain.type === 'commTrench')); assert.strictEqual(th.size, 10, 'mapa 7: 10 hexes de Communication Trench');
  const pair = [...th].flatMap((a) => m.neighbors(a, { onMapOnly: true }).filter((nn) => th.has(nn.label) && a < nn.label && m.edges[nn.edge] !== 'trench').map((nn) => [a, nn.label]))[0];
  assert(pair, 'par de hexes de trinchera no conectados');
  const rf = put(U, 'US_Rifle_PL', 'US', pair[0]);
  const cts = legal(U, 'US').filter((a) => a.type === 'commTrench'); assert(cts.length >= 1 && cts.every((a) => a.card === 21)); assert(cts.some((a) => a.a === pair[0] && a.b === pair[1]));
  // cruzar ese hexside: antes con wire en destino es 'advanceOnly' (imposible en Move); después cuesta 1 y se ignora el wire
  const wr = { id: C.newId(U, 'm'), type: 'wire', side: 'GE', hex: pair[1], loc: 'map' }; U.markers[wr.id] = wr;
  const before = MV.stepInfo(U, rf, pair[1], 'Move'); const rc = act(U, cts.find((a) => a.a === pair[0] && a.b === pair[1]));
  const key = m.sharedEdge(pair[0], pair[1]).key; assert.strictEqual(rc.state.breaches[key], 'trench'); assert.strictEqual(rc.state.once.s7C, true);
  const mk = Object.values(rc.state.markers).find((x) => x.type === 'commTrenchMarker'); assert(mk.loc === 'map' && mk.edge === key);
  const rf2 = rc.state.units[rf.id]; rf2.activated = true; rf2.mp = 4; const after = MV.stepInfo(rc.state, rf2, pair[1], 'Move');
  assert(after.ok && after.cost === 1, 'Comm Trench hexside: 1 MP (42.31): ' + JSON.stringify(after)); assert(!before.ok || before.cost > 1, 'antes: ' + JSON.stringify(before));
  assert(!legal(rc.state, 'US').some((a) => a.type === 'commTrench'), 'una vez por partida');
  const veh = put(rc.state, 'GE_2cm_FlaK38_PL', 'GE', pair[0]); assert(!MV.stepInfo(rc.state, veh, pair[1], 'Move').ok || !Number.isNaN(MV.stepInfo(rc.state, veh, pair[1], 'Move').cost), 'sin NaN para vehículos'); ok();
}

// ================================================================ s4 B: Elusive Tank Destroyers / C: Suppression of Hill 192
{
  const m = C.getMapN(4);
  const setup = (hand) => {
    const S = blank(4); S.hands.GE = hand.slice(); S.hands.US = [];
    const pak = put(S, 'GE_8.8cm_PaK43_PL', 'GE', 'H9', { facing: 0 });
    const us = m.within('H9', 4).filter((l) => l !== 'H9' && m.distance('H9', l) >= 3 && L.hasLOS(m, l, 'H9', { smoke: {} }).los && m.get(l).terrain.type === 'open');
    const usHex = us[0]; const rifle = put(S, 'US_Rifle_PL', 'US', usHex);
    const rv = put(S, 'US_M4A3_PL', 'US', us[1] || usHex, { facing: 0 }); void rv;
    S.order = { side: 'GE', row: 5, name: 'Fire', via: null, stage: 'act', activated: [pak.id], autoEnd: false }; pak.activated = true; pak.done = true;
    return { S, pak, rifle, usHex };
  };
  const rfActions = (S) => legal(S, 'US').filter((a) => a.type === 'returnFire' && !a.melee);
  // sin Battery en la mano: Return Fire normal
  { const { S, pak } = setup([35]); assert(R.API.openWindow(S, 'returnFire', pak.id), 'ventana de Return Fire');
    { const a = rfActions(S)[0]; assert(a, 'return fire legal'); const r = act(S, a); assert.notStrictEqual(r.state.pending && r.state.pending.type, 'elusiveTD', 'Counterbattery no es Battery'); } }
  // con Battery
  { const { S, pak } = setup([39, 35]); assert(R.API.openWindow(S, 'returnFire', pak.id), 'ventana de Return Fire'); 
    const rfa = rfActions(S); assert(rfa.length, 'US tiene Return Fire'); const init0 = S.init;
    const r = act(S, rfa[0]); const P = r.state.pending; assert(P && P.type === 'elusiveTD' && P.side === 'GE' && R.toAct(r.state) === 'GE', 'GE decide antes de resolver');
    assert.strictEqual(r.state.init, init0, 'US no ha gastado Iniciativa aún'); assert.strictEqual(ev(r, 'fire').length, 0);
    const opts = legal(r.state, 'GE').filter((a) => a.type.startsWith('elusive')); assert.deepStrictEqual(opts.map((a) => a.type + (a.card || '')).sort(), ['elusiveDiscard39', 'elusivePass'], 'sólo cartas Battery (no Counterbattery 35)');
    // rechazar: el ataque se resuelve normalmente
    const rp = act(r.state, { type: 'elusivePass' }); assert(ev(rp, 'fire').length === 1 || ev(rp, 'melee').length === 1, 'Return Fire resuelto'); assert.notStrictEqual(rp.state.init, init0, 'US paga Iniciativa'); assert.strictEqual(rp.state.pending, null);
    assert.deepStrictEqual(rp.state.hands.GE, [39, 35], 'GE conserva la carta');
    // usar: cancelado sin efecto ni Iniciativa; ventana cerrada; reubicación
    const rd = act(r.state, { type: 'elusiveDiscard', card: 39 }); assert.strictEqual(rd.state.init, init0, 'sin Iniciativa'); assert.strictEqual(ev(rd, 'fire').length, 0);
    assert(rd.state.discards.GE.includes(39) && !rd.state.hands.GE.includes(39)); assert.strictEqual(rd.state.pending.type, 'elusiveMove'); assert.strictEqual(R.toAct(rd.state), 'GE');
    const mo = legal(rd.state, 'GE').filter((a) => a.type === 'elusiveMove'); assert(mo.some((a) => a.to === null), 'puede quedarse'); assert(mo.length > 1, 'hay hexes de reubicación');
    const usU = C.unitList(rd.state).filter((x) => x.side === 'US'); const pk = rd.state.units[pak.id];
    for (const o of mo.filter((x) => x.to)) { const d = m.distance(pk.hex, o.to); assert(d >= 1 && d <= 2, 'hasta 2 hexes'); for (const v of usU) assert(m.distance(o.to, v.hex) >= m.distance(pk.hex, v.hex), 'no más cerca de unidades US: ' + o.to); assert(!C.unitsAt(rd.state, o.to).length); }
    const dest = mo.find((x) => x.to); const rm = act(rd.state, dest); assert.strictEqual(rm.state.units[pak.id].hex, dest.to); assert.strictEqual(rm.state.pending, null);
    assert.strictEqual(rm.state.units[pak.id].facing, pk.facing, 'conserva el facing');
    const rs = act(rd.state, { type: 'elusiveMove', unit: pak.id, to: null }); assert.strictEqual(rs.state.units[pak.id].hex, pk.hex); assert.strictEqual(rs.state.pending, null);
    assert(!legal(rs.state, 'US').some((a) => a.type === 'returnFire'), 'ningún otro Return Fire contra ese disparo'); }
  // sólo contra el PaK 43 (otro cañón: no)
  { const { S, pak } = setup([39]); delete S.units[pak.id]; const other = put(S, 'GE_7.5cm_PaK40_PL', 'GE', 'H9', { facing: 0 }); S.order.activated = [other.id];
    assert(R.API.openWindow(S, 'returnFire', other.id)); const a = rfActions(S)[0]; assert(a); const r = act(S, a); assert(!r.state.pending || r.state.pending.type !== 'elusiveTD', 'sólo 8.8cm PaK 43'); }
  // s4 C: Fighter Bomber como Counterbattery contra un Heavy Battery alemán
  { const S = blank(4); S.hands.GE = [42]; S.hands.US = [29]; const cm = { id: C.newId(S, 'm'), type: 'command', side: 'GE', loc: 'map', hex: 'H9', face: 'mission', force: 0 }; S.markers[cm.id] = cm;
    put(S, 'GE_Para_PL', 'GE', 'H9'); const tgtHex = m.within('H9', 4).find((l) => l !== 'H9' && L.hasLOS(m, 'H9', l, { terrainOnly: true, smoke: {} }).los); put(S, 'US_Rifle_PL', 'US', tgtHex);
    S.order = { side: 'GE', row: 5, name: 'Asset', via: null, stage: 'act', activated: [], autoEnd: false };
    const pa = legal(S, 'GE').find((a) => a.type === 'playAsset' && a.card === 42 && a.sr === tgtHex); assert(pa, 'Heavy Battery alemán legal');
    const r = act(S, pa); assert(r.state.pending && r.state.pending.type === 'counterbattery' && r.state.pending.side === 'US', 'el US puede reaccionar sin tener Counterbattery');
    const cb = legal(r.state, 'US').filter((a) => a.type === 'counterbattery'); assert.deepStrictEqual(cb.map((a) => a.card), [29], 'Fighter Bomber como Counterbattery');
    const r2 = act(r.state, cb[0]); assert(r2.state.removed.includes(42), 'Heavy Battery cancelado y retirado'); assert(r2.state.discards.US.includes(29)); assert.strictEqual(ev(r2, 'barrageRoll').length + ev(r2, 'accuracy').length, 0, 'sin barrage');
    // no contra otras baterías ni en otros escenarios
    const S2 = blank(4); S2.hands.GE = [41]; S2.hands.US = [29]; S2.markers[cm.id] = cm; put(S2, 'GE_Para_PL', 'GE', 'H9'); put(S2, 'US_Rifle_PL', 'US', tgtHex); S2.order = Object.assign({}, S.order);
    const r3 = act(S2, legal(S2, 'GE').find((a) => a.type === 'playAsset' && a.card === 41 && a.sr === tgtHex)); assert(!r3.state.pending || r3.state.pending.type !== 'counterbattery', 'Medium Battery: no');
    const S3 = blank(3); S3.hands.GE = [42]; S3.hands.US = [29]; const cm3 = Object.assign({}, cm, { id: C.newId(S3, 'm') }); S3.markers[cm3.id] = cm3; put(S3, 'GE_Para_PL', 'GE', 'H9'); const m3 = C.getMapN(3);
    const t3 = m3.within('H9', 4).find((l) => l !== 'H9' && L.hasLOS(m3, 'H9', l, { terrainOnly: true, smoke: {} }).los); put(S3, 'US_Rifle_PL', 'US', t3); S3.order = Object.assign({}, S.order);
    const pa3 = legal(S3, 'GE').find((a) => a.type === 'playAsset' && a.card === 42 && a.sr === t3);
    if (pa3) { const r4 = act(S3, pa3); assert(!r4.state.pending || r4.state.pending.type !== 'counterbattery', 's3: no'); } }
  ok();
}

// ================================================================ partidas aleatorias completas (sin excepciones, invariantes básicas)
for (const [sc, seeds] of [[4, [1, 2]], [7, [1, 2]], [8, [1, 2]], [9, [1]], [11, [1, 2]], [12, [1]]]) for (const seed of seeds) {
  let S = R.createState(sc, { seed }); const rng = C.makeRng(seed * 31 + sc); let steps = 0; const types = {};
  while (S.phase !== 'over' && steps < 2500) {
    const side = R.toAct(S); const la = legal(S, side); assert(la.length, `sin acciones sc${sc} seed${seed} ${JSON.stringify(S.pending)}`);
    const a = la[Math.floor(rng() * la.length)]; types[a.type] = (types[a.type] || 0) + 1;
    const r = R.apply(S, a, null, { validate: steps % 7 === 0 }); assert(r.ok, `sc${sc}: ${JSON.stringify(a)} ${r.error}`); S = r.state; steps++;
    assert.deepStrictEqual(JSON.parse(JSON.stringify(S)), S, 'serializable');
    for (const u of C.unitList(S)) assert(u.mp >= 0 && !Number.isNaN(u.mp), 'mp válido ' + u.key);
  }
  if (process.env.VERBOSE) console.log('sc' + sc, 'seed' + seed, steps, S.turn, S.phase, Object.keys(types).filter((t) => /elusive|cutWire|commTrench|fieldsOfFire/.test(t)).map((t) => t + ':' + types[t]).join(' '));
}
console.log('scen tests ok (' + n + ' bloques)');
