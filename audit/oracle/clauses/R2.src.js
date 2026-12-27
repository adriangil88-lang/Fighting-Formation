'use strict';
// Fuente de las cláusulas del bloque R2 (rulebook.txt 1150-1425: secciones 20 Secuencia de juego, 21 Tiempo, 22 Victoria, 23 LOS/hindrances).
// `node audit/oracle/clauses/R2.src.js` regenera R2.md y valida que cada ID D/S/F/E tiene check (grep en checks/R2.js, directed/R2.js) y que cada L está en limits.json con su -WEAK.
// Texto base: columnas de las pp. 11-13 del PDF (rasterizadas: el orden de los pasos 21.12 a)-f) del .txt sale mezclado con las notas en cursiva).
// Clases: D=DINAMICA S=SETUP F=FIN E=ELECCION-JUGADOR X=FLAVOR L=LIMITE
const CLS = { D: 'DINAMICA', S: 'SETUP', F: 'FIN', E: 'ELECCION-JUGADOR', X: 'FLAVOR', L: 'LIMITE' };
// [id, regla, cita corta, clase, dónde se comprueba]
const C = [
// ---------------- 20 Secuencia de juego
['20-a', '20', 'A game consists of a series of turns; each turn is ten "orders" performed by both players in a variable sequence [30]', 'D', 'R2:20-a (10 órdenes por turno; ambos bandos pueden darlas)'],
['20-b', '20', 'Each scenario assigns one player as starting with the Initiative', 'S', 'R2:20-b (init)'],
['20-c', '20', 'A player has the Initiative when the pawn is on their side of "0", or the pawn is on "0" and they hold the Fate card', 'D', 'R2:20-c (sólo el titular puede dar orden; toAct y legalActions)'],
['20-d', '20', 'The player with the Initiative performs a single order', 'D', 'R2:20-d (una orden a la vez: sin dar otra mientras hay una en curso)'],
['20-e', '20', 'Every order costs a certain amount of Initiative depending on which row the order cube was removed from', 'D', 'R2:20-e (coste = fila; el peón se mueve hacia el rival)'],
['20-f', '20', 'At the end of every order, players check to see if the turn ends [21.12]', 'D', 'R2:20-f (fin de turno sólo tras orderEnd)'],
['20-g', '20', 'Then whichever player has the Initiative (possibly the same) performs the next order', 'D', 'R2:20-g'],
['20-h', '20', 'Orders are performed over and over until a sudden death roll or other occurrence ends the game [21.3]', 'F', 'R2:20-h (end: toda partida acaba por Sudden Death o por una condición del escenario)'],
['20.1-a', '20.1', 'No player may give an order without the removal of an order cube from the Order Matrix', 'D', 'R2:20.1-a'],
['20.1-b', '20.1', 'No limit to the number of consecutive orders a player may perform so long as they retain the Initiative', 'D', 'R2:20.1-b (+ dirigido)'],
['20.1-c', '20.1', 'Orders do not need to be predesignated: they are announced and executed one at a time', 'E', 'R2:20.1-c (en cada hueco entre órdenes se ofrece la elección completa)'],
['20.1-d', '20.1', 'When retaining the Initiative a player may observe the results of one order before deciding which order to give next', 'E', 'R2:20.1-d'],
['20.1-e', '20.1', 'A player may "pass" and do nothing instead of performing a chosen order, though the initiative cost for the cube is still paid', 'E', 'R2:20.1-e (+ dirigido: pasar tras giveOrder)'],
['20.1-f', '20.1', 'Note: the orders are explained in rules 31-38', 'X', 'nota en cursiva (bloques R4-R6)'],
['20.2-a', '20.2', 'Reactions (Return Fire, Op Fire, asset reactions) can be performed whenever a player deems appropriate provided the prerequisite, if any, is met', 'E', 'R2:20.2-a (se ofrece la ventana y la opción de no reaccionar)'],
['20.2-b', '20.2', 'Note: asset reactions are explained in the Playbook assets section', 'X', 'nota en cursiva (bloque P3)'],
// ---------------- 21 Tiempo
['21.1-a', '21.1', 'Turn marker (Time Track on the Track Display)', 'X', 'encabezado'],
['21.11-a', '21.11', 'Each scenario indicates on which space of the Time Track the Turn marker is placed', 'S', 'R2:21.11-a'],
['21.12-a', '21.12', 'A turn ends and the Turn marker advances one space at the end of any order in which exactly zero cubes remain on the Order Matrix', 'D', 'R2:21.12-a (ambos sentidos: avanza sii 0 cubos; +1 casilla)'],
['21.12-b', '21.12', 'Immediately after advancing the Turn marker normal play pauses and the steps a)-f) are executed in the order shown', 'D', 'R2:21.12-b (orden de pasos por puntos de pausa y orden de eventos)'],
['21.12-c', '21.12', 'a) Sudden Death: the triggering player makes a sudden death roll if appropriate [21.22]; if the game did not end due to sudden death, continue', 'D', 'R2:21.12-c (la tirada va primero; si acaba, nada más cambia)'],
['21.12-d', '21.12', 'b) Smoke Depletion: remove all depleted (2) Smoke from the map; then flip all full strength (5) Smoke to depleted', 'D', 'R2:21.12-d'],
['21.12-e', '21.12', 'c) Sniper Activity: the player whose side of the Sniper marker is face up counts the total number of active enemy Command markers, selects one of them, then rolls 1d10', 'D', 'R2:21.12-e (jugador, cuenta, d10)'],
['21.12-f', '21.12', 'If the result is greater than the count there is no effect', 'D', 'R2:21.12-f'],
['21.12-g', '21.12', 'If the result is <= the count, their opponent must choose one: eliminate the chosen Command marker (back to the countermix) or permanently lower their own Command & Control level by one, to a minimum of 0', 'D', 'R2:21.12-g (ambas opciones ofrecidas y efecto exacto)'],
['21.12-h', '21.12', 'The sniper player selects which active enemy Command marker is the target', 'E', 'R2:21.12-h (se ofrecen todos los Command activos enemigos)'],
['21.12-i', '21.12', 'd) Regroup: first move all Command markers in the Pending box to the Available box (Mission side face up)', 'D', 'R2:21.12-i'],
['21.12-j', '21.12', 'd) Regroup: then remove all active Tactical Command markers from the map, placing them in the Pending box', 'D', 'R2:21.12-j'],
['21.12-k', '21.12', 'd) Regroup: finally flip all active Mission Command markers to their Tactical side', 'D', 'R2:21.12-k'],
['21.12-l', '21.12', 'e) Reinforcements: scheduled reinforcements for the new turn (scenario Deployment box) are set up by the owning player according to the scenario', 'D', 'R2:21.12-l (llegan en su turno, no antes ni después)'],
['21.12-m', '21.12', 'e) Any reinforcement Command markers are placed in the Available Command box (Mission side face up)', 'D', 'R2:21.12-m'],
['21.12-n', '21.12', 'f) Reseed: roll 1d10 one at a time for each of the ten order cubes; place each cube in the box on the row matching the die result', 'D', 'R2:21.12-n (10 tiradas 1d10, histograma = Matrix, usados = 0, uniformidad)'],
['21.12-o', '21.12', 'Once the steps are completed in their entirety, normal play resumes from wherever it left off', 'D', 'R2:21.12-o (quién actúa = titular de Initiative; peón y Fate sin cambios)'],
['21.12-p', '21.12', 'This sequence is shown in abbreviated form on the Track Display', 'X', 'nota en cursiva'],
['21.2-a', '21.2', 'Sudden Death marker', 'X', 'encabezado'],
['21.21-a', '21.21', 'Each scenario indicates on which space of the Time Track the Sudden Death marker is placed', 'S', 'R2:21.21-a (+ estático: SD <= 21 en todos los escenarios)'],
['21.22-a', '21.22', 'Whenever the Turn marker advances into or beyond the Sudden Death space, the triggering player rolls 2d10', 'D', 'R2:21.22-a (tirada sii turno >= casilla SD; 2 dados d10)'],
['21.22-b', '21.22', 'If the result is less than the number in the space occupied by the Turn marker (not the SD marker) the game immediately ends; otherwise play proceeds as normal', 'D', 'R2:21.22-b (estrictamente menor; umbral = turno actual)'],
['21.22-c', '21.22', 'Play Hint: this roll can be re-rolled via use of the Fate card', 'E', 'R2:21.22-c (se ofrece fateReroll tras la tirada, también si acabó el juego)'],
['21.3-a', '21.3', 'Via Sudden Death: if the roll ends the game, the player with the higher VP total (VP marker on their side of 0) wins', 'F', 'R2:21.3-a (end + gameOver)'],
['21.3-b', '21.3', 'If the VP marker is in the 0 space, the player holding the Fate card breaks the tie and wins', 'F', 'R2:21.3-b'],
['21.3-c', '21.3', 'If VP totals are irrelevant to the scenario, the scenario\'s specific Victory Conditions instruct how to determine the winner', 'F', 'R2:21.3-c (escenarios 0,1,2 por recuento de objetivos; 3-7,9-11,13 por pista VP; 8 y 12 -> 21.3-j LIMITE)'],
['21.3-d', '21.3', 'Alternate Game End: in addition to or in place of sudden death a scenario may prescribe an alternate way for the game to end', 'F', 'R2:21.3-d (finales inmediatos de s8 y s9 en ambos sentidos; ningún otro fin)'],
['21.3-e', '21.3', 'A side with no units on the map before sudden death does not by itself end the game', 'D', 'R2:21.3-e (+ dirigido)'],
['21.3-f', '21.3', 'The player with no units still spends initiative for orders as normal; except for drawing/playing assets they would always have to pass', 'E', 'R2:21.3-f (dirigido: se ofrece giveOrder/pasar sin unidades)'],
['21.3-g', '21.3', 'Design note on the possible case of no units on the map', 'X', 'nota en cursiva'],
['21.3-j', '21.3', 'Victory Conditions of scenarios 8 (Fort hexes) and 12 (building with improved road) are exact per the scenario text', 'L', 'limits.json 21.3-j; R2:21.3-j-WEAK'],
// ---------------- 22 Victoria
['22-a', '22', 'A player will usually win by having more VPs than their opponent when the game ends [21.3]', 'X', 'ver 21.3-a/b'],
['22-b', '22', 'VPs are earned by elimination of enemy units, exiting units off a map edge, and control of mapboard objectives', 'X', 'índice de 22.1-22.3'],
['22.1-a', '22.1', 'When a unit is eliminated the opponent is awarded the number of VPs described in the scenario\'s Victory Conditions; adjust the VP marker', 'D', 'R2:22.1-a (VP = tabla propia del texto de los escenarios; conservación)'],
['22.1-b', '22.1', 'A hit platoon that is hit again is "eliminated" (replaced by two squads) and scores the elimination VP', 'D', 'R2:22.1-b'],
['22.2-a', '22.2', 'A unit may never exit the map unless the scenario\'s Victory Conditions or Special Rules specifically allow it', 'D', 'R2:22.2-a (exit sólo en escenarios 10 y 13, borde/área indicada)'],
['22.2-b', '22.2', 'If allowed, a unit activated to Advance, Assault or Move may exit off the map (MP cost 1) along the specified edge/hexes', 'D', 'R2:22.2-b'],
['22.2-c', '22.2', 'Each unit exited earns its owner immediately the VPs stipulated in the scenario\'s Victory Conditions', 'D', 'R2:22.2-c (3 pelotón fresco / 1 escuadra fresca; 0 si no fresca)'],
['22.2-d', '22.2', 'Exited units go back to the countermix, permanently removed; any hit marker on an exited unit goes back to the draw cup', 'D', 'R2:22.2-d'],
['22.3-a', '22.3', 'Hexes outlined in red are "objectives", worth VPs to one or both sides depending on the Victory Conditions', 'S', 'R2:22.3-a (nº de objetivos del texto del escenario = hexes marcados)'],
['22.3-b', '22.3', 'Double-sided Control markers indicate which side currently controls each objective', 'D', 'R2:22.3-b (control ∈ {US,GE,ninguno}, sólo en objetivos)'],
['22.3-c', '22.3', 'During setup the scenario specifies which objectives begin under each player\'s control; objectives controlled by neither contain no Control marker', 'S', 'R2:22.3-c (tabla propia de control inicial por escenario)'],
['22.3-d', '22.3', 'Once play commences, the last player to have solely occupied an objective with a friendly unit places/flips the Control marker to their faction', 'D', 'R2:22.3-d'],
['22.3-e', '22.3', 'Objective VPs follow the scenario (gain on taking control, loss if it reverts)', 'D', 'R2:22.3-e'],
// ---------------- 23 LOS
['23.1-a', '23.1', 'A unit in one hex must be able to see a unit in another hex in order to fire at it', 'D', 'R2:23.1-a (todo disparo tiene LOS; estático LOS motor vs oráculo)'],
['23.1-b', '23.1', 'A LOS check is a string stretched taut between the center dots of the sighter\'s and the target\'s hexes', 'D', 'R2:23.1-b (estático: pares de hexes de los 14 mapas, motor vs geometría propia)'],
['23.1-c', '23.1', 'If the string touches the physical depiction of a terrain obstacle or hindrance in an intervening hex, the LOS is blocked or hindered', 'D', 'R2:23.1-c (tipo de hex = todo el hex, 24.1; ver 23.1-i LIMITE)'],
['23.1-d', '23.1', 'A LOS check may be made at any time by either player', 'L', 'limits.json 23.1-d; R2:23.1-d-WEAK'],
['23.1-e', '23.1', 'An obstacle or hindrance within the sighting or target hex does not affect LOS (exception: Smoke)', 'D', 'R2:23.1-e'],
['23.1-f', '23.1', 'LOS is reciprocal: if A can see B then B can see A', 'D', 'R2:23.1-f (estático A<->B incl. hindrance)'],
['23.1-g', '23.1', 'Units, friendly or enemy, in an intervening hex do not block or hinder LOS', 'D', 'R2:23.1-g (dirigido)'],
['23.1-i', '23.1', 'The exact physical depiction of terrain art (polygons) within a hex, which decides whether the string touches it', 'L', 'limits.json 23.1-i; R2:23.1-i-WEAK'],
['23.2-a', '23.2', 'A unit in one hex cannot see a unit in another hex if the LOS between them is blocked by an obstacle', 'D', 'R2:23.2-a'],
['23.3-a', '23.3', 'Hindrance terrain is too sparse or low to be a complete obstacle: it hinders fire traced through it, making it harder to hit', 'X', 'definición (efectos: 23.31, 34.141 en R5)'],
['23.31-a', '23.31', 'Any fire attack traced through an intervening hindrance has its default hindrance of 1 increased to the number in the terrain\'s LOS column of the Terrain Chart', 'D', 'R2:23.31-a (rough 2, field 3, bocage 5, wall 4, tank obstacle 2)'],
['23.32-a', '23.32', 'Hindrances, including the default 1, are not cumulative: always use the single largest applicable hindrance', 'D', 'R2:23.32-a (máximo, nunca suma)'],
['23.32-b', '23.32', 'Example: two rough hexes between give hindrance 2, not 4; a "5" Smoke in either hex makes it 5', 'D', 'R2:23.32-b (dirigido con el ejemplo)'],
['23.33-a', '23.33', 'A Smoke hindrance fills the entire hex, including its hexsides: a LOS through any portion of a Smoke hex, even directly along a hexside, is hindered', 'D', 'R2:23.33-a (cota inferior segura + estático con Smoke aleatorio)'],
['23.33-b', '23.33', 'The placement of a Smoke marker within a hex is unimportant: it affects the entire hex, all six hexsides', 'D', 'R2:23.33-b'],
['23.33-c', '23.33', 'Smoke hinders any LOS traced into, out of, or within its hex, not just through it', 'D', 'R2:23.33-c (incl. melé: mismo hex)'],
['23.33-d', '23.33', 'Example: if the infantry unit\'s hex contains a "5" Smoke the hindrance is raised to 5', 'D', 'R2:23.33-d (dirigido)'],
];
module.exports = { CLS, C };
if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const out = ['# Cláusulas del bloque R2 — rulebook.txt 1150-1425 (secciones 20 secuencia, 21 tiempo, 22 victoria, 23 LOS/hindrances)', '',
    'Generado por `node audit/oracle/clauses/R2.src.js` (fuente: R2.src.js). Clases: DINAMICA=check en cada paso; SETUP=init; FIN=end; ELECCION-JUGADOR=se comprueba que se OFRECE la opción o que lo hecho está en rango; FLAVOR=sin efecto; LIMITE=no verificable con las fuentes (en `limits.json` + versión `-WEAK`).',
    'Texto base: rulebook.txt 1150-1425 contrastado con las pp. 11-13 del PDF rasterizadas (el .txt mezcla columnas y notas en cursiva). Incluye el pendiente de R1 "Smoke through" (8.2: LOS que atraviesa el hex de Smoke) en 23.33-a / 23.32-b.', '',
    '| ID | Regla | Cita | Clase | Dónde se comprueba |', '|---|---|---|---|---|'];
  const count = {}; const ids = new Set();
  for (const [id, ref, q, c, w] of C) { if (ids.has(id)) throw new Error('ID duplicado ' + id); ids.add(id); count[CLS[c]] = (count[CLS[c]] || 0) + 1; out.push(`| ${id} | ${ref} | ${q.replace(/\|/g, '/')} | ${CLS[c]} | ${w.replace(/\|/g, '/')} |`); }
  out.push('', `Total: ${C.length} frases. ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(', '));
  fs.writeFileSync(path.join(__dirname, 'R2.md'), out.join('\n') + '\n');
  const rd = (f) => (fs.existsSync(path.join(__dirname, '..', f)) ? fs.readFileSync(path.join(__dirname, '..', f), 'utf8') : '');
  const chk = rd('checks/R2.js') + rd('directed/R2.js');
  const lim = fs.existsSync(path.join(__dirname, '..', 'limits.json')) ? JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'limits.json'), 'utf8')).filter((l) => l.bloque === 'R2').map((l) => l.id) : [];
  const miss = [];
  for (const [id, , , c] of C) {
    if (['D', 'S', 'F', 'E'].includes(c) && !chk.includes("'" + id + "'")) miss.push('SIN CHECK ' + id);
    if (c === 'L' && !lim.includes(id)) miss.push('SIN limits.json ' + id);
    if (c === 'L' && !chk.includes("'" + id + "-WEAK'")) miss.push('SIN WEAK ' + id);
  }
  console.log(`R2.md: ${C.length} frases; ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(' '));
  if (miss.length) { console.log(miss.join('\n')); process.exitCode = 1; }
}
