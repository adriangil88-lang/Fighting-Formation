'use strict';
const a = require('assert');
const H = require('../engine/hex');
const L = require('../engine/los');

// Fila horizontal H0..H(n-1) (E = +q). over: {H2:{type,level,road,roadSides,craters}}, edges: {"H1|H2":"bocage"}
function row(n, over = {}, edges = {}, extra = {}) {
  const hexes = {};
  for (let i = 0; i < n; i++) hexes['H' + i] = { q: i, r: 0, t: over['H' + i] };
  return H.fromAxial(Object.assign({ hexes, edges }, extra));
}
const los = (m, x, y, o) => L.hasLOS(m, x, y, o);

// ---------- 23.1: básicos
{
  const m = row(6);
  const r = los(m, 'H0', 'H5');
  a.equal(r.los, true); a.equal(r.hindrance, 1); a.equal(r.distance, 5); a.equal(r.reason, 'clear');
  a.equal(los(m, 'H0', 'H0').los, true);               // mismo hex (melé): trivial
  a.equal(los(m, 'H0', 'H1').los, true);               // adyacente
}
// 23.1 unidades intermedias no bloquean: (el motor no pasa unidades a hasLOS) -> no hay API que las admita
// 23.1 obstáculo en hex origen/destino no afecta
{
  const m = row(4, { H0: { type: 'woods' }, H3: { type: 'building' } });
  a.equal(los(m, 'H0', 'H3').los, true);
}
// ---------- 23.2 obstáculos / 23.3 hindrances (24.4 chart)
for (const t of ['woods', 'building']) {
  const m = row(5, { H2: { type: t } });
  const r = los(m, 'H0', 'H4'); a.equal(r.los, false); a.equal(r.reasonCode, 'obstacle'); a.equal(r.blockedAt, 'H2');
  a.equal(los(m, 'H4', 'H0').los, false);              // reciprocidad
  a.equal(los(m, 'H0', 'H2').los, true);               // el obstáculo es el hex objetivo: se ve
}
{
  const m = row(5, { H1: { type: 'rough' } }); a.equal(los(m, 'H0', 'H4').hindrance, 2);
  const m2 = row(5, { H1: { type: 'rough' }, H2: { type: 'rough' }, H3: { type: 'rough' } }); a.equal(los(m2, 'H0', 'H4').hindrance, 2); // 23.32 no acumulativo
  const m3 = row(5, { H1: { type: 'rough' }, H3: { type: 'field' } }); a.equal(los(m3, 'H0', 'H4').hindrance, 3);              // el mayor
  const m4 = row(5, { H0: { type: 'field' }, H4: { type: 'field' } }); a.equal(los(m4, 'H0', 'H4').hindrance, 1);             // extremos no cuentan
  const m5 = row(5, { H2: { type: 'commTrench' } }); a.equal(los(m5, 'H0', 'H4').hindrance, 1);                                // clear
  const m6 = row(5, { H2: { craters: true } }); a.equal(los(m6, 'H0', 'H4').hindrance, 1);                                     // 42.4 clear
}
// ---------- 23.1 tipo de hex vale para todo el hex; 23.3 hexes rozados
{
  // línea A(0,0)->B(2,-1) corre a lo largo del hexside E(1,0)|NE(1,-1)
  const mk = (e, n) => H.fromAxial({ hexes: { A: { q: 0, r: 0 }, B: { q: 2, r: -1 }, E: { q: 1, r: 0, t: e }, N: { q: 1, r: -1, t: n } } });
  const W = { type: 'woods' };
  a.equal(los(mk(W, W), 'A', 'B').los, false);          // ambos contiguos bloquean
  a.equal(los(mk(W, {}), 'A', 'B').los, true);          // sólo uno: benefit of the doubt al sighter
  a.equal(los(mk(W, {}), 'B', 'A').los, true);
  a.equal(los(mk({ type: 'field' }, {}), 'A', 'B').hindrance, 1);
  a.equal(los(mk({ type: 'field' }, { type: 'field' }), 'A', 'B').hindrance, 3);
  // hexside cubierto íntegramente por arte de edificio: el hex que lo cubre bloquea solo
  const m = H.fromAxial({ hexes: { A: { q: 0, r: 0 }, B: { q: 2, r: -1 }, E: { q: 1, r: 0, t: W }, N: { q: 1, r: -1 } }, fullArtworkSides: { E: ['NW'] } });
  // E(1,0): su vecino NW es (1,-1)=N
  a.equal(los(m, 'A', 'B').los, false);
  // vértice: sólo se toca un punto -> ignorado. A(0,0)->(2,1)? rozar vértice: dirección 30º inferior pasa por hexside; usamos (1,1)... línea hacia SE pura = centro a centro adyacente
  const m2 = H.fromAxial({ hexes: { A: { q: 0, r: 0 }, B: { q: 3, r: -1 }, C: { q: 1, r: 0, t: W }, D: { q: 2, r: -1, t: W }, X: { q: 1, r: -1 }, Y: { q: 2, r: 0 } } });
  // A->B vector (3√3/2... ) cruza C y D por dentro
  a.equal(los(m2, 'A', 'B').los, false);
}
// ---------- 42.1/42.8 hexsides: bocage 5, tank obstacle 2, wall 4; no si el hexside es de sighter/target; stream/trench clear
{
  const m = row(5, {}, { 'H1|H2': 'bocage' });
  a.equal(los(m, 'H0', 'H4').hindrance, 5);
  a.equal(los(m, 'H4', 'H0').hindrance, 5);
  a.equal(los(m, 'H1', 'H4').hindrance, 1);             // hexside de la casilla del sighter
  a.equal(los(m, 'H0', 'H2').hindrance, 1);             // hexside del hex objetivo
  a.equal(los(m, 'H0', 'H2').cover.hexside.value, 4);   // pero da cover 4 vs fuego directo que lo cruza al entrar
  a.equal(los(m, 'H0', 'H2').cover.best, 4);
  a.equal(los(m, 'H0', 'H1').cover.hexside, null);      // el hexside no es el de entrada al objetivo H1->H2... es el de H1|H2, no el de H0|H1
  const t = row(5, {}, { 'H2|H3': 'tankObstacle' });
  a.equal(los(t, 'H0', 'H4').hindrance, 2); a.equal(los(t, 'H0', 'H3').cover.hexside.value, 1);
  const w = row(5, {}, { 'H2|H3': 'wall' }); a.equal(los(w, 'H0', 'H4').hindrance, 4);
  const s = row(5, {}, { 'H2|H3': 'stream', 'H1|H2': 'trench' }); a.equal(los(s, 'H0', 'H4').hindrance, 1);
  // bocage + field: no acumulativo, manda el mayor
  const bf = row(5, { H3: { type: 'field' } }, { 'H1|H2': 'bocage' }); a.equal(los(bf, 'H0', 'H4').hindrance, 5);
  const fb = row(5, { H3: { type: 'field' } }, {}); a.equal(los(fb, 'H0', 'H4').hindrance, 3);
  // fuego a lo largo del propio hexside con bocage entre dos hexes intermedios (graze): hindrance 5
  const g = H.fromAxial({ hexes: { A: { q: 0, r: 0 }, B: { q: 2, r: -1 }, E: { q: 1, r: 0 }, N: { q: 1, r: -1 } }, edges: { 'E|N': 'bocage' } });
  a.equal(los(g, 'A', 'B').hindrance, 5);
}
// ---------- 24.8 carretera
{
  const road = { type: 'woods', road: true, roadSides: ['W', 'E'] };
  a.equal(los(row(5, { H2: road }), 'H0', 'H4').los, true);                       // a lo largo de la carretera
  a.equal(los(row(5, { H2: { type: 'woods', road: true, roadSides: ['NW', 'SE'] } }), 'H0', 'H4').los, false); // carretera cruzada: terreno normal
  a.equal(los(row(5, { H2: { type: 'field', road: true, roadSides: ['W', 'E'] } }), 'H0', 'H4').hindrance, 1);
}
// ---------- Smoke (8.2, 23.33)
{
  const m = row(5);
  a.equal(los(m, 'H0', 'H4', { smoke: { H2: 5 } }).hindrance, 5);
  a.equal(los(m, 'H0', 'H4', { smoke: { H2: 2 } }).hindrance, 2);
  a.equal(los(m, 'H0', 'H4', { smoke: { H0: 5 } }).hindrance, 5);   // en el hex del sighter también
  a.equal(los(m, 'H0', 'H4', { smoke: { H4: 5 } }).hindrance, 5);
  a.equal(los(m, 'H0', 'H0', { smoke: { H0: 5 } }).hindrance, 5);   // melé
  const w = row(5, { H1: { type: 'field' } }); a.equal(los(w, 'H0', 'H4', { smoke: { H3: 2 } }).hindrance, 3); // max, no suma
  // Smoke no bloquea (sólo hinders) y se ve a través de un hex con Smoke aunque haya woods en otro
  // roce: Smoke en hex rozado
  const g = H.fromAxial({ hexes: { A: { q: 0, r: 0 }, B: { q: 2, r: -1 }, E: { q: 1, r: 0 }, N: { q: 1, r: -1 } } });
  a.equal(los(g, 'A', 'B', { smoke: { E: 5 } }).hindrance, 5);
}
// ---------- Elevación 24.5x
{
  // nivel 1 intermedio entre dos hexes a nivel 0 -> cresta bloquea (24.513)
  a.equal(los(row(5, { H2: { level: 1 } }), 'H0', 'H4').los, false);
  // desde colina (L1) mirando abajo: el primer hex debe ser inferior (cresta en el propio hex)
  let m = row(6, { H0: { level: 1 } });
  let r = los(m, 'H0', 'H5'); a.equal(r.los, true); a.equal(r.elevation.fpMod, 2);          // 24.56 +2 disparando hacia abajo
  a.equal(los(m, 'H5', 'H0').elevation.fpMod, -2);                                          // -2 hacia arriba
  m = row(6, { H0: { level: 1 }, H1: { level: 1 } });
  a.equal(los(m, 'H0', 'H5').los, false);                                                    // meseta: sin cresta en su hex
  a.equal(los(m, 'H0', 'H1').los, true);
  // hacia arriba: sólo al hex cresta inicial de cada nivel (24.512)
  m = row(6, { H2: { level: 1 }, H3: { level: 1 } });
  a.equal(los(m, 'H0', 'H2').los, true);
  a.equal(los(m, 'H0', 'H3').los, false);
  // nivel 2 sobre nivel 1: unidad en L2 ve más allá de L2 sólo si L>=2 (ejemplo 24.512)
  m = row(7, { H0: { level: 2 }, H1: { level: 2 }, H2: { level: 3 }, H3: { level: 3 }, H4: { level: 4 } });
  a.equal(los(m, 'H0', 'H4').los, true);   // detrás de L3 sólo se ve L4 (cresta inicial)
  m = row(7, { H0: { level: 2 }, H1: { level: 2 }, H2: { level: 3 }, H3: { level: 3 } });
  a.equal(los(m, 'H0', 'H3').los, false);  // L3 detrás de L3: no
  // ejemplo 24.513: L1 no ve L1 más allá de L2
  m = row(5, { H0: { level: 1 }, H2: { level: 2 }, H4: { level: 1 } });
  a.equal(los(m, 'H0', 'H4').los, false);
  // misma altura: colina ve a colina sobre terreno bajo (incl. obstáculos y hindrances bajos) 24.52/24.54
  m = row(6, { H0: { level: 1 }, H5: { level: 1 }, H2: { type: 'woods' }, H3: { type: 'field' } });
  r = los(m, 'H0', 'H5'); a.equal(r.los, true); a.equal(r.hindrance, 1);
  // ...pero un hindrance en una colina entre dos colinas del mismo nivel sí cuenta
  m = row(6, { H0: { level: 1 }, H1: { level: 1 }, H2: { level: 1, type: 'field' }, H3: { level: 1 }, H5: { level: 1 } });
  a.equal(los(m, 'H0', 'H5').hindrance, 3);
  // y un obstáculo a ese nivel bloquea
  m = row(6, { H0: { level: 1 }, H1: { level: 1 }, H2: { level: 1, type: 'woods' }, H3: { level: 1 }, H5: { level: 1 } });
  a.equal(los(m, 'H0', 'H5').los, false);
  // hindrance a nivel inferior no afecta al extremo más alto (24.54)
  m = row(5, { H0: { level: 1 }, H2: { type: 'field' } });
  a.equal(los(m, 'H0', 'H4').hindrance, 1);
  // 24.53 blind hex: L1 sobre edificio L0 -> no se ve el hex inmediatamente detrás, sí el siguiente
  m = row(6, { H0: { level: 1 }, H2: { type: 'building' } });
  a.equal(los(m, 'H0', 'H2').los, true);
  a.equal(los(m, 'H0', 'H3').los, false); a.equal(los(m, 'H0', 'H3').reasonCode, 'blind');
  a.equal(los(m, 'H3', 'H0').los, false);   // reciprocidad
  a.equal(los(m, 'H0', 'H4').los, true);
  // 24.53 ejemplo 1: suelo ve sobre edificio de depresión salvo el hex directamente detrás (a nivel -1)
  m = row(6, { H2: { type: 'building', level: -1 }, H3: { level: -1 } });
  a.equal(los(m, 'H0', 'H3').los, false);
  a.equal(los(m, 'H0', 'H4').los, true);
  // ...si el hex detrás es de nivel 0 sí se ve
  m = row(6, { H2: { type: 'building', level: -1 } });
  a.equal(los(m, 'H0', 'H3').los, true);
  // 24.53 ejemplo 2: L1 ve sobre edificio L1 a L2+, salvo si el edificio está en el primer hex intermedio
  m = row(6, { H0: { level: 1 }, H1: { level: 1, type: 'building' }, H3: { level: 2 } });
  a.equal(los(m, 'H0', 'H3').los, false);
  m = row(6, { H0: { level: 1 }, H1: { level: 1 }, H2: { level: 1, type: 'building' }, H4: { level: 2 } });
  a.equal(los(m, 'H0', 'H4').los, true);
  a.equal(los(m, 'H4', 'H0').los, true);
  // depresión = nivel -1 real (24.5, 24.511-24.513 literal): sólo se ve desde/hacia el hex cresta del borde
  m = row(6, { H4: { level: -1 }, H5: { level: -1 } });
  a.equal(los(m, 'H0', 'H5').los, false);
  a.equal(los(m, 'H5', 'H0').los, false);
  a.equal(los(m, 'H3', 'H5').los, true);
  a.equal(los(m, 'H5', 'H3').los, true);
}
// ---------- cráteres 42.42 y fortificaciones 43.1-43.13
{
  const m = row(4);
  a.equal(los(m, 'H0', 'H3', { sighter: { insideCrater: true } }).los, false);
  a.equal(los(m, 'H0', 'H3', { target: { insideCrater: true } }).los, false);
  a.equal(los(m, 'H0', 'H0', { sighter: { insideCrater: true } }).los, true);
  // bunker mirando al E (facing 0): arco frontal = E, NE, SE
  a.equal(los(m, 'H0', 'H3', { sighter: { fort: 'bunker', facing: 'E' } }).los, true);
  const r = los(m, 'H3', 'H0', { sighter: { fort: 'bunker', facing: 'E' } });
  a.equal(r.los, false); a.equal(r.reasonCode, 'aperture');
  a.throws(() => los(m, 'H0', 'H3', { sighter: { fort: 'bunker' } }));
  // objetivo en bunker visto desde su flank: hay LOS al hex y cover alternativo 11 (bunker) / 8 (pillbox)
  // (bunker en H3 mirando al E: desde H0 (al W) se dispara a su flank; bunker en H0 mirando al E: H3 dispara a su frente)
  const rb = los(m, 'H0', 'H3', { target: { fort: 'bunker', facing: 'E' } });
  a.equal(rb.los, true); a.equal(rb.cover.fort.value, 11); a.equal(rb.cover.fort.flank, true); a.equal(rb.cover.best, 11);
  const rf = los(m, 'H3', 'H0', { target: { fort: 'bunker', facing: 'E' } });
  a.equal(rf.cover.fort.value, 8); a.equal(rf.cover.fort.flank, false);
  a.equal(los(m, 'H0', 'H3', { target: { fort: 'pillbox', facing: 'E' } }).cover.fort.value, 8);
  a.equal(los(m, 'H3', 'H0', { target: { fort: 'pillbox', facing: 'E' } }).cover.fort.value, 5);
  a.equal(los(m, 'H0', 'H3', { target: { fort: 'entrenchments' } }).cover.fort.value, 3);
  // cover no acumulativo: edificio (4) + entrenchments (3) = 4; bocage 4 vs woods 2 = 4
  const mb = row(4, { H3: { type: 'building' } });
  a.equal(los(mb, 'H0', 'H3', { target: { fort: 'entrenchments' } }).cover.best, 4);
  a.equal(los(row(4, { H3: { type: 'woods' } }, { 'H2|H3': 'bocage' }), 'H0', 'H3').cover.best, 4);
  // terrainOnly ignora fort/cráter (spotting con Command)
  a.equal(L.canSpot(m, 'H3', 'H0').los, true);
}
// ---------- cover por tipo y movimiento (24.3, 24.6)
{
  const cov = (t) => los(row(3, { H2: { type: t } }), 'H0', 'H2').cover;
  a.equal(cov('building').best, 4); a.equal(cov('commTrench').best, 3); a.equal(cov('woods').best, 2);
  a.equal(cov('rough').best, 1); a.equal(cov('field').best, 0); a.equal(cov('open').best, 0);
  a.equal(cov('open').moving, -1); a.equal(cov('woods').moving, 2); a.equal(cov('field').moving, 0);
}
// ---------- arcos de fuego (3.4, 34.121, 34.13)
{
  const m = row(5);
  const v = { facing: 'E', arc: 'strict' }, l = { facing: 'E', arc: 'loose' };
  const front = L.targetingArc(m, v, 'H0', 'H3'); a.equal(front.zone, 'front'); a.equal(front.diceMod, 0); a.equal(front.needsPivot, false);
  const sf = L.targetingArc(m, v, 'H3', 'H0'); a.equal(sf.zone, 'flank'); a.equal(sf.needsPivot, true); a.equal(sf.diceMod, -2); a.ok([2, 4].includes(sf.pivotFacing)); a.equal(sf.pivotSteps, 2); // minimo pivote: 2 hexsides (cualquiera cubre el W en su arco frontal)
  const lf = L.targetingArc(m, l, 'H3', 'H0'); a.equal(lf.diceMod, -1); a.equal(lf.needsPivot, false); a.equal(lf.pivotAlt.diceMod, -2);
  // el resultado de hasLOS incluye los lados de arco
  const r = los(m, 'H3', 'H0', { sighter: { facing: 'E' }, target: { facing: 'E' } });
  a.equal(r.arc.sighter, 'flank'); a.equal(r.arc.target, 'front'); // H3 está al E de H0, que mira al E
  // pivote corto: objetivo a NW con facing E -> pivotar 2 pasos? NW(4)... el primer facing que lo cubre
  const g = H.fromAxial({ hexes: { A: { q: 0, r: 0 }, B: { q: 0, r: -2 } } });
  const p = L.targetingArc(g, v, 'A', 'B'); a.equal(p.zone, 'flank'); a.ok(p.pivotSteps <= 2);
}
// ---------- sighting (6.3b)
{
  const m = row(5);
  a.equal(L.sightingRevealedByProximity(m, 'H2', ['H4']), false);
  a.equal(L.sightingRevealedByProximity(m, 'H2', ['H3']), true);
  a.equal(L.sightingRevealedByProximity(m, 'H2', ['H2']), true);
}
// ---------- mapas reales
{
  // Mapa 0: hex objetivo A2 (bosque). Reciprocidad de LOS sobre pares aleatorios (RNG determinista)
  let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (const n of [0, 2, 5, 7, 9, 11, 13]) {
    const m = H.loadMap(n);
    let blocked = 0, clear = 0, hind = 0;
    for (let i = 0; i < 600; i++) {
      const x = m.labels[Math.floor(rnd() * m.labels.length)], y = m.labels[Math.floor(rnd() * m.labels.length)];
      if (m.distance(x, y) > 14) continue;
      const r1 = L.hasLOS(m, x, y), r2 = L.hasLOS(m, y, x);
      a.equal(r1.los, r2.los, `map ${n} reciprocidad LOS ${x}-${y}: ${r1.reason} / ${r2.reason}`);
      if (r1.los) { a.equal(r1.hindrance, r2.hindrance, `map ${n} reciprocidad hindrance ${x}-${y}`); clear++; if (r1.hindrance > 1) hind++; } else blocked++;
      a.equal(r1.elevation.fpMod, -r2.elevation.fpMod);
    }
    a.ok(blocked > 0 && clear > 0, `map ${n}: debería haber LOS y no-LOS (${blocked}/${clear})`);
  }
  // adyacentes siempre con LOS salvo cráter; hexes adyacentes no hindrados por hexside propio
  const m = H.loadMap(5);
  for (const l of m.labels) for (const e of m.neighbors(l, { onMapOnly: true })) {
    const r = L.hasLOS(m, l, e.label);
    const lv = Math.abs((m.hexes[l].terrain.level) - (m.hexes[e.label].terrain.level));
    if (lv === 0) { a.equal(r.los, true, `${l}-${e.label}`); a.equal(r.hindrance, 1); }
  }
  // bocage entre hexes adyacentes da cover 4 pero no hindrance
  const m0 = H.loadMap(0);
  const bk = Object.keys(m0.edges).find((k) => m0.edges[k] === 'bocage'); const [bx, by] = bk.split('|');
  const rb = L.hasLOS(m0, bx, by); a.equal(rb.los, true); a.equal(rb.hindrance, 1); a.equal(rb.cover.hexside.value, 4);
  // visibleHexes devuelve algo razonable
  const vis = L.visibleHexes(m0, 'F5', 6); a.ok(vis.length > 6 && vis.length < m0.within('F5', 6).length);
}
console.log('los ok');
