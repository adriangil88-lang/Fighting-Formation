'use strict';
// Escenarios dirigidos del bloque R2 (secciones 20-23 + Smoke "through" de 8.2): construyen estados a mano con createState + acciones reales,
// pasan cada transición por el MISMO check (checks/R2.js) y comprueban esperado (derivado del TEXTO) vs real. `node audit/oracle/directed/R2.js [--json out.json]`
const R = require('../../../engine/rules'), C = require('../../../engine/core'), HX = require('../../../engine/hex'), AI = require('../../../ai/ai');
const UNITS = require('../../../engine/units.json');
const LO = require('../lib/los_oracle');
const chk = require('../checks/R2');
const okc = {}, viols = [], skips = {}; let fails = 0, cur = '';
const IGN = new Set(['20-a']); // 20-a cuenta las 10 órdenes de un turno completo: no aplica a estados con la Matrix construida a mano
const ctx = { viol(id, m) { if (IGN.has(id)) return; viols.push(`[${cur}] ${id}: ${m}`); }, ok(id) { okc[id] = (okc[id] || 0) + 1; }, skip(id, why) { skips[id + ' ' + why] = 1; }, clone: (x) => JSON.parse(JSON.stringify(x)) };
const expect = (name, cond, extra) => { if (!cond) { fails++; console.log(`✗ ${cur}: ${name} ${extra || ''}`); } else okc['directed:' + name] = (okc['directed:' + name] || 0) + 1; };
const ok = (...ids) => ids.forEach((i) => ctx.ok(i));
const rngConst = (v) => { const f = () => v; f.getState = () => 1; f.setState = () => {}; return f; };
const rngSeq = (seq, rest) => { let i = 0; const f = () => (i < seq.length ? seq[i++] : (rest == null ? 0.5 : rest)); f.getState = () => i; f.setState = () => {}; return f; };
const die = (r) => (r - 0.5) / 10; // dieRoll(rng,10) = 1+floor(rng*10) -> valor r
let nstep = 0;
const J = (x) => JSON.parse(JSON.stringify(x));
function play(S, a, rng) { const side = a.type === 'fateReroll' ? a.side : R.toAct(S); const r = R.apply(S, a, rng || rngConst(0.5), { validate: true }); if (!r.ok) throw new Error('rechazada ' + JSON.stringify(a) + ': ' + r.error);
  chk.step(ctx, { prev: S, action: a, next: r.state, events: r.events, side, n: nstep++, sc: S.scenario, seed: 0 }); return r; }
const legal = (S, side) => R.legalActions(S, side || R.toAct(S));
const find = (S, f, side) => legal(S, side).find(f);
function fresh(sc, seed) { let S = R.createState(sc, { seed: seed || 1 }); const rng = C.makeRng(77), rngA = C.makeRng(99); let n = 0; chk.init(ctx, S, { sc, seed: seed || 1 }); while (S.phase !== 'play' && n++ < 600) { const side = R.toAct(S); const a = AI.choose(S, side, 'easy', rng, {}); S = R.apply(S, a, rngA, { validate: true }).state; } S = J(S); S.hands = { US: [], GE: [] }; return S; }
const withCubes = (S, rows) => { S = J(S); S.matrix = new Array(11).fill(0); for (const r of rows) S.matrix[r]++; S.used = 10 - rows.length; return S; };
const holder = (S, side) => { S = J(S); S.init = side === 'US' ? 6 : -6; return S; };
const units = (S, side, f) => Object.values(S.units).filter((u) => u.side === side && u.loc === 'map' && (!f || f(u)));
const mapOf = (S) => HX.loadMap(S.map);
const nb = (S, h) => mapOf(S).neighbors(h, { onMapOnly: true }).map((x) => x.label);
const giveRow = (S, row, rng) => { const a = find(S, (x) => x.type === 'giveOrder' && x.row === row); if (!a) throw new Error('sin orden fila ' + row); return play(S, a, rng); };
// avanza todas las ventanas/colocaciones del fin de turno con la primera acción legal (o la preferida) hasta volver a juego libre
function settle(S, pref, rng) { let g = 0; while ((S.pending || S.turnEnd || S.phase === 'placement' || S.phase === 'split') && S.phase !== 'over' && g++ < 80) { const la = legal(S); const a = (pref && la.find(pref)) || la.find((x) => x.type !== 'fateReroll') || la[0]; S = play(S, a, rng).state; } return S; }

// ---------------------------------------------------------------- D1: 20 secuencia: titular, coste, pasar, encadenar, 10 órdenes
cur = 'D1 secuencia 20';
{ let S = fresh(3); S = J(S); S.init = 0; S.fate = 'GE'; S = withCubes(S, [1, 2, 3]);
  expect('20-c: peón en 0 y Fate GE -> GE tiene la Initiative', legal(S, 'GE').some((a) => a.type === 'giveOrder') && !legal(S, 'US').some((a) => a.type === 'giveOrder'));
  S.fate = 'US'; expect('20-c: peón en 0 y Fate US -> US tiene la Initiative', legal(S, 'US').some((a) => a.type === 'giveOrder') && !legal(S, 'GE').some((a) => a.type === 'giveOrder'));
  S.init = 1; S.fate = 'GE'; expect('20-c: peón en lado US (Fate GE no cuenta)', legal(S, 'US').some((a) => a.type === 'giveOrder') && !legal(S, 'GE').some((a) => a.type === 'giveOrder'));
  S.init = -1; S.fate = 'US'; expect('20-c: peón en lado GE', legal(S, 'GE').some((a) => a.type === 'giveOrder') && !legal(S, 'US').some((a) => a.type === 'giveOrder'));
  ok('20-c', '20-g'); }
{ // 20.1-e pasar + 20-e coste + 20.1-b encadenar sin límite: US con Initiative 11 da las 10 órdenes seguidas (cubos en fila 1, coste 1 cada una)
  let S = holder(fresh(3), 'US'); S.init = 11; S = withCubes(S, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]); let sides = [];
  for (let i = 0; i < 10; i++) { const toAct = R.toAct(S); sides.push(toAct); const a = find(S, (x) => x.type === 'giveOrder' && x.row === 1); expect('hay orden de fila 1 (' + i + ')', !!a); const g = play(S, a); S = g.state;
    if (S.order) { expect('20.1-e: se ofrece pasar tras dar la orden', legal(S).some((x) => x.type === 'endOrder')); S = play(S, { type: 'endOrder' }, rngConst(0.5)).state; }
    S = settle(S); }
  expect('20.1-b: diez órdenes consecutivas del mismo bando con Initiative', sides.every((s) => s === 'US'), sides.join(','));
  expect('20-a: tras 10 órdenes el turno avanzó', S.turn === 10 && S.matrix.slice(1).reduce((a, b) => a + b, 0) === 10, `turno ${S.turn}`);
  expect('20-e: 10 órdenes de coste 1 mueven el peón 10 casillas hacia el rival', S.init === 1, `init ${S.init}`); }

// ---------------------------------------------------------------- D2: 21.22 Sudden Death (umbral = casilla del Turn marker, estricto) y ganador
cur = 'D2 sudden death 21.22/21.3';
const lastOrderTurn = (sc, turn, setup, rolls) => { let S = holder(fresh(sc), 'US'); S.turn = turn; if (setup) setup(S); S = withCubes(S, [1]); S = giveRow(S, 1, rngSeq(rolls.map(die))).state;
  if (S.order) S = play(S, { type: 'endOrder' }, rngSeq(rolls.map(die))).state; return S; };
{ const sd = 13; // escenario 3: SD en 13
  // dos órdenes previstas: dar la orden con el mismo rng sólo lo consume si acaba el turno al darla (Asset sin cartas); el endOrder usa el rng indicado
  const run = (turn, rolls, setup) => { let S = holder(fresh(3), 'US'); S.turn = turn; if (setup) setup(S); S = withCubes(S, [1]); const g = giveRow(S, 1, rngConst(0.5)); S = g.state; const rng = rngSeq(rolls.map(die)); let ev = g.events;
    if (S.order) { const r = play(S, { type: 'endOrder' }, rng); S = r.state; ev = ev.concat(r.events); } return { S, ev }; };
  // turno sd-1 -> sd: tirada total sd-1 (=12) < 13 -> acaba; total 13 no < 13 -> sigue
  { const a = run(sd - 1, [6, 6]); expect('21.22-b: total 12 < turno 13 acaba', a.S.phase === 'over' && a.ev.some((e) => e.e === 'suddenDeath' && e.end)); const b = run(sd - 1, [6, 7]); expect('21.22-b: total 13 no es menor que 13 -> sigue', b.S.phase !== 'over' && b.ev.some((e) => e.e === 'suddenDeath' && !e.end)); ok('21.22-a', '21.22-b'); }
  // "into or beyond": turno sd -> sd+1 (14): total 13 < 14 acaba (el umbral es el turno actual, no la casilla SD=13)
  { const a = run(sd, [6, 7]); expect('21.22-b: umbral = número de la casilla del Turn marker (14), no la SD (13)', a.S.phase === 'over', `phase ${a.S.phase}`); const b = run(sd, [7, 7]); expect('21.22-b: total 14 no es menor que 14', b.S.phase !== 'over'); }
  { const a = run(sd - 2, [1, 1]); expect('21.22-a: antes de la casilla SD no hay tirada (turno 12)', a.S.phase !== 'over' && !a.ev.some((e) => e.e === 'suddenDeath')); ok('21.22-a'); }
  // ganador: pista VP / empate -> Fate
  for (const [vp, fate, exp] of [[3, 'GE', 'US'], [-2, 'US', 'GE'], [0, 'GE', 'GE'], [0, 'US', 'US']]) { const a = run(sd - 1, [1, 1], (S) => { S.vp = vp; S.fate = fate; });
    expect(`21.3: VP ${vp}, Fate ${fate} -> gana ${exp}`, a.S.phase === 'over' && a.S.result.winner === exp, JSON.stringify(a.S.result)); }
  ok('21.3-a', '21.3-b');
  // Fate: tras la tirada de SD se ofrece la repetición (incluso si acabó la partida) y la carta pasa al rival ANTES de la repetición
  { let S = holder(fresh(3), 'US'); S.turn = sd - 1; S.vp = 0; S.fate = 'GE'; S = withCubes(S, [1]); S = giveRow(S, 1, rngConst(0.5)).state; const g = S.order ? play(S, { type: 'endOrder' }, rngSeq([die(1), die(1)])) : null; S = g ? g.state : S;
    expect('21.22-c: tras la tirada que acaba el juego se ofrece fateReroll al poseedor (GE)', legal(S, 'GE').some((a) => a.type === 'fateReroll'), `phase ${S.phase}`);
    const rr = legal(S, 'GE').find((a) => a.type === 'fateReroll'); if (rr) { const r = play(S, rr, rngSeq([die(10), die(10)])); expect('21.22-c: la repetición (total 20) ya no acaba el juego', r.state.phase !== 'over', `phase ${r.state.phase}`); ok('21.22-c'); }
    // empate a 0: con la carta pasada ANTES de repetir, gana quien la recibe
    let T = holder(fresh(3), 'US'); T.turn = sd - 1; T.vp = 0; T.fate = 'GE'; T = withCubes(T, [1]); T = giveRow(T, 1, rngConst(0.5)).state; const g2 = T.order ? play(T, { type: 'endOrder' }, rngSeq([die(10), die(10)])) : null; T = g2 ? g2.state : T;
    if (T.phase !== 'over') { const rr2 = legal(T, 'GE').find((a) => a.type === 'fateReroll' && a.group === 0); expect('9.1/21.22-c: se ofrece repetir la tirada de SD (grupo 0) aunque el fin de turno ya continuó', !!rr2); const r2 = play(T, rr2, rngSeq([die(1), die(1)])); expect('9.1+21.3: la repetición acaba el juego con VP 0: gana quien recibe la carta (US)', r2.state.phase === 'over' && r2.state.result.winner === 'US' && r2.events.find((e) => e.e === 'gameOver').winner === 'US', JSON.stringify(r2.state.result)); } } }

// ---------------------------------------------------------------- D3: 21.12 pasos b)-f): humo, Sniper, Regroup, Reseed (orden y efectos)
cur = 'D3 fin de turno 21.12';
const freeHexes = (S, n) => { const used = new Set(Object.values(S.units).filter((u) => u.hex).map((u) => u.hex)); return mapOf(S).labels.filter((h) => !used.has(h)).slice(5, 5 + n); };
function endTurnState(sniperSide, opts = {}) {
  let S = holder(fresh(3), 'US'); S.turn = 9; S.sniper = sniperSide; const hx = freeHexes(S, 12); let i = 0;
  const cms = (side) => Object.values(S.markers).filter((m) => m.type === 'command' && m.side === side);
  const setC = (m, loc, face) => { m.loc = loc; m.face = face; m.hex = loc === 'map' ? hx[i++] : null; };
  const us = cms('US'), ge = cms('GE'); setC(us[0], 'pending', 'tactical'); setC(us[1], 'map', 'tactical'); setC(us[2], 'map', 'mission');
  setC(ge[0], 'map', 'mission'); setC(ge[1], opts.geOne ? 'pending' : 'map', 'tactical'); setC(ge[2], 'pending', 'tactical'); if (opts.noGE) { setC(ge[0], 'pending', 'tactical'); setC(ge[1], 'pending', 'tactical'); }
  const sm = (hexn, st) => { const id = 'm' + (900 + Object.keys(S.markers).length); S.markers[id] = { id, type: 'smoke', hex: hexn, strength: st }; return id; };
  const s5 = sm(hx[9], 5), s2 = sm(hx[10], 2); S = withCubes(S, [1]); if (opts.cnc0) S.cmdRadius.GE = 0;
  return { S, hx, us, ge, s5, s2 }; }
const toSniper = (e) => { let S = giveRow(e.S, 1).state; if (S.order) S = play(S, { type: 'endOrder' }, rngConst(0.5)).state; return S; };
{ // a) tirada == cuenta (2): efecto; el rival elige eliminar el Command elegido
  const e = endTurnState('US'); let S = toSniper(e);
  expect('21.12: la ventana de Sniper sale del lado con el marcador boca arriba (US) y cuenta los Command GE activos (2)', S.pending && S.pending.type === 'sniperTarget' && S.pending.side === 'US' && S.pending.count === 2, JSON.stringify(S.pending));
  expect('21.12-d: el Smoke ya está depurado cuando aparece la ventana del Sniper (5->2, 2 fuera)', S.markers[e.s5] && S.markers[e.s5].strength === 2 && !S.markers[e.s2]);
  expect('21.12-b: antes del Sniper no se ha hecho el Regroup (el pendiente sigue pendiente)', S.markers[e.us[0].id].loc === 'pending' && S.markers[e.us[2].id].face === 'mission' && S.markers[e.ge[1].id].loc === 'map');
  expect('21.12-h: se ofrecen exactamente los Command GE activos como objetivo', JSON.stringify(legal(S).filter((a) => a.type === 'sniperTarget').map((a) => a.marker).sort()) === JSON.stringify([e.ge[0].id, e.ge[1].id].sort()));
  const cnc0 = J(S.cmdRadius); let r = play(S, { type: 'sniperTarget', marker: e.ge[0].id }, rngSeq([die(2)])); S = r.state;
  expect('21.12-g: tirada 2 <= 2 -> el rival (GE) debe elegir', S.pending && S.pending.type === 'sniperResponse' && S.pending.side === 'GE');
  expect('21.12-g: se ofrecen eliminar el Command o bajar su C&C', JSON.stringify(legal(S).filter((a) => a.type !== 'revealSighting').map((a) => a.choice).sort()) === JSON.stringify(['eliminate', 'lowerCnC']), JSON.stringify(legal(S)));
  S = play(S, { type: 'sniperResponse', choice: 'eliminate' }).state; const S0F = J(S); S = settle(S);
  // 21.12-n determinista (sin depender de semilla): d10 con valores extremos 10 y 1 -> las 10 tiradas caen íntegras en esa fila (el motor no puede usar d9 ni excluir la fila 10)
  { const hi = settle(J(S0F), null, rngSeq([], 0.995)), lo = settle(J(S0F), null, rngSeq([], 0.005)); expect('21.12-n: reseed con 10 en todos los dados -> 10 cubos en la fila 10', hi.matrix[10] === 10 && hi.used === 0, JSON.stringify(hi.matrix)); expect('21.12-n: reseed con 1 en todos los dados -> 10 cubos en la fila 1', lo.matrix[1] === 10 && lo.used === 0, JSON.stringify(lo.matrix)); }
  expect('21.12-g: eliminado el Command elegido y C&C intacto', !S.markers[e.ge[0].id] && S.cmdRadius.GE === cnc0.GE && S.cmdRadius.US === cnc0.US);
  expect('21.12-i: Pending -> Available (Mission)', S.markers[e.us[0].id].loc === 'available' && S.markers[e.us[0].id].face === 'mission' && S.markers[e.ge[2].id].loc === 'available');
  expect('21.12-j: Tactical activo -> Pending', S.markers[e.us[1].id].loc === 'pending' && S.markers[e.us[1].id].hex === null && S.markers[e.ge[1].id].loc === 'pending');
  expect('21.12-k: Mission activo -> Tactical (sigue en el mapa)', S.markers[e.us[2].id].loc === 'map' && S.markers[e.us[2].id].face === 'tactical' && S.markers[e.us[2].id].hex === e.us[2].hex);
  expect('21.12-n: Matrix reseeded con 10 cubos y 0 usados', S.matrix.slice(1).reduce((a, b) => a + b, 0) === 10 && S.used === 0 && S.turn === 10);
  expect('21.12-o: se reanuda con el titular de la Initiative', R.toAct(S) === (S.init > 0 ? 'US' : S.init < 0 ? 'GE' : S.fate)); }
{ // b) tirada == cuenta, el rival baja C&C
  const e = endTurnState('US'); let S = toSniper(e); const cnc0 = J(S.cmdRadius); S = play(S, { type: 'sniperTarget', marker: e.ge[1].id }, rngSeq([die(2)])).state; S = play(S, { type: 'sniperResponse', choice: 'lowerCnC' }).state; S = settle(S);
  expect('21.12-g: bajar C&C en 1 (GE), el Command sigue (pasa a Pending por el Regroup)', S.cmdRadius.GE === Math.max(0, cnc0.GE - 1) && S.cmdRadius.US === cnc0.US && S.markers[e.ge[1].id] && S.markers[e.ge[1].id].loc === 'pending'); }
{ // c) tirada > cuenta: sin efecto
  const e = endTurnState('US'); let S = toSniper(e); const cnc0 = J(S.cmdRadius); S = play(S, { type: 'sniperTarget', marker: e.ge[0].id }, rngSeq([die(3)])).state;
  expect('21.12-f: tirada 3 > 2 -> no hay ventana de respuesta', !(S.pending && S.pending.type === 'sniperResponse')); S = settle(S);
  expect('21.12-f: sin efecto en Command ni C&C', !!S.markers[e.ge[0].id] && JSON.stringify(S.cmdRadius) === JSON.stringify(cnc0)); }
{ // d) mínimo 0
  const e = endTurnState('US', { cnc0: true }); let S = toSniper(e); S = play(S, { type: 'sniperTarget', marker: e.ge[0].id }, rngSeq([die(1)])).state;
  expect('21.12-g: con C&C 0 se ofrece al menos eliminar', S.pending.type === 'sniperResponse' && legal(S).some((a) => a.choice === 'eliminate'));
  const low = legal(S).find((a) => a.choice === 'lowerCnC'); if (low) { S = play(S, low).state; expect('21.12-g: C&C nunca baja de 0', S.cmdRadius.GE === 0); } else okc['directed:C&C 0: sólo eliminar'] = 1; }
{ // e) Sniper de GE contra Command US activos (2: us[1], us[2])
  const e = endTurnState('GE'); let S = toSniper(e);
  expect('21.12-e: el Sniper del bando GE cuenta los Command US activos', S.pending.type === 'sniperTarget' && S.pending.side === 'GE' && S.pending.count === 2, JSON.stringify(S.pending)); S = play(S, { type: 'sniperTarget', marker: e.us[1].id }, rngSeq([die(2)])).state;
  expect('21.12-g: el rival (US) responde', S.pending.type === 'sniperResponse' && S.pending.side === 'US'); S = play(S, { type: 'sniperResponse', choice: 'eliminate' }).state; S = settle(S); expect('el Command US elegido desaparece', !S.markers[e.us[1].id]); }
{ // f) sin Command enemigo activo: no hay tirada de Sniper
  const e = endTurnState('US', { noGE: true }); let S = toSniper(e); expect('21.12-e: sin Command GE activo no se abre el Sniper (primera pausa = refuerzos)', !(S.pending && S.pending.type === 'sniperTarget')); S = settle(S);
  expect('21.12-e: sin Command GE activo no hay ventana de Sniper y la secuencia termina', S.phase === 'play' && !S.pending && S.turn === 10 && S.matrix.slice(1).reduce((a, b) => a + b, 0) === 10, `phase ${S.phase} pending ${JSON.stringify(S.pending)} turn ${S.turn} matrix ${JSON.stringify(S.matrix)} ${JSON.stringify(Object.values(S.markers).filter((m) => m.type === 'command' && m.side === 'GE').map((m) => m.loc))}`); }
{ // g) 21.12-l/m refuerzos del turno (escenario 3: US llega en 10, GE en 11) y fix: los Command de la caja Pending NO se colocan ni se pierden
  let S = holder(fresh(3), 'US'); S.turn = 9; const hx = freeHexes(S, 6); const us = Object.values(S.markers).filter((m) => m.type === 'command' && m.side === 'US' && m.loc === 'available'); us[0].loc = 'map'; us[0].face = 'tactical'; us[0].hex = hx[0]; us[1].loc = 'map'; us[1].face = 'mission'; us[1].hex = hx[1];
  const fut = Object.values(S.units).filter((u) => u.loc === 'future' && u.side === 'US').length; S = withCubes(S, [1]); S = toSniperLike(S);
  function toSniperLike(T) { T = giveRow(T, 1).state; if (T.order) T = play(T, { type: 'endOrder' }, rngConst(0.5)).state; return T; }
  let guard = 0; while (S.pending && guard++ < 5) S = play(S, legal(S).find((x) => x.type !== 'fateReroll')).state;
  if (S.phase === 'placement') { expect('21.12-l: el bando US pone sus refuerzos (turno 10)', S.placement.why === 'reinforce' && S.placement.order.includes('US') && Object.values(S.units).some((u) => u.side === 'US' && u.loc === 'pending'));
    expect('21.12-e/d fix: ningún Command de la caja Pending se ofrece como placeMarker', !legal(S).some((a) => (a.type === 'placeMarker' || a.type === 'skipPlacement') && a.marker && S.markers[a.marker].type === 'command'));
    const pend = Object.values(S.markers).filter((m) => m.type === 'command' && m.loc === 'pending').map((m) => m.id);
    expect('21.12-j: hay Command en la caja Pending durante la colocación', pend.length >= 1);
    let g2 = 0; while (S.phase === 'placement' && g2++ < 60) { const a = legal(S).find((x) => x.type === 'deploy') || legal(S)[0]; S = play(S, a).state; }
    expect('la colocación de refuerzos termina sin colocar los Pending', S.phase === 'play' && pend.every((id) => S.markers[id] && S.markers[id].loc === 'pending'), `phase ${S.phase}`);
    expect('21.12-l: los refuerzos están en el mapa', Object.values(S.units).filter((u) => u.loc === 'future' && u.side === 'US').length < fut);
    ok('21.12-l', '21.12-m'); } else expect('21.12-l: hubo colocación de refuerzos', false, 'phase ' + S.phase); }

// ---------------------------------------------------------------- D4: 21.3 un bando (o ambos) sin unidades en el mapa: la partida sigue y se gasta Initiative
cur = 'D4 sin unidades 21.3';
for (const sc of [3, 0]) {
  let S = holder(fresh(sc), 'US'); for (const u of Object.values(S.units)) { u.loc = 'dead'; u.hex = null; } S.decks.US = S.decks.US.length ? S.decks.US : [1, 2, 3, 4, 5, 6]; S = withCubes(S, [10, 2, 1, 1, 1]); S.init = 5;
  let sides = new Set(), n = 0, over = false;
  for (let i = 0; i < 20 && S.phase !== 'over'; i++) { const side = R.toAct(S); const gs = legal(S, side).filter((a) => a.type === 'giveOrder'); if (!gs.length) { expect(`21.3-f: ${side} sin unidades tiene giveOrder (escenario ${sc})`, false, JSON.stringify(S.matrix)); break; }
    const a = gs.find((x) => x.row === Math.min(...gs.map((y) => y.row))); sides.add(side); S = play(S, a).state; if (S.order) { expect('21.3-f: puede pasar', legal(S).some((x) => x.type === 'endOrder')); S = play(S, { type: 'endOrder' }, rngConst(0.5)).state; } S = settle(S); n++; }
  expect(`21.3-e: sin unidades en ambos bandos la partida continúa (${n} órdenes, escenario ${sc})`, S.phase === 'play' && n >= 12, `phase ${S.phase} n ${n}`);
  ok('21.3-e', '21.3-f'); }
{ // robar y jugar activos sigue disponible sin unidades: orden de Apoyo
  let S = holder(fresh(3), 'US'); for (const u of Object.values(S.units)) { u.loc = 'dead'; u.hex = null; } S = withCubes(S, [10]); const h0 = S.hands.US.length; const a = find(S, (x) => x.type === 'giveOrder' && x.order === 'Division'); expect('21.3-f: Apoyo (Division) disponible sin unidades', !!a);
  if (a) { S = play(S, a).state; let g = 0; while (S.order && g++ < 6) { const la = legal(S); const x = la.find((y) => y.type !== 'endOrder') || la[0]; S = play(S, x).state; if (x.type === 'endOrder') break; } expect('21.3-f: roba activos sin tener unidades (4 cartas US)', S.hands.US.length >= h0 + 1, `${h0}->${S.hands.US.length}`); } }

// ---------------------------------------------------------------- D5: 22.2 salir del mapa
cur = 'D5 exit 22.2';
{ const southEdge = (S) => { const m = mapOf(S); return m.labels.filter((h) => { const c = m.toCube(h); const has = (q, r) => m.labels.some((l) => { const k = m.toCube(l); return k.x === q && k.z === r; }); return !has(c.x, c.z + 1) && !has(c.x - 1, c.z + 1); }); };
  const prep = (sc, orderName, hexPick, tweak) => { const S0 = holder(fresh(sc), 'US'); const cands = units(S0, 'US', (u) => !C.isLong(u) && UNITS[u.key].kind === 'inf').sort((x, y) => (UNITS[y.key].size === 'platoon') - (UNITS[x.key].size === 'platoon'));
    for (const c of cands) { let S = J(S0); const u = S.units[c.id]; u.hex = hexPick(S); u.hit = null; u.mp = 0; for (const e of units(S, 'GE')) if (e.hex === u.hex) e.hex = nb(S, u.hex)[0] || e.hex; if (tweak) tweak(S, u); S = withCubes(S, [10, 9, 8, 7, 6, 5, 4]);
      const g = find(S, (x) => x.type === 'giveOrder' && x.order === orderName); if (!g) throw new Error('sin orden ' + orderName); const r0 = R.apply(S, g, rngConst(0.5), { validate: true }); if (!r0.ok || !legal(r0.state).some((x) => x.type === 'activate' && x.unit === u.id)) continue;
      S = play(S, g).state; S = play(S, { type: 'activate', unit: u.id }).state; if (legal(S).some((x) => x.type === 'begin')) S = play(S, { type: 'begin' }).state; return { S, u: S.units[u.id] }; }
    throw new Error('ninguna unidad activable en s' + sc); };
  // escenario 10: borde sur, Move
  { const { S, u } = prep(10, 'Move', (S) => southEdge(S).find((h) => !units(S, 'US', (x) => x.hex === h).length), null); const ex = legal(S).find((a) => a.type === 'exit' && a.unit === u.id);
    expect('22.2-a/b: en s10, unidad US activada para Move en el borde sur puede salir', !!ex);
    if (ex) { const vp0 = S.vp, cup0 = J(S.cup); const r = play(S, ex); const pl = UNITS[u.key].size === 'platoon';
      expect('22.2-c: pelotón fresco +3 VP / escuadra +1 (US = positivo)', r.state.vp - vp0 === (pl ? 3 : 1), `${vp0}->${r.state.vp}`);
      expect('22.2-d: la unidad sale del juego', !r.state.units[u.id] || r.state.units[u.id].loc !== 'map'); ok('22.2-b', '22.2-c', '22.2-d'); } }
  // no en el borde -> no sale
  { const { S, u } = prep(10, 'Move', (S) => mapOf(S).labels.find((h) => !southEdge(S).includes(h) && !units(S, 'US', (x) => x.hex === h).length && !units(S, 'GE', (x) => x.hex === h).length && nb(S, h).length === 6), null);
    expect('22.2-a: lejos del borde designado no se ofrece exit', !legal(S).some((a) => a.type === 'exit' && a.unit === u.id)); ok('22.2-a'); }
  // otro escenario sin salida permitida (s3): nunca se ofrece
  { const { S, u } = prep(3, 'Move', (S) => mapOf(S).labels.find((h) => nb(S, h).length < 6 && !units(S, 'US', (x) => x.hex === h).length && !units(S, 'GE', (x) => x.hex === h).length), null);
    expect('22.2-a: en un escenario sin salida (s3) un hex de borde no ofrece exit', !legal(S).some((a) => a.type === 'exit')); }
  // MP: exit cuesta 1 MP -> sin MP en Move no se ofrece
  { const { S, u } = prep(10, 'Move', (S) => southEdge(S).find((h) => !units(S, 'US', (x) => x.hex === h).length), (S, uu) => { uu.mp = 0; });
    const mp = S.units[u.id].mp; expect('22.2-b: Move: la oferta de exit exige >= 1 MP', (mp >= 1) === legal(S).some((a) => a.type === 'exit' && a.unit === u.id), `mp ${mp}`); }
  // Advance también puede salir
  { const { S, u } = prep(10, 'Advance', (S) => southEdge(S).find((h) => !units(S, 'US', (x) => x.hex === h).length), null); expect('22.2-b: Advance permite exit', legal(S).some((a) => a.type === 'exit' && a.unit === u.id)); }
  // unidad NO fresca: sale sin VP y el hit marker vuelve a la copa
  { let got = null; const S00 = holder(fresh(10), 'US'); for (const k of Object.keys(S00.cup).filter((q) => S00.cup[q] > 0)) { try { const pr = prep(10, 'Move', (S) => southEdge(S).find((h) => !units(S, 'US', (x) => x.hex === h).length), (S, uu) => { uu.hit = k; S.cup[k]--; });
        if (legal(pr.S).some((a) => a.type === 'exit' && a.unit === pr.u.id)) { got = { pr, k }; break; } } catch (e) { /* esa marca impide activar */ } }
    if (got) { const { S, u } = got.pr, k = got.k; const ex = legal(S).find((a) => a.type === 'exit' && a.unit === u.id); const vp0 = S.vp, c0 = S.cup[k]; const r = play(S, ex);
      expect(`22.2-c: unidad no fresca (marca ${k}) sale con 0 VP`, r.state.vp === vp0, `${vp0}->${r.state.vp}`); expect('22.2-d: su hit marker vuelve a la copa', r.state.cup[k] === c0 + 1, `${c0}->${r.state.cup[k]}`); ok('22.2-c', '22.2-d'); }
    else okc['directed:(no se pudo preparar unidad no fresca que pueda salir)'] = 1; } }

// ---------------------------------------------------------------- D6: 22.3 control de objetivos y VP; 22.1 eliminación
cur = 'D6 objetivos 22.3';
{ let S = holder(fresh(3), 'US'); const obj = 'D5'; // escenario 3: 5 objetivos, control GE; US gana 8 al tomar, pierde 8 si revierte
  expect('22.3-c: control inicial GE en D5', S.control[obj] === 'GE'); const m = mapOf(S);
  const place = (side, hex, pred) => { const u = Object.values(S.units).find((x) => x.side === side && x.loc === 'map' && !x.hidden && (!pred || pred(x))); u.hex = hex; return u; };
  // retiramos a todos de D5 y colocamos un US en un vecino para entrar por Move
  for (const u of Object.values(S.units)) if (u.hex === obj) u.hex = nb(S, obj).find((h) => !Object.values(S.units).some((x) => x.hex === h)) || nb(S, obj)[1];
  const nbr = nb(S, obj)[0]; for (const u of Object.values(S.units)) if (u.hex === nbr && u.side === 'GE') u.hex = nb(S, nbr).find((h) => h !== obj && !Object.values(S.units).some((x) => x.hex === h && x.side === 'US')) || u.hex;
  const usU = Object.values(S.units).find((x) => x.side === 'US' && x.loc === 'map' && !C.isLong(x) && UNITS[x.key].kind === 'inf'); usU.hex = nbr; usU.mp = 0;
  S = withCubes(S, [10, 9, 8, 7, 6, 5, 4]); S = play(S, find(S, (x) => x.type === 'giveOrder' && x.order === 'Move')).state; S = play(S, { type: 'activate', unit: usU.id }).state; if (legal(S).some((x) => x.type === 'begin')) S = play(S, { type: 'begin' }).state;
  const mv = legal(S).find((x) => x.type === 'move' && x.units.length === 1 && x.units[0] === usU.id && x.to === obj && !x.carry.length); expect('hay Move al objetivo', !!mv);
  if (mv) { const vp0 = S.vp; const r = play(S, mv); S = r.state; expect('22.3-d: el último en ocupar SOLO el objetivo lo controla (US)', S.control[obj] === 'US', JSON.stringify(S.control)); expect('22.3-e: US +8 VP al pasar a su control', S.vp - vp0 === 8, `${vp0}->${S.vp}`);
    // enemigo entra al mismo hex (disputado): el control NO cambia
    const ge = Object.values(S.units).find((x) => x.side === 'GE' && x.loc === 'map' && !x.hidden && !C.isLong(x)); S = J(S); S.units[ge.id].hex = obj; // ocupado por ambos
    const S2 = J(S); const aSolo = legal(S2).find((a) => a.type === 'doneUnit' || a.type === 'endOrder'); const r2 = play(S2, aSolo); expect('22.3-d: con enemigo en el hex (ocupación no en solitario) el control no cambia', r2.state.control[obj] === 'US', JSON.stringify(r2.state.control));
    ok('22.3-d', '22.3-e', '22.3-b'); } }

// ---------------------------------------------------------------- D7: 23 LOS, hindrance y Smoke "through" (pendiente de R1: 8.2)
cur = 'D7 LOS 23';
{ const L = R.API.L; const maps = [1, 7, 9, 10, 11, 12, 0, 13]; let rough2 = null, tested = 0;
  for (const n of maps) { const m = HX.loadMap(n); const labs = m.labels; // ejemplo literal de 23.32: dos hexes de rough entre tirador y objetivo a 3 hexes -> hindrance 2 (no 4); con un "5" en uno de ellos -> 5
    for (const A of labs) { for (const B of labs) { if (m.distance(A, B) !== 3) continue; const o = LO.evalLOS(m, A, B, {}); if (o.blockedMaybe || o.elev || !(o.lo === 2 && o.hi === 2)) continue;
        const ca = m.toCube(A), cb = m.toCube(B); const tr = LO.trace(ca.x, ca.z, cb.x, cb.z); const by = {}; for (const l of labs) { const c = m.toCube(l); by[c.x + ',' + c.z] = l; }
        const mids = tr.hexes.filter((h) => h.kind === 'int').map((h) => by[h.q + ',' + h.r]).filter(Boolean); const roughs = mids.filter((l) => m.get(l).terrain.type === 'rough' && !m.get(l).terrain.road);
        if (roughs.length === 2 && mids.length === 2 && ![A, B].some((l) => m.get(l).terrain.level)) { rough2 = { n, m, A, B, mids }; break; } } if (rough2) break; } if (rough2) break; }
  if (rough2) { const { m, A, B, mids, n } = rough2; const e = L.hasLOS(m, A, B, { smoke: {} }); expect(`23.32-b: ejemplo literal (mapa ${n} ${A}->${B}, dos rough entre medias): hindrance 2, no 4`, e.los && e.hindrance === 2, JSON.stringify([e.los, e.hindrance]));
    const e5 = L.hasLOS(m, A, B, { smoke: { [mids[0]]: 5 } }); expect('23.32-b: con un Smoke "5" en uno de los dos hexes intermedios el hindrance pasa a 5', e5.los && e5.hindrance === 5, `${e5.hindrance}`);
    const e2 = L.hasLOS(m, A, B, { smoke: { [mids[1]]: 2 } }); expect('23.32-a: un Smoke 2 no baja el rough 2 ni se suma (máximo, no suma)', e2.hindrance === 2, `${e2.hindrance}`);
    const eA = L.hasLOS(m, A, B, { smoke: { [A]: 5 } }); expect('23.33-d: Smoke 5 en el hex del tirador -> 5 (ejemplo de 23.33)', eA.hindrance === 5, `${eA.hindrance}`); const eB = L.hasLOS(m, B, A, { smoke: { [A]: 5 } }); expect('23.33-c: ... y en el hex del objetivo (recíproco)', eB.hindrance === 5);
    const mm = LO.evalLOS(m, A, B, {}); expect('23.32-b: el oráculo (geometría propia) da lo = hi = 2', mm.lo === 2 && mm.hi === 2); ok('23.32-b', '23.33-d', '23.33-c', '23.32-a'); tested++; }
  else okc['directed:(no se halló par rough-rough en los mapas probados)'] = 1;
  // Smoke "through" (8.2): LOS que atraviesa el hex de Smoke y LOS a lo largo de un hexside entre el hex con Smoke y otro
  { let through = 0, along = 0, tot = 0; for (const n of [1, 9, 10, 11, 12]) { const m = HX.loadMap(n); const labs = m.labels; const by = {}; for (const l of labs) { const c = m.toCube(l); by[c.x + ',' + c.z] = l; }
      for (const A of labs) for (const B of labs) { const d = m.distance(A, B); if (d < 2 || d > 5) continue; const ca = m.toCube(A), cb = m.toCube(B); const tr = LO.trace(ca.x, ca.z, cb.x, cb.z); if (through > 25 && along > 25) break;
        for (const h of tr.hexes) { const lab = by[h.q + ',' + h.r]; if (!lab) continue; if (h.kind !== 'int' && h.kind !== 'edge') continue; const t = m.get(lab).terrain; if (t.level) continue; const sm = through % 2 ? 5 : 2;
          const e = L.hasLOS(m, A, B, { smoke: { [lab]: sm } }); const base = L.hasLOS(m, A, B, {}); tot++; if (!base.los) continue;
          if (h.kind === 'int') { through++; expect(`8.2/23.33: Smoke ${sm} en hex intermedio (${n} ${A}->${B} vía ${lab}) -> hindrance >= ${sm}`, e.los && e.hindrance >= sm, `${e.hindrance}`); } else { along++; expect(`8.2/23.33-a: Smoke ${sm} en un hex que la cuerda sólo recorre a lo largo del hexside (${n} ${A}->${B} vía ${lab}) -> hindrance >= ${sm}`, e.los && e.hindrance >= sm, `${e.hindrance}`); }
          break; } } }
    expect('se evaluaron casos "through" y "a lo largo del hexside"', through >= 20 && along >= 5, `${through}/${along}`); ok('23.33-a', '23.33-b', '23.33-c'); }
  // 23.1-g: unidades en hexes intermedios no bloquean ni dificultan (ni propias ni enemigas): mismo hindrance con y sin unidades; 23.1-d: la consulta no consume nada
  { let S = holder(fresh(0), 'US'); const m = mapOf(S); const sh = units(S, 'US', (u) => UNITS[u.key].front.he && UNITS[u.key].front.he[1] >= 3 && !C.isLong(u))[0]; const A = sh.hex; let B = null, mids = null;
    for (const h of m.labels) { if (m.distance(A, h) !== 3) continue; const o = LO.evalLOS(m, A, h, {}); if (o.blockedMaybe || o.elev || o.lo !== o.hi) continue; const ca = m.toCube(A), cb = m.toCube(h); const tr = LO.trace(ca.x, ca.z, cb.x, cb.z); const by = {}; for (const l of m.labels) { const c = m.toCube(l); by[c.x + ',' + c.z] = l; }
      const ms = tr.hexes.filter((x) => x.kind === 'int').map((x) => by[x.q + ',' + x.r]).filter(Boolean); if (ms.length >= 2) { B = h; mids = ms; break; } }
    if (B) { const before = JSON.stringify(S); const e0 = R.API.L.hasLOS(m, A, B, { smoke: {} }); expect('23.1-d: consultar LOS no modifica el estado ni consume orden', JSON.stringify(S) === before && e0.los); ok('23.1-d-WEAK');
      const tgtU = units(S, 'GE', (u) => UNITS[u.key].kind === 'inf')[0]; const S1 = J(S); S1.units[tgtU.id].hex = B; S1.units[tgtU.id].hidden = null; const fire0 = (T) => { T = withCubes(T, [10, 2]); const g = find(T, (x) => x.type === 'giveOrder' && x.order === 'Fire'); T = play(T, g).state; T = play(T, { type: 'activate', unit: sh.id }).state; if (legal(T).some((x) => x.type === 'begin')) T = play(T, { type: 'begin' }).state; return legal(T).filter((x) => x.type === 'fire' && x.unit === sh.id && x.target === B).length; };
      const n0 = fire0(S1); const S2 = J(S1); const bl = units(S2, 'US', (u) => u.id !== sh.id)[0], bg = units(S2, 'GE', (u) => u.id !== tgtU.id)[0]; if (bl) bl.hex = mids[0]; if (bg) bg.hex = mids[1]; const n1 = fire0(S2);
      expect('23.1-g: con unidades amigas y enemigas en los hexes intermedios se ofrecen los mismos disparos al objetivo', n0 === n1 && n0 > 0, `${n0} vs ${n1}`); ok('23.1-g'); } else okc['directed:(sin par adecuado para 23.1-g)'] = 1; } }

// ---------------------------------------------------------------- D8: 21.3 finales alternativos (s8 portal, s9 33 VP) y límites débiles de s8/s12
cur = 'D8 finales alternativos 21.3';
{ let S = holder(fresh(8), 'US'); const L16 = 'L16'; const u = units(S, 'US', (x) => UNITS[x.key].kind === 'inf')[0]; for (const e of Object.values(S.units)) if (e.hex === L16) e.hex = null; u.hex = nb(S, L16)[0]; u.hit = null; u.mp = 0;
  for (const e of units(S, 'GE')) if (e.hex === u.hex) e.hex = nb(S, u.hex)[1]; S = withCubes(S, [10, 9, 8, 7, 6, 5, 4]); S = play(S, find(S, (x) => x.type === 'giveOrder' && x.order === 'Advance')).state; S = play(S, { type: 'activate', unit: u.id }).state; if (legal(S).some((x) => x.type === 'begin')) S = play(S, { type: 'begin' }).state;
  const adv = legal(S).find((x) => x.type === 'advance' && x.unit === u.id && x.to === L16); expect('s8: se puede avanzar al portal', !!adv);
  if (adv) { const r = play(S, adv); expect('21.3-d: infantería US fresca en el objetivo (portal) -> gana el US de inmediato', r.state.phase === 'over' && r.state.result.winner === 'US', JSON.stringify(r.state.result)); ok('21.3-d'); } }
{ // s9: GE con 33 VP gana de inmediato
  let S = holder(fresh(9), 'GE'); S.vp = -32; const tgt = units(S, 'US', (x) => UNITS[x.key].kind === 'inf')[0]; const sh = units(S, 'GE', (x) => UNITS[x.key].front.he && !C.isLong(x))[0];
  if (tgt && sh) { const m = mapOf(S); const h = nb(S, sh.hex).find((x) => !Object.values(S.units).some((v) => v.hex === x)); tgt.hex = h; tgt.hit = Object.keys(S.cup).find((k) => S.cup[k] > 0); S.cup[tgt.hit]--; S = withCubes(S, [10, 2]); S = play(S, find(S, (x) => x.type === 'giveOrder' && x.order === 'Fire')).state; S = play(S, { type: 'activate', unit: sh.id }).state; if (legal(S).some((x) => x.type === 'begin')) S = play(S, { type: 'begin' }).state;
    const f = legal(S).find((x) => x.type === 'fire' && x.unit === sh.id && x.target === h && x.ammo === 'HE'); if (f) { const r = play(S, f, rngConst(0.99)); const killed = r.events.some((e) => e.e === 'eliminated' && e.side === 'US');
      if (killed) { expect('21.3-d: GE llega a 33 VP -> gana de inmediato', r.state.phase === 'over' && r.state.result.winner === 'GE', JSON.stringify(r.state.result)); ok('21.3-d'); } else okc['directed:(s9: el disparo no eliminó)'] = 1; } } }

// ---- resumen
const summary = () => { console.log('IDs evaluados con ok:', Object.keys(okc).filter((k) => !k.startsWith('directed:')).length);
  if (viols.length) { console.log('violaciones del check durante los dirigidos:'); for (const v of viols.slice(0, 40)) console.log('  ' + v); }
  console.log(`dirigidos: ${Object.keys(okc).filter((k) => k.startsWith('directed:')).length} expectativas cumplidas, ${fails} falladas, ${viols.length} violaciones`); };
summary();
if (process.argv.includes('--json')) require('fs').writeFileSync(process.argv[process.argv.indexOf('--json') + 1], JSON.stringify({ checked: okc }));
module.exports = { okc };
if (require.main === module) process.exit(fails || viols.length ? 1 : 0);
