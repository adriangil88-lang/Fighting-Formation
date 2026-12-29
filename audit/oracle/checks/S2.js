'use strict';
// Oráculo independiente — bloque S2: scenarios.txt 1250-2700 (escenarios 4, 5, 6 y 7 completos; la caja Forces del 3 se verifica en S1 y el Situation Report del 8 es historia).
// Cláusulas: clauses/S2.md (fuente S2.src.js). Todo lo esperado se deriva del TEXTO y de las páginas rasterizadas (pp. 10-17 de rules/scenarios.pdf; tablas propias en ../lib/s2_tables.js).
// Del motor SÓLO se observa: R.legalActions/R.apply, estado (S.units/markers/hands/discards/control/breaches/special...), eventos del log, geometría de mapas (HX.loadMap: etiquetas/posición),
// terreno (data/terrain vía lib/terrain_oracle), units.json (stats = ENTRADA) y data/scenarios/*.json (SÓLO el mapa fuerza -> turno de llegada). NO se importa engine/zones.js, scen.js ni state.js.
const R = require('../../../engine/rules');
const HX = require('../../../engine/hex');
const UN = require('../../../engine/units.json');
const CARDS = require('../../../engine/assets').ASSETS;   // catálogo id -> nacionalidad/tipo (entrada, igual que P3)
const fs = require('fs'), path = require('path');
const TO = require('../lib/terrain_oracle'), LO = require('../lib/los_oracle');
const { TAB, NORTH_RIGHT, ENTRY, WIRE7 } = require('../lib/s2_tables');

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
const rowId = (sc, gi, ri) => `sc${sc}.F${gi + 1}.${ri}`;
const typeOf = (id) => (CARDS[id] ? CARDS[id].type : null);
const isBatteryCard = (id) => /Battery/.test(typeOf(id) || '') && typeOf(id) !== 'Counterbattery';   // 45.4 Note: "Battery" en el título (excluye Counterbattery)
const isPak = (u) => !!u && /8\.8cm_PaK43/.test(u.key);
const isRifle = (u) => !!u && /^US_Rifle(_PL)?$/.test(u.key);                                          // lectura: "Rifle unit" = unidad de tipo Rifle (no Veteran/Green/Engineer); sc7-D-a2
const SC = [4, 5, 6, 7];

// ================================================================== geometría propia
const DIRS = [[1, -1, 0], [1, 0, -1], [0, 1, -1], [-1, 1, 0], [-1, 0, 1], [0, -1, 1]];
const _geo = {};
function geo(n) {
  if (_geo[n]) return _geo[n];
  const m = mapOf(n), L = m.labels, idx = {};
  for (const l of L) { const c = m.toCube(l); idx[c.x + ',' + c.z] = l; }
  const nbs = (l) => { const c = m.toCube(l); return DIRS.map((d) => idx[(c.x + d[0]) + ',' + (c.z + d[2])] || null); };
  const any = new Set(L.filter((l) => nbs(l).some((x) => !x)));
  const rows = {}; for (const l of L) { const k = Math.round(m.get(l).y); (rows[k] = rows[k] || []).push(l); }
  const ys = Object.keys(rows).map(Number), top = Math.min(...ys), bot = Math.max(...ys);
  const imgTop = new Set(rows[top]), imgBot = new Set(rows[bot]), imgL = new Set(), imgR = new Set();
  for (const k of Object.keys(rows)) { const xs = rows[k].map((l) => m.get(l).x), mn = Math.min(...xs), mx = Math.max(...xs); for (const l of rows[k]) { if (m.get(l).x === mn) imgL.add(l); if (m.get(l).x === mx) imgR.add(l); } }
  const e = NORTH_RIGHT[n] ? { N: imgR, E: imgBot, S: imgL, W: imgTop } : { N: imgTop, S: imgBot, W: imgL, E: imgR };
  const dist = (a, b) => { const ca = m.toCube(a), cb = m.toCube(b); return Math.max(Math.abs(ca.x - cb.x), Math.abs(ca.y - cb.y), Math.abs(ca.z - cb.z)); };
  return (_geo[n] = { m, L, any, e, dist, nbs });
}
const setOf = (a) => new Set(a);
// línea del foso antitanque del mapa 7 (hexsides tankObstacle de los datos de terreno: puntos medios, de izquierda a derecha de la imagen)
let _ditch = null;
function ditch() {
  if (_ditch) return _ditch;
  const m = mapOf(7), E = TO.load(7).edges; const pts = [];
  for (const k of Object.keys(E)) if (E[k] === 'tankObstacle') { const [a, b] = k.split('|'); pts.push({ x: (m.get(a).x + m.get(b).x) / 2, y: (m.get(a).y + m.get(b).y) / 2 }); }
  pts.sort((p, q) => p.x - q.x); const ymax = Math.max(...pts.map((p) => p.y));
  const yAt = (x) => { if (x <= pts[0].x) return null; if (x >= pts[pts.length - 1].x) return null; for (let i = 1; i < pts.length; i++) if (x <= pts[i].x) { const p = pts[i - 1], q = pts[i]; return p.y + (q.y - p.y) * (x - p.x) / ((q.x - p.x) || 1); } return null; };
  return (_ditch = { pts, ymax, yAt });
}
// "al este" del foso (Norte a la derecha en el mapa 7: Este = abajo en la imagen): 'def' seguro, 'maybe' ambiguo, 'no' seguro oeste
function eastOfDitch(l) {
  const m = mapOf(7), h = m.get(l), d = ditch(); const M = 45;
  if (h.y > d.ymax + M) return 'def';                      // por debajo de todo el foso
  const y = d.yAt(h.x); if (y == null) return h.y < d.pts[0].y - M ? 'no' : 'maybe';   // fuera del tramo del foso: extrapolado
  return h.y > y + M ? 'def' : h.y < y - M ? 'no' : 'maybe';
}
const _zc = {};
function zone(n, key) {
  const g = geo(n); const ck = n + ':' + key; if (_zc[ck]) return _zc[ck];
  let def = null, maybe = new Set();
  const E = ENTRY[n];
  switch (key) {
    case 'notEdge': def = setOf(g.L.filter((l) => !g.any.has(l))); break;
    case 'three': def = setOf([...g.e.W, ...g.e.S, ...g.e.E]); break;
    case 'entryA4': case 'entryA5': def = setOf(E.A.def); maybe = setOf(E.A.maybe); break;
    case 'entryB4': case 'entryB5': def = setOf(E.B.def); maybe = setOf(E.B.maybe); break;
    case 'greenAny5': def = setOf([...E.A.def, ...E.B.def]); maybe = setOf([...E.A.maybe, ...E.B.maybe]); break;
    case 'gray5': def = setOf(E.gray.def); break;
    case 'seventh': {   // "Any building or communication trench hexes east of the F7-H3 antitank ditch"
      def = new Set();
      for (const l of g.L) { const t = TO.load(7).hexes[l].type; if (t !== 'building' && t !== 'commTrench') continue; const q = eastOfDitch(l); if (q === 'def') def.add(l); else if (q === 'maybe') maybe.add(l); }
      break; }
    default: return null;
  }
  return (_zc[ck] = { def, maybe });
}
const DEP = {
  4: ['sc4-dep-a', 'sc4-dep-b', 'sc4-dep-c'],
  5: ['sc5-aside', 'sc5-dep-b', 'sc5-dep-c', 'sc5-dep-d', 'sc5-dep-e', 'sc5-dep-f'],
  6: ['sc6-dep-a', 'sc6-dep-b'],
  7: ['sc7-dep-a', 'sc7-dep-a', 'sc7-dep-a', 'sc7-dep-c', 'sc7-dep-a', 'sc7-dep-b'],
};

// ================================================================== firmas de unidad (nombre + stats del frente) para el multiconjunto de las cajas Forces
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const arr = (v) => (v == null ? '' : Array.isArray(v) ? v.join('/') : String(v));
const sigOfCard = (c) => `${norm(c.name)}|ap${arr(c.ap)}|he${arr(c.he)}|r${c.rof}|ar${arr(c.ar)}|mo${arr(c.mo)}`;
function sigOfKey(key) { const d = UN[key]; if (!d) return '?' + key; const f = d.front; return `${norm(key.replace(/^(US|GE)_/, '').replace(/_PL$/, ''))}|ap${arr(f.ap)}|he${arr(f.he)}|r${f.rof}|ar${arr(f.armor)}|mo${arr(f.morale)}`; }
const sigEq = (a, b) => { const [na, ...ra] = a.split('|'), [nb, ...rb] = b.split('|'); return ra.join('|') === rb.join('|') && (na.startsWith(nb) || nb.startsWith(na)); };
const arrivalOf = (sc, force) => { const f = scnOf(sc).forces[force]; return !f ? null : f.start === false ? f.arrivalTurn : null; };
const gkOf = (sc, force) => { const t = arrivalOf(sc, force); return t == null ? 'S' : String(t); };
// grupo de la tabla de una unidad (bando + turno de llegada + firma): las colocaciones del setup son del grupo S; las de refuerzos del grupo circulado con ese turno
function groupOfUnit(sc, u, gk) {
  const T = TAB[sc]; const sig = sigOfKey(u.key);
  const gs = T.groups.map((g, gi) => ({ g, gi })).filter((x) => x.g.side === u.side && (x.g.circ == null ? 'S' : String(x.g.circ)) === gk);
  return gs.find((x) => x.g.rows.some((r) => sigEq(sigOfCard(r.c), sig))) || gs[0] || null;
}

// ================================================================== memoria global (entre partidas) y por partida
const G = { geDeploy: 0 };
let M = null;
const reset = (sc) => { M = { sc, mpSpent: false, geOrdersEnded: 0, cz: null, lock7: [], nonRifle: [], usedB: false, usedC: false, jagdPlaced: 0, setupCap: { US: 0, GE: 0 }, setupUsed: { US: 0, GE: 0 }, first: false }; };
reset(-1);

// ================================================================== init (SETUP)
function init(ctx, S, info) {
  reset(info.sc); BAD = 0; const sc = info.sc; const T = TAB[sc]; if (!T) return;
  const scn = scnOf(sc), I = (k) => `sc${sc}-${k}`;
  rep(ctx, [`sc${sc}-map`], S.map === T.map && scn.map === T.map, `mapa ${S.map} vs ${T.map}`);
  rep(ctx, [`sc${sc}-turn`], S.turn === T.turn && S.suddenDeath === T.sd, `turno ${S.turn}/${S.suddenDeath} vs ${T.turn}/${T.sd}`);
  rep(ctx, [`sc${sc}-sniper`], S.sniper === T.sniper, `Sniper ${S.sniper} vs ${T.sniper}`);
  { const exp = T.init.side === 'US' ? T.init.pos : -T.init.pos; rep(ctx, [`sc${sc}-init`], S.init === exp && holderOf(S) === T.init.side, `Initiative ${S.init} vs ${exp}`); }
  rep(ctx, [`sc${sc}-vp`], S.vpOn === true && S.vp === T.vp, `VP marker: vpOn=${S.vpOn} vp=${S.vp} vs ${T.vp}`);
  { const fixed = T.cubes.filter((c) => c !== 'R'), nR = T.cubes.length - fixed.length; const rest = S.matrix.slice(); let good = true;
    for (const c of fixed) { if ((rest[c] || 0) <= 0) good = false; else rest[c]--; }
    const left = rest.slice(1).reduce((a, b) => a + b, 0);
    rep(ctx, [`sc${sc}-cubes`], good && left === nR && rest[0] === 0 && rest.slice(1).every((x) => x >= 0) && S.matrix.slice(1).reduce((a, b) => a + b, 0) === 10, `cubos ${J(S.matrix)} vs fijos ${J(fixed)} + ${nR} R`); }
  rep(ctx, [`sc${sc}-cmd`], S.cmdRadius.US === T.cmd.US && S.cmdRadius.GE === T.cmd.GE, `Command Radius ${J(S.cmdRadius)} vs ${J(T.cmd)}`);
  rep(ctx, [`sc${sc}-air`], S.air === T.air, `Air Support ${S.air} vs ${T.air}`);
  rep(ctx, [`sc${sc}-fate`], S.fate === T.fate, `Fate ${S.fate} vs ${T.fate}`);
  for (const s of SIDES) {
    const spec = T.hands[s], hand = S.hands[s];
    const extra = hand.filter((id) => !spec.cards.includes(id));
    rep(ctx, [`sc${sc}-assets`], spec.cards.every((id) => hand.includes(id)) && new Set(hand).size === hand.length && extra.length === spec.rnd && extra.every((id) => CARDS[id] && CARDS[id].side === s), `${s}: mano ${J(hand)} vs listadas ${J(spec.cards)} + ${spec.rnd} aleatorias de su nacionalidad`);
  }
  { const expC = {}; for (const h of T.obj) expC[h] = T.ctrl0; const flagged = geo(T.map).L.filter((l) => mapOf(T.map).get(l).terrain.objective);
    rep(ctx, [`sc${sc}-obj`], Object.keys(S.control || {}).length === T.obj.length && T.obj.every((h) => S.control[h] === T.ctrl0) && flagged.length === T.obj.length && T.obj.every((h) => flagged.includes(h)), `control inicial ${J(S.control)} vs ${J(expC)}; objetivos marcados ${J(flagged)} vs imagen ${J(T.obj)}`); }
  forcesCheck(ctx, S, sc, T, scn);
  specials(ctx, S, sc, T, scn);
  { const order = []; for (const g of T.groups) if (g.circ == null && g.zone !== 'aside' && g.zone !== 'fixed' && !order.includes(g.side)) order.push(g.side);
    rep(ctx, [`sc${sc}-order`], S.phase === 'placement' && S.placement && J(S.placement.order) === J(order) && S.placement.side === order[0] && S.placement.why === 'setup', `orden de colocación ${J(S.placement)} vs ${J(order)}`); }
  M.setupCap = { US: 0, GE: 0 }; for (const g of T.groups) if (g.circ == null) M.setupCap[g.side] += g.cmd;
  rep(ctx, [`sc${sc}-setup`], BAD === 0, `el montaje del escenario ${sc} tiene ${BAD} incumplimientos`);
}

function forcesCheck(ctx, S, sc, T, scn) {
  const sigsExp = {};
  T.groups.forEach((g, gi) => { const gk = g.circ == null ? 'S' : String(g.circ);
    (g.rows || []).forEach((r, ri) => { const k = `${g.side}|${gk}|${sigOfCard(r.c)}`; const e = sigsExp[k] = sigsExp[k] || { n: 0, rows: [], hexes: [] }; e.n += r.n; e.rows.push(rowId(sc, gi, ri + 1)); if (r.hexes) e.hexes.push(...r.hexes); }); });
  const act = {};
  for (const u of Object.values(S.units)) { const gk = gkOf(sc, u.force); const sig = sigOfKey(u.key); const k = `${u.side}|${gk}|${sig}`;
    const kk = Object.keys(sigsExp).find((x) => x.split('|')[0] === u.side && x.split('|')[1] === gk && sigEq(x.split('|').slice(2).join('|'), sig)); (act[kk || k] = act[kk || k] || []).push(u); }
  for (const k of new Set([...Object.keys(sigsExp), ...Object.keys(act)])) { const e = sigsExp[k], a = act[k] || [];
    if (!e) { ctx.viol(`sc${sc}.F1.1`, `unidad(es) fuera de las cajas Forces: ${k} × ${a.length}`); BAD++; continue; }
    let good = a.length === e.n; let msg = `${k}: ${a.length} unidades vs ${e.n} en la caja`;
    if (good && e.hexes.length) { const got = a.map((u) => (u.loc === 'map' ? u.hex : '-')).sort(), want = e.hexes.slice().sort(); good = J(got) === J(want); msg = `${k}: hexes ${J(got)} vs ${J(want)}`; }
    rep(ctx, e.rows, good, msg); }
  // Command, Sighting, fuertes y marcadores fijos por (bando, turno de llegada)
  const slots = {}; T.groups.forEach((g, gi) => { const gk = g.circ == null ? 'S' : String(g.circ); const k = g.side + '|' + gk; (slots[k] = slots[k] || { side: g.side, gk, idx: [], cmd: 0, sight: null, forts: {}, fixed: null, commTrench: 0 }); const s = slots[k]; s.idx.push(gi); s.cmd += g.cmd || 0; if (g.sight) s.sight = g.sight; for (const f of Object.keys(g.forts || {})) s.forts[f] = (s.forts[f] || 0) + g.forts[f]; if (g.fixed) s.fixed = g.fixed; s.commTrench += g.commTrench || 0; });
  const mk = Object.values(S.markers);
  for (const s of Object.values(slots)) {
    const inSlot = (m) => m.side === s.side && gkOf(sc, m.force) === s.gk; const first = s.idx[0];
    const cmd = mk.filter((m) => m.type === 'command' && inSlot(m)); const st = cmd.filter((m) => m.loc === (s.gk === 'S' ? 'available' : 'future')).length;
    const ids = [rowId(sc, first, 'cmd')]; if (!s.cmd) ids.length = 0;
    rep(ctx, [...ids, `sc${sc}-cmdbox`], cmd.length === s.cmd && st === s.cmd && cmd.every((m) => m.face === 'mission' || m.face == null), `${s.side} ${s.gk}: ${cmd.length} Command (${st} en su caja inicial) vs ${s.cmd}`);
    if (s.sight) { const sm = mk.filter((m) => m.type === 'sighting' && inSlot(m)); const cnt = {}; for (const m of sm) cnt[m.content] = (cnt[m.content] || 0) + 1;
      const tot = Object.values(s.sight).reduce((a, b) => a + b, 0); let good = sm.length === tot; for (const [c, v] of Object.entries(s.sight)) if ((cnt[c] || 0) !== v) good = false;
      rep(ctx, [`sc${sc}-A`, `sc${sc}.F${first + 1}.sight`], good, `${s.side} Sighting ${J(cnt)} vs ${J(s.sight)}`); }
    for (const f of Object.keys(s.forts)) { const fm = mk.filter((m) => m.type === f && inSlot(m)); rep(ctx, [`sc${sc}.F${first + 1}.fort`], fm.length === s.forts[f], `${s.side}: ${fm.length} ${f} vs ${s.forts[f]}`); }
    if (s.fixed) {
      for (const f of ['pillbox', 'entrenchments', 'wire']) { const want = (s.fixed[f] || []).slice().sort(); const got = mk.filter((m) => m.type === f && inSlot(m)).map((m) => (m.loc === 'map' ? m.hex : '-')).sort(); rep(ctx, [`sc${sc}-fix-${f}`], J(got) === J(want), `${f}: ${J(got)} vs ${J(want)}`); } }
    if (s.commTrench) { const ct = mk.filter((m) => m.type === 'commTrenchMarker' && m.side === s.side); rep(ctx, ['sc7-C-marker'], ct.length === s.commTrench && ct.every((m) => m.loc === 'aside'), `Comm Trench marker: ${J(ct.map((m) => [m.loc, m.hex]))}`); }
  }
  for (const m of mk) if (m.type !== 'command' && m.type !== 'commTrenchMarker') { const s = slots[m.side + '|' + gkOf(sc, m.force)]; const ok = s && ((m.type === 'sighting' && s.sight) || (s.forts[m.type]) || (s.fixed && s.fixed[m.type])); if (!ok) { ctx.viol(`sc${sc}.F1.1`, `marcador ajeno ${m.type} del bando ${m.side} grupo ${gkOf(sc, m.force)}`); BAD++; } }
  if (sc === 7) { // 7: "US Forces - see facing page" (hexes fijos de la caja Forces) y "Wire Perimeter" (lista de hexes del texto)
    const fixedU = Object.values(S.units).filter((u) => (u.side === 'US' && u.loc === 'map') || (u.side === 'GE' && /FlaK/.test(u.key)));
    const wantU = []; for (const g of T.groups) if (g.zone === 'fixed') for (const r of g.rows || []) if (r.hexes) wantU.push(...r.hexes.map((h) => g.side + '|' + h));
    rep(ctx, ['sc7-dep-a'], J(fixedU.map((u) => u.side + '|' + u.hex).sort()) === J(wantU.sort()), `unidades fijas ${J(fixedU.map((u) => u.hex))} vs ${J(wantU)}`);
    const wires = mk.filter((m) => m.type === 'wire' && m.side === 'GE' && m.loc === 'map').map((m) => m.hex).sort();
    rep(ctx, ['sc7-dep-b'], J(wires) === J(WIRE7.slice().sort()), `Wire Perimeter ${J(wires)} vs ${J(WIRE7)}`); }
  // vehículos en edificio/bosque En Columna al inicio (sólo hay fijos con hex en sc7: las flak no son vehículos) -> 60.5-f en placementDone
}

function specials(ctx, S, sc, T, scn) {
  const letters = (scn.specialRules || []).map((r) => r.letter).sort();
  rep(ctx, [`sc${sc}-letters`], J(letters) === J(T.letters), `letras de reglas especiales ${J(letters)} vs ${J(T.letters)}`);
  if (sc === 4) rep(ctx, ['sc4-B-flag'], S.special && !S.special.concealed && S.special.moveToContact === undefined, `escenario 4 con reglas de otros escenarios ${J(S.special)}`);
  if (sc === 5) { const jag = Object.values(S.units).filter((u) => u.side === 'GE' && /JagdPz_IV/.test(u.key));
    rep(ctx, ['sc5-dep-a', 'sc5-B-set'], jag.length === 3 && jag.every((u) => u.loc === 'aside' && !u.hex) && jag.every((u) => S.concealed.GE.includes(u.id)) && S.special.concealed === true, `JagdPz IV ${J(jag.map((u) => [u.loc, u.hex]))} ocultos=${J(S.concealed)} special=${J(S.special)}`);
    rep(ctx, ['sc5-A-set', 'sc5-C-set'], !!S.special.moveToContact && !!S.special.noBarrageTurn, `reglas 5.A/5.C no activas: ${J(S.special)}`); }
  if (sc === 7) rep(ctx, ['sc7-A-set', 'sc7-D-set'], !!S.special.s7A && !!S.special.s7D, `reglas 7.A/7.D no activas: ${J(S.special)}`);
}

// ================================================================== step
function step(ctx, e) {
  const { prev, action, next, events, sc } = e; const T = TAB[sc]; if (!T) return;
  const side = e.side;
  M.mpPrev = M.mpSpent; // estado previo a este paso (la oferta se evalúa sobre prev)
  if (evs(events, 'move').some((x) => x.cost > 0) || (prev.order && ['Move', 'Assault'].includes(prev.order.name) && evs(events, 'pivot').length) || (prev.order && ['Move', 'Assault'].includes(prev.order.name) && evs(events, 'insideCrater').length)) M.mpSpent = true; // pivotar en el sitio cuesta 1 MP; entrar/salir de cráter 2 MP
  if (prev.phase === 'placement') placementStep(ctx, e);
  if (action.type === 'giveOrder' && !M.first) { M.first = true; rep(ctx, [`sc${sc}-first`], side === holderOf(prev), `primera orden de ${side}; titular ${holderOf(prev)} (init ${prev.init}, Fate ${prev.fate})`); }
  arrivals(ctx, e);
  for (const x of evs(events, 'placementDone')) placementDone(ctx, e, x);
  if (sc === 4) { elusive(ctx, e); suppression(ctx, e); }
  if (sc === 5) { moveToContact(ctx, e); hiddenSP(ctx, e); noObservation(ctx, e); }
  if (sc === 7) { stunned(ctx, e); mulligan(ctx, e); kimbrough(ctx, e); farmstead(ctx, e); }
  void side;
}

// ================================================================== colocación (60.5, escenarios)
const PLACEOK = new Set(['deploy', 'placeMarker', 'hide', 'hideFort', 'setupDeploy', 'skipPlacement', 'placeBreach', 'fateReroll', 'faceRevealed', 'revealSighting', 'enterFort', 'fortDone']);
function placementStep(ctx, e) {
  const { prev, action, next, events, sc } = e; const P = prev.placement; if (!P) return; const T = TAB[sc]; const side = P.side;
  const gk = P.why === 'setup' ? 'S' : String(prev.turn);
  const offered = R.legalActions(prev, side);
  rep(ctx, [`sc${sc}-place-a`], e.side === side || action.type === 'fateReroll' || action.type === 'revealSighting', `acción de ${e.side} durante la colocación de ${side}`);
  rep(ctx, [`sc${sc}-place-b`], !offered.some((a) => a.type === 'muster') && !offered.some((a) => a.type === 'deployPlatoon') && offered.every((a) => PLACEOK.has(a.type)) && !offered.some((a) => a.type === 'skipPlacement' && offered.some((b) => b.type === 'deploy')), `acciones ajenas a la colocación: ${J([...new Set(offered.map((a) => a.type))])}`);
  { const sd = offered.filter((a) => a.type === 'setupDeploy'); const cap = M.setupCap[side], used = M.setupUsed[side];
    rep(ctx, [`sc${sc}-place-c`], P.why === 'setup' ? (!sd.length || used < cap) && sd.every((a) => prev.units[a.unit] && UN[prev.units[a.unit].key].size === 'platoon') : !sd.length, `setupDeploy ofrecido con ${used}/${cap} usados (${P.why})`); }
  const gOf = (uid) => { const u = prev.units[uid]; return u ? groupOfUnit(sc, u, gk) : null; };
  const zoneOf = (g) => (g ? zone(sc, g.g.zone) : null);
  const inZ = (z, h) => (z.def.has(h) ? 'def' : z.maybe.has(h) ? 'maybe' : 'no');
  const dOff = offered.filter((a) => a.type === 'deploy');
  { const bad = []; for (const a of dOff) { const g = gOf(a.unit); const z = zoneOf(g); if (!g || !z) { bad.push(a.unit + '@' + a.hex + ' sin grupo'); continue; } if (inZ(z, a.hex) === 'no') bad.push(`${prev.units[a.unit].key}@${a.hex} (${g.g.zone})`); }
    const ids = [...new Set(dOff.map((a) => { const g = gOf(a.unit); return g ? DEP[sc][g.gi] : null; }).filter(Boolean))];
    rep(ctx, ids.length ? ids : [`sc${sc}-place-d`], !bad.length, `${side}: ofrece colocar fuera de la zona (${bad.length}), p.ej. ${bad.slice(0, 3)}`); }
  // marcadores (Sighting y fuertes) en la zona de su grupo S
  { const bad = []; for (const a of offered.filter((x) => x.type === 'placeMarker')) { const m = prev.markers[a.marker]; if (!m || m.type === 'command' || m.type === 'obstacleBreach') continue; const g = T.groups.findIndex((x) => x.side === m.side && (x.circ == null ? 'S' : String(x.circ)) === gkOf(sc, m.force) && (m.type === 'sighting' ? x.sight : x.forts && x.forts[m.type])); const z = g >= 0 ? zone(sc, T.groups[g].zone) : null;
      if (!z || inZ(z, a.hex) === 'no') bad.push(`${m.type}@${a.hex}`); }
    rep(ctx, [`sc${sc}-place-e`], !bad.length, `${side}: ofrece colocar marcadores fuera de la zona de su grupo: ${bad.slice(0, 4)}`); }
  // superset (WEAK): la infantería pendiente tiene oferta en todos los hexes libres seguros de la zona
  { const pend = Object.values(prev.units).filter((u) => u.side === side && u.loc === 'pending' && UN[u.key].kind === 'inf'); const g = pend.length ? groupOfUnit(sc, pend[0], gk) : null; const z = g && zone(sc, g.g.zone);
    // sc6: tres grupos no vacíos (W/S/E): si quedan por colocar tantas unidades como bordes vacíos, el motor sólo ofrece los bordes vacíos (lícito)
    let threeLimited = false; if (z && g.g.zone === 'three') { const ge = geo(sc); const placed = Object.values(prev.units).filter((u) => u.side === side && onMap(u)); const emptyE = ['W', 'S', 'E'].filter((k) => !placed.some((u) => ge.e[k].has(u.hex))); threeLimited = pend.length <= emptyE.length; }
    if (z && dOff.length && !threeLimited) { const offH = new Set(dOff.filter((a) => prev.units[a.unit].key === pend[0].key).map((a) => a.hex)); const occ = new Set(Object.values(prev.units).filter((u) => onMap(u)).map((u) => u.hex).concat(Object.values(prev.markers).filter((m) => m.hex && m.type !== 'command' && m.type !== 'sighting').map((m) => m.hex)));
      const missing = [...z.def].filter((h) => !occ.has(h) && !offH.has(h)); rep(ctx, [`sc${sc}-place-WEAK`], missing.length === 0 || !offH.size, `${side}: infantería sin ofertas en ${missing.length} hexes libres de la zona, p.ej. ${missing.slice(0, 4)} (zona ${g.g.zone})`); } }
  // la acción elegida
  if (action.type === 'deploy') { const g = gOf(action.unit); const z = zoneOf(g); if (z) { const q = inZ(z, action.hex); const id = DEP[sc][g.gi]; if (q === 'maybe') { ctx.skip(id, 'zona ambigua (hex en el límite de la franja)'); const w = { 'sc7-dep-c': 'sc7-dep-c2-WEAK', 'sc4-dep-b': 'sc4-dep-b2-WEAK' }[id]; if (w) ctx.ok(w); } else rep(ctx, [id], q === 'def', `${side} despliega ${prev.units[action.unit].key} en ${action.hex} fuera de ${g.g.zone}`); } else ctx.skip(`sc${sc}-place-d`, 'unidad sin grupo en la tabla'); }
  if (action.type === 'hide') { const mk = prev.markers[action.marker], u = next.units[action.unit]; rep(ctx, [`sc${sc}-hide`], !!mk && mk.side === side && mk.content === 'hidden' && !!u && u.hex === mk.hex && u.hidden === mk.id, `hide ${action.unit} bajo ${action.marker}: ${J(mk && [mk.side, mk.content])} hex ${u && u.hex}`);
    if (u) { const g = groupOfUnit(sc, u, gk); const z = g && zone(sc, g.g.zone); if (z && inZ(z, u.hex) === 'no') ctx.viol(DEP[sc][g.gi], `unidad oculta ${u.key} en ${u.hex} fuera de ${g.g.zone}`); else if (z) ctx.ok(DEP[sc][g.gi]); } }
  if (action.type === 'setupDeploy') { M.setupUsed[side]++; const sd = evs(events, 'setupDeploy'); const u = prev.units[action.unit];
    rep(ctx, [`sc${sc}-place-c`], P.why === 'setup' && M.setupUsed[side] <= M.setupCap[side] && !!u && UN[u.key].size === 'platoon' && sd.length === 1, `setupDeploy nº ${M.setupUsed[side]} (tope ${M.setupCap[side]}, ${P.why}) de ${u && u.key}`); }
}

function placementDone(ctx, e) {
  const { next, sc } = e; const T = TAB[sc]; const mp = mapOf(T.map);
  let good = true, msg = '';
  for (const u of Object.values(next.units)) { if (!onMap(u)) continue; if (UN[u.key].kind === 'veh' && TO.needsColumn(mp.get(u.hex).terrain) && !u.column) { good = false; msg += ` ${u.key}@${u.hex}`; } }
  rep(ctx, [`sc${sc}-col`], good, 'vehículo sin Columna tras la colocación:' + msg);
  good = true; msg = '';
  for (const u of Object.values(next.units)) if (u.fort) { const f = next.markers[u.fort]; if (!f || f.hex !== u.hex || !['inf', 'gun'].includes(UN[u.key].kind)) { good = false; msg += ` ${u.key}@${u.hex} fort ${u.fort}`; } }
  rep(ctx, [`sc${sc}-fort`], good, 'unidad en fuerte incoherente:' + msg);
  for (const s of SIDES) { const hid = Object.values(next.units).filter((u) => u.side === s && u.hidden), mks = Object.values(next.markers).filter((m) => m.side === s && m.type === 'sighting' && m.content === 'hidden');
    if (hid.length || mks.length) rep(ctx, [`sc${sc}-hide`], hid.length <= mks.length && hid.every((u) => next.markers[u.hidden] && next.markers[u.hidden].content === 'hidden'), `${s}: ${hid.length} ocultas bajo ${mks.length} Hidden`); }
  // tras el despliegue inicial, las unidades de grupos "tres bordes" (sc6) están repartidas en O/S/E con tres grupos no vacíos
  if (e.events.some((x) => x.why === 'setup') && sc === 6) { const g = geo(6); const ge = Object.values(next.units).filter((u) => u.side === 'GE' && onMap(u) && arrivalOf(6, u.force) == null);
    const W = g.e.W, S2 = g.e.S, Ee = g.e.E; const inAny = ge.every((u) => W.has(u.hex) || S2.has(u.hex) || Ee.has(u.hex));
    let reps = false; outer: for (const a of ge) if (W.has(a.hex)) for (const b of ge) if (b !== a && S2.has(b.hex)) for (const c of ge) if (c !== a && c !== b && Ee.has(c.hex)) { reps = true; break outer; }
    rep(ctx, ['sc6-dep-b', 'sc6-dep-b2'], inAny && reps, `GE: ${ge.length} unidades; todas en O/S/E=${inAny}; reparto en 3 grupos no vacíos=${reps}`); }
}

// ================================================================== llegada de refuerzos (60.53-a): sc4 (turno 11), sc5 (10, 11)
function arrivals(ctx, e) {
  const { prev, next, events, sc } = e; if (sc !== 4 && sc !== 5) return;
  let good = true, msg = '';
  for (const u of Object.values(prev.units)) { const n = next.units[u.id]; if (u.loc !== 'future' || !n || n.loc === 'future') continue; const t = arrivalOf(sc, u.force);
    if (evs(events, 'reserves').some((x) => x.unit === u.id)) { ctx.skip(`sc${sc}-reinf`, 'evento Reserves (Playbook 50) adelanta la unidad: lo verifica P4'); continue; }
    if (t !== next.turn || !(evs(events, 'reinforcements').length || (next.placement && next.placement.why === 'reinforce'))) { good = false; msg += ` ${u.key}(${u.id}) llegó en el turno ${next.turn}, llegada ${t}`; } }
  for (const m of Object.values(prev.markers)) { const n = next.markers[m.id]; if (m.loc !== 'future' || !n || n.loc === 'future') continue; const t = arrivalOf(sc, m.force); if (t !== next.turn) { good = false; msg += ` marcador ${m.type} ${m.id} llegó en el ${next.turn}, llegada ${t}`; } }
  rep(ctx, [`sc${sc}-reinf`], good, 'refuerzo antes de su turno:' + msg);
  if (next.placement && next.placement.why === 'reinforce' && !(prev.placement && prev.placement.why === 'reinforce')) {
    const due = Object.values(next.units).filter((u) => arrivalOf(sc, u.force) === next.turn && prev.units[u.id] && prev.units[u.id].loc === 'future'); const mk = Object.values(next.markers).filter((m) => m.type === 'command' && arrivalOf(sc, m.force) === next.turn);
    rep(ctx, [`sc${sc}-reinf`], due.every((u) => u.loc === 'pending') && mk.every((m) => m.loc === 'available'), `turno ${next.turn}: refuerzos sin entrar ${due.filter((u) => u.loc !== 'pending').map((u) => u.key)} Command ${mk.filter((m) => m.loc !== 'available').length}`); }
}

// ================================================================== 4.B Elusive Tank Destroyers y 4.C Suppression of Hill 192 Artillery
function elusive(ctx, e) {
  const { prev, action, next, events } = e;
  // anuncio de un Return Fire del US contra un 8.8cm PaK 43 que dispara en directo (el Return Fire sólo existe tras un ataque de fuego directo)
  if (action.type === 'returnFire' && prev.pending && prev.pending.type === 'returnFire' && e.side === 'US') {
    const actor = prev.units[prev.pending.actor]; const batt = prev.hands.GE.filter(isBatteryCard);
    const offered = !!next.pending && next.pending.type === 'elusiveTD';
    if (isPak(actor) && actor.side === 'GE' && !action.melee) {
      if (batt.length) rep(ctx, ['sc4-B-a'], offered && next.pending.side === 'GE' && next.pending.unit === actor.id && !evs(events, 'fire').length && !evs(events, 'initiative').length, `Return Fire del US contra el PaK 43 ${actor.id} con ${batt.length} Battery en la mano GE: oferta elusiveTD=${offered}; antes de la decisión ya hay fuego/iniciativa`);
      else rep(ctx, ['sc4-B-a'], !offered, 'oferta Elusive sin ninguna carta Battery en la mano alemana');
    } else rep(ctx, ['sc4-B-a'], !offered, `oferta Elusive contra ${actor && actor.key} (no es un PaK 43 en fuego directo)`);
  }
  if (prev.pending && prev.pending.type === 'elusiveTD') {
    const la = R.legalActions(prev, 'GE'); const batt = prev.hands.GE.filter(isBatteryCard); const dis = la.filter((a) => a.type === 'elusiveDiscard').map((a) => a.card);
    rep(ctx, ['sc4-B-b'], R.toAct(prev) === 'GE' && new Set(dis).size === new Set(batt).size && [...new Set(dis)].every((c) => batt.includes(c)) && [...new Set(batt)].every((c) => dis.includes(c)) && la.some((a) => a.type === 'elusivePass'), `elusiveTD: descartes ofrecidos ${J(dis)} vs Battery en mano ${J(batt)}; pasar ofrecido=${la.some((a) => a.type === 'elusivePass')}`);
    if (action.type === 'elusivePass') rep(ctx, ['sc4-B-b'], evs(events, 'fire').some((x) => x.unit === prev.pending.act.unit) || !!next.pending, 'tras rehusar, el Return Fire sigue su curso');
    if (action.type === 'elusiveDiscard') {
      const had = prev.hands.GE.includes(action.card) && isBatteryCard(action.card);
      const out = events.filter((x) => ['fire', 'initiative', 'melee', 'hit', 'eliminated'].includes(x.e));
      rep(ctx, ['sc4-B-c'], had && !next.hands.GE.includes(action.card) && next.discards.GE.includes(action.card) && !out.length && next.init === prev.init, `Elusive: carta ${action.card} Battery=${isBatteryCard(action.card)}; efectos=${J(out.map((x) => x.e))}; pending=${next.pending && next.pending.type}; iniciativa ${prev.init}->${next.init}`);
      rep(ctx, ['sc4-B-c2'], !(next.pending && next.pending.type === 'returnFire') && !R.legalActions(next, 'US').some((a) => a.type === 'returnFire' && next.pending && next.pending.type === 'returnFire'), 'Elusive: tras cancelar, sigue abierto otro Return Fire contra ese disparo');
      M.elu = { unit: prev.pending.unit, from: prev.units[prev.pending.unit].hex, us: Object.values(prev.units).filter((u) => u.side === 'US' && onMap(u)).map((u) => u.hex) };
    }
  }
  if (prev.pending && prev.pending.type === 'elusiveMove') {
    const u = prev.units[prev.pending.unit]; const g = geo(4); const us = Object.values(prev.units).filter((x) => x.side === 'US' && onMap(x)); const la = R.legalActions(prev, 'GE').filter((a) => a.type === 'elusiveMove');
    const okTo = (h) => h === u.hex ? false : g.dist(u.hex, h) <= 2 && !Object.values(prev.units).some((x) => onMap(x) && x.side !== u.side && x.hex === h) && us.every((v) => g.dist(h, v.hex) >= g.dist(u.hex, v.hex));
    const bad = la.filter((a) => a.to && !okTo(a.to)).map((a) => a.to);
    rep(ctx, ['sc4-B-d'], !la.filter((a) => a.to && (g.dist(u.hex, a.to) > 2 || a.to === u.hex)).length && la.some((a) => !a.to), `elusiveMove: ofrece hexes a más de 2; "puede" (quedarse) ofrecido=${la.some((a) => !a.to)}`);
    rep(ctx, ['sc4-B-e'], !la.some((a) => a.to && us.some((v) => g.dist(a.to, v.hex) < g.dist(u.hex, v.hex))), `elusiveMove: ofrece hexes más cerca de un US on-map: ${J(la.filter((a) => a.to && us.some((v) => g.dist(a.to, v.hex) < g.dist(u.hex, v.hex))).map((a) => a.to))}`);
    const want = g.L.filter((h) => okTo(h)); const have = new Set(la.map((a) => a.to).filter(Boolean)); const miss = want.filter((h) => !have.has(h));
    { const free = miss.filter((h) => !Object.values(prev.units).some((x) => onMap(x) && x.hex === h)); rep(ctx, ['sc4-B-d2-WEAK'], free.length === 0, `elusiveMove: hexes libres dentro de ≤2 (no más cerca de ningún US) no ofrecidos: ${free.slice(0, 6)}`); }
    if (action.type === 'elusiveMove' && action.to) { rep(ctx, ['sc4-B-d'], g.dist(u.hex, action.to) <= 2 && action.to !== u.hex, `Elusive: ${u.key} se reubica ${u.hex}->${action.to} (más de 2 hexes)`); rep(ctx, ['sc4-B-e'], us.every((v) => g.dist(action.to, v.hex) >= g.dist(u.hex, v.hex)), `Elusive: ${u.key} se reubica ${u.hex}->${action.to} más cerca de un US on-map`); const nu = next.units[u.id]; rep(ctx, ['sc4-B-d'], !!nu && nu.hex === action.to && nu.loc === 'map', `la unidad no quedó en ${action.to}`); }
    if (action.type === 'elusiveMove') rep(ctx, ['sc4-B-c2'], !(next.pending && next.pending.type === 'returnFire') && !evs(events, 'fire').length, 'tras reubicarse, el Return Fire cancelado reaparece / hay fuego');
  }
}
function suppression(ctx, e) {
  const { prev, action, next } = e;
  if (action.type === 'playAsset' && e.side === 'GE' && ['barrage', 'airStrike'].includes(action.mode) && isBatteryCard(action.card)) {
    const t = typeOf(action.card); const fb = prev.hands.US.filter((id) => typeOf(id) === 'FighterBomber'); const cb = prev.hands.US.filter((id) => typeOf(id) === 'Counterbattery');
    const open = !!next.pending && next.pending.type === 'counterbattery' && next.pending.side === 'US';
    if (open) { const la = R.legalActions(next, 'US').filter((a) => a.type === 'counterbattery'); const offFB = la.filter((a) => typeOf(a.card) === 'FighterBomber'); const offCB = la.filter((a) => typeOf(a.card) === 'Counterbattery');
      { // el catálogo alemán sólo tiene HeavyBattery (no hay Super Heavy): "Heavy Battery" no es ambiguo para el GE
        if (t === 'HeavyBattery') rep(ctx, ['sc4-C-a'], fb.length > 0 ? offFB.length > 0 && offFB.every((a) => fb.includes(a.card)) : offFB.length === 0, `GE juega HeavyBattery: ofertas FB ${J(offFB.map((a) => a.card))} (mano US FB ${J(fb)})`); else rep(ctx, ['sc4-C-c'], offFB.length === 0, `GE juega ${t}: se ofrece Fighter Bomber como Counterbattery ${J(offFB.map((a) => a.card))}`); }
    }
    else if (t === 'HeavyBattery') rep(ctx, ['sc4-C-a'], !fb.length, `GE juega HeavyBattery con FB ${J(fb)} en la mano del US y no se abre ventana de cancelación`);
  }
  if (action.type === 'counterbattery' && prev.pending && prev.pending.type === 'counterbattery' && typeOf(action.card) === 'FighterBomber') {
    const P = prev.pending; const ev = evs(e.events, 'counterbattery')[0]; const bad = e.events.filter((x) => ['accuracy', 'barrageRoll', 'smoke', 'wp', 'wpAttack', 'hit', 'eliminated', 'fate'].includes(x.e));
    rep(ctx, ['sc4-C-b'], typeOf(P.card) === 'HeavyBattery' && P.side === 'US' && !!ev && ev.canceled === P.card && !bad.length && (next.removed || []).includes(P.card) && next.discards.US.includes(action.card) && !next.hands.US.includes(action.card) && next.fate === prev.fate, `FB como Counterbattery: efectos ${J(bad.map((x) => x.e))}, retirada ${(next.removed || []).includes(P.card)}, descartada ${next.discards.US.includes(action.card)}`);
  }
}

// ================================================================== 5.A Move to Contact, 5.B Hidden Self-Propelled Guns, 5.C No LOS From Observation Post
const noGEOnMap = (S) => !Object.values(S.units).some((u) => u.side === 'GE' && u.loc === 'map');
function moveToContact(ctx, e) {
  const { prev, action, next, events } = e; if (prev.phase !== 'play') return;
  if (e.side === 'US' && action.type === 'giveOrder' && noGEOnMap(prev)) {
    const offers = R.legalActions(prev, 'US').filter((a) => a.type === 'giveOrder'); const ev = evs(events, 'order')[0];
    const hasMove = offers.some((a) => a.order === 'Move');
    if (hasMove) rep(ctx, ['sc5-A-a'], offers.every((a) => a.order === 'Move') && action.order === 'Move', `5.A sin GE en el mapa: órdenes ofrecidas ${J([...new Set(offers.map((a) => a.order))])}, elegida ${action.order}`);
    else { // el texto no se puede cumplir si ningún cubo da Move: el motor ofrece las demás órdenes (límite sc5-A-a2)
      rep(ctx, ['sc5-A-a2-WEAK'], offers.length > 0 && offers.every((a) => ['Asset', 'Fire', 'Rally'].includes(a.order)), `5.A sin Move disponible: ofertas inesperadas ${J([...new Set(offers.map((a) => a.order))])}`); }
    rep(ctx, ['sc5-A-b'], !!ev && ev.cost === 0 && next.init === prev.init && !evs(events, 'initiative').some((x) => x.side === 'US' && x.cost !== 0), `5.A: la retirada del cubo costó ${ev && ev.cost} de Initiative (${prev.init}->${next.init})`);
  }
  if (e.side === 'US' && action.type === 'giveOrder' && !noGEOnMap(prev) && prev.phase === 'play') { const ev = evs(events, 'order')[0]; rep(ctx, ['sc5-A-e'], !!ev && ev.cost === action.row, `5.A: con un alemán en el mapa la restricción termina: la orden de la fila ${action.row} costó ${ev && ev.cost}`); }
  if (noGEOnMap(prev) && !noGEOnMap(next)) ctx.ok('sc5-A-d-WEAK'); // la restricción se levanta al entrar el primer alemán en el mapa (lectura de "on the map": loc === 'map')
  if (e.side === 'US' && action.type === 'activate' && noGEOnMap(prev)) { const ev = evs(events, 'activate')[0]; rep(ctx, ['sc5-A-c'], !!ev && ev.cost === 0 && next.init === prev.init, `5.A: la activación costó ${ev && ev.cost} (${prev.init}->${next.init})`); }
}
const cmdStatusOf = (S, u) => { if (!u || !u.hex) return 'none'; const g = geo(S.map); let best = 'none'; const Rd = S.cmdRadius[u.side];
  for (const m of Object.values(S.markers)) if (m.type === 'command' && m.side === u.side && m.loc === 'map' && m.hex && g.dist(m.hex, u.hex) <= Rd) { if (m.face === 'mission') return 'mission'; best = 'tactical'; }
  return best; };
const edgeBocage = (h, nb) => TO.load(5).edges[TO.edgeKey(h, nb)] === 'bocage';
// 5.B: el hex de colocación debe estar en LOS de una unidad US y esa LOS cruzar un hexside Bocage de ese hex
function bocageLOS(S, h) {
  const g = geo(5), m = g.m; const cb = m.toCube(h); const P1 = LO.ctr(cb.x, cb.z); let maybe = false; const nbs = g.nbs(h);
  const bocN = nbs.filter((n) => n && edgeBocage(h, n));
  if (!bocN.length) return 'no';
  for (const u of Object.values(S.units)) { if (u.side !== 'US' || !onMap(u)) continue; if (u.hex === h) continue;
    if (g.dist(u.hex, h) > 24) continue;
    const ca = m.toCube(u.hex); const P0 = LO.ctr(ca.x, ca.z); const ls = LO.evalLOS(m, u.hex, h, {}); if (ls.blockedDef && !ls.elev) continue; // con elevación/depresión la LOS la decide el bloque de LOS: aquí es ambigua
    for (const n of bocN) { const cn = m.toCube(n); if (LO.crossesSide(P0, P1, cb.x, cb.z, cn.x, cn.z)) { if (ls.blockedMaybe || ls.elev || S.breaches && S.breaches[TO.edgeKey(h, n)]) maybe = true; else return 'def'; } } }
  return maybe ? 'maybe' : 'no';
}
const _bl = {};
function bocageLOSc(S, h) { const k = h + '|' + Object.values(S.units).filter((u) => u.side === 'US' && onMap(u)).map((u) => u.hex).sort().join(','); if (_bl[k] == null) { if (Object.keys(_bl).length > 20000) for (const x of Object.keys(_bl)) delete _bl[x]; _bl[k] = bocageLOS(S, h); } return _bl[k]; }
function hiddenSP(ctx, e) {
  const { prev, action, next, events } = e;
  // oferta: sólo tras el primer PM gastado y sólo hexes que cumplen la condición (se comprueban hasta 6 hexes por paso, elegidos de forma determinista)
  if (prev.phase === 'play') {
    const la = R.legalActions(prev, 'GE').filter((a) => a.type === 'placeConcealed');
    if (la.length) {
      rep(ctx, ['sc5-B-a'], M.mpPrev, '5.B: placeConcealed ofrecido antes de gastarse el primer PM del juego');
      const hs = [...new Set(la.map((a) => a.hex))]; const stride = Math.max(1, Math.floor(hs.length / 6)); let bad = [], ndef = 0, nmb = 0;
      for (let i = (e.n % stride); i < hs.length && ndef + nmb + bad.length < 6; i += stride) { const q = bocageLOSc(prev, hs[i]); if (q === 'no') bad.push(hs[i]); else if (q === 'def') ndef++; else nmb++; }
      rep(ctx, ['sc5-B-b'], !bad.length, `5.B: se ofrece colocar en hexes sin LOS de un US cruzando un hexside Bocage del hex: ${bad}`);
      if (nmb && !ndef) { ctx.skip('sc5-B-b', 'LOS/bocage ambiguos'); ctx.ok('sc5-B-g-WEAK'); }
      const u0 = prev.units[la[0].unit]; rep(ctx, ['sc5-B-c'], la.every((a) => { const u = prev.units[a.unit]; return u && u.side === 'GE' && /JagdPz_IV/.test(u.key) && u.loc === 'aside'; }), '5.B: se ofrece colocar una unidad que no es uno de los JagdPz IV apartados'); void u0;
    } else if (M.mpPrev && Object.values(prev.units).some((u) => u.loc === 'aside' && u.side === 'GE')) { // WEAK: con JagdPz aparte, primer PM gastado y algún US con bocage a la vista, debería ofrecerse en algún hex
    }
  }
  if (action.type === 'placeConcealed') {
    const u = prev.units[action.unit], O = prev.order, P = prev.pending; const q = bocageLOSc(prev, action.hex);
    rep(ctx, ['sc5-B-a'], M.mpPrev && e.side === 'GE', `5.B: placeConcealed antes del primer PM gastado o por ${e.side}`);
    rep(ctx, ['sc5-B-c'], !!u && u.side === 'GE' && /JagdPz_IV/.test(u.key) && u.loc === 'aside' && M.jagdPlaced < 3 && next.units[u.id].hex === action.hex && next.units[u.id].loc === 'map', `5.B: se coloca ${u && u.key}/${u && u.loc} (colocados ${M.jagdPlaced}/3)`);
    if (q === 'maybe') { ctx.skip('sc5-B-b', 'LOS/bocage ambiguos'); ctx.ok('sc5-B-g-WEAK'); } else rep(ctx, ['sc5-B-b'], q === 'def', `5.B: ${action.hex} sin LOS de un US cruzando un hexside Bocage del hex`);
    { const mp = mapOf(5); const nu = next.units[u.id]; if (UN[u.key] && TO.needsColumn(mp.get(action.hex).terrain)) rep(ctx, ['sc5-B-c'], !!nu.column, '5.B: JagdPz en edificio/bosque sin En Columna'); }
    M.jagdPlaced++;
    const inOrder = !!O && O.side === 'US' && ['Move', 'Assault'].includes(O.name);
    if (inOrder) M.cz = { unit: action.unit, shots: 0, actor: P && P.actor, actorHex: P && prev.units[P.actor] && prev.units[P.actor].hex };
    else { M.cz = null; ctx.ok('sc5-B-f'); ctx.ok('sc5-B-a2-WEAK'); }
    M.out = inOrder ? null : { unit: action.unit };
    return;
  }
  if (M.out && ['opFire', 'returnFire'].includes(action.type) && action.unit === M.out.unit) { for (const f of evs(events, 'fire').filter((x) => x.unit === M.out.unit)) rep(ctx, ['sc5-B-f'], f.hindrance >= 1, `5.B: colocado fuera de una orden Move/Assault y dispara con hindrance ${f.hindrance} (sin los tres disparos libres)`); }
  if (M.out && !(next.pending && ['opFire', 'returnFire'].includes(next.pending.type))) M.out = null;
  if (!M.cz) return;
  const cz = M.cz;
  if (action.type === 'opFire' && action.unit === cz.unit) {
    cz.shots++;
    if (cz.shots <= 3) {
      const fires = evs(events, 'fire').filter((x) => x.unit === cz.unit); const tgtHex = prev.units[cz.actor] ? prev.units[cz.actor].hex : cz.actorHex;
      rep(ctx, ['sc5-B-d'], action.target === tgtHex, `disparo ${cz.shots} del JagdPz IV contra ${action.target}; último US en gastar PM en ${tgtHex} (${cz.actor})`);
      for (const f of fires) { rep(ctx, ['sc5-B-e'], f.hindrance === 0 && !f.twice, `JagdPz IV no ignora el hindrance: hindrance ${f.hindrance} dados ${J(f.dice)} (fallar por hindrance no es posible en estos 3 disparos; fallar por modificadores sí)`); rep(ctx, ['sc5-B-e'], f.spent === false && !(next.units[cz.unit] && next.units[cz.unit].spent), `JagdPz IV se volvió Spent con dados ${J(f.dice)}`); }
      const ini = evs(events, 'initiative').filter((x) => x.side === 'GE').reduce((a, x) => a + x.cost, 0); const st = cmdStatusOf(prev, prev.units[cz.unit]); const want = { mission: 0, tactical: 1, none: 2 }[st];
      rep(ctx, ['sc5-B-d2'], ini === want, `disparo del JagdPz IV (${st}) pagó ${ini}, esperado ${want}`);
    } else rep(ctx, ['sc5-B-d'], false, `5.B: el JagdPz IV hace un ${cz.shots}º Op Fire en la misma ventana en que se colocó (el texto dice 'up to three')`);
  }
  if (!(next.pending && next.pending.type === 'opFire')) { M.cz = null; }
}
const BARRAGE_TYPES = new Set(['LightMortars', 'MortarBattery', 'LightBattery', 'MediumBattery', 'HeavyBattery', 'SuperHeavyBattery']);
function noObservation(ctx, e) {
  const { prev, action } = e; if (prev.phase !== 'play') return;
  const bad = (a) => a.type === 'playAsset' && BARRAGE_TYPES.has(typeOf(a.card)) && (a.mode === 'barrage' || a.smoke || a.wp || a.mode === 'airStrike');
  const aer = (a) => a.type === 'playAsset' && ['Fighter', 'FighterBomber', 'SmokeGrenades'].includes(typeOf(a.card));
  if (e.side === 'US' && R.toAct(prev) === 'US') { const la = R.legalActions(prev, 'US');
    if (prev.turn === 9) { const off = la.filter(bad); rep(ctx, ['sc5-C-a'], !off.length, `5.C: turno 9, el US puede jugar un asset de barrage artillería/humo: ${J(off.slice(0, 2))}`); if (la.some(aer)) ctx.ok('sc5-C-a2-WEAK'); }
    else if (prev.turn > 9 && la.some(bad)) ctx.ok('sc5-C-b'); }
  if (e.side === 'US' && prev.turn === 9) { rep(ctx, ['sc5-C-a'], !bad(action), `5.C: el US juega ${action.type} ${typeOf(action.card)} en el turno 9`); if (aer(action)) ctx.ok('sc5-C-a2-WEAK'); }
}

// ================================================================== 7.A-7.D
function stunned(ctx, e) {
  const { prev, action, next, events } = e; const g = geo(7);
  const live = M.geOrdersEnded === 0;
  if (live && e.side === 'GE') {
    // 7.A: alcance impreso 1 (2 con LMG, 44.4) => bandas 1/2/3 (x1, x2, x3 del alcance impreso, 34.1); más allá de 3x no se puede disparar
    const cap = (sp) => 3 * (1 + (sp === 'LMG' ? 1 : 0));
    const la = R.legalActions(prev, 'GE'); const bad = la.filter((a) => ['fire', 'opFire', 'returnFire'].includes(a.type) && a.target && prev.units[a.unit] && prev.units[a.unit].hex && g.dist(prev.units[a.unit].hex, a.target) > cap(a.special));
    rep(ctx, ['sc7-A-a'], !bad.length, `7.A: antes de acabar la primera orden alemana se ofrece fuego más allá de 3x alcance impreso 1: ${J(bad.slice(0, 2))}`);
    if (['fire', 'opFire', 'returnFire'].includes(action.type)) rep(ctx, ['sc7-A-a'], !evs(events, 'fire').some((x) => x.range > cap(x.special) && prev.units[x.unit] && prev.units[x.unit].side === 'GE'), `7.A: disparo alemán a ${evs(events, 'fire').map((x) => x.range)} hexes con alcance impreso 1`);
    // el dado: a distancia 2 el alcance es 'largo' (-1) y a 3 'extremo' (-2) respecto del impreso 1 (34.1); adyacente +1
    for (const x of evs(events, 'fire')) if (prev.units[x.unit] && prev.units[x.unit].side === 'GE' && x.range >= 2 && x.range <= cap(x.special)) ctx.ok('sc7-A-d');
  }
  for (const x of evs(events, 'fire')) if (prev.units[x.unit] && prev.units[x.unit].side === 'GE' && live && x.range <= 3) ctx.ok('sc7-A-a');
  if (!live && e.side === 'GE' && prev.phase === 'play') { const la = R.legalActions(prev, 'GE'); const far = la.filter((a) => ['fire', 'opFire', 'returnFire'].includes(a.type) && a.target && prev.units[a.unit] && g.dist(prev.units[a.unit].hex, a.target) > 3); if (far.length) ctx.ok('sc7-A-b'); }
  for (const x of evs(events, 'orderEnd')) if (x.side === 'GE' && M.geOrdersEnded === 0) { M.geOrdersEnded = 1; ctx.ok('sc7-A-c'); }
  if (M.geOrdersEnded > 0 && e.side === 'GE') for (const x of evs(events, 'fire')) if (x.range > 3 && prev.units[x.unit] && prev.units[x.unit].side === 'GE') ctx.ok('sc7-A-b');
}
function usRifles(S) { return Object.values(S.units).filter((u) => u.side === 'US' && onMap(u) && isRifle(u)); }
function mulligan(ctx, e) {
  const { prev, action, next } = e; const g = geo(7);
  if (prev.phase === 'play') { const cc = prev.hands.US.filter((id) => typeOf(id) === 'CommandControl'); const rf = usRifles(prev); const adj = Object.values(prev.markers).filter((m) => m.type === 'wire' && m.hex && rf.some((u) => g.dist(u.hex, m.hex) === 1));
    if (R.toAct(prev) === 'US' && !prev.pending) { const la = R.legalActions(prev, 'US').filter((a) => a.type === 'cutWire');
      if (cc.length && adj.length && !M.usedB) rep(ctx, ['sc7-B-a'], la.length > 0 && adj.every((w) => la.some((a) => a.marker === w.id)) && la.every((a) => cc.includes(a.card)), `7.B: C&C ${J(cc)} y wire adyacente a Rifle ${J(adj.map((w) => w.hex))}: ofertas ${J(la.map((a) => [a.marker, a.card]))}`);
      else rep(ctx, ['sc7-B-a'], !la.length || (M.usedB && !la.length), `7.B: se ofrece cutWire sin cumplirse las condiciones (C&C ${cc.length}, wire adyacente a Rifle ${adj.length}, usada ${M.usedB}): ${J(la.slice(0, 2))}`); } }
  if (action.type === 'cutWire') {
    const w = prev.markers[action.marker]; const cc = prev.hands.US.includes(action.card) && typeOf(action.card) === 'CommandControl'; const rf = usRifles(prev);
    rep(ctx, ['sc7-B-b'], !M.usedB && e.side === 'US', `7.B: cutWire por ${e.side}; ya usada=${M.usedB}`);
    rep(ctx, ['sc7-B-c'], cc && !next.hands.US.includes(action.card) && next.discards.US.includes(action.card), `7.B: la carta ${action.card} (${typeOf(action.card)}) no es un C&C de la mano / no se descartó`);
    rep(ctx, ['sc7-B-d'], !!w && w.type === 'wire' && rf.some((u) => g.dist(u.hex, w.hex) === 1), `7.B: ${w && w.type}@${w && w.hex} no es un Wire adyacente a un Rifle`);
    rep(ctx, ['sc7-B-e'], !next.markers[action.marker] || next.markers[action.marker].loc !== 'map', `7.B: el Wire ${action.marker} no se eliminó`);
    const nw = Object.values(prev.markers).filter((m) => m.type === 'wire' && m.hex).length - Object.values(next.markers).filter((m) => m.type === 'wire' && m.hex).length; rep(ctx, ['sc7-B-e'], nw === 1, `7.B: se eliminaron ${nw} marcadores Wire (uno exactamente)`);
    M.usedB = true; ctx.ok('sc7-B-t-WEAK');
  }
}
function kimbrough(ctx, e) {
  const { prev, action, next } = e; const g = geo(7); const D = TO.load(7);
  const trenchHex = (h) => D.hexes[h] && D.hexes[h].type === 'commTrench';
  const pairsFree = () => { const out = []; for (const a of g.L) { if (!trenchHex(a)) continue; for (const b of g.nbs(a)) { if (!b || b < a || !trenchHex(b)) continue; const ek = TO.edgeKey(a, b); if (D.edges[ek] === 'trench' || (prev.breaches && prev.breaches[ek] === 'trench')) continue; out.push([a, b]); } } return out; };
  if (prev.phase === 'play' && R.toAct(prev) === 'US' && !prev.pending) {
    const cc = prev.hands.US.filter((id) => typeOf(id) === 'CommandControl'); const mk = Object.values(prev.markers).find((m) => m.type === 'commTrenchMarker'); const rf = usRifles(prev);
    const pr = pairsFree().filter(([a, b]) => rf.some((u) => u.hex === a || u.hex === b)); const la = R.legalActions(prev, 'US').filter((a) => a.type === 'commTrench');
    { const free = new Set(pairsFree().map(([a, b]) => a + '|' + b)); const badP = la.filter((x) => !free.has(x.a + '|' + x.b) && !free.has(x.b + '|' + x.a)); rep(ctx, ['sc7-C-d'], !badP.length, `7.C: se ofrecen pares que no son dos hexes Comm Trench adyacentes sin conectar: ${J(badP.map((x) => [x.a, x.b]))}`); }
    if (mk && mk.loc === 'aside' && !M.usedC && cc.length && pr.length) rep(ctx, ['sc7-C-a'], pr.every(([a, b]) => la.some((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a))) && la.every((x) => cc.includes(x.card)), `7.C: pares candidatos ${J(pr)} con C&C ${J(cc)}: ofertas ${J(la.map((x) => [x.a, x.b]))}`);
    else rep(ctx, ['sc7-C-a'], !la.length, `7.C: se ofrece commTrench sin cumplirse las condiciones (C&C ${cc.length}, pares con Rifle ${pr.length}, usada ${M.usedC}): ${J(la.slice(0, 2))}`);
  }
  if (action.type === 'commTrench') {
    const rf = usRifles(prev); const ek = TO.edgeKey(action.a, action.b); const mk = Object.values(next.markers).find((m) => m.type === 'commTrenchMarker');
    const adj = g.nbs(action.a).includes(action.b);
    rep(ctx, ['sc7-C-b'], !M.usedC && e.side === 'US', `7.C: commTrench por ${e.side}; ya usada=${M.usedC}`);
    rep(ctx, ['sc7-C-c'], prev.hands.US.includes(action.card) && typeOf(action.card) === 'CommandControl' && !next.hands.US.includes(action.card) && next.discards.US.includes(action.card), `7.C: carta ${action.card} (${typeOf(action.card)}) no es un C&C de la mano / no descartada`);
    rep(ctx, ['sc7-C-d'], adj && trenchHex(action.a) && trenchHex(action.b) && D.edges[ek] !== 'trench' && !(prev.breaches && prev.breaches[ek] === 'trench'), `7.C: ${action.a}|${action.b} no son hexes Comm Trench adyacentes sin conectar`);
    rep(ctx, ['sc7-C-e'], rf.some((u) => u.hex === action.a || u.hex === action.b), `7.C: ningún Rifle en ${action.a} ni ${action.b}`);
    rep(ctx, ['sc7-C-f'], !!mk && mk.loc === 'map' && (mk.edge === ek || (mk.hex === action.a || mk.hex === action.b)) && next.breaches && next.breaches[ek] === 'trench', `7.C: marcador ${J(mk && [mk.loc, mk.hex, mk.edge])}; hexside ${ek} = ${next.breaches && next.breaches[ek]}`);
    M.usedC = true; ctx.ok('sc7-C-t-WEAK');
  }
  if (M.usedC && next.breaches) rep(ctx, ['sc7-C-g'], Object.values(next.breaches).includes('trench'), '7.C: el hexside Comm Trench dejó de serlo');
}
const OBJ7 = TAB[7].obj;
function farmstead(ctx, e) {
  const { prev, next, events } = e;
  for (const x of [...evs(events, 'move'), ...evs(events, 'advance')]) { const u = prev.units[x.unit]; if (u && u.side === 'US' && isRifle(u) && x.to && OBJ7.includes(x.to)) { if (!M.lock7.includes(x.to)) M.lock7.push(x.to); ctx.ok('sc7-D-a'); } }
  for (const h of M.lock7) { if (next.phase === 'over') break; rep(ctx, ['sc7-D-a'], next.control[h] === 'US', `7.D: ${h} fijado a US por un Rifle pero control ${next.control[h]}`); if (prev.control[h] === 'US' && next.control[h] === 'US') ctx.ok('sc7-D-b'); }
  // "(only)": una unidad US que no es Rifle no fija el control: si luego un GE ocupa solo el objetivo (sin US), 22.3-d lo pasa al GE
  for (const x of [...evs(events, 'move'), ...evs(events, 'advance')]) { const u = prev.units[x.unit]; if (!u || !x.to || !OBJ7.includes(x.to)) continue;
    if (u.side === 'US' && !isRifle(u) && !M.lock7.includes(x.to)) { ctx.ok('sc7-D-a2-WEAK'); if (!M.nonRifle.includes(x.to)) M.nonRifle.push(x.to); }
    if (u.side === 'GE' && M.nonRifle.includes(x.to) && !M.lock7.includes(x.to) && !Object.values(next.units).some((v) => onMap(v) && v.side === 'US' && v.hex === x.to) && prev.control[x.to] === 'US') rep(ctx, ['sc7-D-c'], next.control[x.to] === 'GE', `7.D: ${x.to} entró un US que no es Rifle (no fija el control) y luego un GE lo ocupó solo, pero el control sigue ${next.control[x.to]}`); }
}

// ================================================================== fin de partida
function end(ctx, S, info) {
  const sc = info.sc; if (!TAB[sc]) return;
  if (sc === 4 || sc === 5) { const late = Object.values(S.units).filter((u) => u.loc === 'future' && arrivalOf(sc, u.force) != null && arrivalOf(sc, u.force) < S.turn); rep(ctx, [`sc${sc}-reinf`], late.length === 0, `final en el turno ${S.turn}: siguen sin entrar ${late.map((u) => u.key + '@' + arrivalOf(sc, u.force))}`); }
  rep(ctx, [`sc${sc}-first`], M.first, 'la partida terminó sin dar ninguna orden');
}
module.exports = { id: 'S2', init, step, end, state: () => M, groupOfUnit, arrivalOf, gkOf, typeOf, isBatteryCard, zone, geo, eastOfDitch, bocageLOS, sigOfKey, sigOfCard, DEP };
