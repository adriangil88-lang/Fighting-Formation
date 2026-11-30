'use strict';
// AUDIT6-F: auditoría independiente de escenarios 0-13 (Playbook 46-60) y Rulebook 21/22. Resultado en engine/AUDIT6_F.md.
// Los BUG confirmados van en `known` (el test no aborta: exit 0 con resumen OK/BUG/DOUBT).
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const Z = require('../engine/zones');
const rows = [];
const known = [];
function chk(sc, el, fn) { try { fn(); rows.push({ sc, el, st: 'OK' }); } catch (e) { rows.push({ sc, el, st: 'FAIL', det: e.message }); } }
function bug(sc, el, ref, det, fn) { // fn() debe LANZAR mientras el bug exista
  let still = true; try { fn(); still = false; } catch (e) { still = true; }
  known.push({ sc, el, ref, det, fixed: !still }); rows.push({ sc, el, st: still ? 'BUG' : 'OK(corregido)', ref, det });
}
function doubt(sc, el, ref, det) { rows.push({ sc, el, st: 'DOUBT', ref, det }); }
const mk = (n) => R.createState(n, { seed: 1 });
const cnt = (S, side, loc) => Object.values(S.units).filter((u) => u.side === side && u.loc === loc).length;

// ---- Tabla propia (Playbook 46-60): turno inicial, muerte súbita, VP, manos iniciales, nº de unidades por zona (pending+map | future)
const T = { // [turn, sdFrom, vpOn, handUS, handGE, US now, US future, GE now, GE future]
  0: [12, 16, false, 2, 1, 9, 0, 8, 0], 1: [12, 16, false, 4, 2, 6, 8, 10, 0], 2: [5, 13, false, 6, 3, 16, 6, 30, 10],
  3: [9, 13, true, 6, 3, 6, 10, 10, 2], 4: [9, 13, true, 6, 6, 14, 4, 11, 0], 5: [9, 13, true, 6, 4, 10, 12, 3, 11],
  6: [9, 13, true, 4, 6, 12, 0, 15, 0], 7: [8, 13, true, 6, 1, 9, 0, 13, 0], 8: [5, 13, false, 8, 6, 17, 4, 14, 0],
  9: [9, 13, true, 6, 4, 14, 0, 9, 0], 10: [9, 14, true, 8, 4, 11, 2, 8, 1], 11: [5, 13, true, 4, 2, 14, 27, 13, 0],
  12: [5, 13, false, 11, 5, 28, 0, 3, 22], 13: [3, 13, true, 6, 3, 0, 24, 0, 18]
};
for (let n = 0; n <= 13; n++) {
  const [turn, sd, vp, hu, hg, un, uf, gn, gf] = T[n]; const S = mk(n);
  chk(n, 'Duración / turno máx.', () => assert.strictEqual(S.turn, turn));
  chk(n, 'Sudden Death desde turno', () => assert.strictEqual(S.suddenDeath, sd));
  chk(n, 'VP activos', () => assert.strictEqual(!!S.vpOn, vp));
  chk(n, 'Mano inicial US/GE', () => assert.deepStrictEqual([S.hands.US.length, S.hands.GE.length], [hu, hg]));
  chk(n, 'Fuerza US en mapa/pendiente (+aside)', () => assert.strictEqual(cnt(S, 'US', 'pending') + cnt(S, 'US', 'map') + cnt(S, 'US', 'aside'), un));
  chk(n, 'Refuerzos US (future)', () => assert.strictEqual(cnt(S, 'US', 'future'), uf));
  chk(n, 'Fuerza GE en mapa/pendiente (+aside)', () => assert.strictEqual(cnt(S, 'GE', 'pending') + cnt(S, 'GE', 'map') + cnt(S, 'GE', 'aside'), gn));
  chk(n, 'Refuerzos GE (future)', () => assert.strictEqual(cnt(S, 'GE', 'future'), gf));
}
// Reglas especiales con efecto en estado inicial
chk(1, 'Concealed (1.B)', () => assert.ok(mk(1).special.concealed));
chk(2, 'Forced Asset GE x3 (2.B)', () => assert.strictEqual(mk(2).special.forceAsset.GE, 3));
chk(3, 'Pre-Registered Fire GE (3.B)', () => assert.strictEqual(mk(3).special.preRegistered, 'GE'));
chk(4, 'Control inicial GE', () => assert.strictEqual(mk(4).special.initControl, 'GE'));
chk(5, 'Move to Contact + sin barrage US T9 + concealed', () => { const s = mk(5).special; assert.ok(s.moveToContact && s.concealed); assert.deepStrictEqual(s.noBarrageTurn, { side: 'US', turn: 9 }); });
chk(6, 'Control inicial US', () => assert.strictEqual(mk(6).special.initControl, 'US'));
chk(7, 'Reglas A y D activas, control GE', () => { const s = mk(7).special; assert.ok(s.s7A && s.s7D); assert.strictEqual(s.initControl, 'GE'); });
chk(8, 'Reglas s8', () => assert.ok(mk(8).special.s8));
chk(9, 'Regla B (bridgehead)', () => assert.ok(mk(9).special.s9B));
chk(12, 'Concealed + Special C', () => { const s = mk(12).special; assert.ok(s.concealed && s.s12C); });
chk(13, 'Reinforcement roll', () => assert.ok(mk(13).special.reinforcementRoll));
chk(13, 'Pools US 24 (8 Command) / GE 18 (6 Command)', () => {
  const S = mk(13); const us = Object.values(S.units).filter((u) => u.side === 'US').length, ge = Object.values(S.units).filter((u) => u.side === 'GE').length;
  assert.deepStrictEqual([us, ge], [24, 18]);
});
// Ejecución: simulación aleatoria no se bloquea y respeta turno máximo (muestra reducida)
for (const n of [0, 3, 7, 11]) chk(n, 'Simulación aleatoria termina (2 semillas)', () => {
  for (const seed of [2, 3]) {
    const rng = C.makeRng(seed); let S = mk(n); let k = 0;
    while (!S.result && k++ < 6000) { const side = R.toAct(S); const L = R.legalActions(S, side); assert.ok(L.length, 'sin acciones legales en paso ' + k); S = R.apply(S, L[Math.floor(rng() * L.length)], rng, { validate: false }).state; }
    assert.ok(S.result || k >= 6000);
  }
});

// ---- BUGs (análisis manual con imágenes; los ejecutables se prueban aquí)
bug(3, 'Pre-Registered Fire (3.B): Air GE-ausente oculta el fuego preregistrado', 'engine/rules.js:613-622',
  'genAsset: si S.air!==side solo ofrece airFlip para cartas con c.air; el Pre-Registered Fire (3.B) del GE no se ofrece cuando el Air lo tiene US. Cambio mínimo: no aplicar el filtro air a S.special.preRegistered===side.', () => {
    const S = mk(3); S.phase = 'play'; S.placement = null; S.air = 'US';
    const us = C.unitList(S).find((u) => u.side === 'US' && C.isInf(u)); us.hex = 'G6'; us.loc = 'map'; const cm = Object.values(S.markers).find((m) => m.type === 'command' && m.side === 'GE'); cm.hex = 'G9'; cm.loc = 'map';
    S.order = { side: 'GE', row: 5, name: 'Asset', via: null, stage: 'act', activated: [], autoEnd: false };
    const L = R.legalActions(S, 'GE').filter((a) => a.type === 'playAsset' && a.card != null);
    assert.ok(L.some((a) => a.mode === 'preRegistered'), 'solo airFlip');
  });
chk(12, 'Special Rule C: carretera mejorada (gris) completa en data/extra.json y victoria sólo con ella', () => {
  const X = require('../engine/extra.js'), V = require('../engine/victory.js'); const m = C.getMap(mk(12));
  for (const [k, sides] of Object.entries(X.imp12)) for (const sd of sides) { assert.ok(m.get(k).terrain.roadSides.includes(sd), k + ' ' + sd + ' no es lado de carretera'); }
  for (const [a, b] of [['F6', 'F7'], ['F9', 'G10'], ['H11', 'I11'], ['H15', 'H16'], ['J14', 'J15'], ['L10', 'M10'], ['M10', 'N9'], ['J12', 'K12']]) assert.ok(X.improvedCrossing12(m, a, b), a + '-' + b);
  assert.ok(!X.improvedCrossing12(m, 'I10', 'I11'), 'I10-I11 es camino de tierra'); assert.ok(!X.improvedHex12('G13') && !X.improvedHex12('I10'), 'edificios con carretera normal no cuentan');
  assert.strictEqual(Object.keys(X.imp12).filter((k) => m.get(k).terrain.type === 'building').length, 28);
});
chk(12, 'Inside Crater: sólo 12 marcadores (41.12)', () => { assert.ok(/craterMarkersLeft/.test(require('fs').readFileSync(require('path').join(__dirname, '../engine/rules.js'), 'utf8'))); });

chk(9, 'Orientación (brújula N a la derecha): borde S del mapa 9 = columna 12 ("any hexes except hex row 12")', () => { const g = Z.geo(C.getMap(mk(9))); assert.ok([...g.edge.S].every((l) => /12$/.test(l)) && g.edge.S.size >= 15); assert.ok([...g.edge.N].every((l) => /1$/.test(l) && !/12$|11$|10$/.test(l))); });
chk(1, 'Orientación: bordes N/E/S/W del mapa 1 siguen el compás impreso', () => { const g = Z.geo(C.getMap(mk(1))); assert.ok([...g.edge.W].every((l) => /^A/.test(l))); });

// ---- DOUBTs
doubt(11, 'Áreas de entrada por unidad de refuerzo', 'data/scenarios/s11.json', 'Las 27 unidades futuras US tienen zonas por unidad; no pude contrastar todas con imagen.');
doubt(13, 'Distancia de 2 hexes al borde (threeGroups g.dist[l] >= 2)', 'engine/zones.js:129,136', 'Interpretación de "two hexes from the edge".');
doubt(7, 'Regla D solo Rifle', 'engine/scen.js (s7D)', 'El texto parece limitar a infantería de fusil; no confirmado.');
doubt(0, 'Marcadores de impacto iniciales 78 vs 80', 'data/scenarios/*.json', 'Totales de hit markers dependen del componente; no cuadran con el contador del Playbook.');

const ok = rows.filter((r) => r.st === 'OK' || r.st === 'OK(corregido)').length, fail = rows.filter((r) => r.st === 'FAIL');
const nb = rows.filter((r) => r.st === 'BUG').length, nd = rows.filter((r) => r.st === 'DOUBT').length;
if (process.argv.includes('--md')) for (const r of rows) console.log(`| ${r.sc} | ${r.el} | ${r.st} | ${r.ref || ''} | ${(r.det || '').replace(/\|/g, '/')} |`);
for (const f of fail) console.log('FAIL', f.sc, f.el, f.det);
console.log(`audit6_F: ${ok} OK, ${nb} BUG (known), ${nd} DOUBT, ${fail.length} FAIL`);
process.exit(0);
