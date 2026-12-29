'use strict';
// Oráculo independiente — bloque D (DATOS vs FUENTES): unidades (units.json), cartas de activos (assets.js), marcadores de impacto (hits.js), datos de zonas (data/extra.json),
// escenarios (data/scenarios/*.json: claves/cartas/hexes válidos), terreno de los mapas (data/terrain/*.json vs imagen) y hoja de ayuda (rules/playaid.pdf).
// Fuentes propias del oráculo (NO se importa engine/tables.js ni se copian fórmulas del motor):
//   ../lib/d_units_img.js, d_units_img_pl.js  — contadores (imágenes *_SQ/PL_front/back.png del vmod, leídas a mano a 3x)
//   ../lib/d_cards_img.js                     — 54 cartas (imágenes US29_cardNN.jpg)
//   ../lib/d_hits_img.js                      — 10 caras de marcador de impacto + recuento por pareja (buildFile.xml del vmod)
//   ../lib/d_img_md5.json                     — md5 de las imágenes leídas (para exigir que jugar/img sigue siendo ese arte)
//   ../lib/s*_tables.js, s3_img.json, s4_img.json — transcripciones de los bloques S1-S4 (entradas/zonas de los mapas)
//   ../lib/d_terrain.js                       — clasificador de color propio del terreno (bloque D, parte T)
// Del motor SÓLO se leen datos de entrada (units.json, assets.js, hits.js como CATÁLOGO, extra.json, scenarios, terrain) y se observan eventos (fire/defense).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '../../..');
const UN = require('../../../engine/units.json');
const CARDS = require('../../../engine/assets.js');
const HITS = require('../../../engine/hits.js');
const HX = require('../../../engine/hex');
const IU = require('../lib/d_units_img.js'), IUP = require('../lib/d_units_img_pl.js'), IC = require('../lib/d_cards_img.js'), IH = require('../lib/d_hits_img.js');
const MD5 = require('../lib/d_img_md5.json').md5;
const S1 = require('../lib/s1_tables'), S2 = require('../lib/s2_tables'), S3 = require('../lib/s3_tables'), S4IMG = require('../lib/s4_img.json'), S3IMG = require('../lib/s3_img.json');
const EXTRA = require('../../../data/extra.json');

let BAD = 0;
const rep = (ctx, ids, good, msg) => { const a = [].concat(ids); if (good) a.forEach((i) => ctx.ok(i)); else { BAD++; ctx.viol(a[0], msg + (a.length > 1 ? ' [' + a.slice(1).join(',') + ']' : '')); } };
const J = (x) => JSON.stringify(x === undefined ? null : x);
const eq = (a, b) => J(a) === J(b);
const evs = (events, t) => events.filter((e) => e.e === t);
const setEq = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

// ================================================================== A. unidades
// Equivalencias de nombre: el catálogo trae la cara frontal con 'ap/he/rof/armor/morale/sp' y el dorso con 'ap/he/speed/mode/armor/morale/sp'
const SQ_KEYS = Object.keys(IU), PL_KEYS = Object.keys(IUP);
const ARC = { L: 'loose', S: 'strict' };
const COLOR_MODE = { leg: 'verde', track: 'azul', wheel: 'rojo' };
function unitsStatic(ctx) {
  const all = Object.keys(UN).sort(), exp = [...SQ_KEYS, ...PL_KEYS].sort();
  rep(ctx, 'D.U-set', setEq(all, exp), `claves de units.json != contadores de las imágenes: sobran ${all.filter((k) => !exp.includes(k))} faltan ${exp.filter((k) => !all.includes(k))}`);
  rep(ctx, 'D.U-set-n', SQ_KEYS.length === 46 && PL_KEYS.length === 40 && all.length === 86, `recuento ${SQ_KEYS.length} escuadras / ${PL_KEYS.length} pelotones`);
  const fld = ['ap', 'he', 'rof', 'speed', 'mode', 'armor', 'morale', 'sp'];
  const diff = { fp: [], rof: [], spd: [], def: [], sp: [], arc: [], kind: [], size: [], side: [] };
  const cmp = (k, face, t, grp) => { // t: transcripción de la cara
    const j = UN[k][face];
    for (const f of ['ap', 'he']) { const a = j[f] || null, b = t[f] || null; if (!eq(a, b) && !(k === 'US_M5A1_PL' && face === 'back')) diff.fp.push(`${k} ${face}.${f} json=${J(a)} img=${J(b)}`); }
    if (face === 'front') { if (!eq(j.rof == null ? null : j.rof, t.rof == null ? null : t.rof)) diff.rof.push(`${k} rof json=${j.rof} img=${t.rof}`); }
    else { if (!eq(j.speed == null ? null : j.speed, t.speed == null ? null : t.speed)) diff.spd.push(`${k} speed json=${j.speed} img=${t.speed}`); if (t.mode && j.mode !== t.mode) diff.spd.push(`${k} mode json=${j.mode} img=${t.mode} (${COLOR_MODE[t.mode]})`); }
    for (const f of ['armor', 'morale']) { const a = j[f] == null ? null : j[f], b = t[f] == null ? null : t[f]; if (!eq(a, b) && !(/^US_Engineer/.test(k) && face === 'back' && f === 'morale')) diff.def.push(`${k} ${face}.${f} json=${J(a)} img=${J(b)}`); }
    if ((j.sp || '') !== (t.sp || '')) diff.sp.push(`${k} ${face}.sp json='${j.sp}' img='${t.sp}'`);
  };
  void fld;
  for (const k of SQ_KEYS) {
    const t = IU[k]; const j = UN[k]; if (!j) continue;
    cmp(k, 'front', t.front); cmp(k, 'back', t.back);
    const arc = t.arc ? ARC[t.arc] : null; if ((j.arc || null) !== arc && !/^US_(AA_Jeep|Mack_Truck)$/.test(k)) diff.arc.push(`${k} arc json=${j.arc} img=${arc}`);
    if (j.kind !== t.kind) diff.kind.push(`${k} kind json=${j.kind} img=${t.kind}`);
    if (j.size !== 'squad') diff.size.push(`${k} size ${j.size}`);
    if (j.side !== (k.startsWith('US_') || k.startsWith('BR_') ? 'US' : 'GE')) diff.side.push(`${k} side ${j.side}`);
  }
  for (const k of PL_KEYS) {
    const t = IUP[k]; const j = UN[k]; if (!j) continue;
    const sq = IU[k.slice(0, -3)];
    cmp(k, 'front', t.front); cmp(k, 'back', t.back);
    if (sq) { const arc = sq.arc ? ARC[sq.arc] : null; if ((j.arc || null) !== arc && !/^US_Mack_Truck/.test(k)) diff.arc.push(`${k} arc json=${j.arc} img(sq)=${arc}`); if (j.kind !== sq.kind) diff.kind.push(`${k} kind`); }
    if (j.size !== 'platoon') diff.size.push(`${k} size ${j.size}`);
  }
  // las partes que el pelotón comparte con la escuadra (defensa, velocidad, acciones especiales, forma del arco) deben coincidir con la imagen del pelotón Y con la de la escuadra
  const share = [];
  for (const k of PL_KEYS) { const sq = IU[k.slice(0, -3)]; if (!sq) continue; const p = IUP[k]; for (const face of ['front', 'back']) for (const f of ['armor', 'morale', 'sp']) { const a = p[face][f] == null ? null : p[face][f], b = sq[face][f] == null ? null : sq[face][f]; if (!eq(a === '' ? null : a, b === '' ? null : b)) share.push(`${k} ${face}.${f} pl=${J(a)} sq=${J(b)}`); } if (p.back.speed !== sq.back.speed) share.push(`${k} speed pl=${p.back.speed} sq=${sq.back.speed}`); }
  rep(ctx, 'D.U-fp', !diff.fp.length, 'FP/alcance AP/HE: ' + diff.fp.slice(0, 8).join('; '));
  rep(ctx, 'D.U-rof', !diff.rof.length, 'ROF: ' + diff.rof.slice(0, 8).join('; '));
  rep(ctx, 'D.U-spd', !diff.spd.length, 'velocidad/modo: ' + diff.spd.slice(0, 8).join('; '));
  rep(ctx, 'D.U-def', !diff.def.length, 'blindaje/moral: ' + diff.def.slice(0, 8).join('; '));
  rep(ctx, 'D.U-sp', !diff.sp.length, 'acciones especiales: ' + diff.sp.slice(0, 8).join('; '));
  rep(ctx, 'D.U-arc', !diff.arc.length, 'arco de fuego: ' + diff.arc.slice(0, 8).join('; '));
  rep(ctx, 'D.U-kind', !diff.kind.length, 'tipo: ' + diff.kind.slice(0, 8).join('; '));
  rep(ctx, 'D.U-size', !diff.size.length, 'tamaño (1 barra escuadra, 3 pelotón): ' + diff.size.slice(0, 8).join('; '));
  rep(ctx, 'D.U-side', !diff.side.length, 'bando: ' + diff.side.slice(0, 8).join('; '));
  rep(ctx, 'D.U-share', !share.length, 'defensa/velocidad/especiales del pelotón != los de la escuadra: ' + share.slice(0, 8).join('; '));
  // tipos físicos [3.1]: infantería = ficha cuadrada, sin arco; cañón = velocidad "leg"; vehículo = track o wheel
  const phys = [];
  for (const k of all) { const u = UN[k]; if (u.kind === 'inf' && (u.arc || u.back.mode !== 'leg')) phys.push(k + ' inf con arco/modo ' + u.back.mode); if (u.kind === 'gun' && u.back.mode !== 'leg') phys.push(k + ' gun no leg'); if (u.kind === 'veh' && !['track', 'wheel'].includes(u.back.mode)) phys.push(k + ' veh ' + u.back.mode); if (u.kind !== 'inf' && !u.front.morale && !u.front.armor && u.kind === 'gun') phys.push(k + ' gun sin moral'); }
  rep(ctx, 'D.U-kind-phys', !phys.length, phys.join('; '));
  // el dorso (activado) nunca tiene menos FP que el frente (todas las 86 fichas): contraste de coherencia con las imágenes
  const inv = [];
  for (const k of all) for (const f of ['ap', 'he']) { const a = UN[k].front[f], b = UN[k].back[f]; if (a && b && b[0] < a[0]) inv.push(`${k}.${f} frente ${a[0]} > dorso ${b[0]}`); }
  rep(ctx, 'D.U-inv', !inv.length, 'dorso con menos FP que el frente: ' + inv.join('; '));
  // M5A1 pelotón, dorso: la imagen del vmod es la de la escuadra (11^7 11^4, una barra); el valor coherente con el resto de pelotones (dorso >= frente, +3 en ambas caras) es 14/14
  const m5 = UN.US_M5A1_PL.back;
  rep(ctx, 'D.U-m5a1', eq(m5.ap, [14, 7]) && eq(m5.he, [14, 4]), `US_M5A1_PL dorso ap ${J(m5.ap)} he ${J(m5.he)} (esperado 14^7 / 14^4)`);
  rep(ctx, 'D.U-m5a1-WEAK', m5.ap[0] >= UN.US_M5A1_PL.front.ap[0] && m5.he[0] >= UN.US_M5A1_PL.front.he[0] && m5.ap[0] <= UN.US_M5A1.back.ap[0] + 3 && m5.he[0] <= UN.US_M5A1.back.he[0] + 3, 'M5A1_PL dorso entre el frente del pelotón y escuadra+3');
  // pelotón vs escuadra (Rulebook 3.3: tres escuadras): el incremento de FP del pelotón es el mismo en ambas caras (salvo cañón M5 HE: ver límites)
  const delta = [];
  for (const k of PL_KEYS) { const sq = UN[k.slice(0, -3)], pl = UN[k]; if (!sq) continue; for (const f of ['ap', 'he']) { if (!sq.front[f] || !pl.front[f]) continue; const df = pl.front[f][0] - sq.front[f][0], db = pl.back[f][0] - sq.back[f][0]; if (df !== db) delta.push(`${k}.${f} +${df} frente / +${db} dorso`); } }
  const okDelta = delta.filter((x) => !/US_M5_3-inch_Gun_PL\.he/.test(x));
  { const sq = UN['US_M5_3-inch_Gun'], pl = UN['US_M5_3-inch_Gun_PL']; rep(ctx, 'D.U-m5-3in-WEAK', pl.front.he[0] - sq.front.he[0] === 2 && pl.back.he[0] - sq.back.he[0] === 3, 'M5 3-inch HE: pelotón +2 frente / +3 dorso tal como impreso'); }
  rep(ctx, 'D.U-pl-delta', !okDelta.length, 'incremento pelotón-escuadra distinto en frente y dorso: ' + okDelta.join('; '));
  // Engineer: moral dorso = Playbook p.9 (platoon 18² 6 11): 11; imagen del vmod 10 -> WEAK acepta ambas
  const en = [UN.US_Engineer.back.morale, UN.US_Engineer_PL.back.morale];
  rep(ctx, 'D.U-eng-WEAK', en.every((m) => m === 10 || m === 11) && en[0] === en[1], `moral dorso Engineer ${en}`);
  rep(ctx, 'D.U-eng', en[1] === 11, `Engineer pelotón dorso moral ${en[1]} (Playbook 44.5 p.9: 11)`);
  // AA Jeep / Mack Truck: el contador no lleva símbolo de arco
  rep(ctx, 'D.U-arc-none-WEAK', ['strict', 'loose'].includes(UN.US_AA_Jeep.arc) && ['strict', 'loose', null].includes(UN.US_Mack_Truck.arc) && UN.US_Mack_Truck.front.ap == null && UN.US_Mack_Truck.front.he == null, 'AA Jeep / Mack Truck: arco');
  // Playbook 44.6 Unhook: Mack Truck [M1 Howitzer] (contador: sólo moral 9; dorso U 10 rueda 9)
  rep(ctx, 'D.U-unhook', UN.US_Mack_Truck.back.speed === 10 && UN.US_Mack_Truck.back.mode === 'wheel' && /U/.test(UN.US_Mack_Truck.back.sp) && UN.US_Mack_Truck_PL.back.sp === 'U', 'Mack Truck: dorso U/10/rueda');
}

// ================================================================== B. imágenes en el repositorio
function imagesStatic(ctx) {
  const dir = path.join(ROOT, 'jugar/img'); let bad = [], n = 0;
  for (const [f, h] of Object.entries(MD5)) { const p = path.join(dir, f); if (!fs.existsSync(p)) { bad.push('falta ' + f); continue; } n++; const hh = crypto.createHash('md5').update(fs.readFileSync(p)).digest('hex'); if (hh !== h) bad.push('distinta ' + f); }
  rep(ctx, 'D.I-md5', !bad.length && n === Object.keys(MD5).length, `imágenes de jugar/img != arte leído (${n}/${Object.keys(MD5).length}): ` + bad.slice(0, 6).join('; '));
  const miss = [];
  for (const k of Object.keys(UN)) { const m = /^(.*?)(_PL)?$/.exec(k); const base = m[1], sz = m[2] ? 'PL' : 'SQ'; for (const face of ['front', 'back']) { const f = `${base}_${sz}_${face}.png`; if (!MD5[f]) miss.push(f + ' (sin md5)'); else if (!fs.existsSync(path.join(dir, f))) miss.push(f); } }
  rep(ctx, 'D.I-keys', !miss.length, 'unidades sin imagen frontal/dorsal: ' + miss.slice(0, 6).join('; '));
  const cm = []; for (let n2 = 1; n2 <= 54; n2++) if (!MD5[`US29_card${String(n2).padStart(2, '0')}.jpg`]) cm.push(n2);
  rep(ctx, 'D.I-cards', !cm.length, 'cartas sin imagen: ' + cm.join(','));
}

// ================================================================== C. cartas de activos
const TITLE_OF = { Counterbattery: 'Counterbattery Fire', LightMortars: 'Light Mortars', MortarBattery: 'Mortar Battery', MediumBattery: 'Medium Battery', HeavyBattery: 'Heavy Battery', SuperHeavyBattery: 'Super Heavy Battery', LightBattery: 'Light Battery', SmokeGrenades: 'Smoke Grenades', Demolitions: 'Demolitions', CommandControl: 'Command and Control', Bazooka: 'Bazooka', Fighter: 'Fighter', FighterBomber: 'Fighter Bomber', LetsGo: "Let's Go!!", Panzerfaust: 'Panzerfaust', RPzB: 'Raketenpanzerbüchse' };
// recuentos impresos en el Playbook 45 (texto, columnas desordenadas: leídos de las cabeceras "N US cards / N cards each / ... German card")
const PB45 = { "Let's Go!!": { US: 1 }, Bazooka: { US: 6 }, 'Command and Control': { US: 2, GE: 2 }, 'Counterbattery Fire': { US: 3, GE: 3 }, Demolitions: { US: 1 }, Fighter: { US: 1, GE: 1 }, 'Fighter Bomber': { US: 5, GE: 1 }, 'Heavy Battery': { US: 2, GE: 2 }, 'Light Mortars': { US: 2 }, 'Light Battery': { GE: 1 }, 'Medium Battery': { US: 3, GE: 3 }, 'Mortar Battery': { US: 4, GE: 2 }, Panzerfaust: { GE: 1 }, 'Raketenpanzerbüchse': { GE: 3 }, 'Smoke Grenades': { US: 3, GE: 1 }, 'Super Heavy Battery': { US: 1 } };
function cardsStatic(ctx) {
  const A = CARDS.ASSETS, bad = { set: [], side: [], title: [], kind: [], smoke: [], acc: [], fp: [], air: [], misc: [] };
  rep(ctx, 'D.C-set', Object.keys(A).length === 54 && Object.keys(IC).length === 54 && Array.from({ length: 54 }, (_, i) => i + 1).every((n) => A[n] && IC[n]), 'cartas 1..54');
  for (let n = 1; n <= 54; n++) {
    const a = A[n], t = IC[n]; if (!a) continue;
    if (a.side !== t.side) bad.side.push(`${n} lado ${a.side}/${t.side}`);
    if (TITLE_OF[a.type] !== t.title) bad.title.push(`${n} tipo ${a.type}/${t.title}`);
    if (a.kind.toUpperCase() !== t.kind) bad.kind.push(`${n} ${a.kind}/${t.kind}`);
    if (!!a.smoke !== !!t.smoke && /Battery$/.test(a.type)) bad.smoke.push(`${n} humo ${a.smoke}/${t.smoke}`);
    if (t.acc != null && a.accuracy !== t.acc) bad.acc.push(`${n} precisión ${a.accuracy}/${t.acc}`);
    if (t.accFate && t.title !== 'Light Mortars' && a.accuracyFate !== t.accFate) bad.acc.push(`${n} fate ${a.accuracyFate}/${t.accFate}`);
    if (t.title === 'Light Mortars' && (a.fateNeeded !== false || a.srMin !== t.srMin || a.srMax !== t.srMax)) bad.acc.push(`${n} SR ${a.srMin}-${a.srMax}`);
    if (t.fp && (a.fp !== t.fp || a.minRange !== t.rMin || a.maxRange !== t.rMax)) bad.fp.push(`${n} fp ${a.fp} r${a.minRange}-${a.maxRange}/${t.fp} r${t.rMin}-${t.rMax}`);
    if (!!a.air !== !!t.air) bad.air.push(`${n} air`);
    if (!!a.fateReturnsToHand !== !!t.fateBack) bad.misc.push(`${n} Demolitions Fate`);
    if (t.title === 'Panzerfaust' && !a.ubiquitous) bad.misc.push(`${n} Panzerfaust sin ubiquitous`);
    if (t.title === 'Counterbattery Fire' && (a.cancels !== (t.side === 'US' ? 'GE Battery' : 'US Battery'))) bad.misc.push(`${n} cancels`);
  }
  rep(ctx, 'D.C-side', !bad.side.length && Object.keys(A).filter((n) => A[n].side === 'US').length === 34 && Object.keys(A).filter((n) => A[n].side === 'GE').length === 20, 'lado de las cartas: ' + bad.side.join('; '));
  rep(ctx, 'D.C-title', !bad.title.length, 'título: ' + bad.title.join('; '));
  rep(ctx, 'D.C-kind', !bad.kind.length, 'Order/Reaction: ' + bad.kind.join('; '));
  rep(ctx, 'D.C-smoke', !bad.smoke.length, 'Smoke barrage: ' + bad.smoke.join('; '));
  rep(ctx, 'D.C-acc', !bad.acc.length, '+6/+12 y SR: ' + bad.acc.join('; '));
  rep(ctx, 'D.C-fp', !bad.fp.length, 'FP/alcance de Bazooka/Panzerfaust/RPzB: ' + bad.fp.join('; '));
  rep(ctx, 'D.C-air', !bad.air.length, 'air: ' + bad.air.join('; '));
  rep(ctx, 'D.C-misc', !bad.misc.length, bad.misc.join('; '));
  // recuentos del Playbook 45 por título y bando
  const cnt = {}; for (const n of Object.keys(IC)) { const t = IC[n]; (cnt[t.title] = cnt[t.title] || {})[t.side] = ((cnt[t.title] || {})[t.side] || 0) + 1; }
  rep(ctx, 'D.C-count', eq(Object.keys(PB45).sort(), Object.keys(cnt).sort()) && Object.keys(PB45).every((t) => eq(PB45[t], cnt[t])), 'recuento de cartas por título (Playbook 45): ' + J(cnt));
  const dk = CARDS.DECK; rep(ctx, 'D.C-deck', eq(dk.US, Array.from({ length: 34 }, (_, i) => i + 1)) && eq(dk.GE, Array.from({ length: 20 }, (_, i) => i + 35)), 'mazos US 1-34 / GE 35-54: ' + J(dk).slice(0, 120));
  // los textos de Smoke de los Battery coinciden con el Playbook 45 (algunos "Battery" no pueden lanzar humo): al menos hay carta con y sin humo por tipo según imagen
  const sm = {}; for (const n of Object.keys(IC)) { const t = IC[n]; if (/Battery$/.test(t.title)) { const k = t.side + ' ' + t.title; (sm[k] = sm[k] || { y: 0, n: 0 })[t.smoke ? 'y' : 'n']++; } }
  const SM = { 'US Mortar Battery': [3, 1], 'US Medium Battery': [2, 1], 'US Heavy Battery': [2, 0], 'US Super Heavy Battery': [0, 1], 'GE Light Battery': [0, 1], 'GE Medium Battery': [2, 1], 'GE Heavy Battery': [1, 1], 'GE Mortar Battery': [1, 1] };
  rep(ctx, 'D.C-smoke-n', eq(Object.keys(SM).sort(), Object.keys(sm).sort()) && Object.keys(SM).every((k) => sm[k].y === SM[k][0] && sm[k].n === SM[k][1]), 'reparto de cartas con humo (imagen) ' + J(sm));
  // y lo que ofrece el catálogo del motor coincide con el reparto leído en las imágenes (por tipo y bando)
  const eng = {}; for (const n of Object.keys(A)) { const a = A[n]; if (/Battery$/.test(a.type)) { const k = a.side + ' ' + TITLE_OF[a.type]; (eng[k] = eng[k] || { y: 0, n: 0 })[a.smoke ? 'y' : 'n']++; } }
  rep(ctx, 'D.C-smoke-eng', Object.keys(SM).every((k) => eng[k] && eng[k].y === SM[k][0] && eng[k].n === SM[k][1]), 'reparto de humo del motor ' + J(eng));
}

// ================================================================== D. marcadores de impacto
function hitsStatic(ctx) {
  const bad = [];
  for (const [n, t] of Object.entries(IH.INF)) if (!eq(HITS.INF[n], t)) bad.push(`INF ${n} ${J(HITS.INF[n])}/${J(t)}`);
  for (const [n, t] of Object.entries(IH.VEH)) if (!eq(HITS.VEH[n], t)) bad.push(`VEH ${n} ${J(HITS.VEH[n])}/${J(t)}`);
  rep(ctx, 'D.H-face', !bad.length && Object.keys(HITS.INF).length === 5 && Object.keys(HITS.VEH).length === 5, 'caras de marcador: ' + bad.join('; '));
  const pairs = {}; for (const k of HITS.KINDS) pairs[k.inf + '/' + k.veh] = k.count;
  rep(ctx, 'D.H-pairs', eq(Object.keys(pairs).sort(), Object.keys(IH.PAIRS).sort()) && Object.keys(IH.PAIRS).every((k) => pairs[k] === IH.PAIRS[k]), 'parejas de marcador: ' + J(pairs));
  { const n = Object.values(HITS.initialCup()).reduce((a, b) => a + b, 0); rep(ctx, 'D.H-78-WEAK', n >= 78 && n <= 80, 'copa de hit markers: 78 (vmod) a 80 (escenarios 60.23)'); }
  rep(ctx, 'D.H-78', Object.values(IH.PAIRS).reduce((a, b) => a + b, 0) === 78 && Object.values(HITS.initialCup()).reduce((a, b) => a + b, 0) === 78, 'recuento total 78');
  // la Ladder de rally impresa respeta el Rulebook 5.1/5.3: infantería 6/8/10/12/14 y vehículos 10/12/14/16/18
  rep(ctx, 'D.H-rally', eq(Object.values(IH.INF).map((x) => x.rally).sort((a, b) => a - b), [6, 8, 10, 12, 14]) && eq(Object.values(IH.VEH).map((x) => x.rally).sort((a, b) => a - b), [10, 12, 14, 16, 18]), 'números de rally');
  // face(): isVeh elige la cara tanque
  const f1 = HITS.face('Pinned/Immobilized', false), f2 = HITS.face('Pinned/Immobilized', true);
  rep(ctx, 'D.H-sides', f1.name === 'Pinned' && f2.name === 'Immobilized' && f1.rally === 8 && f2.rally === 18 && f2.red && !f1.red, 'cara por tipo de unidad');
}

// ================================================================== E. extra.json (zonas leídas de las imágenes)
const sorted = (a) => [].concat(a).sort();
function extraStatic(ctx) {
  const E = EXTRA.entry;
  rep(ctx, 'D.X-entry3', eq(sorted(E[3].A), sorted(S1.ENTRY.A)) && eq(sorted(E[3].B), sorted(S1.ENTRY.B)), `entrada mapa 3 ${J(E[3])} vs ${J(S1.ENTRY)}`);
  const t2 = S2.ENTRY;
  rep(ctx, 'D.X-entry4', setEq(E[4].B, t2[4].B.def) && t2[4].A.def.every((h) => E[4].A.includes(h)) && E[4].A.every((h) => t2[4].A.def.includes(h) || t2[4].A.maybe.includes(h)), `entrada mapa 4 ${J(E[4])} vs ${J(t2[4])}`);
  rep(ctx, 'D.X-entry4-WEAK', t2[4].A.maybe.length === 1 && E[4].A.includes(t2[4].A.maybe[0]), 'P1 (dudoso) en la franja A del mapa 4');
  rep(ctx, 'D.X-entry5', setEq(E[5].A, t2[5].A.def) && setEq(E[5].B, t2[5].B.def) && setEq(E[5].German, t2[5].gray.def), `entrada mapa 5`);
  const bands = S3IMG.entry11_bands_left_to_right, names = ['A/747', '175th Infantry', 'C/747', '115th Infantry', 'Lt. Shaw'];
  rep(ctx, 'D.X-entry11', names.every((n, i) => setEq(E[11][n], bands[i])), `entrada mapa 11 ${J(E[11])} vs ${J(bands)}`);
  const o12 = Object.keys(S4IMG.outline12), eB = o12.filter((h) => h[0] <= 'G'), eA = o12.filter((h) => h[0] >= 'L');
  rep(ctx, 'D.X-entry12', setEq(E[12].A, eA) && setEq(E[12].B, eB), `entrada mapa 12 A ${E[12].A.length}/${eA.length} B ${E[12].B.length}/${eB.length}`);
  rep(ctx, 'D.X-s8', setEq(EXTRA.s8.minefield, S3IMG.minefield8), `campo de minas 8: ${EXTRA.s8.minefield.length}/${S3IMG.minefield8.length}`);
  rep(ctx, 'D.X-s8-sides', EXTRA.s8.west.every((h) => !EXTRA.s8.east.includes(h)) && EXTRA.s8.west.every((h) => !EXTRA.s8.minefield.includes(h)) && EXTRA.s8.east.every((h) => !EXTRA.s8.minefield.includes(h)), 'oeste/este/campo disjuntos');
  const ek = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
  rep(ctx, 'D.X-s9B', setEq(EXTRA.s9B.map((k) => { const [a, b] = k.split('|'); return ek(a, b); }), S3IMG.b9.map((k) => { const [a, b] = k.split('|'); return ek(a, b); })), `hexsides B del 9`);
  const n12 = EXTRA.s12.north, s12 = EXTRA.s12.south;
  rep(ctx, 'D.X-s12-ns', S4IMG.north12.every((h) => n12.includes(h) && !s12.includes(h)) && S4IMG.south12.every((h) => s12.includes(h) && !n12.includes(h)) && n12.every((h) => !s12.includes(h)), 'norte/sur de la carretera A-J del 12');
  const ip = EXTRA.s12.improved; const strong = S4IMG.paved_strong12;
  const imp = new Set(); for (const h of Object.keys(ip)) for (const d of ip[h]) { const m = HX.loadMap(12); const dir = HX.DIRS.findIndex((x) => x.name === d); const nb = m.neighbors(h, { onMapOnly: true }).find((x) => x.dir === dir); if (nb) imp.add(h < nb.label ? h + '|' + nb.label : nb.label + '|' + h); }
  const stronge = strong.map((k) => { const [a, b] = k.split('|'); return ek(a, b); });
  rep(ctx, 'D.X-s12-paved', stronge.every((k) => imp.has(k)), 'lados pavimentados (fuertes) de la imagen no marcados en extra.json: ' + stronge.filter((k) => !imp.has(k)).join(','));
  const wk = S4IMG.paved_weak12.map((k) => { const [a, b] = k.split('|'); return ek(a, b); });
  const extraOnly = [...imp].filter((k) => !stronge.includes(k) && !wk.includes(k));
  rep(ctx, ['D.X-s12-paved-n', 'D.X-s12-paved-WEAK'], extraOnly.length <= 4, `extra.json marca ${extraOnly.length} lados pavimentados que la imagen no detecta: ${extraOnly.join(',')}`);
  const ajI = S4IMG.ajPath12, ajE = EXTRA.s12.ajPath; const cls = (h) => (S4IMG.north12.includes(h) ? 'N' : S4IMG.south12.includes(h) ? 'S' : S4IMG.maybe12.includes(h) ? '?' : ajI.includes(h) ? 'P' : 'x');
  rep(ctx, 'D.X-s12-aj-WEAK', ajE.filter((h) => !ajI.includes(h)).every((h) => cls(h) === '?') && ajI.filter((h) => !ajE.includes(h)).length <= 8 && ajE.length >= 30, 'camino Aldenhoven-Jülich de extra.json vs imagen: las diferencias deben caer en la banda dudosa');
}

// ================================================================== F. escenarios (datos de entrada válidos)
function scenariosStatic(ctx) {
  const bad = { key: [], hex: [], card: [], cnt: [], hdr: [], mk: [] };
  const MK = new Set(['Command', 'Sighting', 'Entrenchments', 'Pillbox', 'Bunker', 'Wire', 'Comm Trench', 'Obstacle Breach', 'Hidden', 'Control', 'Roadblock', 'Mines', 'False Sighting', 'Hiding', 'Mines/Wire', 'Obstacle', 'Command Radius']);
  void MK;
  for (let n = 0; n <= 13; n++) {
    const s = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/scenarios/s' + n + '.json'), 'utf8')); const maps = (s.maps || [s.map]).map((m) => HX.loadMap(m)); const lab = new Set(); for (const m of maps) for (const l of m.labels) lab.add(l);
    for (const f of s.forces) { for (const u of f.units) { if (!UN[u.key]) bad.key.push(`s${n} ${u.key}`); if (!(u.count >= 1)) bad.cnt.push(`s${n} ${u.key} count ${u.count}`); if (u.hex && !lab.has(u.hex)) bad.hex.push(`s${n} ${u.key}@${u.hex}`); if (UN[u.key] && f.side !== UN[u.key].side) bad.key.push(`s${n} ${u.key} en bando ${f.side}`); } }
    for (const side of ['US', 'GE']) { const a = s.assets[side]; const lo = side === 'US' ? 1 : 35, hi = side === 'US' ? 34 : 54; for (const c of a.cards) if (!(c >= lo && c <= hi)) bad.card.push(`s${n} ${side} carta ${c}`); if (new Set(a.cards).size !== a.cards.length) bad.card.push(`s${n} ${side} cartas repetidas`); if (a.cards.length + (a.random || 0) > hi - lo + 1) bad.card.push(`s${n} ${side} más cartas que mazo`); }
    if (!(s.orderCubes.length === 10 && s.orderCubes.every((x) => x === 'R' || (x >= 1 && x <= 10)))) bad.hdr.push(`s${n} cubos ${J(s.orderCubes)}`);
    if (!(s.suddenDeath >= s.turn && s.turn >= 1 && s.suddenDeath <= 16)) bad.hdr.push(`s${n} turno ${s.turn}/${s.suddenDeath}`);
    if (!['US', 'GE'].includes(s.sniper) || !['US', 'GE'].includes(s.fate) || !['US', 'GE'].includes(s.airSupport)) bad.hdr.push(`s${n} sniper/fate/air`);
    if (!(s.commandRadius.US >= 0 && s.commandRadius.GE >= 0)) bad.hdr.push(`s${n} command radius`);
    const ob = (s.victory && s.victory.objectives) || []; for (const h of ob) if (!lab.has(h)) bad.hex.push(`s${n} objetivo ${h}`);
  }
  rep(ctx, 'D.S-keys', !bad.key.length, 'claves de unidad/bando: ' + bad.key.slice(0, 6).join('; '));
  rep(ctx, 'D.S-hex', !bad.hex.length, 'hexes inexistentes en los mapas: ' + bad.hex.slice(0, 6).join('; '));
  rep(ctx, 'D.S-cnt', !bad.cnt.length, 'recuentos: ' + bad.cnt.slice(0, 6).join('; '));
  rep(ctx, 'D.S-cards', !bad.card.length, 'cartas de escenario: ' + bad.card.slice(0, 6).join('; '));
  rep(ctx, 'D.S-hdr', !bad.hdr.length, 'cabecera: ' + bad.hdr.slice(0, 6).join('; '));
}

// ================================================================== G. hoja de ayuda (rules/playaid.pdf)
function playaidStatic(ctx) {
  const TB = require('../../../engine/terrain.js'); const CB = require('../../../engine/combat.js');
  const F = TB.FORTS; const bad = [];
  // Sighting Marker & Fortifications: cover de las tres fortificaciones (vs fuego directo / entre paréntesis vs flanco o barrage)
  const cov = { entrenchments: [3, 6], pillbox: [5, 8], bunker: [8, 11] };
  for (const [k, [a, b]] of Object.entries(cov)) if (!F[k] || F[k].cover !== a || F[k].coverAlt !== b) bad.push(`${k} cover ${F[k] && F[k].cover}(${F[k] && F[k].coverAlt}) != ${a}(${b})`);
  rep(ctx, 'D.P-cover', !bad.length, 'cover de fortificaciones: ' + bad.join('; '));
  rep(ctx, 'D.P-stack', ['entrenchments', 'pillbox', 'bunker'].every((k) => F[k].stack === '1 platoon or 3 squads' && F[k].vehicles === false), 'stacking 1 platoon / 3 squads, sin vehículos');
  rep(ctx, 'D.P-apertures', F.entrenchments.apertures === false && F.pillbox.apertures === true && F.bunker.apertures === true, 'LOS sólo al arco frontal en pillbox/bunker');
  rep(ctx, 'D.P-roadwire', F.roadblock.leg.costMultiplier === 2 && F.roadblock.track === 'advanceOnly' && F.roadblock.wheel === 'prohibited' && F.wire.leg === 'advanceOnly' && F.wire.track.costMultiplier === 2 && F.wire.wheel === 'prohibited', 'Roadblock/Wire por modo de movimiento');
  // Direct Fire = 2d10: modificadores de dados (tabla de la hoja)
  const mod = (o) => CB.directFireDiceMod(Object.assign({ assault: false, range: 3, printedRange: 5, adjacent: false, pivoted: false, flankLoose: false, apOpFire: false }, o));
  const pa = [['assault -1D', mod({ assault: true }), -1], ['long range -1D', mod({ range: 6 }), -1], ['extreme -2D', mod({ range: 11 }), -2], ['adjacent +1D', mod({ range: 1 }), 1], ['flank con pivote -2D', mod({ pivoted: true }), -2], ['flank loose sin pivote -1D', mod({ flankLoose: true }), -1], ['AP op fire -1D [playtest]', mod({ apOpFire: true }), -1], ['neutro', mod({}), 0]];
  rep(ctx, 'D.P-dice', pa.every((x) => x[1] === x[2]), 'modificadores de dados de la hoja: ' + pa.filter((x) => x[1] !== x[2]).map((x) => x[0] + ' obtenido ' + x[1]).join('; '));
  const ladder = [CB.dieSize(-4), CB.dieSize(-3), CB.dieSize(-2), CB.dieSize(-1), CB.dieSize(0), CB.dieSize(1), CB.dieSize(2), CB.dieSize(5)];
  rep(ctx, 'D.P-ladder', eq(ladder, [0, 0, 6, 8, 10, 12, 20, 20]), 'escalera auto miss <-> 2d6 <-> 2d8 <-> 2d10 <-> 2d12 <-> 2d20: ' + J(ladder));
}

// ================================================================== init
let done = false;
function init(ctx) {
  if (done) return; done = true;
  unitsStatic(ctx); imagesStatic(ctx); cardsStatic(ctx); hitsStatic(ctx); extraStatic(ctx); scenariosStatic(ctx); playaidStatic(ctx);
  if (D_TERRAIN) D_TERRAIN.init(ctx, rep);
}
let D_TERRAIN = null; try { D_TERRAIN = require('../lib/d_terrain.js'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }

// ================================================================== dinámico: fire/defense observados
const FACE_FP = (key, ammo) => { const t = IU[key] || IUP[key]; if (!t) return null; const f = ammo === 'AP' ? 'ap' : 'he'; const a = t.front[f]; let b = t.back[f]; if (key === 'US_M5A1_PL' && b) b = [14, b[1]]; /* imagen errónea del vmod, ver D.U-m5a1 */ return { fr: a ? a[0] : null, bk: b ? b[0] : null, rngF: a ? a[1] : null, rngB: b ? b[1] : null }; };
const S_CTR = { n: 0 }; const CREST_MAPS = new Set(fs.readdirSync(path.join(ROOT, 'data/crest')).map((f) => +/map(\d+)/.exec(f)[1]));
function step(ctx, { prev, events }) {
  for (const e of evs(events, 'fire')) {
    if (!e.key || !e.ammo) continue;
    if (evs(events, 'assetShot').some((a) => a.unit === e.unit)) continue; // Bazooka/Panzerfaust/RPzB: fp de la carta, se comprueba abajo
    const f = FACE_FP(e.key, e.ammo); if (!f || (f.fr == null && f.bk == null)) continue;
    let add = 0; if (e.special === 'APCR') add = 9 - e.range; else if (e.special === 'HEAT') add = 8; else if (e.special && e.special !== 'LMG') continue;
    if (e.special === 'APCR' && (e.range < 1 || e.range > 8)) continue;
    const base = [f.fr, f.bk].filter((x) => x != null).map((x) => x + add);
    // elevación (24.56, Terrain Chart "Crest": +2 FP disparando cuesta abajo, -2 cuesta arriba): nivel de los hexes del arte (data/terrain); en los mapas con crestas se acepta cualquiera de {-2,0,+2}
    let el = [0];
    if (e.from && e.target && prev.map != null) { try { const T = D_TERRAIN.terr(prev.map).hexes; const a = T[e.from].level, b = T[e.target].level; el = CREST_MAPS.has(prev.map) || a !== b ? [-2, 0, 2] : [0]; } catch (x) { el = [-2, 0, 2]; } } else el = [-2, 0, 2];
    const okFp = base.some((b) => el.some((d) => b + d === e.fp));
    const exact = base.includes(e.fp); S_CTR.n++;
    rep(ctx, 'D.U-fire', okFp, `fire ${e.unit}(${e.key}) ${e.ammo}/${e.special} fp ${e.fp} no está entre ${J(base)} (+-2 sólo con desnivel)`);
    if (exact) ctx.ok('D.U-fire-exact');
  }
  for (const e of evs(events, 'assetShot')) {
    const c = evs(events, 'fire').find((f) => f.unit === e.unit); void c;
    rep(ctx, 'D.C-shot', [17, 41, 33].includes(e.fp), `assetShot fp ${e.fp} no es de Bazooka 17 / Panzerfaust 41 / RPzB 33`);
  }
  for (const e of evs(events, 'defense')) {
    const u = e.unit ? prev.units[e.unit] : null; if (!u) continue; const t = IU[u.key] || IUP[u.key]; if (!t) continue;
    const vals = []; for (const face of ['front', 'back']) for (const f of ['armor', 'morale']) { const v = t[face][f]; if (v == null) continue; (Array.isArray(v) ? v : [v]).forEach((x) => vals.push(x)); }
    if (/Engineer/.test(u.key)) vals.push(11); // morale trasera de Engineer: contador 10, Playbook p.9 11 (limits D.U-eng-WEAK)
    rep(ctx, 'D.U-defense', vals.includes(e.defense), `defense ${e.unit}(${u.key}) valor ${e.defense} no figura en el contador (${J(vals)})`);
  }
}
function end(ctx, S, info) { void S; void info; }
function finish(ctx) { void ctx; }
module.exports = { id: 'D', init, step, end, finish, _static: { unitsStatic, cardsStatic, hitsStatic, extraStatic, scenariosStatic, playaidStatic, imagesStatic } };
