# QA de terreno (mapas 0-13)

Originales intactos en `data/terrain_orig/`. Las correcciones se aplican de forma reproducible con `python3 tools/qa_apply.py` (lee `tools/qa_fixes.py`) y generan `data/terrain/mapNN.json` + el detalle hex a hex (antes -> despues, motivo) en **`data/TERRAIN_QA_LOG.md`** (~650 filas).

Herramientas: `tools/render_terrain.py` (overlay: tipo/nivel/flags R,C,A,* + carreteras + aristas + fullArtworkSides; `--side` compara con el original), `tools/bands.sh N`, `tools/zoom.sh MAP HEX`, `tools/terrlib.py` (comprobacion automatica de consistencia: road/roadSides, lados enfrentados, aristas entre vecinos, fullArtworkSides en borde), `tools/autoroad.py` (carreteras por mascara de color), `tools/lvl2.py`/`depfill.py` (depresion por color).

## Cambios (resumen; detalle en el LOG)
| Mapa | Cambio | Motivo |
|---|---|---|
| 1 | 16 aristas 'bocage' eliminadas | eran tiras de arbolado partidas por la rejilla (falso positivo) |
| 2 | 186 cambios: ~84 hexes `rough` nivel 0 -> `open` nivel -1 (y edificios/rough rodeados) | la gran zona verde lisa es depresion (Terrain Chart: verde = -1), sin textura de rough |
| 3 | G8, H4, J7 carreteras; ver dudas sobre nivel -1 | verificado con zoom y mascara |
| 4 | C4, L10, N11 carreteras | ramales falsos / lado faltante |
| 6 | D8,H8 sin carretera (espolon falso) | zoom |
| 7 | A4,A5,B5,Q6,J3,J4 carreteras; fullArtworkSides en borde de mapa eliminados (todos los mapas) | coherencia |
| todos | carreteras reconstruidas por hexside (mascara de color del arte de carretera, incl. asfalto gris-azul del mapa 10) + consenso de hexes vecinos; road coherente con roadSides | 153 inconsistencias iniciales -> 0 incoherencias de lados enfrentados (quedan solo finales de calleja, ver abajo) |

## Mapa 3 (83 hexes nivel -1)
Es depresion real: el color verde tenue (g-r ~ 9-14 en el punto central) coincide con la leyenda de niveles del reglamento 24.5 ("depression ... -1 (green)") y con el halo de contorno claro que rodea la zona en la imagen. Se mantiene.

## Dudas restantes (no resueltas por falta de evidencia clara)
- **Mapa 7, foso antitanque**: 28 aristas `tankObstacle` marcadas; la deteccion por color encuentra tramos marrones no marcados en F5|F6, F6|F7, G5|G6 y ~23 aristas marcadas sin pixeles de obstaculo cercanos (probable desplazamiento de la cadena F3..J3). Revisar a mano F3-H3 / I7.
- **Mapa 8**: cráteres (24 marcados) no verificados uno a uno; la deteccion automatica no distingue cráteres de la textura del fuerte (J15-M16 edificios nivel 0, isla clara dentro de la depresion: correcto). Posible falso cráter en C11 descartado visualmente (no hay). Hexes aislados nivel -1 (K18, M18) en mapas 8 y 4 (C5,O8,Q8): son manchas verdes individuales reales.
- **Mapa 8, carreteras J4/J7/L16**: terminan en hexes de borde de campo de minas (callejon real).
- **Mapas 9/13**: finales de carretera con un solo lado (callejones y salidas de mapa); la comprobación los lista como aviso informativo, no error.
- **Mapa 13**: aristas bocage (643) provienen de la deteccion automatica por color; no revisadas una a una. Los cuadrados verdes del contorno de bosque en 1/7 pueden dejar bocage falsos residuales (P4|P5 mapa 7, G19|H19 mapa 13).
- **Mapa 12 (pistas bajo el pueblo)**: tras la reconstruccion, las pistas de tierra y la carretera asfaltada quedan como road; no se distingue tipo de via (el reglamento no lo requiere).
- **centerOnArtwork / fullArtworkSides**: sin cambios salvo limpieza de bordes de mapa; revisión visual parcial (bandas) sin discrepancias evidentes.
- Mapas 10/11/1: carreteras junto a vertices resueltas por el algoritmo de cruce de arista (cruza un vertice -> se aceptan ambos lados solo si la mascara cruza ambos).
