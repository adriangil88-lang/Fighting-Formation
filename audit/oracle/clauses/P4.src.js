'use strict';
// Fuente de las cláusulas del bloque P4 (playbook.txt 1390-fin: 50 Events; después sólo material sin efecto de juego, el índice y el resumen de órdenes).
// `node audit/oracle/clauses/P4.src.js` regenera P4.md y valida cobertura (checks/directed/limits + que las referencias R: existen en otras cláusulas).
// Texto de la sección 50 contrastado con las páginas 14-15 del Playbook rasterizadas. Rangos de líneas: playbook.txt.
// Clases: D=DINAMICA S=SETUP F=FIN E=ELECCION-JUGADOR X=FLAVOR L=LIMITE R=DINAMICA repetida en el resumen (se comprueba en otro bloque: campo 5 "R:<ids>")
const CLS = { D: 'DINAMICA', S: 'SETUP', F: 'FIN', E: 'ELECCION-JUGADOR', X: 'FLAVOR', L: 'LIMITE', R: 'DINAMICA (resumen; otro bloque)' };
const C = [
// ---- 50 introducción (1390-1397)
['50-a', '50', 'Players desiring a bit more randomness are welcome to incorporate this optional rule into any of the scenarios', 'E', 'P4:50-a (init: con la regla activada existe la copa de eventos en cualquiera de los 14 escenarios)'],
['50-b', '50', 'However, being entirely optional, both players should agree beforehand to use this variant', 'E', 'P4:50-b (sin acuerdo previo/opción no hay S.events ni chits)'],
['50-c', '50', 'if either or both players wish to exclude events then this section can be safely ignored with no detriment to game play or to scenario balance', 'D', 'P4:50-c (partidas sin la regla: ningún evento "event" ni S.events)'],
// ---- 50.1 (1398-1404)
['50.1-a', '50.1', 'place all 14 event markers into an opaque container', 'S', 'P4:50.1-a (init: 14 nombres distintos; cada paso: copa+retirados = los 14)'],
['50.1-b', '50.1', 'To form a draw cup for random selection during play (separate from the one used for hit markers)', 'S', 'P4:50.1-b (copa propia; la copa de hit markers no contiene chits de evento)'],
// ---- 50.2 (1405-1424)
['50.2-a', '50.2', 'At the end of every turn—immediately before advancing the Turn marker—the player with Initiative ... draws one event chit', 'D', 'P4:50.2-a (un robo por fin de turno, con 0 cubos y antes del evento turn; sin órdenes entre el robo y el avance; sin robo sólo si la copa está vacía)'],
['50.2-b', '50.2', '... the player with Initiative blindly draws ...', 'D', 'P4:50.2-b (x.holder = titular de la Initiative: pawn a su lado o en 0 con Fate)'],
['50.2-c', '50.2', '... one event chit at random from the cup (blindly, at random)', 'L', 'limits.json 50.2-c; P4:50.2-c-WEAK (el chit robado estaba en la copa)'],
['50.2-d', '50.2', 'The event indicated on the chit is performed', 'D', 'P4:50.2-d (+ cláusulas de cada evento)'],
['50.2-e', '50.2', 'then the chit is removed from play (unless explicitly stated otherwise in the event\'s text)', 'D', 'P4:50.2-e (sale de la copa y queda retirado; Hero/Weapon Malfunction quedan marcando la unidad; conservación de los 14)'],
['50.2-f', '50.2', 'Ignore any portion of an event that is impossible to fulfill given current game conditions, performing only those parts that are possible, if any', 'D', 'P4:50.2-f (las opciones ofrecidas son exactamente las posibles: sin unidades/saldo/hit no hay opción)'],
['50.2-g', '50.2', 'whenever an event calls for a player to "spend" Initiative, that player cannot do so if the expenditure would cause the Initiative marker to move beyond the opponent\'s "20" space', 'D', 'P4:50.2-g (no se ofrece gasto sin saldo; la pista queda en ±20)'],
['50.2-h', '50.2', 'Event effects are explained below, listed in alphabetical order', 'X', 'nota de organización'],
// ---- Breeze
['50.BR-a', 'Breeze', 'Roll 1d6', 'D', 'P4:50.BR-a (una tirada de 1d6 por Breeze)'],
['50.BR-b', 'Breeze', 'Shift all Smoke markers 1 hex in the direction of the roll', 'D', 'P4:50.BR-b (cada humo en juego se desplaza exactamente 1 hex al vecino de la dirección calculada)'],
['50.BR-c', 'Breeze', '("1" corresponds to the map\'s "1" hexrow, then clockwise from there)', 'D', 'P4:50.BR-c (dirección = hexrow 1 + (d-1) sentidos horarios; geometría R4.mapGrid)'],
['50.BR-d', 'Breeze', '(lectura) el humo que sale del mapa desaparece', 'L', 'limits.json 50.BR-d; P4:50.BR-d (sólo desaparece si el vecino no existe; el resto se desplaza)'],
// ---- Command Confusion
['50.CC-a', 'Command Confusion', 'Set the Initiative marker to "0"', 'D', 'P4:50.CC-a (evento initiative pos 0 y S.init 0 salvo cancelación)'],
['50.CC-b', 'Command Confusion', 'The player with Initiative may hand over possession of the Fate card to their opponent to cancel this event', 'E', 'P4:50.CC-b (cancelar sólo se ofrece al titular de la Initiative que tiene Fate; cancela: Fate cambia y la pista no)'],
// ---- Corps Assets
['50.CA-a', 'Corps Assets', 'The player with Initiative may spend 11 Initiative to draw 4 assets (if Germany)', 'D', 'P4:50.CA-a (GE: 11 Iniciativa, roba min(4, mazo+descartes))'],
['50.CA-b', 'Corps Assets', '... or 12 Initiative to draw 5 assets (if US)', 'D', 'P4:50.CA-b (US: 12 Iniciativa, 5 cartas)'],
['50.CA-c', 'Corps Assets', 'Then their opponent may spend 11/12 Initiative to draw 4/5 assets, respectively', 'D', 'P4:50.CA-c (el rival tiene su ventana con SU coste/cartas)'],
['50.CA-d', 'Corps Assets', '(regardless of what the first player chose)', 'D', 'P4:50.CA-d (el rival decide aunque el primero declinara)'],
// ---- Cunning Plan
['50.CP-a', 'Cunning Plan', 'After the Order Matrix is next reseeded—and immediately before resuming normal play', 'D', 'P4:50.CP-a (la ventana aparece tras la tirada de reseed y antes de poder dar una orden; sólo con el chit robado)'],
['50.CP-b', 'Cunning Plan', 'the player with Initiative may move any one cube to another box of their choice', 'E', 'P4:50.CP-b (ofrece cada (caja con cubo -> otra caja) o declinar; mueve exactamente un cubo)'],
// ---- Dash
['50.DA-a', 'Dash', 'The player with Initiative may spend 1 Initiative (regardless of Command status)', 'D', 'P4:50.DA-a (coste 1 independiente del Command; +2 si la unidad lleva Malfunction)'],
['50.DA-b', 'Dash', 'to activate one unit for an immediate Move, Advance or Assault order', 'D', 'P4:50.DA-b (una sola unidad, orden Move/Advance/Assault, sin retirar cubo, al momento)'],
['50.DA-c', 'Dash', 'The opponent may conduct Op Fire if appropriate', 'D', 'P4:50.DA-c (ventana opFire del rival en la orden en línea; elegibilidad concreta: R6 35.6)'],
// ---- Dogfight
['50.DO-a', 'Dogfight', 'Flip the Air Support marker', 'D', 'P4:50.DO-a (S.air cambia de bando salvo cancelación)'],
['50.DO-b', 'Dogfight', 'The player with the Fate card may give up possession of it to their opponent to cancel this event', 'E', 'P4:50.DO-b (decide el que tiene Fate; cancelar: Fate cambia y el aire no)'],
// ---- Field Promotion
['50.FP-a', 'Field Promotion', 'The player with Initiative may spend X Initiative to place a new Command marker into their Available Command box, where X equals that player\'s current Command & Control level', 'D', 'P4:50.FP-a (X = nivel de la pista C&C; marcador nuevo disponible cara Mission)'],
['50.FP-b', 'Field Promotion', 'If they do, their opponent may do the same', 'D', 'P4:50.FP-b (ventana del rival sólo si el primero compró; con SU nivel)'],
// ---- Hero
['50.HE-a', 'Hero', 'The player with Initiative may spend 1 Initiative to place this event chit onto any friendly unit in play', 'D', 'P4:50.HE-a (coste 1; opciones = unidades propias en el mapa; un solo chit)'],
['50.HE-b', 'Hero', 'While the Hero chit is attached, that unit activates for 0 Initiative regardless of friendly Command', 'D', 'P4:50.HE-b (activate cost 0, +2 si Malfunction)'],
['50.HE-c', 'Hero', 'Remove the chit from play if the heroic unit deploys, musters, or is hit', 'D', 'P4:50.HE-c (el chit persiste mientras la unidad vive en el mapa y no recibe hit; desplegar/reunir la quita del mapa)'],
// ---- Interrogation
['50.IN-a', 'Interrogation', 'Each player rolls 1d6', 'D', 'P4:50.IN-a (dos d6)'],
['50.IN-b', 'Interrogation', 'Highest roll may look at all asset cards in their opponent\'s hand', 'D', 'P4:50.IN-b (mira el de mayor tirada y ve toda la mano rival)'],
['50.IN-c', 'Interrogation', 'If tied, only the player with Initiative may look', 'D', 'P4:50.IN-c (empate: el titular)'],
// ---- Medic
['50.ME-a', 'Medic', 'The player with the Fate card may give up possession of it to their opponent to remove a hit marker from one of their units', 'E', 'P4:50.ME-a (decide el que tiene Fate; opciones = sus unidades con hit; quita exactamente un hit y Fate cambia)'],
// ---- Reserves
['50.RE-a', 'Reserves', 'The player with Initiative may receive an immediate reinforcement unit', 'D', 'P4:50.RE-a (se paga y aparece una unidad)'],
['50.RE-b', 'Reserves', 'The new unit must have the exact same name and size (squad or platoon) as a unit pictured in the scenario being played', 'D', 'P4:50.RE-b (claves de unidad = las del escenario, data/scenarios/sN.json, del mismo bando)'],
['50.RE-c', 'Reserves', 'The cost of acquiring the unit is X Initiative, where X equals that unit\'s HE firepower plus AP firepower (front side)', 'D', 'P4:50.RE-c (coste = HE+AP lado frontal; dirigido: ejemplo 36 / 35,29,9,11,13)'],
['50.RE-d', 'Reserves', 'If purchased, the reinforcing unit is placed in the same hex as any friendly Command marker that was on the map at the moment this chit was drawn', 'D', 'P4:50.RE-d (hex = Command propio en el mapa al robar; unidad fresca)'],
['50.RE-e', 'Reserves', 'Their opponent may then do the same (regardless of what the first player chose)', 'D', 'P4:50.RE-e (el rival tiene su ventana aunque el primero declinara)'],
['50.RE-f', 'Reserves', 'Example: ... M4A1 platoon for 36 Initiative (19 AP + 17 HE). The German player has five possible choices: StuG III G platoon 35; StuG III G squad (29); MG 34 squad (9); MG 42 squad (11); or Rifle Platoon (13)', 'D', 'directed D11 (escenario 0: las cinco opciones alemanas y el M4A1 de 36, exactas)'],
// ---- Snap Shot
['50.SS-a', 'Snap Shot', 'The player with Initiative may spend 1 Initiative (regardless of Command status) to activate one unit for an immediate Fire order', 'D', 'P4:50.SS-a (coste 1; una unidad; orden Fire en línea)'],
['50.SS-b', 'Snap Shot', 'The opponent may conduct Return Fire if appropriate', 'D', 'P4:50.SS-b (ventana returnFire del rival; elegibilidad: R5 34.3)'],
// ---- Steady On
['50.SO-a', 'Steady On', 'Return all previously-removed event chits to the cup', 'D', 'P4:50.SO-a (devueltos = retirados previos salvo los que marcan algo)'],
['50.SO-b', 'Steady On', '(any event chits currently marking something in play remain where they are)', 'D', 'P4:50.SO-b (Hero/Weapon Malfunction en juego no vuelven)'],
['50.SO-c', 'Steady On', 'then remove this chit from play as normal', 'D', 'P4:50.SO-c (Steady On queda retirado)'],
['50.SO-d', 'Steady On', 'This event has no other effect', 'D', 'P4:50.SO-d (copa+retirados exactos; sin otros cambios)'],
// ---- Weapon Malfunction
['50.WM-a', 'Weapon Malfunction', 'The player with Initiative may spend 1 Initiative to place this event chit onto any opposing unit in play', 'D', 'P4:50.WM-a (coste 1; unidades enemigas en el mapa; un solo chit)'],
['50.WM-b', 'Weapon Malfunction', 'The next time that unit is activated it costs the opponent +2 Initiative to do so', 'D', 'P4:50.WM-b (activate cost +2 en la siguiente activación, incluida la de Dash/Snap Shot)'],
['50.WM-c', 'Weapon Malfunction', 'the chit is then removed from play', 'D', 'P4:50.WM-c (tras activar la unidad no lleva chit)'],
['50.WM-d', 'Weapon Malfunction', 'If the unit is a platoon that is eliminated while the chit is in play, transfer the chit to one of the two resulting squads', 'D', 'P4:50.WM-d (exactamente una de las dos escuadras)'],
['50.WM-e', 'Weapon Malfunction', '(lectura) una unidad no-pelotón eliminada con el chit lo pierde', 'L', 'limits.json 50.WM-e; P4:50.WM-d-WEAK'],
// ---- decisiones de ambigüedad (lectura)
['50.AM-a', '50 Dash/Hero', '(ambigüedad) Dash/Snap Shot sobre una unidad Hero cuesta 1 (el coste fijo del evento), no 0', 'L', 'limits.json 50.AM-a; P4:50.AM-a-WEAK (coste en línea ∈ {0,1}+2·Malfunction)'],
['50.AM-b', '50 Dash/Snap Shot', '(ambigüedad) la orden en línea de Dash/Snap Shot no permite desplegar/reunir/abandonar: "activate ONE unit"', 'L', 'limits.json 50.AM-b; P4:50.AM-b-WEAK (una sola unidad activada en la orden en línea)'],
['50.AM-c', '50 Weapon Malfunction/Hero', '(ambigüedad) Hero/Weapon Malfunction sólo afectan a la ACTIVACIÓN, no al coste de Return Fire/Op Fire', 'L', 'limits.json 50.AM-c; P4:50.AM-c-WEAK (los costes de reacción siguen el estado de mando: R1 4.32-b)'],
['50.AM-d', '50 Weapon Malfunction', '(ambigüedad) Weapon Malfunction puede elegir cualquier unidad enemiga en el mapa, incluso oculta (lectura literal "any opposing unit in play")', 'L', 'limits.json 50.AM-d; P4:50.AM-d-WEAK (las unidades visibles siempre se ofrecen)'],
// ---- páginas: pies de página y cabeceras (sin efecto)
['PG-a', 'pies', '© 2024 GMT Games, LLC / Fighting Formations: 29th Infantry Division — Playbook / números de página 15-32', 'X', 'cabeceras y pies de página'],
// ---- 1532-fin: material sin efecto de juego
['OB-a', 'ORDER OF BATTLE (1532-1868)', 'Orden de batalla de la 29ª División (unidades y mandos históricos)', 'X', 'texto histórico; las unidades del juego se auditan en el bloque D (units.json)'],
['OB-b', 'ATTACHED UNITS (1869-1937)', 'Unidades agregadas a la división', 'X', 'texto histórico'],
['HN-a', 'HISTORICAL NOTES: America & England (1938-2012)', 'Origen de la división', 'X', 'texto histórico'],
['HN-b', 'HISTORICAL NOTES: Normandy (2013-2184)', 'Notas históricas (escenarios 1-5 por referencia)', 'X', 'texto histórico; las referencias a escenarios se auditan en S1-S4'],
['HN-c', 'HISTORICAL NOTES: Brittany (2185-2378)', 'Notas históricas (escenarios 6-8)', 'X', 'texto histórico'],
['HN-d', 'HISTORICAL NOTES: The West Wall (2379-2400)', 'Notas históricas (escenarios 9-10)', 'X', 'texto histórico'],
['HN-e', 'HISTORICAL NOTES: The Rhineland (2401-2516)', 'Notas históricas (escenarios 11-12)', 'X', 'texto histórico'],
['HN-f', 'HISTORICAL NOTES: The Final Tally (2517-2556)', 'Balance de bajas y condecoraciones', 'X', 'texto histórico'],
['SD-a', 'SCENARIO DESIGN (2557-2781)', 'Ensayo de J. A. Foley sobre diseño de escenarios (cuatro áreas de enfoque, reflexiones) — sin reglas', 'X', 'ensayo del diseñador, sin efecto de juego'],
['CR-a', 'CREDITS (2782-2823)', 'Créditos (diseño, desarrollo, pruebas, producción) y dedicatoria', 'X', 'créditos'],
['SR-a', 'SOURCES & SUGGESTED READING (2824-2941)', 'Bibliografía', 'X', 'bibliografía'],
['IX-a', 'INDEX (2942-3403)', 'Índice de reglas: remite a números de regla del Libro de Reglas, Playbook y Escenarios', 'D', 'P4:IX-a (init estático: cada referencia numérica del índice existe como cabecera de regla en rulebook/playbook/scenarios)'],
['IX-b', 'INDEX', '(excepción) las referencias "13" y "60.52" del índice no tienen cabecera numerada en el texto extraído', 'L', 'limits.json IX-b; P4:IX-b-WEAK'],
// ---- Summary of Orders (3404-3474): resumen de reglas ya auditadas, comprobado por referencia
['SM-all-a', 'SUMMARY ALL [30]', 'Costs 2 Initiative to activate any unit that is Out of Command; 1 if under Tactical Command; 0 if under Mission Command [30.1]', 'R', 'R:30.1-b,30.1-c,30.1-d,4.32-a'],
['SM-all-b', 'SUMMARY ALL [30]', 'Flip activated units to their reverse (white stripe) side. Flip them back after each has performed its activities', 'R', 'R:30.1-f,34.1-b'],
['SM-all-c', 'SUMMARY ALL [30]', 'A turn ends at the conclusion of any order in which no cubes remain on the Order Matrix [21.12]', 'R', 'R:21.12-a'],
['SM-adv-a', 'SUMMARY ADVANCE [31]', 'Infantry are the only unit type that may enter/exit melee during an Advance order', 'R', 'R:31.2-a,31.2-b'],
['SM-adv-b', 'SUMMARY ADVANCE [31]', 'Activated units may move a maximum of 1 hex. Guns/vehicles can pivot once. MPs are ignored. Friendly Command may accompany. Hit marker with circled M: can\'t advance or pivot', 'R', 'R:31.1-b,31.1-d,31.1-f,31.1-g,31.1-i'],
['SM-ass-a', 'SUMMARY ASSAULT [32]', 'Vehicles are the only unit type that may enter/exit melee during an Assault order', 'R', 'R:32.2-a,32.2-b'],
['SM-ass-b', 'SUMMARY ASSAULT [32]', 'Printed Speed halved; MPs as for Move; each unit may fire once by spending 1 MP with -1D (unless in melee); Command may accompany', 'R', 'R:32.1-b,32.1-c,32.1-d,32.1-e,32.1-g'],
['SM-ast-a', 'SUMMARY ASSET [33]', 'Play up to one Asset order from your hand', 'R', 'R:20-d'],
['SM-fir-a', 'SUMMARY FIRE [34]', 'Units with a hit marker containing a circled F can\'t fire; circled M can\'t pivot', 'R', 'R:34.1-a'],
['SM-fir-b', 'SUMMARY FIRE [34]', 'DIRECT: each activated unit may make one fire attack outside its own hex. MELEE: one fire attack at a unit in its own hex', 'R', 'R:34.1-a,34.2-a'],
['SM-rtf-a', 'SUMMARY RETURN FIRE [34.3]', 'Inactive player only: up to one unspent unit may Return Fire at an activated unit that just completed its Fire order', 'R', 'R:34.3-a,34.3-b,34.32-c'],
['SM-rtf-b', 'SUMMARY RETURN FIRE [34.3]', 'Lose 2 Initiative if Out of Command, 1 if Tactical, free if Mission; spent if either die <= ROF; remove Spent at the end of the order', 'R', 'R:34.32-a,34.33-a,34.33-c'],
['SM-mov-a', 'SUMMARY MOVE [35]', 'Guns are the only unit type that may enter/exit melee during a Move order', 'R', 'R:35.6-a'],
['SM-mov-b', 'SUMMARY MOVE [35]', 'Activated units move hex to hex expending MPs; Command may accompany; hit marker circled M can\'t expend MPs', 'R', 'R:35.6-a'],
['SM-rly-a', 'SUMMARY RALLY [36]', 'Attempt to remove hit markers from activated units. Roll >= rally number succeeds; failed attempt with red number eliminates the unit', 'R', 'R:36-c,36-f,36-g,36-h'],
['SM-rly-b', 'SUMMARY RALLY [36]', 'Start with 2d10: -2D if in melee; +1D if stacked with a friendly Command; +1D if Cover of 1 or more', 'R', 'R:36-e,36-e1,36-e2,36-e3'],
['SM-snp-a', 'SUMMARY SNIPER [37]', 'Flip the Sniper marker so your side is face up. Then perform any one order that lies below your side\'s Sniper order', 'R', 'R:37-a,37-b'],
['SM-sup-a', 'SUMMARY SUPPORT [38]', 'Draw X asset cards (as indicated on the Order Matrix)', 'R', 'R:38-a,38-b'],
['SM-opf-a', 'SUMMARY OP FIRE [35.6]', 'Inactive player only: any number of unspent units may Op Fire, one at a time, at an activated unit(s) that just expended any number of MPs during Move or Assault', 'R', 'R:35.6-a,35.6-b,35.61-b'],
['SM-opf-b', 'SUMMARY OP FIRE [35.6]', 'Lose 2 Initiative Out of Command, 1 Tactical, free Mission; AP incurs -1D; spent if either die <= ROF; remove Spent at the end of the order', 'R', 'R:35.62-a,35.62-e,35.63-a,35.63-c'],
];
module.exports = { CLS, C };
if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const out = ['# Cláusulas del bloque P4 — playbook.txt 1390-fin (50 Events, material sin efecto de juego, índice y resumen de órdenes)', '',
    'Generado por `node audit/oracle/clauses/P4.src.js`. Clases: DINAMICA=check en cada paso; SETUP=init; ELECCION-JUGADOR=se comprueba que se OFRECE la opción; FLAVOR=sin efecto; LIMITE=en limits.json con versión débil `-WEAK`; DINAMICA (resumen)=repite una regla ya auditada en otro bloque (se cita su ID).', '',
    'Fuente: Playbook pp. 14-15 (sección 50, rasterizadas) y pp. 16-32 (orden de batalla, notas, índice) y resumen de órdenes de la contraportada. Todo lo no jugable (orden de batalla, notas históricas, ensayo, créditos, bibliografía) está citado por bloque de líneas.', '',
    '| ID | Regla | Cita | Clase | Dónde se comprueba |', '|---|---|---|---|---|'];
  const count = {}; const ids = new Set();
  for (const [id, ref, q, c, w] of C) { if (ids.has(id)) throw new Error('ID duplicado ' + id); ids.add(id); count[CLS[c]] = (count[CLS[c]] || 0) + 1; out.push(`| ${id} | ${ref} | ${q.replace(/\|/g, '/')} | ${CLS[c]} | ${w.replace(/\|/g, '/')} |`); }
  out.push('', `Total: ${C.length} frases/bloques. ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(', '));
  fs.writeFileSync(path.join(__dirname, 'P4.md'), out.join('\n') + '\n');
  const rd = (f) => (fs.existsSync(path.join(__dirname, '..', f)) ? fs.readFileSync(path.join(__dirname, '..', f), 'utf8') : '');
  const chk = rd('checks/P4.js') + rd('directed/P4.js');
  const lim = JSON.parse(rd('limits.json')).filter((l) => l.bloque === 'P4').map((l) => l.id);
  const others = fs.readdirSync(__dirname).filter((f) => /^[RPS]\d\.md$/.test(f) && f !== 'P4.md').map((f) => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
  const miss = [];
  for (const [id, , , c, w] of C) {
    if (['D', 'S', 'F', 'E'].includes(c) && !/^directed/.test(w) && !chk.includes("'" + id + "'")) miss.push('SIN CHECK ' + id);
    if (c === 'L' && !lim.includes(id)) miss.push('SIN limits.json ' + id);
    if (c === 'L' && !chk.includes("'" + id + "-WEAK'")) miss.push('SIN WEAK ' + id);
    if (c === 'R') for (const r of w.replace(/^R:/, '').split(',')) if (!others.includes('| ' + r + ' |')) miss.push(`REF inexistente ${id} -> ${r}`);
  }
  console.log(`P4.md: ${C.length} frases; ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(' '));
  if (miss.length) { console.log(miss.join('\n')); process.exitCode = 1; }
}
