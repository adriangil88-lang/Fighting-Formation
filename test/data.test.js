'use strict';
// Regresión de datos numéricos del motor frente a lo IMPRESO (ver engine/DATA_VERIFY.md).
// Fuentes comparadas visualmente: imágenes del vmod (Barrage/Melee/Track, contadores _SQ/_PL, cartas US29_cardNN, Hit_*),
// Rulebook/Playbook y PDF de escenarios (2025). Las instantáneas de abajo se transcribieron de esas imágenes.
const assert = require('assert');
const T = require('../engine/tables');
const U = require('../engine/units.json');
const A = require('../engine/assets');
const HIT = require('../engine/hits');
const fs = require('fs'); const path = require('path');
let n = 0; const ok = (name, f) => { f(); n++; };

ok('Order Matrix y Support (Track Display)', () => {
  const row = (side) => Array.from({ length: 10 }, (_, i) => T.ORDER_MATRIX[side][i + 1]).join();
  assert.strictEqual(row('US'), 'Asset,Fire,Rally,Move,Advance,Battalion,Assault,Regiment,Sniper,Division');
  assert.strictEqual(row('GE'), 'Asset,Fire,Move,Rally,Assault,Advance,Sniper,Battalion,Regiment,Division');
  assert.deepStrictEqual(T.SUPPORT_DRAW, { US: { Division: 4, Regiment: 3, Battalion: 2 }, GE: { Division: 3, Regiment: 2, Battalion: 1 } });
});
ok('Precision (Accuracy Grid)', () => {
  for (let r = 1; r <= 6; r++) assert.deepStrictEqual(T.ACCURACY[r], { dist: 3, dir: r - 1 });
  for (let r = 7; r <= 12; r++) assert.deepStrictEqual(T.ACCURACY[r], { dist: 2, dir: r - 7 });
  for (let r = 13; r <= 18; r++) assert.deepStrictEqual(T.ACCURACY[r], { dist: 1, dir: r - 13 });
  assert.deepStrictEqual(T.ACCURACY[19], { dist: 0, dir: 0 }); assert.deepStrictEqual(T.ACCURACY[20], { dist: 0, dir: 0 });
});
ok('Barrage Table (imagen FF-29_Barrage.jpg)', () => {
  const N = null;
  const exp = {
    Fighter: [N,N,N,N,13,15,18,20,23,20,23,25,29,30,14,26,29,27,30,28],
    FighterBomber: [26,31,33,35,4,6,9,12,14,11,15,17,18,23,7,17,18,19,21,21],
    LightMortars: [N,N,N,N,22,23,24,27,29,26,29,33,33,36,26,33,33,33,33,36], // Morale11 = 24: Playbook 42.91 (el vmod imprime 25; ver DATA_VERIFY.md)
    LightBattery: [34,35,37,39,13,15,17,20,22,23,26,30,30,33,23,30,30,30,30,33],
    MortarBattery: [32,34,36,38,11,13,15,18,21,21,24,28,28,31,21,28,28,28,28,31],
    MediumBattery: [30,33,35,37,8,9,12,15,18,18,21,25,25,28,18,25,25,25,25,28],
    HeavyBattery: [26,31,33,35,4,6,9,12,14,13,16,20,20,23,13,20,20,20,20,23],
    SuperHeavyBattery: [24,30,32,34,3,4,7,9,11,9,12,16,16,19,9,16,16,16,16,19],
  };
  assert.deepStrictEqual(T.BARRAGE, exp);
  assert.strictEqual(T.BARRAGE_COLS.length, 20);
  assert.strictEqual(T.BARRAGE.LightMortars[T.BARRAGE_COLS.indexOf('Morale11')], 24);
});
ok('Melee Tables (imagen FF-29_Melee.jpg)', () => {
  assert.deepStrictEqual(T.MELEE.GE.cols, ['Crew','MG','Green','Rifle','Veteran','Engineer','gun','M5','M4','M10','M8','British']);
  const ge = {
    Crew: [11,12,14,15,15,16,12,18,18,15,15,18], MG: [7,11,12,13,13,13,11,17,17,14,14,17],
    Conscripts: [5,7,11,12,12,12,7,15,15,12,12,15], Rifle: [5,7,11,12,12,12,7,14,14,11,11,14],
    Para: [3,6,9,10,10,11,6,14,14,11,11,14], gun: [7,11,12,13,13,13,11,16,16,13,13,16],
    PzIII: [8,9,7,8,9,9,9,11,8,8,10,16], PzIV: [8,9,7,8,9,9,9,11,7,8,10,11],
    Panther: [6,7,5,6,7,7,7,12,8,9,11,8], TigerI: [6,7,5,6,7,7,7,12,8,9,11,9], TigerII: [6,7,5,6,7,7,7,12,8,9,11,8],
    MarderII: [13,14,12,13,14,14,14,13,9,10,12,13], StuG: [12,13,11,12,13,13,13,13,9,10,12,13],
    JgdPzIV: [11,12,10,11,12,12,12,13,9,10,12,13], Jagdpanther: [10,11,9,10,11,11,11,13,9,10,12,9],
    Mines: [11,12,10,11,12,13,12,13,14,13,11,15],
  };
  assert.deepStrictEqual(T.MELEE.GE.rows, ge);
  assert.deepStrictEqual(T.MELEE.US.cols, ['Crew','MG','Conscripts','Rifle','Para','gun','PzIII','PzIV','Panther','TigerI','TigerII','MarderII','StuG','Jagdpanther']);
  const us = {
    Crew: [11,12,14,14,15,12,18,18,18,18,18,12,17,17], MG: [7,11,12,12,13,11,17,17,17,17,17,11,16,16],
    Green: [4,7,10,10,11,7,15,15,15,15,15,9,14,14], Rifle: [3,6,9,9,11,6,14,14,14,14,14,8,13,13],
    Engineer: [3,6,8,8,10,6,12,12,12,12,12,6,11,11], gun: [7,11,12,12,13,11,16,16,16,16,16,10,15,15],
    M8M5: [8,9,7,8,9,9,11,11,13,16,15,9,12,13], M4Churchill: [8,9,7,8,9,9,9,9,8,10,10,9,11,10],
    M10: [10,11,9,10,11,11,10,10,8,9,7,11,12,10], Crocodile: [3,4,2,3,4,4,9,9,9,9,9,4,9,9],
    Mines: [11,12,10,11,12,12,13,13,14,15,15,11,13,15],
  };
  assert.deepStrictEqual(T.MELEE.US.rows, us);
});

// ---- Contadores: frente / dorso (transcritos de los PNG ampliados) ----
const UNIT_SNAP = `BR_Churchill_Croc|US|veh|loose|F 16/8 13/6 r4 a30/24 m- sF|B 16/8 13/6 v6track a28/22 m- sFS|squad
BR_Churchill_VII|US|veh|loose|F 16/8 14/6 r4 a30/24 m- s-|B 16/8 14/6 v7track a28/22 m- sS|squad
GE_15cm_IG33|GE|gun|strict|F 17/7 15/7 r5 a- m12 sH|B 19/7 17/7 v1leg a- m11 sHS|squad
GE_2cm_FlaK38|GE|gun|loose|F 3/5 12/5 r3 a- m12 s-|B 3/5 12/5 v2leg a- m11 s-|squad
GE_2cm_FlaKvierling|GE|gun|loose|F 6/5 16/5 r3 a- m12 s-|B 6/5 16/5 v2leg a- m11 s-|squad
GE_5cm_PaK38|GE|gun|strict|F 12/7 6/6 r2 a- m12 sA|B 14/7 8/6 v2leg a- m11 sA|squad
GE_7.5cm_IG18|GE|gun|strict|F 3/7 10/7 r3 a- m12 sH|B 5/7 12/7 v2leg a- m11 sH|squad
GE_7.5cm_PaK40|GE|gun|strict|F 19/9 10/7 r3 a- m12 sA|B 21/9 12/7 v2leg a- m11 sAS|squad
GE_8.8cm_PaK43|GE|gun|strict|F 34/10 11/7 r3 a- m12 s-|B 36/10 13/7 v1leg a- m11 s-|squad
GE_Conscripts|GE|inf|-|F - 8/2 r5 a- m8 sL|B - 8/1 v5leg a- m8 sL|squad
GE_Crew|GE|inf|-|F - 4/1 r6 a- m11 s-|B - 4/1 v5leg a- m10 s-|squad
GE_JagdPz_IV|GE|veh|strict|F 19/9 11/3 r4 a25/13 m- sA|B 21/9 13/3 v12track a26/14 m- sAS|squad
GE_MG34|GE|inf|-|F - 9/6 r3 a- m12 s-|B - 9/6 v5leg a- m11 s-|squad
GE_MG42|GE|inf|-|F - 11/8 r2 a- m12 s-|B - 11/8 v5leg a- m11 s-|squad
GE_Marder_II|GE|veh|strict|F 19/9 10/3 r4 a10/6 m15/12 sA|B 21/9 12/3 v12track a10/6 m15/12 sAS|squad
GE_Mark_VI_Tiger|GE|veh|loose|F 24/9 14/6 r4 a29/21 m- s-|B 25/9 15/6 v10track a27/19 m- s-|squad
GE_Mark_V_Panther|GE|veh|loose|F 29/10 13/6 r4 a33/16 m- s-|B 30/10 14/6 v13track a32/15 m- s-|squad
GE_Para|GE|inf|-|F - 9/2 r4 a- m12 sL|B - 9/2 v6leg a- m12 sL|squad
GE_Pz_IV_H|GE|veh|loose|F 21/9 14/6 r4 a18/12 m- sA|B 21/9 14/6 v12track a18/12 m- sAS|squad
GE_Rifle|GE|inf|-|F - 8/3 r5 a- m11 sL|B - 8/3 v6leg a- m10 sL|squad
GE_SdKfz_124_Wespe|GE|veh|strict|F 8/7 13/6 r6 a10/6 m15/12 sH|B 10/7 15/6 v12track a10/6 m15/12 sHS|squad
GE_Stug_III|GE|veh|strict|F 19/9 10/7 r4 a21/12 m- sA|B 21/9 12/7 v12track a22/13 m- sAS|squad
GE_VG|GE|inf|-|F - 8/2 r5 a- m11 sL|B - 8/2 v6leg a- m10 sL|squad
GE_Veteran|GE|inf|-|F - 8/3 r5 a- m12 sL|B - 8/3 v6leg a- m12 sL|squad
US_.50cal_MG|US|inf|-|F 2/3 12/8 r2 a- m12 s-|B 2/3 12/8 v5leg a- m9 s-|squad
US_AA_Jeep|US|veh|loose|F - 8/4 r3 a- m9 s-|B - 8/4 v20wheel a- m9 s-|squad
US_Crew|US|inf|-|F - 4/1 r6 a- m10 s-|B - 4/1 v5leg a- m9 s-|squad
US_Engineer|US|inf|-|F - 10/2 r5 a- m12 s-|B - 12/2 v6leg a- m11 sS|squad
US_Green|US|inf|-|F - 9/2 r5 a- m11 s-|B - 9/2 v6leg a- m8 s-|squad
US_M10_GMC|US|veh|loose|F 20/9 12/6 r3 a21/12 m15 sA|B 21/9 13/6 v14track a22/13 m13 sA|squad
US_M1917_MG|US|inf|-|F - 10/6 r2 a- m12 s-|B - 10/6 v5leg a- m9 s-|squad
US_M1919_MG|US|inf|-|F - 8/5 r3 a- m12 s-|B - 8/5 v6leg a- m9 s-|squad
US_M1_155mm_Howitzer|US|gun|strict|F 17/8 15/7 r5 a- m12 s-|B 19/8 17/7 v0leg a- m9 sS|squad
US_M1_57mm_AT_Gun|US|gun|strict|F 16/7 7/6 r2 a- m12 sA|B 18/7 9/6 v2leg a- m9 sA|squad
US_M3_105mm_Howitzer|US|gun|strict|F 8/7 13/7 r4 a- m12 sH|B 10/7 15/7 v2leg a- m9 sHS|squad
US_M4A1|US|veh|loose|F 16/8 14/6 r3 a22/14 m- s-|B 16/8 14/6 v12track a21/13 m- sS|squad
US_M4A3_105|US|veh|loose|F 9/8 16/6 r5 a23/15 m- sH|B 10/8 17/6 v14track a22/14 m- sHS|squad
US_M4A3_E8|US|veh|loose|F 21/9 14/6 r4 a23/15 m- sA|B 21/9 14/6 v14track a22/14 m- sAS|squad
US_M4A3|US|veh|loose|F 16/8 14/6 r3 a20/14 m- s-|B 16/8 14/6 v14track a19/13 m- sS|squad
US_M5A1|US|veh|loose|F 10/7 10/4 r4 a17/13 m- s-|B 11/7 11/4 v16track a19/15 m- s-|squad
US_M5_3-inch_Gun|US|gun|strict|F 19/9 10/7 r4 a- m12 sA|B 21/9 12/7 v1leg a- m9 sAS|squad
US_M8_Armored_Car|US|veh|loose|F 10/7 12/4 r3 a11/10 m15 s-|B 11/7 13/4 v19wheel a13/12 m13 s-|squad
US_Mack_Truck|US|veh|strict|F - - r- a- m9 s-|B - - v10wheel a- m9 sU|squad
US_Recon|US|inf|-|F - 7/2 r5 a- m11 s-|B - 7/2 v6leg a- m10 s-|squad
US_Rifle|US|inf|-|F - 10/3 r5 a- m12 s-|B - 10/3 v6leg a- m9 s-|squad
US_Veteran|US|inf|-|F - 10/3 r5 a- m12 s-|B - 10/3 v6leg a- m10 s-|squad
BR_Churchill_Croc_PL|US|veh|loose|F 19/8 16/6 r3 a30/24 m- sF|B 19/8 16/6 v6track a28/22 m- sFS|platoon
BR_Churchill_VII_PL|US|veh|loose|F 19/8 17/6 r3 a30/24 m- s-|B 19/8 17/6 v7track a28/22 m- sS|platoon
GE_15cm_IG33_PL|GE|gun|strict|F 20/7 18/7 r4 a- m12 sH|B 22/7 20/7 v1leg a- m11 sHS|platoon
GE_2cm_FlaK38_PL|GE|gun|loose|F 6/5 15/5 r2 a- m12 s-|B 6/5 15/5 v2leg a- m11 s-|platoon
GE_2cm_FlaKvierling_PL|GE|gun|loose|F 9/5 19/5 r2 a- m12 s-|B 9/5 19/5 v2leg a- m11 s-|platoon
GE_5cm_PaK38_PL|GE|gun|strict|F 15/7 9/6 r1 a- m12 sA|B 17/7 11/6 v2leg a- m11 sA|platoon
GE_7.5cm_IG18_PL|GE|gun|strict|F 6/7 13/7 r2 a- m12 sH|B 8/7 15/7 v2leg a- m11 sH|platoon
GE_7.5cm_PaK40_PL|GE|gun|strict|F 22/9 13/7 r2 a- m12 sA|B 24/9 15/7 v2leg a- m11 sAS|platoon
GE_8.8cm_PaK43_PL|GE|gun|strict|F 37/10 14/7 r2 a- m12 s-|B 39/10 16/7 v1leg a- m11 s-|platoon
GE_Conscripts_PL|GE|inf|-|F - 13/2 r4 a- m8 sL|B - 13/1 v5leg a- m8 sL|platoon
GE_MG34_PL|GE|inf|-|F - 14/6 r2 a- m12 s-|B - 14/6 v5leg a- m11 s-|platoon
GE_MG42_PL|GE|inf|-|F - 17/8 r1 a- m12 s-|B - 17/8 v5leg a- m11 s-|platoon
GE_Marder_II_PL|GE|veh|strict|F 22/9 13/3 r3 a10/6 m15/12 sA|B 24/9 15/3 v12track a10/6 m15/12 sAS|platoon
GE_Mark_V_Panther_PL|GE|veh|loose|F 32/10 16/6 r3 a33/16 m- s-|B 33/10 17/6 v13track a32/15 m- s-|platoon
GE_Para_PL|GE|inf|-|F - 15/2 r3 a- m12 sL|B - 15/2 v6leg a- m12 sL|platoon
GE_Pz_IV_H_PL|GE|veh|loose|F 24/9 17/6 r3 a18/12 m- sA|B 24/9 17/6 v12track a18/12 m- sAS|platoon
GE_Rifle_PL|GE|inf|-|F - 13/3 r4 a- m11 sL|B - 13/3 v6leg a- m10 sL|platoon
GE_SdKfz_124_Wespe_PL|GE|veh|strict|F 11/7 16/6 r5 a10/6 m15/12 sH|B 13/7 18/6 v12track a10/6 m15/12 sHS|platoon
GE_Stug_III_PL|GE|veh|strict|F 22/9 13/7 r3 a21/12 m- sA|B 24/9 15/7 v12track a22/13 m- sAS|platoon
GE_VG_PL|GE|inf|-|F - 13/2 r4 a- m11 sL|B - 13/2 v6leg a- m10 sL|platoon
GE_Veteran_PL|GE|inf|-|F - 13/3 r4 a- m12 sL|B - 13/3 v6leg a- m12 sL|platoon
US_.50cal_MG_PL|US|inf|-|F 5/3 18/8 r1 a- m12 s-|B 5/3 18/8 v5leg a- m9 s-|platoon
US_Engineer_PL|US|inf|-|F - 16/2 r4 a- m12 s-|B - 18/2 v6leg a- m11 sS|platoon
US_Green_PL|US|inf|-|F - 15/2 r4 a- m11 s-|B - 15/2 v6leg a- m8 s-|platoon
US_M10_GMC_PL|US|veh|loose|F 23/9 15/6 r2 a21/12 m15 sA|B 24/9 16/6 v14track a22/13 m13 sA|platoon
US_M1917_MG_PL|US|inf|-|F - 15/6 r1 a- m12 s-|B - 15/6 v5leg a- m9 s-|platoon
US_M1919_MG_PL|US|inf|-|F - 13/5 r2 a- m12 s-|B - 13/5 v6leg a- m9 s-|platoon
US_M1_155mm_Howitzer_PL|US|gun|strict|F 20/8 18/7 r4 a- m12 s-|B 22/8 20/7 v0leg a- m9 sS|platoon
US_M1_57mm_AT_Gun_PL|US|gun|strict|F 19/7 10/6 r1 a- m12 sA|B 21/7 12/6 v2leg a- m9 sA|platoon
US_M3_105mm_Howitzer_PL|US|gun|strict|F 11/7 16/7 r3 a- m12 sH|B 13/7 18/7 v2leg a- m9 sHS|platoon
US_M4A1_PL|US|veh|loose|F 19/8 17/6 r2 a22/14 m- s-|B 19/8 17/6 v12track a21/13 m- sS|platoon
US_M4A3_E8_PL|US|veh|loose|F 24/9 17/6 r3 a23/15 m- sA|B 24/9 17/6 v14track a22/14 m- sAS|platoon
US_M4A3_PL|US|veh|loose|F 19/8 17/6 r2 a20/14 m- s-|B 19/8 17/6 v14track a19/13 m- sS|platoon
US_M5A1_PL|US|veh|loose|F 13/7 13/4 r3 a17/13 m- s-|B 11/7 11/4 v16track a19/15 m- s-|platoon
US_M5_3-inch_Gun_PL|US|gun|strict|F 22/9 12/7 r3 a- m12 sA|B 24/9 15/7 v1leg a- m9 sAS|platoon
US_M8_Armored_Car_PL|US|veh|loose|F 13/7 15/4 r2 a11/10 m15 s-|B 14/7 16/4 v19wheel a13/12 m13 s-|platoon
US_Mack_Truck_PL|US|veh|strict|F - - r- a- m9 s-|B - - v10wheel a- m9 sU|platoon
US_Recon_PL|US|inf|-|F - 12/2 r4 a- m11 s-|B - 12/2 v6leg a- m10 s-|platoon
US_Rifle_PL|US|inf|-|F - 16/3 r4 a- m12 s-|B - 16/3 v6leg a- m9 s-|platoon
US_Veteran_PL|US|inf|-|F - 16/3 r4 a- m12 s-|B - 16/3 v6leg a- m10 s-|platoon`;
ok('units.json = contadores impresos (86 unidades)', () => {
  const f = (x) => (x == null ? '-' : Array.isArray(x) ? x.join('/') : String(x));
  const cur = Object.entries(U).map(([k, d]) => { const fr = d.front, bk = d.back;
    return `${k}|${d.side}|${d.kind}|${d.arc || '-'}|F ${f(fr.ap)} ${f(fr.he)} r${f(fr.rof)} a${f(fr.armor)} m${f(fr.morale)} s${fr.sp || '-'}|B ${f(bk.ap)} ${f(bk.he)} v${f(bk.speed)}${bk.mode} a${f(bk.armor)} m${f(bk.morale)} s${bk.sp || '-'}|${d.size}`; });
  const exp = UNIT_SNAP.split('\n');
  assert.strictEqual(cur.length, 86);
  exp.forEach((l, i) => assert.strictEqual(cur[i], l));
  assert.strictEqual(Object.keys(U).filter((k) => U[k].size === 'platoon').length, 40);
});
ok('Engineer activado: moral 11 (Playbook p.9)', () => {
  assert.strictEqual(U.US_Engineer.back.morale, 11); assert.strictEqual(U.US_Engineer_PL.back.morale, 11);
  assert.strictEqual(U.US_Engineer.front.morale, 12);
});
ok('PL comparte con su escuadra blindaje/moral/velocidad/simbolos', () => {
  for (const k of Object.keys(U)) { if (!k.endsWith('_PL')) continue; const s = U[k.slice(0, -3)]; assert(s, k);
    for (const side of ['front', 'back']) for (const p of ['armor', 'morale', 'sp']) assert.deepStrictEqual(U[k][side][p], s[side][p], k + ' ' + side + ' ' + p);
    assert.deepStrictEqual(U[k].back.speed, s.back.speed, k); assert.strictEqual(U[k].back.mode, s.back.mode, k); assert.strictEqual(U[k].kind, s.kind); assert.strictEqual(U[k].arc, s.arc); }
});
ok('Mack Truck PL desengancha el obus (Playbook 44.6: mismo tamano)', () => { assert.strictEqual(U.US_Mack_Truck_PL.unhook, 'US_M1_155mm_Howitzer'); assert(U.US_M1_155mm_Howitzer_PL); });

// ---- Cartas (US29_card01..54) ----
ok('54 cartas de activos vs imagenes', () => {
  const t = (ids) => ids.map((i) => { const c = A.ASSETS[i]; return `${i}:${c.side}:${c.type}${c.smoke ? '+smoke' : ''}`; }).join(' ');
  const rng = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  assert.strictEqual(Object.keys(A.ASSETS).length, 54);
  assert.strictEqual(A.DECK.US.length, 34); assert.strictEqual(A.DECK.GE.length, 20);
  assert.strictEqual(t(rng(1, 54)), [
    '1:US:Counterbattery 2:US:Counterbattery 3:US:Counterbattery 4:US:LightMortars 5:US:LightMortars 6:US:MortarBattery 7:US:MortarBattery+smoke 8:US:MortarBattery+smoke 9:US:MortarBattery+smoke',
    '10:US:MediumBattery 11:US:MediumBattery+smoke 12:US:MediumBattery+smoke 13:US:HeavyBattery+smoke 14:US:HeavyBattery+smoke 15:US:SuperHeavyBattery',
    '16:US:SmokeGrenades 17:US:SmokeGrenades 18:US:SmokeGrenades 19:US:Demolitions 20:US:CommandControl 21:US:CommandControl',
    '22:US:Bazooka 23:US:Bazooka 24:US:Bazooka 25:US:Bazooka 26:US:Bazooka 27:US:Bazooka 28:US:Fighter 29:US:FighterBomber 30:US:FighterBomber 31:US:FighterBomber 32:US:FighterBomber 33:US:FighterBomber 34:US:LetsGo',
    '35:GE:Counterbattery 36:GE:Counterbattery 37:GE:Counterbattery 38:GE:LightBattery 39:GE:MediumBattery+smoke 40:GE:MediumBattery+smoke 41:GE:MediumBattery 42:GE:HeavyBattery 43:GE:HeavyBattery+smoke',
    '44:GE:MortarBattery 45:GE:MortarBattery+smoke 46:GE:Fighter 47:GE:FighterBomber 48:GE:SmokeGrenades 49:GE:Panzerfaust 50:GE:RPzB 51:GE:RPzB 52:GE:RPzB 53:GE:CommandControl 54:GE:CommandControl'].join(' ').replace(/\n/g, ' '));
  for (const i of [22, 23, 24, 25, 26, 27]) assert(A.ASSETS[i].fp === 17 && A.ASSETS[i].minRange === 1 && A.ASSETS[i].maxRange === 2);
  for (const i of [50, 51, 52]) assert(A.ASSETS[i].fp === 33 && A.ASSETS[i].maxRange === 2);
  assert(A.ASSETS[49].fp === 41 && A.ASSETS[49].maxRange === 1 && A.ASSETS[49].ubiquitous);
  for (const i of [4, 5]) { assert(A.ASSETS[i].srMin === 2 && A.ASSETS[i].srMax === 24 && A.ASSETS[i].accuracy === 12); }
  for (const c of Object.values(A.ASSETS)) if (/Battery$/.test(c.type) && c.type !== 'Counterbattery') assert(c.accuracy === 6 && c.accuracyFate === 12, c.id);
});

// ---- Hit markers (Hit_*.png; recuento del buildFile del vmod = 78) ----
ok('Hit markers: efectos y numeros de rally impresos', () => {
  const kinds = HIT.KINDS || []; const tot = kinds.reduce((a, k) => a + k.count, 0);
  if (kinds.length) assert.strictEqual(tot, 78);
  const init = HIT.initialCup(); assert.strictEqual(Object.values(init).reduce((a, b) => a + b, 0), 78);
  assert.strictEqual(init['Broken/Panicked'], 6); assert.strictEqual(init['Shaken/Rattled'], 8); assert.strictEqual(init['UncKill/Rattled'], 4); assert.strictEqual(init['Pinned/UncKill'], 10);
});
ok('Hit markers: rally/F/M', () => {
  const e = (rally, red, F, M) => ({ rally, red, F, M });
  assert.deepStrictEqual(HIT.INF, { Pinned: e(8, false, false, true), Broken: e(12, false, true, true), Shaken: e(6, false, false, false), Suppressed: e(10, false, true, false), UncKill: e(14, true, true, true) });
  assert.deepStrictEqual(HIT.VEH, { Immobilized: e(18, true, false, true), Panicked: e(10, false, true, false), Rattled: e(14, false, false, false), Stunned: e(12, false, true, true), UncKill: e(16, true, true, true) });
});

// ---- Escenarios: cabecera + fuerzas (PDF Scenarios 2025) ----
const SC_SNAP = `0|GE@0:GE_MG34=1,GE@0:GE_MG42=1,GE@0:GE_Rifle_PL=3,GE@0:GE_Stug_III=2,GE@0:GE_Stug_III_PL=1,US@0:US_.50cal_MG=1,US@0:US_Green_PL=1,US@0:US_M1919_MG=2,US@0:US_M4A1_PL=1,US@0:US_M8_Armored_Car=1,US@0:US_Rifle_PL=3|GE@0:Command=2,US@0:Command=2
1|GE@0:GE_8.8cm_PaK43=1,GE@0:GE_MG34_PL=2,GE@0:GE_MG42_PL=1,GE@0:GE_Veteran_PL=6,US@0:US_Green_PL=2,US@0:US_M1919_MG_PL=1,US@0:US_M4A3_PL=2,US@0:US_Rifle_PL=1,US@13:US_Green_PL=2,US@13:US_M1919_MG_PL=1,US@13:US_Rifle_PL=1,US@14:US_Green_PL=2,US@14:US_M1919_MG_PL=1,US@14:US_Rifle_PL=1|GE@0:Command=2,GE@0:Sighting=10,US@0:Command=2,US@13:Command=1,US@14:Command=1
2|GE@0:GE_MG34_PL=6,GE@0:GE_MG42_PL=4,GE@0:GE_Marder_II_PL=2,GE@0:GE_Rifle_PL=8,GE@0:GE_VG_PL=4,GE@0:GE_Veteran_PL=6,GE@8:GE_7.5cm_PaK40_PL=1,GE@8:GE_Rifle_PL=4,GE@8:GE_VG_PL=4,GE@8:GE_Veteran_PL=1,US@0:US_.50cal_MG_PL=1,US@0:US_Engineer_PL=1,US@0:US_Green_PL=3,US@0:US_M1919_MG_PL=4,US@0:US_M1_57mm_AT_Gun_PL=1,US@0:US_Rifle_PL=3,US@0:US_Veteran_PL=3,US@7:US_.50cal_MG_PL=1,US@7:US_Engineer_PL=2,US@7:US_M1917_MG_PL=2,US@7:US_M3_105mm_Howitzer_PL=1|GE@0:Command=6,GE@8:Command=2,US@0:Command=4,US@0:Entrenchments=10,US@0:Sighting=18,US@7:Command=2
3|GE@0:GE_MG34_PL=2,GE@0:GE_MG42_PL=2,GE@0:GE_Para_PL=6,GE@11:GE_MG34_PL=1,GE@11:GE_Para_PL=1,US@0:US_.50cal_MG_PL=1,US@0:US_M1917_MG_PL=1,US@0:US_M1919_MG_PL=1,US@0:US_Rifle_PL=1,US@0:US_Veteran_PL=2,US@10:US_.50cal_MG_PL=1,US@10:US_Green_PL=1,US@10:US_M1917_MG_PL=1,US@10:US_M1919_MG_PL=1,US@10:US_Rifle_PL=1,US@10:US_Veteran_PL=1,US@11:US_M1919_MG_PL=1,US@11:US_Rifle_PL=2,US@11:US_Veteran_PL=1|GE@0:Command=2,GE@0:Entrenchments=6,GE@0:Sighting=22,GE@11:Command=1,US@0:Command=2,US@10:Command=2,US@11:Command=1
4|GE@0:GE_8.8cm_PaK43_PL=1,GE@0:GE_MG34_PL=2,GE@0:GE_MG42_PL=2,GE@0:GE_Para_PL=4,GE@0:GE_Veteran_PL=2,US@0:US_.50cal_MG_PL=1,US@0:US_Engineer_PL=2,US@0:US_M1917_MG_PL=1,US@0:US_M1919_MG_PL=2,US@0:US_M4A3_PL=2,US@0:US_Rifle_PL=3,US@0:US_Veteran_PL=3,US@11:US_M1919_MG_PL=1,US@11:US_Rifle_PL=2,US@11:US_Veteran_PL=1|GE@0:Command=3,GE@0:Entrenchments=4,GE@0:Sighting=26,US@0:Command=4,US@0:Control (German side)=5
5|GE@0:GE_JagdPz_IV=3,GE@10:GE_MG34_PL=2,GE@10:GE_MG42_PL=2,GE@10:GE_Veteran_PL=6,GE@11:GE_Pz_IV_H_PL=1,US@0:US_M10_GMC_PL=2,US@0:US_M1919_MG_PL=2,US@0:US_Rifle_PL=4,US@0:US_Veteran_PL=2,US@10:US_.50cal_MG_PL=2,US@10:US_M1917_MG_PL=2,US@10:US_M1919_MG_PL=2,US@10:US_Rifle_PL=4,US@10:US_Veteran_PL=2|GE@0:Command=1,GE@10:Command=2,GE@11:Command=1,US@0:Command=2,US@0:Control (German side)=5,US@10:Command=2
6|GE@0:GE_15cm_IG33_PL=1,GE@0:GE_MG34_PL=2,GE@0:GE_MG42_PL=2,GE@0:GE_Rifle_PL=3,GE@0:GE_SdKfz_124_Wespe_PL=1,GE@0:GE_VG_PL=3,GE@0:GE_Veteran_PL=3,US@0:US_.50cal_MG_PL=1,US@0:US_M1917_MG_PL=1,US@0:US_M1919_MG_PL=3,US@0:US_M1_57mm_AT_Gun_PL=1,US@0:US_Rifle_PL=3,US@0:US_Veteran_PL=3|GE@0:Command=4,US@0:Command=3,US@0:Control (US side)=4,US@0:Entrenchments=8,US@0:Sighting=14
7|GE@0:GE_2cm_FlaK38=3,GE@0:GE_2cm_FlaK38_PL=1,GE@0:GE_Para=9,US@0:US_Green_PL=6,US@0:US_M1919_MG_PL=1,US@0:US_Rifle_PL=2|GE@0:Command=3,GE@0:Entrenchments=1,GE@0:Pillbox=1,GE@0:Wire=23,US@0:Comm Trench=1,US@0:Command=3,US@0:Control (German side)=6
8|GE@0:GE_2cm_FlaKvierling=3,GE@0:GE_7.5cm_PaK40_PL=1,GE@0:GE_Conscripts_PL=3,GE@0:GE_MG34_PL=2,GE@0:GE_MG42_PL=2,GE@0:GE_VG_PL=3,US@0:US_.50cal_MG_PL=1,US@0:US_Engineer_PL=1,US@0:US_M10_GMC_PL=2,US@0:US_M1917_MG_PL=2,US@0:US_M1919_MG_PL=2,US@0:US_M1_57mm_AT_Gun_PL=2,US@0:US_Mack_Truck_PL=1,US@0:US_Veteran_PL=6,US@8:BR_Churchill_Croc_PL=1,US@8:BR_Churchill_VII_PL=1,US@8:US_Engineer_PL=2|GE@0:Command=4,GE@0:Entrenchments=12,GE@0:Pillbox=8,GE@0:Sighting=28,US@0:Command=4,US@0:Obstacle Breach=2,US@8:Command=2
9|GE@0:GE_5cm_PaK38_PL=1,GE@0:GE_MG34_PL=2,GE@0:GE_MG42_PL=1,GE@0:GE_Stug_III_PL=1,GE@0:GE_Veteran_PL=4,US@0:US_Engineer_PL=3,US@0:US_M1919_MG_PL=1,US@0:US_M5A1_PL=2,US@0:US_M8_Armored_Car_PL=2,US@0:US_Recon_PL=6|GE@0:Command=3,GE@0:Entrenchments=4,GE@0:Sighting=16,US@0:Command=4
10|GE@0:GE_7.5cm_IG18_PL=1,GE@0:GE_MG34_PL=2,GE@0:GE_MG42_PL=1,GE@0:GE_VG_PL=4,GE@11:GE_Mark_V_Panther=1,US@0:US_.50cal_MG_PL=1,US@0:US_M1917_MG_PL=1,US@0:US_M1919_MG_PL=2,US@0:US_M1_57mm_AT_Gun_PL=1,US@0:US_Veteran_PL=6,US@11:US_M4A3_E8_PL=2|GE@0:Bunker=2,GE@0:Command=3,GE@0:Sighting=20,US@0:Command=3,US@11:Command=2
11|GE@0:GE_MG34_PL=3,GE@0:GE_Pz_IV_H=1,GE@0:GE_Rifle_PL=9,US@0:US_Green_PL=3,US@0:US_M1919_MG_PL=2,US@0:US_M4A1=2,US@0:US_M4A3_105=1,US@0:US_M4A3_PL=3,US@0:US_Rifle_PL=2,US@0:US_Veteran_PL=1,US@10:US_Green_PL=2,US@10:US_M1919_MG_PL=2,US@10:US_Rifle_PL=4,US@12:US_M4A3_E8=2,US@12:US_M4A3_E8_PL=1,US@7:US_Green_PL=1,US@7:US_M1919_MG_PL=1,US@7:US_Rifle_PL=2,US@8:US_M1919_MG_PL=3,US@8:US_Rifle_PL=7,US@8:US_Veteran_PL=2|GE@0:Command=1,GE@0:Entrenchments=2,GE@0:Sighting=20,US@0:Command=8
12|GE@0:GE_Mark_VI_Tiger=3,GE@7:GE_MG34_PL=2,GE@7:GE_MG42_PL=1,GE@7:GE_Mark_VI_Tiger=3,GE@7:GE_Rifle_PL=3,GE@7:GE_Veteran_PL=3,GE@9:GE_MG34_PL=2,GE@9:GE_MG42_PL=1,GE@9:GE_Rifle_PL=3,GE@9:GE_Stug_III_PL=1,GE@9:GE_Veteran_PL=3,US@0:US_.50cal_MG_PL=2,US@0:US_AA_Jeep=3,US@0:US_M1917_MG_PL=2,US@0:US_M1919_MG_PL=4,US@0:US_M1_57mm_AT_Gun=3,US@0:US_M5A1_PL=1,US@0:US_M5_3-inch_Gun_PL=1,US@0:US_Rifle_PL=6,US@0:US_Veteran_PL=6|GE@0:Command=1,GE@7:Command=3,GE@9:Command=2,US@0:Command=6,US@0:Entrenchments=10,US@0:Sighting=22
13|GE@0:GE_7.5cm_PaK40=3,GE@0:GE_MG34_PL=3,GE@0:GE_MG42_PL=2,GE@0:GE_Rifle_PL=4,GE@0:GE_Stug_III=1,GE@0:GE_VG_PL=2,GE@0:GE_Veteran_PL=3,US@0:US_.50cal_MG_PL=1,US@0:US_AA_Jeep=3,US@0:US_Engineer_PL=2,US@0:US_Green_PL=3,US@0:US_M1917_MG_PL=2,US@0:US_M1919_MG_PL=4,US@0:US_M4A3_PL=2,US@0:US_M5A1_PL=1,US@0:US_Rifle_PL=3,US@0:US_Veteran_PL=3|GE@0:Command=6,GE@0:Entrenchments=7,GE@0:Sighting=20,US@0:Command=8`;
const SC_HDR = [
  '0 12 16 US GE 1 12345678910 3 2 US [4,24] 0 [49] 0', '1 12 16 GE US 4 RRRRRRRRRR 3 3 US [6,16,31] 1 [53] 1', '2 5 13 US GE 12 111RRRRRRR 3 3 GE [16,20,22,31,34] 1 [] 3',
  '3 9 13 GE US 10 RRRRRRRRRR 3 2 US [8,10,18,25,30] 1 [46,53] 1', '4 9 13 GE US 10 RRRRRRRRRR 3 3 US [10,18,19,22,29] 1 [44,45,47,50,54] 1', '5 9 13 GE US 4 RRRRRRRRRR 3 3 GE [7,10,16,22,28] 1 [38,50,54] 1',
  '6 9 13 US GE 10 RRRRRRRRRR 3 3 GE [27,28,34] 1 [43,48,53] 3', '7 8 13 GE US 7 1114RRRRRR 2 1 US [20,21,32,33,34] 1 [] 1', '8 5 13 GE US 12 RRRRRRRRRR 3 2 US [10,12,16,18,19,23,33] 1 [44,45,49,51,54] 1',
  '9 9 13 GE US 8 RRRRRRRRRR 3 2 US [5,9,17,19,25] 1 [45,50,53] 1', '10 9 14 GE US 12 RRRRRRRRRR 3 2 US [16,19,22,34] 4 [48,50] 2', '11 5 13 GE US 2 337777RRRR 3 2 US [1,11,31] 1 [49] 1',
  '12 5 13 US GE 6 RRRRRRRRRR 3 3 US [7,8,16,18,19,27,34] 4 [38,39,54] 2', '13 3 13 GE US 5 RRRRRRRRRR 3 3 US [16,19] 4 [49] 2'];
const loadSc = (i) => JSON.parse(fs.readFileSync(path.join(__dirname, '../data/scenarios/s' + i + '.json'), 'utf8'));
ok('Escenarios: cabecera (turno, SD, Sniper, Iniciativa, cubos, Mando, Fate, activos)', () => {
  for (let i = 0; i < 14; i++) { const s = loadSc(i);
    const line = [i, s.turn, s.suddenDeath, s.sniper, s.initiative.side, s.initiative.pos, s.orderCubes.join(''), s.commandRadius.US, s.commandRadius.GE, s.fate, JSON.stringify(s.assets.US.cards), s.assets.US.random, JSON.stringify(s.assets.GE.cards), s.assets.GE.random].join(' ');
    assert.strictEqual(line, SC_HDR[i]); }
});
ok('Escenarios: fuerzas y marcadores (recuentos y tamanos _PL/escuadra)', () => {
  const exp = SC_SNAP.split('\n');
  for (let i = 0; i < 14; i++) { const s = loadSc(i); const c = {}, m = {};
    for (const f of s.forces) { const a = f.arrivalTurn || 0;
      for (const u of f.units) { assert(U[u.key], 's' + i + ' unidad desconocida ' + u.key); assert.strictEqual(U[u.key].side, f.side, u.key); const k = f.side + '@' + a + ':' + u.key; c[k] = (c[k] || 0) + u.count; }
      for (const mk of f.markers) { const k = f.side + '@' + a + ':' + mk.type; m[k] = (m[k] || 0) + mk.count; } }
    const kv = (o) => Object.keys(o).sort().map((k) => k + '=' + o[k]).join(',');
    assert.strictEqual(i + '|' + kv(c) + '|' + kv(m), exp[i], 'escenario ' + i); }
});
console.log('data.test.js: ' + n + ' grupos OK');
