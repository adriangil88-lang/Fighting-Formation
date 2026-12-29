# DATA_VERIFY — verificación de datos numéricos contra lo impreso (2026-11-09)

Regresión: `test/data.test.js` (13 grupos). Método: imágenes del vmod ampliadas con PIL/ImageMagick y comparadas dato a dato; páginas del Playbook y del PDF de escenarios renderizadas (pdftoppm) y leídas.

## Verificado (coincide, sin cambios)
- **ORDER_MATRIX** (US y GE, filas 1-10) y **SUPPORT_DRAW** (US 4/3/2, GE 3/2/1) vs `FF-29_Track.jpg`.
- **ACCURACY** vs Accuracy Grid de `FF-29_Barrage.jpg` (1-6 distancia 3, 7-12 distancia 2, 13-18 anillo 1, 19+ centro).
- **MELEE** US y GE: las 14+15 filas x columnas, incluida la columna/fila Jagdpanther, vs `FF-29_Melee.jpg` (ampliado x3).
- **BARRAGE**: 8 filas x 20 columnas vs imagen ampliada; todo igual salvo la duda de abajo.
- **units.json**: los 86 contadores (46 escuadras + 40 pelotones), frente y dorso: FP/rango AP y HE, ROF, blindaje (frente/flanco), moral, velocidad y tipo de movimiento, símbolos A/H/F/L/S/U, forma del indicador de arco. Todo igual salvo Engineer.
- **assets.js**: las 54 cartas (US29_card01..54): tipo, humo sí/no, +6/+12 de precisión, SR 2-24 de Light Mortars (+12), Bazooka 17 rango 1-2, RPzB 33 rango 1-2, Panzerfaust 41 adyacente + Ubiquitous, recuentos US 34 / GE 20.
- **Hit markers** (Hit_*.png): rally 8/12/6/10/14 (inf) y 18/10/14/12/16 (veh), números rojos (Immobilized, Unc.Kill inf y veh), símbolos F/M; recuento 78 y reparto por pareja (buildFile.xml del vmod). El recuento NO está impreso en el reglamento.
- **Escenarios 0-13**: cabecera (turno/Sudden Death, Sniper, Iniciativa, cubos, Mando, Air Support, Fate, cartas y aleatorias) y TODAS las fuerzas/refuerzos/marcadores (Command, Sighting, Entrenchments, Pillbox, Bunker, Wire, Comm Trench, Obstacle Breach) vs las páginas de fuerzas del PDF 2025. Los tamaños `_PL`/escuadra coinciden con el contador impreso en cada caso (p. ej. s7 Para y FlaK = escuadra salvo FlaK H5 = PL; s8 FlaKvierling escuadra; s10 Panther escuadra; s11 M4A3 105, M4A1 y 2 M4A3 E8 = escuadra; s12 57mm = escuadra; Mack Truck de s8 = PL, 3 barras).

## Corregido
- `US_Engineer` y `US_Engineer_PL`, dorso (activado): moral 10 -> **11** (engine/build_units.py; units.json regenerado). Motivo: el contador impreso del Playbook p.9 (44.5, "18² 6 11") es posterior (2024) a la imagen del vmod (10); la fila del frente (12) no cambia.

## Decisiones / dudas que siguen abiertas
1. **BARRAGE.LightMortars Morale11 = 24** (se mantiene). La imagen del vmod (© 2019, "GMTxxxx", borrador) imprime 25; el Playbook 42.91 da el ejemplo 24 (24; +2 bosque; -2 air burst) y 30 con Pillbox. El Rulebook PDF NO contiene la tabla (sólo remite al player aid), así que no hay tabla impresa final que desempate. Para cambiar: una celda en tables.js + `test/data.test.js` + test TC-3 de fire.test.js. (Con 25 la progresión de la fila sería +1,+2,+2,+2, que parece más regular; es el motivo de la duda.)
2. Engineer 11 vs 10 (arriba): aplicado a escuadra y pelotón por analogía; sólo el pelotón está impreso en el Playbook.
3. Melé US vs **Jagdpanther** sólo está impresa para filas de vehículos y Crocodile/Mines; para infantería/cañones US se usa el valor de la columna StuG/JgdPz IV (supuesto ya documentado).
4. AA Jeep y Mack Truck sin símbolo de arco en el contador (loose/strict asignados por diseño). M10 GMC y M8 AC: la caja blanca es la moral (15 / 13), la negra el blindaje.
5. Elim VP / exit VP de cada escenario (victory.elimVP/exitVP) NO se han vuelto a contrastar (sólo recuentos y cabeceras).
6. web/dist no se ha regenerado tras el cambio de Engineer (ejecutar `node web/build.js` cuando se autorice).

## Oráculo D
US_M5A1_PL dorso corregido a 14^7 / 14^4: la imagen del vmod (US_M5A1_PL_back.png) es copia de la de la escuadra (11/11), ningún otro contador tiene dorso < frente y los otros 39 pelotones suman +3 en ambas caras.
