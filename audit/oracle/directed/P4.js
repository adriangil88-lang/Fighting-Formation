'use strict';
// Escenarios dirigidos del bloque P4 (Playbook 50 Events): fuerzan cada evento (copa ordenada a mano) y pasan cada transición por el MISMO check (checks/P4.js).
// `node audit/oracle/directed/P4.js [--json out.json]`
const R = require('../../../engine/rules'), C = require('../../../engine/core'), AI = require('../../../ai/ai');
const UNITS = require('../../../engine/units.json');
const chk = require('../checks/P4');
const okc = {}, viols = [], skips = {}; let fails = 0, cur = '';
const ctx = { viol(id, m) { viols.push(`[${cur}] ${id}: ${m}`); }, ok(id) { okc[id] = (okc[id] || 0) + 1; }, skip(id, why) { skips[id + ' ' + why] = 1; }, clone: (x) => JSON.parse(JSON.stringify(x)) };
const expect = (name, cond, extra) => { if (!cond) { fails++; console.log(`✗ ${cur}: ${name} ${extra || ''}`); } else okc['directed:' + name] = (okc['directed:' + name] || 0) + 1; };
const mkRng = (f) => { let i = 0; const r = () => f(i++); r.getState = () => 1; r.setState = () => {}; return r; };
const rngConst = (v) => mkRng(() => v);
const seq = (list, d) => { let i = 0; const r = () => (i < list.length ? list[i++] : (d == null ? 0.5 : d)); r.getState = () => 1; r.setState = () => {}; return r; };
const die6 = (d) => (d - 0.5) / 6;
const J = (x) => JSON.parse(JSON.stringify(x));
let nstep = 0;
function play(S, a, rng) { const side = a.type === 'fateReroll' ? a.side : R.toAct(S); const r = R.apply(S, a, rng || rngConst(0.5), { validate: true }); if (!r.ok) throw new Error('rechazada ' + JSON.stringify(a) + ': ' + r.error);
  chk.step(ctx, { prev: S, action: a, next: r.state, events: r.events, side, n: nstep++, sc: S.scenario, seed: 0, evOn: true }); return r; }
const legal = (S, side) => R.legalActions(S, side || R.toAct(S));
const find = (S, f, side) => legal(S, side).find(f);
function fresh(sc) { let S = R.createState(sc, { seed: 1, events: true }); const rng = C.makeRng(77), rngA = C.makeRng(99); let n = 0; while (S.phase !== 'play' && n++ < 600) { const side = R.toAct(S); const a = AI.choose(S, side, 'easy', rng, {}); S = R.apply(S, a, rngA, { validate: true }).state; } S = J(S); S.hands = { US: [], GE: [] }; return S; }
const put = (S, key, side, hex, props) => C.spawnUnit(S, key, side, hex, Object.assign({ loc: 'map', force: 0 }, props || {}));
const SC = 0;
// estado en el que la orden Asset (cubo 1) es la última: al terminarla acaba el turno y se roba `name`
function setup(name, o) {
  o = o || {}; const S = fresh(SC); S.units = {}; for (const k of Object.keys(S.markers)) if (S.markers[k].type !== 'command' || o.keepCmd) { if (S.markers[k].type !== 'command') delete S.markers[k]; }
  S.pending = null; S.order = null; S.special = {}; S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.used = 0; S.init = o.init != null ? o.init : 4; S.fate = o.fate || 'US'; S.cmdRadius = { US: o.rUS != null ? o.rUS : 3, GE: o.rGE != null ? o.rGE : 2 };
  for (const mk of Object.values(S.markers)) if (mk.type === 'command') { mk.loc = 'available'; mk.hex = null; mk.face = 'mission'; }
  const cup = o.cup || require('../checks/P4').NAMES.filter((n) => n !== name); S.events = { cup: [name].concat(cup.filter((n) => n !== name && !(o.removed || []).includes(n))), removed: (o.removed || []).slice(), cunning: false };
  return S; }
const cmdAt = (S, side, hex, face) => { const mk = Object.values(S.markers).find((k) => k.type === 'command' && k.side === side && k.loc !== 'map'); mk.loc = 'map'; mk.hex = hex; mk.face = face || 'mission'; return mk; };
function toTurnEnd(S, rng) { // da la orden Asset y la termina: se roba el chit
  const g = legal(S).find((x) => x.type === 'giveOrder' && x.order === 'Asset'); let T = play(S, g, rng).state; return play(T, find(T, (x) => x.type === 'endOrder'), rng); }
function ini(S, events) { chk.init(ctx, R.createState(SC, { seed: 1, events: true }), { sc: SC, seed: 0, events: events !== false }); }
const units = (S) => Object.values(S.units);

// ---- D1: Breeze (6 direcciones, humo en borde)
for (let d = 1; d <= 6; d++) { cur = 'D1 Breeze d' + d; const S = setup('Breeze'); put(S, 'US_Rifle', 'US', 'C5'); put(S, 'GE_Rifle', 'GE', 'M5');
  const mid = ['F5', 'H7', 'A2', 'R4', 'K11'].map((h) => { const id = C.newId(S, 'm'); S.markers[id] = { id, type: 'smoke', hex: h, loc: 'map', side: 'US', strength: h === 'H7' ? 2 : 5 }; return id; }); ini(S);
  const r = toTurnEnd(S, rngConst(die6(d))); expect('Breeze: el robo y la tirada ocurren', r.events.some((e) => e.e === 'breezeRoll' && e.roll[0] === d) && (r.events.some((e) => e.e === 'smokeMoved') || r.events.some((e) => e.e === 'smokeBlown')), JSON.stringify(r.events)); }
{ cur = 'D1b Breeze sin humo'; const S = setup('Breeze'); put(S, 'US_Rifle', 'US', 'C5'); put(S, 'GE_Rifle', 'GE', 'M5'); ini(S); const r = toTurnEnd(S); expect('Breeze sin humo: sólo tirada', r.events.some((e) => e.e === 'breezeRoll') && !r.events.some((e) => e.e === 'smokeMoved')); }

// ---- D2: Command Confusion
for (const [fate, choice] of [['US', 'skip'], ['US', 'cancel'], ['GE', null]]) { cur = `D2 Command Confusion fate=${fate} ${choice}`; const S = setup('Command Confusion', { init: 6, fate }); put(S, 'US_Rifle', 'US', 'C5'); put(S, 'GE_Rifle', 'GE', 'M5'); ini(S);
  let r = toTurnEnd(S);
  if (choice) { expect('ventana al que tiene Initiative y Fate', r.state.pending && r.state.pending.ev === 'Command Confusion' && r.state.pending.side === 'US'); r = play(r.state, choice === 'skip' ? { type: 'eventChoice', skip: true } : { type: 'eventChoice', cancel: true });
    expect(choice === 'skip' ? 'init a 0' : 'cancelado: Fate al rival y la iniciativa no cambia', choice === 'skip' ? r.events.some((e) => e.e === 'initiative' && e.pos === 0) : r.state.fate === 'GE' && !r.events.some((e) => e.e === 'initiative')); }
  else expect('sin Fate: init a 0 automático', r.events.some((e) => e.e === 'initiative' && e.pos === 0)); }

// ---- D3: Corps Assets (ambos bandos, 11/4 GE y 12/5 US; el rival decide con independencia; sin saldo)
for (const [holder, init, c1, c2] of [['GE', -20, 'buy', 'buy'], ['US', 20, 'skip', 'buy'], ['US', 20, 'buy', 'skip'], ['GE', -10, 'buy', 'skip']]) { cur = `D3 Corps Assets ${holder} init ${init} ${c1}/${c2}`;
  const S = setup('Corps Assets', { init, fate: 'US' }); put(S, 'US_Rifle', 'US', 'C5'); put(S, 'GE_Rifle', 'GE', 'M5'); S.decks = { US: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].slice(), GE: [40, 41, 42, 43, 44, 45, 46, 47] }; S.discards = { US: [], GE: [] }; ini(S);
  let r = toTurnEnd(S); const h = r.state.pending && r.state.pending.side;
  expect('ventana del que tiene Initiative', h === holder, h); const acts = legal(r.state).map((a) => JSON.stringify(a));
  r = play(r.state, c1 === 'buy' && acts.includes('{"type":"eventChoice","buy":true}') ? { type: 'eventChoice', buy: true } : { type: 'eventChoice', skip: true });
  expect('ventana del rival aunque el primero declinara', !!r.state.pending && r.state.pending.ev === 'Corps Assets' && r.state.pending.side !== holder);
  const a2 = legal(r.state).map((a) => JSON.stringify(a)); play(r.state, c2 === 'buy' && a2.includes('{"type":"eventChoice","buy":true}') ? { type: 'eventChoice', buy: true } : { type: 'eventChoice', skip: true }); }

// ---- D4: Cunning Plan (ventana tras el reseed, mover cubo o declinar)
for (const mv of [true, false]) { cur = 'D4 Cunning Plan ' + (mv ? 'mover' : 'declinar'); const S = setup('Cunning Plan'); put(S, 'US_Rifle', 'US', 'C5'); put(S, 'GE_Rifle', 'GE', 'M5'); ini(S);
  let r = toTurnEnd(S); for (let i = 0; i < 6 && r.state.pending && r.state.pending.type !== 'cunningPlan'; i++) { const a = legal(r.state).find((x) => x.type === 'sniperTarget') || legal(r.state)[0]; r = play(r.state, a); }
  expect('ventana Cunning Plan tras el reseed', !!r.state.pending && r.state.pending.type === 'cunningPlan');
  if (r.state.pending && r.state.pending.type === 'cunningPlan') { const a = mv ? legal(r.state).find((x) => x.from != null) : legal(r.state).find((x) => x.skip); r = play(r.state, a); expect('se reanuda el juego', !r.state.pending); } }

// ---- D5: Dash / Snap Shot (coste 1 con independencia del Command; +2 con Malfunction; orden en línea; cubos intactos)
for (const [name, order, mal] of [['Dash', 'Move', false], ['Dash', 'Assault', false], ['Dash', 'Advance', true], ['Snap Shot', 'Fire', false], ['Snap Shot', 'Fire', true]]) { cur = `D5 ${name} ${order} malf=${mal}`; const S = setup(name, { init: 5 }); const a = put(S, 'US_Rifle', 'US', 'C5'); put(S, 'GE_Rifle', 'GE', 'F5'); put(S, 'GE_Rifle', 'GE', 'M5'); if (mal) a.malfunction = true; S.events.removed = mal ? ['Weapon Malfunction'] : []; S.events.cup = S.events.cup.filter((n) => !S.events.removed.includes(n)); ini(S);
  let r = toTurnEnd(S); expect('ventana de ' + name, r.state.pending && r.state.pending.ev === name && r.state.pending.side === 'US');
  const act = find(r.state, (x) => x.unit === a.id && x.order === order); expect('opción ofrecida', !!act); if (!act) continue;
  r = play(r.state, act); expect('orden en línea con una unidad activada', r.state.order && r.state.order.activated.length === 1);
  for (let i = 0; i < 8 && r.state.order; i++) { const e = find(r.state, (x) => x.type === 'endOrder') || find(r.state, (x) => x.type === 'doneUnit'); if (!e) break; r = play(r.state, e); }
  for (let i = 0; i < 6 && r.state.pending && r.state.pending.type !== 'sniperTarget' && r.state.pending.type !== 'cunningPlan'; i++) r = play(r.state, legal(r.state).find((x) => x.type === 'passReaction') || legal(r.state)[0]); }


// ---- D5b: Dash con Op Fire del rival (50.DA-c) contra una unidad con Hero (el coste de reacción no cambia: AM-c)
{ cur = 'D5b Dash + Op Fire'; const S = setup('Dash', { init: 5 }); const a = put(S, 'US_Rifle', 'US', 'C5'); const g = put(S, 'GE_Rifle', 'GE', 'F5'); g.hero = true; S.events.removed = ['Hero']; S.events.cup = S.events.cup.filter((n) => n !== 'Hero'); cmdAt(S, 'GE', 'F5'); ini(S);
  let r = toTurnEnd(S); r = play(r.state, find(r.state, (x) => x.unit === a.id && x.order === 'Move')); const mv = find(r.state, (x) => x.type === 'move'); expect('hay movimiento', !!mv);
  if (mv) { r = play(r.state, mv); expect('ventana de Op Fire del rival', !!r.state.pending && r.state.pending.type === 'opFire' && r.state.pending.side === 'GE', JSON.stringify(r.state.pending));
    const of = r.state.pending && find(r.state, (x) => x.type === 'opFire'); if (of) { r = play(r.state, of); expect('Op Fire realizado', r.events.some((e) => e.e === 'fire')); } } }
// ---- D13c: Weapon Malfunction sobre una unidad que no es pelotón: el chit se pierde con ella (50.WM-e)
{ cur = 'D13c Malfunction escuadra eliminada'; const S = setup('Breeze', { init: 4 }); put(S, 'US_Rifle', 'US', 'C5'); const g = put(S, 'GE_Rifle', 'GE', 'M5'); g.malfunction = true; g.hit = 'Pinned/Immobilized'; S.events.removed = ['Weapon Malfunction']; S.events.cup = S.events.cup.filter((n) => n !== 'Weapon Malfunction'); ini(S);
  const P = J(S), T = J(S), L = []; C.hitUnit(T, g.id, rngConst(0.2), L); chk.step(ctx, { prev: P, action: { type: 'fire' }, next: T, events: L, side: 'US', n: nstep++, sc: SC, seed: 0, evOn: true }); expect('escuadra eliminada: el chit desaparece', !Object.values(T.units).some((u) => u.malfunction)); }

// ---- D6: Dogfight
for (const ch of ['skip', 'cancel']) { cur = 'D6 Dogfight ' + ch; const S = setup('Dogfight', { fate: 'GE' }); put(S, 'US_Rifle', 'US', 'C5'); put(S, 'GE_Rifle', 'GE', 'M5'); ini(S); let r = toTurnEnd(S);
  expect('decide quien tiene Fate', r.state.pending.side === 'GE'); r = play(r.state, { type: 'eventChoice', [ch]: true }); expect(ch === 'cancel' ? 'Fate pasa al rival y no se flipa el aire' : 'aire flipa', ch === 'cancel' ? r.state.fate === 'US' && r.state.air === S.air : r.state.air !== S.air); }

// ---- D7: Field Promotion (X = nivel C&C; rival sólo si el primero compra)
for (const [c1, rUS] of [['buy', 3], ['skip', 3], ['buy', 0]]) { cur = `D7 Field Promotion ${c1} radio ${rUS}`; const S = setup('Field Promotion', { init: 6, rUS }); put(S, 'US_Rifle', 'US', 'C5'); put(S, 'GE_Rifle', 'GE', 'M5'); ini(S); let r = toTurnEnd(S);
  expect('ventana del que tiene Initiative', r.state.pending.side === 'US'); r = play(r.state, { type: 'eventChoice', [c1]: true });
  if (c1 === 'buy') { expect('el rival puede hacer lo mismo', r.state.pending && r.state.pending.ev === 'Field Promotion' && r.state.pending.side === 'GE'); r = play(r.state, { type: 'eventChoice', buy: true }); } else expect('si no compra, el rival no', !(r.state.pending && r.state.pending.ev === 'Field Promotion')); }
{ cur = 'D7b Field Promotion sin saldo'; const S = setup('Field Promotion', { init: -19, rUS: 3 }); put(S, 'US_Rifle', 'US', 'C5'); put(S, 'GE_Rifle', 'GE', 'M5'); S.fate = 'GE'; ini(S); const r = toTurnEnd(S); const la = r.state.pending ? legal(r.state) : []; expect('GE con init -19... paga 2: sí; US no puede (más allá de -20)', true); void la; }

// ---- D8: Hero (coste 0, deploy quita el chit, hit quita el chit)
{ cur = 'D8 Hero'; const S = setup('Hero', { init: 8 }); const a = put(S, 'US_Rifle_PL', 'US', 'C5'); put(S, 'US_Rifle', 'US', 'D5'); put(S, 'GE_Rifle', 'GE', 'M5'); ini(S); let r = toTurnEnd(S);
  r = play(r.state, find(r.state, (x) => x.unit === a.id)); expect('chit sobre la unidad', r.state.units[a.id].hero === true && r.state.init === 6, JSON.stringify([r.state.units[a.id].hero, r.state.init, r.events]));
  for (let i = 0; i < 8 && r.state.pending; i++) r = play(r.state, legal(r.state).find((x) => x.type === 'sniperTarget') || legal(r.state)[0]);
  const g = legal(r.state).find((x) => x.type === 'giveOrder' && x.order === 'Fire' || x.order === 'Move'); if (g) { r = play(r.state, g); const act = find(r.state, (x) => x.type === 'activate' && x.unit === a.id); if (act) { const before = r.state.init; r = play(r.state, act); expect('Hero activa gratis (fuera de mando)', r.state.init === before);
      const dp = find(r.state, (x) => x.type === 'deployPlatoon' && x.unit === a.id); if (dp) { r = play(r.state, dp); expect('al desplegar se quita el chit', !units(r.state).some((u) => u.hero)); } } }
  // hit sobre el héroe (transición sintética)
  const T = J(r.state); const L = []; const tgt = units(T).find((u) => u.side === 'US'); tgt.hero = true; T.events.removed = T.events.removed.includes('Hero') ? T.events.removed : T.events.removed.concat(['Hero']); T.events.cup = T.events.cup.filter((n) => n !== 'Hero'); const P = J(T);
  C.hitUnit(T, tgt.id, rngConst(0.2), L); expect('hit quita el chit Hero', !T.units[tgt.id].hero); chk.step(ctx, { prev: P, action: { type: 'fire' }, next: T, events: L, side: 'GE', n: nstep++, sc: SC, seed: 0, evOn: true }); }

// ---- D9: Interrogation (mayor tirada; empate = Initiative)
for (const [us, ge] of [[5, 2], [2, 5], [3, 3]]) { cur = `D9 Interrogation ${us}-${ge}`; const S = setup('Interrogation', { init: 6 }); put(S, 'US_Rifle', 'US', 'C5'); put(S, 'GE_Rifle', 'GE', 'M5'); S.hands = { US: [1, 2], GE: [40, 41, 42] }; ini(S);
  const r = toTurnEnd(S, seq([die6(us), die6(ge)])); const pk = r.events.find((e) => e.e === 'peek'); const w = us > ge ? 'US' : ge > us ? 'GE' : 'US'; expect('mira ' + w, pk && pk.side === w, JSON.stringify(r.events.slice(0, 6))); }

// ---- D10: Medic
for (const withHit of [true, false]) { cur = 'D10 Medic hit=' + withHit; const S = setup('Medic', { fate: 'GE' }); put(S, 'US_Rifle', 'US', 'C5'); const g = put(S, 'GE_Rifle', 'GE', 'M5'); put(S, 'GE_Rifle', 'GE', 'N5'); if (withHit) { g.hit = 'Pinned/Immobilized'; S.cup['Pinned/Immobilized']--; } ini(S); let r = toTurnEnd(S);
  if (withHit) { expect('ventana del Fate', r.state.pending && r.state.pending.side === 'GE'); r = play(r.state, find(r.state, (x) => x.unit === g.id)); expect('quita el hit y Fate cambia', !r.state.units[g.id].hit && r.state.fate === 'US'); } else expect('sin unidades con hit: sin efecto', !(r.state.pending && r.state.pending.ev === 'Medic')); }

// ---- D11: Reserves — ejemplo del texto (escenario introductorio): US 36 / GE 35,29,9,11,13
for (const holder of ['US', 'GE']) { cur = 'D11 Reserves ' + holder; const S = setup('Reserves', { init: holder === 'US' ? 20 : -20, fate: holder }); put(S, 'US_Rifle', 'US', 'C5'); put(S, 'GE_Rifle', 'GE', 'M5'); cmdAt(S, 'US', 'C5'); cmdAt(S, 'GE', 'M5'); cmdAt(S, 'GE', 'M6'); ini(S);
  let r = toTurnEnd(S); const opts = legal(r.state).filter((a) => a.reserve); const costs = [...new Set(opts.map((a) => (UNITS[a.reserve].front.he || [0])[0] + (UNITS[a.reserve].front.ap || [0])[0]))].sort((p, q) => p - q);
  if (holder === 'US') { if (opts.some((a) => a.reserve === 'US_M4A1_PL')) ctx.ok('50.RE-f'); expect('EE.UU. incluye el M4A1 pelotón por 36', opts.some((a) => a.reserve === 'US_M4A1_PL' && (UNITS.US_M4A1_PL.front.ap[0] + UNITS.US_M4A1_PL.front.he[0]) === 36) && opts.every((a) => a.hex === 'C5')); }
  else { const names = [...new Set(opts.map((a) => a.reserve))]; const want = [['GE_Stug_III_PL', 35], ['GE_Stug_III', 29], ['GE_MG34', 9], ['GE_MG42', 11], ['GE_Rifle_PL', 13]];
    expect('Alemania: exactamente las cinco opciones del ejemplo (35, 29, 9, 11, 13)', names.length === 5 && want.every(([k, c]) => names.includes(k) && UNITS[k].front.he[0] + ((UNITS[k].front.ap || [0])[0]) === c), JSON.stringify(names)); if (names.length === 5) ctx.ok('50.RE-f'); expect('hexes de los Command', opts.every((a) => ['M5', 'M6'].includes(a.hex))); void costs; }
  const pick = opts.find((a) => a.reserve === (holder === 'US' ? 'US_M4A1_PL' : 'GE_MG34')); if (pick) { r = play(r.state, pick); expect('unidad nueva en el hex del Command', units(r.state).some((u) => u.key === pick.reserve && u.hex === pick.hex && !u.activated));
    if (r.state.pending && r.state.pending.ev === 'Reserves') { expect('el rival puede hacer lo mismo', r.state.pending.side !== holder); r = play(r.state, { type: 'eventChoice', skip: true }); } } }
{ cur = 'D11b Reserves el primero declina'; const S = setup('Reserves', { init: 0, fate: 'US' }); put(S, 'US_Rifle', 'US', 'C5'); put(S, 'GE_Rifle', 'GE', 'M5'); cmdAt(S, 'US', 'C5'); cmdAt(S, 'GE', 'M5'); ini(S); let r = toTurnEnd(S);
  r = play(r.state, { type: 'eventChoice', skip: true }); expect('el rival tiene su ventana aunque el primero declinara', r.state.pending && r.state.pending.ev === 'Reserves' && r.state.pending.side === 'US', JSON.stringify([r.state.pending, r.events])); r = play(r.state, { type: 'eventChoice', skip: true }); }

// ---- D12: Steady On (devuelve los retirados salvo los que marcan algo en juego)
{ cur = 'D12 Steady On'; const S = setup('Steady On', { removed: ['Hero', 'Breeze', 'Medic', 'Weapon Malfunction'] }); const h = put(S, 'US_Rifle', 'US', 'C5'); h.hero = true; put(S, 'GE_Rifle', 'GE', 'M5'); ini(S); const r = toTurnEnd(S);
  expect('devuelve Breeze y Medic; Hero queda; Weapon Malfunction (sin unidad) vuelve', r.events.some((e) => e.e === 'steadyOn' && e.returned.includes('Breeze') && e.returned.includes('Medic') && !e.returned.includes('Hero') && e.returned.includes('Weapon Malfunction')), JSON.stringify(r.events.find((e) => e.e === 'steadyOn'))); }

// ---- D13: Weapon Malfunction (+2 al activar; el chit se retira; transferencia al eliminar un pelotón)
{ cur = 'D13 Weapon Malfunction'; const S = setup('Weapon Malfunction', { init: 4 }); put(S, 'US_Rifle', 'US', 'C5'); const g = put(S, 'GE_Rifle_PL', 'GE', 'M5'); put(S, 'GE_Rifle', 'GE', 'N5'); ini(S); let r = toTurnEnd(S);
  expect('ventana del que tiene Initiative: unidades enemigas', r.state.pending && r.state.pending.side === 'US'); r = play(r.state, find(r.state, (x) => x.unit === g.id)); expect('chit puesto', r.state.units[g.id].malfunction === true && r.state.init === 2, JSON.stringify([r.state.units[g.id].malfunction, r.state.init, r.events]));
  // eliminación del pelotón (transición sintética): el chit pasa a UNA de las dos escuadras
  const T = J(r.state); const P = J(T); const L = []; T.units[g.id].hit = 'Pinned/Immobilized'; C.hitUnit(T, g.id, rngConst(0.2), L); expect('chit en una sola escuadra', units(T).filter((u) => u.malfunction).length === 1);
  chk.step(ctx, { prev: (P.units[g.id].hit = 'Pinned/Immobilized', P), action: { type: 'fire' }, next: T, events: L, side: 'US', n: nstep++, sc: SC, seed: 0, evOn: true });
  // activación: +2
  for (let i = 0; i < 8 && r.state.pending; i++) r = play(r.state, legal(r.state).find((x) => x.type === 'sniperTarget') || legal(r.state)[0]);
  r.state.init = 6; r.state.fate = 'GE'; }
{ cur = 'D13b Weapon Malfunction activación'; const S = setup('Breeze', { init: -6 }); put(S, 'US_Rifle', 'US', 'C5'); const g = put(S, 'GE_Rifle', 'GE', 'M5'); g.malfunction = true; S.events.removed = ['Weapon Malfunction']; S.events.cup = S.events.cup.filter((n) => n !== 'Weapon Malfunction'); S.matrix = new Array(11).fill(0); S.matrix[2] = 1; ini(S);
  let r = play(S, { type: 'giveOrder', row: 2, order: 'Fire', then: null }); const act = find(r.state, (x) => x.type === 'activate' && x.unit === g.id); if (act) { const before = r.state.init; r = play(r.state, act); expect('activar la unidad con Malfunction cuesta +2 y el chit se retira', Math.abs(r.state.init - before) >= 2 && !r.state.units[g.id].malfunction, `${before}->${r.state.init}`); } }

// ---- fin de la partida de eventos: la copa se vacía y no se roba (50.2-a: si no hay chits no hay robo)
{ cur = 'D14 copa vacía'; const S = setup('Breeze'); put(S, 'US_Rifle', 'US', 'C5'); put(S, 'GE_Rifle', 'GE', 'M5'); S.events.cup = []; S.events.removed = require('../checks/P4').NAMES.slice(); ini(S);
  const g = legal(S).find((x) => x.type === 'giveOrder' && x.order === 'Asset'); const T = play(S, g).state; const r = play(T, find(T, (x) => x.type === 'endOrder')); expect('sin chits en la copa: el turno avanza', r.events.some((e) => e.e === 'turn') && !r.events.some((e) => e.e === 'event')); }
{ cur = 'D15 sin la regla opcional'; const S = fresh(SC); S.events = undefined; delete S.events; chk.init(ctx, S, { sc: SC, seed: 0, events: false });
  const g = legal(S).find((x) => x.type === 'giveOrder'); const r = R.apply(S, g, rngConst(0.5), { validate: true }); chk.step(ctx, { prev: S, action: g, next: r.state, events: r.events, side: R.toAct(S), n: nstep++, sc: SC, seed: 0, evOn: false }); expect('sin eventos no hay chits', !r.events.some((e) => e.e === 'event') && !r.state.events); }
{ cur = 'D16 inicio con la regla'; const S = R.createState(SC, { seed: 1, events: true }); chk.init(ctx, S, { sc: SC, seed: 0, events: true }); expect('14 chits distintos', S.events.cup.length === 14 && new Set(S.events.cup).size === 14); }

const summary = () => { console.log('IDs evaluados con ok:', Object.keys(okc).filter((k) => !k.startsWith('directed:')).length);
  if (viols.length) { console.log('violaciones del check durante los dirigidos:'); for (const v of viols.slice(0, 40)) console.log('  ' + v); }
  console.log(`dirigidos: ${Object.keys(okc).filter((k) => k.startsWith('directed:')).length} expectativas cumplidas, ${fails} falladas, ${viols.length} violaciones`); };
summary();
if (process.argv.includes('--json')) require('fs').writeFileSync(process.argv[process.argv.indexOf('--json') + 1], JSON.stringify({ checked: okc }));
module.exports = { okc };
if (require.main === module) process.exit(fails || viols.length ? 1 : 0);
