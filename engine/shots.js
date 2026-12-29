'use strict';
// Preparación de ataques de fuego directo (Rulebook 34.1): rango, LOS, arco, dados. Lo usan rules.js (legalidad) y fire*.js
// (resolución). NO tira dados.
const C = require('./core');
const L = require('./los');
const H = require('./hex');
const CB = require('./combat');
const T = require('./terrain');
const SC = require('./scen'); // reglas de escenario: unidades estáticas (s8 C/E) y bloqueos de fuego

/** Opciones de LOS para un tirador (3.4, 43.13, 42.42, 8): Smoke del estado + fortificación/cráter del tirador */
function losOptsFor(S, u) {
  const o = { smoke: C.smokeMap(S) };
  const f = C.fortOf(S, u);
  const sg = {};
  if (f && (f.type === 'bunker' || f.type === 'pillbox')) { sg.fort = f.type; sg.facing = f.facing || 0; }
  else if (f) sg.fort = f.type;
  if (u.insideCrater) sg.insideCrater = true;
  if (Object.keys(sg).length) o.sighter = sg;
  return o;
}
/** Defensores de un hex ante el ataque de `side`: unidades con la defensa adecuada. insideCrater: inmunes a fuego directo (42.42). */
function defendersAt(S, hex, ammo) {
  return C.unitsAt(S, hex).filter((u) => !u.insideCrater && (ammo === 'AP' ? C.hasArmor(u) : C.hasMorale(u)));
}
const sightingsAt = (S, hex) => C.markerList(S).filter((m) => m.type === 'sighting' && m.hex === hex);

/** Rango máximo impreso efectivo (7.A: alcance impreso 1 para todos los alemanes hasta el fin de su primera orden) */
function printedRange(S, u, ammo, special) {
  const fp = C.face(u)[ammo === 'AP' ? 'ap' : 'he']; if (!fp) return 0;
  let r = fp[1];
  if (S.special.s7A && u.side === 'GE' && S.special.s7A !== 'done') r = 1;
  if (special === 'LMG') r += 1; // 44.4
  return r;
}

/**
 * Descripción del ataque directo de `u` contra el hex `target`.
 * o: {ammo:'AP'|'HE', mode:'fire'|'assault'|'opfire'|'return', special:null|'APCR'|'HEAT'|'LMG'|'SMOKE'|'FLAME', pivot:boolean, ignoreLOS}
 * -> {ok, why, ammo, range, band, printed, fp, fpElev, size, netMod, los, arc, pivotTo, pivoted, hindrance, defenders, sightings}
 * size = tamaño de dado (0 = fallo automático, 6/8/10/12/20).
 */
function shotInfo(S, u, target, o = {}) {
  const ammo = o.ammo, mode = o.mode || 'fire', special = o.special || null;
  const bad = (why) => ({ ok: false, why });
  if (!u || !u.hex || u.hidden) return bad('no unit');
  if (C.cannotFire(u)) return bad('hit marker F');
  if (C.inMelee(S, u)) return bad('in melee');
  const f = C.face(u); const stat = f && f[ammo === 'AP' ? 'ap' : 'he'];
  if (!stat) return bad('no ' + ammo + ' FP');
  if (special === 'SMOKE' || special === 'FLAME') { /* ataque normal con efecto añadido */ }
  const m = C.getMap(S);
  const range = m.distance(u.hex, target);
  if (range < 1) return bad('same hex');
  const printed = printedRange(S, u, ammo, special);
  const band = H.rangeBand(range, printed);
  if (band === 'out') return bad('out of range');
  if (special === 'APCR' && (ammo !== 'AP' || range > 8)) return bad('APCR range');
  if (special === 'HEAT' && ammo !== 'AP') return bad('HEAT needs AP');
  // ---- objetivo
  // 34.15: "both players must make Fire Defense rolls" -> también las unidades/Sighting AMIGOS del hex (p. ej. una melé) se defienden; hace falta al menos un blanco enemigo
  const allDef = defendersAt(S, target, ammo), allSg = ammo === 'HE' ? sightingsAt(S, target) : [];
  const def = allDef.filter((x) => x.side !== u.side), sg = allSg.filter((x) => x.side !== u.side);
  if (!def.length && !sg.length && special !== 'SMOKE') return bad('no valid defender'); // 44.5: el humo puede lanzarse a un hex vacío
  // ---- LOS
  const lo = losOptsFor(S, u);
  const los = L.hasLOS(m, u.hex, target, lo);
  if (!los.los) return Object.assign(bad('no LOS: ' + los.reasonCode), { los });
  const blk = SC.fireBlock(S, u, target, los); if (blk) return bad(blk); // s8 C: cañón en el Fuerte no dispara a/a través de otro hex del Fuerte
  // ---- arco de fuego (3.4, 34.121, 34.13)
  let pivotTo = null, pivoted = false, flankLoose = false, pivotOpts = null;
  if (C.isLong(u)) {
    const ar = L.targetingArc(m, { facing: u.facing, arc: C.def(u).arc }, u.hex, target);
    if (ar.needsPivot) { if (C.cannotMove(u)) return bad('pivot needed, M hit'); pivotTo = ar.pivotFacing; pivoted = true; pivotOpts = ar.pivotOpts; }
    else if (ar.looseFlankShot) {
      if (o.pivot && ar.pivotAlt && !C.cannotMove(u)) { pivotTo = ar.pivotAlt.pivotFacing; pivoted = true; pivotOpts = ar.pivotOpts; } else flankLoose = true;
    }
    if (pivoted && o.pf != null) { if (!(pivotOpts || []).includes(o.pf)) return bad('invalid targeting pivot facing'); pivotTo = o.pf; } // 34.121: el dueño elige el facing final (cualquiera que ponga el hex en el arco frontal)
    // bunker/pillbox: sólo arco frontal de la apertura -> ya aplicado en LOS (43.13)
  }
  if (pivoted && SC.isStatic(S, u)) return bad('static unit may not pivot'); // s8 C/E
  const netMod = CB.directFireDiceMod({ assault: mode === 'assault', range, printedRange: printed, adjacent: range === 1, pivoted, flankLoose, apOpFire: mode === 'opfire' && ammo === 'AP' });
  const size = CB.dieSize(netMod);
  let fp = stat[0];
  if (special === 'APCR') fp += 9 - range;      // 44.1: +8 a alcance 1 ... +1 a alcance 8
  if (special === 'HEAT') fp += 8;              // 44.3
  const fpElev = los.elevation.fpMod;           // 24.56
  return { ok: true, ammo, mode, special, range, band, printed, fp, fpElev, size, netMod, los, pivotTo, pivoted, pivotOpts, flankLoose, hindrance: los.hindrance,
    defenders: allDef.map((x) => x.id), sightings: allSg.map((x) => x.id), auto: size === 0 };
}

/** Defensa de un defensor ante un ataque desde `fromHex` (3.25, 34.15): armor [frente, flanco] o morale */
function defenseValue(S, d, ammo, fromHex) {
  const f = C.face(d);
  const v = ammo === 'AP' ? f.armor : f.morale;
  if (v == null) return null;
  if (!Array.isArray(v)) return v;
  if (v.length < 2 || !C.isLong(d) || d.facing == null || !fromHex || fromHex === d.hex) return v[0];
  const z = H.arcZone(d.facing, C.getMap(S).toCube(d.hex), C.getMap(S).toCube(fromHex));
  return z === 'flank' ? v[1] : v[0];
}
/**
 * Cover aplicable al defensor (24.3, 43, 42): max(terreno, hexside, fortificación); en columna: positivo -> 0 (24.102);
 * activado para Move/Assault en abierto: -1 (24.6) salvo Combined Arms (35.3). losRes = resultado de hasLOS.
 * ctx: {fromHex, moving:boolean, combinedArms:boolean, barrage:boolean}
 */
function coverFor(S, d, losRes, ctx = {}) {
  const m = C.getMap(S), t = C.terrainAt(S, d.hex);
  let best = losRes && losRes.cover ? Math.max(losRes.cover.hex || 0, losRes.cover.hexside ? losRes.cover.hexside.value : 0) : (T.TYPES[t.type] ? T.TYPES[t.type].cover : 0);
  if (t.type === 'open' && t.craters) best = Math.max(0, best - (T.TYPES.open.cover));
  if (SC.isFortHex8 && SC.isFortHex8(S, d.hex)) best = Math.max(best, ctx.barrage ? 11 : 8); // s8 C: los hexes del Fuerte son edificios con el cover de un Bunker (8; 11 vs barrage), no acumulable
  const f = C.fortOf(S, d);
  if (f && T.FORTS[f.type] && T.FORTS[f.type].cover) {
    const F = T.FORTS[f.type]; let alt = ctx.barrage;
    if (!alt && F.apertures && ctx.fromHex && d.hex !== ctx.fromHex) alt = H.arcZone(f.facing || 0, m.toCube(d.hex), m.toCube(ctx.fromHex)) === 'flank';
    best = Math.max(best, alt ? F.coverAlt : F.cover);
  } else if (f && f.type === 'entrenchments') best = Math.max(best, ctx.barrage ? 6 : 3);
  if (d.column && best > 0) best = 0;
  if (ctx.moving && best <= 0 && t.type === 'open' && !ctx.combinedArms) return -1;
  return best;
}

/** Lanzallamas (44.2): unidades o Sighting enemigos en el hex de `u` o adyacente */
function flameCandidates(S, u) {
  const hs = new Set(C.getMap(S).within(u.hex, 1));
  return C.unitList(S).filter((x) => C.onMap(x) && x.side !== u.side && hs.has(x.hex)).map((x) => x.id)
    .concat(C.markerList(S).filter((x) => x.type === 'sighting' && x.side !== u.side && hs.has(x.hex)).map((x) => x.id));
}
/** Candidatos de objetivo para `u`: hexes con unidades/sightings enemigos visibles (no ocultos) dentro de 3x alcance máximo */
function candidateTargets(S, u) {
  const m = C.getMap(S); const out = new Set();
  for (const e of C.unitList(S)) if (C.onMap(e) && e.side !== u.side) out.add(e.hex);
  for (const s of C.markerList(S)) if (s.type === 'sighting' && s.hex && s.side !== u.side) out.add(s.hex);
  const maxR = Math.max(...['ap', 'he'].map((k) => { const x = C.face(u)[k]; return x ? x[1] * 3 + 3 : 0; }), 0);
  return [...out].filter((h) => h !== u.hex && m.distance(u.hex, h) <= maxR);
}
/** 34.121 "arcs may be pivoted ... at their owner's discretion": además de la opción con el giro mínimo, una variante `pf` por cada otro facing que pone el objetivo en el arco frontal */
function pushPf(out, o, S, u, t, so) {
  out.push(o);
  if (o.info.pivoted && o.info.pivotOpts && o.info.pivotOpts.length > 1)
    for (const f of o.info.pivotOpts) if (f !== o.info.pivotTo) { const i3 = shotInfo(S, u, t, Object.assign({}, so, { pf: f })); if (i3.ok) out.push(Object.assign({}, o, { pf: f, info: i3 })); }
}
/**
 * Todas las opciones de disparo directo legales de `u`: [{target, ammo, pivot, special, info}]
 * mode: fire | assault | opfire | return. forceAmmo: 'AP'|'HE' (Op/Return Fire, 35.61/34.31: AP vs blindado, HE vs moral; ambos -> elección)
 */
function fireOptions(S, u, mode, targets, specials) {
  const out = [];
  const tl = targets || candidateTargets(S, u);
  for (const t of tl) {
    for (const ammo of ['AP', 'HE']) {
      for (const pivot of C.isLong(u) && C.def(u).arc === 'loose' ? [false, true] : [false]) {
        const info = shotInfo(S, u, t, { ammo, mode, pivot });
        // 34.13/34.121: un disparo imposible por dados (-3D neto) es "auto miss" pero el pivote de targeting SÍ se hace: se ofrece (también en Return/Op Fire: 34.121, ejemplo del cañón; no queda Spent) si hay pivote
        // 44.4: el LMG amplía el alcance impreso (+1): un blanco fuera del alcance base (3x) puede ser legal SÓLO con LMG
        const baseOk = info.ok && !(info.auto && !info.pivoted) && !(pivot && !info.pivoted);
        if (!baseOk && !(specials && !u.hit && (C.face(u).sp || '').includes('L') && ['fire', 'assault', 'opfire', 'return'].includes(mode))) continue;
        if (baseOk) pushPf(out, { target: t, ammo, pivot, special: null, info }, S, u, t, { ammo, mode, pivot });
        if (specials && !u.hit && (mode === 'fire' || mode === 'assault' || mode === 'opfire' || mode === 'return')) {
          const sp = C.face(u).sp || '';
          const list = [];
          if (sp.includes('A') && ammo === 'AP') list.push('APCR');
          if (sp.includes('H') && ammo === 'AP') list.push('HEAT');
          if (sp.includes('L')) list.push('LMG');
          if (sp.includes('S') && mode !== 'opfire' && mode !== 'return') list.push('SMOKE');
          if (sp.includes('F') && flameCandidates(S, u).length) list.push('FLAME'); // 44.2
          for (const s of list) {
            if (!baseOk && s !== 'LMG') continue;
            const i2 = shotInfo(S, u, t, { ammo, mode, pivot, special: s });
            if (i2.ok && !i2.auto && (!pivot || i2.pivoted)) {
              pushPf(out, { target: t, ammo, pivot, special: s, info: i2 }, S, u, t, { ammo, mode, pivot, special: s });
              if (s === 'SMOKE' && u.side === 'US') pushPf(out, { target: t, ammo, pivot, special: s, wp: true, info: i2 }, S, u, t, { ammo, mode, pivot, special: s }); // 41.21: el US puede elegir WP también con la acción especial Smoke
            }
          }
        }
      }
    }
  }
  return out;
}
module.exports = { losOptsFor, defendersAt, sightingsAt, printedRange, shotInfo, defenseValue, coverFor, candidateTargets, fireOptions, flameCandidates };
