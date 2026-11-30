> Registro histórico: los BUG de este fichero ya están corregidos. Estado vigente en engine/PENDIENTES.md.

# AUDIT6_C — Rulebook 9, 10, 26, 33, 38; Playbook 42.9, 43, 44, 45 (auditor independiente)

Método: texto del libro + imágenes (FF-29_Barrage.jpg del vmod, Terrain Chart, Track Display, Player Aid, las 54 cartas `US29_cardNN.jpg`) contra el código. Tests: `node test/audit6_C.test.js` (86 casos, exit 0; los BUG/DOUBT están en el array `known`).
Estados: OK / BUG / DOUBT / NO-COMPROBABLE / SOLO-UI.

## BUGs
| Id | Regla | Fallo | Código | Cambio mínimo |
|---|---|---|---|---|
| B1b/B2 | 26.3 columna "StuG / JgdPz / Hetzer" | `GE_JagdPz_IV` cae en la columna PzIII/PzIV (Fighter 26 en vez de 29; Fighter Bomber 17 en vez de 18) | engine/fire.js:86 (`/Pz_IV\|PzIII/` va antes que `/Stug\|JagdPz/` y "JagdPz_IV" contiene "Pz_IV") | comprobar `/Stug\|JagdPz/` antes que `/Pz_IV\|PzIII/` |
| B1c | Melee Table (fuera de mis capítulos, mismo origen) | `meleeRow(JagdPz_IV)`='PzIV' (debe ser 'JgdPzIV') y `meleeCol`='PzIV' (debe ser 'StuG') | engine/fire.js:40 y :69 | mover la comprobación `/JagdPz/` antes de `/Pz_IV/` |

## DOUBTs
| Id | Regla | Detalle | Código |
|---|---|---|---|
| T1b | 42.91 vs Barrage Table | Light Mortars Morale11: Playbook (ejemplo) 24, imagen 25. El motor usa 24 (decisión ya documentada). El resto de la fila coincide con la imagen. | tables.js |
| F5 | 9.1 | El libro permite repetir CUALQUIER tirada antes de implementar su resultado; el motor atómico sólo repite la última de la acción (en un barrage no se puede repetir la precisión una vez hechas las tiradas de impacto). Documentado (RULES_DOUBTS 28/A1-8). Propuesta: barrage en dos pasos con ventana Fate tras la precisión. | rules.js:1215-1229, fate.js |
| C10c | 45.2/45.13/45.14 "Play during any order" | El cohete AP en ventanas Op/Return Fire sólo se ofrece contra el hex del actor (A5-2/AU3-3); el libro lo permite en cualquier momento de cualquier orden y contra cualquier blindado en alcance. | rules.js:377 |
| S2c | 38/9.1 | Reshuffle perezoso (al necesitar carta con mazo vacío) vs "inmediatamente al agotarse": sólo difiere si se descartan cartas entre el agotamiento y el siguiente robo. | rules.js:47-52 |
| – | 26.2 | Orientación del "1": E (mapas 0,1,3-7,9-11) / W (2,8,12,13) por la numeración de etiquetas; plausible pero no explícito en el texto (RULES_DOUBTS 6). | fire.js rowDir |
| – | 26.3 | Moral < 9 (Conscripts 8) -> columna 9; AA Jeep (sin blindaje, moral 9) usa Morale9 en barrage pero 'M5' en melé; Wespe -> Nashorn/Marder. Asunciones no cubiertas por el libro. | fire.js barrageCol |
| – | 10 b) | Orden de reacciones simultáneas (inactivo primero): NO-COMPROBABLE en el modelo por ventanas. | – |

## Tabla de comprobaciones
| Regla/carta | Comportamiento | Estado | Test | Detalle |
|---|---|---|---|---|
| Barrage Table | 8 filas x 20 columnas == imagen | OK | T1 | salvo T1b |
| 26.2 Accuracy Grid | 1-6 a 3, 7-12 a 2, 13-18 a 1, 19+ centro, horario | OK | T2, B17, B18 | tope 20, fuera del mapa termina (B8) |
| 26.1 Spotting | Command amigo con LOS; sin Command no hay acción; Light Mortars desde unidad | OK | C7, C6, B19 | SR cualquier hex en apply (A2-1) |
| 26.3 columnas | blindados por nombre, resto por moral | BUG (JagdPz) | B1, B1b, B2 | resto OK |
| 26.3 "–" | Fighter/Light Mortars no dañan fortificaciones | OK | B3 | |
| 26.4 cover | terreno 4/2/1/0, Comm Trench 6, fort paréntesis 11/8/6, fort sin cover, columna 0 | OK | B13, B14, B6, T5 | |
| 42.91 Air bursts | -2 sólo artillería, también con Pillbox; aviación no | OK | B5 (+fire.test TC-3) | |
| 26.5 Impact | <tn nada, >=tn golpe, hit->elimina, Sighting, fort | OK | B4, B15 | |
| 26.6 Bombardment | 7 hexes, amigos y enemigos, excepción pelotón eliminado | OK | B7, B16 | |
| 26.21/26.22/26.23/26.24 | off-map, pre-plot (+6/+12, cede Fate), humo 7 hexes, aéreo 1 hex ocupado | OK | B8, B12, B9, B11, B21, B20 | |
| 41.21 WP | 2 + ataque HE FP 11 sin cover; GE no | OK | B10, C9b | |
| 8.2/8.3 humo | 5/2; fin de turno quita 2 y debilita 5 | OK | C9c | |
| 9.1 Fate | repetir, ceder, ilimitado, sólo poseedor; reseed un dado | OK | F1, F2 | F5 DOUBT |
| 9.2 / initiative 0 | empate por Fate; Fate decide con peón en 0 | OK | F3, F4 | |
| 10 / 33 | un activo por orden Asset, boca arriba en descartes, orden perdida sin cartas, reacciones no son órdenes, enabler al descarte | OK | S3, S4, S5, S6 | |
| 38 / 41.31 | Support 4/3/2 y 3/2/1; matriz de órdenes == Track Display | OK | S1, T4 | |
| 38 reshuffle | descarte barajado, eliminadas no vuelven, mazos vacíos | OK / DOUBT | S2, S2b, S2c | |
| Mazos | US 34 + GE 20 = 54; recuentos por tipo; humo por carta; +6/+12; scenario cards | OK | T3, T3b, T3c, B22 | manos iniciales de s0-s13 == sc_compact |
| 45.1 Let's Go | reacción al avanzar el Time marker, sólo infantería, hit al cup | OK | C8 | |
| 45.2/45.13/45.14 | FP 17/41/33, alcance 1-2 / 1, +1D adyacente, +1D HE vs edificio/fort, sin melé/hit | OK | C10, C10b | |
| 45.13 Ubiquitous | recuperar con Fate entre órdenes | OK | C11 | |
| 45.3 C&C | voltear cualquier Command en mapa; sólo en mapa | OK | C3, C3b | |
| 45.4 Counterbattery | cancela Battery (no Light Mortars/aviones), carta eliminada, Fate no se cede | OK | C1, C1b, C1c, C1d, B23 | |
| 45.5 Demolitions | misma hex / adyacente si Engineer, Fate devuelve carta, fresca, ocupantes | OK | C2, C2b, C2c | |
| 45.6/45.7 Fighter/FB | flip Air Support o 2 barrages; GE | OK | C4, C4b | |
| 41.22 Piper Cub | cualquier hex, sólo US con Air Support, sólo Battery | OK | C5 | |
| 45.10 Light Mortars | SR 2-24, unidad fresca no en melé, +12 | OK | C6, B12 | |
| 45.8/45.9/45.11/45.12/45.16 | fila por carta, humo/preplot | OK | B22, B20, B12 | |
| 45.15 Smoke Grenades | 1d10, en/junto a unidades frescas activadas, depleta al final, WP US | OK | C9, C9b | |
| 44.1 APCR | +9-alcance, AP, <=8, fresca | OK | P1, P1b | |
| 44.3 HEAT | +8, sólo AP | OK | P2 | |
| 44.4 LMG | +1 alcance, cesión de Fate | OK | P3, P3b | |
| 44.5 Smoke | sin defensa, falla por hindrance, no Op/Return, WP | OK | P4, P7 | |
| 44.2 Flamethrower | hit/eliminar/revelar, activo al anunciar | OK | P5, P5b, P8 | |
| 44.6 Unhook | 6 MP, tamaño, facing opuesto, activado | OK | P6, P6b | |
| 43.1/43.2/43.4 | stacking, entrada/salida, -1D melé | OK | X1, X1b, X2 | |
| 43.3 Mines | fila Mines, hindrance ignorado, ambos bandos; tabla | OK | X3, X3b | |
| 43.5/43.6, 42.9 movimiento | Roadblock/Wire/Woods | OK (audit5) | – | no repetido |
