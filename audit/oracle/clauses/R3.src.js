'use strict';
// Fuente de las cláusulas del bloque R3 (rulebook.txt 1425-1800: secciones 24 Terreno y 25 Abandonar cañones y vehículos).
// `node audit/oracle/clauses/R3.src.js` regenera R3.md y valida que cada ID D/S/F/E tiene check (grep en checks/R3.js, directed/R3.js) y que cada L está en limits.json con su -WEAK.
// Texto base: rulebook.txt 1425-1800 + TERRAIN CHART (rulebook p. 27, rasterizada: el .txt la saca desordenada). El Terrain Chart queda leído AQUÍ (24.1: "Terrain Chart") para las filas de tipo/feature; el bloque R6 no la repite.
// Clases: D=DINAMICA S=SETUP F=FIN E=ELECCION-JUGADOR X=FLAVOR L=LIMITE
const CLS = { D: 'DINAMICA', S: 'SETUP', F: 'FIN', E: 'ELECCION-JUGADOR', X: 'FLAVOR', L: 'LIMITE' };
// [id, regla, cita corta, clase, dónde se comprueba]
const C = [
// ---------------- 24.1 Types & Features
['24.1-a', '24.1', 'One of the player aid cards is a Terrain Chart showing stats for the different terrain in the game', 'X', 'descripción del componente (la tabla se lee de la p. 27 del reglamento)'],
['24.1-b', '24.1', 'Terrain "Types" (green) vs "Features" (tan): Features generally only serve to modify the Terrain Type they share a hex with', 'D', 'R3:24.1-b (los costes/cover/LOS del motor = tipo + modificadores de feature, sin tipos nuevos)'],
['24.1-c', '24.1', 'If a hex contains two or more Terrain Types, the one closest to the top of the chart takes precedence (building > comm. trench > crater > woods > rough > field > open)', 'L', 'limits.json 24.1-c; R3:24.1-c-WEAK (cada hex tiene un único tipo válido y se comporta como tal)'],
['24.1-d', '24.1', 'Example: rough spilling into a building hex -> a "building hex" for all purposes, not a "building-rough hex"', 'D', 'R3:24.1-d (en hexes de tipo edificio los stats son los del edificio: coste, cover, LOS; nunca mezclados)'],
['24.1-e', '24.1', 'A hex is "open ground" only if it contains none of the Types above; it may contain any Feature below and still be open ground with some modification', 'D', 'R3:24.1-e (hex open con carretera/cráter/hexside usa stats de open modificados)'],
['24.1-f', '24.1', 'The Terrain Type of a hex is the Type nearest the top of the chart occupying the hex even if it does not dominate the hex or share the center dot', 'L', 'limits.json 24.1-f; R3:24.1-f-WEAK'],
['24.1-g', '24.1', 'Roads can also occupy a hex, usually modifying a unit\'s movement therein', 'D', 'R3:24.8-* (ver 24.8)'],
['24.1-h', '24.1', 'Smoke markers [8] also function as terrain to a certain degree', 'D', 'R3:24.54-c (Smoke hinders in any level combination); R2:23.33'],
// ---------------- 24.2 Move costs
['24.2-a', '24.2', 'Each terrain lists three Move Costs (leg, track, wheel), color-coded to the square around each unit\'s Speed', 'D', 'R3:24.2-a (estático: coste del motor = tabla propia para los 3 modos en todos los hexes de los 14 mapas)'],
['24.2-b', '24.2', 'A unit will use only the move cost associated with its defined mode of transport', 'D', 'R3:24.2-b (el modo sale de units.json: squad/pelotón/cañón leg, vehículos track/wheel)'],
['24.2-c', '24.2', 'A terrain\'s move cost is the MPs a unit must expend to move into that hex or across that hexside', 'D', 'R3:24.2-c (evento move: cost = esperado; mp restante = mp previo - cost)'],
['24.2-d', '24.2', 'The Advance order does not require MP expenditures and thus terrain move costs are ignored', 'D', 'R3:24.2-d (advance no gasta MP ni exige coste; estático sobre todos los hexes)'],
['24.2-e', '24.2', '(31.1) "though impassable terrain still cannot be entered or crossed" during an Advance', 'D', 'R3:24.2-e (estático: Advance rechazado sólo si el coste es impasable)'],
// ---------------- 24.3 Cover
['24.3-a', '24.3', 'Each terrain lists a "cover" that benefits each unit occupying that terrain (building 4, comm. trench 3, woods 2, rough 1, field 0, crater 0/-1, open 0/-1)', 'D', 'R3:24.3-a (cover de cada evento defense/barrageRoll = tabla propia)'],
['24.3-b', '24.3', 'Cover is added to a unit\'s target number when attacked by a barrage [26]', 'D', 'R3:24.3-b (barrageRoll.cover; comm. trench 6 vs barrage, Chart **)'],
['24.3-c', '24.3', 'Cover is added to a unit\'s Fire Defense roll when fired at [34.15]', 'D', 'R3:24.3-c (defense.cover = esperado; dt = defensa + cover + 2 dados)'],
['24.3-d', '24.3', 'Cover greater than 0 aids in Rally attempts [36] (+1D)', 'D', 'R3:24.3-d (rally.size con +1D si cover >= 1; dirigido pareado)'],
['24.3-e', '24.3', 'Cover is never cumulative: the owner must choose only one instance of cover if more than one is present (e.g. a beneficial fortification marker in a building hex)', 'E', 'R3:24.3-e (el cover aplicado = una sola instancia: nunca suma terreno + fort; el motor elige la mejor, que domina a las demás)'],
['24.3-f', '24.3', 'Open ground cover: 0; or -1 if the unit is currently activated for a Move or Assault order (Chart: vs stationary unit / vs unit activated for Move or Assault; negated by 35.3)', 'D', 'R3:24.6-d'],
// ---------------- 24.4 Line of sight
['24.4-a', '24.4', 'Each terrain lists whether it is an "obstacle", a "hindrance" or "clear"', 'D', 'R3:24.4-a (estático: LOS/hindrance del motor frente a la tabla propia sobre pares de hexes con y sin elevación)'],
['24.4-b', '24.4', 'Terrain obstacles block same-level LOS; usually create one blind hex to a higher-level observer', 'D', 'R3:24.4-b'],
['24.4-c', '24.4', 'Terrain hindrances increase the value of the default hindrance [34.141] for same-level fire attacks traced through them', 'D', 'R3:24.4-c'],
['24.4-d', '24.4', 'Clear terrain has no effect on LOS', 'D', 'R3:24.4-d'],
// ---------------- 24.5 Elevation
['24.5-a', '24.5', 'Open ground is level 0; hills are levels 1 (tan), 2, 3, 4; a depression is level -1', 'S', 'R3:24.5-a (estático: niveles de los 14 mapas en {-1..4} enteros)'],
['24.5-b', '24.5', 'A unit on a hill is above any terrain occupying a ground- or depression-level hex or any hill hex of a lower level', 'D', 'R3:24.513/24.52/24.53 (LOS entre niveles)'],
['24.5-c', '24.5', 'The level at which a hex\'s center dot lies is its actual level when multiple levels appear in a hex', 'L', 'limits.json 24.5-c; R3:24.5-c-WEAK'],
['24.5-d', '24.5', 'A hill or depression hex functions exactly like any other ground level hex except as modified below', 'D', 'R3:24.5-d (mismos costes/cover/LOS por tipo en cualquier nivel; sólo suman 24.55/24.56)'],
['24.511-a', '24.511', 'A hex showing more than one level is a "Crest" hex; its actual level is that of the center dot', 'L', 'limits.json 24.511-a; R3:24.511-a-WEAK'],
['24.511-b', '24.511', 'In every Crest hex the physical edge of each hill or depression is a "Crest Line"', 'L', 'limits.json 24.511-b; R3:24.511-b-WEAK'],
['24.512-a', '24.512', 'Vertical LOS: a unit may only trace a LOS into the initial Crest hex of each level above it', 'L', 'limits.json 24.512-a; R3:24.512-a-WEAK'],
['24.512-b', '24.512', 'A LOS to a hex at a lower level only if it never passes through a Crest Line of equal or greater height in an intervening hex (examples with level 2/3 hills)', 'L', 'limits.json 24.512-b; R3:24.512-b-WEAK'],
['24.513-a', '24.513', 'A crest itself blocks LOS traced between any two hexes of lower level (e.g. level 1 unit cannot see past an intervening level 2 hill to another level 1 hex)', 'D', 'R3:24.513-a (hex intermedio con nivel mayor que ambos extremos bloquea; estático + dinámico)'],
['24.52-a', '24.52', 'LOS to/from a hill hex is blocked only if it clearly touches any part of the physical depiction of an obstacle at the same or higher level as that hill hex', 'D', 'R3:24.52-a (obstáculo de nivel >= nivel del extremo alto bloquea; los de nivel inferior no, salvo hex ciego)'],
['24.52-b', '24.52', 'Example: from a level 1 hill one sees over a level 0 building to a distant level 1 hill; if the building was also on a hill the LOS would be blocked', 'D', 'R3:24.52-b (dirigido: el ejemplo)'],
['24.52-c', '24.52', '"Clearly touches any part of the physical depiction" (the art of the obstacle decides)', 'L', 'limits.json 24.52-c; R3:24.52-c-WEAK'],
['24.53-a', '24.53', 'A unit can see into a lower-level obstacle hex but not into the next hex beyond it if that next hex is at or lower than the obstacle hex\'s level (one-hex blind zone to a higher observer; hexes beyond are visible)', 'D', 'R3:24.53-a (hex ciego: estático + dirigido)'],
['24.53-b', '24.53', 'Examples: ground-level unit sees past a depression-level building except into the depression hex directly behind it; a level 1 unit sees past an intervening level 1 building to level 2+ unless the building is in the first intervening hex', 'D', 'R3:24.53-b (dirigido: ejemplo 1 con niveles -1/0)'],
['24.54-a', '24.54', 'Any mapboard hindrance terrain at a lower level does not hinder LOS to or from a higher level', 'D', 'R3:24.54-a'],
['24.54-b', '24.54', 'A hindrance on a hill does hinder LOS between two other hill hexes of the same level as that hindrance', 'D', 'R3:24.54-b'],
['24.54-c', '24.54', 'A Smoke marker always hinders LOS through its hex, regardless of the sighter\'s or target\'s level', 'D', 'R3:24.54-c (cota inferior segura con Smoke en cualquier combinación de niveles)'],
['24.54-d', '24.54', 'Design Note: Smoke hindrance is at a height sufficient to affect any possible LOS', 'X', 'nota de diseño (= 24.54-c)'],
['24.54-e', '24.54', 'Note: crest levels are taller than any mapboard obstacle, and every obstacle is taller than a hindrance', 'X', 'premisa de diseño (explica 24.52/24.54)'],
['24.55-a', '24.55', 'Entering a hex at a higher level than the one being left costs +1 MP per elevation change for leg movement', 'D', 'R3:24.55-a (estático y dinámico)'],
['24.55-b', '24.55', 'Entering a higher-level hex costs +3 MP per elevation change for track or wheel movement', 'D', 'R3:24.55-b'],
['24.55-c', '24.55', 'There is no MP modifier when moving downhill', 'D', 'R3:24.55-c'],
['24.55-d', '24.55', 'Examples: tracked unit from depression (-1) to hill (1) pays +6; leg unit hill+building (1) -> hill+building (2) pays 3 (2 + 1), the reverse pays 2', 'D', 'R3:24.55-d (estático: +6 en pares -1->1; dirigido con el ejemplo)'],
['24.56-a', '24.56', 'A direct fire attack suffers -2 FP if the target hex is at a higher level than the firing unit', 'D', 'R3:24.56-a (prueba metamórfica con el motor: mismo disparo con el hex objetivo al nivel del tirador)'],
['24.56-b', '24.56', 'A direct fire attack gains +2 FP if the target hex is at a lower level than the firing unit', 'D', 'R3:24.56-b'],
// ---------------- 24.6 Open ground
['24.6-a', '24.6', 'Open ground is the default terrain type for all games in the series', 'D', 'R3:24.6-a (hex sin otro tipo = open)'],
['24.6-b', '24.6', 'Open ground Move Cost: leg 1, track 1, wheel 2', 'D', 'R3:24.2-a'],
['24.6-c', '24.6', 'Open ground LOS: clear', 'D', 'R3:24.4-d'],
['24.6-d', '24.6', 'Open ground Cover: 0; or -1 if the unit is currently activated for a Move or Assault order', 'D', 'R3:24.6-d (defense/barrageRoll en hex open)'],
// ---------------- 24.7 Rough
['24.7-a', '24.7', 'Rough: Leg Move Cost 2', 'D', 'R3:24.2-a'],
['24.7-b', '24.7', 'Rough: Track Move Cost 2', 'D', 'R3:24.2-a'],
['24.7-c', '24.7', 'Rough: Wheel Move Cost 3', 'D', 'R3:24.2-a'],
['24.7-d', '24.7', 'Rough: Cover 1', 'D', 'R3:24.3-a'],
['24.7-e', '24.7', 'Rough: LOS 2 hindrance', 'D', 'R3:24.4-c'],
// ---------------- 24.8 Road
['24.8-a', '24.8', 'Roads are the default means of rapid movement for all games in the series', 'X', 'descripción'],
['24.8-b', '24.8', 'Road Move Costs: leg 1, track 1/2, wheel 1/4', 'D', 'R3:24.8-b (estático: coste por carretera para los 3 modos)'],
['24.8-c', '24.8', 'The road costs assume the unit travels along the road depiction (it crossed a road hexside as it entered the hex); otherwise the cost of the other terrain in the hex and/or on the hexside crossed applies', 'D', 'R3:24.8-c (estático: pares con hexside de carretera vs sin ella)'],
['24.8-d', '24.8', 'Road Cover: use other terrain in the hex', 'D', 'R3:24.8-d (cover en hexes con carretera = el del tipo)'],
['24.8-e', '24.8', 'Road LOS: clear if directly along the road depiction; otherwise use the other terrain inside the hex', 'L', 'limits.json 24.8-e; R3:24.8-e-WEAK'],
['24.8-f', '24.8', '(datos) The road hexsides of two adjacent hexes agree (a road hexside is shared)', 'S', 'R3:24.8-f (estático sobre roadSides de los 14 mapas)'],
// ---------------- 24.9 Building
['24.9-a', '24.9', 'Building is the default terrain for most any man-made structure or built-up area', 'X', 'descripción'],
['24.9-b', '24.9', 'Building Leg Move Cost: 2', 'D', 'R3:24.2-a'],
['24.9-c', '24.9', 'Building Track Move Cost: impassable if the hex\'s center dot lies atop a building (unless entering/exiting along a road); otherwise 2', 'D', 'R3:24.9-c (estático: entrada y salida; dinámico: ningún move a hex impasable)'],
['24.9-d', '24.9', 'Building Wheel Move Cost: impassable if the center dot lies atop a building (unless entering/exiting along a road); otherwise 3', 'D', 'R3:24.9-c'],
['24.9-e', '24.9', 'The pictured building hex would be impassable to tracked and wheeled units', 'X', 'ilustración (= 24.9-c)'],
['24.9-f', '24.9', 'Building Cover: 4', 'D', 'R3:24.3-a'],
['24.9-f-s8', '24.9', '(escenario 8.C) Fort hexes are buildings in every respect except that they have the cover of a Bunker [43.12] (8; 11 vs barrage); the ten hexes appear only in the scenario figure', 'L', 'limits.json 24.9-f-s8; R3:24.9-f-s8-WEAK'],
['24.9-g', '24.9', 'Building LOS: obstacle; creates one blind hex [24.53]', 'D', 'R3:24.4-b; R3:24.53-a'],
['24.9-h', '24.9', 'Additional terrain specific to each game is in the Playbook; terrain effects also appear on the Terrain Chart', 'X', 'remite a P1 (Playbook 42)'],
['24.91-a', '24.91', 'Vehicles cannot cross any hexside that is entirely covered by building artwork', 'D', 'R3:24.91-a (estático: lados fullArtworkSides rechazados para vehículos; la excepción de carretera es de Playbook 42.92)'],
['24.91-b', '24.91', 'Vehicles must always be placed In Column while occupying any building hex, however briefly', 'D', 'R3:24.10-a (invariante en init y cada paso; estático stepInfo.column)'],
['24.91-c', '24.91', 'A vehicle is not entering the buildings but maneuvering around and between them within the hex', 'X', 'nota explicativa'],
// ---------------- 24.10 Vehicles in Column
['24.10-a', '24.10', 'Some terrain (building or woods) requires a vehicle unit be placed "In Column" when entered', 'D', 'R3:24.10-a (todo vehículo en building/woods está En Columna; ninguno fuera de ellos)'],
['24.10-b', '24.10', 'Some games may have terrain always impassable to vehicles (marsh): a vehicle may enter/leave only along a road and In Column', 'D', 'R3:24.10-b (hex impasable para el modo con carretera: vehículo En Columna; ningún escenario tiene pantano: en 24.10-b-datos)'],
['24.101-a', '24.101', 'Being In Column is signified by a Column marker atop the vehicle or stack of vehicles', 'X', 'representación (campo column)'],
['24.101-b', '24.101', 'A Column marker is placed the instant a vehicle enters any hex requiring it (before any Op Fire or other reaction occurs in that hex)', 'D', 'R3:24.10-a (el estado tras el move, ya con la ventana de Op Fire abierta, tiene column=true)'],
['24.102-a', '24.102', 'Per-hex stacking limit of 1 vehicle platoon or 3 vehicle squads In Column, which can never be exceeded', 'D', 'R3:24.102-a (invariante en cada paso)'],
['24.102-b', '24.102', 'The limit is enforced at all times (even during movement)', 'D', 'R3:24.102-b (no se ofrece/acepta ningún move que lo supere; dirigido)'],
['24.102-c', '24.102', 'Infantry and guns in the hex do not themselves need to be In Column nor count against the limit', 'D', 'R3:24.102-c (la carga cuenta sólo vehículos; dirigido con infantería+cañón+3 escuadras)'],
['24.102-d', '24.102', 'Example: a vehicle squad In Column in a building hex: a vehicle platoon (friendly or enemy) cannot enter; it must deploy first and move one or two squads in', 'D', 'R3:24.102-d (dirigido: el ejemplo)'],
['24.102-e', '24.102', 'While In Column a vehicle suffers -1D when firing in melee', 'D', 'R3:24.102-e (prueba metamórfica sobre el evento melee)'],
['24.102-f', '24.102', 'While In Column any beneficial cover that would have been afforded it is reduced to 0', 'D', 'R3:24.102-f (defense/barrageRoll de vehículo En Columna: cover 0)'],
['24.102-g', '24.102', 'While In Column opposing units gain +1D when firing at it in melee', 'D', 'R3:24.102-g'],
// ---------------- 25 Abandoning
['25-a', '25', 'Design Note: in FF guns and vehicles always carry an inherent crew of 2-7 men; if a player deems it appropriate the crew can take infantry form', 'X', 'nota de diseño'],
['25-b', '25', 'Just after being activated for an order -after any deploying or mustering, but before performing any activities allowed by that order- a gun or vehicle may be "abandoned"', 'D', 'R3:25-b (abandon se ofrece a todo cañón/vehículo activado en la preparación, también tras desplegar; nunca después de empezar las actividades)'],
['25-c', '25', 'To abandon a squad-sized gun or vehicle: remove it from the map (back to the countermix) and replace it in the same hex with a Crew infantry unit of the same nationality', 'D', 'R3:25-c'],
['25-d', '25', 'To abandon a platoon-sized gun or vehicle: remove it and replace it with three same-nationality Crews', 'D', 'R3:25-d'],
['25-e', '25', 'Design Note: no Crew platoons exist in FF (crews are not trained as such); the horrible stats of crews plus the risk of giving the opponent VPs encourage abandoning', 'X', 'nota de diseño'],
['25-f', '25', 'In both cases any hit marker that was on the abandoned gun/vehicle is placed back in the draw cup', 'D', 'R3:25-f (cup conserva el marcador)'],
['25-g', '25', 'The Crew effectively rallies as it abandons its gun/vehicle (the Crew has no hit marker)', 'D', 'R3:25-g'],
['25-h', '25', 'An abandoned gun or vehicle is not considered eliminated, so the opponent gains no VPs for its removal', 'D', 'R3:25-h (sin evento eliminated ni VP)'],
['25-i', '25', 'The Crew itself can garner the opponent elimination VPs and/or the owner exit VPs, if appropriate to the scenario', 'D', 'R3:25-i (dirigido: eliminar un Crew puntúa como infantería; R2:22.1-a)'],
['25-j', '25', 'A Crew is still considered activated for the order in which its abandoned gun/vehicle was activated', 'D', 'R3:25-j (Crew activada, en la lista de la orden, con los MP de su propia velocidad; Assault: mitad)'],
['25-k', '25', '(lectura) Abandoning costs no extra Initiative or order: the activation was already paid', 'D', 'R3:25-k (sin evento initiative)'],
['25-l', '25', '(lectura) Abandoning is optional and offered for every activated gun/vehicle, hit or not', 'E', 'R3:25-b'],
];
module.exports = { CLS, C };
if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const out = ['# Cláusulas del bloque R3 — rulebook.txt 1425-1800 (secciones 24 terreno, 25 abandonar cañones y vehículos)', '',
    'Generado por `node audit/oracle/clauses/R3.src.js` (fuente: R3.src.js). Clases: DINAMICA=check en cada paso; SETUP=init/estático; FIN=end; ELECCION-JUGADOR=se comprueba que se OFRECE la opción o que lo hecho está en rango; FLAVOR=sin efecto; LIMITE=no verificable con las fuentes (en `limits.json` + versión `-WEAK`).',
    'Texto base: rulebook.txt 1425-1800 y el TERRAIN CHART de la p. 27 del reglamento (rasterizado con pdftoppm: el .txt la saca desordenada). Las filas de la Chart (woods, field, comm. trench, crater, hexsides bocage/stream/tank obstacle, crest) se verifican aquí como parte de 24.2/24.3/24.4/24.55; el resto del Playbook 42-43 (bog check, cráter interior, trinchera conectada, fortificaciones, breach) es de P1/P2.', '',
    '| ID | Regla | Cita | Clase | Dónde se comprueba |', '|---|---|---|---|---|'];
  const count = {}; const ids = new Set();
  for (const [id, ref, q, c, w] of C) { if (ids.has(id)) throw new Error('ID duplicado ' + id); ids.add(id); count[CLS[c]] = (count[CLS[c]] || 0) + 1; out.push(`| ${id} | ${ref} | ${q.replace(/\|/g, '/')} | ${CLS[c]} | ${w.replace(/\|/g, '/')} |`); }
  out.push('', `Total: ${C.length} frases. ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(', '));
  fs.writeFileSync(path.join(__dirname, 'R3.md'), out.join('\n') + '\n');
  const rd = (f) => (fs.existsSync(path.join(__dirname, '..', f)) ? fs.readFileSync(path.join(__dirname, '..', f), 'utf8') : '');
  const chk = rd('checks/R3.js') + rd('directed/R3.js');
  const lim = fs.existsSync(path.join(__dirname, '..', 'limits.json')) ? JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'limits.json'), 'utf8')).filter((l) => l.bloque === 'R3').map((l) => l.id) : [];
  const miss = [];
  for (const [id, , , c] of C) {
    if (['D', 'S', 'F', 'E'].includes(c) && !chk.includes("'" + id + "'")) miss.push('SIN CHECK ' + id);
    if (c === 'L' && !lim.includes(id)) miss.push('SIN limits.json ' + id);
    if (c === 'L' && !chk.includes("'" + id + "-WEAK'")) miss.push('SIN WEAK ' + id);
  }
  console.log(`R3.md: ${C.length} frases; ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(' '));
  if (miss.length) { console.log(miss.join('\n')); process.exitCode = 1; }
}
