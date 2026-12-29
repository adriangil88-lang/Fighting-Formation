'use strict';
// Transcripción independiente de los contadores de PELOTÓN (*_PL_front/back.png del vmod, ampliados x3 y leídos a mano).
// F(ap,he,rof,armor,morale,sp) = cara frontal; B(ap,he,speed,armor,morale,sp) = dorso. ap/he=[FP,rango]; armor/morale = n | [frente,flanco] | null
const T = {};
const F = (ap, he, rof, armor, morale, sp) => ({ ap, he, rof, armor, morale, sp: sp || '' });
const B = (ap, he, speed, armor, morale, sp) => ({ ap, he, speed, armor, morale, sp: sp || '' });
const p = (k, f, b) => { T[k] = { front: f, back: b }; };
// ---- hoja 0
p('BR_Churchill_Croc_PL', F([19, 8], [16, 6], 3, [30, 24], null, 'F'), B([19, 8], [16, 6], 6, [28, 22], null, 'FS'));
p('BR_Churchill_VII_PL', F([19, 8], [17, 6], 3, [30, 24], null, ''), B([19, 8], [17, 6], 7, [28, 22], null, 'S'));
p('GE_15cm_IG33_PL', F([20, 7], [18, 7], 4, null, 12, 'H'), B([22, 7], [20, 7], 1, null, 11, 'HS'));
p('GE_2cm_FlaK38_PL', F([6, 5], [15, 5], 2, null, 12, ''), B([6, 5], [15, 5], 2, null, 11, ''));
p('GE_2cm_FlaKvierling_PL', F([9, 5], [19, 5], 2, null, 12, ''), B([9, 5], [19, 5], 2, null, 11, ''));
p('GE_5cm_PaK38_PL', F([15, 7], [9, 6], 1, null, 12, 'A'), B([17, 7], [11, 6], 2, null, 11, 'A'));
p('GE_7.5cm_IG18_PL', F([6, 7], [13, 7], 2, null, 12, 'H'), B([8, 7], [15, 7], 2, null, 11, 'H'));
p('GE_7.5cm_PaK40_PL', F([22, 9], [13, 7], 2, null, 12, 'A'), B([24, 9], [15, 7], 2, null, 11, 'AS'));
// ---- hoja 1
p('GE_8.8cm_PaK43_PL', F([37, 10], [14, 7], 2, null, 12), B([39, 10], [16, 7], 1, null, 11));
p('GE_Conscripts_PL', F(null, [13, 2], 4, null, 8, 'L'), B(null, [13, 1], 5, null, 8, 'L'));
p('GE_MG34_PL', F(null, [14, 6], 2, null, 12), B(null, [14, 6], 5, null, 11));
p('GE_MG42_PL', F(null, [17, 8], 1, null, 12), B(null, [17, 8], 5, null, 11));
p('GE_Marder_II_PL', F([22, 9], [13, 3], 3, [10, 6], [15, 12], 'A'), B([24, 9], [15, 3], 12, [10, 6], [15, 12], 'AS'));
p('GE_Mark_V_Panther_PL', F([32, 10], [16, 6], 3, [33, 16], null), B([33, 10], [17, 6], 13, [32, 15], null));
p('GE_Para_PL', F(null, [15, 2], 3, null, 12, 'L'), B(null, [15, 2], 6, null, 12, 'L'));
p('GE_Pz_IV_H_PL', F([24, 9], [17, 6], 3, [18, 12], null, 'A'), B([24, 9], [17, 6], 12, [18, 12], null, 'AS'));
// ---- hoja 2
p('GE_Rifle_PL', F(null, [13, 3], 4, null, 11, 'L'), B(null, [13, 3], 6, null, 10, 'L'));
p('GE_SdKfz_124_Wespe_PL', F([11, 7], [16, 6], 5, [10, 6], [15, 12], 'H'), B([13, 7], [18, 6], 12, [10, 6], [15, 12], 'HS'));
p('GE_Stug_III_PL', F([22, 9], [13, 7], 3, [21, 12], null, 'A'), B([24, 9], [15, 7], 12, [22, 13], null, 'AS'));
p('GE_VG_PL', F(null, [13, 2], 4, null, 11, 'L'), B(null, [13, 2], 6, null, 10, 'L'));
p('GE_Veteran_PL', F(null, [13, 3], 4, null, 12, 'L'), B(null, [13, 3], 6, null, 12, 'L'));
p('US_.50cal_MG_PL', F([5, 3], [18, 8], 1, null, 12), B([5, 3], [18, 8], 5, null, 9));
p('US_Engineer_PL', F(null, [16, 2], 4, null, 12), B(null, [18, 2], 6, null, 10, 'S')); // vmod: dorso moral 10; Playbook p.9: 11 (DISC-engineer)
p('US_Green_PL', F(null, [15, 2], 4, null, 11), B(null, [15, 2], 6, null, 8));
// ---- hoja 3
p('US_M10_GMC_PL', F([23, 9], [15, 6], 2, [21, 12], 15, 'A'), B([24, 9], [16, 6], 14, [22, 13], 13, 'A'));
p('US_M1917_MG_PL', F(null, [15, 6], 1, null, 12), B(null, [15, 6], 5, null, 9));
p('US_M1919_MG_PL', F(null, [13, 5], 2, null, 12), B(null, [13, 5], 6, null, 9));
p('US_M1_155mm_Howitzer_PL', F([20, 8], [18, 7], 4, null, 12), B([22, 8], [20, 7], 0, null, 9, 'S'));
p('US_M1_57mm_AT_Gun_PL', F([19, 7], [10, 6], 1, null, 12, 'A'), B([21, 7], [12, 6], 2, null, 9, 'A'));
p('US_M3_105mm_Howitzer_PL', F([11, 7], [16, 7], 3, null, 12, 'H'), B([13, 7], [18, 7], 2, null, 9, 'HS'));
p('US_M4A1_PL', F([19, 8], [17, 6], 2, [22, 14], null), B([19, 8], [17, 6], 12, [21, 13], null, 'S'));
p('US_M4A3_PL', F([19, 8], [17, 6], 2, [20, 14], null), B([19, 8], [17, 6], 14, [19, 13], null, 'S'));
// ---- hoja 4
p('US_M4A3_E8_PL', F([24, 9], [17, 6], 3, [23, 15], null, 'A'), B([24, 9], [17, 6], 14, [22, 14], null, 'AS'));
// OJO: la imagen US_M5A1_PL_back.png del vmod es la del ESCUADRA (1 barra, 11^7 11^4); se transcribe tal cual y se registra como DISC-m5a1pl
p('US_M5A1_PL', F([13, 7], [13, 4], 3, [17, 13], null), B([11, 7], [11, 4], 16, [19, 15], null));
p('US_M5_3-inch_Gun_PL', F([22, 9], [12, 7], 3, null, 12, 'A'), B([24, 9], [15, 7], 1, null, 9, 'AS'));
p('US_M8_Armored_Car_PL', F([13, 7], [15, 4], 2, [11, 10], 15), B([14, 7], [16, 4], 19, [13, 12], 13));
p('US_Mack_Truck_PL', F(null, null, null, null, 9), B(null, null, 10, null, 9, 'U'));
p('US_Recon_PL', F(null, [12, 2], 4, null, 11), B(null, [12, 2], 6, null, 10));
p('US_Rifle_PL', F(null, [16, 3], 4, null, 12), B(null, [16, 3], 6, null, 9));
p('US_Veteran_PL', F(null, [16, 3], 4, null, 12), B(null, [16, 3], 6, null, 10));
module.exports = T;
