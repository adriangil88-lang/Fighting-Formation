# Informe de la IA (ai/REPORT.md)

Generado: 2026-11-09 (reentrenamiento tras los cambios de motor setupOrder / s11 / mano GE s2 / Control inicial) · pesos v18 (sin cambios: ningún candidato mejoró de forma significativa) · semillas de evaluación 50000+ (nunca usadas para entrenar ni elegir).

## Tasa de victoria por nivel (ganador = `S.result.winner`; ambos bandos; IC95 de Wilson)

| Enfrentamiento | Partidas | Victorias | IC 95% | Objetivo | Sin terminar / errores / rechazadas |
|---|---|---|---|---|---|
| easy vs random | 84 (14 esc. x 2 bandos x 3 semillas) | 58,3% (49/84) | 48-68% | 55-60% (cumple) | 0 / 0 / 0 |
| medium vs random | 84 | 83,3% (70/84) | 74-90% | >= 75% (cumple) | 0 / 0 / 0 |
| medium vs easy | 84 | 76,2% (64/84) | 66-84% | - | 0 / 0 / 0 |
| hard v3 (1000 ms) vs medium | 28 (1 semilla; 42 s/partida) | 60,7% (17/28) | 42-76% | >= 65-70% (no demostrado) | 0 / 0 / 0 |
| hard v3 (1000 ms) vs random | 14 (esc. 1,4,6,8,9,11,12) | 85,7% (12/14) | 60-96% | >= 85% (IC muy ancho) | 0 / 0 / 0 |

Medición previa al reentrenamiento (mismos pesos v18, motor nuevo): medium vs random 83,3% (70/84), medium vs easy 76,2% (64/84) => no hay regresión por los cambios de motor. Tiempo de reloj limitado (~90 min, 2 núcleos) => hard sólo 28 + 14 partidas; la ventaja de hard sobre medium (60,7%) no es estadísticamente distinguible de la paridad (54,8% con 84 partidas en la medición anterior).

## Reentrenamiento (esta sesión)
- Globales (`train.js`, ES contra random, 16 min, 7 generaciones, validación fija 30000+, 84 partidas): campeón v18 84,5%; candidatos 85,7% con z pareado 0,45 / 0,38 / 0,26 (< 1,28): no guardado.
- s11 US (`train_scen.js`, 9 min, 12 partidas de validación): 0% antes y después (0/12 vs random). Causa: el marcador de VP del GE empieza en 12 (`vpMarker`), así que el US necesita unos 5-6 objetivos con pocas bajas; las partidas de medium acaban por muerte súbita con GE +9 (el US controla 3 de 6). La fitness suave no basta para encontrar un plan que gane.
- s6,9,12 GE (24 partidas validación): 62,5% -> 66,7% (z 0,37, no guardado). s1,7,10 US: 87,5% de partida (24 partidas), ningún candidato significativamente mejor: los pesos v18 no estaban desfasados de forma medible.
- Hard con función de valor propia (`value_fit.js gen/fit2`): 168 partidas medium-vs-medium (semillas 80000+), 32 442 estados, regresión logística con delta por escenario/bando. Hold-out por partida (CV5): logloss 0,340 (acc 85%) frente a 0,435 (global ajustado) y 0,974 (evaluación actual, acc 67%): predice mejor el resultado, pero como evaluación de hard no mejora: hard 250 ms vs medium (semillas 60000+) 46,4% (26/56) con la evaluación actual frente a 39,3% (11/28) con la ajustada (es=15). No adoptada (opcional vía `opts.evalHard`; el test cubre el formato).
- Lectura: la evaluación lineal de 18 características predice el desenlace (sobre todo por escenario/bando), pero las diferencias entre candidatos de un mismo estado, que es lo que usa la búsqueda, no mejoran; hace falta más información en las características (p. ej. interacción de unidades y terreno), no sólo reajustar pesos.

## Estado de los escenarios flojos (muestras pequeñas, 10-12 partidas; medium vs random)
- s1 US: ~0-10% -> 50-60% (reloj `wRush`, alambradas: orden Avance, pesos por escenario). s7 US: 0% -> 40-75% (sólo las unidades Rifle voltean objetivos, regla D: dividir pelotones Rifle y repartir objetivos). s12 GE: 0% -> ~50% (metas dinámicas = hexes con unidades US frescas). s6/s9 GE: ~10-30% -> 40-70% (arreglo de la guarda anti-bucle, no dividir pelotones con VP por eliminación, pesos por grupo).
- s11 US: sigue ~0-8%: el US llega a controlar 5 de 6 objetivos hacia el turno 13 pero N17 (GE) no cae a tiempo; es posible que el escenario sea muy duro para el US contra 12 unidades ocultas (no demostrado).

## Cambios que explican la mejora
1. Bug de la guarda anti-bucle (vetaba begin/endOrder/passReaction/activate repetidos 3 veces por turno, forzando acciones malas desde la 4ª orden): era la mayor pérdida.
2. Heurísticas: reloj (`wRush`), alambre -> orden Avance, s7 D, s12 GE dinámico, no dividir con VP por eliminación, `faceRevealed`, `enterFort`/`leaveFort`, `fixDiscard` (evita el bug de motor del descarte de Bazooka, ver NOTES.md).
3. Pesos por escenario/bando (`ai/train_scen.js`, ES, validación fija 30000+, guardado con z pareado > 1,28): s1/s7 US, s6/s9/s12 GE, s11 US. La validación se usó para elegir, así que las tasas de arriba (semillas 50000+) son la medida honesta.
4. hard respeta `timeMs` como presupuesto total (shortlist, 1-ply y rollouts); test: peor decisión 158 ms con timeMs=150.

## No logrado
- hard (1 s) vs medium: 60,7% en 28 partidas (IC 42-76%), antes 54,8% en 84 (objetivo 70%); la búsqueda actual (1-ply + rollouts sólo en giveOrder) no aporta frente a medium. hard vs random 85,7% cumple el objetivo pero con IC 69-94% (28 partidas).
- Reentrenados los globales y s11 US/s6,9,12 GE/s1,7,10 US sin mejora significativa; s11 como US sigue sin ganarse (0/12 vs random).
- Muestras de hard < 60 partidas por enfrentamiento por coste (44 s/partida).

## Robustez
Partidas completas en los 14 escenarios (test/ai.test.js, easy/random) y 84 partidas por enfrentamiento sin cuelgues ni excepciones; el motor ofrece `enterFort`, `leaveFort`, `placeCommand`, `faceRevealed`, `cutWire`, `commTrench`... y la IA los maneja. Los 21 test/*.test.js pasan.

## Rediseño de hard (v3), semillas 50000+, 400 ms salvo indicación (56 partidas, IC95 Wilson)
| Variante | Victorias vs medium | IC95 |
|---|---|---|
| v1 (anterior: 1-ply + rollouts en giveOrder) | 53,6% (30/56) | 41-66% |
| v2 (halving, hasta 24 muestras, reacción del rival, rollouts) | 41,1% (23/56) | 29-54% |
| v2 + evaluación ajustada por regresión logística (`value_fit.js`) | 37,5% (21/56) | 26-51% |
| v1 + evaluación ajustada | 46,4% (26/56) | 34-59% |
| **v3** (muestras comunes + determinización + reacción del rival + prueba pareada contra el prior; adoptada) | 55,4% (31/56) | 42-68% |
| v3 a 1000 ms (84 partidas) | 54,8% (46/84) | 44-65% |

Conclusiones: más búsqueda con esta evaluación empeora (v2): la evaluación lineal es peor que el prior ajustado y la búsqueda libre la sigue; la v3 sólo desvía del prior con evidencia pareada (media > hueco/evalScale, z >= 1,6) y queda en paridad con medium, no por encima. Todas las diferencias entre variantes caen dentro del ruido (IC de +-12 puntos). Resultados dominados por escenario/bando (p. ej. el US pierde s1,s3,s4,s11 con ambas IA).
Implementado: determinización (mano/mazo rival, Sighting; mazos ordenados antes de barajar para no filtrar su orden real), expectimax con dados comunes, resolución de OpFire/Return Fire del rival, poda por prueba pareada, `timeMs` 250-2000 ms, Web Worker ya existente (web/src/ai.worker.js). No implementado: reutilización de árbol (sin ganancia con rollouts abiertos) ni MCTS/UCT completo (rollouts de ~30 plies a 1-3 ms/ply dan <15 simulaciones por decisión).
No logrado: hard >= 70% vs medium. Hace falta mejor conocimiento (evaluación/prior reentrenados contra medium, no sólo contra random), no más búsqueda. Pesos por escenario posiblemente desfasados tras los cambios de motor (setupOrder, refuerzos s11): reentrenar.
