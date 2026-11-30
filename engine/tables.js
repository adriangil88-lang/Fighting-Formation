// Tablas del juego FF:29 (transcritas de Track Display, Player Aid, Melee Tables, Barrage Table, Terrain Chart)
'use strict';
const SIDES = ['US', 'GE'];
// Matriz de órdenes. cubo en fila k cuesta k de iniciativa (fila 10 = "10+"). Se puede elegir la orden de la fila o cualquiera inferior.
const ORDER_MATRIX = {
  US: { 10: 'Division', 9: 'Sniper', 8: 'Regiment', 7: 'Assault', 6: 'Battalion', 5: 'Advance', 4: 'Move', 3: 'Rally', 2: 'Fire', 1: 'Asset' },
  GE: { 10: 'Division', 9: 'Regiment', 8: 'Battalion', 7: 'Sniper', 6: 'Advance', 5: 'Assault', 4: 'Rally', 3: 'Move', 2: 'Fire', 1: 'Asset' },
};
// Activos robados por orden de Apoyo (Playbook 41.31)
const SUPPORT_DRAW = { US: { Division: 4, Regiment: 3, Battalion: 2 }, GE: { Division: 3, Regiment: 2, Battalion: 1 } };
const ORDER_NAMES = ['Advance', 'Assault', 'Asset', 'Fire', 'Move', 'Rally', 'Sniper', 'Division', 'Regiment', 'Battalion'];
// Escalera de dados (índice 0 = fallo automático)
const DIE_LADDER = [0, 6, 8, 10, 12, 20]; // 0 = auto miss; el default 2d10 está en índice 3
// Rejilla de precisión (Barrage): offsets cúbicos del hex 19 (centro) a los 19 hexes, ver accuracy.js
// Melé (Melee Tables). Columnas = objetivo; filas = atacante. null = sin efecto ("-").
const MELEE = {
  GE: { // alemán ataca a unidad US
    cols: ['Crew','MG','Green','Rifle','Veteran','Engineer','gun','M5','M4','M10','M8','British'],
    rows: {
      Crew:[11,12,14,15,15,16,12,18,18,15,15,18], MG:[7,11,12,13,13,13,11,17,17,14,14,17],
      Conscripts:[5,7,11,12,12,12,7,15,15,12,12,15], Rifle:[5,7,11,12,12,12,7,14,14,11,11,14],
      Para:[3,6,9,10,10,11,6,14,14,11,11,14], gun:[7,11,12,13,13,13,11,16,16,13,13,16],
      PzIII:[8,9,7,8,9,9,9,11,8,8,10,16], PzIV:[8,9,7,8,9,9,9,11,7,8,10,11],
      Panther:[6,7,5,6,7,7,7,12,8,9,11,8], TigerI:[6,7,5,6,7,7,7,12,8,9,11,9], TigerII:[6,7,5,6,7,7,7,12,8,9,11,8],
      MarderII:[13,14,12,13,14,14,14,13,9,10,12,13], StuG:[12,13,11,12,13,13,13,13,9,10,12,13],
      JgdPzIV:[11,12,10,11,12,12,12,13,9,10,12,13], Jagdpanther:[10,11,9,10,11,11,11,13,9,10,12,9],
      Mines:[11,12,10,11,12,13,12,13,14,13,11,15],
    },
  },
  US: { // US ataca a unidad alemana
    cols: ['Crew','MG','Conscripts','Rifle','Para','gun','PzIII','PzIV','Panther','TigerI','TigerII','MarderII','StuG','Jagdpanther'],
    // Jagdpanther: la tabla solo da valor para filas de vehículos; para infantería/cañones se usa la columna StuG/JgdPzIV (misma familia de cazacarros con casamata).
    rows: {
      Crew:[11,12,14,14,15,12,18,18,18,18,18,12,17,17], MG:[7,11,12,12,13,11,17,17,17,17,17,11,16,16],
      Green:[4,7,10,10,11,7,15,15,15,15,15,9,14,14], Rifle:[3,6,9,9,11,6,14,14,14,14,14,8,13,13],
      Engineer:[3,6,8,8,10,6,12,12,12,12,12,6,11,11], gun:[7,11,12,12,13,11,16,16,16,16,16,10,15,15],
      M8M5:[8,9,7,8,9,9,11,11,13,16,15,9,12,13], M4Churchill:[8,9,7,8,9,9,9,9,8,10,10,9,11,10],
      M10:[10,11,9,10,11,11,10,10,8,9,7,11,12,10],
      Crocodile:[3,4,2,3,4,4,9,9,9,9,9,4,9,9],
      Mines:[11,12,10,11,12,12,13,13,14,15,15,11,13,15],
    },
  },
};
// Tabla de barrage: número objetivo por pieza afectada. null = "–" (no puede dañar)
const BARRAGE_COLS = ['Mines/Wire','Entrench/Roadblk','Pillbox','Bunker','Morale9','Morale10','Morale11','Morale12','Morale13',
  'M8','M10','M4','M5','British','Nashorn/Marder','PzIII/PzIV','StuG/JgdPz/Hetzer','Panther','Jagdpanther','Tiger'];
const N = null;
const BARRAGE = {
  Fighter:[N,N,N,N,13,15,18,20,23,20,23,25,29,30,14,26,29,27,30,28],
  FighterBomber:[26,31,33,35,4,6,9,12,14,11,15,17,18,23,7,17,18,19,21,21],
  LightMortars:[N,N,N,N,22,23,24,27,29,26,29,33,33,36,26,33,33,33,33,36], // Morale11 = 24 (Playbook 42.91: 24; +2 bosque; -2 air burst); la imagen del vmod (borrador 2019) decía 25
  LightBattery:[34,35,37,39,13,15,17,20,22,23,26,30,30,33,23,30,30,30,30,33],
  MortarBattery:[32,34,36,38,11,13,15,18,21,21,24,28,28,31,21,28,28,28,28,31],
  MediumBattery:[30,33,35,37,8,9,12,15,18,18,21,25,25,28,18,25,25,25,25,28],
  HeavyBattery:[26,31,33,35,4,6,9,12,14,13,16,20,20,23,13,20,20,20,20,23],
  SuperHeavyBattery:[24,30,32,34,3,4,7,9,11,9,12,16,16,19,9,16,16,16,16,19],
};
// Rejilla de precisión (tirada 1d20 -> offset en hexes, dirección 0=N(hacia fila 1), 1=NE, 2=SE, 3=S, 4=SW, 5=NW, distancia)
// Anillo 1: 13..18 (N,NE,SE,S,SW,NW) ; anillo 2 recto: 7..12 ; anillo 3 recto: 1..6 ; 19-20 = centro
const ACCURACY = {}; for (let r=1;r<=20;r++){
  if (r>=19) ACCURACY[r]={dist:0,dir:0};
  else if (r>=13) ACCURACY[r]={dist:1,dir:r-13};
  else if (r>=7) ACCURACY[r]={dist:2,dir:r-7};
  else ACCURACY[r]={dist:3,dir:r-1};
}
module.exports = { SIDES, ORDER_MATRIX, SUPPORT_DRAW, ORDER_NAMES, DIE_LADDER, MELEE, BARRAGE_COLS, BARRAGE, ACCURACY };
