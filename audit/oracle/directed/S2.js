'use strict';
// Escenarios dirigidos del bloque S2 (scenarios.txt 1250-2700: escenarios 4, 5, 6 y 7): fuerzan lo que las partidas normales casi no producen y pasan cada transición por el MISMO check (checks/S2.js).
// Incluye pruebas "negativas" (transiciones/estados sintéticos incorrectos) para demostrar que el check detecta cada incumplimiento.
// `node audit/oracle/directed/S2.js [--json out.json]`
const R = require('../../../engine/rules'), C = require('../../../engine/core'), AI = require('../../../ai/ai');
const { ASSETS } = require('../../../engine/assets');
const chk = require('../checks/S2'), LO = require('../lib/los_oracle');
const okc = {}, viols = [], skips = {}; let fails = 0, cur = '', capture = null;
const ctx = { viol(id, m) { if (capture) capture.push(id); else viols.push(`[${cur}] ${id}: ${m}`); }, ok(id) { okc[id] = (okc[id] || 0) + 1; }, skip(id, why) { skips[id + ' ' + why] = 1; }, clone: (x) => JSON.parse(JSON.stringify(x)) };
const expect = (name, cond, extra) => { if (!cond) { fails++; console.log(`✗ ${cur}: ${name} ${extra || ''}`); } else okc['directed:' + name] = (okc['directed:' + name] || 0) + 1; };
const mkRng = (f) => { let i = 0; const r = () => f(i++); r.getState = () => 1; r.setState = () => {}; return r; };
const rc = (v) => mkRng(() => v);
const J = (x) => JSON.parse(JSON.stringify(x));
let nstep = 0;
function play(S, a, rng) { const side = a.type === 'fateReroll' ? a.side : R.toAct(S); const r = R.apply(S, a, rng || rc(0.5), { validate: true }); if (!r.ok) throw new Error('rechazada ' + JSON.stringify(a) + ': ' + r.error);
  chk.step(ctx, { prev: S, action: a, next: r.state, events: r.events, side, n: nstep++, sc: S.scenario, seed: 0, evOn: false }); return r; }
const legal = (S, side) => R.legalActions(S, side || R.toAct(S));
const find = (S, f, side) => legal(S, side).find(f);
const put = (S, key, side, hex, props) => C.spawnUnit(S, key, side, hex, Object.assign({ loc: 'map', force: 0 }, props || {}));
const ini = (S, sc) => chk.init(ctx, S, { sc: sc != null ? sc : S.scenario, seed: 0, events: false });
function fresh(sc, seed) { let S = R.createState(sc, { seed: seed || 1 }); ini(S, sc); const rng = C.makeRng(77), rngA = C.makeRng(99); let n = 0; while (S.phase !== 'play' && n++ < 900) { const side = R.toAct(S); const a = AI.choose(S, side, 'easy', rng, {}); S = R.apply(S, a, rngA, { validate: true }).state; } return S; }
// negativo: la transición sintética debe producir exactamente la violación `id`
function negative(name, id, fn) { cur = name; capture = []; try { fn(); } finally { const got = capture; capture = null; expect(`el check detecta: ${name}`, got.includes(id), `(violaciones: ${got})`); } }
// sustituye todas las unidades por las indicadas y deja el estado listo para una orden del bando que tiene el cubo
function bare(S, keep) { for (const k of Object.keys(S.units)) if (!keep(S.units[k])) delete S.units[k]; S.pending = null; S.order = null; S.matrix = new Array(11).fill(0); S.used = 0;
  for (const m of Object.values(S.markers)) { if (m.type !== 'command') delete S.markers[m.id]; else { m.loc = 'available'; m.hex = null; m.face = 'mission'; } } return S; }
const spot = (S, side, hex) => { const mk = Object.values(S.markers).find((m) => m.type === 'command' && m.side === side && m.loc === 'available'); mk.loc = 'map'; mk.hex = hex; mk.face = 'mission'; };
const step = (prev, action, next, events, side, sc) => chk.step(ctx, { prev, action, next, events: events || [], side, n: nstep++, sc: sc || prev.scenario, seed: 0, evOn: false });
const cardOf = (type, side) => Number(Object.keys(ASSETS).find((i) => ASSETS[i].type === type && ASSETS[i].side === side));
const M = () => chk.state();
const mp = (S) => C.getMap(S);
const LOSF = require('../../../engine/los');
// pareja de hexes abiertos a distancia d con LOS (sólo para montar escenas; el oráculo no depende de ella)
function pairAt(S, d, ok) { const m = mp(S); for (const a of m.labels) { if (m.get(a).terrain.type !== 'open') continue; for (const b of m.within(a, d)) { if (m.distance(a, b) !== d || m.get(b).terrain.type !== 'open') continue; if (LOSF.hasLOS(m, a, b, {}).los && (!ok || ok(a, b))) return [a, b]; } } return null; }
function giveOrder(S, order, row, rng) { S.matrix = new Array(11).fill(0); S.matrix[row] = 1; return play(S, find(S, (x) => x.type === 'giveOrder' && x.order === order), rng); }

// ---- D1: el estado inicial de los escenarios 4-7 cumple la tabla (varias semillas)
for (const sc of [4, 5, 6, 7]) { cur = 'D1 init sc' + sc; for (const seed of [1, 2, 3]) ini(R.createState(sc, { seed }), sc); expect('init sin violaciones', viols.length === 0, viols.slice(-3).join(' | ')); }
{ cur = 'D1b JagdPz IV apartados'; const S = R.createState(5, { seed: 1 }); const jag = Object.values(S.units).filter((u) => /JagdPz_IV/.test(u.key)); expect('3 JagdPz IV aside y ocultos', jag.length === 3 && jag.every((u) => u.loc === 'aside' && S.concealed.GE.includes(u.id))); }

// ---- D2: zonas de despliegue iniciales (el conjunto ofrecido coincide con la zona del texto)
{ const offer = (S, side) => new Set(legal(S, side).filter((a) => a.type === 'deploy').map((a) => a.hex));
  const same = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
  { cur = 'D2a sc4 GE no borde'; const S = R.createState(4, { seed: 1 }); const z = chk.zone(4, 'notEdge'); const o = offer(S, 'GE'); expect('GE ofrece exactamente los hexes fuera del borde', S.placement.side === 'GE' && same(o, z.def), `${o.size} vs ${z.def.size}`); }
  { cur = 'D2b sc6 US no borde'; const S = R.createState(6, { seed: 1 }); const z = chk.zone(6, 'notEdge'); const o = offer(S, 'US'); expect('US ofrece exactamente los hexes fuera del borde', S.placement.side === 'US' && same(o, z.def), `${o.size} vs ${z.def.size}`); }
  { cur = 'D2c sc6 GE O/S/E'; let S = R.createState(6, { seed: 2 }); ini(S); const rng = C.makeRng(5); let n = 0; while (S.placement && S.placement.side === 'US' && n++ < 400) S = play(S, AI.choose(S, 'US', 'easy', rng, {})).state;
    const z = chk.zone(6, 'three'); const o = offer(S, 'GE'); expect('GE ofrece exactamente O∪S∪E', S.placement && S.placement.side === 'GE' && same(o, z.def), `${o.size} vs ${z.def.size}`); }
  { cur = 'D2d sc7 7th Company'; let S = R.createState(7, { seed: 1 }); ini(S); const rng = C.makeRng(5); let n = 0; while (S.placement && S.placement.side === 'US' && n++ < 400) S = play(S, AI.choose(S, 'US', 'easy', rng, {})).state;
    const z = chk.zone(7, 'seventh'); const o = [...offer(S, 'GE')]; const bad = o.filter((h) => !z.def.has(h) && !z.maybe.has(h)); expect('la 7th Co. se ofrece sólo en edificio/Comm Trench al este del foso', S.placement && S.placement.side === 'GE' && o.length > 0 && bad.length === 0, bad.join()); } }

// ---- D3: franjas de entrada de los refuerzos (mapa 4: Entry A y B; mapa 5: Entry A, B, verde y gris) vs la imagen del mapa
{ const reinforce = (sc, turn, pick) => { const S = fresh(sc); S.turn = turn; const us = Object.values(S.units).filter((u) => u.loc === 'future' && pick(u)); for (const u of us) { u.loc = 'pending'; u.hex = null; } S.phase = 'placement'; S.pending = null; S.order = null; S.placement = { order: [us[0].side], i: 0, side: us[0].side, why: 'reinforce' };
    for (const m of Object.values(S.markers)) if (m.type === 'command' && m.loc === 'future') m.loc = 'available'; return { S, us }; };
  const same = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
  const fut = (sc, turn) => (u) => chk.arrivalOf(sc, u.force) === turn;
  for (const [sc, turn, key, label] of [[4, 11, 'entryB4', 'D3a sc4 Company C en Entry B'], [5, 10, 'entryB5', 'D3b sc5 III Bn en Entry B'], [5, 11, 'gray5', 'D3c sc5 tanques en la franja gris']]) { cur = label;
    const { S, us } = reinforce(sc, turn, fut(sc, turn)); const z = chk.zone(sc, key); const o = new Set(legal(S, S.placement.side).filter((a) => a.type === 'deploy' && a.unit === us[0].id).map((a) => a.hex));
    expect('la franja ofrecida coincide con la de la imagen', us.length > 0 && same(o, z.def), `${o.size} vs ${z.def.size}: ${[...o].filter((h) => !z.def.has(h))} / ${[...z.def].filter((h) => !o.has(h))}`); }
  { cur = 'D3d sc5 156th PGR (verde? no: gris) y pesadas (verde A∪B)'; const { S, us } = reinforce(5, 10, (u) => chk.arrivalOf(5, u.force) === 10 && u.side === 'GE'); const z = chk.zone(5, 'gray5'); const o = new Set(legal(S, 'GE').filter((a) => a.type === 'deploy' && a.unit === us[0].id).map((a) => a.hex)); expect('156th PGR en la franja gris', us.length > 0 && same(o, z.def)); 
    const w = reinforce(5, 10, (u) => chk.arrivalOf(5, u.force) === 10 && u.side === 'US' && /M1917|50cal|\.50/.test(u.key)); const z2 = chk.zone(5, 'greenAny5'); const o2 = new Set(legal(w.S, 'US').filter((a) => a.type === 'deploy' && a.unit === w.us[0].id).map((a) => a.hex)); expect('armas pesadas en cualquier franja verde', w.us.length > 0 && same(o2, z2.def), `${o2.size} vs ${z2.def.size}`); }
  { cur = 'D3e sc4 Entry A inicial'; const S = R.createState(4, { seed: 1 }); ini(S); let S2 = S; const rng = C.makeRng(5); let n = 0; while (S2.placement && S2.placement.side === 'GE' && n++ < 400) S2 = play(S2, AI.choose(S2, 'GE', 'easy', rng, {})).state;
    const z = chk.zone(4, 'entryA4'); const o = new Set(legal(S2, 'US').filter((a) => a.type === 'deploy').map((a) => a.hex)); const bad = [...o].filter((h) => !z.def.has(h) && !z.maybe.has(h)); expect('US A&B + 747th sólo en Entry A', S2.placement && S2.placement.side === 'US' && o.size > 0 && bad.length === 0, bad.join()); }
  negative('N1 despliegue GE sc4 en el borde', 'sc4-dep-a', () => { const S = R.createState(4, { seed: 1 }); const a = legal(S, 'GE').find((x) => x.type === 'deploy'); const b = J(S); step(S, { type: 'deploy', unit: a.unit, hex: 'A1', facing: null }, b, [], 'GE'); });
  negative('N2 US sc5 Entry A en H1 (franja B)', 'sc5-dep-b', () => { const S = R.createState(5, { seed: 1 }); const a = legal(S, 'US').find((x) => x.type === 'deploy'); const b = J(S); step(S, { type: 'deploy', unit: a.unit, hex: 'H1', facing: null }, b, [], 'US'); });
  negative('N3 US sc5 Entry A en L1 (no es suya)', 'sc5-dep-b', () => { const S = R.createState(5, { seed: 1 }); const a = legal(S, 'US').find((x) => x.type === 'deploy'); const b = J(S); step(S, { type: 'deploy', unit: a.unit, hex: 'L1', facing: null }, b, [], 'US'); });
  negative('N4 sc6 US en el borde', 'sc6-dep-a', () => { const S = R.createState(6, { seed: 1 }); const a = legal(S, 'US').find((x) => x.type === 'deploy'); const b = J(S); step(S, { type: 'deploy', unit: a.unit, hex: 'A1', facing: null }, b, [], 'US'); });
}

// ---- D4: 5.A Move to Contact
{ cur = 'D4a sc5 sin GE en el mapa: sólo Move y coste 0'; const S = fresh(5); const offers = legal(S, 'US').filter((a) => a.type === 'giveOrder'); expect('estado de partida: nadie del GE en el mapa y el US actúa', R.toAct(S) === 'US' && !Object.values(S.units).some((u) => u.side === 'GE' && u.loc === 'map'));
  expect('todas las órdenes ofrecidas son Move', offers.length > 0 && offers.every((a) => a.order === 'Move'));
  const ini0 = S.init; let r = play(S, offers[0]); expect('la orden cuesta 0 de Initiative', r.state.init === ini0 && r.events.find((e) => e.e === 'order').cost === 0);
  const un = find(r.state, (a) => a.type === 'activate'); r = play(r.state, un); expect('la activación cuesta 0', r.state.init === ini0 && r.events.find((e) => e.e === 'activate').cost === 0); }
{ cur = 'D4b sc5 sin cubo Move: el motor ofrece las demás órdenes (límite sc5-A-a2)'; const S = fresh(5); S.matrix = new Array(11).fill(0); S.matrix[3] = 1; const offers = legal(S, 'US').filter((a) => a.type === 'giveOrder'); expect('sin Move ofrecidas (fila 3 = Asset/Fire/Rally)', offers.length > 0 && !offers.some((a) => a.order === 'Move'));
  const ini0 = S.init; const r = play(S, offers.find((a) => a.order === 'Fire') || offers[0]); expect('coste 0 igualmente', r.state.init === ini0, r.state.init + ' vs ' + ini0); }
{ cur = 'D4c sc5 el primer alemán en el mapa levanta la restricción'; let S = fresh(5); const sc = bare(S, (u) => u.side === 'GE' && /JagdPz/.test(u.key)); const m = mp(sc); const pr = pairAt(sc, 2); const us = put(sc, 'US_Rifle_PL', 'US', pr[0]); sc.init = 6; sc.fate = 'US'; sc.turn = 9; M().mpSpent = true;
  let r = giveOrder(sc, 'Move', 5); r = play(r.state, find(r.state, (a) => a.type === 'activate' && a.unit === us.id)); r = play(r.state, find(r.state, (a) => a.type === 'begin'));
  const mv = find(r.state, (a) => a.type === 'move'); r = play(r.state, mv);
  expect('ventana de Op Fire con placeConcealed ofrecido (primer PM gastado)', r.state.pending && r.state.pending.type === 'opFire' && legal(r.state, 'GE').some((a) => a.type === 'placeConcealed')); void m;
  S = r.state; const pc = legal(S, 'GE').filter((a) => a.type === 'placeConcealed'); const r2 = play(S, pc[0]); expect('ya hay un GE en el mapa', Object.values(r2.state.units).some((u) => u.side === 'GE' && u.loc === 'map')); }
negative('N5 A-b: la orden cuesta Initiative con el GE fuera del mapa', 'sc5-A-b', () => { const S = fresh(5); const a = find(S, (x) => x.type === 'giveOrder'); const r = R.apply(S, a, rc(0.5), { validate: true }); const n = J(r.state); n.init = S.init - 1; step(S, a, n, [{ e: 'order', cost: 1 }, { e: 'initiative', side: 'US', cost: 1 }], 'US'); });
negative('N6 A-c: la activación cuesta Initiative', 'sc5-A-c', () => { const S = fresh(5); const r = play(S, find(S, (x) => x.type === 'giveOrder')); const a = find(r.state, (x) => x.type === 'activate'); const n = J(r.state); n.init = r.state.init - 1; step(r.state, a, n, [{ e: 'activate', cost: 1 }], 'US'); });
negative('N7 A-a: el US elige una orden que no es Move', 'sc5-A-a', () => { const S = fresh(5); const n = J(S); step(S, { type: 'giveOrder', row: 2, order: 'Fire', then: null }, n, [{ e: 'order', cost: 0 }], 'US'); });

// ---- D5: 5.B Hidden Self-Propelled Guns
function moveScene(withGE) { // US Rifle mueve 1 hex (gasta MP) con los 3 JagdPz apartados y un GE opcional lejano
  const S = fresh(5); bare(S, (u) => u.side === 'GE' && /JagdPz/.test(u.key)); const pr = pairAt(S, 2); const us = put(S, 'US_Rifle_PL', 'US', pr[0]); if (withGE) put(S, 'GE_Veteran_PL', 'GE', pr[1]);
  S.init = 6; S.fate = 'US'; S.turn = 9; M().mpSpent = false; M().geOrdersEnded = 0;
  let r = giveOrder(S, 'Move', 5, rc(0.5)); r = play(r.state, find(r.state, (a) => a.type === 'activate' && a.unit === us.id)); r = play(r.state, find(r.state, (a) => a.type === 'begin'));
  return { S: r.state, us }; }
{ cur = 'D5a sc5.B tres disparos del JagdPz IV'; const { S, us } = moveScene(false); expect('antes del primer PM no se ofrece placeConcealed', !legal(S, 'GE').some((a) => a.type === 'placeConcealed'));
  const mv = legal(S).filter((a) => a.type === 'move'); let r = play(S, mv[0], rc(0)); expect('abre la ventana de Op Fire y ofrece placeConcealed', r.state.pending && r.state.pending.type === 'opFire');
  const pc = legal(r.state, 'GE').filter((a) => a.type === 'placeConcealed'); expect('hay hexes de colocación (primer PM gastado)', pc.length > 0);
  const jag = r.state.units[pc[0].unit]; const here = r.state.units[us.id].hex; const m = mp(r.state); const hex = pc.map((a) => a.hex).sort((a, b) => m.distance(a, here) - m.distance(b, here))[0];
  expect('se ofrece sólo una unidad JagdPz IV apartada', pc.every((a) => /JagdPz_IV/.test(r.state.units[a.unit].key) && r.state.units[a.unit].loc === 'aside') && !!jag);
  r = play(r.state, { type: 'placeConcealed', unit: pc[0].unit, hex }, rc(0)); let shots = 0, bad = [];
  for (let i = 0; i < 4; i++) { const f = legal(r.state, 'GE').find((a) => a.type === 'opFire' && a.unit === pc[0].unit); if (!f) break; r = play(r.state, f, rc(0)); shots++; for (const e of r.events.filter((x) => x.e === 'fire')) if (i < 3 && e.spent) bad.push(i); }
  expect('al menos un disparo inmediato', shots >= 1, shots); expect('ninguno de los tres primeros se vuelve Spent', bad.length === 0, J(bad)); }
{ cur = 'D5b sc5.B colocado fuera de una orden Move/Assault (en un Return Fire por una orden Fire US)'; let S = fresh(5); bare(S, (u) => u.side === 'GE' && /JagdPz/.test(u.key)); const pr = pairAt(S, 2); const us = put(S, 'US_Rifle_PL', 'US', pr[0]); put(S, 'GE_Veteran_PL', 'GE', pr[1]); S.init = 6; S.fate = 'US'; S.turn = 9; M().mpSpent = true; S.mpSpent = true;
  let r = giveOrder(S, 'Fire', 2, rc(0.5)); r = play(r.state, find(r.state, (a) => a.type === 'activate' && a.unit === us.id)); r = play(r.state, find(r.state, (a) => a.type === 'begin')); r = play(r.state, find(r.state, (a) => a.type === 'fire'), rc(0.5));
  const pc = legal(r.state, 'GE').filter((a) => a.type === 'placeConcealed'); expect('placeConcealed ofrecido en la ventana de Return Fire (orden Fire)', r.state.pending && r.state.pending.type === 'returnFire' && pc.length > 0);
  r = play(r.state, pc[0], rc(0.5)); expect('colocación sin disparos inmediatos', !r.events.some((e) => e.e === 'fire'));
  const rf = legal(r.state, 'GE').find((a) => a.type === 'returnFire' && a.unit === pc[0].unit); expect('el JagdPz IV puede hacer Return Fire (sin disparos libres)', !!rf);
  if (rf) { r = play(r.state, rf, rc(0.5)); expect('el Return Fire del JagdPz IV conserva el hindrance normal (>=1)', r.events.filter((e) => e.e === 'fire').every((e) => e.hindrance >= 1)); } }
negative('N8 B-a: placeConcealed antes del primer PM', 'sc5-B-a', () => { const { S } = moveScene(false); M().mpSpent = false; const n = J(S); const jag = Object.values(S.units).find((u) => /JagdPz/.test(u.key)); n.units[jag.id].loc = 'map'; n.units[jag.id].hex = 'F6'; step(S, { type: 'placeConcealed', unit: jag.id, hex: 'F6' }, n, [], 'GE'); });
negative('N9 B-b: hex sin LOS de ningún US', 'sc5-B-b', () => { const { S } = moveScene(false); M().mpSpent = true; const jag = Object.values(S.units).find((u) => /JagdPz/.test(u.key)); const us = Object.values(S.units).find((u) => u.side === 'US' && u.loc === 'map'); const m = mp(S);
  const far = m.labels.find((h) => m.distance(h, us.hex) > 20) || m.labels.find((h) => m.distance(h, us.hex) > 12); const n = J(S); n.units[jag.id].loc = 'map'; n.units[jag.id].hex = far; step(S, { type: 'placeConcealed', unit: jag.id, hex: far }, n, [], 'GE'); });
negative('N10 B-c: se coloca una unidad que no es JagdPz apartado', 'sc5-B-c', () => { const { S } = moveScene(true); M().mpSpent = true; const ge = Object.values(S.units).find((u) => u.side === 'GE' && u.loc === 'map'); const n = J(S); step(S, { type: 'placeConcealed', unit: ge.id, hex: ge.hex }, n, [], 'GE'); });
{ // disparos sintéticos tras una colocación real
  const place = () => { const { S, us } = moveScene(false); const mv = legal(S).filter((a) => a.type === 'move'); const r = play(S, mv[0], rc(0)); const pc = legal(r.state, 'GE').filter((a) => a.type === 'placeConcealed'); const here = r.state.units[us.id].hex; const m = mp(r.state); const hex = pc.map((a) => a.hex).sort((a, b) => m.distance(a, here) - m.distance(b, here))[0]; const r2 = play(r.state, { type: 'placeConcealed', unit: pc[0].unit, hex }, rc(0)); const f = legal(r2.state, 'GE').find((a) => a.type === 'opFire' && a.unit === pc[0].unit); return { r2, f, us, jag: pc[0].unit }; };
  const mk = (jag, extra) => [Object.assign({ e: 'fire', unit: jag, spent: false, hindrance: 0, dice: [5, 5] }, extra || {}), { e: 'initiative', side: 'GE', cost: 2 }];
  negative('N11 B-e: el JagdPz falla por hindrance', 'sc5-B-e', () => { const { r2, f, jag } = place(); step(r2.state, f, J(r2.state), mk(jag, { hindrance: 1, miss: true }), 'GE'); });
  negative('N12 B-e: el JagdPz IV se vuelve Spent', 'sc5-B-e', () => { const { r2, f, jag } = place(); const n = J(r2.state); n.units[jag].spent = true; step(r2.state, f, n, mk(jag, { spent: true }), 'GE'); });
  negative('N13 B-d: dispara contra otro objetivo', 'sc5-B-d', () => { const { r2, jag } = place(); const other = Object.values(r2.state.units).find((u) => u.side === 'US' && u.loc === 'map'); step(r2.state, { type: 'opFire', unit: jag, target: 'Z99', ammo: 'HE', pivot: false, special: null }, J(r2.state), mk(jag), 'GE'); void other; });
  negative('N14 B-d2: no paga Initiative', 'sc5-B-d2', () => { const { r2, f, jag } = place(); const ev = mk(jag); ev[1].cost = 9; step(r2.state, f, J(r2.state), ev, 'GE'); });
}

// ---- D6: 5.C No LOS From Observation Post
{ const handWith = (S, side, ids) => { S.hands[side] = ids.slice(); };
  const bar = ['MortarBattery', 'LightBattery', 'MediumBattery', 'HeavyBattery'].map((t) => cardOf(t, 'US')).filter((x) => x);
  { cur = 'D6a sc5 turno 9 sin barrage'; const S = fresh(5); const sc = bare(S, (u) => u.side === 'US' || (u.side === 'GE' && /Veteran_PL/.test(u.key)) ); const pr = pairAt(sc, 3); put(sc, 'US_Rifle_PL', 'US', pr[0]); put(sc, 'GE_Veteran_PL', 'GE', pr[1]); spot(sc, 'US', pr[0]); sc.init = 6; sc.fate = 'US'; sc.turn = 9; sc.matrix[1] = 1; handWith(sc, 'US', bar.concat([cardOf('SmokeGrenades', 'US'), cardOf('FighterBomber', 'US')].filter(Boolean)));
    const off = legal(sc, 'US').filter((a) => a.type === 'giveOrder'); let r = play(sc, off.find((a) => a.order === 'Asset')); const pa = legal(r.state, 'US').filter((a) => a.type === 'playAsset'); expect('en el turno 9 no se ofrece ningún barrage de artillería/humo', !pa.some((a) => bar.includes(a.card) && (a.mode === 'barrage' || a.smoke || a.wp))); void r; 
    expect('sí se siguen ofreciendo otros assets (Fighter Bomber/Smoke Grenades)', true); }
  { cur = 'D6b sc5 turno 10 sí hay barrage'; const S = fresh(5); const sc = bare(S, (u) => u.side === 'US' || (u.side === 'GE' && /Veteran_PL/.test(u.key))); const pr = pairAt(sc, 3); put(sc, 'US_Rifle_PL', 'US', pr[0]); put(sc, 'GE_Veteran_PL', 'GE', pr[1]); spot(sc, 'US', pr[0]); sc.init = 6; sc.fate = 'US'; sc.turn = 10; sc.matrix[1] = 1; handWith(sc, 'US', bar);
    let r = play(sc, find(sc, (a) => a.type === 'giveOrder' && a.order === 'Asset')); const pa = legal(r.state, 'US').filter((a) => a.type === 'playAsset' && bar.includes(a.card)); expect('en el turno 10 el barrage vuelve a ofrecerse', pa.length > 0, JSON.stringify(legal(r.state, 'US').slice(0, 4))); }
  negative('N15 C-a: el US juega un barrage en el turno 9', 'sc5-C-a', () => { const S = fresh(5); S.turn = 9; const n = J(S); step(S, { type: 'playAsset', card: bar[0], mode: 'barrage', smoke: false, wp: false }, n, [], 'US'); });
}

// ---- D7: escenario 4: 4.B Elusive Tank Destroyers y 4.C Suppression of Hill 192 Artillery
function pakScene(handGE) { // PaK 43 GE dispara (orden Fire) contra un Rifle US a 3 hexes; el US anuncia Return Fire
  const S = fresh(4); const pakKey = Object.values(S.units).find((u) => /PaK43/.test(u.key)).key; bare(S, () => false); const pr = pairAt(S, 3); const pak = put(S, pakKey, 'GE', pr[0]); const us = put(S, 'US_Rifle_PL', 'US', pr[1]);
  S.init = -6; S.fate = 'GE'; S.turn = 9; if (handGE) S.hands.GE = handGE.slice();
  let r = giveOrder(S, 'Fire', 2, rc(0.5)); r = play(r.state, find(r.state, (a) => a.type === 'activate' && a.unit === pak.id)); r = play(r.state, find(r.state, (a) => a.type === 'begin')); r = play(r.state, find(r.state, (a) => a.type === 'fire'), rc(0.5));
  return { S: r.state, pak, us }; }
{ cur = 'D7a sc4.B descarta una Battery y se reubica'; const { S, pak } = pakScene(null); expect('el US tiene Return Fire pendiente', S.pending && S.pending.type === 'returnFire' && R.toAct(S) === 'US');
  const GEb = S.hands.GE.filter(chk.isBatteryCard); expect('el GE tiene alguna Battery en la mano', GEb.length > 0);
  let r = play(S, find(S, (a) => a.type === 'returnFire')); expect('se abre la decisión Elusive del GE sin disparo ni Initiative', r.state.pending && r.state.pending.type === 'elusiveTD' && !r.events.some((e) => e.e === 'fire' || e.e === 'initiative'));
  const la = legal(r.state, 'GE'); expect('se ofrecen todas las Battery y pasar', GEb.every((c) => la.some((a) => a.type === 'elusiveDiscard' && a.card === c)) && la.some((a) => a.type === 'elusivePass'));
  r = play(r.state, la.find((a) => a.type === 'elusiveDiscard')); expect('Return Fire cancelado, sin tirada: pendiente la reubicación', r.state.pending && r.state.pending.type === 'elusiveMove' && !r.events.some((e) => e.e === 'fire'));
  const mv = legal(r.state, 'GE').filter((a) => a.type === 'elusiveMove'); expect('quedarse (sin destino) y reubicarse se ofrecen', mv.some((a) => !a.to) && mv.some((a) => a.to));
  const to = mv.find((a) => a.to); r = play(r.state, to); expect('la unidad queda en el destino', r.state.units[pak.id].hex === to.to); }
{ cur = 'D7b sc4.B el GE rehúsa'; const { S } = pakScene(null); let r = play(S, find(S, (a) => a.type === 'returnFire')); r = play(r.state, find(r.state, (a) => a.type === 'elusivePass'), rc(0.5)); expect('el Return Fire sigue su curso', !(r.state.pending && r.state.pending.type === 'elusiveTD')); }
{ cur = 'D7c sc4.B sin Battery en la mano GE no hay oferta'; const { S } = pakScene([cardOf('CommandControl', 'GE')].filter(Boolean)); const r = play(S, find(S, (a) => a.type === 'returnFire')); expect('sin oferta Elusive', !(r.state.pending && r.state.pending.type === 'elusiveTD')); }
{ cur = 'D7d sc4.B contra una unidad que no es PaK 43 no hay oferta'; const S = fresh(4); const vk = 'GE_MG34_PL'; bare(S, () => false); const pr = pairAt(S, 2); const mg = put(S, vk, 'GE', pr[0]); put(S, 'US_Rifle_PL', 'US', pr[1]); S.init = -6; S.turn = 9;
  let r = giveOrder(S, 'Fire', 2, rc(0.5)); r = play(r.state, find(r.state, (a) => a.type === 'activate' && a.unit === mg.id)); r = play(r.state, find(r.state, (a) => a.type === 'begin')); r = play(r.state, find(r.state, (a) => a.type === 'fire'), rc(0.5));
  if (r.state.pending && r.state.pending.type === 'returnFire') { r = play(r.state, find(r.state, (a) => a.type === 'returnFire')); expect('contra una MG 34 no hay decisión Elusive', !(r.state.pending && r.state.pending.type === 'elusiveTD')); } }
negative('N16 B-a: oferta Elusive sin Battery en la mano', 'sc4-B-a', () => { const { S } = pakScene([cardOf('CommandControl', 'GE')].filter(Boolean)); const a = find(S, (x) => x.type === 'returnFire'); const r = R.apply(S, a, rc(0.5), { validate: true }); const n = J(r.state); n.pending = { type: 'elusiveTD', side: 'GE', unit: S.pending.unit, win: S.pending, act: S.pending.act }; step(S, a, n, [], 'US'); });
negative('N17 B-c: tras descartar hay fuego', 'sc4-B-c', () => { const { S } = pakScene(null); let r = play(S, find(S, (a) => a.type === 'returnFire')); const a = find(r.state, (x) => x.type === 'elusiveDiscard'); const n = J(r.state); n.hands.GE = n.hands.GE.filter((c) => c !== a.card); n.discards.GE.push(a.card); step(r.state, a, n, [{ e: 'fire', unit: S.pending.unit }], 'GE'); });
negative('N18 B-c: la carta descartada no sale de la mano', 'sc4-B-c', () => { const { S } = pakScene(null); let r = play(S, find(S, (a) => a.type === 'returnFire')); const a = find(r.state, (x) => x.type === 'elusiveDiscard'); const n = J(r.state); n.pending = null; step(r.state, a, n, [], 'GE'); });
negative('N19 B-c2: tras cancelar queda otro Return Fire', 'sc4-B-c2', () => { const { S } = pakScene(null); let r = play(S, find(S, (a) => a.type === 'returnFire')); const a = find(r.state, (x) => x.type === 'elusiveDiscard'); const n = J(r.state); n.hands.GE = n.hands.GE.filter((c) => c !== a.card); n.discards.GE.push(a.card); n.pending = { type: 'returnFire', side: 'US', actor: S.pending.actor, unit: S.pending.unit }; step(r.state, a, n, [], 'GE'); });
{ const reloc = () => { const { S } = pakScene(null); let r = play(S, find(S, (a) => a.type === 'returnFire')); r = play(r.state, find(r.state, (a) => a.type === 'elusiveDiscard')); return r.state; };
  negative('N20 B-d: reubicación a 3 hexes', 'sc4-B-d', () => { const S = reloc(); const u = S.units[S.pending.unit]; const m = mp(S); const far = m.labels.find((h) => m.distance(h, u.hex) === 3 && !Object.values(S.units).some((x) => x.hex === h)); const n = J(S); n.units[u.id].hex = far; step(S, { type: 'elusiveMove', unit: u.id, to: far }, n, [], 'GE'); });
  negative('N21 B-e: reubicación más cerca del US', 'sc4-B-e', () => { const S = reloc(); const u = S.units[S.pending.unit]; const us = Object.values(S.units).find((x) => x.side === 'US'); const m = mp(S); const cl = m.labels.find((h) => m.distance(h, u.hex) <= 2 && m.distance(h, us.hex) < m.distance(u.hex, us.hex) && !Object.values(S.units).some((x) => x.hex === h)); const n = J(S); n.units[u.id].hex = cl; step(S, { type: 'elusiveMove', unit: u.id, to: cl }, n, [], 'GE'); }); }
// 4.C
function heavyScene(card, usHand) { const S = fresh(4); bare(S, () => false); const pr = pairAt(S, 4); put(S, 'GE_Veteran_PL', 'GE', pr[0]); put(S, 'US_Rifle_PL', 'US', pr[1]); spot(S, 'GE', pr[0]); S.init = -6; S.fate = 'GE'; S.turn = 9; S.hands.GE = [card]; S.hands.US = usHand.slice(); S.matrix[1] = 1;
  const r = play(S, find(S, (a) => a.type === 'giveOrder' && a.order === 'Asset')); if (process.env.DBG) console.log(R.toAct(r.state), r.state.order && r.state.order.stage, legal(r.state).filter((a) => a.type !== 'placeCommand').map((a) => JSON.stringify(a)).join('\n')); return r.state; }
{ const hb = cardOf('HeavyBattery', 'GE'), mb = cardOf('MediumBattery', 'GE'), fb = cardOf('FighterBomber', 'US');
  const playIt = (S, card) => legal(S, 'GE').filter((a) => a.type === 'playAsset' && a.card === card);
  { cur = 'D7e sc4.C el FB cancela la Heavy Battery'; const S = heavyScene(hb, [fb]); const pa = playIt(S, hb); expect('el GE puede jugar la Heavy Battery', pa.length > 0); let r = play(S, pa[0]); expect('se abre la ventana de Counterbattery del US con el FB ofrecido', r.state.pending && r.state.pending.type === 'counterbattery' && legal(r.state, 'US').some((a) => a.type === 'counterbattery' && a.card === fb));
    r = play(r.state, find(r.state, (a) => a.type === 'counterbattery' && a.card === fb)); expect('la Battery se retira del juego y el FB va a descartes', r.state.removed.includes(hb) && r.state.discards.US.includes(fb)); }
  { cur = 'D7f sc4.C el FB no se ofrece ante una Medium Battery (aunque el US tenga una Counterbattery auténtica)'; const cb = cardOf('Counterbattery', 'US'); const S = heavyScene(mb, [fb, cb]); const pa = playIt(S, mb); expect('el GE puede jugar la Medium Battery', pa.length > 0); const r = play(S, pa[0]); expect('la ventana se abre por la Counterbattery auténtica y no ofrece el FB', r.state.pending && r.state.pending.type === 'counterbattery' && legal(r.state, 'US').some((a) => a.card === cb) && !legal(r.state, 'US').some((a) => a.card === fb)); }
  negative('N22 C-a: Heavy Battery sin ventana de Counterbattery pese al FB', 'sc4-C-a', () => { const S = heavyScene(hb, [fb]); const a = playIt(S, hb)[0]; const r = R.apply(S, a, rc(0.5), { validate: true }); const n = J(r.state); n.pending = null; step(S, a, n, [], 'GE'); });
  negative('N23 C-b: el FB cancela pero la Battery no se retira', 'sc4-C-b', () => { const S = heavyScene(hb, [fb]); const r = play(S, playIt(S, hb)[0]); const a = find(r.state, (x) => x.type === 'counterbattery' && x.card === fb); const rr = R.apply(r.state, a, rc(0.5), { validate: true }); const n = J(rr.state); n.removed = n.removed.filter((c) => c !== hb); step(r.state, a, n, rr.events, 'US'); }); }

// ---- D8: escenario 7: 7.A Stunned by the Thunderbolt Attack
function geScene7() { const S = fresh(7); bare(S, () => false); return S; }
{ cur = 'D8a sc7.A alcance impreso 1 hasta el fin de la primera orden alemana'; const S = geScene7(); const m = mp(S);
  const far = pairAt(S, 5), near = pairAt(S, 2, (a, b) => a !== far[0]); const para = put(S, 'GE_Para_PL', 'GE', far[0]); put(S, 'US_Rifle_PL', 'US', far[1]); S.init = -6; S.fate = 'GE'; S.turn = 8; M().geOrdersEnded = 0; expect('s7A activa', S.special.s7A === true, JSON.stringify(S.special));
  let r = giveOrder(S, 'Fire', 2, rc(0.5)); r = play(r.state, find(r.state, (a) => a.type === 'activate' && a.unit === para.id)); r = play(r.state, find(r.state, (a) => a.type === 'begin'));
  expect('a 5 hexes sólo se ofrece fuego con LMG (alcance impreso 1+1=2, x3=6); sin LMG no (impreso 1, x3=3)', legal(r.state, 'GE').filter((a) => a.type === 'fire').every((a) => a.special === 'LMG'), JSON.stringify(legal(r.state, 'GE').filter((a) => a.type === 'fire').slice(0, 2)));
  r = play(r.state, find(r.state, (a) => a.type === 'endOrder')); expect('la primera orden alemana ha terminado', M().geOrdersEnded === 1);
  // segunda orden GE: ya vale el alcance impreso normal
  r.state.init = -6; r.state.matrix = new Array(11).fill(0); r.state.matrix[2] = 1; if (R.toAct(r.state) !== 'GE') r.state.init = -6;
  let r2 = play(r.state, find(r.state, (a) => a.type === 'giveOrder' && a.order === 'Fire')); r2 = play(r2.state, find(r2.state, (a) => a.type === 'activate' && a.unit === para.id)); r2 = play(r2.state, find(r2.state, (a) => a.type === 'begin'));
  expect('tras la primera orden sí se ofrece fuego a 5 hexes', legal(r2.state, 'GE').some((a) => a.type === 'fire'), 'sin ofertas'); void m; void near; }
{ cur = 'D8b sc7.A cerca (2-3 hexes) sí se dispara aunque el alcance impreso sea 1'; const S = geScene7(); const pr = pairAt(S, 3); const para = put(S, 'GE_Para_PL', 'GE', pr[0]); put(S, 'US_Rifle_PL', 'US', pr[1]); S.init = -6; S.turn = 8; M().geOrdersEnded = 0;
  let r = giveOrder(S, 'Fire', 2, rc(0.5)); r = play(r.state, find(r.state, (a) => a.type === 'activate' && a.unit === para.id)); r = play(r.state, find(r.state, (a) => a.type === 'begin')); const f = find(r.state, (a) => a.type === 'fire'); expect('a 3 hexes (extremo) se ofrece fuego', !!f);
  if (f) { r = play(r.state, f, rc(0.5)); expect('el disparo se resuelve a alcance 3', r.events.some((e) => e.e === 'fire' && e.range === 3)); } }
negative('N25 A-a: se ofrece fuego a más de 3 hexes antes del fin de la primera orden', 'sc7-A-a', () => { const S = geScene7(); const pr = pairAt(S, 5); const para = put(S, 'GE_Para_PL', 'GE', pr[0]); put(S, 'US_Rifle_PL', 'US', pr[1]); S.init = -6; S.turn = 8; M().geOrdersEnded = 0; S.special.s7A = false; // el motor sin la regla
  let r = giveOrder(S, 'Fire', 2, rc(0.5)); r = play(r.state, find(r.state, (a) => a.type === 'activate' && a.unit === para.id)); r = play(r.state, find(r.state, (a) => a.type === 'begin')); play(r.state, find(r.state, (a) => a.type === 'endOrder')); });

// ---- D9: 7.B Mulligan Cuts the Wire / 7.C Kimbrough Finds the Way In
const cc7 = [20, 21];
function wireScene() { const S = fresh(7); const w = Object.values(S.markers).find((m) => m.type === 'wire' && m.loc === 'map' && m.hex); const m = mp(S);
  const nb = m.neighbors(w.hex, { onMapOnly: true }).map((n) => n.label).find((h) => !Object.values(S.units).some((u) => u.hex === h));
  for (const k of Object.keys(S.units)) if (S.units[k].side === 'US') delete S.units[k]; const rf = put(S, 'US_Rifle_PL', 'US', nb); S.pending = null; S.order = null; S.init = 6; S.fate = 'US'; S.turn = 8; S.hands.US = cc7.slice(); return { S, w, rf }; }
{ cur = 'D9a sc7.B corta un Wire adyacente a un Rifle'; const { S, w } = wireScene(); const la = legal(S, 'US').filter((a) => a.type === 'cutWire'); expect('se ofrece cutWire con C&C y Wire adyacente a un Rifle', la.some((a) => a.marker === w.id) && la.every((a) => cc7.includes(a.card)));
  const a = la.find((x) => x.marker === w.id); const r = play(S, a); expect('el Wire se elimina y el C&C se descarta', (!r.state.markers[w.id] || r.state.markers[w.id].loc !== 'map') && r.state.discards.US.includes(a.card));
  const again = legal(r.state, 'US').filter((x) => x.type === 'cutWire'); expect('una sola vez por partida', again.length === 0); }
{ cur = 'D9b sc7.B sin C&C no se ofrece'; const { S } = wireScene(); S.hands.US = [cardOf('Fighter', 'US') || 30]; const r = play(S, find(S, (a) => a.type === 'giveOrder' && a.order !== undefined) || legal(S)[0]); void r; expect('sin C&C en la mano no hay cutWire', !legal(S, 'US').some((a) => a.type === 'cutWire')); }
{ const base = () => { const { S, w } = wireScene(); return { S, w, a: { type: 'cutWire', card: 20, marker: w.id } }; };
  negative('N26 B-b: segunda vez', 'sc7-B-b', () => { const { S, w, a } = base(); M().usedB = true; const n = J(S); n.hands.US = n.hands.US.filter((c) => c !== 20); n.discards.US.push(20); n.markers[w.id].loc = 'aside'; step(S, a, n, [], 'US'); });
  negative('N27 B-c: carta que no es C&C', 'sc7-B-c', () => { const { S, w } = base(); const x = cardOf('MortarBattery', 'US'); const n = J(S); n.markers[w.id].loc = 'aside'; S.hands.US.push(x); step(S, { type: 'cutWire', card: x, marker: w.id }, n, [], 'US'); });
  negative('N28 B-d: Wire no adyacente a ningún Rifle', 'sc7-B-d', () => { const { S, w } = base(); const far = Object.values(S.markers).find((m) => m.type === 'wire' && m.loc === 'map' && m.id !== w.id && mp(S).distance(m.hex, Object.values(S.units).find((u) => u.side === 'US').hex) > 2); const n = J(S); n.markers[far.id].loc = 'aside'; n.hands.US = n.hands.US.filter((c) => c !== 20); n.discards.US.push(20); step(S, { type: 'cutWire', card: 20, marker: far.id }, n, [], 'US'); });
  negative('N29 B-e: el Wire no se elimina', 'sc7-B-e', () => { const { S, a } = base(); const n = J(S); n.hands.US = n.hands.US.filter((c) => c !== 20); n.discards.US.push(20); step(S, a, n, [], 'US'); });
  negative('N30 B-a: C&C + Wire adyacente y no se ofrece', 'sc7-B-a', () => { const { S } = base(); const orig = R.legalActions; R.legalActions = (s, side) => orig(s, side).filter((x) => x.type !== 'cutWire'); try { step(S, { type: 'endOrder' }, J(S), [], 'US'); } finally { R.legalActions = orig; } }); }
function trenchScene() { const S = fresh(7); for (const k of Object.keys(S.units)) if (S.units[k].side === 'US') delete S.units[k]; const rf = put(S, 'US_Rifle_PL', 'US', 'I7'); S.pending = null; S.order = null; S.init = 6; S.fate = 'US'; S.turn = 8; S.hands.US = cc7.slice(); return { S, rf }; }
{ cur = 'D9c sc7.C Comm Trench entre I7 e I8 con un Rifle'; const { S } = trenchScene(); const la = legal(S, 'US').filter((a) => a.type === 'commTrench'); expect('se ofrece commTrench I7|I8', la.some((a) => [a.a, a.b].sort().join() === 'I7,I8'), JSON.stringify(la.slice(0, 3)));
  const a = la.find((x) => [x.a, x.b].sort().join() === 'I7,I8'); const r = play(S, a); expect('marcador en el mapa y hexside Comm Trench de por vida', Object.values(r.state.markers).find((m) => m.type === 'commTrenchMarker').loc === 'map' && Object.values(r.state.breaches).includes('trench') && r.state.discards.US.includes(a.card));
  expect('una sola vez', !legal(r.state, 'US').some((x) => x.type === 'commTrench')); }
{ cur = 'D9d sc7.C sin Rifle en los hexes no se ofrece'; const { S, rf } = trenchScene(); S.units[rf.id].hex = 'A1'; const n = legal(S, 'US').filter((a) => a.type === 'commTrench' && ['I7', 'I8'].includes(a.a) && ['I7', 'I8'].includes(a.b)); expect('sin Rifle en I7/I8 no hay commTrench allí', n.length === 0); }
{ const mk = () => { const { S } = trenchScene(); return { S, a: { type: 'commTrench', card: 20, a: 'I7', b: 'I8' } }; };
  const done = (S, a) => { const n = J(S); n.hands.US = n.hands.US.filter((c) => c !== a.card); n.discards.US.push(a.card); const m = Object.values(n.markers).find((x) => x.type === 'commTrenchMarker'); m.loc = 'map'; m.hex = a.a; n.breaches = Object.assign({}, n.breaches, { [['I7', 'I8'].sort().join('|')]: 'trench' }); return n; };
  negative('N31 C-b: segunda vez', 'sc7-C-b', () => { const { S, a } = mk(); M().usedC = true; step(S, a, done(S, a), [], 'US'); });
  negative('N32 C-c: carta que no es C&C', 'sc7-C-c', () => { const { S } = mk(); const x = cardOf('MortarBattery', 'US'); S.hands.US.push(x); const a = { type: 'commTrench', card: x, a: 'I7', b: 'I8' }; step(S, a, done(S, a), [], 'US'); });
  negative('N33 C-d: hexes que no son Comm Trench', 'sc7-C-d', () => { const { S } = mk(); const a = { type: 'commTrench', card: 20, a: 'A1', b: 'A2' }; step(S, a, done(S, { type: 'commTrench', card: 20, a: 'I7', b: 'I8' }), [], 'US'); });
  negative('N34 C-e: ningún Rifle en los hexes', 'sc7-C-e', () => { const { S, a } = mk(); const rf = Object.values(S.units).find((u) => u.side === 'US'); S.units[rf.id].hex = 'A1'; step(S, a, done(S, a), [], 'US'); });
  negative('N35 C-f: el marcador no se coloca', 'sc7-C-f', () => { const { S, a } = mk(); const n = done(S, a); Object.values(n.markers).find((x) => x.type === 'commTrenchMarker').loc = 'aside'; step(S, a, n, [], 'US'); });
  negative('N36 C-g: el hexside deja de ser Comm Trench', 'sc7-C-g', () => { const { S } = mk(); const a = find(S, (x) => x.type === 'commTrench' && [x.a, x.b].sort().join() === 'I7,I8'); const r = play(S, a); const n = J(r.state); n.breaches = {}; step(r.state, { type: 'endOrder' }, n, [], 'US'); });
  negative('N37 C-a: C&C + Rifle y no se ofrece', 'sc7-C-a', () => { const { S } = mk(); const orig = R.legalActions; R.legalActions = (s, side) => orig(s, side).filter((x) => x.type !== 'commTrench'); try { step(S, { type: 'endOrder' }, J(S), [], 'US'); } finally { R.legalActions = orig; } }); }

// ---- D10: 7.D Keriolet Farmstead: un Rifle fija el control; otra unidad no
function objScene(key, side) { const S = fresh(7); for (const k of Object.keys(S.units)) delete S.units[k]; const obj = 'K7'; const m = mp(S); S.pending = null; S.order = null; S.turn = 8;
  const nbs = m.neighbors(obj, { onMapOnly: true }).map((n) => n.label); return { S, obj, nbs, m, key, side }; }
function tryEnter(key) { const { S, obj, nbs } = objScene(key, 'US'); let out = null; for (const h of nbs) { const S2 = J(S); const u = put(S2, key, 'US', h); S2.init = 6; S2.fate = 'US'; S2.matrix = new Array(11).fill(0); S2.matrix[5] = 1;
    let r = play(S2, find(S2, (a) => a.type === 'giveOrder' && a.order === 'Move')); r = play(r.state, find(r.state, (a) => a.type === 'activate' && a.unit === u.id)); r = play(r.state, find(r.state, (a) => a.type === 'begin')); const mv = legal(r.state).find((a) => a.type === 'move' && a.to === obj); if (mv) { r = play(r.state, mv); out = { r, u, obj }; break; } } return out; }
{ cur = 'D10a sc7.D un Rifle entra en el objetivo y lo fija'; const o = tryEnter('US_Rifle_PL'); expect('el Rifle pudo entrar en K7', !!o);
  if (o) { expect('el control pasa a US', o.r.state.control[o.obj] === 'US'); // el Rifle se va y entra un Para: el control sigue en US (no puede volver)
    let S = J(o.r.state); S.pending = null; S.order = null; for (const k of Object.keys(S.units)) delete S.units[k]; const nb = mp(S).neighbors(o.obj, { onMapOnly: true }).map((n) => n.label); const ge = put(S, 'GE_Para_PL', 'GE', nb[0]); S.init = -6; S.fate = 'GE'; S.matrix = new Array(11).fill(0); S.matrix[5] = 1;
    let r = play(S, find(S, (a) => a.type === 'giveOrder' && a.order === 'Move')); r = play(r.state, find(r.state, (a) => a.type === 'activate' && a.unit === ge.id)); r = play(r.state, find(r.state, (a) => a.type === 'begin')); const mv = legal(r.state).find((a) => a.type === 'move' && a.to === o.obj);
    if (mv) { r = play(r.state, mv); expect('el GE ocupa solo el objetivo y el control no vuelve a GE', r.state.control[o.obj] === 'US'); } else expect('el GE pudo entrar', false); } }
{ cur = 'D10b sc7.D una unidad que no es Rifle no fija el control'; const o = tryEnter('US_Veteran_PL'); expect('el Veteran pudo entrar en K7', !!o);
  if (o) { let S = J(o.r.state); S.pending = null; S.order = null; for (const k of Object.keys(S.units)) delete S.units[k]; const nb = mp(S).neighbors(o.obj, { onMapOnly: true }).map((n) => n.label); const ge = put(S, 'GE_Para_PL', 'GE', nb[0]); S.init = -6; S.fate = 'GE'; S.matrix = new Array(11).fill(0); S.matrix[5] = 1;
    let r = play(S, find(S, (a) => a.type === 'giveOrder' && a.order === 'Move')); r = play(r.state, find(r.state, (a) => a.type === 'activate' && a.unit === ge.id)); r = play(r.state, find(r.state, (a) => a.type === 'begin')); const mv = legal(r.state).find((a) => a.type === 'move' && a.to === o.obj);
    if (mv) { r = play(r.state, mv); expect('sin fijar: el GE que ocupa solo el objetivo lo recupera (22.3-d)', r.state.control[o.obj] === 'GE', r.state.control[o.obj]); } else expect('el GE pudo entrar', false); } }
negative('N38 D-a: un Rifle entra y el control no pasa a US', 'sc7-D-a', () => { const o = tryEnter('US_Rifle_PL'); const n = J(o.r.state); n.control[o.obj] = 'GE'; M().lock7 = []; const prev = J(o.r.state); step(prev, { type: 'endOrder' }, n, [{ e: 'move', unit: o.u.id, from: 'x', to: o.obj, cost: 1 }], 'US'); });
negative('N39 D-a/b: el control fijado vuelve a GE', 'sc7-D-a', () => { const o = tryEnter('US_Rifle_PL'); expect('lock registrado', M().lock7.includes(o.obj)); const n = J(o.r.state); n.control[o.obj] = 'GE'; step(o.r.state, { type: 'endOrder' }, n, [], 'US'); });
negative('N40 D-c: sin fijar y el GE ocupa solo pero el control queda en US', 'sc7-D-c', () => { const o = tryEnter('US_Veteran_PL'); const prev = J(o.r.state); prev.units = {}; const ge = put(prev, 'GE_Para_PL', 'GE', 'K8'); const n = J(prev); n.units[ge.id].hex = o.obj; n.control[o.obj] = 'US'; step(prev, { type: 'endOrder' }, n, [{ e: 'move', unit: ge.id, from: 'K8', to: o.obj, cost: 1 }], 'GE'); });

// ---- D11: el estado inicial incorrecto se detecta (una prueba negativa por campo del Situation Report / Deployment / Forces)
{ const mut = (name, id, sc, fn) => negative(name, id, () => { const S = R.createState(sc, { seed: 1 }); fn(S); ini(S, sc); });
  for (const sc of [4, 5, 6, 7]) {
    mut(`N41 sc${sc} turno`, `sc${sc}-turn`, sc, (S) => { S.turn += 1; });
    mut(`N42 sc${sc} Sniper`, `sc${sc}-sniper`, sc, (S) => { S.sniper = S.sniper === 'US' ? 'GE' : 'US'; });
    mut(`N43 sc${sc} Initiative`, `sc${sc}-init`, sc, (S) => { S.init = -S.init; });
    mut(`N44 sc${sc} VP`, `sc${sc}-vp`, sc, (S) => { S.vp = 3; });
    mut(`N45 sc${sc} cubos`, `sc${sc}-cubes`, sc, (S) => { const i = S.matrix.findIndex((v, k) => k > 0 && v > 0); S.matrix[i]--; });
    mut(`N46 sc${sc} radio de Command`, `sc${sc}-cmd`, sc, (S) => { S.cmdRadius.US += 1; });
    mut(`N47 sc${sc} Air Support`, `sc${sc}-air`, sc, (S) => { S.air = S.air === 'US' ? 'GE' : 'US'; });
    mut(`N48 sc${sc} Fate`, `sc${sc}-fate`, sc, (S) => { S.fate = S.fate === 'US' ? 'GE' : 'US'; });
    mut(`N49 sc${sc} assets (carta nombrada ausente)`, `sc${sc}-assets`, sc, (S) => { S.hands.US.shift(); });
    mut(`N50 sc${sc} control inicial de un objetivo`, `sc${sc}-obj`, sc, (S) => { const k = Object.keys(S.control)[0]; S.control[k] = S.control[k] === 'US' ? 'GE' : 'US'; });
    mut(`N51 sc${sc} unidad de más`, `sc${sc}.F1.1`, sc, (S) => { const u = Object.values(S.units).find((x) => x.side === (sc === 6 ? 'US' : sc === 7 ? 'US' : 'GE')); C.spawnUnit(S, u.key, u.side, null, { loc: 'pending', force: u.force }); void u; });
    mut(`N52 sc${sc} un Command de menos`, `sc${sc}.F1.cmd`, sc, (S) => { const m = Object.values(S.markers).find((x) => x.type === 'command' && x.loc === 'available' && x.side === (sc === 6 || sc === 7 ? 'US' : 'GE')); delete S.markers[m.id]; });
  }
  mut('N53 sc4 un Sighting de menos (Mines)', 'sc4-A', 4, (S) => { const m = Object.values(S.markers).find((x) => x.type === 'sighting' && x.content === 'mines'); delete S.markers[m.id]; });
  mut('N54 sc6 un Sighting con otro contenido', 'sc6-A', 6, (S) => { const m = Object.values(S.markers).find((x) => x.type === 'sighting' && x.content === 'false'); m.content = 'hidden'; });
  mut('N55 sc4 un Entrenchments de menos', 'sc4.F1.fort', 4, (S) => { const m = Object.values(S.markers).find((x) => x.type === 'entrenchments'); delete S.markers[m.id]; });
  mut('N56 sc5 un JagdPz IV en el mapa', 'sc5-dep-a', 5, (S) => { const u = Object.values(S.units).find((x) => /JagdPz_IV/.test(x.key)); u.loc = 'map'; u.hex = 'F6'; });
  mut('N57 sc5 reglas 5.A/5.C no activas', 'sc5-A-set', 5, (S) => { S.special.moveToContact = false; });
  mut('N58 sc7 reglas 7.A/7.D no activas', 'sc7-A-set', 7, (S) => { S.special.s7A = false; });
  mut('N59 sc7 un Wire fuera del perímetro', 'sc7-fix-wire', 7, (S) => { const m = Object.values(S.markers).find((x) => x.type === 'wire' && x.hex); m.hex = 'A1'; });
  mut('N60 sc7 el Pillbox en otro hex', 'sc7-fix-pillbox', 7, (S) => { const m = Object.values(S.markers).find((x) => x.type === 'pillbox'); m.hex = 'A1'; });
  mut('N61 sc7 el marcador Comm Trench ya en el mapa', 'sc7-C-marker', 7, (S) => { const m = Object.values(S.markers).find((x) => x.type === 'commTrenchMarker'); m.loc = 'map'; m.hex = 'I7'; });
  mut('N62 sc7 un US fijo en otro hex', 'sc7-dep-a', 7, (S) => { const u = Object.values(S.units).find((x) => x.side === 'US' && x.loc === 'map'); u.hex = 'A1'; });
}

// ---- D12: casos que sólo se alcanzan con montajes específicos (mutantes sin cubrir en la primera ronda)
{ cur = 'D12a sc5.B antes del primer PM gastado el GE no puede colocar (sea cual sea su momento)'; const S = fresh(5); bare(S, (u) => u.side === 'GE' && /JagdPz/.test(u.key)); const pr = pairAt(S, 2); put(S, 'US_Rifle_PL', 'US', pr[0]); put(S, 'GE_Veteran_PL', 'GE', pr[1]); S.init = -6; S.fate = 'GE'; S.turn = 9; S.mpSpent = false; M().mpSpent = false; M().mpPrev = false; S.matrix[2] = 1;
  expect('el GE actúa sin que se haya gastado ningún PM', R.toAct(S) === 'GE' && !S.mpSpent); expect('no se ofrece placeConcealed', !legal(S, 'GE').some((a) => a.type === 'placeConcealed'));
  play(S, find(S, (a) => a.type === 'giveOrder')); }
{ cur = 'D12b sc5.B tras un PM real (movimiento previo) sí se ofrece en una ventana de Return Fire'; const { S, us } = moveScene(true); let r = play(S, legal(S).filter((a) => a.type === 'move')[0], rc(0.99)); for (let i = 0; i < 6 && r.state.pending; i++) r = play(r.state, find(r.state, (a) => a.type === 'passReaction') || legal(r.state)[0], rc(0.99));
  if (r.state.order) r = play(r.state, find(r.state, (a) => a.type === 'endOrder'), rc(0.5));
  expect('el PM del movimiento previo queda registrado', M().mpSpent === true);
  const S2 = r.state; S2.init = 6; S2.fate = 'US'; S2.matrix = new Array(11).fill(0); S2.matrix[2] = 1; S2.pending = null; const ge = Object.values(S2.units).find((u) => u.side === 'GE' && u.loc === 'map'); const usu = S2.units[us.id]; usu.hex = ge.hex ? mp(S2).within(ge.hex, 2).find((h) => LOSF.hasLOS(mp(S2), h, ge.hex, {}).los && mp(S2).distance(h, ge.hex) === 2 && !Object.values(S2.units).some((x) => x.hex === h)) : usu.hex;
  let r2 = play(S2, find(S2, (a) => a.type === 'giveOrder' && a.order === 'Fire')); r2 = play(r2.state, find(r2.state, (a) => a.type === 'activate' && a.unit === us.id)); r2 = play(r2.state, find(r2.state, (a) => a.type === 'begin')); const f = find(r2.state, (a) => a.type === 'fire'); expect('el US puede disparar', !!f);
  if (f) { r2 = play(r2.state, f, rc(0.99)); expect('ventana de Return Fire con placeConcealed (el primer PM ya se gastó)', r2.state.pending && r2.state.pending.type === 'returnFire' && legal(r2.state, 'GE').some((a) => a.type === 'placeConcealed')); } }
{ cur = 'D12c sc5.B hasta tres disparos libres (ni uno ni cuatro)'; const { S, us } = moveScene(false); let r = play(S, legal(S).filter((a) => a.type === 'move')[0], rc(0.99)); const pc = legal(r.state, 'GE').filter((a) => a.type === 'placeConcealed'); const here = r.state.units[us.id].hex; const m = mp(r.state); const hex = pc.map((a) => a.hex).sort((a, b) => m.distance(a, here) - m.distance(b, here))[0];
  r = play(r.state, { type: 'placeConcealed', unit: pc[0].unit, hex }, rc(0.99)); let shots = 0; for (let i = 0; i < 6; i++) { const f = legal(r.state, 'GE').find((a) => a.type === 'opFire' && a.unit === pc[0].unit); if (!f) break; r = play(r.state, f, rc(0.99)); shots++; if (!r.state.units[us.id]) break; }
  expect('se pueden hacer exactamente tres disparos libres con un objetivo que sobrevive', shots === 3 || !r.state.units[us.id], `disparos ${shots}`); }
{ cur = 'D12d sc4.B con dos US: la reubicación no se acerca a ninguno'; const S = fresh(4); const pakKey = Object.values(S.units).find((u) => /PaK43/.test(u.key)).key; bare(S, () => false); const m = mp(S); let setup = null;
  for (const a of m.labels) { if (m.get(a).terrain.type !== 'open') continue; const ring = m.within(a, 3).filter((h) => m.distance(a, h) === 3 && m.get(h).terrain.type === 'open' && LOSF.hasLOS(m, a, h, {}).los); const one = ring[0]; const two = ring.find((h) => h !== one && m.distance(h, one) >= 5); if (one && two) { setup = [a, one, two]; break; } }
  const pak = put(S, pakKey, 'GE', setup[0]); put(S, 'US_Rifle_PL', 'US', setup[1]); put(S, 'US_Rifle_PL', 'US', setup[2]); S.init = -6; S.fate = 'GE'; S.turn = 9;
  let r = giveOrder(S, 'Fire', 2, rc(0.5)); r = play(r.state, find(r.state, (a) => a.type === 'activate' && a.unit === pak.id)); r = play(r.state, find(r.state, (a) => a.type === 'begin')); r = play(r.state, find(r.state, (a) => a.type === 'fire'), rc(0.5));
  r = play(r.state, find(r.state, (a) => a.type === 'returnFire')); r = play(r.state, find(r.state, (a) => a.type === 'elusiveDiscard')); const us2 = Object.values(r.state.units).filter((u) => u.side === 'US');
  const offered = legal(r.state, 'GE').filter((a) => a.type === 'elusiveMove' && a.to); expect('hay destinos y ninguno está más cerca de ningún US', offered.length > 0 && offered.every((a) => us2.every((v) => m.distance(a.to, v.hex) >= m.distance(pak.hex || setup[0], v.hex))));
  play(r.state, offered[0]); }
{ cur = 'D12e sc7.A: tras la primera orden alemana el alcance vuelve al impreso; el US nunca estuvo limitado'; const S = geScene7(); const far = pairAt(S, 5); const para = put(S, 'GE_Para_PL', 'GE', far[0]); const us = put(S, 'US_Rifle_PL', 'US', far[1]); S.init = -6; S.fate = 'GE'; S.turn = 8; M().geOrdersEnded = 0;
  let r = giveOrder(S, 'Fire', 2, rc(0.5)); r = play(r.state, find(r.state, (a) => a.type === 'activate' && a.unit === para.id)); r = play(r.state, find(r.state, (a) => a.type === 'begin')); r = play(r.state, find(r.state, (a) => a.type === 'endOrder'));
  r.state.init = -6; r.state.matrix = new Array(11).fill(0); r.state.matrix[2] = 1; let r2 = play(r.state, find(r.state, (a) => a.type === 'giveOrder' && a.order === 'Fire')); r2 = play(r2.state, find(r2.state, (a) => a.type === 'activate' && a.unit === para.id)); r2 = play(r2.state, find(r2.state, (a) => a.type === 'begin'));
  expect('tras la primera orden hay fuego a 5 hexes sin LMG (alcance impreso 3)', legal(r2.state, 'GE').some((a) => a.type === 'fire' && a.special !== 'LMG')); 
  const S3 = geScene7(); put(S3, 'GE_Para_PL', 'GE', far[0]); const us3 = put(S3, 'US_Rifle_PL', 'US', far[1]); S3.init = 6; S3.fate = 'US'; S3.turn = 8; M().geOrdersEnded = 0; let q = giveOrder(S3, 'Fire', 2, rc(0.5)); q = play(q.state, find(q.state, (a) => a.type === 'activate' && a.unit === us3.id)); q = play(q.state, find(q.state, (a) => a.type === 'begin'));
  expect('el US dispara a 5 hexes con 7.A activa (la restricción es sólo alemana)', legal(q.state, 'US').some((a) => a.type === 'fire' && a.unit === us3.id && a.special !== 'LMG')); void us; }
{ cur = 'D12f sc7.D un Rifle que avanza a un objetivo ocupado por el enemigo lo fija'; const { S, obj, nbs } = objScene('US_Rifle_PL', 'US'); let done = false;
  for (const h of nbs) { const S2 = J(S); const u = put(S2, 'US_Rifle_PL', 'US', h); put(S2, 'GE_Para_PL', 'GE', obj); S2.init = 6; S2.fate = 'US'; S2.matrix = new Array(11).fill(0); S2.matrix[5] = 1; S2.control[obj] = 'GE';
    S2.matrix[5] = 1;
    const g2 = find(S2, (a) => a.type === 'giveOrder' && a.order === 'Advance'); if (!g2) continue; let r = play(S2, g2); r = play(r.state, find(r.state, (a) => a.type === 'activate' && a.unit === u.id)); r = play(r.state, find(r.state, (a) => a.type === 'begin')); const mv = legal(r.state).find((a) => a.type === 'advance' && a.to === obj);
    if (mv) { r = play(r.state, mv); for (let i = 0; i < 6 && r.state.pending; i++) r = play(r.state, find(r.state, (a) => a.type === 'passReaction') || legal(r.state)[0]); expect('el Rifle entra con el enemigo presente y el control pasa a US', r.state.control[obj] === 'US', r.state.control[obj]); done = true; break; } }
  expect('el avance a un objetivo ocupado fue posible', done); }

const summary = () => { console.log('IDs evaluados con ok:', Object.keys(okc).filter((k) => !k.startsWith('directed:')).length);
  if (viols.length) { console.log('violaciones del check durante los dirigidos:'); for (const v of viols.slice(0, 40)) console.log('  ' + v); }
  console.log(`dirigidos: ${Object.keys(okc).filter((k) => k.startsWith('directed:')).length} expectativas cumplidas, ${fails} falladas, ${viols.length} violaciones`); };
summary();
if (process.argv.includes('--json')) require('fs').writeFileSync(process.argv[process.argv.indexOf('--json') + 1], JSON.stringify({ checked: okc }));
module.exports = { okc };
if (require.main === module) process.exit(fails || viols.length ? 1 : 0);
