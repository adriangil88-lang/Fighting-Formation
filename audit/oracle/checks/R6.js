'use strict';
// Oráculo independiente — bloque R6: rulebook.txt 2556-3357 (35 Move, 36 Rally, 37 Sniper, 38 Support; Player Aid p.26, Terrain Chart p.27, Summary of Orders p.28).
// Cláusulas: audit/oracle/clauses/R6.md (fuente R6.src.js). Lo esperado se deriva del TEXTO: costes de terreno = lib/terrain_oracle (propio del oráculo, bloque R3, transcrito del Terrain Chart);
// escalera de dados, costes de mando, cantidades de Support (Playbook 41.31) y tablas de Wire/Roadblock (Player Aid) se escriben AQUÍ. Del motor sólo: R.legalActions/R.apply/R.publicView
// (observar lo ofrecido/aceptado), hex.loadMap (geometría = ENTRADA), units.json (stats = ENTRADA). engine/tables.js NO se importa.
const R = require('../../../engine/rules');
const HX = require('../../../engine/hex');
const UN = require('../../../engine/units.json');
const TO = require('../lib/terrain_oracle');
const LO = require('../lib/los_oracle');
const R5 = require('./R5');

const evs = (events, t) => events.filter((e) => e.e === t);
const rep = (ctx, ids, good, msg) => { const a = [].concat(ids); if (good) a.forEach((i) => ctx.ok(i)); else ctx.viol(a[0], msg + (a.length > 1 ? ' [' + a.slice(1).join(',') + ']' : '')); };
const oth = (s) => (s === 'US' ? 'GE' : 'US');
const _maps = {}; const mapOf = (n) => _maps[n] || (_maps[n] = HX.loadMap(n));
const onMapU = (u) => u && u.loc === 'map' && u.hex && !u.hidden;
const kindOf = (u) => UN[u.key] && UN[u.key].kind;
const isLong = (u) => kindOf(u) !== 'inf';
const isVeh = (u) => kindOf(u) === 'veh';
const isGun = (u) => kindOf(u) === 'gun';
const isInf = (u) => kindOf(u) === 'inf';
const isPl = (u) => UN[u.key].size === 'platoon';
const faceOf = (u) => (u.activated ? UN[u.key].back : UN[u.key].front);
const near = (a, b) => Math.abs(a - b) < 1e-6;
const cdist = (m, a, b) => { const x = m.toCube(a), y = m.toCube(b); const dx = x.x - y.x, dz = x.z - y.z; return (Math.abs(dx) + Math.abs(dz) + Math.abs(dx + dz)) / 2; };
// geometría propia: direcciones de imagen 0 E, 1 SE, 2 SW, 3 W, 4 NW, 5 NE como (dq, dr) = (dx, dz) de cubo
const D6 = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
const dirOf = (m, a, b) => { const x = m.toCube(a), y = m.toCube(b); const dx = y.x - x.x, dz = y.z - x.z; return D6.findIndex((d) => d[0] === dx && d[1] === dz); };
const zoneOf = R5.zoneOf, sizeOf = R5.sizeOf;
const LAD = [0, 6, 8, 10, 12, 20];
// Iniciativa (30.1 / 34.32 / 35.62): coste por estado de mando
const COST = { mission: 0, tactical: 1, none: 2 };
const cmdStatus = (S, u) => { const Rd = S.cmdRadius[u.side], m = mapOf(S.map); let best = 'none';
  for (const mk of Object.values(S.markers)) if (mk.type === 'command' && mk.side === u.side && mk.loc === 'map' && mk.hex && cdist(m, mk.hex, u.hex) <= Rd) { if (mk.face === 'mission') return 'mission'; best = 'tactical'; }
  return best; };
const canPay = (S, side, cost) => (side === 'US' ? S.init - cost >= -20 : S.init + cost <= 20);
const enemiesAt = (S, hex, side) => Object.values(S.units).filter((u) => onMapU(u) && u.hex === hex && u.side !== side);
const smokeOf = (S) => { const o = {}; for (const mk of Object.values(S.markers)) if (mk.type === 'smoke' && mk.hex) o[mk.hex] = Math.max(o[mk.hex] || 0, mk.strength); return o; };
// hit markers (ver 5.x / R5): F = no puede disparar, M = no puede mover
const HIT_F = /Broken|Suppressed|UncKill|Panicked|Stunned/, HIT_M = /Pinned|Broken|UncKill|Immobilized|Stunned/;
const hitKind = (u) => (u.hit && u.hit.includes('/') ? u.hit.split('/')[isVeh(u) ? 1 : 0] : u.hit);
const hitF = (u) => !!u.hit && HIT_F.test(hitKind(u)); const hitM = (u) => !!u.hit && HIT_M.test(hitKind(u));
const total78 = (S) => Object.values(S.cup).reduce((a, b) => a + b, 0) + Object.values(S.units).filter((u) => u.hit).length;
const SUPPORT_N = { US: { Division: 4, Regiment: 3, Battalion: 2 }, GE: { Division: 3, Regiment: 2, Battalion: 1 } }; // Playbook 41.31 (texto)
const SUPPORT = new Set(['Division', 'Regiment', 'Battalion']);
const MOVE_ORD = new Set(['Move', 'Assault']);

const G = { ever: {}, win: null, lastNext: null, grp: {}, rn: {}, ralled: {}, pos: null, sniperRows: {}, nMove: 0, lim: {}, ca: {} };
const ordKey = (e) => `${e.sc}:${e.seed}:${e.prev.stats.orders}`;
// 35.1: tras un fateReroll de una tirada anterior de la orden el motor restaura/rehace el grupo y el oráculo no puede reconstruirlo sin copiar su estado: se omiten (skip) los checks de grupo en el resto de esa orden
const repG = (ctx, eff, ids, ok, msg) => (G.rr === ordKey(eff) ? ctx.skip([].concat(ids)[0], 'fateReroll en la orden: grupo de movimiento no reconstruible') : rep(ctx, ids, ok, msg));
const SPECIAL_SC = (S) => S.special && Object.keys(S.special).length && [4, 6, 12].includes(S.scenario);

// ================================================================== init: posiciones de la Order Matrix OBSERVADAS (sólo para -WEAK; la posición exacta está en la imagen: limits.json 37-b3, 38-e)
function init(ctx, S0, info) {
  if (G.pos) return; G.pos = {};
  // reconstruye un estado jugable con todos los cubos y lee las órdenes ofrecidas por fila
  try {
    const Ai = require('../../../ai/ai'), C = require('../../../engine/core'); let S = R.createState(info.sc, { seed: 1 }); const rng = C.makeRng(5), rngA = C.makeRng(9); let n = 0;
    while (S.phase !== 'play' && n++ < 800) { const side = R.toAct(S); const a = Ai.choose(S, side, 'easy', rng, {}); S = R.apply(S, a, rngA, { validate: true }).state; }
    for (const side of ['US', 'GE']) { const T = JSON.parse(JSON.stringify(S)); T.matrix = new Array(11).fill(0); for (let r = 1; r <= 10; r++) T.matrix[r] = 1; T.used = 0; T.special = {}; T.order = null; T.pending = null; T.init = side === 'US' ? 5 : -5; T.hands = { US: [], GE: [] };
      const la = R.legalActions(T, side).filter((a) => a.type === 'giveOrder'); const pos = {};
      for (const a of la) if (a.order !== 'Sniper') pos[a.order] = Math.min(pos[a.order] || 99, a.row); else pos.Sniper = Math.min(pos.Sniper || 99, a.row);
      G.pos[side] = pos; }
  } catch (e) { ctx.skip('37-b', 'no se pudo reconstruir la Matrix: ' + e.message); }
}

// ================================================================== 35 MOVE
const mkOn = (mk) => !!mk.hex && !['hidden', 'pending', 'available', 'future', 'aside', 'dead'].includes(mk.loc); // los marcadores colocados no siempre llevan loc
const wireRoad = (S, hex) => Object.values(S.markers).filter((mk) => mkOn(mk) && mk.hex === hex && ['wire', 'roadblock'].includes(mk.type));
function plainImpassable(n, mode, hexData) { const st = TO.stats(hexData); return mode !== 'leg' && ((st.centerBlocks && hexData.centerOnArtwork) || st[mode] === Infinity); }

function moveEvents(ctx, eff) {
  const { prev, next, events, action } = eff; const O = prev.order; const m = mapOf(prev.map);
  const mv = evs(events, 'move'); if (!mv.length) return;
  const D = TO.load(prev.map);
  // --- acción: precondiciones comunes
  const ids = action.units; const U = ids.map((i) => prev.units[i]);
  for (const u of U) {
    rep(ctx, ['35-a', 'SO-b'], !!O && MOVE_ORD.has(O.name) && O.stage === 'act' && O.side === u.side && u.activated && !u.done, `move de ${u.id}(${u.key}): fuera de una orden Move/Assault propia activada (orden ${O && O.name}, act ${u.activated}, done ${u.done})`);
    rep(ctx, ['35-j', 'SO-b'], !hitM(u), `move de ${u.id} con hit marker M (${u.hit})`);
  }
  if (U.length > 1) rep(ctx, ['35-g'], U.every((u) => u.hex === U[0].hex), `grupo de move con unidades en hexes distintos: ${U.map((u) => u.id + '@' + u.hex)}`);
  // --- 35.4: entrar/salir de melé
  const to = action.to; const enemyTo = enemiesAt(prev, to, U[0].side).length > 0; const enemyFrom = U.some((u) => enemiesAt(prev, u.hex, u.side).length > 0);
  if ((enemyTo || enemyFrom) && O && O.name === 'Move') { rep(ctx, ['35.4-b', 'SO-a'], U.every(isGun), `Move de ${U.filter((u) => !isGun(u)).map((u) => u.id + '(' + u.key + ')')} ${enemyTo ? 'hacia' : 'desde'} un hex con enemigos`); if (U.every(isGun)) ctx.ok('35.4-a'); }
  const modes = new Set();
  for (const e of mv) {
    const u = prev.units[e.unit]; if (!u) continue; const nu = next.units[e.unit];
    const mode = UN[u.key].back.mode; modes.add(mode); const veh = isVeh(u);
    const tag = `move ${e.unit}(${u.key}) ${e.from}->${e.to} ${O.name}`;
    rep(ctx, '35.1-a', ['leg', 'track', 'wheel'].includes(mode), `modo de transporte ${mode}`);
    if (!action.breach) rep(ctx, '35.1-e', e.cost <= u.mp + 1e-9, `${tag}: coste ${e.cost} > MP restantes ${u.mp}`);
    // MP: mp_final = mp - coste (Command ignora costes)
    const bogged = evs(events, 'bogged').some((x) => x.unit === e.unit);
    if (!action.breach && !bogged && !evs(events, 'bog').length) rep(ctx, ['35-b', 'SO-b'], near(e.mp, Math.max(0, u.mp - e.cost)), `${tag}: MP ${u.mp} - coste ${e.cost} = ${Math.max(0, u.mp - e.cost)}, el motor deja ${e.mp}`);
    // dirección (35.21 / 35.22)
    let back = false;
    if (isLong(u)) {
      const dir = dirOf(m, e.from, e.to); const fwd = dir === u.facing; back = dir === (u.facing + 3) % 6;
      rep(ctx, ['35.21-a', 'TC-a'], fwd || back, `${tag}: movimiento lateral de arma/vehículo (dir ${dir}, facing ${u.facing})`);
      rep(ctx, ['35.22-a', 'TC-a'], !!e.reverse === back, `${tag}: reverse=${e.reverse}, esperado ${back}`);
      const d = (((e.facing - u.facing) % 6) + 6) % 6; const okp = d === 0 || d === 1 || d === 5;
      rep(ctx, ['35.21-b', 'TC-a'].concat(back ? ['35.22-b'] : []), okp && (isLong(u)) && (action.pivot === 0 || action.pivot === 1 || action.pivot === -1), `${tag}: facing ${u.facing}->${e.facing} no es un pivote libre de <=1 hexside (pivot ${action.pivot})`);
      if (!bogged) rep(ctx, ['35.21-b', '35.21-c'], d === ((((action.pivot || 0) % 6) + 6) % 6), `${tag}: el pivote elegido (${action.pivot}) no coincide con el facing resultante (${d})`);
    } else rep(ctx, '35.22-a', !e.reverse, `${tag}: infantería con reverse`);
    // coste esperado (Terrain Chart propio)
    const ex = TO.expMove(prev.map, m, mode, veh, e.from, e.to, O.name);
    const extras = wireRoad(prev, e.from).length || wireRoad(prev, e.to).length || u.insideCrater || action.breach || prev.scenario === 8 || prev.scenario === 12;
    if (ex.skip) ctx.skip('35.1-b', 'hexside con terreno (' + ex.skip + '): P1');
    else if (extras) ctx.skip('35.1-b', 'Wire/Roadblock, cráter, brecha o regla de escenario: P1/P2/S');
    else if (ex.ok === false) { const id = /exit/.test(ex.why) ? '35.5-d' : '35.1-b'; ctx.viol(id, `${tag}: el movimiento es impasable según el Chart (${ex.why})`); }
    else { const exp = ex.cost * (back ? 3 : 1); const ids2 = ['35.1-b', 'SO-b']; if (ex.up > 0) ids2.push('35.1-c', 'TC-b'); if (back) ids2.push('35.22-a');
      rep(ctx, ids2, near(e.cost, exp), `${tag}: coste ${e.cost}, Chart ${exp} (${ex.kind}${ex.up ? ' +' + ex.up + ' nivel' : ''}${back ? ' x3 marcha atrás' : ''}, modo ${mode})`); }
    // columna (35.5)
    if (veh && nu && !bogged && !ex.skip && ex.ok !== false) {
      const b = D.hexes[e.to]; const along = ex.along; const pi = plainImpassable(prev.map, mode, b); const expCol = TO.needsColumn(b) || (along && pi);
      const id = b.type === 'building' ? '35.5-a' : (along && pi && !TO.needsColumn(b) ? '35.5-c' : 'TC-e');
      rep(ctx, [id].concat(b.type === 'building' && along && pi ? ['35.5-c'] : []), !!nu.column === expCol, `${tag}: En Columna=${nu.column}, esperado ${expCol} (${b.type}${along ? ' por carretera' : ''}${pi ? ', impasable sin carretera' : ''})`);
      if (next.pending && next.pending.type === 'opFire') rep(ctx, '35.5-a', !!next.units[e.unit].column === expCol, `${tag}: En Columna aún no colocada al abrirse la ventana de Op Fire`);
    }
  }
  if (modes.size > 1) ctx.ok('35.1-d'); else if (mv.length > 1) ctx.ok('35.1-d');
  // --- Command: lo llevado llega con la unidad; lo no llevado se queda (35-h / 35-i)
  const from0 = mv[0].from; const bogged = evs(events, 'bogged').length > 0;
  const mine = Object.values(prev.markers).filter((mk) => mk.type === 'command' && mk.side === U[0].side && mk.loc === 'map' && mk.hex === from0);
  const carry = action.carry || []; let good = carry.every((c) => mine.some((mk) => mk.id === c));
  if (!bogged && U.some((u) => next.units[u.id])) { for (const mk of mine) { const nm = next.markers[mk.id]; const gone = !nm && events.some((x) => (x.e === 'commandCaptured' || x.e === 'commandEliminated') && x.marker === mk.id); if (gone) { ctx.skip('35-h', 'Command capturado/eliminado al quedar solo (4.x)'); continue; } if (carry.includes(mk.id)) good = good && nm && nm.hex === to; else good = good && nm && nm.hex === from0; } }
  rep(ctx, ['35-h', 'SO-b'], good, `Command en ${from0}: llevados ${carry}, estado ${mine.map((mk) => mk.id + '->' + (next.markers[mk.id] && next.markers[mk.id].hex))}`);
  rep(ctx, '35-i', next.init === prev.init, `llevar Command alteró la Iniciativa (${prev.init} -> ${next.init})`);
  // --- brecha (Terrain Chart BREACHING): 1 carta y todos los MP
  if (action.breach) { const d = evs(events, 'discard').filter((x) => x.side === U[0].side);
    rep(ctx, 'TC-d', d.length === 1 && Object.values(next.units).filter((x) => U.some((q) => q.id === x.id)).every((x) => x.mp === 0), `brecha de bocage: ${d.length} descartes; MP restantes ${U.map((q) => next.units[q.id] && next.units[q.id].mp)}`); }
  // --- Mines (Player Aid): un ataque por marcador de Mines en el hex de origen y en el de destino
  const trench = D.edges && D.edges[TO.edgeKey(from0, to)] === 'trench';
  for (const e of mv) { const u = prev.units[e.unit]; if (!u) continue;
    const nm = (h) => Object.values(prev.markers).filter((mk) => mk.type === 'mines' && mkOn(mk) && mk.hex === h).length;
    const expN = nm(e.from) + nm(e.to); const got = evs(events, 'mines').filter((x) => x.unit === e.unit).length;
    if (trench) { ctx.skip('PA-5', 'trinchera conectada (42.31): P1'); continue; }
    if (expN || got) rep(ctx, 'PA-5', got === expN || bogged || !next.units[e.unit], `${e.unit} ${e.from}->${e.to}: ataques de Mines ${got}, esperados ${expN} (marcadores en origen+destino)`); }
}

function pivotEvents(ctx, eff) {
  const { prev, next, events, action } = eff; const O = prev.order; const u = prev.units[action.unit]; const e = evs(events, 'pivot')[0]; if (!u || !e) return;
  const tag = `pivot ${u.id}(${u.key}) ${u.facing}->${action.facing}`;
  rep(ctx, ['35-a', '35-c', '35.23-a'], !!O && MOVE_ORD.has(O.name) && O.stage === 'act' && O.side === u.side && u.activated && !u.done && isLong(u) && u.mp >= 1 - 1e-9, `${tag}: pivote estacionario fuera de Move/Assault, de infantería o sin 1 MP (mp ${u.mp})`);
  rep(ctx, ['35-j', '35.23-a'], !hitM(u), `${tag}: pivote con hit M (${u.hit})`);
  const nu = next.units[u.id]; if (nu) { rep(ctx, ['35.23-a', 'TC-a', '35-b'], near(nu.mp, Math.max(0, u.mp - 1)) && nu.facing === action.facing, `${tag}: MP ${u.mp}->${nu.mp} (esperado -1), facing ${nu.facing}`); }
  rep(ctx, '35.23-b', action.facing !== u.facing && action.facing >= 0 && action.facing < 6, `${tag}: facing destino inválido`);
}

// ------------------------------------------------------------------ oferta de movimiento (completitud y prohibiciones) en el estado `next`
function offerScan(ctx, eff) {
  const { next, side, n } = eff; const O = next.order; if (!O || !MOVE_ORD.has(O.name) || O.stage !== 'act' || next.pending || O.side !== side) return;
  if (SPECIAL_SC(next) || (n % 2)) return;
  const la = R.legalActions(next, side); const m = mapOf(next.map); const D = TO.load(next.map); const key = ordKey(eff);
  // grupo en curso: unidades que ya se movieron (observado por eventos) y no han terminado
  const g = G.grp[key]; const mid = g ? g.moved.filter((id) => next.units[id] && next.units[id].activated && !next.units[id].done && next.units[id].mp > 1e-9 && !hitM(next.units[id])) : [];
  const moves = la.filter((a) => a.type === 'move'); const pivs = la.filter((a) => a.type === 'pivot');
  for (const a of moves.concat(pivs)) {
    const ids = a.units || [a.unit];
    if (mid.length) for (const id of ids) { const u = next.units[id]; const joiner = u.hex === g.start && !g.moved.includes(id);
      if (joiner) ctx.skip('35-f', 'unidad aún en el hex de salida del grupo (lectura: puede unirse; ver informe)'); else repG(ctx, eff, ['35-f'], mid.includes(id), `se ofrece mover a ${id} (${u.hex}) mientras el grupo de ${mid} no ha terminado (salida ${g.start})`); }
    for (const id of ids) { const u = next.units[id]; rep(ctx, ['35-j', 'SO-b'], !hitM(u), `se ofrece mover/pivotar a ${id} con hit M (${u.hit})`); rep(ctx, '35-a', u.activated && !u.done && u.side === side, `se ofrece mover a ${id} no activada o hecha`); }
  }
  for (const a of moves) {
    const U = a.units.map((i) => next.units[i]); const to = a.to; const mnow = U[0].hex;
    const enemy = enemiesAt(next, to, side).length > 0 || U.some((u) => enemiesAt(next, u.hex, u.side).length > 0);
    if (enemy && O.name === 'Move') rep(ctx, ['35.4-b', 'SO-a'], U.every(isGun), `se ofrece Move de ${U.filter((u) => !isGun(u)).map((u) => u.id + '(' + u.key + ')')} ${enemiesAt(next, to, side).length ? 'a' : 'desde'} hex con enemigos`);
    for (const u of U) { const dir = dirOf(m, u.hex, to);
      if (isLong(u)) rep(ctx, ['35.21-a'], dir === u.facing || dir === (u.facing + 3) % 6, `se ofrece a ${u.id} un movimiento lateral (dir ${dir}, facing ${u.facing})`);
      if (!a.breach) { const ex = TO.expMove(next.map, m, UN[u.key].back.mode, isVeh(u), u.hex, to, O.name);
        if (ex.ok && !ex.skip && !wireRoad(next, u.hex).length && !wireRoad(next, to).length && !u.insideCrater && ![8, 12].includes(next.scenario)) { const back = isLong(u) && dir === (u.facing + 3) % 6; rep(ctx, ['35.1-e', '35.1-f'], ex.cost * (back ? 3 : 1) <= u.mp + 1e-9, `se ofrece mover a ${u.id} con MP ${u.mp} < coste ${ex.cost * (back ? 3 : 1)} (no hay movimiento mínimo)`); } } }
    void mnow;
  }
  // E: pivote libre en cada movimiento de arma/vehículo y llevar Command
  const bySig = {}; for (const a of moves) { if (a.breach) continue; const sig = a.units.join(',') + '>' + a.to; (bySig[sig] = bySig[sig] || { pv: new Set(), carry: new Set(), a }).pv.add(a.pivot); bySig[sig].carry.add((a.carry || []).slice().sort().join('+')); }
  let k = 0; for (const sig of Object.keys(bySig)) { const x = bySig[sig]; const U = x.a.units.map((i) => next.units[i]);
    if (U.some(isLong) && k++ < 6) rep(ctx, ['35.21-c', '35.22-b'], x.pv.has(0) && x.pv.has(1) && x.pv.has(-1), `movimiento ${sig}: pivotes ofrecidos ${[...x.pv]} (se esperaban 0, +1 y -1)`);
    const cm = Object.values(next.markers).filter((mk) => mk.type === 'command' && mk.side === side && mk.loc === 'map' && mk.hex === U[0].hex);
    if (cm.length && k < 12) { const want = 1 << Math.min(cm.length, 3); const full = cm.length <= 3; rep(ctx, '35-h', x.carry.has('') && x.carry.has(cm.map((q) => q.id).sort().join('+')) && (!full || x.carry.size === want), `Command ${cm.map((q) => q.id)}: opciones de acompañar ${[...x.carry]}`); } }
  // completitud de movimientos seguros (unidad en solitario, sin forts/cráter/Wire/hexside)
  if ([8, 9, 12].includes(next.scenario)) return;
  const cand = []; for (const id of O.activated) { const u = next.units[id]; if (!u || u.done || !u.activated || hitM(u) || u.mp <= 0 || !onMapU(u) || u.fort || u.insideCrater || SPECIAL_SC(next)) continue;
    if (mid.length && !mid.includes(id)) continue; cand.push(u); }
  for (const u of cand.slice(0, 4)) { const mode = UN[u.key].back.mode; const veh = isVeh(u);
    for (const nb of m.neighbors(u.hex, { onMapOnly: true })) { const dir = dirOf(m, u.hex, nb.label); if (dir < 0) continue;
      const back = isLong(u) && dir === (u.facing + 3) % 6; if (isLong(u) && dir !== u.facing && !back) continue;
      const ex = TO.expMove(next.map, m, mode, veh, u.hex, nb.label, O.name); if (!ex.ok || ex.skip || ex.column) continue; if (wireRoad(next, u.hex).length || wireRoad(next, nb.label).length) continue; if ([8, 12].includes(next.scenario)) continue;
      const cost = ex.cost * (back ? 3 : 1); if (cost > u.mp + 1e-9) continue; const nEn = enemiesAt(next, nb.label, side).length || enemiesAt(next, u.hex, side).length; if (nEn && !isGun(u)) continue;
      if (Object.values(next.units).some((x) => onMapU(x) && x.hex === nb.label && x.side === side && isVeh(x) && x.column)) continue; // apilamiento En Columna
      if (nEn && Object.values(next.markers).some((mk) => mk.hex === nb.label && mkOn(mk) && mk.type !== 'command')) continue;
      if (Object.values(next.markers).some((mk) => mkOn(mk) && (mk.hex === nb.label || mk.hex === u.hex) && ['mines', 'sighting', 'obstacleBreach'].includes(mk.type))) continue;
      const hit = moves.some((a) => a.units.includes(u.id) && a.to === nb.label);
      repG(ctx, eff, ['35.1-f', '35.1-b'].concat(nEn ? ['35.4-a'] : []), hit, `${u.id}(${u.key}) mp ${u.mp} puede entrar en ${nb.label} (coste ${cost}${nEn ? ', melé' : ''}) pero no se ofrece`); } }
  // pivote estacionario: 5 facings si hay 1 MP (35.23-b)
  for (const id of O.activated) { const u = next.units[id]; if (!u || u.done || !u.activated || !isLong(u) || u.static || hitM(u) || u.mp < 1 - 1e-9 || (mid.length && !mid.includes(id))) continue;
    const fs = new Set(pivs.filter((a) => a.unit === id).map((a) => a.facing)); rep(ctx, ['35.23-a', '35.23-b', 'TC-a'], fs.size === 5 && !fs.has(u.facing), `${id}: facings de pivote estacionario ofrecidos ${[...fs]} (esperados los 5 distintos de ${u.facing})`); }
  void D;
}

function trackGroup(ctx, eff) {
  const { prev, next, events, action } = eff; if (eff.rerolled) return; const key = ordKey(eff);
  if (action.type === 'move') { const ids = action.units; const g = G.grp[key]; const alive = g ? g.moved.filter((id) => prev.units[id] && prev.units[id].activated && !prev.units[id].done && prev.units[id].mp > 1e-9 && !hitM(prev.units[id])) : [];
    for (const id of ids) { const x = prev.units[id]; if (alive.length && !alive.includes(id)) { if (x.hex === g.start && !g.moved.includes(id)) ctx.skip('35-f', 'unidad aún en el hex de salida del grupo (lectura: puede unirse; ver informe)'); else repG(ctx, eff, '35-f', false, `se movió ${id} (${x.hex}) con el grupo ${alive} sin terminar`); } else if (alive.length) ctx.ok('35-f'); }
    if (!alive.length) G.grp[key] = { start: prev.units[ids[0]].hex, moved: ids.slice() }; else for (const id of ids) if (!g.moved.includes(id)) g.moved.push(id);
    if (ids.length > 1) { rep(ctx, '35-g', ids.every((i) => prev.units[i].hex === prev.units[ids[0]].hex), 'grupo en hexes distintos'); } }
  if (action.type === 'pivot' || action.type === 'insideCrater' || action.type === 'unhook' || action.type === 'breachObstacle') { const id = action.unit; const g = G.grp[key]; const alive = g ? g.moved.filter((i) => prev.units[i] && prev.units[i].activated && !prev.units[i].done && prev.units[i].mp > 1e-9 && !hitM(prev.units[i])) : [];
    if (!alive.length) G.grp[key] = { start: prev.units[id].hex, moved: [id] }; else if (!g.moved.includes(id)) { const x = prev.units[id]; if (!alive.includes(id) && !(x && x.hex === g.start)) repG(ctx, eff, '35-f', false, `${action.type} de ${id} con el grupo ${alive} sin terminar`); g.moved.push(id); } }
  if (!eff.rerolled) { const g = G.grp[key]; // las escuadras de un pelotón desplegado / el pelotón reagrupado heredan su pertenencia al grupo
    if (g) { for (const x of evs(events, 'eliminated')) { const k = g.moved.indexOf(x.unit); if (k >= 0 && (x.replacedBy || []).length) g.moved.splice(k, 1, ...x.replacedBy); }
      for (const x of evs(events, 'deployPlatoon')) { const k = g.moved.indexOf(x.unit); if (k >= 0) g.moved.splice(k, 1, ...x.squads); }
      for (const x of evs(events, 'muster')) { const ks = g.moved.filter((i) => (x.from || []).includes(i)); if (ks.length) { g.moved = g.moved.filter((i) => !ks.includes(i)); g.moved.push(x.platoon); } } } }
  void events;
}

// ================================================================== 35.6 Op Fire
/** tiradores "seguros" de Op Fire contra `hex` (casos sin ambigüedad), excluyendo los que ya dispararon en esta ventana */
const FORT8_ = ['J15', 'J16', 'K15', 'K16', 'K17', 'L14', 'L15', 'L16', 'M15', 'M16'];
// 8.C: un cañón que se despliega en el Fuerte no puede disparar a (ni a través de) otro hex del Fuerte: no es una opción «segura» de reacción
function fort8Blocked(m, S, r, tgtHex) { if (S.scenario !== 8 || !isLong(r) || !FORT8_.includes(r.hex)) return false; const d = cdist(m, r.hex, tgtHex); return FORT8_.some((h) => h !== r.hex && cdist(m, r.hex, h) + cdist(m, h, tgtHex) === d); }
function sureOp(S, side, actorHex, grp, shot) {
  const m = mapOf(S.map); const out = []; const fa = grp.map(faceOf); const ammos = []; if (fa.some((f) => f.armor != null)) ammos.push('AP'); if (fa.some((f) => f.morale != null)) ammos.push('HE'); if (!ammos.length) return out;
  const sm = smokeOf(S);
  for (const r of Object.values(S.units)) {
    if (!onMapU(r) || r.side !== side || r.spent || r.activated || hitF(r) || r.concealed || shot.has(r.id)) continue;
    const cost = COST[cmdStatus(S, r)]; if (!canPay(S, side, cost)) continue; if (!UN[r.key].front.ap && !UN[r.key].front.he) continue;
    if (r.hex === actorHex) { out.push({ unit: r.id, melee: true }); continue; }
    if (fort8Blocked(m, S, r, actorHex)) continue; if (enemiesAt(S, r.hex, r.side).length) continue; if (r.fort || r.insideCrater) continue; if (isLong(r) && zoneOf(m, r.facing, r.hex, actorHex) !== 'front') continue;
    const dist = cdist(m, r.hex, actorHex); const f = faceOf(r); let ok = false;
    for (const am of ammos) { const st = f[am === 'AP' ? 'ap' : 'he']; if (!st) continue; if (dist > 3 * st[1]) continue; if (S.scenario === 7 && r.side === 'GE' && S.special && S.special.s7A) continue;
      let net = am === 'AP' ? -1 : 0; if (dist > 2 * st[1]) net -= 2; else if (dist > st[1]) net -= 1; if (dist === 1) net += 1; if (sizeOf(net) === 0) continue; ok = true; }
    if (!ok) continue; const o = LO.evalLOS(m, r.hex, actorHex, sm); if (o.blockedMaybe || o.elev) continue;
    out.push({ unit: r.id, melee: false });
  }
  return out;
}
const SPEND = new Set(['move', 'pivot', 'insideCrater', 'unhook', 'breachObstacle']);
function opFireStep(ctx, eff) {
  const { prev, next, events, action, side } = eff;
  // ---- seguimiento de ventanas (una ventana = un gasto de MP; 35.62-c)
  if (!eff.rerolled) {
    if (!G.win && prev.pending && prev.pending.type === 'opFire' && next.pending && next.pending.type === 'opFire') G.win = { shot: new Set(Object.keys(prev.pending.shot || {})) };   // transición atómica de una ventana flakPick con pasos intermedios (revealSighting...): el estado previo sintético no encadena con el último visto; se retoma quién ya disparó de `pending.shot`
    if (action.type === 'opFire' && prev.pending && prev.pending.type === 'opFire' && G.win) { G.win.shot.add(action.unit); (G.ever[ordKey(eff)] = G.ever[ordKey(eff)] || new Set()).add(action.unit); }
    if (next.pending && next.pending.type === 'opFire') { if (!(prev.pending && prev.pending.type === 'opFire') || !G.win) G.win = { shot: new Set() }; } else G.win = null;
  } else if (next.pending && next.pending.type === 'opFire') G.win = { shot: new Set(Object.keys(next.pending.shot || {})) }; // tras un Fate reroll la ventana se restaura: sólo ahí se toma de `pending.shot` quién ya disparó (límite de observación)
  else G.win = null;
  const O = prev.order;
  // ---- acción opFire: coste, ataque único, ammo, spent
  if (action.type === 'opFire') {
    const P = prev.pending; const r = prev.units[action.unit]; const actor = P && prev.units[P.actor]; if (!P || !r || !actor) return;
    const tag = `opFire ${r.id}(${r.key}) vs ${actor.id}@${actor.hex}`;
    rep(ctx, ['35.6-a', '35.6-b'], P.type === 'opFire' && !!O && MOVE_ORD.has(O.name) && r.side !== O.side && r.side === P.side && !r.spent && !r.activated, `${tag}: Op Fire fuera de una orden Move/Assault enemiga o de unidad spent/activada`);
    if (action.melee) rep(ctx, ['35.62-d', '35.62-f'], r.hex === actor.hex, `${tag}: melé Op Fire desde otro hex`);
    else rep(ctx, ['35.62-d', '35.61-b'], r.hex !== actor.hex && !enemiesAt(prev, r.hex, r.side).length && action.target === actor.hex, `${tag}: Op Fire directo desde hex de melé o contra un hex que no es el del actor (${action.target} vs ${actor.hex})`);
    const cost = COST[cmdStatus(prev, r)]; const ini = evs(events, 'initiative').find((x) => /opFire/.test(x.why || '')); const exp = prev.init + (r.side === 'US' ? -cost : cost);
    rep(ctx, ['35.62-a', 'PA-10'], next.init === exp && (cost === 0 ? !ini || ini.cost === 0 : !!ini && ini.cost === cost) && exp >= -20 && exp <= 20, `${tag}: coste ${ini && ini.cost}, esperado ${cost} (${cmdStatus(prev, r)}); init ${prev.init}->${next.init}, esperado ${exp}`);
    if (cost > 0 && ((r.side === 'US' && prev.init < 0) || (r.side === 'GE' && prev.init > 0))) ctx.ok('35.62-a3');
    const att = evs(events, 'fire').concat(evs(events, 'melee')).filter((x) => x.mode === 'opfire'); if (!events.some((x) => x.e === 'assetShot') && !SPECIAL_SC(prev)) rep(ctx, ['35.61-b', 'SO-f'], att.length <= 1, `${tag}: ${att.length} ataques en una sola acción de Op Fire`);
    for (const x of att) { rep(ctx, '35.62-f', x.mode === 'opfire' && x.unit === r.id, `${tag}: modo ${x.mode}`);
      // 35.61-c: munición
      if (x.e === 'fire') { const grp = (P.moved || [P.actor]).map((i) => prev.units[i]).filter((q) => q && q.hex === actor.hex); if (!grp.includes(actor)) grp.push(actor); const fs = grp.map(faceOf); const okA = x.ammo === 'AP' ? fs.some((f) => f.armor != null) : fs.some((f) => f.morale != null); rep(ctx, ['35.61-c'], okA, `${tag}: munición ${x.ammo} contra ${grp.map((q) => q.key)}`); }
      const d = x.dice; const rof = UN[r.key].front.rof; const conc = r.concealed > 0; const nr = next.units[r.id];
      if (!conc && !x.twice) { const sp = Array.isArray(d) && d.length === 2 ? (d[0] <= rof || d[1] <= rof) : false; rep(ctx, ['35.63-a', 'PA-11', 'SO-f'], !!x.spent === sp && (!nr || !!nr.spent === sp), `${tag}: dados ${JSON.stringify(d)} ROF ${rof}: spent=${x.spent}/${nr && nr.spent}, esperado ${sp}`);
        if (Array.isArray(d) && d.length === 2) { const hit = !x.miss; if ((hit && sp) || (!hit && !sp) || (x.miss && !sp)) ctx.ok('35.63-d'); } } else ctx.skip('35.63-a', 'unidad oculta/FlaKvierling: sin Spent');
      // 35.62-e: AP -1D (diferencial contra el mismo disparo como Return Fire)
      if (x.e === 'fire' && x.ammo === 'AP' && !x.special && !action.rocket && x.size > 0 && !conc) { try { const S2 = JSON.parse(JSON.stringify(prev)); S2.pending = Object.assign({}, S2.pending, { type: 'returnFire' }); const a2 = Object.assign({}, action, { type: 'returnFire' });
        const rg = () => 0.5; rg.getState = () => 1; rg.setState = () => {}; const r2 = R.apply(S2, a2, rg, { validate: false }); const e2 = evs(r2.events, 'fire').find((y) => y.unit === r.id);
        if (e2 && e2.size > 0) rep(ctx, ['35.62-e', 'SO-f'], LAD.indexOf(x.size) === LAD.indexOf(e2.size) - 1 || (LAD.indexOf(e2.size) === 1 && x.size === 0), `${tag}: Op Fire AP 2d${x.size} vs Return Fire 2d${e2.size} (esperado un peldaño menos)`); else ctx.skip('35.62-e', 'sin referencia comparable'); } catch (er) { ctx.skip('35.62-e', 'diferencial no ejecutable: ' + er.message); } }
    }
    // 35.3 Combined Arms: cover alternativo 0 para infantería que mueve con blindados (sólo en terreno abierto)
    { const defs = evs(events, 'defense').filter((d) => d.unit && prev.units[d.unit]); const Dt = TO.load(prev.map); const hx = Dt.hexes[actor.hex]; const inOpen = !!hx && hx.type === 'open';
      const grp = (P.moved || [P.actor]).map((i) => prev.units[i]).filter((q) => q && q.hex === actor.hex); if (!grp.includes(actor)) grp.push(actor);
      const arm = (v) => isVeh(v) && faceOf(v).armor != null; const sq = grp.filter((v) => arm(v) && !isPl(v)).length, pl = grp.filter((v) => arm(v) && isPl(v)).length;
      if (inOpen && defs.length && !SPECIAL_SC(prev)) { let cSq = 0, cPl = 0, bad = '', hexside = false;
        for (const d of defs) { const q = prev.units[d.unit]; if (!grp.includes(q) || q.fort || q.insideCrater) continue;
          if (d.cover === 0) { if (!isInf(q)) bad += ` ${q.id}(${q.key}) no es infantería pero tiene cover 0;`; else if (isPl(q)) cPl++; else cSq++; }
          else if (d.cover > 0) { hexside = true; ctx.skip('35.3-c', 'cover de hexside contra fuego directo (Chart): P1'); }
          else if (d.cover !== -1) bad += ` ${q.id}: cover ${d.cover} en terreno abierto en movimiento (esperado -1 ó 0 por 35.3);`; else ctx.ok('TC-c'); }
        const w = cSq + 3 * cPl; rep(ctx, ['35.3-a', '35.3-c'].concat(pl ? ['35.3-b'] : []), !bad && w <= sq + 3 * pl && cPl <= pl, `Combined Arms: cover 0 en ${cSq} escuadras y ${cPl} pelotones con ${sq} blindados-escuadra y ${pl} blindados-pelotón en el grupo;${bad}`);
        const inf = grp.filter((q) => isInf(q) && (pl > 0 || !isPl(q))); if ((sq + pl) > 0 && !hexside && inf.length && !grp.some((q) => (G.repl || {})[q.id]) && inf.every((q) => defs.some((d) => d.unit === q.id))) rep(ctx, '35.3-d-WEAK', cSq + cPl > 0, `Combined Arms: ${inf.length} unidades de infantería con blindado en el grupo y ninguna reclama cover 0`); } }
    // el Op Fire no consume MP del actor ni abre otra ventana de otro tipo
    if (!next.pending && next.order) rep(ctx, '35.64-a', R.legalActions(next, next.order.side).length > 0, `tras el Op Fire el activo no tiene acciones (orden ${next.order.name})`);
  }
  // ---- acción de pasar
  if (action.type === 'passReaction' && prev.pending && prev.pending.type === 'opFire') {
    const O2 = next.order; const la = O2 ? R.legalActions(next, O2.side) : [];
    if (next.pending && next.pending.type !== 'opFire' && next.pending.type !== 'returnFire') ctx.skip('35.64-a', 'ventana de regla de escenario/Playbook tras declinar: ' + next.pending.type); else rep(ctx, ['35.64-a', '35.61-a'], !next.pending && !!O2 && O2.side === prev.order.side && la.length > 0 && next.init === prev.init, `tras declinar el Op Fire: pending ${next.pending && next.pending.type}, orden ${O2 && O2.name}, ${la.length} acciones para el activo, init ${prev.init}->${next.init}`);
  }
  // ---- fin de orden: sin Spent
  if (action.type === 'endOrder' && O && MOVE_ORD.has(O.name)) rep(ctx, ['35.63-c', 'SO-f'], Object.values(next.units).every((u) => !u.spent), `fin de la orden ${O.name} con Spent: ${Object.values(next.units).filter((u) => u.spent).map((u) => u.id)}`);
  // ---- persistencia de Spent durante la orden
  if (!eff.rerolled && prev.order && next.order && prev.order.side === next.order.side && prev.order.name === next.order.name && MOVE_ORD.has(prev.order.name) && prev.stats.orders === next.stats.orders) {
    for (const u of Object.values(prev.units)) if (u.spent && next.units[u.id] && onMapU(next.units[u.id])) rep(ctx, '35.63-b', next.units[u.id].spent === true, `${u.id} pierde Spent a mitad de la orden ${prev.order.name}`); }
  // ---- ¿se abrió la ventana tras un gasto de MP? (35.6-a)
  const spent0 = O && MOVE_ORD.has(O.name) && ((SPEND.has(action.type) && (evs(events, 'move').length || evs(events, 'pivot').length || evs(events, 'bog').length || action.type !== 'move')) || ((action.type === 'fire' || action.type === 'melee') && O.name === 'Assault' && (evs(events, 'fire').length || evs(events, 'melee').length) && prev.units[action.unit] && next.units[action.unit] && next.units[action.unit].mp < prev.units[action.unit].mp - 1e-9)) && !prev.pending
  const spent = spent0 || (!!O && O.name === 'Assault' && action.type === 'chooseMeleeTarget' && !!prev.pending && prev.pending.type === 'meleeTarget' && evs(events, 'melee').length > 0);   // el gasto de MP del asalto se hizo en la acción melee; la ventana de Op Fire se abre al resolver la melé elegida
  if (next.pending && next.pending.type === 'opFire' && !(prev.pending && prev.pending.type === 'opFire')) rep(ctx, '35.6-a', !!spent || action.type === 'placeConcealed', `ventana de Op Fire abierta tras ${action.type} (no es un gasto de MP)`);
  if (spent && !SPECIAL_SC(prev) && !eff.rerolled && !evs(events, 'trenchline').length) {   // escenario 8: movimiento por trinchera cierra la ventana (scen.js, regla especial)
    const movedIds = evs(events, 'move').map((x) => x.unit).concat(evs(events, 'pivot').map((x) => x.unit), action.unit && next.units[action.unit] ? [action.unit] : []); const alive = movedIds.map((i) => next.units[i]).filter((u) => onMapU(u) && !u.insideCrater);   // 42.42: una unidad bajo Inside Crater no tiene LOS y ignora todo fuego directo a su hex: aunque gastó 2 MP no hay Op Fire posible
    if (alive.length && next.order && MOVE_ORD.has(next.order.name) && !next.concealed.US.length && !next.concealed.GE.length) {
      const hex = alive[alive.length - 1].hex; const grp = alive.filter((u) => u.hex === hex); const exp = sureOp(next, oth(prev.order.side), hex, grp, new Set());
      if (exp.length) rep(ctx, ['35.6-a', '35.62-b', 'PA-9', 'SO-f'], !!next.pending && next.pending.type === 'opFire', `tras ${action.type} de ${grp.map((q) => q.id)} en ${hex} no se abre Op Fire pese a que ${exp.map((x) => x.unit + (x.melee ? '(melé)' : '')).join(',')} pueden`);
    }
  } else if (!spent && next.pending && next.pending.type === 'opFire' && prev.pending && prev.pending.type === 'opFire' && action.type === 'opFire') ctx.ok('35.61-b');
  // ---- contenido de la ventana abierta
  const P2 = next.pending;
  if (P2 && P2.type === 'opFire') {
    const sd = P2.side; const actor = next.units[P2.actor]; if (!actor) return;
    rep(ctx, '35.6-a', !!next.order && MOVE_ORD.has(next.order.name) && sd !== next.order.side, `ventana Op Fire en orden ${next.order && next.order.name} de ${next.order && next.order.side}`);
    const la = R.legalActions(next, sd).filter((a) => a.type === 'opFire'); const shot = (G.win && G.win.shot) || new Set(); let bad = '';
    const grp = (P2.moved || [P2.actor]).map((i) => next.units[i]).filter((q) => q && q.hex === actor.hex); if (!grp.includes(actor)) grp.push(actor);
    const fs = grp.map(faceOf);
    for (const a of la) { const r = next.units[a.unit]; if (!r) continue;
      if (r.side !== sd || r.spent || r.activated || hitF(r) || !onMapU(r)) bad += ` ${a.unit}: no elegible (spent ${r.spent} act ${r.activated} hit ${r.hit});`;
      if (!UN[r.key].front.ap && !UN[r.key].front.he) bad += ` ${a.unit}: sin FP;`;
      if (shot.has(r.id) && !(r.concealed > 0)) bad += ` ${a.unit}: ya hizo Op Fire en esta ventana;`;
      const cost = COST[cmdStatus(next, r)]; if (!canPay(next, sd, cost)) bad += ` ${a.unit}: coste ${cost} supera el 20 rival;`;
      if (a.melee) { if (r.hex !== actor.hex) bad += ` ${a.unit}: melé desde otro hex;`; } else {
        if (r.hex === actor.hex) bad += ` ${a.unit}: directo dentro del hex del actor;`; if (a.target !== actor.hex) bad += ` ${a.unit}: objetivo ${a.target} != hex del actor ${actor.hex};`;
        if (enemiesAt(next, r.hex, r.side).length) bad += ` ${a.unit}: Op Fire directo desde un hex de melé (35.62-d);`;
        const okA = a.ammo === 'AP' ? fs.some((f) => f.armor != null) : fs.some((f) => f.morale != null); if (!okA) bad += ` ${a.unit}: munición ${a.ammo} no válida contra ${grp.map((q) => q.key)};`; } }
    rep(ctx, ['35.6-b', '35.62-a2', '35.62-c', '35.62-d', '35.61-c'], !bad, 'opciones de Op Fire ofrecidas:' + bad);
    const exp = sureOp(next, sd, actor.hex, grp, shot); let miss = ''; for (const x of exp) if (!la.some((a) => a.unit === x.unit && !!a.melee === x.melee)) miss += ` ${x.unit}${x.melee ? '(melé)' : ''}`;
    rep(ctx, ['35.6-a', '35.62-b', '35.61-b'], !miss, `Op Fire: unidades elegibles sin opción ofrecida:${miss} (actor ${actor.id}@${actor.hex})`);
    // 35.62-b: quien ya disparó en una ventana anterior de la orden y no está spent se ofrece de nuevo en la siguiente
    if (shot.size === 0 && !eff.rerolled) for (const a of la) if (G.ever[ordKey(eff)] && G.ever[ordKey(eff)].has(a.unit)) ctx.ok('35.62-b');
    if (R.legalActions(next, sd).some((a) => a.type === 'passReaction')) ctx.ok('35.61-a'); else rep(ctx, '35.61-a', false, 'la ventana de Op Fire no ofrece declinar (passReaction)');
  }
}

// ================================================================== 36 RALLY
const RALLY_ANCHOR = { Pinned: [8, false], Panicked: [10, false], Stunned: [12, false], Immobilized: [18, true] }; // números impresos en el texto de 36
function rallyStep(ctx, eff) {
  const { prev, next, events, action, side } = eff; const O = prev.order;
  if (action.type === 'activate' && O && O.name === 'Rally') rep(ctx, ['36-a', '36-b'], !!prev.units[action.unit].hit, `activación de ${action.unit} (${prev.units[action.unit].key}) sin hit marker en una orden Rally`);
  if (['giveOrder', 'activate'].includes(action.type) && next.order && next.order.name === 'Rally' && next.order.stage === 'prep') {
    const la = R.legalActions(next, side); const act = la.filter((a) => a.type === 'activate'); let bad = '';
    for (const a of act) if (!next.units[a.unit].hit) bad += ` ${a.unit}`; rep(ctx, ['36-b'], !bad, 'se ofrece activar unidades frescas en Rally:' + bad);
    for (const u of Object.values(next.units)) if (onMapU(u) && u.side === side && u.hit && !u.activated && !u.done && cmdStatus(next, u) === 'mission' && !SPECIAL_SC(next)) rep(ctx, ['36-a'], act.some((a) => a.unit === u.id) || next.order.activated.includes(u.id), `unidad ${u.id} con hit y Mission Command no se ofrece para activar en Rally`);
  }
  if (next.order && next.order.name === 'Rally' && next.order.stage === 'act' && ['begin', 'rally'].includes(action.type)) {
    const la = R.legalActions(next, side).filter((a) => a.type === 'rally').map((a) => a.unit);
    for (const id of next.order.activated) { const u = next.units[id]; if (!u) continue; if (u.hit && !u.done) rep(ctx, ['36-c', '36-a'], la.includes(id), `${id} activada con hit no puede intentar el rally`); else rep(ctx, '36-c', !la.includes(id), `${id} ya hizo su rally (done ${u.done}) y se ofrece otra vez`); }
  }
  if (action.type !== 'rally') return;
  const u = prev.units[action.unit]; const x = evs(events, 'rally')[0]; if (!u || !x) return; const m = mapOf(prev.map);
  const tag = `rally ${u.id}(${u.key}) ${hitKind(u)} @${u.hex}`;
  rep(ctx, ['36-a', '36-c'], !!O && O.name === 'Rally' && u.activated && !u.done && !!u.hit, `${tag}: rally fuera de orden Rally, sin activar, ya hecho o sin hit`);
  if (!eff.rerolled) { const k = ordKey(eff) + ':' + u.id; G.ralled[k] = (G.ralled[k] || 0) + 1; rep(ctx, '36-c', G.ralled[k] === 1, `${tag}: segundo rally en la misma orden`); }
  // tamaño de dado
  const h = TO.load(prev.map).hexes[u.hex]; const melee = enemiesAt(prev, u.hex, u.side).length > 0; const cmd = Object.values(prev.markers).some((k) => k.type === 'command' && k.side === u.side && k.loc === 'map' && k.hex === u.hex);
  let cov = h ? TO.stats(h).cover : 0; if (u.column && cov > 0) cov = 0; if (u.fort) cov = Math.max(cov, 3);
  let mod = 0; if (melee) mod -= 2; if (cov >= 1) mod += 1; if (cmd) mod += 1; const exp = LAD[Math.max(0, Math.min(5, 3 + mod))];
  const ids = ['36-e', 'SO-c'].concat(melee ? ['36-e1'] : [], cov >= 1 ? ['36-e2'] : [], cmd ? ['36-e3'] : [], ['36-e4']);
  if (u.insideCrater) ctx.skip('36-e2', 'Inside Crater (42.42): cover propio, P1'); else rep(ctx, ids, (x.size || 0) === exp, `${tag}: dado ${x.size}, esperado ${exp} (melé ${melee}, cover ${cov}, Command ${cmd})`);
  // dados / resultado
  if (exp === 0) { rep(ctx, '36-e', !x.roll && x.ok === false, `${tag}: auto fail con tirada ${JSON.stringify(x.roll)} ok=${x.ok}`); } else {
    const d = x.roll; const dok = Array.isArray(d) && d.length === 2 && d.every((v) => Number.isInteger(v) && v >= 1 && v <= x.size); rep(ctx, '36-e', dok, `${tag}: dados ${JSON.stringify(d)} no son enteros 1..${x.size}`);
    if (dok) { G.chi = G.chi || {}; const s = G.chi['r' + x.size] = G.chi['r' + x.size] || new Array(x.size + 1).fill(0); s[d[0]]++; s[d[1]]++; G.chi['rn' + x.size] = (G.chi['rn' + x.size] || 0) + 2; rep(ctx, ['36-f', 'SO-c'], x.ok === (d[0] + d[1] >= x.target), `${tag}: dados ${d} objetivo ${x.target}: ok=${x.ok}`); } }
  // número y color del marcador
  const kind = hitKind(u); const key = kind + (isVeh(u) ? 'V' : 'I'); const A = RALLY_ANCHOR[kind];
  if (A) rep(ctx, '36-i', x.target === A[0] && !!x.red === A[1], `${tag}: número ${x.target}${x.red ? ' rojo' : ''}, texto ${A[0]}${A[1] ? ' rojo' : ''}`);
  if (!G.rn[key]) G.rn[key] = { t: x.target, red: !!x.red }; else rep(ctx, '36-j-WEAK', G.rn[key].t === x.target && G.rn[key].red === !!x.red, `${tag}: el número del marcador ${kind} cambia (${G.rn[key].t} -> ${x.target})`);
  // consecuencias
  const nu = next.units[u.id]; const el = evs(events, 'eliminated').some((q) => q.unit === u.id);
  if (x.ok) rep(ctx, ['36-f', 'SO-c'], nu && !nu.hit && total78(prev) === total78(next) && next.cup[u.hit] === prev.cup[u.hit] + 1 && nu.done === true, `${tag}: éxito sin devolver el marcador al cup (hit ${nu && nu.hit}, cup ${next.cup[u.hit]} vs ${prev.cup[u.hit]})`);
  else if (!x.red) rep(ctx, ['36-g', 'SO-c'], !!nu && nu.hit === u.hit && !el && total78(prev) === total78(next), `${tag}: fallo con número negro tuvo efecto (hit ${nu && nu.hit}, eliminada ${el})`);
  else rep(ctx, ['36-h', 'SO-c'], el && (!nu || nu.loc !== 'map' || nu.hit !== u.hit || isPl(u)), `${tag}: fallo con número rojo no eliminó la unidad`);
  void m; void side;
}

// ================================================================== 37 SNIPER / 38 SUPPORT
function orderOffers(ctx, eff) {
  const { next, side } = eff; if (next.order || next.pending || next.phase !== 'play' || R.toAct(next) !== side) return; if (eff.n % 4) return;
  if ((next.special && next.special.forceAsset) || next.scenario === 5) return;
  const la = R.legalActions(next, side).filter((a) => a.type === 'giveOrder'); if (!la.length || !G.pos || !G.pos[side]) return; const pos = G.pos[side]; const sRow = pos.Sniper; if (!sRow) return;
  const sn = la.filter((a) => a.order === 'Sniper'); if (!sn.length) { if (next.matrix.some((c, r) => r >= sRow && c > 0)) rep(ctx, '37-b', false, `cubos en fila >= ${sRow} y no se ofrece Sniper`); return; }
  const want = Object.keys(pos).filter((k) => k !== 'Sniper' && pos[k] < sRow).sort(); const byRow = {};
  for (const a of sn) (byRow[a.row] = byRow[a.row] || new Set()).add(a.then); let bad = '';
  for (const r of Object.keys(byRow)) { const got = [...byRow[r]].sort(); if (JSON.stringify(got) !== JSON.stringify(want)) bad += ` fila ${r}: ${got}`; if (+r < sRow) bad += ` Sniper ofrecido en fila ${r} < ${sRow};`; }
  rep(ctx, ['37-b', '37-b2', 'SO-d'], !bad, `órdenes ofrecidas tras Sniper (esperadas ${want}):` + bad);
  if (Object.keys(byRow).length > 1) ctx.ok('37-b2');
}
function sniperSupportStep(ctx, eff) {
  const { prev, next, events, action, side } = eff; if (action.type === 'giveOrder') {
    const isSn = action.order === 'Sniper'; const name = isSn ? action.then : action.order;
    if (isSn) { rep(ctx, ['37-a', 'SO-d'], next.sniper === side && evs(events, 'sniper').some((e) => e.side === side), `Sniper: marcador ${next.sniper}, esperado ${side}`);
      if (G.pos && G.pos[side] && G.pos[side].Sniper != null && G.pos[side][name] != null) rep(ctx, '37-b', G.pos[side][name] < G.pos[side].Sniper, `Sniper (fila ${G.pos[side].Sniper}) seguido de ${name} (fila ${G.pos[side][name]}): no está por debajo`); }
    else rep(ctx, '37-c', next.sniper === prev.sniper, `marcador Sniper cambió sin orden Sniper: ${prev.sniper} -> ${next.sniper}`);
    if (SUPPORT.has(name)) supportStep(ctx, eff, name);
  } else rep(ctx, '37-c', next.sniper === prev.sniper || evs(events, 'turn').length > 0, `marcador Sniper cambió con ${action.type}: ${prev.sniper} -> ${next.sniper}`);
}
function supportStep(ctx, eff, name) {
  const { prev, next, events, side } = eff; const dr = evs(events, 'draw').filter((x) => x.side === side); const n0 = SUPPORT_N[side][name]; const deck = prev.decks[side], disc = prev.discards[side];
  rep(ctx, ['38-a', 'SO-e'], dr.length === 1, `orden ${name}: ${dr.length} eventos draw`); if (dr.length !== 1) return; const x = dr[0];
  // simulación de 38 con baraja desconocida tras el reshuffle
  let d = deck.length, s = disc.length, taken = 0, reshuffled = false; for (let i = 0; i < n0; i++) { if (!d) { if (!s) break; d = s; s = 0; reshuffled = true; } d--; taken++; if (!d && s) { d = s; s = 0; reshuffled = true; } }
  rep(ctx, ['38-a', '38-c'], x.n === taken && x.cards.length === taken, `${name}: robó ${x.n}, esperado ${taken} (${n0} pedidas, mazo ${deck.length}, descartes ${disc.length})`);
  const pre = Math.min(deck.length, taken); rep(ctx, '38-a', x.cards.slice(0, pre).every((c, i) => c === deck[i]), `${name}: las cartas robadas no son la cabeza del mazo`);
  const rs = evs(events, 'reshuffle').filter((y) => y.side === side).length;
  rep(ctx, '38-c', (rs > 0) === reshuffled, `${name}: reshuffle ${rs} vez/veces, esperado ${reshuffled ? 'sí' : 'no'} (mazo ${deck.length}, a robar ${n0})`);
  if (reshuffled) { const rest = x.cards.slice(pre); const sortN = (a) => a.slice().sort((p, q) => p - q).join(','); rep(ctx, '38-c', sortN(next.decks[side].concat(rest)) === sortN(disc) && next.discards[side].length === 0, `${name}: tras el reshuffle mazo+robadas != descartes previos o quedan descartes (${next.discards[side].length})`); }
  else rep(ctx, '38-c', JSON.stringify(next.decks[side]) === JSON.stringify(deck.slice(taken)) && JSON.stringify(next.discards[side]) === JSON.stringify(disc), `${name}: el mazo/descartes cambian sin reshuffle`);
  // mano
  const ex = prev.hands[side].concat(x.cards).sort((p, q) => p - q).join(','); rep(ctx, ['38-b'], next.hands[side].slice().sort((p, q) => p - q).join(',') === ex, `${name}: mano ${next.hands[side]} != previa + robadas`);
  { const pv = R.publicView(next, oth(side)); const peek = next.peek && next.peek[oth(side)]; rep(ctx, '38-b', !!peek || (pv.hands[side].every((c) => c === null) && pv.decks[side].every((c) => c === null)), `publicView del rival revela la mano/mazo de ${side}`); }
  rep(ctx, '38-d', !next.order && (!next.pending || next.pending.type === 'letsGo') || !!evs(events, 'turn').length || next.phase === 'over' || (!next.order && !!next.turnEnd && !!next.pending && next.pending.type === 'event'), `${name}: queda una orden abierta tras Support (${next.order && next.order.name})`);
}

// ================================================================== fortificaciones (Player Aid)
function fortStep(ctx, eff) {
  const { prev, next, action, side } = eff;
  if (action.type === 'enterFort') { const O = prev.order; const u = prev.units[action.unit]; rep(ctx, 'PA-1', prev.phase === 'placement' || (!!O && ['Advance', 'Assault', 'Move'].includes(O.name) && u.activated), `enterFort de ${action.unit} en orden ${O && O.name} (activada ${u.activated})`); }
  if (['enterFort', 'leaveFort'].includes(action.type) || (eff.n % 5) === 0) {
    const cap = {}; for (const u of Object.values(next.units)) { if (!u.fort) continue; rep(ctx, 'PA-3', isInf(u) || isGun(u), `${u.id}(${u.key}) vehículo dentro de un fort`); cap[u.fort] = cap[u.fort] || { n: 0, sides: new Set() }; cap[u.fort].n += isPl(u) ? 3 : 1; cap[u.fort].sides.add(u.side); }
    for (const k of Object.keys(cap)) rep(ctx, 'PA-4', cap[k].n <= 3 && cap[k].sides.size === 1, `fort ${k}: ocupación ${cap[k].n} (máx. 3 escuadras / 1 pelotón), bandos ${[...cap[k].sides]}`); }
  if (next.order && next.order.side === side && !next.pending && (eff.n % 7) === 0) { const la = R.legalActions(next, side); for (const u of Object.values(next.units)) if (u.fort && u.side === side && onMapU(u) && !(next.order.fortLeft || []).includes(u.id)) rep(ctx, 'PA-2', la.some((a) => a.type === 'leaveFort' && a.unit === u.id), `${u.id} dentro de un fort no puede salir ("exit at any time")`); }
}

// ================================================================== brecha de obstáculo (Terrain Chart)
function breachObstacle(ctx, eff) {
  const { prev, next, events, action } = eff; if (action.type !== 'breachObstacle') return; const u = prev.units[action.unit]; const d = evs(events, 'discard').filter((x) => x.side === u.side);
  rep(ctx, 'TC-d', d.length === 1 && next.units[u.id].mp === 0 && evs(events, 'breach').length === 1 && prev.hands[u.side].length === next.hands[u.side].length + 1, `brecha de obstáculo: ${d.length} descartes, MP ${next.units[u.id].mp}`);
}

// ================================================================== step / fin
function step(ctx, e0) {
  const uj = JSON.stringify(e0.prev.units), newRun = (uj !== G.lastUj && !e0.flakEvents) || G.game !== e0.sc + ':' + e0.seed; G.lastUj = JSON.stringify(e0.next.units);   // continuidad estructural (la identidad del objeto `prev` no es fiable tras ventanas flakPick/eventos)
  if (e0.prev !== G.lastNext) { G.win = null; G.ret = {}; G.ever = {}; const gk = e0.sc + ':' + e0.seed; if (e0.action.type !== 'fateReroll' && newRun) { G.grp = {}; G.ralled = {}; G.repl = {}; } G.game = gk; }   // un hueco de observación por una ventana flakPick (pasos intermedios que ven sólo los `window`) no reinicia el grupo en movimiento (falso positivo 35-f s8 seed51)
  G.flakGap = false;   // una transición atómica de ventana flakPick (prev sintético) no reinicia el seguimiento del grupo en movimiento (falso positivo 35-f s8 seed51) G.lastNext = e0.next;
  let eff = e0;
  if (e0.action.type === 'fateReroll' && e0.prev.lastRoll) { const L = e0.prev.lastRoll; eff = { prev: JSON.parse(L.pre), action: L.action, next: e0.next, events: e0.events, side: L.side, n: e0.n, sc: e0.sc, seed: e0.seed, rerolled: true }; }
  const { action } = eff; if (e0.action.type === 'fateReroll') G.rr = ordKey(eff);
  try {
    if (action.type === 'move') moveEvents(ctx, eff);
    if (action.type === 'pivot' && eff.prev.order && MOVE_ORD.has(eff.prev.order.name)) pivotEvents(ctx, eff);
    if (action.type === 'activate' && eff.next.order && MOVE_ORD.has(eff.next.order.name)) { const u = eff.next.units[action.unit]; const sp = UN[u.key].back.speed; rep(ctx, '35-e', near(u.mp, eff.next.order.name === 'Assault' ? sp / 2 : sp), `activación de ${u.id}(${u.key}) para ${eff.next.order.name}: MP ${u.mp}, esperado ${eff.next.order.name === 'Assault' ? sp / 2 : sp}`); }
    // los MP sólo bajan en una orden (salvo activar/desplegar/unhook)
    if (!['activate', 'deployPlatoon', 'muster', 'unhook', 'giveOrder'].includes(action.type) && eff.prev.order && eff.next.order && eff.prev.stats.orders === eff.next.stats.orders) for (const u of Object.values(eff.prev.units)) { const nu = eff.next.units[u.id]; if (nu && onMapU(nu) && nu.mp > u.mp + 1e-9) rep(ctx, ['35-e'], false, `${u.id}: MP suben ${u.mp} -> ${nu.mp} con ${action.type}`); }
    breachObstacle(ctx, eff);
    for (const x of evs(eff.events, 'eliminated')) for (const id of x.replacedBy || []) (G.repl = G.repl || {})[id] = 1;   // 3.31: sustitutas de un pelotón del grupo: la elegibilidad de 35.3 se fijó con el pelotón al mover   // un pelotón eliminado se sustituye por sus escuadras (o desaparece) dentro del grupo en movimiento: 35.1 sigue aplicando a las escuadras
    trackGroup(ctx, eff); opFireStep(ctx, eff); rallyStep(ctx, eff); sniperSupportStep(ctx, eff); fortStep(ctx, eff);
    for (const x of evs(eff.events, 'eliminated')) if ((x.replacedBy || []).length) for (const g of Object.values(G.grp)) { const k = g.moved.indexOf(x.unit); if (k >= 0) g.moved.splice(k, 1, ...x.replacedBy); }   // tras trackGroup: la sustitución del pelotón eliminado en ESTE paso no puede adelantarse a la comprobación 35-f (falso positivo s4 seed43)
    offerScan(ctx, eff); orderOffers(ctx, eff);
  } catch (er) { ctx.viol('HARNESS', 'R6 ' + (er.stack || er).toString().split('\n').slice(0, 3).join(' | ')); }
}
const CHI = { 6: 15.1, 8: 24.3, 10: 27.9, 12: 31.3, 20: 45.3 };
function endAll(ctx) {
  for (const s of [6, 8, 10, 12, 20]) { const a = G.chi && G.chi['r' + s], n = G.chi && G.chi['rn' + s]; if (!a || n < 20 * s) continue; const e = n / s; let c = 0; for (let i = 1; i <= s; i++) c += (a[i] - e) * (a[i] - e) / e; rep(ctx, ['36-e'], c < CHI[s] * 1.4, `dados de rally d${s} no uniformes: chi²=${c.toFixed(1)} (n=${n})`); }
  // 37-b3 / 38-e (límites): versión débil — las posiciones observadas forman una Matrix coherente
  for (const side of ['US', 'GE']) { const p = G.pos && G.pos[side]; if (!p) continue; if (!['Sniper', 'Asset', 'Division', 'Regiment', 'Battalion'].every((k) => k in p)) { ctx.skip('37-b3-WEAK', `${side}: Matrix no observable por completo en esta partida`); continue; } const rows = Object.values(p); const ok = new Set(rows).size === rows.length && rows.every((r) => r >= 1 && r <= 10);
    rep(ctx, ['37-b3-WEAK'], ok && p.Sniper > p.Asset && p.Sniper < p.Division, `${side}: posiciones de la Matrix incoherentes ${JSON.stringify(p)}`);
    rep(ctx, ['38-e-WEAK'], p.Division > p.Regiment && p.Regiment > p.Battalion && ok, `${side}: Division/Regiment/Battalion no ordenadas por fila ${JSON.stringify(p)}`); }
}
module.exports = { id: 'R6', init, step, finish: endAll, _g: G, sureOp, dirOf };
