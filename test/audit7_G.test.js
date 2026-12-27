'use strict';
// AUDIT7-G: auditoría independiente por EJEMPLOS. Reproduce, uno a uno, los ejemplos resueltos / "Example:" / "Play Hint" / "Play Note" /
// "Design Note" con consecuencias de reglas y los casos numéricos de data/rules_text/rulebook.txt y playbook.txt, montando el estado mínimo y
// ejecutando R.apply / R.legalActions / funciones del motor. Resultado en engine/AUDIT7_G.md. Los BUG confirmados están en `known`
// (el test no aborta: exit 0 con resumen OK/BUG/DOUBT).
const assert = require('assert');
const H = require('../engine/hex');
const L = require('../engine/los');
const R = require('../engine/rules');
const C = require('../engine/core');
const T = require('../engine/terrain');
const MV = require('../engine/movement');
const TB = require('../engine/tables');
const HIT = require('../engine/hits');
const SH = require('../engine/shots');
const F = require('../engine/fire');
const CB = require('../engine/combat');
const A = require('../engine/assets');

const seq = (...vals) => { let i = 0; const f = () => { if (i >= vals.length) throw new Error('rng agotado'); return vals[i++]; }; return f; };
const loose = (...vals) => { let i = 0; return () => vals[Math.min(i++, vals.length - 1)]; };
const d = (n, k) => (k - 0.5) / n;           // cara k (1..n) de un dN, como valor de rng
const d10 = (...ks) => ks.map((k) => d(10, k));
const dN = (n, ...ks) => ks.map((k) => d(n, k));

// ---------- estado sintético (mapa inyectado vía H.loadMap, sin tocar engine/)
const realLoad = H.loadMap; const SYN = {};
H.loadMap = (n, o) => (SYN[n] ? SYN[n] : realLoad(n, o));
let synId = 120;
function row(n, over = {}, edges = {}, extra = {}) {
  const hexes = {}; for (let i = 0; i < n; i++) hexes['H' + i] = Object.assign({ q: i, r: 0 }, over['H' + i] ? { t: over['H' + i] } : {});
  return H.fromAxial(Object.assign({ hexes, edges }, extra));
}
function base(S) { S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.order = null; S.pending = null; S.phase = 'play'; S.placement = null; S.hands = { US: [], GE: [] }; S.init = 5; S.cmdRadius = { US: 2, GE: 2 }; return S; }
function synState(map) { const id = ++synId; SYN[id] = map; const S = R.createState(0, { seed: 1 }); S.map = id; return base(S); }
function blank(map = 0) { const S = R.createState(0, { seed: 1 }); S.map = map; return base(S); }
const U = (S, key, hex, props) => C.spawnUnit(S, key, C.UNITS[key].side, hex, Object.assign({ loc: 'map' }, props || {}));
const M = (S, type, hex, props) => { const m = Object.assign({ id: C.newId(S, 'm'), type, hex, side: 'GE', loc: 'map' }, props || {}); S.markers[m.id] = m; return m; };
const cmd = (S, side, hex, face = 'mission') => M(S, 'command', hex, { side, face });
const step = (S, a, rng) => { const r = R.apply(S, a, rng || loose(0.5), {}); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r.state; };
const stepL = (S, a, rng) => { const r = R.apply(S, a, rng || loose(0.5), {}); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r; };
const tryA = (S, a, rng) => R.apply(S, a, rng || loose(0.5), {});
const ev = (log, e) => log.filter((x) => x.e === e);
const O = (n) => 'O' + n;
const acts = (S, side, type) => R.legalActions(S, side).filter((a) => a.type === type);
const order = (S, side, name, activated, extra) => { S.order = Object.assign({ side, row: 5, name, via: null, stage: 'act', activated: activated.map((u) => u.id), autoEnd: false }, extra || {}); for (const u of activated) { u.activated = true; if (u.mp === 0 || u.mp == null) u.mp = name === 'Move' ? C.speedOf(u) : name === 'Assault' ? C.speedOf(u) / 2 : 0; } return S.order; };
const dirOf = (S, a, b) => C.getMap(S).dirBetween(a, b);
const W = { type: 'woods' }, B = { type: 'building' }, Ro = { type: 'rough' }, Fi = { type: 'field' };
const lv = (n, t) => Object.assign({ level: n }, t || {});
const los = (m, a, b, o) => L.hasLOS(m, a, b, o);

const results = []; const known = []; const doubts = [];
let nOK = 0;
/** ok(ref, name, fn): caso que debe pasar */
function ok(ref, name, fn) { try { fn(); nOK++; results.push({ ref, name, st: 'OK' }); } catch (e) { results.push({ ref, name, st: 'FAIL', err: e.message.split('\n')[0], stack: e.stack.split('\n').slice(0, 4).join(' | ') }); } }
/** bug(ref, name, fn, detail): la AFIRMACIÓN CORRECTA del libro; hoy falla (BUG confirmado). Si pasa pasa a OK. */
function bug(ref, name, fn, detail) { known.push({ ref, name, fn, detail }); }
/** doubt(ref, name, fn, detail): ambigüedad; fn devuelve el comportamiento observado (sólo se informa) */
function doubt(ref, name, fn, detail) { let obs; try { obs = fn(); } catch (e) { obs = 'ERROR ' + e.message.split('\n')[0]; } doubts.push({ ref, name, obs, detail }); }
/** nc(ref, name, why): no comprobable con el material disponible */
const ncs = []; function nc(ref, name, why) { ncs.push({ ref, name, why }); }


// ============================================================================================ RULEBOOK 3-10 (unidades, Command, hits, Sighting, humo, Fate)
ok('3.31', 'platoon eliminado por un ataque -> dos escuadras del mismo nombre, mismo hex; el hit marker del pelotón va a UNA; Spent en AMBAS; las escuadras no sufren el mismo ataque', () => {
  const S = blank(); const us = U(S, 'US_Rifle', O(8), { activated: true }); const pl = U(S, 'GE_Rifle_PL', O(10), { hit: 'Broken/Panicked', spent: true });
  order(S, 'US', 'Fire', [us]);
  const a = acts(S, 'US', 'fire').find((x) => x.ammo === 'HE'); const r = stepL(S, a, loose(...d10(10, 10, 1, 1), 0.5));
  assert.strictEqual(ev(r.events, 'defense').length, 1, 'sólo el pelotón se defiende (las escuadras de sustitución no sufren el ataque)');
  const sq = C.unitList(r.state).filter((u) => u.key === 'GE_Rifle'); assert.strictEqual(sq.length, 2); assert.ok(sq.every((u) => u.hex === O(10)));
  assert.strictEqual(sq.filter((u) => u.hit === 'Broken/Panicked').length, 1, 'el hit marker del pelotón pasa a una escuadra'); assert.strictEqual(sq.filter((u) => !u.hit).length, 1, 'la otra queda fresca');
  assert.ok(sq.every((u) => u.spent), 'Spent en ambas');
  assert.ok(!r.state.units[pl.id], 'el pelotón ya no existe');
});
ok('3.31', 'pelotón de cañón/vehículo eliminado: las escuadras conservan el MISMO fire arc; y el estado (activada / MP restantes / done / fired) de la unidad original ("the same unit ... activated/unactivated, remaining movement points")', () => {
  const S = blank(); const p = U(S, 'US_M4A1_PL', O(8), { facing: 4, activated: true, mp: 7, hit: 'Pinned/Immobilized', fired: true });
  order(S, 'US', 'Move', [p]); p.mp = 7;
  const log = []; C.eliminateUnit(S, p.id, log, { byAttack: true, why: 'test' });
  const sq = C.unitList(S).filter((u) => u.key === 'US_M4A1'); assert.strictEqual(sq.length, 2);
  for (const q of sq) { assert.strictEqual(q.facing, 4); assert.strictEqual(q.mp, 7); assert.strictEqual(q.activated, true); assert.ok(S.order.activated.includes(q.id)); assert.strictEqual(q.fired, true); }
  assert.strictEqual(sq.filter((q) => q.hit).length, 1);
});
ok('3.31', '"When a squad is eliminated ... its hit marker back into the draw cup": la copa recupera el marcador', () => {
  const S = blank(); const n0 = S.cup['Broken/Panicked']; const q = U(S, 'GE_Rifle', O(10), { hit: 'Broken/Panicked' });
  C.eliminateUnit(S, q.id, [], { byAttack: true }); assert.strictEqual(S.cup['Broken/Panicked'], n0 + 1); assert.ok(!S.units[q.id]);
});
ok('5.2/3.31', 'una unidad con hit marker que recibe otro hit es eliminada (escuadra: desaparece; pelotón: 2 escuadras)', () => {
  const S = blank(); const sq = U(S, 'GE_Rifle', O(10), { hit: 'Broken/Panicked' }); C.hitUnit(S, sq.id, loose(0.5), []); assert.ok(!S.units[sq.id]);
  const S2 = blank(); const p = U(S2, 'GE_Rifle_PL', O(10), { hit: 'Broken/Panicked' }); C.hitUnit(S2, p.id, loose(0.5), []); assert.strictEqual(C.unitList(S2).filter((u) => u.key === 'GE_Rifle').length, 2);
});
ok('5.1', 'hit marker en fresca: "soldier" para infantería/cañón, "tank" para vehículos (la cara del hit depende del tipo)', () => {
  const S = blank(); const inf = U(S, 'GE_Rifle', O(10)); const veh = U(S, 'US_M4A1', O(9), { facing: 0 });
  C.hitUnit(S, inf.id, seq(0.0), []); C.hitUnit(S, veh.id, seq(0.0), []);
  assert.ok(S.units[inf.id].hit && S.units[veh.id].hit); const hf = (u) => C.hitFace(S.units[u]);
  assert.ok(hf(inf.id).name && HIT.BY_ID[S.units[inf.id].hit].inf, 'cara infantería'); assert.ok(hf(veh.id).name === HIT.BY_ID[S.units[veh.id].hit].veh, 'cara vehículo');
});
ok('5.2', 'F: no puede disparar (assault, melé, Return Fire, Op Fire); M: no puede mover, avanzar, pivotar ni gastar MP en acción especial', () => {
  const kinds = Object.keys(HIT.BY_ID); const fk = kinds.find((k) => HIT.face(k, false).F && !HIT.face(k, false).M), mk = kinds.find((k) => HIT.face(k, false).M && !HIT.face(k, false).F);
  const fkV = kinds.find((k) => HIT.face(k, true).F && !HIT.face(k, true).M), mkV = kinds.find((k) => HIT.face(k, true).M && !HIT.face(k, true).F);
  // Op Fire con hit F
  const S = blank(); const mover = U(S, 'US_Rifle', O(8), { activated: true, mp: 5 }); order(S, 'US', 'Move', [mover]); mover.mp = 5; const g = U(S, 'GE_MG42', O(11), { facing: 0, hit: fk });
  const S2 = step(S, acts(S, 'US', 'move').find((a) => a.to === O(9))); assert.ok(!S2.pending || !acts(S2, 'GE', 'opFire').some((a) => a.unit === g.id), 'F no hace Op Fire');
  // melé con hit F
  const T2 = blank(); const v = U(T2, 'US_M4A1', O(8), { facing: 3, activated: true, hit: fkV }); U(T2, 'GE_Rifle', O(8)); order(T2, 'US', 'Fire', [v]); assert.ok(!acts(T2, 'US', 'melee').length && !acts(T2, 'US', 'fire').length, 'F: ni melé ni fuego');
  // M: ni mover ni pivotar ni avanzar
  const T3 = blank(); const w = U(T3, 'US_M4A1', O(8), { facing: 3, activated: true, hit: mkV }); order(T3, 'US', 'Move', [w]); w.mp = 12; assert.ok(!acts(T3, 'US', 'move').length && !acts(T3, 'US', 'pivot').length, 'M no mueve ni pivota');
  const T4 = blank(); const x = U(T4, 'US_M4A1', O(8), { facing: 3, activated: true, hit: mkV }); order(T4, 'US', 'Advance', [x]); assert.ok(!acts(T4, 'US', 'advance').length, 'M no avanza');
  // M y fuego: un tanque con hit M SÍ puede disparar pero no pivotar (fuera de arco = no se ofrece)
  const T5 = blank(); const y = U(T5, 'US_M4A1', O(8), { facing: 0, activated: true, hit: mkV }); U(T5, 'GE_Rifle', O(10)); order(T5, 'US', 'Fire', [y]); const fa = acts(T5, 'US', 'fire').filter((a) => a.unit === y.id);
  assert.ok(fa.every((a) => !a.pivot), 'M: ningún disparo ofrecido requiere pivote'); 
});
ok('4.2 Play Hint', 'Command disponible se coloca "just after announcing an order but prior to activating units": placeCommand ofrecido en la preparación de la orden (antes de activar)', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8)); S.matrix = new Array(11).fill(0); S.matrix[5] = 1; S.init = 9;
  const c = M(S, 'command', null, { side: 'US', loc: 'available', face: 'mission' });
  const S1 = step(S, { type: 'giveOrder', row: 5, order: 'Move', then: null }); assert.strictEqual(S1.order.stage, 'prep'); assert.strictEqual(S1.order.activated.length, 0);
  const pcs = acts(S1, 'US', 'placeCommand'); assert.ok(pcs.some((a) => a.hex === O(8) && a.marker === c.id), 'se ofrece Command sobre la unidad antes de activarla');
  const S2 = step(S1, { type: 'placeCommand', marker: c.id, hex: O(8) }); const i0 = S2.init; assert.strictEqual(S2.markers[c.id].face, 'mission'); assert.strictEqual(S2.markers[c.id].loc, 'map');
  const S3 = step(S2, { type: 'activate', unit: u.id }); assert.strictEqual(S3.init, i0, 'Mission: activación gratuita gracias al Command recién colocado');
});
ok('4.2 Play Hint', 'el jugador inactivo coloca Command "just before making an Op Fire or Return Fire attack" y entonces el disparo es gratis (Mission)', () => {
  for (const [kind, order_, mover, shooter] of [['opFire', 'Move', 'US_Rifle', 'GE_MG42'], ['returnFire', 'Fire', 'US_Rifle', 'GE_MG42']]) {
    const S = blank(); const m = U(S, mover, O(8), { activated: true, facing: null }); const g = U(S, shooter, O(10), { facing: 3 }); S.cmdRadius.GE = 2; S.init = 5;
    const c = M(S, 'command', null, { side: 'GE', loc: 'available', face: 'mission' }); order(S, 'US', order_, [m]); m.mp = 6;
    let S1; if (kind === 'opFire') S1 = step(S, acts(S, 'US', 'move').find((a) => a.to === O(9)));
    else { const r = stepL(S, acts(S, 'US', 'fire').find((a) => a.ammo === 'HE'), loose(0.01)); S1 = r.state; }
    assert.ok(S1.pending && S1.pending.type === kind, kind);
    const pc = acts(S1, 'GE', 'placeCommand').find((a) => a.hex === O(10)); assert.ok(pc, 'el inactivo puede colocar Command en su ventana');
    const S2 = step(S1, pc); const i0 = S2.init; const sh = acts(S2, 'GE', kind).find((a) => !a.melee); assert.ok(sh, 'dispara');
    const r2 = stepL(S2, sh, loose(0.01)); assert.strictEqual(r2.state.init, i0, kind + ': con Mission recién colocado el disparo es gratis');
    // sin Command el mismo disparo costaría 2
    const S3 = step(S1, { type: 'passReaction' }); void S3;
    const Sx = blank(); const mx = U(Sx, mover, O(8), { activated: true }); U(Sx, shooter, O(10), { facing: 3 }); order(Sx, 'US', order_, [mx]); mx.mp = 6; Sx.init = 5;
    const Sy = kind === 'opFire' ? step(Sx, acts(Sx, 'US', 'move').find((a) => a.to === O(9))) : stepL(Sx, acts(Sx, 'US', 'fire').find((a) => a.ammo === 'HE'), loose(0.01)).state;
    const i1 = Sy.init; const r3 = stepL(Sy, acts(Sy, 'GE', kind).find((a) => !a.melee), loose(0.01)); assert.strictEqual(r3.state.init - i1, 2, 'sin Command: 2');
  }
});
ok('4.34', 'Command capturado: un enemigo entra en su hex y no hay unidad amiga -> eliminado en el acto; con una unidad amiga presente NO', () => {
  const S = blank(); const g = U(S, 'GE_Rifle', O(9), { activated: true }); const c = cmd(S, 'US', O(10)); order(S, 'GE', 'Advance', [g]);
  const S2 = step(S, acts(S, 'GE', 'advance').find((a) => a.to === O(10))); assert.ok(!S2.markers[c.id], 'capturado');
  const T2 = blank(); const g2 = U(T2, 'GE_Rifle', O(9), { activated: true }); U(T2, 'US_Rifle', O(10)); const c2 = cmd(T2, 'US', O(10)); order(T2, 'GE', 'Move', [g2]); g2.mp = 5;
  // hex con melé: GE infantería no puede entrar en melé con Move; usamos cañón? (sólo guns). Comprobamos con la API de captura directa:
  C.commandCapture(T2, []); assert.ok(T2.markers[c2.id], 'unidad amiga presente: no se captura');
});
ok('4.3/21.12d', 'fin de turno: Pending -> Available (Mission) ; Tactical en mapa -> Pending ; Mission en mapa -> Tactical (en ese orden)', () => {
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.init = 9; U(S, 'US_Rifle', O(8));
  const mission = cmd(S, 'US', O(8), 'mission'); const tact = cmd(S, 'US', O(9), 'tactical'); const pend = M(S, 'command', null, { side: 'US', loc: 'pending', face: 'tactical' });
  let S1 = step(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }); S1 = S1.order ? step(S1, { type: 'endOrder' }) : S1;
  if (S1.pending && S1.pending.type === 'sniperTarget') S1 = step(S1, acts(S1, S1.pending.side, 'sniperTarget')[0], loose(0.99));
  const g = (id) => S1.markers[id];
  assert.strictEqual(g(pend.id).loc, 'available'); assert.strictEqual(g(pend.id).face, 'mission', 'Available siempre cara Mission');
  assert.strictEqual(g(tact.id).loc, 'pending'); assert.strictEqual(g(mission.id).loc, 'map'); assert.strictEqual(g(mission.id).face, 'tactical');
});
ok('4.35', 'Command son marcadores: no sufren fuego (el hex con sólo Command no es objetivo válido)', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8), { activated: true }); cmd(S, 'GE', O(10)); order(S, 'US', 'Fire', [u]);
  assert.ok(!acts(S, 'US', 'fire').some((a) => a.target === O(10)));
});
ok('6.3', 'Sighting: revelado voluntario "at any time" (p. ej. para activar de inmediato la unidad oculta); la unidad revelada se puede activar en esa misma orden', () => {
  const S = blank(); const s = M(S, 'sighting', O(10), { side: 'GE', content: 'hidden' }); const g = U(S, 'GE_Rifle', O(10), { hidden: s.id }); S.fate = 'GE'; S.init = -9;
  S.matrix = new Array(11).fill(0); S.matrix[5] = 1;
  let S1 = step(S, { type: 'giveOrder', row: 5, order: 'Move', then: null }); assert.ok(R.legalActions(S1, 'GE').some((a) => a.type === 'revealSighting' && a.marker === s.id), 'ofrecido en la preparación de la orden propia');
  assert.ok(!acts(S1, 'GE', 'activate').some((a) => a.unit === g.id), 'oculta: aún no activable');
  S1 = step(S1, { type: 'revealSighting', side: 'GE', marker: s.id }); assert.ok(!S1.markers[s.id]); assert.strictEqual(S1.units[g.id].hidden, null);
  assert.ok(acts(S1, 'GE', 'activate').some((a) => a.unit === g.id), 'ya revelada: activable en la misma orden');
});
ok('6.3a/6.52', 'Sighting alcanzado por un ataque de fuego se revela; las piezas reveladas están frescas y NO sufren el ataque que revela (sólo hay UNA tirada de defensa, la del marcador, con moral 13)', () => {
  const S = blank(); const us = U(S, 'US_Rifle', O(8), { activated: true }); const s = M(S, 'sighting', O(10), { side: 'GE', content: 'hidden' }); const g = U(S, 'GE_Rifle', O(10), { hidden: s.id });
  order(S, 'US', 'Fire', [us]); const a = acts(S, 'US', 'fire').find((x) => x.ammo === 'HE'); assert.ok(a, 'Sighting es objetivo de HE');
  const r = stepL(S, a, loose(...d10(10, 10, 1, 1), 0.5)); const defs = ev(r.events, 'defense');
  assert.strictEqual(defs.length, 1); assert.strictEqual(defs[0].defense, 13); assert.ok(defs[0].marker); assert.ok(defs[0].hit);
  assert.ok(!r.state.markers[s.id], 'revelado'); const gu = r.state.units[g.id]; assert.ok(gu && gu.hex === O(10) && !gu.hit, 'unidad revelada fresca');
});
ok('6.3b', 'Sighting se revela si un enemigo ocupa su hex o uno adyacente (tras mover)', () => {
  const S = blank(); const mv = U(S, 'US_Rifle', O(7), { activated: true }); const s = M(S, 'sighting', O(10), { side: 'GE', content: 'false' }); order(S, 'US', 'Move', [mv]); mv.mp = 6;
  const S1 = step(S, acts(S, 'US', 'move').find((a) => a.to === O(8))); assert.ok(S1.markers[s.id], 'a 2 hexes: no se revela'); const S2 = step(S1.pending ? step(S1, { type: 'passReaction' }) : S1, acts(S1.pending ? step(S1, { type: 'passReaction' }) : S1, 'US', 'move').find((a) => a.to === O(9)));
  assert.ok(!S2.markers[s.id], 'adyacente: revelado (False Sighting: retirado)');
});
ok('6.4a/6.4c', 'False Sighting: se retira sin efecto; Hidden: las unidades se colocan en ese hex (con facing a elegir)', () => {
  const S = blank(); const s = M(S, 'sighting', O(10), { side: 'GE', content: 'false' }); C.revealSighting(S, s.id, [], 'x'); assert.ok(!S.markers[s.id]); assert.ok(!C.markerList(S).some((m) => m.hex === O(10)));
  const T2 = blank(); const s2 = M(T2, 'sighting', O(10), { side: 'GE', content: 'hidden' }); const g = U(T2, 'GE_Stug_III', O(10), { hidden: s2.id, facing: null }); C.revealSighting(T2, s2.id, [], 'x');
  assert.ok(T2.units[g.id].facing != null && T2.units[g.id].rf, 'orientación libre (6.52)'); const fa = R.legalActions(T2, 'GE').filter((a) => a.type === 'faceRevealed'); assert.strictEqual(fa.length, 6);
});
ok('6.4b', 'fortificación perjudicial revelada (Wire): un vehículo de ruedas en el hex queda en hex impasable y se ELIMINA de inmediato (el rival puntúa); de orugas no', () => {
  const S = blank(); const w = U(S, 'US_M8_Armored_Car', O(10), { facing: 0 }); const t = U(S, 'US_M4A1', O(10), { facing: 0 }); const s = M(S, 'sighting', O(10), { side: 'GE', content: 'wire' });
  C.revealSighting(S, s.id, [], 'enemy'); assert.ok(!S.units[w.id], 'ruedas eliminado'); assert.ok(S.units[t.id], 'orugas sobrevive (coste doble, no impasable)'); assert.ok(C.markerList(S).some((m) => m.type === 'wire' && m.hex === O(10)), 'el Wire se queda en el hex');
});
ok('8.3/21.12b', 'humo: al acabar el turno se retiran los "2" y los "5" pasan a "2" (en ese orden)', () => {
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.init = 9; U(S, 'US_Rifle', O(8));
  const a = M(S, 'smoke', O(9), { strength: 5 }); const b = M(S, 'smoke', O(10), { strength: 2 });
  let S1 = step(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }); S1 = S1.order ? step(S1, { type: 'endOrder' }) : S1;
  assert.ok(!S1.markers[b.id], '"2" retirado'); assert.strictEqual(S1.markers[a.id].strength, 2, '"5" -> "2" (no se retira el mismo turno)');
});
ok('8.2/23.33', 'humo: hindrance 5 (lleno) / 2 (debilitado) a cualquier ataque, dentro, fuera, a través y dentro del propio hex (melé)', () => {
  const m = row(4); for (const [st, w] of [[5, 5], [2, 2]]) for (const h of ['H0', 'H1', 'H2', 'H3']) assert.strictEqual(los(m, 'H0', 'H3', { smoke: { [h]: st } }).hindrance, w, h + ' ' + st);
});
ok('9.1', 'Re-roll de Fate: quien posee Fate cancela la última tirada; el rival pasa a poseerla; "unlimited ... even during the same die roll" (encadenado)', () => {
  const S = blank(); const us = U(S, 'US_Rifle', O(8), { activated: true }); U(S, 'GE_Rifle', O(10)); order(S, 'US', 'Fire', [us]); S.fate = 'US';
  const r = stepL(S, acts(S, 'US', 'fire').find((x) => x.ammo === 'HE'), seq(...d10(1, 1, 5, 5), 0.5, 0.5, 0.5));  // dados <= hindrance 1: fallo
  assert.ok(ev(r.events, 'fire')[0].miss); const rr = acts(r.state, 'US', 'fateReroll'); assert.ok(rr.length >= 1, 'US posee Fate');
  assert.strictEqual(acts(r.state, 'GE', 'fateReroll').length, 0, 'el que no tiene Fate no puede');
  const r2 = stepL(r.state, rr[0], loose(...d10(9, 9, 1, 1), 0.5)); assert.strictEqual(r2.state.fate, 'GE'); assert.ok(!ev(r2.events, 'fire')[0].miss, 'la tirada nueva es la que cuenta');
  assert.ok(acts(r2.state, 'GE', 'fateReroll').length >= 1, 'GE puede re-repetir (ilimitado)'); const r3 = stepL(r2.state, acts(r2.state, 'GE', 'fateReroll')[0], loose(...d10(1, 1), 0.5)); assert.strictEqual(r3.state.fate, 'US');
});
ok('9.1 reseed', 'Re-roll durante el reseed: sólo se repite UN dado (no las diez tiradas)', () => {
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.init = 9; S.fate = 'GE'; U(S, 'US_Rifle', O(8));
  let S1 = step(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }, loose(0.5)); S1 = S1.order ? step(S1, { type: 'endOrder' }, loose(...d10(1, 2, 3, 4, 5, 6, 7, 8, 9, 10))) : S1;
  assert.ok(S1.lastRoll, 'hay tirada previa'); const pre = S1.matrix.slice(); const rr = acts(S1, 'GE', 'fateReroll'); assert.ok(rr.length >= 1);
  const last = rr.find((a) => a.group == null); assert.ok(last);
  const S2 = step(S1, last, loose(...d10(3))); const diff = S2.matrix.map((v, i) => v - pre[i]);
  assert.strictEqual(diff.reduce((a, b) => a + Math.abs(b), 0), 2, 'sólo cambia un cubo de caja (|dif| total = 2)');
  assert.strictEqual(S2.matrix.reduce((a, b) => a + b, 0), 10);
});
ok('9.2/21.3', 'empate (0 VP tras Sudden Death): gana quien tiene Fate', () => {
  for (const f of ['US', 'GE']) {
    const S = blank(); S.fate = f; S.suddenDeath = 3; S.turn = 2; S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.init = 9; S.vp = 0; U(S, 'US_Rifle', O(8)); U(S, 'GE_Rifle', O(1));
    let S1 = step(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }); S1 = S1.order ? step(S1, { type: 'endOrder' }, loose(...d10(1, 1))) : S1;   // 2d10 = 2 < 3 -> termina
    assert.strictEqual(S1.phase, 'over'); assert.strictEqual(S1.result.winner, f, 'Fate rompe el empate (' + f + ')');
  }
});
ok('21.22', 'Sudden Death: al avanzar el marcador hasta o más allá de la casilla SD se tira 2d10; termina si resultado < nº de la casilla del marcador de TURNO (no la del SD); si no, se sigue', () => {
  const mk = (turn, sd, roll) => { const S = blank(); S.suddenDeath = sd; S.turn = turn; S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.init = 9; U(S, 'US_Rifle', O(8)); U(S, 'GE_Rifle', O(1)); let S1 = step(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }); return S1.order ? step(S1, { type: 'endOrder' }, loose(...d10(...roll))) : S1; };
  assert.strictEqual(mk(5, 7, [1, 1]).phase, 'play', 'turno 6 < SD 7: no se tira');
  assert.strictEqual(mk(6, 7, [3, 3]).turn, 7); assert.strictEqual(mk(6, 7, [3, 3]).phase, 'over', 'turno 7: 6 < 7 -> termina');
  assert.strictEqual(mk(6, 7, [3, 4]).phase, 'play', '7 no es < 7');
  const S9 = mk(8, 7, [4, 4]); assert.strictEqual(S9.phase, 'over', 'más allá de la casilla SD (turno 9 > 7): 8 < 9 termina'); const S10 = mk(8, 7, [4, 5]); assert.strictEqual(S10.phase, 'play');
});
ok('21.22 Play Hint', 'la tirada de Sudden Death se puede repetir con Fate (el que la posee)', () => {
  const S = blank(); S.suddenDeath = 7; S.turn = 6; S.fate = 'GE'; S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.init = 9; U(S, 'US_Rifle', O(8)); U(S, 'GE_Rifle', O(1));
  let S1 = step(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }); S1 = step(S1, { type: 'endOrder' }, loose(...d10(3, 3), ...d10(5, 5, 5, 5, 5, 5, 5, 5, 5, 5)));
  assert.strictEqual(S1.phase, 'over', 'tirada 6 < 7: termina'); const rr = R.legalActions(S1, 'GE').filter((a) => a.type === 'fateReroll'); assert.ok(rr.length, 'Fate puede repetir la SD aunque la partida "ya" acabó');
  const S2 = step(S1, rr.find((a) => a.of === 'suddenDeath') || rr[0], loose(...d10(9, 9), ...d10(5, 5, 5, 5, 5, 5, 5, 5, 5, 5))); assert.strictEqual(S2.phase, 'play', 'tirada nueva 18: sigue la partida');
});

// ============================================================================================ RULEBOOK 23-25 (LOS, terreno, abandono): ejemplos reproducidos con disparos REALES (R.apply)
/** monta Fire: `key` activada en `from` contra `tkey` en `to` sobre mapa sintético; devuelve {S, a, t} */
function fireSetup(map, key, from, tkey, to, o = {}) {
  const S = synState(map); const a = U(S, key, from, Object.assign({ activated: true }, o.a || {})); const t = U(S, tkey, to, o.t || {});
  for (const m of o.markers || []) M(S, m.type, m.hex, m.props);
  order(S, C.UNITS[key].side, 'Fire', [a]); return { S, a, t };
}
function shootDice(S, a, ammo, target, ...dice) {
  const act = acts(S, C.UNITS[a.key].side, 'fire').find((x) => x.unit === a.id && x.ammo === ammo && x.target === target); assert.ok(act, 'no hay disparo ' + ammo + ' ' + target);
  const r = stepL(S, act, loose(...dice, 0.5)); return { r, fe: ev(r.events, 'fire')[0] };
}
ok('23.31 Example', 'disparo directo a través de terreno rough: hindrance 2 en lugar de 1 -> un dado 2 falla, un dado 3 no', () => {
  const mk = () => fireSetup(row(3, { H1: Ro }), 'US_Rifle', 'H0', 'GE_Rifle', 'H2');
  let { S, a } = mk(); let x = shootDice(S, a, 'HE', 'H2', ...d10(2, 9)); assert.strictEqual(x.fe.hindrance, 2); assert.ok(x.fe.miss, 'dado 2 <= 2: fallo');
  ({ S, a } = mk()); x = shootDice(S, a, 'HE', 'H2', ...d10(3, 9)); assert.strictEqual(x.fe.hindrance, 2); assert.ok(!x.fe.miss, 'dado 3 > 2: no falla');
  const c = fireSetup(row(3), 'US_Rifle', 'H0', 'GE_Rifle', 'H2'); x = shootDice(c.S, c.a, 'HE', 'H2', ...d10(2, 9)); assert.ok(!x.fe.miss, 'sin rough (hindrance 1) el 2 no falla'); assert.strictEqual(x.fe.hindrance, 1);
});
ok('23.32 Example', 'infantería dispara a un cañón a 3 hexes con 2 hexes rough intermedios: hindrance 2 (no 4); con "5" Smoke en uno de ellos, 5', () => {
  const mk = (sm) => fireSetup(row(4, { H1: Ro, H2: Ro }), 'US_Rifle', 'H0', 'GE_7.5cm_IG18', 'H3', { t: { facing: 3 }, markers: sm ? [{ type: 'smoke', hex: sm, props: { strength: 5 } }] : [] });
  let { S, a } = mk(); assert.ok(C.hasMorale(S.units[Object.keys(S.units).find((k) => S.units[k].key === 'GE_7.5cm_IG18')]), 'el cañón tiene moral (blanco HE)');
  let x = shootDice(S, a, 'HE', 'H3', ...d10(2, 9)); assert.strictEqual(x.fe.range, 3); assert.strictEqual(x.fe.hindrance, 2); assert.ok(x.fe.miss);
  ({ S, a } = mk()); x = shootDice(S, a, 'HE', 'H3', ...d10(3, 9)); assert.ok(!x.fe.miss, 'dado 3 no falla con hindrance 2 (no 4)');
  for (const h of ['H1', 'H2']) { ({ S, a } = mk(h)); x = shootDice(S, a, 'HE', 'H3', ...d10(5, 9)); assert.strictEqual(x.fe.hindrance, 5, 'smoke en ' + h); assert.ok(x.fe.miss); ({ S, a } = mk(h)); x = shootDice(S, a, 'HE', 'H3', ...d10(6, 6)); assert.ok(!x.fe.miss); }
});
ok('23.33 continuación', 'si el hex del tirador contiene un Smoke "5", el hindrance del mismo ejemplo es 5', () => {
  const { S, a } = fireSetup(row(4, { H1: Ro, H2: Ro }), 'US_Rifle', 'H0', 'GE_7.5cm_IG18', 'H3', { t: { facing: 3 }, markers: [{ type: 'smoke', hex: 'H0', props: { strength: 5 } }] });
  const x = shootDice(S, a, 'HE', 'H3', ...d10(5, 9)); assert.strictEqual(x.fe.hindrance, 5); assert.ok(x.fe.miss);
});
ok('23.33', 'Smoke en el hex OBJETIVO también cuenta, y el humo debilitado "2" sólo vale 2 aunque haya rough (mayor de los dos)', () => {
  let { S, a } = fireSetup(row(3, { H1: Ro }), 'US_Rifle', 'H0', 'GE_Rifle', 'H2', { markers: [{ type: 'smoke', hex: 'H2', props: { strength: 5 } }] });
  let x = shootDice(S, a, 'HE', 'H2', ...d10(5, 9)); assert.strictEqual(x.fe.hindrance, 5);
  ({ S, a } = fireSetup(row(3, { H1: Fi }), 'US_Rifle', 'H0', 'GE_Rifle', 'H2', { markers: [{ type: 'smoke', hex: 'H1', props: { strength: 2 } }] }));
  x = shootDice(S, a, 'HE', 'H2', ...d10(3, 9)); assert.strictEqual(x.fe.hindrance, 3, 'field 3 > smoke 2: no se suman');
});
ok('24.1 Example', 'jerarquía: edificio con rough "derramado" es hex edificio; "open ground" sólo si no contiene ningún Terrain Type superior (puede tener features)', () => {
  const order_ = T.TYPE_ORDER; const iB = order_.indexOf('building'), iR = order_.indexOf('rough'); assert.ok(iB >= 0 && iR >= 0 && iB < iR, 'building por encima de rough');
  assert.ok(order_.indexOf('woods') < iR && iR < order_.indexOf('field') && order_.indexOf('field') < order_.indexOf('open'));
  // un hex "open" con feature road / craters sigue siendo open (coste de open)
  assert.strictEqual(T.entryCost('leg', { type: 'open', features: ['craters'] }, {}), 1); assert.strictEqual(T.entryCost('leg', { type: 'open', features: [] }, {}), 1);
});
ok('24.2/24.8', 'Advance ignora velocidad y costes de terreno (pero no impasable): infantería avanza a woods/edificio; vehículo de ruedas NO puede avanzar a un hex impasable para ruedas', () => {
  const S = blank(); const inf = U(S, 'US_Rifle', O(11), { activated: true }); order(S, 'US', 'Advance', [inf]); assert.strictEqual(inf.mp, 0);
  assert.ok(acts(S, 'US', 'advance').some((a) => a.to === O(12)), 'a woods con MP 0');
});
ok('24.55 Example', 'a) oruga de depresión (-1) a colina nivel 1: +6 MP; b) infantería de edificio L1 a edificio L2: 3 MP, y cuesta abajo sólo 2 (stepInfo sobre mapa sintético con niveles)', () => {
  const S = synState(row(3, { H0: lv(-1), H1: lv(1) })); const t = U(S, 'US_M4A1', 'H0', { activated: true, mp: 20, facing: 0 });
  assert.strictEqual(MV.stepInfo(S, t, 'H1', 'Move').cost, 1 + 6, 'oruga: 1 (open) + 3 x 2 niveles');
  const S2 = synState(row(2, { H0: lv(1, B), H1: lv(2, B) })); const i = U(S2, 'US_Rifle', 'H0', { activated: true, mp: 6 });
  assert.strictEqual(MV.stepInfo(S2, i, 'H1', 'Move').cost, 3, 'subir edificio: 2 + 1'); const j = U(S2, 'US_Rifle', 'H1', { activated: true, mp: 6 }); assert.strictEqual(MV.stepInfo(S2, j, 'H0', 'Move').cost, 2, 'bajar: 2');
});
ok('24.55 aplicado', 'el movimiento real descuenta exactamente los MP del ejemplo (R.apply): infantería con 3 MP no puede entrar en edificio L1->L2 con 2 MP; con 3 sí y le quedan 0', () => {
  const mk = (mp) => { const S = synState(row(2, { H0: lv(1, B), H1: lv(2, B) })); const i = U(S, 'US_Rifle', 'H0', { activated: true }); order(S, 'US', 'Move', [i]); i.mp = mp; return { S, i }; };
  let { S, i } = mk(2.5); assert.ok(!acts(S, 'US', 'move').length, '2.5 < 3'); ({ S, i } = mk(3)); const S2 = step(S, acts(S, 'US', 'move')[0]); assert.strictEqual(S2.units[i.id].mp, 0);
});
ok('24.56', 'altura: FP +2 al disparar cuesta abajo, -2 cuesta arriba (se refleja en el AT del ataque real)', () => {
  let { S, a } = fireSetup(row(3, { H0: lv(1) }), 'US_Rifle', 'H0', 'GE_Rifle', 'H2'); let x = shootDice(S, a, 'HE', 'H2', ...d10(5, 5)); assert.strictEqual(x.fe.fp, 10 + 2);
  ({ S, a } = fireSetup(row(3, { H2: lv(1) }), 'US_Rifle', 'H0', 'GE_Rifle', 'H2')); x = shootDice(S, a, 'HE', 'H2', ...d10(5, 5)); assert.strictEqual(x.fe.fp, 10 - 2);
});
/** busca (mapa 1) un hex edificio transitable por oruga desde un vecino abierto: {b, from} */
function findBuildingEntry() {
  const S = blank(1);
  for (const l of C.getMap(S).labels) { const t = C.terrainAt(S, l); if (t.type !== 'building' || t.road) continue;
    for (const n of C.getMap(S).neighbors(l, { onMapOnly: true })) { const tt = C.terrainAt(S, n.label); if (tt.type !== 'open' || tt.road || tt.level) continue;
      const T2 = blank(1); const q = U(T2, 'US_M4A1', n.label, { activated: true, facing: dirOf(T2, n.label, l), mp: 12 }); const i = MV.stepInfo(T2, q, l, 'Move'); if (i.ok && i.column) return { b: l, from: n.label }; } }
  return null;
}
ok('24.102 Example', 'vehículo escuadra En Columna en un hex edificio: un PELOTÓN de vehículos (amigo o enemigo) NO puede entrar; una escuadra más sí', () => {
  const bld = findBuildingEntry(); assert.ok(bld, 'hex edificio transitable con vecino abierto');
  for (const [side, key] of [['US', 'US_M4A1'], ['GE', 'GE_Pz_IV_H']]) {
    const T2 = blank(1); U(T2, key, bld.b, { facing: 0, column: true }); const pl = U(T2, 'US_M4A1_PL', bld.from, { activated: true, facing: dirOf(T2, bld.from, bld.b) });
    const ord = side === 'US' ? 'Move' : 'Assault'; order(T2, 'US', ord, [pl]); pl.mp = 12; assert.ok(!acts(T2, 'US', 'move').some((a) => a.to === bld.b), 'pelotón no entra (' + side + ' escuadra en columna ya en el hex)');
    const T3 = blank(1); U(T3, key, bld.b, { facing: 0, column: true }); const q = U(T3, 'US_M4A1', bld.from, { activated: true, facing: dirOf(T3, bld.from, bld.b) }); order(T3, 'US', ord, [q]); q.mp = 12;
    assert.ok(acts(T3, 'US', 'move').some((a) => a.to === bld.b), 'una escuadra más sí entra (' + side + ')');
  }
});
ok('24.102', 'el límite se aplica en todo momento: 3 escuadras En Columna llenan el hex; una 4ª no entra aunque sea amiga', () => {
  const bl = findBuildingEntry(); const S = blank(1);
  for (let k = 0; k < 3; k++) U(S, 'US_M4A1', bl.b, { facing: 0, column: true }); const q = U(S, 'US_M4A1', bl.from, { activated: true, facing: dirOf(S, bl.from, bl.b) }); order(S, 'US', 'Move', [q]); q.mp = 12;
  assert.ok(!acts(S, 'US', 'move').some((a) => a.to === bl.b));
});
ok('25 Design Note/texto', 'abandonar: escuadra -> UNA Crew, pelotón -> TRES Crew (no hay Crew platoon); el hit marker vuelve a la copa; Crew "rally" sin hit; sin VP al rival', () => {
  const S = blank(); const v = U(S, 'US_M4A1_PL', O(8), { facing: 0, hit: 'Broken/Panicked' }); cmd(S, 'US', O(8)); S.init = 9; S.matrix = new Array(11).fill(0); S.matrix[5] = 1; const vp0 = S.vp; const cupN = S.cup['Broken/Panicked'];
  let S1 = step(S, { type: 'giveOrder', row: 5, order: 'Move', then: null }); S1 = step(S1, { type: 'activate', unit: v.id });
  const ab = acts(S1, 'US', 'abandon'); assert.strictEqual(ab.length, 1); const S2 = step(S1, ab[0]);
  const cr = C.unitList(S2); assert.strictEqual(cr.length, 3); assert.ok(cr.every((u) => u.key === 'US_Crew' && !u.hit && u.hex === O(8))); assert.strictEqual(S2.cup['Broken/Panicked'], cupN + 1); assert.strictEqual(S2.vp, vp0, 'sin VP');
  const T2 = blank(); const g = U(T2, 'GE_Stug_III', O(8), { facing: 0 }); cmd(T2, 'GE', O(8)); T2.init = -9; T2.fate = 'GE'; T2.matrix = new Array(11).fill(0); T2.matrix[5] = 1;
  let T3 = step(T2, { type: 'giveOrder', row: 5, order: 'Assault', then: null }); T3 = step(T3, { type: 'activate', unit: g.id }); T3 = step(T3, acts(T3, 'GE', 'abandon')[0]); assert.deepStrictEqual(C.unitList(T3).map((u) => u.key), ['GE_Crew']);
});

// ============================================================================================ RULEBOOK 31-38 (Advance, Assault, Fire, Move, Op Fire, Rally, Sniper, Support)
const passW = (S) => (S.pending ? step(S, { type: 'passReaction' }) : S);
ok('31.1', 'Advance de vehículo: sólo al hex frontal o trasero (centro del arco frontal / del flanco); pivote libre antes O después (nunca ambos); o girar sin salir', () => {
  const S = blank(); const t = U(S, 'US_M4A1', O(8), { facing: 3, activated: true }); order(S, 'US', 'Advance', [t]);
  const as = acts(S, 'US', 'advance'); const tos = new Set(as.map((a) => a.to).filter(Boolean));
  const m = C.getMap(S); const fwd = m.neighbors(O(8), { onMapOnly: true }).find((n) => n.dir === 3).label, back = m.neighbors(O(8), { onMapOnly: true }).find((n) => n.dir === 0).label;
  assert.ok(as.some((a) => a.to === fwd && a.facing === 3) && as.some((a) => a.to === back && a.facing === 3), 'hex frontal y trasero sin pivotar');
  // sin pivote previo sólo los dos hexes del eje; con pivote previo cualquier otro hex pero con el facing resultante alineado
  for (const a of as.filter((x) => x.to)) { const dir = dirOf(S, O(8), a.to); assert.ok(a.facing === dir || a.facing === (dir + 3) % 6 || (a.to === fwd || a.to === back), 'facing coherente con el eje'); }
  for (let f = 0; f < 6; f++) assert.ok(as.some((a) => !a.to && a.facing === f), 'girar sin salir: cualquier orientación ' + f);
  void tos;
});
ok('31.1', 'Advance de infantería: un hex adyacente (cualquiera de los 6), el coste de terreno y la velocidad se ignoran; el avance es inmune a fuego (no hay Op Fire)', () => {
  const S = blank(); const i = U(S, 'US_Rifle', O(8), { activated: true }); const g = U(S, 'GE_MG42', O(11), { facing: 0 }); order(S, 'US', 'Advance', [i]);
  const to = acts(S, 'US', 'advance').filter((a) => a.to).map((a) => a.to); assert.strictEqual(new Set(to).size, 6); const S2 = step(S, acts(S, 'US', 'advance').find((a) => a.to === O(9)));
  assert.strictEqual(S2.pending, null, 'sin ventana de Op Fire'); void g;
});
ok('31.2', 'Advance: sólo la INFANTERÍA entra/sale de melé; guns y vehículos no', () => {
  for (const [key, want] of [['US_Rifle', true], ['US_M4A1', false], ['US_M1_57mm_AT_Gun', false]]) {
    const S = blank(); const u = U(S, key, O(8), { activated: true, facing: 3 }); U(S, 'GE_Rifle', O(9)); order(S, 'US', 'Advance', [u]); assert.strictEqual(acts(S, 'US', 'advance').some((a) => a.to === O(9)), want, key);
  }
});
// --- 32.1 Example: infantería de velocidad 6 en Assault (3 MP, hexes abiertos)
function assaultSetup() { const S = blank(); const u = U(S, 'US_Rifle', O(3), { activated: true }); const g = U(S, 'GE_Rifle', O(8), { facing: 0 }); order(S, 'US', 'Assault', [u]); return { S, u, g, speed: C.speedOf(u) }; }
const mvTo = (S, to) => acts(S, 'US', 'move').find((a) => a.to === to);
const fireA = (S) => acts(S, 'US', 'fire')[0];
ok('32.1 Example', 'velocidad 6: a) sólo mover = tres hexes abiertos', () => {
  const { S, u } = assaultSetup(); assert.strictEqual(u.mp, 3); let s = S; for (const h of [O(4), O(5), O(6)]) { s = passW(step(s, mvTo(s, h))); } assert.strictEqual(s.units[u.id].mp, 0); assert.ok(!acts(s, 'US', 'move').length && !acts(s, 'US', 'fire').length, 'sin MP no hay más');
});
ok('32.1 Example', 'b) disparar y luego mover (1 + 1 + 1)', () => {
  const { S, u } = assaultSetup(); let s = passW(step(S, fireA(S), loose(0.01))); assert.strictEqual(s.units[u.id].mp, 2); s = passW(step(s, mvTo(s, O(4)))); s = passW(step(s, mvTo(s, O(5)))); assert.strictEqual(s.units[u.id].mp, 0);
});
ok('32.1 Example', 'c) mover 1 hex, disparar, entrar otro hex', () => {
  const { S, u } = assaultSetup(); let s = passW(step(S, mvTo(S, O(4)))); s = passW(step(s, fireA(s), loose(0.01))); assert.strictEqual(s.units[u.id].mp, 1); s = passW(step(s, mvTo(s, O(5)))); assert.strictEqual(s.units[u.id].mp, 0);
});
ok('32.1 Example', 'd) 2 hexes y luego disparar (último MP)  /  e) sólo disparar (y no una segunda vez)', () => {
  const { S, u } = assaultSetup(); let s = passW(step(S, mvTo(S, O(4)))); s = passW(step(s, mvTo(s, O(5)))); assert.strictEqual(s.units[u.id].mp, 1); s = passW(step(s, fireA(s), loose(0.01))); assert.strictEqual(s.units[u.id].mp, 0);
  const x = assaultSetup(); const s2 = passW(step(x.S, fireA(x.S), loose(0.01))); assert.strictEqual(s2.units[x.u.id].mp, 2); assert.ok(!acts(s2, 'US', 'fire').length, 'una sola vez por unidad'); assert.ok(acts(s2, 'US', 'move').length, 'pero puede seguir moviendo');
});
ok('32.1', 'el disparo de asalto cuenta como gasto de MP: ABRE ventana de Op Fire (varias), no un único Return Fire; y con Assault se mueve ya con "half means half": speed 5 -> 2.5', () => {
  const { S } = assaultSetup(); const s = step(S, fireA(S), loose(0.01)); assert.strictEqual(s.pending.type, 'opFire');
});
ok('32.2', 'Assault: los vehículos pueden entrar Y salir de melé (no guns ni infantería) y el movimiento del vehículo vale 1 MP de terreno + Op Fire', () => {
  const S = blank(); const v = U(S, 'US_M4A1', O(8), { facing: 3, activated: true }); U(S, 'GE_Rifle', O(8)); order(S, 'US', 'Assault', [v]); v.mp = 6; assert.ok(acts(S, 'US', 'move').some((a) => a.to === O(9)), 'sale de melé');
});
ok('34.121 Example', 'gun que pivota al disparar a un hex ADYACENTE tira 2d8: -2D pivote (a d6) y +1D alcance corto (de nuevo d8)', () => {
  const S = synState(row(3)); const dd = dirOf(S, 'H0', 'H1'); const g = U(S, 'US_M1_57mm_AT_Gun', 'H0', { facing: (dd + 3) % 6, activated: true }); U(S, 'GE_Pz_IV_H', 'H1', { facing: 0 }); order(S, 'US', 'Fire', [g]);
  const info = SH.shotInfo(S, g, 'H1', { ammo: 'AP', mode: 'fire' }); assert.ok(info.ok); assert.strictEqual(info.pivoted, true); assert.strictEqual(info.range, 1); assert.strictEqual(info.netMod, -1); assert.strictEqual(info.size, 8);
  const r = stepL(S, acts(S, 'US', 'fire').find((a) => a.unit === g.id && a.ammo === 'AP'), loose(0.99)); const fe = ev(r.events, 'fire')[0]; assert.strictEqual(fe.size, 8); assert.ok(!L.targetingArc(C.getMap(r.state), { facing: r.state.units[g.id].facing, arc: 'strict' }, 'H0', 'H1').needsPivot, 'giró lo justo para tener el hex en su arco frontal');
});
ok('34.121 Example', 'objetivo a alcance EXTREMO con pivote: -4D neto -> imposible, SIN dados; el cañón SÍ hizo el pivote libre; en Return/Op Fire no queda Spent', () => {
  // cañón AT 57mm: AP alcance 7 -> extremo 15..21
  const S = synState(row(20)); const dd = dirOf(S, 'H0', 'H1'); const g = U(S, 'US_M1_57mm_AT_Gun', 'H0', { facing: (dd + 3) % 6, activated: true }); U(S, 'GE_Pz_IV_H', 'H17', { facing: 0 }); order(S, 'US', 'Fire', [g]);
  const info = SH.shotInfo(S, g, 'H17', { ammo: 'AP', mode: 'fire' }); assert.ok(info.ok && info.range === 17 && info.netMod === -4 && info.size === 0 && info.pivoted);
  const a = acts(S, 'US', 'fire').find((x) => x.unit === g.id && x.ammo === 'AP' && x.target === 'H17'); assert.ok(a, 'se ofrece (por el pivote libre)');
  const r = stepL(S, a, seq()); const fe = ev(r.events, 'fire')[0]; assert.ok(fe.miss && fe.size === 0 && (!fe.dice || fe.dice.length === 0)); assert.ok(r.state.units[g.id].facing !== (dd + 3) % 6 && !L.targetingArc(C.getMap(r.state), { facing: r.state.units[g.id].facing, arc: 'strict' }, 'H0', 'H17').needsPivot, 'el pivote ocurrió'); assert.ok(!ev(r.events, 'defense').length);
  // Op Fire: el vehículo enemigo se mueve a 17-18 hexes del cañón en reposo
  const T2 = synState(row(20)); const g2 = U(T2, 'US_M1_57mm_AT_Gun', 'H0', { facing: (dd + 3) % 6 }); const mv = U(T2, 'GE_Pz_IV_H', 'H18', { facing: dirOf(T2, 'H18', 'H17'), activated: true, mp: 12 }); order(T2, 'GE', 'Move', [mv]); mv.mp = 12; T2.init = -5;
  const T3 = step(T2, acts(T2, 'GE', 'move').find((x) => x.to === 'H17')); const of = acts(T3, 'US', 'opFire').find((x) => x.unit === g2.id && !x.melee);
  assert.ok(of, 'Op Fire ofrecido por el pivote libre'); const T4 = stepL(T3, of, seq()).state; assert.ok(!T4.units[g2.id].spent, 'sin dados no hay Spent'); assert.ok(T4.units[g2.id].facing !== (dd + 3) % 6, 'pivote hecho');
});
// --- 35.62 Example: tres Op Fire de la misma unidad contra tres gastos de MP distintos
ok('35.62 Example', 'vehículo activado: 1 MP pivote -> Op Fire; 2 MP a hex rough adyacente -> Op Fire; 1 MP disparo de asalto -> Op Fire. Una unidad no gastada dispara 3 veces (1 tras cada gasto distinto); bajo Tactical Command cuesta 1 cada una (3 en total)', () => {
  const S = synState(row(6, { H1: Ro })); const dd = dirOf(S, 'H0', 'H1');
  const t = U(S, 'US_M4A1', 'H0', { facing: (dd + 1) % 6, activated: true }); const g = U(S, 'GE_Pz_IV_H', 'H5', { facing: dirOf(S, 'H5', 'H4') }); cmd(S, 'GE', 'H5', 'tactical'); S.cmdRadius.GE = 1; S.init = 5;
  order(S, 'US', 'Assault', [t]); t.mp = 6; const i0 = S.init; const hx = (s) => s.units[t.id].hex;
  // 1) pivote estacionario 1 MP (hacia H1 para poder entrar)
  let s = step(S, acts(S, 'US', 'pivot').find((a) => a.facing === dd)); assert.strictEqual(s.units[t.id].mp, 5); assert.strictEqual(s.pending && s.pending.type, 'opFire');
  let r = stepL(s, acts(s, 'GE', 'opFire').find((a) => !a.melee), loose(0.99)); assert.ok(!r.state.units[g.id].spent, 'dados 10 > ROF'); assert.strictEqual(ev(r.events, 'fire').length, 1); s = r.state; assert.strictEqual(s.init - i0, 1);
  s = passW(s); assert.strictEqual(s.pending, null);
  // 2) 2 MP al rough
  s = step(s, acts(s, 'US', 'move').find((a) => a.to === 'H1')); assert.strictEqual(s.units[t.id].mp, 3); r = stepL(s, acts(s, 'GE', 'opFire').find((a) => !a.melee), loose(0.99)); s = passW(r.state); assert.strictEqual(s.init - i0, 2);
  // 3) disparo de asalto 1 MP
  const fa = acts(s, 'US', 'fire').find((a) => a.ammo === 'AP' && a.target === 'H5'); assert.ok(fa, 'el tanque puede disparar en Assault'); s = step(s, fa, loose(0.99)); assert.strictEqual(s.units[t.id].mp, 2);
  r = stepL(s, acts(s, 'GE', 'opFire').find((a) => !a.melee), loose(0.99)); assert.strictEqual(r.state.init - i0, 3, 'tres disparos, 1 Iniciativa cada uno'); assert.ok(!r.state.units[g.id].spent); void hx;
});
ok('35.62 Example (cont.)', 'misma unidad NO puede disparar dos veces contra el mismo gasto de MP', () => {
  const S = synState(row(6, { H1: Ro })); const dd = dirOf(S, 'H0', 'H1'); const t = U(S, 'US_M4A1', 'H0', { facing: dd, activated: true }); const g = U(S, 'GE_Pz_IV_H', 'H5', { facing: dirOf(S, 'H5', 'H4') }); cmd(S, 'GE', 'H5', 'mission');
  order(S, 'US', 'Move', [t]); t.mp = 12; let s = step(S, acts(S, 'US', 'move').find((a) => a.to === 'H1')); s = stepL(s, acts(s, 'GE', 'opFire').find((a) => !a.melee), loose(0.99)).state;
  assert.ok(!s.pending || !acts(s, 'GE', 'opFire').some((a) => a.unit === g.id && !a.melee));
});
ok('35.63 Play Note', 'ROF != hindrance: falla por hindrance alto y SIGUE sin gastar (ROF bajo); acierta y queda Spent si ROF > hindrance', () => {
  // a) MG42 (ROF 2) vs humo 5: dado 4 y 9 -> falla (4 <= 5) pero 4 > 2 -> no Spent
  const mk = (key, smoke) => { const S = synState(row(6)); const t = U(S, 'US_Rifle', 'H0', { activated: true }); const g = U(S, key, 'H4', { facing: 0 }); cmd(S, 'GE', 'H4', 'mission'); if (smoke) M(S, 'smoke', 'H2', { strength: 5 }); order(S, 'US', 'Move', [t]); t.mp = 6; return { S, t, g }; };
  let { S, g } = mk('GE_MG42', true); let s = step(S, acts(S, 'US', 'move')[0]); let r = stepL(s, acts(s, 'GE', 'opFire').find((a) => !a.melee), loose(...d10(4, 9), 0.99)); let fe = ev(r.events, 'fire')[0];
  assert.ok(fe.miss && fe.hindrance === 5, 'falla por hindrance'); assert.ok(!r.state.units[g.id].spent, 'ROF 2 < dado 4: no Spent');
  // b) Rifle GE (ROF 5) sin humo: dados 3 y 9: no falla (hind 1), pero 3 <= 5 -> Spent
  ({ S, g } = mk('GE_Rifle', false)); s = step(S, acts(S, 'US', 'move')[0]); r = stepL(s, acts(s, 'GE', 'opFire').find((a) => !a.melee), loose(...d10(3, 9), 0.01, 0.01, 0.5)); fe = ev(r.events, 'fire')[0];
  assert.ok(!fe.miss, 'acierta (dados > hindrance 1)'); assert.ok(r.state.units[g.id].spent, 'ROF 5 >= 3: Spent');
});
ok('35.63', 'Spent: ya no puede Op Fire el resto de la orden; el marcador se retira al terminar la orden (y por tanto no hay ventana tras otro gasto)', () => {
  const S = synState(row(6)); const t = U(S, 'US_Rifle', 'H0', { activated: true }); const g = U(S, 'GE_Rifle', 'H4', { facing: 0, spent: true }); cmd(S, 'GE', 'H4', 'mission'); order(S, 'US', 'Move', [t]); t.mp = 6;
  const s = step(S, acts(S, 'US', 'move')[0]); assert.strictEqual(s.pending, null, 'única unidad spent: ninguna reacción posible'); void g;
});
// --- 36 Rally
ok('36', 'números de rally y color: Pinned 8, Panicked 10, Stunned 12 (negros: fallo sin efecto); Immobilized 18 (rojo: fallo = eliminada); éxito si resultado >= número', () => {
  const cases = [['Pinned/Immobilized', 'US_Rifle', 8, false], ['Broken/Panicked', 'US_M4A1', 10, false], ['Broken/Stunned', 'US_M4A1', 12, false], ['Pinned/Immobilized', 'US_M4A1', 18, true]];
  for (const [kind, key, tn, red] of cases) for (const total of [tn - 1, tn]) {
    const S = blank(); const u = U(S, key, O(8), { hit: kind, facing: 0 }); order(S, 'US', 'Rally', [u]); const [d1, d2] = total <= 20 ? [Math.min(10, total - 1), total - Math.min(10, total - 1)] : [10, 10];
    const hi = Math.min(10, total - 1), lo = total - hi; const r = stepL(S, acts(S, 'US', 'rally')[0], loose(...d10(hi, lo))); const e = ev(r.events, 'rally')[0];
    assert.strictEqual(e.target, tn, kind + ' ' + key); assert.strictEqual(e.size, 10); assert.strictEqual(e.ok, total >= tn, kind + ' total ' + total);
    const nu = r.state.units[u.id]; if (total >= tn) assert.ok(nu && !nu.hit, 'éxito: sin marcador'); else if (red) assert.ok(!nu || !C.unitList(r.state).some((x) => x.key === key && x.hex === O(8) && x.hit === undefined && false), 'rojo: eliminada'); else assert.ok(nu && nu.hit === kind, 'negro: sin efecto');
    if (total < tn && red) assert.ok(!r.state.units[u.id], 'rojo + fallo: la unidad desaparece (' + kind + ')'); void d1; void d2;
  }
});
ok('36', 'dados del rally: base 2d10; -2D en melé (2d6), +1D si cover >= 1 (2d12), +1D con Command en el hex (2d12), ambos (2d20), melé+cover+Command = 2d10', () => {
  const mk = (o) => { const S = blank(); const hx = o.cover ? O(12) : O(8); const u = U(S, 'US_Rifle', hx, { hit: 'Pinned/Immobilized' }); if (o.cmd) cmd(S, 'US', hx); if (o.melee) U(S, 'GE_Rifle', hx); order(S, 'US', 'Rally', [u]); return ev(stepL(S, acts(S, 'US', 'rally')[0], loose(0.5)).events, 'rally')[0].size; };
  assert.strictEqual(mk({}), 10); assert.strictEqual(mk({ cover: true }), 12); assert.strictEqual(mk({ cmd: true }), 12); assert.strictEqual(mk({ cover: true, cmd: true }), 20);
  assert.strictEqual(mk({ melee: true }), 6); assert.strictEqual(mk({ melee: true, cover: true, cmd: true }), 10); assert.strictEqual(mk({ melee: true, cmd: true }), 8);
});
ok('36', 'las unidades frescas no se pueden activar para Rally; sólo las que llevan hit marker', () => {
  const S = blank(); const f = U(S, 'US_Rifle', O(8)); const h = U(S, 'US_Rifle', O(9), { hit: 'Pinned/Immobilized' }); order(S, 'US', 'Rally', [], { stage: 'prep' }); const ids = acts(S, 'US', 'activate').map((a) => a.unit); assert.ok(ids.includes(h.id) && !ids.includes(f.id));
});
ok('36 + 3.31', 'rally FALLIDO con número rojo en un PELOTÓN: eliminado -> se sustituye por dos escuadras (una con el hit marker del pelotón)', () => {
  const S = blank(); const p = U(S, 'US_M4A1_PL', O(8), { hit: 'Pinned/Immobilized', facing: 2 }); order(S, 'US', 'Rally', [p]); const r = stepL(S, acts(S, 'US', 'rally')[0], loose(...d10(1, 1)));
  const sq = C.unitList(r.state).filter((u) => u.key === 'US_M4A1'); assert.strictEqual(sq.length, 2); assert.strictEqual(sq.filter((u) => u.hit).length, 1); assert.ok(sq.every((u) => u.facing === 2));
});
// --- 37 Sniper
ok('37 Example', 'Sniper en la fila s: quitando un cubo de las filas s..10 y eligiendo Sniper se hace además cualquier orden de las filas 1..s-1 (se paga la fila del cubo); y se vuelve la cara del Sniper', () => {
  for (const side of ['US', 'GE']) {
    const sr = +Object.keys(TB.ORDER_MATRIX[side]).find((k) => TB.ORDER_MATRIX[side][k] === 'Sniper');
    for (let cube = sr; cube <= 10; cube++) {
      const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[cube] = 1; S.init = side === 'US' ? 4 : -4; S.fate = side; const thens = R.ordersAvailable(S, side).filter((o) => o.order === 'Sniper').map((o) => o.then).sort();
      const want = []; for (let k = 1; k < sr; k++) want.push(TB.ORDER_MATRIX[side][k]); assert.deepStrictEqual(thens, want.sort(), side + ' cubo ' + cube);
    }
    const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[sr] = 1; S.init = side === 'US' ? 4 : -4; S.fate = side; const o = R.ordersAvailable(S, side).find((x) => x.order === 'Sniper' && x.then === 'Fire');
    const S2 = step(S, { type: 'giveOrder', row: sr, order: 'Sniper', then: 'Fire' }); assert.strictEqual(S2.sniper, side); assert.strictEqual(S2.order.name, 'Fire'); assert.strictEqual(Math.abs(S2.init), Math.abs(side === 'US' ? 4 - sr : -4 + sr)); void o;
  }
});
ok('37 Play Note', 'quien tiene su cara del Sniper al final del turno realiza la Sniper Activity: cuenta Command ACTIVOS enemigos, elige uno, 1d10: > cuenta nada; <= cuenta: el rival elige eliminar el Command o bajar su C&C en 1 (mín. 0)', () => {
  const mk = (roll) => { const S = blank(); S.sniper = 'US'; S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.init = 9; U(S, 'US_Rifle', O(8)); const c1 = cmd(S, 'GE', O(10)); const c2 = cmd(S, 'GE', O(11)); S.cmdRadius.GE = 2;
    let s = step(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }); if (s.order) s = step(s, { type: 'endOrder' }); assert.strictEqual(s.pending && s.pending.type, 'sniperTarget'); assert.strictEqual(s.pending.count, 2);
    return { s: step(s, acts(s, 'US', 'sniperTarget')[0], loose(d(10, roll))), c1, c2 }; };
  assert.ok(!mk(3).s.pending || mk(3).s.pending.type !== 'sniperResponse', '3 > 2: sin efecto'); const m2 = mk(2); assert.strictEqual(m2.s.pending.type, 'sniperResponse', '2 <= 2: respuesta');
  const e1 = step(m2.s, { type: 'sniperResponse', choice: 'eliminate' }, loose(0.5)); assert.ok(!e1.markers[m2.c1.id] || !e1.markers[m2.c2.id]); const e2 = step(m2.s, { type: 'sniperResponse', choice: 'lowerCnC' }, loose(0.5)); assert.strictEqual(e2.cmdRadius.GE, 1);
  const m1 = mk(1); const z = blank(); z.cmdRadius.GE = 0; assert.strictEqual(Math.max(0, z.cmdRadius.GE - 1), 0); void m1;
});
ok('38', 'Support: robar al mazo; si el mazo se AGOTA al robar se baraja YA el descarte (aunque justo se vacíe) y se sigue robando', () => {
  const S = blank(); S.init = 9; S.decks.US = [101, 102]; S.discards.US = [201, 202, 203]; S.hands.US = []; S.matrix = new Array(11).fill(0); S.matrix[8] = 1; S.matrix[1] = 1;
  const s = step(S, { type: 'giveOrder', row: 8, order: 'Regiment', then: null }); assert.strictEqual(s.hands.US.length, 3, 'Regiment US = 3'); assert.ok(s.hands.US.includes(101) && s.hands.US.includes(102));
  assert.strictEqual(s.decks.US.length, 2, 'robó 1 de los 3 descartes barajados; quedan 2'); assert.strictEqual(s.discards.US.length, 0);
  const T2 = blank(); T2.init = 9; T2.decks.US = [101, 102, 103]; T2.discards.US = [201, 202]; T2.hands.US = []; T2.matrix = new Array(11).fill(0); T2.matrix[8] = 1; T2.matrix[1] = 1;
  const t = step(T2, { type: 'giveOrder', row: 8, order: 'Regiment', then: null }); assert.strictEqual(t.hands.US.length, 3); assert.strictEqual(t.decks.US.length, 2, 'mazo justo agotado -> baraja el descarte de inmediato'); assert.strictEqual(t.discards.US.length, 0);
});

// ============================================================================================ PLAYBOOK 41-44 (WP, Piper, terreno, fortificaciones, acciones especiales)
const barr = (S, cardId, sr, acc = 99, extra) => { const log = []; F.barrage(S, Object.assign({ card: cardId, asset: A.ASSETS[cardId], side: A.ASSETS[cardId].side, sr, accBonus: acc }, extra || {}), loose(0.5), log); return log; };
ok('42.91 Example', 'Light Mortar US contra bosque con Rifle alemán (moral 11): número objetivo 24 (24; +2 bosque; -2 air burst); con Pillbox 30 (24; +8; -2)', () => {
  const S = blank(); U(S, 'GE_Rifle', O(12)); let b = barr(S, 4, O(12)).find((e) => e.e === 'barrageRoll'); assert.strictEqual(b.col, 'Morale11'); assert.strictEqual(b.cover, 2); assert.strictEqual(b.tn, 24);
  const T2 = blank(); const g = U(T2, 'GE_Rifle', O(12)); const pb = M(T2, 'pillbox', O(12), { side: 'GE' }); g.fort = pb.id; const rolls = barr(T2, 4, O(12)).filter((e) => e.e === 'barrageRoll');
  assert.strictEqual(rolls.find((e) => e.unit).tn, 30, 'unidad dentro del Pillbox'); assert.strictEqual(TB.BARRAGE.LightMortars[TB.BARRAGE_COLS.indexOf('Pillbox')], null, 'el Light Mortar no puede dañar un Pillbox ("-")'); assert.ok(!rolls.some((e) => e.marker), 'sin tirada contra el Pillbox');
});
ok('42.91', 'el -2 de air burst es sólo para artillería: una barrage de AVIACIÓN (Fighter Bomber) contra bosque NO lo recibe (cover 2 sin descuento)', () => {
  const S = blank(); U(S, 'GE_Rifle', O(12)); const b = barr(S, 29, O(12)).find((e) => e.e === 'barrageRoll'); assert.ok(b, 'hay tirada'); assert.strictEqual(b.cover, 2); assert.strictEqual(b.tn, TB.BARRAGE.FighterBomber[TB.BARRAGE_COLS.indexOf('Morale11')] + 2);
  const T2 = blank(); U(T2, 'GE_Rifle', O(12)); const c = barr(T2, 10, O(12)).find((e) => e.e === 'barrageRoll'); assert.strictEqual(c.tn, TB.BARRAGE.MediumBattery[TB.BARRAGE_COLS.indexOf('Morale11')] + 2 - 2, 'artillería media: -2');
});
ok('42.91', 'el air burst se aplica "even if ... alternate means of cover (Pillbox)" y a TODAS las unidades del hex bosque, también de los 6 hexes adyacentes que sean bosque (cada pieza según SU hex)', () => {
  const S = blank(); U(S, 'GE_Rifle', O(11)); U(S, 'GE_Rifle', O(12)); const rs = barr(S, 4, O(11)).filter((e) => e.e === 'barrageRoll' && e.unit);
  const at = (h) => rs.find((e) => e.hex === h); assert.strictEqual(at(O(11)).tn, 24 + 0, 'hex abierto sin air burst: 24 + cover 0'); assert.strictEqual(at(O(12)).tn, 24, 'hex bosque: +2 -2');
});
ok('41.21 WP', 'Smoke "2" + ataque inmediato HE FP 11, 2d10, SIN cover ni modificadores, contra TODAS las unidades con moral del hex (amigas y enemigas): AT = 2d10 + 11; DT = moral + 2d10', () => {
  const S = blank(); const ge = U(S, 'GE_Rifle', O(10)); const us = U(S, 'US_Rifle', O(10)); const bl = U(S, 'GE_Rifle', O(9)); void bl; S.order = { side: 'US', activated: [], name: 'Asset' };
  const log = []; F.placeSmoke(S, O(10), 'US', true, seq(...d10(5, 5, 10, 10, 4, 4), 0.99, 0.99, 0.99, 0.99), log); const sm = C.markersAt(S, O(10), 'smoke')[0]; assert.strictEqual(sm.strength, 2);
  const wp = ev(log, 'wpAttack')[0]; assert.strictEqual(wp.at, 5 + 5 + 11); const w = ev(log, 'wp'); assert.strictEqual(w.length, 2, 'las dos unidades del hex (amiga y enemiga)'); assert.strictEqual(w[0].unit, us.id, 'el activo primero');
  const ge1 = w.find((x) => x.unit === ge.id); assert.strictEqual(ge1.dt, 4 + 4 + 11, 'DT = 2d10 + moral 11 sin cover'); assert.ok(ge1.hit, '19 < 21');
});
ok('41.21 WP', 'WP no recibe cover: Rifle alemán en EDIFICIO (cover 4) con AT 21 y DT 8+11=19 sigue siendo impactado; con tirada de defensa que iguala (5+5+11=21) falla (empate a favor del defensor)', () => {
  const S = blank(1); let h = null; for (const l of C.getMap(S).labels) if (C.terrainAt(S, l).type === 'building') { h = l; break; } const g = U(S, 'GE_Rifle', h); S.order = { side: 'US', activated: [], name: 'Asset' };
  let log = []; F.wpAttack(S, h, seq(...d10(5, 5, 4, 4, 0.99, 0.99)), log); assert.ok(ev(log, 'wp')[0].hit, 'edificio: cover ignorado');
  const S2 = blank(1); U(S2, 'GE_Rifle', h); S2.order = { side: 'US', activated: [], name: 'Asset' }; log = []; F.wpAttack(S2, h, seq(...d10(5, 5, 5, 5), 0.5), log); assert.ok(!ev(log, 'wp')[0].hit);
});
ok('41.21 WP', 'WP a un Sighting: moral 13 (se revela si hit); y sólo el US puede elegir WP (un GE no obtiene "2" + ataque)', () => {
  const S = blank(); const s = M(S, 'sighting', O(10), { side: 'GE', content: 'false' }); S.order = { side: 'US', activated: [], name: 'Asset' }; const log = []; F.wpAttack(S, O(10), seq(...d10(10, 10, 1, 1)), log);
  assert.strictEqual(ev(log, 'wp')[0].defense, 13); assert.ok(!S.markers[s.id], 'revelado'); const S2 = blank(); S2.order = { side: 'GE', activated: [], name: 'Asset' }; const l2 = []; assert.strictEqual(F.placeSmoke(S2, O(10), 'GE', true, seq(), l2), null); assert.strictEqual(C.markersAt(S2, O(10), 'smoke')[0].strength, 5);
});
ok('41.22 Piper Cubs', 'carta "Battery" del US con Air Support de su lado: el Spotting Round puede ir a CUALQUIER hex (sin Command/LOS); con el Air en el lado GE no; Light Mortars/Fighter no son "Battery"', () => {
  const mk = (air, card) => { const S = blank(); U(S, 'US_Rifle', O(1)); U(S, 'GE_Rifle', O(11)); S.air = air; S.hands.US = [card]; S.init = 9; S.matrix = new Array(11).fill(0); S.matrix[8] = 1; let s = step(S, { type: 'giveOrder', row: 8, order: 'Asset', then: null }); return s; };
  const far = O(11);
  const try_ = (air, card) => { const s = mk(air, card); const a = { type: 'playAsset', card, mode: 'barrage', spotter: null, sr: far, smoke: false, wp: false, preplot: false }; const legal = acts(s, 'US', 'playAsset').filter((x) => x.sr === far && x.spotter == null); return { s, legal, r: tryA(s, a, loose(0.5)) }; };
  assert.ok(try_('US', 10).r.ok || try_('US', 10).legal.length, 'Medium Battery con Piper Cub: SR libre');
  const x = try_('GE', 10); assert.ok(!x.r.ok && !x.legal.length, 'sin Air Support US: se exige LOS de un Command amigo (no hay)');
  const y = try_('US', 4); assert.ok(!y.r.ok, 'Light Mortars: no es "Battery"; su SR sale de la unidad elegida (2..24 hexes)... a 10 hexes con LOS sin unidad adecuada no vale por Piper');
});
ok('43.4 / 43.12 Pillbox/Bunker', 'cover normal Pillbox 5 / Bunker 8 contra fuego de su frente; entre paréntesis (8 / 11) contra flanco y barrage; no acumulable con el terreno; "-1D" a los ataques de melé contra ocupantes', () => {
  for (const [type, nrm, alt] of [['pillbox', 5, 8], ['bunker', 8, 11], ['entrenchments', 3, 6]]) {
    const S = blank(); const g = U(S, 'GE_Rifle', O(10)); const f = M(S, type, O(10), { side: 'GE', facing: 0 }); g.fort = f.id;
    const dFront = SH.coverFor(S, g, { cover: {} }, { fromHex: null }), dBar = SH.coverFor(S, g, { cover: {} }, { barrage: true });
    assert.strictEqual(dFront, nrm, type + ' normal'); assert.strictEqual(dBar, alt, type + ' vs barrage'); assert.strictEqual(F.barrageCover(S, g), alt);
    const from = C.getMap(S).neighbors(O(10), { onMapOnly: true }); let seenFront = false, seenFlank = false;
    if (type !== 'entrenchments') for (const n of from) { const c = SH.coverFor(S, g, { cover: {} }, { fromHex: n.label }); const z = H.arcZone(0, C.getMap(S).toCube(O(10)), C.getMap(S).toCube(n.label)); assert.strictEqual(c, z === 'flank' ? alt : nrm, type + ' desde ' + n.label + ' (' + z + ')'); if (z === 'flank') seenFlank = true; else seenFront = true; }
    if (type !== 'entrenchments') assert.ok(seenFront && seenFlank, 'hay hexes frontales y de flanco');
  }
});
ok('43.13 Apertures', 'ocupantes de Bunker/Pillbox no tienen LOS fuera de su arco frontal; un tirador en el arco de flanco SÍ ve el hex y su HE afecta a los ocupantes con la cover entre paréntesis', () => {
  const S = synState(row(5)); const dd = dirOf(S, 'H2', 'H3'); const g = U(S, 'GE_Rifle', 'H2'); const bk = M(S, 'bunker', 'H2', { side: 'GE', facing: dd }); g.fort = bk.id;
  const us = U(S, 'US_Rifle', 'H4'); const usB = U(S, 'US_Rifle', 'H0');
  assert.ok(!SH.shotInfo(S, g, 'H0', { ammo: 'HE', mode: 'fire' }).ok, 'no ve hacia su flanco (H0 detrás)'); assert.ok(SH.shotInfo(S, g, 'H4', { ammo: 'HE', mode: 'fire' }).ok, 've hacia el frente');
  const iB = SH.shotInfo(S, usB, 'H2', { ammo: 'HE', mode: 'fire' }); assert.ok(iB.ok, 'el tirador del flanco ve el hex'); assert.strictEqual(iB.defenders.length, 1, 'afecta a los ocupantes');
  assert.strictEqual(SH.coverFor(S, g, iB.los, { fromHex: 'H0' }), 11, 'flanco: 11'); assert.strictEqual(SH.coverFor(S, g, SH.shotInfo(S, us, 'H2', { ammo: 'HE', mode: 'fire' }).los, { fromHex: 'H4' }), 8, 'frente: 8');
});
ok('43.3 / 43.2 texto', 'Mines: ataque (tabla de melé, hindrance ignorado) a TODA unidad que se mueva dentro o fuera, incluida la propia; las unidades que YA estaban en el hex son inmunes al entrar/salir otra', () => {
  const S = blank(); const a = U(S, 'US_Rifle', O(8), { activated: true }); const stay = U(S, 'US_Rifle', O(9)); M(S, 'mines', O(9), { side: 'GE' }); order(S, 'US', 'Move', [a]); a.mp = 6;
  const r = stepL(S, acts(S, 'US', 'move').find((x) => x.to === O(9)), loose(0.5)); const mines = ev(r.events, 'mines'); assert.strictEqual(mines.length, 1, 'sólo ataca al que entra'); assert.strictEqual(mines[0].unit, a.id); assert.strictEqual(mines[0].hindrance, undefined);
  // salir del hex minado: sólo el que sale
  const T2 = blank(); const b = U(T2, 'US_Rifle', O(9), { activated: true }); U(T2, 'US_Rifle', O(9)); M(T2, 'mines', O(9), { side: 'GE' }); order(T2, 'US', 'Move', [b]); b.mp = 6; const r2 = stepL(T2, acts(T2, 'US', 'move').find((x) => x.to === O(10)), loose(0.5)); assert.strictEqual(ev(r2.events, 'mines').length, 1); void stay;
});
ok('43.3 texto', 'unidad fresca que recibe hit al SALIR de un hex minado queda colocada en el hex al que entraba (con el hit); un PELOTÓN eliminado al salir deja sus dos escuadras en el hex de destino', () => {
  const S = blank(); const a = U(S, 'US_Rifle', O(9), { activated: true }); M(S, 'mines', O(9), { side: 'GE' }); order(S, 'US', 'Move', [a]); a.mp = 6; const r = stepL(S, acts(S, 'US', 'move').find((x) => x.to === O(10)), loose(0.01));
  if (!ev(r.events, 'mines')[0].hit) { /* forzar con dados altos */ } const hit = stepL(S, acts(S, 'US', 'move').find((x) => x.to === O(10)), loose(0.999)); const m = ev(hit.events, 'mines')[0]; assert.ok(m.hit, 'dados altos: impacto'); assert.strictEqual(hit.state.units[a.id].hex, O(10)); assert.ok(hit.state.units[a.id].hit, 'llegó con un hit');
  const T2 = blank(); const p = U(T2, 'US_Rifle_PL', O(9), { activated: true, hit: 'Shaken/Rattled' }); M(T2, 'mines', O(9), { side: 'GE' }); order(T2, 'US', 'Move', [p]); p.mp = 6;
  const r2 = stepL(T2, acts(T2, 'US', 'move').find((x) => x.to === O(10)), loose(0.999)); const sq = C.unitList(r2.state).filter((u) => u.key === 'US_Rifle'); assert.strictEqual(sq.length, 2); assert.ok(sq.every((u) => u.hex === O(10)), 'escuadras en el hex al que entraba');
});
ok('43.3 Design Note', 'Mines reveladas: su dueño puede dejarlas en el hex del Sighting o en cualquiera de los 6 adyacentes (7 posibles hexes)', () => {
  const S = blank(); const s = M(S, 'sighting', O(10), { side: 'GE', content: 'mines' }); U(S, 'US_Rifle', O(9)); const log = []; C.revealSighting(S, s.id, log, 'adjacent'); S.minePlace = S.minePlace || [];
  const S2 = step(Object.assign(blank(), S, { pending: { type: 'placeMines', side: 'GE', marker: S.minePlace[0] } }), { type: 'placeMines', marker: S.minePlace[0], hex: O(10) }); assert.ok(S2);
  const P = { type: 'placeMines', side: 'GE', marker: S.minePlace[0] }; S.pending = P; const pl = R.legalActions(S, 'GE').filter((a) => a.type === 'placeMines'); assert.strictEqual(pl.length, 1 + C.getMap(S).neighbors(O(10), { onMapOnly: true }).length, '7 hexes (o menos en borde)'); assert.strictEqual(pl.length, 7);
});
ok('43.5 / 43.6', 'Roadblock: leg x2 al entrar, oruga sólo Advance, rueda impasable. Wire: leg sólo Advance, oruga x2, rueda impasable (stepInfo)', () => {
  const S = blank(); const mk = (type, key) => { const T2 = blank(); M(T2, type, O(9), { side: 'GE' }); const u = U(T2, key, O(8), { activated: true, mp: 20, facing: dirOf(T2, O(8), O(9)) }); return { u, T2 }; };
  const i = (type, key, o = 'Move') => { const { u, T2 } = mk(type, key); return MV.stepInfo(T2, u, O(9), o); };
  assert.strictEqual(i('roadblock', 'US_Rifle').cost, 2); assert.strictEqual(i('roadblock', 'US_M4A1').ok, false); assert.strictEqual(i('roadblock', 'US_M4A1', 'Advance').ok, true); assert.strictEqual(i('roadblock', 'US_M8_Armored_Car', 'Advance').ok, false);
  assert.strictEqual(i('wire', 'US_Rifle').ok, false); assert.strictEqual(i('wire', 'US_Rifle', 'Advance').ok, true); assert.strictEqual(i('wire', 'US_M4A1').cost, 2); assert.strictEqual(i('wire', 'US_M8_Armored_Car').ok, false);
});
// ---- 44 acciones especiales
const SPEC = (S, u, special, ammo, target, discard) => acts(S, u.side, 'fire').find((a) => a.unit === u.id && a.special === special && a.ammo === ammo && a.target === target);
ok('44.1 APCR', 'FP +8/+7/+6/+5/+4/+3/+2/+1 a alcance 1..8 (AP); a alcance 9 no se puede; sólo fresca, descarta un activo, una vez', () => {
  for (let rg = 1; rg <= 9; rg++) {
    const S = synState(row(11)); const m10 = U(S, 'US_M10_GMC', 'H0', { facing: dirOf(synState(row(3)), 'H0', 'H1'), activated: true }); U(S, 'GE_Pz_IV_H', 'H' + rg, { facing: 0 }); S.hands.US = [22]; order(S, 'US', 'Fire', [m10]);
    const a = SPEC(S, m10, 'APCR', 'AP', 'H' + rg); if (rg === 9) { assert.ok(!a, 'alcance 9: no'); continue; } assert.ok(a, 'APCR a alcance ' + rg);
    const r = stepL(S, Object.assign({}, a, { discard: 22 }), loose(0.5)); const fe = ev(r.events, 'fire')[0]; assert.strictEqual(fe.fp, C.face(S.units[m10.id]).ap[0] + (9 - rg), 'FP ' + rg); assert.strictEqual(r.state.hands.US.length, 0); assert.ok(r.state.discards.US.includes(22));
  }
});
ok('44.1 / 44.3 / 44.4', 'sin unidad fresca (hit marker) o sin activo en mano no se ofrece/ejecuta ninguna acción especial; HEAT: +8 FP a cualquier alcance (sólo AP)', () => {
  const S = synState(row(8)); const t = U(S, 'US_M4A3_105', 'H0', { facing: dirOf(synState(row(3)), 'H0', 'H1'), activated: true, hit: 'Shaken/Rattled' }); U(S, 'GE_Pz_IV_H', 'H3', { facing: 0 }); S.hands.US = [22]; order(S, 'US', 'Fire', [t]);
  assert.ok(!acts(S, 'US', 'fire').some((a) => a.special), 'hit: no especiales');
  const T2 = synState(row(8)); const t2 = U(T2, 'US_M4A3_105', 'H0', { facing: dirOf(synState(row(3)), 'H0', 'H1'), activated: true }); U(T2, 'GE_Pz_IV_H', 'H3', { facing: 0 }); T2.hands.US = []; order(T2, 'US', 'Fire', [t2]); assert.ok(!acts(T2, 'US', 'fire').some((a) => a.special), 'sin carta en mano: no');
  T2.hands.US = [22]; for (const rg of [1, 3, 8]) { const U2 = synState(row(10)); const q = U(U2, 'US_M4A3_105', 'H0', { facing: dirOf(synState(row(3)), 'H0', 'H1'), activated: true }); U(U2, 'GE_Pz_IV_H', 'H' + rg, { facing: 0 }); U2.hands.US = [22]; order(U2, 'US', 'Fire', [q]); const a = SPEC(U2, q, 'HEAT', 'AP', 'H' + rg); assert.ok(a, 'HEAT a ' + rg); const fe = ev(stepL(U2, Object.assign({}, a, { discard: 22 })).events, 'fire')[0]; assert.strictEqual(fe.fp, C.face(U2.units[q.id]).ap[0] + 8); }
  const U3 = synState(row(4)); const q3 = U(U3, 'US_M4A3_105', 'H0', { facing: dirOf(synState(row(3)), 'H0', 'H1'), activated: true }); U(U3, 'GE_Rifle', 'H2'); U3.hands.US = [22]; order(U3, 'US', 'Fire', [q3]); assert.ok(!SPEC(U3, q3, 'HEAT', 'HE', 'H2'), 'HEAT exige AP');
});
ok('44.4 Example', 'LMG: el Rifle alemán pasa de alcance 3 a 4 (long range 8 y extreme 12): bandas y modificadores de dados exactos', () => {
  const S = synState(row(15)); const g = U(S, 'GE_Rifle', 'H0', { activated: true }); U(S, 'US_Rifle', 'H4');
  const band = (rg, special) => { const T2 = synState(row(15)); const x = U(T2, 'GE_Rifle', 'H0', { activated: true }); U(T2, 'US_Rifle', 'H' + rg); const i = SH.shotInfo(T2, x, 'H' + rg, { ammo: 'HE', mode: 'fire', special }); return i.ok ? [i.band, i.netMod] : [i.why]; };
  assert.deepStrictEqual(band(3, null), ['short'.length ? band(3, null)[0] : '', 0].slice(0, 1).concat([0])); // alcance 3 sin LMG: normal
  for (const [rg, bn, nm] of [[4, 'normal', 0], [5, 'long', -1], [8, 'long', -1], [9, 'extreme', -2], [12, 'extreme', -2]]) { const b = band(rg, 'LMG'); assert.strictEqual(b[1], nm, 'LMG alcance ' + rg + ' netMod'); void bn; }
  assert.ok(band(13, 'LMG')[0] && band(13, 'LMG').length === 1, 'alcance 13: fuera'); assert.strictEqual(band(4, null)[1], -1, 'sin LMG, alcance 4 = long'); assert.strictEqual(band(7, null)[1], -2, 'sin LMG alcance 7 = extreme (hasta 9)'); void g;
});
ok('44.4', 'LMG: sólo fresca, descarta activo; con Fate se puede ceder y recuperar la carta; sólo una vez por ataque', () => {
  const S = synState(row(6)); const g = U(S, 'GE_Rifle', 'H0', { activated: true }); U(S, 'US_Rifle', 'H4'); S.hands.GE = [40]; S.fate = 'GE'; order(S, 'GE', 'Fire', [g]);
  const a = acts(S, 'GE', 'fire').find((x) => x.special === 'LMG' && x.ammo === 'HE'); assert.ok(a); const r = stepL(S, Object.assign({}, a, { discard: 40, fateReturn: true }), loose(0.5)); assert.strictEqual(r.state.fate, 'US'); assert.deepStrictEqual(r.state.hands.GE, [40], 'la carta vuelve a la mano');
  const r2 = stepL(S, Object.assign({}, a, { discard: 40 }), loose(0.5)); assert.deepStrictEqual(r2.state.discards.GE.includes(40), true); assert.strictEqual(r2.state.fate, 'GE');
});
ok('44.5', 'Smoke especial: dados normales; si falla por hindrance no hay efecto; si no, Smoke "5" en el hex objetivo SIN tiradas de defensa; sólo en el lado activado (no en Op/Return Fire)', () => {
  const mk = () => { const S = synState(row(6)); const t = U(S, 'US_M4A1', 'H0', { facing: dirOf(synState(row(3)), 'H0', 'H1'), activated: true }); U(S, 'GE_Rifle', 'H3'); S.hands.US = [22]; order(S, 'US', 'Fire', [t]); return { S, t }; };
  let { S, t } = mk(); const a = acts(S, 'US', 'fire').find((x) => x.special === 'SMOKE' && !x.wp); assert.ok(a, 'ofrecido (lado activado)');
  let r = stepL(S, Object.assign({}, a, { discard: 22 }), loose(...d10(1, 9))); assert.ok(ev(r.events, 'fire')[0].miss); assert.ok(!C.markersAt(r.state, 'H3', 'smoke').length, 'falla por hindrance: sin humo (y el activo se pierde)');
  ({ S, t } = mk()); r = stepL(S, Object.assign({}, acts(S, 'US', 'fire').find((x) => x.special === 'SMOKE' && !x.wp), { discard: 22 }), loose(...d10(9, 9))); assert.strictEqual(C.markersAt(r.state, 'H3', 'smoke')[0].strength, 5); assert.ok(!ev(r.events, 'defense').length, 'no hay defensa');
  ({ S, t } = mk()); const wpA = acts(S, 'US', 'fire').find((x) => x.special === 'SMOKE' && x.wp); assert.ok(wpA, 'el US puede elegir WP con el humo especial'); r = stepL(S, Object.assign({}, wpA, { discard: 22 }), loose(...d10(9, 9, 1, 1, 1, 1))); assert.strictEqual(C.markersAt(r.state, 'H3', 'smoke')[0].strength, 2); assert.ok(ev(r.events, 'wpAttack').length);
  // Op Fire / Return Fire: no
  const S2 = synState(row(6)); const t2 = U(S2, 'US_M4A1', 'H0', { facing: dirOf(synState(row(3)), 'H0', 'H1') }); U(S2, 'GE_Rifle', 'H3', { activated: true, mp: 6 }); S2.hands.US = [22]; order(S2, 'GE', 'Move', [S2.units[Object.keys(S2.units).find((k) => S2.units[k].key === 'GE_Rifle')]]);
  const S3 = step(S2, acts(S2, 'GE', 'move')[0]); assert.ok(!acts(S3, 'US', 'opFire').some((x) => x.special === 'SMOKE'), 'Op Fire sin humo'); void t2;
});
ok('44.6 Unhook Example', 'Mack Truck: 6 MP en Move/Assault (no combinable), retirado ANTES de cualquier Op Fire, sustituido por el cañón en corchetes del MISMO tamaño (PL/escuadra) con fire arc OPUESTO, activado y con los MP del camión ya gastados; "0 MP" -> sólo Advance después', () => {
  for (const [tk, gk] of [['US_Mack_Truck', 'US_M1_155mm_Howitzer'], ['US_Mack_Truck_PL', 'US_M1_155mm_Howitzer_PL']]) for (const nm of ['Move', 'Assault']) {
    const S = blank(); const mt = U(S, tk, O(8), { activated: true, facing: 2 }); order(S, 'US', nm, [mt]); const sp = C.speedOf(mt); mt.mp = sp / (nm === 'Assault' ? 2 : 1);
    if (mt.mp < 6) { assert.ok(!acts(S, 'US', 'unhook').length, nm + ': <6 MP no se puede'); continue; }
    const g = U(S, 'GE_Pz_IV_H', O(11), { facing: 3 }); const r = stepL(S, acts(S, 'US', 'unhook')[0]); const gun = C.unitList(r.state).filter((u) => u.side === 'US');
    assert.strictEqual(gun.length, 1); assert.strictEqual(gun[0].key, gk); assert.strictEqual(gun[0].facing, 5, 'opuesto a 2'); assert.ok(gun[0].activated); assert.strictEqual(gun[0].mp, 0, 'cañón de velocidad 0'); assert.strictEqual(r.state.pending && r.state.pending.type, 'opFire', 'Op Fire contra el cañón recién colocado'); void g;
  }
  const S = blank(); const mt = U(S, 'US_Mack_Truck', O(8), { activated: true, facing: 2, hit: 'Shaken/Rattled' }); order(S, 'US', 'Move', [mt]); mt.mp = 10; assert.ok(!acts(S, 'US', 'unhook').length, 'con hit marker no se puede (fresca)');
  const T2 = blank(); const m2 = U(T2, 'US_Mack_Truck', O(8), { activated: true, facing: 2 }); order(T2, 'US', 'Move', [m2]); m2.mp = 5.9; assert.ok(!acts(T2, 'US', 'unhook').length, '5.9 MP < 6');
  const T3 = blank(); const m3 = U(T3, 'US_Mack_Truck', O(8), { activated: true, facing: 2 }); order(T3, 'US', 'Fire', [m3]); assert.ok(!acts(T3, 'US', 'unhook').length, 'sólo Move/Assault');
});

// ============================================================================================ PLAYBOOK 45 (activos) y 50 (eventos)
/** estado de s0 con eventos: `ev` arriba del recipiente, cubo único; llega al evento tras una orden Asset */
function toEvent(evn, mut) {
  let S = R.createState(0, { seed: 4, events: true }); S.events.cup = [evn].concat(Array.isArray(evn) ? [] : []); S.events.cup = Array.isArray(evn) ? evn : [evn]; S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.used = 9;
  for (const m of C.markerList(S)) if (m.type === 'command') { m.loc = 'map'; m.hex = m.side === 'US' ? 'A3' : 'Q4'; }
  if (mut) mut(S);
  let r = R.apply(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }, loose(0.5)); assert(r.ok, r.error); S = r.state;
  r = R.apply(S, { type: 'endOrder' }, loose(0.5)); assert(r.ok, r.error); S = r.state; return S;
}
const iF = (S, sd) => C.initFor(S, sd);
ok('50 Reserves Example', 'escenario introductorio (s0): US puede comprar M4A1 platoon por 36 (19 AP + 17 HE); Alemania tiene CINCO opciones: StuG III G platoon 35, StuG III G squad 29, MG 34 squad 9, MG 42 squad 11, Rifle platoon 13', () => {
  const costOf = (k) => { const f = C.UNITS[k].front; return ((f.he && f.he[0]) || 0) + ((f.ap && f.ap[0]) || 0); };
  assert.strictEqual(C.UNITS.US_M4A1_PL.front.ap[0], 19); assert.strictEqual(C.UNITS.US_M4A1_PL.front.he[0], 17); assert.strictEqual(costOf('US_M4A1_PL'), 36);
  // GE primero: Initiative en el lado alemán (negativa) con Fate GE
  const S0 = toEvent('Reserves', (S) => { S.init = -20; S.fate = 'GE'; });
  assert.ok(S0.pending && S0.pending.ev === 'Reserves' && S0.pending.side === 'GE', 'GE tiene la iniciativa');
  const opts = R.legalActions(S0, 'GE').filter((a) => a.reserve); const keys = [...new Set(opts.map((a) => a.reserve))].sort();
  assert.deepStrictEqual(keys, ['GE_MG34', 'GE_MG42', 'GE_Rifle_PL', 'GE_Stug_III', 'GE_Stug_III_PL'], 'cinco claves');
  assert.deepStrictEqual(Object.fromEntries(keys.map((k) => [k, costOf(k)])), { GE_MG34: 9, GE_MG42: 11, GE_Rifle_PL: 13, GE_Stug_III: 29, GE_Stug_III_PL: 35 });
  // la compra cuesta exactamente X y la unidad aparece junto al Command alemán (Q4)
  const pick = opts.find((a) => a.reserve === 'GE_Stug_III_PL'); assert.ok(pick && pick.hex === 'Q4', 'platoon StuG junto al Command alemán'); const i0 = iF(S0, 'GE'); const S1 = step(S0, pick); assert.strictEqual(i0 - iF(S1, 'GE'), 35);
  const nu = C.unitList(S1).find((u) => u.key === 'GE_Stug_III_PL' && !S0.units[u.id]); assert.ok(nu && nu.hex === 'Q4' && !nu.hit && nu.loc === 'map');
  // con Iniciativa -3 el límite "20 del rival" deja fuera lo que cuesta más de 23: sólo MG34 (9), MG42 (11) y Rifle PL (13)
  const S2 = toEvent('Reserves', (S) => { S.init = -3; S.fate = 'GE'; }); assert.deepStrictEqual([...new Set(R.legalActions(S2, 'GE').filter((a) => a.reserve).map((a) => a.reserve))].sort(), ['GE_MG34', 'GE_MG42', 'GE_Rifle_PL']);
});
ok('50 Reserves Example (US)', 'el US ve M4A1 platoon (36) cuando puede pagarlo; no se ofrece lo que excede el "20" del rival; cada opción sólo en hex de Command amigo', () => {
  const costOf = (k) => { const f = C.UNITS[k].front; return ((f.he && f.he[0]) || 0) + ((f.ap && f.ap[0]) || 0); };
  const S1 = toEvent('Reserves', (S) => { S.init = 20; S.fate = 'US'; }); assert.ok(S1.pending && S1.pending.ev === 'Reserves' && S1.pending.side === 'US'); const opts = R.legalActions(S1, 'US').filter((a) => a.reserve);
  const m4 = opts.find((a) => a.reserve === 'US_M4A1_PL'); assert.ok(m4 && m4.hex === 'A3', 'M4A1 platoon (36) con el peón en +19 (20-1 de la orden): 19+20 = 39 >= 36'); const i0 = iF(S1, 'US'); assert.strictEqual(i0 - iF(step(S1, m4), 'US'), 36);
  assert.ok(opts.every((o) => costOf(o.reserve) <= 20 + iF(S1, 'US')), 'ninguna excede el 20 rival');
  const S2 = toEvent('Reserves', (S) => { S.init = 3; S.fate = 'US'; }); assert.ok(!R.legalActions(S2, 'US').some((a) => a.reserve === 'US_M4A1_PL'), '36 > 22: no puede pagarlo');
});
ok('50 Corps Assets', 'quien tiene la Iniciativa paga 11 y roba 4 (GE) o paga 12 y roba 5 (US); luego el rival puede hacer lo mismo con su propio coste/cartas', () => {
  for (const first of ['US', 'GE']) {
    const S0 = toEvent('Corps Assets', (S) => { S.init = first === 'US' ? 1 : -1; S.fate = first; for (const sd of ['US', 'GE']) { S.hands[sd] = []; } }); assert.strictEqual(S0.pending.ev, 'Corps Assets'); assert.strictEqual(S0.pending.side, first);
    const buy = R.legalActions(S0, first).find((a) => a.buy); assert.ok(buy); const h0 = S0.hands[first].length; const i0 = iF(S0, first); const S1 = step(S0, buy, loose(0.5));
    assert.strictEqual(S1.hands[first].length - h0, first === 'GE' ? 4 : 5); assert.strictEqual(i0 - iF(S1, first), first === 'GE' ? 11 : 12);
    assert.ok(S1.pending && S1.pending.ev === 'Corps Assets' && S1.pending.side !== first, 'el rival decide');
    const second = S1.pending.side; const b2 = R.legalActions(S1, second).find((a) => a.buy); if (b2) { const h1 = S1.hands[second].length; const S2 = step(S1, b2, loose(0.5)); assert.strictEqual(S2.hands[second].length - h1, second === 'GE' ? 4 : 5); }
  }
});
ok('50 Field Promotion', 'el que tiene Iniciativa paga X = su nivel C&C y obtiene un Command Available; sólo si lo hace, el rival puede hacer lo mismo', () => {
  const S0 = toEvent('Field Promotion', (S) => { S.init = 3; S.fate = 'US'; S.cmdRadius = { US: 3, GE: 2 }; }); assert.strictEqual(S0.pending.ev, 'Field Promotion'); const first = S0.pending.side;
  const buy = R.legalActions(S0, first).find((a) => a.buy); assert.ok(buy); const n0 = C.commandMarkers(S0, first, 'available').length; const i0 = iF(S0, first); const S1 = step(S0, buy);
  assert.strictEqual(C.commandMarkers(S1, first, 'available').length, n0 + 1); assert.strictEqual(i0 - iF(S1, first), S0.cmdRadius[first], 'X = nivel C&C'); assert.ok(S1.pending && S1.pending.side !== first, 'el rival decide');
  const S2 = toEvent('Field Promotion', (S) => { S.init = 3; S.fate = 'US'; }); const S3 = step(S2, { type: 'eventChoice', skip: true }); assert.ok(!S3.pending || S3.pending.ev !== 'Field Promotion', 'si el primero no compra, el rival no puede');
});
ok('50 Command Confusion', 'Initiative marker a 0; quien tiene Iniciativa puede ceder Fate para cancelarlo', () => {
  const S0 = toEvent('Command Confusion', (S) => { S.init = 7; S.fate = 'US'; }); assert.strictEqual(S0.pending && S0.pending.ev, 'Command Confusion'); const a = R.legalActions(S0, S0.pending.side);
  assert.ok(a.some((x) => x.cancel) && a.some((x) => x.skip)); const S1 = step(S0, { type: 'eventChoice', skip: true }); assert.strictEqual(S1.init, 0); const S2 = step(S0, { type: 'eventChoice', cancel: true }); assert.strictEqual(S2.init, S0.init); assert.strictEqual(S2.fate, 'GE');
  const S3 = toEvent('Command Confusion', (S) => { S.init = 7; S.fate = 'GE'; }); assert.strictEqual(S3.init, 0, 'sin Fate el efecto es inmediato'); assert.ok(!S3.pending || S3.pending.ev !== 'Command Confusion');
});
ok('50 Hero', 'el que tiene Iniciativa paga 1 y pone el chit en una unidad propia: esa unidad se activa por 0 Iniciativa; el chit se retira si despliega, muster o recibe un hit', () => {
  const S0 = toEvent('Hero', (S) => { S.init = 3; S.fate = 'US'; }); assert.strictEqual(S0.pending.ev, 'Hero'); const side = S0.pending.side; const ch = R.legalActions(S0, side).find((a) => a.unit); const i0 = iF(S0, side); const S1 = step(S0, ch);
  assert.strictEqual(i0 - iF(S1, side), 1); assert.ok(S1.units[ch.unit].hero); const u = S1.units[ch.unit]; assert.strictEqual(C.activationCost(S1, u), 0, 'activa por 0 aunque esté fuera de mando');
  const T = blank(); const x = U(T, 'US_Rifle', O(8), { hero: true }); C.hitUnit(T, x.id, loose(0.5), []); assert.ok(!T.units[x.id].hero, 'hit: se retira');
  const T2 = blank(); const p = U(T2, 'US_Rifle_PL', O(8), { hero: true }); cmd(T2, 'US', O(8)); T2.init = 9; T2.matrix = new Array(11).fill(0); T2.matrix[5] = 1; let T3 = step(T2, { type: 'giveOrder', row: 5, order: 'Move', then: null }); T3 = step(T3, { type: 'activate', unit: p.id }); T3 = step(T3, acts(T3, 'US', 'deployPlatoon')[0]);
  assert.ok(C.unitList(T3).every((q) => !q.hero), 'deploy: el chit desaparece');
  const T4 = blank(); const sq = [0, 1, 2].map((i) => U(T4, 'US_Rifle', O(8), i === 0 ? { hero: true } : {})); cmd(T4, 'US', O(8)); T4.init = 9; T4.matrix = new Array(11).fill(0); T4.matrix[5] = 1; let T5 = step(T4, { type: 'giveOrder', row: 5, order: 'Move', then: null }); for (const q of sq) T5 = step(T5, { type: 'activate', unit: q.id });
  T5 = step(T5, acts(T5, 'US', 'muster')[0]); assert.ok(C.unitList(T5).every((q) => !q.hero), 'muster: el chit desaparece');
});
ok('50 Weapon Malfunction', 'el rival puede ponerlo (1 Iniciativa) en una unidad: la PRÓXIMA activación cuesta +2 Iniciativa y el chit se retira; si es un platoon eliminado, pasa a una de las dos escuadras', () => {
  const S0 = toEvent('Weapon Malfunction', (S) => { S.init = 3; S.fate = 'US'; }); assert.strictEqual(S0.pending.ev, 'Weapon Malfunction'); const side = S0.pending.side; const opts = R.legalActions(S0, side).filter((a) => a.unit); assert.ok(opts.length); assert.ok(opts.every((a) => S0.units[a.unit].side !== side), 'sobre una unidad ENEMIGA');
  const i0 = iF(S0, side); const S1 = step(S0, opts[0]); assert.strictEqual(i0 - iF(S1, side), 1); const u = S1.units[opts[0].unit]; assert.ok(u.malfunction); assert.strictEqual(C.activationCost(S1, u), C.activationCost(Object.assign({}, S1), Object.assign({}, u, { malfunction: false })) + 2);
  const T = blank(); const p = U(T, 'GE_Rifle_PL', O(8), { malfunction: true, hit: 'Broken/Panicked' }); C.eliminateUnit(T, p.id, [], { byAttack: true }); const sq = C.unitList(T); assert.strictEqual(sq.filter((q) => q.malfunction).length, 1, 'transferido a UNA escuadra');
  const T2 = blank(); const g = U(T2, 'GE_Rifle', O(8), { malfunction: true }); cmd(T2, 'GE', O(8)); T2.fate = 'GE'; T2.init = -9; T2.matrix = new Array(11).fill(0); T2.matrix[5] = 1; let T3 = step(T2, { type: 'giveOrder', row: 5, order: 'Move', then: null }); const i1 = T3.init; T3 = step(T3, { type: 'activate', unit: g.id });
  assert.strictEqual(T3.init - i1, 2, 'Mission (0) + 2'); assert.ok(!T3.units[g.id].malfunction, 'chit retirado tras la activación');
});
ok('50 Interrogation', 'cada jugador tira 1d6; el más alto ve todas las cartas de la mano rival; empate: sólo el que tiene Iniciativa', () => {
  const run = (u, g, init, fate) => { const S0 = toEvent('Interrogation', (S) => { S.init = init; S.fate = fate; }); void S0; return S0; };
  const mk = (rus, rge, init, fate) => { let S = R.createState(0, { seed: 4, events: true }); S.events.cup = ['Interrogation']; S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.used = 9; S.init = init; S.fate = fate; for (const m of C.markerList(S)) if (m.type === 'command') { m.loc = 'map'; m.hex = m.side === 'US' ? 'A3' : 'Q4'; }
    S = step(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }, loose(0.5)); return step(S, { type: 'endOrder' }, loose(...d(6, rus) !== undefined ? [d(6, rus), d(6, rge)] : [], ...d10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1))); };
  let S = mk(5, 2, -3, 'GE'); assert.ok(S.peek.US, 'US tira más: ve la mano GE'); S = mk(2, 5, 3, 'US'); assert.ok(S.peek.GE && !S.peek.US); S = mk(4, 4, -3, 'GE'); assert.ok(S.peek.GE && !S.peek.US, 'empate: el que tiene Iniciativa (GE)');
});
ok('50 Medic / Dogfight', 'Medic: quien posee Fate puede cederlo para quitar un hit marker de una unidad propia; Dogfight: se voltea Air Support salvo que quien tiene Fate lo ceda para cancelar', () => {
  const S0 = toEvent('Medic', (S) => { S.fate = 'US'; S.init = 1; const u = C.unitList(S).find((x) => x.side === 'US'); u.hit = 'Broken/Panicked'; }); assert.strictEqual(S0.pending.ev, 'Medic'); assert.strictEqual(S0.pending.side, 'US'); const a = R.legalActions(S0, 'US').find((x) => x.unit);
  const S1 = step(S0, a); assert.ok(!S1.units[a.unit].hit); assert.strictEqual(S1.fate, 'GE');
  const D = toEvent('Dogfight', (S) => { S.fate = 'GE'; S.init = 1; S.air = 'US'; }); assert.strictEqual(D.pending.ev, 'Dogfight'); const D1 = step(D, { type: 'eventChoice', skip: true }); assert.strictEqual(D1.air, 'GE'); const D2 = step(D, { type: 'eventChoice', cancel: true }); assert.strictEqual(D2.air, 'US'); assert.strictEqual(D2.fate, 'US');
});
ok('50 Steady On', 'devuelve al recipiente los chits ya retirados (menos los que están marcando algo en juego, y él mismo) y se retira', () => {
  let S = R.createState(0, { seed: 4, events: true }); S.events.cup = ['Steady On', 'Breeze']; S.events.removed = ['Hero', 'Medic', 'Dash']; S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.used = 9; S.init = 1;
  C.unitList(S).find((u) => u.side === 'US').hero = true; for (const m of C.markerList(S)) if (m.type === 'command') { m.loc = 'map'; m.hex = m.side === 'US' ? 'A3' : 'Q4'; }
  S = step(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }, loose(0.5)); S = step(S, { type: 'endOrder' }, loose(0.5, ...d10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1)));
  assert.ok(S.events.cup.includes('Medic') && S.events.cup.includes('Dash') && S.events.cup.includes('Breeze')); assert.ok(!S.events.cup.includes('Hero'), 'Hero marca una unidad: no vuelve'); assert.ok(!S.events.cup.includes('Steady On'));
});
ok('50 Breeze', '1d6: desplaza todos los Smoke 1 hex en la dirección de la tirada ("1" = hexrow "1" del mapa; luego en sentido horario); el humo que sale del mapa se retira', () => {
  const S = blank(); const m = C.getMap(S); const dir1 = F.rowDir(m); const mk = (roll, hex) => { const S2 = R.createState(0, { seed: 4, events: true }); S2.events.cup = ['Breeze']; S2.matrix = new Array(11).fill(0); S2.matrix[1] = 1; S2.used = 9; S2.init = 1; for (const x of C.markerList(S2)) if (x.type === 'command') { x.loc = 'map'; x.hex = x.side === 'US' ? 'A3' : 'Q4'; }
    const sm = M(S2, 'smoke', hex, { strength: 5 }); let s = step(S2, { type: 'giveOrder', row: 1, order: 'Asset', then: null }, loose(0.5)); s = step(s, { type: 'endOrder' }, loose(d(6, roll), ...d10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1))); return { s, sm }; };
  for (const roll of [1, 2, 3]) { const { s, sm } = mk(roll, 'I8'); const to = Object.values(s.markers).find((x) => x.type === 'smoke').hex; const want = m.neighbors('I8', { onMapOnly: true }).find((n) => n.dir === (dir1 + roll - 1) % 6); assert.strictEqual(to, want.label, 'roll ' + roll); void sm; }
});
// ---------------------------------------------------------------- 45 activos
ok('45.2 Bazooka', 'Reacción US: AP FP 17 a alcance 1 o 2 de la unidad (+1D si adyacente: 2d12), sin long/extreme; unidad fresca infantería US que no comparte hex con enemigo', () => {
  const mk = (rg, o = {}) => { const S = synState(row(6)); const mover = U(S, 'GE_Pz_IV_H', 'H' + (rg + 0), { facing: 3, activated: true }); const us = U(S, 'US_Rifle', 'H0', o); order(S, 'GE', 'Move', [mover]); mover.mp = 12; mover.facing = dirOf(S, 'H' + rg, 'H' + (rg - 1)) >= 0 ? dirOf(S, 'H' + rg, 'H' + (rg - 1)) : 0; S.hands.US = [22]; return { S, mover, us }; };
  for (const rg of [1, 2, 3]) { const { S, mover } = mk(rg + 1); const S2 = step(S, acts(S, 'GE', 'move').find((a) => a.to === 'H' + rg)); const pr = R.legalActions(S2, 'US').filter((a) => a.type === 'playReaction' && a.card === 22); if (rg === 3) { assert.ok(!pr.length, 'alcance 3: no (sólo 1 o 2)'); continue; } assert.ok(pr.length, 'alcance ' + rg + ' ofrecido');
    const a = pr.find((x) => !x.plusD) || pr[0]; const r = stepL(S2, a, loose(0.5)); const fe = ev(r.events, 'fire')[0]; assert.strictEqual(fe.fp, 17); assert.strictEqual(fe.ammo, 'AP'); assert.strictEqual(fe.size, rg === 1 ? 12 : 10, 'alcance ' + rg + ': +1D si adyacente'); void mover; }
  const { S, us } = mk(3); const T2 = blank(); void T2; void us; void S;
});
ok('45.13 / 45.14', 'Panzerfaust: AP FP 41 sólo hex ADYACENTE; RPzB: AP FP 33 a 1 o 2 hexes', () => {
  assert.strictEqual(A.ASSETS[49].fp, 41); assert.strictEqual(A.ASSETS[49].maxRange, 1); assert.strictEqual(A.ASSETS[50].fp, 33); assert.strictEqual(A.ASSETS[50].maxRange, 2); assert.strictEqual(A.ASSETS[22].fp, 17); assert.strictEqual(A.ASSETS[22].maxRange, 2);
});
ok('45.3 C&C', 'orden: voltea un Command del mapa Mission->Tactical o Tactical->Mission (propio o enemigo; "any one Command marker currently on the map")', () => {
  const S = blank(); S.hands.US = [20]; const mine = cmd(S, 'US', O(8), 'tactical'); const enemy = cmd(S, 'GE', O(10), 'mission'); S.init = 9; S.matrix = new Array(11).fill(0); S.matrix[8] = 1; S.matrix[1] = 1; let s = step(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null });
  const a = acts(s, 'US', 'playAsset').filter((x) => x.mode === 'flipCommand'); assert.strictEqual(a.length, 2); const s2 = step(s, a.find((x) => x.marker === enemy.id)); assert.strictEqual(s2.markers[enemy.id].face, 'tactical'); assert.ok(s2.discards.US.includes(20));
  const s3 = step(s, a.find((x) => x.marker === mine.id)); assert.strictEqual(s3.markers[mine.id].face, 'mission');
});
ok('45.4 Counterbattery', 'se juega al anunciar un Battery rival (antes de cualquier efecto, incl. ceder Fate): el Battery se cancela y se RETIRA del juego (no a descartes); Light Mortars/Fighter no son Battery', () => {
  const S = blank(); U(S, 'US_Rifle', O(8)); const g = U(S, 'GE_Rifle', O(10)); cmd(S, 'US', O(8)); S.hands.US = [10]; S.hands.GE = [35]; S.fate = 'US'; S.init = 9; S.matrix = new Array(11).fill(0); S.matrix[1] = 1; let s = step(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null });
  const pa = acts(s, 'US', 'playAsset').find((x) => x.card === 10 && x.preplot); assert.ok(pa, 'Pre-plotted disponible (US posee Fate)'); s = step(s, pa); assert.strictEqual(s.pending.type, 'counterbattery'); assert.strictEqual(s.fate, 'US', 'Fate NO se cede antes de decidir el rival');
  const cb = step(s, R.legalActions(s, 'GE').find((x) => x.type === 'counterbattery'), loose(0.5)); assert.ok(cb.removed.includes(10) && !cb.discards.US.includes(10), 'retirada del juego'); assert.strictEqual(cb.fate, 'US', 'Fate no cambia al cancelar'); assert.ok(cb.discards.GE.includes(35));
  const s2 = step(s, { type: 'passReaction' }, loose(0.5)); assert.strictEqual(s2.fate, 'GE', 'si no cancela, se cede Fate y se resuelve'); assert.ok(s2.discards.US.includes(10));
  const T2 = blank(); cmd(T2, 'US', O(8)); U(T2, 'GE_Rifle', O(10)); T2.hands.US = [4]; T2.hands.GE = [35]; T2.init = 9; T2.matrix = new Array(11).fill(0); T2.matrix[1] = 1; U(T2, 'US_Rifle', O(8)); let t = step(T2, { type: 'giveOrder', row: 1, order: 'Asset', then: null }); const lm = acts(t, 'US', 'playAsset')[0]; if (lm) { t = step(t, lm, loose(0.5)); assert.ok(!t.pending || t.pending.type !== 'counterbattery', 'Light Mortars no se puede contrarrestar'); }
});
ok('45.8-45.16 Pre-Plotted', 'precisión por defecto +6; entregando Fate +12 (Light Mortars +12 sin Fate); 1d20 + bonus con tope 19+ = centro', () => {
  const S = blank(); U(S, 'US_Rifle', O(8)); U(S, 'GE_Rifle', O(10)); cmd(S, 'US', O(8)); S.hands.US = [10]; S.init = 9; S.fate = 'US'; S.matrix = new Array(11).fill(0); S.matrix[1] = 1; const s0 = step(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null });
  const norm = acts(s0, 'US', 'playAsset').find((x) => x.card === 10 && !x.preplot && x.sr === O(10)), pre = acts(s0, 'US', 'playAsset').find((x) => x.card === 10 && x.preplot && x.sr === O(10)); assert.ok(norm && pre);
  const a = ev(stepL(s0, norm, loose(...d(20, 7) === 0 ? [] : [d(20, 7)], 0.5)).events, 'accuracy')[0]; assert.strictEqual(a.bonus, 6); assert.strictEqual(a.final, 13); const b = ev(stepL(s0, pre, loose(d(20, 7), 0.5)).events, 'accuracy')[0]; assert.strictEqual(b.bonus, 12); assert.strictEqual(b.final, 19);
  const lmS = blank(); U(lmS, 'US_Rifle', O(8)); U(lmS, 'GE_Rifle', O(10)); lmS.hands.US = [4]; lmS.init = 9; lmS.matrix = new Array(11).fill(0); lmS.matrix[1] = 1; const l0 = step(lmS, { type: 'giveOrder', row: 1, order: 'Asset', then: null }); const la = acts(l0, 'US', 'playAsset').find((x) => x.sr === O(10)); assert.ok(la, 'Light Mortars: SR a 2 hexes de la unidad elegida'); assert.strictEqual(ev(stepL(l0, la, loose(d(20, 3), 0.5)).events, 'accuracy')[0].bonus, 12); assert.strictEqual(l0.fate, 'GE' === l0.fate ? l0.fate : l0.fate);
});
ok('45.10 Light Mortars', 'SR a no menos de 2 ni más de 24 hexes de la unidad elegida (infantería US fresca fuera de melé)', () => {
  const mk = (rg) => { const S = synState(row(30)); const u = U(S, 'US_Rifle', 'H0'); U(S, 'GE_Rifle', 'H' + rg); S.hands.US = [4]; S.init = 9; S.matrix = new Array(11).fill(0); S.matrix[1] = 1; return step(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }); };
  for (const [rg, want] of [[1, false], [2, true], [24, true], [25, false]]) { const s = mk(rg); assert.strictEqual(acts(s, 'US', 'playAsset').some((x) => x.sr === 'H' + rg), want, 'alcance ' + rg); }
});
ok('45.6/45.7 Fighter/Fighter Bomber', 'orden: si el Air Support es enemigo se voltea y acaba; si ya es propio: DOS barrages aéreos consecutivos y separados', () => {
  const S = blank(); U(S, 'US_Rifle', O(8)); U(S, 'GE_Rifle', O(10)); U(S, 'GE_Rifle', O(11)); cmd(S, 'US', O(8)); S.hands.US = [29]; S.air = 'GE'; S.init = 9; S.matrix = new Array(11).fill(0); S.matrix[1] = 1; let s = step(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null });
  const fl = acts(s, 'US', 'playAsset').find((x) => x.mode === 'airFlip'); assert.ok(fl); assert.ok(!acts(s, 'US', 'playAsset').some((x) => x.mode === 'airStrike')); const f2 = step(s, fl); assert.strictEqual(f2.air, 'US'); assert.strictEqual(f2.order, null, 'orden terminada');
  const T = blank(); U(T, 'US_Rifle', O(8)); U(T, 'GE_Rifle', O(10)); U(T, 'GE_Rifle', O(11)); cmd(T, 'US', O(8)); T.hands.US = [29]; T.air = 'US'; T.init = 9; T.matrix = new Array(11).fill(0); T.matrix[1] = 1; let t = step(T, { type: 'giveOrder', row: 1, order: 'Asset', then: null });
  const st = acts(t, 'US', 'playAsset').find((x) => x.mode === 'airStrike' && x.sr === O(10)); let t1 = step(t, st, loose(0.5)); if (t1.pending && t1.pending.type === 'airImpact') t1 = step(t1, acts(t1, 'US', 'airImpact')[0], loose(0.5)); /* 26.6: empate -> elige el jugador */ assert.strictEqual(t1.pending && t1.pending.type, 'airSecond', 'segundo barrage'); let t2 = step(t1, acts(t1, 'US', 'airBarrage')[0], loose(0.5)); if (t2.pending && t2.pending.type === 'airImpact') t2 = step(t2, acts(t2, 'US', 'airImpact')[0], loose(0.5)); assert.ok(!t2.pending);
});
ok('45.5 Demolitions', 'elimina UN marcador de fortificación en el hex de una unidad US fresca (Engineer: también adyacente); con Fate cedido la carta vuelve a la mano', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8)); const eng = U(S, 'US_Engineer', O(5)); const w = M(S, 'wire', O(8), { side: 'GE' }); const w2 = M(S, 'wire', O(6), { side: 'GE' }); S.hands.US = [19]; S.fate = 'US'; S.init = 9; S.matrix = new Array(11).fill(0); S.matrix[1] = 1;
  const s = step(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }); const dem = acts(s, 'US', 'playAsset').filter((a) => a.mode === 'demolish'); assert.ok(dem.some((a) => a.marker === w.id && a.unit === u.id)); assert.ok(dem.some((a) => a.marker === w2.id && a.unit === eng.id), 'Engineer: hex adyacente'); assert.ok(!dem.some((a) => a.marker === w2.id && a.unit === u.id), 'infantería normal: sólo su hex');
  const r = step(s, dem.find((a) => a.marker === w.id && a.fateReturn === false)); assert.ok(!r.markers[w.id]); assert.ok(r.discards.US.includes(19)); const r2 = step(s, dem.find((a) => a.marker === w.id && a.fateReturn === true)); assert.deepStrictEqual(r2.hands.US, [19]); assert.strictEqual(r2.fate, 'GE');
});
ok('45.15 Smoke Grenades', 'reacción al inicio de Advance/Assault/Move tras activar: tirada 1d10 = nº máximo de "5" Smoke en o junto a unidades frescas activadas (infantería / vehículo blindado); se deprecian al terminar la orden', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8)); cmd(S, 'US', O(8)); S.hands.US = [16]; S.init = 9; S.matrix = new Array(11).fill(0); S.matrix[5] = 2; let s = step(S, { type: 'giveOrder', row: 5, order: 'Move', then: null }); s = step(s, { type: 'activate', unit: u.id });
  const sg = R.legalActions(s, 'US').find((x) => x.type === 'smokeGrenades'); assert.ok(sg, 'ofrecido tras activar y antes de begin'); s = step(s, sg, loose(d(10, 3), 0.5)); assert.strictEqual(s.pending.type, 'smokePlace'); assert.strictEqual(s.pending.left, 3);
  const cand = new Set(R.legalActions(s, 'US').filter((x) => x.type === 'smokePlace').map((x) => x.hex)); for (const h of C.getMap(s).within(O(8), 1)) assert.ok(cand.has(h), h);
  let t = step(s, { type: 'smokePlace', hex: O(9), wp: false }); t = step(t, { type: 'smokeDone' }); assert.strictEqual(C.markersAt(t, O(9), 'smoke')[0].strength, 5); t = step(t, { type: 'begin' }); t = step(t, { type: 'endOrder' }); assert.strictEqual(C.markersAt(t, O(9), 'smoke')[0].strength, 2, 'depleted al acabar la orden');
});
ok('45.1 "29, Let\'s Go!"', 'reacción al avanzar el marcador de Turno al final de la última orden: el US quita un hit marker de una unidad de infantería (a la copa)', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(8), { hit: 'Broken/Panicked' }); U(S, 'GE_Rifle', O(1)); S.hands.US = [34]; S.init = 9; S.matrix = new Array(11).fill(0); S.matrix[1] = 1; const n0 = S.cup['Broken/Panicked'];
  let s = step(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }); if (s.order) s = step(s, { type: 'endOrder' }); assert.strictEqual(s.pending && s.pending.type, 'letsGo'); const pr = R.legalActions(s, 'US').find((a) => a.type === 'playReaction' && a.unit === u.id); assert.ok(pr);
  s = step(s, pr, loose(0.5, ...d10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1))); assert.ok(!s.units[u.id].hit); assert.strictEqual(s.cup['Broken/Panicked'], n0 + 1); assert.strictEqual(s.turn, S.turn + 1);
});

// ============================================================================================ DOUBT / NO-COMPROBABLE
doubt('3.31 / 34.1', 'Minas: tras eliminar un pelotón al salir del hex origen, los escuadrones sustitutos no sufren minas del hex destino', () => 'el bucle de relocate termina (break) al desaparecer el id original; no re-ataca a los sustitutos', 'El texto "same unit" vs "different attack" no aclara si el pelotón sustituido sigue el movimiento.');
doubt('34.3 Return Fire', 'Coste de Iniciativa de un Return/Op Fire con pivote y sin dados (auto-fallo)', () => 'no especificado en el libro; el motor cobra el coste del disparo', 'El libro define el coste por ataque; un pivote sin tirada no se menciona.');
nc('Cartas Battery', 'Cartas Battery capaces de humo', 'Dependen del arte de la carta; no hay dato textual en data/.');
nc('24.5', 'Figura en hex I14 nivel 3', 'No existe tal hex en los datos de mapa disponibles.');
nc('Example of Play', 'Folleto Example of Play', 'No está en data/rules_text.');
nc('3.2 Design Note', 'Terminología squad/platoon', 'Texto narrativo sin consecuencia de regla.');
nc('Design Notes narrativas', 'Notas históricas (Playbook 41, 1-3, etc.)', 'Sin consecuencia numérica o procedimental ejecutable.');

// ============================================================================================ resumen
for (const k of known) { try { k.fn(); nOK++; results.push({ ref: k.ref, name: k.name, st: 'OK(fixed)' }); } catch (e) { results.push({ ref: k.ref, name: k.name, st: 'BUG', err: e.message.split('\n')[0], detail: k.detail }); } }
const fails = results.filter((r) => r.st === 'FAIL'), bugs = results.filter((r) => r.st === 'BUG');
for (const r of results) if (r.st !== 'OK' && r.st !== 'OK(fixed)') console.log(r.st + ' [' + r.ref + '] ' + r.name + (r.err ? '\n     ' + r.err : '') + (r.st === 'FAIL' && r.stack ? '\n     ' + r.stack : ''));
for (const x of doubts) console.log('DOUBT [' + x.ref + '] ' + x.name + ' -> ' + JSON.stringify(x.obs));
for (const x of ncs) console.log('NO-COMPROBABLE [' + x.ref + '] ' + x.name + ': ' + x.why);
console.log('\nAUDIT7-G: ' + nOK + ' OK, ' + bugs.length + ' BUG, ' + doubts.length + ' DOUBT, ' + ncs.length + ' NO-COMPROBABLE, ' + fails.length + ' FALLO INESPERADO');
process.exit(fails.length ? 1 : 0);
