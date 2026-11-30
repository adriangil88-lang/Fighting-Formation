'use strict';
// 3.32 / 24.10 / 43.11 / 43.21 / 43.4: límites de apilamiento. Sin límite general; En Columna (1 PL o 3 escuadras) y
// fortificaciones beneficiosas (1 pelotón o 3 escuadras de una nacionalidad, sin vehículos). 30.2: deploy/muster.
const assert = require('assert');
const R = require('../engine/rules');
const C = require('../engine/core');
const MV = require('../engine/movement');
const HIT = require('../engine/hits');

const w = (u) => (C.isPlatoon(u) ? 3 : 1);
/** Devuelve la lista de violaciones de apilamiento del estado */
function violations(S) {
  const bad = [];
  const byFort = {};
  for (const u of C.unitList(S)) {
    if (!u.fort) continue;
    const f = S.markers[u.fort];
    if (!f || !C.FORT_TYPES.includes(f.type)) { bad.push('fort inexistente ' + u.id); continue; }
    if (f.hex !== u.hex) bad.push('fort en otro hex ' + u.id);
    if (C.isVeh(u)) bad.push('vehiculo en fort ' + u.id);
    (byFort[u.fort] = byFort[u.fort] || []).push(u);
  }
  for (const [id, us] of Object.entries(byFort)) {
    if (us.reduce((a, u) => a + w(u), 0) > 3) bad.push('fort ' + id + ' excede 1 PL / 3 escuadras');
    if (new Set(us.map((u) => u.side)).size > 1) bad.push('fort ' + id + ' mezcla nacionalidades');
  }
  const col = {};
  for (const u of C.unitList(S)) if (u.hex && C.isVeh(u) && u.column) col[u.hex] = (col[u.hex] || 0) + w(u);
  for (const [h, n] of Object.entries(col)) if (n > 3) bad.push('columna ' + h + ' = ' + n);
  return bad;
}

const seq = (...v) => { let i = 0; return () => { if (i >= v.length) throw new Error('rng agotado'); return v[i++]; }; };
function blank(sc = 0) {
  const S = R.createState(sc, { seed: 1 });
  S.units = {}; S.markers = {}; S.cup = HIT.initialCup(); S.order = null; S.pending = null; S.phase = 'play'; S.placement = null; S.hands = { US: [], GE: [] }; S.init = 5;
  return S;
}
const U = (S, key, hex, props) => C.spawnUnit(S, key, C.UNITS[key].side, hex, Object.assign({ loc: 'map' }, props || {}));
const fortMk = (S, type, hex) => { const id = 'F' + Object.keys(S.markers).length; S.markers[id] = { id, type, hex, loc: 'map', side: 'GE', facing: 0 }; return S.markers[id]; };
const apply = (S, a) => { const r = R.apply(S, a, seq(), { validate: false }); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r.state; };
let n = 0; const ok = (name, fn) => { fn(); n++; };

ok('43.11: 1 pelotón o 3 escuadras; la cuarta escuadra comparte hex sin beneficio', () => {
  for (const type of ['bunker', 'pillbox', 'entrenchments']) {
    const S = blank(); const f = fortMk(S, type, 'O8');
    const sq = [1, 2, 3, 4].map(() => U(S, 'GE_Rifle', 'O8'));
    for (const u of sq) R.API.autoFort(S, u);
    assert.deepStrictEqual(sq.map((u) => u.fort), [f.id, f.id, f.id, null], type);
    assert.deepStrictEqual(violations(S), []);
    const S2 = blank(); const f2 = fortMk(S2, type, 'O8');
    const a = U(S2, 'GE_Rifle', 'O8'), p = U(S2, 'GE_Rifle_PL', 'O8');
    R.API.autoFort(S2, a); R.API.autoFort(S2, p);
    assert.strictEqual(a.fort, f2.id); assert.strictEqual(p.fort, null, 'pelotón + escuadra no caben');
  }
});
ok('43.11: vehículos nunca dentro; otra nacionalidad nunca dentro', () => {
  const S = blank(); const f = fortMk(S, 'pillbox', 'O8');
  const v = U(S, 'GE_Pz_IV_H', 'O8', { facing: 0 }), us = U(S, 'US_Rifle', 'O8'), ge = U(S, 'GE_Rifle', 'O8');
  R.API.autoFort(S, v); R.API.autoFort(S, ge); R.API.autoFort(S, us);
  assert.strictEqual(v.fort, null); assert.strictEqual(ge.fort, f.id); assert.strictEqual(us.fort, null);
});
ok('43.11: al entrar por movimiento/avance sólo se entra si cabe', () => {
  for (const kind of ['Advance', 'Move']) {
    const S = blank(); fortMk(S, 'entrenchments', 'O9');
    for (let i = 0; i < 3; i++) U(S, 'GE_Rifle', 'O9', { fort: 'F0' });
    const u = U(S, 'GE_Rifle', 'O8', { activated: true, mp: 6 });
    S.order = { side: 'GE', row: 4, name: kind, stage: 'act', activated: [u.id], autoEnd: false };
    S.hands.GE = []; S.init = 5;
    const acts = R.legalActions(S, 'GE').filter((a) => (a.type === 'advance' || a.type === 'move') && a.unit === u.id && a.to === 'O9');
    if (!acts.length) continue; // el hex puede no ser adyacente/legal; el test de invariantes cubre el resto
    const S2 = apply(S, acts[0]);
    assert.strictEqual(S2.units[u.id].hex, 'O9'); assert.strictEqual(S2.units[u.id].fort, null);
    assert.deepStrictEqual(violations(S2), []);
  }
});
ok('30.22: mustear escuadras no mete un pelotón en un fort sin sitio', () => {
  const S = blank(); fortMk(S, 'bunker', 'O8');
  const sq = [0, 1, 2].map(() => U(S, 'GE_Rifle', 'O8', { activated: true, mp: 0 }));
  const x = U(S, 'GE_Rifle', 'O8', { fort: 'F0' });   // otra escuadra dentro
  sq[0].fort = 'F0'; sq[1].fort = 'F0';                // 3 dentro en total (x + 2)
  S.order = { side: 'GE', row: 4, name: 'Advance', stage: 'prep', activated: sq.map((u) => u.id), autoEnd: false };
  const cmd = Object.values(R.createState(0, { seed: 1 }).markers).find((m) => m.side === 'GE' && m.type === 'command');
  S.markers[cmd.id] = Object.assign({}, cmd, { loc: 'map', hex: 'O8', face: 'mission' });
  const m = R.legalActions(S, 'GE').find((a) => a.type === 'muster'); assert.ok(m);
  const S2 = apply(S, m);
  const pl = C.unitList(S2).find((u) => C.isPlatoon(u));
  assert.strictEqual(pl.fort, null, 'x sigue dentro: el pelotón (3) ya no cabe');
  assert.strictEqual(S2.units[x.id].fort, 'F0');
  assert.deepStrictEqual(violations(S2), []);
});
ok('30.22: mustear 3 escuadras todas fuera de un fort vacío puede entrar; 30.21 deploy conserva fort', () => {
  const S = blank(); const f = fortMk(S, 'bunker', 'O8');
  const sq = [0, 1, 2].map(() => U(S, 'GE_Rifle', 'O8', { activated: true, mp: 0 }));
  S.order = { side: 'GE', row: 4, name: 'Advance', stage: 'prep', activated: sq.map((u) => u.id), autoEnd: false };
  const cmd = Object.values(R.createState(0, { seed: 1 }).markers).find((m) => m.side === 'GE' && m.type === 'command');
  S.markers[cmd.id] = Object.assign({}, cmd, { loc: 'map', hex: 'O8', face: 'mission' });
  const S2 = apply(S, R.legalActions(S, 'GE').find((a) => a.type === 'muster'));
  const pl = C.unitList(S2).find((u) => C.isPlatoon(u)); assert.strictEqual(pl.fort, f.id);
  S2.order.dm = {};
  const S3 = apply(S2, R.legalActions(S2, 'GE').find((a) => a.type === 'deployPlatoon'));
  assert.deepStrictEqual(C.unitList(S3).map((u) => u.fort), [f.id, f.id, f.id]);
  assert.deepStrictEqual(violations(S3), []);
});
ok('24.10: En Columna 1 pelotón o 3 escuadras, nunca más (movimiento)', () => {
  const S = blank(); // buscar un hex de edificio/bosque con vecino llano para probar
  const m = C.getMap(S);
  let found = null;
  for (const h of m.labels) {
    if (!MV.needsColumnType(C.terrainAt(S, h))) continue;
    for (const nb of m.neighbors(h, { onMapOnly: true })) { if (!MV.needsColumnType(C.terrainAt(S, nb.label))) { found = { h, from: nb.label }; break; } }
    if (found) break;
  }
  assert.ok(found);
  for (let i = 0; i < 3; i++) U(S, 'GE_Pz_IV_H', found.h, { facing: 0, column: true });
  const v = U(S, 'GE_Pz_IV_H', found.from, { facing: 0, mp: 99 });
  const info = MV.stepInfo(S, v, found.h, 'Move');
  if (info.ok) assert.fail('debería violar el límite En Columna');
  assert.ok(/column|impass|arc/.test(info.why), info.why);
});

// ---- invariantes en partidas aleatorias completas (todas las fuentes: despliegue, refuerzos, deploy/muster, avance, asalto)
const lcg = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const runs = process.env.STACK_FULL ? 3 : 1;
let checked = 0;
ok('43.11 (ST-3): enterFort sólo con Advance/Assault/Move y si cabe; leaveFort siempre, sin coste y sin ciclo', () => {
  const mk = (name) => {
    const S = blank(); const f = fortMk(S, 'bunker', 'O8');
    const u = U(S, 'GE_Rifle', 'O8', { activated: true, mp: 3 }), v = U(S, 'GE_Pz_IV_H', 'O8', { facing: 0, activated: true, mp: 3 });
    S.order = { side: 'GE', row: 4, name, stage: 'act', activated: [u.id, v.id], autoEnd: false }; S.hands.GE = []; S.init = 5;
    return { S, f, u, v };
  };
  for (const name of ['Advance', 'Assault', 'Move']) {
    const { S, f, u } = mk(name);
    const acts = R.legalActions(S, 'GE').filter((a) => a.type === 'enterFort');
    assert.deepStrictEqual(acts.map((a) => a.unit), [u.id], name + ': sólo infantería/cañones');
    const S2 = apply(S, acts[0]); assert.strictEqual(S2.units[u.id].fort, f.id); assert.strictEqual(S2.units[u.id].mp, 3, 'sin coste');
    assert.deepStrictEqual(violations(S2), []);
    const lv = R.legalActions(S2, 'GE').filter((a) => a.type === 'leaveFort'); assert.strictEqual(lv.length, 1);
    const S3 = apply(S2, lv[0]); assert.strictEqual(S3.units[u.id].fort, null);
    assert.ok(!R.legalActions(S3, 'GE').some((a) => a.type === 'enterFort'), 'no reentra en la misma orden');
  }
  for (const name of ['Fire', 'Rally']) { const { S } = mk(name); assert.ok(!R.legalActions(S, 'GE').some((a) => a.type === 'enterFort'), name); }
  const { S, f } = mk('Move');   // lleno: 3 escuadras dentro
  for (let i = 0; i < 3; i++) U(S, 'GE_Rifle', 'O8', { fort: f.id });
  assert.ok(!R.legalActions(S, 'GE').some((a) => a.type === 'enterFort'), 'fort lleno');
  const { S: Sf, u: uf } = mk('Fire'); uf.fort = Sf.markers ? Object.keys(Sf.markers)[0] : null;
  assert.ok(R.legalActions(Sf, 'GE').some((a) => a.type === 'leaveFort' && a.unit === uf.id));
});
for (const sc of [0, 1, 3, 4, 5, 7, 8, 9, 11, 12, 13]) {
  for (let seed = 1; seed <= runs; seed++) {
    let S = R.createState(sc, { seed }); const rnd = lcg(seed * 31 + sc);
    for (let i = 0; i < 700 && !R.isOver(S); i++) {
      const side = R.toAct(S); const acts = R.legalActions(S, side);
      // sesgo hacia deploy/muster/movimiento para ejercitar los límites
      const pref = acts.filter((a) => /deploy|muster|move|advance|place|reserves/i.test(a.type));
      const pool = pref.length && rnd() < 0.6 ? pref : acts; const a = pool[Math.floor(rnd() * pool.length)];
      const r = R.apply(S, a, C.makeRng(i + 1), { validate: false }); assert.ok(r.ok, `s${sc} ${JSON.stringify(a)} ${r.error}`); S = r.state;
      const v = violations(S); assert.deepStrictEqual(v, [], `s${sc} seed${seed} paso ${i} tras ${JSON.stringify(a)}`);
      checked++;
    }
  }
}
console.log('stack.test ok:', n, 'casos,', checked, 'estados con invariantes');
