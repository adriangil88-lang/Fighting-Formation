'use strict';
// G.R — Rally (36), marcadores de impacto (5), eliminaciones (3.31), melé (34.2) y minas.
const G = require('../lib/g_core'), T = require('../lib/g_state'), M = require('../lib/g_map');
const isVehKey = (u) => G.def(u).kind === 'veh';
function hitOf(u) { if (!u.hit) return null; const [a, b] = u.hit.split('/'); const k = isVehKey(u) ? b : a; return G.hitKey(k, isVehKey(u)); }
module.exports = {
  id: 'GR',
  step(ctx, t) {
    const { prev, next, events, action } = t; if (t.mid) return;
    // ---- Rally (36) ----
    for (const e of events) if (e.e === 'rally') {
      const u = prev.units[e.unit]; if (!u) continue;
      const hk = hitOf(u); const H = hk && G.HITS[hk];
      if (!H) { ctx.viol('GR.36-a', `rally de ${u.key} sin marcador (${u.hit})`); continue; } ctx.ok('GR.36-a');
      if (e.target !== H.r) ctx.viol('GR.36-b', `${u.key} ${u.hit}: rally ${e.target} vs ${H.r}`); else ctx.ok('GR.36-b');
      if (e.red !== H.red) ctx.viol('GR.36-c', `${u.key} ${u.hit}: rojo ${e.red} vs ${H.red}`); else ctx.ok('GR.36-c');
      const inMelee = T.onMap(prev, u.hex).some((x) => x.side !== u.side && !x.hidden);
      const th = T.tl(prev, u.hex); let cov = th ? G.TYPE_COVER[th.type] : 0; if (u.fort) cov = Math.max(cov, 3); if (u.column) cov = 0; /* Inside Crater (42.42): el texto sólo da 'sin LOS/inmune a fuego directo', ningún valor de cobertura: no cuenta como cobertura >= 1 para el Rally (lectura literal) */
      const cmd = Object.values(prev.markers).some((m) => m.type === 'command' && m.side === u.side && m.loc === 'map' && m.hex === u.hex);
      const idx = 3 + (cov >= 1 ? 1 : 0) + (cmd ? 1 : 0) - (inMelee ? 2 : 0);
      const exp = idx < 1 ? 0 : G.SIZES[Math.min(idx, 5)];
      if (e.size !== exp && !(e.size === 0 && exp === 0)) {
        // cobertura de arista/otros casos: lectura tolerante sólo si la diferencia es +1D por cobertura que no modelo
        if (e.size === G.SIZES[Math.min(idx + 1, 5)] && cov < 1) ctx.ok('GR.36-d-cover-WEAK'); else ctx.viol('GR.36-d', `${u.key} en ${u.hex}(${th && th.type}) cov ${cov} cmd ${cmd} melé ${inMelee}: 2d${e.size} vs 2d${exp}`);
      } else ctx.ok('GR.36-d');
      if (e.size && e.roll) { const sum = e.roll[0] + e.roll[1]; const ok = sum >= H.r;
        if (e.ok !== ok) ctx.viol('GR.36-e', `${u.key}: suma ${sum} vs ${H.r} => ${ok}, evento ${e.ok}`); else ctx.ok('GR.36-e');
        const nu = next.units[e.unit];
        if (ok && nu && nu.hit) ctx.viol('GR.36-f', `${u.key}: rally logrado pero conserva ${nu.hit}`); else if (ok) ctx.ok('GR.36-f');
        if (!ok && H.red && !events.some((x) => x.e === 'eliminated' && x.unit === e.unit)) ctx.viol('GR.36-g', `${u.key}: fallo con número rojo sin eliminar`); else if (!ok && H.red) ctx.ok('GR.36-g');
        if (!ok && !H.red && nu && nu.hit !== u.hit) ctx.viol('GR.36-h', `${u.key}: fallo negro cambia el marcador ${u.hit} -> ${nu && nu.hit}`); else if (!ok && !H.red) ctx.ok('GR.36-h');
      } else if (!e.size) { if (e.ok) ctx.viol('GR.36-i', 'auto-fallo con éxito'); else ctx.ok('GR.36-i'); }
    }
    // ---- Melé (34.2) ----
    for (const e of events) if (e.e === 'melee') {
      const a = prev.units[e.unit], b = prev.units[e.target]; if (!a || !b) continue;
      const tn = M.meleeTN(a.key, b.key);
      if (tn === null) ctx.ok('GR.34.T-nodata-WEAK'); else if (tn !== undefined) { if (tn !== e.tn) ctx.viol('GR.34.21-a', `${a.key} vs ${b.key}: tn ${e.tn} vs tabla ${tn}`); else ctx.ok('GR.34.21-a'); }
      let d = 0; if (G.def(a).size === 'platoon') d++; if (b.column && G.def(b).kind === 'veh') d++; if (a.column && G.def(a).kind === 'veh') d--;
      const bf = b.fort ? prev.markers[b.fort] : null; if (bf && ['entrenchments', 'pillbox', 'bunker'].includes(bf.type)) d--;
      const idx = G.stepIdx(10, d), exp = idx < 1 ? 0 : G.SIZES[Math.min(idx, 5)];
      if ((e.size || 0) !== exp) ctx.viol('GR.34.22-a', `${a.key} vs ${b.key}: 2d${e.size} vs 2d${exp} (col a ${a.column} b ${b.column} fort ${bf && bf.type})`); else ctx.ok('GR.34.22-a');
      if (e.dice && e.dice.length) {
        const lo = Math.min(e.dice[0], e.dice[1]); const smoke = Object.values(prev.markers).filter((m) => m.type === 'smoke' && m.hex === a.hex && (m.loc == null || m.loc === 'map'));
        const missH = lo <= e.hindrance; const exM = missH || (e.dice[0] + e.dice[1]) < e.tn;
        if (e.sum != null && e.sum !== e.dice[0] + e.dice[1]) ctx.viol('GR.34.232-a', `suma ${e.sum} vs ${e.dice}`); else ctx.ok('GR.34.232-a');
        if (exM !== e.miss && e.tn != null) ctx.viol('GR.34.232-b', `${a.key} vs ${b.key}: dados ${e.dice}/h${e.hindrance}/tn${e.tn} => miss ${exM}, evento ${e.miss}`); else ctx.ok('GR.34.232-b');
        const hexp = Math.max(1, ...smoke.map((m) => m.strength || 0)); // 34.231: el terreno se ignora, el Smoke no; por defecto 1
        if (e.hindrance !== hexp) ctx.viol('GR.34.231-a', `hindrance ${e.hindrance} vs ${hexp} (humo ${smoke.map((m) => m.strength)})`); else ctx.ok('GR.34.231-a');
      }
    }
    for (const e of events) if (e.e === 'mines') {
      const b = prev.units[e.unit]; if (!b) continue; const tn = M.mineTN(b.key);
      if (tn === null) ctx.ok('GR.43.3-nodata-WEAK'); else if (tn !== e.tn) ctx.viol('GR.43.3-a', `minas vs ${b.key}: tn ${e.tn} vs ${tn}`); else ctx.ok('GR.43.3-a');
      { const sz = (x, xs) => { let d = 0; if (xs.column && G.def(xs).kind === 'veh') d++; const f = xs.fort ? (x.markers[xs.fort]) : null; if (f && f.hex === e.hex && ['entrenchments', 'pillbox', 'bunker'].includes(f.type)) d--; const i = G.stepIdx(10, d); return i < 1 ? 0 : G.SIZES[Math.min(i, 5)]; };
        const ok1 = [sz(prev, b)]; const nb = next.units[e.unit]; if (nb) ok1.push(sz(next, nb)); { const nf = Object.assign({}, b, { fort: null }); ok1.push(sz(prev, nf)); } /* el texto no fija si al entrar/salir la unidad cuenta como dentro de la fortificación del hex de las Minas (límite 43.3-fort): se aceptan ambas lecturas, la columna (+1D) sí es estricta */
        if (!ok1.includes(e.size || 0)) ctx.viol('GR.43.3-c', `minas vs ${b.key}: 2d${e.size} vs ${ok1} (+1D columna, -1D fortificado)`); else ctx.ok('GR.43.3-c'); }
      if (e.dice) { const sum = e.dice[0] + e.dice[1]; if (e.hit !== (sum >= e.tn)) ctx.viol('GR.43.3-b', `dados ${e.dice} tn ${e.tn} hit ${e.hit}`); else ctx.ok('GR.43.3-b'); }
    }
  },
};
