# Informe R1b — cierre de pendientes de R1–R6, P1 y R2

**Frases/bloques**: 27 (`clauses/R1b.src.js` → `R1b.md`): DINAMICA 12, ELECCION-JUGADOR 6, LIMITE 5, DINAMICA de otro bloque 2 (b.21.3-j → S3/S4, b.5.A → S2), CAMPAÑA 2 (b.R3-hard, b.OF-a). Oráculo: `checks/R1b.js` (emparejamiento exhaustivo propio para 35.3, melé 34.231, Fate 9.1, binomial del Bog), `directed/R1b.js` (D1–D9, 221 expectativas, 0 falladas), `mutants/R1b.json` + `run_R1b.js`. El arnés tiene ahora `--prefer opFire,...` (elige esas acciones el 90 % de las veces) para ejercitar reglas poco frecuentes. Validador de cláusulas: `node audit/oracle/clauses/R1b.src.js`.

## Pendientes cerrados
| Pendiente | Resultado |
|---|---|
| R1 9.1-g (Fate sólo la última tirada) | Se reabrió: es el modelo atómico del motor (partir cada acción en ventanas por tirada = rehacer motor y UI). Se mantiene como LÍMITE `b.9.1-g` con `b.9.1-g-WEAK` más fuerte (la repetición por grupo conserva todos los dados anteriores, un solo fateReroll, Fate al rival; dirigido D9 con negativo). |
| R1 8.2-a en melé | `b.8.2-a/-a5/-a2`: hindrance = Smoke 5 / 2 / 1, terreno ignorado (abierto y bosque), dado ≤ hindrance falla. Dinámico en cada evento `melee` + D3. Sin bug. |
| R3 campaña hard | 14 escenarios × semilla 1 hard/hard (ambas mitades, ~19 min c/u): 0 violaciones tras corregir el falso positivo de S4 `sc13-hide` (ver abajo). |
| R4 26.2-f directo 8.B | D4: bonus = precisión impresa de cada carta GE (+6, tabla propia `d_cards_img`) − hindrance 1/2/5, también en barrage de humo, el US no resta. Con esas precisiones la tirada modificada mínima es 2: el caso <1 no se produce en el 8; con precisión −15 el SR cae en la celda 1 (lectura). LÍMITE `b.26.2-f` + WEAK. |
| R5 Op Fire | Campaña `--prefer opFire` (sc 0-13, seed 3 random, ambas mitades): 0 violaciones, 35.6x evaluadas cientos de veces por partida (antes sólo D9). |
| R5 meleeRow/Col Jagdpanther/Pz III/Tiger II | **Bug latente corregido** (`engine/fire.js`): caían en «Rifle»; ahora usan su fila/columna. D5 con unidades sintéticas compara >30 celdas impresas (b.34.T-names/cells). Huecos de la columna Jagdpanther frente a infantería/cañón: LÍMITE `b.34.T-jagdpanther`. |
| R6 35.3-d | **Bug de motor corregido**: el motor asignaba por orden quién reclamaba cobertura 0; ahora, con más infantería elegible que cupo, ofrece una variante `ca` por reparto maximal y aplica la elegida (el jugador decide). UI: el asistente pregunta «Infantería que reclama cobertura 0 (35.3)». Oráculo con emparejamiento exhaustivo (D1: 2/4/3/2 repartos, Op Fire cobertura 0 sólo en la elegida). |
| R6 35-f/g | Se probó la lectura estricta (sólo los que salen juntos) y se descartó (contradice AU-4 y `orders.test.js`): LÍMITE `b.35-f2` + WEAK; `b.35-f`/`b.35-g` exactos en D2. |
| P1 Bog Check 42.11-f | D6: 1500 Bog Checks reales; 390 inmovilizados vs 384,6 esperados (25,64 % de la copa de 78 con tabla propia), z=0,32; reparto Pinned/Shaken Immobilized chi²=3,0. |
| P1 UI ventana WP | **Mejora de UI**: aviso propio para la ventana fija (41.21) y etiquetas «Humo «5» / WP «2» + ataque». D7 ejecuta la lógica real del asistente de `app.js` (sin navegador) sobre la ventana: 7 hexes resueltos, mezcla de WP y humo 5. |
| R2 LOS UI 23.1-d | **Nueva herramienta** «Comprobar línea de visión (LOS)» en «Más opciones» (`R.losCheck`, pura). D8: 560 consultas en 14 mapas, 0 discrepancias con el oráculo de LOS; no cambia estado/RNG. |
| R2 5.A, s8/s12/s9 | Cerrados por S2 (`sc5-A-a/a2`) y S3/S4 (`sc8-vc-b/c`, `sc9-vc-c`, `sc12-vc-a`); referenciados como `b.5.A`, `b.21.3-j`. |

## Bugs reales (test `test/oracle_R1b.test.js`)
1. 35.3-d: la elección del jugador no existía (motor decidía). 2. Melee Table sin fila/columna PzIII/TigerII/Jagdpanther (latente). Además mejoras de UI (WP, LOS, `ca`).

## Falsos positivos del oráculo (2, ronda 1)
- S3 `sc8-F-a`: un vehículo eliminado por el campo minado al entrar (bocage con brecha, Move) no deja evento `move`; se acepta la acción como entrada.
- S4 `sc13-hide`: «ocultas ≤ marcadores Hidden» es falso; 6.51 dice que un Hidden oculta «una o más» unidades.

## Límites (limits.json bloque R1b, todos con `-WEAK` con ok)
b.9.1-g, b.26.2-f, b.34.T-jagdpanther, b.35-f2, b.UI (render del navegador no ejecutable; se verifica la lógica pura del asistente y análisis estático). Los límites antiguos 35.3-d, 23.1-d, 21.3-j quedan anotados como cerrados.

## Mutantes
24 (`node audit/oracle/mutants/run_R1b.js`): 24/24 detectados (uno inicial, «camión da cobertura», no se detectaba porque sólo mutaba la rama de variantes; se rehízo sobre la asignación real). 

## Validación
Arnés por mitades (sc 0-6 / 7-13): mix semillas 1-3 y random 9-10, hard semilla 1, `--prefer opFire` random semilla 3: 0 violaciones. Suite `test/*.test.js` completa: sin FAIL/Error/Assertion y DONE (oracle_S4 revalidado tras el ajuste de S3). `jugar/engine.js` y `web/dist` no regenerados. Campañas: b.R3-hard y b.OF-a (arriba).
