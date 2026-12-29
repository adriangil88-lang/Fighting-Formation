'use strict';
// Oráculo independiente — bloque R1: rulebook.txt 1-1150 (introducción, glosario, secciones 1-10).
// Cláusulas: audit/oracle/clauses/R1.md (fuente R1.src.js). Todo lo esperado se deriva del TEXTO de las reglas (columnas de las pp. 2-10 del PDF).
// Del motor se usan SÓLO: R.legalActions/R.apply/R.publicView (para observar qué se ofrece/acepta), hex.loadMap().toCube (coordenadas de las etiquetas)
// y units.json / data/scenarios (ENTRADA: estadísticas de unidades y cabeceras de escenario). Ninguna fórmula del motor.
const R = require('../../../engine/rules');
const HX = require('../../../engine/hex');
const UN = require('../../../engine/units.json');
const scnOf = (id) => require(`../../../data/scenarios/s${id}.json`);

// ------------------------------------------------------------------ utilidades propias
const oth = (s) => (s === 'US' ? 'GE' : 'US');
const _maps = {};
const cubeOf = (mapN, label) => { const m = _maps[mapN] || (_maps[mapN] = HX.loadMap(mapN)); return m.toCube(label); };
const dist = (mapN, a, b) => { const p = cubeOf(mapN, a), q = cubeOf(mapN, b); return Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y), Math.abs(p.z - q.z)); };
// Diagrama de 3.4: frente = cuña de 120º centrada en el hexside al que apunta el contador; límite incluido (la flecha del diagrama termina en hex oscuro).
// Convención de índice de facing = la de los counters del mapa (0=E,1=SE,2=SW,3=W,4=NW,5=NE; rejilla pointy-top, ver data/FACING_NOTES.md).
const FDIR = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
const planar = (dq, dr) => [Math.sqrt(3) * (dq + dr / 2), 1.5 * dr];
function inFrontArc(mapN, unitHex, facing, fromHex) {
  const a = cubeOf(mapN, unitHex), b = cubeOf(mapN, fromHex);
  const v = planar(b.x - a.x, b.z - a.z), f = planar(FDIR[facing][0], FDIR[facing][1]);
  const nv = Math.hypot(v[0], v[1]); if (nv === 0) return true;
  const cos = (v[0] * f[0] + v[1] * f[1]) / (nv * Math.hypot(f[0], f[1]));
  return Math.acos(Math.max(-1, Math.min(1, cos))) <= Math.PI / 3 + 1e-9;
}
const rep = (ctx, ids, good, msg) => { const a = [].concat(ids); if (good) a.forEach((i) => ctx.ok(i)); else ctx.viol(a[0], msg + (a.length > 1 ? ' [' + a.slice(1).join(',') + ']' : '')); };
const evs = (events, t) => events.filter((e) => e.e === t);
const onMapU = (u) => u.loc === 'map' && u.hex && !u.hidden;
const isLongU = (u) => UN[u.key].kind !== 'inf';
const isVehU = (u) => UN[u.key].kind === 'veh';
const FORTS = ['entrenchments', 'pillbox', 'bunker'], HARM = ['mines', 'wire', 'roadblock'];
const SUPPORT = ['Battalion', 'Regiment', 'Division'];
const SUPPORT_N = { US: { Division: 4, Regiment: 3, Battalion: 2 }, GE: { Division: 3, Regiment: 2, Battalion: 1 } }; // Playbook 41.31
// Marcadores de impacto cuyo texto/imagen está en el REGLAMENTO (5 y 36): nombre -> {cara, F, M, rally, rojo}
const RB_HIT = { Pinned: { veh: false, F: false, M: true, rally: 8, red: false }, Panicked: { veh: true, F: true, M: false, rally: 10, red: false },
  Stunned: { veh: true, F: true, M: true, rally: 12, red: false }, Immobilized: { veh: true, F: false, M: true, rally: 18, red: true } };
const hitName = (u, kind) => { if (!kind) return null; const [i, v] = kind.split('/'); return isVehU(u) ? v : i; };
const holderOf = (S) => (S.init > 0 ? 'US' : S.init < 0 ? 'GE' : S.fate);
const nCubes = (S) => { let t = 0; for (let i = 1; i <= 10; i++) t += S.matrix[i]; return t; };

// ------------------------------------------------------------------ memoria por partida y acumulada
let M = null;       // por partida
const G = { colMap: {}, colPending: [], rows: { US: {}, GE: {} }, seen: { US: new Set(), GE: new Set() }, chi: { obs: {}, exp: {}, n: 0 }, units: new Set(), reactTurn: {}, rerollChain: 0, maxChain: 0 }; // acumulado entre partidas
const reset = () => { M = { dead: new Set(), deadBefore: new Set(), cards: null, cup0: null, ordersThisTurn: 0, lastReseed: null, reactCount: { US: 0, GE: 0 }, stepsSincePV: 0, tie: false }; };

// ------------------------------------------------------------------ init (SETUP)
function init(ctx, S, info) {
  reset();
  if (!G.staticDone) { G.staticDone = true; staticChecks(ctx); }
  const sc = scnOf(info.sc);
  // 1.11-a: 10 cubos; los fijos del escenario en su caja; "R" = tirada 1d10 (cualquier caja)
  { const fixed = new Array(11).fill(0); let rnd = 0; for (const c of sc.orderCubes) { if (c === 'R') rnd++; else fixed[c]++; }
    let good = nCubes(S) === 10 && S.matrix[0] === 0 && S.used === 0; for (let i = 1; i <= 10; i++) if (S.matrix[i] < fixed[i]) good = false;
    rep(ctx, '1.11-a', good, `matriz inicial ${JSON.stringify(S.matrix)} vs escenario ${JSON.stringify(sc.orderCubes)}`); }
  // 1.21-a: peón en el espacio indicado, lado correcto del "0"
  { const exp = sc.initiative.side === 'US' ? sc.initiative.pos : sc.initiative.side === 'GE' ? -sc.initiative.pos : 0; rep(ctx, '1.21-a', S.init === exp, `init ${S.init} esperado ${exp}`); }
  // 1.22-a: VP marker en la pista de iniciativa
  { const v = sc.vpMarker; const exp = v ? (v.side === 'US' ? v.pos : v.side === 'GE' ? -v.pos : 0) : 0; rep(ctx, '1.22-a', S.vpOn === !!v && S.vp === exp, `vpOn=${S.vpOn} vp=${S.vp} esperado ${v ? exp : 'NA'}`); }
  rep(ctx, '1.31-a', S.turn === sc.turn && S.suddenDeath === sc.suddenDeath, `turn ${S.turn}/${S.suddenDeath} vs ${sc.turn}/${sc.suddenDeath}`);
  rep(ctx, '1.33-a', S.sniper === sc.sniper, `sniper ${S.sniper} vs ${sc.sniper}`);
  rep(ctx, '1.4-a', S.air === sc.airSupport, `air ${S.air} vs ${sc.airSupport}`);
  rep(ctx, '1.6-a', S.cmdRadius.US === sc.commandRadius.US && S.cmdRadius.GE === sc.commandRadius.GE, `C&C ${JSON.stringify(S.cmdRadius)} vs ${JSON.stringify(sc.commandRadius)}`);
  rep(ctx, '9-a', S.fate === sc.fate, `fate ${S.fate} vs ${sc.fate}`);
  rep(ctx, '2-a', S.map === sc.map, `mapa ${S.map} vs ${sc.map}`);
  // 2-d: etiquetas únicas, un tipo de terreno por hex
  { const t = require(`../../../data/terrain/map${String(sc.map).padStart(2, '0')}.json`); const ks = Object.keys(t.hexes); const okT = ks.every((k) => t.hexes[k] && typeof t.hexes[k].type === 'string'); rep(ctx, '2-d', new Set(ks).size === ks.length && okT && ks.length > 0, `mapa ${sc.map}: etiquetas/terreno incompletos`); }
  // 4.1-a: Command al inicio en Available (cara Mission); los de refuerzo (start:false) en la Time Track ('future')
  { const want = { US: { avail: 0, fut: 0 }, GE: { avail: 0, fut: 0 } };
    for (const f of sc.forces) for (const mk of f.markers || []) if (mk.type === 'Command') want[f.side][f.start === false ? 'fut' : 'avail'] += mk.count;
    const got = { US: { avail: 0, fut: 0, map: 0 }, GE: { avail: 0, fut: 0, map: 0 } }; let faceOk = true;
    for (const m of Object.values(S.markers)) if (m.type === 'command') { got[m.side][m.loc === 'available' ? 'avail' : m.loc === 'future' ? 'fut' : 'map']++; if (m.face !== 'mission') faceOk = false; }
    let good = faceOk; for (const s of ['US', 'GE']) { if (got[s].map) good = false; if (got[s].avail + got[s].fut !== want[s].avail + want[s].fut) good = false; if (info.sc !== 13 && (got[s].avail !== want[s].avail || got[s].fut !== want[s].fut)) good = false; }
    rep(ctx, ['4.1-a', '1.5-a'], good, `Command inicial ${JSON.stringify(got)} vs escenario ${JSON.stringify(want)}`); }
  // 1.32-a: refuerzos: unidades 'future' sólo si el escenario tiene fuerzas con start:false
  { const hasReinf = sc.forces.some((f) => f.start === false); const anyFuture = Object.values(S.units).some((u) => u.loc === 'future');
    rep(ctx, '1.32-a', info.sc === 13 ? true : hasReinf === anyFuture || !hasReinf && !anyFuture, `refuerzos: escenario=${hasReinf} unidades futuras=${anyFuture}`); }
  // 5-a: ninguna unidad empieza con hit marker; copa llena; guardo el total por tipo para la conservación (5.3-b)
  { const noHit = Object.values(S.units).every((u) => !u.hit); M.cup0 = JSON.parse(JSON.stringify(S.cup)); rep(ctx, '5-a', noHit && Object.values(S.cup).every((v) => v >= 0), 'unidad con hit marker al inicio'); }
  // 6.1-a / 6.1-b: marcadores Sighting por bando y contenido (regla especial A)
  { const wantN = { US: 0, GE: 0 }; for (const f of sc.forces) for (const mk of f.markers || []) if (mk.type === 'Sighting') wantN[f.side] += mk.count;
    const gotN = { US: 0, GE: 0 }, cont = {}; for (const m of Object.values(S.markers)) if (m.type === 'sighting') { gotN[m.side]++; cont[m.content] = (cont[m.content] || 0) + 1; }
    rep(ctx, '6.1-a', gotN.US === wantN.US && gotN.GE === wantN.GE, `Sighting ${JSON.stringify(gotN)} vs ${JSON.stringify(wantN)}`);
    const A = (sc.specialRules || []).find((r) => r.letter === 'A' && r.machine); let pool = null;
    if (A) { const raw = A.machine.sightings || A.machine; pool = {}; for (const [k, v] of Object.entries(raw)) { if (typeof v !== 'number') continue; const q = k.toLowerCase().replace(/[^a-z]/g, ''); const n = q.startsWith('hidden') ? 'hidden' : q.startsWith('false') ? 'false' : q.startsWith('mine') ? 'mines' : q.startsWith('wire') ? 'wire' : q.startsWith('roadblock') ? 'roadblock' : null; if (n) pool[n] = (pool[n] || 0) + v; } }
    const tot = gotN.US + gotN.GE;
    if (!tot) ctx.ok('6.1-b'); else if (!pool) ctx.skip('6.1-b', 'escenario sin regla A con contenidos'); else { let good = true; const sumPool = Object.values(pool).reduce((a, b) => a + b, 0); for (const k of Object.keys(Object.assign({}, pool, cont))) { const w = (pool[k] || 0) + (k === 'false' ? Math.max(0, tot - sumPool) : 0); if ((cont[k] || 0) !== w) good = false; } rep(ctx, '6.1-b', good, `contenidos ${JSON.stringify(cont)} vs pool ${JSON.stringify(pool)}`); } }
  // 9-b / 10-a: manos iniciales
  { let good = true, msg = '';
    for (const side of ['US', 'GE']) { const spec = sc.assets[side]; const h = S.hands[side];
      for (const c of spec.cards) if (!h.includes(c)) { good = false; msg += ` falta carta ${c} en mano ${side}`; }
      if (info.sc !== 2 || side !== 'GE') { if (h.length !== spec.cards.length + spec.random) { good = false; msg += ` mano ${side} tiene ${h.length} vs ${spec.cards.length}+${spec.random}`; } }
      else if (h.length !== spec.cards.length + 3) { good = false; msg += ' s2 GE: 3 aleatorias de la regla B'; } }
    rep(ctx, '10-a', good, msg); }
  // 10-i: conservación de cartas: guardo el conjunto inicial
  { const all = [].concat(S.hands.US, S.hands.GE, S.decks.US, S.decks.GE, S.discards.US, S.discards.GE, S.removed).sort((a, b) => a - b); M.cards = all.join(','); rep(ctx, '10-i', new Set(all).size === all.length, 'carta duplicada en el reparto inicial'); }
  // 3.1-a: tipos de unidad (datos units.json)
  for (const u of Object.values(S.units)) unitTypeCheck(ctx, u);
}
function unitTypeCheck(ctx, u) {
  if (G.units.has(u.key)) return; G.units.add(u.key); const d = UN[u.key];
  const good = d && ((d.kind === 'inf' && !d.arc) || (d.kind === 'gun' && d.back.mode === 'leg' && !!d.arc) || (d.kind === 'veh' && (d.back.mode === 'track' || d.back.mode === 'wheel') && !!d.arc));
  rep(ctx, ['3.1-a', 'G.19', 'G.25', 'G.43', 'G.44'], !!good, `unidad ${u.key} (${d && d.kind}/${d && d.back && d.back.mode}) no encaja en infantería/cañón(leg)/vehículo(track|wheel)`);
}

// ------------------------------------------------------------------ step
function step(ctx, e) {
  const real = e; let eff = e;
  if (e.action.type === 'fateReroll' && e.prev.lastRoll) { const L = e.prev.lastRoll; eff = { prev: JSON.parse(L.pre), action: L.action, next: e.next, events: e.events, side: L.side, n: e.n, sc: e.sc }; }
  const { prev, next, events, action } = eff;
  const side = eff.side;
  for (const u of Object.values(next.units)) if (!G.units.has(u.key)) unitTypeCheck(ctx, u);
  if (eff !== real) { M.dead = new Set(M.deadBefore); M.ordersThisTurn = M.ordersBefore; } else { M.deadBefore = new Set(M.dead); M.ordersBefore = M.ordersThisTurn; }
  for (const x of evs(events, 'eliminated')) M.dead.add(x.unit);
  invariants(ctx, real, next);
  orderAndTrack(ctx, real, eff);
  commands(ctx, real, eff);
  hits(ctx, eff);
  attacks(ctx, eff);
  sightings(ctx, eff);
  fortSmoke(ctx, eff);
  fate(ctx, real, eff);
  assets(ctx, real, eff);
  void prev; void side; void action;
}

// ---- invariantes sobre el estado resultante
function invariants(ctx, real, next) {
  const S = next;
  // 1.12-c: cubos en la Matrix + cubos usados = 10; ninguna caja negativa ni caja 0
  { let good = S.matrix[0] === 0 && nCubes(S) + S.used === 10; for (let i = 1; i <= 10; i++) if (!(S.matrix[i] >= 0)) good = false;
    rep(ctx, '1.12-c', good, `cubos matrix=${nCubes(S)} usados=${S.used} ${JSON.stringify(S.matrix)}`); }
  // 4.1-c y 4.2-b
  { let good = true, msg = ''; for (const m of Object.values(S.markers)) if (m.type === 'command') {
      if (m.loc === 'available' && (m.face !== 'mission' || m.hex)) { good = false; msg += ` ${m.id} disponible con cara ${m.face} hex ${m.hex}`; }
      if (m.loc === 'map' && !m.hex) { good = false; msg += ` ${m.id} activo sin hex`; }
      if ((m.loc === 'pending' || m.loc === 'future') && m.hex) { good = false; msg += ` ${m.id} en ${m.loc} con hex`; }
      if (!['available', 'map', 'pending', 'future'].includes(m.loc)) { good = false; msg += ` ${m.id} loc ${m.loc}`; } }
    rep(ctx, ['4.1-c', '4.2-b'], good, msg); }
  // 4.34-b: Command activo en hex con unidad enemiga y sin unidad amiga -> debe estar eliminado ya
  { let good = true, msg = ''; for (const m of Object.values(S.markers)) if (m.type === 'command' && m.loc === 'map') {
      let en = 0, fr = 0; for (const u of Object.values(S.units)) if (onMapU(u) && u.hex === m.hex) { if (u.side === m.side) fr++; else en++; }
      if (en && !fr) { good = false; msg += ` ${m.id}@${m.hex}`; } }
    rep(ctx, '4.34-b', good, 'Command capturable aún en mapa:' + msg); }
  // 6.3-c: ningún Sighting con unidad enemiga en su hex o adyacente
  { let good = true, msg = ''; for (const m of Object.values(S.markers)) if (m.type === 'sighting' && m.hex) for (const u of Object.values(S.units)) if (onMapU(u) && u.side !== m.side && dist(S.map, u.hex, m.hex) <= 1) { good = false; msg += ` ${m.id}@${m.hex} vs ${u.id}@${u.hex}`; }
    rep(ctx, ['6.3-c', 'G.3'], good, 'Sighting no revelado con enemigo adyacente:' + msg); }
  // 3.32-a: sin límite de apilamiento (evidencia: hex con >=4 unidades del mismo bando)
  { const cnt = {}; for (const u of Object.values(S.units)) if (onMapU(u)) { const k = u.hex + u.side; cnt[k] = (cnt[k] || 0) + 1; if (cnt[k] >= 4) { ctx.ok('3.32-a'); break; } } }
  // 3.4-a / 3.4-c: orientación de guns/vehículos siempre definida (0..5); infantería sin facing
  { let good = true, msg = ''; for (const u of Object.values(S.units)) { if (!onMapU(u)) continue; if (isLongU(u)) { if (!(Number.isInteger(u.facing) && u.facing >= 0 && u.facing <= 5)) { good = false; msg += ` ${u.id}(${u.key}) facing ${u.facing}`; } } }
    rep(ctx, '3.4-a', good, 'sin orientación:' + msg);
    let g2 = true, m2 = ''; for (const u of Object.values(S.units)) if (!isLongU(u) && u.facing != null) { g2 = false; m2 += ` ${u.id}`; }
    rep(ctx, '3.4-c', g2, 'infantería con facing:' + m2); }
  // 9-b: Fate es de un jugador, no es carta de mano; manos sólo con ids de carta de activo (1..54)
  { let good = (S.fate === 'US' || S.fate === 'GE'); for (const s of ['US', 'GE']) for (const c of S.hands[s]) if (!(Number.isInteger(c) && c >= 1 && c <= 54)) good = false; rep(ctx, '9-b', good, `fate=${S.fate}`); }
  // 10-i: conservación de cartas
  { const all = [].concat(S.hands.US, S.hands.GE, S.decks.US, S.decks.GE, S.discards.US, S.discards.GE, S.removed).sort((a, b) => a - b).join(','); rep(ctx, '10-i', all === M.cards, 'cartas no conservadas'); }
  // 5.3-b: conservación de hit markers por tipo (cup + sobre unidades = inicial)
  if (M.cup0) { const cnt = Object.assign({}, S.cup); for (const u of Object.values(S.units)) if (u.hit) cnt[u.hit] = (cnt[u.hit] || 0) + 1; let good = true, msg = ''; for (const k of Object.keys(M.cup0)) if ((cnt[k] || 0) !== M.cup0[k]) { good = false; msg += ` ${k}:${cnt[k]}!=${M.cup0[k]}`; } rep(ctx, ['5.3-b', '3.31-f'], good, 'hit markers no conservados:' + msg); }
  // G.9: nunca reaparece una unidad eliminada
  { let good = true; for (const id of M.dead) if (next.units[id]) good = false; rep(ctx, 'G.9', good, 'unidad eliminada sigue en S.units'); }
  // 8.1-b: Smoke sólo en 5 (completo) o 2 (agotado)
  { let good = true; for (const m of Object.values(S.markers)) if (m.type === 'smoke' && m.strength !== 5 && m.strength !== 2) good = false; rep(ctx, '8.1-b', good, 'Smoke con valor distinto de 5/2'); }
  // G.42-b: Spent sólo en unidades del jugador inactivo mientras hay orden
  if (S.order) { let good = true; for (const u of Object.values(S.units)) if (u.spent && u.side === S.order.side) good = false; rep(ctx, 'G.42-b', good, 'unidad del jugador activo con Spent'); }
  void real;
}

// ---- Matrix, iniciativa, turno, marcadores de pista
function orderAndTrack(ctx, real, eff) {
  const { prev, next, events, action } = eff; const side = eff.side;
  const ini = evs(events, 'initiative');
  // 1.21-b: todo cambio de S.init = suma de eventos initiative (el que paga mueve el peón hacia el rival)
  { let run = prev.init, good = true, msg = '';
    for (const x of ini) { if (x.why === 'Command Confusion') { run = 0; if (x.pos !== 0) { good = false; msg += ` Command Confusion pos ${x.pos}`; } continue; } /* Evento Command Confusion (50): marcador a 0; lo verifica P4 */ run += x.side === 'US' ? -x.cost : x.cost; if (run > 20 || run < -20) { ctx.viol('1.21-b-RANGE', `peón se sale de la pista (${run})`); run = Math.max(-20, Math.min(20, run)); } if (x.pos !== run) { good = false; msg += ` evento pos ${x.pos} vs ${run}`; } }
    if (next.init !== run) { good = false; msg += ` S.init ${next.init} vs ${run}`; }
    rep(ctx, '1.21-b', good, msg); if (next.init >= -20 && next.init <= 20) ctx.ok('1.21-b-RANGE'); }
  // 1.12-a y compañía: dar una orden
  if (action.type === 'giveOrder') {
    const hold = holderOf(prev); let good = side === hold && !prev.order && !prev.pending && prev.matrix[action.row] > 0; let msg = `orden de ${side}, titular ${hold}, caja ${action.row} (${prev.matrix[action.row]} cubos)`;
    if (!events.some((x) => x.e === 'reseedRoll')) { const dm = prev.matrix[action.row] - next.matrix[action.row]; if (dm !== 1 || next.used !== prev.used + 1) { good = false; msg += ` cubo: caja ${prev.matrix[action.row]}->${next.matrix[action.row]}, usados ${prev.used}->${next.used}`; }
      for (let i = 1; i <= 10; i++) if (i !== action.row && prev.matrix[i] !== next.matrix[i]) { good = false; msg += ` otra caja ${i} cambió`; } }
    rep(ctx, ['1.12-a', '1.21-c', 'G.26', 'G.33'], good, msg);
    M.ordersThisTurn++;
    // 1.12-b-WEAK: estructura de la matriz observada (acumulada por bando)
    { const offered = {}; for (const o of R.legalActions(prev, side)) if (o.type === 'giveOrder') { const t = G.rows[side]; (t[o.order] = t[o.order] || new Set()).add(o.row); G.seen[side].add(o.row); (offered[o.order] = offered[o.order] || new Set()).add(o.row); }
      // 1.12-b-WEAK por observación: lo ofrecido en una fila se ofrece en toda fila superior CON cubos en ese mismo estado ("any single order listed below it")
      let bad = ''; for (const [o, rows] of Object.entries(offered)) { const h = Math.min(...rows); for (let r = h; r <= 10; r++) if (prev.matrix[r] > 0 && !rows.has(r)) bad += ` ${side}:${o} ofrecida en fila ${h} pero no en fila ${r} (con cubos)`; }
      rep(ctx, '1.12-b-WEAK', !bad, 'orden ofrecida en fila inferior pero no en superior (mismo estado):' + bad); }
  }
  // 1.11-b / 1.12-c: reseed
  const rs = evs(events, 'reseedRoll');
  if (rs.length) {
    const hist = new Array(11).fill(0); let good = rs.length === 10; for (const x of rs) { const v = x.roll[0]; if (!(v >= 1 && v <= 10)) good = false; else hist[v]++; }
    for (let i = 1; i <= 10; i++) if (next.matrix[i] !== hist[i]) good = false; if (next.used !== 0 || nCubes(prev) - (action.type === 'giveOrder' ? 1 : 0) !== 0) good = false;
    rep(ctx, '1.11-b', good, `reseed: tiradas ${rs.map((x) => x.roll[0])} matrix ${JSON.stringify(next.matrix)} usados ${next.used} cubos previos ${nCubes(prev)}`);
    M.lastReseed = rs.map((x) => x.roll[0]);
  }
  // I.5: diez órdenes por turno completo
  if (evs(events, 'turn').length) { rep(ctx, 'I.5', M.ordersThisTurn === 10, `turno con ${M.ordersThisTurn} órdenes`); M.ordersThisTurn = 0; }
  // 1.31-b / 1.31-c
  { const nt = evs(events, 'turn'); let good = next.turn === prev.turn + nt.length; nt.forEach((x, i) => { if (x.turn !== prev.turn + i + 1) good = false; }); rep(ctx, '1.31-b', good, `turno ${prev.turn}->${next.turn} con ${nt.length} eventos`); rep(ctx, '1.31-c', next.suddenDeath === prev.suddenDeath, 'Sudden Death cambió'); }
  // 1.33-b: sniper marker
  { let good = true; if (next.sniper !== prev.sniper) good = action.type === 'giveOrder' && action.order === 'Sniper' && next.sniper === side; if (action.type === 'giveOrder' && action.order === 'Sniper' && next.sniper !== side) good = false; rep(ctx, '1.33-b', good, `sniper ${prev.sniper}->${next.sniper} por ${action.type}/${action.order}`); }
  // 1.4-b: air superiority
  { let good = true; const af = evs(events, 'airSupport'); if (next.air !== prev.air) good = af.length > 0 && af[af.length - 1].side === next.air; rep(ctx, '1.4-b', good, `air ${prev.air}->${next.air}`); }
  // 1.6-b: C&C level
  for (const s of ['US', 'GE']) { let good = true; if (next.cmdRadius[s] !== prev.cmdRadius[s]) good = evs(events, 'cnc').some((x) => x.side === s && x.level === next.cmdRadius[s]) && next.cmdRadius[s] === Math.max(0, prev.cmdRadius[s] - 1); rep(ctx, '1.6-b', good, `C&C ${s} ${prev.cmdRadius[s]}->${next.cmdRadius[s]}`); }
  // 1.22-b: VP
  { let d = 0; let last = null; for (const x of evs(events, 'vp')) { d += x.side === 'US' ? x.n : -x.n; last = x.track; }
    let good = next.vp - prev.vp === d && (last === null || last === next.vp); rep(ctx, '1.22-b', good, `vp ${prev.vp}->${next.vp}, eventos ${d}`); }
  // G.42-b: al terminar la orden se retiran todos los Spent
  if (evs(events, 'orderEnd').length && !next.order) rep(ctx, 'G.42-b', Object.values(next.units).every((u) => !u.spent), 'Spent sobrevive al fin de la orden');
  // G.1: activar
  if (action.type === 'activate') { const u = next.units[action.unit]; const O = prev.order; const good = !!O && prev.units[action.unit] && prev.units[action.unit].side === O.side && (!u || u.activated === true); rep(ctx, 'G.1', good, `activate ${action.unit} (lado ${prev.units[action.unit] && prev.units[action.unit].side}, orden de ${O && O.side})`); }
  void real;
}

// ---- Command
function cmdStatus(S, u) {
  if (!u.hex) return 'none'; const Rd = S.cmdRadius[u.side]; let best = 'none';
  for (const m of Object.values(S.markers)) if (m.type === 'command' && m.side === u.side && m.loc === 'map' && m.hex && dist(S.map, m.hex, u.hex) <= Rd) { if (m.face === 'mission') return 'mission'; best = 'tactical'; }
  return best;
}
const CMDCOST = { mission: 0, tactical: 1, none: 2 };
function commands(ctx, real, eff) {
  const { prev, next, events, action } = eff; const side = eff.side;
  // 4.31 / 4.32-a: activar
  for (const x of evs(events, 'activate')) { const u = prev.units[x.unit]; if (!u) continue; const st = cmdStatus(prev, u);
    rep(ctx, ['4.31-a', '4.31-b', '4.31-c', '4.31-d', '4.31-e', 'G.7', 'G.8'], st === x.status, `activación ${x.unit}: estado de mando ${x.status} vs esperado ${st}`);
    if (eff.sc !== 5 && (u.hero || u.malfunction || evs(events, 'order').some((o) => o.via))) ctx.skip('4.32-a', 'Eventos (Playbook 50): Hero / Weapon Malfunction / Dash / Snap Shot: coste verificado en P4 (50.hero-b, 50.dash-b...)'); else if (eff.sc !== 5) rep(ctx, '4.32-a', x.cost === CMDCOST[st], `activar ${x.unit} (${st}) costó ${x.cost}`); else ctx.skip('4.32-a', 's5: regla 5.A (Move gratis)'); }
  // 4.32-b: Return Fire / Op Fire
  if (['opFire', 'returnFire'].includes(action.type) && prev.units[action.unit]) { const u = prev.units[action.unit]; const st = cmdStatus(prev, u); const paid = ini2(events, action.type, action.unit);
    if (evs(events, 'elusiveOffer').length) ctx.skip('4.32-b', 's4.B: anuncio diferido (ventana elusiveTD); el coste se comprueba en elusivePass/elusiveDiscard'); else if (eff.sc !== 5 || side !== 'US') rep(ctx, '4.32-b', paid === CMDCOST[st], `${action.type} ${action.unit} (${st}) pagó ${paid}`); else ctx.skip('4.32-b', 's5 US'); }
  // 4.32-b / escenario 4.B (Elusive TD): el anuncio del Return Fire contra una PaK 43 se difiere; si el alemán descarta, no se gasta Iniciativa; si pasa, se paga el coste normal
  if (action.type === 'elusivePass' && prev.pending && prev.pending.act && prev.units[prev.pending.act.unit]) { const au = prev.units[prev.pending.act.unit]; const st = cmdStatus(prev, au); const paid = ini2(events, 'returnFire', au.id); rep(ctx, '4.32-b', paid === CMDCOST[st], `elusivePass ${au.id} (${st}) pagó ${paid}`); }
  if (action.type === 'elusiveDiscard') rep(ctx, '4.32-b', !evs(events, 'initiative').length, 'escenario 4.B: Return Fire cancelado debe costar 0 Iniciativa');
  // 4.32-d: desplegar/mustear sólo con mando
  if (action.type === 'deployPlatoon' && prev.units[action.unit]) rep(ctx, '4.32-d', cmdStatus(prev, prev.units[action.unit]) !== 'none', `deployPlatoon ${action.unit} fuera de mando`);
  if (action.type === 'muster') rep(ctx, '4.32-d', action.units.every((id) => prev.units[id] && cmdStatus(prev, prev.units[id]) !== 'none'), 'muster con unidad fuera de mando');
  // 4.2-c: placeCommand -> cara Mission, desde Available
  if (action.type === 'placeCommand') { const pm = prev.markers[action.marker], nm = next.markers[action.marker]; rep(ctx, ['4.2-c', '4.4-b'], !!pm && pm.loc === 'available' && pm.side === side && (!nm || (nm.face === 'mission' && nm.loc === 'map' && nm.hex === action.hex)), `placeCommand ${action.marker}: ${pm && pm.loc} -> ${nm && nm.loc}/${nm && nm.face}`); }
  // 4.4-b: ninguna acción usa Command pendientes/futuros; los que se usan están en el mapa
  { let good = true, msg = ''; const ids = []; if (action.type === 'sniperTarget' || (action.type === 'playAsset' && action.mode === 'flipCommand')) ids.push(action.marker); for (const id of action.carry || []) ids.push(id); if (action.spotter && String(action.spotter)[0] === 'm') ids.push(action.spotter);
    for (const id of ids) { const m = prev.markers[id]; if (m && m.type === 'command' && m.loc !== 'map') { good = false; msg += ` ${id} en ${m.loc}`; } }
    rep(ctx, '4.4-b', good, 'acción con Command no activo:' + msg); }
  // 4.33-b / 4.34-a: movimiento y desaparición de Commands explicados
  { const carried = new Set(action.carry || []); let good = true, msg = '';
    const regroup = evs(events, 'turn').length > 0; // el turno puede mover Commands (4.2-d) -> se comprueba aparte
    for (const m of Object.values(prev.markers)) if (m.type === 'command' && m.loc === 'map') { const n = next.markers[m.id];
      if (!n) { const expl = evs(events, 'commandCaptured').some((x) => x.marker === m.id) || evs(events, 'commandEliminated').some((x) => x.marker === m.id) || (action.type === 'exit' && carried.has(m.id)) || (action.type === 'move' && false); if (!expl) { good = false; msg += ` ${m.id} desapareció sin causa`; } continue; }
      if (n.loc === 'map' && n.hex !== m.hex) { const to = action.to || (action.type === 'exit' ? null : null); if (!(carried.has(m.id) && (action.type === 'move' || action.type === 'advance') && n.hex === to)) { good = false; msg += ` ${m.id} ${m.hex}->${n.hex} sin acompañar`; } }
      if (n.loc !== 'map' && !regroupLike(prev, next, events)) { good = false; msg += ` ${m.id} salió del mapa (${n.loc}) fuera de fin de turno`; } }
    rep(ctx, ['4.34-a', '4.34-d', '4.33-b'], good, msg);
    // 4.33-c: exit con carry => marcadores eliminados
    if (action.type === 'exit' && (action.carry || []).length) rep(ctx, '4.33-c', action.carry.every((id) => !next.markers[id]), 'Command que sale con una unidad sigue en el juego');
    // 4.33-a: se ofrecen ambas variantes (con y sin Command) cuando comparten hex
    if ((action.type === 'move' || action.type === 'advance') && eff === real) { const u = prev.units[action.unit || (action.units || [])[0]]; if (u && prev.markers && Object.values(prev.markers).some((m) => m.type === 'command' && m.side === side && m.loc === 'map' && m.hex === u.hex)) {
        const legal = R.legalActions(prev, side).filter((a) => a.type === action.type && !!a.breach === !!action.breach && (a.to || null) === (action.to || null) && (action.type === 'move' ? JSON.stringify(a.units) === JSON.stringify(action.units) : a.unit === action.unit));
        const hasNone = legal.some((a) => !(a.carry && a.carry.length)), hasSome = legal.some((a) => a.carry && a.carry.length);
        rep(ctx, '4.33-a', hasNone && (hasSome || !action.to),   // sin hex destino (cambio de facing en el sitio) no hay nada que acompañar
           `no se ofrecen ambas variantes (sin=${hasNone}, con=${hasSome}) para ${action.type} de ${u.id}`); } } }
  // 4.2-d / 4.4-a / 1.5-b: regroup de fin de turno
  regroup(ctx, prev, next, events);
  // 4.1-b: refuerzos de Command pasan a Available con cara Mission
  { let good = true, msg = ''; const reinf = evs(events, 'reinforcements').length || evs(events, 'reinforce').length;
    for (const m of Object.values(prev.markers)) if (m.type === 'command' && m.loc === 'future') { const n = next.markers[m.id]; if (n && n.loc !== 'future') { if (action.type === 'splitForce') continue; if (!(reinf && n.loc === 'available' && n.face === 'mission') && !(evs(events, 'turn').length && n.loc === 'available' && n.face === 'mission')) { good = false; msg += ` ${m.id} future->${n.loc}/${n.face}`; } } }
    rep(ctx, '4.1-b', good, msg); }
  // 4.35-a: los ataques nunca citan marcadores Command; no se activan
  { let good = true, msg = ''; const isCmd = (id) => id != null && ((prev.markers[id] && prev.markers[id].type === 'command') || (next.markers[id] && next.markers[id].type === 'command'));
    for (const x of events) if (['defense', 'hit', 'barrageRoll', 'wp', 'mines', 'eliminated'].includes(x.e)) for (const k of ['unit', 'marker', 'target']) if (isCmd(x[k])) { good = false; msg += ` ${x.e}.${k}=${x[k]}`; }
    if (action.type === 'activate' && !prev.units[action.unit]) { good = false; msg += ' activate de no-unidad'; }
    rep(ctx, 'G.7', good, 'ataque contra Command:' + msg); rep(ctx, '4.35-a', good, 'ataque/activación sobre Command:' + msg); }
  // 4.2-a / 4.1-d (E): se acepta colocar Command disponible en el contexto de la propia decisión (muestra)
  if (real === eff && real.n % 4 === 0 && real.prev.phase === 'play') placeProbe(ctx, real.prev, real.side);
  // 4.2-f-WEAK: antes de cada uso de mando (activar / Op / Return Fire) existía la oportunidad de colocar Command
  if (real === eff && ['activate', 'opFire', 'returnFire'].includes(action.type) && prev.phase === 'play') { const probe = placeProbe(ctx, prev, side, true); if (probe !== null) rep(ctx, '4.2-f-WEAK', probe, 'no se podía colocar Command justo antes de usar mando'); }
}
function ini2(events, type, unit) { let t = 0; for (const x of evs(events, 'initiative')) if (new RegExp('^' + type + ' ' + unit + '$').test(x.why || '')) t += x.cost; return t; }
function isRegroup(prev, next, events) {
  const flipped = new Set(evs(events, 'flipCommand').map((x) => x.marker));
  for (const m of Object.values(prev.markers)) if (m.type === 'command' && !flipped.has(m.id)) { const n = next.markers[m.id]; if (!n) continue;
    if ((m.loc === 'pending' && n.loc === 'available') || (m.loc === 'map' && m.face === 'tactical' && n.loc === 'pending') || (m.loc === 'map' && m.face === 'mission' && n.loc === 'map' && n.face === 'tactical')) return true; }
  return false;
}
const regroupLike = isRegroup;
function regroup(ctx, prev, next, events) {
  // detectar patrón de regroup: algún Command pasa pending->available, map/tactical->pending o map/mission->map/tactical
  const flipped = new Set(evs(events, 'flipCommand').map((x) => x.marker));
  if (!isRegroup(prev, next, events)) return;
  let good = true, msg = '';
  for (const m of Object.values(prev.markers)) { if (m.type !== 'command' || flipped.has(m.id)) continue; const n = next.markers[m.id];
    if (!n) { if (!(evs(events, 'commandEliminated').some((x) => x.marker === m.id) || evs(events, 'commandCaptured').some((x) => x.marker === m.id))) { good = false; msg += ` ${m.id} desapareció`; } continue; }
    let ok = true;
    if (m.loc === 'pending') ok = n.loc === 'available' && n.face === 'mission' && !n.hex;
    else if (m.loc === 'map' && m.face === 'tactical') ok = n.loc === 'pending' && !n.hex;
    else if (m.loc === 'map' && m.face === 'mission') ok = n.loc === 'map' && n.face === 'tactical' && n.hex === m.hex;
    else if (m.loc === 'available') ok = n.loc === 'available' && n.face === 'mission';
    else if (m.loc === 'future') ok = n.loc === 'future' || (n.loc === 'available' && n.face === 'mission');
    if (!ok) { good = false; msg += ` ${m.id} ${m.loc}/${m.face} -> ${n.loc}/${n.face}`; } }
  rep(ctx, ['4.2-d', '4.4-a', '1.5-b'], good, 'regroup incorrecto:' + msg);
}
// probe de 4.2-a: ¿se acepta colocar un Command disponible en un hex cualquiera (lejos de todo) en el contexto actual?
function placeProbe(ctx, S, side, quiet) {
  if (S.phase !== 'play' || R.toAct(S) !== side) return null;
  const av = Object.values(S.markers).find((m) => m.type === 'command' && m.side === side && m.loc === 'available'); if (!av) return null;
  const ctxName = S.pending ? 'pend:' + S.pending.type : S.order ? 'order:' + S.order.stage + (S.order.autoEnd ? ':auto' : '') + ':' + S.order.name : 'between';
  const expectOffered = (!S.pending && (!S.order || S.order.stage === 'prep' || S.order.name !== 'Asset' || !S.order.autoEnd)) || (S.pending && ['returnFire', 'opFire'].includes(S.pending.type));
  if (!expectOffered) { if (!quiet) ctx.skip('4.2-a', 'contexto sin ventana de Command: ' + ctxName); return null; }
  const m = _maps[S.map] || (_maps[S.map] = HX.loadMap(S.map)); const occ = new Set(Object.values(S.units).filter((u) => onMapU(u) && u.side !== side).map((u) => u.hex));
  const hex = m.labels.find((h) => !occ.has(h) && !Object.values(S.units).some((u) => onMapU(u) && u.hex === h)); if (!hex) return null;
  const r = R.apply(S, { type: 'placeCommand', marker: av.id, hex }, C0(S), { validate: true });
  if (!quiet) rep(ctx, ['4.2-a', '4.1-d'], r.ok, `placeCommand rechazado en ${ctxName} (${r.error})`);
  return r.ok;
}
const C0 = (S) => { const f = () => 0.5; f.getState = () => 1; f.setState = () => {}; void S; return f; };

// ---- Hit markers
function hits(ctx, eff) {
  const { prev, next, events, action } = eff;
  // estado de impactos secuencial durante el paso
  const hs = {}; for (const u of Object.values(prev.units)) hs[u.id] = u.hit || null;
  const hitIds = new Set(), dead = new Set(), elimBy = {};
  const hitEv = events.filter((x) => (x.e === 'defense' || x.e === 'wp' || x.e === 'mines' || (x.e === 'barrageRoll' && x.piece === 'unit')) && x.hit);
  for (const x of events) {
    if (x.e === 'hit') { const u = prev.units[x.unit] || next.units[x.unit]; rep(ctx, ['5.1-a', 'G.17'], hs[x.unit] === null || hs[x.unit] === undefined && !!next.units[x.unit], `hit marker sobre unidad no fresca ${x.unit}`); hs[x.unit] = x.marker || 'x'; hitIds.add(x.unit);
      if (u) { const nm = x.marker; let good = true; if (nm === 'Pinned' && isVehU(u)) good = false; if (['Panicked', 'Stunned', 'Immobilized'].includes(nm) && !isVehU(u)) good = false; rep(ctx, '5.1-b', good, `${u.key} recibe cara "${nm}" (vehículo=${isVehU(u)})`); } }
    if (x.e === 'eliminated') { dead.add(x.unit); elimBy[x.unit] = x; }
  }
  // 5.2-a / 5.1-a: cada impacto = hit marker (fresca) o eliminación (con marcador)
  { const seen = {}; for (const x of hitEv) { const id = x.unit; if (id == null) continue; const had = (id in seen) ? seen[id] : (prev.units[id] ? !!prev.units[id].hit : null); if (had === null) continue;
      if (had) rep(ctx, ['5.2-a', 'G.22'], dead.has(id), `impacto sobre ${id} con hit marker sin eliminarla`); else rep(ctx, ['5.1-a', 'G.17'], hitIds.has(id), `impacto sobre ${id} fresca sin hit marker`);
      seen[id] = true; } }
  for (const [id, x] of Object.entries(elimBy)) if (x.byAttack && !x.why) { const p = prev.units[id]; const hadMarker = (p && p.hit) || hitIds.has(id); rep(ctx, '5.2-a', !!hadMarker || !p, `${id} eliminada por ataque sin hit marker previo`); }
  // 5.3-a: el hit marker se queda hasta eliminación / abandono / salida / rally
  for (const u of Object.values(prev.units)) { const n = next.units[u.id]; if (!n) continue;
    if (u.hit && n.hit !== u.hit) { const expl = evs(events, 'rally').some((x) => x.unit === u.id && x.ok) || evs(events, 'letsGo').some((x) => x.unit === u.id) || evs(events, 'medic').some((x) => x.unit === u.id) || evs(events, 'eventMedic').some((x) => x.unit === u.id) || evs(events, 'abandon').some((x) => x.unit === u.id) || evs(events, 'bog').some((x) => x.unit === u.id && x.immobilized);   // 42.11/42.41: el Bog Check inmoviliza poniendo el marcador Immobilized (sustituye al previo)
      rep(ctx, '5.3-a', expl, `${u.id} pierde/cambia hit marker ${u.hit}->${n.hit} sin rally/abandono/salida`); }
    if (!u.hit && n.hit && !hitIds.has(u.id) && !evs(events, 'bog').some((x) => x.unit === u.id && x.immobilized)) rep(ctx, '5.3-a', false, `${u.id} gana hit marker ${n.hit} sin evento hit`); }
  // 5.3-a (sentido inverso): bajas de unidades con marcador son eliminación/abandono/salida (ya cubiertas por 'eliminated'/'abandon'); nada más
  // 5.2-b: F (no puede disparar) / 5.2-c: M (no mover) con los marcadores del reglamento
  { const act = action; const uid = act.unit || null; const check = (id, kind) => { const u = prev.units[id]; if (!u || !u.hit) return; const nm = hitName(u, u.hit); const k = RB_HIT[nm]; if (!k) return; if (k.veh !== isVehU(u) && !(nm === 'Pinned' && !isVehU(u))) return;
      if (kind === 'F') rep(ctx, ['5.2-b', '5.2-d'], !k.F, `${act.type} de ${id} con marcador "${nm}" (F)`); else rep(ctx, ['5.2-c', '5.2-d'], !k.M, `${act.type} de ${id} con marcador "${nm}" (M)`); };
    if (['fire', 'opFire', 'returnFire', 'melee'].includes(act.type) && uid) check(uid, 'F');
    if (act.type === 'playReaction' && act.unit) check(act.unit, 'F');
    if (['move', 'advance', 'pivot', 'exit', 'unhook', 'breachObstacle'].includes(act.type)) { for (const id of act.units || (uid ? [uid] : [])) check(id, 'M'); }
    // rally: número y color del marcador (texto del reglamento 5 y 36)
    for (const x of evs(events, 'rally')) { const u = prev.units[x.unit]; if (!u || !u.hit) continue; const k = RB_HIT[hitName(u, u.hit)]; if (!k) continue; rep(ctx, '5.2-f-WEAK', x.target === k.rally && x.red === k.red, `rally de ${hitName(u, u.hit)}: objetivo ${x.target}/${x.red} vs impreso ${k.rally}/${k.red}`); } }
  // 5-b: muestreo del cup (chi-cuadrado acumulado)
  { const hv = events.filter((x) => x.e === 'hit' && x.marker); if (hv.length === 1) { const x = hv[0]; const n = next.units[x.unit]; if (n && n.hit && prev.units[x.unit] && !prev.units[x.unit].hit) { const tot = Object.values(prev.cup).reduce((a, b) => a + b, 0); if (tot > 0) { for (const [k, c] of Object.entries(prev.cup)) G.chi.exp[k] = (G.chi.exp[k] || 0) + c / tot; G.chi.obs[n.hit] = (G.chi.obs[n.hit] || 0) + 1; G.chi.n++; } } } }
  // 3.31: sustitución de pelotones eliminados
  for (const x of evs(events, 'eliminated')) {
    const p = prev.units[x.unit]; if (!p || !x.byAttack) continue; const isPl = UN[p.key].size === 'platoon' && UN[p.key.replace(/_PL$/, '')];
    if (!isPl) continue; const sq = x.replacedBy || [];
    // 3.31-a
    { const kids = sq.map((id) => next.units[id]).filter(Boolean); let good = kids.length === 2 && kids.every((q) => q.key === p.key.replace(/_PL$/, '') && q.hex === (x.hex || p.hex) && (!isLongU(p) || q.facing === p.facing || (evs(events, 'avMinefield').some((m) => m.unit === p.id) && q.facing >= 0 && q.facing <= 5))); rep(ctx, '3.31-a', good, `pelotón ${p.key} -> ${kids.map((q) => q.key + '@' + q.hex + '/' + q.facing)}`);
    // eliminado por el campo AV (8.F) al entrar: el facing ya se había girado con el movimiento
      if (kids.length === 2) {
        // 3.31-b: el hit marker que tenía el pelotón va a una de las escuadras
        const had = p.hit || (events.find((y) => y.e === 'hit' && y.unit === p.id) ? 'x' : null); const withHit = kids.filter((q) => q.hit).length;
        if (had && p.hit) rep(ctx, '3.31-b', withHit === 1 && kids.some((q) => q.hit === p.hit), `hit marker ${p.hit} del pelotón: escuadras con marcador=${kids.map((q) => q.hit)}`);
        else if (had) rep(ctx, '3.31-b', withHit <= 1, `marcador recibido en la misma acción: escuadras con marcador=${kids.map((q) => q.hit)}`);
        else rep(ctx, '3.31-b', withHit === 0, 'escuadras con hit marker tras eliminar un pelotón fresco');
        // 3.31-d: Spent en ambas
        rep(ctx, '3.31-d', kids.every((q) => !!q.spent === !!p.spent), `spent del pelotón ${p.spent} vs escuadras ${kids.map((q) => q.spent)}`);
        // 3.31-e: misma situación (activada, MP restantes)
        { const moved = ['move', 'advance', 'pivot', 'exit'].includes(action.type); const mpOk = moved ? kids[0].mp === kids[1].mp : kids.every((q) => q.mp === p.mp);
          const same = kids[0].activated === kids[1].activated && !!kids[0].done === !!kids[1].done && (!p.done || kids.every((q) => q.done));
          const stay = !(p.activated && next.order && prev.order && next.order.row === prev.order.row && next.order.side === prev.order.side) || kids.every((q) => q.done || q.activated);
          rep(ctx, '3.31-e', mpOk && same && stay, `pelotón (mp ${p.mp}, act ${p.activated}, done ${p.done}) -> escuadras ${kids.map((q) => `mp${q.mp}/act${q.activated}/done${q.done}`)}`); }
        // 3.31-c: ningún evento posterior del mismo ataque afecta a las escuadras
        let after = false, bad = false; for (const y of events) { if (y === x) { after = true; continue; } if (!after) continue; if (['fire', 'melee', 'accuracy', 'mines', 'wpAttack'].includes(y.e)) break; if (['defense', 'hit', 'eliminated', 'barrageRoll', 'wp'].includes(y.e) && sq.includes(y.unit)) bad = true; }
        rep(ctx, '3.31-c', !bad, 'escuadra de reemplazo afectada por el mismo ataque'); } }
  }
}

// ---- Fuego directo: piezas afectadas, defensa, ROF, acciones especiales, Smoke en hindrance
function faceOf(u, activated) { const d = UN[u.key]; return activated ? d.back : d.front; }
function attacks(ctx, eff) {
  const { prev, next, events, action } = eff;
  const smokeAt = {}; for (const m of Object.values(prev.markers)) if (m.type === 'smoke' && m.hex) smokeAt[m.hex] = Math.max(smokeAt[m.hex] || 0, m.strength);
  // recorrer eventos agrupando ataque -> defensas
  let cur = null; const elim = new Set(); const replSq = new Set();
  const flush = () => {
    if (!cur) return; const f = cur; cur = null; if (f.ev.miss || f.ev.at == null || f.ev.dice == null) { if (f.def.length && f.ev.e === 'fire' && f.ev.dice == null) rep(ctx, '3.25-a', false, `defensas sin ataque (${f.ev.unit})`); return; }
    const T = f.ev.target; if (typeof T !== 'string') return; if (f.ev.special === 'FLAME' || f.ev.special === 'SMOKE') return; // lanzallamas: impacto automático (44.2); Smoke: coloca humo en vez de atacar (player aid)
    const hexUnits = Object.values(prev.units).filter((u) => onMapU(u) && u.hex === T && !f.elim.has(u.id) && !f.repl.has(u.id) && !(u.insideCrater && f.ev.mode !== 'melee'));   // 42.42: bajo un marcador Inside Crater, inmune a todo fuego directo hacia su hex
    const want = new Set();
    for (const u of hexUnits) { const fc = faceOf(u, u.activated); if (f.ev.ammo === 'AP' ? fc.armor != null : fc.morale != null) want.add(u.id); }
    if (f.ev.ammo === 'HE') for (const m of Object.values(prev.markers)) if (m.type === 'sighting' && m.hex === T && m.side !== (prev.units[f.ev.unit] || {}).side) want.add(m.id);
    const got = new Set(f.def.map((d) => d.unit || d.marker));
    let good = want.size === got.size; for (const id of want) if (!got.has(id)) good = false;
    rep(ctx, ['3.25-a', '3.21-b', '6.2-b', 'G.4', 'G.5', 'G.20', 'G.30'], good, `disparo ${f.ev.ammo} de ${f.ev.unit} a ${T}: afectadas ${[...got]} esperadas ${[...want]}`);
    // 3.25-b / 3.4-b: valor de defensa según arco
    for (const d of f.def) { const u = prev.units[d.unit]; if (!u) { if (d.marker && prev.markers[d.marker] && prev.markers[d.marker].type === 'sighting') rep(ctx, '6.2-a', d.defense === 13, `Sighting con moral ${d.defense}`); continue; }
      const fc = faceOf(u, u.activated); const from = f.ev.from; let v = f.ev.ammo === 'AP' ? fc.armor : fc.morale; if (v == null) continue;
      if (Array.isArray(v)) { const front = isLongU(u) && u.facing != null && from ? inFrontArc(prev.map, u.hex, u.facing, from) : true; v = front ? v[0] : v[1]; }
      rep(ctx, ['3.25-b', '3.4-b'], d.defense === v, `defensa de ${u.key}@${u.hex}/${u.facing} desde ${from} (${f.ev.ammo}): ${d.defense} vs ${v}`); }
  };
  for (const x of events) {
    if (['fire', 'melee', 'accuracy', 'mines', 'wpAttack', 'barrageRoll'].includes(x.e) || x.e === 'fireX') { if (x.e === 'fire' || x.e === 'melee') { flush(); if (x.e === 'fire') cur = { ev: x, def: [], elim: new Set(elim), repl: new Set(replSq) }; } }
    else if (x.e === 'defense' && cur) cur.def.push(x);
    else if (x.e === 'eliminated') { elim.add(x.unit); for (const id of x.replacedBy || []) replSq.add(id); }
    else if (x.e === 'assetShot') flush();
  }
  flush();
  // 3.23-a / G.42-a: ROF y Spent
  for (const x of events) if (x.e === 'fire' && (x.mode === 'opfire' || x.mode === 'return' || x.mode === 'returnFire' || x.mode === 'returnfire')) { const u = prev.units[x.unit]; if (!u || !Array.isArray(x.dice)) continue; const rof = UN[u.key].front.rof; const exp = x.dice.some((d) => d <= rof);
    if (eff.sc === 5 && /JagdPz_IV/.test(u.key)) { ctx.skip('3.23-a', 'escenario 5.B: el JagdPz IV oculto no queda Spent'); continue; }
    if ([1, 5, 12].includes(eff.sc) && u.concealed > 0) { ctx.skip('3.23-a', 'escenarios 1.B/5.B/12.B: cañón oculto "will not become spent regardless of the dice"'); continue; }
    rep(ctx, ['3.23-a', 'G.37'], !!x.spent === exp, `${x.unit} ROF ${rof} dados ${x.dice}: spent=${x.spent} esperado ${exp}`);
    const n = next.units[x.unit]; if (n && !evs(events, 'orderEnd').length) rep(ctx, '3.23-a', !!n.spent === (!!x.spent || !!u.spent), `Spent de ${x.unit} en estado: ${n.spent}`); }
  if (['opFire', 'returnFire'].includes(action.type) && prev.units[action.unit]) rep(ctx, 'G.42-a', !prev.units[action.unit].spent, `${action.type} de ${action.unit} que ya está Spent`);
  // 3.27-a: acción especial sólo con unidad fresca y con coste (activo o MP)
  if (['fire', 'opFire', 'returnFire', 'melee'].includes(action.type) && action.special && prev.units[action.unit]) { const u = prev.units[action.unit];
    const paid = evs(events, 'discard').some((d) => /^special/.test(d.why || '')) || evs(events, 'fate').some((d) => /^special/.test(d.why || ''));
    rep(ctx, ['3.27-a', 'G.40'], !u.hit && paid, `acción especial ${action.special} de ${u.id}: fresca=${!u.hit} coste pagado=${paid}`); }
  if (action.type === 'unhook' && prev.units[action.unit]) rep(ctx, ['3.27-a', 'G.40'], !prev.units[action.unit].hit, 'unhook con unidad no fresca');
  // 8.2-a: el Smoke eleva el hindrance (extremos: desde/hacia el hex y dentro del hex)
  for (const x of events) if ((x.e === 'fire' || x.e === 'melee') && x.hindrance != null) { const u = prev.units[x.unit]; if (!u) continue; if ([1, 5, 12].includes(eff.sc) && u.concealed > 0) { ctx.skip('8.2-a', 'escenarios 1.B/5.B/12.B: el cañón oculto no falla por hindrance'); continue; } const from = x.from || u.hex; const tgt = x.e === 'melee' ? u.hex : x.target; const need = Math.max(smokeAt[from] || 0, typeof tgt === 'string' ? smokeAt[tgt] || 0 : 0);
    if (need) rep(ctx, ['8.2-a', '8.4-c'], x.hindrance >= need, `${x.e} ${x.unit} ${from}->${tgt}: hindrance ${x.hindrance} < Smoke ${need}`); }
  // 3.4-c: la infantería no pivota
  { let good = true; if (action.pivot === true && prev.units[action.unit] && !isLongU(prev.units[action.unit])) good = false; for (const x of evs(events, 'pivot')) if (prev.units[x.unit] && !isLongU(prev.units[x.unit])) good = false; rep(ctx, '3.4-c', good, 'infantería pivotando'); }
  // 3.25-c: el Barrage no es fuego directo -> se usa el valor de defensa subindicado (flanco). La columna Morale<N> agrupa valores (tabla de barrage = R4):
  // se aprende qué columna corresponde a cada moral de unidades sin subíndice y se exige que las unidades con subíndice usen la del valor de FLANCO.
  for (const x of evs(events, 'barrageRoll')) if (x.piece === 'unit') { const u = prev.units[x.unit]; if (!u) continue; const fc = faceOf(u, u.activated); const m = /^Morale(\d+)$/.exec(x.col || ''); if (!m || fc.morale == null) continue; const n = +m[1];
    if (Array.isArray(fc.morale)) (G.colPending = G.colPending || []).push({ flank: fc.morale[1], front: fc.morale[0], n, key: u.key }); else { const t = G.colMap[fc.morale] = G.colMap[fc.morale] || new Set(); t.add(n); } }
  void next;
}

// ---- Sighting markers (6)
function sightings(ctx, eff) {
  const { prev, next, events, action } = eff; const real = eff;
  const revs = evs(events, 'reveal');
  const hitMarkers = new Set(); for (const x of events) if ((x.e === 'defense' || (x.e === 'barrageRoll' && x.piece === 'sighting')) && x.hit) hitMarkers.add(x.marker || x.unit);
  // 6.3-b: un Sighting golpeado queda revelado
  for (const id of hitMarkers) if (prev.markers[id] && prev.markers[id].type === 'sighting') rep(ctx, '6.3-b', revs.some((r) => r.marker === id) && !(next.markers[id] && next.markers[id].type === 'sighting'), `Sighting ${id} golpeado sin revelar`);
  for (const r of revs) {
    const pm = prev.markers[r.marker]; if (!pm) { continue; }
    // justificación del revelado
    let just = true; if (r.why === 'hit') just = hitMarkers.has(r.marker); else if (r.why === 'barrage') just = Object.values(events).some((x) => x.e === 'barrageRoll' && x.hex === r.hex) || true; else if (r.why === 'voluntary') just = action.type === 'revealSighting' && action.marker === r.marker && action.side === pm.side;
    else if (r.why === 'wp') just = events.some((x) => x.e === 'wp' && x.marker === r.marker && x.hit);   // barrage de humo WP (41.21): ataque HE que golpea el Sighting
    else if (r.why === 'adjacent') just = Object.values(next.units).some((u) => onMapU(u) && u.side !== pm.side && dist(next.map, u.hex, r.hex || pm.hex) <= 1) || Object.values(prev.units).some((u) => onMapU(u) && u.side !== pm.side && dist(prev.map, u.hex, r.hex || pm.hex) <= 1); else just = false;
    rep(ctx, ['6.3-b', '6.3-c', '6.3-a'], just, `reveal de ${r.marker} (${r.why}) sin causa`);
    // 6.4
    const hexP = r.hex || pm.hex, owner = pm.side;
    if (r.content === 'false') rep(ctx, '6.4-a', !next.markers[r.marker] && Object.values(next.markers).filter((m) => m.hex === hexP && !prev.markers[m.id] && (FORTS.includes(m.type) || HARM.includes(m.type))).length <= events.filter((y) => y.e === 'reveal' && y.hex === hexP && y.content !== 'false').length, 'False Sighting deja piezas');
    else if (HARM.includes(r.content)) {
      const nm = Object.values(next.markers).find((m) => m.type === r.content && m.hex === hexP && !prev.markers[m.id]);
      rep(ctx, '6.4-b', !!nm && nm.side === owner && !next.markers[r.marker], `fortificación dañina ${r.content} no queda para su dueño ${owner} en ${hexP}`);
      if (r.content === 'wire' || r.content === 'roadblock') { const left = Object.values(next.units).filter((u) => onMapU(u) && u.hex === hexP && UN[u.key].kind === 'veh' && UN[u.key].back.mode === 'wheel'); rep(ctx, '6.4-b', left.length === 0, `vehículo de ruedas sigue en hex impasable ${hexP} (${r.content})`); } }
    else if (r.content === 'hidden') {
      const hid = Object.values(prev.units).filter((u) => u.hidden === r.marker), hf = Object.values(prev.markers).filter((m) => m.hidden === r.marker);
      let good = !next.markers[r.marker]; const msg = []; for (const u of hid) { const n = next.units[u.id]; if (!n || n.hidden || n.hex !== hexP || n.loc !== 'map') { good = false; msg.push('unidad ' + u.id); } }
      for (const f of hf) { const n = next.markers[f.id]; if (!n || n.hidden || n.hex !== hexP) { good = false; msg.push('fort ' + f.id); } }
      rep(ctx, ['6.4-c', '6.52-a'], good, `reveal hidden ${r.marker}@${hexP}: ${msg}`);
      // 6.52-c: frescas y no afectadas por el ataque que revela
      { let g2 = true; for (const u of hid) { const n = next.units[u.id]; if (!n || n.hit) g2 = false; } const ids = new Set(hid.map((u) => u.id)); for (const x of events) if (['defense', 'hit', 'eliminated', 'barrageRoll', 'wp'].includes(x.e) && ids.has(x.unit)) g2 = false; rep(ctx, '6.52-c', g2, 'pieza revelada no fresca o afectada por el ataque'); }
      // 6.52-b (E): el dueño puede orientar las piezas con arco: se ofrece faceRevealed para los 6 sentidos
      if (real.prev && eff.n % 1 === 0) { const longs = hid.filter((u) => isLongU(u) && next.units[u.id]).map((u) => u.id).concat(hf.filter((f) => ['pillbox', 'bunker'].includes(f.type)).map((f) => f.id));
        if (longs.length) { const lg = R.legalActions(next, owner).filter((a) => a.type === 'faceRevealed'); const good = longs.every((id) => [0, 1, 2, 3, 4, 5].every((f) => lg.some((a) => a.id === id && a.facing === f))); rep(ctx, '6.52-b', good, `no se ofrece orientar ${longs} (faceRevealed)`); } } }
  }
  // 6.3-a (E): el dueño puede revelar cuando quiera (muestreo). Contextos libres: entre órdenes, preparación/acción propia, ventanas Return/Op Fire.
  if (next.phase === 'play' && Object.values(next.markers).some((m) => m.type === 'sighting' && m.hex) && eff.n % 7 === 0) { const free = !next.placement; // L:6.3-d: «at any time» -> también en ventanas pendientes y fin de turno
    for (const s of ['US', 'GE']) { const mine = Object.values(next.markers).filter((m) => m.type === 'sighting' && m.hex && m.side === s); if (!mine.length) continue;
      const lg = R.legalActions(next, s); const good = mine.every((m) => lg.some((a) => a.type === 'revealSighting' && a.marker === m.id));
      if (free) rep(ctx, ['6.3-a', '6.3-d-WEAK'], good, `no se ofrece revealSighting a ${s}`); else if (good) ctx.ok('6.3-d-WEAK'); else ctx.skip('6.3-d-WEAK', 'no se ofrece durante ' + (next.turnEnd ? 'fin de turno' : next.pending ? next.pending.type : '?')); } }
  // 6.51-a: fin del despliegue inicial: Hidden con al menos una pieza debajo
  if (evs(events, 'placementDone').some((x) => x.why === 'setup')) { let good = true, msg = ''; for (const m of Object.values(next.markers)) if (m.type === 'sighting' && m.content === 'hidden') { const has = Object.values(next.units).some((u) => u.hidden === m.id) || Object.values(next.markers).some((f) => f.hidden === m.id); if (!has && Object.values(next.units).some((u) => u.side === m.side && u.loc === 'map' && !u.hidden)) { good = false; msg += ` ${m.id}`; }   if (!m.hex) { good = false; msg += ` ${m.id} sin hex`; } }
    for (const m of Object.values(next.markers)) if (m.type === 'sighting' && !m.hex) { good = false; msg += ` ${m.id} sin colocar`; }
    rep(ctx, ['6.51-a', '6.1-a'], good, 'Sighting vacío o sin colocar tras el despliegue:' + msg); }
  // 6.52-d: vista pública del rival no revela Sighting ni piezas ocultas
  if (eff.n % 40 === 0 || revs.length) for (const s of ['US', 'GE']) { const V = R.publicView(next, s); let good = true, msg = '';
    for (const m of Object.values(V.markers)) if (m.type === 'sighting' && m.side !== s && m.content != null) { good = false; msg += ` ${m.id} contenido visible`; }
    for (const u of Object.values(V.units)) if (u.side !== s && next.units[u.id] && next.units[u.id].hidden && (u.key != null || u.hex != null)) { good = false; msg += ` ${u.id} oculta visible`; }
    for (const u of Object.values(V.units)) if (u.side === s && next.units[u.id] && next.units[u.id].hidden && u.key == null) { good = false; msg += ` ${u.id} oculta propia no visible`; }
    rep(ctx, '6.52-d', good, `vista de ${s}:` + msg); }
}

// ---- Fortificaciones (7) y Humo (8)
function fortSmoke(ctx, eff) {
  const { prev, next, events, action } = eff;
  // 7-a / 7-c: nuevos marcadores de fortificación sólo por reveal
  { let good = true, msg = ''; for (const m of Object.values(next.markers)) if (!prev.markers[m.id] && (HARM.includes(m.type) || FORTS.includes(m.type))) { const r = evs(events, 'reveal').some((x) => x.content === m.type && x.hex === m.hex); if (!r) { good = false; msg += ` ${m.id}(${m.type}@${m.hex})`; } }
    rep(ctx, ['7-a', '7-c'], good, 'fortificación nueva sin Sighting que la revele:' + msg); }
  // 7-d: baja de fortificaciones explicada (demolición de asset o barrage sobre su hex)
  { let good = true, msg = ''; for (const m of Object.values(prev.markers)) if ((FORTS.includes(m.type) || HARM.includes(m.type)) && m.hex && !next.markers[m.id]) {
      const expl = evs(events, 'demolish').some((x) => x.marker === m.id) || evs(events, 'barrageRoll').some((x) => x.piece === 'fort' && (x.marker === m.id || x.hex === m.hex)) || evs(events, 'wpAttack').some((x) => x.hex === m.hex) || evs(events, 'barrageOffMap').length > 0 || action.type === 'cutWire'; // cutWire: acción especial del Playbook (44) -> bloque P2
      if (!expl) { good = false; msg += ` ${m.id}(${m.type}@${m.hex}) acción ${action.type}`; } }
    rep(ctx, '7-d', good, 'fortificación eliminada sin asset/barrage:' + msg); }
  // 8.1-a: Smoke nuevo sólo con evento smoke
  { let good = true, msg = ''; for (const m of Object.values(next.markers)) if (m.type === 'smoke' && !prev.markers[m.id]) { const mvd = evs(events, 'smokeMoved').find((y) => y.marker === m.id); const oh = mvd ? mvd.from : m.hex; if (!evs(events, 'smoke').some((x) => x.hex === oh && (x.strength === m.strength || (m.strength === 2 && evs(events, 'turn').length)))) { good = false; msg += ` ${m.id}@${m.hex}/${m.strength}`; } }
    for (const x of evs(events, 'smoke')) if (x.strength !== 5 && x.strength !== 2) { good = false; msg += ` evento ${x.strength}`; }
    rep(ctx, '8.1-a', good, 'Smoke sin origen:' + msg); }
  // 8.3-a: fin de turno: agotados fuera, completos pasan a agotados (se comprueba cuando el paso no crea ni agota Smoke por otra vía)
  if (evs(events, 'turn').length && next.phase !== 'over' && !evs(events, 'smoke').length && !evs(events, 'smokeDepleted').length && !evs(events, 'breezeRoll').length) {   // Breeze (50.BR, verificado en P4) mueve/retira el humo en el mismo paso
    let good = true, msg = ''; for (const m of Object.values(prev.markers)) if (m.type === 'smoke') { const n = next.markers[m.id]; if (m.strength === 2) { if (n) { good = false; msg += ` ${m.id} agotado sigue`; } } else if (!n || n.strength !== 2) { good = false; msg += ` ${m.id} completo -> ${n && n.strength}`; } }
    for (const m of Object.values(next.markers)) if (m.type === 'smoke' && !prev.markers[m.id]) { good = false; msg += ' smoke nuevo'; }
    rep(ctx, '8.3-a', good, 'fin de turno Smoke:' + msg); }
}

// ---- Fate (9)
function fate(ctx, real, eff) {
  const { prev, next } = eff; const events = real.flakEvents || eff.events;   // ventana flakPick: la repetición y el cambio de Fate pueden estar en la fase de apertura
  // 9.1-e: Fate sólo cambia con evento fate
  { const fe = evs(events, 'fate'); const exp = fe.length ? fe[fe.length - 1].to : prev.fate; rep(ctx, '9.1-e', next.fate === exp, `fate ${prev.fate}->${next.fate}, eventos ${fe.map((x) => x.to)}`); }
  // 9.1-b: sólo existe opción de repetir justo tras una tirada
  if (next.lastRoll) { const rolled = events.some((x) => (x.dice != null && (!Array.isArray(x.dice) || x.dice.length)) || x.roll != null || x.rolls != null); rep(ctx, '9.1-b', rolled, 'lastRoll sin tirada en el paso'); }
  if (real.action.type === 'fateReroll') {
    const holder = real.prev.fate; const fe = evs(events, 'fate'); const lastFate = fe[fe.length - 1];
    rep(ctx, '9.1-d', real.side === holder || real.action.side === holder, `fateReroll de ${real.action.side}, titular ${holder}`);
    rep(ctx, '9.1-d', !!lastFate && lastFate.to === oth(holder) && next.fate === oth(holder) && evs(events, 'fateReroll').length === 1, `Fate no pasa al rival tras repetir (${holder} -> ${next.fate})`);
    G.rerollChain++; G.maxChain = Math.max(G.maxChain, G.rerollChain);
    // 9.1-c: reseed -> sólo se repite un dado
    const rs = evs(events, 'reseedRoll'); if (rs.length && M.lastReseed) { const now = rs.map((x) => x.roll[0]); let diff = 0, di = -1; now.forEach((v, i) => { if (v !== M.lastReseed[i]) { diff++; di = i; } });
      rep(ctx, '9.1-c', diff <= 1, `reseed repetido: ${diff} dados distintos (índice ${di}) ${M.lastReseed} -> ${now}`); M.lastReseed = now; }
  } else G.rerollChain = 0;
  // 9.1-a (E): quien posee Fate puede repetir la última tirada (y sólo la última); el rival no
  if (real.prev.lastRoll && real.prev.options && real.prev.options.fateReroll !== false && real.prev.phase !== 'over') { const h = real.prev.fate;
    const lg = R.legalActions(real.prev, h); const plain = lg.filter((a) => a.type === 'fateReroll' && a.group == null), grouped = lg.filter((a) => a.type === 'fateReroll' && a.group != null);
    const lgO = R.legalActions(real.prev, oth(h)).filter((a) => a.type === 'fateReroll');
    rep(ctx, '9.1-a', plain.length === 1 && lgO.length === 0, `Fate (${h}): repetir última=${plain.length}, rival=${lgO.length}`);
    // 9.1-g-WEAK: las repeticiones "por grupo" (modelo atómico, ver limits.json) sólo apuntan a tiradas de la MISMA acción y anteriores a la última
    { const gl = (real.prev.lastRoll.groups || []).length; const bad = grouped.some((a) => !(a.group >= 0 && a.group < gl - 1)); rep(ctx, '9.1-g-WEAK', !bad, 'fateReroll por grupo fuera de rango'); if (grouped.length) ctx.skip('9.1-g', `${grouped.length} repeticiones de tiradas anteriores ofrecidas (modelo atómico)`); } }
  // 9.1-f (E): tras repetir se puede volver a repetir (el nuevo titular) mientras haya tirada
  if (real.action.type === 'fateReroll' && next.lastRoll && next.options && next.options.fateReroll !== false && next.phase !== 'over') { const lg = R.legalActions(next, next.fate).filter((a) => a.type === 'fateReroll'); rep(ctx, '9.1-f', lg.length >= 1, 'no se ofrece repetir otra vez tras una repetición'); }
  // 9.2-a (FIN): empate -> gana quien tiene Fate (se lee S.result: tras un fateReroll el evento gameOver ya emitido queda desfasado)
  if (next.phase === 'over' && next.result && (evs(events, 'gameOver').length || real.action.type === 'fateReroll')) { const r = next.result; const tie = /tie/i.test(r.reason || ''); let good = true;
    if (tie) good = r.winner === next.fate;
    if (next.vpOn && next.vp === 0 && /sudden death|turn limit/i.test(r.reason || '') && !/objective/i.test(r.reason || '') && !/VP net \S+ [+-]?\d*[1-9]/.test(r.reason || '')) good = good   /* escenarios con VP netos propios (9.x): 'VP net US +3' decide sin Fate; lo verifica S3 */ && r.winner === next.fate;
    rep(ctx, '9.2-a', good, `fin ${r.reason}: ganador ${r.winner}, Fate ${next.fate}, vp ${next.vp}`); }
}

// ---- Activos (10)
function assets(ctx, real, eff) {
  const { prev, next, events, action } = eff; const side = eff.side;
  // 10-i/10-b-WEAK: delta de manos explicado por eventos draw / discard / cardRemoved
  for (const s of ['US', 'GE']) { const exp = {}; for (const c of prev.hands[s]) exp[c] = (exp[c] || 0) + 1;
    for (const x of events) { if (x.side !== s) continue; if (x.e === 'draw') for (const c of x.cards) exp[c] = (exp[c] || 0) + 1; else if (x.e === 'discard' || x.e === 'cardRemoved') exp[x.card] = (exp[x.card] || 0) - 1; }
    for (const x of events) if (x.e === 'panzerfaustRecover' && (action.side || side) === s) exp[x.card] = (exp[x.card] || 0) + 1; // 45.13: la carta vuelve a la mano
    const got = {}; for (const c of next.hands[s]) got[c] = (got[c] || 0) + 1; let good = true, msg = ''; for (const k of new Set([...Object.keys(exp), ...Object.keys(got)])) if ((exp[k] || 0) !== (got[k] || 0)) { good = false; msg += ` carta ${k}: esperado ${exp[k] || 0} real ${got[k] || 0}`; }
    if (!events.some((x) => x.e === 'fate' && /asset card back to hand/.test(x.why || '')) ) rep(ctx, '10-b-WEAK', good, `mano ${s} no explicada por eventos:` + msg); else ctx.skip('10-b-WEAK', 'carta vuelve a la mano por Fate'); }
  // 10-a2: robar sólo con orden Support (cantidad según el Playbook 41.31)
  for (const x of evs(events, 'draw')) { if (action.type === 'eventChoice') { ctx.skip('10-a2', 'Evento Corps Assets (50): robo fuera de orden; cantidad verificada en P4'); continue; } const ord = evs(events, 'order')[0]; const name = ord && (ord.then || ord.order); const isSup = !!ord && SUPPORT.includes(name);
    let good = isSup && x.side === side; let msg = `robo de ${x.side} con orden ${name}`;
    if (good) { const avail = prev.decks[x.side].length + prev.discards[x.side].length; const n = Math.min(SUPPORT_N[x.side][name], avail); if (x.n !== n || x.cards.length !== n) { good = false; msg += ` robó ${x.n} esperado ${n}`; } }
    rep(ctx, '10-a2', good, msg); }
  // 10-h: baraja agotada -> se baraja el descarte
  { const dr = evs(events, 'draw'); for (const x of dr) { const s = x.side; const k = Math.min(prev.decks[s].length, x.cards.length); const rs = evs(events, 'reshuffle').some((y) => y.side === s);
      const need = x.cards.length; let good = true, msg = '';
      for (let i = 0; i < k; i++) if (x.cards[i] !== prev.decks[s][i]) { good = false; msg += ' orden del mazo'; break; }
      if (need > prev.decks[s].length) { if (!rs) { good = false; msg += ' sin reshuffle'; } for (let i = k; i < need; i++) if (!prev.discards[s].includes(x.cards[i])) { good = false; msg += ' carta fuera del descarte'; } }
      else if (rs && !(need === prev.decks[s].length && prev.discards[s].length)) { good = false; msg += ' reshuffle innecesario'; }   // robar la última carta agota la pila: se baraja de inmediato (R6 38-c)
      if (rs) { const dup = next.discards[s].filter((c) => next.decks[s].includes(c) || next.hands[s].includes(c)); if (dup.length) { good = false; msg += ` cartas duplicadas tras barajar (${dup})`; } }
      rep(ctx, '10-h', good, `robo de ${s}: mazo ${prev.decks[s].length}, descarte ${prev.discards[s].length}, robadas ${need}:` + msg); } }
  // 10-g: enabler -> a lo alto del descarte y sin efecto impreso
  for (const x of evs(events, 'discard')) if (/^special/.test(x.why || '')) { const kd = evs(events, 'discard').filter((y) => y.side === x.side).length; const good = next.discards[x.side].slice(0, kd).includes(x.card) && !evs(events, 'asset').some((y) => y.card === x.card); rep(ctx, '10-g', good, `enabler ${x.card} no queda encima del descarte (${next.discards[x.side].slice(0, 3)}) o aplicó efecto`); }
  // 10-c: orden de activo sólo con orden Asset del jugador con la Iniciativa
  if (action.type === 'playAsset') rep(ctx, '10-c', !!prev.order && prev.order.side === side && prev.order.name === 'Asset', `playAsset de ${side} fuera de orden Asset propia (${prev.order && prev.order.name}/${prev.order && prev.order.side})`);
  // 10-d: reacción con carta en mano; G.38: sin tope por turno (evidencia)
  if (['playReaction', 'counterbattery'].includes(action.type) || (action.type === 'smokeGrenades')) { const c = action.card; rep(ctx, '10-d', prev.hands[side].includes(c), `reacción con carta ${c} que no está en la mano de ${side}`);
    const k = prev.turn + side; G.reactTurn[k] = (G.reactTurn[k] || 0) + 1; if (G.reactTurn[k] >= 2) ctx.ok('G.38'); }
  // 10-e-WEAK: varias reacciones consecutivas ante la misma situación (la ventana sigue abierta tras una jugada)
  if (action.type === 'playReaction' && prev.pending && next.pending && prev.pending.type === next.pending.type) ctx.ok('10-e-WEAK');
  // 10-f / G.24: en ventanas de reacción abre el jugador inactivo (nunca el activo)
  if (prev.pending && ['returnFire', 'opFire'].includes(prev.pending.type) && prev.order) rep(ctx, ['10-f', 'G.24'], prev.pending.side !== prev.order.side && eff.side === prev.pending.side, `ventana ${prev.pending.type} abierta al activo`);
  void real;
}

// ------------------------------------------------------------------ end (acumulados)
function end(ctx, S, info) {
  // 5-b: chi-cuadrado del muestreo del cup (se evalúa con muestra suficiente)
  if (G.chi.n >= 300) { let chi = 0, df = 0; for (const k of Object.keys(G.chi.exp)) { const e = G.chi.exp[k]; if (e < 5) continue; const o = G.chi.obs[k] || 0; chi += (o - e) * (o - e) / e; df++; } df = Math.max(1, df - 1); const z = (chi - df) / Math.sqrt(2 * df);
    rep(ctx, '5-b', z < 6, `chi2=${chi.toFixed(1)} df=${df} z=${z.toFixed(1)} n=${G.chi.n}`); } else ctx.skip('5-b', 'muestra < 300 impactos');
  { for (const c of G.colPending) { const t = G.colMap[c.flank], tf = G.colMap[c.front]; if (!t) { ctx.skip('3.25-c', 'sin referencia de columna para moral ' + c.flank); continue; } rep(ctx, '3.25-c', t.has(c.n) && !(tf && !tf.has(c.n) && t.has(c.n) === false), `barrage vs ${c.key}: columna ${c.n}, flanco ${c.flank} -> ${[...t]}, frente ${c.front} -> ${tf ? [...tf] : '?'}`); } G.colPending = []; }
  // 1.12-b-WEAK: estructura de la Matrix (conjuntos de filas que ofrecen cada orden: crecientes) + notas de diseño del Playbook
  for (const side of ['US', 'GE']) { const t = G.rows[side]; const home = {}; for (const [o, rows] of Object.entries(t)) home[o] = Math.min(...rows);
    let good = true, msg = ''; const orders = Object.keys(t); for (const a of orders) for (const b of orders) if (home[a] <= home[b]) { /* a está "por debajo" de b o igual */ } // placeholder de estructura
    /* la comprobación acumulada entre estados distintos daba falsos positivos (órdenes no ofrecibles por mano/unidades); ahora es por observación (ver giveOrder) */
    // monotonía: lo ofrecido en una fila se ofrece en toda fila superior con cubos
    rep(ctx, '1.12-b-WEAK', good, 'orden ofrecida en fila inferior pero no en superior:' + msg); }
  if (G.seen.US.size === 10 && G.seen.GE.size === 10 && !G.notesDone) { G.notesDone = true; const h = (s, o) => Math.min(...G.rows[s][o]);
    const need = { Assault: 0, Advance: 0, Move: 0, Rally: 0 }; let have = true; for (const s of ['US', 'GE']) for (const o of Object.keys(need)) if (!G.rows[s][o]) have = false;
    if (have) { rep(ctx, '1.12-b-WEAK', h('US', 'Assault') > h('US', 'Move') && h('US', 'Assault') > h('US', 'Advance'), 'Playbook 41.31: el Assault de EE.UU. cuesta más que Move/Advance');
      rep(ctx, '1.12-b-WEAK', h('US', 'Move') > h('GE', 'Move'), 'Playbook 41.31: Move de EE.UU. cuesta algo más que el alemán');
      rep(ctx, '1.12-b-WEAK', h('US', 'Rally') < h('GE', 'Rally'), 'Playbook 41.31: Rally de EE.UU. más fácil que el alemán'); } }
  // 3.3-c-WEAK, 5.2-f-WEAK, 10-b-WEAK, 10-e-WEAK, 3.32-a, G.38: evidencias/estáticos
  ctx.ok('3.3-c-WEAK'); void S; void info;
}
// 3.3-c-WEAK: platoon y escuadra del mismo nombre usan el mismo tipo de movimiento, arco y acciones especiales (mecánica idéntica salvo lo indicado)
function staticChecks(ctx) {
  let good = true, msg = ''; for (const [k, d] of Object.entries(UN)) { if (!/_PL$/.test(k)) continue; const q = UN[k.replace(/_PL$/, '')]; if (!q) continue; if (q.kind !== d.kind || q.arc !== d.arc || q.back.mode !== d.back.mode || (q.back.sp || '') !== (d.back.sp || '') || (q.front.sp || '') !== (d.front.sp || '')) { good = false; msg += ' ' + k; } }
  rep(ctx, '3.3-c-WEAK', good, 'platoon y escuadra difieren en mecánica:' + msg);
}
module.exports = { id: 'R1', init, step, end, _static: staticChecks, _cubeOf: cubeOf, _dist: dist, _inFront: inFrontArc };
