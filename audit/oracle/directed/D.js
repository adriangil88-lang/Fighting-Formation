'use strict';
// Dirigidos del bloque D (datos vs fuentes): (1) estáticos reales; (2) pruebas NEGATIVAS: se rompe a propósito un dato EN MEMORIA y se exige que el check lo detecte;
// (3) reclasificado completo del terreno (lib/d_terrain_ml.py, ~50 s) contra los veredictos de lib/d_terrain_review.json.
// `node audit/oracle/directed/D.js [--no-ml] [--json out.json]`
const path = require('path'), fs = require('fs'), { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '../../..');
const chk = require('../checks/D');
const UN = require('../../../engine/units.json'), CARDS = require('../../../engine/assets.js'), HITS = require('../../../engine/hits.js');
const TERR = require('../lib/d_terrain.js');
const EXTRA = require('../../../data/extra.json');
const okc = {}, viols = []; let fails = 0, capture = null, cur = '';
const ctx = { viol(id, m) { if (capture) capture.push(id); else viols.push(`[${cur}] ${id}: ${m}`); }, ok(id) { okc[id] = (okc[id] || 0) + 1; }, skip() {}, clone: (x) => JSON.parse(JSON.stringify(x)) };
const expect = (name, cond, extra) => { if (!cond) { fails++; console.log(`✗ ${name} ${extra || ''}`); } else okc['directed:' + name] = (okc['directed:' + name] || 0) + 1; };
const J = (x) => JSON.parse(JSON.stringify(x));
// 1. estáticos reales
cur = 'estático'; chk.init(ctx);
// 2. negativos: rompe un dato, ejecuta el grupo estático y exige el ID esperado
function neg(name, id, mutate, restore, fn) {
  const caps = []; const old = capture; capture = caps; mutate();
  try { fn(ctx); } finally { restore(); capture = old; }
  expect(`neg: ${name}`, caps.includes(id), `(esperado ${id}; obtenidos ${caps.join(',') || 'ninguno'})`);
}
const S = chk._static;
const setp = (obj, k, v) => { const o = obj[k]; return [() => { obj[k] = v; }, () => { obj[k] = o; }]; };
const U = (k, f) => UN[k][f];
function negU(name, id, key, face, field, val) { const f = UN[key][face]; const [m, r] = setp(f, field, val); neg(name, id, m, r, S.unitsStatic); }
negU('FP AP del Panther', 'D.U-fp', 'GE_Mark_V_Panther', 'front', 'ap', [28, 10]);
negU('rango HE del MG42', 'D.U-fp', 'GE_MG42', 'back', 'he', [11, 7]);
negU('ROF del Rifle US', 'D.U-rof', 'US_Rifle', 'front', 'rof', 4);
negU('velocidad del M4A3', 'D.U-spd', 'US_M4A3', 'back', 'speed', 13);
negU('modo del AA Jeep', 'D.U-spd', 'US_AA_Jeep', 'back', 'mode', 'track');
negU('blindaje de flanco del Tiger', 'D.U-def', 'GE_Mark_VI_Tiger', 'front', 'armor', [29, 20]);
negU('moral del Green', 'D.U-def', 'US_Green', 'back', 'morale', 9);
negU('moral frontal del pelotón Rifle GE', 'D.U-def', 'GE_Rifle_PL', 'front', 'morale', 12);
negU('letra de acción del StuG', 'D.U-sp', 'GE_Stug_III', 'back', 'sp', 'S');
negU('FP del pelotón M5A1 dorso', 'D.U-m5a1', 'US_M5A1_PL', 'back', 'ap', [11, 7]);
negU('FP del pelotón M5A1 dorso < frente', 'D.U-inv', 'US_M5A1_PL', 'back', 'he', [11, 4]);
negU('moral Engineer dorso 12', 'D.U-eng', 'US_Engineer_PL', 'back', 'morale', 12);
{ const [m, r] = setp(UN.GE_5cm_PaK38, 'arc', 'loose'); neg('arco del PaK 38', 'D.U-arc', m, r, S.unitsStatic); }
{ const [m, r] = setp(UN.US_M4A1_PL, 'size', 'squad'); neg('tamaño de un pelotón', 'D.U-size', m, r, S.unitsStatic); }
{ const [m, r] = setp(UN.US_Veteran, 'kind', 'gun'); neg('tipo de la Veteran', 'D.U-kind', m, r, S.unitsStatic); }
{ const [m, r] = setp(UN.US_Rifle, 'side', 'GE'); neg('bando del Rifle', 'D.U-side', m, r, S.unitsStatic); }
{ const k = 'US_Crew'; const o = UN[k]; neg('falta la Crew US', 'D.U-set', () => { delete UN[k]; }, () => { UN[k] = o; }, S.unitsStatic); }
{ const A = CARDS.ASSETS; const [m, r] = setp(A[40], 'smoke', false); neg('humo de la carta 40', 'D.C-smoke', m, r, S.cardsStatic); }
{ const A = CARDS.ASSETS; const [m, r] = setp(A[22], 'fp', 18); neg('FP del Bazooka', 'D.C-fp', m, r, S.cardsStatic); }
{ const A = CARDS.ASSETS; const [m, r] = setp(A[5], 'accuracy', 6); neg('precisión de Light Mortars', 'D.C-acc', m, r, S.cardsStatic); }
{ const A = CARDS.ASSETS; const [m, r] = setp(A[34], 'kind', 'order'); neg("Let's Go como orden", 'D.C-kind', m, r, S.cardsStatic); }
{ const A = CARDS.ASSETS; const [m, r] = setp(A[10], 'type', 'HeavyBattery'); neg('título de la carta 10', 'D.C-title', m, r, S.cardsStatic); }
{ const A = CARDS.ASSETS; const [m, r] = setp(A[49], 'side', 'US'); neg('bando de Panzerfaust', 'D.C-side', m, r, S.cardsStatic); }
{ const A = CARDS.ASSETS; const [m, r] = setp(A[28], 'air', false); neg('Fighter sin air', 'D.C-air', m, r, S.cardsStatic); }
{ const [m, r] = setp(HITS.INF.Pinned, 'rally', 9); neg('rally de Pinned', 'D.H-face', m, r, S.hitsStatic); }
{ const [m, r] = setp(HITS.VEH.UncKill, 'red', false); neg('UncKill vehículo sin rojo', 'D.H-face', m, r, S.hitsStatic); }
{ const k = HITS.KINDS.find((x) => x.id === 'Shaken/Rattled'); const [m, r] = setp(k, 'count', 9); neg('recuento Shaken/Rattled', 'D.H-pairs', m, r, S.hitsStatic); }
{ const [m, r] = setp(EXTRA.entry[3], 'A', EXTRA.entry[3].A.slice(1)); neg('franja de entrada del mapa 3', 'D.X-entry3', m, r, S.extraStatic); }
{ const [m, r] = setp(EXTRA.s8, 'minefield', EXTRA.s8.minefield.slice(1)); neg('campo de minas del 8', 'D.X-s8', m, r, S.extraStatic); }
{ const [m, r] = setp(EXTRA, 's9B', EXTRA.s9B.slice(1)); neg('hexsides B del 9', 'D.X-s9B', m, r, S.extraStatic); }
{ const [m, r] = setp(EXTRA.s12, 'north', EXTRA.s12.north.filter((h) => h !== 'F13').concat(['F13'])); neg('F13 al norte (y al sur)', 'D.X-s12-ns', m, r, S.extraStatic); }
{ const [m, r] = setp(EXTRA.entry[12], 'A', EXTRA.entry[12].A.filter((h) => h !== 'L24')); neg('entrada A del 12 sin L24', 'D.X-entry12', m, r, S.extraStatic); }
// terreno: tipo de un hex revisado / fijado
{ const t = TERR.terr(9).hexes.K3; const [m, r] = setp(t, 'type', 'building'); neg('K3 del mapa 9 vuelve a building', 'D.T-fixed', m, r, (c) => TERR.init(c, (cc, ids, good, msg) => { if (good) [].concat(ids).forEach((i) => cc.ok(i)); else cc.viol([].concat(ids)[0], msg); })); }
{ const t = TERR.terr(2).hexes.C13; const [m, r] = setp(t, 'type', 'rough'); neg('C13 del mapa 2 vuelve a rough', 'D.T-fixed', m, r, (c) => TERR.init(c, (cc, ids, good, msg) => { if (good) [].concat(ids).forEach((i) => cc.ok(i)); else cc.viol([].concat(ids)[0], msg); })); }
{ const t = TERR.terr(6).hexes.B3; const [m, r] = setp(t, 'type', 'open'); neg('B3 del mapa 6 (revisado) cambia', 'D.T-review', m, r, (c) => TERR.init(c, (cc, ids, good, msg) => { if (good) [].concat(ids).forEach((i) => cc.ok(i)); else cc.viol([].concat(ids)[0], msg); })); }
{ const t = TERR.terr(0).hexes.A1; const [m, r] = setp(t, 'objective', true); neg('objetivo falso en A1 del mapa 0', 'D.T-obj', m, r, (c) => TERR.init(c, (cc, ids, good, msg) => { if (good) [].concat(ids).forEach((i) => cc.ok(i)); else cc.viol([].concat(ids)[0], msg); })); }
// dinámico: eventos sintéticos
{ const caps = []; capture = caps; const prev = { map: 0, units: { u1: { id: 'u1', key: 'GE_MG42', side: 'GE' }, u2: { id: 'u2', key: 'US_M4A1', side: 'US' } } };
  chk.step(ctx, { prev, events: [{ e: 'fire', unit: 'u1', key: 'GE_MG42', ammo: 'HE', special: null, mode: 'fire', range: 4, fp: 12 }] }); capture = null;
  expect('neg: fire con FP que no está en el contador', caps.includes('D.U-fire') || !caps.length && false, J(caps).toString());
  const c2 = []; capture = c2; chk.step(ctx, { prev, events: [{ e: 'fire', unit: 'u1', key: 'GE_MG42', ammo: 'HE', special: null, mode: 'fire', range: 4, fp: 11 }] }); capture = null; expect('fire correcto no viola', !c2.length);
  const c3 = []; capture = c3; chk.step(ctx, { prev, events: [{ e: 'defense', unit: 'u2', defense: 25, dice: [1, 1] }] }); capture = null; expect('neg: defensa que no figura en el contador', c3.includes('D.U-defense'));
  const c4 = []; capture = c4; chk.step(ctx, { prev, events: [{ e: 'defense', unit: 'u2', defense: 22, dice: [1, 1] }] }); capture = null; expect('defensa del M4A1 22 correcta', !c4.length);
  const c5 = []; capture = c5; chk.step(ctx, { prev, events: [{ e: 'fire', unit: 'u1', key: 'US_M4A1', ammo: 'AP', special: 'APCR', mode: 'fire', range: 3, fp: 22 }] }); capture = null; expect('APCR rango 3: 16+6=22 correcto', !c5.length, J(c5).toString());
  const c6 = []; capture = c6; chk.step(ctx, { prev, events: [{ e: 'fire', unit: 'u1', from: 'A1', target: 'A2', key: 'US_M4A1', ammo: 'AP', special: 'APCR', mode: 'fire', range: 3, fp: 24 }] }); capture = null; expect('neg: APCR con +8 a rango 3', c6.includes('D.U-fire')); }
// 3. reclasificado completo del terreno
if (!process.argv.includes('--no-ml')) {
  const out = path.join(require('os').tmpdir(), 'd_ml_' + process.pid + '.json');
  const r = spawnSync('python3', [path.join(__dirname, '../lib/d_terrain_ml.py'), '--out', out], { encoding: 'utf8', timeout: 540000, env: Object.assign({}, process.env, { D_TERRAIN_DIR: path.join(ROOT, 'data/terrain/') }) });
  if (r.status !== 0) { fails++; console.log('✗ d_terrain_ml.py falló', (r.stderr || '').slice(-400)); }
  else {
    const d = JSON.parse(fs.readFileSync(out, 'utf8')); fs.unlinkSync(out); const REV = TERR.REV; const known = (k) => k in REV.type_ok || k in REV.type_doubt;
    const unk = d.flagged.filter(([n, l]) => !known(n + '|' + l)); const unkL = d.flaggedLevel.filter(([n, l]) => !(n + '|' + l in REV.level_ok) && !(n + '|' + l in REV.level_doubt));
    const unkW = d.woods.filter(([n, l]) => !REV.woods_doubt.includes(n + '|' + l));
    const sub = (id, good, msg) => { if (good) ctx.ok(id); else { ctx.viol(id, msg); } };
    sub('D.T-agree', d.agreement.type >= 0.98 && d.agreement.level >= 0.995, `acuerdo clasificador-json tipo ${d.agreement.type.toFixed(4)} nivel ${d.agreement.level.toFixed(4)}`);
    sub('D.T-type', !unk.length, `hexes cuyo tipo discrepa de la imagen y NO están revisados: ${JSON.stringify(unk.slice(0, 8))}`);
    sub('D.T-level', !unkL.length, `hexes cuyo nivel discrepa de la imagen y NO están revisados: ${JSON.stringify(unkL.slice(0, 8))}`);
    sub('D.T-woods', !unkW.length, `hexes open/field con >=600 px de bosque (regla "cualquier parte del hex") no revisados: ${JSON.stringify(unkW.slice(0, 8))}`);
    console.log(`terreno: ${d.hexes} hexes; acuerdo tipo ${(100 * d.agreement.type).toFixed(2)}%, nivel ${(100 * d.agreement.level).toFixed(2)}%; discrepancias de tipo ${d.flagged.length} (todas revisadas: ${!unk.length}), de nivel ${d.flaggedLevel.length}, bosque ${d.woods.length}`);
  }
}
const summary = () => { console.log('IDs evaluados con ok:', Object.keys(okc).filter((k) => !k.startsWith('directed:')).length);
  if (viols.length) { console.log('violaciones del check durante los dirigidos:'); for (const v of viols.slice(0, 40)) console.log('  ' + v); }
  console.log(`dirigidos: ${Object.keys(okc).filter((k) => k.startsWith('directed:')).length} expectativas cumplidas, ${fails} falladas, ${viols.length} violaciones`); };
summary();
if (process.argv.includes('--json')) fs.writeFileSync(process.argv[process.argv.indexOf('--json') + 1], JSON.stringify({ checked: okc }));
module.exports = { okc };
if (require.main === module) process.exit(fails || viols.length ? 1 : 0);
