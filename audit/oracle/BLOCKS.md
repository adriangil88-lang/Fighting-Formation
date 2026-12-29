# Bloques del oráculo (orden de ejecución; uno a la vez)
| Bloque | Fuente y rango de líneas | Contenido |
|---|---|---|
| R1 | rulebook.txt 1-1150 | 1 tracks, 2 mapas, 3 unidades, 4 command, 5 hit markers, 6 sighting, 7 fortificaciones (marcadores), 8 humo, 9 fate, 10 assets (cartas) |
| R2 | rulebook.txt 1150-1425 | 20 secuencia, 21 tiempo, 22 victoria, 23 LOS/hindrances |
| R3 | rulebook.txt 1425-1800 | 24 terreno, 25 abandonar |
| R4 | rulebook.txt 1798-2157 | 26 barrage, 30 generales/activación, 31 advance, 32 assault |
| R5 | rulebook.txt 2157-2560 | 33 asset, 34 fire (directo, melé, return fire) |
| R6 | rulebook.txt 2556-3357 | 35 move, 36 rally, 37 sniper, 38 support y resto |
| P1 | playbook.txt 1-533 | 41 generales, 42 terreno |
| P2 | playbook.txt 533-919 | 43 fortificaciones, 44 acciones especiales |
| P3 | playbook.txt 919-1390 | 45 assets |
| P4 | playbook.txt 1390-3474 | 50 eventos y resto (incl. 60 setup/refuerzos si aparece) |
| S1 | scenarios.txt 1-1250 | escenarios (setup, VP, reglas especiales, objetivos) |
| S2 | scenarios.txt 1250-2700 | idem |
| S3 | scenarios.txt 2700-3950 | idem |
| S4 | scenarios.txt 3950-4902 | idem (+ notas históricas sin efecto) |
| D | datos | unidades (units.json), terreno, escenarios json vs fuentes; hoja de ayuda |
| L | límites | cerrar `limits.json`: todo NO-COMPROBABLE/DOUBT/decisión de PENDIENTES.md y RULES_DOUBTS.md dentro del oráculo (lectura alternativa + check WEAK) |
| M | consolidación global | `mutants/run_all.js` (resumen de mutantes por bloque), `lib/m_audit.js` + `pendientes_map.json` (limits.json ↔ checks ↔ cláusulas ↔ PENDIENTES/RULES_DOUBTS), `coverage_global.js` (ok por cláusula en las campañas), `test/oracle_M.test.js` |
| F | campaña final | todas las semillas/escenarios/niveles (random, easy, medium, hard), directos, informe final |
| F | campaña final | CERRADO: suite 54/54, mutantes 602/602, campaña 300 partidas 0 violaciones, reports/FINAL.md |
