'use strict';
// Bloque D, parte T (terreno): contraste de data/terrain/mapNN.json con el ARTE de los mapas. Fuente independiente: lib/d_terrain_ml.py (clasificador de color con validación cruzada +
// detector de bosque por píxel) y los veredictos visuales de lib/d_terrain_review.json (cada discrepancia se miró en un recorte ampliado con el contorno del hex).
// Este módulo comprueba lo ESTÁTICO (rápido) en cada ejecución del arnés; el reclasificado completo (50 s) corre en directed/D.js.
const fs = require('fs'), path = require('path');
const REV = require('./d_terrain_review.json');
const HX = require('../../../engine/hex');
const TYPES = ['building', 'commTrench', 'woods', 'rough', 'field', 'open'];
const _t = {}; const terr = (n) => _t[n] || (_t[n] = JSON.parse(fs.readFileSync(path.join(process.env.D_ROOT || path.join(__dirname, '../../..'), 'data/terrain/map' + String(n).padStart(2, '0') + '.json'), 'utf8')));
function init(ctx, rep) {
  const bad = { set: [], type: [], lvl: [], rev: [], fix: [], obj: [], road: [] };
  for (let n = 0; n <= 13; n++) {
    const m = HX.loadMap(n), t = terr(n).hexes, lab = m.labels;
    const miss = lab.filter((l) => !t[l]), extra = Object.keys(t).filter((l) => !lab.includes(l)); if (miss.length || extra.length) bad.set.push(`mapa ${n}: faltan ${miss.slice(0, 3)} sobran ${extra.slice(0, 3)}`);
    for (const l of Object.keys(t)) { const h = t[l]; if (!TYPES.includes(h.type)) bad.type.push(`${n}|${l} ${h.type}`); if (![-1, 0, 1].includes(h.level)) bad.lvl.push(`${n}|${l} ${h.level}`); if (h.road && !(h.roadSides || []).length) bad.road.push(`${n}|${l} road sin lados`); if ((h.centerOnArtwork) && !['building', 'woods'].includes(h.type)) bad.type.push(`${n}|${l} centerOnArtwork en ${h.type}`); }
  }
  rep(ctx, 'D.T-set', !bad.set.length && !bad.type.length && !bad.lvl.length && !bad.road.length, 'estructura del terreno: ' + [...bad.set, ...bad.type, ...bad.lvl, ...bad.road].slice(0, 6).join('; '));
  const get = (k) => { const [n, l] = k.split('|'); return terr(+n).hexes[l]; };
  for (const [k, ty] of Object.entries(REV.fixed)) if (get(k).type !== ty) bad.fix.push(`${k} json=${get(k).type} esperado ${ty}`);
  rep(ctx, 'D.T-fixed', !bad.fix.length, 'errores de tipo que la imagen demuestra (corregidos por el bloque D): ' + bad.fix.join('; '));
  for (const [k, ty] of Object.entries(REV.type_ok)) if (get(k).type !== ty) bad.rev.push(`${k} json=${get(k).type} revisado=${ty}`);
  for (const [k, o] of Object.entries(REV.type_doubt)) if (get(k).type !== o.type) bad.rev.push(`${k} json=${get(k).type} dudoso=${o.type}`);
  for (const [k, lv] of Object.entries(REV.level_ok)) if (get(k).level !== lv) bad.rev.push(`${k} nivel json=${get(k).level} revisado=${lv}`);
  for (const [k, o] of Object.entries(REV.level_doubt)) if (get(k).level !== o.level) bad.rev.push(`${k} nivel json=${get(k).level} dudoso=${o.level}`);
  rep(ctx, 'D.T-review', !bad.rev.length, 'hexes revisados visualmente cuyo tipo/nivel cambió: ' + bad.rev.slice(0, 6).join('; '));
  rep(ctx, ['D.T-doubt-WEAK'], Object.keys(REV.type_doubt).every((k) => TYPES.includes(get(k).type)) && ['11|Q1', '8|C5'].every((k) => get(k).type === 'open'), 'dudas de terreno (vagón, torre de agua): open');
  // objetivos: el contorno rojo (flag objective) de cada mapa == objetivos del escenario de ese mapa (comprobación cruzada con las listas de los bloques S1-S4)
  for (let n = 0; n <= 13; n++) { const s = JSON.parse(fs.readFileSync(path.join(process.env.D_ROOT || path.join(__dirname, '../../..'), 'data/scenarios/s' + n + '.json'), 'utf8')); const ob = (s.victory && s.victory.objectives) || []; const maps = s.maps || [s.map]; for (const mp of maps) { const t = terr(mp).hexes; const fl = Object.keys(t).filter((l) => t[l].objective).sort(); if (JSON.stringify(fl) !== JSON.stringify([...ob].sort())) bad.obj.push(`s${n}/mapa ${mp}: flags ${fl} vs objetivos ${ob}`); } }
  rep(ctx, 'D.T-obj', !bad.obj.length, 'hexes con contorno rojo != objetivos del escenario: ' + bad.obj.join('; '));
}
module.exports = { init, REV, terr };
