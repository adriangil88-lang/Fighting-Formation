# Informe M — consolidación global

## 1. Mutación global (`mutants/run_all.js`)
- `node audit/oracle/mutants/run_all.js --list` (sin ejecutar): 17 bloques, 602 mutantes; 2 equivalentes declarados en el JSON (`"equivalente": motivo`, S4 #25 y #29). Los equivalentes de S2/S3 ya se descartaron antes de guardar sus JSON.
- `--summarize <dir>` resume `<dir>/run_<B>.json` (p. ej. `/tmp/m5`); `--blocks R1,S4 --limit N --out dir` ejecuta. Sale con 1 si hay NO DETECTADO o NO-APLICA sin justificar.
- Probado: `--blocks L --limit 1` → 1/1 detectado (96 s con carga). NO se ejecutó entero (horas); los resultados de la corrida global están en `/tmp/m5/run_*.json` (resumir con `--summarize /tmp/m5` al terminar).

## 2. Auditoría de limits.json (`lib/m_audit.js`, `pendientes_map.json`)
Reglas verificadas por script (y por `test/oracle_M.test.js`, con pruebas negativas): cada entrada con estado/motivo/método alterno/fuente; irreductible ⇒ `<id>-WEAK` emitido por un check/directed (literal o plantilla) o `check_weak` existente; convertida ⇒ `check_L` existe; todo `-WEAK` emitido tiene entrada; toda cláusula LIMITE tiene entrada; cada línea abierta de `engine/PENDIENTES.md` y `engine/RULES_DOUBTS.md` (32) está mapeada a entradas de limits.json.
Resultado: **142 entradas** (16 convertidas, 126 irreductibles), 123 IDs `-WEAK`, 0 inconsistencias. Tabla completa: `node audit/oracle/lib/m_audit.js --table`.
Huecos encontrados y cerrados DENTRO del oráculo:
- `26.1-b-AirSupport-WEAK`, `26.1-c-impasable-WEAK` figuraban en limits.json sin check: ahora emitidos (R4 check/dirigido D5). `26.1-sr-enum` (apply acepta SR no enumerado) nuevo.
- IDs `-WEAK` sin límite: `60.5-a`, `sc4..sc11-place`, `sc11-dep-note`, `sc11-B-f` → entradas nuevas; `1.21-b-WEAK` pasó a `1.21-b-RANGE` (era un invariante, no un límite).
- Pendientes sin entrada: `50.IMG-events`, `60.23-cup-empty`, `3.31-countermix`, `sc9-vc-d`, `sc11-B-distH0`, `sc10-13-exit-nonfresh`, `sc13-GE-exit`, `2-compass`, `30.22-crater` (con `check_weak` a checks existentes).
- `24.10-b` (pantano inexistente en los datos) pasa de DINAMICA a LIMITE con `24.10-b-WEAK`.

## 3. Cobertura global (`coverage_global.js`, `reports/M_cobertura.md`)
Campañas: harness `--sc 0..6` y `--sc 7..13`, `--seeds 1,2 --lv mix`, más los 17 dirigidos. **1680/1680 cláusulas evaluables con ok**; 2 LIMITE cuyo `-WEAK` nunca recibió ok (ver pendiente).
Nunca evaluadas al inicio (5) y cómo se cubrieron: `3.31-a` (**bug del oráculo**: el `rep` estaba dentro de un comentario `//` → check muerto; arreglado, 0 violaciones), `34.11-b` (dirigido R5 D10), `24.10-b` (→ LIMITE), `b.R3-hard` y `b.OF-a` (clase K: campaña, informadas aparte).

## 4. Fallos hallados al validar (todos del oráculo; 0 bugs de motor)
- `L.34.121-e-a`: la clave de comparación incluía `discard` (carta de APCR) → falso positivo (s5 seed 2). Corregido en checks/L.js.
- `26.1-b-AirSupport-WEAK` (mi check nuevo) saltaba en Counterbattery diferido y en acciones sintéticas de los dirigidos; ahora se excluyen.
- directed/R2 D3 (21.12-g): desde el bloque L se ofrece `revealSighting` en cualquier momento; el dirigido filtra esas acciones (el test oracle_R2 volvía a fallar con la suite del coordinador; corregido).

## 5. Ficheros de checks/directed tocados (repetir mutantes de estos bloques)
checks: L.js, R1.js (3.31-a activo; 1.21-b-RANGE), R2.js (sólo comentario), R3.js (24.10-b-WEAK), R4.js (26.1-b-AirSupport-WEAK), R5.js (34.11-b ok). directed: R1.js (--json), R2.js, R4.js, R5.js (D10). clauses/R3.src.js (24.10-b → L).

## 6. Pendiente
- `-WEAK` sin ok en la campaña corta: `sc1-B-a2` (placeConcealed en cada ventana de Op Fire GE, S1) y `sc5-B-g` (bocage por LOS en s5.B): requieren un dirigido o más semillas; siguen documentadas en limits.json.
- Campaña completa (todas las semillas/niveles) = bloque F.
