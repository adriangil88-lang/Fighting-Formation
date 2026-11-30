# AUDIT4 — Reglas 11-19 y 27-32 del Rulebook vs. motor

Alcance pedido: 11-19 y 27-32. El Rulebook (índice, pág. 1) **no tiene reglas 11-19 ni 27-29**: numera 1-10 (Components), 20-26 (Mechanics) y 30-38 (Orders) con saltos de decena para dejar hueco a reglas de juegos futuros de la serie. Se comprobó el índice y el texto completo: no hay ninguna regla con esos números. Quedan, pues, auditadas **30 (General Rules, 30.1, 30.2, 30.21, 30.22, 30.3), 31 (Advance), 32 (Assault)** más las partes ALL/ADVANCE/ASSAULT del Summary of Orders. La 33-38 están en AUDIT3.
Tests: `test/audit4.test.js` (38 casos; cada uno cita la regla). Dudas: RULES_DOUBTS.md (A4-1..A4-7).
Estado: OK = verificado sin cambios; CORR = corregido en esta auditoría; DOUBT = decisión documentada.
Archivos: R rules.js, C core.js, MV movement.js, SH shots.js, CB combat.js, TB tables.js.

| Regla | Estado | Archivo / función | Nota |
|---|---|---|---|
| 11-19, 27-29 | N/A | — | no existen en el Rulebook |
| 30 Iniciativa para dar órdenes (su lado del 0 o el 0 con Fate) | OK | C.initiativeHolder, R.toAct | test 30 inicio |
| 30 paso 1 (quitar un cubo) | OK | R giveOrder (`S.matrix[row]--`) | |
| 30 paso 2 (mover el peón nº casilla; tope 20) | OK | R giveOrder, C.pay | A1-6 |
| 30 paso 3 (orden de la casilla según nacionalidad o inferior; Sniper) | OK | R.ordersAvailable, TB.ORDER_MATRIX | test: filas 1-5 US/GE |
| 30 paso 4 (activar; deploy/muster; luego Abandon) | CORR | R.genPrep, H$ abandon | tras abandonar ya no hay deploy/muster (A4-4) |
| 30 paso 5 (hacer la orden o pasar; Return/Op Fire del rival) | OK | R.genAct, endOrder, openWindow | test pasar |
| 30 paso 6 (rival quita Spent) | OK | R.completeOrder | sólo el inactivo los tiene; se borran todos |
| 30 paso 7 (fin de turno 21.12) | OK | R.completeOrder -> endTurn | test |
| 30 orden completa antes de la siguiente | OK | R.toAct / legalActions | test |
| 30 Command Available en cualquier momento | OK / DOUBT | R.placeCommandActions, commandContext | A4-7 (sólo en las ventanas del propio jugador) |
| 30.1 a) Mission gratis | OK | C.activationCost | test costes |
| 30.1 b) Tactical -1 Iniciativa | OK | C.activationCost | |
| 30.1 c) Out of Command -2 | OK | C.activationCost | |
| 30.1 no activar si el peón pasaría del 20 rival | OK | C.canPay, R.genPrep | test US -19 / GE +19 |
| 30.1 cara reversa (activada) | OK | C.face | |
| 30.1 una unidad puede activarse en varias órdenes del turno | OK | R.canActivate / completeOrder (reset) | test |
| 30.1 capacidad de activación de pelotón golpeado (para desplegar) | CORR | R.canActivate, canDeployPlatoon | A4-5: un pelotón F/M podía no activarse para Fire/Move/Advance/Assault aunque deplegarlo diera 2 escuadras frescas |
| 30.2 | OK | R.genPrep | |
| 30.21 Deploy: antes de cualquier actividad | OK / CORR | R.genPrep (stage 'prep', `abandoned`) | |
| 30.21 solo bajo Mission/Tactical (OOC no) | OK | R.canDeployPlatoon | test |
| 30.21 1) quitar el pelotón, 2) hasta 3 escuadras mismo nombre/hex/arco, 3) hit marker a una | OK | H$ deployPlatoon | countermix ilimitado (duda 9); test |
| 30.21 "las otras dos salen frescas" | OK | H$ deployPlatoon | test |
| 30.21 las escuadras siguen activadas (MP del pelotón) | OK | H$ deployPlatoon | test |
| 30.22 Muster: mando M/T, mismo hex, mismo nombre, frescas | OK | R.genPrep | test (hit, OOC, hex, nombre, sin activar) |
| 30.22 1) quitar, 2) pelotón del mismo nombre con el arco de cualquiera de las escuadras | CORR | R.genPrep, H$ muster | A4-2 (opción por orientación); A4-3 (cráter) |
| 30.22 el pelotón sigue activado | OK | H$ muster | MP = mínimo de las escuadras |
| 30.3 desactivar al terminar (tras Return/Op Fire); orden acaba al desactivarse todas | OK / DOUBT | H$ doneUnit, completeOrder, AU-5 | A4-6 (endOrder explícito) |
| 31.1 Infantería: 1 hex adyacente, debe parar | OK | R.genAdvance, H$ advance (done) | test |
| 31.1 Cañón/vehículo: sólo el hex delante/detrás; centro del arco frontal/flanco | OK | R.genAdvance | test: conjunto exacto (to, facing) |
| 31.1 cambio de arco antes O después de avanzar, nunca ambos; libre sin salir del hex | OK | R.genAdvance | test |
| 31.1 Command amigo acompaña | OK | R.genAdvance (carrySets) | test |
| 31.1 velocidad y costes ignorados; terreno impasable no se cruza | OK | MV.stepInfo ('Advance') | test: edificio, ruedas+bocage, oruga+bocage |
| 31.1 "inmune a fuego" (sin Op Fire) | OK | H$ advance (sin openWindow) | test |
| 31.1 Hit Units M no avanzan | OK | C.cannotMove (genAdvance, canActivate) | test (M no; sólo F sí) |
| 31.2 Melé entrar/salir: sólo infantería | OK | MV.stepInfo | test entrar/salir; cañones/vehículos pueden pivotar |
| Summary ADVANCE (4 líneas) | OK | — | cubierto arriba |
| 32.1 activar y gastar MP como Move | OK | R.genAct, genMove | |
| 32.1 1) velocidad a la mitad sin redondeo | OK | H$ activate (`speedOf/2`), abandon | test 6->3, 5->2,5 |
| 32.1 2) 1 MP por disparo, una vez por unidad, en cualquier momento | OK | R.genFire (`u.fired`, `mp<1`), doFire | test ejemplo a-e |
| 32.1 -1D en directo, no en melé | OK | CB.directFireDiceMod, F.meleeFire | test |
| 32.1 ejemplo a) mover; b) disparar y mover; c) mover-disparar-mover; d) mover y disparar; e) sólo disparar | OK | R.genFire/genMove | test |
| 32.1 melé en Assault: también gasta 1 MP | OK | H$ melee | test |
| 32.2 vehículos únicos que entran/salen de melé | OK | MV.stepInfo | test |
| 32.3 Op Fire tras cada gasto de MP (incl. disparo) | OK | R.afterActivity, openWindow | test |
| Summary ASSAULT | OK | — | cubierto arriba; Command acompaña (test) |
| Summary ALL | OK | C.activationCost, C.face | |

## Cambios de motor
1. `R.canActivate`: pelotón con hit F/M activable (si puede desplegarse) en Fire/Move/Assault/Advance (A4-5).
2. `R.genPrep` + `H$ abandon`: tras `abandon`, no deploy ni muster (`S.order.abandoned`) (A4-4).
3. `R.genPrep` + `H$ muster`: opción de arco al mustear cañones/vehículos con orientaciones distintas (`muster.facing`, A4-2); el pelotón hereda `insideCrater` si las 3 lo tenían (A4-3).
