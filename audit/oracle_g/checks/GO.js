'use strict';
// G.O — Orden de juego (1.1, 1.2, 20, 21, 30, 36, 38): iniciativa, cubos, Matrix, activación, fin de turno, Sudden Death.
const G = require('../lib/g_core'), T = require('../lib/g_state');
// Order Matrix (lectura propia de FF-29_Track.jpg). fila -> orden listada por bando
const MATRIX = { US: { 10: 'Division', 9: 'Sniper', 8: 'Regiment', 7: 'Assault', 6: 'Battalion', 5: 'Advance', 4: 'Move', 3: 'Rally', 2: 'Fire', 1: 'Asset' },
  GE: { 10: 'Division', 9: 'Regiment', 8: 'Battalion', 7: 'Sniper', 6: 'Advance', 5: 'Assault', 4: 'Rally', 3: 'Move', 2: 'Fire', 1: 'Asset' } };
const SUPPORT = { US: { Division: 4, Regiment: 3, Battalion: 2 }, GE: { Division: 3, Regiment: 2, Battalion: 1 } };
const holder = (S) => (S.init > 0 ? 'US' : S.init < 0 ? 'GE' : S.fate);
const rowsOf = (side, order) => Object.keys(MATRIX[side]).map(Number).filter((r) => MATRIX[side][r] === order);
let st = { needTurn: false, rolls: [] }, NR = 0, N10 = 0;
module.exports = {
  MATRIX, SUPPORT,
  id: 'GO',
  finish(ctx) { if (NR >= 300) { if (N10 === 0) ctx.viol('GO.21.12-f', `ningún 10 en ${NR} tiradas de reseed: no es d10`); else ctx.ok('GO.21.12-f'); } },
  init() { st = { needTurn: false, rolls: [] }; },
  step(ctx, t) {
    const { prev, next, events, action } = t; if (t.mid || t.reroll) return;
    if (action.type === 'giveOrder') {
      const side = R_toAct(prev);
      const h = holder(prev);
      if (side !== h) ctx.viol('GO.30-a', `da la orden ${side} pero la iniciativa es de ${h} (init ${prev.init}, fate ${prev.fate})`); else ctx.ok('GO.30-a');
      if (action.order === 'Sniper') { if (next.sniper !== side) ctx.viol('GO.21.12c-a', `orden Sniper de ${side} y next.sniper=${next.sniper}`); else ctx.ok('GO.21.12c-a'); }
      const row = action.row; if (!(prev.matrix[row] >= 1)) ctx.viol('GO.30-b', `cubo inexistente en fila ${row}`); else ctx.ok('GO.30-b');
      if (events.some((e) => e.e === 'reseedRoll')) ctx.ok('GO.30-c-reseed'); // la matriz se resiembra en el mismo paso (se comprueba en GO.21.12)
      else if (next.matrix[row] !== prev.matrix[row] - 1) ctx.viol('GO.30-c', `fila ${row}: ${prev.matrix[row]} -> ${next.matrix[row]}`); else ctx.ok('GO.30-c');
      // orden permitida: la de su fila o cualquiera inferior (1.12)
      const ok = Object.keys(MATRIX[side]).map(Number).filter((r) => r <= row).some((r) => MATRIX[side][r] === action.order);
      // Sniper: da la bandera y una orden inferior (37)
      if (!ok) ctx.viol('GO.1.12-a', `${side} fila ${row} no ofrece ${action.order}`); else ctx.ok('GO.1.12-a');
      // coste = fila (10+ = 10); el peón se mueve hacia el rival, tope 20
      const cost = side === 'US' ? prev.init - next.init : next.init - prev.init;
      const lim = side === 'US' ? -20 : 20;
      const expInit = side === 'US' ? Math.max(prev.init - row, -20) : Math.min(prev.init + row, 20);
      const free5A = t.sc === 5 && side === 'US' && !Object.values(prev.units).some((u) => u.side === 'GE' && u.loc === 'map');
      if (free5A) { if (next.init !== prev.init) ctx.viol('GO.sc5A-a', `5.A: el US no gasta iniciativa (${prev.init}->${next.init})`); else ctx.ok('GO.sc5A-a'); } else if (events.some((e) => e.e === 'initiative' && e.why === 'Command Confusion')) { if (next.init !== 0) ctx.viol('GO.50-cc', `Command Confusion: init ${next.init} != 0`); else ctx.ok('GO.50-cc'); } else if (next.init !== expInit) ctx.viol('GO.20-a', `${side} fila ${row}: init ${prev.init} -> ${next.init} (esperado ${expInit})`); else ctx.ok('GO.20-a');
      if (action.order === 'Battalion' || action.order === 'Regiment' || action.order === 'Division') {
        const n = events.filter((e) => e.e === 'draw' && e.side === side).reduce((a, e) => a + (e.n || 0), 0);
        const dk = SUPPORT[side][action.order];
        const can = (prev.decks[side].length + prev.discards[side].length);
        if (n !== dk && !(can < dk && n <= can)) ctx.viol('GO.38-a', `${side} ${action.order}: roba ${n} vs ${dk}`); else ctx.ok('GO.38-a');
        if (prev.hands[side].length + n !== next.hands[side].length && !events.some((e) => e.e === 'discard')) ctx.viol('GO.38-b', `mano ${prev.hands[side].length}+${n} vs ${next.hands[side].length}`); else ctx.ok('GO.38-b');
      }
    }
    for (const e of events) if (e.e === 'activate') {
      const u = prev.units[e.unit]; if (!u) continue; const exp = T.CMD_COST[T.cmdStatus(prev, u)]; // 30.1 / 4.32-a
      const evx = prev.options && prev.options.events; if (evx && e.cost !== exp && [0, 1, exp + 2].includes(e.cost)) { ctx.ok('GO.30.1-a-ev-WEAK'); continue; }
      if (t.sc === 5 && u.side === 'US' && e.cost === 0 && !Object.values(prev.units).some((x) => x.side === 'GE' && x.loc === 'map')) { ctx.ok('GO.sc5A-b'); continue; }
      if (e.cost !== exp && !(prev.order && prev.order.stage === 'prep' && e.cost === 0 && prev.order.name === 'Rally')) ctx.viol('GO.30.1-a', `${u.key}: coste ${e.cost} vs ${exp} (${T.cmdStatus(prev, u)})`); else ctx.ok('GO.30.1-a');
    }
    // 13.F: tirada de refuerzos 2d10; < turno => puede elegir recibirlos todos (el alemán tira y decide primero)
    { const rr = events.filter((e) => e.e === 'reinfRoll');
      for (const e of rr) {
        if (prev.scenario !== 13) { ctx.viol('GO.13.F-x', `reinfRoll fuera del escenario 13`); continue; }
        const d = e.roll; if (!Array.isArray(d) || d.length !== 2 || d.some((x) => x < 1 || x > 10)) ctx.viol('GO.13.F-a', `2d10 ${JSON.stringify(d)}`); else ctx.ok('GO.13.F-a');
        if (e.total !== d[0] + d[1]) ctx.viol('GO.13.F-b', `total ${e.total} vs ${d}`); else ctx.ok('GO.13.F-b');
        const turnNow = e.turn; if (e.ok !== (e.total < turnNow)) ctx.viol('GO.13.F-c', `ok ${e.ok} con total ${e.total} turno ${turnNow}`); else ctx.ok('GO.13.F-c');
        const pend = next.pending && next.pending.type === 'reinfElect' && next.pending.side === e.side;
        if (e.ok !== !!pend && !events.some((x) => x.e === 'reinfElect')) ctx.viol('GO.13.F-d', `ok ${e.ok} y elección pendiente ${!!pend}`); else ctx.ok('GO.13.F-d');
      }
      if (rr.length === 2 && rr[0].side !== 'GE') ctx.viol('GO.13.F-e', 'el alemán tira primero'); else if (rr.length === 2) ctx.ok('GO.13.F-e');
      if (action.type === 'reinfElect') {
        const side = prev.pending && prev.pending.side; const fut = (st2) => Object.values(st2.units).filter((u) => u.side === side && u.reinf && u.loc === 'future').length;
        if (action.take && fut(next) !== 0 && !next.pending) ctx.viol('GO.13.F-f', `aceptó refuerzos y quedan ${fut(next)} sin llegar`); else if (action.take) ctx.ok('GO.13.F-f');
        if (!action.take && fut(next) !== fut(prev)) ctx.viol('GO.13.F-g', 'rechazó y cambian los refuerzos'); else if (!action.take) ctx.ok('GO.13.F-g');
      } }
    // 21.12 fin de turno (máquina de estados: el procedimiento tiene ventanas — evento, Sniper, regroup, refuerzos, reseed)
    const sum = (m) => m.slice(1).reduce((a, b) => a + b, 0);
    if (action.type === 'giveOrder' && sum(prev.matrix) === 0) ctx.viol('GO.21.12-b', 'orden dada con la Matrix vacía');
    const ended = events.some((e) => e.e === 'orderEnd');
    if (ended && sum(next.matrix) === 0 && next.phase !== 'over') { st.needTurn = true; st.sd = null; st.rolls = []; }
    const turnEv = events.find((e) => e.e === 'turn');
    if (turnEv) {
      if (next.turn !== prev.turn + 1) ctx.viol('GO.21.12-a', `turno ${prev.turn} -> ${next.turn}`); else ctx.ok('GO.21.12-a');
      st.needTurn = false; st.newTurn = next.turn; st.evOn = !!(prev.options && prev.options.events);
      if (next.turn >= 21 && next.phase !== 'over') ctx.viol('GO.1.31-a', 'casilla 21: fin automático'); else if (next.turn >= 21) ctx.ok('GO.1.31-a');
    }
    for (const sd of events.filter((e) => e.e === 'suddenDeath')) {
      st.sd = sd;
      if (!(st.newTurn >= prev.suddenDeath)) ctx.viol('GO.21.22-b', `tirada SD en turno ${st.newTurn} < ${prev.suddenDeath}`);
      if (sd.total !== sd.roll[0] + sd.roll[1]) ctx.viol('GO.21.22-c', `total ${sd.total} vs ${sd.roll}`); else ctx.ok('GO.21.22-c');
      if (sd.roll.some((r) => r < 1 || r > 10)) ctx.viol('GO.21.22-f', `dados ${sd.roll}`);
      if (sd.end !== (sd.total < sd.turn)) ctx.viol('GO.21.22-d', `end ${sd.end} total ${sd.total} turno ${sd.turn}`); else ctx.ok('GO.21.22-d');
      if (sd.end !== (next.phase === 'over')) ctx.viol('GO.21.22-g', `SD end=${sd.end} (total ${sd.total} turno ${sd.turn}) pero fase ${next.phase}`); else ctx.ok('GO.21.22-g');
      if (sd.turn !== st.newTurn) ctx.viol('GO.21.22-e', `turno SD ${sd.turn} vs ${st.newTurn}`);
      if (sd.end && next.phase !== 'over' && !events.some((e) => e.e === 'fate')) st.sdEndPending = true; else if (sd.end) ctx.ok('GO.21.3-a');
    }
    for (const e of events) if (e.e === 'reseedRoll') { st.rolls.push(e.roll[0]); NR++; if (e.roll[0] === 10) N10++; }
    if (st.rolls.length >= 10 && sum(next.matrix) > 0) {
      const rolls = st.rolls.slice(-10); const exp = new Array(11).fill(0); for (const r of rolls) exp[r]++;
      if (rolls.some((r) => r < 1 || r > 10)) ctx.viol('GO.21.12-f', `tirada fuera de 1..10 ${rolls}`);
      else if (exp.some((v, i) => v !== next.matrix[i]) && !st.evOn) ctx.viol('GO.21.12-f', `matrix ${next.matrix} vs tiradas ${rolls}`); else ctx.ok('GO.21.12-f');
      if (st.newTurn >= prev.suddenDeath && st.newTurn <= 20 && !st.sd) ctx.viol('GO.21.22-a', `turno ${st.newTurn} >= SD ${prev.suddenDeath} sin tirada`); else if (st.newTurn >= prev.suddenDeath) ctx.ok('GO.21.22-a');
      st.rolls = [];
    }
  },
};
function R_toAct(S) { return require('../../../engine/rules').toAct(S); } // sólo para saber quién actúa (no calcula reglas)
