# PENDIENTES — lista única y vigente (2026-11-14)
Los BUG que aún aparezcan en AUDIT6_*.md y AUDIT7_J.md están CORREGIDOS (esos ficheros son el registro histórico de cada ronda). Esta lista es la que manda.
Estado de los tests: todos pasan (incluye audit8_K, 45 casos) (`test/*.test.js`), self-play de los 14 escenarios 14/14.

## A. Reglas posiblemente sin cubrir o dudosas — TRATADAS el 2026-11-14 (test/audit8_K.test.js)
1. 44.2 Lanzallamas: ya hay tests dirigidos (prerequisitos, efecto, una vez por ataque, jugador US). 45.15 Smoke Grenades ya estaba cubierto en audit5 (candidatos: infantería y blindados frescos activados; no Mack Truck ni con hit).
2. 3.31 + 43.3 minas y pelotón eliminado: RESUELTO por texto: "Replacement squads are never affected by the same attack that hit their parent": el movimiento se aborta en el hex de origen y las escuadras se quedan allí; no entran al hex destino, así que no sufren sus Minas.
3. 34.3 pivote sin dados: RESUELTO por texto (34.121 ejemplo: "the gun still performed its free targeting pivot"): el pivote es parte del ataque, que cuesta Iniciativa aunque sea auto-fallo. El motor cobra el coste normal: correcto.
4. s5 B (JagdPz IV): CAMBIADO. Se ofrece "at any time after the first MP of the game has been spent" (no sólo en ventanas de Op Fire): en el turno libre del alemán y en ventanas de Op/Return Fire, en cualquier hex con LOS a CUALQUIER unidad US cuya LOS cruce un hexside de Bocage del hex; los 3 Op Fire gratis sólo si se coloca durante una orden Move/Assault US. s1/s12 (B): ahora "any building or woods hex" sin exigir LOS ni alcance (libertad del jugador; sólo los disparos exigen LOS).
5. Fate: I7-4 CAMBIADO (fateReroll también en placement/split: "At any time during the game"); I7-5 CAMBIADO (tras fateReroll el desempate de Sudden Death lo gana quien tiene Fate AL ACABAR, es decir el rival del que repitió); I7-6 NO ES FUGA: la carta Let's Go se juega abierta, el rival la ve en una partida física; I7-7 limitación conocida: el replay conserva los dados por posición, y repetir un grupo puede desplazar el sorteo de hit markers (sólo con fateReroll por grupo).
6. s13 German exit area: CAMBIADO. El alemán puede salir por la "German exit area" (esquina de entrada US + 6 hexes del borde) con 0 VP; ni él ni el rival puntúan por ello.
7. Imágenes de eventos: sin texto en las imágenes (iconos de 84 px); VP de eliminación/salida de los 14 escenarios sí contrastados con el PDF por la auditoría J. Sigue NO COMPROBABLE con estas fuentes.

## B. No resolubles con el material disponible (se mantiene lo que hay)
- 60.23: 78 hit markers en el módulo vs 80 en el libro; copa agotada no cubierta; sin límite de fichas físicas (countermix).
- Tablas de melé (imagen borrador de 2019); fila de fuego de Wespe / AA Jeep / Mack Truck; FP trasera de US_M5A1_PL (14) no impresa.
- s9 «north of the stream» en hexes con arroyo en sus bordes; s11 distancia a H0.

## C. Decisiones mías revisables
- Mapa 7: trincheras/foso extraídos del arte (tools/trench7.py); G8 fuera de la zona de la 7th Company.
- Salida del mapa de unidades US no frescas (s10/s13): permitida con 0 VP.
- Crestas/depresiones: extraídas del arte (tools/crest.py), tolerancia 0.1 hex.
- Orientación (brújula) y otras ambigüedades: engine/RULES_DOUBTS.md.

## D. Límite estructural
Las auditorías las hago yo: un error de lectura del libro se repite en motor y tests. Lo único que lo rompe es jugar partidas reales y revisar RULES_DOUBTS.md.

## E. Artefacto
Publicado en la versión 4 (sin ninguna corrección de las rondas 6-8). Pendiente de que el usuario diga que se publique.
