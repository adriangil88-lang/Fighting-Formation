'use strict';
// Tablas del bloque S1 escritas A MANO desde scenarios.txt 1-1250 (reglas 60.x y escenarios 0-3) contrastadas con las páginas 2-9 del PDF rasterizadas
// (rules/scenarios.pdf: pp. 3-8 -> escenarios 0-3). NO se importa nada del motor. Procedencia de cada dato:
//  - cajas "Situation Report" / "Deployment" / "Special Rules": texto de scenarios.txt y página rasterizada;
//  - cartas de las cajas "Forces": numeritos leídos en la imagen (FP^alcance en caja de color/negro, ROF en rombo, defensa/moral en la esquina inferior derecha);
//  - hexes objetivo (contorno rojo, 22.3): detección de color sobre FF-29_Map-0N.jpg (lib/detect_objectives.py; 7 en el mapa 0 y 5 en los mapas 1-3);
//  - brújula impresa de cada mapa: en los mapas 0, 1 y 3 el Norte apunta a la DERECHA de la imagen; en el mapa 2 hacia ARRIBA (imágenes de la esquina inferior);
//  - franjas verdes "US Entry A/B" del mapa 3: detección de color (R1..R5 = Entry A a lo largo del borde inferior=Este; N1..Q1 = Entry B a lo largo del borde derecho=Norte).
const card = (name, o) => Object.assign({ name }, o);
// ---- cartas (frente) transcritas de las cajas Forces; ap/he = [FP, alcance]; ar/mo = defensa blindaje/moral (puede ser [frente, flanco])
const K = {
  M4A1: card('M4A1', { ap: [19, 8], he: [17, 6], rof: 2, ar: [22, 14] }),
  M8: card('M8 Armored Car', { ap: [10, 7], he: [12, 4], rof: 3, ar: [11, 10], mo: 15 }),
  Green: card('Green', { he: [15, 2], rof: 4, mo: 11 }),
  USRifle: card('Rifle', { he: [16, 3], rof: 4, mo: 12 }),
  USVet: card('Veteran', { he: [16, 3], rof: 4, mo: 12 }),
  M1919sq: card('M1919 MG', { he: [8, 5], rof: 3, mo: 12 }),
  M1919pl: card('M1919 MG', { he: [13, 5], rof: 2, mo: 12 }),
  C50sq: card('.50 cal MG', { ap: [2, 3], he: [12, 8], rof: 2, mo: 12 }),
  C50pl: card('.50 cal MG', { ap: [5, 3], he: [18, 8], rof: 1, mo: 12 }),
  M4A3: card('M4A3', { ap: [19, 8], he: [17, 6], rof: 2, ar: [20, 14] }),
  Eng: card('Engineer', { he: [16, 2], rof: 4, mo: 12 }),
  AT57: card('M1 57mm AT Gun', { ap: [19, 7], he: [10, 6], rof: 1, mo: 12 }),
  How105: card('M3 105mm Howitzer', { ap: [11, 7], he: [16, 7], rof: 3, mo: 12 }),
  M1917: card('M1917 MG', { he: [15, 6], rof: 1, mo: 12 }),
  StuGsq: card('StuG III G', { ap: [19, 9], he: [10, 7], rof: 4, ar: [21, 12] }),
  StuGpl: card('StuG III G', { ap: [22, 9], he: [13, 7], rof: 3, ar: [21, 12] }),
  GERifle: card('Rifle', { he: [13, 3], rof: 4, mo: 11 }),
  GEVet: card('Veteran', { he: [13, 3], rof: 4, mo: 12 }),
  VG: card('VG', { he: [13, 2], rof: 4, mo: 11 }),
  MG34sq: card('MG 34', { he: [9, 6], rof: 3, mo: 12 }),
  MG34pl: card('MG 34', { he: [14, 6], rof: 2, mo: 12 }),
  MG42sq: card('MG 42', { he: [11, 8], rof: 2, mo: 12 }),
  MG42pl: card('MG 42', { he: [17, 8], rof: 1, mo: 12 }),
  PaK43: card('8.8cm PaK 43', { ap: [34, 10], he: [11, 7], rof: 3, mo: 12 }),
  Para: card('Para', { he: [15, 2], rof: 3, mo: 12 }),
  Marder: card('Marder II', { ap: [22, 9], he: [13, 3], rof: 3, ar: [10, 6], mo: [15, 12] }),
  PaK40: card('7.5cm PaK 40', { ap: [22, 9], he: [13, 7], rof: 2, mo: 12 }),
};
// grupo: side, circ (número encerrado en un círculo = turno de llegada; null = "S" starting), label, rows [carta, nº, hex?], cmd (marcadores Command), sight {hidden,false,wire,mines}, forts {entrenchments}, zone (clave de zona de despliegue)
const G = (side, circ, label, rows, extra) => Object.assign({ side, circ, label, rows, cmd: 0, sight: null, forts: {} }, extra || {});
const R = (c, n, hexes) => ({ c, n, hexes: hexes || null });
const TAB = {
  0: {
    map: 0, turn: 12, sd: 16, sniper: 'US', init: { side: 'GE', pos: 1 }, vp: 'NA', cubes: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], cmd: { US: 3, GE: 2 }, air: 'US',
    hands: { US: { cards: [4, 24], rnd: 0 }, GE: { cards: [49], rnd: 0 } }, fate: 'US', obj: ['A2', 'F5', 'H7', 'K11', 'K7', 'M1', 'R4'], ctrl0: { A2: 'US', R4: 'GE' }, letters: [],
    groups: [
      G('US', null, 'US Forces', [R(K.M4A1, 1, ['A2']), R(K.M8, 1, ['B2']), R(K.Green, 1, ['A3']), R(K.USRifle, 3, ['A4', 'A5', 'A6']), R(K.M1919sq, 2, ['A1', 'A2']), R(K.C50sq, 1, ['A7'])], { cmd: 2, zone: 'fixed' }),
      G('GE', null, 'German Forces', [R(K.StuGsq, 2, ['P3', 'Q4']), R(K.GERifle, 3, ['P3', 'Q4', 'R4']), R(K.MG34sq, 1, ['R3']), R(K.MG42sq, 1, ['R7']), R(K.StuGpl, 1, ['R4'])], { cmd: 2, zone: 'fixed' }),
    ],
  },
  1: {
    map: 1, turn: 12, sd: 16, sniper: 'GE', init: { side: 'US', pos: 4 }, vp: 'NA', cubes: ['R', 'R', 'R', 'R', 'R', 'R', 'R', 'R', 'R', 'R'], cmd: { US: 3, GE: 3 }, air: 'US',
    hands: { US: { cards: [6, 16, 31], rnd: 1 }, GE: { cards: [53], rnd: 1 } }, fate: 'US', obj: ['B7', 'D7', 'G8', 'J8', 'L8'], ctrl0: 'GE', letters: ['A', 'B'],
    groups: [
      G('US', null, 'Co. A / I Bn. / 115th Rgt. + Elements of 747th Tank Bn.', [R(K.USRifle, 1), R(K.Green, 2), R(K.M1919pl, 1), R(K.M4A3, 2)], { cmd: 2, zone: 'roadM8R8' }),
      G('GE', null, '6th & 7th Co. / II Bn. / 916th Inf. Regt. + Attached Heavy Weapons', [R(K.GEVet, 6), R(K.MG34pl, 2), R(K.MG42pl, 1)], { cmd: 2, sight: { hidden: 6, false: 4 }, zone: 'cover1' }),
      G('GE', null, 'Concealed Anti-Tank Gun', [R(K.PaK43, 1)], { zone: 'aside' }),
      G('US', 13, 'Co. B / I Bn. / 115th Rgt.', [R(K.USRifle, 1), R(K.Green, 2), R(K.M1919pl, 1)], { cmd: 1, zone: 'edgeE' }),
      G('US', 14, 'Co. C / I Bn. / 115th Rgt.', [R(K.USRifle, 1), R(K.Green, 2), R(K.M1919pl, 1)], { cmd: 1, zone: 'edgeE' }),
    ],
  },
  2: {
    map: 2, turn: 5, sd: 13, sniper: 'US', init: { side: 'GE', pos: 12 }, vp: 'NA', cubes: [1, 1, 1, 'R', 'R', 'R', 'R', 'R', 'R', 'R'], cmd: { US: 3, GE: 3 }, air: 'US',
    hands: { US: { cards: [16, 20, 22, 31, 34], rnd: 1 }, GE: { cards: [], rnd: 3, ruleB: true } }, fate: 'GE', obj: ['L8', 'G8', 'D20', 'M20', 'K15'], ctrl0: 'US', letters: ['A', 'B'],
    groups: [
      G('US', null, 'Co. A-C / I Bn. / 175th Rgt. + Attached Heavy Weapons', [R(K.USVet, 3), R(K.USRifle, 3), R(K.Green, 3), R(K.M1919pl, 3), R(K.Eng, 1), R(K.M1919pl, 1), R(K.C50pl, 1), R(K.AT57, 1)],
        { cmd: 4, sight: { hidden: 6, false: 4, wire: 6, mines: 2 }, forts: { entrenchments: 10 }, zone: 'within5' }),
      G('GE', null, '1st-8th Co. / I & II Bn. / 914th Inf. Regt. + Attached Assault Guns', [R(K.GEVet, 6), R(K.GERifle, 8), R(K.VG, 4), R(K.MG34pl, 6), R(K.MG42pl, 4), R(K.Marder, 2)], { cmd: 6, zone: 'three' }),
      G('US', 7, 'Cannon Co. / 175th Rgt. + Co. D / I Bn. / 175th Rgt.', [R(K.C50pl, 1), R(K.How105, 1), R(K.Eng, 2), R(K.M1917, 2)], { cmd: 2, zone: 'edgeN' }),
      G('GE', 8, 'Elements of I Bn. / 941st Gren. Regt. / KG Böhm + Attached Heavy Weapons', [R(K.GEVet, 1), R(K.GERifle, 4), R(K.VG, 4), R(K.PaK40, 1)], { cmd: 2, zone: 'edgeS' }),
    ],
  },
  3: {
    map: 3, turn: 9, sd: 13, sniper: 'GE', init: { side: 'US', pos: 10 }, vp: 0, cubes: ['R', 'R', 'R', 'R', 'R', 'R', 'R', 'R', 'R', 'R'], cmd: { US: 3, GE: 2 }, air: 'US',
    hands: { US: { cards: [8, 10, 18, 25, 30], rnd: 1 }, GE: { cards: [46, 53], rnd: 1 } }, fate: 'US', obj: ['D5', 'B4', 'G8', 'H4', 'L9'], ctrl0: 'GE', letters: ['A', 'B'],
    groups: [
      G('GE', null, 'I & II Co. / 9th Para. Rgt. / 3rd FJ Div. + Attached Heavy Weapons', [R(K.Para, 6), R(K.MG34pl, 2), R(K.MG42pl, 2)], { cmd: 2, zone: 'notEdge', sight: { wire: 4, mines: 6, hidden: 6, false: 6 }, forts: { entrenchments: 6 } }),
      G('US', null, 'Co. A / I Bn. / 115th Rgt. + Attached Heavy Weapons', [R(K.USVet, 2), R(K.USRifle, 1), R(K.M1919pl, 1), R(K.M1917, 1), R(K.C50pl, 1)], { cmd: 2, zone: 'entryA' }),
      G('US', 10, 'Co. B / I Bn. / 115th Rgt. + Attached Heavy Weapons', [R(K.USVet, 1), R(K.USRifle, 1), R(K.Green, 1), R(K.M1919pl, 1), R(K.M1917, 1), R(K.C50pl, 1)], { cmd: 2, zone: 'entryB' }),
      G('US', 11, 'Co. C / I Bn. / 115th Rgt.', [R(K.USVet, 1), R(K.USRifle, 2), R(K.M1919pl, 1)], { cmd: 1, zone: 'entryAny' }),
      G('GE', 11, 'Reinforcing Elements of III Co. / 9th Para. Rgt. / 3rd FJ Div.', [R(K.Para, 1), R(K.MG34pl, 1)], { cmd: 1, zone: 'roadW' }),
    ],
  },
};
// Brújula: true = el Norte apunta a la derecha de la imagen (mapas 0, 1, 3); mapa 2: Norte arriba
const NORTH_RIGHT = { 0: true, 1: true, 2: false, 3: true };
// Franjas verdes "US Entry" del mapa 3 (detección de color sobre la imagen)
const ENTRY = { A: ['R1', 'R2', 'R3', 'R4', 'R5'], B: ['N1', 'O1', 'P1', 'Q1'] };
module.exports = { TAB, K, NORTH_RIGHT, ENTRY };
