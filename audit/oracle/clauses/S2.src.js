'use strict';
// Fuente de las cláusulas del bloque S2 (scenarios.txt 1250-2700: cola de la caja Forces del escenario 3, escenarios 4, 5, 6 y 7 completos y el inicio del Situation Report del escenario 8 (sólo sabor histórico; sus reglas son de S3)).
// `node audit/oracle/clauses/S2.src.js` regenera S2.md y valida cobertura (checks/directed/limits + que las referencias R: existen en otras cláusulas).
// Texto contrastado con las páginas 9-17 del PDF (rules/scenarios.pdf) rasterizadas. Las filas de las cajas "Forces" se generan de lib/s2_tables.js (transcritas de las imágenes de las cartas).
// Clases: D=DINAMICA S=SETUP F=FIN E=ELECCION-JUGADOR X=FLAVOR L=LIMITE R=DINAMICA repetida en otro bloque (campo 5 "R:<ids>")
const { TAB } = require('../lib/s2_tables');
const CLS = { D: 'DINAMICA', S: 'SETUP', F: 'FIN', E: 'ELECCION-JUGADOR', X: 'FLAVOR', L: 'LIMITE', R: 'DINAMICA (otro bloque)' };
const SIT = (n) => `Scenario ${n} Situation Report`, DEP = (n) => `Scenario ${n} Deployment`, SPR = (n) => `Scenario ${n} Special Rules`, VCR = (n) => `Scenario ${n} Victory Conditions`;
const C = [
// ---- cola de la caja Forces del escenario 3 (líneas 1250-1330; se verifica en S1)
['sc3-forces-tail', 'Scenario 3 Forces (p. 9)', 'Co. B (Veteran, Rifle, Green, M1919/M1917/.50 cal) y Co. C / I Bn. / 115th Rgt.; German I & II Co. / 9th Para. Rgt. (Para, MG 34, MG 42, Sighting) y refuerzos de III Co.', 'R', 'R:sc3.F3.1,sc3.F4.1,sc3.F5.1,sc3.F1.1'],
// ================================================================= ESCENARIO 4 (líneas 1331-1700)
['sc4-title', 'Scenario 4', 'ON THE ROAD TO ST LÔ — La Boulaye, east of Saint-Lô, France, 12 July 1944', 'X', 'título'],
['sc4-story-a', SIT(4), 'While the 115th was stuck in front of Luzerne ... Gen. Gerhardt insisted on the 116th continuing to attack forward to take La Madeleine ... in concert with an attack by the 175th', 'X', 'historia'],
['sc4-story-b', SIT(4), 'Uncle Charlie ... committed some of his armor strength—platoons of the 747th ... In addition, the 2nd Infantry Division ... Hill 192 ... This had the effect of shutting down very heavy barrages in the 29th\'s sector', 'X', 'historia (el efecto de juego está en la regla especial C)'],
['sc4-story-c', SIT(4), '"The 116th first felt the wrath of German artillery on the morning of July 12 ..." — Page 246, Beyond the Beachhead, Joseph Balkoski', 'X', 'cita histórica'],
['sc4-story-d', SIT(4), 'Nothing went right on July 12th for the entire division ... hidden 88\'s ... last day of armor support ... fuel shortage ... Gen. Gerhardt declared two full days of rest', 'X', 'historia'],
['sc4-map', SIT(4), 'Map: 4', 'S', 'S2:sc4-map'],
['sc4-turn', SIT(4), 'Turn / Sudden Death Markers: 9 / 13', 'S', 'S2:sc4-turn'],
['sc4-sniper', SIT(4), 'Sniper Marker: Germany', 'S', 'S2:sc4-sniper'],
['sc4-init', SIT(4), 'Initiative Pawn: 10 (US side of 0)', 'S', 'S2:sc4-init'],
['sc4-vp', SIT(4), 'VP Marker: 0', 'S', 'S2:sc4-vp'],
['sc4-cubes', SIT(4), 'Order Cubes: all random', 'S', 'S2:sc4-cubes'],
['sc4-cmd', SIT(4), 'Command Radius Markers: US 3; Germany 3', 'S', 'S2:sc4-cmd'],
['sc4-air', SIT(4), 'Air Support Marker: US', 'S', 'S2:sc4-air'],
['sc4-assets', SIT(4), 'Asset Cards: US – 10, 18, 19, 22, 29 + one random; Germany – 44, 45, 47, 50, 54 + one random', 'S', 'S2:sc4-assets (cartas nombradas + 1 aleatoria de su nacionalidad)'],
['sc4-fate', SIT(4), 'Fate Card: US', 'S', 'S2:sc4-fate'],
['sc4-vc-a', VCR(4), 'The US player gains 8 VPs for each of the five objectives under their control (and loses 8 VPs if an objective reverts to German control)', 'R', 'R:22.3-d,22.3-e'],
['sc4-vc-b', VCR(4), 'The German player gains victory points for elimination of US units: 3 VPs per vehicle; 2 VPs per gun; 1 VP per infantry', 'R', 'R:22.1-a,22.1-b'],
['sc4-obj', DEP(4), 'Objectives—Place a Control marker German side face-up into each of the five objective hexes', 'S', 'S2:sc4-obj (cinco objetivos del mapa; todos GE) +R:22.3-c'],
['sc4-dep-a', DEP(4), 'German Forces—Any hexes not along a map edge', 'D', 'S2:sc4-dep-a (también Entrenchments y Sighting)'],
['sc4-dep-b', DEP(4), 'Companies A & B, attachments, and 747th Armor—Any green map edge hexes labeled US Entry A', 'D', 'S2:sc4-dep-b (franja verde Entry A del mapa 4: P1?,Q1,R1..R4)'],
['sc4-dep-b2', DEP(4), '(lectura) Entry A del mapa 4: la franja verde incluye el hex P1 (sólo toca el borde por un lado)', 'L', 'limits.json sc4-dep-b2'],
['sc4-dep-c', DEP(4), '11 Company C—Any green map edge hexes labeled US Entry B', 'D', 'S2:sc4-dep-c (franja Entry B R7..R10)'],
['sc4-reinf', DEP(4), '11 (turn of entry marker)—Company C enters in turn 11, not before', 'D', 'S2:sc4-reinf'],
['sc4-A', SPR(4), 'A. Sighting Markers: 2 Roadblock, 4 Wire, 8 Mines, 6 Hidden Unit and 6 False Sighting', 'S', 'S2:sc4-A (26 Sighting del GE por contenido)'],
['sc4-B-a', SPR(4), 'B. Elusive Tank Destroyers: Whenever the US player announces their intention to perform a Return Fire attack against a Direct Firing German 8.8cm PaK 43, the German player may discard any Battery asset card from their hand', 'E', 'S2:sc4-B-a (la oferta aparece al anunciar el RF contra un PaK 43 en fuego directo y sólo si hay Battery en la mano GE)'],
['sc4-B-b', SPR(4), '... may discard any Battery asset card from their hand (cualquier Battery; el alemán puede rehusar)', 'E', 'S2:sc4-B-b (descartes ofrecidos = Batteries en mano, más pasar)'],
['sc4-B-c', SPR(4), 'If they do, the US player\'s Return Fire attack is immediately cancelled with no effect (no Initiative is spent by the US ...)', 'D', 'S2:sc4-B-c (carta descartada, sin disparo, sin coste de Initiative)'],
['sc4-B-c2', SPR(4), '... and no other Return Fire attempt may be made against that shot', 'D', 'S2:sc4-B-c2 (tras cancelar no queda ningún Return Fire abierto)'],
['sc4-B-d', SPR(4), 'If the German player uses this option, they may then relocate the unit up to 2 hexes away from its current position', 'E', 'S2:sc4-B-d (destinos a ≤2 hexes; quedarse es posible)'],
['sc4-B-e', SPR(4), '... but no closer to any on-map US unit', 'D', 'S2:sc4-B-e (ningún destino más cerca de un US en el mapa)'],
['sc4-B-d2', SPR(4), '(lectura) la reubicación: terreno, apilamiento y facing del destino no están definidos en el texto', 'L', 'limits.json sc4-B-d2'],
['sc4-C-a', SPR(4), 'C. Suppression of Hill 192 Artillery: Whenever the German player announces a Heavy Battery asset order, the US player may play a Fighter Bomber asset from their hand', 'E', 'S2:sc4-C-a (la ventana de Counterbattery ofrece el FB del US)'],
['sc4-C-b', SPR(4), '... as if it were a Counterbattery Fire card', 'D', 'S2:sc4-C-b (efecto 45.4: la Battery se cancela y se retira del juego) +R:45.4-d,45.4-e'],
['sc4-C-c', SPR(4), '(sólo "Heavy Battery"): ante otras Battery (Light/Medium/Mortar) no se ofrece el FB', 'D', 'S2:sc4-C-c'],
// ================================================================= ESCENARIO 5
['sc5-title', 'Scenario 5', 'STUCK IN THE VALLEY — Percy, well southwest of Saint-Lô, France, 30 July 1944', 'X', 'título'],
['sc5-story-a', SIT(5), 'After the city of St. Lô was captured by the 18th of July ... From July 24th through July 30th, the division drove aggressively southwest of the Vire River ...', 'X', 'historia'],
['sc5-story-b', SIT(5), 'Late in the evening of July 29th, the 115th passed through the 175th at Villebaudon ... four supporting tank destroyers from the 803rd lay burning ... Additional support quickly came from the 3rd Battalion ...', 'X', 'historia'],
['sc5-story-c', SIT(5), 'American artillery support was not available because Percy was in a valley that blocked line of sight radio communications with the supporting artillery', 'X', 'historia (el efecto de juego está en la regla especial C)'],
['sc5-story-d', SIT(5), '"The enemy tanks were ramming the opposite side of our hedgerow ..." — Page 288, Beyond the Beachhead, Joseph Balkoski; ... a crushing artillery barrage was called down upon the German tanks ... nearly 1700 casualties', 'X', 'cita histórica'],
['sc5-map', SIT(5), 'Map: 5', 'S', 'S2:sc5-map'],
['sc5-turn', SIT(5), 'Turn / Sudden Death Markers: 9 / 13', 'S', 'S2:sc5-turn'],
['sc5-sniper', SIT(5), 'Sniper Marker: Germany', 'S', 'S2:sc5-sniper'],
['sc5-init', SIT(5), 'Initiative Pawn: 4 (US side of 0)', 'S', 'S2:sc5-init'],
['sc5-vp', SIT(5), 'VP Marker: 0', 'S', 'S2:sc5-vp'],
['sc5-cubes', SIT(5), 'Order Cubes: all random', 'S', 'S2:sc5-cubes'],
['sc5-cmd', SIT(5), 'Command Radius Markers: US 3; Germany 3', 'S', 'S2:sc5-cmd'],
['sc5-air', SIT(5), 'Air Support Marker: US', 'S', 'S2:sc5-air'],
['sc5-assets', SIT(5), 'Asset Cards: US – 7, 10, 16, 22, 28 + one random; Germany – 38, 50, 54 + one random', 'S', 'S2:sc5-assets'],
['sc5-fate', SIT(5), 'Fate Card: Germany', 'S', 'S2:sc5-fate'],
['sc5-vc-a', VCR(5), 'The US player gains 8 VPs for each of the five objectives under their control (and loses 8 VPs if an objective reverts to German control)', 'R', 'R:22.3-d,22.3-e'],
['sc5-vc-b', VCR(5), 'The German player gains victory points for elimination of US units: 3 VPs per vehicle and 1 VP per infantry', 'R', 'R:22.1-a,22.1-b'],
['sc5-obj', DEP(5), 'Objectives—Place a Control marker German side face-up into each of the five objective hexes', 'S', 'S2:sc5-obj +R:22.3-c'],
['sc5-dep-a', DEP(5), 'Hidden SP guns—Set these aside (they do not set up on map)', 'S', 'S2:sc5-dep-a (3 JagdPz IV aside, ocultos, sin hex)'],
['sc5-dep-b', DEP(5), 'I Bn. and Tank Destroyers—Any green map edge hexes labeled US Entry A', 'D', 'S2:sc5-dep-b (franja Entry A del mapa 5: A1-A6,B1..G1, leída de la imagen del mapa)'],
['sc5-dep-c', DEP(5), '10 III Bn.—Any green map edge hexes labeled US Entry B', 'D', 'S2:sc5-dep-c (franja Entry B: H1..Q1; llega en el turno 10)'],
['sc5-dep-d', DEP(5), '10 Attached heavy weapons—Any green map edge hexes', 'D', 'S2:sc5-dep-d (A ∪ B; turno 10)'],
['sc5-dep-e', DEP(5), '10 156th PGR—Any gray map edge hexes', 'D', 'S2:sc5-dep-e (franja gris H12..R12,R11..R3; turno 10)'],
['sc5-dep-f', DEP(5), '11 Supporting tanks—Any gray map edge hexes', 'D', 'S2:sc5-dep-f (franja gris; turno 11)'],
['sc5-reinf', DEP(5), '10 / 11 (turn of entry marker)—the units enter in turn 10 / 11, not before', 'D', 'S2:sc5-reinf'],
['sc5-A-a', SPR(5), 'A. Move to Contact: As long as no German unit is on the map, the US player can only perform Move orders', 'D', 'S2:sc5-A-a (sólo Move si alguna cubo da Move)'],
['sc5-A-a2', SPR(5), '(lectura) si ningún cubo del US da Move el texto no se puede cumplir: el motor ofrece las demás órdenes a coste 0', 'L', 'limits.json sc5-A-a2'],
['sc5-A-b', SPR(5), '... but spends no initiative for cube removal', 'D', 'S2:sc5-A-b (coste 0 en la orden)'],
['sc5-A-c', SPR(5), '... and for unit activation', 'D', 'S2:sc5-A-c (coste 0 en la activación)'],
['sc5-A-d', SPR(5), '(lectura) "As long as no German unit is on the map": unidad en el mapa = loc "map"; la restricción se levanta con la primera', 'L', 'limits.json sc5-A-d'],
['sc5-A-e', SPR(5), '("As long as"): con un alemán en el mapa la restricción termina: las órdenes se pagan por su fila', 'D', 'S2:sc5-A-e'],
['sc5-B-a', SPR(5), 'B. Hidden Self-Propelled Guns: At any time after the first MP of the game has been spent', 'D', 'S2:sc5-B-a (placeConcealed sólo tras el primer PM gastado; pivotar y cráter cuentan)'],
['sc5-B-b', SPR(5), '... the German player may place one of the set-aside JagdPz IV into any hex within LOS of a US unit if that LOS crosses a Bocage hexside of the placement hex', 'D', 'S2:sc5-B-b (hex con LOS de un US cruzando un hexside Bocage del hex; LOS con elevación = ambiguo)'],
['sc5-B-c', SPR(5), '... place one of the set-aside JagdPz IV (3 aside; vehículo en edificio/bosque En Columna)', 'D', 'S2:sc5-B-c (sólo uno de los JagdPz IV apartados; máx. 3)'],
['sc5-B-f', SPR(5), 'If placed during a US Move or Assault order, the JagdPz IV may immediately make up to three Op Fire attacks', 'D', 'S2:sc5-B-f (colocado fuera de Move/Assault no abre los 3 disparos: el disparo normal conserva el hindrance)'],
['sc5-B-d', SPR(5), '... at the last US unit to have expended MPs', 'D', 'S2:sc5-B-d (objetivo = último US que gastó PM; ≤3 disparos)'],
['sc5-B-d2', SPR(5), '(pay Initiative for these shots normally)', 'D', 'S2:sc5-B-d2 (coste = estado de Command: 0 mission / 1 tactical / 2 sin Command)'],
['sc5-B-e', SPR(5), 'During these three shots, the JagdPz IV cannot miss due to hindrance [34.142] and will not become spent [35.63] regardless of the dice rolls', 'D', 'S2:sc5-B-e (hindrance 0; nunca Spent)'],
['sc5-B-a2', SPR(5), '(lectura) "At any time": se admite la colocación en cualquier ventana de reacción, también fuera de una orden Move/Assault, y de uno en uno', 'L', 'limits.json sc5-B-a2'],
['sc5-B-g', SPR(5), '(lectura) "LOS crosses a Bocage hexside of the placement hex": la geometría de la cuerda de LOS rozando vértices o con elevación es ambigua', 'L', 'limits.json sc5-B-g'],
['sc5-C-a', SPR(5), 'C. No LOS From Observation Post: The US player cannot play an asset for an artillery or smoke barrage during turn 9', 'D', 'S2:sc5-C-a (ni se ofrece ni se juega barrage de mortero/artillería, ni humo/WP, en el turno 9)'],
['sc5-C-b', SPR(5), '... during turn 9 (sólo el turno 9)', 'D', 'S2:sc5-C-b (a partir del turno 10 el barrage vuelve a ofrecerse)'],
['sc5-C-a2', SPR(5), '(lectura) "artillery or smoke barrage": aviones (Fighter/Fighter Bomber) y Smoke Grenades no se consideran barrage de artillería/humo', 'L', 'limits.json sc5-C-a2'],
// ================================================================= ESCENARIO 6
['sc6-title', 'Scenario 6', 'ZERO HILL — La Lande-Vaumont, south of Vire, France, 10 August 1944', 'X', 'título'],
['sc6-story-a', SIT(6), 'The German resistance began to pivot to a more southeasterly direction from the Percy area with a fallback to Vire ... mines and booby traps were strewn everywhere', 'X', 'historia'],
['sc6-story-b', SIT(6), 'The division, led by the 116th, made an unexpected move to take Vire ... Hill 203 and Hill 251 ... the 115th and 175th had made a flanking move to the south across the Varenne River', 'X', 'historia'],
['sc6-story-c', SIT(6), 'At the same time, German plans called for a major counteroffensive using three panzer divisions ... Avranches ... the 115th ... found themselves in a hornet\'s nest', 'X', 'historia'],
['sc6-story-d', SIT(6), 'The 115th had just taken the village of St. Germain on August 8th ... high ground ... "We ran over light resistance without slowing down ..." — Page 298, Beyond the Beachhead, Joseph Balkoski', 'X', 'historia / cita'],
['sc6-story-e', SIT(6), 'The regiment was so far out in front of the division on August 9th that it would have to fight alone ... "Zero Hill" ... successfully relieved by the 175th', 'X', 'historia'],
['sc6-map', SIT(6), 'Map: 6', 'S', 'S2:sc6-map'],
['sc6-turn', SIT(6), 'Turn / Sudden Death Markers: 9 / 13', 'S', 'S2:sc6-turn'],
['sc6-sniper', SIT(6), 'Sniper Marker: US', 'S', 'S2:sc6-sniper'],
['sc6-init', SIT(6), 'Initiative Pawn: 10 (German side of 0)', 'S', 'S2:sc6-init'],
['sc6-vp', SIT(6), 'VP Marker: 0', 'S', 'S2:sc6-vp'],
['sc6-cubes', SIT(6), 'Order Cubes: all random', 'S', 'S2:sc6-cubes'],
['sc6-cmd', SIT(6), 'Command Radius Markers: US 3; Germany 3', 'S', 'S2:sc6-cmd'],
['sc6-air', SIT(6), 'Air Support Marker: US', 'S', 'S2:sc6-air'],
['sc6-assets', SIT(6), 'Asset Cards: US – 27, 28, 34 + one random; Germany – 43, 48, 53 + three random', 'S', 'S2:sc6-assets'],
['sc6-fate', SIT(6), 'Fate Card: Germany', 'S', 'S2:sc6-fate'],
['sc6-vc-a', VCR(6), 'The German player gains 6 VPs for each of the four objectives under their control (and loses 6 VPs if an objective reverts to US control)', 'R', 'R:22.3-d,22.3-e'],
['sc6-vc-b', VCR(6), 'The US player gains victory points for elimination of German units: 3 VPs per vehicle; 2 VPs per gun; 1 VP per infantry', 'R', 'R:22.1-a,22.1-b'],
['sc6-obj', DEP(6), 'Objectives—Place a Control marker US side face-up into each of the four objective hexes', 'S', 'S2:sc6-obj (cuatro objetivos; todos US) +R:22.3-c'],
['sc6-dep-a', DEP(6), 'US Forces—Any hexes not along a map edge', 'D', 'S2:sc6-dep-a (también Entrenchments y Sighting)'],
['sc6-dep-b', DEP(6), 'One group sets up in any hexes along the west map edge, the second group in any south edge hexes, and the third group in any east edge hexes', 'D', 'S2:sc6-dep-b (toda unidad GE en O∪S∪E)'],
['sc6-dep-b2', DEP(6), 'German Forces—Divide all German units into three groups of at least one unit each', 'D', 'S2:sc6-dep-b2 (existe un reparto en tres grupos no vacíos, uno por borde)'],
['sc6-A', SPR(6), 'A. Sighting Markers: 4 Wire, 6 Hidden Unit and 4 False Sighting', 'S', 'S2:sc6-A (14 Sighting del US)'],
// ================================================================= ESCENARIO 7
['sc7-title', 'Scenario 7', 'HORNET\'S NEST — Keriolet, outside Brest, France, 27 August 1944', 'X', 'título'],
['sc7-story-a', SIT(7), 'By the third week of August 1944, the 29th was poised to close out the German garrison of Brest ... a hinge (the 115th) ... a swinging door (the 116th and the 175th)', 'X', 'historia'],
['sc7-story-b', SIT(7), 'On August 26th, the 3rd and 1st Battalions advanced ... Lezvingant ... Keriolet ... "…for once darkness fell, such a cacophony of enemy fire ..."', 'X', 'historia / cita'],
['sc7-story-c', SIT(7), 'In the morning, August 27th, the nature of the prepared defenses became clear ... barbed wire ... heavy antiaircraft guns positions and a few concrete pillboxes and underground shelters', 'X', 'historia'],
['sc7-story-d', SIT(7), 'The fundamental tactical issue was how to take this position without a frontal assault ... P-47 Thunderbolt fighter-bombers ... the attack had stunned the German defenders', 'X', 'historia (efecto en la regla A)'],
['sc7-story-e', SIT(7), '"To do the job, audacity would be required ..." Sgt. Daniel Mulligan ... wire cutters ... clearing the path. Company A surged forward ... Page 43/47-48, From Beachhead to Brittany, Joseph Balkoski', 'X', 'historia / cita (efecto en la regla B)'],
['sc7-map', SIT(7), 'Map: 7', 'S', 'S2:sc7-map'],
['sc7-turn', SIT(7), 'Turn / Sudden Death Markers: 8 / 13', 'S', 'S2:sc7-turn'],
['sc7-sniper', SIT(7), 'Sniper Marker: Germany', 'S', 'S2:sc7-sniper'],
['sc7-init', SIT(7), 'Initiative Pawn: 7 (US side of 0)', 'S', 'S2:sc7-init'],
['sc7-vp', SIT(7), 'VP Marker: 0', 'S', 'S2:sc7-vp'],
['sc7-cubes', SIT(7), 'Order Cubes: 1, 1, 1, 4 y seis aleatorios', 'S', 'S2:sc7-cubes (cubos fijos de la imagen + R)'],
['sc7-cmd', SIT(7), 'Command Radius Markers: US 2; Germany 1', 'S', 'S2:sc7-cmd'],
['sc7-air', SIT(7), 'Air Support Marker: US', 'S', 'S2:sc7-air'],
['sc7-assets', SIT(7), 'Asset Cards: US – 20, 21, 32, 33, 34 + one random; Germany – one random', 'S', 'S2:sc7-assets'],
['sc7-fate', SIT(7), 'Fate Card: US', 'S', 'S2:sc7-fate'],
['sc7-vc-a', VCR(7), 'Whenever the Time marker advances, if the game doesn\'t end due to a Sudden Death roll, each side gains 1 VP for every objective it controls', 'R', 'R:22.3-e'],
['sc7-vc-b', VCR(7), 'Each side gains 1 VP for each eliminated opposing unit', 'R', 'R:22.1-a,22.1-b'],
['sc7-obj', DEP(7), 'Objectives—Place a Control marker German side face-up into each of the six objective hexes', 'S', 'S2:sc7-obj (seis objetivos; todos GE) +R:22.3-c'],
['sc7-dep-a', DEP(7), 'US Forces - See facing page', 'S', 'S2:sc7-dep-a (hexes fijos de la caja Forces: Rifle A2,A3; M1919 A4; Green D11,E11,F11,I1,J1,K1; flak H5,J5,J6,K6)'],
['sc7-dep-b', DEP(7), 'Wire Perimeter—Hexes G4-10, H3, I3, J3, K4, L3, M4-6, L6-7, K8, J8, I9, H9-10 and I11', 'S', 'S2:sc7-dep-b (23 Wire en esos hexes) y sc7-fix-wire'],
['sc7-dep-c', DEP(7), '7th Company—Any building or communication trench hexes east of the F7-H3 antitank ditch', 'D', 'S2:sc7-dep-c (edificio o Comm Trench al este del foso; unidades de la compañía)'],
['sc7-dep-c2', DEP(7), '(lectura) "east of the F7-H3 antitank ditch": hexes a caballo del foso (G8, C5...) son ambiguos', 'L', 'limits.json sc7-dep-c2'],
['sc7-A-a', SPR(7), 'A. Stunned by the Thunderbolt Attack: All German units are considered to have a printed range of "1"', 'D', 'S2:sc7-A-a (con alcance impreso 1 no se ofrece ni se hace fuego más allá de 3 hexes)'],
['sc7-A-d', SPR(7), '(consecuencia de 34.1) alcance impreso 1 => bandas largo (2) y extremo (3)', 'D', 'S2:sc7-A-d (fuego a 2-3 hexes ocurre en la ventana)'],
['sc7-A-c', SPR(7), 'This restriction ends at the conclusion of the first German order', 'D', 'S2:sc7-A-c (fin = orderEnd del primer GE)'],
['sc7-A-b', SPR(7), '... ends: después el alcance impreso vuelve a ser el de la carta', 'D', 'S2:sc7-A-b (tras la primera orden GE se ofrece/se hace fuego a más de 3 hexes)'],
['sc7-B-a', SPR(7), 'B. Mulligan Cuts the Wire: ... the US player may discard a Command and Control asset to eliminate one Wire marker that is adjacent to a Rifle unit', 'E', 'S2:sc7-B-a (oferta cutWire = C&C en mano + Wire adyacente a Rifle + no usada)'],
['sc7-B-b', SPR(7), 'Once per game', 'D', 'S2:sc7-B-b (una vez por partida)'],
['sc7-B-c', SPR(7), '... discard a Command and Control asset', 'D', 'S2:sc7-B-c (carta C&C de la mano a descartes)'],
['sc7-B-d', SPR(7), '... one Wire marker that is adjacent to a Rifle unit', 'D', 'S2:sc7-B-d (Wire adyacente a un Rifle US)'],
['sc7-B-e', SPR(7), '... eliminate one Wire marker', 'D', 'S2:sc7-B-e (se elimina exactamente un Wire)'],
['sc7-B-t', SPR(7), '(lectura) "at any time": el motor lo ofrece en cualquier momento de decisión del US sin ventana abierta', 'L', 'limits.json sc7-B-t'],
['sc7-C-a', SPR(7), 'C. Kimbrough Finds the Way In: ... the US player may discard a Command and Control asset to place the Comm Trench marker straddling two adjacent unconnected Communication Trench hexes, at least one of which must contain a Rifle unit', 'E', 'S2:sc7-C-a (oferta commTrench = C&C + par con Rifle + no usada)'],
['sc7-C-b', SPR(7), 'Once per game', 'D', 'S2:sc7-C-b'],
['sc7-C-c', SPR(7), '... discard a Command and Control asset', 'D', 'S2:sc7-C-c'],
['sc7-C-d', SPR(7), '... straddling two adjacent unconnected Communication Trench hexes', 'D', 'S2:sc7-C-d (hexes Comm Trench adyacentes sin hexside de trinchera)'],
['sc7-C-e', SPR(7), '... at least one of which must contain a Rifle unit', 'D', 'S2:sc7-C-e'],
['sc7-C-f', SPR(7), '... place the Comm Trench marker', 'D', 'S2:sc7-C-f (marcador en el mapa y hexside trench)'],
['sc7-C-g', SPR(7), 'For the rest of the game, that hexside is a Communication Trench hexside [42.3 & 42.31]', 'D', 'S2:sc7-C-g (permanente) +R:42.3-a'],
['sc7-C-marker', 'Scenario 7 Forces', 'Comm Trench marker (caja de fortificaciones, aparte)', 'S', 'S2:sc7-C-marker (1 marcador fuera del mapa)'],
['sc7-C-t', SPR(7), '(lectura) "at any time": igual que sc7-B-t', 'L', 'limits.json sc7-C-t'],
['sc7-D-a', SPR(7), 'D. Keriolet Farmstead and the Dugouts: If a US Rifle unit (only) enters an objective hex—regardless of the presence of enemy units—permanently flip the control marker to the US side', 'D', 'S2:sc7-D-a (Rifle entra en objetivo => control US)'],
['sc7-D-b', SPR(7), '(It can never flip back.)', 'D', 'S2:sc7-D-b (el control fijado no vuelve a GE) +R:22.3-d'],
['sc7-D-c', SPR(7), '(only): una unidad US que no es Rifle no activa 7.D', 'D', 'S2:sc7-D-c'],
['sc7-D-a2', SPR(7), '(lectura) "Rifle unit": unidad de tipo Rifle (no Veteran/Green/Engineer)', 'L', 'limits.json sc7-D-a2'],
['sc7-notes', 'Scenario 7 Forces', 'Note: Company A had been reduced to about 60 men ...; Note: Companies B and C were a diversionary force ...', 'X', 'notas históricas'],
// ================================================================= ESCENARIO 8 (inicio)
['sc8-sit-a', 'Scenario 8 Situation Report', 'Brest, France, 14 September 1944 — After only four days out of the line from operations near the Vire, on August 21st, the 29th was ordered to reach Plouguin ...', 'X', 'historia (las reglas del escenario 8 son de S3)'],
];
// ---- filas de las cajas "Forces" (generadas de lib/s2_tables.js)
const ROWS = [];
for (const n of [4, 5, 6, 7]) {
  const T = TAB[n];
  T.groups.forEach((g, gi) => {
    (g.rows || []).forEach((r, ri) => ROWS.push([`sc${n}.F${gi + 1}.${ri + 1}`, `Scenario ${n} Forces`, `${g.side} ${g.circ ? '(' + g.circ + ') ' : 'S '}${g.label}: ${r.c.name} ×${r.n}${r.hexes ? ' en ' + r.hexes.join(', ') : ''}`, 'S', 'S2:forces (multiconjunto por bando/turno de llegada = cajas Forces)']));
    if (g.cmd) ROWS.push([`sc${n}.F${gi + 1}.cmd`, `Scenario ${n} Forces`, `${g.side} ${g.circ ? '(' + g.circ + ') ' : 'S '}${g.label}: Mission Command ×${g.cmd}`, 'S', 'S2:forces (Command: Available los S, "future" los circulados)']);
    if (g.sight) ROWS.push([`sc${n}.F${gi + 1}.sight`, `Scenario ${n} Forces`, `${g.side} ${g.label}: Sighting ×${Object.values(g.sight).reduce((a, b) => a + b, 0)} (${JSON.stringify(g.sight)})`, 'S', 'S2:forces (Sighting por contenido)']);
    if (g.forts && g.forts.entrenchments) ROWS.push([`sc${n}.F${gi + 1}.fort`, `Scenario ${n} Forces`, `${g.side} ${g.label}: Entrenchments ×${g.forts.entrenchments}`, 'S', 'S2:forces (Entrenchments)']);
  });
}
C.push(...ROWS);
module.exports = { CLS, C };
if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const out = ['# Cláusulas del bloque S2 — scenarios.txt 1250-2700 (cola de Forces del 3, escenarios 4-7 y arranque del 8)', '',
    'Generado por `node audit/oracle/clauses/S2.src.js`. Clases: DINAMICA=check en cada paso; SETUP=init; ELECCION-JUGADOR=se comprueba que se OFRECE la opción; FLAVOR=sin efecto; LIMITE=en limits.json con versión débil `-WEAK`; DINAMICA (otro bloque)=la regla se comprueba en el bloque indicado (campo "R:").',
    'Fuente: scenarios.txt 1250-2700 contrastado con las páginas 9-17 de rules/scenarios.pdf rasterizadas (cajas Situation Report/Deployment/Special Rules/Forces). La caja Forces del escenario 3 (p. 9) cae a caballo entre S1 y S2: sus filas se verifican en S1 y aquí sólo se referencian.', '',
    '| ID | Regla | Cita | Clase | Dónde se comprueba |', '|---|---|---|---|---|'];
  const count = {}; const ids = new Set();
  for (const [id, ref, q, c, w] of C) { if (ids.has(id)) throw new Error('ID duplicado ' + id); ids.add(id); count[CLS[c]] = (count[CLS[c]] || 0) + 1; out.push(`| ${id} | ${ref} | ${q.replace(/\|/g, '/')} | ${CLS[c]} | ${w.replace(/\|/g, '/')} |`); }
  out.push('', `Total: ${C.length} frases/bloques. ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(', '));
  fs.writeFileSync(path.join(__dirname, 'S2.md'), out.join('\n') + '\n');
  const rd = (f) => (fs.existsSync(path.join(__dirname, '..', f)) ? fs.readFileSync(path.join(__dirname, '..', f), 'utf8') : '');
  const chk = rd('checks/S2.js') + rd('directed/S2.js');
  const lim = JSON.parse(rd('limits.json')).filter((l) => l.bloque === 'S2').map((l) => l.id);
  const others = fs.readdirSync(__dirname).filter((f) => /^[RPS]\d\.md$/.test(f) && f !== 'S2.md').map((f) => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
  const miss = [];
  for (const [id, , , c, w] of C) {
    if (['D', 'S', 'F', 'E'].includes(c) && !/^directed/.test(w) && !/^sc\d\.F\d\./.test(id) && !chk.includes("'" + id + "'") && !chk.includes('`sc${sc}-' + id.slice(4))) miss.push('SIN CHECK ' + id);
    if (/^sc\d\.F\d\./.test(id) && !chk.includes('rowId(')) miss.push('SIN CHECK de filas ' + id);
    if (c === 'L' && !lim.includes(id)) miss.push('SIN limits.json ' + id);
    if (c === 'L' && !chk.includes("'" + id + "-WEAK'")) miss.push('SIN WEAK ' + id);
    if (c === 'R') for (const r of w.replace(/^R:/, '').split(',')) if (!others.includes('| ' + r + ' |')) miss.push(`REF inexistente ${id} -> ${r}`);
  }
  console.log(`S2.md: ${C.length} frases; ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(' '));
  if (miss.length) { console.log(miss.join('\n')); process.exitCode = 1; }
}
