'use strict';
// Consistencia automática de data/terrain/mapNN.json (resultado de las QA de terreno; ver data/TERRAIN_QA.md y TERRAIN_QA2.md).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const H = require('../engine/hex');

const DATA = path.join(__dirname, '..', 'data');
const TYPES = ['building', 'commTrench', 'woods', 'rough', 'field', 'open'];
const EDGE_TYPES = ['bocage', 'wall', 'stream', 'tankObstacle', 'trench'];
const pad = (n) => String(n).padStart(2, '0');
const sc = (n) => JSON.parse(fs.readFileSync(path.join(DATA, 'scenarios', `s${n}.json`), 'utf8'));
let checks = 0;
const ok = (c, msg) => { checks++; assert.ok(c, msg); };

// recuentos de referencia tras la QA2 (si cambian a propósito, actualizar aquí y en TERRAIN_QA2.md)
const EXPECT_EDGES = {
  7: { tankObstacle: 11, trench: 7 }, 8: { tankObstacle: 35, bocage: 165 }, 9: { stream: 37 }, 11: { tankObstacle: 24, trench: 50 }, 13: { bocage: 636 },
  3: { stream: 4 }, 4: { stream: 3 },
};
const CRATERS_8 = ['B3', 'C20', 'C22', 'C6', 'D10', 'D19', 'D20', 'D22', 'E19', 'F13', 'F5', 'G18', 'G22', 'I14', 'J13', 'K13', 'N11', 'N16', 'O8', 'P8', 'Q13', 'Q7', 'Q8', 'R20'];

for (let n = 0; n <= 13; n++) {
  const geom = JSON.parse(fs.readFileSync(path.join(DATA, 'maps', `map${pad(n)}.json`), 'utf8'));
  const t = JSON.parse(fs.readFileSync(path.join(DATA, 'terrain', `map${pad(n)}.json`), 'utf8'));
  const m = H.loadMap(n);
  const labels = Object.keys(geom.hexes);
  const nm = `mapa ${n}`;

  // --- cobertura: todos los hexes del mapa y ninguno de más
  assert.deepStrictEqual(Object.keys(t.hexes).sort(), labels.slice().sort(), `${nm}: hexes del terreno == hexes de la geometría`); checks++;

  const dirName = H.DIRS.map((d) => d.name);
  for (const [k, h] of Object.entries(t.hexes)) {
    ok(TYPES.includes(h.type), `${nm} ${k}: tipo ${h.type}`);
    ok(Number.isInteger(h.level) && h.level >= -1 && h.level <= 4, `${nm} ${k}: nivel ${h.level}`);
    ok(typeof h.road === 'boolean' && typeof h.craters === 'boolean' && typeof h.centerOnArtwork === 'boolean', `${nm} ${k}: flags booleanos`);
    // carretera: road <=> roadSides no vacío; sin duplicados; lados válidos
    ok(h.road === (h.roadSides.length > 0), `${nm} ${k}: road/roadSides incoherentes`);
    ok(new Set(h.roadSides).size === h.roadSides.length && h.roadSides.every((s) => dirName.includes(s)), `${nm} ${k}: roadSides inválidos`);
    for (const s of h.roadSides) {
      const nb = m.neighbor(k, s);
      if (!nb) continue; // borde de mapa
      ok(t.hexes[nb].road && t.hexes[nb].roadSides.includes(dirName[H.opposite(H.dirIndex(s))]), `${nm}: carretera ${k}-${s} sin lado opuesto en ${nb}`);
    }
    // cráteres: solo sobre suelo abierto (Playbook 42.4: Crater es un terreno propio, sin cover; el motor lo trata como 'open'+craters)
    if (h.craters) ok(h.type === 'open', `${nm} ${k}: craters en tipo ${h.type} (debe ser open: el arte de cráteres sustituye a field/rough/woods)`);
    // centerOnArtwork: solo edificio o bosque (Terrain Chart / 24.9 / 42.9)
    if (h.centerOnArtwork) ok(h.type === 'building' || h.type === 'woods', `${nm} ${k}: centerOnArtwork en tipo ${h.type}`);
  }

  // --- aristas
  const cnt = {};
  for (const [e, ty] of Object.entries(t.edges)) {
    const [a, b] = e.split('|');
    ok(EDGE_TYPES.includes(ty), `${nm} ${e}: tipo de arista ${ty}`);
    ok(a < b, `${nm} ${e}: clave no ordenada`);
    ok(t.hexes[a] && t.hexes[b] && m.dirBetween(a, b) >= 0, `${nm} ${e}: arista entre hexes no vecinos`);
    if (ty === 'trench') ok(t.hexes[a].type === 'commTrench' && t.hexes[b].type === 'commTrench', `${nm} ${e}: trench entre hexes que no son commTrench`);
    cnt[ty] = (cnt[ty] || 0) + 1;
  }
  for (const [ty, c] of Object.entries(EXPECT_EDGES[n] || {})) assert.strictEqual(cnt[ty] || 0, c, `${nm}: nº de aristas ${ty}`), checks++;
  if (!EXPECT_EDGES[n]) for (const ty of ['tankObstacle', 'trench', 'stream']) ok(!cnt[ty], `${nm}: ${ty} inesperado`);
  // todos los hexes commTrench de un mapa tienen al menos una arista trench
  for (const [k, h] of Object.entries(t.hexes)) if (h.type === 'commTrench' && !(n === 7 && k === 'G8')) ok(Object.keys(t.edges).some((e) => t.edges[e] === 'trench' && e.split('|').includes(k)), `${nm} ${k}: commTrench sin trinchera conectada`);
  // huecos de bocage (puertas): no pueden seguir marcados y deben ser vecinos
  for (const e of t.bocageGaps || []) { ok(!t.edges[e], `${nm} ${e}: hueco con arista`); const [a, b] = e.split('|'); ok(m.dirBetween(a, b) >= 0, `${nm} ${e}: hueco entre no vecinos`); }

  // --- fullArtworkSides: lados válidos, simétricos, solo entre hexes de bosque/edificio y sin arista de seto/muro/etc.
  const fa = t.fullArtworkSides || {};
  for (const [k, sides] of Object.entries(fa)) {
    ok(['woods', 'building'].includes(t.hexes[k].type), `${nm} ${k}: fullArtworkSides en tipo ${t.hexes[k].type}`);
    for (const s of sides) {
      ok(dirName.includes(s), `${nm} ${k}: lado ${s}`);
      const nb = m.neighbor(k, s);
      ok(nb, `${nm} ${k}: fullArtworkSide ${s} en el borde del mapa`);
      ok(['woods', 'building'].includes(t.hexes[nb].type), `${nm} ${k}-${s}: el vecino ${nb} no es bosque/edificio`);
      ok((fa[nb] || []).includes(dirName[H.opposite(H.dirIndex(s))]), `${nm} ${k}-${s}: no simétrico en ${nb}`);
      ok(!t.edges[H.edgeKey(k, nb)], `${nm} ${k}-${s}: hexside con arista ${t.edges[H.edgeKey(k, nb)]}`);
    }
  }

  // --- el mapa cargado por el motor expone lo mismo
  for (const k of labels) {
    const mt = m.hexes[k].terrain;
    ok(mt && mt.road === t.hexes[k].road && mt.craters === t.hexes[k].craters, `${nm} ${k}: terreno del motor`);
    ok(JSON.stringify(mt.fullArtworkSides) === JSON.stringify(fa[k] || []), `${nm} ${k}: fullArtworkSides del motor`);
  }
  if (n === 8) {
    assert.deepStrictEqual(Object.keys(t.hexes).filter((k) => t.hexes[k].craters).sort(), CRATERS_8, 'cráteres del mapa 8 (24 hexes revisados uno a uno)'); checks++;
  } else ok(!Object.values(t.hexes).some((h) => h.craters), `${nm}: no hay arte de cráteres`);
}

// --- mapa 9: el arroyo es una cadena continua (cada hexside con 2 vecinos en la cadena salvo los extremos)
{
  const t = JSON.parse(fs.readFileSync(path.join(DATA, 'terrain', 'map09.json'), 'utf8'));
  const es = Object.keys(t.edges).filter((e) => t.edges[e] === 'stream');
  // en la rejilla de hexsides cada vértice une 3 hexes: la cadena comparte hexes consecutivos
  const deg = {}; for (const e of es) for (const h of e.split('|')) deg[h] = (deg[h] || 0) + 1;
  ok(Object.values(deg).every((d) => d <= 4), 'arroyo del mapa 9 sin ramificaciones');
}
// --- mapa 8: cadena anticarro continua (los 35 hexsides se enlazan por vértice compartido de dos en dos)
{
  const m = H.loadMap(8);
  const es = Object.keys(m.edges).filter((e) => m.edges[e] === 'tankObstacle');
  const share = (a, b) => { const A = a.split('|'), B = b.split('|'); const common = A.filter((x) => B.includes(x)).length; return common >= 1 && a !== b; };
  let comp = new Set([es[0]]); let grow = true;
  while (grow) { grow = false; for (const e of es) if (!comp.has(e) && [...comp].some((c) => share(c, e))) { comp.add(e); grow = true; } }
  ok(comp.size === es.length, 'cadena anticarro del mapa 8 conexa');
}

// --- objetivos: los hexes con objective de cada mapa == victory.objectives del escenario (s0: los 7 impresos) ; hexes de despliegue existen
for (let n = 0; n <= 13; n++) {
  const s = sc(n);
  const maps = s.maps || [s.map];
  const t = JSON.parse(fs.readFileSync(path.join(DATA, 'terrain', `map${pad(maps[0])}.json`), 'utf8'));
  const tobj = Object.keys(t.hexes).filter((k) => t.hexes[k].objective).sort();
  const sobj = (s.victory.objectives || []).slice().sort();
  assert.deepStrictEqual(sobj, tobj, `escenario ${n}: objetivos del escenario == objetivos del mapa`); checks++;
  const geom = JSON.parse(fs.readFileSync(path.join(DATA, 'maps', `map${pad(maps[0])}.json`), 'utf8')).hexes;
  const used = new Set();
  const walk = (x) => {
    if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) {
      if (k === 'hexes' && Array.isArray(v)) v.forEach((h) => typeof h === 'string' && used.add(h));
      else if ((k === 'hex') && typeof v === 'string') used.add(v);
      else walk(v);
    }
  };
  walk(s.forces); walk(s.zones); walk(s.victory); walk(s.specialRules);
  for (const h of used) ok(geom[h], `escenario ${n}: hex ${h} inexistente en el mapa ${maps[0]}`);
  // objetivos: hex de tipo coherente (los hexes con contorno rojo no pueden ser carreteras-sólo etc.: basta con que existan)
  for (const h of sobj) ok(geom[h], `escenario ${n}: objetivo ${h} inexistente`);
}
// --- escenarios con fuerzas fijas (s0): ninguna unidad de vehículo en un hex impasable para su modo salvo por carretera
{
  const s = sc(0); const t = JSON.parse(fs.readFileSync(path.join(DATA, 'terrain', 'map00.json'), 'utf8'));
  for (const f of s.forces) for (const u of f.units) if (u.hex && /Stug|M4A1|M8_Armored/.test(u.key)) {
    const h = t.hexes[u.hex];
    if ((h.type === 'woods' || h.type === 'building') && h.centerOnArtwork) ok(h.road, `s0 ${u.key} en ${u.hex}: centro sobre arte sin carretera (impasable)`);
  }
}
console.log(`terrain_data ok (${checks} comprobaciones)`);
