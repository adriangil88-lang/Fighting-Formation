# AUDIT2 — Rulebook, segundo tercio (reglas 20-26) vs. motor

Alcance: Core Rules—Mechanics: 20 Sequence of Play, 21 Game Time, 22 Victory Conditions, 23 LOS, 24 Terrain, 25 Abandoning Guns & Vehicles, 26 Barrage (págs. 11-18). El tercio 1 (Glosario, 1-10) está en AUDIT1.md y el 3º (30-38, órdenes/fuego/rally/Op-Return Fire) en el suyo; aquí sólo se tocan sus enganches.
Tests: `test/audit2.test.js` (cada caso cita la regla; ejemplos numéricos del reglamento incluidos). Dudas/decisiones: RULES_DOUBTS.md (A2-1..A2-5).
Estado: OK = verificado sin cambios; CORR = corregido en esta auditoría; DATO = depende de los datos del mapa. Abreviaturas: R rules.js, C core.js, ST state.js, V victory.js, L los.js, T terrain.js, MV movement.js, SH shots.js, F fire.js, TB tables.js.

| Regla | Estado | Archivo / función | Nota |
|---|---|---|---|
| 20 Sequence of Play (turno = 10 órdenes; Iniciativa = peón en su lado o en el 0 con Fate) | OK | C.initiativeHolder, R.toAct | test 20 |
| 20.1 Order Capability (sin cubo no hay orden; sin límite de órdenes seguidas; se anuncian una a una; "pasar" paga igualmente el cubo) | OK | R.ordersAvailable, giveOrder, endOrder, C.pay | test 20/20.1 (x2) |
| 20.2 Reaction Capability (Return/Op Fire/reacciones de activos en cualquier momento con su requisito) | OK (REF 34.3, 35.6, 45) | R.reactionOptions, openWindow | |
| 21.1/21.11 Turn marker (casilla inicial por escenario) | OK | ST.createState (scn.turn) | |
| 21.12 Advancement (turno acaba al final de la orden que deja 0 cubos) | OK | R.completeOrder -> endTurn | test 21.12 |
| 21.12 orden de pasos a) SD b) Humo c) Sniper d) Regroup e) Refuerzos f) Reseed | OK | R.runTurnEnd (event, start[Let's Go], advance, sd, smoke, sniper, regroup, reinf, reseed, cunning, vp) | test 21.12 (orden por log), 21.12b, 21.12c, 21.12e |
| 21.12a / 21.22 Sudden Death (2d10 < nº del Turn marker; al entrar o pasar la casilla; empate no termina; repetible con Fate) | OK | R.runTurnEnd 'sd' | test 21.22 (1+1, 1+2 terminan; 6+6 y total==turno no; re-roll Fate) |
| 21.12b Smoke depletion (retirar "2", luego 5 -> 2) | OK | R.runTurnEnd 'smoke' | test 21.12/21.12b |
| 21.12c Sniper Activity (cuenta Command activos enemigos, elige uno, 1d10 <= cuenta: el rival elige eliminar o bajar C&C, mín. 0) | OK | R.runTurnEnd 'sniper', H$ sniperTarget/sniperResponse | test 21.12c |
| 21.12d Regroup (Pending -> Available Mission; Tactical activo -> Pending; Mission activo -> Tactical) | OK | R.runTurnEnd 'regroup' | test 21.12 |
| 21.12e Reinforcements (turno nuevo; Command de refuerzo Available/Mission; antes del Reseed) | OK | R.runTurnEnd 'reinf', finishPlacementIfDone | test 21.12e |
| 21.12f Reseed (1d10 por cubo, fila = resultado; Fate repite un solo dado) | OK | R.runTurnEnd 'reseed' | test 21.12 |
| 21.2/21.21 Sudden Death marker | OK | ST.createState (scn.suddenDeath) | |
| 21.3 Game End via SD (más VP; VP 0 -> Fate); Alternate Game End; sin unidades no acaba | OK | V.finalOutcome, V.endGame | test 21.3 / 9.2 |
| 22 / 22.1 Elimination VP (pelotón con hit golpeado de nuevo = eliminado aunque lo sustituyan 2 escuadras) | OK | C.hitUnit/eliminateUnit(byAttack) -> V.onEliminated | test 22.1 |
| 22.2 Exit VP (sólo si lo permite el escenario; Advance/Assault/Move; coste 1 MP; VP al instante; unidad y Command salen del juego; hit marker al cup) | OK | V.exitInfo/onExit, R genMove/genAdvance 'exit' | test 22.2 (VP, fresca, MP, cup) |
| 22.3 Objectives / Control markers (último en ocuparlo SOLO; ocupación mixta o vacía no cambia; inicio por escenario) | OK | V.updateControl, C.cleanup | test 22.3 (x2) |
| 23.1 LOS checks (cuerda entre centros; obstáculo/hindrance en hex origen/destino no cuenta salvo Smoke; recíproca; unidades intermedias no bloquean) | OK | L.hasLOS/trace | test 23.1 (x2, incl. reciprocidad en 14 mapas reales, ~2800 pares) |
| 23.2 Obstacles | OK | L.evalHex | test 23.2/24.4 |
| 23.3/23.31 Hindrances (rough 2, field 3; defecto 1) | OK | L.hasLOS | test 23.31 |
| 23.32 No acumulables (ejemplo 2 rough = 2; con Smoke 5 = 5) | OK | L.hasLOS | test 23.32 (ejemplo literal) |
| 23.33 Smoke hindrances (todo el hex, hexsides y vértices; dentro/fuera/a través; ejemplo con "5" en el hex de la infantería) | OK | L.hasLOS (`touched`), from===to | test 23.33 (ejemplo literal) |
| 24.1 Types & Features (jerarquía, hex = tipo más alto) | OK / DATO | T.TYPE_ORDER; data/terrain | test 24.2-24.9 |
| 24.2 Move Costs (leg/track/wheel por modo; Advance los ignora) | OK | T.entryCost, MV.stepInfo | test 24.2-24.9 (tabla completa del Terrain Chart) |
| 24.3 Cover (no acumulativo; fuego directo, barrage, Rally) | OK | SH.coverFor, F.barrageCover, R.coverOfUnit | test 24.6/24.3 |
| 24.4 LOS por terreno (obstáculo/hindrance/clear) | OK | L.evalHex | test 23.2/24.4 |
| 24.5 Elevation (niveles -1..4) | OK | L, hex data | |
| 24.51/24.511/24.512/24.513 Crestas (LOS sólo al hex cresta inicial; obstáculos de cresta; ejemplos 2->2/3/4, 1 no ve 1 tras 2) | OK | L.evalHex (24.512/24.513) | test 24.5x (ejemplos literales) |
| 24.52 Crests & Obstacles (obstáculo a nivel inferior no bloquea) | OK | L.evalHex | test 24.5x |
| 24.53 Blind Hexes (ejemplos: depresión; nivel 1 sobre edificio nivel 1 salvo primer hex) | OK | L.evalHex | test 24.53 (ejemplos literales) |
| 24.54 Crests & Hindrances (hindrance de nivel inferior no estorba; Smoke siempre) | OK | L.evalHex, hasLOS | test 24.5x |
| 24.55 Uphill Movement (+1 leg, +3 track/wheel por nivel; ejemplos -1->1 oruga +6; edificio nivel 1->2 = 3, bajar 2) | OK | T.entryCost levelUp, MV.stepInfo | test 24.55 (ejemplos + stepInfo real) |
| 24.56 Height Advantage (±2 FP) | OK | L elevation.fpMod, F.resolveDirect (fpElev) | test 24.56 |
| 24.6 Open ground (cover 0, -1 si activada para Move/Assault; no con Combined Arms) | OK | SH.coverFor | test 24.6/24.3 |
| 24.7 Rough (2/2/3, cover 1, hindrance 2) | OK | T.TYPES.rough | test 24.2-24.9 |
| 24.8 Road (1, 1/2, 1/4 sólo a lo largo; cover/LOS del resto del hex; LOS clara a lo largo) | OK / DATO | T.entryCost alongRoad, L.evalHex | test 24.8, 24.2-24.9. DATO: 14 de 2219 lados de carretera no son simétricos entre hexes vecinos (movement exige ambos) |
| 24.9 Building (2, 2*/3*, cover 4, obstáculo) | OK | T.TYPES.building (vehImpassableIfCenter) | test 24.2-24.9 |
| 24.91 Vehicles & Buildings (hexside cubierto de arte prohibido; En Columna siempre en edificio) | CORR | MV.stepInfo, C.settleColumn | Antes los vehículos colocados al desplegar/reforzar/Reserves/hex fijo en edificio o bosque NO quedaban En Columna y se ignoraba el límite de 24.102 al desplegar: ahora `C.settleColumn` en ST.createState, R deploy, EV reserves; deployZone respeta el límite. test 24.91 |
| 24.10 / 24.101 Column Placement (al instante, antes de Op Fire) | CORR | MV.stepInfo -> R.relocate; C.settleColumn | test 24.91 / 24.10 |
| 24.102 Column Effects (1 PL / 3 escuadras siempre, amigo o enemigo; infantería/cañones no cuentan; -1D al disparar en melé, +1D contra; cover positivo = 0) | OK | C.columnLoad, MV.stepInfo, CB.meleeDiceMod, SH.coverFor, F.barrageCover | test 24.91 / 24.10, 24.6/24.3 |
| 24.103 Column Removal (sólo al entrar en hex que no lo exige) | OK | R.relocate (`u.column = info.column`) | test 24.91 / 24.10 |
| 25 Abandon (justo tras activar y tras deploy/muster, antes de actuar; escuadra -> 1 Crew, pelotón -> 3; hit marker al cup; sin VP; Crew sigue activada) | CORR | R.genPrep, H$ abandon | CORR: la Crew de un cañón dentro de una fortificación ahora queda dentro (mismo tamaño). test 25 (x3) |
| 26 Barrage (5 pasos) | OK | F.barrage, R.resolveBarragePlay | tests 26.x |
| 26.1 Spotting (SR en cualquier hex en LOS de un Command en mapa; Light Mortars desde la unidad; SR en hex impasable vale) | CORR | R.srValid/srRelaxed (apply), R.barrageTargets (enumeración) | Antes sólo se aceptaban SR en hexes con enemigos (humo en hex vacío, cubrir 7 hexes con SR desplazado, etc. imposibles). Ahora `apply` acepta cualquier SR con LOS (terreno, sin hindrances) y a 2-24 hexes para Light Mortars; legalActions sigue enumerando sólo hexes con enemigos (A2-1). test 26.1 |
| 26.2 Accuracy (1d20 + modificador; Grid 19+/13-18/7-12/1-6; "1" hacia la fila 1) | OK | F.scatter, TB.ACCURACY | test 26.2 (20 resultados) |
| 26.21 Off-Map | OK | F.barrage | test 26.21 |
| 26.22 Pre-plotted Fire (opcional, antes de la tirada; sólo si se posee Fate) | OK | R.barrageTargets (`preplot`), resolveBarragePlay | test 26.22 |
| 26.23 Smoke Barrages (7 Smoke plenos, termina) | OK | F.barrage | test 26.23 |
| 26.24 Impact Barrages (artillería 7 hexes; aviación = hex ocupado más cercano, empate elige el atacante) | OK | F.barrage, F.airImpactHex | test 26.24/26.6 |
| 26.3 Targeting (columna por unidad: blindado por nombre, resto por moral; "–" = sin posibilidad) | OK | F.barrageCol, TB.BARRAGE | test 26.3-26.5 + Barrage Table (8 filas x 20 columnas comparadas con la imagen del vmod) |
| 26.4 Terrain Modifiers (+cover; fortificaciones sin cover; paréntesis dentro de fortificación; Comm Trench 6; -2 bosque sólo artillería) | OK | F.barrageCover, CB.barrageTarget | test 26.4/4b |
| 26.5 Impact (2d20 < objetivo: nada; >= : fresca hit marker, golpeada eliminada, Sighting revelado, fortificación eliminada) | OK | CB.barrageHit, F.barrage | test 26.3-26.5 (suma == objetivo impacta) |
| 26.6 Bombardment (todas las piezas, amigas y enemigas; excepción: las 2 escuadras de un pelotón eliminado) | OK | F.barrage (piezas precalculadas) | test 26.6 |

Suplementarios (tercio 1, comprobados de nuevo con los textos de 5 y 8): hit markers (Pinned 8/M, Panicked 10/F, F/M, doble impacto, cup de 78), Smoke 5/2.

Datos revisados con imagen: Terrain Chart (FF-29_Terrain.jpg) y Barrage Table + Accuracy Grid (FF-29_Barrage.jpg) coinciden con T.TYPES/HEXSIDE/ELEVATION y TB.BARRAGE/ACCURACY (Light Mortars Morale11 = 24 según Playbook 42.91, la imagen borrador dice 25).
