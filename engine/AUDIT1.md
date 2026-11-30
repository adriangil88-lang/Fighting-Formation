# AUDIT1 — Rulebook, primer tercio (Glosario, 1-10) vs. motor

Alcance: Introducción, Escenarios, Glosario y reglas 1 a 10 (Track Display, Mapas, Unidades, Mando, Hit, Sighting, Fortificaciones, Humo, Fate, Assets). El corte es la regla 10 (la 20 empieza el segundo tercio).
Tests: `test/audit1.test.js` (cada caso cita la regla). Dudas/decisiones: RULES_DOUBTS.md (A1-1..A1-8). Estado: OK = verificado sin cambios; CORR = corregido en esta auditoría; N/A = componente físico sin efecto en el motor; REF = cubierto por otro tercio (se cita dónde).
Abreviaturas de archivo: R rules.js, C core.js, ST state.js, SH shots.js, L los.js, V victory.js, H hex.js, HIT hits.js, TB tables.js, F fate.js.

| Regla | Estado | Archivo / función | Nota |
|---|---|---|---|
| Intro, Scenarios | N/A | ST.createState | los escenarios dan mapas, fuerzas, victoria |
| Glosario: Activate/Active/Inactive | OK | R.toAct, C.initiativeHolder | "inactivo primero" en ventanas Return/Op Fire (pending.side = rival) |
| Glosario: AP/HE/Armor/Morale/Defense | OK | SH.defendersAt, C.hasArmor/hasMorale | test 3.21 |
| Glosario: Adjacent/Enemy/Friendly | OK | C.proximityReveal (mismo hex = adyacente), C.enemiesIn | |
| Glosario: Command Radius / Command | OK | C.cmdStatus | |
| Glosario: Fire Arc | OK | H.arcZone | |
| Glosario: Fresh/Hit/Spent | OK | C.isFresh, u.spent, fire.js 34.33 | |
| Glosario: Hindrance (default 1, no acumulativo, no entra/sale salvo Smoke) | OK | L.hasLOS | test 8.2 |
| Glosario: Melee (unidades de ambos bandos en un hex) | OK | C.inMelee | Sighting/ocultos no cuentan |
| Glosario: Piece/Marker/Unit/Gun/Infantry/Vehicle | OK | C.isInf/isGun/isVeh | test 3.1 (datos de las 86 unidades) |
| Glosario: Range/ROF/Speed/Special Action | OK | units.json, CB.becomesSpent | |
| Glosario: Reaction/Return Fire/Op Fire | REF | R reactionOptions/openWindow | rules 34.3/35.6 |
| 1 Track Display | OK | — | |
| 1.1 Order Matrix (filas/órdenes US/GE, Support, Sniper) | OK | TB.ORDER_MATRIX, TB.SUPPORT_DRAW | contrastado con la imagen ampliada del Track Display (US 10 Division..1 Asset; GE 10 Division, 9 Regiment, 8 Battalion, 7 Sniper, 6 Advance, 5 Assault, 4 Rally, 3 Move, 2 Fire, 1 Asset; US Support 4/3/2, GE 3/2/1) |
| 1.11 Seeding | OK | ST.createState (cubos), R runTurnEnd 'reseed' | 10 cubos; reseed = 10 tiradas 1d10 |
| 1.12 Executing orders (cubo -> orden de su fila o inferior; Used box; pasar paga el cubo) | OK | R.ordersAvailable, giveOrder, endOrder | |
| 1.2/1.21 Initiative track/pawn (coste = fila, tope 20, 0 = Fate) | OK | C.pay/canPay/initiativeHolder | A1-6 |
| 1.22 VP markers (+20/+40/+60) | OK | V.addVP (sin tope) | |
| 1.23 Attack Total marker | N/A | — | |
| 1.3, 1.31 Time Track, Turn/Sudden Death | REF | R runTurnEnd (21.1/21.2) | |
| 1.32 Reinforcement markers | REF | R runTurnEnd 'reinf' (21.12e) | |
| 1.33 Sniper box | OK | S.sniper (inicio por escenario), R 'sniper' step | A1-5 (texto del Track Display GE vs 37) |
| 1.4 Air Support box | OK | S.air | efectos en assets (REF 41-45) |
| 1.5 Available/Pending | OK | C.commandMarkers loc | test 4.4 |
| 1.6 C&C Track (0..4) | OK | S.cmdRadius; Sniper baja a mín. 0 | |
| 2 Maps (id, compass, hexgrid, centro, id de hex) | OK | data/maps, H.loadMap | NOTES.md: geometría validada con .vsav |
| 3.1 Unit types | OK | C.isInf/isGun/isVeh, units.json | test: infantería sin arco; cañón = pie; vehículo = oruga/rueda |
| 3.2/3.21/3.22/3.23/3.24 FP, rango, ROF, velocidad | OK | units.json | anatomía del M10 GMC pelotón y Rifle pel./esc. reproducida exacta (test) |
| 3.25 Defensa (armor/morale, subíndice = flanco) | OK | SH.defenseValue | test frente/flanco, cara activada 22/13 |
| 3.26 Fire arc loose/strict | OK | units.json `arc` | |
| 3.27 Special Actions (unidad fresca) | OK | SH.fireOptions, fire.js specialInvalid, R genFire | test |
| 3.3 Unit sizes | OK | C.isPlatoon | |
| 3.31 Unit Elimination | CORR | C.eliminateUnit | ya OK: 2 escuadras, mismo arco, hit marker a una, Spent en ambas, misma situación (activada, MP, done), no sufren el mismo ataque (defensores precalculados). CORR: la ventana Op/Return Fire abierta (`pending.actor/moved`) y `order.grp.moved` pasan a las escuadras (antes la ventana se cerraba: "misma unidad") (A1-4) |
| 3.32 Stacking | OK | MV.stepInfo (sólo columna 24.102 y fort) | test: 6 unidades + 1 |
| 3.4 Unit facing / fire arcs | OK | H.arcZone | A1-7; REF 31.1/34.13/35.2 |
| 4.1 Available Command (cara Mission) | OK | ST.createState | test 1.5 |
| 4.2 Placing Available Command | CORR | R.apply + R.placeCommandAnywhere | antes sólo hexes en el Radio de alguna unidad; ahora cualquier hex en cualquier ventana de colocación (A1-1). Cara Mission siempre. Flip de Mission->Tactical al fin de turno: test |
| 4.3/4.31 Active Command / Radius | OK | C.cmdStatus | test: radio 3 (≤3 sí, 4 no), incluye su hex, ignora enemigos, Mission > Tactical, C&C 0 |
| 4.32 Command Benefits (0/1/2 de Iniciativa; activar y Return/Op Fire) | OK | C.activationCost | |
| 4.33 Command Marker Movement | CORR | R genMove/genAdvance/`exit` (carrySets) | subconjuntos de marcadores, también en movimiento combinado y salida del mapa (A1-3); salir con la unidad retira el Command que se lleve |
| 4.34 Removal (voluntaria nunca; captura inmediata) | OK | C.commandCapture (cleanup tras cada acción) | test: sólo si enemigo y ninguna unidad amiga |
| 4.35 Command as markers | OK | SH.defendersAt (no son defensores) | |
| 4.4 Pending Command | OK | R runTurnEnd 'regroup' | test: orden exacto de 21.12d |
| 5 Hit markers (copa, 78) | OK | HIT (distribución del módulo VASSAL: RULES_DOUBTS 15) | |
| 5.1 Placement (tanque/soldado, sólo unidad fresca) | OK | C.hitUnit, HIT.face | |
| 5.2 Effects (F / M, doble impacto elimina) | OK | C.cannotFire/cannotMove; R.canActivate, genFire, genMove, reactionOptions; SH.shotInfo (pivot) | test: Pinned(8,M), Panicked(10,F), Broken F+M, Shaken ninguno; M impide hasta pivotar para disparar |
| 5.3 Removal (eliminar/abandonar/salir/rally -> copa) | OK | C.removeHitMarker en eliminateUnit/abandon/exit/rally | test |
| 6 Sighting | OK | C.revealSighting | |
| 6.1 Placement | OK | ST.createState, R genPlacement | |
| 6.2 Presence (moral 13, sólo HE y barrage) | OK | SH.shotInfo, fire.js | test |
| 6.3 Revealing (voluntario; impacto; enemigo en hex o adyacente) | OK | events.js revealSighting, fire.js, C.proximityReveal | test: dist 0/1 sí, 2 no, unidad propia no, impacto sí/fallo no |
| 6.4 Contents (False/harmful/Hidden; impasable -> eliminar) | OK | C.revealSighting | ruedas en Wire/Roadblock (43.5/43.6); test |
| 6.5/6.51 Hidden/Hiding | OK | R `hide`/`hideFort`, C.revealSighting | |
| 6.52 Placing Hidden Forces (fresco, orientación libre, no sufre el ataque) | CORR | C.revealSighting (flag `rf`), R `faceRevealed` | orientación libre vía acción opcional (A1-2); antes sólo hacia el enemigo más cercano |
| 7 Fortification markers | OK | core FORT_TYPES/HARMFUL, terrain.js | beneficiosas = hex; perjudiciales sólo tras Sighting o puestas por escenario |
| 8.1 Placement (5) | OK | fire.js addSmoke/placeSmoke, R smokePlace | |
| 8.2 Effects (5/2 en/desde/dentro/a través, hexsides, no acumulativo) | OK | L.hasLOS, fire.js melee (smoke en el mismo hex) | test |
| 8.3 Removal | OK | R runTurnEnd 'smoke' | |
| 9 Fate card (no es de la mano; la posee un bando) | OK | S.fate | |
| 9.1 Re-roll (ilimitado, sólo la última tirada; resiembra = 1 dado) | OK | F, R.apply fateReroll | test encadenado y de resiembra; A1-8 |
| 9.2 Tie game | OK | V.finalOutcome | |
| 10 Asset cards (Orden/Reacción/Enabler, mazo agotado -> barajar) | OK | R.drawCards/discardCard/genAsset | enabler encima de descartes; reshuffle |
| 10a Order (sólo con orden Asset) | OK | R.genAsset | |
| 10b Reaction (cualquiera, inactivo primero) | REF | R openWindow/genPending | cada carta: Playbook 41-45 |
| 10c Enabler | OK | R.payEnabler/pickDiscard | |

## Desviaciones corregidas
1. 4.2: `placeCommand` limitado a hexes cercanos a unidades propias -> acepta cualquier hex.
2. 4.33: el Command sólo acompañaba "todo o nada", no en movimiento combinado ni al salir del mapa -> subconjuntos y `exit.carry`.
3. 3.31: Op Fire se cortaba al eliminarse el pelotón que se movió -> la ventana sigue con sus escuadras.
4. 6.52: orientación de piezas reveladas fija -> acción opcional `faceRevealed`.
(UI: names.js recibe la etiqueta de `faceRevealed`; la IA la ignora.)
