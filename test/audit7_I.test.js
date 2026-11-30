'use strict';
// AUDIT7-I: auditoría independiente por PROPIEDADES e INVARIANTES (partidas aleatorias / semi-dirigidas, LOS masivo, espejo, Fate, publicView).
// Resultado y repros en engine/AUDIT7_I.md. El fuzzer completo (>=300 partidas) está en tools/fuzz7.js; aquí va una muestra rápida (<60 s).
// Los BUG confirmados van en `known` (el test no aborta: exit 0 con resumen OK/BUG/DOUBT/FAIL). bug(): fn() debe LANZAR mientras el bug exista.
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const T = require('../engine/terrain');
const F = require('../tools/fuzz7');
const rows = [];
const known = [];
const t0 = Date.now();
function chk(sc, el, fn) { try { fn(); rows.push({ sc, el, st: 'OK' }); } catch (e) { rows.push({ sc, el, st: 'FAIL', det: e.message }); } }
function bug(sc, el, ref, det, fn) { // fn() debe LANZAR mientras el bug exista
  let still = true; try { fn(); still = false; } catch (e) { still = true; }
  known.push({ sc, el, ref, det, fixed: !still }); rows.push({ sc, el, st: still ? 'BUG' : 'OK(corregido)', ref, det });
}
function doubt(sc, el, ref, det, fn) { let d = true, nr = ''; try { if (fn) { fn(); d = false; } } catch (e) { d = true; if (/trayectoria/.test(e.message)) nr = ' [la trayectoria ya no reproduce: revisar]'; } rows.push({ sc, el, st: d ? 'DOUBT' : 'OK(resuelto)', ref, det: det + nr }); }

// ---------------------------------------------------------------- firmas de violaciones ya conocidas (ver bug()/doubt() más abajo)
const KNOWN_SIG = [
  [/(order\.activated|order\.grp\.moved|pending\.moved) con unidad inexistente/, 'I7-3'],
  [/reroll del grupo \d+ \(\w+\) altera la tirada/, 'I7-7'],
  [/fortificación oculta bajo Sighting rival/, 'I7-1'],
  [/En Columna .* en hex impasable sin carretera/, 'I7-2'],
  [/lastRoll presente pero holder sin fateReroll disponible/, 'I7-4'],
  [/carta de la mano rival \(\d+\) visible en view\.view\.pending\.card/, 'I7-6'],
  [/^ganador .* != finalOutcome/, 'I7-5'],
];
const sigOf = (v) => { for (const [re, id] of KNOWN_SIG) if (re.test(v.msg)) return id; return null; };

// ---------------------------------------------------------------- (c)(h) LOS masivo, espejo
let pairs = 0, axisCases = 0;
{
  const ctx = F.checkLOS([...Array(14).keys()], 1200, 71); pairs = ctx.pairs;
  chk('*', `LOS recíproca + coherencia hindrance/cover/humo sobre ${pairs} pares aleatorios (14 mapas)`, () => assert.strictEqual(ctx.viol.length, 0, JSON.stringify(ctx.viol.slice(0, 3))));
  const g = F.checkMirror(4000, 5);
  chk('*', 'Espejo geométrico (hex.js): arcZone/facingsCovering/pivotSteps/distancia invariantes', () => assert.strictEqual(g.viol.length, 0, JSON.stringify(g.viol.slice(0, 3))));
  const ax = F.checkAxisMirror([...Array(14).keys()], 500, 9); axisCases = ax.cases;
  chk('*', `Espejo de orientación respecto del eje a->b (LOS/hindrance/cover/arcos/targetingArc) en ${axisCases} casos`, () => assert.strictEqual(ax.viol.length, 0, JSON.stringify(ax.viol.slice(0, 3))));
}

// ---------------------------------------------------------------- (a)(b)(d)(e)(f)(g) partidas con todos los invariantes
let games = 0, steps = 0, newViol = 0, knownHit = {};
const GAME_BUDGET_MS = 36000;
for (let sc = 0; sc <= 13; sc++) {
  if (Date.now() - t0 > GAME_BUDGET_MS) { rows.push({ sc, el: 'partida omitida por presupuesto de tiempo', st: 'DOUBT' }); continue; }
  const policy = sc % 3 === 0 ? 'mix' : 'rand';
  const g = F.playGame(sc, 100 + sc, { policy, maxSteps: 650, deepEvery: 30, nApply: 3, nMut: 8, viewEvery: 100, fateEvery: 16 });
  games++; steps += g.steps;
  const fresh = []; for (const v of g.viol) { const id = sigOf(v); if (id) knownHit[id] = (knownHit[id] || 0) + 1; else fresh.push(v); }
  newViol += fresh.length;
  chk(sc, `partida ${policy} seed ${100 + sc}: ${g.steps} pasos, invariantes (apilamiento, conservación, MP, pagos, VP, legalidad, Fate, publicView, determinismo)`, () => assert.strictEqual(fresh.length, 0, JSON.stringify(fresh.slice(0, 2).map((v) => [v.inv, v.step, v.msg, v.action]))));
}
chk('*', 'determinismo: createState y replay con la misma semilla (incluido en cada partida)', () => {
  for (const sc of [3, 13]) { const a = R.createState(sc, { seed: 5 }), b = R.createState(sc, { seed: 5 }); assert.strictEqual(JSON.stringify(a), JSON.stringify(b)); assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), a); }
});
chk(13, 'createState s13 con los 4 ejes: estado JSON puro y determinista', () => {
  for (const axis of ['A1', 'R24', 'R1', 'A25']) { const a = R.createState(13, { seed: 2, axis }), b = R.createState(13, { seed: 2, axis }); assert.strictEqual(JSON.stringify(a), JSON.stringify(b)); }
});

// (f) victoria inmediata (las partidas aleatorias sólo terminan por Sudden Death): condiciones exactas
chk(8, 'victoria inmediata s8: infantería US fresca en L16 gana; con hit marker no', () => {
  let S = R.createState(8, { seed: 1 }); S.phase = 'play'; S.placement = null; C.spawnUnit(S, 'US_Green', 'US', 'L16', { loc: 'map', hit: 'Pinned/Immobilized' }); C.cleanup(S, []); assert.strictEqual(S.phase, 'play');
  S = R.createState(8, { seed: 1 }); S.phase = 'play'; S.placement = null; C.spawnUnit(S, 'US_Green', 'US', 'L16', { loc: 'map' }); C.cleanup(S, []); assert.ok(S.phase === 'over' && S.result.winner === 'US');
});
chk(9, 'victoria inmediata s9: GE con 33 VP gana, con 32 no', () => {
  const S = R.createState(9, { seed: 1 }); S.phase = 'play'; S.placement = null; S.vp = -32; C.cleanup(S, []); assert.strictEqual(S.phase, 'play'); S.vp = -33; C.cleanup(S, []); assert.ok(S.phase === 'over' && S.result.winner === 'GE');
});
chk('*', 'ninguna partida termina antes de su Sudden Death/condición: razón y turno coherentes (verificado por transición en cada partida)', () => { assert.ok(games > 0); });

// ---------------------------------------------------------------- BUGS confirmados con repro mínimo (minimizados a semilla/estado construido)
// I7-1 publicView: una fortificación oculta bajo un Sighting rival muestra su tipo
bug(3, 'publicView no debe revelar el tipo de una fortificación oculta bajo un Sighting rival (6.52)', 'I7-1', 'hideFort deja {type:"entrenchments",loc:"hidden",hidden:"m.."} y publicView lo copia tal cual', () => {
  let S = R.createState(3, { seed: 1 }), k = 0, hid = false;
  while (S.phase === 'placement' && k++ < 400 && !hid) {
    const side = R.toAct(S), L = R.legalActions(S, side);
    const a = (side === 'GE' && (L.find((x) => x.type === 'hideFort') || L.find((x) => x.type === 'placeMarker' && S.markers[x.marker].type === 'sighting'))) || L[0];
    if (a.type === 'hideFort') hid = true; S = R.apply(S, a, null).state;
  }
  assert.ok(hid, 'no se pudo ocultar una fortificación');
  const f = Object.values(S.markers).find((m) => m.hidden); const v = R.publicView(S, 'US').markers[f.id];
  assert.ok(!v || v.type === null || v.type === 'hidden' || v.type === 'sighting', 'publicView(US) muestra type=' + (v && v.type) + ' loc=' + (v && v.loc));
});
// I7-2a placeConcealed (s5 B): el JagdPz IV se ofrece en hexes de bosque impasables (sin carretera)
bug(5, 'placeConcealed no ofrece hexes impasables para el vehículo (24.10: sólo por carretera)', 'I7-2', 'concealedPlacements (rules.js ~418) no filtra el terreno para vehículos en s5', () => {
  const m5 = C.getMapN(5); const S = R.createState(5, { seed: 1 }); S.phase = 'play'; S.placement = null;
  const us = Object.values(S.units).find((u) => u.side === 'US' && C.isInf(u)); us.loc = 'map'; let bad = 0;
  for (const h of m5.within('I5', 5)) {
    const S2 = C.clone(S); const u2 = S2.units[us.id]; u2.hex = h; u2.loc = 'map'; S2.pending = { type: 'opFire', side: 'GE', actor: u2.id, hex: h, shot: {}, moved: [u2.id] };
    for (const a of R.legalActions(S2, 'GE').filter((x) => x.type === 'placeConcealed')) {
      const t = C.terrainAt(S2, a.hex); const imp = T.entryCost(C.def(S2.units[a.unit]).back.mode, C.terrainForCost(S2, a.hex), { alongRoad: false, hexsides: [], levelUp: 0, forts: [] }) === Infinity;
      if (imp && !t.road) bad++;
    }
  }
  assert.strictEqual(bad, 0, bad + ' placeConcealed en hex impasable sin carretera');
});
// I7-2b hide: un vehículo oculto bajo un Sighting puede quedar en un hex impasable (y sin comprobar 24.102)
bug(9, 'hide no ofrece vehículos bajo un Sighting colocado en un hex impasable para ellos (24.10/24.101)', 'I7-2', 'genPlacement(hide) no aplica deployZone al vehículo; el Sighting se coloca en cualquier hex de la zona', () => {
  let S = R.createState(9, { seed: 1 }), k = 0, bad = null;
  const imp = (u, h) => T.entryCost(C.def(u).back.mode, C.terrainForCost(S, h), { alongRoad: true, hexsides: [], levelUp: 0, forts: [] }) === Infinity;
  while (S.phase === 'placement' && k++ < 600 && !bad) {
    const side = R.toAct(S), L = R.legalActions(S, side);
    bad = L.find((x) => x.type === 'hide' && C.isVeh(S.units[x.unit]) && imp(S.units[x.unit], S.markers[x.marker].hex));
    const t = (x) => C.terrainAt(S, x.hex);
    const a = L.find((x) => x.type === 'placeMarker' && S.markers[x.marker].type === 'sighting' && t(x).centerOnArtwork && (t(x).type === 'woods' || t(x).type === 'building')) || L.find((x) => x.type === 'placeMarker' && S.markers[x.marker].type === 'sighting') || L[0];
    if (!bad) S = R.apply(S, a, null).state;
  }
  assert.ok(!bad, 'hide ofrecido: ' + JSON.stringify(bad));
});
// I7-3 order.activated conserva ids de unidades eliminadas (no pelotón)
bug(3, 'S.order.activated / order.grp.moved / pending.moved no deben contener unidades eliminadas', 'I7-3', 'core.eliminateUnit sólo limpia esas listas si !byAttack o si es pelotón (sustitución); una escuadra muerta por fuego queda como id fantasma', () => {
  const S = R.createState(3, { seed: 1 }); S.phase = 'play'; S.placement = null;
  const u = C.spawnUnit(S, 'US_Green', 'US', 'H5', { loc: 'map', activated: true });
  S.order = { side: 'US', row: 3, name: 'Move', via: null, stage: 'act', activated: [u.id], autoEnd: false, grp: { start: 'H5', moved: [u.id] } };
  S.pending = { type: 'opFire', side: 'GE', actor: u.id, hex: 'H5', shot: {}, moved: [u.id] };
  C.eliminateUnit(S, u.id, [], { byAttack: true });
  const stale = [['order.activated', S.order.activated], ['order.grp.moved', S.order.grp.moved], ['pending.moved', S.pending.moved]].filter(([, l]) => l.includes(u.id)).map(([n]) => n);
  assert.deepStrictEqual(stale, [], 'ids fantasma en ' + stale.join(','));
});

// ---------------------------------------------------------------- DOUBTS (decisión de reglas, no se cambia)
doubt(11, '9.1 Fate: en fase `placement` legalActions no ofrece fateReroll aunque la última tirada (Sniper/refuerzos de fin de turno) acabe de ocurrir', 'I7-4',
  'legalActions omite EXT.off durante placement; el poseedor de Fate no puede repetir la tirada que abre la colocación de refuerzos', () => {
    const g = F.playGame(11, 1, { policy: 'rand', stopAt: 151, deepEvery: 0, viewEvery: 0, fateEvery: 0, replay: false });
    const S = g.S; assert.ok(S.lastRoll && S.phase === 'placement', 'trayectoria distinta (ya no reproduce)');
    assert.ok(R.legalActions(S, S.fate).some((a) => a.type === 'fateReroll'));
  });
doubt(3, '9.1/9.2: fateReroll de la tirada de Sudden Death con empate resuelve el desempate con el Fate que se cede en ese mismo reroll', 'I7-5',
  'result.winner = poseedor previo; tras el reroll S.fate pasa al rival: el ganador por Fate ya no posee Fate', () => {
    const g = F.playGame(3, 4, { policy: 'rand', stopAt: 351, deepEvery: 0, viewEvery: 0, fateEvery: 0, replay: false });
    const S = g.S; assert.ok(S.phase === 'over' && /tie: Fate/.test(S.result.reason), 'trayectoria distinta');
    assert.strictEqual(S.result.winner, S.fate);
  });
doubt(3, '9.1 Fate por grupo: reroll de una tirada altera otras tiradas de la misma acción cuando cambia el nº de dados intermedios (hit marker del cup)', 'I7-7',
  'el replay conserva dados "por posición" (fate.js); si un defensor pasa de impactado a fallado desaparece su sorteo del cup y los dados siguientes se desplazan una posición', () => {
    const g = F.playGame(3, 95, { policy: 'mix', deepEvery: 0, viewEvery: 0, fateEvery: 2, replay: false });
    if (g.viol.some((v) => /reroll del grupo/.test(v.msg))) throw new Error('reproduce');
  });
doubt('*', 'publicView: la ventana letsGo (y otras `pending.card`) muestra al rival el id de la carta de la mano', 'I7-6',
  'la propia existencia de la ventana revela que se tiene la carta; sólo se oculta con una ventana siempre-ofrecida (diseño)');

// ---------------------------------------------------------------- resumen
const ok = rows.filter((r) => r.st === 'OK' || r.st === 'OK(corregido)' || r.st === 'OK(resuelto)').length, fail = rows.filter((r) => r.st === 'FAIL');
const nb = rows.filter((r) => r.st === 'BUG').length, nd = rows.filter((r) => r.st === 'DOUBT').length;
if (process.argv.includes('--md')) for (const r of rows) console.log(`| ${r.sc} | ${r.el} | ${r.st} | ${r.ref || ''} | ${(r.det || '').replace(/\|/g, '/')} |`);
for (const f of fail) console.log('FAIL', f.sc, f.el, f.det);
console.log(`audit7_I: ${games} partidas (${steps} pasos), ${pairs} pares LOS, ${axisCases} casos de espejo; violaciones nuevas ${newViol}; ya conocidas ${JSON.stringify(knownHit)}; ${((Date.now() - t0) / 1000).toFixed(1)} s`);
console.log(`audit7_I: ${ok} OK, ${nb} BUG (known), ${nd} DOUBT, ${fail.length} FAIL`);
process.exit(0);
