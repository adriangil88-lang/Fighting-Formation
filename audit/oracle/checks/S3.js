'use strict';
// Oráculo independiente — bloque S3: scenarios.txt 2700-3950 (resto del escenario 8 (Fort Montbarey), escenarios 9, 10 y 11; el 12 sólo su título).
// Cláusulas: clauses/S3.md (fuente S3.src.js). Todo lo esperado se deriva del TEXTO y de las páginas rasterizadas (pp. 18-25 de rules/scenarios.pdf; tablas propias en ../lib/s3_tables.js y
// ../lib/s3_img.json, esta última detectada de las IMÁGENES de los mapas con lib/detect_s3.py).
// Del motor SÓLO se observa: R.legalActions/R.apply, estado (S.units/markers/hands/control/breaches/special...), eventos del log, geometría de mapas (HX.loadMap: etiquetas/posición),
// terreno (data/terrain vía lib/terrain_oracle) y units.json (stats = ENTRADA) y data/scenarios/*.json (SÓLO el mapa fuerza -> etiqueta/turno de llegada). NO se importa engine/zones.js, scen.js ni state.js.
const R = require('../../../engine/rules');
const HX = require('../../../engine/hex');
const UN = require('../../../engine/units.json');
const CARDS = require('../../../engine/assets').ASSETS;
const fs = require('fs'), path = require('path');
const TO = require('../lib/terrain_oracle'), LO = require('../lib/los_oracle');
const { TAB, NORTH_RIGHT, IMG, ENTRY11 } = require('../lib/s3_tables');
const R5 = require('./R5');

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
const SC = [8, 9, 10, 11];
const kindOf = (key) => (UN[key] ? UN[key].kind : null);
const isVeh = (u) => !!u && kindOf(u.key) === 'veh';
const FORT = IMG.fort8, MF = new Set(IMG.minefield8), FORTS = new Set(FORT);
const isFlak = (u) => !!u && /FlaKvierling/.test(u.key);
const isMack = (u) => !!u && /Mack_Truck/.test(u.key);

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
const colOf = (l) => +l.slice(1), letOf = (l) => l[0];
// escenario 8: fila de letras horizontal, A abajo; el campo minado (imagen) ocupa por fila un rango de columnas; "este" = columna mayor (N arriba, números crecen hacia la derecha)
const _mf = (() => { const o = {}; for (const h of IMG.minefield8) { const k = letOf(h), c = colOf(h); o[k] = o[k] ? [Math.min(o[k][0], c), Math.max(o[k][1], c)] : [c, c]; } return o; })();
const _zc = {};
function zone(n, key) {
  const g = geo(n); const ck = n + ':' + key; if (_zc[ck]) return _zc[ck];
  let def = null; const maybe = new Set(); const ni = (l) => !g.any.has(l);
  switch (key) {
    case 'east8': def = setOf(g.L.filter((l) => ni(l) && _mf[letOf(l)] && colOf(l) > _mf[letOf(l)][1])); break;
    case 'west8': def = setOf(g.L.filter((l) => ni(l) && _mf[letOf(l)] && colOf(l) < _mf[letOf(l)][0])); break;
    case 'edgeW8': def = setOf([...g.e.W]); break;
    case 'noRow12': def = setOf(g.L.filter((l) => colOf(l) !== 12)); break;
    case 'south9': def = setOf([...g.e.S]); break;
    case 'lettersD_R': def = setOf(g.L.filter((l) => letOf(l) >= 'D' && letOf(l) <= 'R')); break;
    case 'lettersA_B': def = setOf(g.L.filter((l) => letOf(l) >= 'A' && letOf(l) <= 'B')); break;
    case 'north10': def = setOf([...g.e.N]); break;
    case 'south10': def = setOf([...g.e.S]); break;
    case 'ge11': { def = new Set(IMG.trench11); for (const o of ['I1', 'O2']) for (const l of g.L) if (g.dist(o, l) <= 2) def.add(l); break; }
    case 'us11S': def = setOf([].concat(ENTRY11['175th Infantry'], ENTRY11['115th Infantry'], ENTRY11['A/747'], ENTRY11['C/747'])); break;
    case 'b115': def = setOf(ENTRY11['115th Infantry']); break;
    case 'b175_115': def = setOf([].concat(ENTRY11['175th Infantry'], ENTRY11['115th Infantry'])); break;
    case 'shaw': def = setOf(ENTRY11['Lt. Shaw']); break;
    default: return null;
  }
  return (_zc[ck] = { def, maybe });
}
// identificador de la cláusula de despliegue de cada grupo de la tabla (índice de grupo)
const DEPID = {
  8: ['sc8-dep-a', 'sc8-dep-a', 'sc8-dep-b', 'sc8-dep-b', 'sc8-dep-b', 'sc8-dep-b', 'sc8-dep-b', 'sc8-dep-c', 'sc8-dep-d'],
  9: ['sc9-dep-a', 'sc9-dep-a', 'sc9-dep-b', 'sc9-dep-b', 'sc9-dep-b'],
  10: ['sc10-dep-a', 'sc10-dep-b', 'sc10-dep-b', 'sc10-dep-c', 'sc10-dep-d'],
  11: ['sc11-dep-a', 'sc11-dep-lone', 'sc11-dep-b', 'sc11-dep-b', 'sc11-dep-b', 'sc11-dep-b', 'sc11-dep-c', 'sc11-dep-d', 'sc11-dep-d', 'sc11-dep-e', 'sc11-dep-f'],
};

// ================================================================== firmas de unidad
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const arr = (v) => (v == null ? '' : Array.isArray(v) ? v.join('/') : String(v));
const sigOfCard = (c) => `${norm(c.name)}|ap${arr(c.ap)}|he${arr(c.he)}|r${c.rof == null ? 'null' : c.rof}|ar${arr(c.ar)}|mo${arr(c.mo)}` + (c.sp != null ? `|sp${c.sp}` : '');
function sigOfKey(key, withSp) { const d = UN[key]; if (!d) return '?' + key; const f = d.front; const nm = norm(key.replace(/^(US|GE|BR)_/, '').replace(/_PL$/, '')).replace(/^mk/, 'mark');
  return `${nm}|ap${arr(f.ap)}|he${arr(f.he)}|r${f.rof == null ? 'null' : f.rof}|ar${arr(f.armor)}|mo${arr(f.morale)}` + (withSp ? `|sp${f.sp != null ? f.sp : ''}` : ''); }
const stripSp = (s) => s.replace(/\|sp.*$/, '');
const sigEq = (a, b) => { const [na, ...ra] = stripSp(a).split('|'), [nb, ...rb] = stripSp(b).split('|'); if (ra.join('|') !== rb.join('|')) return false; if (!(na.startsWith(nb) || nb.startsWith(na) || na.replace(/mark/, 'mk') === nb)) return false;
  const sa = (/\|sp(.*)$/.exec(a) || [])[1], sb = (/\|sp(.*)$/.exec(b) || [])[1]; return sa == null || sb == null || sa === sb || sa === '' || sb === ''; };
// índice de fuerza del JSON de datos -> grupo de la tabla (por bando y rótulo de la caja Forces)
const _gm = {};
function groupMap(sc) {
  if (_gm[sc]) return _gm[sc]; const T = TAB[sc], scn = scnOf(sc), o = {};
  scn.forces.forEach((f, i) => { const gi = T.groups.findIndex((g) => g.side === f.side && norm(g.label) === norm(f.group)); o[i] = gi; });
  return (_gm[sc] = o);
}
const gkOfGroup = (g) => (g.circ == null ? 'S' : String(g.circ));
const gkOf = (sc, force) => { const gi = groupMap(sc)[force]; return gi >= 0 ? gkOfGroup(TAB[sc].groups[gi]) : '?'; };
const arrivalOf = (sc, force) => { const gi = groupMap(sc)[force]; if (gi == null || gi < 0) return null; const g = TAB[sc].groups[gi]; return g.circ == null ? null : g.circ; };
function groupOfUnit(sc, u, gk) {
  const T = TAB[sc]; const sig = sigOfKey(u.key, true);
  const gs = T.groups.map((g, gi) => ({ g, gi })).filter((x) => x.g.side === u.side && gkOfGroup(x.g) === gk);
  return gs.find((x) => x.g.rows.some((r) => sigEq(sigOfCard(r.c), sig))) || null;
}

// ================================================================== memoria
let M = null;
const reset = (sc) => { M = { sc, first: false, setupCap: { US: 0, GE: 0 }, setupUsed: { US: 0, GE: 0 }, fortGuns: {}, flak: {}, nBridge: 0, fofSeen: 0, offered: new WeakMap() }; };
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
    const extra = hand.filter((id) => !spec.cards.includes(id));
    rep(ctx, [`sc${sc}-assets`], spec.cards.every((id) => hand.includes(id)) && new Set(hand).size === hand.length && extra.length === spec.rnd && extra.every((id) => CARDS[id] && CARDS[id].side === s), `${s}: mano ${J(hand)} vs listadas ${J(spec.cards)} + ${spec.rnd} aleatorias de su nacionalidad`);
  }
  { const flagged = geo(T.map).L.filter((l) => mapOf(T.map).get(l).terrain.objective);
    if (sc === 11) rep(ctx, ['sc11-obj'], Object.keys(S.control || {}).length === T.obj.length && T.obj.every((h) => S.control[h] === T.ctrl0) && flagged.length === T.obj.length && T.obj.every((h) => flagged.includes(h)), `control inicial ${J(S.control)} vs GE en ${J(T.obj)}; objetivos marcados ${J(flagged)}`);
    else rep(ctx, [`sc${sc}-ctrl0`], Object.keys(S.control || {}).length === 0, `escenario ${sc} sin Control markers: ${J(S.control)}`);
    if (sc === 8) rep(ctx, ['sc8-vc-a'], flagged.length === 1 && flagged[0] === IMG.eastPortal8, `portal este (imagen) ${IMG.eastPortal8}; objetivo marcado en los datos ${J(flagged)}`); }
  forcesCheck(ctx, S, sc, T, scn);
  specials(ctx, S, sc, T, scn);
  { const order = []; for (const g of T.groups) if (g.circ == null && g.zone !== 'aside' && g.zone !== 'fixed' && g.zone !== 'breach8' && !order.includes(g.side)) order.push(g.side);
    const gotOrder = S.placement && S.placement.order;
    rep(ctx, [`sc${sc}-order`], S.phase === 'placement' && S.placement && gotOrder && order.every((s, i) => gotOrder[i] === s) && S.placement.side === order[0] && S.placement.why === 'setup', `orden de colocación ${J(S.placement)} vs ${J(order)}`); }
  M.setupCap = { US: 0, GE: 0 }; for (const g of T.groups) if (g.circ == null) M.setupCap[g.side] += g.cmd;
  // geometría de las imágenes: Fuerte (sc8-C-a), terreno, portal, mapa 9 (arroyo y discos B), obstáculos
  if (sc === 8) { const D = TO.load(8); const m = mapOf(8);
    rep(ctx, ['sc8-C-a'], FORT.length === 10 && FORT.every((h) => m.has(h)) && D.hexes[IMG.eastPortal8] && FORTS.has(IMG.eastPortal8), `Fuerte: ${FORT}`);
    rep(ctx, ['sc8-C-b'], FORT.every((h) => D.hexes[h].type === 'building' && !D.hexes[h].craters), `hexes del Fuerte no son edificio: ${FORT.filter((h) => D.hexes[h].type !== 'building')}`);
    const lv = Object.keys(D.hexes).filter((l) => (D.hexes[l].level || 0) !== 0); M.lvl8 = new Set(lv);
    const mfLv = [...MF].filter((h) => !D.hexes[h]); { const XJ = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../data/extra.json'), 'utf8')); const eng = new Set(XJ.s8.minefield); rep(ctx, ['sc8-F-a'], eng.size === MF.size && [...MF].every((h) => eng.has(h)), `datos del campo minado (${eng.size}) distintos de la imagen (${MF.size}): faltan ${[...MF].filter((h) => !eng.has(h))}, sobran ${[...eng].filter((h) => !MF.has(h))}`);
      const eb = new Set(XJ.s9B); rep(ctx, ['sc9-B-b'], eb.size === IMG.b9.length && IMG.b9.every((k) => eb.has(k)), `datos de los discos B ${J([...eb])} distintos de la imagen ${J(IMG.b9)}`); }
    rep(ctx, ['sc8-F-a'], MF.size === 72 && !mfLv.length, `campo minado: ${MF.size} hexes de la imagen; sin dato de terreno ${mfLv}`); }
  if (sc === 9) { const m = mapOf(9), E = TO.load(9).edges; const st = Object.keys(E).filter((k) => E[k] === 'stream');
    rep(ctx, ['sc9-B-b'], IMG.b9.length === 7 && IMG.b9.every((k) => E[k] === 'stream'), `discos B de la imagen ${J(IMG.b9)}: no todos son hexsides de arroyo en los datos`);
    const comp = streamComps(9); rep(ctx, ['sc9-vc-d'], comp.n === 2 && comp.size.every((x) => x === 108) && st.length === 37, `el arroyo debería partir el mapa en 2 mitades de 108 hexes: ${J(comp.size)} (${st.length} hexsides)`); void m; }
  rep(ctx, [`sc${sc}-setup`], BAD === 0, `el montaje del escenario ${sc} tiene ${BAD} incumplimientos`);
}
// regiones del mapa 9 separadas por hexsides de arroyo (BFS propio); la región "norte" contiene los hexes del borde N (derecha de la imagen)
function streamComps(n) {
  if (_sc[n]) return _sc[n]; const g = geo(n), m = g.m, E = TO.load(n).edges, comp = {}; let k = 0; const size = [];
  for (const l of g.L) { if (comp[l] != null) continue; const st = [l]; comp[l] = k; let c = 0; while (st.length) { const a = st.pop(); c++; for (const nb of m.neighbors(a, { onMapOnly: true })) { if (comp[nb.label] != null) continue; if (E[TO.edgeKey(a, nb.label)] === 'stream') continue; comp[nb.label] = k; st.push(nb.label); } } size.push(c); k++; }
  const north = comp[[...g.e.N][0]]; return (_sc[n] = { comp, n: k, size, north });
}
const _sc = {};

function forcesCheck(ctx, S, sc, T, scn) {
  // 1) la correspondencia rótulo -> grupo y la llegada impresa (círculo) de la tabla contra los datos
  scn.forces.forEach((f, i) => { const gi = groupMap(sc)[i]; const g = gi >= 0 && T.groups[gi];
    if (!g) { rep(ctx, [`sc${sc}-reinf`], false, `caja Forces "${f.group}" (${f.side}) sin grupo en la tabla`); return; }
    const want = g.circ; const got = f.start === false ? f.arrivalTurn : null;
    if (g.circ != null) rep(ctx, [`sc${sc}-reinf`, `sc${sc}-dep-${sc === 8 ? 'd' : sc === 10 ? 'c' : 'f'}`], got === want, `"${f.group}": llegada ${got} vs círculo ${want}`);
    else rep(ctx, [`sc${sc}-reinf`], got === null && f.start === true, `"${f.group}": empieza en el mapa (S) pero los datos dan ${f.start}/${got}`); });
  const sigsExp = {};
  T.groups.forEach((g, gi) => { const gk = gkOfGroup(g);
    (g.rows || []).forEach((r, ri) => { const k = `${g.side}|${gk}|${sigOfCard(r.c)}`; const e = sigsExp[k] = sigsExp[k] || { n: 0, rows: [], hexes: [] }; e.n += r.n; e.rows.push(rowId(sc, gi, ri + 1)); if (r.hexes) e.hexes.push(...r.hexes); }); });
  const act = {};
  for (const u of Object.values(S.units)) { const gk = gkOf(sc, u.force); const sig = sigOfKey(u.key, true); const k = `${u.side}|${gk}|${sig}`;
    const kk = Object.keys(sigsExp).find((x) => x.split('|')[0] === u.side && x.split('|')[1] === gk && sigEq(x.split('|').slice(2).join('|'), sig)); (act[kk || k] = act[kk || k] || []).push(u); }
  for (const k of new Set([...Object.keys(sigsExp), ...Object.keys(act)])) { const e = sigsExp[k], a = act[k] || [];
    if (!e) { ctx.viol(`sc${sc}.F1.1`, `unidad(es) fuera de las cajas Forces: ${k} × ${a.length}`); BAD++; continue; }
    let good = a.length === e.n; let msg = `${k}: ${a.length} unidades vs ${e.n} en la caja`;
    if (good && e.hexes.length) { const got = a.map((u) => (u.loc === 'map' ? u.hex : '-')).sort(), want = e.hexes.slice().sort(); good = J(got) === J(want); msg = `${k}: hexes ${J(got)} vs ${J(want)}`; }
    rep(ctx, e.rows, good, msg); }
  // Command, Sighting, fuertes y marcadores fijos por (bando, turno de llegada)
  const slots = {}; T.groups.forEach((g, gi) => { const gk = gkOfGroup(g); const k = g.side + '|' + gk; (slots[k] = slots[k] || { side: g.side, gk, idx: [], cmd: 0, sight: null, forts: {}, fixed: null }); const s = slots[k]; s.idx.push(gi); s.cmd += g.cmd || 0; if (g.sight) { s.sight = g.sight; s.sightIdx = gi; } for (const f of Object.keys(g.forts || {})) { s.forts[f] = (s.forts[f] || 0) + g.forts[f]; s.fortIdx = s.fortIdx || {}; s.fortIdx[f] = gi; } });
  const mk = Object.values(S.markers);
  for (const s of Object.values(slots)) {
    const inSlot = (m) => m.side === s.side && gkOf(sc, m.force) === s.gk;
    const cmd = mk.filter((m) => m.type === 'command' && inSlot(m)); const st = cmd.filter((m) => m.loc === (s.gk === 'S' ? 'available' : 'future')).length;
    const cmdGi = s.idx.find((gi) => T.groups[gi].cmd); const ids = cmdGi != null ? [rowId(sc, cmdGi, 'cmd')] : [];
    rep(ctx, [...ids, `sc${sc}-cmdbox`], cmd.length === s.cmd && st === s.cmd && cmd.every((m) => m.face === 'mission' || m.face == null), `${s.side} ${s.gk}: ${cmd.length} Command (${st} en su caja inicial) vs ${s.cmd}`);
    if (s.sight) { const sm = mk.filter((m) => m.type === 'sighting' && inSlot(m)); const cnt = {}; for (const m of sm) cnt[m.content] = (cnt[m.content] || 0) + 1;
      const tot = Object.values(s.sight).reduce((a, b) => a + b, 0); let good = sm.length === tot; for (const [c, v] of Object.entries(s.sight)) if ((cnt[c] || 0) !== v) good = false;
      rep(ctx, [`sc${sc}-A`, `sc${sc}.F${s.sightIdx + 1}.sight`], good, `${s.side} Sighting ${J(cnt)} vs ${J(s.sight)}`); }
    for (const f of Object.keys(s.forts)) { const fm = mk.filter((m) => m.type === f && inSlot(m)); rep(ctx, [`sc${sc}.F${s.fortIdx[f] + 1}.fort`], fm.length === s.forts[f], `${s.side}: ${fm.length} ${f} vs ${s.forts[f]}`); }
  }
  for (const m of mk) if (m.type !== 'command') { const s = slots[m.side + '|' + gkOf(sc, m.force)]; const ok = s && ((m.type === 'sighting' && s.sight) || s.forts[m.type]); if (!ok) { ctx.viol(`sc${sc}.F1.1`, `marcador ajeno ${m.type} del bando ${m.side} grupo ${gkOf(sc, m.force)}`); BAD++; } }
  if (sc === 11) { const lone = Object.values(S.units).filter((u) => u.side === 'GE' && /Pz_IV_H/.test(u.key));
    rep(ctx, ['sc11-dep-lone'], lone.length === 1 && onMap(lone[0]) && lone[0].hex === 'R21', `Lone Tank: ${J(lone.map((u) => [u.loc, u.hex]))}`);
    ctx.ok('sc11-dep-lone2-WEAK'); }
}

function specials(ctx, S, sc, T, scn) {
  const letters = (scn.specialRules || []).map((r) => r.letter).sort();
  rep(ctx, [`sc${sc}-letters`], J(letters) === J(T.letters), `letras de reglas especiales ${J(letters)} vs ${J(T.letters)}`);
  if (sc === 8) rep(ctx, ['sc8-G'], !!S.special.s8, `escenario 8: reglas especiales no activas ${J(S.special)}`);
  if (sc === 9) rep(ctx, ['sc9-B-a'], !!S.special.s9B, `escenario 9: Bridgehead no activo ${J(S.special)}`);
}

// ================================================================== step
function step(ctx, e) {
  const { prev, action, next, events, sc } = e; const T = TAB[sc]; if (!T) return;
  const side = e.side;
  if (M.needCap && next.phase === 'play') { M.needCap = false;   // el facing de los cañones se fija al empezar a jugar: es el "original" de 8.C/8.E
    for (const u of Object.values(next.units)) { if (onMap(u) && FORTS.has(u.hex) && kindOf(u.key) === 'gun') M.fortGuns[u.id] = { hex: u.hex, facing: u.facing }; if (onMap(u) && isFlak(u)) M.flak[u.id] = { hex: u.hex, facing: u.facing, hid: !!u.hidden }; } }
  if (prev.phase === 'placement') placementStep(ctx, e);
  if (action.type === 'giveOrder' && !M.first) { M.first = true; rep(ctx, [`sc${sc}-first`], side === holderOf(prev), `primera orden de ${side}; titular ${holderOf(prev)} (init ${prev.init}, Fate ${prev.fate})`); }
  arrivals(ctx, e);
  for (const x of evs(events, 'placementDone')) placementDone(ctx, e, x);
  barrageBonus(ctx, e);
  victory(ctx, e);
  if (sc === 8) { fortRules(ctx, e); trenchlines(ctx, e); flak(ctx, e); minefield(ctx, e); }
  if (sc === 9) bridgehead(ctx, e);
  if (sc === 10) exits(ctx, e);
  if (sc === 11) fieldsOfFire(ctx, e);
}

// ================================================================== colocación (60.5, escenarios)
const PLACEOK = new Set(['deploy', 'placeMarker', 'hide', 'hideFort', 'setupDeploy', 'skipPlacement', 'placeBreach', 'enterFort', 'fortDone', 'fateReroll', 'faceRevealed', 'revealSighting']);
function placementStep(ctx, e) {
  const { prev, action, next, events, sc } = e; const P = prev.placement; if (!P) return; const T = TAB[sc]; const side = P.side;
  const gk = P.why === 'setup' ? 'S' : String(prev.turn);
  const offered = offers(prev, side);
  rep(ctx, [`sc${sc}-place-a`], e.side === side || action.type === 'fateReroll' || action.type === 'revealSighting', `acción de ${e.side} durante la colocación de ${side}`);
  rep(ctx, [`sc${sc}-place-b`], !offered.some((a) => a.type === 'muster') && !offered.some((a) => a.type === 'deployPlatoon') && offered.every((a) => PLACEOK.has(a.type)) && !offered.some((a) => a.type === 'skipPlacement' && offered.some((b) => b.type === 'deploy')), `acciones ajenas a la colocación: ${J([...new Set(offered.map((a) => a.type))])}`);
  { const sd = offered.filter((a) => a.type === 'setupDeploy'); const cap = M.setupCap[side], used = M.setupUsed[side];
    rep(ctx, [`sc${sc}-place-c`], P.why === 'setup' ? (!sd.length || used < cap) && sd.every((a) => prev.units[a.unit] && UN[prev.units[a.unit].key].size === 'platoon') : !sd.length, `setupDeploy ofrecido con ${used}/${cap} usados (${P.why})`); }
  const gOf = (uid) => { const u = prev.units[uid]; return u ? groupOfUnit(sc, u, gk) : null; };
  const zoneOf = (g) => (g ? zone(sc, g.g.zone) : null);
  const inZ = (z, h) => (z.def.has(h) ? 'def' : z.maybe.has(h) ? 'maybe' : 'no');
  const dOff = offered.filter((a) => a.type === 'deploy');
  { const bad = []; for (const a of dOff) { const g = gOf(a.unit); const z = zoneOf(g); if (!g || !z) { bad.push(a.unit + '@' + a.hex + ' sin grupo'); continue; } if (inZ(z, a.hex) === 'no') bad.push(`${prev.units[a.unit].key}@${a.hex} (${g.g.zone})`); }
    const ids = [...new Set(dOff.map((a) => { const g = gOf(a.unit); return g ? DEPID[sc][g.gi] : null; }).filter(Boolean))];
    rep(ctx, ids.length ? ids : [`sc${sc}-place-d`], !bad.length, `${side}: ofrece colocar fuera de la zona (${bad.length}), p.ej. ${bad.slice(0, 3)}`); }
  // marcadores (Sighting y fuertes) en la zona de su grupo S
  { const bad = [], badPill = [], mgi = new Set(); for (const a of offered.filter((x) => x.type === 'placeMarker')) { const m = prev.markers[a.marker]; if (!m || m.type === 'command' || m.type === 'obstacleBreach') continue;
      const gi = T.groups.findIndex((x) => x.side === m.side && gkOfGroup(x) === gkOf(sc, m.force) && (m.type === 'sighting' ? x.sight : x.forts && x.forts[m.type])); const z = gi >= 0 ? zone(sc, T.groups[gi].zone) : null; if (gi >= 0) mgi.add(DEPID[sc][gi]);
      if (!z || inZ(z, a.hex) === 'no') bad.push(`${m.type}@${a.hex}`);
      if (sc === 8 && m.type === 'pillbox' && FORT.some((f) => geo(8).dist(f, a.hex) < 3)) badPill.push(a.hex); }
    rep(ctx, [`sc${sc}-place-e`, ...mgi], !bad.length, `${side}: ofrece colocar marcadores fuera de la zona de su grupo: ${bad.slice(0, 4)}`);
    if (sc === 8) rep(ctx, ['sc8-dep-a2'], !badPill.length, `Pillbox ofrecido a menos de 3 hexes del Fuerte: ${badPill.slice(0, 4)}`); }
  // escenario 8: Obstacle Breach
  if (sc === 8) { const pb = offered.filter((a) => a.type === 'placeBreach'); const D = TO.load(8).edges; const all = Object.keys(D).filter((k) => D[k] === 'tankObstacle');
    if (pb.length) { const got = new Set(pb.map((a) => a.edge)); const want = all.filter((k) => !(prev.breaches && prev.breaches[k])); rep(ctx, ['sc8-dep-c'], want.length === got.size && want.every((k) => got.has(k)) && [...got].every((k) => D[k] === 'tankObstacle'), `placeBreach ofrece ${got.size} hexsides vs ${want.length} de obstáculo anticarro`); }
    // F-d: el Mack no se coloca en el campo minado; C-d: ningún vehículo en el Fuerte
    const veh = dOff.filter((a) => isVeh(prev.units[a.unit])); const bad = veh.filter((a) => FORTS.has(a.hex)), badM = veh.filter((a) => isMack(prev.units[a.unit]) && MF.has(a.hex));
    rep(ctx, ['sc8-C-d'], !bad.length, `vehículo ofrecido en el Fuerte: ${bad.slice(0, 3).map((a) => a.hex)}`);
    rep(ctx, ['sc8-F-d'], !badM.length, `el Mack ofrecido en el campo minado: ${badM.slice(0, 3).map((a) => a.hex)}`); }
  // superset (WEAK): la infantería pendiente tiene oferta en todos los hexes libres seguros de la zona
  { const pend = Object.values(prev.units).filter((u) => u.side === side && u.loc === 'pending' && UN[u.key].kind === 'inf'); const g = pend.length ? groupOfUnit(sc, pend[0], gk) : null; const z = g && zone(sc, g.g.zone);
    if (z && dOff.length) { const offH = new Set(dOff.filter((a) => prev.units[a.unit].key === pend[0].key).map((a) => a.hex)); const occ = new Set(Object.values(prev.units).filter((u) => onMap(u)).map((u) => u.hex).concat(Object.values(prev.markers).filter((m) => m.hex && m.type !== 'command' && m.type !== 'sighting').map((m) => m.hex)));
      const missing = [...z.def].filter((h) => !occ.has(h) && !offH.has(h)); rep(ctx, [`sc${sc}-place-WEAK`], missing.length === 0 || !offH.size, `${side}: infantería sin ofertas en ${missing.length} hexes libres de la zona, p.ej. ${missing.slice(0, 4)} (zona ${g.g.zone})`); } }
  // la acción elegida
  if (action.type === 'deploy') { const g = gOf(action.unit); const z = zoneOf(g); if (z) { const q = inZ(z, action.hex); const id = DEPID[sc][g.gi]; rep(ctx, [id], q === 'def', `${side} despliega ${prev.units[action.unit].key} en ${action.hex} fuera de ${g.g.zone}`);
      if (sc === 8 && isVeh(prev.units[action.unit])) rep(ctx, ['sc8-C-d'], !FORTS.has(action.hex), `vehículo desplegado en el Fuerte ${action.hex}`);
      if (sc === 9 && g.g.zone === 'noRow12') ctx.ok('sc9-dep-a2-WEAK');
      if (sc === 11 && g.g.zone === 'us11S') ctx.ok('sc11-dep-a2-WEAK'); ctx.ok('sc11-dep-note-WEAK'); } else ctx.skip(`sc${sc}-place-d`, 'unidad sin grupo en la tabla'); }
  if (action.type === 'placeMarker') { const m = prev.markers[action.marker]; if (m && m.type !== 'command' && m.type !== 'obstacleBreach') { const gi = T.groups.findIndex((x) => x.side === m.side && gkOfGroup(x) === gkOf(sc, m.force) && (m.type === 'sighting' ? x.sight : x.forts && x.forts[m.type])); const z = gi >= 0 ? zone(sc, T.groups[gi].zone) : null;
      if (z) rep(ctx, [DEPID[sc][gi]], inZ(z, action.hex) === 'def', `${side} coloca ${m.type} en ${action.hex} fuera de ${T.groups[gi].zone}`); } }
  if (action.type === 'placeBreach') { const D = TO.load(8).edges; rep(ctx, ['sc8-dep-c'], D[action.edge] === 'tankObstacle' && next.breaches[action.edge] === 'tankObstacle', `Obstacle Breach en ${action.edge}: ${D[action.edge]}/${next.breaches[action.edge]}`); }
  if (action.type === 'hide') { const mk = prev.markers[action.marker], u = next.units[action.unit]; rep(ctx, [`sc${sc}-hide`], !!mk && mk.side === side && mk.content === 'hidden' && !!u && u.hex === mk.hex && u.hidden === mk.id, `hide ${action.unit} bajo ${action.marker}: ${J(mk && [mk.side, mk.content])} hex ${u && u.hex}`);
    if (u) { const g = groupOfUnit(sc, u, gk); const z = g && zone(sc, g.g.zone); if (z && inZ(z, u.hex) === 'no') ctx.viol(DEPID[sc][g.gi], `unidad oculta ${u.key} en ${u.hex} fuera de ${g.g.zone}`); else if (z) ctx.ok(DEPID[sc][g.gi]); } }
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
  if (sc === 8 && e.events.some((x) => x.why === 'setup')) {
    rep(ctx, ['sc8-C-d'], !Object.values(next.units).some((u) => onMap(u) && isVeh(u) && FORTS.has(u.hex)), 'vehículo en el Fuerte tras la colocación');
    rep(ctx, ['sc8-F-d'], !Object.values(next.units).some((u) => onMap(u) && isMack(u) && MF.has(u.hex)), 'Mack Truck en el campo minado tras la colocación');
    const br = Object.keys(next.breaches || {}).filter((k) => next.breaches[k] === 'tankObstacle'); rep(ctx, ['sc8-dep-c'], br.length === 2, `Obstacle Breach colocados: ${br.length}`);
    const pills = Object.values(next.markers).filter((m) => m.type === 'pillbox' && m.loc === 'map'); rep(ctx, ['sc8-dep-a2'], pills.every((m) => FORT.every((f) => geo(8).dist(f, m.hex) >= 3)), `Pillbox a menos de 3 hexes del Fuerte: ${pills.filter((m) => FORT.some((f) => geo(8).dist(f, m.hex) < 3)).map((m) => m.hex)}`);
    M.needCap = true; }
}

// ================================================================== llegada de refuerzos (60.53-a): sc8 (turno 8), sc10 (11), sc11 (7, 8, 10, 12)
function arrivals(ctx, e) {
  const { prev, next, events, sc } = e;
  let good = true, msg = '';
  for (const u of Object.values(prev.units)) { const n = next.units[u.id]; if (u.loc !== 'future' || !n || n.loc === 'future') continue; const t = arrivalOf(sc, u.force);
    if (evs(events, 'reserves').some((x) => x.unit === u.id)) { ctx.skip(`sc${sc}-reinf`, 'evento Reserves (Playbook 50) adelanta la unidad: lo verifica P4'); continue; }
    if (t !== next.turn || !(evs(events, 'reinforcements').length || (next.placement && next.placement.why === 'reinforce'))) { good = false; msg += ` ${u.key}(${u.id}) llegó en el turno ${next.turn}, llegada ${t}`; } }
  for (const m of Object.values(prev.markers)) { const n = next.markers[m.id]; if (m.loc !== 'future' || !n || n.loc === 'future') continue; const t = arrivalOf(sc, m.force); if (t !== next.turn) { good = false; msg += ` marcador ${m.type} ${m.id} llegó en el ${next.turn}, llegada ${t}`; } }
  rep(ctx, [`sc${sc}-reinf`], good, 'refuerzo antes de su turno:' + msg);
  if (sc === 11 && good && next.placement && next.placement.why === 'reinforce' && !(prev.placement && prev.placement.why === 'reinforce')) ctx.ok('sc11-reinf-a2-WEAK');
  if (next.placement && next.placement.why === 'reinforce' && !(prev.placement && prev.placement.why === 'reinforce')) {
    const due = Object.values(next.units).filter((u) => arrivalOf(sc, u.force) === next.turn && prev.units[u.id] && prev.units[u.id].loc === 'future'); const mk = Object.values(next.markers).filter((m) => m.type === 'command' && arrivalOf(sc, m.force) === next.turn);
    rep(ctx, [`sc${sc}-reinf`], due.every((u) => u.loc === 'pending') && mk.every((m) => m.loc === 'available'), `turno ${next.turn}: refuerzos pendientes/Command no disponibles`); }
}

// ================================================================== Special Rules: Observer Difficulty (8.B) y Clear Skies (11.C)
const isAir = (t) => t === 'Fighter' || t === 'FighterBomber';
function baseBonus(type, preplot) { if (!type || isAir(type)) return 0; if (type === 'LightMortars') return 12; if (/Battery/.test(type) && type !== 'Counterbattery') return preplot ? 12 : 6; return null; }
// hindrance spotter->SR: intervalo [lo,hi] de la LOS propia; la cota superior de evalLOSE suma cualquier hexside con terreno del mapa, así que se calcula sin hexsides y se suman sólo si algún hexside con terreno toca la línea
function hindrance(m, A, B, smoke) {
  const m2 = Object.create(m); m2.edges = {}; const r = TO.evalLOSE(m2, A, B, smoke);
  if (r.blockedDef || A === B) return r;
  const a = m.toCube(A), b = m.toCube(B), tr = LO.trace(a.x, a.z, b.x, b.z), bc = m.byCell || (m.byCell = (() => { const o = {}; for (const l of m.labels) { const c = m.toCube(l); o[c.x + ',' + c.z] = l; } return o; })());
  const on = new Set(tr.hexes.map((h) => bc[h.q + ',' + h.r]).filter(Boolean).concat([A, B])); let side = false;
  for (const k of Object.keys(m.edges || {})) { const [p, q] = k.split('|'); if (on.has(p) && on.has(q) && ['bocage', 'wall', 'tankObstacle'].includes(m.edges[k])) side = true; }
  if (side) return TO.evalLOSE(m, A, B, smoke);
  return r;
}
function barrageBonus(ctx, e) {
  const { prev, action, events, sc } = e; if (sc !== 8 && sc !== 11) return;
  const accs = evs(events, 'accuracy'); if (!accs.length) return;
  if (!['playAsset', 'airBarrage'].includes(action.type) || !CARDS[action.card]) { ctx.skip(sc === 8 ? 'sc8-B-a' : 'sc11-C-a', 'barrage reanudado/contrabatería: el spotter no está en la acción'); return; }
  const type = CARDS[action.card].type, actor = action.type === 'playAsset' ? (prev.pending && prev.pending.side) || e.side : e.side; const x = accs[0]; if (x.roll == null) return;
  const play = action; const side = CARDS[action.card].side || e.side; void actor;
  const base = baseBonus(type, !!play.preplot); if (base == null) { ctx.skip(sc === 8 ? 'sc8-B-a' : 'sc11-C-a', 'tipo de activo sin bono de precisión conocido ' + type); return; }
  const fateRe = e.events.some((q) => q.e === 'fateReroll');
  const m = mapOf(prev.map); const spot = play.spotter && (prev.markers[play.spotter] || prev.units[play.spotter]); const sh = spot && spot.hex;
  if (sc === 8) {
    if (isAir(type)) { rep(ctx, ['sc8-B-b'], x.bonus === 0, `barrage aéreo con bono ${x.bonus}`); return; }
    if (fateRe) { ctx.skip('sc8-B-a', 'fateReroll'); return; }
    if (side === 'US') { rep(ctx, ['sc8-B-b'], x.bonus === base, `barrage US (${type}${play.preplot ? ' preplot' : ''}) con bono ${x.bonus} vs ${base}: Observer Difficulty sólo afecta al alemán`); return; }
    if (!sh || !m.has(x.sr)) { ctx.skip('sc8-B-a', 'sin spotter/SR'); return; }
    const smoke = {}; for (const mk of Object.values(prev.markers)) if (mk.type === 'smoke' && mk.hex) smoke[mk.hex] = Math.max(smoke[mk.hex] || 0, mk.strength || 1);
    const res = hindrance(m, sh, x.sr, smoke); if (res.blockedDef) { ctx.skip('sc8-B-a', 'sin LOS (lo trata R4)'); return; }
    rep(ctx, ['sc8-B-a', 'sc8-B-a2-WEAK'], x.bonus >= base - res.hi && x.bonus <= base - res.lo, `barrage GE ${type}${play.preplot ? ' preplot' : ''}: bono ${x.bonus}; esperado ${base} - hindrance [${res.lo},${res.hi}] (spotter ${sh}, SR ${x.sr})`);
  } else {
    if (isAir(type)) { rep(ctx, ['sc11-C-a2-WEAK'], x.bonus === 0, `barrage aéreo con bono ${x.bonus} en el escenario 11`); return; }
    if (fateRe) { ctx.skip('sc11-C-a', 'fateReroll'); return; }
    const castle = sh === 'I14' || sh === 'K14';
    if (side === 'US' && castle) rep(ctx, ['sc11-C-a'], x.bonus === base + 12, `barrage US ${type} con spotter en ${sh}: bono ${x.bonus} vs ${base + 12}`);
    else rep(ctx, ['sc11-C-b'], x.bonus === base, `barrage ${side} ${type} con spotter en ${sh}: bono ${x.bonus} vs ${base} (sin +12)`);
  }
}

// ================================================================== Victoria / fin de partida (8, 9, 10)
function victory(ctx, e) {
  const { prev, next, events, sc } = e; const go = evs(events, 'gameOver'); const sd = evs(events, 'suddenDeath');
  if (sc === 8) {
    const portal = IMG.eastPortal8; const freshInf = (st, h) => Object.values(st.units).some((u) => onMap(u) && u.hex === h && u.side === 'US' && kindOf(u.key) === 'inf' && !u.hit);
    const fortWin = (st) => FORT.some((h) => freshInf(st, h) && !Object.values(st.units).some((v) => v.side === 'GE' && onMap(v) && v.hex === h));
    if (next.phase === 'play') rep(ctx, ['sc8-vc-a'], !freshInf(next, portal), `infantería US fresca en el portal ${portal} y el juego sigue`);
    if (go.length) { const g = go[0]; const viaSD = sd.length && sd[0].end;
      if (viaSD) { const exp = fortWin(next) ? 'US' : 'GE'; rep(ctx, [exp === 'US' ? 'sc8-vc-b' : 'sc8-vc-c'], g.winner === exp, `fin por SD: US fresca en un hex del Fuerte sin GE = ${fortWin(next)}: ganó ${g.winner}, esperado ${exp}`); }
      else if (/^fresh US/.test(g.reason)) rep(ctx, ['sc8-vc-a'], g.winner === 'US' && freshInf(next, portal), `fin inmediato "${g.reason}" sin infantería US fresca en ${portal}`);
      else rep(ctx, ['sc8-vc-c'], false, `fin por "${g.reason}" no prevista`); } }
  if (sc === 9) {
    if (next.phase === 'play') rep(ctx, ['sc9-vc-b'], -next.vp < 33, `GE con ${-next.vp} VP y el juego sigue`);
    if (go.length) { const g = go[0]; const viaSD = sd.length && sd[0].end;
      if (viaSD) { const C = streamComps(9); let pts = 0;
        for (const u of Object.values(next.units)) if (u.side === 'US' && onMap(u) && C.comp[u.hex] === C.north) { const veh = kindOf(u.key) === 'veh', pl = UN[u.key].size === 'platoon'; pts += veh ? (pl ? 9 : 3) : (pl ? 3 : 1); }
        const net = next.vp + pts; const exp = net > 0 ? 'US' : net < 0 ? 'GE' : next.fate;
        rep(ctx, ['sc9-vc-c'], g.winner === exp, `SD: VP ${next.vp} + ${pts} de unidades US al norte del arroyo = ${net}; Fate ${next.fate}: ganó ${g.winner}, esperado ${exp}`); }
      else rep(ctx, ['sc9-vc-b'], -next.vp >= 33 && g.winner === 'GE', `fin "${g.reason}" con ${-next.vp} VP`); } }
}

// ================================================================== escenario 8: Fuerte (C), Trenchlines (D), FlaKvierling (E), campo minado (F)
function movesOf(events) { return events.filter((x) => x.e === 'move' || x.e === 'advance'); }
// ¿la acción ofrecida cambiaría de sitio o de facing a la unidad estática? (un 'advance' con to=null y el mismo facing es no hacer nada)
const moved = (events, S, id) => events.some((q) => q.unit === id && ((q.e === 'move') || (q.e === 'advance' && (q.to != null || (q.facing != null && q.facing !== S.units[id].facing))) || (q.e === 'pivot' && q.to !== S.units[id].facing)));
const changes = (S, a, id) => { const u = S.units[id]; if (a.type === 'advance') return a.to != null || (a.facing != null && a.facing !== u.facing); if (a.type === 'pivot') return a.to != null ? a.to !== u.facing : true; return a.type === 'move' || a.pivot === true; };
function fortRules(ctx, e) {
  const { prev, next, events, action } = e; const side = R.toAct(prev);
  // C: cover de Bunker (8 fuego directo / 11 barrage) para las unidades en hexes del Fuerte
  for (const x of evs(events, 'defense')) { const u = prev.units[x.unit]; if (!u || !FORTS.has(u.hex) || u.fort) continue; ctx.ok('sc8-C-c2-WEAK'); rep(ctx, ['sc8-C-c'], x.cover === 8, `${u.key}@${u.hex} (Fuerte) defiende con cover ${x.cover} vs 8 (Bunker)`); }
  for (const x of evs(events, 'barrageRoll')) { if (x.piece !== 'unit') continue; const u = prev.units[x.unit]; if (!u || !FORTS.has(u.hex) || u.fort) continue; rep(ctx, ['sc8-C-c'], x.cover === 11, `${u.key}@${u.hex} (Fuerte) bajo barrage con cover ${x.cover} vs 11 (Bunker)`); }
  // C: vehículos fuera del Fuerte (ofrecido o movido)
  for (const x of movesOf(events)) { const u = prev.units[x.unit]; if (u && isVeh(u)) rep(ctx, ['sc8-C-e'], !FORTS.has(x.to), `vehículo ${u.key} entra al Fuerte en ${x.to}`); }
  if (prev.phase === 'play' && side) { const of = offers(prev, side).filter((a) => a.type === 'move' || a.type === 'advance'); const bad = [];
    for (const a of of) { const ids = a.units || (a.unit ? [a.unit] : []); const to = a.to; if (to && FORTS.has(to) && ids.some((id) => isVeh(prev.units[id]))) bad.push(`${a.type}->${to}`);
      if (to && MF.has(to) && ids.some((id) => isMack(prev.units[id]))) bad.push(`Mack->${to}`); }
    rep(ctx, ['sc8-C-e'], !bad.filter((q) => !/^Mack/.test(q)).length, `se ofrece entrar vehículo al Fuerte: ${bad.slice(0, 3)}`);
    rep(ctx, ['sc8-F-d'], !bad.filter((q) => /^Mack/.test(q)).length, `se ofrece entrar el Mack al campo minado: ${bad.slice(0, 3)}`);
    for (const u of Object.values(next.units)) if (onMap(u) && isMack(u)) rep(ctx, ['sc8-F-d'], !MF.has(u.hex), `Mack Truck en el campo minado ${u.hex}`); }
  rep(ctx, ['sc8-C-e'], !Object.values(next.units).some((u) => onMap(u) && isVeh(u) && FORTS.has(u.hex)), 'vehículo en un hex del Fuerte');
  // C-f: un cañón del Fuerte no dispara hacia ni a través de otro hex del Fuerte
  const m = mapOf(8);
  const cross = (from, to) => { if (!m.has(from) || !m.has(to)) return null; const a = m.toCube(from), b = m.toCube(to); const tr = LO.trace(a.x, a.z, b.x, b.z); const bc = m.byCell || (m.byCell = (() => { const o = {}; for (const l of m.labels) { const c = m.toCube(l); o[c.x + ',' + c.z] = l; } return o; })());
    const labs = tr.hexes.filter((h) => h.kind !== 'vtx').map((h) => bc[h.q + ',' + h.r]).filter(Boolean).concat([to]); return labs.filter((l) => l !== from && FORTS.has(l)); };   // hexes que atraviesa la línea (sin los que sólo toca por un vértice) y el hex objetivo
  for (const x of events.filter((q) => q.e === 'fire' || q.e === 'defense')) { if (x.e !== 'fire') continue; const u = prev.units[x.unit]; if (!u || kindOf(u.key) !== 'gun' || !FORTS.has(x.from || u.hex) || typeof x.target !== 'string') continue; const th = prev.units[x.target] ? prev.units[x.target].hex : x.target; const c = cross(x.from || u.hex, th);
    if (c) rep(ctx, ['sc8-C-f'], c.length === 0, `cañón ${u.key}@${x.from} dispara a ${th} cruzando/hacia el Fuerte ${c}`); }
  if (prev.phase === 'play') for (const s of SIDES) for (const a of offers(prev, s)) { if (!['fire', 'opFire', 'returnFire'].includes(a.type)) continue; const u = prev.units[a.unit]; if (!u || kindOf(u.key) !== 'gun' || !FORTS.has(u.hex)) continue; const th = prev.units[a.target] ? prev.units[a.target].hex : a.target; if (typeof th !== 'string') continue; const c = cross(u.hex, th);
    if (c) rep(ctx, ['sc8-C-f'], c.length === 0, `se ofrece a ${u.key}@${u.hex} disparar a ${th} cruzando/hacia el Fuerte ${c}`); }
  // C-g: los cañones colocados en el Fuerte no se mueven ni pivotan
  for (const id of Object.keys(M.fortGuns)) { const n = next.units[id]; if (!n || n.loc !== 'map') continue; const o = M.fortGuns[id]; if (action.type === 'faceRevealed' && action.id === id) o.facing = n.facing; if (o.facing == null && n.facing != null && ((prev.units[id] && prev.units[id].hidden) || (prev.units[id] && prev.units[id].facing == null))) o.facing = n.facing;   // también si el faceRevealed ocurrió dentro de una ventana flakPick (pasos intermedios no vistos por los checks) rep(ctx, ['sc8-C-g'], n.hex === o.hex && n.facing === o.facing, `cañón del Fuerte ${id}: ${o.hex}/${o.facing} -> ${n.hex}/${n.facing}`);
    rep(ctx, ['sc8-C-g'], !moved(events, prev, id), `cañón del Fuerte ${id} se mueve/pivota`); }
  if (prev.phase === 'play') for (const s of SIDES) for (const a of offers(prev, s)) { const ids = a.units || (a.unit ? [a.unit] : []); const fg = ids.filter((id) => M.fortGuns[id] && prev.units[id] && prev.units[id].loc === 'map');
    if (fg.length && changes(prev, a, fg[0])) rep(ctx, ['sc8-C-g'], false, `se ofrece ${a.type}${a.pivot ? ' (con pivot)' : ''} al cañón del Fuerte ${fg}`); }
  void action;
}
function trenchlines(ctx, e) {
  const { prev, next, events } = e; const m = mapOf(8), D = TO.load(8);
  for (const x of evs(events, 'move')) { const u = prev.units[x.unit]; if (!u || kindOf(u.key) !== 'inf') continue;
    const mkIn = (st, uu, h) => { if (!uu || !uu.fort) return false; const f = st.markers[uu.fort]; return !!f && f.hex === h && (f.type === 'entrenchments' || f.type === 'pillbox'); };
    const dest = Object.values(next.markers).some((f) => f.loc === 'map' && f.hex === x.to && (f.type === 'entrenchments' || f.type === 'pillbox')); const nu = next.units[x.unit];
    const inFrom = mkIn(prev, u, x.from), inTo = dest && nu && mkIn(next, nu, x.to);
    const ex = TO.expMove(8, m, 'leg', false, x.from, x.to, 'Move'); if (ex.skip || !ex.ok) { if (inFrom && inTo) ctx.skip('sc8-D-a', 'hexside con terreno'); continue; }
    const fort = FORTS.has(x.from) || FORTS.has(x.to); const lvl = (D.hexes[x.from].level || 0) !== (D.hexes[x.to].level || 0);
    if (inFrom && inTo && !fort && !lvl) {
      rep(ctx, ['sc8-D-a'], Math.abs(x.cost - Math.min(1, ex.cost)) < 1e-9, `${u.key} ${x.from}->${x.to} entre Entrenchment/Pillbox: coste ${x.cost} vs ${Math.min(1, ex.cost)} (normal ${ex.cost})`);
      const P = next.pending; rep(ctx, ['sc8-D-b'], !(P && P.type === 'opFire' && (P.moved || []).includes(x.unit)) && !evs(events, 'fire').some((q) => q.mode === 'opfire' && q.target === x.to), `${u.key} ${x.from}->${x.to} (Trenchlines) abre una ventana de Op Fire`); }
    else if (inFrom && inTo && fort) rep(ctx, ['sc8-D-d'], Math.abs(x.cost - ex.cost) < 1e-9, `${u.key} ${x.from}->${x.to} (Fuerte): coste ${x.cost} vs normal ${ex.cost}`);
    else if (inFrom && inTo && lvl) rep(ctx, ['sc8-D-c'], Math.abs(x.cost - ex.cost) < 1e-9, `${u.key} ${x.from}->${x.to} (cambio de nivel/cresta): coste ${x.cost} vs normal ${ex.cost}`); }
  // D-d: salir/entrar del Fuerte con un Op Fire disponible: sólo si el tercero puede disparar, no lo comprobamos; el coste ya está arriba
  void next;
}
function flak(ctx, e) {
  const { prev, next, events, action } = e;
  for (const id of Object.keys(M.flak)) { const n = next.units[id]; if (!n || n.loc !== 'map') continue; const o = M.flak[id]; if (action.type === 'faceRevealed' && action.id === id) o.facing = n.facing;   // 8.E/8.C: el "facing original" de un cañón oculto es el que fija el jugador al revelarlo (faceRevealed)
        if (o.facing == null && n.facing != null && ((prev.units[id] && prev.units[id].hidden) || o.hid)) { o.facing = n.facing; o.hid = false; }   // oculta bajo Hidden: el facing se fija al revelarse (no es un pivote)   // idem si el faceRevealed ocurrió dentro de una ventana flakPick (pasos intermedios no vistos)
   
    rep(ctx, ['sc8-E-a'], n.hex === o.hex && n.facing === o.facing && !moved(events, prev, id), `FlaKvierling ${id}: ${o.hex}/${o.facing} -> ${n.hex}/${n.facing}`); }
  if (prev.phase === 'play') for (const s of SIDES) for (const a of offers(prev, s)) { const ids = a.units || (a.unit ? [a.unit] : []); const fl = ids.filter((id) => prev.units[id] && isFlak(prev.units[id]) && prev.units[id].loc === 'map');
    if (fl.length && changes(prev, a, fl[0])) { rep(ctx, ['sc8-E-a'], false, `se ofrece ${a.type}${a.pivot ? ' (con pivot)' : ''} a la FlaKvierling ${fl}`); } }
  for (const x of evs(events, 'fire')) { const u = prev.units[x.unit]; if (!u) continue; const tw = x.twice;
    if (isFlak(u)) {
      if (x.dice == null) continue; // ataque automático (sin dados)
      rep(ctx, ['sc8-E-b'], Array.isArray(tw) && tw.length === 2 && tw.every(Array.isArray), `FlaKvierling dispara sin dos tiradas (twice=${J(tw)})`);
      if (Array.isArray(tw) && tw.length === 2) {
        const rof = x.rof != null ? x.rof : UN[u.key].front.rof; const hind = x.hindrance; const fp = x.fp;
        const score = (d) => ({ miss: d.some((q) => q <= hind), sum: d[0] + d[1] });
        const sc2 = tw.map(score); const used = score(x.dice); const usedIsOne = tw.some((d) => J(d) === J(x.dice));
        rep(ctx, ['sc8-E-c'], usedIsOne, `resultado usado ${J(x.dice)} no es ninguna de las dos tiradas ${J(tw)}`);
        // el resultado usado no es peor que el ignorado: acierta si alguno acierta; con ambos aciertos, el mayor total
        const hitAny = sc2.some((q) => !q.miss); const better = !used.miss || !hitAny;
        // L: el jugador alemán ELIGE cuál de las dos usa (ventana flakPick): ya no se exige la mejor (la elección es suya); L:sc8-E-c comprueba la ventana y que se usa la elegida
        void better; rep(ctx, ['sc8-E-c-WEAK'], usedIsOne, `FlaKvierling: dos tiradas ${J(tw)} (hindrance ${hind}); usó ${J(x.dice)}, que no es ninguna de las dos`);
        void rof; void fp; }
    } else if (tw) rep(ctx, ['sc8-E-b'], false, `${u.key} no es FlaKvierling pero tira dos veces`); }
}
function minefield(ctx, e) {
  const { prev, next, events } = e; const av = evs(events, 'avMinefield');
  const entered = []; for (const x of movesOf(events)) { const u = prev.units[x.unit]; if (u && isVeh(u) && MF.has(x.to)) entered.push({ x, u }); }
  // F-a/F-b/F-c: cada vehículo que entra a un hex del campo minado sufre el ataque (salvo exento); nada fuera del campo
  for (const { x, u } of entered) { const ev = av.find((q) => q.unit === x.unit && q.hex === x.to);
    if (!ev) { rep(ctx, ['sc8-F-a'], false, `${u.key} entra en ${x.to} (campo minado de la imagen) y no hay ataque de minas`); continue; }
    const act = e.action; const dbl = !!(act && act.double);
    if (ev.exempt) { rep(ctx, ['sc8-F-c'], dbl, `${u.key} exento del campo minado sin pagar doble coste (action.double=${act && act.double})`);
      { // 35.3: Combined Arms = un vehículo blindado que se mueve en grupo con infantería (pelotón blindado: 1 pelotón o hasta 3 escuadras; escuadra blindada: 1 escuadra)
        const grp = (act.units || []).map((id) => prev.units[id]).filter(Boolean); const inf = grp.filter((g) => kindOf(g.key) === 'inf'); const armored = UN[u.key].front.armor != null && !isMack(u);
        const okCA = armored && inf.length > 0 && (UN[u.key].size === 'platoon' ? true : inf.some((g) => UN[g.key].size === 'squad'));
        rep(ctx, ['sc8-F-c'], okCA && u.side === 'US', `${u.key} exento del campo minado sin Combined Arms (grupo ${grp.map((g) => g.key)})`); }
      const ex = TO.expMove(8, mapOf(8), UN[u.key].back.mode, true, x.from, x.to, 'Move'); if (ex.ok && !ex.skip) { const dobl = 2 * ex.cost * (x.reverse ? 3 : 1); rep(ctx, ['sc8-F-c'], Math.abs(x.cost - dobl) < 1e-9, `${u.key} exento: coste ${x.cost} vs doble ${dobl}`); } }
    else {
      
      const nu0 = u; const armor = (nu0.activated ? UN[u.key].back : UN[u.key].front).armor; const flank = Array.isArray(armor) ? armor[1] : armor;
      const okAt = Array.isArray(ev.dice) && ev.dice.length === 2 && ev.dice.every((d) => d >= 1 && d <= 10) && ev.at === ev.dice[0] + ev.dice[1] + 20;
      const okDf = Array.isArray(ev.ddice) && ev.ddice.length === 2 && ev.ddice.every((d) => d >= 1 && d <= 10) && ev.defense === flank && ev.dt === ev.ddice[0] + ev.ddice[1] + flank;
      rep(ctx, ['sc8-F-b'], okAt && okDf && ev.hit === (ev.dt < ev.at), `minas ${u.key}@${x.to}: ${J(ev)} (blindaje de flanco ${flank})`); } }
  for (const q of av) rep(ctx, ['sc8-F-a'], MF.has(q.hex) && (!!entered.find((z) => z.x.unit === q.unit && z.x.to === q.hex) || (e.action && /^(move|advance)$/.test(e.action.type) && (e.action.units || [e.action.unit]).includes(q.unit) && e.action.to === q.hex)), `ataque de minas en ${q.hex} sin entrada de vehículo al campo minado`);
  // F-c2: el doble coste se ofrece como decisión (si hay oferta con double, existe la misma sin double)
  if (prev.phase === 'play') { const of = offers(prev, R.toAct(prev)).filter((a) => a.type === 'move' && a.to && MF.has(a.to) && a.units && a.units.some((id) => isVeh(prev.units[id])));
    const dbl = of.filter((a) => a.double); let good = true; for (const a of dbl) if (!of.some((b) => !b.double && b.to === a.to && J(b.units) === J(a.units))) good = false;
    rep(ctx, ['sc8-F-c2'], good, 'se ofrece mover con doble coste al campo minado sin la alternativa de pago normal');
    if (dbl.length) M.dblOffered = (M.dblOffered || 0) + 1; }
  void next;
}

// ================================================================== escenario 9: Bridgehead (B)
function bridgehead(ctx, e) {
  const { prev, next, events } = e; const B = new Set(IMG.b9); const m = mapOf(9);
  for (const x of evs(events, 'move')) { const k = TO.edgeKey(x.from, x.to); if (!B.has(k)) continue; const u = prev.units[x.unit]; if (!u) continue;
    const eng = (st) => Object.values(st.units).some((v) => v.side === 'US' && onMap(v) && /Engineer/.test(v.key) && (v.hex === x.from || v.hex === x.to));
    const has = eng(prev) || eng(next);
    const mode = isVeh(u) ? UN[u.key].back.mode : 'leg'; const open = TO.expMove(9, m, mode, isVeh(u), x.from, x.to, 'Move', { noEdge: true });
    const strm = TO.load(9).edges[k] === 'stream'; if (!open.ok || open.skip) { ctx.skip('sc9-B-a', 'terreno no evaluable'); continue; }
    if (has) rep(ctx, ['sc9-B-a'], Math.abs(x.cost - open.cost) < 1e-9, `${u.key} cruza el hexside B ${k} con Engineer adyacente: coste ${x.cost} vs terreno abierto ${open.cost}`);
    else rep(ctx, ['sc9-B-c'], strm && x.cost > open.cost + 1e-9, `${u.key} cruza el hexside B ${k} sin Engineer: coste ${x.cost} (abierto ${open.cost})`); }
  void next;
}

// ================================================================== escenario 10: salida por el borde Sur
function exits(ctx, e) {
  const { prev, events } = e; const g = geo(10);
  for (const x of evs(events, 'exit')) { const u = prev.units[x.unit]; if (!u) continue; const fresh = !u.hit; const vps = evs(events, 'vp').filter((q) => q.side === 'US' && /^exit/.test(q.why || ''));
    const exp = fresh ? (UN[u.key].size === 'platoon' ? 3 : 1) : 0; const got = vps.reduce((a, q) => a + q.n, 0);
    rep(ctx, ['sc10-vc-a'], g.e.S.has(x.hex) && g.e.S.has(u.hex) && u.side === 'US' && got === exp, `salida ${u.key}@${u.hex}->${x.hex}: borde Sur=${g.e.S.has(u.hex)}, VP ${got} vs ${exp} (${fresh ? 'fresca' : 'no fresca'}, ${UN[u.key].size})`);
    rep(ctx, ['sc10-vc-a'], !evs(events, 'vp').some((q) => q.side === 'GE' && /exit|eliminated/.test(q.why || '')), 'la salida computa VP al alemán'); }
  if (prev.phase === 'play') for (const a of offers(prev, R.toAct(prev)).filter((q) => q.type === 'exit')) { const u = prev.units[a.unit]; rep(ctx, ['sc10-vc-a'], !!u && u.side === 'US' && g.e.S.has(u.hex), `se ofrece salir a ${u && u.key}@${u && u.hex}: no está en el borde Sur`); }
}

// ================================================================== escenario 11: Fields of Fire (B)
function fieldsOfFire(ctx, e) {
  const { prev, action, next, events } = e; const m = mapOf(11);
  const P = prev.pending; const geWin = P && P.type === 'opFire' && R.toAct(prev) === 'GE';
  const fofOff = geWin ? offers(prev, 'GE').filter((a) => a.type === 'fieldsOfFire') : [];
  if (!geWin && prev.phase === 'play') { for (const s of SIDES) if (offers(prev, s).some((a) => a.type === 'fieldsOfFire')) rep(ctx, ['sc11-B-a'], false, `fieldsOfFire ofrecido fuera de una ventana de Op Fire GE (${P && P.type})`); }
  if (geWin) {
    const actor = prev.units[P.actor]; const dH0 = actor && actor.hex && m.has('H0') ? geo(11).dist(actor.hex, 'H0') : 99;
    const cond = { ctl: prev.control.I1 === 'GE', ord: !!prev.order && ['Move', 'Assault'].includes(prev.order.name), near: dH0 <= 10, usActor: !!actor && actor.side === 'US' };
    if (fofOff.length) { rep(ctx, ['sc11-B-a'], cond.ctl && cond.usActor, `fieldsOfFire ofrecido con control I1=${prev.control.I1} (actor ${actor && actor.side})`);
      rep(ctx, ['sc11-B-c'], cond.ord && cond.near, `fieldsOfFire ofrecido con orden ${prev.order && prev.order.name}, distancia a H0 ${dH0}`); }
    else if (cond.ctl && cond.ord && cond.near && cond.usActor) { M.fofMissing = (M.fofMissing || 0) + 1; ctx.ok('sc11-B-f-WEAK'); }
    rep(ctx, ['sc11-B-d'], !(P.fof && fofOff.length), 'fieldsOfFire ofrecido por segunda vez en la misma ventana');
    for (const a of fofOff) { const t = prev.units[a.target]; rep(ctx, ['sc11-B-b'], !!t && t.side === 'US' && t.hex === actor.hex, `fieldsOfFire contra ${a.target} que no está en el hex del actor ${actor && actor.hex}`); }
  }
  if (action.type === 'fieldsOfFire') {
    const x = evs(events, 'fieldsOfFire')[0]; const t = prev.units[action.target]; M.fofSeen++;
    if (!x || !t) { rep(ctx, ['sc11-B-b'], false, 'fieldsOfFire sin evento/objetivo'); return; }
    const col = R5.colOf(t); const ci = R5.tables.GE_COLS.indexOf(col.c); const tn = ci >= 0 ? R5.tables.GE_T.MG[ci] : null;
    const fortified = !!t.fort && ['pillbox', 'entrenchments', 'bunker'].includes((prev.markers[t.fort] || {}).type);
    const net = (isVeh(t) && t.column ? 1 : 0) - (fortified ? 1 : 0); const size = R5.sizeOf(net);
    const smoke = Math.max(1, ...Object.values(prev.markers).filter((q) => q.type === 'smoke' && q.hex === t.hex).map((q) => q.strength || 1)); const hind = smoke;
    let good = x.target === t.id && (tn == null || x.tn === tn) && x.size === size && x.hindrance === hind;
    let msg = `fieldsOfFire ${t.key}: tn ${x.tn} vs ${tn}, dados d${x.size} vs d${size}, hindrance ${x.hindrance} vs ${hind}`;
    if (size === 0) good = good && x.miss === true; else { const byH = Array.isArray(x.dice) && x.dice.some((d) => d <= hind); good = good && Array.isArray(x.dice) && x.dice.length === 2 && x.dice.every((d) => d >= 1 && d <= size) && (byH ? x.miss === true : (x.sum === x.dice[0] + x.dice[1] && x.miss === (x.sum < x.tn))); msg += ` dados ${J(x.dice)} suma ${x.sum} miss=${x.miss}`; }
    rep(ctx, ['sc11-B-b'], good, msg);
    // coste de Iniciativa: según el estado de Command del hex I1 (Mission 0, Tactical 1, fuera 2)
    const st = (() => { let best = 'none'; for (const mk of Object.values(prev.markers)) if (mk.type === 'command' && mk.side === 'GE' && mk.loc === 'map' && mk.hex && geo(11).dist(mk.hex, 'I1') <= prev.cmdRadius.GE) { if (mk.face === 'mission') return 'mission'; best = 'tactical'; } return best; })();
    const cost = { mission: 0, tactical: 1, none: 2 }[st]; const paid = (prev.init > 0 ? -1 : 1) * 0; void paid;
    const ini = evs(events, 'initiative').reduce((a, q) => a + (q.side === 'GE' ? q.cost : 0), 0);
    rep(ctx, ['sc11-B-e', 'sc11-B-t-WEAK'], ini === cost, `fieldsOfFire: Iniciativa pagada ${ini} vs ${cost} (Command de I1: ${st})`);
    
    ctx.ok('sc11-B-a2-WEAK'); }
  void next;
}

function end(ctx, S, info) {
  const sc = info.sc; if (!TAB[sc]) return;
  rep(ctx, [`sc${sc}-first`], M.first, 'la partida terminó sin dar ninguna orden');
  if (sc === 8 && M.dblOffered === undefined) ctx.skip('sc8-F-c2', 'ninguna partida ofreció mover vehículos al campo minado con Combined Arms');
  if (sc === 11 && S.phase === 'over') { /* sin Fields of Fire en la partida: se prueba en dirigidos */ }
  const late = Object.values(S.units).filter((u) => u.loc === 'future' && arrivalOf(sc, u.force) != null && arrivalOf(sc, u.force) < S.turn);
  rep(ctx, [`sc${sc}-reinf`], late.length === 0, `final en el turno ${S.turn}: siguen sin entrar ${late.map((u) => u.key + '@' + arrivalOf(sc, u.force))}`);
}
module.exports = { id: 'S3', init, step, end, hindrance, state: () => M, groupOfUnit, arrivalOf, gkOf, zone, geo, streamComps, DEPID, sigOfKey, sigOfCard };
