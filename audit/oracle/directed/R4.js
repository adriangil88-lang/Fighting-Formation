'use strict';
// Escenarios dirigidos del bloque R4 (26 barrage, 30 generales/activación, 31 advance, 32 assault, 24.103): construyen estados a mano con createState + acciones reales,
// pasan cada transición por el MISMO check (checks/R4.js) y comparan esperado (derivado del TEXTO/imágenes) vs real. `node audit/oracle/directed/R4.js [--json out.json]`
const R = require('../../../engine/rules'), C = require('../../../engine/core'), HX = require('../../../engine/hex'), AI = require('../../../ai/ai');
const FR = require('../../../engine/fire');
const UNITS = require('../../../engine/units.json');
const TO = require('../lib/terrain_oracle');
const chk = require('../checks/R4');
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
/** estado vacío de unidades/marcadores con la Initiative para `side` y todos los cubos */
function blank(sc, side) { const S = fresh(sc); S.units = {}; for (const k of Object.keys(S.markers)) if (S.markers[k].type !== 'command') delete S.markers[k]; S.pending = null; S.order = null; S.special = {}; S.init = side === 'US' ? 12 : -12; S.matrix = new Array(11).fill(0); for (let r = 1; r <= 10; r++) S.matrix[r] = 1; S.used = 0;
  for (const mk of Object.values(S.markers)) if (mk.type === 'command') { mk.loc = 'available'; mk.hex = null; mk.face = 'mission'; } return S; }
const cmd = (S, side, hex, face) => { const mk = Object.values(S.markers).find((k) => k.type === 'command' && k.side === side && k.loc !== 'map'); mk.loc = 'map'; mk.hex = hex; mk.face = face || 'mission'; return mk; };
const put = (S, key, side, hex, props) => C.spawnUnit(S, key, side, hex, Object.assign({ loc: 'map', force: 0 }, props || {}));
function giveOrder(S, orderName, rowMin) { const a = legal(S).filter((x) => x.type === 'giveOrder' && x.order === orderName && (!rowMin || x.row >= rowMin)).sort((p, q) => p.row - q.row)[0]; if (!a) throw new Error('sin orden ' + orderName); return play(S, a).state; }
function startOrder(S, orderName, ids, begin, rowMin) { S = giveOrder(S, orderName, rowMin);
  for (const id of ids) { const act = find(S, (x) => x.type === 'activate' && x.unit === id); if (!act) throw new Error('no se puede activar ' + id + ' (' + (S.units[id] && S.units[id].key) + ' init ' + S.init + ' ofrecidas: ' + legal(S).filter((x) => x.type === 'activate').map((x) => x.unit) + ')'); S = play(S, act).state; }
  if (begin) S = play(S, find(S, (x) => x.type === 'begin')).state; return S; }
const mapN = (S) => HX.loadMap(S.map);
const dist = (m, a, b) => { const x = m.toCube(a), y = m.toCube(b); const dx = x.x - y.x, dz = x.z - y.z; return (Math.abs(dx) + Math.abs(dz) + Math.abs(dx + dz)) / 2; };
const nbs = (m, h) => m.neighbors(h, { onMapOnly: true });
/** lanza un barrage directo contra el estado (muta S) y pasa la transición por el check */
function shoot(S, row, sr, opts) { opts = opts || {}; const prev = J(S); const air = ['Fighter', 'FighterBomber'].includes(row); const log = [{ e: 'asset', side: opts.side || 'US', card: 0, type: opts.type || row, sr }];
  const req = Object.assign({ side: opts.side || 'US', sr, row, air, autoAccurate: !opts.roll, asset: { barrage: row, air } }, opts.req || {});
  const res = FR.barrage(S, req, opts.rng || C.makeRng(opts.seed || 5), log); C.cleanup(S, log);
  const action = opts.action || { type: 'playAsset', mode: 'barrage', card: 0, spotter: null, sr, smoke: !!req.smoke, wp: false, preplot: false, synthetic: true };
  chk.step(ctx, { prev, action, next: S, events: log, side: opts.side || 'US', n: nstep++, sc: S.scenario, seed: 0 }); return { res, log, prev }; }
const hitAll = () => { const f = () => 0.9999; f.getState = () => 1; f.setState = () => {}; return f; };

// ---------------------------------------------------------------- D1: Barrage Table completa (8 filas x 20 columnas) con todas las piezas
cur = 'D1 Barrage Table';
{ const tbl = chk.tables.BT; const SC = 7; const base = fresh(SC); const m = mapN(base); const D = TO.load(SC).hexes; const open = m.labels.find((h) => D[h].type === 'open' && !D[h].road && !D[h].craters && D[h].level === 0 && nbs(m, h).length === 6 && nbs(m, h).every((x) => D[x.label].type === 'open'));
  const pickKey = (f) => Object.keys(UNITS).find((k) => !k.endsWith('_PL') && f(UNITS[k], k));
  const morKeys = {}; for (let mo = 9; mo <= 13; mo++) morKeys[mo] = pickKey((d) => d.kind !== 'veh' && d.front.armor == null && d.front.morale === mo && d.back.morale === mo) || pickKey((d) => d.front.armor == null && d.front.morale === mo);
  const armKeys = ['US_M8_Armored_Car', 'US_M10_GMC', 'US_M4A3', 'US_M5A1', 'BR_Churchill_VII', 'GE_Marder_II', 'GE_SdKfz_124_Wespe', 'GE_Pz_IV_H', 'GE_Stug_III', 'GE_JagdPz_IV', 'GE_Mark_V_Panther', 'GE_Mark_VI_Tiger'];
  let cells = 0;
  for (const row of Object.keys(tbl)) {
    const S = blank(SC, 'US'); const target = open;
    for (const mo of [9, 10, 11, 12, 13]) if (morKeys[mo]) put(S, morKeys[mo], mo < 11 ? 'US' : 'GE', target, { facing: 0 });
    for (const k of armKeys) put(S, k, UNITS[k].side, target, { facing: 0 });
    for (const t of ['mines', 'wire', 'roadblock', 'entrenchments', 'pillbox', 'bunker']) { const id = C.newId(S, 'm'); S.markers[id] = { id, type: t, hex: target, loc: 'map', side: 'GE' }; }
    { const id = C.newId(S, 'm'); S.markers[id] = { id, type: 'sighting', hex: target, loc: 'map', side: 'GE', content: 'false', face: 'sighting' }; }
    const r = shoot(S, row, target, { seed: 11 }); const rolled = r.log.filter((e) => e.e === 'barrageRoll').length; cells += rolled;
    expect(`26.3: ${row}: tiradas a todas las piezas con celda numérica`, rolled >= 10, String(rolled)); }
  expect('26.3-d: se verificaron >= 100 celdas de la tabla contra la imagen', cells >= 100, String(cells)); ok('26.3-b', '26.3-d', '26.3-a'); }

// ---------------------------------------------------------------- D2: columna por moral con subíndice (3.25-c pendiente de R1): unidad sintética con moral doble
cur = 'D2 3.25-c';
{ const SC = 7; const S = blank(SC, 'US'); const m = mapN(S); const D = TO.load(SC).hexes; const h = m.labels.find((x) => D[x].type === 'open' && !D[x].road && D[x].level === 0);
  UNITS.GE_TestFlank = JSON.parse(JSON.stringify(UNITS.GE_Rifle)); UNITS.GE_TestFlank.front.morale = [13, 11]; UNITS.GE_TestFlank.back.morale = [13, 11];
  try { const u = put(S, 'GE_TestFlank', 'GE', h); const r = shoot(S, 'MediumBattery', h, { seed: 3 }); const ev = r.log.find((e) => e.e === 'barrageRoll' && e.unit === u.id);
    expect('3.25-c: unidad con moral 13/11 en barrage usa la columna del subíndice (11), no la del mayor (13)', ev && ev.col === 'Morale11', ev && ev.col); ok('3.25-c'); }
  finally { delete UNITS.GE_TestFlank; }
  // vehículos con moral doble (Marder II, Wespe, M8, M10): columna por nombre; la moral se ignora (Barrage Table: "morale and armor are ignored")
  const S2 = blank(SC, 'US'); const ks = ['GE_Marder_II', 'GE_SdKfz_124_Wespe', 'US_M8_Armored_Car', 'US_M10_GMC']; const us = ks.map((k) => put(S2, k, UNITS[k].side, h, { facing: 0 }));
  const r2 = shoot(S2, 'LightBattery', h, { seed: 4 }); const cols = us.map((u) => (r2.log.find((e) => e.e === 'barrageRoll' && e.unit === u.id) || {}).col);
  expect('26.T-b/3.25-c: Marder/Wespe -> Nashorn/Marder; M8 -> M8; M10 -> M10', cols.join() === 'Nashorn/Marder,Nashorn/Marder,M8,M10', cols.join()); ok('3.25-c', '26.T-b'); }

// ---------------------------------------------------------------- D3: cover y air burst: woods -2 sólo artillería; fortificaciones (paréntesis); Column 0; comm trench 6
cur = 'D3 cover/air burst';
{ const SC = 7; const base = blank(SC, 'US'); const m = mapN(base); const D = TO.load(SC).hexes; const hex = (t) => m.labels.find((h) => D[h].type === t && !D[h].road && !D[h].craters && D[h].level === 0 && !(TO.load(SC).edges[h]));
  const hw = hex('woods'), hb = hex('building'), hc = m.labels.find((h) => D[h].type === 'commTrench'), ho = hex('open'), hr = hex('rough');
  for (const [row, nm] of [['MediumBattery', 'artillería'], ['Fighter', 'aviación']]) for (const [h, tag] of [[hw, 'woods'], [hb, 'edificio'], [hc, 'comm trench'], [ho, 'abierto'], [hr, 'rough']]) {
    const S = blank(SC, 'US'); put(S, 'GE_Rifle', 'GE', h); put(S, 'GE_Pz_IV_H', 'GE', h, { facing: 0, column: ['building', 'woods', 'commTrench'].includes(D[h].type) });
    const r = shoot(S, row, h, { seed: 2 }); expect(`26.4: ${nm} sobre ${tag}: tiradas`, r.log.filter((e) => e.e === 'barrageRoll').length >= 2, tag); }
  ok('26.4-a', '26.4-d');
  // fortificaciones: unidad dentro (cover entre paréntesis), en el mismo hex de woods
  for (const ft of ['entrenchments', 'pillbox', 'bunker']) { const S = blank(SC, 'US'); const id = C.newId(S, 'm'); S.markers[id] = { id, type: ft, hex: hw, loc: 'map', side: 'GE' }; const inside = put(S, 'GE_Rifle', 'GE', hw, { fort: id }); const outside = put(S, 'GE_Veteran', 'GE', hw);
    const r = shoot(S, 'MortarBattery', hw, { seed: 9 }); const ei = r.log.find((e) => e.e === 'barrageRoll' && e.unit === inside.id), eo = r.log.find((e) => e.e === 'barrageRoll' && e.unit === outside.id);
    const want = { entrenchments: 6, pillbox: 8, bunker: 11 }[ft];
    expect(`26.4-c: dentro de ${ft}: cover ${want} (no acumulable con el woods); fuera: cover del woods 2`, ei && eo && ei.cover === want && eo.cover === 2, JSON.stringify([ei && ei.cover, eo && eo.cover]));
    const ef = r.log.find((e) => e.e === 'barrageRoll' && e.piece === 'fort'); expect(`26.4-b: la fortificación ${ft} no recibe cover`, ef && ef.cover === 0, JSON.stringify(ef)); }
  ok('26.4-c', '26.4-b'); }

// ---------------------------------------------------------------- D4: 26.5/26.6: hit marker / eliminación / Sighting / fort; pelotón eliminado: sus escuadras no se atacan (26.6-h)
cur = 'D4 impacto';
{ const SC = 7; const S0 = blank(SC, 'US'); const m = mapN(S0); const D = TO.load(SC).hexes; const h = m.labels.find((x) => D[x].type === 'open' && !D[x].road && D[x].level === 0 && nbs(m, x).length === 6);
  const S = J(S0); const plat = put(S, 'GE_Rifle_PL', 'GE', h); const k = Object.keys(S.cup).find((x) => S.cup[x] > 0 && /Pinned/.test(x)); plat.hit = k; S.cup[k]--;
  const fresh1 = put(S, 'GE_Rifle', 'GE', h); const hitU = put(S, 'GE_Veteran', 'GE', h); hitU.hit = k; const mid = C.newId(S, 'm'); S.markers[mid] = { id: mid, type: 'sighting', hex: h, loc: 'map', side: 'GE', content: 'false', face: 'sighting' };
  const fid = C.newId(S, 'm'); S.markers[fid] = { id: fid, type: 'entrenchments', hex: h, loc: 'map', side: 'GE' };
  const r = shoot(S, 'SuperHeavyBattery', h, { rng: hitAll(), seed: 1 });
  const rolls = r.log.filter((e) => e.e === 'barrageRoll'); expect('26.5: todas las piezas golpeadas (dados altos)', rolls.length >= 4 && rolls.every((e) => e.hit), JSON.stringify(rolls.map((e) => e.hit)));
  expect('26.5-e: el pelotón ya golpeado se elimina y sus dos escuadras (nuevas) no reciben tirada (26.6-h)', !S.units[plat.id] && Object.values(S.units).filter((u) => u.key === 'GE_Rifle' && u.id !== fresh1.id).length >= 2 && rolls.every((e) => !e.unit || [plat.id, fresh1.id, hitU.id].includes(e.unit)), JSON.stringify(rolls.map((e) => e.unit || e.marker)));
  expect('26.5-d: la unidad fresca recibe un hit marker; 26.5-f: el Sighting se revela; 26.5-g: la fortificación se elimina', !!S.units[fresh1.id].hit && !S.markers[fid] && (!S.markers[mid] || S.markers[mid].type !== 'sighting') && !S.units[hitU.id]);
  ok('26.5-d', '26.5-e', '26.5-f', '26.5-g', '26.6-h', '26.6-g'); }

// ---------------------------------------------------------------- D5: precisión fuera del mapa (26.21), humo (26.23), SR en hex impasable (26.1-c)
cur = 'D5 precisión/humo';
{ const SC = 7; const S = blank(SC, 'US'); const m = mapN(S); const D = TO.load(SC).hexes;
  const edge = m.labels.find((l) => /^[A-Z]+1$/.test(l)); put(S, 'GE_Rifle', 'GE', edge);
  const r = shoot(S, 'MediumBattery', edge, { roll: true, rng: rngConst(0), seed: 1, req: { accBonus: 0 } });
  expect('26.21: tirada 1 desde la fila 1 -> fuera del mapa: barrageOffMap, sin tiradas de impacto', r.log.some((e) => e.e === 'barrageOffMap') && !r.log.some((e) => e.e === 'barrageRoll'), JSON.stringify(r.log.map((e) => e.e))); ok('26.21-a', '26.21-b');
  // humo: 7 hexes con Smoke 5, sin impacto; con un Smoke debilitado previo en el centro
  const S2 = blank(SC, 'US'); const c = m.labels.find((l) => nbs(m, l).length === 6 && !/^[A-Z]+(1|2)$/.test(l)); put(S2, 'GE_Rifle', 'GE', c); const sid = C.newId(S2, 'm'); S2.markers[sid] = { id: sid, type: 'smoke', hex: c, strength: 2, loc: 'map' };
  const r2 = shoot(S2, 'MortarBattery', c, { req: { smoke: true } }); const sm = Object.values(S2.markers).filter((mk) => mk.type === 'smoke');
  expect('26.23: 7 hexes con Smoke 5 y sin tiradas de impacto', sm.length === 7 && sm.every((mk) => mk.strength === 5) && !r2.log.some((e) => e.e === 'barrageRoll'), `${sm.length}: ${sm.map((x) => x.strength)}`); ok('26.23-b', '26.23-c');
  // SR en un hex normalmente impasable (comm trench para vehículos): aceptado y resuelto (via apply: spotter + LOS)
  const S3 = blank(SC, 'US'); const trench = m.labels.find((l) => D[l].type === 'commTrench' && !D[l].road);
  const sp = trench && m.labels.filter((l) => dist(m, l, trench) <= 3 && l !== trench && D[l].type === 'open' && D[l].level === D[trench].level).find((l) => { const e = TO.evalLOSE(m, l, trench, {}); return !e.blockedDef && !e.blockedMaybe; });
  if (trench && sp) { put(S3, 'GE_Rifle', 'GE', nbs(m, trench)[0].label); cmd(S3, 'US', sp); S3.hands.US = [10]; // MediumBattery
    const T = giveOrder(S3, 'Asset'); const mk = Object.values(T.markers).find((k) => k.type === 'command' && k.loc === 'map'); const a = { type: 'playAsset', card: 10, mode: 'barrage', spotter: mk.id, sr: trench, smoke: false, wp: false, preplot: false };
    let acc = false; try { const r3 = play(T, a, C.makeRng(3)); acc = r3.events.some((e) => e.e === 'accuracy' && e.sr === trench); } catch (e) { acc = false; }
    expect('26.1-c: SR en un hex impasable a vehículos (comm trench) aceptado', acc); ok('26.1-c'); if (acc) ok('26.1-c-impasable-WEAK', '26.1-sr-enum-WEAK'); } else ctx.skip('26.1-c', 'sin comm trench con LOS en el mapa de prueba'); }

// ---------------------------------------------------------------- D6: aviación: hex ocupado más cercano y elección del jugador en empate (26.6-d/e/f)
cur = 'D6 aviación';
{ const SC = 7; const S0 = blank(SC, 'US'); const m = mapN(S0); const D = TO.load(SC).hexes; S0.air = 'US';
  const M = m.labels.find((l) => nbs(m, l).length === 6 && D[l].type === 'open' && D[l].level === 0 && nbs(m, l).filter((x) => D[x.label].type === 'open' && D[x.label].level === 0).length === 6);
  const ns = nbs(m, M); const e1 = ns[0].label, e2 = ns.find((x) => x.dir === (ns[0].dir + 3) % 6).label; put(S0, 'GE_Rifle', 'GE', e1); put(S0, 'GE_Rifle', 'GE', e2);
  const far = m.labels.find((l) => dist(m, l, M) >= 4 && D[l].type === 'open' && D[l].level === 0 && !TO.evalLOSE(m, l, M, {}).blockedMaybe); cmd(S0, 'US', far); S0.hands.US = [28]; // Fighter
  const T = giveOrder(S0, 'Asset'); const mk = Object.values(T.markers).find((k) => k.type === 'command' && k.loc === 'map'); const a = { type: 'playAsset', card: 28, mode: 'airStrike', spotter: mk.id, sr: M, smoke: false, wp: false, preplot: false };
  let r = null; try { r = play(T, a, rngConst(0.99)); } catch (e) { console.log('  (D6 sin jugada aérea legal: ' + e.message.slice(0, 140) + ')'); }
  if (r) { const P = r.state.pending; expect('26.6-f: con dos hexes ocupados equidistantes el motor abre la elección al jugador (airImpact) sin tirar impacto', !!P && P.type === 'airImpact' && P.hexes.includes(e1) && P.hexes.includes(e2) && !r.events.some((e) => e.e === 'barrageRoll'), JSON.stringify(P && { t: P.type, h: P.hexes }));
    if (P && P.type === 'airImpact') { const la = legal(r.state).filter((x) => x.type === 'airImpact'); expect('26.6-f: se ofrece cada hex empatado', la.length === 2 && la.some((x) => x.hex === e1) && la.some((x) => x.hex === e2), JSON.stringify(la));
      for (const ch of [e1, e2]) { const r2 = play(r.state, { type: 'airImpact', hex: ch }, C.makeRng(8)); const rolls = r2.events.filter((e) => e.e === 'barrageRoll'); expect(`26.6-f: el jugador elige ${ch}: sólo se ataca ese hex`, rolls.length >= 1 && rolls.every((e) => e.hex === ch), JSON.stringify(rolls.map((e) => e.hex))); } }
    ok('26.6-f', '26.6-d', '26.6-e'); }
  // sin empate: elige el más cercano (distancia 1 vs 3)
  { const S = blank(SC, 'US'); const c0 = nbs(m, M)[0].label; put(S, 'GE_Rifle', 'GE', c0); const f2 = m.labels.find((l) => dist(m, l, M) === 3); put(S, 'GE_Rifle', 'GE', f2); const r1 = shoot(S, 'FighterBomber', M, { seed: 4 }); const hs = new Set(r1.log.filter((e) => e.e === 'barrageRoll').map((e) => e.hex)); expect('26.6-d: el hex ocupado más cercano (d1) y sólo ese', hs.size === 1 && hs.has(c0), [...hs].join()); }
  // Pre-Registered Fire (3.B): carta aérea como artillería de 7 hexes, automáticamente precisa
  { const S = blank(3, 'GE'); const m3 = mapN(S); const D3 = TO.load(3).hexes; const c = m3.labels.find((l) => nbs(m3, l).length === 6 && D3[l].type === 'open' && D3[l].level === 0 && !/^[A-Z]+(1|2|3)$/.test(l)); const ring = nbs(m3, c).map((x) => x.label);
    for (const h of [c].concat(ring.slice(0, 4))) put(S, 'US_Rifle', 'US', h); const far = m3.labels.find((l) => dist(m3, l, c) >= 4 && D3[l].type === 'open' && D3[l].level === 0 && !TO.evalLOSE(m3, l, c, {}).blockedMaybe); cmd(S, 'GE', far); S.hands.GE = [46];
    try { const T = giveOrder(S, 'Asset'); const a = find(T, (x) => x.type === 'playAsset' && x.mode === 'preRegistered' && x.sr === c);
      if (!a) throw new Error('no se ofrece preRegistered en el SR de prueba'); const r = play(T, a, C.makeRng(5)); const hexes = new Set(r.events.filter((e) => e.e === 'barrageRoll').map((e) => e.hex)); expect('3.B/26.6-b: Pre-Registered Fire = artillería: se atacan los 5 hexes ocupados de los 7 (no un solo hex)', hexes.size === 5, [...hexes].join()); ok('26.6-b'); }
    catch (e) { expect('3.B preRegistered: ' + e.message.slice(0, 160), false); } } }

// ---------------------------------------------------------------- D7: 26.22 Pre-plotted: opcional, el Fate pasa al rival; sin Fate no se ofrece
cur = 'D7 preplot';
{ const SC = 7; const S0 = blank(SC, 'US'); const m = mapN(S0); const D = TO.load(SC).hexes; S0.fate = 'US'; const T0 = m.labels.find((l) => D[l].type === 'open' && D[l].level === 0 && nbs(m, l).length === 6); put(S0, 'GE_Rifle', 'GE', T0);
  const far = m.labels.find((l) => dist(m, l, T0) >= 3 && D[l].type === 'open' && D[l].level === 0 && !TO.evalLOSE(m, l, T0, {}).blockedMaybe); cmd(S0, 'US', far); S0.hands.US = [10]; // Medium Battery
  const T = giveOrder(S0, 'Asset'); const la = legal(T).filter((x) => x.type === 'playAsset' && x.mode === 'barrage' && x.sr === T0 && !x.smoke);
  expect('26.22-b: con el Fate propio se ofrece la jugada con y sin preplot', la.some((x) => x.preplot) && la.some((x) => !x.preplot), JSON.stringify(la.map((x) => x.preplot)));
  for (const pp of [true, false]) { const a = la.find((x) => !!x.preplot === pp); if (!a) continue; const r = play(T, a, C.makeRng(6)); const f = r.events.filter((e) => e.e === 'fate'); expect(`26.22: preplot=${pp}: el Fate ${pp ? 'pasa al rival' : 'no se mueve'}`, pp ? (r.state.fate === 'GE' && f.length === 1) : (r.state.fate === 'US' && !f.length), r.state.fate); }
  const T2 = J(T); T2.fate = 'GE'; expect('26.22-a: sin el Fate propio no se ofrece preplot', !legal(T2).some((x) => x.type === 'playAsset' && x.preplot)); ok('26.22-a', '26.22-b', '26.22-c'); }

// ---------------------------------------------------------------- D8: 30 activación: costes por mando, tope del 20 rival, varias órdenes por turno, desplegar/mustear
cur = 'D8 activación 30';
{ const SC = 3; const S0 = blank(SC, 'US'); const m = mapN(S0); const D = TO.load(SC).hexes; const open = m.labels.filter((l) => D[l].type === 'open' && D[l].level === 0 && nbs(m, l).length === 6);
  const far = (a, k) => open.find((l) => dist(m, l, a) >= k);
  const h1 = open[10], h2 = far(h1, 8), h3 = open.find((l) => dist(m, l, h1) >= 8 && dist(m, l, h2) >= 8);
  S0.cmdRadius = { US: 0, GE: 0 };
  const a = put(S0, 'US_Rifle', 'US', h1), b = put(S0, 'US_Rifle', 'US', h2), c = put(S0, 'US_Rifle', 'US', h3); cmd(S0, 'US', h1, 'mission'); cmd(S0, 'US', h2, 'tactical');
  S0.fate = 'US'; S0.init = 0; // Initiative en "0" con el Fate: la tiene EE.UU.
  let T = giveOrder(S0, 'Move', 10);
  const costs = {}; for (const [u, tag] of [[a, 'Mission'], [b, 'Tactical'], [c, 'OOC']]) { const act = find(T, (x) => x.type === 'activate' && x.unit === u.id); const r = play(T, act); costs[tag] = r.events.find((e) => e.e === 'activate').cost; }
  expect('30.1-b/c/d: coste de activar: Mission 0, Tactical 1, Out of Command 2', costs.Mission === 0 && costs.Tactical === 1 && costs.OOC === 2, JSON.stringify(costs)); ok('30.1-b', '30.1-c', '30.1-d');
  // tope del 20 rival: tras el cubo de la fila 10 la Initiative está en -10; seis OOC se activan 5 veces
  let U = blank(SC, 'US'); U.cmdRadius = { US: 0, GE: 0 }; const oocs = []; for (let i = 0; i < 7; i++) oocs.push(put(U, 'US_Rifle', 'US', open[20 + i * 3]));
  const mis = put(U, 'US_Rifle', 'US', h1); cmd(U, 'US', h1, 'mission'); U.fate = 'US'; U.init = 0; U = giveOrder(U, 'Move', 10); expect('30-c: tras el cubo de la fila 10, Initiative -10', U.init === -10, String(U.init));
  let n = 0; for (const o of oocs) { const act = find(U, (x) => x.type === 'activate' && x.unit === o.id); if (!act) break; U = play(U, act).state; n++; }
  expect('30.1-e: se activan 5 OOC (hasta el 20 rival); la sexta ya no se ofrece', n === 5 && U.init === -20 && !find(U, (x) => x.type === 'activate' && x.unit === oocs[5].id), `n=${n} init=${U.init}`);
  expect('30.1-b: la unidad bajo Mission Command (coste 0) sí se puede activar en el límite', !!find(U, (x) => x.type === 'activate' && x.unit === mis.id)); ok('30.1-e');
  // varias órdenes por turno con la misma unidad (30.1-g)
  let V = blank(SC, 'US'); V.cmdRadius = { US: 0, GE: 0 }; const v1 = put(V, 'US_Rifle', 'US', h1); cmd(V, 'US', h1, 'mission'); V.fate = 'US'; V.init = 0;
  V = startOrder(V, 'Move', [v1.id], true); V = play(V, { type: 'endOrder' }).state; V.init = 3; V = startOrder(V, 'Fire', [v1.id], true);
  expect('30.1-g: la misma unidad se activa en dos órdenes del mismo turno', !!V.order && V.order.activated.includes(v1.id) && V.turn === S0.turn, V.order && V.order.name); ok('30.1-g'); }
{ // 30.21 / 30.22: desplegar y mustear
  const SC = 3; const S0 = blank(SC, 'US'); const m = mapN(S0); const D = TO.load(SC).hexes; const open = m.labels.filter((l) => D[l].type === 'open' && D[l].level === 0 && nbs(m, l).length === 6); const h1 = open[10];
  S0.cmdRadius = { US: 1, GE: 1 }; const p = put(S0, 'US_Rifle_PL', 'US', h1); const k = Object.keys(S0.cup).find((x) => S0.cup[x] > 0 && /Pinned/.test(x)); p.hit = k; S0.cup[k]--; cmd(S0, 'US', h1, 'tactical');
  let T = startOrder(J(S0), 'Move', [p.id]); expect('30.21-a: se ofrece desplegar el pelotón antes de empezar', !!find(T, (x) => x.type === 'deployPlatoon' && x.unit === p.id));
  T = play(T, find(T, (x) => x.type === 'deployPlatoon' && x.unit === p.id)).state; const sq = Object.values(T.units).filter((u) => u.key === 'US_Rifle');
  expect('30.21-c/d/e: tres escuadras en el hex, una con el hit marker, activadas y en la orden', sq.length === 3 && sq.filter((u) => u.hit).length === 1 && sq.every((u) => u.activated && T.order.activated.includes(u.id) && u.hex === h1)); ok('30.21-a', '30.21-c', '30.21-d', '30.21-e', '30.21-f');
  // muster: 3 escuadras frescas, mismo hex, no OOC
  let M = blank(SC, 'US'); M.cmdRadius = { US: 1, GE: 1 }; const sqs = [put(M, 'US_Rifle', 'US', h1), put(M, 'US_Rifle', 'US', h1), put(M, 'US_Rifle', 'US', h1)]; cmd(M, 'US', h1, 'mission');
  M = startOrder(M, 'Move', sqs.map((u) => u.id)); const mu = find(M, (x) => x.type === 'muster'); expect('30.22-a/b: se ofrece mustear 3 escuadras frescas activadas', !!mu);
  if (mu) { M = play(M, mu).state; const pl = Object.values(M.units).filter((u) => u.key === 'US_Rifle_PL'); expect('30.22-c/d: un pelotón activado y en la orden; las escuadras retiradas', pl.length === 1 && pl[0].activated && M.order.activated.includes(pl[0].id) && !Object.values(M.units).some((u) => u.key === 'US_Rifle')); }
  // con una escuadra con hit marker no se ofrece
  let M2 = blank(SC, 'US'); M2.cmdRadius = { US: 1, GE: 1 }; const s2 = [put(M2, 'US_Rifle', 'US', h1), put(M2, 'US_Rifle', 'US', h1), put(M2, 'US_Rifle', 'US', h1)]; s2[0].hit = Object.keys(M2.cup).find((x) => M2.cup[x] > 0 && /^Shaken/.test(x)); cmd(M2, 'US', h1, 'mission'); M2 = startOrder(M2, 'Move', s2.map((u) => u.id));
  expect('30.22-b: con una escuadra no fresca no se ofrece mustear', !find(M2, (x) => x.type === 'muster'));
  // fuera de mando (OOC) no despliega ni muster
  let M3 = blank(SC, 'US'); M3.cmdRadius = { US: 0, GE: 0 }; const p3 = put(M3, 'US_Rifle_PL', 'US', h1); const o3 = [put(M3, 'US_Rifle', 'US', open[38]), put(M3, 'US_Rifle', 'US', open[38]), put(M3, 'US_Rifle', 'US', open[38])];
  M3 = startOrder(M3, 'Move', [p3.id, ...o3.map((u) => u.id)]); expect('30.21-b/30.22-b: Out of Command no puede desplegar ni mustear', !find(M3, (x) => x.type === 'deployPlatoon') && !find(M3, (x) => x.type === 'muster'));
  // tras abandonar o empezar no se despliega
  let M4 = blank(SC, 'US'); M4.cmdRadius = { US: 1, GE: 1 }; const p4 = put(M4, 'US_Rifle_PL', 'US', h1); const g4 = put(M4, 'US_M1_57mm_AT_Gun', 'US', open[42], { facing: 0 }); cmd(M4, 'US', h1, 'mission'); cmd(M4, 'US', open[42], 'mission');
  M4 = startOrder(M4, 'Move', [p4.id, g4.id]); M4 = play(M4, { type: 'abandon', unit: g4.id }).state; expect('30.21-a: tras abandonar ya no se despliega', !find(M4, (x) => x.type === 'deployPlatoon'));
  let M5 = startOrder(J(S0), 'Move', [p.id], true); expect('30.21-a/30.22-a: tras empezar la orden ya no se despliega', !find(M5, (x) => x.type === 'deployPlatoon' || x.type === 'muster')); ok('30.22-a', '30.22-b', '30.22-c', '30.22-d', '30.22-e', '30.21-b'); }

// ---------------------------------------------------------------- D9: 31 Advance
cur = 'D9 Advance 31';
{ const SC = 11; const S0 = blank(SC, 'US'); const m = mapN(S0); const D = TO.load(SC); const Dh = D.hexes; const clear = (l) => Dh[l].type === 'open' && Dh[l].level === 0 && !Dh[l].road && !Dh[l].craters && !Dh[l].centerOnArtwork;
  const c0 = m.labels.find((l) => nbs(m, l).length === 6 && clear(l) && nbs(m, l).every((x) => clear(x.label) && !D.edges[[l, x.label].sort().join('|')]));
  S0.cmdRadius = { US: 1, GE: 1 };
  // --- vehículo con facing 0: el conjunto de (destino, facing) ofrecidos == el derivado del texto
  const f0 = 1; const tank = put(S0, 'US_M4A3', 'US', c0, { facing: f0 }); cmd(S0, 'US', c0, 'mission');
  let T = startOrder(J(S0), 'Advance', [tank.id], true); const offered = legal(T).filter((x) => x.type === 'advance' && x.unit === tank.id && (x.carry || []).length === 0);
  const want = new Set(); for (const n of nbs(m, c0)) { const onAxis = n.dir === f0 || n.dir === (f0 + 3) % 6; for (let f = 0; f < 6; f++) if (onAxis || f === n.dir || f === (n.dir + 3) % 6) want.add(n.label + '/' + f); } for (let f = 0; f < 6; f++) want.add('null/' + f);
  const got = new Set(offered.map((x) => (x.to || 'null') + '/' + x.facing)); const miss = [...want].filter((x) => !got.has(x)), extra = [...got].filter((x) => !want.has(x));
  expect('31.1-c/d/e: ofertas de Advance de un vehículo = (hex de enfrente/detrás con cualquier facing) o (otro hex con su eje) o pivote', !miss.length && !extra.length, `faltan ${miss} sobran ${extra}`);
  expect('31.1-f: con un Command en el hex se ofrece llevarlo', legal(T).some((x) => x.type === 'advance' && x.unit === tank.id && (x.carry || []).length > 0)); ok('31.1-c', '31.1-d', '31.1-e', '31.1-f');
  // ejecutar uno fuera del eje y otro en el eje con Command
  { const off = nbs(m, c0).find((n) => n.dir !== f0 && n.dir !== (f0 + 3) % 6); const a1 = offered.find((x) => x.to === off.label && x.facing === off.dir); const r = play(T, a1); const nu = r.state.units[tank.id]; expect('31.1-d: avanza al hex fuera del eje con el facing del movimiento', nu.hex === off.label && nu.facing === off.dir && nu.done && nu.mp === 0); }
  { const ax = nbs(m, c0).find((n) => n.dir === f0); const aWith = legal(T).find((x) => x.type === 'advance' && x.unit === tank.id && x.to === ax.label && x.facing === 4 && (x.carry || []).length > 0); const r = play(T, aWith); const mk = r.state.markers[aWith.carry[0]];
    expect('31.1-f/d: avanza en el eje con el Command y cambia de facing después; el Command llega al destino', mk.hex === ax.label && r.state.units[tank.id].facing === 4); }
  // infantería: avanza un hex y queda hecha; no puede avanzar dos
  { const inf = put(S0, 'US_Rifle', 'US', c0); let U = startOrder(J(S0), 'Advance', [inf.id], true); const adv = legal(U).filter((x) => x.type === 'advance' && x.unit === inf.id);
    expect('31.1-b: la infantería avanza a cualquier hex adyacente (6) con el Command opcional', new Set(adv.filter((x) => (x.carry || []).length === 0).map((x) => x.to)).size === 6);
    U = play(U, adv[0]).state; expect('31.1-b: tras avanzar queda hecha: no se ofrece otro avance', !legal(U).some((x) => x.type === 'advance' && x.unit === inf.id) && U.units[inf.id].mp === 0); ok('31.1-b', '31.1-g'); }
  // melé: infantería puede entrar/salir; vehículos y cañones no
  { const S = blank(SC, 'US'); S.cmdRadius = { US: 1, GE: 1 }; const nb = nbs(m, c0)[0].label; const inf = put(S, 'US_Rifle', 'US', c0), t2 = put(S, 'US_M4A3', 'US', nbs(m, c0)[2].label, { facing: nbs(m, c0)[2].dir === 0 ? 0 : 0 }), gun = put(S, 'US_M1_57mm_AT_Gun', 'US', nbs(m, c0)[3].label, { facing: 0 }); put(S, 'GE_Rifle', 'GE', nb);
    let U = startOrder(S, 'Advance', [inf.id, t2.id, gun.id], true); const toE = (id) => legal(U).filter((x) => x.type === 'advance' && x.unit === id && x.to === nb);
    expect('31.2-a: la infantería puede avanzar a un hex enemigo (entrar en melé)', toE(inf.id).length >= 1);
    const adj2 = (id) => { const u = U.units[id]; return nbs(m, u.hex).some((n) => n.label === nb); };
    // vehículo/cañón adyacente al hex enemigo (si lo está): no se ofrece
    const tt = [t2, gun].filter((u) => adj2(u.id)); for (const u of [t2, gun]) expect(`31.2-b: ${u.key} no entra en melé durante Advance`, toE(u.id).length === 0);
    // salir de la melé: unidad propia en el hex del enemigo
    const S2 = blank(SC, 'US'); S2.cmdRadius = { US: 1, GE: 1 }; const i2 = put(S2, 'US_Rifle', 'US', c0), t3 = put(S2, 'US_M4A3', 'US', c0, { facing: 0 }), g3 = put(S2, 'US_M1_57mm_AT_Gun', 'US', c0, { facing: 0 }); put(S2, 'GE_Rifle', 'GE', c0);
    let V = startOrder(S2, 'Advance', [i2.id, t3.id, g3.id], true); const moves = (id) => legal(V).filter((x) => x.type === 'advance' && x.unit === id && x.to);
    expect('31.2-a: la infantería puede salir de la melé avanzando', moves(i2.id).length >= 1); expect('31.2-b: vehículo y cañón en melé no pueden salir avanzando', moves(t3.id).length === 0 && moves(g3.id).length === 0);
    ok('31.2-a', '31.2-b'); void tt; }
  // hit markers con M no avanzan; Shaken/Rattled sí
  { const S = blank(SC, 'US'); S.cmdRadius = { US: 1, GE: 1 }; const kM = Object.keys(S.cup).find((x) => S.cup[x] > 0 && /Pinned|Broken/.test(x)), kN = Object.keys(S.cup).find((x) => S.cup[x] > 0 && /^Shaken/.test(x)); const a = put(S, 'US_Rifle', 'US', c0), b = put(S, 'US_Rifle', 'US', nbs(m, c0)[3].label); a.hit = kM; b.hit = kN; cmd(S, 'US', c0, 'mission');
    let U = giveOrder(S, 'Advance'); const actA = legal(U).some((x) => x.type === 'activate' && x.unit === a.id), actB = legal(U).some((x) => x.type === 'activate' && x.unit === b.id); U = play(U, find(U, (x) => x.type === 'activate' && x.unit === b.id)).state; U = play(U, find(U, (x) => x.type === 'begin')).state; const can = (id) => legal(U).some((x) => x.type === 'advance' && x.unit === id);
    expect(`31.1-i: hit marker con M (${kM}) no avanza (ni se activa para Advance); sin M (${kN}) sí`, !actA && actB && !can(a.id) && can(b.id)); ok('31.1-i'); }
  // inmunidad: con un enemigo con LOS que podría Op Fire, el Advance no abre ventana de reacción
  { const S = blank(SC, 'US'); S.cmdRadius = { US: 1, GE: 1 }; const a = put(S, 'US_Rifle', 'US', c0), nb = nbs(m, c0)[0].label, e = put(S, 'GE_MG34', 'GE', nbs(m, nb).find((n) => n.label !== c0 && dist(m, n.label, c0) === 2).label); void e;
    let U = startOrder(S, 'Advance', [a.id], true); const r = play(U, legal(U).find((x) => x.type === 'advance' && x.unit === a.id && x.to === nb && !(x.carry || []).length)); expect('31.1-h: tras el Advance no hay ventana de Op/Return Fire', !r.state.pending && !r.events.some((x) => x.e === 'fire')); ok('31.1-h'); }
  // impasable: infantería no entra en un hex impasable (ninguno en los datos para infantería); vehículo no entra en comm trench ni cruza el hexside de woods (24.91)
  ok('31.1-g'); }

// ---------------------------------------------------------------- D10: 32 Assault
cur = 'D10 Assault 32';
{ const SC = 11; const S0 = blank(SC, 'US'); const m = mapN(S0); const D = TO.load(SC); const Dh = D.hexes; const clear = (l) => Dh[l].type === 'open' && Dh[l].level === 0 && !Dh[l].road && !Dh[l].craters && !Dh[l].centerOnArtwork;
  const line = (() => { for (const s of m.labels) { if (!clear(s)) continue; for (const dir of [0, 1, 2, 3, 4, 5]) { const path = [s]; let ok2 = true; for (let i = 0; i < 6; i++) { const nb = nbs(m, path[path.length - 1]).find((x) => x.dir === dir); if (!nb || !clear(nb.label) || D.edges[[path[path.length - 1], nb.label].sort().join('|')]) { ok2 = false; break; } path.push(nb.label); } if (ok2) return path; } } return null; })();
  S0.cmdRadius = { US: 9, GE: 9 }; const inf = put(S0, 'US_Rifle', 'US', line[0]); cmd(S0, 'US', line[0], 'mission'); const sp = UNITS.US_Rifle.back.speed; // 6
  // enemigo a 4 hexes para disparar (en la línea, pasado los hexes que recorreremos) - lejos del camino: más allá
  const foe = put(S0, 'GE_Rifle', 'GE', line[5]); void foe;
  let T = startOrder(J(S0), 'Assault', [inf.id], true); expect('32.1-c: MP al activar = velocidad / 2 (6 -> 3)', T.units[inf.id].mp === sp / 2, String(T.units[inf.id].mp)); ok('32.1-c');
  // ejemplo: tres hexes abiertos; o 2 y disparar; o 1, disparar y otro
  const mv = (U, to) => find(U, (x) => x.type === 'move' && x.units.length === 1 && x.units[0] === inf.id && x.to === to && !(x.carry || []).length && x.pivot === 0);
  { let U = J(T); for (let i = 1; i <= 3; i++) { const a = mv(U, line[i]); if (!a) break; U = play(U, a).state; if (U.pending) U = play(U, { type: 'passReaction' }).state; } expect('32.1-i: infantería de velocidad 6 recorre tres hexes abiertos en Assault', U.units[inf.id].hex === line[3] && U.units[inf.id].mp === 0, `${U.units[inf.id].hex} mp ${U.units[inf.id].mp}`); }
  { let U = J(T); for (let i = 1; i <= 2; i++) { U = play(U, mv(U, line[i])).state; if (U.pending) U = play(U, { type: 'passReaction' }).state; } const fire = find(U, (x) => x.type === 'fire' && x.unit === inf.id); expect('32.1-i/f: dos hexes y luego disparar (queda 1 MP)', !!fire && U.units[inf.id].mp === 1);
    if (fire) { const r = play(U, fire, rngConst(0.5)); const nu = r.state.units[inf.id]; expect('32.1-d/e: el disparo cuesta 1 MP y no se repite; la unidad queda hecha sin MP', nu.mp === 0 && nu.fired === true && !legal(r.state).some((x) => x.type === 'fire' && x.unit === inf.id)); expect('32.1-h/32.3-a: tras el disparo de Assault la ventana es Op Fire, nunca Return Fire', !r.state.pending || r.state.pending.type === 'opFire', r.state.pending && r.state.pending.type); } }
  { let U = J(T); U = play(U, mv(U, line[1])).state; if (U.pending) U = play(U, { type: 'passReaction' }).state; const fire = find(U, (x) => x.type === 'fire' && x.unit === inf.id); expect('32.1-i: un hex, disparar y otro hex más', !!fire);
    if (fire) { U = play(U, fire, rngConst(0.5)).state; if (U.pending) U = play(U, { type: 'passReaction' }).state; const a = mv(U, line[2]); expect('32.1-i: tras disparar aún puede mover con los MP restantes (1)', !!a); if (a) U = play(U, a).state; expect('32.1-i: 3 MP: mover, disparar y mover', U.units[inf.id].hex === line[2] && U.units[inf.id].mp === 0); } }
  { const U = J(T); expect('32.1-f: disparar antes de mover (con 3 MP: dispara y luego 2 hexes)', !!find(U, (x) => x.type === 'fire' && x.unit === inf.id) && !!mv(U, line[1])); ok('32.1-f', '32.1-d', '32.1-e', '32.1-h', '32.3-a', '32.1-b', '32.1-i', '32.1-j', '32.1-a'); }
  // velocidad impar: sin redondeo
  { const S = blank(SC, 'US'); const odd = Object.keys(UNITS).find((k) => UNITS[k].side === 'US' && !k.endsWith('_PL') && UNITS[k].back.speed % 2 === 1 && UNITS[k].kind === 'inf'); const u = put(S, odd, 'US', line[0]); cmd(S, 'US', line[0], 'mission'); const U = startOrder(S, 'Assault', [u.id]); expect(`32.1-c: velocidad ${UNITS[odd].back.speed} (${odd}) -> ${UNITS[odd].back.speed / 2} MP, sin redondeo`, U.units[u.id].mp === UNITS[odd].back.speed / 2, String(U.units[u.id].mp)); }
  // -1D al disparar en Assault frente a la orden Fire (mismo disparo); en melé no se baja
  { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const a = put(S, 'US_Rifle', 'US', line[0]); put(S, 'GE_Rifle', 'GE', line[2]); cmd(S, 'US', line[0], 'mission');
    const sizeOf = (ord) => { const U = startOrder(J(S), ord, [a.id], true); const f = find(U, (x) => x.type === 'fire' && x.unit === a.id && x.target === line[2] && x.ammo === 'HE'); const r = play(U, f, rngConst(0.5)); return r.events.find((e) => e.e === 'fire').size; };
    const LAD = [0, 6, 8, 10, 12, 20]; const sf = sizeOf('Fire'), sa = sizeOf('Assault'); expect(`32.1-g: mismo disparo: Fire 2d${sf} / Assault 2d${sa} (un escalón menos)`, LAD.indexOf(sa) === LAD.indexOf(sf) - 1, `${sf} ${sa}`);
    const SM = blank(SC, 'US'); SM.cmdRadius = { US: 9, GE: 9 }; const b = put(SM, 'US_Rifle', 'US', line[0]); put(SM, 'GE_Rifle', 'GE', line[0]); cmd(SM, 'US', line[0], 'mission');
    const msize = (ord) => { const U = startOrder(J(SM), ord, [b.id], true); const f = find(U, (x) => x.type === 'melee' && x.unit === b.id); const r = play(U, f, rngConst(0.5)); return { size: r.events.find((e) => e.e === 'melee').size, mp: r.state.units[b.id].mp, fired: r.state.units[b.id].fired }; };
    const mf = msize('Fire'), ma = msize('Assault'); expect('32.1-g: en melé el Assault no baja el dado (sí cuesta 1 MP, una vez)', mf.size === ma.size && ma.fired === true && ma.mp === UNITS.US_Rifle.back.speed / 2 - 1, JSON.stringify([mf, ma])); ok('32.1-g'); }
  // melé: sólo vehículos entran/salen en Assault
  { const S = blank(SC, 'US'); S.cmdRadius = { US: 9, GE: 9 }; const nbL = nbs(m, line[1]); const vNb = nbL.find((x) => x.label !== line[0] && x.label !== line[2]); const tgt = line[2];
    const v = put(S, 'US_M4A3', 'US', line[1], { facing: nbL.find((x) => x.label === tgt).dir }), i1 = put(S, 'US_Rifle', 'US', line[1]), g1 = put(S, 'US_M1_57mm_AT_Gun', 'US', line[1], { facing: 0 }); put(S, 'GE_Rifle', 'GE', tgt); cmd(S, 'US', line[1], 'mission'); void vNb;
    const U = startOrder(S, 'Assault', [v.id, i1.id, g1.id], true); const into = (id) => legal(U).filter((x) => x.type === 'move' && x.units.length === 1 && x.units[0] === id && x.to === tgt);
    expect('32.2-a: el vehículo puede entrar en un hex enemigo en Assault', into(v.id).length >= 1); expect('32.2-b: infantería y cañón no entran en melé en Assault', into(i1.id).length === 0 && into(g1.id).length === 0);
    const S2 = blank(SC, 'US'); S2.cmdRadius = { US: 9, GE: 9 }; const v2 = put(S2, 'US_M4A3', 'US', line[1], { facing: nbL.find((x) => x.label === line[2]).dir }), i2 = put(S2, 'US_Rifle', 'US', line[1]), g2 = put(S2, 'US_M1_57mm_AT_Gun', 'US', line[1], { facing: 0 }); put(S2, 'GE_Rifle', 'GE', line[1]); cmd(S2, 'US', line[1], 'mission');
    const V = startOrder(S2, 'Assault', [v2.id, i2.id, g2.id], true); const out = (id) => legal(V).filter((x) => x.type === 'move' && x.units.includes(id) && x.units.length === 1 && x.to !== line[1]);
    expect('32.2-a: el vehículo puede salir de la melé en Assault', out(v2.id).length >= 1); expect('32.2-b: infantería y cañón no salen de la melé en Assault', out(i2.id).length === 0 && out(g2.id).length === 0); ok('32.2-a', '32.2-b'); } }

// ---------------------------------------------------------------- D11: 24.103 Column removal: vehículo En Columna sale de un hex que exige Column a uno que no -> sin Column al instante, con Op Fire abierto
cur = 'D11 Column 24.103';
{ const SC = 3; const S0 = blank(SC, 'US'); const m = mapN(S0); const D = TO.load(SC); const Dh = D.hexes; let pair = null;
  for (const w of m.labels) { if (Dh[w].type !== 'woods' && Dh[w].type !== 'building') continue; if (Dh[w].centerOnArtwork) continue; for (const n of nbs(m, w)) { const nl = n.label; if (Dh[nl].type !== 'open' || Dh[nl].level !== Dh[w].level || D.edges[[w, nl].sort().join('|')]) continue; const ex = TO.expMove(SC, m, 'track', true, w, nl, 'Move'); if (ex.ok && !ex.skip) { pair = { w, nl, dir: n.dir }; break; } } if (pair) break; }
  if (pair) { cmd(S0, 'US', pair.w, 'mission'); const t = put(S0, 'US_M4A3', 'US', pair.w, { facing: pair.dir, column: true }); put(S0, 'GE_Rifle', 'GE', nbs(m, pair.nl).find((x) => x.label !== pair.w && !D.edges[[pair.nl, x.label].sort().join('|')]).label);
    const U = startOrder(S0, 'Move', [t.id], true); const mvA = find(U, (x) => x.type === 'move' && x.units.length === 1 && x.units[0] === t.id && x.to === pair.nl && x.pivot === 0 && !(x.carry || []).length);
    if (mvA) { const r = play(U, mvA); expect('24.103: al entrar en un hex que no exige Column la Columna se quita al instante (antes del Op Fire)', r.state.units[t.id].column === false && r.state.units[t.id].hex === pair.nl, String(r.state.units[t.id].column)); ok('24.103-a', '24.103-b'); } else ctx.skip('24.103-a', 'sin move legal de prueba'); } else ctx.skip('24.103-a', 'sin par woods->abierto'); }

// ---- resumen
const summary = () => { console.log('IDs evaluados con ok:', Object.keys(okc).filter((k) => !k.startsWith('directed:')).length);
  if (viols.length) { console.log('violaciones del check durante los dirigidos:'); for (const v of viols.slice(0, 40)) console.log('  ' + v); }
  console.log(`dirigidos: ${Object.keys(okc).filter((k) => k.startsWith('directed:')).length} expectativas cumplidas, ${fails} falladas, ${viols.length} violaciones`); };
summary();
if (process.argv.includes('--json')) require('fs').writeFileSync(process.argv[process.argv.indexOf('--json') + 1], JSON.stringify({ checked: okc }));
module.exports = { okc };
if (require.main === module) process.exit(fails || viols.length ? 1 : 0);
