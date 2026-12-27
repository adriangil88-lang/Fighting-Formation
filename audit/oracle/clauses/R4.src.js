'use strict';
// Fuente de las cláusulas del bloque R4 (rulebook.txt 1798-2157: 24.103 Column Removal, 26 Barrage, 30 General Rules, 31 Advance, 32 Assault).
// `node audit/oracle/clauses/R4.src.js` regenera R4.md y valida que cada ID D/S/F/E tiene check (grep en checks/R4.js, directed/R4.js) y que cada L está en limits.json con su -WEAK.
// Texto base: rulebook.txt 1798-2157 + Barrage Table (imagen FF-29_Barrage.jpg del módulo VASSAL, "Barrage Table player aid", © 2019) + Track Display (FF-29_Track.jpg: Order Matrix) + Playbook 42.91/43.22/43.3/43.4 (cover vs barrage, air burst).
// Clases: D=DINAMICA S=SETUP F=FIN E=ELECCION-JUGADOR X=FLAVOR L=LIMITE
const CLS = { D: 'DINAMICA', S: 'SETUP', F: 'FIN', E: 'ELECCION-JUGADOR', X: 'FLAVOR', L: 'LIMITE' };
const C = [
// ---------------- 24.103 (final de la sección 24, dentro del rango)
['24.103-a', '24.103', 'Once placed, a Column marker may only be removed at the instant the vehicle or stack of vehicles enters a hex not requiring Column status', 'D', 'R4:24.103-a (vehículo En Columna que entra en un hex sin exigencia: columna fuera en el estado posterior; nunca se quita dentro de un hex que la exige ni a mitad de hex)'],
['24.103-b', '24.103', '(before any Op Fire or other reaction occurs in the hex entered)', 'D', 'R4:24.103-a (el estado tras el move, con la ventana de Op Fire ya abierta, ya no tiene Column)'],
// ---------------- 26 Barrage: procedimiento
['26-a', '26', 'Barrages can be from mortars, artillery, aircraft, or other similar weaponry', 'X', 'descripción'],
['26-b', '26', 'Whenever a barrage is called for, that player performs five steps in the order shown: 1) Spotting 2) Accuracy 3) Targeting 4) Terrain Modifiers 5) Impact', 'D', 'R4:26-b (orden de eventos: asset -> [fate] -> accuracy -> barrageRoll/smoke; SR colocado antes de la precisión; impactos tras la precisión)'],
['26-c', '26', 'Each step is explained in detail below (as well as on the Barrage Table player aid for ease of reference)', 'X', 'remisión'],
// ---------------- 26.1 Spotting
['26.1-a', '26.1', 'The active player places the Spotting Round (SR) marker into a hex within LOS of their chosen "spotter"', 'D', 'R4:26.1-a (LOS spotter->SR con el modelo de LOS propio; sólo terreno/obstáculos: los hindrances se ignoran en barrages)'],
['26.1-b', '26.1', 'A spotter is always a friendly Command marker currently on the map unless the asset or special action specifies otherwise', 'D', 'R4:26.1-b (spotter = Command amigo en el mapa; excepciones: Light Mortars (unidad fresca de infantería) y Air Support/Piper Cub sin spotter, ver limits.json 26.1-b)'],
['26.1-c', '26.1', 'The SR can be placed into a hex normally impassable to units', 'D', 'R4:26.1-c (dirigido: SR en un hex impasable es aceptado y resuelto)'],
// ---------------- 26.2 Accuracy
['26.2-a', '26.2', 'Once the SR has been placed, the active player consults the Accuracy Grid and rolls 1d20', 'D', 'R4:26.2-a (accuracy.roll entero 1..20; uniformidad en fin)'],
['26.2-b', '26.2', 'The result is the map hex to which the SR is immediately moved', 'D', 'R4:26.2-b (landed = hex esperado de la rejilla de precisión)'],
['26.2-c', '26.2', 'The center hex of the diagram is where the SR was placed in step 1', 'D', 'R4:26.2-b (desplazamiento relativo al hex del SR; 19+ = centro)'],
['26.2-d', '26.2', 'The "1" hex within the diagram always points towards the "1" hexrow of the map(s) being used', 'D', 'R4:26.2-d (dirección hacia la fila 1 derivada por el oráculo de las etiquetas de cada mapa; sentido horario derivado de la geometría)'],
['26.2-e', '26.2', 'Accuracy Grid layout: 13-18 adjacent ring clockwise from the "1" direction, 7-12 two hexes straight, 1-6 three hexes straight, 19+ center; the roll takes any die roll modifier of the card effect', 'D', 'R4:26.2-b (rejilla transcrita de la imagen del Barrage Table)'],
['26.2-f', '26.2', '(lectura) A modified result below 1 (scenario 8.B Observer Difficulty) is read as 1', 'L', 'limits.json 26.2-f; R4:26.2-f-WEAK'],
['26.21-a', '26.21', 'If the SR errs off the map it is removed with no further effect', 'D', 'R4:26.21-a (barrageOffMap: sin smoke ni barrageRoll ni cambios de estado en unidades)'],
['26.21-b', '26.21', 'and the barrage ends (steps 3-5 are skipped)', 'D', 'R4:26.21-a'],
['26.22-a', '26.22', 'Some barrage assets allow the active player to give up the Fate card to their opponent in exchange for a larger modifier to the accuracy roll', 'D', 'R4:26.22-a (preplot: el Fate pasa al rival en la misma acción y el bonus es el mayor; sin preplot el Fate no se mueve)'],
['26.22-b', '26.22', 'If the acting player is in possession of the Fate card they are not forced to give it up: the benefit is entirely optional', 'E', 'R4:26.22-b (si el Fate es propio y se ofrece preplot, se ofrece también la misma jugada sin preplot; preplot sólo con Fate propio)'],
['26.22-c', '26.22', 'the decision must be made before the accuracy roll is made', 'D', 'R4:26.22-c (preplot es un campo de la acción: la decisión precede a la tirada; evento fate antes de accuracy)'],
['26.23-a', '26.23', 'Some barrage assets allow the active player to place Smoke instead of conducting a bombardment', 'E', 'R4:26.23-a (cuando se ofrece smoke para un SR se ofrece también el barrage de impacto equivalente)'],
['26.23-b', '26.23', 'If smoke, they place a full-strength Smoke marker into the hex containing the SR as well as in the six adjacent hexes', 'D', 'R4:26.23-b (7 hexes del mapa con Smoke de fuerza 5, salvo WP 41.21: P1)'],
['26.23-c', '26.23', 'The barrage is then considered finished (steps 3-5 are skipped)', 'D', 'R4:26.23-b (sin barrageRoll ni cambios de unidades por el barrage de humo)'],
// ---------------- 26.3 Targeting
['26.3-a', '26.3', 'Referencing the Barrage Table, the active player locates the name of the asset played along the left hand side', 'D', 'R4:26.3-b (fila = tipo del activo jugado; Fighter/Fighter Bomber/Light Mortars/Light, Mortar, Medium, Heavy, Super Heavy Battery)'],
['26.3-b', '26.3', 'They then select one unit, Sighting marker, or fortification in an affected hex and find its name or relevant stat along the top', 'D', 'R4:26.3-b (columna por pieza: fortificación por tipo, Sighting = moral 13 [6.2], unidad blindada por nombre, el resto por moral)'],
['26.3-c', '26.3', "Don't worry if the affected hex(es) contain lots of targets: you'll get to each of them in turn", 'X', 'ánimo'],
['26.3-d', '26.3', 'The number at the intersection of these two names is the "target number" needed to hit that particular piece', 'D', 'R4:26.3-b (Barrage Table transcrita de la imagen: 8 filas x 20 columnas)'],
['26.3-e', '26.3', 'A dash instead of a number indicates no possibility of the barrage inflicting harm on that piece: move directly on to the next piece', 'D', 'R4:26.3-e (sin barrageRoll para celdas "–"; la pieza queda intacta)'],
['26.T-a', 'Barrage Table', 'Table notes: hindrances are ignored during barrages', 'D', 'R4:26.3-b (el número objetivo no depende del Smoke/hindrance: TN = tabla + cover - aire; dirigido con Smoke en el hex)'],
['26.T-b', 'Barrage Table', 'Table notes: morale and armor are ignored (the column is chosen by the piece, not by its defense roll values)', 'D', 'R4:26.3-b (el valor de moral/armadura sólo elige la columna)'],
['26.T-c', 'Barrage Table', 'Light Mortars vs "11 Morale": 25 on the 2019 table image, 24 in Playbook 42.91 (example) -> the most recent source (Playbook 2024) prevails', 'L', 'limits.json 26.T-c; R4:26.T-c-WEAK'],
['26.T-d', 'Barrage Table', 'Columns 9-13 Morale: a unit whose morale is lower than 9 (GE Conscripts 8) or a vehicle/gun not named on the table (Wespe) has no printed column', 'L', 'limits.json 26.T-d; R4:26.T-d-WEAK'],
['3.25-c', '3.25 / 26.3', '(pendiente R1) Barrage is not direct fire: units with a subscripted defense use the flank (smaller) value to pick the Morale column; vehicle with double morale (Marder II, Wespe, M8, M10) are chosen by name', 'D', 'R1:3.25-c + R4:3.25-c (columna de unidades con moral doble; dirigido con unidad sintética)'],
// ---------------- 26.4 Terrain modifiers
['26.4-a', '26.4', 'If the targeted piece is a unit or Sighting marker, add its cover to the target number', 'D', 'R4:26.4-a (TN = tabla + cover del evento; el cover se verifica en R3:24.3-b y aquí contra la fuente de cover del Chart y de las fortificaciones)'],
['26.4-b', '26.4', 'Fortifications themselves are never affected by cover: either the hex\'s or their own', 'D', 'R4:26.4-b (barrageRoll de fortificación: cover 0)'],
['26.4-c', '26.4', 'Many fortifications provide a higher cover value for their occupants when targeted by a barrage (Entrenchments 6, Pillbox 8, Bunker 11)', 'D', 'R4:26.4-c (cover de la unidad dentro de una fortificación = valor entre paréntesis; no acumulable con el terreno)'],
['26.4-d', '26.4', 'Some terrain will have further beneficial or detrimental effects on a barrage\'s target number (woods: -2 for artillery barrages only; Playbook 42.91)', 'D', 'R4:26.4-d (TN - 2 en hex de woods sólo con artillería; nunca con aviación)'],
// ---------------- 26.5 Impact
['26.5-a', '26.5', 'Once a modified target number vs the chosen piece is determined, the active player rolls 2d20', 'D', 'R4:26.5-a (dos dados enteros 1..20; uniformidad en fin)'],
['26.5-b', '26.5', 'If the roll is less than the final target number, the barrage has no effect on that piece', 'D', 'R4:26.5-b (hit == suma >= TN; fallo sin cambios en la pieza)'],
['26.5-c', '26.5', 'If the roll is greater than or equal to the final target number, the piece is hit', 'D', 'R4:26.5-b'],
['26.5-d', '26.5', 'If a fresh unit, attach a random hit marker to it [5.1]', 'D', 'R4:26.5-d (unidad fresca golpeada: hit marker; el tipo aleatorio es R1:5.1)'],
['26.5-e', '26.5', 'If a hit unit, eliminate it [3.31]', 'D', 'R4:26.5-e (unidad ya golpeada y golpeada de nuevo: eliminada)'],
['26.5-f', '26.5', 'If a Sighting marker, reveal it [6.4]', 'D', 'R4:26.5-f (Sighting golpeado: evento reveal, ya no es Sighting)'],
['26.5-g', '26.5', 'If a fortification, eliminate it', 'D', 'R4:26.5-g (marcador de fortificación eliminado; ocupantes sin fort)'],
// ---------------- 26.6 Bombardment / 26.24 impact
['26.6-a', '26.6', 'Barrages will affect all units, Sighting markers and fortifications within their impact area (usually seven hexes for artillery; one hex for aircraft)', 'D', 'R4:26.6-a (conjunto de piezas con tirada == conjunto esperado del estado previo, cada una exactamente una vez)'],
['26.6-b', '26.6', 'For an artillery barrage, the hex into which the SR finally lands becomes the center of its impact area: the SR\'s hex and each adjacent hex are bombarded', 'D', 'R4:26.6-a (7 hexes: el de aterrizaje y sus 6 vecinos)'],
['26.6-c', '26.6', 'If a barrage is not a smoke barrage, it is an impact barrage; the Barrage Table is split into Aircraft and Artillery', 'X', 'clasificación (filas de aire = Fighter/Fighter Bomber)'],
['26.6-d', '26.6', 'For an aircraft barrage, the single occupied hex closest to the hex into which the SR finally lands becomes its impact area', 'D', 'R4:26.6-d (hex ocupado más cercano, distancia hexagonal del oráculo)'],
['26.6-e', '26.6', '"Occupied" is any hex containing at least one unit or Sighting marker (friendly or enemy)', 'D', 'R4:26.6-d (ocupación = unidad en el mapa o Sighting, de cualquier bando; fortificaciones/Command no cuentan)'],
['26.6-f', '26.6', 'If more than one such hex is equidistant, the barraging player chooses which will be affected', 'E', 'R4:26.6-f (con empate el motor debe ofrecer la elección al jugador: ventana airImpact; el hex impactado está entre los empatados)'],
['26.6-g', '26.6', 'Repeat steps 3 through 5 until all such pieces -- both enemy and friendly -- have either been missed or hit by the barrage', 'D', 'R4:26.6-a'],
['26.6-h', '26.6', 'EXCEPTION: do not attack the two squads resulting from a platoon being eliminated by that same barrage', 'D', 'R4:26.6-h (las escuadras creadas durante el barrage no reciben tirada)'],
['26.6-i', '26.6', '"They\'ve suffered enough."', 'X', 'ánimo'],
// ---------------- 30 General rules: secuencia de una orden
['30-a', '30', 'To give an order a player must have the Initiative: the marker on their side of the "0" space, or in the "0" space when they possess the Fate card', 'D', 'R4:30-a (quien da la orden es el titular de la iniciativa)'],
['30-b', '30', '1) Remove any one order cube from the Order Matrix', 'D', 'R4:30-b (matrix[row] baja 1 y existía el cubo)'],
['30-c', '30', '2) Move the Initiative marker a number of spaces towards their opponent equal to the number in the box from which the cube was taken', 'D', 'R4:30-c (init = init -/+ fila, con tope en el 20 rival)'],
['30-d', '30', '3) Choose to perform the order listed directly to the left/right of the box (depending on nationality) or any order listed below it', 'D', 'R4:30-d (Order Matrix transcrita del Track Display: sólo se ofrecen/aceptan esas órdenes)'],
['30-e', '30', '4) Activate units if appropriate for the order; activated units may deploy or muster; they may then Abandon', 'D', 'R4:30-e (preparación: activate, deploy/muster, abandon antes de begin; después de begin ya no)'],
['30-f', '30', '5) Perform the chosen order or choose to do nothing ("pass")', 'E', 'R4:30-f (siempre se ofrece endOrder en la preparación: pasar sin coste adicional)'],
['30-g', '30', 'Opponent may use Return Fire/Op Fire if appropriate [34.3 & 35.6]. Unactivate units as they complete their activities', 'D', 'R4:30.3-a (R5/R6: los disparos reactivos; aquí: unactivate)'],
['30-h', '30', '6) Opponent removes any Spent markers from their units', 'D', 'R4:30-h (al terminar la orden ninguna unidad conserva Spent)'],
['30-i', '30', '7) Check for possible end of turn [21.12]', 'D', 'R2:21.12 (+R4:30-i: la orden que retira el último cubo desemboca en fin de turno)'],
['30-j', '30', 'An announced order must be performed in its entirety before the next order can be given (by either player)', 'D', 'R4:30-j (mientras hay orden en curso no se ofrece giveOrder a nadie)'],
['30-k', '30', 'Available Command may be placed on the map by either or both players at any time during the above sequence', 'E', 'R4:30-k (placeCommand se ofrece en preparación y en la ejecución, a ambos bandos mientras haya Command disponible)'],
// ---------------- 30.1 Activación
['30.1-a', '30.1', 'For orders involving unit participation, units are activated for that order', 'D', 'R4:30.1-a (activate sólo de unidades propias en el mapa; el orden Support/Asset/Sniper-then-Asset no activa)'],
['30.1-b', '30.1', 'a) freely activate any number of friendly units currently under Mission Command [4.31]', 'D', 'R4:30.1-b (coste 0 bajo Mission)'],
['30.1-c', '30.1', 'b) activate any number of friendly units under Tactical Command, losing 1 Initiative for each', 'D', 'R4:30.1-b (coste 1 bajo Tactical)'],
['30.1-d', '30.1', 'c) activate any number of friendly units currently Out of Command, losing 2 Initiative for each', 'D', 'R4:30.1-b (coste 2 fuera de mando)'],
['30.1-e', '30.1', "A unit can't be activated if it would cause the Initiative marker to move beyond the opponent's 20 space", 'D', 'R4:30.1-e (no se ofrece/acepta activar si init+coste supera el 20 rival)'],
['30.1-f', '30.1', 'Activated units are identified by flipping them to their reverse side (with the white stripe)', 'D', 'R4:30.1-f (u.activated <=> está en la lista de la orden en curso; ninguna activada fuera de orden)'],
['30.1-g', '30.1', 'A unit can be activated for multiple orders each turn', 'D', 'R4:30.1-g (sin restricción por turno; dirigido: misma unidad en dos órdenes del mismo turno)'],
['30.1-h', '30.1', 'Orders not involving unit participation (Support, Asset) activate nothing', 'D', 'R4:30.1-a'],
// ---------------- 30.2 Deploy / Muster
['30.21-a', '30.21', 'As a friendly platoon is activated for an order -- before it or any other activated units begin their activities, including Abandonment -- it may "deploy" into three like squads', 'D', 'R4:30.21-a (deployPlatoon sólo en preparación, antes de begin y antes de abandonar)'],
['30.21-b', '30.21', 'A platoon must be under Mission Command or Tactical Command to deploy (Out of Command units can\'t deploy)', 'D', 'R4:30.21-b'],
['30.21-c', '30.21', '1) remove it from the map, placing it back into the countermix; 2) retrieve up to three squads with the same name and place them into the hex from which the platoon was taken (each with the same fire arc, if applicable)', 'D', 'R4:30.21-c (3 escuadras de la misma clave, mismo hex y facing; el pelotón desaparece)'],
['30.21-d', '30.21', 'if the platoon had a hit marker, place it on one of the three squads; the other two deploy fresh', 'D', 'R4:30.21-d (exactamente una escuadra hereda el hit marker; las otras dos frescas)'],
['30.21-e', '30.21', 'The resulting squads are still considered activated for the order in which the parent platoon was activated', 'D', 'R4:30.21-e (escuadras activadas y en la lista de la orden)'],
['30.21-f', '30.21', '(lectura) Deploying costs no extra Initiative', 'D', 'R4:30.21-e (sin evento initiative)'],
['30.22-a', '30.22', 'As friendly squads are activated for an order -- before they or any other activated units begin their activities -- they may "muster" into a platoon', 'D', 'R4:30.22-a (muster sólo en preparación y antes de abandonar)'],
['30.22-b', '30.22', 'It takes three squads to muster and all three must: be under Mission or Tactical Command; share the same hex; have the same name; be fresh', 'D', 'R4:30.22-b (muster sólo con 3 activadas, mismo hex/nombre, frescas, no OOC)'],
['30.22-c', '30.22', '1) remove them from the map; 2) retrieve a platoon with the same name and place it into the hex from which the squads were taken (same fire arc as any of those squads, if applicable)', 'D', 'R4:30.22-c (pelotón del mismo nombre en el hex; facing de una de las escuadras)'],
['30.22-d', '30.22', 'The resulting platoon is still considered activated for the order in which the three squads were activated', 'D', 'R4:30.22-c (pelotón activado y en la lista; escuadras retiradas)'],
['30.22-e', '30.22', '(lectura) Muster/Deploy are optional: every legal activated group is offered but never forced', 'E', 'R4:30.22-e (begin/endOrder siempre disponibles junto a deploy/muster)'],
// ---------------- 30.3 Unactivation
['30.3-a', '30.3', 'As each activated unit finishes its allowed activity(s) -- or declines to do so -- flip the unit back to its unactivated side (after any Return Fire or Op Fire by the inactive player)', 'D', 'R4:30.3-a (doneUnit/hecho: la unidad deja de estar activada; no antes de resolver las reacciones)'],
['30.3-b', '30.3', 'Once all activated units have been unactivated, the order ends', 'D', 'R4:30.3-b (al terminar la orden ninguna unidad queda activada; orden en curso = null)'],
['30.3-c', '30.3', 'The various orders are described in detail on the following pages in alphabetical order', 'X', 'organización'],
// ---------------- 31 Advance
['31.1-a', '31.1', 'When this order is given, the player activates one or more friendly units [30.1]', 'D', 'R4:30.1-a'],
['31.1-b', '31.1', 'An infantry unit activated to Advance can enter a hex adjacent to the one it currently occupies, where it must stop', 'D', 'R4:31.1-b (advance de infantería: destino adyacente; la unidad queda hecha: sin segundo avance)'],
['31.1-c', '31.1', 'A gun or vehicle can only advance into the hex directly in front or directly behind it, as defined by its fire arc (the hex in the center of its front arc or of its flank arc)', 'D', 'R4:31.1-c (destino = hex de enfrente o detrás del facing resultante)'],
['31.1-d', '31.1', 'Advancing guns and vehicles may freely change their fire arc either before or after advancing into a new hex; never both', 'D', 'R4:31.1-d (facing final: cualquiera si el hex está en el eje del facing inicial; si no, el del eje del movimiento: sólo un cambio)'],
['31.1-e', '31.1', 'Activated guns/vehicles may also freely change their fire arc without leaving their hex', 'E', 'R4:31.1-e (se ofrece advance sin destino con cualquier facing)'],
['31.1-f', '31.1', 'Friendly Command markers may accompany advancing units', 'E', 'R4:31.1-f (se ofrece llevar los Command del hex; si lo llevan, terminan en el destino)'],
['31.1-g', '31.1', "A unit's speed as well as terrain move costs are ignored during an Advance, though impassable terrain still cannot be entered or crossed", 'D', 'R4:31.1-g (advance no gasta MP; sólo se rechaza lo impasable)'],
['31.1-h', '31.1', 'You only get to go one hex but you are immune to fire attacks (no Return Fire or Op Fire during Advance)', 'D', 'R4:31.1-h (ninguna ventana returnFire/opFire ni disparo reactivo durante una orden Advance)'],
['31.1-i', '31.1', 'Hit Units -- units affected by a hit marker with a circled M can\'t advance', 'D', 'R4:31.1-i (ningún advance de unidad con hit marker M; excepción 30.21: puede activarse para desplegar)'],
['31.2-a', '31.2', 'An advancing infantry unit (only) may enter or exit an enemy-occupied hex', 'E', 'R4:31.2-a (se ofrece entrar/salir de un hex enemigo a la infantería)'],
['31.2-b', '31.2', 'Activated guns and vehicles are prohibited from entering or exiting melee during an Advance order', 'D', 'R4:31.2-b (ningún advance de cañón/vehículo a/desde un hex con enemigos)'],
// ---------------- 32 Assault
['32.1-a', '32.1', 'When this order is given, the player activates one or more friendly units [30.1]', 'D', 'R4:30.1-a'],
['32.1-b', '32.1', 'Activated units can then expend MPs exactly as if they were activated for a Move order [35], with two exceptions', 'D', 'R4:32.1-b (coste de cada move en Assault = el de Move: R3:24.2-c; MP restantes coherentes)'],
['32.1-c', '32.1', 'Units activated for Assault have their printed Speed halved, and thus only half as many MPs to spend. Half means half -- no rounding', 'D', 'R4:32.1-c (MP al activar = velocidad/2 exacta, sin redondeo; Move: velocidad completa)'],
['32.1-d', '32.1', 'An assaulting unit may spend 1 MP to make a fire attack [34]', 'D', 'R4:32.1-d (cada disparo de Assault gasta exactamente 1 MP)'],
['32.1-e', '32.1', 'This MP expenditure may only be made once by each activated unit', 'D', 'R4:32.1-e (ninguna unidad dispara dos veces en la misma orden de Assault)'],
['32.1-f', '32.1', 'but may be done before, during, after, or instead of that unit spending its other available MPs to move', 'E', 'R4:32.1-f (el disparo se ofrece antes de mover, entre movimientos y después, mientras quede 1 MP)'],
['32.1-g', '32.1', 'Assaulting units suffer -1D when direct firing (that is, they are not in melee)', 'D', 'R4:32.1-g (dirigido pareado Fire/Assault: el dado baja un escalón; en melé no)'],
['32.1-h', '32.1', 'this shot is an MP expenditure so the opponent is allowed multiple Op Fires in reaction to it [35.6], not a lone Return Fire [34.3]', 'D', 'R4:32.1-h (tras el disparo de Assault la ventana es opFire, nunca returnFire)'],
['32.1-i', '32.1', 'Example: infantry with printed speed 6 could traverse three open ground hexes; or two open hexes then fire; or enter 1 open hex, fire, then enter another; etc.', 'D', 'R4:32.1-i (dirigido: el ejemplo)'],
['32.1-j', '32.1', 'Each activated unit may: a) just move; b) fire then move; c) move then fire then continue moving; d) move then fire; e) just fire', 'E', 'R4:32.1-f (a-e ofrecidas)'],
['32.2-a', '32.2', 'An assaulting vehicle unit (only) may enter and/or exit an enemy-occupied hex', 'E', 'R4:32.2-a (se ofrece a vehículos)'],
['32.2-b', '32.2', 'Activated guns and infantry are prohibited from entering or exiting melee during an Assault order', 'D', 'R4:32.2-b (ningún move de cañón/infantería hacia o desde un hex con enemigos en Assault)'],
['32.3-a', '32.3', 'After each MP expenditure by the active player (including assault fire) the inactive player can perform any number of Op Fire attacks against the unit/hex in which the expenditure was made [35.6]', 'D', 'R4:32.3-a (tras cada gasto de MP en Assault la ventana es opFire sobre ese hex, no returnFire)'],
];
module.exports = { CLS, C };
if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const out = ['# Cláusulas del bloque R4 — rulebook.txt 1798-2157 (24.103 Column Removal, 26 Barrage, 30 General Rules, 31 Advance, 32 Assault)', '',
    'Generado por `node audit/oracle/clauses/R4.src.js` (fuente: R4.src.js). Clases: DINAMICA=check en cada paso; SETUP=init/estático; FIN=end; ELECCION-JUGADOR=se comprueba que se OFRECE la opción o que lo hecho está en rango; FLAVOR=sin efecto; LIMITE=no verificable con las fuentes (en `limits.json` + versión `-WEAK`).',
    'Texto base: rulebook.txt 1798-2157; la Barrage Table y el Accuracy Grid (imagen FF-29_Barrage.jpg del módulo VASSAL) y el Order Matrix (FF-29_Track.jpg) se transcriben a mano en `checks/R4.js` (no se importa engine/tables.js); Playbook 42.91/43.x para el cover contra barrage.',
    '', '| ID | Regla | Cita | Clase | Dónde se comprueba |', '|---|---|---|---|---|'];
  const count = {}; const ids = new Set();
  for (const [id, ref, q, c, w] of C) { if (ids.has(id)) throw new Error('ID duplicado ' + id); ids.add(id); count[CLS[c]] = (count[CLS[c]] || 0) + 1; out.push(`| ${id} | ${ref} | ${q.replace(/\|/g, '/')} | ${CLS[c]} | ${w.replace(/\|/g, '/')} |`); }
  out.push('', `Total: ${C.length} frases. ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(', '));
  fs.writeFileSync(path.join(__dirname, 'R4.md'), out.join('\n') + '\n');
  const rd = (f) => (fs.existsSync(path.join(__dirname, '..', f)) ? fs.readFileSync(path.join(__dirname, '..', f), 'utf8') : '');
  const chk = rd('checks/R4.js') + rd('directed/R4.js');
  const lim = fs.existsSync(path.join(__dirname, '..', 'limits.json')) ? JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'limits.json'), 'utf8')).filter((l) => l.bloque === 'R4').map((l) => l.id) : [];
  const miss = [];
  for (const [id, , , c] of C) {
    if (['D', 'S', 'F', 'E'].includes(c) && !chk.includes("'" + id + "'")) miss.push('SIN CHECK ' + id);
    if (c === 'L' && !lim.includes(id)) miss.push('SIN limits.json ' + id);
    if (c === 'L' && !chk.includes("'" + id + "-WEAK'")) miss.push('SIN WEAK ' + id);
  }
  console.log(`R4.md: ${C.length} frases; ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(' '));
  if (miss.length) { console.log(miss.join('\n')); process.exitCode = 1; }
}
