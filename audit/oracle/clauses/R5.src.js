'use strict';
// Fuente de las cláusulas del bloque R5 (rulebook.txt 2157-2560: 33 Asset, 34 Fire: 34.1 fuego directo, 34.2 melé, 34.3 Return Fire).
// `node audit/oracle/clauses/R5.src.js` regenera R5.md y valida que cada ID D/S/F/E tiene check (grep en checks/R5.js, directed/R5.js) y que cada L está en limits.json con su -WEAK.
// Texto base: rulebook.txt 2157-2475 + Melee Tables (imagen FF-29_Melee.jpg del módulo VASSAL, © 2019) + Player Aid (FF-29_PlayAid.jpg: dados de fuego directo, arcos, Return/Op Fire) + diagrama Fire Arcs (rulebook p.7, 3.4).
// Clases: D=DINAMICA S=SETUP F=FIN E=ELECCION-JUGADOR X=FLAVOR L=LIMITE
const CLS = { D: 'DINAMICA', S: 'SETUP', F: 'FIN', E: 'ELECCION-JUGADOR', X: 'FLAVOR', L: 'LIMITE' };
const C = [
// ---------------- 33 Asset
['33-a', '33', 'When this order is given, the active player may play up to one Asset order from their hand', 'D', 'R5:33-a (como mucho un playAsset por orden Asset; tras jugarlo no se ofrece otro)'],
['33-b', '33', 'If the player has no cards in hand, this order is forfeit (though the Initiative cost is still paid)', 'D', 'R5:33-b (mano vacía: coste pagado y ninguna jugada de activo ofrecida; dirigido D6)'],
['33-c', '33', 'Place any played Asset card face up atop that player\'s discard pile', 'D', 'R5:33-c (la carta jugada sale de la mano y queda encima de los descartes; orientación coherente en toda la partida)'],
['33-d', '33', 'See this game\'s Playbook for specific assets and their effects', 'X', 'remisión (Playbook 45: P3)'],
// ---------------- 34 Fire (introducción)
['34-a', '34', 'When this order is given, the player activates one or more friendly units [30.1]', 'D', 'R5:34-a (el tirador es una unidad propia activada en la orden Fire)'],
['34-b', '34', 'Each activated unit can then perform one fire attack, either "direct" if there are no enemy units within its hex or "melee" if at least one enemy unit occupies its hex', 'D', 'R5:34-b (un ataque por unidad y orden; fuego directo sólo sin enemigos en el hex; melé sólo con enemigos)'],
['34-c', '34', 'Hit Units—Units affected by a hit marker with a circled F can\'t fire', 'D', 'R5:34-c (ningún fire/melee de unidad con hit F; no se ofrece; dirigido D7)'],
// ---------------- 34.1 fuego directo
['34.1-a', '34.1', 'Each unit activated to fire—and not in melee [34.2]—may take one shot at any hex within both its range and LOS', 'D', 'R5:34.1-a (rango, LOS y ofrecer todo disparo seguro: muestreo)'],
['34.1-b', '34.1', 'after which it becomes unactivated (but see 34.3 Return Fire)', 'D', 'R5:34.1-b (tras el disparo la unidad de una orden Fire queda hecha)'],
['34.1-c', '34.1', 'Units—friendly or enemy—in intervening hexes are not affected by any fire attack passing through their hex', 'D', 'R5:34.1-c (sólo defienden/se ven afectadas las piezas del hex objetivo)'],
['34.1-d', '34.1', 'To conduct a direct fire attack, perform the following steps in the order shown: 1) Ammo Type 2) Targeting 3) Attack Dice 4) Attack Total 5) Defense Totals 6) Hit Results', 'D', 'R5:34.1-d (pivote antes de la tirada; defensas después de la tirada de ataque)'],
['34.1-f', '34.1', '(lectura) "any hex within both its range and LOS" is read as any hex holding at least one valid enemy defender for the chosen ammo (a shot at an empty hex can have no effect; the Smoke special action [44.5] may target empty hexes)', 'L', 'limits.json 34.1-f; R5:34.1-f-WEAK'],
['34.1-e', '34.1', 'Each step is explained in detail below (as well as on the Player Aid card for ease of reference during play)', 'X', 'remisión'],
['34.11-a', '34.11', 'Select one unit to fire. If a unit only has HE FP or only has AP FP, that FP must be chosen for the attack', 'D', 'R5:34.11-a (el FP usado existe en la cara activa de la unidad)'],
['34.11-b', '34.11', 'For those units having both types of FP, however, the owning player must verbally choose either one or the other for the current fire attack', 'E', 'R5:34.11-b (con ambos FP y defensores válidos para cada uno se ofrecen las dos municiones: muestreo)'],
['34.11-c', '34.11', 'That same unit can use the same or different FP later on—earlier fire attacks do not "lock in" a unit\'s mode of fire for subsequent shots', 'E', 'R5:34.11-c (la oferta de munición no depende de disparos anteriores; dirigido D2)'],
['34.12-a', '34.12', 'Determine the range to the intended target hex by counting the number of hexes from the firing unit to that hex—including the target hex but excluding the firing piece\'s hex', 'D', 'R5:34.12-a (rango del evento = distancia en hexes contada por el oráculo)'],
['34.12-b', '34.12', 'If this range is greater than three times the printed range on the firing unit\'s chosen mode of FP (AP or HE), the shot cannot even be attempted', 'D', 'R5:34.12-b (rango <= 3x alcance impreso del FP elegido; 7.A: alcance impreso 1)'],
['34.12-c', '34.12', 'Direct fire attacks at up to double and triple a unit\'s printed range are allowed but will be penalized in a later step', 'D', 'R5:34.12-b + 34.13-d/e'],
['34.121-a', '34.121', 'When targeting, a gun or vehicle with a strict fire arc must now be pivoted within its hex, if necessary, in order to bring the target within its front fire arc [3.4]', 'D', 'R5:34.121-a (arco estricto y objetivo en el flanco: pivote obligatorio; arcos por la cuña de 120 grados del diagrama 3.4; dirigido D8 exhaustivo)'],
['34.121-b', '34.121', 'Guns and vehicles with loose fire arcs may be pivoted at this time, at their owner\'s discretion, if doing so would bring the target hex into their front fire arc', 'E', 'R5:34.121-b (arco suelto: se ofrecen ambos, con y sin pivote; dirigido D8)'],
['34.121-c', '34.121', 'A targeting pivot cannot be made if the firing unit has a hit marker with a circled M', 'D', 'R5:34.121-c (ningún pivote de targeting con hit M; dirigido D8)'],
['34.121-d', '34.121', 'you can perform a targeting pivot only if: (1) the target hex is currently in the firing unit\'s flank arc; and (2) the pivot brings that hex into the firing unit\'s front arc', 'D', 'R5:34.121-d (pivote sólo con el objetivo en el flanco y el nuevo facing lo deja en el frente)'],
['34.121-e', '34.121', '(lectura) The text does not say how many hexsides the targeting pivot may turn; any facing that brings the hex into the front arc is read as allowed, the engine choosing the smallest turn', 'L', 'limits.json 34.121-e; R5:34.121-e-WEAK'],
['34.13-a', '34.13', 'Each direct fire attack begins with a default 2d10', 'D', 'R5:34.13-a (dado esperado = escalera desde 2d10)'],
['34.13-b', '34.13', 'However, the die size may increase or decrease (auto miss) 2d6 2d8 2d10 2d12 2d20 based on the following conditions', 'D', 'R5:34.13-b (el tamaño del evento es un peldaño de la escalera 6/8/10/12/20)'],
['34.13-c', '34.13', '-1D if the firing unit is currently activated for an Assault order', 'D', 'R5:34.13-c (mode assault)'],
['34.13-d', '34.13', '-1D if the unit is firing at greater than its printed range but less than or equal to twice that range ("long" range)', 'D', 'R5:34.13-d'],
['34.13-e', '34.13', '-2D if the unit is firing at more than double its printed range but less than or equal to three times that range ("extreme" range)', 'D', 'R5:34.13-e'],
['34.13-f', '34.13', '+1D if the unit is firing into an adjacent hex ("short" range)', 'D', 'R5:34.13-f'],
['34.13-g', '34.13', '-2D if the firing unit is a gun or vehicle that, during targeting, pivoted in order to bring the target hex within its front fire arc', 'D', 'R5:34.13-g'],
['34.13-h', '34.13', '-1D if the firing unit is a gun or vehicle with a loose fire arc (only) that is firing into a hex within its flank fire arc', 'D', 'R5:34.13-h'],
['34.13-i', '34.13', '-1D if the firing unit is using AP while Op Firing [35.6]', 'D', 'R5:34.13-i'],
['34.13-j', '34.13', 'The above modifiers are shown in table form on the Player Aid for ease of reference during play', 'X', 'remisión (el Player Aid coincide: DIRECT FIRE = 2d10, -1D Assault, -1D long, -2D extreme, +1D short, -2D flank pivot, -1D loose flank, -1D AP Op Fire)'],
['34.13-k', '34.13', 'Multiple modifiers are cumulative', 'D', 'R5:34.13-k (suma de todos los modificadores; dirigido D2)'],
['34.13-l', '34.13', 'If the net modifier to the attack dice is greater than -2D—that is, it would be less than 2d6—the attack is immediately ended with no effect (though any targeting pivot contributing to the auto miss does still occur)', 'D', 'R5:34.13-l (neto < -2D: sin dados, miss, pivote hecho; dirigido D2)'],
['34.13-m', '34.13', 'Example: ... the gun still performed its free targeting pivot ... if the gun was conducting Return Fire or Op Fire it would not become spent because no attack dice were actually rolled', 'D', 'R5:34.13-m (auto miss en Return Fire: sin Spent; dirigido D2)'],
['34.13-n', '34.13', '(lectura) "each game\'s Playbook may include additional modifiers": Bazooka/RPzB +1D, APCR/HEAT FP, LMG +1 range, concealed guns (no hindrance, no Spent) are Playbook 44/45 rules verified in P2/P3/S', 'L', 'limits.json 34.13-n; R5:34.13-n-WEAK'],
['34.14-a', '34.14', 'Once the attack dice have been finalized, the player needs to determine the shot\'s hindrance value before making their attack roll', 'D', 'R5:34.141-a..d (hindrance del evento dentro de cotas)'],
['34.141-a', '34.141', 'Every direct fire attack begins with a default hindrance of 1', 'D', 'R5:34.141-a'],
['34.141-b', '34.141', 'if the fire attack passes through an intervening hex containing hindering terrain at the same level [24.54], the default hindrance will be raised to that of the hindering terrain', 'D', 'R5:34.141-b (cota inferior del terreno; la LOS la verifica R2:23)'],
['34.141-c', '34.141', 'Alternately, if the fire attack enters, leaves or passes through a hex containing a Smoke marker, the default hindrance is raised to that listed on the marker', 'D', 'R5:34.141-c (cota inferior del Smoke; dirigido D3)'],
['34.141-d', '34.141', 'Multiple hindrances are not cumulative: only the single largest hindrance affecting the fire attack is used', 'D', 'R5:34.141-d (cota superior = el mayor posible, no la suma)'],
['34.142-a', '34.142', 'Once the hindrance has been determined, the firing player rolls the two attack dice', 'D', 'R5:34.142-a (dos enteros 1..tamaño; uniformidad en fin)'],
['34.142-b', '34.142', 'If either or both dice result in a number that is less than or equal to the hindrance, the shot misses and the attack is immediately ended with no effect on the targeted hex', 'D', 'R5:34.142-b (miss == algún dado <= hindrance; sin defensas ni cambios)'],
['34.142-c', '34.142', 'If the shot does not miss, the player adds the sum of the two attack dice to the FP of the firing unit (possibly modified by elevation—see 24.56): this total becomes the "Attack Total"', 'D', 'R5:34.142-c (AT = dados + FP; FP = impreso +- elevación 24.56 +- acciones especiales de Playbook 44)'],
['34.15-a', '34.15', 'HE—If the fire attack was designated as HE, both players must make Fire Defense rolls—one at a time, active player first—for each of their Sighting markers and all of their units with morale in the targeted hex', 'D', 'R5:34.15-a (conjunto exacto de defensores HE y orden: activo primero)'],
['34.15-b', '34.15', 'Units having no morale stat are unaffected by HE direct fire attacks', 'D', 'R5:34.15-a/b (unidades sin moral no defienden)'],
['34.15-c', '34.15', 'AP—If the fire attack was designated as AP, both players must make Fire Defense rolls ... for all of their units with armor in the targeted hex. Sighting Markers and units having no armor stat are unaffected by AP direct fire attacks', 'D', 'R5:34.15-c (conjunto exacto de defensores AP)'],
['34.15-d', '34.15', 'All Fire Defense rolls for one attack must be made before the next attack is announced, even if that same hex will be shot at again', 'D', 'R5:34.15-d (todas las defensas del ataque dentro de la misma acción, antes de cualquier otro ataque)'],
['34.15-e', '34.15', 'An affected unit\'s defense plus its cover [24.3] is added to a Fire Defense roll of 2d10 in order to arrive at a "Defense Total"', 'D', 'R5:34.15-e (DT = 2d10 + defensa + cover; el cover exacto: R3:24.3)'],
['34.15-f', '34.15', 'a) If the Defense Total is greater than or equal to the Attack Total, the unit is unaffected', 'D', 'R5:34.15-f'],
['34.15-g', '34.15', 'The mantra "the last die wins a tie" works for all types of attacks', 'X', 'recordatorio de 34.15-f (empate = el defensor gana)'],
['34.15-h', '34.15', 'b) If the Defense Total is less than the Attack Total, the unit is hit', 'D', 'R5:34.15-h'],
['34.15-i', '34.15', 'For defending units with subscripted defense factors, make sure the correct defense stat is being used based on whether the shot emanated from a hex in their front or flank fire arc', 'D', 'R5:34.15-i (defensa de frente/flanco según el arco del defensor desde el hex del tirador)'],
['34.16-a', '34.16', 'If a fresh unit is hit—either squad or platoon—draw a hit marker at random from the draw cup and place it on the unit', 'D', 'R5:34.16-a (la unidad fresca golpeada recibe un marcador que sale del cup)'],
['34.16-f', '34.16', '(lectura) "draw a hit marker at random from the draw cup": a single random draw cannot be verified', 'L', 'limits.json 34.16-f; R5:34.16-f-WEAK'],
['34.16-b', '34.16', 'If a squad with a hit marker is hit again, eliminate it. Place its hit marker back into the draw cup', 'D', 'R5:34.16-b (eliminada; conservación del cup: 78 marcadores)'],
['34.16-c', '34.16', 'If a platoon with a hit marker is hit again, eliminate it [3.31]', 'D', 'R5:34.16-c (pelotón eliminado y sustituido por dos escuadras)'],
['34.16-d', '34.16', 'And remember, the newly placed squads need NOT make Fire Defense rolls of their own', 'D', 'R5:34.15-a (las escuadras nuevas no están en el conjunto de defensores; dirigido D3)'],
['34.16-e', '34.16', 'If a Sighting marker is hit, reveal it [6.4]', 'D', 'R5:34.16-e'],
// ---------------- 34.2 melé
['34.2-a', '34.2', 'Whenever a unit would fire and there is at least one enemy unit within its hex, that unit must perform a melee fire attack (or just "melee") rather than a direct fire attack', 'D', 'R5:34.2-a (con un enemigo en el hex sólo se ofrece melee; nunca fire)'],
['34.2-b', '34.2', 'Melee differs from a direct fire attack in that firepower, defense, fire arcs, range and cover are all ignored, all while using a target number mechanic similar to that of a barrage', 'D', 'R5:34.21-f/34.22 (TN de tabla, sin FP/defensa/arco/rango/cover; dirigido D5: facing/FP/cover no cambian el TN)'],
['34.2-c', '34.2', 'To conduct a melee, perform the following steps in the order shown: 1) Targeting 2) Melee Dice 3) Melee Total 4) Hit Results', 'D', 'R5:34.21-b (elección de objetivo) -> 34.22 -> 34.232 -> 34.24'],
['34.2-d', '34.2', 'Each step is explained in detail below (as well as on the Melee Tables player aid card for ease of reference during play)', 'X', 'remisión'],
['34.21-a', '34.21', 'As opposed to direct fire which affects a whole hex, melee only ever affects a single unit', 'D', 'R5:34.21-a'],
['34.21-b', '34.21', 'When a melee is announced by the active player, the opposing player selects any one of their units in that hex to be the target of the attack', 'E', 'R5:34.21-b (ventana meleeTarget del oponente con todas las unidades enemigas del hex)'],
['34.21-c', '34.21', 'When a melee is announced by the inactive player (via Return Fire or Op Fire), only the last acting unit will be the target of the attack', 'D', 'R5:34.21-c'],
['34.21-d', '34.21', 'Here you can assume that the active player made their "choice" of which unit will be affected by any Op/Return Fire when they chose to move/shoot with a particular unit in the first place', 'X', 'aclaración de 34.21-c'],
['34.21-e', '34.21', 'In both cases, all other units within the hex will be unaffected by the attack', 'D', 'R5:34.21-e'],
['34.21-f', '34.21', 'Then, referencing their nationality\'s Melee Table, the firing player locates the name of the firing unit along the left hand side of the table and the name of the targeted unit along the top. Finally, locate the number within the grid at the intersection of these two names: this is the "target number" needed to hit that enemy unit', 'D', 'R5:34.21-f (TN = celda de mi transcripción de FF-29_Melee.jpg; init: comparación celda a celda con el motor; dirigido D1: todos los pares)'],
['34.21-g', '34.21', 'A dash ("-") instead of a number indicates no possibility of the attack inflicting harm on the targeted unit: the attack is immediately ended with no effect', 'D', 'R5:34.21-g (celda "-" -> sin dados, miss; dirigido D1 con el placeholder)'],
['34.T-GE', 'Melee Tables', 'German Table (12 columns x 16 rows incl. Mines and Jagdpanther)', 'D', 'R5:34.21-f (init + dirigido D1)'],
['34.T-US', 'Melee Tables', 'US Table (14 columns x 11 rows incl. Crocodile, Mines)', 'D', 'R5:34.21-f (init + dirigido D1)'],
['34.T-merge', 'Melee Tables', 'Merged cells (arrows) read as the same value in every spanned column', 'D', 'R5:init (celdas expandidas)'],
['34.T-mines', 'Melee Tables', 'Mines also use the melee procedure (row "Mines"; hindrance is NA to mine attacks)', 'D', 'R5:34.T-mines (evento mines: TN de la fila Mines, dados, impacto; dirigido D5)'],
['34.T-jagdpanther', 'Melee Tables', '(lectura) The Jagdpanther column of the US Table prints values only for vehicle rows; for infantry/gun rows nothing is printed', 'L', 'limits.json 34.T-jagdpanther; R5:34.T-jagdpanther-WEAK'],
['34.T-Mack', 'Melee Tables', '(lectura) US Mack Truck has no row/column in the Melee Tables', 'L', 'limits.json 34.T-Mack; R5:34.T-Mack-WEAK'],
['34.T-AAJeep', 'Melee Tables', '(lectura) US AA Jeep has no row/column in the Melee Tables', 'L', 'limits.json 34.T-AAJeep; R5:34.T-AAJeep-WEAK'],
['34.T-Recon', 'Melee Tables', '(lectura) US Recon has no row/column in the Melee Tables', 'L', 'limits.json 34.T-Recon; R5:34.T-Recon-WEAK'],
['34.T-GEVeteran', 'Melee Tables', '(lectura) German Veteran has no row/column in the German Table (only Crew, MG, Conscripts, Rifle/Volks, Para)', 'L', 'limits.json 34.T-GEVeteran; R5:34.T-GEVeteran-WEAK'],
['34.T-Wespe', 'Melee Tables', '(lectura) German Wespe has no row/column in the Melee Tables (Marder II chassis)', 'L', 'limits.json 34.T-Wespe; R5:34.T-Wespe-WEAK'],
['34.22-a', '34.22', 'Each melee begins with a default 2d10 attack dice. However, the die size may increase or decrease (auto miss) 2d6 2d8 2d10 2d12 2d20 based on the following conditions', 'D', 'R5:34.22-a (escalera desde 2d10)'],
['34.22-b', '34.22', '+1D if the firing unit is platoon-sized', 'D', 'R5:34.22-b'],
['34.22-c', '34.22', '+1D if the targeted unit is a vehicle In Column', 'D', 'R5:34.22-c'],
['34.22-d', '34.22', '-1D if the firing unit is a vehicle In Column', 'D', 'R5:34.22-d'],
['34.22-e', '34.22', '-1D if the targeted unit is inside a beneficial fortification', 'D', 'R5:34.22-e (Entrenchments, Pillbox, Bunker)'],
['34.22-f', '34.22', 'Multiple modifiers are cumulative. If the net modifier to the attack dice is greater than -2D—that is, it would be less than 2d6—the attack is immediately ended with no effect', 'D', 'R5:34.22-f (suma; neto < -2D: sin dados)'],
['34.231-a', '34.231', 'Every melee begins with a default hindrance of 1. If the melee hex contains a Smoke marker, the default hindrance is raised to that listed on the marker', 'D', 'R5:34.231-a (hindrance = max(1, Smoke del hex))'],
['34.231-b', '34.231', 'Terrain hindrance is ignored in melee', 'D', 'R5:34.231-b'],
['34.232-a', '34.232', 'Once the hindrance has been determined, the firing player rolls the two attack dice', 'D', 'R5:34.232-a'],
['34.232-b', '34.232', 'If either or both dice result in a number that is less than or equal to the hindrance, the shot misses and the attack is immediately ended with no effect on the targeted unit', 'D', 'R5:34.232-b'],
['34.232-c', '34.232', 'If the shot does not miss, the player sums the two attack dice: if the total is less than the target number, the unit is unaffected; if the total is greater than or equal to the target number, the unit is hit', 'D', 'R5:34.232-c'],
['34.24-a', '34.24', 'a) If a fresh unit is hit—either squad or platoon—draw a hit marker at random from the draw cup and place it on the unit', 'D', 'R5:34.24-a'],
['34.24-b', '34.24', 'b) If a squad with a hit marker is hit again, eliminate it. Place its hit marker back into the draw cup', 'D', 'R5:34.24-b'],
['34.24-c', '34.24', 'c) If a platoon with a hit marker is hit again, eliminate it [3.31]', 'D', 'R5:34.24-c'],
// ---------------- 34.3 Return Fire
['34.3-a', '34.3', 'During an enemy Fire order (only), immediately after the active player concludes a fire attack with an activated unit, the inactive player has the option of making a single reactive fire attack against that acting unit\'s hex. This reactive attack is termed "Return Fire"', 'D', 'R5:34.3-a (ventana sólo en orden Fire enemiga; se ofrece a unidades elegibles; muestreo y dirigido D4)'],
['34.3-b', '34.3', 'Only unspent units belonging to the inactive player may Return Fire [34.33]', 'D', 'R5:34.3-b (bando inactivo, unidad no activada y no spent)'],
['34.31-a', '34.31', 'At the conclusion of every Fire order attack by the active player—whether successful or not—they should pause for a moment so as to give the inactive player a short time in which to decide whether to announce a Return Fire attack against that unit', 'D', 'R5:34.31-a (tras CADA ataque, también fallado, se abre la ventana si hay quien pueda; dirigido D4)'],
['34.31-b', '34.31', 'If so, the inactive player should announce a temporary halt to the Fire order so that they can make one fire attack against that unit (and its hex, if the Return Fire will be direct fire) with one of their own units that is not yet spent [34.33]', 'D', 'R5:34.31-b (objetivo = hex del actor; el ataque de Return Fire se registra como modo return)'],
['34.31-c', '34.31', 'This Return Fire attack must use AP if the activated unit being reacted to is armored, HE if it has a morale (inactive player\'s choice if both apply)', 'D', 'R5:34.31-c (munición según armadura/moral del actor; dirigido D4)'],
['34.32-pre', '34.32', 'Units performing Return Fire follow all normal rules for a direct or melee fire attack [34.1 & 34.2] as appropriate, with several important exceptions', 'D', 'R5:34.1-*/34.2-* se aplican también a los eventos de modo return'],
['34.32-a', '34.32', 'Each Return Fire attack costs the inactive player 2 Initiative if that firing unit is Out of Command or 1 Initiative if under Tactical Command (those under Mission Command fire for free). A unit cannot make a Return Fire attack if the cost to do so would cause the Initiative marker to move beyond the opponent\'s "20" space. Return Fire can be performed even when the Initiative marker is on the opponent\'s side of the Initiative Track', 'D', 'R5:34.32-a (coste 2/1/0; no se ofrece si supera el 20 rival; sin restricción por el lado de la pista; dirigido D4)'],
['34.32-b', '34.32', 'Unless and until they become spent [34.33], Return Firing units are not limited to only firing once and so remain eligible to fire at activated units for the entirety of that Fire order', 'D', 'R5:34.32-b (una unidad que ya respondió y no está spent sigue ofrecida en el siguiente ataque; dirigido D4)'],
['34.32-c', '34.32', 'No more than one Return Fire attack may be made vs each fire attack conducted by the active player', 'D', 'R5:34.32-c'],
['34.32-d', '34.32', 'A unit in a melee hex can\'t Return Fire at a unit outside its hex', 'D', 'R5:34.32-d (unidades con enemigo en su hex sólo responden en melé al actor de su hex; dirigido D4)'],
['34.33-a', '34.33', 'During Return Fire, the inactive player risks having their firing unit become "spent". A Return Firing unit becomes spent if either or both of the attack dice shows a number that is less than or equal to that unit\'s ROF. If this occurs, place a Spent marker on the unit at the conclusion of that Return Fire attack', 'D', 'R5:34.33-a (spent == algún dado <= ROF, con dados; sin dados no hay Spent)'],
['34.33-b', '34.33', 'Spent units are no longer eligible to perform Return Fire for the remainder of that Fire order', 'D', 'R5:34.33-b (ninguna opción de Return Fire de una unidad spent; dirigido D4)'],
['34.33-c', '34.33', 'When the active player announces their Fire order is finished, remove all Spent markers from the inactive player\'s units', 'D', 'R5:34.33-c'],
];
module.exports = { CLS, C };
if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const out = ['# Cláusulas del bloque R5 — rulebook.txt 2157-2560 (33 Asset, 34 Fire: fuego directo, melé, Return Fire)', '',
    'Generado por `node audit/oracle/clauses/R5.src.js` (fuente: R5.src.js). Clases: DINAMICA=check en cada paso; SETUP=init/estático; FIN=end; ELECCION-JUGADOR=se comprueba que se OFRECE la opción o que lo hecho está en rango; FLAVOR=sin efecto; LIMITE=no verificable con las fuentes (en `limits.json` + check `-WEAK`).',
    'Texto base: rulebook.txt 2157-2475; Melee Tables (imagen FF-29_Melee.jpg del módulo VASSAL), Player Aid (FF-29_PlayAid.jpg) y el diagrama Fire Arcs (rulebook p.7) se transcriben a mano en `checks/R5.js` (no se importa engine/tables.js salvo la comparación celda a celda en `init`).',
    '', '| ID | Regla | Cita | Clase | Dónde se comprueba |', '|---|---|---|---|---|'];
  const count = {}; const ids = new Set();
  for (const [id, ref, q, c, w] of C) { if (ids.has(id)) throw new Error('ID duplicado ' + id); ids.add(id); count[CLS[c]] = (count[CLS[c]] || 0) + 1; out.push(`| ${id} | ${ref} | ${q.replace(/\|/g, '/')} | ${CLS[c]} | ${w.replace(/\|/g, '/')} |`); }
  out.push('', `Total: ${C.length} frases. ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(', '));
  fs.writeFileSync(path.join(__dirname, 'R5.md'), out.join('\n') + '\n');
  const rd = (f) => (fs.existsSync(path.join(__dirname, '..', f)) ? fs.readFileSync(path.join(__dirname, '..', f), 'utf8') : '');
  const chk = rd('checks/R5.js') + rd('directed/R5.js');
  const lim = fs.existsSync(path.join(__dirname, '..', 'limits.json')) ? JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'limits.json'), 'utf8')).filter((l) => l.bloque === 'R5').map((l) => l.id) : [];
  const miss = [];
  for (const [id, , , c] of C) {
    if (['D', 'S', 'F', 'E'].includes(c) && !chk.includes("'" + id + "'")) miss.push('SIN CHECK ' + id);
    if (c === 'L' && !lim.includes(id)) miss.push('SIN limits.json ' + id);
    if (c === 'L' && !chk.includes("'" + id + "-WEAK'") && !chk.includes("'34.T-' + T.lim + '-WEAK'")) miss.push('SIN WEAK ' + id);
  }
  console.log(`R5.md: ${C.length} frases; ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(' '));
  if (miss.length) { console.log(miss.join('\n')); process.exitCode = 1; }
}
