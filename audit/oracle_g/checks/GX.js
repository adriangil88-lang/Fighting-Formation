'use strict';
// G.X — Humo (8, 21.12b, 26.23) y cartas de asset (10, 38). Escrito desde el texto.
const G = require('../lib/g_core'), T = require('../lib/g_state');
const onMap = (m) => m.type === 'smoke' && (m.loc == null || m.loc === 'map');
let st = {};
module.exports = {
  id: 'GX',
  init() { st = {}; },
  step(ctx, t) {
    const { prev, next, events, action } = t; if (t.mid || t.reroll) return;
    // 45.15: los Smoke "5" de Smoke Grenades pasan a "2" al terminar la orden
    if (action.type === 'smokeGrenades') st.sg = {};
    if (st.sg) { for (const e of events) if (e.e === 'smoke' && e.strength === 5) st.sg[e.hex] = true;
      if (events.some((e) => e.e === 'orderEnd')) { for (const h of Object.keys(st.sg)) { const nm = Object.values(next.markers).find((m) => m.type === 'smoke' && m.hex === h && (m.loc == null || m.loc === 'map'));
          if (events.some((e) => e.e === 'turn')) continue;
          if (!nm || nm.strength !== 2) ctx.viol('GX.45.15-a', `hex ${h}: Smoke de Smoke Grenades debe quedar en 2 al acabar la orden (${nm ? nm.strength : 'sin marcador'})`); else ctx.ok('GX.45.15-a'); }
        st.sg = null; } }
    // 8.3: dos Smoke en un hex no se apilan: el de mayor fuerza manda (el nuevo sustituye al débil, nunca al fuerte)
    if (!events.some((e) => e.e === 'turn' || e.e === 'smokeDepleted' || e.e === 'smokeBlown' || e.e === 'smokeMoved')) {
      const by = {}; for (const e of events) if (e.e === 'smoke' && e.hex) by[e.hex] = Math.max(by[e.hex] || 0, e.strength);
      for (const h of Object.keys(by)) { const pm = Object.values(prev.markers).find((m) => m.type === 'smoke' && m.hex === h && (m.loc == null || m.loc === 'map')); const nm = Object.values(next.markers).filter((m) => m.type === 'smoke' && m.hex === h && (m.loc == null || m.loc === 'map'));
        const exp = Math.max(pm ? pm.strength : 0, by[h]);
        if (nm.length !== 1 || nm[0].strength !== exp) ctx.viol('GX.8.3-c', `hex ${h}: smoke previo ${pm ? pm.strength : '-'} + nuevo ${by[h]} => esperado un marcador de ${exp}, hay ${nm.map((m) => m.strength)}`); else ctx.ok('GX.8.3-c'); } }
    // 8.3 / 21.12b: al final de cada turno se retiran los Smoke agotados (2) y los de fuerza completa (5) pasan a agotados
    const ti = events.findIndex((e) => e.e === 'turn');
    if (ti >= 0 && next.phase !== 'over' && !events.some((e) => e.e === 'gameOver')) {
      const before = Object.values(prev.markers).filter(onMap); const moved = events.slice(0, ti).filter((e) => e.e === 'smokeMoved' || e.e === 'smokePlaced' || e.e === 'smoke');
      const sdEnd = events.some((e) => e.e === 'suddenDeath' && e.end);
      const blown = new Set(events.filter((e) => e.e === 'smokeBlown').map((e) => e.marker));
      if (!sdEnd) for (const m of before) {
        if (blown.has(m.id)) { ctx.ok('GX.50.BR-blown'); continue; }
        const n = next.markers[m.id];
        if (m.strength === 2 && events.slice(0, ti).some((e) => e.e === 'smoke' && e.hex === m.hex && e.strength === 5)) { if (!n || !onMap(n) || n.strength !== 2) ctx.viol('GX.8.3-d', `Smoke ${m.id} reforzado a 5 en el mismo paso debe quedar agotado (2) tras el fin de turno (${n && n.strength})`); else ctx.ok('GX.8.3-d'); }
        else if (m.strength === 2) { if (n && onMap(n)) ctx.viol('GX.8.3-a', `Smoke agotado ${m.id} sigue en el mapa tras el fin de turno`); else ctx.ok('GX.8.3-a'); }
        else if (m.strength === 5 && events.slice(0, ti).some((e) => e.e === 'smokeDepleted' && e.hex === m.hex)) { if (n && onMap(n)) ctx.viol('GX.8.3-a', `Smoke ${m.id} agotado (45.15) en el mismo paso y sigue tras el fin de turno`); else ctx.ok('GX.8.3-a'); }
        else if (m.strength === 5) { if (!n || !onMap(n) || n.strength !== 2) ctx.viol('GX.8.3-b', `Smoke ${m.id} de fuerza completa no pasa a agotado (${n && n.strength})`); else ctx.ok('GX.8.3-b'); }
      }
      void moved;
    }
    // 26.23 barrage de humo: marcador de fuerza completa (5) en el hex del SR (donde cae) y en los seis adyacentes; WP (US) usa el lado 2 y ataca (el ataque no se comprueba)
    { const acc = events.find((e) => e.e === 'accuracy'); if (acc) st.acc = acc;
      if (next.pending && next.pending.type === 'smokePlace' && next.pending.fixed && !(prev.pending && prev.pending.type === 'smokePlace')) {
        const c = st.acc && (st.acc.landed || st.acc.sr); const g = G.geo(next.map);
        if (c) { const want = new Set([c, ...g.nb[c]]); const got = new Set(next.pending.fixed);
          if (want.size !== got.size || [...want].some((h) => !got.has(h))) ctx.viol('GX.26.23-a', `humo previsto en ${[...got]} vs SR+6 vecinos de ${c}`); else ctx.ok('GX.26.23-a'); }
      }
      if (action.type === 'smokePlace' && prev.pending && prev.pending.fixed) {
        if (!prev.pending.fixed.includes(action.hex)) ctx.viol('GX.26.23-d', `humo en ${action.hex} fuera de los siete hexes`); else ctx.ok('GX.26.23-d');
        const sm = events.find((e) => e.e === 'smoke' && e.hex === action.hex); const want = action.wp ? 2 : 5;
        if (!events.some((e) => e.e === 'turn' || e.e === 'smokeDepleted')) { const smk = (S) => Object.values(S.markers).find((m) => m.type === 'smoke' && m.hex === action.hex && (m.loc == null || m.loc === 'map')); const pm = smk(prev), nm = smk(next); const exp = Math.max(pm ? pm.strength : 0, want);
          if (!nm || nm.strength !== exp) ctx.viol('GX.26.23-e', `hex ${action.hex}: smoke previo ${pm ? pm.strength : '-'} + colocar ${want} => ${exp}, queda ${nm ? nm.strength : 'nada'}`); else ctx.ok('GX.26.23-e'); }
        if (sm && sm.strength !== want) ctx.viol('GX.26.23-b', `humo ${sm.strength} vs ${want} (wp ${!!action.wp})`); else if (sm) ctx.ok('GX.26.23-b');
      } }
    // 10/38: toda carta jugada sale de la mano y no vuelve a ella en el mismo paso (excepto robos)
    if (action.type === 'playAsset' || action.type === 'playReaction') {
      const side = events.find((e) => e.e === 'asset' || e.e === 'airSupport'); const sd = side && side.side;
      if (sd && action.card != null) { if (next.hands[sd].includes(action.card) && !events.some((e) => e.e === 'draw' && (e.cards || []).includes(action.card))) ctx.viol('GX.10-a', `carta ${action.card} sigue en la mano tras jugarla`); else ctx.ok('GX.10-a'); }
    }
  },
};
