'use strict';
// G.M — Movimiento (24.2, 24.55, 35.1, 35.2, 35.22, 35.23, 31, 32.1): coste de entrada por terreno, subida, aristas, marcha atrás, PM.
const G = require('../lib/g_core'), T = require('../lib/g_state');
const NAMES = ['E', 'SE', 'SW', 'W', 'NW', 'NE'];
// 9.B Bridgehead: 7 hexsides 'B' leídos en la imagen del mapa 9 (rodeados en /tmp/g_s9.png); con un Engineer en uno de sus hexes el arroyo cuenta como terreno abierto
const B9 = new Set(['A4|A5', 'F4|F5', 'I5|I6', 'I6|J5', 'J5|J6', 'K6|K7', 'P10|P9']);
function expectedCost(S, u, from, to, reverse) {
  const mode = G.def(u).back.mode, th = T.tl(S, to), fh = T.tl(S, from); if (!th || !fh) return null;
  const g = G.geo(S.map); const d = g.dirs[to].indexOf(from); const roadSide = d >= 0 && th.road && (th.roadSides || []).includes(NAMES[d]) && fh.road;
  let c, why = [];
  let ed = T.edgeType(S, from, to); if (ed === 'stream' && S.scenario === 9 && B9.has(G.ekey(from, to)) && Object.values(S.units).some((x) => x.loc === 'map' && /Engineer/.test(x.key) && (x.hex === from || x.hex === to))) { ed = null; why.push('9.B'); }
  if (ed && S.breaches && S.breaches[G.ekey(from, to)]) { ed = null; why.push('breached'); }
  if (roadSide) { c = G.ROAD_COST[mode]; why.push('road'); if (ed === 'tankObstacle') { const ec = G.EDGE_COST.tankObstacle[mode]; if (ec == null) return { imp: true, why: 'tankObstacle' }; c += ec; why.push('tankObstacle'); } else if (ed === 'wall') { c += G.EDGE_COST.wall[mode]; why.push('wall'); } }
  else {
    const tc = G.TYPE_COST[th.type]; if (!tc) return null; c = tc[mode];
    if ((th.type === 'building' || th.type === 'woods') && mode !== 'leg') { if (th.centerOnArtwork) c = roadSide ? G.ROAD_COST[mode] : null; else c = mode === 'track' ? 2 : 3; }
    if (th.type === 'commTrench' && fh.type === 'commTrench' && mode === 'leg') return { weak: 'trench' };
    if (c == null) return { imp: true };
    if (ed) { const ec = G.EDGE_COST[ed]; if (!ec) return { weak: 'edge:' + ed }; if (ec[mode] == null) return { imp: true, why: 'edge' }; c += ec[mode]; why.push(ed); }
  }
  const dl = (th.level || 0) - (fh.level || 0); if (dl > 0) { c += dl * G.UPHILL[mode]; why.push('up' + dl); }
  if (reverse) c *= 3;
  const mk = Object.values(S.markers).filter((m) => (m.loc == null || m.loc === 'map') && m.hex === to && ['wire', 'roadblock', 'obstacleBreach'].includes(m.type));
  if (mk.length) return { weak: 'marker:' + mk.map((m) => m.type) };
  if (th.craters) return { weak: 'craters', c };
  return { c, why };
}
const FORT8H = ['J15', 'J16', 'K15', 'K16', 'K17', 'L14', 'L15', 'L16', 'M15', 'M16'];
function sc8Trench(S, u, from, to) {
  if (S.scenario !== 8 || !u.fort || G.def(u).kind !== 'inf') return false;
  const m = S.markers[u.fort]; if (!m || !/entrench|pillbox/i.test(m.type)) return false;
  if (FORT8H.includes(from) || FORT8H.includes(to)) return false;
  if (T.lvl(S, from) !== T.lvl(S, to)) return false;
  return Object.values(S.markers).some((k) => k.hex === to && /entrench|pillbox/i.test(k.type));
}
module.exports = {
  id: 'GM',
  step(ctx, t) {
    const { prev, next, events, action } = t; if (t.mid || t.reroll) return;
    const run = {};
    for (const e of events) if (e.e === 'move') {
      const u = prev.units[e.unit]; if (!u) continue;
      const mv = G.dist(prev.map, e.from, e.to); if (mv !== 1) { ctx.viol('GM.35.1-a', `${u.key}: ${e.from}->${e.to} no son adyacentes (dist ${mv})`); continue; } ctx.ok('GM.35.1-a');
      const ex = expectedCost(prev, u, e.from, e.to, e.reverse);
      if (!ex) continue;
      if (ex.imp) { // hex impasable: sólo si el vehículo va en carretera/en columna (24.10)
        if (!u.column && !(e.cost >= 0 && G.def(u).back.mode === 'leg')) ctx.viol('GM.24.2-imp', `${u.key} ${G.def(u).back.mode} entra en ${e.to} impasable ${ex.why || ''}`); else ctx.ok('GM.24.2-imp-WEAK');
        continue;
      }
      if (ex.weak) { ctx.ok('GM.35.1-weak:' + String(ex.weak).split(':')[0]); if (ex.c != null && e.cost < ex.c) ctx.viol('GM.35.1-lb', `${u.key} ${e.from}->${e.to}: coste ${e.cost} < mínimo ${ex.c} (${ex.weak})`); continue; }
      if (sc8Trench(prev, u, e.from, e.to)) { // 8.D: de dentro de un Entrenchment/Pillbox a otro adyacente, máximo 1 PM
        if (Math.abs(e.cost - Math.min(ex.c, 1)) < 1e-9) { ctx.ok('GM.8.D-a'); continue; }
        if (Math.abs(e.cost - ex.c) < 1e-9) { ctx.ok('GM.8.D-a-WEAK'); continue; } // capacidad del destino / línea de cresta no verificable sin la imagen
      }
      if (u.insideCrater && Math.abs(e.cost - (ex.c + 2)) < 1e-9) { ctx.ok('GM.42.42-c'); } else if (Math.abs(e.cost - ex.c) > 1e-9) ctx.viol('GM.35.1-b', `${u.key} ${G.def(u).back.mode} ${e.from}(${T.tl(prev, e.from).type})->${e.to}(${T.tl(prev, e.to).type}) coste ${e.cost} vs ${ex.c} [${(ex.why || []).join(',')}]${e.reverse ? ' reverse' : ''}`); else ctx.ok('GM.35.1-b');
      if (action.breach) { // 42.12 / 42.81: brecha = todos los PM (salvo 1 para el primer pivote)
        const ed = T.edgeType(prev, e.from, e.to); if (!['bocage', 'tankObstacle'].includes(ed)) ctx.viol('GM.42.12-a', `${u.key}: brecha sin bocage/obstáculo en ${e.from}|${e.to}`); else ctx.ok('GM.42.12-a');
        if (e.mp !== 0) ctx.viol('GM.42.12-b', `${u.key}: brecha deja ${e.mp} PM`); else ctx.ok('GM.42.12-b'); run[e.unit] = e.mp; continue; }
      // PM: el restante baja en el coste
      const pm = run[e.unit] != null ? run[e.unit] : u.mp;
      if (pm - e.cost !== e.mp && !prev.order.name.startsWith('Adv')) ctx.viol('GM.35.1-c', `${u.key}: mp ${pm} - ${e.cost} != ${e.mp}`); else ctx.ok('GM.35.1-c');
      if (e.cost > pm + 1e-9) ctx.viol('GM.35.1-d', `${u.key}: coste ${e.cost} > PM ${pm}`); else ctx.ok('GM.35.1-d');
      run[e.unit] = e.mp;
      // 35.21: guns/vehículos sólo hacia delante (o atrás al triple)
      if (G.def(u).kind !== 'inf') {
        const fwd = G.geo(prev.map).dirs[e.from][u.facing];
        const back = G.geo(prev.map).dirs[e.from][(u.facing + 3) % 6];
        const f0 = run['f' + e.unit] != null ? run['f' + e.unit] : u.facing;
        if (!(e.to === G.geo(prev.map).dirs[e.from][f0] || e.to === G.geo(prev.map).dirs[e.from][(f0 + 3) % 6]) && !(prev.order && /Advance/.test(prev.order.name))) ctx.viol('GM.35.21-a', `${u.key}: entra en ${e.to} que no está delante/detrás (facing ${f0})`); else ctx.ok('GM.35.21-a');
        if (e.facing != null) run['f' + e.unit] = e.facing;
      }
    }
    // velocidad: en Move = velocidad impresa (dorso) ; Assault = mitad (32.1)
    if (events.some((e) => e.e === 'begin') && next.order && /^(Move|Assault)$/.test(next.order.name)) {
      for (const id of next.order.activated || []) { const u = next.units[id]; if (!u || u.loc !== 'map') continue; const sp = G.def(u).back.speed; const exp = next.order.name === 'Assault' ? sp / 2 : sp;
        if (u.mp !== exp && !(next.options && next.options.events)) ctx.viol('GM.35-a', `${u.key} ${next.order.name}: PM ${u.mp} vs ${exp}`); else if (u.mp === exp) ctx.ok('GM.35-a'); }
    }
  },
};
