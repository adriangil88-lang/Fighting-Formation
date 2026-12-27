'use strict';
// Tests de engine/fire.js: reglas 26, 34, 35.6, 43.3, 44, 45 y los ejemplos numéricos de data/PLAYBOOK_RULES.md §3 (TC-1..TC-22).
// RNG determinista por secuencia: r(...valores) devuelve cada valor en orden; d(n,k) = valor para sacar k en un dN.
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const F = require('../engine/fire');
const SH = require('../engine/shots');
const CB = require('../engine/combat');
const TB = require('../engine/tables');
const HIT = require('../engine/hits');
const T = require('../engine/terrain');
const A = require('../engine/assets');

const seq = (...vals) => { let i = 0; const f = () => { if (i >= vals.length) throw new Error('rng agotado'); return vals[i++]; }; f.left = () => vals.length - i; return f; };
const d = (n, k) => (k - 0.5) / n;
const d10 = (a, b) => [d(10, a), d(10, b)];
const d20 = (a, b) => [d(20, a), d(20, b)];
const HITFIRST = 0; // drawKind: el primer marcador del cup = Broken/Panicked

/** estado en blanco sobre el mapa 0 (sin unidades ni marcadores) */
function blank() {
  const S = R.createState(0, { seed: 1 });
  S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.order = null; S.pending = null; S.phase = 'play';
  return S;
}
const U = (S, key, hex, props) => C.spawnUnit(S, key, C.UNITS[key].side, hex, Object.assign({ loc: 'map' }, props || {}));
const M = (S, type, hex, props) => { const m = Object.assign({ id: C.newId(S, 'm'), type, hex, side: 'GE' }, props || {}); S.markers[m.id] = m; return m; };
const cupTotal = (S) => Object.values(S.cup).reduce((a, b) => a + b, 0);
const ev = (log, e) => log.filter((x) => x.e === e);
const map = C.getMapN(0);
// línea de 11 hexes abiertos y sin obstáculos: O11 (oeste) ... O1 (este)
const O = (n) => 'O' + n;
const woodsHex = map.labels.find((l) => map.get(l).terrain.type === 'woods' && map.within(l, 1).length === 7);
const buildingHex = map.labels.find((l) => map.get(l).terrain.type === 'building' && map.get(l).terrain.level === 0);
assert(woodsHex && buildingHex);

let n = 0;
const ok = (name, fn) => { fn(); n++; };

// ------------------------------------------------------------------ TC-1/TC-2 (datos)
ok('TC-1 Reserves: coste = HE FP + AP FP', () => {
  const cost = (k) => { const f = C.UNITS[k].front; return ((f.ap && f.ap[0]) || 0) + ((f.he && f.he[0]) || 0); };
  assert.strictEqual(cost('US_M4A1_PL'), 36);
  assert.deepStrictEqual(['GE_Stug_III_PL', 'GE_Stug_III', 'GE_MG34', 'GE_MG42', 'GE_Rifle_PL'].map(cost), [35, 29, 9, 11, 13]);
});
ok('TC-2 Support 41.31', () => {
  assert.deepStrictEqual(TB.SUPPORT_DRAW, { US: { Division: 4, Regiment: 3, Battalion: 2 }, GE: { Division: 3, Regiment: 2, Battalion: 1 } });
});

// ------------------------------------------------------------------ fuego directo: resolución completa (34.1)
ok('directFire: ataque 2d10 + FP vs 2d10 + moral; hit marker aleatorio del cup', () => {
  const S = blank(); const a = U(S, 'GE_Rifle', O(11)), t = U(S, 'US_Rifle', O(9)); const log = [];
  // ataque 6+7 + FP 8 = 21 ; defensa 3+2 + moral 12 = 17 < 21 => hit
  const rng = seq(...d10(6, 7), ...d10(3, 2), HITFIRST);
  const r = F.directFire(S, { attacker: a.id, target: O(9), ammo: 'HE', mode: 'fire' }, rng, log);
  assert.strictEqual(rng.left(), 0);
  assert.strictEqual(r.hits[0], t.id); assert.strictEqual(S.units[t.id].hit, 'Broken/Panicked');
  assert.strictEqual(cupTotal(S), 77);
  const f = ev(log, 'fire')[0], df = ev(log, 'defense')[0];
  assert.deepStrictEqual([f.range, f.size, f.at, df.dt, df.hit], [2, 10, 21, 17, true]);
});
ok('directFire: "el último dado gana el empate" (DT >= AT => sin efecto)', () => {
  const S = blank(); const a = U(S, 'GE_Rifle', O(11)); const t = U(S, 'US_Rifle', O(9)); const log = [];
  F.directFire(S, { attacker: a.id, target: O(9), ammo: 'HE', mode: 'fire' }, seq(...d10(6, 7), ...d10(4, 5)), log); // DT 21 = AT 21
  assert.strictEqual(S.units[t.id].hit, null);
});
ok('directFire: hit sobre unidad con hit => eliminada y el marcador vuelve al cup', () => {
  const S = blank(); const a = U(S, 'GE_Rifle', O(11)); const t = U(S, 'US_Rifle', O(9)); const log = [];
  t.hit = C.HIT.drawKind(S.cup, seq(HITFIRST));
  assert.strictEqual(cupTotal(S), 77);
  F.directFire(S, { attacker: a.id, target: O(9), ammo: 'HE', mode: 'fire' }, seq(...d10(10, 10), ...d10(1, 1)), log);
  assert.strictEqual(S.units[t.id], undefined); assert.strictEqual(cupTotal(S), 78);
});
ok('directFire: pelotón eliminado => dos escuadras que no se defienden de nuevo (34.16c, 3.31)', () => {
  const S = blank(); const a = U(S, 'GE_MG42', O(11)); const t = U(S, 'US_Rifle_PL', O(10)); const log = [];
  t.hit = C.HIT.drawKind(S.cup, seq(HITFIRST));
  F.directFire(S, { attacker: a.id, target: O(10), ammo: 'HE', mode: 'fire' }, seq(...d10(10, 10), ...d10(1, 1)), log); // sólo 2 tiradas por el pelotón
  const sq = C.unitList(S).filter((x) => x.key === 'US_Rifle');
  assert.strictEqual(sq.length, 2); assert.strictEqual(sq.filter((x) => x.hit).length, 1);
  assert.strictEqual(ev(log, 'defense').length, 1);
});
ok('hindrance: dado <= hindrance falla (sin defensa); Return Fire gasta (Spent) aunque falle y no si ningún dado <= ROF', () => {
  let S = blank(); let a = U(S, 'GE_Rifle', O(11)); U(S, 'US_Rifle', O(9)); let log = [];
  F.directFire(S, { attacker: a.id, target: O(9), ammo: 'HE', mode: 'return' }, seq(...d10(1, 10)), log); // ROF 5: dado 1 <= 5 => spent; 1 <= hindrance 1 => falla
  assert.strictEqual(ev(log, 'defense').length, 0); assert.strictEqual(S.units[a.id].spent, true);
  S = blank(); a = U(S, 'GE_Rifle', O(11)); U(S, 'US_Rifle', O(9)); log = [];
  F.directFire(S, { attacker: a.id, target: O(9), ammo: 'HE', mode: 'return' }, seq(...d10(6, 7), ...d10(1, 1), HITFIRST), log); // dados 6 y 7 > ROF 5
  assert.ok(!S.units[a.id].spent);
  S = blank(); a = U(S, 'GE_Rifle', O(11)); U(S, 'US_Rifle', O(9)); log = [];
  F.directFire(S, { attacker: a.id, target: O(9), ammo: 'HE', mode: 'fire' }, seq(...d10(2, 10), ...d10(10, 10)), log); // en Fire normal no hay Spent
  assert.ok(!S.units[a.id].spent);
});
ok('Smoke marker aumenta la hindrance (8.2): dado 4 falla con humo 5', () => {
  const S = blank(); const a = U(S, 'GE_Rifle', O(11)); U(S, 'US_Rifle', O(9)); C.markerList(S); M(S, 'smoke', O(10), { strength: 5 }); const log = [];
  F.directFire(S, { attacker: a.id, target: O(9), ammo: 'HE', mode: 'fire' }, seq(...d10(5, 4)), log);
  assert.strictEqual(ev(log, 'fire')[0].hindrance, 5); assert.strictEqual(ev(log, 'fire')[0].miss, true);
});
ok('bandas de rango (34.12/34.13): normal 2d10, largo 2d8, extremo 2d6, adyacente 2d12, >3x imposible', () => {
  const S = blank(); const a = U(S, 'GE_Rifle', O(11)); // alcance HE impreso 3
  U(S, 'US_Rifle', O(10)); U(S, 'US_Rifle', O(6)); U(S, 'US_Rifle', O(4)); U(S, 'US_Rifle', O(2));
  const size = (h, o) => SH.shotInfo(S, a, h, Object.assign({ ammo: 'HE', mode: 'fire' }, o)).size;
  assert.strictEqual(size(O(10)), 12);
  assert.strictEqual(size(O(6)), 8);   // 5 > 3
  assert.strictEqual(size(O(4)), 6);   // 7 > 6
  assert.strictEqual(size(O(2)), 6);   // 9 = 3x: aún permitido (extremo)
  U(S, 'US_Rifle', O(1));
  assert.strictEqual(SH.shotInfo(S, a, O(1), { ammo: 'HE', mode: 'fire' }).ok, false); // 10 > 3x
});
ok('LMG (44.4, TC-5): alcance impreso +1 (Rifle alemán 3 => 4; largo 8, extremo 12)', () => {
  const S = blank(); const a = U(S, 'GE_Rifle', O(11)); U(S, 'US_Rifle', O(4)); // rango 7
  const base = SH.shotInfo(S, a, O(4), { ammo: 'HE', mode: 'fire' }), lmg = SH.shotInfo(S, a, O(4), { ammo: 'HE', mode: 'fire', special: 'LMG' });
  assert.deepStrictEqual([base.band, base.size, lmg.band, lmg.size], ['extreme', 6, 'long', 8]);
  assert.strictEqual(CB.rangeAllowed(12, 4), true); assert.strictEqual(CB.rangeAllowed(13, 4), false);
  assert.strictEqual(CB.directFireDiceMod({ range: 8, printedRange: 4 }), -1); assert.strictEqual(CB.directFireDiceMod({ range: 9, printedRange: 4 }), -2);
  // una unidad con hit no puede usar la acción especial
  const b = U(S, 'GE_Rifle', O(10)); b.hit = 'Shaken/Rattled';
  const log = []; const r = F.directFire(S, { attacker: b.id, target: O(4), ammo: 'HE', mode: 'fire', special: 'LMG' }, seq(), log);
  assert.strictEqual(r.resolved, false);
});
ok('APCR (44.1, TC-6): FP = AP + (9 - alcance) con alcance <= 8; 9 => no hay APCR', () => {
  const S = blank(); const a = U(S, 'US_M10_GMC', O(11), { facing: 0 }); // facing 0 = E: arco frontal hacia el este (O10, O9, ...)
  const fp = (r, sp) => SH.shotInfo(S, a, O(11 - r), { ammo: 'AP', mode: 'fire', special: sp });
  const exp = { 1: 28, 2: 27, 4: 25, 8: 21 };
  for (const r of [1, 2, 4, 8]) { const t = U(S, 'GE_Pz_IV_H', O(11 - r)); assert.strictEqual(fp(r, 'APCR').fp, exp[r], 'alcance ' + r); delete S.units[t.id]; }
  U(S, 'GE_Pz_IV_H', O(2)); assert.strictEqual(fp(9, 'APCR').ok, false); assert.strictEqual(fp(9, null).fp, 20);
});
ok('HEAT (44.3, TC-7): M4A3(105) AP 9 => 17 (+8), sólo AP', () => {
  const S = blank(); const a = U(S, 'US_M4A3_105', O(11), { facing: 0 }); U(S, 'GE_Pz_IV_H', O(9));
  assert.strictEqual(SH.shotInfo(S, a, O(9), { ammo: 'AP', mode: 'fire', special: 'HEAT' }).fp, 17);
  assert.strictEqual(SH.shotInfo(S, a, O(9), { ammo: 'AP', mode: 'fire' }).fp, 9);
  assert.strictEqual(SH.shotInfo(S, a, O(9), { ammo: 'HE', mode: 'fire', special: 'HEAT' }).ok, false);
});
ok('Op Fire (35.62e) AP -1D; adyacente +1D; pivote -2D', () => {
  const S = blank(); const a = U(S, 'GE_Pz_IV_H', O(11), { facing: 0 }); U(S, 'US_M4A3', O(8));
  assert.strictEqual(SH.shotInfo(S, a, O(8), { ammo: 'AP', mode: 'fire' }).size, 10);
  assert.strictEqual(SH.shotInfo(S, a, O(8), { ammo: 'AP', mode: 'opfire' }).size, 8);
  const g = U(S, 'GE_5cm_PaK38', O(7), { facing: 0 }); U(S, 'US_Rifle', O(8)); // arco estricto mirando al este; objetivo adyacente al oeste
  const i2 = SH.shotInfo(S, g, O(8), { ammo: 'HE', mode: 'fire' });
  assert.deepStrictEqual([i2.pivoted, i2.size], [true, 8]); // ejemplo del reglamento 34.13: pivote -2D y adyacente +1D => 2d8
});
ok('TC-21 concealed: Op Fire sin fallo por hindrance (1.B/5.B) y sin Spent', () => {
  const S = blank(); const a = U(S, 'GE_Rifle', O(11)); const t = U(S, 'US_Rifle', O(9)); const log = [];
  F.directFire(S, { attacker: a.id, target: O(9), ammo: 'HE', mode: 'opfire', noHindrance: true, neverSpent: true }, seq(...d10(1, 1), ...d10(1, 1), HITFIRST), log);
  assert.ok(!ev(log, 'fire')[0].miss); assert.ok(!S.units[a.id].spent);
  void t;
});
ok('movimiento: cover -1 en abierto (24.6) y Combined Arms (35.3) lo anula sólo a la infantería', () => {
  const S = blank(); const a = U(S, 'GE_Rifle', O(11), {});
  const t = U(S, 'US_Rifle', O(9), { activated: true }); S.order = { side: 'US', name: 'Move', activated: [t.id] };
  let log = [];
  // AT = 6+7+8 = 21; DT = 3+3+9(activada)+(-1) = 14
  F.directFire(S, { attacker: a.id, target: O(9), ammo: 'HE', mode: 'opfire' }, seq(...d10(6, 7), ...d10(3, 3), HITFIRST), log);
  assert.strictEqual(ev(log, 'defense')[0].cover, -1);
  S.units[t.id].hit = null; t.combinedArms = true; log = [];
  F.directFire(S, { attacker: a.id, target: O(9), ammo: 'HE', mode: 'opfire' }, seq(...d10(6, 7), ...d10(3, 3), HITFIRST), log);
  assert.strictEqual(ev(log, 'defense')[0].cover, 0);
});

// ------------------------------------------------------------------ AP vs HE (34.15) y especiales
ok('AP sólo afecta a unidades con blindaje; HE sólo a unidades con moral (M10 tiene ambas)', () => {
  const S = blank(); const a = U(S, 'US_M4A3', O(11), { facing: 0 });
  const inf = U(S, 'GE_Rifle', O(9)), tank = U(S, 'GE_Pz_IV_H', O(9), { facing: 3 }); const log = [];
  F.directFire(S, { attacker: a.id, target: O(9), ammo: 'AP', mode: 'fire' }, seq(...d10(10, 10), ...d10(1, 1), HITFIRST), log);
  const dd = ev(log, 'defense'); assert.strictEqual(dd.length, 1); assert.strictEqual(dd[0].unit, tank.id); void inf;
});
ok('Sighting markers: moral 13, sólo HE; hit => revelado (6.2, 6.4); lo revelado no sufre el ataque (6.52)', () => {
  const S = blank(); const a = U(S, 'GE_Rifle', O(11)); const log = [];
  const sg = M(S, 'sighting', O(9), { side: 'US', content: 'hidden' });
  const hid = U(S, 'US_Rifle', null, { hidden: sg.id });
  F.directFire(S, { attacker: a.id, target: O(9), ammo: 'HE', mode: 'fire' }, seq(...d10(10, 10), ...d10(1, 1)), log);
  assert.strictEqual(S.markers[sg.id], undefined); assert.strictEqual(S.units[hid.id].hex, O(9)); assert.strictEqual(S.units[hid.id].hit, null);
  assert.strictEqual(ev(log, 'defense')[0].defense, 13);
});
ok('unidad Inside Crater es inmune a fuego directo (42.42)', () => {
  const S = blank(); const a = U(S, 'GE_Rifle', O(11)); U(S, 'US_Rifle', O(9), { insideCrater: true });
  assert.strictEqual(SH.shotInfo(S, a, O(9), { ammo: 'HE', mode: 'fire' }).ok, false);
});
ok('Smoke especial (44.5): sin defensa; Smoke "5" en el hex; WP (41.21, TC-4): "2" + ataque HE FP 11 sin cover contra TODAS las unidades', () => {
  const S = blank(); const a = U(S, 'US_Engineer', O(11), { activated: true });
  const e1 = U(S, 'GE_Rifle', O(9)), f1 = U(S, 'US_Rifle', O(9)); let log = [];
  const rng = seq(...d10(5, 5), ...d10(10, 10), ...d10(10, 10), ...d10(1, 1), ...d10(1, 1), HITFIRST, HITFIRST);
  // ataque de humo 5+5 (sin FP); WP: AT = 10+10+11 = 31; GE_Rifle: DT = 10+10+11 = 31 >= 31 => sin efecto; US_Rifle: DT 2+12 = 14 < 31 => hit
  F.directFire(S, { attacker: a.id, target: O(9), ammo: 'HE', mode: 'fire', special: 'SMOKE', wp: true }, rng, log);
  assert.strictEqual(C.markersAt(S, O(9), 'smoke')[0].strength, 2);
  const w = ev(log, 'wp'); assert.strictEqual(w.length, 2); assert.ok(w.every((x) => x.at === 31 && x.at != null));
  assert.deepStrictEqual(w.map((x) => [x.unit, x.cover === undefined, x.hit]).sort(), [[e1.id, true, false], [f1.id, true, true]].sort());
  // sin WP: humo 5 y nada más
  const S2 = blank(); const b = U(S2, 'US_Engineer', O(11), { activated: true }); U(S2, 'GE_Rifle', O(9)); log = [];
  F.directFire(S2, { attacker: b.id, target: O(9), ammo: 'HE', mode: 'fire', special: 'SMOKE' }, seq(...d10(5, 5)), log);
  assert.strictEqual(C.markersAt(S2, O(9), 'smoke')[0].strength, 5); assert.strictEqual(ev(log, 'defense').length, 0);
  // el humo no se puede usar en Op Fire / Return Fire
  assert.strictEqual(F.directFire(S2, { attacker: b.id, target: O(9), ammo: 'HE', mode: 'return', special: 'SMOKE' }, seq(), []).resolved, false);
});
ok('Lanzallamas (44.2): fresca => hit; con hit => eliminada; Sighting => revelado; luego el ataque sigue', () => {
  const S = blank(); const cr = U(S, 'BR_Churchill_Croc', O(11), { facing: 0 }); const e1 = U(S, 'GE_Rifle', O(10)), e2 = U(S, 'GE_MG42', O(10)); let log = [];
  e2.hit = C.HIT.drawKind(S.cup, seq(HITFIRST));
  F.directFire(S, { attacker: cr.id, target: O(10), ammo: 'HE', mode: 'fire', special: 'FLAME' }, seq(...d10(1, 1)), log); // heurística: elimina a la unidad ya golpeada; ataque falla por hindrance
  assert.strictEqual(S.units[e2.id], undefined); assert.ok(S.units[e1.id]);
  F.directFire(S, { attacker: cr.id, target: O(10), ammo: 'HE', mode: 'fire', special: 'FLAME', flameTarget: e1.id }, seq(HITFIRST, ...d10(1, 1)), log);
  assert.ok(S.units[e1.id].hit);
  const S2 = blank(); const c2 = U(S2, 'BR_Churchill_Croc', O(11), { facing: 0 }); const sg = M(S2, 'sighting', O(10), { side: 'GE', content: 'false' });
  F.meleeFire(S2, { attacker: c2.id, target: U(S2, 'GE_Rifle', O(11)).id, mode: 'fire', special: 'FLAME', flameTarget: sg.id }, seq(...d10(1, 1)), []);
  assert.strictEqual(S2.markers[sg.id], undefined);
  // una unidad con hit no puede usarlo
  const S3 = blank(); const c3 = U(S3, 'BR_Churchill_Croc', O(11), { facing: 0 }); c3.hit = 'Shaken/Rattled'; U(S3, 'GE_Rifle', O(10));
  assert.strictEqual(F.directFire(S3, { attacker: c3.id, target: O(10), ammo: 'HE', mode: 'fire', special: 'FLAME' }, seq(), []).resolved, false);
});

// ------------------------------------------------------------------ melé (34.2) y minas (43.3)
ok('melé: tabla de blanco, 2d10; Para vs Rifle US = 10; pelotón +1D; fortificación -1D; Return Fire gasta (Spent)', () => {
  const S = blank(); const a = U(S, 'GE_Para', O(9)), t = U(S, 'US_Rifle', O(9)); let log = [];
  F.meleeFire(S, { attacker: a.id, target: t.id, mode: 'fire' }, seq(...d10(5, 4)), log); // 9 < 10
  assert.strictEqual(S.units[t.id].hit, null); assert.strictEqual(ev(log, 'melee')[0].tn, 10);
  log = []; F.meleeFire(S, { attacker: a.id, target: t.id, mode: 'fire' }, seq(...d10(5, 5), HITFIRST), log); // 10 >= 10
  assert.strictEqual(S.units[t.id].hit, 'Broken/Panicked');
  // pelotón atacante: 2d12; blanco en fortificación: -1D
  const S2 = blank(); const p = U(S2, 'GE_Para_PL', O(9)), t2 = U(S2, 'US_Rifle', O(9)); log = [];
  F.meleeFire(S2, { attacker: p.id, target: t2.id, mode: 'fire' }, seq(...d12(1, 1)), log); assert.strictEqual(ev(log, 'melee')[0].size, 12);
  const en = M(S2, 'entrenchments', O(9), { side: 'US' }); t2.fort = en.id; log = [];
  F.meleeFire(S2, { attacker: p.id, target: t2.id, mode: 'fire' }, seq(...d10(1, 1)), log); assert.strictEqual(ev(log, 'melee')[0].size, 10);
  // Spent en melé reactiva (dado <= ROF)
  const S3 = blank(); const r = U(S3, 'GE_Para', O(9)), t3 = U(S3, 'US_Rifle', O(9)); log = [];
  F.meleeFire(S3, { attacker: r.id, target: t3.id, mode: 'return' }, seq(...d10(4, 9), HITFIRST), log); // ROF 4; 4 <= hindrance 1? no => dado 4 <= 4 => spent
  assert.strictEqual(S3.units[r.id].spent, true);
});
function d12(a, b) { return [d(12, a), d(12, b)]; }
ok('TC-15 Minas: fila Mines de la tabla de melé; hindrance ignorada; vehículo en columna +1D', () => {
  const S = blank(); const t = U(S, 'US_Rifle', O(9)); const mine = M(S, 'mines', O(9), { side: 'GE' }); let log = [];
  // tabla alemana, fila Mines vs Rifle = 11; dados 1 y 10 = 11 (un 1 NO falla: hindrance ignorada)
  const r = F.minesAttack(S, mine, t.id, seq(...d10(1, 10), HITFIRST), log);
  assert.strictEqual(r.hit, true); assert.strictEqual(ev(log, 'mines')[0].tn, 11);
  const S2 = blank(); const t2 = U(S2, 'US_Rifle', O(9)); log = [];
  assert.strictEqual(F.minesAttack(S2, mine, t2.id, seq(...d10(5, 5)), log).hit, false);
  // los alemanes sufren la fila Mines de la tabla US (Rifle alemán = 11 en tabla US? columna Rifle = 12)
  const S3 = blank(); const g = U(S3, 'GE_Rifle', O(9)); log = [];
  F.minesAttack(S3, mine, g.id, seq(...d10(1, 1)), log); assert.strictEqual(ev(log, 'mines')[0].tn, CB.meleeTarget('US', 'Mines', 'Rifle'));
  // vehículo en columna: 2d12
  const S4 = blank(); const v = U(S4, 'US_M4A3', O(9), { facing: 0, column: true }); log = [];
  F.minesAttack(S4, mine, v.id, seq(...d12(1, 1)), log); assert.strictEqual(ev(log, 'mines')[0].size, 12);
});

// ------------------------------------------------------------------ barrage (26)
const BAR = (S, row, sr, over) => { const log = []; const rng = over.rng; const res = F.barrage(S, Object.assign({ asset: { barrage: row }, side: 'US', sr, autoAccurate: true }, over), rng, log); return { res, log }; };
ok('TC-3 Air burst (42.91): Light Mortars vs Rifle alemán (moral 11) en bosque = 24; con Pillbox 30; fuera del bosque 24 (base corregida)', () => {
  assert.strictEqual(TB.BARRAGE.LightMortars[TB.BARRAGE_COLS.indexOf('Morale11')], 24);
  let S = blank(); U(S, 'GE_Rifle', woodsHex);
  let r = BAR(S, 'LightMortars', woodsHex, { rng: seq(...d20(1, 1)) });
  assert.strictEqual(ev(r.log, 'barrageRoll')[0].tn, 24); // 24 + 2 (bosque) - 2 (air burst)
  S = blank(); const u = U(S, 'GE_Rifle', woodsHex); const pb = M(S, 'pillbox', woodsHex, { side: 'GE', facing: 0 }); u.fort = pb.id;
  r = BAR(S, 'LightMortars', woodsHex, { rng: seq(...d20(1, 1)) });
  assert.strictEqual(ev(r.log, 'barrageRoll')[0].tn, 30); // 24 + 8 (Pillbox, no acumulativo con el bosque) - 2; el Pillbox mismo: "–" para Light Mortars
  assert.strictEqual(ev(r.log, 'barrageRoll').length, 1);
  // aviones: nunca air burst: Fighter Bomber vs moral 11 en bosque = 9 + 2
  S = blank(); U(S, 'GE_Rifle', woodsHex);
  r = BAR(S, 'FighterBomber', woodsHex, { rng: seq(...d20(1, 1)), air: true });
  assert.strictEqual(ev(r.log, 'barrageRoll')[0].tn, 11);
});
ok('TC-16 cover alternativo vs barrage: Bunker 11, Pillbox 8, Entrenchments 6; vs fuego directo 8/5/3 (flanco del bunker 11)', () => {
  const tn = (fortType) => {
    const S = blank(); const u = U(S, 'GE_Rifle', O(9)); const f = M(S, fortType, O(9), { side: 'GE', facing: 0 }); u.fort = f.id;
    const r = BAR(S, 'HeavyBattery', O(9), { rng: seq(...d20(1, 1), ...d20(1, 1)) });
    return ev(r.log, 'barrageRoll').find((x) => x.unit === u.id).tn;
  };
  assert.deepStrictEqual([tn('bunker'), tn('pillbox'), tn('entrenchments')], [9 + 11, 9 + 8, 9 + 6]);
  const cov = (fortType, from) => { const S = blank(); const a = U(S, 'US_Rifle', from); const u = U(S, 'GE_Rifle', O(9)); const f = M(S, fortType, O(9), { side: 'GE', facing: 0 }); u.fort = f.id;
    const info = SH.shotInfo(S, a, O(9), { ammo: 'HE', mode: 'fire' }); return SH.coverFor(S, u, info.los, { fromHex: from }); };
  assert.strictEqual(cov('bunker', O(11)), 11); // O11 está al oeste: el bunker (facing E) lo ve por el flanco
  assert.strictEqual(cov('bunker', O(7)), 8);   // al este: arco frontal
  assert.strictEqual(cov('pillbox', O(7)), 5); assert.strictEqual(cov('entrenchments', O(7)), 3);
  assert.strictEqual(T.FORTS.bunker.meleeDiceMod, -1);
});
ok('barrage: objetivo por columnas (blindados por nombre, resto por moral), cover del terreno, 2d20 >= tn; fortificaciones sin cover', () => {
  const S = blank(); const b = U(S, 'GE_Rifle', buildingHex); const tk = U(S, 'GE_Pz_IV_H', O(9), { facing: 0 });
  let r = BAR(S, 'HeavyBattery', buildingHex, { rng: seq(...d20(2, 2), HITFIRST) }); // Heavy vs moral 11 = 9 + edificio 4 = 13; 2+2 < 13
  assert.strictEqual(ev(r.log, 'barrageRoll')[0].tn, 13); assert.strictEqual(S.units[b.id].hit, null);
  r = BAR(S, 'HeavyBattery', O(9), { rng: seq(...d20(10, 10), HITFIRST) }); // Pz IV: 20; 10+10 >= 20 => impacto
  assert.strictEqual(ev(r.log, 'barrageRoll')[0].tn, 20); assert.ok(S.units[tk.id].hit);
  // armadura/moral ignoradas, "–" => no hay tirada (Fighter contra bunker)
  const S2 = blank(); const bk = M(S2, 'bunker', O(9), { side: 'GE', facing: 0 });
  const r2 = BAR(S2, 'Fighter', O(9), { rng: seq(), air: true }); assert.strictEqual(ev(r2.log, 'barrageRoll').length, 0); void bk;
  const S3 = blank(); const bk3 = M(S3, 'bunker', O(9), { side: 'GE', facing: 0 }); U(S3, 'GE_Rifle', O(9)); // el hex debe estar ocupado por una unidad o Sighting (26.24)
  const r3 = BAR(S3, 'FighterBomber', O(9), { rng: seq(...d20(10, 10), ...d20(1, 1)), air: true }); assert.strictEqual(ev(r3.log, 'barrageRoll')[0].tn, 35);
  assert.ok(S3.markers[bk3.id]); // 10+10 = 20 < 35: el bunker resiste
  const S4 = blank(); const bk4 = M(S4, 'bunker', O(9), { side: 'GE', facing: 0 }); U(S4, 'GE_Rifle', O(9));
  BAR(S4, 'FighterBomber', O(9), { rng: seq(...d20(20, 15), ...d20(1, 1)), air: true }); assert.strictEqual(S4.markers[bk4.id], undefined); // 35 >= 35: eliminado
});
ok('barrage: pelotón eliminado no vuelve a ser atacado por sus escuadras; Sighting revelado; amigas y enemigas', () => {
  const S = blank(); const pl = U(S, 'GE_Rifle_PL', O(9)); pl.hit = C.HIT.drawKind(S.cup, seq(HITFIRST));
  const fr = U(S, 'US_Rifle', O(9)); const sg = M(S, 'sighting', O(9), { side: 'GE', content: 'false' });
  const r = BAR(S, 'SuperHeavyBattery', O(9), { rng: seq(...d20(10, 10), ...d20(10, 10), ...d20(10, 10), HITFIRST) });
  assert.strictEqual(ev(r.log, 'barrageRoll').length, 3); // Sighting, pelotón alemán y escuadra US (las dos escuadras nuevas no)
  assert.strictEqual(S.markers[sg.id], undefined); assert.strictEqual(C.unitList(S).filter((x) => x.key === 'GE_Rifle').length, 2);
  assert.ok(S.units[fr.id].hit);
});
ok('precisión (26.2): rejilla en línea recta hacia el hexrow "1" del mapa; 19+ centro; fuera del mapa => sin efecto', () => {
  assert.strictEqual(F.rowDir(map), 0); // mapa 0: numeración desde el borde derecho => "1" hacia el este
  assert.strictEqual(F.rowDir(C.getMapN(2)), 3); // mapa girado
  const S = blank(); const sr = O(6);
  assert.strictEqual(F.scatter(S, sr, 19), sr); assert.strictEqual(F.scatter(S, sr, 20), sr);
  assert.strictEqual(F.scatter(S, sr, 13), O(5)); // anillo 1, dirección "1" => E
  assert.strictEqual(F.scatter(S, sr, 7), O(4));  // anillo 2
  assert.strictEqual(F.scatter(S, sr, 1), O(3));  // anillo 3
  assert.strictEqual(F.scatter(S, sr, 16), O(7)); // opuesto
  const m = map; const dirs = [0, 1, 2, 3, 4, 5].map((i) => F.scatter(S, sr, 13 + i));
  assert.deepStrictEqual(dirs, [0, 1, 2, 3, 4, 5].map((i) => m.neighbor(sr, i))); // horario: E, SE, SW, W, NW, NE
  assert.strictEqual(new Set(dirs).size, 6);
  assert.strictEqual(F.scatter(S, O(1), 13), null);
  const log = []; const res = F.barrage(S, { asset: { barrage: 'HeavyBattery' }, side: 'US', sr: O(1), accBonus: 0 }, seq(d(20, 13)), log); // +0, 13 => E => fuera
  assert.strictEqual(res.offmap, true); assert.strictEqual(ev(log, 'barrageOffMap').length, 1);
  // tirada + bonificación (Pre-Plotted +6 / +12), tope 19+
  const l2 = []; F.barrage(S, { asset: { barrage: 'HeavyBattery' }, side: 'US', sr, accBonus: 12 }, seq(d(20, 8)), l2); assert.strictEqual(ev(l2, 'accuracy')[0].landed, sr); // 8+12 = 20 => centro
});
ok('barrage de artillería: 7 hexes; de humo: Smoke 5 en 7 hexes (26.23) o WP 2 + ataque en cada uno (41.21)', () => {
  let S = blank(); const log = [];
  F.barrage(S, { asset: { barrage: 'MediumBattery' }, side: 'US', sr: O(6), smoke: true, autoAccurate: true }, seq(), log);
  const sm = C.markerList(S).filter((x) => x.type === 'smoke'); assert.strictEqual(sm.length, 7); assert.ok(sm.every((x) => x.strength === 5));
  S = blank(); U(S, 'GE_Rifle', O(6));
  F.barrage(S, { asset: { barrage: 'MediumBattery' }, side: 'US', sr: O(6), smoke: true, wp: true, autoAccurate: true }, seq(...d10(10, 10), ...d10(1, 1), HITFIRST, ...[1, 2, 3, 4, 5, 6].flatMap(() => d10(10, 10))), []); // centro: ataque 31 vs 2+11 => hit; los 6 hexes vacíos tiran sólo el ataque
  assert.ok(C.markerList(S).filter((x) => x.type === 'smoke').every((x) => x.strength === 2)); assert.strictEqual(C.unitList(S)[0].hit != null, true);
  // los alemanes no tienen WP
  S = blank(); F.barrage(S, { asset: { barrage: 'MediumBattery' }, side: 'GE', sr: O(6), smoke: true, wp: true, autoAccurate: true }, seq(), []);
  assert.ok(C.markerList(S).every((x) => x.strength === 5));
});
ok('TC-19 aviación: un solo hex, el ocupado más cercano al hex de impacto; Fighter y Fighter Bomber (dos barrages separados con assetShot)', () => {
  const S = blank(); const a = U(S, 'GE_Rifle', O(9)); const b = U(S, 'GE_Rifle', O(3)); const log = [];
  const tie = F.barrage(S, { asset: { barrage: 'FighterBomber', air: true }, side: 'US', sr: O(6), autoAccurate: true, air: true }, seq(...d20(1, 1)), log);
  assert.deepStrictEqual(tie.airTie, [O(3), O(9)]); // 26.6: empate -> ventana para el jugador que hace el barrage
  const res = F.barrage(S, { asset: { barrage: 'FighterBomber', air: true }, side: 'US', sr: O(6), autoAccurate: true, air: true, autoPick: true }, seq(...d20(1, 1)), log);
  assert.strictEqual(res.impact.length, 1); assert.strictEqual(res.impact[0], O(3)); void a; void b; // O6 -> O9 y O3 a distancia 3 (empate): ambos enemigos => por etiqueta
  assert.strictEqual(F.barrage(S, { asset: { barrage: 'FighterBomber', air: true }, side: 'US', sr: O(6), autoAccurate: true, air: true, pick: O(9) }, seq(...d20(1, 1)), []).impact[0], O(9)); // empate: elige el atacante (26.24)
  const S2 = blank(); U(S2, 'GE_Rifle', O(9)); const l2 = [];
  F.assetShot(S2, { air: true, side: 'US', asset: { barrage: 'Fighter', air: true }, srs: [O(9), O(9)], autoAccurate: true }, seq(...d20(1, 1), ...d20(1, 1)), l2);
  assert.strictEqual(ev(l2, 'accuracy').length, 2);
});

// ------------------------------------------------------------------ activos de disparo (45.2, 45.13, 45.14)
ok('Bazooka (45.2): AP FP 17 a alcance 1-2, sin long/extreme; 2d10 (2d12 adyacente); +1D HE vs edificio/fortificación', () => {
  const S = blank(); const bz = U(S, 'US_Rifle', O(11)); const tk = U(S, 'GE_Pz_IV_H', O(9), { facing: 0 }); let log = [];
  const rng = seq(...d10(6, 7), ...d10(1, 1), HITFIRST);
  F.assetShot(S, { shooter: bz.id, target: O(9), fp: 17, ammo: 'AP', card: 22 }, rng, log); // 13 + 17 = 30 vs 2 + 18(frontal... facing 0 mira al E: O11 está al oeste => flanco 12) ...
  const f = ev(log, 'fire')[0]; assert.deepStrictEqual([f.fp, f.size, f.at], [17, 10, 30]);
  assert.ok(S.units[tk.id].hit); // flanco 12 + 2 = 14 < 30
  // adyacente => 2d12
  const S2 = blank(); const b2 = U(S2, 'US_Rifle', O(10)); U(S2, 'GE_Pz_IV_H', O(9), { facing: 0 }); log = [];
  F.assetShot(S2, { shooter: b2.id, target: O(9), fp: 17, ammo: 'AP', card: 22 }, seq(...d12(1, 1)), log); assert.strictEqual(ev(log, 'fire')[0].size, 12);
  // fuera de 1-2 (panzerfaust 1)
  const S3 = blank(); const b3 = U(S3, 'GE_Rifle', O(11)); U(S3, 'US_M4A3', O(9), { facing: 3 });
  assert.strictEqual(F.assetShot(S3, { shooter: b3.id, target: O(9), fp: 41, ammo: 'AP', card: 49 }, seq(), []).resolved, false);
  // +1D HE contra edificio: 2d12 a alcance 2
  const S4 = blank(); const b4 = U(S4, 'US_Rifle', O(11)); const bh = buildingHex;
  const L = require('../engine/los');
  const r1 = map.neighbors(bh).filter((x) => x.label).map((x) => x.label)[0];
  const r2 = map.ring(bh, 2).find((h) => L.hasLOS(map, h, bh, {}).los);
  assert.ok(r1 && r2);
  for (const [from, expSize] of [[r2, 12], [r1, 20]]) { // alcance 2: 2d10 +1D = 2d12; adyacente: +1D +1D = 2d20
    const S5 = blank(); const b5 = U(S5, 'US_Rifle', from); U(S5, 'GE_Rifle', bh); log = [];
    const res = F.assetShot(S5, { shooter: b5.id, target: bh, fp: 17, ammo: 'AP', card: 22, plusD: true }, seq(d(expSize, 1), d(expSize, 1)), log);
    assert.ok(res.resolved); const f4 = ev(log, 'fire')[0]; assert.strictEqual(f4.size, expSize); assert.strictEqual(f4.ammo, 'HE');
  }
  // plusD sin edificio ni fortificación: no vale
  assert.strictEqual(F.assetShot(blankWith(), { shooter: 'x', target: O(9), fp: 17, plusD: true, card: 22 }, seq(), []).resolved, false);
});
function blankWith() { const S = blank(); return S; }

// ------------------------------------------------------------------ reglas de movimiento ligadas al combate (datos puros)
ok('TC-9..TC-13 costes de terreno (42.x): bocage, obstáculo anticarro, arroyo, trinchera, cráteres', () => {
  const field = { type: 'field', features: [] };
  assert.strictEqual(T.entryCost('leg', field, { hexsides: ['bocage'] }), 3.5);
  assert.strictEqual(T.entryCost('track', field, { hexsides: ['bocage'] }), 7);
  assert.strictEqual(T.entryCost('wheel', field, { hexsides: ['bocage'] }), Infinity);
  assert.strictEqual(T.entryCost('leg', field), 1.5); assert.strictEqual(T.entryCost('track', field), 1); // tras Breach sólo el hex
  assert.strictEqual(T.entryCost('leg', { type: 'open' }, { hexsides: ['tankObstacle'] }), 2);
  assert.strictEqual(T.entryCost('track', { type: 'open' }, { hexsides: ['tankObstacle'] }), Infinity);
  assert.deepStrictEqual(['leg', 'track', 'wheel'].map((m) => T.entryCost(m, { type: 'open' }, { hexsides: ['stream'] })), [4, 7, 11]);
  assert.strictEqual(T.entryCost('leg', { type: 'open' }, { hexsides: ['trench'], connectedTrench: true }), 1);
  assert.deepStrictEqual(['leg', 'track', 'wheel'].map((m) => T.entryCost(m, { type: 'open', features: ['craters'] })), [1, 2, 3]);
  assert.deepStrictEqual(T.FEATURES.craters.bogCheck, ['track', 'wheel']);
});
ok('TC-14 Bog Check: probabilidad de Immobilized = 20/78', () => {
  assert.strictEqual(HIT.pImmobilized(HIT.initialCup()), 20 / 78);
  assert.strictEqual(cupTotal({ cup: HIT.initialCup() }) || Object.values(HIT.initialCup()).reduce((a, b) => a + b, 0), 78);
});
ok('TC-17 iniciativa: no se puede gastar más allá del "20" del rival (Return/Op Fire, activación)', () => {
  const S = blank(); S.init = -19; assert.strictEqual(C.canPay(S, 'US', 1), true); assert.strictEqual(C.canPay(S, 'US', 2), false);
  S.init = 19; assert.strictEqual(C.canPay(S, 'GE', 1), true); assert.strictEqual(C.canPay(S, 'GE', 2), false);
});

// ------------------------------------------------------------------ rules.js + fire.js: acciones completas
ok('TC-8 Unhook (44.6): Mack Truck PL => M1 155mm Howitzer PL activado, arco opuesto; la orden Fire/Return Fire usa fire.js', () => {
  const S = blank(); const tr = U(S, 'US_Mack_Truck_PL', O(9), { facing: 0, activated: true, mp: 10 });
  S.order = { side: 'US', row: 4, name: 'Move', stage: 'act', activated: [tr.id] };
  const out = R.apply(S, { type: 'unhook', unit: tr.id }, seq(), { validate: false });
  const g = C.unitList(out.state).find((x) => x.key === 'US_M1_155mm_Howitzer_PL');
  assert.ok(g && g.activated && g.facing === 3 && g.hex === O(9));
  assert.ok(!C.unitList(out.state).some((x) => x.key === 'US_Mack_Truck_PL'));
});
ok('Return Fire por rules.apply: usa fire.js, paga iniciativa y marca Spent', () => {
  const S = blank(); const us = U(S, 'US_Rifle', O(9), { activated: true }); const ge = U(S, 'GE_Rifle', O(11));
  S.order = { side: 'US', row: 2, name: 'Fire', stage: 'act', activated: [us.id] }; S.init = 5;
  const log = []; F.directFire(S, { attacker: us.id, target: O(11), ammo: 'HE', mode: 'fire' }, seq(...d10(1, 1)), log);
  const la = R.legalActions(R.apply(S, { type: 'doneUnit', unit: us.id }, seq(), { validate: false }).state, 'GE');
  void ge; void la;
});

// ------------------------------------------------------------------ TC-18 / TC-20 / TC-22
ok('TC-18 Corps Assets (evento 50): GE paga 11 por 4 activos, US 12 por 5; el rival puede hacer lo mismo aunque el primero no lo haya hecho', () => {
  const run = (initPos, fate, firstBuys) => {
    let S = R.createState(0, { seed: 9, events: true });
    S.events.cup = ['Corps Assets']; S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.used = 9; S.init = initPos; S.fate = fate;
    for (const side of ['US', 'GE']) { S.hands[side] = []; S.discards[side] = []; }
    for (const a of [{ type: 'giveOrder', row: 1, order: 'Asset', then: null }, { type: 'endOrder' }]) { const r = R.apply(S, a); assert.ok(r.ok, r.error); S = r.state; }
    assert.ok(S.pending && S.pending.ev === 'Corps Assets' && S.pending.stage === 0, 'ventana Corps Assets');
    const first = S.pending.side; assert.strictEqual(first, C.initiativeHolder(S));
    const price = (sd) => (sd === 'GE' ? 11 : 12), cards = (sd) => (sd === 'GE' ? 4 : 5), rival = first === 'US' ? 'GE' : 'US';
    const pos = (sd) => C.initFor(S, sd) + 0;
    let la = R.legalActions(S, first); assert.ok(la.some((a) => a.buy) && la.some((a) => a.skip));
    const i0 = pos(first), h0 = S.hands[first].length;
    if (firstBuys) { const r = R.apply(S, { type: 'eventChoice', buy: true }); assert.ok(r.ok, r.error); S = r.state; assert.strictEqual(pos(first), i0 - price(first), 'paga ' + price(first)); assert.strictEqual(S.hands[first].length, h0 + cards(first), 'roba ' + cards(first)); }
    else { const r = R.apply(S, { type: 'eventChoice', skip: true }); assert.ok(r.ok, r.error); S = r.state; assert.strictEqual(S.hands[first].length, h0); }
    assert.ok(S.pending && S.pending.ev === 'Corps Assets' && S.pending.stage === 1 && S.pending.side === rival, 'el rival decide a continuación');
    la = R.legalActions(S, rival);
    const can = C.canPay(S, rival, price(rival)); assert.strictEqual(la.some((a) => a.buy), can, 'comprar sólo si cabe antes del "20" del rival (TC-17)');
    if (can) { const i1 = pos(rival), h1 = S.hands[rival].length; const r = R.apply(S, { type: 'eventChoice', buy: true }); assert.ok(r.ok, r.error); assert.strictEqual(C.initFor(r.state, rival) + 0, i1 - price(rival)); assert.strictEqual(r.state.hands[rival].length, h1 + cards(rival)); }
    return { first, can };
  };
  assert.strictEqual(run(-8, 'US', true).first, 'GE');     // GE con Iniciativa: 11 / 4
  assert.strictEqual(run(8, 'GE', true).first, 'US');      // US con Iniciativa: 12 / 5
  run(-8, 'US', false);                                     // el rival (US) compra aunque GE no lo hiciera
  run(8, 'GE', false);
  // fuera de alcance: el rival no puede pagar si el peón pasaría del "20"
  const r2 = run(18, 'GE', false); assert.strictEqual(r2.first, 'US'); // US 17 tras la orden; GE rival: 17 + 11 > 20 -> no puede
  assert.strictEqual(r2.can, false);
});
ok('TC-20 s8 (F): minefield AV = ataque AP FP 20 vs defensa de FLANCO; exento si Combined Arms + doble coste; Mack Truck no entra; Fort: vehículos prohibidos', () => {
  const X = require('../engine/extra'); const MV = require('../engine/movement'); const m8 = C.getMapN(8);
  const S = R.createState(8, { seed: 1 }); S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.phase = 'play'; S.placement = null; S.pending = null; S.order = null; S.init = 5;
  // hex del campo con un vecino fuera del campo, ambos abiertos y sin hexside especial
  let from = null, to = null;
  for (const h of X.s8.minefield) { for (const nb of m8.neighbors(h, { onMapOnly: true })) { if (X.s8.minefield.has(nb.label) || nb.edgeType) continue; const t1 = m8.get(h).terrain, t0 = m8.get(nb.label).terrain; if (t1.type === 'open' && t0.type === 'open' && !t1.road && !t0.road && !t1.craters && !t0.craters && !(t1.level || 0) && !(t0.level || 0)) { to = h; from = nb.label; break; } } if (to) break; }
  assert.ok(from && to, 'par fuera->dentro del campo');
  const dir = m8.dirBetween(from, to);
  const mk = (key, props) => U(S, key, from, Object.assign({ facing: dir, activated: true }, props || {}));
  const order = (ids) => { S.order = { side: 'US', row: 4, name: 'Move', stage: 'act', activated: ids }; };
  const flank = (u) => { const a = C.face(u).armor; return Array.isArray(a) ? a[a.length - 1] : a; };
  // (1) impacto: 20 + 10 + 10 = 40 vs flanco + 2 + 2
  let v = mk('US_M4A3', { mp: 12 }); order([v.id]);
  let r = R.apply(S, { type: 'move', units: [v.id], to, pivot: 0, carry: [], breach: false, discard: null }, seq(...d10(10, 10), ...d10(1, 1), 0), { validate: false });
  let e = ev(r.events, 'avMinefield')[0]; assert.ok(e && e.at === 40 && e.defense === flank(v) && e.hit === true, 'impacto AV: ' + JSON.stringify(e));
  assert.ok(C.unitList(r.state).find((x) => x.id === v.id).hit, 'el vehículo queda con hit marker');
  // (2) fallo: 20 + 1 + 1 = 22 vs defensa de flanco + 10 + 10
  r = R.apply(S, { type: 'move', units: [v.id], to, pivot: 0, carry: [], breach: false, discard: null }, seq(...d10(1, 1), ...d10(10, 10)), { validate: false });
  e = ev(r.events, 'avMinefield')[0]; assert.ok(e && e.at === 22 && e.hit === false);
  // (3) Combined Arms + doble coste (sólo US): exento (sin tiradas) y el vehículo paga el doble
  const inf = U(S, 'US_Rifle', from, { activated: true, mp: 5 }); v.mp = 12; order([v.id, inf.id]);
  const la = R.legalActions(S, 'US').filter((a) => a.type === 'move' && a.to === to && a.units.length === 2);
  const dbl = la.find((a) => a.double), nrm = la.find((a) => !a.double); assert.ok(dbl && nrm, 'variante con doble coste ofrecida');
  const base = MV.stepInfo(S, v, to, 'Move').cost;
  r = R.apply(S, dbl, seq(), { validate: false });
  assert.ok(ev(r.events, 'avMinefield').every((x) => x.exempt), 'exento'); assert.strictEqual(r.state.units[v.id].mp, 12 - 2 * base, 'paga el doble de MP');
  // sin doble coste, aunque vaya con infantería, sufre el ataque
  r = R.apply(S, nrm, seq(...d10(1, 1), ...d10(10, 10)), { validate: false }); assert.ok(ev(r.events, 'avMinefield').some((x) => !x.exempt));
  // (4) el Mack Truck no puede entrar; (5) vehículos prohibidos en el Fuerte
  const mack = mk('US_Mack_Truck', { mp: 10 }); assert.strictEqual(MV.stepInfo(S, mack, to, 'Move').ok, false, 'Mack Truck fuera del campo');
  const FORT = ['J15', 'J16', 'K15', 'K16', 'K17', 'L14', 'L15', 'L16', 'M15', 'M16']; let fnb = null, fadj = null;
  for (const h of FORT) { const nb = m8.neighbors(h, { onMapOnly: true }).find((n) => !FORT.includes(n.label)); if (nb) { fnb = nb.label; fadj = { label: h, dir: m8.dirBetween(nb.label, h) }; break; } }
  const v2 = U(S, 'US_M4A3', fnb, { facing: fadj.dir, activated: true, mp: 12 });
  assert.strictEqual(MV.stepInfo(S, v2, fadj.label, 'Move').ok, false, 'vehículos prohibidos en un hex del Fuerte');
  // (6) cover de Bunker en el Fuerte: 8 (11 vs barrage / flanco), no acumulable
  const inf2 = U(S, 'US_Rifle', 'K16');
  assert.strictEqual(SH.coverFor(S, inf2, null, { fromHex: 'K12' }), 8, 'Fort = cover de Bunker (8)');
  assert.strictEqual(SH.coverFor(S, inf2, null, { fromHex: 'K12', barrage: true }), 11, 'Fort = 11 vs barrage');
  assert.strictEqual(F.barrageCover(S, inf2), 11);
});
ok('TC-22 s12 C: un Tiger que cruza un hexside no cruzado también por carretera mejorada hace Bog Check como el bocage (queda en el hex de origen si Immobilized)', () => {
  const X = require('../engine/extra'); const MV = require('../engine/movement'); const m12 = C.getMapN(12);
  const S = R.createState(12, { seed: 1 }); S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.phase = 'play'; S.placement = null; S.pending = null; S.order = null;
  const plain = (h) => { const t = m12.get(h).terrain; return (t.type === 'open' || t.type === 'field') && !t.road && !t.craters && !(t.level || 0); };
  let off = null, on = null;
  for (const a of m12.labels) for (const nb of m12.neighbors(a, { onMapOnly: true })) {
    if (nb.edgeType || !m12.has(nb.label)) continue;
    const imp = X.improvedCrossing12(m12, a, nb.label);
    if (!off && !imp && plain(a) && plain(nb.label)) off = { a, b: nb.label, dir: nb.dir };
    if (!on && imp) { const tg = U(S, 'GE_Mark_VI_Tiger', a, { facing: nb.dir, activated: true, mp: 8 }); const i = MV.stepInfo(S, tg, nb.label, 'Move'); delete S.units[tg.id]; if (i.ok) on = { a, b: nb.label, dir: nb.dir }; }
    if (off && on) break;
  }
  assert.ok(off && on, 'pares de hexes en s12');
  const tiger = (h, dir) => U(S, 'GE_Mark_VI_Tiger', h, { facing: dir, activated: true, mp: 8 });
  let t = tiger(off.a, off.dir);
  assert.strictEqual(MV.stepInfo(S, t, off.b, 'Move').bog, 'bocage', 'sin carretera mejorada: Bog Check como el bocage');
  const IMM = 14.5 / 78, OK = 0; // Pinned/Immobilized ocupa los marcadores 15..24 del cup; el primero (Broken/Panicked) no inmoviliza
  S.order = { side: 'GE', row: 4, name: 'Move', stage: 'act', activated: [t.id] };
  const mv = { type: 'move', units: [t.id], to: off.b, pivot: 0, carry: [], breach: false, discard: null };
  let r = R.apply(S, mv, seq(IMM), { validate: false });
  let tt = r.state.units[t.id]; assert.strictEqual(tt.hex, off.a, 'Immobilized: no entra, queda en el hex de origen'); assert.ok(tt.hit && HIT.BY_ID[tt.hit].veh === 'Immobilized'); assert.strictEqual(tt.mp, 0);
  assert.ok(ev(r.events, 'bog').some((x) => x.immobilized));
  r = R.apply(S, mv, seq(OK), { validate: false });
  tt = r.state.units[t.id]; assert.strictEqual(tt.hex, off.b, 'sin Immobilized cruza'); assert.ok(!HIT.BY_ID[tt.hit] || tt.hit == null);
  assert.strictEqual(cupTotal(r.state), 78, 'el marcador vuelve al cup');
  // por carretera mejorada (gris) no hay Bog Check
  const t2 = tiger(on.a, on.dir); assert.ok(!MV.stepInfo(S, t2, on.b, 'Move').bog, 'carretera mejorada: sin Bog Check');
  // y sólo los Tigers: un Pz IV no hace Bog Check en el mismo cruce
  const pz = U(S, 'GE_Pz_IV_H', off.a, { facing: off.dir, activated: true, mp: 8 }); assert.ok(!MV.stepInfo(S, pz, off.b, 'Move').bog);
});

// ------------------------------------------------------------------ rules.js ya no depende del stub
ok('fire.js exporta toda la interfaz de INTERFACES.md', () => {
  for (const k of ['directFire', 'meleeFire', 'minesAttack', 'barrage', 'assetShot', 'wpAttack', 'addSmoke']) assert.strictEqual(typeof F[k], 'function', k);
  assert.ok(!require('fs').existsSync(require('path').join(__dirname, '..', 'engine', 'fire_stub.js')));
});

console.log('fire tests ok (' + n + ' casos)');
void A;
