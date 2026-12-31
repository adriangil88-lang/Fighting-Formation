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
  if (S.breaches && S.breaches[G.ekey(from, to)] === 'trench') { ed = 'trench'; why.push('7.C trench marker'); }
  else if (ed && S.breaches && S.breaches[G.ekey(from, to)]) { ed = null; why.push('breached'); }
  // 42.31: un leg unit que cruza un hexside con trinchera paga sólo 1 MP e ignora Mines/Roadblock/Wire y el resto del terreno de ese hexside
  if (ed === 'trench' && mode === 'leg') { let c1 = 1; const dl1 = (th.level || 0) - (fh.level || 0); if (dl1 > 0) c1 += dl1 * G.UPHILL.leg; return { c: reverse ? c1 * 3 : c1, why: ['42.31'], trenchEdge: true }; }
  if (roadSide) { c = G.ROAD_COST[mode]; why.push('road'); if (ed === 'tankObstacle') { const ec = G.EDGE_COST.tankObstacle[mode]; if (ec == null) return { imp: true, why: 'tankObstacle' }; c += ec; why.push('tankObstacle'); } else if (ed === 'wall') { c += G.EDGE_COST.wall[mode]; why.push('wall'); } }
  else {
    const tc = G.TYPE_COST[th.type]; if (!tc) return null; c = tc[mode];
    if ((th.type === 'building' || th.type === 'woods') && mode !== 'leg') { if (th.centerOnArtwork) c = roadSide ? G.ROAD_COST[mode] : null; else c = mode === 'track' ? 2 : 3; }
    if (c == null) return { imp: true };
    if (ed) { const ec = G.EDGE_COST[ed]; if (!ec) return { weak: 'edge:' + ed }; if (ec[mode] == null) return { imp: true, why: 'edge' }; c += ec[mode]; why.push(ed); }
  }
  const dl = (th.level || 0) - (fh.level || 0); if (dl > 0) { c += dl * G.UPHILL[mode]; why.push('up' + dl); }
  if (reverse) c *= 3;
  const mk = Object.values(S.markers).filter((m) => (m.loc == null || m.loc === 'map') && m.hex === to && ['wire', 'roadblock', 'obstacleBreach'].includes(m.type));
  if (mk.length) { // 43.5 Roadblock: leg x2 (track sólo Advance, wheel imposible); 43.6 Wire: track x2 (leg sólo Advance, wheel imposible). Lectura (43.6-e): se duplica el coste de entrada del hex solo, o con hexside y subida
    const kinds = new Set(mk.map((m) => m.type)); const dbl = (kinds.has('roadblock') && mode === 'leg') || (kinds.has('wire') && mode === 'track');
    if (dbl && !kinds.has('obstacleBreach')) { const cb = reverse ? c / 3 : c; const up = dl > 0 ? dl * G.UPHILL[mode] : 0; const t0 = roadSide ? G.ROAD_COST[mode] : G.TYPE_COST[th.type][mode]; const alts = [2 * t0 + (cb - t0), 2 * cb, 2 * (cb - up) + up];
      return { cAny: alts.map((x) => (reverse ? x * 3 : x)), why: ['x2'], c: alts[0] * (reverse ? 3 : 1) }; }
    return { weak: 'marker:' + [...kinds] }; }
  if (th.craters && th.type === 'open' && !roadSide) { const CR = { leg: 1, track: 2, wheel: 3 }[mode]; let c2 = CR; if (ed) { const ec2 = G.EDGE_COST[ed]; if (ec2 && ec2[mode] != null) c2 += ec2[mode]; else return { weak: 'craters-edge', c }; } if (dl > 0) c2 += dl * G.UPHILL[mode]; if (reverse) c2 *= 3; return { c: c2, why: ['craters'] }; }
  if (th.craters) return { weak: 'craters', c };
  return { c, why };
}
// 8.F: hexes dentro de la línea roja discontinua; leídos del dibujo de map08 (superpuesto el listado sobre la imagen y comprobado a ojo)
const MF8 = new Set('A4 A5 A6 A7 B3 B4 B5 B6 C4 C5 C6 C7 D3 D4 D5 D6 E4 E5 E6 E7 F3 F4 F5 F6 G4 G5 G6 G7 H3 H4 H5 H6 I4 I5 I6 I7 J4 J5 J6 J7 K5 K6 K7 K8 L5 L6 L7 L8 M6 M7 M8 M9 N6 N7 N8 N9 O7 O8 O9 O10 P7 P8 P9 P10 Q8 Q9 Q10 Q11 R8 R9 R10 R11'.split(' '));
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
    // 24.102: máximo 3 (pelotón = 3, escuadra = 1) vehículos En Columna por hex
    { const ld = {}; for (const x of Object.values(next.units)) if (x.loc === 'map' && x.column && x.hex) ld[x.hex] = (ld[x.hex] || 0) + (/_PL$/.test(x.key) ? 3 : 1);
      const lp = {}; for (const x of Object.values(prev.units)) if (x.loc === 'map' && x.column && x.hex) lp[x.hex] = (lp[x.hex] || 0) + (/_PL$/.test(x.key) ? 3 : 1);
      for (const h of Object.keys(ld)) { if (ld[h] > 3 && ld[h] > (lp[h] || 0)) ctx.viol('GM.24.102-a', `${h}: carga En Columna ${ld[h]} > 3`); else ctx.ok('GM.24.102-a'); } }
    const run = {};
    for (const e of events) if (e.e === 'move') {
      const u = prev.units[e.unit]; if (!u) continue;
      const mv = G.dist(prev.map, e.from, e.to); if (mv !== 1) { ctx.viol('GM.35.1-a', `${u.key}: ${e.from}->${e.to} no son adyacentes (dist ${mv})`); continue; } ctx.ok('GM.35.1-a');
      { // 43.5 / 43.6: Roadblock (oruga sólo Advance, rueda imposible) y Wire (leg sólo Advance, rueda imposible), al entrar O salir del hex
        const md = G.def(u).back.mode; const mkAt = (h) => Object.values(prev.markers).filter((m) => (m.loc == null || m.loc === 'map') && m.hex === h && (m.type === 'wire' || m.type === 'roadblock')).map((m) => m.type);
        const kinds = new Set([...mkAt(e.to), ...mkAt(e.from)]); const connTr = T.edgeType(prev, e.from, e.to) === 'trench' && md === 'leg'; // 42.31: la trinchera conectada ignora Mines/Roadblock/Wire
        if (!connTr) {
          if (md === 'wheel' && kinds.size) ctx.viol('GM.43.5-b', `${u.key} (rueda) entra/sale de un hex con ${[...kinds]} (imposible)`); else if (md === 'wheel') ctx.ok('GM.43.5-b');
          const advOnly = (md === 'leg' && kinds.has('wire')) || (md === 'track' && kinds.has('roadblock'));
          if (advOnly && !/Advance/.test(prev.order.name || '')) ctx.viol('GM.43.6-a', `${u.key} (${md}) con ${[...kinds]} en ${e.from}->${e.to} fuera de una orden Advance (${prev.order.name})`); else if (advOnly) ctx.ok('GM.43.6-a');
        } }
      const ex = expectedCost(prev, u, e.from, e.to, e.reverse);
      if (!ex) continue;
      if (prev.scenario === 8 && G.def(u).kind === 'veh' && MF8.has(e.to)) { // 8.F: minefield AV
        const av = events.find((x) => x.e === 'avMinefield' && x.unit === e.unit && x.hex === e.to);
        if (!av) ctx.viol('GM.8.F-a', `${u.key} entra en ${e.to} (campo AV) sin ataque ni exención`);
        else {
          ctx.ok('GM.8.F-a');
          if (av.exempt) { if (!(action.double && u.side === 'US')) ctx.viol('GM.8.F-b', 'exento sin Combined Arms + doble coste US'); else { ctx.ok('GM.8.F-b'); if (ex.c != null) ex.c *= 2; } }
          else {
            const sum = (d) => d.reduce((a, b) => a + b, 0); const ar = G.faceOf(u).armor;
            if (av.at !== sum(av.dice) + 20 || av.dice.length !== 2) ctx.viol('GM.8.F-c', `AT ${av.at} vs 20+${av.dice}`); else ctx.ok('GM.8.F-c');
            if (!ar || !(av.defense === (ar[1] != null ? ar[1] : ar[0]) || av.defense === ar[ar.length - 1])) ctx.viol('GM.8.F-d', `defensa ${av.defense} vs blindaje ${ar}`); else ctx.ok('GM.8.F-d');
            if (av.dt !== sum(av.ddice) + av.defense) ctx.viol('GM.8.F-e', `DT ${av.dt} vs ${av.ddice}+${av.defense} (sin cobertura)`); else ctx.ok('GM.8.F-e');
            if (av.hit !== (av.dt < av.at)) ctx.viol('GM.8.F-f', `hit ${av.hit} con dt ${av.dt} at ${av.at}`); else ctx.ok('GM.8.F-f');
            if (av.hit && !events.some((x) => (x.e === 'hit' || x.e === 'eliminated') && x.unit === e.unit)) ctx.viol('GM.8.F-g', 'impacto sin consecuencia'); else if (av.hit) ctx.ok('GM.8.F-g');
          }
        }
      }
      if (prev.scenario === 12 && G.def(u).kind === 'veh') { // 12.C: Tigers
        const tg = (x) => /Tiger/.test(x.key); const here = T.onMap(prev, e.to).filter((x) => x.id !== u.id && G.def(x).kind === 'veh');
        if (tg(u) && here.some(tg)) ctx.viol('GM.12.C-a', `Tiger entra en ${e.to} con otro Tiger`); else if (tg(u)) ctx.ok('GM.12.C-a');
        if (tg(u) && here.some((x) => x.column)) ctx.viol('GM.12.C-b', `Tiger entra en ${e.to} con un vehículo En Columna`); else if (tg(u)) ctx.ok('GM.12.C-b');
        if (!tg(u) && here.some((x) => tg(x) && x.column)) ctx.viol('GM.12.C-c', `${u.key} entra en ${e.to} con un Tiger En Columna`); else if (!tg(u)) ctx.ok('GM.12.C-c');
        if (tg(u)) { // Bog Check al cruzar cualquier hexside que no cruce también una carretera gris (mejorada): la imagen no distingue por texto -> estricto sólo si no hay carretera en ese lado
          const sd = (a, b) => { const g = G.geo(prev.map); return g.dirs[a].indexOf(b); };
          const th = G.ter(prev.map).hexes, d1 = sd(e.from, e.to), d2 = sd(e.to, e.from);
          const road = th[e.from].road && th[e.to].road && (th[e.from].roadSides || []).includes(NAMES[d1]) && (th[e.to].roadSides || []).includes(NAMES[d2]);
          const bog = events.some((x) => x.e === 'bog' && x.unit === e.unit && x.kind === 'bocage');
          if (!road) { if (!bog) ctx.viol('GM.12.C-d', `Tiger cruza ${e.from}|${e.to} fuera de carretera sin Bog Check`); else ctx.ok('GM.12.C-d'); }
          else ctx.ok('GM.12.C-d-WEAK'); // carretera: gris o no gris sólo se distingue en el dibujo (límite D.X-s12-paved)
        }
      }
      if (ex.imp) { // hex impasable: sólo si el vehículo va en carretera/en columna (24.10)
        if (!u.column && !(e.cost >= 0 && G.def(u).back.mode === 'leg')) ctx.viol('GM.24.2-imp', `${u.key} ${G.def(u).back.mode} entra en ${e.to} impasable ${ex.why || ''}`); else ctx.ok('GM.24.2-imp-WEAK');
        continue;
      }
      if (ex.cAny) { if (ex.cAny.some((x) => Math.abs(x - e.cost) < 1e-9) || (u.insideCrater && ex.cAny.some((x) => Math.abs(x + 2 - e.cost) < 1e-9))) ctx.ok('GM.43.5-x2'); else ctx.viol('GM.43.5-x2', `${u.key} ${e.from}->${e.to}: coste ${e.cost} no es ninguna de las lecturas del doble ${ex.cAny}`); continue; }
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
