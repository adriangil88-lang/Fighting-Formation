# LOS_NOTES — dudas y decisiones (engine/los.js, engine/hex.js)

Fuentes: Rulebook 23, 24.4-24.9, 3.4, 8, 6.3, 26.1, 34.1x; Playbook 42.1/42.4/42.8/43.x. Filosofía aplicada:
(1) la regla escrita manda; (2) donde el mapa no da información (tipo de hex, no polígono de arte) el tipo vale para
todo el hex, como dice 24.1 ("aunque no domine el hex ni comparta espacio con el punto central");
(3) ante empate geométrico, benefit of the doubt al que dispara (LOS existe, hindrance mínimo, cover mínimo);
(4) LOS reciproca (23.1) -> los tests la verifican en 7 mapas reales con 600 pares cada uno.

## Reglas implementadas literalmente
- 23.1 cuerda entre puntos centrales; unidades intermedias no cuentan; obstáculos/hindrances del hex origen/destino no cuentan (salvo Smoke).
- 23.2/24.4 building y woods = obstáculo; rough 2, field 3 = hindrance; craters (feature), commTrench, open = clear (24.4 + Playbook 42.3/42.4).
- 23.32/34.141 hindrance por defecto 1; no acumulativo: se toma el mayor (terreno, hexside, Smoke).
- 42.1 bocage 5 / 42.8 tank obstacle 2 sólo si el hexside NO es uno de los seis de sighter ni target. Cover directo 4 / 1 si la cuerda cruza ese hexside al **entrar** en el hex objetivo (`cover.hexside`). Stream y trench: clear.
- 8.2/23.33 Smoke 5/2: hex del sighter, del objetivo, intermedios, hexsides y vértices tocados. Ignora niveles (24.54).
- 24.8 carretera: LOS clara en un hex intermedio sólo si la cuerda entra **y** sale por hexsides de `roadSides`.
- 24.56 `elevation.fpMod` = +2 si el objetivo está más bajo, -2 si más alto (no lo aplica los.js; lo consume combat).
- 24.3 cover no acumulativo: `cover.best` = max(hex, hexside, fort). `cover.moving` = -1 si open sin otro cover (24.6/42.4).
- 42.42 `insideCrater`: sin LOS a otro hex en ninguno de los dos sentidos.
- 43.13 bunker/pillbox: el ocupante sólo tiene LOS en su arco frontal (3 flechas); el tirador de flanco SÍ tiene LOS al hex y el objetivo usa cover alterno (11 / 8); `facing` obligatorio. La restricción de apertura es direccional (no recíproca): es una regla de unidad, no de mapa.
- 3.4 arco de fuego: frontal = 120º (hexside de frente + los dos adyacentes, bordes **incluidos**, a cualquier distancia: el diagrama del reglamento marca como frontales los hexes alineados exactamente a ±60º); flank = 240º. `targetingArc`: strict -> pivote obligatorio (-2D); loose -> -1D sin pivotar o -2D pivotando (34.13), pivote mínimo en nº de hexsides.
- 26.1 `canSpot` = LOS (ignora forts) sin límite de rango. 6.3b `sightingRevealedByProximity`.

## Dudas y resolución
1. **Roces y vértices.** El reglamento habla de "tocar la representación física". Sin polígonos de arte: hex *intermedio* = la cuerda cruza su interior (cuerda >0). Si la cuerda corre por un hexside, ambos hexes contiguos se rozan: **bloquea sólo si los dos bloquean** (o si `fullArtworkSides` marca ese hexside como cubierto por arte de edificio/bosque del hex), hindrance = el menor de los dos. Sólo vértice: ignorado para terreno (cuenta para Smoke). `opts.minChord` (fracción del ancho del hex, 0 por defecto) permite ignorar roces de esquina cortos si se prefiere ser más generoso.
2. **Hexside con bocage cruzado por un vértice**: se ignora (no cruza el interior del hexside). Un seto que continúa por dos hexsides en el vértice sí dificultaría en la mesa; aquí no. Impacto bajo.
3. **Cráteres.** El Terrain Chart los lista como tipo, pero los datos (data/terrain) los guardan como feature de `open`; LOS clear en ambos casos. Un hex woods/field con arte de cráter hereda woods/field.
4. **Wall.** terrain.js define `wall` (hinder 4, cover 3) pero FF:29 no lo tiene en el Terrain Chart y no hay aristas wall en los datos. Soportado por coherencia con terrain.js; no ejercitado en mapas reales.
5. **Crestas con geometría (2026-11-13).** `data/crest/mapNN.json` (generado por `tools/crest.py` a partir del color del arte: depresión verde = -1, suelo = 0, colina = 1; 1/4 de resolución; anclado al nivel del punto central de cada hex) da el nivel de cada punto del mapa; sus fronteras son las Crest Lines (24.511). `crestCheck` muestrea la cuerda (40 muestras por hex, tolerancia 0,1 anchos de hex). La depresión es nivel -1 real (lectura literal de 24.5/24.511-24.513):
   - extremos a distinto nivel (24.512): bloquea cualquier tramo, en un hex INTERMEDIO, de nivel >= al del extremo alto ("in an intervening hex"). Desde el interior de una meseta no se ve hacia abajo; desde abajo sólo se ve el primer hex del nivel superior.
   - mismo nivel (24.513): bloquea cualquier tramo más alto en un hex intermedio.
   - Las crest lines dentro de los propios hexes extremos no bloquean (texto de 24.512; el ejemplo "cruza una Crest Line antes de cruzar un hexside" describe el caso típico). Así dos hexes adyacentes siempre se ven por lo que a crestas respecta (en el mapa 2 la crest line pasa junto al punto central de muchos hexes).
   - Mapas sin raster (llanos o sintéticos de test): el nivel de cada punto es el del hex que lo contiene.
6. **Obstáculos/hindrances a distinto nivel (24.52, 24.54, 24.53).** Un obstáculo bloquea si su nivel >= max(nivel tirador, nivel objetivo); si es inferior al extremo más alto se ve por encima, salvo el *blind hex*: el hex inmediatamente detrás (desde el extremo alto) si su ocupante está a nivel <= el obstáculo. Esa formulación reproduce los tres ejemplos del reglamento y es recíproca. El ejemplo "L1 sobre edificio L1 a un objetivo L2+ salvo que esté en el primer hex" es ambiguo; se interpretó como blind hex visto desde el extremo alto (el objetivo) hacia atrás. Hindrance sólo si su nivel >= max(extremos) (24.54).
7. **Nivel de un hexside con hindrance** (bocage entre hexes de niveles distintos): se usa el menor de los dos hexes (se aplica más a menudo). Raro.
8. **Hex de nivel -1 con obstáculo** entre dos hexes de nivel 0: se ve por encima (24.53) - coherente con el chart de Depression.
9. **Hexes fuera del mapa** en la trayectoria (muescas del borde): se ignoran (equivale a terreno abierto) y se anota en `notes`.
10. **Carretera por vértice / dentro del hex del sighter**: no se considera "a lo largo" (sólo hexes intermedios con entrada y salida por roadSides).
11. **Pivote de targeting loose en 34.13** devuelve la mejor opción sin pivote (-1D) y `pivotAlt` (-2D); la elección de usar pivote es del motor.
12. `data/terrain` no tiene datos de nivel > 1 ni crest lines; si se vuelve a clasificar con más detalle, `ec()`/`evalHex` en los.js son los únicos puntos a refinar.

## API resumida
- hex.js: `loadMap(n)` -> HexMap (`neighbors`, `neighbor`, `sharedEdge`, `distance/range`, `toCube/toLabel`, `ring`, `within`, `line`, `arcZone`); funciones de cubo (`cubeDistance`, `ring`, `line`, `arcZone`, `rangeBand`...); `edgeKey`; `fromAxial` (mapas sintéticos para tests). Direcciones de imagen E,SE,SW,W,NW,NE (índice 0..5 horario).
- los.js: `hasLOS(map, from, to, opts)` -> `{los, hindrance, cover:{hex,hexside,fort,best,moving}, reason, reasonCode, rule, blockedAt, elevation:{fpMod}, arc:{sighter,target}, path, notes}`; `canSpot`, `visibleHexes`, `targetingArc`, `sightingRevealedByProximity`.
