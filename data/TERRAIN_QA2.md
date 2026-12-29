# 2a QA de terreno (hex a hex)

Herramientas: tools/*.py (detectores y hojas de contacto), decisiones en tools/qa2_fixes.py, aplicación en tools/qa2_apply.py. Cambios detallados (244): data/TERRAIN_QA2_LOG.md. Originales: data/terrain_orig/ (QA0) y data/terrain_qa1/ (estado tras QA1).

## 1. Cráteres (Playbook 42.4)
Solo el mapa 8 tiene arte de cráteres: 24 hexes revisados uno a uno contra la imagen; todos coinciden con craters=true y type open (el motor trata Crater como open + flag; el Playbook no fija jerarquía). Ningún otro mapa tiene cráteres. Sin cambios.

## 2. Bocage (todos los mapas)
Cada arista se contrastó con recortes a escala >=1.5 con la arista dibujada, y se buscó bocage no detectado (parcial) con detector de color por arista (completa y mitad). Resultado: confirmadas todas las de los mapas 3,4,5,6,8; mapa 13: 643 -> 636. Los 7 huecos (F10|F11, G12|G13, G13|H12, J13|K14, J22|K22, J22|K23, J24|K24) son puertas del seto, anotadas en bocageGaps. Ambigüedad: la 42.1 permite a vehículos con ruedas cruzar bocage "a lo largo de una carretera", pero un hueco no es carretera; se eligió quitar la arista (sin coste) solo donde la imagen muestra hueco claro. No se halló bocage parcial sin marcar.

## 3. tankObstacle (mapa 7 revisado: ver engine/RULES_DOUBTS.md «Mapa 7: trincheras»)
Mapa 8 (35) y mapa 11 (24): cadenas continuas y correctas, sin cambios. Mapa 7: las zanjas son arte libre por el interior de los hexes; criterio adoptado: hexside obstáculo si el segmento centro-centro de sus dos hexes cruza el esqueleto de la zanja -> 33 aristas (reconstruido). Interpretación (42.8, la Design Note admite zanja) a confirmar por el usuario.

## 4. Stream y trench
Streams de mapas 3 (4), 4 (3) y 9 (37) y trench de commTrench del mapa 11 (50): coinciden con la imagen. Sin cambios.

## 5. fullArtworkSides / centerOnArtwork (24.9, 42.9)
centerOnArtwork estaba mayormente mal. Corregido en mapas 1 (2), 3 (19), 4 (17), 5 (4), 6 (4), 7 (1), 8 (22), 11 (13), 12 (1). Los casos tangentes (menos de la mitad del punto sobre el arte) se tratan como F. fullArtworkSides se recalculó de forma simétrica con cobertura >=0.91 muestreada a +-7 px del hexside, excluyendo hexsides con arista.

## 6. Objetivos y despliegue
Detector de contorno de objetivo coincide con los datos en todos los mapas (el mapa 10 da falsos positivos por tejados; el escenario 10 no tiene objetivos). Escenario 0: victory.objectives = A2,F5,H7,K11,K7,M1,R4 (backup s0.qa1.json). Hexes de despliegue existen en el mapa (test).

## Tests
test/terrain_data.test.js (nuevo, 40414 comprobaciones). Pasan terrain, los, hex, scen, state, data, audit1-5, regress, rules2. engine/ sin tocar.

## Oráculo D (auditoría independiente de terreno)
Reclasificado con un clasificador de color independiente (ExtraTrees, 5 pliegues, 4123 hexes: acuerdo 98,7 % tipo / 99,85 % nivel) más revisión visual de las 52 discrepancias de tipo. Correcciones (regla: tipo = el más alto cuyo arte ocupa CUALQUIER parte del hex):
- Mapa 9 K3: building → open. Mapa 2 M4, C3, C13, C14: rough → open (sin arte de rough; C3/C13/C14 son depresión -1 con carretera). Mapa 6 P5: open → woods (el bosque de P6 invade ~7 % del hex).
- Dudas sin resolver (límite D.T-doubt-WEAK): Q1 mapa 11 (vagones), C5 mapa 8 (torre de agua), arbustos del mapa 8, niveles G6 mapa 5 y L2 mapa 6.
