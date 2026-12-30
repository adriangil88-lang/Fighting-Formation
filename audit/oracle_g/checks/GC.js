'use strict';
// G.C — Mando y fin de turno (4.3, 4.34, 21.12b-d): Regroup de Command, Smoke Depletion, Sniper Activity, captura de Command.
const G = require('../lib/g_core'), T = require('../lib/g_state');
const cmds = (S) => Object.values(S.markers).filter((m) => m.type === 'command');
let snap = null, evSeen = false;
module.exports = {
  id: 'GC',
  init() { snap = null; evSeen = false; },
  step(ctx, t) {
    const { prev, next, events } = t; if (t.mid || t.reroll) return;
    // 4.34 captura: Command activo con enemigo en su hex y ningún amigo -> eliminado
    for (const m of cmds(next)) if (m.loc === 'map') {
      const us = T.onMap(next, m.hex).filter((u) => !u.hidden); const en = us.some((u) => u.side !== m.side), fr = us.some((u) => u.side === m.side);
      if (en && !fr && events.some((e) => e.e === 'orderEnd')) ctx.viol('GC.4.34-a', `Command ${m.id} (${m.side}) en ${m.hex} con enemigo y sin amigos al terminar la orden`); else if (en) ctx.ok('GC.4.34-a');
    }
    for (const e of events) if (e.e === 'commandCaptured') {
      const us = T.onMap(next, e.hex).filter((u) => !u.hidden);
      if (us.some((u) => u.side === e.side)) ctx.viol('GC.4.34-b', `captura en ${e.hex} con unidad amiga presente`); else ctx.ok('GC.4.34-b');
    }
    // 21.12c Sniper Activity: count = Command activos enemigos; 1d10; <= count -> el rival elige
    for (const e of events) if (e.e === 'sniperRoll') {
      const en = e.side === 'US' ? 'GE' : 'US'; const cnt = cmds(prev).filter((m) => m.side === en && m.loc === 'map').length;
      if (e.count !== cnt) ctx.viol('GC.21.12c-a', `Sniper ${e.side}: count ${e.count} vs Command enemigos activos ${cnt}`); else ctx.ok('GC.21.12c-a');
      if (e.roll < 1 || e.roll > 10) ctx.viol('GC.21.12c-b', `1d10 ${e.roll}`); else ctx.ok('GC.21.12c-b');
      const respond = e.roll <= e.count; const pend = next.pending && next.pending.type === 'sniperResponse';
      if (respond && !pend && !events.some((x) => x.e === 'commandEliminated' || x.e === 'cnc')) ctx.viol('GC.21.12c-c', `roll ${e.roll} <= ${e.count} sin respuesta del rival`); else if (respond) ctx.ok('GC.21.12c-c');
      if (!respond && (pend || events.some((x) => x.e === 'commandEliminated'))) ctx.viol('GC.21.12c-d', `roll ${e.roll} > ${e.count} pero hay efecto`); else if (!respond) ctx.ok('GC.21.12c-d');
    }
    for (const e of events) if (e.e === 'cnc') { const was = prev.cmdRadius[e.side]; if (e.level !== Math.max(0, was - 1) || next.cmdRadius[e.side] !== e.level) ctx.viol('GC.21.12c-e', `C&C ${e.side}: ${was} -> ${e.level}/${next.cmdRadius[e.side]}`); else ctx.ok('GC.21.12c-e'); }
    for (const e of events) if (e.e === 'commandEliminated') { const m = next.markers[e.marker]; if (m && m.loc === 'map') ctx.viol('GC.21.12c-f', `Command ${e.marker} eliminado sigue en el mapa`); else ctx.ok('GC.21.12c-f'); }
    // 21.12b/d: instantánea al avanzar el turno y comparación al reseed (sin eventos opcionales)
    if (events.some((e) => e.e === 'turn')) { const comb = true; const ti = events.findIndex((e) => e.e === 'turn'); snap = JSON.parse(JSON.stringify({ markers: prev.markers }));
      if (comb) for (const e of events.slice(0, ti)) { if (e.e === 'flipCommand' && snap.markers[e.marker]) snap.markers[e.marker].face = e.face; if (e.e === 'placeCommand' && snap.markers[e.marker]) { snap.markers[e.marker].loc = 'map'; snap.markers[e.marker].hex = e.hex; snap.markers[e.marker].face = 'mission'; } }
      evSeen = !!(prev.options && prev.options.events); }
    if (snap && events.some((e) => e.e === 'reseedRoll') && !evSeen && next.phase !== 'over') {
      for (const m of cmds({ markers: snap.markers })) {
        const n = next.markers[m.id]; if (!n) continue;
        if (events.some((e) => e.e === 'commandEliminated' && e.marker === m.id)) continue;
        let exp = null;
        if (m.loc === 'pending') exp = { loc: 'available', face: 'mission' }; else if (m.loc === 'map' && m.face === 'tactical') exp = { loc: 'pending' }; else if (m.loc === 'map' && m.face === 'mission') exp = { loc: 'map', face: 'tactical' };
        if (!exp) continue;
        const okk = n.loc === exp.loc && (exp.face == null || n.face === exp.face);
        if (!okk && !(n.loc === 'map' && n.hex == null)) ctx.viol('GC.21.12d-a', `Command ${m.id} ${m.loc}/${m.face} -> ${n.loc}/${n.face} (esperado ${exp.loc}/${exp.face || '-'})`); else ctx.ok('GC.21.12d-a');
      }
      snap = null;
    }
  },
};
