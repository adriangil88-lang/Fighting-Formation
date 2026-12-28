'use strict';
// Tablas del bloque S4 escritas A MANO desde scenarios.txt 3950-4902 (escenario 12 «The Momentous Now» y escenario 13 «Hedgerow Hell») contrastadas con las páginas 26-30 de rules/scenarios.pdf rasterizadas.
// NO se importa nada del motor. Procedencia de cada dato:
//  - cajas "Situation Report" / "Victory Conditions" / "Deployment" / "Special Rules": texto de scenarios.txt y página rasterizada (pp. 26 y 28-29);
//  - cartas de las cajas "Forces" (pp. 27, 29, 30): numeritos leídos en la imagen a 130-220 ppp (FP^alcance en caja negra = AP, en blanca = HE; ROF en rombo; blindaje en caja negra abajo a la derecha;
//    moral en caja blanca; letra suelta = acción especial A/L/H...). Los pelotones y escuadras de una misma carta difieren en las cifras (p. ej. StuG III G: pelotón 22/13/3, escuadra 19/10/4);
//  - geometría de mapas (lib/detect_s4.py -> lib/s4_img.json): áreas de entrada alemanas A/B (contorno gris-azul del borde, mapa 12), carreteras grises (mejoradas) y trazado de la carretera
//    Aldenhoven-Jülich con su reparto Norte/Sur (mapa 12), hexes objetivo del mapa 13 (contorno rojo);
//  - brújula impresa: Norte ARRIBA en los mapas 12 y 13 (rosa de los vientos de cada JPG apunta arriba).
const IMG = require('./s4_img.json');
const { K: K3 } = require('./s3_tables');
const card = (name, o) => Object.assign({ name }, o);
const K = Object.assign({}, K3, {
  AT57c: card('M1 57mm AT Gun', { ap: [16, 7], he: [7, 6], rof: 2, mo: 12, sp: 'A' }),
  M3in: card('M5 3-inch Gun', { ap: [22, 9], he: [12, 7], rof: 3, mo: 12, sp: 'A' }),
  AAJeep: card('AA Jeep', { he: [8, 4], rof: 3, mo: 9 }),
  Tiger: card('Mark VI Tiger I', { ap: [24, 9], he: [14, 6], rof: 4, ar: [29, 21] }),
  PaK40sq: card('7.5cm PaK 40', { ap: [19, 9], he: [10, 7], rof: 3, mo: 12, sp: 'A' }),
  StuGsq13: card('StuG III G', { ap: [19, 9], he: [10, 7], rof: 4, ar: [21, 12], sp: 'A' }),
  StuGpl12: card('StuG III G', { ap: [22, 9], he: [13, 7], rof: 3, ar: [21, 12], sp: 'A' }),
});
const G = (side, circ, label, rows, extra) => Object.assign({ side, circ, label, rows, cmd: 0, sight: null, forts: {} }, extra || {});
const R = (c, n, hexes) => ({ c, n, hexes: hexes || null });
// `label` = rótulo EXACTO de la caja Forces tal como lo transcribe data/scenarios/sN.json (sólo se usa para emparejar caja <-> índice de fuerza; las cifras son del PDF)
const TAB = {
  12: {
    map: 12, turn: 5, sd: 13, sniper: 'US', init: { side: 'GE', pos: 6 }, vp: null, cubes: Array(10).fill('R'), cmd: { US: 3, GE: 3 }, air: 'US',
    hands: { US: { cards: [7, 8, 16, 18, 19, 27, 34], rnd: 4 }, GE: { cards: [38, 39, 54], rnd: 2 } }, fate: 'US', obj: [], ctrl0: null, letters: ['A', 'B', 'C'],
    groups: [
      G('US', null, 'Concealed AT guns', [R(K.AT57c, 3)], { zone: 'aside' }),
      G('US', null, 'A, B & C Cos. / I Bn. / 175th Rgt.', [R(K.USVet, 3), R(K.USRifle, 3), R(K.M1919pl, 2)], { zone: 'north12' }),
      G('US', null, 'D Co. / I Bn. / 175th Rgt', [R(K.M1917, 1), R(K.C50pl, 1)], { zone: 'north12' }),
      G('US', null, 'I, K & L Cos. / III Bn. / 175th Rgt.', [R(K.USVet, 3), R(K.USRifle, 3), R(K.M1919pl, 2)], { zone: 'south12' }),
      G('US', null, 'M Co. / III Bn. / 175th Rgt.', [R(K.M1917, 1), R(K.C50pl, 1)], { zone: 'south12' }),
      G('US', null, 'Misc. Support', [R(K.M5A1, 1), R(K.AAJeep, 3)], { zone: 'nonEdge12' }),
      G('US', null, 'Elements of 821st Tank Destroyer Bn.', [R(K.M3in, 1)], { cmd: 6, sight: { wire: 8, hidden: 8, false: 6 }, forts: { entrenchments: 10 }, zone: 'nonEdge12' }),
      G('GE', null, 'Elements of 301st Heavy Pz. Abt.', [R(K.Tiger, 3, ['O23', 'O24', 'P24'])], { cmd: 1, zone: 'fixed' }),
      G('GE', 7, 'I & II Bn. / 694th Rgt. / 340th VG Div.', [R(K.GEVet, 3), R(K.GERifle, 3), R(K.MG34pl, 2), R(K.MG42pl, 1)], { zone: 'entryB12' }),
      G('GE', 7, 'Reinforcing Elements of 301st Heavy Pz. Abt.', [R(K.Tiger, 3)], { cmd: 3, zone: 'entryB12' }),
      G('GE', 9, 'I & II Bn. / 695th Rgt. / 340th VG Div.', [R(K.GEVet, 3), R(K.GERifle, 3), R(K.MG34pl, 2), R(K.MG42pl, 1)], { zone: 'entryA12' }),
      G('GE', 9, 'Reinforcing Elements of 341st Assault Gun Bde.', [R(K.StuGpl12, 1)], { cmd: 2, zone: 'entryA12' }),
    ],
  },
  13: {
    map: 13, turn: 3, sd: 13, sniper: 'GE', init: { side: 'US', pos: 5 }, vp: -14, cubes: Array(10).fill('R'), cmd: { US: 3, GE: 3 }, air: 'US',
    hands: { US: { cards: [16, 19], rnd: 4 }, GE: { cards: [49], rnd: 2 } }, fate: 'US', obj: IMG.obj13, ctrl0: 'GE', letters: ['A', 'B', 'C', 'D', 'E', 'F'],
    // todos los grupos son "S" (el reparto en inicio/refuerzos lo decide cada jugador, reglas D y E); zone = zona de colocación tanto inicial como de refuerzo
    groups: [
      G('US', null, 'Co. A (Battalion Infantry Companies)', [R(K.USVet, 1), R(K.USRifle, 1), R(K.Green, 1), R(K.M1919pl, 1)], { zone: 'usEntry13', co: true }),
      G('US', null, 'Co. B (Battalion Infantry Companies)', [R(K.USVet, 1), R(K.USRifle, 1), R(K.Green, 1), R(K.M1919pl, 1)], { zone: 'usEntry13', co: true }),
      G('US', null, 'Co. C (Battalion Infantry Companies)', [R(K.USVet, 1), R(K.USRifle, 1), R(K.Green, 1), R(K.M1919pl, 1)], { zone: 'usEntry13', co: true }),
      G('US', null, 'Co. D (Battalion Infantry Companies)', [R(K.Eng, 2), R(K.M1917, 2)], { cmd: 4, zone: 'usEntry13', co: true }),
      G('US', null, 'Regimental Attachments - Heavy Weapons', [R(K.M1919pl, 1), R(K.C50pl, 1)], { cmd: 2, zone: 'usEntry13' }),
      G('US', null, 'Regimental Attachments - Cannon Co.', [R(K.M5A1, 1), R(K.AAJeep, 3)], { zone: 'usEntry13' }),
      G('US', null, 'Divisional Attachments - Elements of Tank Bn.', [R(K.M4A3, 2)], { cmd: 2, zone: 'usEntry13' }),
      G('GE', null, 'Deployment Resources', [], { sight: { roadblock: 4, mines: 7, hidden: 6, false: 3 }, forts: { entrenchments: 7 }, zone: 'ge3', res: true }),
      G('GE', null, '1st Co. (Reduced)', [R(K.GEVet, 1), R(K.GERifle, 1), R(K.MG34pl, 1)], { zone: 'ge3', co: true }),
      G('GE', null, '2nd Co. (Reduced)', [R(K.GEVet, 1), R(K.GERifle, 1), R(K.MG34pl, 1)], { zone: 'ge3', co: true }),
      G('GE', null, '3rd Co. (Reduced)', [R(K.GEVet, 1), R(K.VG, 1), R(K.MG34pl, 1)], { zone: 'ge3', co: true }),
      G('GE', null, '4th Co. (Reduced)', [R(K.GERifle, 2), R(K.VG, 1)], { cmd: 4, zone: 'ge3', co: true }),
      G('GE', null, 'Regimental Attachments - Heavy Weapons', [R(K.PaK40sq, 3), R(K.MG42pl, 2)], { cmd: 1, zone: 'ge3' }),
      G('GE', null, 'Divisional Attachments - Assault Guns', [R(K.StuGsq13, 1)], { cmd: 1, zone: 'ge3' }),
    ],
  },
};
const NORTH_RIGHT = {};   // mapas 12 y 13: Norte arriba
module.exports = { TAB, K, IMG, NORTH_RIGHT };
