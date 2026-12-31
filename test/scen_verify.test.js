'use strict';
// Verificación escenarios 0-13 contra el PDF de escenarios 2025 (páginas de situación y de fuerzas leídas como imagen).
// Ver data/SCENARIO_VERIFY.md. Las tablas de abajo se transcribieron de las imágenes del PDF, NO del JSON.
// Circulos de refuerzo: números ABSOLUTOS del Time Track (60.53) salvo s11, donde 2/3/5/7 son turnos tras el inicio (5).
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const V = require('../engine/victory');
let n = 0; const ok = (name, fn) => { fn(); n++; };

// ---- cabecera (caja "Situation Report" de cada escenario)
// [turn, SD, sniper, initSide, initPos, vpMarker(null|[side,pos]), cubes, cmdUS, cmdGE, air, fixedUS, randUS, fixedGE, randGE, fate, setupOrder]
const R_ = 'R';
const HEAD = {
  0: [12, 16, 'US', 'GE', 1, null, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3, 2, 'US', [4, 24], 0, [49], 0, 'US', ['US', 'GE']],
  1: [12, 16, 'GE', 'US', 4, null, Array(10).fill(R_), 3, 3, 'US', [6, 16, 31], 1, [53], 1, 'US', ['US', 'GE']],
  2: [5, 13, 'US', 'GE', 12, null, [1, 1, 1, ...Array(7).fill(R_)], 3, 3, 'US', [16, 20, 22, 31, 34], 1, [], 3, 'GE', ['US', 'GE']],
  3: [9, 13, 'GE', 'US', 10, ['0', 0], Array(10).fill(R_), 3, 2, 'US', [8, 10, 18, 25, 30], 1, [46, 53], 1, 'US', ['GE', 'US']],
  4: [9, 13, 'GE', 'US', 10, ['0', 0], Array(10).fill(R_), 3, 3, 'US', [10, 18, 19, 22, 29], 1, [44, 45, 47, 50, 54], 1, 'US', ['GE', 'US']],
  5: [9, 13, 'GE', 'US', 4, ['0', 0], Array(10).fill(R_), 3, 3, 'US', [7, 10, 16, 22, 28], 1, [38, 50, 54], 1, 'GE', ['GE', 'US']],
  6: [9, 13, 'US', 'GE', 10, ['0', 0], Array(10).fill(R_), 3, 3, 'US', [27, 28, 34], 1, [43, 48, 53], 3, 'GE', ['US', 'GE']],
  7: [8, 13, 'GE', 'US', 7, ['0', 0], [1, 1, 1, 4, ...Array(6).fill(R_)], 2, 1, 'US', [20, 21, 32, 33, 34], 1, [], 1, 'US', ['US', 'GE']],
  8: [5, 13, 'GE', 'US', 12, null, Array(10).fill(R_), 3, 2, 'US', [10, 12, 16, 18, 19, 23, 33], 1, [44, 45, 49, 51, 54], 1, 'US', ['GE', 'US']],
  9: [9, 13, 'GE', 'US', 8, ['0', 0], Array(10).fill(R_), 3, 2, 'US', [5, 9, 17, 19, 25], 1, [45, 50, 53], 1, 'US', ['GE', 'US']],
  10: [9, 14, 'GE', 'US', 12, ['0', 0], Array(10).fill(R_), 3, 2, 'US', [16, 19, 22, 34], 4, [48, 50], 2, 'US', ['GE', 'US']],
  11: [5, 13, 'GE', 'US', 2, ['GE', 12], [3, 3, 7, 7, 7, 7, ...Array(4).fill(R_)], 3, 2, 'US', [1, 11, 31], 1, [49], 1, 'US', ['GE', 'US']],
  12: [5, 13, 'US', 'GE', 6, null, Array(10).fill(R_), 3, 3, 'US', [7, 8, 16, 18, 19, 27, 34], 4, [38, 39, 54], 2, 'US', ['US', 'GE']],
  13: [3, 13, 'GE', 'US', 5, ['GE', 14], Array(10).fill(R_), 3, 3, 'US', [16, 19], 4, [49], 2, 'US', ['GE', 'US']],
};
ok('cabecera: turno/SD, Sniper, iniciativa, VP, cubos, Mando, Aire, activos, Fate y orden de despliegue (JSON y estado del motor)', () => {
  for (let i = 0; i <= 13; i++) {
    const [turn, sd, sn, is, ip, vp, cubes, cu, cg, air, fu, ru, fg, rg, fate, order] = HEAD[i]; const sc = C.loadScenario(i); const S = R.createState(i, { seed: 3 });
    const tag = 's' + i;
    assert.strictEqual(sc.turn, turn, tag + ' turn'); assert.strictEqual(sc.suddenDeath, sd, tag + ' SD'); assert.strictEqual(sc.sniper, sn, tag);
    assert.deepStrictEqual(sc.initiative, { side: is, pos: ip }, tag + ' init'); assert.deepStrictEqual(sc.orderCubes, cubes, tag + ' cubos');
    assert.deepStrictEqual(sc.commandRadius, { US: cu, GE: cg }, tag); assert.strictEqual(sc.airSupport, air, tag); assert.strictEqual(sc.fate, fate, tag);
    assert.deepStrictEqual(sc.assets.US.cards, fu, tag + ' US cards'); assert.strictEqual(sc.assets.US.random, ru, tag); assert.deepStrictEqual(sc.assets.GE.cards, fg, tag + ' GE cards'); assert.strictEqual(sc.assets.GE.random, rg, tag);
    assert.deepStrictEqual(sc.setupOrder, order, tag + ' orden de despliegue (60.5: cajas Deployment de arriba abajo)');
    if (vp) assert.deepStrictEqual(sc.vpMarker, { side: vp[0], pos: vp[1] }, tag + ' vp'); else assert.strictEqual(sc.vpMarker, null, tag + ' vp NA');
    // motor
    assert.strictEqual(S.turn, turn, tag); assert.strictEqual(S.suddenDeath, sd, tag); assert.strictEqual(S.sniper, sn, tag); assert.strictEqual(S.air, air, tag); assert.strictEqual(S.fate, fate, tag);
    assert.strictEqual(S.init, is === 'US' ? ip : -ip, tag + ' init signo (US +, GE -)'); assert.deepStrictEqual(S.cmdRadius, { US: cu, GE: cg }, tag);
    assert.strictEqual(S.vpOn, !!vp, tag + ' vpOn'); assert.strictEqual(S.vp, !vp ? 0 : vp[0] === 'US' ? vp[1] : vp[0] === 'GE' ? -vp[1] : 0, tag + ' vp signo');
    assert.strictEqual(S.matrix.reduce((a, b) => a + b, 0), 10, tag + ' 10 cubos');
    const fixedCount = {}; for (const c of cubes) if (c !== R_) fixedCount[c] = (fixedCount[c] || 0) + 1; for (const [k, v] of Object.entries(fixedCount)) assert.ok(S.matrix[k] >= v, tag + ' cubo fijo en ' + k);
    assert.strictEqual(S.hands.US.length, fu.length + ru, tag + ' mano US'); assert.ok(fu.every((c) => S.hands.US.includes(c)), tag);
    assert.strictEqual(S.hands.GE.length, fg.length + rg, tag + ' mano GE (s2: las 3 de la regla B son las "three random")'); assert.ok(fg.every((c) => S.hands.GE.includes(c)), tag);
    if (S.phase === 'placement') assert.strictEqual(S.placement.order[0], order.filter((s) => S.placement.order.includes(s))[0], tag + ' primer bando que despliega');
  }
});

// ---- refuerzos: [bando, círculo impreso, turno absoluto esperado]
const REINF = {
  0: [], 1: [['US', 13, 13], ['US', 14, 14]], 2: [['US', 7, 7], ['GE', 8, 8]], 3: [['US', 10, 10], ['US', 11, 11], ['GE', 11, 11]], 4: [['US', 11, 11]],
  5: [['US', 10, 10], ['US', 10, 10], ['GE', 10, 10], ['GE', 11, 11]], 6: [], 7: [], 8: [['US', 8, 8]], 9: [], 10: [['US', 11, 11], ['GE', 11, 11]],
  11: [['US', 2, 7], ['US', 3, 8], ['US', 3, 8], ['US', 5, 10], ['US', 7, 12]], // círculos RELATIVOS al inicio (turno 5)
  12: [['GE', 7, 7], ['GE', 7, 7], ['GE', 9, 9], ['GE', 9, 9]], 13: [],
};
ok('refuerzos: cada grupo con círculo llega en el turno esperado (absoluto salvo s11 relativo), siempre después del inicio y antes de Sudden Death', () => {
  for (let i = 0; i <= 13; i++) {
    const sc = C.loadScenario(i); const fut = sc.forces.filter((f) => f.start === false);
    assert.deepStrictEqual(fut.map((f) => [f.side, f.circle, f.arrivalTurn]), REINF[i], 's' + i + ' refuerzos');
    for (const f of fut) {
      assert.ok(f.arrivalTurn > sc.turn, `s${i}: llegada ${f.arrivalTurn} debe ser posterior al turno inicial ${sc.turn} (si no, nunca llega)`);
      assert.ok(f.arrivalTurn < sc.suddenDeath, `s${i}: llegada ${f.arrivalTurn} antes de Sudden Death ${sc.suddenDeath}`);
      assert.strictEqual(f.arrivalTurn, f.circle + (f.circleRelativeTo || 0), `s${i}: arrivalTurn = círculo (+ inicio si es relativo)`);
      assert.strictEqual(!!f.circleRelativeTo, i === 11, `s${i}: sólo s11 usa círculos relativos`);
    }
    // el marcador de refuerzo del VASSAL (pista de tiempo) coincide: se comprobó con data/scenarios_raw.json (ver SCENARIO_VERIFY.md)
  }
});
ok('refuerzos: el motor los trae en el turno exacto (avance de turno -> colocación why=reinforce) y no antes', () => {
  for (let i = 0; i <= 12; i++) {
    const sc = C.loadScenario(i); const turns = [...new Set(sc.forces.filter((f) => f.start === false).map((f) => f.arrivalTurn))];
    for (const t of turns) {
      const run = (turn) => {
        const S = R.createState(i, { seed: 5 }); S.phase = 'play'; S.placement = null; S.order = null; S.pending = null; S.split = null;
        for (const u of C.unitList(S)) if (u.loc === 'pending' || u.loc === 'aside') { u.loc = 'map'; u.hex = null; }
        S.turn = turn - 1; S.turnEnd = { step: 'advance' }; const log = []; R.API.runTurnEnd(S, C.makeRng(7), log); return { S, log };
      };
      const { S, log } = run(t); assert.strictEqual(S.turn, t);
      const arrivals = sc.forces.map((f, fi) => [f, fi]).filter(([f]) => f.start === false && f.arrivalTurn === t);
      const want = arrivals.reduce((a, [f]) => a + f.units.reduce((b, u) => b + u.count, 0), 0);
      const got = C.unitList(S).filter((u) => u.loc === 'pending' && arrivals.some(([, fi]) => fi === u.force)).length;
      assert.strictEqual(got, want, `s${i} turno ${t}: unidades que llegan`); assert.ok(log.some((e) => e.e === 'reinforcements'), `s${i} t${t} evento reinforcements`);
      assert.strictEqual(S.phase, 'placement'); assert.strictEqual(S.placement.why, 'reinforce');
      const cmdWant = arrivals.reduce((a, [f]) => a + (f.markers || []).filter((m) => m.type === 'Command').reduce((b, m) => b + m.count, 0), 0);
      const cmdAvail = C.markerList(S).filter((m) => m.type === 'command' && m.loc === 'available' && arrivals.some(([, fi]) => fi === m.force)).length;
      assert.strictEqual(cmdAvail, cmdWant, `s${i} t${t}: Command de refuerzo entra disponible`);
      // un turno antes (o cualquier turno sin círculo) no llega nada de ese grupo
      const { S: P } = run(t - 1); assert.ok(!C.unitList(P).some((u) => u.loc === 'pending' && arrivals.some(([, fi]) => fi === u.force)), `s${i}: nada llega en el turno ${t - 1}`);
    }
    // todas las unidades 'future' pertenecen a un grupo con llegada
    const S0 = R.createState(i, { seed: 1 }); for (const u of C.unitList(S0).filter((x) => x.loc === 'future')) assert.ok(sc.forces[u.force].start === false && sc.forces[u.force].arrivalTurn, `s${i} future sin turno`);
  }
});

// ---- recuentos iniciales (unidades por bando y situación; Command; marcadores) tal como muestran las páginas de fuerzas
const COUNTS = {
  0: { u: { 'US:map': 9, 'GE:map': 8 }, cmd: { 'US:available': 2, 'GE:available': 2 } },
  1: { u: { 'US:pending': 6, 'GE:pending': 9, 'GE:aside': 1, 'US:future': 8 }, cmd: { 'US:available': 2, 'GE:available': 2, 'US:future': 2 }, mk: { 'GE:sighting:hidden': 6, 'GE:sighting:false': 4 } },
  2: { u: { 'US:pending': 16, 'GE:pending': 30, 'US:future': 6, 'GE:future': 10 }, cmd: { 'US:available': 4, 'GE:available': 6, 'US:future': 2, 'GE:future': 2 }, mk: { 'US:sighting:wire': 6, 'US:sighting:mines': 2, 'US:sighting:hidden': 6, 'US:sighting:false': 4, 'US:entrenchments': 10 } },
  3: { u: { 'GE:pending': 10, 'US:pending': 6, 'US:future': 10, 'GE:future': 2 }, cmd: { 'GE:available': 2, 'US:available': 2, 'US:future': 3, 'GE:future': 1 }, mk: { 'GE:entrenchments': 6, 'GE:sighting:wire': 4, 'GE:sighting:mines': 6, 'GE:sighting:hidden': 6, 'GE:sighting:false': 6 } },
  4: { u: { 'GE:pending': 11, 'US:pending': 14, 'US:future': 4 }, cmd: { 'GE:available': 3, 'US:available': 4 }, mk: { 'GE:entrenchments': 4, 'GE:sighting:roadblock': 2, 'GE:sighting:wire': 4, 'GE:sighting:mines': 8, 'GE:sighting:hidden': 6, 'GE:sighting:false': 6 } },
  5: { u: { 'GE:aside': 3, 'US:pending': 10, 'US:future': 12, 'GE:future': 11 }, cmd: { 'GE:available': 1, 'US:available': 2, 'US:future': 2, 'GE:future': 3 } },
  6: { u: { 'US:pending': 12, 'GE:pending': 15 }, cmd: { 'US:available': 3, 'GE:available': 4 }, mk: { 'US:entrenchments': 8, 'US:sighting:wire': 4, 'US:sighting:hidden': 6, 'US:sighting:false': 4 } },
  7: { u: { 'US:map': 9, 'GE:pending': 9, 'GE:map': 4 }, cmd: { 'US:available': 3, 'GE:available': 3 }, mk: { 'GE:wire': 23, 'GE:pillbox': 1, 'GE:entrenchments': 1, 'US:commTrenchMarker': 1 } },
  8: { u: { 'US:pending': 17, 'US:future': 4, 'GE:pending': 14 }, cmd: { 'US:available': 4, 'US:future': 2, 'GE:available': 4 }, mk: { 'US:obstacleBreach': 2, 'GE:pillbox': 8, 'GE:entrenchments': 12, 'GE:sighting:wire': 4, 'GE:sighting:mines': 8, 'GE:sighting:hidden': 8, 'GE:sighting:false': 8 } },
  9: { u: { 'US:pending': 14, 'GE:pending': 9 }, cmd: { 'US:available': 4, 'GE:available': 3 }, mk: { 'GE:entrenchments': 4, 'GE:sighting:wire': 4, 'GE:sighting:mines': 4, 'GE:sighting:hidden': 4, 'GE:sighting:false': 4 } },
  10: { u: { 'US:pending': 11, 'US:future': 2, 'GE:pending': 8, 'GE:future': 1 }, cmd: { 'US:available': 3, 'US:future': 2, 'GE:available': 3 }, mk: { 'GE:bunker': 2, 'GE:sighting:roadblock': 4, 'GE:sighting:hidden': 8, 'GE:sighting:false': 8 } },
  11: { u: { 'US:pending': 14, 'US:future': 27, 'GE:pending': 12, 'GE:map': 1 }, cmd: { 'US:available': 8, 'GE:available': 1 }, mk: { 'GE:entrenchments': 2, 'GE:sighting:hidden': 12, 'GE:sighting:false': 8 } },
  12: { u: { 'US:aside': 3, 'US:pending': 25, 'GE:pending': 3, 'GE:future': 22 }, cmd: { 'US:available': 6, 'GE:available': 1, 'GE:future': 5 }, mk: { 'US:entrenchments': 10, 'US:sighting:wire': 8, 'US:sighting:hidden': 8, 'US:sighting:false': 6 } },
  13: { u: { 'US:future': 24, 'GE:future': 18 }, cmd: { 'US:future': 8, 'GE:future': 6 }, mk: { 'GE:entrenchments': 7, 'GE:sighting:roadblock': 4, 'GE:sighting:mines': 7, 'GE:sighting:hidden': 6, 'GE:sighting:false': 3 } },
};
ok('recuentos iniciales de unidades, Command, Sighting y fortificaciones (páginas de fuerzas del PDF)', () => {
  for (let i = 0; i <= 13; i++) {
    const S = R.createState(i, { seed: 1 }); const u = {}, c = {}, m = {};
    for (const x of C.unitList(S)) { const k = x.side + ':' + x.loc; u[k] = (u[k] || 0) + 1; }
    for (const x of C.markerList(S)) { if (x.type === 'command') { const k = x.side + ':' + x.loc; c[k] = (c[k] || 0) + 1; } else if (x.type !== 'control') { const k = x.side + ':' + x.type + (x.type === 'sighting' ? ':' + x.content : ''); m[k] = (m[k] || 0) + 1; } }
    assert.deepStrictEqual(u, COUNTS[i].u, 's' + i + ' unidades'); assert.deepStrictEqual(c, COUNTS[i].cmd, 's' + i + ' Command'); assert.deepStrictEqual(m, COUNTS[i].mk || {}, 's' + i + ' marcadores');
  }
});

// ---- Control inicial de objetivos (caja Deployment: "Place a Control marker ... side face up")
const OBJ = {
  0: [['A2', 'US'], ['R4', 'GE']], 1: ['GE', 5], 2: ['US', 5], 3: ['GE', 5], 4: ['GE', 5], 5: ['GE', 5], 6: ['US', 4], 7: ['GE', 6], 8: [null, 1], 9: [null, 0], 10: [null, 0], 11: ['GE', 6], 12: [null, 0], 13: ['GE', 7],
};
ok('objetivos: número y Control inicial (1: GE, 2: US, 3-5,7,11,13: GE, 6: US, 0: A2 US / R4 GE y 5 sin control; 8-10,12 sin Control)', () => {
  for (let i = 0; i <= 13; i++) {
    const S = R.createState(i, { seed: 1 }); const objs = C.objectives(S);
    if (i === 0) { assert.strictEqual(objs.length, 7); assert.deepStrictEqual(S.control, { A2: 'US', R4: 'GE' }); continue; }
    const [side, cnt] = OBJ[i]; assert.strictEqual(objs.length, cnt, 's' + i + ' nº objetivos');
    for (const h of objs) assert.strictEqual(S.control[h] || null, side, `s${i} ${h}`);
  }
});

// ---- victoria: VP por unidad eliminada / objetivo / salida
ok('victoria: VP de eliminación, objetivos y salida por escenario (cajas Victory Conditions)', () => {
  const CFG = V.CFG;
  const elim = (i) => CFG[i].elim; const o = (i) => CFG[i].objVP;
  assert.deepStrictEqual(elim(3), { gain: 'GE', veh: 0, gun: 0, inf: 1 }); assert.deepStrictEqual(o(3), { US: 8 });
  assert.deepStrictEqual(elim(4), { gain: 'GE', veh: 3, gun: 2, inf: 1 }); assert.deepStrictEqual(o(4), { US: 8 });
  assert.deepStrictEqual(elim(5), { gain: 'GE', veh: 3, gun: 0, inf: 1 }); assert.deepStrictEqual(o(5), { US: 8 });
  assert.deepStrictEqual(elim(6), { gain: 'US', veh: 3, gun: 2, inf: 1 }); assert.deepStrictEqual(o(6), { GE: 6 });
  assert.deepStrictEqual(elim(7), { gain: 'both', veh: 1, gun: 1, inf: 1 }); assert.strictEqual(CFG[7].perTurnObj, 1);
  assert.deepStrictEqual(elim(9), { gain: 'GE', veh: 3, gun: 0, inf: 1 }); assert.strictEqual(CFG[9].geWinAt, 33); assert.strictEqual(CFG[9].endNorthOfStream, true);
  assert.deepStrictEqual(elim(10), { gain: 'GE', veh: 3, gun: 2, inf: 1 }); assert.deepStrictEqual(CFG[10].exit, { side: 'US', edge: 'S', pl: 3, sq: 1, freshOnly: true });
  assert.deepStrictEqual(elim(11), { gain: 'GE', veh: 3, gun: 0, inf: 1 }); assert.deepStrictEqual(o(11), { US: 3 });
  assert.deepStrictEqual(elim(13), { gain: 'GE', veh: 3, gun: 2, inf: 1 }); assert.deepStrictEqual(o(13), { US: 7 }); assert.strictEqual(CFG[13].exit.pl, 3); assert.strictEqual(CFG[13].exit.sq, 1);
  assert.strictEqual(CFG[0].mode, 'most'); assert.strictEqual(CFG[1].mode, 'allUS'); assert.deepStrictEqual([CFG[2].mode, CFG[2].n], ['geAtLeast', 3]);
  for (const i of [0, 1, 2, 8, 12]) assert.strictEqual(R.createState(i, { seed: 1 }).vpOn, false, 's' + i + ' sin pista VP');
});
ok('victoria: s1 (US necesita los 5), s2 (GE necesita 3 de 5), s0 (más objetivos, empate = Fate) y s6 (GE +6, US pierde 6 al revertir... GE gana 6/objetivo)', () => {
  const mk = (i, ctrl) => { const S = R.createState(i, { seed: 1 }); S.control = Object.assign({}, ctrl); return S; };
  const objs = (i) => C.objectives(R.createState(i, { seed: 1 }));
  let S = mk(1, Object.fromEntries(objs(1).map((h) => [h, 'US']))); assert.strictEqual(V.finalOutcome(S).winner, 'US');
  S = mk(1, Object.fromEntries(objs(1).map((h, k) => [h, k ? 'US' : 'GE']))); assert.strictEqual(V.finalOutcome(S).winner, 'GE');
  S = mk(2, Object.fromEntries(objs(2).map((h, k) => [h, k < 3 ? 'GE' : 'US']))); assert.strictEqual(V.finalOutcome(S).winner, 'GE');
  S = mk(2, Object.fromEntries(objs(2).map((h, k) => [h, k < 2 ? 'GE' : 'US']))); assert.strictEqual(V.finalOutcome(S).winner, 'US');
  S = mk(0, { A2: 'US', R4: 'GE' }); assert.strictEqual(V.finalOutcome(S).winner, 'US', 'empate 1-1: Fate (US)'); S.fate = 'GE'; assert.strictEqual(V.finalOutcome(S).winner, 'GE');
  // s3: el VP sólo cuenta al final por el marcador; empate -> Fate
  S = R.createState(3, { seed: 1 }); assert.strictEqual(V.finalOutcome(S).winner, 'US', '0 VP: gana quien tiene Fate (US en s3)');
});
ok('victoria s3/s4/s5/s13: +8/+7 al capturar y -8/-7 si el objetivo revierte; s6: GE +6 por objetivo (el US parte con los 4)', () => {
  for (const [i, who, n] of [[3, 'US', 8], [4, 'US', 8], [5, 'US', 8], [13, 'US', 7]]) {
    const S = R.createState(i, { seed: 1 }); S.phase = 'play'; S.placement = null; S.split = null; S.units = {}; const h = C.objectives(S)[0]; const log = [];
    const u = C.spawnUnit(S, 'US_Rifle_PL', 'US', h, { loc: 'map' }); const base = S.vp;
    V.updateControl(S, log); assert.strictEqual(S.vp - base, n, `s${i} captura`); delete S.units[u.id]; C.spawnUnit(S, 'GE_Rifle_PL', 'GE', h, { loc: 'map' }); V.updateControl(S, log); assert.strictEqual(S.vp, base, `s${i} revierte`);
    void who;
  }
  const S = R.createState(6, { seed: 1 }); S.phase = 'play'; S.placement = null; S.units = {}; const h = C.objectives(S)[0];
  assert.strictEqual(S.control[h], 'US'); C.spawnUnit(S, 'GE_Rifle_PL', 'GE', h, { loc: 'map' }); const b = S.vp; V.updateControl(S, []); assert.strictEqual(S.vp - b, -6, 's6: el GE gana 6 al tomar el objetivo (marcador hacia GE)');
});

// ---- posiciones fijas y zonas
const FIXED = {
  0: { US: { M4A1_PL: ['A2'], M8_Armored_Car: ['B2'], Green_PL: ['A3'], Rifle_PL: ['A4', 'A5', 'A6'], M1919_MG: ['A1', 'A2'], '.50cal_MG': ['A7'] }, GE: { Stug_III: ['P3', 'Q4'], Stug_III_PL: ['R4'], Rifle_PL: ['P3', 'Q4', 'R4'], MG34: ['R3'], MG42: ['R7'] } },
};
ok('s0: hexes de despliegue fijos (PDF p.3) y facing nulo; s7/s11/s12: hexes fijos de la página de fuerzas', () => {
  const S = R.createState(0, { seed: 1 }); const at = {};
  for (const u of C.unitList(S)) { const k = u.side + ':' + u.key.replace(/^(US|GE)_/, ''); (at[k] = at[k] || []).push(u.hex); }
  for (const side of ['US', 'GE']) for (const [k, hs] of Object.entries(FIXED[0][side])) assert.deepStrictEqual((at[side + ':' + k] || []).sort(), hs.slice().sort(), 's0 ' + side + ' ' + k);
  const S7 = R.createState(7, { seed: 1 }); const h7 = (side, key) => C.unitList(S7).filter((u) => u.side === side && u.key === key).map((u) => u.hex).sort();
  assert.deepStrictEqual(h7('US', 'US_Rifle_PL'), ['A2', 'A3']); assert.deepStrictEqual(h7('US', 'US_M1919_MG_PL'), ['A4']);
  assert.deepStrictEqual(h7('US', 'US_Green_PL'), ['D11', 'E11', 'F11', 'I1', 'J1', 'K1']);
  assert.deepStrictEqual(h7('GE', 'GE_2cm_FlaK38_PL'), ['H5']); assert.deepStrictEqual(h7('GE', 'GE_2cm_FlaK38'), ['J5', 'J6', 'K6']);
  const mk = (t) => C.markerList(S7).filter((m) => m.type === t); assert.deepStrictEqual(mk('pillbox').map((m) => m.hex), ['I7']); assert.deepStrictEqual(mk('entrenchments').map((m) => m.hex), ['H5']);
  assert.deepStrictEqual(mk('wire').map((m) => m.hex).sort(), ['G4', 'G5', 'G6', 'G7', 'G8', 'G9', 'G10', 'H3', 'I3', 'J3', 'K4', 'L3', 'M4', 'M5', 'M6', 'L6', 'L7', 'K8', 'J8', 'I9', 'H9', 'H10', 'I11'].sort());
  assert.strictEqual(C.unitList(R.createState(11, { seed: 1 })).find((u) => u.key === 'GE_Pz_IV_H').hex, 'R21');
  const S12 = R.createState(12, { seed: 1 }); const z = R.API.deployZone(S12, C.unitList(S12).find((u) => u.side === 'GE' && u.loc === 'pending'));
  assert.deepStrictEqual([...z].sort(), ['O23', 'O24', 'P24']);
});
ok('zonas de entrada de refuerzos y despliegue (bandas verdes de los mapas 3,4,5,11,12; filas/columnas; bordes)', () => {
  const X = require('../engine/extra'); const m = (n) => Object.fromEntries(Object.entries(X.entryAreas(n)).map(([k, v]) => [k, [...v]]));
  assert.deepStrictEqual(m(3).A, ['R1', 'R2', 'R3', 'R4', 'R5']); assert.deepStrictEqual(m(3).B, ['N1', 'O1', 'P1', 'Q1']);
  assert.deepStrictEqual(m(4).A, ['P1', 'Q1', 'R1', 'R2', 'R3', 'R4']); assert.deepStrictEqual(m(4).B, ['R7', 'R8', 'R9', 'R10']);
  // mapa 5 (imagen FF-29_Map-05, S2): Entry A = A1-A6 (borde superior) + B1..G1; Entry B = H1..Q1 (scenarios.txt sc5: "green map edge hexes labeled US Entry A / B")
  assert.strictEqual(m(5).A.length, 12); assert.strictEqual(m(5).B.length, 10); assert.deepStrictEqual(m(5).A.concat(m(5).B).sort(), ['A1', 'A2', 'A3', 'A4', 'A5', 'A6'].concat('BCDEFGHIJKLMNOPQ'.split('').map((l) => l + '1')).sort());
  assert.deepStrictEqual(Object.keys(m(11)).sort(), ['115th Infantry', '175th Infantry', 'A/747', 'C/747', 'Lt. Shaw']);
  assert.deepStrictEqual(Object.keys(m(12)).sort(), ['A', 'B']);
  // los grupos de refuerzo usan la banda del PDF
  const z = (i, fi) => { const S = R.createState(i, { seed: 1 }); return [...R.forceZone(S, fi).all].sort(); };
  const sc3 = C.loadScenario(3); assert.deepStrictEqual(z(3, sc3.forces.findIndex((f) => f.arrivalTurn === 10)), ['N1', 'O1', 'P1', 'Q1']);
  assert.deepStrictEqual(z(3, sc3.forces.findIndex((f) => f.arrivalTurn === 11 && f.side === 'US')), ['N1', 'O1', 'P1', 'Q1', 'R1', 'R2', 'R3', 'R4', 'R5'].sort(), 's3 Co. C: cualquier hex verde');
  const sc11 = C.loadScenario(11); assert.deepStrictEqual(z(11, sc11.forces.findIndex((f) => f.arrivalTurn === 12)), ['A3', 'A4', 'A5', 'A6']);
  assert.deepStrictEqual(z(11, sc11.forces.findIndex((f) => f.arrivalTurn === 7)), ['A12', 'A13', 'A14', 'A15', 'A16']);
  // s9 "except hex row 12" y s10 "lettered A through B / D through R"
  const S9 = R.createState(9, { seed: 1 }); const g9 = R.API.deployZone(S9, C.unitList(S9).find((u) => u.side === 'GE')); assert.ok(g9.length > 100 && ![...g9].some((h) => /^[A-R]12$/.test(h)));
  const S10 = R.createState(10, { seed: 1 }); const us = R.API.deployZone(S10, C.unitList(S10).find((u) => u.side === 'US' && u.loc === 'pending')); assert.ok(us.length > 0 && [...us].every((h) => /^[AB]/.test(h)));
  const ge = R.API.deployZone(S10, C.unitList(S10).find((u) => u.side === 'GE' && u.loc === 'pending')); assert.ok(ge.length > 0 && [...ge].every((h) => /^[D-R]/.test(h)));
});
ok('reglas especiales de cada escenario: letras A-F presentes y con los datos de máquina que usa el motor', () => {
  const L = (i) => C.loadScenario(i).specialRules.map((r) => r.letter).join('');
  assert.deepStrictEqual(Array.from({ length: 14 }, (_, i) => L(i)), ['', 'AB', 'AB', 'AB', 'ABC', 'ABC', 'A', 'ABCD', 'ABCDEFG', 'AB', 'A', 'ABC', 'ABC', 'ABCDEF']);
  const S5 = R.createState(5, { seed: 1 }); assert.deepStrictEqual(S5.special.noBarrageTurn, { side: 'US', turn: 9 }); assert.ok(S5.special.moveToContact);
  const S7 = R.createState(7, { seed: 1 }); assert.strictEqual(S7.special.s7A, true); assert.ok(S7.special.s7D);
  assert.strictEqual(R.createState(3, { seed: 1 }).special.preRegistered, 'GE'); assert.ok(R.createState(8, { seed: 1 }).special.s8); assert.ok(R.createState(9, { seed: 1 }).special.s9B); assert.ok(R.createState(12, { seed: 1 }).special.s12C);
  assert.ok(R.createState(13, { seed: 1 }).special.reinforcementRoll);
  const S2 = R.createState(2, { seed: 1 }); assert.deepStrictEqual(S2.special.forceAsset, { GE: 3 }); assert.strictEqual(S2.hands.GE.length, 3);
  assert.ok(S2.hands.GE.every((c) => c >= 38 && c <= 45), 's2 B: las 3 cartas de la mano GE salen de 38-45');
});
console.log('scen_verify.test.js OK (' + n + ')');
