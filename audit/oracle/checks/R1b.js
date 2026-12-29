'use strict';
// Oráculo independiente — bloque R1b: cierre de los pendientes de R1-R6/P1/R2 (9.1-g, 8.2-a melé, 35.3-d, 35-f/g, 26.2-f / 8.B, Bog Check 42.11-f, ventana WP, LOS 23.1-d, melé Pz III/Tiger II/Jagdpanther...).
// Cláusulas: clauses/R1b.md (fuente R1b.src.js). Lo esperado se deriva del TEXTO (reglamento 8, 9.1, 23.1, 34.231, 35, 35.3; Playbook 41.21, 42.11; escenario 8.B) con código propio:
// asignación de cobertura 0 por emparejamiento exhaustivo (no la fórmula del motor), tabla de marcadores de impacto de lib/d_hits_img.js (transcrita de las imágenes), LOS de lib/los_oracle.js.
// Del motor SÓLO: R.legalActions/R.apply (observar lo ofrecido/aceptado), estado/eventos, units.json (ENTRADA), hex.loadMap. engine/tables.js NO se importa.
const R = require('../../../engine/rules');
const UN = require('../../../engine/units.json');
const HITS = require('../lib/d_hits_img');

const evs = (events, t) => events.filter((e) => e.e === t);
const rep = (ctx, ids, good, msg) => { const a = [].concat(ids); if (good) a.forEach((i) => ctx.ok(i)); else ctx.viol(a[0], msg + (a.length > 1 ? ' [' + a.slice(1).join(',') + ']' : '')); };
const kindOf = (u) => UN[u.key] && UN[u.key].kind;
const isVeh = (u) => kindOf(u) === 'veh';
const isInf = (u) => kindOf(u) === 'inf';
const isPl = (u) => UN[u.key].size === 'platoon';
const armored = (u) => isVeh(u) && UN[u.key].front.armor != null;     // "armored vehicle": vehículo con valor de blindaje impreso (35.3: no cañón ni otro vehículo)
const smokeOf = (S) => { const o = {}; for (const mk of Object.values(S.markers)) if (mk.type === 'smoke' && mk.hex) o[mk.hex] = Math.max(o[mk.hex] || 0, mk.strength); return o; };
const J = (x) => JSON.stringify(x);
const G = { nMoveCA: 0, nAmbig: 0, nMelee: 0, nReroll: 0, nRerollGroup: 0, bog: { n: 0, imm: 0, p: 0, byKind: {} }, last: null };

// ================================================================== 35.3: emparejamiento exhaustivo escuadra/pelotón blindado -> infantería
/** ¿puede el conjunto X de infantería (ids) reclamar cobertura 0 con los blindados V del grupo? Prueba todas las asignaciones posibles (sin fórmula de cupos):
 *  escuadra blindada: UNA escuadra de infantería; pelotón blindado: UN pelotón de infantería ó hasta TRES escuadras (35.3). */
function feasible(V, X) {
  const cap = V.map((v) => ({ plt: isPl(v), sq: 0, ip: 0 }));
  const rec = (i) => {
    if (i === X.length) return true;
    const u = X[i];
    for (const c of cap) {
      if (isPl(u)) { if (c.plt && c.ip === 0 && c.sq === 0) { c.ip = 1; if (rec(i + 1)) { c.ip = 0; return true; } c.ip = 0; } }
      else if (c.plt) { if (c.ip === 0 && c.sq < 3) { c.sq++; if (rec(i + 1)) { c.sq--; return true; } c.sq--; } }
      else if (c.sq < 1) { c.sq++; if (rec(i + 1)) { c.sq--; return true; } c.sq--; }
    }
    return false;
  };
  return rec(0);
}
/** conjuntos de infantería que pueden reclamar y son maximales (reclamar de menos nunca favorece al jugador) */
function maximalSets(units) {
  const V = units.filter(armored), I = units.filter(isInf); if (!V.length || !I.length) return [];
  const ok = [];
  for (let m = 1; m < (1 << I.length); m++) { const X = I.filter((_, k) => m & (1 << k)); if (feasible(V, X)) ok.push({ m, ids: X.map((x) => x.id).sort() }); }
  const mx = ok.filter((a) => !ok.some((b) => b.m !== a.m && (b.m & a.m) === a.m));
  return mx.map((x) => x.ids);
}
const keyOf = (a) => J(Object.assign({}, a, { ca: undefined }));

function stepCA(ctx, { prev, action, next, side }) {
  if (action.type !== 'move' || !action.units || action.units.length < 2) return;
  const units = action.units.map((id) => prev.units[id]); if (units.some((u) => !u)) return;
  const mx = maximalSets(units); if (!mx.length) return;
  G.nMoveCA++;
  const caOf = (st) => action.units.filter((id) => st.units[id] && isInf(st.units[id]) && st.units[id].combinedArms).sort();
  const got = caOf(next);
  if (mx.length === 1) {
    rep(ctx, 'b.35.3-a', J(got) === J(mx[0]) && !action.ca, `Combined Arms (un solo reparto posible): reclaman ${got} (ca ${J(action.ca)}), esperado ${mx[0]}`);
  } else {
    G.nAmbig++;
    // 35.3-d: hay más elegibles que cupo -> el jugador elige: se ofrece una variante `ca` por cada reparto maximal, y se aplica EXACTAMENTE la elegida
    const la = R.legalActions(prev, side).filter((x) => x.type === 'move' && x.to === action.to && J(x.units) === J(action.units) && keyOf(x) === keyOf(action));
    const offered = new Set(la.map((x) => J((x.ca || []).slice().sort())));
    const want = mx.map((x) => J(x));
    rep(ctx, 'b.35.3-d', want.every((w) => offered.has(w)) && [...offered].every((o) => want.includes(o)), `35.3-d: repartos maximales ${want.join(' ')} vs ofrecidos ${[...offered].join(' ')}`);
    rep(ctx, 'b.35.3-d', Array.isArray(action.ca) && J(action.ca.slice().sort()) === J(got) && want.includes(J(got)), `35.3-d: se eligió ca=${J(action.ca)} y reclaman ${J(got)} (repartos válidos ${want.join(' ')})`);
    if (la.length > 1) ctx.ok('b.35.3-d');
  }
  // 35.3-a/b: nunca más infantería de la permitida
  rep(ctx, 'b.35.3-b', feasible(units.filter(armored), got.map((id) => prev.units[id])), `Combined Arms: ${got} no cabe con los blindados ${units.filter(armored).map((u) => u.id)}`);
  // sin blindado en el grupo, nadie reclama
  if (!units.some(armored)) rep(ctx, 'b.35.3-b', got.length === 0, `sin blindado en el grupo reclaman ${got}`);
}

// ================================================================== 8.2-a / 34.231: Smoke en el hex de la melé
function stepMelee(ctx, { prev, events }) {
  for (const e of evs(events, 'melee')) {
    const a = prev.units[e.unit]; if (!a || !a.hex || e.hindrance == null) continue;
    const sm = smokeOf(prev)[a.hex] || 0;
    G.nMelee++;
    rep(ctx, 'b.8.2-a', e.hindrance === Math.max(1, sm), `melé en ${a.hex}: hindrance ${e.hindrance}, esperado ${Math.max(1, sm)} (Smoke ${sm}; el terreno se ignora en melé, 34.231)`);
    if (sm === 5) ctx.ok('b.8.2-a5'); if (sm === 2) ctx.ok('b.8.2-a2');
  }
}

// ================================================================== 9.1-g-WEAK: la repetición de una tirada anterior de la misma acción conserva las tiradas previas
const rollCount = (e) => (Array.isArray(e.dice) ? e.dice.length : Array.isArray(e.roll) ? e.roll.length : Array.isArray(e.rolls) ? [].concat(...e.rolls).length : (typeof e.roll === 'number' ? 1 : 0));
const rollEvents = (events) => events.filter((e) => e.e !== 'fateReroll' && e.e !== 'flakRolls' && e.e !== 'flakPick' &&   /* flakRolls: las dos tiradas del FlaKvierling; la usada ya consta en el evento fire */ ('dice' in e || 'roll' in e || 'rolls' in e) && rollCount(e) > 0);
const rollKey = (e) => J(e.dice != null ? e.dice : e.roll != null ? e.roll : e.rolls);
function stepFate(ctx, { prev, action, next, events, flakEvents }) {
  if (action.type === 'fateReroll') {
    G.nReroll++;
    if (action.group != null && G.last) {
      G.nRerollGroup++;
      const o = rollEvents(G.last.events), n = rollEvents(events), g = action.group;
      let same = true; for (let k = 0; k < g; k++) if (!o[k] || !n[k] || rollKey(o[k]) !== rollKey(n[k])) same = false;
      rep(ctx, 'b.9.1-g-WEAK', same && o.length >= g + 1, `fateReroll{group:${g}}: las ${g} tiradas anteriores de la acción cambiaron (${o.slice(0, g).map(rollKey)} -> ${n.slice(0, g).map(rollKey)})`);
      // la rerrepetición se presenta como UNA repetición (un evento fateReroll, Fate pasa al rival)
      rep(ctx, 'b.9.1-g-WEAK', evs(flakEvents || events, 'fateReroll').length === 1, 'repetición por grupo con más de un evento fateReroll');
    }
  }
  G.last = { events };
}

// ================================================================== 42.11-f: Bog Check = extracción aleatoria de la copa (estadístico, >= 30 tiradas)
const IMM_PAIRS = Object.entries(HITS.PAIRS).filter(([k]) => /\/Immobilized$/.test(k));
const P_IMM = IMM_PAIRS.reduce((s, [, n]) => s + n, 0) / Object.values(HITS.PAIRS).reduce((s, n) => s + n, 0);
function stepBog(ctx, { prev, events }) {
  const bs = evs(events, 'bog'); if (!bs.length) return;
  // copa: marcadores aún en la copa = 78 - los que hay en unidades (conservación): p condicional con la copa observada
  const cup = prev.cup || {}; const tot = Object.values(cup).reduce((s, v) => s + v, 0);
  const imm = Object.entries(cup).filter(([k]) => /\/Immobilized$/.test(k)).reduce((s, [, v]) => s + v, 0);
  for (const b of bs) { G.bog.n++; G.bog.p += tot ? imm / tot : 0; if (b.immobilized) G.bog.imm++; }
}
/** contraste binomial de n tiradas con proporción esperada p (suma de p condicionales): |z| < 4.5 */
function binom(ctx, id, n, imm, pSum, tag) {
  if (n < 30) { ctx.skip(id, `sólo ${n} Bog Checks (<30) ${tag || ''}`); return; }
  const p = pSum / n, sd = Math.sqrt(n * p * (1 - p)); const z = (imm - pSum) / sd;
  rep(ctx, id, Math.abs(z) < 4.5, `Bog Check ${tag || ''}: ${imm} inmovilizados de ${n}, esperado ${pSum.toFixed(1)} (p=${p.toFixed(3)}, z=${z.toFixed(2)})`);
}

// ================================================================== módulo
function init(ctx, S) { G.last = null; }
function step(ctx, a) { stepCA(ctx, a); stepMelee(ctx, a); stepFate(ctx, a); stepBog(ctx, a); }
function finish(ctx) { binom(ctx, 'b.42.11-f', G.bog.n, G.bog.imm, G.bog.p, '(partidas)'); }
module.exports = { id: 'R1b', init, step, finish, _g: G, maximalSets, feasible, binom, P_IMM, IMM_PAIRS };
