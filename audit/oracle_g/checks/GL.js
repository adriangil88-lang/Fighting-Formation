'use strict';
// G.L — Límites: lo que G no puede verificar queda DENTRO del oráculo (limits_g.json) como checks '-WEAK' con motivo, y lo que se pudo convertir se enlaza a sus checks reales.
// Además: conservación de hit markers (60.23: los marcadores de las unidades + la copa son constantes) y comprobaciones directas de datos (units.json).
const fs = require('fs'), path = require('path');
const G = require('../lib/g_core');
const DIR = path.join(__dirname, '..');
let init0 = null, cupEmpty = 0, cupSteps = 0;
function srcHas(id) {
  const files = [...fs.readdirSync(path.join(DIR, 'checks')).map((f) => path.join(DIR, 'checks', f)), ...fs.readdirSync(path.join(DIR, 'directed')).map((f) => path.join(DIR, 'directed', f))];
  const txt = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const m = /^GP\.sc(\d+)$/.exec(id); if (m) return new RegExp('case ' + m[1] + ':').test(fs.readFileSync(path.join(DIR, 'directed', 'GP.js'), 'utf8'));
  return txt.includes("'" + id + "'") || txt.includes('"' + id + '"') || txt.includes('`' + id + '`');
}
module.exports = {
  id: 'GL',
  init(ctx, S) { init0 = Object.assign({}, S.cup); },
  step(ctx, t) {
    const { next } = t; if (t.mid || t.reroll || !init0) return;
    const cnt = Object.assign({}, next.cup); for (const u of Object.values(next.units)) if (u.hit) cnt[u.hit] = (cnt[u.hit] || 0) + 1;
    const bad = Object.keys(init0).filter((k) => cnt[k] !== init0[k]);
    if (bad.length) ctx.viol('GL.60.23-a', `conservación de hit markers rota: ${bad.map((k) => k + ' ' + cnt[k] + '/' + init0[k])}`); else ctx.ok('GL.60.23-a');
    cupSteps++; if (Object.values(next.cup).reduce((a, b) => a + b, 0) === 0) { cupEmpty++; ctx.ok('GL.60.23-cup-empty-WEAK'); }
  },
  finish(ctx) {
    const lim = JSON.parse(fs.readFileSync(path.join(DIR, 'limits_g.json'), 'utf8'));
    const ids = new Set(); for (const x of lim) { if (ids.has(x.id)) ctx.viol('GL.limits-dup', x.id); ids.add(x.id); }
    for (const x of lim) {
      if (x.estado_G === 'SIN-CLASIFICAR') { ctx.viol('GL.limits-unclassified', x.id); continue; }
      if (!x.motivo_G) ctx.viol('GL.limits-reason', `${x.id} sin motivo`);
      for (const c of x.checks_G || []) if (!c.startsWith('GL.') && !srcHas(c)) ctx.viol('GL.limits-link', `${x.id}: el check ${c} no existe en el oráculo G`);
      if (x.estado_G === 'limite' || x.estado_G === 'parcial') ctx.ok(`LIM.${x.id}-WEAK`);
      else ctx.ok(`LIM.${x.id}-${x.estado_G === 'cerrada' ? 'CLOSED' : 'PREV'}`);
    }
    const jag = Object.keys(G.UNITS).filter((k) => /jagdpanther/i.test(k)); if (jag.length) ctx.viol('GL.34.T-jagdpanther-moot', `existe unidad Jagdpanther: ${jag}`); else ctx.ok('GL.34.T-jagdpanther-moot');
    if (init0) { const tot = Object.values(init0).reduce((a, b) => a + b, 0); if (tot !== 78) ctx.viol('GL.60.23-b', `copa inicial ${tot} (el módulo da 78; 60.23 dice 80)`); else ctx.ok('GL.60.23-b-WEAK'); }
  },
};
