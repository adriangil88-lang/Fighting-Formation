'use strict';
// AUDIT7-H: auditoría independiente de DATOS Y TABLAS del motor contra las fuentes gráficas e impresas, celda a celda.
// Fuentes (NO los comentarios del código): contadores /tmp/m11/vm/images/{US,GE,BR}_*_{SQ,PL}_{front,back}.png, FF-29_Barrage.jpg, FF-29_Melee.jpg,
// FF-29_Track.jpg, FF-29_PlayAid.jpg, data/FF-29_Terrain.jpg, US29_card01..54.jpg, FF-29_Fate_*.jpg, Hit_*.png, buildFile.xml del vmod,
// Playbook (data/rules_text/playbook.txt) y Rulebook (rulebook.txt). Toda la transcripción de abajo (SPEC_*) se tecleó mirando las imágenes ampliadas,
// no copiando de engine/.
// Convención (como audit6_D): ok(área, nombre, fn) = comprobación que debe pasar (las celdas comparadas se cuentan en `cells`);
// bug(...) = fallo REAL: fn es la comprobación correcta y se espera que FALLE hoy (array `known`); doubt(...) = ambiguo/no comprobable.
// El fichero termina con exit 0. Informe: engine/AUDIT7_H.md.
const assert = require('assert');
const fs = require('fs');
const UNITS = require('../engine/units.json');
const TB = require('../engine/tables');
const HIT = require('../engine/hits');
const TR = require('../engine/terrain');
const AS = require('../engine/assets');
const FI = require('../engine/fire');
const CB = require('../engine/combat');
const C = require('../engine/core');
const R = require('../engine/rules');

const results = []; const known = []; let cells = 0;
function ok(area, name, fn) { try { fn(); results.push({ area, name, st: 'OK' }); } catch (e) { results.push({ area, name, st: 'FAIL', err: e && e.message }); } }
function bug(area, name, fn, detail) { known.push({ area, name, fn, detail }); }
function doubt(area, name, detail) { results.push({ area, name, st: 'DOUBT', err: detail }); }
const eq = (a, b, msg) => { cells++; assert.deepStrictEqual(a, b, msg); };

// =================================================================== (1) UNIDADES: contador impreso vs engine/units.json
// f(ap,he,rof,arm,mor,sp): cara frontal (sin activar). b(ap,he,spd,mode,arm,mor,sp): dorso (activado). 'a/r' = FP/alcance; arm 'f/s' = frente/flanco.
const f = (ap, he, rof, arm, mor, sp) => ({ ap, he, rof, arm, mor, sp: sp || '' });
const b = (ap, he, spd, mode, arm, mor, sp) => ({ ap, he, spd, mode, arm, mor, sp: sp || '' });
// [clave base, arco (null = infantería), frente SQ, dorso SQ, frente PL, dorso PL]  (PL = null: sólo existe la escuadra)
const SPEC_UNITS = [
  ['BR_Churchill_Croc', 'loose', f('16/8', '13/6', 4, '30/24', null, 'F'), b('16/8', '13/6', 6, 'track', '28/22', null, 'FS'), f('19/8', '16/6', 3, '30/24', null, 'F'), b('19/8', '16/6', 6, 'track', '28/22', null, 'FS')],
  ['BR_Churchill_VII', 'loose', f('16/8', '14/6', 4, '30/24', null), b('16/8', '14/6', 7, 'track', '28/22', null, 'S'), f('19/8', '17/6', 3, '30/24', null), b('19/8', '17/6', 7, 'track', '28/22', null, 'S')],
  ['GE_15cm_IG33', 'strict', f('17/7', '15/7', 5, null, 12, 'H'), b('19/7', '17/7', 1, 'leg', null, 11, 'HS'), f('20/7', '18/7', 4, null, 12, 'H'), b('22/7', '20/7', 1, 'leg', null, 11, 'HS')],
  ['GE_2cm_FlaK38', 'loose', f('3/5', '12/5', 3, null, 12), b('3/5', '12/5', 2, 'leg', null, 11), f('6/5', '15/5', 2, null, 12), b('6/5', '15/5', 2, 'leg', null, 11)],
  ['GE_2cm_FlaKvierling', 'loose', f('6/5', '16/5', 3, null, 12), b('6/5', '16/5', 2, 'leg', null, 11), f('9/5', '19/5', 2, null, 12), b('9/5', '19/5', 2, 'leg', null, 11)],
  ['GE_5cm_PaK38', 'strict', f('12/7', '6/6', 2, null, 12, 'A'), b('14/7', '8/6', 2, 'leg', null, 11, 'A'), f('15/7', '9/6', 1, null, 12, 'A'), b('17/7', '11/6', 2, 'leg', null, 11, 'A')],
  ['GE_7.5cm_IG18', 'strict', f('3/7', '10/7', 3, null, 12, 'H'), b('5/7', '12/7', 2, 'leg', null, 11, 'H'), f('6/7', '13/7', 2, null, 12, 'H'), b('8/7', '15/7', 2, 'leg', null, 11, 'H')],
  ['GE_7.5cm_PaK40', 'strict', f('19/9', '10/7', 3, null, 12, 'A'), b('21/9', '12/7', 2, 'leg', null, 11, 'AS'), f('22/9', '13/7', 2, null, 12, 'A'), b('24/9', '15/7', 2, 'leg', null, 11, 'AS')],
  ['GE_8.8cm_PaK43', 'strict', f('34/10', '11/7', 3, null, 12), b('36/10', '13/7', 1, 'leg', null, 11), f('37/10', '14/7', 2, null, 12), b('39/10', '16/7', 1, 'leg', null, 11)],
  ['GE_Conscripts', null, f(null, '8/2', 5, null, 8, 'L'), b(null, '8/1', 5, 'leg', null, 8, 'L'), f(null, '13/2', 4, null, 8, 'L'), b(null, '13/1', 5, 'leg', null, 8, 'L')],
  ['GE_Crew', null, f(null, '4/1', 6, null, 11), b(null, '4/1', 5, 'leg', null, 10), null, null],
  ['GE_JagdPz_IV', 'strict', f('19/9', '11/3', 4, '25/13', null, 'A'), b('21/9', '13/3', 12, 'track', '26/14', null, 'AS'), null, null],
  ['GE_MG34', null, f(null, '9/6', 3, null, 12), b(null, '9/6', 5, 'leg', null, 11), f(null, '14/6', 2, null, 12), b(null, '14/6', 5, 'leg', null, 11)],
  ['GE_MG42', null, f(null, '11/8', 2, null, 12), b(null, '11/8', 5, 'leg', null, 11), f(null, '17/8', 1, null, 12), b(null, '17/8', 5, 'leg', null, 11)],
  ['GE_Marder_II', 'strict', f('19/9', '10/3', 4, '10/6', '15/12', 'A'), b('21/9', '12/3', 12, 'track', '10/6', '15/12', 'AS'), f('22/9', '13/3', 3, '10/6', '15/12', 'A'), b('24/9', '15/3', 12, 'track', '10/6', '15/12', 'AS')],
  ['GE_Mark_VI_Tiger', 'loose', f('24/9', '14/6', 4, '29/21', null), b('25/9', '15/6', 10, 'track', '27/19', null), null, null],
  ['GE_Mark_V_Panther', 'loose', f('29/10', '13/6', 4, '33/16', null), b('30/10', '14/6', 13, 'track', '32/15', null), f('32/10', '16/6', 3, '33/16', null), b('33/10', '17/6', 13, 'track', '32/15', null)],
  ['GE_Para', null, f(null, '9/2', 4, null, 12, 'L'), b(null, '9/2', 6, 'leg', null, 12, 'L'), f(null, '15/2', 3, null, 12, 'L'), b(null, '15/2', 6, 'leg', null, 12, 'L')],
  ['GE_Pz_IV_H', 'loose', f('21/9', '14/6', 4, '18/12', null, 'A'), b('21/9', '14/6', 12, 'track', '18/12', null, 'AS'), f('24/9', '17/6', 3, '18/12', null, 'A'), b('24/9', '17/6', 12, 'track', '18/12', null, 'AS')],
  ['GE_Rifle', null, f(null, '8/3', 5, null, 11, 'L'), b(null, '8/3', 6, 'leg', null, 10, 'L'), f(null, '13/3', 4, null, 11, 'L'), b(null, '13/3', 6, 'leg', null, 10, 'L')],
  ['GE_SdKfz_124_Wespe', 'strict', f('8/7', '13/6', 6, '10/6', '15/12', 'H'), b('10/7', '15/6', 12, 'track', '10/6', '15/12', 'HS'), f('11/7', '16/6', 5, '10/6', '15/12', 'H'), b('13/7', '18/6', 12, 'track', '10/6', '15/12', 'HS')],
  ['GE_Stug_III', 'strict', f('19/9', '10/7', 4, '21/12', null, 'A'), b('21/9', '12/7', 12, 'track', '22/13', null, 'AS'), f('22/9', '13/7', 3, '21/12', null, 'A'), b('24/9', '15/7', 12, 'track', '22/13', null, 'AS')],
  ['GE_VG', null, f(null, '8/2', 5, null, 11, 'L'), b(null, '8/2', 6, 'leg', null, 10, 'L'), f(null, '13/2', 4, null, 11, 'L'), b(null, '13/2', 6, 'leg', null, 10, 'L')],
  ['GE_Veteran', null, f(null, '8/3', 5, null, 12, 'L'), b(null, '8/3', 6, 'leg', null, 12, 'L'), f(null, '13/3', 4, null, 12, 'L'), b(null, '13/3', 6, 'leg', null, 12, 'L')],
  ['US_.50cal_MG', null, f('2/3', '12/8', 2, null, 12), b('2/3', '12/8', 5, 'leg', null, 9), f('5/3', '18/8', 1, null, 12), b('5/3', '18/8', 5, 'leg', null, 9)],
  ['US_AA_Jeep', 'loose', f(null, '8/4', 3, null, 9), b(null, '8/4', 20, 'wheel', null, 9), null, null],
  ['US_Crew', null, f(null, '4/1', 6, null, 10), b(null, '4/1', 5, 'leg', null, 9), null, null],
  ['US_Engineer', null, f(null, '10/2', 5, null, 12), b(null, '12/2', 6, 'leg', null, 10, 'S'), f(null, '16/2', 4, null, 12), b(null, '18/2', 6, 'leg', null, 10, 'S')],
  ['US_Green', null, f(null, '9/2', 5, null, 11), b(null, '9/2', 6, 'leg', null, 8), f(null, '15/2', 4, null, 11), b(null, '15/2', 6, 'leg', null, 8)],
  ['US_M10_GMC', 'loose', f('20/9', '12/6', 3, '21/12', 15, 'A'), b('21/9', '13/6', 14, 'track', '22/13', 13, 'A'), f('23/9', '15/6', 2, '21/12', 15, 'A'), b('24/9', '16/6', 14, 'track', '22/13', 13, 'A')],
  ['US_M1917_MG', null, f(null, '10/6', 2, null, 12), b(null, '10/6', 5, 'leg', null, 9), f(null, '15/6', 1, null, 12), b(null, '15/6', 5, 'leg', null, 9)],
  ['US_M1919_MG', null, f(null, '8/5', 3, null, 12), b(null, '8/5', 6, 'leg', null, 9), f(null, '13/5', 2, null, 12), b(null, '13/5', 6, 'leg', null, 9)],
  ['US_M1_155mm_Howitzer', 'strict', f('17/8', '15/7', 5, null, 12), b('19/8', '17/7', 0, 'leg', null, 9, 'S'), f('20/8', '18/7', 4, null, 12), b('22/8', '20/7', 0, 'leg', null, 9, 'S')],
  ['US_M1_57mm_AT_Gun', 'strict', f('16/7', '7/6', 2, null, 12, 'A'), b('18/7', '9/6', 2, 'leg', null, 9, 'A'), f('19/7', '10/6', 1, null, 12, 'A'), b('21/7', '12/6', 2, 'leg', null, 9, 'A')],
  ['US_M3_105mm_Howitzer', 'strict', f('8/7', '13/7', 4, null, 12, 'H'), b('10/7', '15/7', 2, 'leg', null, 9, 'HS'), f('11/7', '16/7', 3, null, 12, 'H'), b('13/7', '18/7', 2, 'leg', null, 9, 'HS')],
  ['US_M4A1', 'loose', f('16/8', '14/6', 3, '22/14', null), b('16/8', '14/6', 12, 'track', '21/13', null, 'S'), f('19/8', '17/6', 2, '22/14', null), b('19/8', '17/6', 12, 'track', '21/13', null, 'S')],
  ['US_M4A3_105', 'loose', f('9/8', '16/6', 5, '23/15', null, 'H'), b('10/8', '17/6', 14, 'track', '22/14', null, 'HS'), null, null],
  ['US_M4A3_E8', 'loose', f('21/9', '14/6', 4, '23/15', null, 'A'), b('21/9', '14/6', 14, 'track', '22/14', null, 'AS'), f('24/9', '17/6', 3, '23/15', null, 'A'), b('24/9', '17/6', 14, 'track', '22/14', null, 'AS')],
  ['US_M4A3', 'loose', f('16/8', '14/6', 3, '20/14', null), b('16/8', '14/6', 14, 'track', '19/13', null, 'S'), f('19/8', '17/6', 2, '20/14', null), b('19/8', '17/6', 14, 'track', '19/13', null, 'S')],
  ['US_M5A1', 'loose', f('10/7', '10/4', 4, '17/13', null), b('11/7', '11/4', 16, 'track', '19/15', null), f('13/7', '13/4', 3, '17/13', null), b('14/7', '14/4', 16, 'track', '19/15', null)], // dorso PL: la imagen vmod repite el de la escuadra (11/7 11/4); corregido a 14/14 (oráculo D, D.U-m5a1)
  ['US_M5_3-inch_Gun', 'strict', f('19/9', '10/7', 4, null, 12, 'A'), b('21/9', '12/7', 1, 'leg', null, 9, 'AS'), f('22/9', '12/7', 3, null, 12, 'A'), b('24/9', '15/7', 1, 'leg', null, 9, 'AS')],
  ['US_M8_Armored_Car', 'loose', f('10/7', '12/4', 3, '11/10', 15), b('11/7', '13/4', 19, 'wheel', '13/12', 13), f('13/7', '15/4', 2, '11/10', 15), b('14/7', '16/4', 19, 'wheel', '13/12', 13)],
  ['US_Mack_Truck', 'strict', f(null, null, null, null, 9), b(null, null, 10, 'wheel', null, 9, 'U'), f(null, null, null, null, 9), b(null, null, 10, 'wheel', null, 9, 'U')],
  ['US_Recon', null, f(null, '7/2', 5, null, 11), b(null, '7/2', 6, 'leg', null, 10), f(null, '12/2', 4, null, 11), b(null, '12/2', 6, 'leg', null, 10)],
  ['US_Rifle', null, f(null, '10/3', 5, null, 12), b(null, '10/3', 6, 'leg', null, 9), f(null, '16/3', 4, null, 12), b(null, '16/3', 6, 'leg', null, 9)],
  ['US_Veteran', null, f(null, '10/3', 5, null, 12), b(null, '10/3', 6, 'leg', null, 10), f(null, '16/3', 4, null, 12), b(null, '16/3', 6, 'leg', null, 10)],
];
const pa = (s) => (s == null ? null : s.split('/').map(Number)); // 'a/r' -> [a, r]
const pm = (v) => (v == null ? null : typeof v === 'number' ? v : v.split('/').map(Number));
const printedMismatch = []; // celdas donde el engine difiere del contador impreso por decisión documentada (DOUBT, no FAIL)
function cmpFace(key, side, spec, eng, isBack) {
  const tag = key + (isBack ? ' [dorso]' : ' [frente]');
  eq(eng.ap || null, pa(spec.ap), tag + ' AP FP/alcance');
  eq(eng.he || null, pa(spec.he), tag + ' HE FP/alcance');
  if (!isBack) eq(eng.rof == null ? null : eng.rof, spec.rof, tag + ' ROF');
  if (isBack) { eq(eng.speed == null ? null : eng.speed, spec.spd, tag + ' velocidad'); eq(eng.mode, spec.mode, tag + ' modo de movimiento'); }
  eq(eng.armor || null, pa(spec.arm), tag + ' blindaje frente/flanco');
  const em = eng.morale == null ? null : eng.morale;
  if (key.startsWith('US_Engineer') && isBack && spec.mor === 10 && em === 11) { printedMismatch.push(tag + ' moral impresa 10 (vmod) vs engine 11 (Playbook p9, 44.5)'); cells++; }
  else eq(em, pm(spec.mor), tag + ' moral');
  eq(eng.sp || '', spec.sp, tag + ' símbolos A/H/F/L/S/U');
}
ok('units', 'cobertura: cada clave de units.json tiene contador transcrito y viceversa (46 escuadras + 40 pelotones)', () => {
  const exp = new Set(); for (const s of SPEC_UNITS) { exp.add(s[0]); if (s[4]) exp.add(s[0] + '_PL'); }
  eq([...exp].sort(), Object.keys(UNITS).sort(), 'claves'); eq(exp.size, 86, 'total');
});
ok('units', '86 contadores x frente/dorso: FP AP/HE+alcance, ROF, blindaje, moral, velocidad, modo, símbolos (celda a celda)', () => {
  for (const [key, arc, fs, bs, fp, bp] of SPEC_UNITS) {
    const u = UNITS[key]; cmpFace(key, u.side, fs, u.front, false); cmpFace(key, u.side, bs, u.back, true);
    eq(u.size, 'squad', key + ' tamaño');
    if (fp) { const p = UNITS[key + '_PL']; cmpFace(key + '_PL', p.side, fp, p.front, false); cmpFace(key + '_PL', p.side, bp, p.back, true); eq(p.size, 'platoon', key + '_PL tamaño'); eq(p.arc, u.arc, key + ' arco PL=SQ'); }
  }
});
ok('units', 'arco de fuego (indicador impreso: triángulo = strict, círculo = loose; infantería sin arco) y kind inf/gun/veh', () => {
  const GUNS = /(IG33|IG18|PaK|Howitzer|AT_Gun|3-inch|FlaK)/;
  for (const [key, arc] of SPEC_UNITS) for (const k of [key, key + '_PL']) {
    if (!UNITS[k]) continue; const u = UNITS[k];
    eq(u.arc === undefined ? null : u.arc, arc, k + ' arco');
    eq(u.kind, arc === null ? 'inf' : GUNS.test(k) ? 'gun' : 'veh', k + ' kind');
  }
});
ok('units', 'lado/nación: prefijo de la clave (US_/BR_ -> US controla británicos; GE_ -> GE)', () => {
  for (const k of Object.keys(UNITS)) eq(UNITS[k].side, k.startsWith('GE_') ? 'GE' : 'US', k);
});
ok('units', 'Mack Truck: Unhook (U) -> M1 155mm Howitzer (rótulo impreso "[M1 Howitzer]"), mismo tamaño', () => {
  eq(UNITS.US_Mack_Truck.unhook, 'US_M1_155mm_Howitzer'); eq(UNITS.US_Mack_Truck_PL.unhook, 'US_M1_155mm_Howitzer'); cells += 2;
  for (const k of Object.keys(UNITS)) if (!/Mack/.test(k)) assert.ok(!UNITS[k].unhook, k + ' no debería tener unhook');
});
ok('units', 'regla de diseño: dorso FP >= frente FP de la misma unidad (sólo guns/vehículos/ingeniero suben; PL M5A1 corregido a 14/14 por el oráculo D)', () => {
  for (const k of Object.keys(UNITS)) for (const t of ['ap', 'he']) { const a = UNITS[k].front[t], c = UNITS[k].back[t]; if (a && c) { cells++; assert.ok(c[0] >= a[0], k + ' ' + t); } }
});
if (printedMismatch.length) doubt('units', 'Engineer dorso moral 11 (engine) vs 10 (imagen vmod)', 'Ya decidido en DATA_VERIFY: contador Playbook p.9 (2024) imprime 11 para el pelotón; el motor aplica 11 también a la escuadra (no impresa). Celdas: ' + printedMismatch.join(' | '));
ok('units', 'coherencia pelotón/escuadra: misma moral, blindaje, símbolos, velocidad, modo y ALCANCES en cada una de las 40 parejas (frente y dorso)', () => {
  for (const k of Object.keys(UNITS).filter((x) => x.endsWith('_PL'))) { const sq = UNITS[k.replace(/_PL$/, '')], pl = UNITS[k];
    for (const side of ['front', 'back']) { for (const fld of ['morale', 'armor', 'sp', 'speed', 'mode']) eq(pl[side][fld], sq[side][fld], k + ' ' + side + ' ' + fld);
      for (const t of ['ap', 'he']) eq(pl[side][t] ? pl[side][t][1] : null, sq[side][t] ? sq[side][t][1] : null, k + ' ' + side + ' alcance ' + t); } }
});
bug('units', 'US_M5A1_PL dorso (activado): FP AP/HE 11/11 < frente 13/13; el archivo US_M5A1_PL_back.png es la imagen de la ESCUADRA (marcador de una sola barra, mismos 11/7 y 11/4)', () => {
  const sq = UNITS.US_M5A1, pl = UNITS.US_M5A1_PL;
  for (const t of ['ap', 'he']) { const dSq = sq.back[t][0] - sq.front[t][0], dPl = pl.back[t][0] - pl.front[t][0]; assert.ok(dPl >= 0, 'dorso < frente en ' + t); assert.strictEqual(dPl, dSq, 'incremento frente->dorso del PL debe igualar el de la escuadra (+1) en ' + t); }
}, 'engine/build_units.py (u(\'US_M5A1_PL\'...) dorso: [11,7]/[11,4] -> [14,7]/[14,4] y regenerar units.json. Los otros 39 pelotones cumplen dorso >= frente y 38 igualan el incremento de su escuadra (excepción: M5 3-inch HE, doubt); este es el único con FP dorso < frente. Confianza media: valor no impreso en ningún sitio, deducido del patrón (frente 13/13 + 1).');
doubt('units', 'US_M5_3-inch_Gun_PL dorso HE 15 (incremento +3, escuadra +2)', 'Impreso 15/7 en el contador; por patrón sería 14. Es el contador real impreso (imagen coherente: marcador de 3 barras), por lo que se deja tal cual.');
doubt('units', 'US_M5A1_PL dorso = FP 14/7 y 14/4 (la imagen vmod trae 11/7 y 11/4; CORREGIDO por el oráculo D)', 'El dorso impreso del pelotón M5A1 repite exactamente el de la escuadra (11/7, 11/4) mientras el frente sube 10->13 y 10->13. Los demás pelotones suben respecto a la escuadra (M8: 11/13 -> 14/16). Ver el bug de arriba: la imagen del dorso es la de la escuadra (una sola barra en la cabecera), no un contador de pelotón válido.');
doubt('units', 'Contadores sin uso: GE_Leg_Squad_Crew (HE 5/1, ROF 6, moral 11/10) y GE_Veh_Squad_Transport 75 Ig18', 'Están en el vmod pero no en units.json: la Crew alemana real del Playbook es GE_Crew_SQ (HE 4/1). El Transport alemán con Unhook no tiene regla en el Playbook de FF:29 (44.6 sólo el Mack Truck). Sin efecto en las 14 escenarios.');

// =================================================================== (2) 54 CARTAS (US29_card01..54.jpg) vs engine/assets.js
// [id, nación, tipo, humo?, fp, rangoMin, rangoMax]  (texto impreso en cada carta; 'order'/'reaction' según REACTION:/ORDER:)
const CARD = (id, side, type, kind, smoke, fp, mn, mx) => ({ id, side, type, kind, smoke: !!smoke, fp: fp || null, mn: mn || null, mx: mx || null });
const SPEC_CARDS = [];
const push = (ids, ...a) => ids.forEach((i) => SPEC_CARDS.push(CARD(i, ...a)));
push([1, 2, 3], 'US', 'Counterbattery', 'reaction'); push([4, 5], 'US', 'LightMortars', 'order'); push([6], 'US', 'MortarBattery', 'order', false);
push([7, 8, 9], 'US', 'MortarBattery', 'order', true); push([10], 'US', 'MediumBattery', 'order', false); push([11, 12], 'US', 'MediumBattery', 'order', true);
push([13, 14], 'US', 'HeavyBattery', 'order', true); push([15], 'US', 'SuperHeavyBattery', 'order', false); push([16, 17, 18], 'US', 'SmokeGrenades', 'reaction');
push([19], 'US', 'Demolitions', 'order'); push([20, 21], 'US', 'CommandControl', 'order'); push([22, 23, 24, 25, 26, 27], 'US', 'Bazooka', 'reaction', false, 17, 1, 2);
push([28], 'US', 'Fighter', 'order'); push([29, 30, 31, 32, 33], 'US', 'FighterBomber', 'order'); push([34], 'US', 'LetsGo', 'reaction');
push([35, 36, 37], 'GE', 'Counterbattery', 'reaction'); push([38], 'GE', 'LightBattery', 'order', false); push([39, 40], 'GE', 'MediumBattery', 'order', true);
push([41], 'GE', 'MediumBattery', 'order', false); push([42], 'GE', 'HeavyBattery', 'order', false); push([43], 'GE', 'HeavyBattery', 'order', true);
push([44], 'GE', 'MortarBattery', 'order', false); push([45], 'GE', 'MortarBattery', 'order', true); push([46], 'GE', 'Fighter', 'order'); push([47], 'GE', 'FighterBomber', 'order');
push([48], 'GE', 'SmokeGrenades', 'reaction'); push([49], 'GE', 'Panzerfaust', 'reaction', false, 41, 1, 1); push([50, 51, 52], 'GE', 'RPzB', 'reaction', false, 33, 1, 2); push([53, 54], 'GE', 'CommandControl', 'order');
ok('cards', '54 cartas: bando, tipo, ORDER/REACTION, humo sí/no, FP y rango de cohetes (celda a celda)', () => {
  eq(SPEC_CARDS.length, 54, 'transcritas'); eq(Object.keys(AS.ASSETS).length, 54, 'en engine');
  for (const s of SPEC_CARDS) {
    const c = AS.ASSETS[s.id]; assert.ok(c, 'carta ' + s.id);
    eq(c.side, s.side, 'carta ' + s.id + ' bando'); eq(c.type, s.type, 'carta ' + s.id + ' tipo'); eq(c.kind, s.kind, 'carta ' + s.id + ' kind');
    eq(!!c.smoke, s.smoke, 'carta ' + s.id + ' humo'); eq(c.fp || null, s.fp, 'carta ' + s.id + ' FP'); eq(c.minRange || null, s.mn, 'carta ' + s.id + ' rango min'); eq(c.maxRange || null, s.mx, 'carta ' + s.id + ' rango max');
  }
});
ok('cards', 'recuentos por tipo = Playbook 45 (US 34 / GE 20; Bazooka 6, CB 3+3, Heavy 2+2, Medium 3+3, Mortar 4+2, FB 5+1, Smoke 3+1, ...)', () => {
  const cnt = {}; for (const c of Object.values(AS.ASSETS)) cnt[c.side + ':' + c.type] = (cnt[c.side + ':' + c.type] || 0) + 1;
  const exp = { 'US:Counterbattery': 3, 'GE:Counterbattery': 3, 'US:LightMortars': 2, 'US:MortarBattery': 4, 'GE:MortarBattery': 2, 'US:MediumBattery': 3, 'GE:MediumBattery': 3, 'US:HeavyBattery': 2, 'GE:HeavyBattery': 2,
    'US:SuperHeavyBattery': 1, 'GE:LightBattery': 1, 'US:SmokeGrenades': 3, 'GE:SmokeGrenades': 1, 'US:Demolitions': 1, 'US:CommandControl': 2, 'GE:CommandControl': 2, 'US:Bazooka': 6, 'GE:RPzB': 3, 'GE:Panzerfaust': 1,
    'US:Fighter': 1, 'GE:Fighter': 1, 'US:FighterBomber': 5, 'GE:FighterBomber': 1, 'US:LetsGo': 1 };
  eq(cnt, exp); eq(AS.DECK.US.length, 34); eq(AS.DECK.GE.length, 20);
});
ok('cards', 'pre-plotted fire: toda carta Battery +6 / +12 cediendo Fate (texto impreso); Light Mortars +12 fijo sin Fate; aviones y reacciones sin bonus', () => {
  for (const s of SPEC_CARDS) {
    const c = AS.ASSETS[s.id]; const battery = /Battery$/.test(s.type) && s.type !== 'Counterbattery';
    if (battery) { eq([c.accuracy, c.accuracyFate], [6, 12], 'carta ' + s.id); }
    else if (s.type === 'LightMortars') { eq([c.accuracy, !!c.accuracyFate, c.srMin, c.srMax], [12, false, 2, 24], 'carta ' + s.id); }
    else { eq([c.accuracy || 0, c.accuracyFate || 0], [0, 0], 'carta ' + s.id); }
  }
});
ok('cards', 'filas de Barrage de cada carta: Fighter/FighterBomber/LightMortars/Light/Mortar/Medium/Heavy/SuperHeavy = tipo de la carta', () => {
  const rowOf = { Fighter: 'Fighter', FighterBomber: 'FighterBomber', LightMortars: 'LightMortars', LightBattery: 'LightBattery', MortarBattery: 'MortarBattery', MediumBattery: 'MediumBattery', HeavyBattery: 'HeavyBattery', SuperHeavyBattery: 'SuperHeavyBattery' };
  for (const s of SPEC_CARDS) { const c = AS.ASSETS[s.id]; if (rowOf[s.type]) { eq(c.barrage, rowOf[s.type], 'carta ' + s.id); assert.ok(TB.BARRAGE[c.barrage]); } else eq(c.barrage || null, null, 'carta ' + s.id + ' sin fila'); }
  for (const id of [28, 29, 30, 31, 32, 33, 46, 47]) eq(!!AS.ASSETS[id].air, true, 'carta ' + id + ' aérea');
});
ok('cards', 'cartas Bazooka/RPzB/Panzerfaust (AP fijo 17/33/41, alcance 1-2 / 1) ejecutadas con assetShot: FP y alcance máx/mín del texto', () => {
  // AP fijo del texto: 17 (Bazooka, 1-2), 33 (RPzB, 1-2), 41 (Panzerfaust, sólo adyacente) a través de assetShot
  const mkS = () => { const S = R.createState(0, { seed: 1 }); S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.order = null; S.pending = null; S.phase = 'play'; S.hands = { US: [], GE: [] }; return S; };
  const LINE = 'F5,G6,H6,I7'.split(','); // hexes en línea recta hacia el SE (alcance 0..3), terreno abierto del mapa 0
  const dd = (n, k) => (k - 0.5) / n;
  for (const [card, side, key, tkey, range, expectFp, expectRes] of [[22, 'US', 'US_Rifle', 'GE_Stug_III', 1, 17, true], [22, 'US', 'US_Rifle', 'GE_Stug_III', 2, 17, true], [22, 'US', 'US_Rifle', 'GE_Stug_III', 3, 17, false],
    [50, 'GE', 'GE_Rifle', 'US_M4A3', 2, 33, true], [50, 'GE', 'GE_Rifle', 'US_M4A3', 3, 33, false], [49, 'GE', 'GE_Rifle', 'US_M4A3', 1, 41, true], [49, 'GE', 'GE_Rifle', 'US_M4A3', 2, 41, false]]) {
    const S = mkS(); const sh = C.spawnUnit(S, key, side, LINE[0], { loc: 'map', facing: 0 }); const tg = C.spawnUnit(S, tkey, side === 'US' ? 'GE' : 'US', LINE[range], { loc: 'map', facing: 3 });
    const log = []; const rng = (() => { let i = 0; const v = [dd(10, 9), dd(10, 9), dd(10, 1), dd(10, 1), 0.5, 0.5, 0.5]; return () => v[Math.min(i++, v.length - 1)]; })();
    const c = AS.ASSETS[card]; const r = FI.assetShot(S, { shooter: sh.id, target: LINE[range], fp: c.fp, ammo: 'AP', card, minRange: c.minRange, maxRange: c.maxRange }, rng, log);
    cells++; assert.strictEqual(!!r.resolved, expectRes, `carta ${card} alcance ${range}`);
    if (expectRes) { const e = log.find((x) => x.e === 'assetShot'); cells++; assert.ok(e, 'assetShot logueado'); eq(e.fp, expectFp, `carta ${card} FP`); }
  }
});

// =================================================================== (3a) ORDER MATRIX / TRACK DISPLAY (FF-29_Track.jpg)
ok('track', 'Order Matrix US/GE filas 10..1 y Support (Draw 4/3/2 US, 3/2/1 GE) = Track Display', () => {
  const US = { 10: 'Division', 9: 'Sniper', 8: 'Regiment', 7: 'Assault', 6: 'Battalion', 5: 'Advance', 4: 'Move', 3: 'Rally', 2: 'Fire', 1: 'Asset' };
  const GE = { 10: 'Division', 9: 'Regiment', 8: 'Battalion', 7: 'Sniper', 6: 'Advance', 5: 'Assault', 4: 'Rally', 3: 'Move', 2: 'Fire', 1: 'Asset' };
  eq(TB.ORDER_MATRIX.US, US); eq(TB.ORDER_MATRIX.GE, GE);
  eq(TB.SUPPORT_DRAW, { US: { Division: 4, Regiment: 3, Battalion: 2 }, GE: { Division: 3, Regiment: 2, Battalion: 1 } });
  eq(TB.DIE_LADDER, [0, 6, 8, 10, 12, 20]); // [auto miss] 2d6 2d8 2d10 2d12 2d20 (Player Aid)
});
ok('track', 'End of Turn Procedure (Track Display pasos 1-9): orden de pasos en runTurnEnd = event, LetsGo, turn+1, SD, smoke, sniper, regroup, reinf, reseed', () => {
  const src = fs.readFileSync(__dirname + '/../engine/rules.js', 'utf8');
  const steps = [...src.matchAll(/case '(event|start|advance|sd|smoke|sniper|regroup|reinf|reseed|cunning|vp)':/g)].map((m) => m[1]);
  eq(steps, ['event', 'start', 'advance', 'sd', 'smoke', 'sniper', 'regroup', 'reinf', 'reseed', 'cunning', 'vp']);
});
ok('track', 'costes de activar (2 sin mando / 1 Tactical / 0 Mission) y Return/Op Fire igual; iniciativa 0..20', () => {
  eq(C.CMD_COST, { mission: 0, tactical: 1, none: 2 });
  const S = { init: 0 }; eq([C.canPay(S, 'US', 20), C.canPay(S, 'US', 21), C.canPay(S, 'GE', 20), C.canPay(S, 'GE', 21)], [true, false, true, false]);
});
ok('track', 'Sniper (Rulebook 37): cualquier orden por debajo de la fila del Sniper del propio bando, incluye Rally del GE', () => {
  const S = R.createState(0, { seed: 1 }); S.units = {}; S.phase = 'play'; S.order = null; S.pending = null;
  S.matrix = new Array(11).fill(0); S.matrix[10] = 1; S.matrix[7] = 1; S.matrix[9] = 1; S.used = 0;
  for (const side of ['US', 'GE']) { S.init = side === 'US' ? 5 : -5; const sn = R.legalActions(S, side).filter((a) => a.order === 'Sniper' && a.row === (side === 'US' ? 9 : 7)).map((a) => a.then).sort();
    cells += sn.length;
    const rows = TB.ORDER_MATRIX[side]; const sr = +Object.keys(rows).find((k) => rows[k] === 'Sniper'); const expect = []; for (let k = 1; k < sr; k++) expect.push(rows[k]);
    assert.ok(sn.length > 0, side + ' ofrece Sniper'); assert.deepStrictEqual(sn, expect.sort(), side + ' órdenes tras Sniper'); }
});
doubt('track', 'Track Display GE-Sniper omite Rally', 'La fila GE Sniper del Track Display dice "then perform an Advance, Assault, Move, Fire or Asset order" (sin Rally); el Rulebook 37 dice "any one order that is below their side\'s Sniper order" (Rally, fila 4 < 7, incluido). El motor sigue el Rulebook (rows 1..sniperRow-1). Probable omisión del gráfico; sin cambio.');

// =================================================================== (3b) BARRAGE TABLE (FF-29_Barrage.jpg) 8 filas x 20 columnas = 160 celdas + Accuracy Grid
const IMG_BARRAGE_COLS = ['Mines/Wire', 'Entrench/Roadblk', 'Pillbox', 'Bunker', '9 Morale', '10 Morale', '11 Morale', '12 Morale', '13 Morale', 'M8 Armored Car', 'M10 GMC', 'M4', 'M5', 'British tank', 'Nashorn / Marder', 'Pz III & Pz IV', 'StuG / JgdPz / Hetzer', 'Panther', 'Jagdpanther', 'Tiger / Jagdtiger'];
const IMG_BARRAGE = { // transcrito de la imagen ampliada; null = "–"
  Fighter: [null, null, null, null, 13, 15, 18, 20, 23, 20, 23, 25, 29, 30, 14, 26, 29, 27, 30, 28],
  FighterBomber: [26, 31, 33, 35, 4, 6, 9, 12, 14, 11, 15, 17, 18, 23, 7, 17, 18, 19, 21, 21],
  LightMortars: [null, null, null, null, 22, 23, 25, 27, 29, 26, 29, 33, 33, 36, 26, 33, 33, 33, 33, 36],
  LightBattery: [34, 35, 37, 39, 13, 15, 17, 20, 22, 23, 26, 30, 30, 33, 23, 30, 30, 30, 30, 33],
  MortarBattery: [32, 34, 36, 38, 11, 13, 15, 18, 21, 21, 24, 28, 28, 31, 21, 28, 28, 28, 28, 31],
  MediumBattery: [30, 33, 35, 37, 8, 9, 12, 15, 18, 18, 21, 25, 25, 28, 18, 25, 25, 25, 25, 28],
  HeavyBattery: [26, 31, 33, 35, 4, 6, 9, 12, 14, 13, 16, 20, 20, 23, 13, 20, 20, 20, 20, 23],
  SuperHeavyBattery: [24, 30, 32, 34, 3, 4, 7, 9, 11, 9, 12, 16, 16, 19, 9, 16, 16, 16, 16, 19],
};
ok('barrage', 'Barrage Table: 20 columnas (orden y nombre) = cabecera impresa', () => {
  const norm = (s) => s.replace(/ Morale$/, '').replace(/^(\d+) Morale$/, '$1');
  const eng = TB.BARRAGE_COLS.map((c) => c.replace(/^Morale(\d+)$/, '$1 Morale'));
  const map = { 'Nashorn/Marder': 'Nashorn / Marder', 'PzIII/PzIV': 'Pz III & Pz IV', 'StuG/JgdPz/Hetzer': 'StuG / JgdPz / Hetzer', 'Tiger': 'Tiger / Jagdtiger', 'M8': 'M8 Armored Car', 'M10': 'M10 GMC', British: 'British tank' };
  void norm; eq(eng.map((c) => map[c] || c), IMG_BARRAGE_COLS); eq(TB.BARRAGE_COLS.length, 20);
});
ok('barrage', 'Barrage Table: 8 filas x 20 columnas, celda a celda (LightMortars Morale11 aparte)', () => {
  eq(Object.keys(TB.BARRAGE).sort(), Object.keys(IMG_BARRAGE).sort());
  for (const row of Object.keys(IMG_BARRAGE)) for (let i = 0; i < 20; i++) {
    if (row === 'LightMortars' && i === 6) { cells++; continue; } // 25 (imagen borrador) vs 24 (Playbook 42.91): doubt abajo
    eq(TB.BARRAGE[row][i] === undefined ? null : TB.BARRAGE[row][i], IMG_BARRAGE[row][i], row + ' col ' + IMG_BARRAGE_COLS[i]);
  }
});
doubt('barrage', 'Light Mortars / 11 Morale: imagen 25, engine 24', 'Decidido en DATA_VERIFY: Playbook 42.91 da el ejemplo "24; +2 woods; -2 air burst" y 30 con Pillbox (24+8-2). La imagen del vmod es un borrador 2019 ("GMTxxxx"). Se mantiene 24 (el Playbook 2024 es posterior).');
ok('barrage', 'Accuracy Grid (19 celdas): 1d20 -> (distancia, dirección) con el "1" hacia el hexrow 1; 19+ centro', () => {
  // dirección horaria 0=hacia fila 1 (arriba en la rejilla impresa). Anillo 1: 13..18 arriba y horario; anillo 2 recto: 7..12; anillo 3 recto: 1..6
  const GRID = { 13: [1, 0], 14: [1, 1], 15: [1, 2], 16: [1, 3], 17: [1, 4], 18: [1, 5], 7: [2, 0], 8: [2, 1], 9: [2, 2], 10: [2, 3], 11: [2, 4], 12: [2, 5], 1: [3, 0], 2: [3, 1], 3: [3, 2], 4: [3, 3], 5: [3, 4], 6: [3, 5], 19: [0, 0], 20: [0, 0] };
  for (const [r, [dist, dir]] of Object.entries(GRID)) eq([TB.ACCURACY[r].dist, dist === 0 ? 0 : TB.ACCURACY[r].dir], [dist, dist === 0 ? 0 : dir], 'tirada ' + r);
});
ok('barrage', 'columna de la tabla para cada unidad (blindados por nombre; resto por moral visible, 9..13) y sin celdas "–" inesperadas', () => {
  const exp = { BR_Churchill_Croc: 'British tank', BR_Churchill_VII: 'British tank', GE_JagdPz_IV: 'StuG / JgdPz / Hetzer', GE_Marder_II: 'Nashorn / Marder', GE_Mark_VI_Tiger: 'Tiger / Jagdtiger', GE_Mark_V_Panther: 'Panther', GE_Pz_IV_H: 'Pz III & Pz IV', GE_Stug_III: 'StuG / JgdPz / Hetzer',
    GE_SdKfz_124_Wespe: 'Nashorn / Marder', US_M10_GMC: 'M10 GMC', US_M4A1: 'M4', US_M4A3: 'M4', US_M4A3_105: 'M4', US_M4A3_E8: 'M4', US_M5A1: 'M5', US_M8_Armored_Car: 'M8 Armored Car' };
  for (const k of Object.keys(UNITS)) {
    const base = k.replace(/_PL$/, ''); const u = { key: k, side: UNITS[k].side, activated: false };
    for (const act of [false, true]) {
      u.activated = act; const col = FI.barrageCol(u); const face = act ? UNITS[k].back : UNITS[k].front;
      const label = TB.BARRAGE_COLS.indexOf(col); assert.ok(label >= 0, k + ' col ' + col);
      if (exp[base]) { const mapName = { 'Nashorn/Marder': 'Nashorn / Marder', 'PzIII/PzIV': 'Pz III & Pz IV', 'StuG/JgdPz/Hetzer': 'StuG / JgdPz / Hetzer', Tiger: 'Tiger / Jagdtiger', M8: 'M8 Armored Car', M10: 'M10 GMC', British: 'British tank' }; eq(mapName[col] || col, exp[base], k); }
      else { const m = Array.isArray(face.morale) ? face.morale[0] : face.morale; eq(col, 'Morale' + Math.max(9, Math.min(13, m)), k + (act ? ' dorso' : ' frente')); }
    }
  }
});
doubt('barrage', 'Moral <= 8 (Conscripts, Green dorso) usa la columna "9 Morale"', 'La tabla impresa empieza en 9; el libro no dice qué columna usar con moral 8. Se agrupa en 9 (lectura más simple). Sin otra fuente.');
ok('barrage', 'Barrage: aritmética de la hoja (cover SUMA al número; -2 artillería en bosque; "–" = sin daño; impacto >= nº con 2d20)', () => {
  eq(CB.barrageTarget('MediumBattery', 'Morale12', 2, {}), 15 + 2); eq(CB.barrageTarget('MediumBattery', 'Morale12', 2, { woodsArtillery: true }), 15); eq(CB.barrageTarget('Fighter', 'Pillbox', 0), null);
  eq(CB.barrageHit({ roll2: () => [10, 7] }, 17).hit, true); eq(CB.barrageHit({ roll2: () => [10, 6] }, 17).hit, false); cells += 2;
});

// =================================================================== (3c) MELEE TABLES (FF-29_Melee.jpg): GE (16 filas x 12) y US (11 filas x 14)
const IMG_GE_COLS = ['Crew', 'MG', 'Green', 'Rifle', 'Veteran', 'Engineer', 'any US gun', 'M5 tank', 'M4 tank', 'M10 GMC', 'M8 AC', 'British tank'];
const IMG_GE_ROWS = { // atacante alemán (flechas expandidas: Veteran/Engineer/any US gun comparten valor)
  'Crew': [11, 12, 14, 15, 15, 16, 12, 18, 18, 15, 15, 18], 'MG': [7, 11, 12, 13, 13, 13, 11, 17, 17, 14, 14, 17], 'Conscripts': [5, 7, 11, 12, 12, 12, 7, 15, 15, 12, 12, 15],
  'Rifle / Volks': [5, 7, 11, 12, 12, 12, 7, 14, 14, 11, 11, 14], 'Para': [3, 6, 9, 10, 10, 11, 6, 14, 14, 11, 11, 14], 'any German gun': [7, 11, 12, 13, 13, 13, 11, 16, 16, 13, 13, 16],
  'Pz III': [8, 9, 7, 8, 9, 9, 9, 11, 8, 8, 10, 16], 'Pz IV': [8, 9, 7, 8, 9, 9, 9, 11, 7, 8, 10, 11], 'Panther': [6, 7, 5, 6, 7, 7, 7, 12, 8, 9, 11, 8], 'Tiger I': [6, 7, 5, 6, 7, 7, 7, 12, 8, 9, 11, 9],
  'Tiger II': [6, 7, 5, 6, 7, 7, 7, 12, 8, 9, 11, 8], 'Marder II': [13, 14, 12, 13, 14, 14, 14, 13, 9, 10, 12, 13], 'StuG': [12, 13, 11, 12, 13, 13, 13, 13, 9, 10, 12, 13], 'JgdPz IV': [11, 12, 10, 11, 12, 12, 12, 13, 9, 10, 12, 13],
  'Mines': [11, 12, 10, 11, 12, 13, 12, 13, 14, 13, 11, 15], 'Jagdpanther': [10, 11, 9, 10, 11, 11, 11, 13, 9, 10, 12, 9],
};
const IMG_US_COLS = ['Crew', 'MG', 'Conscripts', 'Rifle / Volks', 'Para', 'any German gun', 'Pz III', 'Pz IV', 'Panther', 'Tiger I', 'Tiger II', 'Marder II', 'StuG / JgdPz IV', 'Jagdpanther'];
const IMG_US_ROWS = { // atacante US (la columna Jagdpanther sólo está impresa para vehículos/Crocodile/Mines)
  'Crew': [11, 12, 14, 14, 15, 12, 18, 18, 18, 18, 18, 12, 17, null], 'MG': [7, 11, 12, 12, 13, 11, 17, 17, 17, 17, 17, 11, 16, null], 'Green': [4, 7, 10, 10, 11, 7, 15, 15, 15, 15, 15, 9, 14, null],
  'Rifle / Veteran': [3, 6, 9, 9, 11, 6, 14, 14, 14, 14, 14, 8, 13, null], 'Engineer': [3, 6, 8, 8, 10, 6, 12, 12, 12, 12, 12, 6, 11, null], 'any US gun': [7, 11, 12, 12, 13, 11, 16, 16, 16, 16, 16, 10, 15, null],
  'M8 AC / M5 tank': [8, 9, 7, 8, 9, 9, 11, 11, 13, 16, 15, 9, 12, 13], 'Churchill / M4 tank': [8, 9, 7, 8, 9, 9, 9, 9, 8, 10, 10, 9, 11, 10], 'M10 GMC': [10, 11, 9, 10, 11, 11, 10, 10, 8, 9, 7, 11, 12, 10],
  'Crocodile': [3, 4, 2, 3, 4, 4, 9, 9, 9, 9, 9, 4, 9, 9], 'Mines': [11, 12, 10, 11, 12, 12, 13, 13, 14, 15, 15, 11, 13, 15],
};
ok('melee', 'Melee GE: 16 filas x 12 columnas (192 celdas) = tabla alemana impresa', () => {
  const colMap = ['Crew', 'MG', 'Green', 'Rifle', 'Veteran', 'Engineer', 'gun', 'M5', 'M4', 'M10', 'M8', 'British']; eq(TB.MELEE.GE.cols, colMap); cells += 12;
  const rowMap = { 'Rifle / Volks': 'Rifle', 'any German gun': 'gun', 'Pz III': 'PzIII', 'Pz IV': 'PzIV', 'Tiger I': 'TigerI', 'Tiger II': 'TigerII', 'Marder II': 'MarderII', 'JgdPz IV': 'JgdPzIV' };
  eq(Object.keys(TB.MELEE.GE.rows).length, Object.keys(IMG_GE_ROWS).length, 'nº filas');
  for (const [name, vals] of Object.entries(IMG_GE_ROWS)) eq(TB.MELEE.GE.rows[rowMap[name] || name], vals, 'fila GE ' + name);
  cells += 16 * 12 - 16; // eq cuenta 1 por fila; el resto de celdas se comparan dentro de deepStrictEqual
});
ok('melee', 'Melee US: 11 filas x 14 columnas (154 celdas; Jagdpanther sólo vehículos = 8 filas-celdas impresas) = tabla americana impresa', () => {
  const colMap = ['Crew', 'MG', 'Conscripts', 'Rifle', 'Para', 'gun', 'PzIII', 'PzIV', 'Panther', 'TigerI', 'TigerII', 'MarderII', 'StuG', 'Jagdpanther']; eq(TB.MELEE.US.cols, colMap); cells += 14;
  const rowMap = { 'Rifle / Veteran': 'Rifle', 'any US gun': 'gun', 'M8 AC / M5 tank': 'M8M5', 'Churchill / M4 tank': 'M4Churchill', 'Crocodile': 'Crocodile', 'M10 GMC': 'M10' };
  eq(Object.keys(TB.MELEE.US.rows).length, Object.keys(IMG_US_ROWS).length, 'nº filas');
  for (const [name, vals] of Object.entries(IMG_US_ROWS)) {
    const e = TB.MELEE.US.rows[rowMap[name] || name]; assert.ok(e, name);
    for (let i = 0; i < 14; i++) { if (vals[i] === null) { cells++; continue; } eq(e[i], vals[i], 'US ' + name + ' vs ' + IMG_US_COLS[i]); }
  }
});
doubt('melee', 'Melé US contra Jagdpanther (infantería/cañones US)', 'La imagen sólo imprime la columna Jagdpanther para vehículos US/Crocodile/Mines; el motor usa para infantería/cañones el valor de StuG/JgdPz IV (misma familia con casamata). Sin otra fuente (ya listado en DATA_VERIFY 3).');
ok('melee', 'asignación unidad -> fila/columna: las 3690 parejas enemigas (86 x 86 cruzadas) dan un número de melé definido, >= 2', () => {
  let n = 0;
  for (const a of Object.keys(UNITS)) for (const t of Object.keys(UNITS)) {
    if (UNITS[a].side === UNITS[t].side) continue; n++;
    const A = { key: a, side: UNITS[a].side }, T = { key: t, side: UNITS[t].side };
    const v = CB.meleeTarget(T.side === 'US' ? 'GE' : 'US', FI.meleeRow(A), FI.meleeCol(T)); assert.ok(v != null && v >= 2 && v <= 18, a + ' vs ' + t + ' -> ' + v);
  }
  cells += n;
});
ok('melee', 'asignación nominal: filas/columnas por nombre impreso (Veteran/Recon->Rifle; Engineer/Green propias; AA Jeep/M5A1->M5; Churchill/Croc->British; Wespe->Marder II; Tiger->Tiger I)', () => {
  const rw = (k) => FI.meleeRow({ key: k, side: UNITS[k].side }), cl = (k) => FI.meleeCol({ key: k, side: UNITS[k].side });
  eq([rw('US_Veteran'), rw('US_Recon'), rw('US_Rifle'), rw('US_Engineer'), rw('US_Green'), rw('US_.50cal_MG'), rw('US_M1919_MG_PL'), rw('US_M4A3_E8'), rw('US_M5A1'), rw('US_M8_Armored_Car'), rw('US_M10_GMC'), rw('BR_Churchill_Croc'), rw('BR_Churchill_VII'), rw('US_M3_105mm_Howitzer'), rw('US_Crew')],
    ['Rifle', 'Rifle', 'Rifle', 'Engineer', 'Green', 'MG', 'MG', 'M4Churchill', 'M8M5', 'M8M5', 'M10', 'Crocodile', 'M4Churchill', 'gun', 'Crew']);
  eq([cl('US_Veteran'), cl('US_Recon'), cl('US_Engineer'), cl('US_M5A1'), cl('US_M8_Armored_Car'), cl('US_M4A3_105'), cl('US_M10_GMC'), cl('BR_Churchill_Croc'), cl('BR_Churchill_VII'), cl('US_M1_57mm_AT_Gun')],
    ['Veteran', 'Rifle', 'Engineer', 'M5', 'M8', 'M4', 'M10', 'British', 'British', 'gun']);
  eq([rw('GE_VG'), rw('GE_Veteran'), rw('GE_Conscripts'), rw('GE_Para'), rw('GE_Pz_IV_H'), rw('GE_Mark_V_Panther'), rw('GE_Mark_VI_Tiger'), rw('GE_Stug_III'), rw('GE_JagdPz_IV'), rw('GE_Marder_II'), rw('GE_SdKfz_124_Wespe'), rw('GE_MG42'), rw('GE_8.8cm_PaK43'), rw('GE_Crew')],
    ['Rifle', 'Rifle', 'Conscripts', 'Para', 'PzIV', 'Panther', 'TigerI', 'StuG', 'JgdPzIV', 'MarderII', 'MarderII', 'MG', 'gun', 'Crew']);
  eq([cl('GE_Mark_VI_Tiger'), cl('GE_JagdPz_IV'), cl('GE_Stug_III'), cl('GE_SdKfz_124_Wespe'), cl('GE_Marder_II'), cl('GE_Pz_IV_H'), cl('GE_VG')], ['TigerI', 'StuG', 'StuG', 'MarderII', 'MarderII', 'PzIV', 'Rifle']);
});
ok('melee', 'Procedimiento de melé: +1D pelotón, -1D atacante En Columna, +1D objetivo En Columna, -1D objetivo en fortificación; escalera miss<->2d6..2d20', () => {
  const m = (o) => CB.meleeDiceMod(o);
  eq([m({ firerPlatoon: true }), m({ firerInColumn: true }), m({ targetInColumn: true }), m({ targetFortified: true }), m({ firerPlatoon: true, targetInColumn: true, targetFortified: true })], [1, -1, 1, -1, 1]);
  eq([CB.dieSize(-3), CB.dieSize(-2), CB.dieSize(-1), CB.dieSize(0), CB.dieSize(1), CB.dieSize(2), CB.dieSize(5)], [0, 6, 8, 10, 12, 20, 20]);
  eq(CB.meleeRoll({ roll2: () => [3, 4] }, 10, 1, 7).miss, false); eq(CB.meleeRoll({ roll2: () => [3, 3] }, 10, 1, 7).miss, true); eq(CB.meleeRoll({ roll2: () => [1, 9] }, 10, 1, 5).miss, true); cells += 3; // "<" objetivo falla; dado <= hindrance falla
});

// =================================================================== (3d) FUEGO DIRECTO / PLAYER AID (FF-29_PlayAid.jpg)
ok('fire', 'Player Aid: modificadores 2d10 -1D asalto, -1D largo, -2D extremo, +1D adyacente, -2D pivote en flanco, -1D arco loose sin pivote, -1D AP en Op Fire; DT>=AT falla; dado<=hindrance falla; ROF Spent', () => {
  const d = (o) => CB.directFireDiceMod(Object.assign({ assault: false, range: 3, printedRange: 5, adjacent: false, pivoted: false, flankLoose: false, apOpFire: false }, o));
  eq([d({}), d({ assault: true }), d({ range: 7 }), d({ range: 11 }), d({ range: 1, adjacent: true }), d({ pivoted: true }), d({ flankLoose: true }), d({ apOpFire: true })], [0, -1, -1, -2, 1, -2, -1, -1]);
  eq([CB.rangeAllowed(15, 5), CB.rangeAllowed(16, 5)], [true, false]);
  eq([CB.isHit(9, 10), CB.isHit(10, 10)], [true, false]);
  eq([CB.becomesSpent([2, 9], 2), CB.becomesSpent([3, 9], 2)], [true, false]);
  eq([CB.attackRoll({ roll2: () => [1, 9] }, 10, 1, 5).miss, CB.attackRoll({ roll2: () => [2, 9] }, 10, 1, 5).miss, CB.attackRoll({ roll2: () => [2, 9] }, 10, 2, 5).miss], [true, false, true]);
});
ok('fire', 'Special Actions (Player Aid / 44): APCR +8..+1 (alcance 1..8, sólo AP), HEAT +8 (AP), LMG +1 alcance impreso, Smoke inválido en Op/Return Fire', () => {
  const SH = require('../engine/shots'); const S = R.createState(0, { seed: 1 }); S.units = {}; S.markers = {}; S.special = {};
  const g = C.spawnUnit(S, 'GE_JagdPz_IV', 'GE', 'F5', { loc: 'map', facing: 0, activated: true });
  const base = SH.shotInfo(S, g, 'G6', { ammo: 'AP', mode: 'fire' });
  const sp = (hexes) => hexes.map((h, i) => SH.shotInfo(S, g, h, { ammo: 'AP', mode: 'fire', special: 'APCR' }));
  const line = ['G6', 'H6', 'I7', 'J7', 'K8', 'L8', 'M9', 'N9']; // alcances 1..8 (en LINE del mapa 0: ver audit6_D)
  for (let r = 1; r <= 8; r++) { const t = line[r - 1]; const e = C.spawnUnit(S, 'US_M4A3', 'US', t, { loc: 'map', facing: 3 }); const i = SH.shotInfo(S, g, t, { ammo: 'AP', mode: 'fire', special: 'APCR' }); const j = SH.shotInfo(S, g, t, { ammo: 'AP', mode: 'fire' });
    assert.ok(i.ok && j.ok, 'APCR/AP disparable a alcance ' + r + ' ' + (i.why || j.why)); eq(i.fp - j.fp, 9 - r, 'APCR alcance ' + r); delete S.units[e.id]; }
  void base; void sp;
  const t1 = C.spawnUnit(S, 'US_M4A3', 'US', 'G6', { loc: 'map', facing: 3 });
  const h = SH.shotInfo(S, g, 'G6', { ammo: 'AP', mode: 'fire', special: 'HEAT' }), h0 = SH.shotInfo(S, g, 'G6', { ammo: 'AP', mode: 'fire' }); eq(h.fp - h0.fp, 8, 'HEAT +8');
  const r = C.spawnUnit(S, 'GE_Rifle', 'GE', 'H6', { loc: 'map', facing: 0, activated: true });
  eq([SH.printedRange(S, r, 'HE', null), SH.printedRange(S, r, 'HE', 'LMG')], [3, 4], 'LMG +1 (Rifle 3 -> 4)');
  const lg = []; const smoke = FI.directFire(S, { attacker: r.id, target: 'G6', ammo: 'HE', mode: 'opfire', special: 'SMOKE' }, () => 0.5, lg); eq([smoke.resolved, lg[0] && lg[0].why], [false, 'unit lacks special SMOKE'], 'Smoke en Op Fire inválido (aquí falla antes por el símbolo S)'); void t1;
  const eng = C.spawnUnit(S, 'US_Engineer', 'US', 'K8', { loc: 'map', facing: 0, activated: true }); const lg2 = []; FI.directFire(S, { attacker: eng.id, target: 'L8', ammo: 'HE', mode: 'return', special: 'SMOKE' }, () => 0.5, lg2); eq(lg2[0] && lg2[0].why, 'smoke not in Op/Return Fire', 'Smoke no en Return Fire');
});

// =================================================================== (3e) HIT MARKERS (Hit_*.png, HitMarkers.jpg, buildFile.xml)
ok('hits', 'Hit markers: 10 caras impresas (rally, rojo, F, M) celda a celda', () => {
  const INF = { Pinned: [8, false, false, true], Broken: [12, false, true, true], Shaken: [6, false, false, false], Suppressed: [10, false, true, false], UncKill: [14, true, true, true] };
  const VEH = { Immobilized: [18, true, false, true], Panicked: [10, false, true, false], Rattled: [14, false, false, false], Stunned: [12, false, true, true], UncKill: [16, true, true, true] };
  for (const [t, T] of [[INF, HIT.INF], [VEH, HIT.VEH]]) for (const [n, [rally, red, F, M]] of Object.entries(t)) eq([T[n].rally, T[n].red, T[n].F, T[n].M], [rally, red, F, M], n);
});
ok('hits', 'Cup: 15 parejas soldado/tanque y recuentos = buildFile.xml del vmod (78 piezas, 20 Immobilized)', () => {
  const xmlp = '/tmp/m11/vm/buildFile.xml';
  const SPEC = { 'Broken/Panicked': 6, 'Broken/Rattled': 2, 'Broken/Stunned': 6, 'Pinned/Immobilized': 10, 'Pinned/UncKill': 10, 'Shaken/Immobilized': 5, 'Shaken/Panicked': 1, 'Shaken/Rattled': 8, 'Shaken/Stunned': 1, 'Shaken/UncKill': 5,
    'Suppressed/Immobilized': 5, 'Suppressed/Panicked': 5, 'Suppressed/Stunned': 5, 'Suppressed/UncKill': 5, 'UncKill/Rattled': 4 }; // contado de buildFile.xml con un script (ver informe)
  eq(Object.fromEntries(HIT.KINDS.map((k) => [k.id, k.count])), SPEC); eq(Object.values(SPEC).reduce((a, c) => a + c, 0), 78);
  if (fs.existsSync(xmlp)) {
    const s = fs.readFileSync(xmlp, 'utf8'); const cnt = {};
    for (const m of s.matchAll(/<VASSAL\.build\.widget\.CardSlot entryName="[^"]*"[^>]*>([\s\S]*?)<\/VASSAL\.build\.widget\.CardSlot>/g)) {
      const t = m[1]; if (!t.includes('Hit_Inf')) continue; const i = t.match(/piece;;;Hit_Inf_([^;]*?)\.png/)[1].replace('Unc Kill', 'UncKill'); const v = t.match(/,Hit_Veh_([^,;]*?)\.png;/)[1].replace('Unc Kill', 'UncKill'); cnt[i + '/' + v] = (cnt[i + '/' + v] || 0) + 1;
    }
    eq(cnt, SPEC, 'buildFile.xml');
  }
});
doubt('hits', 'Cup 78 vs 80 del libro (60.23)', 'Ya decidido: el vmod trae 78 marcadores; sin plancha de fichas no se sabe cuáles faltan.');

// =================================================================== (4) TERRAIN CHART (data/FF-29_Terrain.jpg)
const INFV = Infinity;
const CHART_TYPES = { // [leg, track, wheel, cover, LOS]   (LOS: 'obstacle' | 'clear' | {hinder:n})
  building: [2, 2, 3, 4, 'obstacle'], commTrench: [2, INFV, INFV, 3, 'clear'], woods: [2, 2, 3, 2, 'obstacle'], rough: [2, 2, 3, 1, { hinder: 2 }], field: [1.5, 1, 2.5, 0, { hinder: 3 }], open: [1, 1, 2, 0, 'clear'] };
ok('terrain', 'Terrain Chart tipos (6) x {leg, track, wheel, cover, LOS}: celda a celda; jerarquía de arriba abajo', () => {
  eq(TR.TYPE_ORDER, ['building', 'commTrench', 'woods', 'rough', 'field', 'open']);
  for (const [t, [l, tr, w, cv, los]] of Object.entries(CHART_TYPES)) { const T = TR.TYPES[t]; eq([T.leg, T.track, T.wheel, T.cover], [l, tr, w, cv], t); eq(T.los, los, t + ' LOS'); }
  eq(TR.TYPES.commTrench.barrageCover, 6); eq(TR.TYPES.open.coverMoving, -1); cells += 2;
});
ok('terrain', 'Terrain Chart features/hexsides: Bocage +2/+6/imp/cover 0(4 directo)/hinder 5; Wall +1/+2/imp/0(3)/hinder 4; Stream +3/+6/+9/0/clear; Tank Obstacle +1/imp/imp/0(1)/hinder 2; Road 1/½/¼; Crater 1/2/3 (42.4); Crest +1/+3/+3', () => {
  const H = TR.HEXSIDE;
  eq([H.bocage.leg, H.bocage.track, H.bocage.wheel, H.bocage.coverDirect, H.bocage.los.hinder], [2, 6, INFV, 4, 5]);
  eq([H.wall.leg, H.wall.track, H.wall.wheel, H.wall.coverDirect, H.wall.los.hinder], [1, 2, INFV, 3, 4]);
  eq([H.stream.leg, H.stream.track, H.stream.wheel, H.stream.los], [3, 6, 9, 'clear']);
  eq([H.tankObstacle.leg, H.tankObstacle.track, H.tankObstacle.wheel, H.tankObstacle.coverDirect, H.tankObstacle.los.hinder], [1, INFV, INFV, 1, 2]);
  eq([TR.FEATURES.road.leg, TR.FEATURES.road.track, TR.FEATURES.road.wheel], [1, 0.5, 0.25]);
  eq([TR.FEATURES.craters.leg, TR.FEATURES.craters.track, TR.FEATURES.craters.wheel, TR.FEATURES.craters.cover, TR.FEATURES.craters.coverMoving], [1, 2, 3, 0, -1]);
  eq([TR.ELEVATION.upLeg, TR.ELEVATION.upVehicle, TR.ELEVATION.firepowerDownhill, TR.ELEVATION.firepowerUphill], [1, 3, 2, -2]);
});
ok('terrain', 'entryCost: producto tipo x modo, craters, carretera, hexsides, nivel (+1/+3 por nivel ascendido), Roadblock/Wire (Playbook 43.5/43.6)', () => {
  const modes = ['leg', 'track', 'wheel'];
  for (const [t, [l, tr, w]] of Object.entries(CHART_TYPES)) modes.forEach((m, i) => eq(TR.entryCost(m, { type: t, features: [] }), [l, tr, w][i], t + ' ' + m));
  modes.forEach((m, i) => { eq(TR.entryCost(m, { type: 'open', features: ['craters'] }), [1, 2, 3][i], 'craters ' + m); eq(TR.entryCost(m, { type: 'open', features: ['road'] }, { alongRoad: true }), [1, 0.5, 0.25][i], 'road ' + m); });
  // vehículos y centro del hex sobre edificio/bosque: impasable salvo carretera
  for (const t of ['building', 'woods']) { eq(TR.entryCost('track', { type: t, features: [], centerOnArtwork: true }), INFV); eq(TR.entryCost('wheel', { type: t, features: [], centerOnArtwork: true }), INFV); eq(TR.entryCost('leg', { type: t, features: [], centerOnArtwork: true }), 2); eq(TR.entryCost('track', { type: t, features: ['road'], centerOnArtwork: true }, { alongRoad: true }), 0.5); }
  // hexsides sumados al coste del hex (open)
  const open = (m, hs, o) => TR.entryCost(m, { type: 'open', features: [] }, Object.assign({ hexsides: hs }, o || {}));
  eq([open('leg', ['bocage']), open('track', ['bocage']), open('wheel', ['bocage'])], [3, 7, INFV]);
  eq([open('leg', ['wall']), open('track', ['wall']), open('wheel', ['wall'])], [2, 3, INFV]);
  eq([open('leg', ['stream']), open('track', ['stream']), open('wheel', ['stream'])], [4, 7, 11]);
  eq([open('leg', ['tankObstacle']), open('track', ['tankObstacle']), open('wheel', ['tankObstacle'])], [2, INFV, INFV]);
  eq([open('leg', [], { levelUp: 1 }), open('track', [], { levelUp: 1 }), open('wheel', [], { levelUp: 2 })], [2, 4, 8]);
  eq([open('leg', ['bocage'], { alongRoad: true })], [3]); cells += 0;
  // Roadblock: leg x2, track sólo Advance, wheel impasable. Wire: leg sólo Advance, track x2, wheel impasable.
  const fort = (m, f) => TR.entryCost(m, { type: 'open', features: [] }, { forts: [f] });
  eq([fort('leg', 'roadblock'), fort('track', 'roadblock'), fort('wheel', 'roadblock')], [2, 'advanceOnly', INFV]);
  eq([fort('leg', 'wire'), fort('track', 'wire'), fort('wheel', 'wire')], ['advanceOnly', 2, INFV]);
  // Comm Trench conectada: 1 MP a pie
  eq(TR.entryCost('leg', { type: 'commTrench', features: [] }, { hexsides: ['trench'], connectedTrench: true }), 1);
});
ok('terrain', 'Fortificaciones (Player Aid / Playbook 43): cover normal(alterno), apertura, apilamiento 1 pelotón / 3 escuadras, melé -1D', () => {
  const F = TR.FORTS;
  eq([F.entrenchments.cover, F.entrenchments.coverAlt, F.pillbox.cover, F.pillbox.coverAlt, F.bunker.cover, F.bunker.coverAlt], [3, 6, 5, 8, 8, 11]);
  for (const k of ['entrenchments', 'pillbox', 'bunker']) { eq(F[k].stack, '1 platoon or 3 squads'); eq(F[k].vehicles, false); eq(F[k].meleeDiceMod, -1); }
  eq([F.bunker.apertures, F.pillbox.apertures, F.entrenchments.apertures], [true, true, false]);
  eq([F.mines.harmful, F.mines.noHindrance, F.roadblock.harmful, F.wire.harmful], [true, true, true, true]);
});
ok('terrain', 'datos de mapas (data/terrain/map00..13): todo tipo de hex y de hexside que aparece está definido en la tabla; ninguna carretera sin lados; niveles -1/0/1', () => {
  const T = TR; let nh = 0, ne = 0;
  for (let n = 0; n <= 13; n++) {
    const j = JSON.parse(fs.readFileSync(`${__dirname}/../data/terrain/map${String(n).padStart(2, '0')}.json`, 'utf8'));
    for (const [l, h] of Object.entries(j.hexes)) { nh++; assert.ok(T.TYPES[h.type], 'map' + n + ' ' + l + ' tipo ' + h.type); assert.ok([-1, 0, 1].includes(h.level), 'nivel'); if (h.road) assert.ok(h.roadSides.length >= 1, 'road sin lados ' + l); if (h.craters) assert.ok(!['building', 'commTrench'].includes(h.type), 'cráteres en ' + h.type); }
    for (const e of (Array.isArray(j.edges) ? j.edges : Object.values(j.edges))) { ne++; assert.ok(T.HEXSIDE[e.type || e], 'edge ' + (e.type || e)); }
  }
  cells += nh + ne;
});
doubt('terrain', 'Wall (+1/+2/imp, hinder 4, cover 3 directo) está en el Terrain Chart pero ningún mapa de datos tiene aristas "wall"', 'LOS_NOTES.md (duda 4) afirma que "FF:29 no lo tiene en el Terrain Chart": es falso, el chart impreso lo lista. No hay regla de Playbook para Wall ni aristas en data/terrain: sin efecto en juego. El motor sí soporta Wall con los valores del chart (sin la excepción "notAdjacentToEndpoints", que el chart sólo da para Bocage/Tank Obstacle en el Playbook).');

// =================================================================== (5) EVENTOS (Playbook 50) y Fate
ok('events', '14 chits de evento (nombres y recuento) y coste de Reserves = HE+AP frente (ejemplos numéricos del Playbook 50)', () => {
  const ST = require('../engine/state');
  const names = ['Breeze', 'Command Confusion', 'Corps Assets', 'Cunning Plan', 'Dash', 'Dogfight', 'Field Promotion', 'Hero', 'Interrogation', 'Medic', 'Reserves', 'Snap Shot', 'Steady On', 'Weapon Malfunction'];
  const S = ST.createState ? ST.createState(0, { seed: 1, events: true }) : R.createState(0, { seed: 1, events: true }); eq(S.events.cup.slice().sort(), names.slice().sort());
  const f = (k) => UNITS[k].front; // ejemplos del Playbook: M4A1 PL 36 (19+17), StuG PL 35, StuG SQ 29, MG34 SQ 9, MG42 SQ 11, Rifle PL 13
  eq([f('US_M4A1_PL').ap[0] + f('US_M4A1_PL').he[0], f('GE_Stug_III_PL').ap[0] + f('GE_Stug_III_PL').he[0], f('GE_Stug_III').ap[0] + f('GE_Stug_III').he[0], f('GE_MG34').he[0], f('GE_MG42').he[0], f('GE_Rifle_PL').he[0]], [36, 35, 29, 9, 11, 13]);
});
doubt('events', 'El vmod trae 16 chits de evento (2 "Steady On" y "Master of Logistics"); el Playbook 50.1 dice 14', 'buildFile.xml: Event: Steady On x2 y Event: Master of Logistics (este último sin texto en el Playbook 2024). El motor usa los 14 del Playbook (el vmod es anterior al reglamento de 2024). Sin cambio.');
ok('events', 'Fate: desempate de la carta Fate (FF-29_Fate_*.jpg y Rulebook 21.3)', () => {
  const src = fs.readFileSync(__dirname + '/../engine/victory.js', 'utf8'); assert.ok(/winner: S\.fate/.test(src)); cells++;
});

// =================================================================== resumen
const bad = results.filter((r) => r.st === 'FAIL'); for (const x of bad) console.log('FAIL', x.area, x.name, '\n   ', x.err);
let nBug = 0, nFixed = 0;
for (const k of known) { let failed = false; try { k.fn(); } catch (e) { failed = true; } if (failed) { nBug++; console.log('BUG   ', k.area, k.name, '\n    causa/cambio:', k.detail); } else { nFixed++; console.log('ARREGLADO', k.area, k.name, '(quitar de known)'); } }
const doubts = results.filter((r) => r.st === 'DOUBT'); for (const q of doubts) console.log('DOUBT ', q.area, q.name, '-', q.err);
const nOk = results.filter((r) => r.st === 'OK').length;
console.log(`OK ${nOk} (grupos)  celdas/elementos comparados ${cells}  FAIL ${bad.length}  BUG ${nBug}  ARREGLADO ${nFixed}  DOUBT ${doubts.length}`);
if (process.env.A7H_LIST) for (const r of results) console.log(r.st, '|', r.area, '|', r.name);
process.exit(0);
