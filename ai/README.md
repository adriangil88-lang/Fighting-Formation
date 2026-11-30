# IA de FF:29 (`ai/`)

| Archivo | Para qué |
|---|---|
| `ai.js` | `choose(state, side, level, rng, opts)`; evaluación por características; determinización; UMD (node y navegador, sólo usa el motor vía `FFEngine.require`). |
| `weights.json` / `weights.js` | Pesos entrenados (versionados en `weights_history/vN.json`). `weights.js` define `window.FFAI_WEIGHTS` para el navegador. |
| `train.js` | Autoaprendizaje (node): ES antitética con auto-juego + torneo de promoción. |
| `online.js` | Refinado online en el navegador (localStorage). |
| `match.js`, `report.js` | Partida IA-vs-IA y torneo de validación -> `REPORT.md`. |

## Uso
- Node: `const AI = require('./ai/ai'); AI.choose(state, 'US', 'hard', rng, {timeMs: 1000})`.
- Navegador (orden de scripts): `ai/weights.js`, `ai/ai.js`, `ai/online.js` (opcional), tras el bundle del motor. Expone `window.FFAI.choose(state, side, level)`; no toca `fallbackChoose` de `web/src/ai.js`.
- `opts`: `timeMs` (hard, def. 1000), `maxSims` (hard, nº fijo de simulaciones por candidato => determinista), `horizon` (plies de rollout, def. 24), `K` (shortlist), `noise`, `weights`.
- Con el mismo `rng` con semilla (p. ej. `C.makeRng(n)`) easy/medium son deterministas; hard lo es con `maxSims`.

## Niveles (v2 de la IA)
- **easy**: prior heurístico muestreado (softmax caliente) + 30% de acción uniforme. Sin lookahead.
- **medium**: shortlist por prior (K=9) + 1-ply con muestras de dados y evaluación; ruido pequeño.
- **hard (v3)**: shortlist K=12; para las decisiones tácticas y `giveOrder` evalúa hasta 7 candidatos con muestras comunes (determinización de mano/mazo rival y Sighting, dados con semilla común) y, en tácticas, resolviendo la reacción del rival (OpFire/Return Fire con su política rápida); en `giveOrder` con rollouts hasta el fin de la orden. Sólo abandona la elección del prior si la diferencia pareada supera al prior (media > hueco/evalScale y z >= 1,6): nunca peor que medium por diseño. `timeMs` 250-2000 (def. 1000). Variantes para comparar: `opts.algo` = 'v1' (anterior) | 'v2' (halving sin prueba pareada). La determinización ordena mazos antes de barajar (no filtra el orden real). Antigua descripción de v1:
- **hard v1**: shortlist K=12; 1-ply con 6 muestras de dados con números comunes; para `giveOrder` y acciones de fuego, rollouts con determinización (mano/mazo rival, Sighting) hasta el fin de la propia orden con la política rápida; presupuesto `timeMs` (def. 1000, máx. recomendado 2000; en la web `FFAI.config.hardTimeMs` o `localStorage['ff29.ai.hardMs']`). `opts.rollouts=false` desactiva los rollouts.

## Heurísticas de dominio (prior de acción)
Campos de distancia en PM (Dijkstra con costes del motor: terreno, hexsides, carretera) a las metas; reparto de metas entre unidades (una unidad basta por objetivo; extras repartidas); penalización de apilamiento (un impacto afecta a todo el hex); amenaza esperada por enemigos visibles (rango, LOS estática, cobertura); EV analítico de disparo (P(impacto) exacta con dados/hindrance/defensa+cobertura, doble valor si el blanco ya tiene hit marker); activación según utilidad por tipo de orden; mando (Command markers donde cubren unidades sin mando); orden elegida según necesidades (rally, fuego, movimiento, assets).

## Evaluación (`FFAI.evaluate(state, side)` -> [-1,1], `tanh(w·f)`)
Características (`FFAI.FEATS`): VP, objetivos, material, cercanía a metas (por meta, no por unidad), contacto, apilamiento, iniciativa, cubos, supresión, exposición, mando, mano, Fate, términos de reloj.

## Herramientas
- `node ai/eval.js A B --seeds 3 [--sc 0,1] [--seedBase N]` evalúa A vs B (`nivel[:pesos.json][~evalHard.json][@ms]`; `~` = función de valor propia de hard; `HOPTS='{"es":15}'` fija opciones).
- `node ai/value_fit.js gen --games 168 --seedBase 80000 --out d.json` (con `VMIX=1`: sólo medium-vs-medium) y `fit2 d.json --out ev.json`: función de valor logística por escenario/bando (`{global, sc:{"<sc>:<bando>":pesos}}`), usable como `opts.evalHard`/`W.evalHard`. Medida: NO mejora a hard (ver REPORT.md).
- `node ai/train.js --minutes 60` ES antitética en paralelo (`pool.js`) contra random; validación en conjunto fijo (semillas 9000+) y guardado de pesos sólo con z pareado > 1,28 (`--valBase`, def. 30000).
- `node ai/report.js ...` -> `report_data.json`; `node ai/mkreport.js` -> `REPORT.md`.
