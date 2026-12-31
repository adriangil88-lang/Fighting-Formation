'use strict';
// G.V — Victoria (22, 21.3 y 'Victory Conditions' de cada escenario): VP en sombra desde eventos + ganador final.
const G = require('../lib/g_core'), T = require('../lib/g_state');
const ELIM = { 3: { side: 'GE', veh: 0, gun: 0, inf: 1 }, 4: { side: 'GE', veh: 3, gun: 2, inf: 1 }, 5: { side: 'GE', veh: 3, gun: 0, inf: 1 }, 6: { side: 'US', veh: 3, gun: 2, inf: 1 },
  7: { side: 'both', veh: 1, gun: 1, inf: 1 }, 9: { side: 'GE', veh: 3, gun: 0, inf: 1 }, 10: { side: 'GE', veh: 3, gun: 2, inf: 1 }, 11: { side: 'GE', veh: 3, gun: 0, inf: 1 }, 13: { side: 'GE', veh: 3, gun: 2, inf: 1 } };
const OBJ = { 3: { side: 'US', v: 8 }, 4: { side: 'US', v: 8 }, 5: { side: 'US', v: 8 }, 6: { side: 'GE', v: 6 }, 11: { side: 'US', v: 3 }, 13: { side: 'US', v: 7 } };
const INIT_VP = { 11: -12, 13: -14 }; // 'VP Marker: 12 (German)' / '14 (German)'
const INIT_CTRL = { 0: { A2: 'US', R4: 'GE' }, 6: 'US', 2: 'US', 1: 'GE', 3: 'GE', 4: 'GE', 5: 'GE', 7: 'GE', 11: 'GE', 13: 'GE' };
const kindOf = (k) => G.UNITS[k].kind === 'veh' ? 'veh' : G.UNITS[k].kind === 'gun' ? 'gun' : 'inf';
let prePend7 = false, sh = null, shLast = null, pend7 = false, lock7 = {};
const action7 = (t) => t.action.type;
module.exports = {
  id: 'GV',
  init(ctx, S, info) {
    sh = { vp: S.vp, ctl: Object.assign({}, S.control) }; shLast = null; pend7 = false; lock7 = {};
    if (info.fresh !== false) {
    if (INIT_VP[info.sc] != null && S.vp !== INIT_VP[info.sc]) ctx.viol('GV.60.34-a', `VP inicial ${S.vp} vs ${INIT_VP[info.sc]}`); else if (INIT_VP[info.sc] != null || S.vp === 0) ctx.ok('GV.60.34-a');
    const ic = INIT_CTRL[info.sc]; if (ic) { const vals = Object.values(S.control); const want = typeof ic === 'string' ? Object.keys(S.control).map(() => ic) : Object.values(ic);
      if (vals.length !== want.length || vals.some((v, i) => v !== want[i])) ctx.viol('GV.60.22-a', `control inicial ${JSON.stringify(S.control)}`); else ctx.ok('GV.60.22-a'); }
    }
    // nº de objetivos en el terreno (hexes con contorno rojo) vs texto: 0:7 (2 inicial + 5), 1:5, 2:5, 3:5, 4:5, 5:5, 6:4, 7:6, 11:6, 13:7
    const want = { 0: 7, 1: 5, 2: 5, 3: 5, 4: 5, 5: 5, 6: 4, 7: 6, 11: 6, 13: 7 }[info.sc];
    if (want) { const th = G.ter(S.map).hexes; const n = Object.keys(th).filter((h) => th[h].objective).length; if (n !== want && !(info.sc === 8)) ctx.viol('GV.22.3-a', `objetivos en mapa ${n} vs texto ${want}`); else ctx.ok('GV.22.3-a'); }
  },
  step(ctx, t) {
    const { prev, next, events, sc } = t; if (t.mid) return;
    if (t.reroll) { ctx.skip('GV.fate-reroll', 'la repetición Fate sustituye el paso anterior; se resincroniza la sombra'); sh.vp = next.vp; sh.ctl = Object.assign({}, next.control); pend7 = sc === 7 && (prePend7 || events.some((e) => e.e === 'turn')) && !events.some((e) => e.e === 'vp' && /objective turn/.test(e.why || '')); return; }
    shLast = JSON.parse(JSON.stringify(sh));
    let tracked = false;
    prePend7 = pend7;
    for (const e of events) {
      if (e.e === 'eliminated' && ELIM[sc] && e.why !== 'exit') {
        const r = ELIM[sc]; const u = prev.units[e.unit]; if (!u) continue; const gainer = u.side === 'US' ? 'GE' : 'US';
        if (r.side !== 'both' && r.side !== gainer) continue; const n = r[kindOf(u.key)]; sh.vp += gainer === 'US' ? n : -n; tracked = true; ctx.ok('GV.elim-' + kindOf(u.key));
      }
      if (e.e === 'exit' && (sc === 10 || sc === 13)) { const u = prev.units[e.unit]; if (u && u.side === 'US' && !u.hit) { sh.vp += G.UNITS[u.key].size === 'platoon' ? 3 : 1; tracked = true; ctx.ok('GV.exit-' + sc); } }
      if (e.e === 'control') {
        const o = OBJ[sc]; const old = sh.ctl[e.hex] == null ? null : sh.ctl[e.hex]; sh.ctl[e.hex] = e.side;
        if (o) { const sgn = o.side === 'US' ? 1 : -1; if (e.side === o.side && old !== o.side) sh.vp += sgn * o.v; else if (old === o.side && e.side !== o.side) sh.vp -= sgn * o.v; tracked = true; }
        if (e.from !== old && !(e.from == null && old == null)) ctx.viol('GV.22.3-b', `control ${e.hex}: from ${e.from} vs sombra ${old}`); else ctx.ok('GV.22.3-b');
      }
    }
    if (sc === 7) { // 'Whenever the Time marker advances, if the game doesn't end due to Sudden Death, each side gains 1 VP for every objective it controls'
      const wasPend = pend7; if (events.some((e) => e.e === 'turn')) pend7 = true;
      if (pend7) {
        let d = 0; for (const h of Object.keys(sh.ctl)) d += sh.ctl[h] === 'US' ? 1 : sh.ctl[h] === 'GE' ? -1 : 0;
        if (next.vp === sh.vp + d && d !== 0) { sh.vp += d; pend7 = false; ctx.ok('GV.sc7-a'); }
        else if (wasPend && action7(t) === 'giveOrder') { ctx.viol('GV.sc7-a', `nueva orden sin otorgar ${d} VP por objetivos (vp ${next.vp}, sombra ${sh.vp})`); pend7 = false; }
        else if (next.phase === 'over') { pend7 = false; ctx.ok('GV.sc7-a-SD-WEAK'); }
        else if (d === 0) pend7 = false;
      }
    }
    if (sc === 7) for (const h of Object.keys(next.control)) if (T.onMap(next, h).some((u) => u.side === 'US' && /^US_Rifle/.test(u.key))) lock7[h] = true; // 7.D: un Rifle US que entra fija el control US para siempre
    // control (22.3): al terminar una orden el último que ocupa en solitario es el controlador
    if (events.some((e) => e.e === 'orderEnd') && Object.keys(next.control).length) for (const h of Object.keys(next.control)) {
      const us = T.onMap(next, h).filter((u) => !u.hidden); const sides = new Set(us.map((u) => u.side));
      if (sc === 7 && lock7[h]) { if (next.control[h] !== 'US') ctx.viol('GV.7.D-a', `${h}: control ${next.control[h]} tras Rifle US`); else ctx.ok('GV.7.D-a'); }
      else if (sides.size === 1) { const s = [...sides][0]; if (next.control[h] !== s) ctx.viol('GV.22.3-c', `${h}: ocupado en solitario por ${s} y control ${next.control[h]}`); else ctx.ok('GV.22.3-c'); }
    }
    if (ELIM[sc] || OBJ[sc] || sc === 10 || sc === 7) { if (next.vp !== sh.vp && !(sc === 7 && pend7)) { ctx.viol('GV.22.1-a', `vp ${next.vp} vs sombra ${sh.vp}`); sh.vp = next.vp; } else if (tracked || true) ctx.ok('GV.22.1-a'); }
    if (sc === 9) { // 33 VP inmediatos (sc9) y puntos al norte del arroyo al final
      const geVP = -next.vp; if (geVP >= 33 && next.phase !== 'over' && !t.reroll) ctx.viol('GV.9-a', `GE con ${geVP} VP y la partida sigue`); else ctx.ok('GV.9-a');
      const go9 = events.find((e) => e.e === 'gameOver');
      if (go9 && /33/.test(go9.reason || '')) { if (geVP >= 33 && go9.winner === 'GE') ctx.ok('GV.9-imm'); else ctx.viol('GV.9-b', `fin por 33 con VP GE ${geVP} y ganador ${go9.winner}`); }
      else if (go9 && /sudden/i.test(go9.reason || '')) {
        const g = G.geo(next.map), te = G.ter(next.map).edges; const seen = new Set(['A1']), q = ['A1'];
        for (let i = 0; i < q.length; i++) for (const nbh of g.nb[q[i]]) { if (seen.has(nbh)) continue; const e1 = te[q[i] + '|' + nbh] || te[nbh + '|' + q[i]]; if (e1 === 'stream') continue; seen.add(nbh); q.push(nbh); }
        let pts = 0; for (const h of seen) for (const u of T.onMap(next, h)) if (u.side === 'US') { const d = G.UNITS[u.key], pl = d.size === 'platoon'; pts += d.kind === 'veh' ? (pl ? 9 : 3) : d.kind === 'gun' ? 0 : (pl ? 3 : 1); }
        const net = next.vp + pts, exp = net > 0 ? 'US' : net < 0 ? 'GE' : next.fate;
        if (go9.winner !== exp) ctx.viol('GV.9-c', `fin SD sc9: VP ${next.vp} + norte ${pts} = ${net} → ${exp}, ganador ${go9.winner}`); else ctx.ok('GV.9-north');
      } }
    if (sc === 8) { // inmediata: infantería US fresca en el hex objetivo (portal este); al final: fresca en un hex de Fort sin alemanes
      const objH = Object.keys(G.ter(next.map).hexes).filter((h) => G.ter(next.map).hexes[h].objective);
      const fresh = (u) => u.side === 'US' && G.UNITS[u.key].kind === 'inf' && !u.hit;
      const onObj = objH.some((h) => T.onMap(next, h).some(fresh));
      if (onObj && next.phase !== 'over' && !t.reroll) ctx.viol('GV.8-a', `infantería US fresca en el objetivo ${objH} y la partida sigue`); else if (onObj) ctx.ok('GV.8-a');
      const g8 = events.find((e) => e.e === 'gameOver');
      if (g8 && /portal/i.test(g8.reason || '')) { if (!onObj) ctx.viol('GV.8-c', 'victoria inmediata por el portal sin infantería US fresca en el objetivo'); else ctx.ok('GV.8-c'); }
      if (g8 && /sudden/i.test(g8.reason || '')) { const okF = [...G.FORT8].some((h) => { const here = T.onMap(next, h); return here.some(fresh) && !here.some((u) => u.side === 'GE'); }); const exp = okF ? 'US' : 'GE';
        if (g8.winner !== exp) ctx.viol('GV.8-b', `fin sc8: Fort ${okF} → ${exp}, ganador ${g8.winner}`); else ctx.ok('GV.8-b'); }
    }
    if (sc === 12) { const g12 = events.find((e) => e.e === 'gameOver');
      if (g12 && /sudden/i.test(g12.reason || '')) { const imp = require('../../../data/extra.json').s12.improved; const th = G.ter(next.map).hexes;
        const held = Object.values(next.units).some((u) => u.side === 'US' && u.loc === 'map' && !u.hit && u.hex && th[u.hex] && th[u.hex].type === 'building' && imp[u.hex]); const exp = held ? 'US' : 'GE';
        if (g12.winner !== exp) ctx.viol('GV.12-a', `fin sc12: unidad fresca en edificio con carretera mejorada ${held} → ${exp}, ganador ${g12.winner}`); else ctx.ok('GV.12-a'); } }
    // fin de partida
    const go = events.find((e) => e.e === 'gameOver');
    if (go) {
      const fate = next.fate; const sgn = next.vp > 0 ? 'US' : next.vp < 0 ? 'GE' : null; let exp = null;
      const cnt = (s) => Object.values(next.control).filter((v) => v === s).length, N = Object.keys(next.control).length;
      if ([3, 4, 5, 6, 7, 10, 11, 13].includes(sc)) exp = sgn || fate;
      if (sc === 1) exp = cnt('US') === 5 ? 'US' : 'GE';
      if (sc === 2) exp = cnt('GE') >= 3 ? 'GE' : 'US';
      if (sc === 0) exp = cnt('US') > cnt('GE') ? 'US' : cnt('GE') > cnt('US') ? 'GE' : fate; // empate: poseedor de Fate (21.3)
      if (exp && go.winner !== exp) {
        if (sc === 9 || sc === 13 && /exit|immediate/i.test(go.reason || '')) ctx.ok('GV.21.3-skip'); else ctx.viol('GV.21.3-a', `sc${sc}: ganador ${go.winner} vs esperado ${exp} (vp ${next.vp}, control US ${cnt('US')} GE ${cnt('GE')}, fate ${fate}) [${go.reason}]`);
      } else if (exp) ctx.ok('GV.21.3-a'); else if (sc === 0) ctx.ok('GV.21.3-tie-WEAK');
    }
  },
};
