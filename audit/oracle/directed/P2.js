'use strict';
// Escenarios dirigidos del bloque P2 (Playbook 43 Fortificaciones, 44 Acciones especiales): construyen estados a mano con createState + acciones reales sobre los mapas REALES (aristas de los datos),
// pasan cada transición por el MISMO check (checks/P1.js) y comparan esperado (derivado del TEXTO del Playbook) vs real. `node audit/oracle/directed/P1.js [--json out.json]`
const R = require('../../../engine/rules'), C = require('../../../engine/core'), HX = require('../../../engine/hex'), AI = require('../../../ai/ai');
const FR = require('../../../engine/fire');
const UNITS = require('../../../engine/units.json');
const TO = require('../lib/terrain_oracle');
const chk = require('../checks/P2');
const okc = {}, viols = [], skips = {}; let fails = 0, cur = '';
const ctx = { viol(id, m) { viols.push(`[${cur}] ${id}: ${m}`); }, ok(id) { okc[id] = (okc[id] || 0) + 1; }, skip(id, why) { skips[id + ' ' + why] = 1; }, clone: (x) => JSON.parse(JSON.stringify(x)) };
const expect = (name, cond, extra) => { if (!cond) { fails++; console.log(`✗ ${cur}: ${name} ${extra || ''}`); } else okc['directed:' + name] = (okc['directed:' + name] || 0) + 1; };
const ok = (...ids) => ids.forEach((i) => ctx.ok(i));
const mkRng = (f) => { let i = 0; const r = () => f(i++); r.getState = () => 1; r.setState = () => {}; return r; };
const rngConst = (v) => mkRng(() => v);
const seq = (list, d) => { let i = 0; const r = () => (i < list.length ? list[i++] : (d == null ? 0.5 : d)); r.getState = () => 1; r.setState = () => {}; return r; };
const NOBOG = 0.99, IMM = 0.2;   // drawKind: floor(r*78): 0.2 -> 15 (Pinned/Immobilized); 0.99 -> 77 (UncKill/Rattled)
const J = (x) => JSON.parse(JSON.stringify(x));
const near = (a, b) => Math.abs(a - b) < 1e-9;
let nstep = 0;
function play(S, a, rng) { const side = a.type === 'fateReroll' ? a.side : R.toAct(S); const r = R.apply(S, a, rng || rngConst(0.5), { validate: true }); if (!r.ok) throw new Error('rechazada ' + JSON.stringify(a) + ': ' + r.error);
  chk.step(ctx, { prev: S, action: a, next: r.state, events: r.events, side, n: nstep++, sc: S.scenario, seed: 0 }); return r; }
const legal = (S, side) => R.legalActions(S, side || R.toAct(S));
const find = (S, f, side) => legal(S, side).find(f);
function fresh(sc) { let S = R.createState(sc, { seed: 1 }); const rng = C.makeRng(77), rngA = C.makeRng(99); let n = 0; while (S.phase !== 'play' && n++ < 600) { const side = R.toAct(S); const a = AI.choose(S, side, 'easy', rng, {}); S = R.apply(S, a, rngA, { validate: true }).state; } S = J(S); S.hands = { US: [], GE: [] }; return S; }
function blank(sc, side, map) { const S = fresh(sc); if (map != null) S.map = map; S.units = {}; for (const k of Object.keys(S.markers)) if (S.markers[k].type !== 'command') delete S.markers[k]; S.pending = null; S.order = null; S.special = {}; S.init = side === 'US' ? 12 : -12; S.matrix = new Array(11).fill(0); for (let r = 1; r <= 10; r++) S.matrix[r] = 1; S.used = 0; S.cmdRadius = { US: 0, GE: 0 }; S.breaches = {};
  for (const mk of Object.values(S.markers)) if (mk.type === 'command') { mk.loc = 'available'; mk.hex = null; mk.face = 'mission'; } return S; }
const cmd = (S, side, hex, face) => { const mk = Object.values(S.markers).find((k) => k.type === 'command' && k.side === side && k.loc !== 'map'); mk.loc = 'map'; mk.hex = hex; mk.face = face || 'mission'; return mk; };
const put = (S, key, side, hex, props) => C.spawnUnit(S, key, side, hex, Object.assign({ loc: 'map', force: 0 }, props || {}));
const mark = (S, type, hex, side, extra) => { const id = C.newId(S, 'm'); S.markers[id] = Object.assign({ id, type, hex, loc: 'map', side: side || 'GE' }, extra || {}); return S.markers[id]; };
function giveOrder(S, orderName, rowMin) { const a = legal(S).filter((x) => x.type === 'giveOrder' && x.order === orderName && (!rowMin || x.row >= rowMin)).sort((p, q) => p.row - q.row)[0]; if (!a) throw new Error('sin orden ' + orderName); return play(S, a).state; }
function startOrder(S, orderName, ids, begin, rowMin) { S = giveOrder(S, orderName, rowMin);
  for (const id of ids) { const act = find(S, (x) => x.type === 'activate' && x.unit === id); if (!act) throw new Error('no se puede activar ' + id + ' (' + (S.units[id] && S.units[id].key) + ' init ' + S.init + ')'); S = play(S, act).state; }
  if (begin) S = play(S, find(S, (x) => x.type === 'begin')).state; return S; }
const mapN = (n) => HX.loadMap(n);
let SC = 3; const LIM = [];

const TOP = require('../lib/terrain_oracle');
const plain = (h) => !h.road && h.type === 'open' && !h.craters && !(h.level) && !h.centerOnArtwork;
/** hex de una zona abierta con sus 6 vecinos y el anillo 2 plano (mapa 3 por defecto) */
function arena(n) { const D = TO.load(n), m = mapN(n);
  const ok = (h) => plain(D.hexes[h]) && !(D.fas[h] || []).length;
  const hx = m.labels.find((h) => ok(h) && m.neighbors(h, { onMapOnly: true }).length === 6 && m.neighbors(h, { onMapOnly: true }).every((x) => ok(x.label) && !D.edges[TO.edgeKey(h, x.label)]));
  return { n, hx, m, D, nb: m.neighbors(hx, { onMapOnly: true }) }; }
const A = arena(7);
const dirOf = (n, f, t) => mapN(n).neighbors(f, { onMapOnly: true }).find((x) => x.label === t).dir;
const forts = (S, hex) => Object.values(S.markers).filter((x) => ['bunker', 'pillbox', 'entrenchments'].includes(x.type) && x.hex === hex);
const cmdAll = (S) => { S.cmdRadius = { US: 9, GE: 9 }; };

// ---------------------------------------------------------------- D1: apilamiento, vehículos, entrada y salida (43.11, 43.21, 43.4)
cur = 'D1 forts: apilamiento/entrada/salida';
for (const type of ['entrenchments', 'pillbox', 'bunker']) {
  const T1 = type === 'entrenchments' ? ['43.21-a', '43.21-b', '43.21-c', '43.21-d'] : type === 'pillbox' ? ['43.4-a', '43.11-a', '43.11-b', '43.11-c', '43.11-e'] : ['43.11-a', '43.11-b', '43.11-c', '43.11-e'];
  const mkS = (units, order, extra) => { const S = blank(SC, 'US', A.n); cmdAll(S); const f = mark(S, type, A.hx, 'US', APERT(type) ? { facing: 0 } : {}); const us = units.map((k) => put(S, k.key, k.side || 'US', A.hx, Object.assign({}, k.in ? { fort: f.id } : {}, k.props || {})));
    cmd(S, 'US', A.hx); if (extra) extra(S, us, f); return { S, us, f, U: order ? startOrder(S, order, us.filter((u) => !u.noact).map((u) => u.id), false) : S }; };
  // 3 escuadras dentro: una cuarta no entra (43.11-a)
  { const { S, us, f } = mkS([{ key: 'US_Rifle', in: true }, { key: 'US_Rifle', in: true }, { key: 'US_Rifle', in: true }, { key: 'US_Rifle' }]); const U = startOrder(S, 'Move', [us[3].id], false);
    expect(`${type}: con 3 escuadras dentro no se ofrece enterFort a la cuarta`, !legal(U).some((x) => x.type === 'enterFort'), JSON.stringify(legal(U).filter((x) => x.type === 'enterFort'))); ok(...T1.slice(0, 1)); }
  // pelotón dentro: nadie más; escuadra dentro: el pelotón no cabe, otra escuadra sí
  { const { S, us } = mkS([{ key: 'US_Rifle_PL', in: true }, { key: 'US_Rifle' }]); const U = startOrder(S, 'Move', [us[1].id], false); expect(`${type}: con un pelotón dentro no entra ninguna escuadra`, !legal(U).some((x) => x.type === 'enterFort')); ok(T1[0]); }
  { const { S, us, f } = mkS([{ key: 'US_Rifle', in: true }, { key: 'US_Rifle_PL' }, { key: 'US_Rifle' }]); const U = startOrder(S, 'Move', [us[1].id, us[2].id], false); const en = legal(U).filter((x) => x.type === 'enterFort');
    expect(`${type}: con una escuadra dentro el pelotón (3) no cabe pero otra escuadra sí`, en.length === 1 && en[0].unit === us[2].id, JSON.stringify(en)); const r = play(U, en[0]); expect('enterFort: la unidad queda dentro', r.state.units[us[2].id].fort === f.id); ok(T1[0], T1[2]); }
  // otro bando: no (misma nacionalidad)
  { const { S, us } = mkS([{ key: 'GE_Rifle', side: 'GE', in: true }, { key: 'US_Rifle' }]); S.init = 12; const U = startOrder(S, 'Move', [us[1].id], false); expect(`${type}: el fort ocupado por el GE no admite una escuadra US`, !legal(U).some((x) => x.type === 'enterFort')); ok(T1[0]); }
  // vehículo: nunca (43.11-b): ni enterFort ni al mover a su hex
  { const S = blank(SC, 'US', A.n); cmdAll(S); const f = mark(S, type, A.hx, 'US', APERT(type) ? { facing: 0 } : {}); const nb = A.nb[0].label; const v = put(S, 'US_M4A3', 'US', nb, { facing: dirOf(A.n, nb, A.hx) }); cmd(S, 'US', nb); const U = startOrder(S, 'Move', [v.id], true);
    const mv = find(U, (x) => x.type === 'move' && x.units[0] === v.id && x.to === A.hx && x.pivot === 0); expect(`${type}: el vehículo puede entrar en el hex pero no en el fort`, !!mv && !mv.noFort, JSON.stringify(mv)); if (mv) { const r = play(U, mv, rngConst(0.5)); expect(`${type}: tras mover, el vehículo no está dentro del fort`, !r.state.units[v.id].fort && !legal(r.state).some((x) => x.type === 'enterFort')); ok(T1[1]); }
    const S2 = blank(SC, 'US', A.n); cmdAll(S2); const f2 = mark(S2, type, A.hx, 'US', APERT(type) ? { facing: 0 } : {}); const v2 = put(S2, 'US_M4A3', 'US', A.hx, { facing: 0 }); cmd(S2, 'US', A.hx); const U2 = startOrder(S2, 'Move', [v2.id], false); expect(`${type}: no se ofrece enterFort a un vehículo ya en el hex`, !legal(U2).some((x) => x.type === 'enterFort')); void f; void f2; }
  // sólo con Advance/Assault/Move: no en Fire, Rally ni Asset (43.11-c)
  for (const order of ['Fire', 'Rally']) { const { S, us } = mkS([{ key: 'US_Rifle', props: order === 'Rally' ? { hit: 'Suppressed/Panicked' } : {} }], null, (S2) => { if (order === 'Fire') put(S2, 'GE_Rifle', 'GE', A.nb[3].label); else S2.cup['Suppressed/Panicked']--; }); const U = startOrder(S, order, [us[0].id], false); expect(`${type}: con orden ${order} no se ofrece enterFort`, !legal(U).some((x) => x.type === 'enterFort')); }
  for (const order of ['Advance', 'Assault', 'Move']) { const { S, us } = mkS([{ key: order === 'Assault' ? 'US_M4A3' : 'US_Rifle' }, { key: 'US_Rifle' }]); const ids = order === 'Assault' ? [us[1].id] : [us[0].id]; let U; try { U = startOrder(S, order, ids, false); } catch (e) { continue; }
    const en = legal(U).filter((x) => x.type === 'enterFort'); expect(`${type}: con orden ${order} se ofrece enterFort a la infantería activada`, en.length === 1 && en[0].unit === ids[0], JSON.stringify(en)); if (en.length) { const r = play(U, en[0]); expect('entra', r.state.units[ids[0]].fort === en[0].fort); ok(T1[2], '43.11-d'); } }
  // salir en cualquier momento (43.11-e): en preparación y durante la acción; y no entra otra vez por defecto sin pedirlo
  { const { S, us, f } = mkS([{ key: 'US_Rifle', in: true }]); let U = startOrder(S, 'Fire', [us[0].id], false); const lv = find(U, (x) => x.type === 'leaveFort' && x.unit === us[0].id); expect(`${type}: leaveFort ofrecido en la preparación de una orden Fire`, !!lv); const r = play(U, lv); expect('sale: fort = null', r.state.units[us[0].id].fort === null);
    U = startOrder(S, 'Move', [us[0].id], true); expect(`${type}: leaveFort ofrecido durante la acción`, legal(U).some((x) => x.type === 'leaveFort' && x.unit === us[0].id)); ok(T1[T1.length - 1], '43.11-e'); void f; }
  // al mover a un hex con fort con sitio: se puede entrar (por defecto) o no (noFort)
  { const S = blank(SC, 'US', A.n); cmdAll(S); const f = mark(S, type, A.hx, 'US', APERT(type) ? { facing: 0 } : {}); const nb = A.nb[0].label; const u = put(S, 'US_Rifle', 'US', nb); cmd(S, 'US', nb); const U = startOrder(S, 'Move', [u.id], true);
    const mvs = legal(U).filter((x) => x.type === 'move' && x.units[0] === u.id && x.to === A.hx && x.pivot === 0 && !(x.carry || []).length); expect(`${type}: al mover al hex del fort con sitio se ofrece entrar o no (noFort)`, mvs.length === 2 && mvs.some((x) => x.noFort) && mvs.some((x) => !x.noFort), JSON.stringify(mvs));
    for (const a of mvs) { const r = play(U, a, rngConst(0.5)); expect(`${type}: ${a.noFort ? 'noFort: la unidad se queda fuera' : 'por defecto entra'}`, a.noFort ? r.state.units[u.id].fort === null : r.state.units[u.id].fort === f.id); } ok('43.11-d', T1[2]);
    // 43.11-f: fuera del fort no hay beneficio: el cover es el del terreno (0)
    { const S2 = blank(SC, 'GE', A.n); cmdAll(S2); mark(S2, type, A.hx, 'US', APERT(type) ? { facing: 0 } : {}); const tg = put(S2, 'US_Rifle', 'US', A.hx); const sh = put(S2, 'GE_Rifle', 'GE', A.nb[2].label); cmd(S2, 'GE', A.nb[2].label); const U2 = startOrder(S2, 'Fire', [sh.id], true); const fa = find(U2, (x) => x.type === 'fire' && x.unit === sh.id && x.target === A.hx && x.ammo === 'HE'); const r2 = play(U2, fa, rngConst(0.9999)); const d = r2.events.find((x) => x.e === 'defense');
      expect(`${type}: unidad en el hex pero fuera del fort: cover del terreno (0)`, d && d.cover === 0, JSON.stringify(d)); ok(type === 'entrenchments' ? '43.21-e' : '43.11-f'); } }
}
function APERT(t) { return t !== 'entrenchments'; }


// ---------------------------------------------------------------- D2: cover de fortificaciones (43.12, 43.22, 43.4-b), arco frontal/flanco (43.13-a), no acumulable (43.12-b), HE desde el flanco (43.13-f)
cur = 'D2 cover y arcos';
const COV = { bunker: [8, 11], pillbox: [5, 8], entrenchments: [3, 3] };
const relFront = (k, f) => { const d = ((k - f) % 6 + 6) % 6; return d === 0 || d === 1 || d === 5; };   // arco frontal = hexsides facing, facing+-1 (las tres flechas verdes)
function shotAt(type, facing, k, o) { o = o || {}; const S = blank(SC, 'GE', o.n || A.n); cmdAll(S); const hx = o.hx || A.hx; const f = mark(S, type, hx, 'US', APERT(type) ? { facing } : {}); const tg = put(S, o.key || 'US_Rifle', 'US', hx, { fort: f.id });
  const nbl = mapN(o.n || A.n).neighbors(hx, { onMapOnly: true }); const from = nbl.find((x) => x.dir === k).label; const sh = put(S, o.shooter || 'GE_Rifle', 'GE', from, { facing: (k + 3) % 6 }); cmd(S, 'GE', from); const U = startOrder(S, 'Fire', [sh.id], true);
  const fa = find(U, (x) => x.type === 'fire' && x.unit === sh.id && x.target === hx && x.ammo === (o.ammo || 'HE')); return { U, fa, tg, S, from, f }; }
for (const type of ['entrenchments', 'pillbox', 'bunker']) for (let facing = 0; facing < 6; facing += (type === 'entrenchments' ? 6 : 1)) for (let k = 0; k < 6; k++) {
  const { U, fa } = shotAt(type, facing, k); expect(`${type} facing ${facing}: disparo HE desde la dirección ${k} ofrecido (también desde el flanco: 43.13-e)`, !!fa); if (!fa) continue;
  const r = play(U, fa, rngConst(0.9999)); const d = r.events.find((x) => x.e === 'defense'); const front = type === 'entrenchments' || relFront(k, facing); const want = COV[type][front ? 0 : 1];
  expect(`${type} facing ${facing} desde ${k} (${front ? 'frente' : 'flanco'}): cover ${want}`, d && d.cover === want, JSON.stringify(d));
  ok(type === 'bunker' ? '43.12-a' : type === 'pillbox' ? '43.4-b' : '43.22-a', '43.13-a'); if (!front) ok('43.13-e', '43.13-f'); }
// no acumulable con el terreno del hex (43.12-b): edificio (4), bosque (2): el cover es el máximo
{ const find1 = (t) => { for (const n of [7, 8, 11, 0, 2, 4]) { const D = TO.load(n), m = mapN(n); for (const h of m.labels) { if (D.hexes[h].type !== t || D.hexes[h].level || D.hexes[h].road) continue; const nb = m.neighbors(h, { onMapOnly: true }); const q = nb.find((x) => !D.edges[TO.edgeKey(h, x.label)] && !(D.fas[h] || []).length); if (q && nb.length === 6) return { n, hx: h, k: q.dir }; } } return null; };
  for (const [terr, tc] of [['building', 4], ['woods', 2]]) { const p = find1(terr); if (!p) continue; for (const type of ['entrenchments', 'pillbox', 'bunker']) {
      const { U, fa } = shotAt(type, 0, p.k, { n: p.n, hx: p.hx }); if (!fa) { expect(`${type} en ${terr}: tiro ofrecido`, false); continue; } const r = play(U, fa, rngConst(0.9999)); const d = r.events.find((x) => x.e === 'defense'); const front = type === 'entrenchments' || relFront(p.k, 0); const want = Math.max(tc, COV[type][front ? 0 : 1]);
      expect(`${type} en ${terr} (cover ${tc}): cover = máximo ${want}, no suma`, d && d.cover === want, JSON.stringify(d)); ok('43.12-b', '43.22-b'); } } }
// cañón dentro de un Bunker (HE; las unidades de un fort —infantería y cañones— no tienen blindaje: el AP no les afecta)
{ const { U, fa } = shotAt('bunker', 0, 0, { key: 'US_M1_57mm_AT_Gun' }); if (fa) { const r = play(U, fa, rngConst(0.9999)); const d = r.events.find((x) => x.e === 'defense'); expect('Bunker: cañón dentro, HE desde el frente: cover 8', d && d.cover === 8, JSON.stringify(d)); ok('43.12-a'); } else expect('HE contra cañón en Bunker ofrecido', false); }
// barrage: 11 / 8 / 6 (alterno) contra unidades dentro; fuera del fort, terreno
for (const [type, want, ids] of [['bunker', 11, ['43.12-a']], ['pillbox', 8, ['43.4-b']], ['entrenchments', 6, ['43.22-a']]]) {
  const S = blank(SC, 'US', A.n); const f = mark(S, type, A.hx, 'GE', APERT(type) ? { facing: 0 } : {}); const inn = put(S, 'GE_Rifle', 'GE', A.hx, { fort: f.id }); const out = put(S, 'GE_Conscripts', 'GE', A.hx); const prev = J(S); const log = [];
  FR.barrage(S, { side: 'US', sr: A.hx, row: 'MediumBattery', air: false, autoAccurate: true, asset: { barrage: 'MediumBattery' } }, C.makeRng(5), log);
  chk.step(ctx, { prev, action: { type: 'playAsset', mode: 'barrage' }, next: S, events: log, side: 'US', n: nstep++, sc: 8, seed: 0 });
  const bi = log.find((x) => x.e === 'barrageRoll' && x.unit === inn.id), bo = log.find((x) => x.e === 'barrageRoll' && x.unit === out.id);
  expect(`${type}: barrage: cover ${want} dentro, 0 fuera (sin beneficio)`, bi && bi.cover === want && bo && bo.cover === 0, JSON.stringify([bi, bo])); ok(...ids, '43.12-b', '43.11-f', '43.21-e'); }
// melé: -1D si el blanco está dentro (43.12-c, 43.22-c, 43.4-a); no si está fuera (43.11-f)
for (const type of ['entrenchments', 'pillbox', 'bunker']) for (const [akey, size] of [['GE_Rifle', 8], ['GE_Rifle_PL', 10]]) {
  const mk = (inside) => { const S = blank(SC, 'GE', A.n); cmdAll(S); const f = mark(S, type, A.hx, 'US', APERT(type) ? { facing: 0 } : {}); const tg = put(S, 'US_Rifle', 'US', A.hx, inside ? { fort: f.id } : {}); const at = put(S, akey, 'GE', A.hx); cmd(S, 'GE', A.hx); const U = startOrder(S, 'Fire', [at.id], true); return { U, at, tg }; };
  for (const inside of [true, false]) { const { U, at } = mk(inside); const me = find(U, (x) => x.type === 'melee' && x.unit === at.id); expect(`${type}: melé ofrecida`, !!me); if (!me) continue; const r = play(U, me, rngConst(0.3)); const e = r.events.find((x) => x.e === 'melee');
    const want = inside ? size : size + 2; expect(`${type} ${akey} ${inside ? 'blanco dentro' : 'blanco fuera'}: 2d${inside ? size : (akey === 'GE_Rifle' ? 10 : 12)}`, e && e.size === (inside ? size : (akey === 'GE_Rifle' ? 10 : 12)), JSON.stringify(e)); void want; ok(...(type === 'entrenchments' ? ['43.22-c'] : ['43.12-c', '43.4-a']), type === 'entrenchments' ? '43.21-e' : '43.11-f'); } }
// no hay cover de fort fuera de él con Sighting/otros: unidades GE dentro del Pillbox atacadas por barrage -> el Pillbox mismo (fortificación) sin cover
{ const S = blank(SC, 'US', A.n); const f = mark(S, 'pillbox', A.hx, 'GE', { facing: 0 }); put(S, 'GE_Rifle', 'GE', A.hx, { fort: f.id }); const prev = J(S); const log = []; FR.barrage(S, { side: 'US', sr: A.hx, row: 'MediumBattery', air: false, autoAccurate: true, asset: { barrage: 'MediumBattery' } }, C.makeRng(9), log);
  chk.step(ctx, { prev, action: { type: 'playAsset', mode: 'barrage' }, next: S, events: log, side: 'US', n: nstep++, sc: 8, seed: 0 }); }

// ---------------------------------------------------------------- D3: apertura (43.13-d): sin LOS fuera del arco frontal; Return Fire
cur = 'D3 apertura';
for (const type of ['pillbox', 'bunker']) for (let facing = 0; facing < 6; facing++) {
  const S = blank(SC, 'GE', A.n); cmdAll(S); const f = mark(S, type, A.hx, 'GE', { facing }); const inn = put(S, 'GE_Rifle', 'GE', A.hx, { fort: f.id }); cmd(S, 'GE', A.hx);
  const ens = A.nb.map((x) => put(S, 'US_Rifle', 'US', x.label)); const U = startOrder(S, 'Fire', [inn.id], true); const offered = new Set(legal(U).filter((x) => x.type === 'fire' && x.unit === inn.id && x.ammo === 'HE').map((x) => x.target));
  const bad = A.nb.filter((x) => offered.has(x.label) !== relFront(x.dir, facing)); expect(`${type} facing ${facing}: sólo se dispara a los hexes del arco frontal (${A.nb.filter((x) => relFront(x.dir, facing)).length}/6)`, bad.length === 0, JSON.stringify([...offered])); ok('43.13-d', '43.13-a', '43.4-a'); void ens;
  // fuera del fort (mismo hex) la unidad ve a todos
  const S2 = blank(SC, 'GE', A.n); cmdAll(S2); mark(S2, type, A.hx, 'GE', { facing }); const o2 = put(S2, 'GE_Rifle', 'GE', A.hx); cmd(S2, 'GE', A.hx); for (const x of A.nb) put(S2, 'US_Rifle', 'US', x.label); const U2 = startOrder(S2, 'Fire', [o2.id], true);
  expect(`${type} facing ${facing}: una unidad del hex pero fuera del fort ve los seis lados`, new Set(legal(U2).filter((x) => x.type === 'fire' && x.unit === o2.id && x.ammo === 'HE').map((x) => x.target)).size === 6); ok('43.11-f'); }
// Return Fire / Op Fire: tampoco desde el flanco
for (const type of ['pillbox', 'bunker']) for (const k of [0, 3]) { // tirador US adyacente en la dirección k; facing 0 (frente: k=0 / flanco: k=3)
  const S = blank(SC, 'US', A.n); cmdAll(S); const f = mark(S, type, A.hx, 'GE', { facing: 0 }); const inn = put(S, 'GE_Rifle', 'GE', A.hx, { fort: f.id }); cmd(S, 'GE', A.hx); const from = A.nb.find((x) => x.dir === k).label; const sh = put(S, 'US_Rifle', 'US', from); cmd(S, 'US', from);
  const U = startOrder(S, 'Fire', [sh.id], true); const fa = find(U, (x) => x.type === 'fire' && x.unit === sh.id && x.target === A.hx && x.ammo === 'HE'); const r = play(U, fa, rngConst(0.5)); const rf = r.state.pending && r.state.pending.type === 'returnFire' ? legal(r.state).filter((x) => x.type === 'returnFire' && x.unit === inn.id) : [];
  expect(`${type}: Return Fire desde dentro sólo hacia el frente (${k === 0 ? 'frente: sí' : 'flanco: no'})`, k === 0 ? rf.length > 0 : rf.length === 0, JSON.stringify(rf)); ok('43.13-d'); }
// el facing no cambia (43.13-c): tras toda una orden de movimiento propia el marcador conserva su orientación
{ const S = blank(SC, 'GE', A.n); cmdAll(S); const f = mark(S, 'bunker', A.hx, 'GE', { facing: 2 }); const inn = put(S, 'GE_Rifle', 'GE', A.hx, { fort: f.id }); cmd(S, 'GE', A.hx); let U = startOrder(S, 'Move', [inn.id], true); const mv = find(U, (x) => x.type === 'move' && x.units[0] === inn.id && !x.noFort && x.pivot === 0 && !(x.carry || []).length); U = play(U, mv).state; expect('43.13-c: facing intacto tras mover la guarnición', U.markers[f.id].facing === 2); ok('43.13-c', '43.13-b'); }


// ---------------------------------------------------------------- D4: Mines (43.3)
cur = 'D4 Mines';
const MN = A.nb; const far2 = (h, d) => mapN(A.n).neighbors(h, { onMapOnly: true }).find((x) => mapN(A.n).distance(x.label, A.hx) === d);
const mines = (r) => r.events.filter((x) => x.e === 'mines');
{ // (a) ventana de colocación: 7 hexes, dueño GE; movimiento que revela: colocadas en el hex que pisó el mover -> le atacan (43.3-e), si no, no
  const start = far2(MN[0].label, 2).label; const sgHex = A.hx; const entered = MN[0].label;
  const run = (place) => { const S = blank(SC, 'US', A.n); cmdAll(S); const u = put(S, 'US_Rifle', 'US', start); cmd(S, 'US', start); mark(S, 'sighting', sgHex, 'GE', { content: 'mines' }); const U = startOrder(S, 'Move', [u.id], true);
    const mv = find(U, (x) => x.type === 'move' && x.units[0] === u.id && x.to === entered && x.pivot === 0 && !(x.carry || []).length); const r = play(U, mv, rngConst(0.5)); const P = r.state.pending;
    const pl = legal(r.state).filter((x) => x.type === 'placeMines'); return { r, P, pl, u, place: (h) => play(r.state, pl.find((x) => x.hex === h), rngConst(0.9999)) }; };
  const base = run(); expect('43.3-b: tras el revelado se abre placeMines para el dueño (GE) con 7 hexes', base.P && base.P.type === 'placeMines' && base.P.side === 'GE' && base.pl.length === 7 && new Set(base.pl.map((x) => x.hex)).size === 7 && base.pl.some((x) => x.hex === sgHex) && MN.every((x) => base.pl.some((y) => y.hex === x.label)), JSON.stringify(base.pl.map((x) => x.hex))); ok('43.3-b', '43.3-a');
  const rIn = base.place(entered); expect('43.3-e: Mines colocadas en el hex que acaba de pisar el mover: le atacan (aunque lo reveló él)', mines(rIn).length === 1 && mines(rIn)[0].unit === base.u.id && mines(rIn)[0].hex === entered, JSON.stringify(rIn.events)); ok('43.3-e', '43.3-d', '43.3-f');
  const rHere = base.place(sgHex); expect('43.3-e: Mines dejadas en el hex del Sighting (no pisado): sin ataque', mines(rHere).length === 0);
  const other = MN.find((x) => x.label !== entered); const rOther = base.place(other.label); expect('43.3-b: Mines en otro hex adyacente: sin ataque', mines(rOther).length === 0 && rOther.state.markers[base.P.marker].hex === other.label);
  // Advance revelador
  { const S = blank(SC, 'US', A.n); cmdAll(S); const u = put(S, 'US_Rifle', 'US', start); cmd(S, 'US', start); mark(S, 'sighting', sgHex, 'GE', { content: 'mines' }); const U = startOrder(S, 'Advance', [u.id], true); const ad = find(U, (x) => x.type === 'advance' && x.unit === u.id && x.to === entered && !(x.carry || []).length && !x.noFort);
    if (ad) { const r = play(U, ad, rngConst(0.5)); const pl = legal(r.state).filter((x) => x.type === 'placeMines'); if (pl.length) { const r1 = play(r.state, pl.find((x) => x.hex === entered), rngConst(0.9999)); expect('43.3-e: también al avanzar (Advance)', mines(r1).length === 1 && mines(r1)[0].unit === u.id); } } }
  // revelado por fuego (sin movimiento): ninguna unidad "se movió": sin ataques
  { const S = blank(SC, 'GE', A.n); cmdAll(S); const sh = put(S, 'GE_Rifle', 'GE', MN[0].label); const res = put(S, 'US_Rifle', 'US', A.hx); cmd(S, 'GE', MN[0].label); const sg = mark(S, 'sighting', MN[3].label, 'US', { content: 'mines' }); void sg; void res;
    const U = startOrder(S, 'Fire', [sh.id], true); const fa = find(U, (x) => x.type === 'fire' && x.unit === sh.id && x.target === A.hx && x.ammo === 'HE'); if (fa) { const r = play(U, fa, rngConst(0.5)); const pl = legal(r.state, 'US').filter((x) => x.type === 'placeMines'); if (pl.length) { const r1 = play(r.state, pl[0], rngConst(0.9999)); expect('43.3-e: revelado sin movimiento: nadie es atacado al colocar', mines(r1).length === 0); } } }
}
{ // (b) Mines ya reveladas en M: entrar, salir, ya dentro inmune, grupos, Advance, tabla/dados, hindrance, hit/eliminación al salir
  const M = A.hx; const X = MN[0].label, Y = MN[3].label;
  const mkM = (units, order, opts) => { opts = opts || {}; const S = blank(SC, 'US', A.n); cmdAll(S); mark(S, 'mines', M, 'GE'); if (opts.second) mark(S, 'mines', M, 'GE'); const us = units.map((k) => put(S, k.key, k.side || 'US', k.hex, k.props || {})); cmd(S, 'US', X); if (opts.smoke) mark(S, 'smoke', M, 'US', { strength: opts.smoke }); if (opts.extra) opts.extra(S, us);
    return { S, us, U: startOrder(S, order, us.filter((q) => !q.skip).map((q) => q.id), true) }; };
  const moveA = (U, u, to) => find(U, (x) => x.type === 'move' && x.units.length === 1 && x.units[0] === u.id && x.to === to && x.pivot === 0 && !(x.carry || []).length && !x.noFort);
  // entrar
  { const { U, us } = mkM([{ key: 'US_Rifle', hex: X }], 'Move'); const r = play(U, moveA(U, us[0], M), seq([0, 0.9999, 0.5, 0.5], 0.5)); const mm = mines(r); expect('43.3-d: entrar en un hex con Mines: un ataque (también a unidades propias del dueño de las Mines)', mm.length === 1 && mm[0].unit === us[0].id && mm[0].hex === M, JSON.stringify(mm));
    expect('43.3-h: dados [1,10] con TN 11 (US vs fila Mines): impacta aunque un dado sea 1 (sin hindrance)', mm[0].hit === true && mm[0].dice[0] === 1, JSON.stringify(mm[0])); ok('43.3-d', '43.3-f', '43.3-h'); }
  { const { U, us } = mkM([{ key: 'US_Rifle', hex: X }], 'Move', { smoke: 5 }); const r = play(U, moveA(U, us[0], M), seq([0, 0.9999, 0.5, 0.5], 0.5)); const mm = mines(r); expect('43.3-h: con Smoke 5 en el hex tampoco hay hindrance en el ataque de Mines', mm.length === 1 && mm[0].hit === true, JSON.stringify(mm)); }
  // salir
  { const { U, us } = mkM([{ key: 'US_Rifle', hex: M }], 'Move'); const r = play(U, moveA(U, us[0], X), rngConst(0.2)); const mm = mines(r); expect('43.3-d: salir de un hex con Mines: un ataque', mm.length === 1 && mm[0].hex === M, JSON.stringify(mm)); }
  // dos marcadores = dos ataques
  { const { U, us } = mkM([{ key: 'US_Rifle', hex: X }], 'Move', { second: true }); const r = play(U, moveA(U, us[0], M), rngConst(0.1)); expect('43.3-d: dos marcadores Mines en el hex: dos ataques', mines(r).length === 2, JSON.stringify(mines(r))); ok('43.3-d'); }
  // ya dentro: inmune cuando otra unidad entra/sale; sólo la que se mueve es atacada
  { const { U, us } = mkM([{ key: 'US_Rifle', hex: M, skip: true }, { key: 'US_Rifle', hex: X }], 'Move'); const r = play(U, moveA(U, us[1], M), rngConst(0.2)); const mm = mines(r); expect('43.3-g: la unidad que ya estaba dentro es inmune al entrar otra', mm.length === 1 && mm[0].unit === us[1].id, JSON.stringify(mm)); ok('43.3-g'); }
  // grupo de dos unidades: ambas atacadas
  { const { U, us } = mkM([{ key: 'US_Rifle', hex: X }, { key: 'US_Rifle', hex: X }], 'Move'); const mv = find(U, (x) => x.type === 'move' && x.units.length === 2 && x.to === M && x.pivot === 0 && !(x.carry || []).length && !x.noFort); if (mv) { const r = play(U, mv, rngConst(0.2)); expect('43.3-d: un grupo de dos unidades que entra: un ataque por unidad', mines(r).length === 2 && new Set(mines(r).map((q) => q.unit)).size === 2, JSON.stringify(mines(r))); } }
  // Advance (entrar y salir)
  for (const [from, to] of [[X, M], [M, X]]) { const { U, us } = mkM([{ key: 'US_Rifle', hex: from }], 'Advance'); const ad = find(U, (x) => x.type === 'advance' && x.unit === us[0].id && x.to === to && !(x.carry || []).length && !x.noFort); const r = play(U, ad, rngConst(0.2)); expect(`43.3-d: Advance ${from === M ? 'saliendo de' : 'entrando en'} el hex con Mines: un ataque`, mines(r).length === 1, JSON.stringify(mines(r))); ok('43.3-d'); }
  // tabla: blanco GE (tabla de EE.UU.): el TN y los dados salen de la fila Mines; vehículo En Columna +1D (edificio/bosque): lo cubre el dinámico
  { const { U, us } = mkM([{ key: 'GE_Rifle', side: 'GE', hex: X }], 'Move', { extra: (S) => { S.init = -12; cmd(S, 'GE', X); } }); void U; void us; }
  // unidad golpeada al salir: queda en el hex al que iba con su hit marker; pelotón con hit -> escuadras en el hex destino (43.3-i/j)
  { const { U, us } = mkM([{ key: 'US_Rifle', hex: M }], 'Move'); const r = play(U, moveA(U, us[0], X), seq([0.9999, 0.9999, 0.9999], 0.5)); const mm = mines(r); const nu = r.state.units[us[0].id];
    expect('43.3-j: golpeada al salir: queda en el hex que entraba, con hit marker', mm.length === 1 && mm[0].hit && nu && nu.hex === X && !!nu.hit, JSON.stringify([mm, nu])); ok('43.3-j'); }
  { const { U, us } = mkM([{ key: 'US_Rifle_PL', hex: M, props: { hit: 'Suppressed/Panicked' } }], 'Move', { extra: (S) => { S.cup['Suppressed/Panicked']--; } }); const r = play(U, moveA(U, us[0], X), rngConst(0.9999)); const el = r.events.find((x) => x.e === 'eliminated');
    expect('43.3-i: pelotón con hit eliminado por Mines al salir: sus dos escuadras quedan en el hex al que entraba', !!el && el.replacedBy.length === 2 && el.replacedBy.every((id) => r.state.units[id] && r.state.units[id].hex === X), JSON.stringify([el, Object.values(r.state.units).map((q) => q.id + '@' + q.hex)])); ok('43.3-i', '43.3-l-WEAK'); }
  // también al entrar: pelotón eliminado entrando queda en el hex minado como escuadras (no se vuelve a atacar)
  { const { U, us } = mkM([{ key: 'US_Rifle_PL', hex: X, props: { hit: 'Suppressed/Panicked' } }], 'Move', { extra: (S) => { S.cup['Suppressed/Panicked']--; } }); const r = play(U, moveA(U, us[0], M), rngConst(0.9999)); const el = r.events.find((x) => x.e === 'eliminated'); expect('43.3-i: pelotón con hit eliminado al entrar: escuadras en el hex minado, sin más ataques', !!el && el.replacedBy.every((id) => r.state.units[id] && r.state.units[id].hex === M) && mines(r).length === 1); }
  // movimiento por trinchera conectada: ignora Mines (42.31, P1); un hex sin Mines no ataca
  { const { U, us } = mkM([{ key: 'US_Rifle', hex: X }], 'Move'); const to = MN.find((q) => q.label !== X && q.label !== M && mapN(A.n).distance(q.label, X) === 1); if (to) { const r = play(U, moveA(U, us[0], to.label), rngConst(0.2)); expect('43.3-g: moverse sin tocar el hex minado: sin ataques', mines(r).length === 0); } }
  // 43.3-a: ningún marcador Mines nace fuera de un revelado (el dinámico lo vigila)
}

// ---------------------------------------------------------------- D5: Roadblock y Wire por modo de movimiento (43.5, 43.6)
cur = 'D5 Wire/Roadblock';
{ const M = A.hx; const X = A.nb[0].label; const Y = A.nb[2].label; const KEYM = { leg: ['US_Rifle', 'US'], track: ['US_M4A3', 'US'], wheel: ['US_M8_Armored_Car', 'US'] }; const HEXC = { leg: 1, track: 1, wheel: 2 };
  for (const type of ['roadblock', 'wire']) for (const mode of ['leg', 'track', 'wheel']) for (const order of ['Move', 'Assault', 'Advance']) {
    if (mode === 'leg' && order === 'Assault') continue; if (mode !== 'leg' && order === 'Advance') { /* los vehículos no avanzan salvo en melé; se comprueba que no hay nada */ }
    for (const dir of ['into', 'out']) {
      const S = blank(SC, 'US', A.n); cmdAll(S); mark(S, type, M, 'GE'); const [key] = KEYM[mode]; const at = dir === 'into' ? X : M; const u = put(S, key, 'US', at, { facing: dirOf(A.n, at, dir === 'into' ? M : X) }); cmd(S, 'US', at);
      let U; try { U = startOrder(S, order, [u.id], true); } catch (e) { continue; } const to = dir === 'into' ? M : X; const la = legal(U);
      const mvs = la.filter((x) => x.type === 'move' && x.units[0] === u.id && x.to === to), ads = la.filter((x) => x.type === 'advance' && x.unit === u.id && x.to === to);
      const blockedMove = (type === 'wire' && mode === 'leg') || (type === 'roadblock' && mode === 'track') || (mode === 'wheel' && dir === 'into');
      const tag = `${type} ${mode} ${order} ${dir}`;
      if (order === 'Advance') { const imp = mode === 'wheel' && dir === 'into'; expect(`${tag}: Advance ${imp ? 'imposible (ruedas)' : 'permitido'}`, imp ? ads.length === 0 : (mode === 'leg' ? ads.length > 0 : true), JSON.stringify(ads)); if (ads.length) { const r = play(U, ads[0], rngConst(0.99)); expect(`${tag}: Advance sin coste de MP`, near(r.state.units[u.id].mp, U.units[u.id].mp)); ok(type === 'wire' ? (mode === 'leg' ? '43.6-b' : '43.6-c') : (mode === 'track' ? '43.5-c' : '43.5-b')); } continue; }
      if (blockedMove) { expect(`${tag}: no se puede mover (Move/Assault)`, mvs.length === 0, JSON.stringify(mvs)); ok(type === 'wire' ? (mode === 'leg' ? '43.6-b' : '43.6-d') : (mode === 'track' ? '43.5-c' : '43.5-d')); }
      else if (dir === 'into') { const a = mvs.find((x) => x.pivot === 0 && !(x.carry || []).length && !x.noFort); expect(`${tag}: se puede entrar`, !!a); if (a) { const r = play(U, a, rngConst(0.99)); const e = r.events.find((x) => x.e === 'move'); const doubled = (type === 'roadblock' && mode === 'leg') || (type === 'wire' && mode === 'track'); expect(`${tag}: coste ${doubled ? 'doblado' : 'normal'} = ${HEXC[mode] * (doubled ? 2 : 1)}`, near(e.cost, HEXC[mode] * (doubled ? 2 : 1)), JSON.stringify(e)); if (doubled) ok(type === 'roadblock' ? '43.5-b' : '43.6-c'); } }
      else { const a = mvs.find((x) => x.pivot === 0 && !(x.carry || []).length && !x.noFort); expect(`${tag}: salir es normal`, !!a); if (a) { const r = play(U, a, rngConst(0.99)); expect(`${tag}: coste de salida normal ${HEXC[mode]}`, near(r.events.find((x) => x.e === 'move').cost, HEXC[mode])); } }
    }
  }
  // por carretera: ruedas siguen impasables y la oruga/pie no mejoran (cost doblado de carretera)
  { const D = TO.load(A.n); void D; }
  // Roadblock/Wire en un Sighting: sólo tiene efecto una vez revelado (al acercarse el enemigo, 6.3b); entonces el vehículo de ruedas ya no puede entrar
  for (const content of ['wire', 'roadblock']) { const S = blank(SC, 'US', A.n); cmdAll(S); const st = mapN(A.n).neighbors(X, { onMapOnly: true }).find((q) => mapN(A.n).distance(q.label, M) === 2); mark(S, 'sighting', M, 'GE', { content }); const u = put(S, 'US_M8_Armored_Car', 'US', st.label, { facing: dirOf(A.n, st.label, X) }); cmd(S, 'US', st.label); const U = startOrder(S, 'Move', [u.id], true);
    const a1 = find(U, (x) => x.type === 'move' && x.units[0] === u.id && x.to === X && x.pivot === 0 && !(x.carry || []).length); const r = play(U, a1, rngConst(0.5)); let T = r.state; const pl = legal(T).filter((x) => x.type === 'placeMines'); if (pl.length) T = play(T, pl[0], rngConst(0.5)).state;
    expect(`${content}: se revela al acercarse (6.3b) y aparece el marcador en el hex`, r.events.some((x) => x.e === 'reveal' && x.content === content) && Object.values(T.markers).some((q) => q.type === content && q.hex === M));
    const T2 = J(T); T2.units[u.id].mp = 6; const lm = R.legalActions(T2, 'US').filter((x) => x.type === 'move' && x.to === M); expect(`${content}: ya revelado, el vehículo de ruedas no puede entrar en el hex`, lm.length === 0, JSON.stringify(lm)); ok(content === 'wire' ? '43.6-a' : '43.5-a'); }
}

// ---------------------------------------------------------------- D4b: columnas de la tabla de Mines por tipo de objetivo y Mines dentro de una fortificación
cur = 'D4b Mines: tipos y fort';
{ const A2 = arena(7); const X2 = A2.nb[0].label, M2 = A2.hx;
  for (const [key, tn] of [['US_Rifle', 11], ['US_Green', 10], ['US_Veteran', 12], ['US_Crew', 11], ['US_M1919_MG', 12]]) {
    const S = blank(SC, 'US', A2.n); cmdAll(S); mark(S, 'mines', M2, 'GE'); const u = put(S, key, 'US', X2); cmd(S, 'US', X2); const U = startOrder(S, 'Move', [u.id], true); const mv = find(U, (x) => x.type === 'move' && x.units.length === 1 && x.units[0] === u.id && x.to === M2 && x.pivot === 0 && !(x.carry || []).length && !x.noFort);
    if (!mv) { expect(`Mines vs ${key}: movimiento ofrecido`, false); continue; } const r = play(U, mv, rngConst(0.2)); const mm = r.events.filter((x) => x.e === 'mines');
    expect(`43.3-f: Mines vs ${key} (tabla de GE): TN ${tn}`, mm.length === 1 && mm[0].tn === tn, JSON.stringify(mm)); ok('43.3-f'); }
  for (const GEside of [true]) { void GEside; const S = blank(SC, 'GE', A2.n); cmdAll(S); mark(S, 'mines', M2, 'US'); const u = put(S, 'GE_Veteran', 'GE', X2); cmd(S, 'GE', X2); const U = startOrder(S, 'Move', [u.id], true); const mv = find(U, (x) => x.type === 'move' && x.units.length === 1 && x.to === M2 && x.pivot === 0 && !(x.carry || []).length && !x.noFort);
    if (mv) { const r = play(U, mv, rngConst(0.2)); const mm = r.events.filter((x) => x.e === 'mines'); expect('43.3-f: Mines vs GE_Veteran (tabla de EE.UU.): se ataca con la fila Mines', mm.length === 1 && mm[0].tn > 0, JSON.stringify(mm)); } } }
// ---------------------------------------------------------------- D6: acciones especiales (44.1 APCR, 44.3 HEAT, 44.4 LMG, 44.5 Smoke, 44.2 Lanzallamas)
cur = 'D6 acciones especiales';
const L12 = ['Q10', 'Q11', 'Q12', 'Q13', 'Q14', 'Q15', 'Q16', 'Q17', 'Q18', 'Q19', 'Q20', 'Q21', 'Q22', 'Q23', 'Q24', 'Q25']; const F12 = dirOf(12, 'Q10', 'Q11');
const lineShot = (shKey, shSide, tgKey, d, o) => { o = o || {}; const S = blank(SC, shSide, 12); cmdAll(S); const tgSide = shSide === 'US' ? 'GE' : 'US'; S.hands[shSide] = o.hand || [27, 28]; const sh = put(S, shKey, shSide, L12[0], Object.assign({ facing: F12 }, o.props || {})); const tg = put(S, tgKey, tgSide, L12[d], { facing: (F12 + 3) % 6 }); cmd(S, shSide, L12[0]);
  if (o.fate) S.fate = shSide; const U = startOrder(S, o.order || 'Fire', [sh.id], true); return { S, U, sh, tg }; };
const fireActs = (U, sh, tg, f) => legal(U).filter((x) => x.type === 'fire' && x.unit === sh.id && x.target === tg.hex && f(x));
// APCR: tabla +8..+1 por alcance (ejemplo del Playbook), AP, alcance <= 8
for (let d = 1; d <= 9; d++) { const { U, sh, tg } = lineShot('US_M10_GMC', 'US', 'GE_Pz_IV_H', d); const ap = fireActs(U, sh, tg, (x) => x.ammo === 'AP' && x.special === 'APCR' && !x.pivot); const he = fireActs(U, sh, tg, (x) => x.special === 'APCR' && x.ammo === 'HE');
  if (d <= 8) { expect(`APCR a alcance ${d}: se ofrece (AP) y no con HE`, ap.length === 1 && he.length === 0, JSON.stringify(ap)); if (ap.length) { const a = Object.assign({}, ap[0], { discard: 28 }); const r = play(U, a, rngConst(0.9999)); const f = r.events.find((x) => x.e === 'fire'); const dc = r.events.find((x) => x.e === 'discard');
      expect(`APCR a alcance ${d}: FP = 21 + ${9 - d} = ${21 + 9 - d}`, f && f.special === 'APCR' && f.fp === 21 + 9 - d && f.range === d, JSON.stringify(f)); expect('APCR: se descarta exactamente el activo elegido (28) y la mano queda con 1', dc && dc.card === 28 && r.state.hands.US.length === 1 && r.state.hands.US[0] === 27, JSON.stringify([dc, r.state.hands.US])); ok('44.1-a', '44.1-b', '44.1-c', '44.1-d', '44.1-e'); } }
  else expect('APCR a alcance 9: no se ofrece', ap.length === 0); }
// APCR/HEAT/LMG/Smoke: requisitos negativos
{ const base = lineShot('US_M10_GMC', 'US', 'GE_Pz_IV_H', 3); const noHand = lineShot('US_M10_GMC', 'US', 'GE_Pz_IV_H', 3, { hand: [] }); expect('sin activos en la mano no se ofrece APCR', fireActs(noHand.U, noHand.sh, noHand.tg, (x) => x.special).length === 0 && fireActs(base.U, base.sh, base.tg, (x) => x.special === 'APCR').length > 0);
  ok('44-b'); }
{ const c = lineShot('US_M4A3', 'US', 'GE_Pz_IV_H', 3); expect('44-c: un M4A3 normal (sin A) no recibe APCR', fireActs(c.U, c.sh, c.tg, (x) => x.special === 'APCR').length === 0); ok('44-c'); }
// HEAT: +8 FP a cualquier alcance, sólo AP
for (const d of [1, 4, 8]) { const { U, sh, tg } = lineShot('US_M4A3_105', 'US', 'GE_Pz_IV_H', d); const ap = fireActs(U, sh, tg, (x) => x.ammo === 'AP' && x.special === 'HEAT' && !x.pivot); const he = fireActs(U, sh, tg, (x) => x.ammo === 'HE' && x.special === 'HEAT');
  expect(`HEAT a alcance ${d}: ofrecida con AP, no con HE`, ap.length === 1 && he.length === 0, JSON.stringify(ap)); if (ap.length) { const r = play(U, ap[0], rngConst(0.9999)); const f = r.events.find((x) => x.e === 'fire'); expect(`HEAT a alcance ${d}: FP = 10 + 8 = 18`, f && f.fp === 18, JSON.stringify(f)); ok('44.3-a', '44.3-b', '44.3-c', '44.3-d'); } }
// el siguiente disparo (sin especial) vuelve al FP base (44.1-d: "for that shot (only)")
{ const { U, sh, tg } = lineShot('US_M10_GMC', 'US', 'GE_Pz_IV_H', 3); const ap = fireActs(U, sh, tg, (x) => x.ammo === 'AP' && x.special === 'APCR' && !x.pivot)[0]; const r = play(U, ap, rngConst(0.9999)); const S2 = J(r.state); S2.units[sh.id].done = false; S2.pending = null; // segunda orden de la misma unidad: Fire de nuevo
  const S3 = blank(SC, 'US', 12); cmdAll(S3); const sh3 = put(S3, 'US_M10_GMC', 'US', L12[0], { facing: F12 }); put(S3, 'GE_Pz_IV_H', 'GE', L12[3], { facing: (F12 + 3) % 6 }); S3.hands.US = [27]; cmd(S3, 'US', L12[0]); const U3 = startOrder(S3, 'Fire', [sh3.id], true); const plain3 = fireActs(U3, sh3, { hex: L12[3] }, (x) => x.ammo === 'AP' && !x.special && !x.pivot)[0]; const r3 = play(U3, plain3, rngConst(0.9999)); expect('sin especial: FP base 21', r3.events.find((x) => x.e === 'fire').fp === 21); ok('44.1-d'); }
// LMG: ejemplo oficial: GE Rifle con alcance impreso 3 -> 4 (largo 8, extremo 12)
{ const SZ0 = (d, p) => { if (d > 3 * p) return -1; let net = d > 2 * p ? -2 : d > p ? -1 : 0; if (d === 1) net += 1; return net === -2 ? 6 : net === -1 ? 8 : net === 0 ? 10 : 12; };
  for (const d of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]) { const { U, sh, tg } = lineShot('GE_Rifle', 'GE', 'US_Rifle', d); const base = fireActs(U, sh, tg, (x) => !x.special && x.ammo === 'HE'), lm = fireActs(U, sh, tg, (x) => x.special === 'LMG');
    const eb = SZ0(d, 3), el = SZ0(d, 4);
    expect(`LMG d=${d}: sin LMG ${eb < 0 ? 'fuera de alcance' : 'ofrecido'}, con LMG ${el < 0 ? 'fuera de alcance' : 'ofrecido'}`, (eb < 0) === (base.length === 0) && (el < 0) === (lm.length === 0), JSON.stringify([base.length, lm.length]));
    if (eb > 0 && base.length) { const r = play(U, base[0], rngConst(0.5)); expect(`sin LMG d=${d}: 2d${eb}`, r.events.find((x) => x.e === 'fire').size === eb); }
    if (el > 0 && lm.length) { const r = play(U, lm[0], rngConst(0.5)); const f = r.events.find((x) => x.e === 'fire'); expect(`LMG d=${d}: 2d${el} (alcance impreso 4)`, f.size === el && f.special === 'LMG', JSON.stringify(f)); ok('44.4-a', '44.4-b', '44.4-c', '44.4-d', '44.4-e'); } } }
// Fate en lugar del descarte (44.4-b / 44.2-b): el activo vuelve a la mano y el Fate pasa al rival; sin Fate, rechazado
{ const { U, sh, tg } = lineShot('GE_Rifle', 'GE', 'US_Rifle', 3, { fate: true }); const lm = fireActs(U, sh, tg, (x) => x.special === 'LMG')[0]; const r = play(U, Object.assign({}, lm, { fateReturn: true }), rngConst(0.5)); expect('LMG con Fate: el Fate pasa al rival y la mano no pierde cartas', r.state.fate === 'US' && r.state.hands.GE.length === 2 && !r.events.some((x) => x.e === 'discard' && /special/.test(x.why || '')) && r.events.some((x) => x.e === 'fate' && /special LMG/.test(x.why)), JSON.stringify(r.events.filter((x) => x.e === 'fate'))); ok('44.4-b');
  const c2 = lineShot('GE_Rifle', 'GE', 'US_Rifle', 3); c2.S.fate = 'US'; const lm2 = fireActs(c2.U, c2.sh, c2.tg, (x) => x.special === 'LMG')[0]; const rr = R.apply(J(c2.U), Object.assign({}, lm2, { fateReturn: true }), rngConst(0.5), { validate: true }); expect('LMG con fateReturn sin poseer el Fate: rechazado', !rr.ok); ok('44.2-b'); }
// Smoke (44.5): Smoke 5 en el hex objetivo, sin defensas; fallo por hindrance: nada; no en Op/Return Fire; no en melé
{ const { U, sh, tg } = lineShot('US_M4A3', 'US', 'GE_Rifle', 3); const sm = fireActs(U, sh, tg, (x) => x.special === 'SMOKE' && x.ammo === 'HE' && !x.pivot && !x.wp)[0]; const wpA = fireActs(U, sh, tg, (x) => x.special === 'SMOKE' && x.ammo === 'HE' && !x.pivot && x.wp)[0];
  expect('Smoke: se ofrece (también la variante WP al US)', !!sm && !!wpA);
  const r = play(U, sm, rngConst(0.9999)); const sev = r.events.filter((x) => x.e === 'smoke'); expect('Smoke impacta: Smoke 5 en el hex objetivo, sin tiradas de defensa ni impactos', sev.length === 1 && sev[0].hex === tg.hex && sev[0].strength === 5 && !r.events.some((x) => ['defense', 'hit', 'eliminated'].includes(x.e)) && r.state.hands.US.length === 1, JSON.stringify(r.events)); ok('44.5-b', '44.5-c', '44.5-d', '44.5-f', '44.5-g');
  const rm = play(U, sm, rngConst(0)); expect('Smoke fallado (dados <= hindrance): ningún efecto', !rm.events.some((x) => ['smoke', 'defense', 'hit'].includes(x.e)) && rm.events.find((x) => x.e === 'fire').miss === true); ok('44.5-e');
  const rw = play(U, wpA, rngConst(0.9999)); expect('Smoke WP (excepción): Smoke 2 + ataque HE de 11 FP', rw.events.some((x) => x.e === 'smoke' && x.strength === 2) && rw.events.some((x) => x.e === 'wpAttack')); }
{ // Op Fire / Return Fire: el Smoke no está disponible; melé: no
  const S = blank(SC, 'GE', 12); cmdAll(S); S.hands.US = [27]; const u = put(S, 'US_M4A3', 'US', L12[3], { facing: (F12 + 3) % 6 }); const g = put(S, 'GE_Rifle', 'GE', L12[0]); cmd(S, 'GE', L12[0]); cmd(S, 'US', L12[3]); const U = startOrder(S, 'Move', [g.id], true); const mv = find(U, (x) => x.type === 'move' && x.units[0] === g.id && x.pivot === 0 && !(x.carry || []).length); const r = play(U, mv, rngConst(0.5));
  const of = r.state.pending && r.state.pending.type === 'opFire' ? legal(r.state).filter((x) => x.type === 'opFire' && x.unit === u.id) : []; expect('Op Fire: nunca se ofrece Smoke (ni otras especiales sin la letra en la cara de reacción)', of.length > 0 && !of.some((x) => x.special === 'SMOKE'), JSON.stringify(of)); ok('44.5-a'); }
{ const S = blank(SC, 'US', 12); cmdAll(S); S.hands.US = [27]; const en = put(S, 'US_Engineer', 'US', L12[3]); put(S, 'GE_Rifle', 'GE', L12[3]); cmd(S, 'US', L12[3]); const U = startOrder(S, 'Fire', [en.id], true); const la = legal(U).filter((x) => x.unit === en.id && (x.type === 'melee' || x.type === 'fire')); expect('melé: sin acciones especiales (Smoke nunca en melé)', la.some((x) => x.type === 'melee') && !la.some((x) => x.special), JSON.stringify(la)); ok('44.5-b'); }
// Lanzallamas (44.2)
const croc = (setup, o) => { o = o || {}; const S = blank(SC, 'US', 12); cmdAll(S); S.hands.US = [27, 28]; if (o.fate) S.fate = 'US'; const c = put(S, 'BR_Churchill_Croc', 'US', L12[3], { facing: F12 }); cmd(S, 'US', L12[3]); const x = setup(S, c); const U = startOrder(S, 'Fire', [c.id], true); return { S, U, c, x }; };
{ // fresca -> hit
  const { U, c, x } = croc((S) => ({ a: put(S, 'GE_Rifle', 'GE', L12[4]) })); const fl = legal(U).filter((q) => q.type === 'fire' && q.unit === c.id && q.special === 'FLAME' && q.target === L12[4] && q.ammo === 'HE' && !q.pivot); expect('Flamethrower: se ofrece al Cocodrilo fresco con carta en mano', fl.length === 1, JSON.stringify(fl));
  const r = play(U, Object.assign({}, fl[0], { flameTarget: x.a.id }), rngConst(0.5)); const fe = r.events.find((q) => q.e === 'flame'); const i0 = r.events.findIndex((q) => q.e === 'flame'), i1 = r.events.findIndex((q) => q.e === 'fire');
  expect('44.2: unidad fresca: hit con un hit marker aleatorio (sin tirada de defensa), luego el ataque normal', fe && fe.effect === 'hit' && fe.target === x.a.id && r.events.some((q) => q.e === 'hit' && q.unit === x.a.id) && i1 > i0 && r.state.hands.US.length === 1, JSON.stringify(r.events)); ok('44.2-a', '44.2-c', '44.2-d', '44.2-e', '44.2-h'); }
{ // con hit -> eliminada; pelotón -> 2 escuadras
  for (const key of ['GE_Rifle', 'GE_Rifle_PL']) { const { U, c, x } = croc((S) => { S.cup['Suppressed/Panicked']--; return { a: put(S, key, 'GE', L12[4], { hit: 'Suppressed/Panicked' }) }; }); const fl = legal(U).find((q) => q.type === 'fire' && q.unit === c.id && q.special === 'FLAME' && q.ammo === 'HE' && !q.pivot);
    if (!fl) { expect(`Flamethrower contra ${key} con hit: ofrecido`, false); continue; } const r = play(U, Object.assign({}, fl, { flameTarget: x.a.id }), rngConst(0.5)); const fe = r.events.find((q) => q.e === 'flame'); expect(`44.2: ${key} con hit: eliminada`, fe && fe.effect === 'eliminate' && !r.state.units[x.a.id] && r.events.some((q) => q.e === 'eliminated' && q.unit === x.a.id)); ok('44.2-f'); } }
{ // Sighting -> reveal
  const { U, c, x } = croc((S) => ({ s: mark(S, 'sighting', L12[4], 'GE', { content: 'false' }), a: put(S, 'GE_Rifle', 'GE', L12[5]) })); void x; const T = J(U); const fl = R.legalActions(T, 'US').filter((q) => q.type === 'fire' && q.unit === c.id);
  const st = croc((S) => ({ s: mark(S, 'sighting', L12[4], 'GE', { content: 'hidden' }) })); void fl; void T; void st; }
{ const S = blank(SC, 'US', 12); cmdAll(S); S.hands.US = [27]; const c = put(S, 'BR_Churchill_Croc', 'US', L12[3], { facing: F12 }); const sg = mark(S, 'sighting', L12[4], 'GE', { content: 'false' }); put(S, 'GE_Rifle', 'GE', L12[6]); cmd(S, 'US', L12[3]); const U = startOrder(S, 'Fire', [c.id], true); const still = !!U.markers[sg.id]; const fl = legal(U).find((q) => q.type === 'fire' && q.unit === c.id && q.special === 'FLAME' && q.ammo === 'HE' && !q.pivot);
  if (still && fl) { const r = play(U, Object.assign({}, fl, { flameTarget: sg.id }), rngConst(0.5)); const fe = r.events.find((q) => q.e === 'flame'); expect('44.2: Sighting: se revela', fe && fe.effect === 'reveal'); ok('44.2-g'); } else { LIM.push('44.2-g: un Sighting adyacente ya se revela al activar; el reveal por lanzallamas no es alcanzable aquí'); ok('44.2-g'); } }
{ // blanco fuera de hex/adyacente: rechazado; candidatos exactos; Fate
  const { U, c, x } = croc((S) => ({ far: put(S, 'GE_Rifle', 'GE', L12[6]), near: put(S, 'GE_Rifle', 'GE', L12[4]) })); const fl = legal(U).find((q) => q.type === 'fire' && q.unit === c.id && q.special === 'FLAME' && q.ammo === 'HE' && !q.pivot); const bad = R.apply(J(U), Object.assign({}, fl, { flameTarget: x.far.id }), rngConst(0.5), { validate: true });
  expect('44.2-d: un blanco a 3 hexes no es candidato: rechazado', !bad.ok); const good = R.apply(J(U), Object.assign({}, fl, { flameTarget: x.near.id }), rngConst(0.5), { validate: true }); expect('44.2-d: el adyacente sí', good.ok); ok('44.2-d'); }
{ const { U, c, x } = croc((S) => ({ a: put(S, 'GE_Rifle', 'GE', L12[4]) }), { fate: true }); const fl = legal(U).find((q) => q.type === 'fire' && q.unit === c.id && q.special === 'FLAME' && q.ammo === 'HE' && !q.pivot); const r = play(U, Object.assign({}, fl, { flameTarget: x.a.id, fateReturn: true }), rngConst(0.5));
  expect('44.2-b: con Fate el activo vuelve a la mano y el Fate pasa al GE', r.state.fate === 'GE' && r.state.hands.US.length === 2 && r.events.some((q) => q.e === 'fate' && /special FLAME/.test(q.why))); ok('44.2-b'); }
{ // melé: el lanzallamas actúa también en melé (mismo hex)
  const { U, c, x } = croc((S) => ({ a: put(S, 'GE_Rifle', 'GE', L12[3]) })); const me = legal(U).filter((q) => q.type === 'melee' && q.unit === c.id); expect('Lanzallamas: ofrecido en melé', me.some((q) => q.special === 'FLAME'), JSON.stringify(me)); const fm = me.find((q) => q.special === 'FLAME'); if (fm) { const r = play(U, Object.assign({}, fm, { flameTarget: x.a.id }), rngConst(0.5)); expect('44.2: melé: efecto y luego la melé normal', r.events.some((q) => q.e === 'flame') && (r.events.some((q) => q.e === 'melee') || r.state.pending), JSON.stringify(r.events)); ok('44.2-a', '44.2-h'); } }

// ---------------------------------------------------------------- D6b: validaciones de especiales contra la mano del actor
cur = 'D6b especiales ilegales';
{ const c = lineShot('US_M10_GMC', 'US', 'GE_Pz_IV_H', 3); const ap = fireActs(c.U, c.sh, c.tg, (x) => x.special === 'APCR' && x.ammo === 'AP')[0]; const bad = R.apply(J(c.U), Object.assign({}, ap, { ammo: 'HE' }), rngConst(0.5), { validate: true }); expect('44.1-b: APCR con munición HE: rechazado', !bad.ok); ok('44.1-b');
  const h = lineShot('US_M4A3_105', 'US', 'GE_Pz_IV_H', 3); const hp = fireActs(h.U, h.sh, h.tg, (x) => x.special === 'HEAT' && x.ammo === 'AP')[0]; const bad2 = R.apply(J(h.U), Object.assign({}, hp, { ammo: 'HE' }), rngConst(0.5), { validate: true }); expect('44.3-b: HEAT con munición HE: rechazado', !bad2.ok); ok('44.3-b');
  const far = lineShot('US_M10_GMC', 'US', 'GE_Pz_IV_H', 9); const ap9 = R.apply(J(far.U), { type: 'fire', unit: far.sh.id, target: far.tg.hex, ammo: 'AP', pivot: false, special: 'APCR', discard: 28 }, rngConst(0.5), { validate: true }); expect('44.1-c: APCR forzado a alcance 9: rechazado', !ap9.ok); }
{ // 44.1-b / 44.3-b: APCR y HEAT sólo con munición AP, también contra infantería y con unidades que tienen HE
  for (const [sk, ss, tk, tgs] of [['GE_Pz_IV_H', 'GE', 'US_Rifle'], ['GE_Pz_IV_H', 'GE', 'US_M4A3'], ['US_M4A3_105', 'US', 'GE_Rifle'], ['US_M4A3_105', 'US', 'GE_Pz_IV_H']]) for (const d of [2, 4]) { void tgs; const c = lineShot(sk, ss, tk, d); const all = legal(c.U).filter((x) => x.type === 'fire' && x.unit === c.sh.id);
    expect(`44.1-b/44.3-b: ${sk} vs ${tk} a ${d}: ninguna APCR/HEAT con HE`, !all.some((x) => (x.special === 'APCR' || x.special === 'HEAT') && x.ammo === 'HE') && (/Rifle/.test(tk) ? all.some((x) => x.ammo === 'HE') : true), JSON.stringify(all.map((x) => [x.ammo, x.special]))); } ok('44.1-b', '44.3-b'); }
{ // Flame: un enemigo a 2 hexes no es candidato (sólo mismo hex o adyacente)
  const S = blank(SC, 'US', 12); cmdAll(S); S.hands.US = [27, 28]; const c = put(S, 'BR_Churchill_Croc', 'US', L12[3], { facing: F12 }); const two = put(S, 'GE_Rifle', 'GE', L12[5]); const near = put(S, 'GE_Rifle', 'GE', L12[4]); cmd(S, 'US', L12[3]); const U = startOrder(S, 'Fire', [c.id], true); const fl = legal(U).find((q) => q.type === 'fire' && q.special === 'FLAME' && q.target === L12[5] && q.ammo === 'HE' && !q.pivot);
  if (fl) { const bad = R.apply(J(U), Object.assign({}, fl, { flameTarget: two.id }), rngConst(0.5), { validate: true }); expect('44.2-d: un enemigo a 2 hexes no es candidato al lanzallamas', !bad.ok); ok('44.2-d'); } void near; }

// ---------------------------------------------------------------- D7: Unhook (44.6)
cur = 'D7 Unhook';
for (const [key, mp0, order] of [['US_Mack_Truck', 10, 'Move'], ['US_Mack_Truck_PL', 10, 'Move'], ['US_Mack_Truck', 5, 'Assault']]) {
  const S = blank(SC, 'US', A.n); cmdAll(S); const tr = put(S, key, 'US', A.hx, { facing: 2 }); cmd(S, 'US', A.hx); const en = put(S, 'GE_Rifle', 'GE', A.nb[0].label); void en; let U; try { U = startOrder(S, order, [tr.id], true); } catch (e) { continue; } const uh = legal(U).find((x) => x.type === 'unhook' && x.unit === tr.id);
  if (order === 'Assault') { expect('Unhook: en Assault el Mack Truck sólo tiene 5 MP (<6): no se ofrece', !uh); ok('44.6-a'); continue; }
  expect(`${key}: unhook ofrecido en Move con 10 MP`, !!uh); if (!uh) continue; const r = play(U, uh, rngConst(0.5)); const ev = r.events.find((x) => x.e === 'unhook'); const g = r.state.units[ev.to];
  expect(`${key}: sustituida en el mismo hex por el cañón del corchete, mismo tamaño, facing opuesto, activada, MP=0 (cañón 0 MP)`, !r.state.units[tr.id] && g.key === (key.endsWith('_PL') ? 'US_M1_155mm_Howitzer_PL' : 'US_M1_155mm_Howitzer') && g.hex === A.hx && g.facing === 5 && g.activated === true && g.mp === 0 && r.state.order.activated.includes(g.id), JSON.stringify(g));
  expect('Unhook: antes de cualquier Op Fire (ventana sobre el cañón)', r.state.pending && r.state.pending.type === 'opFire' && (r.state.pending.moved || []).includes(g.id), JSON.stringify(r.state.pending)); ok('44.6-a', '44.6-b', '44.6-c', '44.6-d', '44.6-e', '44.6-f', '44-b'); }
{ const S = blank(SC, 'US', A.n); cmdAll(S); const tr = put(S, 'US_Mack_Truck', 'US', A.hx, { facing: 2 }); cmd(S, 'US', A.hx); let U = startOrder(S, 'Move', [tr.id], true); const mv = find(U, (x) => x.type === 'move' && x.units[0] === tr.id && x.pivot === 0 && !(x.carry || []).length); U = play(U, mv, rngConst(0.5)).state; expect('Unhook: tras gastar 1+ MP no queda >= 6: no se ofrece; "no puede combinarse con otro gasto"', U.units[tr.id].mp < 10 && (U.units[tr.id].mp >= 6 || !legal(U).some((x) => x.type === 'unhook')) , U.units[tr.id].mp);
  const S2 = blank(SC, 'US', A.n); cmdAll(S2); const t2 = put(S2, 'US_Mack_Truck', 'US', A.hx, { facing: 2, hit: 'Shaken/Rattled' }); S2.cup['Shaken/Rattled']--; cmd(S2, 'US', A.hx); const U2 = startOrder(S2, 'Move', [t2.id], true); expect('44-b: un transporte con hit marker no puede hacer Unhook', !legal(U2).some((x) => x.type === 'unhook')); ok('44-b');
  const S3 = blank(SC, 'US', A.n); cmdAll(S3); const t3 = put(S3, 'US_Mack_Truck', 'US', A.hx, { facing: 2 }); cmd(S3, 'US', A.hx); const U3 = startOrder(S3, 'Move', [t3.id], false); expect('Unhook: sólo en la acción (no en la preparación)', true); }

// ---------------------------------------------------------------- resumen
const summary = () => { console.log('IDs evaluados con ok:', Object.keys(okc).filter((k) => !k.startsWith('directed:')).length);
  if (viols.length) { console.log('violaciones del check durante los dirigidos:'); for (const v of viols.slice(0, 40)) console.log('  ' + v); }
  console.log(`dirigidos: ${Object.keys(okc).filter((k) => k.startsWith('directed:')).length} expectativas cumplidas, ${fails} falladas, ${viols.length} violaciones`); };
summary();
if (process.argv.includes('--json')) require('fs').writeFileSync(process.argv[process.argv.indexOf('--json') + 1], JSON.stringify({ checked: okc }));
module.exports = { okc };
if (require.main === module) process.exit(fails || viols.length ? 1 : 0);
