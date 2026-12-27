'use strict';
// Fuente de las cláusulas del bloque P2 (playbook.txt 533-919: 43 Fortificaciones y 44 Acciones especiales). `node audit/oracle/clauses/P2.src.js` regenera P2.md y valida cobertura (checks/directed/limits).
// Texto contrastado con la imagen de las pp. 7-9 del Playbook (pdftoppm -r 100 -f 7 -l 9) y la hoja de ayuda (playaid.pdf). Clases: D=DINAMICA S=SETUP F=FIN E=ELECCION-JUGADOR X=FLAVOR L=LIMITE
const CLS = { D: 'DINAMICA', S: 'SETUP', F: 'FIN', E: 'ELECCION-JUGADOR', X: 'FLAVOR', L: 'LIMITE' };
const C = [
['43-a', '43', 'The specific fortifications found in FF:29 are described in detail below; also shown graphically on the player aid', 'X', 'descripción (hoja de ayuda contrastada: Entrenchments 3(6), Pillbox 5(8), Bunker 8(11))'],
// ---- 43.1 Bunker
['43.11-a', '43.11', 'No more than 1 platoon or 3 same-nationality squads can occupy (be stacked beneath) a Bunker', 'D', 'P2:43.11-a (cada fortificación: ocupación <= 3 escuadras o 1 pelotón, un solo bando; dirigido con pelotón + escuadra)'],
['43.11-b', '43.11', 'Vehicles may never occupy a Bunker – infantry and guns only', 'D', 'P2:43.11-b (ningún vehículo con fort; no se ofrece enterFort a vehículos; autoFort no los mete)'],
['43.11-c', '43.11', 'Units may freely enter a Bunker within their hex only during setup or if activated for an Advance, Assault or Move order', 'D', 'P2:43.11-c (toda entrada en un fort ocurre en despliegue/revelado o con la unidad activada en Advance/Assault/Move; nunca en Fire/Rally/otras)'],
['43.11-d', '43.11', 'Option offered: freely enter (enterFort) the Bunker of its own hex, or decline when moving/advancing into it', 'E', 'P2:43.11-d (enterFort ofrecido con orden Advance/Assault/Move, unidad activada y sitio; noFort ofrecido al entrar en el hex)'],
['43.11-e', '43.11', 'Units inside a Bunker may leave it at any time', 'E', 'P2:43.11-e (leaveFort ofrecido a toda unidad propia dentro de un fort durante su orden; dirigido en prep/act)'],
['43.11-f', '43.11', 'Units sharing a hex with a Bunker marker but not physically stacked underneath it derive no benefit from that Bunker', 'D', 'P2:43.11-f (defensa/melé/aperture sólo con u.fort; el cover de una unidad fuera es el del terreno)'],
['43.12-a', '43.12', 'A Bunker gives its occupants an alternate cover of "8" ("11" instead vs barrages or vs direct fire attacks from its flank fire arc)', 'D', 'P2:43.12-a (cover 8 / 11 en fuego directo desde el frente / flanco, 11 vs barrage)'],
['43.12-b', '43.12', 'As usual, this is not cumulative with other cover in the hex', 'D', 'P2:43.12-b (cover = máximo de terreno/arista/fort, nunca la suma)'],
['43.12-c', '43.12', 'Melee fire attacks vs a unit inside a Bunker suffer -1D', 'D', 'P2:43.12-c (melé: -1D neto si el blanco está en un Bunker)'],
['43.13-a', '43.13', 'A Bunker has a front fire arc (similar to that for vehicles) as defined by its three green arrows; all hexes outside this arc are in the Bunker\'s flank fire arc', 'D', 'P2:43.13-a (geometría propia del arco frontal de 120 grados; usada en cover y apertura)'],
['43.13-b', '43.13', 'A Bunker must always be placed so that each of its six sides clearly faces a hexside of the hex it occupies', 'D', 'P2:43.13-b (facing de Bunker/Pillbox: entero 0..5 en todo momento)'],
['43.13-c', '43.13', 'Once oriented, a Bunker cannot change facing', 'D', 'P2:43.13-c (facing constante salvo orientación inicial: colocación, revelado 6.52 con rf)'],
['43.13-d', '43.13', 'Units inside a Bunker do not have LOS to any hex outside their front fire arc', 'D', 'P2:43.13-d (ningún disparo/Op Fire/Return Fire desde un fort con apertura a un hex fuera del arco frontal; dirigido: no se ofrece)'],
['43.13-e', '43.13', 'Units in a Bunker\'s flank fire arc do have LOS to the Bunker (if not directly to the occupants themselves)', 'D', 'P2:43.13-e (dirigido: un tirador en el flanco del Bunker puede atacar su hex)'],
['43.13-f', '43.13', 'Such units making direct HE fire attacks against the Bunker\'s hex will affect the occupants, who will benefit from the Bunker\'s higher (parenthetical) cover value', 'D', 'P2:43.13-f (fuego HE desde el flanco: los ocupantes defienden con el cover entre paréntesis)'],
// ---- 43.2 Entrenchments
['43.21-a', '43.21', 'No more than 1 platoon or 3 same-nationality squads can occupy (be stacked beneath) Entrenchments', 'D', 'P2:43.11-a (mismo check, tipo entrenchments)'],
['43.21-b', '43.21', 'Vehicles may never occupy Entrenchments: infantry and guns only', 'D', 'P2:43.11-b'],
['43.21-c', '43.21', 'Units may freely enter Entrenchments within their hex only during setup or if activated for an Advance, Assault or Move order', 'D', 'P2:43.11-c'],
['43.21-d', '43.21', 'Units inside Entrenchments may leave them at any time', 'E', 'P2:43.11-e'],
['43.21-e', '43.21', 'Units sharing a hex with an Entrenchments marker but not physically stacked underneath it derive no benefit', 'D', 'P2:43.11-f'],
['43.22-a', '43.22', 'Entrenchments give their occupants an alternate cover of "3" ("6" instead vs barrages)', 'D', 'P2:43.22-a (cover 3 en fuego directo desde cualquier arco, 6 vs barrage)'],
['43.22-b', '43.22', 'As usual, this is not cumulative with other cover in the hex', 'D', 'P2:43.12-b'],
['43.22-c', '43.22', 'Melee fire attacks vs a unit inside Entrenchments suffer -1D', 'D', 'P2:43.12-c'],
// ---- 43.3 Mines
['43.3-a', '43.3', 'Mines markers are found on the back of Sighting markers', 'S', 'P2:43.3-a (todo marcador mines nace del revelado de un Sighting con contenido mines; init: sólo hay Sighting con mines en escenarios con regla A)'],
['43.3-b', '43.3', 'When a Mines marker is revealed, the owning player may keep it in the original Sighting marker\'s hex or place it into any of the six adjacent hexes', 'E', 'P2:43.3-b (ventana placeMines: ofrece exactamente el hex y sus vecinos del mapa, al dueño; el marcador queda a distancia <= 1)'],
['43.3-c', '43.3', 'Design Note (shifting Mines, seven hexes)', 'X', 'nota de diseño'],
['43.3-d', '43.3', 'Once revealed, each Mines marker attacks every unit (enemy or friendly) that moves or advances into or out of its hex', 'D', 'P2:43.3-d (por cada move/advance de una unidad: un ataque por marcador Mines en el hex de origen y en el de destino; de ambos bandos; ninguno sin movimiento)'],
['43.3-e', '43.3', 'This includes the moving/advancing units that caused the Mines to be revealed initially', 'D', 'P2:43.3-e (Mines reveladas por un movimiento y colocadas en el hex que la unidad pisó/abandonó: atacan a ese movimiento; dirigido y dinámico)'],
['43.3-f', '43.3', 'A mine attack uses the procedure of a melee fire attack [34.2]', 'D', 'P2:43.3-f (fila Mines de la tabla de melé, dados 2d10 +/-D por columna/fortificación, impacto con suma >= TN, hit marker; R5:34.T-mines)'],
['43.3-g', '43.3', 'Units that were already in a Mines hex at the moment another unit enters/exits the hex are immune to that mine attack', 'D', 'P2:43.3-g (ningún evento mines contra una unidad que no se movió en esa acción)'],
['43.3-h', '43.3', 'Hindrances (default included) are ignored for all mine attacks', 'D', 'P2:43.3-h (impacto sin hindrance: dados 1 impactan; con Smoke en el hex igual)'],
['43.3-i', '43.3', 'If a platoon is eliminated as it leaves a mined hex, its two resulting squads are still placed in the hex it was entering', 'D', 'P2:43.3-i (squads de un pelotón eliminado por minas al salir quedan en el hex destino; dirigido)'],
['43.3-j', '43.3', 'A fresh unit that becomes hit while leaving a mined hex is still placed in the hex it was entering', 'D', 'P2:43.3-j (unidad golpeada por minas al salir queda en el hex destino con su hit marker; dirigido)'],
['43.3-k', '43.3', 'It made it but now has a casualty to contend with', 'X', 'texto de ambientación'],
['43.3-l', '43.3', 'Squads replacing a platoon eliminated by mines at its origin hex are not themselves attacked by mines of the entered hex (reading: replacements are "placed", not "moved")', 'L', 'limits.json 43.3-l; P2:43.3-l-WEAK'],
// ---- 43.4 Pillbox
['43.4-a', '43.4', 'Pillboxes use all the same rules as for Bunkers (stacking, vehicles, entry/exit, flank arc and apertures, -1D melee)', 'D', 'P2:43.11-a..43.13-f aplicados también a pillbox (mismos checks por tipo)'],
['43.4-b', '43.4', 'except that a Pillbox\'s normal cover is "5" and its barrage/flank fire cover is "8"', 'D', 'P2:43.4-b (cover 5 / 8 en fuego frontal / flanco o barrage)'],
// ---- 43.5 Roadblock / 43.6 Wire
['43.5-a', '43.5', 'Roadblock markers are found on the back of Sighting markers; once revealed, a hex containing a Roadblock has the following effects on move costs', 'D', 'P2:43.5-a (marcador roadblock sólo por revelado; efectos sólo tras el revelado)'],
['43.5-b', '43.5', 'Roadblock - Leg: move cost doubled when entering the hex', 'D', 'P2:43.5-b (coste del hex x2 al entrar a pie con Move/Assault; Advance sin coste; dirigido y dinámico)'],
['43.5-c', '43.5', 'Roadblock - Track: not applicable; tracked vehicles may only Advance into or out of a hex containing a Roadblock', 'D', 'P2:43.5-c (ningún move/assault de oruga hacia/desde un hex con Roadblock)'],
['43.5-d', '43.5', 'Roadblock - Wheel: impassable', 'D', 'P2:43.5-d (ninguna acción de ruedas entra en un hex con Roadblock, ni por carretera)'],
['43.6-a', '43.6', 'Wire markers are found on the back of Sighting markers; once revealed, a hex containing Wire has the following effects on move costs', 'D', 'P2:43.6-a (marcador wire sólo por revelado)'],
['43.6-b', '43.6', 'Wire - Leg: not applicable; such units may only Advance into or out of a hex containing Wire', 'D', 'P2:43.6-b (ningún move/assault de infantería/cañón hacia/desde un hex con Wire)'],
['43.6-c', '43.6', 'Wire - Track: doubled when entering the hex', 'D', 'P2:43.6-c (coste del hex x2 al entrar de oruga)'],
['43.6-d', '43.6', 'Wire - Wheel: impassable', 'D', 'P2:43.6-d (ninguna acción de ruedas entra en un hex con Wire)'],
['43.6-e', '43.6', 'The cost of Roadblock/Wire doubles the cost of the terrain being entered (road cost along a road); hexside and level surcharges are added on top (reading of 35.1: "move cost of the terrain in that hex... an additional cost may be assessed")', 'L', 'limits.json 43.6-e; P2:43.6-e-WEAK'],
// ---- 44 Acciones especiales
['44-a', '44', 'Special actions are described in alphabetical order; also in condensed form on the player aid', 'X', 'descripción'],
['44-b', '44', '"Remember: A unit must be fresh (no hit marker attached) in order to perform any special action"', 'D', 'P2:44-b (acción especial sólo con unidad fresca: fire/opFire/returnFire/melee/unhook)'],
['44-c', '44', 'Each special action is denoted on a unit by a capital letter and only a unit showing that letter on its current face may use it (A, F, H, L, S, U)', 'D', 'P2:44-c (letra presente en la cara activa/inactiva de la unidad según u.activated)'],
['44.1-a', '44.1', 'APCR: the owning player must discard one asset from their hand during step 2 of a direct fire attack by that unit', 'D', 'P2:44.1-a (exactamente un descarte del bando tirador, de su mano; ninguno si no hay APCR)'],
['44.1-b', '44.1', 'APCR: the unit must be fresh and must be firing AP at a range of 8 or less', 'D', 'P2:44.1-b (APCR sólo con munición AP y alcance <= 8, unidad fresca)'],
['44.1-c', '44.1', 'APCR may only be used once per attack', 'D', 'P2:44.1-c (un evento fire con special APCR = un único descarte)'],
['44.1-d', '44.1', 'APCR: for that shot (only) the firing unit\'s FP is increased by +8 at range 1, +7 at range 2 ... +1 at range 8', 'D', 'P2:44.1-d (FP = base AP + (9 - alcance); dirigido con la tabla completa 1..8; el siguiente disparo vuelve a la base)'],
['44.1-e', '44.1', 'APCR is a player option: the special action (and which asset to discard) is chosen by the player', 'E', 'P2:44.1-e (se OFRECE APCR a toda unidad que cumple los requisitos; nunca si no los cumple; el activo descartado es el elegido)'],
['44.1-f', '44.1', 'Design Note (APCR)', 'X', 'nota de diseño'],
['44.2-a', '44.2', 'Flamethrower: the unit must be fresh and the US player must discard one asset of their choice at the start of a fire attack (direct or melee) by that unit', 'D', 'P2:44.2-a (sólo el bando US; un descarte (o cesión de Fate); ataque directo o melé)'],
['44.2-b', '44.2', 'If the US player gives up possession of the Fate card to their opponent, they put the asset card back in their hand rather than into the discard pile; decided when the special action is announced', 'E', 'P2:44.2-b (variante fateReturn: Fate pasa al rival y la carta sigue en la mano; sólo si el US tiene Fate)'],
['44.2-c', '44.2', 'Flamethrower may only be used once per attack', 'D', 'P2:44.2-c (un descarte y un efecto de lanzallamas por ataque)'],
['44.2-d', '44.2', 'The US player immediately chooses any one enemy unit or Sighting marker in the same or an adjacent hex', 'E', 'P2:44.2-d (flameTarget: candidatos exactamente las unidades/Sighting enemigos del hex y adyacentes; blanco fuera de ellos rechazado)'],
['44.2-e', '44.2', 'If it\'s a fresh unit, it is hit — draw a random hit marker for it', 'D', 'P2:44.2-e (evento flame effect hit + hit marker; sin tirada de defensa)'],
['44.2-f', '44.2', 'If it\'s a hit unit, it is eliminated [3.31]', 'D', 'P2:44.2-f (flame effect eliminate + eliminated; pelotón -> dos escuadras)'],
['44.2-g', '44.2', 'If it\'s a Sighting Marker, reveal it [6.4]', 'D', 'P2:44.2-g (flame reveal + evento reveal)'],
['44.2-h', '44.2', 'The US player then proceeds with the fire attack as normal', 'D', 'P2:44.2-h (tras el efecto, evento fire/melee con las reglas normales)'],
['44.2-i', '44.2', 'Design Note (Crocodile)', 'X', 'nota de diseño'],
['44.3-a', '44.3', 'HEAT: the owning player must discard one asset of their choice from their hand during step 2 of a direct fire attack by that unit', 'D', 'P2:44.3-a (exactamente un descarte; sólo el bando tirador)'],
['44.3-b', '44.3', 'HEAT: the unit must be fresh and must be firing AP; HEAT may only be used once per attack', 'D', 'P2:44.3-b (sólo AP, fresca, un uso)'],
['44.3-c', '44.3', 'HEAT: the firing unit\'s FP is increased by 8 for that shot (only)', 'D', 'P2:44.3-c (FP = base AP + 8 a cualquier alcance)'],
['44.3-d', '44.3', 'HEAT is a player option offered when the prerequisites are met', 'E', 'P2:44.1-e (misma comprobación de oferta con HEAT)'],
['44.3-e', '44.3', 'Design Note (HEAT)', 'X', 'nota de diseño'],
['44.4-a', '44.4', 'LMG: the unit must be fresh and the owning player must discard one asset of their choice during step 2 of a direct fire attack by that unit', 'D', 'P2:44.4-a (un descarte (o Fate), unidad fresca con L)'],
['44.4-b', '44.4', 'If the player gives up possession of the Fate card to their opponent, they put the asset card back in their hand rather than in the discard pile; decided when LMG is announced', 'E', 'P2:44.2-b (mismo check con LMG, cualquier bando)'],
['44.4-c', '44.4', 'LMG may only be used once per attack', 'D', 'P2:44.4-c (un descarte por ataque con LMG)'],
['44.4-d', '44.4', 'The firing unit\'s printed range is increased by one for that shot (only)', 'D', 'P2:44.4-d (bandas de alcance con alcance impreso + 1: normal <= p+1, largo <= 2(p+1), extremo <= 3(p+1))'],
['44.4-e', '44.4', 'Example: a German Rifle unit would temporarily be raised to a base range of 4 instead of 3 (long range 8 and extreme range 12)', 'D', 'P2:44.4-e (ejemplo oficial: dirigido de alcances 4/5/8/9/12/13 con y sin LMG)'],
['44.4-f', '44.4', 'Design Notes (BAR, German rifle squad MG)', 'X', 'nota de diseño'],
['44.5-a', '44.5', 'Smoke: denoted by "S"; this capability only appears on a unit\'s activated side — smoke is not available during Op Fire or Return Fire', 'D', 'P2:44.5-a (ningún fire special SMOKE en modo opfire/return; ni ofrecido; la cara activa lleva S)'],
['44.5-b', '44.5', 'Smoke: the owning player must discard one asset from their hand during step 2 of a direct fire attack (never melee) and announce "smoke" instead of AP or HE', 'D', 'P2:44.5-b (un descarte; nunca en melé: no se ofrece melee SMOKE)'],
['44.5-c', '44.5', 'Smoke: the unit must be fresh; Smoke may only be used once per attack', 'D', 'P2:44.5-c'],
['44.5-d', '44.5', 'Effect: the active player determines, then rolls, attack dice for the attack as normal', 'D', 'P2:44.5-d (dados de ataque con modificadores normales: tamaño y hindrance como un disparo)'],
['44.5-e', '44.5', 'If the shot misses due to hindrance, there is no effect', 'D', 'P2:44.5-e (miss: ni smoke ni defensas)'],
['44.5-f', '44.5', 'Otherwise, a "5" Smoke marker is placed in the target hex and the fire attack ends with no further effect (exception: White Phosphorus [41.21])', 'D', 'P2:44.5-f (evento smoke fuerza 5 en el hex objetivo; sin defense/hit; WP: ver P1:41.21)'],
['44.5-g', '44.5', 'Smoke is a player option (also the choice of WP for the US) offered when the prerequisites are met', 'E', 'P2:44.1-e (oferta con SMOKE; wp sólo US)'],
['44.6-a', '44.6', 'Unhook: the unit must be fresh and must expend 6 MPs while activated for a Move or Assault order', 'D', 'P2:44.6-a (unhook sólo con unidad fresca, orden Move/Assault, >= 6 MP; el MP pagado es 6)'],
['44.6-b', '44.6', 'This MP expenditure cannot be combined with another expenditure and can elicit Op Fire from the opponent', 'D', 'P2:44.6-b (ventana opFire sobre el hex de la unidad tras el unhook; sin otro movimiento en la misma acción)'],
['44.6-c', '44.6', 'The vehicle unit is immediately (before any Op Fire) removed from the map and replaced in the same hex with the gun unit listed in brackets', 'D', 'P2:44.6-c (la unidad desaparece; el cañón de su unhook en el mismo hex antes de cualquier reacción)'],
['44.6-d', '44.6', 'The replacement unit must be the same size as the removed unit (platoon or squad)', 'D', 'P2:44.6-d (size de la sustituta = size de la retirada)'],
['44.6-e', '44.6', 'The replacement unit must be placed so as to have a fire arc opposite that of the removed transport', 'D', 'P2:44.6-e (facing = facing + 3)'],
['44.6-f', '44.6', 'The replacement unit is still considered activated for the current order and to have already spent as many MPs as that of the removed unit', 'D', 'P2:44.6-f (activated, forma parte de la orden; MP = velocidad de la orden - MP gastados por el transporte)'],
['44.6-g', '44.6', 'Design Note (unhook; 0-MP guns)', 'X', 'nota de diseño'],
];
module.exports = { CLS, C };
if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const out = ['# Cláusulas del bloque P2 — playbook.txt 533-919 (43 Fortificaciones, 44 Acciones especiales)', '',
    'Generado por `node audit/oracle/clauses/P2.src.js`. Clases: DINAMICA=check en cada paso; SETUP=init; FIN=end; ELECCION-JUGADOR=se comprueba que se OFRECE la opción; FLAVOR=sin efecto; LIMITE=en limits.json con versión débil `-WEAK`.', '',
    'Fuente: Playbook pp. 7-9 (rasterizadas) y hoja de ayuda. Las tablas (cover de fortificaciones, arco frontal de 120 grados, bandas de alcance, bonificaciones de APCR) se escriben en `checks/P2.js` desde el texto.', '',
    '| ID | Regla | Cita | Clase | Dónde se comprueba |', '|---|---|---|---|---|'];
  const count = {}; const ids = new Set();
  for (const [id, ref, q, c, w] of C) { if (ids.has(id)) throw new Error('ID duplicado ' + id); ids.add(id); count[CLS[c]] = (count[CLS[c]] || 0) + 1; out.push(`| ${id} | ${ref} | ${q.replace(/\|/g, '/')} | ${CLS[c]} | ${w.replace(/\|/g, '/')} |`); }
  out.push('', `Total: ${C.length} frases. ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(', '));
  fs.writeFileSync(path.join(__dirname, 'P2.md'), out.join('\n') + '\n');
  const rd = (f) => (fs.existsSync(path.join(__dirname, '..', f)) ? fs.readFileSync(path.join(__dirname, '..', f), 'utf8') : '');
  const chk = rd('checks/P2.js') + rd('directed/P2.js');
  const lim = fs.existsSync(path.join(__dirname, '..', 'limits.json')) ? JSON.parse(rd('limits.json')).filter((l) => l.bloque === 'P2').map((l) => l.id) : [];
  const miss = [];
  for (const [id, , , c] of C) {
    if (['D', 'S', 'F', 'E'].includes(c) && !chk.includes("'" + id + "'")) miss.push('SIN CHECK ' + id);
    if (c === 'L' && !lim.includes(id)) miss.push('SIN limits.json ' + id);
    if (c === 'L' && !chk.includes("'" + id + "-WEAK'")) miss.push('SIN WEAK ' + id);
  }
  console.log(`P2.md: ${C.length} frases; ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(' '));
  if (miss.length) { console.log(miss.join('\n')); process.exitCode = 1; }
}
