# AUDIT7-I — auditoría independiente por PROPIEDADES e INVARIANTES (partidas aleatorias y semi-dirigidas)

Alcance: los 14 escenarios (y los 4 ejes de s13, eventos opcionales activados) jugados con `R.createState(n,{seed})`, `R.legalActions(S,R.toAct(S))`, `R.apply`. No se ha modificado `engine/`, `ai/`, `data/` ni `web/`.
Ficheros: `tools/fuzz7.js` (fuzzer, CLI `run|los|repro`), `test/audit7_I.test.js` (muestra rápida, ~25 s, `known` como audit6_*), este informe.
Lo ya decidido en `RULES_DOUBTS.md` (AU-n, A1..A6, ST-n, SC-n) no se re-reporta; donde un hallazgo parecía contradecirlo se descartó (ver "Falsos positivos").

## Cifras

| Qué | Cantidad |
|---|---|
| Partidas completas con la versión final del fuzzer | **404** (28 por escenario; 112 `rand`, 112 `mix` 60 % IA easy/40 % azar, 42 `ai` easy, 84 `busy` = órdenes largas, 42 con eventos opcionales, 12 s13 con ejes R24/R1/A25/A1). Las 404 terminaron (todas por Sudden Death; 0 bloqueos, 0 sin fin, 0 excepciones) |
| Acciones aplicadas en esas partidas | 268 813 (+ 117 059 acciones legales extra aplicadas sobre clones y 222 773 mutaciones no listadas enviadas a `apply`) |
| Partidas previas con versiones anteriores del fuzzer (mismos hallazgos) | ~650 |
| Pares LOS aleatorios (14 mapas, mitad cercanos, con/sin Smoke, facing, fort) | **349 319** (+ 41 917 en la tanda de desarrollo) |
| Casos de espejo respecto del eje a→b (LOS/hindrance/cover/arcos/targetingArc) | 181 765 (+ 20 000 de geometría pura hex.js) |
| Opciones de `fateReroll` ofrecidas y muestreadas | 56 396 opciones; 2 271 comparaciones por grupo |
| Estados con melé (hex con enemigos juntos) | 11 591 |
| Violaciones | **7 hallazgos**: 3 BUG (I7-1, I7-2, I7-3) y 4 DOUBT (I7-4..I7-7); 0 violaciones de LOS/espejo/VP/conservación/MP/legalidad |

Las violaciones de partidas se deduplican por firma (máx. 2 ejemplos por firma y partida).

## Aviso sobre repros por semilla
Los repros `(escenario, semilla, política, paso)` fijan la trayectoria sólo para la versión del motor auditada (engine/ hasta 2026-11-14 00:22; otras auditorías 7-G/H/J tocaban `zones.js/scen.js/rules.js` en paralelo y desplazan trayectorias de algunos escenarios, p. ej. s13). Los BUG tienen además repro CONSTRUIDO en el test (no dependen de la trayectoria); los DOUBT usan trayectoria y pasan a "no reproduce" (DOUBT) si cambia.

## Cómo reproducir
- `node test/audit7_I.test.js` (muestra, <60 s; BUG con repro construido, DOUBT con trayectoria).
- `node tools/fuzz7.js run all 60 67 rand` (también `mix|ai|busy`, `EV=1` activa eventos, escenarios `13:R24`, ...).
- `node tools/fuzz7.js repro <sc> <seed> <policy> <paso>` (imprime las violaciones hasta ese paso; la trayectoria es determinista: política y semilla fijan las acciones).
- `node tools/fuzz7.js los 25000` (LOS + espejos masivos, ~40 s).

## Invariantes comprobadas y resultado

| # | Invariante | Resultado |
|---|---|---|
| (a) | ≤1 pelotón/3 escuadras por fort (un solo bando, sin vehículos, `u.fort` coherente con el marcador y el hex); En Columna ≤3 (24.102); `u.column` ⇔ edificio/bosque o hex impasable con carretera; ningún vehículo en hex impasable sin En Columna+carretera; vehículos de ruedas no en Wire/Roadblock; Inside Crater sólo en cráter; facing en piezas con arco | **I7-2** (vehículos en hex impasable). Resto OK |
| (a') | Enemigos en el mismo hex = melé por construcción. Con vehículo En Columna es legal (24.102 "-1D/+1D en melé"), no se reporta. Fort mixto: nunca | OK |
| (b) | Marcadores de impacto cup+unidades = 78 en cada estado; cartas mano+mazo+descartes+eliminadas = DECK exacto por bando (multiconjunto); cubos matriz+used = 10 fuera del fin de turno; Command: nº por bando constante salvo captura/Sniper/evento (cada baja/alta se contabiliza y se clasifica por acción); Smoke ≤1 por hex, fuerza 2/5, ningún "5" sobrevive al fin de turno; "peso" de cada bando (PL=3, escuadra=1) no crece salvo abandono/unhook/Reserves; key/lado de unidad inmutables | OK |
| (c) | `hasLOS(a,b).los === hasLOS(b,a).los` y hindrance recíproco; hindrance ∈ 1..5 y ≥ Smoke de los extremos; el humo sólo sube el hindrance, nunca crea/quita LOS; cover.best = max(componentes), cover.hex = cover del terreno; un fort en el blanco no cambia LOS/hindrance y sólo sube el cover (no acumula); `terrainOnly` nunca es más restrictivo; Inside Crater sin LOS en ambos sentidos; adyacentes siempre con LOS salvo cráter/apertura; `elevation.fpMod` antisimétrico | **349 319 pares: 0 violaciones** |
| (d) | Toda acción de `legalActions` es aplicable (ok, sin excepción, sin mutar la entrada, estado JSON puro y round-trip idéntico, `apply` determinista dos veces, siguiente `toAct` con acciones); acciones sin duplicar; `apply` rechaza lo no listado (mutaciones de hex/unidad/fila/orden/carta/munición/carry/tipo; excepciones documentadas `placeCommand`, `sr` libre); misma semilla ⇒ mismo `createState` y mismo estado final por replay; sin acciones sólo-fuera-de-turno que dejen el juego sin avance; completitud: en orden Fire toda (unidad, hex enemigo, munición) con `shotInfo` ok tiene su acción `fire` (5 074 pares) | OK |
| (d') | `publicView`: no muta S; mano propia visible, mano/mazo rival, rngState, `lastRoll.pre/draws`, copa de eventos ocultos; Sighting rival con `content:null`; unidad oculta con `key:null`; diferencial (permutar mano+mazo, copa de eventos, rngState, contenidos de Sighting del rival no cambia la vista) | **I7-1**, **I7-6** |
| (e) | `move`: coste ≤ MP restantes (salvo Advance 31.1 y brecha de bocage, que gasta todos), adyacente, unidad activada y no `done`, sin hit M; MP nunca crece (salvo activación/despliegue/muster/unhook/evento Dash); 0 ≤ mp ≤ velocidad; `done` ⇒ mp=0; sin orden ⇒ nadie activado/done/con MP; unidad enemiga de la orden nunca activada; `advance` deja la unidad `done` (31.1: 1 hex); sólo cambian de hex las unidades nombradas por move/advance/exit; Command sólo se mueve con `carry`; acciones `move/advance/rally/fire/pivot` sólo en la orden que las permite; las acciones de unidad no se ofrecen a unidades done/inactivas/del otro bando; Op/Return Fire sólo del bando de la ventana y una vez por ventana; fuego: `shotInfo` ok, sin hit F, dados 1..20, `at = dados+FP`, `dt = dados+defensa+cover`, `hit ⇔ at>dt`, sólo se defiende el hex objetivo | **I7-3** (ids fantasma). Resto OK |
| (e') | Pagos: `giveOrder` sólo del poseedor de la iniciativa, orden ≤ fila del cubo (Sniper: `then` < fila Sniper), el cubo baja 1 y `used` sube 1, coste = fila (0 con 5.A); `activate` = `activationCost` (Hero/Malfunction/Command) y `canPay` (30.1); Op/Return Fire = `reactionCost`; Δ`S.init` == suma de eventos `initiative` con tope ±20; la matriz/`used` sólo cambian con giveOrder o reparto de fin de turno | OK |
| (f) | Δ`S.vp` == suma de eventos `vp` en cada transición (también tras reroll); VP por eliminación recomputados (`cfg.elim`) coinciden con el log; `vpOn=false` ⇒ sin eventos vp; fin de partida sólo con evento `gameOver` y razón verificada: Sudden Death (turno ≥ SD, tirada < turno, `end`), turn limit (>40), GE ≥ 33 (s9), L16 (s8); ganador = `finalOutcome`; victoria inmediata s8/s9 aplicada al instante (también por pruebas directas); control de objetivos coherente con la ocupación; turno +1 como máximo; sin acciones tras el fin salvo `fateReroll` | OK (**I7-5** doubt) |
| (g) | Cada `fateReroll` (último y por grupo, hasta 3 encadenados) devuelve estado válido (todos los invariantes de estado y transición), pasa Fate al rival, deja acciones legales, round-trip JSON, y el reroll sin grupo conserva las tiradas anteriores a la última | OK; **I7-4**, **I7-7** (doubts) |
| (h) | Espejo geométrico (x,y,z→x,z,y): arcZone/facingsCovering/pivotSteps/distancia/línea invariantes. Espejo de orientación respecto del eje a→b (12 direcciones de simetría del retículo, φ' = 2θ−φ) con forts: LOS, hindrance, cover, arco sighter/target y `targetingArc` strict/loose invariantes. La orientación sin fort nunca cambia LOS/hindrance/cover | OK (181 765 + 20 000) |

## Hallazgos

Formato: invariante / resultado / repro / causa / cambio mínimo. Cada cambio se verificó en una COPIA del motor (no en `engine/`): con los cuatro parches de abajo las 4 filas BUG del test pasan a `OK(corregido)`, 24 partidas extra `mix` (s3,5,7,9,10,11,12,13 × 3 semillas) con el motor parcheado no muestran ya I7-1/2/3 ni bloqueos, y `stack, orders, rules2, regress, scen, legal_consistency, doubts, events, audit4, audit5, s11, state` siguen OK.

### I7-1 BUG (medio, información oculta) — `publicView` revela el tipo de una fortificación oculta bajo un Sighting rival
- Invariante: (d') publicView sin fugas. Resultado: `publicView(S,'US')` devuelve `{id:'m13',type:'entrenchments',side:'GE',loc:'hidden',hex:null,hidden:'m29'}` para una fortificación GE ocultada con `hideFort` (6.52): el rival sabe que hay un Entrenchment/Pillbox/Bunker bajo ese Sighting y de qué tipo (el contenido del Sighting sí se oculta).
- Repro: `test/audit7_I.test.js` fila I7-1 (s3, seed 1, colocación: GE `placeMarker` sighting + `hideFort`, `publicView('US')`); fuzz: `node tools/fuzz7.js repro 3 60 rand 40` (pasos 33-34). Aparece en 188 instancias de las 404 partidas.
- Causa: `rules.js publicView` (línea ~1297) sólo anula `content` de los Sighting y la `key` de las unidades `hidden`; los marcadores con `m.hidden` se copian enteros.
- Cambio mínimo (rules.js, publicView, tras la línea de `content`): `for (const m of Object.values(V2.markers)) if (m.side === opp && m.hidden) m.type = 'hidden';` (la UI/IA deben tratar `type:'hidden'` como no dibujable; el revelado usa S, no la vista).
- Observación sin contar: los ids (`u1,u2,u3`...) se asignan por grupo/tipo, así que el id de una unidad oculta delimita su tipo respecto de las visibles; `force` y campos de estado de la unidad oculta (`fort`, `hit`...) también se copian (hoy valen null/false al ocultarse).

### I7-2 BUG (medio-bajo, apilamiento/terreno) — vehículos que quedan en hex impasable (24.10/24.101/24.102)
- Invariante: (a) ningún vehículo en hex impasable salvo En Columna por carretera. Dos vías:
  - (a) s5 regla B, `placeConcealed`: el JagdPz IV se ofrece en hexes de bosque con `centerOnArtwork` sin carretera (p. ej. I5, J5, H5). Repro: test fila I7-2 s5 (191 hexes ofrecidos desde actores alrededor de I5); fuzz `repro 5 62 rand 21` (`placeConcealed u3 I5`), `5 12 rand 30`. Causa: `concealedPlacements` (rules.js ~418) sólo mira LOS/bocage en s5 y edificio/bosque en s1/s12; no aplica el filtro de vehículo que sí tiene `deployZone` (línea ~102) ni el límite 24.102.
  - (b) `hide{unit,marker}`: un vehículo se esconde bajo un Sighting colocado en un hex impasable/sobrecargado y al revelarse (`revealSighting`) queda En Columna ahí. Repro: test fila I7-2 s9 (seed 1: `hide` de `GE_Stug_III_PL` bajo m41 en B5, pasos de colocación); la misma caminata de colocación en s12 seed 1 ofrece `hide u24 m47` (`US_M5A1_PL` en O21); en fuzz apareció en s13 (`GE_Stug_III` oculto bajo m56 en L6, edificio impasable, revelado En Columna) con una versión anterior del motor. Causa: `genPlacement` (rules.js ~178) ofrece `hide` para cualquier unidad pendiente sin consultar `deployZone`; además `columnLoad` no cuenta unidades `hidden`, así que 4+ escuadras ocultas en un hex podrían exceder 24.102 al revelarse.
- Cambio mínimo: (a) en `concealedPlacements`, tras `const t = C.terrainAt(S, h);`: `if (C.isVeh(u) && (T.entryCost(C.modeOf(u), C.terrainForCost(S, h), { alongRoad: true }) === Infinity || (C.columnTerrain(S, h) && C.columnLoad(S, h) + (C.isPlatoon(u) ? 3 : 1) > 3))) continue;` (b) en el bucle `hide` de `genPlacement`: `if (C.isVeh(u) && !deployZone(S, u).includes(mk.hex)) continue;`. Riesgo: un Sighting "hidden" que sólo pudiera esconder vehículos queda sin rellenar (6.52); en las pruebas el fallback `skipPlacement` evita bloqueos (0 bloqueos con el parche en 24 partidas de s3,5,7,9-13). Para cobertura total del 24.102 oculto, `columnLoad` debería contar las unidades `hidden` bajo el mismo hex.

### I7-3 BUG (bajo, higiene de estado) — ids de unidades eliminadas siguen en `order.activated`, `order.grp.moved`, `pending.moved`
- Invariante: (e) estado referencialmente íntegro. Resultado: cuando una unidad NO pelotón muere por fuego/melé (`byAttack`), su id permanece en esas listas (aparece en cientos de estados de las 404 partidas: 945 instancias). Los consumidores (`rules.js` 135, 310, 340, 466, 584) filtran `S.units[id]` inexistente, así que hoy es inofensivo, pero cualquier consumidor nuevo (UI/IA, contadores `activated.length`) vería fantasmas.
- Repro: test fila I7-3 (eliminateUnit directo); fuzz `repro 5 62 rand 23` (`opFire` mata a u50).
- Causa: `core.eliminateUnit`: el bloque de sustitución (pelotón byAttack) actualiza esas listas, y el `else` sólo borra de `order.activated` cuando `!opts.byAttack`.
- Cambio mínimo: cambiar la guarda `if (!opts.byAttack) {…order.activated…}` por `if (!(opts.byAttack && isPlatoon(u) && UNITS[squadKeyOf(u.key)])) {` y dentro quitar también `S.order.grp.moved` y `S.pending.moved` (ver parche verificado: 6 líneas en core.js).

### I7-4 DOUBT (bajo) — sin `fateReroll` en fase `placement` aunque la tirada acabe de ocurrir (9.1)
- `legalActions` omite `EXT.off` durante `placement`/`split` (rules.js 153). Si la última tirada (Sniper, tirada de refuerzos, Sudden Death que continúa) abre una colocación de refuerzos, el poseedor de Fate tiene `lastRoll` pero no puede repetirla (52 instancias). Repro: test doubt I7-4 (s11 seed 1 rand, estado tras 151 acciones: `lastRoll` del `sniperTarget m62`, fase `placement`, `legalActions(S,S.fate)` sin `fateReroll`) (`sniperTarget m62`), test doubt I7-4; también s5 seed 12 paso 60.
- Cambio mínimo si se considera error: permitir `fateReroll` (sólo ése) en `placement` cuando `S.lastRoll` existe y no se ha colocado nada desde (la restauración `pre` es consistente: `apply` ya clona el estado previo).

### I7-5 DOUBT (bajo) — desempate de Sudden Death tras un `fateReroll`
- El reroll de la tirada de Sudden Death que acaba empatada deja `S.result.winner` = poseedor de Fate ANTES del reroll, mientras `S.fate` pasa al rival (`apply`: `S.fate = other(holder)` después de `runAction`). El ganador por Fate ya no tiene Fate. Repro: test doubt I7-5 (s3 seed 4 rand, estado tras 351 acciones: `result.reason` = `… (tie: Fate)`, `winner` ≠ `S.fate`); también s0 seed 3 rand paso 216 (objetivos 1-1).
- Lectura alternativa: ceder Fate antes de repetir la acción (9.1: "cede Fate" es parte del reroll). Cambio mínimo: en `apply` fijar `S.fate = other(holder)` antes de `runAction` (revisar `fateReturn`/44.2, 44.4 que dependen de que el poseedor sea el actor) o dejarlo documentado.

### I7-6 DOUBT (bajo, diseño) — `pending.card` revela la carta de la mano rival
- La ventana `letsGo` (y `playReaction`/otras con `card`) se abre sólo si se tiene la carta (id 34 visible en `publicView.pending.card`, 9 instancias). La existencia de la ventana ya delata la carta; ocultar el id sólo sirve si la ventana se ofrece siempre. Sin cambio propuesto salvo ocultar el id al rival en la vista si se decide asumir la fuga de la ventana.

### I7-7 DOUBT (bajo-medio) — Fate por grupo: el replay por posición cambia otras tiradas (9.1)
- `fateReroll{group:i}` se documenta como "repite sólo la tirada i y conserva por posición los dados posteriores". Pero los sorteos del cup de hit markers consumen valores del RNG entre grupos (`fire.js`/`core.hitUnit` sin `rng.mark`): si el reroll cambia impacto→fallo de un defensor, desaparece un sorteo intermedio y los dados de los defensores siguientes se desplazan una posición (cambian de valor). 156 instancias / 2 271 comparaciones con la misma secuencia de eventos: p. ej. reroll del grupo 0 (`fire`) cambia la tirada #2 (`defense`), `barrageRoll`, `wp`, `assetShot`.
- Repro: s3 seed 95 mix pasos 258/266/322; s0 seed 3 rand paso 216 (`fateReroll group 5 barrageRoll`); test doubt I7-7.
- Cambio mínimo (si se quiere "sólo esa tirada"): que `recorder` guarde los dados por grupo (incluyendo el sorteo del cup en el grupo del defensor) y reutilice por índice de grupo+offset, no por posición global; o añadir `rng.mark` tras cada sorteo del cup para que cuente como grupo propio y aceptar que su valor cambie.

## Falsos positivos descartados (no re-reportar)
- Enemigos compartiendo hex con un vehículo En Columna: legal, 24.102 define -1D/+1D en melé (no es violación).
- `insideCrater{enter}` ofrecida a una unidad `done` tras `advance`: AU-9.
- Evento `move` con coste > MP restantes cuando `breach:true`: la brecha de bocage (42.12) gasta todos los MP; el campo `cost` del evento es el del `stepInfo`.
- `returnFire` sin evento `initiative` cuando hay `elusiveOffer` (s4 B, SC-8): el coste se paga al resolverse la oferta (si el rival descarta la Battery no hay disparo ni coste).
- `giveOrder` que vacía el último cubo y recompone la matriz (Battalion/Regiment/Division completan la orden al instante): matriz/`used` cambian por el reparto de fin de turno.
- Eventos opcionales: `Command Confusion` fija `init=0` con `cost:0,pos:0`; `Dash/Snap Shot/Reserves` crean MP/unidades; `eventChoice buy` crea un marcador Command.
- `fateReroll` sin acciones disponibles tras terminar la partida: sólo se ofrece `fateReroll` (9.1), esperado.

## Cobertura (acciones aplicadas en las 404 partidas)
activate 79 341, giveOrder 25 120, endOrder 20 346, opFire 17 531, move 13 919, fire 10 574, advance 6 312, returnFire 5 935, fateReroll 4 091, playAsset 3 124, deployPlatoon 2 921, smokePlace 2 350, rally 2 294, abandon 1 984, sniperTarget 1 781, enterFort 428, hideFort 365, muster 248, eventChoice 215, placeConcealed 191, counterbattery 162, panzerfaustRecover 130, splitForce 80, placeBreach 56, melee 45, insideCrater 17, chooseMeleeTarget 13, exit 13, cunningMove 9, fieldsOfFire 8, elusive* 4, unhook 1, breachObstacle 1.
Poco cubiertas (recomendable test dirigido en futuras auditorías): `melee` (45), `exit` (13; s10/s13 VP de salida sólo verificado por la suma de eventos), `unhook` (1), `breachObstacle` (1), `fieldsOfFire` (8), `elusive*` (4). Sin cobertura por azar: victoria inmediata s8/s9 (se prueba con estados construidos en el test).
