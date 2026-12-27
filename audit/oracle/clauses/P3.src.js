'use strict';
// Fuente de las cláusulas del bloque P3 (playbook.txt 919-1390: 45 Assets). `node audit/oracle/clauses/P3.src.js` regenera P3.md y valida cobertura (checks/directed/limits).
// Texto contrastado con las páginas 10-14 del Playbook rasterizadas (pdftoppm -r 80 -f 10 -l 14). OJO: el rótulo "OPTIONAL RULE" que el extractor de texto coloca antes de 45.15 es la cabecera de la columna derecha
// de la p. 14 (50. EVENTS, opcional); 45.15 Smoke Grenades NO es opcional (el índice del Playbook lo confirma: "Optional Rule ... 14" va justo antes de "50. Events").
// Clases: D=DINAMICA S=SETUP F=FIN E=ELECCION-JUGADOR X=FLAVOR L=LIMITE
const CLS = { D: 'DINAMICA', S: 'SETUP', F: 'FIN', E: 'ELECCION-JUGADOR', X: 'FLAVOR', L: 'LIMITE' };
const C = [
// ---- 45 introducción
['45-a', '45', 'The assets found in FF:29 are described in detail below and are presented in alphabetical order for ease of reference; most assets are self-explanatory on the cards themselves', 'X', 'descripción del apartado (la cabecera de cada subapartado fija recuentos: 45.x-a)'],
['45-b', '45', 'These rules are mainly used for clarifications should the need arise during play. Historical commentary is included wherever it was thought to be of interest (citas históricas)', 'X', 'texto histórico sin efecto de juego'],
['45-c', '45', 'The assets found in FF:29 are described below (no other asset exists): 16 tipos, 34 cartas de EE.UU. y 20 alemanas = 54', 'S', 'P3:45-c (init: la unión mano+mazo de cada bando sólo contiene los 16 tipos descritos y suma 34 US / 20 GE)'],
['45-d', '45', 'Design Note (bazookas: cinco por compañía de fusileros, 112 por regimiento)', 'X', 'nota de diseño'],
['45-e', '45', 'Correspondencia id de carta <-> título del activo (el texto sólo da títulos y cantidades; los ids 1-54 y los títulos salen de la imagen de cada carta)', 'L', 'limits.json 45-e; P3:45-e-WEAK (anclas del texto de escenarios: cartas 4, 24, 49 y 38-45)'],
['45-f', '45', 'Reaction cards without their own timing condition (Bazooka, Panzerfaust, RPzB: "When this asset is played...") may be played "at any time so long as the condition or prerequisite listed on the card is met" [10.b]', 'L', 'limits.json 45-f; P3:45-f-WEAK (el motor las ofrece en las propias órdenes y en las ventanas de Op/Return Fire, nunca en otras ventanas)'],
// ---- 45.1 29, Let's Go!
['45.1-a', '45.1', '"29, LET\'S GO!": 1 US card', 'S', 'P3:45.1-a (init: 1 carta LetsGo, de EE.UU.)'],
['45.1-b', '45.1', 'Reaction—This asset may only be played when the Time marker is advanced at the end of the final order of each turn', 'D', 'P3:45.1-b (Let\'s Go sólo se juega desde la ventana letsGo, que se abre justo antes de avanzar el Time marker al terminar la última orden: matriz sin cubos; nunca fuera de ese momento)'],
['45.1-c', '45.1', 'When played, the US player selects any one infantry unit with a hit marker on it', 'E', 'P3:45.1-c (se ofrece cada infantería US en el mapa con hit marker, y sólo esas; el jugador puede no jugarla)'],
['45.1-d', '45.1', '...and removes that hit marker', 'D', 'P3:45.1-d (la unidad elegida queda sin hit marker; ninguna otra unidad cambia)'],
['45.1-e', '45.1', '...placing it back in the draw cup', 'D', 'P3:45.1-e (el marcador retirado vuelve al cup: +1 de ese tipo y 78 conservados)'],
['45.1-f', '45.1', 'Lectura de "any one infantry unit with a hit marker": literal = cualquier infantería (también la enemiga); intención (esprit de corps de la división) = infantería propia', 'L', 'limits.json 45.1-f; P3:45.1-f-WEAK'],
['45.1-g', '45.1', 'Design Note (esprit de corps)', 'X', 'nota de diseño'],
// ---- 45.2 Bazooka
['45.2-a', '45.2', 'BAZOOKA: 6 US cards', 'S', 'P3:45.2-a (init: 6 cartas Bazooka, de EE.UU.)'],
['45.2-b', '45.2', 'Reaction—this asset is a reaction (not an Asset order)', 'D', 'P3:45.2-b (jamás aparece como playAsset; sólo playReaction o el modificador `rocket` de un ataque)'],
['45.2-c', '45.2', 'the US player selects any one hex containing a fresh US infantry unit not sharing a hex with an enemy unit', 'D', 'P3:45.2-c (el tirador: infantería US en el mapa, sin hit marker y sin enemigos en su hex; en ambas opciones)'],
['45.2-d', '45.2', 'Make an AP direct fire attack with a FP of 17 at a range of 1 or 2 hexes from the chosen unit (no long range or extreme range fire is allowed)', 'D', 'P3:45.2-d (evento fire AP con FP 17, alcance 1 o 2 desde el tirador; ni largo ni extremo)'],
['45.2-e', '45.2', 'AP direct fire attack: procedure of a direct fire attack [34.1]', 'D', 'P3:45.2-e (dados 2dX con +1D adyacente, hindrance, auto-fallo, AT = dados + FP, defensa de los blindados del hex, hit/eliminación)'],
['45.2-f', '45.2', 'Gain +1D if the unit is making an HE attack at a range of 1 or 2 against a hex containing a building or fortification', 'D', 'P3:45.2-f (evento rocketBonus: ataque HE de infantería fresca a alcance <=2 contra hex con edificio/fortificación; el dado sube un escalón)'],
['45.2-g', '45.2', '...then choose to do one of the following (one of the two options)', 'E', 'P3:45.2-g (el +1D se ofrece junto al ataque base idéntico sin carta; el disparo AP se ofrece aparte; nunca las dos cosas con una carta)'],
['45.2-h', '45.2', 'AP direct fire attack: any hex at range 1-2 may be targeted (an AP attack on a hex without armored enemy units has no possible effect)', 'L', 'limits.json 45.2-h; P3:45.2-h-WEAK (las jugadas AP sólo se ofrecen contra hexes con blindados enemigos y con LOS)'],
// ---- 45.3 Command & Control
['45.3-a', '45.3', 'COMMAND & CONTROL: 2 cards each', 'S', 'P3:45.3-a (init: 2 cartas CommandControl por bando)'],
['45.3-b', '45.3', 'Order—When this asset is played as an order, the active player chooses one of the following two options', 'D', 'P3:45.3-b (sólo con playAsset flipCommand dentro de una orden Asset del bando activo)'],
['45.3-c', '45.3', 'Select one Command marker on its Mission side and flip it to Tactical; or select one on its Tactical side and flip it back to Mission', 'D', 'P3:45.3-c (un solo marcador Command en el mapa cambia de cara Mission<->Tactical; ninguna otra cosa cambia)'],
['45.3-d', '45.3', '...one Command marker currently on the map (any marker, friendly or enemy)', 'E', 'P3:45.3-d (se ofrece un flip por cada marcador Command que está en el mapa, de cualquier bando, y ninguno más)'],
['45.3-e', '45.3', 'Design Note (disrupt enemy plans / adapt)', 'X', 'nota de diseño'],
// ---- 45.4 Counterbattery Fire
['45.4-a', '45.4', 'COUNTERBATTERY FIRE: 3 cards each', 'S', 'P3:45.4-a (init: 3 cartas Counterbattery por bando)'],
['45.4-b', '45.4', 'Reaction—may be played as a reaction at the moment the opponent announces a Battery asset', 'D', 'P3:45.4-b (al anunciar un activo Battery, si el rival tiene Counterbattery se abre la ventana counterbattery del rival; si no la tiene, el barrage sigue)'],
['45.4-c', '45.4', '...before any part of its text effects are carried out (including the forfeiting of the Fate card, if appropriate)', 'D', 'P3:45.4-c (en el paso del anuncio no hay accuracy/impacto/humo ni cesión de Fate; Fate sin cambios mientras la ventana está abierta)'],
['45.4-d', '45.4', 'If so, the effects of that Battery asset are canceled', 'D', 'P3:45.4-d (jugada la reacción: sin tirada de precisión ni impactos ni humo ni WP, sin cesión de Fate, unidades y marcadores intactos, la orden termina)'],
['45.4-e', '45.4', 'In addition, that Battery asset is removed from the game instead of being placed in the opponent\'s discard pile', 'D', 'P3:45.4-e (la Battery cancelada acaba en `removed` y en ningún descarte; la Counterbattery va a los descartes de su dueño; ningún otro activo se retira)'],
['45.4-f', '45.4', 'may be played (optional): the opponent may let the Battery asset proceed', 'E', 'P3:45.4-f (la ventana ofrece Counterbattery y pasar; al pasar el barrage se resuelve y la carta queda en los descartes de su dueño)'],
['45.4-g', '45.4', 'Note—This asset cancels any asset with the capitalized word "Battery" in its title (so this excludes "Counterbattery" itself)', 'D', 'P3:45.4-g (ventana sólo ante Light/Medium/Heavy/Super Heavy/Mortar Battery; nunca ante Light Mortars, Fighter, Fighter Bomber ni otra Counterbattery)'],
['45.4-h', '45.4', 'Design Note (battery canceled)', 'X', 'nota de diseño'],
// ---- 45.5 Demolitions
['45.5-a', '45.5', 'DEMOLITIONS: 1 US card', 'S', 'P3:45.5-a (init: 1 carta Demolitions, de EE.UU.)'],
['45.5-b', '45.5', 'Order—When this asset is played as an order, the US player...', 'D', 'P3:45.5-b (sólo EE.UU., sólo como playAsset demolish en orden Asset)'],
['45.5-c', '45.5', '...selects and then automatically eliminates any one fortification marker occupying the same hex as one of their fresh infantry units', 'D', 'P3:45.5-c (marcador Bunker/Pillbox/Entrenchments/Mines/Wire/Roadblock en el hex de una infantería US fresca: eliminado sin tiradas; sus ocupantes quedan fuera; nada más cambia)'],
['45.5-d', '45.5', 'If the unit used for the demolitions is an Engineer, the acting player may instead choose to eliminate a fortification in a hex adjacent to that unit', 'D', 'P3:45.5-d (hex adyacente sólo si la unidad es Engineer)'],
['45.5-e', '45.5', '...any one fortification marker (all choices available)', 'E', 'P3:45.5-e (se ofrecen exactamente todas las parejas unidad fresca/marcador alcanzable, y ninguna más)'],
['45.5-f', '45.5', 'Then, if the US player gives up possession of the Fate card to their opponent, they put the Demolitions card back into their hand rather than putting it in their discard pile', 'E', 'P3:45.5-f (la variante fateReturn se ofrece sólo si EE.UU. tiene Fate, junto a la jugada normal)'],
['45.5-g', '45.5', '...(effect of giving up Fate: Fate passes to the opponent and the card stays in hand; otherwise the card is discarded)', 'D', 'P3:45.5-g (fateReturn: Fate -> alemán y carta en la mano; sin fateReturn: Fate igual y carta en descartes)'],
['45.5-h', '45.5', 'Design Note (man-portable explosives; wire snippers)', 'X', 'nota de diseño'],
// ---- 45.6 Fighter
['45.6-a', '45.6', 'FIGHTER: 1 card each', 'S', 'P3:45.6-a (init: 1 carta Fighter por bando)'],
['45.6-b', '45.6', 'Order—When this asset is played as an order, one of the following occurs', 'D', 'P3:45.6-b (sólo en orden Asset; modos airFlip o airStrike)'],
['45.6-c', '45.6', 'If the Air Support marker is enemy side face up, the marker is flipped over so that the friendly nationality is face up and the order is done', 'D', 'P3:45.6-c (airFlip: Air Support pasa al bando que juega; ningún barrage; la orden termina)'],
['45.6-d', '45.6', 'If the Air Support marker is already friendly side face up, that player conducts two consecutive, separate aircraft barrages [26] using the "Fighter" row of the Barrage Table', 'D', 'P3:45.6-d (airStrike sólo con Air Support propio; dos barrages aéreos con la fila Fighter; la orden termina tras el segundo)'],
['45.6-e', '45.6', '...two consecutive, separate aircraft barrages (each with its own Spotting Round and Accuracy roll)', 'D', 'P3:45.6-e (el segundo barrage lleva su propia tirada de precisión y su SR; una sola carta jugada)'],
['45.6-f', '45.6', '(the marker decides which of the two occurs)', 'E', 'P3:45.6-f (con Air Support rival sólo se ofrece el flip; con Air Support propio sólo el barrage)'],
['45.6-g', '45.6', 'Design Note (duel for air superiority; strafing run)', 'X', 'nota de diseño'],
// ---- 45.7 Fighter Bomber
['45.7-a', '45.7', 'FIGHTER BOMBER: 5 US cards and 1 German card', 'S', 'P3:45.7-a (init: 5 FighterBomber US y 1 alemana)'],
['45.7-b', '45.7', 'Order—When this asset is played as an order, one of the following occurs', 'D', 'P3:45.7-b (mismo check que 45.6-b)'],
['45.7-c', '45.7', 'If the Air Support marker is enemy side face up, the marker is flipped ... and the order is done', 'D', 'P3:45.7-c (mismo check que 45.6-c)'],
['45.7-d', '45.7', 'If the Air Support marker is already friendly side face up, that player conducts two consecutive, separate aircraft barrages [26] using the "Fighter Bomber" row of the Barrage Table', 'D', 'P3:45.7-d (mismo check que 45.6-d con la fila Fighter Bomber)'],
['45.7-e', '45.7', '...two consecutive, separate aircraft barrages', 'D', 'P3:45.7-e (mismo check que 45.6-e)'],
['45.7-f', '45.7', '(the marker decides which of the two occurs)', 'E', 'P3:45.7-f (mismo check que 45.6-f)'],
['45.7-g', '45.7', 'Ground support in this case is likely rockets, armor piercing cannons, or a bombing run (comentario)', 'X', 'texto de ambientación'],
// ---- 45.8 Heavy Battery
['45.8-a', '45.8', 'HEAVY BATTERY: 2 cards each', 'S', 'P3:45.8-a (init: 2 cartas HeavyBattery por bando)'],
['45.8-b', '45.8', 'Order—When this asset is played as an order—and is not canceled by the opponent [45.4]—that player conducts an artillery barrage [26] using the "Heavy Battery" row of the Barrage Table', 'D', 'P3:45.8-b (playAsset barrage: tras la ventana de Counterbattery hay accuracy y 7 hexes con tiradas de la fila Heavy Battery; nunca como reacción)'],
['45.8-c', '45.8', 'Smoke—Some Heavy Battery assets give that player the option of performing a smoke barrage instead of an artillery barrage', 'D', 'P3:45.8-c (la opción smoke sólo aparece en Heavy/Medium/Mortar Battery; un barrage de humo no tira impactos; sin humo no se coloca Smoke)'],
['45.8-d', '45.8', 'This choice must be announced at the time the card is played (before the opponent makes their decision as to whether to cancel the order); if the US player intends to use White Phosphorus [41.21], that decision must also be made at this point', 'D', 'P3:45.8-d (smoke/wp son campos de la acción playAsset; la ventana de Counterbattery no los cambia; sin wp anunciado no hay WP; WP sólo EE.UU. con humo)'],
['45.8-e', '45.8', 'Cuáles de las cartas Heavy Battery tienen la opción de humo ("Some")', 'L', 'limits.json 45.8-e; P3:45.8-e-WEAK'],
['45.8-f', '45.8', 'Pre-Plotted Fire—Both cards allow the player the option of giving up control of the Fate card to the opposing player in order to add 12 to the accuracy roll instead of the default +6', 'D', 'P3:45.8-f (preplot: Fate pasa al rival y el bonus es 12; sin preplot el bonus es 6 y el Fate no se mueve; preplot sólo con Fate)'],
['45.8-g', '45.8', 'This decision must be made before the roll is made', 'E', 'P3:45.8-g (preplot es un campo de la acción, ofrecido junto a la jugada normal iff el bando tiene Fate; la cesión precede a la tirada)'],
['45.8-h', '45.8', 'Design Note (227th Field Artillery Bn)', 'X', 'nota de diseño'],
// ---- 45.9 Light Battery
['45.9-a', '45.9', 'LIGHT BATTERY: 1 German card', 'S', 'P3:45.9-a (init: 1 carta LightBattery, alemana)'],
['45.9-b', '45.9', 'Order—...the German player conducts an artillery barrage [26] using the "Light Battery" row of the Barrage Table (if not canceled [45.4])', 'D', 'P3:45.9-b (mismo check de barrage de Battery, fila Light Battery, sólo bando alemán)'],
['45.9-c', '45.9', '(no Smoke paragraph: the Light Battery has no smoke option)', 'D', 'P3:45.9-c (nunca se ofrece ni se juega con smoke)'],
['45.9-d', '45.9', 'Pre-Plotted Fire—This card allows the German player the option of giving up control of the Fate card to the US player in order to add 12 to the accuracy roll instead of the default +6; decision before the roll', 'D', 'P3:45.9-d (mismo check de preplot: bonus 12/6 y Fate al rival, ofrecido iff Fate)'],
['45.9-e', '45.9', 'Design Note (7.5cm IG 18)', 'X', 'nota de diseño'],
// ---- 45.10 Light Mortars
['45.10-a', '45.10', 'LIGHT MORTARS: 2 US cards', 'S', 'P3:45.10-a (init: 2 cartas LightMortars, de EE.UU.)'],
['45.10-b', '45.10', 'Order—When this asset is played, the US player selects one of their fresh infantry units not in the same hex as an enemy unit', 'D', 'P3:45.10-b (el spotter es una infantería US en el mapa, fresca y sin enemigos en su hex; sólo bando US)'],
['45.10-c', '45.10', 'They then conduct an artillery barrage [26] using the "Light Mortars" row of the Barrage Table', 'D', 'P3:45.10-c (barrage de artillería con la fila Light Mortars)'],
['45.10-d', '45.10', 'LOS for placement of the SR must be from the chosen unit rather than from an active US Command marker', 'D', 'P3:45.10-d (SR con LOS desde el hex de la unidad elegida; no se usa un Command como spotter)'],
['45.10-e', '45.10', 'The SR cannot be placed closer than 2 hexes nor further than 24 hexes from the chosen unit', 'D', 'P3:45.10-e (2 <= distancia SR-unidad <= 24)'],
['45.10-f', '45.10', 'The US player automatically adds 12 to the Accuracy roll', 'D', 'P3:45.10-f (bonus de precisión 12 siempre)'],
['45.10-g', '45.10', '(he need not give up, nor even be in possession of, the Fate card)', 'D', 'P3:45.10-g (Fate no se mueve; nunca se ofrece preplot; jugable con Fate propio, rival o sin él)'],
['45.10-h', '45.10', 'Not a "Battery" asset and no Smoke paragraph: it cannot be canceled by Counterbattery and has no smoke option', 'D', 'P3:45.10-h (sin ventana counterbattery ni opción smoke en Light Mortars)'],
['45.10-i', '45.10', 'Design Note (60mm mortars)', 'X', 'nota de diseño'],
// ---- 45.11 Medium Battery
['45.11-a', '45.11', 'MEDIUM BATTERY: 3 cards each', 'S', 'P3:45.11-a (init: 3 cartas MediumBattery por bando)'],
['45.11-b', '45.11', 'Order—...(if not canceled [45.4]) conducts an artillery barrage [26] using the "Medium Battery" row of the Barrage Table', 'D', 'P3:45.11-b (mismo check de barrage de Battery, fila Medium Battery)'],
['45.11-c', '45.11', 'Smoke—Some Medium Battery assets give the player the option of performing a smoke barrage instead of an artillery barrage', 'D', 'P3:45.11-c (mismo check que 45.8-c)'],
['45.11-d', '45.11', 'This choice must be announced at the time the card is played (before the opposing player decides whether to cancel); US: WP decided at this point', 'D', 'P3:45.11-d (mismo check que 45.8-d)'],
['45.11-e', '45.11', 'Cuáles de las cartas Medium Battery tienen la opción de humo ("Some")', 'L', 'limits.json 45.11-e; P3:45.11-e-WEAK'],
['45.11-f', '45.11', 'Pre-Plotted Fire—All six cards allow the player the option of giving up control of the Fate card to the opposing player to add 12 instead of the default +6', 'D', 'P3:45.11-f (mismo check que 45.8-f: las seis cartas)'],
['45.11-g', '45.11', 'This decision must be made before the roll is made', 'E', 'P3:45.11-g (mismo check que 45.8-g)'],
['45.11-h', '45.11', 'Design Note (105mm M2A1; l.FH18)', 'X', 'nota de diseño'],
// ---- 45.12 Mortar Battery
['45.12-a', '45.12', 'MORTAR BATTERY: 4 US cards and 2 German cards', 'S', 'P3:45.12-a (init: 4 MortarBattery US y 2 alemanas)'],
['45.12-b', '45.12', 'Order—...(if not canceled [45.4]) conducts an artillery barrage [26] using the "Mortar Battery" row of the Barrage Table', 'D', 'P3:45.12-b (mismo check de barrage de Battery, fila Mortar Battery)'],
['45.12-c', '45.12', 'Smoke—Some Mortar Battery assets give the player the option of performing a smoke barrage instead of an artillery barrage', 'D', 'P3:45.12-c (mismo check que 45.8-c)'],
['45.12-d', '45.12', 'This choice must be announced at the time the card is played (before the opposing player decides whether to cancel); US: WP decided at this point', 'D', 'P3:45.12-d (mismo check que 45.8-d)'],
['45.12-e', '45.12', 'Cuáles de las cartas Mortar Battery tienen la opción de humo ("Some")', 'L', 'limits.json 45.12-e; P3:45.12-e-WEAK'],
['45.12-f', '45.12', 'Pre-Plotted Fire—All six cards allow the player the option of giving up control of the Fate card to the opposing player to add 12 instead of the default +6', 'D', 'P3:45.12-f (mismo check que 45.8-f: las seis cartas)'],
['45.12-g', '45.12', 'This decision must be made before the roll is made', 'E', 'P3:45.12-g (mismo check que 45.8-g)'],
['45.12-h', '45.12', 'Design Note (81mm mortars; off-map artillery)', 'X', 'nota de diseño'],
// ---- 45.13 Panzerfaust
['45.13-a', '45.13', 'PANZERFAUST: 1 German card', 'S', 'P3:45.13-a (init: 1 carta Panzerfaust, alemana)'],
['45.13-b', '45.13', 'Reaction—this asset is a reaction (not an Asset order)', 'D', 'P3:45.13-b (como 45.2-b)'],
['45.13-c', '45.13', 'the German player selects any one hex containing a fresh German infantry unit not sharing a hex with an enemy unit', 'D', 'P3:45.13-c (tirador: infantería alemana en el mapa, fresca y sin enemigos en su hex)'],
['45.13-d', '45.13', 'Make an AP direct fire attack with a FP of 41 against an adjacent hex (no long range or extreme range fire is allowed)', 'D', 'P3:45.13-d (fire AP con FP 41 a alcance exactamente 1)'],
['45.13-e', '45.13', 'AP direct fire attack: procedure of a direct fire attack [34.1]', 'D', 'P3:45.13-e (mismo procedimiento que 45.2-e)'],
['45.13-f', '45.13', 'Gain +1D if the unit is making an HE attack against an adjacent hex containing a building or fortification', 'D', 'P3:45.13-f (rocketBonus a alcance 1 contra edificio/fortificación)'],
['45.13-g', '45.13', '...then choose to do one of the following (one of the two options)', 'E', 'P3:45.13-g (como 45.2-g)'],
['45.13-h', '45.13', 'Ubiquitous—At the end of any order (friendly or enemy) in which the Panzerfaust asset is in the discard pile, the German player has the option of giving up possession of the Fate card to their opponent. If they do, move the card from the discard pile to the German player\'s hand, ready for immediate use', 'D', 'P3:45.13-h (panzerfaustRecover: Fate alemán -> EE.UU., carta de descartes GE a la mano GE, entre órdenes)'],
['45.13-i', '45.13', '...has the option (only German, only with Fate, only with the card in the discard pile, only between orders)', 'E', 'P3:45.13-i (se ofrece iff Alemania tiene Fate y el Panzerfaust está en sus descartes, entre órdenes; nunca durante una orden)'],
['45.13-j', '45.13', 'Design Note (single-shot recoilless weapon)', 'X', 'nota de diseño'],
// ---- 45.14 Raketenpanzerbüchse
['45.14-a', '45.14', 'RAKETENPANZERBÜCHSE: 3 German cards', 'S', 'P3:45.14-a (init: 3 cartas RPzB, alemanas)'],
['45.14-b', '45.14', 'Reaction—this asset is a reaction (not an Asset order)', 'D', 'P3:45.14-b (como 45.2-b)'],
['45.14-c', '45.14', 'the German player selects any one hex containing a fresh German infantry unit not sharing a hex with an enemy unit', 'D', 'P3:45.14-c (como 45.13-c)'],
['45.14-d', '45.14', 'Make an AP direct fire attack with a FP of 33 at a range of 1 or 2 hexes from the chosen unit (no long range or extreme range fire is allowed)', 'D', 'P3:45.14-d (fire AP FP 33, alcance 1 o 2)'],
['45.14-e', '45.14', 'AP direct fire attack: procedure of a direct fire attack [34.1]', 'D', 'P3:45.14-e (mismo procedimiento que 45.2-e)'],
['45.14-f', '45.14', 'Gain +1D if the unit is making an HE attack at a range of 1 or 2 against a hex containing a building or fortification', 'D', 'P3:45.14-f (rocketBonus a alcance <=2 contra edificio/fortificación)'],
['45.14-g', '45.14', '...then choose to do one of the following (one of the two options)', 'E', 'P3:45.14-g (como 45.2-g)'],
['45.14-h', '45.14', 'Design Note (panzerschreck)', 'X', 'nota de diseño'],
// ---- 45.15 Smoke Grenades
['45.15-a', '45.15', 'SMOKE GRENADES: 3 US cards and 1 German card', 'S', 'P3:45.15-a (init: 3 SmokeGrenades US y 1 alemana)'],
['45.15-b', '45.15', 'Reaction—This asset may only be played at the start of a player\'s Advance, Assault or Move order—after all units have been activated for the order but before any of them carry out any activities allowed by the order', 'D', 'P3:45.15-b (smokeGrenades sólo en la fase de preparación (stage prep) de una orden Advance/Assault/Move del jugador activo, con unidades ya activadas y sin actividades hechas)'],
['45.15-c', '45.15', 'When played, the active player rolls 1d10', 'D', 'P3:45.15-c (evento smokeGrenades con roll entero 1..10; la ventana smokePlace abre con ese número de marcadores)'],
['45.15-d', '45.15', 'They then place up to that many "5" Smoke markers (exception: White Phosphorus [41.21])', 'D', 'P3:45.15-d (hasta `roll` marcadores Smoke de fuerza 5 —o WP, P1:41.21—; smokeDone permite colocar menos)'],
['45.15-e', '45.15', '...with or adjacent to any number of fresh activated infantry and/or armored vehicle units', 'D', 'P3:45.15-e (los hexes candidatos son los de las unidades activadas frescas de infantería o vehículo blindado de la orden y sus adyacentes; los marcadores caen sólo ahí)'],
['45.15-f', '45.15', 'Deplete all Smoke markers from a Smoke Grenades asset at the end of the order in which they were placed', 'D', 'P3:45.15-f (al acabar la orden los marcadores colocados por la carta pasan a 2)'],
['45.15-g', '45.15', '(timing offer: the reaction is available in the window described above and not later)', 'E', 'P3:45.15-g (smokeGrenades se ofrece iff mano con la carta, orden Advance/Assault/Move propia en preparación y algún candidato; nunca en stage act ni en otras órdenes)'],
['45.15-h', '45.15', 'Design Note (smoke grenades / smoke pots)', 'X', 'nota de diseño'],
// ---- 45.16 Super Heavy Battery
['45.16-a', '45.16', 'SUPER HEAVY BATTERY: 1 US card', 'S', 'P3:45.16-a (init: 1 carta SuperHeavyBattery, de EE.UU.)'],
['45.16-b', '45.16', 'Order—...the US player conducts an artillery barrage [26] using the "Super Heavy Battery" row (if not canceled [45.4])', 'D', 'P3:45.16-b (barrage de Battery, fila Super Heavy Battery; sin opción de humo)'],
['45.16-c', '45.16', 'Pre-Plotted Fire—This card allows the US player the option of giving up control of the Fate card to the German player in order to add 12 instead of the default +6', 'D', 'P3:45.16-c (mismo check de preplot)'],
['45.16-d', '45.16', 'This decision must be made before the roll is made', 'E', 'P3:45.16-d (mismo check que 45.8-g)'],
['45.16-e', '45.16', 'Design Note (M1 8-inch howitzers)', 'X', 'nota de diseño'],
];
module.exports = { CLS, C };
if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const out = ['# Cláusulas del bloque P3 — playbook.txt 919-1390 (45 Assets)', '',
    'Generado por `node audit/oracle/clauses/P3.src.js`. Clases: DINAMICA=check en cada paso; SETUP=init; FIN=end; ELECCION-JUGADOR=se comprueba que se OFRECE la opción; FLAVOR=sin efecto; LIMITE=en limits.json con versión débil `-WEAK`.', '',
    'Fuente: Playbook pp. 10-14 (rasterizadas). El rótulo "OPTIONAL RULE" antes de 45.15 en el texto extraído es la cabecera de la sección 50 (Events), no una regla opcional de Smoke Grenades. Las tablas del oráculo para P3 (recuentos de cartas, FP/alcance de Bazooka/Panzerfaust/RPzB, tipos de Battery) se escriben en `checks/P3.js` desde el texto; la tabla de barrage es la del oráculo R4.', '',
    '| ID | Regla | Cita | Clase | Dónde se comprueba |', '|---|---|---|---|---|'];
  const count = {}; const ids = new Set();
  for (const [id, ref, q, c, w] of C) { if (ids.has(id)) throw new Error('ID duplicado ' + id); ids.add(id); count[CLS[c]] = (count[CLS[c]] || 0) + 1; out.push(`| ${id} | ${ref} | ${q.replace(/\|/g, '/')} | ${CLS[c]} | ${w.replace(/\|/g, '/')} |`); }
  out.push('', `Total: ${C.length} frases. ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(', '));
  fs.writeFileSync(path.join(__dirname, 'P3.md'), out.join('\n') + '\n');
  const rd = (f) => (fs.existsSync(path.join(__dirname, '..', f)) ? fs.readFileSync(path.join(__dirname, '..', f), 'utf8') : '');
  const chk = rd('checks/P3.js') + rd('directed/P3.js');
  const lim = fs.existsSync(path.join(__dirname, '..', 'limits.json')) ? JSON.parse(rd('limits.json')).filter((l) => l.bloque === 'P3').map((l) => l.id) : [];
  const miss = [];
  for (const [id, , , c] of C) {
    if (['D', 'S', 'F', 'E'].includes(c) && !chk.includes("'" + id + "'")) miss.push('SIN CHECK ' + id);
    if (c === 'L' && !lim.includes(id)) miss.push('SIN limits.json ' + id);
    if (c === 'L' && !chk.includes("'" + id + "-WEAK'")) miss.push('SIN WEAK ' + id);
  }
  console.log(`P3.md: ${C.length} frases; ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(' '));
  if (miss.length) { console.log(miss.join('\n')); process.exitCode = 1; }
}
