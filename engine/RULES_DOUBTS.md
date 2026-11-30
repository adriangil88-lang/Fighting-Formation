# RULES_DOUBTS — ambigüedades resueltas (filosofía: la lectura más simple y fiel a la intención)

1. Zonas de despliegue solo con texto (áreas de entrada, campo de minas, carretera de Aldenhoven): aproximadas en zones.js (`approx`).
2. Bordes: N = el de la brújula impresa en cada mapa. En los mapas 0,1,3,4,5,6,7,9 y 11 la N apunta a la DERECHA de la imagen (E→abajo, S→izquierda, W→arriba); en 2,8,10,12,13 N = arriba. (Corregido en la auditoría 6: antes se asumía N=arriba en todos; ver `COMPASS_RIGHT` en engine/zones.js.)
3. Orden de despliegue: el del primer aparecer del bando en `forces`.
4. Implementados: re-tirada de Fate, los 14 eventos, refuerzos y división del s13 (las reglas de escenario s4B/C, s7B/C, s8, s9B, s11B, s12C viven en scen.js; ver AUDIT.md).
5. Cesión de Fate para recuperar la carta (44.2 Lanzallamas, 44.4 LMG, 45.5 Demolitions) y Panzerfaust "Ubiquitous" (45.13): implementados (ver AU-12, AU-13).
6. Rejilla de precisión (26.2): el "1" apunta hacia el hexrow numerado "1" (borde de las etiquetas con número 1): E en los mapas 0,1,3-7,9-11 y O en los girados 2,8,12,13 (`fire.rowDir`, deducido de las etiquetas); numeración horaria (1=E, 2=SE, 3=SW...). Líneas rectas 1-3 hexes (tables.ACCURACY). Tirada 1d20 + bonificación, tope "19+" = centro.
7. Bog en vehículo que ya tiene hit marker: sustituye el marcador.
8. Salir de un cráter cuesta +2 MP. Las minas permanecen en el hex del Sighting.
9. Countermix ilimitado.
10. s12 "improved road" = edificio con carretera.
11. Candidatos SR de Barrage en `legalActions`: subconjunto heurístico (hexes enemigos en LOS).
12. Obstacle Breach de s8: ya NO descartados; el obstáculo anticarro (cadena de adoquines grises) se añadió como 35 aristas tankObstacle a data/terrain/map08.json (ver SC-1).
13. Acción extra `skipPlacement` cuando no queda hex legal (p. ej. entrada de refuerzos bloqueada).
14. US Veteran/Recon usan la fila de melé Rifle.
15. Recuentos de hit markers tomados del módulo VASSAL, no del reglamento impreso.
16. `fire_stub.js` eliminado; `engine/fire.js` es el módulo de combate. tables.js: BARRAGE.LightMortars Morale11 = 24 (Playbook 42.91 prevalece sobre la imagen borrador 2019 del vmod, que decía 25); el resto de la fila Light Mortars sigue sin verificar.
17. Barrage, orden de resolución: fortificaciones, luego Sighting, luego unidades (orden de la tabla, paso 6), cada pieza en secuencia: una fortificación destruida antes deja sin su cover alternativo a los ocupantes que se tiran después. Las unidades de un pelotón eliminado y las reveladas por un Sighting no se atacan (26.6, 6.52).
18. Columnas de la Barrage/Melee Table: Wespe -> Nashorn/Marder (blindaje 10/6 abierto, como el Marder II); JagdPz IV -> StuG/JgdPz; Churchill (VII y Crocodile) -> British; GE_Veteran/VG -> Rifle; Mack Truck y AA Jeep (sin blindaje) -> por moral/Crew; moral < 9 (Conscripts 8) -> columna Morale9.
19. Barrage aéreo: "ocupado" = unidad o Sighting (no basta una fortificación). Empate de distancia: elige el atacante (`req.pick`); por defecto el hex con mayor (enemigos - amigos), luego por etiqueta. `autoAccurate` (fuego preregistrado) no gasta dado.
20. Barrage y cover: se usa el valor entre paréntesis de las fortificaciones y Comm Trench 6; el -1 de "activada para Move/Assault" no se aplica (no hay unidades activadas durante una orden Asset). Las unidades Inside Crater SÍ sufren barrages (42.42 sólo habla de fuego directo) y también WP (resuelto igual que un barrage: el WP no es fuego directo de una unidad).
21. WP (41.21): ataque HE FP 11, 2d10, sin cover, sin hindrance ni modificadores, contra todas las unidades con moral y todos los Sighting (moral 13) del hex, amigos y enemigos, el bando activo primero. Con barrage de humo: un ataque por cada uno de los 7 hexes.
22. Minas: tabla de melé elegida por la nacionalidad del BLANCO (fila Mines del bando contrario; vale para unidades propias), hindrance 0; +1D si el blanco es un vehículo en columna y -1D si está en fortificación (procedimiento de melé).
23. Fuego directo: un disparo con modificadores que dejan 2d6 o menos (-3D neto) es "auto miss" sin dados (no Spent) pero el pivote de targeting se realiza (34.121). Smoke especial (44.5) puede dirigirse a un hex vacío en fire.js, pero legalActions sólo ofrece hexes con enemigos.
24. Bazooka/Panzerfaust/RPzB: la opción AP es un disparo de FP fijo (17/41/33) con 2d10 (+1D adyacente), sin long/extreme y sin el -1D de AP en Op Fire (no lo dispara la unidad como Op Fire). La opción +1D es un ataque HE normal de la unidad con +1D acumulativo con el +1D de alcance 1 (2d20 adyacente); "fortificación" incluye marcadores perjudiciales; sólo se ofrece contra el hex del actor de la ventana de reacción y si éste tiene moral.
25. Lanzallamas: si no se indica `flameTarget`, el motor elige: eliminar la unidad ya golpeada de más valor, si no golpear la de más valor, si no revelar un Sighting; sólo se ofrece si hay enemigos en el hex o adyacentes. Usable también en melé (acción `melee` con `special:'FLAME'`). Las acciones especiales (APCR/HEAT/LMG/Smoke/Flame) cuestan una carta también en Op Fire y Return Fire (antes no se descartaba).
26. Combined Arms (35.3): el límite de 1 escuadra / 3 escuadras de infantería por vehículo no se comprueba: vale la marca `combinedArms` que rules.js pone a las unidades que se mueven juntas (vehículo + infantería).
27. Unhook: el cañón sustituto "ya ha gastado tantos MP como el vehículo retirado": MP = max(0, velocidad del cañón - (velocidad del camión - (MP restantes del camión - 6))), con la velocidad de Assault a la mitad; velocidad impresa 0 (obús) => sin MP (44.6, test orders).
28. Fate re-roll (9.1): se repite la ÚLTIMA tirada (acción completa, dados 0..cut conservados, el resto nuevos); fire.js puede llamar `rng.mark(n)` para marcar fronteras; si no, se detectan por eventos con `dice|roll|rolls`. Fate pasa al rival.
29. Orden de 21.12 fijada: evento, Let's Go, avanzar, Sudden Death, humo, Sniper, Regroup, refuerzos, reseed (cada cubo = tirada), Cunning Plan, VP.
30. Entradas de s3/4/5/8/11/12 leídas de las imágenes (data/extra.json); s5 A/B se divide en H|I (banda continua); s7 sin datos de Comm Trench: edificios + hexes aproximados.
31. s13: grupos de infantería F0-F3 / F8-F11; la tirada de refuerzo 13.F la hace GE primero y decide si toma todo.
32. Eventos: Breeze usa (rowDir + d6 - 1) % 6; humo que sale del mapa se retira. Medic/Command Confusion/Dogfight: la cesión de Fate cancela. Hero/Weapon Malfunction son banderas `u.hero`/`u.malfunction`.
33. Interrogation: `S.peek[ganador]` muestra la mano del rival (empate: Iniciativa).

## Auditoría de órdenes y reglas de unidad (AU-n; ver AUDIT.md)
AU-1. 6.3 "revelado voluntario en cualquier momento": acción fuera de turno `revealSighting{side,marker}` del dueño; se ofrece entre órdenes, durante su orden (preparación/acción) y en las ventanas de Return/Op Fire; no durante eventos ni fin de turno.
AU-2. 4.2 "Command en cualquier hex del mapa": `placeCommand` se ofrece en todo hex a distancia <= Radio de Mando de alguna unidad propia en mapa (los hexes que no dejan bajo mando a nadie no aportan nada y se omiten para acotar las acciones) y no en hexes con enemigos y sin unidad propia (4.34, captura inmediata). Un Command colocado "por adelantado" lejos de las unidades no se ofrece. [A1-1 (auditoría 1): `apply` ya acepta `placeCommand` en CUALQUIER hex del mapa (con marcador propio disponible, en los momentos en que se ofrece); legalActions sigue enumerando sólo los hexes útiles.]
AU-3. 6.52 "las piezas reveladas se orientan como se desee": el motor las orienta hacia el enemigo más cercano (`core.faceNearestEnemy`); Bunker/Pillbox ocultos igual. 6.4b: la unidad que queda en hex impasable es eliminada y el rival puntúa (22.1) pero un pelotón no se sustituye por escuadras. [A1-2: el dueño puede reorientar con la acción fuera de turno `faceRevealed{side,id,facing}` justo tras el revelado (flag `rf`, caduca con la siguiente acción).]
AU-4. 35.1 secuencia de movimiento: un movimiento debe completarse antes de empezar otro, salvo las unidades activadas que empezaron en el mismo hex (grupo `S.order.grp = {start, moved}`). Terminar el movimiento de una unidad con MP sobrantes = `doneUnit`. Las unidades del hex de salida que no se han movido pueden unirse al grupo más tarde. El fuego de Assault no cuenta como movimiento.
AU-5. 30.3: una unidad activada vuelve a su cara normal (`activated=false`) en cuanto su actividad termina (`done`) y no es blanco de una ventana de Return/Op Fire abierta; no al final de la orden.
AU-6. 25: la Crew de un vehículo abandonado usa SU velocidad (Crew 5; Assault 2,5; otras órdenes 0), no la del vehículo.
AU-7. 35.5: un vehículo En Columna en un hex que sin carretera le sería impasable sólo sale por un hexside de carretera (también en Advance).
AU-8. Minas (43.3): ni Rulebook ni Playbook las prohíben a los vehículos de ruedas (se eliminó esa restricción); no atacan al moverse por una trinchera conectada (42.31 "ignora Mines/Roadblock/Wire en ambos hexes").
AU-9. 42.42: infantería activada para Advance entra/sale del Inside Crater gratis (sin Op Fire: el Advance es inmune a fuego) pero no ambas cosas en la misma orden (`u.craterUsed`; salir avanzando fuera del hex cuenta como salir); sigue pudiendo hacerlo después de avanzar a un hex de cráteres.
AU-10. 45.15 Smoke Grenades: tras la tirada 1d10 se abre `S.pending.type='smokePlace'` (acciones `smokePlace{hex,wp}` / `smokeDone`): hasta n hexes distintos, en el hex de una unidad fresca activada apta (infantería o vehículo blindado) o adyacentes; el WP (US) se elige marcador a marcador; los "5" colocados se debilitan ("deplete") al terminar la orden.
AU-11. 3.31: los dos escuadrones de un pelotón eliminado heredan también la marca `fired` (disparo de Assault ya hecho).
AU-12. Cesión de Fate (44.2 Lanzallamas, 44.4 LMG): `fateReturn:true` (clave libre) en `fire`/`melee`/`opFire`/`returnFire` con `special` LMG|FLAME: el que posee Fate lo cede al rival y el activo se queda en la mano en lugar de ir a descartes (se sigue necesitando un activo en mano). Sin Fate la acción es ilegal. El re-roll (9.1) puede encadenarse sobre esa tirada (el rival ya tiene Fate).
AU-13. 45.13 Panzerfaust Ubiquitous: acción fuera de turno `panzerfaustRecover` de GE (sólo si posee Fate y la carta está en descartes) mientras no haya orden ni ventana abierta (= "al final de cualquier orden"); la carta pasa a su mano y Fate al US.
AU-14. Eventos Dash/Snap Shot: coste 1 Iniciativa (+2 si la unidad lleva Weapon Malfunction, que se retira; Hero no aplica: el coste es el del evento) y orden "en línea" de una sola unidad (`S.order.via='event'`), que al terminar reanuda el fin de turno. Reserves: nombre+tamaño exacto de una unidad dibujada en alguno de los `forces` del escenario (también los futuros), coste HE+AP del frente, hex de un Command amigo que estaba en mapa al sacar el chit; vehículos sólo en hexes transitables (y sin pasar el límite de columna); la orientación se elige (6 acciones por hex); el rival decide después (aunque el primero no comprase).
AU-15. s8 C: los hexes del Fuerte dan cover 8 (11 vs barrage) no acumulable (cover de Bunker); no se les aplica el -1D de melé de las fortificaciones (no hay marcador).

## Reglas de escenario (engine/scen.js)
SC-1. Mapa 8: la cadena de "dragon's teeth" (A5|A6 ... R10|R9, 35 hexsides, un solo camino borde a borde) se detectó por muestreo de píxeles grises en los puntos medios de las aristas y se verificó visualmente. Los 2 Obstacle Breach se colocan en el despliegue (`placeBreach`, 35 opciones); el Engineer / blindado de oruga puede abrir más (42.81, ya existente).
SC-2. s8 F: el ataque AV es 2d10+20 contra 2d10+defensa de FLANCO del vehículo (sin cover; sin blindaje = moral). Se aplica a cada hex del campo en que entra un vehículo (Move, Assault o Advance), de ambos bandos; sólo el US puede acogerse a la exención (Combined Arms = vehículo + infantería moviéndose juntos, con `move{double:true}`, que paga el doble de MP sólo el vehículo; la infantería paga lo normal). El Mack Truck no entra (ni se despliega) en el campo; el cañón desenganchado sí. Las minas del Sighting (43.3) van aparte.
SC-3. s8 B: se resta del Accuracy el hindrance de LOS (terreno + humo, mínimo 1 por 34.141) entre el spotter (Command, o infantería en Light Mortars) y el SR, en todo barrage alemán no aéreo y en los de humo.
SC-4. s8 D: "dentro de" = `u.fort` es Entrenchment/Pillbox y el destino tiene uno con capacidad (el que elegirá autoFort). Cresta = distinto `level`. Coste >1 -> 1; el movimiento no abre ventana de Op Fire (se cierra en el envoltorio de `move`). Sólo para el movimiento de una unidad sola (no de grupo).
SC-5. s8 E/C: FlaKvierling (y cualquier cañón desplegado en un hex del Fuerte: `u.static`) no mueve, avanza, pivota ni pivota para apuntar; del Advance sólo queda "quedarse". Las dos tiradas del ataque directo (no melé) se resuelven automáticamente a favor del atacante: impacto > fallo, mayor total y, en Op/Return Fire, que no quede Spent. Un cañón del Fuerte no dispara a un hex del Fuerte ni a través de ninguno de la traza de LOS (los hexes del Fuerte son edificios y suelen bloquear la LOS de todos modos).
SC-6. s9 B: un Engineer (de cualquier bando) en uno de los dos hexes del hexside B lo convierte en terreno abierto para el movimiento (LOS/cover no cambian: arroyo = clear, cover 0).
SC-7. s7 C: el mapa 7 no tiene hexes Comm Trench en los datos; "hexes de Comm Trench" = extremos de las aristas codificadas como tankObstacle (el arte marrón) y "no conectados" = la arista compartida no es ese arte. El hexside pasa a `S.breaches[key]='trench'` (leg 1 MP, ignora Wire/Roadblock; vehículos impasable: terrain.HEXSIDE.trench ahora lleva track/wheel INF). s7 B/C "en cualquier momento" = acciones fuera de turno (`EXT.off`), incluso con una ventana del rival abierta (apply borra la opción de Fate re-roll de la última tirada); "adyacente a una unidad Rifle" = hex a distancia 1 (no el propio hex), Rifle = `US_Rifle*` (no Green/Veteran); una opción por carta Command and Control en mano.
SC-8. s4 B: sólo se intercepta el `returnFire` de una unidad (ni el melé ni el Bazooka `playReaction`); GE decide (`elusiveTD`) sólo si tiene una carta *Battery* (no Counterbattery). Tras descartarla la ventana de Return Fire se cierra y el PaK 43 puede reubicarse hasta 2 hexes (`elusiveMove`, o quedarse): hex sin enemigos, no impasable para su modo y a distancia >= la actual de cada unidad US del mapa; conserva el facing, sale de su fortificación y no dispara minas (no es movimiento).
SC-9. s4 C: ya existía en rules.js (Fighter Bomber US como Counterbattery contra un Heavy Battery alemán, que retira la carta como un Counterbattery); se añadió test.
SC-10. s11 B: acción GE `fieldsOfFire{target}` en la ventana de Op Fire de una unidad US (tras cualquier gasto de MP), a <=10 hexes de H0, si GE controla I1; objetivo: la unidad actora o las de su grupo en ese hex; fila MG de la tabla de melé alemana (+1D contra columna, -1D contra fortificación; hindrance mínimo 1 o humo del hex); sin unidad ni Spent. Iniciativa "normal" = coste de Command del hex I1 (mission 0 / tactical 1 / sin mando 2). Una por ventana (= por actividad).
SC-11. s12 C: el Bog Check "como bocage" se hace en cada hexside que no cruza una carretera mejorada (`X.improvedCrossing12`); con cráteres en el destino sólo se hace ése. Dos Tigers no se apilan (tampoco al desplegar/entrar); Tiger <-> vehículo En Columna prohibido en ambos sentidos.
SC-12. El campo de minas AV (s8) y las hexsides B (s9) salen de data/extra.json (sin verificar contra el mapa físico).

## Apilamiento (3.32, 24.10, 43.11/43.21/43.4) — test/stack.test.js
ST-1. Sin límite general de unidades por hex. Límites reales: En Columna (1 PL / 3 escuadras de vehículos, `stepInfo` + eventos/reservas) y "dentro" de Bunker/Pillbox/Entrenchments (1 PL o 3 escuadras de una nacionalidad, infantería y cañones; `u.fort`, `autoFort`, `fortCapacityLeft`). Las unidades que comparten hex pero no caben comparten hex sin beneficio (43.11), no se les prohíbe entrar.
ST-2. Se entra en el fort sólo en el despliegue inicial/refuerzos/reservas o al mover/avanzar/asaltar (autoFort en `relocate`). 30.22: un pelotón mustereado hereda el fort sólo si cabe (3) tras retirar las 3 escuadras; si no, queda fuera (corregido: antes podía exceder 3). Deploy conserva fort (3 escuadras = 1 PL). No hay límite de pelotones/escuadras al deployar/mustear salvo el contramix (30.21/30.22).
ST-3. RESUELTO: acciones `enterFort` (activada para Advance/Assault/Move, cabe 1 PL/3 escuadras, infantería y cañones) y `leaveFort` (cualquier momento de la propia orden, prep o act, sin coste). Salir no se ofrece en reacciones/ventanas pending (aproximación de 'en cualquier momento'); tras salir, la unidad no reentra en la misma orden (evita ciclo).

## Auditoría 1 — Glosario, 1-10 (A1-n; ver AUDIT1.md, test/audit1.test.js)
A1-1. 4.2: `placeCommand` en cualquier hex del mapa (validación por contexto, no por enumeración; la UI/IA sólo ven los hexes útiles de AU-2).
A1-2. 6.52: `faceRevealed` (opcional, gratuita, del dueño) para orientar unidades con arco y Bunker/Pillbox revelados; por defecto miran al enemigo más cercano. La opción caduca en la siguiente acción que se aplique; la UI/IA pueden ignorarla.
A1-3. 4.33: un Command del hex puede acompañar a la unidad entera o en parte (`carry` = subconjunto de los marcadores del hex, también en movimiento combinado, Advance y salida del mapa). `exit` sin `carry` deja los Command en el hex (antes se retiraban si la unidad era la última).
A1-4. 3.31: si el pelotón que se movió/disparó (actor de una ventana Op/Return Fire abierta, `pending.moved`, `order.grp`) es eliminado, las escuadras de sustitución heredan ese papel (son "la misma unidad", 3.31) y la ventana sigue abierta para posibles Op Fire siguientes.
A1-5. Track Display (GE Sniper): el texto del Track Display lista "Advance, Assault, Move, Fire o Asset" (sin Rally); la regla 37 dice "cualquier orden por debajo del Sniper" (incluye Rally en la fila 4 alemana). Se sigue la regla 37 (texto de reglas > resumen).
A1-6. 1.12/30: un cubo de fila r mueve el peón r casillas aunque el tope (20) del rival se rebase: el peón se queda en el 20 (el reglamento no prohíbe dar la orden; 30.1 sólo limita la activación de unidades).
A1-7. Cara frontal del arco de fuego (3.4): 120º, los hexes alineados exactamente con los dos lados adyacentes al de frente cuentan como frontales (diagrama del reglamento; ver LOS_NOTES).
A1-8. Fate 9.1: el re-roll restaura el estado previo a la acción y repite sólo la última tirada de dados (los dados anteriores de la acción se conservan); el Fate se cede después de repetir pero la acción no depende de él (salvo `fateReturn`).


## Auditoría 2 — reglas 20-26 (A2-n; ver AUDIT2.md, test/audit2.test.js)
A2-1. 26.1 Spotting Round: el reglamento permite el SR en CUALQUIER hex con LOS (terreno) desde el spotter. `apply` lo acepta (R.srRelaxed: misma acción que una enumerada salvo `sr`; LOS sólo de terreno, sin hindrances ni Smoke; Light Mortars a 2-24 hexes); `legalActions` sigue enumerando sólo hexes con enemigos/Sighting (RULES_DOUBTS 11) para acotar el número de acciones. La UI debe ofrecer clic libre en hexes con LOS y enviar `playAsset` con `sr` arbitrario; la IA sólo usa la lista enumerada.
A2-2. 24.91/24.101: un vehículo queda En Columna en cuanto está en un hex de edificio o bosque por CUALQUIER vía (despliegue, refuerzo, Reserves, hex fijo del escenario, muster de escuadras en columna), no sólo al moverse. El límite 1 PL / 3 escuadras (24.102) también filtra las zonas de despliegue.
A2-3. 25: la Crew que sustituye a un cañón en fortificación (43.11: infantería y cañones) hereda la fortificación (mismo tamaño: 1 escuadra = 1 Crew, 1 pelotón = 3 Crews).
A2-4. 21.12: el techo de 40 turnos de `runTurnEnd` es sólo una salvaguarda del motor (con SD, 2d10 < turno termina seguro al pasar del turno 20).
A2-5. 24.8 (datos): 14 de 2219 lados de carretera de data/terrain no tienen el lado opuesto marcado en el hex vecino; `stepInfo.alongRoad` exige ambos (conservador). No se corrige por datos.

## AU3 (auditoría tercer tercio)
- AU3-1: la carretera ignora costes de hexside bocage/arroyo en todos los modos, sin Bog Check (24.8, 42.1, puentes). Roadblock/Wire doblan el coste base antes de sumar hexside y nivel.
- AU3-2: [SUPERADO 2026-11-13] la depresión es nivel -1 real y las crest lines se extraen del arte del mapa (data/crest, LOS_NOTES 5).
- AU3-3: Bazooka/Panzerfaust/RPzB solo se juegan en ventanas Op Fire/Return Fire contra el actor.
- AU3-4: WP no sufre hindrance; la acción Smoke usa el alcance de la munición elegida.
- AU3-5: legalActions genera solo SR en hexes enemigos (heurística); apply acepta cualquier hex en LOS del spotter (Piper: cualquiera; Light Mortars rango 2-24).

## Auditoría 4 — reglas 30-32 (A4-n; ver AUDIT4.md, test/audit4.test.js)
A4-1. 30.21/30.22: lo desplegado o mustereado no vuelve a mustear/desplegar en la MISMA orden (`S.order.dm`; ver arriba). Otros pelotones/escuadras siguen libres. Countermix ("up to three squads"): ilimitado (duda 9).
A4-2. 30.22 "con el mismo fire arc que cualquiera de las escuadras": si las tres escuadras de cañón/vehículo tienen orientaciones distintas, `legalActions` ofrece un `muster{units, facing}` por orientación (el elegido pone antes sus escuadras). Si todas coinciden la acción no lleva `facing` (idéntica a antes).
A4-3. 30.22: el pelotón mustereado queda "dentro del cráter" sólo si las tres escuadras lo estaban (el reglamento no lo dice; la lectura conservadora evita regalar cover).
A4-4. 30 paso 4 + 30.21 ("antes de que ella u otra unidad activada empiece sus actividades, incluida la Abandonment"): tras el primer `abandon` de la orden (`S.order.abandoned`) ya no se ofrecen deploy ni muster. Activar más unidades después sigue permitido (sólo cuesta Iniciativa).
A4-5. 30.1/30.21: un pelotón con hit marker F o M puede activarse para Fire/Move/Advance/Assault si puede desplegarse (en Command): el motivo del despliegue es justo que dos escuadras salgan frescas. Antes `canActivate` lo impedía (el pelotón Broken no podía hacer nada útil). Rally sigue exigiendo hit marker (36).
A4-6. 30.3: la orden termina con `endOrder` explícito aunque todas las unidades ya estén desactivadas (equivalente: no hay más actividad posible salvo colocar Command, que el reglamento permite "en cualquier momento").
A4-7. 30 (nota): "Available Command puede colocarse por uno o ambos jugadores en cualquier momento": el jugador sin turno sólo puede colocarlo en sus propias ventanas (Return/Op Fire) y cuando le toca decidir; no se ofrece durante la orden rival fuera de esas ventanas (sin efecto práctico: el Command sólo cuenta cuando se decide con él).

## Auditoría 5 — reglas 33-38, Resumen de órdenes, Playbook 41-45/50 (A5-n; ver AUDIT5.md, test/audit5.test.js)
A5-1. Hero / Weapon Malfunction: el Glosario los limita a la activación; el coste de Return/Op Fire usa `reactionCost` (sólo estado de mando). Lectura literal.
A5-2. Bazooka/Panzerfaust/RPzB ("play during any order"): AP jugable en órdenes propias y, en ventanas, sólo contra el hex del actor (evita abrir ventanas en exceso). Opción (b) = +1D sobre un ataque HE real contra edificio/fortificación dentro del rango de la carta (variante `rocket`).
A5-3. Fighter/Fighter Bomber: la segunda barrage es obligatoria (`airSecond`); sólo se puede pasar si no hay objetivos.
A5-4. Smoke Grenades (45.15): una vez por carta, sin límite de cartas por orden; el humo de otras fuentes no se agota.
A5-5. Combined Arms (35.3): el Op Fire elige munición AP si algún miembro del grupo tiene blindaje, HE si alguno tiene moral, libre si ambos.
A5-6. Lanzallamas: la elección de objetivo se expresa con la clave libre `flameTarget`; no se ofrece Lanzallamas en melee de reacción.


## Auditoría 6 — verificación integral reglas vs libro (A6A..A6F; ver engine/AUDIT6_*.md, test/audit6_*.test.js)
Corregido: regex JagdPz_IV vs Pz_IV (fire.js: melé/barrage), zona del marcador de avistamiento s1 (sin LOS US o cobertura, sin hex enemigo), northOfStream del mapa 9, pivote-sólo de 34.121 también en Return/Op Fire, brújula por mapa (COMPASS_RIGHT), Pre-Registered Fire (3.B) con el Air en manos del US, Combined Arms 35.3 (el jugador elige la escuadra), brecha de bocage con pivote libre (42.12), pivote libre ANTES de las minas (35.21), vehículos revelados/colocados ocultos En Columna (24.101), límite de 12 marcadores Inside Crater (41.12).
Abiertos (documentados, no cambiados): DOUBTs listados en AUDIT6_*.md (marcha atrás x3 sobre coste total, arroyo por carretera, Fate 9.1 repetir precisión de barrage, bazooka/Panzerfaust "durante cualquier orden" limitado al hex del actor, cubo de impactos 78 vs 80).

A6B-1 resuelto (2026-11-13): crest lines de colinas y depresiones extraídas del arte (tools/crest.py -> data/crest); 24.511-24.513 aplicadas literalmente con depresión = -1. Sólo cuentan las crest lines en hexes intermedios (24.512 "in an intervening hex").
s12.C resuelto (2026-11-13): lados de carretera gris re-extraídos del arte del mapa 12 (color en cada cruce de hexside): 21 lados añadidos, 1 quitado (I11 W, camino de tierra); 28 hexes de edificio con carretera mejorada. La victoria sólo cuenta `improvedHex12` (ya no cualquier carretera).

## Dudas resueltas (2026-11-13; test/doubts.test.js)
Cambios de comportamiento:
- 9.1 Fate: `fateReroll{group:i}` repite CUALQUIER tirada de la última acción (precisión del barrage, Sudden Death que no acaba la partida, cada dado del reseed...), no sólo la última; los dados posteriores se conservan por posición. Límite del modelo atómico: el jugador ya ha visto las tiradas posteriores al decidir.
- 45.2/45.13/45.14: el cohete AP en ventanas de Op/Return Fire se ofrece contra cualquier blindado a su alcance ("any one hex... against an adjacent hex"), no sólo el que actúa.
- 38: el mazo se rebaraja en cuanto se agota al robar ("immediately shuffle").
- 30.3: la unidad que gasta su último MP (pivote estacionario, fuego de Assault, cráter) queda terminada, como al mover.
- 35.3: `combinedArms` sólo vale para el grupo que mueve en ese momento.
- 43.3 + 22.2: salir del mapa desde un hex con Mines activa el ataque ("moves or advances... out of its hex").
- 43.11/43.21/43.4 "may freely enter": al mover o avanzar a un hex con fortificación con sitio, el jugador elige entrar (por defecto) o quedarse fuera (`noFort:true`).
- 6.4b + 3.31: pelotón de ruedas bajo Wire/Roadblock revelado: se puntúan el pelotón y sus dos escuadras (también en hex impasable).
- 24.10/24.101: un vehículo puede desplegarse en un hex de edificio/bosque con carretera (queda En Columna; respeta 24.102).
Confirmadas sin cambio (el texto respalda al motor):
- 35.22 marcha atrás: "triple (3x) the normal move cost" = el coste normal completo de entrar (terreno + hexside + nivel).
- 42.7/24.8 arroyo por carretera: Road Movement sólo aplica el coste del hexside si NO se va por la carretera; 42.2 el puente señala el cruce.
- 42.8 Tank Obstacle por carretera: impasable; en el arte de los mapas 7 y 11 la zanja está dibujada sobre la carretera, sin puente.
- 31.1 hit M: el Summary of Orders dice "can't advance or pivot".
- 23.33 Smoke por vértice: "any portion of a hex... including its hexsides": cuenta.
- 22.2 salida de unidades no frescas (s10/s13): permitida, 0 VP (sólo puntúan las frescas).
- 3.31 marcador del pelotón eliminado: las dos escuadras son idénticas (misma ficha, hex, orientación y estado): la elección no tiene efecto.
- s13 "not within two hexes of a map edge": se excluyen las dos primeras filas desde el borde. s7 D: "US Rifle unit (only)". s11: áreas de entrada cotejadas con el arte del mapa 11 (A/747 A24-A25, 175th A20-A21, C/747 A18, 115th A12-A16, Lt. Shaw A3-A6).
No resolubles con el material disponible (se mantiene lo que hay):
- 60.23 copa de impactos: el módulo VASSAL trae 78 marcadores y el libro dice 80; sin la plancha de fichas no se sabe cuáles faltan.
- Copa agotada: el libro no lo cubre. Tablas de melé (imagen borrador de 2019 del módulo) y fila de fuego de Wespe/AA Jeep/Mack Truck: sin otra fuente.
- 3.31/30.21 límite de fichas ("countermix"): no hay recuento de fichas en los datos; el motor no limita.

35 (3.er párrafo) resuelto (2026-11-13): cualquier conjunto de unidades activadas del mismo hex puede mover junto (una acción `move` con varias `units`, una sola ventana de Op Fire) y separarse después; hasta 6 unidades se ofrecen todos los subconjuntos, con más además el grupo completo. El pivote libre de la acción se aplica a todas las piezas con arco del grupo. Combined Arms (35.3) ya no define quién puede agruparse, sólo quién recibe cover 0: una escuadra por vehículo blindado escuadra; un pelotón o tres escuadras por pelotón blindado (en el orden de `units`).

## Auditoría 7 (G, H, J)
- Corregido (J): 11.C Clear Skies solo artillería/humo (no aviones); 5.B Hidden SP Guns exige cruzar bocage; s13 oculta refuerzos del rival en publicView; 60.51 despliegue inicial de pelotones (acción `setupDeploy`, hasta los Command Available sin contar refuerzos; solo se ofrece mientras queden unidades por colocar); zona 7th Company de s7 solo al este del foso (filas >= G en F3-F7); Kimbrough 7.C no se coloca sobre bordes tankObstacle.
- Abierto (J #3): el mapa 7 no tiene hexes commTrench (trinchera y foso codificados juntos como tankObstacle); requiere confirmar la geometría (TERRAIN_QA2 §3).
- Duda (H): back FP del US_M5A1_PL (14) no está impreso en la fuente; no se cambia.
- Detalle completo de G/H/J en AUDIT7_G.md, AUDIT7_H.md, AUDIT7_J.md.

## Auditoría 7-I (invariantes / fuzz; detalle en AUDIT7_I.md)
- Corregido: I7-1 publicView ya no revela el tipo de una fortificación oculta (type:'hidden'); I7-2 vehículos no se ocultan/colocan (hide, placeConcealed s5) en hex impasable o sobrecargado; I7-3 eliminateUnit limpia ids muertos de order.activated, grp.moved y pending.moved.
- Dudas abiertas: I7-4 (sin fateReroll en fase placement), I7-5 (desempate de Sudden Death tras fateReroll deja el ganador sin Fate), I7-6 (pending.card muestra el id de la carta Let's Go), I7-7 (fateReroll por grupo desplaza otras tiradas de la acción por el sorteo del cup).

## Mapa 7: trincheras de comunicación sacadas del arte (resuelve J #3)
- tools/trench7.py separa el arte marrón en el foso antitanque (arco liso rotulado "antitank ditch", F7→H3) y tres trazos en zigzag (Communication Trench, 42.3).
- Foso: 11 hexsides tankObstacle (F3|G4, F4|G4, F4|G5, F5|G5, F5|G6, F6|G6, F6|G7, F7|G7, G3|G4, G3|H3, H2|H3). Los otros 22 hexsides tankObstacle anteriores eran arte de trinchera y se han quitado.
- Trincheras: hexes commTrench G5, G6, H6, H4, I4, J3 (trazo largo), I7, I8, J7 (bucle) y G8 (trazo corto); hexsides trench G6|H6, G5|G6, G5|H4, H4|I4, I4|J3, I8|J7, I7|J7.
- Zona 7th Company: edificios + commTrench en filas >= G (este del foso; N a la derecha de la imagen), SIN G8: su trazo corto queda más allá del extremo F7 del foso y no está al este de él.
- 7.C Kimbrough: pares adyacentes de trinchera no conectados = H6-I7 (une los dos sistemas) e I7-I8 (cierra el bucle).

## Auditoría 8-K (tests dirigidos: melee, exit, unhook, brechas; test/audit8_K.test.js)
- BUG corregido: `breachObstacle` (42.81) no admitía que el jugador eligiera qué carta descartar (faltaba en FREE de engine/rules.js): con más de una carta en mano la UI (que sí lo ofrece) recibía "illegal action". Ahora la carta elegida se descarta.
- Verificado contra el texto: 31.2/32.2/35.4 (quién entra/sale de melé por orden), 34.21 (el oponente elige el blanco), 34.22/34.231 (dados y hindrance de melé), 22.2 (salida: coste 1 MP, hit marker al cup, VP sólo fresca), 42.12/42.11 (brecha de bocage: Move, oruga, activo, todos los MP, Bog Check), 42.81 (brecha de obstáculo: Move, oruga o Engineer, activo, todos los MP, clear sólo para movimiento), 44.6 (Unhook: fresca, 6 MP en Move/Assault, mismo tamaño, arco opuesto).
- DUDA: s10/s13 permiten que unidades US NO frescas salgan del mapa por la zona de salida (0 VP); el libro sólo da VP por las frescas y 22.2 exige que las condiciones de victoria "permitan" la salida. Se mantiene permitido.
- DUDA: s13 menciona un "German exit area" sin VP asociados; el motor no deja salir al alemán.

## Bloque A de PENDIENTES (2026-11-14)
- 5.B: JagdPz IV colocable "at any time after the first MP of the game has been spent" (turno libre alemán y ventanas de reacción), LOS a cualquier US con bocage del hex; 3 Op Fire sólo durante Move/Assault US. 1.B/12.B: cualquier hex de edificio/bosque, sin exigir LOS ni alcance.
- 9.1: Fate se puede usar también durante placement/split. 21.3: tras fateReroll desempata quien tiene Fate al acabar.
- 13.C: el alemán puede salir por la German exit area (0 VP).
- Resueltas por texto sin cambio: minas sobre escuadras sustitutas (no aplica), coste del pivote en Return Fire (parte del ataque), Let's Go no es fuga de información.
