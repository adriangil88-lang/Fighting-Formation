'use strict';
// G.P — Zonas de despliegue (60.5, 'Deployment' de cada escenario): conjuntos permitidos escritos desde el texto vs hexes ofrecidos por el motor.
// Ataca los límites sc*-place, sc*-dep-*, 60.5-a. Salida: violaciones (contraste exacto) o -WEAK (subconjunto).
const path = require('path'), ROOT = path.join(__dirname, '..', '..', '..');
const R = require(ROOT + '/engine/rules'), G = require('../lib/g_core');
let bad = 0, ok = 0, weak = 0; const log = [];
const edge = (map, h) => G.geo(map).nb[h].length < 6;
const all = (map) => Object.keys(G.geo(map).m);
const num = (h) => +h.match(/\d+/)[0], let_ = (h) => h.match(/^[A-Z]+/)[0];
function within(map, hs, n) { return all(map).filter((h) => hs.some((o) => G.dist(map, o, h) <= n)); }
// sc -> force index -> {set} | {sub} (sólo subconjunto) | null
function allowed(sc, f, S) {
  const map = S.map, A = all(map), NE = A.filter((h) => !edge(map, h)), obj = A.filter((h) => G.ter(map).hexes[h].objective);
  const E = (...l) => ({ set: new Set(l) });
  switch (sc) {
    case 1: if (f === 0) return E('M8', 'N8', 'O8', 'P8', 'Q8', 'R8'); return null;
    case 2: if (f === 0) return { set: new Set(within(map, obj, 5).filter((h) => !edge(map, h))) }; if (f === 1) return { sub: new Set(A.filter((h) => edge(map, h))) }; return null;
    case 3: if (f === 0) return { set: new Set(NE) }; return null;
    case 4: if (f === 1) return { set: new Set(NE) }; return null;
    case 6: if (f === 1) return { set: new Set(NE) }; if (f === 2) return { sub: new Set(A.filter((h) => edge(map, h))) }; return null;
    case 7: { const m = { 1: ['A2', 'A3', 'A4'], 2: ['D11', 'E11', 'F11'], 3: ['I1', 'J1', 'K1'], 6: ['H5', 'J5', 'J6', 'K6'] }; return m[f] ? { set: new Set(m[f]) } : null; }
    case 9: if (f === 3 || f === 4) return { set: new Set(A.filter((h) => num(h) !== 12)) }; return { sub: new Set(A.filter((h) => edge(map, h))) };
    case 10: { const c = (x) => x.charCodeAt(0); if (f === 0 || f === 1) return { set: new Set(A.filter((h) => let_(h) >= 'A' && let_(h) <= 'B')) }; if (f === 3) return { set: new Set(A.filter((h) => let_(h) >= 'D' && let_(h) <= 'R')) }; return null; }
    case 11: if (f === 10) return E('R21'); return null;
    case 12: if (f === 7) return E('O23', 'O24', 'P24'); if (f >= 5 && f <= 6) return { set: new Set(NE) }; if (f >= 1 && f <= 4) return { sub: new Set(NE) }; return null;
    case 5: if (f === 2) return { sub: new Set(A.filter((h) => edge(map, h))) }; return null; // US I Bn: "green map edge hexes labeled US Entry A/B"
    case 13: { const E0 = A.filter((h) => edge(map, h)); const ed = (h) => Math.min(...E0.map((e) => G.dist(map, e, h)));
      if (f >= 7) return { set: new Set(A.filter((h) => ed(h) >= 3)) }; // GE: "any hexes not within two hexes of a map edge"
      return { sub: new Set(E0) }; } // US: a lo largo del área de entrada (dos bordes junto a la esquina elegida)
    case 8: if (f <= 4) return { sub: new Set(NE) }; if (f === 6 || f === 7) return { sub: new Set(NE) }; return null;
    default: return null;
  }
}
for (let sc = 0; sc <= 13; sc++) {
  const S = R.createState(sc, { seed: 1 }); if (S.phase !== 'placement') continue;
  const sd = require(ROOT + `/data/scenarios/s${sc}.json`);
  // ofertas por unidad (de ambos bandos: se recorre la colocación completa eligiendo siempre la primera oferta de cada unidad para avanzar)
  const offers = {}; let st = S, guard = 0;
  while (st.phase === 'placement' && guard++ < 400) {
    const side = R.toAct(st), la = R.legalActions(st, side); if (!la.length) break;
    for (const a of la) if (a.type === 'deploy') { (offers[a.unit] = offers[a.unit] || new Set()).add(a.hex); }
    const a = la.find((x) => x.type === 'deploy') || la[0]; const r = R.apply(st, a, null, { validate: true }); if (!r.ok) break; st = r.state;
    // el motor puede ofrecer cada unidad varias veces; se registra sólo la primera oferta completa
  }
  const byF = {};
  for (const [id, set] of Object.entries(offers)) { const u = S.units[id]; if (!u) continue; (byF[u.force] = byF[u.force] || []).push({ id, key: u.key, set }); }
  for (const f of Object.keys(byF).map(Number)) {
    const al = allowed(sc, f, S); if (!al) continue;
    const g = sd.forces[f] ? sd.forces[f].group.slice(0, 20) : '?';
    for (const o of byF[f]) {
      const extra = [...o.set].filter((h) => !(al.set || al.sub).has(h));
      if (extra.length) { bad++; log.push(`✗ GP.sc${sc}-f${f} ${g} ${o.key}: ofrece ${extra.length} hexes fuera de zona (${extra.slice(0, 5)})`); continue; }
      if (al.set) { const miss = [...al.set].filter((h) => !o.set.has(h)); const hard = miss.filter((h) => { const t = G.ter(S.map).hexes[h]; const d = G.UNITS[o.key]; const imp = d.kind === 'veh' && (t.type === 'building' || t.type === 'woods' || t.type === 'commTrench') && t.centerOnArtwork !== false; return !imp; });
        if (hard.length && hard.length > 2 + 0.05 * al.set.size) { bad++; log.push(`✗ GP.sc${sc}-f${f} ${g} ${o.key}: faltan ${hard.length}/${al.set.size} hexes de la zona (${hard.slice(0, 6)})`); } else { ok++; } }
      else weak++;
    }
  }
}
console.log(`G.P zonas: ${ok} ok, ${weak} subconjunto (WEAK), ${bad} violaciones`); for (const l of log.slice(0, 40)) console.log(l); process.exit(bad ? 1 : 0);
