'use strict';
// G.V dirigido — victoria (22): control de objetivos con ganancia/pérdida de VP, VP por eliminación (veh/gun/inf), salida del mapa (10, 13),
// fin por Sudden Death con VP (3-7, 9-11, 13) y 9: 33 VP inmediatos + puntos al norte del arroyo. Todo jugado a través de los módulos G.
const D = require('../lib/g_drive'); const { R, C } = D; const G = require('../lib/g_core'); const OK = require('../lib/g_units_ok');
let miss = 0, bad = 0; const ONLY = process.argv.slice(2); const want = (k) => !ONLY.length || ONLY.includes(k);
function clear(S) { for (const x of C.unitList(S)) if (x.loc === 'map') { C.removeHitMarker(S, x); delete S.units[x.id]; } for (const m of Object.values(S.markers)) if (m.hex && ['smoke', 'mines', 'wire', 'roadblock', 'sighting'].includes(m.type)) delete S.markers[m.id]; }
function prep(S, side) { S.phase = 'play'; S.placement = null; S.pending = null; S.order = null; S.turnEnd = null; S.matrix = new Array(11).fill(0); S.matrix[3] = 4; S.matrix[2] = 4; S.init = side === 'US' ? 8 : -8; }
const place = (S, key, side, hex, p) => { const u = C.spawnUnit(S, key, side, hex, Object.assign({ facing: /Rifle|Crew|MG|Engineer|Recon/.test(key) ? null : 0, loc: 'map' }, p || {})); if (C.isVeh(u)) C.settleColumn(S, u); return u; };
// política pasiva: da una orden cualquiera y la cierra (el control se actualiza al terminar cada orden)
const passive = (st, side, la) => la.find((a) => a.type === 'endOrder') || la.find((a) => a.type === 'begin') || la.find((a) => a.type === 'giveOrder' && a.order === 'Rally') || la.find((a) => a.type === 'giveOrder') || la.find((a) => /pass/i.test(a.type)) || null;
// ---- 1. control de objetivos ----
if (want('control')) for (const sc of [0, 1, 2, 3, 4, 5, 6, 7, 11, 13]) {
  const S0 = D.playable(sc, 1); const th = G.ter(S0.map).hexes; const objs = Object.keys(th).filter((h) => th[h].objective);
  for (const h of objs.slice(0, 7)) for (const [s1, s2] of (sc === 7 ? [['GE', 'US']] : [['US', 'GE'], ['GE', 'US']])) { // sc7: 7.D fija el control US tras un Rifle US
    const S = D.playable(sc, 5); clear(S); prep(S, s1); place(S, s1 === 'US' ? 'US_Rifle' : 'GE_Rifle', s1, h);
    let r = D.drive(S, passive, { fresh: false, sc, seed: 5, max: 10, tag: `GV control sc${sc} ${h} ${s1}` });
    let S2 = r.S; if (S2.phase === 'over') continue; clear(S2); prep(S2, s2); place(S2, s2 === 'US' ? 'US_Rifle' : 'GE_Rifle', s2, h);
    D.drive(S2, passive, { fresh: false, sc, seed: 6, max: 10, tag: `GV control→ sc${sc} ${h} ${s2}` });
  }
}
// ---- 2. eliminaciones: atacante potente a corta distancia contra un objetivo ya Broken ----
const TARGET = { inf: ['US_Rifle', 'GE_Rifle'], veh: ['US_M4A3', 'GE_Pz_IV_H'], gun: ['US_M1_57mm_AT_Gun', 'GE_5cm_PaK38'] };
const ATT = { US: ['US_M10_GMC', 'US_M4A3_105'], GE: ['GE_Pz_IV_H', 'GE_Rifle'] };
if (want('elim')) for (const sc of [3, 4, 5, 6, 7, 9, 10, 11, 13]) {
  const base = D.playable(sc, 1); const hs = Object.keys(G.geo(base.map).m);
  for (const tside of (sc === 6 ? ['GE', 'US'] : ['US', 'GE'])) for (const kind of ['inf', 'veh', 'gun']) for (let seed = 1; seed <= 24; seed++) {
    const tk = TARGET[kind][tside === 'US' ? 0 : 1]; if (!OK.UNITS_OK(tk)) continue; const aside = tside === 'US' ? 'GE' : 'US';
    const A = hs[(seed * 29 + sc * 7) % hs.length]; const cand = hs.filter((h) => G.dist(base.map, A, h) === 1 + (seed % 2)); if (!cand.length) continue; const B = cand[(seed * 13) % cand.length];
    const S = D.playable(sc, 30 + seed); clear(S); prep(S, aside);
    const atk = place(S, ATT[aside][seed % 2], aside, A, { facing: seed % 6 }); const tg = place(S, tk, tside, B, { facing: (seed * 5) % 6 }); tg.hit = 'Broken/Stunned';
    const pol = (st, side, la) => { if (side !== aside) return la.find((a) => /pass/i.test(a.type)) || null;
      const f = la.find((a) => a.type === 'fire' && a.unit === atk.id); if (f) return f; const ac = la.find((a) => a.type === 'activate' && a.unit === atk.id); if (ac) return ac;
      return la.find((a) => a.type === 'giveOrder' && a.order === 'Fire') || la.find((a) => a.type === 'begin' || a.type === 'endOrder') || null; };
    D.drive(S, pol, { fresh: false, sc, seed: 30 + seed, max: 12, tag: `GV elim sc${sc} ${tk}` });
  }
}
// ---- 3. salida del mapa (10: borde S; 13: esquina) ----
if (want('exit')) for (const sc of [10, 13]) {
  const base = D.playable(sc, 1); const V = require('../../../engine/victory'); const hs = Object.keys(G.geo(base.map).m);
  const exits = hs.filter((h) => { const S = D.playable(sc, 1); const u = place(S, 'US_Rifle', 'US', h); return V.exitAllowed(S, u); }).slice(0, 10);
  for (const h of exits) for (const key of ['US_Rifle', 'US_Rifle_PL', 'US_M4A3', 'US_M4A3_PL']) for (const hit of [null, 'Shaken']) {
    const S = D.playable(sc, 7); clear(S); prep(S, 'US'); const u = place(S, key, 'US', h); if (hit) u.hit = 'Shaken/Rattled';
    S.matrix[4] = 3;
    const pol = (st, side, la) => { if (side !== 'US') return la.find((a) => /pass/i.test(a.type)) || null; return la.find((a) => a.type === 'exit' && a.unit === u.id) || la.find((a) => a.type === 'activate' && a.unit === u.id) || la.find((a) => a.type === 'giveOrder' && (a.order === 'Move' || a.order === 'Advance')) || la.find((a) => a.type === 'begin' || a.type === 'endOrder') || null; };
    D.drive(S, pol, { fresh: false, sc, seed: 7, max: 12, tag: `GV exit sc${sc} ${key} ${h} ${hit}` });
  }
}
// ---- 3b. zona de salida exacta (22.2; 10: borde sur; 13.B: esquina opuesta + hexes de borde a ≤6): oferta de 'exit' sii el hex pertenece al área ----
if (want('exitarea')) for (const [sc, axes] of [[10, [null]], [13, ['A1', 'R1', 'A25', 'R24']]]) for (const ax of axes) {
  const S = D.playable(sc, 9); clear(S); prep(S, 'US'); if (ax) S.axis = ax; const g = G.geo(S.map), hs = Object.keys(g.m);
  let expSet; if (sc === 10) { const maxy = Math.max(...hs.map((h) => g.m[h].y)); expSet = new Set(hs.filter((h) => g.nb[h].length < 6 && g.m[h].y > maxy - 70)); }
  else { const corner = { A1: 'R24', R24: 'A1', R1: 'A25', A25: 'R1' }[ax]; expSet = new Set(hs.filter((h) => h === corner || (g.nb[h].length < 6 && G.dist(S.map, corner, h) <= 6))); }
  let on = 0, off = 0;
  for (const h of hs) { const u = place(S, 'US_Rifle', 'US', h); u.activated = true; S.order = { side: 'US', row: 5, name: 'Advance', via: null, stage: 'act', activated: [u.id], autoEnd: false };
    const offered = R.legalActions(S, 'US').some((a) => a.type === 'exit' && a.unit === u.id); delete S.units[u.id]; S.order = null;
    if (offered !== expSet.has(h)) { bad++; console.log(`✗ GV.22.2-area sc${sc} ${ax || ''} ${h}: exit ofrecido=${offered}, esperado=${expSet.has(h)}`); } else if (offered) on++; else off++; D.ctx.ok('GV.22.2-area'); }
  if (!on) { bad++; console.log('✗ GV.22.2-area: ninguna salida ofrecida', sc, ax); } else console.log(`GV.22.2-area sc${sc} ${ax || ''}: ${on} salidas, ${off} no`); }
// ---- 4. fin por Sudden Death: VP/controles fabricados y tirada que acaba la partida (turno forzado a 20 → 2d10<20 casi siempre) ----
if (want('fin')) for (const sc of [3, 4, 5, 6, 7, 10, 11, 13, 0, 1, 2, 8, 12]) for (let seed = 1; seed <= (sc === 8 || sc === 12 ? 24 : 12); seed++) {
  const S = D.playable(sc, 40 + seed);
  if (sc === 8 || sc === 12) { clear(S); const th = G.ter(S.map).hexes; const imp = require('../../../data/extra.json').s12.improved;
    const hs = sc === 8 ? [...G.FORT8] : Object.keys(th).filter((h) => th[h].type === 'building' && (seed % 2 ? imp[h] : true));
    const h1 = hs[seed % hs.length], h2 = hs[(seed * 3 + 1) % hs.length]; const u1 = place(S, seed % 3 === 0 ? 'US_M4A3' : 'US_Rifle', 'US', h1); if (seed % 4 === 1) u1.hit = 'Shaken/Rattled';
    if (seed % 5 === 2) place(S, 'GE_Rifle', 'GE', h1 === h2 ? hs[(seed + 2) % hs.length] : h2); if (sc === 8 && seed % 5 === 3) place(S, 'GE_Rifle', 'GE', h1, {}); void imp; } const sd = S.suddenDeath; S.turn = 19; S.suddenDeath = Math.min(sd, 19);
  const objs = Object.keys(G.ter(S.map).hexes).filter((h) => G.ter(S.map).hexes[h].objective); objs.forEach((h, i) => { S.control[h] = (i + seed) % 3 === 0 ? 'GE' : (i + seed) % 3 === 1 ? 'US' : null; });
  if (S.vpOn) S.vp = [-5, 4, 0, 9, -9, 1][seed % 6];
  S.fate = seed % 2 ? 'GE' : 'US'; if (sc === 0 && seed % 3 !== 1) objs.forEach((h, i) => { S.control[h] = i < 3 ? 'US' : i < 6 ? 'GE' : null; }); // empates de objetivos: gana quien tenga Fate (21.3)
  S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.init = 6; S.phase = 'play'; S.pending = null; S.order = null; S.turnEnd = null; S.placement = null;
  D.drive(S, (st, side, la) => la.find((a) => a.type === 'giveOrder') || la.find((a) => a.type === 'endOrder' || a.type === 'begin') || la.find((a) => /pass/i.test(a.type)) || null, { fresh: false, sc, seed: 40 + seed, max: 12, tag: `GV fin sc${sc} s${seed}` });
}
// ---- 5. escenario 9: 33 VP inmediatos y puntos al norte del arroyo ----
if (want('s9')) { const sc = 9; const base = D.playable(sc, 1); const hs = Object.keys(G.geo(base.map).m);
  for (let seed = 1; seed <= 30; seed++) {
    const S = D.playable(sc, 50 + seed); clear(S); prep(S, 'GE'); S.vp = -32 + (seed % 3) * -0; // GE a 32: una eliminación de infantería (1 VP) decide
    const A = hs[(seed * 31) % hs.length]; const cand = hs.filter((h) => G.dist(base.map, A, h) === 1); if (!cand.length) continue; const B = cand[seed % cand.length];
    const atk = place(S, 'GE_Pz_IV_H', 'GE', A, { facing: seed % 6 }); const tg = place(S, seed % 2 ? 'US_Rifle' : 'US_M4A3', 'US', B, { facing: seed % 6 }); tg.hit = 'Broken/Stunned';
    D.drive(S, (st, side, la) => { if (side !== 'GE') return la.find((a) => /pass/i.test(a.type)) || null; return la.find((a) => a.type === 'fire' && a.unit === atk.id) || la.find((a) => a.type === 'activate' && a.unit === atk.id) || la.find((a) => a.type === 'giveOrder' && a.order === 'Fire') || la.find((a) => a.type === 'begin' || a.type === 'endOrder') || null; }, { fresh: false, sc, seed: 50 + seed, max: 12, tag: `GV s9 inmediata ${seed}` });
  }
  for (let seed = 1; seed <= 24; seed++) { // fin por SD con unidades US al norte/sur
    const S = D.playable(sc, 80 + seed); clear(S); const hs9 = Object.keys(G.geo(S.map).m); for (let k = 0; k < 6; k++) place(S, ['US_M4A3_PL', 'US_M4A3', 'US_Rifle_PL', 'US_Rifle', 'US_M1_57mm_AT_Gun', 'US_M5A1_PL'][k], 'US', hs9[(seed * 17 + k * 23) % Math.max(1, Math.floor(hs9.length / (seed % 2 ? 2 : 1)))]); S.turn = 19; S.suddenDeath = 19;
    { const g = G.geo(S.map), te = G.ter(S.map).edges; const seen = new Set(['A1']), q = ['A1']; for (let i = 0; i < q.length; i++) for (const nbh of g.nb[q[i]]) { if (seen.has(nbh)) continue; if ((te[q[i] + '|' + nbh] || te[nbh + '|' + q[i]]) === 'stream') continue; seen.add(nbh); q.push(nbh); }
      let pts = 0; for (const u of C.unitList(S)) if (u.side === 'US' && u.loc === 'map' && seen.has(u.hex)) { const d = G.UNITS[u.key], pl = d.size === 'platoon'; pts += d.kind === 'veh' ? (pl ? 9 : 3) : d.kind === 'gun' ? 0 : (pl ? 3 : 1); }
      S.vp = -pts + [-1, 0, 1][seed % 3]; if (seed % 8 === 0) S.vp = [-10, 0, -20, 5][seed % 4]; } prep(S, 'US'); S.matrix = new Array(11).fill(0); S.matrix[1] = 1;
    D.drive(S, (st, side, la) => la.find((a) => a.type === 'giveOrder') || la.find((a) => a.type === 'endOrder' || a.type === 'begin') || la.find((a) => /pass/i.test(a.type)) || null, { fresh: false, sc, seed: 80 + seed, max: 12, tag: `GV s9 fin ${seed}` });
  } }
// ---- cobertura: lo que debía ocurrir ----
const need = { 'GV.22.3-b': 40, 'GV.22.1-a': 300, 'GV.21.3-a': 60, 'GV.exit-10': 6, 'GV.exit-13': 6, 'GV.elim-veh': 10, 'GV.elim-gun': 6, 'GV.elim-inf': 10, 'GV.9-imm': 2, 'GV.9-north': 4, 'GV.8-a': 1, 'GV.8-b': 3, 'GV.12-a': 6 };
console.log('cobertura', ['GV.8-a','GV.8-b','GV.12-a'].map((k) => k + '=' + (D.checked[k] || 0)).join(' ')); if (!ONLY.length) for (const k of Object.keys(need)) if ((D.checked[k] || 0) < need[k]) { miss++; console.log(`✗ GV.cobertura ${k}: sólo ${D.checked[k] || 0} (<${need[k]})`); }
const n = D.report(); console.log(`G.V dirigido: ${n} reglas con violaciones, cobertura ${Object.keys(need).map((k) => k + '=' + (D.checked[k] || 0)).join(' ')}`);
process.exit(n || miss || bad ? 1 : 0);
