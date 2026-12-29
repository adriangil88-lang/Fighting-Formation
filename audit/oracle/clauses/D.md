# Cláusulas del bloque D — datos vs fuentes (contadores, cartas, hit markers, extra.json, escenarios, hoja de ayuda, terreno)

Generado por `node audit/oracle/clauses/D.src.js`. Clases: DINAMICA=check en cada paso o estático; SETUP=init; FIN=end; ELECCION-JUGADOR; FLAVOR; LIMITE=en limits.json con `-WEAK`. Fuentes: imágenes del vmod, playaid.pdf, Playbook, mapas.

| ID | Fuente | Cita | Clase | Dónde se comprueba |
|---|---|---|---|---|
| D.U-set | Contadores (vmod *_SQ/*_PL_front/back.png) | Los 86 contadores del vmod (46 escuadras/vehículos + 40 pelotones) son exactamente las claves de units.json | DINAMICA | checks/D.js unitsStatic |
| D.U-set-n | Contadores (vmod *_SQ/*_PL_front/back.png) | 46 contadores SQ y 40 PL; 86 claves en units.json | DINAMICA | checks/D.js unitsStatic |
| D.U-fp | Contadores (vmod *_SQ/*_PL_front/back.png) | Fuerza de fuego AP/HE y alcance impresos (frente y dorso) = units.json (excepto la imagen errónea de US_M5A1_PL dorso) | DINAMICA | checks/D.js unitsStatic |
| D.U-rof | Contadores (vmod *_SQ/*_PL_front/back.png) | ROF impreso del frente = units.json | DINAMICA | checks/D.js unitsStatic |
| D.U-spd | Contadores (vmod *_SQ/*_PL_front/back.png) | Velocidad y modo de movimiento (leg/wheel/track) del dorso = units.json | DINAMICA | checks/D.js unitsStatic |
| D.U-def | Contadores (vmod *_SQ/*_PL_front/back.png) | Blindaje (con subíndices de flanco) y moral de ambas caras = units.json | DINAMICA | checks/D.js unitsStatic |
| D.U-sp | Contadores (vmod *_SQ/*_PL_front/back.png) | Letras de acción especial (A APCR, H HEAT, L LMG, S smoke, F flame) = units.json | DINAMICA | checks/D.js unitsStatic |
| D.U-arc | Contadores (vmod *_SQ/*_PL_front/back.png) | Símbolo de arco de fuego (strict/loose) = units.json | DINAMICA | checks/D.js unitsStatic |
| D.U-kind | Contadores (vmod *_SQ/*_PL_front/back.png) | Tipo de unidad (inf/gun/vehicle) = units.json | DINAMICA | checks/D.js unitsStatic |
| D.U-size | Contadores (vmod *_SQ/*_PL_front/back.png) | Tamaño squad/platoon según el sufijo y la imagen (PL) | DINAMICA | checks/D.js unitsStatic |
| D.U-side | Contadores (vmod *_SQ/*_PL_front/back.png) | Bando de cada contador (US/GE) = units.json | DINAMICA | checks/D.js unitsStatic |
| D.U-share | Contadores (vmod *_SQ/*_PL_front/back.png) | Una unidad y su pelotón comparten bando y tipo | DINAMICA | checks/D.js unitsStatic |
| D.U-kind-phys | Rulebook 3.x / contadores | Las unidades de infantería tienen modo leg y sin blindaje; los vehículos tienen blindaje y modo wheel/track; los cañones sólo tienen velocidad de arrastre | DINAMICA | checks/D.js unitsStatic |
| D.U-inv | Contadores (vmod *_SQ/*_PL_front/back.png) | Ningún contador tiene en el dorso menos FP que en el frente | DINAMICA | checks/D.js unitsStatic |
| D.U-m5a1 | Contadores (vmod *_SQ/*_PL_front/back.png) + Playbook | US_M5A1_PL dorso 14^7 / 14^4 (imagen del vmod errónea: copia de la escuadra 11/11; el resto de pelotones +3 en ambas caras) | DINAMICA | checks/D.js unitsStatic (BUG corregido en engine/build_units.py) |
| D.U-m5a1-WEAK | Contadores (vmod *_SQ/*_PL_front/back.png) | US_M5A1_PL dorso: imagen errónea del vmod; sólo se puede acotar | LIMITE | limits.json D.U-m5a1-WEAK |
| D.U-pl-delta | Contadores (vmod *_SQ/*_PL_front/back.png) | El pelotón suma el mismo FP a la escuadra en ambas caras (39 de 40) | DINAMICA | checks/D.js unitsStatic |
| D.U-m5-3in-WEAK | Contadores (vmod *_SQ/*_PL_front/back.png) | M5 3-inch PL: HE +2 frente / +3 dorso tal como impreso | LIMITE | limits.json D.U-m5-3in-WEAK |
| D.U-eng | Playbook 44.5 p.9 | Engineer PL dorso "18² 6 11": moral 11 | DINAMICA | checks/D.js unitsStatic |
| D.U-eng-WEAK | Contadores (vmod *_SQ/*_PL_front/back.png) + Playbook p.9 | Engineer dorso: moral 10 (imagen) o 11 (Playbook) | LIMITE | limits.json D.U-eng-WEAK |
| D.U-arc-none-WEAK | Contadores (vmod *_SQ/*_PL_front/back.png) | AA Jeep y Mack Truck sin símbolo de arco | LIMITE | limits.json D.U-arc-none-WEAK |
| D.U-unhook | Rulebook 35.x | Los cañones con transporte tienen el mismo bando que su transporte | DINAMICA | checks/D.js unitsStatic |
| D.U-fire | Rulebook 34.1 / 44.1 / 44.3 / 24.56 | La FP del evento fire es la impresa en el contador (AP/HE según munición), +9-rango con APCR, +8 con HEAT, ±2 sólo por desnivel/cresta | DINAMICA | checks/D.js step |
| D.U-fire-exact | Rulebook 34.1 | FP del disparo exactamente = impresa (+APCR/HEAT) cuando no hay modificador de elevación | DINAMICA | checks/D.js step |
| D.U-defense | Contadores (vmod *_SQ/*_PL_front/back.png) | El valor de defensa del evento defense figura en el contador (blindaje o moral de alguna cara) | DINAMICA | checks/D.js step |
| D.I-md5 | vmod / jugar/img | Las 236 imágenes leídas del vmod (contadores, cartas, Hit_*) son byte-idénticas a las de jugar/img | DINAMICA | checks/D.js imagesStatic |
| D.I-keys | vmod / jugar/img | Cada clave de units.json tiene sus 4 imágenes (SQ/PL front/back) | DINAMICA | checks/D.js imagesStatic |
| D.I-cards | vmod / jugar/img | 54 imágenes de carta | DINAMICA | checks/D.js imagesStatic |
| D.C-set | Cartas (vmod US29_cardNN.jpg) | 54 cartas de activo en assets.js, números 1-54 | DINAMICA | checks/D.js cardsStatic |
| D.C-side | Cartas (vmod US29_cardNN.jpg) | Bando de cada carta (US 1-34, GE 35-54) | DINAMICA | checks/D.js cardsStatic |
| D.C-title | Cartas (vmod US29_cardNN.jpg) | Título de cada carta | DINAMICA | checks/D.js cardsStatic |
| D.C-kind | Cartas (vmod US29_cardNN.jpg) | Tipo order/reaction de cada carta | DINAMICA | checks/D.js cardsStatic |
| D.C-smoke | Cartas (vmod US29_cardNN.jpg) | Smoke impreso (WP "2" US / 5) de cada carta | DINAMICA | checks/D.js cardsStatic |
| D.C-acc | Cartas (vmod US29_cardNN.jpg) | Accuracy (+6/+12) impresa de cada carta de barrage | DINAMICA | checks/D.js cardsStatic |
| D.C-fp | Cartas (vmod US29_cardNN.jpg) | FP y alcances impresos: SR 2-24, Bazooka 17 r1-2, Panzerfaust 41 adyacente, RPzB 33 r1-2 | DINAMICA | checks/D.js cardsStatic |
| D.C-air | Cartas (vmod US29_cardNN.jpg) | Cartas de apoyo aéreo: tipo y valores impresos | DINAMICA | checks/D.js cardsStatic |
| D.C-misc | Cartas (vmod US29_cardNN.jpg) | Resto de campos impresos (cantidad de cartas a robar, bonificaciones, efectos de Let's Go, etc.) | DINAMICA | checks/D.js cardsStatic |
| D.C-count | Playbook p.45 | Recuento de cartas por bando: US 34 / GE 20 (las 45 de cada tipo) | DINAMICA | checks/D.js cardsStatic |
| D.C-deck | Playbook p.45 | El mazo de cada bando contiene las cartas de su bando | DINAMICA | checks/D.js cardsStatic |
| D.C-smoke-n | Cartas (vmod US29_cardNN.jpg) | Cartas con Smoke: mapa explícito verificado contra las imágenes | DINAMICA | checks/D.js cardsStatic |
| D.C-smoke-eng | Cartas (vmod US29_cardNN.jpg) | Smoke del motor = smoke impreso en la carta | DINAMICA | checks/D.js cardsStatic |
| D.C-shot | Cartas Bazooka 17 / Panzerfaust 41 / RPzB 33 | El evento assetShot dispara con la FP impresa de la carta | DINAMICA | checks/D.js step |
| D.H-face | Marcadores de impacto (vmod Hit_*.png, buildFile.xml) | Las 10 caras (INF/VEH) de marcador de impacto = hits.js | DINAMICA | checks/D.js hitsStatic |
| D.H-pairs | Marcadores de impacto (vmod Hit_*.png, buildFile.xml) | Las 15 parejas (cara frente/dorso) y su recuento = CardSlots del vmod | DINAMICA | checks/D.js hitsStatic |
| D.H-78 | Marcadores de impacto (vmod Hit_*.png, buildFile.xml) | Total 78 marcadores en la copa (buildFile.xml) | DINAMICA | checks/D.js hitsStatic |
| D.H-78-WEAK | Marcadores de impacto (vmod Hit_*.png, buildFile.xml) / scenarios 60.23 | La copa tiene 78 (vmod) o 80 (escenarios 60.23) marcadores | LIMITE | limits.json D.H-78-WEAK |
| D.H-rally | Marcadores de impacto (vmod Hit_*.png, buildFile.xml) | Cada cara de marcador de impacto lleva el valor de Rally impreso | DINAMICA | checks/D.js hitsStatic |
| D.H-sides | Marcadores de impacto (vmod Hit_*.png, buildFile.xml) | Marcadores de infantería frente a vehículos según el tipo de la unidad | DINAMICA | checks/D.js hitsStatic |
| D.X-entry3 | data/extra.json vs mapas/escenarios | Entrada 3 (hexes de entrada del mapa/escenarios) = imagen del mapa | DINAMICA | checks/D.js extraStatic |
| D.X-entry4 | data/extra.json vs mapas/escenarios | Entrada 4 (franja A y B) = imagen del mapa 4 | DINAMICA | checks/D.js extraStatic |
| D.X-entry4-WEAK | data/extra.json vs mapas/escenarios | Entrada 4: el hex P1 es dudoso en la imagen | LIMITE | limits.json D.X-entry4-WEAK |
| D.X-entry5 | data/extra.json vs mapas/escenarios | Entrada 5 = imagen del mapa | DINAMICA | checks/D.js extraStatic |
| D.X-entry11 | data/extra.json vs mapas/escenarios | Entrada 11 = imagen del mapa | DINAMICA | checks/D.js extraStatic |
| D.X-entry12 | data/extra.json vs mapas/escenarios | Entrada 12 = imagen del mapa | DINAMICA | checks/D.js extraStatic |
| D.X-s8 | data/extra.json vs mapas/escenarios | Escenario 8: hexes especiales de extra.json = transcripción independiente (S2) | DINAMICA | checks/D.js extraStatic |
| D.X-s8-sides | data/extra.json vs mapas/escenarios | Escenario 8: lados correctos | DINAMICA | checks/D.js extraStatic |
| D.X-s9B | data/extra.json vs mapas/escenarios | Escenario 9 B: hexes de extra.json = transcripción independiente (S3) | DINAMICA | checks/D.js extraStatic |
| D.X-s12-ns | data/extra.json vs mapas/escenarios | Escenario 12: líneas norte-sur de extra.json = imagen | DINAMICA | checks/D.js extraStatic |
| D.X-s12-paved | data/extra.json vs mapas/escenarios | Escenario 12: lados pavimentados de extra.json que la imagen detecta | DINAMICA | checks/D.js extraStatic |
| D.X-s12-paved-n | data/extra.json vs mapas/escenarios | Escenario 12: lados pavimentados de extra.json que la imagen no detecta, <= 4 | DINAMICA | checks/D.js extraStatic |
| D.X-s12-paved-WEAK | data/extra.json vs mapas/escenarios | Escenario 12: unos pocos lados pavimentados en banda "maybe" | LIMITE | limits.json D.X-s12-paved-WEAK |
| D.X-s12-aj-WEAK | data/extra.json vs mapas/escenarios | Camino Aldenhoven-Jülich de extra.json (35 hexes) vs imagen (31) | LIMITE | limits.json D.X-s12-aj-WEAK |
| D.S-keys | data/scenarios/*.json | Las claves de unidad de los 14 escenarios existen en units.json | DINAMICA | checks/D.js scenariosStatic |
| D.S-hex | data/scenarios/*.json | Los hexes de despliegue/objetivos existen en el mapa del escenario | DINAMICA | checks/D.js scenariosStatic |
| D.S-cnt | data/scenarios/*.json | Recuentos de unidades por bando/escenario coherentes | SETUP | checks/D.js scenariosStatic |
| D.S-cards | data/scenarios/*.json | Las cartas de activo del escenario existen y son del bando | SETUP | checks/D.js scenariosStatic |
| D.S-hdr | data/scenarios/*.json | Cabeceras: turno de muerte súbita <= 16, mapa válido, etc. | SETUP | checks/D.js scenariosStatic |
| D.P-cover | Hoja de ayuda (rules/playaid.pdf) | Cobertura de fortificaciones (bunker 8/11, pillbox 5/8, entrenchments 3/6) = FORTS del motor | DINAMICA | checks/D.js playaidStatic |
| D.P-stack | Hoja de ayuda (rules/playaid.pdf) | Límites de apilamiento de la hoja de ayuda | DINAMICA | checks/D.js playaidStatic |
| D.P-apertures | Hoja de ayuda (rules/playaid.pdf) | Aperturas/líneas de visión de la hoja de ayuda | DINAMICA | checks/D.js playaidStatic |
| D.P-roadwire | Hoja de ayuda (rules/playaid.pdf) | Roadblock y wire de la hoja de ayuda | DINAMICA | checks/D.js playaidStatic |
| D.P-dice | Hoja de ayuda (rules/playaid.pdf) | Modificadores de dados de la hoja de ayuda | DINAMICA | checks/D.js playaidStatic |
| D.P-ladder | Hoja de ayuda (rules/playaid.pdf) | Escalera de dados d6/d8/d10/d12 de la hoja de ayuda | DINAMICA | checks/D.js playaidStatic |
| D.T-set | Mapas (data/FF-29_Map-NN.jpg) | Los hexes de terreno de cada mapa son exactamente los del mapa; tipos válidos, niveles {-1,0,1}, carreteras con lados | DINAMICA | lib/d_terrain.js |
| D.T-fixed | Mapas (data/FF-29_Map-NN.jpg) | Correcciones del oráculo D: 9/K3 open; 2/M4,C3,C13,C14 open; 6/P5 woods | DINAMICA | lib/d_terrain.js (BUG de datos corregido) |
| D.T-review | Mapas (data/FF-29_Map-NN.jpg) | Tipo de terreno = clasificador ML independiente (5 pliegues) o revisión visual de las discrepancias (52 revisadas) | DINAMICA | lib/d_terrain.js |
| D.T-agree | Mapas (data/FF-29_Map-NN.jpg) | El clasificador ML independiente (5 pliegues, ExtraTrees) coincide con terrain/*.json >= 98% en tipo y >= 99,5% en nivel (4123 hexes) | DINAMICA | directed/D.js (ML, ~50 s) |
| D.T-type | Mapas (data/FF-29_Map-NN.jpg) | Toda discrepancia de tipo clasificador-json está revisada visualmente (lib/d_terrain_review.json) | DINAMICA | directed/D.js |
| D.T-level | Mapas (data/FF-29_Map-NN.jpg) | Toda discrepancia de nivel (-1/0/1) está revisada visualmente | DINAMICA | directed/D.js |
| D.T-woods | Mapas (data/FF-29_Map-NN.jpg) | Ningún hex open/field con >=600 px de bosque sin revisar (regla "cualquier parte del hex" = terreno más alto) | DINAMICA | directed/D.js |
| D.T-obj | Mapas (data/FF-29_Map-NN.jpg) / escenarios | Los hexes de objetivo marcados en el terreno = objetivos de los escenarios | DINAMICA | lib/d_terrain.js |
| D.T-doubt-WEAK | Mapas (data/FF-29_Map-NN.jpg) | Dudas de terreno: Q1 mapa 11, C5 mapa 8, arbustos, niveles G6/L2, intrusiones marginales | LIMITE | limits.json D.T-doubt-WEAK |

Total: 82 frases/bloques. DINAMICA=70, LIMITE=9, SETUP=3
