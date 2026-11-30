> Registro histórico: los BUG de este fichero ya están corregidos. Estado vigente en engine/PENDIENTES.md.

# AUDIT6_E: Auditoría independiente, capítulos 1.1-1.2, 30, 31, 32, 35, Playbook 41/42, 43.3

Test: `node test/audit6_E.test.js` (OK=105, BUG(known)=6, DOUBT=7, fallos inesperados 0). Salida exit 0.

Verificación adicional (scratch): oráculo propio de costes de movimiento vs `MV.stepInfo` sobre 68.526 combinaciones en los 14 mapas, 0 diferencias.

## Tabla

| Regla | Comportamiento | Estado | Test (test/audit6_E.test.js:línea) | Detalle |
|---|---|---|---|---|
| 1.1 | matriz de órdenes US/GE idéntica a la impresa (fila 1..10) | OK | :46 | |
| 1.12 | un cubo en la fila r permite la orden de la fila r o cualquiera de filas inferiores (y sólo esas); sin cubo en ninguna fila >= la orden, no se ofrece | OK | :52 | |
| 1.12/30 | giveOrder: quita UN cubo de la fila elegida (a "usados") y mueve el peón r casillas hacia el rival (US resta, GE suma) | OK | :61 | |
| 1.2 | peón en casilla 0: tiene la iniciativa quien posea Fate; peón en lado propio: ese jugador; toAct lo refleja | OK | :70 | |
| 1.2/30 | Cubo que rebasa el 20 rival: el peón queda en el 20 (nunca fuera de [-20,20]) | OK | :76 | |
| 1.2 | tope duro: gastar más allá del 20 deja el peón en 20 (US con init=-?) | OK | :87 | |
| 38/1.1 | Support: el cubo paga su fila y roba X cartas (US: Div 4, Reg 3, Bn 2; GE: Div 3, Reg 2, Bn 1) y la orden termina sola | OK | :97 | |
| 37/1.12 | Sniper: se ofrece con cubo en fila >= Sniper y cada orden POR DEBAJO (US fila 9: Asset..Regiment; GE fila 7: Asset..Advance); nunca Sniper ni órdenes por encima | OK | :106 | |
| 20.1/30 | una orden anunciada se cumple íntegra: mientras hay orden en curso nadie puede dar otra (giveOrder no aparece, ni para el rival) | OK | :119 | |
| 30 paso 5 | pasar: endOrder en preparación cuesta lo que costó el cubo, sin refund, y des-activa a todos | OK | :125 | |
| 30.1/4.32 | coste de activar: Mission 0, Tactical 1, Out of Command 2 (Initiative) | OK | :135 | |
| 4.31 | Mission trumps Tactical (dos marcadores en radio: coste 0); radio exacto = nivel C&C (distancia <= radio, incluye hex propio); radio 0 sólo el hex del marcador | OK | :142 | |
| 4.31 | el Command enemigo, el terreno y las unidades enemigas no cuentan; sólo Command ACTIVO en mapa (no Available/Pending) | OK | :152 | |
| 30.1 | no se activa si el coste rebasaría el 20 rival: US en -19 no puede activar Out of Command (2) pero sí Tactical (1) y Mission (0); GE simétrico | OK | :157 | |
| 30.1 | activar es opcional por unidad, cada unidad se paga una vez por orden y una unidad puede activarse en varias órdenes del mismo turno | OK | :174 | |
| 30.1/36/34/35/31 | elegibilidad de activación por orden: Rally sólo con hit marker; Fire/Move/Assault/Advance respetan hit F/M | OK | :181 | |
| 35/32 | unidad con velocidad 0 (obús) no se activa para Move/Assault; sí para Advance/Fire | OK | :196 | |
| 30.1/35.1/32.1 | MPs al activar: Move = velocidad impresa; Assault = la mitad SIN redondeo (5 -> 2.5); Advance 0 (se ignora) | OK | :202 | |
| 30.21 | Deploy: pelotón Mission/Tactical -> 3 escuadras iguales en su hex, activadas; el hit marker del pelotón va a UNA escuadra; las otras dos frescas; Out of Command no puede | OK | :210 | |
| 30.21 | Deploy sólo antes de empezar actividades (no tras begin) y antes de Abandonment; conserva facing en cañones/vehículos | OK | :222 | |
| 30.22 | Muster: 3 escuadras activadas, mismo hex, mismo nombre, frescas y en mando -> pelotón activado; no con una hit, ni Out of Command, ni hexes distintos, ni nombres distintos | OK | :230 | |
| 30.21/30.22 | Out of Command no puede mustear aunque las 3 escuadras se hayan activado (pagando 2 c/u) | OK | :240 | |
| 24.x/42.x | tabla de costes por modo (leg/track/wheel) de cada terreno, transcrita del texto | OK | :248 | |
| 24.8 | carretera: leg 1, track 1/2, wheel 1/4 SÓLO si se cruza un hexside de carretera; si no, el terreno del hex | OK | :261 | |
| 24.55 | subir de nivel: +1 MP por nivel a pie, +3 por nivel en oruga/rueda; bajar 0; (edificio leg 2 + 1 = 3) | OK | :266 | |
| 42.1/42.7/42.8 | hexsides: bocage +2/+6/imp (salvo carretera); stream +3/+6/+9; tank obstacle +1/imp/imp; se suman al coste del hex | OK | :272 | |
| 35.1 | costes reales en mapa: leg/track/wheel sobre open/rough/field/woods(centro fuera del arte)/edificio(centro fuera) | OK | :282 | |
| 24.9/42.9 | centro del hex sobre arte de edificio/bosque: oruga y rueda impasables (salvo carretera); a pie 2; mapas 0 (bosque A3->A2) y 0 (edificio E5->F5) | OK | :290 | |
| 42.5 | campo en mapa 2 (P17->P16): 1.5 / 1 / 2.5 | OK | :297 | |
| 42.1 | bocage en mapa 0 (E2->F2): leg 1+2, oruga 1+6 con Bog Check, rueda imposible | OK | :298 | |
| 42.7 | arroyo en mapa 9 (D4->E5): leg +3, oruga +6, rueda +9 | OK | :302 | |
| 42.8 | obstáculo anticarro (mapa 8: R9->R10): leg +1; oruga y rueda impasables; las brechas lo convierten en claro para movimiento | OK | :305 | |
| 42.3 | Comm Trench (mapa 11 E15->F15): leg 2; vehículos impasables | OK | :310 | |
| 42.4 | cráteres (mapa 8 R8->Q8): leg 1, oruga 2 + Bog, rueda 3 + Bog | OK | :314 | |
| 24.55 | subida real (mapa 2 L24->K25, nivel 1): leg 1+1, vehículos +3 | OK | :318 | |
| 35.1/35.22 | marcha atrás: triple coste del terreno; fuera del eje frente/atrás no hay paso; sólo guns/vehículos tienen eje | OK | :323 | |
| 35.1 | una unidad no entra en un hex si no tiene al menos el coste total (sin "movimiento mínimo") | OK | :332 | |
| 35.21 | pivote libre tras entrar: ±1 lado, antes de cualquier Op Fire, también en marcha atrás; no 2 lados | OK | :341 | |
| 35.21 | el pivote libre ocurre ANTES de la ventana de Op Fire (el actor ya está orientado) | OK | :348 | |
| 35.23 | giro estacionario: 1 MP, a cualquier lado, sólo guns/vehículos con >=1 MP; abre ventana de Op Fire; infantería no pivota | OK | :352 | |
| 5.2/35 | hit M: no mueve, no avanza, no pivota (estacionario) ni gasta MP; hit F sí mueve | OK | :358 | |
| 31.1 | infantería avanza a CUALQUIER hex adyacente (incluido bosque/edificio/arroyo) con 0 MP: velocidad y costes ignorados; luego se detiene | OK | :366 | |
| 31.1 | se puede avanzar sobre hexside costoso/estrecho para infantería (bocage, arroyo) pero no sobre lo impasable (vehículo sobre bocage sin carretera / obstáculo anticarro) | OK | :373 | |
| 31.1 | guns/vehículos avanzan sólo al hex central del arco frontal o del de flanco; pivote antes O después, nunca ambos; pivotar sin avanzar es libre | OK | :380 | |
| 31.2 | Advance: sólo infantería entra/sale de melé; guns/vehículos prohibidos (entrar y salir); pueden pivotar en un hex de melé | OK | :390 | |
| 31.1 | Advance es inmune a Return/Op Fire: no se abre ninguna ventana aunque haya enemigos | OK | :398 | |
| 4.33/31.1 | el Command del hex acompaña (todos/algunos/ninguno) al avanzar; Command no se mueve solo | OK | :402 | |
| 42.11 | Bog Check de bocage también en Advance (oruga): Immobilized -> la unidad NO entra y queda con el marcador; si no, entra | OK | :407 | |
| 42.41 | Bog Check de cráteres también en Advance y aunque se avance por carretera: ofrecido por stepInfo (bog=craters) | OK | :414 | |
| 32.1 | Assault: velocidad a la mitad sin redondeo; MG42 (5) -> 2.5: dos hexes abiertos (2 MP) y NO un tercero (queda 0.5) | OK | :421 | |
| 32.1 | Assault: disparo de asalto gasta 1 MP, una sola vez por unidad, antes/durante/después de mover o en vez de mover; necesita >=1 MP; -1D al disparo directo | OK | :426 | |
| 32.1/32.3 | el disparo de asalto es un gasto de MP: el rival responde con OP FIRE (no Return Fire), y puede haber varias Op Fire | OK | :434 | |
| 32.1 | melé en Assault: también cuesta 1 MP y NO sufre -1D (tabla de melé) — sólo vehículos entran en melé | OK | :439 | |
| 32.2 | Assault: sólo VEHÍCULOS entran/salen de melé; infantería y cañones prohibidos | OK | :447 | |
| 35.4 | Move: sólo CAÑONES entran/salen de melé; infantería y vehículos prohibidos | OK | :455 | |
| 35.6 | tras un movimiento de la unidad activada se abre la ventana de Op Fire del rival (sólo si hay reacción posible); el activo no puede actuar mientras tanto | OK | :474 | |
| 35.6 | actividades con gasto de MP que abren Op Fire: mover, pivote estacionario, disparo de asalto, entrar/salir de cráter (Move), Unhook; NO abre: doneUnit, Advance, Abandono/Deploy/Muster | OK | :481 | |
| 35.62a | coste de Op Fire: 2 Out of Command, 1 Tactical, 0 Mission; se paga al disparar (acierte o falle) | OK | :494 | |
| 35.62a | no se puede Op Fire si el coste rebasa el "20" rival (init GE +20): OOC (2) imposible desde 19 y 20; Tactical (1) desde 20; Mission (0) siempre; funciona con el peón en el lado rival | OK | :501 | |
| 35.62a | mismo límite para el US como inactivo (peón hacia -20) | OK | :508 | |
| 35.63 | Spent: dado <= ROF deja la unidad Spent (aunque falle por hindrance); Spent no puede Op Fire hasta que acabe la orden; con dados > ROF sigue disponible (pero no dos veces por gasto de MP) | OK | :515 | |
| 35.63 | Spent persiste entre ventanas de la misma orden y se retira al acabar la orden del activo (completeOrder) | OK | :526 | |
| 35.61 | munición obligada: AP si el actor es blindado, HE si tiene moral; ambas (a elegir) si hay grupo mixto | OK | :534 | |
| 35.62e | Op Fire con AP: -1D (2d10 -> 2d8 a alcance 2 con alcance impreso 9); con HE no; Return Fire AP no tiene el -1D | OK | :542 | |
| 35.62d | unidad en melé no puede Op Fire a un hex ajeno; sí lo hace en melé contra el actor si éste entra en SU hex | OK | :548 | |
| 35.62d/35.4 | un grupo mixto en el hex actor: Op Fire melé siempre sobre la última unidad que actuó (34.21) | OK | :555 | |
| 35.6 | sólo unidades NO activadas, sin hit F, y no Spent, del inactivo; el activo nunca reacciona; unidades fuera de rango/LOS no tienen opción | OK | :559 | |
| 35.62b/c | varias Op Fire por gasto de MP con distintas unidades; cada una una vez; tras cada Op Fire la ventana sigue abierta mientras haya opciones; cada gasto nuevo reabre | OK | :566 | |
| 35.3 | Combined Arms: infantería que se mueve en grupo con un vehículo blindado reclama cover 0 en abierto (en vez de -1) contra Op Fire; sola, -1 | OK | :572 | |
| 35.3 | Combined Arms: un vehículo SIN blindaje (Mack Truck/AA Jeep) no da el beneficio; guns tampoco | OK | :581 | |
| 35.3 | Combined Arms: vehículo ESCUADRA con 1 escuadra de infantería (nunca pelotón); vehículo PELOTÓN con 1 pelotón o hasta 3 escuadras | OK | :585 | |
| 35.1 | un movimiento se completa antes de empezar otro, salvo grupo del mismo hex; terminar = doneUnit; unidades del hex de salida pueden seguir al grupo | OK | :591 | |
| 4.33 | Command: acompaña al moverse (todos/algunos/ninguno); se queda al no llevarlo; sale del mapa con la unidad = se retira; no cuesta MP | OK | :597 | |
| 4.34 | Command en un hex con enemigo y sin unidad amiga es eliminado inmediatamente (captura) | OK | :603 | |
| 24.10/24.91/42.92 | un vehículo que entra en edificio/bosque transitable queda En Columna al instante; al volver a terreno normal se retira | OK | :611 | |
| 24.102 | límite En Columna: 1 pelotón O 3 escuadras de vehículos por hex, siempre (propios y enemigos) | OK | :619 | |
| 35.5 | por carretera a un hex impasable para el vehículo -> En Columna; allí sólo se sale por hexside de carretera | OK | :633 | |
| 42.9/24.91 | vehículos no cruzan hexside cubierto totalmente por arte de edificio/bosque (salvo carretera); a pie sí | OK | :641 | |
| 42.11 | Bog Check al cruzar bocage (oruga): Immobilized -> el marcador va al hex que dejaba, MP gastados (Op Fire permitido), no entra; si no sale Immobilized el marcador vuelve al cup y entra | OK | :653 | |
| 42.11 | el Bog Check ocurre ANTES de cualquier Op Fire: la ventana (si la hay) ya ve el resultado; con Immobilized el actor sigue en el hex de salida | OK | :661 | |
| 42.12 | Brecha de bocage: descartar un activo (Move solamente), gasta TODOS los MP; si no se inmoviliza, el hexside pasa a "claro" para movimiento; sin activo / sin oruga / en Advance no se ofrece | OK | :665 | |
| 42.12 | Brecha con Bog Check Immobilized: NO se coloca el marcador; el activo ya se descartó | OK | :676 | |
| 42.12 | Brecha con el activo: se puede pivotar 1 MP antes (pivote estacionario) y luego brechar con los MP restantes | OK | :680 | |
| 42.42 | Inside Crater (mapa 8, hex Q8): 2 MP, Move/Assault; Advance gratis pero no ambas cosas en la misma orden; sólo infantería | OK | :685 | |
| 42.42 | Inside Crater: la unidad no tiene LOS a otros hexes y es inmune a fuego directo mientras esté dentro | OK | :695 | |
| 42.4 | cover en cráteres: 0, o -1 si la unidad está activada para Move/Assault | OK | :699 | |
| 42.41 | Bog Check de cráteres al ENTRAR (Move, oruga y rueda; también por carretera): Immobilized -> queda en el hex de cráteres con MP 0; si no, la unidad sigue | OK | :703 | |
| 42.31 | Comm Trench conectada: leg cruza el hexside con trinchera por 1 MP (en vez de 2) e ignora Mines/Roadblock/Wire de ambos hexes; vehículos no | OK | :710 | |
| 43.3 | Mines revelado: ataca a TODA unidad (propia o enemiga) que se mueve/avanza DENTRO de su hex; con la tabla de melé "Mines", hindrance ignorado | OK | :718 | |
| 43.3 | Mines ataca también al SALIR de su hex, y al avanzar (Advance) en ambos sentidos; no a las unidades que ya estaban dentro cuando entra otra | OK | :725 | |
| 43.3 | unidad que se mueve DENTRO de una trinchera conectada o que no cruza el hex minado: sin ataque; pelotón eliminado al salir: sus escuadras quedan en el hex al que entraba; unidad fresca golpeada al salir queda en el hex destino | OK | :732 | |
| 43.3 | Mines: +1D vs vehículo En Columna, -1D vs unidad en fortificación (procedimiento de melé); hindrance 0 (sólo falla por tabla) | OK | :738 | |
| 43.3 | Mines revelado por un Sighting: su dueño las deja en el hex o las pone en uno de los seis adyacentes (7 opciones) | OK | :744 | |
| 44.6 | Unhook: unidad fresca con "U", 6 MP en Move/Assault, gasto no combinable, Op Fire; el cañón sustituto (mismo tamaño) con arco opuesto, activado | OK | :750 | |
| 44.6 | Unhook: el cañón sustituto ya ha gastado los MP del camión (obús velocidad 0 => 0 MP; AT gun de velocidad 2 con camión que gastó 8 -> 0) | OK | :758 | |
| 43.11/43.21 | entrar a una fortificación del propio hex: libre sólo si activada para Advance/Assault/Move y cabe (1 PL / 3 escuadras); vehículos nunca; salir en cualquier momento | OK | :762 | |
| 4.2/30 | el Command disponible se puede colocar entre órdenes, en preparación, durante la acción y en ventanas de Return/Op Fire (de cualquiera de los dos bandos); no cuesta Iniciativa | OK | :770 | |
| 25/30 | Abandon: escuadra -> 1 Crew, pelotón -> 3 Crews, mismo hex, activadas, con SU velocidad (Move 5 / Assault 2.5 / Advance 0); el hit marker vuelve al cup; el abandono no puntúa VP; antes de actividades | OK | :779 | |
| 30.3/35 | una unidad con MP agotado tras MOVER queda desactivada (done) tras la ventana de Op Fire y deja de ser "activada para Move" | OK | :786 | |
| 1.11/1.12 | los 14 escenarios empiezan con exactamente 10 cubos en la matriz (sum(matrix)+used = 10) y peón en [-20,20] | OK | :791 | |
| 20/21.12 | el turno termina exactamente en la orden que deja 0 cubos (ni antes ni después) y se resiembran 10 cubos | OK | :794 | |
| PROP | invariantes (Initiative en [-20,20], cubos=10, sin sobreapilar Column/fort, vehículos sólo en terreno permitido o En Columna, Spent/activada sólo dentro de una orden, Op Fire siempre pagable y elegible) en partidas IA-easy/aleatoria de los 14 escenarios | OK | :842 | |
| 24.103 | Column se retira en el instante de entrar en un hex que no la exige (antes de cualquier Op Fire) | OK | :872 | |
| 42.81 | Brecha de obstáculo anticarro: Move solamente, vehículo de oruga o Engineer, descarta un activo, gasta TODOS los MP, coloca Breach en un hexside de obstáculo de SU hex; Op Fire permitido | OK | :877 | |
| 43.5/43.6 + 31 | Advance con Roadblock/Wire: oruga entra a Roadblock (y sale) sólo por Advance; leg sólo Advance en Wire; ruedas nunca; Move/Assault prohibidos | OK | :885 | |

| 35 / 35.3 | Combinada: solo se ofrece la primera escuadra (`inf.slice(0,1)`), el jugador no elige cuál acompaña | BUG | engine/rules.js:534 (genMove) | Cambio mínimo: Emitir una acción por cada subconjunto válido de infantería (hasta el límite del vehículo). |
| 35 (3er párr.) | Unidades del mismo hex 'pueden mover juntas': genMove solo produce `units:[u]` o [blindado+infantería]; no se puede mover un grupo de infantería/cañones; cada escuadra abre su ventana de Op Fire | BUG | engine/rules.js:505 (genMove) | Cambio mínimo: Ofrecer acciones `move` multi-unidad para unidades del mismo hex activadas con coste cubierto. |
| 42.12 / 35.21 | La brecha de bocage emite solo `pivot:0`; se pierde el pivote libre de ±1 que sí ofrece el cruce normal | BUG | engine/rules.js:512 | Cambio mínimo: Iterar pivots [0,1,-1] también en la acción con `breach:true`. |
| 35.21 | El pivote libre debe ocurrir antes de acciones disparadas (Mines). `H$('move')` llama a `relocate` (minesAttack) antes de aplicar el pivote y lo omite si la mina deja M (`cannotMove`). Verificado: facing queda 3 en vez de 4 | BUG | engine/rules.js:945-947 | Cambio mínimo: Aplicar el pivote antes de `relocate`. |
| 24.101 / 6.52 | `core.revealSighting` (rama hidden) coloca vehículos ocultos sin `settleColumn`: StuG PL en hex edificio/impasable sin Column (hallado por PROP, s9 seed 2) | BUG | engine/core.js:202 | Cambio mínimo: Llamar a `settleColumn` y respetar el límite 24.102 tras colocar. |
| 24.101 / 1.B | `placeConcealed` tampoco llama a `settleColumn` (s5 seed 7: JagdPz IV en G5/I5 sin Column) | BUG | engine/rules.js:886-888 | Cambio mínimo: Mismo cambio: `settleColumn` tras colocar. |

| 35.22 | La marcha atrás x3 se aplica al coste TOTAL (terreno+hexside+nivel); el texto es ambiguo | DOUBT | doubts[] en test | Documentado en el test; requiere decisión de diseño |
| 42.7 / 24.8 | El hexside de arroyo no se cobra al cruzar por carretera (el puente 'no tiene efecto de juego') | DOUBT | doubts[] en test | Documentado en el test; requiere decisión de diseño |
| 30.3 / 35.1 | Unidad cuyo último MP se gasta en pivote estacionario, disparo de asalto o acción de cráter no queda `done`; sigue activada (cara trasera, -1 cover) hasta doneUnit/endOrder | DOUBT | doubts[] en test | Documentado en el test; requiere decisión de diseño |
| 35.3 | El flag `combinedArms` permanece tras el movimiento en grupo: cover 0 ante Op Fire posteriores sobre el mismo hex | DOUBT | doubts[] en test | Documentado en el test; requiere decisión de diseño |
| 22.2 / 43.3 | Salir del mapa desde un hex minado no dispara las minas | DOUBT | doubts[] en test | Documentado en el test; requiere decisión de diseño |
| 31.1 | Una unidad con hit M no puede pivotar en Advance (según Summary of Orders) | DOUBT | doubts[] en test | Documentado en el test; requiere decisión de diseño |
| 43.11 / 43.21 | Entrar a fortificación al mover es automático (autoFort), no elección; leaveFort solo más tarde en turno del dueño | DOUBT | doubts[] en test | Documentado en el test; requiere decisión de diseño |

| 35 hooking / transporte de infantería | No existen en las reglas de FF29 (solo Unhook 44.6 con Mack Truck, cubierto) | NO-COMPROBABLE | n/a | |
| Elementos de interfaz (fire arcs dibujados, ayudas visuales) | No aplican al motor | SOLO-UI | n/a | |
