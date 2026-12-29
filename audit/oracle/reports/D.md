# Informe D — datos vs fuentes (contadores, cartas, marcadores de impacto, extra.json, escenarios, hoja de ayuda, terreno)

**Frases/bloques**: 82 (`clauses/D.src.js` → `clauses/D.md`): DINAMICA 70, SETUP 3, LIMITE 9. Oráculo `checks/D.js` + `lib/d_*.js` + `directed/D.js`. No reutiliza `engine/tables.js`; el motor sólo se lee como catálogo de entrada (units.json, assets.js, hits.js, extra.json, scenarios, terrain) y se observan sus eventos `fire`/`assetShot`/`defense`.

## Fuentes independientes
- **Contadores**: 86 (46 SQ + 40 PL), frente y dorso, transcritos a mano de las imágenes del vmod ampliadas 3× (`lib/d_units_img*.js`). SQ y PL se transcriben por separado (difieren a nivel de píxel).
- **Cartas**: 54 (`US29_cardNN.jpg`), recuentos del Playbook p.45 (US 34 / GE 20). **Hit markers**: 10 caras + 15 parejas = 78 (= CardSlots de `buildFile.xml`).
- **Imágenes**: md5 de 236 imágenes del vmod; `jugar/img` es byte-idéntico (D.I-md5).
- **Terreno**: clasificador ExtraTrees propio (5 pliegues, 4123 hexes; acuerdo 98,74 % tipo / 99,85 % nivel) + detector de bosque por píxeles + revisión visual de las 52 discrepancias de tipo y 6 de nivel.

## Cobertura
Estático + dirigidos: 79 IDs con ok, dirigidos 42 expectativas (incluye ~36 negativas en memoria), 0 falladas, 0 violaciones. Dinámico en el harness: D.U-fire, D.U-fire-exact, D.U-defense, D.C-shot.

## Bugs reales de datos (test `test/oracle_D.test.js`)
1. **US_M5A1_PL dorso 11/11 → 14/14** (`engine/build_units.py`, `engine/units.json`): la imagen del vmod del pelotón es copia de la de la escuadra; ningún otro contador tiene dorso < frente y los otros 39 pelotones suman +3 en ambas caras. `audit7_H.test.js` lo dejaba como "conocido": ahora arreglado. `test/data.test.js` actualizado.
2. **Terreno**: mapa 9 K3 building → open; mapa 2 M4, C3, C13, C14 rough → open (sin arte de rough); mapa 6 P5 open → woods (el bosque de P6 ocupa ~7 % del hex; regla «cualquier parte del hex»).

## Falsos positivos descartados
Bandas verdes del borde de mapa (mapas 5 y 12) y retícula del hex en el detector de bosque; detectores de píxel de field/building (demasiado ruido: se confía en ML + revisión visual); tolerancia ±2 de elevación que ocultaba +8/+6 (ahora sólo con desnivel/cresta); fire de Bazooka/Panzerfaust/RPzB (FP de la carta, se comprueba como D.C-shot).

## Mutación
`mutants/D.json` (38 mutantes: unidades, cartas, hit markers, extra.json, terreno con ML, escenario, 1 dinámico APCR), `mutants/run_D.js`: **38/38 detectados** por el check esperado. Un mutante dinámico HEAT se descartó (los HEAT casi no se disparan en el harness; D.P-* y cartas lo cubren estáticamente).

## Límites (-WEAK, dentro del oráculo; `limits.json` bloque D)
D.U-eng-WEAK (moral dorso Engineer 10 imagen / 11 Playbook; el motor usa 11), D.U-m5a1-WEAK (imagen errónea del vmod), D.U-arc-none-WEAK (AA Jeep / Mack sin símbolo de arco), D.U-m5-3in-WEAK (HE +2/+3 tal como impreso), D.H-78-WEAK (78 vmod vs 80 escenario 60.23; enlaza con S1 60.23-a), D.X-entry4-WEAK (P1 dudoso), D.X-s12-paved-WEAK y D.X-s12-aj-WEAK (banda «maybe» de la imagen), D.T-doubt-WEAK (Q1 mapa 11, C5 mapa 8, arbustos, niveles G6/L2, intrusiones marginales; riesgo residual de arte que el ML no ve). LightMortars Morale 11 (24 vs 25) y melee del Jagdpanther ya figuran en límites R4/R5.

No regenerados: `jugar/engine.js` y `web/dist`.
