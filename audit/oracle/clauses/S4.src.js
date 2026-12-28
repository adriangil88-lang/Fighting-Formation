'use strict';
// Fuente de las cláusulas del bloque S4 (scenarios.txt 3950-4902: escenario 12 «The Momentous Now», escenario 13 «Hedgerow Hell» y la página final "Summary of Orders").
// `node audit/oracle/clauses/S4.src.js` regenera S4.md y valida cobertura (checks/directed/limits + que las referencias R: existen en otras cláusulas).
// Texto contrastado con las páginas 26-32 del PDF (rules/scenarios.pdf) rasterizadas. Las filas de las cajas "Forces" se generan de lib/s4_tables.js (transcritas de las imágenes de las cartas).
// Clases: D=DINAMICA S=SETUP F=FIN E=ELECCION-JUGADOR X=FLAVOR L=LIMITE R=DINAMICA repetida en otro bloque (campo 5 "R:<ids>")
const { TAB } = require('../lib/s4_tables');
const CLS = { D: 'DINAMICA', S: 'SETUP', F: 'FIN', E: 'ELECCION-JUGADOR', X: 'FLAVOR', L: 'LIMITE', R: 'DINAMICA (otro bloque)' };
const SIT = (n) => `Scenario ${n} Situation Report`, DEP = (n) => `Scenario ${n} Deployment`, SPR = (n) => `Scenario ${n} Special Rules`, VCR = (n) => `Scenario ${n} Victory Conditions`;
const C = [
// ================================================================= ESCENARIO 12: The Momentous Now
['sc12-story-a', SIT(12), 'From November 16th through the remainder of the month, the 29th fought major actions at Siersdorf, Setterich, and Bettendorf, followed by Schleiden, Dürboslar, Aldenhoven, and finally Bourheim ... on to the Roer River and the city of Jülich', 'X', 'historia'],
['sc12-story-b', SIT(12), 'Bourheim was initially taken by the 175th on the 21st, but they misunderstood the German force that was there and retook the village on the 22nd ... counterattack ... on the 24th, which failed. An even larger attack ... on the 25th, which also failed', 'X', 'historia'],
['sc12-story-c', SIT(12), 'German command ... given to the famous Col. Tolsdorf ("Tolsdorf the Mad") ... greater attack, with his best troops and Tiger tanks. The attack began on the 26th', 'X', 'historia'],
['sc12-story-d', SIT(12), 'As the Tiger tanks slowly moved out of Kirchberg, a Technical Sergeant of 3rd Battalion\'s Antitank Platoon, Joe Farinholt, had a hunch ... He placed his three 57-mm antitank guns in an arc covering the approaches ... It was the momentous now', 'X', 'historia (el efecto de los tres cañones ocultos está en la regla especial B)'],
['sc12-story-e', SIT(12), 'The first shot missed! The lead Tiger reacted swiftly ... putting it out of action by killing the gunner ... He slammed the trigger. The aim was true. The Tiger was immobilized', 'X', 'historia'],
['sc12-quote', 'Scenario 12 Forces', '"The 57 is not going to knock out a tank if it\'s coming straight at you ..." — Page 231, Our Tortured Souls, Joseph Balkoski', 'X', 'cita histórica'],
['sc12-map', SIT(12), 'Map: 12', 'S', 'sc12-map'],
['sc12-turn', SIT(12), 'Turn / Sudden Death Markers: 5 / 13', 'S', 'sc12-turn'],
['sc12-sniper', SIT(12), 'Sniper Marker: US', 'S', 'sc12-sniper'],
['sc12-init', SIT(12), 'Initiative Pawn: 6 (German side of 0)', 'S', 'sc12-init (el titular de la iniciativa es el GE)'],
['sc12-vp', SIT(12), 'VP Marker: NA', 'S', 'sc12-vp (sin pista de VP: vpOn=false)'],
['sc12-cubes', SIT(12), 'Order Cubes: all random', 'S', 'sc12-cubes'],
['sc12-cmd', SIT(12), 'Command Radius Markers: US 3; Germany 3', 'S', 'sc12-cmd'],
['sc12-air', SIT(12), 'Air Support Marker: US', 'S', 'sc12-air'],
['sc12-assets', SIT(12), 'Asset Cards: US – 7, 8, 16, 18, 19, 27, 34 + four random; Germany – 38, 39, 54 + two random', 'S', 'sc12-assets'],
['sc12-fate', SIT(12), 'Fate Card: US', 'S', 'sc12-fate'],
['sc12-ctrl0', SIT(12), '(VP Marker NA: el escenario 12 no tiene Control markers ni objetivos)', 'S', 'sc12-ctrl0'],
['sc12-letters', SPR(12), 'Reglas especiales A, B y C únicamente', 'S', 'sc12-letters'],
['sc12-first', SIT(12), 'la primera orden de la partida la da el titular de la Initiative (German side of 0 -> GE)', 'D', 'sc12-first'],
['sc12-vc-a', VCR(12), 'At game end, the German player wins if there are no fresh US units in any building hex containing an improved road (see Special Rule C, below)', 'F', 'sc12-vc-a (ganador GE exacto en el recuento final: sin unidad US fresca en un hex de edificio con carretera gris; el escenario sólo acaba por Sudden Death)'],
['sc12-vc-b', VCR(12), 'Any other result is a US victory', 'F', 'sc12-vc-b (si hay alguna unidad US fresca en un hex de edificio con carretera gris, gana US; sin empates)'],
['sc12-vc-c', VCR(12), '(lectura) "fresh" = sin hit marker; "building hex containing an improved road" = hex de edificio por el que pasa la carretera gris; las unidades US ocultas cuentan', 'L', 'limits.json sc12-vc-c'],
['sc12-dep-g', DEP(12), 'S Concealed AT guns—Set these aside (they do not set up on map)', 'S', 'sc12-dep-g (los tres 57mm quedan aparte, concealed.US, sin hex)'],
['sc12-dep-a', DEP(12), 'I Bn / 175th—Any hexes on or north of the Aldenhoven–Jülich road not along a map edge', 'D', 'sc12-dep-a (zona norte de la imagen, sin hexes de borde; incluye las filas de D Co.)'],
['sc12-dep-a2', DEP(12), '(lectura) el reparto Norte/Sur de los hexes: la carretera Aldenhoven–Jülich medida en la imagen (B1…N22, O23, O24, P24); hexes dudosos se aceptan en ambas zonas', 'L', 'limits.json sc12-dep-a2'],
['sc12-dep-b', DEP(12), 'III Bn / 175th—Any hexes on or south of the Aldenhoven–Jülich road not along a map edge', 'D', 'sc12-dep-b (zona sur de la imagen, sin hexes de borde; incluye M Co.)'],
['sc12-dep-c', DEP(12), 'Remaining US Forces—Any hexes not along a map edge', 'D', 'sc12-dep-c (cualquier hex que no sea de borde: Misc. Support y 821st TD Bn.)'],
['sc12-dep-h', DEP(12), '(lectura) los marcadores (Sighting, Entrenchment) de "Remaining US Forces" se colocan en la misma zona "no borde"', 'L', 'limits.json sc12-dep-h'],
['sc12-dep-d', DEP(12), 'Tigers—Hexes O23, O24, and P24', 'D', 'sc12-dep-d (los tres Tigers en esos tres hexes, uno por hex)'],
['sc12-dep-e', DEP(12), '7 Reinforcing units—Any map edge hexes of Entry Area B', 'D', 'sc12-dep-e (borde del Área B: A1…A4, B1, C1…G1 en la imagen; llegada en el turno 7)'],
['sc12-dep-f', DEP(12), '9 Reinforcing units—Any map edge hexes of Entry Area A', 'D', 'sc12-dep-f (borde del Área A: L24, M25, N24, O25, P24, Q25, R14…R24 en la imagen; llegada en el turno 9)'],
['sc12-reinf', DEP(12), '7 / 9 (turn of entry marker)—the units enter in turn 7 / 9, not before', 'D', 'sc12-reinf'],
['sc12-order', DEP(12), 'colocación: el US coloca antes que el GE (orden de arriba abajo de la caja; los Tigers GE tienen hex fijo)', 'D', 'sc12-order'],
['sc12-A', SPR(12), 'A. Sighting Markers: 8 Wire, 8 Hidden Unit and 6 False Sighting', 'S', 'sc12-A (Sighting US por contenido)'],
['sc12-B-a', SPR(12), 'B. Concealed AT Guns: At any time during a German Assault or Move order, the US player may place a set-aside 57mm AT Gun into any building or woods hex', 'D', 'sc12-B-a (placeConcealed sólo en una orden GE Assault/Move, en una ventana de Op Fire, a un hex de edificio o bosque; el cañón queda colocado)'],
['sc12-B-a2', SPR(12), '(lectura) "At any time during" = en cada ventana de Op Fire de una orden Assault/Move alemana', 'L', 'limits.json sc12-B-a2'],
['sc12-B-b', SPR(12), 'When placed, the Gun may immediately make up to three Op Fire attacks at the last enemy unit to have expended an MP', 'D', 'sc12-B-b (hasta 3 disparos; el objetivo es el último en gastar PM; sin objetivo alternativo)'],
['sc12-B-c', SPR(12), '(pay Initiative for these shots normally)', 'D', 'sc12-B-c (el coste de Initiative del disparo es el normal según el Command del cañón: 2/1/0)'],
['sc12-B-d', SPR(12), 'During these three shots, the Gun cannot miss due to hindrance [34.142]', 'D', 'sc12-B-d (ningún miss por hindrance en los tres primeros disparos) +R:34.142-a'],
['sc12-B-e', SPR(12), '... and will not become spent [35.63] regardless of the dice rolls', 'D', 'sc12-B-e (el cañón no queda Spent en los tres primeros disparos) +R:35.63-a'],
['sc12-C-a', SPR(12), 'C. Heavy Tanks & Improved Roads: A Mk VI Tiger I may never stack with another Tiger', 'D', 'sc12-C-a (nunca dos Tigers en un hex, ni se ofrece)'],
['sc12-C-b', SPR(12), 'A Tiger may never enter a hex occupied by another vehicle In Column, and vice versa', 'D', 'sc12-C-b (ni Tiger entra en hex con otro vehículo En Columna, ni otro vehículo entra en hex con un Tiger En Columna)'],
['sc12-C-b2', SPR(12), '(lectura) "vice versa" = otro vehículo no entra en el hex de un Tiger En Columna', 'L', 'limits.json sc12-C-b2'],
['sc12-C-c', SPR(12), 'If a Tiger crosses any hexside not also crossed by a gray-colored (improved) road, it must conduct a Bog Check as if it were a bocage hexside [42.11]', 'D', 'sc12-C-c (cada cruce de un hexside sin carretera gris: exactamente un Bog Check de clase bocage) +R:42.11-a'],
['sc12-C-c3', SPR(12), '(a contrario) un Tiger que cruza un hexside con carretera gris no hace Bog Check', 'D', 'sc12-C-c3 (hexsides de la imagen cruzados por la carretera gris)'],
['sc12-C-c2', SPR(12), '(lectura) "as if it were a bocage hexside" = sólo el Bog Check; no se suma el recargo de PM del bocage', 'L', 'limits.json sc12-C-c2'],
['sc12-C-note', SPR(12), 'Note: The gray roads represent a wider, paved, well-maintained road network capable of accomodating the largest and heaviest tanks', 'X', 'nota de diseño'],
// ---- colocación y chequeos genéricos de la fase de colocación (ambos escenarios)
['sc12-place-a', DEP(12), 'sólo actúa el bando al que le toca colocar', 'D', 'sc12-place-a'],
['sc12-place-b', DEP(12), 'durante la colocación sólo se ofrecen colocar/ocultar/mover marcadores (no muster ni despliegue de pelotones fuera de setupDeploy)', 'D', 'sc12-place-b'],
['sc12-place-c', DEP(12), 'setupDeploy (despliegue de pelotones en escuadras) sólo en la colocación inicial y dentro del tope de Command disponible', 'D', 'sc12-place-c'],
['sc12-place-d', DEP(12), 'las unidades sin grupo/zona propia de la tabla se ofrecen sólo dentro de su zona', 'D', 'sc12-place-d'],
['sc12-place-e', DEP(12), 'los marcadores se ofrecen sólo en la zona de su grupo', 'D', 'sc12-place-e'],
['sc12-place', DEP(12), '(cobertura) toda la zona de colocación se ofrece para la infantería (cada hex libre de la zona tiene alguna oferta)', 'L', 'limits.json sc12-place'],
['sc12-hide', DEP(12), 'Hidden Unit: la unidad oculta queda bajo un marcador Hidden del mismo bando y dentro de la zona de su grupo', 'D', 'sc12-hide'],
['sc12-col', DEP(12), 'los vehículos colocados quedan En Columna (la colocación de vehículos en el mapa)', 'D', 'sc12-col'],
['sc12-setup', DEP(12), '(estado inicial) el montaje completo del escenario cumple todas las cajas Situation Report y Forces', 'S', 'sc12-setup'],
['sc12-forces', 'Scenario 12 Forces', 'cada caja Forces del JSON corresponde a un grupo de la tabla', 'S', 'sc12-forces'],
];
// ---- filas del escenario 13 (se rellenan abajo)
const C13 = [
['sc13-story-a', SIT(13), 'During 2015, when Chad and I discussed the definition of scenarios for this volume, he mentioned that he wanted a scenario with a large map as a sandbox for the players ... bocage country of Normandy', 'X', 'historia / nota de diseño'],
['sc13-story-b', SIT(13), 'I decided (in his spirit) to design a variable setup method with typical battalion forces, permitting the US player to dictate a diagonally-oriented axis of advance ... "hedgerow hell" of the Norman countryside', 'X', 'nota de diseño'],
['sc13-story-c', SIT(13), 'For the US player, these include coordinating supporting fires ... For the German player, these include selecting strongpoints with interlocking fires ...', 'X', 'nota de diseño'],
['sc13-refs', SIT(13), '1 – Chapters 8-10 of Beyond the Beachhead; 2 – CMH St Lô Map #11; 3 – Map #16; 4 – pages 59 to 62', 'X', 'bibliografía'],
['sc13-map', SIT(13), 'Map: 13', 'S', 'sc13-map'],
['sc13-turn', SIT(13), 'Turn / Sudden Death Markers: 3 / 13', 'S', 'sc13-turn'],
['sc13-sniper', SIT(13), 'Sniper Marker: Germany', 'S', 'sc13-sniper'],
['sc13-init', SIT(13), 'Initiative Pawn: 5 (US side of 0)', 'S', 'sc13-init'],
['sc13-vp', SIT(13), 'VP Marker: 14 (German side of 0)', 'S', 'sc13-vp (vpOn, valor -14 = lado alemán)'],
['sc13-cubes', SIT(13), 'Order Cubes: all random', 'S', 'sc13-cubes'],
['sc13-cmd', SIT(13), 'Command Radius Markers: US 3; Germany 3', 'S', 'sc13-cmd'],
['sc13-air', SIT(13), 'Air Support Marker: US', 'S', 'sc13-air'],
['sc13-assets', SIT(13), 'Asset Cards: US – 16, 19 + four random; Germany – 49 + two random', 'S', 'sc13-assets'],
['sc13-fate', SIT(13), 'Fate Card: US', 'S', 'sc13-fate'],
['sc13-letters', SPR(13), 'Reglas especiales A a F', 'S', 'sc13-letters'],
['sc13-first', SIT(13), 'la primera orden la da el titular de la Initiative (US side of 0 -> US)', 'D', 'sc13-first'],
['sc13-cmd-total', SIT(13), 'Command markers: US 4+2+2 = 8, Germany 4+1+1 = 6 (cajas Forces)', 'S', 'sc13-cmd-total'],
['sc13-note', DEP(13), 'NOTE: It is not recommended to play this scenario with the optional events as there are insufficient Command markers available', 'X', 'recomendación (los eventos opcionales son opción de la partida: R-eventos en P4)'],
['sc13-vc-a', VCR(13), 'The US player gains 7 VPs for each of the seven objectives under their control (and loses 7 VPs if an objective reverts to German control)', 'D', 'sc13-vc-a (±7 VP al cambiar de control un hex objetivo; los siete hexes de la imagen)'],
['sc13-vc-b', VCR(13), 'The US player gains 3 VPs for each fresh US platoon (1 VP for each fresh US squad) they exit off the designated exit map edge area', 'D', 'sc13-vc-b (salida de una unidad US fresca: +3 pelotón / +1 escuadra; con hit marker: 0; las unidades alemanas que salen: 0)'],
['sc13-vc-c', VCR(13), 'The German player gains VPs for elimination of US units: 3 VPs per vehicle, 2 VPs per gun, 1 VP per infantry', 'D', 'sc13-vc-c (eliminación de unidad US: -3/-2/-1; no cuentan las que salen)'],
['sc13-dep-a', DEP(13), 'S Objectives—Place a Control marker German side face-up into each of the seven objective hexes', 'S', 'sc13-dep-a (siete Control marker alemanes en los hexes objetivo de la imagen)'],
['sc13-dep-b', DEP(13), 'S US Forces—The US player designates the Axis of Advance (B), then secretly selects the units entering at start and those entering as reinforcements (D)', 'D', 'sc13-dep-b (primer paso del escenario: el US elige eje y luego reparto; sólo se ofrecen esas acciones)'],
['sc13-dep-c', DEP(13), 'S German Forces—The German player designates the Axis of Defense (C), then selects the units starting on map and those entering as reinforcements (E), and finally places starting units and deployment resources on map in any hexes not within two hexes of a map edge', 'D', 'sc13-dep-c (el GE reparte tras el US; colocación en hexes a distancia >= 2... ver dep-c2)'],
['sc13-dep-c2', DEP(13), '(lectura) "not within two hexes of a map edge" = distancia al borde >= 3 (dentro de dos hexes = a distancia 0, 1 ó 2)', 'L', 'limits.json sc13-dep-c2 (el check exacto exige >= 3 en las unidades; el WEAK acepta >= 2)'],
['sc13-dep-secret', DEP(13), '(lectura) "secretly selects": el reparto US no es visible al GE antes de que éste reparta', 'L', 'limits.json sc13-dep-secret'],
['sc13-dep-d', DEP(13), 'S US deployment—The US player reveals and places their starting units along the designated US entry area', 'D', 'sc13-dep-d (unidades US iniciales sólo en el área de entrada US)'],
['sc13-order', DEP(13), 'orden de colocación inicial: German Forces (arriba) antes que US deployment', 'D', 'sc13-order (GE coloca antes que US)'],
['sc13-dep-e', DEP(13), '? Reinforcing units (F)—Any hexes along the designated US Entry Area (B)', 'D', 'sc13-dep-e (refuerzos US sólo en el área de entrada US)'],
['sc13-dep-f', DEP(13), '? Reinforcing units (F)—Any hexes along the designated German Entry Area (C)', 'D', 'sc13-dep-f (refuerzos GE sólo en el área de entrada GE)'],
['sc13-A', SPR(13), 'A. Sighting Markers: 4 Roadblock, 7 Mine, 6 Hidden Unit and 3 False Sighting', 'S', 'sc13-A (Sighting GE por contenido)'],
['sc13-B-a', SPR(13), 'B. Axis of Advance: Select one of the four map corner hexes (A1, R1, R24, A25) as the center of the US entry area', 'E', 'sc13-B-a (se ofrecen exactamente las cuatro esquinas; la elegida fija el eje)'],
['sc13-B-b', SPR(13), 'The two map edges connecting to this corner hex form the designated US entry area', 'D', 'sc13-B-b (hexes de los dos bordes que llegan a la esquina)'],
['sc13-B-c', SPR(13), 'The diagonally opposite corner hex (along with any map edge hex within 6 hexes of that corner hex) form the designated US exit area', 'D', 'sc13-B-c (sólo se sale por la esquina opuesta y los hexes de borde a distancia <= 6)'],
['sc13-C-a', SPR(13), 'C. Axis of Defense: The corner hex designated as the US exit area is the center of the German entry area. The two map edges connecting to this corner hex form the designated German entry area', 'D', 'sc13-C-a (el área de entrada GE = bordes de la esquina de salida US)'],
['sc13-C-b', SPR(13), 'The diagonally opposite corner hex (along with any map edge hex within 6 hexes of that corner hex) form the designated German exit area', 'D', 'sc13-C-b (el área de salida GE = esquina del eje US y borde a distancia <= 6)'],
['sc13-D-a', SPR(13), 'D. US Deployment: Separate the entire force into two groups: (1) units at start ... and (2) reinforcements (F). At least one Infantry Company must be included in the reinforcement group', 'E', 'sc13-D-a (todo reparto ofrecido es válido y tiene >= 1 compañía de infantería completa en refuerzos; efecto: refuerzos "future", resto en el mapa)'],
['sc13-D-b', SPR(13), 'US: el reparto se hace una sola vez, antes de colocar, y no se ofrece otra cosa durante ese paso', 'D', 'sc13-D-b'],
['sc13-D-c', SPR(13), 'Assign available Command to each group as desired', 'E', 'sc13-D-c (cmd libre 0..total: los Command con refuerzos son "future", el resto disponibles)'],
['sc13-D-a2', SPR(13), '(lectura) el reparto se ofrece por caja Forces (compañía/unidad completa), no unidad a unidad', 'L', 'limits.json sc13-D-a2'],
['sc13-E-a', SPR(13), 'E. German Deployment: Separate the entire force into two groups: (1) units and deployment resources on map at start, and (2) reinforcements (F). At least one Infantry Company must be included in the reinforcement group', 'E', 'sc13-E-a (idem D-a para el GE)'],
['sc13-E-b', SPR(13), 'GE: el reparto se hace una sola vez, antes de colocar', 'D', 'sc13-E-b'],
['sc13-E-c', SPR(13), 'Assign available Command to each group as desired', 'E', 'sc13-E-c (idem D-c)'],
['sc13-E-d', SPR(13), '(units and) deployment resources on map at start', 'D', 'sc13-E-d (los recursos de despliegue —Sighting y Entrenchment— empiezan en el mapa)'],
['sc13-E-a2', SPR(13), '(lectura) el reparto GE se ofrece por caja Forces (compañía completa), no unidad a unidad', 'L', 'limits.json sc13-E-a2 (misma limitación que D-a2)'],
['sc13-F-a', SPR(13), 'F. Reinforcements: During Game Turn Advancement (21.12e), each player with reinforcement units available must make a random 2d10 die roll', 'D', 'sc13-F-a (cada jugador con refuerzos disponibles tira 2d10 una vez, al avanzar el marcador de turno)'],
['sc13-F-a2', SPR(13), '(estadística) la tirada es 2d10 con la media 11', 'L', 'limits.json sc13-F-a2'],
['sc13-F-b', SPR(13), 'If the result is less than the game turn, that player may elect to receive all their available reinforcements', 'D', 'sc13-F-b (superada si el total < turno; si falla no se ofrece nada)'],
['sc13-F-f', SPR(13), '(lectura) "the game turn" = el turno nuevo, tras avanzar el marcador (21.12e)', 'L', 'limits.json sc13-F-f'],
['sc13-F-c', SPR(13), '... that player may elect (superada la tirada: tomar o rechazar los refuerzos)', 'E', 'sc13-F-c (reinfElect ofrece take y decline)'],
['sc13-F-d', SPR(13), '... to receive all their available reinforcements', 'D', 'sc13-F-d (todo o nada: entran todos los refuerzos y el Command, y sólo tras aceptar) +R:21.12-a'],
['sc13-F-e', SPR(13), '(German player rolls and decides first)', 'D', 'sc13-F-e (el GE tira y decide antes que el US)'],
];
for (const c of C13) C.push(c);
// ids genéricos de colocación/montaje: los mismos chequeos con prefijo sc13-
for (const [id, ref, q, c, w] of C.slice()) if (/^sc12-(place-[a-e]|hide|col|setup|forces|place)$/.test(id)) C.push([id.replace('sc12', 'sc13'), ref.replace('12', '13'), q, c, w.replace('sc12', 'sc13')]);
// ---- filas de las cajas "Forces" (generadas de lib/s4_tables.js)
const ROWS = [];
for (const n of [12, 13]) {
  const T = TAB[n];
  T.groups.forEach((g, gi) => {
    (g.rows || []).forEach((r, ri) => ROWS.push([`sc${n}.F${gi + 1}.${ri + 1}`, `Scenario ${n} Forces`, `${g.side} ${g.circ ? '(' + g.circ + ') ' : 'S '}${g.label}: ${r.c.name} ×${r.n}${r.hexes ? ' en ' + r.hexes.join(', ') : ''}`, 'S', 'forces: multiconjunto por grupo = cajas Forces']));
    if (g.cmd) ROWS.push([`sc${n}.F${gi + 1}.cmd`, `Scenario ${n} Forces`, `${g.side} ${g.label}: Mission Command ×${g.cmd}`, 'S', 'forces: Command (Available los S, "future" los circulados)']);
    if (g.sight) ROWS.push([`sc${n}.F${gi + 1}.sight`, `Scenario ${n} Forces`, `${g.side} ${g.label}: Sighting ×${Object.values(g.sight).reduce((a, b) => a + b, 0)} (${JSON.stringify(g.sight)})`, 'S', 'forces: Sighting por contenido']);
    for (const f of Object.keys(g.forts || {})) ROWS.push([`sc${n}.F${gi + 1}.fort`, `Scenario ${n} Forces`, `${g.side} ${g.label}: ${f} ×${g.forts[f]}`, 'S', 'forces: marcadores de fortificación']);
  });
}
const seen = new Set(); for (const r of ROWS) { if (seen.has(r[0])) { const prev = C.find((x) => x[0] === r[0]); prev[2] += ' + ' + r[2].split(': ').slice(1).join(': '); continue; } seen.add(r[0]); C.push(r); }
// ---- Summary of Orders (última página: resumen de reglas ya definidas en el reglamento, sin reglas nuevas)
const SOS = [
['so-all', 'ALL [30]: Costs 2 Initiative to activate any unit that is Out of Command; 1 if under Tactical Command; 0 if under Mission Command [30.1]. Flip activated units ... A turn ends at the conclusion of any order in which no cubes remain on the Order Matrix [21.12]', 'R:SO-g,30.1-b,21.12-a'],
['so-advance', 'ADVANCE [31]: Infantry are the only unit type that may enter/exit melee during an Advance order ... Units with a hit marker containing a circled M can\'t advance or pivot', 'R:SO-g,31.1-b'],
['so-assault', 'ASSAULT [32]: Vehicles are the only unit type that may enter/exit melee during an Assault order. Activated units have their printed Speed halved ... may fire once by spending 1 MP, suffering -1D (unless in melee)', 'R:SO-g,32.1-b'],
['so-asset', 'ASSET [33]: Play up to one Asset order from your hand', 'R:SO-g,33-a'],
['so-fire', 'FIRE [34]: Units with a hit marker containing a circled F can\'t fire ... Return Fire: up to one unspent unit; lose 2/1/0 Initiative; Spent if either die <= ROF; remove all Spent at end of the order', 'R:SO-g,34-c,34.3-a'],
['so-move', 'MOVE [35]: Guns are the only unit type that may enter/exit melee during a Move order. Activated units move from hex to hex, expending MPs. Op Fire: any number of unspent units, one at a time; lose 2/1/0 Initiative; AP -1D', 'R:SO-a,SO-b,SO-f'],
['so-rally', 'RALLY [36]: Attempt to remove hit markers from activated units. Start with 2d10: -2D melee; +1D stacked with a friendly Command; +1D Cover of 1 or more', 'R:SO-c'],
['so-sniper', 'SNIPER [37]: Flip the Sniper marker so that your side is face up. Then perform any one order that lies below your side\'s Sniper order', 'R:SO-d'],
['so-support', 'SUPPORT [38]: Draw X asset cards (as indicated on the Order Matrix)', 'R:SO-e'],
];
for (const [id, q, w] of SOS) C.push([id, 'Summary of Orders', q, 'R', w]);
module.exports = { CLS, C };
if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const out = ['# Cláusulas del bloque S4 — scenarios.txt 3950-4902 (escenarios 12 y 13 y Summary of Orders)', '',
    'Generado por `node audit/oracle/clauses/S4.src.js`. Clases: DINAMICA=check en cada paso; SETUP=init; FIN=end/gameOver; ELECCION-JUGADOR=se comprueba que se OFRECE la opción; FLAVOR=sin efecto; LIMITE=en limits.json con versión débil `-WEAK`; DINAMICA (otro bloque)=la regla se comprueba en el bloque indicado (campo "R:").',
    'Fuente: scenarios.txt 3950-4902 contrastado con las páginas 26-32 de rules/scenarios.pdf rasterizadas. Los ids `sc12-place-*`, `sc12-hide`, `sc12-col`, `sc12-setup` y `sc12-forces` son los chequeos genéricos de colocación que se aplican igual al escenario 13 (con el prefijo `sc13-`).', '',
    '| ID | Regla | Cita | Clase | Dónde se comprueba |', '|---|---|---|---|---|'];
  const count = {}; const ids = new Set();
  for (const [id, ref, q, c, w] of C) { if (ids.has(id)) throw new Error('ID duplicado ' + id); ids.add(id); count[CLS[c]] = (count[CLS[c]] || 0) + 1; out.push(`| ${id} | ${ref} | ${q.replace(/\|/g, '/')} | ${CLS[c]} | ${w.replace(/\|/g, '/')} |`); }
  out.push('', `Total: ${C.length} frases/bloques. ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(', '));
  fs.writeFileSync(path.join(__dirname, 'S4.md'), out.join('\n') + '\n');
  const rd = (f) => (fs.existsSync(path.join(__dirname, '..', f)) ? fs.readFileSync(path.join(__dirname, '..', f), 'utf8') : '');
  const chk = rd('checks/S4.js') + rd('directed/S4.js');
  const lim = JSON.parse(rd('limits.json')).filter((l) => l.bloque === 'S4').map((l) => l.id);
  const others = fs.readdirSync(__dirname).filter((f) => /^[RPS]\d\.md$/.test(f) && f !== 'S4.md').map((f) => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
  const miss = [];
  for (const [id, , , c, w] of C) {
    if (['D', 'S', 'F', 'E'].includes(c) && !/^sc\d+\.F\d+\./.test(id) && !chk.includes("'" + id + "'") && !chk.includes('`sc${sc}-' + id.replace(/^sc\d+-/, ''))) miss.push('SIN CHECK ' + id);
    if (/^sc\d+\.F\d+\./.test(id) && !chk.includes('rowId(')) miss.push('SIN CHECK de filas ' + id);
    if (c === 'L') { const key = (w.match(/limits\.json (\S+)/) || [])[1] || id; if (!lim.includes(key)) miss.push('SIN limits.json ' + key); if (!chk.includes("'" + key + "-WEAK'")) miss.push('SIN WEAK ' + key); }
    if (c === 'R') for (const r of w.replace(/^R:/, '').split(' ')[0].split(',')) if (!others.includes('| ' + r + ' |')) miss.push(`REF inexistente ${id} -> ${r}`);
  }
  // reverso: todo id literal sc12/sc13 de los checks debe estar en las cláusulas
  const lits = new Set((chk.match(/'sc1[23]-[A-Za-z0-9.-]+'/g) || []).map((x) => x.slice(1, -1).replace(/-WEAK$/, '')));
  for (const l of lits) if (!ids.has(l) && !ids.has(l.replace(/^sc13-/, 'sc12-')) && !/-(story|A)$/.test(l)) miss.push('CHECK sin cláusula ' + l);
  console.log(`S4.md: ${C.length} frases; ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(' '));
  if (miss.length) { console.log(miss.join('\n')); process.exitCode = 1; }
}
