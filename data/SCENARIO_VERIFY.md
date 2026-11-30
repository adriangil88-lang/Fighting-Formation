# SCENARIO_VERIFY: escenarios 0-13 contra el PDF (2025-11-09)

Fuente: ed075a42-FF-29_Scenarios_2025.pdf (pdftoppm 80 dpi, cada página de situación y de fuerzas vista como imagen: pp. 3-5, 6-7, ..., 28-30). Segunda fuente independiente para la pista de tiempo: posiciones de los marcadores Turn / Sudden Death / Reinforcements del VASSAL (data/scenarios_raw.json; calibración x,y -> turno: fila superior turnos 1-9 con x = 106 + 56.7*(t-1), luego 10 (y~243), 11 (y~320), 12 (y~390), 13 (y~462) y 14-16 hacia la izquierda). Regresión: `node test/scen_verify.test.js`.

## Regla de los círculos (60.53)
"Un círculo con número = refuerzo que entra cuando el marcador de turno entra en ESA casilla de la Time Track". Es un turno ABSOLUTO. Verificado en 13 de 14 escenarios (círculo > turno inicial y marcador VASSAL en la misma casilla). Única excepción: **s11** (inicio 5, círculos 2/3/5/7 imposibles como absolutos): son turnos tras el inicio -> 7/8/8/10/12 (VASSAL: marcadores en 7, 8, 10, 12). Ya corregido antes; ahora el JSON lo deja explícito (`circle` = número impreso, `circleRelativeTo`: 5 sólo en s11; `arrivalTurn` = turno absoluto que usa el motor). El motor (rules.js runTurnEnd 'reinf') compara `f.arrivalTurn === S.turn` tras `S.turn++`, o sea en 21.12e del turno anterior; Command del refuerzo entra en Available (no cuenta para deploy, 60.51).

| Esc. | Inicio/SD | Refuerzos (círculo -> turno) |
|---|---|---|
| 0 | 12/16 | ninguno |
| 1 | 12/16 | Co. B 13, Co. C 14 (US, borde este) |
| 2 | 5/13 | US 7 (borde N), GE 8 (borde S) |
| 3 | 9/13 | US Co. B 10 (Entry B), US Co. C 11 (cualquier verde), GE paras 11 (carretera oeste) |
| 4 | 9/13 | US Co. C 11 (Entry B) |
| 5 | 9/13 | US 10 (Entry B), US armas 10 (cualquier verde), GE 156th 10 y tanques 11 (borde gris) |
| 6, 7, 9 | 9, 8, 9 /13 | ninguno |
| 8 | 5/13 | B Squadron + ingenieros 8 (borde oeste) |
| 10 | 9/14 | US blindados 11 (S), GE Panther 11 (N) |
| 11 | 5/13 | RELATIVOS: 2,3,3,5,7 -> 7,8,8,10,12 |
| 12 | 5/13 | GE 7 (694th + Tigers, Entry B), GE 9 (695th + StuG, Entry A) |
| 13 | 3/13 | los dos "?": tirada 2d10 < turno (13.F), sin turno fijo |

## Verificado por escenario (todo coincide salvo lo listado en "Corregido")
Para CADA escenario: cabecera (Turn/SD, Sniper, Initiative pawn + lado del 0, VP marker o NA, cubos y las R, Command Radius US/GE, Air Support, Asset cards fijas + aleatorias, Fate), recuento exacto de unidades por grupo (también _PL vs escuadra por stats impresos), Command por grupo (disponibles al inicio vs llegan con el refuerzo), Sighting (tipo y nº por regla A), fortificaciones, setup S vs refuerzo, hexes fijos, orden de despliegue, objetivos (nº y Control inicial), condición de victoria + VP, reglas especiales A-F. El motor se compara en `createState` (S.turn, S.suddenDeath, S.init con signo, S.vp/vpOn, S.cmdRadius, matriz de cubos, manos, S.control, unidades/Command/marcadores por loc).
- **s0** 12/16, init GE 1, Sniper/Fate/Aire US, cubos 1-10, cartas US 4,24 / GE 49; 9 US + 8 GE con hexes fijos (A1-A7,B2 / P3,Q4,R3,R4,R7); control A2 US y R4 GE, 7 objetivos (5 sin control); gana quien controle más al final (empate: Fate).
- **s1** init US 4, cubos R x10, Mando 3/3, US 6,16,31+1 / GE 53+1; GE Sighting 10 (6 hidden, 4 false), PaK 43 aparte (regla B); US gana si controla los 5 objetivos (control inicial GE).
- **s2** 5/13, init GE 12, cubos 1,1,1+7R, Fate GE; US 16 + 6 en refuerzo, GE 30 + 10; 18 Sighting (6 wire, 2 mines, 6 hidden, 4 false), 10 Entrenchments US; GE gana con >=3 de 5 objetivos (control inicial US); B: mano GE = 3 cartas de 38-45.
- **s3** 9/13, init US 10, VP 0; +8 US por objetivo (-8 al revertir), GE 1 por infantería US eliminada; control inicial GE; entradas A (R1-R5) y B (N1-Q1) comprobadas sobre la imagen del mapa 3; 3.B Pre-Registered Fire.
- **s4** igual con 3/2/1 de eliminación; Entry A (P1,Q1,R1-R4) y B (R7-R10) comprobadas en el mapa 4; B Elusive TD, C Hill 192.
- **s5** init US 4 (A: Move to Contact), Fate GE; entradas A (A1-H1) y B (I1-Q1), borde gris (J12..R12 + R3..R11); JagdPz IV x3 aparte (B); C: sin barrage en turno 9.
- **s6** init GE 10, Sniper US; objetivos US al inicio, GE +6 por objetivo, US 3/2/1 por eliminación; 4 Wire + 6 hidden + 4 false (US); GE en 3 grupos de borde O/S/E.
- **s7** 8/13, init US 7, cubos 1,1,1,4+6R, Mando US2/GE1, sólo 1 carta aleatoria GE; +1 VP/objetivo en cada avance de turno y +1 por unidad eliminada (ambos); 23 Wire, Pillbox I7, Entrenchments H5, FlaK H5/J5/J6/K6; reglas A-D.
- **s8** 5/13, init US 12; victoria inmediata (infantería fresca en L16) o al final (infantería fresca sola en uno de los 10 hexes del fuerte); 28 Sighting; 8 Pillbox, 12 Entrenchments; Churchills + 2 ingenieros llegan en el 8.
- **s9** init US 8; GE 1/3 VP por eliminación y gana al llegar a 33; al final el US suma 9/3/3/1 por unidad al norte del arroyo; "hex row 12" = hexes con número 12 (el reglamento llama "1 hexrow" a la fila numerada 1).
- **s10** 9/14, US 3 VP/pelotón y 1/escuadra frescos que salen por el borde S; GE 3/2/1; US en filas A-B (norte), GE D-R (A está arriba en map10.json; el US avanza hacia el sur); 20 Sighting + 2 Bunker.
- **s11** ver arriba; 6 objetivos con control GE, VP -12 (GE), US 4 grupos de inicio (14 unidades), 27 en refuerzo, GE 12 ocultos + 8 False + Pz IV H en R21.
- **s12** 5/13, init GE 6; Tigers en O23/O24/P24; refuerzos GE 7 y 9; 22 Sighting + 10 Entrenchments + 3 cañones ocultos; GE gana si no hay unidad US fresca en edificio con carretera mejorada.
- **s13** 3/13, VP 14 lado GE, init US 5; 24 US + 18 GE en pool (división D/E), 8/6 Command, 20 Sighting + 7 Entrenchments, +7 VP por objetivo, salida 3/1; tirada de refuerzos 13.F.

## Corregido en esta pasada
1. **Orden de despliegue (60.5, "de arriba abajo")**: el motor usaba el primer bando que aparece en `forces` (orden de las cajas de FUERZAS), no el de la caja Deployment. Según el PDF despliegan primero los alemanes en s3, s4, s5, s8, s9, s10 y s11 (en s4 el JSON listaba antes el grupo "Objectives" del US; s8-s11 listaban el US primero). Nuevo campo `setupOrder` en los 14 JSON, usado por `createState`/`startPlacement` (engine/state.js).
2. **s2 mano alemana**: "Germany - three random^B" = las 3 cartas de 38-45 de la regla B; el motor robaba además 3 aleatorias (6 cartas). Ahora 3.
3. **Control inicial de objetivos**: s1 (German side), s2 (US side) y s3 (German side) no tenían Control marker inicial en el motor (no cambiaba el resultado, sí el tablero y los eventos de VP). `victory.rules.initialControl` ("GE"|"US") se aplica ahora en `createState` (antes sólo GE).
4. JSON: `circle`/`circleRelativeTo` en todos los refuerzos (s11 explícito).
5. web/src/names.js: el evento `wp` de un marcador Sighting mostraba "undefined" (apareció en ui_coverage con otra partida aleatoria).
6. Tests: scen.test.js (s8 empieza ahora el GE), nuevo scen_verify.test.js (11 bloques).

## Dudas que quedan
- Zonas aproximadas (ver RULES_DOUBTS/AUDIT): carretera Aldenhoven-Jülich (s12), trinchera de s7, campo minado de s8 (leído de la imagen).
- Objetivos de s1, s2, s3, s4, s5, s6, s7, s13: el PDF no los da en texto; coinciden con el contorno rojo de data/terrain y con los Control del VASSAL.
- s13: "?" sin turno fijo (13.F) y PaK 40 con superíndice C (arrastre de s12).
