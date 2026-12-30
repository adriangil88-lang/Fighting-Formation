# Progreso del oráculo G (ronda G, tercera auditoría)
Directorio independiente `audit/oracle_g/` (arnés propio `harness_g.js`; no importa checks de `audit/oracle`). Todo lo esperado se calcula desde el texto/imágenes (tablas leídas de FF-29_Terrain/Barrage/Melee/HitMarkers/Track del vmod).
## Hecho
- lib: `g_core.js` (geometría desde píxeles, tablas), `g_state.js`, `g_map.js` (mapeo unidad→fila/columna melé/barrage).
- checks: GF (fuego directo 34.1-34.3/35.6), GO (órdenes/iniciativa/turno/SD), GM (movimiento 24/35), GR (rally/melé/minas), GB (barrage/precisión), GV (VP/control/ganador), GA (ofertas), GC (mando/sniper/regroup).
- directed: GP (zonas de despliegue), GL (límites; ver `limits_g.json`).
## Pendiente / siguiente
Ver `reports/FINAL.md` al final; si falta, retomar por: campañas (`campaign` en reports), mutantes (`mutants/`), limits_g.json, test/oracle_G.test.js.
