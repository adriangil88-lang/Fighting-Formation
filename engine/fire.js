'use strict';
// Combate de FF:29 (Rulebook 26, 34, 35.6, 43.3; Playbook 41.21, 42.91, 43-45). Reemplaza a fire_stub.js (interfaz: INTERFACES.md).
// Todas las funciones mutan el estado de trabajo S (ya clonado por rules.apply) y añaden eventos a `log`; no tiran fuera de `rng`.
// Citas entre corchetes = regla del Rulebook / Playbook. Dudas resueltas: RULES_DOUBTS.md.
const C = require('./core');
const SH = require('./shots');
const CB = require('./combat');
const TB = require('./tables');
const H = require('./hex');
const T = require('./terrain');
const L = require('./los');
const A = require('./assets');
const SC = require('./scen'); // s8 E: FlaKvierling tira dos veces el ataque directo

const dice = (rng) => CB.makeDice(rng);
const activeSide = (S) => (S.order ? S.order.side : null);
const stripPL = (key) => key.replace(/_PL$/, '');
const unitValue = (u) => { const f = C.def(u).front; return ((f.ap && f.ap[0]) || 0) + ((f.he && f.he[0]) || 0); };

// ============================================================ nombres de fila/columna de las tablas
/** fila de la Melee Table de la nacionalidad de `u` (atacante). Ver tables.MELEE. */
function meleeRow(u) {
  const k = stripPL(u.key);
  if (/_Crew$/.test(k)) return 'Crew';
  if (C.isGun(u)) return 'gun';
  if (u.side === 'US') {
    if (/MG$/.test(k)) return 'MG';
    if (/Green$/.test(k)) return 'Green';
    if (/Engineer$/.test(k)) return 'Engineer';
    if (/M8_Armored|M5A1|AA_Jeep/.test(k)) return 'M8M5';
    if (/Croc/.test(k)) return 'Crocodile';
    if (/M10/.test(k)) return 'M10';
    if (/M4A|Churchill/.test(k)) return 'M4Churchill';
    if (/Mack/.test(k)) return 'Crew';
    return 'Rifle'; // Rifle, Veteran, Recon: "Rifle / Veteran" (tabla US)
  }
  if (/MG(34|42)$/.test(k)) return 'MG';
  if (/Conscripts/.test(k)) return 'Conscripts';
  if (/Para/.test(k)) return 'Para';
  if (/(?<!Jagd)Pz_IV/.test(k)) return 'PzIV';
  if (/Pz_III/.test(k)) return 'PzIII';   // la Melee Table tiene fila PzIII, TigerII y Jagdpanther aunque no haya contador (units.json): no deben caer en 'Rifle'
  if (/Jagdpanther/i.test(k)) return 'Jagdpanther';
  if (/Panther/.test(k)) return 'Panther';
  if (/Tiger_?II|King_?Tiger/.test(k)) return 'TigerII';
  if (/Tiger/.test(k)) return 'TigerI';
  if (/Stug/.test(k)) return 'StuG';
  if (/Marder|Wespe/.test(k)) return 'MarderII';
  if (/JagdPz/.test(k)) return 'JgdPzIV';
  return 'Rifle'; // Rifle / VG / Veteran ("Rifle / Volks")
}
/** columna (unidad atacada) de la Melee Table del bando contrario. */
function meleeCol(u) {
  const k = stripPL(u.key);
  if (/_Crew$/.test(k)) return 'Crew';
  if (C.isGun(u)) return 'gun';
  if (u.side === 'US') { // objetivo US (tabla alemana)
    if (/MG$/.test(k)) return 'MG';
    if (/Green$/.test(k)) return 'Green';
    if (/Veteran$/.test(k)) return 'Veteran';
    if (/Engineer$/.test(k)) return 'Engineer';
    if (/M8_Armored/.test(k)) return 'M8';
    if (/M5A1|AA_Jeep/.test(k)) return 'M5';
    if (/M10/.test(k)) return 'M10';
    if (/M4A/.test(k)) return 'M4';
    if (/Churchill/.test(k)) return 'British';
    if (/Mack/.test(k)) return 'Crew';
    return 'Rifle'; // Rifle, Recon
  }
  if (/MG(34|42)$/.test(k)) return 'MG';
  if (/Conscripts/.test(k)) return 'Conscripts';
  if (/Para/.test(k)) return 'Para';
  if (/(?<!Jagd)Pz_IV/.test(k)) return 'PzIV';
  if (/Pz_III/.test(k)) return 'PzIII';
  if (/Jagdpanther/i.test(k)) return 'Jagdpanther';
  if (/Panther/.test(k)) return 'Panther';
  if (/Tiger_?II|King_?Tiger/.test(k)) return 'TigerII';
  if (/Tiger/.test(k)) return 'TigerI';
  if (/Stug|JagdPz/.test(k)) return 'StuG'; // "StuG / JgdPz IV"
  if (/Marder|Wespe/.test(k)) return 'MarderII';
  return 'Rifle';
}
/** columna de la Barrage Table: blindados por nombre; el resto por moral (9..13). */
function barrageCol(u) {
  const k = stripPL(u.key); const f = C.face(u);
  if (f.armor) {
    if (/M8_Armored/.test(k)) return 'M8';
    if (/M10/.test(k)) return 'M10';
    if (/M4A/.test(k)) return 'M4';
    if (/M5A1/.test(k)) return 'M5';
    if (/Churchill/.test(k)) return 'British';
    if (/Marder|Wespe/.test(k)) return 'Nashorn/Marder';
    if (/(?<!Jagd)Pz_IV|PzIII/.test(k)) return 'PzIII/PzIV';
    if (/Stug|JagdPz/.test(k)) return 'StuG/JgdPz/Hetzer';
    if (/Jagdpanther/.test(k)) return 'Jagdpanther';
    if (/Panther/.test(k)) return 'Panther';
    if (/Tiger/.test(k)) return 'Tiger';
    return 'M4';
  }
  const m = Array.isArray(f.morale) ? f.morale[f.morale.length - 1] : f.morale; // 3.25: el barrage no es fuego directo -> vale el valor subindicado (flanco); el mayor sólo vale para fuego directo desde el arco frontal
  return 'Morale' + Math.max(9, Math.min(13, m));
}

// ============================================================ humo (8) y fósforo blanco (41.21)
function addSmoke(S, hex, strength, log) {
  if (!hex) return;
  const cur = C.markersAt(S, hex, 'smoke')[0];
  if (cur) { if (strength > cur.strength) { cur.strength = strength; if (log) log.push({ e: 'smoke', hex, strength }); } return; }
  const m = { id: C.newId(S, 'm'), type: 'smoke', hex, strength }; S.markers[m.id] = m;
  if (log) log.push({ e: 'smoke', hex, strength });
}
/** Defensores de un ataque HE sin origen (WP): unidades con moral y Sighting del hex, el bando activo primero. */
function wpTargets(S, hex) {
  const act = activeSide(S);
  const list = C.unitsAt(S, hex).filter((x) => C.hasMorale(x)).map((x) => ({ unit: x.id, side: x.side }))
    .concat(C.markerList(S).filter((x) => x.type === 'sighting' && x.hex === hex).map((x) => ({ marker: x.id, side: x.side })));
  return list.sort((a, b) => (a.side === act ? 0 : 1) - (b.side === act ? 0 : 1));
}
/** WP (41.21): ataque HE de FP 11 contra todo el hex (unidades amigas y enemigas), 2d10, sin cover ni modificadores. */
function wpAttack(S, hex, rng, log) {
  const d = dice(rng);
  const a = d.roll2(10); const at = a[0] + a[1] + 11;
  if (log) log.push({ e: 'wpAttack', hex, dice: a, at });
  const hits = [];
  for (const t of wpTargets(S, hex)) {
    if (t.unit) {
      const u = S.units[t.unit]; if (!u) continue;
      const dv = SH.defenseValue(S, u, 'HE', hex); const r = CB.defenseRoll(d, dv, 0);
      const hit = CB.isHit(r.dt, at);
      if (log) log.push({ e: 'wp', unit: u.id, hex, at, dice: r.dice, defense: dv, dt: r.dt, hit });
      if (hit) { C.hitUnit(S, u.id, rng, log); hits.push(u.id); }
    } else {
      const s = S.markers[t.marker]; if (!s) continue;
      const r = CB.defenseRoll(d, 13, 0); const hit = CB.isHit(r.dt, at);
      if (log) log.push({ e: 'wp', marker: s.id, hex, at, dice: r.dice, defense: 13, dt: r.dt, hit });
      if (hit) { C.revealSighting(S, s.id, log, 'wp'); hits.push(s.id); }
    }
  }
  return { at, hits };
}
/** Coloca un Smoke "5" (o WP: "2" + ataque, sólo US, 41.21) en un hex. */
function placeSmoke(S, hex, side, wp, rng, log) {
  if (wp && side === 'US') { addSmoke(S, hex, 2, log); return wpAttack(S, hex, rng, log); }
  addSmoke(S, hex, 5, log); return null;
}

// ============================================================ fuego directo (34.1)
const SPECIAL_LETTER = { APCR: 'A', HEAT: 'H', LMG: 'L', SMOKE: 'S', FLAME: 'F' };
function specialInvalid(S, u, shot, special) {
  if (!SPECIAL_LETTER[special]) return 'unknown special';
  if (u.hit) return 'special needs fresh unit';                                  // 44: "a unit must be fresh"
  if (!((C.face(u).sp || '').includes(SPECIAL_LETTER[special]))) return 'unit lacks special ' + special;
  if (special === 'SMOKE' && (shot.mode === 'opfire' || shot.mode === 'return')) return 'smoke not in Op/Return Fire'; // 44.5
  return null;
}
/**
 * Lanzallamas (44.2): efecto inmediato sobre UNA unidad enemiga o Sighting del mismo hex o adyacente.
 * Fresca => impacto; con hit => eliminada [3.31]; Sighting => revelado [6.4]. `pick` = id elegido (o heurística).
 */
function flameEffect(S, u, pick, rng, log) {
  const m = C.getMap(S); const hexes = new Set(m.within(u.hex, 1));
  const cands = C.unitList(S).filter((x) => C.onMap(x) && x.side !== u.side && hexes.has(x.hex)).map((x) => ({ id: x.id, kind: 'unit' }))
    .concat(C.markerList(S).filter((x) => x.type === 'sighting' && x.side !== u.side && hexes.has(x.hex)).map((x) => ({ id: x.id, kind: 'sighting' })));
  if (!cands.length) { if (log) log.push({ e: 'flame', unit: u.id, none: true }); return null; }
  let c = pick != null ? cands.find((x) => x.id === pick) : null;
  if (!c) { // heurística: eliminar la unidad de más valor ya golpeada; si no, golpear la de más valor; si no, revelar
    const score = (x) => (x.kind === 'unit' ? (S.units[x.id].hit ? 1000 : 100) + unitValue(S.units[x.id]) : 1);
    c = cands.slice().sort((a, b) => score(b) - score(a) || (a.id < b.id ? -1 : 1))[0];
  }
  if (c.kind === 'sighting') { C.revealSighting(S, c.id, log, 'flame'); if (log) log.push({ e: 'flame', unit: u.id, marker: c.id, effect: 'reveal' }); return c; }
  const t = S.units[c.id]; const had = !!t.hit;
  if (log) log.push({ e: 'flame', unit: u.id, target: c.id, effect: had ? 'eliminate' : 'hit' });
  if (had) C.eliminateUnit(S, c.id, log, { byAttack: true, why: 'flamethrower' }); else C.hitUnit(S, c.id, rng, log, { why: 'flamethrower' });
  return c;
}

/** Ejecuta un ataque directo ya preparado (`info` de shotInfo o equivalente). */
function resolveDirect(S, u, info, shot, rng, log) {
  const d = dice(rng);
  if (info.pivoted) { log.push({ e: 'pivot', unit: u.id, from: u.facing, to: info.pivotTo, why: 'targeting' }); u.facing = info.pivotTo; } // 34.121: el pivote ocurre aunque el disparo sea imposible
  const netMod = info.netMod + (shot.bonusD || 0);
  const size = CB.dieSize(netMod);
  const rof = C.def(u).front.rof || 0;
  const fp = (shot.fp != null ? shot.fp : info.fp) + (info.fpElev || 0);
  const hind = shot.noHindrance ? 0 : info.hindrance;
  const rep = { e: 'fire', unit: u.id, key: u.key, from: u.hex, target: shot.target, ammo: info.ammo, mode: shot.mode, special: shot.special || null, range: info.range, size, hindrance: hind, fp };
  const p0 = rng.pos ? rng.pos() : 0; // posición del primer dado (s8 E: ventana flakPick)
  const atk = SC.bestOfTwo(S, u, shot, CB.attackRoll(d, size, hind, fp), () => CB.attackRoll(d, size, hind, fp), rng, p0);
  rep.dice = atk.dice;
  if (atk.twice) { rep.twice = atk.twice; rep.pick = atk.pick; }
  if (atk.twice && rng.hint) rng.hint(p0 + (atk.pick ? atk.twice[0].length : 0)); // el grupo de Fate es la tirada elegida // s8 E: las dos tiradas del FlaKvierling y la elegida
  let spent = false;
  if ((shot.mode === 'opfire' || shot.mode === 'return') && !shot.neverSpent && !atk.auto && CB.becomesSpent(atk.dice, rof)) { u.spent = true; spent = true; } // 34.33 / 35.63
  rep.spent = spent;
  if (atk.miss) { rep.miss = true; log.push(rep); return { resolved: true, miss: true, spent, dice: atk.dice }; }
  rep.at = atk.total; log.push(rep);
  if (shot.special === 'SMOKE') { // 44.5: Smoke "5" (o WP) y el ataque termina
    placeSmoke(S, shot.target, u.side, !!shot.wp, rng, log);
    return { resolved: true, miss: false, spent, smoke: true, dice: atk.dice, at: atk.total };
  }
  // ---- Fire Defense: el jugador activo primero (34.15)
  const act = activeSide(S) || u.side;
  const defs = info.defenders.map((id) => ({ unit: id, side: S.units[id] && S.units[id].side })).filter((x) => x.side)
    .concat(info.sightings.map((id) => ({ marker: id, side: S.markers[id] && S.markers[id].side })).filter((x) => x.side));
  defs.sort((a, b) => (a.side === act ? 0 : 1) - (b.side === act ? 0 : 1));
  const hits = [];
  const mvOrder = !!(S.order && (S.order.name === 'Move' || S.order.name === 'Assault'));
  for (const df of defs) {
    if (df.unit) {
      const t = S.units[df.unit]; if (!t) continue;
      const dv = SH.defenseValue(S, t, info.ammo, u.hex);
      const moving = !!(t.activated && mvOrder);
      const ca = !!(t.combinedArms && C.isInf(t) && t.side !== u.side); // 35.3: el cover 0 lo reclama cada escuadra/pelotón marcado en el movimiento (noteo por unidad), no todo el hex
      const cov = SH.coverFor(S, t, info.los, { fromHex: u.hex, moving, combinedArms: ca });
      const r = CB.defenseRoll(d, dv, cov); const hit = CB.isHit(r.dt, atk.total);
      log.push({ e: 'defense', unit: t.id, dice: r.dice, defense: dv, cover: cov, dt: r.dt, at: atk.total, hit });
      if (hit) { C.hitUnit(S, t.id, rng, log); hits.push(t.id); }
    } else {
      const s = S.markers[df.marker]; if (!s) continue;
      const cov = SH.coverFor(S, { hex: s.hex, column: false, id: s.id }, info.los, { fromHex: u.hex });
      const r = CB.defenseRoll(d, 13, cov); const hit = CB.isHit(r.dt, atk.total);                          // 6.2: moral 13
      log.push({ e: 'defense', marker: s.id, dice: r.dice, defense: 13, cover: cov, dt: r.dt, at: atk.total, hit });
      if (hit) { C.revealSighting(S, s.id, log, 'hit'); hits.push(s.id); }  // 6.52: lo revelado no sufre este ataque
    }
  }
  return { resolved: true, miss: false, spent, hits, dice: atk.dice, at: atk.total };
}

/**
 * shot: {attacker:id, target:hex, ammo, mode:'fire'|'assault'|'opfire'|'return', special:null|APCR|HEAT|LMG|SMOKE|FLAME, pivot, combinedArms,
 *        noHindrance, neverSpent, bonusD (Bazooka +1D HE), wp (US, humo -> WP), flameTarget (id)}
 * -> {resolved, miss, spent, hits:[ids], smoke?}
 */
function directFire(S, shot, rng, log) {
  const u = S.units[shot.attacker]; if (!u) return { resolved: false };
  const special = shot.special || null;
  const bad = (why) => { log.push({ e: 'fireInvalid', unit: u.id, why }); return { resolved: false }; };
  if (special) { const w = specialInvalid(S, u, shot, special); if (w) return bad(w); }
  let ammo = shot.ammo; if (!ammo) { const f = C.face(u); ammo = f.ap ? 'AP' : 'HE'; }
  const info = SH.shotInfo(S, u, shot.target, { ammo, mode: shot.mode, special, pivot: shot.pivot, pf: shot.pf });
  if (!info.ok) return bad(info.why);
  if (special === 'FLAME') { // 44.2: el efecto precede al ataque, que continúa "como siempre"
    flameEffect(S, u, shot.flameTarget, rng, log);
    info.defenders = info.defenders.filter((id) => S.units[id]); info.sightings = info.sightings.filter((id) => S.markers[id]);
  }
  return resolveDirect(S, u, info, shot, rng, log);
}

// ============================================================ melé (34.2) y minas (43.3)
/**
 * shot: {attacker:id, target:unitId, mode:'fire'|'assault'|'opfire'|'return', special:null|'FLAME', flameTarget}
 * Firepower, defensa, arcos, rango y cover se ignoran; tabla de blanco numérico de la nacionalidad del atacante.
 */
function meleeFire(S, shot, rng, log) {
  const u = S.units[shot.attacker]; let t = S.units[shot.target];
  if (!u || !t || !u.hex || t.hex !== u.hex || t.side === u.side || C.cannotFire(u)) return { resolved: false };
  if (shot.special === 'FLAME') {
    const w = specialInvalid(S, u, shot, 'FLAME'); if (w) { log.push({ e: 'fireInvalid', unit: u.id, why: w }); return { resolved: false }; }
    flameEffect(S, u, shot.flameTarget, rng, log);
    t = S.units[shot.target];
    if (!t) { log.push({ e: 'melee', unit: u.id, target: shot.target, mode: shot.mode, miss: true, why: 'target gone' }); return { resolved: true, miss: true, spent: false }; }
  }
  const d = dice(rng);
  const tbl = t.side === 'US' ? 'GE' : 'US';                          // MELEE.GE = alemán contra unidad US
  let tn = null; try { tn = CB.meleeTarget(tbl, meleeRow(u), meleeCol(t)); } catch (e) { tn = null; }
  const fort = C.fortOf(S, t);
  const mod = CB.meleeDiceMod({ firerPlatoon: C.isPlatoon(u), targetInColumn: C.isVeh(t) && !!t.column, firerInColumn: C.isVeh(u) && !!u.column,
    targetFortified: !!(fort && C.FORT_TYPES.includes(fort.type)) });
  const size = CB.dieSize(mod);
  const hind = Math.max(1, C.smokeMap(S)[u.hex] || 0);               // 34.231: terreno ignorado, Smoke no
  const rep = { e: 'melee', unit: u.id, target: t.id, mode: shot.mode, tn, size, hindrance: hind };
  if (tn == null || size === 0) { rep.miss = true; rep.why = tn == null ? 'no effect' : 'auto miss'; log.push(rep); return { resolved: true, miss: true, spent: false }; }
  const r = CB.meleeRoll(d, size, hind, tn);
  rep.dice = r.dice; rep.sum = r.sum;
  let spent = false;
  if ((shot.mode === 'opfire' || shot.mode === 'return') && !shot.neverSpent && CB.becomesSpent(r.dice, C.def(u).front.rof || 0)) { u.spent = true; spent = true; }
  rep.spent = spent; rep.miss = r.miss; log.push(rep);
  if (r.miss) return { resolved: true, miss: true, spent };
  C.hitUnit(S, t.id, rng, log);
  return { resolved: true, miss: false, spent, hits: [t.id] };
}

/** Ataque de un marcador de Minas (43.3): fila "Mines" de la tabla de melé; hindrances ignorados; +1D si el blanco está en columna. */
function minesAttack(S, mine, unitId, rng, log) {
  const t = S.units[unitId]; if (!t) return { hit: false };
  const d = dice(rng);
  const tbl = t.side === 'US' ? 'GE' : 'US';
  let tn = null; try { tn = CB.meleeTarget(tbl, 'Mines', meleeCol(t)); } catch (e) { tn = null; }
  if (tn == null) return { hit: false };
  const fort = C.fortOf(S, t);
  const size = CB.dieSize(CB.meleeDiceMod({ targetInColumn: C.isVeh(t) && !!t.column, targetFortified: !!(fort && C.FORT_TYPES.includes(fort.type)) }));
  if (size === 0) return { hit: false };
  const r = CB.meleeRoll(d, size, 0, tn);                           // hindrance 0: "se ignoran siempre"
  log.push({ e: 'mines', unit: unitId, hex: mine.hex, tn, size, dice: r.dice, hit: !r.miss });
  if (!r.miss) C.hitUnit(S, unitId, rng, log, { why: 'mines' });
  return { hit: !r.miss };
}

// ============================================================ barrage (26)
const rowDirCache = new WeakMap();
/**
 * Dirección (0..5 de hex.js) hacia el hexrow "1" del mapa: la rejilla de precisión (26.2) apunta su "1" hacia allí.
 * Se deduce de la numeración de las etiquetas (n+1 -> n); mapas 0,1,3-7,9-11: E; mapas girados 2,8,12,13: W.
 */
function rowDir(m) {
  if (rowDirCache.has(m)) return rowDirCache.get(m);
  const byRow = {}; for (const l of m.labels) { const h = m.get(l); if (h.row != null) (byRow[h.row] = byRow[h.row] || {})[h.num] = l; }
  const votes = [0, 0, 0, 0, 0, 0];
  for (const r of Object.values(byRow)) for (const k of Object.keys(r)) { const a = r[+k + 1], b = r[k]; if (a && b) { const dd = m.dirBetween(a, b); if (dd >= 0) votes[dd]++; } }
  let best = 0; for (let i = 1; i < 6; i++) if (votes[i] > votes[best]) best = i;
  rowDirCache.set(m, best); return best;
}
/** Rejilla de precisión (26.2): roll (1..20, ya con modificadores; >=19 = centro) -> hex destino (null = fuera del mapa). */
function scatter(S, sr, roll) {
  const a = TB.ACCURACY[Math.max(1, Math.min(roll, 20))]; const m = C.getMap(S);
  if (a.dist === 0) return sr;
  const dir = (rowDir(m) + a.dir) % 6;
  let c = m.toCube(sr);
  for (let i = 0; i < a.dist; i++) c = H.cubeNeighbor(c, dir);
  return m.toLabel(c);
}

const FORT_COL = { mines: 'Mines/Wire', wire: 'Mines/Wire', roadblock: 'Entrench/Roadblk', entrenchments: 'Entrench/Roadblk', pillbox: 'Pillbox', bunker: 'Bunker' };
/** Cover de un blanco de barrage (26.4): terreno (Comm Trench 6) o fortificación (valor entre paréntesis); no acumulativo; en columna = 0. */
function barrageCover(S, d) {
  const t = C.terrainAt(S, d.hex); const TY = T.TYPES[t.type] || T.TYPES.open;
  let best = TY.barrageCover != null ? TY.barrageCover : TY.cover;
  const f = d.fort ? C.fortOf(S, d) : null;
  if (f && T.FORTS[f.type] && T.FORTS[f.type].cover) best = Math.max(best, T.FORTS[f.type].coverAlt);
  if (SC.isFortHex8 && SC.isFortHex8(S, d.hex)) best = Math.max(best, 11); // s8 C: cover de Bunker vs barrage (11)
  if (d.column && best > 0) best = 0; // 24.102
  return best;
}
/** hexes ocupados (unidad o Sighting, amigos o enemigos) a la mínima distancia de `landed` (26.6: si hay más de uno, elige el jugador que hace el barrage) */
function airTieHexes(S, landed) {
  const m = C.getMap(S); const occ = new Set();
  for (const u of C.unitList(S)) if (C.onMap(u)) occ.add(u.hex);
  for (const s of C.markerList(S)) if (s.type === 'sighting' && s.hex) occ.add(s.hex);
  let bd = Infinity, best = [];
  for (const h of occ) { const dd = m.distance(h, landed); if (dd < bd) { bd = dd; best = [h]; } else if (dd === bd) best.push(h); }
  return best.sort();
}
/** hex ocupado (unidad o Sighting, amiga o enemiga) más cercano a `landed`; empate: req.pick o, sólo sin elección posible (req.autoPick), el que más daña. */
function airImpactHex(S, req, landed) {
  const m = C.getMap(S); const cnt = {};
  for (const u of C.unitList(S)) if (C.onMap(u)) { const c = cnt[u.hex] = cnt[u.hex] || { en: 0, fr: 0 }; if (u.side === req.side) c.fr++; else c.en++; }
  for (const s of C.markerList(S)) if (s.type === 'sighting' && s.hex) { const c = cnt[s.hex] = cnt[s.hex] || { en: 0, fr: 0 }; if (s.side === req.side) c.fr++; else c.en++; }
  let bd = Infinity, best = [];
  for (const h of Object.keys(cnt)) { const dd = m.distance(h, landed); if (dd < bd) { bd = dd; best = [h]; } else if (dd === bd) best.push(h); }
  if (!best.length) return null;
  if (req.pick && best.includes(req.pick)) return req.pick;
  best.sort((a, b) => ((cnt[b].en - cnt[b].fr) - (cnt[a].en - cnt[a].fr)) || (a < b ? -1 : 1));
  return best[0];
}
/**
 * req: {card, asset:{barrage:'HeavyBattery'|..., air?}, side, sr:hex, smoke, wp, air, accBonus, autoAccurate, pick}
 * Pasos 26: Accuracy (1d20 + mod), Targeting (tabla), cover, 2d20 por pieza (fortificaciones, Sighting y unidades; amigas y enemigas).
 * -> {offmap} | {smoke:true, center} | {impact:[hex], center, pieces}
 */
function barrage(S, req, rng, log) {
  const d = dice(rng); const m = C.getMap(S);
  const asset = req.asset || (req.card != null ? A.ASSETS[req.card] : null) || {};
  const air = req.air != null ? !!req.air : !!asset.air; // 3.B (Pre-Registered Fire): la carta aérea actúa como Heavy Battery = barrage de ARTILLERÍA (7 hexes) aunque la carta sea aérea
  if (!req.sr || !m.has(req.sr)) { log.push({ e: 'barrageInvalid', sr: req.sr }); return { offmap: true, invalid: true }; }
  let landed;
  if (req.resume) landed = req.resume.landed; // 26.6: reanudación tras la elección del jugador entre hexes aéreos empatados (la precisión ya se tiró)
  else {
    let roll = null, final = 20;
    if (!req.autoAccurate) { roll = d.d(20); final = Math.min(20, roll + (req.accBonus || 0)); }
    landed = scatter(S, req.sr, final);
    log.push({ e: 'accuracy', sr: req.sr, roll, bonus: req.autoAccurate ? null : (req.accBonus || 0), final, landed });
    if (!landed) { log.push({ e: 'barrageOffMap' }); return { offmap: true }; } // 26.21
  }
  if (req.smoke) { // 26.23: Smoke pleno en el hex y en los seis adyacentes
    // 41.21: "whenever the US player would place a 5 Smoke marker in a hex ... option of a 2": cada colocación es independiente -> ventana smokePlace por hex (req.wpPerHex)
    if (req.wpPerHex && req.wp && req.side === 'US') return { smoke: true, center: landed, wpWindow: m.within(landed, 1) };
    for (const h of m.within(landed, 1)) placeSmoke(S, h, req.side, !!req.wp, rng, log);
    return { smoke: true, center: landed };
  }
  let hexes;
  if (air) { // 26.24: aviones = un solo hex ocupado (el más cercano); con empate "the barraging player chooses" (26.6): ventana airImpact salvo req.pick / req.autoPick
    const ties = airTieHexes(S, landed);
    if (req.pick && ties.includes(req.pick)) hexes = [req.pick];
    else if (ties.length > 1 && !req.autoPick) return { airTie: ties, landed };
    else { const h = airImpactHex(S, req, landed); hexes = h ? [h] : []; }
  }
  else hexes = m.within(landed, 1);                                           // artillería = 7 hexes
  const row = req.row || asset.barrage;
  if (!TB.BARRAGE[row]) { log.push({ e: 'barrageInvalid', row }); return { impact: hexes, center: landed, pieces: 0 }; }
  // piezas: fortificaciones, luego Sighting, luego unidades (orden de la tabla, paso 6)
  const pieces = [];
  for (const h of hexes) for (const mk of C.markerList(S)) if (mk.hex === h && FORT_COL[mk.type]) pieces.push({ kind: 'fort', id: mk.id, hex: h });
  for (const h of hexes) for (const mk of C.markerList(S)) if (mk.hex === h && mk.type === 'sighting') pieces.push({ kind: 'sighting', id: mk.id, hex: h });
  for (const h of hexes) for (const u of C.unitsAt(S, h)) pieces.push({ kind: 'unit', id: u.id, hex: h });
  let n = 0;
  for (const p of pieces) {
    const woodsAB = !air && !!(T.TYPES[C.terrainAt(S, p.hex).type] || {}).airBurst; // 42.91: sólo artillería
    let col, cover = 0, ent;
    if (p.kind === 'fort') { ent = S.markers[p.id]; if (!ent) continue; col = FORT_COL[ent.type]; }                      // la fortificación no recibe cover
    else if (p.kind === 'sighting') { ent = S.markers[p.id]; if (!ent) continue; col = 'Morale13'; cover = barrageCover(S, { hex: p.hex }); } // 6.2
    else { ent = S.units[p.id]; if (!ent) continue; col = barrageCol(ent); cover = barrageCover(S, ent); }
    const tn = CB.barrageTarget(row, col, cover, { woodsArtillery: woodsAB });
    if (tn == null) continue; // "–": sin posibilidad de daño
    n++;
    const r = CB.barrageHit(d, tn);
    const ev = { e: 'barrageRoll', piece: p.kind, hex: p.hex, col, cover, tn, dice: r.dice, hit: r.hit };
    if (p.kind === 'unit') ev.unit = p.id; else ev.marker = p.id;
    log.push(ev);
    if (!r.hit) continue;
    if (p.kind === 'fort') { for (const u of C.unitList(S)) if (u.fort === p.id) u.fort = null; delete S.markers[p.id]; log.push({ e: 'fortEliminated', marker: p.id, type: ent.type, hex: p.hex }); }
    else if (p.kind === 'sighting') C.revealSighting(S, p.id, log, 'barrage');
    else C.hitUnit(S, p.id, rng, log); // las escuadras de un pelotón eliminado no están en `pieces` (26.6)
  }
  return { impact: hexes, center: landed, pieces: n };
}

// ============================================================ disparos de activos (45.2, 45.13, 45.14, 45.6/45.7)
/**
 * Bazooka / Panzerfaust / RPzB: req {shooter:id, target:hex, fp, ammo:'AP', card, plusD:boolean, minRange, maxRange}
 *  - AP (por defecto): ataque directo de FP fijo (17/41/33) a alcance 1..maxRange, sin long/extreme; 2d10, +1D si está adyacente.
 *  - plusD: ataque HE normal de la unidad con +1D contra un hex con edificio o fortificación, alcance <= maxRange.
 * Fighter / Fighter Bomber: req {card|asset, air:true, side, sr, srs?[], accBonus} -> barrage(es) de aviación.
 */
function assetShot(S, req, rng, log) {
  const card = req.card != null ? A.ASSETS[req.card] : null;
  if (req.air || (card && card.air) || (req.asset && req.asset.air)) {
    const srs = req.srs || [req.sr]; let last = null;
    for (const sr of srs) last = barrage(S, Object.assign({ autoPick: true }, req, { sr, air: true, side: req.side || (card && card.side) }), rng, log);
    return last;
  }
  const u = S.units[req.shooter]; if (!u || !u.hex) return { resolved: false };
  const minR = req.minRange != null ? req.minRange : (card && card.minRange) || 1;
  const maxR = req.maxRange != null ? req.maxRange : (card && card.maxRange) || 2;
  if (!C.isInf(u) || u.hit || C.inMelee(S, u)) return { resolved: false };
  const m = C.getMap(S); const range = m.distance(u.hex, req.target);
  if (range < minR || range > maxR) return { resolved: false };
  if (req.plusD) {
    const t = C.terrainAt(S, req.target);
    const fortHere = C.markerList(S).some((x) => x.hex === req.target && (C.FORT_TYPES.includes(x.type) || C.HARMFUL.includes(x.type)));
    if (t.type !== 'building' && !fortHere) return { resolved: false };
    return directFire(S, { attacker: u.id, target: req.target, ammo: 'HE', mode: 'fire', bonusD: 1, neverSpent: true }, rng, log);
  }
  const allDef = SH.defendersAt(S, req.target, 'AP');
  if (!allDef.some((x) => x.side !== u.side)) return { resolved: false };
  const los = L.hasLOS(m, u.hex, req.target, SH.losOptsFor(S, u));
  if (!los.los) return { resolved: false };
  const netMod = range === 1 ? 1 : 0; // +1D a hex adyacente; sin long/extreme (45.2)
  const info = { ok: true, ammo: 'AP', mode: 'fire', special: null, range, fp: req.fp, fpElev: los.elevation.fpMod, netMod, size: CB.dieSize(netMod), los, pivoted: false,
    hindrance: los.hindrance, defenders: allDef.map((x) => x.id), sightings: [] }; // 34.15: también las unidades amigas del hex se defienden
  const res = resolveDirect(S, u, info, { attacker: u.id, target: req.target, mode: 'fire', neverSpent: true }, rng, log);
  log.push({ e: 'assetShot', unit: u.id, target: req.target, fp: req.fp, dice: res.dice, miss: !!res.miss });
  return res;
}

module.exports = { directFire, meleeFire, minesAttack, barrage, assetShot, wpAttack, addSmoke, placeSmoke, flameEffect, scatter, rowDir, barrageCover, meleeRow, meleeCol, barrageCol, FORT_COL };
