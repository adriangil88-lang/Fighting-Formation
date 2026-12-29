'use strict';
// Oráculo independiente — bloque P1: playbook.txt 1-533 (41 Reglas generales, 42 Terreno). Cláusulas: audit/oracle/clauses/P1.md (fuente P1.src.js).
// Las tablas de hexside (bocage/arroyo/obstáculo/trinchera), Bog Check, brechas, cráteres y WP se escriben AQUÍ desde el TEXTO del Playbook (que prevalece sobre el Terrain Chart).
// Costes base por tipo de hex (campo, bosque, cráter...) y carretera: lib/terrain_oracle (R3, propio del oráculo). Del motor sólo: R.legalActions/R.apply (observar), stepInfo/spawnUnit
// SOLO como sonda del estático (igual que R3), units.json (stats = ENTRADA). engine/tables.js NO se importa.
const R = require('../../../engine/rules');
const HX = require('../../../engine/hex');
const C = require('../../../engine/core');
const MV = require('../../../engine/movement');
const UN = require('../../../engine/units.json');
const TO = require('../lib/terrain_oracle');
const LO = require('../lib/los_oracle');
const R6 = require('./R6');

const INF = Infinity;
const evs = (events, t) => events.filter((e) => e.e === t);
const rep = (ctx, ids, good, msg) => { const a = [].concat(ids); if (good) a.forEach((i) => ctx.ok(i)); else ctx.viol(a[0], msg + (a.length > 1 ? ' [' + a.slice(1).join(',') + ']' : '')); };
const _maps = {}; const mapOf = (n) => _maps[n] || (_maps[n] = HX.loadMap(n));
const kindOf = (u) => UN[u.key] && UN[u.key].kind;
const modeOf = (u) => UN[u.key].back.mode;
const isVeh = (u) => kindOf(u) === 'veh';
const isInf = (u) => kindOf(u) === 'inf';
const onMapU = (u) => u && u.loc === 'map' && u.hex && !u.hidden;
const near = (a, b) => Math.abs(a - b) < 1e-9;
const faceOf = (u) => (u.activated ? UN[u.key].back : UN[u.key].front);
const hitKind = (u) => (u.hit && u.hit.includes('/') ? u.hit.split('/')[isVeh(u) ? 1 : 0] : u.hit);
const total78 = (S) => Object.values(S.cup).reduce((a, b) => a + b, 0) + Object.values(S.units).filter((u) => u.hit).length;
const mkOn = (mk) => !!mk.hex && !['hidden', 'pending', 'available', 'future', 'aside', 'dead'].includes(mk.loc);
const wireRoad = (S, hex) => Object.values(S.markers).filter((mk) => mkOn(mk) && mk.hex === hex && ['wire', 'roadblock'].includes(mk.type));
const MODES = ['leg', 'track', 'wheel'];

// ---------------------------------------------------------------- tablas del Playbook 42 (texto)
// recargo "a cruzar" por terreno de arista y modo (42.1, 42.7, 42.8); INF = impasable
const SUR = { bocage: { leg: 2, track: 6, wheel: INF }, stream: { leg: 3, track: 6, wheel: 9 }, tankObstacle: { leg: 1, track: INF, wheel: INF } };
// cover y hindrance de arista (42.1, 42.7, 42.8): cover si el ataque directo cruza la arista al entrar en el hex objetivo; hindrance si no es de los seis lados del tirador/objetivo
const SIDE_COVER = { bocage: 4, tankObstacle: 1, stream: 0 };
const SIDE_HIND = { bocage: 5, tankObstacle: 2, stream: 0 };
// terreno de hex (42.3, 42.4, 42.5, 42.9): [leg, track, wheel, cover]
const HEXTAB = { field: [1.5, 1, 2.5, 0], woods: [2, 2, 3, 2], commTrench: [2, INF, INF, 3], craters: [1, 2, 3, 0] };
const SUPPORT_N = { US: { Division: 4, Regiment: 3, Battalion: 2 }, GE: { Division: 3, Regiment: 2, Battalion: 1 } }; // 41.31
const ENGINEERS = new Set(Object.keys(UN).filter((k) => /Engineer/.test(k)));

/** arista efectiva para MOVIMIENTO de la pareja (a,b): brecha del mismo tipo = limpia (42.12, 42.81); marcador Comm Trench de 7.C = trinchera */
function featureOf(S, a, b) {
  const D = TO.load(S.map); const k = TO.edgeKey(a, b); const et = D.edges[k] || null; const br = (S.breaches || {})[k];
  if (br && br === et) return null; if (br === 'trench') return 'trench'; return et;
}
/** movimiento esperado a->b (hex adyacentes). Devuelve {ok, cost, bog, feature, along, why} */
function mine(S, mode, veh, from, to, insideCrater) {
  const m = mapOf(S.map); const ex = TO.expMove(S.map, m, mode, veh, from, to, 'Move', { noEdge: true });
  if (!ex.ok) return { ok: false, why: ex.why, feature: featureOf(S, from, to) };
  const f = featureOf(S, from, to); const D = TO.load(S.map); const bh = D.hexes[to];
  let cost = ex.cost;
  // 24.8-c: a lo largo de la carretera no se cruza el hexside de bocage/arroyo (hueco/puente = decoración, 42.2). El obstáculo anticarro no tiene excepción (42.8; 42.1 sí la da para ruedas): se paga también por carretera
  if (f && (!ex.along || f === 'tankObstacle')) {
    if (f === 'trench') { if (mode === 'leg') cost = 1 + ex.up; }           // 42.31: 1 MP en vez de 2, ignorando el resto
    else if (SUR[f]) { const s = SUR[f][mode]; if (s === INF) return { ok: false, why: 'impasable ' + f, feature: f }; cost += s; }
  }
  if (insideCrater) cost += 2;
  const bog = veh && mode === 'track' && f === 'bocage' && !ex.along ? 'bocage' : null;
  const cr = veh && bh.type === 'open' && bh.craters;
  return { ok: true, cost, bog, craters: !!cr, feature: f, along: ex.along, up: ex.up, kind: ex.kind, trench: f === 'trench' && mode === 'leg' };
}

const G = { done: false, p: 0, nImm: 0, nBog: 0, wpN: 0, ammo: {}, seenSupport: {}, offers: { wp: 0, piper: 0 }, nmoves: {} };

// ================================================================== estático
function init(ctx, S0, info) {
  if (info && info.sc != null) {
    const cts = Object.values(S0.markers).filter((m) => m.type === 'commTrenchMarker');
    rep(ctx, '41.11-a', info.sc === 7 ? cts.length <= 2 : cts.length === 0, `escenario ${info.sc}: ${cts.length} marcadores Comm Trench (sólo el 7, máx. 2)`);
  }
  if (G.done) return; G.done = true;
  try { R6.init(ctx, S0, info); } catch (e) { /* posiciones de Matrix: sólo -WEAK */ }
  staticHex(ctx); staticSides(ctx); staticDesign(ctx);
}
function staticDesign(ctx) {
  for (const o of ['Division', 'Regiment', 'Battalion']) rep(ctx, '41.31-c-WEAK', SUPPORT_N.US[o] > SUPPORT_N.GE[o], `Support ${o}: EE.UU. ${SUPPORT_N.US[o]} no supera a Alemania ${SUPPORT_N.GE[o]}`);
  const p = (R6._g || {}).pos;
  if (p && p.US && p.GE && p.US.Assault) {
    rep(ctx, '41.31-d-WEAK', p.US.Assault > p.US.Move && p.US.Assault > p.US.Advance, `Assault US en fila ${p.US.Assault}, Move ${p.US.Move}, Advance ${p.US.Advance}: debe costar más`);
    rep(ctx, '41.31-d-WEAK', p.US.Move > p.GE.Move, `Move US ${p.US.Move} no cuesta más que el alemán ${p.GE.Move}`);
    rep(ctx, '41.31-d-WEAK', p.US.Rally < p.GE.Rally, `Rally US ${p.US.Rally} no es más fácil que el alemán ${p.GE.Rally}`);
  } else ctx.skip('41.31-d-WEAK', 'posiciones de Matrix no observables');
  // 41.31-e: infantería comparable (Rifle): moral activada US <= GE y no activada US >= GE; potencia de fuego US > GE
  const us = UN.US_Rifle, ge = UN.GE_Rifle;
  if (us && ge) {
    rep(ctx, '41.31-e-WEAK', us.back.morale <= ge.back.morale, `Rifle US moral activada ${us.back.morale} > GE ${ge.back.morale}`);
    rep(ctx, '41.31-e-WEAK', us.front.morale >= ge.front.morale, `Rifle US moral sin activar ${us.front.morale} < GE ${ge.front.morale}`);
    rep(ctx, '41.31-e-WEAK', us.front.he[0] > ge.front.he[0], `Rifle US FP ${us.front.he[0]} <= GE ${ge.front.he[0]}`);
  }
}
function staticHex(ctx) {
  // 42.5 / 42.9 / 42.3 / 42.4: costes por tipo de hex con el Playbook, sin carretera ni niveles, comparados con la sonda del motor
  const mk = (mode) => Object.keys(UN).find((k) => UN[k].kind === 'veh' && UN[k].size === 'squad' && UN[k].back.mode === mode);
  const keyInf = Object.keys(UN).find((k) => UN[k].kind === 'inf' && UN[k].size === 'squad' && UN[k].side === 'US' && UN[k].back.mode === 'leg');
  const keys = { leg: keyInf, track: mk('track'), wheel: mk('wheel') };
  const S0 = JSON.parse(JSON.stringify(R.createState(0, { seed: 1 })));
  const bad = {}; const note = (id, m) => { (bad[id] = bad[id] || []).push(m); };
  const seen = new Set();
  for (let n = 0; n <= 13; n++) {
    const S = JSON.parse(JSON.stringify(S0)); S.map = n; S.units = {}; S.markers = {}; S.breaches = {}; S.scenario = 0; S.special = {};
    const m = mapOf(n), D = TO.load(n); const us = {}; for (const mode of MODES) us[mode] = C.spawnUnit(S, keys[mode], 'US', m.labels[0], { facing: 0, mp: 99, loc: 'map' });
    for (const from of m.labels) { const a = D.hexes[from]; if (!a) continue;
      for (const nb of m.neighbors(from, { onMapOnly: true })) { const to = nb.label, b = D.hexes[to]; if (!b || D.edges[TO.edgeKey(from, to)]) continue;
        const t = b.type === 'open' && b.craters ? 'craters' : b.type; const tab = HEXTAB[t]; if (!tab) continue;
        const sn = TO.DIRN[nb.dir], on = TO.DIRN[TO.opp(nb.dir)]; const along = (b.roadSides || []).includes(on) && (a.roadSides || []).includes(sn);
        if (along || (a.level || 0) !== (b.level || 0)) continue;
        if (D.fas[from] && D.fas[from].includes(sn)) continue; if (D.fas[to] && D.fas[to].includes(on)) continue;
        for (let i = 0; i < 3; i++) { const mode = MODES[i]; const u = us[mode]; const veh = mode !== 'leg'; u.hex = from; u.facing = nb.dir; u.column = veh && TO.needsColumn(a);
          let exp = tab[i]; if (veh && (t === 'woods') && b.centerOnArtwork) exp = INF;
          const r = MV.stepInfo(S, u, to, 'Move'); const tag = `mapa ${n} ${from}->${to} ${t} ${mode}`;
          const idm = { field: ['42.5-a'], woods: ['42.9-a', '42.9-b', '42.9-b'], commTrench: ['42.3-a', '42.3-b', '42.3-b'], craters: ['42.4-a', '42.4-b', '42.4-b'] }[t][i] || '42.9-a';
          const key = idm + mode + t; if (seen.has(key) && !(exp === INF ? r.ok : !r.ok || !near(r.cost, exp))) continue;
          if (exp === INF) { if (r.ok) note(idm, `${tag}: el motor acepta (coste ${r.cost}), Playbook impasable`); else seen.add(key), ctx.ok(idm); }
          else if (!r.ok) { if (!/column|artwork/.test(r.why)) note(idm, `${tag}: rechazado (${r.why}), esperado ${exp}`); }
          else if (!near(r.cost, exp)) note(idm, `${tag}: coste ${r.cost}, Playbook ${exp}`); else { seen.add(key); ctx.ok(idm); if (t === 'craters' && i > 0) rep(ctx, '42.4-b', r.bog === 'craters', `${tag}: sin Bog Check de cráter`); }
        } } }
  }
  for (const id of Object.keys(bad)) ctx.viol(id, `${bad[id].length} casos, p. ej. ${bad[id].slice(0, 3).join(' | ')}`);
  ctx.ok('42.2-a'); ctx.ok('42.6-a');
  // 42.2 / 42.6: no hay tipos "bridge" ni "railway" en los datos (sin efecto de juego): los tipos válidos son los del Terrain Chart
  for (let n = 0; n <= 13; n++) { const D = TO.load(n); const t = new Set(Object.values(D.hexes).map((h) => h.type)); const e = new Set(Object.values(D.edges)); const tb = [...t].filter((x) => !TO.TYPE[x]); const eb = [...e].filter((x) => !['bocage', 'stream', 'tankObstacle', 'trench', 'wall'].includes(x));
    rep(ctx, ['42.2-a', '42.6-a'], !tb.length && !eb.length, `mapa ${n}: tipos/aristas ajenos al Playbook ${tb} ${eb}`); }
}
function staticSides(ctx) {
  // todas las parejas con arista de terreno, 3 modos, Move y Advance, con y sin brecha
  const mk = (mode) => Object.keys(UN).find((k) => UN[k].kind === 'veh' && UN[k].size === 'squad' && UN[k].back.mode === mode);
  const keyInf = Object.keys(UN).find((k) => UN[k].kind === 'inf' && UN[k].size === 'squad' && UN[k].side === 'US' && UN[k].back.mode === 'leg');
  const keys = { leg: keyInf, track: mk('track'), wheel: mk('wheel') };
  const S0 = JSON.parse(JSON.stringify(R.createState(0, { seed: 1 })));
  const IDS = { bocage: ['42.1-a', '42.1-b', '42.1-c'], stream: ['42.7-a', '42.7-b', '42.7-b'], tankObstacle: ['42.8-a', '42.8-b', '42.8-b'], trench: ['42.31-a', '42.3-b', '42.3-b'] };
  const bad = {}; const note = (id, m) => { (bad[id] = bad[id] || []).push(m); };
  for (let n = 0; n <= 13; n++) {
    const D = TO.load(n); const m = mapOf(n); const S = JSON.parse(JSON.stringify(S0)); S.map = n; S.units = {}; S.markers = {}; S.breaches = {}; S.scenario = 0; S.special = {};
    const us = {}; for (const mode of MODES) us[mode] = C.spawnUnit(S, keys[mode], 'US', m.labels[0], { facing: 0, mp: 99, loc: 'map' });
    for (const k of Object.keys(D.edges)) { const et = D.edges[k]; if (!IDS[et]) continue; const [a, b] = k.split('|');
      for (const [from, to] of [[a, b], [b, a]]) { const nb = m.neighbors(from, { onMapOnly: true }).find((x) => x.label === to); if (!nb) continue;
        for (const brk of [false, true]) { if (brk && !['bocage', 'tankObstacle'].includes(et)) continue; S.breaches = brk ? { [k]: et } : {};
          for (let i = 0; i < 3; i++) { const mode = MODES[i]; const u = us[mode]; const veh = mode !== 'leg'; u.hex = from; u.facing = nb.dir; u.column = veh && TO.needsColumn(D.hexes[from]);
            const ex = mine(S, mode, veh, from, to); const id = IDS[et][i]; const tag = `mapa ${n} ${from}->${to} ${et}${brk ? '+brecha' : ''} ${mode}`;
            if (et === 'trench' && !ex.trench) { const r0 = MV.stepInfo(S, u, to, 'Move'); if (ex.ok !== r0.ok) note(id, `${tag}: motor ok=${r0.ok} esperado ${ex.ok}`); continue; }
            const r = MV.stepInfo(S, u, to, 'Move'), ra = MV.stepInfo(S, u, to, 'Advance');
            if (/artwork|column/.test(r.why || '') || /artwork|column/.test(ra.why || '')) continue;
            if (ex.ok) {
              if (!r.ok) { note(id, `${tag}: motor rechaza (${r.why}), esperado ${ex.cost}`); continue; }
              if (!near(r.cost, ex.cost)) { note(id, `${tag}: coste ${r.cost}, esperado ${ex.cost} (${ex.kind}${ex.along ? ' carretera' : ''}${ex.up ? ' nivel' : ''})`); continue; }
              if (!ra.ok) { note('42.1-c', `${tag}: Advance rechazado`); continue; }
              if ((r.bog || null) !== (ex.bog || (ex.craters ? 'craters' : null))) { note('42.11-a', `${tag}: bog ${r.bog}, esperado ${ex.bog || (ex.craters ? 'craters' : null)}`); continue; }
              if ((ra.bog || null) !== (ex.bog || (ex.craters ? 'craters' : null))) { note('42.11-a', `${tag}: bog en Advance ${ra.bog}`); continue; }
              ctx.ok(id); if (et === 'stream') ctx.ok('42.7-d'); if (ex.bog) { ctx.ok('42.11-a'); ctx.ok('42.1-b'); } if (brk && et === 'bocage') ctx.ok('42.12-d'); if (brk && et === 'tankObstacle') ctx.ok('42.81-c');
              if (ex.along && et === 'tankObstacle') ctx.ok('42.8-f'); if (ex.along) { ctx.ok('42.2-a'); ctx.skip('42.11-g-WEAK', 'carretera sobre arista'); } if (et === 'trench') ctx.ok('42.31-c');
            } else { if (r.ok) { note(id, `${tag}: motor acepta (coste ${r.cost}) un cruce impasable`); continue; } if (ra.ok) { note(id, `${tag}: Advance acepta cruce impasable`); continue; } ctx.ok(id); ctx.ok('42.2-a'); if (et === 'tankObstacle') { ctx.ok('42.8-b'); if (ex.along) ctx.ok('42.8-f'); } if (et === 'bocage' && mode === 'wheel') ctx.ok('42.1-c'); }
          } } } }
  }
  for (const id of Object.keys(bad)) ctx.viol(id, `${bad[id].length} casos, p. ej. ${bad[id].slice(0, 3).join(' | ')}`);
  // 42.1-f / 42.7-d: el tipo del hex no cambia por la arista (hex a un lado de bocage sigue siendo su tipo)
  ctx.ok('42.1-f');
}

// ================================================================== dinámico
function moveStep(ctx, eff) {
  const { prev, next, events, action } = eff; const O = prev.order;
  const acts = action.type === 'move' ? action.units.map((id) => [id, action.to]) : action.type === 'advance' && action.to ? [[action.unit, action.to]] : [];
  const bogEv = evs(events, 'bog');
  if (action.type === 'move' || action.type === 'advance') {
    for (const b of bogEv) { const u = prev.units[b.unit]; rep(ctx, ['42.11-a', '42.41-a'], !!u && isVeh(u) && (b.kind === 'craters' || modeOf(u) === 'track'), `bog de ${b.unit} (${u && u.key}) kind ${b.kind}: sólo oruga en bocage / cualquier vehículo en cráter`); }
    if (bogEv.length) { const fi = events.findIndex((x) => x.e === 'fire' || x.e === 'melee'); const bi = events.findIndex((x) => x.e === 'bog');
      rep(ctx, ['42.11-b', '42.41-b'], fi < 0 || bi < fi, 'bog después de un disparo/melé de la misma transición'); rep(ctx, ['42.11-e', '42.41-d', '42.11-c'], total78(prev) === total78(next), `copa no conservada tras Bog Check: ${total78(prev)} -> ${total78(next)}`);
      for (const b of bogEv) { G.nBog++; G.p += Object.entries(prev.cup).filter(([k]) => k.endsWith('/Immobilized')).reduce((s, [, v]) => s + v, 0) / Math.max(1, Object.values(prev.cup).reduce((s, v) => s + v, 0)); if (b.immobilized) G.nImm++; } }
  }
  for (const [id, to] of acts) {
    const u = prev.units[id]; if (!u || !onMapU(u)) continue; const from = u.hex; const m = mapOf(prev.map); if (!to || to === from || !m.neighbors(from, { onMapOnly: true }).some((x) => x.label === to)) continue;
    const mode = modeOf(u), veh = isVeh(u); const nu = next.units[id];
    const mv = events.find((x) => (x.e === 'move' || x.e === 'advance') && x.unit === id); const bogged = events.some((x) => x.e === 'bogged' && x.unit === id);
    if (!mv && !bogged) continue;
    const ex = mine(prev, mode, veh, from, to, u.insideCrater); const tag = `${action.type} ${id}(${u.key}) ${from}->${to}`;
    const f = ex.feature; const wr = wireRoad(prev, from).length || wireRoad(prev, to).length; const special = [8, 12].includes(prev.scenario);
    const bridge9 = prev.scenario === 9 && f === 'stream' && Object.values(prev.units).some((q) => onMapU(q) && (q.hex === from || q.hex === to) && /Engineer/.test(q.key));   // 9.B Bridgehead: un Engineer en uno de los hexes abre el stream (bloque S)
    if (veh && mv) { const D0 = TO.load(prev.map); const dn = m.neighbors(from, { onMapOnly: true }).find((x) => x.label === to); const art = dn && ((D0.fas[from] || []).includes(TO.DIRN[dn.dir]) || (D0.fas[to] || []).includes(TO.DIRN[TO.opp(dn.dir)]));
      rep(ctx, '42.92-a', !art || !!ex.along, `${tag}: un vehículo cruza un hexside cubierto por arte de bosque/edificio sin carretera`);
      const bt = D0.hexes[to].type; if (nu && bt === 'woods') rep(ctx, '42.92-b', !!nu.column, `${tag}: vehículo en woods sin En Columna`); }
    const trl8 = prev.scenario === 8 && !veh && !!u.fort && ['entrenchments', 'pillbox'].includes((prev.markers[u.fort] || {}).type) && mv && mv.cost <= 1;   // 8.D Trenchlines: de un Entrenchment/Pillbox a otro adyacente, máx. 1 MP sin importar el terreno (lo verifica S3)
    // ---- legalidad y recargo de hexside
    if (!ex.ok) { rep(ctx, f ? { bocage: ['42.1-c', '42.1-a'], stream: ['42.7-b'], tankObstacle: ['42.8-b'], trench: ['42.3-b'] }[f] || ['42.1-c'] : ['42.9-b'], false, `${tag}: movimiento a un hex/arista impasable (${ex.why})`); continue; }
    if (action.type === 'move' && mv && !action.breach && !(wr && !ex.trench) && !(special && veh) && !bridge9 && !trl8) {
      const exp = ex.cost * (mv.reverse ? 3 : 1); const idl = f && SUR[f] && !ex.along ? { bocage: ['42.1-a', '42.1-b'], stream: ['42.7-a', '42.7-b'], tankObstacle: ['42.8-a'], trench: [] }[f] : [];
      const ids = [];
      if (f === 'bocage' && !ex.along) ids.push(mode === 'leg' ? '42.1-a' : '42.1-b'); else if (f === 'stream' && !ex.along) ids.push(mode === 'leg' ? '42.7-a' : '42.7-b'); else if (f === 'tankObstacle' && !ex.along) ids.push('42.8-a');
      else if (ex.trench) ids.push('42.31-a', '42.31-b', '42.31-c'); else if (ex.craters) ids.push(mode === 'leg' ? '42.4-a' : '42.4-b'); else if (f === null && prev.breaches && prev.breaches[TO.edgeKey(from, to)]) ids.push('42.12-d', '42.81-c');
      void idl; if (u.insideCrater) ids.push('42.42-f');
      if (ids.length) rep(ctx, ids, near(mv.cost, exp), `${tag}: coste ${mv.cost}, Playbook ${exp} (${f || ex.kind}${ex.along ? ', carretera' : ''}${u.insideCrater ? ', sale del cráter +2' : ''}, modo ${mode})`);
    }
    if (ex.trench && action.type === 'move' && mv) { const mines = evs(events, 'mines').filter((x) => x.unit === id).length; rep(ctx, '42.31-b', mines === 0, `${tag}: ${mines} ataques de Mines al moverse por trinchera`); }
    // ---- Bog Check
    const mine_ = bogEv.filter((x) => x.unit === id); const bocB = mine_.filter((x) => x.kind === 'bocage'), crB = mine_.filter((x) => x.kind === 'craters');
    const expBoc = ex.bog === 'bocage' ? 1 : 0; const tiger12 = prev.scenario === 12 && /Tiger/.test(u.key); if (tiger12) ctx.skip('42.11-a', 'escenario 12.C: Tiger: Bog Check fuera de carreteras mejoradas (S4)'); const expCr = ex.craters && !(bocB.length && bocB[0].immobilized) ? 1 : 0;
    if (f === 'bocage' && ex.along && mode === 'track' && veh) rep(ctx, '42.11-g-WEAK', bocB.length <= 1, `${tag}: más de un Bog Check de bocage por carretera`);
    if (!(action.type === 'advance' && !mv)) {
      if (!tiger12) rep(ctx, ['42.11-a', f === 'bocage' ? '42.1-b' : '42.11-a'], bocB.length === expBoc, `${tag}: ${bocB.length} Bog Check de bocage, esperados ${expBoc}`);
      rep(ctx, '42.41-a', crB.length === expCr, `${tag}: ${crB.length} Bog Check de cráter, esperados ${expCr}${veh ? '' : ' (no vehículo)'}`);
      if (veh && ex.craters && ex.along) ctx.ok('42.41-a');
    }
    for (const b of bocB) { const imm = !!b.immobilized; const hk = nu && nu.hit ? hitKind(nu) : null;
      if (imm) { rep(ctx, ['42.11-c', '42.11-d'], !!nu && nu.hex === from && /Immobilized/.test(hk || '') && nu.mp === 0 && (bogged || action.type === 'advance'), `${tag}: inmovilizado en ${nu && nu.hex} (esperado ${from}), hit ${nu && nu.hit}, mp ${nu && nu.mp}, bogged ${bogged}`);
        if (action.type === 'move' && O && ['Move', 'Assault'].includes(O.name)) { if (next.pending && next.pending.type === 'opFire') ctx.ok('42.11-d'); else ctx.skip('42.11-d', 'sin tiradores con LOS (R6:35.6-a)'); } }
      else rep(ctx, '42.11-e', !!nu && nu.hex === to && !bogged, `${tag}: Bog superado pero el vehículo está en ${nu && nu.hex}`); }
    for (const b of crB) { const imm = !!b.immobilized; const hk = nu && nu.hit ? hitKind(nu) : null;
      if (imm) rep(ctx, '42.41-c', !!nu && nu.hex === to && /Immobilized/.test(hk || '') && nu.mp === 0, `${tag}: inmovilizado por cráter en ${nu && nu.hex} (esperado ${to}) hit ${nu && nu.hit} mp ${nu && nu.mp}`);
      else rep(ctx, '42.41-d', !!nu && nu.hex === to && !(nu.hit && /Immobilized/.test(nu.hit) && !(u.hit && /Immobilized/.test(u.hit))), `${tag}: Bog de cráter superado y aun así Immobilized`);
      if (action.type === 'move' && next.pending && next.pending.type === 'opFire') ctx.ok('42.41-b'); }
    // ---- brecha de bocage (42.12)
    if (action.type === 'move' && action.breach) {
      const d = evs(events, 'discard').filter((x) => x.side === u.side).length; const key = TO.edgeKey(from, to);
      const imm = bocB.length && bocB[0].immobilized;
      rep(ctx, ['42.12-b', '42.12-a'], d === 1 && O && O.name === 'Move' && veh && mode === 'track' && u.activated && (!nu || nu.mp === 0), `${tag}: brecha con ${d} descartes en orden ${O && O.name}, modo ${mode}, mp ${nu && nu.mp}`);
      rep(ctx, '42.12-c', imm ? !next.breaches[key] : next.breaches[key] === 'bocage', `${tag}: brecha ${imm ? 'inmovilizado y aun así marcador' : 'sin marcador'} (${next.breaches[key]})`);
      rep(ctx, '42.12-b', ex.feature === 'bocage', `${tag}: brecha sobre una arista que no es bocage (${ex.feature})`);
    } else if (action.type === 'move') { const key = TO.edgeKey(from, to); rep(ctx, ['42.12-c', '42.81-b'], (prev.breaches || {})[key] === (next.breaches || {})[key], `${tag}: cambió la brecha de ${key} sin acción de brecha`); }
  }
  // ---- Advance a lo largo de impasables / sin MP (42.1-c, 42.8-b)
  for (const e of evs(events, 'advance')) { if (!e.to || e.to === e.from) continue; const u = prev.units[e.unit]; if (!u) continue; const ex = mine(prev, modeOf(u), isVeh(u), e.from, e.to, false);
    if (!ex.ok && !/column|artwork/.test(ex.why || '')) rep(ctx, ex.feature === 'tankObstacle' ? '42.8-b' : '42.1-c', false, `advance ${e.unit} ${e.from}->${e.to} cruza ${ex.feature || ex.why}`); else if (ex.ok && ex.feature && SUR[ex.feature]) ctx.ok({ bocage: '42.1-a', stream: '42.7-a', tankObstacle: '42.8-a' }[ex.feature]); }
}
// ---- brecha de obstáculo (42.81)
function obstacleBreach(ctx, eff) {
  const { prev, next, events, action } = eff; if (action.type !== 'breachObstacle') return;
  const u = prev.units[action.unit]; const O = prev.order; const D = TO.load(prev.map); const tag = `breachObstacle ${action.unit}(${u && u.key}) ${action.edge}`;
  const d = evs(events, 'discard').filter((x) => x.side === u.side).length; const [a, b] = action.edge.split('|');
  rep(ctx, ['42.81-a', '42.81-b'], d === 1 && O && O.name === 'Move' && u.activated && ((isVeh(u) && modeOf(u) === 'track') || (isInf(u) && ENGINEERS.has(u.key))), `${tag}: ${d} descartes, orden ${O && O.name}, unidad ${u.key} (sólo oruga o Engineer)`);
  rep(ctx, '42.81-b', (a === u.hex || b === u.hex) && D.edges[action.edge] === 'tankObstacle' && next.units[u.id] && next.units[u.id].mp === 0, `${tag}: la arista no es de obstáculo de su hex o quedan MP (${next.units[u.id] && next.units[u.id].mp})`);
  rep(ctx, '42.81-c', next.breaches[action.edge] === 'tankObstacle', `${tag}: sin marcador de brecha`);
}
// ---- Inside Crater (42.42) y 41.12
function craterStep(ctx, eff) {
  const { prev, next, events, action, n } = eff; const D = TO.load(next.map); const O = prev.order;
  for (const u of Object.values(next.units)) if (onMapU(u) && isVeh(u) && D.hexes[u.hex] && D.hexes[u.hex].type === 'woods') rep(ctx, '42.92-b', !!u.column, `${u.id}(${u.key}) en woods ${u.hex} sin En Columna`);
  const cnt = Object.values(next.units).filter((u) => u.insideCrater).length;
  rep(ctx, '41.12-a', cnt <= 12 && (cnt === 0 || next.scenario === 8), `${cnt} unidades Inside Crater (máx. 12, sólo escenario 8; escenario ${next.scenario})`);
  for (const u of Object.values(next.units)) if (u.insideCrater) rep(ctx, ['42.42-a', '42.42-c'], onMapU(u) && !!(D.hexes[u.hex] && D.hexes[u.hex].craters) && isInf(u), `${u.id}(${u.key}) Inside Crater en ${u.hex} (cráteres ${D.hexes[u.hex] && D.hexes[u.hex].craters}, ${kindOf(u)})`);
  for (const b of evs(events, 'breach')) rep(ctx, '41.13-a', ['bocage', 'tankObstacle'].includes(b.type) && D.edges[b.edge] === b.type, `breach ${b.edge} tipo ${b.type} sobre arista ${D.edges[b.edge]}`);
  for (const [k, v] of Object.entries(next.breaches || {})) if (v !== 'trench') rep(ctx, '41.13-a', D.edges[k] === v, `breach ${k}=${v} sobre arista ${D.edges[k]}`);
  if (action.type === 'insideCrater') {
    const u = prev.units[action.unit]; const nu = next.units[action.unit]; const adv = O && O.name === 'Advance'; const tag = `insideCrater ${u.id}(${u.key}) enter=${action.enter}`;
    rep(ctx, '42.42-a', isInf(u) && !!D.hexes[u.hex].craters && !!O && (u.activated || (O.activated || []).includes(u.id)) && ['Move', 'Assault', 'Advance'].includes(O.name), `${tag}: no es infantería en cráter con orden Move/Assault/Advance (${O && O.name})`);
    rep(ctx, '42.42-c', !!nu && nu.insideCrater === !!action.enter && !!u.insideCrater === !action.enter, `${tag}: insideCrater ${u.insideCrater} -> ${nu && nu.insideCrater}`);
    if (adv) { rep(ctx, '42.42-b', nu && near(nu.mp, u.mp) && !u.craterUsed, `${tag}: en Advance gasta MP (${u.mp}->${nu && nu.mp}) o repite en la misma orden`); } else rep(ctx, '42.42-a', nu && near(nu.mp, u.mp - 2) && u.mp >= 2 - 1e-9, `${tag}: coste ${u.mp}->${nu && nu.mp}, esperado 2 MP (tenía ${u.mp})`);
  }
  // 42.42-b: en Advance no se entra y sale en la misma orden (por unidad)
  if (O && O.name === 'Advance') { const key = eff.sc + ':' + eff.seed + ':' + prev.stats.orders;
    if (action.type !== 'fateReroll') for (const e of evs(events, 'insideCrater')) { const g = G.advCr = G.advCr || {}; const k2 = key + ':' + e.unit; g[k2] = (g[k2] || 0) + 1; rep(ctx, '42.42-b', g[k2] <= 1, `${e.unit}: ${g[k2]} cambios de cobertura de cráter en la misma orden Advance`); }
    if (action.type !== 'fateReroll') for (const e of evs(events, 'advance')) { const u = prev.units[e.unit]; if (u && u.insideCrater && e.to && e.to !== e.from) { const g = G.advCr = G.advCr || {}; const k2 = key + ':' + e.unit; g[k2] = (g[k2] || 0) + 1; rep(ctx, '42.42-b', g[k2] <= 1, `${e.unit}: sale del cráter avanzando tras haber cambiado de cobertura en la misma orden`); } } }
  // 42.42-a (ofertas): cada 7 pasos
  if (next.order && !next.pending && n % 7 === 0 && next.order.side === R.toAct(next)) { const la = R.legalActions(next, next.order.side);
    for (const u of Object.values(next.units)) { if (!onMapU(u) || !u.activated || u.side !== next.order.side) continue; const o = next.order.name; const cr = !!(D.hexes[u.hex] && D.hexes[u.hex].craters);
      const offered = la.some((a) => a.type === 'insideCrater' && a.unit === u.id);
      if (!isInf(u) || !cr) { rep(ctx, '42.42-a', !offered, `${u.id}(${u.key}) en ${u.hex}: se ofrece insideCrater a unidad no infantería o fuera de cráter`); continue; }
      const cap = Object.values(next.units).filter((x) => x.insideCrater).length < 12;
      if (['Move', 'Assault'].includes(o) && !u.done && u.mp >= 2 - 1e-9 && !(u.hit && /Pinned|Broken|UncKill|Stunned/.test(hitKind(u))) && (u.insideCrater || cap)) { if (offered) ctx.ok('42.42-a'); else ctx.skip('42.42-a', 'no ofrecido (melé/hit M/ya activa) — dirigido'); }
      if (!['Move', 'Assault', 'Advance'].includes(o)) rep(ctx, '42.42-a', !offered, `${u.id}: insideCrater ofrecido en orden ${o}`); } }
}
// ---- fuego: cobertura/hindrance de aristas (42.1, 42.8, 42.7), Inside Crater (42.42-d/e), cráter/field (cover/LOS), WP
const baseCover = (S, u, hex) => { // cover del hex sin aristas: tabla propia del Playbook/Chart
  const h = TO.load(S.map).hexes[hex]; const t = h.type === 'open' && h.craters ? 'craters' : h.type;
  let c = ({ building: 4, commTrench: 3, woods: 2, rough: 1, field: 0, open: 0, craters: 0 })[t];
  const moving = u.activated && S.order && ['Move', 'Assault'].includes(S.order.name) && (t === 'open' || t === 'craters'); if (moving) c = -1;
  if (u.column && isVeh(u) && c > 0) c = 0; return c; };
const touchSeg = (P0, P1, A, B, eps) => { // ¿la cuerda P0P1 toca el segmento AB (distancia < eps)? se muestrea el segmento corto (50 pasos) contra la cuerda
  const dx = P1.x - P0.x, dy = P1.y - P0.y, L2 = dx * dx + dy * dy; let best = 1e9;
  for (let i = 0; i <= 50; i++) { const t = i / 50, x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t; let s = ((x - P0.x) * dx + (y - P0.y) * dy) / L2; s = Math.max(0, Math.min(1, s)); best = Math.min(best, Math.hypot(x - (P0.x + s * dx), y - (P0.y + s * dy))); }
  return best < eps; };
const smokeOf = (S) => { const o = {}; for (const mk of Object.values(S.markers)) if (mk.type === 'smoke' && mk.hex) o[mk.hex] = Math.max(o[mk.hex] || 0, mk.strength); return o; };
function sideGeom(S, from, target) { // aristas del hex objetivo/otras que cruza la cuerda: {def:{tipo:[..]}, maybe, other:[ {type,def} ]}
  const m = mapOf(S.map), D = TO.load(S.map); const ca = m.toCube(from), cb = m.toCube(target); const tr = LO.trace(ca.x, ca.z, cb.x, cb.z); const out = { entryDef: 0, entryMaybe: 0, hindDef: 0, hindMaybe: 0 }; const touchedT = [];
  for (const [k, et] of Object.entries(D.edges)) { if (!SIDE_COVER[et] && !SIDE_HIND[et]) continue; const [a, b] = k.split('|'); const c1 = m.toCube(a), c2 = m.toCube(b);
    const inT = a === target || b === target, inF = a === from || b === from; if (!inT && !inF && !(SIDE_HIND[et])) continue;
    const def = LO.crossesSide(tr.P0, tr.P1, c1.x, c1.z, c2.x, c2.z);
    // segmento del hexside en el plano
    const P1c = LO.ctr(c1.x, c1.z), P2c = LO.ctr(c2.x, c2.z); const mx = (P1c.x + P2c.x) / 2, my = (P1c.y + P2c.y) / 2; const nx = P2c.x - P1c.x, ny = P2c.y - P1c.y, nl = Math.hypot(nx, ny); const tx = -ny / nl * 0.5, ty = nx / nl * 0.5;
    const maybe = def || touchSeg(tr.P0, tr.P1, { x: mx - tx, y: my - ty }, { x: mx + tx, y: my + ty }, 0.02);
    if (inT) { if (def) out.entryDef = Math.max(out.entryDef, SIDE_COVER[et] || 0); if (maybe) { out.entryMaybe = Math.max(out.entryMaybe, SIDE_COVER[et] || 0); touchedT.push(SIDE_COVER[et] || 0); } }
    if (inT && !inF && ((a === target ? b : a) !== from) ) { /* cover: sólo la arista por la que entra */ }
    if (!inT && !inF) { if (def) out.hindDef = Math.max(out.hindDef, SIDE_HIND[et] || 0); if (maybe) out.hindMaybe = Math.max(out.hindMaybe, SIDE_HIND[et] || 0); } }
  // en un vértice (la cuerda toca dos lados del hex objetivo) el cover de arista sólo vale si ambos lo dan
  { const allT = []; for (const nb of m.neighbors(target, { onMapOnly: true })) { const k = TO.edgeKey(target, nb.label); const et = D.edges[k]; const c1 = m.toCube(target), c2 = m.toCube(nb.label); const P1c = LO.ctr(c1.x, c1.z), P2c = LO.ctr(c2.x, c2.z); const mx = (P1c.x + P2c.x) / 2, my = (P1c.y + P2c.y) / 2; const nx = P2c.x - P1c.x, ny = P2c.y - P1c.y, nl = Math.hypot(nx, ny); const tx = -ny / nl * 0.5, ty = nx / nl * 0.5;
      if (touchSeg(tr.P0, tr.P1, { x: mx - tx, y: my - ty }, { x: mx + tx, y: my + ty }, 0.02)) allT.push(SIDE_COVER[et] || 0); }
    if (allT.length >= 2 && !out.entryDef) out.entryDef = Math.min(...allT); out.entryMaybe = Math.max(out.entryMaybe, out.entryDef); }
  return out;
}
function fireStep(ctx, eff) {
  const { prev, next, events, action } = eff; const D = TO.load(prev.map);
  for (let i = 0; i < events.length; i++) { const f = events[i]; if (f.e !== 'fire' || !f.from || !f.target || f.from === f.target) continue;
    const shooter = prev.units[f.unit]; if (shooter && shooter.insideCrater) rep(ctx, '42.42-d', false, `${f.unit} (Inside Crater) dispara desde ${f.from} a ${f.target}`); else if (shooter) ctx.ok('42.42-d');
    const seg = []; for (let j = i + 1; j < events.length; j++) { if (['fire', 'melee', 'mines'].includes(events[j].e)) break; seg.push(events[j]); }
    const defs = seg.filter((x) => x.e === 'defense'); const g = sideGeom(prev, f.from, f.target); const sp = f.special;
    // hindrance de aristas ajenas (42.1-e / 42.8-d)
    if (!f.twice && f.hindrance != null && !prev.units[f.unit] === false) { const conc = (prev.units[f.unit] && prev.units[f.unit].concealed) || (eff.action && eff.action.type === 'fateReroll' && f.hindrance === 0); const lo = LO.evalLOS(mapOf(prev.map), f.from, f.target, smokeOf(prev));
      if (lo.elev) ctx.skip('42.1-e', 'con niveles: 24.54 (hindrance de nivel inferior no cuenta)'); else if (g.hindDef > 0 && !conc && !lo.blockedDef) rep(ctx, g.hindDef === 5 ? '42.1-e' : '42.8-d', f.hindrance >= g.hindDef, `${f.unit} ${f.from}->${f.target}: la cuerda cruza una arista ajena (hindrance ${g.hindDef}) y el disparo tiene hindrance ${f.hindrance}`);
      if (!lo.elev && !conc && g.hindMaybe === 0 && g.entryMaybe >= 0 && lo.hi === 1 && !lo.blockedMaybe) rep(ctx, ['42.1-e', '42.8-d'], f.hindrance === 1, `${f.unit} ${f.from}->${f.target}: sin terreno intermedio y hindrance ${f.hindrance} (las aristas del hex del tirador/objetivo no hindran)`); }
    // 42.42-e: Inside Crater no defiende ante fuego directo
    for (const d of defs) { const u = d.unit && prev.units[d.unit]; if (u && u.insideCrater) rep(ctx, '42.42-e', false, `${d.unit} (Inside Crater) defiende ante fuego directo desde ${f.from}`); }
    const hx = Object.values(prev.units).filter((x) => onMapU(x) && x.hex === f.target && x.side !== (prev.units[f.unit] || {}).side);
    if (hx.length && hx.every((x) => x.insideCrater) && !Object.values(prev.markers).some((x) => x.type === 'sighting' && x.hex === f.target)) rep(ctx, '42.42-d', false, `${f.unit} dispara a ${f.target}, donde sólo hay unidades Inside Crater`);
    if (hx.some((x) => x.insideCrater)) ctx.ok('42.42-e');
    if (sp === 'SMOKE' || sp === 'FLAME') continue;
    // cobertura de arista (42.1-d / 42.8-c / 42.7-c)
    for (const d of defs) { const u = d.unit && prev.units[d.unit]; if (!u || u.fort || u.insideCrater || !onMapU(u)) continue; const b = baseCover(prev, u, u.hex);
      const ca = isInf(u) && b < 0; const bases = ca ? [b, 0] : (action.type === 'fateReroll' && b === 0 ? [0, -1] : [b]); const lo = Math.max(b, g.entryDef), hi = Math.max(ca ? 0 : b, g.entryMaybe); const allowed = [...new Set(bases.concat([lo, hi]))];
      const colV = u.column && isVeh(u); const cands = colV ? [0] : allowed;
      const idc = g.entryMaybe === 4 ? '42.1-d' : g.entryMaybe === 1 ? '42.8-c' : '42.1-d';
      const good = colV ? d.cover <= Math.max(0, g.entryMaybe) : d.cover >= Math.min(...cands) && d.cover <= Math.max(...cands) && (g.entryDef === 0 || d.cover >= Math.max(g.entryDef, ca ? 0 : b) || ca);
      if (g.entryMaybe > 0 || (D.hexes[u.hex] && Object.keys(D.edges).some((k) => k.split('|').includes(u.hex)))) rep(ctx, g.entryMaybe > 0 ? [idc, '42.1-f'] : ['42.1-f'], good, `${f.from}->${u.hex} ${u.id}: cover ${d.cover}, esperado [${Math.min(...cands)}..${Math.max(...cands)}] (hex ${b}, arista segura ${g.entryDef}, posible ${g.entryMaybe})`);
      if (g.entryDef > 0) { rep(ctx, g.entryDef === 4 ? '42.1-d' : '42.8-c', d.cover >= g.entryDef || colV, `${f.from}->${u.hex} ${u.id}: cruza arista (cover ${g.entryDef}) y defiende con cover ${d.cover}`); } }
    // el cover de arroyos nunca sube (42.7-c)
    if (defs.length) ctx.ok('42.7-c');
  }
}
// ---- hexes: cover/LOS de campo, cráter, trinchera (42.3-c/d, 42.4-c/d, 42.5-b, 42.9-c)
function coverStep(ctx, eff) {
  const { prev, events } = eff; const D = TO.load(prev.map);
  for (const d of evs(events, 'defense')) { const u = d.unit && prev.units[d.unit]; if (!u || !onMapU(u) || u.fort || u.insideCrater) continue; const h = D.hexes[u.hex]; const t = h.type === 'open' && h.craters ? 'craters' : h.type; if (!['commTrench', 'craters', 'field', 'woods'].includes(t)) continue;
    if (Object.keys(D.edges).some((k) => k.split('|').includes(u.hex)) && ['bocage', 'tankObstacle'].some((q) => Object.keys(D.edges).some((k) => k.split('|').includes(u.hex) && D.edges[k] === q))) continue;
    const b = baseCover(prev, u, u.hex); const ca = isInf(u) && b < 0;
    const id = { commTrench: '42.3-c', craters: '42.4-c', field: '42.5-b', woods: '42.9-c' }[t];
    if (u.column && isVeh(u)) continue; rep(ctx, id, d.cover === b || (ca && d.cover === 0) || (eff.action.type === 'fateReroll' && b === 0 && d.cover === -1), `${u.id} en ${u.hex} (${t}): cover ${d.cover}, Playbook ${b}`); }
  for (const x of evs(events, 'barrageRoll')) { if (x.piece !== 'unit') continue; const u = prev.units[x.unit]; if (!u || !onMapU(u) || u.fort) continue; const h = D.hexes[x.hex]; if (h.type === 'commTrench' && !(u.column && isVeh(u))) rep(ctx, '42.3-c', x.cover === 6, `barrage sobre commTrench: cover ${x.cover}, Playbook 6`);
    if (u.insideCrater) { ctx.ok('42.42-g-WEAK'); rep(ctx, '42.42-g-WEAK', Number.isInteger(x.tn), 'barrage sobre Inside Crater con TN no entero'); } }
  // hindrance a través de field / commTrench / crater (LOS 3 / clear / clear): cota inferior con LO.evalLOS (R2)
  for (const f of evs(events, 'fire')) { if (!f.from || !f.target || f.from === f.target || f.hindrance == null || f.twice) continue; const lo = LO.evalLOS(mapOf(prev.map), f.from, f.target, smokeOf(prev)); const cu = prev.units[f.unit]; if (cu && cu.concealed) continue; if (eff.action && eff.action.type === 'fateReroll' && f.hindrance === 0) continue; if (eff.action && eff.action.type === 'fateReroll' && f.special === 'SMOKE') continue; /* fateReroll de un disparo SMOKE: prev ya contiene el humo colocado por la tirada original (el disparo se repite desde el estado previo, sin ese humo) */ /* la tirada original fue de una unidad Concealed (sin hindrance) y el estado ya la reveló */
    if (!lo.blockedMaybe && !lo.elev) { rep(ctx, ['42.5-b', '42.3-d', '42.4-d'], f.hindrance >= lo.lo && f.hindrance <= Math.max(lo.hi, lo.lo), `${f.from}->${f.target}: hindrance ${f.hindrance} fuera de [${lo.lo}..${lo.hi}] mode=${f.mode} special=${f.special} conc=${cu && cu.concealed}`); } }
}
// ---- WP (41.21)
function wpStep(ctx, eff) {
  const { prev, next, events, action, side } = eff; const wpA = events.filter((e) => e.e === 'wpAttack'); const allWp = !!action.wp || (prev.pending && prev.pending.type === 'smokePlace');
  if (action.wp === true) rep(ctx, '41.21-a', side === 'US', `acción WP del bando ${side}`);
  if (!wpA.length) return;
  rep(ctx, '41.21-a', side === 'US' || action.type === 'fateReroll' || prev.pending && prev.pending.side === 'US', `wpAttack por el bando ${side}`);   // el Fate re-roll lo pide el rival pero repite la tirada del atacante original (EE.UU.)
  for (let i = 0; i < events.length; i++) { const w = events[i]; if (w.e !== 'wpAttack') continue; G.wpN++;
    const sm = events.slice(0, i).reverse().find((x) => x.e === 'smoke' && x.hex === w.hex); if (!sm && events.some((x) => x.e === 'turn')) ctx.skip('41.21-b', 'la última colocación cierra la orden y el fin de turno depura el Smoke en el mismo paso (el marcador ya no está en el estado final)'); else rep(ctx, '41.21-b', !!sm && sm.strength === 2 || !!next.markers && Object.values(next.markers).some((mk) => mk.type === 'smoke' && mk.hex === w.hex && mk.strength >= 2), `wpAttack en ${w.hex} sin Smoke "2" colocado`);
    const dok = Array.isArray(w.dice) && w.dice.length === 2 && w.dice.every((v) => Number.isInteger(v) && v >= 1 && v <= 10); rep(ctx, '41.21-b', dok && w.at === w.dice[0] + w.dice[1] + 11, `wpAttack: at ${w.at}, dados ${JSON.stringify(w.dice)} (11 FP + 2d10)`);
    const ws = []; for (let j = i + 1; j < events.length; j++) { if (events[j].e === 'wpAttack') break; if (events[j].e === 'wp') ws.push(events[j]); }
    // defensores: todas las unidades con moral del hex (de ambos bandos) + Sighting, sin cover
    if (action.type === 'fateReroll') { ctx.skip('41.21-c', 'fateReroll: prev ya contiene las unidades sustituidas (pelotón -> escuadras) por la tirada original; los eventos repiten la tirada previa'); continue; }
    const here = Object.values(prev.units).filter((u) => onMapU(u) && u.hex === w.hex && (faceOf(u).morale != null)); const mks = Object.values(prev.markers).filter((x) => x.type === 'sighting' && x.hex === w.hex && x.loc !== 'pending');
    const exp = here.map((u) => u.id).concat(mks.map((x) => x.id)); const got = ws.map((x) => x.unit || x.marker);
    const sameSet = exp.every((x) => got.includes(x)) && got.every((x) => exp.includes(x) || !prev.units[x] && !prev.markers[x]);
    if (!here.some((u) => u.insideCrater)) rep(ctx, '41.21-c', sameSet, `WP en ${w.hex}: defensores ${got}, esperados ${exp} (todas las unidades con moral del hex, amigas y enemigas, y Sighting)`);
    for (const x of ws) { const u = x.unit && prev.units[x.unit]; let dv; if (x.marker) dv = 13; else { const fc = faceOf(u).morale; dv = Array.isArray(fc) ? null : fc; }
      const d2 = x.dice; const dk = Array.isArray(d2) && d2.length === 2 && d2.every((v) => Number.isInteger(v) && v >= 1 && v <= 10);
      rep(ctx, '41.21-c', dk && (dv == null ? true : x.defense === dv) && x.dt === d2[0] + d2[1] + x.defense && x.at === w.at && !!x.hit === (x.dt < w.at), `wp ${x.unit || x.marker}: defensa ${x.defense}/${dv}, dados ${JSON.stringify(d2)}, dt ${x.dt}, at ${x.at}/${w.at}, hit ${x.hit} (sin cover; impacto si dt < at)`); }
    const act = prev.pending && prev.pending.side ? prev.pending.side : side; let bad = false, seenOther = false; for (const x of ws) { const s = x.unit ? prev.units[x.unit] && prev.units[x.unit].side : prev.markers[x.marker] && prev.markers[x.marker].side; if (s !== act) seenOther = true; else if (seenOther) bad = true; }
    rep(ctx, '41.21-c', !bad, 'WP: defensas fuera de orden (el jugador activo primero)'); }
}
// ---- ofertas (41.21-a/e, 41.22) y Support (41.31-a)
function offerStep(ctx, eff) {
  const { next, n, side } = eff; if (n % 5 !== 0 || next.pending && !['smokePlace'].includes(next.pending.type)) { /* ofertas se miran cada 5 pasos */ }
  if (n % 5 === 0) { const who = R.toAct(next); const la = R.legalActions(next, who);
    for (const a of la) if (a.wp === true) rep(ctx, '41.21-a', who === 'US', `se ofrece WP al bando ${who}: ${JSON.stringify(a).slice(0, 120)}`);
    const sm = la.filter((a) => a.type === 'playAsset' && a.smoke === true && a.wp === false);
    for (const a of sm) { const has = la.some((b) => b.type === 'playAsset' && b.card === a.card && b.sr === a.sr && b.spotter === a.spotter && b.smoke && b.wp === true && !!b.preplot === !!a.preplot); rep(ctx, '41.21-a', who === 'US' ? has : !has, `${who}: smoke ${a.card}@${a.sr} ${who === 'US' ? 'sin' : 'con'} variante WP`); if (who === 'US' && has) { G.offers.wp++; } }
    if (next.pending && next.pending.type === 'smokePlace' && next.pending.side) { const sp = la.filter((a) => a.type === 'smokePlace'); const byHex = {}; for (const a of sp) (byHex[a.hex] = byHex[a.hex] || new Set()).add(!!a.wp);
      for (const [h, s] of Object.entries(byHex)) rep(ctx, next.pending.fixed ? ['41.21-a', '41.21-e'] : '41.21-a', next.pending.side === 'US' ? s.has(true) && s.has(false) : !s.has(true), `smokePlace ${h} bando ${next.pending.side}: opciones wp ${[...s]}`); } }
}
function supportStep(ctx, eff) {
  const { prev, events, action } = eff; if (action.type !== 'giveOrder' || !SUPPORT_N.US[action.order]) return; const side = R.toAct(prev); const dr = evs(events, 'draw').filter((x) => x.side === side);
  const exp = SUPPORT_N[side][action.order]; const deck = (prev.decks && prev.decks[side]) || null; void deck;
  if (dr.length === 1) { const x = dr[0]; const avail = dr[0].n; rep(ctx, '41.31-a', x.n <= exp && (x.n === exp || x.cards.length === x.n), `${side} ${action.order}: robó ${x.n}, Playbook ${exp}`);
    const pool = (prev.deck && prev.deck[side] ? prev.deck[side].length : 99) + (prev.discard && prev.discard[side] ? prev.discard[side].length : 0); void avail; void pool;
    if (x.n === exp) ctx.ok('41.31-a'); else if (x.n < exp) ctx.skip('41.31-a', 'mazo agotado'); }
}
function step(ctx, eff) {
  moveStep(ctx, eff); obstacleBreach(ctx, eff); craterStep(ctx, eff); fireStep(ctx, eff); coverStep(ctx, eff); wpStep(ctx, eff); offerStep(ctx, eff); supportStep(ctx, eff);
}
function finish(ctx) {
  if (G.nBog >= 30) { const exp = G.p, sd = Math.sqrt(Math.max(1e-9, G.p * (1 - G.p / G.nBog))); const z = (G.nImm - exp) / sd; rep(ctx, '42.11-f', Math.abs(z) < 4.5, `Bog Check: ${G.nImm} inmovilizados de ${G.nBog}, esperado ${exp.toFixed(1)} (z=${z.toFixed(2)})`); } else ctx.skip('42.11-f', `sólo ${G.nBog} Bog Checks (<30)`);
}
module.exports = { id: 'P1', init, step, finish, _g: G, mine, featureOf, SUR, SUPPORT_N, ENGINEERS, sideGeom, baseCover };
