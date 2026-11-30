# AUDIT — reglamento FF-29 vs. motor (estado: hecho / parcial / falta)

Combate (34 Fire, 33 Melee, 26 Barrage, 41-45 asset shots) pertenece a fire.js y no se audita aquí salvo el enganche.
Tests: `node test/*.test.js` (rules2.test.js cubre lo nuevo). Ficheros: rules.js (R), core.js (C), state.js (ST), movement.js (MV), zones.js (Z), victory.js (V), events.js (EV), fate.js, extra.js.

| Cap./regla | Tema | Estado | Dónde |
|---|---|---|---|
| 1.1-1.12 | Order Matrix, seed, ejecución | hecho | R seed/orders, C.matrix |
| 1.2 | Initiative track / pawn | hecho | C.pay/initFor |
| 1.5-1.6 | Cajas Available/Pending; C&C | hecho | R regroup, S.cmdRadius |
| 3.x | Unidades, defensa, arcos, stacking, facing | hecho | C, MV |
| 3.27 | Special Actions (descartar activo) | hecho | R doReaction/fire specials |
| 4.x | Command: beneficios, movimiento, retirada, colocación en cualquier hex (AU-2) | hecho | R, C.cmdStatus |
| 4.4 | Regroup | hecho | R runTurnEnd 'regroup' |
| 6.1-6.5 | Sightings, presencia, revelar, ocultos | hecho (6.3 voluntario: `revealSighting`; 6.4b VP; 6.52 orientación: AU-1/AU-3) | C.revealSighting (reescrito: ocultos, fuertes, minas -> `placeMines`) |
| 6.x mines | colocación de minas reveladas (43.3) | hecho | R minePlacementActions |
| 8.3 | Humo se debilita / retira | hecho | runTurnEnd 'smoke' |
| 9.1 | RE-ROLL con Fate | hecho | fate.js + R.apply (`fateReroll`, S.lastRoll) |
| 9.2 | Tie game | hecho | V |
| 13.F (s13) | tirada de refuerzos 2d10 < turno, GE primero | hecho | R runTurnEnd 'reinf', `reinfElect` |
| 13 | división de fuerzas, eje, entrada GE | hecho | ST.setupS13Split/applySplit, R genSplit |
| 20.1/20.2 | Capacidad de órdenes/reacciones | hecho | R |
| 21.11-21.12 | Orden de fin de turno | hecho (reordenado) | R runTurnEnd |
| 21.2 | Sudden Death (2d10 < turno; log `roll:[d1,d2]`) | hecho | R 'sd' |
| 21.3 | Fin de partida/VP | hecho | V |
| 23-24 | LOS, hindrances, terreno, elevación, columna | hecho | los.js, terrain.js |
| 24.9x | Vehículos y edificios | hecho | MV |
| 29 | Let's Go (45.1) | hecho | R 'start' |
| 30 | Activación/desactivación (30.3 cara normal al terminar: AU-5), Deploy/Muster, Abandon (25: Crew con su velocidad) | hecho | R activate/deployPlatoon/muster/abandon |
| 31 | Advance (1 hex, pivote antes/después, melé sólo infantería, Inside Crater gratis AU-9) | hecho | R/MV |
| 32 | Assault (velocidad/2, 1 MP de fuego con -1D, melé sólo vehículos, Op Fire) | hecho | R/MV |
| 35 | Move, costes, 35.1 un movimiento a la vez (AU-4), 35.5 columna (salida sólo por carretera AU-7), Op Fire | hecho (35.6 -> fire.js) | MV, R opFire/moverFilter |
| 35 salida mapa | retirada por salida (coste 1 MP) | parcial | MV/V exit; el coste de 1 MP no se separa |
| 36 | Rally | hecho | R rally |
| 37 | Sniper | hecho | R sniper* |
| 38 | Support (robar activos) | hecho | R |
| 38 (Battalion/Regiment/Division) | Support: robar X activos (Playbook 41.31: US 2/3/4, GE 1/2/3), orden inmediata, barajar descartes al agotar el mazo; vía Sniper también | hecho (auditado línea a línea) | R giveOrder, tables.SUPPORT_DRAW |
| 41-45 | Activos | hecho (disparos en fire.js); Hero/Weapon Malfunction hecho en EV | assets.js, fire.js |
| 44.2/44.4/45.5 | Cesión de Fate para recuperar carta (LMG/Flame/Demolitions) | hecho (`fateReturn`, AU-12) | R payEnabler |
| 45.13 | Panzerfaust Ubiquitous fuera de turno | hecho (`panzerfaustRecover`, AU-13) | EV |
| 45.15 | Smoke Grenades: elegir hasta 1d10 hexes (en/junto a unidades), WP por marcador, deplete al acabar la orden | hecho (AU-10) | R smokeGrenades + EV smokePlace |
| Despliegue | zonas exactas | parcial | zones.js + extra.json (entradas de s3,4,5,8,11,12 leídas del mapa; s7 trinchera aproximada) |
| 50 | Eventos: los 14 (Breeze, Command Confusion, Corps Assets, Cunning Plan, Dash, Dogfight, Field Promotion, Hero, Interrogation, Medic, Reserves, Snap Shot, Steady On, Weapon Malfunction) | hecho (Dash/Snap Shot = orden en línea, Reserves = refuerzo inmediato: AU-14) | events.js, test/events.test.js |
| Escenarios | s8 minefield zona exacta, s12 Aldenhoven-Jülich, s11 zonas, s1 zona dinámica, s7 trinchera/edificios | hecho (zonas) | zones.js |
| Escenarios s8 | F campo de minas AV (20 FP AP vs defensa de flanco; exento con Combined Arms + doble MP; Mack Truck prohibido), D Trenchlines (máx. 1 MP, sin Op Fire), E FlaKvierling estático + 2 tiradas, C Fuerte (cover de Bunker AU-15; vehículos prohibidos; cañón estático que no dispara a/por otro hex del Fuerte), B Observer Difficulty, Obstacle Breach (35 hexsides tankObstacle añadidos a data/terrain/map08.json) | hecho | scen.js (MV.HOOKS.stepInfo, EXT.enter/act/barrage/deploy), shots.js `fireBlock/isStatic`, fire.js `bestOfTwo`; tests test/scen.test.js (+ TC-20 en fire.test.js) |
| Escenarios s4/s7/s9/s11/s12 | s4B Elusive TD (pending `elusiveTD`/`elusiveMove`), s4C (ya en rules.js: Fighter Bomber como Counterbattery vs Heavy Battery GE; ahora con test), s7B Mulligan / s7C Kimbrough (acciones fuera de turno `cutWire`/`commTrench`, 1 vez cada una), s9B Bridgehead (MV.HOOKS.edge), s11B Fields of Fire (`fieldsOfFire`, EXT.react), s12C Tigers (no apilar, columna, Bog Check fuera de carretera mejorada) | hecho | scen.js; test/scen.test.js (+ TC-22 en fire.test.js). Dudas SC-1..SC-12 en RULES_DOUBTS.md |
| Victoria s12 | carretera mejorada | hecho | V + X.improvedHex12 |

Resumen: núcleo, Fate (re-roll y cesión para recuperar carta), los 14 eventos, Panzerfaust Ubiquitous, refuerzos, minas y zonas hechos. Auditoría línea a línea de Rulebook 25, 30-38 (órdenes), 4 (mando), 6 (Sighting/Hidden/False), 3.31/30.2 (pelotón↔escuadras), 24.10 (columna) y 35 completada: desviaciones corregidas listadas en RULES_DOUBTS AU-1..AU-15. Tests: `node test/*.test.js` (events.test.js, orders.test.js, fire.test.js TC-18/20/22).

### Desviaciones encontradas y corregidas en la auditoría
- 25: Crew abandonada heredaba los MP del vehículo (ahora su velocidad). 44.6: MP del cañón tras Unhook. 3.31: escuadras de un pelotón eliminado no heredaban `fired`.
- 30.3: las unidades activadas seguían "activadas" (cara trasera: defensa/cover -1) hasta el final de la orden. 35.1: se podían intercalar movimientos de unidades distintas.
- 35.5: vehículo En Columna en hex impasable salía por cualquier hexside. 43.3: se prohibían las minas a ruedas (no está en las reglas); 42.31: minas atacaban por trinchera conectada.
- 42.42: Inside Crater en Advance (gratis, sin Op Fire, una sola vez). 45.15: Smoke Grenades colocaba el humo automáticamente y no se debilitaba.
- 4.2: Command sólo sobre hexes con unidades. 6.3: revelado voluntario. 6.4b: unidad eliminada en hex impasable no puntuaba.

Nota (escenarios): UI/IA aún no conocen las acciones nuevas de scen.js: elusivePass/elusiveDiscard/elusiveMove, cutWire, commTrench, fieldsOfFire y `move.double` (la IA las trata con peso 0).
