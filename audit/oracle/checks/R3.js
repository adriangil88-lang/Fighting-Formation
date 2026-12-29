'use strict';
// Oráculo independiente — bloque R3: rulebook.txt 1425-1800 (24 terreno, 25 abandonar cañones y vehículos) + TERRAIN CHART (p. 27).
// Cláusulas: audit/oracle/clauses/R3.md (fuente R3.src.js). Lo esperado sale del TEXTO/Chart (lib/terrain_oracle.js) y de datos de entrada (data/terrain/*.json, units.json).
// Del motor se usan SÓLO: R.legalActions/R.apply (observar qué se ofrece/acepta), movement.stepInfo y API.L.hasLOS (consultas puras, para compararlas con la tabla propia
// en TODOS los hexes de los 14 mapas) y R.apply con estado/mapa modificado (pruebas metamórficas de 24.56 y 24.102: se compara el motor consigo mismo, sin copiar fórmulas).
const R = require('../../../engine/rules');
const C = require('../../../engine/core');
const HX = require('../../../engine/hex');
const MV = require('../../../engine/movement');
const UN = require('../../../engine/units.json');
const LO = require('../lib/los_oracle');
const TO = require('../lib/terrain_oracle');

const evs = (events, t) => events.filter((e) => e.e === t);
const rep = (ctx, ids, good, msg) => { const a = [].concat(ids); if (good) a.forEach((i) => ctx.ok(i)); else ctx.viol(a[0], msg + (a.length > 1 ? ' [' + a.slice(1).join(',') + ']' : '')); };
const _maps = {}; const mapOf = (n) => _maps[n] || (_maps[n] = HX.loadMap(n));
const oth = (s) => (s === 'US' ? 'GE' : 'US');
const kindOf = (key) => UN[key] && UN[key].kind;
const isVehU = (u) => kindOf(u.key) === 'veh';
const modeOf = (u) => UN[u.key].back.mode;
const onMap = (u) => u.loc === 'map' && u.hex;
const LAD = [0, 6, 8, 10, 12, 20]; // tamaño de dado de la escala auto-fallo / 2d6 / 2d8 / 2d10 / 2d12 / 2d20 (reglas de las tablas: cada 1D sube/baja un paso)
const near = (a, b) => Math.abs(a - b) < 1e-9;
const constRng = (v) => { const f = () => v; f.getState = () => 1; f.setState = () => {}; return f; };
const G = { staticDone: false };

// ------------------------------------------------------------------ cover esperado (Chart + 24.3 + 24.6 + 24.102)
const hexSideCoverHexes = {}; // por mapa: hexes con algún hexside con cover directo (bocage/muro/obstáculo): P1 (Playbook 42), se omiten
function sideCoverHexes(n) { if (hexSideCoverHexes[n]) return hexSideCoverHexes[n]; const o = new Set(); const D = TO.load(n); for (const k of Object.keys(D.edges)) if (['bocage', 'wall', 'tankObstacle'].includes(D.edges[k])) k.split('|').forEach((h) => o.add(h)); return (hexSideCoverHexes[n] = o); }
function expCover(S, hex, o) { // o: {moving, barrage, column}
  const h = TO.load(S.map).hexes[hex]; const st = TO.stats(h);
  let c = (o.barrage && st.barrage != null) ? st.barrage : st.cover;
  if (o.moving && st.moving != null) c = st.moving;
  if (o.column && c > 0) c = 0;
  return c;
}
const movingNow = (S, u) => !!(u.activated && S.order && (S.order.name === 'Move' || S.order.name === 'Assault'));

// ------------------------------------------------------------------ init + estáticos
function init(ctx, S, info) {
  { const T0 = new Set(Object.values(TO.load(S.map).hexes).map((h) => h.type)); rep(ctx, '24.10-b-WEAK', ![...T0].some((t) => /marsh|swamp/i.test(String(t))), `el mapa ${S.map} tiene terreno de pantano (24.10-b ya aplicable): hace falta un check exacto`); } // 24.10-b: sin pantano en los datos la regla no se ejercita
  if (!G.staticDone) { G.staticDone = true; staticData(ctx); staticMoves(ctx); staticLOS(ctx); }
  columnInvariants(ctx, S, 'init');
}
function staticData(ctx) {
  const types = new Set(Object.keys(TO.TYPE));
  for (let n = 0; n <= 13; n++) { const D = TO.load(n); let bad = '';
    for (const [lab, h] of Object.entries(D.hexes)) {
      if (!types.has(h.type)) bad += ` ${lab}:tipo ${h.type}`;
      if (!Number.isInteger(h.level) || h.level < -1 || h.level > 4) bad += ` ${lab}:nivel ${h.level}`;
      if (h.craters && h.type !== 'open') bad += ` ${lab}:cráter sobre ${h.type}`;
      if (h.centerOnArtwork && !TO.TYPE[h.type].centerBlocks) bad += ` ${lab}:centro sobre arte en ${h.type}`;
      for (const s of D.fas[lab] || []) { if (!TO.needsColumn(h)) bad += ` ${lab}:fullArtworkSide en ${h.type}`; if ((h.roadSides || []).includes(s)) bad += ` ${lab}:fullArtworkSide ${s} coincide con carretera`; }
    }
    rep(ctx, ['24.5-a', '24.1-h', '24.1-c-WEAK', '24.1-f-WEAK', '24.5-c-WEAK', '24.91-a'], !bad, `datos mapa ${n}:${bad.slice(0, 300)}`);
    // 24.8-f: lados de carretera compartidos
    const m = mapOf(n); let rb = '', lvlBad = '', crest = 0;
    for (const lab of m.labels) { const a = D.hexes[lab]; if (!a) continue;
      for (const nb of m.neighbors(lab, { onMapOnly: true })) { const b = D.hexes[nb.label]; if (!b) continue;
        const sa = (a.roadSides || []).includes(TO.DIRN[nb.dir]), sb = (b.roadSides || []).includes(TO.DIRN[TO.opp(nb.dir)]);
        if (sa !== sb) rb += ` ${lab}-${nb.label}`;
        if (Math.abs((a.level || 0) - (b.level || 0)) > 2) lvlBad += ` ${lab}-${nb.label}`;
        if ((b.level || 0) < (a.level || 0)) crest++; } }
    rep(ctx, '24.8-f', !rb, `mapa ${n}: carretera no simétrica en${rb.slice(0, 200)}`);
    rep(ctx, ['24.511-b-WEAK'], !lvlBad, `mapa ${n}: saltos de nivel > 2 en${lvlBad.slice(0, 200)}`);
    if (Object.values(D.hexes).some((h) => h.level)) rep(ctx, '24.511-a-WEAK', crest > 0, `mapa ${n}: con niveles pero sin ningún hex de borde (crest aproximado)`);
  }
}
// ---- movimiento estático: todos los pares de hexes adyacentes de los 14 mapas, 3 modos, Move y Advance
function staticMoves(ctx) {
  const mk = (mode) => Object.keys(UN).find((k) => UN[k].kind === 'veh' && UN[k].size === 'squad' && UN[k].back.mode === mode);
  const keyInf = Object.keys(UN).find((k) => UN[k].kind === 'inf' && UN[k].size === 'squad' && UN[k].side === 'US' && UN[k].back.mode === 'leg');
  const keys = { leg: keyInf, track: mk('track'), wheel: mk('wheel') };
  let S0 = R.createState(0, { seed: 1 }); S0 = JSON.parse(JSON.stringify(S0));
  let n_ok = 0;
  for (let n = 0; n <= 13; n++) {
    const S = JSON.parse(JSON.stringify(S0)); S.map = n; S.units = {}; S.markers = {}; S.breaches = {}; S.scenario = 0; S.special = {};
    const m = mapOf(n), D = TO.load(n); const us = {};
    for (const mode of ['leg', 'track', 'wheel']) { us[mode] = C.spawnUnit(S, keys[mode], 'US', m.labels[0], { facing: 0, mp: 99, loc: 'map' }); }
    const bad = {}; const note = (id, msg) => { (bad[id] = bad[id] || []).push(msg); };
    for (const from of m.labels) { const a = D.hexes[from]; if (!a) continue;
      for (const nb of m.neighbors(from, { onMapOnly: true })) { const to = nb.label; const b = D.hexes[to]; if (!b) continue;
        for (const mode of ['leg', 'track', 'wheel']) { const u = us[mode]; const veh = mode !== 'leg';
          const ex = TO.expMove(n, m, mode, veh, from, to, 'Move'); if (ex.skip) { ctx.skip('24.2-c', 'hexside con terreno (' + ex.skip + '): P1'); continue; }
          u.hex = from; u.facing = nb.dir; u.column = veh && TO.needsColumn(a);
          const r = MV.stepInfo(S, u, to, 'Move'), ra = MV.stepInfo(S, u, to, 'Advance');
          const ids = idsFor(ex, mode, a, b);
          const lab = `mapa ${n} ${from}->${to} ${mode}`;
          if (ex.ok) {
            if (!r.ok) { note(ids[0], `${lab}: el motor rechaza (${r.why}); esperado coste ${ex.cost}`); continue; }
            if (!near(r.cost, ex.cost)) { note(ids[0], `${lab}: coste ${r.cost} esperado ${ex.cost} (${ex.kind}${ex.up ? ' +nivel ' + ex.up : ''})`); continue; }
            if (veh && r.column !== ex.column) { note('24.10-a', `${lab}: column=${r.column} esperado ${ex.column}`); continue; }
            if (!ra.ok) { note('24.2-d', `${lab}: Advance rechazado en terreno transitable (${ra.why})`); continue; }
            n_ok++; ids.forEach((i) => ctx.ok(i)); if (ex.cost >= 2) ctx.ok('24.2-d'); if (veh) ctx.ok('24.10-a');
          } else {
            if (r.ok) { note(ids[0], `${lab}: el motor acepta (coste ${r.cost}) un hex ${ex.why}`); continue; }
            if (ra.ok) { note('24.2-e', `${lab}: Advance acepta un hex ${ex.why}`); continue; }
            ids.forEach((i) => ctx.ok(i)); ctx.ok('24.2-e'); }
        } } }
    for (const id of Object.keys(bad)) ctx.viol(id, `${bad[id].length} pares, p. ej. ${bad[id].slice(0, 3).join(' | ')}`);
  }
  void n_ok;
}
function idsFor(ex, mode, a, b) {
  const L = { leg: 0, track: 1, wheel: 2 }[mode]; const out = [];
  if (ex.kind === 'art') out.push('24.91-a'); else if (/center/.test(ex.kind || '')) out.push('24.9-c', '24.9-d');
  else if (ex.kind === 'road') out.push('24.8-b', '24.8-c', '24.1-g');
  else if (ex.kind === 'open') out.push('24.6-b', '24.6-a');
  else if (ex.kind === 'rough') out.push(['24.7-a', '24.7-b', '24.7-c'][L]);
  else if (ex.kind === 'building') out.push(['24.9-b', '24.9-c', '24.9-d'][L]);
  else out.push('24.2-c');
  if (ex.up) out.unshift(mode === 'leg' ? '24.55-a' : '24.55-b'); else if ((b.level || 0) < (a.level || 0)) out.push('24.55-c');
  if (ex.up === 2 && mode !== 'leg') out.push('24.55-d');
  if (ex.kind === 'building' && b.road && ex.along !== true) out.push('24.8-c');
  out.push('24.2-a', '24.2-b', '24.1-b', '24.5-d'); if (b.type === 'building' || b.type === 'woods') out.push('24.1-d'); if (b.type === 'open') out.push('24.1-e');
  return out;
}
// ---- LOS con elevación: motor (API.L.hasLOS) vs geometría propia, pares con niveles distintos de 0
function staticLOS(ctx) {
  let L; try { L = R.API.L; } catch (e) { L = null; } if (!L) { ctx.skip('24.513-a', 'API.L no disponible'); return; }
  let seed = 424242; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let n = 0; n <= 13; n++) { const D = TO.load(n); if (!Object.values(D.hexes).some((h) => h.level)) continue; const m = mapOf(n), labs = m.labels; const cnt = {};
    for (let i = 0; i < labs.length; i++) for (let j = 0; j < labs.length; j++) { if (i === j) continue; const A = labs[i], B = labs[j]; const d = m.distance(A, B); if (d > 9) continue;
      if (d > 2 && rnd() > 0.10) continue;
      const smoke = {}; if (rnd() < 0.4) for (let k = 0; k < 2; k++) smoke[labs[Math.floor(rnd() * labs.length)]] = rnd() < 0.5 ? 5 : 2;
      const o0 = LO.evalLOS(m, A, B, smoke); if (!o0.elev) continue;
      compareElev(ctx, L, m, n, A, B, smoke, 'estático', cnt); }
    for (const id of Object.keys(cnt)) ctx.viol(id, `mapa ${n}: ${cnt[id].n} pares, p. ej. ${cnt[id].ex.slice(0, 3).join(' | ')}`); }
}
function compareElev(ctx, L, m, n, A, B, smoke, tag, cnt) {
  const o = TO.evalLOSE(m, A, B, smoke), e = L.hasLOS(m, A, B, { smoke }), e2 = L.hasLOS(m, B, A, { smoke });
  const lab = `${tag} mapa ${n} ${A}(${m.get(A).terrain.level})->${B}(${m.get(B).terrain.level}) smoke ${JSON.stringify(smoke)}`;
  const bad = (id, msg) => { const c = cnt[id] = cnt[id] || { n: 0, ex: [] }; c.n++; if (c.ex.length < 4) c.ex.push(`${lab}: ${msg}`); };
  if (e.los !== e2.los || (e.los && e.hindrance !== e2.hindrance)) { bad('23.1-f', `no recíproca ${e.los}/${e.hindrance} vs ${e2.los}/${e2.hindrance}`); return; }
  if (e.los && o.blockedDef) { bad(o.why || '24.52-a', `el motor ve a través (${o.why})`); return; }
  if (!e.los && !o.blockedMaybe) { bad('24.4-d', `el motor bloquea sin causa (${e.reason})`); return; }
  if (e.los) {
    if (e.hindrance < o.lo) { bad(o.loS >= o.lo && Object.keys(smoke).length && o.loS === o.lo && o.lo >= 2 && e.hindrance < o.loS ? '24.54-c' : '24.4-c', `hindrance ${e.hindrance} < ${o.lo}`); return; }
    if (e.hindrance > o.hi) { bad('24.54-a', `hindrance ${e.hindrance} > ${o.hi} (terreno de nivel inferior o no tocado)`); return; }
    if (Object.keys(smoke).length && o.loS >= 2 && e.hindrance >= o.loS) ctx.ok('24.54-c');
    ctx.ok('24.4-c'); ctx.ok('24.4-a'); ctx.ok('24.54-b'); if (o.lo === 1 && e.hindrance === 1) { ctx.ok('24.4-d'); ctx.ok('24.6-c'); } if (o.lo === 2 && e.hindrance === 2) ctx.ok('24.7-e');
  } else { if (o.why === '24.513-a') ctx.ok('24.513-a'); if (o.why === '24.53-a') { ctx.ok('24.53-a'); ctx.ok('24.53-b'); ctx.ok('24.9-g'); } if (o.why === '24.52-a') { ctx.ok('24.52-a'); ctx.ok('24.9-g'); } ctx.ok('24.4-b'); ctx.ok('24.4-a'); }
  if (o.blockedDef && !e.los) { ctx.ok(o.why || '24.52-a'); ctx.ok('24.5-b'); }
  ctx.ok('24.52-c-WEAK'); ctx.ok('24.8-e-WEAK'); if (e.los && !o.crestMaybe && m.crest) { ctx.ok('24.512-a-WEAK'); ctx.ok('24.512-b-WEAK'); }
  ctx.ok('24.511-a-WEAK');
}

// ------------------------------------------------------------------ invariantes de Columna (24.10, 24.91, 24.102)
function columnInvariants(ctx, S, tag) {
  const D = TO.load(S.map); const load = {};
  for (const u of Object.values(S.units)) { if (!onMap(u) || !isVehU(u) || u.hidden) continue; const h = D.hexes[u.hex]; if (!h) continue; // oculta bajo marcador Hidden: se coloca al revelarse (Sighting/Hidden: 6.x)
    const need = TO.needsColumn(h);
    rep(ctx, ['24.10-a', '24.91-b', '24.101-b'], !!u.column === need, `${tag}: ${u.id} ${u.key} en ${u.hex} (${h.type}) column=${u.column} esperado ${need}`);
    if (u.column) load[u.hex] = (load[u.hex] || 0) + (UN[u.key].size === 'platoon' ? 3 : 1); }
  for (const hx of Object.keys(load)) rep(ctx, ['24.102-a', '24.102-b'], load[hx] <= 3, `${tag}: carga En Columna ${load[hx]} > 3 en ${hx}`);
  // 24.102-c: la infantería y los cañones del hex no cuentan: ningún no-vehículo En Columna
  const nonVeh = Object.values(S.units).filter((u) => onMap(u) && !isVehU(u) && u.column);
  rep(ctx, '24.102-c', nonVeh.length === 0, `${tag}: infantería/cañón con column=true: ${nonVeh.map((u) => u.id)}`);
}

// ------------------------------------------------------------------ step
function step(ctx, e) {
  let eff = e;
  if (e.action.type === 'fateReroll' && e.prev.lastRoll) { const L = e.prev.lastRoll; eff = { prev: JSON.parse(L.pre), action: L.action, next: e.next, events: e.events, side: L.side, n: e.n, sc: e.sc }; }
  columnInvariants(ctx, e.next, 'paso');
  moves(ctx, eff); covers(ctx, eff); fireProbe(ctx, eff); meleeProbe(ctx, eff); rallies(ctx, eff); abandon(ctx, eff); losElev(ctx, eff);
}
const forts = (S, hex) => Object.values(S.markers).some((m) => m.hex === hex && (m.type === 'wire' || m.type === 'roadblock' || m.type === 'commTrenchMarker'));
function moves(ctx, eff) {
  const { prev, next, events, action } = eff; const m = mapOf(prev.map);
  for (const x of evs(events, 'move')) { const u = prev.units[x.unit]; if (!u) continue;
    if (u.insideCrater || action.breach) { ctx.skip('24.2-c', 'cráter interior / brecha: P1'); continue; }
    if (forts(prev, x.from) || forts(prev, x.to)) { ctx.skip('24.2-c', 'Wire/Roadblock/trinchera: P2'); continue; }
    const mode = modeOf(u), veh = isVehU(u); const ex = TO.expMove(prev.map, m, mode, veh, x.from, x.to, 'Move');
    if (ex.skip) { ctx.skip('24.2-c', 'hexside con terreno: P1'); continue; }
    if (!ex.ok) { ctx.viol(idsFor(ex, mode, TO.load(prev.map).hexes[x.from], TO.load(prev.map).hexes[x.to])[0], `move de ${x.unit} ${x.from}->${x.to} (${mode}) a un hex ${ex.why}`); continue; }
    const exp = ex.cost * (x.reverse ? 3 : 1);
    const ids = idsFor(ex, mode, TO.load(prev.map).hexes[x.from], TO.load(prev.map).hexes[x.to]);
    if (!near(x.cost, exp)) { ctx.viol(ids[0], `move ${x.unit} ${x.from}->${x.to} (${mode}${x.reverse ? ' marcha atrás' : ''}): coste ${x.cost}, esperado ${exp} (${ex.kind}${ex.up ? ' +nivel ' + ex.up : ''})`); continue; }
    ids.forEach((i) => ctx.ok(i));
    rep(ctx, '24.2-c', near(x.mp, Math.max(0, u.mp - exp)), `move ${x.unit}: MP ${u.mp} -> ${x.mp} con coste ${exp}`);
    if (veh) { const nu = next.units[x.unit]; if (nu && onMap(nu) && nu.hex === x.to) rep(ctx, ['24.101-b', '24.10-a'], !!nu.column === ex.column, `move ${x.unit}: En Columna ${nu.column} esperado ${ex.column}`); } }
  // Advance: sin MP; no entra en terreno impasable
  for (const x of evs(events, 'advance')) { const u = prev.units[x.unit]; if (!u || !x.to || x.to === x.from) continue; /* to=null/igual: sólo pivote */ const nu = next.units[x.unit];
    if (u.insideCrater) continue;
    const mode = modeOf(u), veh = isVehU(u); const ex = TO.expMove(prev.map, m, mode, veh, x.from, x.to, 'Advance');
    if (ex.skip) { ctx.skip('24.2-d', 'hexside con terreno: P1'); continue; }
    rep(ctx, ['24.2-e'], !!ex.ok, `advance de ${x.unit} ${x.from}->${x.to} a un hex ${ex.why}`);
    if (nu) rep(ctx, '24.2-d', near(nu.mp, u.mp), `advance ${x.unit}: MP ${u.mp} -> ${nu.mp} (el Advance no gasta MP)`); }
}
function covers(ctx, eff) {
  const { prev, events } = eff; const n = prev.map; const D = TO.load(n); const sc = sideCoverHexes(n);
  const check = (kind, ev, hex, u) => {
    const h = D.hexes[hex]; if (!h) return;
    if (u && (u.fort || u.insideCrater)) { // 24.3-e: una sola instancia: el cover con fortificación es el de UNA (nunca terreno + fort)
      rep(ctx, '24.3-e', ev.cover <= 11 && ev.cover >= (kind === 'barrage' ? 0 : expCover(prev, hex, { column: u.column })), `${kind} ${u.id} en fortificación: cover ${ev.cover} fuera de lo posible (no acumulable)`); return; }
    if (kind === 'direct' && sc.has(hex)) { ctx.skip('24.3-c', 'hexside con cover directo: P1'); return; }
    const mv = u ? movingNow(prev, u) : false; const col = !!(u && isVehU(u) && u.column);
    const exp = expCover(prev, hex, { moving: mv, barrage: kind === 'barrage', column: col });
    const ca = u && !isVehU(u) && kindOf(u.key) === 'inf' && mv && exp < 0; // 35.3 (Chart: "-1 can be negated by rule 35.3")
    let good = ev.cover === exp || (ca && ev.cover === 0);
    if (!good && prev.scenario === 8 && h.type === 'building' && u && ev.cover === (kind === 'barrage' ? 11 : 8)) { good = true; (G.s8 = G.s8 || new Set()).add(hex); ctx.ok('24.9-f-s8-WEAK'); } // 8.C Fort: edificios con el cover de un Bunker (los 10 hexes sólo constan en la imagen)
    const ids = ['24.3-a', kind === 'barrage' ? '24.3-b' : '24.3-c', '24.3-e'];
    if (h.type === 'building') ids.push('24.9-f'); if (h.type === 'rough') ids.push('24.7-d'); if (h.type === 'open') ids.push('24.6-d', '24.3-f'); if (h.road) ids.push('24.8-d'); if (col) ids.push('24.102-f');
    rep(ctx, col && ev.cover !== exp ? '24.102-f' : ids, good, `${kind} sobre ${u ? u.id + ' ' + u.key : ev.marker} en ${hex} (${h.type}${h.craters ? '+cráter' : ''}${mv ? ', activada para ' + prev.order.name : ''}${col ? ', En Columna' : ''}): cover ${ev.cover}, esperado ${exp}`); };
  for (const x of evs(events, 'defense')) { if (x.unit) { const u = prev.units[x.unit]; if (u && onMap(u)) check('direct', x, u.hex, u); else if (u) ctx.skip('24.3-c', 'unidad fuera del mapa'); } else if (x.marker) { const mk = prev.markers[x.marker]; if (mk && mk.hex) check('direct', x, mk.hex, null); } }
  for (const x of evs(events, 'barrageRoll')) { if (x.piece === 'fort') { rep(ctx, '24.3-b', x.cover === 0, `barrage sobre fortificación ${x.marker}: cover ${x.cover} (las fortificaciones nunca reciben cover)`); continue; }
    if (x.unit) { const u = prev.units[x.unit]; if (u && onMap(u)) check('barrage', x, x.hex, u); } else if (x.marker) check('barrage', x, x.hex, null); }
}
function fireProbe(ctx, eff) {
  const { prev, events, action } = eff; if (!['fire', 'opFire', 'returnFire'].includes(action.type)) return;
  const f = evs(events, 'fire').find((x) => x.unit === action.unit); if (!f || f.mode === 'assetShot') return;
  const u = prev.units[f.unit]; if (!u || !f.from || !f.target) return; const m = C.getMap(prev);
  if (!m.has(f.from) || !m.has(f.target)) return;
  const ls = m.get(f.from).terrain.level || 0, lt = m.get(f.target).terrain.level || 0; if (ls === lt) return;
  const tt = m.get(f.target).terrain, old = tt.level; let alt = null;
  try { tt.level = ls; const S = JSON.parse(JSON.stringify(prev)); const r = R.apply(S, action, constRng(0.5), { validate: false }); const e2 = (r && r.events || []).find((x) => x.e === 'fire' && x.unit === f.unit && x.target === f.target); alt = e2 ? e2.fp : null; } catch (err) { alt = null; } finally { tt.level = old; }
  if (alt == null) { ctx.skip('24.56-a', 'sin disparo comparable con el objetivo al mismo nivel'); return; }
  const exp = lt < ls ? 2 : -2; rep(ctx, lt < ls ? '24.56-b' : '24.56-a', f.fp - alt === exp, `disparo ${f.unit} ${f.from}(${ls})->${f.target}(${lt}): FP ${f.fp}, a igual nivel ${alt}; diferencia esperada ${exp}`);
}
function meleeProbe(ctx, eff) {
  const { prev, events, action } = eff; if (action.type !== 'melee' || action.special) return;
  const x = evs(events, 'melee').find((y) => y.unit === action.unit && y.size != null); if (!x || x.size === 0) return;
  const a = prev.units[x.unit], t = prev.units[x.target]; if (!a || !t) return;
  const idx = (s) => LAD.indexOf(s); const run = (mut) => { try { const S = JSON.parse(JSON.stringify(prev)); mut(S); const r = R.apply(S, action, constRng(0.5), { validate: false }); const e2 = (r.events || []).find((y) => y.e === 'melee' && y.unit === x.unit && y.target === x.target); return e2 ? e2.size : null; } catch (err) { return null; } };
  if (isVehU(a) && a.column) { const s0 = run((S) => { S.units[a.id].column = false; }); if (s0 != null && idx(s0) > 0) rep(ctx, '24.102-e', idx(x.size) === Math.max(0, idx(s0) - 1), `melé ${a.id} En Columna: dado ${x.size}, sin Columna ${s0} (esperado -1D)`); else ctx.skip('24.102-e', 'sin referencia comparable'); }
  if (isVehU(t) && t.column) { const s0 = run((S) => { S.units[t.id].column = false; }); if (s0 != null && idx(s0) > 0) rep(ctx, '24.102-g', idx(x.size) === Math.min(5, idx(s0) + 1), `melé contra ${t.id} En Columna: dado ${x.size}, sin Columna ${s0} (esperado +1D)`); else ctx.skip('24.102-g', 'sin referencia comparable'); }
}
function rallies(ctx, eff) {
  const { prev, events } = eff;
  for (const x of evs(events, 'rally')) { const u = prev.units[x.unit]; if (!u || !onMap(u)) continue; const h = TO.load(prev.map).hexes[u.hex]; if (!h) continue;
    let mod = 0; const melee = Object.values(prev.units).some((v) => onMap(v) && v.hex === u.hex && v.side !== u.side);
    const cmd = Object.values(prev.markers).some((k) => k.type === 'command' && k.side === u.side && k.loc === 'map' && k.hex === u.hex);
    let cov = TO.stats(h).cover; if (u.column && cov > 0) cov = 0; if (u.fort) cov = Math.max(cov, 3);
    if (melee) mod -= 2; if (cmd) mod += 1; if (cov >= 1) mod += 1;
    const exp = LAD[Math.max(0, Math.min(5, 3 + mod))];
    rep(ctx, '24.3-d', (x.size || 0) === exp, `rally ${x.unit} en ${u.hex} (${h.type}${u.fort ? ' fort' : ''}): dado ${x.size}, esperado ${exp} (melé ${melee}, Command ${cmd}, cover ${cov})`); }
}
function abandon(ctx, eff) {
  const { prev, next, events, action, side } = eff;
  // 25-b / 25-l: oferta de abandon en la preparación (a todo cañón/vehículo activado) y no después
  const O = prev.order; const mine = O && O.side === side;
  if (O && O.stage === 'prep' && mine && prev.phase === 'play' && !prev.pending && action.type !== 'abandon') { const la = R.legalActions(prev, side); const off = new Set(la.filter((a) => a.type === 'abandon').map((a) => a.unit));
    const act = (O.activated || []).map((id) => prev.units[id]).filter((u) => u && onMap(u) && ['gun', 'veh'].includes(kindOf(u.key)));
    const miss = act.filter((u) => !off.has(u.id)); rep(ctx, ['25-b', '25-l'], miss.length === 0 && [...off].every((id) => act.some((u) => u.id === id)), `preparación: abandon no ofrecido a ${miss.map((u) => u.id + ' ' + u.key)} (ofrecidos ${[...off]})`); }
  if (action.type === 'begin' && next.order && next.order.stage === 'act' && next.order.side === side) { const la = R.legalActions(next, side); rep(ctx, '25-b', !la.some((a) => a.type === 'abandon'), 'tras empezar las actividades de la orden sigue ofreciéndose abandon'); }
  const ab = evs(events, 'abandon'); if (!ab.length) return;
  for (const x of ab) { const u = prev.units[x.unit]; if (!u) continue; const crewKey = u.side + '_Crew'; const plat = UN[u.key].size === 'platoon';
    const crews = (x.crew || []).map((id) => next.units[id]);
    const eqKey = (id) => next.units[id] && next.units[id].key === crewKey;
    rep(ctx, ['25-c', '25-d'], crews.length === (plat ? 3 : 1) && crews.every((c) => c && c.key === crewKey && c.side === u.side && c.hex === u.hex && onMap(c)), `abandon ${u.id} (${u.key}): Crew ${JSON.stringify(x.crew)} (esperadas ${plat ? 3 : 1} de ${crewKey} en ${u.hex})`);
    rep(ctx, ['25-c', '25-d'], !next.units[u.id] && !events.some((e) => e.e === 'eliminated' && e.unit === u.id), `abandon: la unidad ${u.id} sigue en el estado o consta eliminada`);
    rep(ctx, '25-g', crews.every((c) => c && !c.hit), `abandon: Crew con hit marker ${crews.map((c) => c && c.hit)}`);
    rep(ctx, '25-h', next.vp === prev.vp && !evs(events, 'vp').length && !evs(events, 'eliminated').length, `abandon: VP ${prev.vp}->${next.vp} / eventos ${events.map((e) => e.e)}`);
    rep(ctx, 'j-skip' === 'x' ? 'x' : '25-k', !evs(events, 'initiative').length && next.init === prev.init, `abandon: coste de Initiative ${prev.init}->${next.init}`);
    const inList = (next.order && next.order.activated) || []; rep(ctx, '25-j', crews.every((c) => c && c.activated && inList.includes(c.id)) && !inList.includes(u.id), `abandon: Crew no activada / no está en la lista de la orden ${JSON.stringify(inList)}`);
    const nm = prev.order && prev.order.name; if (nm === 'Move' || nm === 'Assault') { const sp = UN[crewKey].back.speed * (nm === 'Assault' ? 0.5 : 1); rep(ctx, '25-j', crews.every((c) => c && near(c.mp, sp)), `abandon (${nm}): MP de la Crew ${crews.map((c) => c && c.mp)} esperado ${sp} (velocidad propia de la Crew)`); }
    if (u.hit) { const k = String(u.hit.kind || u.hit); rep(ctx, '25-f', next.cup && prev.cup && next.cup[k] === prev.cup[k] + 1, `abandon: el hit marker ${k} no vuelve al cup (${prev.cup && prev.cup[k]} -> ${next.cup && next.cup[k]})`); } else rep(ctx, '25-f', JSON.stringify(next.cup) === JSON.stringify(prev.cup), 'abandon sin hit marker: el cup cambió'); }
}
function losElev(ctx, eff) {
  const { prev, next, events } = eff; let L; try { L = R.API.L; } catch (e) { L = null; } if (!L) return; const m = mapOf(prev.map);
  const sm = (S) => { const o = {}; for (const k of Object.values(S.markers)) if (k.type === 'smoke' && k.hex) o[k.hex] = Math.max(o[k.hex] || 0, k.strength); return o; };
  const sP = sm(prev), sN = sm(next); if (JSON.stringify(sP) !== JSON.stringify(sN)) return;
  for (const x of events) { if (x.e !== 'fire' || x.hindrance == null) continue; const u = prev.units[x.unit]; if (!u || u.insideCrater || u.fort) continue; if (u.concealed > 0) continue; /* 1.B/5.B/12.B: los 3 disparos libres de hindrance los verifican S1/S2 */ const from = x.from || u.hex, tgt = x.target;
    if (typeof tgt !== 'string' || !m.labels.includes(from) || !m.labels.includes(tgt)) continue; if (!LO.evalLOS(m, from, tgt, sP).elev) continue;
    const o = TO.evalLOSE(m, from, tgt, sP);
    rep(ctx, [o.why || '24.52-a', '24.5-b'], !o.blockedDef, `fire ${x.unit} ${from}->${tgt}: disparo con LOS bloqueada (${o.why})`);
    rep(ctx, ['24.54-a', '24.4-c'], x.hindrance >= o.lo && x.hindrance <= o.hi, `fire ${x.unit} ${from}->${tgt}: hindrance ${x.hindrance} fuera de [${o.lo},${o.hi}]`); }
}
function end(ctx, S, info) { columnInvariants(ctx, S, 'fin'); if (G.s8) rep(ctx, '24.9-f-s8-WEAK', G.s8.size <= 10, `escenario 8: ${G.s8.size} hexes de edificio con cover de Bunker (el texto dice diez): ${[...G.s8]}`); }
module.exports = { id: 'R3', init, step, end };
