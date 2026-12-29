'use strict';
// Fuente de las cláusulas del bloque D (DATOS vs FUENTES): contadores, cartas, marcadores de impacto, extra.json, escenarios, hoja de ayuda y terreno de los mapas.
// `node audit/oracle/clauses/D.src.js` regenera D.md y valida cobertura (todo id de checks/D.js, lib/d_terrain.js y directed/D.js tiene cláusula y viceversa; los L tienen limits.json y -WEAK).
// Fuentes: imágenes del vmod (FightingFormations29_v1.0.1.vmod, md5 3f91a0bd463068addcf37d4be25033bd): contadores *_SQ/PL_front/back.png, cartas US29_cardNN.jpg, Hit_*.png, buildFile.xml; rules/playaid.pdf; Playbook p.9 y p.45; mapas data/FF-29_Map-NN.jpg.
// Clases: D=DINAMICA S=SETUP F=FIN E=ELECCION-JUGADOR X=FLAVOR L=LIMITE R=DINAMICA repetida en otro bloque
const CLS = { D: 'DINAMICA', S: 'SETUP', F: 'FIN', E: 'ELECCION-JUGADOR', X: 'FLAVOR', L: 'LIMITE', R: 'DINAMICA (otro bloque)' };
const UI = 'Contadores (vmod *_SQ/*_PL_front/back.png)', CI = 'Cartas (vmod US29_cardNN.jpg)', HI = 'Marcadores de impacto (vmod Hit_*.png, buildFile.xml)', XE = 'data/extra.json vs mapas/escenarios', PA = 'Hoja de ayuda (rules/playaid.pdf)', TE = 'Mapas (data/FF-29_Map-NN.jpg)';
const C = [
// ------------------------------------------------------------ unidades
['D.U-set', UI, 'Los 86 contadores del vmod (46 escuadras/vehículos + 40 pelotones) son exactamente las claves de units.json', 'D', 'checks/D.js unitsStatic'],
['D.U-set-n', UI, '46 contadores SQ y 40 PL; 86 claves en units.json', 'D', 'checks/D.js unitsStatic'],
['D.U-fp', UI, 'Fuerza de fuego AP/HE y alcance impresos (frente y dorso) = units.json (excepto la imagen errónea de US_M5A1_PL dorso)', 'D', 'checks/D.js unitsStatic'],
['D.U-rof', UI, 'ROF impreso del frente = units.json', 'D', 'checks/D.js unitsStatic'],
['D.U-spd', UI, 'Velocidad y modo de movimiento (leg/wheel/track) del dorso = units.json', 'D', 'checks/D.js unitsStatic'],
['D.U-def', UI, 'Blindaje (con subíndices de flanco) y moral de ambas caras = units.json', 'D', 'checks/D.js unitsStatic'],
['D.U-sp', UI, 'Letras de acción especial (A APCR, H HEAT, L LMG, S smoke, F flame) = units.json', 'D', 'checks/D.js unitsStatic'],
['D.U-arc', UI, 'Símbolo de arco de fuego (strict/loose) = units.json', 'D', 'checks/D.js unitsStatic'],
['D.U-kind', UI, 'Tipo de unidad (inf/gun/vehicle) = units.json', 'D', 'checks/D.js unitsStatic'],
['D.U-size', UI, 'Tamaño squad/platoon según el sufijo y la imagen (PL)', 'D', 'checks/D.js unitsStatic'],
['D.U-side', UI, 'Bando de cada contador (US/GE) = units.json', 'D', 'checks/D.js unitsStatic'],
['D.U-share', UI, 'Una unidad y su pelotón comparten bando y tipo', 'D', 'checks/D.js unitsStatic'],
['D.U-kind-phys', 'Rulebook 3.x / contadores', 'Las unidades de infantería tienen modo leg y sin blindaje; los vehículos tienen blindaje y modo wheel/track; los cañones sólo tienen velocidad de arrastre', 'D', 'checks/D.js unitsStatic'],
['D.U-inv', UI, 'Ningún contador tiene en el dorso menos FP que en el frente', 'D', 'checks/D.js unitsStatic'],
['D.U-m5a1', UI + ' + Playbook', 'US_M5A1_PL dorso 14^7 / 14^4 (imagen del vmod errónea: copia de la escuadra 11/11; el resto de pelotones +3 en ambas caras)', 'D', 'checks/D.js unitsStatic (BUG corregido en engine/build_units.py)'],
['D.U-m5a1-WEAK', UI, 'US_M5A1_PL dorso: imagen errónea del vmod; sólo se puede acotar', 'L', 'limits.json D.U-m5a1-WEAK'],
['D.U-pl-delta', UI, 'El pelotón suma el mismo FP a la escuadra en ambas caras (39 de 40)', 'D', 'checks/D.js unitsStatic'],
['D.U-m5-3in-WEAK', UI, 'M5 3-inch PL: HE +2 frente / +3 dorso tal como impreso', 'L', 'limits.json D.U-m5-3in-WEAK'],
['D.U-eng', 'Playbook 44.5 p.9', 'Engineer PL dorso "18² 6 11": moral 11', 'D', 'checks/D.js unitsStatic'],
['D.U-eng-WEAK', UI + ' + Playbook p.9', 'Engineer dorso: moral 10 (imagen) o 11 (Playbook)', 'L', 'limits.json D.U-eng-WEAK'],
['D.U-arc-none-WEAK', UI, 'AA Jeep y Mack Truck sin símbolo de arco', 'L', 'limits.json D.U-arc-none-WEAK'],
['D.U-unhook', 'Rulebook 35.x', 'Los cañones con transporte tienen el mismo bando que su transporte', 'D', 'checks/D.js unitsStatic'],
['D.U-fire', 'Rulebook 34.1 / 44.1 / 44.3 / 24.56', 'La FP del evento fire es la impresa en el contador (AP/HE según munición), +9-rango con APCR, +8 con HEAT, ±2 sólo por desnivel/cresta', 'D', 'checks/D.js step'],
['D.U-fire-exact', 'Rulebook 34.1', 'FP del disparo exactamente = impresa (+APCR/HEAT) cuando no hay modificador de elevación', 'D', 'checks/D.js step'],
['D.U-defense', UI, 'El valor de defensa del evento defense figura en el contador (blindaje o moral de alguna cara)', 'D', 'checks/D.js step'],
// ------------------------------------------------------------ imágenes
['D.I-md5', 'vmod / jugar/img', 'Las 236 imágenes leídas del vmod (contadores, cartas, Hit_*) son byte-idénticas a las de jugar/img', 'D', 'checks/D.js imagesStatic'],
['D.I-keys', 'vmod / jugar/img', 'Cada clave de units.json tiene sus 4 imágenes (SQ/PL front/back)', 'D', 'checks/D.js imagesStatic'],
['D.I-cards', 'vmod / jugar/img', '54 imágenes de carta', 'D', 'checks/D.js imagesStatic'],
// ------------------------------------------------------------ cartas
['D.C-set', CI, '54 cartas de activo en assets.js, números 1-54', 'D', 'checks/D.js cardsStatic'],
['D.C-side', CI, 'Bando de cada carta (US 1-34, GE 35-54)', 'D', 'checks/D.js cardsStatic'],
['D.C-title', CI, 'Título de cada carta', 'D', 'checks/D.js cardsStatic'],
['D.C-kind', CI, 'Tipo order/reaction de cada carta', 'D', 'checks/D.js cardsStatic'],
['D.C-smoke', CI, 'Smoke impreso (WP "2" US / 5) de cada carta', 'D', 'checks/D.js cardsStatic'],
['D.C-acc', CI, 'Accuracy (+6/+12) impresa de cada carta de barrage', 'D', 'checks/D.js cardsStatic'],
['D.C-fp', CI, 'FP y alcances impresos: SR 2-24, Bazooka 17 r1-2, Panzerfaust 41 adyacente, RPzB 33 r1-2', 'D', 'checks/D.js cardsStatic'],
['D.C-air', CI, 'Cartas de apoyo aéreo: tipo y valores impresos', 'D', 'checks/D.js cardsStatic'],
['D.C-misc', CI, 'Resto de campos impresos (cantidad de cartas a robar, bonificaciones, efectos de Let\'s Go, etc.)', 'D', 'checks/D.js cardsStatic'],
['D.C-count', 'Playbook p.45', 'Recuento de cartas por bando: US 34 / GE 20 (las 45 de cada tipo)', 'D', 'checks/D.js cardsStatic'],
['D.C-deck', 'Playbook p.45', 'El mazo de cada bando contiene las cartas de su bando', 'D', 'checks/D.js cardsStatic'],
['D.C-smoke-n', CI, 'Cartas con Smoke: mapa explícito verificado contra las imágenes', 'D', 'checks/D.js cardsStatic'],
['D.C-smoke-eng', CI, 'Smoke del motor = smoke impreso en la carta', 'D', 'checks/D.js cardsStatic'],
['D.C-shot', 'Cartas Bazooka 17 / Panzerfaust 41 / RPzB 33', 'El evento assetShot dispara con la FP impresa de la carta', 'D', 'checks/D.js step'],
// ------------------------------------------------------------ hit markers
['D.H-face', HI, 'Las 10 caras (INF/VEH) de marcador de impacto = hits.js', 'D', 'checks/D.js hitsStatic'],
['D.H-pairs', HI, 'Las 15 parejas (cara frente/dorso) y su recuento = CardSlots del vmod', 'D', 'checks/D.js hitsStatic'],
['D.H-78', HI, 'Total 78 marcadores en la copa (buildFile.xml)', 'D', 'checks/D.js hitsStatic'],
['D.H-78-WEAK', HI + ' / scenarios 60.23', 'La copa tiene 78 (vmod) o 80 (escenarios 60.23) marcadores', 'L', 'limits.json D.H-78-WEAK'],
['D.H-rally', HI, 'Cada cara de marcador de impacto lleva el valor de Rally impreso', 'D', 'checks/D.js hitsStatic'],
['D.H-sides', HI, 'Marcadores de infantería frente a vehículos según el tipo de la unidad', 'D', 'checks/D.js hitsStatic'],
// ------------------------------------------------------------ extra.json
['D.X-entry3', XE, 'Entrada 3 (hexes de entrada del mapa/escenarios) = imagen del mapa', 'D', 'checks/D.js extraStatic'],
['D.X-entry4', XE, 'Entrada 4 (franja A y B) = imagen del mapa 4', 'D', 'checks/D.js extraStatic'],
['D.X-entry4-WEAK', XE, 'Entrada 4: el hex P1 es dudoso en la imagen', 'L', 'limits.json D.X-entry4-WEAK'],
['D.X-entry5', XE, 'Entrada 5 = imagen del mapa', 'D', 'checks/D.js extraStatic'],
['D.X-entry11', XE, 'Entrada 11 = imagen del mapa', 'D', 'checks/D.js extraStatic'],
['D.X-entry12', XE, 'Entrada 12 = imagen del mapa', 'D', 'checks/D.js extraStatic'],
['D.X-s8', XE, 'Escenario 8: hexes especiales de extra.json = transcripción independiente (S2)', 'D', 'checks/D.js extraStatic'],
['D.X-s8-sides', XE, 'Escenario 8: lados correctos', 'D', 'checks/D.js extraStatic'],
['D.X-s9B', XE, 'Escenario 9 B: hexes de extra.json = transcripción independiente (S3)', 'D', 'checks/D.js extraStatic'],
['D.X-s12-ns', XE, 'Escenario 12: líneas norte-sur de extra.json = imagen', 'D', 'checks/D.js extraStatic'],
['D.X-s12-paved', XE, 'Escenario 12: lados pavimentados de extra.json que la imagen detecta', 'D', 'checks/D.js extraStatic'],
['D.X-s12-paved-n', XE, 'Escenario 12: lados pavimentados de extra.json que la imagen no detecta, <= 4', 'D', 'checks/D.js extraStatic'],
['D.X-s12-paved-WEAK', XE, 'Escenario 12: unos pocos lados pavimentados en banda "maybe"', 'L', 'limits.json D.X-s12-paved-WEAK'],
['D.X-s12-aj-WEAK', XE, 'Camino Aldenhoven-Jülich de extra.json (35 hexes) vs imagen (31)', 'L', 'limits.json D.X-s12-aj-WEAK'],
// ------------------------------------------------------------ escenarios
['D.S-keys', 'data/scenarios/*.json', 'Las claves de unidad de los 14 escenarios existen en units.json', 'D', 'checks/D.js scenariosStatic'],
['D.S-hex', 'data/scenarios/*.json', 'Los hexes de despliegue/objetivos existen en el mapa del escenario', 'D', 'checks/D.js scenariosStatic'],
['D.S-cnt', 'data/scenarios/*.json', 'Recuentos de unidades por bando/escenario coherentes', 'S', 'checks/D.js scenariosStatic'],
['D.S-cards', 'data/scenarios/*.json', 'Las cartas de activo del escenario existen y son del bando', 'S', 'checks/D.js scenariosStatic'],
['D.S-hdr', 'data/scenarios/*.json', 'Cabeceras: turno de muerte súbita <= 16, mapa válido, etc.', 'S', 'checks/D.js scenariosStatic'],
// ------------------------------------------------------------ hoja de ayuda
['D.P-cover', PA, 'Cobertura de fortificaciones (bunker 8/11, pillbox 5/8, entrenchments 3/6) = FORTS del motor', 'D', 'checks/D.js playaidStatic'],
['D.P-stack', PA, 'Límites de apilamiento de la hoja de ayuda', 'D', 'checks/D.js playaidStatic'],
['D.P-apertures', PA, 'Aperturas/líneas de visión de la hoja de ayuda', 'D', 'checks/D.js playaidStatic'],
['D.P-roadwire', PA, 'Roadblock y wire de la hoja de ayuda', 'D', 'checks/D.js playaidStatic'],
['D.P-dice', PA, 'Modificadores de dados de la hoja de ayuda', 'D', 'checks/D.js playaidStatic'],
['D.P-ladder', PA, 'Escalera de dados d6/d8/d10/d12 de la hoja de ayuda', 'D', 'checks/D.js playaidStatic'],
// ------------------------------------------------------------ terreno
['D.T-set', TE, 'Los hexes de terreno de cada mapa son exactamente los del mapa; tipos válidos, niveles {-1,0,1}, carreteras con lados', 'D', 'lib/d_terrain.js'],
['D.T-fixed', TE, 'Correcciones del oráculo D: 9|K3 open; 2|M4,C3,C13,C14 open; 6|P5 woods', 'D', 'lib/d_terrain.js (BUG de datos corregido)'],
['D.T-review', TE, 'Tipo de terreno = clasificador ML independiente (5 pliegues) o revisión visual de las discrepancias (52 revisadas)', 'D', 'lib/d_terrain.js'],
['D.T-agree', TE, 'El clasificador ML independiente (5 pliegues, ExtraTrees) coincide con terrain/*.json >= 98% en tipo y >= 99,5% en nivel (4123 hexes)', 'D', 'directed/D.js (ML, ~50 s)'],
['D.T-type', TE, 'Toda discrepancia de tipo clasificador-json está revisada visualmente (lib/d_terrain_review.json)', 'D', 'directed/D.js'],
['D.T-level', TE, 'Toda discrepancia de nivel (-1/0/1) está revisada visualmente', 'D', 'directed/D.js'],
['D.T-woods', TE, 'Ningún hex open/field con >=600 px de bosque sin revisar (regla "cualquier parte del hex" = terreno más alto)', 'D', 'directed/D.js'],
['D.T-obj', TE + ' / escenarios', 'Los hexes de objetivo marcados en el terreno = objetivos de los escenarios', 'D', 'lib/d_terrain.js'],
['D.T-doubt-WEAK', TE, 'Dudas de terreno: Q1 mapa 11, C5 mapa 8, arbustos, niveles G6/L2, intrusiones marginales', 'L', 'limits.json D.T-doubt-WEAK'],
];
module.exports = { CLS, C };
if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const out = ['# Cláusulas del bloque D — datos vs fuentes (contadores, cartas, hit markers, extra.json, escenarios, hoja de ayuda, terreno)', '',
    'Generado por `node audit/oracle/clauses/D.src.js`. Clases: DINAMICA=check en cada paso o estático; SETUP=init; FIN=end; ELECCION-JUGADOR; FLAVOR; LIMITE=en limits.json con `-WEAK`. Fuentes: imágenes del vmod, playaid.pdf, Playbook, mapas.', '',
    '| ID | Fuente | Cita | Clase | Dónde se comprueba |', '|---|---|---|---|---|'];
  const count = {}; const ids = new Set();
  for (const [id, ref, q, c, w] of C) { if (ids.has(id)) throw new Error('ID duplicado ' + id); ids.add(id); count[CLS[c]] = (count[CLS[c]] || 0) + 1; out.push(`| ${id} | ${ref} | ${q.replace(/\|/g, '/')} | ${CLS[c]} | ${w} |`); }
  out.push('', `Total: ${C.length} frases/bloques. ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(', '));
  fs.writeFileSync(path.join(__dirname, 'D.md'), out.join('\n') + '\n');
  const rd = (f) => (fs.existsSync(path.join(__dirname, '..', f)) ? fs.readFileSync(path.join(__dirname, '..', f), 'utf8') : '');
  const chk = rd('checks/D.js') + rd('lib/d_terrain.js') + rd('directed/D.js');
  const lim = JSON.parse(rd('limits.json')).filter((l) => l.bloque === 'D').map((l) => l.id);
  const miss = [];
  for (const [id, , , c] of C) {
    if (c !== 'L' && !chk.includes("'" + id + "'")) miss.push('SIN CHECK ' + id);
    if (c === 'L') { if (!lim.includes(id)) miss.push('SIN limits.json ' + id); if (!chk.includes("'" + id + "'")) miss.push('SIN WEAK ' + id); }
  }
  for (const l of lim) if (!ids.has(l)) miss.push('limits.json sin cláusula ' + l);
  const lits = new Set((chk.match(/'D\.[A-Za-z0-9.-]+'/g) || []).map((x) => x.slice(1, -1)));
  for (const l of lits) if (!ids.has(l)) miss.push('CHECK sin cláusula ' + l);
  console.log(`D.md: ${C.length} frases; ` + Object.entries(count).map(([k, v]) => `${k}=${v}`).join(' '));
  if (miss.length) { console.log(miss.join('\n')); process.exitCode = 1; }
}
