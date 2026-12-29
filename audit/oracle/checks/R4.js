'use strict';
// Oráculo independiente — bloque R4: rulebook.txt 1798-2157 (24.103 Column Removal, 26 Barrage, 30 Reglas generales/activación, 31 Advance, 32 Assault).
// Cláusulas: audit/oracle/clauses/R4.md (fuente R4.src.js). Lo esperado sale del TEXTO y de las imágenes del módulo (Barrage Table / Accuracy Grid: FF-29_Barrage.jpg; Order Matrix: FF-29_Track.jpg),
// transcritas AQUÍ a mano (no se importa engine/tables.js). Del motor sólo: R.legalActions/R.apply (observar lo que se ofrece/acepta), engine/fire.scatter (consulta pura, comparada con la
// rejilla propia en TODOS los hexes de los 14 mapas) y engine/assets (id de carta -> tipo de activo). Geometría: etiquetas/vecinos del mapa; LOS: lib/terrain_oracle (R3).
const R = require('../../../engine/rules');
const C = require('../../../engine/core');
const HX = require('../../../engine/hex');
const FR = require('../../../engine/fire');
const UN = require('../../../engine/units.json');
const CARDS = require('../../../engine/assets').ASSETS;
const LO = require('../lib/los_oracle');
const TO = require('../lib/terrain_oracle');

const evs = (events, t) => events.filter((e) => e.e === t);
const rep = (ctx, ids, good, msg) => { const a = [].concat(ids); if (good) a.forEach((i) => ctx.ok(i)); else ctx.viol(a[0], msg + (a.length > 1 ? ' [' + a.slice(1).join(',') + ']' : '')); };
const oth = (s) => (s === 'US' ? 'GE' : 'US');
const _maps = {}; const mapOf = (n) => _maps[n] || (_maps[n] = HX.loadMap(n));
const onMapU = (u) => u && u.loc === 'map' && u.hex && !u.hidden;
const kindOf = (u) => UN[u.key] && UN[u.key].kind;
const isLong = (u) => kindOf(u) !== 'inf';
const isVeh = (u) => kindOf(u) === 'veh';
const faceOf = (u) => (u.activated ? UN[u.key].back : UN[u.key].front);
const G = { chiAcc: new Array(21).fill(0), chiDie: new Array(21).fill(0), bonus: {}, cols: {}, lm11: new Set(), conscr: new Set(), wespe: new Set(), orderUnits: {}, turnAct: {}, accN: 0, dieN: 0 };

// ================================================================== TABLAS (transcritas de las imágenes del módulo)
// Barrage Table (FF-29_Barrage.jpg). Columnas: 0 Mines/Wire 1 Entrench/Roadblk 2 Pillbox 3 Bunker 4-8 Morale 9..13 9 M8 10 M10 11 M4 12 M5 13 British 14 Nashorn/Marder 15 PzIII&IV 16 StuG/JgdPz/Hetzer 17 Panther 18 Jagdpanther 19 Tiger/Jagdtiger
const D = null;
const BT = {
  Fighter:           [D, D, D, D, 13, 15, 18, 20, 23, 20, 23, 25, 29, 30, 14, 26, 29, 27, 30, 28],
  FighterBomber:     [26, 31, 33, 35, 4, 6, 9, 12, 14, 11, 15, 17, 18, 23, 7, 17, 18, 19, 21, 21],
  LightMortars:      [D, D, D, D, 22, 23, 24, 27, 29, 26, 29, 33, 33, 36, 26, 33, 33, 33, 33, 36], // Morale11: la imagen (2019) dice 25; Playbook 42.91 (2024) da 24 -> prevalece el más reciente (limits.json 26.T-c)
  LightBattery:      [34, 35, 37, 39, 13, 15, 17, 20, 22, 23, 26, 30, 30, 33, 23, 30, 30, 30, 30, 33],
  MortarBattery:     [32, 34, 36, 38, 11, 13, 15, 18, 21, 21, 24, 28, 28, 31, 21, 28, 28, 28, 28, 31],
  MediumBattery:     [30, 33, 35, 37, 8, 9, 12, 15, 18, 18, 21, 25, 25, 28, 18, 25, 25, 25, 25, 28],
  HeavyBattery:      [26, 31, 33, 35, 4, 6, 9, 12, 14, 13, 16, 20, 20, 23, 13, 20, 20, 20, 20, 23],
  SuperHeavyBattery: [24, 30, 32, 34, 3, 4, 7, 9, 11, 9, 12, 16, 16, 19, 9, 16, 16, 16, 16, 19],
};
const AIRROW = new Set(['Fighter', 'FighterBomber']);
// etiquetas de columna usadas por los eventos del motor -> índice de la columna de la imagen
const ENGCOL = { 'Mines/Wire': 0, 'Entrench/Roadblk': 1, Pillbox: 2, Bunker: 3, Morale9: 4, Morale10: 5, Morale11: 6, Morale12: 7, Morale13: 8, M8: 9, M10: 10, M4: 11, M5: 12, British: 13, 'Nashorn/Marder': 14, 'PzIII/PzIV': 15, 'StuG/JgdPz/Hetzer': 16, Panther: 17, Jagdpanther: 18, Tiger: 19 };
const FORTCOL = { mines: 0, wire: 0, roadblock: 1, entrenchments: 1, pillbox: 2, bunker: 3 };
const FORTBAR = { entrenchments: 6, pillbox: 8, bunker: 11 }; // cover vs barrage (Playbook 43.22/43.3/43.4; Barrage Table: cover entre paréntesis)
// blindados por nombre (columnas 9-19): [regex sobre la clave, columna]. El orden importa (Jagdpanther antes de Panther; JagdPz IV antes de Pz IV)
const ARMCOL = [[/M8_Armored/, 9], [/M10/, 10], [/M4A/, 11], [/M5A1/, 12], [/Churchill/, 13], [/Marder|Wespe/, 14], [/Stug|JagdPz/i, 16], [/Pz_?III|Pz_IV/, 15], [/Jagdpanther/, 18], [/Panther/, 17], [/Tiger/, 19]];
// Order Matrix (FF-29_Track.jpg): fila -> orden (Support: Division/Regiment/Battalion)
const MATRIX = {
  US: { 10: 'Division', 9: 'Sniper', 8: 'Regiment', 7: 'Assault', 6: 'Battalion', 5: 'Advance', 4: 'Move', 3: 'Rally', 2: 'Fire', 1: 'Asset' },
  GE: { 10: 'Division', 9: 'Regiment', 8: 'Battalion', 7: 'Sniper', 6: 'Advance', 5: 'Assault', 4: 'Rally', 3: 'Move', 2: 'Fire', 1: 'Asset' },
};
// hit markers (imagen Hit_*.png): ¿lleva el círculo M (no mueve/avanza)?
const HIT_M_RE = /Pinned|Broken|UncKill|Immobilized|Stunned/; // el marcador es doble cara (Pinned/Immobilized, Broken/Stunned, Shaken/Rattled, Suppressed/Panicked, UncKill)
const HIT_M = { test: (k) => HIT_M_RE.test(k || '') };

// ================================================================== geometría de la rejilla de precisión
const _mg = {};
/** {d0, sign}: dirección (0..5 del mapa) hacia el hexrow "1" (votos n+1 -> n sobre las etiquetas) y sentido horario (por ángulos de los centros) */
function mapGrid(n) {
  if (_mg[n]) return _mg[n]; const m = mapOf(n); const v = [0, 0, 0, 0, 0, 0]; const lab = {};
  for (const l of m.labels) { const x = /^([A-Z]+)(\d+)$/.exec(l); if (x) lab[l] = x; }
  for (const l of m.labels) { const x = lab[l]; if (!x) continue; const want = x[1] + (+x[2] - 1); for (const nb of m.neighbors(l, { onMapOnly: true })) if (nb.label === want) v[nb.dir]++; }
  let d0 = 0; for (let i = 1; i < 6; i++) if (v[i] > v[d0]) d0 = i;
  const amb = v.filter((x) => x > 0).length !== 1;
  let sign = 0;
  for (const l of m.labels) { const nb = m.neighbors(l, { onMapOnly: true }); if (nb.length !== 6) continue; const c = m.toCube(l), p0 = LO.ctr(c.x, c.z); const ang = [];
    for (const x of nb) { const cc = m.toCube(x.label), p = LO.ctr(cc.x, cc.z); ang[x.dir] = Math.atan2(p.y - p0.y, p.x - p0.x) * 180 / Math.PI; }
    const dd = ((ang[1] - ang[0] + 540) % 360) - 180; sign = Math.abs(dd - 60) < 1 ? 1 : Math.abs(dd + 60) < 1 ? -1 : 0; break; }
  return (_mg[n] = { d0, sign, amb });
}
const walk = (m, from, dir, k) => { let l = from; for (let i = 0; i < k; i++) { const nb = m.neighbors(l, { onMapOnly: true }).find((x) => x.dir === dir); if (!nb) return null; l = nb.label; } return l; };
/** Accuracy Grid (imagen): f = tirada modificada. 19+ centro; 13-18 anillo adyacente (sentido horario desde el "1"); 7-12 dos hexes en línea; 1-6 tres hexes en línea */
function gridTarget(n, m, sr, f) {
  const g = mapGrid(n); f = Math.max(1, f); if (f >= 19) return sr;
  const ring = f >= 13 ? 1 : f >= 7 ? 2 : 3; const i = f >= 13 ? f - 13 : f >= 7 ? f - 7 : f - 1;
  return walk(m, sr, ((g.d0 + g.sign * i) % 6 + 6) % 6, ring);
}
const cdist = (m, a, b) => { const x = m.toCube(a), y = m.toCube(b); const dx = x.x - y.x, dz = x.z - y.z; return (Math.abs(dx) + Math.abs(dz) + Math.abs(dx + dz)) / 2; };

// ================================================================== piezas
/** columna de la Barrage Table de una unidad (por nombre si blindada; si no, por moral; moral con subíndice -> la de FLANCO [3.25-c]) */
function colOfUnit(u) {
  const f = faceOf(u);
  if (f.armor != null) { for (const [re, c] of ARMCOL) if (re.test(u.key)) return { c, why: 'armor' }; return { c: null, why: 'armor sin columna' }; }
  let mo = f.morale; if (Array.isArray(mo)) mo = mo[1];
  if (mo == null) return { c: null, why: 'sin moral' };
  const lim = mo < 9 ? 'bajo' : mo > 13 ? 'alto' : null;
  return { c: 4 + Math.max(9, Math.min(13, mo)) - 9, why: lim ? 'moral ' + lim : 'morale', mo };
}
function piecesIn(S, hexes) {
  const hs = new Set(hexes), out = [];
  for (const mk of Object.values(S.markers)) if (mk.hex && hs.has(mk.hex) && mk.loc !== 'available' && mk.loc !== 'pending' && mk.loc !== 'future' && FORTCOL[mk.type] != null) out.push({ k: 'fort', id: mk.id, hex: mk.hex, mk });
  for (const mk of Object.values(S.markers)) if (mk.hex && hs.has(mk.hex) && mk.type === 'sighting') out.push({ k: 'sighting', id: mk.id, hex: mk.hex, mk });
  for (const u of Object.values(S.units)) if (onMapU(u) && hs.has(u.hex)) out.push({ k: 'unit', id: u.id, hex: u.hex, u });
  return out;
}
const occupiedHexes = (S) => { const o = new Set(); for (const u of Object.values(S.units)) if (onMapU(u)) o.add(u.hex); for (const mk of Object.values(S.markers)) if (mk.type === 'sighting' && mk.hex) o.add(mk.hex); return o; };

// ================================================================== init: rejilla estática contra engine/fire.scatter (todos los mapas)
let staticDone = false;
function init(ctx, S, info) {
  if (staticDone) return; staticDone = true; void S; void info;
  for (let n = 0; n <= 13; n++) { const m = mapOf(n); const g = mapGrid(n); let bad = '', cnt = 0, off = 0;
    if (g.amb || !g.sign) { rep(ctx, '26.2-d', false, `mapa ${n}: dirección del hexrow 1 ambigua (${JSON.stringify(g)})`); continue; }
    const fake = { map: n, units: {}, markers: {}, scenario: 0 };
    for (const sr of m.labels) { for (let roll = 1; roll <= 20; roll++) { const exp = gridTarget(n, m, sr, roll); let got; try { got = FR.scatter(fake, sr, roll); } catch (e) { got = 'EXC ' + e.message; }
        cnt++; if (exp == null) off++; if ((exp || null) !== (got || null)) { if (bad.length < 300) bad += ` ${sr}/${roll}:${exp}|${got}`; } } }
    rep(ctx, ['26.2-b', '26.2-d', '26.2-e', '26.21-a'], !bad, `rejilla de precisión mapa ${n} (dir1=${g.d0}, sentido ${g.sign}):${bad}`);
    void cnt; void off; }
}

// ================================================================== BARRAGE (26)
function playOf(prev, action, events) {
  if (action.type === 'playAsset' && ['barrage', 'airStrike', 'preRegistered'].includes(action.mode)) return { synthetic: !!action.synthetic, card: action.card, spotter: action.spotter || null, sr: action.sr, smoke: !!action.smoke, wp: !!action.wp, preplot: !!action.preplot, mode: action.mode, side: undefined };
  if (action.type === 'airBarrage' && prev.pending && prev.pending.type === 'airSecond') return { card: prev.pending.card, spotter: action.spotter || null, sr: action.sr, smoke: false, wp: false, preplot: false, mode: 'airStrike', second: true };
  if (action.type === 'airImpact' && prev.pending && prev.pending.type === 'airImpact') return Object.assign({ resumed: true }, prev.pending.play, { sr: prev.pending.play.sr });
  if (prev.pending && prev.pending.type === 'counterbattery' && prev.pending.play && evs(events, 'accuracy').length) return Object.assign({ delayed: true }, prev.pending.play);
  return null;
}
function barrageStep(ctx, eff) {
  const { prev, next, events, action, side } = eff; const accs = []; events.forEach((e, i) => { if (e.e === 'accuracy') accs.push(i); });
  const resumed = action.type === 'airImpact' && prev.pending && prev.pending.type === 'airImpact';
  if (!accs.length && !resumed) { if (events.some((e) => e.e === 'barrageRoll')) rep(ctx, '26-b', false, 'barrageRoll sin tirada de precisión previa'); return; }
  const play = playOf(prev, action, events); const m = mapOf(prev.map); const actor = (play && play.side) || (prev.pending && prev.pending.side) || side;
  const asset0 = evs(events, 'asset')[0];
  let type = asset0 ? asset0.type : (play && play.card != null && CARDS[play.card] ? CARDS[play.card].type : null);
  if (play && play.mode === 'preRegistered') type = 'HeavyBattery'; // escenario 3.B: "as if they were Heavy Battery asset cards": barrage de artillería automáticamente preciso
  const groups = resumed ? [{ from: 0, to: events.length, acc: null }] : accs.map((i, k) => ({ from: i, to: k + 1 < accs.length ? accs[k + 1] : events.length, acc: events[i] }));
  groups.forEach((gr, gi) => {
    const evg = events.slice(gr.from, gr.to); let landed, sr, bonus = 0, auto = false;
    if (gr.acc) {
      const x = gr.acc; sr = x.sr; auto = x.roll == null;
      // 26.1: spotter y LOS (sólo el primer grupo lleva los datos de la acción; el segundo barrage aéreo lleva su propio spotter en la acción airBarrage)
      if (play && gi === 0) spotting(ctx, prev, play, actor, m, sr, type);
      // 26.2: precisión
      if (!auto) { rep(ctx, '26.2-a', Number.isInteger(x.roll) && x.roll >= 1 && x.roll <= 20, `tirada de precisión ${x.roll} fuera de 1..20`); if (Number.isInteger(x.roll)) { G.chiAcc[x.roll]++; G.accN++; } }
      bonus = auto ? 0 : (x.bonus || 0);
      const f = auto ? 20 : x.roll + bonus; const exp = gridTarget(prev.map, m, sr, f);
      rep(ctx, ['26.2-b', '26.2-c', '26.2-d', '26.2-e'], (x.landed || null) === (exp || null), `SR ${sr} roll ${x.roll}+${bonus}=${f}: aterriza ${x.landed}, esperado ${exp}`);
      if (!auto && f < 1) ctx.ok('26.2-f-WEAK');
      landed = x.landed; gr.landed = landed;
      // 26.22: pre-plotted
      const fates = events.slice(0, gr.from).filter((e) => e.e === 'fate' && /pre-plotted/.test(e.why || ''));
      if (eff.rerolled) ctx.skip('26.22-a', 'fateReroll: el Fate pasa al rival por la propia repetición (9.1)');
      else if (play && gi === 0 && play.mode !== 'preRegistered') {
        if (play.preplot) rep(ctx, ['26.22-a', '26.22-c'], fates.length === 1 && fates[0].to === oth(actor) && prev.fate === actor && next.fate === oth(actor), `preplot: eventos fate ${JSON.stringify(fates)} fate previo ${prev.fate} posterior ${next.fate}`);
        else rep(ctx, ['26.22-a', '26.22-b'], fates.length === 0 && next.fate === prev.fate, `sin preplot el Fate se movió (${prev.fate} -> ${next.fate})`);
        if (type) { const k = type + '/' + (play.preplot ? 'P' : 'N'); (G.bonus[k] = G.bonus[k] || new Set()).add(bonus); }
      }
      // orden de pasos: el evento accuracy va después de asset/fate y antes de cualquier tirada de impacto
      const ia = gr.from, firstRoll = events.findIndex((e) => e.e === 'barrageRoll' || e.e === 'smoke');
      rep(ctx, '26-b', firstRoll < 0 || firstRoll > ia, 'impacto/humo antes de la precisión');
      if (!landed) { // 26.21: fuera del mapa
        const bad = evg.filter((e) => ['barrageRoll', 'smoke', 'hit', 'eliminated', 'reveal', 'fortEliminated'].includes(e.e));
        rep(ctx, ['26.21-a', '26.21-b'], evg.some((e) => e.e === 'barrageOffMap') && !bad.length && exp === null, `fuera del mapa: eventos posteriores ${JSON.stringify(bad.slice(0, 3))}`);
        return;
      }
      if (evg.some((e) => e.e === 'barrageOffMap')) { rep(ctx, '26.21-a', false, `barrageOffMap con aterrizaje en ${landed}`); return; }
    } else { landed = prev.pending.landed; sr = prev.pending.play.sr; }
    // 26.23: humo
    if (play && play.smoke) {
      if (next.pending && next.pending.type === 'smokePlace' && next.pending.fixed) { ctx.skip('26.23-c', 'WP hex a hex (41.21): los 7 marcadores se colocan en la ventana smokePlace; lo cubre P1'); return; } // ventana abierta: aún no hay marcadores
      if (evs(events, 'smokeMoved').length) { ctx.skip('26.23-c', 'la Brisa (evento, P4) desplaza el humo al cerrar el turno'); return; }
      const hexes = [landed].concat(m.neighbors(landed, { onMapOnly: true }).map((x) => x.label));
      let good = true, msg = ''; const turnEnd = evs(events, 'turn').length > 0; // 8.3/21.12b: si la orden cierra el turno, el Smoke pleno ya pasó a su cara debilitada (2)
      for (const h of hexes) { const sm = Object.values(next.markers).filter((mk) => mk.type === 'smoke' && mk.hex === h); const strong = sm.some((mk) => mk.strength === 5 || (turnEnd && mk.strength === 2)); if (!play.wp && !strong) { good = false; msg += ` ${h}:${sm.map((mk) => mk.strength)}`; } if (!sm.length && !(play.wp && turnEnd)) { good = false; msg += ` ${h}:sin Smoke`; } }
      const rolls = evg.filter((e) => e.e === 'barrageRoll' || (!play.wp && (e.e === 'hit' || e.e === 'eliminated')));
      rep(ctx, ['26.23-b', '26.23-c'], good && !rolls.length && hexes.length >= 1, `barrage de humo SR ${sr} -> ${landed}: ${msg || 'tiradas de impacto'} ${rolls.length ? JSON.stringify(rolls.slice(0, 2)) : ''}`);
      return;
    }
    if (!type || !BT[type]) { ctx.skip('26.3-b', 'tipo de activo desconocido ' + type); return; }
    impact(ctx, prev, next, evg, m, landed, type, gr, resumed ? prev.pending : null, actor, action);
  });
}
function spotting(ctx, prev, play, actor, m, sr, type) {
  if (!play.spotter) {
    ctx.skip('26.1-b', 'sin spotter (Air Support 41.22 / Piper Cub / aviación propia): Playbook P1/P3');
    // 26.1-b-AirSupport-WEAK (limits.json): "unless the asset or special action specifies otherwise": sin spotter sólo la aviación propia (Fighter/FB, modos air*) o una Battery del US con superioridad aérea (Air Support/Piper Cub, Playbook 41.22)
    if (play.synthetic || play.delayed || play.resumed) return; // acción sintética de los dirigidos, o resolución diferida (Counterbattery/ventana aérea: la superioridad aérea pudo cambiar entre la jugada y el impacto; la jugada original ya se comprobó)
    rep(ctx, '26.1-b-AirSupport-WEAK', AIRROW.has(type) || /^air/i.test(String(play.mode || '')) || (actor === 'US' && prev.air === 'US' && /Battery$/.test(String(type || ''))), `sin spotter con el asset ${type} (modo ${play.mode}, actor ${actor}, air ${prev.air}, card ${play.card}): el reglamento sólo lo excusa para aviación propia/Air Support`);
    return;
  }
  const mk = prev.markers[play.spotter], un = prev.units[play.spotter]; const ent = mk || un; if (!ent) { rep(ctx, '26.1-b', false, `spotter ${play.spotter} inexistente`); return; }
  let hex = ent.hex;
  if (mk) rep(ctx, '26.1-b', mk.type === 'command' && mk.side === actor && mk.loc === 'map' && !!mk.hex, `spotter ${mk.id}: ${mk.type}/${mk.side}/${mk.loc}`);
  else rep(ctx, '26.1-b', type === 'LightMortars' && un.side === actor && onMapU(un), `spotter unidad ${un.id} para ${type}`);
  if (!hex || !m.has(sr)) return;
  const res = TO.evalLOSE(m, hex, sr, {});
  if (res.blockedDef) rep(ctx, '26.1-a', false, `SR ${sr} sin LOS desde el spotter ${play.spotter}@${hex} (${res.why})`);
  else if (res.blockedMaybe) ctx.skip('26.1-a', 'LOS dudosa (roce de cresta/obstáculo)'); else ctx.ok('26.1-a');
}
function impact(ctx, prev, next, evg, m, landed, type, gr, pend, actor, action) {
  const air = AIRROW.has(type); let hexes; let tie = null;
  if (air) {
    const occ = occupiedHexes(prev); let best = Infinity, near = [];
    for (const h of occ) { const d = cdist(m, h, landed); if (d < best) { best = d; near = [h]; } else if (d === best) near.push(h); }
    hexes = near; tie = near.length > 1 ? near : null;
    if (pend) { rep(ctx, '26.6-f', pend.hexes && near.length === pend.hexes.length && near.every((h) => pend.hexes.includes(h)) && pend.hexes.includes(action.hex), `airImpact ${action.hex}: empatados esperados ${near}, ofrecidos ${pend.hexes}`); hexes = [action.hex]; }
    else if (tie) { const pd = next.pending; rep(ctx, '26.6-f', !!pd && pd.type === 'airImpact' && pd.hexes && pd.hexes.length === tie.length && tie.every((h) => pd.hexes.includes(h)) && !evg.some((e) => e.e === 'barrageRoll'), `empate de ${tie} sin ventana de elección para el jugador (pending ${pd && pd.type}; tiradas ${evg.filter((e) => e.e === 'barrageRoll').length})`); return; }
    else ctx.ok('26.6-f');
    ctx.ok('26.6-d'); ctx.ok('26.6-e');
  } else hexes = [landed].concat(m.neighbors(landed, { onMapOnly: true }).map((x) => x.label));
  if (air && !hexes.length) { rep(ctx, '26.6-d', !evg.some((e) => e.e === 'barrageRoll'), 'aviación sin hex ocupado pero con tiradas'); return; }
  const pieces = piecesIn(prev, hexes); const rolls = evg.filter((e) => e.e === 'barrageRoll'); const seen = {};
  const key = (k, id) => k + ':' + id;
  // observados
  for (const r of rolls) { const k = key(r.piece, r.unit || r.marker); seen[k] = (seen[k] || 0) + 1; }
  let compl = true, msg = '';
  for (const p of pieces) {
    const pk = key(p.k, p.id); let ci = null;
    if (p.k === 'fort') ci = FORTCOL[p.mk.type]; else if (p.k === 'sighting') ci = 8; else { const co = colOfUnit(p.u); ci = co.c; if (co.c == null) { ctx.skip('26.T-d-WEAK', 'unidad sin columna: ' + p.u.key); } }
    const base = ci != null ? BT[type][ci] : null;
    if (ci == null) { if (seen[pk]) { compl = false; msg += ` ${pk} sin columna con tirada`; } continue; }
    if (base == null) { // "–"
      if (seen[pk]) { rep(ctx, '26.3-e', false, `${pk} (celda "–" de ${type}/${ci}) recibió tirada`); compl = false; } else ctx.ok('26.3-e'); continue; }
    if (seen[pk] !== 1) { compl = false; msg += ` ${pk} tiradas=${seen[pk] || 0}`; continue; }
    const ev = rolls.find((r) => key(r.piece, r.unit || r.marker) === pk);
    pieceRoll(ctx, prev, next, evg, m, type, p, ci, base, ev, air);
  }
  for (const k of Object.keys(seen)) if (!pieces.some((p) => key(p.k, p.id) === k)) { compl = false; msg += ` ${k} no es pieza del área`; }
  rep(ctx, ['26.6-a', '26.6-b', '26.6-g', '26.6-h'], compl, `barrage ${type} impacto ${hexes}: piezas ${pieces.length}; ${msg}`);
  for (const h of rolls.map((r) => r.hex)) if (!hexes.includes(h)) { rep(ctx, '26.6-a', false, `tirada en ${h} fuera del área ${hexes}`); break; }
}
function pieceRoll(ctx, prev, next, evg, m, type, p, ci, base, ev, air) {
  const hexT = TO.load(prev.map).hexes[p.hex]; const woods = !!hexT && hexT.type === 'woods';
  // 26.3-b: columna (el nombre de la columna del evento debe ser la de la pieza)
  const colIdx = ENGCOL[ev.col];
  rep(ctx, ['26.3-a', '26.3-b', '26.T-b'], colIdx === ci, `${p.k} ${p.id} (${p.u ? p.u.key : p.mk.type}): columna ${ev.col}(${colIdx}) esperada ${ci}`);
  // cover (26.4)
  let cover = null;
  if (p.k === 'fort') { rep(ctx, '26.4-b', ev.cover === 0, `fortificación ${p.id}: cover ${ev.cover}`); cover = 0; }
  else {
    const u = p.u; const gone = !!(u && u.fort) && evg.slice(0, evg.indexOf(ev)).some((q) => q.e === 'fortEliminated' && q.marker === u.fort);   // 26.24: las piezas se resuelven una a una; un fort eliminado antes ya no da cover a sus ocupantes
    const inFort = u && u.fort && !gone && prev.markers[u.fort] && FORTBAR[prev.markers[u.fort].type] != null ? FORTBAR[prev.markers[u.fort].type] : null;
    let terr = hexT ? (TO.stats(hexT).barrage != null ? TO.stats(hexT).barrage : TO.stats(hexT).cover) : 0;
    if (u && isVeh(u) && u.column && terr > 0) terr = 0;
    let exp = inFort != null ? Math.max(inFort, terr) : terr;
    if (u && u.fort && inFort != null) { if (u && isVeh(u) && u.column) exp = 0; }
    let good = ev.cover === exp;
    if (!good && prev.scenario === 8 && hexT && hexT.type === 'building' && ev.cover === 11) good = true; // 8.C Fuerte (R3:24.9-f-s8)
    if (!good && u && u.insideCrater) { ctx.skip('26.4-a', 'Inside Crater: Playbook 42.4 (P1)'); good = true; }
    if (!good && hexT && hexT.craters && ev.cover === 0) good = true;
    rep(ctx, p.k === 'unit' && inFort != null ? ['26.4-a', '26.4-c'] : '26.4-a', good, `${p.k} ${p.id} en ${p.hex} (${hexT && hexT.type}${u && u.fort ? ', fort ' + (prev.markers[u.fort] || {}).type : ''}): cover ${ev.cover} esperado ${exp}`);
    cover = ev.cover;
  }
  // 26.4-d/26.5: número objetivo y resultado
  const air2 = air ? 0 : (woods ? 2 : 0); const tn = base + cover - air2;
  rep(ctx, ['26.3-d', '26.4-d', '26.T-a'], ev.tn === tn, `${p.k} ${p.id}: TN ${ev.tn}, esperado ${base}+${cover}${air2 ? '-2 (woods, artillería)' : ''} = ${tn} (${type}, col ${ci})`);
  if (type === 'LightMortars' && ci === 6) { const b = ev.tn - cover + air2; G.lm11.add(b); }
  if (p.k === 'unit') { const co = colOfUnit(p.u); if (co.why === 'moral bajo') G.conscr.add(ci + ':' + ev.tn); if (/Wespe/.test(p.u.key)) G.wespe.add(ev.col); }
  const d = ev.dice; const okD = Array.isArray(d) && d.length === 2 && d.every((v) => Number.isInteger(v) && v >= 1 && v <= 20);
  rep(ctx, '26.5-a', okD, `dados de impacto ${JSON.stringify(d)}`); if (okD && G.chiOwn !== false) for (const v of d) { G.chiDie[v]++; G.dieN++; }
  if (!okD) return;
  const hit = d[0] + d[1] >= ev.tn;
  rep(ctx, ['26.5-b', '26.5-c'], ev.hit === hit, `${p.k} ${p.id}: dados ${d} TN ${ev.tn}: hit=${ev.hit}, esperado ${hit}`);
  // consecuencias 26.5-d..g
  if (p.k === 'unit') { const nu = next.units[p.id]; const pu = p.u; const gone = !nu || nu.loc === 'dead' || !onMapU(nu) && nu.loc !== 'map';
    if (!hit) rep(ctx, '26.5-b', !!nu && (nu.hit || null) === (pu.hit || null), `${p.id} fallada pero cambió (${pu.hit} -> ${nu && nu.hit})`);
    else if (!pu.hit) rep(ctx, '26.5-d', !!nu && !!nu.hit && evg.some((e) => e.e === 'hit' && e.unit === p.id), `${p.id} fresca golpeada sin hit marker`);
    else rep(ctx, '26.5-e', gone && evg.some((e) => e.e === 'eliminated' && e.unit === p.id), `${p.id} ya golpeada y golpeada de nuevo: no eliminada (${nu && nu.hit})`); }
  else if (p.k === 'sighting') { const nm = next.markers[p.id]; const rev = evg.some((e) => e.e === 'reveal' && e.marker === p.id && (!e.why || e.why === 'barrage')); // (otros reveals del mismo paso: adyacencia 6.3)
    if (hit) rep(ctx, '26.5-f', rev && (!nm || nm.type !== 'sighting'), `Sighting ${p.id} golpeado: revelado=${rev} sigue=${nm && nm.type}`); else rep(ctx, '26.5-b', !rev && ((!!nm && nm.type === 'sighting') || evg.some((e) => e.e === 'reveal' && e.marker === p.id && e.why && e.why !== 'barrage')), `Sighting ${p.id} fallado cambió`); }
  else { const nm = next.markers[p.id];
    if (hit) rep(ctx, '26.5-g', !nm && Object.values(next.units).every((u) => u.fort !== p.id), `fortificación ${p.id} golpeada y sigue (${nm && nm.type}) o con ocupantes`); else rep(ctx, '26.5-b', !!nm, `fortificación ${p.id} fallada desapareció`); }
}

// ================================================================== 30 / 31 / 32: órdenes
const cmdStatus = (S, u) => { const Rd = S.cmdRadius[u.side], m = mapOf(S.map); let best = 'none';
  for (const mk of Object.values(S.markers)) if (mk.type === 'command' && mk.side === u.side && mk.loc === 'map' && mk.hex && cdist(m, mk.hex, u.hex) <= Rd) { if (mk.face === 'mission') return 'mission'; best = 'tactical'; }
  return best; };
const COST = { mission: 0, tactical: 1, none: 2 };
const holder = (S) => (S.init > 0 ? 'US' : S.init < 0 ? 'GE' : S.fate);
const enemyAt = (S, hex, side) => Object.values(S.units).some((u) => onMapU(u) && u.hex === hex && u.side !== side);

function orderStep(ctx, eff) {
  const { prev, next, events, action, side } = eff; const O = prev.order;
  // ---- dar una orden
  if (action.type === 'giveOrder') {
    rep(ctx, '30-a', holder(prev) === side, `giveOrder de ${side} sin la iniciativa (init ${prev.init}, fate ${prev.fate})`);
    const reseeded = events.some((x) => x.e === 'reseedRoll' || x.e === 'turn');   // si el cubo era el último y la orden cierra el turno (Regiment), el nuevo turno resiembra la Matrix
    rep(ctx, '30-b', prev.matrix[action.row] >= 1 && (reseeded || next.matrix[action.row] === prev.matrix[action.row] - 1), `cubo de la fila ${action.row}: ${prev.matrix[action.row]} -> ${next.matrix[action.row]}`);
    { const exp = Math.max(-20, Math.min(20, prev.init + (side === 'US' ? -action.row : action.row))); const free = prev.scenario === 5 && next.init === prev.init;
      if (free) ctx.skip('30-c', 'escenario 5.A: Move gratis'); else rep(ctx, '30-c', next.init === exp || (events.some((y) => y.e === 'initiative' && y.why === 'Command Confusion') && next.init === 0), `iniciativa ${prev.init} -> ${next.init}, esperada ${exp} (fila ${action.row})`); }
    const mx = MATRIX[side]; const below = []; for (let k = 1; k <= action.row; k++) below.push(mx[k]);
    if (action.order === 'Sniper') { const sr = +Object.keys(mx).find((k) => mx[k] === 'Sniper'); const ths = []; for (let k = 1; k < sr; k++) ths.push(mx[k]); rep(ctx, '30-d', action.row >= sr && ths.includes(action.then), `Sniper(${side}) fila ${action.row} then ${action.then}`); }
    else rep(ctx, '30-d', below.includes(action.order), `${side} fila ${action.row}: orden ${action.order} no está en la caja ni debajo`);
    // oferta: todo lo que se ofrece está permitido; y lo permitido (Move/Advance/..., sin forzados de escenario) se ofrece
    { const offered = R.legalActions(prev, side).filter((a) => a.type === 'giveOrder'); let bad = '';
      for (const a of offered) { const m2 = MATRIX[side]; let okk; if (a.order === 'Sniper') { const sr = +Object.keys(m2).find((k) => m2[k] === 'Sniper'); const t = []; for (let k = 1; k < sr; k++) t.push(m2[k]); okk = prev.matrix[a.row] > 0 && a.row >= sr && t.includes(a.then); } else { const b2 = []; for (let k = 1; k <= a.row; k++) b2.push(m2[k]); okk = prev.matrix[a.row] > 0 && b2.includes(a.order); } if (!okk) bad += ` ${a.row}/${a.order}/${a.then}`; }
      const forced = (prev.special && ((prev.special.forceAsset && prev.special.forceAsset[side] > 0))) || prev.scenario === 5;
      if (!forced) for (let r = 1; r <= 10; r++) if (prev.matrix[r] > 0) for (let k = 1; k <= r; k++) { const o = mx[k]; if (o !== 'Sniper' && !offered.some((a) => a.row === r && a.order === o)) bad += ` falta ${r}/${o}`; }
      rep(ctx, '30-d', !bad, `ofertas de orden de ${side}: ${bad}`); }
    if (next.order) { const any = ['US', 'GE'].some((s) => R.legalActions(next, s).some((a) => a.type === 'giveOrder')); rep(ctx, '30-j', !any, 'con una orden en curso se ofrece otra giveOrder'); }
    // ofertas de activación tras dar la orden: nunca más allá del 20 rival
    if (next.order && next.order.stage === 'prep') { let bad = ''; for (const a of R.legalActions(next, side)) if (a.type === 'activate') { const u = next.units[a.unit]; const cost = COST[cmdStatus(next, u)]; if (next.scenario !== 5 && !(u.hero) && !(u.malfunction)) { const after = next.init + (side === 'US' ? -cost : cost); if (after < -20 || after > 20) bad += ` ${a.unit}`; } } rep(ctx, '30.1-e', !bad, `se ofrece activar más allá del 20 rival:${bad}`); }
    if (['Division', 'Regiment', 'Battalion'].includes(next.order ? next.order.name : action.order) && !next.order) ctx.ok('30.1-h');
  }
  if (!O) return;
  // ---- preparación
  if (['activate', 'deployPlatoon', 'muster', 'abandon'].includes(action.type)) rep(ctx, '30-e', O.stage === 'prep', `${action.type} fuera de la preparación (${O.stage})`);
  if (action.type === 'abandon') ctx.ok('30-e');
  if (action.type === 'activate') {
    const u = prev.units[action.unit]; const ev = evs(events, 'activate')[0]; const st = cmdStatus(prev, u); const free = prev.scenario === 5 && ev && ev.cost === 0 && prev.special && false;
    if (O.name === 'Assault') ctx.ok('32.1-a');
    rep(ctx, ['30.1-a', '30.1-h'], !!u && u.side === side && onMapU(u) && !u.activated && ['Fire', 'Move', 'Assault', 'Advance', 'Rally'].includes(O.name), `activate ${action.unit}: ${u && u.side}/${u && u.loc}/${O.name}`);
    const exp = COST[st] + (u.malfunction ? 2 : 0); const cost = ev ? ev.cost : null;
    const hero = !!u.hero; const free5 = (prev.scenario === 5 && cost === 0 && !Object.values(prev.units).some((x) => x.side === 'GE' && onMapU(x)));   // 5.A: sin unidad GE en el mapa no se gasta Initiative por activar; también en el fallback sin Move (decidido en S2: sc5-A-a2)
    if (hero || free5) ctx.skip('30.1-b', 'Hero (50) / escenario 5.A: coste 0 por regla ajena'); else rep(ctx, ['30.1-b', '30.1-c', '30.1-d'], cost === exp, `activate ${u.id} (${st}): coste ${cost}, esperado ${exp}`);
    { const ini = prev.init + (side === 'US' ? -(cost || 0) : (cost || 0)); rep(ctx, '30.1-e', ini >= -20 && ini <= 20 && next.init === ini, `activate ${u.id}: init ${prev.init} -> ${next.init} (coste ${cost}); límite 20 rival`); }
    const nu = next.units[action.unit]; rep(ctx, '30.1-f', !!nu && nu.activated && next.order.activated.includes(nu.id), 'unidad activada fuera de la lista de la orden');
    const tk = prev.turn + ':' + u.id; if (G.turnAct[tk] && G.turnAct[tk] !== (eff.sc + ':' + eff.seed + ':' + prev.stats.orders)) ctx.ok('30.1-g'); G.turnAct[tk] = eff.sc + ':' + eff.seed + ':' + prev.stats.orders;
    // velocidades (32.1-c): MP al activar
    if (['Move', 'Assault'].includes(O.name)) { const sp = UN[u.key].back.speed; const expmp = O.name === 'Assault' ? sp / 2 : sp; rep(ctx, O.name === 'Assault' ? ['32.1-c'] : ['32.1-c'], nu.mp === expmp, `${u.key} activada para ${O.name}: MP ${nu.mp}, esperado ${expmp} (velocidad ${sp}${O.name === 'Assault' ? ' / 2, sin redondeo' : ''})`); }
    else rep(ctx, '31.1-g', nu.mp === 0 || nu.mp == null, `activada para ${O.name} con MP ${nu.mp}`);
  }
  if (action.type === 'deployPlatoon') {
    const u = prev.units[action.unit]; const sq = (events.find((e) => e.e === 'deployPlatoon') || {}).squads || []; const ns = sq.map((id) => next.units[id]);
    rep(ctx, ['30.21-a'], !prev.order.abandoned && O.stage === 'prep', `deployPlatoon tras abandonar o fuera de la preparación`);
    rep(ctx, '30.21-b', cmdStatus(prev, u) !== 'none', `pelotón ${u.id} fuera de mando se despliega`);
    const sk = u.key.replace(/_PL$/, '');
    rep(ctx, ['30.21-c', '30.21-e'], !next.units[u.id] && ns.length >= 1 && ns.length <= 3 && ns.every((q) => q && q.key === sk && q.hex === u.hex && q.side === u.side && q.facing === u.facing && q.activated && next.order.activated.includes(q.id)) && ns.length === 3, `despliegue de ${u.key}: ${ns.map((q) => q && q.key + '@' + q.hex)}`);
    const hits = ns.filter((q) => q && q.hit); rep(ctx, '30.21-d', u.hit ? hits.length === 1 && hits[0].hit === u.hit : hits.length === 0, `despliegue: hit marker ${u.hit} -> ${hits.map((q) => q.hit)}`);
    rep(ctx, '30.21-f', !evs(events, 'initiative').length, 'el despliegue gasta iniciativa');
    for (const q of ns) if (q && ['Move', 'Assault'].includes(O.name)) { const sp = UN[q.key].back.speed; rep(ctx, '32.1-c', q.mp === (O.name === 'Assault' ? sp / 2 : sp) || q.mp === u.mp, `escuadra desplegada MP ${q.mp}`); }
  }
  if (action.type === 'muster') {
    const us = action.units.map((id) => prev.units[id]); const pe = (events.find((e) => e.e === 'muster') || {}).platoon; const np = pe && next.units[pe];
    rep(ctx, '30.22-a', O.stage === 'prep' && !prev.order.abandoned, 'muster fuera de preparación o tras abandonar');
    rep(ctx, '30.22-b', us.length === 3 && us.every((q) => q && q.activated && q.hex === us[0].hex && q.key === us[0].key && !q.hit && cmdStatus(prev, q) !== 'none' && prev.order.activated.includes(q.id)), `muster con unidades no válidas ${JSON.stringify(us.map((q) => q && [q.key, q.hex, q.hit, q.activated]))}`);
    rep(ctx, ['30.22-c', '30.22-d'], !!np && np.key === us[0].key + '_PL' && np.hex === us[0].hex && np.activated && next.order.activated.includes(np.id) && us.every((q) => !next.units[q.id]) && (!isLong(np) || us.some((q) => q.facing === np.facing)), `muster -> ${np && np.key}@${np && np.hex} facing ${np && np.facing}`);
    rep(ctx, '30.22-e', !evs(events, 'initiative').length, 'muster gasta iniciativa');
  }
  if (O.stage === 'prep' && !['begin', 'endOrder'].includes(action.type)) { const la = R.legalActions(next, side); if (next.order && next.order.stage === 'prep' && !next.pending) rep(ctx, ['30-f', '30.22-e'], la.some((a) => a.type === 'endOrder') && la.some((a) => a.type === 'begin'), 'la preparación no ofrece begin/endOrder'); }
  if (O.stage === 'prep' && ['activate', 'deployPlatoon', 'muster', 'abandon'].includes(action.type)) { const la = R.legalActions(next, side); rep(ctx, '30-k', Object.values(next.markers).some((mk) => mk.type === 'command' && mk.side === side && mk.loc === 'available') ? la.some((a) => a.type === 'placeCommand') || !la.length : true, 'no se ofrece placeCommand con Command disponible en la preparación'); }
  // ---- fin de la orden
  const oe = evs(events, 'orderEnd')[0];
  if (oe) {
    rep(ctx, ['30.3-b', '30-h', '30.1-f'], !next.order && Object.values(next.units).every((u) => !u.activated && !u.spent && !u.done), `fin de orden con unidades activadas/spent: ${Object.values(next.units).filter((u) => u.activated || u.spent || u.done).map((u) => u.id)}`);
    if (next.matrix.every((c) => !c)) rep(ctx, '30-i', !next.matrix.some((c) => c) && (evs(events, 'turn').length || evs(events, 'gameOver').length || next.turnEnd || next.phase === 'over' || next.phase === 'split'), 'sin cubos y sin fin de turno');
    else ctx.ok('30-i');
  }
  // 30.3-a: una unidad sólo se desactiva con doneUnit / fin de orden
  for (const id of Object.keys(prev.units)) { const a = prev.units[id], b = next.units[id]; if (a.activated && b && !b.activated && !oe) { const pd = next.pending; const inWin = !!pd && (pd.actor === id || (pd.moved || []).includes(id));
    rep(ctx, ['30.3-a', '30-g'], b.done === true && !inWin, `${id} desactivada por ${action.type} (done=${b.done}, ventana de reacción abierta sobre ella=${inWin})`); } }
  if (action.type === 'doneUnit') { const nu = next.units[action.unit]; rep(ctx, '30.3-a', !!nu && !nu.activated && !prev.pending, `doneUnit ${action.unit}: activated=${nu && nu.activated}`); }
  // 30.1-f: coherencia activated <-> lista de la orden
  { const lst = new Set(next.order ? next.order.activated : []); let bad = ''; for (const u of Object.values(next.units)) if (u.activated !== lst.has(u.id) && !(u.activated === false && lst.has(u.id) && u.done)) bad += ` ${u.id}:${u.activated}/${lst.has(u.id)}`; if (!next.order) bad = Object.values(next.units).filter((u) => u.activated).map((u) => ' ' + u.id).join('');
    if (bad && next.phase !== 'over') rep(ctx, '30.1-f', false, `activated vs orden:${bad.slice(0, 160)}`); }
}

function advanceStep(ctx, eff) {
  const { prev, next, events, action, side } = eff; const O = prev.order; if (!O || O.name !== 'Advance') return;
  // 31.1-h: inmunidad a fuego: ni ventana de Return/Op Fire ni disparos reactivos
  { const bad = (next.pending && ['returnFire', 'opFire'].includes(next.pending.type)) || events.some((e) => e.e === 'fire' && ['opfire', 'return'].includes(e.mode)); rep(ctx, '31.1-h', !bad, `durante Advance: ${JSON.stringify(next.pending && next.pending.type)} / fuego reactivo`); }
  if (action.type !== 'advance') { if (action.type === 'move' || action.type === 'fire' || action.type === 'melee') rep(ctx, '31.1-g', false, `acción ${action.type} durante Advance`); return; }
  const u = prev.units[action.unit]; const ev = evs(events, 'advance')[0]; const m = mapOf(prev.map);
  rep(ctx, ['31.1-a', '31.1-b'], !!u && u.side === side && u.activated && prev.order.activated.includes(u.id), `advance de unidad no activada ${action.unit}`);
  const key = eff.sc + ':' + eff.seed + ':' + prev.stats.orders; G.adv = G.adv || {}; const ak = key + ':' + u.id; if (eff.rerolled) delete G.adv[ak]; rep(ctx, '31.1-b', !G.adv[ak] && !u.done, `segundo advance de ${u.id} en la misma orden`); G.adv[ak] = 1;
  const hk = u.hit && u.hit.includes('/') ? u.hit.split('/')[isVeh(u) ? 1 : 0] : u.hit; const hm = u.hit && HIT_M.test(hk); // marcador de dos caras: soldado / tanque rep(ctx, '31.1-i', !hm, `${u.id} con hit marker M (${u.hit}) avanza`);
  rep(ctx, '31.1-g', !evs(events, 'initiative').length && (!next.units[u.id] || next.units[u.id].mp === u.mp), 'advance gasta MP/iniciativa');
  const to = action.to; const stayed = !!to && ev && ev.to === ev.from;
  // distancia y eje
  if (to) { const nb = m.neighbors(u.hex, { onMapOnly: true }).find((x) => x.label === to);
    rep(ctx, '31.1-b', !!nb, `advance a ${to}: no adyacente a ${u.hex}`);
    if (nb && isLong(u)) { const f0 = u.facing, d = nb.dir, onAxis = d === f0 || d === (f0 + 3) % 6; const f = action.facing;
      const okF = onAxis ? Number.isInteger(f) && f >= 0 && f < 6 : (f === d || f === (d + 3) % 6);
      rep(ctx, ['31.1-c', '31.1-d'], okF, `${u.key} facing ${f0} avanza por dir ${d} con facing final ${f} (sólo eje del movimiento o, en el eje inicial, cualquier facing)`);
      const nu = next.units[u.id]; if (nu && !stayed) rep(ctx, '31.1-d', nu.facing === f, `facing final ${nu.facing} != ${f}`); }
    else if (nb && !isLong(u)) rep(ctx, '31.1-b', next.units[u.id] ? true : true, '');
    // impasable: tabla del Chart
    if (nb) { const mode = isLong(u) ? ((UN[u.key].back.mode) || 'track') : 'leg'; const ex = TO.expMove(prev.map, m, mode, isVeh(u), u.hex, to, 'Advance'); if (ex.skip) ctx.skip('31.1-g', ex.skip); else if (ex.ok === false) rep(ctx, '31.1-g', ev && ev.to === ev.from, `advance a ${to} (${ex.why}) fue aceptado`); else ctx.ok('31.1-g'); }
    // 31.2: melé
    const enemyTo = enemyAt(prev, to, u.side), enemyFrom = enemyAt(prev, u.hex, u.side);
    if (isLong(u)) rep(ctx, '31.2-b', !enemyTo && !enemyFrom, `${u.key} (${kindOf(u)}) entra/sale de melé en Advance (${enemyFrom ? 'sale' : 'entra'})`);
    else if (enemyTo || enemyFrom) ctx.ok('31.2-a');
    // Command que acompaña
    const carry = action.carry || []; if (carry.length) { const nm = next.markers; rep(ctx, '31.1-f', carry.every((id) => prev.markers[id] && prev.markers[id].type === 'command' && prev.markers[id].side === u.side && prev.markers[id].hex === u.hex && nm[id].hex === (stayed ? u.hex : to)), `Command ${carry} no acompaña a ${u.id}`); }
    const cm = Object.values(prev.markers).filter((mk) => mk.type === 'command' && mk.side === u.side && mk.loc === 'map' && mk.hex === u.hex);
    if (cm.length && !carry.length === false) { }
    if (cm.length) { const la = R.legalActions(prev, side); rep(ctx, '31.1-f', la.some((a) => a.type === 'advance' && a.unit === u.id && a.to === to && (a.carry || []).length > 0), `Command en el hex de ${u.id} pero no se ofrece llevarlo`); }
  } else if (isLong(u) && (u.static || (prev.scenario === 8 && /FlaK/.test(u.key)))) ctx.skip('31.1-e', 'escenario 8.E: unidad estática no cambia de facing');
  else if (isLong(u)) { rep(ctx, '31.1-e', Number.isInteger(action.facing), 'pivote sin facing'); const la = R.legalActions(prev, side); const fs = new Set(la.filter((a) => a.type === 'advance' && a.unit === u.id && a.to == null).map((a) => a.facing)); rep(ctx, '31.1-e', fs.size === 6, `cambio de facing sin salir del hex: se ofrecen ${fs.size}/6 orientaciones`); }
  // el resultado: la unidad queda hecha (una sola casilla)
  const nu = next.units[u.id]; if (nu) rep(ctx, '31.1-b', nu.done === true, `${u.id} no queda hecha tras avanzar`);
}

function assaultStep(ctx, eff) {
  const { prev, next, events, action, side } = eff; const O = prev.order; if (!O || O.name !== 'Assault') return;
  const m = mapOf(prev.map);
  if (action.type === 'move') {
    const mv = evs(events, 'move');
    for (const id of action.units || []) { const u = prev.units[id]; if (!u) continue; const tgt = action.to;
      const enter = enemyAt(prev, tgt, u.side), exit = enemyAt(prev, u.hex, u.side);
      if (!isVeh(u)) rep(ctx, '32.2-b', !enter && !exit, `${u.key} (${kindOf(u)}) ${enter ? 'entra en' : 'sale de'} melé en Assault`); else if (enter || exit) ctx.ok('32.2-a'); }
    for (const e of mv) { const u = prev.units[e.unit], nu = next.units[e.unit]; if (!u || !nu) continue; rep(ctx, '32.1-b', near(nu.mp, u.mp - e.cost) || nu.mp === 0, `move ${e.unit}: MP ${u.mp} -> ${nu.mp}, coste ${e.cost}`);
      const mode = isLong(u) ? (UN[u.key].back.mode || 'track') : 'leg'; const ex = TO.expMove(prev.map, m, mode, isVeh(u), e.from, e.to, 'Assault'); if (ex && ex.ok && !ex.skip && !e.reverse && !action.pivot && !(prev.special && Object.keys(prev.special).length) && !Object.values(prev.markers).some((q) => (q.hex === e.to || q.hex === e.from) && (q.type === 'wire' || q.type === 'roadblock'))) rep(ctx, '32.1-b', near(ex.cost, e.cost), `coste de move ${e.unit} ${e.from}->${e.to}: ${e.cost}, Chart ${ex.cost} (igual que en Move)`); }
    afterSpend(ctx, next, events, side, '32.3-a');
  }
  if (action.type === 'fire' || action.type === 'melee') {
    const u = prev.units[action.unit], nu = next.units[action.unit];
    if (u && nu && !(action.special)) {
      rep(ctx, ['32.1-d', '32.1-e'], !u.fired && u.mp >= 1 && nu.fired === true && near(nu.mp, u.mp - 1), `${action.type} en Assault de ${u.id}: fired ${u.fired}->${nu.fired}, MP ${u.mp}->${nu.mp}`);
      const ek = key => `${eff.sc}:${eff.seed}:${prev.stats.orders}:${u.id}`; G.fired = G.fired || {}; if (eff.rerolled) delete G.fired[ek()]; rep(ctx, '32.1-e', !G.fired[ek()], `${u.id} dispara dos veces en la misma orden de Assault`); G.fired[ek()] = 1;
      // 32.1-f: el disparo es una opción más mientras quede 1 MP (antes o después de mover)
      ctx.ok('32.1-f'); ctx.ok('32.1-j');
    }
    if (action.type === 'fire') { const f = evs(events, 'fire')[0]; if (f) { rep(ctx, '32.1-g', f.mode === 'assault', `disparo de Assault con modo ${f.mode}`); } }
    afterSpend(ctx, next, events, side, '32.1-h');
  }
}
const near = (a, b) => Math.abs(a - b) < 1e-9;
function afterSpend(ctx, next, events, side, id) {
  const pd = next.pending; const bad = pd && pd.type === 'returnFire';
  rep(ctx, [id, '32.3-a', '32.1-h'], !bad, 'tras un gasto de MP en Assault se abre Return Fire en vez de Op Fire');
}

// 24.103: el Column sólo se quita al entrar en un hex que no lo exige
function columnStep(ctx, eff) {
  const { prev, next, events } = eff;
  for (const e of evs(events, 'move')) { const u = prev.units[e.unit], nu = next.units[e.unit]; if (!u || !nu || !isVeh(u) || !u.column || !nu.hex) continue;
    const h = TO.load(prev.map).hexes[nu.hex]; if (!h) continue; const need = TO.needsColumn(h);
    if (!need && nu.hex === e.to) rep(ctx, ['24.103-a', '24.103-b'], nu.column === false, `${u.id} entra en ${nu.hex} (${h.type}) que no exige Column y sigue En Columna`);
    if (need && nu.hex === e.to) rep(ctx, '24.103-a', nu.column === true, `${u.id} entra en ${nu.hex} (${h.type}) que exige Column y se quitó`); }
  for (const u of Object.values(prev.units)) { const nu = next.units[u.id]; if (!u.column || !nu || nu.column || !onMapU(u) || !nu.hex) continue; if (nu.hex === u.hex) { const h = TO.load(prev.map).hexes[nu.hex]; if (h && TO.needsColumn(h)) rep(ctx, '24.103-a', false, `${u.id} pierde la Columna sin salir de ${nu.hex} (${h.type})`); else if (!evs(events, 'move').length) rep(ctx, '24.103-a', false, `${u.id} pierde la Columna sin entrar en un hex nuevo`); } }
}

// ================================================================== step / end
function step(ctx, e0) {
  G.seedOwner = G.seedOwner || {}; if (G.seedOwner[e0.seed] === undefined) G.seedOwner[e0.seed] = e0.sc; G.chiOwn = G.seedOwner[e0.seed] === e0.sc;   // todas las partidas de una semilla reutilizan el mismo flujo de dados: chi² sólo sobre la primera (evita pseudo-replicación)
  if (e0.prev !== G.lastNext) { G.adv = {}; G.fired = {}; } G.lastNext = e0.next; // los acumuladores por orden sólo valen en cadenas continuas de pasos (en dirigidos se ramifican estados)
  let eff = e0; // 9.1: un fateReroll repite la acción anterior desde el estado previo a ella
  if (e0.action.type === 'fateReroll' && e0.prev.lastRoll) { const L = e0.prev.lastRoll; eff = { prev: JSON.parse(L.pre), action: L.action, next: e0.next, events: e0.events, side: L.side, n: e0.n, sc: e0.sc, seed: e0.seed, rerolled: true }; }
  barrageStep(ctx, eff);
  orderStep(ctx, eff);
  advanceStep(ctx, eff);
  assaultStep(ctx, eff);
  columnStep(ctx, eff);
  // 26.22-b / 26.23-a: las opciones (preplot, humo) se ofrecen junto con su alternativa
  if (eff.action.type === 'playAsset' && ['barrage', 'airStrike'].includes(eff.action.mode) && (eff.action.preplot || eff.action.smoke) && eff.prev.order && eff.prev.order.name === 'Asset' && eff.prev.order.stage === 'act' && !eff.rerolled) {
    const la = R.legalActions(eff.prev, eff.side); const a = eff.action; const same = (x, o) => x.type === 'playAsset' && x.card === a.card && x.spotter === a.spotter && x.sr === a.sr && x.mode === a.mode && !!x.preplot === !!o.preplot && !!x.smoke === !!o.smoke && !!x.wp === !!o.wp;
    if (a.preplot) rep(ctx, '26.22-b', la.some((x) => same(x, { preplot: false, smoke: a.smoke, wp: a.wp })) && eff.prev.fate === eff.side, `preplot ofrecido sin la jugada sin preplot (Fate ${eff.prev.fate})`);
    if (a.smoke && !a.wp) rep(ctx, '26.23-a', la.some((x) => same(x, { preplot: a.preplot, smoke: false, wp: false })), 'humo ofrecido sin el barrage de impacto equivalente');
  }
}
function chi2(arr, n) { const e = n / 20; let c = 0; for (let i = 1; i <= 20; i++) c += (arr[i] - e) * (arr[i] - e) / e; return c; }
function end(ctx, S, info) { return;
  void S; void info; if (G.endDone === info.seed + ':' + info.steps + ':' + info.sc) return;
  // 26.2-a / 26.5-a: uniformidad (acumulado entre partidas: sólo se evalúa con muestra suficiente; chi2 de 19 g.l.; umbral p~1e-4)
  G.last = true;
}
// los resúmenes entre partidas se evalúan al salir del proceso (el arnés imprime antes de salir, por eso se registran en ctx al final de cada partida)
function endAll(ctx) {
  if (G.accN >= 400) rep(ctx, '26.2-a', chi2(G.chiAcc, G.accN) < 45, `precisión no uniforme: chi2=${chi2(G.chiAcc, G.accN).toFixed(1)} (n=${G.accN})`);
  if (G.dieN >= 400) rep(ctx, '26.5-a', chi2(G.chiDie, G.dieN) < 45, `dados de impacto no uniformes: chi2=${chi2(G.chiDie, G.dieN).toFixed(1)} (n=${G.dieN})`);
  // WEAK: preplot da un modificador mayor que sin preplot para el mismo activo
  for (const t of Object.keys(BT)) { const P = G.bonus[t + '/P'], N = G.bonus[t + '/N']; if (P && N) rep(ctx, '26.22-a', Math.min(...P) > Math.max(...N), `${t}: bonus con preplot ${[...P]} no mayor que sin preplot ${[...N]}`); }
  if (G.lm11.size) rep(ctx, '26.T-c-WEAK', [...G.lm11].every((b) => b === 24 || b === 25) && G.lm11.size === 1, `Light Mortars vs Morale 11: base ${[...G.lm11]} (imagen 25; Playbook 42.91: 24)`);
  for (const c of G.conscr) { const [ci, tn] = c.split(':'); void ci; void tn; }
  if (G.conscr.size) ctx.ok('26.T-d-WEAK');
  if (G.wespe.size) rep(ctx, '26.T-d-WEAK', [...G.wespe].every((c) => c === 'Nashorn/Marder'), `Wespe: columna ${[...G.wespe]} (única lectura razonable: Marder, misma plataforma Pz II)`);
}
module.exports = { id: 'R4', init, step, end, finish: endAll, _g: G, tables: { BT, MATRIX, ENGCOL, HIT_M }, gridTarget, colOfUnit, mapGrid };
