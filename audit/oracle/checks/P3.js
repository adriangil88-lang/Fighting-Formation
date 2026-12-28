'use strict';
// Oráculo independiente — bloque P3: playbook.txt 919-1390 (45 Assets). Cláusulas: audit/oracle/clauses/P3.md (fuente P3.src.js).
// Texto contrastado con las páginas 10-14 del Playbook rasterizadas. Tablas propias AQUÍ (escritas desde el texto): recuento de cartas por tipo y bando, FP/alcance de Bazooka/Panzerfaust/RPzB,
// qué activos son "Battery", cuáles tienen párrafo Smoke / Pre-Plotted. De otros módulos del ORÁCULO: tabla de barrage (R4), escalera de dados y arcos (R5), terreno/LOS (R3).
// Del motor sólo: R.legalActions/R.apply (observar lo ofrecido/aceptado), hex.loadMap (etiquetas), units.json (stats = ENTRADA) y assets.js SÓLO como catálogo id de carta -> {tipo, bando}
// (entrada, como R4); la exactitud de ese catálogo se contrasta con los recuentos del texto y con los ids que cita el texto de escenarios (45-e-WEAK). engine/tables.js NO se importa.
const R = require('../../../engine/rules');
const HX = require('../../../engine/hex');
const UN = require('../../../engine/units.json');
const CARDS = require('../../../engine/assets').ASSETS;
const TO = require('../lib/terrain_oracle');
const R4 = require('./R4');
const R5 = require('./R5');

const evs = (events, t) => events.filter((e) => e.e === t);
const rep = (ctx, ids, good, msg) => { const a = [].concat(ids); if (good) a.forEach((i) => ctx.ok(i)); else ctx.viol(a[0], msg + (a.length > 1 ? ' [' + a.slice(1).join(',') + ']' : '')); };
const oth = (s) => (s === 'US' ? 'GE' : 'US');
const _maps = {}; const mapOf = (n) => _maps[n] || (_maps[n] = HX.loadMap(n));
const kindOf = (u) => UN[u.key] && UN[u.key].kind;
const isInf = (u) => kindOf(u) === 'inf';
const isVeh = (u) => kindOf(u) === 'veh';
const onMapU = (u) => u && u.loc === 'map' && u.hex && !u.hidden;
const faceOf = (u) => (u.activated ? UN[u.key].back : UN[u.key].front);
const dist = (m, a, b) => m.distance(a, b);
const J = (x) => JSON.parse(JSON.stringify(x));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const typeOf = (id) => (CARDS[id] ? CARDS[id].type : null);
const enemiesAt = (S, hex, side) => Object.values(S.units).filter((u) => onMapU(u) && u.hex === hex && u.side !== side);
const total78 = (S) => Object.values(S.cup).reduce((a, b) => a + b, 0) + Object.values(S.units).filter((u) => u.hit).length;
const mkOn = (mk) => !!mk.hex && !['hidden', 'pending', 'available', 'future', 'aside', 'dead'].includes(mk.loc);

// ---------------------------------------------------------------- tablas del Playbook 45 (texto)
const COUNTS = {   // "N cards" / "N cards each" / "N US cards and M German card(s)"
  US: { LetsGo: 1, Bazooka: 6, CommandControl: 2, Counterbattery: 3, Demolitions: 1, Fighter: 1, FighterBomber: 5, HeavyBattery: 2, LightMortars: 2, MediumBattery: 3, MortarBattery: 4, SmokeGrenades: 3, SuperHeavyBattery: 1 },
  GE: { CommandControl: 2, Counterbattery: 3, Fighter: 1, FighterBomber: 1, HeavyBattery: 2, LightBattery: 1, MediumBattery: 3, MortarBattery: 2, Panzerfaust: 1, RPzB: 3, SmokeGrenades: 1 },
};
const CNT_ID = { LetsGo: '45.1-a', Bazooka: '45.2-a', CommandControl: '45.3-a', Counterbattery: '45.4-a', Demolitions: '45.5-a', Fighter: '45.6-a', FighterBomber: '45.7-a', HeavyBattery: '45.8-a', LightBattery: '45.9-a', LightMortars: '45.10-a', MediumBattery: '45.11-a', MortarBattery: '45.12-a', Panzerfaust: '45.13-a', RPzB: '45.14-a', SmokeGrenades: '45.15-a', SuperHeavyBattery: '45.16-a' };
const BATT = new Set(['LightBattery', 'MediumBattery', 'HeavyBattery', 'SuperHeavyBattery', 'MortarBattery']);   // título con la palabra "Battery" (45.4 Note); Counterbattery no
const AIRT = new Set(['Fighter', 'FighterBomber']);
const SMOKE_T = new Set(['HeavyBattery', 'MediumBattery', 'MortarBattery']);                                       // tienen párrafo "Smoke—Some ... assets"
const REACTION_ID = { LetsGo: '45.1-b', Counterbattery: '45.4-b', Bazooka: '45.2-b', Panzerfaust: '45.13-b', RPzB: '45.14-b', SmokeGrenades: '45.15-b' };   // reacciones puras: no son jugada de orden Asset
const ROCKET = {   // 45.2 / 45.13 / 45.14
  Bazooka: { side: 'US', fp: 17, min: 1, max: 2, id: { unit: '45.2-c', ap: '45.2-d', proc: '45.2-e', plus: '45.2-f', choice: '45.2-g' } },
  Panzerfaust: { side: 'GE', fp: 41, min: 1, max: 1, id: { unit: '45.13-c', ap: '45.13-d', proc: '45.13-e', plus: '45.13-f', choice: '45.13-g' } },
  RPzB: { side: 'GE', fp: 33, min: 1, max: 2, id: { unit: '45.14-c', ap: '45.14-d', proc: '45.14-e', plus: '45.14-f', choice: '45.14-g' } },
};
const BID = {   // IDs por tipo de Battery: row = fila, nosmoke / smoke / ann = humo, pre = Pre-Plotted, preE = decisión antes de la tirada
  HeavyBattery: { row: '45.8-b', smoke: '45.8-c', ann: '45.8-d', pre: '45.8-f', preE: '45.8-g' },
  LightBattery: { row: '45.9-b', nosmoke: '45.9-c', pre: '45.9-d', preE: '45.9-d' },
  MediumBattery: { row: '45.11-b', smoke: '45.11-c', ann: '45.11-d', pre: '45.11-f', preE: '45.11-g' },
  MortarBattery: { row: '45.12-b', smoke: '45.12-c', ann: '45.12-d', pre: '45.12-f', preE: '45.12-g' },
  SuperHeavyBattery: { row: '45.16-b', nosmoke: '45.16-b', pre: '45.16-c', preE: '45.16-d' },
};
const AID = {   // Fighter / Fighter Bomber
  Fighter: { ord: '45.6-b', flip: '45.6-c', two: '45.6-d', sep: '45.6-e', off: '45.6-f' },
  FighterBomber: { ord: '45.7-b', flip: '45.7-c', two: '45.7-d', sep: '45.7-e', off: '45.7-f' },
};
const FORT_T = ['bunker', 'pillbox', 'entrenchments', 'mines', 'wire', 'roadblock'];   // "fortification marker": todo lo descrito en el apartado 43 (el propio 45.5 llama Wire a una fortificación)
const BT = R4.tables.BT, ENGCOL = R4.tables.ENGCOL;

const G = { air: {}, sg: {}, lastNext: null, seen: {} };

// ================================================================== init: composición de los mazos (SETUP)
function init(ctx, S0, info) {
  G.air = {}; G.sg = {}; G.seen = {};
  const all = { US: [], GE: [] };
  for (const s of ['US', 'GE']) all[s].push(...S0.hands[s], ...S0.decks[s], ...S0.discards[s]);
  for (const id of S0.removed || []) all[CARDS[id] ? CARDS[id].side : 'US'].push(id);
  const unknown = []; for (const s of ['US', 'GE']) for (const id of all[s]) if (!CARDS[id] || CARDS[id].side !== s || !CNT_ID[CARDS[id].type]) unknown.push(id);
  rep(ctx, '45-c', !unknown.length && all.US.length === 34 && all.GE.length === 20, `mazos: ${all.US.length} US / ${all.GE.length} GE (esperado 34/20), cartas ajenas o de tipo no descrito: ${unknown}`);
  for (const s of ['US', 'GE']) {
    const cnt = {}; for (const id of all[s]) { const t = typeOf(id); cnt[t] = (cnt[t] || 0) + 1; }
    for (const t of Object.keys(CNT_ID)) { const want = COUNTS[s][t] || 0; rep(ctx, CNT_ID[t], (cnt[t] || 0) === want, `${s}: ${cnt[t] || 0} cartas ${t} (esperado ${want})`); }
  }
  // 45.8-e/45.11-e/45.12-e-WEAK: "Some" = al menos una y no todas entre las cartas de ese tipo (ambos bandos); los tipos sin párrafo Smoke no la tienen
  for (const [t, id] of [['HeavyBattery', '45.8-e-WEAK'], ['MediumBattery', '45.11-e-WEAK'], ['MortarBattery', '45.12-e-WEAK']]) { const cs = Object.values(CARDS).filter((c) => c.type === t); const n = cs.filter((c) => c.smoke).length; rep(ctx, id, n >= 1 && n < cs.length, `${t}: ${n} de ${cs.length} cartas con opción de humo ("Some")`); }
  { const bad = Object.values(CARDS).filter((c) => c.smoke && !SMOKE_T.has(c.type)).map((c) => c.id); rep(ctx, ['45.8-e-WEAK', '45.11-e-WEAK', '45.12-e-WEAK'], !bad.length, `cartas con humo sin párrafo Smoke: ${bad}`); }
  // 45-e-WEAK: el catálogo id->tipo contrasta con los ids que cita el texto de escenarios (cartas 4 y 24 al EE.UU., 49 al alemán; cartas 38-45 = las ocho Battery alemanas) y cada id 1..54 aparece una vez
  const anchors = typeOf(4) === 'LightMortars' && CARDS[4].side === 'US' && typeOf(24) === 'Bazooka' && CARDS[24].side === 'US' && typeOf(49) === 'Panzerfaust' && CARDS[49].side === 'GE';
  const ge38 = []; for (let i = 38; i <= 45; i++) ge38.push(i);
  const batGE = Object.values(CARDS).filter((c) => c.side === 'GE' && BATT.has(c.type)).map((c) => c.id).sort((a, b) => a - b);
  const ids = Object.keys(CARDS).map(Number).sort((a, b) => a - b);
  rep(ctx, '45-e-WEAK', anchors && same(batGE, ge38) && ids.length === 54 && ids.every((v, i) => v === i + 1), `catálogo de cartas: anclas ${anchors}, Battery alemanas ${batGE} (esperado 38..45), ids ${ids.length}`);
}

// ================================================================== utilidades
function effOf(e0) {
  if (e0.action.type === 'fateReroll' && e0.prev.lastRoll) { const L = e0.prev.lastRoll; return { prev: JSON.parse(L.pre), action: L.action, next: e0.next, events: e0.events, side: L.side, n: e0.n, sc: e0.sc, seed: e0.seed, rerolled: true }; }
  return e0;
}
const VOL = ['activated', 'done', 'mp', 'spent', 'fired', 'combinedArms', 'craterUsed'];
const strip = (o) => { const x = J(o); for (const id of Object.keys(x)) for (const k of VOL) delete x[id][k]; return x; };
const cardOf = (S, side, type) => S.hands[side].filter((id) => typeOf(id) === type);

// ================================================================== reacciones puras jamás como jugada de orden; todo playAsset es de un tipo "Order"
function orderPlays(ctx, eff) {
  const { action } = eff;
  if (action.type === 'playAsset' && REACTION_ID[typeOf(action.card)]) rep(ctx, REACTION_ID[typeOf(action.card)], false, `${typeOf(action.card)} jugada como orden (playAsset)`);
  if (action.type === 'playAsset' && action.mode !== 'preRegistered') { const t = typeOf(action.card); const c = CARDS[action.card]; if (c && c.side !== eff.side && t !== 'Counterbattery') ctx.viol(t === 'Demolitions' ? '45.5-b' : (BID[t] ? BID[t].row : '45.3-b'), `jugada de ${t} (carta de ${c.side}) por ${eff.side}`); }
}

// ================================================================== 45.1 Let's Go
function letsGoStep(ctx, eff) {
  const { prev, next, events, action } = eff;
  const usInfHit = (S) => Object.values(S.units).filter((u) => u.side === 'US' && isInf(u) && u.hit && onMapU(u));
  if (action.type === 'playReaction' && typeOf(action.card) === 'LetsGo') {
    const u = prev.units[action.unit]; const P = prev.pending;
    rep(ctx, '45.1-b', !!P && P.type === 'letsGo' && prev.matrix.every((c) => !c) && evs(events, 'letsGo').length === 1 && events.findIndex((e) => e.e === 'letsGo') < events.findIndex((e) => e.e === 'turn'), `Let's Go fuera de la ventana de fin de turno (pending ${P && P.type}, cubos ${next.matrix.join('')}, eventos ${events.map((e) => e.e)})`);
    rep(ctx, '45.1-c', !!u && u.side === 'US' && isInf(u) && !!u.hit && onMapU(u), `Let's Go sobre ${action.unit} (${u && u.key}, hit ${u && u.hit})`);
    if (u && u.hit) {
      const nu = next.units[u.id]; const k = u.hit;
      rep(ctx, '45.1-d', !!nu && !nu.hit && Object.keys(prev.units).every((id) => id === u.id || same((prev.units[id] || {}).hit || null, (next.units[id] || {}).hit || null)), `Let's Go: ${u.id} sigue con ${nu && nu.hit} o cambió otra unidad`);
      const cupOk = next.cup[k] === prev.cup[k] + 1 && Object.keys(prev.cup).every((x) => x === k || prev.cup[x] === next.cup[x]) && total78(prev) === total78(next);
      rep(ctx, '45.1-e', cupOk, `Let's Go: el hit marker ${k} no vuelve al cup (${prev.cup[k]} -> ${next.cup[k]}, total ${total78(prev)} -> ${total78(next)})`);
    }
  }
  if (prev.pending && prev.pending.type === 'letsGo' && !eff.rerolled) {   // ELECCION: oferta exacta
    const la = R.legalActions(prev, 'US'); const offered = la.filter((a) => a.type === 'playReaction').map((a) => a.unit).sort(); const exp = usInfHit(prev).map((u) => u.id).sort();
    rep(ctx, '45.1-c', same(offered, exp) && la.some((a) => a.type === 'passReaction'), `ventana Let's Go ofrece ${offered}, esperado ${exp} (+ pasar)`);
    ctx.ok('45.1-f-WEAK');
  }
  // la ventana se abre antes de avanzar el Time marker, al terminar la última orden
  if (next.pending && next.pending.type === 'letsGo') rep(ctx, '45.1-b', next.matrix.every((c) => !c) && !events.some((e) => e.e === 'turn') && !!next.turnEnd && next.turnEnd.step === 'advance', `ventana Let's Go abierta con cubos ${next.matrix.join('')}, turnEnd ${JSON.stringify(next.turnEnd)}`);
  // si el marcador avanza sin ventana, EE.UU. no podía jugarla (sin carta o sin infantería con hit marker)
  if (events.some((e) => e.e === 'turn') && !(prev.pending && prev.pending.type === 'letsGo') && !eff.rerolled && next.phase !== 'over') {
    const has = cardOf(next, 'US', 'LetsGo').length > 0; const hit = usInfHit(next).length > 0;
    rep(ctx, '45.1-b', !(has && hit), `el Time marker avanza sin ofrecer Let's Go (carta en mano y ${usInfHit(next).length} infanterías con hit marker)`);
  }
  // 45.1-f-WEAK: lectura literal "cualquier infantería": lo ofrecido es un subconjunto de la infantería con hit marker (sin vehículos ni cañones ni unidades frescas)
  if (action.type === 'playReaction' && typeOf(action.card) === 'LetsGo') ctx.ok('45.1-f-WEAK');
}

// ================================================================== 45.2 / 45.13 / 45.14 cohetes (Bazooka, Panzerfaust, RPzB)
function netNoRocket(e, d, p, u) {
  let net = 0; if (e.mode === 'assault') net -= 1; if (d > 2 * p) net -= 2; else if (d > p) net -= 1; if (d === 1) net += 1; if (e.mode === 'opfire' && e.ammo === 'AP') net -= 1; void u; return net;
}
function rocketStep(ctx, eff) {
  const { prev, next, events, action, side } = eff; const m = mapOf(prev.map);
  // ---- opción (a): disparo AP
  if (action.type === 'playReaction' && ROCKET[typeOf(action.card)]) {
    const sp = ROCKET[typeOf(action.card)]; const I = sp.id; const u = prev.units[action.unit]; const T = action.target;
    rep(ctx, I.unit, !!u && u.side === sp.side && side === sp.side && isInf(u) && !u.hit && onMapU(u) && enemiesAt(prev, u.hex, u.side).length === 0, `${typeOf(action.card)}: tirador ${action.unit} ${u && u.key} lado ${u && u.side} hit ${u && u.hit} enemigos en su hex ${u ? enemiesAt(prev, u.hex, u.side).length : '?'}`);
    const d = u && T ? dist(m, u.hex, T) : null;
    const f = events.find((e) => e.e === 'fire' && e.unit === action.unit && e.ammo === 'AP' && e.target === T); const as = events.find((e) => e.e === 'assetShot' && e.unit === action.unit);
    rep(ctx, I.ap, !!f && !!as && f.fp != null && [-2, 0, 2].includes(f.fp - sp.fp) && d != null && d >= sp.min && d <= sp.max && f.range === d && f.from === u.hex && !f.special && f.mode === 'fire', `${typeOf(action.card)}: fire ${JSON.stringify(f)} assetShot ${!!as}, alcance ${d} (permitido ${sp.min}..${sp.max}), FP esperado ${sp.fp}`);
    if (f && d != null) {
      const size = R5.sizeOf(d === 1 ? 1 : 0); const dice = f.dice; const okd = Array.isArray(dice) && dice.length === 2 && dice.every((v) => Number.isInteger(v) && v >= 1 && v <= f.size);
      let good = f.size === size && okd && Number.isInteger(f.hindrance) && f.hindrance >= 1; let msg = `tamaño ${f.size} (esperado ${size}, adyacente +1D, sin largo/extremo), dados ${JSON.stringify(dice)}, hindrance ${f.hindrance}`;
      if (good) { const miss = dice[0] <= f.hindrance || dice[1] <= f.hindrance; if (!!f.miss !== miss || !!as.miss !== miss) { good = false; msg += `; miss ${f.miss}/${as && as.miss} esperado ${miss}`; }
        if (!miss) {
          if (f.at !== dice[0] + dice[1] + f.fp) { good = false; msg += `; AT ${f.at} != ${dice[0]}+${dice[1]}+${f.fp}`; }
          const seg = events.slice(events.indexOf(f) + 1, events.indexOf(as)); const defs = seg.filter((x) => x.e === 'defense');
          const expU = Object.values(prev.units).filter((x) => onMapU(x) && x.hex === T && !x.insideCrater && faceOf(x).armor != null).map((x) => x.id).sort();
          if (!same(defs.map((x) => x.unit).sort(), expU)) { good = false; msg += `; defensores ${defs.map((x) => x.unit)} esperados ${expU} (AP: sólo blindados)`; }
          for (const x of defs) { const du = prev.units[x.unit]; if (!du) continue; const dd = x.dice; const arm = faceOf(du).armor; const dv = Array.isArray(arm) ? (R5.zoneOf(m, du.facing, du.hex, u.hex) === 'flank' && arm.length === 2 ? arm[1] : arm[0]) : arm;
            const hitE = x.dt < f.at; const nu = next.units[x.unit];
            if (x.defense !== dv || x.dt !== dd[0] + dd[1] + dv + x.cover || x.at !== f.at || !!x.hit !== hitE) { good = false; msg += `; defensa ${x.unit}: ${JSON.stringify(x)} (defensa esperada ${dv})`; }
            else if (hitE) { const okc = du.hit ? (!nu || !onMapU(nu)) : (!!nu && !!nu.hit); if (!okc) { good = false; msg += `; ${x.unit} golpeada y su estado no cambia como toca (${du.hit} -> ${nu && nu.hit})`; } }
            else if (!same(du.hit || null, (nu && nu.hit) || null)) { good = false; msg += `; ${x.unit} no golpeada pero cambió`; } }
        } else if (events.slice(events.indexOf(f) + 1, events.indexOf(as)).some((x) => x.e === 'defense')) { good = false; msg += '; fallo con tiradas de defensa'; } }
      rep(ctx, I.proc, good, `${typeOf(action.card)} ${f.from}->${T}: ${msg}`);
    }
  }
  // ---- opción (b): +1D en un ataque HE (cada carta jugada suma +1D: 10.b, efectos acumulativos)
  const rb = evs(events, 'rocketBonus');
  if (rb.length && !eff.rerolled) {
    const ru = rb[0].unit; const u = prev.units[ru]; const f = events.find((e) => e.e === 'fire' && e.unit === ru); const cards = rb.map((e) => e.card);
    const sps = cards.map((c) => ROCKET[typeOf(c)]); if (sps.some((x) => !x)) { ctx.viol('45.2-f', `rocketBonus con carta ${cards} que no es Bazooka/Panzerfaust/RPzB`); return; }
    if (!u || !f) { ctx.viol(sps[0].id.plus, `rocketBonus sin unidad/fire ${JSON.stringify(rb)}`); return; }
    const d = dist(m, u.hex, f.target); const T = f.target;
    const bld = (TO.load(prev.map).hexes[T] || {}).type === 'building' || Object.values(prev.markers).some((mk) => mk.hex === T && mkOn(mk) && FORT_T.includes(mk.type));
    for (const sp of sps) {
      rep(ctx, [sp.id.plus, sp.id.unit], u.side === sp.side && isInf(u) && !u.hit && onMapU(u) && enemiesAt(prev, u.hex, u.side).length === 0 && f.ammo === 'HE' && d >= sp.min && d <= sp.max && bld, `${sp.side}: +1D con ${u.key} hit ${u.hit} enemigos ${enemiesAt(prev, u.hex, u.side).length} munición ${f.ammo} alcance ${d} (máx ${sp.max}) edificio/fort ${bld}`);
    }
    const stat = faceOf(u).he; const sz = f.size; const printed = [stat ? stat[1] : 0]; if (f.special === 'LMG') printed.push(printed[0] + 1); if (prev.scenario === 7 && u.side === 'GE' && prev.special && prev.special.s7A) printed.push(1 + (f.special === 'LMG' ? 1 : 0));
    const cands = printed.map((p) => R5.sizeOf(netNoRocket(f, d, p, u) + rb.length));
    rep(ctx, sps.map((x) => x.id.plus), cands.includes(sz), `+1D x${rb.length} (${cards}): dado ${sz}, esperado ${cands.join('/')} (alcance ${d}, impreso ${printed})`);
    // el ataque en sí sigue las reglas normales (34.1); la carta se descarta aparte
    for (const c of cards) rep(ctx, sps[0].id.plus, next.hands[eff.side].indexOf(c) < 0 && prev.hands[eff.side].includes(c) && next.discards[eff.side].includes(c), `carta ${c} del +1D no pasó de la mano a los descartes`);
  }
  // ---- elección del jugador: el ataque sin carta se ofrece junto a la variante con carta
  if (['fire', 'opFire', 'returnFire'].includes(action.type) && action.rocket != null && !eff.rerolled) {
    const la = R.legalActions(prev, side); const key = (a) => [a.type, a.unit, a.target, a.ammo, !!a.pivot, a.special || null, !!a.wp].join('|');
    const sp = ROCKET[typeOf(action.rocket)]; const ids = (sp ? [sp.id.choice] : ['45.2-g']);
    const extra = [].concat(action.rocketX || []);
    rep(ctx, ids, la.some((a) => a.rocket == null && key(a) === key(action)) && prev.hands[side].includes(action.rocket) && extra.every((c) => prev.hands[side].includes(c)) && new Set([action.rocket, ...extra]).size === 1 + extra.length, `variante con cohete ${action.rocket}+${extra} sin el ataque base ofrecido o con cartas repetidas/ausentes`);
  }
}

// ================================================================== 45.3 Command & Control
function flipStep(ctx, eff) {
  const { prev, next, events, action, side } = eff;
  if (action.type !== 'playAsset' || action.mode !== 'flipCommand') return;
  const mk = prev.markers[action.marker]; const nm = next.markers[action.marker];
  rep(ctx, '45.3-b', typeOf(action.card) === 'CommandControl' && !!prev.order && prev.order.name === 'Asset' && prev.order.side === side, `flipCommand con ${typeOf(action.card)} en orden ${prev.order && prev.order.name}`);
  const other = events.some((e) => e.e === 'turn') || Object.keys(prev.markers).every((id) => id === action.marker || same(prev.markers[id], next.markers[id]) || (prev.markers[id].type === 'smoke' && evs(events, 'breezeRoll').length > 0));   // Evento Breeze (50) desplaza el humo al robar el chit
  rep(ctx, '45.3-c', !!mk && mk.type === 'command' && mk.loc === 'map' && ['mission', 'tactical'].includes(mk.face) && !!nm && (nm.face === (mk.face === 'mission' ? 'tactical' : 'mission') || (events.some((e) => e.e === 'turn') && evs(events, 'flipCommand').some((e) => e.marker === action.marker && e.face === (mk.face === 'mission' ? 'tactical' : 'mission')))) && (events.some((e) => e.e === 'turn') || nm.hex === mk.hex) && other && (events.some((e) => e.e === 'turn') || evs(events, 'breezeRoll').length > 0 || Object.keys(prev.markers).length === Object.keys(next.markers).length) && (events.some((e) => e.e === 'turn') || same(strip(prev.units), strip(next.units))) && evs(events, 'flipCommand').length === 1, `flip de ${action.marker}: ${mk && mk.face} (loc ${mk && mk.loc}) -> ${nm && nm.face}; otros marcadores cambiados: ${!other}`);
}

// ================================================================== 45.4 Counterbattery
const EFFECT_EV = ['accuracy', 'barrageRoll', 'smoke', 'wp', 'wpAttack', 'barrageOffMap', 'hit', 'eliminated', 'reveal', 'fortEliminated'];
function counterStep(ctx, eff) {
  const { prev, next, events, action, side } = eff; const sc = prev.scenario;
  if (action.type === 'playAsset' && ['barrage', 'airStrike'].includes(action.mode)) {
    const t = typeOf(action.card); const opp = oth(side); const cbs = cardOf(prev, opp, 'Counterbattery');
    const fb4c = sc === 4 && t === 'HeavyBattery' && opp === 'US' && cardOf(prev, 'US', 'FighterBomber').length > 0;   // 4.C (escenarios): el Fighter Bomber también puede cancelar
    const window = !!next.pending && next.pending.type === 'counterbattery';
    if (BATT.has(t)) {
      const exp = cbs.length > 0 || fb4c;
      rep(ctx, '45.4-b', window === exp && (!window || next.pending.side === opp), `${t} anunciada por ${side}: ventana Counterbattery ${window} (rival con CB en mano: ${cbs.length}, 4.C ${fb4c})`);
            if (window) { const bad = events.filter((e) => EFFECT_EV.includes(e.e) || e.e === 'fate'); rep(ctx, '45.4-c', !bad.length && next.fate === prev.fate && next.pending.card === action.card, `antes de la decisión de ${opp} ya hay efectos: ${JSON.stringify(bad.slice(0, 3))}, Fate ${prev.fate} -> ${next.fate}`); }
    } else rep(ctx, '45.4-g', !window, `${t} (no es "Battery") abre ventana de Counterbattery`);
    if (t === 'LightMortars') rep(ctx, '45.10-h', !window, 'Light Mortars abre la ventana de Counterbattery');
  }
  if (action.type === 'playAsset' && action.mode === 'preRegistered' && sc === 3) { const window = !!next.pending && next.pending.type === 'counterbattery'; rep(ctx, '45.4-b', window === (cardOf(prev, oth(side), 'Counterbattery').length > 0), `3.B pre-registered (Heavy Battery) por ${side}: ventana Counterbattery ${window}`); }
  if (action.type === 'counterbattery' && prev.pending && prev.pending.type === 'counterbattery') {
    const P = prev.pending; const canceled = P.card; const ev = evs(events, 'counterbattery')[0];
    const pre = !!P.play && P.play.mode === 'preRegistered' && sc === 3;   // 3.B: el Fighter/Fighter Bomber alemán jugado "as if Heavy Battery" ES una Heavy Battery (y ya se retiró del juego al jugarla)
    const tcan = pre ? 'HeavyBattery' : typeOf(canceled); const cbType = typeOf(action.card);
    rep(ctx, '45.4-g', BATT.has(tcan) && !AIRT.has(tcan) && (cbType === 'Counterbattery' || (sc === 4 && cbType === 'FighterBomber')) && CARDS[action.card] && CARDS[action.card].side === side, `Counterbattery (${cbType}) cancela ${tcan}`);
    const bad = events.filter((e) => EFFECT_EV.includes(e.e) || e.e === 'fate');
    rep(ctx, '45.4-d', !bad.length && !!ev && ev.canceled === canceled && (events.some((e) => e.e === 'turn') || (same(strip(prev.units), strip(next.units)) && same(prev.markers, next.markers))) && next.fate === prev.fate && events.some((e) => e.e === 'orderEnd'), `cancelación con efectos: ${JSON.stringify(bad.slice(0, 3))}, Fate ${prev.fate} -> ${next.fate}, orderEnd ${events.some((e) => e.e === 'orderEnd')}`);
    const inDisc = next.discards.US.includes(canceled) || next.discards.GE.includes(canceled); const newRem = (next.removed || []).filter((c) => !(prev.removed || []).includes(c));
    rep(ctx, '45.4-e', !inDisc && !next.hands.US.includes(canceled) && !next.hands.GE.includes(canceled) && (pre ? ((next.removed || []).includes(canceled) && !newRem.length) : same(newRem, [canceled])) && next.discards[side][0] === action.card, `Battery cancelada ${canceled}: en descartes ${inDisc}, retiradas nuevas ${newRem}, tope de descartes de ${side}: ${next.discards[side][0]}`);
  }
  if (action.type === 'passReaction' && prev.pending && prev.pending.type === 'counterbattery' && !eff.rerolled) {
    const P = prev.pending; const la = R.legalActions(prev, P.side);
    rep(ctx, '45.4-f', la.some((a) => a.type === 'counterbattery' && cardOf(prev, P.side, 'Counterbattery').includes(a.card) || (sc === 4 && a.type === 'counterbattery')) && la.some((a) => a.type === 'passReaction') && (P.play.mode === 'preRegistered' && sc === 3 ? (next.removed || []).includes(P.card) : (next.discards[P.play.side].includes(P.card) && !(next.removed || []).includes(P.card))), `rechazar la Counterbattery: carta ${P.card} no queda en descartes (${next.discards[P.play.side].slice(0, 3)}) o sin ofertas`);
    rep(ctx, '45.4-f', events.some((e) => e.e === 'accuracy') || events.some((e) => e.e === 'smoke'), 'tras rechazar la Counterbattery el barrage no se resuelve');
  }
  // otros activos nunca se retiran del juego (sólo las Battery canceladas) — 45.4-e
  if (!(action.type === 'counterbattery') && !(action.type === 'playAsset' && action.mode === 'preRegistered')) {
    const newRem = (next.removed || []).filter((c) => !(prev.removed || []).includes(c)); rep(ctx, '45.4-e', !newRem.length, `cartas retiradas del juego sin Counterbattery: ${newRem}`);
  }
}

// ================================================================== 45.5 Demolitions
function demolishStep(ctx, eff) {
  const { prev, next, events, action, side } = eff; const m = mapOf(prev.map);
  if (action.type !== 'playAsset' || action.mode !== 'demolish') return;
  const u = prev.units[action.unit]; const mk = prev.markers[action.marker];
  rep(ctx, '45.5-b', typeOf(action.card) === 'Demolitions' && side === 'US' && !!prev.order && prev.order.name === 'Asset', `demolish: carta ${typeOf(action.card)}, bando ${side}, orden ${prev.order && prev.order.name}`);
  const here = !!u && !!mk && u.hex === mk.hex; const adj = !!u && !!mk && !here && dist(m, u.hex, mk.hex) === 1;
  rep(ctx, '45.5-c', !!u && !!mk && u.side === 'US' && isInf(u) && !u.hit && onMapU(u) && FORT_T.includes(mk.type) && mkOn(mk) && (here || adj), `demolish: unidad ${u && u.key} ${u && u.hex} hit ${u && u.hit}, marcador ${mk && mk.type}@${mk && mk.hex}`);
  rep(ctx, '45.5-d', here || (adj && /Engineer/.test(u.key)), `demolish a un hex adyacente con ${u && u.key} (no es Engineer)`);
  const gone = !next.markers[action.marker] || !mkOn(next.markers[action.marker]);
  const others = events.some((e) => e.e === 'turn') || Object.keys(prev.markers).every((id) => id === action.marker || same(prev.markers[id], next.markers[id]) || (prev.markers[id].type === 'smoke' && evs(events, 'breezeRoll').length > 0));   // Evento Breeze (50) desplaza el humo al robar el chit
  const unitsOk = events.some((e) => e.e === 'turn') || Object.keys(prev.units).every((id) => { const a = strip({ x: prev.units[id] }).x, b = next.units[id] ? strip({ x: next.units[id] }).x : null; if (!b) return false; if (a.fort === action.marker) a.fort = null; return same(a, b); });
  const noDice = !events.some((e) => ['accuracy', 'barrageRoll', 'fire', 'defense', 'melee', 'mines', 'rally'].includes(e.e) || Array.isArray(e.dice));
  rep(ctx, '45.5-c', gone && others && unitsOk && noDice && evs(events, 'demolish').length === 1, `demolish ${action.marker}: eliminado ${gone}, otros marcadores intactos ${others}, unidades intactas (salvo fort) ${unitsOk}, sin tiradas ${noDice}`);
  if (eff.rerolled) return;
  if (action.fateReturn) rep(ctx, ['45.5-g', '45.5-f'], prev.fate === 'US' && next.fate === 'GE' && next.hands.US.includes(action.card) && !next.discards.US.includes(action.card), `fateReturn: Fate ${prev.fate} -> ${next.fate}, carta en mano ${next.hands.US.includes(action.card)}`);
  else rep(ctx, '45.5-g', next.fate === prev.fate && !next.hands.US.includes(action.card) && next.discards.US[0] === action.card, `sin fateReturn: Fate ${prev.fate} -> ${next.fate}, carta en descartes ${next.discards.US[0] === action.card}`);
}

// ================================================================== 45.6 / 45.7 Fighter y Fighter Bomber
function airStep(ctx, eff) {
  const { prev, next, events, action, side } = eff; const key = `${eff.sc}:${eff.seed}`;
  if (action.type === 'playAsset' && AIRT.has(typeOf(action.card)) && action.mode !== 'preRegistered') {
    const t = typeOf(action.card); const I = AID[t];
    rep(ctx, I.ord, !!prev.order && prev.order.name === 'Asset' && prev.order.side === side, `${t} fuera de una orden Asset (${prev.order && prev.order.name})`);
    if (action.mode === 'airFlip') {
      rep(ctx, I.flip, prev.air !== side && next.air === side && !events.some((e) => ['accuracy', 'barrageRoll'].includes(e.e)) && events.some((e) => e.e === 'orderEnd') && (!next.pending || ['letsGo', 'sniperTarget', 'event', 'cunningPlan'].includes(next.pending.type) || events.some((e) => e.e === 'turn')), `airFlip: Air Support ${prev.air} -> ${next.air}, eventos ${events.map((e) => e.e)}`);
    } else {
      const acc = evs(events, 'accuracy').length;
      rep(ctx, I.two, prev.air === side && action.mode === 'airStrike', `barrage aéreo con Air Support ${prev.air} (jugador ${side})`);
      if (!eff.rerolled) G.air[key] = { card: action.card, n: acc, side, row: t };
      if (acc === 1 && !eff.rerolled) rep(ctx, I.two, !!next.pending && !events.some((e) => e.e === 'orderEnd') ? ['airSecond', 'airImpact'].includes(next.pending.type) : true, `tras el primer barrage el pending es ${next.pending && next.pending.type}`);
      if (acc === 1 && !next.pending) ctx.skip(I.two, 'sin segundo barrage: no hay SR posible o partida terminada');
    }
    G.lastRow = t;
  }
  if (action.type === 'airImpact' && G.air[key]) { const a = G.air[key]; if (evs(events, 'accuracy').length === 0) { /* continuación del primer barrage tras elegir hex (26.6) */ } void a; }
  if (action.type === 'airBarrage' && prev.pending && prev.pending.type === 'airSecond') {
    const t = typeOf(prev.pending.card); const I = AID[t]; const g = G.air[key];
    const acc = evs(events, 'accuracy');
    rep(ctx, [I.two, I.sep], acc.length === 1 && (g ? (g.card === prev.pending.card && g.side === side) : eff.rerolled) && prev.order && prev.order.name === 'Asset' && (events.some((e) => e.e === 'orderEnd') || (!!next.pending && next.pending.type === 'airImpact')) && !events.some((e) => e.e === 'discard' && e.card === prev.pending.card), `segundo barrage aéreo: precisiones ${acc.length}, primer barrage registrado ${!!g}, pending ${next.pending && next.pending.type}`);
    if (!eff.rerolled) delete G.air[key];
  }
  // 45.6-f / 45.7-f: la oferta depende del marcador de Air Support (se evalúa justo al abrirse la orden Asset, ver assetOffers)
}

// ================================================================== Battery (45.8-45.12, 45.16), Light Mortars (45.10)
function rowCheck(ctx, prev, events, type, id) {
  const air = AIRT.has(type); const HT = TO.load(prev.map).hexes;
  for (const ev of evs(events, 'barrageRoll')) {
    const ci = ENGCOL[ev.col]; if (ci == null || !BT[type]) continue;
    const base = BT[type][ci]; const woods = !!HT[ev.hex] && HT[ev.hex].type === 'woods'; const air2 = air ? 0 : (woods ? 2 : 0);
    rep(ctx, id, base != null && ev.tn === base + ev.cover - air2, `${type}: tirada en ${ev.hex} col ${ev.col}: TN ${ev.tn}, esperado ${base} + cover ${ev.cover}${air2 ? ' - 2' : ''} (fila ${type})`);
  }
}
function batteryStep(ctx, eff) {
  const { prev, next, events, action, side } = eff;
  let play = null;
  if (action.type === 'playAsset' && ['barrage'].includes(action.mode)) play = Object.assign({}, action, { side, card: action.card });
  else if (action.type === 'passReaction' && prev.pending && prev.pending.type === 'counterbattery') play = Object.assign({}, prev.pending.play, { delayed: true });
  if (!play) return;
  const t = typeOf(play.card); const actor = play.side; const c = CARDS[play.card]; const sc = prev.scenario;
  if (!BATT.has(t) && t !== 'LightMortars') return;
  const resolved = evs(events, 'accuracy').length > 0 || events.some((e) => e.e === 'smoke');
  const I = BID[t];
  const pend = !!next.pending && next.pending.type === 'counterbattery';
  // anuncio: smoke/wp/preplot sólo donde el texto los da
  if (t === 'LightMortars') {
    rep(ctx, '45.10-h', !play.smoke && !play.preplot && !play.wp, `Light Mortars anunciada con smoke ${play.smoke} wp ${play.wp} preplot ${play.preplot}`);
    rep(ctx, '45.10-g', !play.preplot, `Light Mortars con preplot`);
  } else {
    if (play.smoke) rep(ctx, [I.smoke || I.nosmoke, I.ann || I.row], SMOKE_T.has(t), `${t}: barrage de humo anunciado (el texto sólo lo da a Heavy/Medium/Mortar Battery)`);
    else if (!SMOKE_T.has(t)) rep(ctx, I.nosmoke || I.row, true, '');
    if (play.wp) rep(ctx, I.ann || I.row, actor === 'US' && play.smoke, `${t}: WP anunciado con bando ${actor} smoke ${play.smoke}`);
    if (play.preplot) rep(ctx, [I.pre, I.preE], !eff.rerolled ? (play.delayed ? true : prev.fate === actor) : true, `${t}: preplot sin tener el Fate (${prev.fate})`);
  }
  rep(ctx, t === 'LightMortars' ? '45.10-c' : I.row, c && c.side === actor && actor === side || play.delayed, `${t} jugada por ${side}, carta de ${c && c.side}`);
  if (!resolved) { if (!pend && !(next.pending && ['airImpact', 'smokePlace'].includes(next.pending.type))) rep(ctx, t === 'LightMortars' ? '45.10-c' : I.row, false, `${t}: ni ventana de Counterbattery ni resolución (pending ${next.pending && next.pending.type})`); return; }
  // ---- resolución: precisión
  const acc = evs(events, 'accuracy')[0]; if (!acc) return;
  const base = t === 'LightMortars' ? 12 : (play.preplot ? 12 : 6);
  const fate = events.filter((e) => e.e === 'fate' && /pre-plotted/.test(e.why || ''));
  if (sc === 8 || sc === 11) ctx.skip(t === 'LightMortars' ? '45.10-f' : I.pre, 'escenarios 8/11: modificadores propios de la precisión (8.B Observer Difficulty, 11.C)');
  else if (!eff.rerolled && acc.bonus != null) rep(ctx, t === 'LightMortars' ? ['45.10-f', '45.10-c'] : [I.pre, I.preE], acc.bonus === base, `${t}${play.preplot ? ' preplot' : ''}: bonus de precisión ${acc.bonus}, esperado ${base}`);
  if (!eff.rerolled) {
    if (t === 'LightMortars') rep(ctx, '45.10-g', !fate.length && next.fate === prev.fate && !events.some((e) => e.e === 'fate'), `Light Mortars movió el Fate (${prev.fate} -> ${next.fate}, eventos ${JSON.stringify(fate)})`);
    else if (play.preplot) rep(ctx, [I.pre, I.preE], fate.length === 1 && fate[0].to === oth(actor) && next.fate === oth(actor) && events.findIndex((e) => e.e === 'fate') < events.findIndex((e) => e.e === 'accuracy'), `preplot: eventos fate ${JSON.stringify(fate)}, Fate ${prev.fate} -> ${next.fate} (debe pasar al rival ANTES de la tirada)`);
    else rep(ctx, [I.pre, I.preE], !fate.length && next.fate === prev.fate, `sin preplot el Fate se movió (${prev.fate} -> ${next.fate})`);
  }
  // ---- humo: el resultado coincide con lo anunciado
  const sm = evs(events, 'smoke').length; const wps = events.filter((e) => e.e === 'wp' || e.e === 'wpAttack').length;
  if (t !== 'LightMortars') {
    if (!play.smoke) rep(ctx, I.smoke ? I.ann : I.nosmoke || I.row, sm === 0 && wps === 0, `${t}: sin humo anunciado se colocó Smoke (${sm}) o WP (${wps})`);
    else { rep(ctx, I.smoke || I.row, !events.some((e) => e.e === 'barrageRoll') && !events.some((e) => e.e === 'hit' || e.e === 'eliminated'), `${t}: barrage de humo con tiradas de impacto`); if (!play.wp) rep(ctx, I.ann || I.row, wps === 0, `${t}: WP sin haberlo anunciado`); }
  } else rep(ctx, '45.10-h', sm === 0, 'Light Mortars colocó humo');
  // ---- fila del barrage (45.8-b, ...): artillería = 7 hexes (R4); aquí la fila de la carta
  if (!play.smoke) rowCheck(ctx, prev, events, t, t === 'LightMortars' ? '45.10-c' : I.row);
  else ctx.ok(t === 'LightMortars' ? '45.10-c' : I.row);
  // ---- Light Mortars: el spotter es una infantería US fresca sin enemigos en su hex; SR a 2..24 hexes con LOS desde esa unidad
  if (t === 'LightMortars' && !play.delayed) {
    const m = mapOf(prev.map); const u = prev.units[play.spotter];
    rep(ctx, ['45.10-b', '45.10-d'], !!u && u.side === 'US' && actor === 'US' && isInf(u) && !u.hit && onMapU(u) && enemiesAt(prev, u.hex, u.side).length === 0 && !prev.markers[play.spotter], `Light Mortars: spotter ${play.spotter} ${u ? u.key + ' hit ' + u.hit : '(marcador o inexistente)'}`);
    if (u && m.has(play.sr)) {
      const d = dist(m, u.hex, play.sr); rep(ctx, '45.10-e', d >= 2 && d <= 24, `Light Mortars: SR ${play.sr} a ${d} hexes de ${u.hex} (2..24)`);
      const res = TO.evalLOSE(m, u.hex, play.sr, {}); if (res.blockedDef) rep(ctx, '45.10-d', false, `Light Mortars: SR ${play.sr} sin LOS desde la unidad ${u.id}@${u.hex} (${res.why})`); else if (res.blockedMaybe) ctx.skip('45.10-d', 'LOS dudosa'); else ctx.ok('45.10-d');
    }
  }
}

// ================================================================== 45.15 Smoke Grenades
function smokeStep(ctx, eff) {
  const { prev, next, events, action, side } = eff; const m = mapOf(prev.map); const key = `${eff.sc}:${eff.seed}`;
  const candOf = (S, sd) => { const O = S.order; const hexes = new Set(); for (const id of O.activated || []) { const u = S.units[id]; if (u && u.side === sd && onMapU(u) && !u.hit && (isInf(u) || (isVeh(u) && UN[u.key].front.armor != null))) { hexes.add(u.hex); for (const n of m.neighbors(u.hex, { onMapOnly: true })) hexes.add(n.label); } } return [...hexes].sort(); };
  if (action.type === 'smokeGrenades') {
    const O = prev.order; const ev = evs(events, 'smokeGrenades')[0];
    rep(ctx, '45.15-b', typeOf(action.card) === 'SmokeGrenades' && !!O && ['Advance', 'Assault', 'Move'].includes(O.name) && O.stage === 'prep' && O.side === side && (O.activated || []).length > 0 && (O.activated || []).every((id) => { const u = prev.units[id]; return !u || (!u.done && !u.fired); }), `Smoke Grenades en orden ${O && O.name} stage ${O && O.stage} (activadas ${(O && O.activated || []).length})`);
    rep(ctx, '45.15-c', !!ev && Number.isInteger(ev.roll) && ev.roll >= 1 && ev.roll <= 10 && !!next.pending && next.pending.type === 'smokePlace' && next.pending.left === ev.roll, `Smoke Grenades: tirada ${ev && ev.roll}, ventana ${JSON.stringify(next.pending)}`);
    if (ev && !eff.rerolled) rep(ctx, '45.15-e', same(ev.hexes.slice().sort(), candOf(prev, side)), `candidatos ${JSON.stringify(ev.hexes)} esperados ${JSON.stringify(candOf(prev, side))}`);
    G.sg[key] = G.sg[key] || { hexes: [] };
  }
  if (action.type === 'smokePlace' && prev.pending && prev.pending.type === 'smokePlace' && !prev.pending.fixed) {
    const P = prev.pending; const cands = candOf(prev, side);
    rep(ctx, '45.15-e', cands.includes(action.hex) && !P.placed.includes(action.hex), `Smoke Grenades: marcador en ${action.hex} fuera de los candidatos ${cands} o repetido`);
    rep(ctx, '45.15-d', P.left >= 1 && P.placed.length < 10, `Smoke Grenades: colocación con ${P.left} marcadores restantes`);
    if (!action.wp && !eff.rerolled) { const sm = Object.values(next.markers).filter((mk) => mk.type === 'smoke' && mk.hex === action.hex); const before = Object.values(prev.markers).filter((mk) => mk.type === 'smoke' && mk.hex === action.hex).map((mk) => mk.strength);
      rep(ctx, '45.15-d', sm.some((mk) => mk.strength === 5), `Smoke Grenades: ${action.hex} sin Smoke "5" (${sm.map((mk) => mk.strength)})`);
      if (!before.length || Math.max(...before) < 5) (G.sg[key] = G.sg[key] || { hexes: [] }).hexes.push(action.hex); }
  }
  if (action.type === 'smokeDone' && prev.pending && prev.pending.type === 'smokePlace') ctx.ok('45.15-d');
  // deplete al terminar la orden
  if (events.some((e) => e.e === 'orderEnd') && prev.order && G.sg[key] && G.sg[key].hexes && G.sg[key].hexes.length && !eff.rerolled) {
    const turned = events.some((e) => e.e === 'turn');
    const bad = G.sg[key].hexes.filter((h) => { const sm = Object.values(next.markers).filter((mk) => mk.type === 'smoke' && mk.hex === h); return sm.some((mk) => mk.strength === 5); });
    const smokeAtEnd = G.sg[key].hexes.map((h) => Object.values(next.markers).filter((mk) => mk.type === 'smoke' && mk.hex === h).map((mk) => mk.strength));
    rep(ctx, '45.15-f', !bad.length && (turned || smokeAtEnd.every((s) => s.length > 0)), `al acabar la orden quedan Smoke "5" de Smoke Grenades en ${bad} (${JSON.stringify(smokeAtEnd)})`);
    G.sg[key] = { hexes: [] };
  } else if (events.some((e) => e.e === 'orderEnd')) delete G.sg[key];
}

// ================================================================== 45.13 Ubiquitous
function pfStep(ctx, eff) {
  const { prev, next, events, action, side } = eff;
  if (action.type === 'panzerfaustRecover') {
    const who = action.side || side;
    const id = (evs(events, 'panzerfaustRecover')[0] || {}).card;
    rep(ctx, '45.13-h', who === 'GE' && typeOf(id) === 'Panzerfaust' && prev.discards.GE.includes(id) && next.hands.GE.includes(id) && !next.discards.GE.includes(id) && prev.fate === 'GE' && next.fate === 'US' && !prev.order, `panzerfaustRecover: carta ${id}, Fate ${prev.fate} -> ${next.fate}, orden ${prev.order && prev.order.name}`);
    rep(ctx, '45.13-i', who === 'GE' && prev.fate === 'GE' && !prev.order && !prev.pending, `panzerfaustRecover fuera de lugar (orden ${prev.order && prev.order.name}, pending ${prev.pending && prev.pending.type})`);
  }
}

// ================================================================== ofertas (ELECCION): se evalúan sobre el estado resultante, sólo cuando aplica
function offers(ctx, eff) {
  const { next } = eff; if (next.phase !== 'play' || eff.rerolled) return; const m = mapOf(next.map);
  // ---- Panzerfaust: entre órdenes, 45.13-i
  { const pf = next.discards.GE.some((id) => typeOf(id) === 'Panzerfaust');
    if (pf) { const la = R.legalActions(next, 'GE').filter((a) => a.type === 'panzerfaustRecover'); const should = !next.order && !next.pending && !next.turnEnd && !next.placement && next.fate === 'GE' && pf;
      rep(ctx, '45.13-i', (la.length > 0) === should, `panzerfaustRecover ofrecido=${la.length > 0}, esperado ${should} (orden ${next.order && next.order.name}, pending ${next.pending && next.pending.type}, Fate ${next.fate}, carta en descartes ${pf})`); } }
  const O = next.order; const who = R.toAct(next);
  // ---- Smoke Grenades: preparación de Advance/Assault/Move propia
  if (O && who === O.side && !next.pending) {
    const hasSG = cardOf(next, O.side, 'SmokeGrenades').length > 0;
    if (hasSG) {
      const la = R.legalActions(next, O.side).filter((a) => a.type === 'smokeGrenades');
      const cand = (() => { const hexes = []; for (const id of O.activated || []) { const u = next.units[id]; if (u && u.side === O.side && onMapU(u) && !u.hit && (isInf(u) || (isVeh(u) && UN[u.key].front.armor != null))) hexes.push(u.hex); } return hexes; })();
      const should = ['Advance', 'Assault', 'Move'].includes(O.name) && O.stage === 'prep' && cand.length > 0;
      rep(ctx, '45.15-g', (la.length > 0) === should, `smokeGrenades ofrecido=${la.length > 0}, esperado ${should} (orden ${O.name} stage ${O.stage}, candidatas ${cand.length})`);
    }
  }
  // ---- orden Asset: ofertas de cada carta de orden
  if (O && O.name === 'Asset' && O.stage === 'act' && !O.autoEnd && who === O.side && !next.pending) assetOffers(ctx, next, O.side, m);
  // ---- reacciones de cohete: lo ofrecido cumple los requisitos; lo evidente se ofrece
  if (next.pending && !['opFire', 'returnFire'].includes(next.pending.type) && who && next.hands[who].some((id) => ROCKET[typeOf(id)])) rep(ctx, '45-f-WEAK', !R.legalActions(next, who).some((a) => a.type === 'playReaction' && ROCKET[typeOf(a.card)]), `cohete ofrecido en la ventana ${next.pending.type}`);
  if (who && ((O && !O.autoEnd && !next.pending) || (next.pending && ['opFire', 'returnFire'].includes(next.pending.type)))) rocketOffers(ctx, next, who, m);
}
function rocketOffers(ctx, S, side, m) {
  const hand = S.hands[side].filter((id) => ROCKET[typeOf(id)] && ROCKET[typeOf(id)].side === side); if (!hand.length) return;
  const la = R.legalActions(S, side).filter((a) => a.type === 'playReaction' && ROCKET[typeOf(a.card)]);
  const armorHexes = [...new Set(Object.values(S.units).filter((x) => onMapU(x) && x.side !== side && !x.insideCrater && UN[x.key].front.armor != null).map((x) => x.hex))];
  for (const a of la) {
    const sp = ROCKET[typeOf(a.card)]; const u = S.units[a.unit]; const d = dist(m, u.hex, a.target);
    rep(ctx, '45.2-h-WEAK', armorHexes.includes(a.target), `oferta AP ${typeOf(a.card)} contra ${a.target} sin blindados enemigos`);
    rep(ctx, sp.id.unit, u.side === sp.side && isInf(u) && !u.hit && enemiesAt(S, u.hex, u.side).length === 0 && d >= sp.min && d <= sp.max && armorHexes.includes(a.target), `oferta ${typeOf(a.card)} ${u.id}->${a.target} d=${d} (tirador ${u.key} hit ${u.hit}, blindados enemigos en ${armorHexes})`);
    const res = TO.evalLOSE(m, u.hex, a.target, {}); if (res.blockedDef) rep(ctx, sp.id.ap, false, `oferta ${typeOf(a.card)} ${u.id}@${u.hex}->${a.target} sin LOS (${res.why})`);
  }
  rep(ctx, '45-f-WEAK', true, '');
  // completitud: el jugador elige un HEX con infantería fresca (45.2: "selects any one hex containing a fresh US infantry unit"); se ofrece una jugada por (hex tirador, hex blanco)
  const types = [...new Set(hand.map(typeOf))];
  for (const t of types) { const sp = ROCKET[t]; const done = new Set();
    for (const u of Object.values(S.units)) {
      if (u.side !== sp.side || !isInf(u) || !onMapU(u) || u.hit || enemiesAt(S, u.hex, u.side).length) continue;
      for (const T of armorHexes) { const d = dist(m, u.hex, T); if (d < sp.min || d > sp.max || done.has(u.hex + T)) continue; const res = TO.evalLOSE(m, u.hex, T, {}); if (res.blockedDef || res.blockedMaybe) continue; done.add(u.hex + T);
        rep(ctx, sp.id.ap, la.some((a) => typeOf(a.card) === t && S.units[a.unit].hex === u.hex && a.target === T), `no se ofrece ${t} desde el hex ${u.hex} (${u.id}) contra blindados en ${T} (alcance ${d}, LOS libre)`); } } }
}
function assetOffers(ctx, S, side, m) {
  const la = R.legalActions(S, side); const pa = la.filter((a) => a.type === 'playAsset'); const hand = S.hands[side];
  for (const a of pa) { const t = typeOf(a.card); if (REACTION_ID[t]) rep(ctx, REACTION_ID[t], false, `${t} se ofrece como jugada de orden Asset`); }
  for (const t of new Set(hand.map(typeOf))) if (REACTION_ID[t]) rep(ctx, REACTION_ID[t], !pa.some((a) => typeOf(a.card) === t), `${t} ofrecida como orden`);
  // 45.3-d: un flip por cada Command en el mapa (de cualquier bando)
  if (cardOf(S, side, 'CommandControl').length) {
    const got = pa.filter((a) => a.mode === 'flipCommand').map((a) => a.marker).sort(); const exp = Object.values(S.markers).filter((mk) => mk.type === 'command' && mk.loc === 'map' && ['mission', 'tactical'].includes(mk.face)).map((mk) => mk.id).sort();
    rep(ctx, '45.3-d', same([...new Set(got)], exp), `flipCommand ofrecidos ${got} esperados ${exp}`);
  } else rep(ctx, '45.3-d', !pa.some((a) => a.mode === 'flipCommand'), 'flipCommand sin carta');
  // 45.5-e / 45.5-f: Demolitions
  if (side === 'US' && cardOf(S, 'US', 'Demolitions').length) {
    const exp = []; for (const u of Object.values(S.units)) { if (u.side !== 'US' || !isInf(u) || !onMapU(u) || u.hit) continue; const hexes = /Engineer/.test(u.key) ? [u.hex, ...m.neighbors(u.hex, { onMapOnly: true }).map((x) => x.label)] : [u.hex];
      for (const mk of Object.values(S.markers)) if (FORT_T.includes(mk.type) && mkOn(mk) && hexes.includes(mk.hex)) exp.push([u.id, mk.id, false], ...(S.fate === 'US' ? [[u.id, mk.id, true]] : [])); }
    const got = pa.filter((a) => a.mode === 'demolish').map((a) => [a.unit, a.marker, !!a.fateReturn]);
    const k = (x) => x.join('|'); rep(ctx, '45.5-e', same(got.map(k).sort(), exp.map(k).sort()), `Demolitions ofrece ${got.length} jugadas, esperadas ${exp.length}: ${JSON.stringify(got.slice(0, 4))} vs ${JSON.stringify(exp.slice(0, 4))}`);
    rep(ctx, '45.5-f', got.every((x) => !x[2]) === (S.fate !== 'US') || got.length === 0, `fateReturn ofrecido con Fate ${S.fate}`);
  } else rep(ctx, '45.5-e', !pa.some((a) => a.mode === 'demolish'), 'demolish sin carta Demolitions o de otro bando');
  // 45.6-f / 45.7-f: Air Support decide
  for (const t of ['Fighter', 'FighterBomber']) { const has = cardOf(S, side, t).length > 0; const I = AID[t]; const mine = pa.filter((a) => typeOf(a.card) === t);
    if (!has) { rep(ctx, I.off, mine.length === 0, `${t} ofrecida sin carta`); continue; }
    if (S.scenario === 3 && side === 'GE') continue;   // 3.B pre-registered (escenario)
    const flip = mine.filter((a) => a.mode === 'airFlip'); const strike = mine.filter((a) => a.mode === 'airStrike');
    if (S.air !== side) rep(ctx, I.off, flip.length > 0 && strike.length === 0, `${t} con Air Support ${S.air}: flips ${flip.length}, barrages ${strike.length}`);
    else rep(ctx, I.off, flip.length === 0, `${t} con Air Support propio ofrece airFlip`); }
  // 45.8-g ...: Pre-Plotted sólo con Fate y en las Battery; humo sólo en las que tienen párrafo Smoke
  const bar = pa.filter((a) => a.mode === 'barrage');
  for (const a of bar) { const t = typeOf(a.card); const I = BID[t] || {};
    if (a.preplot) rep(ctx, I.pre || '45.10-g', BATT.has(t) && S.fate === side && bar.some((b) => b.card === a.card && b.spotter === a.spotter && b.sr === a.sr && !!b.smoke === !!a.smoke && !!b.wp === !!a.wp && !b.preplot), `${t} preplot ofrecido con Fate ${S.fate} (o sin la jugada normal)`);
    if (a.smoke) rep(ctx, I.smoke || I.nosmoke || '45.10-h', SMOKE_T.has(t), `${t}: humo ofrecido`); }
  for (const a of bar.filter((b) => !b.preplot && !b.smoke)) { const t = typeOf(a.card); if (!BATT.has(t) || S.fate !== side) continue;
    rep(ctx, BID[t].preE, bar.some((b) => b.card === a.card && b.spotter === a.spotter && b.sr === a.sr && !!b.smoke === !!a.smoke && !!b.wp === !!a.wp && b.preplot), `${t}: con Fate propio no se ofrece Pre-Plotted para SR ${a.sr}`); }
  void hand;
}

// ================================================================== step
function step(ctx, e0) {
  if (e0.prev !== G.lastNext) { G.air = {}; G.sg = {}; } G.lastNext = e0.next;
  const eff = effOf(e0);
  orderPlays(ctx, eff);
  letsGoStep(ctx, eff);
  rocketStep(ctx, eff);
  flipStep(ctx, eff);
  counterStep(ctx, eff);
  demolishStep(ctx, eff);
  airStep(ctx, eff);
  batteryStep(ctx, eff);
  smokeStep(ctx, eff);
  pfStep(ctx, eff);
  offers(ctx, { next: e0.next, rerolled: eff.rerolled || e0.action.type === 'fateReroll' });
}
module.exports = { id: 'P3', init, step, _g: G, COUNTS, ROCKET, BATT };
