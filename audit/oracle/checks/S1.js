'use strict';
// Oráculo independiente — bloque S1: scenarios.txt 1-1250 (SCENARIO SETUP 60.x; escenarios 0, 1, 2 y cajas de reglas/despliegue del 3). Cláusulas: clauses/S1.md (fuente S1.src.js).
// Todo lo esperado se deriva del TEXTO y de las páginas rasterizadas del PDF de escenarios (tablas propias en ../lib/s1_tables.js). Del motor SÓLO se observa: R.legalActions/R.apply, estado
// (S.units/markers/hands/decks/matrix/placement/pending...), eventos del log, geometría de mapas (HX.loadMap, sólo etiquetas/cubo/posición), terreno (data/terrain vía lib/terrain_oracle),
// units.json (stats = ENTRADA) y data/scenarios/*.json (SÓLO el mapa fuerza -> turno de llegada, que es lo que se está verificando contra la tabla propia). NO se importa engine/zones.js, scen.js ni state.js.
const R = require('../../../engine/rules');
const HX = require('../../../engine/hex');
const UN = require('../../../engine/units.json');
const CARDS = require('../../../engine/assets').ASSETS;   // catálogo id -> nacionalidad (entrada, igual que P3)
const fs = require('fs'), path = require('path');
const TO = require('../lib/terrain_oracle'), LO = require('../lib/los_oracle');
const { TAB, NORTH_RIGHT, ENTRY } = require('../lib/s1_tables');

const evs = (events, t) => events.filter((e) => e.e === t);
let BAD = 0;   // violaciones de la partida en curso (para los IDs resumen que agrupan otros checks)
const rep = (ctx, ids, good, msg) => { const a = [].concat(ids); if (good) a.forEach((i) => ctx.ok(i)); else { BAD++; ctx.viol(a[0], msg + (a.length > 1 ? ' [' + a.slice(1).join(',') + ']' : '')); } };
const oth = (s) => (s === 'US' ? 'GE' : 'US');
const SIDES = ['US', 'GE'];
const _maps = {}; const mapOf = (n) => _maps[n] || (_maps[n] = HX.loadMap(n));
const _scn = {}; const scnOf = (n) => _scn[n] || (_scn[n] = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../data/scenarios/s' + n + '.json'), 'utf8')));
const holderOf = (S) => (S.init > 0 ? 'US' : S.init < 0 ? 'GE' : S.fate);   // 20: pawn a su lado de "0"; en "0" lo tiene quien posee Fate
const onMap = (u) => u && u.loc === 'map' && !!u.hex;
const rowId = (sc, gi, ri) => `sc${sc}.F${gi + 1}.${ri}`;
const J = (x) => JSON.stringify(x);

// ================================================================== geometría propia (bordes con la brújula impresa; distancia en cubos)
const DIRS = [[1, -1, 0], [1, 0, -1], [0, 1, -1], [-1, 1, 0], [-1, 0, 1], [0, -1, 1]];
const _geo = {};
function geo(n) {
  if (_geo[n]) return _geo[n];
  const m = mapOf(n), L = m.labels, idx = {};
  for (const l of L) { const c = m.toCube(l); idx[c.x + ',' + c.z] = l; }
  const nbs = (l) => { const c = m.toCube(l); return DIRS.map((d) => idx[(c.x + d[0]) + ',' + (c.z + d[2])] || null); };
  const any = new Set(L.filter((l) => nbs(l).some((x) => !x)));                       // "a lo largo de un borde del mapa": le falta algún vecino
  const rows = {}; for (const l of L) { const k = Math.round(m.get(l).y); (rows[k] = rows[k] || []).push(l); }
  const ys = Object.keys(rows).map(Number), top = Math.min(...ys), bot = Math.max(...ys);
  const imgTop = new Set(rows[top]), imgBot = new Set(rows[bot]), imgL = new Set(), imgR = new Set();
  for (const k of Object.keys(rows)) { const xs = rows[k].map((l) => m.get(l).x), mn = Math.min(...xs), mx = Math.max(...xs); for (const l of rows[k]) { if (m.get(l).x === mn) imgL.add(l); if (m.get(l).x === mx) imgR.add(l); } }
  // brújula impresa: mapas 0,1,3 con el Norte a la derecha (W=arriba de la imagen, E=abajo, N=derecha, S=izquierda); mapa 2 con el Norte arriba
  const e = NORTH_RIGHT[n] ? { N: imgR, E: imgBot, S: imgL, W: imgTop } : { N: imgTop, S: imgBot, W: imgL, E: imgR };
  const dist = (a, b) => { const ca = m.toCube(a), cb = m.toCube(b); return Math.max(Math.abs(ca.x - cb.x), Math.abs(ca.y - cb.y), Math.abs(ca.z - cb.z)); };
  return (_geo[n] = { m, L, any, e, dist });
}
const setOf = (a) => new Set(a);
const _zc = {};
// zona de despliegue (hexes seguros 'def' y dudosos 'maybe') de cada clave de la tabla
function zone(n, key, S) {
  const g = geo(n), T = TAB[n];
  const ck = n + ':' + key; if (key !== 'cover1' && _zc[ck]) return _zc[ck];
  let def = null, maybe = new Set();
  switch (key) {
    case 'roadM8R8': def = setOf(['M8', 'N8', 'O8', 'P8', 'Q8', 'R8'].filter((l) => g.L.includes(l))); break;
    case 'edgeE': def = g.e.E; break;
    case 'edgeN': def = g.e.N; break;
    case 'edgeS': def = g.e.S; break;
    case 'within5': def = setOf(g.L.filter((l) => !g.any.has(l) && T.obj.some((o) => g.dist(l, o) <= 5))); break;
    case 'three': def = setOf([...g.e.W, ...g.e.S, ...g.e.E]); break;
    case 'notEdge': def = setOf(g.L.filter((l) => !g.any.has(l))); break;
    case 'entryA': def = setOf(ENTRY.A); break;
    case 'entryB': def = setOf(ENTRY.B); break;
    case 'entryAny': def = setOf([...ENTRY.A, ...ENTRY.B]); break;
    case 'roadW': def = setOf([...g.e.W].filter((l) => g.m.get(l).terrain.road)); break;
    case 'cover1': { // 916th: cover > 0, o cover 0 sin LOS de ninguna unidad US ya colocada
      const us = Object.values(S.units).filter((u) => u.side === 'US' && onMap(u)).map((u) => u.hex).sort(); const kk = us.join(',');
      if (_zc.cover1 && _zc.cover1.k === kk) return _zc.cover1.z;
      def = new Set(); maybe = new Set();
      for (const l of g.L) {
        const st = TO.stats(g.m.get(l).terrain); if (st.cover > 0) { def.add(l); continue; }
        let seen = false, doubt = false;
        for (const h of setOf(us)) { if (h === l) { seen = true; break; } const e = LO.evalLOS(g.m, h, l, {}); if (!e.blockedDef && !e.blockedMaybe) { seen = true; break; } if (!e.blockedDef) doubt = true; }
        if (seen) continue; (doubt ? maybe : def).add(l);
      }
      const z = { def, maybe }; _zc.cover1 = { k: kk, z }; return z;
    }
    default: return null;
  }
  return (_zc[ck] = { def, maybe });
}
const DEPID = { 1: { 'US:null': 'sc1-dep-a', 'GE:null': 'sc1-dep-b', 'US:13': 'sc1-dep-d', 'US:14': 'sc1-dep-e' }, 2: { 'US:null': 'sc2-dep-a', 'GE:null': 'sc2-dep-b2', 'US:7': 'sc2-dep-c', 'GE:8': 'sc2-dep-d' },
  3: { 'GE:null': 'sc3-dep-a', 'US:null': 'sc3-dep-b', 'US:10': 'sc3-dep-c', 'US:11': 'sc3-dep-d', 'GE:11': 'sc3-dep-e' } };
// grupo de la tabla al que corresponde una colocación: las del setup son del grupo S del bando (salvo el cañón aparte); las de refuerzos, del grupo con ese turno
function groupOf(sc, side, why, turn) {
  const T = TAB[sc]; if (!T) return null;
  return T.groups.find((g) => g.side === side && g.zone !== 'aside' && (why === 'setup' ? g.circ == null : g.circ === turn)) || null;
}
const ZNAME = (g) => g.side + ':' + g.circ;

// ================================================================== firmas de unidad (nombre + stats del frente) para el multiconjunto de las cajas Forces
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const arr = (v) => (v == null ? '' : Array.isArray(v) ? v.join('/') : String(v));
const sigOfCard = (c) => `${norm(c.name)}|ap${arr(c.ap)}|he${arr(c.he)}|r${c.rof}|ar${arr(c.ar)}|mo${arr(c.mo)}`;
function sigOfKey(key) { const d = UN[key]; if (!d) return '?' + key; const f = d.front; return `${norm(key.replace(/^(US|GE)_/, '').replace(/_PL$/, ''))}|ap${arr(f.ap)}|he${arr(f.he)}|r${f.rof}|ar${arr(f.armor)}|mo${arr(f.morale)}`; }
// el nombre del motor puede ser prefijo del impreso (Stug III vs "StuG III G"): se compara por el resto + prefijo del nombre
const sigEq = (a, b) => { const [na, ...ra] = a.split('|'), [nb, ...rb] = b.split('|'); return ra.join('|') === rb.join('|') && (na.startsWith(nb) || nb.startsWith(na)); };
const arrivalOf = (sc, force) => { const f = scnOf(sc).forces[force]; return !f ? null : f.start === false ? f.arrivalTurn : null; };

// ================================================================== memoria global (entre partidas) y por partida
const G = { cubesBySeed: {}, hidden: 0 };
let M = null;
const reset = (sc) => { M = { sc, first: false, geOrders: 0, setupCap: { US: 0, GE: 0 }, setupUsed: { US: 0, GE: 0 }, cz: null, cmdStart: { US: 0, GE: 0 }, hiddenSeen: false, concl: null }; };
reset(-1);

// ================================================================== init (SETUP)
function init(ctx, S, info) {
  reset(info.sc); BAD = 0; const sc = info.sc; const T = TAB[sc];
  // ---- invariantes genéricos de 60.x (los 14 escenarios)
  { const cup = Object.values(S.cup).reduce((a, b) => a + b, 0); rep(ctx, '60.23-a-WEAK', cup >= 78 && cup <= 80 && Object.keys(S.cup).length === 15, `cup inicial: ${cup} marcadores en ${Object.keys(S.cup).length} tipos (esperado 78..80 en 15 tipos conocidos)`); }
  { let n = 0; for (let i = 1; i <= 10; i++) n += S.matrix[i] || 0; rep(ctx, ['60.35-a'], n === 10 && S.matrix[0] === 0, `cubos en la Matrix: ${n}`); }
  if (!T) return;
  const scn = scnOf(sc);
  rep(ctx, ['60.21-a', `sc${sc}-map`], S.map === T.map && scn.map === T.map, `mapa ${S.map} vs ${T.map}`);
  rep(ctx, ['60.31-a', `sc${sc}-turn`], S.turn === T.turn && S.suddenDeath === T.sd, `turno ${S.turn}/${S.suddenDeath} vs ${T.turn}/${T.sd}`);
  rep(ctx, ['60.32-a', `sc${sc}-sniper`], S.sniper === T.sniper, `Sniper ${S.sniper} vs ${T.sniper}`);
  { const exp = T.init.side === 'US' ? T.init.pos : -T.init.pos; rep(ctx, ['60.33-a', '60.33-b', `sc${sc}-init`], S.init === exp && holderOf(S) === T.init.side, `Initiative ${S.init} vs ${exp}`); }
  if (T.vp === 'NA') rep(ctx, ['60.34-a', `sc${sc}-vp`], S.vpOn === false && S.vp === 0, `VP "NA": vpOn=${S.vpOn} vp=${S.vp}`);
  else rep(ctx, ['60.34-a', '60.34-b', `sc${sc}-vp`], S.vpOn === true && S.vp === T.vp, `VP marker: vpOn=${S.vpOn} vp=${S.vp} vs ${T.vp}`);
  // ---- cubos: los fijos en su caja; las R en cualquier caja 1..10
  { const fixed = T.cubes.filter((c) => c !== 'R'), nR = T.cubes.length - fixed.length; const rest = S.matrix.slice(); let good = true;
    for (const c of fixed) { if ((rest[c] || 0) <= 0) good = false; else rest[c]--; }
    const left = rest.slice(1).reduce((a, b) => a + b, 0);
    rep(ctx, ['60.35-a', `sc${sc}-cubes`], good && left === nR && rest[0] === 0 && rest.slice(1).every((x) => x >= 0), `cubos ${J(S.matrix)} vs fijos ${J(fixed)} + ${nR} R`);
    if (nR) { rep(ctx, ['60.35-b'], good && rest.slice(1).every((x) => Number.isInteger(x) && x >= 0), 'cubo R fuera de rango'); const seq = []; for (let i = 1; i <= 10; i++) for (let k = 0; k < (rest[i] || 0); k++) seq.push(i); if (good && G.cubesBySeed[info.seed] == null) G.cubesBySeed[info.seed] = seq; else if (good && seq.length > G.cubesBySeed[info.seed].length) G.cubesBySeed[info.seed] = seq; } }
  rep(ctx, ['60.36-a', `sc${sc}-cmd`], S.cmdRadius.US === T.cmd.US && S.cmdRadius.GE === T.cmd.GE, `Command Radius ${J(S.cmdRadius)} vs ${J(T.cmd)}`);
  rep(ctx, ['60.37-a', `sc${sc}-air`], S.air === T.air, `Air Support ${S.air} vs ${T.air}`);
  rep(ctx, ['60.39-a', `sc${sc}-fate`], S.fate === T.fate, `Fate ${S.fate} vs ${T.fate}`);
  // ---- cartas
  for (const s of SIDES) {
    const spec = T.hands[s], hand = S.hands[s], deck = S.decks[s], all = hand.concat(deck, S.discards[s], S.removed.filter((id) => CARDS[id] && CARDS[id].side === s));
    const nation = Object.values(CARDS).filter((c) => c.side === s).map((c) => c.id);
    const listedOk = spec.cards.every((id) => hand.includes(id));
    const extra = hand.filter((id) => !spec.cards.includes(id));
    rep(ctx, ['60.38-a', `sc${sc}-assets`], listedOk && new Set(hand).size === hand.length, `${s}: mano ${J(hand)} sin las cartas listadas ${J(spec.cards)}`);
    rep(ctx, ['60.38-c', `sc${sc}-assets`], extra.length === spec.rnd && extra.every((id) => CARDS[id] && CARDS[id].side === s && !spec.cards.includes(id)), `${s}: ${extra.length} cartas aleatorias ${J(extra)} vs ${spec.rnd} de la propia nacionalidad`);
    rep(ctx, ['60.38-b'], all.length === nation.length && new Set(all).size === all.length && all.every((id) => nation.includes(id)) && deck.length === nation.length - hand.length, `${s}: mano+mazo ${all.length} vs nacionalidad ${nation.length}; mazo ${deck.length}`);
    if (s === 'GE' && spec.ruleB) { // 2.B Hammering the Hill
      const pool = [38, 39, 40, 41, 42, 43, 44, 45];
      rep(ctx, ['sc2-B-a', 'sc2-B-b', 'sc2-assets'], hand.length === 3 && hand.every((id) => pool.includes(id)) && new Set(hand).size === 3, `mano GE ${J(hand)}: no son 3 distintas de 38-45`);
      rep(ctx, ['sc2-B-c'], pool.filter((id) => !hand.includes(id)).every((id) => deck.includes(id)) && deck.length === 20 - 3, `las otras cinco de 38-45 no están en el mazo GE (${J(deck)})`);
    }
    rep(ctx, ['60.38-d-WEAK'], deck.length < 3 || deck.some((v, i) => i && v < deck[i - 1]), `${s}: el mazo sale ordenado ${J(deck)}`);
  }
  if (sc === 0) { const a = CARDS[4], b = CARDS[24], c = CARDS[49]; rep(ctx, 'sc0-assets', !!a && !!b && !!c && /Mortar/.test(a.type) && a.side === 'US' && b.type === 'Bazooka' && b.side === 'US' && c.type === 'Panzerfaust' && c.side === 'GE', 'cartas 4/24/49 no son Light Mortars/Bazooka/Panzerfaust'); }
  // ---- objetivos y control inicial
  { const objS = Object.keys(S.control || {}).filter((h) => S.control[h]);
    const expC = {}; if (typeof T.ctrl0 === 'string') for (const h of T.obj) expC[h] = T.ctrl0; else Object.assign(expC, T.ctrl0);
    const flagged = geo(T.map).L.filter((l) => mapOf(T.map).get(l).terrain.objective);
    rep(ctx, [`sc${sc}-obj`], objS.length === Object.keys(expC).length && Object.keys(expC).every((h) => S.control[h] === expC[h]) && flagged.length === T.obj.length && T.obj.every((h) => flagged.includes(h)), `control inicial ${J(S.control)} vs ${J(expC)}; objetivos marcados ${J(flagged)} vs imagen ${J(T.obj)}`); }
  // ---- cajas Forces
  forcesCheck(ctx, S, sc, T, scn);
  // ---- reglas especiales y marcas
  specials(ctx, S, sc, T, scn);
  // ---- orden de colocación
  { const order = []; for (const g of T.groups) if (g.circ == null && g.zone !== 'aside' && g.zone !== 'fixed' && !order.includes(g.side)) order.push(g.side);
    if (sc === 0) rep(ctx, ['60.5-c', 'sc0-dep-a', 'sc0-dep-b'], S.phase === 'play' && !S.placement, `escenario 0: fase ${S.phase} (todas las posiciones están fijadas)`);
    else rep(ctx, ['60.5-c'], S.phase === 'placement' && S.placement && J(S.placement.order) === J(order) && S.placement.side === order[0] && S.placement.why === 'setup', `orden de colocación ${J(S.placement)} vs ${J(order)}`); }
  rep(ctx, ['60.1-a'], SIDES.every((s) => Object.values(S.units).some((u) => u.side === s) && S.hands[s].length > 0), 'un bando sin unidades o sin mano');
  M.cmdStart = { US: 0, GE: 0 }; for (const g of T.groups) if (g.circ == null) M.cmdStart[g.side] += g.cmd; M.setupCap = { US: M.cmdStart.US, GE: M.cmdStart.GE };
  // 60-a: los pasos 60.2-60.5 de arriba; se da por cumplido al evaluarse sin violaciones (resumen)
  if (sc === 0) vehiclesFacing(ctx, S);
  rep(ctx, ['60-a', '60.3-b', ...(sc === 0 ? ['sc0-sr-a', 'sc0-sr-d', 'sc0-sr-e', 'sc0-sr-f', 'sc0-sr-g', 'sc0-sr-h', 'sc0-sr-i', 'sc0-sr-k'] : [])], BAD === 0, `el montaje del escenario ${sc} tiene ${BAD} incumplimientos de los pasos 60.2-60.5`);
}

function forcesCheck(ctx, S, sc, T, scn) {
  const sigsExp = {}; // `${side}|${gk}|${sig}` -> {n, rows:[ids], hexes:[...]}
  T.groups.forEach((g, gi) => {
    const gk = g.circ == null ? 'S' : String(g.circ);
    (g.rows || []).forEach((r, ri) => { const k = `${g.side}|${gk}|${sigOfCard(r.c)}`; const e = sigsExp[k] = sigsExp[k] || { n: 0, rows: [], hexes: [] }; e.n += r.n; e.rows.push(rowId(sc, gi, ri + 1)); if (r.hexes) e.hexes.push(...r.hexes); });
  });
  const act = {};
  for (const u of Object.values(S.units)) { const f = scn.forces[u.force]; const gk = f && f.start === false ? String(f.arrivalTurn) : 'S'; const sig = sigOfKey(u.key); const k = `${u.side}|${gk}|${sig}`;
    const kk = Object.keys(sigsExp).find((x) => x.split('|')[0] === u.side && x.split('|')[1] === gk && sigEq(x.split('|').slice(2).join('|'), sig)); (act[kk || k] = act[kk || k] || []).push(u); }
  const keys = new Set([...Object.keys(sigsExp), ...Object.keys(act)]);
  for (const k of keys) { const e = sigsExp[k], a = act[k] || [];
    if (!e) { ctx.viol('60.1-b', `unidad(es) fuera de las cajas Forces: ${k} × ${a.length}`); continue; }
    let good = a.length === e.n; let msg = `${k}: ${a.length} unidades vs ${e.n} en la caja`;
    if (good && e.hexes.length) { const got = a.map((u) => (u.loc === 'map' ? u.hex : '-')).sort(), want = e.hexes.slice().sort(); good = J(got) === J(want); msg = `${k}: hexes ${J(got)} vs ${J(want)}`; }
    rep(ctx, ['60.1-b', '60.1-c', ...(e.hexes.length ? ['60.1-d'] : []), ...e.rows], good, msg); }
  // Command, Sighting y fuertes por (bando, turno de llegada)
  T.groups.forEach((g, gi) => {
    const gk = g.circ == null ? 'S' : String(g.circ);
    const inGroup = (m) => { const f = scn.forces[m.force]; return m.side === g.side && (f && f.start === false ? String(f.arrivalTurn) : 'S') === gk; };
    if (g.zone === 'aside') return;
    const mk = Object.values(S.markers);
    // Command: los S empiezan en Available (60.5-d); los circulados en la caja de refuerzos (loc 'future')
    const cmd = mk.filter((m) => m.type === 'command' && inGroup(m)), want = TAB[sc].groups.filter((x) => x.side === g.side && (x.circ == null ? 'S' : String(x.circ)) === gk).reduce((a, x) => a + (x.cmd || 0), 0);
    if (gi === T.groups.findIndex((x) => x.side === g.side && (x.circ == null ? 'S' : String(x.circ)) === gk && x.zone !== 'aside')) {
      const st = g.circ == null ? cmd.filter((m) => m.loc === 'available').length : cmd.filter((m) => m.loc === 'future').length;
      rep(ctx, ['60.1-b', '60.5-d', ...(want ? [`sc${sc}.F${gi + 1}.cmd`] : [])], cmd.length === want && st === want && cmd.every((m) => m.face === 'mission' || m.face == null), `${g.side} ${gk}: ${cmd.length} Command (${st} en su caja inicial) vs ${want}`); }
    if (g.sight) { const sm = mk.filter((m) => m.type === 'sighting' && inGroup(m)); const cnt = {}; for (const m of sm) cnt[m.content] = (cnt[m.content] || 0) + 1;
      const tot = Object.values(g.sight).reduce((a, b) => a + b, 0); let good = sm.length === tot; for (const [c, v] of Object.entries(g.sight)) if ((cnt[c] || 0) !== v) good = false;
      rep(ctx, ['60.1-b', `sc${sc}.F${gi + 1}.sight`, `sc${sc}-A`, '60.52-a'], good, `${g.side} Sighting ${J(cnt)} vs ${J(g.sight)}`); }
    if (g.forts.entrenchments) { const fm = mk.filter((m) => m.type === 'entrenchments' && inGroup(m)); rep(ctx, ['60.1-b', `sc${sc}.F${gi + 1}.fort`], fm.length === g.forts.entrenchments, `${g.side}: ${fm.length} Entrenchments vs ${g.forts.entrenchments}`); }
  });
  // marcadores de más (fuertes/Sighting no listados)
  for (const m of Object.values(S.markers)) if (m.type !== 'command') { const f = scn.forces[m.force]; const gk = f && f.start === false ? String(f.arrivalTurn) : 'S'; const g = T.groups.find((x) => x.side === m.side && (x.circ == null ? 'S' : String(x.circ)) === gk && (m.type === 'sighting' ? x.sight : x.forts && x.forts[m.type]));
    if (!g) ctx.viol('60.1-b', `marcador ajeno ${m.type} del bando ${m.side} grupo ${gk}`); }
  // 60.5-f / 60.1-d: vehículos con hex fijo en edificio/bosque empiezan En Columna
  if (sc === 0) { const mp = mapOf(T.map); let good = true, msg = ''; for (const u of Object.values(S.units)) if (onMap(u) && UN[u.key].kind === 'veh' && TO.needsColumn(mp.get(u.hex).terrain) && !u.column) { good = false; msg += ` ${u.key}@${u.hex}`; } rep(ctx, ['60.5-f'], good, 'vehículo sin Columna al inicio:' + msg); }
}
function vehiclesFacing(ctx, S) {
  const veh = Object.values(S.units).filter((u) => onMap(u) && UN[u.key].kind === 'veh');
  rep(ctx, ['sc0-sr-j'], veh.length > 0 && veh.every((u) => Number.isInteger(u.facing) && u.facing >= 0 && u.facing <= 5), `vehículos sin facing definido: ${veh.filter((u) => !Number.isInteger(u.facing)).map((u) => u.key + '@' + u.hex)}`);
  // sc0-sr-j2-WEAK: el texto no da la orientación; se acepta cualquiera salvo que el rival más cercano quede detrás (fuera de los tres hexsides frontales contiguos al facing)
  let good = true, msg = ''; const g = geo(0); const enemy = (s) => Object.values(S.units).filter((x) => onMap(x) && x.side !== s);
  for (const u of veh) { const en = enemy(u.side).sort((a, b) => g.dist(u.hex, a.hex) - g.dist(u.hex, b.hex))[0]; if (!en) continue; const d = bearing(g.m, u.hex, en.hex); const diff = Math.min((d - u.facing + 6) % 6, (u.facing - d + 6) % 6); if (diff > 1) { good = false; msg += ` ${u.key}@${u.hex} facing ${u.facing} rival ${en.hex} dir ${d}`; } }
  rep(ctx, ['sc0-sr-j2-WEAK'], good, 'vehículo de inicio mirando de espaldas al rival más cercano:' + msg);
}
// dirección (0..5) de a hacia b en la convención de imagen del motor: se deduce del propio mapa (ángulo de los centros en la imagen, 0 = Este, sentido horario), sin usar facingToward
function bearing(m, a, b) { const A = m.get(a), B = m.get(b); const ang = Math.atan2(B.y - A.y, B.x - A.x) * 180 / Math.PI; return ((Math.round(ang / 60) % 6) + 6) % 6; }

function specials(ctx, S, sc, T, scn) {
  const letters = (scn.specialRules || []).map((r) => r.letter).sort();
  const expL = (sc === 0 ? [] : sc === 1 ? ['A', 'B'] : sc === 2 ? ['A', 'B'] : ['A', 'B']);
  rep(ctx, ['60-c'], J(letters) === J(expL), `letras de reglas especiales ${J(letters)} vs ${J(expL)}`);
  if (sc === 0) rep(ctx, ['sc0-sp'], Object.keys(S.special).length === 0, `escenario 0 con reglas especiales activas ${J(S.special)}`);
  if (sc === 1) { const gun = Object.values(S.units).find((u) => /8\.8cm_PaK43/.test(u.key) && u.side === 'GE');
    rep(ctx, ['sc1-dep-c', 'sc1-B-a'], !!gun && gun.loc === 'aside' && !gun.hex && S.concealed.GE.includes(gun.id) && S.special.concealed === true, `PaK 43 ${gun && gun.loc} concealed=${J(S.concealed)} special=${J(S.special)}`); }
  if (sc === 2) rep(ctx, ['sc2-B-d'], S.special.forceAsset && S.special.forceAsset.GE === 3, `Hammering the Hill: forceAsset ${J(S.special.forceAsset)}`);
  if (sc === 3) rep(ctx, ['sc3-B'], S.special.preRegistered === 'GE', 'Pre-Registered Fire sin marca GE');
  void T;
}

// ================================================================== step
function step(ctx, e) {
  const { prev, action, next, events, sc } = e; const T = TAB[sc];
  const side = e.side;
  // ---- genérico (60.34-c): escenarios sin pista VP
  if (T && T.vp === 'NA') rep(ctx, ['60.34-c'], next.vp === 0 && next.vpOn === false && !evs(events, 'vp').length, `escenario "VP NA" pero vp=${next.vp} eventos ${evs(events, 'vp').length}`);
  if (!T) return;
  if (prev.phase === 'placement') placementStep(ctx, e);
  // ---- 60.7-a: la primera orden del juego la da el titular de la Initiative; 2.B: las tres primeras del GE son Asset
  if (action.type === 'giveOrder') {
    if (!M.first) { M.first = true; rep(ctx, ['60.7-a', ...(sc === 0 ? ['sc0-sr-m'] : [])], side === holderOf(prev), `primera orden de ${side}; titular ${holderOf(prev)} (init ${prev.init}, Fate ${prev.fate})`); }
    if (sc === 2 && side === 'GE' && M.geOrders < 3) {
      const offers = R.legalActions(prev, 'GE').filter((a) => a.type === 'giveOrder'); const asset = offers.filter((a) => a.order === 'Asset');
      if (asset.length) { rep(ctx, ['sc2-B-d'], action.order === 'Asset', `orden ${M.geOrders + 1} del GE: ${action.order} en vez de Asset`); rep(ctx, ['sc2-B-d2-WEAK'], offers.every((a) => a.order === 'Asset'), `se ofrecen órdenes no Asset al GE con Asset forzadas: ${J([...new Set(offers.map((a) => a.order))])}`); }
      else ctx.skip('sc2-B-d', 'ninguna orden Asset ofrecida al GE (cubo/mano): no se puede cumplir');
      M.geOrders++;
    }
  }
  if (sc === 1) concealed(ctx, e);
  if (sc <= 3) arrivals(ctx, e);
  if (next.phase !== 'placement' && prev.phase === 'placement') { /* fin de colocación */ }
  for (const x of evs(events, 'placementDone')) placementDone(ctx, e, x);
}

// ================================================================== colocación (60.5-a, 60.5-c, 60.51, 60.52, escenarios)
const PLACEOK = new Set(['deploy', 'placeMarker', 'hide', 'hideFort', 'setupDeploy', 'skipPlacement', 'placeBreach', 'fateReroll', 'faceRevealed', 'revealSighting', 'enterFort', 'fortDone']);
function placementStep(ctx, e) {
  const { prev, action, next, events, sc } = e; const P = prev.placement; if (!P) return; const T = TAB[sc]; const side = P.side;
  const g = groupOf(sc, side, P.why, prev.turn); const gid = g ? DEPID[sc] && DEPID[sc][ZNAME(g)] : null;
  if (!g) { ctx.skip('60.5-a', `colocación de ${side} (${P.why}, turno ${prev.turn}) sin grupo en la tabla`); return; }
  const z = zone(sc, g.zone, prev); const ids = ['60.5-a', ...(gid ? [gid] : [])];
  const inZ = (h) => (z.def.has(h) ? 'def' : z.maybe.has(h) ? 'maybe' : 'no');
  // 60.5-c: el segundo bando no coloca hasta que el primero acaba (la acción sólo la puede dar P.side: se comprueba que el actor es P.side)
  rep(ctx, ['60.5-c'], e.side === side || action.type === 'fateReroll' || action.type === 'revealSighting', `acción de ${e.side} durante la colocación de ${side}`);
  const offered = R.legalActions(prev, side);
  // 60.51-c: nada de muster en la colocación; 60.5-a: nunca skipPlacement en estos escenarios
  rep(ctx, ['60.51-c'], !offered.some((a) => a.type === 'muster') && !offered.some((a) => a.type === 'deployPlatoon'), `acciones de despliegue de campo en la colocación: ${J([...new Set(offered.map((a) => a.type))])}`);
  rep(ctx, ['60.5-a'], !offered.some((a) => a.type === 'skipPlacement') && offered.every((a) => PLACEOK.has(a.type)), `colocación sin hex legal / acciones ajenas: ${J([...new Set(offered.map((a) => a.type))])}`);
  // 60.51-a/b: setupDeploy sólo mientras queden y sólo en el setup
  { const sd = offered.filter((a) => a.type === 'setupDeploy'); const cap = M.setupCap[side], used = M.setupUsed[side];
    rep(ctx, ['60.51-a', '60.51-b'], P.why === 'setup' ? (!sd.length || used < cap) && sd.every((a) => prev.units[a.unit] && UN[prev.units[a.unit].key].size === 'platoon') : !sd.length, `setupDeploy ofrecido con ${used}/${cap} usados (${P.why})`); }
  // ofertas de colocación dentro de la zona (subconjunto) y, para la infantería, todas las libres de la zona (superconjunto)
  const dOff = offered.filter((a) => a.type === 'deploy'), mOff = offered.filter((a) => a.type === 'placeMarker');
  { const bad = [...dOff, ...mOff].filter((a) => inZ(a.hex) === 'no'); rep(ctx, ids, !bad.length, `${side}: ofrece colocar fuera de la zona (${bad.length}), p.ej. ${bad.slice(0, 3).map((a) => (a.unit || a.marker) + '@' + a.hex)}`);
    const pend = Object.values(prev.units).filter((u) => u.side === side && u.loc === 'pending' && ['inf'].includes(UN[u.key].kind));
    if (pend.length && dOff.length) { const offH = new Set(dOff.filter((a) => a.unit === pend[0].id || prev.units[a.unit].key === pend[0].key).map((a) => a.hex)); const occ = new Set(Object.values(prev.units).filter((u) => onMap(u)).map((u) => u.hex).concat(Object.values(prev.markers).filter((m) => m.hex && m.type !== 'command').map((m) => m.hex)));
      const missing = [...z.def].filter((h) => !occ.has(h) && !offH.has(h)); rep(ctx, ['60.5-a-WEAK'], missing.length === 0 || !offH.size, `${side}: infantería sin ofertas en ${missing.length} hexes libres de la zona, p.ej. ${missing.slice(0, 4)} (zona ${g.zone})`); } }
  // la acción elegida
  if (action.type === 'deploy') { const q = inZ(action.hex); if (q === 'maybe') ctx.skip(gid || '60.5-a', 'zona dependiente de LOS indeterminada'); else rep(ctx, ids, q === 'def', `${side} despliega ${prev.units[action.unit].key} en ${action.hex} fuera de ${g.zone}`); }
  if (action.type === 'placeMarker' && prev.markers[action.marker] && prev.markers[action.marker].type !== 'command' && prev.markers[action.marker].type !== 'obstacleBreach') { const q = inZ(action.hex); if (q === 'maybe') ctx.skip(gid || '60.5-a', 'zona dependiente de LOS indeterminada'); else rep(ctx, ids, q === 'def', `${side} coloca ${prev.markers[action.marker].type} en ${action.hex} fuera de ${g.zone}`); }
  if (action.type === 'hide') { const mk = prev.markers[action.marker], u = next.units[action.unit]; rep(ctx, ['60.52-b'], !!mk && mk.side === side && mk.content === 'hidden' && !!u && u.hex === mk.hex && u.hidden === mk.id, `hide ${action.unit} bajo ${action.marker}: ${J(mk && [mk.side, mk.content])} hex ${u && u.hex}`);
    if (u) { const q = inZ(u.hex); if (q === 'no') ctx.viol(gid || '60.5-a', `unidad oculta ${u.key} en ${u.hex} fuera de ${g.zone}`); else ctx.ok(gid || '60.5-a'); } }
  if (action.type === 'setupDeploy') { M.setupUsed[side]++; const sd = evs(events, 'setupDeploy'); const u = prev.units[action.unit];
    rep(ctx, ['60.51-a', '60.51-b'], P.why === 'setup' && M.setupUsed[side] <= M.setupCap[side] && !!u && UN[u.key].size === 'platoon' && sd.length === 1, `setupDeploy nº ${M.setupUsed[side]} (tope ${M.setupCap[side]}, ${P.why}) de ${u && u.key}`); }
  void T; void next;
}

function placementDone(ctx, e, x) {
  const { next, sc } = e; const T = TAB[sc]; const mp = mapOf(T.map);
  // 60.5-f: vehículos en edificio/bosque En Columna; 60.5-e: unidad en fuerte = infantería/cañón y en su hex
  let good = true, msg = '';
  for (const u of Object.values(next.units)) { if (!onMap(u)) continue; const k = UN[u.key].kind; if (k === 'veh' && TO.needsColumn(mp.get(u.hex).terrain) && !u.column) { good = false; msg += ` ${u.key}@${u.hex}`; } }
  rep(ctx, ['60.5-f'], good, 'vehículo sin Columna tras la colocación:' + msg);
  good = true; msg = '';
  for (const u of Object.values(next.units)) if (u.fort) { const f = next.markers[u.fort]; if (!f || f.hex !== u.hex || !['inf', 'gun'].includes(UN[u.key].kind)) { good = false; msg += ` ${u.key}@${u.hex} fort ${u.fort}`; } }
  rep(ctx, ['60.5-e'], good, 'unidad en fuerte incoherente:' + msg);
  // 60.52: ocultas bajo Hidden propios, sin sobrepasar los marcadores
  for (const s of SIDES) { const hid = Object.values(next.units).filter((u) => u.side === s && u.hidden), mks = Object.values(next.markers).filter((m) => m.side === s && m.type === 'sighting' && m.content === 'hidden');
    if (hid.length || mks.length) rep(ctx, ['60.52-a', '60.52-b'], hid.length <= mks.length && hid.every((u) => next.markers[u.hidden] && next.markers[u.hidden].content === 'hidden'), `${s}: ${hid.length} ocultas bajo ${mks.length} Hidden`); }
  // 60.52-b: "kept secret from the opponent until revealed": la vista pública del rival no muestra ni tipo ni hex de las unidades ocultas ni el contenido del Hidden
  { let good = true, msg = ''; for (const u of Object.values(next.units)) if (u.hidden) { const pv = R.publicView(next, oth(u.side)); const pu = pv.units[u.id]; const pm = pv.markers[u.hidden];
      if (pu && (pu.key != null || pu.hex != null)) { good = false; msg += ` ${u.id} visible (${pu.key}@${pu.hex})`; } if (pm && pm.content != null) { good = false; msg += ` marcador ${u.hidden} con contenido ${pm.content}`; } }
    rep(ctx, ['60.52-b'], good, 'unidad oculta visible para el rival:' + msg); }
  // 60.5-e2-WEAK: consistencia del auto-ingreso en fuertes (el motor mete en el fort del hex a la unidad si cabe): nadie queda fuera de un fort de su hex con hueco y ningún fort supera su capacidad
  { let good = true, msg = '';     for (const m of Object.values(next.markers)) if (['entrenchments', 'pillbox', 'bunker'].includes(m.type) && m.hex && m.loc === 'map') { const inside = Object.values(next.units).filter((u) => u.fort === m.id);
      const sq = inside.reduce((a, u) => a + (UN[u.key].size === 'platoon' ? 3 : 1), 0); if (sq > 3) { good = false; msg += ` ${m.type}@${m.hex} con ${sq} escuadras`; } }
    rep(ctx, ['60.5-e2-WEAK'], good, 'fuerte sobrecargado tras la colocación:' + msg); }
  // sc2.B/dep: los tres grupos del 914th (sólo al acabar el despliegue inicial)
  if (x.why === 'setup' && sc === 2) { const g = geo(2); const ge = Object.values(next.units).filter((u) => u.side === 'GE' && onMap(u) && arrivalOf(2, u.force) == null); const W = g.e.W, S2 = g.e.S, E = g.e.E;
    const inAny = ge.every((u) => W.has(u.hex) || S2.has(u.hex) || E.has(u.hex));
    let reps = false; outer: for (const a of ge) if (W.has(a.hex)) for (const b of ge) if (b !== a && S2.has(b.hex)) for (const c of ge) if (c !== a && c !== b && E.has(c.hex)) { reps = true; break outer; }
    rep(ctx, ['sc2-dep-b', 'sc2-dep-b2'], inAny && reps, `914th: ${ge.length} unidades; todas en O/S/E=${inAny}; reparto en 3 grupos no vacíos=${reps}`); }
}

// ================================================================== llegada de refuerzos (60.53-a)
function arrivals(ctx, e) {
  const { prev, next, events, sc } = e; const scn = scnOf(sc);
  let good = true, msg = '';
  for (const u of Object.values(prev.units)) { const n = next.units[u.id]; if (u.loc !== 'future' || !n || n.loc === 'future') continue; const t = arrivalOf(sc, u.force);
    if (evs(events, 'reserves').some((x) => x.unit === u.id)) { ctx.skip('60.53-a', 'evento Reserves (Playbook 50) adelanta la unidad: lo verifica P4'); continue; }
    if (t !== next.turn || !(evs(events, 'reinforcements').length || (next.placement && next.placement.why === 'reinforce'))) { good = false; msg += ` ${u.key}(${u.id}) llegó en el turno ${next.turn}, llegada ${t}`; } }
  for (const m of Object.values(prev.markers)) { const n = next.markers[m.id]; if (m.loc !== 'future' || !n || n.loc === 'future') continue; const t = arrivalOf(sc, m.force); if (t !== next.turn) { good = false; msg += ` marcador ${m.type} ${m.id} llegó en el ${next.turn}, llegada ${t}`; } }
  rep(ctx, ['60.53-a'], good, 'refuerzo antes de su turno:' + msg);
  // al abrirse la colocación de refuerzos, TODAS las unidades/Command del turno entran
  if (next.placement && next.placement.why === 'reinforce' && !(prev.placement && prev.placement.why === 'reinforce')) {
    const due = Object.values(next.units).filter((u) => arrivalOf(sc, u.force) === next.turn && prev.units[u.id] && prev.units[u.id].loc === 'future'); const mk = Object.values(next.markers).filter((m) => m.type === 'command' && arrivalOf(sc, m.force) === next.turn);
    rep(ctx, ['60.53-a', 'sc1-dep-d', 'sc1-dep-e'].filter((id) => !/^sc1-dep/.test(id) || sc === 1), due.every((u) => u.loc === 'pending') && mk.every((m) => m.loc === 'available'), `turno ${next.turn}: refuerzos sin entrar ${due.filter((u) => u.loc !== 'pending').map((u) => u.key)} Command ${mk.filter((m) => m.loc !== 'available').length}`);
    void scn; }
}

// ================================================================== 1.B Concealed Anti-Tank Gun (sc1-B-*)
const isPak = (u) => !!u && /8\.8cm_PaK43/.test(u.key);
function concealed(ctx, e) {
  const { prev, action, next, events } = e;
  if (action.type === 'placeConcealed') {
    const u = prev.units[action.unit], P = prev.pending, O = prev.order; const t = mapOf(1).get(action.hex).terrain.type;
    rep(ctx, ['sc1-B-a'], isPak(u) && u.side === 'GE' && prev.concealed.GE.includes(u.id) && !!O && O.side === 'US' && ['Assault', 'Move'].includes(O.name) && ['building', 'woods'].includes(t), `placeConcealed ${u && u.key} en ${action.hex} (${t}) durante ${O && O.side}/${O && O.name}`);
    M.cz = { unit: action.unit, shots: 0, actor: P && P.actor, actorHex: P && prev.units[P.actor] && prev.units[P.actor].hex };
    return;
  }
  // sc1-B-a2-WEAK: con el cañón aparte y una ventana de Op Fire del GE en orden Move/Assault del US se ofrece placeConcealed en hexes de edificio/bosque
  if (prev.pending && prev.pending.type === 'opFire' && prev.pending.side === 'GE' && prev.order && prev.order.side === 'US' && ['Assault', 'Move'].includes(prev.order.name) && prev.concealed.GE.some((id) => prev.units[id])) {
    const mp = mapOf(1); const offers = R.legalActions(prev, 'GE').filter((a) => a.type === 'placeConcealed'); const offH = new Set(offers.map((a) => a.hex));
    const occ = new Set(Object.values(prev.units).filter((u) => onMap(u) && u.side === 'US').map((u) => u.hex)); const free = mp.labels.filter((l) => ['building', 'woods'].includes(mp.get(l).terrain.type) && !occ.has(l));
    rep(ctx, ['sc1-B-a2-WEAK'], offers.length > 0 && [...offH].every((h) => ['building', 'woods'].includes(mp.get(h).terrain.type) && free.includes(h)), `Op Fire GE en ${prev.order.name} US: ${offers.length} ofertas de colocación; hexes ${[...offH].slice(0, 4)}`);
  }
  if (!M.cz) return;
  const cz = M.cz;
  if (action.type === 'opFire' && action.unit === cz.unit) {
    cz.shots++;
    if (cz.shots > 3) for (const f of evs(events, 'fire').filter((x) => x.unit === cz.unit)) rep(ctx, ['sc1-B-b'], f.hindrance >= 1, `disparo ${cz.shots} del 88 (más allá de los tres libres) sin hindrance (${f.hindrance})`);
    if (cz.shots <= 3) {   // sólo los tres disparos de la regla; los siguientes de la misma ventana son Op Fire normal
      const fires = evs(events, 'fire').filter((x) => x.unit === cz.unit); const tgtHex = prev.units[cz.actor] ? prev.units[cz.actor].hex : cz.actorHex;
      rep(ctx, ['sc1-B-b'], action.target === tgtHex, `disparo ${cz.shots} del 88 contra ${action.target}; último en gastar PM en ${tgtHex} (${cz.actor})`);
      for (const f of fires) { rep(ctx, ['sc1-B-d'], !f.miss, `88 falla por hindrance ${f.hindrance} dados ${J(f.dice)}`); rep(ctx, ['sc1-B-e'], f.spent === false && !(next.units[cz.unit] && next.units[cz.unit].spent), `88 se volvió Spent con dados ${J(f.dice)} (ROF)`); }
      const ini = evs(events, 'initiative').filter((x) => x.side === 'GE').reduce((a, x) => a + x.cost, 0); const st = cmdStatusOf(prev, prev.units[cz.unit]); const want = { mission: 0, tactical: 1, none: 2 }[st];
      rep(ctx, ['sc1-B-c'], ini === want, `disparo del 88 (${st}) pagó ${ini}, esperado ${want}`);
    }
  }
  if (!(next.pending && next.pending.type === 'opFire')) M.cz = null;   // ventana cerrada
}
function cmdStatusOf(S, u) { if (!u || !u.hex) return 'none'; const g = geo(S.map); let best = 'none'; const Rd = S.cmdRadius[u.side];
  for (const m of Object.values(S.markers)) if (m.type === 'command' && m.side === u.side && m.loc === 'map' && m.hex && g.dist(m.hex, u.hex) <= Rd) { if (m.face === 'mission') return 'mission'; best = 'tactical'; }
  return best; }

// ================================================================== fin de partida
function end(ctx, S, info) {
  const sc = info.sc; if (!TAB[sc]) return;
  // 60.53-a: al acabar, ninguna unidad de un grupo con llegada anterior al turno final sigue "future"
  const late = Object.values(S.units).filter((u) => u.loc === 'future' && arrivalOf(sc, u.force) != null && arrivalOf(sc, u.force) < S.turn);
  rep(ctx, ['60.53-a'], late.length === 0, `final en el turno ${S.turn}: siguen sin entrar ${late.map((u) => u.key + '@' + arrivalOf(sc, u.force))}`);
  // 60.7-a: hubo al menos una orden (la partida empezó)
  rep(ctx, ['60.7-a'], M.first, 'la partida terminó sin dar ninguna orden');
}

// ================================================================== estadística de los cubos R (60.35-c-WEAK) y estáticos
function finish(ctx) {
  const seqs = Object.values(G.cubesBySeed); const n = seqs.reduce((a, s) => a + s.length, 0);
  if (n < 60) { ctx.skip('60.35-c-WEAK', `sólo ${n} cubos R (se exigen ≥60)`); return; }
  const cnt = new Array(11).fill(0); for (const s of seqs) for (const c of s) cnt[c]++;
  const exp = n / 10; let chi = 0; for (let i = 1; i <= 10; i++) chi += (cnt[i] - exp) ** 2 / exp;
  rep(ctx, ['60.35-c-WEAK'], chi < 33.7, `cubos R no uniformes: χ²=${chi.toFixed(1)} (n=${n}) cuentas ${J(cnt.slice(1))}`);   // χ²(9) p=0.0001
}
module.exports = { id: 'S1', init, step, end, finish, _g: G, zone, geo, DEPID, sigOfKey, sigOfCard };
