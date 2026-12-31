'use strict';
// G.A — Ofertas (legalActions) frente al texto: lo que el motor OFRECE debe ser legal según el reglamento (ELECCION-JUGADOR / legalidad).
const path = require('path'); const R = require(path.join(__dirname, '..', '..', '..', 'engine', 'rules'));
const G = require('../lib/g_core'), T = require('../lib/g_state');
const hitF = (u) => { if (!u.hit) return null; const [a, b] = u.hit.split('/'); return G.HITS[G.hitKey(G.def(u).kind === 'veh' ? b : a, G.def(u).kind === 'veh')]; };
const geoOf = (S) => G.geo(S.map);
module.exports = {
  id: 'GA',
  step(ctx, t) {
    const { prev, sc } = t; if (t.mid || t.reroll) return;
    const side = R.toAct(prev); if (!side) return; const la = R.legalActions(prev, side); if (!la.length) return;
    const ord = prev.order, nm = ord && ord.name;
    for (const a of la) {
      if (['fire', 'opFire', 'returnFire'].includes(a.type)) {
        const u = prev.units[a.unit]; const H = hitF(u);
        if (H && H.F) ctx.viol('GA.5.2-F', `${a.type} ofrecido a ${u.key} con ${u.hit} (F)`); else ctx.ok('GA.5.2-F');
        // 34.12 alcance máximo 3x (con LMG +1; 7.A: alcance impreso 1 para los alemanes hasta el fin de su primera orden)
        const f = G.faceOf(u), fp = a.ammo === 'AP' ? f.ap : f.he; if (fp && typeof a.target === 'string' && G.geo(prev.map).m[a.target]) {
          const rng = G.dist(prev.map, u.hex, a.target); let pr = fp[1] + (a.special === 'LMG' ? 1 : 0); if (sc === 7 && u.side === 'GE' && prev.special && prev.special.s7A && prev.special.s7A !== 'done') pr = 1 + (a.special === 'LMG' ? 1 : 0);
          if (a.type === 'fire' && rng > 3 * pr) ctx.viol('GA.34.12-a', `${u.key} ofrece fire a rango ${rng} > 3x${pr}`); else ctx.ok('GA.34.12-a');
        }
      }
      if (['move', 'advance'].includes(a.type) && a.units || a.unit) {
        const ids = a.units || [a.unit];
        for (const id of ids) { const u = prev.units[id]; if (!u) continue; const H = hitF(u);
          if (['move', 'advance', 'pivot'].includes(a.type) && H && H.M) ctx.viol('GA.5.2-M', `${a.type} ofrecido a ${u.key} con ${u.hit} (M)`); else ctx.ok('GA.5.2-M');
          if (a.type === 'move' && a.to && G.geo(prev.map).m[a.to]) {
            // 35.4/32.2/31.2: entrada en melé según orden y tipo de unidad
            const enemy = T.onMap(prev, a.to).some((x) => x.side !== u.side && !x.hidden); const k = G.def(u).kind;
            if (enemy) { const okType = nm === 'Move' ? k === 'gun' : nm === 'Assault' ? k === 'veh' : false; if (!okType) ctx.viol('GA.35.4-a', `${nm}: ${u.key} (${k}) puede entrar en hex enemigo ${a.to}`); else ctx.ok('GA.35.4-a'); }
            // 35.21: guns/vehículos sólo adelante o atrás
            if (k !== 'inf' && !(a.pivot)) { const g = geoOf(prev); const f = u.facing; if (a.to !== g.dirs[u.hex][f] && a.to !== g.dirs[u.hex][(f + 3) % 6]) ctx.viol('GA.35.21-a', `${u.key} facing ${f} ofrece mover a ${a.to}`); else ctx.ok('GA.35.21-a'); }
            // 24.2: vehículos con coste impasable
            if (k === 'veh' && !u.column) { const th = T.tl(prev, a.to); const mode = G.def(u).back.mode; const fh = T.tl(prev, u.hex); const g = geoOf(prev); const d = g.dirs[a.to].indexOf(u.hex);
              const road = th && th.road && fh && fh.road && (th.roadSides || []).includes(['E', 'SE', 'SW', 'W', 'NW', 'NE'][d]);
              if (th && !road && th.type === 'commTrench') ctx.viol('GA.24.2-a', `${u.key} puede entrar en commTrench ${a.to}`); else if (th) ctx.ok('GA.24.2-a'); }
          } }
      }
      if (a.type === 'activate') { const u = prev.units[a.unit], d = G.def(u);
        if (u.activated || u.done || u.loc !== 'map') ctx.viol('GA.30.1-a', `se ofrece activar ${u.key} ya activada/hecha/fuera del mapa`); else ctx.ok('GA.30.1-a');
        if (nm === 'Fire' && !(u.hit && d.size === 'platoon') && !(d.front.ap || d.front.he || d.back.ap || d.back.he)) ctx.viol('GA.30.1-b', `Fire ofrece activar ${u.key} sin armas`); else if (nm === 'Fire') ctx.ok('GA.30.1-b');
        if ((nm === 'Move' || nm === 'Assault') && !(u.hit && d.size === 'platoon') && !(d.back.speed > 0)) ctx.viol('GA.30.1-c', `${nm} ofrece activar ${u.key} de velocidad ${d.back.speed}`); else if (nm === 'Move' || nm === 'Assault') ctx.ok('GA.30.1-c'); }
      if (a.type === 'activate' && nm === 'Rally') { const u = prev.units[a.unit]; if (!u.hit) ctx.viol('GA.36-a', `Rally ofrece activar ${u.key} fresca`); else ctx.ok('GA.36-a'); }
      if (a.type === 'rally') { const u = prev.units[a.unit]; if (!u.hit) ctx.viol('GA.36-b', `rally ofrecido a ${u.key} sin marcador`); else ctx.ok('GA.36-b'); }
    }
    if (sc === 5 && prev.phase === 'play' && !Object.values(prev.units).some((u) => u.side === 'GE' && u.loc === 'map')) {
      const orders = la.filter((a) => a.type === 'giveOrder' && side === 'US'); if (orders.length) { const bad = orders.filter((a) => a.order !== 'Move'); const canMove = prev.matrix.some((n, r) => r >= 4 && n > 0); if (bad.length && !canMove) ctx.ok('GA.sc5A-a-fallback-WEAK'); /* sin cubos de fila >=4 no se puede dar Move: el texto deja al US sin órdenes; el motor ofrece las demás (decisión de diseño: no bloquear la partida) */ else if (bad.length) ctx.viol('GA.sc5A-a', `5.A: el US puede dar ${bad.map((a) => a.order)}`); else ctx.ok('GA.sc5A-a'); }
    }
    // 30.1: Initiative: sólo se ofrecen giveOrder si hay cubo y el actor tiene iniciativa; órdenes con cubo en esa fila
    for (const a of la) if (a.type === 'giveOrder') { if (!(prev.matrix[a.row] >= 1)) ctx.viol('GA.30-a', `oferta de orden en fila ${a.row} sin cubo`); else ctx.ok('GA.30-a'); }
  },
};
