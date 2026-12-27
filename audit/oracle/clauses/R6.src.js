'use strict';
// Fuente de las cláusulas del bloque R6 (rulebook.txt 2556-3357: 35 Move, 36 Rally, 37 Sniper, 38 Support, y el resto: Player Aid p.26 [Sighting Marker & Fortifications, Fire Arcs, Return/Op Fire],
// Terrain Chart p.27 [notas de movimiento y brechas] y Summary of Orders p.28).
// `node audit/oracle/clauses/R6.src.js` regenera R6.md y valida que cada ID D/S/F/E tiene check (grep en checks/R6.js, directed/R6.js) y que cada L está en limits.json con su -WEAK.
// Imágenes rasterizadas para contrastar el texto desordenado (2 columnas): rulebook.pdf p.23-28 (`pdftoppm -r 100 -f 26 -l 26`). Hoja de ayuda: Sighting card (Wire/Roadblock) leída de la p.26.
// Clases: D=DINAMICA S=SETUP F=FIN E=ELECCION-JUGADOR X=FLAVOR L=LIMITE
const CLS = { D: 'DINAMICA', S: 'SETUP', F: 'FIN', E: 'ELECCION-JUGADOR', X: 'FLAVOR', L: 'LIMITE' };
const C = [
// ---------------- 35 Move (introducción)
['35-a', '35', 'When this order is given, the player activates one or more friendly units [30.1]. Units that are activated to Move—or Assault [32]—can move from hex to hex across the map', 'D', 'R6:35-a (todo evento move/pivot es de una unidad propia activada en una orden Move/Assault, en fase act)'],
['35-b', '35', '... expending MPs in each new hex they enter', 'D', 'R6:35-b (cada hex nuevo gasta MP: mp_final = mp - coste del evento)'],
['35-c', '35', 'Activated units can also spend MPs to pivot in place [35.23]', 'D', 'R6:35.23-a'],
['35-d', '35', 'In addition, some scenarios allow a player to exit units off a certain map edge in order to earn victory points [22.2]', 'X', 'remisión (R2 22.2 / S1-S4 escenarios)'],
['35-e', '35', 'During Move orders, an activated unit has as many MPs to spend as its printed speed (half that during an Assault) minus those MPs already spent during the order', 'D', 'R6:35-e (MP al activar = velocidad impresa, mitad en Assault; sólo bajan por gasto)'],
['35-f', '35', 'Generally, the movement of one unit must be completed before another activated unit can begin moving', 'D', 'R6:35-f (no se ofrece mover a otra unidad/grupo mientras otra ha empezado y no ha terminado)'],
['35-g', '35', 'However, activated units that begin their movement in the same hex may choose to move together. Such a group may split up during movement in order to continue moving separately but all members of that group must end their movement before any other unit or group of units begins moving', 'E', 'R6:35-g (se ofrecen grupos de unidades del mismo hex; el grupo es del hex de salida; el grupo termina antes de que empiece otro)'],
['35-h', '35', 'Friendly Command markers sharing a hex with a moving unit may accompany that unit into all, some or none of the hexes that unit enters', 'E', 'R6:35-h (se ofrecen llevar ninguno/algunos/todos los Command del hex; los llevados llegan con la unidad, los demás quedan)'],
['35-i', '35', 'Command markers ignore all move costs', 'D', 'R6:35-i (llevar Command no altera el coste ni los MP de la unidad)'],
['35-j', '35', 'Hit Units—Units affected by a hit marker with a circled M can\'t move', 'D', 'R6:35-j (ninguna unidad con hit M mueve/pivota; no se ofrece)'],
// ---------------- 35.1 Movement costs
['35.1-a', '35.1', 'Each terrain lists three different color-coded "move costs": green for leg, blue for track, and red for wheel. One of these colors will always match the color of the box surrounding a moving unit\'s speed, indicating which move cost that unit must adhere to', 'D', 'R6:35.1-a (modo de la unidad = units.json back.mode; el coste del evento es el de ese modo)'],
['35.1-b', '35.1', 'In order to enter an adjacent hex during a Move or Assault order, an activated unit must spend a number of MPs equal to the move cost of the terrain in that hex', 'D', 'R6:35.1-b (coste del evento = Terrain Chart propio; dirigido D1 con las 3 modalidades)'],
['35.1-c', '35.1', 'An additional cost may be assessed if a unit moves to a higher level [24.55] or crosses certain hexsides', 'D', 'R6:35.1-c (+1 pierna / +3 oruga-rueda por nivel; hexsides con terreno -> P1)'],
['35.1-d', '35.1', 'Units with different modes of transport that are moving together expend their own MPs independently of one another', 'D', 'R6:35.1-d (en un grupo cada unidad paga SU coste; dirigido D2)'],
['35.1-e', '35.1', 'A unit may not enter a hex unless it has at least as many MPs remaining as the total cost to enter that hex', 'D', 'R6:35.1-e (coste <= MP restantes en todo movimiento; no se ofrece con MP insuficientes)'],
['35.1-f', '35.1', 'Unlike many other games, there is no "minimum move" concept in Fighting Formations. If a unit doesn\'t have enough MPs to move even one hex, it will have to await an Advance order to get going', 'D', 'R6:35.1-f (sin "movimiento mínimo": nunca se ofrece/acepta entrar con MP < coste; completitud: con MP >= coste sí se ofrece)'],
// ---------------- 35.2 Fire arcs & movement
['35.2-a', '35.2', 'See also the Play Note for rule 35.63', 'X', 'remisión (35.63-d)'],
['35.21-a', '35.21', 'Guns and vehicles—those units with defined fire arcs—may only move into the hex directly ahead of them', 'D', 'R6:35.21-a (todo move de arma/vehículo es hacia el hex de delante o (35.22) el de detrás; nunca de lado)'],
['35.21-b', '35.21', 'Immediately after entering a new hex—before any Op Fire or other reaction or triggered action occurs—a gun or vehicle is allowed a free pivot of up to one hexside, either clockwise or counterclockwise (an "adjacent pivot")', 'D', 'R6:35.21-b (facing final = facing +0/+1/-1; ya aplicado cuando se abre la ventana de Op Fire; no gasta MP)'],
['35.21-c', '35.21', '(libertad) the owner chooses clockwise, counterclockwise or no pivot', 'E', 'R6:35.21-c (se ofrecen las tres variantes pivot 0/+1/-1 para cada movimiento de arma/vehículo)'],
['35.22-a', '35.22', 'Guns and vehicles may also move into the hex directly behind them, but at triple (3x) the normal move cost', 'D', 'R6:35.22-a (marcha atrás = hex de detrás, coste x3)'],
['35.22-b', '35.22', 'The free adjacent pivot described above is still available to units using reverse movement', 'D', 'R6:35.22-b (el pivote +-1 se ofrece y se aplica también en marcha atrás)'],
['35.23-a', '35.23', 'While activated to Move (or Assault), a gun or vehicle may spend 1 MP to pivot within its current hex', 'D', 'R6:35.23-a (pivote estacionario: -1 MP; sólo arma/vehículo; sólo con MP >= 1)'],
['35.23-b', '35.23', 'A stationary pivot allows the unit to change its facing to any hexside within its hex', 'E', 'R6:35.23-b (se ofrecen los 5 facings distintos del actual)'],
['35.23-c', '35.23', 'Being an independent MP expenditure, a stationary pivot is subject to Op Fire [35.6]', 'D', 'R6:35.6-a (tras el pivote se abre la ventana de Op Fire)'],
// ---------------- 35.3 Combined arms
['35.3-a', '35.3', 'Up to one friendly infantry squad (only; not a gun or other vehicle) moving as a group with an armored vehicle squad may claim an alternate cover of 0 versus any Op Fire made against it', 'D', 'R6:35.3-a (cover 0 en abierto sólo para infantería del grupo con blindado; máx. 1 escuadra por escuadra blindada; dirigido D2)'],
['35.3-b', '35.3', 'Similarly, up to one infantry platoon—or up to three infantry squads, as the case may be—moving as a group with an armored vehicle platoon may claim an alternate cover of 0 for any Op Fire made against that infantry', 'D', 'R6:35.3-b (pelotón blindado: 1 pelotón de infantería o 3 escuadras)'],
['35.3-c', '35.3', 'Note: This rule only comes into play when traversing open ground, negating the -1 "moving in the open" cover for the infantry', 'D', 'R6:35.3-c (el cover sólo sube de -1 a 0 en terreno abierto; fuera de él no cambia; el -1 sin Combined Arms se mantiene)'],
['35.3-d', '35.3', '(lectura) which infantry squad(s) claim the alternate cover when more are eligible than the allowance — the text says the player "may claim"', 'L', 'limits.json 35.3-d; R6:35.3-d-WEAK'],
// ---------------- 35.4 Melee entry & exit
['35.4-a', '35.4', 'During a Move order, an activated gun unit (only) may enter or exit an enemy-occupied hex', 'D', 'R6:35.4-a (se ofrece a un cañón entrar en/salir de un hex enemigo; dirigido D3)'],
['35.4-b', '35.4', 'Activated infantry and vehicles are prohibited from entering or exiting melee during a Move order', 'D', 'R6:35.4-b (ningún move de infantería/vehículo hacia/desde un hex con enemigos; no se ofrece)'],
// ---------------- 35.5 Column movement
['35.5-a', '35.5', 'A vehicle must be placed In Column immediately upon entering any building hex', 'D', 'R6:35.5-a (u.column = true ya en la ventana de Op Fire tras entrar en edificio; dirigido D4)'],
['35.5-b', '35.5', '(This game\'s Playbook may include additional terrain in which being In Column is mandatory.)', 'X', 'remisión (Playbook 42: bloque P1; bosque ya comprobado con 24.10-a)'],
['35.5-c', '35.5', 'A vehicle must be placed In Column when using a road to enter any hex which is otherwise impassable to it', 'D', 'R6:35.5-c (road + hex impasable -> En Columna)'],
['35.5-d', '35.5', 'A vehicle In Column in an otherwise impassable hex may only leave that hex via a road hexside', 'D', 'R6:35.5-d (salida de un hex impasable sólo por hexside de carretera)'],
['35.5-e', '35.5', 'See rule 24.10 for details on being In Column', 'X', 'remisión (R3 24.10)'],
// ---------------- 35.6 Op Fire
['35.6-a', '35.6', 'During an enemy Move or Assault order, immediately after the active player concludes an activity in which an activated unit spent any number of MPs (a stationary pivot, using a special action, assault firing, or moving into a new hex), the inactive player has the option of making any number of reactive fire attacks against that acting unit\'s hex', 'D', 'R6:35.6-a (ventana de Op Fire tras cada actividad que gasta MP si hay un tirador seguro; sólo en orden Move/Assault enemiga; completitud sobre casos seguros)'],
['35.6-b', '35.6', 'Only unspent units belonging to the inactive player may Op Fire [35.63]', 'D', 'R6:35.6-b (ninguna opción de Op Fire de unidad spent, activada o del bando activo)'],
['35.61-a', '35.61', 'At the conclusion of every activity requiring a MP expenditure by the active player during a Move or Assault order, they should pause so as to give the inactive player a short time in which to decide whether to announce one or more Op Fire attacks (the opportunity can be declined: "Never mind; keep moving")', 'E', 'R6:35.61-a (la ventana se ofrece con passReaction; tras pasar se reanuda sin más efecto)'],
['35.61-b', '35.61', 'They then make one or more consecutive fire attacks against that unit (and its hex, if the Op Fire will be direct fire) with one or more of their own units that are not yet spent', 'D', 'R6:35.61-b (tras un Op Fire la ventana sigue abierta para otros tiradores; todo ataque contra el hex del actor; un ataque por acción)'],
['35.61-c', '35.61', 'Each Op Fire attack must use AP if the unit being reacted to is armored; HE if it has a morale (inactive player\'s choice if both apply)', 'D', 'R6:35.61-c (AP sólo si hay blindado en el hex/grupo, HE sólo si hay unidad con moral; ambas si hay las dos)'],
['35.62-a', '35.62', 'Each Op Fire attack costs the inactive player 2 Initiative if that firing unit is Out of Command or 1 if under Tactical Command (those under Mission Command fire for free)', 'D', 'R6:35.62-a (coste 2/1/0 y desplazamiento de la Iniciativa hacia el rival)'],
['35.62-a2', '35.62', 'A unit cannot make an Op Fire attack if the cost to do so would cause the Initiative marker to move beyond the opponent\'s "20" space', 'D', 'R6:35.62-a2 (no se ofrece si cost excede el 20 rival; dirigido D5)'],
['35.62-a3', '35.62', 'Note that Op Fire can be performed even when the Initiative marker is on the opponent\'s side of the Initiative Track', 'D', 'R6:35.62-a3 (se ofrece con la Iniciativa en el lado del rival; dirigido D5)'],
['35.62-b', '35.62', 'Unless and until they become spent [35.63], Op Firing units are not limited to only firing once and so remain eligible to fire at activated units for the entirety of that Move/Assault order', 'D', 'R6:35.62-b (una unidad que ya hizo Op Fire y no está spent se ofrece en la siguiente actividad; dirigido D5)'],
['35.62-c', '35.62', 'Even though multiple Op Fires are allowed vs each MP expenditure, no individual unit may Op Fire more than once per MP expenditure', 'D', 'R6:35.62-c (la unidad que ya disparó en esta ventana no se ofrece de nuevo hasta el siguiente gasto de MP)'],
['35.62-c2', '35.62', 'Example: an activated vehicle pivots (1 MP), moves 2 MPs into rough, then spends 1 MP to assault fire: a unit that stays unspent could make three different fire attacks, one after each distinct MP expenditure (3 Initiative for 3 shots at Tactical Command)', 'D', 'R6:35.62-c2 (dirigido D5: el ejemplo del texto, 3 ventanas, 3 disparos, 3 de Iniciativa)'],
['35.62-d', '35.62', 'A unit in a melee hex can\'t Op Fire at a unit outside its hex', 'D', 'R6:35.62-d (unidades con enemigo en su hex sólo responden en melé al actor de su hex)'],
['35.62-e', '35.62', 'Op Fire using AP incurs a -1D penalty', 'D', 'R6:35.62-e (diferencial: mismo disparo AP como Op Fire vs Return Fire = un peldaño menos; dirigido D5)'],
['35.62-f', '35.62', 'Units performing Op Fire follow all normal rules for a direct or melee fire attack [34.1 & 34.2] as appropriate, with several important exceptions', 'D', 'R6:35.62-f (Op Fire en melé sólo contra el actor de su hex; modo del evento opfire; el resto en R5)'],
['35.63-a', '35.63', 'An Op Firing unit becomes spent if either or both of the attack dice shows a number that is less than or equal to that unit\'s ROF. If this occurs, place a Spent marker on the unit at the conclusion of that Op Fire attack', 'D', 'R6:35.63-a (spent == algún dado <= ROF, también en melé; sin dados no hay Spent)'],
['35.63-b', '35.63', 'Spent units are no longer eligible to perform Op Fire for the remainder of that Move/Assault order', 'D', 'R6:35.63-b (spent persiste en toda la orden y nunca se ofrece)'],
['35.63-c', '35.63', 'When the active player announces their Move/Assault order is finished, remove any and all Spent markers from the inactive player\'s units', 'D', 'R6:35.63-c (al terminar la orden Move/Assault ninguna unidad spent)'],
['35.63-d', '35.63', 'Play Note: a unit\'s ROF acts differently from the hindrance: a unit could miss due to a high hindrance but remain unspent, or hit an enemy unit but still become spent', 'D', 'R6:35.63-d (spent depende sólo de ROF y dados, no de miss/hit; dirigido D5)'],
['35.64-a', '35.64', 'After any such Op Fire attacks are made—or the opportunity to do so is declined ("Never mind; keep moving")—the active player may continue with their Move/Assault order', 'D', 'R6:35.64-a (cerrada la ventana, no hay pending y la orden/actividad sigue disponible para el activo)'],
// ---------------- 36 Rally
['36-a', '36', 'When this order is given, the player activates one or more friendly units [30.1] with hit markers attached', 'D', 'R6:36-a (en Rally sólo se activan unidades propias con hit marker; se ofrecen todas las posibles)'],
['36-b', '36', 'Fresh units can\'t be activated during a Rally order', 'D', 'R6:36-b (ninguna activación de unidad sin hit en Rally)'],
['36-c', '36', 'Each activated unit can then make a single "rally" attempt to have its hit marker removed', 'D', 'R6:36-c (un solo rally por unidad y orden; se ofrece a toda unidad activada con hit)'],
['36-d', '36', 'Play Note: Since none of a unit\'s stats are relevant during Rally, there\'s no need to physically flip them over when activated ("skip the flip")', 'X', 'nota de componentes'],
['36-e', '36', 'Each rally attempt begins with a default 2d10. However, the die size may increase or decrease (auto fail) 2d6 2d8 2d10 2d12 2d20', 'D', 'R6:36-e (tamaño = escalera 6/8/10/12/20 desde 2d10; dos dados 1..tamaño; auto fail sin dados)'],
['36-e1', '36', '-2D if the unit is in melee', 'D', 'R6:36-e1'],
['36-e2', '36', '+1D if the unit can currently claim a cover of 1 or more', 'D', 'R6:36-e2'],
['36-e3', '36', '+1D if the unit shares a hex with a friendly Command marker', 'D', 'R6:36-e3'],
['36-e4', '36', '(each game\'s Playbook may include additional modifiers) — Playbook 41-50 lists none for Rally', 'D', 'R6:36-e (los únicos modificadores son los tres anteriores)'],
['36-f', '36', 'a) If the result is greater than or equal to the hit marker\'s rally target number (the number within a circle in the upper right corner) the rally is successful. Remove that hit marker, placing it back in the draw cup', 'D', 'R6:36-f (suma >= número -> hit retirado y devuelto al cup)'],
['36-g', '36', 'b) If a hit marker\'s rally target number is black and the result is less than that rally number, the rally is unsuccessful and there is no effect', 'D', 'R6:36-g (fallo con número negro: sin efecto)'],
['36-h', '36', 'c) If a hit marker\'s rally target number is red and the result is less than that rally number, the rally is unsuccessful but with consequences: the unit is eliminated [3.31]', 'D', 'R6:36-h (fallo con número rojo: unidad eliminada)'],
['36-i', '36', 'Rally numbers printed in the rulebook examples: Pinned 8, Panicked 10, Stunned 12 (black), Immobilized 18 (red)', 'D', 'R6:36-i (esos cuatro marcadores: número y color exactos)'],
['36-j', '36', '(datos) rally target number and colour of each of the 15 hit-marker faces', 'L', 'limits.json 36-j; R6:36-j-WEAK (números sólo en la imagen de los marcadores)'],
// ---------------- 37 Sniper
['37-a', '37', 'When this order is given, the active player flips the Sniper marker so that their side\'s nationality is face up', 'D', 'R6:37-a (tras la orden Sniper: S.sniper = bando activo; evento sniper)'],
['37-b', '37', 'They then select and perform any one order that is below their side\'s Sniper order on the Matrix', 'E', 'R6:37-b-WEAK (las órdenes ofrecidas son exactamente las de debajo de Sniper, y todas)'],
['37-b2', '37', 'Example: a side\'s Sniper order is on row 5; below it are Rally, Fire, Move and Asset (4, 3, 2, 1). If that player removed a cube from any of rows 5 through 10 and chose Sniper, they could perform a Rally, Fire, Move or Asset order in addition to flipping the marker', 'D', 'R6:37-b2 (el conjunto ofrecido no depende de la fila del cubo usado; dirigido D7: el ejemplo con la Matriz del motor reconstruida)'],
['37-b3', '37', '(datos) the position of the Sniper order on each side\'s Order Matrix (image only)', 'L', 'limits.json 37-b3; R6:37-b3-WEAK'],
['37-c', '37', 'Play Note: At the end of each turn, the player with their side of the Sniper marker face up will get to perform Sniper Activity [21.12c]', 'D', 'R6:37-c (el marcador sólo cambia con una orden Sniper; la Actividad: R2:21.12-e)'],
['37-d', '37', 'Design Note: the Sniper order/Sniper Activity represents much more than a patient man with a scoped rifle (friction, friendly fire, panic, etc.)', 'X', 'nota de diseño'],
// ---------------- 38 Support
['38-a', '38', 'Each Support order allows the active player to draw a certain number of assets from the top of their deck (as indicated on their Order Matrix)', 'D', 'R6:38-a (cantidad Division 4/3, Regiment 3/2, Battalion 2/1 US/GE, Playbook 41.31; cartas = cabeza del mazo en orden)'],
['38-b', '38', 'Drawn assets are placed directly into the active player\'s hand and kept hidden from their opponent until played or discarded', 'D', 'R6:38-b (mano += cartas robadas; publicView del rival no revela esas cartas)'],
['38-c', '38', 'If, in the act of drawing, a player\'s draw pile runs out of cards, they immediately shuffle together all cards currently in their discard pile to form a new face down draw pile (and resumes drawing, if appropriate)', 'D', 'R6:38-c (reshuffle sólo cuando se agota; nuevo mazo = exactamente los descartes; descartes vacíos; si no hay más cartas, se detiene)'],
['38-d', '38', 'A Support order needs no activations: it is resolved when given (draw only)', 'D', 'R6:38-d (tras darla no queda orden abierta; sólo evento draw)'],
['38-e', '38', '(datos) the position of the three Support orders (Battalion/Regiment/Division) on each side\'s Order Matrix (image only)', 'L', 'limits.json 38-e; R6:38-e-WEAK'],
// ---------------- Player Aid p.26: Sighting Marker & Fortifications / Return Fire & Op Fire
['PA-1', 'Player Aid', 'Fortifications — Enter only during setup or if currently activated for Advance/Assault/Move order', 'D', 'R6:PA-1 (enterFort sólo en esas órdenes)'],
['PA-2', 'Player Aid', 'Fortifications — Exit at any time', 'E', 'R6:PA-2 (leaveFort se ofrece a unidad dentro de fort durante la orden propia)'],
['PA-3', 'Player Aid', 'Fortifications — Vehicles not allowed—infantry and guns only', 'D', 'R6:PA-3 (ningún vehículo dentro de un fort)'],
['PA-4', 'Player Aid', 'Fortifications — Stacking: 1 platoon or 3 squads inside', 'D', 'R6:PA-4 (invariante de capacidad)'],
['PA-5', 'Player Aid', 'Mines: If a unit moves/advances into or out of a Mines hex, each of those Mines immediately attack (see Melee Tables). Hindrance is NA to mine attacks', 'D', 'R6:PA-5 (un evento mines por marcador al entrar/salir; sin hindrance: dirigido D8)'],
['PA-6', 'Player Aid', 'Wire: Leg = no move, may only advance in or out; Track = Move Cost doubled when entering; Wheel = prohibited', 'D', 'R6:PA-6 (dirigido D8: coste/prohibición por modo)'],
['PA-7', 'Player Aid', 'Roadblock: Leg = Move Cost doubled when entering; Track = no move, may only advance in or out; Wheel = prohibited', 'D', 'R6:PA-7 (dirigido D8)'],
['PA-8', 'Player Aid', 'Sighting Marker & hidden/False Sighting rules, Fire Arcs, Direct Fire, Special Actions', 'X', 'remisión (R1 6, R5 34.1 y P3/P2: 44)'],
['PA-9', 'Player Aid', 'RETURN FIRE & OP FIRE: Any number of unspent units may Op Fire at an activated enemy unit that just conducted any activity costing MPs', 'D', 'R6:35.6-a / 35.62-b'],
['PA-10', 'Player Aid', 'It costs the inactive player 2 Initiative to Return/Op Fire with a unit that is Out of Command; 1 if under Tactical Command; 0 if under Mission Command', 'D', 'R6:35.62-a'],
['PA-11', 'Player Aid', 'If either attack die is less than or equal to the firing unit\'s ROF, place a Spent marker on that unit', 'D', 'R6:35.63-a'],
// ---------------- Terrain Chart p.27 (movimiento)
['TC-a', 'Terrain Chart', 'gun/veh: free adjacent pivot w/entering hex; gun/veh: 1 MP for stationary pivot; gun/veh: x3 MP reverse', 'D', 'R6:35.21-b / 35.23-a / 35.22-a'],
['TC-b', 'Terrain Chart', 'Move Cost: per level increase — Crest +1 uphill (leg) / +3 uphill (track, wheel)', 'D', 'R6:35.1-c'],
['TC-c', 'Terrain Chart', 'Open ground cover 0 / -1 vs unit activated for Move or Assault order (the -1 can be negated by rule 35.3)', 'D', 'R6:35.3-c'],
['TC-d', 'Terrain Chart', 'BREACHING: Bocage: discard 1 asset card; use all MPs (except 1 MP to first pivot) to cross hexside with Bog Check; place Breach marker if successful. Tank Obstacle: discard 1 asset card; use all MPs (except 1 MP to first pivot) to place a Breach marker', 'D', 'R6:TC-d (brecha: 1 carta descartada y MP = 0; Bog Check: P1)'],
['TC-e', 'Terrain Chart', 'VEHICLES IN COLUMN: all vehicles must be In Column in building/woods; stacking 1 platoon / 3 squads; positive cover reduced to 0; melee -1D firing / +1D being fired at', 'D', 'R6:35.5-a (movimiento); resto R3:24.10 / 24.102'],
// ---------------- Summary of Orders p.28
['SO-a', 'Summary of Orders', 'MOVE [35]: Guns are the only unit type that may enter/exit melee during a Move order', 'D', 'R6:35.4-a / 35.4-b'],
['SO-b', 'Summary of Orders', 'MOVE [35]: Activated units move from hex to hex, expending MPs as they go. Friendly Command may accompany moving units. Units with a hit marker containing a circled M can\'t expend MPs', 'D', 'R6:35-b / 35-h / 35-j'],
['SO-c', 'Summary of Orders', 'RALLY [36]: Attempt to remove hit markers from activated units. Rolls >= a hit marker\'s rally number are successful. A failed attempt with a red rally number eliminates the unit; otherwise a fail has no effect. Start with 2d10: -2D melee; +1D stacked with a friendly Command; +1D Cover of 1 or more', 'D', 'R6:36-e..36-h'],
['SO-d', 'Summary of Orders', 'SNIPER [37]: Flip the Sniper marker so that your side is face up. Then perform any one order that lies below your side\'s Sniper order', 'D', 'R6:37-a / 37-b-WEAK'],
['SO-e', 'Summary of Orders', 'SUPPORT [38]: Draw X asset cards (as indicated on the Order Matrix)', 'D', 'R6:38-a'],
['SO-f', 'Summary of Orders', 'OP FIRE [35.6]: Any number of unspent units may Op Fire—one at a time—at an activated unit(s) that just expended any number of MPs during a Move or Assault order. Lose 2/1/0 Initiative; AP -1D; Spent if either die <= ROF; remove all Spent markers at the end of the order', 'D', 'R6:35.61-b / 35.62-a / 35.62-e / 35.63-a / 35.63-c'],
['SO-g', 'Summary of Orders', 'ASSAULT [32] / ADVANCE [31] / FIRE [34] / ASSET [33] / ALL [30] rows of the summary', 'X', 'remisión (R4/R5)'],
];
module.exports = { CLS, C };
if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const out = ['# Cláusulas del bloque R6 — rulebook.txt 2556-3357 (35 Move, 36 Rally, 37 Sniper, 38 Support; Player Aid, Terrain Chart y Summary of Orders)', '',
    'Generado por `node audit/oracle/clauses/R6.src.js` (fuente: R6.src.js). Clases: DINAMICA=check en cada paso; SETUP=init/estático; FIN=end; ELECCION-JUGADOR=se comprueba que se OFRECE la opción o que lo hecho está en rango; FLAVOR=sin efecto; LIMITE=no verificable con las fuentes (en `limits.json` + check `-WEAK`).',
    'Texto base: rulebook.txt 2530-3357 (35.1 empieza en la columna anterior, 2530-2556). Imágenes: rulebook.pdf p.26 (Sighting/Fort card), 27 (Terrain Chart), 28 (Summary of Orders). Las tablas de costes de terreno se reutilizan de R3 (`lib/terrain_oracle.js`, propias del oráculo).',
    '', '| ID | Regla | Cita | Clase | Dónde se comprueba |', '|---|---|---|---|---|'];
  const count = {}; const ids = new Set();
  for (const [id, ref, q, c, w] of C) { if (ids.has(id)) throw new Error('ID duplicado ' + id); ids.add(id); count[CLS[c]] = (count[CLS[c]] || 0) + 1; out.push(`| ${id} | ${ref} | ${q.replace(/\|/g, '/')} | ${CLS[c]} | ${w.replace(/\|/g, '/')} |`); }
  out.push('', `Total: ${C.length} frases. ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(', '));
  fs.writeFileSync(path.join(__dirname, 'R6.md'), out.join('\n') + '\n');
  const rd = (f) => (fs.existsSync(path.join(__dirname, '..', f)) ? fs.readFileSync(path.join(__dirname, '..', f), 'utf8') : '');
  const chk = rd('checks/R6.js') + rd('directed/R6.js');
  const lim = fs.existsSync(path.join(__dirname, '..', 'limits.json')) ? JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'limits.json'), 'utf8')).filter((l) => l.bloque === 'R6').map((l) => l.id) : [];
  const miss = [];
  for (const [id, , , c] of C) {
    if (['D', 'S', 'F', 'E'].includes(c) && !chk.includes("'" + id + "'")) miss.push('SIN CHECK ' + id);
    if (c === 'L' && !lim.includes(id)) miss.push('SIN limits.json ' + id);
    if (c === 'L' && !chk.includes("'" + id + "-WEAK'")) miss.push('SIN WEAK ' + id);
  }
  console.log(`R6.md: ${C.length} frases; ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(' '));
  if (miss.length) { console.log(miss.join('\n')); process.exitCode = 1; }
}
