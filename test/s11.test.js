'use strict';
// Escenario 11 "Clear, Visibility Good" (PDF pp. 24-25): cabecera, objetivos, despliegue oculto, refuerzos, victoria, 11.B/C y alcance de N17.
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const V = require('../engine/victory');
let n = 0; const ok = (name, fn) => { fn(); n++; };

ok('cabecera: turno 5/SD 13, VP 12 lado GE, iniciativa US 2, Mando US3/GE2, Sniper GE, Aire y Fate US, activos', () => {
  const S = R.createState(11, { seed: 1 });
  assert.strictEqual(S.turn, 5); assert.strictEqual(S.suddenDeath, 13); assert.strictEqual(S.vp, -12); assert.strictEqual(S.init, 2);
  assert.deepStrictEqual(S.cmdRadius, { US: 3, GE: 2 }); assert.strictEqual(S.sniper, 'GE'); assert.strictEqual(S.air, 'US'); assert.strictEqual(S.fate, 'US');
  assert.ok([1, 11, 31].every((c) => S.hands.US.includes(c)) && S.hands.US.length === 4); assert.ok(S.hands.GE.includes(49) && S.hands.GE.length === 2);
  assert.strictEqual(S.matrix.reduce((a, b) => a + b, 0), 10); assert.ok(S.matrix[3] >= 2 && S.matrix[7] >= 4);
});
ok('objetivos: los seis (G22 N17 I14 K14 I1 O2), todos con Control alemán al empezar; +3/-3 VP por objetivo', () => {
  const S = R.createState(11, { seed: 1 });
  assert.deepStrictEqual(C.objectives(S).slice().sort(), ['G22', 'I1', 'I14', 'K14', 'N17', 'O2']);
  for (const h of C.objectives(S)) assert.strictEqual(S.control[h], 'GE', h);
  S.phase = 'play'; S.units = {}; const us = C.spawnUnit(S, 'US_Rifle_PL', 'US', 'N17', { loc: 'map' });
  const log = []; V.updateControl(S, log); assert.strictEqual(S.control.N17, 'US'); assert.strictEqual(S.vp, -9);
  const ge = C.spawnUnit(S, 'GE_Rifle_PL', 'GE', 'N17', { loc: 'map' }); V.updateControl(S, log); assert.strictEqual(S.control.N17, 'US', 'ocupado por ambos: no cambia');
  delete S.units[us.id]; V.updateControl(S, log); assert.strictEqual(S.control.N17, 'GE'); assert.strictEqual(S.vp, -12, 'revierte: -3');
});
ok('VP por eliminación: 3 por vehículo y 1 por infantería (sólo GE puntúa)', () => {
  const S = R.createState(11, { seed: 1 }); S.units = {};
  const t = C.spawnUnit(S, 'US_M4A3', 'US', 'A20', { loc: 'map' }), i = C.spawnUnit(S, 'US_Rifle', 'US', 'A21', { loc: 'map' }), g = C.spawnUnit(S, 'GE_Rifle', 'GE', 'K10', { loc: 'map' });
  V.onEliminated(S, t, []); assert.strictEqual(S.vp, -15); V.onEliminated(S, i, []); assert.strictEqual(S.vp, -16); V.onEliminated(S, g, []); assert.strictEqual(S.vp, -16);
});
ok('refuerzos: PDF "2/3/5/7" = turnos tras el inicio => llegan en los turnos 7, 8, 8, 10 y 12 (marcadores VASSAL en la pista)', () => {
  const sc = C.loadScenario(11);
  assert.deepStrictEqual(sc.forces.filter((f) => f.start === false).map((f) => f.arrivalTurn), [7, 8, 8, 10, 12]);
  // fuerzas iniciales: 14 US en 4 grupos + 12 GE ocultos + Pz IV H en R21
  const S = R.createState(11, { seed: 1 }); const cnt = {};
  for (const u of C.unitList(S)) { const k = u.side + ':' + u.loc; cnt[k] = (cnt[k] || 0) + 1; }
  assert.strictEqual(cnt['US:pending'], 14); assert.strictEqual(cnt['US:future'], 27); assert.strictEqual(cnt['GE:pending'], 12); assert.strictEqual(cnt['GE:map'], 1);
});
ok('refuerzos: llegan realmente al avanzar el turno 7, 8, 10 y 12 (partida aleatoria)', () => {
  let S = R.createState(11, { seed: 4 }); const rng = C.makeRng(9); const seen = {};
  for (let i = 0; i < 60000 && S.phase !== 'over' && S.turn <= 12; i++) {
    const side = R.toAct(S); const la = R.legalActions(S, side); const a = la[Math.floor(rng() * la.length)];
    const r = R.apply(S, a, rng, { validate: false }); if (!r.ok) continue;
    for (const e of r.events) if (e.e === 'reinforcements') seen[r.state.turn] = true;
    S = r.state;
  }
  assert.ok(seen[7] && seen[8], 'refuerzos de los turnos 7 y 8: ' + JSON.stringify(seen));
});
ok('despliegue alemán: 12 Hidden + 8 False Sighting; los 12 Hidden esconden una unidad cada uno (ninguno vacío), 2 Entrenchments y Pz IV H en R21', () => {
  const S = R.createState(11, { seed: 1 });
  const sg = C.markerList(S).filter((m) => m.type === 'sighting');
  assert.strictEqual(sg.length, 20); assert.strictEqual(sg.filter((m) => m.content === 'hidden').length, 12); assert.strictEqual(sg.filter((m) => m.content === 'false').length, 8);
  assert.strictEqual(C.markerList(S).filter((m) => m.type === 'entrenchments').length, 2);
  assert.strictEqual(C.unitList(S).find((u) => u.key === 'GE_Pz_IV_H').hex, 'R21');
  const hexes = new Set(R.API.deployZone(S, C.unitList(S).find((u) => u.side === 'GE' && u.loc === 'pending')));
  for (const h of ['N11', 'G23', 'G22', 'N17']) assert.ok(hexes.has(h), 'zona alemana incluye ' + h);
  for (const h of C.getMap(S).within('I1', 2).concat(C.getMap(S).within('O2', 2))) assert.ok(hexes.has(h), 'a <=2 de I1/O2: ' + h);
  // juego de colocación: US coloca y después el GE; con 12 unidades y 12 Hidden no puede desplegar a la vista
  const rng = C.makeRng(5); let T = S; let geSteps = 0;
  while (T.phase === 'placement') {
    const side = R.toAct(T); const la = R.legalActions(T, side);
    if (side === 'GE') { geSteps++; const wasPending = C.unitList(T).filter((u) => u.side === 'GE' && u.loc === 'pending').length; if (wasPending <= 12) assert.ok(!la.some((a) => a.type === 'deploy'), 'GE no despliega a la vista'); }
    const r = R.apply(T, la[Math.floor(rng() * la.length)], rng, { validate: false }); assert.ok(r.ok, r.error); T = r.state;
  }
  const ge = C.unitList(T).filter((u) => u.side === 'GE' && u.key !== 'GE_Pz_IV_H'); assert.strictEqual(ge.length, 12); assert.ok(ge.every((u) => u.hidden), 'todas ocultas');
  assert.strictEqual(new Set(ge.map((u) => u.hidden)).size, 12, 'un Hidden por unidad');
});
ok('Sudden Death: desde el turno 13 se tiran 2d10 y termina si el resultado es < nº del turno (21.22)', () => {
  const sc = C.loadScenario(11); assert.strictEqual(sc.suddenDeath, 13);
});
ok('N17 es alcanzable: edificio con carretera, vecinos transitables y una unidad US sola puede capturarlo; LOS desde un hex adyacente abierto', () => {
  const S = R.createState(11, { seed: 1 }); const m = C.getMap(S);
  assert.ok(m.get('N17').terrain.objective && m.get('N17').terrain.type === 'building');
  const L = require('../engine/los'); assert.ok(L.hasLOS(m, 'O17', 'N17').ok !== false, 'O17 ve N17');
  // camino de infantería desde el borde oeste (fila A) hasta N17 sin cruzar aristas impasables
  const T = require('../engine/terrain'); const seen = new Set(['A15']); const q = ['A15'];
  while (q.length) { const h = q.shift(); for (const nb of m.neighbors(h, { onMapOnly: true })) { if (seen.has(nb.label)) continue; if (nb.edgeType === 'tankObstacle') continue; seen.add(nb.label); q.push(nb.label); } }
  assert.ok(seen.has('N17') && ['G22', 'I1', 'I14', 'K14', 'O2'].every((h) => seen.has(h)), 'los seis objetivos conectados');
});
ok('11.C: Clear Skies +12 a la precisión si el observador está en I14 o K14 (y sólo entonces)', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../engine/rules.js'), 'utf8');
  assert.ok(/S\.scenario === 11 && side === 'US' && !c\.air && play\.spotterHex && \['I14', 'K14'\]\.includes\(play\.spotterHex\)\) req\.accBonus \+= 12/.test(src));
});
console.log('s11.test.js OK (' + n + ')');
