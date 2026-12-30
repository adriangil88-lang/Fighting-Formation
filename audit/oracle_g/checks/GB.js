'use strict';
// G.B — Barrage (26): precisión (Accuracy Grid), número objetivo de la Barrage Table + cobertura, tirada 2d20, resultados.
const G = require('../lib/g_core'), T = require('../lib/g_state'), M = require('../lib/g_map');
const ROW = { Fighter: 'Fighter', FighterBomber: 'FighterBomber', LightMortars: 'LightMortars', LightBattery: 'LightBattery', MortarBattery: 'MortarBattery', MediumBattery: 'MediumBattery', HeavyBattery: 'HeavyBattery', SuperHeavyBattery: 'SuperHeavyBattery' };
const FORTCOL = { 'Mines/Wire': 0, 'Entrench/Roadblk': 1, Pillbox: 2, Bunker: 3 };
let PL = null, ND = 0, NHI = 0;
const LOSB = require('../lib/g_los');
module.exports = {
  id: 'GB',
  init() { PL = null; },
  finish(ctx) { if (ND >= 120) { if (NHI === 0) ctx.viol('GB.26.5-a', `ningún dado de barrage >10 en ${ND} dados: no es d20`); else ctx.ok('GB.26.5-a'); } },
  step(ctx, t) {
    const { prev, next, events } = t; if (t.mid) return;
    if (t.action && t.action.type === 'playAsset' && t.action.sr) { const sp = prev.markers[t.action.spotter]; const as = events.find((e) => e.e === 'asset'); PL = { preplot: !!t.action.preplot, type: as && as.type, side: as && as.side, spotterHex: sp ? sp.hex : (prev.units[t.action.spotter] || {}).hex, sr: t.action.sr }; }
    const asset = events.find((e) => e.e === 'asset' || e.e === 'airSupport'); let rowName = asset && ROW[asset.type]; const preReg = (t.action && t.action.mode === 'preRegistered') || (prev.pending && prev.pending.play && prev.pending.play.mode === 'preRegistered'); if (preReg) rowName = 'HeavyBattery'; // escenario 3.B: Fighter/FB se juegan como Heavy Battery
    const dirTo1 = (map) => { // dirección (0..5 imagen) hacia la fila de hexes "1": vecino con el mismo prefijo y número-1
      const g = G.geo(map); for (const k of Object.keys(g.m)) { const m = /^([A-Z]+)(\d+)$/.exec(k); if (!m || +m[2] < 2) continue; const n = m[1] + (m[2] - 1); const d = g.dirs[k].indexOf(n); if (d >= 0) return d; } return null; };
    for (const e of events) if (e.e === 'accuracy' && e.roll == null) { if (!preReg || e.landed !== e.sr) ctx.viol('GB.3.B-a', `precisión sin tirada fuera de 3.B (${e.sr}->${e.landed})`); else ctx.ok('GB.3.B-a'); }
    for (const e of events) if (e.e === 'accuracy' && e.roll != null) {
      if (PL) { // 26.22 / 45.x: +6 por defecto, +12 con Pre-Plotted Fire (se entrega el Fate) y +12 fijo con Light Mortars; 8.B: el alemán resta la hindrance Command->SR
        const air = PL.type === 'Fighter' || PL.type === 'FighterBomber'; /* las cartas de aviación no tienen Pre-Plotted ni '+6 por defecto' (45.6/45.7) */
        const base = air ? 0 : (PL.type === 'LightMortars' || PL.preplot ? 12 : 6);
        if (t.sc === 8 && PL.side === 'GE' && PL.spotterHex && PL.sr && PL.spotterHex !== PL.sr) { const b = LOSB.bounds(prev, PL.spotterHex, PL.sr); if (e.bonus > base - b.lo || e.bonus < base - b.hi) ctx.viol('GB.8.B-a', `bonus ${e.bonus} fuera de [${base - b.hi}, ${base - b.lo}] (base ${base}, hindrance ${b.lo}..${b.hi}, ${PL.spotterHex}->${PL.sr})`); else ctx.ok('GB.8.B-a'); }
        else if (t.sc === 8 && PL.side === 'GE') ctx.ok('GB.8.B-a-WEAK');
        else if (e.bonus !== base) ctx.viol('GB.26.2-d', `bonus ${e.bonus} vs ${base} (${PL.type}, preplot ${PL.preplot})`); else ctx.ok('GB.26.2-d');
        if (PL.preplot && PL.type !== 'LightMortars' && !events.some((x) => x.e === 'fate') && !(t.action && t.action.type !== 'playAsset')) ctx.viol('GB.26.22-a', 'pre-plotted sin entregar el Fate'); else if (PL.preplot) ctx.ok('GB.26.22-a');
      }
      const fin = Math.min(e.roll + e.bonus, 20);
      if (e.final !== fin && e.final !== Math.max(1, fin)) ctx.viol('GB.26.2-a', `final ${e.final} vs roll ${e.roll}+${e.bonus}`); else ctx.ok('GB.26.2-a');
      if (e.roll < 1 || e.roll > 20) ctx.viol('GB.26.2-c', `1d20 fuera de rango ${e.roll}`); else ctx.ok('GB.26.2-c');
      // rejilla: 19+ = centro; 13-18 anillo 1, 7-12 anillo 2, 1-6 anillo 3, en la dirección (final-1)%6 contada en horario desde la fila "1"
      const f = e.final; const ring = f >= 19 ? 0 : f >= 13 ? 1 : f >= 7 ? 2 : f >= 1 ? 3 : null; const d1 = dirTo1(prev.map);
      if (ring == null || d1 == null) continue;
      const g = G.geo(prev.map); let h = e.sr; const dir = (d1 + ((f - 1) % 6)) % 6;
      for (let i = 0; i < ring && h; i++) h = g.dirs[h][dir];
      const exp = ring === 0 ? e.sr : h || null;
      if ((e.landed || null) !== exp) ctx.viol('GB.26.2-b', `final ${f}: aterriza ${e.landed} vs esperado ${exp} (sr ${e.sr}, anillo ${ring}, dir ${dir}, hacia fila 1 = ${d1})`); else ctx.ok('GB.26.2-b');
    }
    for (const e of events) if (e.e === 'barrageRoll') {
      let col = -1, cover = null, u = null;
      if (e.piece === 'unit') {
        u = prev.units[e.unit]; if (!u) continue; col = M.barrageCol(u, G.faceOf(u));
        const th = T.tl(prev, u.hex); cover = th ? G.TYPE_COVER[th.type] : 0; if (th && th.type === 'commTrench') cover = 6; if (prev.scenario === 8 && G.FORT8.has(u.hex)) cover = 11; if (u.column) cover = 0;
      } else { const fm = prev.markers[e.marker]; if (!fm) continue; col = { wire: 0, mines: 0, entrenchments: 1, roadblock: 1, pillbox: 2, bunker: 3 }[fm.type]; if (col == null) continue; cover = 0; }
      if (col < 0) { ctx.ok('GB.26.T-nocol-WEAK'); continue; }
      const rows = rowName ? [rowName] : Object.keys(G.BARRAGE);
      const wh = u ? u.hex : (prev.markers[e.marker] || {}).hex; const woods = (T.tl(prev, wh) || {}).type === 'woods'; const art = (r) => !/^Fighter/.test(r);
      const rowsOK = rows.filter((r) => G.BARRAGE[r][col] != null && G.BARRAGE[r][col] + e.cover - (woods && art(r) ? 2 : 0) === e.tn);
      if (!rowsOK.length) { if (G.BARRAGE[rows[0]][col] == null) ctx.ok('GB.26.T-dash'); else ctx.viol('GB.26.3-a', `${u ? u.key : e.marker} col ${G.BCOLS[col]}: tn ${e.tn} cover ${e.cover} no coincide con ${rowName || 'ninguna fila'} (${rowName ? G.BARRAGE[rowName][col] : ''})`); } else ctx.ok('GB.26.3-a');
      if (u && cover != null && e.cover !== cover && !(u.fort || u.insideCrater)) {
        const nb = G.geo(prev.map).nb[u.hex].some((n) => T.edgeType(prev, u.hex, n)); if (!(nb && e.cover > cover) && !(e.cover === cover - 2 && /Battery|Mortar/.test(rowName || ''))) ctx.viol('GB.26.4a-a', `${u.key} en ${u.hex}: cover ${e.cover} vs ${cover}`); else ctx.ok('GB.26.4a-a-WEAK');
      } else if (u && cover != null) ctx.ok('GB.26.4a-a');
      if (e.dice) { const sum = e.dice[0] + e.dice[1]; ND += 2; NHI += e.dice.filter((d) => d > 10).length;
        if (e.dice.some((d) => d < 1 || d > 20)) ctx.viol('GB.26.5-a', `2d20 fuera de rango ${e.dice}`); else ctx.ok('GB.26.5-a');
        if (e.hit !== (sum >= e.tn)) ctx.viol('GB.26.5-b', `${u ? u.key : e.marker}: ${sum} vs tn ${e.tn} => ${sum >= e.tn}, evento ${e.hit}`); else ctx.ok('GB.26.5-b'); }
      if (e.hit && u) { // consecuencia: fresca -> marcador; con marcador -> eliminada
        const elim = events.some((x) => x.e === 'eliminated' && x.unit === e.unit), hitEv = events.some((x) => x.e === 'hit' && x.unit === e.unit);
        if (!u.hit && !elim && !hitEv) ctx.viol('GB.26.6-a', `${u.key} impactada fresca sin marcador`); else if (!u.hit) ctx.ok('GB.26.6-a');
        if (u.hit && !elim && !events.filter((x) => x.e === 'barrageRoll' && x.unit === e.unit).length > 1) ctx.viol('GB.26.6-b', `${u.key} con marcador impactada y no eliminada`); else if (u.hit) ctx.ok('GB.26.6-b');
      }
    }
  },
};
