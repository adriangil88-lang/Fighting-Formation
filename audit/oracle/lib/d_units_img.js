'use strict';
// Transcripción INDEPENDIENTE de los contadores (imágenes *_SQ_front/back.png del módulo VASSAL, ampliadas x3 y leídas a mano).
// Formato: [kind, arc, front{ap,he,rof,armor,morale,sp}, back{ap,he,speed,mode,armor,morale,sp}]
// ap/he = [FP, rango]; armor = n | [frente,flanco]; arc: 'L' círculo (loose) / 'S' triángulo (strict) / null (infantería)
// Las imágenes de escuadra (SQ) y pelotón (PL) son idénticas píxel a píxel (salvo la cara frontal del Engineer), así que PL hereda.
const T = {};
const u = (k, kind, arc, f, b) => { T[k] = { kind, arc, front: f, back: b }; };
// ---- hoja 0
u('BR_Churchill_Croc', 'veh', 'L', { ap: [16, 8], he: [13, 6], rof: 4, armor: [30, 24], sp: 'F' }, { ap: [16, 8], he: [13, 6], speed: 6, mode: 'track', armor: [28, 22], sp: 'FS' });
u('BR_Churchill_VII', 'veh', 'L', { ap: [16, 8], he: [14, 6], rof: 4, armor: [30, 24], sp: '' }, { ap: [16, 8], he: [14, 6], speed: 7, mode: 'track', armor: [28, 22], sp: 'S' });
u('GE_15cm_IG33', 'gun', 'S', { ap: [17, 7], he: [15, 7], rof: 5, morale: 12, sp: 'H' }, { ap: [19, 7], he: [17, 7], speed: 1, mode: 'leg', morale: 11, sp: 'HS' });
u('GE_2cm_FlaK38', 'gun', 'L', { ap: [3, 5], he: [12, 5], rof: 3, morale: 12, sp: '' }, { ap: [3, 5], he: [12, 5], speed: 2, mode: 'leg', morale: 11, sp: '' });
u('GE_2cm_FlaKvierling', 'gun', 'L', { ap: [6, 5], he: [16, 5], rof: 3, morale: 12, sp: '' }, { ap: [6, 5], he: [16, 5], speed: 2, mode: 'leg', morale: 11, sp: '' });
u('GE_5cm_PaK38', 'gun', 'S', { ap: [12, 7], he: [6, 6], rof: 2, morale: 12, sp: 'A' }, { ap: [14, 7], he: [8, 6], speed: 2, mode: 'leg', morale: 11, sp: 'A' });
u('GE_7.5cm_IG18', 'gun', 'S', { ap: [3, 7], he: [10, 7], rof: 3, morale: 12, sp: 'H' }, { ap: [5, 7], he: [12, 7], speed: 2, mode: 'leg', morale: 11, sp: 'H' });
u('GE_7.5cm_PaK40', 'gun', 'S', { ap: [19, 9], he: [10, 7], rof: 3, morale: 12, sp: 'A' }, { ap: [21, 9], he: [12, 7], speed: 2, mode: 'leg', morale: 11, sp: 'AS' });
// ---- hoja 1
u('GE_8.8cm_PaK43', 'gun', 'S', { ap: [34, 10], he: [11, 7], rof: 3, morale: 12, sp: '' }, { ap: [36, 10], he: [13, 7], speed: 1, mode: 'leg', morale: 11, sp: '' });
u('GE_Conscripts', 'inf', null, { he: [8, 2], rof: 5, morale: 8, sp: 'L' }, { he: [8, 1], speed: 5, mode: 'leg', morale: 8, sp: 'L' });
u('GE_Crew', 'inf', null, { he: [4, 1], rof: 6, morale: 11, sp: '' }, { he: [4, 1], speed: 5, mode: 'leg', morale: 10, sp: '' });
u('GE_JagdPz_IV', 'veh', 'S', { ap: [19, 9], he: [11, 3], rof: 4, armor: [25, 13], sp: 'A' }, { ap: [21, 9], he: [13, 3], speed: 12, mode: 'track', armor: [26, 14], sp: 'AS' });
u('GE_MG34', 'inf', null, { he: [9, 6], rof: 3, morale: 12, sp: '' }, { he: [9, 6], speed: 5, mode: 'leg', morale: 11, sp: '' });
u('GE_MG42', 'inf', null, { he: [11, 8], rof: 2, morale: 12, sp: '' }, { he: [11, 8], speed: 5, mode: 'leg', morale: 11, sp: '' });
u('GE_Marder_II', 'veh', 'S', { ap: [19, 9], he: [10, 3], rof: 4, armor: [10, 6], morale: [15, 12], sp: 'A' }, { ap: [21, 9], he: [12, 3], speed: 12, mode: 'track', armor: [10, 6], morale: [15, 12], sp: 'AS' });
u('GE_Mark_VI_Tiger', 'veh', 'L', { ap: [24, 9], he: [14, 6], rof: 4, armor: [29, 21], sp: '' }, { ap: [25, 9], he: [15, 6], speed: 10, mode: 'track', armor: [27, 19], sp: '' });
// ---- hoja 2
u('GE_Mark_V_Panther', 'veh', 'L', { ap: [29, 10], he: [13, 6], rof: 4, armor: [33, 16], sp: '' }, { ap: [30, 10], he: [14, 6], speed: 13, mode: 'track', armor: [32, 15], sp: '' });
u('GE_Para', 'inf', null, { he: [9, 2], rof: 4, morale: 12, sp: 'L' }, { he: [9, 2], speed: 6, mode: 'leg', morale: 12, sp: 'L' });
u('GE_Pz_IV_H', 'veh', 'L', { ap: [21, 9], he: [14, 6], rof: 4, armor: [18, 12], sp: 'A' }, { ap: [21, 9], he: [14, 6], speed: 12, mode: 'track', armor: [18, 12], sp: 'AS' });
u('GE_Rifle', 'inf', null, { he: [8, 3], rof: 5, morale: 11, sp: 'L' }, { he: [8, 3], speed: 6, mode: 'leg', morale: 10, sp: 'L' });
u('GE_SdKfz_124_Wespe', 'veh', 'S', { ap: [8, 7], he: [13, 6], rof: 6, armor: [10, 6], morale: [15, 12], sp: 'H' }, { ap: [10, 7], he: [15, 6], speed: 12, mode: 'track', armor: [10, 6], morale: [15, 12], sp: 'HS' });
u('GE_Stug_III', 'veh', 'S', { ap: [19, 9], he: [10, 7], rof: 4, armor: [21, 12], sp: 'A' }, { ap: [21, 9], he: [12, 7], speed: 12, mode: 'track', armor: [22, 13], sp: 'AS' });
u('GE_VG', 'inf', null, { he: [8, 2], rof: 5, morale: 11, sp: 'L' }, { he: [8, 2], speed: 6, mode: 'leg', morale: 10, sp: 'L' });
u('GE_Veteran', 'inf', null, { he: [8, 3], rof: 5, morale: 12, sp: 'L' }, { he: [8, 3], speed: 6, mode: 'leg', morale: 12, sp: 'L' });
// ---- hoja 3
u('US_.50cal_MG', 'inf', null, { ap: [2, 3], he: [12, 8], rof: 2, morale: 12, sp: '' }, { ap: [2, 3], he: [12, 8], speed: 5, mode: 'leg', morale: 9, sp: '' });
u('US_AA_Jeep', 'veh', null, { he: [8, 4], rof: 3, morale: 9, sp: '' }, { he: [8, 4], speed: 20, mode: 'wheel', morale: 9, sp: '' });
u('US_Crew', 'inf', null, { he: [4, 1], rof: 6, morale: 10, sp: '' }, { he: [4, 1], speed: 5, mode: 'leg', morale: 9, sp: '' });
u('US_Engineer', 'inf', null, { he: [10, 2], rof: 5, morale: 12, sp: '' }, { he: [12, 2], speed: 6, mode: 'leg', morale: 10, sp: 'S' }); // imagen vmod: moral dorso 10; Playbook p.9 (platoon) 11 -> ver DISC-engineer
u('US_Green', 'inf', null, { he: [9, 2], rof: 5, morale: 11, sp: '' }, { he: [9, 2], speed: 6, mode: 'leg', morale: 8, sp: '' });
u('US_M10_GMC', 'veh', 'L', { ap: [20, 9], he: [12, 6], rof: 3, armor: [21, 12], morale: 15, sp: 'A' }, { ap: [21, 9], he: [13, 6], speed: 14, mode: 'track', armor: [22, 13], morale: 13, sp: 'A' });
u('US_M1917_MG', 'inf', null, { he: [10, 6], rof: 2, morale: 12, sp: '' }, { he: [10, 6], speed: 5, mode: 'leg', morale: 9, sp: '' });
u('US_M1919_MG', 'inf', null, { he: [8, 5], rof: 3, morale: 12, sp: '' }, { he: [8, 5], speed: 6, mode: 'leg', morale: 9, sp: '' });
// ---- hoja 4
u('US_M1_155mm_Howitzer', 'gun', 'S', { ap: [17, 8], he: [15, 7], rof: 5, morale: 12, sp: '' }, { ap: [19, 8], he: [17, 7], speed: 0, mode: 'leg', morale: 9, sp: 'S' });
u('US_M1_57mm_AT_Gun', 'gun', 'S', { ap: [16, 7], he: [7, 6], rof: 2, morale: 12, sp: 'A' }, { ap: [18, 7], he: [9, 6], speed: 2, mode: 'leg', morale: 9, sp: 'A' });
u('US_M3_105mm_Howitzer', 'gun', 'S', { ap: [8, 7], he: [13, 7], rof: 4, morale: 12, sp: 'H' }, { ap: [10, 7], he: [15, 7], speed: 2, mode: 'leg', morale: 9, sp: 'HS' });
u('US_M4A1', 'veh', 'L', { ap: [16, 8], he: [14, 6], rof: 3, armor: [22, 14], sp: '' }, { ap: [16, 8], he: [14, 6], speed: 12, mode: 'track', armor: [21, 13], sp: 'S' });
u('US_M4A3', 'veh', 'L', { ap: [16, 8], he: [14, 6], rof: 3, armor: [20, 14], sp: '' }, { ap: [16, 8], he: [14, 6], speed: 14, mode: 'track', armor: [19, 13], sp: 'S' });
u('US_M4A3_105', 'veh', 'L', { ap: [9, 8], he: [16, 6], rof: 5, armor: [23, 15], sp: 'H' }, { ap: [10, 8], he: [17, 6], speed: 14, mode: 'track', armor: [22, 14], sp: 'HS' });
u('US_M4A3_E8', 'veh', 'L', { ap: [21, 9], he: [14, 6], rof: 4, armor: [23, 15], sp: 'A' }, { ap: [21, 9], he: [14, 6], speed: 14, mode: 'track', armor: [22, 14], sp: 'AS' });
u('US_M5A1', 'veh', 'L', { ap: [10, 7], he: [10, 4], rof: 4, armor: [17, 13], sp: '' }, { ap: [11, 7], he: [11, 4], speed: 16, mode: 'track', armor: [19, 15], sp: '' });
// ---- hoja 5
u('US_M5_3-inch_Gun', 'gun', 'S', { ap: [19, 9], he: [10, 7], rof: 4, morale: 12, sp: 'A' }, { ap: [21, 9], he: [12, 7], speed: 1, mode: 'leg', morale: 9, sp: 'AS' });
u('US_M8_Armored_Car', 'veh', 'L', { ap: [10, 7], he: [12, 4], rof: 3, armor: [11, 10], morale: 15, sp: '' }, { ap: [11, 7], he: [13, 4], speed: 19, mode: 'wheel', armor: [13, 12], morale: 13, sp: '' });
u('US_Mack_Truck', 'veh', null, { morale: 9, sp: '' }, { speed: 10, mode: 'wheel', morale: 9, sp: 'U' });
u('US_Recon', 'inf', null, { he: [7, 2], rof: 5, morale: 11, sp: '' }, { he: [7, 2], speed: 6, mode: 'leg', morale: 10, sp: '' });
u('US_Rifle', 'inf', null, { he: [10, 3], rof: 5, morale: 12, sp: '' }, { he: [10, 3], speed: 6, mode: 'leg', morale: 9, sp: '' });
u('US_Veteran', 'inf', null, { he: [10, 3], rof: 5, morale: 12, sp: '' }, { he: [10, 3], speed: 6, mode: 'leg', morale: 10, sp: '' });
module.exports = T;
