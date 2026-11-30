# FF:29 digitalización — estado
Scratchpad: /tmp/claude-0/-home-claude/07baac3e-fae5-5ecf-a7e1-0548108240a2/scratchpad  (ff/=vmod extraído, r.txt/p.txt/sc.txt=PDFs a texto, sheets/=contactos de contadores, ocr/)
## Hecho
- engine/tables.js: matriz de órdenes, melé (US/GE), barrage, precisión. VERIFICADO contra imagen.
- engine/combat.js (+test): dados, fuego directo, melé, barrage.
- engine/terrain.js (+test): tipos, hexside, fortificaciones, costes.
- engine/assets.js: 54 cartas mapeadas (recuentos cuadran con Playbook 45). Carta 15 = Super Heavy (OCR decía HEAVY).
## Pendiente (en orden)
1. [HECHO: engine/units.json 86 unidades, squad+platoon, verificado vs ejemplo Reservas del Playbook] Stats de unidades (46 tipos SQ; PL igual que SQ salvo tamaño) -> units.json desde sheets/s0..s5.png (frente/dorso). Leyenda: caja negra=AP(FP blanco), caja blanca=HE; superíndice=rango; diamante frente=ROF; dorso (activado)=velocidad (verde leg/azul track/rojo wheel); derecha=defensa (negro=armadura, blanco=moral; subíndice=defensa de flanco); letra=acción especial.
2. Geometría hex: HexGrid sideways=true, dx=112.8 dy=130.1 (x0,y0 por mapa en buildFile.xml); numeración letras/números. Los .vsav (zip; savedGame ofuscado !VCSK, XOR hex) contienen posiciones de piezas; parse_vsav.py los decodifica (nombres poco fiables). Alternativa: derivar hex desde sc.txt del PDF de escenarios.
3. Terreno por hex: SOLO en imágenes FF-29_Map-NN.jpg -> clasificación por visión/análisis de imagen. Mayor riesgo.
4. Escenarios 0-13 (sc.txt): victoria, despliegue, reglas especiales.
5. Motor de partida (estado, órdenes, iniciativa, Op Fire, Return Fire, LOS), luego IA y UI. No publicar artefactos.
Playbook ya leído: 41-45, 50 (eventos). Falta leer: Order of Battle/attached units y notas de diseño de escenarios.
## Actualización
- engine/units.json (46 tipos; platoon=mismas stats que squad, 3x). Fuente: contadores. Dudas: AA Jeep y Mack Truck sin símbolo de arco (asignados loose/strict). M10 GMC y M8 AC tienen armadura Y moral.

## Hex geometría — HECHO (data/maps/mapNN.json: etiqueta->centro local px; tools/ con scripts)
- Rejilla pointy-top, 18 filas A..R (letras), columnas numeradas por fila desde borde derecho (mapas 0,1,3-7,9-11) o izquierdo (2,8,12,13 = giro 180). Mapas 2,8,11,12,13 son dobles (3405px). Offset Main Map: y+838.5. Validado con 25 pares etiqueta<->píxel de los .vsav (error <=7px).
- data/scenarios_raw.json: piezas por escenario con nombre VASSAL y hex (mapa n = escenario n). Escenario 0 coincide con el PDF.
## Siguiente
- Facing (rotación) de vehículos/cañones desde .vsav; Sighting/Hidden/fortificaciones; Hiding off-map.
- Datos de pista por escenario (turno/sudden death, iniciativa, cubos, C&C, assets, Fate, victoria, reglas especiales) desde PDF de escenarios (ver páginas como imagen: Read pages).
- Terreno por hex: clasificar desde imágenes de mapa (centros ya conocidos; muestrear color/textura en cada centro + etiquetas impresas) — riesgo mayor. Hexsides (bocage, muro, arroyo, obstáculo) y carreteras: por visión.

## Estado 2026-11-08 22:25
- Escenarios s0-s13 transcritos (data/scenarios/sN.json). Dudas: objetivos de s1,s2,s3,s11,s13 salen de marcadores VASSAL (sin verificar vs mapa); s8 hexes del fuerte J15..M16 por verificar; facings null.
- Agentes de terreno lanzados (10) -> data/terrain/mapNN.json. Pendiente: validar (todos los hexes presentes), overlays.
- Pendiente: facing desde .vsav, Playbook OOB, motor, IA, UI. No publicar artefactos.
- Mapa 11: json de etiquetas corregido (fila H desplazada -1: H0..H24; fila O: añadido O2 Coal Mine (3106.3,1722.9), O3..O25). Backups en /tmp/map11.bak, /tmp/t11.bak. terrain/map11.json renombrado en consecuencia (442 hexes). Verificar que otros mapas no tengan filas desplazadas (comparar objetivos de escenario vs terrain objective).
- Terreno hecho: 2-13. Pendientes de agente: 0 y 1.
- Validación 22:32: objetivos de escenario == objetivos de terreno (contorno rojo) en mapas 2,3,4,5,6,7,8,11,13 (confirma etiquetas y objetivos). Mapa 0: terreno marca 7 (A2,F5,H7,K11,K7,M1,R4), escenario 0 sólo 2 en texto -> usar los 7. Maps 9,10,12: sin objetivos (escenarios sin objetivos). Falta terrain/map01 (agente en curso).
- 22:40 Terreno COMPLETO mapas 0-13 (data/terrain). Map01 D7 objetivo corregido. Siguiente: facing desde .vsav, Playbook OOB, motor.
- 22:45 vsav_state.json + FACING_NOTES.md listos (facing sólo real en s0; resto = elegir al desplegar). PLAYBOOK_RULES.md listo (22 tests, discrepancias). s4-s7 corregidos a _PL (backup /tmp/scen_bak).
- DUDAS abiertas del Playbook: BARRAGE.LightMortars Morale11 25 vs ejemplo 24 (Playbook 42.91); Engineer activado moral 10 (vmod) vs 11 (Playbook p9). Pendiente: ajustar tables.js (ejemplo del Playbook prevalece si la tabla es borrador); modelar bog check, breach, inside crater, Bazooka +1D HE, Fate recupera carta.
- Esperando agente hex.js/los.js. Luego: engine/state.js (órdenes, iniciativa, mando, Op/Return Fire), reinforcements, victoria, eventos, IA, UI.

## Combate (fire.js)
- engine/fire.js sustituye a fire_stub.js (eliminado). test/fire.test.js cubre los ejemplos de PLAYBOOK_RULES §3 (TC-1..TC-17, TC-19, TC-21) y la mecánica de 26/34/43.3/44/45. tables.js: LightMortars Morale11 = 24. rules.js: Lanzallamas, Bazooka +1D y coste de cartas en especiales de Op/Return Fire. Pendiente: Fate-return LMG/Flame, Panzerfaust ubiquitous, eventos opcionales (50).
- 23:30 Agentes en curso: audit de reglas (a99745883dfc27fdc), UI web (abad2260a17764ac8), IA (a04680053017371a7). Hecho: fire.js, state/rules, hex/los, terreno 0-13, escenarios 0-13. Pendiente tras ellos: integrar IA en web, test end-to-end con Playwright, revisión de dudas (RULES_DOUBTS.md), TC-18/20/22, Fate devuelve carta LMG/Lanzallamas, Panzerfaust Ubiquitous.

## IA (ai/) — 2026-11-09
- ai/ai.js (choose easy/medium/hard, evaluate, determinize), ai/train.js (ES auto-juego + torneo de promoción), ai/online.js (localStorage), ai/report.js -> ai/REPORT.md, ai/README.md, test/ai.test.js. Pesos: ai/weights.json (+weights.js para navegador, weights_history/).
- UI: incluir en este orden tras el bundle del motor: ai/weights.js, ai/ai.js, ai/online.js (todo UMD, sin dependencias). `FFAI.choose(state, side, level)` ya funciona; `web/src/ai.js` conserva `fallbackChoose`. La UI no necesita llamar a nada más (online.js detecta fin de partida envolviendo `rules.apply`; alternativa manual: `FFAI.online.recordResult(state)`).
- ENGINE (observación, no editado): en la fase prep, `muster` -> `deployPlatoon` -> `muster`... se puede repetir indefinidamente (countermix ilimitado, 3 unidades nuevas cada vez; bucle infinito con un jugador que sólo elija esas acciones). La IA lo limita (2 por turno); sugerencia: limitar en legalActions (p. ej. deployPlatoon sólo una vez por unidad/turno).
- ENGINE: `legalActions` llega a >4000 acciones en s12/s9 (coste ~1 ms/acción en apply+legal); la IA hard hace ~100-300 ms de búsqueda por decisión táctica con timeMs=200.

## UI + IA integradas (2026-11-09)
- web/build.js: copia ai/ai.js, ai/online.js, ai/weights.json (-> dist/ai/weights.js generado) y web/src/ai.worker.js (dist/ai.worker.js). engine.js ahora carga también en Worker (`window||self`). index.html carga ai/weights.js, ai/ai.js, ai/online.js antes de app.js.
- web/src/ai.js: cliente `FFAI.chooseAsync` (Web Worker; hilo principal con timeMs 250 si es file:// o falla el worker); `lastResort` (antes fallbackChoose, aleatorio ponderado) solo si la IA falla/ilegal. Aprendizaje online: observe + recordResult (se desactiva durante simulaciones/replays).
- app.js/names.js: etiquetas ES para todas las acciones/eventos del motor; asistentes propios: división de fuerzas s13 (grupos, mando, atajos), eje de avance, eventos (14), plan astuto, reservas, escurridizo, descarte de carta/Destino (fateReroll tras tiradas, también de la IA; fateReturn LMG/FLAME), move.double, cutWire, commTrench, fieldsOfFire, placeBreach/Mines, revealSighting, panzerfaustRecover. Menú: eventos opcionales y eje "elegir en partida". Ajustes: estado IA y aprendizaje.
- Bug UI corregido: `apply` devuelve {ok:false} (no lanza) con acción ilegal; ahora se detecta.
- e2e (Playwright, scratchpad/w/e2e.js): s0 fácil, s4 medio, s13 difícil (+ variantes GE/eventos/IA divide): 30-35 jugadas humanas por clic cada una, 0 errores/avisos de consola. Capturas en scratchpad/w/shots.
- Engine: sin cambios. Pendiente observado: el evento `fire` no trae 'ataque' (solo fp/size).

## Fix de motor: ciclo muster/deploy y S.order nulo — 2026-11-09
- Reglamento 30.21/30.22: deploy y muster ocurren "al activarse", antes de cualquier actividad; no hay límite explícito pero tampoco coste, y deploy->muster (o inverso) devuelve la misma situación. Lectura fiel y mínima: lo que resulta de un deploy/muster no vuelve a deployar/mustear en la MISMA orden. Implementado con `S.order.dm` (ids resultantes) en rules.js (genPrep + handlers `deployPlatoon`/`muster`); desaparece con la orden. No se limita nada más (deploy de otro pelotón, muster de otras escuadras, abandon siguen libres), así que no se rompe la regla ni el countermix ilimitado.
- `resolveBarragePlay` y el handler `counterbattery` ya no fallan con `S.order == null` (guard `if (S.order)`); el caso lo producía un playAsset fuera de orden (ai/REPORT.md, entrenamiento con validate:false). No se halló otra vía legal; el guard es defensivo.
- Tests: test/regress.test.js (3 casos). Todos los test/*.test.js pasan.
- Partidas completas (ai/match.js, escenarios 0-13, semillas 1 y 2, límite 4000-20000 acciones): easy y random (semillas 1-14 extra, 15000 acc.) sin cuelgues ni excepciones, <=2400 acciones; medium 0-13 sin cuelgue (máx 3829 acc., s2); adversario que prioriza muster/deploy termina en s0,3,5,9,13. Hard (lento, ~0.6 s/acción): s0, s6 (semillas 1-2) y s10 (sem. 1) terminan sin incidencias; el resto no se completó por tiempo, no por fallo. Sin otros bugs encontrados.

## IA v2 (2026-11-09)
- ai/ai.js reescrito: campos de distancia, reparto de metas, anti-apilamiento, EV de disparo, hard con rollouts. Pesos v14 (ES contra random, validación fija 9000+). Resultados reales en ai/REPORT.md.
- Observación motor (no editado): las unidades pueden apilarse sin límite en un hex y un solo impacto afecta a todas (la IA lo evita). Los GE reforzados en s12 llegan tarde y el US aleatorio ocupa edificios con carretera: s12 como GE es casi imposible de ganar.
- Pendiente IA: s1/s7/s11 como US (ataque a posiciones fortificadas) y s6/s9/s12 como GE siguen perdiéndose casi siempre.
- ST-3 hecho: enterFort/leaveFort (rules.js genFort), UI names/app, IA prior, test stack.
- 04:35 CIERRE: motor completo (reglas, combate, eventos, escenarios 0-13, stacking, fort enter/leave), IA easy/medium/hard (v14), UI web en web/dist (node web/build.js). 13/13 tests ok. Medidas IA en ai/REPORT.md. Pendiente opcional: hard (64% vs medium, objetivo 65%), dudas en RULES_DOUBTS.md, verificación humana de fila Light Mortars y moral Engineer. No publicado (esperar orden del usuario).

## QA de terreno (2026-11-09)
- data/TERRAIN_QA.md + TERRAIN_QA_LOG.md; originales en data/terrain_orig/; reproducible con tools/qa_apply.py. Check de consistencia: python3 tools/terrlib.py. engine/ sin tocar. Tests terrain/los/hex/data/scen/state OK.

## 2a QA de terreno (2026-11-09)
- data/TERRAIN_QA2.md (criterios y resultados) + TERRAIN_QA2_LOG.md (244 cambios, generado). Backup previo en data/terrain_qa1/ y data/scenarios/s0.qa1.json. Reproducible: python3 tools/qa2_apply.py (decisiones manuales en tools/qa2_fixes.py). Test nuevo: test/terrain_data.test.js.
- Resumen: mapa 13 -7 aristas bocage (puertas, clave bocageGaps); mapa 7 tankObstacle reconstruido (33); centerOnArtwork corregido en mapas 1,3,4,5,6,7,8,11,12; fullArtworkSides recalculado (umbral 0.91); s0 objetivos = 7 impresos. engine/ sin tocar (sin bugs evidentes). No publicado.

## Cobertura UI tras auditorías (2026-11-09)
- test/ui_coverage.test.js: partidas aleatorias en s0-s13 (3 semillas, una con eventos) + acciones sintéticas; exige etiqueta ES para toda acción/handler, campo, ventana pending (mensaje en promptInfo), evento del registro, orden, marcador, impacto; sin 'undefined'/'NaN'/'[object'.
- Arreglado en web/src: barrageRoll (sin unit -> 'undefined'), accuracy (landed null), eventos reinforce/rocketBonus, campos discard/melee/rocket/flameTarget/id, etiquetas special (LMG/APCR/HEAT/SMOKE/FLAME), target nulo = melé, selector de flameTarget en mapa, dado único '2=2', BUG e2e: el asistente añadía `facing` a placeConcealed (el motor lo rechaza, bucle infinito en s5 GE) -> solo deploy pide orientación.
- e2e Playwright (scratchpad/w/e2e4.js): s2, s5, s12 medio, 60 jugadas por clic cada uno, escritorio y móvil, 0 errores/avisos de consola, sin textos 'undefined'. Engine/ai sin cambios.

## IA v3 (2026-11-09, tras auditorías del motor) — ver ai/REPORT.md
- Bug de la IA corregido: la guarda anti-bucle vetaba cualquier acción idéntica repetida 3 veces EN EL TURNO (begin, endOrder, passReaction, activate...), de modo que desde la 4ª orden de cada turno la IA quedaba forzada a acciones malas (p. ej. deployPlatoon). Ahora sólo se limitan las acciones con riesgo de bucle (LOOPY) por orden. Esto invalida los pesos v14 entrenados antes.
- ENGINE (no editado) BUG: `payEnabler`/`pickDiscard` (rules.js ~68, 805) descarta por defecto la ÚLTIMA carta de la mano; si esa carta es la de Bazooka/Panzerfaust/RPzB elegida en `rocket` (+1D) junto a una acción especial (LMG/FLAME...), `discardCard` falla con "card not in hand" y la acción que `legalActions` ofrecía es rechazada (ocurre en returnFire/opFire/fire; lo provoca un jugador aleatorio). Sugerencia: en `pickDiscard` excluir `a.rocket` o descontar la carta de rocket de la mano antes. La IA lo evita fijando `discard` explícito (`AI.fixDiscard`); `ai/match.js` reintenta con otra acción legal si el jugador aleatorio la elige.
- Reglas de escenario que la IA usa: s7 D (sólo unidades Rifle voltean objetivos, permanente => se dividen los pelotones Rifle y cada escuadra va a un objetivo; los objetivos asegurados salen de las metas), alambradas (a pie sólo se entra/sale con orden de Avance, 43.5 => la IA elige Advance cuando hay unidades junto a alambre), s12 (GE: metas dinámicas = hexes meta con unidades US; el impacto sobre fresca en hex meta vale x2.5), 6.52 `faceRevealed` (sólo cambia la orientación por defecto si cubre más valor), fortificaciones (`enterFort` +, `leaveFort` -), con VP por unidad eliminada se evita dividir pelotones (cada escuadra eliminada da 1 VP al rival).
- Pesos por escenario/bando: `weights.json` -> `scen["<sc>:<bando>"]` (sobrescribe claves del prior). Se ajustan con `node ai/train_scen.js --sc 1,7 --side US` (ES, validación fija 30000+, guardado sólo si z pareado > 1,28).
- Observación de motor: en s6 el GE gana 6 VP por objetivo pero el US gana 1 VP por CADA escuadra eliminada (dividir pelotones triplica el coste); no es un bug, pero explica por qué atacar con muchas escuadras pierde.

## Fix de motor: descarte de especial vs Bazooka y escenario 11 (2026-11-09)
- rules.js `pickDiscard(S, side, wanted, exclude)`: el descarte de la acción especial (`payEnabler`) excluye la carta de rocket (+1D) de la misma acción (antes por defecto la última de la mano, que podía ser el Bazooka -> "card not in hand"). Test: test/regress.test.js (caso 4) y test/legal_consistency.test.js (14 escenarios x 10 semillas, ~170k acciones ofrecidas, 0 rechazadas). El bug de NOTES/REPORT queda resuelto (fixDiscard de la IA ya no es necesario).
- s11: los círculos "2/3/5/7" del PDF son turnos TRAS el inicio (inicio=turno 5): refuerzos en turnos 7, 8, 8, 10, 12 (coincide con los marcadores de refuerzo del VASSAL en la pista). data/scenarios/s11.json tenía arrivalTurn 2/3/3/5/7 => 27 unidades US (I, E&F, L, F&G) NO llegaban nunca (turnos <= inicio) y sólo Shaw (turno 7). Corregido (+ snapshot de data.test.js). Éste era el motivo principal de que el US no ganase.
- Hidden (6.51/6.52): ningún marcador Hidden puede quedar vacío (genPlacement: no se despliega a la vista ni se apilan ocultas si quedaría un Hidden sin unidad). En s11 (12 Hidden = 12 unidades) todo el despliegue alemán es oculto, 1 unidad por Hidden. test/s11.test.js (9 casos).
- Verificado sin desviaciones: cabecera, objetivos (G22 N17 I14 K14 I1 O2, Control GE), +3/-3 por objetivo, VP elim 3/1, SD 13 (2d10 < turno), 11.B (H0, 10 hexes, MG, una por actividad), 11.C (+12 desde I14/K14), zonas de entrada y zona GE (trinchera + <=2 de I1/O2), N17 accesible. Dudas: el coste de iniciativa del Fields of Fire usa el estado de mando de I1 (el reglamento sólo dice "como siempre").
- Pesos de IA `s11:US` entrenados con el motor erróneo: reentrenar (`node ai/train_scen.js --sc 11 --side US`).

## Verificación de escenarios 0-13 vs PDF (2026-11-09)
- data/SCENARIO_VERIFY.md + test/scen_verify.test.js. Círculos = turno absoluto (60.53) salvo s11 (relativo, ya corregido; JSON con `circle`/`circleRelativeTo`). Corregido: orden de despliegue por escenario (`setupOrder`: GE primero en s3,4,5,8,9,10,11), mano GE de s2 (3 en vez de 6), Control inicial de s1/s2/s3, evento wp en web/src/names.js. Todos los tests pasan. No publicado.
- Pesos IA: s8-s11 cambian de bando que despliega primero; los pesos de escenario entrenados antes pueden quedar ligeramente desfasados (reentrenar s11:US ya estaba pendiente).

## hard v3 (2026-11-09)
- ai/ai.js: chooseHard v3 (muestras comunes + determinización + reacción del rival + prueba pareada contra el prior), v1/v2 conservadas (`opts.algo`). ai/value_fit.js: ajuste logístico de la evaluación (no adoptado: sin mejora medible). Web: hard 250-2000 ms (web/src/ai.js).
- ENGINE (aviso): el motor cambió (setupOrder s3,4,5,8,9,10,11, refuerzos s11); pesos por escenario (`scen`) posiblemente desfasados; reentrenar. Engine sin editar.

## Reentrenamiento tras cambios de motor (2026-11-09, ver ai/REPORT.md)
- Medición previa (semillas 50000+, 84 partidas): medium vs random 83,3%, vs easy 76,2%: sin regresión. s11 US sigue 0/3 (el marcador de VP del GE empieza en 12: el US necesita >12 VP netos, es decir ~5 de 6 objetivos y pocas bajas; las partidas acaban por muerte súbita con GE +9).
- train.js (valBase 30000, 16 min) y train_scen.js (s11 US; s6,9,12 GE; s1,7,10 US): ninguna mejora significativa (z<1,28), pesos siguen en v18. Los pesos de escenario no estaban desfasados de forma medible (s1,7,10 US 87,5% vs random en validación 30000+).
- Hard con función de valor por escenario/bando (value_fit.js fit2, 32k muestras de 168 partidas medium-vs-medium): logloss en hold-out 0,34 vs 0,97 de la evaluación actual, pero en juego NO mejora (39% vs medium con 28 partidas a 250 ms, frente a 46% de hard actual con 56): no adoptada (opts.evalHard opcional).
- ENGINE: sin bugs nuevos.

## Cierre (2026-11-09)
- s11: VP inicial GE=12 confirmado en el PDF de escenarios ("12 (German side of 0)"); es correcto. s11 como US es muy duro (documentado, no es un error de datos).
- dist reconstruido (engine 1219 KB, 279 imágenes), 24 test/*.test.js OK, e2e Playwright desktop+móvil sin errores de consola.
- Pendiente opcional: hard ≈ medium. NO publicado ningún artefacto (a la espera de la orden del usuario).
- Autoentrenamiento (2026-11-09): web/src/train.worker.js + FFAI.online.selfPlay + botón "Entrenar IA (IA contra IA)" en Ajustes. Partidas medium-vs-medium (eps 6%) en Web Worker, paso TD por bando, pesos guardados en localStorage (clip ±0.8 sobre la base). Probado en Playwright (4 partidas, pesos cambian). Sin publicar.
- Botón ◌ (#z-tok) en la barra del mapa: oculta/muestra fichas y marcadores (board.setHideTokens). Probado con Playwright.
- Ajustes → 'Confirmar mis acciones' (prefs.confirmActions, off por defecto): doAction muestra resumen (FFN.describe) con Confirmar/Cancelar antes de doActionNow; también en 2 jugadores; no afecta a la IA. Probado con Playwright.
- Reglas en la app: rules/*.pdf -> dist/rules (páginas JPG + índice de texto), visor web/src/rules.js (botón 📖 Reglas en barra y menú; búsqueda, navegación, girar). Sin publicar.
- FAQ contextual: web/src/faq.js (resúmenes por acción), botón ❓ FAQ en la barra y en el diálogo de confirmación; enlaza al visor de reglas. Cubre acciones principales; resto con alias o sin ficha.
- Rastro del rival: app.js rivalTrail() (hist.side), dibujo en board.js, tarjeta #trail, botón 👣 y ajuste 'trail'. Sólo muestra lo visible al jugador (niebla).
- Offline: PWA (manifest, icons, sw.js precaché; build.js), LEEME.txt, ff29-offline.zip (carpeta FF29/). Probado offline con Playwright (worker IA y reglas ok).
- UI: doble pulsación en cartas (zoom) y en hex (desglose de unidades); animación de deslizamiento de fichas (board.slide); menú con partidas guardadas (7 ranuras); móvil horizontal: mapa a pantalla completa (ancho), ☰ menú, 📋 panel y barra 'Acciones' desplegable. Probado Playwright móvil 844x390 / 390x844.
- Partida en línea WebRTC sin servidor: web/src/net.js (códigos oferta/respuesta, STUN público opcional), integración en app.js (mode 'net', netSend/netStart/netDialog; sin deshacer; cargar guardado net -> hot). Probado con 2 contextos Playwright (conexión, bandos, jugada sincronizada).
- Auditoría IA-vs-IA (tools/audit_selfplay.js): 672 partidas (14 esc x 12 semillas x easy/medium) + 8 hard: 680/680 OK (invariantes, legalidad, pureza de apply, determinismo por replay, fin de partida).
- Equilibrio de bandos: ai/calibrate.js + handicap en weights.json (prob. de jugada al azar del bando favorecido, tope 0.30). Medium: espejo 84 partidas, escenarios entre 25-75% de 3/14 a 7/14 (desv. 0.36->0.27). Easy: sin mejora medible, tabla vacía. Escenarios estructuralmente desequilibrados (p.ej. 1,3,7,8,11,13 GE; 2,12 US) no se corrigen.

## Tutoriales (2026-11-09)
- web/src/tutorial.js (+ estilos al final de style.css): menú 🎓 «Aprender a jugar» (botón en el menú de inicio y en la cabecera) con 9 lecciones de conceptos (31 diapositivas, textos basados en el Reglamento con la regla entre corchetes; progreso en localStorage `ff29.tut.done`) y «Partida guiada» (escenario 0, EE. UU. vs IA fácil, semilla 1944, `cfg.tutorial=true`).
- Entrenador (#coach): `FFTutorial.update()` se llama desde refresh(); `situation()` decide el mensaje según el estado real (dar orden, preparar/activar, ejecutar Mover/Asalto/Avance/Fuego/Reagrupar/Apoyo, reacciones opFire/returnFire/francotirador/humo, asistente en curso, turno del rival, fin). Resalta botones de acción por `data-t` (clase `coach-hl`), enlaza al FAQ (`FFApp.faq`) y muestra lista de misiones (dar orden, activar, mover, disparar, objetivo, turno). Textos largos se despliegan la primera vez (`ff29.tut.seen`) y con «Más».
- Probado con Playwright escritorio y móvil (partida guiada jugada por script, 0 errores de consola). No publicado.

### Tutoriales, ampliación (2026-11-09)
- 4 partidas guiadas (GUIDED en tutorial.js; cfg.tutorial = id): g1 esc.0 EE. UU., g2 esc.0 Alemania, g3 esc.1 «Emboscada» como Alemania (despliegue con marcadores de avistamiento/ocultar; misiones propias), g4 esc.7 EE. UU. Se muestra el briefing (`pre`) hasta la primera acción del jugador.
- 13 lecciones (nuevas: vehículos y cañones, visión y terreno, marcadores de avistamiento, consejos de estrategia). Coach cubre además despliegue, melé, francotirador (respuesta), eventos, segunda pasada y «¡Vamos!».
- Probado con Playwright (g2/g3/g4 jugadas por script, sin errores). No publicado.

### Retos con punteros sobre el mapa (2026-11-10)
- board.js: `m.coach = {units:[{id,label}], hexes:[{hex,label}]}` dibuja anillo verde + flecha animada con etiqueta (escala con el zoom). app.js: `mkState(cfg)` (createState + `FFTutorial.prepare` si `cfg.challenge`), usado en newGame y al recargar partidas; `update()` del coach se llama antes de renderBoard y `FFTutorial.pointers()` alimenta el tablero.
- Reto c1 «Mover y disparar» (GUIDED con `ch`): escenario 0, EE. UU., seed 77; prepare() coloca u4 (pelotón) en E4 y la MG34 u14 en H6 (agotada, sin fuego de oportunidad), `init=±10` para que el jugador empiece. `challengeSit()` deduce los 9 pasos del estado real (orden Movimiento → activar → comenzar → mover a F4 → terminar → orden Fuego → activar → comenzar → disparar) y se adapta si te desvías; ptr sobre unidad/hex. En partidas guiadas normales también se señala una unidad a activar.
- En móvil el briefing y las misiones quedan tras «Más ▾» para no tapar el mapa.
- Probado con Playwright (reto completo por script, escritorio + captura móvil). No publicado.
- Reto c2 «Reagrupar» (ch.kind='rally'): u5 en D3 (bosque, cobertura) con marcador `Pinned/Immobilized` (rally 8; sale del cup), seed 78, init ±10. `rallySit()`: orden Reagrupar → activar → comenzar → reagrupar → ¡superado! al quitar el marcador; si falla, anima a repetir. Probado con Playwright (completo por script; el camino de fallo no se ha ejercitado). No publicado.

## Retos por bloques (c3–c6)
- `ch.kind:'blocks'` en tutorial.js: `setup` (unidades/marcadores colocados), `pre` (pasos libres previos), `blocks` (orden → activar → [prep] → comenzar → acción), `labels` (misiones) y `success`. `blockSit()` deduce el paso del estado real.
- c3 Avance+objetivo F5, c4 Mando (activar gratis), c5 Dividir pelotón (requiere activar antes), c6 Cuerpo a cuerpo. Apoyo/carta no incluido: sin mano con `playAsset` legal en el escenario 0.
- Cada lección enlaza a sus retos (PRACTICE). Test: /tmp/cb.js <id>.

## Adaptación de la IA al estilo del rival (ai/adapt.js)
- `FFAI.adapt`: cuenta las jugadas del humano (fuego / movimiento / reagrupar + órdenes dadas), mezcla a priori neutro + historial (localStorage `ff29.ai.adapt.v1`) + partida actual; confianza creciente. `weightsFor(W, side, level)` devuelve copia de pesos con evalW/evalHard retocados (±20 %, nivel medio/difícil). Se aplica en web/src/ai.js (worker: `weights`; hilo principal: `opts.weights`).
- app.js: observa en doActionNow (solo modo IA, jugadas del humano), `begin()` en newGame, `rebuild()` al cargar partida, `end()` al terminar. Ajustes → IA: casilla, estilo detectado y reinicio.
- Banco: `MIX=0.7 node test/adapt.bench.js 25 medium 0 1 2` (IA con/sin adaptación vs rivales de estilo fijo mezclados con IA media). Resultados con ganancia 1.6 y tope ±35 %: tirador 0.893 vs 0.887 (150 partidas), avanzador 0.903 vs 0.931 y pasivo 0.875 vs 0.889 (72 partidas cada uno): diferencias dentro del ruido, sin mejora demostrada (la IA ya gana ~89 % a estos rivales). Por prudencia se bajó a ganancia 0.9 y tope ±20 % (no re-medido). La adaptación es un ajuste suave, no una ventaja probada.
- c7 Apoyo de mortero: la carta 4 (Light Mortars) SÍ está en la mano inicial de EE. UU. en el escenario 0; solo faltaba que un pelotón fresco (spotter u4 en F4) viera un hex enemigo (u14 en H6) a 2–24 hexes. Orden Asset sin activar; `playAsset` termina la orden sola. Opciones de bloque nuevas: `noActivate`, `len`, `wiz` como objeto por campo del asistente.
- c8 Tanque contra blindado: u1 (M4A1) en F4 dispara con AP al StuG u12 (movido a H6, agotado).
- Siguen sin reto: visión/LOS, unidades ocultas (solo en g3), fuego de oportunidad/respuesta.
- c9 Fuego de oportunidad / c10 Fuego de respuesta (GE humano, seed 86): `ch.script` ejecuta acciones del rival (R.apply) en `prepare()` hasta dejar el `pending` opFire/returnFire; `ch.react:true` hace que blockSit gestione también los pendientes. Reto c10 depende de la tirada con seed 86 (el MG no queda impactado).
- c11 Esconder una unidad (escenario 1, GE): `ch.autoPlace` coloca automáticamente despliegue y marcadores (primera acción legal) hasta que `hide` es legal.
- c12 Línea de visión: usa `FFEngine.require('./los.js').hasLOS` (ctx.los) para señalar el obstáculo (`blockedAt`) y los hexes con visión.
- Si el rival termina la acción y ya se ha cumplido el reto, el coach muestra el éxito aunque juegue la IA.


## Auditoría de reglas 6 (2026-11-13)
6 auditores independientes (A–F) contrastaron el motor con rulebook/playbook (data/rules_text, test/audit6_*.test.js, engine/AUDIT6_*.md). Los BUG confirmados se corrigieron (lista en engine/RULES_DOUBTS.md, sección "Auditoría 6"); los `known` ya corregidos pasan como OK. La corrección de mayor alcance: orientación N/E/S/W por mapa según la brújula impresa (zones.js COMPASS_RIGHT). Quedan abiertos los puntos documentados (movimiento en grupo sin vehículo, carretera mejorada s12, varios DOUBT). No se puede asegurar el 100 %: lo aquí listado es lo verificado y lo que sigue pendiente.

## Crest lines desde el arte (2026-11-13)
Petición del usuario: no tratar la depresión como suelo; sacar las crestas del mapa. `tools/crest.py N [preview.png]` clasifica el color base (G-R≈13 depresión, brillo para colina) y escribe `data/crest/mapNN.json` (RLE por filas, escala 4) para los mapas con relieve (2,3,4,5,6,8). `hex.loadMap` lo carga en `map.crest`; `los.crestCheck` aplica 24.512/24.513 sobre la cuerda. web/build.js empaqueta data/crest. Tests: los.test.js, audit6_B (A6B-1 ya no es DOUBT). Efecto: p.ej. mapa 3, 11.655 de 23.220 pares de hexes quedan sin LOS por cresta.

## s12 carretera mejorada (2026-11-13)
data/extra.json s12.improved completado desde el arte (gris vs. tierra en cada lado de carretera); victory.js usa sólo improvedHex12. Test: audit6_F (sin BUG conocidos).

## Dudas de interpretación resueltas (2026-11-13)
Ver engine/RULES_DOUBTS.md "Dudas resueltas" y test/doubts.test.js. Nuevos campos de acción: `fateReroll.group/of`, `move/advance.noFort`. UI: botón "Repetir otra tirada…" (app.js pickReroll), etiquetas en names.js.

## Movimiento en grupo (2026-11-13)
rules.js genMove: grupos generales por hex (35 §3); `move` asigna combinedArms según capacidad (35.3). Tests audit5/audit6_E actualizados (antes asumían que sólo se agrupaba con blindado).

## Auditoría 7
Ver engine/RULES_DOUBTS.md «Auditoría 7». Nueva acción setupDeploy (60.51). Tests: audit7_G/H/J. Pendiente: informe de la auditoría I (invariantes/fuzz).

- Lista consolidada y vigente de pendientes: engine/PENDIENTES.md.

## 2026-11-30 — IA con más autoaprendizaje + vídeo/cámara/deshacer por azar
- ai/ai.js: DEF_PRIOR gana wRetreat/wSacrifice/wForce/wDefObj/wAtkObj/wFuture, k* (constantes antes fijas) y temp_move/fire/order/act/other; pickFrom() muestrea entre las mejores opciones con T aprendida (mín. 0,12) en easy/medium/hard. Entrenando v19 con ai/train.js (log: ai/train_stdout_v19.log; backup v18 en scratchpad/weights.v18.json).
- web: x½/x1 en repetición del rival (prefs.rpPace) y en turno IA (prefs.aiPace) + cámara guía (board.follow, prefs.aiFollow); botón #b-undopt = deshacer hasta el último azar del rival en mi turno (reseed de rngState).
- Sin publicar (espera "Publica").

## 2026-11-30 — Visor de documentos PDF (sin publicar)
- web/src/rules.js reescrito: pdf.js (dist/pdfjs/, precaché) dibuja los PDF originales en canvas; desplegable de documento (Reglamento, Playbook, Escenarios, Hoja de ayuda), buscador por palabra en todos los documentos (índice pdftotext por página en rules/index.js), ▲▼ entre resultados, resaltado en la página, zoom, giro, ir a página.
- rules/: rulebook.pdf, playbook.pdf, scenarios.pdf (re-guardado con pikepdf: 30→10 MB, mismo render), playaid.pdf (FF-29_PlayAid.jpg del .vmod envuelto con pdf-lib). build.js ya no genera páginas WebP. Requiere http(s) (import() de módulo; no funciona desde file://).
- Probado en Playwright iPhone 14 Pro (abrir, buscar «bocage», resaltado, cambiar de documento). No probado en un iPhone real.
