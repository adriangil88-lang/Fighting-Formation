'use strict';
// Escenarios dirigidos del bloque S1 (scenarios.txt 1-1250: 60.x y escenarios 0-3): fuerzan lo que las partidas normales casi no producen y pasan cada transición por el MISMO check (checks/S1.js).
// Incluye pruebas "negativas" (transiciones sintéticas incorrectas) para demostrar que el check detecta cada incumplimiento.
// `node audit/oracle/directed/S1.js [--json out.json]`
const R = require('../../../engine/rules'), C = require('../../../engine/core'), AI = require('../../../ai/ai');
const chk = require('../checks/S1');
const okc = {}, viols = [], skips = {}; let fails = 0, cur = '', capture = null;
const ctx = { viol(id, m) { if (capture) capture.push(id); else viols.push(`[${cur}] ${id}: ${m}`); }, ok(id) { okc[id] = (okc[id] || 0) + 1; }, skip(id, why) { skips[id + ' ' + why] = 1; }, clone: (x) => JSON.parse(JSON.stringify(x)) };
const expect = (name, cond, extra) => { if (!cond) { fails++; console.log(`✗ ${cur}: ${name} ${extra || ''}`); } else okc['directed:' + name] = (okc['directed:' + name] || 0) + 1; };
const mkRng = (f) => { let i = 0; const r = () => f(i++); r.getState = () => 1; r.setState = () => {}; return r; };
const rngConst = (v) => mkRng(() => v);
const J = (x) => JSON.parse(JSON.stringify(x));
let nstep = 0;
function play(S, a, rng) { const side = a.type === 'fateReroll' ? a.side : R.toAct(S); const r = R.apply(S, a, rng || rngConst(0.5), { validate: true }); if (!r.ok) throw new Error('rechazada ' + JSON.stringify(a) + ': ' + r.error);
  chk.step(ctx, { prev: S, action: a, next: r.state, events: r.events, side, n: nstep++, sc: S.scenario, seed: 0, evOn: false }); return r; }
const legal = (S, side) => R.legalActions(S, side || R.toAct(S));
const find = (S, f, side) => legal(S, side).find(f);
const put = (S, key, side, hex, props) => C.spawnUnit(S, key, side, hex, Object.assign({ loc: 'map', force: 0 }, props || {}));
function fresh(sc) { let S = R.createState(sc, { seed: 1 }); chk.init(ctx, S, { sc, seed: 0, events: false }); const rng = C.makeRng(77), rngA = C.makeRng(99); let n = 0; while (S.phase !== 'play' && n++ < 800) { const side = R.toAct(S); const a = AI.choose(S, side, 'easy', rng, {}); S = R.apply(S, a, rngA, { validate: true }).state; } return S; }
// negativo: la transición sintética debe producir exactamente la violación `id`
function negative(name, id, fn) { cur = name; capture = []; try { fn(); } finally { const got = capture; capture = null; expect(`el check detecta: ${name}`, got.includes(id), `(violaciones: ${got})`); } }
const ini = (S, sc) => chk.init(ctx, S, { sc: sc != null ? sc : S.scenario, seed: 0, events: false });

// ---- D1: 60.x en los cuatro escenarios: el estado inicial cumple la tabla
for (const sc of [0, 1, 2, 3]) { cur = 'D1 init sc' + sc; for (const seed of [1, 2, 3]) ini(R.createState(sc, { seed }), sc); expect('init sin violaciones', viols.length === 0, viols.slice(-3).join(' | ')); }

// ---- D2: escenario 0: sin colocación, la primera orden es del alemán (60.7-a)
{ cur = 'D2 sc0 primera orden'; const S = R.createState(0, { seed: 1 }); expect('fase play y GE a mover', S.phase === 'play' && R.toAct(S) === 'GE'); const g = find(S, (x) => x.type === 'giveOrder'); play(S, g); expect('primera orden evaluada', !!okc['60.7-a']); }

// ---- D3: zonas de despliegue (conjunto ofrecido = zona del texto) y colocación completa por escenario
{ const g1 = (sc, side, key, S) => chk.zone(sc, key, S);
  const offerHexes = (S, side) => new Set(legal(S, side).filter((a) => a.type === 'deploy').map((a) => a.hex));
  const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
  { cur = 'D3a sc1 US zona M8-R8'; const S = R.createState(1, { seed: 1 }); const z = g1(1, 'US', 'roadM8R8'); const o = offerHexes(S, 'US'); expect('US ofrece exactamente M8..R8', sameSet(o, z.def), [...o]); }
  { cur = 'D3b sc2 US dentro de 5 hexes y sin bordes'; const S = R.createState(2, { seed: 1 }); const z = g1(2, 'US', 'within5'); const o = offerHexes(S, 'US'); expect('US ofrece exactamente la zona', sameSet(o, z.def), `${o.size} vs ${z.def.size}`); }
  { cur = 'D3c sc3 GE no borde'; const S = R.createState(3, { seed: 1 }); const z = g1(3, 'GE', 'notEdge'); const o = offerHexes(S, 'GE'); expect('GE ofrece exactamente la zona', sameSet(o, z.def), `${o.size} vs ${z.def.size}`); }
  // sc2 GE: tres bordes (se coloca al final del despliegue del US)
  { cur = 'D3d sc2 GE bordes O/S/E'; let S = R.createState(2, { seed: 2 }); ini(S); const rng = C.makeRng(5); let n = 0; while (S.placement && S.placement.side === 'US' && n++ < 400) S = play(S, AI.choose(S, 'US', 'easy', rng, {})).state;
    const z = g1(2, 'GE', 'three'); const o = offerHexes(S, 'GE'); expect('GE ofrece exactamente O∪S∪E', S.placement && S.placement.side === 'GE' && sameSet(o, z.def), `${o.size} vs ${z.def.size}`); }
  // sc1 GE: cover>0 o fuera de LOS de las unidades US ya colocadas; sc3 reinforce: se juegan de punta a punta abajo (D5)
  { cur = 'D3e sc1 GE zona cover/LOS'; let S = R.createState(1, { seed: 3 }); ini(S); const rng = C.makeRng(5); let n = 0; while (S.placement && S.placement.side === 'US' && n++ < 400) S = play(S, AI.choose(S, 'US', 'easy', rng, {})).state;
    const z = g1(1, 'GE', 'cover1', S); const o = offerHexes(S, 'GE'); const out = [...o].filter((h) => !z.def.has(h) && !z.maybe.has(h)); expect('GE no ofrece hexes con cover 0 y LOS de un US', S.placement.side === 'GE' && out.length === 0 && o.size > 0, out.slice(0, 4)); }
}

// ---- D4: 60.51 setupDeploy sólo en el despliegue inicial y hasta el nº de Command Available
{ cur = 'D4a sc2 refuerzos sin setupDeploy'; const S = fresh(2); S.units = Object.fromEntries(Object.entries(S.units).filter(([, u]) => u.side === 'US' && u.hex)); // sólo US colocadas
  const rs = Object.values(R.createState(2, { seed: 1 }).units).filter((u) => u.loc === 'future' && u.side === 'US'); void rs;
  const U = put(S, 'US_Rifle_PL', 'US', 'C5'); U.loc = 'pending'; U.hex = null; S.phase = 'placement'; S.placement = { order: ['US'], i: 0, side: 'US', why: 'reinforce' }; S.turn = 7;
  for (const m of Object.values(S.markers)) if (m.type === 'command' && m.side === 'US') { m.loc = 'available'; }
  expect('sin setupDeploy en la colocación de refuerzos', !legal(S, 'US').some((a) => a.type === 'setupDeploy') && legal(S, 'US').some((a) => a.type === 'deploy')); }
{ cur = 'D4b setup: tope = Command Available iniciales'; let S = R.createState(2, { seed: 1 }); ini(S); let used = 0; const rng = C.makeRng(9); let n = 0;
  while (S.placement && S.placement.side === 'US' && n++ < 500) { const la = legal(S, 'US'); const sd = la.filter((a) => a.type === 'setupDeploy'); let a = sd.length ? sd[0] : AI.choose(S, 'US', 'easy', rng, {}); if (a.type === 'setupDeploy') used++; S = play(S, a).state; }
  expect('seis setupDeploy como máximo (4 Command US + ... Available iniciales del grupo S)', used >= 1 && used <= 4, used); }

// ---- D5: llegadas de refuerzos por escenario (turno circulado) y sus zonas
for (const [sc, plan] of [[1, [[13, 'US', 'edgeE'], [14, 'US', 'edgeE']]], [2, [[7, 'US', 'edgeN'], [8, 'GE', 'edgeS']]], [3, [[10, 'US', 'entryB'], [11, 'US', 'entryAny'], [11, 'GE', 'roadW']]]]) {
  for (const [turn, side, key] of plan) { cur = `D5 sc${sc} llegada turno ${turn} ${side}`; const S = fresh(sc); const sc0 = require(`../../../data/scenarios/s${sc}.json`);
    const idx = sc0.forces.map((f, i) => ({ f, i })).filter((x) => x.f.start === false && x.f.arrivalTurn === turn && x.f.side === side).map((x) => x.i);
    for (const u of Object.values(S.units)) if (u.loc === 'future' && idx.includes(u.force)) u.loc = 'pending';
    for (const m of Object.values(S.markers)) if (m.type === 'command' && m.loc === 'future' && idx.includes(m.force)) m.loc = 'available';
    S.turn = turn; S.phase = 'placement'; S.placement = { order: [side], i: 0, side, why: 'reinforce' }; S.pending = null; S.order = null;
    const z = chk.zone(sc, key, S); const o = new Set(legal(S, side).filter((a) => a.type === 'deploy').map((a) => a.hex));
    expect(`oferta = zona ${key}`, o.size > 0 && o.size === z.def.size && [...o].every((h) => z.def.has(h)), `${o.size} vs ${z.def.size}`);
    const a = legal(S, side).find((x) => x.type === 'deploy'); if (a) play(S, a); } }

// ---- D6: escenario 2.B: las tres primeras órdenes del GE son Asset
{ cur = 'D6 sc2 Hammering the Hill'; let S = fresh(2); expect('GE tiene la Initiative y la mano de artillería', R.toAct(S) === 'GE' && S.hands.GE.every((id) => id >= 38 && id <= 45));
  let n = 0; for (let k = 0; k < 3; k++) { const offers = legal(S, 'GE').filter((a) => a.type === 'giveOrder'); expect(`orden ${k + 1}: sólo Asset ofrecida`, offers.length > 0 && offers.every((a) => a.order === 'Asset'), [...new Set(offers.map((a) => a.order))]);
    if (!offers.length) break; S = play(S, offers[0]).state; for (let i = 0; i < 12 && S.order && n++ < 80; i++) { const a = find(S, (x) => x.type === 'playAsset') || find(S, (x) => x.type === 'endOrder') || legal(S)[0]; S = play(S, a).state; if (R.toAct(S) !== 'GE' && !S.order) break; }
    // reacciones/ventanas: se cierran con pass
    for (let i = 0; i < 12 && S.pending; i++) S = play(S, find(S, (x) => x.type === 'passReaction') || legal(S)[0]).state; if (S.order || R.toAct(S) !== 'GE') break; } }

// ---- D7: escenario 1.B: Concealed AT gun (tres disparos libres de hindrance y de Spent; coste normal; sólo en edificio/bosque durante Move/Assault)
function opFireWindow(dice) {
  let S = fresh(1); const pak = Object.values(S.units).find((u) => /PaK43/.test(u.key)); for (const k of Object.keys(S.units)) if (k !== pak.id) delete S.units[k];
  const us = put(S, 'US_Rifle_PL', 'US', 'M8'); put(S, 'GE_Veteran_PL', 'GE', 'L10');
  S.pending = null; S.order = null; S.init = 6; S.fate = 'US'; S.matrix = new Array(11).fill(0); S.matrix[3] = 1; S.matrix[4] = 1; S.used = 0;
  for (const m of Object.values(S.markers)) { if (m.type !== 'command') delete S.markers[m.id]; else { m.loc = 'available'; m.hex = null; m.face = 'mission'; } }
  const rng = rngConst(dice); let r = play(S, find(S, (x) => x.type === 'giveOrder' && x.order === 'Move'), rng); r = play(r.state, find(r.state, (x) => x.type === 'activate' && x.unit === us.id), rng); r = play(r.state, find(r.state, (x) => x.type === 'begin'), rng);
  r = play(r.state, find(r.state, (x) => x.type === 'move' && x.to === 'L8'), rng); return { S: r.state, pak, us, rng }; }
function placedPak(dice) { const { S, pak, rng } = opFireWindow(dice); const mp = require('../../../engine/hex').loadMap(1); const hexes = legal(S, 'GE').filter((a) => a.type === 'placeConcealed').map((a) => a.hex).sort((a, b) => mp.distance(a, 'L8') - mp.distance(b, 'L8'));
  const r = play(S, { type: 'placeConcealed', unit: pak.id, hex: hexes[0] }, rng); const f = legal(r.state, 'GE').find((a) => a.type === 'opFire' && a.unit === pak.id); return { S, pak, rng, r, f }; }
{ cur = 'D7a sc1.B tres disparos del 88'; const { S, pak, rng } = opFireWindow(0.0); expect('ventana de Op Fire y placeConcealed ofrecidos', S.pending && S.pending.type === 'opFire' && legal(S, 'GE').some((a) => a.type === 'placeConcealed'));
  const offers = legal(S, 'GE').filter((a) => a.type === 'placeConcealed'); const mp = require('../../../engine/hex').loadMap(1); expect('sólo hexes de edificio/bosque', offers.every((a) => ['building', 'woods'].includes(mp.get(a.hex).terrain.type)));
  const hex = offers.map((a) => a.hex).sort((a, b) => mp.distance(a, 'L8') - mp.distance(b, 'L8'))[0];
  let r = play(S, { type: 'placeConcealed', unit: pak.id, hex }, rng); let shots = 0, bad = [];
  for (let i = 0; i < 4; i++) { const f = legal(r.state, 'GE').find((a) => a.type === 'opFire' && a.unit === pak.id); if (!f) break; r = play(r.state, f, rng); shots++; for (const e of r.events.filter((x) => x.e === 'fire')) { if (i < 3 && (e.miss || e.spent)) bad.push([i, e.miss, e.spent]); } }
  expect('al menos tres disparos posibles', shots >= 3, shots); expect('los tres primeros no fallan ni se vuelven Spent con dados 1,1', bad.length === 0, J(bad)); }
{ cur = 'D7b sc1.B coste del Op Fire normal'; const { S, pak, rng } = opFireWindow(0.5); const hex = legal(S, 'GE').filter((a) => a.type === 'placeConcealed')[0].hex; let r = play(S, { type: 'placeConcealed', unit: pak.id, hex }, rng); const f = legal(r.state, 'GE').find((a) => a.type === 'opFire' && a.unit === pak.id);
  if (f) { r = play(r.state, f, rng); const ini2 = r.events.filter((x) => x.e === 'initiative' && x.side === 'GE').reduce((a, x) => a + x.cost, 0); expect('coste 0/1/2 según Command (nunca gratis fuera de mando)', [0, 1, 2].includes(ini2), ini2); } }

// ---- D8: vehículos en edificio/bosque entran En Columna al colocarse (60.5-f)
{ cur = 'D8 sc1 vehículos en edificio/bosque'; const S = R.createState(2, { seed: 1 }); const mp = require('../../../engine/hex').loadMap(2); const TO = require('../lib/terrain_oracle');
  let S2 = S, n = 0; const rng = C.makeRng(3); while (S2.placement && S2.placement.side === 'US' && n++ < 500) S2 = R.apply(S2, AI.choose(S2, 'US', 'easy', rng, {}), C.makeRng(1), { validate: true }).state;
  const ma = Object.values(S2.units).find((u) => u.side === 'GE' && u.loc === 'pending' && /Marder/.test(u.key));
  const hexes = legal(S2, 'GE').filter((a) => a.type === 'deploy' && a.unit === ma.id).map((a) => a.hex).filter((h) => TO.needsColumn(mp.get(h).terrain));
  if (hexes.length) { const r = R.apply(S2, { type: 'deploy', unit: ma.id, hex: hexes[0], facing: null }, C.makeRng(1), { validate: true }); expect('vehículo en bosque/edificio En Columna', r.state.units[ma.id].column === true); } else ctx.skip('60.5-f', 'el borde O/S/E del mapa 2 no tiene hexes de edificio/bosque donde un vehículo pueda entrar'); }

// ---- D9: estadística de los cubos R (60.35-c-WEAK) con 8 semillas del escenario 1 (80 cubos)
{ cur = 'D9 sc1 cubos R uniformes'; for (let sd = 101; sd <= 108; sd++) { const S = R.createState(1, { seed: sd }); chk.init(ctx, S, { sc: 1, seed: sd, events: false }); } chk.finish(ctx); }

// ---- NEGATIVOS: el check detecta el incumplimiento
const tamper = (sc, f) => { const S = R.createState(sc, { seed: 1 }); f(S); return S; };
negative('N1 turno de inicio', '60.31-a', () => ini(tamper(1, (S) => { S.turn = 11; }), 1));
negative('N2 Sudden Death', '60.31-a', () => ini(tamper(2, (S) => { S.suddenDeath = 14; }), 2));
negative('N3 Sniper', '60.32-a', () => ini(tamper(0, (S) => { S.sniper = 'GE'; }), 0));
negative('N4 Initiative del escenario 0 al lado equivocado', '60.33-a', () => ini(tamper(0, (S) => { S.init = 1; }), 0));
negative('N5 VP en escenario NA', '60.34-a', () => ini(tamper(1, (S) => { S.vpOn = true; }), 1));
negative('N6 VP track del 3 desactivado', '60.34-a', () => ini(tamper(3, (S) => { S.vpOn = false; }), 3));
negative('N7 cubo fijo de más', '60.35-a', () => ini(tamper(0, (S) => { S.matrix[1] = 2; S.matrix[10] = 0; }), 0));
negative('N8 Command Radius', '60.36-a', () => ini(tamper(3, (S) => { S.cmdRadius.GE = 3; }), 3));
negative('N9 Air Support', '60.37-a', () => ini(tamper(2, (S) => { S.air = 'GE'; }), 2));
negative('N10 mano sin una carta listada', '60.38-a', () => ini(tamper(0, (S) => { S.hands.US = [4]; }), 0));
negative('N11 carta aleatoria de más', '60.38-c', () => ini(tamper(1, (S) => { const x = S.decks.US.shift(); S.hands.US.push(x); }), 1));
negative('N12 Fate', '60.39-a', () => ini(tamper(2, (S) => { S.fate = 'US'; }), 2));
negative('N13 mano GE del 2 fuera de 38-45', 'sc2-B-a', () => ini(tamper(2, (S) => { S.hands.GE[0] = 54; }), 2));
negative('N14 unidad que falta en las Forces', '60.1-b', () => ini(tamper(0, (S) => { delete S.units[Object.keys(S.units)[0]]; }), 0));
negative('N15 unidad en otro hex (escenario 0)', '60.1-b', () => ini(tamper(0, (S) => { const u = Object.values(S.units).find((x) => x.key === 'US_Rifle_PL'); u.hex = 'B5'; }), 0));
negative('N16 sin control inicial', 'sc1-obj', () => ini(tamper(1, (S) => { S.control = {}; }), 1));
negative('N17 Command de refuerzo ya disponible', '60.1-b', () => ini(tamper(1, (S) => { const m = Object.values(S.markers).find((x) => x.type === 'command' && x.loc === 'future'); m.loc = 'available'; }), 1));
negative('N18 Sighting con otro contenido', '60.1-b', () => ini(tamper(2, (S) => { const m = Object.values(S.markers).find((x) => x.type === 'sighting' && x.content === 'wire'); m.content = 'false'; }), 2));
negative('N19 vehículo sin facing en el 0', 'sc0-sr-j', () => ini(tamper(0, (S) => { const u = Object.values(S.units).find((x) => /M4A1/.test(x.key)); u.facing = null; }), 0));
negative('N20 cañón 88 en el mapa al inicio', 'sc1-dep-c', () => ini(tamper(1, (S) => { const u = Object.values(S.units).find((x) => /PaK43/.test(x.key)); u.loc = 'map'; u.hex = 'B8'; S.concealed.GE = []; }), 1));
negative('N21 orden de colocación invertida', '60.5-c', () => ini(tamper(3, (S) => { S.placement.order = ['US', 'GE']; S.placement.side = 'US'; }), 3));
negative('N22 special rule 2.B sin forzar', 'sc2-B-d', () => ini(tamper(2, (S) => { S.special.forceAsset = { GE: 2 }; }), 2));
negative('N23 mazo ordenado', '60.38-d-WEAK', () => ini(tamper(1, (S) => { S.decks.US.sort((a, b) => a - b); }), 1));
negative('N24 cup de hit markers vacío', '60.23-a-WEAK', () => ini(tamper(0, (S) => { for (const k of Object.keys(S.cup)) S.cup[k] = 0; }), 0));
// transiciones sintéticas de colocación y de refuerzos
negative('N25 despliegue fuera de zona (sc1 US en D2)', '60.5-a', () => { const S = R.createState(1, { seed: 1 }); const a = legal(S, 'US').find((x) => x.type === 'deploy'); const next = J(S); next.units[a.unit].hex = 'D2'; next.units[a.unit].loc = 'map';
  chk.step(ctx, { prev: S, action: { type: 'deploy', unit: a.unit, hex: 'D2', facing: null }, next, events: [], side: 'US', n: 0, sc: 1, seed: 0, evOn: false }); });
negative('N26 despliegue sc2 US en borde del mapa', '60.5-a', () => { const S = R.createState(2, { seed: 1 }); const a = legal(S, 'US').find((x) => x.type === 'deploy'); const next = J(S);
  chk.step(ctx, { prev: S, action: { type: 'deploy', unit: a.unit, hex: 'R1', facing: null }, next, events: [], side: 'US', n: 0, sc: 2, seed: 0, evOn: false }); });
negative('N27 refuerzo antes de turno', '60.53-a', () => { const S = fresh(1); const u = Object.values(S.units).find((x) => x.loc === 'future'); const next = J(S); next.units[u.id].loc = 'pending'; chk.step(ctx, { prev: S, action: { type: 'endOrder' }, next, events: [], side: 'US', n: 0, sc: 1, seed: 0, evOn: false }); });
negative('N28 VP en escenario NA', '60.34-c', () => { const S = fresh(1); const next = J(S); next.vp = 2; chk.step(ctx, { prev: S, action: { type: 'endOrder' }, next, events: [{ e: 'vp', side: 'US', n: 2 }], side: 'US', n: 0, sc: 1, seed: 0, evOn: false }); });
negative('N29 primera orden del bando sin Initiative', '60.7-a', () => { const S = fresh(0); const a = find(S, (x) => x.type === 'giveOrder'); const next = J(S); chk.step(ctx, { prev: S, action: a, next, events: [], side: 'US', n: 0, sc: 0, seed: 0, evOn: false }); });
negative('N30 2.B: el GE da una orden Fire', 'sc2-B-d', () => { const S = fresh(2); const a = find(S, (x) => x.type === 'giveOrder' && x.order !== 'Asset', 'GE') || { type: 'giveOrder', row: 5, order: 'Fire', then: null }; const next = J(S); chk.step(ctx, { prev: S, action: a, next, events: [], side: 'GE', n: 0, sc: 2, seed: 0, evOn: false }); });
negative('N31 88 colocado fuera de edificio/bosque', 'sc1-B-a', () => { const { S, pak } = opFireWindow(0.5); const next = J(S); next.units[pak.id].loc = 'map'; next.units[pak.id].hex = 'M7'; chk.step(ctx, { prev: S, action: { type: 'placeConcealed', unit: pak.id, hex: 'M7' }, next, events: [], side: 'GE', n: 0, sc: 1, seed: 0, evOn: false }); });
negative('N32 88 falla por hindrance en uno de los tres disparos', 'sc1-B-d', () => { const { pak, r, f } = placedPak(0.5);
  const next = J(r.state); chk.step(ctx, { prev: r.state, action: f, next, events: [{ e: 'fire', unit: pak.id, miss: true, spent: false, hindrance: 1, dice: [1, 6] }, { e: 'initiative', side: 'GE', cost: 2 }], side: 'GE', n: 0, sc: 1, seed: 0, evOn: false }); });
negative('N33 88 se vuelve Spent', 'sc1-B-e', () => { const { pak, r, f } = placedPak(0.5);
  const next = J(r.state); chk.step(ctx, { prev: r.state, action: f, next, events: [{ e: 'fire', unit: pak.id, spent: true, hindrance: 1, dice: [1, 1] }, { e: 'initiative', side: 'GE', cost: 2 }], side: 'GE', n: 0, sc: 1, seed: 0, evOn: false }); });
negative('N34 88 paga Initiative de menos', 'sc1-B-c', () => { const { pak, r, f } = placedPak(0.5);
  const next = J(r.state); chk.step(ctx, { prev: r.state, action: f, next, events: [{ e: 'fire', unit: pak.id, spent: false, hindrance: 0, dice: [5, 5] }, { e: 'initiative', side: 'GE', cost: 0 }], side: 'GE', n: 0, sc: 1, seed: 0, evOn: false }); });
negative('N35 88 dispara contra otro objetivo', 'sc1-B-b', () => { const { pak, r } = placedPak(0.5);
  const next = J(r.state); chk.step(ctx, { prev: r.state, action: { type: 'opFire', unit: pak.id, target: 'A1', ammo: 'HE', pivot: false, special: null }, next, events: [{ e: 'fire', unit: pak.id, spent: false, hindrance: 0, dice: [5, 5] }, { e: 'initiative', side: 'GE', cost: 2 }], side: 'GE', n: 0, sc: 1, seed: 0, evOn: false }); });
negative('N36 setupDeploy en la colocación de refuerzos', '60.51-a', () => { const S = fresh(2); const U = put(S, 'US_Rifle_PL', 'US', 'C5'); const V = put(S, 'US_Rifle_PL', 'US', 'C6'); V.loc = 'pending'; V.hex = null; S.phase = 'placement'; S.placement = { order: ['US'], i: 0, side: 'US', why: 'reinforce' }; S.turn = 7;
  const next = J(S); chk.step(ctx, { prev: S, action: { type: 'setupDeploy', unit: U.id }, next, events: [{ e: 'setupDeploy', unit: U.id, squads: [] }], side: 'US', n: 0, sc: 2, seed: 0, evOn: false }); void next; });

const summary = () => { console.log('IDs evaluados con ok:', Object.keys(okc).filter((k) => !k.startsWith('directed:')).length);
  if (viols.length) { console.log('violaciones del check durante los dirigidos:'); for (const v of viols.slice(0, 40)) console.log('  ' + v); }
  console.log(`dirigidos: ${Object.keys(okc).filter((k) => k.startsWith('directed:')).length} expectativas cumplidas, ${fails} falladas, ${viols.length} violaciones`); };
summary();
if (process.argv.includes('--json')) require('fs').writeFileSync(process.argv[process.argv.indexOf('--json') + 1], JSON.stringify({ checked: okc }));
module.exports = { okc };
if (require.main === module) process.exit(fails || viols.length ? 1 : 0);
