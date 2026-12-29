'use strict';
// Oráculo independiente — bloque S4: scenarios.txt 3950-4902 (escenario 12 «The Momentous Now», escenario 13 «Hedgerow Hell» y el resumen de órdenes final, sin reglas nuevas).
// Cláusulas: clauses/S4.md (fuente S4.src.js). Todo lo esperado se deriva del TEXTO y de las páginas rasterizadas (pp. 26-32 de rules/scenarios.pdf; tablas propias en ../lib/s4_tables.js y
// ../lib/s4_img.json, esta última detectada de las IMÁGENES de los mapas 12 y 13 con lib/detect_s4.py).
// Del motor SÓLO se observa: R.legalActions/R.apply, estado (S.units/markers/control/axis/split/reinf...), eventos del log, geometría de mapas (HX.loadMap: etiquetas/posición),
// terreno (data/terrain vía lib/terrain_oracle: sólo el TIPO de hex "edificio") y units.json (stats = ENTRADA) y data/scenarios/*.json (SÓLO el mapa caja Forces -> etiqueta). NO se importa engine/zones.js, scen.js, extra.js ni state.js.
const R = require('../../../engine/rules');
const HX = require('../../../engine/hex');
const UN = require('../../../engine/units.json');
const fs = require('fs'), path = require('path');
const TO = require('../lib/terrain_oracle');
const { TAB, IMG } = require('../lib/s4_tables');
const S3 = require('./S3');

const evs = (events, t) => events.filter((e) => e.e === t);
let BAD = 0;
const rep = (ctx, ids, good, msg) => { const a = [].concat(ids); if (good) a.forEach((i) => ctx.ok(i)); else { BAD++; ctx.viol(a[0], msg + (a.length > 1 ? ' [' + a.slice(1).join(',') + ']' : '')); } };
const oth = (s) => (s === 'US' ? 'GE' : 'US');
const SIDES = ['US', 'GE'];
const _maps = {}; const mapOf = (n) => _maps[n] || (_maps[n] = HX.loadMap(n));
const _scn = {}; const scnOf = (n) => _scn[n] || (_scn[n] = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../data/scenarios/s' + n + '.json'), 'utf8')));
const holderOf = (S) => (S.init > 0 ? 'US' : S.init < 0 ? 'GE' : S.fate);
const onMap = (u) => u && u.loc === 'map' && !!u.hex;
const J = (x) => JSON.stringify(x);
const kindOf = (key) => (UN[key] ? UN[key].kind : null);
const isVeh = (u) => !!u && kindOf(u.key) === 'veh';
const isTiger = (u) => !!u && /Mark_VI_Tiger/.test(u.key);
const isAT57 = (u) => !!u && /M1_57mm_AT_Gun/.test(u.key);
const ek = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
const geo = S3.geo;

// ================================================================== geometría propia (imágenes)
const SET = (a) => new Set(a);
const _nonEdge = {}; const nonEdge = (n) => _nonEdge[n] || (_nonEdge[n] = SET(geo(n).L.filter((l) => !geo(n).any.has(l))));
const ENTRY12 = { B: SET(Object.keys(IMG.outline12).filter((h) => h[0] <= 'G')), A: SET(Object.keys(IMG.outline12).filter((h) => h[0] >= 'L')) };
const PAVED_STRONG = SET(IMG.paved_strong12.map((k) => { const [a, b] = k.split('|'); return ek(a, b); })), PAVED_WEAK = SET(IMG.paved_weak12.map((k) => { const [a, b] = k.split('|'); return ek(a, b); }));
const hexOfEdges = (S_) => { const o = new Set(); for (const k of S_) for (const h of k.split('|')) o.add(h); return o; };
const PAVEDHEX_STRONG = hexOfEdges(PAVED_STRONG), PAVEDHEX_ANY = SET(IMG.paved_hexes12);
// corner -> los dos bordes del mapa que se encuentran en esa esquina (13.B/13.C): borde = hexes extremos de la imagen (Norte arriba)
function cornerEdges(n, corner) { const g = geo(n); const sides = ['N', 'S', 'E', 'W'].filter((s) => g.e[s].has(corner)); const o = new Set(); for (const s of sides) for (const h of g.e[s]) o.add(h); return { hexes: o, sides }; }
const OPP = { A1: 'R24', R24: 'A1', R1: 'A25', A25: 'R1' };
function cornerArea(n, corner) { const g = geo(n); return SET([...g.any].filter((h) => g.dist(h, corner) <= 6)); }
const _min3 = {};
function farFromEdge13() { if (_min3[13]) return _min3[13]; const g = geo(13); const edge = [...g.any]; return (_min3[13] = SET(g.L.filter((h) => edge.every((e) => g.dist(h, e) >= 3)))); }
function zone(sc, key, S) {
  const g = geo(sc);
  switch (key) {
    case 'north12': return { def: SET(IMG.north12.filter((h) => nonEdge(12).has(h))), maybe: SET(IMG.maybe12.filter((h) => nonEdge(12).has(h))) };
    case 'south12': return { def: SET(IMG.south12.filter((h) => nonEdge(12).has(h))), maybe: SET(IMG.maybe12.filter((h) => nonEdge(12).has(h))) };
    case 'nonEdge12': return { def: nonEdge(12), maybe: new Set() };
    case 'entryA12': return { def: ENTRY12.A, maybe: new Set() };
    case 'entryB12': return { def: ENTRY12.B, maybe: new Set() };
    case 'usEntry13': return { def: cornerEdges(13, S.axis).hexes, maybe: new Set() };
    case 'geEntry13': return { def: cornerEdges(13, OPP[S.axis]).hexes, maybe: new Set() };
    case 'ge3': return { def: farFromEdge13(), maybe: new Set() };
    default: return null;
  }
  void g;
}

// ================================================================== firmas de unidad (como S3)
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const sigOfCard = S3.sigOfCard, sigOfKey = S3.sigOfKey;
const stripSp = (s) => s.replace(/\|sp.*$/, '');
const sigEq = (a, b) => { const [na, ...ra] = stripSp(a).split('|'), [nb, ...rb] = stripSp(b).split('|'); if (ra.join('|') !== rb.join('|')) return false; if (!(na.startsWith(nb) || nb.startsWith(na) || na.replace(/mark/, 'mk') === nb)) return false;
  const sa = (/\|sp(.*)$/.exec(a) || [])[1], sb = (/\|sp(.*)$/.exec(b) || [])[1]; return sa == null || sb == null || sa === sb || sa === '' || sb === ''; };
const _gm = {};
function groupMap(sc) { if (_gm[sc]) return _gm[sc]; const T = TAB[sc], scn = scnOf(sc), o = {};
  scn.forces.forEach((f, i) => { o[i] = T.groups.findIndex((g) => g.side === f.side && norm(g.label) === norm(f.group)); }); return (_gm[sc] = o); }
const gOf = (sc, u) => { const gi = groupMap(sc)[u.force]; return gi >= 0 ? { g: TAB[sc].groups[gi], gi } : null; };
const circOf = (sc, force) => { const gi = groupMap(sc)[force]; return gi >= 0 ? TAB[sc].groups[gi].circ : null; };
const ID13 = { US: { a: 'sc13-D-a', b: 'sc13-D-b', c: 'sc13-D-c' }, GE: { a: 'sc13-E-a', b: 'sc13-E-b', c: 'sc13-E-c' } };
const rowId = (sc, gi, ri) => `sc${sc}.F${gi + 1}.${ri}`;
const SC = [12, 13];
const DEPID = {
  12: ['sc12-dep-g', 'sc12-dep-a', 'sc12-dep-a', 'sc12-dep-b', 'sc12-dep-b', 'sc12-dep-c', 'sc12-dep-c', 'sc12-dep-d', 'sc12-dep-e', 'sc12-dep-e', 'sc12-dep-f', 'sc12-dep-f'],
};
const depId = (sc, gi, why) => (sc === 12 ? DEPID[12][gi] : TAB[13].groups[gi].side === 'US' ? (why === 'reinforce' ? 'sc13-dep-e' : 'sc13-dep-d') : (why === 'reinforce' ? 'sc13-dep-f' : 'sc13-dep-c'));

// ================================================================== memoria
let M = null;
const reset = (sc) => { M = { sc, first: false, setupCap: { US: 0, GE: 0 }, setupUsed: { US: 0, GE: 0 }, offered: new WeakMap(), reinfIds: { US: [], GE: [] }, received: { US: false, GE: false }, rolled: {}, cz: null, nConc: 0, splitDone: false, nRoll: 0, sumRoll: 0, nOk: 0 }; };
reset(-1);
const offers = (S, side) => { let c = M.offered.get(S); if (!c) { c = {}; M.offered.set(S, c); } return c[side] || (c[side] = R.legalActions(S, side)); };

// ================================================================== init (SETUP)
function init(ctx, S, info) {
  reset(info.sc); BAD = 0; const sc = info.sc; const T = TAB[sc]; if (!T) return;
  const scn = scnOf(sc);
  rep(ctx, [`sc${sc}-map`], S.map === T.map && scn.map === T.map, `mapa ${S.map} vs ${T.map}`);
  rep(ctx, [`sc${sc}-turn`], S.turn === T.turn && S.suddenDeath === T.sd, `turno ${S.turn}/${S.suddenDeath} vs ${T.turn}/${T.sd}`);
  rep(ctx, [`sc${sc}-sniper`], S.sniper === T.sniper, `Sniper ${S.sniper} vs ${T.sniper}`);
  { const exp = T.init.side === 'US' ? T.init.pos : -T.init.pos; rep(ctx, [`sc${sc}-init`], S.init === exp && holderOf(S) === T.init.side, `Initiative ${S.init} vs ${exp}`); }
  rep(ctx, [`sc${sc}-vp`], T.vp === null ? S.vpOn === false : (S.vpOn === true && S.vp === T.vp), `VP marker: vpOn=${S.vpOn} vp=${S.vp} vs ${T.vp}`);
  { const fixed = T.cubes.filter((c) => c !== 'R'), nR = T.cubes.length - fixed.length; const rest = S.matrix.slice(); let good = true;
    for (const c of fixed) { if ((rest[c] || 0) <= 0) good = false; else rest[c]--; }
    const left = rest.slice(1).reduce((a, b) => a + b, 0);
    rep(ctx, [`sc${sc}-cubes`], good && left === nR && rest[0] === 0 && rest.slice(1).every((x) => x >= 0) && S.matrix.slice(1).reduce((a, b) => a + b, 0) === 10, `cubos ${J(S.matrix)} vs fijos ${J(fixed)} + ${nR} R`); }
  rep(ctx, [`sc${sc}-cmd`], S.cmdRadius.US === T.cmd.US && S.cmdRadius.GE === T.cmd.GE, `Command Radius ${J(S.cmdRadius)} vs ${J(T.cmd)}`);
  rep(ctx, [`sc${sc}-air`], S.air === T.air, `Air Support ${S.air} vs ${T.air}`);
  rep(ctx, [`sc${sc}-fate`], S.fate === T.fate, `Fate ${S.fate} vs ${T.fate}`);
  for (const s of SIDES) {
    const spec = T.hands[s], hand = S.hands[s];
    const CARDS = require('../../../engine/assets').ASSETS;
    const extra = hand.filter((id) => !spec.cards.includes(id));
    rep(ctx, [`sc${sc}-assets`], spec.cards.every((id) => hand.includes(id)) && new Set(hand).size === hand.length && extra.length === spec.rnd && extra.every((id) => CARDS[id] && CARDS[id].side === s), `${s}: mano ${J(hand)} vs listadas ${J(spec.cards)} + ${spec.rnd} aleatorias de su nacionalidad`);
  }
  if (sc === 13) {
    const flagged = geo(13).L.filter((l) => mapOf(13).get(l).terrain.objective);
    rep(ctx, ['sc13-dep-a'], Object.keys(S.control || {}).length === 7 && T.obj.every((h) => S.control[h] === 'GE') && flagged.length === 7 && T.obj.every((h) => flagged.includes(h)), `Control inicial ${J(S.control)} vs GE en ${J(T.obj)} (imagen); objetivos marcados en los datos ${J(flagged)}`);
  } else rep(ctx, ['sc12-ctrl0'], Object.keys(S.control || {}).length === 0, `escenario 12 sin Control markers: ${J(S.control)}`);
  forcesCheck(ctx, S, sc, T, scn);
  { const letters = (scn.specialRules || []).map((r) => r.letter).sort(); rep(ctx, [`sc${sc}-letters`], J(letters) === J(T.letters), `letras de reglas especiales ${J(letters)} vs ${J(T.letters)}`);
    if (sc === 12) rep(ctx, ['sc12-C-a'], !!S.special.s12C && !!S.special.concealed, `escenario 12: reglas especiales B/C no activas ${J(S.special)}`); }
  if (sc === 12) {
    const aside = Object.values(S.units).filter((u) => isAT57(u));
    rep(ctx, ['sc12-dep-g'], aside.length === 3 && aside.every((u) => u.loc === 'aside' && !u.hex) && S.concealed.US.length === 3 && S.concealed.US.every((id) => S.units[id] && S.units[id].loc === 'aside') && S.concealed.GE.length === 0, `cañones de 57mm: ${J(aside.map((u) => [u.loc, u.hex]))}; concealed ${J(S.concealed)}`);
    const order = ['US', 'GE']; const P = S.placement;
    rep(ctx, ['sc12-order'], S.phase === 'placement' && !!P && P.why === 'setup' && order.every((s, i) => P.order[i] === s) && P.side === 'US', `orden de colocación ${J(P)} vs ${J(order)}`);
    M.setupCap = { US: T.groups.reduce((a, g) => a + (g.side === 'US' && g.circ == null ? g.cmd : 0), 0), GE: 1 };
  } else {
    rep(ctx, ['sc13-dep-b'], S.phase === 'split' && !!S.split && S.split.kind === 'axis' && S.split.side === 'US' && S.axis != null, `primer paso del escenario 13: fase ${S.phase}, split ${J(S.split)}`);
    const la = R.legalActions(S, 'US').filter((a) => a.type === 'chooseAxis').map((a) => a.corner).sort(); const only = R.legalActions(S, 'US').every((a) => a.type === 'chooseAxis') && R.legalActions(S, 'GE').length === 0;
    rep(ctx, ['sc13-B-a'], J(la) === J(['A1', 'A25', 'R1', 'R24']) && only, `ejes ofrecidos ${J(la)} (sólo chooseAxis=${only})`);
    M.axisChosen = false;
  }
  rep(ctx, [`sc${sc}-setup`], BAD === 0, `el montaje del escenario ${sc} tiene ${BAD} incumplimientos`);
}

function forcesCheck(ctx, S, sc, T, scn) {
  scn.forces.forEach((f, i) => { const gi = groupMap(sc)[i]; rep(ctx, [`sc${sc}-forces`], gi >= 0, `caja Forces "${f.group}" (${f.side}) sin grupo en la tabla`); });
  const mk = Object.values(S.markers);
  T.groups.forEach((g, gi) => {
    const fi = Number(Object.keys(groupMap(sc)).find((k) => groupMap(sc)[k] === gi)); if (Number.isNaN(fi)) return;
    const us = Object.values(S.units).filter((u) => u.force === fi);
    // 1) multiconjunto de unidades (firma) por caja Forces
    const exp = {}; (g.rows || []).forEach((r, ri) => { const k = sigOfCard(r.c); exp[k] = exp[k] || { n: 0, rows: [], hexes: [] }; exp[k].n += r.n; exp[k].rows.push(rowId(sc, gi, ri + 1)); if (r.hexes) exp[k].hexes.push(...r.hexes); });
    const act = {};
    for (const u of us) { const sig = sigOfKey(u.key, true); const kk = Object.keys(exp).find((x) => sigEq(x, sig)); const k = kk || sig; (act[k] = act[k] || []).push(u); if (u.side !== g.side) { BAD++; ctx.viol(`sc${sc}.F${gi + 1}.1`, `${u.key} de bando ${u.side} en la caja de ${g.side}`); } }
    for (const k of new Set([...Object.keys(exp), ...Object.keys(act)])) { const e = exp[k], a = act[k] || [];
      if (!e) { BAD++; ctx.viol(`sc${sc}.F${gi + 1}.1`, `unidad(es) fuera de la caja "${g.label}": ${k} × ${a.length}`); continue; }
      let good = a.length === e.n, msg = `${g.label}: ${k}: ${a.length} unidades vs ${e.n} en la caja`;
      if (good && e.hexes.length && a.every((u) => u.loc === 'map')) { const got = a.map((u) => u.hex).sort(), want = e.hexes.slice().sort(); good = J(got) === J(want); msg = `${g.label}: ${k}: hexes ${J(got)} vs ${J(want)}`; }
      rep(ctx, e.rows, good, msg); }
    // 2) Command, Sighting y fortificaciones de la caja
    const cmd = mk.filter((m) => m.type === 'command' && m.force === fi);
    const wantLoc = sc === 13 ? 'future' : (g.circ == null ? 'available' : 'future');
    if (g.cmd || cmd.length) rep(ctx, [rowId(sc, gi, 'cmd')], cmd.length === g.cmd && cmd.every((m) => m.loc === wantLoc && (m.face === 'mission' || m.face == null) && m.side === g.side), `${g.label}: ${cmd.length} Command (${J(cmd.map((m) => m.loc))}) vs ${g.cmd} en ${wantLoc}`);
    if (g.sight) { const sm = mk.filter((m) => m.type === 'sighting' && m.force === fi); const cnt = {}; for (const m of sm) cnt[m.content] = (cnt[m.content] || 0) + 1;
      const tot = Object.values(g.sight).reduce((a, b) => a + b, 0); let good = sm.length === tot && sm.every((m) => m.side === g.side); for (const [c, v] of Object.entries(g.sight)) if ((cnt[c] || 0) !== v) good = false;
      rep(ctx, [`sc${sc}-A`, rowId(sc, gi, 'sight')], good, `${g.label}: Sighting ${J(cnt)} vs ${J(g.sight)}`); }
    for (const f of Object.keys(g.forts || {})) { const fm = mk.filter((m) => m.type === f && m.force === fi); rep(ctx, [rowId(sc, gi, 'fort')], fm.length === g.forts[f] && fm.every((m) => m.side === g.side), `${g.label}: ${fm.length} ${f} vs ${g.forts[f]}`); }
    for (const m of mk) if (m.force === fi && m.type !== 'command') { const ok = (m.type === 'sighting' && g.sight) || (g.forts && g.forts[m.type]); if (!ok) { BAD++; ctx.viol(`sc${sc}.F${gi + 1}.1`, `marcador ajeno ${m.type} en la caja "${g.label}"`); } }
    // 3) llegada impresa (círculo) de la caja: sólo escenario 12
    if (sc === 12) { const f = scn.forces[fi]; const want = g.circ; const got = f.start === false ? f.arrivalTurn : null; rep(ctx, [`sc12-reinf`], got === want, `"${f.group}": llegada ${got} vs círculo ${want}`);
      const loc = us.every((u) => (g.circ == null ? ['pending', 'map', 'aside'].includes(u.loc) : u.loc === 'future')); rep(ctx, [`sc12-reinf`], loc, `"${g.label}": estado inicial de las unidades ${J(us.map((u) => u.loc))} (círculo ${g.circ})`); }
  });
  if (sc === 13) { const total = { US: 0, GE: 0 }; for (const m of mk) if (m.type === 'command') total[m.side]++; rep(ctx, ['sc13-cmd-total'], total.US === 8 && total.GE === 6, `Command totales ${J(total)} vs US 8 (4+2+2) y GE 6 (4+1+1)`); }
}

// ================================================================== step
function step(ctx, e) {
  const { prev, action, next, events, sc } = e; const T = TAB[sc]; if (!T) return;
  const side = e.side;
  if (action.type === 'giveOrder' && !M.first) { M.first = true; rep(ctx, [`sc${sc}-first`], side === holderOf(prev), `primera orden de ${side}; titular ${holderOf(prev)} (init ${prev.init}, Fate ${prev.fate})`); }
  if (sc === 13) splitFlow(ctx, e);
  if (prev.phase === 'placement') placementStep(ctx, e);
  for (const x of evs(events, 'placementDone')) placementDone(ctx, e, x);
  if (sc === 12) { arrivals12(ctx, e); concealed(ctx, e); tigers(ctx, e); victory12(ctx, e); }
  if (sc === 13) { reinforcements13(ctx, e); exits13(ctx, e); vp13(ctx, e); }
}

// ---------------------------------------------------------------- escenario 13: eje y reparto de fuerzas (B, C, D, E)
const sizeOfGroupIdx = (sc, side) => TAB[sc].groups.map((g, gi) => ({ g, gi })).filter((x) => x.g.side === side);
function forceIdxOf(sc, gi) { return Number(Object.keys(groupMap(sc)).find((k) => groupMap(sc)[k] === gi)); }
function splitFlow(ctx, e) {
  const { prev, action, next, events } = e;
  if (prev.phase !== 'split') { M.postSplit = true; return; }
  const sp = prev.split; const side = e.side;
  rep(ctx, ['sc13-dep-b', 'sc13-dep-c'], side === sp.side, `acción de ${side} en el paso ${sp.kind} de ${sp.side}`);
  const lg = offers(prev, sp.side);
  rep(ctx, ['sc13-dep-b'], lg.every((a) => (sp.kind === 'axis' ? a.type === 'chooseAxis' : a.type === 'splitForce')) && R.legalActions(prev, oth(sp.side)).length === 0, `durante el paso ${sp.kind} se ofrecen acciones ajenas: ${J([...new Set(lg.map((a) => a.type))])}`);
  if (action.type === 'chooseAxis') {
    rep(ctx, ['sc13-B-a'], sp.kind === 'axis' && side === 'US' && ['A1', 'R1', 'R24', 'A25'].includes(action.corner) && next.axis === action.corner && evs(events, 'axis').length === 1, `chooseAxis ${action.corner}: eje ${next.axis}`);
    rep(ctx, ['sc13-dep-b'], next.phase === 'split' && next.split.kind === 'split' && next.split.side === 'US', `tras el eje debe elegir el reparto el US: ${J(next.split)}`);
    M.axisChosen = true; return;
  }
  if (action.type !== 'splitForce') return;
  const D = side === 'US' ? 'D' : 'E', pf = `sc13-${D}`;
  const groups = sizeOfGroupIdx(13, side); const fidx = groups.map((x) => forceIdxOf(13, x.gi)); const selectable = groups.filter((x) => !x.g.res).map((x) => forceIdxOf(13, x.gi));
  const companies = groups.filter((x) => x.g.co).map((x) => forceIdxOf(13, x.gi));
  const validSplit = (a) => Array.isArray(a.reinforce) && a.reinforce.every((f) => selectable.includes(f)) && new Set(a.reinforce).size === a.reinforce.length && a.reinforce.some((f) => companies.includes(f));
  const totalCmd = Object.values(prev.markers).filter((m) => m.type === 'command' && m.side === side).length;
  // ofrecidas: todas válidas (a), se puede asignar el Command como se quiera (c)
  const sf = lg.filter((a) => a.type === 'splitForce');
  rep(ctx, [ID13[side].a, ID13[side].b], sf.length > 0 && sf.every(validSplit), `reparto ofrecido inválido: ${J(sf.filter((a) => !validSplit(a)).slice(0, 2))}`);
  { const n = selectable.length, nc = companies.length; const expN = (1 << n) - (1 << (n - nc)); const keyset = new Set(sf.map((a) => J(a.reinforce.slice().sort((x, y) => x - y))));
    rep(ctx, [(D === 'D' ? 'sc13-D-a2-WEAK' : 'sc13-E-a2-WEAK')], keyset.size === expN, `${side}: ${keyset.size} repartos distintos ofrecidos vs ${expN} subconjuntos con >=1 compañía completa`); }
  rep(ctx, [ID13[side].c], sf.every((a) => Number.isInteger(a.cmd) && a.cmd >= 0 && a.cmd <= totalCmd), `Command ofrecido fuera de 0..${totalCmd}: ${J(sf.map((a) => a.cmd).filter((c) => !(c >= 0 && c <= totalCmd)))}`);
  rep(ctx, [ID13[side].a, ID13[side].b], validSplit(action), `reparto elegido inválido ${J(action)}`);
  rep(ctx, [ID13[side].c], Number.isInteger(action.cmd) && action.cmd >= 0 && action.cmd <= totalCmd, `cmd ${action.cmd} fuera de 0..${totalCmd}`);
  // efecto
  const mine = Object.values(next.units).filter((u) => u.side === side);
  let good = true, msg = '';
  for (const u of mine) { const inReinf = action.reinforce.includes(u.force); const want = inReinf ? 'future' : 'pending'; if (u.loc !== want) { good = false; msg += ` ${u.key}(f${u.force}) ${u.loc} vs ${want};`; } }
  rep(ctx, [ID13[side].a], good, `reparto ${J(action.reinforce)}: ${msg}`);
  const cm = Object.values(next.markers).filter((m) => m.type === 'command' && m.side === side);
  const fut = cm.filter((m) => m.loc === 'future').length, av = cm.filter((m) => m.loc === 'available').length;
  rep(ctx, [ID13[side].c], fut === action.cmd && av === totalCmd - action.cmd && cm.length === totalCmd, `Command: ${fut} con refuerzos y ${av} disponibles vs ${action.cmd}/${totalCmd - action.cmd}`);
  if (side === 'GE') { const res = groups.filter((x) => x.g.res).map((x) => forceIdxOf(13, x.gi)); const mkRes = Object.values(next.markers).filter((m) => res.includes(m.force) && m.type !== 'command');
    rep(ctx, ['sc13-E-d'], mkRes.every((m) => m.loc === 'pending'), `recursos de despliegue: ${J(mkRes.map((m) => m.loc))} (empiezan en el mapa)`); }
  M.reinfIds[side] = mine.filter((u) => action.reinforce.includes(u.force)).map((u) => u.id); M.cmdReinf = M.cmdReinf || {}; M.cmdReinf[side] = cm.filter((m) => m.loc === 'future').map((m) => m.id);
  M.setupCap[side] = av;
  if (side === 'US') rep(ctx, ['sc13-dep-secret-WEAK'], !next.reinf || !next.reinf.GE, `el reparto del GE ya consta antes de que lo elija: ${J(next.reinf)}`);
  rep(ctx, ['sc13-dep-b', 'sc13-dep-c'], !(side === 'US' && next.split && next.split.side !== 'GE'), `tras el reparto US debe repartir el GE: ${J(next.split)}`);
  if (next.phase !== 'split') { M.splitDone = true;
    const order = ['GE', 'US'];
    rep(ctx, ['sc13-order'], next.phase === 'placement' && !!next.placement && next.placement.why === 'setup' && next.placement.order.every((s, i) => s === order[i]) && next.placement.side === 'GE', `orden de colocación tras el reparto: ${J(next.placement)} (arriba-abajo: German Forces coloca antes que US deployment)`);
    ctx.ok('sc13-dep-c'); }
}

// ---------------------------------------------------------------- colocación (60.5; zonas de los cuadros Deployment)
const PLACEOK = new Set(['deploy', 'placeMarker', 'hide', 'hideFort', 'setupDeploy', 'skipPlacement', 'enterFort', 'fortDone', 'fateReroll', 'faceRevealed', 'revealSighting', 'placeCommand']);
function placementStep(ctx, e) {
  const { prev, action, next, events, sc } = e; const P = prev.placement; if (!P) return; const side = P.side; const why = P.why;
  const offered = offers(prev, side);
  rep(ctx, [`sc${sc}-place-a`], e.side === side || ['fateReroll', 'revealSighting'].includes(action.type), `acción de ${e.side} durante la colocación de ${side}`);
  rep(ctx, [`sc${sc}-place-b`], !offered.some((a) => ['muster', 'deployPlatoon'].includes(a.type)) && offered.every((a) => PLACEOK.has(a.type)) && !offered.some((a) => a.type === 'skipPlacement' && offered.some((b) => b.type === 'deploy')), `acciones ajenas a la colocación: ${J([...new Set(offered.map((a) => a.type))])}`);
  { const sd = offered.filter((a) => a.type === 'setupDeploy'); const cap = M.setupCap[side], used = M.setupUsed[side];
    rep(ctx, [`sc${sc}-place-c`], why === 'setup' ? (!sd.length || used < cap) && sd.every((a) => prev.units[a.unit] && UN[prev.units[a.unit].key].size === 'platoon') : !sd.length, `setupDeploy ofrecido con ${used}/${cap} usados (${why})`); }
  const inZ = (z, h) => (z.def.has(h) ? 'def' : z.maybe.has(h) ? 'maybe' : 'no');
  const zoneFor = (g) => { if (!g) return null; if (g.g.zone === 'fixed') return { def: SET(g.g.rows.flatMap((r) => r.hexes || [])), maybe: new Set() }; if (sc === 13 && g.g.side === 'GE' && why === 'reinforce') return zone(13, 'geEntry13', prev); if (sc === 13 && g.g.side === 'US' && why === 'reinforce') return zone(13, 'usEntry13', prev); return zone(sc, g.g.zone, prev); };
  const dOff = offered.filter((a) => a.type === 'deploy');
  if (sc === 12 && why === 'setup' && side === 'US') { const TH = ['O23', 'O24', 'P24']; const tigPend = Object.values(prev.units).some((u) => u.side === 'GE' && isTiger(u) && u.loc === 'pending'); const bad = dOff.filter((a) => TH.includes(a.hex));
    rep(ctx, ['sc12-dep-d'], !tigPend || !bad.length, `el US (que coloca antes) puede ocupar un hex de salida de los Tigers: ${bad.slice(0, 3).map((a) => a.unit + '@' + a.hex)}`); }
  { const bad = []; for (const a of dOff) { const u = prev.units[a.unit]; const g = u && gOf(sc, u); const z = zoneFor(g); if (!g || !z) { bad.push(a.unit + '@' + a.hex + ' sin zona (' + (g && g.g.zone) + ')'); continue; } if (inZ(z, a.hex) === 'no') bad.push(`${u.key}@${a.hex} (${g.g.zone})`); }
    const ids = [...new Set(dOff.map((a) => { const u = prev.units[a.unit]; const g = u && gOf(sc, u); return g ? depId(sc, g.gi, why) : null; }).filter(Boolean))];
    rep(ctx, ids.length ? ids : [`sc${sc}-place-d`], !bad.length, `${side}: ofrece colocar fuera de la zona (${bad.length}), p.ej. ${bad.slice(0, 3)}`); }
  { const bad = [], mgi = new Set(); for (const a of offered.filter((x) => x.type === 'placeMarker')) { const m = prev.markers[a.marker]; if (!m || m.type === 'command') continue; const g = gOf(sc, m); const z = zoneFor(g); if (g) mgi.add(depId(sc, g.gi, why));
      if (!z || inZ(z, a.hex) === 'no') bad.push(`${m.type}@${a.hex}`); }
    rep(ctx, [`sc${sc}-place-e`, ...mgi], !bad.length, `${side}: ofrece colocar marcadores fuera de la zona de su grupo: ${bad.slice(0, 4)}`); }
  // superset (WEAK): la infantería pendiente tiene oferta en todos los hexes libres seguros de la zona
  { const pend = Object.values(prev.units).filter((u) => u.side === side && u.loc === 'pending' && UN[u.key].kind === 'inf'); const g = pend.length ? gOf(sc, pend[0]) : null; const z = g && zoneFor(g);
    if (z && dOff.length) { const offH = new Set(dOff.filter((a) => prev.units[a.unit].key === pend[0].key && prev.units[a.unit].force === pend[0].force).map((a) => a.hex)); const occ = new Set(Object.values(prev.units).filter((u) => onMap(u)).map((u) => u.hex).concat(Object.values(prev.markers).filter((m) => m.hex && m.type !== 'command' && m.type !== 'sighting').map((m) => m.hex)));
      const missing = [...z.def].filter((h) => !occ.has(h) && !offH.has(h)); rep(ctx, [sc === 12 ? 'sc12-place-WEAK' : 'sc13-place-WEAK'], missing.length === 0 || !offH.size, `${side}: infantería sin ofertas en ${missing.length} hexes libres de la zona, p.ej. ${missing.slice(0, 4)} (zona ${g.g.zone})`); } }
  // la acción elegida
  if (sc === 12 && why === 'setup' && side === 'US' && action.type === 'deploy') rep(ctx, ['sc12-dep-d'], !['O23', 'O24', 'P24'].includes(action.hex), `el US despliega en ${action.hex}, hex de salida de los Tigers`);
  if (action.type === 'deploy') { const u = prev.units[action.unit]; const g = u && gOf(sc, u); const z = zoneFor(g); if (z) { const q = inZ(z, action.hex); const id = depId(sc, g.gi, why); rep(ctx, [id], q === 'def' || q === 'maybe', `${side} despliega ${u.key} en ${action.hex} fuera de ${g.g.zone}`);
      if (sc === 12 && /^(north|south)/.test(g.g.zone)) ctx.ok('sc12-dep-a2-WEAK');
      if (sc === 13) { const gg = geo(13); const dmin = Math.min(...[...gg.any].map((x) => gg.dist(x, action.hex)));
        if (g.g.side === 'GE' && why === 'setup') rep(ctx, ['sc13-dep-c2-WEAK'], dmin >= 2, `${side} despliega ${u.key} en ${action.hex} a distancia ${dmin} del borde (lectura débil: >= 2)`);
        if (g.g.side === 'US') ctx.ok('sc13-B-b'); if (g.g.side === 'GE' && why === 'reinforce') ctx.ok('sc13-C-a'); }
    } else ctx.skip(`sc${sc}-place-d`, 'unidad sin grupo/zona en la tabla'); }
  if (action.type === 'placeMarker') { const m = prev.markers[action.marker]; if (m && m.type !== 'command') { const g = gOf(sc, m); const z = zoneFor(g); if (z) rep(ctx, [depId(sc, g.gi, why)], inZ(z, action.hex) !== 'no', `${side} coloca ${m.type} en ${action.hex} fuera de ${g.g.zone}`);
      if (sc === 13 && g && g.g.side === 'GE') { const gg = geo(13); const dmin = Math.min(...[...gg.any].map((x) => gg.dist(x, action.hex))); rep(ctx, ['sc13-dep-c2-WEAK'], dmin >= 2, `GE coloca ${m.type} en ${action.hex} a distancia ${dmin} del borde`); } if (sc === 12 && g && g.gi === 6) ctx.ok('sc12-dep-h-WEAK'); } }
  if (action.type === 'hide') { const mk = prev.markers[action.marker], u = next.units[action.unit]; rep(ctx, [`sc${sc}-hide`], !!mk && mk.side === side && mk.content === 'hidden' && !!u && u.hex === mk.hex && u.hidden === mk.id, `hide ${action.unit} bajo ${action.marker}: ${J(mk && [mk.side, mk.content])} hex ${u && u.hex}`);
    if (u) { const g = gOf(sc, u); const z = g && zoneFor(g); if (z && inZ(z, u.hex) === 'no') ctx.viol(depId(sc, g.gi, why), `unidad oculta ${u.key} en ${u.hex} fuera de ${g.g.zone}`); else if (z) ctx.ok(depId(sc, g.gi, why)); } }
  if (action.type === 'setupDeploy') { M.setupUsed[side]++; const sd = evs(events, 'setupDeploy'); const u = prev.units[action.unit];
    rep(ctx, [`sc${sc}-place-c`], why === 'setup' && M.setupUsed[side] <= M.setupCap[side] && !!u && UN[u.key].size === 'platoon' && sd.length === 1, `setupDeploy nº ${M.setupUsed[side]} (tope ${M.setupCap[side]}, ${why}) de ${u && u.key}`); }
  void next;
}
function placementDone(ctx, e) {
  const { next, sc } = e; const mp = mapOf(TAB[sc].map);
  if (sc === 12 && e.events.some((x) => x.why === 'setup')) { // "Tigers—Hexes O23, O24, and P24": un Tiger en cada hex (12.C no se apilan)
    const g = TAB[12].groups[7]; const fi = forceIdxOf(12, 7); const tg = Object.values(next.units).filter((u) => u.force === fi);
    rep(ctx, ['sc12-dep-d'], tg.length === 3 && tg.every((u) => onMap(u)) && J(tg.map((u) => u.hex).sort()) === J(g.rows[0].hexes.slice().sort()), `Tigers iniciales en ${J(tg.map((u) => u.hex))} vs ${J(g.rows[0].hexes)}`); }
  let good = true, msg = '';
  for (const u of Object.values(next.units)) { if (!onMap(u)) continue; if (UN[u.key].kind === 'veh' && TO.needsColumn(mp.get(u.hex).terrain) && !u.column) { good = false; msg += ` ${u.key}@${u.hex}`; } }
  rep(ctx, [`sc${sc}-col`], good, 'vehículo sin Columna tras la colocación:' + msg);
  for (const s of SIDES) { const hid = Object.values(next.units).filter((u) => u.side === s && u.hidden), mks = Object.values(next.markers).filter((m) => m.side === s && m.type === 'sighting' && m.content === 'hidden');
    if (hid.length || mks.length) rep(ctx, [`sc${sc}-hide`], hid.every((u) => next.markers[u.hidden] && next.markers[u.hidden].content === 'hidden'), `${s}: ${hid.length} ocultas bajo ${mks.length} Hidden (6.51: un Hidden puede ocultar una o más unidades)`); }
}

// ---------------------------------------------------------------- llegada de refuerzos del escenario 12 (círculos 7 y 9)
function arrivals12(ctx, e) {
  const { prev, next, events, sc } = e;
  let good = true, msg = '';
  for (const u of Object.values(prev.units)) { const n = next.units[u.id]; if (u.loc !== 'future' || !n || n.loc === 'future') continue; const t = circOf(sc, u.force);
    if (evs(events, 'reserves').some((x) => x.unit === u.id)) { ctx.skip('sc12-reinf', 'evento Reserves (Playbook 50) adelanta la unidad: lo verifica P4'); continue; }
    if (t !== next.turn || !(evs(events, 'reinforcements').length || (next.placement && next.placement.why === 'reinforce'))) { good = false; msg += ` ${u.key}(${u.id}) llegó en el turno ${next.turn}, llegada ${t}`; } }
  for (const m of Object.values(prev.markers)) { const n = next.markers[m.id]; if (m.loc !== 'future' || !n || n.loc === 'future') continue; const t = circOf(sc, m.force); if (t !== next.turn) { good = false; msg += ` marcador ${m.type} ${m.id} llegó en el ${next.turn}, llegada ${t}`; } }
  rep(ctx, ['sc12-reinf'], good, 'refuerzo antes de su turno:' + msg);
  if (next.placement && next.placement.why === 'reinforce' && !(prev.placement && prev.placement.why === 'reinforce')) {
    const due = Object.values(next.units).filter((u) => circOf(sc, u.force) === next.turn && prev.units[u.id] && prev.units[u.id].loc === 'future'); const mk = Object.values(next.markers).filter((m) => m.type === 'command' && circOf(sc, m.force) === next.turn);
    rep(ctx, ['sc12-reinf'], due.every((u) => u.loc === 'pending') && mk.every((m) => m.loc === 'available'), `turno ${next.turn}: refuerzos pendientes/Command no disponibles`); }
}

// ================================================================== 12.B Concealed AT Guns
function cmdStatusOf(S, u) { if (!u || !u.hex) return 'none'; const g = geo(S.map); let best = 'none'; const Rd = S.cmdRadius[u.side];
  for (const m of Object.values(S.markers)) if (m.type === 'command' && m.side === u.side && m.loc === 'map' && m.hex && g.dist(m.hex, u.hex) <= Rd) { if (m.face === 'mission') return 'mission'; best = 'tactical'; }
  return best; }
function concealed(ctx, e) {
  const { prev, action, next, events } = e;
  if (action.type === 'placeConcealed') {
    const u = prev.units[action.unit], P = prev.pending, O = prev.order; const t = mapOf(12).get(action.hex).terrain.type; M.nConc++;
    rep(ctx, ['sc12-B-a'], isAT57(u) && u.side === 'US' && prev.concealed.US.includes(u.id) && !!O && O.side === 'GE' && ['Assault', 'Move'].includes(O.name) && ['building', 'woods'].includes(t) && !!P && P.type === 'opFire', `placeConcealed ${u && u.key} en ${action.hex} (${t}) durante ${O && O.side}/${O && O.name}`);
    rep(ctx, ['sc12-B-a'], next.units[u.id].loc === 'map' && next.units[u.id].hex === action.hex && !next.concealed.US.includes(u.id), `el cañón no queda colocado en ${action.hex}: ${J(next.units[u.id] && [next.units[u.id].loc, next.units[u.id].hex])}`);
    M.cz = { unit: action.unit, shots: 0, actor: P && P.actor, actorHex: P && prev.units[P.actor] && prev.units[P.actor].hex };
    return;
  }
  // sc12-B-a2-WEAK: con un cañón aparte y una ventana de Op Fire del US en orden Move/Assault del GE se ofrece placeConcealed en cada hex de edificio/bosque libre
  if (prev.pending && prev.pending.type === 'opFire' && prev.pending.side === 'US' && prev.order && prev.order.side === 'GE' && ['Assault', 'Move'].includes(prev.order.name) && prev.concealed.US.some((id) => prev.units[id])) {
    const mp = mapOf(12); const off = offers(prev, 'US').filter((a) => a.type === 'placeConcealed'); const offH = new Set(off.map((a) => a.hex));
    const occ = new Set(Object.values(prev.units).filter((u) => onMap(u) && u.side === 'GE').map((u) => u.hex)); const free = mp.labels.filter((l) => ['building', 'woods'].includes(mp.get(l).terrain.type) && !occ.has(l));
    rep(ctx, ['sc12-B-a2-WEAK'], off.length > 0 && [...offH].every((h) => ['building', 'woods'].includes(mp.get(h).terrain.type) && free.includes(h)), `Op Fire US en ${prev.order.name} GE: ${off.length} ofertas de colocación; hexes ${[...offH].slice(0, 4)}`);
  } else { const anyPlace = [...SIDES].some((s) => s === 'US' && offers(prev, 'US').some((a) => a.type === 'placeConcealed')); if (anyPlace) rep(ctx, ['sc12-B-a'], !!prev.pending && prev.pending.type === 'opFire' && !!prev.order && prev.order.side === 'GE' && ['Assault', 'Move'].includes(prev.order.name), `placeConcealed ofrecido fuera de una ventana de Op Fire en Move/Assault del GE (${prev.pending && prev.pending.type}, ${prev.order && prev.order.name})`); }
  if (!M.cz) return;
  const cz = M.cz;
  if (action.type === 'opFire' && action.unit === cz.unit) {
    cz.shots++;
    if (cz.shots > 3) for (const f of evs(events, 'fire').filter((x) => x.unit === cz.unit)) rep(ctx, ['sc12-B-b'], f.hindrance >= 1, `disparo ${cz.shots} del 57mm (más allá de los tres libres) sin hindrance (${f.hindrance})`);
    if (cz.shots <= 3) {
      const fires = evs(events, 'fire').filter((x) => x.unit === cz.unit); const tgtHex = prev.units[cz.actor] ? prev.units[cz.actor].hex : cz.actorHex;
      rep(ctx, ['sc12-B-b'], action.target === tgtHex, `disparo ${cz.shots} del 57mm contra ${action.target}; último en gastar PM en ${tgtHex} (${cz.actor})`);
      for (const f of fires) { rep(ctx, ['sc12-B-d'], !f.miss, `57mm falla por hindrance ${f.hindrance} dados ${J(f.dice)}`); rep(ctx, ['sc12-B-e'], f.spent === false && !(next.units[cz.unit] && next.units[cz.unit].spent), `57mm se volvió Spent con dados ${J(f.dice)} (ROF)`); }
      const ini = evs(events, 'initiative').filter((x) => x.side === 'US').reduce((a, x) => a + x.cost, 0); const st = cmdStatusOf(prev, prev.units[cz.unit]); const want = { mission: 0, tactical: 1, none: 2 }[st];
      rep(ctx, ['sc12-B-c'], ini === want, `disparo del 57mm (${st}) pagó ${ini}, esperado ${want}`);
    }
  }
  if (!(next.pending && next.pending.type === 'opFire')) M.cz = null;
}

// ================================================================== 12.C Heavy Tanks & Improved Roads
const hexVeh = (S, h, except) => Object.values(S.units).filter((u) => onMap(u) && u.hex === h && isVeh(u) && u.id !== except);
function tigers(ctx, e) {
  const { prev, action, next, events } = e;
  // C-a/C-b: invariantes del estado
  const by = {}; for (const u of Object.values(next.units)) if (onMap(u) && isVeh(u)) (by[u.hex] = by[u.hex] || []).push(u);
  let a = true, b = true, ma = '', mb = '';
  for (const h of Object.keys(by)) { const ti = by[h].filter(isTiger); if (ti.length > 1) { a = false; ma += ` ${h}:${ti.length} Tigers`; }
    if (ti.length && by[h].length > ti.length) for (const t of ti) for (const v of by[h]) if (v.id !== t.id && (t.column || v.column) && !isTiger(v)) { b = false; mb += ` ${h}: Tiger ${t.id}${t.column ? ' (columna)' : ''} con ${v.key}${v.column ? ' (columna)' : ''}`; } }
  rep(ctx, ['sc12-C-a'], a, 'Tigers apilados:' + ma); rep(ctx, ['sc12-C-b', 'sc12-C-b2-WEAK'], b, 'Tiger con otro vehículo En Columna en un hex:' + mb);
  // ofertas: nada que meta un Tiger en un hex con otro Tiger / vehículo En Columna ni al revés
  if (prev.phase === 'play' || prev.phase === 'placement') { const side = prev.phase === 'play' ? R.toAct(prev) : prev.placement.side;
    if (side) { const bad = [];
      for (const act of offers(prev, side)) { if (!['move', 'advance', 'deploy'].includes(act.type)) continue; const ids = act.units || (act.unit ? [act.unit] : []); const to = act.to || act.hex; if (!to || typeof to !== 'string') continue;
        const mv = ids.map((id) => prev.units[id]).filter(Boolean); const tig = mv.filter(isTiger), oth_ = mv.filter((u) => isVeh(u) && !isTiger(u)); const here = hexVeh(prev, to, null).filter((u) => !ids.includes(u.id));
        if (tig.length && here.some((u) => isTiger(u))) bad.push(`${act.type} Tiger->${to} con otro Tiger`);
        if (tig.length && here.some((u) => !isTiger(u) && u.column)) bad.push(`${act.type} Tiger->${to} con vehículo En Columna`);
        if (oth_.length && here.some((u) => isTiger(u) && u.column)) bad.push(`${act.type} vehículo->${to} con Tiger En Columna`); }
      rep(ctx, ['sc12-C-a', 'sc12-C-b'], !bad.length, `se ofrece apilar/entrar: ${bad.slice(0, 3)}`); } }
  // C-c: Bog Check al cruzar un hexside no cruzado por una carretera gris (mejorada)
  const acts = action.type === 'move' ? action.units.map((id) => [id, action.to]) : action.type === 'advance' && action.to ? [[action.unit, action.to]] : [];
  const bogEv = evs(events, 'bog');
  for (const [id, to] of acts) { const u = prev.units[id]; if (!isTiger(u) || !onMap(u)) continue; const from = u.hex; const m = mapOf(12); if (!to || to === from || !m.neighbors(from, { onMapOnly: true }).some((x) => x.label === to)) continue;
    const mv = events.find((x) => (x.e === 'move' || x.e === 'advance') && x.unit === id); const bogged = events.some((x) => x.e === 'bogged' && x.unit === id); if (!mv && !bogged) continue;
    const key = ek(from, to); const st = PAVED_STRONG.has(key), wk = PAVED_WEAK.has(key); const mine = bogEv.filter((x) => x.unit === id); const boc = mine.filter((x) => x.kind === 'bocage');
    if (st) rep(ctx, ['sc12-C-c', 'sc12-C-c3'], boc.length === 0, `Tiger ${from}->${to} por carretera gris (hexside ${key}): ${boc.length} Bog Check`);
    else if (wk) { ctx.skip('sc12-C-c', 'hexside con carretera gris dudosa en la imagen'); }
    else { rep(ctx, ['sc12-C-c', 'sc12-C-c2-WEAK'], boc.length === 1, `Tiger ${from}->${to} fuera de carretera gris (${key}): ${boc.length} Bog Check de bocage, esperado 1`);
      if (mv && action.type === 'move' && !action.breach) { const ex = TO.expMove(12, m, 'track', true, from, to, 'Move'); const harm = Object.values(prev.markers).some((q) => q.hex === to && (q.type === 'wire' || q.type === 'roadblock')); if (harm) ctx.skip('sc12-C-c2-WEAK', 'Wire/Roadblock en el hex de destino: 43.5/43.6 duplican el coste (lo comprueba P2)'); else if (ex.ok && !ex.skip && !ex.along) { const exp = ex.cost * (mv.reverse ? 3 : 1); rep(ctx, ['sc12-C-c2-WEAK'], Math.abs(mv.cost - exp) < 1e-9, `Tiger ${from}->${to}: coste ${mv.cost} vs terreno ${exp} (el Bog Check no añade coste de bocage)`); } } }
    if (st || !wk) { for (const b of mine) rep(ctx, ['sc12-C-c'], b.kind === 'bocage', `Bog Check del Tiger de clase ${b.kind} (como si fuese un hexside de bocage)`); } }
  // ningún Bog Check de Tiger sin cruce de hexside en escenario 12 (cráteres no hay)
  for (const b of bogEv) { const u = prev.units[b.unit]; if (u && isTiger(u)) rep(ctx, ['sc12-C-c'], b.kind === 'bocage', `Bog Check de Tiger de clase ${b.kind}`); }
  void next;
}

// ================================================================== 12 Victory: GE gana si al final no hay unidades US frescas en un hex de edificio con carretera mejorada
const _bld12 = {}; function building12(h) { if (_bld12[h] == null) _bld12[h] = TO.load(12).hexes[h].type === 'building'; return _bld12[h]; }
function victory12(ctx, e) {
  const { next, events } = e; const go = evs(events, 'gameOver'); if (!go.length) { if (next.phase === 'over') ctx.skip('sc12-vc-a', 'sin gameOver'); return; }
  const sd = evs(events, 'suddenDeath'); const g = go[0]; const viaSD = sd.length && sd[0].end;
  let sure = 0, maybe = 0;
  for (const u of Object.values(next.units)) { if (u.side !== 'US' || !onMap(u) || u.hit) continue; if (!building12(u.hex)) continue; if (PAVEDHEX_STRONG.has(u.hex)) sure++; else if (PAVEDHEX_ANY.has(u.hex)) maybe++; }
  const must = sure ? 'US' : maybe ? null : 'GE';
  rep(ctx, ['sc12-vc-a', 'sc12-vc-b'], !!viaSD, `fin de partida "${g.reason}" sin Sudden Death: el escenario 12 sólo acaba en el recuento final`);
  rep(ctx, ['sc12-vc-a', 'sc12-vc-b'], must === null ? ['US', 'GE'].includes(g.winner) : g.winner === must, `fin: unidades US frescas en edificio con carretera gris: ${sure} seguras, ${maybe} dudosas -> debía ganar ${must || 'cualquiera'}; ganó ${g.winner} (${g.reason})`);
  if (must === 'GE') ctx.ok('sc12-vc-a'); if (must === 'US') ctx.ok('sc12-vc-b');
  ctx.ok('sc12-vc-c-WEAK');
}

// ================================================================== escenario 13: refuerzos por tirada (F) y colocación
function reinforcements13(ctx, e) {
  const { prev, action, next, events } = e; const M_ = M;
  const rolls = evs(events, 'reinfRoll');
  for (const x of rolls) { const side = x.side; const avail = (M_.reinfIds[side] || []).filter((id) => prev.units[id] && prev.units[id].loc === 'future');
    rep(ctx, ['sc13-F-a'], SIDES.includes(side) && !M_.received[side] && avail.length > 0, `tirada de refuerzos de ${side} sin refuerzos disponibles (disponibles ${avail.length}, recibidos ${M_.received[side]})`);
    const okRoll = Array.isArray(x.roll) && x.roll.length === 2 && x.roll.every((d) => Number.isInteger(d) && d >= 1 && d <= 10) && x.total === x.roll[0] + x.roll[1];
    rep(ctx, ['sc13-F-a'], okRoll, `tirada ${J(x.roll)} total ${x.total}: debe ser 2d10`);
    M_.nRoll++; M_.sumRoll += x.total;
    ctx.ok('sc13-F-f-WEAK');
    rep(ctx, ['sc13-F-b'], x.turn === next.turn && x.ok === (x.total < next.turn), `tirada ${x.total} en el turno ${next.turn} (evento turno ${x.turn}): ok=${x.ok}, esperado ${x.total < next.turn}`);
    const t = M_.rolled[next.turn] = M_.rolled[next.turn] || {}; t[side] = true;
    if (side === 'US') { const geAvail = (M_.reinfIds.GE || []).some((id) => prev.units[id] && prev.units[id].loc === 'future') && !M_.received.GE; rep(ctx, ['sc13-F-e'], !geAvail || t.GE, `el US tira antes que el GE en el turno ${next.turn} (GE con refuerzos disponibles y sin tirar)`); rep(ctx, ['sc13-F-e'], !(action.type === 'reinfElect' && action.take === true && e.side === 'GE'), 'el US tira en la misma transición en que el GE acepta sus refuerzos (el GE decide y coloca primero)'); }
    if (x.ok) { M_.nOk++; rep(ctx, ['sc13-F-c'], !!next.pending && next.pending.type === 'reinfElect' && next.pending.side === side, `tirada superada de ${side} sin ventana de elección ${J(next.pending)}`);
      if (next.pending && next.pending.type === 'reinfElect') { const lg = R.legalActions(next, side).filter((a) => a.type === 'reinfElect'); rep(ctx, ['sc13-F-c'], lg.some((a) => a.take === true) && lg.some((a) => a.take === false), `la elección ofrece ${J(lg)}: debe poder tomar o rechazar los refuerzos`); } }
    else rep(ctx, ['sc13-F-b'], !(next.pending && next.pending.type === 'reinfElect' && next.pending.side === side) && !(next.placement && next.placement.why === 'reinforce' && next.placement.order.includes(side) && !(prev.placement && prev.placement.why === 'reinforce' && prev.placement.order.includes(side))), `tirada fallida de ${side} (${x.total} >= turno ${next.turn}) pero se ofrece recibir refuerzos`);
  }
  if (action.type === 'reinfElect') { const P = prev.pending; const side = e.side;
    rep(ctx, ['sc13-F-c'], !!P && P.type === 'reinfElect' && P.side === side && typeof action.take === 'boolean', `reinfElect fuera de su ventana ${J(P)}`);
    const ids = M_.reinfIds[side] || []; const cm = M_.cmdReinf && M_.cmdReinf[side] || [];
    if (action.take) {
      rep(ctx, ['sc13-F-d'], ids.length > 0 && ids.every((id) => next.units[id] && next.units[id].loc === 'pending') && cm.every((id) => next.markers[id] && next.markers[id].loc === 'available') && evs(events, 'reinforce').length === 1, `tras aceptar: refuerzos ${J(ids.map((id) => next.units[id] && next.units[id].loc))}; Command ${J(cm.map((id) => next.markers[id] && next.markers[id].loc))}`);
      rep(ctx, ['sc13-F-d'], !!next.placement && next.placement.why === 'reinforce' && next.placement.side === side, `tras aceptar debe colocar ${side}: ${J(next.placement)}`);
      M_.received[side] = true; }
    else rep(ctx, ['sc13-F-c'], ids.every((id) => next.units[id] && next.units[id].loc === 'future') && !evs(events, 'reinforce').length, `tras rechazar los refuerzos de ${side} entraron igualmente`); }
  // ninguna unidad de refuerzo sale de "future" salvo con reinfElect aceptado (o evento Reserves, P4)
  for (const side of SIDES) for (const id of M_.reinfIds[side] || []) { const p = prev.units[id], n = next.units[id]; if (!p || !n || p.loc !== 'future' || n.loc === 'future') continue;
    if (evs(events, 'reserves').some((x) => x.unit === id)) { ctx.skip('sc13-F-d', 'evento Reserves (Playbook 50)'); continue; }
    rep(ctx, ['sc13-F-d'], action.type === 'reinfElect' && action.take === true && e.side === side && !!prev.pending && prev.pending.type === 'reinfElect', `refuerzo ${id} (${side}) entra con ${action.type} sin elección aceptada tras tirada superada`); }
  // el grupo de refuerzo entra todo junto: ninguna unidad de la partida queda "future" mientras otra de su grupo ya entró
  if (action.type === 'reinfElect' && action.take) { const lateOnes = (M_.reinfIds[e.side] || []).filter((id) => next.units[id] && next.units[id].loc === 'future'); rep(ctx, ['sc13-F-d'], lateOnes.length === 0, `no entran todos los refuerzos: quedan ${lateOnes.length}`); }
}
function exitArea13(S, side) { const corner = side === 'US' ? OPP[S.axis] : S.axis; return cornerArea(13, corner); }
function exits13(ctx, e) {
  const { prev, next, events } = e;
  for (const x of evs(events, 'exit')) { const u = prev.units[x.unit]; if (!u) continue; const area = exitArea13(prev, u.side);
    rep(ctx, [u.side === 'US' ? 'sc13-B-c' : 'sc13-C-b'], area.has(u.hex), `salida de ${u.key} (${u.side}) desde ${u.hex}: fuera del área de salida ${u.side === 'US' ? 'US (esquina ' + OPP[prev.axis] + ')' : 'alemana (esquina ' + prev.axis + ')'}`);
    const vps = evs(events, 'vp').filter((q) => /^exit/.test(q.why || '')); const got = vps.reduce((a, q) => a + (q.side === 'US' ? q.n : -q.n), 0);
    const exp = u.side === 'US' && !u.hit ? (UN[u.key].size === 'platoon' ? 3 : 1) : 0;
    rep(ctx, ['sc13-vc-b'], (u.side === 'US' ? got : -got) === exp && vps.every((q) => q.side === u.side), `salida ${u.key}@${u.hex} (${u.side}, ${u.hit ? 'con hit' : 'fresca'}, ${UN[u.key].size}): VP ${J(vps)} vs ${exp}`); }
  if (prev.phase === 'play') for (const s of SIDES) for (const a of offers(prev, s).filter((q) => q.type === 'exit')) { const u = prev.units[a.unit]; if (u) rep(ctx, [u.side === 'US' ? 'sc13-B-c' : 'sc13-C-b'], exitArea13(prev, u.side).has(u.hex), `se ofrece salir a ${u.key} (${u.side}) en ${u.hex}: fuera del área de salida`); }
  void next;
}
function vp13(ctx, e) {
  const { prev, next, events } = e; if (!next.vpOn) return;
  if (evs(events, 'fateReroll').length) { ctx.skip('sc13-vc-a', 'fateReroll: la repetición deshace los VP de la tirada anterior (los cuenta R2 22.x)'); return; }
  let d = 0; const parts = [];
  for (const x of evs(events, 'eliminated')) { if (x.why === 'exit' || x.side !== 'US') continue; const k = kindOf(x.key); const n = k === 'veh' ? 3 : k === 'gun' ? 2 : k === 'inf' ? 1 : 0; d -= n; parts.push(`elim ${x.key}:GE+${n}`); }   // VP del GE = negativos en la pista (lado alemán de 0)
  for (const x of evs(events, 'exit')) { const u = prev.units[x.unit]; if (u && u.side === 'US' && !u.hit) { const n = UN[u.key].size === 'platoon' ? 3 : 1; d += n; parts.push(`exit ${u.key}:US+${n}`); } }
  for (const x of evs(events, 'control')) { if (!IMG.obj13.includes(x.hex)) continue; if (x.side === 'US') { d += 7; parts.push(`obj ${x.hex}:US+7`); } if (x.from === 'US' && x.side !== 'US') { d -= 7; parts.push(`obj ${x.hex}:revert-7`); } }
  const del = next.vp - prev.vp;
  rep(ctx, ['sc13-vc-a', 'sc13-vc-b', 'sc13-vc-c'], del === d, `VP ${prev.vp}->${next.vp} (Δ${del}) esperado Δ${d}: ${parts.join(', ')}`);
  for (const x of evs(events, 'eliminated')) if (x.side === 'US' && x.why !== 'exit' && kindOf(x.key)) ctx.ok('sc13-vc-c');
  for (const x of evs(events, 'control')) if (IMG.obj13.includes(x.hex) && x.side === 'US') ctx.ok('sc13-vc-a');
}

// ================================================================== fin
function end(ctx, S, info) {
  const sc = info.sc; if (!TAB[sc]) return;
  rep(ctx, [`sc${sc}-first`], M.first, 'la partida terminó sin dar ninguna orden');
  if (sc === 12) { const late = Object.values(S.units).filter((u) => u.loc === 'future' && circOf(12, u.force) != null && circOf(12, u.force) < S.turn);
    rep(ctx, ['sc12-reinf'], late.length === 0, `final en el turno ${S.turn}: siguen sin entrar ${late.map((u) => u.key + '@' + circOf(12, u.force))}`); }
  if (sc === 13 && S.phase === 'over') { /* finish() agrega la estadística de las tiradas */ }
  if (sc === 13) { G.nRoll += M.nRoll; G.sumRoll += M.sumRoll; }
}
const G = { nRoll: 0, sumRoll: 0 };
function finish(ctx) {
  // sc13-F-a2-WEAK: las tiradas de refuerzo son 2d10 (media 11, sd 4.07); sólo se comprueba con muestra suficiente
  if (G.nRoll >= 8) { const mean = G.sumRoll / G.nRoll, sd = Math.sqrt(2 * 8.25 / G.nRoll); rep(ctx, ['sc13-F-a2-WEAK'], Math.abs(mean - 11) < 5 * sd, `media de ${G.nRoll} tiradas de refuerzo ${mean.toFixed(2)} vs 11 ± ${(5 * sd).toFixed(2)}`); }
  else ctx.skip('sc13-F-a2-WEAK', 'muestra pequeña de tiradas de refuerzo');
}
module.exports = { id: 'S4', init, step, end, finish, state: () => M, zone, geo, groupMap, cornerEdges, cornerArea, ENTRY12, PAVED_STRONG, PAVED_WEAK, PAVEDHEX_STRONG, PAVEDHEX_ANY, building12, exitArea13, OPP };
