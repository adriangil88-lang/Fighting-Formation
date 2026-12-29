'use strict';
// Línea de visión FF:29. Implementa 23 (LOS), 24.4-24.5x (obstáculos, hindrances, elevación, crestas, blind hexes),
// 24.8 (carretera), 8 (Smoke), 42.1/42.4/42.8 (bocage, cráteres, obstáculo anticarro), 43.1/43.13 (aperturas de
// bunker/pillbox), 3.4/34.121 (arcos de fuego), 26.1 (spotting), 6.3 (sighting). Decisiones en LOS_NOTES.md.
//
// Modelo geométrico: "cuerda tensa" entre los puntos centrales (23.1) sobre hexágonos regulares (circunradio 1).
// Un hex es "intermedio" si la cuerda atraviesa su INTERIOR; si sólo corre a lo largo de un hexside se trata como
// "rozamiento" (graze) de los dos hexes contiguos; si sólo toca un vértice se ignora (salvo Smoke). Como el terreno
// sólo se conoce por tipo de hex (no por polígono de arte), el tipo vale para todo el hex (23.1/24.1: el tipo de un hex
// es el más alto de la jerarquía "aunque no domine el hex").
const H = require('./hex');
const T = require('./terrain');

const SQ3 = H.SQ3, APO = SQ3 / 2;
const NORM = [0, 1, 2, 3, 4, 5].map((k) => ({ x: Math.cos(k * Math.PI / 3), y: Math.sin(k * Math.PI / 3) }));
const TANG = NORM.map((n) => ({ x: -n.y, y: n.x }));

// ---------- geometría ----------
function clip(P0, P1, C, scale) {
  let t0 = 0, t1 = 1;
  const dx = P1.x - P0.x, dy = P1.y - P0.y;
  for (let k = 0; k < 6; k++) {
    const n = NORM[k];
    const num = APO * scale - (n.x * (P0.x - C.x) + n.y * (P0.y - C.y));
    const den = n.x * dx + n.y * dy;
    if (Math.abs(den) < 1e-12) { if (num < 0) return null; continue; }
    const t = num / den;
    if (den > 0) { if (t < t1) t1 = t; } else if (t > t0) t0 = t;
    if (t0 > t1) return null;
  }
  return [t0, t1];
}
const at = (P0, P1, t) => ({ x: P0.x + (P1.x - P0.x) * t, y: P0.y + (P1.y - P0.y) * t });
/** índices de hexside de un hex (centro C) sobre los que cae el punto p (puede ser 2 si es un vértice) */
function edgesAt(p, C) {
  const out = [];
  for (let k = 0; k < 6; k++) {
    const rel = { x: p.x - C.x, y: p.y - C.y };
    if (Math.abs(NORM[k].x * rel.x + NORM[k].y * rel.y - APO) < 1e-6 && Math.abs(TANG[k].x * rel.x + TANG[k].y * rel.y) <= 0.5 + 1e-6) out.push(k);
  }
  return out;
}
const pairKey = (a, b) => { const A = a.x + ',' + a.z, B = b.x + ',' + b.z; return A < B ? A + '/' + B : B + '/' + A; };

// ---------- terreno de un hex ----------
const OPEN = { type: 'open', level: 0, road: false, roadSides: [], craters: false, fullArtworkSides: [] };
function terr(map, label) { return (map.hexes[label] && map.hexes[label].terrain) || OPEN; }
function losClass(t) {
  const d = T.TYPES[t.type] || T.TYPES.open;
  if (t.type === 'open' && t.craters) return 'clear'; // 42.4 LOS clear (42.42: ver insideCrater)
  return d.los; // 'obstacle' | 'clear' | {hinder:n}
}
function hexCover(t) { return t.type === 'open' && t.craters ? 0 : (T.TYPES[t.type] || T.TYPES.open).cover; }

/**
 * Traza la cuerda y devuelve los pasos intermedios, los cruces de hexside y los hexes tocados.
 */
// Memoización (sólo rendimiento): trace es pura sobre (mapa, A, B, minChord) y sus llamantes sólo leen el resultado. El mapa (edges, toLabel) no cambia tras construirse.
const TRACE_CACHE = new WeakMap();
function trace(map, A, B, minChord) {
  let c = TRACE_CACHE.get(map); if (!c) { c = new Map(); TRACE_CACHE.set(map, c); }
  const k = A + '|' + B + '|' + minChord, hit = c.get(k); if (hit) return hit;
  const r = traceRaw(map, A, B, minChord); c.set(k, r); return r;
}
function traceRaw(map, A, B, minChord) {
  const ca = map.toCube(A), cb = map.toCube(B);
  const P0 = H.hexCenter(ca), P1 = H.hexCenter(cb);
  const L = Math.hypot(P1.x - P0.x, P1.y - P0.y);
  const qs = [ca.x, cb.x], rs = [ca.z, cb.z];
  const q0 = Math.min(...qs) - 2, q1 = Math.max(...qs) + 2, r0 = Math.min(...rs) - 1, r1 = Math.max(...rs) + 1;
  const steps = [], touched = new Set(), seenGraze = new Set(), offmap = [];
  const interiorMin = 1e-4 + minChord * SQ3 / Math.max(L, 1e-9); // en unidades de t
  for (let q = q0; q <= q1; q++) for (let r = r0; r <= r1; r++) {
    const c = H.cube(q, r);
    if (H.cubeEq(c, ca) || H.cubeEq(c, cb)) continue;
    const C = H.hexCenter(c);
    // descarte rápido: distancia del centro al segmento > circunradio
    const dx = P1.x - P0.x, dy = P1.y - P0.y;
    const tt = Math.max(0, Math.min(1, ((C.x - P0.x) * dx + (C.y - P0.y) * dy) / (L * L)));
    if (Math.hypot(P0.x + dx * tt - C.x, P0.y + dy * tt - C.y) > 1.0001) continue;
    const label = map.toLabel(c);
    const inner = clip(P0, P1, C, 1 - 1e-7);
    if (inner && inner[1] - inner[0] > 1e-4 / Math.max(L, 1e-9)) {
      if (inner[1] - inner[0] < interiorMin) { if (label) touched.add(label); continue; } // roce de esquina < minChord
      if (!label) { offmap.push(c); continue; }
      touched.add(label);
      const p0 = at(P0, P1, inner[0]), p1 = at(P0, P1, inner[1]);
      steps.push({ t0: inner[0], kind: 'interior', hexes: [label], entry: edgesAt(p0, C), exit: edgesAt(p1, C) });
      continue;
    }
    const outer = clip(P0, P1, C, 1 + 1e-7);
    if (!outer) continue;
    const len = (outer[1] - outer[0]) * L;
    if (len > 1e-3) { // corre a lo largo de un hexside
      const mid = at(P0, P1, (outer[0] + outer[1]) / 2);
      const k = edgesAt(mid, C)[0];
      if (k === undefined) continue;
      const nc = H.cubeNeighbor(c, k);
      const key = pairKey(c, nc);
      if (label) touched.add(label);
      if (seenGraze.has(key)) continue;
      seenGraze.add(key);
      const nl = map.toLabel(nc);
      if (!label || !nl) { offmap.push(label ? nc : c); continue; }
      if (nl === A || nl === B) continue;
      touched.add(nl);
      steps.push({ t0: outer[0], kind: 'graze', hexes: [label, nl], edge: H.edgeKey(label, nl) });
    } else if (label) touched.add(label); // sólo vértice: cuenta para Smoke (23.33), no para terreno
  }
  steps.sort((a, b) => a.t0 - b.t0);

  // cruces de hexside entre cualquier par de hexes relevantes (tocados + extremos)
  const rel = new Set([A, B, ...touched]);
  const crossings = [], seenEdge = new Set();
  for (const u of rel) {
    const cu = map.toCube(u), Cu = H.hexCenter(cu);
    for (let k = 0; k < 6; k++) {
      const cv = H.cubeNeighbor(cu, k), pk = pairKey(cu, cv);
      if (seenEdge.has(pk)) continue;
      const v = map.toLabel(cv);
      if (!v) continue;
      const n = NORM[k], tg = TANG[k];
      const f0 = n.x * (P0.x - Cu.x) + n.y * (P0.y - Cu.y) - APO, f1 = n.x * (P1.x - Cu.x) + n.y * (P1.y - Cu.y) - APO;
      let hit = null;
      if (Math.abs(f0) < 1e-9 && Math.abs(f1) < 1e-9) {
        const s0 = tg.x * (P0.x - Cu.x) + tg.y * (P0.y - Cu.y), s1 = tg.x * (P1.x - Cu.x) + tg.y * (P1.y - Cu.y);
        const lo = Math.max(Math.min(s0, s1), -0.5), hi = Math.min(Math.max(s0, s1), 0.5);
        if (hi - lo > 1e-6) hit = { along: true, t: 0.5 };
      } else if ((f0 < -1e-9 && f1 > 1e-9) || (f0 > 1e-9 && f1 < -1e-9)) {
        const t = f0 / (f0 - f1), p = at(P0, P1, t);
        const s = tg.x * (p.x - Cu.x) + tg.y * (p.y - Cu.y);
        if (Math.abs(s) < 0.5 - 1e-7) hit = { along: false, t };
      }
      if (hit) { seenEdge.add(pk); crossings.push({ u, v, key: H.edgeKey(u, v), type: map.edges[H.edgeKey(u, v)] || null, ...hit }); }
    }
  }
  // hexsides del hex objetivo por los que entra la cuerda (para cover 42.1/42.8): 1 hexside o 2 si pasa por un vértice
  let entryEdges = [];
  if (A !== B) {
    const CB = H.hexCenter(cb), cl = clip(P0, P1, CB, 1 + 1e-7);
    if (cl) {
      const p = at(P0, P1, cl[0]);
      entryEdges = edgesAt(p, CB).map((k) => map.neighbor(B, k)).filter(Boolean).map((v) => ({ v, key: H.edgeKey(B, v), type: map.edges[H.edgeKey(B, v)] || null }));
    }
  }
  return { steps, crossings, touched, entryEdges, offmap, length: L };
}

// ---------- crestas (24.51) ----------
const CREST_TOL = 0.1; // tramo mínimo (en anchos de hex) para que un nivel cuente: absorbe el error del raster
/**
 * Crest Lines (24.511-24.513) sobre la geometría real: se muestrea el nivel del terreno a lo largo de la cuerda
 * (raster map.crest; sin raster, el nivel del hex que contiene el punto). Depresión = nivel -1 real.
 *  - extremos a distinto nivel (24.512): la cuerda no puede pisar, en un hex INTERMEDIO, terreno de nivel >= al del extremo
 *    alto ("never passes through a Crest Line of equal or greater height in an intervening hex"; visto desde abajo: "sólo
 *    el hex cresta inicial de cada nivel superior"). Las crest lines dentro de los hexes extremos no bloquean.
 *  - cualquier tramo, en un hex intermedio, de nivel superior al de ambos extremos bloquea (24.513).
 * Devuelve null o {hex, rule}.
 */
function crestCheck(map, A, B, Lo, Lt, touched) {
  const hi = Math.max(Lo, Lt), HX = Lo === Lt ? null : (Lo > Lt ? A : B);
  const ha = map.hexes[A], hb = map.hexes[B];
  const cands = [A, B, ...touched].filter((l, i, a) => map.hexes[l] && a.indexOf(l) === i).map((l) => map.hexes[l]);
  const dist = Math.hypot(hb.x - ha.x, hb.y - ha.y) / H.W;
  const N = Math.max(8, Math.ceil(dist * 40)), need = Math.max(1, Math.round(CREST_TOL * 40));
  const cr = map.crest;
  if (!cr && cands.every((c) => ((c.terrain && c.terrain.level) || 0) === hi)) return null; // mapa llano: nada que comprobar
  let run = 0, runHex = null, runRule = null;
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = ha.x + (hb.x - ha.x) * t, y = ha.y + (hb.y - ha.y) * t;
    let best = null, bd = Infinity;
    for (const c of cands) { const d = (c.x - x) * (c.x - x) + (c.y - y) * (c.y - y); if (d < bd) { bd = d; best = c; } }
    let lv;
    if (cr) { const px = Math.min(cr.w - 1, Math.max(0, Math.floor(x / cr.scale))), py = Math.min(cr.h - 1, Math.max(0, Math.floor(y / cr.scale))); lv = cr.data[py * cr.w + px]; }
    else lv = (best.terrain && best.terrain.level) || 0;
    let rule = null;
    if (best.label === A || best.label === B) rule = null;       // 24.512: sólo cuentan las Crest Lines "in an intervening hex"
    else if (lv > hi) rule = '24.513';
    else if (HX && lv >= hi) rule = '24.512';
    if (rule) { run++; if (run === 1) { runHex = best.label; runRule = rule; } if (run >= need) return { hex: runHex, rule: runRule }; }
    else run = 0;
  }
  return null;
}

// ---------- reglas por hex intermedio ----------
function evalHex(map, label, i, n, ctx, step) {
  const t = terr(map, label), L = t.level || 0;
  const { Lo, Lt } = ctx;
  // 24.512 / 24.513: las crestas se resuelven con la geometría de crest lines (crestCheck)
  // carretera (24.8): LOS clara si la cuerda va directamente por la carretera
  if (t.road && step && step.kind === 'interior') {
    const rs = new Set(t.roadSides.map((s) => H.DIR_INDEX[s]));
    if (step.entry.some((k) => rs.has(k)) && step.exit.some((k) => rs.has(k))) return { hind: 1, road: true };
  }
  const cls = losClass(t), top = Math.max(Lo, Lt);
  if (cls === 'obstacle') {
    if (L >= top) return { block: `obstacle:${label}:${t.type}`, rule: '23.2/24.4' };
    // 24.52/24.53: obstáculo de nivel inferior al extremo más alto: se ve por encima salvo el "blind hex" detrás
    if (Lo > Lt) { if (i === n - 1 && Lt <= L) return { block: `blind:${label}`, rule: '24.53' }; }
    else if (Lt > Lo) { if (i === 0 && Lo <= L) return { block: `blind:${label}`, rule: '24.53' }; }
    return { hind: 1 };
  }
  if (cls && cls.hinder) return L >= top ? { hind: cls.hinder, src: `${label}:${t.type}` } : { hind: 1 }; // 24.54
  return { hind: 1 };
}

/** Clasificación de fortificación del extremo (opts.sighter / opts.target = {fort, facing, insideCrater}) */
function checkFort(who, name) {
  if (who && (who.fort === 'bunker' || who.fort === 'pillbox') && who.facing === undefined)
    throw new Error(`${name}: ${who.fort} requiere facing (43.13)`);
}

/**
 * hasLOS(map, fromLabel, toLabel, opts) -> {los, hindrance, cover, reason, ...}
 * opts: {
 *   smoke: {label: 5|2},                     // marcadores Smoke (8)
 *   sighter / target: {fort:'bunker'|'pillbox'|'entrenchments', facing:0..5|'E'.., insideCrater:bool}
 *       facing en sighter/target: arco de fuego (3.4) del gun/vehículo, o apertura (43.13) del bunker/pillbox
 *   minChord: fracción de ancho de hex (0 por defecto): roces de esquina más cortos se ignoran
 *   terrainOnly: true -> ignora fort/crater (p.ej. spotting por marcador Command, 26.1)
 * }
 * hindrance: 1 por defecto (34.141); mayor valor entre terreno/hexside/Smoke (23.32: no acumulativo).
 * Las unidades intermedias nunca bloquean ni dificultan (23.1).
 */
function hasLOS(map, from, to, opts = {}) {
  const sg = opts.terrainOnly ? {} : (opts.sighter || {}), tg = opts.terrainOnly ? {} : (opts.target || {});
  checkFort(sg, 'sighter'); checkFort(tg, 'target');
  const f = sg.facing !== undefined ? H.dirIndex(sg.facing) : undefined, g = tg.facing !== undefined ? H.dirIndex(tg.facing) : undefined;
  const smoke = opts.smoke || {};
  const ta = terr(map, from), tb = terr(map, to);
  const Lo = ta.level || 0, Lt = tb.level || 0;
  const ca = map.toCube(from), cb = map.toCube(to);
  const res = {
    los: true, hindrance: 1, cover: null, reason: 'clear', reasonCode: 'clear', blockedAt: null, rule: null,
    distance: H.cubeDistance(ca, cb),
    elevation: { from: Lo, to: Lt, fpMod: Lt < Lo ? 2 : Lt > Lo ? -2 : 0 }, // 24.56
    arc: { sighter: null, target: null }, path: [], notes: [],
  };
  if (f !== undefined) res.arc.sighter = H.arcZone(f, ca, cb);
  if (g !== undefined) res.arc.target = H.arcZone(g, cb, ca); // lado de defensa (front/flank) del objetivo (3.25, 34.15)
  const fail = (code, reason, rule, at) => { res.los = false; res.reasonCode = code; res.reason = reason; res.rule = rule; res.blockedAt = at || null; return res; };

  // --- cover (24.3): no acumulativo, el dueño elige el mejor
  const cov = { hex: hexCover(tb), hexside: null, fort: null, best: 0, moving: 0 };
  const sm = (l) => smoke[l] || 0;
  if (from === to) {
    res.hindrance = Math.max(1, sm(from)); // melé: terreno ignorado (34.231), Smoke no
    if (tg.fort && T.FORTS[tg.fort] && T.FORTS[tg.fort].cover) cov.fort = { type: tg.fort, value: T.FORTS[tg.fort].cover, flank: false };
    finishCover(cov, tb); res.cover = cov; return res;
  }
  // --- 42.42 cráter con marcador Inside Crater: sin LOS a otros hexes (ni desde ellos)
  if (sg.insideCrater || tg.insideCrater) return fail('insideCrater', 'unidad dentro de crater sin LOS a otros hexes (42.42)', '42.42');
  // --- 43.13 apertura: unidad dentro de bunker/pillbox sólo ve en su arco frontal
  if ((sg.fort === 'bunker' || sg.fort === 'pillbox') && H.arcZone(f, ca, cb) !== 'front')
    return fail('aperture', `${sg.fort}: el objetivo está fuera del arco frontal (43.13)`, '43.13');

  const tr = trace(map, from, to, opts.minChord || 0);
  if (tr.offmap.length) res.notes.push('la cuerda cruza hexes fuera del mapa (ignorados)');
  const cb0 = crestCheck(map, from, to, Lo, Lt, tr.touched);
  if (cb0) return fail('crest', `LOS bloqueada: crest:${cb0.hex} (${cb0.rule})`, cb0.rule, cb0.hex);
  const n = tr.steps.length;
  const ctx = { Lo, Lt };
  let hind = 1, hindSrc = null;
  for (let i = 0; i < n; i++) {
    const st = tr.steps[i];
    const vs = st.hexes.map((h) => evalHex(map, h, i, n, ctx, st));
    res.path.push({ hexes: st.hexes, kind: st.kind, verdicts: vs });
    // roce a lo largo de un hexside: bloquea sólo si TODOS los hexes contiguos bloquean (benefit of the doubt al sighter),
    // salvo hexside cubierto íntegramente por arte (fullArtworkSides) -> el hex que lo cubre bloquea por sí solo.
    let blocked = vs.every((v) => v.block);
    if (!blocked && st.kind === 'graze') {
      const [a, b] = st.hexes, kA = H.DIRS.findIndex((d, k) => map.neighbor(a, k) === b);
      vs.forEach((v, j) => {
        if (!v.block || v.rule === '24.512' || v.rule === '24.513') return;
        const me = st.hexes[j], other = st.hexes[1 - j];
        const dirFromMe = j === 0 ? kA : H.opposite(kA);
        const sides = (terr(map, me).fullArtworkSides || []).map((s) => H.DIR_INDEX[s]);
        if (sides.includes(dirFromMe)) blocked = true;
        void other;
      });
    }
    if (blocked) {
      const v = vs.find((x) => x.block);
      return fail(v.block.split(':')[0], `LOS bloqueada: ${v.block} (${v.rule})`, v.rule, st.hexes.join('/'));
    }
    const hs = Math.min(...vs.map((v) => (v.block ? 1 : v.hind || 1)));
    if (hs > hind) { hind = hs; hindSrc = st.hexes.join('/'); }
  }
  // --- hexsides con hindrance (bocage 5, wall 4, tank obstacle 2): no si el hexside es uno de los 6 de sighter/target
  for (const c of tr.crossings) {
    if (!c.type || c.u === from || c.u === to || c.v === from || c.v === to) continue;
    const hs = T.HEXSIDE[c.type];
    if (!hs || !hs.los || !hs.los.hinder) continue;
    const lvl = Math.min(terr(map, c.u).level || 0, terr(map, c.v).level || 0);
    if (lvl < Math.max(Lo, Lt)) continue; // 24.54
    if (hs.los.hinder > hind) { hind = hs.los.hinder; hindSrc = `${c.key}:${c.type}`; }
  }
  // --- Smoke (8.2, 23.33): hex origen, destino y cualquier hex tocado (incluidos hexsides y vértices)
  for (const l of [from, to, ...tr.touched]) if (sm(l) > hind) { hind = sm(l); hindSrc = `smoke:${l}`; }
  res.hindrance = hind; res.hindranceSource = hindSrc;

  // --- cover (34.141 / 42.1 / 42.8 / 43.12)
  if (tr.entryEdges.length) {
    const vals = tr.entryEdges.map((e) => (e.type && T.HEXSIDE[e.type] && T.HEXSIDE[e.type].coverDirect) || 0);
    const v = Math.min(...vals); // en vértice: cover sólo si ambos hexsides lo dan (benefit of the doubt al tirador)
    if (v > 0) cov.hexside = { type: tr.entryEdges.find((e) => e.type && (T.HEXSIDE[e.type] || {}).coverDirect === v).type, value: v };
  }
  if (tg.fort && T.FORTS[tg.fort] && T.FORTS[tg.fort].cover) {
    const F = T.FORTS[tg.fort];
    const flank = F.apertures && g !== undefined && H.arcZone(g, cb, ca) === 'flank'; // 43.12: cover entre paréntesis vs fuego de flanco
    cov.fort = { type: tg.fort, value: flank ? F.coverAlt : F.cover, flank: !!flank };
  }
  finishCover(cov, tb);
  res.cover = cov;
  return res;
}
function finishCover(cov, tb) {
  cov.best = Math.max(cov.hex, cov.hexside ? cov.hexside.value : 0, cov.fort ? cov.fort.value : 0);
  // 24.6/42.4: open/crater -1 si el objetivo está activado para Move/Assault (sólo si no hay otro cover)
  cov.moving = cov.best > 0 ? cov.best : ((tb.type === 'open') ? -1 : 0);
}

/** Spotting (26.1): el marcador Command (spotter) debe tener LOS al hex del SR. Sin rango. */
function canSpot(map, spotterHex, srHex, opts = {}) { return hasLOS(map, spotterHex, srHex, Object.assign({}, opts, { terrainOnly: true })); }
/** Sighting (6.3b): se revela si un enemigo ocupa el mismo hex o uno adyacente. */
function sightingRevealedByProximity(map, sightingHex, enemyHexes) {
  return enemyHexes.some((e) => e === sightingHex || map.distance(e, sightingHex) === 1);
}
/** Hexes visibles desde `from` hasta maxRange. -> [{hex, distance, hindrance, cover}] */
function visibleHexes(map, from, maxRange, opts = {}) {
  const out = [];
  for (const h of map.within(from, maxRange)) {
    if (h === from) continue;
    const r = hasLOS(map, from, h, opts);
    if (r.los) out.push({ hex: h, distance: r.distance, hindrance: r.hindrance, cover: r.cover });
  }
  return out;
}
/**
 * Arco de fuego del tirador (3.4, 34.121, 34.13): unit = {facing, arc:'loose'|'strict'}.
 * -> {zone:'front'|'flank', needsPivot, pivotFacing, pivotSteps, diceMod, canFireWithoutPivot}
 * Pivot de targeting (34.121): sólo si el objetivo está en flank y el pivote lo lleva al frente; strict -> pivote
 * obligatorio (-2D); loose -> sin pivote -1D al disparar al flank, o con pivote -2D.
 */
function targetingArc(map, unit, from, to) {
  const ca = map.toCube(from), cb = map.toCube(to), f = H.dirIndex(unit.facing);
  const zone = H.arcZone(f, ca, cb);
  if (zone === null || zone === 'front') return { zone: zone || 'front', needsPivot: false, pivotFacing: f, pivotSteps: 0, diceMod: 0, canFireWithoutPivot: true };
  const opts = H.facingsCovering(ca, cb).sort((a, b) => H.pivotSteps(f, a) - H.pivotSteps(f, b));
  const pf = opts[0];
  if (unit.arc === 'loose') return { zone, needsPivot: false, looseFlankShot: true, pivotFacing: f, pivotSteps: 0, diceMod: -1, canFireWithoutPivot: true, pivotAlt: { pivotFacing: pf, pivotSteps: H.pivotSteps(f, pf), diceMod: -2 }, pivotOpts: opts };
  return { zone, needsPivot: true, pivotFacing: pf, pivotSteps: H.pivotSteps(f, pf), diceMod: -2, canFireWithoutPivot: false, pivotOpts: opts }; // pivotOpts: todos los facings que ponen el hex en el arco frontal (34.121: el dueño decide)
}

module.exports = { hasLOS, canSpot, sightingRevealedByProximity, visibleHexes, targetingArc, trace, clip };
