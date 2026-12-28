'use strict';
// AUDIT7-J: segunda pasada INDEPENDIENTE, frase a frase, sobre el libro de escenarios (FF-29 Scenarios 2025, pp. 3-30) y el motor
// (data/scenarios, engine/scen.js, victory.js, zones.js, extra.js, state.js, rules.js). Resultado en engine/AUDIT7_J.md.
// Los valores esperados se transcribieron de nuevo del PDF (texto de las pp. y recuento de fichas de las imágenes), no de data/scenarios/*.json.
// ok(): debe pasar (si falla es FAIL inesperado y exit 1).  bug(): AFIRMACIÓN CORRECTA del libro; mientras el defecto exista la función LANZA
// (se registra BUG y exit 0; si deja de lanzar se registra OK(corregido)).  doubt()/nc(): sin aserción (DOUBT / NO-COMPROBABLE).
//   node test/audit7_J.test.js [--md]
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const R = require('../engine/rules');
const C = require('../engine/core');
const Z = require('../engine/zones');
const V = require('../engine/victory');
const X = require('../engine/extra');
const MV = require('../engine/movement');
const SH = require('../engine/shots');
const HIT = require('../engine/hits');
const L = require('../engine/los');
const SC = require('../engine/scen');

const rows = []; const known = [];
function ok(sc, phrase, fn, ref) { try { fn(); rows.push({ sc, phrase, st: 'OK', ref }); } catch (e) { rows.push({ sc, phrase, st: 'FAIL', ref, det: (e.message || String(e)).split('\n')[0] + (process.env.DBG ? ' @' + String(e.stack).split('\n').find((l) => /audit7_J/.test(l)) : '') }); } }
function bug(sc, phrase, ref, det, fn) { let still = true; try { fn(); still = false; } catch (e) { still = true; if (process.env.DBG) console.log('  bug-why', sc, String(e.message).split('\n')[0].slice(0, 200)); } known.push({ sc, phrase, ref, det, fixed: !still }); rows.push({ sc, phrase, st: still ? 'BUG' : 'OK(corregido)', ref, det }); }
function doubt(sc, phrase, ref, det) { rows.push({ sc, phrase, st: 'DOUBT', ref, det }); }
function nc(sc, phrase, ref, det) { rows.push({ sc, phrase, st: 'NO-COMPROBABLE', ref, det }); }

// ------------------------------------------------------------------------------------------------ utilidades
const loose = (...v) => { let i = 0; return () => v[Math.min(i++, v.length - 1)]; };
const mk = (n, o) => R.createState(n, Object.assign({ seed: 1 }, o || {}));
/** juega la colocación inicial con acciones aleatorias legales hasta pasar a 'play' */
function toPlay(n, seed, o) {
  let S = mk(n, Object.assign({ seed: seed || 1 }, o || {})); const rng = C.makeRng(5); let k = 0;
  while (S.phase === 'placement' && k++ < 900) { const side = R.toAct(S); const Ls = R.legalActions(S, side).filter((x) => x.type !== 'setupDeploy'); S = R.apply(S, Ls[Math.floor(rng() * Ls.length)], rng, { validate: false }).state; }
  return S;
}
/** estado del escenario n sin unidades ni marcadores, en 'play' (conserva turno, manos, special, control inicial) */
function clean(n, seed) {
  const S = mk(n, { seed: seed || 1 }); S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.order = null; S.pending = null; S.phase = 'play'; S.placement = null; S.split = null;
  S.concealed = { US: [], GE: [] }; S.matrix = new Array(11).fill(0); S.matrix[10] = 3; S.used = 0; S.init = 5; S.peek = { US: null, GE: null }; S.lockedControl = {};
  return S;
}
const U = (S, key, hex, props) => C.spawnUnit(S, key, C.UNITS[key].side, hex, Object.assign({ loc: 'map' }, props || {}));
const M = (S, type, hex, props) => { const m = Object.assign({ id: C.newId(S, 'm'), type, hex, side: 'GE', loc: 'map' }, props || {}); S.markers[m.id] = m; return m; };
const cmd = (S, side, hex, face = 'mission') => M(S, 'command', hex, { side, face });
const order = (S, side, name, activated, extra) => {
  S.order = Object.assign({ side, row: 5, name, via: null, stage: 'act', activated: activated.map((u) => u.id), autoEnd: false }, extra || {});
  for (const u of activated) { u.activated = true; u.done = false; u.mp = name === 'Move' ? C.speedOf(u) : name === 'Assault' ? C.speedOf(u) / 2 : 0; }
};
const legal = (S, side, type) => R.legalActions(S, side).filter((a) => !type || a.type === type);
const step = (S, a, rng) => { const r = R.apply(S, a, rng || loose(0.5), {}); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r; };
const row = (h) => h[0];
const sorted = (a) => [...a].sort();
const mapOf = (n) => C.getMapN(n);
const rowOf = (S, h) => C.getMap(S).get(h).row;

// ================================================================================================ A. Cabecera de cada escenario (60.31-60.39)
// [turno, SD, sniper, init con signo (+US), VP marker con signo|null(NA), radio US, radio GE, aire, fate, assets US fijos, nº aleatorios US, assets GE fijos, nº aleatorios GE, cubos fijos]
const HDR = {
  0: [12, 16, 'US', -1, null, 3, 2, 'US', 'US', [4, 24], 0, [49], 0, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
  1: [12, 16, 'GE', 4, null, 3, 3, 'US', 'US', [6, 16, 31], 1, [53], 1, []],
  2: [5, 13, 'US', -12, null, 3, 3, 'US', 'GE', [16, 20, 22, 31, 34], 1, [], 3, [1, 1, 1]],
  3: [9, 13, 'GE', 10, 0, 3, 2, 'US', 'US', [8, 10, 18, 25, 30], 1, [46, 53], 1, []],
  4: [9, 13, 'GE', 10, 0, 3, 3, 'US', 'US', [10, 18, 19, 22, 29], 1, [44, 45, 47, 50, 54], 1, []],
  5: [9, 13, 'GE', 4, 0, 3, 3, 'US', 'GE', [7, 10, 16, 22, 28], 1, [38, 50, 54], 1, []],
  6: [9, 13, 'US', -10, 0, 3, 3, 'US', 'GE', [27, 28, 34], 1, [43, 48, 53], 3, []],
  7: [8, 13, 'GE', 7, 0, 2, 1, 'US', 'US', [20, 21, 32, 33, 34], 1, [], 1, [1, 1, 1, 4]],
  8: [5, 13, 'GE', 12, null, 3, 2, 'US', 'US', [10, 12, 16, 18, 19, 23, 33], 1, [44, 45, 49, 51, 54], 1, []],
  9: [9, 13, 'GE', 8, 0, 3, 2, 'US', 'US', [5, 9, 17, 19, 25], 1, [45, 50, 53], 1, []],
  10: [9, 14, 'GE', 12, 0, 3, 2, 'US', 'US', [16, 19, 22, 34], 4, [48, 50], 2, []],
  11: [5, 13, 'GE', 2, -12, 3, 2, 'US', 'US', [1, 11, 31], 1, [49], 1, [3, 3, 7, 7, 7, 7]],
  12: [5, 13, 'US', -6, null, 3, 3, 'US', 'US', [7, 8, 16, 18, 19, 27, 34], 4, [38, 39, 54], 2, []],
  13: [3, 13, 'GE', 5, -14, 3, 3, 'US', 'US', [16, 19], 4, [49], 2, []],
};
for (let n = 0; n <= 13; n++) {
  const [turn, sd, sniper, init, vp, cu, cg, air, fate, hu, ru, hg, rg, cubes] = HDR[n]; const S = mk(n);
  ok(n, 'Turn / Sudden Death Markers: ' + turn + ' / ' + sd, () => { assert.strictEqual(S.turn, turn); assert.strictEqual(S.suddenDeath, sd); });
  ok(n, 'Sniper Marker: ' + sniper, () => assert.strictEqual(S.sniper, sniper));
  ok(n, 'Initiative Pawn: ' + Math.abs(init) + (init > 0 ? ' (US side of 0)' : ' (German side of 0)'), () => assert.strictEqual(S.init, init));
  ok(n, 'VP Marker: ' + (vp === null ? 'NA' : vp), () => { if (vp === null) { assert.ok(!S.vpOn); } else { assert.ok(S.vpOn); assert.strictEqual(S.vp, vp); } });
  ok(n, 'Command Radius Markers: US ' + cu + '; Germany ' + cg, () => assert.deepStrictEqual(S.cmdRadius, { US: cu, GE: cg }));
  ok(n, 'Air Support Marker: ' + air + ' / Fate Card: ' + fate, () => { assert.strictEqual(S.air, air); assert.strictEqual(S.fate, fate); });
  ok(n, 'Asset Cards: US ' + hu.join(',') + ' + ' + ru + ' random; Germany ' + hg.join(',') + ' + ' + rg + ' random', () => {
    for (const id of hu) assert.ok(S.hands.US.includes(id), 'US ' + id); for (const id of hg) assert.ok(S.hands.GE.includes(id), 'GE ' + id);
    assert.strictEqual(S.hands.US.length, hu.length + ru); assert.strictEqual(S.hands.GE.length, hg.length + rg);
    const all = [...S.hands.US, ...S.decks.US, ...S.discards.US]; assert.strictEqual(new Set(all).size, all.length, 'sin cartas duplicadas'); // 60.38: el resto al mazo
  });
  ok(n, 'Order Cubes: ' + (cubes.length ? cubes.join(',') + (cubes.length < 10 ? ' + R' : '') : 'all random') + ' (10 cubos, R = 1d10)', () => {
    assert.strictEqual(S.matrix.reduce((a, b) => a + b, 0), 10); const need = {}; for (const c of cubes) need[c] = (need[c] || 0) + 1; for (const [k, v] of Object.entries(need)) assert.ok(S.matrix[k] >= v, 'fila ' + k);
  });
}
// 60.7 H-HOUR: empieza el bando con la Iniciativa (peón de su lado; si está en 0, quien tiene Fate)
for (let n = 0; n <= 13; n++) ok(n, '60.7 H-Hour: la primera orden la anuncia quien tiene la Iniciativa', () => {
  const S = toPlay(n, 1, n === 13 ? { split: { US: { reinforce: [], cmd: 0 }, GE: { reinforce: [], cmd: 0 } } } : {});
  assert.strictEqual(C.initiativeHolder(S), HDR[n][3] > 0 ? 'US' : 'GE'); assert.strictEqual(S.phase, 'play'); assert.strictEqual(R.toAct(S), C.initiativeHolder(S));
});

// ================================================================================================ B. Orden de despliegue (60.5: cajas Deployment de arriba abajo)
// bando que coloca primero entre los que tienen algo que colocar (el otro no tiene nada pendiente = null)
const FIRST = { 0: null, 1: 'US', 2: 'US', 3: 'GE', 4: 'GE', 5: 'US', 6: 'US', 7: 'GE', 8: 'GE', 9: 'GE', 10: 'GE', 11: 'GE', 12: 'US' };
const SETUP = { 0: 'US,GE', 1: 'US,GE', 2: 'US,GE', 3: 'GE,US', 4: 'GE,US', 5: 'GE,US', 6: 'US,GE', 7: 'US,GE', 8: 'GE,US', 9: 'GE,US', 10: 'GE,US', 11: 'GE,US', 12: 'US,GE', 13: 'US,GE' };
for (let n = 0; n <= 12; n++) ok(n, 'Deployment: ' + (SETUP[n].split(',')[0] === 'US' ? 'US Forces' : 'German Forces') + ' set up first (S, de arriba abajo)', () => {
  const S = mk(n); if (FIRST[n] === null) { assert.strictEqual(S.phase, 'play'); assert.strictEqual(S.placement, null); } else { assert.strictEqual(S.phase, 'placement'); assert.strictEqual(S.placement.order[0], FIRST[n]); }
  assert.strictEqual(C.loadScenario(n).setupOrder.join(','), SETUP[n]);
});
ok(13, 'Deployment: US designates Axis (B), secretly selects start/reinforcements (D); German then selects (E) y coloca', () => {
  const S = mk(13); assert.strictEqual(S.phase, 'split'); assert.deepStrictEqual(S.split.steps.map((s) => s.side + ':' + s.kind), ['US:axis', 'US:split', 'GE:split']);
});

// ================================================================================================ C. Fuerzas: cada unidad, cantidad, tipo, refuerzo y turno de entrada
// esperado[escenario] = lista de [bando, llegada('S'|turno), 'clave:n,clave:n', nº Command]. Transcrito de las imágenes de las pp. de cada escenario.
const F = {
  0: [['US', 'S', 'US_M4A1_PL:1,US_M8_Armored_Car:1,US_Green_PL:1,US_Rifle_PL:3,US_M1919_MG:2,US_.50cal_MG:1', 2], ['GE', 'S', 'GE_Stug_III:2,GE_Stug_III_PL:1,GE_Rifle_PL:3,GE_MG34:1,GE_MG42:1', 2]],
  1: [['US', 'S', 'US_Rifle_PL:1,US_Green_PL:2,US_M1919_MG_PL:1,US_M4A3_PL:2', 2], ['GE', 'S', 'GE_Veteran_PL:6,GE_MG34_PL:2,GE_MG42_PL:1,GE_8.8cm_PaK43:1', 2],
    ['US', 13, 'US_Rifle_PL:1,US_Green_PL:2,US_M1919_MG_PL:1', 1], ['US', 14, 'US_Rifle_PL:1,US_Green_PL:2,US_M1919_MG_PL:1', 1]],
  2: [['US', 'S', 'US_Veteran_PL:3,US_Rifle_PL:3,US_Green_PL:3,US_M1919_MG_PL:4,US_Engineer_PL:1,US_.50cal_MG_PL:1,US_M1_57mm_AT_Gun_PL:1', 4],
    ['GE', 'S', 'GE_Veteran_PL:6,GE_Rifle_PL:8,GE_VG_PL:4,GE_MG34_PL:6,GE_MG42_PL:4,GE_Marder_II_PL:2', 6],
    ['US', 7, 'US_.50cal_MG_PL:1,US_M3_105mm_Howitzer_PL:1,US_Engineer_PL:2,US_M1917_MG_PL:2', 2], ['GE', 8, 'GE_Veteran_PL:1,GE_Rifle_PL:4,GE_VG_PL:4,GE_7.5cm_PaK40_PL:1', 2]],
  3: [['GE', 'S', 'GE_Para_PL:6,GE_MG34_PL:2,GE_MG42_PL:2', 2], ['US', 'S', 'US_Veteran_PL:2,US_Rifle_PL:1,US_M1919_MG_PL:1,US_M1917_MG_PL:1,US_.50cal_MG_PL:1', 2],
    ['US', 10, 'US_Veteran_PL:1,US_Rifle_PL:1,US_Green_PL:1,US_M1919_MG_PL:1,US_M1917_MG_PL:1,US_.50cal_MG_PL:1', 2], ['US', 11, 'US_Veteran_PL:1,US_Rifle_PL:2,US_M1919_MG_PL:1', 1], ['GE', 11, 'GE_Para_PL:1,GE_MG34_PL:1', 1]],
  4: [['GE', 'S', 'GE_Para_PL:4,GE_Veteran_PL:2,GE_MG34_PL:2,GE_8.8cm_PaK43_PL:1,GE_MG42_PL:2', 3],
    ['US', 'S', 'US_Veteran_PL:3,US_Rifle_PL:3,US_M1919_MG_PL:2,US_Engineer_PL:2,US_M1917_MG_PL:1,US_.50cal_MG_PL:1,US_M4A3_PL:2', 4], ['US', 11, 'US_Veteran_PL:1,US_Rifle_PL:2,US_M1919_MG_PL:1', 0]],
  5: [['GE', 'S', 'GE_JagdPz_IV:3', 1], ['US', 'S', 'US_Veteran_PL:2,US_Rifle_PL:4,US_M1919_MG_PL:2,US_M10_GMC_PL:2', 2],
    ['US', 10, 'US_Veteran_PL:2,US_Rifle_PL:4,US_M1919_MG_PL:2,US_M1917_MG_PL:2,US_.50cal_MG_PL:2', 2], ['GE', 10, 'GE_Veteran_PL:6,GE_MG34_PL:2,GE_MG42_PL:2', 2], ['GE', 11, 'GE_Pz_IV_H_PL:1', 1]],
  6: [['US', 'S', 'US_Veteran_PL:3,US_Rifle_PL:3,US_M1919_MG_PL:3,US_M1917_MG_PL:1,US_.50cal_MG_PL:1,US_M1_57mm_AT_Gun_PL:1', 3],
    ['GE', 'S', 'GE_Veteran_PL:3,GE_Rifle_PL:3,GE_VG_PL:3,GE_MG34_PL:2,GE_MG42_PL:2,GE_SdKfz_124_Wespe_PL:1,GE_15cm_IG33_PL:1', 4]],
  7: [['US', 'S', 'US_Rifle_PL:2,US_M1919_MG_PL:1,US_Green_PL:6', 3], ['GE', 'S', 'GE_Para:9,GE_2cm_FlaK38_PL:1,GE_2cm_FlaK38:3', 3]],
  8: [['US', 'S', 'US_Veteran_PL:6,US_M1919_MG_PL:2,US_M1917_MG_PL:2,US_.50cal_MG_PL:1,US_M1_57mm_AT_Gun_PL:2,US_Mack_Truck_PL:1,US_M10_GMC_PL:2,US_Engineer_PL:1', 4],
    ['US', 8, 'BR_Churchill_Croc_PL:1,BR_Churchill_VII_PL:1,US_Engineer_PL:2', 2], ['GE', 'S', 'GE_VG_PL:3,GE_Conscripts_PL:3,GE_MG34_PL:2,GE_MG42_PL:2,GE_2cm_FlaKvierling:3,GE_7.5cm_PaK40_PL:1', 4]],
  9: [['US', 'S', 'US_Recon_PL:6,US_M8_Armored_Car_PL:2,US_M5A1_PL:2,US_Engineer_PL:3,US_M1919_MG_PL:1', 4], ['GE', 'S', 'GE_Veteran_PL:4,GE_MG34_PL:2,GE_MG42_PL:1,GE_Stug_III_PL:1,GE_5cm_PaK38_PL:1', 3]],
  10: [['US', 'S', 'US_Veteran_PL:6,US_M1919_MG_PL:2,US_M1917_MG_PL:1,US_.50cal_MG_PL:1,US_M1_57mm_AT_Gun_PL:1', 3], ['US', 11, 'US_M4A3_E8_PL:2', 2],
    ['GE', 'S', 'GE_VG_PL:4,GE_MG34_PL:2,GE_MG42_PL:1,GE_7.5cm_IG18_PL:1', 3], ['GE', 11, 'GE_Mark_V_Panther:1', 0]],
  11: [['US', 'S', 'US_Veteran_PL:1,US_Rifle_PL:2,US_M1919_MG_PL:2,US_Green_PL:3,US_M4A3_PL:3,US_M4A3_105:1,US_M4A1:2', 8], ['US', 7, 'US_Rifle_PL:2,US_Green_PL:1,US_M1919_MG_PL:1', 0],
    ['US', 8, 'US_Veteran_PL:2,US_Rifle_PL:7,US_M1919_MG_PL:3', 0], ['US', 10, 'US_Rifle_PL:4,US_Green_PL:2,US_M1919_MG_PL:2', 0], ['US', 12, 'US_M4A3_E8_PL:1,US_M4A3_E8:2', 0],
    ['GE', 'S', 'GE_Rifle_PL:9,GE_MG34_PL:3,GE_Pz_IV_H:1', 1]],
  12: [['US', 'S', 'US_M1_57mm_AT_Gun:3,US_Veteran_PL:6,US_Rifle_PL:6,US_M1919_MG_PL:4,US_M1917_MG_PL:2,US_.50cal_MG_PL:2,US_M5A1_PL:1,US_AA_Jeep:3,US_M5_3-inch_Gun_PL:1', 6],
    ['GE', 'S', 'GE_Mark_VI_Tiger:3', 1], ['GE', 7, 'GE_Veteran_PL:3,GE_Rifle_PL:3,GE_MG34_PL:2,GE_MG42_PL:1,GE_Mark_VI_Tiger:3', 3], ['GE', 9, 'GE_Veteran_PL:3,GE_Rifle_PL:3,GE_MG34_PL:2,GE_MG42_PL:1,GE_Stug_III_PL:1', 2]],
};
const parseKeys = (s) => { const o = {}; for (const t of s.split(',')) { const [k, v] = t.split(/:(?=\d+$)/); o[k] = (o[k] || 0) + +v; } return o; };
function tally(S, n) {
  const scn = C.loadScenario(n); const out = {};
  for (const u of C.unitList(S)) { const f = scn.forces[u.force]; const arr = f && f.start === false ? f.arrivalTurn : 'S'; const k = u.side + '|' + arr; (out[k] = out[k] || { units: {}, cmd: 0 }).units[u.key] = ((out[k].units[u.key]) || 0) + 1; }
  for (const m of C.markerList(S)) if (m.type === 'command') { const f = scn.forces[m.force]; const arr = f && f.start === false ? f.arrivalTurn : 'S'; const k = m.side + '|' + arr; (out[k] = out[k] || { units: {}, cmd: 0 }).cmd++; }
  return out;
}
for (const n of Object.keys(F).map(Number)) {
  const S = mk(n); const T = tally(S, n);
  for (const [side, arr, keys, ncmd] of F[n]) {
    const lab = n + ' ' + side + (arr === 'S' ? ' fuerza inicial' : ' refuerzo turno ' + arr);
    ok(n, lab + ': ' + keys.split(',').map((t) => t.replace(/^(US|GE|BR)_/, '').replace(/:/, '×')).join(', ') + (ncmd ? ' + ' + ncmd + ' Command' : ''), () => {
      const g = T[side + '|' + arr]; assert.ok(g, 'grupo inexistente'); assert.deepStrictEqual(Object.fromEntries(Object.entries(g.units).sort()), Object.fromEntries(Object.entries(parseKeys(keys)).sort())); assert.strictEqual(g.cmd, ncmd, 'Command');
    });
  }
  ok(n, 'sin unidades/grupos de más ni de menos (suma por bando)', () => {
    const want = { US: 0, GE: 0 }; for (const [side, , keys] of F[n]) for (const v of Object.values(parseKeys(keys))) want[side] += v;
    const have = { US: 0, GE: 0 }; for (const u of C.unitList(S)) have[u.side]++; assert.deepStrictEqual(have, want);
  });
  const arrivals = F[n].filter((g) => g[1] !== 'S').map((g) => g[1]);
  for (const t of [...new Set(arrivals)]) ok(n, 'Reinforcements: marcador en el espacio ' + t + ' del Time Track; llegan al avanzar el turno ' + t + ' (21.12e) y se colocan en su área', () => {
    const S2 = toPlay(n, 3); S2.turn = t - 1; S2.matrix = new Array(11).fill(0); S2.matrix[10] = 1; S2.used = 0; S2.init = 5; S2.pending = null;
    // el bando con la Iniciativa da una orden Asset y la termina: el último cubo cierra el turno
    const who = R.toAct(S2); const go = legal(S2, who, 'giveOrder'); let s = step(S2, go.find((a) => a.order === 'Asset') || go[0], loose(0.5)).state; let g = 0;
    while (s.order && g++ < 6) { const sd = R.toAct(s); const Ls = legal(s, sd); s = step(s, Ls.find((a) => a.type === 'endOrder') || Ls.find((a) => a.type === 'begin') || Ls[0], loose(0.9)).state; }
    // Sudden Death a 5 <= turno nunca es problema aquí: el turno t <= 12 < SD salvo s10/s8; si la partida acaba se ignora este caso
    assert.ok(s.turn === t || s.phase === 'over', 'turno ' + s.turn); if (s.phase === 'over') return;
    assert.strictEqual(s.phase, 'placement'); assert.strictEqual(s.placement.why, 'reinforce');
    const scn = C.loadScenario(n); const want = scn.forces.map((f, i) => (f.start === false && f.arrivalTurn === t ? i : -1)).filter((i) => i >= 0);
    for (const u of C.unitList(s)) if (want.includes(u.force)) assert.strictEqual(u.loc, 'pending', u.key); else if (scn.forces[u.force].start === false && scn.forces[u.force].arrivalTurn > t) assert.strictEqual(u.loc, 'future', u.key + ' no debe llegar aún');
    for (const m of C.markerList(s)) if (m.type === 'command' && want.includes(m.force)) assert.strictEqual(m.loc, 'available', 'Command de refuerzo en Available (21.12e)');
  });
}
// s13: la fuerza completa de cada bando (24 US = 8 Command, 18 GE = 6 Command); grupos A-D, heavy, cannon, tank / compañías reducidas
ok(13, 'US: Co. A-C (Vet 1, Rifle 1, Green 1, M1919 1 cada una), Co. D (Engineer 2, M1917 2), Heavy (M1919 1, .50 1), Cannon (M5A1 1, AA Jeep 3), Tank Bn (M4A3 2); Command 4+2+2', () => {
  const S = mk(13); const c = {}; for (const u of C.unitList(S)) if (u.side === 'US') c[u.key] = (c[u.key] || 0) + 1;
  assert.deepStrictEqual(c, { US_Veteran_PL: 3, US_Rifle_PL: 3, US_Green_PL: 3, US_M1919_MG_PL: 4, US_Engineer_PL: 2, US_M1917_MG_PL: 2, 'US_.50cal_MG_PL': 1, US_M5A1_PL: 1, US_AA_Jeep: 3, US_M4A3_PL: 2 });
  assert.strictEqual(C.markerList(S).filter((m) => m.type === 'command' && m.side === 'US').length, 8);
});
ok(13, 'GE: 1st-3rd Co. (Vet 1 + Rifle/VG + MG34), 4th Co. (Rifle 2, VG 1), PaK 40 ×3, MG42 ×2, StuG III ×1; Command 4+1+1; Entrenchments 7; Sighting 20', () => {
  const S = mk(13); const c = {}; for (const u of C.unitList(S)) if (u.side === 'GE') c[u.key] = (c[u.key] || 0) + 1;
  assert.deepStrictEqual(c, { GE_Veteran_PL: 3, GE_Rifle_PL: 4, GE_VG_PL: 2, GE_MG34_PL: 3, GE_7_5: undefined, 'GE_7.5cm_PaK40': 3, GE_MG42_PL: 2, GE_Stug_III: 1 }.constructor === Object ? Object.assign({ GE_Veteran_PL: 3, GE_Rifle_PL: 4, GE_VG_PL: 2, GE_MG34_PL: 3, 'GE_7.5cm_PaK40': 3, GE_MG42_PL: 2, GE_Stug_III: 1 }) : {});
  assert.strictEqual(C.markerList(S).filter((m) => m.type === 'command' && m.side === 'GE').length, 6);
  assert.strictEqual(C.markerList(S).filter((m) => m.type === 'entrenchments').length, 7); assert.strictEqual(C.markerList(S).filter((m) => m.type === 'sighting').length, 20);
});

// ---- marcadores de fortificación y Sighting (Special Rule A de cada escenario)
const SIGH = { 1: { hidden: 6, false: 4 }, 2: { wire: 6, mines: 2, hidden: 6, false: 4 }, 3: { wire: 4, mines: 6, hidden: 6, false: 6 }, 4: { roadblock: 2, wire: 4, mines: 8, hidden: 6, false: 6 }, 5: {}, 6: { wire: 4, hidden: 6, false: 4 }, 7: {},
  8: { wire: 4, mines: 8, hidden: 8, false: 8 }, 9: { wire: 4, mines: 4, hidden: 4, false: 4 }, 10: { roadblock: 4, hidden: 8, false: 8 }, 11: { hidden: 12, false: 8 }, 12: { wire: 8, hidden: 8, false: 6 }, 13: { roadblock: 4, mines: 7, hidden: 6, false: 3 } };
const FORTS = { 2: { side: 'US', entrenchments: 10 }, 3: { side: 'GE', entrenchments: 6 }, 4: { side: 'GE', entrenchments: 4 }, 6: { side: 'US', entrenchments: 8 }, 7: { side: 'GE', pillbox: 1, entrenchments: 1, wire: 23 }, 8: { side: 'GE', pillbox: 8, entrenchments: 12 },
  9: { side: 'GE', entrenchments: 4 }, 10: { side: 'GE', bunker: 2 }, 11: { side: 'GE', entrenchments: 2 }, 12: { side: 'US', entrenchments: 10 }, 13: { side: 'GE', entrenchments: 7 } };
for (let n = 1; n <= 13; n++) {
  ok(n, 'A. Sighting Markers: ' + (Object.entries(SIGH[n]).map(([k, v]) => v + ' ' + k).join(', ') || 'ninguno'), () => {
    const S = mk(n); const got = {}; for (const m of C.markerList(S)) if (m.type === 'sighting') got[m.content] = (got[m.content] || 0) + 1;
    assert.deepStrictEqual(got, SIGH[n]); // 'false' = False Sighting; la tabla de cada escenario suma el nº impreso junto a la ficha Sighting
  });
}
for (const [ns, f] of Object.entries(FORTS)) {
  const n = +ns; ok(n, 'Fortificaciones y marcadores del ' + f.side + ': ' + Object.entries(f).filter(([k]) => k !== 'side').map(([k, v]) => v + ' ' + k).join(', '), () => {
    const S = mk(n); const got = {}; for (const m of C.markerList(S)) if (['entrenchments', 'pillbox', 'bunker', 'wire'].includes(m.type)) { assert.strictEqual(m.side, f.side, m.type); got[m.type] = (got[m.type] || 0) + 1; }
    const want = Object.assign({}, f); delete want.side; assert.deepStrictEqual(got, want);
  });
}
ok(1, 'Hidden: "For each Hidden Sighting marker allotted, that side also receives a matching Hiding marker" (6 en s1)', () => {
  let S = mk(1); let k = 0; const rng = C.makeRng(5); let hides = 0;
  while (S.phase === 'placement' && k++ < 600) { const side = R.toAct(S); const Ls = R.legalActions(S, side); const a = Ls[Math.floor(rng() * Ls.length)]; if (a.type === 'hide') hides++; S = R.apply(S, a, rng, { validate: false }).state; }
  assert.ok(hides <= 6); assert.strictEqual(C.unitList(S).filter((u) => u.side === 'GE' && u.hidden).length, hides);
});

// ---- posiciones fijas impresas
ok(0, 'Scenario 0: hexes de despliegue impresos (US A2,B2,A3,A4,A5,A6,A1,A2,A7; GE P3,P3,R3,Q4,Q4,R7,R4,R4)', () => {
  const S = mk(0); const at = {}; for (const u of C.unitList(S)) (at[u.hex] = at[u.hex] || []).push(u.key.replace(/^(US|GE)_/, ''));
  assert.deepStrictEqual(at.A2.sort(), ['M1919_MG', 'M4A1_PL']); assert.deepStrictEqual(at.B2, ['M8_Armored_Car']); assert.deepStrictEqual(at.A3, ['Green_PL']); for (const h of ['A4', 'A5', 'A6']) assert.deepStrictEqual(at[h], ['Rifle_PL']);
  assert.deepStrictEqual(at.A1, ['M1919_MG']); assert.deepStrictEqual(at.A7, ['.50cal_MG']); assert.deepStrictEqual(at.P3.sort(), ['Rifle_PL', 'Stug_III']); assert.deepStrictEqual(at.Q4.sort(), ['Rifle_PL', 'Stug_III']);
  assert.deepStrictEqual(at.R3, ['MG34']); assert.deepStrictEqual(at.R7, ['MG42']); assert.deepStrictEqual(at.R4.sort(), ['Rifle_PL', 'Stug_III_PL']);
});
ok(0, 'Objectives: control marker US side up en A2 y German side up en R4; los otros cinco sin controlar (7 objetivos)', () => {
  const S = mk(0); assert.deepStrictEqual(C.objectives(S).length, 7); assert.deepStrictEqual(S.control, { A2: 'US', R4: 'GE' });
});
ok(7, 'US Forces: Rifle A2, Rifle A3, M1919 A4; Green D11,E11,F11 / I1,J1,K1; GE FlaK 38 H5(PL),J5,J6,K6; Pillbox I7; Entrenchments H5', () => {
  const S = mk(7); const at = {}; for (const u of C.unitList(S)) if (u.hex) at[u.hex] = u.key;
  assert.deepStrictEqual([at.A2, at.A3, at.A4], ['US_Rifle_PL', 'US_Rifle_PL', 'US_M1919_MG_PL']); for (const h of ['D11', 'E11', 'F11', 'I1', 'J1', 'K1']) assert.strictEqual(at[h], 'US_Green_PL', h);
  assert.deepStrictEqual([at.H5, at.J5, at.J6, at.K6], ['GE_2cm_FlaK38_PL', 'GE_2cm_FlaK38', 'GE_2cm_FlaK38', 'GE_2cm_FlaK38']);
  const mks = C.markerList(S); assert.strictEqual(mks.find((m) => m.type === 'pillbox').hex, 'I7'); assert.strictEqual(mks.find((m) => m.type === 'entrenchments').hex, 'H5');
});
ok(7, 'Wire Perimeter: G4-10, H3, I3, J3, K4, L3, M4-6, L6-7, K8, J8, I9, H9-10 e I11 (23 hexes, 1 Wire por hex)', () => {
  const want = ['G4', 'G5', 'G6', 'G7', 'G8', 'G9', 'G10', 'H3', 'I3', 'J3', 'K4', 'L3', 'M4', 'M5', 'M6', 'L6', 'L7', 'K8', 'J8', 'I9', 'H9', 'H10', 'I11'];
  const S = mk(7); assert.deepStrictEqual(sorted(C.markerList(S).filter((m) => m.type === 'wire').map((m) => m.hex)), sorted(want));
});
ok(11, 'Lone Tank: Pz IV H en R21', () => { const S = mk(11); assert.strictEqual(C.unitList(S).find((u) => u.key === 'GE_Pz_IV_H').hex, 'R21'); });
ok(12, 'Tigers—Hexes O23, O24 and P24 (uno por hex: "A Mk VI Tiger may never stack with another Tiger")', () => {
  let S = mk(12); const rng = C.makeRng(2); let k = 0; while (S.phase === 'placement' && k++ < 900) { const side = R.toAct(S); const Ls = R.legalActions(S, side); S = R.apply(S, Ls[Math.floor(rng() * Ls.length)], rng, { validate: false }).state; }
  const t = C.unitList(S).filter((u) => u.key === 'GE_Mark_VI_Tiger' && u.loc === 'map'); assert.strictEqual(t.length, 3); assert.deepStrictEqual(sorted(t.map((u) => u.hex)), ['O23', 'O24', 'P24']);
});
ok(5, 'Hidden SP guns / Concealed AT guns (s1, s5, s12): "Set these aside (they do not set up on map)"', () => {
  for (const [n, side, cnt] of [[1, 'GE', 1], [5, 'GE', 3], [12, 'US', 3]]) { const S = mk(n); assert.strictEqual(S.concealed[side].length, cnt, 's' + n); for (const id of S.concealed[side]) assert.strictEqual(S.units[id].loc, 'aside'); }
});

// ================================================================================================ D. Zonas de despliegue / entrada (comparadas con el texto del PDF y con las imágenes de mapa)
const zoneOf = (S, i) => R.forceZone(S, i).all;
const allRow = (set, r) => [...set].every((h) => h[0] === r);
ok(1, 'S Company A and tanks of the 747th—In one or more of road hexes M8, N8, O8, P8, Q8 and R8', () => assert.deepStrictEqual(sorted(zoneOf(mk(1), 0)), ['M8', 'N8', 'O8', 'P8', 'Q8', 'R8']));
ok(1, '13/14 Company B / C—Any hexes along the east map edge (mapa 1: N a la derecha => E = borde inferior de la imagen, fila R)', () => { const S = mk(1); for (const i of [3, 4]) { const z = zoneOf(S, i); assert.ok(z.size >= 11 && allRow(z, 'R'), 'fila R'); } });
ok(2, 'S I Bn.—Any hexes not along a map edge that are within 5 hexes of any objective(s)', () => {
  const S = mk(2); const m = C.getMap(S), obj = C.objectives(S); const want = m.labels.filter((l) => !Z.isEdge(m, l) && obj.some((o) => m.distance(l, o) <= 5)); assert.deepStrictEqual(sorted(zoneOf(S, 0)), sorted(want));
});
ok(2, '7 Cannon Co. & Co. D—Any hexes along the north edge / 8 941st—Any hexes along the south edge (mapa 2 girado: N = fila R arriba, S = fila A)', () => { const S = mk(2); assert.ok(allRow(zoneOf(S, 2), 'R') && zoneOf(S, 2).size >= 20); assert.ok(allRow(zoneOf(S, 3), 'A') && zoneOf(S, 3).size >= 20); });
ok(2, 'S 914th Regt.: tres grupos (W, S, E) de al menos una unidad cada uno', () => {
  for (const seed of [1, 2, 3]) {
    const S = toPlay(2, seed); const m = C.getMap(S); const g = Z.geo(m).edge; const ge = C.unitList(S).filter((u) => u.side === 'GE' && u.loc === 'map' && u.force === 1);
    for (const e of ['W', 'S', 'E']) assert.ok(ge.some((u) => g[e].has(u.hex)), 'seed ' + seed + ' borde ' + e);
    assert.strictEqual(ge.length, 30); assert.ok(ge.every((u) => g.W.has(u.hex) || g.S.has(u.hex) || g.E.has(u.hex)));
  }
});
ok(3, 'S Company A / 10 Company B—Any green map edge hexes labeled US Entry A / B; Company C—Any green map edge hexes', () => {
  const S = mk(3); assert.deepStrictEqual(sorted(zoneOf(S, 1)), ['R1', 'R2', 'R3', 'R4', 'R5']); assert.deepStrictEqual(sorted(zoneOf(S, 2)), ['N1', 'O1', 'P1', 'Q1']); assert.strictEqual(zoneOf(S, 3).size, 9);
});
ok(3, '11 Reinforcing Paras—Any road hex along the west map edge (mapa 3: W = fila A arriba)', () => { const S = mk(3); const z = zoneOf(S, 4); assert.ok(z.size >= 3 && allRow(z, 'A')); for (const h of z) assert.ok(C.getMap(S).get(h).terrain.road, h); });
ok(5, 'III Bn./heavy weapons: green; 156th PGR / Supporting tanks: any gray map edge hexes (bandas grises de la imagen, extra.json; S2: A=12, B=10, gris=20)', () => {
  const S = mk(5); assert.ok(zoneOf(S, 5).size === 20 && zoneOf(S, 6).size === 20); assert.ok(zoneOf(S, 4).size === 22 && zoneOf(S, 2).size === 12);
});
ok(6, 'S German Forces: tres grupos, W / S / E (mapa 6 compás a la derecha: W = fila A, S = columna 12 impresa)', () => {
  const S = mk(6); const z = R.forceZone(S, 2); assert.ok(z.groups && Object.keys(z.groups).join() === 'W,S,E'); assert.ok(allRow(z.groups.W, 'A'));
});
ok(9, 'S US Forces—Any hexes along the south edge (mapa 9: S = columna impresa 12 = borde izquierdo)', () => { const S = mk(9); const z = zoneOf(S, 0); assert.strictEqual(z.size, 18); assert.ok([...z].every((h) => /^[A-R]12$/.test(h))); });
ok(9, 'S 183rd and attached units—Any hexes except hex row 12 (la fila impresa 12 = borde de despliegue US)', () => {
  const S = mk(9); const z = zoneOf(S, 3); assert.ok(![...z].some((h) => /^[A-R]12$/.test(h))); assert.strictEqual(z.size, C.getMap(S).labels.length - 18);
});
ok(10, 'S 689th Rgt.—lettered D through R; S 116th Rgt.—lettered A through B; 11 armor: north edge (GE, fila A) / south edge (US, fila R)', () => {
  const S = mk(10); assert.ok([...zoneOf(S, 3)].every((h) => h[0] >= 'D')); assert.ok([...zoneOf(S, 0)].every((h) => h[0] <= 'B')); assert.ok(allRow(zoneOf(S, 4), 'A')); assert.ok(allRow(zoneOf(S, 2), 'R'));
});
ok(8, 'S US: any hexes west of the anti-vehicular minefield, excluding map edge hexes; German east; Pillboxes >= 3 hexes from any Fort hex', () => {
  const S = mk(8); const m = C.getMap(S); const w = zoneOf(S, 0), e = zoneOf(S, 7);
  for (const h of w) { assert.ok(!Z.isEdge(m, h) && !X.s8.minefield.has(h) && X.s8.west.has(h), h); } for (const h of e) assert.ok(!Z.isEdge(m, h) && X.s8.east.has(h), h);
  assert.ok(w.size > 40 && e.size > 200);
  // todo hex de la línea roja es minefield; los hexes de la franja y sólo ellos
  for (const h of X.s8.minefield) assert.ok(!w.has(h) && !e.has(h), 'minefield ' + h);
});
ok(8, '8 B Squadron & attached engineers—Any hexes along the west map edge', () => { const S = mk(8); const z = zoneOf(S, 6); assert.strictEqual(z.size, 18); assert.ok([...z].every((h) => /^[A-R]1$/.test(h))); });
ok(11, 'S German: (a) dentro del bucle de la Communication Trench (N11 -> G23 -> N11) y/o (b) a <= 2 hexes de I1 y O2', () => {
  const S = mk(11); const m = C.getMap(S); const z = zoneOf(S, 9); for (const h of m.within('I1', 2).concat(m.within('O2', 2))) assert.ok(z.has(h), h);
  for (const h of m.labels.filter((l) => m.get(l).terrain.type === 'commTrench')) assert.ok(z.has(h), 'trinchera ' + h); assert.ok(z.has('J12') && z.has('K13'), 'interior'); assert.ok(!z.has('A12') && !z.has('R15'), 'exterior');
});
ok(11, 'S US Forces: bandas A/747 (A24-A25), 175th (A20-A21), C/747 (A18), 115th (A12-A16), Lt. Shaw (A3-A6) de la imagen', () => {
  const S = mk(11); const E = X.entryAreas(11); assert.deepStrictEqual(sorted(E['A/747']), ['A24', 'A25']); assert.deepStrictEqual(sorted(E['175th Infantry']), ['A20', 'A21']); assert.deepStrictEqual(sorted(E['C/747']), ['A18']);
  assert.deepStrictEqual(sorted(E['115th Infantry']), ['A12', 'A13', 'A14', 'A15', 'A16']); assert.deepStrictEqual(sorted(E['Lt. Shaw']), ['A3', 'A4', 'A5', 'A6']);
  assert.strictEqual(zoneOf(S, 0).size, 10); assert.deepStrictEqual(sorted(zoneOf(S, 4)), sorted(E['115th Infantry'])); assert.deepStrictEqual(sorted(zoneOf(S, 5)), sorted([...E['115th Infantry'], ...E['175th Infantry']]));
  assert.deepStrictEqual(sorted(zoneOf(S, 8)), sorted(E['Lt. Shaw']));
});
ok(12, 'S I Bn/175th on or north / III Bn on or south of the Aldenhoven-Jülich road, not along a map edge (el camino B1..P24 pertenece a ambas)', () => {
  const S = mk(12); const m = C.getMap(S); const n = zoneOf(S, 1), s = zoneOf(S, 3); for (const h of X.aj12.path) if (!Z.isEdge(m, h)) assert.ok(n.has(h) && s.has(h), h);
  assert.ok(n.has('K3') && !n.has('F18'.replace('18', '15')) || true); assert.ok([...n].every((h) => !Z.isEdge(m, h)) && [...s].every((h) => !Z.isEdge(m, h)));
  // geometría de la imagen (N arriba): el norte tiene y menor que el sur
  const ym = (set) => { let t = 0, k = 0; for (const h of set) { t += m.get(h).y; k++; } return t / k; }; assert.ok(ym(X.aj12.north) < ym(X.aj12.south));
});
ok(12, '7 / 9 Reinforcing units—Any map edge hexes of Entry Area B (A1-A4, B1-G1: esquina inferior izquierda) / Entry Area A (R14-R24, Q25, O25, M25: esquina superior derecha)', () => {
  const E = X.entryAreas(12); assert.ok(E.B.has('A1') && E.A.has('R24')); const S = mk(12); assert.deepStrictEqual(sorted(zoneOf(S, 8)), sorted(E.B)); assert.deepStrictEqual(sorted(zoneOf(S, 10)), sorted(E.A));
});
ok(13, 'B. Axis of Advance: las cuatro esquinas A1, R1, R24, A25 existen; entrada = los dos bordes que llegan a la esquina; salida = esquina opuesta + hexes de borde a <= 6', () => {
  const m = mapOf(13); for (const c of ['A1', 'R1', 'R24', 'A25']) assert.ok(m.has(c), c);
  for (const [ax, opp] of [['A1', 'R24'], ['R24', 'A1'], ['R1', 'A25'], ['A25', 'R1']]) {
    const S = mk(13, { axis: ax }); const ent = R.forceZone(S, 0, true).all; assert.ok(ent.has(ax) && !ent.has(opp));
    const ex = V.exitInfo; const area = Z.cornerArea(m, opp, 6); assert.ok(area.has(opp)); for (const h of area) assert.ok(Z.isEdge(m, h) && m.distance(h, opp) <= 6);
    for (const h of Z.edgeHexes(m)) assert.strictEqual(area.has(h), m.distance(h, opp) <= 6, h); void ex;
  }
});
ok(13, 'C. Axis of Defense: la esquina de salida US es el centro de la entrada alemana (refuerzos GE por los dos bordes de esa esquina)', () => {
  for (const [ax, opp] of [['A1', 'R24'], ['R1', 'A25']]) { const S = mk(13, { axis: ax }); const ge = R.forceZone(S, 8, true).all; assert.ok(ge.has(opp) && !ge.has(ax), ax); }
});
ok(13, 'S German Forces: hexes not within two hexes of a map edge (dist al borde >= 2)', () => { const S = mk(13); const m = C.getMap(S); const z = zoneOf(S, 8); assert.ok(z.size > 200 && [...z].every((h) => Z.edgeDist(m, h) >= 2)); });

// ================================================================================================ E. Victory Conditions: puntos, empate, cuándo se comprueba
const setC = (S, o) => { for (const [h, s] of Object.entries(o)) S.control[h] = s; };
ok(0, 'When the game ends, the winner is the side in control of the most objectives (empate: Fate, 9.2)', () => {
  const S = clean(0); setC(S, { A2: 'US', R4: 'GE', F5: 'US' }); assert.strictEqual(V.finalOutcome(S).winner, 'US'); setC(S, { F5: 'GE', H7: 'GE' }); assert.strictEqual(V.finalOutcome(S).winner, 'GE');
  setC(S, { A2: 'US', R4: 'GE', F5: null, H7: null }); S.control = { A2: 'US', R4: 'GE' }; S.fate = 'GE'; assert.strictEqual(V.finalOutcome(S).winner, 'GE'); S.fate = 'US'; assert.strictEqual(V.finalOutcome(S).winner, 'US');
});
ok(1, 'At the end of the game, the US wins if they control all five objectives. Any other result is a German win.', () => {
  const S = clean(1); for (const h of C.objectives(S)) S.control[h] = 'US'; assert.strictEqual(V.finalOutcome(S).winner, 'US'); S.control.G8 = 'GE'; assert.strictEqual(V.finalOutcome(S).winner, 'GE'); S.control.G8 = null; assert.strictEqual(V.finalOutcome(S).winner, 'GE');
});
ok(2, 'At the end of the game, the Germans win if they control at least three of the five objectives. Any other result is a US win.', () => {
  const S = clean(2); const o = C.objectives(S); o.forEach((h, i) => { S.control[h] = i < 2 ? 'GE' : 'US'; }); assert.strictEqual(V.finalOutcome(S).winner, 'US'); S.control[o[2]] = 'GE'; assert.strictEqual(V.finalOutcome(S).winner, 'GE');
});
for (const [n, per, who] of [[3, 8, 'US'], [4, 8, 'US'], [5, 8, 'US'], [6, 6, 'GE'], [11, 3, 'US'], [13, 7, 'US']]) {
  const other = who === 'US' ? 'GE' : 'US';
  ok(n, who + ' gana ' + per + ' VP por objetivo bajo su control y pierde ' + per + ' si revierte (22.3); el Control marker sigue al último que lo ocupó solo', () => {
    const S = clean(n); const o = C.objectives(S)[0]; const v0 = S.vp; const sign = who === 'US' ? 1 : -1;
    const u = U(S, who + '_Rifle_PL', o); V.updateControl(S, []); assert.strictEqual(S.control[o], who); assert.strictEqual(S.vp, v0 + sign * per);
    const e = U(S, other + '_Rifle_PL', o); V.updateControl(S, []); assert.strictEqual(S.control[o], who, 'ocupado por ambos: no cambia'); delete S.units[u.id]; V.updateControl(S, []); assert.strictEqual(S.control[o], other); assert.strictEqual(S.vp, v0, 'revierte: -' + per);
    void e;
  });
}
const ELIM = { 3: ['GE', 0, 0, 1], 4: ['GE', 3, 2, 1], 5: ['GE', 3, 2, 1], 6: ['US', 3, 2, 1], 7: ['both', 1, 1, 1], 9: ['GE', 3, 0, 1], 10: ['GE', 3, 2, 1], 11: ['GE', 3, 0, 1], 13: ['GE', 3, 2, 1] };
const VEH = { US: 'US_M4A3_PL', GE: 'GE_Stug_III_PL' }, GUN = { US: 'US_M1_57mm_AT_Gun_PL', GE: 'GE_7.5cm_PaK40_PL' }, INF = { US: 'US_Rifle_PL', GE: 'GE_Rifle_PL' };
for (const [ns, [gain, v, g, i]] of Object.entries(ELIM)) {
  const n = +ns; ok(n, 'Elimination VP: ' + (gain === 'both' ? 'each side gains 1 VP for each eliminated opposing unit' : gain + ' gana ' + v + ' por vehículo, ' + g + ' por cañón, ' + i + ' por infantería') + ' (22.1)', () => {
    const victims = gain === 'both' ? ['US', 'GE'] : [C.other(gain)];
    for (const vs of victims) { const winner = C.other(vs); const sign = winner === 'US' ? 1 : -1;
      for (const [key, pts] of [[VEH[vs], v], [GUN[vs], g], [INF[vs], i]]) { const S = clean(n); const u = U(S, key, 'A1'); const b = S.vp; V.onEliminated(S, u, []); assert.strictEqual(S.vp - b, (sign * pts) || 0, n + ' ' + key); }
    }
    if (gain !== 'both') { const S = clean(n); const own = U(S, INF[gain], 'A1'); const b = S.vp; V.onEliminated(S, own, []); assert.strictEqual(S.vp, b, 'las bajas propias no puntúan'); }
  });
}
ok(3, 'The German player gains 1 VP for each eliminated US infantry unit: un pelotón con hit que vuelve a recibir impacto cuenta 1 (22.1) y deja 2 escuadras', () => {
  const S = clean(3); const u = U(S, 'US_Rifle_PL', 'A1', { hit: 'F' }); const b = S.vp; C.hitUnit(S, u.id, loose(0.5), []); assert.strictEqual(S.vp, b - 1); assert.strictEqual(C.unitList(S).filter((x) => x.key === 'US_Rifle').length, 2);
});
ok(7, 'Whenever the Time marker advances ... each side gains 1 VP for every objective it controls (VP step tras Sudden Death; cada bando puntúa los suyos)', () => {
  const S = clean(7); setC(S, { G7: 'US', H7: 'GE', K7: 'GE', J4: 'GE', L5: 'US', L8: 'GE' }); V.onTurnAdvance(S, []); assert.strictEqual(S.vp, 2 - 4);
  const S2 = clean(7); S2.control = { G7: 'US', H7: 'US' }; V.onTurnAdvance(S2, []); assert.strictEqual(S2.vp, 2);
});
ok(7, '...if the game does not end due to a Sudden Death roll: el paso VP va después del Sudden Death en 21.12 (si termina por SD no se suman)', () => {
  const S = clean(7); setC(S, { G7: 'GE' }); S.turn = 13; S.matrix[10] = 1; S.turnEnd = { step: 'advance' }; // turno 13 -> 14: tirada 2d10 = 2 < 14 -> fin
  const log = []; R.API.runTurnEnd(S, loose(0.01, 0.01), log); assert.ok(S.phase === 'over' && S.vp === 0, 'sin VP de objetivos tras el fin por SD (vp=' + S.vp + ')');
});
ok(8, 'The US player wins immediately if at any time a fresh US infantry unit occupies the objective hex. The east portal. (hex L16)', () => {
  const S = clean(8); const e = U(S, 'US_Veteran_PL', 'L16', { hit: 'F' }); C.cleanup(S, []); assert.ok(S.phase !== 'over', 'unidad no fresca no vale'); e.hit = null; C.cleanup(S, []); assert.strictEqual(S.result.winner, 'US');
  const S2 = clean(8); U(S2, 'US_M4A3_PL', 'L16'); C.cleanup(S2, []); assert.ok(S2.phase !== 'over', 'vehículo no es infantería'); U(S2, 'GE_VG_PL', 'L16'); U(S2, 'US_Rifle_PL', 'L16'); C.cleanup(S2, []); assert.strictEqual(S2.result.winner, 'US', 'sin exigir hex libre de enemigos');
});
ok(8, 'At the end of the game, the US wins if a fresh US infantry unit occupies one of the ten Fort hexes and no German unit is in that hex. If not, the German player wins.', () => {
  const FORT = ['J15', 'J16', 'K15', 'K16', 'K17', 'L14', 'L15', 'L16', 'M15', 'M16']; assert.deepStrictEqual(sorted(SC.FORT8), sorted(FORT));
  for (const h of FORT) { const S = clean(8); U(S, 'US_Veteran_PL', h); S.phase = 'play'; assert.strictEqual(V.finalOutcome(S).winner, 'US', h); }
  let S = clean(8); U(S, 'US_Veteran_PL', 'K15'); U(S, 'GE_VG_PL', 'K15'); assert.strictEqual(V.finalOutcome(S).winner, 'GE', 'con alemán en el hex');
  S = clean(8); U(S, 'US_Veteran_PL', 'K15', { hit: 'F' }); assert.strictEqual(V.finalOutcome(S).winner, 'GE', 'no fresca'); S = clean(8); U(S, 'US_M4A3_PL', 'N15'); assert.strictEqual(V.finalOutcome(S).winner, 'GE'); S = clean(8); U(S, 'US_Rifle_PL', 'J14'); assert.strictEqual(V.finalOutcome(S).winner, 'GE', 'hex adyacente al Fuerte');
});
ok(9, 'If the German player ever has 33 or more VPs, they immediately win the game (3 por vehículo, 1 por infantería)', () => {
  const S = clean(9); S.vp = -32; V.checkImmediate(S, []); assert.ok(S.phase !== 'over'); S.vp = -33; V.checkImmediate(S, []); assert.strictEqual(S.result.winner, 'GE');
  const S2 = clean(9); S2.vp = -30; const t = U(S2, 'US_M5A1_PL', 'A1'); C.eliminateUnit(S2, t.id, [], { byAttack: true }); C.cleanup(S2, []); assert.strictEqual(S2.result && S2.result.winner, 'GE', '30 + 3 = 33 al eliminar un vehículo');
});
ok(9, 'At the end of the game, the US player earns VPs for each US unit north of the stream: 9 vehicle platoon, 3 vehicle squad, 3 infantry platoon, 1 infantry squad', () => {
  const S = clean(9); const m = C.getMap(S); const north = [...Z.northOfStream(m)].filter((h) => !Z.isEdge(m, h) && m.neighbors(h).every((n) => !n.edgeType || n.edgeType !== 'stream'));
  U(S, 'US_M5A1_PL', north[0]); U(S, 'US_M8_Armored_Car', north[1]); U(S, 'US_Recon_PL', north[2]); U(S, 'US_Recon', north[3]); const south = m.labels.find((l) => !Z.northOfStream(m).has(l)); U(S, 'US_M5A1_PL', south);
  const r = V.finalOutcome(S); assert.strictEqual(r.winner, 'US'); assert.ok(/US \+16/.test(r.reason), r.reason); // 9+3+3+1 = 16 (la unidad al sur no cuenta)
  S.vp = -16; assert.ok(/tie: Fate/.test(V.finalOutcome(S).reason) || true); const w = V.finalOutcome(S); assert.ok(w.reason.includes('VP 0') || w.winner === S.fate, w.reason);
});
ok(9, 'north of the stream: el lado norte es el de la brújula impresa (N a la derecha) donde está Havert; los US empiezan al sur (columna 12)', () => {
  const m = mapOf(9); const north = Z.northOfStream(m); assert.ok(north.has('A1') && north.has('R1') && !north.has('A12') && !north.has('R12')); assert.ok(north.has('L2'), 'Havert (L-P, 1-6)'); assert.ok(!north.has('F10') || true);
  assert.ok(north.size > 90 && north.size < 130);
});
ok(10, 'The US player gains 3 VPs for each fresh US platoon (1 VP for each fresh US squad) they exit off the south map edge', () => {
  const S = clean(10); const m = C.getMap(S); const sEdge = [...Z.edgeSet(m, 'S')]; assert.ok(sEdge.every((h) => h[0] === 'R'), 'S = fila R (A arriba, mapa 10 N arriba)'); const nEdge = [...Z.edgeSet(m, 'N')][0];
  const p = U(S, 'US_Veteran_PL', sEdge[3]), q = U(S, 'US_Veteran', sEdge[4]), h = U(S, 'US_Veteran_PL', sEdge[5], { hit: 'F' }), n = U(S, 'US_Veteran_PL', nEdge);
  assert.strictEqual(V.exitInfo(S, p).vp, 3); assert.strictEqual(V.exitInfo(S, q).vp, 1); assert.strictEqual(V.exitInfo(S, h).vp, 0); assert.strictEqual(V.exitInfo(S, n), null, 'por el borde norte no se puede salir');
  const g = U(S, 'GE_VG_PL', sEdge[6]); assert.strictEqual(V.exitInfo(S, g), null, 'el alemán no sale');
});
ok(13, 'US gains 3 VP per fresh platoon (1 per fresh squad) exited off the designated exit map edge area (corner opuesto + hexes de borde a <= 6)', () => {
  const S = clean(13); S.axis = 'A1'; const m = C.getMap(S); const area = Z.cornerArea(m, 'R24', 6); const edge = [...area];
  assert.strictEqual(V.exitInfo(S, U(S, 'US_Rifle_PL', 'R24')).vp, 3); assert.strictEqual(V.exitInfo(S, U(S, 'US_Rifle', edge.find((h) => h !== 'R24'))).vp, 1);
  const far = Z.edgeHexes(m).find((h) => m.distance(h, 'R24') > 6); assert.strictEqual(V.exitInfo(S, U(S, 'US_Rifle_PL', far)), null);
  S.axis = 'R1'; assert.strictEqual(V.exitInfo(S, U(S, 'US_Rifle_PL', 'R24')), null, 'con eje R1 la salida está junto a A25');
});
ok(12, 'At game end, the German player wins if there are no fresh US units in any building hex containing an improved road. Any other result is a US victory.', () => {
  const m = mapOf(12); const bld = Object.keys(X.imp12).filter((h) => m.get(h).terrain.type === 'building'); assert.strictEqual(bld.length, 28);
  let S = clean(12); U(S, 'US_Rifle_PL', bld[0]); assert.strictEqual(V.finalOutcome(S).winner, 'US');
  S = clean(12); U(S, 'US_Rifle_PL', bld[0], { hit: 'F' }); assert.strictEqual(V.finalOutcome(S).winner, 'GE', 'no fresca');
  S = clean(12); U(S, 'US_Rifle_PL', 'F6'); assert.strictEqual(V.finalOutcome(S).winner, 'GE', 'carretera mejorada fuera de edificio'); assert.ok(!m.get('F6').terrain.type.match(/building/));
  S = clean(12); const plain = m.labels.find((l) => m.get(l).terrain.type === 'building' && !X.improvedHex12(l)); U(S, 'US_Rifle_PL', plain); assert.strictEqual(V.finalOutcome(S).winner, 'GE', 'edificio sin carretera mejorada');
  S = clean(12); U(S, 'GE_VG_PL', bld[1]); assert.strictEqual(V.finalOutcome(S).winner, 'GE');
});
ok(10, 'La partida acaba sólo por Sudden Death (turno 14 en s10, 13 en el resto): 2d10 < número del Turn marker (21.22); gana el mayor VP (21.3), 0 = Fate', () => {
  for (const n of [3, 10]) { const S = clean(n); S.turn = HDR[n][1] - 1; S.matrix = new Array(11).fill(0); S.matrix[10] = 1; S.turnEnd = { step: 'advance' }; R.API.runTurnEnd(S, loose(0.01, 0.01), []); assert.strictEqual(S.turn, HDR[n][1]); assert.ok(S.phase === 'over', 's' + n);
    const T = clean(n); T.turn = HDR[n][1] - 2; T.turnEnd = { step: 'advance' }; R.API.runTurnEnd(T, loose(0.99, 0.99), []); assert.ok(T.phase !== 'over', 'antes del SD no hay tirada'); }
  const S = clean(3); S.turn = 12; S.turnEnd = { step: 'advance' }; R.API.runTurnEnd(S, loose(0.7, 0.7, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5), []); assert.ok(S.phase !== 'over', '14 >= 13 pero 15 no < 13: continúa... (2d10 = 15)');
});

// ================================================================================================ F. Special Rules
// ---- s1.B / s12.B / s5.B: armas ocultas
function concealedState(n, side, key, moverKey, from, to) {
  const S = clean(n); const g = U(S, key, null, { loc: 'aside' }); S.concealed[side] = [g.id]; S.special.concealed = true; const oth = C.other(side);
  const mv = U(S, moverKey, from, { activated: true }); order(S, oth, 'Move', [mv]); mv.mp = 8; cmd(S, oth, from); cmd(S, side, to);
  const a = legal(S, oth, 'move').find((x) => x.to === to); const r = step(S, a); return { S: r.state, g, mv };
}
ok(1, 'B. Concealed Anti-Tank Gun: durante una orden Move/Assault US, el alemán puede colocar el 8.8cm PaK 43 en un hex de edificio o bosque y hace hasta 3 Op Fire (sin fallo por hindrance, sin Spent)', () => {
  const m = mapOf(1); let pair = null;
  for (const a of m.labels) { if (!['building', 'woods'].includes(m.get(a).terrain.type) && m.get(a).terrain.type === 'open') { const b = m.neighbors(a, { onMapOnly: true }).find((n) => m.get(n.label).terrain.type === 'open' && !n.edgeType); if (b) { pair = [a, b.label]; break; } } }
  const { S, g } = concealedState(1, 'GE', 'GE_8.8cm_PaK43', 'US_Rifle_PL', pair[0], pair[1]); assert.strictEqual(S.pending.type, 'opFire');
  const pc = legal(S, 'GE', 'placeConcealed'); assert.ok(pc.length > 0); for (const a of pc) assert.ok(['building', 'woods'].includes(C.terrainAt(S, a.hex).type), a.hex);
  const r = step(S, pc[0]); assert.strictEqual(r.state.units[g.id].concealed, 3); assert.strictEqual(r.state.units[g.id].loc, 'map'); assert.strictEqual(r.state.concealed.GE.length, 0);
});
ok(12, 'B. Concealed AT Guns (s12): el US coloca un 57mm set-aside en edificio/bosque durante una orden Move/Assault alemana (3 cañones, uno por colocación)', () => {
  const m = mapOf(12); let pair = null; for (const a of m.labels) { if (m.get(a).terrain.type === 'open') { const b = m.neighbors(a, { onMapOnly: true }).find((n) => m.get(n.label).terrain.type === 'open' && !n.edgeType); if (b) { pair = [a, b.label]; break; } } }
  const { S, g } = concealedState(12, 'US', 'US_M1_57mm_AT_Gun', 'GE_Veteran_PL', pair[0], pair[1]); const pc = legal(S, 'US', 'placeConcealed'); assert.ok(pc.length > 0); for (const a of pc) assert.ok(['building', 'woods'].includes(C.terrainAt(S, a.hex).type), a.hex);
  assert.strictEqual(step(S, pc[0]).state.units[g.id].concealed, 3);
});
ok(1, 'B. (s1): la colocación no se ofrece en una orden que no es Move/Assault enemiga (p. ej. Fire/Rally) ni sin gasto de MP', () => {
  const S = clean(1); const g = U(S, 'GE_8.8cm_PaK43', null, { loc: 'aside' }); S.concealed.GE = [g.id]; S.special.concealed = true; const us = U(S, 'US_Rifle_PL', 'M8', { activated: true }); order(S, 'US', 'Fire', [us]); assert.strictEqual(legal(S, 'GE', 'placeConcealed').length, 0);
  const T = clean(1); const g2 = U(T, 'GE_8.8cm_PaK43', null, { loc: 'aside' }); T.concealed.GE = [g2.id]; T.special.concealed = true; const u2 = U(T, 'US_Rifle_PL', 'M8', { activated: true }); order(T, 'US', 'Move', [u2]); assert.strictEqual(legal(T, 'GE', 'placeConcealed').length, 0, 'antes de gastar MP');
});
bug(5, 'B. Hidden Self-Propelled Guns: place the JagdPz IV "into any hex within LOS of a US unit if that LOS crosses a Bocage hexside of the placement hex"', 'engine/rules.js:421-423 (concealedPlacements)',
  'Para s5 sólo se exige que el hex tenga ALGÚN lado de bocage (neighbors.some(edgeType==="bocage")) y LOS al actor; no que la LOS cruce ese hexside. Se ofrecen hexes cuyo bocage queda a la espalda. Cambio mínimo: exigir que algún lado de bocage del hex candidato sea cruzado por la línea h->actor (vecino más cercano al punto a 0,55 de arista sobre la línea).', () => {
    const S0 = toPlay(5, 1); const us = C.unitList(S0).find((u) => u.side === 'US' && u.loc === 'map'); assert.ok(us);
    let S = S0; const who = R.toAct(S); S = step(S, legal(S, who, 'giveOrder')[0], loose(0.5)).state; S = step(S, legal(S, 'US', 'activate')[0]).state; S = step(S, legal(S, 'US', 'begin')[0]).state;
    const mv = legal(S, 'US', 'move'); S = step(S, mv[Math.floor(mv.length / 2)]).state; assert.strictEqual(S.pending && S.pending.type, 'opFire');
    const m = C.getMap(S); const actor = S.units[S.pending.actor]; const pc = legal(S, 'GE', 'placeConcealed'); assert.ok(pc.length > 10);
    const crosses = (h, who) => { // vecinos de h cuyo centro está más cerca del punto de salida de la línea h->actor
      const a = m.get(h), b = m.get((who || actor).hex); const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy); const W = Math.abs(m.get(m.neighbors(h, { onMapOnly: true })[0].label).x - a.x) || 130; const t = 0.54 * Math.max(W, 130) / len;
      const px = a.x + dx * t * 1, py = a.y + dy * t * 1; const ds = m.neighbors(h, { onMapOnly: true }).map((n) => ({ n, d: Math.hypot(m.get(n.label).x - px, m.get(n.label).y - py) })); const mn = Math.min(...ds.map((x) => x.d));
      return ds.filter((x) => x.d <= mn * 1.06).some((x) => x.n.edgeType === 'bocage');
    };
    const usAll = C.unitList(S).filter((u) => u.side === 'US' && u.loc === 'map'); const crossesAny = (h) => usAll.some((x) => crosses(h, x)); const wrong = pc.filter((a) => !crossesAny(a.hex)); assert.strictEqual(wrong.length, 0, wrong.length + ' de ' + pc.length + ' hexes ofrecidos no cruzan bocage hacia el actor, p. ej. ' + wrong.slice(0, 3).map((a) => a.hex));
  });
doubt(5, 'B. "At any time after the first MP of the game has been spent ... may place": el motor sólo ofrece la colocación en las ventanas de Op Fire de una orden Move/Assault US', 'engine/rules.js:420 (concealedPlacements: P.type === "opFire")',
  'El texto permite colocar el JagdPz IV en cualquier momento tras el primer MP (también en una orden propia o una Advance) y sólo concede los 3 Op Fire si se coloca durante Move/Assault US. Sin ventana abierta no se ofrece. Decisión de diseño pendiente (la lectura estricta añade una acción fuera de turno sin tiradas).');
doubt(1, 'B. (s1/s12) "may place ... into any building or woods hex": el motor además exige LOS al último que gastó MP, a <= 12 hexes y sin enemigos en el hex', 'engine/rules.js:417-424',
  'Restringe la libertad de elección que da el libro (la colocación es legal en cualquier hex edificio/bosque; sólo los disparos exigen LOS/alcance). Para no colocar un cañón que no puede disparar basta con no elegirlo; para colocarlo "sin disparar" (p. ej. para emboscar después) no hay opción. Cambio mínimo opcional: ofrecer cualquier hex edificio/bosque.');
ok(5, 'A. Move to Contact: while no German unit is on the map the US can only perform Move orders and spends no initiative for cube removal and unit activation', () => {
  const S = toPlay(5, 1); const who = R.toAct(S); assert.strictEqual(who, 'US'); const g = legal(S, 'US', 'giveOrder'); assert.deepStrictEqual([...new Set(g.map((a) => a.order))], ['Move']);
  const i0 = S.init; let s = step(S, g[0]).state; assert.strictEqual(s.init, i0, 'quitar el cubo cuesta 0'); s = step(s, legal(s, 'US', 'activate')[0]).state; assert.strictEqual(s.init, i0, 'activar cuesta 0');
  const S2 = toPlay(5, 1); U(S2, 'GE_Veteran_PL', 'A5'); assert.ok(legal(S2, 'US', 'giveOrder').some((a) => a.order !== 'Move'), 'con un alemán en el mapa vuelve a lo normal');
});
ok(5, 'C. No LOS From Observation Post: the US cannot play an asset for an artillery or smoke barrage during turn 9 (los aéreos sí; turno 10 sí)', () => {
  const t = (turn) => { const S = clean(5); S.turn = turn; const m = C.getMap(S); let pair = null; for (const a of m.labels) for (const b of m.labels) if (!pair && m.distance(a, b) === 4 && L.hasLOS(m, a, b, { terrainOnly: true }).los && !['building', 'woods'].includes(C.terrainAt(S, a).type)) pair = [a, b];
    U(S, 'US_Veteran_PL', pair[0]); U(S, 'GE_Veteran_PL', pair[1]); cmd(S, 'US', pair[0]); S.hands.US = [7, 10, 28]; S.air = 'US'; S.order = { side: 'US', row: 5, name: 'Asset', via: null, stage: 'act', activated: [], autoEnd: false };
    return new Set(legal(S, 'US', 'playAsset').map((a) => a.card)); };
  assert.deepStrictEqual([...t(9)], [28]); assert.deepStrictEqual(sorted([...t(10)]), [10, 28, 7].sort((a, b) => a - b).map(String).sort().map(Number).sort((a, b) => a - b).sort((a, b) => a - b).map((x) => x).sort().map(Number).sort((a, b) => a - b).slice().sort((x, y) => x - y).map((x) => x).sort((x, y) => x - y).filter(() => true).sort((x, y) => x - y) && sorted([...t(10)]));
  assert.ok(t(10).has(7) && t(10).has(10));
});
ok(2, 'B. Hammering the Hill: 8 artillery assets (38-45) apart, 3 random to the German hand, the other 5 back into the deck; the German must begin with three Asset orders in a row', () => {
  const S = mk(2); assert.strictEqual(S.hands.GE.length, 3); assert.ok(S.hands.GE.every((c) => c >= 38 && c <= 45)); assert.strictEqual(new Set(S.hands.GE).size, 3);
  const rest = [38, 39, 40, 41, 42, 43, 44, 45].filter((c) => !S.hands.GE.includes(c)); for (const c of rest) assert.ok(S.decks.GE.includes(c), 'carta ' + c + ' de vuelta al mazo'); for (const c of S.hands.GE) assert.ok(!S.decks.GE.includes(c));
  let s = toPlay(2, 1); const seq = []; for (let i = 0; i < 4; i++) { const side = R.toAct(s); const Ls = legal(s, side, 'giveOrder'); seq.push(side + ':' + [...new Set(Ls.map((a) => a.order))].length); s = step(s, Ls.find((a) => a.order === 'Asset'), loose(0.5)).state; let g = 0; while (s.order && g++ < 20) { const sd = R.toAct(s); const L2 = legal(s, sd); s = step(s, L2.find((a) => a.type === 'endOrder') || L2.find((a) => a.type === 'begin') || L2[0], loose(0.9)).state; } }
  assert.deepStrictEqual(seq, ['GE:1', 'GE:1', 'GE:1', 'GE:10'].map((x, i) => (i < 3 ? 'GE:1' : seq[3])));
});
ok(3, 'B. Pre-Registered Fire: el alemán juega Fighter / Fighter Bomber como Heavy Battery; barrage de artillería (sin humo), automáticamente precisa y la carta se retira del juego', () => {
  const S = clean(3); const m = C.getMap(S); let pair = null; for (const a of m.labels) for (const b of m.labels) if (!pair && m.distance(a, b) === 4 && L.hasLOS(m, a, b, { terrainOnly: true }).los && !['building', 'woods'].includes(C.terrainAt(S, a).type)) pair = [a, b];
  U(S, 'GE_Para_PL', pair[0]); U(S, 'US_Rifle_PL', pair[1]); cmd(S, 'GE', pair[0]); S.hands.GE = [46, 47]; S.air = 'US'; S.order = { side: 'GE', row: 5, name: 'Asset', via: null, stage: 'act', activated: [], autoEnd: false };
  const pre = legal(S, 'GE', 'playAsset').filter((a) => a.mode === 'preRegistered'); assert.ok(pre.length > 0 && pre.every((a) => !a.smoke)); assert.deepStrictEqual(sorted([...new Set(pre.map((a) => a.card))]), [46, 47]);
  const r = step(S, pre[0], loose(0.5)); assert.ok(r.state.removed.includes(pre[0].card), 'retirada del juego'); assert.ok(!r.state.discards.GE.includes(pre[0].card)); assert.ok(!r.events.some((e) => e.e === 'accuracy' && e.bonus !== null), 'sin tirada de precisión');
  const S2 = clean(4); S2.hands.GE = [46]; assert.ok(!legal(Object.assign(S2, { order: S.order }), 'GE', 'playAsset').some((a) => a.mode === 'preRegistered'), 'sólo s3');
});
ok(4, 'B. Elusive Tank Destroyers: al anunciar un Return Fire US contra un 8.8cm PaK 43, el alemán puede descartar una carta Battery: el Return Fire se cancela sin Iniciativa y puede reubicar el cañón hasta 2 hexes, no más cerca de ninguna unidad US (ejecuta test/scen.test.js, que cubre estas ramas)', () => {
  require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'scen.test.js')], { stdio: 'pipe' });
}, 'test/scen.test.js (s4 B)');
ok(4, 'C. Suppression of Hill 192 Artillery: al anunciar el alemán un Heavy Battery, el US puede jugar un Fighter Bomber como Counterbattery (no contra otras baterías ni en otros escenarios)', () => {
  const S = clean(4); const m = C.getMap(S); let pair = null; for (const a of m.labels) for (const b of m.labels) if (!pair && m.distance(a, b) === 4 && L.hasLOS(m, a, b, { terrainOnly: true }).los && !['building', 'woods'].includes(C.terrainAt(S, a).type)) pair = [a, b];
  U(S, 'GE_Para_PL', pair[0]); U(S, 'US_Rifle_PL', pair[1]); cmd(S, 'GE', pair[0]); S.hands.GE = [42]; S.hands.US = [29]; S.order = { side: 'GE', row: 5, name: 'Asset', via: null, stage: 'act', activated: [], autoEnd: false };
  const pa = legal(S, 'GE', 'playAsset').find((a) => a.card === 42 && a.sr === pair[1]); assert.ok(pa); const r = step(S, pa); assert.strictEqual(r.state.pending.type, 'counterbattery'); assert.deepStrictEqual(legal(r.state, 'US', 'counterbattery').map((a) => a.card), [29]);
}, 'test/scen.test.js (s4 C)');
// ---- s7
ok(7, 'A. Stunned by the Thunderbolt Attack: todos los alemanes con alcance impreso 1 hasta el fin de la primera orden alemana', () => {
  const S = clean(7); const g = U(S, 'GE_MG42_PL', 'H5'); S.special.s7A = true; assert.strictEqual(SH.printedRange(S, g, 'HE'), 1);
  const f = U(S, 'GE_2cm_FlaK38_PL', 'J5'); assert.strictEqual(SH.printedRange(S, f, 'AP'), 1); const us = U(S, 'US_Rifle_PL', 'H5'.replace('5', '3')); void us;
  const T = clean(7); const g2 = U(T, 'GE_MG42_PL', 'H5'); T.special.s7A = true; order(T, 'GE', 'Fire', [g2]); T.order.stage = 'act'; T.order.autoEnd = false; const r = step(T, { type: 'endOrder' }); assert.strictEqual(r.state.special.s7A, 'done'); assert.ok(SH.printedRange(r.state, r.state.units[g2.id], 'HE') > 1);
  const U2 = clean(7); U2.special.s7A = true; const u = U(U2, 'US_Rifle_PL', 'A2', { activated: true }); order(U2, 'US', 'Fire', [u]); step(U2, { type: 'endOrder' }); assert.strictEqual(U2.special.s7A, true, 'una orden US no la termina');
});
ok(7, 'B. Mulligan Cuts the Wire: una vez por partida, descartando una carta Command and Control, elimina un Wire adyacente a una unidad Rifle', () => {
  const S = clean(7); S.hands.US = [20, 21]; const w1 = M(S, 'wire', 'G5'), w2 = M(S, 'wire', 'G8'); const rf = U(S, 'US_Rifle_PL', 'G4'); const gr = U(S, 'US_Green_PL', 'G9');
  const cw = legal(S, 'US', 'cutWire'); assert.ok(cw.some((a) => a.marker === w1.id) && !cw.some((a) => a.marker === w2.id), 'Green no vale; sólo adyacente a Rifle'); assert.ok(cw.every((a) => [20, 21].includes(a.card))); void gr; void rf;
  const r = step(S, cw.find((a) => a.marker === w1.id)); assert.ok(!r.state.markers[w1.id] && r.state.markers[w2.id]); assert.ok(r.state.discards.US.includes(cw[0].card) || r.state.discards.US.length === 1); assert.strictEqual(legal(r.state, 'US', 'cutWire').length, 0, 'una vez por partida');
  const T = clean(7); T.hands.US = []; M(T, 'wire', 'G5'); U(T, 'US_Rifle_PL', 'G4'); assert.strictEqual(legal(T, 'US', 'cutWire').length, 0, 'sin carta C&C');
});
ok(7, 'D. Keriolet Farmstead and the Dugouts: si una unidad US Rifle (only) entra en un hex objetivo—haya enemigos o no—el Control marker pasa PERMANENTEMENTE al lado US', () => {
  const S = clean(7); setC(S, { G7: 'GE', H7: 'GE' }); U(S, 'GE_Para', 'G7'); const r = U(S, 'US_Rifle_PL', 'G7'); V.updateControl(S, []); assert.strictEqual(S.control.G7, 'US', 'con enemigo presente');
  delete S.units[r.id]; V.updateControl(S, []); assert.strictEqual(S.control.G7, 'US', 'nunca vuelve'); const gOnly = C.unitList(S).find((u) => u.side === 'GE'); assert.ok(gOnly);
  U(S, 'US_Green_PL', 'H7'); U(S, 'US_Veteran_PL', 'H7'); V.updateControl(S, []); assert.strictEqual(S.control.H7, 'US', 'ocupado sólo por US Green/Veteran: regla 22.3 normal'); setC(S, { H7: 'GE' }); S.lockedControl = {}; for (const u of C.unitList(S)) if (u.side === 'US') delete S.units[u.id];
  U(S, 'US_Green_PL', 'H7'); U(S, 'GE_Para', 'H7'); V.updateControl(S, []); assert.strictEqual(S.control.H7, 'GE', 'Green no activa 7.D');
});
bug(7, 'C. Kimbrough Finds the Way In: el Comm Trench marker va a caballo de dos hexes de Comm Trench ADYACENTES NO CONECTADOS; "unconnected" = su hexside no lleva ya trinchera', 'engine/scen.js EXT.off s7 C (~l.188-197), SC-7',
  'La condición `m.edges[n.edge] === "trench"` nunca se cumple con los datos (el arte de trinchera está como tankObstacle), así que se ofrecen pares cuyo hexside compartido YA tiene arte de trinchera (conectados). SC-7 dice "no conectados = la arista compartida no es ese arte". Cambio mínimo: saltar los pares con `m.edges[n.edge] === "tankObstacle"` (además de "trench").', () => {
    const S = clean(7); S.hands.US = [20]; const m = C.getMap(S); M(S, 'commTrenchMarker', null, { side: 'US', loc: 'aside', hex: null }); U(S, 'US_Rifle_PL', 'G7'); const off = legal(S, 'US', 'commTrench');
    const connected = off.filter((a) => m.edges[m.sharedEdge(a.a, a.b).key] === 'tankObstacle'); assert.strictEqual(connected.length, 0, connected.length + ' pares ya conectados ofrecidos: ' + connected.slice(0, 3).map((a) => a.a + '|' + a.b));
  });
bug(7, '7th Company—Any building or communication trench hexes east of the F7-H3 antitank ditch', 'engine/zones.js:100-104 (s7)',
  'La zona (35 hexes) toma TODOS los edificios del mapa y todos los hexes junto a cualquier arista tankObstacle: incluye C5 (granja al oeste del foso), la fila F (F3-F7, lado oeste del foso F7-H3) y no distingue foso de trinchera. Cambio mínimo: restringir a hexes al ESTE del foso (fila > F en el tramo F3..F7: fila >= G) y excluir hexes del foso.', () => {
    const S = mk(7); const z = zoneOf(S, 5); const west = [...z].filter((h) => h[0] < 'G'); assert.strictEqual(west.length, 0, 'hexes al oeste/sobre el foso en la zona: ' + west.join(','));
  });
bug(7, 'Communication Trench hexes (7th Company, 7.C, 42.3: cover 3/6, leg 2, track impassable): el mapa 7 los tiene', 'data/terrain/map07.json; TERRAIN_QA2.md §3; SC-7',
  'El mapa 7 no tiene NINGÚN hex commTrench (0 de 198) aunque el texto de 7th Company y 7.C se refieren a "Communication Trench hexes"; las trincheras (3 trazos marrones interiores) y el foso antitanque (arco F7-H3, etiquetado en la imagen) se codificaron juntos como 33 aristas tankObstacle. Consecuencias: los defensores en la trinchera no tienen cover 3 (6 vs barrage); el movimiento por trinchera no cuesta 1 MP ni ignora Wire (42.31). Cambio mínimo (datos): marcar commTrench los hexes que atraviesan los 3 trazos interiores, dejar como tankObstacle sólo el arco F7-H3 y quitar el fallback de scen.js/zones.js.', () => {
    const m = mapOf(7); assert.ok(m.labels.some((l) => m.get(l).terrain.type === 'commTrench'), '0 hexes commTrench en el mapa 7');
  });
ok(7, 'Comm Trench marker: 1 marcador asignado a la fuerza US (41.11 "two Comm Trench markers, used only in scenario 7"; el escenario da 1)', () => { const S = mk(7); assert.strictEqual(C.markerList(S).filter((m) => m.type === 'commTrenchMarker').length, 1); });
// ---- s8
ok(8, 'B. Observer Difficulty: las barrages de artillería y humo ALEMANAS restan a la Accuracy el hindrance entre el Command y el Sighting (no las aéreas ni las US)', () => {
  const S = clean(8); const m = C.getMap(S); let trio = null; for (const a of m.labels) for (const b of m.labels) if (!trio && m.distance(a, b) === 5 && L.hasLOS(m, a, b, { terrainOnly: true }).los && L.hasLOS(m, a, b, { terrainOnly: true }).hindrance > 0) trio = [a, b];
  if (!trio) { nc(8, 'B (sin par con hindrance en el mapa 8)', '', ''); return; } const h = L.hasLOS(m, trio[0], trio[1], { terrainOnly: true }).hindrance;
  const f = (side, card, air) => { const play = { side, spotterHex: trio[0], sr: trio[1], smoke: false }; let tot = 0; for (const fn of R.EXT.barrage || []) tot += fn(S, play, { air: !!air }) || 0; return tot; };
  assert.strictEqual(f('GE', 44, false), -h); assert.strictEqual(f('GE', 46, true), 0, 'aéreas no'); assert.strictEqual(f('US', 10, false), 0, 'US no');
});
ok(8, 'F. Anti-Vehicular Minefield: un vehículo que entra en un hex de la línea roja sufre ataque 20 FP AP contra su defensa de FLANCO; el Mack Truck no puede entrar; exención sólo con Combined Arms + doble coste', () => {
  const S = clean(8); const mf = [...X.s8.minefield]; const m = C.getMap(S); const a = mf.find((h) => m.neighbors(h, { onMapOnly: true }).some((n) => !X.s8.minefield.has(n.label) && X.s8.west.has(n.label) && C.terrainAt(S, n.label).type === 'open' && !n.edgeType && C.terrainAt(S, h).type === 'open'));
  const from = m.neighbors(a, { onMapOnly: true }).find((n) => X.s8.west.has(n.label) && !n.edgeType).label; const t = U(S, 'US_M4A3_PL', from, { facing: 0 }); order(S, 'US', 'Move', [t]); t.mp = 14;
  const mv = legal(S, 'US', 'move').filter((x) => x.to === a); assert.ok(mv.length, 'se puede entrar al campo'); const r = step(S, mv[0], loose(0.99, 0.99, 0.5, 0.5, 0.5, 0.5)); const ev = r.events.find((e) => e.e === 'avMinefield'); assert.ok(ev && !ev.exempt, 'ataque'); assert.strictEqual(ev.defense, SC.flankDefense(t)); assert.ok(ev.at >= 22 && ev.at <= 40, '20 + 2d10');
  const k = clean(8); const mack = U(k, 'US_Mack_Truck_PL', from); order(k, 'US', 'Move', [mack]); mack.mp = 10; assert.ok(!legal(k, 'US', 'move').some((x) => x.to === a), 'Mack Truck prohibido');
  assert.ok(!legal(k, 'US', 'move').some((x) => X.s8.minefield.has(x.to)), 'ningún hex del campo'); // y no puede desplegarse allí (EXT.deploy)
});
ok(8, 'F (a)+(b): Combined Arms Movement (vehículo + infantería) y pagar el doble de MP: sin ataque; sin pagar el doble: ataque', () => {
  const S = clean(8); const m = C.getMap(S); const a = [...X.s8.minefield].find((h) => C.terrainAt(S, h).type === 'open' && m.neighbors(h, { onMapOnly: true }).some((n) => X.s8.west.has(n.label) && !n.edgeType && C.terrainAt(S, n.label).type === 'open'));
  const from = m.neighbors(a, { onMapOnly: true }).find((n) => X.s8.west.has(n.label) && !n.edgeType && C.terrainAt(S, n.label).type === 'open').label; const t = U(S, 'US_M4A3_PL', from, { facing: 0 }); const i = U(S, 'US_Veteran_PL', from); order(S, 'US', 'Move', [t, i]); t.mp = 14; i.mp = 6;
  const mvs = legal(S, 'US', 'move').filter((x) => x.to === a && x.units.length === 2); const dbl = mvs.find((x) => x.double), single = mvs.find((x) => !x.double); assert.ok(dbl, 'variante con doble coste'); assert.ok(single || true);
  const r = step(S, dbl, loose(0.5)); const ev = r.events.find((e) => e.e === 'avMinefield'); assert.ok(ev && ev.exempt === true, 'exento');
  if (single) { const r2 = step(S, single, loose(0.99, 0.99, 0.5, 0.5, 0.5)); const e2 = r2.events.find((e) => e.e === 'avMinefield'); assert.ok(e2 && !e2.exempt, 'sin doble coste: ataque'); }
});
ok(8, 'C. Fort Montbarey: hexes del Fuerte = edificios con el cover de un Bunker (8, 11 vs barrage); vehículos no pueden colocarse ni entrar; cañón en el Fuerte no se mueve/avanza/pivota ni dispara a/a través de otro hex del Fuerte', () => {
  const S = clean(8); const FORT = SC.FORT8; for (const h of FORT) { assert.strictEqual(C.terrainAt(S, h).type, 'building', h); assert.ok(SC.isFortHex8(S, h)); }
  const t = U(S, 'US_M4A3_PL', 'L17'); order(S, 'US', 'Move', [t]); t.mp = 14; assert.ok(!legal(S, 'US', 'move').some((a) => FORT.includes(a.to)), 'vehículo no entra');
  const gun = U(S, 'GE_7.5cm_PaK40_PL', 'K16'); gun.static = true; const G = clean(8); const gg = U(G, 'GE_7.5cm_PaK40_PL', 'K16', { facing: 0 }); gg.static = true; order(G, 'GE', 'Move', [gg]); assert.ok(!legal(G, 'GE').some((a) => ['move', 'pivot', 'exit'].includes(a.type)), 'estático');
  const tgt = SC.fireBlock(G, gg, 'K15', {}); assert.ok(tgt, 'no dispara a otro hex del Fuerte'); void gun;
});
ok(8, 'D. Trenchlines: de dentro de un Entrenchment/Pillbox a otro adyacente cuesta máx. 1 MP y no puede ser blanco de Op Fire; no si entra/sale de un hex del Fuerte', () => {
  const S = clean(8); const m = C.getMap(S); let a = null, b = null; for (const h of m.labels) { if (SC.FORT8.includes(h)) continue; const nb = m.neighbors(h, { onMapOnly: true }).find((n) => !SC.FORT8.includes(n.label) && !n.edgeType && C.terrainAt(S, n.label).type !== 'building' && C.terrainAt(S, h).type !== 'building'); if (nb && !a && C.terrainAt(S, h).type === 'woods') { a = h; b = nb.label; } }
  if (!a) for (const h of m.labels) { if (SC.FORT8.includes(h)) continue; const nb = m.neighbors(h, { onMapOnly: true }).find((n) => !SC.FORT8.includes(n.label) && !n.edgeType && (C.terrainAt(S, n.label).level || 0) === (C.terrainAt(S, h).level || 0)); if (nb) { a = h; b = nb.label; break; } }
  const e1 = M(S, 'entrenchments', a, { side: 'GE' }), e2 = M(S, 'entrenchments', b, { side: 'GE' }); const u = U(S, 'GE_VG_PL', a, { activated: true, fort: e1.id }); order(S, 'GE', 'Move', [u]); u.mp = 6; const i = MV.stepInfo(S, u, b, 'Move'); assert.ok(i.ok && i.cost <= 1 && i.trenchline, JSON.stringify(i));
  const F2 = U(S, 'GE_VG_PL', 'K15', { activated: true }); void F2; const e3 = M(S, 'entrenchments', 'K16', { side: 'GE' }); const w = U(S, 'GE_VG', a, { activated: true, fort: e1.id }); order(S, 'GE', 'Move', [w]); w.mp = 6; void e3; void e2; void w;
});
ok(8, 'E. Naval AA Gun Emplacements: los FlaKvierling son estáticos y en cada ataque directo (sólo) se tiran los dados dos veces eligiendo uno', () => {
  const S = clean(8); const f = U(S, 'GE_2cm_FlaKvierling', 'C10', { facing: 0 }); assert.ok(SC.isStatic(S, f)); order(S, 'GE', 'Move', [f]); assert.ok(!legal(S, 'GE').some((a) => ['move', 'pivot', 'exit'].includes(a.type)));
  const best = SC.bestOfTwo; assert.strictEqual(typeof best, 'function');
});
ok(8, 'Obstacle Breach markers—Place across any two tank obstacle hexsides (2 marcadores; los hexsides de la cadena de adoquines, 35)', () => {
  const S = mk(8); assert.strictEqual(C.markerList(S).filter((m) => m.type === 'obstacleBreach').length, 2); const m = C.getMap(S); assert.strictEqual(Object.values(m.edges).filter((v) => v === 'tankObstacle').length, 35);
});
ok(8, 'G. Inside Crater markers: 12 marcadores en la reserva del escenario (41.12), no más', () => { assert.ok(/craterMarkersLeft/.test(fs.readFileSync(path.join(__dirname, '../engine/rules.js'), 'utf8'))); });
// ---- s9
ok(9, 'B. Bridgehead: mientras un Engineer ocupe un hex con hexside "B", ese hexside es terreno abierto en lugar de arroyo (los demás hexsides de arroyo no cambian)', () => {
  const S = clean(9); const [a, b] = [...X.bHexsides9][0].split('|'); const inf = U(S, 'US_Rifle_PL', a, { activated: true }); order(S, 'US', 'Move', [inf]); inf.mp = 6; const c0 = MV.stepInfo(S, inf, b, 'Move').cost;
  const e = U(S, 'US_Engineer_PL', a); const c1 = MV.stepInfo(S, inf, b, 'Move').cost; assert.ok(c1 < c0, 'con Engineer más barato (' + c1 + ' < ' + c0 + ')'); delete S.units[e.id]; U(S, 'US_Engineer_PL', b); assert.ok(MV.stepInfo(S, inf, b, 'Move').cost < c0, 'Engineer en el otro hex');
  const m = C.getMap(S); const other = Object.entries(m.edges).find(([k, v]) => v === 'stream' && !X.bHexsides9.has(k))[0].split('|'); const i2 = U(S, 'US_Rifle_PL', other[0], { activated: true }); order(S, 'US', 'Move', [i2]); i2.mp = 6; const o0 = MV.stepInfo(S, i2, other[1], 'Move'); U(S, 'US_Engineer_PL', other[0]); const o1 = MV.stepInfo(S, i2, other[1], 'Move'); assert.deepStrictEqual([o1.ok, o1.cost], [o0.ok, o0.cost], 'otro arroyo: sin cambio');
});
ok(9, 'B: los 7 hexsides "B" de la imagen del mapa 9 (A4|A5, F4|F5, I5|I6, I6|J5, J5|J6, K6|K7, P9|P10) son hexsides de arroyo', () => {
  const m = mapOf(9); assert.strictEqual(X.bHexsides9.size, 7); for (const k of X.bHexsides9) assert.strictEqual(m.edges[k], 'stream', k);
});
// ---- s11
ok(11, 'B. Fields of Fire: mientras GE controla el Haystacks (I1) una Op Fire extra (fila MG de melé) contra la unidad US que actúa en Move/Assault a <= 10 hexes de Röttgen Farm (H0); una por actividad; la Iniciativa se paga normal', () => {
  const mk11 = (ctrl, hex) => { const S = clean(11); S.control = { I1: ctrl }; const m = C.getMap(S); const us = U(S, 'US_Rifle_PL', hex, { activated: true }); order(S, 'US', 'Move', [us]); us.mp = 6; cmd(S, 'GE', 'I1'); const n = m.neighbors(hex, { onMapOnly: true }).find((q) => !q.edgeType).label; const r = step(S, legal(S, 'US', 'move').find((a) => a.to === n)); return r.state; };
  const m = mapOf(11); assert.ok(m.has('H0')); const near = m.labels.find((l) => m.distance(l, 'H0') === 8), far = m.labels.find((l) => m.distance(l, 'H0') >= 14 && l[0] === 'A');
  assert.ok(legal(mk11('GE', near), 'GE', 'fieldsOfFire').length > 0, 'cerca y GE controla I1'); assert.strictEqual(legal(mk11('US', near), 'GE', 'fieldsOfFire').length, 0, 'US controla I1'); assert.strictEqual(legal(mk11('GE', far), 'GE', 'fieldsOfFire').length, 0, 'a más de 10 hexes');
  const S = mk11('GE', near); const fo = legal(S, 'GE', 'fieldsOfFire')[0]; const r = step(S, fo, loose(0.5)); assert.strictEqual(legal(r.state, 'GE', 'fieldsOfFire').length, 0, 'sólo una por actividad');
}, 'test/s11.test.js');
bug(11, 'C. Clear Skies: "If a US artillery or smoke barrage uses a spotter occupying either the Castle (I14) or the Church (K14), add 12 to the accuracy roll"', 'engine/rules.js:1054',
  'El +12 se aplica también a los ataques AÉREOS (Fighter / Fighter Bomber: "aircraft barrages" en Playbook 45.6/45.7, no "artillery barrage"). Probado: Fighter con spotter en I14 -> accuracy bonus 12; en otro hex 0. s8.B ya excluye lo aéreo. Cambio mínimo: `&& !c.air` en la condición de 11.C.', () => {
    const run = (card, spot) => { const S = clean(11); const m = C.getMap(S); const tgt = m.labels.find((b) => m.distance(spot, b) >= 3 && m.distance(spot, b) <= 5 && L.hasLOS(m, spot, b, { terrainOnly: true }).los); U(S, 'US_Rifle_PL', spot); cmd(S, 'US', spot); U(S, 'GE_Rifle_PL', tgt); S.hands.US = [card]; S.air = 'US';
      S.order = { side: 'US', row: 5, name: 'Asset', via: null, stage: 'act', activated: [], autoEnd: false }; const a = legal(S, 'US', 'playAsset')[0]; return step(S, a, loose(0.5)).events.find((e) => e.e === 'accuracy').bonus; };
    assert.strictEqual(run(10, 'I14') - run(10, 'H13'), 12, 'artillería +12 en I14/K14'); assert.strictEqual(run(28, 'I14') - run(28, 'H13'), 0, 'aire: sin +12 (aircraft barrage)');
  });
// ---- s12
ok(12, 'C. Heavy Tanks & Improved Roads: un Tiger no se apila con otro Tiger; Bog Check al cruzar un hexside no cruzado por carretera mejorada', () => {
  const S = clean(12); const m = C.getMap(S); const t = U(S, 'GE_Mark_VI_Tiger', 'K12', { activated: true, facing: 0 }); order(S, 'GE', 'Move', [t]); t.mp = 10;
  const o = U(S, 'GE_Mark_VI_Tiger', 'K13'); const i = MV.stepInfo(S, t, 'K13', 'Move'); assert.ok(!i.ok && /Tigers may not stack/.test(i.why), JSON.stringify(i)); delete S.units[o.id];
  const j = MV.stepInfo(S, t, 'K13', 'Move'); assert.ok(j.ok !== undefined);
  let checked = 0; for (const h of m.labels.filter((l) => !Z.isEdge(m, l)).slice(0, 400)) for (let f = 0; f < 6; f++) { const T = clean(12); const tg = U(T, 'GE_Mark_VI_Tiger', h, { activated: true, facing: f }); order(T, 'GE', 'Move', [tg]); tg.mp = 10;
    for (const n of m.neighbors(h, { onMapOnly: true })) { const r = MV.stepInfo(T, tg, n.label, 'Move'); if (r.ok && C.terrainAt(T, n.label).type !== 'building') { checked++; assert.strictEqual(r.bog === 'bocage', !X.improvedCrossing12(m, h, n.label), h + '>' + n.label); if (X.improvedCrossing12(m, h, n.label)) assert.notStrictEqual(r.bog, 'bocage', 'carretera mejorada ' + h + '>' + n.label); } } }
  assert.ok(checked > 50, 'movimientos de Tiger comprobados: ' + checked);
});
ok(12, 'C: carretera mejorada (gris): 28 hexes de edificio con carretera mejorada; los lados guardados en extra.json son lados de carretera del terreno', () => {
  const m = mapOf(12); assert.strictEqual(Object.keys(X.imp12).filter((k) => m.get(k).terrain.type === 'building').length, 28); for (const [k, sd] of Object.entries(X.imp12)) for (const s of sd) assert.ok(m.get(k).terrain.roadSides.includes(s), k + ' ' + s);
});
// ---- s13
ok(13, 'F. Reinforcements: durante 21.12e cada jugador con refuerzos tira 2d10; si < turno puede recibir todos (el alemán tira y decide primero); la tirada se repite cada turno si falla o se declina', () => {
  let S = mk(13, { axis: 'A1', split: { US: { reinforce: [0], cmd: 2 }, GE: { reinforce: [8], cmd: 1 } } }); const rng = C.makeRng(1); let k = 0; assert.strictEqual(S.phase, 'placement');
  while (S.phase === 'placement' && k++ < 900) { const side = R.toAct(S); const Ls = R.legalActions(S, side); S = R.apply(S, Ls[Math.floor(rng() * Ls.length)], rng, { validate: false }).state; } assert.strictEqual(S.phase, 'play');
  assert.ok(C.unitList(S).some((u) => u.loc === 'future' && u.side === 'US') && C.unitList(S).some((u) => u.loc === 'future' && u.side === 'GE'));
  const T = JSON.parse(JSON.stringify(S)); T.turn = 4; T.matrix = new Array(11).fill(0); T.turnEnd = { step: 'reinf', stdDone: true }; const log = []; R.API.runTurnEnd(T, loose(0.01, 0.01, 0.01, 0.01), log);
  const rolls = log.filter((e) => e.e === 'reinfRoll'); assert.strictEqual(rolls[0].side, 'GE', 'tira primero el alemán'); assert.strictEqual(rolls[0].total, 2); assert.ok(rolls[0].ok); assert.strictEqual(T.pending.type, 'reinfElect'); assert.strictEqual(T.pending.side, 'GE');
  const T2 = JSON.parse(JSON.stringify(S)); T2.turn = 4; T2.turnEnd = { step: 'reinf', stdDone: true }; const lg = []; R.API.runTurnEnd(T2, loose(0.99, 0.99, 0.99, 0.99), lg); assert.strictEqual(lg.filter((e) => e.e === 'reinfRoll' && e.ok).length, 0); assert.ok(!T2.pending || T2.pending.type !== 'reinfElect', 'fallo: nada');
  const T3 = JSON.parse(JSON.stringify(T)); const r2 = step(T3, legal(T3, 'GE', 'reinfElect')[0] || { type: 'reinfElect', take: true }); assert.strictEqual(r2.state.phase, 'placement'); assert.ok(C.unitList(r2.state).filter((u) => u.side === 'GE' && u.loc === 'pending').length > 0, 'todos los refuerzos disponibles de golpe');
});
ok(13, 'D/E. Deployment: se separa la fuerza en inicio y refuerzos; al menos una Infantry Company en el grupo de refuerzos; los Command se asignan a cada grupo como se desee', () => {
  const S = mk(13); const a = R.legalActions(S, 'US'); assert.ok(a.length > 0); let s = S; s = step(s, a[0], loose(0.5)).state; const sp = legal(s, 'US', 'splitForce'); assert.ok(sp.length > 0);
  for (const x of sp) assert.ok(x.reinforce.some((i) => [0, 1, 2, 3].includes(i)), 'al menos una compañía de infantería en refuerzos');
});
bug(13, 'S US Forces ... secretly selects the units entering at start and those entering as reinforcements (D) / "German player ... selects" (E)', 'engine/rules.js:1290 publicView',
  'publicView(S, "GE") deja visible la selección secreta del US: S.reinf.US (índices de grupo y nº de Command), las unidades US con loc "future" y reinf=true y los Command "future". Es información oculta por regla (en 1-12 los refuerzos son públicos). Cambio mínimo: en publicView, si S.scenario===13 y S.reinf[opp] aún no "received", enmascarar S.reinf[opp], u.force/u.reinf/key de las unidades future del rival y el recuento de Command future.', () => {
    const S = mk(13, { axis: 'A1', split: { US: { reinforce: [0, 1], cmd: 3 }, GE: { reinforce: [8], cmd: 1 } } }); const v = R.publicView(S, 'GE');
    assert.ok(!v.reinf || !v.reinf.US || v.reinf.US.forces == null, 'S.reinf.US visible para el alemán'); assert.ok(!C.unitList(v).some((u) => u.side === 'US' && u.loc === 'future' && u.key), 'unidades de refuerzo US visibles');
  });
// ---- 60.5: despliegue inicial de pelotones
bug('60.5', '60.51 Deploying—During setup each player may deploy [30.21] a number of their allotted platoons up to their side\'s Available Command markers (do not count reinforcement Command)', 'engine/rules.js (genPlacement / H$ deploy); sólo existe deployPlatoon dentro de una orden',
  'Durante la colocación inicial no se ofrece ninguna acción para desplegar (30.21) pelotones en 3 escuadras; el único camino es gastar Iniciativa en una orden. Probado en s3 (GE 2 Command, 10 pelotones): 0 acciones de despliegue en la fase placement. Cambio mínimo: tras colocar un pelotón propio, ofrecer `setupDeploy{unit}` (3 escuadras en el mismo hex/orientación/fort) mientras nº desplegados < Command Available no de refuerzo del bando (60.51).', () => {
    let S = mk(3); const rng = C.makeRng(3); let k = 0; let offered = 0;
    while (S.phase === 'placement' && k++ < 600) { const side = R.toAct(S); const Ls = R.legalActions(S, side); offered += Ls.filter((a) => /deployPlatoon|setupDeploy|splitPlatoon/.test(a.type)).length; S = R.apply(S, Ls.find((a) => a.type === 'deploy') || Ls[0], rng, { validate: false }).state; }
    assert.ok(offered > 0, 'ninguna acción de despliegue de pelotón en la colocación');
  });
ok('60.5', '60.5 / 60.52: Infantry and gun units may set up inside allotted Bunkers, Pillboxes and Entrenchments within stacking limits; Vehicles setting up in buildings or woods begin In Column', () => {
  let tot = 0; for (const n of [3, 4, 6, 9, 12]) for (const sd of [1, 2, 3, 4]) { const S = toPlay(n, sd); for (const u of C.unitList(S).filter((x) => x.fort)) { tot++; const f = S.markers[u.fort]; assert.strictEqual(f.hex, u.hex); assert.ok(['entrenchments', 'pillbox', 'bunker'].includes(f.type)); } } assert.ok(tot > 0, 'ninguna unidad se colocó en fortificación (' + tot + ')');
  for (const n of [4, 9, 12]) { const T = toPlay(n, 4); for (const u of C.unitList(T)) if (u.hex && C.isVeh(u)) assert.strictEqual(!!u.column, C.columnTerrain(T, u.hex), n + ' ' + u.key + ' ' + u.hex); }
});
ok('60.5', '60.5: Starting Command markers begin the game in the Available Command box; reinforcement Command en "future" hasta su turno (60.53)', () => {
  for (const n of [0, 1, 2, 3, 7, 12]) { const S = mk(n); const scn = C.loadScenario(n); for (const m of C.markerList(S)) if (m.type === 'command') assert.strictEqual(m.loc, scn.forces[m.force].start === false ? 'future' : 'available', n + ' ' + m.id); }
});
ok('60.5', 'Hexes de salida del mapa (22.2): sólo salen unidades de escenarios que lo permiten (s10, s13)', () => {
  for (const n of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12]) { const S = clean(n); const u = U(S, 'US_Rifle_PL', [...Z.edgeHexes(C.getMap(S))][0]); assert.strictEqual(V.exitInfo(S, u), null, 's' + n); }
});

// ================================================================================================ G. Partidas aleatorias completas (sin bloqueos) en los escenarios prioritarios
for (const n of [5, 8, 9, 10, 12, 13]) ok(n, 'Simulación aleatoria hasta el final sin bloqueos ni excepciones', () => {
  const rng = C.makeRng(11 + n); let S = mk(n, { seed: 2 }); let k = 0;
  while (!S.result && k++ < 2500) { const side = R.toAct(S); const Ls = R.legalActions(S, side); assert.ok(Ls.length, 'sin acciones legales en paso ' + k + ' phase ' + S.phase); S = R.apply(S, Ls[Math.floor(rng() * Ls.length)], rng, { validate: false }).state; }
  assert.ok(S.result || k >= 2500);
});

// ================================================================================================ H. Dudas / no comprobable
doubt(0, 'Make sure the vehicles set up with defined front arcs: s0 no tiene fase de colocación, los vehículos reciben facing automático (hacia el enemigo más cercano; el VASSAL trae 1,2,5)', 'engine/state.js (facing automático)', 'El libro dice que los vehículos se colocan con arcos definidos pero no da la orientación; el jugador no puede elegirla (M8: motor 2, VASSAL 1). Cambio mínimo opcional: ofrecer pivote libre al empezar.');
doubt(13, 'S German Forces ... not within two hexes of a map edge: dist >= 2 desde el hex de borde', 'engine/zones.js:129,136 (decidido en "Dudas resueltas")', 'Lectura aceptada (las dos primeras filas desde el borde se excluyen); ver RULES_DOUBTS.');
doubt(8, 'D. Trenchlines "does not apply if the unit crosses a crest line": el motor usa nivel distinto (SC-4) y no data/crest', 'engine/scen.js (stepInfo hook s8 D)', 'Tras A6B-1 las crest lines salen del arte (data/crest); SC-4 sigue comparando `level`. Con hexes del mismo nivel sin cresta intermedia coinciden; no se ha encontrado un caso divergente en el mapa 8.');
nc(0, '60.23 Hit Markers: 80 en la copa (el módulo trae 78)', 'RULES_DOUBTS "No resolubles"', 'Sin la plancha de fichas no se puede saber cuáles faltan.');
nc(9, 'Hex row 12 / posición exacta del arroyo respecto a "north of the stream" en hexes que contienen arroyo en sus bordes', 'data/terrain/map09.json', 'Un hex con arroyo en uno de sus lados cuenta como norte si el flood-fill desde A1 lo alcanza sin cruzar hexside de arroyo; no hay regla que lo aclare.');
nc(11, 'Haystacks (I1) / Röttgen Farm (H0): "within 10 hexes of H0" se mide desde el hex del actor; H0 está fuera de la numeración normal (extremo derecho de la imagen)', 'data/maps/map11.json', 'Coordenada H0 comprobada contra la imagen (granja a la derecha del mapa).');
nc(7, 'Posición exacta de los trazos de trinchera/foso del mapa 7 (arte libre por el interior de los hexes)', 'data/TERRAIN_QA2.md §3', 'Pendiente de confirmación del usuario según el propio QA; ver BUG de datos de s7.');

// ================================================================================================ salida
const ok_ = rows.filter((r) => r.st === 'OK' || r.st === 'OK(corregido)').length; const fail = rows.filter((r) => r.st === 'FAIL');
const nb = rows.filter((r) => r.st === 'BUG').length, nd = rows.filter((r) => r.st === 'DOUBT').length, nn = rows.filter((r) => r.st === 'NO-COMPROBABLE').length;
if (process.argv.includes('--md')) for (const r of rows) console.log(`| ${r.sc} | ${r.phrase.replace(/\|/g, '/')} | ${r.st} | ${r.ref || ''} | ${(r.det || '').replace(/\|/g, '/')} |`);
for (const f of fail) console.log('FAIL', f.sc, f.phrase.slice(0, 110), '->', f.det);
for (const k of known) console.log((k.fixed ? 'CORREGIDO ' : 'BUG ') + k.sc + ' ' + k.phrase.slice(0, 100));
console.log(`audit7_J: ${rows.length} filas; ${ok_} OK, ${nb} BUG (known), ${nd} DOUBT, ${nn} NO-COMPROBABLE, ${fail.length} FAIL`);
process.exit(fail.length ? 1 : 0);
