'use strict';
// Eventos Dash, Snap Shot y Reserves (Playbook 50) + Panzerfaust Ubiquitous (45.13) + cesión de Fate (44.2, 44.4, 45.5).
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');

/** estado de s0 con eventos, cubo único en la fila 1 y el chit `ev` arriba del recipiente; llega al evento tras la orden Asset */
function toEvent(ev, mut) {
  let S = R.createState(0, { seed: 4, events: true });
  S.events.cup = [ev]; S.matrix = new Array(11).fill(0); S.matrix[1] = 1; S.used = 9;
  for (const m of C.markerList(S)) if (m.type === 'command') { m.loc = 'map'; m.hex = m.side === 'US' ? 'A3' : 'Q4'; }
  if (mut) mut(S);
  const side = R.toAct(S);
  let r = R.apply(S, { type: 'giveOrder', row: 1, order: 'Asset', then: null }); assert(r.ok, r.error); S = r.state;
  r = R.apply(S, { type: 'endOrder' }); assert(r.ok, r.error); S = r.state;
  return { S, side };
}
const iF = (S, sd) => C.initFor(S, sd) + 0;
const step = (S, a) => { const r = R.apply(S, a); assert(r.ok, JSON.stringify(a) + ' ' + r.error); return r.state; };

// ---- Dash: 1 Iniciativa, orden Move/Advance/Assault inmediata con una unidad; el rival puede hacer Op Fire; luego sigue el fin de turno
{
  const { S: S0 } = toEvent('Dash', (S) => { S.init = 0; S.fate = 'US'; });
  assert(S0.pending && S0.pending.type === 'event' && S0.pending.ev === 'Dash', 'ventana Dash');
  const side = S0.pending.side; assert.strictEqual(side, C.initiativeHolder(S0));
  const la = R.legalActions(S0, side);
  const mv = la.find((a) => a.type === 'eventChoice' && a.order === 'Move');
  const adv = la.find((a) => a.type === 'eventChoice' && a.order === 'Advance');
  assert(mv && adv, 'ofrece Move y Advance');
  const before = iF(S0, side);
  const S1 = step(S0, mv);
  assert.strictEqual(iF(S1, side), before - 1, 'cuesta 1 Iniciativa (con independencia del Command)');
  assert(S1.order && S1.order.via === 'event' && S1.order.name === 'Move' && S1.order.activated.length === 1);
  const u = S1.units[mv.unit]; assert(u.activated && u.mp === C.speedOf(u));
  const turn = S1.turn;
  const acts = R.legalActions(S1, side); assert(acts.some((a) => a.type === 'move' && a.units[0] === u.id), 'puede mover');
  const S2 = step(S1, acts.find((a) => a.type === 'move'));
  const S3 = S2.pending ? step(S2, { type: 'passReaction' }) : S2;        // el rival puede hacer Op Fire
  const S4 = step(S3, { type: 'endOrder' });
  assert(!S4.order && S4.turn === turn + 1, 'el fin de turno se reanuda tras la orden en línea');
  assert(!C.unitList(S4).some((x) => x.activated), 'unidades desactivadas');
}
// ---- Snap Shot: 1 Iniciativa, orden Fire inmediata con una unidad; el rival puede hacer Return Fire
{
  const { S: S0 } = toEvent('Snap Shot', (S) => { S.init = 0; S.fate = 'US'; });
  assert(S0.pending && S0.pending.ev === 'Snap Shot', 'ventana Snap Shot');
  const side = S0.pending.side;
  const la = R.legalActions(S0, side); const ch = la.find((a) => a.type === 'eventChoice' && a.unit);
  assert(ch && ch.order === 'Fire', 'orden Fire');
  const before = iF(S0, side);
  const S1 = step(S0, ch);
  assert.strictEqual(iF(S1, side), before - 1);
  assert(S1.order.name === 'Fire' && S1.order.via === 'event');
  const S2 = step(S1, { type: 'endOrder' });
  assert(!S2.order && S2.turn === S0.turn + 1);
}

// ---- Reserves (TC-1): coste = HE FP + AP FP; se coloca en un Command amigo; el rival puede hacer lo mismo
{
  const { S: S0 } = toEvent('Reserves', (S) => { S.init = 0; S.fate = 'US'; });
  assert(S0.pending && S0.pending.ev === 'Reserves', 'ventana Reserves');
  const first = S0.pending.side;
  const la = R.legalActions(S0, first); const opts = la.filter((a) => a.reserve);
  assert(opts.length, 'hay opciones');
  const keys = new Set(opts.map((a) => a.reserve));
  // sólo nombres/tamaños que aparecen en el escenario 0
  const scn = C.loadScenario(0); const allowed = new Set(scn.forces.filter((f) => f.side === first).flatMap((f) => f.units.map((u) => u.key)));
  for (const k of keys) assert(allowed.has(k), 'clave fuera del escenario ' + k);
  const cost = (k) => { const f = C.UNITS[k].front; return ((f.he && f.he[0]) || 0) + ((f.ap && f.ap[0]) || 0); };
  if (first === 'US') assert.strictEqual(cost('US_M4A1_PL'), 36); else { assert.strictEqual(cost('GE_Stug_III_PL'), 35); assert.strictEqual(cost('GE_MG34'), 9); assert.strictEqual(cost('GE_MG42'), 11); assert.strictEqual(cost('GE_Rifle_PL'), 13); assert.strictEqual(cost('GE_Stug_III'), 29); }
  for (const o of opts) assert(cost(o.reserve) <= 20 + iF(S0, first), 'TC-17: no se puede pagar más allá del 20 del rival ' + o.reserve);
  const pick = opts.slice().sort((a, b) => cost(a.reserve) - cost(b.reserve))[0];
  const hexes = new Set(opts.map((a) => a.hex)); assert([...hexes].every((h) => h === (first === 'US' ? 'A3' : 'Q4')), 'sólo en hex de Command amigo');
  const n0 = C.unitList(S0).length, i0 = iF(S0, first);
  const S1 = step(S0, pick);
  assert.strictEqual(C.unitList(S1).length, n0 + 1, 'unidad nueva');
  assert.strictEqual(iF(S1, first), i0 - cost(pick.reserve), 'paga X Iniciativa');
  const nu = C.unitList(S1).find((u) => u.key === pick.reserve && u.hex === pick.hex && !S0.units[u.id]);
  assert(nu && nu.loc === 'map' && !nu.hit);
  // el rival puede hacer lo mismo (ventana stage 1) o ya terminó
  if (S1.pending && S1.pending.ev === 'Reserves') {
    assert.strictEqual(S1.pending.side, first === 'US' ? 'GE' : 'US'); assert.strictEqual(S1.pending.stage, 1);
    const S2 = step(S1, { type: 'eventChoice', skip: true }); assert(!S2.pending || S2.pending.ev !== 'Reserves');
  }
}
// sin Command en el mapa no hay refuerzo
{
  const { S } = toEvent('Reserves', (S) => { for (const m of C.markerList(S)) if (m.type === 'command') { m.loc = 'available'; m.hex = null; } });
  assert(!S.pending || S.pending.ev !== 'Reserves');
}

// ---- Panzerfaust Ubiquitous (45.13): fin de cualquier orden, Panzerfaust en descartes -> cede Fate para recuperarla
{
  const A = require('../engine/assets');
  const pf = Object.keys(A.ASSETS).map(Number).find((id) => A.ASSETS[id].type === 'Panzerfaust');
  let S = R.createState(0, { seed: 2 });
  for (const k of ['hands', 'decks']) { const i = S[k].GE.indexOf(pf); if (i >= 0) S[k].GE.splice(i, 1); }
  S.discards.GE = [pf]; S.fate = 'GE';
  const la = R.legalActions(S, 'GE').filter((a) => a.type === 'panzerfaustRecover');
  assert.strictEqual(la.length, 1, 'se ofrece Panzerfaust Ubiquitous');
  const S1 = step(S, la[0]);
  assert(S1.hands.GE.includes(pf) && !S1.discards.GE.includes(pf), 'carta de descartes a la mano');
  assert.strictEqual(S1.fate, 'US', 'Fate cedido al rival');
  assert(!R.legalActions(S1, 'GE').some((a) => a.type === 'panzerfaustRecover'));
  // sin Fate o sin la carta en descartes no se ofrece
  S.fate = 'US'; assert(!R.legalActions(S, 'GE').some((a) => a.type === 'panzerfaustRecover'));
  S.fate = 'GE'; S.discards.GE = []; assert(!R.legalActions(S, 'GE').some((a) => a.type === 'panzerfaustRecover'));
  // no en mitad de una orden
  S.discards.GE = [pf]; S.order = { side: 'US', row: 1, name: 'Fire', stage: 'act', activated: [], autoEnd: false };
  assert(!R.legalActions(S, 'GE').some((a) => a.type === 'panzerfaustRecover'), 'sólo entre órdenes');
}

// ---- Fate para recuperar la carta (44.2 Lanzallamas, 44.4 LMG): el que tiene Fate lo cede y el activo vuelve a la mano
{
  let S = R.createState(0, { seed: 6 });
  const ge = C.unitList(S).find((u) => u.key === 'GE_Rifle_PL'); const us = C.unitList(S).find((u) => u.key === 'US_Rifle_PL');
  const m = C.getMap(S); const nb = m.neighbors(ge.hex, { onMapOnly: true }).map((n) => n.label).find((l) => !C.unitsAt(S, l).length);
  us.hex = nb;
  S.fate = 'GE'; S.init = -3; S.hands.GE = [S.hands.GE[0] != null ? S.hands.GE[0] : 49]; if (!S.hands.GE.length) S.hands.GE = [49];
  ge.activated = true; S.order = { side: 'GE', row: 1, name: 'Fire', stage: 'act', activated: [ge.id], autoEnd: false };
  const fa = R.legalActions(S, 'GE').filter((a) => a.type === 'fire' && a.unit === ge.id && a.special === 'LMG');
  assert(fa.length, 'ofrece LMG');
  const hand0 = S.hands.GE.slice(), disc0 = S.discards.GE.length;
  const r = R.apply(S, Object.assign({}, fa[0], { fateReturn: true })); assert(r.ok, r.error);
  assert.strictEqual(r.state.fate, 'US', 'Fate al rival');
  assert.deepStrictEqual(r.state.hands.GE.slice().sort(), hand0.slice().sort(), 'la carta sigue en la mano');
  assert.strictEqual(r.state.discards.GE.length, disc0, 'no va a descartes');
  // sin fateReturn: se descarta; fateReturn sin Fate es ilegal
  const r2 = R.apply(S, fa[0]); assert(r2.ok); assert.strictEqual(r2.state.discards.GE.length, disc0 + 1); assert.strictEqual(r2.state.fate, 'GE');
  S.fate = 'US'; const r3 = R.apply(S, Object.assign({}, fa[0], { fateReturn: true })); assert(!r3.ok, 'sin Fate no vale');
}
console.log('events tests ok');
