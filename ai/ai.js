'use strict';
// IA de Fighting Formations 29th ID.  CommonJS + navegador (sin dependencias; usa el motor vía FFEngine.require).
//   choose(state, side, level, rng, opts) -> acción (elemento de legalActions(state, side))
//   level: 'easy' | 'medium' | 'hard'      rng: función () -> [0,1)  (por defecto Math.random)
//   opts : { timeMs (hard, def. 1000), maxSims (hard: nº fijo de simulaciones => determinista), K (tamaño de shortlist),
//            weights (pesos alternativos), noise, history (objeto de guarda anti-bucle), horizon, eps }
// Documentación: ai/README.md, ai/REPORT.md y NOTES.md.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    let W = null; try { W = require('./weights.json'); } catch (e) { /* sin pesos entrenados: valores por defecto */ }
    const req = (n) => require('../engine/' + n);
    module.exports = factory((n) => req(n), W);
  } else {
    const F = factory((n) => root.FFEngine.require('./' + n + '.js'), root.FFAI_WEIGHTS || null);
    root.FFAI = Object.assign(root.FFAI || {}, F);
  }
})(typeof window !== 'undefined' ? window : globalThis, function (reqMod, SHIPPED) {
  let _R, _C, _Z, _T, _H, _L, _A;
  const R = () => _R || (_R = reqMod('rules'));
  const C = () => _C || (_C = reqMod('core'));
  const Z = () => _Z || (_Z = reqMod('zones'));
  const T = () => _T || (_T = reqMod('terrain'));
  const H = () => _H || (_H = reqMod('hex'));
  const L = () => _L || (_L = reqMod('los'));
  const A = () => _A || (_A = reqMod('assets'));

  // ------------------------------------------------------------------ pesos
  const FEATS = ['bias', 'vp', 'obj', 'mat', 'objProx', 'enemyProx', 'init', 'cubes', 'supp', 'expo', 'cmd', 'hand', 'fate', 'lateObj', 'lateVP', 'lateMat', 'contact', 'stack'];
  const DEF_EVAL = { bias: 0, vp: 2, obj: 2.2, mat: 1.4, objProx: 1.4, enemyProx: 0.1, init: 0.3, cubes: 0.1, supp: 0.7, expo: 0.5, cmd: 0.4, hand: 0.2, fate: 0.1, lateObj: 0.8, lateVP: 0.8, lateMat: 0.5, contact: 0.3, stack: 1.2 };
  const DEF_PRIOR = {
    // tipo de acción
    t_giveOrder: 0, t_activate: 0, t_begin: 0, t_endOrder: -0.8, t_doneUnit: -0.2, t_deployPlatoon: 0.2, t_muster: 0.1, t_abandon: -3,
    t_smokeGrenades: -0.5, t_placeCommand: 0.3, t_move: 0, t_advance: 0, t_pivot: -1.0, t_exit: 3, t_insideCrater: -0.8,
    t_fire: 0.2, t_opFire: 0.0, t_returnFire: 0.1, t_melee: 0.4, t_rally: 1.4, t_playAsset: 0.4, t_airBarrage: 0.6, t_passReaction: 0,
    t_deploy: 0, t_hide: 0.4, t_placeMarker: 0, t_placeConcealed: 0, t_skipPlacement: 0, t_sniperTarget: 0.5, t_fateReroll: -0.8, t_playReaction: 0.6, t_placeMines: 0, t_sniperResponse: 0,
    // órdenes
    o_Rally: 0, o_Move: 0, o_Advance: 0, o_Assault: -0.2, o_Fire: 0, o_Asset: -0.6, o_Sniper: -0.4, o_Battalion: 0.1, o_Regiment: 0.1, o_Division: 0.1,
    wRow: 0.28, wRallyNeed: 2.6, wFireNeed: 2.4, wMoveNeed: 2.6, wAssetNeed: 1.4,
    // activación / movimiento
    wAct: 0.35, wActMove: 1.3, wActFire: 1.1, wActRally: 1.6, wBegin: 1.2, wPath: 0.42, wCoverTo: 0.14, wExpoTo: 0.9, wHold: 1.2, wMeleeEnter: 0.5,
    wDiscard: 0.8, wTakeGoal: 3, wEnemyGain: 0.25,
    // fuego
    wEV: 2.6, wRng: 0.1, wAP: 0.3, wSpecial: 0.5, wPivotFire: 0.1, wObjTarget: 1.6, wFriendlyHit: 0.5, wBar: 0.5,
    // despliegue
    wDepGoal: 1.4, wDepCover: 0.15, wStack: 0.9, wCmdCover: 0.5, wCmdGoal: 0.3,
    // reloj y reparto por escenario
    wRush: 1, wFortEnter: 1.5, wFortStay: 0.8, wAdvWire: 2.2, wSplitVP: 1.5,
    // decisiones estratégicas aprendidas (antes eran constantes o no existían): retirada, sacrificio, forzar al rival, defensa/ataque de objetivos, posición futura
    wRetreat: 0.3, wSacrifice: 0.2, wForce: 0.3, wDefObj: 0.3, wAtkObj: 0.3, wFuture: 0.15,
    // constantes del prior que ahora se aprenden
    kHit: 0.5, kNoEV: 0.7, kBreach: 0.5, kMelee: 0.5, kExit: 1.0, kEndPrep: 1.5, kBeginEmpty: 3,
    // exploración: temperatura (aprendida) con la que se MUESTREA entre las mejores opciones de cada familia de decisiones (mínimo 0,12: nunca determinista)
    temp_move: 0.15, temp_fire: 0.15, temp_order: 0.15, temp_act: 0.12, temp_other: 0.12,
    evalScale: 6, temp: 0.7,
  };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  function defaultWeights() {
    return { version: 0, evalW: { US: Object.assign({}, DEF_EVAL), GE: Object.assign({}, DEF_EVAL) }, prior: Object.assign({}, DEF_PRIOR) };
  }
  function normW(w) { // completa claves que falten
    const d = defaultWeights(); if (!w) return d;
    for (const s of ['US', 'GE']) d.evalW[s] = Object.assign(d.evalW[s], (w.evalW && w.evalW[s]) || {});
    d.prior = Object.assign(d.prior, w.prior || {}); d.version = w.version || 0;
    for (const k of Object.keys(w)) if (!(k in d)) d[k] = w[k];
    return d;
  }
  let WEIGHTS = normW(SHIPPED);
  function setWeights(w) { WEIGHTS = normW(w); return WEIGHTS; }
  function getWeights() { return WEIGHTS; }
  /** vector plano de pesos <-> objeto (para ES). */
  function flatten(w) { const o = []; for (const s of ['US', 'GE']) for (const f of FEATS) o.push(w.evalW[s][f]); for (const k of Object.keys(DEF_PRIOR)) o.push(w.prior[k]); return o; }
  function unflatten(v, base) {
    const w = normW(base || null); let i = 0;
    for (const s of ['US', 'GE']) for (const f of FEATS) w.evalW[s][f] = v[i++];
    for (const k of Object.keys(DEF_PRIOR)) w.prior[k] = v[i++];
    return w;
  }

  // ------------------------------------------------------------------ contexto estático por escenario/mapa
  const CTX = {};
  const FORT8 = ['J15', 'J16', 'K15', 'K16', 'K17', 'L14', 'L15', 'L16', 'M15', 'M16'];
  function ctxOf(S) {
    const key = S.scenario + '|' + S.map + '|' + (S.axis || '');
    if (CTX[key]) return CTX[key];
    const c = C(), m = c.getMap(S);
    let goals = [];
    try { goals = c.objectives(S); } catch (e) { goals = []; }
    if (!goals.length && S.scenario === 8) goals = FORT8.filter((l) => m.has(l));
    if (!goals.length && S.scenario === 12) goals = m.labels.filter((l) => { const t = m.get(l).terrain; return t && t.type === 'building' && t.road; });
    const sc = c.scn(S);
    const ctx = { m, goals, goalSet: new Set(goals), start: sc.turn, sd: sc.suddenDeath || (sc.turn + 8), cover: {}, fields: {}, goalsBy: {}, losCache: {}, sdOf: S.scenario };
    ctx.cubeOf = (l) => { const h = m.hexes[l]; return h ? h.cube : null; };
    ctx.goalCubes = goals.map(ctx.cubeOf);
    CTX[key] = ctx; return ctx;
  }
  /** hexes meta para un bando (objetivos, borde de salida, zona norte del arroyo...) */
  function goalsFor(S, ctx, side) {
    if (ctx.goalsBy[side]) return ctx.goalsBy[side];
    const m = ctx.m; let g = ctx.goals.slice(); let kind = 'point';
    try {
      if (S.scenario === 8) { g = side === 'US' ? ['L16'].concat(FORT8.filter((x) => x !== 'L16')) : FORT8.slice(); kind = 'area'; }
      else if (S.scenario === 10) { g = Array.from(Z().edgeSet(m, 'S')); kind = 'area'; }
      else if (S.scenario === 12) kind = side === 'GE' ? 'point' : 'area';
      else if (S.scenario === 9) { g = side === 'US' ? Array.from(Z().northOfStream(m)) : []; kind = 'area'; }
    } catch (e) { /* conserva los objetivos */ }
    g = g.filter((l) => m.has(l));
    ctx.goalsBy[side] = { list: g, set: new Set(g), kind };
    return ctx.goalsBy[side];
  }
  /** metas efectivas: s7 (US) sin los objetivos ya asegurados para siempre; s12 (GE) los hexes con unidades US (dinámicas) */
  function goalInfoFor(S, ctx, side) {
    const g = goalsFor(S, ctx, side);
    if (S.scenario === 7 && side === 'US' && S.lockedControl) { const l = g.list.filter((h) => !S.lockedControl[h]); return l.length === g.list.length ? g : { list: l, set: new Set(l), kind: g.kind }; }
    if (S.scenario === 12 && side === 'GE') return dynGoals12(S, ctx, g);
    return g;
  }
  function exitCorner(S) {
    const ax = S.axis || 'A1'; const opp = { A1: 'R24', R24: 'A1', R1: 'A25', A25: 'R1' }[ax] || 'R24';
    return Z().cornerArea(C().getMap(S), opp, 6);
  }
  const cdist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.z - b.z));
  function minDist(cu, list) { let d = 99; for (let i = 0; i < list.length; i++) { const x = cdist(cu, list[i]); if (x < d) d = x; } return d; }
  function hexCover(ctx, l) {
    let v = ctx.cover[l]; if (v !== undefined) return v;
    const t = ctx.m.hexes[l] && ctx.m.hexes[l].terrain; const ty = t && T().TYPES[t.type];
    v = ty ? ty.cover || 0 : 0; if (t && t.type === 'open' && t.craters) v = 0; ctx.cover[l] = v; return v;
  }
  /** LOS estática (sólo terreno), simétrica y cacheada: devuelve hindrance (>=1) o 0 si no hay LOS */
  function staticLOS(ctx, a, b) {
    const k = a < b ? a + '|' + b : b + '|' + a; let v = ctx.losCache[k];
    if (v !== undefined) return v;
    try { const r = L().hasLOS(ctx.m, a, b, { terrainOnly: true, smoke: {} }); v = r.los ? (r.hindrance || 1) : 0; } catch (e) { v = 1; }
    ctx.losCache[k] = v; return v;
  }

  // ------------------------------------------------------------------ campos de distancia en PM hasta la meta (Dijkstra inverso)
  const HEXSIDE_MOVE = ['bocage', 'wall', 'stream', 'tankObstacle', 'trench'];
  function stepCost(ctx, mode, x, y) {
    const m = ctx.m, hx = m.hexes[x], hy = m.hexes[y]; if (!hx || !hy) return Infinity;
    const tx = hx.terrain || { type: 'open' }, ty = hy.terrain || { type: 'open' };
    const h = H(); const D = h.DIRS.map((d) => d.name);
    const dir = m.dirBetween(x, y); if (dir < 0) return Infinity;
    const opp = h.opposite(dir);
    const alongRoad = !!(ty.road && tx.road && (ty.roadSides || []).includes(D[opp]) && (tx.roadSides || []).includes(D[dir]));
    const e = m.sharedEdge(x, y); const hexsides = e && HEXSIDE_MOVE.includes(e.type) ? [e.type] : [];
    const feats = []; if (ty.road) feats.push('road'); if (ty.craters) feats.push('craters');
    let c = T().entryCost(mode, { type: ty.type, features: feats, centerOnArtwork: ty.centerOnArtwork }, { alongRoad, hexsides, levelUp: Math.max(0, (ty.level || 0) - (tx.level || 0)), forts: [] });
    if (c === 'advanceOnly') c = 1;
    return c;
  }
  /** campo de distancia (PM) a un conjunto de hexes meta */
  function fieldTo(ctx, mode, key, goals) {
    const k = key + '|' + mode; if (ctx.fields[k]) return ctx.fields[k];
    const m = ctx.m; const dist = {}; const INFD = 99;
    for (const l of m.labels) dist[l] = INFD;
    const done = {}; const open = [];
    for (const l of goals) { dist[l] = 0; open.push(l); }
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (dist[open[i]] < dist[open[bi]]) bi = i;
      const y = open.splice(bi, 1)[0]; if (done[y]) continue; done[y] = true;
      for (const n of m.neighbors(y, { onMapOnly: true })) {
        const x = n.label; if (done[x]) continue;
        const c = stepCost(ctx, mode, x, y); if (c === Infinity) continue;
        const d = dist[y] + c;
        if (d < dist[x]) { dist[x] = d; open.push(x); }
      }
    }
    ctx.fields[k] = dist; return dist;
  }
  /** campo hacia TODAS las metas del bando (mínimo) */
  function fieldFor(S, ctx, side, mode) {
    const g = goalsFor(S, ctx, side).list; if (!g.length) return null;
    return fieldTo(ctx, mode, 'all:' + side, g);
  }
  const fieldGoal = (ctx, mode, g) => fieldTo(ctx, mode, 'g:' + g, [g]);

  // ------------------------------------------------------------------ valor de unidades
  const BASEVAL = {};
  function baseVal(u) {
    let v = BASEVAL[u.key]; if (v !== undefined) return v;
    const d = C().def(u), f = d.front;
    const fp = Math.max(f.ap ? f.ap[0] : 0, f.he ? f.he[0] : 0);
    v = (1 + (fp * (f.rof || 1)) / 80 + (f.armor ? 0.8 : 0)) * (d.size === 'platoon' ? 3 : 1);
    BASEVAL[u.key] = v; return v;
  }
  function unitVal(u) {
    let v = baseVal(u);
    if (u.hit) v *= C().cannotFire(u) ? 0.4 : 0.65;
    return v;
  }
  const faceFP = (f) => Math.max(f.ap ? f.ap[0] : 0, f.he ? f.he[0] : 0);
  const fpOf = (u) => { const f = C().def(u).front; return faceFP(f) * (f.rof || 1) / 60; };
  /** peso de una unidad en la carrera hacia las metas (infantería 1; carros 0,8; armas de apoyo 0,3) */
  let curSc = -1;   // escenario del estado en curso (fijado en choose/priorCtx/features; el motor es de un solo hilo)
  function goalWeight(u) {
    const d = C().def(u);
    if (curSc === 7 && u.side === 'US') return /^US_Rifle/.test(u.key) ? 1.4 : 0.2;   // s7 D: SÓLO una unidad Rifle que entra en un objetivo lo voltea (y para siempre)
    if (d.kind === 'inf') return /MG$/.test(u.key.replace(/_PL$/, '')) ? 0.5 : 1;
    if (d.kind === 'veh') return d.front.armor ? 0.8 : 0.4;
    return 0.15;
  }
  function modeOfU(u) { const md = C().modeOf(u); return md === 'track' || md === 'wheel' ? md : 'leg'; }

  // ------------------------------------------------------------------ probabilidad de impacto (analítica)
  const DIE_LADDER = [0, 6, 8, 10, 12, 20];
  const CDF10 = (() => { const p = new Array(41).fill(0); for (let a = 1; a <= 10; a++) for (let b = 1; b <= 10; b++) p[a + b]++; const c = []; let s = 0; for (let i = 0; i <= 40; i++) { s += p[i] / 100; c[i] = s; } return c; })();
  const cdf10 = (t) => (t < 0 ? 0 : t > 40 ? 1 : CDF10[t | 0]);
  const HITCACHE = {};
  /** P(AT > DT): AT = d1+d2+fp (con fallo si un dado <= hind), DT = 2d10 + def + cover */
  function hitProb(size, fp, hind, dc) {
    if (!size) return 0;
    const k = size + '|' + fp + '|' + hind + '|' + dc; let v = HITCACHE[k]; if (v !== undefined) return v;
    let tot = 0; const n = size * size;
    for (let a = 1; a <= size; a++) { if (a <= hind) continue; for (let b = 1; b <= size; b++) { if (b <= hind) continue; tot += cdf10(a + b + fp - dc - 1); } }
    v = tot / n; HITCACHE[k] = v; return v;
  }
  function defOf(d, ammo) {
    const f = C().face(d); const v = ammo === 'AP' ? f.armor : f.morale;
    if (v == null) return null; return Array.isArray(v) ? v[0] : v;
  }
  function coverOfUnit(ctx, u) {
    let c = hexCover(ctx, u.hex);
    if (u.fort) { c = Math.max(c, 3); }
    if (u.column && c > 0) c = 0;
    return c;
  }

  // ------------------------------------------------------------------ características de evaluación
  function features(S, side) {
    curSc = S.scenario;
    const c = C(), ctx = ctxOf(S), opp = c.other(side);
    const f = new Array(FEATS.length).fill(0); const ix = {}; FEATS.forEach((n, i) => { ix[n] = i; });
    const prog = Math.max(0, Math.min(1, (S.turn - ctx.start) / Math.max(1, ctx.sd - ctx.start)));
    let me = 0, en = 0, meHit = 0, enHit = 0, meTot = 0, enTot = 0;
    const mine = [], theirs = [];
    for (const k in S.units) {
      const u = S.units[k]; if (u.loc === 'dead') continue;
      const v = baseVal(u), cur = unitVal(u), mineU = u.side === side;
      if (!mineU && (u.hidden || u.loc === 'pending')) continue; // información oculta: no se cuenta
      const w = u.loc === 'map' ? 1 : 0.85;
      if (mineU) { me += cur * w; meTot += v * w; meHit += (v - cur) * w; } else { en += cur * w; enTot += v * w; enHit += (v - cur) * w; }
      if (u.loc === 'map' && u.hex && !u.hidden) (mineU ? mine : theirs).push(u);
    }
    for (const k in S.markers) { const mk = S.markers[k]; if (mk.type === 'sighting' && mk.side === opp) { en += 1; enTot += 1; } }
    f[ix.mat] = (me - en) / (me + en + 1);
    f[ix.supp] = (enTot ? enHit / (enTot + 1) : 0) - (meTot ? meHit / (meTot + 1) : 0);
    const mc = mine.map((u) => ctx.cubeOf(u.hex)), ec = theirs.map((u) => ctx.cubeOf(u.hex));
    const goalInfo = goalInfoFor(S, ctx, side);
    let sw = 0, sg = 0, se = 0, sc = 0;
    for (let i = 0; i < mine.length; i++) {
      const gw = goalWeight(mine[i]) * (baseVal(mine[i]) > 2 ? 1.5 : 1); sw += gw;
      if (goalInfo.list.length && goalInfo.kind !== 'point') { const fl = fieldFor(S, ctx, side, modeOfU(mine[i])); const d = fl ? fl[mine[i].hex] : 99; sg += gw * Math.exp(-Math.min(d, 60) / 14); }
      if (ec.length) se += gw * (1 - Math.min(minDist(mc[i], ec), 15) / 15);
      if (c.cmdStatus(S, mine[i]) !== 'none') sc += gw;
    }
    if (sw) { f[ix.objProx] = sg / sw; f[ix.enemyProx] = se / sw; f[ix.cmd] = sc / sw; }
    if (goalInfo.kind === 'point' && goalInfo.list.length && mine.length) { // cada meta cuenta una vez: la unidad amiga más cercana
      let tot = 0;
      for (const gl of goalInfo.list) {
        let bd = 99;
        for (const u of mine) { if (goalWeight(u) < 0.5) continue; const d = fieldGoal(ctx, modeOfU(u), gl)[u.hex]; if (d < bd) bd = d; }
        tot += Math.exp(-Math.min(bd, 60) / 14);
      }
      f[ix.objProx] = tot / goalInfo.list.length;
    }
    // exposición a fuego (distancia, sin LOS) con descuento por cobertura
    let tOnMe = 0, tOnThem = 0, contact = 0;
    for (let i = 0; i < mine.length; i++) for (let j = 0; j < theirs.length; j++) {
      const d = cdist(mc[i], ec[j]); if (d > 10) continue;
      const cvM = Math.min(hexCover(ctx, mine[i].hex) + (mine[i].fort ? 3 : 0), 8) / 12, cvT = Math.min(hexCover(ctx, theirs[j].hex) + (theirs[j].fort ? 3 : 0), 8) / 12;
      tOnMe += fpOf(theirs[j]) * (1 - cvM) / (1 + d); tOnThem += fpOf(mine[i]) * (1 - cvT) / (1 + d);
      if (d <= 3) contact += 1;
    }
    f[ix.expo] = (tOnThem - tOnMe) / (tOnThem + tOnMe + 1);
    f[ix.contact] = Math.min(1, contact / 6) * f[ix.mat];
    { const st = (arr) => { const cnt = {}; let t = 0; for (const u of arr) { const w = C().isPlatoon(u) ? 2 : 1; cnt[u.hex] = (cnt[u.hex] || 0) + w; } for (const h in cnt) if (cnt[h] > 2) t += (cnt[h] - 2) * (cnt[h] - 1) / 2; return t; };
      f[ix.stack] = Math.max(-2, Math.min(2, (st(theirs) - st(mine)) / 4)); }
    // objetivos
    let og = 0;
    if (ctx.goals.length) {
      for (const h of ctx.goals) {
        let s = S.control && S.control[h];
        if (S.scenario === 8 || S.scenario === 12 || S.scenario === 10) {
          const here = c.unitsAt(S, h); const a = here.some((u) => u.side === side), b = here.some((u) => u.side === opp);
          s = a && !b ? side : b && !a ? opp : null;
        }
        og += s === side ? 1 : s === opp ? -1 : 0;
      }
      f[ix.obj] = og / ctx.goals.length;
    }
    f[ix.vp] = S.vpOn ? (side === 'US' ? S.vp : -S.vp) / 10 : 0;
    f[ix.init] = c.initFor(S, side) / 20;
    let hi = 0; for (let r = 1; r <= 10; r++) hi += (S.matrix[r] || 0) * (r >= 6 ? 1 : 0.3); f[ix.cubes] = hi / 10;
    f[ix.hand] = ((S.hands[side] || []).length - (S.hands[opp] || []).length) / 6;
    f[ix.fate] = S.fate === side ? 1 : -1;
    f[ix.lateObj] = prog * f[ix.obj]; f[ix.lateVP] = prog * f[ix.vp]; f[ix.lateMat] = prog * f[ix.mat];
    f[ix.bias] = 1;
    return f;
  }
  /** valor en [-1,1] para `side` */
  function evaluate(S, side, W, raw) {
    if (!raw && S.phase === 'over') return S.result && S.result.winner === side ? 1 : -1;
    const w = ((W || WEIGHTS).evalW)[side], f = features(S, side); let s = 0;
    for (let i = 0; i < FEATS.length; i++) s += w[FEATS[i]] * f[i];
    return Math.tanh(s);
  }

  // ------------------------------------------------------------------ contexto de decisión para los priors (barato, sin apply)
  const TACTICAL = new Set(['move', 'advance', 'fire', 'opFire', 'returnFire', 'melee', 'rally', 'playAsset', 'airBarrage', 'exit', 'sniperTarget', 'sniperResponse', 'insideCrater', 'counterbattery', 'letsGo', 'smokeGrenades', 'playReaction', 'fateReroll']);
  const DETERMINISTIC_STRUCT = new Set(['activate', 'begin', 'endOrder', 'doneUnit', 'deployPlatoon', 'muster', 'placeCommand', 'passReaction', 'pivot', 'abandon', 'flakPick', 'enterFort', 'fortDone', 'leaveFort', 'deploy', 'hide', 'placeMarker', 'placeConcealed', 'skipPlacement']);
  function actorUnit(S, a) { return S.units[a.unit || (a.units && a.units[0])] || null; }

  /** amenaza esperada sobre un hex por enemigos visibles (distancia, LOS estática, cobertura) */
  function dangerAt(pc, hex, u) {
    const key = hex + (u && u.column ? 'c' : ''); let v = pc.dang[key]; if (v !== undefined) return v;
    const ctx = pc.ctx; const cu = ctx.cubeOf(hex); v = 0;
    if (cu) {
      const cov = Math.min(hexCover(ctx, hex) + (u && u.fort ? 3 : 0), 8) / 12;
      for (const e of pc.enemies) {
        const d = cdist(cu, e.cu); if (d > e.r3) continue;
        const hind = staticLOS(ctx, hex, e.u.hex); if (!hind) continue;
        const band = d <= e.r ? 1 : d <= 2 * e.r ? 0.6 : 0.25;
        v += e.thr * band * (1 - cov) * (hind >= 3 ? 0.5 : 1);
      }
    }
    pc.dang[key] = v; return v;
  }
  function priorCtx(S, side, P) {
    curSc = S.scenario;
    const ctx = ctxOf(S), c = C();
    const goalInfo = goalInfoFor(S, ctx, side);
    const enemies = [], mineU = []; const idx = {};
    for (const k in S.units) {
      const u = S.units[k]; if (u.loc !== 'map' || !u.hex || u.hidden) continue;
      (idx[u.hex] = idx[u.hex] || []).push(u);
      if (u.side !== side) {
        const f = c.def(u).front; const r = Math.max(f.ap ? f.ap[1] : 0, f.he ? f.he[1] : 0, 1);
        const thr = c.cannotFire(u) ? 0 : fpOf(u) * (u.hit ? 0.6 : 1);
        enemies.push({ u, cu: ctx.cubeOf(u.hex), r, r3: r * 3, thr });
      } else mineU.push(u);
    }
    const prog = Math.max(0, Math.min(1, (S.turn - ctx.start) / Math.max(1, ctx.sd - ctx.start)));
    return { S, side, ctx, prog, enemies, mine: mineU, goal: goalInfo, dang: {}, P: P || WEIGHTS.prior, byHexOf: (h) => idx[h] || [], needsDone: false };
  }
  /** s12 como GE: gana quien deja sin unidades frescas enemigas en edificios con carretera => las metas son los hexes meta con unidades US (frescas primero) */
  function dynGoals12(S, ctx, base) {
    const fresh = [], other = [];
    for (const l of ctx.goals) {
      const us = C().unitsAt(S, l).filter((u) => u.side === 'US'); if (!us.length) continue;
      (us.some((u) => C().isFresh(u)) ? fresh : other).push(l);
    }
    const list = fresh.concat(other); if (!list.length) return base;
    return { list, set: new Set(list), kind: 'point', dyn: true };
  }
  /** necesidades globales para elegir orden (se calculan una vez por decisión y sólo si hacen falta) */
  function needs(pc) {
    if (pc.needsDone) return pc; pc.needsDone = true;
    const S = pc.S, side = pc.side, ctx = pc.ctx, c = C(), goalInfo = pc.goal, enemies = pc.enemies;
    let nHit = 0, nFire = 0, nMove = 0, fireEV = 0;
    const ecs = enemies.map((e) => e.cu);
    for (const u of pc.mine) {
      if (u.hit) nHit++;
      const gw = goalWeight(u);
      if (!c.cannotMove(u)) {
        if (goalInfo.list.length) { const d = unitPd(pc, u, u.hex); if (d > 0 && d < 99) nMove += gw * Math.min(1, d / 8); }
        else if (ecs.length) { const md = minDist(ctx.cubeOf(u.hex), ecs); if (md > 3) nMove += gw * Math.min(1, (md - 3) / 8); }
      }
      if (!c.cannotFire(u) && !u.hit) { const ev = bestEVFast(pc, u); if (ev > 0.02) { nFire += 1; fireEV += ev; } }
    }
    // alambradas: a pie sólo se entra o sale de un hex con alambre con orden de Avance (43.5): contar las unidades que lo necesitan
    let nAdv = 0; const wires = new Set(); for (const mk of C().markerList(S)) if (mk.type === 'wire' && mk.hex && mk.loc === 'map') wires.add(mk.hex);
    if (wires.size) for (const u of pc.mine) {
      if (C().cannotMove(u) || C().isVeh(u) || (u.hits && u.hits.length && C().cannotFire(u))) continue;
      const gw = goalWeight(u); if (gw < 0.5) continue;
      if (wires.has(u.hex)) { nAdv += gw; continue; }
      const d0 = unitPd(pc, u, u.hex); if (!(d0 > 0 && d0 < 99)) continue;
      for (const n of ctx.m.neighbors(u.hex, { onMapOnly: true })) if (wires.has(n.label) && unitPd(pc, u, n.label) < d0) { nAdv += gw; break; }
    }
    pc.nAdv = nAdv;
    pc.nHit = nHit; pc.nFire = nFire; pc.fireEV = fireEV; pc.nMove = nMove;
    let hasBar = false; for (const id of S.hands[side] || []) { const a = A().ASSETS[id]; if (a && a.kind === 'order' && a.barrage) hasBar = true; }
    pc.hasBarrage = hasBar && enemies.length > 0;
    return pc;
  }
  /** reparto de unidades entre metas puntuales (una unidad basta para controlar; extras repartidas) */
  function assignGoals(pc) {
    if (pc.asg) return pc.asg;
    const asg = pc.asg = {}; const g = pc.goal; if (g.kind !== 'point' || !g.list.length) return asg;
    const ctx = pc.ctx; const us = pc.mine.filter((u) => goalWeight(u) >= 0.5 && !C().cannotMove(u));
    const cap = {}, load = {};
    const nearEnemy = (gl) => pc.enemies.some((e) => cdist(e.cu, ctx.cubeOf(gl)) <= 3);
    const ratio = us.length / g.list.length;
    for (const gl of g.list) { cap[gl] = 1 + (nearEnemy(gl) ? 1 : 0) + (ratio > 2.5 ? 1 : 0); load[gl] = 0; }
    const pairs = [];
    for (const u of us) { const md = modeOfU(u); for (const gl of g.list) pairs.push({ u, gl, d: fieldGoal(ctx, md, gl)[u.hex] }); }
    pairs.sort((a, b) => a.d - b.d);
    for (const p of pairs) { if (asg[p.u.id] || load[p.gl] >= cap[p.gl] || p.d >= 99) continue; asg[p.u.id] = p.gl; load[p.gl]++; }
    for (const u of us) {
      if (asg[u.id]) continue; const md = modeOfU(u); let best = null, bd = 1e9;
      for (const gl of g.list) { const d = fieldGoal(ctx, md, gl)[u.hex]; const sc = d + 5 * load[gl]; if (d < 99 && sc < bd) { bd = sc; best = gl; } }
      if (best) { asg[u.id] = best; load[best]++; }
    }
    return asg;
  }
  /** distancia en PM hasta la meta de la unidad desde `hex` (99 si no hay meta) */
  function unitPd(pc, u, hex) {
    const g = pc.goal; if (!g.list.length) return 99;
    const md = modeOfU(u);
    if (g.kind === 'point') {
      const gl = assignGoals(pc)[u.id];
      if (gl) { const d = fieldGoal(pc.ctx, md, gl)[hex]; return d == null ? 99 : d; }
    }
    const fl = fieldFor(pc.S, pc.ctx, pc.side, md); if (!fl) return 99;
    const d = fl[hex]; return d == null ? 99 : d;
  }
  /** EV aproximado del mejor disparo de u contra enemigos visibles (rápido; sin shotInfo) */
  function bestEVFast(pc, u) {
    let best = 0; const f = C().face(u);
    for (const e of pc.enemies) {
      const ev = shotEV(pc, u, e.u.hex, null, { f }); if (ev > best) best = ev;
    }
    return best;
  }
  /** valor esperado (en unidades de valor) de un disparo directo de u a `hex`. o: {ammo, pivot, special, assault, opfire, f} */
  function shotEV(pc, u, hex, ammo, o) {
    const ctx = pc.ctx, cu = ctx.cubeOf(u.hex), ct = ctx.cubeOf(hex); if (!cu || !ct) return 0;
    const range = cdist(cu, ct); if (range < 1) return 0;
    const f = (o && o.f) || C().face(u);
    let bestAll = 0;
    const ammos = ammo ? [ammo] : ['AP', 'HE'];
    const hind = staticLOS(ctx, u.hex, hex); if (!hind) return 0;
    const defs = pc.byHexOf(hex).filter((d) => d.side !== u.side);
    if (!defs.length) return 0;
    for (const am of ammos) {
      const st = am === 'AP' ? f.ap : f.he; if (!st) continue;
      const printed = st[1]; if (range > 3 * printed) continue;
      let mod = 0;
      if (o && o.assault) mod -= 1;
      if (range > 2 * printed) mod -= 2; else if (range > printed) mod -= 1;
      if (range === 1) mod += 1;
      if (o && o.pivot) mod -= 2;
      if (o && o.opfire && am === 'AP') mod -= 1;
      const idx = 3 + mod; if (idx < 1) continue;
      const size = DIE_LADDER[Math.min(idx, 5)];
      let fp = st[0];
      if (o && o.special === 'APCR') fp += 9 - range; else if (o && o.special === 'HEAT') fp += 8;
      const m = ctx.m; const lu = m.hexes[u.hex].terrain.level || 0, lt = m.hexes[hex].terrain.level || 0;
      fp += lt < lu ? 2 : lt > lu ? -2 : 0;
      let ev = 0;
      for (const d of defs) {
        const dv = defOf(d, am); if (dv == null) continue;
        let cov = coverOfUnit(ctx, d);
        if (d.activated && cov <= 0 && ctx.m.hexes[d.hex].terrain.type === 'open') cov = -1;
        const p = hitProb(size, fp, Math.max(1, hind), dv + cov);
        let val = baseVal(d) * (d.hit ? 1.0 : 0.45);
        if (ctx.goalSet.has(d.hex) || (pc.goal.set && pc.goal.set.has(d.hex))) val *= 1 + (pc.P.wObjTarget);
        if (pc.S.scenario === 12 && u.side === 'GE' && ctx.goalSet.has(d.hex) && C().isFresh(d)) val *= 2.5; // un impacto quita el estado "fresco" (condición de victoria)
        if (p * val > ev) ev = p * val;
      }
      if (ev > bestAll) bestAll = ev;
    }
    return bestAll;
  }
  function finishPC(pc, P) { if (P) pc.P = P; return pc; }
  function target(pc) { return pc.goal.list.length ? pc.goal.list.map(pc.ctx.cubeOf) : pc.enemies.map((e) => e.cu); }

  // ------------------------------------------------------------------ priors de acción (baratos, sin apply)
  function prior(S, side, a, pc, P) {
    const t = a.type; let s = P['t_' + t] || 0; const ctx = pc.ctx; const O = S.order;
    switch (t) {
      case 'faceRevealed': { // 6.52: la pieza revelada ya sale orientada al enemigo más cercano; sólo se cambia si otra orientación cubre claramente más valor enemigo
        const p = S.units[a.id] || S.markers[a.id]; if (!p || !p.hex || p.facing == null) { s -= 2; break; }
        if (a.facing === p.facing) { s -= 1; break; }
        const sc = (f) => { const cu = ctx.cubeOf(p.hex); let t = 0; if (!cu) return 0; for (const e of pc.enemies) { const d = cdist(cu, e.cu); if (d < 1 || d > 10) continue; const dir = Math.round(H().angleDeg(cu, e.cu) / 60) % 6; const df = Math.min(Math.abs(dir - f), 6 - Math.abs(dir - f)); t += (df === 0 ? 1 : df === 1 ? 0.5 : 0) * (baseVal(e.u) + 0.3) / (1 + d * 0.3); } return t; };
        s += 3 * (sc(a.facing) - sc(p.facing)) - 1.2; break;
      }
      case 'deployPlatoon': { // s7 (US): cada escuadra Rifle voltea un objetivo sola => dividir los pelotones Rifle cuanto antes
        const u = S.units[a.unit]; if (S.scenario === 7 && side === 'US' && u && /^US_Rifle/.test(u.key) && pc.goal.list.length) s += 3;
        else if (S.vpOn) s -= P.wSplitVP;   // con VP por unidad eliminada (1 por escuadra o pelotón) dividir triplica el botín del rival
        break;
      }
      case 'muster': { const u = S.units[a.units && a.units[0]]; if (S.scenario === 7 && side === 'US' && u && /^US_Rifle/.test(u.key) && pc.goal.list.length) s -= 4; else if (S.vpOn) s += 0.5 * P.wSplitVP; break; }
      case 'flakPick': { // 8.E: elige la tirada del FlaKvierling que mejor resultado da (acierta > falla, mayor total, sin Spent)
        const rs = S.pending && S.pending.rolls; if (!rs) break; const sc = (r) => (r.miss ? 0 : 100 + r.total) - (r.spent ? 1 : 0); s += 4 * (sc(rs[a.use]) - sc(rs[1 - a.use])) / 100; break; }
      case 'fortDone': s -= 3; break;   // 60.5: entrar en los fuertes del despliegue es casi siempre mejor que no hacerlo (la opción sigue siendo del jugador)
      case 'enterFort': s += P.wFortEnter; break;   // 43.11: cobertura gratis (el movimiento posterior ya saca de la fortificación)
      case 'leaveFort': s -= 2.5 + P.wFortStay; break;   // casi nunca útil; mover/avanzar ya sale solo
      case 'giveOrder': {
        needs(pc);
        s += (P['o_' + a.order] || 0) - P.wRow * a.row;
        if (a.then) s += 0.5 * (P['o_' + a.then] || 0) - 0.3;
        const o = a.then || a.order;
        if (o === 'Rally') s += P.wRallyNeed * Math.min(1, pc.nHit / 2) - 0.6;
        else if (o === 'Fire') s += P.wFireNeed * Math.min(1, pc.fireEV / 1.5) - 0.5;
        else if (o === 'Move') s += P.wMoveNeed * Math.min(1, pc.nMove / 4) - 0.4 - 0.5 * P.wAdvWire * Math.min(1, pc.nAdv / 3);
        else if (o === 'Advance' || o === 'Assault') s += 0.8 * P.wMoveNeed * Math.min(1, pc.nMove / 4) + (o === 'Assault' ? 0.5 * P.wFireNeed * Math.min(1, pc.fireEV / 1.5) : 0) - 0.5 + (o === 'Advance' ? P.wAdvWire * Math.min(1, pc.nAdv / 2) : 0);
        else if (o === 'Asset') s += P.wAssetNeed * (pc.hasBarrage ? 1 : -1);
        else if (o === 'Battalion' || o === 'Regiment' || o === 'Division') s += (S.hands[side].length < 3 ? 0.8 : -0.5);
        break;
      }
      case 'activate': {
        const u = S.units[a.unit]; if (!u) break;
        const name = O ? O.name : '';
        const cost = C().activationCost(S, u);
        s -= P.wAct * cost;
        let val = 0;
        if (name === 'Move' || name === 'Advance' || name === 'Assault') {
          const gw = goalWeight(u); const d = unitPd(pc, u, u.hex);
          if (pc.goal.list.length) { if (d > 0 && d < 99) val = gw * (0.6 + (d <= 9 ? 0.5 : 0)); else if (d === 0) val = -0.8; }
          else if (pc.enemies.length) { const md = minDist(ctx.cubeOf(u.hex), pc.enemies.map((e) => e.cu)); val = gw * (md > 3 ? 0.8 : -0.2); }
          const dg = dangerAt(pc, u.hex, u); if (dg > 1.2 && hexCover(ctx, u.hex) >= 2) val -= 0.4;
          if (name === 'Assault') val += 0.5 * Math.min(1, bestEVFast(pc, u));
          s += P.wActMove * val;
        } else if (name === 'Fire') {
          const ev = bestEVFast(pc, u);
          s += P.wActFire * Math.min(1.6, ev * 1.6) - 0.35;
        } else if (name === 'Rally') {
          s += u.hit ? P.wActRally * Math.min(1.5, baseVal(u)) : -2;
        }
        if (u.hit && name !== 'Rally') s -= P.kHit;
        break;
      }
      case 'begin': {
        const n = O ? O.activated.length : 0;
        s += n === 0 ? -P.kBeginEmpty : P.wBegin - 0.1 * Math.max(0, n - 12);
        break;
      }
      case 'endOrder': {
        if (O && O.stage === 'prep') s += (O.activated.length ? -P.kEndPrep : -0.3);
        else if (O && O.stage === 'act') s -= 0.2;
        break;
      }
      case 'doneUnit': {
        const u = S.units[a.unit];
        if (u && u.mp >= 1 && !C().cannotMove(u)) {
          const d = unitPd(pc, u, u.hex);
          s -= (d > 0 && d < 99) ? 0.4 : 0;
        }
        break;
      }
      case 'move': case 'advance': {
        const u = actorUnit(S, a); if (!u || !u.hex) break;
        if (!a.to || !ctx.cubeOf(a.to)) { s -= 0.5; break; }
        const gw = goalWeight(u); const rush = 1 + P.wRush * pc.prog;
        const pd0 = unitPd(pc, u, u.hex), pd1 = unitPd(pc, u, a.to);
        if (pc.goal.list.length && pd0 < 99) {
          s += P.wPath * rush * gw * (pd0 - pd1);
          if (pd0 === 0 && S.control && S.control[u.hex] === side) s -= P.wHold * gw;     // no abandonar la meta propia
          else if (pd0 === 0 && pd1 > 0) s -= 0.4 * P.wHold * gw;
        } else if (pc.enemies.length) {
          const tg = pc.enemies.map((e) => e.cu); const d0 = minDist(ctx.cubeOf(u.hex), tg), d1 = minDist(ctx.cubeOf(a.to), tg);
          s += P.wEnemyGain * gw * (Math.min(d0, 8) - Math.min(d1, 8));
        }
        s += P.wCoverTo * (hexCover(ctx, a.to) - hexCover(ctx, u.hex));
        s -= (P.wExpoTo / rush) * (dangerAt(pc, a.to, u) - dangerAt(pc, u.hex, u));
        if (pc.goal.set.has(a.to) && S.control && S.control[a.to] !== side && !pc.byHexOf(a.to).some((x) => x.side !== side)) s += P.wTakeGoal * rush * gw;
        const en = pc.byHexOf(a.to).filter((x) => x.side !== side);
        if (en.length) { let ev = 0; for (const e of en) ev += baseVal(e); s += P.wMeleeEnter * (baseVal(u) - 0.5 * ev) + (pc.goal.set.has(a.to) ? 2.0 : 0); }
        { const fr = pc.byHexOf(a.to).filter((x) => x.side === side && x.id !== u.id && !C().isVeh(x)).length; if (fr >= 2 && !C().isVeh(u)) s -= P.wStack * (fr - 1); }
        { // decisiones estratégicas aprendidas
          const cuTo = ctx.cubeOf(a.to), cuFrom = ctx.cubeOf(u.hex), dFrom = dangerAt(pc, u.hex, u), dTo = dangerAt(pc, a.to, u);
          // retirada: unidad tocada o en peligro que sale del fuego enemigo
          if ((u.hit || dFrom > 1.2) && pc.enemies.length && cuTo && cuFrom) { const e0 = minDist(cuFrom, pc.enemies.map((e) => e.cu)), e1 = minDist(cuTo, pc.enemies.map((e) => e.cu)); s += P.wRetreat * ((u.hit ? 1 : 0.5) * Math.max(-1, Math.min(2, dFrom - dTo)) + 0.15 * Math.max(-3, Math.min(3, e1 - e0))); }
          // defensa / ataque de objetivos
          if (pc.goal.set.has(a.to)) { const own = S.control && S.control[a.to] === side; const threatened = pc.enemies.some((e) => cuTo && cdist(cuTo, e.cu) <= 6); s += own ? P.wDefObj * (threatened ? 1 : 0.3) * gw : P.wAtkObj * gw; }
          // sacrificio: ficha de poco valor que adelanta para atraer fuego o bloquear mientras otras avanzan
          if (cuTo && pc.enemies.length) { const near = pc.enemies.filter((e) => cdist(cuTo, e.cu) <= 3); const sup = pc.mine.filter((x) => x.id !== u.id && cuTo && ctx.cubeOf(x.hex) && cdist(cuTo, ctx.cubeOf(x.hex)) <= 4).length; if (near.length && sup >= 1) s += P.wSacrifice * Math.max(0, 1.2 - baseVal(u)) * Math.min(1, near.length / 2) * (dTo > 1 ? 1 : 0.5); }
          // posición para decisiones futuras: líneas de tiro sobre el enemigo desde una casilla cubierta
          if (cuTo && pc.enemies.length) { let fut = 0; for (const e of pc.enemies) { if (cdist(cuTo, e.cu) <= 8 && staticLOS(ctx, a.to, e.u.hex)) fut++; } s += P.wFuture * Math.min(3, fut) * (hexCover(ctx, a.to) >= 1 ? 1 : 0.4); }
        }
        if (a.discard != null) s -= P.wDiscard;
        if (a.carry && a.carry.length) s += 0.15;
        if (a.breach) s -= P.kBreach;
        break;
      }
      case 'fire': case 'opFire': case 'returnFire': case 'playReaction': {
        const u = actorUnit(S, a);
        if (a.melee) { s += P.kMelee; break; }
        if (t === 'playReaction') { const e = typeof a.target === 'string' ? pc.byHexOf(a.target).filter((x) => x.side !== side) : []; s += P.wEV * Math.min(1.5, e.reduce((q, x) => q + baseVal(x), 0) * 0.5) - 0.2; break; }
        if (u && typeof a.target === 'string') {
          const ev = shotEV(pc, u, a.target, a.ammo, { assault: O && O.name === 'Assault', pivot: a.pivot, special: a.special, opfire: t === 'opFire' });
          s += P.wEV * ev;
          { // forzar decisiones del rival: suprimir (obliga a reagrupar/retirarse) a quien sostiene un objetivo o aún no está tocado
            const en = pc.byHexOf(a.target).filter((x) => x.side !== side);
            if (en.length) { const fresh = en.filter((x) => !x.hit).length / en.length; const onGoal = pc.goal.set.has(a.target) ? 1 : 0; s += P.wForce * Math.min(1, ev * 2) * (0.5 * fresh + 0.7 * onGoal); }
          }
          // evitar fuego amigo-neutro: gastar ventana cuando EV es ínfimo
          if (ev < 0.04) s -= P.kNoEV;
          const cu = ctx.cubeOf(u.hex), ct = ctx.cubeOf(a.target); if (cu && ct) s -= P.wRng * cdist(cu, ct) / 10;
        } else s += 0.3;
        if (a.special) s -= P.wSpecial;
        if (a.pivot) s -= P.wPivotFire;
        if (a.discard != null) s -= P.wDiscard * 0.5;
        if (t === 'opFire' || t === 'returnFire') { const cost = u ? (C().reactionCost ? C().reactionCost(S, u) : C().activationCost(S, u)) : 0; s -= P.wAct * cost; }
        break;
      }
      case 'passReaction': break;
      case 'melee': { const h = u2hex(S, a); const en = h ? pc.byHexOf(h).filter((x) => x.side !== side) : []; let ev = 0; for (const e of en) ev += baseVal(e); const u = actorUnit(S, a); s += 0.5 * (ev - 0.4 * (u ? baseVal(u) : 1)) ; break; }
      case 'rally': { const u = S.units[a.unit]; if (u) s += P.wActRally * baseVal(u) * 0.6; break; }
      case 'exit': {
        const u = actorUnit(S, a); if (u && !u.hit) s += P.kExit * (C().isPlatoon(u) ? 3 : 1);
        break;
      }
      case 'airBarrage': case 'playAsset': {
        if (a.mode === 'flipCommand') { const mk = S.markers[a.marker]; const good = mk && ((mk.side === side && mk.face === 'tactical') || (mk.side !== side && mk.face === 'mission')); s += good ? 0.2 : -5; break; } // 45.3 permite cualquier marcador; sólo dos usos son útiles
        if (a.sr && ctx.m.has(a.sr)) {
          let en = 0, fr = 0;
          for (const l of ctx.m.within(a.sr, 1)) for (const u of pc.byHexOf(l)) { const v = baseVal(u) * (l === a.sr ? 1 : 0.5); if (u.side === side) fr += v; else en += v; }
          s += P.wBar * (en - 2 * fr) - 0.6;
        } else if (a.mode === 'demolish') s += 0.3;
        break;
      }
      case 'placeCommand': {
        const m = ctx.m, R_ = S.cmdRadius[side]; let n = 0, cov = 0;
        for (const u of pc.mine) { if (m.distance(u.hex, a.hex) <= R_) { const w = goalWeight(u) + 0.2; n += w; if (C().cmdStatus(S, u) === 'none') cov += w; } }
        s += P.wCmdCover * (0.35 * n + 1.0 * cov);
        const cu = ctx.cubeOf(a.hex);
        if (cu && pc.goal.list.length) { const fl = fieldFor(S, ctx, side, 'leg'); if (fl) s += P.wCmdGoal * (1 - Math.min(fl[a.hex] || 0, 30) / 30); }
        if (dangerAt(pc, a.hex, null) > 1.5) s -= 0.4;
        break;
      }
      case 'deploy': case 'placeConcealed': {
        if (a.hex && ctx.m.has(a.hex)) {
          const u = S.units[a.unit];
          const fl = u ? fieldFor(S, ctx, side, modeOfU(u)) : null;
          if (fl) s -= P.wDepGoal * Math.min(fl[a.hex] || 0, 40) / 10 * (u ? goalWeight(u) : 1);
          s += P.wDepCover * hexCover(ctx, a.hex);
          { const fr = pc.byHexOf(a.hex).filter((x) => x.side === side).length; if (fr >= 1) s -= P.wStack * fr * 1.5; }
          if (ctx.m.hexes[a.hex].terrain.type === 'building') s += 0.2;
        }
        break;
      }
      default: break;
    }
    return s;
  }
  function u2hex(S, a) { const u = actorUnit(S, a); return u ? u.hex : null; }

  // ------------------------------------------------------------------ utilidades
  function gauss(rng) { let u = 0; for (let i = 0; i < 6; i++) u += rng(); return (u - 3) / 0.7071; }
  function gumbel(rng) { return -Math.log(-Math.log(Math.max(1e-12, rng()))); }
  function softmaxPick(scores, T, rng) {
    let mx = -Infinity; for (const s of scores) if (s > mx) mx = s;
    const ws = scores.map((s) => Math.exp((s - mx) / T)); let tot = 0; for (const w of ws) tot += w;
    let r = rng() * tot; for (let i = 0; i < ws.length; i++) { r -= ws[i]; if (r <= 0) return i; }
    return ws.length - 1;
  }
  const T_GROUP = { move: 'move', advance: 'move', elusiveMove: 'move', exit: 'move', deploy: 'move', placeConcealed: 'move', placeCommand: 'move',
    fire: 'fire', opFire: 'fire', returnFire: 'fire', melee: 'fire', airBarrage: 'fire', playAsset: 'fire', assetShot: 'fire', playReaction: 'fire', sniperTarget: 'fire',
    giveOrder: 'order', activate: 'act', begin: 'act', endOrder: 'act', doneUnit: 'act', rally: 'act' };
  /** MUESTREA entre las mejores opciones con la temperatura aprendida de su familia (nunca elige siempre lo mismo en decisiones opcionales) */
  function pickFrom(list, P, rng) {
    if (list.length === 1) return list[0].a;
    const g = T_GROUP[list[0].a.type] || 'other'; const T = Math.max(0.12, +P['temp_' + g] || 0.25);
    const cut = list[0].s - 6 * T; const cand = list.filter((e) => e.s >= cut);
    return cand.length === 1 ? cand[0].a : cand[softmaxPick(cand.map((e) => e.s), T, rng)].a;
  }
  function subRng(rng) { return C().makeRng(Math.floor(rng() * 4294967296) >>> 0); }

  // guarda anti-bucle (acciones idénticas repetidas en el mismo turno)
  // muster <-> deployPlatoon se puede repetir (countermix): tope por turno
  const TYPE_CAP = { muster: 2, deployPlatoon: 2, abandon: 1, insideCrater: 4, fateReroll: 2 };
  const HIST = { last: 1e9, seen: {} };
  // Sólo las acciones que pueden formar bucles sin coste (idas y vueltas) se limitan; antes se vetaba cualquier acción idéntica repetida 3 veces en el turno,
  // lo que eliminaba begin/endOrder/passReaction/activate a partir de la 4ª orden del turno y forzaba acciones malas (p. ej. deployPlatoon).
  const LOOPY = new Set(['pivot', 'insideCrater', 'enterFort', 'leaveFort', 'muster', 'deployPlatoon', 'abandon', 'fateReroll', 'placeCommand', 'smokeGrenades', 'sniperTarget', 'faceRevealed']);
  const gkey = (S, a) => S.turn + '|' + (S.stats ? S.stats.orders : 0) + '|' + R().canon(a);
  function guardFilter(S, legal, hist) {
    const h = hist || HIST; if (!h.seen) { h.seen = {}; h.last = 1e9; }
    if (S.stats && S.stats.actions < h.last) h.seen = {};
    h.last = S.stats ? S.stats.actions : 0;
    const out = [];
    for (const a of legal) {
      const cap = TYPE_CAP[a.type];
      if (cap != null && (h.seen[S.turn + '|T:' + a.type] || 0) >= cap) continue;
      if (LOOPY.has(a.type) && (h.seen[gkey(S, a)] || 0) >= 2) continue;
      out.push(a);
    }
    return out.length ? out : legal;
  }
  function guardNote(S, a, hist) {
    const h = hist || HIST; if (!h.seen) h.seen = {};
    if (LOOPY.has(a.type)) { const k = gkey(S, a); h.seen[k] = (h.seen[k] || 0) + 1; }
    if (TYPE_CAP[a.type] != null) { const t = S.turn + '|T:' + a.type; h.seen[t] = (h.seen[t] || 0) + 1; }
  }

  // ------------------------------------------------------------------ determinización (información oculta)
  /** Copia del estado en la que lo que `side` no puede ver se re-muestrea: mano/mazo rival, orden del mazo propio, contenido de Sighting rivales. */
  function determinize(S, side, rng) {
    const c = C(), D = c.clone(S), opp = c.other(side);
    const srt = (x) => x.slice().sort((p, q) => p - q);   // el orden real del mazo es información oculta: se ordena antes de barajar
    const pool = c.shuffle(srt(D.hands[opp].concat(D.decks[opp])), rng);
    const nh = D.hands[opp].length; D.hands[opp] = pool.slice(0, nh); D.decks[opp] = pool.slice(nh);
    D.decks[side] = c.shuffle(srt(D.decks[side]), rng);
    const sig = Object.values(D.markers).filter((m) => m.type === 'sighting' && m.side === opp);
    if (sig.length > 1) {
      const pk = sig.map((m) => ({ content: m.content, us: Object.values(D.units).filter((u) => u.hidden === m.id), ms: Object.values(D.markers).filter((x) => x.hidden === m.id) }));
      const sh = c.shuffle(pk, rng);
      sig.forEach((m, i) => { m.content = sh[i].content; for (const u of sh[i].us) u.hidden = m.id; for (const x of sh[i].ms) x.hidden = m.id; });
    }
    D.rngState = Math.floor(rng() * 4294967296) >>> 0;
    return D;
  }

  // ------------------------------------------------------------------ política rápida de rollout
  function rolloutAction(S, legal, side, P, pc, rng) {
    const n = legal.length; if (n === 1) return legal[0];
    let cand = legal;
    if (n > 60) { cand = []; for (let i = 0; i < 40; i++) cand.push(legal[Math.floor(rng() * n)]); }
    const sc = cand.map((a) => prior(S, side, a, pc, P));
    return fixDiscard(S, side, cand[softmaxPick(sc, P.temp || 0.7, rng)]);
  }
  function rollout(S0, side, first, W, rng, H_, deadline) {
    const R_ = R(), P = W.prior;
    let r = R_.apply(S0, first, rng, { validate: false }); if (!r.ok) return null;
    let S = r.state, plies = 0;
    while (S.phase !== 'over' && plies < H_) {
      if (deadline && plies >= 2 && Date.now() > deadline) break;   // sin tiempo: evalúa donde esté (cortes parciales sesgan poco; los candidatos se cortan igual)
      const who = R_.toAct(S); if (!who) break;
      if (who !== side && !S.order && !S.pending && plies > 0) break;      // nuestra orden terminó: el rival va a actuar
      const legal = R_.legalActions(S, who); if (!legal.length) break;
      const pc = priorCtx(S, who, P);   // el estado cambia: contexto fresco (barato en estados pequeños)
      const a = rolloutAction(S, legal, who, P, pc, rng);
      r = R_.apply(S, a, rng, { validate: false }); if (!r.ok) break;
      S = r.state; plies++;
    }
    return evaluate(S, side, W);
  }

  // ------------------------------------------------------------------ elección
  const LEVEL = {
    easy:   { K: 0, sigma: 0, eps: 0.30, temp: 1.4 },
    medium: { K: 9, sigma: 0.25, eps: 0, temp: 0.6, samples: 2 },
    hard:   { K: 12, sigma: 0, eps: 0, temp: 0.5 },
  };

  /** pesos con los ajustes de prior propios de (escenario, bando): W.scen['7:US'] = {wPath: ..} (entrenados con ai/train_scen.js) */
  function scenW(W, S, side) {
    const o = W.scen && W.scen[S.scenario + ':' + side]; if (!o) return W;
    const c = W._sc || (Object.defineProperty(W, '_sc', { value: {}, enumerable: false }), W._sc); const k = S.scenario + ':' + side;
    return c[k] || (c[k] = Object.assign({}, W, { prior: Object.assign({}, W.prior, o) }));
  }
  function handicapP(W, level, sc, side) {
    const H = W.handicap && W.handicap[level === 'hard' ? 'medium' : level]; return (H && H[sc + ':' + side]) || 0;
  }
  function choose(state, side, level, rng, opts) {
    opts = opts || {}; rng = rng || Math.random; level = LEVEL[level] ? level : 'medium';
    const R_ = R(), L_ = LEVEL[level]; let W = opts.weights ? normW(opts.weights) : WEIGHTS;
    side = side || R_.toAct(state);
    W = scenW(W, state, side);
    if (level === 'hard') { let ev = opts.evalHard || W.evalHard; if (ev && ev.global) ev = (ev.sc && ev.sc[state.scenario + ':' + side]) || ev.global; if (ev) W = Object.assign({}, W, { evalW: { US: Object.assign({}, ev), GE: Object.assign({}, ev) } }); if (opts.es) W = Object.assign({}, W, { prior: Object.assign({}, W.prior, { evalScale: opts.es }) }); }
    let legal = R_.legalActions(state, side);
    if (!legal.length) return null;
    if (legal.length === 1) return legal[0];
    legal = guardFilter(state, legal, opts.history);
    let pick;
    if (level === 'easy') pick = chooseEasy(state, side, legal, W.prior, rng, L_, opts);
    else if (level === 'medium') pick = chooseMedium(state, side, legal, W, rng, L_, opts);
    else pick = chooseHard(state, side, legal, W, rng, L_, opts);
    guardNote(state, pick, opts.history);
    // compensación de bandos (ai/calibrate.js): el bando favorecido en un escenario comete errores con probabilidad p, para equilibrar el nivel
    const hp = opts.handicap != null ? opts.handicap : (opts.noHandicap ? 0 : handicapP(W, level, state.scenario, side));
    if (hp > 0 && rng() < hp && legal.length > 1) pick = legal[Math.floor(rng() * legal.length)];
    return fixDiscard(state, side, pick);
  }

  // valor de conservar cada tipo de carta de activos (la acción especial / Bazooka +1D descarta la MENOS valiosa, no "la última" como hace el motor por defecto,
  // que además puede coincidir con la carta de Bazooka y hace la acción ilegal: ver NOTES.md)
  const CARD_KEEP = { SmokeGrenades: 0.6, LetsGo: 0.5, Counterbattery: 1.2, Demolitions: 0.8, CommandControl: 1.4, Bazooka: 1.3, RPzB: 1.3, Panzerfaust: 1.3, LightMortars: 2, LightBattery: 2.4, MortarBattery: 2.6, MediumBattery: 3, HeavyBattery: 3.4, SuperHeavyBattery: 3.6, Fighter: 3, FighterBomber: 3.2 };
  function fixDiscard(S, side, a) {
    if (!a || !(a.type === 'fire' || a.type === 'opFire' || a.type === 'returnFire') || a.melee || (!a.special && a.rocket == null) || a.fateReturn) return a;
    const used = [a.rocket].concat(a.rocketX || []); const hand = (S.hands[side] || []).filter((id) => !used.includes(id)); if (!hand.length) return a;
    if (a.discard != null && hand.includes(a.discard)) return a;
    const A_ = A().ASSETS; let best = hand[0], bv = 1e9;
    for (const id of hand) { const v = CARD_KEEP[A_[id] && A_[id].type] != null ? CARD_KEEP[A_[id].type] : 2; if (v < bv) { bv = v; best = id; } }
    return Object.assign({}, a, { discard: best });
  }

  function chooseEasy(S, side, legal, P, rng, L_, opts) {
    const eps = opts.eps != null ? opts.eps : L_.eps;
    if (rng() < eps) return legal[Math.floor(rng() * legal.length)];
    const pc = priorCtx(S, side, P);
    let cand = legal; if (legal.length > 80) { cand = []; for (let i = 0; i < 60; i++) cand.push(legal[Math.floor(rng() * legal.length)]); }
    const sc = cand.map((a) => prior(S, side, a, pc, P));
    return cand[softmaxPick(sc, L_.temp, rng)];
  }

  function shortlist(S, side, legal, P, rng, K, noise) {
    const pc = priorCtx(S, side, P);
    const sc = legal.map((a, i) => ({ a, s: prior(S, side, a, pc, P) + (noise ? noise * gumbel(rng) : 0), i }));
    sc.sort((x, y) => y.s - x.s || x.i - y.i);
    // evita llenar la shortlist con variantes idénticas: máx. 2 por (tipo,unidad,objetivo)
    const out = [], cnt = {};
    for (const e of sc) {
      const k = e.a.type + '|' + (e.a.unit || (e.a.units && e.a.units[0]) || '') + '|' + (e.a.target || '');
      cnt[k] = (cnt[k] || 0) + 1; if (cnt[k] > 2) continue;
      out.push(e); if (out.length >= K) break;
    }
    return { list: out, pc };
  }

  function chooseMedium(S, side, legal, W, rng, L_, opts) {
    const P = W.prior, K = opts.K || L_.K, sigma = opts.noise != null ? opts.noise : L_.sigma;
    const { list } = shortlist(S, side, legal, P, rng, K, 0.2);
    if (list.length === 1) return list[0].a;
    // ventaja clara del prior en decisiones estructurales: no se simula (se muestrea con la temperatura aprendida)
    if (!list.some((e) => TACTICAL.has(e.a.type)) || list[0].s - list[1].s > 3.5) return pickFrom(list, P, rng);
    const v0 = evaluate(S, side, W); const R_ = R(); const sr = subRng(rng);
    let best = null, bs = -Infinity;
    for (const e of list) {
      let score = e.s, d = 0;
      if (TACTICAL.has(e.a.type)) {
        const n = (e.a.type === 'fire' || e.a.type === 'opFire' || e.a.type === 'returnFire' || e.a.type === 'melee' || e.a.type === 'airBarrage' || e.a.type === 'playAsset') ? L_.samples : 1; let tot = 0, k = 0;
        for (let i = 0; i < n; i++) { const r = R_.apply(S, e.a, sr, { validate: false }); if (r.ok) { tot += evaluate(r.state, side, W); k++; } }
        d = k ? tot / k - v0 : 0;
      }
      score += P.evalScale * d + sigma * gauss(rng);
      if (score > bs) { bs = score; best = e.a; }
    }
    return best;
  }

  function chooseHardV1(S, side, legal, W, rng, L_, opts) {
    const P = W.prior, K = opts.K || L_.K;
    const t0 = Date.now(); const timeMs = Math.max(30, opts.timeMs || 1000), maxSims = opts.maxSims || 0;
    const deadline = t0 + timeMs;                        // presupuesto TOTAL de la decisión (incluye shortlist, 1-ply y rollouts)
    const left = () => deadline - Date.now();
    const { list } = shortlist(S, side, legal, P, rng, K, 0);
    const searchable = (e) => TACTICAL.has(e.a.type) || e.a.type === 'giveOrder';
    // sin nada que simular (decisión puramente estructural) o ventaja abrumadora del prior: sin búsqueda
    if (list.length < 2 || !list.some(searchable) || list[0].s - list[1].s > 4) return list[0].a;
    const H_ = opts.horizon || 24;
    const v0 = evaluate(S, side, W);
    const sr = subRng(rng); const dr = subRng(rng);
    // fase 1: 1-ply con varias muestras de dados (números aleatorios comunes entre candidatos); como máx. el 40% del tiempo.
    // Los candidatos están ordenados por prior: si se acaba el tiempo, los últimos se quedan con el prior (sin delta de simulación).
    const n1 = opts.samples || 6, t1 = maxSims ? Infinity : t0 + timeMs * 0.4;
    const sc1 = list.map((e) => e.s);
    outer: for (let ci = 0; ci < list.length; ci++) {
      const e = list[ci]; if (!TACTICAL.has(e.a.type)) continue;
      let tot = 0, k = 0;
      for (let i = 0; i < n1; i++) {
        if (k >= 1 && Date.now() > t1) break;
        if (k === 0 && Date.now() > t1) break outer;
        const r = R().apply(S, e.a, C().makeRng(((i + 1) * 7919 + 13) >>> 0), { validate: false }); if (r.ok) { tot += evaluate(r.state, side, W); k++; }
      }
      sc1[ci] = e.s + P.evalScale * (k ? tot / k - v0 : 0);
    }
    // fase 2: rollouts (hasta fin de la propia orden) para los mejores candidatos según la fase 1
    const order = list.map((_, i) => i).sort((x, y) => sc1[y] - sc1[x]);
    const DEEP = new Set(['giveOrder', 'fire', 'opFire', 'returnFire', 'melee', 'playAsset', 'airBarrage', 'rally', 'playReaction']);
    const deepKind = list.some((e) => e.a.type === 'giveOrder');
    if (opts.rollouts === false || (!deepKind && !opts.deepTactical)) return list[order[0]].a;
    if (!list.some((e) => DEEP.has(e.a.type)) || (sc1[order[0]] - sc1[order[1]] > 2.5 && !deepKind)) return list[order[0]].a;
    const dl2 = deepKind ? deadline : t0 + timeMs * 0.7 > Date.now() ? t0 + timeMs * 0.7 : deadline; // tácticas: nunca más del presupuesto
    const top = order.slice(0, Math.min(opts.topN || 4, order.length));
    const stats = top.map(() => ({ n: 0, sum: 0 }));
    let sims = 0, round = 0;
    const budgetOver = () => (maxSims ? sims >= maxSims * top.length : (Date.now() > dl2 && round >= 1));
    while (!budgetOver()) {
      const D = determinize(S, side, dr); const seed = Math.floor(dr() * 4294967296) >>> 0;
      for (let i = 0; i < top.length; i++) {
        if (!maxSims && Date.now() > dl2 && round >= 1) break;
        const v = rollout(D, side, list[top[i]].a, W, C().makeRng(seed), H_, maxSims ? 0 : dl2 + timeMs * 0.15); sims++;
        if (v != null) { stats[i].n++; stats[i].sum += v; }
      }
      round++; if (round > 200) break;
    }
    let best = list[order[0]].a, bs = -Infinity;
    top.forEach((ix, i) => {
      const st = stats[i]; const rv = st.n ? st.sum / st.n : v0;
      const score = (sc1[ix] - sc1[order[0]]) / Math.max(1, P.evalScale) * 0.5 + rv;
      if (score > bs) { bs = score; best = list[ix].a; }
    });
    return best;
  }

  // ------------------------------------------------------------------ hard v2: búsqueda expectimax con determinización + reacción del rival + rollouts
  /** mejor acción del rival según el prior (política rápida, golosa) */
  function quickBest(S, who, legal, P, rng) {
    if (legal.length === 1) return legal[0];
    let cand = legal; if (legal.length > 40) { cand = []; for (let i = 0; i < 30; i++) cand.push(legal[Math.floor(rng() * legal.length)]); }
    const pc = priorCtx(S, who, P); let best = cand[0], bs = -Infinity;
    for (const a of cand) { const v = prior(S, who, a, pc, P); if (v > bs) { bs = v; best = a; } }
    return fixDiscard(S, who, best);
  }
  /** aplica `a` (dados con semilla), resuelve las ventanas de reacción del rival (OpFire, Return Fire...) con su política rápida y evalúa */
  function lineEval(D, side, a, seed, W, react) {
    const R_ = R(), rng = C().makeRng(seed >>> 0);
    const r = R_.apply(D, a, rng, { validate: false }); if (!r.ok) return null;
    let T = r.state;
    if (react) {
      for (let k = 0; k < react && T.phase !== 'over' && T.pending && T.pending.side !== side; k++) {
        const who = T.pending.side, lg = R_.legalActions(T, who); if (!lg.length) break;
        const b = R_.apply(T, quickBest(T, who, lg, W.prior, rng), rng, { validate: false }); if (!b.ok) break; T = b.state;
      }
    }
    return evaluate(T, side, W);
  }

  function chooseHardV2(S, side, legal, W, rng, L_, opts) {
    const P = W.prior, K = opts.K || L_.K;
    const t0 = Date.now(); const timeMs = Math.max(30, opts.timeMs || 1000), maxSims = opts.maxSims || 0;
    const deadline = t0 + timeMs;
    const { list } = shortlist(S, side, legal, P, rng, K, 0);
    const searchable = (e) => TACTICAL.has(e.a.type) || e.a.type === 'giveOrder';
    if (list.length < 2 || !list.some(searchable) || list[0].s - list[1].s > (opts.gap != null ? opts.gap : 4)) return list[0].a;
    const react = opts.react != null ? opts.react : 3;
    const v0 = evaluate(S, side, W);
    const dr = subRng(rng);
    const giveOrder = list.some((e) => e.a.type === 'giveOrder');
    const n = list.length, ES = P.evalScale;
    const alive = list.map((_, i) => i).filter((i) => TACTICAL.has(list[i].a.type) || list[i].a.type === 'giveOrder');
    const sum = new Array(n).fill(0), cnt = new Array(n).fill(0);
    const Ds = [];                       // estados determinizados compartidos por todos los candidatos (números comunes)
    const getD = (j) => Ds[j] || (Ds[j] = { D: determinize(S, side, C().makeRng(((dr() * 4294967296) >>> 0))), seed: (Math.floor(dr() * 4294967296) >>> 0) });
    const score = (i) => list[i].s + ES * (cnt[i] ? sum[i] / cnt[i] - v0 : 0);
    // fase 1: reducción sucesiva (halving) con muestras comunes; hasta el 45% del tiempo (giveOrder: 25%, el resto es para los rollouts)
    const t1 = t0 + timeMs * (giveOrder ? 0.25 : (opts.f1 || 0.5));
    const maxS = maxSims || opts.maxSamples || 24;
    let cur = alive.slice(), done = 0, batch = opts.batch0 || 2;
    while (cur.length > 1 && done < maxS) {
      const target = Math.min(maxS, done + batch);
      for (let j = done; j < target; j++) {
        const { D, seed } = getD(j);
        for (const i of cur) {
          if (!maxSims && cnt[i] >= 1 && Date.now() > t1) break;
          const v = lineEval(D, side, list[i].a, seed, W, react); if (v != null) { sum[i] += v; cnt[i]++; }
        }
        if (!maxSims && Date.now() > t1) { done = maxS; break; }
      }
      if (done >= maxS) break;
      done = target; batch = Math.max(batch, done);   // duplica
      cur.sort((x, y) => score(y) - score(x));
      cur = cur.slice(0, Math.max(opts.keepMin || 2, Math.ceil(cur.length * (opts.keep || 0.5))));
      if (!maxSims && Date.now() > t1) break;
    }
    const order = alive.slice().sort((x, y) => score(y) - score(x));
    for (let i = 0; i < n; i++) if (!alive.includes(i)) order.push(i);   // estructurales: prior puro
    // fase 2 (sólo giveOrder): rollouts hasta el fin de la propia orden con la política rápida sobre estados determinizados
    if (!giveOrder || opts.rollouts === false || order.length < 2) return list[order[0]].a;
    const H_ = opts.horizon || 24, top = order.slice(0, Math.min(opts.topN || 4, order.length));
    const stats = top.map(() => ({ n: 0, sum: 0 })); let sims = 0, round = 0;
    const over = () => (maxSims ? sims >= maxSims * top.length : (Date.now() > deadline && round >= 1));
    while (!over()) {
      const D = determinize(S, side, dr); const seed = Math.floor(dr() * 4294967296) >>> 0;
      for (let i = 0; i < top.length; i++) {
        if (!maxSims && Date.now() > deadline && round >= 1) break;
        const v = rollout(D, side, list[top[i]].a, W, C().makeRng(seed), H_, maxSims ? 0 : deadline + timeMs * 0.15); sims++;
        if (v != null) { stats[i].n++; stats[i].sum += v; }
      }
      if (++round > 200) break;
    }
    let best = list[order[0]].a, bs = -Infinity;
    top.forEach((ix, i) => {
      const st = stats[i]; const rv = st.n ? st.sum / st.n : v0;
      const sc = (score(ix) - score(order[0])) / Math.max(1, ES) * (opts.wPre != null ? opts.wPre : 0.5) + rv;
      if (sc > bs) { bs = sc; best = list[ix].a; }
    });
    return best;
  }
  function chooseHard(S, side, legal, W, rng, L_, opts) {
    if (opts.algo === 'v1') return chooseHardV1(S, side, legal, W, rng, L_, opts);
    if (opts.algo === 'v2') return chooseHardV2(S, side, legal, W, rng, L_, opts);
    const P = W.prior, K = opts.K || L_.K;
    const t0 = Date.now(); const timeMs = Math.max(30, opts.timeMs || 1000), maxSims = opts.maxSims || 0;
    const deadline = t0 + timeMs;
    const { list } = shortlist(S, side, legal, P, rng, K, 0);
    const give = list[0].a.type === 'giveOrder';
    // sin nada que decidir con búsqueda (estructural) o ventaja abrumadora del prior: sin búsqueda
    if (list.length < 2 || !(TACTICAL.has(list[0].a.type) || give) || list[0].s - list[1].s > (opts.gap != null ? opts.gap : 4)) return pickFrom(list, P, rng);
    const react = opts.react != null ? opts.react : 3, ES = P.evalScale, zMin = opts.z != null ? opts.z : 1.6, minN = opts.minN || 6;
    const v0 = evaluate(S, side, W), dr = subRng(rng);
    // candidatos: el mejor del prior (referencia) y los demás de la shortlist (hasta M) del mismo tipo de decisión
    const cands = []; for (let i = 0; i < list.length && cands.length < (opts.M || 7); i++) if (TACTICAL.has(list[i].a.type) || list[i].a.type === 'giveOrder') cands.push(i);
    if (cands.length < 2 || cands[0] !== 0) return pickFrom(list, P, rng);
    const vals = cands.map(() => []);               // vals[c][j]: valor de la muestra j (determinización + dados comunes a todos los candidatos)
    const budget = give ? (opts.fGive != null ? opts.fGive : 1) : (opts.fTac != null ? opts.fTac : 0.6);
    const tEnd = t0 + timeMs * budget, maxS = maxSims || opts.maxSamples || 30;
    const H_ = opts.horizon || 24;
    for (let j = 0; j < maxS; j++) {
      if (!maxSims && j >= 2 && Date.now() > tEnd) break;
      const D = determinize(S, side, dr), seed = Math.floor(dr() * 4294967296) >>> 0;
      for (let c = 0; c < cands.length; c++) {
        const a = list[cands[c]].a;
        const v = give ? rollout(D, side, a, W, C().makeRng(seed), H_, maxSims ? 0 : tEnd + timeMs * 0.15) : lineEval(D, side, a, seed, W, react);
        vals[c][j] = v == null ? NaN : v;
      }
    }
    // test pareado contra la referencia: la alternativa sólo gana si supera al prior con evidencia (diferencia media > gap/ES y z >= zMin)
    let best = 0, bm = 0;
    for (let c = 1; c < cands.length; c++) {
      let n = 0, m = 0, q = 0;
      for (let j = 0; j < vals[c].length; j++) { const d = vals[c][j] - vals[0][j]; if (Number.isNaN(d)) continue; n++; const dm = d - m; m += dm / n; q += dm * (d - m); }
      if (n < Math.min(minN, maxS)) continue;
      const se = Math.sqrt(q / Math.max(1, n - 1) / n) + 1e-9;
      const gap = (list[0].s - list[cands[c]].s) / ES;
      const margin = m - gap - (opts.margin != null ? opts.margin : 0.01);
      if (margin > 0 && m / se >= zMin && margin > bm) { bm = margin; best = c; }
    }
    return best === 0 ? pickFrom(list, P, rng) : list[cands[best]].a;
  }

  return { choose, fixDiscard, evaluate, features, FEATS, setWeights, getWeights, defaultWeights, flatten, unflatten, normW, determinize, prior, priorCtx, levels: ['easy', 'medium', 'hard'], DEF_PRIOR, version: () => WEIGHTS.version };
});
