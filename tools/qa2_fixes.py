"""Decisiones manuales de la 2a QA de terreno (QA2). Aplicadas por tools/qa2_apply.py. Ver data/TERRAIN_QA2.md."""
# (1) bocage: aristas con HUECO (puerta) en el centro del hexside y SIN carretera por el hueco -> no son bocage (mapa 13)
BOCAGE_GAPS = {13: ['F10|F11', 'G12|G13', 'G13|H12', 'J13|K14', 'J22|K22', 'J22|K23', 'J24|K24']}
# (3) mapa 7: cadena anticarro = hexsides cuyo segmento centro-centro cruza el esqueleto de las dos zanjas (tools/obscross.py / beadcross)
TANK_OBSTACLE_7 = ['F3|G4','F4|G4','F4|G5','F5|G5','F5|G6','F6|G6','F6|G7','F7|G7','G3|H3','G3|G4','G4|H4','G4|G5','G5|H4','G6|G7','G7|H6','G8|H7','G8|H8','H2|H3','H3|I4','H3|H4','H6|H7','H7|I8','I3|I4','I4|J3','I7|J6','I7|J7','I7|I8','I8|J7','J3|J4','J6|J7','J7|K7','J7|K8','J7|J8']
# (5) centerOnArtwork: decisiones tras revisar cada hex (punto central vs arte). True/False. Solo cambia lo listado.
COA = {
 1: {'D5': False, 'H7': False},
 3: {k: False for k in 'A5 B3 B4 B5 C4 D4 D5 D6 E5 F3 G3 H12 H4 I12 I4 K12 L9 N8 O9'.split()},
 4: {k: False for k in 'A6 B4 B5 C7 C8 C9 D6 D9 F4 G4 M11 N5 N9 O4 O5 P5 Q5'.split()},
 5: {'G6': True, 'H5': True, 'I5': True, 'P12': True},
 6: {'D2': True, 'E10': True, 'O7': True, 'P11': True},
 7: {'O8': True},
 8: {k: True for k in 'A15 A16 B15 B16 B19 C16 I20 J19 K20 L19 M4 N5 O17 O3 O5 O6 P14 P16 P6 Q16 R5 N2'.split()},
 11: {k: False for k in 'G22 H15 I19 J8 J9 K15 K8 K9 L18 L7 L8 O1 R21'.split()},
 12: {'G11': True},
}
# (6) objetivos del escenario 0 (7 hexes impresos en el mapa 0; el PDF solo cita A2 y R4)
S0_OBJECTIVES = ['A2', 'F5', 'H7', 'K11', 'K7', 'M1', 'R4']
# (5) umbral de cobertura del hexside para fullArtworkSides (mascara de arte a +-7 px del hexside; ver tools/fullart.py)
FULLART_THRESHOLD = 0.91
