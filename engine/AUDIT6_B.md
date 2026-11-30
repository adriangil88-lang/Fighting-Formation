> Registro histórico: los BUG de este fichero ya están corregidos. Estado vigente en engine/PENDIENTES.md.

# AUDIT6_B - Reglamento 23 (LOS), 24 (Terreno), 25 (Abandonar)
Auditor independiente. Test: `node test/audit6_B.test.js` (68 casos OK, 0 BUG, 5 DOUBT; exit 0). Partiendo del texto del reglamento y de las imagenes de pag. 13-16 y del Terrain Chart (no de los comentarios del codigo). No se ha modificado nada en engine/, ai/, data/, web/.
Los casos de test sinteticos usan mapas inyectados (`H.fromAxial` + parche local de `H.loadMap` en el propio test); los de datos usan los mapas reales 0-13.

Resultado: no se ha encontrado ningun BUG (fallo de motor frente al libro) en estos capitulos; 5 DOUBT (A6B-1..5), el mas relevante A6B-1 (depresion) y A6B-2 (carretera + tank obstacle).

| Regla | Comportamiento | Estado | Test / fichero:linea | Detalle |
|---|---|---|---|---|
| 23.1 | Cuerda entre centros; obstaculo/hindrance en hex del sighter/objetivo no afecta; intermedios si | OK | audit6_B "23.1 hex del sighter" / los.js:hasLOS | |
| 23.1 | Reciprocidad | OK | audit6_B (mapas 0,3,9; scan exhaustivo local mapas 2,3,4,5,6,8,11 a rango 9: 0 asimetrias en ~250k pares) | |
| 23.1 | Unidades intermedias (amigas/enemigas/vehiculos) no bloquean ni dificultan | OK | audit6_B "unidades intermedias" / shots.shotInfo | hasLOS no recibe unidades |
| 23.2, 24.4 | Obstaculos: building, woods; rough/field/open/commTrench/craters no | OK | audit6_B "23.2/24.4" / terrain.js:TYPES | |
| 23.31, 24.7, 42.5 | Hindrance 1 por defecto; rough 2, field 3 | OK | audit6_B "23.31" | |
| 23.32 | No acumulativo; ejemplo rough+rough=2; con Smoke 5 = 5 | OK | audit6_B "23.32" | |
| 23.33 | Smoke 5/2: hex sighter, objetivo, intermedio, melee, a lo largo de hexside | OK | audit6_B "23.33 ..." | |
| 23.33 | Smoke que solo toca un VERTICE de un hex | DOUBT A6B-3 | audit6_B doubt | el motor lo cuenta (los.js:177 `touched`); "any portion" lo permite |
| 24.54 | Smoke ignora niveles; hindrance de nivel inferior no hindera; en colina si (mismo nivel) | OK | audit6_B "24.54", "23.33/24.54" | |
| 24.1 | Jerarquia building > commTrench > woods > rough > field > open; un solo tipo por hex | OK | audit6_B "24.1" / terrain.js:TYPE_ORDER | datos: todos los hexes con tipo valido |
| 24.2, 24.6, 24.7, Playbook 42.5 | Costes leg/track/wheel: open 1/1/2, field 1.5/1/2.5, rough 2/2/3 | OK | audit6_B "24.6 open..." / terrain.js:6-13 | |
| 24.9, 42.9 | building/woods 2/2/3; centro sobre arte: oruga/ruedas impasable salvo por carretera; En Columna | OK | audit6_B "24.9/42.9..." / terrain.js:entryCost, movement.js:stepInfo | |
| 24.8 | Carretera 1/0.5/0.25 solo si cruza hexside de carretera en AMBOS hexes | OK | audit6_B "24.8 stepInfo" | datos: roadSides simetricos en los 14 mapas |
| 24.8 | LOS clara a lo largo de la carretera aunque haya woods/building/field; transversal no | OK | audit6_B "24.8 LOS a lo largo" / los.js:evalHex | |
| 24.8 | Carretera + subida: se suman niveles | OK | audit6_B | |
| 24.8 / 42.1 | Carretera cruzando bocage/stream: se paga coste de carretera | OK | terrain.js:entryCost | stream y bocage; ver A6B-2 para tankObstacle |
| 24.8 / 42.8 | Carretera que cruza un hexside tankObstacle (mapa 7: 5 aristas; mapa 11: 1) | DOUBT A6B-2 | audit6_B doubt | motor: impasable para oruga/ruedas incluso por carretera (terrain.js:entryCost solo exime bocage/stream). Cambio minimo propuesto: eximir tankObstacle en `road` si se confirma que son puentes/huecos (o quitar esas aristas de data/terrain/map07.json, map11.json) |
| 24.55 | Subida +1 leg / +3 track-wheel por nivel; bajar 0; ejemplos del libro (-1 -> 1 oruga +6; edificio L1->L2 leg 3, baja 2) | OK | audit6_B "24.55" x3 | |
| 24.2 | Advance ignora costes, pero no la impasabilidad | OK | audit6_B "24.2 Advance" | |
| 24.3 | Cover por tipo: building 4, woods 2, rough 1, field 0, open 0/-1 en Move/Assault, commTrench 3 | OK | audit6_B "24.3 cover por tipo" / shots.js:coverFor | -1 solo en open (no field) y no con otro cover |
| 24.3 | Cover no acumulativo (fort en building = max; Pillbox 5/8 flanco) | OK | audit6_B | |
| 24.3 | Cover > 0 ayuda al Rally; En Columna = 0 | OK | audit6_B / rules.js:coverOfUnit | |
| 42.1, 42.8 | Hexside bocage 5 / tank obstacle 2 solo si no es de los 6 del sighter/objetivo; stream clear | OK | audit6_B lote 2 / los.js:212-220 | |
| 42.1, 42.8 | Cover directo 4/1 si la cuerda cruza el hexside al entrar en el objetivo; no acumulativo | OK | audit6_B | |
| 24.51, 24.513 | Cresta bloquea entre dos hexes de nivel inferior (L1 no ve L1 tras L2; L0 no ve L0 tras L1) | OK | audit6_B | aproximacion por nivel del centro (LOS_NOTES 5) |
| 24.512 | Hacia arriba solo el 1er hex de cada nivel; hacia abajo ningun intermedio >= observador; ejemplos L2/L2 -> {2,3,4} y L2/L3 -> L4 | OK | audit6_B x4 | el "ademas ser hex cresta" del ejemplo L4 no es comprobable (no hay crest lines en datos) |
| 24.52 | Obstaculo en nivel inferior no bloquea; en colina del mismo nivel, si | OK | audit6_B | |
| 24.53 | Blind hex: ejemplos del libro (depresion/suelo; L1 edificio L1 -> L2+) y reciprocidad | OK | audit6_B x3 | |
| 24.5 / 24.512 | Depresion (-1) tratada como suelo en las reglas de cresta (LOS_NOTES 5) | DOUBT A6B-1 | audit6_B doubt | ver abajo |
| 24.56 | +2 / -2 FP por ventaja de altura (sin acumular por niveles); depresion cuenta como nivel -1; shotInfo lo aplica | OK | audit6_B "24.56" x2 / los.js:elevation, fire.js:resolveDirect | |
| 24.9 / 42.92 | Vehiculos no cruzan hexside cubierto por arte (salvo carretera); infanteria si | OK | audit6_B | datos: fullArtworkSides solo en building/woods |
| 24.10, 24.101, 24.103 | Columna se pone al entrar en building/woods y se quita al entrar en otro tipo; antes de Op Fire (relocate) | OK | audit6_B, rules.js:relocate | |
| 24.10 | Vehiculo En Columna en hex impasable solo sale por carretera | OK | audit6_B | |
| 24.102 | Limite 1 peloton / 3 escuadras; infanteria y canones no cuentan; enemigos si; peloton enemigo/amigo no entra | OK | audit6_B x2 / core.js:columnLoad, movement.js | |
| 24.102 | En Columna: cover -> 0 (fuego y barrage); -1D al disparar en mele; +1D al ser atacado en mele | OK | audit6_B / shots.js:coverFor, combat.js:meleeDiceMod | |
| 24.91 / 24.10 | Despliegue inicial de vehiculo en hex building/woods con centro sobre arte y carretera | DOUBT A6B-5 | rules.js:100 | la zona de despliegue lo excluye (entryCost sin carretera = Infinity) |
| 24.2 / TC "Crest" | Costes en hills (44 hexes L1 mapa 2): LOS recíproca, fpMod antisimetrico | OK | audit6_B | |
| 25 | Abandonar tras activar (y tras deploy/muster), antes de actividades: no ofrecido sin activar ni tras `begin` | OK | audit6_B x3 / rules.js:293 | |
| 25 | Escuadra -> 1 Crew misma nacionalidad en el mismo hex; peloton -> 3 Crews; activadas; hit marker vuelve a la copa; sin VP ni `eliminated` | OK | audit6_B x4 / rules.js:768 | |
| 25 | Crew "rally" (sin hit) y sin estado En Columna; Crew de canon en fort queda dentro | OK | audit6_B | |
| 25 | Crew con SU velocidad (Move 5, Assault 2.5, otras 0) | OK | audit6_B | |
| 25 | Tras abandonar no se despliega/muster otras unidades | OK | audit6_B | comportamiento coherente con la secuencia 30 |
| 25 | Crew de unidades BR_ (side US) | DOUBT A6B-4 | audit6_B doubt | usa US_Crew (no existe BR_Crew) |
| Datos | roadSides simetricos (14 mapas); level en [-1,4]; centerOnArtwork/fullArtworkSides solo en building/woods; aristas adyacentes y tipos validos | OK | audit6_B (3 casos de datos) | |
| Datos | Muestreo visual/numerico: mapa 5 (valle -1 = region verde, D5/D6/E5/E6/D7/G10/H9 tipo/roadSides/aristas coherentes con la imagen), mapa 2 (depresiones NO/SO y colina L1 E coinciden), mapa 7 (zanja anticarro y carreteras que la cruzan), mapa 12 (campos), estadistica de color de patch por tipo/nivel en mapas 2,3,6,12,13 (open -1 hue~75 vs 0 hue~63; field hue~64 sat 0.3) | OK | muestreo manual | sin discrepancias salvo A6B-2 (datos de mapa 7 con carretera cruzando zanja) |

## DOUBTs
- **A6B-1 (impacto alto en mapas 2,3,5,6,8: 14-106 hexes -1 por mapa).** `los.js` `ec()` trata -1 como 0 en las reglas de cresta. Lectura literal: 24.5 pone la depresion en el nivel -1 ("a unit on a hill is above any terrain in a ground- or depression-level hex"), 24.511 llama Crest Line al borde de "each hill or depression", 24.512 ("only into the initial Crest hex of each level above it") y 24.513. Por eso, literalmente, una unidad en la depresion solo veria el primer hex de nivel 0 y dos hexes de depresion separados por un hex de suelo no se verian. El motor da LOS "de suelo" (test `doubt A6B-1`: los tres casos devuelven true). Sin datos de crest lines (solo nivel del centro) cualquier aproximacion es discutible; el movimiento (24.55) y el fpMod (24.56) SI usan -1 real. Cambio minimo si se quisiera la lectura literal: quitar `ec` (usar niveles crudos) en `evalHex`, y reevaluar que hexes frontera cuentan como cresta (los.js:43, 92-97).
- **A6B-2** carretera cruzando tankObstacle (ver tabla).
- **A6B-3** Smoke por vertice.
- **A6B-4** Crew britanica = US_Crew.
- **A6B-5** despliegue sobre hex impasable-con-carretera.

## Notas
- Nada de lo anterior requiere cambios para que las 5 auditorias previas sigan pasando (no se tocaron ficheros del motor).
- No comprobable sin crest lines: "Crest hex" del ejemplo 24.512 (L2 -> L4) y partes del ejemplo 24.512 "crosses a Crest Line before it crosses a hexside" para hexes de una meseta de mismo nivel (LOS_NOTES 5).
- SOLO-UI: colocar el marcador Column, mostrar hit marker devuelto a la copa.
