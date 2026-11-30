> Registro histórico: los BUG de este fichero ya están corregidos. Estado vigente en engine/PENDIENTES.md.

# AUDIT6-F: escenarios 0-13 (Playbook 46-60) y Rulebook 21/22

Test: `node test/audit6_F.test.js` (exit 0; `--md` imprime las filas). Resultado: 128 OK, 8 BUG, 4 DOUBT, 0 FAIL.
Los OK son comprobaciones ejecutables (turno, Sudden Death, VP, manos, fuerzas y refuerzos por escenario, flags de reglas especiales, simulación aleatoria sin bloqueos). Los BUG/DOUBT marcados "manual" salen de análisis con las imágenes del PDF de escenarios y no tienen aserción ejecutable (el test los registra como `known`).

## BUG con demostración ejecutable
- **s3.B Pre-Registered Fire**: engine/rules.js:613-622. Con `S.air='US'` el GE solo recibe `airFlip` en las cartas con barrage aéreo; el fuego preregistrado no se ofrece. Cambio mínimo: no filtrar por `S.air` cuando `S.special.preRegistered===side`.

## BUG / riesgo de análisis manual (orientación de mapas y datos)
Los mapas 0,1,3,4,5,6,7,9 tienen el compás con N a la derecha y el motor asume imagen-arriba = N (engine/zones.js:5). Afecta a bordes de entrada y zonas:
- s9 US mapEdge S y northOfStream (zones.js:38, victory.js:131; s9.json forces[0-2]).
- s1 refuerzos GE borde E (s1.json forces[3,4]); s3 roadHexes borde W (s3.json forces[4]); s6 threeGroupsMapEdges W,S,E (s6.json forces[2]); s7 zona 7th Company (scen.js).
- s12 Special C: carretera mejorada aproximada (victory.js:126, extra.js improved12); datos de extra.json con huecos.
- s12 límite 12 en Inside Crater: no comprobado en ejecución.
Cambio propuesto: contrastar cada borde con la hoja y corregir los datos (no el motor) o parametrizar la orientación por mapa.

## DOUBT
- s11 áreas de entrada por unidad (27 refuerzos US).
- s13 distancia 2 hexes al borde (zones.js:129,136).
- s7 Regla D solo Rifle.
- Marcadores de impacto iniciales 78 vs 80.

## Tabla
| Escenario | Elemento | Estado | Test o fichero:línea | Detalle |
|---|---|---|---|---|
| 0 | Duración / turno máx. | OK |  |  |
| 0 | Sudden Death desde turno | OK |  |  |
| 0 | VP activos | OK |  |  |
| 0 | Mano inicial US/GE | OK |  |  |
| 0 | Fuerza US en mapa/pendiente (+aside) | OK |  |  |
| 0 | Refuerzos US (future) | OK |  |  |
| 0 | Fuerza GE en mapa/pendiente (+aside) | OK |  |  |
| 0 | Refuerzos GE (future) | OK |  |  |
| 1 | Duración / turno máx. | OK |  |  |
| 1 | Sudden Death desde turno | OK |  |  |
| 1 | VP activos | OK |  |  |
| 1 | Mano inicial US/GE | OK |  |  |
| 1 | Fuerza US en mapa/pendiente (+aside) | OK |  |  |
| 1 | Refuerzos US (future) | OK |  |  |
| 1 | Fuerza GE en mapa/pendiente (+aside) | OK |  |  |
| 1 | Refuerzos GE (future) | OK |  |  |
| 2 | Duración / turno máx. | OK |  |  |
| 2 | Sudden Death desde turno | OK |  |  |
| 2 | VP activos | OK |  |  |
| 2 | Mano inicial US/GE | OK |  |  |
| 2 | Fuerza US en mapa/pendiente (+aside) | OK |  |  |
| 2 | Refuerzos US (future) | OK |  |  |
| 2 | Fuerza GE en mapa/pendiente (+aside) | OK |  |  |
| 2 | Refuerzos GE (future) | OK |  |  |
| 3 | Duración / turno máx. | OK |  |  |
| 3 | Sudden Death desde turno | OK |  |  |
| 3 | VP activos | OK |  |  |
| 3 | Mano inicial US/GE | OK |  |  |
| 3 | Fuerza US en mapa/pendiente (+aside) | OK |  |  |
| 3 | Refuerzos US (future) | OK |  |  |
| 3 | Fuerza GE en mapa/pendiente (+aside) | OK |  |  |
| 3 | Refuerzos GE (future) | OK |  |  |
| 4 | Duración / turno máx. | OK |  |  |
| 4 | Sudden Death desde turno | OK |  |  |
| 4 | VP activos | OK |  |  |
| 4 | Mano inicial US/GE | OK |  |  |
| 4 | Fuerza US en mapa/pendiente (+aside) | OK |  |  |
| 4 | Refuerzos US (future) | OK |  |  |
| 4 | Fuerza GE en mapa/pendiente (+aside) | OK |  |  |
| 4 | Refuerzos GE (future) | OK |  |  |
| 5 | Duración / turno máx. | OK |  |  |
| 5 | Sudden Death desde turno | OK |  |  |
| 5 | VP activos | OK |  |  |
| 5 | Mano inicial US/GE | OK |  |  |
| 5 | Fuerza US en mapa/pendiente (+aside) | OK |  |  |
| 5 | Refuerzos US (future) | OK |  |  |
| 5 | Fuerza GE en mapa/pendiente (+aside) | OK |  |  |
| 5 | Refuerzos GE (future) | OK |  |  |
| 6 | Duración / turno máx. | OK |  |  |
| 6 | Sudden Death desde turno | OK |  |  |
| 6 | VP activos | OK |  |  |
| 6 | Mano inicial US/GE | OK |  |  |
| 6 | Fuerza US en mapa/pendiente (+aside) | OK |  |  |
| 6 | Refuerzos US (future) | OK |  |  |
| 6 | Fuerza GE en mapa/pendiente (+aside) | OK |  |  |
| 6 | Refuerzos GE (future) | OK |  |  |
| 7 | Duración / turno máx. | OK |  |  |
| 7 | Sudden Death desde turno | OK |  |  |
| 7 | VP activos | OK |  |  |
| 7 | Mano inicial US/GE | OK |  |  |
| 7 | Fuerza US en mapa/pendiente (+aside) | OK |  |  |
| 7 | Refuerzos US (future) | OK |  |  |
| 7 | Fuerza GE en mapa/pendiente (+aside) | OK |  |  |
| 7 | Refuerzos GE (future) | OK |  |  |
| 8 | Duración / turno máx. | OK |  |  |
| 8 | Sudden Death desde turno | OK |  |  |
| 8 | VP activos | OK |  |  |
| 8 | Mano inicial US/GE | OK |  |  |
| 8 | Fuerza US en mapa/pendiente (+aside) | OK |  |  |
| 8 | Refuerzos US (future) | OK |  |  |
| 8 | Fuerza GE en mapa/pendiente (+aside) | OK |  |  |
| 8 | Refuerzos GE (future) | OK |  |  |
| 9 | Duración / turno máx. | OK |  |  |
| 9 | Sudden Death desde turno | OK |  |  |
| 9 | VP activos | OK |  |  |
| 9 | Mano inicial US/GE | OK |  |  |
| 9 | Fuerza US en mapa/pendiente (+aside) | OK |  |  |
| 9 | Refuerzos US (future) | OK |  |  |
| 9 | Fuerza GE en mapa/pendiente (+aside) | OK |  |  |
| 9 | Refuerzos GE (future) | OK |  |  |
| 10 | Duración / turno máx. | OK |  |  |
| 10 | Sudden Death desde turno | OK |  |  |
| 10 | VP activos | OK |  |  |
| 10 | Mano inicial US/GE | OK |  |  |
| 10 | Fuerza US en mapa/pendiente (+aside) | OK |  |  |
| 10 | Refuerzos US (future) | OK |  |  |
| 10 | Fuerza GE en mapa/pendiente (+aside) | OK |  |  |
| 10 | Refuerzos GE (future) | OK |  |  |
| 11 | Duración / turno máx. | OK |  |  |
| 11 | Sudden Death desde turno | OK |  |  |
| 11 | VP activos | OK |  |  |
| 11 | Mano inicial US/GE | OK |  |  |
| 11 | Fuerza US en mapa/pendiente (+aside) | OK |  |  |
| 11 | Refuerzos US (future) | OK |  |  |
| 11 | Fuerza GE en mapa/pendiente (+aside) | OK |  |  |
| 11 | Refuerzos GE (future) | OK |  |  |
| 12 | Duración / turno máx. | OK |  |  |
| 12 | Sudden Death desde turno | OK |  |  |
| 12 | VP activos | OK |  |  |
| 12 | Mano inicial US/GE | OK |  |  |
| 12 | Fuerza US en mapa/pendiente (+aside) | OK |  |  |
| 12 | Refuerzos US (future) | OK |  |  |
| 12 | Fuerza GE en mapa/pendiente (+aside) | OK |  |  |
| 12 | Refuerzos GE (future) | OK |  |  |
| 13 | Duración / turno máx. | OK |  |  |
| 13 | Sudden Death desde turno | OK |  |  |
| 13 | VP activos | OK |  |  |
| 13 | Mano inicial US/GE | OK |  |  |
| 13 | Fuerza US en mapa/pendiente (+aside) | OK |  |  |
| 13 | Refuerzos US (future) | OK |  |  |
| 13 | Fuerza GE en mapa/pendiente (+aside) | OK |  |  |
| 13 | Refuerzos GE (future) | OK |  |  |
| 1 | Concealed (1.B) | OK |  |  |
| 2 | Forced Asset GE x3 (2.B) | OK |  |  |
| 3 | Pre-Registered Fire GE (3.B) | OK |  |  |
| 4 | Control inicial GE | OK |  |  |
| 5 | Move to Contact + sin barrage US T9 + concealed | OK |  |  |
| 6 | Control inicial US | OK |  |  |
| 7 | Reglas A y D activas, control GE | OK |  |  |
| 8 | Reglas s8 | OK |  |  |
| 9 | Regla B (bridgehead) | OK |  |  |
| 12 | Concealed + Special C | OK |  |  |
| 13 | Reinforcement roll | OK |  |  |
| 13 | Pools US 24 (8 Command) / GE 18 (6 Command) | OK |  |  |
| 0 | Simulación aleatoria termina (2 semillas) | OK |  |  |
| 3 | Simulación aleatoria termina (2 semillas) | OK |  |  |
| 7 | Simulación aleatoria termina (2 semillas) | OK |  |  |
| 11 | Simulación aleatoria termina (2 semillas) | OK |  |  |
| 3 | Pre-Registered Fire (3.B): Air GE-ausente oculta el fuego preregistrado | BUG | engine/rules.js:613-622 | genAsset: si S.air!==side solo ofrece airFlip para cartas con c.air; el Pre-Registered Fire (3.B) del GE no se ofrece cuando el Air lo tiene US. Cambio mínimo: no aplicar el filtro air a S.special.preRegistered===side. |
| 9 | Zona de despliegue US / northOfStream por orientación | BUG | engine/zones.js:38-43; engine/victory.js:131 | El mapa 9 se trata con semilla A1 como "norte" (orientación inferida del compás: N a la derecha); data/scenarios/s9.json forces[0-2] usan mapEdge S. Ambos dependen de la orientación y deben contrastarse con la hoja del escenario; riesgo de invertir norte/sur. |
| 12 | Special Rule C: "building con carretera mejorada" aproximado | BUG | engine/victory.js:126; engine/extra.js improved12 | La victoria usa terrain.road // improvedHex12; el overlay de extra.json sobre el mapa 12 deja huecos (hexes de carretera gris sin marcar) y admite edificios con carretera normal. Cambio: completar data/extra.json improved con los hexes del mapa y usar solo improvedHex12. |
| 1 | Refuerzos GE: borde de entrada E | BUG | data/scenarios/s1.json forces[3,4] (zone mapEdge E); engine/zones.js:67 | Con el compás del mapa (N a la derecha) el borde "E" de imagen puede no ser el E del Playbook. Verificar contra la hoja. |
| 3 | Refuerzos: roadHexes borde W | BUG | data/scenarios/s3.json forces[4]; engine/zones.js:73 | Mismo problema de orientación en el borde de entrada por carretera. |
| 6 | Refuerzos GE: threeGroupsMapEdges W,S,E | BUG | data/scenarios/s6.json forces[2]; engine/zones.js:78 | Bordes W,S,E dependen de la orientación del mapa (compás). |
| 7 | Zona 7th Company (7.C) | BUG | engine/scen.js (s7 B/C) | Zona de despliegue derivada de orientación de imagen; contrastar con la hoja. |
| 12 | Inside Crater: límite de 12 | BUG | engine/rules.js (placement s12) | Revisión manual: el límite de unidades en cráter no se aplica en el despliegue. |
| 11 | Áreas de entrada por unidad de refuerzo | DOUBT | data/scenarios/s11.json | Las 27 unidades futuras US tienen zonas por unidad; no pude contrastar todas con imagen. |
| 13 | Distancia de 2 hexes al borde (threeGroups g.dist[l] >= 2) | DOUBT | engine/zones.js:129,136 | Interpretación de "two hexes from the edge". |
| 7 | Regla D solo Rifle | DOUBT | engine/scen.js (s7D) | El texto parece limitar a infantería de fusil; no confirmado. |
| 0 | Marcadores de impacto iniciales 78 vs 80 | DOUBT | data/scenarios/*.json | Totales de hit markers dependen del componente; no cuadran con el contador del Playbook. |
