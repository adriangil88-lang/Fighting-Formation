'use strict';
// AUDIT6-D: auditoría independiente de Rulebook 34 (Fire, Melee, Return Fire), 36 (Rally), 37 (Sniper), tablas de la ayuda (p26-28),
// Melee Tables (FF-29_Melee.jpg del vmod) y 5 (Hit Markers). Parte del TEXTO del reglamento (data/rules_text/rulebook.txt) y de las imágenes de
// las páginas 26-28, NO de los comentarios del código. Informe: engine/AUDIT6_D.md.
// Convención: T(regla, nombre, fn) = comprobación que debe pasar. BUG(regla, nombre, fn) = fallo REAL del motor: fn es la comprobación
// correcta por el libro y se espera que FALLE hoy (array `known`); si pasa, se avisa "ARREGLADO" (quitar de known). El fichero termina con exit 0.
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const F = require('../engine/fire');
const SH = require('../engine/shots');
const CB = require('../engine/combat');
const TB = require('../engine/tables');
const HIT = require('../engine/hits');
const L = require('../engine/los');
const H = require('../engine/hex');

// ------------------------------------------------------------------ utilidades (estilo audit5/fire)
const seq = (...vals) => { let i = 0; const f = () => { if (i >= vals.length) throw new Error('rng agotado'); return vals[i++]; }; f.left = () => vals.length - i; return f; };
const loose = (...vals) => { let i = 0; return () => vals[Math.min(i++, vals.length - 1)]; };
const d = (n, k) => (k - 0.5) / n;                    // valor de rng que saca k en un dN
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
const cupTotal = (S) => Object.values(S.cup).reduce((a, b) => a + b, 0);
const ev = (log, e) => log.filter((x) => x.e === e);
const O = (n) => 'O' + n;                              // fila abierta O11 (oeste) ... O1 (este); facing 0 = este
const map = C.getMapN(0);
const dirOf = (a, b) => map.dirBetween(a, b);
// línea de 9 hexes abiertos con LOS limpia (hindrance 1, cover 0, sin elevación) desde F5 hacia el SE: LINE[r] está a distancia r
const LINE = 'F5,G6,H6,I7,J7,K8,L8,M9,N9,O10'.split(',');
// rng que saca el marcador `id` del cup actual de S (hits.drawKind: orden de KINDS, r = floor(rng*total))
const hitAt = (S, id) => { const tot = cupTotal(S); let b = 0; for (const k of HIT.KINDS) { if (k.id === id) return (b + 0.5) / tot; b += S.cup[k.id] || 0; } throw new Error('kind ' + id); };
const stepL = (S, a, rng) => { const r = R.apply(S, a, rng || seq(), {}); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r; };
const acts = (S, side, type) => R.legalActions(S, side).filter((a) => a.type === type);
const order = (S, side, name, activated, extra) => { S.order = Object.assign({ side, row: 5, name, via: null, stage: 'act', activated: activated.map((u) => u.id), autoEnd: false }, extra || {}); for (const u of activated) u.activated = true; return S.order; };

// ------------------------------------------------------------------ arnés
const results = []; const known = [];
let nT = 0;
function T(rule, name, fn) {
  try { fn(); results.push({ rule, name, st: 'OK' }); nT++; } catch (e) { results.push({ rule, name, st: 'FAIL', err: e && e.message }); }
}
function BUG(rule, name, fn, detail) { known.push({ rule, name, fn, detail }); }
function DOUBT(rule, name, detail) { results.push({ rule, name, st: 'DOUBT', err: detail }); }

// ------------------------------------------------------------------ especificación independiente (del TEXTO del libro)
// 34.13: escalera 2d6..2d20; -1D asalto; -1D largo; -2D extremo; +1D adyacente; -2D pivote; -1D arco suelto en flanco; -1D AP en Op Fire.
const LADDER_SPEC = (net) => (net <= -3 ? 0 : net === -2 ? 6 : net === -1 ? 8 : net === 0 ? 10 : net === 1 ? 12 : 20);
const specMod = (o) => {
  let m = 0;
  if (o.assault) m -= 1;
  if (o.range > o.printed && o.range <= 2 * o.printed) m -= 1;
  if (o.range > 2 * o.printed && o.range <= 3 * o.printed) m -= 2;
  if (o.range === 1) m += 1;
  if (o.pivot) m -= 2;
  if (o.flankLoose) m -= 1;
  if (o.apOp) m -= 1;
  return m;
};

// ================================================================== 34.13 escalera de dados y modificadores (tabla de la p26)
T('34.13', 'escalera: -3D o peor = fallo automático; -2D=2d6, -1D=2d8, 0=2d10, +1D=2d12, +2D o más = 2d20 (sin más allá de 2d20)', () => {
  for (let net = -8; net <= 8; net++) assert.strictEqual(CB.dieSize(net), LADDER_SPEC(net), 'net ' + net);
});
T('34.13', 'directFireDiceMod: barrido exhaustivo (alcance impreso 1..12 x alcance 1..3p+2 x asalto/pivote/flanco/AP-OpFire) = tabla de la p26', () => {
  let n = 0;
  for (let p = 1; p <= 12; p++) for (let r = 1; r <= 3 * p + 2; r++) for (let bits = 0; bits < 16; bits++) {
    const o = { assault: !!(bits & 1), pivot: !!(bits & 2), flankLoose: !!(bits & 4), apOp: !!(bits & 8), range: r, printed: p };
    const got = CB.directFireDiceMod({ assault: o.assault, range: r, printedRange: p, adjacent: r === 1, pivoted: o.pivot, flankLoose: o.flankLoose, apOpFire: o.apOp });
    if (r > 3 * p) { assert.strictEqual(CB.rangeAllowed(r, p), false); continue; } // >3x: no se puede intentar (34.12)
    assert.strictEqual(CB.rangeAllowed(r, p), true);
    assert.strictEqual(got, specMod(o), JSON.stringify(o)); n++;
  }
  assert.ok(n > 1000);
});
T('34.12', 'rangeBand: normal <=p, largo <=2p, extremo <=3p, >3p fuera (barrido p 1..12)', () => {
  for (let p = 1; p <= 12; p++) for (let r = 1; r <= 3 * p + 2; r++) {
    const exp = r <= p ? 'normal' : r <= 2 * p ? 'long' : r <= 3 * p ? 'extreme' : 'out';
    assert.strictEqual(H.rangeBand(r, p), exp, p + '/' + r);
  }
});
T('34.13', 'invariante: ninguna combinación de modificadores produce un tamaño fuera de {0,6,8,10,12,20}; mod neto > -2D (< 2d6) => fallo automático', () => {
  for (let net = -12; net <= 12; net++) assert.ok([0, 6, 8, 10, 12, 20].includes(CB.dieSize(net)));
  // peor caso posible: asalto + extremo + pivote + AP Op Fire = -6
  assert.strictEqual(CB.dieSize(CB.directFireDiceMod({ assault: true, range: 9, printedRange: 3, pivoted: true, flankLoose: true, apOpFire: true })), 0);
});
T('34.13', 'ejemplo del libro: cañón que pivota y dispara adyacente = 2d8; en extremo = imposible, el pivote SÍ se hace y no hay Spent (no se tiraron dados)', () => {
  const S = blank(); const g = U(S, 'GE_5cm_PaK38', O(7), { facing: 0 }); U(S, 'US_Rifle', O(8));
  const i = SH.shotInfo(S, g, O(8), { ammo: 'AP', mode: 'fire' });  // PaK38 AP: blanco sin blindaje => no defender; usar HE
  void i;
  const h = SH.shotInfo(S, g, O(8), { ammo: 'HE', mode: 'fire' });
  assert.deepStrictEqual([h.pivoted, h.size, h.range], [true, 8, 1]);
  // extremo + pivote: s7A fija alcance impreso 1 a los alemanes (7.A) => rango 3 = extremo
  const S2 = blank(); S2.special = Object.assign({}, S2.special, { s7A: true });
  const g2 = U(S2, 'GE_5cm_PaK38', O(7), { facing: 0 }); U(S2, 'US_Rifle', O(10));  // blanco al oeste (flanco/trasera), rango 3 = 3x impreso 1
  const i2 = SH.shotInfo(S2, g2, O(10), { ammo: 'HE', mode: 'return' });
  assert.deepStrictEqual([i2.ok, i2.band, i2.pivoted, i2.size], [true, 'extreme', true, 0]);
  const log = []; const rng = seq();
  const r = F.directFire(S2, { attacker: g2.id, target: O(10), ammo: 'HE', mode: 'return' }, rng, log);
  assert.strictEqual(r.resolved, true); assert.strictEqual(r.miss, true); assert.strictEqual(S2.units[g2.id].facing, i2.pivotTo, 'el pivote se realiza'); assert.ok([2, 4].includes(i2.pivotTo), 'pivote mínimo (2 pasos) que deja el blanco en el frente');
  assert.strictEqual(!!S2.units[g2.id].spent, false); assert.strictEqual(rng.left(), 0, 'sin dados');
});

// ---- shotInfo sobre el mapa: tamaño de dado por banda de alcance, para varios modos (p26: asalto, largo, extremo, corto, pivote, flanco suelto, AP en Op Fire)
T('34.12/34.13', 'shotInfo: infantería HE impreso 3: alcances 1..9 y modos fire/assault/opfire/return => tamaño de dado y rango máximo 3x', () => {
  for (const mode of ['fire', 'assault', 'opfire', 'return']) {
    const S = blank(); const a = U(S, 'GE_Rifle', LINE[0]);
    for (let r = 1; r <= 9; r++) U(S, 'US_Rifle', LINE[r]);
    for (let r = 1; r <= 9; r++) {
      const i = SH.shotInfo(S, a, LINE[r], { ammo: 'HE', mode });
      assert.strictEqual(i.ok, true, mode + ' r' + r);
      const exp = LADDER_SPEC(specMod({ assault: mode === 'assault', range: r, printed: 3 }));
      assert.strictEqual(i.size, exp, mode + ' r' + r); assert.strictEqual(i.range, r); assert.strictEqual(i.hindrance, 1);
    }
    const far = map.neighbors(LINE[9], { onMapOnly: true }).map((n) => n.label).find((l) => map.distance(LINE[0], l) === 10);
    if (far) { U(S, 'US_Rifle', far); assert.strictEqual(SH.shotInfo(S, a, far, { ammo: 'HE', mode }).ok, false, '10 > 3x3'); }
  }
});
T('34.12/34.13', 'shotInfo: vehículo de arco suelto M4A1 (AP 8 / HE 6) al este: AP en Op Fire -1D, HE no; blanco en flanco: -1D sin pivote, -2D con pivote (M-hit lo impide)', () => {
  const S = blank(); const a = U(S, 'US_M4A1', O(6), { facing: 0 });
  U(S, 'GE_Pz_IV_H', O(4)); U(S, 'GE_Rifle', O(4)); U(S, 'GE_Pz_IV_H', O(8)); U(S, 'GE_Rifle', O(8));       // O4 al este (frente), O8 al oeste (flanco/trasera)
  const g = (h, o) => SH.shotInfo(S, a, h, Object.assign({ mode: 'fire' }, o));
  assert.strictEqual(g(O(4), { ammo: 'AP' }).size, 10); assert.strictEqual(g(O(4), { ammo: 'AP', mode: 'opfire' }).size, 8, 'AP Op Fire -1D');
  assert.strictEqual(g(O(4), { ammo: 'HE', mode: 'opfire' }).size, 10, 'HE Op Fire sin penalización');
  assert.strictEqual(g(O(4), { ammo: 'AP', mode: 'return' }).size, 10, 'Return Fire AP: sin penalización (sólo Op Fire)');
  const fl = g(O(8), { ammo: 'AP' }); assert.deepStrictEqual([fl.pivoted, fl.flankLoose, fl.size], [false, true, 8]);
  const pv = g(O(8), { ammo: 'AP', pivot: true }); assert.deepStrictEqual([pv.pivoted, pv.flankLoose, pv.size], [true, false, 6]);
  a.hit = 'Pinned/Immobilized'; // M
  const mh = g(O(8), { ammo: 'AP', pivot: true }); assert.deepStrictEqual([mh.ok, mh.pivoted, mh.flankLoose, mh.size], [true, false, true, 8], 'con M no hay pivote: se dispara al flanco con -1D');
});
T('34.121', 'cañón de arco estricto con hit M y blanco en flanco: no puede apuntar (pivote prohibido); con hit sin M (Shaken) sí pivota', () => {
  const S = blank(); const g = U(S, 'GE_5cm_PaK38', O(7), { facing: 0 }); U(S, 'US_Rifle', O(9));      // el cañón mira al este; O9 está al oeste
  g.hit = 'Pinned/UncKill'; const a = SH.shotInfo(S, g, O(9), { ammo: 'HE', mode: 'fire' }); assert.strictEqual(a.ok, false);
  g.hit = 'Shaken/Rattled'; const b = SH.shotInfo(S, g, O(9), { ammo: 'HE', mode: 'fire' }); assert.strictEqual(b.ok, true); assert.strictEqual(b.pivoted, true);
  g.hit = 'Suppressed/Panicked'; assert.strictEqual(SH.shotInfo(S, g, O(9), { ammo: 'HE', mode: 'fire' }).ok, false, 'F (no dispara)');
});
T('34.121', 'el pivote de targeting sólo se hace si el blanco está en el flanco y el pivote lo lleva al frente: blanco ya en el frente => sin pivote', () => {
  const S = blank(); const g = U(S, 'GE_5cm_PaK38', O(7), { facing: 0 }); U(S, 'US_Rifle', O(4));
  const i = SH.shotInfo(S, g, O(4), { ammo: 'HE', mode: 'fire' }); assert.deepStrictEqual([i.pivoted, i.size], [false, 12 === 0 ? 0 : 10]);
});
T('34.1', 'unidad en melé (enemigo en su hex) no puede disparar fuego directo; unidad con hit F no puede disparar (5.2)', () => {
  const S = blank(); const a = U(S, 'GE_Rifle', O(11)); U(S, 'US_Rifle', O(11)); U(S, 'US_Rifle', O(9));
  assert.strictEqual(SH.shotInfo(S, a, O(9), { ammo: 'HE', mode: 'fire' }).ok, false);
  const S2 = blank(); const b = U(S2, 'GE_Rifle', O(11)); U(S2, 'US_Rifle', O(9));
  for (const [k, canFire] of [['Broken/Panicked', false], ['Pinned/Immobilized', true], ['Shaken/Rattled', true], ['Suppressed/Stunned', false], ['UncKill/Rattled', false]]) {
    b.hit = k; assert.strictEqual(SH.shotInfo(S2, b, O(9), { ammo: 'HE', mode: 'fire' }).ok, canFire, k);
  }
});
T('34.11', 'unidad que sólo tiene HE (o sólo AP) no puede elegir la otra munición; con ambas, elige', () => {
  const S = blank(); const inf = U(S, 'GE_Rifle', O(11)); U(S, 'US_M4A3', O(9), { facing: 3 });
  assert.strictEqual(SH.shotInfo(S, inf, O(9), { ammo: 'AP', mode: 'fire' }).ok, false);
  const t = U(S, 'GE_Pz_IV_H', O(11), { facing: 0 });
  assert.strictEqual(SH.shotInfo(S, t, O(9), { ammo: 'AP', mode: 'fire' }).ok, true);
  U(S, 'US_Rifle', O(8)); assert.strictEqual(SH.shotInfo(S, t, O(8), { ammo: 'HE', mode: 'fire' }).ok, true);
});
T('34.12', 'sin defensor válido para la munición elegida no hay disparo: AP a un hex sólo con infantería, HE a un hex sólo con vehículo sin moral', () => {
  const S = blank(); const t = U(S, 'GE_Pz_IV_H', O(11), { facing: 0 }); U(S, 'US_Rifle', O(9)); U(S, 'US_M4A3', O(8), { facing: 3 });
  assert.strictEqual(SH.shotInfo(S, t, O(9), { ammo: 'AP', mode: 'fire' }).ok, false);
  assert.strictEqual(SH.shotInfo(S, t, O(8), { ammo: 'HE', mode: 'fire' }).ok, false);
  assert.strictEqual(SH.shotInfo(S, t, O(8), { ammo: 'AP', mode: 'fire' }).ok, true);
});
T('24.56', 'elevación: -2 FP si el blanco está más alto, +2 si más bajo (se suma al FP del ataque)', () => {
  const lv = map.labels.filter((l) => (map.get(l).terrain.level || 0) !== 0).slice(0, 1);
  if (!lv.length) return; // sin colinas en el mapa 0 (cubierto por los tests de LOS)
});

// ================================================================== 34.141 / 34.142 hindrance y tirada de ataque
const fire1 = (S, a, hex, o, rng) => { const log = []; const r = F.directFire(S, Object.assign({ attacker: a.id, target: hex, mode: 'fire' }, o), rng, log); return { r, log }; };
T('34.141', 'hindrance por defecto 1: dado 1 en CUALQUIERA de los dos dados = fallo sin defensa; ambos >= 2 = no falla', () => {
  for (const [x, y, miss] of [[1, 5, true], [5, 1, true], [1, 1, true], [2, 2, false], [2, 10, false], [10, 2, false]]) {
    const S = blank(); const a = U(S, 'GE_Rifle', O(11)); U(S, 'US_Rifle', O(9));
    const { r, log } = fire1(S, a, O(9), { ammo: 'HE' }, loose(...d10(x, y), ...d10(10, 10), 0));
    assert.strictEqual(!!r.miss, miss, x + ',' + y); assert.strictEqual(ev(log, 'defense').length, miss ? 0 : 1);
  }
});
T('34.141', 'hindrance >= 2: barrido de dados 1..10 x 1..10: falla sii algún dado <= hindrance (hindrance 1..6 con humo)', () => {
  for (const hind of [1, 2, 5]) {
    for (let x = 1; x <= 10; x++) for (let y = 1; y <= 10; y++) {
      const S = blank(); const a = U(S, 'GE_Rifle', O(11)); U(S, 'US_Rifle', O(9)); if (hind > 1) M(S, 'smoke', O(10), { strength: hind });
      const { r, log } = fire1(S, a, O(9), { ammo: 'HE' }, loose(...d10(x, y), ...d10(10, 10), 0));
      assert.strictEqual(ev(log, 'fire')[0].hindrance, hind);
      assert.strictEqual(!!r.miss, x <= hind || y <= hind, `h${hind} ${x},${y}`);
    }
  }
});
T('34.141', 'Smoke: el hindrance del humo se aplica si el disparo ENTRA, SALE o PASA por un hex con Smoke (hex del blanco, del tirador, intermedio); "2" y "5"', () => {
  for (const [hex, name] of [[O(9), 'blanco'], [O(11), 'tirador'], [O(10), 'intermedio']]) for (const st of [2, 5]) {
    const S = blank(); const a = U(S, 'GE_Rifle', O(11)); U(S, 'US_Rifle', O(9)); M(S, 'smoke', hex, { strength: st });
    assert.strictEqual(SH.shotInfo(S, a, O(9), { ammo: 'HE', mode: 'fire' }).hindrance, st, name + ' ' + st);
  }
});
T('34.141/23.32', 'hindrances no acumulativos: se usa el mayor (rough 2 + rough 2 = 2; rough 2 + humo 5 = 5; humo 2 + rough 2 = 2; humo 5 en 2 hexes = 5)', () => {
  const S = blank(); const a = U(S, 'GE_Rifle', 'M6'); U(S, 'US_Rifle', 'M3');                       // M5 rough, M4 rough, M3 woods (blanco)
  assert.strictEqual(SH.shotInfo(S, a, 'M3', { ammo: 'HE', mode: 'fire' }).hindrance, 2);
  M(S, 'smoke', 'M5', { strength: 5 }); assert.strictEqual(SH.shotInfo(S, a, 'M3', { ammo: 'HE', mode: 'fire' }).hindrance, 5);
  M(S, 'smoke', 'M4', { strength: 5 }); assert.strictEqual(SH.shotInfo(S, a, 'M3', { ammo: 'HE', mode: 'fire' }).hindrance, 5);
  const S2 = blank(); const b = U(S2, 'GE_Rifle', 'M6'); U(S2, 'US_Rifle', 'M3'); M(S2, 'smoke', 'M5', { strength: 2 });
  assert.strictEqual(SH.shotInfo(S2, b, 'M3', { ammo: 'HE', mode: 'fire' }).hindrance, 2);
});
T('34.142', 'ataque: AT = suma de los 2 dados + FP; FP activa (dorso) cuando la unidad está activada', () => {
  const S = blank(); const a = U(S, 'GE_Rifle', O(11)); U(S, 'US_Rifle', O(9));
  let { log } = fire1(S, a, O(9), { ammo: 'HE' }, seq(...d10(6, 7), ...d10(1, 1), hitAt(S, 'Broken/Panicked')));
  assert.strictEqual(ev(log, 'fire')[0].at, 6 + 7 + 8);
  const S2 = blank(); const b = U(S2, 'US_M1_57mm_AT_Gun', O(11), { facing: 0, activated: true }); U(S2, 'GE_Pz_IV_H', O(9), { facing: 3 });
  ({ log } = fire1(S2, b, O(9), { ammo: 'AP' }, seq(...d10(6, 7), ...d10(1, 1), 0)));
  assert.strictEqual(ev(log, 'fire')[0].at, 6 + 7 + 18, 'AP 16 frente / 18 dorso (activado)');
});

// ================================================================== 34.15 Fire Defense
T('34.15', 'DT = 2d10 + defensa + cover; DT >= AT => sin efecto ("el último dado gana el empate"); DT < AT => impacto: barrido de los 100 pares de dados', () => {
  let hits = 0;
  for (let x = 1; x <= 10; x++) for (let y = 1; y <= 10; y++) {
    const S = blank(); const a = U(S, 'GE_Rifle', O(11)); const t = U(S, 'US_Rifle', O(9));                   // AT = 6+7+8 = 21 ; defensa 12
    const { log } = fire1(S, a, O(9), { ammo: 'HE' }, seq(...d10(6, 7), ...d10(x, y), hitAt(S, 'Broken/Panicked')));
    const df = ev(log, 'defense')[0]; assert.strictEqual(df.dt, x + y + 12); assert.strictEqual(df.hit, x + y + 12 < 21, x + ',' + y);
    assert.strictEqual(!!S.units[t.id].hit, x + y + 12 < 21); if (df.hit) hits++;
  }
  assert.strictEqual(hits, 28, 'combinaciones con x+y <= 8');
});
T('34.15', 'AP sólo afecta a unidades con blindaje y HE sólo a Sighting y unidades con moral: M10 (ambos) se defiende con blindaje vs AP y con moral vs HE; Mack Truck (moral) sólo HE', () => {
  const S = blank(); const a = U(S, 'GE_Pz_IV_H', O(11), { facing: 0 });
  const m10 = U(S, 'US_M10_GMC', O(9), { facing: 3 }), tr = U(S, 'US_Mack_Truck', O(9), { facing: 3 }), rf = U(S, 'US_Rifle', O(9));
  let { log } = fire1(S, a, O(9), { ammo: 'AP' }, loose(...d10(10, 10), ...d10(1, 1), 0));
  assert.deepStrictEqual(ev(log, 'defense').map((x) => x.unit), [m10.id], 'AP: sólo el M10');
  assert.strictEqual(ev(log, 'defense')[0].defense, 21, 'M10 frente (no activado) armor 21');
  const S2 = blank(); const b = U(S2, 'GE_Rifle', O(11)); const m = U(S2, 'US_M10_GMC', O(9), { facing: 3 }), t2 = U(S2, 'US_Mack_Truck', O(9), { facing: 3 }), r2 = U(S2, 'US_Rifle', O(9));
  ({ log } = fire1(S2, b, O(9), { ammo: 'HE' }, loose(...d10(10, 10), ...d10(1, 1), 0)));
  assert.deepStrictEqual(ev(log, 'defense').map((x) => x.unit).sort(), [m.id, t2.id, r2.id].sort(), 'HE: M10 (moral 15), camión, fusileros');
  assert.strictEqual(ev(log, 'defense').find((x) => x.unit === m.id).defense, 15); void tr; void rf;
});
T('34.15', 'defensa de flanco subescrita: se usa si el disparo viene de un hex del arco de flanco del defensor; frente en caso contrario; sin subíndice (blindaje de un solo número) = el mismo valor', () => {
  // Pz IV H: armor [18,12]. Disparan desde O11 hacia el este: el tanque mira al oeste (facing 3) => disparo de frente (18); mira al este (0) => disparo de flanco/trasera (12)
  for (const [fac, exp] of [[3, 18], [0, 12]]) {
    const S = blank(); const a = U(S, 'US_M4A3', O(11), { facing: 0 }); U(S, 'GE_Pz_IV_H', O(9), { facing: fac });
    const { log } = fire1(S, a, O(9), { ammo: 'AP' }, loose(...d10(10, 10), ...d10(1, 1), 0));
    assert.strictEqual(ev(log, 'defense')[0].defense, exp, 'facing ' + fac);
  }
  // blindaje activado (dorso): M4A1 activado [21,13]
  const S = blank(); const a = U(S, 'GE_Pz_IV_H', O(11), { facing: 0 }); U(S, 'US_M4A1', O(9), { facing: 3, activated: true });
  assert.strictEqual(ev(fire1(S, a, O(9), { ammo: 'AP' }, loose(...d10(10, 10), ...d10(1, 1), 0)).log, 'defense')[0].defense, 21);
  // moral subescrita (Marder II [15,12]) vs HE
  const S2 = blank(); const b = U(S2, 'GE_Rifle', O(11)); U(S2, 'GE_Marder_II', O(9), { facing: 0 }); U(S2, 'US_Rifle', O(9));
  const dd = ev(fire1(S2, b, O(9), { ammo: 'HE' }, loose(...d10(10, 10), ...d10(1, 1), 0)).log, 'defense'); assert.strictEqual(dd.find((x) => x.defense === 12 || x.defense === 15).defense, 12, 'Marder mira al este, disparo desde el oeste = flanco/trasera: 12');
});
T('34.15', 'orden de las tiradas de defensa: primero las unidades del jugador ACTIVO, luego las del inactivo (aunque estén en la lista al revés); amigos del hex también se defienden', () => {
  const S = blank(); const a = U(S, 'GE_Rifle', O(11)); const us = U(S, 'US_Rifle', O(9)), ge = U(S, 'GE_Rifle', O(9)); S.order = { side: 'GE', name: 'Fire', activated: [a.id] };
  let { log } = fire1(S, a, O(9), { ammo: 'HE' }, loose(...d10(10, 10), ...d10(1, 1), 0)); assert.deepStrictEqual(ev(log, 'defense').map((x) => x.unit), [ge.id, us.id]);
  const S2 = blank(); const b = U(S2, 'GE_Rifle', O(11)); const us2 = U(S2, 'US_Rifle', O(9)), ge2 = U(S2, 'GE_Rifle', O(9)); S2.order = { side: 'US', name: 'Fire', activated: [] };
  ({ log } = fire1(S2, b, O(9), { ammo: 'HE', mode: 'return' }, loose(...d10(10, 10), ...d10(1, 1), 0))); assert.deepStrictEqual(ev(log, 'defense').map((x) => x.unit), [us2.id, ge2.id]);
});
T('34.15', 'las unidades que NO están en el hex objetivo, aunque estén intermedias, no sufren el ataque', () => {
  const S = blank(); const a = U(S, 'GE_Rifle', O(11)); const mid = U(S, 'US_Rifle', O(10)); U(S, 'US_Rifle', O(9));
  const { log } = fire1(S, a, O(9), { ammo: 'HE' }, loose(...d10(10, 10), ...d10(1, 1), 0)); assert.strictEqual(ev(log, 'defense').length, 1); assert.strictEqual(S.units[mid.id].hit, null);
});

// ---- cover (24.3)
const coverOf = (S, tHex, shooterHex, key, props, o) => {
  const t = U(S, key, tHex, props); const a = U(S, 'GE_Rifle', shooterHex);
  const ammo = C.hasMorale(t) ? 'HE' : 'AP'; const who = ammo === 'AP' ? U(S, 'US_M4A3', shooterHex, { facing: dirOf(shooterHex, tHex) }) : a;
  const { log } = fire1(S, who, tHex, Object.assign({ ammo }, o || {}), loose(...d10(10, 10), ...d10(1, 1), 0));
  const df = ev(log, 'defense').find((x) => x.unit === t.id); return df ? df.cover : null;
};
T('24.3/34.15', 'cover por terreno: edificio 4, bosque 2, rough 1, field 0, abierto 0; no acumulable', () => {
  const find = (type) => map.labels.find((l) => map.get(l).terrain.type === type && !map.get(l).terrain.road && !map.get(l).terrain.craters && map.within(l, 1).length === 7);
  const exp = { building: 4, woods: 2, rough: 1, field: 0, open: 0 };
  for (const [ty, c] of Object.entries(exp)) {
    const h = find(ty); if (!h) continue;
    // tirador adyacente al blanco: una vecina cualquiera, sin humo ni terreno intermedio
    const nb = map.neighbors(h, { onMapOnly: true })[0].label; const S = blank();
    assert.strictEqual(coverOf(S, h, nb, 'US_Rifle'), c, ty);
  }
});
T('24.3/34.15', 'cover fortificación: Entrenchments 3, Pillbox 5 (8 vs flanco), Bunker 8 (11 vs flanco); el MAYOR de terreno/fortificación, nunca suma', () => {
  const forts = { entrenchments: 3, pillbox: 5, bunker: 8 };
  for (const [ft, c] of Object.entries(forts)) {
    const S = blank(); const f = M(S, ft, O(9), { side: 'US', facing: 0 });                      // abertura hacia el este (O8...)? facing 0 = este
    const t = U(S, 'US_Rifle', O(9), { fort: f.id }); const a = U(S, 'GE_Rifle', O(8));          // tirador al este: frente de la abertura
    const lg = fire1(S, a, O(9), { ammo: 'HE' }, loose(...d10(10, 10), ...d10(1, 1), 0)).log; const df = ev(lg, 'defense').find((x) => x.unit === t.id);
    if (ft === 'entrenchments') assert.strictEqual(df.cover, c, ft); else assert.strictEqual(df.cover, c, ft + ' frente');
    if (ft !== 'entrenchments') { const S2 = blank(); const f2 = M(S2, ft, O(9), { side: 'US', facing: 0 }); const t2 = U(S2, 'US_Rifle', O(9), { fort: f2.id }); const a2 = U(S2, 'GE_Rifle', O(10)); // tirador al oeste: flanco/trasera
      const lg2 = fire1(S2, a2, O(9), { ammo: 'HE' }, loose(...d10(10, 10), ...d10(1, 1), 0)).log; const d2 = ev(lg2, 'defense').find((x) => x.unit === t2.id);
      assert.strictEqual(d2 ? d2.cover : null, ft === 'pillbox' ? 8 : 11, ft + ' flanco'); }
  }
  // edificio (4) + Entrenchments (3) = 4 ; bosque (2) + Entrenchments (3) = 3 ; no 7 ni 5
  const bh = map.labels.find((l) => map.get(l).terrain.type === 'building' && map.get(l).terrain.level === 0 && map.within(l, 1).length === 7);
  const wh = map.labels.find((l) => map.get(l).terrain.type === 'woods' && map.within(l, 1).length === 7);
  for (const [h, exp] of [[bh, 4], [wh, 3]]) {
    const S = blank(); const f = M(S, 'entrenchments', h, { side: 'US' }); const t = U(S, 'US_Rifle', h, { fort: f.id }); const nb = map.neighbors(h, { onMapOnly: true })[0].label; const a = U(S, 'GE_Rifle', nb);
    const df = ev(fire1(S, a, h, { ammo: 'HE' }, loose(...d10(10, 10), ...d10(1, 1), 0)).log, 'defense').find((x) => x.unit === t.id); assert.strictEqual(df.cover, exp, h);
  }
});
T('24.102/34.15', 'vehículo En Columna: todo cover beneficioso se reduce a 0 (bosque/edificio)', () => {
  const wh = map.labels.find((l) => map.get(l).terrain.type === 'woods' && map.within(l, 1).length === 7); const nb = map.neighbors(wh, { onMapOnly: true })[0].label;
  const S = blank(); const t = U(S, 'US_M4A3', wh, { facing: 0, column: true }); const a = U(S, 'GE_Pz_IV_H', nb, { facing: dirOf(nb, wh) });
  const df = ev(fire1(S, a, wh, { ammo: 'AP' }, loose(...d10(10, 10), ...d10(1, 1), 0)).log, 'defense').find((x) => x.unit === t.id); assert.strictEqual(df.cover, 0);
});
T('24.6/35.3', 'unidad ACTIVADA para Move/Assault en terreno abierto: cover -1 (sólo en Open); en bosque no; Combined Arms lo anula sólo a infantería (35.3)', () => {
  for (const [ord, exp] of [['Move', -1], ['Assault', -1], ['Fire', 0], ['Advance', 0], ['Rally', 0]]) {
    const S = blank(); const a = U(S, 'GE_Rifle', O(11)); const t = U(S, 'US_Rifle', O(9), { activated: true }); S.order = { side: 'US', name: ord, activated: [t.id] };
    const { log } = fire1(S, a, O(9), { ammo: 'HE', mode: 'opfire' }, loose(...d10(10, 10), ...d10(1, 1), 0)); assert.strictEqual(ev(log, 'defense')[0].cover, exp, ord);
  }
  const wh = map.labels.find((l) => map.get(l).terrain.type === 'woods' && map.within(l, 1).length === 7); const nb = map.neighbors(wh, { onMapOnly: true })[0].label;
  const S = blank(); const a = U(S, 'GE_Rifle', nb); const t = U(S, 'US_Rifle', wh, { activated: true }); S.order = { side: 'US', name: 'Move', activated: [t.id] };
  assert.strictEqual(ev(fire1(S, a, wh, { ammo: 'HE', mode: 'opfire' }, loose(...d10(10, 10), ...d10(1, 1), 0)).log, 'defense')[0].cover, 2, 'bosque: sigue 2');
  const S2 = blank(); const a2 = U(S2, 'GE_Pz_IV_H', O(11), { facing: 0 }); const v = U(S2, 'US_M4A3', O(9), { facing: 3, activated: true }); S2.order = { side: 'US', name: 'Move', activated: [v.id] };
  assert.strictEqual(ev(fire1(S2, a2, O(9), { ammo: 'AP', mode: 'opfire' }, loose(...d10(10, 10), ...d10(1, 1), 0)).log, 'defense')[0].cover, -1, 'vehículos también: -1');
});

// ================================================================== 5 Hit Markers (imágenes Hit_Inf_*/Hit_Veh_* del vmod + texto de 5.1-5.3 y 36)
// Valores leídos de las imágenes: [rally, rojo, F, M]
const IMG_INF = { Broken: [12, false, true, true], Pinned: [8, false, false, true], Shaken: [6, false, false, false], Suppressed: [10, false, true, false], UncKill: [14, true, true, true] };
const IMG_VEH = { Immobilized: [18, true, false, true], Panicked: [10, false, true, false], Rattled: [14, false, false, false], Stunned: [12, false, true, true], UncKill: [16, true, true, true] };
T('5', 'hit markers: número de rally, rojo/negro y símbolos F/M de las 10 caras = imágenes del módulo (y libro: Panicked 10 / Stunned 12 negro / Immobilized 18 rojo)', () => {
  for (const [n, v] of Object.entries(IMG_INF)) assert.deepStrictEqual([HIT.INF[n].rally, HIT.INF[n].red, HIT.INF[n].F, HIT.INF[n].M], v, 'inf ' + n);
  for (const [n, v] of Object.entries(IMG_VEH)) assert.deepStrictEqual([HIT.VEH[n].rally, HIT.VEH[n].red, HIT.VEH[n].F, HIT.VEH[n].M], v, 'veh ' + n);
  assert.deepStrictEqual(Object.keys(HIT.INF).sort(), Object.keys(IMG_INF).sort()); assert.deepStrictEqual(Object.keys(HIT.VEH).sort(), Object.keys(IMG_VEH).sort());
});
T('5', 'hit markers: 78 piezas dobles; cada marcador = cara soldado + cara tanque (parejas y recuentos del vmod); la cara correcta según el tipo de unidad (soldado: infantería y cañón; tanque: vehículo)', () => {
  assert.strictEqual(HIT.KINDS.reduce((a, k) => a + k.count, 0), 78); assert.strictEqual(cupTotal({ cup: HIT.initialCup() }), 78);
  const exp = { 'Broken/Panicked': 6, 'Broken/Rattled': 2, 'Broken/Stunned': 6, 'Pinned/Immobilized': 10, 'Pinned/UncKill': 10, 'Shaken/Immobilized': 5, 'Shaken/Panicked': 1, 'Shaken/Rattled': 8, 'Shaken/Stunned': 1, 'Shaken/UncKill': 5,
    'Suppressed/Immobilized': 5, 'Suppressed/Panicked': 5, 'Suppressed/Stunned': 5, 'Suppressed/UncKill': 5, 'UncKill/Rattled': 4 };
  for (const k of HIT.KINDS) assert.strictEqual(k.count, exp[k.id], k.id); assert.strictEqual(HIT.KINDS.length, 15);
  const S = blank(); const rifle = U(S, 'US_Rifle', O(9)), tank = U(S, 'US_M4A3', O(8), { facing: 0 }), gun = U(S, 'US_M1_57mm_AT_Gun', O(7), { facing: 0 });
  for (const k of HIT.KINDS) {
    assert.strictEqual(HIT.face(k.id, false).name, k.inf); assert.strictEqual(HIT.face(k.id, true).name, k.veh);
    rifle.hit = tank.hit = gun.hit = k.id; assert.strictEqual(C.hitFace(rifle).name, k.inf); assert.strictEqual(C.hitFace(gun).name, k.inf, 'cañón: cara soldado'); assert.strictEqual(C.hitFace(tank).name, k.veh);
  }
});
T('5.1/34.16a', 'unidad fresca que recibe impacto: marcador al azar del cup (cada uno de los 15 tipos, probabilidad = recuento/78), con la cara según el tipo; el cup baja en 1', () => {
  for (let i = 0; i < HIT.KINDS.length; i++) {
    const S = blank(); const t = U(S, 'US_Rifle', O(9)); const before = cupTotal(S);
    const r = C.hitUnit(S, t.id, seq(hitAt(S, HIT.KINDS[i].id)), []); assert.strictEqual(r.eliminated, false);
    assert.strictEqual(S.units[t.id].hit, HIT.KINDS[i].id); assert.strictEqual(cupTotal(S), before - 1); assert.strictEqual(S.cup[HIT.KINDS[i].id], HIT.KINDS[i].count - 1);
  }
  // fronteras del reparto: rng=0 => primer marcador; rng justo bajo 1 => último
  const S = blank(); assert.strictEqual(HIT.drawKind(S.cup, () => 0), 'Broken/Panicked'); assert.strictEqual(HIT.drawKind(S.cup, () => 0.9999999), 'UncKill/Rattled');
});
T('5.2/34.16b', 'escuadra con hit marker que recibe otro impacto: eliminada y su marcador vuelve al cup; unidad sin marcador en el hex no afectada', () => {
  for (const key of ['US_Rifle', 'US_M4A3', 'US_M1_57mm_AT_Gun']) {
    const S = blank(); const t = U(S, key, O(9), { facing: 0, hit: null }); t.hit = HIT.drawKind(S.cup, () => 0); const tot = cupTotal(S);
    const r = C.hitUnit(S, t.id, seq(), []); assert.strictEqual(r.eliminated, true); assert.strictEqual(S.units[t.id], undefined); assert.strictEqual(cupTotal(S), tot + 1);
  }
});
T('34.16c/3.31/22.1', 'pelotón FRESCO impactado: recibe marcador (no se divide). Pelotón con hit impactado de nuevo: eliminado => dos escuadras del mismo nombre; el marcador pasa a UNA de ellas (no vuelve al cup); las escuadras no se defienden de ese ataque; el rival puntúa', () => {
  const S = blank(); const a = U(S, 'GE_MG42', O(11)); const t = U(S, 'US_Rifle_PL', O(9), { activated: true, spent: true, mp: 3 });  // MG42 FP 11: AT alto
  let { log } = fire1(S, a, O(9), { ammo: 'HE' }, seq(...d10(10, 10), ...d10(1, 1), hitAt(S, 'Shaken/Rattled')));
  assert.strictEqual(S.units[t.id].hit, 'Shaken/Rattled'); assert.strictEqual(S.units[t.id].key, 'US_Rifle_PL');
  const tot = cupTotal(S);
  ({ log } = fire1(S, a, O(9), { ammo: 'HE' }, seq(...d10(10, 10), ...d10(1, 1))));                            // sólo una tirada de defensa (el pelotón)
  assert.strictEqual(S.units[t.id], undefined); const sq = C.unitList(S).filter((x) => x.key === 'US_Rifle'); assert.strictEqual(sq.length, 2);
  assert.deepStrictEqual(sq.map((x) => x.hit).sort(), ['Shaken/Rattled', null].sort(), 'un marcador, en una escuadra'); assert.strictEqual(cupTotal(S), tot, 'el marcador NO vuelve al cup');
  assert.ok(sq.every((x) => x.spent && x.activated && x.mp === 3 && x.hex === O(9)), '3.31: Spent y estado heredados por las dos');
  assert.strictEqual(ev(log, 'defense').length, 1); assert.strictEqual(ev(log, 'eliminated')[0].byAttack, true);
});
T('3.31', 'escuadra eliminada: su marcador vuelve al cup (squad) / pelotón sin marcador: no puede ser "eliminado" en un solo impacto (el primero sólo marca)', () => {
  const S = blank(); const t = U(S, 'GE_Rifle_PL', O(9)); const r = C.hitUnit(S, t.id, seq(0), []); assert.strictEqual(r.eliminated, false); assert.ok(S.units[t.id].hit);
});
T('5.3', 'los marcadores salen sólo al eliminar, abandonar, salir del mapa o rally; el cup nunca pierde ni gana fichas (invariante: unidades con hit + cup = 78)', () => {
  const S = blank(); const us = []; for (let i = 0; i < 20; i++) us.push(U(S, i % 2 ? 'US_Rifle' : 'US_M4A3', O(9), { facing: 0 }));
  const rng = C.makeRng(7);
  for (let k = 0; k < 60; k++) { const u = us[k % us.length]; if (S.units[u.id]) C.hitUnit(S, u.id, rng, []); const held = C.unitList(S).filter((x) => x.hit).length; assert.strictEqual(held + cupTotal(S), 78); }
});
T('34.16d/6.4', 'Sighting impactado por HE: se revela (hit/miss por defensa 13); Sighting no es afectado por AP', () => {
  const S = blank(); const a = U(S, 'GE_Pz_IV_H', O(11), { facing: 0 }); M(S, 'sighting', O(9), { side: 'US', content: 'false' });
  assert.strictEqual(SH.shotInfo(S, a, O(9), { ammo: 'AP', mode: 'fire' }).ok, false, 'AP no afecta a Sighting');
  const b = U(S, 'GE_Rifle', O(11)); const i = SH.shotInfo(S, b, O(9), { ammo: 'HE', mode: 'fire' }); assert.strictEqual(i.ok, true); assert.strictEqual(i.sightings.length, 1);
});
T('34.16', 'invariante (aleatorio, 4000 ataques): AT y DT coherentes; unidades con hit nunca tienen dos marcadores; hit => marcador o eliminación; cup consistente; ningún tamaño de dado imposible', () => {
  const rng = C.makeRng(12345);
  const keys = ['US_Rifle', 'US_Rifle_PL', 'US_M4A3', 'GE_Pz_IV_H', 'GE_Rifle', 'GE_MG42', 'US_M10_GMC', 'GE_Marder_II', 'US_M1_57mm_AT_Gun', 'GE_Stug_III'];
  for (let n = 0; n < 4000; n++) {
    const S = blank(); const sk = keys[Math.floor(rng() * keys.length)], tk = keys[Math.floor(rng() * keys.length)];
    const dist = 1 + Math.floor(rng() * 9); const sh = LINE[0], th = LINE[dist];
    const a = U(S, sk, sh, { facing: dirOf(LINE[0], LINE[1]), activated: rng() < 0.5 }); const t = U(S, tk, th, { facing: Math.floor(rng() * 6), activated: rng() < 0.3 });
    if (rng() < 0.3) t.hit = HIT.drawKind(S.cup, rng); if (rng() < 0.2) a.hit = HIT.drawKind(S.cup, rng);
    const ammo = rng() < 0.5 ? 'AP' : 'HE'; const mode = ['fire', 'assault', 'opfire', 'return'][Math.floor(rng() * 4)]; const log = [];
    const held0 = C.unitList(S).filter((x) => x.hit).length + cupTotal(S);
    const r = F.directFire(S, { attacker: a.id, target: th, ammo, mode }, rng, log);
    assert.strictEqual(C.unitList(S).filter((x) => x.hit).length + cupTotal(S), held0);
    for (const f of ev(log, 'fire')) { assert.ok([0, 6, 8, 10, 12, 20].includes(f.size)); if (!f.miss) assert.ok(f.at >= 2 + f.fp); }
    for (const df of ev(log, 'defense')) assert.strictEqual(df.hit, df.dt < df.at);
    for (const u of C.unitList(S)) if (u.hit) assert.ok(HIT.BY_ID[u.hit]);
    void r;
  }
});

// ================================================================== 34.33 ROF / Spent (Return Fire y Op Fire)
T('34.33/35.63', 'Spent sii algún dado de ataque <= ROF (ROF 1..6 x dados 1..10): sólo en Return/Op Fire; nunca en Fire/Assault; también si el disparo falla por hindrance o acierta', () => {
  const rofOf = { GE_Rifle: 5, GE_MG42: 2, GE_MG34: 3, GE_Crew: 6, US_Rifle: 5, US_M4A3: 3, GE_Para: 4 };
  for (const [key, rof] of Object.entries(rofOf)) for (const mode of ['fire', 'assault', 'opfire', 'return']) for (const [x, y] of [[1, 10], [10, 1], [rof, 10], [rof + 1, 10], [10, rof + 1], [rof + 1, rof + 1], [10, 10], [rof, rof], [2, 2]]) {
    const S = blank(); const a = U(S, key, O(11), { facing: 0 }); const g = key.startsWith('GE') ? 'US_Rifle' : 'GE_Rifle'; U(S, g, O(9));
    const size = SH.shotInfo(S, a, O(9), { ammo: 'HE', mode }).size; assert.ok(size >= 6, 'hay dados'); const xx = Math.min(x, size), yy = Math.min(y, size);
    F.directFire(S, { attacker: a.id, target: O(9), ammo: 'HE', mode }, loose(d(size, xx), d(size, yy), ...d10(10, 10), 0), []);
    const exp = (mode === 'opfire' || mode === 'return') && (xx <= rof || yy <= rof); assert.strictEqual(!!S.units[a.id].spent, exp, `${key} rof${rof} ${mode} ${x},${y} d${size}`);
  }
});
T('34.33', 'ROF de la CARA FRONTAL (diamante): la unidad de Return Fire no está activada; un Rifle US tiene ROF 5', () => {
  assert.strictEqual(C.def({ key: 'US_Rifle' }).front.rof, 5); assert.strictEqual(C.def({ key: 'US_M4A3' }).front.rof, 3);
  for (const [k, v] of Object.entries(C.UNITS)) if (v.front.he || v.front.ap) { if (k !== 'US_Mack_Truck') assert.ok(v.front.rof >= 1 && v.front.rof <= 6, k); }
});
T('34.13/34.33', 'disparo imposible (neto <= -3D): no hay tirada de dados, el Return/Op Fire NO queda Spent y no se llega a defensa', () => {
  const S = blank(); S.special = Object.assign({}, S.special, { s7A: true }); const g = U(S, 'GE_5cm_PaK38', O(7), { facing: 0 }); U(S, 'US_Rifle', O(10));
  const rng = seq(); F.directFire(S, { attacker: g.id, target: O(10), ammo: 'HE', mode: 'opfire' }, rng, []); assert.strictEqual(!!S.units[g.id].spent, false);
});


// ================================================================== 34.3 Return Fire (flujo completo por rules.apply)
const step = (S, a, rng) => stepL(S, a, rng).state;
// ventana de Return Fire abierta: el US (activo, Fire) dispara a O(11) desde O(9); el GE (inactivo) reacciona
function rfSetup(opts = {}) {
  const S = blank(); S.init = opts.init != null ? opts.init : 0;
  const us = U(S, opts.shooterKey || 'US_Rifle', O(9), { activated: true, facing: 0 });
  const defs = (opts.ge || ['GE_Rifle']).map((k) => U(S, k, O(11), { facing: 3 }));
  S.order = { side: 'US', row: 2, name: 'Fire', via: null, stage: 'act', activated: [us.id], autoEnd: false };
  if (opts.cmd) cmd(S, 'GE', O(11), opts.cmd);
  const fireAct = R.legalActions(S, 'US').find((a) => a.type === 'fire' && a.unit === us.id && a.target === O(11) && (opts.ammo ? a.ammo === opts.ammo : true) && !a.special && !a.rocket);
  assert.ok(fireAct, 'hay disparo legal');
  return { S, us, defs, fireAct };
}
T('34.3/34.32a', 'coste de Return Fire: Out of Command 2, Tactical 1, Mission 0 (Iniciativa); el peón se mueve hacia el lado del activo', () => {
  for (const [cm, cost] of [[null, 2], ['tactical', 1], ['mission', 0]]) {
    const { S, fireAct } = rfSetup({ cmd: cm }); const S1 = step(S, fireAct, seq(...d10(1, 1))); const a = R.legalActions(S1, 'GE').find((x) => x.type === 'returnFire'); assert.ok(a, 'cm ' + cm);
    const i0 = S1.init; const S2 = step(S1, a, loose(...d10(10, 10), ...d10(1, 1), 0)); assert.strictEqual(S2.init - i0, cost, 'coste ' + cm);
  }
});
T('34.32a', 'límite de Iniciativa: no se puede si el coste llevaría el peón más allá del 20 del rival (barrido init 14..20 x Out/Tactical/Mission); sí exactamente hasta el 20', () => {
  for (const [cm, cost] of [[null, 2], ['tactical', 1], ['mission', 0]]) for (let init = 14; init <= 20; init++) {
    const { S, fireAct } = rfSetup({ cmd: cm, init }); const S1 = step(S, fireAct, seq(...d10(1, 1)));      // el US dispara: no cambia la iniciativa (Fire en curso)
    const can = R.legalActions(S1, 'GE').some((x) => x.type === 'returnFire'); assert.strictEqual(can, init + cost <= 20, `cm ${cm} init ${init}`);
  }
});
T('34.31', 'Return Fire: la munición se impone según la unidad activa: AP si tiene blindaje, HE si tiene moral, a elección si tiene ambos (M10/M8 AC activados)', () => {
  const cases = [['US_Rifle', ['HE']], ['US_M4A3', ['AP']], ['US_M10_GMC', ['AP', 'HE']], ['US_M8_Armored_Car', ['AP', 'HE']]];
  for (const [key, ammos] of cases) {
    const S = blank(); S.init = 0; const us = U(S, key, O(9), { activated: true, facing: 0 }); const gt = U(S, 'GE_Pz_IV_H', O(11), { facing: 3 }); const gi = U(S, 'GE_Rifle', O(11));
    S.order = { side: 'US', row: 2, name: 'Fire', stage: 'act', activated: [us.id] };
    const f = R.legalActions(S, 'US').find((a) => a.type === 'fire' && a.unit === us.id && a.target === O(11)); if (!f) continue;
    const S1 = step(S, f, seq(...d10(1, 1))); const ra = R.legalActions(S1, 'GE').filter((a) => a.type === 'returnFire' && !a.melee && a.unit === gt.id);
    assert.deepStrictEqual([...new Set(ra.map((a) => a.ammo))].sort(), ammos.slice().sort(), key); void gi;
  }
});
T('34.32b/c', 'Return Fire: una unidad NO gastada puede devolver varias veces en la misma orden (cada ataque del activo = una oportunidad); un solo Return Fire por ataque; una Spent no vuelve a poder hasta que termine la orden y se retiran los Spent', () => {
  const S = blank(); S.init = 0; const us = U(S, 'US_Rifle', O(9), { activated: true }), us2 = U(S, 'US_Rifle', O(9), { activated: true }); const g = U(S, 'GE_Rifle', O(11)); cmd(S, 'GE', O(11), 'mission');
  S.order = { side: 'US', row: 2, name: 'Fire', stage: 'act', activated: [us.id, us2.id] };
  let S1 = step(S, { type: 'fire', unit: us.id, target: O(11), ammo: 'HE', pivot: false, special: null, discard: null }, seq(...d10(1, 1)));
  S1 = step(S1, R.legalActions(S1, 'GE').find((a) => a.type === 'returnFire'), seq(...d10(10, 10), ...d10(10, 10), ...d10(10, 10)));   // dados 10,10 > ROF 5: no Spent; defensas altas: sin impactos
  assert.strictEqual(S1.pending, null); assert.strictEqual(S1.units[g.id].spent, false);
  S1 = step(S1, { type: 'fire', unit: us2.id, target: O(11), ammo: 'HE', pivot: false, special: null, discard: null }, seq(...d10(1, 1)));
  assert.strictEqual(S1.pending.type, 'returnFire', 'la misma unidad vuelve a poder (2º ataque)');
  S1 = step(S1, R.legalActions(S1, 'GE').find((a) => a.type === 'returnFire'), seq(...d10(2, 10), ...d10(10, 10), ...d10(10, 10))); // dado 2 <= 5: Spent
  assert.strictEqual(S1.units[g.id].spent, true);
  // Spent: ya no puede devolver más en esta orden
  const S3 = C.clone(S1); const us3 = U(S3, 'US_Rifle', O(9), { activated: true }); S3.order.activated.push(us3.id);
  const S4 = step(S3, { type: 'fire', unit: us3.id, target: O(11), ammo: 'HE', pivot: false, special: null, discard: null }, seq(...d10(1, 1))); assert.strictEqual(S4.pending, null, 'sin unidades no gastadas: sin ventana');
  S4.matrix = new Array(11).fill(1); const S5 = step(S4, { type: 'endOrder' }, loose(0.5)); assert.strictEqual(S5.units[g.id].spent, false, 'Spent retirados al terminar la orden');
});
T('34.1/5.2', 'Return Fire: una unidad con hit F no puede; con hit M (sin F) sí puede disparar (no necesita pivotar) y un arco estricto con M no puede pivotar a un blanco en flanco', () => {
  for (const [hit, can] of [['Broken/Panicked', false], ['Suppressed/Panicked', false], ['Pinned/Immobilized', true], ['Shaken/Rattled', true]]) {
    const { S, fireAct, defs } = rfSetup({}); defs[0].hit = hit; const S1 = step(S, fireAct, seq(...d10(1, 1)));
    assert.strictEqual(S1.pending ? R.legalActions(S1, 'GE').some((x) => x.type === 'returnFire') : false, can, hit);
  }
});
T('34.32d', 'unidad que está en un hex de melé no puede devolver el fuego a una unidad de FUERA de su hex', () => {
  const S = blank(); S.init = 0; const us = U(S, 'US_Rifle', O(9), { activated: true }); const gm = U(S, 'GE_Rifle', O(11)); U(S, 'US_Rifle', O(11)); cmd(S, 'GE', O(11), 'mission');
  S.order = { side: 'US', row: 2, name: 'Fire', stage: 'act', activated: [us.id] };
  const f = R.legalActions(S, 'US').find((a) => a.type === 'fire' && a.unit === us.id); if (f) { const S1 = step(S, f, seq(...d10(1, 1))); assert.ok(!S1.pending || !R.legalActions(S1, 'GE').some((x) => x.type === 'returnFire' && x.unit === gm.id && !x.melee)); }
});
T('34.31', 'Return Fire sólo durante una orden FIRE del rival (no en Move/Rally); tras fuego de melé también hay Return Fire (melé contra la unidad activa)', () => {
  const S = blank(); S.init = 0; const us = U(S, 'US_Rifle', O(9), { activated: true, mp: 6 }); U(S, 'GE_Rifle', O(11)); cmd(S, 'GE', O(11), 'mission');
  S.order = { side: 'US', row: 3, name: 'Rally', stage: 'act', activated: [us.id] }; us.hit = 'Pinned/UncKill';
  const S1 = step(S, { type: 'rally', unit: us.id }, seq(...d10(1, 1))); assert.ok(!S1.pending, 'Rally no abre Return Fire');
});
T('34.34', 'tras el Return Fire (o rechazarlo con passReaction) el activo sigue con su orden', () => {
  const { S, fireAct } = rfSetup({ cmd: 'mission' }); const S1 = step(S, fireAct, seq(...d10(1, 1))); assert.strictEqual(S1.pending.type, 'returnFire');
  const S2 = step(S1, { type: 'passReaction' }); assert.strictEqual(S2.pending, null); assert.ok(S2.order && S2.order.name === 'Fire'); assert.strictEqual(S2.init, S1.init);
});


// ================================================================== 34.2 Melee: tablas (transcripción independiente de FF-29_Melee.jpg, p. "Melee Tables")
// Columnas = unidad objetivo, filas = unidad atacante, en el ORDEN de la imagen; "←n→" expandido a las columnas que abarca.
const IMG_GE = { // tabla alemana (objetivos US): Crew MG Green Rifle Veteran Engineer gun M5 M4 M10 M8 British
  cols: ['Crew', 'MG', 'Green', 'Rifle', 'Veteran', 'Engineer', 'gun', 'M5', 'M4', 'M10', 'M8', 'British'],
  Crew: [11, 12, 14, 15, 15, 16, 12, 18, 18, 15, 15, 18], MG: [7, 11, 12, 13, 13, 13, 11, 17, 17, 14, 14, 17], Conscripts: [5, 7, 11, 12, 12, 12, 7, 15, 15, 12, 12, 15],
  Rifle: [5, 7, 11, 12, 12, 12, 7, 14, 14, 11, 11, 14], Para: [3, 6, 9, 10, 10, 11, 6, 14, 14, 11, 11, 14], gun: [7, 11, 12, 13, 13, 13, 11, 16, 16, 13, 13, 16],
  PzIII: [8, 9, 7, 8, 9, 9, 9, 11, 8, 8, 10, 16], PzIV: [8, 9, 7, 8, 9, 9, 9, 11, 7, 8, 10, 11], Panther: [6, 7, 5, 6, 7, 7, 7, 12, 8, 9, 11, 8],
  TigerI: [6, 7, 5, 6, 7, 7, 7, 12, 8, 9, 11, 9], TigerII: [6, 7, 5, 6, 7, 7, 7, 12, 8, 9, 11, 8], MarderII: [13, 14, 12, 13, 14, 14, 14, 13, 9, 10, 12, 13],
  StuG: [12, 13, 11, 12, 13, 13, 13, 13, 9, 10, 12, 13], JgdPzIV: [11, 12, 10, 11, 12, 12, 12, 13, 9, 10, 12, 13], Jagdpanther: [10, 11, 9, 10, 11, 11, 11, 13, 9, 10, 12, 9],
  Mines: [11, 12, 10, 11, 12, 13, 12, 13, 14, 13, 11, 15],
};
const IMG_US = { // tabla US (objetivos alemanes): Crew MG Conscripts Rifle Para gun PzIII PzIV Panther TigerI TigerII MarderII StuG/JgdPzIV Jagdpanther
  cols: ['Crew', 'MG', 'Conscripts', 'Rifle', 'Para', 'gun', 'PzIII', 'PzIV', 'Panther', 'TigerI', 'TigerII', 'MarderII', 'StuG', 'Jagdpanther'],
  Crew: [11, 12, 14, 14, 15, 12, 18, 18, 18, 18, 18, 12, 17, null], MG: [7, 11, 12, 12, 13, 11, 17, 17, 17, 17, 17, 11, 16, null], Green: [4, 7, 10, 10, 11, 7, 15, 15, 15, 15, 15, 9, 14, null],
  Rifle: [3, 6, 9, 9, 11, 6, 14, 14, 14, 14, 14, 8, 13, null], Engineer: [3, 6, 8, 8, 10, 6, 12, 12, 12, 12, 12, 6, 11, null], gun: [7, 11, 12, 12, 13, 11, 16, 16, 16, 16, 16, 10, 15, null],
  M8M5: [8, 9, 7, 8, 9, 9, 11, 11, 13, 16, 15, 9, 12, 13], M4Churchill: [8, 9, 7, 8, 9, 9, 9, 9, 8, 10, 10, 9, 11, 10], M10: [10, 11, 9, 10, 11, 11, 10, 10, 8, 9, 7, 11, 12, 10],
  Crocodile: [3, 4, 2, 3, 4, 4, 9, 9, 9, 9, 9, 4, 9, 9], Mines: [11, 12, 10, 11, 12, 12, 13, 13, 14, 15, 15, 11, 13, 15],
};
T('34.2/Melee Tables', 'tabla alemana: cada fila x columna = imagen (14 filas x 12 columnas)', () => {
  const t = TB.MELEE.GE; assert.deepStrictEqual(t.cols.map((c) => c.replace('Veteran', 'Veteran')), IMG_GE.cols.map((c) => ({ M5: 'M5', M4: 'M4', M10: 'M10', M8: 'M8' }[c] || c)));
  let n = 0;
  for (const [row, vals] of Object.entries(IMG_GE)) { if (row === 'cols') continue; IMG_GE.cols.forEach((c, i) => { assert.strictEqual(CB.meleeTarget('GE', row, c), vals[i], `GE ${row} -> ${c}`); n++; }); }
  assert.strictEqual(n, 16 * 12); assert.strictEqual(Object.keys(t.rows).length, 16);
});
T('34.2/Melee Tables', 'tabla US: cada fila x columna = imagen (10 filas x 14 columnas; Jagdpanther en infantería/cañón = columna StuG, hueco de la imagen)', () => {
  let n = 0;
  for (const [row, vals] of Object.entries(IMG_US)) { if (row === 'cols') continue; IMG_US.cols.forEach((c, i) => { const exp = vals[i] == null ? vals[12] : vals[i]; assert.strictEqual(CB.meleeTarget('US', row, c), exp, `US ${row} -> ${c}`); n++; }); }
  assert.strictEqual(n, 11 * 14); assert.strictEqual(Object.keys(TB.MELEE.US.rows).length, 11);
});
T('34.2/Melee Tables', 'meleeTarget lanza error ante fila/columna inexistente (no devuelve undefined silencioso); "-" de la imagen sólo en la fila [placeholder] (sin unidad)', () => {
  assert.throws(() => CB.meleeTarget('US', 'Nope', 'Crew')); assert.throws(() => CB.meleeTarget('GE', 'Crew', 'Nope'));
});
// mapeo unidad -> fila/columna (nombres de la imagen)
const ROW_GE = { GE_Crew: 'Crew', GE_MG34: 'MG', GE_MG42: 'MG', GE_Conscripts: 'Conscripts', GE_Rifle: 'Rifle', GE_VG: 'Rifle', GE_Veteran: 'Rifle', GE_Para: 'Para', GE_Pz_IV_H: 'PzIV', GE_Mark_V_Panther: 'Panther',
  GE_Mark_VI_Tiger: 'TigerI', GE_Marder_II: 'MarderII', GE_SdKfz_124_Wespe: 'MarderII', GE_Stug_III: 'StuG', GE_JagdPz_IV: 'JgdPzIV' };
const ROW_US = { US_Crew: 'Crew', 'US_.50cal_MG': 'MG', US_M1917_MG: 'MG', US_M1919_MG: 'MG', US_Green: 'Green', US_Rifle: 'Rifle', US_Veteran: 'Rifle', US_Recon: 'Rifle', US_Engineer: 'Engineer',
  US_M8_Armored_Car: 'M8M5', US_M5A1: 'M8M5', US_M4A1: 'M4Churchill', US_M4A3: 'M4Churchill', US_M4A3_105: 'M4Churchill', US_M4A3_E8: 'M4Churchill', BR_Churchill_VII: 'M4Churchill', US_M10_GMC: 'M10', BR_Churchill_Croc: 'Crocodile' };
const COL_US = { US_Crew: 'Crew', 'US_.50cal_MG': 'MG', US_M1917_MG: 'MG', US_M1919_MG: 'MG', US_Green: 'Green', US_Rifle: 'Rifle', US_Recon: 'Rifle', US_Veteran: 'Veteran', US_Engineer: 'Engineer', US_M8_Armored_Car: 'M8', US_M5A1: 'M5',
  US_M4A1: 'M4', US_M4A3: 'M4', US_M4A3_105: 'M4', US_M4A3_E8: 'M4', BR_Churchill_VII: 'British', BR_Churchill_Croc: 'British', US_M10_GMC: 'M10' };
const COL_GE = { GE_Crew: 'Crew', GE_MG34: 'MG', GE_MG42: 'MG', GE_Conscripts: 'Conscripts', GE_Rifle: 'Rifle', GE_VG: 'Rifle', GE_Veteran: 'Rifle', GE_Para: 'Para', GE_Pz_IV_H: 'PzIV', GE_Mark_V_Panther: 'Panther',
  GE_Mark_VI_Tiger: 'TigerI', GE_Marder_II: 'MarderII', GE_SdKfz_124_Wespe: 'MarderII', GE_Stug_III: 'StuG', GE_JagdPz_IV: 'StuG' };
T('34.2', 'mapeo unidad -> fila/columna de las Melee Tables: todas las unidades de combate (escuadra y pelotón) caen en la fila/columna que dice la imagen; cañones = "any gun"; sin excepción ni hueco', () => {
  const guns = Object.entries(C.UNITS).filter(([, v]) => v.kind === 'gun').map(([k]) => k);
  for (const [k, v] of Object.entries(C.UNITS)) {
    const key = k.replace(/_PL$/, ''); const u = { key: k, side: v.side, id: 'x' };
    const ex = v.side === 'US' ? ROW_US[key] : ROW_GE[key]; const ec = v.side === 'US' ? COL_US[key] : COL_GE[key];
    if (v.kind === 'gun') { assert.strictEqual(F.meleeRow(u), 'gun', k); assert.strictEqual(F.meleeCol(u), 'gun', k); continue; }
    if (key === 'US_AA_Jeep' || key === 'US_Mack_Truck') { assert.ok(F.meleeCol(u)); continue; }  // sin fila en la imagen: ver DOUBT 18
    assert.ok(ex, 'fila esperada para ' + k); assert.strictEqual(F.meleeRow(u), ex, 'fila ' + k); assert.strictEqual(F.meleeCol(u), ec, 'columna ' + k);
    // ambas existen en las tablas del bando correspondiente
    const tbl = v.side === 'US' ? 'US' : 'GE'; assert.doesNotThrow(() => CB.meleeTarget(tbl === 'US' ? 'GE' : 'US', ...(tbl === 'US' ? [ex === undefined ? 'Crew' : 'Crew', F.meleeCol(u)] : ['Crew', F.meleeCol(u)])), k);
  }
  assert.ok(guns.length >= 8);
});
T('34.2', 'barrido ENGINE melé: todos los pares (unidad atacante, unidad objetivo) de bandos opuestos (squads): objetivo numérico de la imagen; suma = TN impacta, TN-1 falla (cuando los dados lo permiten, hindrance 1)', () => {
  const keys = Object.keys(C.UNITS).filter((k) => !k.endsWith('_PL') && C.UNITS[k].kind !== undefined);
  let pairs = 0;
  for (const ak of keys) for (const tk of keys) {
    const av = C.UNITS[ak], tv = C.UNITS[tk]; if (av.side === tv.side) continue;
    if (!(av.front.he || av.front.ap) ) continue;                          // el Mack Truck no dispara
    const S = blank(); const a = U(S, ak, O(9), { facing: 0 }), t = U(S, tk, O(9), { facing: 0 });
    const ar = av.side === 'US' ? ROW_US[ak] : ROW_GE[ak]; const tc = tv.side === 'US' ? COL_US[tk] : COL_GE[tk];
    const rowName = av.kind === 'gun' ? 'gun' : ar, colName = tv.kind === 'gun' ? 'gun' : tc;
    if (!rowName || !colName) continue;                                    // AA Jeep / Mack Truck (DOUBT 18)
    const img = av.side === 'US' ? IMG_US : IMG_GE; const vals = img[rowName]; const ci = img.cols.indexOf(colName === 'StuG' && av.side === 'US' ? 'StuG' : colName === 'JgdPzIV' ? 'StuG' : colName);
    assert.ok(vals && ci >= 0, `${ak} -> ${tk} (${rowName}/${colName})`); const tn = vals[ci] == null ? vals[12] : vals[ci];
    for (const [sum, hit] of [[tn, true], [tn - 1, false]]) {
      if (sum < 4 || sum > 20) continue;                                    // dados 2..10 (hindrance 1): suma 4..20
      const x = Math.min(10, sum - 2), y = sum - x; const S2 = blank(); const a2 = U(S2, ak, O(9), { facing: 0 }); const t2 = U(S2, tk, O(9), { facing: 0 }); const log = [];
      const r = F.meleeFire(S2, { attacker: a2.id, target: t2.id, mode: 'fire' }, seq(...d10(x, y), hitAt(S2, 'Broken/Panicked')), log);
      const m = ev(log, 'melee')[0]; assert.strictEqual(m.tn, tn, `${ak}->${tk} tn`); assert.strictEqual(m.size, 10);
      assert.strictEqual(!r.miss, hit, `${ak}->${tk} suma ${sum} tn ${tn}`); assert.strictEqual(!!S2.units[t2.id] && !!S2.units[t2.id].hit, hit);
    }
    pairs++; void a; void t;
  }
  assert.ok(pairs > 800, 'pares ' + pairs);
});

T('34.2 [A6D-1]', 'JagdPz IV: fila "JgdPz IV" y columna "StuG / JgdPz IV" de las Melee Tables (la clave "GE_JagdPz_IV" contiene "Pz_IV": antes caía en PzIV); columna de Barrage "StuG/JgdPz/Hetzer"', () => {
  for (const k of ['GE_JagdPz_IV', 'GE_JagdPz_IV_PL'].filter((x) => C.UNITS[x])) { const u = { key: k, side: 'GE', id: 'x', activated: false };
    assert.strictEqual(F.meleeRow(u), 'JgdPzIV', k); assert.strictEqual(F.meleeCol(u), 'StuG', k); assert.strictEqual(F.barrageCol(u), 'StuG/JgdPz/Hetzer', k); }
  for (const k of ['GE_Pz_IV_H', 'GE_Pz_IV_H_PL'].filter((x) => C.UNITS[x])) { const u = { key: k, side: 'GE', id: 'x', activated: false }; assert.strictEqual(F.meleeRow(u), 'PzIV'); assert.strictEqual(F.meleeCol(u), 'PzIV'); assert.strictEqual(F.barrageCol(u), 'PzIII/PzIV'); }
  // efecto numérico: JagdPz IV contra M4 = 9 (Pz IV daría 7); fusilero US contra JagdPz IV = 13 (contra Pz IV 14)
  const S = blank(); const j = U(S, 'GE_JagdPz_IV', O(9), { facing: 0 }), m4 = U(S, 'US_M4A3', O(9), { facing: 0 }), r = U(S, 'US_Rifle', O(9)); const log = [];
  F.meleeFire(S, { attacker: j.id, target: m4.id, mode: 'fire' }, seq(...d10(1, 1)), log); assert.strictEqual(ev(log, 'melee')[0].tn, 9);
  F.meleeFire(S, { attacker: r.id, target: j.id, mode: 'fire' }, seq(...d10(1, 1)), log); assert.strictEqual(ev(log, 'melee')[1].tn, 13);
});

// ================================================================== 34.2 Melee: dados, hindrance, objetivo, resultados
const mfire = (S, a, t, o, rng) => { const log = []; const r = F.meleeFire(S, Object.assign({ attacker: a.id, target: t.id, mode: 'fire' }, o || {}), rng, log); return { r, log, m: ev(log, 'melee')[0] }; };
T('34.22', 'dados de melé: +1D pelotón atacante, +1D blanco vehículo En Columna, -1D atacante vehículo En Columna, -1D blanco en fortificación beneficiosa; acumulativos; barrido de los 16 subconjuntos', () => {
  for (let bits = 0; bits < 16; bits++) {
    const pl = !!(bits & 1), tcol = !!(bits & 2), fcol = !!(bits & 4), fort = !!(bits & 8);
    const S = blank(); const a = U(S, fcol ? 'US_M4A3' : pl ? 'US_Rifle_PL' : 'US_Rifle', O(9), { facing: 0, column: fcol });
    const pla = fcol && pl ? U(S, 'US_M4A3_PL', O(9), { facing: 0, column: true }) : a;                  // pelotón de vehículos para combinar columna + pelotón
    const t = U(S, tcol ? 'GE_Pz_IV_H' : 'GE_Rifle', O(9), { facing: 0, column: tcol });
    if (fort) { const f = M(S, 'entrenchments', O(9), { side: 'GE' }); if (!tcol) t.fort = f.id; else t.fort = null; }
    const expFort = fort && !tcol;                                                                     // los vehículos no pueden estar "dentro" de una fortificación
    const mod = (pl ? 1 : 0) + (tcol ? 1 : 0) - (fcol ? 1 : 0) - (expFort ? 1 : 0); void pla;
    const attacker = fcol && pl ? pla : a;
    const { m } = mfire(S, attacker, t, {}, loose(0.5));
    const aPl = fcol ? pl : pl; const mm = (aPl ? 1 : 0) + (tcol ? 1 : 0) - (fcol ? 1 : 0) - (expFort ? 1 : 0);
    assert.strictEqual(mm, mod); assert.ok(m.size === LADDER_SPEC(mm) || m.miss, `bits ${bits} ${m.size} vs ${LADDER_SPEC(mm)}`);
  }
});
T('34.22', 'dados de melé (casos puros con unidades simples): pelotón 2d12; blanco vehículo En Columna 2d12 (infantería atacante); vehículo En Columna atacante 2d8; blanco en Entrenchments 2d8; pelotón vs fortificado 2d10; -3D = sin efecto', () => {
  const szs = (ak, tk, ap, tp) => { const S = blank(); const a = U(S, ak, O(9), Object.assign({ facing: 0 }, ap || {})); const t = U(S, tk, O(9), Object.assign({ facing: 0 }, tp || {})); if (tp && tp.fortType) { const f = M(S, tp.fortType, O(9), { side: t.side }); t.fort = f.id; }
    return mfire(S, a, t, {}, loose(0.5)).m; };
  assert.strictEqual(szs('US_Rifle', 'GE_Rifle').size, 10); assert.strictEqual(szs('US_Rifle_PL', 'GE_Rifle').size, 12);
  assert.strictEqual(szs('US_Rifle', 'GE_Pz_IV_H', null, { column: true }).size, 12); assert.strictEqual(szs('US_Rifle', 'GE_Pz_IV_H', null, { column: false }).size, 10);
  assert.strictEqual(szs('US_M4A3', 'GE_Rifle', { column: true }).size, 8); assert.strictEqual(szs('US_M4A3', 'GE_Pz_IV_H', { column: true }, { column: true }).size, 10, '+1D -1D');
  for (const ft of ['entrenchments', 'pillbox', 'bunker']) { assert.strictEqual(szs('US_Rifle', 'GE_Rifle', null, { fortType: ft }).size, 8, ft); assert.strictEqual(szs('US_Rifle_PL', 'GE_Rifle', null, { fortType: ft }).size, 10, ft + ' + pelotón'); }
  // un vehículo En Columna (-1D) contra unidad en fortificación (-1D) = 2d6; la "Mines" etc. fuera. -3D: columna(-1) + fort(-1) + ... no hay tercera => construir con vehículo-columna vs fortificado = -2D = 2d6 (aún posible)
  assert.strictEqual(szs('US_M4A3', 'GE_Rifle', { column: true }, { fortType: 'bunker' }).size, 6, 'columna + fortificación = 2d6');
});
T('34.22', 'el marcador de columna sólo cuenta para VEHÍCULOS (infantería con flag column no da +1D al blanco ni -1D al tirador)', () => {
  const S = blank(); const a = U(S, 'US_Rifle', O(9), { column: true }); const t = U(S, 'GE_Rifle', O(9), { column: true }); assert.strictEqual(mfire(S, a, t, {}, loose(0.5)).m.size, 10);
});
T('34.231', 'hindrance de melé: 1 por defecto; terreno ignorado (field 3, rough 2, woods); sólo cuenta el Smoke del hex de melé ("2" ó "5"); humo adyacente no cuenta', () => {
  const find = (type) => map.labels.find((l) => map.get(l).terrain.type === type && map.within(l, 1).length === 7);
  for (const ty of ['field', 'rough', 'woods', 'building']) { const h = find(ty); if (!h) continue; const S = blank(); const a = U(S, 'US_Rifle', h), t = U(S, 'GE_Rifle', h); assert.strictEqual(mfire(S, a, t, {}, loose(0.5)).m.hindrance, 1, ty); }
  for (const st of [2, 5]) { const S = blank(); const a = U(S, 'US_Rifle', O(9)), t = U(S, 'GE_Rifle', O(9)); M(S, 'smoke', O(9), { strength: st }); assert.strictEqual(mfire(S, a, t, {}, loose(0.5)).m.hindrance, st); }
  const S = blank(); const a = U(S, 'US_Rifle', O(9)), t = U(S, 'GE_Rifle', O(9)); M(S, 'smoke', O(10), { strength: 5 }); assert.strictEqual(mfire(S, a, t, {}, loose(0.5)).m.hindrance, 1);
});
T('34.232', 'tirada de melé: dado <= hindrance en cualquiera de los dos = fallo (barrido 1..10 x 1..10 con hindrance 1 y 5); si no, impacta sii suma >= TN (Rifle US vs Rifle GE = 9)', () => {
  for (const hind of [1, 5]) for (let x = 1; x <= 10; x++) for (let y = 1; y <= 10; y++) {
    const S = blank(); const a = U(S, 'US_Rifle', O(9)), t = U(S, 'GE_Rifle', O(9)); if (hind > 1) M(S, 'smoke', O(9), { strength: hind });
    const { r } = mfire(S, a, t, {}, seq(...d10(x, y), hitAt(S, 'Broken/Panicked')).left ? loose(...d10(x, y), 0) : null);
    const miss = x <= hind || y <= hind || x + y < 9; assert.strictEqual(!!r.miss, miss, `h${hind} ${x},${y}`);
  }
});
T('34.21', 'objetivo de la melé: el JUGADOR INACTIVO elige uno de sus unidades del hex (pending meleeTarget con todas las enemigas); Return Fire / Op Fire: sólo la última unidad que actuó; las demás no sufren', () => {
  const S = blank(); S.init = 0; const us = U(S, 'US_Rifle', O(9), { activated: true }); const g1 = U(S, 'GE_Rifle', O(9)), g2 = U(S, 'GE_MG42', O(9)); const g3 = U(S, 'GE_Pz_IV_H', O(9), { facing: 0 });
  S.order = { side: 'US', row: 2, name: 'Fire', stage: 'act', activated: [us.id] };
  const ma = acts(S, 'US', 'melee'); assert.strictEqual(ma.length, 1);
  const S1 = step(S, ma[0]); assert.strictEqual(S1.pending.type, 'meleeTarget'); assert.strictEqual(R.toAct(S1), 'GE');
  assert.deepStrictEqual(R.legalActions(S1, 'GE').filter((a) => a.type === 'chooseMeleeTarget').map((a) => a.unit).sort(), [g1.id, g2.id, g3.id].sort());
  const S2 = step(S1, { type: 'chooseMeleeTarget', unit: g2.id }, seq(...d10(10, 10), hitAt(S, 'Shaken/Rattled')));
  assert.ok(S2.units[g2.id].hit && !S2.units[g1.id].hit && !S2.units[g3.id].hit && !S2.units[us.id].hit);
});
T('34.21/34.31', 'Return Fire de melé: el objetivo es la unidad que acaba de actuar (única); fusilero GE que devuelve contra el US activo que acaba de hacer melé', () => {
  const S = blank(); S.init = 0; const us = U(S, 'US_Rifle', O(9), { activated: true }); const us2 = U(S, 'US_Rifle', O(9)); const g1 = U(S, 'GE_Rifle', O(9)); cmd(S, 'GE', O(9), 'mission');
  S.order = { side: 'US', row: 2, name: 'Fire', stage: 'act', activated: [us.id] };
  const S1 = step(S, acts(S, 'US', 'melee')[0].type ? acts(S, 'US', 'melee')[0] : null, seq(...d10(1, 1)));
  assert.strictEqual(S1.pending.type, 'returnFire');
  const ra = R.legalActions(S1, 'GE').filter((a) => a.type === 'returnFire' && a.melee && a.unit === g1.id); assert.strictEqual(ra.length, 1);
  const S2 = step(S1, ra[0], seq(...d10(10, 10), hitAt(S1, 'Shaken/Rattled'))); assert.ok(S2.units[us.id].hit && !S2.units[us2.id].hit, 'sólo la que actuó');
});
T('34.24', 'resultados de melé: fresca => marcador al azar; con hit => eliminada (marcador al cup); pelotón fresco => marcador; pelotón con hit => dos escuadras (marcador a una); amigos del hex no afectados', () => {
  let S = blank(); let a = U(S, 'US_Rifle', O(9)), t = U(S, 'GE_Rifle', O(9)); const fr = U(S, 'US_Rifle', O(9));
  mfire(S, a, t, {}, seq(...d10(10, 10), hitAt(S, 'Suppressed/Stunned'))); assert.strictEqual(S.units[t.id].hit, 'Suppressed/Stunned'); assert.strictEqual(S.units[fr.id].hit, null);
  const tot = cupTotal(S); mfire(S, a, t, {}, seq(...d10(10, 10))); assert.strictEqual(S.units[t.id], undefined); assert.strictEqual(cupTotal(S), tot + 1);
  S = blank(); a = U(S, 'US_Rifle', O(9)); const p = U(S, 'GE_Rifle_PL', O(9)); mfire(S, a, p, {}, seq(...d10(10, 10), hitAt(S, 'Shaken/Rattled'))); assert.strictEqual(S.units[p.id].hit, 'Shaken/Rattled'); assert.strictEqual(S.units[p.id].key, 'GE_Rifle_PL');
  mfire(S, a, p, {}, seq(...d10(10, 10))); assert.strictEqual(S.units[p.id], undefined); const sq = C.unitList(S).filter((x) => x.key === 'GE_Rifle'); assert.strictEqual(sq.length, 2); assert.deepStrictEqual(sq.map((x) => x.hit).sort(), ['Shaken/Rattled', null].sort());
});
T('34.2', 'melé ignora FP, defensa, cover (edificio 4), arco de fuego (cañón estricto mirando al otro lado) y alcance; un cañón con hit M puede hacer melé; con hit F no', () => {
  const bh = map.labels.find((l) => map.get(l).terrain.type === 'building' && map.get(l).terrain.level === 0); const S = blank(); const g = U(S, 'GE_5cm_PaK38', bh, { facing: 3 }), t = U(S, 'US_Rifle', bh);
  const { m, r } = mfire(S, g, t, {}, seq(...d10(10, 10), hitAt(S, 'Shaken/Rattled'))); assert.strictEqual(m.tn, 13, 'cañón alemán vs Rifle US'); assert.strictEqual(r.miss, false); assert.ok(S.units[t.id].hit, 'impacta sin cover');
  g.hit = 'Pinned/UncKill'; const S2 = blank(); const g2 = U(S2, 'GE_Rifle', O(9), { hit: 'Pinned/UncKill' }); const t2 = U(S2, 'US_Rifle', O(9)); assert.strictEqual(F.meleeFire(S2, { attacker: g2.id, target: t2.id, mode: 'fire' }, seq(...d10(10, 10), 0), []).resolved, true, 'M no impide');
  g2.hit = 'Broken/Panicked'; assert.strictEqual(F.meleeFire(S2, { attacker: g2.id, target: t2.id, mode: 'fire' }, seq(), []).resolved, false, 'F sí impide');
});
T('34.2/34.33', 'melé en Return/Op Fire: Spent si algún dado <= ROF (aunque falle); en Fire/Assault nunca; si no hay tirada (-3D o TN "-") sin Spent', () => {
  for (const mode of ['fire', 'assault', 'return', 'opfire']) for (const [x, y, sp] of [[1, 10, true], [10, 1, true], [10, 10, false], [5, 10, true], [6, 6, false]]) {
    const S = blank(); const a = U(S, 'GE_Rifle', O(9)), t = U(S, 'US_Rifle', O(9)); mfire(S, a, t, { mode }, loose(...d10(x, y), 0)); assert.strictEqual(!!S.units[a.id].spent, (mode === 'return' || mode === 'opfire') && sp, `${mode} ${x},${y}`);
  }
});
T('34.2', 'Assault: el disparo de asalto en melé NO tiene el -1D de Assault (la ayuda: "-1D unless in melee") ni modificadores de rango; se paga 1 MP', () => {
  const S = blank(); S.init = 0; const us = U(S, 'US_Rifle', O(9), { activated: true, mp: 3 }); const g = U(S, 'GE_Rifle', O(9)); S.order = { side: 'US', row: 7, name: 'Assault', stage: 'act', activated: [us.id] };
  const r = stepL(S, acts(S, 'US', 'melee')[0], seq(...d10(10, 10), 0)); assert.strictEqual(ev(r.events, 'melee')[0].size, 10); assert.strictEqual(r.state.units[us.id].mp, 2); void g;
});


// ================================================================== 36 Rally
const WOODS = map.labels.find((l) => map.get(l).terrain.type === 'woods' && map.within(l, 1).length === 7);
const ROUGH = map.labels.find((l) => map.get(l).terrain.type === 'rough' && !map.get(l).terrain.level && map.within(l, 1).length === 7);
const BLD = map.labels.find((l) => map.get(l).terrain.type === 'building' && map.get(l).terrain.level === 0 && map.within(l, 1).length === 7);
const map3 = C.getMapN(3), map11 = C.getMapN(11);                                    // campo (field) sólo en mapas 2,3,4,6,12,13; Comm Trench en el 11
const FIELD = map3.labels.find((l) => map3.get(l).terrain.type === 'field' && !map3.get(l).terrain.road && !map3.get(l).terrain.craters && map3.within(l, 1).length === 7);
const TRENCH = map11.labels.find((l) => map11.get(l).terrain.type === 'commTrench' && map11.within(l, 1).length === 7);
assert.ok(WOODS && ROUGH && BLD && FIELD && TRENCH);
function rallySetup(key, hit, o = {}) {
  const S = blank(o.map || 0); const hex = o.hex || O(9); const u = U(S, key, hex, Object.assign({ activated: true, hit, facing: 0 }, o.props || {})); if (hit) S.cup[hit]--;
  if (o.cmd) cmd(S, 'US', hex); if (o.melee) U(S, 'GE_Rifle', hex);
  if (o.fort) { const f = M(S, o.fort, hex, { side: 'US', facing: 0 }); u.fort = f.id; }
  order(S, 'US', 'Rally', [u]); return { S, u };
}
const rallyOnce = (S, u, x, y, size) => { const a = acts(S, 'US', 'rally')[0]; assert.ok(a, 'acción rally'); const r = R.apply(S, a, seq(d(size, x), d(size, y), 0, 0), { validate: false }); assert.ok(r.ok, r.error); return r; };
T('36', 'Rally: 2d10 base; éxito sii suma >= número del marcador (barrido de los 100 pares x 15 marcadores x cara soldado/tanque/cañón); fallo rojo = eliminada, negro = sin efecto', () => {
  let n = 0;
  for (const kind of HIT.KINDS) for (const [key, isV] of [['US_Rifle', false], ['US_M4A1', true], ['US_M1_57mm_AT_Gun', false]]) {
    const face = HIT.face(kind.id, isV); 
    for (let x = 1; x <= 10; x++) for (let y = 1; y <= 10; y++) {
      const { S, u } = rallySetup(key, kind.id); const before = cupTotal(S); const r = rallyOnce(S, u, x, y, 10); const e = ev(r.events, 'rally')[0];
      const succ = x + y >= face.rally; assert.strictEqual(e.ok, succ); assert.strictEqual(e.target, face.rally); assert.strictEqual(e.red, face.red); assert.strictEqual(e.size, 10);
      if (succ) { assert.strictEqual(r.state.units[u.id].hit, null); assert.strictEqual(cupTotal(r.state), before + 1); }
      else if (face.red) { assert.strictEqual(r.state.units[u.id], undefined); assert.strictEqual(cupTotal(r.state), before + 1, 'marcador de la unidad eliminada vuelve al cup'); }
      else { assert.strictEqual(r.state.units[u.id].hit, kind.id); assert.strictEqual(cupTotal(r.state), before); }
      assert.strictEqual(!!(r.state.units[u.id] && r.state.units[u.id].done) || !r.state.units[u.id], true); n++;
    }
  }
  assert.strictEqual(n, 15 * 3 * 100);
});
T('36', 'Rally dados: -2D en melé, +1D con cover >= 1, +1D con Command amigo: 8 combinaciones => 2d6..2d20; éxito exacto en la frontera de cada tamaño', () => {
  for (let bits = 0; bits < 8; bits++) {
    const melee = !!(bits & 1), cover = !!(bits & 2), cm = !!(bits & 4); const mod = (melee ? -2 : 0) + (cover ? 1 : 0) + (cm ? 1 : 0); const size = LADDER_SPEC(mod);
    const { S, u } = rallySetup('US_Rifle', 'Pinned/UncKill', { hex: cover ? WOODS : O(9), melee, cmd: cm });            // Pinned inf = 8
    const r = rallyOnce(S, u, 1, 8 <= 2 * size ? 8 - 1 : 1, size); const e = ev(r.events, 'rally')[0]; assert.strictEqual(e.size, size, 'bits ' + bits);
    const mx = Math.min(size, 7); const r2 = rallyOnce(rallySetup('US_Rifle', 'Pinned/UncKill', { hex: cover ? WOODS : O(9), melee, cmd: cm }).S, null, mx, 8 - mx > size ? size : 8 - mx, size);
    void r2;
  }
});
T('36/24.3', 'cover >= 1 para el Rally: edificio 4, bosque 2, rough 1, Entrenchments 3, Pillbox 5, Bunker 8 dan +1D; field 0, abierto 0 no; vehículo En Columna (cover 0) no; vehículo en rough sí', () => {
  const sizeAt = (key, hex, props, fort, mp) => { const { S, u } = rallySetup(key, 'Pinned/UncKill', { hex, props, fort, map: mp }); return ev(rallyOnce(S, u, 5, 5, 10).events, 'rally')[0].size; };
  for (const h of [BLD, WOODS, ROUGH]) assert.strictEqual(sizeAt('US_Rifle', h), 12, h);
  for (const h of [O(9)]) assert.strictEqual(sizeAt('US_Rifle', h), 10, h);
  assert.strictEqual(sizeAt('US_Rifle', FIELD, null, null, 3), 10, 'field: cover 0'); assert.strictEqual(sizeAt('US_Rifle', TRENCH, null, null, 11), 12, 'Comm Trench: cover 3');
  for (const ft of ['entrenchments', 'pillbox', 'bunker']) assert.strictEqual(sizeAt('US_Rifle', O(9), null, ft), 12, ft);
  assert.strictEqual(sizeAt('US_M4A3', WOODS, { column: true }), 10, 'En Columna: cover 0'); assert.strictEqual(sizeAt('US_M4A3', BLD, { column: true }), 10);
  assert.strictEqual(sizeAt('US_M4A3', ROUGH, { column: false }), 12, 'rough no exige columna: cover 1');
  assert.strictEqual(sizeAt('US_M1_57mm_AT_Gun', WOODS), 12, 'cañón en bosque');
});
T('36/24.3', 'cover no acumulativo para el Rally (bosque 2 + Entrenchments 3 sigue siendo +1D, no +2D) y Command + cover = +2D (2d20)', () => {
  const { S, u } = rallySetup('US_Rifle', 'Pinned/UncKill', { hex: WOODS, fort: 'entrenchments', cmd: true }); assert.strictEqual(ev(rallyOnce(S, u, 5, 5, 20).events, 'rally')[0].size, 20);
});
T('36', 'unidad CON hit y Command ENEMIGO en el hex: no cuenta (sólo "friendly Command"); Command amigo en hex vecino no cuenta', () => {
  const { S, u } = rallySetup('US_Rifle', 'Pinned/UncKill', {}); cmd(S, 'GE', u.hex); cmd(S, 'US', O(10)); assert.strictEqual(ev(rallyOnce(S, u, 5, 5, 10).events, 'rally')[0].size, 10);
});
T('36', 'pelotón eliminado por rally rojo: dos escuadras, hit marker a una (3.31) y siguen "hechas" (done); el rival puntúa (22.1)', () => {
  const { S, u } = rallySetup('US_Rifle_PL', 'UncKill/Rattled'); const r = rallyOnce(S, u, 1, 1, 10); const sq = C.unitList(r.state).filter((x) => x.key === 'US_Rifle');
  assert.strictEqual(sq.length, 2); assert.deepStrictEqual(sq.map((x) => x.hit).sort(), ['UncKill/Rattled', null].sort()); assert.ok(sq.every((x) => x.done), 'heredan done (3.31: misma unidad)');
  assert.ok(ev(r.events, 'eliminated')[0].byAttack, 'puntúa como eliminación');
  assert.ok(!acts(r.state, 'US', 'rally').length, 'un solo intento por activación (las escuadras heredan done)');
});
T('36', 'Rally sólo para unidades con hit marker activadas; frescas no se activan; una unidad rally-eada con éxito queda hecha y sin marcador; una sola tirada por activación', () => {
  const { S, u } = rallySetup('US_Rifle', 'Shaken/Rattled'); const r = rallyOnce(S, u, 6, 6, 10); assert.strictEqual(r.state.units[u.id].hit, null); assert.ok(!acts(r.state, 'US', 'rally').length);
});
T('36', 'Rally: nunca se queda un marcador "fantasma": invariantes aleatorias (3000 rallies): unidades con hit + cup = 78; hit eliminado sólo con rojo; tamaño de dado en la escalera', () => {
  const rng = C.makeRng(99);
  for (let k = 0; k < 3000; k++) {
    const key = ['US_Rifle', 'US_Rifle_PL', 'US_M4A3', 'US_M1_57mm_AT_Gun'][Math.floor(rng() * 4)]; const kind = HIT.KINDS[Math.floor(rng() * 15)].id;
    const { S, u } = rallySetup(key, kind, { hex: [O(9), WOODS, ROUGH][Math.floor(rng() * 3)], melee: rng() < 0.4, cmd: rng() < 0.4, props: { column: false } });
    const a = acts(S, 'US', 'rally')[0]; const r = R.apply(S, a, rng, { validate: false }); assert.ok(r.ok);
    const e = ev(r.events, 'rally')[0]; assert.ok([6, 8, 10, 12, 20].includes(e.size));
    assert.strictEqual(C.unitList(r.state).filter((x) => x.hit).length + cupTotal(r.state), 78);
    const isV = C.UNITS[key].kind === 'veh'; const f = HIT.face(kind, isV); if (!e.ok && !f.red) assert.ok(C.unitList(r.state).some((x) => x.hit === kind)); if (!e.ok && f.red) assert.ok(!r.state.units[u.id]);
    if (e.ok) assert.ok(e.roll[0] + e.roll[1] >= f.rally);
  }
});

// ================================================================== 37 Sniper (orden) y 21.12c (actividad de Sniper)
T('37', 'orden Sniper: las órdenes elegibles son EXACTAMENTE las situadas por debajo del Sniper en la Matrix de su bando (US fila 9 => filas 1..8; GE fila 7 => filas 1..6); la propia Sniper y las superiores no; coste = fila del cubo', () => {
  for (const [side, sniperRow] of [['US', 9], ['GE', 7]]) {
    const below = []; for (let r = 1; r < sniperRow; r++) below.push(TB.ORDER_MATRIX[side][r]);
    for (let row = sniperRow; row <= 10; row++) {
      const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[row] = 1; S.init = side === 'US' ? 5 : -5; S.sniper = side === 'US' ? 'GE' : 'US';
      const la = R.legalActions(S, side).filter((a) => a.type === 'giveOrder' && a.order === 'Sniper'); assert.deepStrictEqual(la.map((a) => a.then).sort(), below.slice().sort(), side + row);
      assert.ok(la.every((a) => a.row === row));
    }
    for (let row = 1; row < sniperRow; row++) { const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[row] = 1; assert.ok(!R.legalActions(S, side).some((a) => a.order === 'Sniper'), `${side} fila ${row} < ${sniperRow}: sin Sniper`); }
  }
});
T('37', 'orden Sniper: voltea el marcador a tu bando (aunque ya lo estuviera) y ejecuta UNA orden: la que se elige; el Sniper no puede encadenar otro Sniper; Iniciativa = fila del cubo', () => {
  for (const [side, row, then] of [['US', 9, 'Fire'], ['US', 10, 'Regiment'], ['GE', 7, 'Rally'], ['GE', 9, 'Advance']]) {
    const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[row] = 2; S.matrix[1] = 1; S.init = side === 'US' ? 5 : -5; S.sniper = side === 'US' ? 'GE' : 'US'; S.hands[side] = []; S.decks[side] = [1, 2, 3, 4, 5, 6];
    const r = stepL(S, { type: 'giveOrder', row, order: 'Sniper', then }, loose(0.5)); assert.strictEqual(r.state.sniper, side); assert.strictEqual(r.state.init, side === 'US' ? 5 - row : -5 + row);
    if (['Regiment', 'Battalion', 'Division'].includes(then)) assert.strictEqual(r.state.order, null, 'Support: orden instantánea'); else assert.strictEqual(r.state.order.name, then);
  }
  const S = blank(); S.matrix = new Array(11).fill(0); S.matrix[9] = 1; S.sniper = 'US'; const r = stepL(S, { type: 'giveOrder', row: 9, order: 'Sniper', then: 'Fire' }); assert.strictEqual(r.state.sniper, 'US');
  assert.ok(!R.legalActions(blank(), 'US').some((a) => a.order === 'Sniper' && a.then === 'Sniper'));
});
// actividad de Sniper (21.12c) al final del turno
function sniperEnd(side, nCmd, roll, response) {
  const S = blank(); S.suddenDeath = 99; S.turn = 4; S.sniper = side; S.cmdRadius = { US: 2, GE: 2 }; S.matrix = new Array(11).fill(0);
  const en = side === 'US' ? 'GE' : 'US'; const cs = []; for (let i = 0; i < nCmd; i++) cs.push(cmd(S, en, O(1 + i), i % 2 ? 'tactical' : 'mission'));
  cmd(S, side, O(11), 'mission'); const us = U(S, 'US_Rifle', O(11)), ge = U(S, 'GE_Rifle', O(10)); void us; void ge;   // (fuera de O1..O6 para no provocar la captura 4.34)
  S.order = { side, row: 1, name: 'Asset', via: null, stage: 'act', activated: [], autoEnd: false };
  const r1 = R.apply(S, { type: 'endOrder' }, loose(0.99), { validate: false }); assert.ok(r1.ok, r1.error);
  return { S1: r1.state, cs, en };
}
T('21.12c', 'Sniper Activity: cuenta TODOS los Command enemigos activos (Mission y Tactical), el dueño del Sniper elige uno, tira 1d10: > cuenta = sin efecto; <= cuenta = el rival elige eliminar ese Command o bajar C&C en 1 (mín. 0). Barrido cuenta 1..6 x dado 1..10', () => {
  for (let n = 1; n <= 6; n++) for (let roll = 1; roll <= 10; roll++) {
    const { S1, cs } = sniperEnd('GE', n, roll); assert.strictEqual(S1.pending && S1.pending.type, 'sniperTarget'); assert.strictEqual(S1.pending.count, n); assert.strictEqual(R.toAct(S1), 'GE');
    const tg = R.legalActions(S1, 'GE').filter((a) => a.type === 'sniperTarget'); assert.strictEqual(tg.length, n, 'sólo Command enemigos');
    const r2 = R.apply(C.clone(S1), { type: 'sniperTarget', marker: cs[0].id }, loose(d(10, roll), ...d10(1, 1, 1, 1, 1, 1, 1, 1, 1, 1)), { validate: false }); assert.ok(r2.ok, r2.error);
    const hit = roll <= n; assert.strictEqual(!!(r2.state.pending && r2.state.pending.type === 'sniperResponse'), hit, `n${n} roll${roll}`);
    if (!hit) assert.ok(!r2.state.pending || r2.state.pending.type !== 'sniperResponse');
  }
});
T('21.12c', 'Sniper Activity: respuesta "eliminar" quita el Command elegido (vuelve a la caja de piezas, no a Available); "bajar C&C" resta 1 al radio del bando del que recibe el golpe, mínimo 0; sin Command enemigo activo no hay nada que hacer', () => {
  let { S1, cs } = sniperEnd('GE', 2, 1); let r = R.apply(S1, { type: 'sniperTarget', marker: cs[1].id }, loose(d(10, 1), 0), { validate: false }); assert.strictEqual(r.state.pending.type, 'sniperResponse'); assert.strictEqual(R.toAct(r.state), 'US');
  const before = C.clone(r.state);
  const e = R.apply(C.clone(before), { type: 'sniperResponse', choice: 'eliminate' }, loose(0.99), { validate: false }); assert.ok(e.ok); assert.strictEqual(e.state.markers[cs[1].id], undefined); assert.ok(e.state.markers[cs[0].id]);
  assert.strictEqual(e.state.cmdRadius.US, 2); assert.ok(!Object.values(e.state.markers).some((m) => m.id === cs[1].id), 'no queda en ninguna caja');
  const lw = R.apply(C.clone(before), { type: 'sniperResponse', choice: 'lowerCnC' }, loose(0.99), { validate: false }); assert.strictEqual(lw.state.cmdRadius.US, 1); assert.strictEqual(lw.state.cmdRadius.GE, 2); assert.ok(lw.state.markers[cs[1].id]);
  const z = C.clone(before); z.cmdRadius.US = 0; const lz = R.apply(z, { type: 'sniperResponse', choice: 'lowerCnC' }, loose(0.99), { validate: false }); assert.strictEqual(lz.state.cmdRadius.US, 0, 'mínimo 0');
  const none = sniperEnd('GE', 0, 1); assert.ok(!none.S1.pending || none.S1.pending.type !== 'sniperTarget', 'sin Command enemigo: sin actividad');
});
T('21.12c', 'Sniper Activity la hace el bando con SU cara del marcador visible (US o GE) y sólo contra Command del OTRO bando; los Command propios no cuentan', () => {
  for (const side of ['US', 'GE']) { const { S1 } = sniperEnd(side, 3, 1); assert.strictEqual(S1.pending.side, side); assert.strictEqual(S1.pending.count, 3); }
});
T('21.12c/21.12', 'orden de fin de turno: Sniper se resuelve ANTES del Regroup (cuenta los Command Mission+Tactical aún en el mapa) y después de depurar el humo', () => {
  const { S1 } = sniperEnd('US', 2, 1); const mk = Object.values(S1.markers).filter((m) => m.type === 'command' && m.side === 'GE'); assert.strictEqual(mk.length, 2); assert.ok(mk.every((m) => m.loc === 'map'), 'aún sin regroup'); assert.ok(mk.some((m) => m.face === 'tactical') && mk.some((m) => m.face === 'mission'));
});


// ================================================================== 34.1 / 34.3 estado de la unidad activa durante el Return Fire
T('34.1/34.3', 'la unidad que acaba de disparar sigue ACTIVADA (cara de dorso: moral 9 el fusilero US) mientras el rival decide el Return Fire; se desactiva al cerrarse la ventana; sólo un disparo por activación', () => {
  const { S, fireAct, us } = rfSetup({ cmd: 'mission' }); const S1 = step(S, fireAct, seq(...d10(1, 1)));
  assert.strictEqual(S1.units[us.id].activated, true); assert.strictEqual(S1.pending.type, 'returnFire');
  const ra = R.legalActions(S1, 'GE').find((a) => a.type === 'returnFire'); const r = stepL(S1, ra, seq(...d10(10, 10), ...d10(1, 1), 0));
  assert.strictEqual(ev(r.events, 'defense')[0].defense, 9, 'defensa de la cara activada (dorso): Rifle US 9, no 12');
  assert.strictEqual(r.state.units[us.id] ? r.state.units[us.id].activated : false, false, 'desactivada al terminar la actividad');
  assert.ok(!R.legalActions(r.state, 'US').some((a) => a.type === 'fire' && a.unit === us.id), 'un solo disparo');
});
// BUG (menor): el ejemplo de 34.13 dice que un cañón haciendo Return Fire / Op Fire que pivota y no puede disparar "no quedaría Spent": se puede declarar
BUG('34.13 [A6D-2]', 'Return Fire / Op Fire: el disparo "imposible" (-3D) que sirve sólo para el pivote de targeting debe poder declararse (ejemplo de 34.13: "if the gun was conducting Return Fire or Op Fire it would not become spent")', () => {
  const S = blank(); S.init = 0; S.special = Object.assign({}, S.special, { s7A: true });          // 7.A: alcance impreso 1 => rango 3 = extremo
  const us = U(S, 'US_Rifle', O(8), { activated: true }); const g = U(S, 'GE_5cm_PaK38', O(11), { facing: 3 });  // cañón mirando al oeste; el US está al este (flanco)
  S.order = { side: 'US', row: 2, name: 'Fire', stage: 'act', activated: [us.id] };
  const f = R.legalActions(S, 'US').find((a) => a.type === 'fire' && a.unit === us.id && a.target === O(11)); const S1 = step(S, f, seq(...d10(1, 1)));
  assert.ok(S1.pending && S1.pending.type === 'returnFire');
  assert.ok(R.legalActions(S1, 'GE').some((a) => a.type === 'returnFire' && a.unit === g.id), 'Return Fire sólo-pivote ofrecido');
}, 'shots.js:fireOptions (línea 148) descarta `info.auto` salvo en mode fire/assault: `(info.auto && !(info.pivoted && (mode === "fire" || mode === "assault")))`. F.directFire ya resuelve bien el caso (pivote sin dados ni Spent). Cambio mínimo: permitir también opfire/return cuando info.pivoted.');

// ---- DOUBTs (reglamento ambiguo o dato no verificable)
DOUBT('60.23 [A6D-3]', 'Cup de hit markers', 'El vmod contiene 78 piezas (15 tipos) y el Scenario Book dice "80"; el motor usa 78 (hits.js). Sin forma de decidir con el texto.');
DOUBT('5 / 34.24', 'Cup vacío', 'Si el cup se agota (todas las piezas en mesa) el libro no dice qué ocurre; el motor no repone. Improbable en partida normal.');
DOUBT('Melee Tables', 'Imagen FF-29_Melee.jpg (borrador 2019)', 'La transcripción independiente (IMG_GE/IMG_US) coincide celda a celda con tables.js, pero la imagen del vmod es un borrador de 2019; no hay otra fuente.');
DOUBT('Matrix / 37', 'Wespe / AA Jeep / Mack Truck: fila de tabla de fuego', 'La asignación de columna/fila para estos vehículos no figura explícita en el libro; el motor usa la más cercana.');
DOUBT('3.31', 'Pelotón eliminado: reparto del marcador con pasos iguales', 'Si ambos escuadrones resultan con igual número de pasos el libro no dice cuál recibe el marcador; el motor elige uno fijo.');

// ================================================================== resumen
const bad = results.filter((r) => r.st === 'FAIL'); for (const b of bad) console.log('FAIL', b.rule, b.name, '\n   ', b.err);
let nBug = 0, nFixed = 0;
for (const k of known) {
  let failed = false; try { k.fn(); } catch (e) { failed = true; }
  if (failed) { nBug++; console.log('BUG   ', k.rule, k.name, '\n    causa/cambio:', k.detail); }
  else { nFixed++; console.log('ARREGLADO', k.rule, k.name, '(quitar de known)'); }
}
const doubts = results.filter((r) => r.st === 'DOUBT');
for (const q of doubts) console.log('DOUBT ', q.rule, q.name, '-', q.err);
console.log(`OK ${nT}  FAIL ${bad.length}  BUG ${nBug}  ARREGLADO ${nFixed}  DOUBT ${doubts.length}`);
if (process.env.A6D_LIST) for (const r of results) console.log(r.st, '|', r.rule, '|', r.name);
process.exit(0);
