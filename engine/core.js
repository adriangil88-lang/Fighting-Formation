'use strict';
// Núcleo compartido por state.js / rules.js / orders.js / victory.js / fire*.js:
// RNG con semilla, carga de datos (escenarios, mapas, unidades), accesos de lectura al estado y las mutaciones
// básicas (impactos, eliminación, mando, iniciativa). TODAS las mutaciones operan sobre un estado de trabajo
// (clon) y registran eventos en `log` (array). El estado es JSON puro (ver STATE_SCHEMA.md).
const fs = require('fs');
const path = require('path');
const H = require('./hex');
const T = require('./terrain');
const HIT = require('./hits');
const UNITS = require('./units.json');

const DATA = path.join(__dirname, '..', 'data');

// ---------------------------------------------------------------- RNG
/** mulberry32. r() -> [0,1). r.getState()/r.setState(n) permiten serializar el flujo (state.rngState). */
function makeRng(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.getState = () => a; r.setState = (s) => { a = s >>> 0; };
  return r;
}
const dieRoll = (rng, n) => 1 + Math.floor(rng() * n);
function shuffle(arr, rng) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------------------------------------------------------------- datos
const _scn = {};
function loadScenario(id) { if (!_scn[id]) _scn[id] = JSON.parse(fs.readFileSync(path.join(DATA, 'scenarios', `s${id}.json`), 'utf8')); return _scn[id]; }
const _maps = {};
function getMapN(n) { if (!_maps[n]) _maps[n] = H.loadMap(n); return _maps[n]; }
const getMap = (S) => getMapN(S.map);
const scn = (S) => loadScenario(S.scenario);

const SIDES = ['US', 'GE'];
const other = (s) => (s === 'US' ? 'GE' : 'US');
const def = (u) => UNITS[u.key];
const isVeh = (u) => def(u).kind === 'veh';
const isGun = (u) => def(u).kind === 'gun';
const isInf = (u) => def(u).kind === 'inf';
const isLong = (u) => def(u).kind !== 'inf'; // guns y vehículos (con fire arc)
const isPlatoon = (u) => def(u).size === 'platoon';
const squadKeyOf = (key) => key.replace(/_PL$/, '');
const platoonKeyOf = (key) => (UNITS[key + '_PL'] ? key + '_PL' : null);
/** cara visible/activa del contador: activada = dorso (3.24, 30.1) */
const face = (u) => (u.activated ? def(u).back : def(u).front);
const hasArmor = (u) => { const f = face(u); return !!(f && f.armor); };
const hasMorale = (u) => { const f = face(u); return !!(f && f.morale != null); };
const hitFace = (u) => (u.hit ? HIT.face(u.hit, isVeh(u)) : null);
const cannotFire = (u) => !!(u.hit && hitFace(u).F);
const cannotMove = (u) => !!(u.hit && hitFace(u).M);
/** modo de movimiento ('leg'|'track'|'wheel') y velocidad impresa (dorso) */
const speedOf = (u) => def(u).back.speed;
const modeOf = (u) => def(u).back.mode;

// ---------------------------------------------------------------- lectura de estado
const clone = (o) => JSON.parse(JSON.stringify(o));
const newId = (S, p) => p + (++S.nextId);
const unitList = (S) => Object.values(S.units);
const markerList = (S) => Object.values(S.markers);
/** unidades presentes en el mapa (no ocultas) */
const onMap = (u) => u.hex && !u.hidden;
/** {hex: [unit,...]} de unidades visibles en el mapa */
function occupancy(S) {
  const o = {}; for (const u of unitList(S)) if (onMap(u)) (o[u.hex] = o[u.hex] || []).push(u);
  return o;
}
const unitsAt = (S, hex) => unitList(S).filter((u) => onMap(u) && u.hex === hex);
const markersAt = (S, hex, type) => markerList(S).filter((m) => m.hex === hex && (!type || m.type === type));
function smokeMap(S) { const o = {}; for (const m of markerList(S)) if (m.type === 'smoke' && m.hex) o[m.hex] = Math.max(o[m.hex] || 0, m.strength); return o; }
const enemiesIn = (S, hex, side) => unitsAt(S, hex).filter((u) => u.side !== side);
const inMelee = (S, u) => !!u.hex && unitsAt(S, u.hex).some((v) => v.side !== u.side);
const isFresh = (u) => !u.hit;
const terrainAt = (S, hex) => getMap(S).get(hex).terrain || { type: 'open', level: 0, road: false, roadSides: [], craters: false, centerOnArtwork: false, fullArtworkSides: [] };
/** hex en formato terrain.entryCost */
function terrainForCost(S, hex) { const t = terrainAt(S, hex); const feats = []; if (t.road) feats.push('road'); if (t.craters) feats.push('craters'); return { type: t.type, features: feats, centerOnArtwork: t.centerOnArtwork }; }
/** fortificación (marcador beneficioso) en que está la unidad, o null */
const fortOf = (S, u) => (u.fort && S.markers[u.fort]) || null;
const FORT_TYPES = ['bunker', 'pillbox', 'entrenchments'];
const HARMFUL = ['mines', 'wire', 'roadblock'];
/** Carga actual de un hex en columna (24.102): pelotón = 3, escuadra = 1 */
function columnLoad(S, hex) { return unitsAt(S, hex).filter((u) => isVeh(u) && u.column).reduce((a, u) => a + (isPlatoon(u) ? 3 : 1), 0); }
/** 24.91/24.10: ¿el hex exige que un vehículo esté En Columna? (edificio o bosque) */
const columnTerrain = (S, hex) => { const t = terrainAt(S, hex); return t.type === 'building' || t.type === 'woods'; };
/** 24.101: un vehículo colocado (despliegue, refuerzo, Reserves) en un hex que exige columna queda En Columna al instante */
function settleColumn(S, u) { if (u && u.hex && isVeh(u)) u.column = columnTerrain(S, u.hex); }
/** objetivos del escenario (hexes con contorno rojo) */
function objectives(S) {
  const m = getMap(S); const t = m.labels.filter((l) => m.get(l).terrain && m.get(l).terrain.objective);
  return t.length ? t : (scn(S).victory.objectives || []).filter((l) => m.has(l));
}

// ---------------------------------------------------------------- iniciativa (1.2, 20, 30)
/** S.init: entero con signo; >0 = peón en el lado US (US tiene la iniciativa), <0 = lado GE; 0 = casilla "0" (decide Fate, 20). */
const initiativeHolder = (S) => (S.init > 0 ? 'US' : S.init < 0 ? 'GE' : S.fate);
/** ¿puede `side` gastar `cost` de iniciativa? (30.1: no más allá del "20" del oponente) */
const canPay = (S, side, cost) => (side === 'US' ? S.init - cost >= -20 : S.init + cost <= 20);
function pay(S, side, cost, log, why) {
  if (!cost) return;
  S.init += side === 'US' ? -cost : cost;
  S.init = Math.max(-20, Math.min(20, S.init));
  if (log) log.push({ e: 'initiative', side, cost, why, pos: S.init });
}
/** posición del peón desde el punto de vista de `side` (positivo = lado propio) */
const initFor = (S, side) => (side === 'US' ? S.init : -S.init);

// ---------------------------------------------------------------- mando (4)
const commandMarkers = (S, side, loc) => markerList(S).filter((m) => m.type === 'command' && m.side === side && (!loc || m.loc === loc));
/** 'mission' | 'tactical' | 'none' según marcadores Command activos amigos (4.31: Mission trumps Tactical) */
function cmdStatus(S, u) {
  if (!u.hex) return 'none';
  const R = S.cmdRadius[u.side], m = getMap(S); let best = 'none';
  for (const c of commandMarkers(S, u.side, 'map')) {
    if (m.distance(c.hex, u.hex) <= R) { if (c.face === 'mission') return 'mission'; best = 'tactical'; }
  }
  return best;
}
const CMD_COST = { mission: 0, tactical: 1, none: 2 };
/** Coste de iniciativa de activar `u` (4.32, 30.1). Evento Hero: 0 (50); Weapon Malfunction: +2 la próxima activación (50). */
const activationCost = (S, u) => (u.hero ? 0 : CMD_COST[cmdStatus(S, u)]) + (u.malfunction ? 2 : 0);
/** Coste de Return Fire / Op Fire (34.32a, 35.62a): sólo el Command (2/1/0). Hero y Weapon Malfunction (50) hablan de ACTIVAR (Glosario: sólo el jugador activo activa unidades), no de reaccionar. */
const reactionCost = (S, u) => CMD_COST[cmdStatus(S, u)];

// ---------------------------------------------------------------- creación / mutación de unidades
function spawnUnit(S, key, side, hex, props = {}) {
  if (!UNITS[key]) throw new Error('unidad desconocida ' + key);
  const u = Object.assign({ id: newId(S, 'u'), key, side, hex: hex || null, facing: null, hit: null, activated: false, spent: false,
    column: false, insideCrater: false, fort: null, mp: 0, hidden: null, done: false }, props);
  if (isLong(u) && u.facing == null && u.hex) u.facing = 0;
  S.units[u.id] = u; return u;
}
function removeHitMarker(S, u) { if (u.hit) { HIT.returnKind(S.cup, u.hit); u.hit = null; } }

/**
 * Elimina una unidad (3.31, 22.1). opts.byAttack: puntúa VP y, si es un pelotón, lo sustituye por dos escuadras
 * (la que lleva el hit marker, si lo había, se queda con él). opts.noVP: abandono/despliegue/salida del mapa.
 * Devuelve ids de las escuadras de reemplazo.
 */
function eliminateUnit(S, id, log, opts = {}) {
  const u = S.units[id]; if (!u) return [];
  const V = require('./victory');
  const repl = [];
  if (opts.byAttack) V.onEliminated(S, u, log);
  if (opts.byAttack && isPlatoon(u) && UNITS[squadKeyOf(u.key)]) {
    const sk = squadKeyOf(u.key);
    for (let i = 0; i < 2; i++) {
      const q = spawnUnit(S, sk, u.side, u.hex, { facing: u.facing, activated: u.activated, spent: u.spent, mp: u.mp, column: u.column, fort: u.fort,
        insideCrater: u.insideCrater, hidden: u.hidden, done: u.done, fired: !!u.fired, force: u.force, loc: 'map' }); // 3.31: el mismo estado que el pelotón (incl. fuego de Assault ya hecho)
      if (i === 0 && u.hit) { q.hit = u.hit; u.hit = null; }
      if (i === 0 && u.malfunction) q.malfunction = true; // evento Weapon Malfunction pasa a una de las escuadras (50)
      repl.push(q.id);
    }
    if (S.order && S.order.activated) { const k = S.order.activated.indexOf(id); if (k >= 0) S.order.activated.splice(k, 1, ...repl); }
    // 3.31: las escuadras son "la misma unidad" que el pelotón respecto a la situación actual: la ventana de Op/Return Fire abierta sigue apuntando a ellas
    const P = S.pending;
    if (P) {
      if (P.actor === id) P.actor = repl[0];
      if (Array.isArray(P.moved)) { const k = P.moved.indexOf(id); if (k >= 0) P.moved.splice(k, 1, ...repl); }
    }
    if (S.order && S.order.grp && Array.isArray(S.order.grp.moved)) { const k = S.order.grp.moved.indexOf(id); if (k >= 0) S.order.grp.moved.splice(k, 1, ...repl); }
  }
  if (!(opts.byAttack && isPlatoon(u) && UNITS[squadKeyOf(u.key)])) {
    if (S.order && S.order.activated) { const k = S.order.activated.indexOf(id); if (k >= 0) S.order.activated.splice(k, 1); }
    if (S.order && S.order.grp && Array.isArray(S.order.grp.moved)) { const k = S.order.grp.moved.indexOf(id); if (k >= 0) S.order.grp.moved.splice(k, 1); }
    if (S.pending && Array.isArray(S.pending.moved)) { const k = S.pending.moved.indexOf(id); if (k >= 0) S.pending.moved.splice(k, 1); }
  }
  removeHitMarker(S, u);
  delete S.units[id];
  if (log) log.push({ e: 'eliminated', unit: id, key: u.key, side: u.side, hex: u.hex, byAttack: !!opts.byAttack, replacedBy: repl, why: opts.why || null });
  return repl;
}
/**
 * Un impacto (5.1, 34.16): unidad fresca -> hit marker al azar del cup; con hit -> eliminada (3.31).
 * Devuelve {eliminated, marker, replacedBy}.
 */
function hitUnit(S, id, rng, log, opts = {}) {
  const u = S.units[id]; if (!u) return { gone: true };
  if (u.hit) { const repl = eliminateUnit(S, id, log, { byAttack: true, why: opts.why }); return { eliminated: true, replacedBy: repl }; }
  const k = HIT.drawKind(S.cup, rng);
  if (k) { u.hit = k; if (u.hero) { delete u.hero; if (log) log.push({ e: 'heroRemoved', unit: id }); } } // evento Hero (50)
  if (log) log.push({ e: 'hit', unit: id, key: u.key, hex: u.hex, marker: k ? HIT.face(k, isVeh(u)).name : null });
  return { eliminated: false, marker: k };
}

/** Marcadores amigos de mando capturados (4.34): Command en hex con enemigo y sin unidad amiga -> eliminado */
function commandCapture(S, log) {
  for (const c of commandMarkers(S, 'US', 'map').concat(commandMarkers(S, 'GE', 'map'))) {
    const here = unitsAt(S, c.hex);
    if (here.some((u) => u.side !== c.side) && !here.some((u) => u.side === c.side)) { delete S.markers[c.id]; if (log) log.push({ e: 'commandCaptured', marker: c.id, side: c.side, hex: c.hex }); }
  }
}

/** Orientación (0..5) hacia el enemigo más cercano: las piezas reveladas "se orientan como se desee" (6.52); se elige la más útil por defecto. */
function faceNearestEnemy(S, p) {
  const m = getMap(S); const en = unitList(S).filter((x) => onMap(x) && x.side !== p.side && x.hex !== p.hex).sort((a, b) => m.distance(p.hex, a.hex) - m.distance(p.hex, b.hex))[0];
  return en ? Math.round(H.angleDeg(m.toCube(p.hex), m.toCube(en.hex)) / 60) % 6 : 0;
}
/** Revela un marcador Sighting (6.3-6.5). Devuelve eventos en log. */
function revealSighting(S, id, log, why) {
  const m = S.markers[id]; if (!m || m.type !== 'sighting') return;
  delete S.markers[id];
  if (log) log.push({ e: 'reveal', marker: id, hex: m.hex, content: m.content, why });
  if (m.content === 'false') return;
  if (m.content === 'hidden') {
    const revealedUnits = [];
    // 6.52: las piezas con arco de fuego se colocan orientadas como se desee: por defecto hacia el enemigo más cercano; el dueño puede cambiarlo con `faceRevealed` (rf = pendiente de reorientar)
    for (const u of unitList(S)) if (u.hidden === id) { u.hidden = null; u.hex = m.hex; u.loc = 'map'; settleColumn(S, u); revealedUnits.push(u); if (isLong(u)) { if (u.facing == null) u.facing = faceNearestEnemy(S, u); u.rf = true; } }
    for (const f of markerList(S)) if (f.hidden === id) { f.hidden = null; f.hex = m.hex; f.loc = 'map'; if (f.type === 'pillbox' || f.type === 'bunker') { f.facing = faceNearestEnemy(S, f); f.rf = true; } }
    // 6.52: las unidades reveladas quedan dentro de las fortificaciones beneficiosas que estaban bajo el mismo marcador
    for (const u of revealedUnits) {
      if (isVeh(u)) continue;
      for (const f of markersAt(S, m.hex).filter((x) => FORT_TYPES.includes(x.type))) {
        const used = unitList(S).filter((x) => x.fort === f.id).reduce((a, x) => a + (isPlatoon(x) ? 3 : 1), 0);
        if (used + (isPlatoon(u) ? 3 : 1) <= 3) { u.fort = f.id; break; }
      }
    }
    return;
  }
  // fortificación perjudicial (6.4b)
  const f = { id: newId(S, 'm'), type: m.content, side: m.side, hex: m.hex };
  S.markers[f.id] = f;
  // Mines (43.3): su dueño puede dejarlas en el hex o colocarlas en un hex adyacente (ventana placeMines de rules.js)
  if (m.content === 'mines') { (S.minePlace = S.minePlace || []).push(f.id); (S.mineCause = S.mineCause || {})[f.id] = (S.mineMovers || []).slice(); }
  // si una unidad queda en hex impasable -> eliminada (aprox.: vehículos de rueda en Roadblock/Wire)
  for (const u of unitsAt(S, m.hex)) {
    if (isVeh(u) && modeOf(u) === 'wheel' && (m.content === 'roadblock' || m.content === 'wire')) {
      const V = require('./victory'); V.onEliminated(S, u, log);   // 6.4b: eliminada (el rival puntúa, 22.1)
      // 3.31: el pelotón eliminado se sustituye por dos escuadras, que también están en un hex impasable -> eliminadas a su vez (tres eliminaciones)
      if (isPlatoon(u) && UNITS[squadKeyOf(u.key)]) for (let i = 0; i < 2; i++) V.onEliminated(S, Object.assign({}, u, { key: squadKeyOf(u.key) }), log);
      eliminateUnit(S, u.id, log, { why: 'impassable' });
    }
  }
}
/** 6.3b: Sighting revelado si un enemigo ocupa su hex o uno adyacente */
function proximityReveal(S, log) {
  const m = getMap(S);
  for (const s of markerList(S).filter((x) => x.type === 'sighting' && x.hex)) {
    const en = unitList(S).filter((u) => onMap(u) && u.side !== s.side);
    if (en.some((u) => m.distance(u.hex, s.hex) <= 1)) revealSighting(S, s.id, log, 'adjacent');
  }
}

/** limpieza tras cualquier acción que cambie posiciones: capturas, revelado, control de objetivos, victoria inmediata */
function cleanup(S, log) {
  commandCapture(S, log);
  proximityReveal(S, log);
  commandCapture(S, log);   // 4.34: una unidad enemiga que se revela en el hex de un Command activo sin unidades amigas lo captura en el acto
  const V = require('./victory');
  V.updateControl(S, log);
  V.checkImmediate(S, log);
}

module.exports = { UNITS, DATA, makeRng, dieRoll, shuffle, loadScenario, getMapN, getMap, scn, SIDES, other, def, isVeh, isGun, isInf, isLong, isPlatoon,
  squadKeyOf, platoonKeyOf, face, hasArmor, hasMorale, hitFace, cannotFire, cannotMove, speedOf, modeOf, clone, newId, unitList, markerList, onMap,
  occupancy, columnTerrain, settleColumn, unitsAt, markersAt, smokeMap, enemiesIn, inMelee, isFresh, terrainAt, terrainForCost, fortOf, FORT_TYPES, HARMFUL, columnLoad, objectives,
  initiativeHolder, canPay, pay, initFor, commandMarkers, cmdStatus, CMD_COST, activationCost, reactionCost, spawnUnit, removeHitMarker, eliminateUnit, hitUnit,
  commandCapture, revealSighting, proximityReveal, cleanup, HIT, H, T };
