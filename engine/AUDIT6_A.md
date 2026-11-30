> Registro histórico: los BUG de este fichero ya están corregidos. Estado vigente en engine/PENDIENTES.md.

# AUDIT6_A — Rulebook 1-8 y 20-22 (auditoría independiente)

Test: `node test/audit6_A.test.js` (99+ casos, exit 0; los BUG van marcados `{known:true}`). Partida del TEXTO del reglamento (y de las páginas 4, 8, 9, 11 como imagen).
Estados: OK / BUG / DOUBT / NO-COMPROBABLE / SOLO-UI.

## BUGs

| Regla | Comportamiento | Estado | Test / fichero:línea | Detalle y cambio mínimo |
|---|---|---|---|---|
| 6.1 (+ s1 setup) | Sighting "se colocan del mismo modo que las demás fuerzas" | BUG | test "6.1 BUG" / rules.js:164 (`genPlacement`) | En s1 la zona GE es dinámica (cobertura positiva o cero cobertura sin LOS de unidad US) y sólo se aplica a las unidades (`deployZone`, rules.js:93-98); los Sighting usan `z.all` (216 hexes frente a 149). 134 hexes ilegales. Propuesta: para marcadores `sighting` usar `deployZone` de una unidad pendiente de la misma `force` (o aplicar el filtro `z.dyn`). Otros escenarios: sin diferencias (verificado). |
| 22.3/s9 | "North of the stream" para la puntuación final de s9 | BUG | test "s9 BUG" / zones.js:38 `northOfStream` | La flood-fill parte de `edge.N` (fila superior de la imagen, que contiene hexes de AMBOS lados del arroyo) y devuelve los 216 hexes: todas las unidades US puntúan. En el mapa 9 el compás (esquina inferior derecha) apunta N hacia la DERECHA de la imagen y el arroyo discurre arriba-abajo; "norte" = lado A1-A4 (y toda la zona a la derecha del arroyo). Propuesta: sembrar la flood-fill desde un hex del lado correcto (p. ej. A1) y no cruzar aristas `stream`. Efecto: victoria final de s9 mal calculada (+VP a US por unidades al sur). |
| idem | Puntuación final 9/3/3/1 | BUG (consecuencia) | test "s9 fin de partida" / victory.js:131-136 | Con unidades al sur suman igual (20 en vez de 16 en el caso de test). |

## DOUBTs / limitaciones

| Id | Regla | Detalle |
|---|---|---|
| A6A-1 | 9.1 + 21.22 | La tirada SD que NO acaba la partida no es repetible con Fate: el fin de turno es atómico y el reseed (10 dados) pasa a ser "la última tirada". La SD que acaba la partida sí es repetible (test OK). El Play Hint de 21.22 permite repetirla (también para evitar el fin). Propuesta: parar tras la SD con ventana opcional de Fate. |
| A6A-2 | 6.4b + 3.31 | Plana de ruedas (US_M8_Armored_Car_PL, US_Mack_Truck_PL) bajo Wire/Roadblock revelado: el motor la elimina sin dividirla y puntúa 1 vez; por 3.31 las dos escuadras resultantes también estarían en hex impasable (3 eliminaciones). |
| A6A-3 | 3.31/30.21/30.22 | Contramezcla finita ("retrieve up to three squads") no modelada: el motor tiene piezas ilimitadas. |
| A6A-4 | 22.2 | Escenario con salida sólo para unidades "frescas" (s10/s13): el motor permite salir a las no frescas con 0 VP; el libro no lo prohíbe ni lo permite expresamente. |
| A6A-5 | 20/30 | Pagar un cubo no comprueba el tope 20 (sólo se limita con clamp); imposible alcanzarlo por coste de fila desde el lado propio (máx. 10). Sin efecto. |
| A6A-6 | 4.2 | "En cualquier momento": el bando inactivo sólo coloca Command en sus ventanas de reacción (limitación del modelo por turnos). Sin efecto de reglas. |
| A6A-7 | 5.1 | Cup vacío: `drawKind` devuelve null y la unidad queda "golpeada" sin marcador (el libro no cubre cup agotado; 78 marcadores). |
| A6A-8 | 21 | Techo `S.turn>40` inalcanzable: con SD, 2d10 < turno acaba seguro en el turno 21 (test OK). Sin escenarios con tiempo máximo anterior a SD. |

## Tabla de reglas

| Regla | Comportamiento | Estado | Test | Detalle |
|---|---|---|---|---|
| 1.1/1.12 | Cubo de fila k -> orden de su casilla o inferior (US/GE matrices distintas, Playbook 41.31) | OK | tests 1.1/1.12 | |
| 1.12 | Cubo a Used, Iniciativa se mueve hacia el rival tantas casillas como fila | OK | "quitar un cubo" | |
| 1.11 | Siembra de 10 cubos (R = 1d10, fijos respetados) en los 14 escenarios | OK | "1.11" | |
| 1.21/20 | Lado del peón; en 0 decide Fate; GE paga hacia el lado US | OK | 1.21/20 (2 tests) | |
| 1.22 | VP sin tope (+20/+40/+60) | OK | "1.22" | |
| 1.23, 1.4 (marcador físico), 2 (arte), 3.27 | Marcador mnemotécnico / componentes | SOLO-UI / NO-COMPROBABLE | | |
| 1.31/21.11/21.21 | Turn / SD iniciales por escenario | OK | "1.31" | datos completos ya en SCENARIO_VERIFY |
| 1.32 | Reinforcement markers (reflejado por `arrivalTurn`) | OK | 21.12e | |
| 1.33/1.4 | Sniper/Air Support iniciales | OK | "1.2/1.33/1.4" | |
| 1.5/1.6 | Available/Pending; C&C track, Sniper baja mín. 0 | OK | 4.4, 21.12c | |
| 2 | Mapas: etiquetas únicas, vecinos simétricos | OK | "2 mapas" | |
| 3.1 | Tipos: infantería sin arco/pie, cañón pie, vehículo oruga/ruedas | OK | "3.1" | |
| 3.31 | Plana -> 2 escuadras, mismo arco, hit marker a una, Spent en ambas, misma activación/MP, no sufren el ataque | OK | 3 tests | |
| 3.32 | Sin límite de apilamiento | OK | | |
| 4.1/4.2 | Available con Mission; colocar en cualquier hex; Mission; momentos | OK | 4.2 (2 tests) | A6A-6 |
| 4.31 | Radio = C&C, incluye el hex, ignora enemigos/terreno, Mission > Tactical, C&C 0 = mismo hex | OK | 5 tests | |
| 4.32a/b | Coste 0/1/2 al activar y en Return/Op Fire | OK | 4 tests (incl. flujo real) | |
| 4.33 | Acompañar en Move/Advance/Assault, subconjuntos, recoger a mitad de ruta, salir con la unidad lo elimina | OK | 3 tests | |
| 4.34 | Captura (enemigo y sin amigo); nunca voluntario | OK | 4 tests | |
| 4.35 | Marcadores: no defensores, ignoran terreno | OK | | |
| 4.4 / 21.12d | Regroup en orden; ciclo de 3 turnos | OK | 3 tests | |
| 5.1/5.2/5.3 | Marcador del cup (cara tanque/soldado), segundo impacto elimina, F/M, vuelve al cup (eliminar, abandonar, salir, rally) | OK | 9 tests | A6A-7 |
| 6.1 | Colocación de Sighting como el resto de la fuerza | BUG (s1) / OK resto | | ver arriba |
| 6.2 | Moral 13, sólo HE/barrage | OK | | |
| 6.3 | Revelar: impacto, adyacente (0/1 sí, 2 no), voluntario | OK | 4 tests | |
| 6.4 | False, perjudicial se queda, unidad en hex impasable eliminada con VP | OK | | A6A-2 |
| 6.5x | Hidden/Hiding: fresco, dentro del fort, orientación libre, no sufre el ataque | OK | 2 tests | |
| 7 | Clasificación y eliminación por barrage | OK | 3 tests | |
| 8.1/8.2 | Hindrance 5/2, into/out/within/through/hexsides, no acumulativo, melé | OK | 3 tests | |
| 8.3/21.12b | Depleted fuera, full -> depleted (una pasada) | OK | | |
| 20/20.1/20.2 | Secuencia, pasar paga el cubo, órdenes consecutivas | OK | | |
| 21.12 | Turno acaba con exactamente 0 cubos; pasos a-f en orden; reseed 1d10 por cubo | OK | 6 tests | |
| 21.12c | Sniper: bando con su cara arriba, cuenta Command activos enemigos, > nada, <= elegir | OK | 5 tests | |
| 21.12e | Refuerzos tras Regroup y antes del Reseed, Command en Available (Mission) | OK | 3 tests | |
| 21.22 | SD: entra/supera casilla; 2d10 < Turn; igual no acaba; b-f no se ejecutan | OK | 5 tests | A6A-1, A6A-8 |
| 21.3 | Fin por SD: más VP, 0 -> Fate; sin unidades la partida sigue | OK | | |
| 22.1 | VP por eliminación 3/2/1; plana eliminada cuenta; abandono/salida no | OK | 3 tests | |
| 22.2 | Salida 1 MP, VP 3/1 frescas, GE no, escenarios sin permiso no | OK | 2 tests | A6A-4 |
| 22.3 | Control: último que ocupó SOLO; VP +/-; mixto no cambia | OK | 3 tests | |
| Victoria s0,s1,s2,s7,s8,s9 (inmediata 33) | Condiciones y empates | OK | | s9 final: BUG |
