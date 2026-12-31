'use strict';
// G.D — Duelos construidos: estados fabricados (unidad atacante + objetivo a distancia/orientación elegidas) jugados con una política guionizada
// y juzgados por los mismos módulos G que las campañas. Ataca acciones raras que el azar casi nunca produce: HEAT, APCR, LMG, flanco de vehículo, columna.
const D = require('../lib/g_drive'); const { R, C } = D;
const G = require('../lib/g_core'); const ROOT_U = '../lib/g_units_ok';
let found = {}, tried = 0;
function setup(sc, seed, A, aKey, aSide, aFace, B, bKey, bFace) {
  const S = D.playable(sc, seed);
  for (const u of C.unitList(S)) if (u.loc === 'map' && !u.hidden) { /* se dejan: ruido, pero el duelo se hace en hexes libres */ }
  const ua = C.spawnUnit(S, aKey, aSide, A, { facing: aFace, loc: 'map' }); const bSide = aSide === 'US' ? 'GE' : 'US';
  const ub = C.spawnUnit(S, bKey, bSide, B, { facing: bFace, loc: 'map' });
  if (C.isVeh(ua)) C.settleColumn(S, ua); if (C.isVeh(ub)) C.settleColumn(S, ub);
  S.phase = 'play'; S.placement = null; S.pending = null; S.order = null; S.turnEnd = null;
  S.matrix = new Array(11).fill(0); S.matrix[2] = 3; S.init = aSide === 'US' ? 8 : -8; S.fate = aSide === 'US' ? 'GE' : 'US'; // el rival conserva Fate
  return { S, ua, ub };
}
function duel(label, sc, aKey, aSide, bKey, want, dists, seedBase) {
  const base = D.playable(sc, 1); const hs = Object.keys(G.geo(base.map).m); const MAX = 40;
  for (let seed = seedBase; seed < seedBase + MAX; seed++) {
    tried++;
    const A = hs[(seed * 37) % hs.length]; const d = dists[seed % dists.length]; const cand = hs.filter((h) => G.dist(base.map, A, h) === d); if (!cand.length) continue;
    const B = cand[(seed * 11) % cand.length]; const { S, ua } = setup(sc, seed, A, aKey, aSide, seed % 6, B, want.target, (seed * 5) % 6);
    let seen = false;
    const pol = (st, side, la) => {
      if (side !== aSide) return la.find((a) => /pass/i.test(a.type)) || null;
      const f = la.find((a) => a.type === 'fire' && a.unit === ua.id && (want.special ? a.special === want.special : true) && (!want.ammo || a.ammo === want.ammo));
      if (f) return f; const ac = la.find((a) => a.type === 'activate' && a.unit === ua.id); if (ac) return ac;
      const go = la.find((a) => a.type === 'giveOrder' && a.order === 'Fire'); if (go) return go;
      return la.find((a) => a.type === 'begin' || a.type === 'endOrder') || null; };
    const r = D.drive(S, pol, { sc, seed, max: 12, tag: `GD ${label} sc${sc} seed${seed} ${A}->${B}`, stop: (st) => st.__done });
    // ¿hubo disparo con el especial buscado?
    for (const k of Object.keys(D.checked)) if (want.chk && k === want.chk) seen = D.checked[k] > (found[label] || 0);
    if (want.chk) found[label] = D.checked[want.chk] || 0;
    void seen; void r;
  }
}
duel('HEAT', 11, 'US_M4A3_105', 'US', 'GE_Pz_IV_H', { special: 'HEAT', ammo: 'AP', target: 'GE_Pz_IV_H', chk: 'GF.44.1-a' }, [1, 2, 3, 4], 100);
duel('APCR', 11, 'US_M10_GMC', 'US', 'GE_Pz_IV_H', { special: 'APCR', ammo: 'AP', target: 'GE_Pz_IV_H', chk: 'GF.44.1-a' }, [1, 2, 3, 5, 7, 8], 200);
duel('flanco', 11, 'GE_Pz_IV_H', 'GE', 'US_M4A3', { ammo: 'AP', target: 'US_M4A3', chk: 'GF.34.15-z' }, [2, 3, 4], 300);
duel('LMG', 11, 'US_Rifle', 'US', 'GE_Rifle', { special: 'LMG', ammo: 'HE', target: 'GE_Rifle', chk: 'GF.34.12-a' }, [3, 4, 5], 400);
// ---- movimiento construido: carretera que cruza arroyo/bocage, Wire/Roadblock, brecha de bocage, apilamiento En Columna ----
const NAMES = ['E', 'SE', 'SW', 'W', 'NW', 'NE'];
function stage(sc, seed, side, specs, tweak) {
  const S = D.playable(sc, seed); const us = [];
  for (const x of C.unitList(S)) if (x.loc === 'map') { C.removeHitMarker(S, x); delete S.units[x.id]; } // tablero despejado: el movimiento construido no choca con unidades del escenario
  for (const m of Object.values(S.markers)) if (m.hex && ['smoke', 'mines', 'wire', 'roadblock', 'sighting'].includes(m.type)) delete S.markers[m.id];
  for (const sp of specs) { const u = C.spawnUnit(S, sp.key, side, sp.hex, { facing: sp.facing == null ? (sp.key.match(/Rifle|Crew|MG|Engineer/) ? null : 0) : sp.facing, loc: 'map' }); if (C.isVeh(u)) C.settleColumn(S, u); if (sp.column) u.column = true; us.push(u); }
  S.phase = 'play'; S.placement = null; S.pending = null; S.order = null; S.turnEnd = null; S.matrix = new Array(11).fill(0); S.matrix[4] = 3; S.matrix[5] = 3; S.init = side === 'US' ? 8 : -8; S.fate = side === 'US' ? 'GE' : 'US';
  if (tweak) tweak(S, us); return { S, us };
}
function moveTo(units, to, order, opts) {
  return (st, side, la) => {
    if (side !== units[0].side) return la.find((a) => /pass/i.test(a.type)) || null;
    const mv = la.find((a) => a.type === 'move' && a.to === to && units.some((u) => a.units.includes(u.id)) && (!opts || !opts.breach || a.breach));
    if (mv) return mv; const ac = la.find((a) => a.type === 'activate' && units.some((u) => u.id === a.unit)); if (ac) return ac;
    const go = la.find((a) => a.type === 'giveOrder' && a.order === order); if (go) return go;
    return la.find((a) => a.type === 'begin' || a.type === 'endOrder') || null; };
}
let mvTried = 0;
// carretera que cruza arroyo / bocage (24.8: "except along a road"): leg y oruga/rueda
for (const [sc, a, b] of [[4, 'B4', 'B5'], [9, 'M7', 'M8'], [7, 'G11', 'H11'], [7, 'R10', 'R9']]) {
  const g = G.geo(R.createState(sc, { seed: 1 }).map); const d = g.dirs[a].indexOf(b);
  for (const [key, order] of [['US_Rifle', 'Move'], ['GE_Rifle', 'Move'], ['US_M4A3', 'Move'], ['US_Jeep', 'Move']]) {
    const side = key.startsWith('US') ? 'US' : 'GE'; if (!require(ROOT_U).UNITS_OK(key)) continue;
    for (const fc of (/Rifle/.test(key) ? [null] : [0, 1, 2, 3, 4, 5])) { mvTried++;
      const { S, us } = stage(sc, 50 + mvTried, side, [{ key, hex: a, facing: fc }]);
      D.drive(S, moveTo(us, b, order), { sc, seed: 50 + mvTried, max: 14, tag: `GD carretera sc${sc} ${a}->${b} ${key} f${fc}` }); } } }
// Wire (leg) y Roadblock (oruga): sólo Advance; con Move no debe ofrecerse y no hay movimiento
for (const [sc, hs] of [[4, ['B4', 'B5']], [11, ['H12', 'H13']]]) {
  const [a, b] = hs; if (!G.geo(R.createState(sc, { seed: 1 }).map).m[a] || !G.geo(R.createState(sc, { seed: 1 }).map).m[b]) continue;
  for (const [key, mk, order] of [['US_Rifle', 'wire', 'Move'], ['US_Rifle', 'wire', 'Advance'], ['US_M4A3', 'roadblock', 'Move'], ['US_M4A3', 'roadblock', 'Advance'], ['US_M4A3', 'wire', 'Move'], ['US_Rifle', 'roadblock', 'Move']]) {
    for (const fc of (/Rifle/.test(key) ? [null] : [0, 1, 2, 3, 4, 5])) { mvTried++;
      const { S, us } = stage(sc, 90 + mvTried, 'US', [{ key, hex: a, facing: fc }], (S0) => { const id = C.newId(S0, 'm'); S0.markers[id] = { id, type: mk, hex: b, side: 'GE', loc: 'map' }; if (order === 'Advance') S0.matrix[5] = 3; });
      D.drive(S, moveTo(us, b, order), { sc, seed: 90 + mvTried, max: 14, tag: `GD ${mk} sc${sc} ${a}->${b} ${key} ${order}` }); } } }
// brecha de bocage (42.12): oruga cruza un hexside de bocage gastando TODOS los MP
{ const sc = 4; const S0 = R.createState(sc, { seed: 1 }); const t = G.ter(S0.map), g = G.geo(S0.map); let n = 0;
  for (const k of Object.keys(t.edges)) { if (t.edges[k] !== 'bocage' || n >= 6) continue; const [a, b] = k.split('|'); if (g.dirs[a].indexOf(b) < 0) continue; n++;
    for (const fc of [0, 1, 2, 3, 4, 5]) { mvTried++; const { S, us } = stage(sc, 120 + mvTried, 'US', [{ key: 'US_M4A3', hex: a, facing: fc }]);
      D.drive(S, moveTo(us, b, 'Move', { breach: true }), { sc, seed: 120 + mvTried, max: 14, tag: `GD brecha ${a}|${b} f${fc}` }); } } }
// apilamiento En Columna (24.102): pelotón (3) + escuadra (1) hacia un edificio
{ const sc = 12; const S0 = R.createState(sc, { seed: 1 }); const t = G.ter(S0.map), g = G.geo(S0.map); let n = 0;
  for (const h of Object.keys(t.hexes)) { if (t.hexes[h].type !== 'building' || n >= 12) continue; const nb = g.nb[h].find((x) => t.hexes[x].type === 'open' && !t.hexes[x].road); if (!nb) continue; n++;
    for (const fc of [0, 1, 2, 3, 4, 5]) { mvTried++; const { S, us } = stage(sc, 150 + mvTried, 'US', [{ key: 'US_M4A3_PL', hex: h, facing: 0, column: true }, { key: 'US_M4A3', hex: nb, facing: fc }]);
      D.drive(S, moveTo([us[1]], h, 'Move'), { sc, seed: 150 + mvTried, max: 14, tag: `GD columna ${nb}->${h} f${fc}` }); } } }
// ---- melé construida (34.2): columna del objetivo / del tirador, y Minas al SALIR de una fortificación ----
{ const sc = 12; const S0 = R.createState(sc, { seed: 1 }); const t = G.ter(S0.map); let n = 0; const bl = Object.keys(t.hexes).filter((h) => t.hexes[h].type === 'building');
  for (const h of bl) { if (n >= 8) break; n++;
    for (const [aKey, aSide, bKey, bFace, label] of [['GE_Rifle_PL', 'GE', 'US_M4A3', 0, 'objetivo en columna'], ['US_M4A3', 'US', 'GE_Rifle', 0, 'tirador en columna'], ['GE_Rifle', 'GE', 'US_M4A3_PL', 0, 'pelotón en columna'], ['US_Rifle_PL', 'US', 'GE_Rifle', null, 'pelotón vs escuadra']]) {
      mvTried++; const other = aSide === 'US' ? 'GE' : 'US'; const { S, us } = stage(sc, 200 + mvTried, aSide, [{ key: aKey, hex: h, facing: 0 }], (S0b) => { const v = C.spawnUnit(S0b, bKey, other, h, { facing: bFace, loc: 'map' }); if (C.isVeh(v)) C.settleColumn(S0b, v); S0b.matrix[2] = 3; S0b.init = aSide === 'US' ? 8 : -8; });
      const pol = (st, side, la) => { const mt = la.find((a) => a.type === 'meleeTarget'); if (mt) return mt; if (side !== aSide) return la.find((a) => /pass/i.test(a.type)) || null; const ours = us[0];
        const f = la.find((a) => a.type === 'melee' && !a.special && a.unit === ours.id); if (f) return f; const ac = la.find((a) => a.type === 'activate' && a.unit === ours.id); if (ac) return ac;
        const go = la.find((a) => a.type === 'giveOrder' && a.order === 'Fire'); if (go) return go; return la.find((a) => a.type === 'meleeTarget' || a.type === 'begin' || a.type === 'endOrder') || null; };
      D.drive(S, pol, { sc, seed: 200 + mvTried, max: 14, tag: `GD melé ${label} ${h}` }); } } }
{ const sc = 4; for (const [a, b] of [['B4', 'B5'], ['C3', 'C4']]) for (const fk of ['entrenchments', 'pillbox', 'bunker']) { mvTried++;
    const { S, us } = stage(sc, 260 + mvTried, 'US', [{ key: 'US_Rifle', hex: a, facing: null }], (S0b, u2) => { let id = C.newId(S0b, 'm'); S0b.markers[id] = { id, type: 'mines', hex: a, side: 'GE', loc: 'map' }; id = C.newId(S0b, 'm'); S0b.markers[id] = { id, type: fk, hex: a, side: 'US', facing: 0, loc: 'map' }; u2[0].fort = id; });
    D.drive(S, moveTo(us, b, 'Move'), { sc, seed: 260 + mvTried, max: 14, tag: `GD minas salida de ${fk} ${a}->${b}` }); } }

// ---- límite de iniciativa (30.1): no se puede gastar más allá del "20" del rival; el caso frontera (quedar EN 20) sí es legal ----
// ---- unidades de velocidad 0 (obús 155 mm): no se ofrecen para Move/Assault (GA.30.1-c) ----
for (const order of ['Move', 'Assault']) for (const sc of [4, 11]) for (const key of ['US_M1_155mm_Howitzer', 'US_M1_155mm_Howitzer_PL']) { mvTried++;
  const { S, us } = stage(sc, 300 + mvTried, 'US', [{ key, hex: Object.keys(G.geo(R.createState(sc, { seed: 1 }).map).m)[40], facing: 0 }]);
  D.drive(S, (st, side, la) => { if (side !== 'US') return la.find((a) => /pass/i.test(a.type)) || null; return la.find((a) => a.type === 'giveOrder' && a.order === order) || la.find((a) => a.type === 'begin' || a.type === 'endOrder') || null; }, { sc, seed: 300 + mvTried, max: 6, tag: `GD velocidad0 ${order} ${key}` }); }
let badInit = 0;
{ let bad = 0, edge = 0; const edgeSide = {}; const sc = 12;
  for (const side of ['US', 'GE']) for (const cmdCost of [1, 2]) for (const seed of [11, 12, 13]) {
    const S = D.playable(sc, seed); S.phase = 'play'; S.placement = null; S.pending = null; S.turnEnd = null;
    S.matrix = new Array(11).fill(0); S.matrix[4] = 1; S.order = { side, row: 4, name: 'Move', via: null, stage: 'prep', activated: [], autoEnd: false };
    S.init = side === 'US' ? -(20 - cmdCost) : (20 - cmdCost); // tras pagar cmdCost queda exactamente en el límite
    const own = C.unitList(S).filter((u) => u.side === side && u.loc === 'map' && !u.hit && (!C.isVeh(u) || true));
    for (const delta of [0, 1]) { const S2 = JSON.parse(JSON.stringify(S)); S2.init += side === 'US' ? -delta : delta; // delta=1: pasaría del límite
      const la = R.legalActions(S2, side).filter((a) => a.type === 'activate');
      for (const a of la) { const u = S2.units[a.unit]; const c = C.activationCost(S2, u); const after = side === 'US' ? S2.init - c : S2.init + c;
        if (Math.abs(after) > 20) { bad++; console.log('✗ GD.30.1-limite: se ofrece activar con coste', c, 'init', S2.init, side); } }
      if (delta === 0) { const ac = la.find((a) => C.activationCost(S2, S2.units[a.unit]) === cmdCost); if (ac) { const S3 = JSON.parse(JSON.stringify(S2)); const S4 = R.apply(S3, ac, C.makeRng(1), {}).state; if (Math.abs(S4.init) !== 20) { bad++; console.log('✗ GD.30.1-limite: tras pagar hasta el límite init', S4.init); } }
        const hit = la.some((a) => C.activationCost(S2, S2.units[a.unit]) === cmdCost); if (hit) { edge++; edgeSide[side] = (edgeSide[side] || 0) + 1; } } }
  }
  for (const sd of ['US', 'GE']) if (!edgeSide[sd]) { bad++; console.log('✗ GD.30.1-limite: lado', sd, 'sin caso frontera ofrecido'); }
  if (!edge) { bad++; console.log('✗ GD.30.1-limite: ningún caso frontera (quedar EN 20) ofrecido'); }
  if (bad) { badInit = bad; } else console.log('GD.30.1-limite ok, casos frontera', edge); }
const n = D.report();
const need = { 'GF.44.1-a': 5, 'GF.34.15-z': 10, 'GM.35.1-b': 20, 'GM.24.102-a': 5, 'GM.42.12-a': 1, 'GR.34.22-a': 4, 'GR.43.3-c': 2 }; let miss = 0;
for (const [k, v] of Object.entries(need)) { const c = D.checked[k] || 0; if (c < v) { console.log(`✗ GD.cobertura ${k}: sólo ${c} comprobaciones (<${v}): el duelo no llegó a producirse`); miss++; } }
console.log(`G.D duelos: ${tried} estados, ${Object.keys(D.checked).length} IDs comprobados, HEAT/APCR ${D.checked['GF.44.1-a'] || 0}, flanco ${D.checked['GF.34.15-z'] || 0}, violaciones ${n}, movimientos construidos ${mvTried}`);
process.exit(n || miss || badInit ? 1 : 0);
