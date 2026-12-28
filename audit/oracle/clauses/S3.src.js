'use strict';
// Fuente de las cláusulas del bloque S3 (scenarios.txt 2700-3950: resto del escenario 8 (Fort Montbarey: reglas, victoria, despliegue, cajas Forces), escenarios 9, 10 y 11 completos y el título del 12).
// `node audit/oracle/clauses/S3.src.js` regenera S3.md y valida cobertura (checks/directed/limits + que las referencias R: existen en otras cláusulas).
// Texto contrastado con las páginas 18-25 del PDF (rules/scenarios.pdf) rasterizadas. Las filas de las cajas "Forces" se generan de lib/s3_tables.js (transcritas de las imágenes de las cartas).
// Clases: D=DINAMICA S=SETUP F=FIN E=ELECCION-JUGADOR X=FLAVOR L=LIMITE R=DINAMICA repetida en otro bloque (campo 5 "R:<ids>")
const { TAB } = require('../lib/s3_tables');
const CLS = { D: 'DINAMICA', S: 'SETUP', F: 'FIN', E: 'ELECCION-JUGADOR', X: 'FLAVOR', L: 'LIMITE', R: 'DINAMICA (otro bloque)' };
const SIT = (n) => `Scenario ${n} Situation Report`, DEP = (n) => `Scenario ${n} Deployment`, SPR = (n) => `Scenario ${n} Special Rules`, VCR = (n) => `Scenario ${n} Victory Conditions`;
const C = [
// ================================================================= ESCENARIO 8 (resto): Fort Montbarey
['sc8-story-a', SIT(8), '... troops led by the highly capable Gen. Ramcke, it was not known how many enemy were still further out on the peninsula ... Gen. Gerhardt sent a special detachment, Task Force Sugar, ... tightening the ring as the division made progress', 'X', 'historia'],
['sc8-story-b', SIT(8), 'The progress, while aided by massive bombardments by artillery and air, was slow and difficult ... On the 12th, the division approached the formidable old fortress, Fort Montbarey ... Gen. Middleton sent a deputation under white flag to demand surrender from Gen. Ramcke, who declined', 'X', 'historia'],
['sc8-story-c', SIT(8), 'A formidable bombardment of the Fort was delivered without cease ... a request to the British 141st Regimental Royal Armoured Corps, known as "The Buffs," who employed Churchill Crocodiles, the frightful flamethrower tanks ... training sessions for the 29ers', 'X', 'historia'],
['sc8-story-d', SIT(8), 'With the 1st Battalion of the 116th advancing under protection of tank destroyers, the assault commenced. They had to cross the minefield and anti-tank barriers, navigate through large craters, and take out armed pillboxes ... the Crocodiles set forth on their mission', 'X', 'historia (los efectos están en las reglas especiales C-F)'],
['sc8-story-e', SIT(8), 'One Crocodile commander, Lt. Tony Ward, directed his driver, Trooper George Clare ... "scything his burning track of death ..." — Page 232, From Beachhead to Brittany, Joseph Balkoski', 'X', 'cita histórica'],
['sc8-note', 'Scenario 8 Forces', 'Note: Many of the mines surrounding Fort Montbarey were buried artillery shells fitted with pressure igniters ... two 8-yard pathways ... the mines were blown up and the resulting craters filled', 'X', 'nota histórica (el efecto son los marcadores Obstacle Breach del Deployment)'],
['sc8-reminder', 'Scenario 8 Forces', 'Reminder: Special Action "F" denotes the flamethrower ability [44.2]', 'R', 'R:44.2-a (+ S3:sc8.F9.1: el Churchill Crocodile lleva la letra F)'],
['sc8-map', SIT(8), 'Map: 8', 'S', 'S3:sc8-map'],
['sc8-turn', SIT(8), 'Turn / Sudden Death Markers: 5 / 13', 'S', 'S3:sc8-turn'],
['sc8-sniper', SIT(8), 'Sniper Marker: Germany', 'S', 'S3:sc8-sniper'],
['sc8-init', SIT(8), 'Initiative Pawn: 12 (US side of 0)', 'S', 'S3:sc8-init'],
['sc8-vp', SIT(8), 'VP Marker: NA', 'S', 'S3:sc8-vp (sin pista de VP: vpOn=false)'],
['sc8-cubes', SIT(8), 'Order Cubes: all random', 'S', 'S3:sc8-cubes'],
['sc8-cmd', SIT(8), 'Command Radius Markers: US 3; Germany 2', 'S', 'S3:sc8-cmd'],
['sc8-air', SIT(8), 'Air Support Marker: US', 'S', 'S3:sc8-air'],
['sc8-assets', SIT(8), 'Asset Cards: US – 10, 12, 16, 18, 19, 23, 33 + one random; Germany – 44, 45, 49, 51, 54 + one random', 'S', 'S3:sc8-assets'],
['sc8-fate', SIT(8), 'Fate Card: US', 'S', 'S3:sc8-fate'],
['sc8-vc-a', VCR(8), 'The US player wins immediately if at any time a fresh US infantry unit occupies the objective hex. The east portal.', 'F', 'S3:sc8-vc-a (hex L16 de la imagen; en cuanto una infantería US fresca lo ocupa termina la partida con victoria US y, al revés, no termina por otro motivo) +R:21.3-d'],
['sc8-vc-b', VCR(8), 'At the end of the game, the US player wins if a fresh US infantry unit occupies one of the ten Fort hexes and no German unit is in that hex', 'F', 'S3:sc8-vc-b (fin por Sudden Death: ganador exacto)'],
['sc8-vc-c', VCR(8), 'If not, the German player wins', 'F', 'S3:sc8-vc-c (si no se cumple lo anterior gana GE; sin empate ni Fate)'],
['sc8-dep-a', DEP(8), 'German Forces—Any hexes east of the anti-vehicular minefield, excluding map edge hexes', 'D', 'S3:sc8-dep-a (este de la línea roja de la imagen, sin hexes de borde)'],
['sc8-dep-a2', DEP(8), 'The Pillboxes must set up a minimum of 3 hexes away from any Fort hex', 'D', 'S3:sc8-dep-a2 (distancia >= 3 a cada hex del Fuerte)'],
['sc8-dep-b', DEP(8), 'US Forces—Any hexes west of the anti-vehicular minefield, excluding map edge hexes', 'D', 'S3:sc8-dep-b (oeste de la línea roja, sin hexes de borde)'],
['sc8-dep-c', DEP(8), 'Obstacle Breach markers—Place across any two tank obstacle hexsides', 'E', 'S3:sc8-dep-c (se ofrecen todos los hexsides de obstáculo anticarro; exactamente dos marcadores colocados)'],
['sc8-dep-d', DEP(8), '8 B Squadron & attached engineers—Any hexes along the west map edge', 'D', 'S3:sc8-dep-d (borde Oeste del mapa 8, brújula arriba; llegada en el turno 8)'],
['sc8-reinf', DEP(8), '8 (turn of entry marker)—B Squadron enters in turn 8, not before', 'D', 'S3:sc8-reinf'],
['sc8-A', SPR(8), 'A. Sighting Markers: 4 Wire, 8 Mines, 8 Hidden Unit and 8 False Sighting', 'S', 'S3:sc8-A (28 Sighting del GE por contenido)'],
['sc8-B-a', SPR(8), 'B. Observer Difficulty: German artillery and smoke barrages must subtract the hindrance (between the Command marker and the Sighting marker) from the Accuracy roll', 'D', 'S3:sc8-B-a (bonus de precisión = base 6/12 - hindrance entre spotter y SR, con el Smoke del estado)'],
['sc8-B-b', SPR(8), '(sólo "German artillery and smoke barrages"): los barrages US y los aéreos no se ven afectados', 'D', 'S3:sc8-B-b'],
['sc8-B-a2', SPR(8), '(lectura) "Sighting marker" = el marcador SR (Spotting Round, 26.1) del barrage: el Sighting real es del propio alemán', 'L', 'limits.json sc8-B-a2'],
['sc8-C-a', SPR(8), 'C. Fort Montbarey: The Fort consists of the ten hexes shown at right', 'S', 'S3:sc8-C-a (los diez hexes de la imagen del Fuerte; portal este = hex naranja)'],
['sc8-C-b', SPR(8), 'Fort hexes are buildings in every respect except that they have the cover of a Bunker [43.12]', 'S', 'S3:sc8-C-b (tipo edificio en los datos de terreno)'],
['sc8-C-c', SPR(8), '... except that they have the cover of a Bunker [43.12] (8 contra fuego directo, 11 contra barrage)', 'D', 'S3:sc8-C-c (defense/barrageRoll de unidades en hexes del Fuerte llevan cover 8 / 11) +R:43.12-a'],
['sc8-C-c2', SPR(8), '(lectura) en melé "in every respect a building": no se aplica el -1D de fortificación en un hex del Fuerte sin marcador', 'L', 'limits.json sc8-C-c2'],
['sc8-C-d', SPR(8), 'Vehicle setup ... into a Fort hex is prohibited', 'D', 'S3:sc8-C-d (ningún vehículo se ofrece ni se coloca en un hex del Fuerte)'],
['sc8-C-e', SPR(8), 'Vehicle ... entry into a Fort hex is prohibited', 'D', 'S3:sc8-C-e (ningún vehículo entra: ni se ofrece ni se mueve)'],
['sc8-C-f', SPR(8), 'If a gun sets up in the Fort, it cannot fire into or through another Fort hex', 'D', 'S3:sc8-C-f (ningún disparo de un cañón del Fuerte hacia otro hex del Fuerte ni con la cuerda de LOS por él)'],
['sc8-C-g', SPR(8), '... and it must maintain its original facing and location (it may never move, advance or pivot)', 'D', 'S3:sc8-C-g (posición y facing constantes; no se ofrece move/advance/pivot)'],
['sc8-D-a', SPR(8), 'D. Trenchlines: Any infantry unit moving from inside one Entrenchment or Pillbox to inside another Entrenchment or Pillbox in an adjacent hex pays a maximum of 1 MP to do so (regardless of terrain)', 'D', 'S3:sc8-D-a (coste = min(1, coste normal))'],
['sc8-D-b', SPR(8), '... and cannot be the target of Op Fire', 'D', 'S3:sc8-D-b (no se abre ventana de Op Fire contra ese movimiento)'],
['sc8-D-c', SPR(8), 'This rule does not apply if the unit crosses a crest line', 'S', 'S3:sc8-D-c (el mapa 8 es llano: todos los hexes nivel 0; la excepción es vacía)'],
['sc8-D-d', SPR(8), '... or if it enters or leaves a Fort hex', 'D', 'S3:sc8-D-d (desde o hacia un hex del Fuerte se paga el coste normal y hay Op Fire)'],
['sc8-E-a', SPR(8), 'E. Naval AA Gun Emplacements: Once placed, the FlaKvierling units are static: they may never move, advance or pivot', 'D', 'S3:sc8-E-a (posición y facing constantes; no se ofrece move/advance/pivot)'],
['sc8-E-b', SPR(8), 'Whenever a FlaKvierling makes a direct fire attack (only), the German player rolls the dice twice', 'D', 'S3:sc8-E-b (todo ataque directo del FlaKvierling con dados lleva dos tiradas; la melé no)'],
['sc8-E-c', SPR(8), '... selecting one result to use and ignoring the other', 'E', 'S3:sc8-E-c (el resultado usado es una de las dos tiradas; no es el peor) y limits.json sc8-E-c'],
['sc8-F-a', SPR(8), 'F. Anti-Vehicular Minefield: Every hex within the red dashed line is an anti-vehicular minefield', 'S', 'S3:sc8-F-a (los 72 hexes de la imagen: ataque exactamente al entrar en ellos)'],
['sc8-F-b', SPR(8), 'If a vehicle enters an AV minefield, it is immediately subject to a 20 FP AP attack against its flank defense rating', 'D', 'S3:sc8-F-b (AT = 2d10 + 20; defensa = blindaje de flanco; 2d10; DT < AT = impacto)'],
['sc8-F-c', SPR(8), '... unless (a) it used Combined Arms Movement [35.3] to enter the hex and (b) the US player chose to pay double the MP cost', 'D', 'S3:sc8-F-c (exento sólo con Combined Arms + doble coste de MP del US)'],
['sc8-F-c2', SPR(8), '(b) the US player chose: pagar el doble es una decisión del jugador US', 'E', 'S3:sc8-F-c2 (se ofrece mover con y sin doble coste)'],
['sc8-F-d', SPR(8), 'The Mack Truck may not enter the minefield', 'D', 'S3:sc8-F-d (ni se ofrece ni entra; tampoco se coloca)'],
['sc8-G', SPR(8), 'G. Set the Inside Crater markers near the map for possible use [42.42]', 'R', 'R:41.12-a,42.42-c'],
// ================================================================= ESCENARIO 9
['sc9-title', 'Scenario 9', 'CAVALRY IN THE MUCK — Havert, Germany, adjacent to Sittard, Holland, 3 October 1944', 'X', 'título'],
['sc9-story-a', SIT(9), 'After nearly five days transit from Brest to Paris ... the 29ers readied themselves to be part of the assault on the Siegfried Line ... a new unit was temporarily attached to the division: the 113th Cavalry Group', 'X', 'historia'],
['sc9-story-b', SIT(9), 'Ever anxious for action, Gen. Gerhardt thought he had the measure of his man in Col. Biddle ... no such support was given', 'X', 'historia'],
['sc9-story-c', SIT(9), 'The 113th consisted of only two fighting squadrons ... two tank companies from the 744th Tank Battalion—equipped with M5 Stuarts—and a tank company from the 747th ... M4 Shermans, which turned out to be nearly useless', 'X', 'historia'],
['sc9-story-d', SIT(9), 'The problem posed for Col. Biddle was to attack across a well-defended stream, the Saeffeler Bach, and take the village of Havert with light armored vehicles ... they quickly stalled', 'X', 'historia (el arroyo y el puente: regla B)'],
['sc9-story-e', SIT(9), '"The bleak pasturelands bordering Saeffeler Creek were covered by a deadly crossfire ..." — Page 130, From Brittany to the Reich, Joseph Balkoski', 'X', 'cita histórica'],
['sc9-story-f', SIT(9), 'The American vehicles were severely outgunned ... the ground was well-covered in mines ... bridge building was problematic under direct fire from the village', 'X', 'historia'],
['sc9-story-g', SIT(9), 'Gerhardt angrily ordered Biddle to renew his attack in the morning, but at 11:30pm the German counterattack started ... a temporary stalemate', 'X', 'historia'],
['sc9-map', SIT(9), 'Map: 9', 'S', 'S3:sc9-map'],
['sc9-turn', SIT(9), 'Turn / Sudden Death Markers: 9 / 13', 'S', 'S3:sc9-turn'],
['sc9-sniper', SIT(9), 'Sniper Marker: Germany', 'S', 'S3:sc9-sniper'],
['sc9-init', SIT(9), 'Initiative Pawn: 8 (US side of 0)', 'S', 'S3:sc9-init'],
['sc9-vp', SIT(9), 'VP Marker: 0', 'S', 'S3:sc9-vp'],
['sc9-cubes', SIT(9), 'Order Cubes: all random', 'S', 'S3:sc9-cubes'],
['sc9-cmd', SIT(9), 'Command Radius Markers: US 3; Germany 2', 'S', 'S3:sc9-cmd'],
['sc9-air', SIT(9), 'Air Support Marker: US', 'S', 'S3:sc9-air'],
['sc9-assets', SIT(9), 'Asset Cards: US – 5, 9, 17, 19, 25 + one random; Germany – 45, 50, 53 + one random', 'S', 'S3:sc9-assets'],
['sc9-fate', SIT(9), 'Fate Card: US', 'S', 'S3:sc9-fate'],
['sc9-vc-a', VCR(9), 'The German player gains victory points for elimination of US units: 3 VPs per vehicle and 1 VP per infantry', 'R', 'R:22.1-a,22.1-b'],
['sc9-vc-b', VCR(9), 'If the German player ever has 33 or more VPs, they immediately win the game', 'F', 'S3:sc9-vc-b (GE >= 33 VP <=> fin inmediato con victoria GE) +R:21.3-d'],
['sc9-vc-c', VCR(9), 'At the end of the game, the US player earns victory points for each US unit north of the stream as follows: 9 VPs per vehicle platoon, 3 VPs per vehicle squad, 3 VPs per infantry platoon, 1 VP per infantry squad', 'F', 'S3:sc9-vc-c (ganador por VP + puntos finales de las unidades US al norte del arroyo; empate -> Fate)'],
['sc9-vc-d', VCR(9), '(lectura) "north of the stream": región del mapa que contiene el borde Norte (brújula a la derecha) al quitar los hexsides de arroyo', 'S', 'S3:sc9-vc-d (el arroyo parte el mapa en dos mitades de 108 hexes)'],
['sc9-dep-a', DEP(9), '183rd and attached units—Any hexes except hex row 12', 'D', 'S3:sc9-dep-a (todos los hexes menos los numerados 12)'],
['sc9-dep-a2', DEP(9), '(lectura) "hex row 12" = los hexes con número 12 (A12..R12), el borde Sur donde empieza el US', 'L', 'limits.json sc9-dep-a2'],
['sc9-dep-b', DEP(9), 'US Forces—Any hexes along the south edge', 'D', 'S3:sc9-dep-b (borde Sur = izquierda de la imagen con Norte a la derecha)'],
['sc9-A', SPR(9), 'A. Sighting Markers: 4 Wire, 4 Mines, 4 Hidden Unit and 4 False Sighting', 'S', 'S3:sc9-A (16 Sighting del GE por contenido)'],
['sc9-B-a', SPR(9), 'B. Bridgehead: As long as an Engineer unit occupies a hex with a "B" hexside, that B hexside is considered to be open ground instead of stream', 'D', 'S3:sc9-B-a (con un Engineer en un hex del hexside B se cruza como terreno abierto: coste y paso de vehículos)'],
['sc9-B-b', SPR(9), '... the "B" hexsides: los siete discos B de la imagen del mapa', 'S', 'S3:sc9-B-b (siete hexsides B, todos de arroyo)'],
['sc9-B-c', SPR(9), '(As long as): sin Engineer en ninguno de los dos hexes el hexside B sigue siendo arroyo', 'D', 'S3:sc9-B-c (cruzar un B sin Engineer pierde el coste de arroyo: no se cobra como terreno abierto)'],
// ================================================================= ESCENARIO 10
['sc10-title', 'Scenario 10', 'A TENUOUS CORDON — Würselen, outskirts of Aachen, Germany, 19 October 1944', 'X', 'título'],
['sc10-story-a', SIT(10), 'In October, the regiments of the 29th continued to be assigned to different parts of the line near the city of Aachen ... directly supported by some of the most powerful remaining armor divisions', 'X', 'historia'],
['sc10-story-b', SIT(10), 'During the middle of October, the 29ers of the 116th Regiment were tasked with closing the gap between the 30th and the 1st Infantry Divisions ... Sherman tanks from companies of the 66th Armor Division', 'X', 'historia'],
['sc10-story-c', SIT(10), 'Two battalions of the 116th were detailed to join the attack on the large town of Würselen ... the predictable defensive response occurred, with intense machine gun fire', 'X', 'historia'],
['sc10-story-d', SIT(10), '"Not open street fighting, but house-to-house, or rather cellar-to-cellar fighting ..." — Page 243, From Brittany to the Reich, Joseph Balkoski', 'X', 'cita histórica'],
['sc10-story-e', SIT(10), 'Large caliber self-propelled guns were brought up outside the town ... Panther tanks were spotted roaming the streets ... the town was still not completely under the 116th\'s control', 'X', 'historia'],
['sc10-map', SIT(10), 'Map: 10', 'S', 'S3:sc10-map'],
['sc10-turn', SIT(10), 'Turn / Sudden Death Markers: 9 / 14', 'S', 'S3:sc10-turn'],
['sc10-sniper', SIT(10), 'Sniper Marker: Germany', 'S', 'S3:sc10-sniper'],
['sc10-init', SIT(10), 'Initiative Pawn: 12 (US side of 0)', 'S', 'S3:sc10-init'],
['sc10-vp', SIT(10), 'VP Marker: 0', 'S', 'S3:sc10-vp'],
['sc10-cubes', SIT(10), 'Order Cubes: all random', 'S', 'S3:sc10-cubes'],
['sc10-cmd', SIT(10), 'Command Radius Markers: US 3; Germany 2', 'S', 'S3:sc10-cmd'],
['sc10-air', SIT(10), 'Air Support Marker: US', 'S', 'S3:sc10-air'],
['sc10-assets', SIT(10), 'Asset Cards: US – 16, 19, 22, 34 + four random; Germany – 48, 50 + two random', 'S', 'S3:sc10-assets'],
['sc10-fate', SIT(10), 'Fate Card: US', 'S', 'S3:sc10-fate'],
['sc10-vc-a', VCR(10), 'The US player gains 3 VPs for each fresh US platoon (1 VP for each fresh US squad) they exit off the south map edge', 'D', 'S3:sc10-vc-a (salida sólo por el borde Sur = abajo de la imagen (Norte arriba en el mapa 10), hexes de la letra R; 3/1 VP sólo fresca) +R:22.2-a,22.2-b,22.2-c'],
['sc10-vc-b', VCR(10), 'The German player gains victory points for eliminated US units: 3 VPs per vehicle, 2 VPs per gun, and 1 VP per infantry', 'R', 'R:22.1-a,22.1-b'],
['sc10-dep-a', DEP(10), '689th Rgt.—Any hexes lettered D through R', 'D', 'S3:sc10-dep-a (hexes cuya letra de fila es D..R)'],
['sc10-dep-b', DEP(10), '116th Rgt. and attached heavy weapons—Any hexes lettered A through B', 'D', 'S3:sc10-dep-b (letras A..B)'],
['sc10-dep-c', DEP(10), '11 German supporting armor—Any hexes along the north edge', 'D', 'S3:sc10-dep-c (borde Norte = arriba de la imagen (rosa de los vientos hacia arriba en el mapa 10), hexes de la letra A; turno 11)'],
['sc10-dep-d', DEP(10), '11 US supporting armor—Any hexes along the south edge', 'D', 'S3:sc10-dep-d (borde Sur = abajo de la imagen, letra R; turno 11)'],
['sc10-reinf', DEP(10), '11 (turn of entry marker)—the armor enters in turn 11, not before', 'D', 'S3:sc10-reinf'],
['sc10-A', SPR(10), 'A. Sighting Markers: 4 Roadblock, 8 Hidden Unit and 8 False Sighting', 'S', 'S3:sc10-A (20 Sighting del GE por contenido)'],
// ================================================================= ESCENARIO 11
['sc11-title', 'Scenario 11', 'CLEAR, VISIBILITY GOOD — Siersdorf, Germany, 18 November 1944', 'X', 'título'],
['sc11-story-a', SIT(11), 'On November 6th, after the action at Aachen, the 29th was assigned to a narrow sector of the front between two nondescript Rhineland mining villages ... as flat and featureless as a prairie', 'X', 'historia'],
['sc11-story-b', SIT(11), 'Between November 16th and November 18th, the 29th fought major actions at nearby towns of Siersdorf, Setterich, and Bettendorf ... supporting tanks as the means to eliminate the many well-placed enemy resistance points', 'X', 'historia'],
['sc11-story-c', SIT(11), 'After the failed assault attempts punctuated by heavy rains ... "…Purnell displayed even further proof ... We\'re going to clean up that little town tomorrow." — Page 37, Our Tortured Souls, Joseph Balkoski', 'X', 'historia / cita'],
['sc11-story-d', SIT(11), 'Early on the 18th, the weather cleared and units of the 115th and the 175th Battalions advanced in a coordinated front from the west ... advances were still met with surprising enfilades from machine guns and mortars', 'X', 'historia (efecto en la regla C)'],
['sc11-note', SIT(11), 'NOTE: It is not recommended to play this scenario with the optional events as there are insufficient Command markers available. If desired, players could use coins with "heads" as Mission Command and "tails" as Tactical', 'X', 'recomendación opcional (no es una regla: el arnés sí activa eventos, ver P4)'],
['sc11-map', SIT(11), 'Map: 11', 'S', 'S3:sc11-map'],
['sc11-turn', SIT(11), 'Turn / Sudden Death Markers: 5 / 13', 'S', 'S3:sc11-turn'],
['sc11-sniper', SIT(11), 'Sniper Marker: Germany', 'S', 'S3:sc11-sniper'],
['sc11-init', SIT(11), 'Initiative Pawn: 2 (US side of 0)', 'S', 'S3:sc11-init'],
['sc11-vp', SIT(11), 'VP Marker: 12 (German side of 0)', 'S', 'S3:sc11-vp (VP = -12 con la pista activa)'],
['sc11-cubes', SIT(11), 'Order Cubes: 3, 3, 7, 7, 7, 7, R, R, R, R', 'S', 'S3:sc11-cubes (cubos fijos del texto + 4 R)'],
['sc11-cmd', SIT(11), 'Command Radius Markers: US 3; Germany 2', 'S', 'S3:sc11-cmd'],
['sc11-air', SIT(11), 'Air Support Marker: US', 'S', 'S3:sc11-air'],
['sc11-assets', SIT(11), 'Asset Cards: US – 1, 11, 31 + one random; Germany – 49 + one random', 'S', 'S3:sc11-assets'],
['sc11-fate', SIT(11), 'Fate Card: US', 'S', 'S3:sc11-fate'],
['sc11-vc-a', VCR(11), 'The US player gains 3 VPs for each of the six objectives under their control (and loses 3 VPs if an objective reverts to German control)', 'R', 'R:22.3-d,22.3-e'],
['sc11-vc-b', VCR(11), 'The German player gains victory points for elimination of US units: 3 VPs per vehicle and 1 VP per infantry', 'R', 'R:22.1-a,22.1-b'],
['sc11-obj', DEP(11), 'Objectives—Place a Control marker German side face-up into each of the six objectives', 'S', 'S3:sc11-obj (seis objetivos de la imagen: G22 I1 I14 K14 N17 O2; todos GE) +R:22.3-c'],
['sc11-dep-a', DEP(11), 'German—All units and Sighting markers are freely placed (a) in or within the area circumscribed by the Communication Trench on the map - clockwise, from N11 to G23 and continuing from G23 to N11 and/or (b) within two hexes of objective hexes I1 and O2', 'D', 'S3:sc11-dep-a (unidades, Sighting y Entrenchments en el área de la línea marrón o a <=2 de I1/O2; 114 + vecinos)'],
['sc11-dep-lone', 'Scenario 11 Forces', 'Lone Tank — Pz IV H: R21', 'S', 'S3:sc11-dep-lone (el Pz IV H en R21 desde el inicio)'],
['sc11-dep-lone2', 'Scenario 11 Forces', '(lectura) el facing del Lone Tank en R21 no está impreso: se acepta cualquiera', 'L', 'limits.json sc11-dep-lone2'],
['sc11-dep-note', DEP(11), 'Note: Each unit in the US forces list maps to a marked entry area along the west map edge', 'L', 'limits.json sc11-dep-a2 (lectura: la unión de los rótulos de cada línea Deployment)'],
['sc11-dep-b', DEP(11), 'US Forces—Any map edge hexes marked 175th Infantry, 115th Infantry, A/747, and C/747', 'D', 'S3:sc11-dep-b (cuatro franjas verdes de la imagen)'],
['sc11-dep-c', DEP(11), '2 US Forces—Any map edge hexes marked 115th Infantry', 'D', 'S3:sc11-dep-c (I Co.)'],
['sc11-dep-d', DEP(11), '3 US Forces—Any map edge hexes marked 175th Infantry and 115th Infantry', 'D', 'S3:sc11-dep-d (E & F Cos. y L Co.)'],
['sc11-dep-e', DEP(11), '5 US Forces—Any map edge hexes marked 115th Infantry', 'D', 'S3:sc11-dep-e (F & G Cos.)'],
['sc11-dep-f', DEP(11), '7 US Forces—Any map edge hexes marked Lt. Shaw', 'D', 'S3:sc11-dep-f (Lt. Shaw)'],
['sc11-reinf', DEP(11), '2 / 3 / 5 / 7 (circled numbers)—reinforcements enter on those turns after the start', 'D', 'S3:sc11-reinf (turnos 7, 8, 10 y 12)'],
['sc11-reinf-a2', DEP(11), '(lectura) los círculos 2, 3, 5 y 7 son turnos tras el inicio (la partida empieza en el 5): 7, 8, 10 y 12', 'L', 'limits.json sc11-reinf-a2'],
['sc11-A', SPR(11), 'A. Sighting Markers: 12 Hidden Unit and 8 False Sighting', 'S', 'S3:sc11-A (20 Sighting del GE)'],
['sc11-B-a', SPR(11), 'B. Fields of Fire: While the German player controls the Haystacks (Obj. I1), they may conduct one Op Fire', 'E', 'S3:sc11-B-a (la acción fieldsOfFire se ofrece sólo con control GE de I1 y en una ventana de Op Fire)'],
['sc11-B-b', SPR(11), '... using the MG row of the Melee Fire table against an acting US unit\'s hex', 'D', 'S3:sc11-B-b (TN = fila MG alemana vs columna del objetivo; dados por columna/fortificación; hindrance = Smoke del hex o 1)'],
['sc11-B-c', SPR(11), '... during a Move or Assault order within 10 hexes of the Röttgen Farm (H0)', 'D', 'S3:sc11-B-c (sólo con orden Move/Assault y actor a distancia <= 10 de H0)'],
['sc11-B-d', SPR(11), 'Only one such Op Fire per activity involving US MP expenditure is allowed', 'D', 'S3:sc11-B-d (una por ventana de Op Fire)'],
['sc11-B-e', SPR(11), '... initiative is spent as normal', 'D', 'S3:sc11-B-e (coste de Iniciativa 0/1/2 según el estado de Command del hex I1)'],
['sc11-B-f', SPR(11), 'This capability is in addition to any Op Fire declared by an on-map German unit', 'D', 'S3:sc11-B-f (se ofrece también sin unidades alemanas que puedan hacer Op Fire; no sustituye a las ordinarias)'],
['sc11-B-a2', SPR(11), '(lectura) "activity involving US MP expenditure": cada ventana de Op Fire abierta por un gasto de PM', 'L', 'limits.json sc11-B-a2'],
['sc11-B-t', SPR(11), '(lectura) "initiative is spent as normal": el estado de Command que fija el coste es el del hex I1 (no hay unidad tiradora)', 'L', 'limits.json sc11-B-t'],
['sc11-C-a', SPR(11), 'C. Clear Skies: If a US artillery or smoke barrage uses a spotter occupying either the Castle (I14) or the Church (K14), add 12 to the accuracy roll', 'D', 'S3:sc11-C-a (+12 al bonus de precisión con spotter en I14/K14)'],
['sc11-C-b', SPR(11), '(sólo US, sólo con spotter en esos hexes): otro spotter o el GE no reciben el +12', 'D', 'S3:sc11-C-b'],
['sc11-C-a2', SPR(11), '(lectura) "artillery or smoke barrage": los barrages de aviación (Fighter/Fighter Bomber) no reciben el +12', 'L', 'limits.json sc11-C-a2'],
// ================================================================= ESCENARIO 12 (sólo el título cae en el rango)
['sc12-title', 'Scenario 12', 'THE MOMENTOUS NOW — Scenario 12 / Bourheim, outskirts of Jülich, Germany, 26 November 1944 (sólo el rótulo: el resto es del bloque S4)', 'X', 'título'],
];
// ---- filas de las cajas "Forces" (generadas de lib/s3_tables.js)
const ROWS = [];
for (const n of [8, 9, 10, 11]) {
  const T = TAB[n];
  T.groups.forEach((g, gi) => {
    (g.rows || []).forEach((r, ri) => ROWS.push([`sc${n}.F${gi + 1}.${ri + 1}`, `Scenario ${n} Forces`, `${g.side} ${g.circ ? '(' + g.circ + ') ' : 'S '}${g.label}: ${r.c.name} ×${r.n}${r.hexes ? ' en ' + r.hexes.join(', ') : ''}`, 'S', 'S3:forces (multiconjunto por grupo = cajas Forces)']));
    if (g.cmd) ROWS.push([`sc${n}.F${gi + 1}.cmd`, `Scenario ${n} Forces`, `${g.side} ${g.circ ? '(' + g.circ + ') ' : 'S '}${g.label}: Mission Command ×${g.cmd}`, 'S', 'S3:forces (Command: Available los S, "future" los circulados)']);
    if (g.sight) ROWS.push([`sc${n}.F${gi + 1}.sight`, `Scenario ${n} Forces`, `${g.side} ${g.label}: Sighting ×${Object.values(g.sight).reduce((a, b) => a + b, 0)} (${JSON.stringify(g.sight)})`, 'S', 'S3:forces (Sighting por contenido)']);
    for (const f of Object.keys(g.forts || {})) ROWS.push([`sc${n}.F${gi + 1}.fort`, `Scenario ${n} Forces`, `${g.side} ${g.label}: ${f} ×${g.forts[f]}`, 'S', 'S3:forces (marcadores de fortificación / Obstacle Breach)']);
  });
}
// ids duplicados por varios tipos de fortificación de un mismo grupo: se fusionan en una sola fila
const seen = new Set(); for (const r of ROWS) { if (seen.has(r[0])) { const prev = C.find((x) => x[0] === r[0]); prev[2] += ' + ' + r[2].split(': ').slice(1).join(': '); continue; } seen.add(r[0]); C.push(r); }
module.exports = { CLS, C };
if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const out = ['# Cláusulas del bloque S3 — scenarios.txt 2700-3950 (resto del escenario 8, escenarios 9, 10 y 11)', '',
    'Generado por `node audit/oracle/clauses/S3.src.js`. Clases: DINAMICA=check en cada paso; SETUP=init; FIN=end/gameOver; ELECCION-JUGADOR=se comprueba que se OFRECE la opción; FLAVOR=sin efecto; LIMITE=en limits.json con versión débil `-WEAK`; DINAMICA (otro bloque)=la regla se comprueba en el bloque indicado (campo "R:").',
    'Fuente: scenarios.txt 2700-3950 contrastado con las páginas 18-25 de rules/scenarios.pdf rasterizadas (cajas Situation Report/Victory/Deployment/Special Rules/Forces). El comienzo del Situation Report del 8 es de S2 y el escenario 12 (a partir de su Situation Report) es de S4.', '',
    '| ID | Regla | Cita | Clase | Dónde se comprueba |', '|---|---|---|---|---|'];
  const count = {}; const ids = new Set();
  for (const [id, ref, q, c, w] of C) { if (ids.has(id)) throw new Error('ID duplicado ' + id); ids.add(id); count[CLS[c]] = (count[CLS[c]] || 0) + 1; out.push(`| ${id} | ${ref} | ${q.replace(/\|/g, '/')} | ${CLS[c]} | ${w.replace(/\|/g, '/')} |`); }
  out.push('', `Total: ${C.length} frases/bloques. ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(', '));
  fs.writeFileSync(path.join(__dirname, 'S3.md'), out.join('\n') + '\n');
  const rd = (f) => (fs.existsSync(path.join(__dirname, '..', f)) ? fs.readFileSync(path.join(__dirname, '..', f), 'utf8') : '');
  const chk = rd('checks/S3.js') + rd('directed/S3.js');
  const lim = JSON.parse(rd('limits.json')).filter((l) => l.bloque === 'S3').map((l) => l.id);
  const others = fs.readdirSync(__dirname).filter((f) => /^[RPS]\d\.md$/.test(f) && f !== 'S3.md').map((f) => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
  const miss = [];
  for (const [id, , , c, w] of C) {
    if (['D', 'S', 'F', 'E'].includes(c) && !/^sc\d+\.F\d+\./.test(id) && !chk.includes("'" + id + "'") && !chk.includes('`sc${sc}-' + id.replace(/^sc\d+-/, ''))) miss.push('SIN CHECK ' + id);
    if (/^sc\d+\.F\d+\./.test(id) && !chk.includes('rowId(')) miss.push('SIN CHECK de filas ' + id);
    if (c === 'L' && !lim.includes(id) && !lim.includes(w.replace(/^limits\.json /, '').split(' ')[0])) miss.push('SIN limits.json ' + id);
    if (c === 'L') { const key = (w.match(/limits\.json (\S+)/) || [])[1] || id; if (!chk.includes("'" + key + "-WEAK'")) miss.push('SIN WEAK ' + key); }
    if (c === 'R') for (const r of w.replace(/^R:/, '').split(' ')[0].split(',')) if (!others.includes('| ' + r + ' |')) miss.push(`REF inexistente ${id} -> ${r}`);
  }
  console.log(`S3.md: ${C.length} frases; ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(' '));
  if (miss.length) { console.log(miss.join('\n')); process.exitCode = 1; }
}
