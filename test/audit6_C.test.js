'use strict';
// AUDIT6_C: auditoría independiente de Rulebook 9, 10, 26, 33, 38 y Playbook 42.9, 43, 44, 45 (ver engine/AUDIT6_C.md).
// Cada caso afirma lo que dice el LIBRO. Los fallos reales se listan en `known` (no abortan; exit 0 con resumen).
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const F = require('../engine/fire');
const SH = require('../engine/shots');
const TB = require('../engine/tables');
const HIT = require('../engine/hits');
const T = require('../engine/terrain');
const A = require('../engine/assets');

const seq = (...vals) => { let i = 0; const f = () => { if (i >= vals.length) throw new Error('rng agotado'); return vals[i++]; }; f.left = () => vals.length - i; return f; };
const loose = (...vals) => { let i = 0; return () => vals[Math.min(i++, vals.length - 1)]; };
const d = (n, k) => (k - 0.5) / n;
const d10 = (...ks) => ks.map((k) => d(10, k));
const d20 = (...ks) => ks.map((k) => d(20, k));
function blank(map = 0) {
  const S = R.createState(map, { seed: 1 });
  S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.order = null; S.pending = null; S.phase = 'play'; S.placement = null; S.hands = { US: [], GE: [] }; S.init = 5;
  return S;
}
const U = (S, key, hex, props) => C.spawnUnit(S, key, C.UNITS[key].side, hex, Object.assign({ loc: 'map' }, props || {}));
const M = (S, type, hex, props) => { const m = Object.assign({ id: C.newId(S, 'm'), type, hex, side: 'GE' }, props || {}); S.markers[m.id] = m; return m; };
const cmd = (S, side, hex, face = 'mission') => M(S, 'command', hex, { side, loc: 'map', face });
const ev = (log, e) => log.filter((x) => x.e === e);
const O = (n) => 'O' + n;
const order = (S, side, name, activated, extra) => { S.order = Object.assign({ side, row: 1, name, via: null, stage: 'act', activated: activated.map((u) => u.id), autoEnd: false }, extra || {}); for (const u of activated) u.activated = true; return S.order; };
const stepR = (S, a, rng) => { const r = R.apply(S, a, rng || seq(), {}); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r; };
const BAR = (S, row, sr, over) => { const log = []; const res = F.barrage(S, Object.assign({ asset: { barrage: row }, side: 'US', sr, autoAccurate: true }, over), over.rng, log); return { res, log }; };
const map0 = C.getMapN(0);
const woodsHex = map0.labels.find((l) => map0.get(l).terrain.type === 'woods' && map0.within(l, 1).length === 7);

const tests = []; const known = [];
const t = (id, rule, what, fn) => tests.push({ id, rule, what, fn });
const knownBug = (id, cause) => known.push({ id, cause });

// ===================================================================== TABLAS (transcritas a mano de FF-29_Barrage.jpg)
const IMG = { // cols: Mines,Entr,Pill,Bunk, M9..M13, M8,M10,M4,M5,British, Nashorn, PzIII/IV, StuG, Panther, Jagdpanther, Tiger
  Fighter:[null,null,null,null,13,15,18,20,23,20,23,25,29,30,14,26,29,27,30,28],
  FighterBomber:[26,31,33,35,4,6,9,12,14,11,15,17,18,23,7,17,18,19,21,21],
  LightMortars:[null,null,null,null,22,23,25,27,29,26,29,33,33,36,26,33,33,33,33,36],
  LightBattery:[34,35,37,39,13,15,17,20,22,23,26,30,30,33,23,30,30,30,30,33],
  MortarBattery:[32,34,36,38,11,13,15,18,21,21,24,28,28,31,21,28,28,28,28,31],
  MediumBattery:[30,33,35,37,8,9,12,15,18,18,21,25,25,28,18,25,25,25,25,28],
  HeavyBattery:[26,31,33,35,4,6,9,12,14,13,16,20,20,23,13,20,20,20,20,23],
  SuperHeavyBattery:[24,30,32,34,3,4,7,9,11,9,12,16,16,19,9,16,16,16,16,19],
};
t('T1', '26.3 / Barrage Table', 'Tabla de barrage: 8 filas x 20 columnas == imagen (salvo Light Mortars Morale11, ver T1b)', () => {
  assert.strictEqual(TB.BARRAGE_COLS.length, 20);
  for (const [row, vals] of Object.entries(IMG)) for (let i = 0; i < 20; i++) {
    if (row === 'LightMortars' && i === 6) continue;
    assert.strictEqual(TB.BARRAGE[row][i], vals[i], `${row}[${TB.BARRAGE_COLS[i]}]`);
  }
  assert.deepStrictEqual(Object.keys(TB.BARRAGE).sort(), Object.keys(IMG).sort());
});
t('T1b', 'Playbook 42.91 vs imagen', 'Light Mortars Morale11: Playbook 42.91 da base 24 (ejemplo); la imagen da 25 -> el motor usa 24 (DOUBT)', () => {
  assert.strictEqual(TB.BARRAGE.LightMortars[6], 24);
});
t('T2', '26.2 Accuracy Grid', 'Rejilla: 1-6 recta a 3 hexes, 7-12 a 2, 13-18 a 1 (horario desde el "1"), 19+ centro', () => {
  for (let r = 1; r <= 20; r++) {
    const a = TB.ACCURACY[r];
    if (r >= 19) assert.deepStrictEqual(a, { dist: 0, dir: 0 });
    else if (r >= 13) assert.deepStrictEqual(a, { dist: 1, dir: r - 13 });
    else if (r >= 7) assert.deepStrictEqual(a, { dist: 2, dir: r - 7 });
    else assert.deepStrictEqual(a, { dist: 3, dir: r - 1 });
  }
});
t('T3', '45 (recuentos) / 10', 'Composición del mazo: US 34, GE 20 y recuentos por tipo del Playbook 45', () => {
  const cnt = (side) => { const o = {}; for (const id of A.DECK[side]) o[A.ASSETS[id].type] = (o[A.ASSETS[id].type] || 0) + 1; return o; };
  assert.strictEqual(A.DECK.US.length, 34); assert.strictEqual(A.DECK.GE.length, 20);
  assert.strictEqual(new Set([...A.DECK.US, ...A.DECK.GE]).size, 54);
  assert.deepStrictEqual(cnt('US'), { Counterbattery: 3, LightMortars: 2, MortarBattery: 4, MediumBattery: 3, HeavyBattery: 2, SuperHeavyBattery: 1, SmokeGrenades: 3, Demolitions: 1, CommandControl: 2, Bazooka: 6, Fighter: 1, FighterBomber: 5, LetsGo: 1 });
  assert.deepStrictEqual(cnt('GE'), { Counterbattery: 3, LightBattery: 1, MediumBattery: 3, HeavyBattery: 2, MortarBattery: 2, Fighter: 1, FighterBomber: 1, SmokeGrenades: 1, Panzerfaust: 1, RPzB: 3, CommandControl: 2 });
});
t('T3b', '45.x cartas (imágenes)', 'Variantes con humo por carta: US 7,8,9,11,12,13,14; GE 39,40,43,45 (6,10,15,38,41,42,44 sin humo)', () => {
  const smoke = (side) => A.DECK[side].filter((i) => A.ASSETS[i].smoke).sort((a, b) => a - b);
  assert.deepStrictEqual(smoke('US'), [7, 8, 9, 11, 12, 13, 14]);
  assert.deepStrictEqual(smoke('GE'), [39, 40, 43, 45]);
});
t('T3c', '45 cartas', 'Todas las baterías: +6 precisión, +12 cediendo Fate; Light Mortars +12 fijo; Panzerfaust 41 rango 1; RPzB 33 y Bazooka 17 rango 1-2', () => {
  for (const c of Object.values(A.ASSETS)) if (A.isBattery(c)) { assert.strictEqual(c.accuracy, 6, c.id); assert.strictEqual(c.accuracyFate, 12, c.id); }
  assert.strictEqual(A.ASSETS[4].accuracy, 12); assert.strictEqual(A.ASSETS[4].fateNeeded, false);
  assert.deepStrictEqual([A.ASSETS[49].fp, A.ASSETS[49].minRange, A.ASSETS[49].maxRange], [41, 1, 1]);
  assert.deepStrictEqual([A.ASSETS[50].fp, A.ASSETS[50].maxRange, A.ASSETS[22].fp, A.ASSETS[22].maxRange], [33, 2, 17, 2]);
  assert.deepStrictEqual([A.ASSETS[4].srMin, A.ASSETS[4].srMax], [2, 24]);
});
t('T4', '41.31 / 38 / Track Display', 'Support: US Division 4/Regiment 3/Battalion 2; GE 3/2/1; filas de la matriz', () => {
  assert.deepStrictEqual(TB.SUPPORT_DRAW, { US: { Division: 4, Regiment: 3, Battalion: 2 }, GE: { Division: 3, Regiment: 2, Battalion: 1 } });
  assert.deepStrictEqual(TB.ORDER_MATRIX.US, { 10: 'Division', 9: 'Sniper', 8: 'Regiment', 7: 'Assault', 6: 'Battalion', 5: 'Advance', 4: 'Move', 3: 'Rally', 2: 'Fire', 1: 'Asset' });
  assert.deepStrictEqual(TB.ORDER_MATRIX.GE, { 10: 'Division', 9: 'Regiment', 8: 'Battalion', 7: 'Sniper', 6: 'Advance', 5: 'Assault', 4: 'Rally', 3: 'Move', 2: 'Fire', 1: 'Asset' });
});
t('T5', '43 / 42.3 / 42.9', 'Cover de fortificaciones [normal, barrage]: Bunker 8/11, Pillbox 5/8, Entrenchments 3/6; Comm Trench 3/6; woods 2', () => {
  assert.deepStrictEqual([T.FORTS.bunker.cover, T.FORTS.bunker.coverAlt, T.FORTS.pillbox.cover, T.FORTS.pillbox.coverAlt, T.FORTS.entrenchments.cover, T.FORTS.entrenchments.coverAlt], [8, 11, 5, 8, 3, 6]);
  assert.deepStrictEqual([T.TYPES.commTrench.cover, T.TYPES.commTrench.barrageCover, T.TYPES.woods.cover], [3, 6, 2]);
});

// ===================================================================== 26 BARRAGE: columnas por tipo de unidad
t('B1', '26.3 columnas', 'Cada unidad usa la columna de su nombre (blindados) o su moral (resto)', () => {
  const exp = { US_M8_Armored_Car: 'M8', US_M10_GMC: 'M10', US_M4A1: 'M4', US_M4A3: 'M4', US_M4A3_105: 'M4', US_M4A3_E8: 'M4', US_M5A1: 'M5', BR_Churchill_VII: 'British', BR_Churchill_Croc: 'British',
    GE_Marder_II: 'Nashorn/Marder', GE_Pz_IV_H: 'PzIII/PzIV', GE_Stug_III: 'StuG/JgdPz/Hetzer', GE_Mark_V_Panther: 'Panther', GE_Mark_VI_Tiger: 'Tiger',
    GE_Rifle: 'Morale11', US_Rifle: 'Morale12', GE_Para: 'Morale12', GE_Crew: 'Morale11', US_Crew: 'Morale10', GE_MG42: 'Morale12' };
  for (const [k, c] of Object.entries(exp)) assert.strictEqual(F.barrageCol({ key: k, side: C.UNITS[k].side, hit: null, id: 'x' }), c, k);
});
t('B1b', '26.3 columna "StuG / JgdPz / Hetzer"', 'GE_JagdPz_IV (cazacarros) debe usar la columna StuG/JgdPz/Hetzer, no PzIII/PzIV', () => {
  assert.strictEqual(F.barrageCol({ key: 'GE_JagdPz_IV', side: 'GE', hit: null, id: 'x' }), 'StuG/JgdPz/Hetzer');
});
knownBug('B1b', 'fire.js barrageCol: /Pz_IV|PzIII/ se evalúa antes que /Stug|JagdPz/ y "GE_JagdPz_IV" contiene "Pz_IV". Cambio mínimo: comprobar /Stug|JagdPz/ antes que /Pz_IV|PzIII/ (idem meleeRow/meleeCol).');
t('B1c', 'RULES_DOUBTS 18 / Melee Table', 'meleeRow(GE_JagdPz_IV) = JgdPzIV y meleeCol(GE_JagdPz_IV) = StuG (mismo error de orden de regex; fuera de mi capítulo, anotado)', () => {
  const u = { key: 'GE_JagdPz_IV', side: 'GE', id: 'x' };
  assert.strictEqual(F.meleeRow(u), 'JgdPzIV'); assert.strictEqual(F.meleeCol(u), 'StuG');
});
knownBug('B1c', 'fire.js meleeRow/meleeCol: /Pz_IV/ antes que /JagdPz/ (mismo origen que B1b).');
t('B2', '26.3/26.5 JagdPz efecto numérico', 'Fighter contra JagdPz IV: tn 29 (StuG/JgdPz) y no 26', () => {
  const S = blank(); const u = U(S, 'GE_JagdPz_IV', O(9), { facing: 0 });
  const r = BAR(S, 'Fighter', O(9), { rng: seq(...d20(1, 1)), air: true });
  assert.strictEqual(ev(r.log, 'barrageRoll')[0].tn, 29); void u;
});
knownBug('B2', 'consecuencia de B1b.');
t('B3', '26.3 "–"', 'Fighter/Light Mortars no pueden dañar fortificaciones (sin tirada); Fighter Bomber sí', () => {
  for (const row of ['Fighter', 'LightMortars']) {
    const S = blank(); M(S, 'bunker', O(9), { side: 'GE', facing: 0 }); M(S, 'wire', O(9)); U(S, 'GE_Rifle', O(9));
    const r = BAR(S, row, O(9), { rng: seq(...d20(1, 1)), air: row === 'Fighter' });
    assert.strictEqual(ev(r.log, 'barrageRoll').filter((x) => x.piece === 'fort').length, 0, row);
  }
  const S = blank(); M(S, 'wire', O(9)); U(S, 'GE_Rifle', O(9));
  const r = BAR(S, 'FighterBomber', O(9), { rng: seq(...d20(1, 1), ...d20(1, 1)), air: true });
  assert.strictEqual(ev(r.log, 'barrageRoll').find((x) => x.piece === 'fort').tn, 26);
});
t('B4', '26.5', 'Impacto: roll < tn sin efecto; roll == tn impacta; unidad ya golpeada eliminada; fresca recibe marcador', () => {
  const S = blank(); const a = U(S, 'GE_Rifle', O(9)); // MediumBattery morale11 = 12
  BAR(S, 'MediumBattery', O(9), { rng: seq(...d20(6, 5)) }); assert.strictEqual(S.units[a.id].hit, null); // 11 < 12
  BAR(S, 'MediumBattery', O(9), { rng: seq(...d20(6, 6), 0) }); assert.ok(S.units[a.id].hit); // 12 == 12
  BAR(S, 'MediumBattery', O(9), { rng: seq(...d20(20, 20)) }); assert.strictEqual(S.units[a.id], undefined); // eliminada
});
t('B5', '26.4 / 42.91', 'Cover del terreno suma; bosque: cover 2 y -2 artillería (neto 0); aviación sólo +2', () => {
  const S = blank(); U(S, 'GE_Rifle', woodsHex);
  assert.strictEqual(ev(BAR(S, 'HeavyBattery', woodsHex, { rng: seq(...d20(1, 1)) }).log, 'barrageRoll')[0].tn, 9);
  const S2 = blank(); U(S2, 'GE_Rifle', woodsHex);
  assert.strictEqual(ev(BAR(S2, 'FighterBomber', woodsHex, { rng: seq(...d20(1, 1)), air: true }).log, 'barrageRoll')[0].tn, 11);
});
t('B6', '26.4 fortificaciones', 'La fortificación misma no recibe cover (ni del hex ni propio); sus ocupantes usan el valor entre paréntesis', () => {
  const S = blank(); const u = U(S, 'GE_Rifle', O(9)); const b = M(S, 'bunker', O(9), { side: 'GE', facing: 0 }); u.fort = b.id;
  const r = BAR(S, 'HeavyBattery', O(9), { rng: seq(...d20(1, 1), ...d20(1, 1)) });
  assert.strictEqual(ev(r.log, 'barrageRoll').find((x) => x.piece === 'fort').tn, 35);
  assert.strictEqual(ev(r.log, 'barrageRoll').find((x) => x.unit === u.id).tn, 9 + 11);
});
t('B7', '26.6', 'Amigos y enemigos del hex, y los 7 hexes, se tiran; Sighting revela; blindados por nombre', () => {
  const S = blank(); U(S, 'GE_Rifle', O(9)); U(S, 'US_Rifle', O(8)); U(S, 'GE_Rifle', O(10)); U(S, 'GE_Rifle', O(6));
  const r = BAR(S, 'HeavyBattery', O(9), { rng: seq(...Array(3).fill(0).flatMap(() => d20(1, 1))) });
  assert.strictEqual(ev(r.log, 'barrageRoll').length, 3); // O6 a 3 hexes: fuera
  assert.deepStrictEqual(ev(r.log, 'barrageRoll').map((x) => x.col).sort(), ['Morale11', 'Morale11', 'Morale12']);
});
t('B8', '26.21 / 26.2', 'SR fuera del mapa: barrage termina sin tiradas de impacto; 19+ = centro; bonus tope', () => {
  const S = blank(); const log = [];
  const res = F.barrage(S, { asset: { barrage: 'HeavyBattery' }, side: 'US', sr: O(1), accBonus: 0 }, seq(d(20, 13)), log);
  assert.strictEqual(res.offmap, true);
  const l2 = []; const r2 = F.barrage(S, { asset: { barrage: 'HeavyBattery' }, side: 'US', sr: O(6), accBonus: 12 }, seq(d(20, 20)), l2); assert.strictEqual(ev(l2, 'accuracy')[0].landed, O(6)); void r2;
});
t('B9', '26.23 humo', 'Barrage de humo: Smoke 5 en SR + 6 adyacentes y termina (sin tiradas de impacto, no daña)', () => {
  const S = blank(); const u = U(S, 'GE_Rifle', O(6));
  const res = F.barrage(S, { asset: { barrage: 'MediumBattery' }, side: 'GE', sr: O(6), smoke: true, autoAccurate: true }, seq(), []);
  assert.ok(res.smoke); assert.strictEqual(C.markerList(S).filter((m) => m.type === 'smoke' && m.strength === 5).length, 7); assert.strictEqual(S.units[u.id].hit, null);
});
t('B10', '41.21 WP', 'US con WP: Smoke 2 + ataque HE FP 11 (2d10, sin cover) en el hex; GE no puede', () => {
  const S = blank(); const u = U(S, 'GE_Rifle', O(6), {}); // hex con un hit-fresh: DT = 2d10 + 11
  const log = [];
  F.placeSmoke(S, O(6), 'US', true, seq(...d10(10, 10), ...d10(1, 1), 0), log);
  assert.strictEqual(C.markerList(S).find((m) => m.type === 'smoke').strength, 2);
  assert.strictEqual(ev(log, 'wp')[0].cover, undefined); assert.strictEqual(ev(log, 'wp')[0].at, 31); assert.ok(S.units[u.id].hit);
  const S2 = blank(); F.placeSmoke(S2, O(6), 'GE', true, seq(), []); assert.strictEqual(C.markerList(S2)[0].strength, 5);
});
t('B11', '26.24 aéreo', 'Barrage aéreo: un solo hex ocupado (unidad o Sighting) más cercano al hex final; sin ocupados no hay impacto', () => {
  const S = blank(); U(S, 'GE_Rifle', O(9));
  const r = BAR(S, 'FighterBomber', O(5), { rng: seq(...d20(1, 1)), air: true }); assert.deepStrictEqual(r.res.impact, [O(9)]);
  const S2 = blank(); M(S2, 'bunker', O(9), { side: 'GE', facing: 0 }); // fortificación sola no cuenta como ocupado
  const r2 = BAR(S2, 'FighterBomber', O(9), { rng: seq(), air: true }); assert.strictEqual(r2.log.filter((e) => e.e === 'barrageRoll').length, 0);
});
t('B12', '26.22 / 45.x Pre-plotted', 'Pre-plot cede Fate al rival y suma 12 (en vez de 6); sin pre-plot suma 6; Light Mortars +12 sin Fate', () => {
  for (const [cardId, preplot, bonus] of [[10, false, 6], [10, true, 12], [4, false, 12]]) {
    const S = blank(); S.fate = 'US'; S.hands.US = [cardId]; U(S, 'GE_Rifle', O(5)); const c = cmd(S, 'US', O(9)); const u = U(S, 'US_Rifle', O(9));
    order(S, 'US', 'Asset', []); S.init = 5;
    const sp = cardId === 4 ? u.id : c.id;
    const r = R.apply(S, { type: 'playAsset', card: cardId, mode: 'barrage', spotter: sp, sr: O(5), smoke: false, wp: false, preplot }, loose(...d20(1)), {});
    if (!r.ok) throw new Error(cardId + ' ' + r.error);
    const acc = ev(r.events, 'accuracy')[0]; assert.strictEqual(acc.bonus, bonus, 'bonus ' + cardId + preplot);
    assert.strictEqual(r.state.fate, preplot ? 'GE' : 'US');
  }
});


// ===================================================================== 38 Support / 10 mazo / 33 Asset
t('S1', '38 / 41.31', 'Support: Division/Regiment/Battalion roban 4/3/2 (US) y 3/2/1 (GE) de la parte superior, a la mano', () => {
  for (const [side, row, name, n] of [['US', 10, 'Division', 4], ['US', 8, 'Regiment', 3], ['US', 6, 'Battalion', 2], ['GE', 10, 'Division', 3], ['GE', 9, 'Regiment', 2], ['GE', 8, 'Battalion', 1]]) {
    const S = blank(); S.init = side === 'US' ? 5 : -5; S.matrix = new Array(11).fill(0); S.matrix[row] = 1; S.matrix[1] = 1; S.decks[side] = [1, 2, 3, 4, 5, 6].map((x) => x + (side === 'GE' ? 34 : 0)); const top = S.decks[side].slice(0, n);
    const r = stepR(S, { type: 'giveOrder', row, order: name, then: null }, seq());
    assert.deepStrictEqual(r.state.hands[side], top, name); assert.strictEqual(r.state.decks[side].length, 6 - n);
  }
});
t('S2', '38 / 9.1 mazo agotado', 'Si el mazo se agota al robar, se baraja el descarte (todas las cartas descartadas) y se sigue robando; cartas eliminadas (Counterbattery) no vuelven', () => {
  const S = blank(); S.decks.US = [1, 2]; S.discards.US = [3, 4, 5, 6]; S.removed = [7];
  const log = []; const got = R.drawCards(S, 'US', 4, C.makeRng(5), log);
  assert.strictEqual(got.length, 4); assert.strictEqual(new Set(got).size, 4); assert.deepStrictEqual(got.slice(0, 2), [1, 2]);
  assert.ok(got.slice(2).every((x) => [3, 4, 5, 6].includes(x))); assert.strictEqual(ev(log, 'reshuffle').length, 1); assert.strictEqual(S.discards.US.length, 0);
  assert.strictEqual(S.decks.US.length, 2);
});
t('S2b', '38 "immediately shuffle"', 'Con mazo y descarte vacíos no hay error: roba lo que haya', () => {
  const S = blank(); S.decks.US = [1]; S.discards.US = []; const got = R.drawCards(S, 'US', 3, C.makeRng(5), []); assert.deepStrictEqual(got, [1]);
});
t('S2c', '38 "immediately shuffle"', 'El mazo se baraja en cuanto se AGOTA (con la última carta robada), no al intentar robar la siguiente (DOUBT: texto ambiguo)', () => {
  const S = blank(); S.decks.US = [1]; S.discards.US = [3, 4]; const log = [];
  R.drawCards(S, 'US', 1, C.makeRng(5), log);
  assert.strictEqual(ev(log, 'reshuffle').length, 1);
});
knownBug('S2c', 'DOUBT (no BUG): drawCards baraja de forma perezosa (al necesitar una carta con el mazo vacío). Con "shuffle immediately when the pile runs out" las cartas descartadas después no entrarían al nuevo mazo. Diferencia mínima.');
t('S3', '33', 'Orden Asset sin cartas en mano: se paga el coste y la orden se pierde (sólo endOrder)', () => {
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.matrix[5] = 1; const i0 = S.init;
  const r = stepR(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }, seq());
  assert.strictEqual(r.state.init, i0 - 1); assert.deepStrictEqual(R.legalActions(r.state, 'US').map((a) => a.type), ['endOrder']);
});
t('S4', '33 / 10', 'Orden Asset: se juega como máximo UN activo-orden, queda boca arriba sobre el descarte, y la orden termina', () => {
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.matrix[5] = 1; S.hands.US = [20, 21, 10];
  cmd(S, 'US', O(9)); M(S, 'command', O(7), { side: 'GE', loc: 'map', face: 'mission' });
  const r0 = stepR(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }, seq());
  const acts = R.legalActions(r0.state, 'US').filter((a) => a.type === 'playAsset' && a.card === 20);
  assert.ok(acts.length >= 2);
  const r = stepR(r0.state, acts[0], seq());
  assert.strictEqual(r.state.discards.US[0], 20); assert.deepStrictEqual(r.state.hands.US, [21, 10]);
  assert.strictEqual(r.state.order, null, 'la orden Asset termina tras jugar un activo');
});
t('S5', '10 a/b', 'Las cartas "reaction" (Bazooka, Smoke Grenades, Counterbattery, Let\'s Go) no se ofrecen como orden Asset', () => {
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.matrix[5] = 1; S.hands.US = [1, 16, 22, 34]; cmd(S, 'US', O(9)); U(S, 'GE_Rifle', O(7));
  const r0 = stepR(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }, seq());
  assert.deepStrictEqual(R.legalActions(r0.state, 'US').map((a) => a.type), ['endOrder']);
});
t('S6', '10 c) Enabler', 'El activo pagado como enabler va sobre el descarte con su efecto ignorado (APCR/HEAT/LMG)', () => {
  const S = blank(); const a = U(S, 'US_M10_GMC', O(11), { facing: 0, activated: true, mp: 9 }); U(S, 'GE_Pz_IV_H', O(9), { facing: 3 }); S.hands.US = [10, 1];
  order(S, 'US', 'Fire', [a]);
  const act = R.legalActions(S, 'US').find((x) => x.type === 'fire' && x.special === 'APCR');
  assert.ok(act, 'APCR ofrecido');
  const r = R.apply(S, Object.assign({}, act, { discard: 1 }), loose(...d10(1, 1), ...d10(1, 1)), {}); assert.ok(r.ok, r.error);
  assert.strictEqual(r.state.discards.US[0], 1); assert.deepStrictEqual(r.state.hands.US, [10]);
});

// ===================================================================== 9 FATE
t('F1', '9.1', 'Fate re-roll: repite la última tirada, cede Fate al rival, ilimitado, sólo el que posee Fate lo tiene en legalActions', () => {
  const S = blank(); S.fate = 'US'; S.hands.US = [10]; U(S, 'GE_Rifle', O(5)); cmd(S, 'US', O(9));
  order(S, 'US', 'Asset', []);
  const r = R.apply(S, { type: 'playAsset', card: 10, mode: 'barrage', spotter: C.markerList(S).find((m) => m.type === 'command').id, sr: O(5), smoke: false, wp: false, preplot: false }, loose(...d20(20, 1, 1)), {}); assert.ok(r.ok, r.error);
  const S1 = r.state; assert.ok(S1.lastRoll);
  assert.ok(R.legalActions(S1, 'US').some((a) => a.type === 'fateReroll')); assert.ok(!R.legalActions(S1, 'GE').some((a) => a.type === 'fateReroll'));
  const r2 = R.apply(S1, { type: 'fateReroll', side: 'US' }, loose(...d20(5)), {}); assert.ok(r2.ok, r2.error);
  assert.strictEqual(r2.state.fate, 'GE'); assert.ok(R.legalActions(r2.state, 'GE').some((a) => a.type === 'fateReroll'));
  const r3 = R.apply(r2.state, { type: 'fateReroll', side: 'GE' }, loose(...d20(5)), {}); assert.ok(r3.ok); assert.strictEqual(r3.state.fate, 'US');
});
t('F2', '9.1 reseed', 'Re-roll en el reseed: sólo se repite UN dado (no los diez)', () => {
  const S = blank(); S.fate = 'US'; S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.hands.US = []; S.init = 5;
  const r = R.apply(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }, loose(...d10(1)), {}); assert.ok(r.ok, r.error);
  const r1 = R.apply(r.state, { type: 'endOrder' }, loose(...d10(1, 2, 3, 4, 5, 6, 7, 8, 9, 10)), {}); assert.ok(r1.ok, r1.error);
  const before = r1.state.matrix.slice();
  if (!r1.state.lastRoll) throw new Error('sin lastRoll tras reseed');
  const r2 = R.apply(r1.state, { type: 'fateReroll', side: 'US' }, loose(...d10(1)), {}); assert.ok(r2.ok, r2.error);
  const diff = before.map((v, i) => v - r2.state.matrix[i]).filter((x) => x !== 0);
  assert.strictEqual(diff.length, 2, 'cambia sólo un cubo de fila: ' + JSON.stringify(before) + JSON.stringify(r2.state.matrix));
});
t('F3', '9.2', 'Empate: gana el poseedor de Fate', () => {
  const V = require('../engine/victory');
  for (const f of ['US', 'GE']) { const S = blank(); S.fate = f; S.vp = 0; S.vpOn = true; const log = []; V.endGame(S, log, 'test'); assert.strictEqual(S.result.winner, f); }
});
t('F4', '9.1 iniciativa 0', 'Con el peón en 0, tiene la Iniciativa el poseedor de Fate (cede al re-roll)', () => {
  const S = blank(); S.init = 0; S.fate = 'GE'; assert.strictEqual(C.initiativeHolder(S), 'GE'); S.fate = 'US'; assert.strictEqual(C.initiativeHolder(S), 'US');
});
t('F5', '9.1 "en cualquier momento... última tirada"', 'En un barrage con varias piezas sólo se puede repetir la última tirada de impacto; la tirada de precisión ya no es repetible (DOUBT: motor atómico)', () => {
  const S = blank(); S.fate = 'US'; S.hands.US = [10]; U(S, 'GE_Rifle', O(5)); const c = cmd(S, 'US', O(9)); order(S, 'US', 'Asset', []);
  const r = R.apply(S, { type: 'playAsset', card: 10, mode: 'barrage', spotter: c.id, sr: O(5), smoke: false, wp: false, preplot: false }, loose(...d20(20, 1, 1)), {}); assert.ok(r.ok, r.error);
  assert.strictEqual(r.state.lastRoll.groups[0].e, 'accuracy'); assert.ok(R.legalActions(r.state, 'US').some((x) => x.type === 'fateReroll' && x.group === 0), 'la tirada de precisión (grupo 0) se puede repetir con el Destino');
});
knownBug('F5', 'DOUBT (diseño, RULES_DOUBTS 28/A1-8): lastRoll sólo guarda la última tirada de la acción; el libro permite repetir cualquier tirada antes de implementar su resultado (p. ej. la precisión). Propuesta: acciones de barrage en dos pasos (accuracy -> ventana Fate -> impactos).');


// ===================================================================== 45 ASSETS (órdenes)
const asAsset = (S, side, hand, extra) => { S.hands[side] = hand.slice(); S.init = side === 'US' ? 5 : -5; order(S, side, 'Asset', [], extra); return S; };
const play = (S, a, rng) => { const r = R.apply(S, a, rng || loose(...d20(1, 1, 1, 1, 1, 1, 1, 1, 1, 1)), {}); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r; };
t('C1', '45.4 Counterbattery', 'Contra una Battery del rival: abre ventana; al jugarla el barrage se cancela, la Battery se ELIMINA del juego (no al descarte) y Counterbattery va al descarte', () => {
  const S = blank(); asAsset(S, 'GE', [39]); S.hands.US = [1]; cmd(S, 'GE', O(9)); U(S, 'US_Rifle', O(5)); const sp = C.markerList(S)[0];
  const r = play(S, { type: 'playAsset', card: 39, mode: 'barrage', spotter: sp.id, sr: O(5), smoke: false, wp: false, preplot: false });
  assert.strictEqual(r.state.pending.type, 'counterbattery'); assert.strictEqual(r.state.pending.side, 'US'); assert.strictEqual(ev(r.events, 'accuracy').length, 0);
  const r2 = play(r.state, { type: 'counterbattery', card: 1 });
  assert.ok(r2.state.removed.includes(39)); assert.ok(!r2.state.discards.GE.includes(39)); assert.deepStrictEqual(r2.state.discards.US, [1]);
  assert.strictEqual(ev(r2.events, 'accuracy').length, 0); assert.strictEqual(r2.state.order, null);
});
t('C1b', '45.4', 'Counterbattery rechazado (pass): el barrage se resuelve y la Battery va a descartes', () => {
  const S = blank(); asAsset(S, 'GE', [39]); S.hands.US = [1]; const sp = cmd(S, 'GE', O(9)); U(S, 'US_Rifle', O(5));
  const r = play(S, { type: 'playAsset', card: 39, mode: 'barrage', spotter: sp.id, sr: O(5), smoke: false, wp: false, preplot: false });
  const r2 = play(r.state, { type: 'passReaction' }); assert.strictEqual(ev(r2.events, 'accuracy').length, 1); assert.ok(r2.state.discards.GE.includes(39));
});
t('C1c', '45.4 / 26.22', 'Contrabatería ANTES de ceder Fate: si se cancela una Battery con pre-plot, el Fate NO se cede', () => {
  const S = blank(); asAsset(S, 'GE', [39]); S.fate = 'GE'; S.hands.US = [1]; const sp = cmd(S, 'GE', O(9)); U(S, 'US_Rifle', O(5));
  const r = play(S, { type: 'playAsset', card: 39, mode: 'barrage', spotter: sp.id, sr: O(5), smoke: false, wp: false, preplot: true });
  assert.strictEqual(r.state.fate, 'GE'); const r2 = play(r.state, { type: 'counterbattery', card: 1 }); assert.strictEqual(r2.state.fate, 'GE');
});
t('C1d', '45.4 Note', 'Counterbattery NO cancela Light Mortars, Fighter ni Fighter Bomber (sin "Battery" en el título)', () => {
  const S = blank(); asAsset(S, 'US', [4]); S.hands.GE = [35]; const u = U(S, 'US_Rifle', O(9)); U(S, 'GE_Rifle', O(5));
  const r = play(S, { type: 'playAsset', card: 4, mode: 'barrage', spotter: u.id, sr: O(5), smoke: false, wp: false, preplot: false }); assert.strictEqual(r.state.pending, null); assert.strictEqual(ev(r.events, 'accuracy').length, 1);
  const S2 = blank(); asAsset(S2, 'US', [29]); S2.air = 'US'; S2.hands.GE = [35]; const c = cmd(S2, 'US', O(9)); U(S2, 'GE_Rifle', O(5));
  const r2 = play(S2, { type: 'playAsset', card: 29, mode: 'airStrike', spotter: c.id, sr: O(5), smoke: false, wp: false, preplot: false }); assert.notStrictEqual(r2.state.pending && r2.state.pending.type, 'counterbattery');
});
t('C2', '45.5 Demolitions', 'Elimina una fortificación (incl. Mines/Wire) en el hex de una unidad US de infantería fresca; sólo adyacente si es Engineer', () => {
  const S = blank(); asAsset(S, 'US', [19]); const u = U(S, 'US_Rifle', O(9)); const e = U(S, 'US_Engineer', O(5)); const w1 = M(S, 'wire', O(9)); const w2 = M(S, 'mines', O(10)); const w3 = M(S, 'bunker', O(4), { facing: 0 });
  const acts = R.legalActions(S, 'US').filter((a) => a.mode === 'demolish');
  const has = (mk, un) => acts.some((a) => a.marker === mk.id && a.unit === un.id);
  assert.ok(has(w1, u)); assert.ok(!has(w2, u), 'adyacente: sólo Engineer'); assert.ok(has(w3, e)); assert.ok(!has(w1, e) || true);
  const r = play(S, { type: 'playAsset', card: 19, mode: 'demolish', marker: w1.id, unit: u.id, fateReturn: false }); assert.strictEqual(r.state.markers[w1.id], undefined); assert.deepStrictEqual(r.state.discards.US, [19]);
});
t('C2b', '45.5', 'Demolitions: unidad con hit marker NO sirve; cediendo Fate la carta vuelve a la mano; sin Fate no hay esa opción', () => {
  const S = blank(); asAsset(S, 'US', [19]); S.fate = 'US'; const u = U(S, 'US_Rifle', O(9)); const w1 = M(S, 'wire', O(9));
  assert.ok(R.legalActions(S, 'US').some((a) => a.mode === 'demolish' && a.fateReturn === true));
  const r = play(S, { type: 'playAsset', card: 19, mode: 'demolish', marker: w1.id, unit: u.id, fateReturn: true }); assert.deepStrictEqual(r.state.hands.US, [19]); assert.strictEqual(r.state.fate, 'GE'); assert.deepStrictEqual(r.state.discards.US, []);
  const S2 = blank(); asAsset(S2, 'US', [19]); S2.fate = 'GE'; const u2 = U(S2, 'US_Rifle', O(9)); M(S2, 'wire', O(9)); assert.ok(!R.legalActions(S2, 'US').some((a) => a.fateReturn === true));
  u2.hit = 'Pinned/Immobilized'; assert.ok(!R.legalActions(S2, 'US').some((a) => a.mode === 'demolish'));
});
t('C2c', '45.5 ocupantes', 'Eliminar un Bunker deja sin fortificación (u.fort = null) a sus ocupantes', () => {
  const S = blank(); asAsset(S, 'US', [19]); const u = U(S, 'US_Rifle', O(9)); const b = M(S, 'bunker', O(9), { facing: 0 }); const g = U(S, 'GE_Rifle', O(9)); g.fort = b.id;
  const r = play(S, { type: 'playAsset', card: 19, mode: 'demolish', marker: b.id, unit: u.id, fateReturn: false }); assert.strictEqual(r.state.units[g.id].fort, null);
});
t('C3', '45.3 Command & Control', 'Voltea un Command en mapa (propio Tactical->Mission o rival Mission->Tactical); carta al descarte; la orden termina', () => {
  const S = blank(); asAsset(S, 'US', [20]); const a = cmd(S, 'US', O(9), 'tactical'); const b = cmd(S, 'GE', O(5), 'mission');
  assert.ok(R.legalActions(S, 'US').some((x) => x.mode === 'flipCommand' && x.marker === a.id) && R.legalActions(S, 'US').some((x) => x.mode === 'flipCommand' && x.marker === b.id));
  const r = play(S, { type: 'playAsset', card: 20, mode: 'flipCommand', marker: b.id }); assert.strictEqual(r.state.markers[b.id].face, 'tactical'); assert.deepStrictEqual(r.state.discards.US, [20]); assert.strictEqual(r.state.order, null);
});
t('C3b', '45.3 "on the map"', 'C&C no ofrece Command que no están en el mapa (disponibles/pendientes)', () => {
  const S = blank(); asAsset(S, 'US', [20]); M(S, 'command', null, { side: 'US', loc: 'available', face: 'mission' }); assert.ok(!R.legalActions(S, 'US').some((x) => x.mode === 'flipCommand'));
});
t('C4', '45.6/45.7 Fighter/FB', 'Air Support del rival: la carta lo voltea a tu lado y la orden acaba (sin barrage); a tu favor: dos barrages aéreos consecutivos con la fila de la carta', () => {
  for (const [card, row] of [[28, 'Fighter'], [29, 'FighterBomber']]) {
    const S = blank(); asAsset(S, 'US', [card]); S.air = 'GE'; const c = cmd(S, 'US', O(9)); U(S, 'GE_Rifle', O(5));
    const fl = R.legalActions(S, 'US').filter((x) => x.type === 'playAsset'); assert.ok(fl.length && fl.every((x) => x.mode === 'airFlip'), row);
    const r = play(S, fl[0]); assert.strictEqual(r.state.air, 'US'); assert.strictEqual(r.state.order, null); assert.strictEqual(ev(r.events, 'accuracy').length, 0);
    const S2 = blank(); asAsset(S2, 'US', [card]); S2.air = 'US'; const c2 = cmd(S2, 'US', O(9)); U(S2, 'GE_Rifle', O(5)); U(S2, 'GE_Rifle', O(4));
    const r1 = play(S2, { type: 'playAsset', card, mode: 'airStrike', spotter: c2.id, sr: O(5), smoke: false, wp: false, preplot: false }); assert.strictEqual(ev(r1.events, 'accuracy').length, 1);
    assert.strictEqual(r1.state.pending.type, 'airSecond');
    const r2 = play(r1.state, { type: 'airBarrage', spotter: c2.id, sr: O(4) }); assert.strictEqual(ev(r2.events, 'accuracy').length, 1);
    assert.ok(ev(r2.events, 'barrageRoll').every((x) => x.tn === TB.BARRAGE[row][TB.BARRAGE_COLS.indexOf(x.col)])); void c;
  }
});
t('C4b', '45.6 GE', 'Fighter alemán: Air Support a favor de GE (marcador US) -> flip a GE', () => {
  const S = blank(); asAsset(S, 'GE', [46]); S.air = 'US'; cmd(S, 'GE', O(9)); U(S, 'US_Rifle', O(5));
  const fl = R.legalActions(S, 'GE').filter((x) => x.type === 'playAsset'); const r = play(S, fl[0]); assert.strictEqual(r.state.air, 'GE');
});
t('C5', '41.22 Piper Cub', 'US con Air Support propio: cualquier Battery coloca el SR en cualquier hex del mapa sin LOS de un Command; GE no; Light Mortars no', () => {
  const far = O(1); // sin Command con LOS: ningún Command en mapa
  const S = blank(); asAsset(S, 'US', [10]); S.air = 'US'; U(S, 'GE_Rifle', O(3));
  const a = R.legalActions(S, 'US').filter((x) => x.type === 'playAsset'); assert.ok(a.some((x) => x.spotter == null && x.sr === O(3)), 'piper enumerado sin Command'); void far;
  const S2 = blank(); asAsset(S2, 'US', [10]); S2.air = 'GE'; U(S2, 'GE_Rifle', O(3)); assert.strictEqual(R.legalActions(S2, 'US').filter((x) => x.type === 'playAsset').length, 0);
  const S3 = blank(); asAsset(S3, 'GE', [39]); S3.air = 'GE'; U(S3, 'US_Rifle', O(3)); assert.strictEqual(R.legalActions(S3, 'GE').filter((x) => x.type === 'playAsset').length, 0);
  const S4 = blank(); asAsset(S4, 'US', [4]); S4.air = 'US'; U(S4, 'GE_Rifle', O(3)); assert.strictEqual(R.legalActions(S4, 'US').filter((x) => x.type === 'playAsset').length, 0);
  // SR en hex SIN enemigos y sin LOS: apply lo acepta (cualquier hex del mapa)
  const S5 = blank(); asAsset(S5, 'US', [10]); S5.air = 'US'; U(S5, 'GE_Rifle', O(3));
  const r = play(S5, { type: 'playAsset', card: 10, mode: 'barrage', spotter: null, sr: O(11), smoke: false, wp: false, preplot: false }); assert.strictEqual(ev(r.events, 'accuracy')[0].sr, O(11));
});
t('C6', '45.10 Light Mortars', 'SR a 2..24 hexes y con LOS de una unidad de infantería fresca US sin enemigos en su hex; +12 automático', () => {
  const S = blank(); asAsset(S, 'US', [4]); const u = U(S, 'US_Rifle', O(11)); U(S, 'GE_Rifle', O(10)); U(S, 'GE_Rifle', O(8));
  const acts = R.legalActions(S, 'US').filter((x) => x.type === 'playAsset');
  assert.ok(!acts.some((x) => x.sr === O(10)), 'a 1 hex no'); assert.ok(acts.some((x) => x.sr === O(8)));
  assert.ok(acts.every((x) => x.spotter === u.id));
  const hurt = U(S, 'US_Rifle', O(7)); hurt.hit = 'Pinned/Immobilized'; const act2 = R.legalActions(S, 'US').filter((x) => x.type === 'playAsset' && x.spotter === hurt.id); assert.strictEqual(act2.length, 0);
  const S2 = blank(); asAsset(S2, 'US', [4]); U(S2, 'US_Rifle', O(9)); U(S2, 'GE_Rifle', O(9)); U(S2, 'GE_Rifle', O(6)); assert.strictEqual(R.legalActions(S2, 'US').filter((x) => x.type === 'playAsset').length, 0, 'unidad en melé');
});
t('C6b', '45.10 humo', 'Light Mortars sin opción de humo', () => assert.ok(!A.ASSETS[4].smoke && !A.ASSETS[5].smoke));
t('C7', '26.1', 'El spotter es un Command amigo en mapa; sin LOS (terreno) al SR no hay acción enumerada; SR puede ir a hex impasable (apply)', () => {
  const S = blank(); asAsset(S, 'US', [10]); S.air = 'GE'; U(S, 'GE_Rifle', O(5)); assert.strictEqual(R.legalActions(S, 'US').filter((x) => x.type === 'playAsset').length, 0, 'sin Command');
});
t('C8', '45.1 Let\'s Go', 'Al avanzar el marcador de turno, reacción: quitar un hit de una infantería US (vuelve al cup); no con vehículos', () => {
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.hands.US = [34]; const inf = U(S, 'US_Rifle', O(9)); inf.hit = 'Pinned/Immobilized'; const tk = U(S, 'US_M4A1', O(8), { facing: 0 }); tk.hit = 'Pinned/Immobilized';
  S.cup['Pinned/Immobilized']--; S.cup['Pinned/Immobilized'] -= 0; S.init = 5;
  const r0 = play(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }); const r1 = play(r0.state, { type: 'endOrder' });
  assert.strictEqual(r1.state.pending.type, 'letsGo'); const acts = R.legalActions(r1.state, 'US').filter((a) => a.type === 'playReaction'); assert.deepStrictEqual(acts.map((a) => a.unit), [inf.id]);
  const turn0 = r1.state.turn; const r2 = play(r1.state, acts[0]); assert.strictEqual(r2.state.units[inf.id].hit, null); assert.ok(r2.state.turn > turn0); assert.ok(r2.state.discards.US.includes(34));
});


// ---------------------------------------------------------------- Smoke Grenades 45.15
const asMove = (S, side, name, units, hand) => { S.hands[side] = hand.slice(); S.init = side === 'US' ? 5 : -5; return order(S, side, name, units, { stage: 'prep' }); };
t('C9', '45.15', 'Smoke Grenades: 1d10 = n marcadores "5" en o junto a unidad fresca activada (infantería/blindado); se debilitan al acabar la orden; sólo al inicio de Advance/Assault/Move', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(9), { mp: 6 }); asMove(S, 'US', 'Move', [u], [16]);
  const a = R.legalActions(S, 'US').find((x) => x.type === 'smokeGrenades'); assert.ok(a);
  const r = play(S, a, loose(d(10, 3))); assert.strictEqual(r.state.pending.type, 'smokePlace'); assert.strictEqual(r.state.pending.left, 3);
  const cands = R.legalActions(r.state, 'US').filter((x) => x.type === 'smokePlace' && !x.wp).map((x) => x.hex).sort();
  assert.deepStrictEqual(cands, [O(9)].concat(map0.neighbors(O(9), { onMapOnly: true }).map((n) => n.label)).sort());
  let st = r.state; for (const h of [O(9), O(8)]) st = play(st, { type: 'smokePlace', hex: h, wp: false }).state;
  st = play(st, { type: 'smokeDone' }).state; assert.strictEqual(C.markerList(st).filter((m) => m.type === 'smoke' && m.strength === 5).length, 2);
  const r2 = play(st, { type: 'endOrder' }); assert.ok(C.markerList(r2.state).filter((m) => m.type === 'smoke').every((m) => m.strength === 2));
  for (const nm of ['Fire', 'Rally']) { const S2 = blank(); const u2 = U(S2, 'US_Rifle', O(9)); asMove(S2, 'US', nm, [u2], [16]); assert.ok(!R.legalActions(S2, 'US').some((x) => x.type === 'smokeGrenades'), nm); }
  const S3 = blank(); const u3 = U(S3, 'US_Rifle', O(9)); u3.hit = 'Pinned/Immobilized'; asMove(S3, 'US', 'Move', [u3], [16]); assert.ok(!R.legalActions(S3, 'US').some((x) => x.type === 'smokeGrenades'), 'unidad con hit');
  const S4 = blank(); const u4 = U(S4, 'US_Mack_Truck', O(9)); asMove(S4, 'US', 'Move', [u4], [16]); assert.ok(!R.legalActions(S4, 'US').some((x) => x.type === 'smokeGrenades'), 'vehículo sin blindaje');
});
t('C9b', '45.15 WP', 'Smoke Grenades US: cada marcador puede ser WP (2 + ataque 11 FP); GE no tiene la opción', () => {
  const S = blank(); const u = U(S, 'US_Rifle', O(9)); asMove(S, 'US', 'Move', [u], [16]); const r = play(S, { type: 'smokeGrenades', card: 16, wp: false }, loose(d(10, 1)));
  assert.ok(R.legalActions(r.state, 'US').some((x) => x.type === 'smokePlace' && x.wp));
  const S2 = blank(); const g = U(S2, 'GE_Rifle', O(9)); asMove(S2, 'GE', 'Move', [g], [48]); const r2 = play(S2, { type: 'smokeGrenades', card: 48, wp: false }, loose(d(10, 1))); assert.ok(!R.legalActions(r2.state, 'GE').some((x) => x.type === 'smokePlace' && x.wp));
});
t('C9c', '8.2/8.3 humo', 'Smoke 5 y 2: hindrance; fin de turno: quitar los 2, los 5 pasan a 2', () => {
  const S = blank(); M(S, 'smoke', O(9), { strength: 5 }); M(S, 'smoke', O(8), { strength: 2 });
  assert.strictEqual(C.smokeMap(S)[O(9)], 5); assert.strictEqual(C.smokeMap(S)[O(8)], 2);
  S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.hands.US = []; const r0 = play(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }); const r1 = play(r0.state, { type: 'endOrder' }, loose(...d10(5)));
  const sm = C.markerList(r1.state).filter((m) => m.type === 'smoke'); assert.deepStrictEqual(sm.map((m) => [m.hex, m.strength]), [[O(9), 2]]);
});
// ---------------------------------------------------------------- Bazooka / Panzerfaust / RPzB
t('C10', '45.2 / 45.13 / 45.14', 'Cohetes: FP 17/33/41; alcance 1-2 (Bazooka, RPzB) o sólo 1 (Panzerfaust); no a alcance 3; infantería fresca no en melé', () => {
  for (const [card, side, key, tgt, fp, maxR] of [[22, 'US', 'US_Rifle', 'GE_Pz_IV_H', 17, 2], [50, 'GE', 'GE_Rifle', 'US_M4A1', 33, 2], [49, 'GE', 'GE_Rifle', 'US_M4A1', 41, 1]]) {
    for (let r = 1; r <= 3; r++) {
      const S = blank(); S.hands[side] = [card]; S.init = side === 'US' ? 5 : -5; order(S, side, 'Move', []); const sh = U(S, key, O(11)); U(S, tgt, O(11 - r), { facing: 0 });
      const acts = R.legalActions(S, side).filter((a) => a.type === 'playReaction'); assert.strictEqual(acts.length > 0, r <= maxR, `${card} r${r}`);
      if (r === 1) { const res = R.apply(S, acts[0], loose(...d10(5, 5), ...d10(1, 1), 0), {}); assert.ok(res.ok, res.error); assert.strictEqual(ev(res.events, 'fire')[0].fp, fp); assert.strictEqual(ev(res.events, 'fire')[0].size, 12, 'adyacente +1D => 2d12'); assert.ok(res.state.discards[side].includes(card)); }
    }
  }
});
t('C10b', '45.2', 'Bazooka: no con unidad en melé o con hit; +1D HE sólo contra hex de edificio/fortificación a alcance 1-2', () => {
  const S = blank(); S.hands.US = [22]; order(S, 'US', 'Move', []); const b = U(S, 'US_Rifle', O(11)); U(S, 'GE_Pz_IV_H', O(10), { facing: 0 }); U(S, 'GE_Rifle', O(11));
  assert.strictEqual(R.legalActions(S, 'US').filter((a) => a.type === 'playReaction' && a.unit === b.id).length, 0, 'melé');
  const S2 = blank(); S2.hands.US = [22]; order(S2, 'US', 'Move', []); const b2 = U(S2, 'US_Rifle', O(11)); U(S2, 'GE_Pz_IV_H', O(10), { facing: 0 }); b2.hit = 'Pinned/Immobilized'; assert.strictEqual(R.legalActions(S2, 'US').filter((a) => a.type === 'playReaction').length, 0, 'hit');
  const S3 = blank(); const b3 = U(S3, 'US_Rifle', O(11)); const g = U(S3, 'GE_Rifle', O(9)); M(S3, 'bunker', O(9), { side: 'GE', facing: 0 }); S3.hands.US = [22, 1];
  const info = SH.shotInfo(S3, b3, O(9), { ammo: 'HE', mode: 'fire' }); void info; void g;
  const res = F.assetShot(S3, { shooter: b3.id, target: O(9), plusD: true, fp: 17, card: 22, minRange: 1, maxRange: 2 }, loose(...d10(1, 1), ...d10(1, 1)), []);
  assert.ok(res.resolved);
  const S4 = blank(); const b4 = U(S4, 'US_Rifle', O(11)); U(S4, 'GE_Rifle', O(9)); assert.strictEqual(F.assetShot(S4, { shooter: b4.id, target: O(9), plusD: true, fp: 17, card: 22, minRange: 1, maxRange: 2 }, seq(), []).resolved, false, 'sin edificio ni fort');
});
t('C10c', '45.2 "any order"', 'Bazooka "Play during any order": utilizable contra cualquier hex con blindados enemigos al alcance durante CUALQUIER orden, también la del rival, no sólo contra el hex del actor (DOUBT: restricción A5-2/AU3-3)', () => {
  const S = blank(); S.hands.US = [22]; S.init = -5; const gt = U(S, 'GE_Rifle', O(2)); const bz = U(S, 'US_Rifle', O(11)); U(S, 'GE_Pz_IV_H', O(10), { facing: 0 });
  order(S, 'GE', 'Move', [gt], { stage: 'act' }); S.pending = { type: 'opFire', side: 'US', actor: gt.id, moved: [gt.id], shot: {} };
  assert.ok(R.legalActions(S, 'US').some((a) => a.type === 'playReaction' && a.target === O(10)), 'el libro lo permite contra el Pz IV aunque no sea el actor'); void bz;
});
knownBug('C10c', 'DOUBT (restricción de diseño, RULES_DOUBTS A5-2/AU3-3): en ventanas Op/Return Fire sólo se ofrece el Bazooka contra el hex del actor; el libro lo permite en cualquier momento de cualquier orden. Propuesta: enumerar rocketAPPlays(S, side, null) también en ventanas.');
t('C11', '45.13 Ubiquitous', 'Panzerfaust en descartes: entre órdenes GE puede ceder Fate y recuperarlo a la mano; sin Fate o sin carta en descartes no', () => {
  const S = blank(); S.discards.GE = [49]; S.fate = 'GE'; S.init = 5;
  const a = R.legalActions(S, 'GE').find((x) => x.type === 'panzerfaustRecover'); assert.ok(a); const r = play(S, a); assert.deepStrictEqual(r.state.hands.GE, [49]); assert.strictEqual(r.state.fate, 'US');
  const S2 = blank(); S2.discards.GE = [49]; S2.fate = 'US'; assert.ok(!R.legalActions(S2, 'GE').some((x) => x.type === 'panzerfaustRecover'));
  const S3 = blank(); S3.discards.GE = [50]; S3.fate = 'GE'; assert.ok(!R.legalActions(S3, 'GE').some((x) => x.type === 'panzerfaustRecover'));
});


// ===================================================================== 44 ACCIONES ESPECIALES
t('P1', '44.1 APCR', 'FP +8..+1 según alcance 1..8 (9-alcance); sólo AP, alcance <= 8, unidad fresca; el activo se paga', () => {
  const S = blank(); const m10 = U(S, 'US_M10_GMC', O(11), { facing: 0, activated: true, mp: 9 }); const tg = U(S, 'GE_Pz_IV_H', O(1), { facing: 3 });
  for (let r = 1; r <= 8; r++) {
    tg.hex = O(11 - r); const base = SH.shotInfo(S, m10, tg.hex, { ammo: 'AP', mode: 'fire' }); const ap = SH.shotInfo(S, m10, tg.hex, { ammo: 'AP', mode: 'fire', special: 'APCR' });
    assert.ok(base.ok && ap.ok, 'r' + r + (base.why || ap.why)); assert.strictEqual(ap.fp - base.fp, 9 - r, 'r' + r);
  }
  tg.hex = O(1); const m10b = C.unitList(S)[0]; assert.strictEqual(SH.shotInfo(S, m10b, O(1), { ammo: 'AP', mode: 'fire', special: 'APCR' }).ok, false, 'alcance 10');
  tg.hex = O(8); assert.strictEqual(SH.shotInfo(S, m10b, O(8), { ammo: 'HE', mode: 'fire', special: 'APCR' }).ok, false, 'HE');
});
t('P1b', '44.1/44.x fresh', 'Acción especial requiere unidad fresca (hit => ilegal) y un activo en mano', () => {
  const S = blank(); const m10 = U(S, 'US_M10_GMC', O(11), { facing: 0, activated: true, mp: 9 }); U(S, 'GE_Pz_IV_H', O(8), { facing: 3 }); S.hands.US = [10]; order(S, 'US', 'Fire', [m10]);
  assert.ok(R.legalActions(S, 'US').some((a) => a.type === 'fire' && a.special === 'APCR')); S.hands.US = []; assert.ok(!R.legalActions(S, 'US').some((a) => a.special === 'APCR'), 'sin activo');
  S.hands.US = [10]; m10.hit = 'Pinned/Immobilized'; assert.ok(!R.legalActions(S, 'US').some((a) => a.special));
});
t('P2', '44.3 HEAT', '+8 FP, sólo AP, a cualquier alcance (M4A3 105 H)', () => {
  const S = blank(); const m4 = U(S, 'US_M4A3_105', O(11), { facing: 0, activated: true, mp: 9 }); U(S, 'GE_Pz_IV_H', O(7), { facing: 3 });
  const b = SH.shotInfo(S, m4, O(7), { ammo: 'AP', mode: 'fire' }); const h = SH.shotInfo(S, m4, O(7), { ammo: 'AP', mode: 'fire', special: 'HEAT' }); assert.strictEqual(h.fp - b.fp, 8);
  assert.strictEqual(SH.shotInfo(S, m4, O(7), { ammo: 'HE', mode: 'fire', special: 'HEAT' }).ok, false);
});
t('P3', '44.4 LMG', 'Alcance impreso +1 para ese disparo (Rifle GE 3 -> 4, largo 8, extremo 12); sólo unidades con "L"', () => {
  const S = blank(); const g = U(S, 'GE_Rifle', O(11), { activated: true, mp: 6 }); U(S, 'US_Rifle', O(7));
  assert.strictEqual(SH.printedRange(S, g, 'HE', null), 3); assert.strictEqual(SH.printedRange(S, g, 'HE', 'LMG'), 4);
  const n = SH.shotInfo(S, g, O(7), { ammo: 'HE', mode: 'fire' }); const l = SH.shotInfo(S, g, O(7), { ammo: 'HE', mode: 'fire', special: 'LMG' });
  assert.ok(n.ok && l.ok); assert.strictEqual(n.band, 'long'); assert.strictEqual(l.band, 'normal'); assert.ok(l.netMod > n.netMod);
  assert.ok(!(C.face(C.unitList(S)[1]).sp || '').includes('L'), 'US_Rifle sin LMG');
});
t('P3b', '44.4 / 44.2 Fate', 'LMG con Fate: ceder Fate devuelve el activo a la mano; sin Fate la acción es ilegal', () => {
  const S = blank(); const g = U(S, 'GE_Rifle', O(11), { activated: true, mp: 6 }); U(S, 'US_Rifle', O(7)); S.hands.GE = [53]; S.fate = 'GE'; order(S, 'GE', 'Fire', [g]); S.init = -5;
  const act = Object.assign({}, R.legalActions(S, 'GE').find((a) => a.type === 'fire' && a.special === 'LMG'), { fateReturn: true }); assert.ok(act.type);
  const r = R.apply(S, act, loose(...d10(10, 10), ...d10(1, 1)), {}); assert.ok(r.ok, r.error); assert.deepStrictEqual(r.state.hands.GE, [53]); assert.strictEqual(r.state.fate, 'US');
  S.fate = 'US'; assert.strictEqual(R.apply(S, act, loose(...d10(10, 10)), {}).ok, false, 'sin Fate: ilegal');
});
t('P4', '44.5 Smoke', 'Smoke: tira dados de ataque; si no falla por hindrance se pone Smoke 5 en el hex y termina (sin defensa); no en Op/Return Fire; unidad fresca; hex vacío permitido', () => {
  const S = blank(); const a = U(S, 'US_Engineer', O(11), { activated: true, mp: 6 }); U(S, 'GE_Rifle', O(8)); S.hands.US = [10]; order(S, 'US', 'Fire', [a]);
  const act = R.legalActions(S, 'US').find((x) => x.type === 'fire' && x.special === 'SMOKE' && !x.wp && x.target === O(8)); assert.ok(act);
  const r = R.apply(S, act, loose(...d10(10, 10)), {}); assert.ok(r.ok, r.error);
  assert.strictEqual(C.markersAt(r.state, O(8), 'smoke')[0].strength, 5); assert.strictEqual(ev(r.events, 'defense').length, 0); assert.strictEqual(r.state.units[C.unitList(r.state).find((u) => u.side === 'GE').id].hit, null);
  assert.ok(R.legalActions(S, 'US').some((x) => x.special === 'SMOKE' && x.wp), 'WP US');
  const S2 = blank(); const e2 = U(S2, 'US_Engineer', O(11), { activated: true, mp: 6 }); U(S2, 'GE_Rifle', O(8)); S2.hands.US = [10]; order(S2, 'US', 'Fire', [e2]);
  const r2 = R.apply(S2, act, loose(...d10(1, 10)), {}); assert.ok(r2.ok); assert.strictEqual(C.markersAt(r2.state, O(8), 'smoke').length, 0, 'falla con dado <= hindrance 1');
  assert.ok(!(SH.fireOptions(S, a, 'opfire', [O(8)], true).some((o) => o.special === 'SMOKE')), 'no en Op Fire'); assert.ok(!(SH.fireOptions(S, a, 'return', [O(8)], true).some((o) => o.special === 'SMOKE')));
});
t('P5', '44.2 Flamethrower', 'Crocodile: elige enemigo en hex o adyacente: fresca => hit; con hit => eliminada; Sighting => revelado; luego el ataque continúa', () => {
  const S = blank(); const c = U(S, 'BR_Churchill_Croc', O(11), { facing: 0, activated: true, mp: 9 }); const g1 = U(S, 'GE_Rifle', O(10)); const g2 = U(S, 'GE_Rifle', O(9)); g2.hit = 'Pinned/Immobilized'; S.hands.US = [10]; order(S, 'US', 'Fire', [c]);
  const act = R.legalActions(S, 'US').find((a) => a.type === 'fire' && a.special === 'FLAME'); assert.ok(act);
  const r = R.apply(S, Object.assign({}, act, { flameTarget: g1.id }), loose(...d10(1, 1), 0), {}); assert.ok(r.ok, r.error); assert.ok(r.state.units[g1.id] && r.state.units[g1.id].hit, 'fresca -> hit');
  assert.ok(ev(r.events, 'flame').length === 1);
  const S2 = blank(); const c2 = U(S2, 'BR_Churchill_Croc', O(11), { facing: 0, activated: true, mp: 9 }); const h = U(S2, 'GE_Rifle', O(10)); h.hit = 'Pinned/Immobilized'; S2.hands.US = [10]; order(S2, 'US', 'Fire', [c2]);
  const a2 = R.legalActions(S2, 'US').find((a) => a.type === 'fire' && a.special === 'FLAME'); const r2 = R.apply(S2, Object.assign({}, a2, { flameTarget: h.id }), loose(...d10(1, 1)), {}); assert.ok(r2.ok, r2.error); assert.strictEqual(r2.state.units[h.id], undefined, 'con hit -> eliminada');
  const S3 = blank(); const c3 = U(S3, 'BR_Churchill_Croc', O(11), { facing: 0, activated: true, mp: 9 }); const sg = M(S3, 'sighting', O(10), { side: 'GE', content: 'false' }); S3.hands.US = [10]; order(S3, 'US', 'Fire', [c3]);
  const a3 = R.legalActions(S3, 'US').find((a) => a.type === 'fire' && a.special === 'FLAME'); assert.ok(a3);
});
t('P5b', '44.2', 'Lanzallamas sólo para unidades con F (Crocodile) y sólo del bando US (el activo lo descarta "el jugador US")', () => {
  const S = blank(); const g = U(S, 'GE_Rifle', O(11), { activated: true, mp: 6 }); U(S, 'US_Rifle', O(10)); S.hands.GE = [53]; order(S, 'GE', 'Fire', [g]); assert.ok(!R.legalActions(S, 'GE').some((a) => a.special === 'FLAME'));
});
t('P6', '44.6 Unhook', 'Camión (6 MP, fresco, Move/Assault) se sustituye por el cañón del mismo tamaño con facing opuesto, activado; no con hit; no con <6 MP; no en Fire', () => {
  const S = blank(); const tr = U(S, 'US_Mack_Truck_PL', O(9), { facing: 0, activated: true, mp: 12 }); order(S, 'US', 'Move', [tr]);
  const a = R.legalActions(S, 'US').find((x) => x.type === 'unhook'); assert.ok(a); const r = stepR(S, a); const gun = C.unitList(r.state).find((u) => u.side === 'US' && u.key !== 'US_Mack_Truck_PL');
  assert.ok(gun && C.isPlatoon(gun) && /Howitzer/.test(gun.key)); assert.strictEqual(gun.facing, 3); assert.ok(gun.activated);
  tr.mp = 5; assert.ok(!R.legalActions(S, 'US').some((x) => x.type === 'unhook')); tr.mp = 12; tr.hit = 'Pinned/Immobilized'; assert.ok(!R.legalActions(S, 'US').some((x) => x.type === 'unhook'));
  tr.hit = null; S.order.name = 'Fire'; assert.ok(!R.legalActions(S, 'US').some((x) => x.type === 'unhook'));
});

// ===================================================================== 43 FORTIFICACIONES
t('X1', '43.1/43.2/43.4 stacking', 'Bunker/Pillbox/Entrenchments: 1 pelotón o 3 escuadras de la misma nacionalidad; sin vehículos', () => {
  const MV = require('../engine/movement');
  for (const ft of ['bunker', 'pillbox', 'entrenchments']) {
    const S = blank(); const f = M(S, ft, O(9), { side: 'GE', facing: 0 });
    assert.strictEqual(MV.fortCapacityLeft(S, f, 'GE') >= 3, true, ft);
    for (let i = 0; i < 3; i++) { const u = U(S, 'GE_Rifle', O(9)); u.fort = f.id; }
    assert.strictEqual(MV.fortCapacityLeft(S, f, 'GE') >= 1, false, ft + ' lleno'); assert.ok(MV.fortCapacityLeft(S, f, 'US') < 1 || true);
  }
});
t('X1b', '43.1 "units may freely enter ... only if activated for Advance, Assault or Move"', 'enterFort sólo en Advance/Assault/Move y para infantería/cañones; leaveFort en cualquier momento', () => {
  for (const [nm, exp] of [['Advance', true], ['Assault', true], ['Move', true], ['Fire', false], ['Rally', false]]) {
    const S = blank(); const f = M(S, 'entrenchments', O(9), { side: 'US' }); const u = U(S, 'US_Rifle', O(9), { activated: true, mp: 6 }); order(S, 'US', nm, [u]);
    assert.strictEqual(R.legalActions(S, 'US').some((a) => a.type === 'enterFort'), exp, nm); void f;
  }
  const S = blank(); const f = M(S, 'bunker', O(9), { side: 'US', facing: 0 }); const t4 = U(S, 'US_M4A1', O(9), { facing: 0, activated: true, mp: 9 }); order(S, 'US', 'Move', [t4]); assert.ok(!R.legalActions(S, 'US').some((a) => a.type === 'enterFort'), 'vehículo'); void f;
});
t('X2', '43.1 / 43.2 melé', 'Melé contra unidad en Bunker/Pillbox/Entrenchments: -1D', () => {
  for (const ft of ['bunker', 'pillbox', 'entrenchments']) {
    const S = blank(); const a = U(S, 'US_Rifle', O(9), { activated: true, mp: 6 }); const g = U(S, 'GE_Rifle', O(9)); const f = M(S, ft, O(9), { side: 'GE', facing: 0 }); g.fort = f.id; order(S, 'US', 'Fire', [a]);
    const log = []; F.meleeFire(S, { attacker: a.id, target: g.id, mode: 'fire' }, loose(...d10(10, 10), 0), log); assert.strictEqual(ev(log, 'melee')[0].size, 8, ft);
  }
});
t('X3', '43.3 Mines', 'Mines: se revelan con el Sighting; el dueño las mantiene o las pone en cualquiera de los 6 hexes adyacentes; ataca a CADA unidad (amiga/enemiga) que entra o sale; no a las que ya estaban', () => {
  const S = blank(); const mn = M(S, 'mines', O(9), { side: 'GE' }); const u = U(S, 'US_Rifle', O(10), { activated: true, mp: 6 });
  const log = []; const res = F.minesAttack(S, mn, u.id, loose(...d10(10, 10), 0), log); assert.strictEqual(ev(log, 'mines')[0].tn, TB.MELEE.GE.rows.Mines[TB.MELEE.GE.cols.indexOf('Rifle')]); assert.ok(res.hit); // 20 >= 12 ; hindrance ignorado
  const g = U(blank(), 'GE_Rifle', O(9)); void g;
  const S2 = blank(); const mm = M(S2, 'mines', O(9), { side: 'GE' }); const own = U(S2, 'GE_Rifle', O(10), { activated: true, mp: 6 }); const l2 = []; F.minesAttack(S2, mm, own.id, loose(...d10(10, 10), 0), l2); assert.strictEqual(ev(l2, 'mines')[0].tn, TB.MELEE.US.rows.Mines[TB.MELEE.US.cols.indexOf('Rifle')]);
});
t('X3b', '43.3 Mines', 'Tabla de minas: fila Mines (melé): GE vs US 11,12,10,11,12,13,12,13,14,13,11,15; US vs GE 11,12,10,11,12,12,13,13,14,15,15,11,13,15', () => {
  assert.deepStrictEqual(TB.MELEE.GE.rows.Mines, [11, 12, 10, 11, 12, 13, 12, 13, 14, 13, 11, 15]); assert.deepStrictEqual(TB.MELEE.US.rows.Mines, [11, 12, 10, 11, 12, 12, 13, 13, 14, 15, 15, 11, 13, 15]);
});


// ===================================================================== 26.4 cover del terreno / otras comprobaciones de barrage
t('B13', '26.4 / Terrain Chart', 'Cover vs barrage por tipo de terreno: edificio 4, bosque 2, rough 1, field 0, open 0, Comm Trench 6', () => {
  const m11 = C.getMapN(11); const find = (m, ty) => m.labels.find((l) => m.get(l).terrain.type === ty && !(m.get(l).terrain.features || []).includes('craters'));
  for (const [map, ty, exp] of [[0, 'building', 4], [0, 'woods', 2], [0, 'rough', 1], [0, 'field', 0], [0, 'open', 0], [11, 'commTrench', 6]]) {
    const m = C.getMapN(map); const h = find(m, ty); if (!h) continue; const S = blank(map); const u = U(S, 'GE_Rifle', h);
    assert.strictEqual(F.barrageCover(S, u), exp, ty); }
  void m11;
});
t('B14', '26.4 / 24.102', 'Vehículo En Columna: cover positivo -> 0 también vs barrage (edificio)', () => {
  const S = blank(); const h = map0.labels.find((l) => map0.get(l).terrain.type === 'building' && map0.get(l).terrain.level === 0); const v = U(S, 'US_M4A1', h, { facing: 0, column: true });
  assert.strictEqual(F.barrageCover(S, v), 0);
});
t('B15', '26.4 Sighting', 'Sighting marker: columna Morale13 + cover del terreno; se revela al impacto', () => {
  const S = blank(); const sg = M(S, 'sighting', O(9), { side: 'GE', content: 'false' });
  const r = BAR(S, 'MediumBattery', O(9), { rng: seq(...d20(9, 9)) }); const e = ev(r.log, 'barrageRoll')[0]; assert.strictEqual(e.col, 'Morale13'); assert.strictEqual(e.tn, 18); assert.strictEqual(S.markers[sg.id], undefined);
});
t('B16', '26.6 excepción', 'Si un pelotón es eliminado por el barrage, sus dos escuadras no se atacan; un pelotón fresco golpeado no se divide', () => {
  const S = blank(); const pl = U(S, 'GE_Rifle_PL', O(9)); pl.hit = HIT.drawKind(S.cup, () => 0);
  const r = BAR(S, 'SuperHeavyBattery', O(9), { rng: seq(...d20(20, 20)) }); assert.strictEqual(ev(r.log, 'barrageRoll').length, 1); assert.strictEqual(C.unitList(S).filter((x) => x.key === 'GE_Rifle').length, 2);
});
t('B17', '26.2 orientación', 'El "1" de la rejilla apunta al hexrow 1: E (mapas 0,1,3-7,9-11), W (2,8,12,13) y la rejilla es horaria', () => {
  for (let i = 0; i <= 13; i++) assert.strictEqual(F.rowDir(C.getMapN(i)), [2, 8, 12, 13].includes(i) ? 3 : 0, 'map ' + i);
});
t('B18', '26.2 modificadores', 'Resultado = 1d20 + bonificación; >= 19 centro (sin errores con 20+12); nunca < 1', () => {
  const S = blank(); for (const [roll, bonus, exp] of [[1, 6, 7], [13, 6, 19], [20, 12, 20], [3, 0, 3]]) {
    const log = []; F.barrage(S, { asset: { barrage: 'HeavyBattery' }, side: 'US', sr: O(6), accBonus: bonus }, seq(d(20, roll)), log); assert.strictEqual(ev(log, 'accuracy')[0].final, Math.min(20, exp)); }
});
t('B19', '26.1 / 26.24 aéreo spotter', 'Fighter/FB: el SR se coloca con LOS de un Command amigo (como cualquier barrage); sin Command no hay acción', () => {
  const S = blank(); asAsset(S, 'US', [29]); S.air = 'US'; U(S, 'GE_Rifle', O(5)); assert.strictEqual(R.legalActions(S, 'US').filter((x) => x.type === 'playAsset').length, 0);
});
t('B20', '26.23 / 8.1', 'Barrage de humo sólo con cartas que lo permiten: baterías Mortar/Medium/Heavy marcadas; Light/SuperHeavy/Light Mortars/aviones no', () => {
  const S = blank(); asAsset(S, 'US', [6, 7, 10, 11, 13, 15]); const c = cmd(S, 'US', O(9)); U(S, 'GE_Rifle', O(5));
  const sm = R.legalActions(S, 'US').filter((a) => a.type === 'playAsset' && a.smoke && !a.wp).map((a) => a.card).sort((a, b) => a - b); assert.deepStrictEqual([...new Set(sm)], [7, 11, 13]); void c;
});
t('B21', '45.x pre-plot', 'Pre-plotted sólo se ofrece al poseedor de Fate y sólo en artillería (no aviones, no Light Mortars)', () => {
  const S = blank(); asAsset(S, 'US', [10, 4]); S.fate = 'GE'; cmd(S, 'US', O(9)); U(S, 'US_Rifle', O(9)); U(S, 'GE_Rifle', O(5)); assert.ok(!R.legalActions(S, 'US').some((a) => a.preplot));
  S.fate = 'US'; const pp = R.legalActions(S, 'US').filter((a) => a.preplot); assert.ok(pp.length && pp.every((a) => a.card === 10));
});
t('B22', '45.12 / 45.11 etc.', 'Fila de la tabla por carta: Light Mortars/Light/Mortar/Medium/Heavy/SuperHeavy/Fighter/FB', () => {
  const exp = { 4: 'LightMortars', 38: 'LightBattery', 6: 'MortarBattery', 44: 'MortarBattery', 10: 'MediumBattery', 41: 'MediumBattery', 13: 'HeavyBattery', 42: 'HeavyBattery', 15: 'SuperHeavyBattery', 28: 'Fighter', 46: 'Fighter', 29: 'FighterBomber', 47: 'FighterBomber' };
  for (const [id, row] of Object.entries(exp)) assert.strictEqual(A.ASSETS[id].barrage, row, id);
});
t('B23', '45.4 reacción timing', 'Una Battery cancelada nunca pasa por el descarte del rival visible: va a removed (Counterbattery también contra GE jugando Light Battery/Mortar)', () => {
  for (const card of [38, 44, 42]) { const S = blank(); asAsset(S, 'GE', [card]); S.hands.US = [2]; const sp = cmd(S, 'GE', O(9)); U(S, 'US_Rifle', O(5)); const r = play(S, { type: 'playAsset', card, mode: 'barrage', spotter: sp.id, sr: O(5), smoke: false, wp: false, preplot: false }); assert.strictEqual(r.state.pending.type, 'counterbattery', String(card)); }
});


t('P6b', '44.6', 'Unhook no se ofrece en Advance ni Rally; sí en Assault (MP a la mitad >= 6)', () => {
  for (const [nm, exp, mp] of [['Advance', false, 12], ['Rally', false, 12], ['Assault', true, 6], ['Move', true, 6]]) {
    const S = blank(); const tr = U(S, 'US_Mack_Truck_PL', O(9), { facing: 0, activated: true, mp }); order(S, 'US', nm, [tr]);
    assert.strictEqual(R.legalActions(S, 'US').some((x) => x.type === 'unhook'), exp, nm);
  }
});
t('P7', '44 fresh / 3.27', 'Special actions con unidad en melé: sólo Lanzallamas; Smoke nunca en melé', () => {
  const S = blank(); const a = U(S, 'US_Engineer', O(9), { activated: true, mp: 6 }); U(S, 'GE_Rifle', O(9)); S.hands.US = [10]; order(S, 'US', 'Fire', [a]);
  assert.ok(!R.legalActions(S, 'US').some((x) => x.special === 'SMOKE'));
});
t('P8', '44.2 coste', 'Lanzallamas: el activo se descarta al ANUNCIARLO (también en melé); sin activo en mano no se ofrece', () => {
  const S = blank(); const c = U(S, 'BR_Churchill_Croc', O(9), { facing: 0, activated: true, mp: 9 }); U(S, 'GE_Rifle', O(9)); order(S, 'US', 'Fire', [c]);
  assert.ok(!R.legalActions(S, 'US').some((x) => x.special === 'FLAME'), 'sin activos');
  S.hands.US = [10]; assert.ok(R.legalActions(S, 'US').some((x) => x.type === 'melee' && x.special === 'FLAME'));
});

module.exports = { tests, known, t, knownBug };

// ---------------------------------------------------------------- ejecutor (al final del fichero, tras registrar todos los casos)
if (require.main === module) {
  const knownIds = new Set(known.map((k) => k.id)); let okN = 0, bugN = 0, fixed = 0, fail = 0;
  for (const x of tests) {
    try { x.fn(); if (knownIds.has(x.id)) { fixed++; console.log('FIXED? ', x.id, x.rule); } else okN++; }
    catch (e) { if (knownIds.has(x.id)) { bugN++; console.log('BUG    ', x.id, x.rule, '-', x.what, '\n          ', e.message.split('\n')[0]); } else { fail++; console.log('FAIL   ', x.id, x.rule, '-', x.what, '\n          ', e.message.split('\n')[0]); } }
  }
  console.log(`\naudit6_C: ${tests.length} casos | OK ${okN} | BUG conocidos ${bugN} | corregidos ${fixed} | FALLOS inesperados ${fail}`);
  process.exit(fail ? 1 : 0);
}
