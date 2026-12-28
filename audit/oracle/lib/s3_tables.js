'use strict';
// Tablas del bloque S3 escritas A MANO desde scenarios.txt 2700-3950 (escenarios 8 (reglas y cajas), 9, 10 y 11) contrastadas con las páginas 18-25 de rules/scenarios.pdf rasterizadas.
// NO se importa nada del motor. Procedencia de cada dato:
//  - cajas "Situation Report" / "Victory Conditions" / "Deployment" / "Special Rules": texto de scenarios.txt y página rasterizada;
//  - cartas de las cajas "Forces": numeritos leídos en la imagen a 150-170 ppp (FP^alcance en caja negra = AP, en blanca = HE; ROF en rombo; blindaje en caja negra abajo a la derecha;
//    moral en caja blanca; letra suelta = acción especial A/F/H/L del dibujo);
//  - geometría de mapas (lib/detect_s3.py -> lib/s3_img.json): campo de minas anti-vehículo (polígono de la línea roja discontinua), 10 hexes del Fuerte (muro gris del dibujo),
//    portal este (contorno naranja), discos "B" del arroyo (mapa 9), franjas verdes de entrada del borde (mapa 11, rótulos de izquierda a derecha en la imagen), área de la
//    Trinchera de Comunicación (línea marrón cerrada) y objetivos (contorno rojo/naranja);
//  - brújula impresa: Norte a la ARRIBA en los mapas 8 y 10; a la DERECHA en los mapas 9 y 11 (rosa de los vientos de cada JPG: la "N" apunta arriba en 8 y 10, a la derecha en 9 y 11).
const IMG = require('./s3_img.json');
const { K: K2 } = require('./s2_tables');
const card = (name, o) => Object.assign({ name }, o);
const K = Object.assign({}, K2, {
  // escenario 8
  M10: card('M10 GMC', { ap: [23, 9], he: [15, 6], rof: 2, ar: [21, 12], mo: 15, sp: 'A' }),
  Mack: card('Mack Truck', { mo: 9 }),
  Churchill: card('Churchill VII', { ap: [19, 8], he: [17, 6], rof: 3, ar: [30, 24], sp: '' }),
  Croc: card('Churchill Crocodile', { ap: [19, 8], he: [16, 6], rof: 3, ar: [30, 24], sp: 'F' }),
  Conscripts: card('Conscripts', { he: [13, 2], rof: 4, mo: 8, sp: 'L' }),
  Flak: card('2cm FlaKvierling 38', { ap: [6, 5], he: [16, 5], rof: 3, mo: 12 }),
  PaK40: card('7.5cm PaK 40', { ap: [22, 9], he: [13, 7], rof: 2, mo: 12, sp: 'A' }),
  // escenario 9
  Recon: card('Recon', { he: [12, 2], rof: 4, mo: 11 }),
  M8pl: card('M8 Armored Car', { ap: [13, 7], he: [15, 4], rof: 2, ar: [11, 10], mo: 15 }),
  M5A1: card('M5A1', { ap: [13, 7], he: [13, 4], rof: 3, ar: [17, 13] }),
  PaK38: card('5cm PaK 38', { ap: [15, 7], he: [9, 6], rof: 1, mo: 12, sp: 'A' }),
  // escenarios 10 y 11
  E8pl: card('M4A3 E8', { ap: [24, 9], he: [17, 6], rof: 3, ar: [23, 15], sp: 'A' }),
  E8sq: card('M4A3 E8', { ap: [21, 9], he: [14, 6], rof: 4, ar: [23, 15], sp: 'A' }),
  Panther: card('Mark V Panther', { ap: [29, 10], he: [13, 6], rof: 4, ar: [33, 16] }),
  IG18: card('7.5cm IG 18', { ap: [6, 7], he: [13, 7], rof: 2, mo: 12, sp: 'H' }),
  M4A3_105: card('M4A3 (105)', { ap: [9, 8], he: [16, 6], rof: 5, ar: [23, 15], sp: 'H' }),
  M4A1: card('M4A1', { ap: [16, 8], he: [14, 6], rof: 3, ar: [22, 14] }),
  PzIVHsq: card('Pz IV H', { ap: [21, 9], he: [14, 6], rof: 4, ar: [18, 12], sp: 'A' }),
});
const G = (side, circ, label, rows, extra) => Object.assign({ side, circ, label, rows, cmd: 0, sight: null, forts: {} }, extra || {});
const R = (c, n, hexes) => ({ c, n, hexes: hexes || null });
// circ = turno ABSOLUTO de llegada. En el escenario 11 los círculos (2, 3, 5, 7) están impresos como turnos tras el inicio (la partida empieza en el 5): llegan en 7, 8, 10 y 12 (límite sc11-reinf-a2)
const TAB = {
  8: {
    map: 8, turn: 5, sd: 13, sniper: 'GE', init: { side: 'US', pos: 12 }, vp: null, cubes: Array(10).fill('R'), cmd: { US: 3, GE: 2 }, air: 'US',
    hands: { US: { cards: [10, 12, 16, 18, 19, 23, 33], rnd: 1 }, GE: { cards: [44, 45, 49, 51, 54], rnd: 1 } }, fate: 'US', obj: ['L16'], ctrl0: null, letters: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
    groups: [
      G('GE', null, 'Elements of Fortress Grenadier Rgt. / 343rd Inf. Div.', [R(K.VG, 3), R(K.Conscripts, 3), R(K.MG34pl, 2), R(K.MG42pl, 2)], { cmd: 4, sight: { wire: 4, mines: 8, hidden: 8, false: 8 }, forts: { pillbox: 8, entrenchments: 12 }, zone: 'east8' }),
      G('GE', null, 'Attached AA and AT Weapons', [R(K.Flak, 3), R(K.PaK40, 1)], { zone: 'east8' }),
      G('US', null, 'Cos. B & C / I Bn. / 116th Rgt.', [R(K.USVet, 6), R(K.M1919pl, 2)], { cmd: 4, zone: 'west8' }),
      G('US', null, 'Attached Heavy Weapons', [R(K.M1917, 2), R(K.C50pl, 1), R(K.AT57, 2)], { zone: 'west8' }),
      G('US', null, 'Battery, 333rd Field Art. Bn.', [R(K.Mack, 1)], { zone: 'west8' }),
      G('US', null, 'Co. C / 644th Tank Destroyer Bn.', [R(K.M10, 2)], { zone: 'west8' }),
      G('US', null, 'Elements of Co. B / 121st Engineer Combat Bn.', [R(K.Eng, 1)], { zone: 'west8' }),
      G('US', null, 'Obstacle Breaches', [], { forts: { obstacleBreach: 2 }, zone: 'breach8' }),
      G('US', 8, 'Elements B Squadron / 141st Rgt. Royal Armoured Corps w/attached Engineers, Co. B / 121st Engineer Combat Bn.', [R(K.Croc, 1), R(K.Churchill, 1), R(K.Eng, 2)], { cmd: 2, zone: 'edgeW8' }),
    ],
  },
  9: {
    map: 9, turn: 9, sd: 13, sniper: 'GE', init: { side: 'US', pos: 8 }, vp: 0, cubes: Array(10).fill('R'), cmd: { US: 3, GE: 2 }, air: 'US',
    hands: { US: { cards: [5, 9, 17, 19, 25], rnd: 1 }, GE: { cards: [45, 50, 53], rnd: 1 } }, fate: 'US', obj: [], ctrl0: null, letters: ['A', 'B'],
    groups: [
      G('GE', null, 'Elements of 183rd VG Div.', [R(K.GEVet, 4), R(K.MG34pl, 2), R(K.MG42pl, 1)], { cmd: 3, sight: { wire: 4, mines: 4, hidden: 4, false: 4 }, forts: { entrenchments: 4 }, zone: 'noRow12' }),
      G('GE', null, 'Attached Heavy Weapons', [R(K.StuGpl, 1), R(K.PaK38, 1)], { zone: 'noRow12' }),
      G('US', null, 'Dismounted Troops 113th Cav. Recce.', [R(K.Recon, 6)], { cmd: 4, zone: 'south9' }),
      G('US', null, 'Mounted Troops 113th Cav. Recce.', [R(K.M8pl, 2), R(K.M5A1, 2)], { zone: 'south9' }),
      G('US', null, 'B Co. / 82nd Eng. Combat Bn.', [R(K.Eng, 3), R(K.M1919pl, 1)], { zone: 'south9' }),
    ],
  },
  10: {
    map: 10, turn: 9, sd: 14, sniper: 'GE', init: { side: 'US', pos: 12 }, vp: 0, cubes: Array(10).fill('R'), cmd: { US: 3, GE: 2 }, air: 'US',
    hands: { US: { cards: [16, 19, 22, 34], rnd: 4 }, GE: { cards: [48, 50], rnd: 2 } }, fate: 'US', obj: [], ctrl0: null, letters: ['A'],
    groups: [
      G('GE', null, 'Bn. Elements of 689th Gren. Rgt. / 246th VG Div. and Attached Weapons', [R(K.VG, 4), R(K.MG34pl, 2), R(K.MG42pl, 1), R(K.IG18, 1)], { cmd: 3, sight: { roadblock: 4, hidden: 8, false: 8 }, forts: { bunker: 2 }, zone: 'lettersD_R' }),
      G('US', null, 'A & B Cos. / I Bn. / 116th Rgt.', [R(K.USVet, 6), R(K.M1919pl, 2)], { cmd: 3, zone: 'lettersA_B' }),
      G('US', null, 'Attached Heavy Weapons', [R(K.M1917, 1), R(K.C50pl, 1), R(K.AT57, 1)], { zone: 'lettersA_B' }),
      G('GE', 11, 'Supporting Armor – Elements of 24th Pz. Rgt. / 116th Pz Div.', [R(K.Panther, 1)], { zone: 'north10' }),
      G('US', 11, 'Supporting Armor – Elements of 66th Arm. Rgt. / 2nd Arm. Div.', [R(K.E8pl, 2)], { cmd: 2, zone: 'south10' }),
    ],
  },
  11: {
    map: 11, turn: 5, sd: 13, sniper: 'GE', init: { side: 'US', pos: 2 }, vp: -12, cubes: [3, 3, 7, 7, 7, 7, 'R', 'R', 'R', 'R'], cmd: { US: 3, GE: 2 }, air: 'US',
    hands: { US: { cards: [1, 11, 31], rnd: 1 }, GE: { cards: [49], rnd: 1 } }, fate: 'US', obj: ['G22', 'N17', 'I14', 'K14', 'I1', 'O2'], ctrl0: 'GE', letters: ['A', 'B', 'C'],
    groups: [
      G('GE', null, '[town defenders]', [R(K.GERifle, 9), R(K.MG34pl, 3)], { cmd: 1, sight: { hidden: 12, false: 8 }, forts: { entrenchments: 2 }, zone: 'ge11' }),
      G('GE', null, 'Lone Tank', [R(K.PzIVHsq, 1, ['R21'])], { zone: 'fixed' }),
      G('US', null, 'G Co. / 175th Rgt.', [R(K.USVet, 1), R(K.USRifle, 2), R(K.M1919pl, 1)], { zone: 'us11S' }),
      G('US', null, 'K Co. / 115th Rgt.', [R(K.Green, 3), R(K.M1919pl, 1)], { cmd: 8, zone: 'us11S' }),
      G('US', null, 'A Co. / 747th Tk. Bn.', [R(K.M4A3, 2), R(K.M4A3_105, 1)], { zone: 'us11S' }),
      G('US', null, 'C Co. / 747th Tk. Bn.', [R(K.M4A3, 1), R(K.M4A1, 2)], { zone: 'us11S' }),
      G('US', 7, 'I Co. / 115th Rgt.', [R(K.USRifle, 2), R(K.Green, 1), R(K.M1919pl, 1)], { zone: 'b115' }),
      G('US', 8, 'E & F Cos. / 175th Rgt.', [R(K.USVet, 2), R(K.USRifle, 4), R(K.M1919pl, 2)], { zone: 'b175_115' }),
      G('US', 8, 'L Co. / 115th Rgt.', [R(K.USRifle, 3), R(K.M1919pl, 1)], { zone: 'b175_115' }),
      G('US', 10, 'F & G Cos. / 115th Rgt.', [R(K.USRifle, 4), R(K.Green, 2), R(K.M1919pl, 2)], { zone: 'b115' }),
      G('US', 12, "Lt. Shaw's Platoon", [R(K.E8pl, 1), R(K.E8sq, 2)], { zone: 'shaw' }),
    ],
  },
};
// rótulos impresos sobre las franjas verdes del borde (mapa 11), de izquierda a derecha en la imagen (posición x del texto == posición de cada franja)
const ENTRY11_LABELS = ['A/747', '175th Infantry', 'C/747', '115th Infantry', 'Lt. Shaw'];
const ENTRY11 = {}; IMG.entry11_bands_left_to_right.forEach((b, i) => { ENTRY11[ENTRY11_LABELS[i]] = b; });
// Brújula: Norte a la derecha en los mapas 9 y 11 (arriba en el 8 y el 10)
const NORTH_RIGHT = { 9: true, 11: true };
module.exports = { TAB, K, IMG, ENTRY11, NORTH_RIGHT };
