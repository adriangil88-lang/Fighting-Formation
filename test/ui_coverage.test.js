'use strict';
// Cobertura de la UI (web/src/names.js + app.js) frente al motor: recorre partidas aleatorias en los 14 escenarios
// y comprueba que todo tipo de acción / ventana (pending) / orden / evento / marcador visto tiene texto en español,
// sin 'undefined', '[object', 'NaN' ni claves crudas del motor.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const R = require('../engine/rules');
const C = require('../engine/core');

// names.js es un script de navegador: lo cargamos con un window/FFEngine simulados
global.window = global;
global.FFEngine = { require: (p) => require('../engine/' + p.replace(/^\.\//, '')) };
require('../web/src/names.js');
const N = global.FFN;
const APP = fs.readFileSync(path.join(__dirname, '../web/src/app.js'), 'utf8');
const ENGINE_SRC = fs.readdirSync(path.join(__dirname, '../engine')).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(__dirname, '../engine', f), 'utf8')).join('\n');

const BAD = /undefined|\[object|NaN|\bnull\b/;
const seen = { action: new Map(), field: new Map(), pending: new Map(), event: new Map(), order: new Set(), marker: new Set(), hit: new Set(), phase: new Set(), special: new Set(), mode: new Set(), evname: new Set(), stage: new Set() };
const problems = new Set();
const bad = (msg) => problems.add(msg);

function lcg(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function scanState(S) {
  seen.phase.add(S.phase);
  if (S.order) { seen.order.add(S.order.name); seen.stage.add(S.order.stage); }
  if (S.pending) { seen.pending.set(S.pending.type, S.pending); if (S.pending.ev) seen.evname.add(S.pending.ev); }
  for (const id in S.markers) seen.marker.add(S.markers[id].type);
  for (const id in S.units) for (const k of S.units[id].hits || []) seen.hit.add(k);
}
function scanActions(S, L) {
  for (const a of L) {
    if (!seen.action.has(a.type)) seen.action.set(a.type, a);
    for (const k of Object.keys(a)) {
      if (k === 'type') continue;
      if (!seen.field.has(k)) seen.field.set(k, a[k]);
      if (['special', 'mode', 'choice', 'ammo'].includes(k) && typeof a[k] === 'string') (k === 'mode' ? seen.mode : seen.special).add(k + '=' + a[k]);
    }
    let txt;
    try { txt = N.describe(a, S); } catch (e) { bad(`describe(${a.type}) lanza: ${e.message}`); continue; }
    if (BAD.test(txt)) bad(`describe(${a.type}) contiene valor feo: "${txt}"`);
  }
}
function scanEvents(evs, S) {
  for (const e of evs) {
    if (!seen.event.has(e.e)) seen.event.set(e.e, e);
    let f;
    try { f = N.fmtEvent(e, S); } catch (err) { bad(`fmtEvent(${e.e}) lanza: ${err.message}`); continue; }
    if (BAD.test(f.t || '')) bad(`fmtEvent(${e.e}) texto feo: "${f.t}"`);
  }
}

function playGame(sc, seed, mode) {
  let S = R.createState(sc, { seed, events: mode === 1 && seed === 3 });
  const rng = lcg(seed * 977 + sc * 31 + 7);
  scanState(S);
  for (let step = 0; step < 700 && S.phase !== 'over'; step++) {
    const side = R.toAct(S); if (!side) break;
    const L = R.legalActions(S, side);
    if (!L.length) break;
    scanActions(S, L);
    // fuera de turno (Destino, etc.)
    for (const sd of ['US', 'GE']) if (sd !== side) { try { scanActions(S, R.legalActions(S, sd)); } catch (e) { /* ignorar */ } }
    // mode 1: favorece acciones poco frecuentes (no endOrder/begin/doneUnit) para llegar a más variedad
    let a;
    if (mode === 1) {
      const pool = L.filter((x) => !['endOrder', 'doneUnit', 'passReaction', 'begin'].includes(x.type));
      a = (pool.length && rng() < 0.85 ? pool : L)[Math.floor(rng() * (pool.length && rng() < 0.85 ? pool.length : L.length))] || L[0];
    } else a = L[Math.floor(rng() * L.length)];
    const r = R.apply(S, a, lcg(seed + step), { validate: false });
    assert.ok(r.ok, `acción ilegal ${JSON.stringify(a)}: ${r.error}`);
    scanEvents(r.events || [], r.state);
    S = r.state; scanState(S);
  }
}

const t0 = Date.now();
for (let sc = 0; sc <= 13; sc++) for (const [seed, mode] of [[1, 0], [2, 1], [3, 1]]) playGame(sc, seed, mode);

// ---- acciones: toda acción vista y todo manejador del motor tiene etiqueta
const handlers = [...ENGINE_SRC.matchAll(/H\$\('([A-Za-z]+)'/g)].map((m) => m[1]);
for (const t of new Set([...handlers, ...seen.action.keys()])) {
  if (!N.ACTION[t] || N.ACTION[t] === t) bad(`ACTION sin etiqueta en español para la acción "${t}"`);
}
// ---- campos: título en español y valores formateables
const KNOWN_PLAIN = new Set(['hex', 'to', 'sr', 'target', 'from', 'a', 'b']);
for (const [k, v] of seen.field) {
  if (k !== 'side' && N.fieldTitle(k) === k) bad(`fieldTitle sin traducción para el campo "${k}"`);
  const lab = N.valueLabel(k, v, null);
  if (BAD.test(String(lab)) && v != null) bad(`valueLabel(${k}) feo: ${lab}`);
  if (/^[{\[]/.test(String(lab))) bad(`valueLabel(${k}) muestra JSON crudo: ${lab}`);
}
// valores enumerados: no deben salir idénticos al código del motor (salvo hexes/ids)
for (const s of seen.special) {
  const [k, v] = s.split('='); const lab = N.valueLabel(k, v, null);
  if (lab === v && !/^(AP|HE)$/.test(v) === false) bad(`valor sin etiqueta ${s}`);
  if (lab === v) bad(`valor sin etiqueta en español ${s} -> "${lab}"`);
}
for (const s of seen.mode) { const [k, v] = s.split('='); if (N.valueLabel(k, v, null) === v) bad(`modo sin etiqueta en español ${v}`); }
// ---- ventanas (pending): mensaje del asistente en app.js
const promptBlock = APP.slice(APP.indexOf('function promptInfo'), APP.indexOf('function renderPrompt'));
for (const [t, p] of seen.pending) {
  if (!new RegExp('\\b' + t + '\\s*:').test(promptBlock)) bad(`promptInfo (app.js) sin mensaje para la ventana pending "${t}"`);
  if (t === 'event' && !N.EVENT[p.ev]) bad(`evento opcional sin texto: ${p.ev}`);
}
for (const e of seen.evname) if (!N.EVENT[e]) bad(`evento opcional sin etiqueta: ${e}`);
// todos los eventos opcionales del motor
const EVMOD = require('../engine/events.js');
for (const m of ENGINE_SRC.matchAll(/'(Breeze|Command Confusion|Corps Assets|Cunning Plan|Dash|Dogfight|Field Promotion|Hero|Interrogation|Medic|Reserves|Snap Shot|Steady On|Weapon Malfunction)'/g)) if (!N.EVENT[m[1]]) bad('evento sin texto ' + m[1]);
void EVMOD;
// ---- tipos de pending que el motor puede crear (estático) deben tener mensaje
for (const m of ENGINE_SRC.matchAll(/pending = \{ type: '([A-Za-z]+)'/g)) {
  if (!new RegExp('\\b' + m[1] + '\\s*:').test(promptBlock)) bad(`promptInfo sin mensaje para pending "${m[1]}" (motor)`);
}
// ---- órdenes, marcadores, impactos, fases
for (const o of seen.order) if (!N.ORDER[o]) bad(`orden sin etiqueta: ${o}`);
for (const m of seen.marker) if (!N.MARKER[m]) bad(`marcador sin etiqueta: ${m}`);
for (const k of seen.hit) { try { const t = N.hitName(k, false); if (!t || BAD.test(t)) bad('impacto sin etiqueta ' + k); } catch (e) { bad('hitName ' + k + ': ' + e.message); } }
for (const ph of seen.phase) if (!['placement', 'play', 'over', 'split'].includes(ph) || (ph !== 'play' && !APP.includes("'" + ph + "'"))) bad(`fase no tratada en app.js: ${ph}`);
// ---- eventos del registro: cada tipo emitido produce texto o está declarado como silencioso
const SILENT = new Set(['roll', 'cube', 'moved', 'zoc', 'cup', 'shuffle', 'mp', 'seed', 'phase']);
for (const [t, e] of seen.event) {
  const f = N.fmtEvent(e, null);
  if (!f || !f.t) { if (!SILENT.has(t)) bad(`evento "${t}" sin texto en fmtEvent (ejemplo ${JSON.stringify(e).slice(0, 120)})`); }
}
// ---- reglas de las acciones nuevas tras las auditorías deben haberse visto o existir en names.js
for (const t of ['placeCommand', 'faceRevealed', 'enterFort', 'leaveFort', 'smokeGrenades', 'playAsset']) assert.ok(N.ACTION[t], 'ACTION.' + t);

// ---- acciones sintéticas (aunque el azar no las haya producido): sin 'undefined' ni claves crudas
const synth = [
  { type: 'fire', unit: 'u1', target: 'A1', ammo: 'HE', pivot: false, special: 'FLAME', flameTarget: 'u2', rocket: 22, discard: 5 },
  { type: 'opFire', unit: 'u1', melee: true }, { type: 'returnFire', unit: 'u1', target: 'B2', ammo: 'AP', pivot: 1, special: 'APCR' },
  { type: 'faceRevealed', side: 'US', id: 'u1', facing: 3 }, { type: 'enterFort', unit: 'u1', fort: 'm1' }, { type: 'leaveFort', unit: 'u1' },
  { type: 'placeCommand', marker: 'm1', hex: 'C3' }, { type: 'smokeGrenades', card: 20, wp: false }, { type: 'revealSighting', side: 'US', marker: 'm1' },
  { type: 'playAsset', card: 22, mode: 'barrage', spotter: 'm1', sr: 'C3', smoke: true, wp: false, preplot: false },
];
const fakeS = { units: { u1: { id: 'u1', key: 'US_Rifle', hex: 'A2' }, u2: { id: 'u2', key: 'GE_Rifle', hex: 'A1' } }, markers: { m1: { id: 'm1', type: 'command', hex: 'C3' } } };
for (const a of synth) { const t = N.describe(a, fakeS); if (BAD.test(t) || !N.ACTION[a.type]) bad(`describe sintético ${a.type}: "${t}"`); for (const k of Object.keys(a)) if (k !== 'type' && k !== 'side' && N.fieldTitle(k) === k) bad(`fieldTitle sintético ${k}`); }
if (problems.size) { console.error([...problems].sort().join('\n')); }
console.log(`ui_coverage: ${seen.action.size} tipos de acción, ${seen.field.size} campos, ${seen.pending.size} pending, ${seen.event.size} eventos, ${seen.order.size} órdenes (${Date.now() - t0} ms)`);
console.log('acciones vistas:', [...seen.action.keys()].sort().join(' '));
console.log('pending vistos:', [...seen.pending.keys()].sort().join(' '));
assert.strictEqual(problems.size, 0, `${problems.size} problema(s) de cobertura de la UI`);
console.log('ui_coverage OK');
