# Informe final del oráculo independiente FF29 (bloque F)

Motor auditado: `engine/` en HEAD de la rama main tras el bloque F. **`jugar/engine.js` y `web/dist` NO están regenerados** (hay que regenerarlos antes de publicar). No se ha hecho push ni se ha publicado ningún artefacto.

## 1. Validación final
- **Suite completa** (`test/*.test.js`, 54 ficheros, por tandas): 54/54 con salida 0; sin `FAIL [1-9]`, `Error`, `ERR_ASSERTION`, `Assertion` ni `Command failed`. Se repitió tras la memoización de `trace` (LOS) y de nuevo tras los cambios de checks del triaje (un fallo de `oracle_S3.test.js` por un cambio mío en `checks/S3.js` —relajaba el baseline de facing de `fortGuns`— se revirtió; vuelve a pasar).
- **Mutantes** (`mutants/run_all.js`; resultados en `/tmp/F_mut/all`, un JSON por bloque): **602 mutantes en 17 bloques: 600 detectados + 2 equivalentes declarados (S4 #25 y #29) = 602/602, 0 no detectados, 0 obsoletos.** Con el motor final se re-ejecutaron P3, P4, R1, R1b, R2–R6, L, S1–S4; D, P1 y P2 vienen de la tanda `/tmp/m5` hecha con el motor final (sus checks no cambiaron). Tras el triaje se volvieron a lanzar los 36 mutantes cuyo `expectCheck` toca una regla modificada: 36/36 DETECTADOS.
  - Huecos encontrados y reforzados (deterministas, sin depender de semilla): **R2 #7** (reseed con d9) → nuevo dirigido en `directed/R2.js` (con dados 10 y 1 forzados, las 10 tiradas caen en la fila 10 / fila 1); **R6 #6** (mutante obsoleto por el cambio 35.3-d de R1b: reescrito sobre `fire.js` actual); **R6 #7** (Combined Arms sin cupo) → dirigido en `directed/R1b.js` (acción sin `ca`: el cupo rige) y `run_R6.js` ejecuta también `directed/R1b.js` con `alsoR1b`.
- **Campaña final del harness** (`harness.js`, todos los módulos; 300 partidas, 284 624 pasos): `mix` semillas 40-45 en 0..6 y 7..13 (84 partidas), `random` 40-45 (84), `easy` 40-42 (42), `medium` 40-42 (42), `hard` (20 partidas: sc 0,1,2 con semillas 40-42 y sc 3..13 con semilla 40) y `--prefer opFire,melee` (28). **0 violaciones al final** de todas las tandas.
- Rendimiento: ~6-9 s por partida mix/easy/random; `hard` es mucho más lento (sc 0-1: 50-90 s; sc 2: ≈9 min por partida). Ningún aviso SLOW. Optimización (sólo rendimiento): `trace` de `engine/los.js` está memoizada por (mapa, A, B, minChord) (es pura y los llamantes sólo leen): `directed/S1.js` 154 s → 28 s. Suite completa ≈ 25 min.

## 2. Bugs reales del motor/datos corregidos en toda la auditoría
(≈35 grupos; cada uno con test de regresión en `test/oracle_<B>.test.js`)
- **R1 (2):** 4.33 Command en brecha/bog.
- **R2 (2):** Command Pending en la colocación de refuerzos; `gameOver` tras Fate.
- **R3 (0).**
- **R4 (3):** Pre-Registered aéreo; empate aéreo 26.6 sin elección del jugador (ventana `airImpact`); Moral de flanco 3.25-c.
- **R5 (1):** unidad sin FP (Mack Truck) ofrecida en Return/Op Fire de melé (+34.31-a: sin Return Fire si la partida acaba con el ataque).
- **R6 (1):** Combined Arms 35.3 aplicaba cobertura 0 a toda la infantería del hex.
- **P1 (2):** arista `trench` bloqueaba vehículos por carretera (mapas 7/11); WP del barrage de humo 41.21 hex a hex.
- **P2 (4):** Mines no atacaban a quien las reveló (43.3); LMG no ampliaba alcance (44.4); Command capturado al revelarse un enemigo (4.34); `faceRevealed` en placement (6.52).
- **P3 (3):** Fighter/FB preregistrado abría además barrage aéreo; +1D de cartas de cohete no acumulaba (`rocketX`); grupo en movimiento 35.1 (`moverFilter/noteMover`).
- **P4 (0).**
- **S1 (2):** 60.51 `setupDeploy` en refuerzos; 42.42-b entrar y salir del cráter en la misma Advance.
- **S2 (1, datos):** mapa 5, franjas de entrada.
- **S3 (3):** `hide` de vehículo en edificio/bosque sin En Columna; guarda del Fuerte 8.C muerta en un comentario; `static` no heredado al desplegar pelotón.
- **S4 (7):** datos `extra.json` N/S y Entry A; `hide` sin zona; zonas «two hexes»; `setupOrder` del 13; US ocupaba los hexes de los Tigers; unidad oculta no contaba en la victoria del 12; Hidden vacíos → `hiddenMatchOk` (luego extendido a todos los escenarios).
- **D (2 grupos, datos):** `US_M5A1_PL` dorso 14/14; terreno map9 K3, map2 M4/C3/C13/C14 → open, map6 P5 → woods.
- **R1b (2 + UI):** 35.3-d elección del jugador (variantes `ca`); filas/columnas Pz III/Tiger II/Jagdpanther de la melé; UI nueva (herramienta LOS 23.1-d, ventana WP 41.21).
- **L (0 bugs; 5 mecánicas nuevas):** etapa de fuertes 60.5-e2, Reserves 43.21-c, ventana `flakPick` 8.E, variantes pf 34.121-e, `revealSighting` siempre 6.3-d.
- **M (0)** y **F (0 bugs de motor)**: en F sólo se tocó el motor para la memoización de `trace`.

## 3. Falsos positivos del oráculo (todos los bloques)
Decenas, corregidos y documentados en cada `reports/<B>.md` (fateReroll, pseudo-replicación de dados en χ², hindrance 0 de Concealed, etc.). En F, de la campaña con semillas nuevas 40-45 (todos en checks, ninguno en el motor):
- R4 30.1-b/c/d: en 5.A (sin GE en el mapa) la activación es gratis también en el fallback sin Move (decidido en S2, `sc5-A-a2`).
- R6 35-f: la sustitución de un pelotón eliminado en el mismo paso se adelantaba a la comprobación; R6 35.6-a: `pending.shot` perdido tras una ventana flakPick con pasos intermedios.
- L 60.5-e2-c: la unidad Hidden revelada queda en el fuerte de su marcador (6.52); L sc8-E-c-c/e y R1b 9.1-g: un Fate reroll de la defensa conserva las tiradas del ataque del FlaKvierling (no hay nueva ventana).
- P1 42.1-a: 8.D Trenchlines (máx. 1 MP entre Entrenchments); R1 9.1-d/e: eventos de la fase de apertura de la ventana flak; R1 9.2-a: «VP net» de los escenarios con VP propios.
- S3 sc8-E-a: facing del FlaKvierling fijado con `faceRevealed` dentro de la ventana flak; S4 sc12-C-c2-WEAK y R4 32.1-b: Wire/Roadblock duplican el coste (43.5/43.6).
- R5 34.3-a / R6 35.6-a: 8.C, un cañón del Fuerte no dispara a (ni a través de) otro hex del Fuerte.
- P4 50.2-a (fin de turno repetido por Fate) y 50.DA-a (los Hidden no se activan).

## 4. Ambigüedades decididas (por filosofía de diseño; documentadas en cada informe)
Entre otras: 5.A sin ninguna Move → el motor ofrece Asset/Fire/Rally a coste 0 (`sc5-A-a2`); 12.C el Tiger hace el Bog Check de bocage pero sin recargo de PM de bocage (`sc12-C-c2`); 35-f una unidad aún en el hex de salida puede unirse al grupo (`b.35-f`); 9.1-g repetición de tiradas previas de la misma acción; 60.23-a (80 marcadores de impacto en el texto vs 78 en el módulo); tabla de melé de las imágenes (Jagdpanther…); 60.5-e2 entrada al fuerte como elección del jugador. Lista completa: `limits.json` (`lectura-decidida`, 51 entradas).

## 5. Límites (`limits.json`: 142 entradas)
- **16 convertidas** (5 mecánicas nuevas, Matrix exacta, 5 estadísticos χ², 43.3-l, etc.).
- **126 irreductibles**, todas con check `-WEAK`/alterno dentro del oráculo (`pendientes_map.json` ↔ checks ↔ cláusulas: 0 inconsistencias):
  - 50 `lectura-decidida` (el texto es ambiguo; se decidió por filosofía): 5.2-f, 9.1-g, 10-b/e, 21.3-j, 23.1-d, 26.x, 34.x/34.T-*, 35.3-d, 41.31-c/e, 42.11-g, 42.42-g, 43.6-e, 45-*, 50.BR-d, 50.WM-e, 50.AM-a..d, IX-b, sc9/sc10/sc11/sc13 (salidas, VC)… Motivo típico: la tabla/marcador sólo está en las imágenes del módulo o el texto no fija el caso.
  - 46 `cobertura-observada` (el arnés no puede garantizar alcanzar la situación o el texto no fija el dato, p. ej. facings de despliegue): sc0-sr-j2, sc1-B-a2, sc2-B-d2, sc4/5/7/8/9/11/12/13-* (dep/place/B/C…), 60.5-a, sc*-place; los dirigidos fuerzan los casos construibles.
  - 20 `irreductible-arte` (depende del arte/imagen, no del texto): 3.3-c, 4.2-f, 23.1-i, 24.1-c/f, 24.5-c, 24.511-a/b, 24.512-a/b, 24.52-c, 24.8-e, 24.9-f-s8, 36-j, 2-compass, 50.IMG-events, D.X-*-WEAK, D.T-doubt-WEAK.
  - 9 `irreductible-fuente` (el texto y el módulo discrepan o no dan el dato): 60.23-a, 60.23-cup-empty, 3.31-countermix, 24.10-b, D.U-*-WEAK, D.H-78-WEAK.
  - 5 `fuente-imagen` y 1 `lectura-decidida-exacta`; 1 `irreductible-navegador` (`b.UI`: el oráculo corre en Node, no puede verificar render/toques en iPhone/iPad).
- Cobertura: **1680/1680 cláusulas evaluables con `ok`** (reports/M_cobertura.md; 2 `-WEAK` sin ok propio con su check alterno).

## 6. Pendiente fuera del oráculo
Regenerar `jugar/engine.js` y `web/dist`; probar a mano las UI nuevas (R1b/P1) en iPhone/iPad; `hard` completo con más semillas es muy lento (sc 2 ≈ 9 min/partida).

## 7. Revalidación del coordinador (semilla 50) — 1 bug real de motor más
- `node audit/oracle/harness.js --sc 0..6 --seeds 50 --lv mix` dio 35.6-a (s2 seed50 paso 1817). **Bug real de motor** (`engine/rules.js`, manejador `move`): en un movimiento de grupo en que un vehículo se empantana (42.11, no entra) y el resto entra en el hex destino, la ventana de Op Fire se abría contra el hex de salida del vehículo (primer id de `moved`) y no contra el hex donde llegaron las demás unidades; ahora el actor es una unidad que llegó al destino. Regresión: `test/oracle_F.test.js` (reproducción determinista; falla sin el fix).
- Falsos positivos nuevos de checks: R6 35-f (el seguimiento del grupo en movimiento se perdía tras una ventana flakPick; s8 seed51) y P1 41.21-b (el fin de turno depura el Smoke en el mismo paso de la última colocación; s12 seed50).
- Tras ello: suite completa 55/55 (con `oracle_F`), mutantes de las reglas tocadas (R5/R6/P1/R1b/L 28 + todos los de R6, 40) DETECTADOS; `mix` y `random` semillas 50-52 por mitades (84 partidas): 0 violaciones. Totales de §1: suite 55 ficheros; campaña = 384 partidas.
- Bugs reales de motor en F: **1** (el de arriba) + la memoización de `trace` (sólo rendimiento).
