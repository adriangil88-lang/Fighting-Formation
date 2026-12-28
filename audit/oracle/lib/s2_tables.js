'use strict';
// Tablas del bloque S2 escritas A MANO desde scenarios.txt 1250-2700 (escenarios 4-7; la caja Forces del 3 y el Situation Report del 8 caen a caballo con S1/S3)
// contrastadas con las páginas 10-17 de rules/scenarios.pdf rasterizadas. NO se importa nada del motor. Procedencia de cada dato:
//  - cajas "Situation Report" / "Deployment" / "Special Rules": texto de scenarios.txt y página rasterizada (el texto extraído pierde el "Turn/Sudden Death" del 6 y los hexes del 7);
//  - cartas de las cajas "Forces": numeritos leídos en la imagen (FP^alcance en caja negra = AP, en caja blanca = HE, ROF en rombo, blindaje arriba a la derecha, moral abajo a la derecha);
//  - hexes objetivo (contorno rojo, 22.3): detección de color sobre FF-29_Map-0N.jpg (lib/detect_objectives.py 4 5 6 7: 5, 5, 4 y 6 objetivos);
//  - brújula impresa: en los mapas 4-7 el Norte apunta a la DERECHA de la imagen (N a la derecha, E abajo, S a la izquierda, W arriba);
//  - franjas verdes "US Entry A/B" y gris "German Entry" (mapas 4 y 5): detección de color por hexside exterior (lib/detect_entry.py): verde (185,200,133), gris-azul (168,182,184).
const { K: K1 } = require('./s1_tables');
const card = (name, o) => Object.assign({ name }, o);
const K = Object.assign({}, K1, {
  M10: card('M10 GMC', { ap: [23, 9], he: [15, 6], rof: 2, ar: [21, 12], mo: 15 }),
  Jagd: card('JagdPz IV', { ap: [19, 9], he: [11, 3], rof: 4, ar: [25, 13] }),
  PzIVH: card('Pz IV H', { ap: [24, 9], he: [17, 6], rof: 3, ar: [18, 12] }),
  PaK43pl: card('8.8cm PaK 43', { ap: [37, 10], he: [14, 7], rof: 2, mo: 12 }),
  Wespe: card('Sd Kfz 124 Wespe', { ap: [11, 7], he: [16, 6], rof: 5, ar: [10, 6], mo: [15, 12] }),
  IG33: card('15cm IG 33', { ap: [20, 7], he: [18, 7], rof: 4, mo: 12 }),
  ParoSq: card('Para', { he: [9, 2], rof: 4, mo: 12 }),
  Flak38pl: card('2cm FlaK 38', { ap: [6, 5], he: [15, 5], rof: 2, mo: 12 }),
  Flak38sq: card('2cm FlaK 38', { ap: [3, 5], he: [12, 5], rof: 3, mo: 12 }),
});
const G = (side, circ, label, rows, extra) => Object.assign({ side, circ, label, rows, cmd: 0, sight: null, forts: {} }, extra || {});
const R = (c, n, hexes) => ({ c, n, hexes: hexes || null });
const WIRE7 = ['G4', 'G5', 'G6', 'G7', 'G8', 'G9', 'G10', 'H3', 'I3', 'J3', 'K4', 'L3', 'M4', 'M5', 'M6', 'L6', 'L7', 'K8', 'J8', 'I9', 'H9', 'H10', 'I11']; // "G4-10, H3, I3, J3, K4, L3, M4-6, L6-7, K8, J8, I9, H9-10 and I11" (23, como la caja)
const TAB = {
  4: {
    map: 4, turn: 9, sd: 13, sniper: 'GE', init: { side: 'US', pos: 10 }, vp: 0, cubes: Array(10).fill('R'), cmd: { US: 3, GE: 3 }, air: 'US',
    hands: { US: { cards: [10, 18, 19, 22, 29], rnd: 1 }, GE: { cards: [44, 45, 47, 50, 54], rnd: 1 } }, fate: 'US', obj: ['C9', 'B4', 'F4', 'G10', 'N11'], ctrl0: 'GE', letters: ['A', 'B', 'C'],
    groups: [
      G('GE', null, 'Elements of 5th & 8th Para. Rgt. + 3rd Anti-Tank Bn. + Attached Heavy Weapons', [R(K.Para, 4), R(K.GEVet, 2), R(K.MG34pl, 2), R(K.PaK43pl, 1), R(K.MG42pl, 2)],
        { cmd: 3, sight: { roadblock: 2, wire: 4, mines: 8, hidden: 6, false: 6 }, forts: { entrenchments: 4 }, zone: 'notEdge' }),
      G('US', null, 'Cos. A & B / I Bn. / 116th Rgt. + Attached Engineers + Heavy Weapons + Tank Support from 747th Arm. Bn.', [R(K.USVet, 3), R(K.USRifle, 3), R(K.M1919pl, 2), R(K.Eng, 2), R(K.M1917, 1), R(K.C50pl, 1), R(K.M4A3, 2)], { cmd: 4, zone: 'entryA4' }),
      G('US', 11, 'Co. C / I Bn. / 116th Rgt.', [R(K.USVet, 1), R(K.USRifle, 2), R(K.M1919pl, 1)], { zone: 'entryB4' }),
    ],
  },
  5: {
    map: 5, turn: 9, sd: 13, sniper: 'GE', init: { side: 'US', pos: 4 }, vp: 0, cubes: Array(10).fill('R'), cmd: { US: 3, GE: 3 }, air: 'US',
    hands: { US: { cards: [7, 10, 16, 22, 28], rnd: 1 }, GE: { cards: [38, 50, 54], rnd: 1 } }, fate: 'GE', obj: ['C10', 'D5', 'L4', 'K11', 'G10'], ctrl0: 'GE', letters: ['A', 'B', 'C'],
    groups: [
      G('GE', null, 'Hidden SP Guns, II Bn. / Pz. Rgt. 16 / 116th Pz. Div.', [R(K.Jagd, 3)], { cmd: 1, zone: 'aside' }),
      G('US', null, 'Cos. A & B / I Bn. / 115th Rgt. + Supporting Tank Destroyers, Co. A, 803rd TD Bn.', [R(K.USVet, 2), R(K.USRifle, 4), R(K.M1919pl, 2), R(K.M10, 2)], { cmd: 2, zone: 'entryA5' }),
      G('US', 10, 'Cos. A & B / III Bn. / 115th Rgt.', [R(K.USVet, 2), R(K.USRifle, 4), R(K.M1919pl, 2)], { cmd: 2, zone: 'entryB5' }),
      G('US', 10, 'Attached Heavy Weapons', [R(K.M1917, 2), R(K.C50pl, 2)], { zone: 'greenAny5' }),
      G('GE', 10, 'Bn. Elements of 156th Pz. Gren. Rgt. / 116th Pz. Div.', [R(K.GEVet, 6), R(K.MG34pl, 2), R(K.MG42pl, 2)], { cmd: 2, zone: 'gray5' }),
      G('GE', 11, 'Supporting Tanks, II Bn. / Pz. Rgt. 16 / 116th Pz. Div.', [R(K.PzIVH, 1)], { cmd: 1, zone: 'gray5' }),
    ],
  },
  6: {
    map: 6, turn: 9, sd: 13, sniper: 'US', init: { side: 'GE', pos: 10 }, vp: 0, cubes: Array(10).fill('R'), cmd: { US: 3, GE: 3 }, air: 'US',
    hands: { US: { cards: [27, 28, 34], rnd: 1 }, GE: { cards: [43, 48, 53], rnd: 3 } }, fate: 'GE', obj: ['G3', 'I7', 'M7', 'E9'], ctrl0: 'US', letters: ['A'],
    groups: [
      G('US', null, 'Cos. A - C / I Bn. / 115th Rgt. + Attached Heavy Weapons', [R(K.USVet, 3), R(K.USRifle, 3), R(K.M1919pl, 3), R(K.M1917, 1), R(K.C50pl, 1), R(K.AT57, 1)],
        { cmd: 3, sight: { wire: 4, hidden: 6, false: 4 }, forts: { entrenchments: 8 }, zone: 'notEdge' }),
      G('GE', null, 'Bn. Elements of 60th Pz. Gren. Rgt. + Supporting Elements of 146th Pz. Art. Rgt. / 116th Pz. Div.', [R(K.GEVet, 3), R(K.GERifle, 3), R(K.VG, 3), R(K.MG34pl, 2), R(K.MG42pl, 2), R(K.Wespe, 1), R(K.IG33, 1)], { cmd: 4, zone: 'three' }),
    ],
  },
  7: {
    map: 7, turn: 8, sd: 13, sniper: 'GE', init: { side: 'US', pos: 7 }, vp: 0, cubes: [1, 1, 1, 4, 'R', 'R', 'R', 'R', 'R', 'R'], cmd: { US: 2, GE: 1 }, air: 'US',
    hands: { US: { cards: [20, 21, 32, 33, 34], rnd: 1 }, GE: { cards: [], rnd: 1 } }, fate: 'US', obj: ['G7', 'H7', 'K7', 'J4', 'L5', 'L8'], ctrl0: 'GE', letters: ['A', 'B', 'C', 'D'],
    groups: [
      G('US', null, 'Co. A / I Bn. / 116th Rgt.', [R(K.USRifle, 2, ['A2', 'A3']), R(K.M1919pl, 1, ['A4'])], { cmd: 3, zone: 'fixed', commTrench: 1 }),
      G('US', null, 'Co. B / I Bn. / 116th Rgt. Diversion', [R(K.Green, 3, ['D11', 'E11', 'F11'])], { zone: 'fixed' }),
      G('US', null, 'Co. C / I Bn. / 116th Rgt. Diversion', [R(K.Green, 3, ['I1', 'J1', 'K1'])], { zone: 'fixed' }),
      G('GE', null, '7th Co. / 2nd Fallschirmjäger Rgt.', [R(K.ParoSq, 9)], { cmd: 3, zone: 'seventh' }),
      G('GE', null, 'Supporting Elements of 146th Pz. Art. Rgt. / 116th Pz. Div.', [R(K.Flak38pl, 1, ['H5']), R(K.Flak38sq, 3, ['J5', 'J6', 'K6'])], { zone: 'fixed' }),
      G('GE', null, 'Fortifications + Wire Perimeter', [], { zone: 'fixed', fixed: { pillbox: ['I7'], entrenchments: ['H5'], wire: WIRE7 } }),
    ],
  },
};
// Brújula: Norte a la derecha en los mapas 4-7
const NORTH_RIGHT = { 4: true, 5: true, 6: true, 7: true };
// Franjas de entrada (hex con al menos un hexside exterior pintado del color de la franja). `maybe`: hexes con un único hexside tocado/ambiguo
const ENTRY = {
  4: { A: { def: ['Q1', 'R1', 'R2', 'R3', 'R4'], maybe: ['P1'] }, B: { def: ['R7', 'R8', 'R9', 'R10'], maybe: [] } },
  // mapa 5: franja verde continua con una interrupción en el hexside SE de G1: A = A1-A6 y B1-G1; B = H1-Q1 (G1/H1 en el límite: se aceptan en ambas)
  5: { A: { def: ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1'], maybe: [] }, B: { def: ['H1', 'I1', 'J1', 'K1', 'L1', 'M1', 'N1', 'O1', 'P1', 'Q1'], maybe: [] },
    gray: { def: ['H12', 'I12', 'J12', 'K12', 'L12', 'M12', 'N12', 'O12', 'P12', 'Q12', 'R12', 'R11', 'R10', 'R9', 'R8', 'R7', 'R6', 'R5', 'R4', 'R3'], maybe: [] } },
};
module.exports = { TAB, K, NORTH_RIGHT, ENTRY, WIRE7 };
