'use strict';
// Fuente de las cláusulas del bloque R1b: cierre de los pendientes que dejaron R1-R6, P1 y R2 (las frases se citan de rulebook.txt/playbook.txt/scenarios.txt; el ID es `b.<id original>`).
// `node audit/oracle/clauses/R1b.src.js` regenera R1b.md y valida cobertura (checks/directed/limits + referencias R: a otros bloques).
// Clases: D=DINAMICA S=SETUP F=FIN E=ELECCION-JUGADOR X=FLAVOR L=LIMITE R=DINAMICA repetida en otro bloque (campo 5 "R:<ids>") K=CAMPAÑA (se comprueba ejecutando el arnés; resultado en reports/R1b.md)
const CLS = { D: 'DINAMICA', S: 'SETUP', F: 'FIN', E: 'ELECCION-JUGADOR', X: 'FLAVOR', L: 'LIMITE', R: 'DINAMICA (otro bloque)', K: 'CAMPAÑA' };
const C = [
// ================================================================= R1 (reglamento 8, 9.1)
['b.9.1-g', '9.1 Re-roll', 'cancel all effects of the last single die or dice roll that was made ... prior to any results of that roll being implemented (sólo la ÚLTIMA)', 'L', 'limits.json b.9.1-g (el motor es atómico: ofrece también las tiradas anteriores de la misma acción); b.9.1-g-WEAK: la repetición por grupo conserva TODAS las tiradas previas a la elegida y es una sola repetición con Fate al rival'],
['b.8.2-a', '8.2 Smoke / 34.231', 'Smoke increases the hindrance to 5 (full) or 2 (depleted) for any fire attack (direct or melee) into, out of, within or through its hex ... Every melee begins with a default hindrance of 1. If the melee hex contains a Smoke marker, the default hindrance is raised to that listed on the marker. Terrain hindrance is ignored in melee', 'D', 'b.8.2-a (checks/R1b.js en cada evento melee + directed D3: abierto y bosque; Smoke 5 / 2 / sin Smoke; el terreno se ignora)'],
['b.8.2-a5', '8.2 Smoke / 34.231', 'melé en un hex con Smoke de fuerza 5: hindrance 5', 'D', 'b.8.2-a5'],
['b.8.2-a2', '8.2 Smoke / 34.231', 'melé en un hex con Smoke agotado (2): hindrance 2', 'D', 'b.8.2-a2'],
// ================================================================= R2 (reglamento 21.3 / 23.1, escenario 5.A)
['b.23.1-d', '23.1', 'A LOS check can be made at any time by either player', 'D', 'b.23.1-d (directed D8: R.losCheck es una consulta pura entre dos hexes cualesquiera —no cambia estado ni RNG, ni gasta orden/Initiative— y coincide con el oráculo de LOS en las 14 mapas)'],
['b.23.1-d-ui', '23.1', '(UI) la web ofrece la herramienta «Comprobar línea de visión (LOS)» en «Más opciones»: dos toques en el mapa y un diálogo con LOS/hindrance/distancia/niveles', 'E', 'b.23.1-d-ui (directed D8: análisis estático de web/src/app.js + la consulta que usa; el render del navegador no se ejecuta -> b.UI)'],
['b.21.3-j', '21.3 / Scenarios 8, 9, 12 Victory Conditions', 'Condiciones de victoria exactas de los escenarios 8 (Fort), 9 (puntos al norte del arroyo) y 12 (carretera mejorada): cerradas en los bloques de escenario con las posiciones leídas de las imágenes', 'R', 'R:sc8-vc-b,sc8-vc-c,sc9-vc-c,sc12-vc-a'],
['b.5.A', 'Scenario 5 Special Rules A', 'Move to Contact: As long as no German unit is on the map, the US player can only perform Move orders (fallback del motor cuando ningún cubo da Move: decidido y verificado en S2)', 'R', 'R:sc5-A-a,sc5-A-a2'],
// ================================================================= R3 (campaña hard)
['b.R3-hard', 'Terrain Chart / Terreno (24)', 'las reglas de terreno (R3) y todo el oráculo se cumplen también con la IA de nivel hard en todos los escenarios', 'K', 'campaña `harness.js --lv hard` (ver reports/R1b.md)'],
// ================================================================= R4 (escenario 8.B, 26.2)
['b.8B-a', 'Scenario 8 Special Rule B', 'German artillery and smoke barrages must subtract the hindrance (between the Command marker and the Sighting marker) from the Accuracy roll', 'D', 'b.8B-a (directed D4: precisión de cada carta GE de artillería − hindrance 1/2/5; el barrage US no resta)'],
['b.8B-b', 'Scenario 8 Special Rule B', '... artillery AND smoke barrages (la misma resta en el barrage de humo alemán)', 'D', 'b.8B-b'],
['b.26.2-f', '26.2 Accuracy Grid', '(lectura) una tirada de precisión modificada < 1 (el texto no la define) se trata como 1, el menor resultado de la rejilla; con las precisiones impresas de las cartas alemanas (+6, mín. 1 + 6 − 5 = 2) no se produce en el escenario 8', 'L', 'limits.json b.26.2-f; b.26.2-f-WEAK (directed D4: con precisión −15 el SR aterriza donde el 1 de la rejilla; para las 8 cartas alemanas la tirada modificada mínima es >= 1)'],
// ================================================================= R5 (Op Fire y tablas de melé)
['b.OF-a', '34.6 / 35.6 Opportunity Fire', 'Op Fire (35.6): cobertura de las reglas 35.6x/35.61-35.64 en partidas con preferencia por la acción opFire (el 90 % de las ventanas se ejercen) además del dirigido D9 de R5', 'K', 'campaña `harness.js --prefer opFire` (R5+R6+R1+P1+R2: ver reports/R1b.md)'],
['b.34.T-names', 'Melee Tables', 'La Melee Table tiene filas/columnas PzIII, TigerII y Jagdpanther (sin contador en units.json): una unidad de esos tipos usa SU fila y SU columna, no «Rifle»', 'D', 'b.34.T-names (directed D5 con unidades sintéticas)'],
['b.34.T-cells', 'Melee Tables', 'Las celdas impresas de las filas/columnas PzIII, TigerII y Jagdpanther frente a vehículos/infantería/cañón coinciden con la transcripción de FF-29_Melee.jpg', 'D', 'b.34.T-cells'],
['b.34.T-jagdpanther', 'Melee Tables', '(lectura) la columna Jagdpanther de la tabla estadounidense no tiene valor impreso para infantería/cañón: se usa la de StuG/JgdPz IV (cazacarro con casamata)', 'L', 'limits.json b.34.T-jagdpanther; b.34.T-jagdpanther-WEAK (directed D5: se reconocen los huecos y se verifican las celdas impresas)'],
// ================================================================= R6 (35 Move: 35.3 Combined Arms, 35-f/g)
['b.35.3-a', '35.3 Combined Arms', 'Up to one friendly infantry squad (only; not a gun or other vehicle) moving as a group with an armored vehicle squad may claim an alternate cover of 0 versus any Op Fire made against it', 'D', 'b.35.3-a (checks/R1b.js: emparejamiento exhaustivo; directed D1)'],
['b.35.3-b', '35.3 Combined Arms', 'Similarly, up to one infantry platoon—or up to three infantry squads—moving as a group with an armored vehicle platoon may claim an alternate cover of 0 for any Op Fire made against that infantry', 'D', 'b.35.3-b (nunca más infantería de la permitida; sin blindado en el grupo nadie reclama)'],
['b.35.3-d', '35.3 Combined Arms', '"may claim" (JUGADOR): cuando hay más infantería elegible que cupo, el jugador decide cuál(es) reclama(n); el motor ofrece una variante por cada reparto maximal y aplica exactamente la elegida', 'E', 'b.35.3-d (checks/R1b.js en cada move de grupo + directed D1: 2 / 4 / 3 / 2 repartos)'],
['b.35.3-d-ui', '35.3 Combined Arms', '(UI) el asistente de acciones de la web pregunta «Infantería que reclama cobertura 0 (35.3)» con una etiqueta distinta por reparto', 'E', 'b.35.3-d-ui (directed D1: la lógica real del asistente de app.js ejecutada sin navegador)'],
['b.35-f', '35 Move', 'Generally, the movement of one unit must be completed before another activated unit can begin moving', 'D', 'b.35-f (directed D2: con una unidad a medio mover no se ofrece otra de OTRO hex; doneUnit la libera) +R:35-f'],
['b.35-g', '35 Move', 'However, activated units that begin their movement in the same hex may choose to move together. Such a group may split up during movement ... but all members of that group must end their movement before any other unit or group begins moving', 'E', 'b.35-g (directed D2: se ofrece el grupo; tras moverse juntos nadie de fuera) +R:35-g'],
['b.35-f2', '35 Move', '(lectura) una unidad activada que AÚN está en el hex de salida del grupo puede unirse al grupo después de que otros se hayan movido (modelo AU-4 del motor); no una unidad de otro hex', 'L', 'limits.json b.35-f2; b.35-f2-WEAK (directed D2)'],
// ================================================================= P1 (Playbook 41.21 / 42.11)
['b.42.11-f', '42.11 Bog Check', 'its owner must immediately draw one hit marker at random from the cup — la probabilidad es la proporción de marcadores «Immobilized» (cara de vehículo) de la copa (tabla propia de los 78 marcadores)', 'D', 'b.42.11-f (directed D6: 1500 Bog Checks reales, contraste binomial |z|<4 + reparto por pareja; en las partidas el contraste exige >= 30 tiradas en finish)'],
['b.41.21-ui', '41.21 WP', '"whenever the US player would place a 5 Smoke marker in a hex ... option of a 2 (WP) ... plus an attack": la UI de la ventana smokePlace (hex a hex, sin «terminar», paso «wp» con textos propios)', 'E', 'b.41.21-ui (directed D7: asistente de app.js ejecutado sin navegador sobre la ventana real)'],
['b.41.21-ui-msg', '41.21 WP', '(UI) el aviso de la ventana explica que hay que resolver todos los hexes (Humo 5 o WP 2)', 'E', 'b.41.21-ui-msg'],
// ================================================================= transversal: límites de la UI
['b.UI', 'UI (web/src/app.js, names.js)', '(lectura) la interfaz de navegador (render, toques, diálogos) no se puede ejecutar en el oráculo; se verifica su LÓGICA PURA (asistente de acciones, etiquetas, herramienta LOS) y por análisis estático', 'L', 'limits.json b.UI; b.UI-WEAK (directed D1/D7/D8)'],
];
module.exports = { CLS, C };
if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const out = ['# Cláusulas del bloque R1b — cierre de pendientes de R1-R6, P1 y R2', '',
    'Generado por `node audit/oracle/clauses/R1b.src.js`. Clases: DINAMICA=check en cada paso; ELECCION-JUGADOR=se comprueba que se OFRECE la opción y se aplica la elegida; LIMITE=en limits.json con versión débil `-WEAK`; DINAMICA (otro bloque)=la regla se comprueba en el bloque indicado (campo "R:"); CAMPAÑA=se comprueba ejecutando el arnés (informe).',
    'Fuente: rulebook.txt (8, 9.1, 21.3, 23.1, 34.231, 35, 35.3), playbook.txt (41.21, 42.11) y scenarios.txt (5.A, 8.B, 9/12 Victory Conditions). El ID es `b.` + el ID original de cada bloque.', '',
    '| ID | Regla | Cita | Clase | Dónde se comprueba |', '|---|---|---|---|---|'];
  const count = {}; const ids = new Set();
  for (const [id, ref, q, c, w] of C) { if (ids.has(id)) throw new Error('ID duplicado ' + id); ids.add(id); count[CLS[c]] = (count[CLS[c]] || 0) + 1; out.push(`| ${id} | ${ref} | ${q.replace(/\|/g, '/')} | ${CLS[c]} | ${w.replace(/\|/g, '/')} |`); }
  out.push('', `Total: ${C.length} frases/bloques. ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(', '));
  fs.writeFileSync(path.join(__dirname, 'R1b.md'), out.join('\n') + '\n');
  const rd = (f) => (fs.existsSync(path.join(__dirname, '..', f)) ? fs.readFileSync(path.join(__dirname, '..', f), 'utf8') : '');
  const chk = rd('checks/R1b.js') + rd('directed/R1b.js');
  const lim = JSON.parse(rd('limits.json')).filter((l) => l.bloque === 'R1b').map((l) => l.id);
  const others = fs.readdirSync(__dirname).filter((f) => /^[RPSD]\d?b?\.md$/.test(f) && f !== 'R1b.md').map((f) => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
  const rep = rd('reports/R1b.md'); const miss = [];
  for (const [id, , , c, w] of C) {
    if (['D', 'S', 'F', 'E'].includes(c) && !chk.includes("'" + id + "'") && !chk.includes("'" + id + "', ") ) miss.push('SIN CHECK ' + id);
    if (c === 'L') { if (!lim.includes(id)) miss.push('SIN limits.json ' + id); if (!chk.includes("'" + id + "-WEAK'")) miss.push('SIN WEAK ' + id); }
    if (c === 'R') for (const r of w.replace(/^R:/, '').split(' ')[0].split(',')) if (!others.includes('| ' + r + ' |')) miss.push(`REF inexistente ${id} -> ${r}`);
    if (c === 'K' && rep && !rep.includes(id)) miss.push('CAMPAÑA sin resultado en el informe ' + id);
  }
  const lits = new Set((chk.match(/'b\.[A-Za-z0-9.-]+'/g) || []).map((x) => x.slice(1, -1).replace(/-WEAK$/, '')));
  for (const l of lits) if (!ids.has(l)) miss.push('CHECK sin cláusula ' + l);
  console.log(`R1b.md: ${C.length} frases; ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(' '));
  if (miss.length) { console.log(miss.join('\n')); process.exitCode = 1; }
}
