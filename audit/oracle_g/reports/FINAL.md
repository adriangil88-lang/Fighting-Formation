# Ronda G — informe final (oráculo independiente `audit/oracle_g/`)

## Fallos reales del motor corregidos (3, cada uno con test de regresión en `test/oracle_G.test.js`)
1. **24.102 apilamiento En Columna**: un grupo (pelotón + escuadra) podía entrar en un hex con carga 4 > 3 (la 2.ª unidad quedaba con `mp` NaN). `engine/rules.js` (`genMove`) cuenta ahora la carga de todo el grupo.
2. **Escenario 5, VP por eliminación**: el motor daba 2 VP por cañón US eliminado; el texto dice «3 VPs per vehicle and 1 VP per infantry». `engine/victory.js` CFG[5].gun = 0 (tests `audit7_J` y `scen_verify` tenían la cifra copiada del motor; corregidos).
3. **Escenario 9, puntos al norte del arroyo**: los cañones puntuaban como infantería; el texto sólo cita vehículo/infantería (y en eliminaciones gun = 0). Ahora 0.

## Falsos positivos de G encontrados y resueltos (resumen)
Bloqueo de control 7.D; matriz en el paso de reseed; precisión preregistrada con contrabatería pendiente; instantánea de regroup; coste trinchera 8.D; fallback 5.A; Command Confusion init 0; premio pendiente del sc7 tras Fate; minefield 8.F; sin cobertura de cráter para rally; `loc` de humo; humo exento con noMiss; desempate con `next.fate`; smokeBlown; Smoke Grenades 45.15 (5→2 y retirada en el mismo paso); humo reforzado a 5 en el mismo paso del fin de turno; Fort 8.C (cover Bunker 8) en fortificaciones; carga En Columna sólo si aumenta (estados `--fuzz`); activación de pelotón con hit marker (30.21); minas al salir de fortificación (lectura ambigua, GR.43.3-c acepta ambos tamaños).

## Oráculo G
- Módulos GA GB GC GF GL GM GO GR GV GX + dirigidos GT (tablas: 422 comprobaciones), GD (duelos/movimiento/melé/minas/iniciativa/velocidad 0), GP (zonas), GV (control, eliminación, salida, SD, sc8/9/12, área de salida exacta).
- Nuevos checks de esta ronda sobre límites: cotas LOS, 8.B, 8.F, 12.C, 13.F, melé/minas, 45.15, 26.23, 8.3-c/d, 30.1 (frontera ±20), 22.2 área de salida, sc8/9/12 victoria final.
- `limits_g.json`: 142 entradas = 16 previa, 23 cerrada, 24 parcial, 79 límite. Los 79+24 restantes viven dentro del oráculo (`GL` emite `LIM.<id>-WEAK` con motivo y valida que los checks enlazados existen). Son arte/imagen sin dato fiable, lecturas ambiguas del texto o interfaz.
- Documentado y sin cerrar: mutante GL «inmovilización (bog) sobre vehículo ya marcado no devuelve marcador» sobrevive (caso inalcanzable por azar; sólo directo sobre `bogCheck`).

## Campañas (semillas nuevas, 0 violaciones abiertas tras triaje)
mix 200-204, 210-279, 960-967 (todos los escenarios 0-13); random 300-309, 970-972 con `--fuzz`; hard 400-401 y 980; extras 500-800 (fuzz). > 100 semillas distintas, ~1,5 M pasos.

## Mutantes (detectados / equivalentes documentados / supervivientes)
GT 33/0/0 · GF 27/3/0 · GM 15/1/0 · GR 13/1/0 · GB 10/1/0 · GO 9/1/0 + GO2 13/0/0 · GC 4/1/0 · GV 21/1/0 · GA 4/1/0 · GX 4/0/0 · GP 2/0/0 · GL 1/0/1 (documentado).
Equivalentes: código muerto (`rangeAllowed`, umbral dieSize, entrenchments en coverFor, filtro de arco, morale array de barrage), guardas redundantes (`u.done`, `a>=b` tras empate, cmdStatus sin hex), turno 40 inalcanzable, minas/fort (lectura ambigua).

## Suite
56 ficheros `test/*.test.js` verdes (incluye `oracle_G`, `oracle_R5`); corregidos `audit7_J` y `scen_verify` por el cambio del escenario 5.
