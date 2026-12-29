# Bloque L — cerrar todos los límites del oráculo

## Resultado
- 120 entradas de `limits.json` (119 + P2 43.21-c), todas con `estado`, `tipo_cierre`, `cierre_L` (validador `clauses/L.src.js`, `clauses/L.md`).
- **Convertidas: 16** — 5 mecánicas nuevas del motor, 5 fuente-imagen (Order Matrix exacta de FF-29_Track.jpg), 5 estadísticas con semillas independientes (χ²), 1 lectura decidida con caso exacto.
- **Irreductibles documentadas: 104** — arte/imagen/navegador/fuente (25), texto ambiguo decidido por filosofía de diseño con el check -WEAK que ejecuta la lectura (43), cobertura dinámica de escenarios con -WEAK + dirigidos (36). Cada una con `metodo_alterno`.

## Mecánicas nuevas / bugs de motor (con regresión en `test/oracle_L.test.js`)
1. **60.5-e2 Fuertes**: el motor metía solo las unidades en Bunker/Pillbox/Entrenchments al terminar el despliegue. Ahora hay una etapa `fort` (acciones `enterFort` / `fortDone`), el jugador elige; popup OK en la UI humana; la IA elige. Checks `L.60.5-e2-a..e`.
2. **43.21-c Reserves**: la unidad llega al hex pero ya no aparece dentro de las Entrenchments (lectura literal); entra activada con `enterFort`. Check `L.43.21-c`.
3. **8.E FlaKvierling**: «lanza dos dados y elige» → ventana `flakPick` (el jugador ve las dos tiradas y elige; compatible con Fate/reroll). Checks `L.sc8-E-c-a..e`. Antes el motor elegía la mejor.
4. **34.121-e**: el dueño elige el facing final al pivotar para disparar → variantes `pf` en `fireOptions`. Checks `L.34.121-e-a/b/n`.
5. **6.3-d**: `revealSighting` se ofrece en cualquier momento (también con ventana pendiente / fin de turno).
6. Oráculo: Order Matrix transcrita de la imagen (1.12-b, 37-b3, 38-e, 41.31-d, 30-d-SniperGE). La imagen 2019 omite Rally tras el Sniper alemán; el reglamento 2024 prevalece → se ofrece Rally (documentado).

## Falsos positivos del oráculo corregidos
34.121-e-WEAK (pf), 35.6-a tras ventana flakPick (transición atómica en el harness), 60.5-a / sc8-place-b / PA-1 (enterFort/fortDone en la colocación), sc8-E-c (ya no exige la mejor tirada), D4 (hold perdido), 60.38-d (estadístico). Ninguno enmascaraba bug de motor.

## Mutantes (`mutants/L.json`, 15)
Todos DETECTADOS tras reforzar dos dirigidos (capacidad de fuerte lleno; mutante pf reformulado: la validación de `legalActions` hace equivalente «aceptar pf sin validar»).

## Pendiente dentro del bloque
Las lecturas decididas con check tolerante (43.6-e extras de hexside, 42.11-g, 42.42-g, 45.1-f, 45.2-h, 50.AM-*, 50.WM-e, 50.BR-d, sc2-B-d2, sc5-A-a2, sc13-dep-c2) siguen como `irreductible/lectura-decidida`: el texto no fija la lectura, no hay mecánica por implementar. Si el usuario fija otra lectura, el cambio es de una línea en el motor y el WEAK se convierte en exacto.
