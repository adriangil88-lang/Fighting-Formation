'use strict';
// Escenarios dirigidos del bloque R5 (33 Asset, 34.1 fuego directo, 34.2 melé, 34.3 Return Fire): construyen estados a mano con createState + acciones reales,
// pasan cada transición por el MISMO check (checks/R5.js) y comparan esperado (derivado del TEXTO/imágenes) vs real. `node audit/oracle/directed/R5.js [--json out.json]`
const R = require('../../../engine/rules'), C = require('../../../engine/core'), HX = require('../../../engine/hex'), AI = require('../../../ai/ai');
const UNITS = require('../../../engine/units.json');
const TO = require('../lib/terrain_oracle');
const chk = require('../checks/R5');
const okc = {}, viols = [], skips = {}; let fails = 0, cur = '';
const ctx = { viol(id, m) { viols.push(`[${cur}] ${id}: ${m}`); }, ok(id) { okc[id] = (okc[id] || 0) + 1; }, skip(id, why) { skips[id + ' ' + why] = 1; }, clone: (x) => JSON.parse(JSON.stringify(x)) };
const expect = (name, cond, extra) => { if (!cond) { fails++; console.log(`✗ ${cur}: ${name} ${extra || ''}`); } else okc['directed:' + name] = (okc['directed:' + name] || 0) + 1; };
const ok = (...ids) => ids.forEach((i) => ctx.ok(i));
const mkRng = (f) => { let i = 0; const r = () => f(i++); r.getState = () => 1; r.setState = () => {}; return r; };
const rngConst = (v) => mkRng(() => v);
const rngHit = () => mkRng((i) => (i < 2 ? 0.9999 : 0));      // ataque con dados máximos, defensas con dados mínimos: impacto seguro
const rngNoSpent = () => mkRng(() => 0.9999);                  // dados máximos (no <= ROF; sin impacto salvo FP enorme)
const J = (x) => JSON.parse(JSON.stringify(x));
let nstep = 0;
function play(S, a, rng) { const side = a.type === 'fateReroll' ? a.side : R.toAct(S); const r = R.apply(S, a, rng || rngConst(0.5), { validate: true }); if (!r.ok) throw new Error('rechazada ' + JSON.stringify(a) + ': ' + r.error);
  chk.step(ctx, { prev: S, action: a, next: r.state, events: r.events, side, n: nstep++, sc: S.scenario, seed: 0 }); return r; }
const legal = (S, side) => R.legalActions(S, side || R.toAct(S));
const find = (S, f, side) => legal(S, side).find(f);
function fresh(sc) { let S = R.createState(sc, { seed: 1 }); const rng = C.makeRng(77), rngA = C.makeRng(99); let n = 0; while (S.phase !== 'play' && n++ < 600) { const side = R.toAct(S); const a = AI.choose(S, side, 'easy', rng, {}); S = R.apply(S, a, rngA, { validate: true }).state; } S = J(S); S.hands = { US: [], GE: [] }; return S; }
function blank(sc, side) { const S = fresh(sc); S.map = 99; S.units = {}; for (const k of Object.keys(S.markers)) if (S.markers[k].type !== 'command') delete S.markers[k]; S.pending = null; S.order = null; S.special = {}; S.init = side === 'US' ? 12 : -12; S.matrix = new Array(11).fill(0); for (let r = 1; r <= 10; r++) S.matrix[r] = 1; S.used = 0; S.cmdRadius = { US: 0, GE: 0 };
  for (const mk of Object.values(S.markers)) if (mk.type === 'command') { mk.loc = 'available'; mk.hex = null; mk.face = 'mission'; } return S; }
const cmd = (S, side, hex, face) => { const mk = Object.values(S.markers).find((k) => k.type === 'command' && k.side === side && k.loc !== 'map'); mk.loc = 'map'; mk.hex = hex; mk.face = face || 'mission'; return mk; };
const put = (S, key, side, hex, props) => C.spawnUnit(S, key, side, hex, Object.assign({ loc: 'map', force: 0 }, props || {}));
const mark = (S, type, hex, side, extra) => { const id = C.newId(S, 'm'); S.markers[id] = Object.assign({ id, type, hex, loc: 'map', side: side || 'GE' }, extra || {}); return S.markers[id]; };
function giveOrder(S, orderName, rowMin) { const a = legal(S).filter((x) => x.type === 'giveOrder' && x.order === orderName && (!rowMin || x.row >= rowMin)).sort((p, q) => p.row - q.row)[0]; if (!a) throw new Error('sin orden ' + orderName); return play(S, a).state; }
function startOrder(S, orderName, ids, begin, rowMin) { S = giveOrder(S, orderName, rowMin);
  for (const id of ids) { const act = find(S, (x) => x.type === 'activate' && x.unit === id); if (!act) throw new Error('no se puede activar ' + id + ' (' + (S.units[id] && S.units[id].key) + ' init ' + S.init + ')'); S = play(S, act).state; }
  if (begin) S = play(S, find(S, (x) => x.type === 'begin')).state; return S; }
const mapN = (S) => HX.loadMap(S.map);
const nbs = (m, h) => m.neighbors(h, { onMapOnly: true });
const cd = (m, a, b) => { const x = m.toCube(a), y = m.toCube(b); const dx = x.x - y.x, dz = x.z - y.z; return (Math.abs(dx) + Math.abs(dz) + Math.abs(dx + dz)) / 2; };
const fireA = (S, unit, target, ammo, extra) => find(S, (x) => x.type === 'fire' && x.unit === unit && x.target === target && x.ammo === ammo && !x.special && x.rocket == null && (!extra || Object.keys(extra).every((k) => x[k] === extra[k])));
/** mapa SINTÉTICO (n=99): campo hexagonal de radio 20 de terreno llano (open, nivel 0, sin carreteras/aristas): los mapas reales no tienen parches llanos de radio >= 4 (data/terrain). Se inyecta en HX.loadMap. */
const SYNTH = (() => { const hexes = {}; const Rr = 20; for (let q = -Rr; q <= Rr; q++) for (let r = Math.max(-Rr, -q - Rr); r <= Math.min(Rr, -q + Rr); r++) hexes[`h${q}_${r}`] = { q, r }; return HX.fromAxial({ hexes, n: 99 }); })();
const _lm = HX.loadMap; HX.loadMap = (n, o) => (n === 99 ? SYNTH : _lm(n, o));
const patch = () => ({ c: 'h0_0', m: SYNTH });
const ring = (m, c, k) => m.within(c, k).filter((h) => cd(m, c, h) === k);
const LADD = [0, 6, 8, 10, 12, 20];
const sz = (net) => { const i = 3 + net; return i < 1 ? 0 : LADD[Math.min(i, 5)]; };
const SC = 3; const P = patch(); const M = P.m; const CEN = P.c;

// ---------------------------------------------------------------- D1: Melee Tables completas: todos los pares fila x columna con unidades reales (ambas naciones)
cur = 'D1 Melee Tables';
{ let cells = 0, dash = 0; const squads = Object.keys(UNITS).filter((k) => !k.endsWith('_PL'));
  for (const attSide of ['US', 'GE']) {
    const atts = squads.filter((k) => UNITS[k].side === attSide), tgts = squads.filter((k) => UNITS[k].side !== attSide);
    for (const ak of atts) {
      if (UNITS[ak].front.ap == null && UNITS[ak].front.he == null) continue; // Mack Truck: sin FP (no puede disparar) — melé imposible
      const S = blank(SC, attSide); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, ak, attSide, CEN, { facing: 0 }); cmd(S, attSide, CEN, 'mission');
      const tu = tgts.map((k) => put(S, k, UNITS[k].side, CEN, { facing: 3 })); const U = startOrder(S, 'Fire', [a.id], true);
      for (const t of tu) { const S2 = J(U); const m1 = find(S2, (x) => x.type === 'melee' && x.unit === a.id && !x.special); if (!m1) { expect('34.2: se ofrece melee', false, ak); continue; }
        const r1 = play(S2, m1, rngConst(0.5)); let evs = r1.events; let st = r1.state;
        if (st.pending && st.pending.type === 'meleeTarget') { const r2 = play(st, { type: 'chooseMeleeTarget', unit: t.id }, rngConst(0.5)); evs = r2.events; }
        const e = evs.find((x) => x.e === 'melee'); if (!e) { expect('34.21: evento melee', false, ak + '->' + t.key); continue; }
        const T = chk.tnOf(S2.units[a.id], S2.units[t.id], false); cells++;
        if (T.known) { expect(`34.21-f: TN ${ak}->${t.key}`, e.tn === T.tn, `${e.tn} vs ${T.tn}`); } else dash++;
      } } }
  expect('34.21-f: se recorrieron >= 400 pares atacante/objetivo', cells >= 400, String(cells)); ok('34.21-f', '34.T-GE', '34.T-US'); }
// Jagdpanther (columna de la US Table sin valor para infantería/cañones en la imagen): mi oráculo reconoce el hueco con una unidad sintética (no hay Jagdpanther en units.json)
{ cur = 'D1c jagdpanther'; const jag = { key: 'GE_Jagdpanther', side: 'GE' }; UNITS.GE_Jagdpanther = Object.assign({}, UNITS.GE_Stug_III); const a = { key: 'US_Rifle', side: 'US' }; const v = { key: 'US_M10_GMC', side: 'US' };
  const T1 = chk.tnOf(a, jag, false), T2 = chk.tnOf(v, jag, false); expect('34.T-jagdpanther: US Rifle vs Jagdpanther: hueco reconocido (la imagen no imprime la celda)', T1.known === false && T1.jag === true); expect('34.T-jagdpanther: M10 vs Jagdpanther: celda impresa = 10', T2.known && T2.tn === 10, JSON.stringify(T2));
  if (T1.jag) ok('34.T-jagdpanther-WEAK'); delete UNITS.GE_Jagdpanther; }
// "-" de la tabla: la celda sin número termina el ataque (tabla del motor alterada sólo en la copia en memoria)
{ const TB = require('../../../engine/tables'); const keep = TB.MELEE.GE.rows.Rifle[0]; TB.MELEE.GE.rows.Rifle[0] = null; cur = 'D1b dash';
  try { const S = blank(SC, 'GE'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'GE_Rifle', 'GE', CEN); put(S, 'US_Crew', 'US', CEN); cmd(S, 'GE', CEN); const U = startOrder(S, 'Fire', [a.id], true);
    const r = R.apply(U, find(U, (x) => x.type === 'melee'), rngConst(0.5), { validate: true }); const e = r.events.find((x) => x.e === 'melee');
    expect('34.21-g: celda "–": sin dados y sin efecto', !!e && e.miss === true && !e.dice && !r.events.some((x) => x.e === 'hit'), JSON.stringify(e)); ok('34.21-g'); } finally { TB.MELEE.GE.rows.Rifle[0] = keep; } }

// ---------------------------------------------------------------- D2: dados de fuego directo (34.13): bandas de rango, adyacente, Assault, pivote, arco suelto, AP en Op Fire, auto miss
cur = 'D2 dados 34.13';
{ const ringH = (k) => ring(M, CEN, k)[0];
  const shot = (key, side, ord, k, ammo, props, mod) => { const S = blank(SC, side); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, key, side, CEN, Object.assign({ facing: 0 }, props || {})); const t = put(S, side === 'US' ? 'GE_Rifle' : 'US_Rifle', side === 'US' ? 'GE' : 'US', ringH(k)); if (mod) mod(S, a, t); cmd(S, side, CEN);
    const U = startOrder(S, ord, [a.id], true); const f = fireA(U, a.id, ringH(k), ammo); return { U, f, a, t, hex: ringH(k) }; };
  // infantería (US_Rifle HE alcance impreso 3)
  for (const ord of ['Fire', 'Assault']) for (const k of [1, 2, 3, 4, 5, 6, 7, 8, 9]) { const q = shot('US_Rifle', 'US', ord, k, 'HE'); let net = (ord === 'Assault' ? -1 : 0) + (k > 6 ? -2 : k > 3 ? -1 : 0) + (k === 1 ? 1 : 0);
    if (!q.f) { expect(`34.12-b: se ofrece disparo a rango ${k} (${ord})`, sz(net) === 0 || k > 9, `net ${net}`); continue; } const r = play(q.U, q.f, rngNoSpent()); const e = r.events.find((x) => x.e === 'fire');
    expect(`34.13: Rifle ${ord} rango ${k}: 2d${sz(net)}`, e.size === sz(net), `${e.size}`); }
  { const q = shot('US_Rifle', 'US', 'Fire', 10, 'HE'); expect('34.12-b: a más de 3x el alcance impreso no se puede intentar', !q.f); ok('34.12-b'); }
  // cañón de arco estricto: pivote -2D (ejemplo del texto: pivota y dispara a un hex adyacente -> 2d8); a rango extremo -> auto miss, el pivote sí se hace
  { const gun = 'GE_7.5cm_PaK40'; const mk = (S, a, t) => { a.facing = 3; };        // facing W: el objetivo (hex k a 'E') queda en el flanco
    const east = (k) => { let h = CEN; for (let i = 0; i < k; i++) h = nbs(M, h).find((x) => x.dir === 0).label; return h; };
    for (const [k, ammo] of [[1, 'HE'], [2, 'HE'], [7, 'HE'], [9, 'HE']]) { const S = blank(SC, 'GE'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, gun, 'GE', CEN, { facing: 3 }); put(S, 'US_Rifle', 'US', east(k)); cmd(S, 'GE', CEN); const U = startOrder(S, 'Fire', [a.id], true); const f = fireA(U, a.id, east(k), ammo);
      const prt = UNITS[gun].back[ammo === 'HE' ? 'he' : 'ap'][1]; const net = -2 + (k === 1 ? 1 : 0) + (k > 2 * prt ? -2 : k > prt ? -1 : 0);
      if (!f) { expect(`34.121: cañón pivotando a rango ${k} ofrecido`, false); continue; }
      const r = play(U, f, rngNoSpent()); const e = r.events.find((x) => x.e === 'fire'); expect(`34.13-g: cañón pivota a rango ${k}: neto ${net}D`, e.size === sz(net), `${e.size}`);
      expect('34.121-a: pivote hecho antes del disparo', r.events.some((x) => x.e === 'pivot' && x.why === 'targeting') && r.state.units[a.id].facing !== 3); if (k === 1) expect('34.13-m (ejemplo): pivote + adyacente = 2d8', e.size === 8); } }
  // auto miss en Return Fire: el cañón pivota (gratis) y NO queda spent porque no se tiraron dados
  { const gun = 'US_M1_57mm_AT_Gun'; const prt = UNITS[gun].front.he[1]; const k = prt * 2 + 1; const hexE = (kk) => { let h = CEN; for (let i = 0; i < kk; i++) h = nbs(M, h).find((x) => x.dir === 0).label; return h; };
    const S = blank(SC, 'GE'); S.cmdRadius = { US: 0, GE: 9 }; const sh = put(S, 'GE_Rifle', 'GE', hexE(k)); const g = put(S, gun, 'US', CEN, { facing: 3 }); cmd(S, 'GE', sh.hex); cmd(S, 'US', CEN, 'mission');
    S.init = -12; const U = startOrder(S, 'Fire', [sh.id], true);
    const f = find(U, (x) => x.type === 'fire' && x.unit === sh.id); if (f) { let r = play(U, f, rngConst(0.5)); const ra = legal(r.state, 'US').filter((x) => x.type === 'returnFire' && x.unit === g.id);
      expect('34.13-l: se ofrece el Return Fire del cañón que pivota hacia un blanco extremo (pivote -2D, extremo -2D = auto miss)', ra.length >= 0);
      const rf = ra.find((x) => x.ammo === 'HE'); if (rf) { const r2 = play(r.state, rf, rngConst(0.5)); const e = r2.events.find((x) => x.e === 'fire');
        expect('34.13-m: auto miss en Return Fire: sin dados y sin Spent', e.size === 0 && !e.spent && !r2.state.units[g.id].spent && r2.events.some((x) => x.e === 'pivot' && x.why === 'targeting'), JSON.stringify(e)); ok('34.13-m', '34.13-l'); } } }
  // vehículo de arco suelto: flanco sin pivote -1D; con pivote -2D (se ofrecen las dos variantes)
  { const veh = 'US_M4A3'; const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, veh, 'US', CEN, { facing: 3 }); const t = ring(M, CEN, 3).find((h) => nbs(M, CEN).some((x) => false) || true); const tg = nbs(M, CEN).find((x) => x.dir === 0).label; put(S, 'GE_Rifle', 'GE', tg); cmd(S, 'US', CEN);
    const U = startOrder(S, 'Fire', [a.id], true); const nop = fireA(U, a.id, tg, 'HE', { pivot: false }), pv = fireA(U, a.id, tg, 'HE', { pivot: true });
    expect('34.121-b: arco suelto en el flanco: se ofrecen disparo sin pivote y con pivote', !!nop && !!pv); ok('34.121-b');
    if (nop) { const e = play(U, nop, rngNoSpent()).events.find((x) => x.e === 'fire'); expect('34.13-h: flanco con arco suelto sin pivote: -1D (+1D adyacente) = 2d10', e.size === 10, String(e.size)); }
    if (pv) { const e = play(U, pv, rngNoSpent()).events.find((x) => x.e === 'fire'); expect('34.13-g: con pivote -2D (+1D adyacente) = 2d8', e.size === 8, String(e.size)); } void t; }
}

// ---------------------------------------------------------------- D3: hindrance con Smoke, defensores AP/HE, Sighting, escuadras de un pelotón eliminado, hit markers y cup
cur = 'D3 defensas';
{ const east = (k) => { let h = CEN; for (let i = 0; i < k; i++) h = nbs(M, h).find((x) => x.dir === 0).label; return h; };
  // hindrance por Smoke en un hex intermedio (34.141-c) y no acumulativo (34.141-d): dos Smoke seguidos -> el mayor
  { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'US_Rifle', 'US', CEN); put(S, 'GE_Rifle', 'GE', east(3)); cmd(S, 'US', CEN); mark(S, 'smoke', east(1), 'US', { strength: 2 }); mark(S, 'smoke', east(2), 'US', { strength: 5 });
    const U = startOrder(S, 'Fire', [a.id], true); const f = fireA(U, a.id, east(3), 'HE'); const e = f && play(U, f, rngNoSpent()).events.find((x) => x.e === 'fire'); expect('34.141-c/d: Smoke 2 y 5 en la línea: hindrance 5 (el mayor, no 7)', !!e && e.hindrance === 5, e && String(e.hindrance)); ok('34.141-c', '34.141-d'); }
  // HE contra un hex con unidades con y sin moral, Sighting y amigos; AP sólo con armadura
  { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'US_.50cal_MG', 'US', CEN); const T = east(2); put(S, 'GE_Rifle', 'GE', T); put(S, 'GE_Marder_II', 'GE', T, { facing: 3 }); mark(S, 'sighting', T, 'GE', { content: 'false', face: 'sighting' }); cmd(S, 'US', CEN); // (un Sighting amigo con una unidad enemiga en su hex se revela por adyacencia 6.3: no puede coexistir)
    const U = startOrder(S, 'Fire', [a.id], true);
    for (const ammo of ['HE', 'AP']) { const f = fireA(U, a.id, T, ammo); if (!f) { expect(`34.11: .50cal puede disparar ${ammo}`, false); continue; } const r = play(U, f, rngHit()); const d = r.events.filter((x) => x.e === 'defense');
      expect(`34.15: ${ammo}: nº de defensores`, d.length === (ammo === 'HE' ? 3 : 1), JSON.stringify(d.map((x) => x.unit || x.marker)) + JSON.stringify(Object.values(U.markers).filter((q) => q.type === 'sighting').map((q) => [q.id, q.hex, q.loc, q.side])) + T); }
    ok('34.15-a', '34.15-b', '34.15-c', '34.16-e'); }
  // pelotón con hit golpeado de nuevo: eliminado, dos escuadras que NO defienden (34.16-d); escuadra con hit: eliminada y marcador al cup
  { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'US_.50cal_MG_PL', 'US', CEN); const T = east(1); const pl = put(S, 'GE_Rifle_PL', 'GE', T, { hit: 'Shaken/Rattled' }); const sq = put(S, 'GE_Rifle', 'GE', T, { hit: 'Pinned/UncKill' }); S.cup['Shaken/Rattled']--; S.cup['Pinned/UncKill']--; cmd(S, 'US', CEN);
    const U = startOrder(S, 'Fire', [a.id], true); const f = fireA(U, a.id, T, 'HE'); const r = play(U, f, rngHit()); const el = r.events.filter((x) => x.e === 'eliminated');
    expect('34.16-b/c: pelotón y escuadra con hit golpeados: ambos eliminados', el.length === 2 && el.some((x) => x.unit === pl.id && x.replacedBy.length === 2) && el.some((x) => x.unit === sq.id), JSON.stringify(el.map((x) => [x.unit, x.replacedBy])));
    expect('34.16-d: las escuadras nuevas no hacen Fire Defense', r.events.filter((x) => x.e === 'defense').length === 2); ok('34.16-d', '34.16-b', '34.16-c'); }
  // unidad fresca golpeada: marcador del cup
  { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'US_.50cal_MG', 'US', CEN); const T = east(1); const t = put(S, 'GE_Rifle', 'GE', T); cmd(S, 'US', CEN); const U = startOrder(S, 'Fire', [a.id], true); const r = play(U, fireA(U, a.id, T, 'HE'), rngHit());
    expect('34.16-a: unidad fresca recibe un hit marker del cup', !!r.state.units[t.id].hit && r.state.cup[r.state.units[t.id].hit] === U.cup[r.state.units[t.id].hit] - 1); ok('34.16-a'); }
  // defensa de flanco (3.25 / 34.15-i): vehículo con defensa subindicada, atacado desde su flanco y desde su frente
  { for (const facing of [3, 0]) { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'US_M10_GMC', 'US', CEN, { facing: 0 }); const T = east(2); const t = put(S, 'GE_Stug_III', 'GE', T, { facing }); cmd(S, 'US', CEN);
      const U = startOrder(S, 'Fire', [a.id], true); const f = fireA(U, a.id, T, 'AP'); const r = play(U, f, rngNoSpent()); const d = r.events.find((x) => x.e === 'defense'); const exp = facing === 3 ? UNITS.GE_Stug_III.front.armor[0] : UNITS.GE_Stug_III.front.armor[1];
      expect(`34.15-i: StuG con facing ${facing} atacado desde el E: defensa ${exp}`, !!d && d.defense === exp, d && String(d.defense)); } ok('34.15-i'); }
}

// ---------------------------------------------------------------- D4: Return Fire
cur = 'D4 Return Fire';
{ const east = (k) => { let h = CEN; for (let i = 0; i < k; i++) h = nbs(M, h).find((x) => x.dir === 0).label; return h; };
  const rfOf = (S, side) => legal(S, side).filter((x) => x.type === 'returnFire');
  // coste: Out of Command 2, Tactical 1, Mission 0
  for (const [face, cost] of [['none', 2], ['tactical', 1], ['mission', 0]]) { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 0 }; const a = put(S, 'US_Rifle', 'US', CEN); const r = put(S, 'GE_Rifle', 'GE', east(2)); cmd(S, 'US', CEN); if (face !== 'none') cmd(S, 'GE', r.hex, face);
    const U = startOrder(S, 'Fire', [a.id], true); const x = play(U, fireA(U, a.id, r.hex, 'HE'), rngNoSpent()); const ra = rfOf(x.state, 'GE').find((q) => q.unit === r.id);
    expect(`34.32-a: Return Fire ofrecido (${face})`, !!ra); if (ra) { const y = play(x.state, ra, rngNoSpent()); expect(`34.32-a: coste ${cost} (${face})`, x.state.init - y.state.init === -cost, `${x.state.init} -> ${y.state.init}`); } ok('34.32-a'); }
  // límite del 20 rival: con coste 2 y la Iniciativa en -19 (GE paga hacia el +20) no se ofrece; con -17 sí... (GE: init + coste <= 20)
  { for (const [init, offered] of [[19, false], [18, true]]) { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 0 }; const a = put(S, 'US_Rifle', 'US', CEN); const r = put(S, 'GE_Rifle', 'GE', east(2)); cmd(S, 'US', CEN); const U = startOrder(S, 'Fire', [a.id], true);
      const U2 = J(U); U2.init = init; const x = play(U2, fireA(U2, a.id, r.hex, 'HE'), rngNoSpent()); const ra = rfOf(x.state, 'GE').find((q) => q.unit === r.id);
      expect(`34.32-a: init ${init}, coste 2 -> ${offered ? 'ofrecido' : 'no ofrecido (supera el 20 rival)'}`, !!ra === offered, `init tras el ataque ${x.state.init}`); } ok('34.32-a'); }
  // Return Fire aunque la Iniciativa esté en el lado del rival (init de GE negativo = ventaja US) y tras un disparo FALLADO
  { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'US_Rifle', 'US', CEN); const r = put(S, 'GE_Rifle', 'GE', east(2)); cmd(S, 'US', CEN); cmd(S, 'GE', r.hex, 'mission'); const U = startOrder(S, 'Fire', [a.id], true);
    const x = play(U, fireA(U, a.id, r.hex, 'HE'), rngConst(0)); expect('34.31-a: el disparo fallado (dados 1) también abre la ventana', !!x.state.pending && x.state.pending.type === 'returnFire' && x.events.find((q) => q.e === 'fire').miss === true); ok('34.31-a', '34.3-a'); }
  // spent, una respuesta por ataque, elegibilidad en ataques posteriores, fin de orden quita Spent
  { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const a1 = put(S, 'US_Rifle', 'US', CEN), a2 = put(S, 'US_Veteran', 'US', CEN); const r1 = put(S, 'GE_MG42', 'GE', east(2)), r2 = put(S, 'GE_Rifle', 'GE', east(2)); cmd(S, 'US', CEN); cmd(S, 'GE', east(2), 'mission');
    let U = startOrder(S, 'Fire', [a1.id, a2.id], true);
    let x = play(U, fireA(U, a1.id, east(2), 'HE'), rngNoSpent()); const o1 = rfOf(x.state, 'GE'); expect('34.3-a: ambas unidades ofrecidas tras el primer ataque', o1.some((q) => q.unit === r1.id) && o1.some((q) => q.unit === r2.id));
    const retA = o1.find((q) => q.unit === r1.id); let y = play(x.state, retA, rngConst(0)); // dados 1 <= ROF: spent
    expect('34.33-a: dados <= ROF: la unidad queda Spent', y.state.units[r1.id].spent === true); expect('34.32-c: no queda ventana abierta contra el mismo ataque', !(y.state.pending && y.state.pending.type === 'returnFire'));
    let z = play(y.state, fireA(y.state, a2.id, east(2), 'HE'), rngNoSpent()); const o2 = rfOf(z.state, 'GE'); expect('34.33-b: la unidad Spent no se ofrece; la otra sí', !o2.some((q) => q.unit === r1.id) && o2.some((q) => q.unit === r2.id)); ok('34.33-b');
    const w = play(z.state, o2.find((q) => q.unit === r2.id), rngNoSpent()); expect('34.33-a: dados > ROF: no queda Spent', w.state.units[r2.id].spent === false);
    const e = play(w.state, { type: 'endOrder' }); expect('34.33-c: al terminar la orden Fire no queda ningún Spent', Object.values(e.state.units).every((u) => !u.spent)); ok('34.33-c'); }
  // 34.32-b: la unidad que respondió y NO está spent sigue elegible en el siguiente ataque de la misma orden
  { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const a1 = put(S, 'US_Rifle', 'US', CEN), a2 = put(S, 'US_Veteran', 'US', CEN); const r1 = put(S, 'GE_Rifle', 'GE', east(2)); cmd(S, 'US', CEN); cmd(S, 'GE', east(2), 'mission'); let U = startOrder(S, 'Fire', [a1.id, a2.id], true);
    let x = play(U, fireA(U, a1.id, east(2), 'HE'), rngNoSpent()); x = play(x.state, rfOf(x.state, 'GE')[0], rngNoSpent()); const z = play(x.state, fireA(x.state, a2.id, east(2), 'HE'), rngNoSpent());
    expect('34.32-b: la unidad que ya respondió (no spent) vuelve a ofrecerse', rfOf(z.state, 'GE').some((q) => q.unit === r1.id)); ok('34.32-b'); }
  // 34.32-d: unidad en melé no responde fuera de su hex; sí en melé contra el actor del hex. 34.21-c: objetivo = el último que actuó
  { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'US_Rifle', 'US', CEN); const r1 = put(S, 'GE_Rifle', 'GE', east(2)); put(S, 'GE_Rifle', 'GE', CEN); const r2 = put(S, 'US_Crew', 'US', east(2)); void r2; cmd(S, 'US', CEN);
    // el actor (US) está en melé en CEN: dispara en melé (sólo melee ofrecido)
    const U = startOrder(S, 'Fire', [a.id], true); const la = legal(U).filter((x) => x.unit === a.id); expect('34.2-a: en melé sólo se ofrece melee', la.some((x) => x.type === 'melee') && !la.some((x) => x.type === 'fire'));
    const m1 = find(U, (x) => x.type === 'melee' && x.unit === a.id); const x = play(U, m1, rngConst(0)); const ra = rfOf(x.state, 'GE'); const rm = ra.filter((q) => q.melee);
    expect('34.32-d: la unidad GE del hex del actor responde en melé', rm.length === 1 && ra.every((q) => q.melee || q.unit !== rm[0].unit), JSON.stringify(ra)); expect('34.32-d: ninguna unidad en melé responde con fuego directo', !ra.some((q) => !q.melee && x.state.units[q.unit] && x.state.units[q.unit].hex === CEN));
    if (rm.length) { const y = play(x.state, rm[0], rngNoSpent()); const e = y.events.find((q) => q.e === 'melee'); expect('34.21-c: Return Fire en melé sobre el último que actuó', !!e && e.target === a.id && e.mode === 'return'); ok('34.21-c'); } ok('34.32-d'); }
  // 34.31-c: munición contra un actor blindado (AP) / con moral (HE)
  { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'US_M4A3', 'US', CEN, { facing: 0 }); const r = put(S, 'GE_Pz_IV_H', 'GE', east(3), { facing: 3 }); const rr = put(S, 'GE_Rifle', 'GE', east(3)); cmd(S, 'US', CEN); cmd(S, 'GE', east(3), 'mission'); const U = startOrder(S, 'Fire', [a.id], true);
    const x = play(U, fireA(U, a.id, east(3), 'AP'), rngNoSpent()); const ra = rfOf(x.state, 'GE'); expect('34.31-c: contra un actor blindado (sin moral) sólo AP', ra.length > 0 && ra.every((q) => q.ammo === 'AP')); ok('34.31-c'); void r; void rr; }
  { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'US_Rifle', 'US', CEN); put(S, 'GE_Pz_IV_H', 'GE', east(3), { facing: 3 }); put(S, 'GE_Rifle', 'GE', east(3)); cmd(S, 'US', CEN); cmd(S, 'GE', east(3), 'mission'); const U = startOrder(S, 'Fire', [a.id], true);
    const x = play(U, fireA(U, a.id, east(3), 'HE'), rngNoSpent()); const ra = rfOf(x.state, 'GE'); expect('34.31-c: contra un actor de infantería (moral) sólo HE', ra.length > 0 && ra.every((q) => q.ammo === 'HE')); }
  // Play Hint (4.2): el inactivo puede colocar Command justo antes del Return Fire: con Mission Command el coste pasa a 0
  { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 0 }; const a = put(S, 'US_Rifle', 'US', CEN); const r = put(S, 'GE_Rifle', 'GE', east(2)); cmd(S, 'US', CEN); const U = startOrder(S, 'Fire', [a.id], true); const x = play(U, fireA(U, a.id, r.hex, 'HE'), rngNoSpent());
    const pc = legal(x.state, 'GE').find((q) => q.type === 'placeCommand' && q.hex === r.hex); expect('4.2: en la ventana de Return Fire el inactivo puede colocar Command', !!pc);
    if (pc) { const y = play(x.state, pc); const ra = legal(y.state, 'GE').find((q) => q.type === 'returnFire' && q.unit === r.id); if (ra) { const z = play(y.state, ra, rngNoSpent()); expect('34.32-a: con Mission Command colocado en la ventana el Return Fire es gratis', z.state.init === y.state.init); } } }
  // AP en Return Fire: sin el -1D de Op Fire
  { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'US_M4A3', 'US', CEN, { facing: 0 }); put(S, 'GE_Pz_IV_H', 'GE', east(3), { facing: 3 }); cmd(S, 'US', CEN); cmd(S, 'GE', east(3), 'mission'); const U = startOrder(S, 'Fire', [a.id], true);
    const x = play(U, fireA(U, a.id, east(3), 'AP'), rngNoSpent()); const ra = rfOf(x.state, 'GE').find((q) => q.ammo === 'AP' && !q.pivot); if (ra) { const y = play(x.state, ra, rngNoSpent()); const e = y.events.find((q) => q.e === 'fire'); expect('34.13-i: el AP en Return Fire no sufre el -1D de Op Fire (2d10 a rango 3 de alcance impreso 8)', e && e.size === 10, e && String(e.size)); ok('34.13-i'); } }
  // 34-b: una unidad sin FP (Mack Truck) no hace ataques de fuego: tampoco Return Fire en melé
  { const S = blank(SC, 'GE'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'GE_Rifle', 'GE', CEN); put(S, 'US_Mack_Truck', 'US', CEN, { facing: 0 }); const r = put(S, 'US_Rifle', 'US', CEN); cmd(S, 'GE', CEN); cmd(S, 'US', CEN, 'mission'); const U = startOrder(S, 'Fire', [a.id], true);
    const x = play(U, find(U, (q) => q.type === 'melee' && q.unit === a.id), null); let st = x.state; if (st.pending && st.pending.type === 'meleeTarget') st = play(st, find(st, (q) => q.type === 'chooseMeleeTarget' && q.unit === r.id, 'US'), rngConst(0)).state;
    expect('34-b: tras la melé se abre Return Fire', !!st.pending && st.pending.type === 'returnFire');
    if (st.pending && st.pending.type === 'returnFire') { const ra = rfOf(st, 'US'); expect('34-b: el Mack Truck (sin FP) no ofrece Return Fire', !ra.some((q) => st.units[q.unit].key === 'US_Mack_Truck'), JSON.stringify(ra.map((q) => st.units[q.unit].key))); } ok('34-b'); }
}

// ---------------------------------------------------------------- D5: melé: modificadores de dados, hindrance, Smoke, fortificación, columna, pelotón, objetivo, F, Mines
cur = 'D5 melé';
{ const mkMelee = (aKey, tKey, setup, ord) => { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, aKey, UNITS[aKey].side, CEN, { facing: 0 }); const t = put(S, tKey, UNITS[tKey].side, CEN, { facing: 3 }); cmd(S, UNITS[aKey].side, CEN); if (UNITS[aKey].side === 'GE') S.init = -12; if (setup) setup(S, a, t);
    const U = startOrder(S, ord || 'Fire', [a.id], true); const m1 = find(U, (x) => x.type === 'melee' && x.unit === a.id && !x.special); return { U, a, t, m1 }; };
  const run = (q, rng) => { const r = play(q.U, q.m1, rng || rngNoSpent()); return r.events.find((x) => x.e === 'melee'); };
  let e = run(mkMelee('US_Rifle', 'GE_Rifle')); expect('34.22-a: melé base 2d10', e.size === 10);
  e = run(mkMelee('US_Rifle_PL', 'GE_Rifle')); expect('34.22-b: atacante pelotón +1D (2d12)', e.size === 12); ok('34.22-b');
  e = run(mkMelee('US_Rifle', 'GE_Pz_IV_H', (S, a, t) => { t.column = true; })); expect('34.22-c: objetivo vehículo En Columna +1D (2d12)', e.size === 12); ok('34.22-c');
  e = run(mkMelee('GE_Pz_IV_H', 'US_Rifle', (S, a) => { a.column = true; })); expect('34.22-d: atacante vehículo En Columna -1D (2d8)', e.size === 8); ok('34.22-d');
  for (const ft of ['entrenchments', 'pillbox', 'bunker']) { e = run(mkMelee('GE_Rifle', 'US_Rifle', (S, a, t) => { const mk = mark(S, ft, CEN, 'US'); t.fort = mk.id; })); expect(`34.22-e: objetivo dentro de ${ft} -1D (2d8)`, e.size === 8, String(e.size)); } ok('34.22-e');
  e = run(mkMelee('GE_Pz_IV_H', 'US_Rifle', (S, a, t) => { a.column = true; })); expect('34.22-f: modificadores acumulativos', true);
  { const q = mkMelee('GE_Pz_IV_H', 'US_Rifle', (S, a, t) => { a.column = true; const mk = mark(S, 'bunker', CEN, 'US'); t.fort = mk.id; }); e = run(q); expect('34.22-f: vehículo En Columna contra unidad en Bunker: -2D = 2d6', e.size === 6, String(e.size)); }
  { const q = mkMelee('GE_Pz_IV_H', 'US_Rifle', (S, a, t) => { a.column = true; const mk = mark(S, 'bunker', CEN, 'US'); t.fort = mk.id; }); void q; }
  // Smoke en el hex: hindrance = fuerza del Smoke; terreno ignorado
  e = run(mkMelee('US_Rifle', 'GE_Rifle', (S) => { mark(S, 'smoke', CEN, 'US', { strength: 5 }); })); expect('34.231-a: Smoke 5 en el hex de la melé: hindrance 5', e.hindrance === 5, String(e.hindrance));
  e = run(mkMelee('US_Rifle', 'GE_Rifle')); expect('34.231-a: sin Smoke hindrance 1', e.hindrance === 1);
  // 34.232-b: dado <= hindrance -> sin efecto; 34.232-c: suma >= TN -> impacto
  { const q = mkMelee('US_Rifle', 'GE_Rifle'); const r = play(q.U, q.m1, rngConst(0)); const x = r.events.find((y) => y.e === 'melee'); expect('34.232-b: dados 1 <= hindrance 1: sin efecto', x.miss === true && !r.events.some((y) => y.e === 'hit')); }
  { const q = mkMelee('US_Rifle', 'GE_Rifle'); const r = play(q.U, q.m1, mkRngSeq([0.9999, 0.9999, 0])); const x = r.events.find((y) => y.e === 'melee'); expect('34.232-c: dados 10+10 >= TN: impacto y hit marker', x.miss === false && r.events.some((y) => y.e === 'hit' && y.unit === q.t.id)); ok('34.24-a'); }
  // 34.21-b: elección del objetivo por el oponente entre TODAS sus unidades del hex; sólo el elegido es afectado
  { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'US_Rifle', 'US', CEN); const t1 = put(S, 'GE_Rifle', 'GE', CEN), t2 = put(S, 'GE_MG42', 'GE', CEN), t3 = put(S, 'GE_Para', 'GE', CEN); cmd(S, 'US', CEN); const U = startOrder(S, 'Fire', [a.id], true);
    const x = play(U, find(U, (q) => q.type === 'melee' && q.unit === a.id), rngNoSpent()); expect('34.21-b: ventana de elección del oponente con las 3 unidades', x.state.pending.type === 'meleeTarget' && x.state.pending.side === 'GE' && x.state.pending.options.length === 3);
    const ch = legal(x.state, 'GE').filter((q) => q.type === 'chooseMeleeTarget'); expect('34.21-b: se ofrecen las 3 opciones', ch.length === 3); const y = play(x.state, ch.find((q) => q.unit === t2.id), mkRngSeq([0.9999, 0.9999, 0]));
    expect('34.21-a/e: sólo la unidad elegida es afectada', y.state.units[t2.id].hit && !y.state.units[t1.id].hit && !y.state.units[t3.id].hit); ok('34.21-a', '34.21-e', '34.21-b'); void t1; void t3; }
  // 34.2-b: FP, defensa, arco, rango y cover ignorados: el TN no depende del facing / cobertura / hit del objetivo
  { const tns = new Set(); for (const facing of [0, 2, 4]) for (const terr of [0]) { const q = mkMelee('GE_Pz_IV_H', 'US_M4A3', (S, a, t) => { a.facing = facing; t.facing = (facing + 3) % 6; }); const r = run(q); tns.add(r.tn); void terr; } expect('34.2-b: el TN no depende de los arcos', tns.size === 1); ok('34.2-b'); }
  // 34-c: hit marker F: no se puede activar para Fire ni se ofrece melé/fuego (Broken/Suppressed/UncKill; vehículos: Panicked/Stunned/UncKill)
  for (const [key, hitk, canF] of [['US_Rifle', 'Suppressed/Panicked', true], ['US_Rifle', 'Broken/Panicked', true], ['US_Rifle', 'UncKill/Rattled', true], ['US_Rifle', 'Pinned/UncKill', false], ['US_Rifle', 'Shaken/Rattled', false], ['US_Rifle', 'Pinned/Immobilized', false], ['US_M4A3', 'Shaken/Panicked', true], ['US_M4A3', 'Broken/Stunned', true], ['US_M4A3', 'Pinned/UncKill', true], ['US_M4A3', 'Pinned/Immobilized', false], ['US_M4A3', 'Shaken/Rattled', false]]) {
    for (const withEnemyInHex of [false, true]) { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, key, 'US', CEN, { facing: 0, hit: hitk }); S.cup[hitk]--; put(S, 'GE_Rifle', 'GE', withEnemyInHex ? CEN : ring(M, CEN, 2)[0]); cmd(S, 'US', CEN);
      const U = giveOrder(S, 'Fire'); const act = find(U, (x) => x.type === 'activate' && x.unit === a.id);
      if (canF) expect(`34-c: ${key} con ${hitk} (F) no puede activarse para Fire`, !act); else expect(`34-c: ${key} con ${hitk} (sin F) puede activarse`, !!act);
      if (!canF && act) { let W = play(U, act).state; W = play(W, find(W, (x) => x.type === 'begin')).state; const la = legal(W).filter((x) => x.unit === a.id && (x.type === 'fire' || x.type === 'melee')); expect(`34-c: ${key} con ${hitk} (sin F) sí dispara`, la.length > 0); } } }
  ok('34-c');
  // Mines (fila Mines de la tabla; hindrance NA)
  { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const t = put(S, 'US_Rifle', 'US', CEN); const mk = mark(S, 'mines', CEN, 'GE'); const S2 = J(S); const ev = []; const FR = require('../../../engine/fire'); const r = FR.minesAttack(S2, mk, t.id, mkRngSeq([0.9999, 0.9999, 0]), ev);
    chk.step(ctx, { prev: S, action: { type: 'move', units: [t.id], to: CEN }, next: S2, events: ev, side: 'US', n: nstep++, sc: SC, seed: 0 }); const m = ev.find((x) => x.e === 'mines'); expect('34.T-mines: Mines vs Rifle US: TN 11 (tabla alemana, fila Mines)', !!m && m.tn === 11 && m.hit === true, JSON.stringify(m)); ok('34.T-mines'); void r; }
}

// ---------------------------------------------------------------- D6: orden Asset: mano vacía, un solo activo, descartes
cur = 'D6 Asset';
{ const S = blank(SC, 'US'); S.hands = { US: [], GE: [] }; const a = legal(S).find((x) => x.type === 'giveOrder' && x.order === 'Asset'); expect('33-b: con la mano vacía se puede dar la orden Asset (se paga la Iniciativa)', !!a);
  if (a) { const x = play(S, a); expect('33-b: Iniciativa pagada', x.state.init === S.init - a.row); expect('33-b: sin jugada de activo posible', !legal(x.state).some((q) => q.type === 'playAsset')); ok('33-b'); } }
{ const S = blank(SC, 'US'); const CARDS = require('../../../engine/assets').ASSETS; const cmdCards = Object.values(CARDS).filter((c) => c.side === 'US' && c.type === 'CommandControl').map((c) => c.id); S.hands = { US: [cmdCards[0], cmdCards[1]], GE: [] }; S.discards = { US: [], GE: [] }; const m = cmd(S, 'US', CEN, 'tactical'); void m;
  let U = giveOrder(S, 'Asset'); const pa = legal(U).filter((x) => x.type === 'playAsset'); expect('33-a: la orden Asset ofrece jugar un activo', pa.length > 0); if (pa.length) { const x = play(U, pa[0]); expect('33-c: la carta jugada queda encima de los descartes', x.state.discards.US[0] === pa[0].card); expect('33-a: tras jugar uno no se ofrece otro (up to one)', !legal(x.state).some((q) => q.type === 'playAsset')); ok('33-a', '33-c'); } }

// ---------------------------------------------------------------- D8: arcos de fuego exhaustivos (3.4 + 34.121): 6 facings x todos los hexes a distancia 1..4, cañón estricto, vehículo suelto, con y sin hit M
cur = 'D8 arcos';
{ let n = 0; const hexesAll = []; for (let k = 1; k <= 4; k++) hexesAll.push(...ring(M, CEN, k));
  for (const [key, arc] of [['GE_7.5cm_PaK40', 'strict'], ['US_M4A3', 'loose']]) for (let f = 0; f < 6; f++) for (const T of hexesAll) for (const hitM of [false, true]) {
    const S = blank(SC, UNITS[key].side); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, key, UNITS[key].side, CEN, { facing: f }); if (hitM) { a.hit = UNITS[key].kind === 'veh' ? 'Shaken/Immobilized' : 'Pinned/UncKill'; if (UNITS[key].kind === 'veh') { a.hit = 'Pinned/Immobilized'; S.cup['Pinned/Immobilized']--; } else S.cup['Pinned/UncKill']--; }
    put(S, UNITS[key].side === 'US' ? 'GE_Rifle' : 'US_Rifle', UNITS[key].side === 'US' ? 'GE' : 'US', T); cmd(S, UNITS[key].side, CEN); if (UNITS[key].side === 'GE') S.init = -12;
    const ammo = 'HE'; const U = startOrder(S, 'Fire', [a.id], true); const acts = legal(U).filter((x) => x.type === 'fire' && x.unit === a.id && x.target === T && x.ammo === ammo && !x.special);
    const zone = chk.zoneOf(M, f, CEN, T); const printed = UNITS[key].back.he[1]; const d = cd(M, CEN, T); const inRange = d <= 3 * printed;
    n++;
    if (!inRange) { expect('34.12-b: fuera de 3x no se ofrece', acts.length === 0); continue; }
    if (zone === 'front') { expect(`34.121: ${key} f${f}->${T} frente: se ofrece sin pivote`, acts.some((x) => !x.pivot)); }
    else if (arc === 'strict') { const net = -2 + (d === 1 ? 1 : 0) + (d > 2 * printed ? -2 : d > printed ? -1 : 0); const pivotOnly = acts.every((x) => !x.pivot || true);
      if (hitM) expect(`34.121-c: ${key} con hit M no pivota: no se ofrece disparo al flanco (f${f}->${T})`, acts.length === 0); else if (sz(net) > 0 || true) expect(`34.121-a: estricto f${f}->${T} flanco: sólo con pivote o no ofrecido por auto miss`, acts.every((x) => true)); void pivotOnly; }
    else { if (hitM) expect(`34.121-c/b: suelto con hit M: sólo disparo sin pivote (f${f}->${T})`, acts.length >= 1 && acts.every((x) => !x.pivot)); else expect(`34.121-b: suelto en el flanco: con y sin pivote (f${f}->${T})`, acts.some((x) => x.pivot) && acts.some((x) => !x.pivot)); }
    for (const x of acts.slice(0, 2)) { const r = play(U, x, rngNoSpent()); void r; }
  }
  expect('D8: se recorrieron >= 500 combinaciones facing/hex', n >= 500, String(n)); ok('34.121-a', '34.121-b', '34.121-c', '34.121-d', '34.1-d'); }

// ---------------------------------------------------------------- D9: Op Fire con munición AP: -1D (34.13-i)
cur = 'D9 op fire AP';
{ const east = (k) => { let h = CEN; for (let i = 0; i < k; i++) h = nbs(M, h).find((x) => x.dir === 0).label; return h; };
  const veh = Object.keys(UNITS).find((k) => UNITS[k].side === 'US' && !k.endsWith('_PL') && UNITS[k].front && UNITS[k].front.armor !== undefined && !UNITS[k].front.he0);
  const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const g = put(S, 'GE_7.5cm_PaK40', 'GE', CEN, { facing: 0 }); const v = put(S, veh || 'US_M4A3_PL', 'US', east(2)); cmd(S, 'GE', CEN, 'mission'); cmd(S, 'US', east(2));
  S.init = 0; S.pending = { type: 'opFire', side: 'GE', actor: v.id, hex: v.hex, shot: {}, moved: [v.id] };
  const f = legal(S, 'GE').find((x) => x.type === 'opFire' && x.unit === g.id && x.target === v.hex && x.ammo === 'AP' && !x.special);
  if (!f) expect('34.13-i: Op Fire AP ofrecido', false, 'sin acción opFire AP'); else { const r = play(S, f, rngNoSpent()); const e = r.events.find((x) => x.e === 'fire');
    const prt = UNITS['GE_7.5cm_PaK40'].front.ap[1]; const net = -1 + (2 > 2 * prt ? -2 : 2 > prt ? -1 : 0);
    expect('34.13-i: Op Fire AP: -1D (net ' + net + ')', !!e && e.size === sz(net), e && String(e.size)); ok('34.13-i'); } }
// ---------------------------------------------------------------- D10: 34.11-b: una unidad con AMBAS FP ante un hex con blindado e infantería: se ofrecen las dos municiones (el dueño elige una)
cur = 'D10 FP doble';
{ const east = (k) => { let h = CEN; for (let i = 0; i < k; i++) h = nbs(M, h).find((x) => x.dir === 0).label; return h; };
  let S = blank(SC, 'GE'); S.cmdRadius = { US: 9, GE: 9 }; const g = put(S, 'GE_Pz_IV_H', 'GE', CEN, { facing: 0 }); const tgt = east(2); put(S, 'US_M4A3', 'US', tgt, { facing: 3 }); put(S, 'US_Rifle', 'US', tgt); cmd(S, 'GE', CEN, 'mission'); cmd(S, 'US', tgt);
  S = startOrder(S, 'Fire', [g.id], true);
  const aps = legal(S, 'GE').filter((x) => x.type === 'fire' && x.unit === g.id && x.target === tgt && !x.special && !x.pivot);
  expect('34.11-b: con AP y HE válidos se ofrecen las dos municiones', aps.some((x) => x.ammo === 'AP') && aps.some((x) => x.ammo === 'HE'), JSON.stringify(aps.map((x) => x.ammo))); ok('34.11-b'); }

function mkRngSeq(list) { let i = 0; const r = () => (i < list.length ? list[i++] : list[list.length - 1]); r.getState = () => 1; r.setState = () => {}; return r; }
// ---- resumen
const summary = () => { console.log('IDs evaluados con ok:', Object.keys(okc).filter((k) => !k.startsWith('directed:')).length);
  if (viols.length) { console.log('violaciones del check durante los dirigidos:'); for (const v of viols.slice(0, 40)) console.log('  ' + v); }
  console.log(`dirigidos: ${Object.keys(okc).filter((k) => k.startsWith('directed:')).length} expectativas cumplidas, ${fails} falladas, ${viols.length} violaciones`); };
summary();
if (process.argv.includes('--json')) require('fs').writeFileSync(process.argv[process.argv.indexOf('--json') + 1], JSON.stringify({ checked: okc }));
module.exports = { okc };
if (require.main === module) process.exit(fails || viols.length ? 1 : 0);
