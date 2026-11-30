'use strict';
// Creación del estado inicial desde data/scenarios/sN.json (Rulebook 1, 4, 9, 10, 20-22 + Scenario booklet).
// El estado es JSON puro (ver STATE_SCHEMA.md). La partida empieza en fase 'placement' (despliegue pendiente de las
// unidades sin hex fijo) o directamente en 'play' si todas las posiciones están fijadas por el escenario.
const C = require('./core');
const A = require('./assets');
const Z = require('./zones');
const H = require('./hex');
const EVENT_NAMES = ['Breeze', 'Command Confusion', 'Corps Assets', 'Cunning Plan', 'Dash', 'Dogfight', 'Field Promotion', 'Hero', 'Interrogation', 'Medic', 'Reserves', 'Snap Shot', 'Steady On', 'Weapon Malfunction'];

/** Normaliza la lista de contenidos de Sighting de la regla especial A: {hidden:n,false:n,wire:n,mines:n,roadblock:n} */
function sightingPool(scn) {
  const r = (scn.specialRules || []).find((x) => x.letter === 'A' && x.machine);
  if (!r) return {};
  const raw = r.machine.sightings || r.machine, out = {};
  for (const [k, v] of Object.entries(raw)) {
    const key = k.toLowerCase().replace(/[^a-z]/g, '');
    const norm = key.startsWith('hidden') ? 'hidden' : key.startsWith('false') ? 'false' : key.startsWith('mine') ? 'mines' : key.startsWith('wire') ? 'wire' : key.startsWith('roadblock') ? 'roadblock' : null;
    if (norm && typeof v === 'number') out[norm] = (out[norm] || 0) + v;
  }
  return out;
}
/** facing (0..5, convención de imagen de hex.js) que apunta de `from` hacia `to` */
function facingToward(map, from, to) {
  const a = H.angleDeg(map.toCube(from), map.toCube(to));
  return Math.round(a / 60) % 6;
}

/**
 * createState(scenarioId, {seed, axis})
 * - seed: semilla del RNG interno (state.rngState); si apply() recibe un rng externo se usa ese.
 * - axis: escenario 13, esquina de entrada US (A1|R1|R24|A25), por defecto A1.
 */
function createState(scenarioId, opts = {}) {
  const scn = C.loadScenario(scenarioId);
  const rng = opts.rng || C.makeRng(opts.seed == null ? 1 : opts.seed);
  const map = C.getMapN(scn.map);
  const S = {
    v: 1, scenario: scn.id, map: scn.map, phase: 'play', turn: scn.turn, suddenDeath: scn.suddenDeath, nextId: 0,
    init: scn.initiative.side === 'US' ? scn.initiative.pos : scn.initiative.side === 'GE' ? -scn.initiative.pos : 0,
    fate: scn.fate, sniper: scn.sniper, air: scn.airSupport,
    cmdRadius: { US: scn.commandRadius.US, GE: scn.commandRadius.GE },
    matrix: new Array(11).fill(0), used: 0,
    hands: { US: [], GE: [] }, decks: { US: [], GE: [] }, discards: { US: [], GE: [] }, removed: [],
    units: {}, markers: {}, breaches: {}, cup: C.HIT.initialCup(),
    vp: 0, vpOn: false, control: {}, lockedControl: {},
    order: null, pending: null, placement: null, turnEnd: null,
    special: {}, concealed: { US: [], GE: [] }, axis: opts.axis || 'A1',
    result: null, stats: { orders: 0, actions: 0 }, rngState: 0,
    options: { events: !!opts.events, fateReroll: opts.fateReroll !== false },   // 9.1 / Playbook 50 (opcional)
    events: null, lastRoll: null, minePlace: [], peek: { US: null, GE: null }, once: {}, split: null, reinf: {},
  };
  if (opts.events) S.events = { cup: C.shuffle(EVENT_NAMES, rng), removed: [], cunning: false };
  // ---- pista VP (1.22)
  if (scn.vpMarker) { S.vpOn = true; S.vp = scn.vpMarker.side === 'US' ? scn.vpMarker.pos : scn.vpMarker.side === 'GE' ? -scn.vpMarker.pos : 0; }
  // ---- cubos de orden (1.1, 1.11): 'R' = tirada 1d10
  for (const c of scn.orderCubes) S.matrix[c === 'R' ? C.dieRoll(rng, 10) : c]++;
  // ---- mazos y manos (10)
  for (const side of C.SIDES) {
    let deck = A.DECK[side].slice();
    const spec = scn.assets[side]; const hand = [];
    for (const id of spec.cards) { const k = deck.indexOf(id); if (k >= 0) { deck.splice(k, 1); hand.push(id); } }
    if (scn.id === 2 && side === 'GE') { // 2.B Hammering the Hill
      const pool = C.shuffle([38, 39, 40, 41, 42, 43, 44, 45], rng);
      hand.push(...pool.slice(0, 3)); deck = deck.filter((id) => !pool.slice(0, 3).includes(id));
      S.special.forceAsset = { GE: 3 };
    }
    deck = C.shuffle(deck, rng);
    if (!(scn.id === 2 && side === 'GE')) for (let i = 0; i < spec.random; i++) hand.push(deck.shift()); // s2 GE: las "three random" son las 3 de la regla B (no se roban 3 más)
    S.hands[side] = hand; S.decks[side] = deck;
  }
  // ---- reglas especiales codificadas
  if (scn.id === 5) S.special.moveToContact = true;      // 5.A
  if (scn.id === 5) S.special.noBarrageTurn = { side: 'US', turn: 9 }; // 5.C
  if (scn.id === 7) { S.special.s7A = true; S.special.s7D = true; }   // 7.A, 7.D
  if (scn.id === 3) S.special.preRegistered = 'GE';       // 3.B
  if ([1, 5, 12].includes(scn.id)) S.special.concealed = true; // 1.B, 5.B, 12.B
  if (scn.id === 13) S.special.reinforcementRoll = true;  // 13.F: tirada 2d10 < turno cada 21.12e (ver rules.js runTurnEnd)
  if (scn.id === 8) S.special.s8 = true;
  if (scn.id === 9) S.special.s9B = true;
  if (scn.id === 12) S.special.s12C = true;
  if (scn.id === 7) { S.once.s7B = false; S.once.s7C = false; }

  // ---- fuerzas
  const pool = sightingPool(scn);
  const sideFirst = scn.setupOrder ? scn.setupOrder.slice() : []; // 60.5: orden de despliegue = orden de las cajas "Deployment" del PDF (de arriba abajo)
  scn.forces.forEach((f, fi) => {
    const zone = Z.resolveZone(map, scn, f, { axis: S.axis });
    if (f.start && !sideFirst.includes(f.side)) sideFirst.push(f.side);
    const future = f.start === false;
    for (const ent of f.units) {
      for (let k = 0; k < ent.count; k++) {
        const u = C.spawnUnit(S, ent.key, f.side, null, { force: fi });
        if (future) { u.loc = 'future'; continue; }
        if (ent.hex) { u.hex = ent.hex; u.loc = 'map'; if (ent.facing != null) u.facing = ent.facing; continue; }
        if (zone.aside) { u.loc = 'aside'; S.concealed[f.side].push(u.id); continue; }
        u.loc = 'pending';
      }
    }
    for (const mk of f.markers || []) {
      const t = mk.type; const n = mk.count || 1;
      if (t === 'Command') {
        for (let i = 0; i < n; i++) { const m = { id: C.newId(S, 'm'), type: 'command', side: f.side, loc: future ? 'future' : 'available', hex: null, face: 'mission', force: fi }; S.markers[m.id] = m; }
      } else if (t === 'Sighting') {
        const contents = []; for (const [c, v] of Object.entries(pool)) for (let i = 0; i < v; i++) contents.push(c);
        for (let i = 0; i < n; i++) { const m = { id: C.newId(S, 'm'), type: 'sighting', side: f.side, hex: null, loc: 'pending', content: contents[i] || 'false', force: fi }; S.markers[m.id] = m; }
      } else if (/^Control/.test(t)) {
        // Control markers: el escenario fija el bando inicial de todos los objetivos (ver más abajo)
        S.special.initControl = /German/.test(t) ? 'GE' : 'US';
      } else if (['Entrenchments', 'Pillbox', 'Bunker', 'Wire', 'Roadblock', 'Mines', 'Obstacle Breach', 'Comm Trench'].includes(t)) {
        const type = t === 'Obstacle Breach' ? 'obstacleBreach' : t === 'Comm Trench' ? 'commTrenchMarker' : t.toLowerCase();
        const hexes = mk.hexes || (mk.hex ? [mk.hex] : null);
        for (let i = 0; i < n; i++) {
          const m = { id: C.newId(S, 'm'), type, side: f.side, hex: hexes ? hexes[i % hexes.length] : null, loc: hexes ? 'map' : 'pending', force: fi };
          if (type === 'pillbox' || type === 'bunker') m.facing = 0;
          if (type === 'commTrenchMarker') { m.loc = 'aside'; m.hex = null; }
          S.markers[m.id] = m;
        }
      }
    }
  });
  // ---- marcadores Obstacle Breach (s8): sin aristas tankObstacle en los datos de terreno del mapa no se pueden colocar
  if (!Object.values(map.edges).includes('tankObstacle')) for (const mk of C.markerList(S)) if (mk.type === 'obstacleBreach' && mk.loc === 'pending') delete S.markers[mk.id];
  // ---- Control inicial de objetivos (22.3)
  const objs = C.objectives(S);
  if (S.special.initControl) for (const h of objs) S.control[h] = S.special.initControl;
  if (scn.id === 0) { S.control.A2 = 'US'; S.control.R4 = 'GE'; }
  if (scn.victory.rules && scn.victory.rules.initialControl) for (const h of objs) S.control[h] = scn.victory.rules.initialControl; // 'GE'|'US': Control marker de ese lado en cada objetivo (s1,s2,s3,s13)
  // ---- 24.101: vehículos con hex fijo en edificio/bosque empiezan En Columna
  for (const u of C.unitList(S)) if (u.hex) C.settleColumn(S, u);
  // ---- facing automático de las unidades con hex fijo (el PDF no lo da salvo escenario 0, ver FACING_NOTES.md)
  const enemyHex = (side) => C.unitList(S).filter((x) => x.hex && x.side !== side).map((x) => x.hex);
  for (const u of C.unitList(S)) if (u.hex && C.isLong(u) && !u.facing) {
    const en = enemyHex(u.side); let target = en.length ? en.sort((a, b) => map.distance(u.hex, a) - map.distance(u.hex, b))[0] : null;
    if (!target) target = map.labels[Math.floor(map.labels.length / 2)];
    u.facing = target === u.hex ? 0 : facingToward(map, u.hex, target);
  }
  // ---- escenario 13 (D, E): división de fuerzas en grupo inicial y refuerzos; elección del eje de avance (B)
  if (scn.id === 13) setupS13Split(S, scn, opts);
  // ---- despliegue pendiente
  if (S.phase !== 'split') startPlacement(S, sideFirst);
  S.rngState = rng.getState();
  // 21.3: si no hay nada que desplegar la partida empieza ya
  return S;
}

/** Calcula el orden de despliegue (el primer aparecer del bando en forces, 3 de RULES_DOUBTS) y pasa a 'placement' si hay algo pendiente */
function startPlacement(S, sideFirst) {
  if (!sideFirst) { sideFirst = (C.scn(S).setupOrder || []).slice(); C.scn(S).forces.forEach((f) => { if (f.start && !sideFirst.includes(f.side)) sideFirst.push(f.side); }); }
  const needs = (side) => C.unitList(S).some((u) => u.side === side && u.loc === 'pending') || C.markerList(S).some((m) => m.side === side && m.loc === 'pending');
  const order = sideFirst.filter(needs);
  for (const s of C.SIDES) if (!order.includes(s) && needs(s)) order.push(s);
  if (order.length) { S.phase = 'placement'; S.placement = { order, i: 0, side: order[0], why: 'setup' }; } else { S.phase = 'play'; S.placement = null; }
}

/** Grupos de s13 que cuentan como "Infantry Company" para el mínimo de un grupo de refuerzo (13.D/E) */
const S13_INF = { US: [0, 1, 2, 3], GE: [8, 9, 10, 11] };
const S13_GROUPS = { US: [0, 1, 2, 3, 4, 5, 6], GE: [8, 9, 10, 11, 12, 13] };
function setupS13Split(S, scn, opts) {
  // todas las unidades y Command de los grupos con unidades pasan a 'future' hasta decidir la división
  for (const u of C.unitList(S)) { if (u.loc === 'pending') u.loc = 'future'; }
  for (const m of C.markerList(S)) if (m.type === 'command') m.loc = 'future';
  const steps = [];
  if (!opts.axis) steps.push({ side: 'US', kind: 'axis' });
  steps.push({ side: 'US', kind: 'split' }, { side: 'GE', kind: 'split' });
  S.split = { steps, i: 0, side: steps[0].side, kind: steps[0].kind };
  S.phase = 'split';
  if (opts.split) { // división prefijada {US:{reinforce:[...], cmd:n}, GE:{...}} (tests/IA): se aplica de inmediato
    for (const side of C.SIDES) if (opts.split[side]) applySplit(S, side, opts.split[side].reinforce || [], opts.split[side].cmd || 0);
    S.split = null; S.phase = 'play'; startPlacement(S);
  }
}
/** Aplica la división de `side`: forces `reinforce` (índices) llegan como refuerzos; `cmd` Command (de los del bando) se asignan a los refuerzos */
function applySplit(S, side, reinforce, cmd) {
  const reinf = new Set(reinforce);
  for (const u of C.unitList(S)) if (u.side === side && u.loc === 'future' && !reinf.has(u.force)) u.loc = 'pending';
  for (const u of C.unitList(S)) if (u.side === side && u.loc === 'future') u.reinf = true;
  const cmds = C.markerList(S).filter((m) => m.type === 'command' && m.side === side);
  cmds.forEach((m, i) => { m.loc = i < cmds.length - cmd ? 'available' : 'future'; });
  S.reinf[side] = { forces: [...reinforce], cmd: Math.min(cmd, cmds.length) };
}

module.exports = Object.assign({ createState, sightingPool, facingToward, startPlacement, applySplit, S13_INF, S13_GROUPS, EVENT_NAMES }, C);
