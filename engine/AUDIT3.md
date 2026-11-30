# AUDIT3 - tercer tercio (reglas 23-final) + Playbook 41-50
Estado: OK = ya conforme y verificado; FIX = corregido en esta auditoría (con test en test/audit3.test.js); DOUBT = decisión en RULES_DOUBTS.md (AU3-n).

| Regla | Estado | Archivo / función |
|---|---|---|
| 23.1-23.2 LOS, obstáculos origen/destino, reciprocidad | OK | los.js |
| 23.3 hindrance, ejemplo 23.32 (rough 2 vs 4; Smoke 5) | OK (test) | los.js, combat.js |
| 24 Terrain Chart (costes, cover, LOS) | OK (test, vs. imagen) | terrain.js, tables.js |
| 24.55/24.56 elevación/crestas | OK (test); depresión=suelo DOUBT | los.js |
| 24.101-24.102 En Columna y apilado | OK (otro agente, C.settleColumn) | core.js |
| 24.8 / 42.1 carretera ignora bocage/arroyo | FIX D1 / DOUBT AU3-1 | terrain.js entryCost, movement.js stepInfo |
| 24 hex con cráteres: tipo Crater prevalece | FIX D6 | hex.js |
| 25 Abandon | OK (test) | rules.js |
| 26 Barrage: tabla (8 filas), Accuracy Grid, 26.21-26.6 | OK (test vs. imagen) | fire.js barrage |
| 26 SR en cualquier hex en LOS del spotter / Piper | FIX D4 / DOUBT AU3-5 | rules.js srAnywhere |
| 33 Assets: recuentos y textos | OK (vs. imágenes) | assets.js |
| 33/45.3 Command and Control: cualquier marcador Command | FIX | rules.js genAsset; ai/ai.js |
| 34.12-34.13 rango, escalera de dados, modificadores | OK (test) | shots.js, combat.js |
| 34.121 auto-miss solo con pivot libre | FIX | shots.js fireOptions |
| 34.15 defensores amigos tiran defensa | FIX D3 | shots.js shotInfo, fire.js assetShot |
| 34 Return Fire / Melé / Op Fire (35.6) | OK (test) | rules.js, fire.js |
| 34 reacciones: todas las cartas/unidades elegibles | FIX | rules.js reactionPlays |
| Melee Table completa | OK (vs. imagen) | fire.js meleeRow/meleeCol |
| 36 Rally / 37 Sniper / 38 Support | OK (revisión) | rules.js, events.js |
| 41.21 WP; Smoke especial ofrece WP al US | FIX | shots.js, rules.js fire |
| 41.22 Piper Cub | OK (test) | rules.js |
| 41.31 Support | OK | rules.js |
| 42 terreno (42.91 ejemplos 24 y 30) | OK (test) | terrain.js |
| 43.5/43.6 Wire/Roadblock: doble coste y salida solo Advance | FIX D2 | terrain.js, movement.js |
| 43 fortificaciones: cover, minas, brecha | OK | fire.js, movement.js |
| 44.1-44.6 acciones especiales | OK (revisión); Smoke usa alcance del ammo DOUBT AU3-4 | rules.js, shots.js |
| 45 assets (Bazooka, Smoke Grenades, Counterbattery...) | OK; Bazooka solo en ventanas de reacción DOUBT AU3-3 | rules.js, assets.js |
| 50 Eventos; Field Promotion solo si el primero compra | FIX D5 | events.js |
