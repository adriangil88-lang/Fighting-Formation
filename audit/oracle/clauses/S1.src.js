'use strict';
// Fuente de las cláusulas del bloque S1 (scenarios.txt 1-1250: SCENARIO SETUP 60.x y escenarios 0, 1, 2 y la parte de reglas/despliegue del 3 hasta la línea 1250;
// las cartas de la caja Forces del escenario 3 (p. 9, líneas >1250) se incluyen igualmente: el reparto S1/S2 corta esa caja por la mitad).
// `node audit/oracle/clauses/S1.src.js` regenera S1.md y valida cobertura (checks/directed/limits + que las referencias R: existen en otras cláusulas).
// Texto contrastado con las páginas 2-8 del PDF rasterizadas (rules/scenarios.pdf). Las filas de las cajas "Forces" se generan de lib/s1_tables.js.
// Clases: D=DINAMICA S=SETUP F=FIN E=ELECCION-JUGADOR X=FLAVOR L=LIMITE R=DINAMICA repetida en otro bloque (campo 5 "R:<ids>")
const { TAB } = require('../lib/s1_tables');
const CLS = { D: 'DINAMICA', S: 'SETUP', F: 'FIN', E: 'ELECCION-JUGADOR', X: 'FLAVOR', L: 'LIMITE', R: 'DINAMICA (otro bloque)' };
const C = [
// ---- portada y créditos (líneas 1-12)
['cover', 'Portada', 'Fighting Formations 29th Infantry Division "Blue and Gray" — Scenarios; scenario design by John A. Foley; © 2024 GMT Games; GMT_2420', 'X', 'créditos'],
// ---- 60 SCENARIO SETUP (13-190)
['60-a', '60', 'To set up one of the scenarios that follow, perform the following sequence in the order given', 'S', 'S1:60-a (resumen: todos los pasos 60.2-60.5 cumplidos y orden de colocación)'],
['60-b', '60', 'We recommend new players begin with the Introductory Scenario shown on the facing page', 'X', 'consejo'],
['60-c', '60', 'Any item marked with a superscripted letter indicates that item has a special rule attached to it; all such special rules are in the "SPECIAL RULES" box', 'S', 'S1:60-c (las letras del texto = reglas especiales del escenario y marcas del estado)'],
['60.1-a', '60.1', 'US or Germany—Choose sides as agreeable to both players', 'E', 'S1:60.1-a (los dos bandos existen con fuerzas y mano; la elección es de los jugadores)'],
['60.1-b', '60.1', 'Orders of Battle—Each player gathers up all units and markers allotted to their side as shown in the two "Forces" boxes', 'S', 'S1:60.1-b (multiconjunto de unidades y marcadores por bando = cajas Forces; ninguna unidad ajena)'],
['60.1-c', '60.1', 'A number underneath an item indicates how many of that unit are allotted', 'S', 'S1:60.1-c (recuentos por fila: ver scN.F*)'],
['60.1-d', '60.1', 'A number-letter combination indicates a setup hex for one copy of that particular unit (for example, see scenario 0)', 'S', 'S1:60.1-d (hexes del escenario 0)'],
['60.21-a', '60.21', 'The map to be used is listed atop the Situation Report in the green tag', 'S', 'S1:60.21-a'],
['60.22-a', '60.22', 'Place the Track Display to the side of the map where both players can reach', 'X', 'colocación física'],
['60.22-b', '60.22', 'Make sure the US Order Matrix and US Command boxes are toward the US player', 'X', 'colocación física'],
['60.23-a', '60.23', 'To form a "draw cup" for random selection during play, place all 80 hit markers into an opaque container', 'L', 'limits.json 60.23-a; S1:60.23-a-WEAK (el cup inicial tiene 78..80 marcadores y sólo tipos conocidos)'],
['60.23-b', '60.23', 'Keep the other markers off to the side for now', 'X', 'colocación física'],
['60.3-a', '60.3', 'To the upper right of the Situation Report are a series of boxes', 'X', 'maquetación'],
['60.3-b', '60.3', 'Players set up game markers, receive initial assets, etc. by following this top-to-bottom series of informational boxes', 'S', 'S1:60-a (resumen)'],
['60.31-a', '60.31', 'Place the Turn and Sudden Death markers into the indicated spaces of the Time Track: the number before the slash for the Turn marker, after the slash for Sudden Death', 'S', 'S1:60.31-a'],
['60.32-a', '60.32', 'Place the Sniper marker into the Sniper box with the listed side face up', 'S', 'S1:60.32-a'],
['60.33-a', '60.33', 'Place the wooden Initiative pawn into the indicated space of the Initiative Track', 'S', 'S1:60.33-a'],
['60.33-b', '60.33', 'Make sure it is on the correct side of the "0" space', 'S', 'S1:60.33-a (signo de S.init: + EE.UU., - Alemania)'],
['60.34-a', '60.34', 'Place the appropriate VP marker into the indicated space of the Initiative Track', 'S', 'S1:60.34-a (pista VP activa con su valor inicial cuando el escenario la usa)'],
['60.34-b', '60.34', 'Make sure it is on the correct side of the "0" space', 'S', 'S1:60.34-a (escenario 3: en el 0)'],
['60.34-c', '60.34', 'If "NA" appears, keep the VP markers in the box: tracking VPs during play is not applicable for that scenario', 'D', 'S1:60.34-c (sin pista VP: S.vp = 0 y ningún evento vp en cada paso)'],
['60.35-a', '60.35', 'Place the ten order cubes into the indicated boxes of the Order Matrix', 'S', 'S1:60.35-a (10 cubos; los fijos en su caja)'],
['60.35-b', '60.35', 'An "R" indicates random placement for that cube: roll 1d10 and place it in the box matching the result', 'S', 'S1:60.35-b (cada R cae en una caja 1..10)'],
['60.35-c', '60.35', '(aleatoriedad) la tirada 1d10 de cada R es uniforme', 'L', 'limits.json 60.35-c; S1:60.35-c-WEAK (ji-cuadrado holgado sobre los cubos R de semillas distintas; sin pseudo-réplica)'],
['60.36-a', '60.36', 'Players place their Command Radius markers into the indicated space of the Command & Control Track', 'S', 'S1:60.36-a'],
['60.37-a', '60.37', 'Place the Air Support marker into the Air Support box with the listed side face up', 'S', 'S1:60.37-a'],
['60.38-a', '60.38', 'This box indicates which assets (by card number) begin the game already in a player\'s hand', 'S', 'S1:60.38-a (las cartas numeradas están en la mano)'],
['60.38-b', '60.38', 'Players then shuffle together all remaining assets belonging to their nationality and set them off to the side in a face down stack to form a draw pile for each side', 'S', 'S1:60.38-b (mazo = resto de la nacionalidad, sin duplicados ni cartas ajenas)'],
['60.38-c', '60.38', 'Any "random" assets listed for a player are then drawn from the top of their respective draw pile', 'S', 'S1:60.38-c (nº de cartas aleatorias extra en mano, de la propia nacionalidad, distintas de las listadas)'],
['60.38-d', '60.38', '(aleatoriedad) shuffle: el mazo se baraja', 'L', 'limits.json 60.38-d; S1:60.38-d-WEAK (el mazo no sale en el orden de numeración)'],
['60.39-a', '60.39', 'This box indicates which side begins the game in possession of the Fate card [9]', 'S', 'S1:60.39-a'],
['60.4-a', '60.4', 'Both players should familiarize themselves with everything in this box, as it is the repository of what needs to be accomplished in order to win the game [22]', 'X', 'consejo (las condiciones se comprueban en scN-vc)'],
['60.5-a', '60.5', 'Players now set up their initial forces within the parameters given in this box', 'D', 'S1:60.5-a (cada colocación y cada opción ofrecida cae en la zona del cuadro Deployment; ver scN-dep-*)'],
['60.5-b', '60.5', 'Unit groups are both identified by title and color-coded to their nationality', 'X', 'presentación'],
['60.5-c', '60.5', 'Groups preceded by a circled "S" are that player\'s starting forces and are set up in top-down order', 'D', 'S1:60.5-c (orden de colocación de los bandos = orden de los grupos S de arriba abajo; sin colocar al segundo antes de acabar el primero)'],
['60.5-d', '60.5', 'Starting Command markers begin the game in the Available Command box unless stated otherwise', 'S', 'S1:60.5-d (Command de los grupos S en Available; los de refuerzos aparte)'],
['60.5-e', '60.5', 'Infantry and gun units may set up inside allotted Bunkers, Pillboxes and Entrenchments, within stacking limits', 'E', 'S1:60.5-e (unidad en un fuerte: es infantería o cañón, en su mismo hex y dentro de la capacidad)'],
['60.5-e2', '60.5', '(lectura) "may set up inside": el motor mete automáticamente (autoFort) en el fuerte de su hex a la unidad colocada si cabe, sin pedir elección', 'L', 'limits.json 60.5-e2; S1:60.5-e2-WEAK (ningún fuerte queda sobrecargado; la salida gratis la ofrece P2 43.11)'],
['60.5-f', '60.5', 'Vehicles setting up in buildings, woods, or on a road in an otherwise impassable hex must begin In Column and within stacking limits', 'D', 'S1:60.5-f (+R:24.10-a,24.10-b,24.102-a)'],
['60.51-a', '60.51', 'During setup each player may deploy [30.21] a number of their allotted platoons up to their side\'s Available Command markers', 'E', 'S1:60.51-a (se ofrece setupDeploy sólo mientras queden; nunca más que los Command Available iniciales)'],
['60.51-b', '60.51', 'Do not count reinforcement Command entering play in later turns', 'D', 'S1:60.51-b (tope = Command de los grupos S)'],
['60.51-c', '60.51', 'Allotted squads cannot muster during setup', 'D', 'S1:60.51-c (ninguna acción muster en la colocación)'],
['60.52-a', '60.52', 'For each "Hidden" Sighting marker allotted, that side also receives a matching rectangular "Hiding" marker', 'S', 'S1:60.52-a (nº de marcadores Hidden por bando = tabla; las unidades ocultas ≤ marcadores)'],
['60.52-b', '60.52', 'Hidden units—along with any beneficial fortification they may be inside of—are placed underneath these oversized Hiding markers, off-map, and kept secret from the opponent until revealed', 'D', 'S1:60.52-b (cada unidad oculta está bajo un Hidden propio y su hex cumple la zona) +R:6.51-a'],
['60.53-a', '60.53', 'Groups preceded by a circled number indicate reinforcing pieces that do not begin the game in play but will instead enter the game when the Turn marker enters that space of the Time Track', 'D', 'S1:60.53-a (ninguna unidad/Command de refuerzo sale antes de su turno; todas las del turno entran en la colocación de refuerzos)'],
['60.53-b', '60.53', 'Place a "Reinforcements" marker on the appropriate space(s) of the Time Track as a reminder of their impending arrival', 'X', 'recordatorio físico'],
['60.6-a', '60.6', 'Players should read and familiarize themselves with any special rules shown in this box that haven\'t already been referred to', 'X', 'consejo (reglas: scN-A/B)'],
['60.7-a', '60.7', 'Finally, the player with the Initiative [20] begins the game by announcing the first order', 'D', 'S1:60.7-a (la primera orden la da el titular de la Initiative)'],
// ---- Escenario 0 (191-~452)
['sc0-title', 'Scenario 0', 'INTRODUCTORY SCENARIO — somewhere in France, 1944', 'X', 'título'],
['sc0-sr-a', 'Scenario 0 Situation Report', 'For this introductory scenario, lay out map 0', 'S', 'S1:60.21-a'],
['sc0-sr-b', 'Scenario 0 Situation Report', 'Have the US player sit to the map\'s west edge (as shown by the compass on the map) and the German player opposite him', 'X', 'colocación física'],
['sc0-sr-c', 'Scenario 0 Situation Report', 'Note: You can keep all the player aids in the box; everything on the player aids that is relevant to this scenario is printed to either side of the map', 'X', 'nota'],
['sc0-sr-d', 'Scenario 0 Situation Report', 'Set up the markers, cubes and pawn on the Track Display as listed to the right', 'S', 'S1:sc0-turn..sc0-fate'],
['sc0-sr-e', 'Scenario 0 Situation Report', 'Give cards 4 and 24 to the US player and card 49 to the German player. These will be your starting hands', 'S', 'S1:sc0-assets'],
['sc0-sr-f', 'Scenario 0 Situation Report', 'Then shuffle the remaining cards of the two asset decks, forming separate draw piles', 'S', 'S1:60.38-b'],
['sc0-sr-g', 'Scenario 0 Situation Report', 'Give the Fate card to the US player', 'S', 'S1:sc0-fate'],
['sc0-sr-h', 'Scenario 0 Situation Report', 'Next, place control markers into the two objective hexes indicated in the "Deployment" box', 'S', 'S1:sc0-obj'],
['sc0-sr-i', 'Scenario 0 Situation Report', 'After gathering up the pieces shown below from the countermix, the US player sets up their forces in the hexes indicated for each. The German player does the same for their units', 'S', 'S1:sc0.F* (hexes) y 60.1-d'],
['sc0-sr-j', 'Scenario 0 Situation Report', 'Make sure the vehicles set up with defined front arcs', 'S', 'S1:sc0-sr-j (todo vehículo con facing 0..5 definido)'],
['sc0-sr-j2', 'Scenario 0 Situation Report', '(no dice la dirección del frente de cada vehículo)', 'L', 'limits.json sc0-sr-j2; S1:sc0-sr-j2-WEAK (el facing es un entero 0..5 y no apunta fuera del arco hacia el rival más cercano)'],
['sc0-sr-k', 'Scenario 0 Situation Report', 'Note that the four Command markers will begin the game in the players\' respective "Available Command" boxes (on the Track Display)', 'S', 'S1:60.5-d, sc0.cmd'],
['sc0-sr-l', 'Scenario 0 Situation Report', 'There\'s no need to set them up on the map right away since they can be placed on the map at any time once play begins', 'R', 'R:4.2-a'],
['sc0-sr-m', 'Scenario 0 Situation Report', 'Because the Initiative pawn begins the game on the German side of the "0" space, the German player has the initiative and thus will get to perform the first order', 'D', 'S1:60.7-a (la primera orden es del GE)'],
['sc0-map', 'Scenario 0 Situation Report', 'Map: 0', 'S', 'S1:60.21-a'],
['sc0-turn', 'Scenario 0 Situation Report', 'Turn / Sudden Death Markers: 12 / 16', 'S', 'S1:60.31-a'],
['sc0-sniper', 'Scenario 0 Situation Report', 'Sniper Marker: US', 'S', 'S1:60.32-a'],
['sc0-init', 'Scenario 0 Situation Report', 'Initiative Pawn: 1 (German side of 0)', 'S', 'S1:60.33-a'],
['sc0-vp', 'Scenario 0 Situation Report', 'VP Marker: NA', 'S', 'S1:60.34-a + 60.34-c'],
['sc0-cubes', 'Scenario 0 Situation Report', 'Order Cubes: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10', 'S', 'S1:60.35-a'],
['sc0-cmd', 'Scenario 0 Situation Report', 'Command Radius Markers: US 3; Germany 2', 'S', 'S1:60.36-a'],
['sc0-air', 'Scenario 0 Situation Report', 'Air Support Marker: US', 'S', 'S1:60.37-a'],
['sc0-assets', 'Scenario 0 Situation Report', 'Asset Cards: US – 4, 24 (Light Mortars & Bazooka); Germany – 49 (Panzerfaust)', 'S', 'S1:60.38-a (+ anclas del catálogo: 4 Light Mortars, 24 Bazooka, 49 Panzerfaust)'],
['sc0-fate', 'Scenario 0 Situation Report', 'Fate Card: US', 'S', 'S1:60.39-a'],
['sc0-vc', 'Scenario 0 Victory Conditions', 'When the game ends, the winner is the side in control of the most objectives', 'R', 'R:21.3-c'],
['sc0-obj', 'Scenario 0 Deployment', 'Objectives—Place a control marker US side up in hex A2; German side up in hex R4. The five remaining objectives begin the game uncontrolled by either side', 'S', 'S1:sc0-obj (siete objetivos = contorno rojo del mapa; control inicial A2 US, R4 GE, resto vacío) +R:22.3-a,22.3-c'],
['sc0-dep-a', 'Scenario 0 Deployment', 'US Forces—Set up first in the hexes listed below', 'S', 'S1:sc0.F* (hexes) y fase de juego desde el inicio'],
['sc0-dep-b', 'Scenario 0 Deployment', 'German Forces—Set up last in the hexes listed below', 'S', 'S1:sc0.F* (hexes) y fase de juego desde el inicio'],
['sc0-sp', 'Scenario 0 Special Rules', 'Special Rules: None', 'S', 'S1:sc0-sp (S.special vacío: ninguna regla especial activa)'],
// ---- Escenario 1
['sc1-title', 'Scenario 1', 'MARCH INTO AMBUSH — La Cambe, southwest of Omaha Beach, France, 8 June 1944', 'X', 'título'],
['sc1-story-a', 'Scenario 1 Situation Report', 'By the morning of June 8th ... (116th, 115th and 175th Regiments)', 'X', 'historia'],
['sc1-story-b', 'Scenario 1 Situation Report', 'The 175th Regiment had the most challenging task ... 747th Tank Battalion', 'X', 'historia'],
['sc1-story-c', 'Scenario 1 Situation Report', 'At 4am, the entire regiment continued to march ... La Cambe, straight ahead', 'X', 'historia (cita 1: Balkoski p. 168)'],
['sc1-story-d', 'Scenario 1 Situation Report', 'Just outside La Cambe, the enemy was waiting ... captured German order (cita 2: Balkoski p. 169)', 'X', 'historia'],
['sc1-map', 'Scenario 1 Situation Report', 'Map: 1', 'S', 'S1:60.21-a'],
['sc1-turn', 'Scenario 1 Situation Report', 'Turn / Sudden Death Markers: 12 / 16', 'S', 'S1:60.31-a'],
['sc1-sniper', 'Scenario 1 Situation Report', 'Sniper Marker: Germany', 'S', 'S1:60.32-a'],
['sc1-init', 'Scenario 1 Situation Report', 'Initiative Pawn: 4 (US side of 0)', 'S', 'S1:60.33-a'],
['sc1-vp', 'Scenario 1 Situation Report', 'VP Marker: NA', 'S', 'S1:60.34-a + 60.34-c'],
['sc1-cubes', 'Scenario 1 Situation Report', 'Order Cubes: all random', 'S', 'S1:60.35-b'],
['sc1-cmd', 'Scenario 1 Situation Report', 'Command Radius Markers: US 3; Germany 3', 'S', 'S1:60.36-a'],
['sc1-air', 'Scenario 1 Situation Report', 'Air Support Marker: US', 'S', 'S1:60.37-a'],
['sc1-assets', 'Scenario 1 Situation Report', 'Asset Cards: US – 6, 16, 31 + one random; Germany – 53 + one random', 'S', 'S1:60.38-a,60.38-c'],
['sc1-fate', 'Scenario 1 Situation Report', 'Fate Card: US', 'S', 'S1:60.39-a'],
['sc1-vc', 'Scenario 1 Victory Conditions', 'At the end of the game, the US wins if they control all five objectives. Any other result is a German win', 'R', 'R:21.3-c'],
['sc1-obj', 'Scenario 1 Deployment', 'Objectives—Place a Control marker German side face-up into each of the five objective hexes', 'S', 'S1:sc1-obj (cinco objetivos = contorno rojo; todos GE) +R:22.3-a,22.3-c'],
['sc1-dep-a', 'Scenario 1 Deployment', 'Company A and tanks of the 747th—In one or more of road hexes M8, N8, O8, P8, Q8 and R8', 'D', 'S1:sc1-dep-a (cada colocación/oferta del US ∈ {M8..R8})'],
['sc1-dep-b', 'Scenario 1 Deployment', '916th Regt. and attached weapons—Any hexes with positive cover or hexes with zero cover but not in LOS of a US unit', 'D', 'S1:sc1-dep-b (cover>0 o sin LOS desde ninguna unidad US ya colocada; también los Sighting)'],
['sc1-dep-c', 'Scenario 1 Deployment', 'Concealed AT gun—Set this aside (it does not set up on map)', 'S', 'S1:sc1-dep-c (el PaK 43 empieza aparte y en la lista de ocultos)'],
['sc1-dep-d', 'Scenario 1 Deployment', '13 Company B—Any hexes along the east map edge', 'D', 'S1:sc1-dep-d (llega en el turno 13; colocación en el borde Este)'],
['sc1-dep-e', 'Scenario 1 Deployment', '14 Company C—Any hexes along the east map edge', 'D', 'S1:sc1-dep-e (llega en el turno 14; colocación en el borde Este)'],
['sc1-A', 'Scenario 1 Special Rules', 'A. Sighting Markers: 6 Hidden Unit and 4 False Sighting', 'S', 'S1:sc1-A (diez Sighting del bando GE: 6 hidden y 4 false)'],
['sc1-B-a', 'Scenario 1 Special Rules', 'B. Concealed Anti-Tank Gun: At any time during a US Assault or Move order, the German player may place the 8.8cm PaK 43 into any building or woods hex', 'E', 'S1:sc1-B-a (sólo se coloca durante una orden Assault/Move del US, en hex de edificio o bosque) +limits.json sc1-B-a'],
['sc1-B-a2', 'Scenario 1 Special Rules', '(lectura) "at any time" = en cada ventana de Op Fire del GE durante esa orden', 'L', 'limits.json sc1-B-a2; S1:sc1-B-a2-WEAK (con el cañón aparte y una ventana Op Fire del GE en orden Move/Assault del US se ofrece placeConcealed en cada hex de edificio/bosque libre)'],
['sc1-B-b', 'Scenario 1 Special Rules', 'When placed, it may immediately make up to three Op Fire attacks at the last enemy unit to have expended a MP', 'D', 'S1:sc1-B-b (≤3 disparos del cañón recién colocado, todos contra el último que gastó PM)'],
['sc1-B-c', 'Scenario 1 Special Rules', '(pay Initiative for these shots normally)', 'D', 'S1:sc1-B-c (coste de Op Fire normal por disparo, según su estado de Command)'],
['sc1-B-d', 'Scenario 1 Special Rules', 'During these three shots, the \'88\' cannot miss due to hindrance [34.142]', 'D', 'S1:sc1-B-d (ningún miss en esos disparos)'],
['sc1-B-e', 'Scenario 1 Special Rules', 'and will not become spent [35.63] regardless of the dice rolls', 'D', 'S1:sc1-B-e (spent=false en esos disparos)'],
['sc1-F-note', 'Scenario 1 Forces', '(notas de la caja Forces: Sighting 13 = marcador, 8.8cm PaK 43 con superíndice B)', 'X', 'maquetación'],
// ---- Escenario 2
['sc2-title', 'Scenario 2', 'PURPLE HEART HILL — Le Mesnil-Rouxelin, north of Saint-Lô, France, 18 June 1944', 'X', 'título'],
['sc2-story-a', 'Scenario 2 Situation Report', 'The 29th attained their initial objectives ... Gen. Gerhardt was ordered to dig in', 'X', 'historia'],
['sc2-story-b', 'Scenario 2 Situation Report', 'The 29th was unexpectedly ordered to resume its attack against St. Lô on June 16th ... (cita Balkoski p. 212)', 'X', 'historia'],
['sc2-story-c', 'Scenario 2 Situation Report', 'Advance elements of the 1st Battalion of the 175th had reached ... Hill 108 ... hedgerows blocked observation', 'X', 'historia'],
['sc2-story-d', 'Scenario 2 Situation Report', 'On June 18th, the Germans delivered a shocking bombardment ... 224th Artillery Battalion ... By the next day the 2nd Battalion was rotated into the line', 'X', 'historia'],
['sc2-note', 'Scenario 2 Situation Report', 'NOTE: It is not recommended to play this scenario with the optional events as there are insufficient Command markers available. If desired, players could use coins with "heads" as Mission Command and "tails" as Tactical', 'X', 'consejo; el arnés activa eventos en 2+impar y el oráculo no lo penaliza'],
['sc2-map', 'Scenario 2 Situation Report', 'Map: 2', 'S', 'S1:60.21-a'],
['sc2-turn', 'Scenario 2 Situation Report', 'Turn / Sudden Death Markers: 5 / 13', 'S', 'S1:60.31-a'],
['sc2-sniper', 'Scenario 2 Situation Report', 'Sniper Marker: US', 'S', 'S1:60.32-a'],
['sc2-init', 'Scenario 2 Situation Report', 'Initiative Pawn: 12 (German side of 0)', 'S', 'S1:60.33-a'],
['sc2-vp', 'Scenario 2 Situation Report', 'VP Marker: NA', 'S', 'S1:60.34-a + 60.34-c'],
['sc2-cubes', 'Scenario 2 Situation Report', 'Order Cubes: 1, 1, 1, R, R, R, R, R, R, R', 'S', 'S1:60.35-a,60.35-b'],
['sc2-cmd', 'Scenario 2 Situation Report', 'Command Radius Markers: US 3; Germany 3', 'S', 'S1:60.36-a'],
['sc2-air', 'Scenario 2 Situation Report', 'Air Support Marker: US', 'S', 'S1:60.37-a'],
['sc2-assets', 'Scenario 2 Situation Report', 'Asset Cards: US – 16, 20, 22, 31, 34 + one random; Germany – three random (B)', 'S', 'S1:60.38-a,60.38-c (+ sc2-B-a..c)'],
['sc2-fate', 'Scenario 2 Situation Report', 'Fate Card: Germany', 'S', 'S1:60.39-a'],
['sc2-vc', 'Scenario 2 Victory Conditions', 'At the end of the game, the Germans win if they control at least three of the five objectives. Any other result is a US win', 'R', 'R:21.3-c'],
['sc2-obj', 'Scenario 2 Deployment', 'Objectives—Place a Control marker US side face up into each of the five objective hexes', 'S', 'S1:sc2-obj (cinco objetivos = contorno rojo; todos US) +R:22.3-a,22.3-c'],
['sc2-dep-a', 'Scenario 2 Deployment', 'I Bn. and attached heavy weapons—Any hexes not along a map edge that are within 5 hexes of any objective(s)', 'D', 'S1:sc2-dep-a (no borde y distancia ≤5 a algún objetivo; también Sighting y Entrenchments)'],
['sc2-dep-b', 'Scenario 2 Deployment', '914th Regt. and attached assault guns—Divide all starting German units into three groups of at least one unit each', 'D', 'S1:sc2-dep-b (existe un reparto en tres grupos no vacíos: ≥1 unidad que pueda ir al borde Oeste, otra al Sur y otra al Este, distintas)'],
['sc2-dep-b2', 'Scenario 2 Deployment', 'One group sets up in any hexes along the west map edge, the second group in any south edge hexes, and the third group in any east edge hexes', 'D', 'S1:sc2-dep-b2 (cada unidad GE de inicio está en un hex del borde O, S o E)'],
['sc2-dep-c', 'Scenario 2 Deployment', '7 Cannon Co. & Co. D—Any hexes along the north edge', 'D', 'S1:sc2-dep-c (llega en el turno 7; borde Norte)'],
['sc2-dep-d', 'Scenario 2 Deployment', '8 941st Regt. and attached heavy weapons—Any hexes along the south edge', 'D', 'S1:sc2-dep-d (llega en el turno 8; borde Sur)'],
['sc2-A', 'Scenario 2 Special Rules', 'A. Sighting Markers: 6 Wire, 2 Mines, 6 Hidden Unit and 4 False Sighting', 'S', 'S1:sc2-A (18 Sighting del US con ese contenido)'],
['sc2-B-a', 'Scenario 2 Special Rules', 'B. Hammering the Hill: Take the eight artillery assets out of the German deck (cards 38-45)', 'S', 'S1:sc2-B-a (la mano GE sale de 38-45)'],
['sc2-B-b', 'Scenario 2 Special Rules', 'Shuffle these eight cards together then randomly draw three for the German hand', 'S', 'S1:sc2-B-b (tres cartas distintas de 38-45 en la mano GE; ninguna otra)'],
['sc2-B-c', 'Scenario 2 Special Rules', 'Shuffle the other five artillery cards back into the German deck', 'S', 'S1:sc2-B-c (las otras cinco están en el mazo GE junto al resto de la nacionalidad)'],
['sc2-B-d', 'Scenario 2 Special Rules', 'The German player must begin the game by conducting three Asset orders in a row', 'D', 'S1:sc2-B-d (las tres primeras órdenes del GE son Asset si se ofrece alguna)'],
['sc2-B-d2', 'Scenario 2 Special Rules', '(lectura) "three in a row" = las tres primeras órdenes del propio alemán, aunque la Initiative cambie de lado entre ellas', 'L', 'limits.json sc2-B-d2; S1:sc2-B-d2-WEAK (no se ofrece una orden no-Asset al GE mientras queden Asset forzadas y exista alguna Asset ofrecida)'],
// ---- Escenario 3 (líneas 1087-1250: Situation Report y cajas; las cartas de la caja Forces están en la página 9 y se incluyen también aquí (el bloque S2 empieza en mitad de esa caja))
['sc3-title', 'Scenario 3', 'FIRE IN THE FIELDS — Belle Fontaine, east of Saint-Lô, France, 11 July 1944', 'X', 'título'],
['sc3-story-a', 'Scenario 3 Situation Report', 'By the end of June the 29th was fully exhausted ... "one squad, one tank, one field"', 'X', 'historia'],
['sc3-story-b', 'Scenario 3 Situation Report', 'On July 11th, the renewed offensive to take St. Lô commenced ... initial attack nearly six hours late (cita Balkoski p. 245)', 'X', 'historia'],
['sc3-story-c', 'Scenario 3 Situation Report', 'Even without armor support ... defeat hung in the air ... 115th had all three battalions in the line', 'X', 'historia'],
['sc3-map', 'Scenario 3 Situation Report', 'Map: 3', 'S', 'S1:60.21-a'],
['sc3-turn', 'Scenario 3 Situation Report', 'Turn / Sudden Death Markers: 9 / 13', 'S', 'S1:60.31-a'],
['sc3-sniper', 'Scenario 3 Situation Report', 'Sniper Marker: Germany', 'S', 'S1:60.32-a'],
['sc3-init', 'Scenario 3 Situation Report', 'Initiative Pawn: 10 (US side of 0)', 'S', 'S1:60.33-a'],
['sc3-vp', 'Scenario 3 Situation Report', 'VP Marker: 0', 'S', 'S1:60.34-a (pista activa en 0)'],
['sc3-cubes', 'Scenario 3 Situation Report', 'Order Cubes: all random', 'S', 'S1:60.35-b'],
['sc3-cmd', 'Scenario 3 Situation Report', 'Command Radius Markers: US 3; Germany 2', 'S', 'S1:60.36-a'],
['sc3-air', 'Scenario 3 Situation Report', 'Air Support Marker: US', 'S', 'S1:60.37-a'],
['sc3-assets', 'Scenario 3 Situation Report', 'Asset Cards: US – 8, 10, 18, 25, 30 + one random; Germany – 46, 53 + one random', 'S', 'S1:60.38-a,60.38-c'],
['sc3-fate', 'Scenario 3 Situation Report', 'Fate Card: US', 'S', 'S1:60.39-a'],
['sc3-vc-a', 'Scenario 3 Victory Conditions', 'The US player gains 8 VPs for each of the five objectives under their control (and loses 8 VPs if an objective reverts to German control)', 'R', 'R:22.3-e,22.1-a'],
['sc3-vc-b', 'Scenario 3 Victory Conditions', 'The German player gains 1 VP for each eliminated US infantry unit', 'R', 'R:22.1-a,22.1-b'],
['sc3-obj', 'Scenario 3 Deployment', 'Objectives—Place a Control marker German side face-up into each of the five objective hexes', 'S', 'S1:sc3-obj (cinco objetivos = contorno rojo; todos GE) +R:22.3-a,22.3-c'],
['sc3-dep-a', 'Scenario 3 Deployment', 'I & II Companies—Any hexes not along a map edge', 'D', 'S1:sc3-dep-a (también Entrenchments y Sighting)'],
['sc3-dep-b', 'Scenario 3 Deployment', 'Company A—Any green map edge hexes labeled US Entry A', 'D', 'S1:sc3-dep-b (franja verde Entry A del mapa 3: R1..R5)'],
['sc3-dep-c', 'Scenario 3 Deployment', '10 Company B—Any green map edge hexes labeled US Entry B', 'D', 'S1:sc3-dep-c (llega en el turno 10; N1..Q1)'],
['sc3-dep-d', 'Scenario 3 Deployment', '11 Company C—Any green map edge hexes', 'D', 'S1:sc3-dep-d (llega en el turno 11; Entry A o B)'],
['sc3-dep-e', 'Scenario 3 Deployment', '11 Reinforcing Paras—Any road hex along the west map edge', 'D', 'S1:sc3-dep-e (llega en el turno 11; hex con carretera en el borde Oeste)'],
['sc3-A', 'Scenario 3 Special Rules', 'A. Sighting Markers: 4 Wire, 6 Mines, 6 Hidden Unit and 6 False Sighting', 'S', 'S1:sc3-A (22 Sighting del GE)'],
['sc3-B', 'Scenario 3 Special Rules', 'B. Pre-Registered Fire: the German player may play the German Fighter and Fighter Bomber cards as if they were Heavy Battery asset cards ... (no smoke, automatically accurate, permanently removed)', 'R', 'R:45.6-a,45.7-a'],
];
// ---- filas de las cajas "Forces" (generadas de lib/s1_tables.js)
const ROWS = [];
for (const n of [0, 1, 2, 3]) {
  const T = TAB[n];
  T.groups.forEach((g, gi) => {
    (g.rows || []).forEach((r, ri) => ROWS.push([`sc${n}.F${gi + 1}.${ri + 1}`, `Scenario ${n} Forces`, `${g.side} ${g.circ ? '(' + g.circ + ') ' : 'S '}${g.label}: ${r.c.name} ×${r.n}${r.hexes ? ' en ' + r.hexes.join(', ') : ''}`, 'S', 'S1:forces (multiconjunto por bando/turno de llegada = cajas Forces)']));
    if (g.cmd) ROWS.push([`sc${n}.F${gi + 1}.cmd`, `Scenario ${n} Forces`, `${g.side} ${g.circ ? '(' + g.circ + ') ' : 'S '}${g.label}: Mission Command ×${g.cmd}`, 'S', 'S1:forces (Command: Available los S, "future" los circulados)']);
    if (g.sight) ROWS.push([`sc${n}.F${gi + 1}.sight`, `Scenario ${n} Forces`, `${g.side} ${g.label}: Sighting ×${Object.values(g.sight).reduce((a, b) => a + b, 0)} (${JSON.stringify(g.sight)})`, 'S', 'S1:forces (Sighting por contenido)']);
    if (g.forts.entrenchments) ROWS.push([`sc${n}.F${gi + 1}.fort`, `Scenario ${n} Forces`, `${g.side} ${g.label}: Entrenchments ×${g.forts.entrenchments}`, 'S', 'S1:forces (Entrenchments)']);
  });
}
C.push(...ROWS);
module.exports = { CLS, C };
if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const out = ['# Cláusulas del bloque S1 — scenarios.txt 1-1250 (SCENARIO SETUP 60.x, escenarios 0, 1, 2 y reglas/despliegue del 3)', '',
    'Generado por `node audit/oracle/clauses/S1.src.js`. Clases: DINAMICA=check en cada paso; SETUP=init; ELECCION-JUGADOR=se comprueba que se OFRECE la opción; FLAVOR=sin efecto; LIMITE=en limits.json con versión débil `-WEAK`; DINAMICA (otro bloque)=la regla se comprueba en el bloque indicado (campo "R:").',
    'Fuente: scenarios.txt 1-1250 contrastado con las páginas 2-8 de rules/scenarios.pdf rasterizadas (cajas Situation Report/Deployment/Special Rules/Forces). La caja Forces del escenario 3 (p. 9) cae a caballo entre S1 y S2 y se verifica aquí.', '',
    '| ID | Regla | Cita | Clase | Dónde se comprueba |', '|---|---|---|---|---|'];
  const count = {}; const ids = new Set();
  for (const [id, ref, q, c, w] of C) { if (ids.has(id)) throw new Error('ID duplicado ' + id); ids.add(id); count[CLS[c]] = (count[CLS[c]] || 0) + 1; out.push(`| ${id} | ${ref} | ${q.replace(/\|/g, '/')} | ${CLS[c]} | ${w.replace(/\|/g, '/')} |`); }
  out.push('', `Total: ${C.length} frases/bloques. ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(', '));
  fs.writeFileSync(path.join(__dirname, 'S1.md'), out.join('\n') + '\n');
  const rd = (f) => (fs.existsSync(path.join(__dirname, '..', f)) ? fs.readFileSync(path.join(__dirname, '..', f), 'utf8') : '');
  const chk = rd('checks/S1.js') + rd('directed/S1.js');
  const lim = JSON.parse(rd('limits.json')).filter((l) => l.bloque === 'S1').map((l) => l.id);
  const others = fs.readdirSync(__dirname).filter((f) => /^[RPS]\d\.md$/.test(f) && f !== 'S1.md').map((f) => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
  const miss = [];
  for (const [id, , , c, w] of C) {
    if (['D', 'S', 'F', 'E'].includes(c) && !/^directed/.test(w) && !/^sc\d\.F\d\./.test(id) && !chk.includes("'" + id + "'") && !chk.includes('`sc${sc}-' + id.slice(4))) miss.push('SIN CHECK ' + id);
    if (/^sc\d\.F\d\./.test(id) && !chk.includes('rowId(')) miss.push('SIN CHECK de filas ' + id);
    if (c === 'L' && !lim.includes(id)) miss.push('SIN limits.json ' + id);
    if (c === 'L' && !chk.includes("'" + id + "-WEAK'")) miss.push('SIN WEAK ' + id);
    if (c === 'R') for (const r of w.replace(/^R:/, '').split(',')) if (!others.includes('| ' + r + ' |')) miss.push(`REF inexistente ${id} -> ${r}`);
  }
  console.log(`S1.md: ${C.length} frases; ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(' '));
  if (miss.length) { console.log(miss.join('\n')); process.exitCode = 1; }
}
