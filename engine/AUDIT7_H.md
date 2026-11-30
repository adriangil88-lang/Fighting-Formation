# AUDIT7_H — datos y tablas del motor vs fuentes gráficas e impresas (celda a celda)

Test: `node test/audit7_H.test.js` (exit 0; `A7H_LIST=1` lista los grupos). Resultado actual: 37 grupos OK, ~13.470 celdas/elementos comparados, 0 FAIL, **1 BUG**, 11 DOUBT.
Método: contadores ampliados x3-x5 con PIL y transcritos a mano en el test (`SPEC_UNITS`, `SPEC_CARDS`, `IMG_BARRAGE`, `IMG_GE_ROWS`, `IMG_US_ROWS`, `CHART_TYPES`), nunca copiados de `engine/`; comparación por script contra `units.json`, `tables.js`, `terrain.js`, `hits.js`, `assets.js`. Se leyó antes la sección "Dudas resueltas" de RULES_DOUBTS.md: no se re-reportan Engineer 11, Light Mortars/Morale11 24, cup 78/80, ni la columna Jagdpanther US (sólo se listan como DOUBT ya decidido).

## BUG

| # | Elemento | Fuente | Resultado | Cambio mínimo |
|---|---|---|---|---|
| B1 | `US_M5A1_PL` dorso (cara activada, la que dispara en Fire/Assault): AP 11/7, HE 11/4 | `US_M5A1_PL_front.png` (13/7, 13/4, 3 barras) vs `US_M5A1_PL_back.png`: la imagen del dorso tiene la cabecera de UNA barra (escuadra) y los mismos 11/7 y 11/4 que `US_M5A1_SQ_back.png`; es el único de los 86 contadores con FP de dorso < FP de frente | BUG (confianza media): el motor transcribió un archivo del módulo mal hecho (dorso de escuadra copiado al pelotón). El pelotón M5A1 activado dispara con 11 en vez de ~14 | `engine/build_units.py`: dorso de `US_M5A1_PL` `ap [11,7] -> [14,7]`, `he [11,4] -> [14,4]` (patrón de los otros 39 pelotones: dorso = frente + incremento de la escuadra, aquí +1) y regenerar `units.json`. El valor 14 no está impreso en ningún sitio: se deduce del patrón |

## Tabla de comparaciones

| Elemento | Fuente | Resultado |
|---|---|---|
| 86 unidades x frente/dorso (172 caras): FP AP/HE y alcance, ROF, blindaje frente/flanco, moral (1 o 2 valores), velocidad, modo (leg/track/wheel), símbolos A/H/F/L/S/U, tamaño SQ/PL | PNG de cada contador | OK, salvo B1 y los DOUBT siguientes |
| Arco (triángulo = strict, círculo = loose, sin símbolo en infantería) de los 86 | PNG (indicador de la cabecera) | OK (AA Jeep loose y Mack Truck strict: sin símbolo impreso, asignación de diseño, ya conocida) |
| Coherencia PL/SQ: moral, blindaje, símbolos, velocidad, modo y alcances idénticos en las 40 parejas | script | OK |
| Unhook: Mack Truck -> M1 155mm Howitzer | PNG "[M1 Howitzer]" + Playbook 44.6 | OK |
| US_Engineer dorso moral 11 (imagen 10) | Playbook p.9 / DATA_VERIFY | DOUBT ya decidido |
| US_M5_3-inch_Gun_PL dorso HE 15 (patrón +2 => 14) | PNG (marcador de 3 barras, coherente) | DOUBT: se deja lo impreso |
| Contadores sin uso `GE_Leg_Squad_Crew` (HE 5/1) y `GE_Veh_Squad_Transport 75 Ig18` | PNG | DOUBT: no están en units.json; el Playbook sólo da Unhook al Mack Truck |
| 54 cartas: bando, tipo, ORDER/REACTION, humo sí/no (Mortar 6/44, Medium 10/41, Heavy 42, Super Heavy, Light Battery sin humo; 7-9, 11-12, 13-14, 39-40, 43, 45 con humo), FP/rango Bazooka 17 (1-2), RPzB 33 (1-2), Panzerfaust 41 (1) + Ubiquitous | US29_card01..54.jpg, Playbook 45 | OK |
| Recuentos por tipo (US 34 / GE 20; Bazooka 6, CB 3+3, Heavy 2+2, Medium 3+3, Mortar 4+2, FB 5+1, Smoke 3+1, C&C 2+2, Demolitions 1, Fighter 1+1, Let's Go 1, Super Heavy 1, Light Battery 1, Light Mortars 2, RPzB 3, Panzerfaust 1) | Playbook 45 | OK |
| Pre-plotted fire: Battery +6 / +12 cediendo Fate; Light Mortars +12 fijo, SR 2-24, spotter infantería fresca; aéreas sin bonus | texto de cada carta | OK |
| Efecto en el motor de Bazooka/RPzB/Panzerfaust (AP fijo, alcance mín/máx) | texto de carta, ejecutado con `assetShot` | OK. (b) "+1D HE vs edificio/fortificación", Counterbattery (cancela y retira del juego), Demolitions (Engineer a hex adyacente, Fate), Smoke Grenades (1d10, "up to", fresh activated inf/armored, depleción al fin de orden), Let's Go (al avanzar turno), Fighter/FB (flip / 2 barrages), C&C, Ubiquitous: leído el código contra el texto, coincide; ya tienen tests en audit5/audit6 |
| Order Matrix US/GE filas 10..1, Support Draw (US 4/3/2, GE 3/2/1), escalera 2d6..2d20 | FF-29_Track.jpg, Player Aid | OK |
| End of Turn (pasos 1-9), costes 2/1/0, iniciativa 0..20, Sniper (orden por debajo de la fila propia) | Track Display, Rulebook 21.12/37 | OK; DOUBT: el Track GE-Sniper omite Rally, el Rulebook 37 lo incluye, el motor sigue el Rulebook |
| Barrage Table 8 filas x 20 columnas (160 celdas) | FF-29_Barrage.jpg | OK, salvo LightMortars/Morale11 (DOUBT ya decidido 24 vs 25) |
| Accuracy Grid (19 celdas) | FF-29_Barrage.jpg | OK |
| Columna de barrage de cada unidad (blindados por nombre, resto por moral visible 9..13) | tabla + Rulebook 26.3 | OK; DOUBT: moral 8 (Conscripts, Green dorso) usa la columna 9 (la tabla empieza en 9) |
| Melé GE 16 filas x 12 col. (192 celdas) y US 11 filas x 14 col. (154 celdas, flechas expandidas) | FF-29_Melee.jpg | OK; DOUBT: columna Jagdpanther US para infantería/cañones no impresa (usa StuG/JgdPz IV) |
| Asignación unidad -> fila/columna de melé: 3.690 parejas enemigas dan número definido 2..18 | script sobre `meleeRow/meleeCol` | OK |
| Modificadores de melé (+1D pelotón, -1D/+1D En Columna, -1D fortificación), hindrance 1/Smoke, `<` falla | Melee Procedure | OK |
| Modificadores de fuego directo, DT>=AT, dado<=hindrance, ROF -> Spent, APCR +8..+1 (alcance 1..8), HEAT +8, LMG +1, Smoke no en Op/Return Fire | Player Aid, Playbook 44 | OK |
| Hit markers: 10 caras (rally 8/12/6/10/14 y 18/10/14/12/16, rojos, F, M) | Hit_*.png, HitMarkers.jpg | OK |
| Cup: 15 parejas soldado/tanque y recuentos (78; 20 Immobilized) | `buildFile.xml` del vmod (contado por script) | OK; DOUBT ya decidido 78 vs 80 |
| Terrain Chart: 6 tipos x leg/track/wheel/cover/LOS; jerarquía | data/FF-29_Terrain.jpg | OK |
| Hexsides/features: Bocage, Wall, Stream, Tank Obstacle, Road 1/½/¼, Crater 1/2/3, Crest +1/+3/+3, ±2 FP por nivel | Terrain Chart + Playbook 42 | OK |
| `entryCost`: tipo x modo, craters, carretera, hexsides, nivel, Roadblock/Wire, trinchera conectada, edificio/bosque con centro sobre arte | Terrain Chart + Playbook 42/43 | OK |
| Fortificaciones 3(6)/5(8)/8(11), apilamiento 1 pelotón o 3 escuadras, sin vehículos, melé -1D, Mines/Roadblock/Wire | Player Aid, Playbook 43 | OK |
| 14 mapas (data/terrain): todo tipo de hex y de hexside tiene fila en la tabla; carreteras con lados; niveles -1/0/1 | script | OK |
| Wall en el Terrain Chart | Chart | DOUBT: LOS_NOTES.md dice que el chart no lo tiene (falso); ningún mapa tiene aristas wall, sin efecto en juego |
| Eventos: 14 chits y coste de Reserves (ejemplos 36/35/29/9/11/13 del Playbook) | Playbook 50 | OK; DOUBT: el vmod trae 16 chits (2 Steady On y "Master of Logistics", sin texto en el Playbook 2024); el motor usa los 14 |
| Fate: desempate al que la posee | FF-29_Fate_*.jpg, Rulebook 21.3 | OK |
| VP de eliminación/salida por escenario, imágenes de eventos (iconos 84 px sin texto) | — | NO-COMPROBABLE con estas fuentes (no re-contrastado aquí) |
