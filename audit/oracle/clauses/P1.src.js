'use strict';
// Fuente de las cláusulas del bloque P1 (playbook.txt 1-533: 41 Reglas generales y 42 Terreno). `node audit/oracle/clauses/P1.src.js` regenera P1.md y valida cobertura (checks/directed/limits).
// Clases: D=DINAMICA S=SETUP F=FIN E=ELECCION-JUGADOR X=FLAVOR L=LIMITE
const CLS = { D: 'DINAMICA', S: 'SETUP', F: 'FIN', E: 'ELECCION-JUGADOR', X: 'FLAVOR', L: 'LIMITE' };
const C = [
['41-a', '41', 'Rules in the Playbook are the "Exclusive Rules"; they take precedence over the Core Rules when in conflict', 'X', 'criterio de lectura (se aplica en cada ID: el Playbook manda sobre el Terrain Chart del reglamento)'],
['41.1-a', '41.1', 'All other Core Rule mechanics [20-26] function in this game without modification', 'X', 'remisión (R2/R3/R4: 20-26)'],
['41.1-b', '41.1', 'Other components in this game function as per the Core Rules [1-10]', 'X', 'remisión (R1)'],
['41.11-a', '41.11', 'Two Comm Trench markers, used only in scenario 7', 'S', 'P1:41.11-a (init: sólo el escenario 7 tiene marcadores commTrenchMarker, como mucho 2)'],
['41.12-a', '41.12', 'Twelve Inside Crater markers, used only in scenario 8 [42.42]', 'D', 'P1:41.12-a (nunca más de 12 unidades con insideCrater; sólo en el escenario 8)'],
['41.13-a', '41.13', 'Two types of Breach marker: bocage (42.12) and tank obstacle (42.81)', 'D', 'P1:41.13-a (S.breaches sólo contiene bocage/tankObstacle —y trench de 7.C— sobre aristas con ese terreno)'],
['41.21-a', '41.21', 'Whenever the US player would place a "5" Smoke marker in a hex (Asset card or Special Action), they have the option of placing a "2" Smoke marker instead', 'E', 'P1:41.21-a (se OFRECE la variante WP sólo al US y sólo cuando coloca "5"; el GE nunca)'],
['41.21-b', '41.21', 'If they do, they make an immediate 11-FP HE attack in that hex', 'D', 'P1:41.21-b (evento smoke de fuerza 2 seguido de wpAttack con at = 11 + 2d10)'],
['41.21-c', '41.21', 'No cover or die modifiers of any kind apply to this attack', 'D', 'P1:41.21-c (cada evento wp: dt = 2d10 + defensa, sin cover; hit sii dt < at; todos los del hex defienden)'],
['41.21-d', '41.21', 'Design Note (WP)', 'X', 'nota de diseño'],
['41.21-e', '41.21', 'Per-marker option: each "5" Smoke marker placed is a separate placement (barrage places seven)', 'E', 'P1:41.21-e (cada colocación de smoke de un barrage/Smoke Grenades puede ser WP o no, independientemente)'],
['41.22-a', '41.22', 'Whenever the US player plays any "Battery" Asset card, if the Air Support marker is on the US side they may place the Spotting Round into any hex of the map (instead of within LOS of a friendly Command marker)', 'E', 'P1:41.22-a (dirigido: con Air Support US y carta Battery, SR aceptado en cualquier hex; con Air Support GE o carta no Battery, sólo a la vista del spotter)'],
['41.22-b', '41.22', 'Only the US player, only Battery assets (Light Mortars and aircraft are not "Battery")', 'D', 'P1:41.22-b (dirigido: GE con Air Support GE no obtiene la excepción)'],
['41.22-c', '41.22', 'Design Note (Piper Cubs)', 'X', 'nota de diseño'],
['41.31-a', '41.31', 'Three Support orders: Division 4 US / 3 GE, Regiment 3/2, Battalion 2/1 assets', 'D', 'P1:41.31-a (robo = cantidad por orden y bando; ver también R6:38-a)'],
['41.31-b', '41.31', 'Other orders function without modification as per Core Rules [30-38]', 'X', 'remisión (R4-R6)'],
['41.31-c', '41.31', 'Design notes: easier and more lucrative for the American player to acquire asset cards', 'L', 'limits.json 41.31-c; P1:41.31-c-WEAK'],
['41.31-d', '41.31', 'Design notes: positions of the other orders on the US side of the Order Matrix differ from German (US Assault costs more than Move or Advance; US Move costs a bit more; US Rally easier)', 'L', 'limits.json 41.31-d; P1:41.31-d-WEAK'],
['41.31-e', '41.31', 'Design notes: US units slightly lower morale on activated side and/or higher when unactivated; higher firepower than comparable enemy units', 'L', 'limits.json 41.31-e; P1:41.31-e-WEAK'],
['42-a', '42', 'Terrain described in detail below; also on the Terrain Chart', 'X', 'descripción'],
['42.1-a', '42.1', 'Bocage Leg Move Cost: +2 to cross', 'D', 'P1:42.1-a (move/advance por arista bocage: coste = hex + 2)'],
['42.1-b', '42.1', 'Bocage Track Move Cost: +6 and a Bog Check to cross', 'D', 'P1:42.1-b (coste = hex + 6 y evento bog)'],
['42.1-c', '42.1', 'Bocage Wheel Move Cost: impassable (except along a road)', 'D', 'P1:42.1-c (ningún move/advance de ruedas por bocage sin carretera; con carretera, coste de carretera)'],
['42.1-d', '42.1', 'Bocage Cover: none; or 4 if a direct fire attack crosses a bocage hexside as it enters the target hex', 'D', 'P1:42.1-d (cover del defensor >= 4 si la cuerda entra por una arista de bocage; igual al del hex en otro caso)'],
['42.1-e', '42.1', 'Bocage LOS: 5 hindrance (only if the hexside is not one of the six hexsides of the sighter\'s or the target\'s hex)', 'D', 'P1:42.1-e (hindrance del disparo >= 5 con cuerda cruzando bocage ajeno; = lo esperado sin él)'],
['42.1-f', '42.1', 'Hexside Terrain: bocage defines the terrain along hexsides, not the hex itself', 'D', 'P1:42.1-f (el tipo/cover/coste del hex no cambian por sus aristas; el cover 4 sólo vale al cruzar)'],
['42.11-a', '42.11', 'Whenever a tracked vehicle crosses a bocage hexside (including during an Advance order), its owner must immediately draw one hit marker at random from the cup', 'D', 'P1:42.11-a (todo cruce de bocage de un vehículo oruga —Move/Assault/Advance— genera exactamente un evento bog; ningún otro vehículo lo hace)'],
['42.11-b', '42.11', 'The draw is made before any Op Fire or other reaction in the hex it would be entering', 'D', 'P1:42.11-b (bog antes de fire/opFire en la misma transición; la ventana se abre después)'],
['42.11-c', '42.11', 'If it shows "Immobilized" on its vehicle side, place it on that vehicle in the hex it was attempting to leave, where it must end its movement', 'D', 'P1:42.11-c (vehículo inmovilizado queda en el hex de origen con Immobilized, sin MP)'],
['42.11-d', '42.11', 'If during Move or Assault the MPs are considered spent so Op Fire by the opponent is allowed', 'D', 'P1:42.11-d (tras bog fallido en Move/Assault se abre ventana de Op Fire si hay tiradores; ver R6:35.6-a)'],
['42.11-e', '42.11', 'If "Immobilized" is not drawn, put the marker back in the cup; the vehicle successfully crosses', 'D', 'P1:42.11-e (copa conservada: 78 marcadores; el vehículo entra en el hex destino)'],
['42.11-f', '42.11', 'The draw is random: probability = proportion of Immobilized (vehicle side) markers in the cup', 'D', 'P1:42.11-f (test estadístico en finish)'],
['42.11-g', '42.11', 'Along a road crossing the bocage hexside the road cost applies instead (24.8); lectura: no hay hexside que cruzar, sin Bog Check', 'L', 'limits.json 42.11-g; P1:42.11-g-WEAK'],
['42.12-a', '42.12', 'During a Move order (only), the active player may discard an asset card', 'E', 'P1:42.12-a (breach sólo ofrecido en Move y sólo con carta en mano)'],
['42.12-b', '42.12', 'If they do, an activated tracked vehicle may spend all of its available MPs (exception: 1 MP to first pivot in place) to cross a bocage hexside', 'D', 'P1:42.12-b (breach: un descarte, MP restantes 0; sólo vehículos oruga activados)'],
['42.12-c', '42.12', 'If the vehicle isn\'t immobilized by the Bog Check, place a Bocage Breach marker on the hexside crossed', 'D', 'P1:42.12-c (breach en S.breaches sólo si no se inmovilizó)'],
['42.12-d', '42.12', 'For the rest of the game that hexside is clear instead of bocage for all movement (but not LOS or cover) purposes', 'D', 'P1:42.12-d (con breach: coste/Bog como terreno limpio; LOS y cover siguen siendo de bocage)'],
['42.12-e', '42.12', 'Design Note (Culin device)', 'X', 'nota de diseño'],
['42.2-a', '42.2', 'Bridges have no game effect; decoration where a road crosses difficult terrain', 'D', 'P1:42.2-a (sin tipo "bridge" en datos; el cruce por carretera de arista de arroyo cuesta como carretera, nunca más)'],
['42.3-a', '42.3', 'Comm Trench Leg Move Cost: 2 (but see 42.31)', 'D', 'P1:42.3-a (estático y dinámico: entrar en commTrench sin arista de trinchera = 2)'],
['42.3-b', '42.3', 'Comm Trench Track and Wheel Move Cost: impassable', 'D', 'P1:42.3-b (ningún vehículo entra en commTrench salvo carretera)'],
['42.3-c', '42.3', 'Comm Trench Cover: 3; or 6 versus barrages', 'D', 'P1:42.3-c (defense.cover 3 y barrageRoll.cover 6 en hex commTrench)'],
['42.3-d', '42.3', 'Comm Trench LOS: clear', 'D', 'P1:42.3-d (hindrance sin aportación del hex commTrench)'],
['42.31-a', '42.31', 'A leg unit may move along a trench (cross a hexside containing a trench) by paying only 1 MP (instead of 2)', 'D', 'P1:42.31-a (arista trench / breach 7.C: coste 1 + niveles para infantería y cañones)'],
['42.31-b', '42.31', 'and ignoring any Mines, Roadblock or Wire in both hexes', 'D', 'P1:42.31-b (sin ataques de Mines y sin recargo de Wire/Roadblock por la trinchera)'],
['42.31-c', '42.31', 'as well as any other terrain along that hexside', 'D', 'P1:42.31-c (sin recargo de bocage/arroyo/obstáculo en esa arista)'],
['42.31-d', '42.31', 'Design Note (trenches)', 'X', 'nota de diseño'],
['42.4-a', '42.4', 'Craters Leg Move Cost: 1', 'D', 'P1:42.4-a (estático/dinámico)'],
['42.4-b', '42.4', 'Craters Track Move Cost: 2 and a Bog Check; Wheel: 3 and a Bog Check', 'D', 'P1:42.4-b (coste y evento bog kind craters)'],
['42.4-c', '42.4', 'Craters Cover: 0; or -1 if the unit is activated for a Move or Assault order', 'D', 'P1:42.4-c (defense.cover en hex con cráteres, fuera de Inside Crater)'],
['42.4-d', '42.4', 'Craters LOS: clear (but see 42.42)', 'D', 'P1:42.4-d (hindrance sin aportación del hex de cráteres)'],
['42.41-a', '42.41', 'Whenever a vehicle enters a craters hex (incl. Advance and along a road), its owner must immediately draw one hit marker at random', 'D', 'P1:42.41-a (cada entrada de vehículo en hex de cráteres = un evento bog craters; cualquier vehículo, también por carretera)'],
['42.41-b', '42.41', 'Before any Op Fire or other reaction in the hex', 'D', 'P1:42.41-b (bog antes de la ventana de Op Fire)'],
['42.41-c', '42.41', 'If Immobilized: place it on that vehicle in the crater hex, where it must end its movement', 'D', 'P1:42.41-c (el vehículo queda en el hex de cráteres, Immobilized, sin MP)'],
['42.41-d', '42.41', 'If not: put the marker back in the cup; the vehicle successfully navigates', 'D', 'P1:42.41-d (copa conservada)'],
['42.42-a', '42.42', 'If activated for a Move or Assault order, an Infantry unit (only) in a crater hex may spend 2 MPs to physically enter or leave crater cover', 'E', 'P1:42.42-a (insideCrater ofrecido sólo a infantería en hex de cráteres con orden Move/Assault y >= 2 MP; coste 2 MP)'],
['42.42-b', '42.42', 'An infantry unit activated for Advance may freely enter or leave crater cover: it cannot do both in the same order', 'E', 'P1:42.42-b (en Advance, gratis y como mucho un cambio por orden)'],
['42.42-c', '42.42', 'Entering: place Inside Crater marker atop it; leaving: remove it', 'D', 'P1:42.42-c (insideCrater = enter tras la acción; se pierde al abandonar el hex)'],
['42.42-d', '42.42', 'A unit underneath an Inside Crater marker has no LOS to any hex other than its own (and vice versa)', 'D', 'P1:42.42-d (ninguna unidad con insideCrater dispara a otro hex ni es objetivo desde otro hex)'],
['42.42-e', '42.42', 'and is unaffected by all direct fire attacks into its hex', 'D', 'P1:42.42-e (no hay defense/hit sobre unidades insideCrater por fuego directo)'],
['42.42-f', '42.42', 'Leaving crater cover while moving out of the hex costs the 2 MP of leaving cover', 'D', 'P1:42.42-f (move desde insideCrater cuesta el coste normal + 2)'],
['42.42-g', '42.42', 'Barrage and melee are not direct fire: an Inside Crater unit is still affected (decisión de lectura)', 'L', 'limits.json 42.42-g; P1:42.42-g-WEAK'],
['42.42-h', '42.42', 'Design Note (craters)', 'X', 'nota de diseño'],
['42.5-a', '42.5', 'Field Leg Move Cost 1.5, Track 1, Wheel 2.5', 'D', 'P1:42.5-a (estático sobre todos los hexes field y dinámico)'],
['42.5-b', '42.5', 'Field Cover 0; LOS 3 hindrance', 'D', 'P1:42.5-b (cover y hindrance ≥ 3 a través de field)'],
['42.6-a', '42.6', 'Railways have no game effect', 'D', 'P1:42.6-a (sin tipo "railway" en datos; costes sólo por tipo/carretera)'],
['42.7-a', '42.7', 'Stream Leg Move Cost: +3 to cross', 'D', 'P1:42.7-a'],
['42.7-b', '42.7', 'Stream Track +6, Wheel +9 to cross', 'D', 'P1:42.7-b'],
['42.7-c', '42.7', 'Stream Cover: none; LOS: clear', 'D', 'P1:42.7-c (cover y hindrance sin cambio por arroyos)'],
['42.7-d', '42.7', 'Hexside terrain: along hexsides, not the hex itself', 'D', 'P1:42.7-a'],
['42.8-a', '42.8', 'Tank Obstacle Leg Move Cost: +1 to cross', 'D', 'P1:42.8-a'],
['42.8-b', '42.8', 'Tank Obstacle Track and Wheel: impassable', 'D', 'P1:42.8-b (ningún vehículo cruza sin breach; sin carretera)'],
['42.8-c', '42.8', 'Tank Obstacle Cover: none; or 1 if a direct fire attack crosses a tank obstacle hexside as it enters the target hex', 'D', 'P1:42.8-c'],
['42.8-d', '42.8', 'Tank Obstacle LOS: 2 hindrance (only if hexside not one of the six hexsides of sighter\'s/target\'s hex)', 'D', 'P1:42.8-d'],
['42.8-e', '42.8', 'Design Note (dragon\'s teeth)', 'X', 'nota de diseño'],
['42.8-f', '42.8', 'No road exception is given for tank obstacle hexsides (42.1 gives one for wheels; 42.8 does not): lectura decidida: se paga también a lo largo de una carretera (la zanja corta la carretera; hace falta brecha)', 'D', 'P1:42.8-f (estático: cruce por carretera con coste de carretera + recargo; vehículos impasables)'],
['42.81-a', '42.81', 'During a Move order (only), the active player may discard an asset card', 'E', 'P1:42.81-a (breachObstacle sólo en Move, con carta)'],
['42.81-b', '42.81', 'If they do, an activated tracked vehicle or Engineer infantry may spend all available MPs (vehicle: 1 MP first to pivot) to place an Obstacle Breach marker onto a tank obstacle hexside of its hex', 'D', 'P1:42.81-b (un descarte; MP 0; sólo oruga activada o infantería Engineer; arista de su hex con obstáculo)'],
['42.81-c', '42.81', 'For the rest of the game that hexside is clear instead of tank obstacle for movement (not LOS or cover)', 'D', 'P1:42.81-c (S.breaches[arista] = tankObstacle; movimiento como limpio; LOS/cover siguen)'],
['42.81-d', '42.81', 'Design Note (demolitions)', 'X', 'nota de diseño'],
['42.9-a', '42.9', 'Woods Leg Move Cost 2', 'D', 'P1:42.9-a (estático/dinámico)'],
['42.9-b', '42.9', 'Woods Track/Wheel: impassable if center dot lies atop woods artwork (unless entering/exiting along a road); otherwise 2 / 3', 'D', 'P1:42.9-b (estático: coste esperado en todos los hexes woods)'],
['42.9-c', '42.9', 'Woods Cover 2; LOS obstacle, creates one blind hex', 'D', 'P1:42.9-c (cover 2 en woods)'],
['42.91-a', '42.91', 'The target number of any artillery barrage (only - never aircraft) against a woods hex is decreased by 2, even if units use an alternate means of cover', 'D', 'P1:42.91-a (TN del barrageRoll en hex woods: -2 sólo con artillería; se compara con el mismo disparo en terreno abierto)'],
['42.91-b', '42.91', 'Example: US Light Mortar barrage into woods with a German Rifle squad (morale 11): TN 24; with Pillbox TN 30', 'D', 'P1:42.91-b (dirigido numérico exacto)'],
['42.92-a', '42.92', 'Vehicles cannot cross any hexside entirely covered by woods artwork', 'D', 'P1:42.92-a (estático: fullArtworkSides rechazados; ver R3:24.91-a)'],
['42.92-b', '42.92', 'Vehicles must always be In Column while occupying any woods hex, however briefly [24.10]', 'D', 'P1:42.92-b (vehículo en woods siempre column, incluso con opFire abierto)'],
];
module.exports = { CLS, C };
if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const out = ['# Cláusulas del bloque P1 — playbook.txt 1-533 (41 Reglas generales, 42 Terreno)', '',
    'Generado por `node audit/oracle/clauses/P1.src.js`. Clases: DINAMICA=check en cada paso; SETUP=init; FIN=end; ELECCION-JUGADOR=se comprueba que se OFRECE la opción; FLAVOR=sin efecto; LIMITE=en `limits.json` + check `-WEAK`.',
    'El Playbook (reglas exclusivas) prevalece sobre el Terrain Chart del reglamento. Las tablas de este bloque se escriben en `checks/P1.js` desde el texto del Playbook.', '',
    '| ID | Regla | Cita | Clase | Dónde se comprueba |', '|---|---|---|---|---|'];
  const count = {}; const ids = new Set();
  for (const [id, ref, q, c, w] of C) { if (ids.has(id)) throw new Error('ID duplicado ' + id); ids.add(id); count[CLS[c]] = (count[CLS[c]] || 0) + 1; out.push(`| ${id} | ${ref} | ${q.replace(/\|/g, '/')} | ${CLS[c]} | ${w.replace(/\|/g, '/')} |`); }
  out.push('', `Total: ${C.length} frases. ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(', '));
  fs.writeFileSync(path.join(__dirname, 'P1.md'), out.join('\n') + '\n');
  const rd = (f) => (fs.existsSync(path.join(__dirname, '..', f)) ? fs.readFileSync(path.join(__dirname, '..', f), 'utf8') : '');
  const chk = rd('checks/P1.js') + rd('directed/P1.js');
  const lim = fs.existsSync(path.join(__dirname, '..', 'limits.json')) ? JSON.parse(rd('limits.json')).filter((l) => l.bloque === 'P1').map((l) => l.id) : [];
  const miss = [];
  for (const [id, , , c] of C) {
    if (['D', 'S', 'F', 'E'].includes(c) && !chk.includes("'" + id + "'")) miss.push('SIN CHECK ' + id);
    if (c === 'L' && !lim.includes(id)) miss.push('SIN limits.json ' + id);
    if (c === 'L' && !chk.includes("'" + id + "-WEAK'")) miss.push('SIN WEAK ' + id);
  }
  console.log(`P1.md: ${C.length} frases; ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(' '));
  if (miss.length) { console.log(miss.join('\n')); process.exitCode = 1; }
}
