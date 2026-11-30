> Registro histórico: los BUG de este fichero ya están corregidos. Estado vigente en engine/PENDIENTES.md.

# AUDIT7_J - segunda pasada independiente sobre el libro de escenarios (0-13)

Generado por `node test/audit7_J.test.js --md` (354 filas ejecutables: 338 OK, 7 BUG, 5 DOUBT, 4 NO-COMPROBABLE; sale con exit 0 mientras los BUG sigan siendo los conocidos).
Los valores esperados se transcribieron de nuevo del PDF (texto y recuento de fichas), no de `data/scenarios/*.json`. No se modifico engine/, ai/, data/ ni web/.
Decididos en RULES_DOUBTS.md ("Dudas resueltas") no se re-reportan.

## BUG y cambio minimo

| # | Escenario | Defecto | Cambio minimo |
|---|---|---|---|
| B1 | 7 | Zona "7th Company: building or communication trench hexes east of the F7-H3 antitank ditch" (zones.js:100-104) incluye C5 y F3-F7 (oeste/sobre el foso) | Restringir la zona a hexes al este del foso (fila >= G en el tramo F3..F7) y excluir los hexes del propio foso |
| B2 | 7 | 7.C "Kimbrough": se ofrecen pares de hexes ya conectados por arte de trinchera (G6/G7, F6/G7, G7/H6, F7/G7); `m.edges[...]==='trench'` nunca se cumple | En scen.js (EXT.off s7 C) saltar tambien `m.edges[n.edge]==='tankObstacle'` |
| B3 | 7 | El mapa 7 no tiene ningun hex commTrench (0/198); trincheras y foso estan ambos como 33 aristas tankObstacle. Sin cover 3/6 ni 1 MP/ignora Wire en trinchera (42.3). TERRAIN_QA2.md lo marca pendiente | Dato: marcar commTrench los hexes de los 3 trazos interiores, dejar tankObstacle solo el arco F7-H3, quitar el fallback de zones.js/scen.js |
| B4 | 5 | 5.B Hidden SP Guns: se exige algun lado de bocage (no que la LOS lo cruce): 30 de 62 hexes ofrecidos no cruzan bocage hacia el actor (heuristica geometrica del test). Ademas solo se ofrece dentro de Op Fire (DOUBT) | rules.js:421-423 exigir que la linea hex->actor cruce un hexside de bocage del hex candidato |
| B5 | 11 | 11.C Clear Skies: el +12 se aplica tambien a Fighter/Fighter Bomber (aircraft barrage) | rules.js:1054 anadir `&& !c.air` |
| B6 | 60.5 | 60.51: no hay despliegue (30.21) de pelotones durante la colocacion inicial (0 acciones en s3) | Ofrecer `setupDeploy{unit}` tras colocar un pelotón propio, mientras desplegados < Command Available no de refuerzo |
| B7 | 13 | publicView(S,'GE') filtra la seleccion secreta del US: S.reinf.US, unidades/Command `future` del rival | publicView: si S.scenario===13 y S.reinf[opp] sin recibir, enmascarar S.reinf[opp] y key/force/reinf de las unidades future del rival y el recuento de Command future |

## DOUBT / NO-COMPROBABLE

- s5.B: "at any time after the first MP" - el motor solo ofrece la colocacion en ventanas de Op Fire US.
- s1/s12 B: el motor exige LOS, alcance <=12 y hex sin enemigos para colocar; el libro permite cualquier edificio/bosque.
- s0: facing automatico de vehiculos (no hay fase de colocacion).
- s13: "not within two hexes of a map edge" (lectura aceptada, ya en Dudas resueltas).
- s8.D: cresta aproximada por nivel (SC-4); sin caso divergente hallado.
- NC: hit markers 78 vs 80; arroyo/"north of the stream" en hexes limite; H0 en s11; trazos exactos de trinchera/foso mapa 7.

## Tabla completa (Escenario / Frase / Resultado / Referencia / Detalle)

| Escenario | Frase | Resultado | Ref | Detalle |
|---|---|---|---|---|
| 0 | Turn / Sudden Death Markers: 12 / 16 | OK |  |  |
| 0 | Sniper Marker: US | OK |  |  |
| 0 | Initiative Pawn: 1 (German side of 0) | OK |  |  |
| 0 | VP Marker: NA | OK |  |  |
| 0 | Command Radius Markers: US 3; Germany 2 | OK |  |  |
| 0 | Air Support Marker: US / Fate Card: US | OK |  |  |
| 0 | Asset Cards: US 4,24 + 0 random; Germany 49 + 0 random | OK |  |  |
| 0 | Order Cubes: 1,2,3,4,5,6,7,8,9,10 (10 cubos, R = 1d10) | OK |  |  |
| 1 | Turn / Sudden Death Markers: 12 / 16 | OK |  |  |
| 1 | Sniper Marker: GE | OK |  |  |
| 1 | Initiative Pawn: 4 (US side of 0) | OK |  |  |
| 1 | VP Marker: NA | OK |  |  |
| 1 | Command Radius Markers: US 3; Germany 3 | OK |  |  |
| 1 | Air Support Marker: US / Fate Card: US | OK |  |  |
| 1 | Asset Cards: US 6,16,31 + 1 random; Germany 53 + 1 random | OK |  |  |
| 1 | Order Cubes: all random (10 cubos, R = 1d10) | OK |  |  |
| 2 | Turn / Sudden Death Markers: 5 / 13 | OK |  |  |
| 2 | Sniper Marker: US | OK |  |  |
| 2 | Initiative Pawn: 12 (German side of 0) | OK |  |  |
| 2 | VP Marker: NA | OK |  |  |
| 2 | Command Radius Markers: US 3; Germany 3 | OK |  |  |
| 2 | Air Support Marker: US / Fate Card: GE | OK |  |  |
| 2 | Asset Cards: US 16,20,22,31,34 + 1 random; Germany  + 3 random | OK |  |  |
| 2 | Order Cubes: 1,1,1 + R (10 cubos, R = 1d10) | OK |  |  |
| 3 | Turn / Sudden Death Markers: 9 / 13 | OK |  |  |
| 3 | Sniper Marker: GE | OK |  |  |
| 3 | Initiative Pawn: 10 (US side of 0) | OK |  |  |
| 3 | VP Marker: 0 | OK |  |  |
| 3 | Command Radius Markers: US 3; Germany 2 | OK |  |  |
| 3 | Air Support Marker: US / Fate Card: US | OK |  |  |
| 3 | Asset Cards: US 8,10,18,25,30 + 1 random; Germany 46,53 + 1 random | OK |  |  |
| 3 | Order Cubes: all random (10 cubos, R = 1d10) | OK |  |  |
| 4 | Turn / Sudden Death Markers: 9 / 13 | OK |  |  |
| 4 | Sniper Marker: GE | OK |  |  |
| 4 | Initiative Pawn: 10 (US side of 0) | OK |  |  |
| 4 | VP Marker: 0 | OK |  |  |
| 4 | Command Radius Markers: US 3; Germany 3 | OK |  |  |
| 4 | Air Support Marker: US / Fate Card: US | OK |  |  |
| 4 | Asset Cards: US 10,18,19,22,29 + 1 random; Germany 44,45,47,50,54 + 1 random | OK |  |  |
| 4 | Order Cubes: all random (10 cubos, R = 1d10) | OK |  |  |
| 5 | Turn / Sudden Death Markers: 9 / 13 | OK |  |  |
| 5 | Sniper Marker: GE | OK |  |  |
| 5 | Initiative Pawn: 4 (US side of 0) | OK |  |  |
| 5 | VP Marker: 0 | OK |  |  |
| 5 | Command Radius Markers: US 3; Germany 3 | OK |  |  |
| 5 | Air Support Marker: US / Fate Card: GE | OK |  |  |
| 5 | Asset Cards: US 7,10,16,22,28 + 1 random; Germany 38,50,54 + 1 random | OK |  |  |
| 5 | Order Cubes: all random (10 cubos, R = 1d10) | OK |  |  |
| 6 | Turn / Sudden Death Markers: 9 / 13 | OK |  |  |
| 6 | Sniper Marker: US | OK |  |  |
| 6 | Initiative Pawn: 10 (German side of 0) | OK |  |  |
| 6 | VP Marker: 0 | OK |  |  |
| 6 | Command Radius Markers: US 3; Germany 3 | OK |  |  |
| 6 | Air Support Marker: US / Fate Card: GE | OK |  |  |
| 6 | Asset Cards: US 27,28,34 + 1 random; Germany 43,48,53 + 3 random | OK |  |  |
| 6 | Order Cubes: all random (10 cubos, R = 1d10) | OK |  |  |
| 7 | Turn / Sudden Death Markers: 8 / 13 | OK |  |  |
| 7 | Sniper Marker: GE | OK |  |  |
| 7 | Initiative Pawn: 7 (US side of 0) | OK |  |  |
| 7 | VP Marker: 0 | OK |  |  |
| 7 | Command Radius Markers: US 2; Germany 1 | OK |  |  |
| 7 | Air Support Marker: US / Fate Card: US | OK |  |  |
| 7 | Asset Cards: US 20,21,32,33,34 + 1 random; Germany  + 1 random | OK |  |  |
| 7 | Order Cubes: 1,1,1,4 + R (10 cubos, R = 1d10) | OK |  |  |
| 8 | Turn / Sudden Death Markers: 5 / 13 | OK |  |  |
| 8 | Sniper Marker: GE | OK |  |  |
| 8 | Initiative Pawn: 12 (US side of 0) | OK |  |  |
| 8 | VP Marker: NA | OK |  |  |
| 8 | Command Radius Markers: US 3; Germany 2 | OK |  |  |
| 8 | Air Support Marker: US / Fate Card: US | OK |  |  |
| 8 | Asset Cards: US 10,12,16,18,19,23,33 + 1 random; Germany 44,45,49,51,54 + 1 random | OK |  |  |
| 8 | Order Cubes: all random (10 cubos, R = 1d10) | OK |  |  |
| 9 | Turn / Sudden Death Markers: 9 / 13 | OK |  |  |
| 9 | Sniper Marker: GE | OK |  |  |
| 9 | Initiative Pawn: 8 (US side of 0) | OK |  |  |
| 9 | VP Marker: 0 | OK |  |  |
| 9 | Command Radius Markers: US 3; Germany 2 | OK |  |  |
| 9 | Air Support Marker: US / Fate Card: US | OK |  |  |
| 9 | Asset Cards: US 5,9,17,19,25 + 1 random; Germany 45,50,53 + 1 random | OK |  |  |
| 9 | Order Cubes: all random (10 cubos, R = 1d10) | OK |  |  |
| 10 | Turn / Sudden Death Markers: 9 / 14 | OK |  |  |
| 10 | Sniper Marker: GE | OK |  |  |
| 10 | Initiative Pawn: 12 (US side of 0) | OK |  |  |
| 10 | VP Marker: 0 | OK |  |  |
| 10 | Command Radius Markers: US 3; Germany 2 | OK |  |  |
| 10 | Air Support Marker: US / Fate Card: US | OK |  |  |
| 10 | Asset Cards: US 16,19,22,34 + 4 random; Germany 48,50 + 2 random | OK |  |  |
| 10 | Order Cubes: all random (10 cubos, R = 1d10) | OK |  |  |
| 11 | Turn / Sudden Death Markers: 5 / 13 | OK |  |  |
| 11 | Sniper Marker: GE | OK |  |  |
| 11 | Initiative Pawn: 2 (US side of 0) | OK |  |  |
| 11 | VP Marker: -12 | OK |  |  |
| 11 | Command Radius Markers: US 3; Germany 2 | OK |  |  |
| 11 | Air Support Marker: US / Fate Card: US | OK |  |  |
| 11 | Asset Cards: US 1,11,31 + 1 random; Germany 49 + 1 random | OK |  |  |
| 11 | Order Cubes: 3,3,7,7,7,7 + R (10 cubos, R = 1d10) | OK |  |  |
| 12 | Turn / Sudden Death Markers: 5 / 13 | OK |  |  |
| 12 | Sniper Marker: US | OK |  |  |
| 12 | Initiative Pawn: 6 (German side of 0) | OK |  |  |
| 12 | VP Marker: NA | OK |  |  |
| 12 | Command Radius Markers: US 3; Germany 3 | OK |  |  |
| 12 | Air Support Marker: US / Fate Card: US | OK |  |  |
| 12 | Asset Cards: US 7,8,16,18,19,27,34 + 4 random; Germany 38,39,54 + 2 random | OK |  |  |
| 12 | Order Cubes: all random (10 cubos, R = 1d10) | OK |  |  |
| 13 | Turn / Sudden Death Markers: 3 / 13 | OK |  |  |
| 13 | Sniper Marker: GE | OK |  |  |
| 13 | Initiative Pawn: 5 (US side of 0) | OK |  |  |
| 13 | VP Marker: -14 | OK |  |  |
| 13 | Command Radius Markers: US 3; Germany 3 | OK |  |  |
| 13 | Air Support Marker: US / Fate Card: US | OK |  |  |
| 13 | Asset Cards: US 16,19 + 4 random; Germany 49 + 2 random | OK |  |  |
| 13 | Order Cubes: all random (10 cubos, R = 1d10) | OK |  |  |
| 0 | 60.7 H-Hour: la primera orden la anuncia quien tiene la Iniciativa | OK |  |  |
| 1 | 60.7 H-Hour: la primera orden la anuncia quien tiene la Iniciativa | OK |  |  |
| 2 | 60.7 H-Hour: la primera orden la anuncia quien tiene la Iniciativa | OK |  |  |
| 3 | 60.7 H-Hour: la primera orden la anuncia quien tiene la Iniciativa | OK |  |  |
| 4 | 60.7 H-Hour: la primera orden la anuncia quien tiene la Iniciativa | OK |  |  |
| 5 | 60.7 H-Hour: la primera orden la anuncia quien tiene la Iniciativa | OK |  |  |
| 6 | 60.7 H-Hour: la primera orden la anuncia quien tiene la Iniciativa | OK |  |  |
| 7 | 60.7 H-Hour: la primera orden la anuncia quien tiene la Iniciativa | OK |  |  |
| 8 | 60.7 H-Hour: la primera orden la anuncia quien tiene la Iniciativa | OK |  |  |
| 9 | 60.7 H-Hour: la primera orden la anuncia quien tiene la Iniciativa | OK |  |  |
| 10 | 60.7 H-Hour: la primera orden la anuncia quien tiene la Iniciativa | OK |  |  |
| 11 | 60.7 H-Hour: la primera orden la anuncia quien tiene la Iniciativa | OK |  |  |
| 12 | 60.7 H-Hour: la primera orden la anuncia quien tiene la Iniciativa | OK |  |  |
| 13 | 60.7 H-Hour: la primera orden la anuncia quien tiene la Iniciativa | OK |  |  |
| 0 | Deployment: US Forces set up first (S, de arriba abajo) | OK |  |  |
| 1 | Deployment: US Forces set up first (S, de arriba abajo) | OK |  |  |
| 2 | Deployment: US Forces set up first (S, de arriba abajo) | OK |  |  |
| 3 | Deployment: German Forces set up first (S, de arriba abajo) | OK |  |  |
| 4 | Deployment: German Forces set up first (S, de arriba abajo) | OK |  |  |
| 5 | Deployment: German Forces set up first (S, de arriba abajo) | OK |  |  |
| 6 | Deployment: US Forces set up first (S, de arriba abajo) | OK |  |  |
| 7 | Deployment: US Forces set up first (S, de arriba abajo) | OK |  |  |
| 8 | Deployment: German Forces set up first (S, de arriba abajo) | OK |  |  |
| 9 | Deployment: German Forces set up first (S, de arriba abajo) | OK |  |  |
| 10 | Deployment: German Forces set up first (S, de arriba abajo) | OK |  |  |
| 11 | Deployment: German Forces set up first (S, de arriba abajo) | OK |  |  |
| 12 | Deployment: US Forces set up first (S, de arriba abajo) | OK |  |  |
| 13 | Deployment: US designates Axis (B), secretly selects start/reinforcements (D); German then selects (E) y coloca | OK |  |  |
| 0 | 0 US fuerza inicial: M4A1_PL×1, M8_Armored_Car×1, Green_PL×1, Rifle_PL×3, M1919_MG×2, .50cal_MG×1 + 2 Command | OK |  |  |
| 0 | 0 GE fuerza inicial: Stug_III×2, Stug_III_PL×1, Rifle_PL×3, MG34×1, MG42×1 + 2 Command | OK |  |  |
| 0 | sin unidades/grupos de más ni de menos (suma por bando) | OK |  |  |
| 1 | 1 US fuerza inicial: Rifle_PL×1, Green_PL×2, M1919_MG_PL×1, M4A3_PL×2 + 2 Command | OK |  |  |
| 1 | 1 GE fuerza inicial: Veteran_PL×6, MG34_PL×2, MG42_PL×1, 8.8cm_PaK43×1 + 2 Command | OK |  |  |
| 1 | 1 US refuerzo turno 13: Rifle_PL×1, Green_PL×2, M1919_MG_PL×1 + 1 Command | OK |  |  |
| 1 | 1 US refuerzo turno 14: Rifle_PL×1, Green_PL×2, M1919_MG_PL×1 + 1 Command | OK |  |  |
| 1 | sin unidades/grupos de más ni de menos (suma por bando) | OK |  |  |
| 1 | Reinforcements: marcador en el espacio 13 del Time Track; llegan al avanzar el turno 13 (21.12e) y se colocan en su área | OK |  |  |
| 1 | Reinforcements: marcador en el espacio 14 del Time Track; llegan al avanzar el turno 14 (21.12e) y se colocan en su área | OK |  |  |
| 2 | 2 US fuerza inicial: Veteran_PL×3, Rifle_PL×3, Green_PL×3, M1919_MG_PL×4, Engineer_PL×1, .50cal_MG_PL×1, M1_57mm_AT_Gun_PL×1 + 4 Command | OK |  |  |
| 2 | 2 GE fuerza inicial: Veteran_PL×6, Rifle_PL×8, VG_PL×4, MG34_PL×6, MG42_PL×4, Marder_II_PL×2 + 6 Command | OK |  |  |
| 2 | 2 US refuerzo turno 7: .50cal_MG_PL×1, M3_105mm_Howitzer_PL×1, Engineer_PL×2, M1917_MG_PL×2 + 2 Command | OK |  |  |
| 2 | 2 GE refuerzo turno 8: Veteran_PL×1, Rifle_PL×4, VG_PL×4, 7.5cm_PaK40_PL×1 + 2 Command | OK |  |  |
| 2 | sin unidades/grupos de más ni de menos (suma por bando) | OK |  |  |
| 2 | Reinforcements: marcador en el espacio 7 del Time Track; llegan al avanzar el turno 7 (21.12e) y se colocan en su área | OK |  |  |
| 2 | Reinforcements: marcador en el espacio 8 del Time Track; llegan al avanzar el turno 8 (21.12e) y se colocan en su área | OK |  |  |
| 3 | 3 GE fuerza inicial: Para_PL×6, MG34_PL×2, MG42_PL×2 + 2 Command | OK |  |  |
| 3 | 3 US fuerza inicial: Veteran_PL×2, Rifle_PL×1, M1919_MG_PL×1, M1917_MG_PL×1, .50cal_MG_PL×1 + 2 Command | OK |  |  |
| 3 | 3 US refuerzo turno 10: Veteran_PL×1, Rifle_PL×1, Green_PL×1, M1919_MG_PL×1, M1917_MG_PL×1, .50cal_MG_PL×1 + 2 Command | OK |  |  |
| 3 | 3 US refuerzo turno 11: Veteran_PL×1, Rifle_PL×2, M1919_MG_PL×1 + 1 Command | OK |  |  |
| 3 | 3 GE refuerzo turno 11: Para_PL×1, MG34_PL×1 + 1 Command | OK |  |  |
| 3 | sin unidades/grupos de más ni de menos (suma por bando) | OK |  |  |
| 3 | Reinforcements: marcador en el espacio 10 del Time Track; llegan al avanzar el turno 10 (21.12e) y se colocan en su área | OK |  |  |
| 3 | Reinforcements: marcador en el espacio 11 del Time Track; llegan al avanzar el turno 11 (21.12e) y se colocan en su área | OK |  |  |
| 4 | 4 GE fuerza inicial: Para_PL×4, Veteran_PL×2, MG34_PL×2, 8.8cm_PaK43_PL×1, MG42_PL×2 + 3 Command | OK |  |  |
| 4 | 4 US fuerza inicial: Veteran_PL×3, Rifle_PL×3, M1919_MG_PL×2, Engineer_PL×2, M1917_MG_PL×1, .50cal_MG_PL×1, M4A3_PL×2 + 4 Command | OK |  |  |
| 4 | 4 US refuerzo turno 11: Veteran_PL×1, Rifle_PL×2, M1919_MG_PL×1 | OK |  |  |
| 4 | sin unidades/grupos de más ni de menos (suma por bando) | OK |  |  |
| 4 | Reinforcements: marcador en el espacio 11 del Time Track; llegan al avanzar el turno 11 (21.12e) y se colocan en su área | OK |  |  |
| 5 | 5 GE fuerza inicial: JagdPz_IV×3 + 1 Command | OK |  |  |
| 5 | 5 US fuerza inicial: Veteran_PL×2, Rifle_PL×4, M1919_MG_PL×2, M10_GMC_PL×2 + 2 Command | OK |  |  |
| 5 | 5 US refuerzo turno 10: Veteran_PL×2, Rifle_PL×4, M1919_MG_PL×2, M1917_MG_PL×2, .50cal_MG_PL×2 + 2 Command | OK |  |  |
| 5 | 5 GE refuerzo turno 10: Veteran_PL×6, MG34_PL×2, MG42_PL×2 + 2 Command | OK |  |  |
| 5 | 5 GE refuerzo turno 11: Pz_IV_H_PL×1 + 1 Command | OK |  |  |
| 5 | sin unidades/grupos de más ni de menos (suma por bando) | OK |  |  |
| 5 | Reinforcements: marcador en el espacio 10 del Time Track; llegan al avanzar el turno 10 (21.12e) y se colocan en su área | OK |  |  |
| 5 | Reinforcements: marcador en el espacio 11 del Time Track; llegan al avanzar el turno 11 (21.12e) y se colocan en su área | OK |  |  |
| 6 | 6 US fuerza inicial: Veteran_PL×3, Rifle_PL×3, M1919_MG_PL×3, M1917_MG_PL×1, .50cal_MG_PL×1, M1_57mm_AT_Gun_PL×1 + 3 Command | OK |  |  |
| 6 | 6 GE fuerza inicial: Veteran_PL×3, Rifle_PL×3, VG_PL×3, MG34_PL×2, MG42_PL×2, SdKfz_124_Wespe_PL×1, 15cm_IG33_PL×1 + 4 Command | OK |  |  |
| 6 | sin unidades/grupos de más ni de menos (suma por bando) | OK |  |  |
| 7 | 7 US fuerza inicial: Rifle_PL×2, M1919_MG_PL×1, Green_PL×6 + 3 Command | OK |  |  |
| 7 | 7 GE fuerza inicial: Para×9, 2cm_FlaK38_PL×1, 2cm_FlaK38×3 + 3 Command | OK |  |  |
| 7 | sin unidades/grupos de más ni de menos (suma por bando) | OK |  |  |
| 8 | 8 US fuerza inicial: Veteran_PL×6, M1919_MG_PL×2, M1917_MG_PL×2, .50cal_MG_PL×1, M1_57mm_AT_Gun_PL×2, Mack_Truck_PL×1, M10_GMC_PL×2, Engineer_PL×1 + 4 Command | OK |  |  |
| 8 | 8 US refuerzo turno 8: Churchill_Croc_PL×1, Churchill_VII_PL×1, Engineer_PL×2 + 2 Command | OK |  |  |
| 8 | 8 GE fuerza inicial: VG_PL×3, Conscripts_PL×3, MG34_PL×2, MG42_PL×2, 2cm_FlaKvierling×3, 7.5cm_PaK40_PL×1 + 4 Command | OK |  |  |
| 8 | sin unidades/grupos de más ni de menos (suma por bando) | OK |  |  |
| 8 | Reinforcements: marcador en el espacio 8 del Time Track; llegan al avanzar el turno 8 (21.12e) y se colocan en su área | OK |  |  |
| 9 | 9 US fuerza inicial: Recon_PL×6, M8_Armored_Car_PL×2, M5A1_PL×2, Engineer_PL×3, M1919_MG_PL×1 + 4 Command | OK |  |  |
| 9 | 9 GE fuerza inicial: Veteran_PL×4, MG34_PL×2, MG42_PL×1, Stug_III_PL×1, 5cm_PaK38_PL×1 + 3 Command | OK |  |  |
| 9 | sin unidades/grupos de más ni de menos (suma por bando) | OK |  |  |
| 10 | 10 US fuerza inicial: Veteran_PL×6, M1919_MG_PL×2, M1917_MG_PL×1, .50cal_MG_PL×1, M1_57mm_AT_Gun_PL×1 + 3 Command | OK |  |  |
| 10 | 10 US refuerzo turno 11: M4A3_E8_PL×2 + 2 Command | OK |  |  |
| 10 | 10 GE fuerza inicial: VG_PL×4, MG34_PL×2, MG42_PL×1, 7.5cm_IG18_PL×1 + 3 Command | OK |  |  |
| 10 | 10 GE refuerzo turno 11: Mark_V_Panther×1 | OK |  |  |
| 10 | sin unidades/grupos de más ni de menos (suma por bando) | OK |  |  |
| 10 | Reinforcements: marcador en el espacio 11 del Time Track; llegan al avanzar el turno 11 (21.12e) y se colocan en su área | OK |  |  |
| 11 | 11 US fuerza inicial: Veteran_PL×1, Rifle_PL×2, M1919_MG_PL×2, Green_PL×3, M4A3_PL×3, M4A3_105×1, M4A1×2 + 8 Command | OK |  |  |
| 11 | 11 US refuerzo turno 7: Rifle_PL×2, Green_PL×1, M1919_MG_PL×1 | OK |  |  |
| 11 | 11 US refuerzo turno 8: Veteran_PL×2, Rifle_PL×7, M1919_MG_PL×3 | OK |  |  |
| 11 | 11 US refuerzo turno 10: Rifle_PL×4, Green_PL×2, M1919_MG_PL×2 | OK |  |  |
| 11 | 11 US refuerzo turno 12: M4A3_E8_PL×1, M4A3_E8×2 | OK |  |  |
| 11 | 11 GE fuerza inicial: Rifle_PL×9, MG34_PL×3, Pz_IV_H×1 + 1 Command | OK |  |  |
| 11 | sin unidades/grupos de más ni de menos (suma por bando) | OK |  |  |
| 11 | Reinforcements: marcador en el espacio 7 del Time Track; llegan al avanzar el turno 7 (21.12e) y se colocan en su área | OK |  |  |
| 11 | Reinforcements: marcador en el espacio 8 del Time Track; llegan al avanzar el turno 8 (21.12e) y se colocan en su área | OK |  |  |
| 11 | Reinforcements: marcador en el espacio 10 del Time Track; llegan al avanzar el turno 10 (21.12e) y se colocan en su área | OK |  |  |
| 11 | Reinforcements: marcador en el espacio 12 del Time Track; llegan al avanzar el turno 12 (21.12e) y se colocan en su área | OK |  |  |
| 12 | 12 US fuerza inicial: M1_57mm_AT_Gun×3, Veteran_PL×6, Rifle_PL×6, M1919_MG_PL×4, M1917_MG_PL×2, .50cal_MG_PL×2, M5A1_PL×1, AA_Jeep×3, M5_3-inch_Gun_PL×1 + 6 Command | OK |  |  |
| 12 | 12 GE fuerza inicial: Mark_VI_Tiger×3 + 1 Command | OK |  |  |
| 12 | 12 GE refuerzo turno 7: Veteran_PL×3, Rifle_PL×3, MG34_PL×2, MG42_PL×1, Mark_VI_Tiger×3 + 3 Command | OK |  |  |
| 12 | 12 GE refuerzo turno 9: Veteran_PL×3, Rifle_PL×3, MG34_PL×2, MG42_PL×1, Stug_III_PL×1 + 2 Command | OK |  |  |
| 12 | sin unidades/grupos de más ni de menos (suma por bando) | OK |  |  |
| 12 | Reinforcements: marcador en el espacio 7 del Time Track; llegan al avanzar el turno 7 (21.12e) y se colocan en su área | OK |  |  |
| 12 | Reinforcements: marcador en el espacio 9 del Time Track; llegan al avanzar el turno 9 (21.12e) y se colocan en su área | OK |  |  |
| 13 | US: Co. A-C (Vet 1, Rifle 1, Green 1, M1919 1 cada una), Co. D (Engineer 2, M1917 2), Heavy (M1919 1, .50 1), Cannon (M5A1 1, AA Jeep 3), Tank Bn (M4A3 2); Command 4+2+2 | OK |  |  |
| 13 | GE: 1st-3rd Co. (Vet 1 + Rifle/VG + MG34), 4th Co. (Rifle 2, VG 1), PaK 40 ×3, MG42 ×2, StuG III ×1; Command 4+1+1; Entrenchments 7; Sighting 20 | OK |  |  |
| 1 | A. Sighting Markers: 6 hidden, 4 false | OK |  |  |
| 2 | A. Sighting Markers: 6 wire, 2 mines, 6 hidden, 4 false | OK |  |  |
| 3 | A. Sighting Markers: 4 wire, 6 mines, 6 hidden, 6 false | OK |  |  |
| 4 | A. Sighting Markers: 2 roadblock, 4 wire, 8 mines, 6 hidden, 6 false | OK |  |  |
| 5 | A. Sighting Markers: ninguno | OK |  |  |
| 6 | A. Sighting Markers: 4 wire, 6 hidden, 4 false | OK |  |  |
| 7 | A. Sighting Markers: ninguno | OK |  |  |
| 8 | A. Sighting Markers: 4 wire, 8 mines, 8 hidden, 8 false | OK |  |  |
| 9 | A. Sighting Markers: 4 wire, 4 mines, 4 hidden, 4 false | OK |  |  |
| 10 | A. Sighting Markers: 4 roadblock, 8 hidden, 8 false | OK |  |  |
| 11 | A. Sighting Markers: 12 hidden, 8 false | OK |  |  |
| 12 | A. Sighting Markers: 8 wire, 8 hidden, 6 false | OK |  |  |
| 13 | A. Sighting Markers: 4 roadblock, 7 mines, 6 hidden, 3 false | OK |  |  |
| 2 | Fortificaciones y marcadores del US: 10 entrenchments | OK |  |  |
| 3 | Fortificaciones y marcadores del GE: 6 entrenchments | OK |  |  |
| 4 | Fortificaciones y marcadores del GE: 4 entrenchments | OK |  |  |
| 6 | Fortificaciones y marcadores del US: 8 entrenchments | OK |  |  |
| 7 | Fortificaciones y marcadores del GE: 1 pillbox, 1 entrenchments, 23 wire | OK |  |  |
| 8 | Fortificaciones y marcadores del GE: 8 pillbox, 12 entrenchments | OK |  |  |
| 9 | Fortificaciones y marcadores del GE: 4 entrenchments | OK |  |  |
| 10 | Fortificaciones y marcadores del GE: 2 bunker | OK |  |  |
| 11 | Fortificaciones y marcadores del GE: 2 entrenchments | OK |  |  |
| 12 | Fortificaciones y marcadores del US: 10 entrenchments | OK |  |  |
| 13 | Fortificaciones y marcadores del GE: 7 entrenchments | OK |  |  |
| 1 | Hidden: "For each Hidden Sighting marker allotted, that side also receives a matching Hiding marker" (6 en s1) | OK |  |  |
| 0 | Scenario 0: hexes de despliegue impresos (US A2,B2,A3,A4,A5,A6,A1,A2,A7; GE P3,P3,R3,Q4,Q4,R7,R4,R4) | OK |  |  |
| 0 | Objectives: control marker US side up en A2 y German side up en R4; los otros cinco sin controlar (7 objetivos) | OK |  |  |
| 7 | US Forces: Rifle A2, Rifle A3, M1919 A4; Green D11,E11,F11 / I1,J1,K1; GE FlaK 38 H5(PL),J5,J6,K6; Pillbox I7; Entrenchments H5 | OK |  |  |
| 7 | Wire Perimeter: G4-10, H3, I3, J3, K4, L3, M4-6, L6-7, K8, J8, I9, H9-10 e I11 (23 hexes, 1 Wire por hex) | OK |  |  |
| 11 | Lone Tank: Pz IV H en R21 | OK |  |  |
| 12 | Tigers—Hexes O23, O24 and P24 (uno por hex: "A Mk VI Tiger may never stack with another Tiger") | OK |  |  |
| 5 | Hidden SP guns / Concealed AT guns (s1, s5, s12): "Set these aside (they do not set up on map)" | OK |  |  |
| 1 | S Company A and tanks of the 747th—In one or more of road hexes M8, N8, O8, P8, Q8 and R8 | OK |  |  |
| 1 | 13/14 Company B / C—Any hexes along the east map edge (mapa 1: N a la derecha => E = borde inferior de la imagen, fila R) | OK |  |  |
| 2 | S I Bn.—Any hexes not along a map edge that are within 5 hexes of any objective(s) | OK |  |  |
| 2 | 7 Cannon Co. & Co. D—Any hexes along the north edge / 8 941st—Any hexes along the south edge (mapa 2 girado: N = fila R arriba, S = fila A) | OK |  |  |
| 2 | S 914th Regt.: tres grupos (W, S, E) de al menos una unidad cada uno | OK |  |  |
| 3 | S Company A / 10 Company B—Any green map edge hexes labeled US Entry A / B; Company C—Any green map edge hexes | OK |  |  |
| 3 | 11 Reinforcing Paras—Any road hex along the west map edge (mapa 3: W = fila A arriba) | OK |  |  |
| 5 | III Bn./heavy weapons: green; 156th PGR / Supporting tanks: any gray map edge hexes (bandas grises de la imagen, extra.json) | OK |  |  |
| 6 | S German Forces: tres grupos, W / S / E (mapa 6 compás a la derecha: W = fila A, S = columna 12 impresa) | OK |  |  |
| 9 | S US Forces—Any hexes along the south edge (mapa 9: S = columna impresa 12 = borde izquierdo) | OK |  |  |
| 9 | S 183rd and attached units—Any hexes except hex row 12 (la fila impresa 12 = borde de despliegue US) | OK |  |  |
| 10 | S 689th Rgt.—lettered D through R; S 116th Rgt.—lettered A through B; 11 armor: north edge (GE, fila A) / south edge (US, fila R) | OK |  |  |
| 8 | S US: any hexes west of the anti-vehicular minefield, excluding map edge hexes; German east; Pillboxes >= 3 hexes from any Fort hex | OK |  |  |
| 8 | 8 B Squadron & attached engineers—Any hexes along the west map edge | OK |  |  |
| 11 | S German: (a) dentro del bucle de la Communication Trench (N11 -> G23 -> N11) y/o (b) a <= 2 hexes de I1 y O2 | OK |  |  |
| 11 | S US Forces: bandas A/747 (A24-A25), 175th (A20-A21), C/747 (A18), 115th (A12-A16), Lt. Shaw (A3-A6) de la imagen | OK |  |  |
| 12 | S I Bn/175th on or north / III Bn on or south of the Aldenhoven-Jülich road, not along a map edge (el camino B1..P24 pertenece a ambas) | OK |  |  |
| 12 | 7 / 9 Reinforcing units—Any map edge hexes of Entry Area B (A1-A4, B1-G1: esquina inferior izquierda) / Entry Area A (R14-R24, Q25, O25, M25: esquina superior derecha) | OK |  |  |
| 13 | B. Axis of Advance: las cuatro esquinas A1, R1, R24, A25 existen; entrada = los dos bordes que llegan a la esquina; salida = esquina opuesta + hexes de borde a <= 6 | OK |  |  |
| 13 | C. Axis of Defense: la esquina de salida US es el centro de la entrada alemana (refuerzos GE por los dos bordes de esa esquina) | OK |  |  |
| 13 | S German Forces: hexes not within two hexes of a map edge (dist al borde >= 2) | OK |  |  |
| 0 | When the game ends, the winner is the side in control of the most objectives (empate: Fate, 9.2) | OK |  |  |
| 1 | At the end of the game, the US wins if they control all five objectives. Any other result is a German win. | OK |  |  |
| 2 | At the end of the game, the Germans win if they control at least three of the five objectives. Any other result is a US win. | OK |  |  |
| 3 | US gana 8 VP por objetivo bajo su control y pierde 8 si revierte (22.3); el Control marker sigue al último que lo ocupó solo | OK |  |  |
| 4 | US gana 8 VP por objetivo bajo su control y pierde 8 si revierte (22.3); el Control marker sigue al último que lo ocupó solo | OK |  |  |
| 5 | US gana 8 VP por objetivo bajo su control y pierde 8 si revierte (22.3); el Control marker sigue al último que lo ocupó solo | OK |  |  |
| 6 | GE gana 6 VP por objetivo bajo su control y pierde 6 si revierte (22.3); el Control marker sigue al último que lo ocupó solo | OK |  |  |
| 11 | US gana 3 VP por objetivo bajo su control y pierde 3 si revierte (22.3); el Control marker sigue al último que lo ocupó solo | OK |  |  |
| 13 | US gana 7 VP por objetivo bajo su control y pierde 7 si revierte (22.3); el Control marker sigue al último que lo ocupó solo | OK |  |  |
| 3 | Elimination VP: GE gana 0 por vehículo, 0 por cañón, 1 por infantería (22.1) | OK |  |  |
| 4 | Elimination VP: GE gana 3 por vehículo, 2 por cañón, 1 por infantería (22.1) | OK |  |  |
| 5 | Elimination VP: GE gana 3 por vehículo, 2 por cañón, 1 por infantería (22.1) | OK |  |  |
| 6 | Elimination VP: US gana 3 por vehículo, 2 por cañón, 1 por infantería (22.1) | OK |  |  |
| 7 | Elimination VP: each side gains 1 VP for each eliminated opposing unit (22.1) | OK |  |  |
| 9 | Elimination VP: GE gana 3 por vehículo, 0 por cañón, 1 por infantería (22.1) | OK |  |  |
| 10 | Elimination VP: GE gana 3 por vehículo, 2 por cañón, 1 por infantería (22.1) | OK |  |  |
| 11 | Elimination VP: GE gana 3 por vehículo, 0 por cañón, 1 por infantería (22.1) | OK |  |  |
| 13 | Elimination VP: GE gana 3 por vehículo, 2 por cañón, 1 por infantería (22.1) | OK |  |  |
| 3 | The German player gains 1 VP for each eliminated US infantry unit: un pelotón con hit que vuelve a recibir impacto cuenta 1 (22.1) y deja 2 escuadras | OK |  |  |
| 7 | Whenever the Time marker advances ... each side gains 1 VP for every objective it controls (VP step tras Sudden Death; cada bando puntúa los suyos) | OK |  |  |
| 7 | ...if the game does not end due to a Sudden Death roll: el paso VP va después del Sudden Death en 21.12 (si termina por SD no se suman) | OK |  |  |
| 8 | The US player wins immediately if at any time a fresh US infantry unit occupies the objective hex. The east portal. (hex L16) | OK |  |  |
| 8 | At the end of the game, the US wins if a fresh US infantry unit occupies one of the ten Fort hexes and no German unit is in that hex. If not, the German player wins. | OK |  |  |
| 9 | If the German player ever has 33 or more VPs, they immediately win the game (3 por vehículo, 1 por infantería) | OK |  |  |
| 9 | At the end of the game, the US player earns VPs for each US unit north of the stream: 9 vehicle platoon, 3 vehicle squad, 3 infantry platoon, 1 infantry squad | OK |  |  |
| 9 | north of the stream: el lado norte es el de la brújula impresa (N a la derecha) donde está Havert; los US empiezan al sur (columna 12) | OK |  |  |
| 10 | The US player gains 3 VPs for each fresh US platoon (1 VP for each fresh US squad) they exit off the south map edge | OK |  |  |
| 13 | US gains 3 VP per fresh platoon (1 per fresh squad) exited off the designated exit map edge area (corner opuesto + hexes de borde a <= 6) | OK |  |  |
| 12 | At game end, the German player wins if there are no fresh US units in any building hex containing an improved road. Any other result is a US victory. | OK |  |  |
| 10 | La partida acaba sólo por Sudden Death (turno 14 en s10, 13 en el resto): 2d10 < número del Turn marker (21.22); gana el mayor VP (21.3), 0 = Fate | OK |  |  |
| 1 | B. Concealed Anti-Tank Gun: durante una orden Move/Assault US, el alemán puede colocar el 8.8cm PaK 43 en un hex de edificio o bosque y hace hasta 3 Op Fire (sin fallo por hindrance, sin Spent) | OK |  |  |
| 12 | B. Concealed AT Guns (s12): el US coloca un 57mm set-aside en edificio/bosque durante una orden Move/Assault alemana (3 cañones, uno por colocación) | OK |  |  |
| 1 | B. (s1): la colocación no se ofrece en una orden que no es Move/Assault enemiga (p. ej. Fire/Rally) ni sin gasto de MP | OK |  |  |
| 5 | B. Hidden Self-Propelled Guns: place the JagdPz IV "into any hex within LOS of a US unit if that LOS crosses a Bocage hexside of the placement hex" | BUG | engine/rules.js:421-423 (concealedPlacements) | Para s5 sólo se exige que el hex tenga ALGÚN lado de bocage (neighbors.some(edgeType==="bocage")) y LOS al actor; no que la LOS cruce ese hexside. Se ofrecen hexes cuyo bocage queda a la espalda. Cambio mínimo: exigir que algún lado de bocage del hex candidato sea cruzado por la línea h->actor (vecino más cercano al punto a 0,55 de arista sobre la línea). |
| 5 | B. "At any time after the first MP of the game has been spent ... may place": el motor sólo ofrece la colocación en las ventanas de Op Fire de una orden Move/Assault US | DOUBT | engine/rules.js:420 (concealedPlacements: P.type === "opFire") | El texto permite colocar el JagdPz IV en cualquier momento tras el primer MP (también en una orden propia o una Advance) y sólo concede los 3 Op Fire si se coloca durante Move/Assault US. Sin ventana abierta no se ofrece. Decisión de diseño pendiente (la lectura estricta añade una acción fuera de turno sin tiradas). |
| 1 | B. (s1/s12) "may place ... into any building or woods hex": el motor además exige LOS al último que gastó MP, a <= 12 hexes y sin enemigos en el hex | DOUBT | engine/rules.js:417-424 | Restringe la libertad de elección que da el libro (la colocación es legal en cualquier hex edificio/bosque; sólo los disparos exigen LOS/alcance). Para no colocar un cañón que no puede disparar basta con no elegirlo; para colocarlo "sin disparar" (p. ej. para emboscar después) no hay opción. Cambio mínimo opcional: ofrecer cualquier hex edificio/bosque. |
| 5 | A. Move to Contact: while no German unit is on the map the US can only perform Move orders and spends no initiative for cube removal and unit activation | OK |  |  |
| 5 | C. No LOS From Observation Post: the US cannot play an asset for an artillery or smoke barrage during turn 9 (los aéreos sí; turno 10 sí) | OK |  |  |
| 2 | B. Hammering the Hill: 8 artillery assets (38-45) apart, 3 random to the German hand, the other 5 back into the deck; the German must begin with three Asset orders in a row | OK |  |  |
| 3 | B. Pre-Registered Fire: el alemán juega Fighter / Fighter Bomber como Heavy Battery; barrage de artillería (sin humo), automáticamente precisa y la carta se retira del juego | OK |  |  |
| 4 | B. Elusive Tank Destroyers: al anunciar un Return Fire US contra un 8.8cm PaK 43, el alemán puede descartar una carta Battery: el Return Fire se cancela sin Iniciativa y puede reubicar el cañón hasta 2 hexes, no más cerca de ninguna unidad US (ejecuta test/scen.test.js, que cubre estas ramas) | OK | test/scen.test.js (s4 B) |  |
| 4 | C. Suppression of Hill 192 Artillery: al anunciar el alemán un Heavy Battery, el US puede jugar un Fighter Bomber como Counterbattery (no contra otras baterías ni en otros escenarios) | OK | test/scen.test.js (s4 C) |  |
| 7 | A. Stunned by the Thunderbolt Attack: todos los alemanes con alcance impreso 1 hasta el fin de la primera orden alemana | OK |  |  |
| 7 | B. Mulligan Cuts the Wire: una vez por partida, descartando una carta Command and Control, elimina un Wire adyacente a una unidad Rifle | OK |  |  |
| 7 | D. Keriolet Farmstead and the Dugouts: si una unidad US Rifle (only) entra en un hex objetivo—haya enemigos o no—el Control marker pasa PERMANENTEMENTE al lado US | OK |  |  |
| 7 | C. Kimbrough Finds the Way In: el Comm Trench marker va a caballo de dos hexes de Comm Trench ADYACENTES NO CONECTADOS; "unconnected" = su hexside no lleva ya trinchera | BUG | engine/scen.js EXT.off s7 C (~l.188-197), SC-7 | La condición `m.edges[n.edge] === "trench"` nunca se cumple con los datos (el arte de trinchera está como tankObstacle), así que se ofrecen pares cuyo hexside compartido YA tiene arte de trinchera (conectados). SC-7 dice "no conectados = la arista compartida no es ese arte". Cambio mínimo: saltar los pares con `m.edges[n.edge] === "tankObstacle"` (además de "trench"). |
| 7 | 7th Company—Any building or communication trench hexes east of the F7-H3 antitank ditch | BUG | engine/zones.js:100-104 (s7) | La zona (35 hexes) toma TODOS los edificios del mapa y todos los hexes junto a cualquier arista tankObstacle: incluye C5 (granja al oeste del foso), la fila F (F3-F7, lado oeste del foso F7-H3) y no distingue foso de trinchera. Cambio mínimo: restringir a hexes al ESTE del foso (fila > F en el tramo F3..F7: fila >= G) y excluir hexes del foso. |
| 7 | Communication Trench hexes (7th Company, 7.C, 42.3: cover 3/6, leg 2, track impassable): el mapa 7 los tiene | BUG | data/terrain/map07.json; TERRAIN_QA2.md §3; SC-7 | El mapa 7 no tiene NINGÚN hex commTrench (0 de 198) aunque el texto de 7th Company y 7.C se refieren a "Communication Trench hexes"; las trincheras (3 trazos marrones interiores) y el foso antitanque (arco F7-H3, etiquetado en la imagen) se codificaron juntos como 33 aristas tankObstacle. Consecuencias: los defensores en la trinchera no tienen cover 3 (6 vs barrage); el movimiento por trinchera no cuesta 1 MP ni ignora Wire (42.31). Cambio mínimo (datos): marcar commTrench los hexes que atraviesan los 3 trazos interiores, dejar como tankObstacle sólo el arco F7-H3 y quitar el fallback de scen.js/zones.js. |
| 7 | Comm Trench marker: 1 marcador asignado a la fuerza US (41.11 "two Comm Trench markers, used only in scenario 7"; el escenario da 1) | OK |  |  |
| 8 | B. Observer Difficulty: las barrages de artillería y humo ALEMANAS restan a la Accuracy el hindrance entre el Command y el Sighting (no las aéreas ni las US) | OK |  |  |
| 8 | F. Anti-Vehicular Minefield: un vehículo que entra en un hex de la línea roja sufre ataque 20 FP AP contra su defensa de FLANCO; el Mack Truck no puede entrar; exención sólo con Combined Arms + doble coste | OK |  |  |
| 8 | F (a)+(b): Combined Arms Movement (vehículo + infantería) y pagar el doble de MP: sin ataque; sin pagar el doble: ataque | OK |  |  |
| 8 | C. Fort Montbarey: hexes del Fuerte = edificios con el cover de un Bunker (8, 11 vs barrage); vehículos no pueden colocarse ni entrar; cañón en el Fuerte no se mueve/avanza/pivota ni dispara a/a través de otro hex del Fuerte | OK |  |  |
| 8 | D. Trenchlines: de dentro de un Entrenchment/Pillbox a otro adyacente cuesta máx. 1 MP y no puede ser blanco de Op Fire; no si entra/sale de un hex del Fuerte | OK |  |  |
| 8 | E. Naval AA Gun Emplacements: los FlaKvierling son estáticos y en cada ataque directo (sólo) se tiran los dados dos veces eligiendo uno | OK |  |  |
| 8 | Obstacle Breach markers—Place across any two tank obstacle hexsides (2 marcadores; los hexsides de la cadena de adoquines, 35) | OK |  |  |
| 8 | G. Inside Crater markers: 12 marcadores en la reserva del escenario (41.12), no más | OK |  |  |
| 9 | B. Bridgehead: mientras un Engineer ocupe un hex con hexside "B", ese hexside es terreno abierto en lugar de arroyo (los demás hexsides de arroyo no cambian) | OK |  |  |
| 9 | B: los 7 hexsides "B" de la imagen del mapa 9 (A4/A5, F4/F5, I5/I6, I6/J5, J5/J6, K6/K7, P9/P10) son hexsides de arroyo | OK |  |  |
| 11 | B. Fields of Fire: mientras GE controla el Haystacks (I1) una Op Fire extra (fila MG de melé) contra la unidad US que actúa en Move/Assault a <= 10 hexes de Röttgen Farm (H0); una por actividad; la Iniciativa se paga normal | OK | test/s11.test.js |  |
| 11 | C. Clear Skies: "If a US artillery or smoke barrage uses a spotter occupying either the Castle (I14) or the Church (K14), add 12 to the accuracy roll" | BUG | engine/rules.js:1054 | El +12 se aplica también a los ataques AÉREOS (Fighter / Fighter Bomber: "aircraft barrages" en Playbook 45.6/45.7, no "artillery barrage"). Probado: Fighter con spotter en I14 -> accuracy bonus 12; en otro hex 0. s8.B ya excluye lo aéreo. Cambio mínimo: `&& !c.air` en la condición de 11.C. |
| 12 | C. Heavy Tanks & Improved Roads: un Tiger no se apila con otro Tiger; Bog Check al cruzar un hexside no cruzado por carretera mejorada | OK |  |  |
| 12 | C: carretera mejorada (gris): 28 hexes de edificio con carretera mejorada; los lados guardados en extra.json son lados de carretera del terreno | OK |  |  |
| 13 | F. Reinforcements: durante 21.12e cada jugador con refuerzos tira 2d10; si < turno puede recibir todos (el alemán tira y decide primero); la tirada se repite cada turno si falla o se declina | OK |  |  |
| 13 | D/E. Deployment: se separa la fuerza en inicio y refuerzos; al menos una Infantry Company en el grupo de refuerzos; los Command se asignan a cada grupo como se desee | OK |  |  |
| 13 | S US Forces ... secretly selects the units entering at start and those entering as reinforcements (D) / "German player ... selects" (E) | BUG | engine/rules.js:1290 publicView | publicView(S, "GE") deja visible la selección secreta del US: S.reinf.US (índices de grupo y nº de Command), las unidades US con loc "future" y reinf=true y los Command "future". Es información oculta por regla (en 1-12 los refuerzos son públicos). Cambio mínimo: en publicView, si S.scenario===13 y S.reinf[opp] aún no "received", enmascarar S.reinf[opp], u.force/u.reinf/key de las unidades future del rival y el recuento de Command future. |
| 60.5 | 60.51 Deploying—During setup each player may deploy [30.21] a number of their allotted platoons up to their side's Available Command markers (do not count reinforcement Command) | BUG | engine/rules.js (genPlacement / H$ deploy); sólo existe deployPlatoon dentro de una orden | Durante la colocación inicial no se ofrece ninguna acción para desplegar (30.21) pelotones en 3 escuadras; el único camino es gastar Iniciativa en una orden. Probado en s3 (GE 2 Command, 10 pelotones): 0 acciones de despliegue en la fase placement. Cambio mínimo: tras colocar un pelotón propio, ofrecer `setupDeploy{unit}` (3 escuadras en el mismo hex/orientación/fort) mientras nº desplegados < Command Available no de refuerzo del bando (60.51). |
| 60.5 | 60.5 / 60.52: Infantry and gun units may set up inside allotted Bunkers, Pillboxes and Entrenchments within stacking limits; Vehicles setting up in buildings or woods begin In Column | OK |  |  |
| 60.5 | 60.5: Starting Command markers begin the game in the Available Command box; reinforcement Command en "future" hasta su turno (60.53) | OK |  |  |
| 60.5 | Hexes de salida del mapa (22.2): sólo salen unidades de escenarios que lo permiten (s10, s13) | OK |  |  |
| 5 | Simulación aleatoria hasta el final sin bloqueos ni excepciones | OK |  |  |
| 8 | Simulación aleatoria hasta el final sin bloqueos ni excepciones | OK |  |  |
| 9 | Simulación aleatoria hasta el final sin bloqueos ni excepciones | OK |  |  |
| 10 | Simulación aleatoria hasta el final sin bloqueos ni excepciones | OK |  |  |
| 12 | Simulación aleatoria hasta el final sin bloqueos ni excepciones | OK |  |  |
| 13 | Simulación aleatoria hasta el final sin bloqueos ni excepciones | OK |  |  |
| 0 | Make sure the vehicles set up with defined front arcs: s0 no tiene fase de colocación, los vehículos reciben facing automático (hacia el enemigo más cercano; el VASSAL trae 1,2,5) | DOUBT | engine/state.js (facing automático) | El libro dice que los vehículos se colocan con arcos definidos pero no da la orientación; el jugador no puede elegirla (M8: motor 2, VASSAL 1). Cambio mínimo opcional: ofrecer pivote libre al empezar. |
| 13 | S German Forces ... not within two hexes of a map edge: dist >= 2 desde el hex de borde | DOUBT | engine/zones.js:129,136 (decidido en "Dudas resueltas") | Lectura aceptada (las dos primeras filas desde el borde se excluyen); ver RULES_DOUBTS. |
| 8 | D. Trenchlines "does not apply if the unit crosses a crest line": el motor usa nivel distinto (SC-4) y no data/crest | DOUBT | engine/scen.js (stepInfo hook s8 D) | Tras A6B-1 las crest lines salen del arte (data/crest); SC-4 sigue comparando `level`. Con hexes del mismo nivel sin cresta intermedia coinciden; no se ha encontrado un caso divergente en el mapa 8. |
| 0 | 60.23 Hit Markers: 80 en la copa (el módulo trae 78) | NO-COMPROBABLE | RULES_DOUBTS "No resolubles" | Sin la plancha de fichas no se puede saber cuáles faltan. |
| 9 | Hex row 12 / posición exacta del arroyo respecto a "north of the stream" en hexes que contienen arroyo en sus bordes | NO-COMPROBABLE | data/terrain/map09.json | Un hex con arroyo en uno de sus lados cuenta como norte si el flood-fill desde A1 lo alcanza sin cruzar hexside de arroyo; no hay regla que lo aclare. |
| 11 | Haystacks (I1) / Röttgen Farm (H0): "within 10 hexes of H0" se mide desde el hex del actor; H0 está fuera de la numeración normal (extremo derecho de la imagen) | NO-COMPROBABLE | data/maps/map11.json | Coordenada H0 comprobada contra la imagen (granja a la derecha del mapa). |
| 7 | Posición exacta de los trazos de trinchera/foso del mapa 7 (arte libre por el interior de los hexes) | NO-COMPROBABLE | data/TERRAIN_QA2.md §3 | Pendiente de confirmación del usuario según el propio QA; ver BUG de datos de s7. |
