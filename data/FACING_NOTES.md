# Facing en los .vsav de Fighting Formations 29th ID

Generado por: scratchpad/w/{pp,ext,build}.py -> data/vsav_state.json.

## Codificación
- Cada pieza VASSAL lleva el trait `rotate;6` (FreeRotator, 6 ángulos). Su estado es el **índice 0..5** (campo `raw.rotate_idx`), ángulo = 60*idx. Lo duplica la propiedad `UnitRotation` (0,60,...,300; `raw.UnitRotation`).
- Imagen de contador 125x63 (horizontal), silueta del vehículo/cañón apuntando a la DERECHA a rotación 0. Regla 3.4: el borde derecho del contador (el del arco de fuego) es paralelo a un hexside; el frente del arco = ese hexside.
- Rejilla pointy-top (filas horizontales, hexsides E/W verticales). Rotación en sentido horario en pantalla (VASSAL "Rotate CW" = +60). Marco de la IMAGEN del mapa (no del etiquetado, que en mapas 2,8,12,13 está girado 180):
  - `facing` 0 = E (hexside derecho), 1 = SE, 2 = SW, 3 = W, 4 = NW, 5 = NE.
- Verificación empírica (escenario 0): M4A1 en A2 (norte) facing 2 = SW y M8 en B2 facing 1 = SE, ambos hacia el sur/alemanes; los 3 StuG en R4/P3/Q4 (sur) facing 5 = NE, hacia el norte. Con sentido antihorario saldrían apuntando fuera del mapa. Consistente.

## Fiabilidad
- `vsav_state.json`: `facing` solo se rellena para piezas direccionales (kind veh/gun según engine/units.json); infantería y MG (según units.json) -> null. Para direccionales `facing_set` indica idx != 0.
- ALTA solo en escenario 0: único save con facings deliberados (5 vehículos, valores 1,2,5).
- BAJA/desconocida en escenarios 1-13: todo está en idx 0 (valor por defecto del trait), es decir, el autor del save no rotó nada; un 0 NO significa realmente "mirando al E". Tratar `facing_set=false` como "sin dato" y decidir orientación por reglas/ escenario PDF.
- Anomalía: 4 platoons (Marder II x2 esc.2, Wespe esc.6, StuG PL esc.9) tienen `UnitRotation`=30 con `rotate_idx`=0 (inicial del prototipo, no coincide con el trait). Se usa el índice del trait; ignorar el 30.
- Todas las piezas están sin voltear (ActiveState=1, nivel 1 = frente/"front", nivel 2 = dorso activado), sin Spent/In Column (nivel -1 = inactivo) y no ocultas. Sin marcadores Sighting/Hidden/False en Main Map (viven en el armory); `flipped` solo es true si alguna vez ActiveState=2 (ninguno aquí) o Mission Command en lado Tactical (ninguno).

## Otros campos
- `marker`: true si la pieza no tiene ActiveState (Mission Command, Control, Bunker/Pillbox/Entrenchments/Wire/Obstacle Breach/Inside Crater, cubos, pawns, tracks, botones). Los marcadores de terreno tienen rotate de 12 pasos, siempre 0.
- `hex` null: en tracks/cajas (y_main < 838.5 offset del Main Map) o fuera de rejilla (esc.4 MG PL a (1650,2672) fuera del mapa; US Control esc.0 y German Control esc.11 cerca del borde; ver `raw.nearest_hex`).
- Escenario 13: sin unidades, solo marcadores Control.
- Las piezas apiladas comparten x,y (mismo hex). Armories/Hit Markers/Assets (otras maps del save) se descartan.
