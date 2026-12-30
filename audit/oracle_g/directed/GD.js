'use strict';
// G.D — Duelos construidos: estados fabricados (unidad atacante + objetivo a distancia/orientación elegidas) jugados con una política guionizada
// y juzgados por los mismos módulos G que las campañas. Ataca acciones raras que el azar casi nunca produce: HEAT, APCR, LMG, flanco de vehículo, columna.
const D = require('../lib/g_drive'); const { R, C } = D;
const G = require('../lib/g_core');
let found = {}, tried = 0;
function setup(sc, seed, A, aKey, aSide, aFace, B, bKey, bFace) {
  const S = D.playable(sc, seed);
  for (const u of C.unitList(S)) if (u.loc === 'map' && !u.hidden) { /* se dejan: ruido, pero el duelo se hace en hexes libres */ }
  const ua = C.spawnUnit(S, aKey, aSide, A, { facing: aFace, loc: 'map' }); const bSide = aSide === 'US' ? 'GE' : 'US';
  const ub = C.spawnUnit(S, bKey, bSide, B, { facing: bFace, loc: 'map' });
  if (C.isVeh(ua)) C.settleColumn(S, ua); if (C.isVeh(ub)) C.settleColumn(S, ub);
  S.phase = 'play'; S.placement = null; S.pending = null; S.order = null; S.turnEnd = null;
  S.matrix = new Array(11).fill(0); S.matrix[2] = 3; S.init = aSide === 'US' ? 8 : -8; S.fate = aSide === 'US' ? 'GE' : 'US'; // el rival conserva Fate
  return { S, ua, ub };
}
function duel(label, sc, aKey, aSide, bKey, want, dists, seedBase) {
  const base = D.playable(sc, 1); const hs = Object.keys(G.geo(base.map).m); const MAX = 40;
  for (let seed = seedBase; seed < seedBase + MAX; seed++) {
    tried++;
    const A = hs[(seed * 37) % hs.length]; const d = dists[seed % dists.length]; const cand = hs.filter((h) => G.dist(base.map, A, h) === d); if (!cand.length) continue;
    const B = cand[(seed * 11) % cand.length]; const { S, ua } = setup(sc, seed, A, aKey, aSide, seed % 6, B, want.target, (seed * 5) % 6);
    let seen = false;
    const pol = (st, side, la) => {
      if (side !== aSide) return la.find((a) => /pass/i.test(a.type)) || null;
      const f = la.find((a) => a.type === 'fire' && a.unit === ua.id && (want.special ? a.special === want.special : true) && (!want.ammo || a.ammo === want.ammo));
      if (f) return f; const ac = la.find((a) => a.type === 'activate' && a.unit === ua.id); if (ac) return ac;
      const go = la.find((a) => a.type === 'giveOrder' && a.order === 'Fire'); if (go) return go;
      return la.find((a) => a.type === 'begin' || a.type === 'endOrder') || null; };
    const r = D.drive(S, pol, { sc, seed, max: 12, tag: `GD ${label} sc${sc} seed${seed} ${A}->${B}`, stop: (st) => st.__done });
    // ¿hubo disparo con el especial buscado?
    for (const k of Object.keys(D.checked)) if (want.chk && k === want.chk) seen = D.checked[k] > (found[label] || 0);
    if (want.chk) found[label] = D.checked[want.chk] || 0;
    void seen; void r;
  }
}
duel('HEAT', 11, 'US_M4A3_105', 'US', 'GE_Pz_IV_H', { special: 'HEAT', ammo: 'AP', target: 'GE_Pz_IV_H', chk: 'GF.44.1-a' }, [1, 2, 3, 4], 100);
duel('APCR', 11, 'US_M10_GMC', 'US', 'GE_Pz_IV_H', { special: 'APCR', ammo: 'AP', target: 'GE_Pz_IV_H', chk: 'GF.44.1-a' }, [1, 2, 3, 5, 7, 8], 200);
duel('flanco', 11, 'GE_Pz_IV_H', 'GE', 'US_M4A3', { ammo: 'AP', target: 'US_M4A3', chk: 'GF.34.15-z' }, [2, 3, 4], 300);
duel('LMG', 11, 'US_Rifle', 'US', 'GE_Rifle', { special: 'LMG', ammo: 'HE', target: 'GE_Rifle', chk: 'GF.34.12-a' }, [3, 4, 5], 400);
const n = D.report();
const need = { 'GF.44.1-a': 5, 'GF.34.15-z': 10 }; let miss = 0;
for (const [k, v] of Object.entries(need)) { const c = D.checked[k] || 0; if (c < v) { console.log(`✗ GD.cobertura ${k}: sólo ${c} comprobaciones (<${v}): el duelo no llegó a producirse`); miss++; } }
console.log(`G.D duelos: ${tried} estados, ${Object.keys(D.checked).length} IDs comprobados, HEAT/APCR ${D.checked['GF.44.1-a'] || 0}, flanco ${D.checked['GF.34.15-z'] || 0}, violaciones ${n}`);
process.exit(n || miss ? 1 : 0);
