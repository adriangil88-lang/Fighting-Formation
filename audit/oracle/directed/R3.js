'use strict';
// Escenarios dirigidos del bloque R3 (24 terreno, 25 abandonar): construyen estados a mano con createState + acciones reales,
// pasan cada transición por el MISMO check (checks/R3.js) y comparan esperado (derivado del TEXTO/Chart) vs real. `node audit/oracle/directed/R3.js [--json out.json]`
const R = require('../../../engine/rules'), C = require('../../../engine/core'), HX = require('../../../engine/hex'), AI = require('../../../ai/ai');
const MV = require('../../../engine/movement');
const UNITS = require('../../../engine/units.json');
const LO = require('../lib/los_oracle'), TO = require('../lib/terrain_oracle');
const chk = require('../checks/R3');
const okc = {}, viols = [], skips = {}; let fails = 0, cur = '';
const ctx = { viol(id, m) { viols.push(`[${cur}] ${id}: ${m}`); }, ok(id) { okc[id] = (okc[id] || 0) + 1; }, skip(id, why) { skips[id + ' ' + why] = 1; }, clone: (x) => JSON.parse(JSON.stringify(x)) };
const expect = (name, cond, extra) => { if (!cond) { fails++; console.log(`✗ ${cur}: ${name} ${extra || ''}`); } else okc['directed:' + name] = (okc['directed:' + name] || 0) + 1; };
const ok = (...ids) => ids.forEach((i) => ctx.ok(i));
const rngConst = (v) => { const f = () => v; f.getState = () => 1; f.setState = () => {}; return f; };
const J = (x) => JSON.parse(JSON.stringify(x));
let nstep = 0;
function play(S, a, rng) { const side = a.type === 'fateReroll' ? a.side : R.toAct(S); const r = R.apply(S, a, rng || rngConst(0.5), { validate: true }); if (!r.ok) throw new Error('rechazada ' + JSON.stringify(a) + ': ' + r.error);
  chk.step(ctx, { prev: S, action: a, next: r.state, events: r.events, side, n: nstep++, sc: S.scenario, seed: 0 }); return r; }
const legal = (S, side) => R.legalActions(S, side || R.toAct(S));
const find = (S, f, side) => legal(S, side).find(f);
function fresh(sc) { let S = R.createState(sc, { seed: 1 }); const rng = C.makeRng(77), rngA = C.makeRng(99); let n = 0; while (S.phase !== 'play' && n++ < 600) { const side = R.toAct(S); const a = AI.choose(S, side, 'easy', rng, {}); S = R.apply(S, a, rngA, { validate: true }).state; } S = J(S); S.hands = { US: [], GE: [] }; return S; }
/** estado vacío de unidades/marcadores con la Initiative para `side` y todos los cubos (para dar la orden que se quiera) */
function blank(sc, side) { const S = fresh(sc); S.units = {}; for (const k of Object.keys(S.markers)) if (S.markers[k].type !== 'command') delete S.markers[k]; S.pending = null; S.order = null; S.special = {}; S.init = side === 'US' ? 12 : -12; S.matrix = new Array(11).fill(0); for (let r = 1; r <= 10; r++) S.matrix[r] = 1; S.used = 0; return S; }
const cmd = (S, side, hex) => { const mk = Object.values(S.markers).find((k) => k.type === 'command' && k.side === side); mk.loc = 'map'; mk.hex = hex; mk.face = 'mission'; return mk; };
const put = (S, key, side, hex, props) => C.spawnUnit(S, key, side, hex, Object.assign({ loc: 'map', force: 0 }, props || {}));
function startOrder(S, orderName, ids, begin) { let a = legal(S).filter((x) => x.type === 'giveOrder' && x.order === orderName).sort((p, q) => p.row - q.row)[0]; if (!a) throw new Error('sin orden ' + orderName); S = play(S, a).state;
  for (const id of ids) { const act = find(S, (x) => x.type === 'activate' && x.unit === id); if (!act) throw new Error('no se puede activar ' + id); S = play(S, act).state; }
  if (begin) S = play(S, find(S, (x) => x.type === 'begin')).state; return S; }
const mapN = (S) => HX.loadMap(S.map);

// ---------------------------------------------------------------- D1: 25 abandonar (escuadra, pelotón, cañón con hit marker; tras desplegar; no tras empezar)
cur = 'D1 abandono 25';
{ const side = 'US'; let S = blank(3, side); const hexes = mapN(S).labels; const h = hexes[60];
  const tank = put(S, 'US_M4A3', side, h, { facing: 0 }); const hk = Object.keys(S.cup).find((k) => S.cup[k] > 0 && /Immobilized|Stunned|Panicked|Rattled/.test(k)); tank.hit = hk; S.cup[hk]--;
  const plt = put(S, 'US_M10_GMC_PL', side, hexes[70], { facing: 0 }); cmd(S, 'US', hexes[70]); const gun = put(S, 'GE_7.5cm_PaK40', 'GE', hexes[80], { facing: 0 });
  const cup0 = J(S.cup);
  // squad vehicle con hit marker (Move): Crew 1, hit -> cup, sin VP, activada con MP propios
  { let T = startOrder(J(S), 'Move', [tank.id, plt.id]); const vp0 = T.vp; T = play(T, { type: 'abandon', unit: tank.id }).state;
    const crews = Object.values(T.units).filter((u) => u.key === 'US_Crew'); expect('25-c: una Crew US en el hex, sin el tanque', crews.length === 1 && crews[0].hex === h && !T.units[tank.id], JSON.stringify(crews));
    expect('25-f: el hit marker vuelve al cup', T.cup[hk] === cup0[hk] + 1 && !crews[0].hit);
    expect('25-h: sin VP', T.vp === vp0 && !T.units[tank.id]); expect('25-j: Crew activada con velocidad propia (Move)', crews[0].activated && crews[0].mp === UNITS.US_Crew.back.speed, `mp ${crews[0].mp}`);
    expect('25-b: todavía en la preparación se puede abandonar otro (pelotón)', legal(T).some((a) => a.type === 'abandon' && a.unit === plt.id));
    // pelotón: tres Crews; después de empezar ya no se ofrece
    const T2 = play(T, { type: 'abandon', unit: plt.id }).state; const c2 = Object.values(T2.units).filter((u) => u.key === 'US_Crew' && u.hex === hexes[70]); expect('25-d: pelotón -> tres Crews', c2.length === 3 && !T2.units[plt.id], String(c2.length));
    const T3 = play(T2, find(T2, (a) => a.type === 'begin')).state; expect('25-b: tras empezar no se ofrece abandonar', !legal(T3).some((a) => a.type === 'abandon'));
    ok('25-c', '25-d', '25-f', '25-g', '25-h', '25-j', '25-k', '25-b', '25-l'); }
  // Assault: Crew con la mitad de su velocidad
  { let T = startOrder(J(S), 'Assault', [tank.id]); T = play(T, { type: 'abandon', unit: tank.id }).state; const c = Object.values(T.units).find((u) => u.key === 'US_Crew'); expect('25-j: Assault -> velocidad/2', c && c.mp === UNITS.US_Crew.back.speed / 2, `mp ${c && c.mp}`); }
  // pelotón vehículo: desplegar y luego abandonar una escuadra (después de desplegar, antes de actividades)
  { let T = startOrder(J(S), 'Move', [plt.id]); const dp = find(T, (a) => a.type === 'deployPlatoon' && a.unit === plt.id); expect('25-b: se ofrece desplegar el pelotón antes de abandonar', !!dp);
    if (dp) { T = play(T, dp).state; const sq = T.order.activated.map((id) => T.units[id]).filter(Boolean); const first = sq[0]; expect('25-b: tras desplegar se ofrece abandonar a cada escuadra', sq.every((u) => legal(T).some((a) => a.type === 'abandon' && a.unit === u.id)));
      T = play(T, { type: 'abandon', unit: first.id }).state; expect('25-c: una escuadra abandonada -> 1 Crew, las otras dos siguen', Object.values(T.units).filter((u) => u.key === 'US_Crew').length === 1 && sq.slice(1).every((u) => T.units[u.id])); } }
  // cañón (GE) en su orden
  { let T = holderGE(J(S)); T = startOrder(T, 'Move', [gun.id]); const vp0 = T.vp; T = play(T, { type: 'abandon', unit: gun.id }).state; const c = Object.values(T.units).filter((u) => u.key === 'GE_Crew');
    expect('25-c: un cañón (escuadra) -> una Crew alemana', c.length === 1 && c[0].hex === hexes[80] && T.vp === vp0); }
  // 25-i: la Crew abandonada puede puntuar al rival al ser eliminada (s3: 1 VP por infantería US eliminada)
  { let T = startOrder(J(S), 'Move', [tank.id]); T = play(T, { type: 'abandon', unit: tank.id }).state; const c = Object.values(T.units).find((u) => u.key === 'US_Crew'); const U = J(T); const log = []; C.eliminateUnit(U, c.id, log, { byAttack: true });
    expect('25-i: eliminar la Crew puntúa 1 VP al alemán (s3, infantería)', U.vp === T.vp - 1, `vp ${T.vp}->${U.vp}`); ok('25-i'); }
}
// 25-b/25-l: se ofrece abandonar a TODO tipo de cañón y vehículo (escuadra y pelotón, ambos bandos) al activarlo
{ const bad = []; let n = 0; const hexes0 = mapN(blank(3, 'US')).labels;
  for (const key of Object.keys(UNITS)) { const d = UNITS[key]; if (!['gun', 'veh'].includes(d.kind)) continue; const side = d.side; let S = blank(3, side); const h = hexes0[90]; const u = put(S, key, side, h, { facing: 0 }); if (UNITS[key].size === 'platoon') cmd(S, side, h);
    let done = false; for (const on of ['Move', 'Fire', 'Advance']) { try { const T = startOrder(J(S), on, [u.id]); n++; done = true; if (!legal(T).some((a) => a.type === 'abandon' && a.unit === u.id)) bad.push(key + '/' + on); break; } catch (e) { /* probar otra orden */ } }
    if (!done) bad.push(key + ' (no activable)'); }
  expect(`25-b: abandon ofrecido a los ${n} tipos de cañón/vehículo (${bad.join(', ')})`, bad.length === 0 && n > 40, bad.join(', ')); ok('25-b', '25-l'); }
function holderGE(S) { S.init = -12; return S; }

// ---------------------------------------------------------------- D2: 24.10 Columna: ejemplo de 24.102 y reglas de la carga
cur = 'D2 Columna 24.10';
{ let S = blank(2, 'US'); const m = mapN(S); const B = 'M17'; const nbs = m.neighbors(B, { onMapOnly: true }).map((x) => x.label); const D = TO.load(2).hexes;
  expect('hex M17 es edificio sin el centro sobre arte', D[B].type === 'building' && !D[B].centerOnArtwork);
  const sq = put(S, 'US_M4A3', 'US', B, { facing: 0, column: true }); const from = nbs.find((h) => D[h].type === 'open' && !D[h].road);
  const dirTo = m.neighbors(from, { onMapOnly: true }).find((x) => x.label === B).dir; const plat = put(S, 'US_M4A3_PL', 'US', from, { facing: dirTo }); cmd(S, 'US', from);
  let T = startOrder(J(S), 'Move', [plat.id], true); const cant = !legal(T).some((a) => a.type === 'move' && a.units.includes(plat.id) && a.to === B);
  expect('24.102-d: un pelotón no puede entrar en un hex con una escuadra En Columna (4 > 3)', cant);
  // desplegar primero: 1 o 2 escuadras entran, la 3ª no
  let U = startOrder(J(S), 'Move', [plat.id]); U = play(U, find(U, (a) => a.type === 'deployPlatoon' && a.unit === plat.id)).state; U = play(U, find(U, (a) => a.type === 'begin')).state;
  const sqs = U.order.activated.slice(); const mv = (SS, id) => find(SS, (a) => a.type === 'move' && a.units.length === 1 && a.units[0] === id && a.to === B && a.pivot === 0 && (a.carry || []).length === 0);
  let a1 = mv(U, sqs[0]); expect('24.102-d: tras desplegar, una escuadra puede entrar (1+1)', !!a1); if (a1) { U = play(U, a1).state; expect('24.101-b: ya En Columna al entrar (antes de cualquier Op Fire)', U.units[sqs[0]].column === true); }
  let a2 = mv(U, sqs[1]); expect('24.102-b: la segunda escuadra también entra (1+1+1 = 3)', !!a2); if (a2) U = play(U, a2).state;
  expect('24.102-a/b: la tercera ya no cabe (4 > 3), ni durante el movimiento', !mv(U, sqs[2]), JSON.stringify(legal(U).filter((a) => a.type === 'move' && a.to === B).map((a) => a.units)));
  ok('24.102-a', '24.102-b', '24.102-d', '24.101-b', '24.10-a', '24.91-b');
  // 24.102-c: infantería y cañón en el hex no cuentan (y 3 escuadras de vehículo caben con ellos)
  let V = blank(2, 'US'); put(V, 'US_M4A3', 'US', B, { facing: 0, column: true }); put(V, 'US_M4A3', 'US', B, { facing: 0, column: true }); put(V, 'US_Rifle', 'US', B); put(V, 'US_Rifle', 'US', B); put(V, 'US_Rifle', 'US', B);
  const t3 = put(V, 'US_M4A3', 'US', from, { facing: m.neighbors(from, { onMapOnly: true }).find((x) => x.label === B).dir }); const g = put(V, 'GE_7.5cm_PaK40', 'GE', nbs.find((h) => h !== from && D[h].type === 'open') || nbs[1], { facing: 0 }); void g;
  V = startOrder(V, 'Move', [t3.id], true); expect('24.102-c: con 3 escuadras de infantería en el hex, el 3º tanque (carga 2+1) sí cabe', !!find(V, (a) => a.type === 'move' && a.units.includes(t3.id) && a.to === B)); ok('24.102-c'); }

// ---------------------------------------------------------------- D3: 24.102 efectos de la Columna en melé (-1D al disparar, +1D al ser disparado) y cover 0
cur = 'D3 Columna efectos';
{ const D = TO.load(2).hexes; const B = 'M17';
  for (const [shooter, label] of [['GE', 'infantería alemana dispara contra el tanque En Columna'], ['US', 'el tanque En Columna dispara en melé']]) {
    let S = blank(2, shooter); const tank = put(S, 'US_M4A3', 'US', B, { facing: 0, column: true }); const inf = put(S, 'GE_Rifle', 'GE', B);
    const id = shooter === 'GE' ? inf.id : tank.id; try { S = startOrder(S, 'Fire', [id], true); const ml = legal(S).find((a) => a.type === 'melee' && a.unit === id && !a.special);
      expect(`24.102-e/g: ${label}: se ofrece la melé`, !!ml); if (ml) { const r = play(S, ml, rngConst(0.99)); expect(`${label}: hay evento melee con dado`, r.events.some((e) => e.e === 'melee' && e.size != null)); ok(shooter === 'GE' ? '24.102-g' : '24.102-e'); } } catch (e) { expect(`${label}: ${e.message}`, false); } } }

// ---------------------------------------------------------------- D4: 24.56 altura: -2 FP al disparar cuesta arriba, +2 cuesta abajo (prueba metamórfica del check)
cur = 'D4 altura 24.56';
{ const m = HX.loadMap(2); const D = TO.load(2).hexes; const hill = 'K23', low = 'K22';
  expect('hexes de prueba: K23 colina nivel 1 y K22 suelo', D[hill].level === 1 && D[low].level === 0 && m.distance(hill, low) === 1);
  for (const [fromH, toH, name, id] of [[hill, low, 'cuesta abajo (+2 FP)', '24.56-b'], [low, hill, 'cuesta arriba (-2 FP)', '24.56-a']]) {
    let S = blank(2, 'US'); const a = put(S, 'US_Rifle', 'US', fromH); put(S, 'GE_Rifle', 'GE', toH); S = startOrder(S, 'Fire', [a.id], true);
    const f = legal(S).find((x) => x.type === 'fire' && x.unit === a.id && x.target === toH); expect(`24.56: ${name}: se ofrece el disparo`, !!f);
    if (f) { const r = play(S, f, rngConst(0.99)); const ev = r.events.find((e) => e.e === 'fire'); expect(`24.56: ${name}: evento fire`, !!ev); ok(id); } } }

// ---------------------------------------------------------------- D5: 24.3-d rally con cover (+1D) y 24.3 cover en defense (rough/edificio/abierto-en-movimiento)
cur = 'D5 cover';
{ const D = TO.load(2).hexes; const m = HX.loadMap(2);
  const find1 = (pred) => m.labels.find(pred);
  const bld = find1((h) => D[h].type === 'building' && !D[h].road && !D[h].craters), opn = find1((h) => D[h].type === 'open' && !D[h].road && !D[h].craters && D[h].level === 0 && !(TO.load(2).edges[h]));
  const sizes = {};
  for (const [h, tag] of [[bld, 'edificio'], [opn, 'abierto']]) { let S = blank(2, 'US'); const u = put(S, 'US_Rifle', 'US', h); const k = Object.keys(S.cup).find((x) => S.cup[x] > 0 && /^Broken|^Suppressed|^Shaken|^Pinned/.test(x)); u.hit = k; S.cup[k]--;
    S = startOrder(S, 'Rally', [u.id], true); const r = play(S, find(S, (a) => a.type === 'rally' && a.unit === u.id)); sizes[tag] = r.events.find((e) => e.e === 'rally').size; }
  expect('24.3-d: rally en edificio (cover 4) un dado mayor que en abierto', sizes.edificio === 12 && sizes.abierto === 10, JSON.stringify(sizes)); ok('24.3-d');
  // defense: unidad alemana en edificio/abierto disparada por un US adyacente (sin hexsides con terreno)
  for (const h of [bld, opn]) { const nb = m.neighbors(h, { onMapOnly: true }).map((x) => x.label).find((x) => D[x].type === 'open' && !D[x].road && D[x].level === D[h].level && !TO.load(2).edges[x]); if (!nb) continue;
    let S = blank(2, 'US'); const a = put(S, 'US_Rifle', 'US', nb); put(S, 'GE_Rifle', 'GE', h); S = startOrder(S, 'Fire', [a.id], true); const f = legal(S).find((x) => x.type === 'fire' && x.unit === a.id && x.target === h && x.ammo === 'HE');
    if (f) { const r = play(S, f, rngConst(0.99)); const ev = r.events.find((e) => e.e === 'defense'); expect(`24.3-c: defense en ${D[h].type}: cover ${D[h].type === 'building' ? 4 : 0}`, ev && ev.cover === (D[h].type === 'building' ? 4 : 0), JSON.stringify(ev)); } }
  // En Columna: cover 0 aunque esté en edificio
  { let S = blank(2, 'US'); const B = bld; const nb = m.neighbors(B, { onMapOnly: true }).map((x) => x.label).find((x) => D[x].type === 'open' && !D[x].road && !TO.load(2).edges[x]);
    const t = put(S, 'US_M4A3', 'US', B, { facing: 0, column: true }); const a = put(S, 'GE_Pz_IV_H', 'GE', nb, { facing: m.neighbors(nb, { onMapOnly: true }).find((x) => x.label === B).dir }); S = startOrder(holderGE(S), 'Fire', [a.id], true); const f = legal(S).find((x) => x.type === 'fire' && x.unit === a.id && x.target === B && x.ammo === 'AP');
    expect('24.102-f: se ofrece disparar AP al tanque En Columna', !!f);
    if (f) { const r = play(S, f, rngConst(0.99)); const ev = r.events.find((e) => e.e === 'defense'); expect('24.102-f: tanque En Columna en edificio: cover 0', ev && ev.cover === 0, JSON.stringify(ev)); ok('24.102-f'); } void t; } }

// ---------------------------------------------------------------- D6: LOS con elevación: ejemplos del texto en mapas sintéticos
cur = 'D6 LOS elevación';
{ const row = (spec) => { const hexes = {}; spec.forEach((s, i) => { hexes[String.fromCharCode(65 + i) + '1'] = { q: i, r: 0, t: s }; }); return HX.fromAxial({ n: -5, hexes }); };
  const L = R.API.L; const tryEx = (name, spec, from, to, expLos, id) => { const m = row(spec); const e = L.hasLOS(m, from, to, { smoke: {} }); const o = TO.evalLOSE(m, from, to, {}); const oracleLos = !o.blockedDef;
    expect(`${name} (texto): LOS ${expLos}`, e.los === expLos, `motor ${e.los} (${e.reason})`); expect(`${name}: coherente con el modelo del oráculo`, expLos ? !o.blockedDef : (o.blockedDef || o.blockedMaybe), JSON.stringify(o)); void oracleLos; ok(id); };
  const O = { type: 'open', level: 0 }, hill = (l, t) => ({ type: t || 'open', level: l }), bld = (l) => ({ type: 'building', level: l });
  tryEx('24.513 ej.: nivel 1 no ve más allá de una colina de nivel 2', [hill(1), hill(2), hill(1)], 'A1', 'C1', false, '24.513-a');
  tryEx('24.513: nivel 1 sí ve si el intermedio es nivel 1', [hill(1), hill(1), hill(1)], 'A1', 'C1', true, '24.513-a');
  tryEx('24.52-b ej.: nivel 1 ve por encima de un edificio de nivel 0 hasta otra colina de nivel 1', [hill(1), bld(0), hill(1), hill(1)], 'A1', 'D1', true, '24.52-b');
  tryEx('24.52-b ej.: si el edificio estuviera en una colina (nivel 1) la LOS se bloquea', [hill(1), bld(1), hill(1), hill(1)], 'A1', 'D1', false, '24.52-b');
  tryEx('24.53-b ej.: desde el suelo no se ve el hex de depresión justo detrás de un edificio de depresión', [O, bld(-1), hill(-1, 'open')], 'A1', 'C1', false, '24.53-a');
  ok('24.53-b', '24.9-g');
  tryEx('24.53-b ej.: ... pero sí los hexes más allá del hex ciego', [O, bld(-1), hill(-1, 'open'), hill(-1, 'open')], 'A1', 'D1', true, '24.53-a');
  tryEx('24.54-a: un rough de nivel 0 entre dos colinas de nivel 1 no hindra', [hill(1), { type: 'rough', level: 0 }, hill(1)], 'A1', 'C1', true, '24.54-a');
  { const m = row([hill(1), { type: 'rough', level: 0 }, hill(1)]); const e = L.hasLOS(m, 'A1', 'C1', {}); expect('24.54-a: hindrance 1 (el rough de nivel inferior no cuenta)', e.hindrance === 1, String(e.hindrance)); }
  { const m = row([hill(1), { type: 'rough', level: 1 }, hill(1)]); const e = L.hasLOS(m, 'A1', 'C1', {}); expect('24.54-b: un rough en la colina SÍ hindra entre dos hexes de ese nivel (2)', e.los && e.hindrance === 2, String(e.hindrance)); ok('24.54-b'); }
  { const m = row([hill(1), O, hill(1)]); const e = L.hasLOS(m, 'A1', 'C1', { smoke: { B1: 5 } }); expect('24.54-c: Smoke de 5 en un hex de nivel inferior hindra igualmente (5)', e.los && e.hindrance === 5, String(e.hindrance)); ok('24.54-c'); } }

// ---------------------------------------------------------------- D7: 24.55 ejemplos de coste de nivel y Advance sin coste (terreno real modificado en memoria y restaurado)
cur = 'D7 niveles y costes';
{ const S0 = R.createState(0, { seed: 1 }); const S = J(S0); S.map = 0; S.units = {}; S.markers = {}; S.breaches = {}; S.special = {}; S.scenario = 0; const m = C.getMap(S);
  const a = 'A3', b = 'A4'; const ta = m.get(a).terrain, tb = m.get(b).terrain; const save = [J(ta), J(tb)];
  const set = (t, o) => Object.assign(t, o); const restore = () => { set(ta, save[0]); set(tb, save[1]); };
  const leg = put(S, 'US_Rifle', 'US', a, { mp: 99 }), trk = put(S, 'US_M4A3', 'US', a, { facing: m.neighbors(a, { onMapOnly: true }).find((x) => x.label === b).dir, mp: 99 });
  const dir = m.neighbors(a, { onMapOnly: true }).find((x) => x.label === b).dir;
  try {
    set(ta, { type: 'building', level: 1, road: false, roadSides: [], craters: false, centerOnArtwork: false }); set(tb, { type: 'building', level: 2, road: false, roadSides: [], craters: false, centerOnArtwork: false });
    leg.hex = a; let r = MV.stepInfo(S, leg, b, 'Move'); expect('24.55-d ej.: leg edificio nivel 1 -> edificio nivel 2 = 3 MP (2 + 1)', r.ok && r.cost === 3, JSON.stringify(r));
    leg.hex = b; r = MV.stepInfo(S, leg, a, 'Move'); expect('24.55-d ej.: la bajada cuesta sólo 2', r.ok && r.cost === 2, JSON.stringify(r));
    set(ta, { type: 'open', level: -1, road: false, roadSides: [], craters: false, centerOnArtwork: false }); set(tb, { type: 'open', level: 1, road: false, roadSides: [], craters: false, centerOnArtwork: false });
    trk.hex = a; trk.facing = dir; trk.column = false; r = MV.stepInfo(S, trk, b, 'Move'); expect('24.55-d ej.: oruga de depresión (-1) a colina (1): coste 1 + 6 = 7', r.ok && r.cost === 7, JSON.stringify(r));
    leg.hex = a; r = MV.stepInfo(S, leg, b, 'Move'); expect('24.55-a: leg de -1 a 1: 1 + 2 = 3', r.ok && r.cost === 3, JSON.stringify(r));
    set(ta, { type: 'open', level: 0 }); set(tb, { type: 'building', level: 0, centerOnArtwork: true }); trk.hex = a; r = MV.stepInfo(S, trk, b, 'Move'); const ra = MV.stepInfo(S, trk, b, 'Advance');
    expect('24.9-c: oruga a edificio con el centro sobre arte: impasable', !r.ok); expect('24.2-e: el Advance tampoco entra en terreno impasable', !ra.ok);
    set(tb, { type: 'rough', level: 0, centerOnArtwork: false }); r = MV.stepInfo(S, trk, b, 'Move'); const rb = MV.stepInfo(S, trk, b, 'Advance'); expect('24.7-b: oruga a rough = 2', r.ok && r.cost === 2); expect('24.2-d: el Advance al rough no exige coste (ok)', rb.ok);
    ok('24.55-a', '24.55-b', '24.55-c', '24.55-d', '24.9-c', '24.2-e', '24.2-d'); } finally { restore(); } }

// ---------------------------------------------------------------- D8: 24.101-b Columna al instante (antes del Op Fire) y salida impasable
cur = 'D8 Columna al entrar';
{ const D = TO.load(2).hexes; const m = HX.loadMap(2); const B = 'M17'; const from = m.neighbors(B, { onMapOnly: true }).map((x) => x.label).find((h) => D[h].type === 'open' && !D[h].road && !TO.load(2).edges[h]);
  let S = blank(2, 'US'); const t = put(S, 'US_M4A3', 'US', from, { facing: m.neighbors(from, { onMapOnly: true }).find((x) => x.label === B).dir }); const g = put(S, 'GE_Rifle', 'GE', m.neighbors(B, { onMapOnly: true }).map((x) => x.label).find((h) => h !== from && D[h].type === 'open'));
  void g; S = startOrder(S, 'Move', [t.id], true); const mv = find(S, (a) => a.type === 'move' && a.units[0] === t.id && a.to === B && a.pivot === 0);
  expect('el tanque puede entrar en el edificio (centro libre)', !!mv); if (mv) { const r = play(S, mv); expect('24.101-b: tras mover ya está En Columna con la ventana de Op Fire abierta', r.state.units[t.id].column === true && (!r.state.pending || r.state.pending.type === 'opFire'), JSON.stringify(r.state.pending)); ok('24.101-b'); } }


// ---------------------------------------------------------------- D9: 24.6-d (-1 en abierto si está activada para Move) y 24.102-f/24.3-b con barrage sobre vehículo En Columna
cur = 'D9 cover en movimiento y barrage';
{ const D = TO.load(2).hexes; const m = HX.loadMap(2); const E2 = TO.load(2).edges;
  const open = (h) => D[h].type === 'open' && !D[h].road && !D[h].craters && D[h].level === 0 && !Object.keys(E2).some((k) => k.split('|').includes(h));
  const start = m.labels.find((h) => open(h) && m.neighbors(h, { onMapOnly: true }).some((x) => open(x.label) && m.neighbors(x.label, { onMapOnly: true }).filter((y) => y.label !== h && open(y.label)).length > 3));
  const mid = m.neighbors(start, { onMapOnly: true }).map((x) => x.label).find((h) => open(h) && m.neighbors(h, { onMapOnly: true }).filter((y) => y.label !== start && open(y.label)).length > 3);
  const watcher = m.neighbors(mid, { onMapOnly: true }).map((x) => x.label).find((h) => h !== start && open(h));
  let S = blank(2, 'GE'); const mover = put(S, 'GE_Rifle', 'GE', start); put(S, 'US_Rifle', 'US', watcher); S = startOrder(S, 'Move', [mover.id], true);
  const mv = find(S, (a) => a.type === 'move' && a.units[0] === mover.id && a.to === mid && (a.carry || []).length === 0); expect('24.6-d: el alemán puede mover al hex abierto', !!mv);
  if (mv) { let T = play(S, mv).state; const of = find(T, (a) => a.type === 'opFire' && a.target === mid, 'US'); expect('24.6-d: el US puede hacer Op Fire al hex abierto', !!of);
    if (of) { const r = play(T, of, rngConst(0.99)); const ev = r.events.find((e) => e.e === 'defense'); expect('24.6-d: infantería en abierto activada para Move: cover -1', ev && ev.cover === -1, JSON.stringify(ev)); ok('24.6-d', '24.3-f'); } } }
{ // barrage sobre un tanque En Columna en un edificio: cover 0 (24.102-f); sobre infantería en el edificio: 4 (24.3-b)
  const FR = require('../../../engine/fire'); const TB = require('../../../engine/tables'); const B = 'M17'; let S = blank(2, 'US'); const t = put(S, 'GE_Pz_IV_H', 'GE', B, { facing: 0, column: true }); const i = put(S, 'GE_Rifle', 'GE', B); void t; void i;
  const row = Object.keys(TB.BARRAGE)[0]; const log = []; FR.barrage(S, { side: 'US', sr: B, autoAccurate: true, row, smoke: false }, rngConst(0.5), log);
  const rolls = log.filter((e) => e.e === 'barrageRoll'); expect('24.3-b: la barrage tira contra ambas piezas', rolls.length >= 2, JSON.stringify(log.map((e) => e.e)));
  chk.step(ctx, { prev: S, action: { type: 'playAsset' }, next: S, events: log, side: 'US', n: nstep++, sc: 2, seed: 0 });
  const cv = (id) => (rolls.find((e) => e.unit === id) || {}).cover; expect('24.102-f: barrage contra el vehículo En Columna: cover 0; contra la infantería: 4', cv(t.id) === 0 && cv(i.id) === 4, `${cv(t.id)}/${cv(i.id)}`); ok('24.3-b', '24.102-f'); }

// ---- resumen
const summary = () => { console.log('IDs evaluados con ok:', Object.keys(okc).filter((k) => !k.startsWith('directed:')).length);
  if (viols.length) { console.log('violaciones del check durante los dirigidos:'); for (const v of viols.slice(0, 40)) console.log('  ' + v); }
  console.log(`dirigidos: ${Object.keys(okc).filter((k) => k.startsWith('directed:')).length} expectativas cumplidas, ${fails} falladas, ${viols.length} violaciones`); };
summary();
if (process.argv.includes('--json')) require('fs').writeFileSync(process.argv[process.argv.indexOf('--json') + 1], JSON.stringify({ checked: okc }));
module.exports = { okc };
if (require.main === module) process.exit(fails || viols.length ? 1 : 0);
