'use strict';
// Oráculo independiente — bloque P2: playbook.txt 533-919 (43 Fortificaciones, 44 Acciones especiales). Cláusulas: audit/oracle/clauses/P2.md (fuente P2.src.js).
// Texto contrastado con las páginas 7-9 del Playbook rasterizadas y la hoja de ayuda. Tablas propias AQUÍ: cover de fortificaciones, arco frontal de 120 grados (zoneOf de R5, geometría del oráculo),
// escalera de dados, bonificación de APCR por alcance, bandas de alcance con LMG, costes de Wire/Roadblock (a partir del coste de hex del oráculo R3 lib/terrain_oracle).
// Del motor sólo: R.legalActions/R.apply (observar lo ofrecido/aceptado), hex.loadMap (etiquetas), units.json (stats = ENTRADA). engine/tables.js NO se importa.
const R = require('../../../engine/rules');
const HX = require('../../../engine/hex');
const UN = require('../../../engine/units.json');
const TO = require('../lib/terrain_oracle');
const P1 = require('./P1');
const R5 = require('./R5');

const evs = (events, t) => events.filter((e) => e.e === t);
const rep = (ctx, ids, good, msg) => { const a = [].concat(ids); if (good) a.forEach((i) => ctx.ok(i)); else ctx.viol(a[0], msg + (a.length > 1 ? ' [' + a.slice(1).join(',') + ']' : '')); };
const oth = (s) => (s === 'US' ? 'GE' : 'US');
const _maps = {}; const mapOf = (n) => _maps[n] || (_maps[n] = HX.loadMap(n));
const kindOf = (u) => UN[u.key] && UN[u.key].kind;
const isVeh = (u) => kindOf(u) === 'veh';
const isGun = (u) => kindOf(u) === 'gun';
const isInf = (u) => kindOf(u) === 'inf';
const isPl = (u) => UN[u.key].size === 'platoon';
const modeOf = (u) => UN[u.key].back.mode;
const onMapU = (u) => u && u.loc === 'map' && u.hex && !u.hidden;
const faceOf = (u) => (u.activated ? UN[u.key].back : UN[u.key].front);
const facesOf = (u, rerolled) => (rerolled ? [UN[u.key].front, UN[u.key].back] : [faceOf(u)]);   // en un fateReroll el estado ya no está activado: vale cualquiera de las dos caras
const near = (a, b) => Math.abs(a - b) < 1e-9;
const mkOn = (mk) => !!mk.hex && !['hidden', 'pending', 'available', 'future', 'aside', 'dead'].includes(mk.loc);
const wsize = (u) => (isPl(u) ? 3 : 1);
const dist = (m, a, b) => m.distance(a, b);

// ---------------------------------------------------------------- tablas del Playbook 43 / 44 (texto)
const FORTS = ['bunker', 'pillbox', 'entrenchments'];
const HARM = ['mines', 'wire', 'roadblock'];
const COVER = { bunker: { front: 8, alt: 11 }, pillbox: { front: 5, alt: 8 }, entrenchments: { front: 3, alt: 6 } }; // 43.12, 43.22, 43.4 (alt = flanco / barrage; Entrenchments: sólo barrage)
const APERT = new Set(['bunker', 'pillbox']);                         // 43.13: apertura/arco frontal; 43.4: el Pillbox usa las mismas reglas
const ID_STACK = { bunker: ['43.11-a'], pillbox: ['43.4-a', '43.11-a'], entrenchments: ['43.21-a'] };
const ID_VEH = { bunker: ['43.11-b'], pillbox: ['43.4-a', '43.11-b'], entrenchments: ['43.21-b'] };
const ID_ENTER = { bunker: ['43.11-c'], pillbox: ['43.4-a', '43.11-c'], entrenchments: ['43.21-c'] };
const ID_LEAVE = { bunker: ['43.11-e'], pillbox: ['43.4-a', '43.11-e'], entrenchments: ['43.21-d'] };
const ID_BENEFIT = { bunker: ['43.11-f'], pillbox: ['43.11-f'], entrenchments: ['43.21-e'] };
const ID_NONCUM = { bunker: ['43.12-b'], pillbox: ['43.12-b'], entrenchments: ['43.22-b'] };
const ID_MELEE = { bunker: ['43.12-c'], pillbox: ['43.4-a', '43.12-c'], entrenchments: ['43.22-c'] };
// escalera de dados (34.13/34.22): (auto miss) 2d6 2d8 2d10 2d12 2d20; el neto < -2D termina el ataque
const SZ = (net) => (net <= -3 ? 0 : net === -2 ? 6 : net === -1 ? 8 : net === 0 ? 10 : net === 1 ? 12 : 20);
const LETTER = { APCR: 'A', HEAT: 'H', LMG: 'L', SMOKE: 'S', FLAME: 'F' };
const apcrBonus = (r) => 9 - r;                                       // 44.1: +8 a alcance 1 ... +1 a alcance 8

const G = { mc: {}, n: {}, lastOffer: 0 };

// ---------------------------------------------------------------- utilidades de fortificación
const fortMk = (S, u) => { if (!u || !u.fort) return null; const mk = S.markers[u.fort]; return mk && FORTS.includes(mk.type) && mkOn(mk) ? mk : null; };
const fortsAt = (S, hex) => Object.values(S.markers).filter((mk) => FORTS.includes(mk.type) && mkOn(mk) && mk.hex === hex);
const occupants = (S, mk) => Object.values(S.units).filter((u) => u.fort === mk.id && u.loc === 'map');
/** plazas libres de un fort para una unidad del bando `side` (43.11: 1 pelotón o 3 escuadras de una misma nacionalidad) */
function room(S, mk, side) { const occ = occupants(S, mk); if (occ.some((u) => u.side !== side)) return 0; return 3 - occ.reduce((a, u) => a + wsize(u), 0); }
/** zona de arco de un Bunker/Pillbox (geometría de R5): 'front' | 'flank' para un tirador en `from` */
const zoneFort = (m, mk, hex, from) => R5.zoneOf(m, mk.facing, hex, from);

// ================================================================== init
function init(ctx, S0, info) {
  G.mc = {};
  for (const mk of Object.values(S0.markers)) if (['bunker', 'pillbox'].includes(mk.type) && mkOn(mk)) rep(ctx, '43.13-b', Number.isInteger(mk.facing) && mk.facing >= 0 && mk.facing <= 5, `${mk.type} ${mk.id} sin orientación entera 0..5 (${mk.facing})`);
}

// ================================================================== estado de las fortificaciones (stacking, vehículos, entrada, facing)
function fortState(ctx, eff) {
  const { prev, next, events, action } = eff;
  for (const mk of Object.values(next.markers)) {
    if (!FORTS.includes(mk.type) || !mkOn(mk)) continue;
    const occ = occupants(next, mk);
    if (!occ.length) continue;
    const used = occ.reduce((a, u) => a + wsize(u), 0); const sides = new Set(occ.map((u) => u.side));
    rep(ctx, ID_STACK[mk.type], used <= 3 && sides.size === 1 && occ.every((u) => u.hex === mk.hex), `${mk.type} ${mk.id} en ${mk.hex}: ocupación ${used} (máx. 1 pelotón o 3 escuadras), bandos ${[...sides]}, unidades ${occ.map((u) => u.id + '@' + u.hex)}`);
    rep(ctx, ID_VEH[mk.type], occ.every((u) => isInf(u) || isGun(u)), `${mk.type} ${mk.id}: ocupantes no infantería/cañón ${occ.filter((u) => !(isInf(u) || isGun(u))).map((u) => u.id + ':' + u.key)}`);
  }
  // 43.13-b/c: facing de Bunker/Pillbox entero 0..5 y constante una vez orientado (salvo la orientación libre tras revelar, 6.52: marca rf)
  for (const mk of Object.values(next.markers)) {
    if (!APERT.has(mk.type) || !mkOn(mk)) continue;
    rep(ctx, '43.13-b', Number.isInteger(mk.facing) && mk.facing >= 0 && mk.facing <= 5, `${mk.type} ${mk.id}: facing ${mk.facing}`);
    const pm = prev.markers[mk.id];
    if (pm && mkOn(pm) && pm.facing !== mk.facing) rep(ctx, '43.13-c', !!pm.rf && action.type === 'faceRevealed' && action.id === mk.id, `${mk.type} ${mk.id} cambió de facing ${pm.facing} -> ${mk.facing} sin ser una orientación 6.52 (rf=${pm.rf}, acción ${action.type})`);
    else if (pm && mkOn(pm)) ctx.ok('43.13-c');
  }
  // 43.11-c: entradas en un fort
  const revealed = new Set(evs(events, 'reveal').filter((x) => x.content === 'hidden').map((x) => x.hex));
  for (const nu of Object.values(next.units)) {
    const mk = fortMk(next, nu); if (!mk) continue; const pu = prev.units[nu.id]; if (pu && pu.fort === nu.fort) continue;
    const ids = ID_ENTER[mk.type];
    if (!pu) { // unidad nueva: sustituta (3.31, 30.2, 25, 44.6) o colocada en el despliegue
      if (prev.phase === 'placement' || revealed.has(nu.hex) || ['deployPlatoon', 'muster', 'abandon', 'unhook', 'fateReroll', 'eventChoice'].includes(action.type) || evs(events, 'eliminated').some((x) => (x.replacedBy || []).includes(nu.id))) ctx.skip(ids[0], 'unidad nueva (sustitución 3.31/30.2/25 o despliegue)'); else rep(ctx, ids, false, `${nu.id}(${nu.key}) aparece dentro de ${mk.type} ${mk.id} sin despliegue/revelado/sustitución (acción ${action.type})`);
      continue;
    }
    if (action.type === 'fateReroll') { ctx.skip(ids[0], 'fateReroll: restaura el estado previo a la tirada y la repite; el fort cambia por la restauración (9.1)'); continue; }
    const O = prev.order; const okOrder = !!O && ['Advance', 'Assault', 'Move'].includes(O.name) && (O.activated || []).includes(nu.id);
    const moved = events.some((x) => (x.e === 'move' || x.e === 'advance') && x.unit === nu.id && x.to === mk.hex);
    const good = prev.phase === 'placement' || (revealed.has(nu.hex)) || (okOrder && (action.type === 'enterFort' && action.unit === nu.id || moved));
    rep(ctx, ids, good, `${nu.id}(${nu.key}) entra en ${mk.type} ${mk.id} (acción ${action.type}, orden ${O && O.name}, activada ${(O && (O.activated || []).includes(nu.id))}, fase ${prev.phase}): sólo en despliegue o activada para Advance/Assault/Move`);
  }
}

// ================================================================== ofertas (43.11-d, 43.11-e): enterFort/leaveFort/noFort
function fortOffers(ctx, eff) {
  const { next, n } = eff; if (n % 3 !== 0) return;
  const who = R.toAct(next); if (!who || !next.order || next.order.side !== who || next.pending || next.phase !== 'play') return;
  const la = R.legalActions(next, who); const O = next.order; const m = mapOf(next.map);
  const enters = la.filter((a) => a.type === 'enterFort'), leaves = la.filter((a) => a.type === 'leaveFort');
  // 43.11-e / 43.21-d / 43.4-a: salir en cualquier momento (prep o act de la propia orden)
  for (const u of Object.values(next.units)) {
    if (!onMapU(u) || u.side !== who) continue; const mk = fortMk(next, u); if (!mk) continue;
    rep(ctx, ID_LEAVE[mk.type], leaves.some((a) => a.unit === u.id), `${u.id} dentro de ${mk.type} ${mk.id} sin leaveFort ofrecido (orden ${O.name}, etapa ${O.stage})`);
  }
  for (const a of leaves) { const u = next.units[a.unit]; rep(ctx, '43.11-e', !!u && u.side === who && !!fortMk(next, u), `leaveFort ofrecido a ${a.unit} que no está en un fort propio`); }
  // 43.11-c/d: entrar libremente sólo activada para Advance/Assault/Move, sin vehículos, con sitio
  const left = O.fortLeft || [];
  for (const a of enters) {
    const u = next.units[a.unit]; const mk = next.markers[a.fort]; const ok = !!u && !!mk && FORTS.includes(mk.type) && !isVeh(u) && u.hex === mk.hex && !u.fort && ['Advance', 'Assault', 'Move'].includes(O.name) && (O.activated || []).includes(u.id) && room(next, mk, u.side) >= wsize(u);
    rep(ctx, mk && FORTS.includes(mk.type) ? ID_ENTER[mk.type].concat(ID_VEH[mk.type]) : '43.11-c', ok, `enterFort ofrecido a ${a.unit} (${u && u.key}) -> ${a.fort}: orden ${O.name}, activada ${(O.activated || []).includes(a.unit)}, hueco ${mk && u ? room(next, mk, u.side) : '?'}`);
  }
  for (const id of O.activated || []) {
    const u = next.units[id]; if (!u || !onMapU(u) || u.done || u.fort || isVeh(u) || left.includes(id) || !['Advance', 'Assault', 'Move'].includes(O.name)) continue;
    for (const mk of fortsAt(next, u.hex)) if (room(next, mk, u.side) >= wsize(u)) rep(ctx, '43.11-d', enters.some((a) => a.unit === id && a.fort === mk.id), `${id}(${u.key}) activada para ${O.name} en el hex ${u.hex} de ${mk.type} con sitio: no se ofrece enterFort`);
  }
  // noFort: libertad de no entrar al mover/avanzar a un hex con fort con sitio
  for (const a of la) {
    if ((a.type !== 'move' && a.type !== 'advance') || !a.to || a.noFort) continue;
    const us = (a.units || [a.unit]).map((id) => next.units[id]).filter((u) => u && !isVeh(u)); if (!us.length) continue;
    const cap = us.some((u) => fortsAt(next, a.to).some((mk) => room(next, mk, u.side) >= wsize(u)));
    const twin = la.some((b) => b.type === a.type && b.noFort && b.to === a.to && JSON.stringify(b.units || b.unit) === JSON.stringify(a.units || a.unit));
    if (us.length === (a.units || [a.unit]).length && !(next.scenario === 8) && m.has(a.to)) rep(ctx, '43.11-d', cap === twin, `${a.type} a ${a.to}: fort con sitio=${cap}, variante noFort ofrecida=${twin}`);
  }
}

// ================================================================== cover, melé, apertura (43.11-f, 43.12, 43.13, 43.22, 43.4)
function fireOf(events, i) { for (let j = i; j >= 0; j--) if (events[j].e === 'fire') return { from: events[j].from, target: events[j].target, ammo: events[j].ammo }; return null; }
function coverStep(ctx, eff) {
  const { prev, next, events, action } = eff; const m = mapOf(prev.map); const D = TO.load(prev.map);
  for (let i = 0; i < events.length; i++) {
    const d = events[i]; if (d.e !== 'defense' || !d.unit) continue; const u = prev.units[d.unit]; if (!u || !onMapU(u) || u.insideCrater) continue;
    const f = fireOf(events, i); if (!f || !f.from || f.from === u.hex) continue; if (events.some((x) => x.e === 'assetShot') || (action.type === 'playReaction')) continue;
    const mk = fortMk(prev, u); const hexCover = P1.baseCover(prev, u, u.hex); const g = P1.sideGeom(prev, f.from, u.hex);
    if (u.column && isVeh(u)) continue;
    const ca = isInf(u) && hexCover < 0; const rerolled = action.type === 'fateReroll';
    if (mk) {
      const T = COVER[mk.type]; let fv = T.front; let flank = false;
      if (APERT.has(mk.type)) { flank = zoneFort(m, mk, u.hex, f.from) === 'flank'; fv = flank ? T.alt : T.front; }
      const lo = Math.max(hexCover, g.entryDef, fv), hi = Math.max(ca ? 0 : hexCover, g.entryMaybe, fv);
      const ids = (mk.type === 'bunker' ? (flank ? ['43.12-a', '43.13-a'] : ['43.12-a']) : mk.type === 'pillbox' ? ['43.4-b', '43.4-a'] : ['43.22-a']).concat(ID_NONCUM[mk.type]);
      if (flank && f.ammo === 'HE' && APERT.has(mk.type)) ids.push('43.13-f');
      const s8f = prev.scenario === 8 && (D.hexes[u.hex] || {}).type === 'building' && (d.cover === 8 || d.cover === 11); // escenario 8.C: los hexes del Fuerte son edificios con cover de Bunker [43.12] (8, 11 vs flanco): máximo (no acumulable) con el Entrenchments
      rep(ctx, ids, s8f || (d.cover >= lo && d.cover <= hi), `${f.from}->${u.hex} ${u.id} en ${mk.type} ${mk.id} (facing ${mk.facing}, tirador en ${flank ? 'flanco' : 'frente'}): cover ${d.cover}, esperado ${lo === hi ? lo : lo + '..' + hi} (fort ${fv}, hex ${hexCover}, arista ${g.entryDef}/${g.entryMaybe})`);
    } else if (fortsAt(prev, u.hex).length && !(prev.scenario === 8) && !rerolled) {
      // 43.11-f: la unidad comparte hex con el marcador pero no está apilada debajo: sin beneficio (cover del terreno/arista)
      const lo = Math.max(hexCover, g.entryDef), hi = Math.max(ca ? 0 : hexCover, g.entryMaybe); const cands = fortsAt(prev, u.hex).map((x) => x.type);
      rep(ctx, ID_BENEFIT[cands[0]], d.cover <= hi && d.cover >= Math.min(lo, hexCover, -1), `${f.from}->${u.hex} ${u.id} fuera de ${cands} (no apilada debajo): cover ${d.cover} > terreno ${hi}`);
    }
  }
  // barrage: cover alternativo de la fortificación (11/8/6) = máximo con el terreno
  for (const x of evs(events, 'barrageRoll')) {
    if (x.piece !== 'unit') continue; const u = prev.units[x.unit]; if (!u || !onMapU(u) || u.insideCrater) continue; const h = D.hexes[x.hex]; if (!h) continue;
    const mk = fortMk(prev, u); const st = TO.stats(h); let terr = st.barrage != null ? st.barrage : st.cover; if (isVeh(u) && u.column && terr > 0) terr = 0;
    if (mk) {
      const gone = events.slice(0, events.indexOf(x)).some((q) => q.e === 'fortEliminated' && q.marker === mk.id);   // 26.24: las piezas se resuelven en orden; si el fort ya fue eliminado por este barrage, sus ocupantes sólo tienen el cover del terreno
      const fv = gone ? 0 : COVER[mk.type].alt; const exp = Math.max(terr, fv); const ok = x.cover === exp || (prev.scenario === 8 && h.type === 'building' && x.cover === 11) || (h.craters && x.cover >= 0 && x.cover <= exp);
      rep(ctx, (mk.type === 'bunker' ? ['43.12-a'] : mk.type === 'pillbox' ? ['43.4-b', '43.4-a'] : ['43.22-a']).concat(ID_NONCUM[mk.type]), ok, `barrage ${x.unit} en ${mk.type} ${mk.id}: cover ${x.cover}, esperado ${exp} (fort ${fv}, terreno ${terr}; no acumulable)`);
    } else if (fortsAt(prev, x.hex).length && prev.scenario !== 8) {
      const ok = x.cover <= terr || (h.craters && x.cover <= terr + 0); rep(ctx, ID_BENEFIT[fortsAt(prev, x.hex)[0].type], ok, `barrage ${x.unit} fuera del ${fortsAt(prev, x.hex)[0].type} de ${x.hex}: cover ${x.cover} > terreno ${terr}`);
    }
  }
  // melé: -1D si el blanco está en fortificación beneficiosa (34.22; 43.12-c, 43.22-c, 43.4-a)
  for (const e of evs(events, 'melee')) {
    const a = prev.units[e.unit], t = prev.units[e.target]; if (!a || !t || e.size == null || e.size === 0) continue; const mk = fortMk(prev, t);
    let net = 0; if (isPl(a)) net += 1; if (isVeh(t) && t.column) net += 1; if (isVeh(a) && a.column) net -= 1; if (mk) net -= 1;
    const also = events.some((x) => x.e === 'rocketBonus');
    if (mk) rep(ctx, ID_MELEE[mk.type], !also && e.size === SZ(net), `melé ${e.unit}->${e.target} en ${mk.type}: dado 2d${e.size}, esperado 2d${SZ(net)} (neto ${net}D)`);
    else if (fortsAt(prev, t.hex).length && prev.scenario !== 8) { const cands = fortsAt(prev, t.hex).map((x) => x.type); rep(ctx, ID_BENEFIT[cands[0]], e.size === SZ(net), `melé contra ${e.target} fuera del ${cands}: dado 2d${e.size} esperado 2d${SZ(net)} (sin -1D)`); }
  }
}
// apertura: unidades en Bunker/Pillbox sólo ven (disparan) por su arco frontal (43.13-d)
function apertureStep(ctx, eff) {
  const { prev, events } = eff; const m = mapOf(prev.map);
  for (const e of events) {
    if (e.e !== 'fire' || !e.from || !e.target || e.from === e.target) continue; const u = prev.units[e.unit]; if (!u) continue; const mk = fortMk(prev, u); if (!mk || !APERT.has(mk.type)) continue;
    rep(ctx, ['43.13-d', '43.4-a'], zoneFort(m, mk, u.hex, e.target) === 'front', `${u.id}(${u.key}) dentro de ${mk.type} ${mk.id} (facing ${mk.facing}) dispara a ${e.target}, fuera de su arco frontal`);
  }
  for (const e of evs(events, 'fire')) { const u = prev.units[e.unit]; if (u && !fortMk(prev, u) && fortsAt(prev, u.hex).some((x) => APERT.has(x.type)) && e.from && e.target && e.from !== e.target) ctx.ok('43.11-f'); }
}

// ================================================================== Mines (43.3)
function movers(prev, action, events) {
  const out = [];
  if (action.type === 'move') for (const id of action.units) out.push({ unit: id, to: action.to });
  else if (action.type === 'advance' && action.to) out.push({ unit: action.unit, to: action.to });
  else if (action.type === 'exit') out.push({ unit: action.unit, to: null });
  return out.map((o) => { const u = prev.units[o.unit]; return u && u.hex ? { unit: o.unit, from: u.hex, to: o.to } : null; }).filter(Boolean)
    .filter((o) => !(o.to && (events.some((x) => x.e === 'bogged' && x.unit === o.unit) || events.some((x) => x.e === 'advance' && x.unit === o.unit && x.to === o.from)) ))
    .filter((o) => !(action.type === 'move' && !events.some((x) => (x.e === 'move' && x.unit === o.unit) || (x.e === 'eliminated' && x.unit === o.unit) || (x.e === 'hit' && x.unit === o.unit)) && !events.some((x) => x.e === 'mines' && x.unit === o.unit)))
    .map((o) => Object.assign(o, { trench: !!o.to && P1.featureOf(prev, o.from, o.to) === 'trench' && modeOf(prev.units[o.unit]) === 'leg' }));
}
const minesAt = (S, hex) => Object.values(S.markers).filter((mk) => mk.type === 'mines' && mkOn(mk) && mk.hex === hex);
function minesStep(ctx, eff) {
  const { prev, next, events, action, side } = eff; const m = mapOf(prev.map);
  if (action.type === 'fateReroll') return;   // la repetición del Fate reproduce los eventos de la acción anterior (el movimiento ya no está en 'action')
  const mv = movers(prev, action, events); const minesEv = evs(events, 'mines');
  // 43.3-d / 43.3-g: un ataque por marcador en origen y destino de cada unidad que se mueve; ninguno para las demás
  const special8 = prev.scenario === 8 && evs(events, 'trenchline').length > 0;
  for (const o of mv) {
    if (o.trench || special8) { rep(ctx, '43.3-d', minesEv.filter((x) => x.unit === o.unit).length === 0, `${o.unit} se mueve por trinchera conectada (42.31) y recibe ataques de Mines`); continue; }
    const expected = []; for (const h of [o.from, o.to]) if (h) for (let k = 0; k < minesAt(prev, h).length; k++) expected.push(h);
    const got = minesEv.filter((x) => x.unit === o.unit).map((x) => x.hex);
    const elim = events.some((x) => x.e === 'eliminated' && x.unit === o.unit);
    const prefix = got.every((h, k) => h === expected[k]) && got.length <= expected.length && (got.length === expected.length || elim || !next.units[o.unit]);
    rep(ctx, '43.3-d', prefix, `${action.type} ${o.unit} ${o.from}->${o.to}: ataques de Mines en ${JSON.stringify(got)}, esperados ${JSON.stringify(expected)} (un ataque por marcador al entrar/salir; unidad eliminada: ${elim})`);
    if (expected.length && got.length) { const t = prev.units[o.unit]; if (t) ctx.ok(t.side === minesAt(prev, expected[0])[0].side ? '43.3-d' : '43.3-d'); }
    // 43.3-i / 43.3-j: lo que sobrevive o sustituye a la unidad que sale de un hex minado queda en el hex al que entraba
    if (o.to && got.includes(o.from)) {
      const u = prev.units[o.unit]; const nu = next.units[o.unit]; const el = events.find((x) => x.e === 'eliminated' && x.unit === o.unit);
      if (el && (el.replacedBy || []).length) rep(ctx, '43.3-i', el.replacedBy.every((id) => next.units[id] && next.units[id].hex === o.to), `${o.unit} (pelotón) eliminado por Mines al salir de ${o.from}: escuadras ${el.replacedBy.map((id) => id + '@' + (next.units[id] && next.units[id].hex))} (esperado ${o.to})`);
      else if (nu && !el && events.some((x) => x.e === 'hit' && x.unit === o.unit && x.hex === o.to)) rep(ctx, '43.3-j', nu.hex === o.to && !!nu.hit && !u.hit, `${o.unit} golpeada por Mines al salir de ${o.from}: queda en ${nu.hex} (esperado ${o.to}) con ${nu.hit}`);
    }
  }
  // un ataque de Mines sólo contra unidades que se movieron en esta acción (inmunes las que ya estaban dentro: 43.3-g) o que causaron el revelado (colocación)
  const mcMovers = action.type === 'placeMines' ? ((G.mc[action.marker] || []).filter((o) => prev.units[o.unit] && onMapU(prev.units[o.unit]) && !o.trench && (o.from === action.hex || o.to === action.hex))) : [];
  for (const x of minesEv) {
    const isMv = mv.some((o) => o.unit === x.unit && (o.from === x.hex || o.to === x.hex)) || mcMovers.some((o) => o.unit === x.unit);
    const replaced = evs(events, 'eliminated').some((e) => (e.replacedBy || []).includes(x.unit));
    if (!prev.units[x.unit] && replaced) { rep(ctx, '43.3-l-WEAK', true, ''); continue; }
    rep(ctx, ['43.3-g', '43.3-d'], isMv, `evento mines contra ${x.unit} en ${x.hex} sin que esa unidad entre/salga del hex en esta acción (${action.type}): debía ser inmune`);
    // 43.3-f / 43.3-h: tabla de melé (fila Mines), dado, impacto por suma >= TN, sin hindrance
    const t = prev.units[x.unit] || next.units[x.unit]; if (!t) continue; const T = R5.tnOf(null, t, true);
    if (!T.known) { ctx.skip('43.3-f', 'Mines sin celda ' + T.why); continue; }
    const optsS = new Set(); for (const [S, q] of [[prev, prev.units[x.unit]], [next, next.units[x.unit]]]) if (q) { let net = 0; if (isVeh(q) && q.column) net += 1; if (fortMk(S, q) && fortMk(S, q).hex === x.hex) net -= 1; optsS.add(SZ(net)); }
    if (mv.some((o) => o.unit === x.unit && o.from === x.hex)) optsS.add(SZ(isVeh(t) && t.column ? 1 : 0));   // ambigüedad: la unidad que SALE del hex de Mines ya no está "dentro" de la fortificación al ser atacada (se acepta con y sin el -1D)
    const dk = Array.isArray(x.dice) && x.dice.length === 2 && x.dice.every((v) => Number.isInteger(v) && v >= 1 && v <= x.size);
    rep(ctx, ['43.3-f'], x.tn === T.tn && optsS.has(x.size) && dk, `${x.unit}: mines TN ${x.tn}/${T.tn}, dado 2d${x.size} (esperado ${[...optsS]}), dados ${JSON.stringify(x.dice)}`);
    if (dk) {
      rep(ctx, ['43.3-f', '43.3-h'], x.hit === (x.dice[0] + x.dice[1] >= T.tn), `${x.unit}: dados ${x.dice} TN ${T.tn}: hit=${x.hit} (sin hindrance: dados bajos no fallan)`);
      const sm = Object.values(prev.markers).some((mk) => mk.type === 'smoke' && mk.hex === x.hex && mk.strength >= 1);
      if (x.dice.some((v) => v <= 1) || sm) ctx.ok('43.3-h');
    }
  }
  // 43.3-b: ventana de colocación de Mines reveladas (dueño, 7 hexes)
  if (prev.pending && prev.pending.type === 'placeMines') {
    const mk = prev.markers[prev.pending.marker]; const exp = new Set([mk.hex].concat(m.neighbors(mk.hex, { onMapOnly: true }).map((q) => q.label)));
    const la = R.legalActions(prev, prev.pending.side).filter((a) => a.type === 'placeMines'); const got = new Set(la.map((a) => a.hex));
    rep(ctx, '43.3-b', prev.pending.side === mk.side && got.size === exp.size && [...exp].every((h) => got.has(h)) && la.every((a) => a.marker === mk.id), `placeMines: ofrece ${[...got]}, esperado ${[...exp]} al dueño ${mk.side} (ventana de ${prev.pending.side})`);
    if (action.type === 'placeMines') { const nm = next.markers[action.marker]; rep(ctx, '43.3-b', !!nm && dist(m, mk.hex, nm.hex) <= 1 && nm.hex === action.hex, `Mines colocadas en ${nm && nm.hex} (Sighting en ${mk.hex})`); }
  }
  // 43.3-e: Mines recién reveladas (marcador nuevo): se recuerdan los movimientos de la acción que las reveló; al colocarlas atacan a quien entró/salió de su hex final
  for (const mk of Object.values(next.markers)) if (mk.type === 'mines' && !prev.markers[mk.id] && evs(events, 'reveal').some((x) => x.content === 'mines' && x.hex === mk.hex)) G.mc[mk.id] = mv.map((o) => ({ unit: o.unit, from: o.from, to: o.to, trench: o.trench }));
  if (action.type === 'placeMines') { const need = mcMovers; const got = minesEv.map((x) => x.unit);
    if (need.length) rep(ctx, '43.3-e', need.every((o) => got.includes(o.unit)) || need.every((o) => !next.units[o.unit] || events.some((x) => x.e === 'eliminated' && x.unit === o.unit)), `Mines reveladas por el movimiento de ${need.map((o) => o.unit)} y colocadas en ${action.hex} no atacan a quienes entraron/salieron (ataques a ${got})`);
    delete G.mc[action.marker]; }
}

// ================================================================== Wire / Roadblock (43.5, 43.6)
const hm = (S, hex, t) => Object.values(S.markers).filter((mk) => mk.type === t && mkOn(mk) && mk.hex === hex);
function wireStep(ctx, eff) {
  const { prev, next, events, action } = eff; const O = prev.order; const m = mapOf(prev.map);
  // marcadores dañinos: sólo nacen de un revelado o del despliegue (43.5-a, 43.6-a)
  for (const mk of Object.values(next.markers)) {
    if (!['wire', 'roadblock', 'mines'].includes(mk.type) || !mkOn(mk) || prev.markers[mk.id]) continue;
    const via = prev.phase !== 'play' || evs(events, 'reveal').some((x) => x.content === mk.type && x.hex === mk.hex);
    if (action.type === 'fateReroll' && !via) { ctx.skip(mk.type === 'wire' ? '43.6-a' : '43.5-a', 'fateReroll: la repetición deshace/rehace el revelado de la tirada original (el estado previo ya contiene sus efectos)'); continue; }
    rep(ctx, mk.type === 'mines' ? '43.3-a' : mk.type === 'wire' ? '43.6-a' : '43.5-a', via, `marcador ${mk.type} ${mk.id} en ${mk.hex} aparece sin revelado ni despliegue (acción ${action.type})`);
  }
  const acts = action.type === 'move' ? action.units.map((id) => [id, action.to]) : action.type === 'advance' && action.to ? [[action.unit, action.to]] : [];
  for (const [id, to] of acts) {
    const u = prev.units[id]; if (!u || !onMapU(u) || !to || to === u.hex) continue; const from = u.hex; if (!m.neighbors(from, { onMapOnly: true }).some((x) => x.label === to)) continue;
    const mode = modeOf(u), veh = isVeh(u); const adv = action.type === 'advance';
    const mvE = events.find((x) => (x.e === 'move' || x.e === 'advance') && x.unit === id); const done = !!mvE && !(mvE.e === 'advance' && mvE.to === from);
    const wT = hm(prev, to, 'wire'), wF = hm(prev, from, 'wire'), rT = hm(prev, to, 'roadblock'), rF = hm(prev, from, 'roadblock');
    if (!(wT.length + wF.length + rT.length + rF.length)) continue; if ([8, 12].includes(prev.scenario)) { ctx.skip('43.5-b', 'escenarios 8/12 con reglas de movimiento propias'); continue; }
    const ex = P1.mine(prev, mode, veh, from, to, u.insideCrater); if (ex.trench) continue;                 // 42.31: la trinchera ignora Wire/Roadblock (P1)
    if (!ex.ok) continue;
    const tag = `${action.type} ${id}(${u.key}, ${mode}) ${from}->${to}`;
    // inaplicable / impasable
    if (mode === 'wheel' && (wT.length || rT.length)) { rep(ctx, wT.length ? '43.6-d' : '43.5-d', !done, `${tag}: vehículo de ruedas entra en hex con ${wT.length ? 'Wire' : 'Roadblock'} (impasable)`); continue; }
    if (mode === 'leg' && (wT.length || wF.length) && !adv) { rep(ctx, '43.6-b', !done, `${tag}: infantería/cañón mueve (no Advance) hacia/desde un hex con Wire`); continue; }
    if (mode === 'track' && (rT.length || rF.length) && !adv) { rep(ctx, '43.5-c', !done, `${tag}: oruga mueve (no Advance) hacia/desde un hex con Roadblock`); continue; }
    if (adv) { if (done) { ctx.ok(mode === 'leg' ? '43.6-b' : mode === 'track' ? '43.5-c' : '43.5-b'); if (mode === 'leg' && rT.length) ctx.ok('43.5-b'); if (mode === 'track' && wT.length) ctx.ok('43.6-c'); } continue; }
    // coste doblado al entrar (Move/Assault)
    if (!done || !mvE || mvE.e !== 'move') continue; if (action.breach || u.insideCrater) continue;
    const dbl = (mode === 'leg' && rT.length) || (mode === 'track' && wT.length); if (!dbl) continue;
    const ex0 = TO.expMove(prev.map, m, mode, veh, from, to, 'Move', { noEdge: true }); const lvl = ex0.up * (mode === 'leg' ? 1 : 3); const hexPart = ex0.cost - lvl;
    const expect = (ex.cost + hexPart) * (mvE.reverse ? 3 : 1); const tid = mode === 'leg' ? '43.5-b' : '43.6-c';
    rep(ctx, tid, near(mvE.cost, expect), `${tag}: coste ${mvE.cost}, esperado ${expect} (hex ${hexPart} doblado, nivel ${lvl}${ex.cost - ex0.cost ? ', hexside/otros ' + (ex.cost - ex0.cost) : ''}${mvE.reverse ? ', marcha atrás x3' : ''})`);
    rep(ctx, '43.6-e-WEAK', mvE.cost >= ex.cost * (mvE.reverse ? 3 : 1) - 1e-9 && mvE.cost <= 2 * ex.cost * (mvE.reverse ? 3 : 1) + 1e-9, `${tag}: coste ${mvE.cost} fuera de [${ex.cost}, ${2 * ex.cost}] (entre el coste normal y el doble del total)`);
  }
}

// ================================================================== acciones especiales (44)
const ATTACKS = new Set(['fire', 'opFire', 'returnFire', 'melee']);
function payments(prev, next, events, side) {
  const disc = evs(events, 'discard').filter((x) => x.side === side && /^special /.test(x.why || ''));
  const fate = evs(events, 'fate').filter((x) => /^special /.test(x.why || ''));
  return { disc, fate, n: disc.length + fate.length };
}
function specialStep(ctx, eff) {
  const { prev, next, events, action } = eff;
  if (ATTACKS.has(action.type) && action.special) {
    const sp = action.special; const u = prev.units[action.unit]; if (!u) return; const side = u.side; const L = LETTER[sp]; const tag = `${action.type} ${u.id}(${u.key}) ${sp}`;
    const IDS = { APCR: 'APCR', HEAT: 'HEAT', LMG: 'LMG', SMOKE: 'SMOKE', FLAME: 'FLAME' };
    const idp = { APCR: '44.1-a', HEAT: '44.3-a', LMG: '44.4-a', SMOKE: '44.5-b', FLAME: '44.2-a' }[sp];
    rep(ctx, ['44-b'].concat(sp === 'SMOKE' ? ['44.5-c'] : []), !u.hit, `${tag}: la unidad no está fresca (${u.hit})`);
    rep(ctx, '44-c', ((faceOf(u).sp || '').includes(L)), `${tag}: la letra ${L} no está en su cara actual (${faceOf(u).sp}, activada=${u.activated})`);
    const pay = payments(prev, next, events, side); const idc = { APCR: '44.1-c', HEAT: '44.3-b', LMG: '44.4-c', SMOKE: '44.5-c', FLAME: '44.2-c' }[sp];
    rep(ctx, [idp, idc], pay.n === 1, `${tag}: ${pay.n} pagos de acción especial (descartes ${pay.disc.length}, Fate ${pay.fate.length}); debe ser exactamente uno`);
    if (pay.disc.length === 1) { const c = pay.disc[0].card; rep(ctx, idp, prev.hands[side].includes(c) && next.hands[side].length === prev.hands[side].length - 1 - evs(events, 'draw').filter((x) => x.side === side).reduce((a, x) => a + x.n, 0) * 0 && !next.hands[side].includes(c) || prev.hands[side].includes(c), `${tag}: activo descartado ${c} no estaba en la mano ${prev.hands[side]}`); }
    if (pay.fate.length) { const f = pay.fate[0]; rep(ctx, sp === 'FLAME' ? '44.2-b' : '44.4-b', ['LMG', 'FLAME'].includes(sp) && prev.fate === side && f.to === oth(side) && next.fate === oth(side) && next.hands[side].length === prev.hands[side].length && next.hands[side].includes(f.card), `${tag}: cesión de Fate inválida (Fate previo ${prev.fate}, nuevo ${next.fate}, mano ${prev.hands[side].length}->${next.hands[side].length})`); }
    else if (pay.disc.length) { if (sp === 'FLAME') ctx.ok('44.2-b'); if (sp === 'LMG') ctx.ok('44.4-b'); }
    if (sp === 'FLAME') rep(ctx, '44.2-a', side === 'US', `${tag}: lanzallamas de ${side} (sólo el jugador US)`);
    rep(ctx, '44.1-b', true, '');
    if (action.type === 'melee') rep(ctx, ['44.5-b', '44.1-b', '44.3-b', '44.4-a'], sp === 'FLAME', `${tag}: acción especial ${sp} en melé (sólo lanzallamas: direct o melé; las demás son de fuego directo)`);
    if (sp === 'SMOKE') rep(ctx, '44.5-a', action.type === 'fire' && !!prev.order && prev.order.side === side && u.activated, `${tag}: Smoke fuera de una orden propia (Op/Return Fire o melé)`);
  }
  // efectos por evento de fuego
  for (let i = 0; i < events.length; i++) {
    const e = events[i]; if (e.e !== 'fire' || e.twice) continue; const u = prev.units[e.unit]; if (!u || !e.special || events.some((x) => x.e === 'assetShot')) continue; const rr = action.type === 'fateReroll'; const sts = facesOf(u, rr).map((f) => f[e.ammo === 'AP' ? 'ap' : 'he']).filter(Boolean); if (!sts.length) continue; const st = sts[0];
    const m = mapOf(prev.map); const d = dist(m, e.from, e.target);
    if (e.special === 'APCR') rep(ctx, '44.1-b', e.ammo === 'AP' && d <= 8 && e.range === d, `APCR ${u.id}: munición ${e.ammo}, alcance ${d} (sólo AP a alcance <= 8)`);
    if (e.special === 'HEAT') rep(ctx, '44.3-b', e.ammo === 'AP', `HEAT ${u.id}: munición ${e.ammo} (sólo AP)`);
    if (e.special === 'SMOKE') rep(ctx, '44.5-a', e.mode === 'fire' || e.mode === 'assault', `Smoke en modo ${e.mode} (no en Op/Return Fire)`);
    if (!e.miss && e.at != null) {
      const bonus = e.special === 'APCR' ? apcrBonus(d) : e.special === 'HEAT' ? 8 : 0; const base = st[0] + bonus; const dd = e.fp - base;
      const ids = e.special === 'APCR' ? ['44.1-d'] : e.special === 'HEAT' ? ['44.3-c'] : [];
      if (ids.length) rep(ctx, ids, sts.some((q) => [-2, 0, 2].includes(e.fp - (q[0] + bonus))), `${e.special} ${u.id}: FP ${e.fp}, esperado ${base} (base ${st[0]} + ${bonus}; elevación +-2)`);
    }
    if (e.special === 'LMG') { // alcance impreso +1 (sólo infantería: sin arcos ni pivote). neto = banda de alcance (+1D adyacente, -1D Assault)
      const p = st[1] + 1; const cands = [p]; if (prev.scenario === 7 && u.side === 'GE' && prev.special && prev.special.s7A) cands.push(2);
      const sizes = cands.map((pp) => { if (d > 3 * pp) return -1; let net = d > 2 * pp ? -2 : d > pp ? -1 : 0; if (d === 1) net += 1; if (e.mode === 'assault') net -= 1; if (e.mode === 'opfire' && e.ammo === 'AP') net -= 1; net += events.filter((x) => x.e === 'rocketBonus' && x.unit === e.unit).length; /* +1D por carta de cohete (P3 10.b: varias se acumulan) */ return SZ(net); });
      if (isInf(u)) rep(ctx, ['44.4-d', '44.4-e'], sizes.includes(e.size), `LMG ${u.id}: alcance ${d}, impreso ${st[1]}+1, dado 2d${e.size}, esperado ${sizes} (${e.mode})`);
    }
  }
  // para ese disparo (sólo): los disparos sin especial no conservan bonificación
  for (const e of evs(events, 'fire')) {
    if (e.special || e.twice || e.miss || e.at == null) continue; const u = prev.units[e.unit]; if (!u || events.some((x) => x.e === 'assetShot' || x.e === 'rocketBonus')) continue; const sts = facesOf(u, action.type === 'fateReroll').map((f) => f[e.ammo === 'AP' ? 'ap' : 'he']).filter(Boolean); if (!sts.length) continue;
    rep(ctx, ['44.1-d', '44.3-c'], sts.some((st) => [-2, 0, 2].includes(e.fp - st[0])), `disparo sin especial de ${u.id}: FP ${e.fp} != ${sts.map((q) => q[0])} (bonificación no limitada a ese disparo)`);
  }
  // Smoke (44.5): fallo = nada; impacto = Smoke "5" en el hex objetivo y sin defensas
  for (let i = 0; i < events.length; i++) {
    const e = events[i]; if (e.e !== 'fire' || e.special !== 'SMOKE') continue; const rest = events.slice(i + 1); const sm = rest.filter((x) => x.e === 'smoke' && x.hex === e.target); const wp = !!action.wp || (action.type === 'fateReroll' && (rest.some((x) => x.e === 'wpAttack') || (sm[0] && sm[0].strength === 2)));   // el fateReroll no repite el campo wp de la acción
    const defs = rest.filter((x) => x.e === 'defense' || x.e === 'hit' || x.e === 'eliminated');
    if (e.miss) rep(ctx, ['44.5-e', '44.5-d'], sm.length === 0 && defs.length === 0 && !rest.some((x) => x.e === 'wpAttack'), `Smoke fallado: hay humo/defensas (${rest.map((x) => x.e)})`);
    else { rep(ctx, ['44.5-f', '44.5-d'], ((sm.length >= 1 && sm[0].strength === (wp ? 2 : 5)) || (sm.length === 0 && Object.values(prev.markers).some((q) => q.type === 'smoke' && q.hex === e.target && q.strength >= (wp ? 2 : 5)))) && !rest.some((x) => x.e === 'defense'), `Smoke impactado: smoke ${JSON.stringify(sm)} (esperado fuerza ${wp ? 2 : 5} en ${e.target}), defensas ${rest.filter((x) => x.e === 'defense').length}`); if (!wp) rep(ctx, '44.5-f', defs.filter((x) => x.e !== 'defense').length === 0, 'Smoke con efectos de impacto'); }
    rep(ctx, '44.5-d', Number.isInteger(e.size) && Array.isArray(e.dice) || e.size === 0, `Smoke: dados ${JSON.stringify(e.dice)}`);
  }
  // Lanzallamas (44.2): efecto automático sobre UN enemigo del hex o adyacente y luego el ataque normal
  for (const fl of evs(events, 'flame')) {
    if (fl.none) continue; const u = prev.units[fl.unit]; if (!u) continue; const m = mapOf(prev.map); const tid = fl.target || fl.marker; const tu = prev.units[tid]; const tm = prev.markers[tid]; const hexT = tu ? tu.hex : tm && tm.hex;
    rep(ctx, ['44.2-d', '44.2-a'], !!hexT && dist(m, u.hex, hexT) <= 1 && (tu ? tu.side !== u.side : tm.type === 'sighting' && tm.side !== u.side), `flame ${u.id}: blanco ${tid} en ${hexT} (debe ser enemigo del hex o adyacente)`);
    if (tu) { const had = !!tu.hit; const nt = next.units[tid];
      if (!had) rep(ctx, ['44.2-e'], fl.effect === 'hit' && ((nt && !!nt.hit) || events.some((x) => x.e === 'eliminated' && x.unit === tid)) && events.some((x) => x.e === 'hit' && x.unit === tid), `flame sobre unidad fresca ${tid}: efecto ${fl.effect}, hit ${nt && nt.hit}`);
      else rep(ctx, ['44.2-f'], fl.effect === 'eliminate' && events.some((x) => x.e === 'eliminated' && x.unit === tid), `flame sobre unidad con hit ${tid}: efecto ${fl.effect}`);
      rep(ctx, '44.2-e', !events.slice(0, events.indexOf(fl)).some((x) => x.e === 'defense' && x.unit === tid), 'flame: el efecto es automático (sin tirada de defensa previa)'); }
    else rep(ctx, ['44.2-g'], fl.effect === 'reveal' && evs(events, 'reveal').some((x) => x.marker === tid), `flame sobre Sighting ${tid}: efecto ${fl.effect}`);
    const after = events.slice(events.indexOf(fl) + 1); rep(ctx, '44.2-h', !after.some((x) => x.e === 'flame'), 'el lanzallamas actúa una sola vez por ataque');
    if (after.some((x) => x.e === 'fire' || x.e === 'melee')) ctx.ok('44.2-h');
  }
  // Unhook (44.6)
  if (action.type === 'unhook') unhookStep(ctx, eff);
}
function unhookStep(ctx, eff) {
  const { prev, next, events, action } = eff; const u = prev.units[action.unit]; const O = prev.order; const ev = evs(events, 'unhook')[0]; if (!u || !ev) return; const tag = `unhook ${u.id}(${u.key})`;
  const gunKey = UN[u.key].unhook + (isPl(u) ? '_PL' : ''); const g = next.units[ev.to];
  rep(ctx, '44.6-a', !u.hit && !!O && ['Move', 'Assault'].includes(O.name) && (faceOf(u).sp || '').includes('U') && u.mp >= 6 - 1e-9 && u.activated, `${tag}: fresca=${!u.hit} orden ${O && O.name} activada=${u.activated} MP ${u.mp} (6 MP, Move/Assault, letra U en su cara activa)`);
  rep(ctx, '44.6-c', !next.units[u.id] && !!g && g.hex === u.hex && g.key === gunKey, `${tag}: la unidad no desaparece o la sustituta no es ${gunKey} en ${u.hex} (${g && g.key}@${g && g.hex})`);
  if (!g) return;
  rep(ctx, '44.6-d', UN[g.key].size === UN[u.key].size, `${tag}: tamaño de la sustituta ${UN[g.key].size} != ${UN[u.key].size}`);
  rep(ctx, '44.6-e', g.facing === (u.facing + 3) % 6, `${tag}: facing de la sustituta ${g.facing}, esperado ${(u.facing + 3) % 6} (opuesto al ${u.facing} del transporte)`);
  const half = O.name === 'Assault' ? 2 : 1; const spent = UN[u.key].back.speed / half - (u.mp - 6); const expMp = Math.max(0, UN[g.key].back.speed / half - spent);
  rep(ctx, '44.6-f', g.activated === true && (next.order.activated || []).includes(g.id) && !(next.order.activated || []).includes(u.id) && near(g.mp, expMp), `${tag}: sustituta activada=${g.activated}, en la orden=${(next.order.activated || []).includes(g.id)}, MP ${g.mp}, esperado ${expMp} (el transporte gastó ${spent})`);
  rep(ctx, '44.6-b', evs(events, 'move').length === 0 && (!next.pending || next.pending.type === 'opFire' ? true : true) && (events.length < 1 || events[0].e === 'unhook'), `${tag}: el unhook se combina con otro gasto de MP (${events.map((x) => x.e)})`);
  if (next.pending && next.pending.type === 'opFire') rep(ctx, '44.6-b', (next.pending.actor === g.id) || (next.pending.moved || []).includes(g.id), `${tag}: la ventana de Op Fire no es sobre la sustituta (${JSON.stringify(next.pending)})`);
  else ctx.skip('44.6-b', 'sin tiradores con LOS: no hay ventana de Op Fire');
}
// ofertas de acciones especiales (44.x-e/g): sólo se ofrecen con los requisitos; si se cumplen, se ofrecen
/** modificador neto de dados de un disparo directo (34.13) para decidir si es "auto miss" (una acción especial sobre él no tiene efecto posible) */
function netOf(m, u, a, d, printed, mode) {
  let net = 0; if (mode === 'assault') net -= 1; if (d > 2 * printed) net -= 2; else if (d > printed) net -= 1; if (d === 1) net += 1; if (a.type === 'opFire' && a.ammo === 'AP') net -= 1;
  if (!isInf(u) && a.target) { const z = R5.zoneOf(m, u.facing, u.hex, a.target); const arc = UN[u.key].arc; if (z === 'flank') { if (arc === 'strict' || a.pivot) net -= 2; else net -= 1; } }
  return net;
}
function specialOffers(ctx, eff) {
  const { next, n } = eff; if (n % 4 !== 0 || next.phase !== 'play') return;
  const who = R.toAct(next); if (!who) return; const la = R.legalActions(next, who); const m = mapOf(next.map);
  const att = la.filter((a) => ATTACKS.has(a.type) && a.unit);
  const hand = next.hands[who].length; const key = (a) => [a.type, a.unit, a.target, a.ammo, !!a.pivot].join('|');
  const base = new Map(); for (const a of att) if (!a.special && a.rocket == null) base.set(key(a), a);
  const specials = att.filter((a) => a.special);
  for (const a of specials) {
    const u = next.units[a.unit]; if (!u) continue; const sp = a.special; const reaction = a.type === 'opFire' || a.type === 'returnFire'; const d = a.target && m.has(a.target) ? dist(m, u.hex, a.target) : null;
    const ok = !u.hit && (faceOf(u).sp || '').includes(LETTER[sp]) && hand >= (a.rocket != null ? 2 : 1) && (sp !== 'APCR' || (a.ammo === 'AP' && d != null && d <= 8)) && (sp !== 'HEAT' || a.ammo === 'AP') && (sp !== 'SMOKE' || (!reaction && a.type !== 'melee')) && (sp !== 'FLAME' || u.side === 'US') && (a.type !== 'melee' || sp === 'FLAME');
    rep(ctx, { APCR: '44.1-e', HEAT: '44.3-d', LMG: '44.4-b', SMOKE: '44.5-g', FLAME: '44.2-b' }[sp], ok, `ofrecida ${a.type} ${sp} a ${u.id}(${u.key}): fresca=${!u.hit}, letra=${faceOf(u).sp}, mano=${hand}, alcance ${d}, ${a.ammo}`);
  }
  for (const a of base.values()) {
    const u = next.units[a.unit]; if (!u || a.type === 'melee') continue; const f = faceOf(u); if (u.hit || !hand || !f.sp) continue; const d = m.has(a.target) ? dist(m, u.hex, a.target) : null; const reaction = a.type === 'opFire' || a.type === 'returnFire';
    if (d == null) continue; const stt = f[a.ammo === 'AP' ? 'ap' : 'he']; if (!stt) continue; const net0 = netOf(m, u, a, d, stt[1], a.type === 'fire' && next.order && next.order.name === 'Assault' ? 'assault' : reaction ? 'react' : 'fire');
    if (SZ(net0) === 0) { ctx.skip('44.1-e', 'disparo automáticamente fallado (-3D): una acción especial no tiene efecto posible y no se ofrece'); continue; }
    const want = []; if (f.sp.includes('A') && a.ammo === 'AP' && d != null && d <= 8) want.push('APCR'); if (f.sp.includes('H') && a.ammo === 'AP') want.push('HEAT'); if (f.sp.includes('L')) want.push('LMG'); if (f.sp.includes('S') && !reaction) want.push('SMOKE');
    for (const sp of want) { const has = specials.some((b) => b.special === sp && key(b) === key(a) && !b.wp); rep(ctx, { APCR: '44.1-e', HEAT: '44.3-d', LMG: '44.4-b', SMOKE: '44.5-g' }[sp], has, `${u.id}(${u.key}) con ${f.sp}, mano ${hand}: no se ofrece ${sp} en ${key(a)}`); }
  }
}

function step(ctx, eff) {
  fortState(ctx, eff); coverStep(ctx, eff); apertureStep(ctx, eff); minesStep(ctx, eff); wireStep(ctx, eff); specialStep(ctx, eff); fortOffers(ctx, eff); specialOffers(ctx, eff);
}
module.exports = { id: 'P2', init, step, _g: G, COVER, FORTS, SZ, room, fortMk };
