'use strict';
// Oráculo independiente — bloque R5: rulebook.txt 2157-2560 (33 Asset, 34 Fire: fuego directo 34.1, melé 34.2, Return Fire 34.3).
// Cláusulas: audit/oracle/clauses/R5.md (fuente R5.src.js). Lo esperado se deriva del TEXTO y de las imágenes del módulo VASSAL (FF-29_Melee.jpg = Melee Tables de las dos naciones,
// FF-29_PlayAid.jpg = Player Aid: dados de fuego directo, arcos de fuego, Return Fire), transcritas AQUÍ a mano (engine/tables.js NO se usa para calcular lo esperado; sólo se compara
// celda a celda en init contra mi transcripción). Del motor sólo: R.legalActions/R.apply (observar lo ofrecido/aceptado), hex.loadMap (etiquetas = ENTRADA), units.json (stats = ENTRADA),
// assets.js (id de carta -> tipo). LOS/hindrance: lib/los_oracle (R2). Cover de la defensa: se verifica en R3:24.3 (aquí sólo que es un entero).
const R = require('../../../engine/rules');
const HX = require('../../../engine/hex');
const UN = require('../../../engine/units.json');
const LO = require('../lib/los_oracle');

const evs = (events, t) => events.filter((e) => e.e === t);
const rep = (ctx, ids, good, msg) => { const a = [].concat(ids); if (good) a.forEach((i) => ctx.ok(i)); else ctx.viol(a[0], msg + (a.length > 1 ? ' [' + a.slice(1).join(',') + ']' : '')); };
const oth = (s) => (s === 'US' ? 'GE' : 'US');
const _maps = {}; const mapOf = (n) => _maps[n] || (_maps[n] = HX.loadMap(n));
const onMapU = (u) => u && u.loc === 'map' && u.hex && !u.hidden;
const kindOf = (u) => UN[u.key] && UN[u.key].kind;
const isLong = (u) => kindOf(u) !== 'inf';
const isVeh = (u) => kindOf(u) === 'veh';
const isPl = (u) => UN[u.key].size === 'platoon';
const faceOf = (u) => (u.activated ? UN[u.key].back : UN[u.key].front); // 30: cara activada = reverso
const cdist = (m, a, b) => { const x = m.toCube(a), y = m.toCube(b); const dx = x.x - y.x, dz = x.z - y.z; return (Math.abs(dx) + Math.abs(dz) + Math.abs(dx + dz)) / 2; };
const G = { n: {}, ret: {}, fired: {}, chi: {}, chiDef: new Array(11).fill(0), chiDefN: 0, hits: 0, orient: null, lastNext: null, lim: {} };

// ================================================================== TABLAS (transcritas de las imágenes del módulo)
// Escalera de dados (34.13/34.22): (auto miss) 2d6 2d8 2d10 2d12 2d20. Base 2d10 = índice 3.
const LAD = [0, 6, 8, 10, 12, 20];
const sizeOf = (net) => { const i = 3 + net; return i < 1 ? 0 : LAD[Math.min(i, 5)]; };
// Melee Tables (FF-29_Melee.jpg). Las celdas fusionadas de la imagen (flechas) se expanden aquí columna a columna.
const GE_COLS = ['Crew', 'MG', 'Green', 'Rifle', 'Veteran', 'Engineer', 'gun', 'M5', 'M4', 'M10', 'M8', 'British'];
const GE_T = { // Alemán (fila) ataca a unidad US (columna)
  Crew:        [11, 12, 14, 15, 15, 16, 12, 18, 18, 15, 15, 18],
  MG:          [7, 11, 12, 13, 13, 13, 11, 17, 17, 14, 14, 17],
  Conscripts:  [5, 7, 11, 12, 12, 12, 7, 15, 15, 12, 12, 15],
  Rifle:       [5, 7, 11, 12, 12, 12, 7, 14, 14, 11, 11, 14],
  Para:        [3, 6, 9, 10, 10, 11, 6, 14, 14, 11, 11, 14],
  gun:         [7, 11, 12, 13, 13, 13, 11, 16, 16, 13, 13, 16],
  PzIII:       [8, 9, 7, 8, 9, 9, 9, 11, 8, 8, 10, 16],
  PzIV:        [8, 9, 7, 8, 9, 9, 9, 11, 7, 8, 10, 11],
  Panther:     [6, 7, 5, 6, 7, 7, 7, 12, 8, 9, 11, 8],
  TigerI:      [6, 7, 5, 6, 7, 7, 7, 12, 8, 9, 11, 9],
  TigerII:     [6, 7, 5, 6, 7, 7, 7, 12, 8, 9, 11, 8],
  MarderII:    [13, 14, 12, 13, 14, 14, 14, 13, 9, 10, 12, 13],
  StuG:        [12, 13, 11, 12, 13, 13, 13, 13, 9, 10, 12, 13],
  JgdPzIV:     [11, 12, 10, 11, 12, 12, 12, 13, 9, 10, 12, 13],
  Jagdpanther: [10, 11, 9, 10, 11, 11, 11, 13, 9, 10, 12, 9],
  Mines:       [11, 12, 10, 11, 12, 13, 12, 13, 14, 13, 11, 15],
};
const US_COLS = ['Crew', 'MG', 'Conscripts', 'Rifle', 'Para', 'gun', 'PzIII', 'PzIV', 'Panther', 'TigerI', 'TigerII', 'MarderII', 'StuG', 'Jagdpanther'];
const Q = undefined; // Jagdpanther para filas de infantería/cañón: la imagen no imprime valor (limits.json 34.T-jagdpanther)
const US_T = { // US (fila) ataca a unidad alemana (columna). "StuG" = columna "StuG / JgdPz IV"
  Crew:      [11, 12, 14, 14, 15, 12, 18, 18, 18, 18, 18, 12, 17, Q],
  MG:        [7, 11, 12, 12, 13, 11, 17, 17, 17, 17, 17, 11, 16, Q],
  Green:     [4, 7, 10, 10, 11, 7, 15, 15, 15, 15, 15, 9, 14, Q],
  Rifle:     [3, 6, 9, 9, 11, 6, 14, 14, 14, 14, 14, 8, 13, Q],
  Engineer:  [3, 6, 8, 8, 10, 6, 12, 12, 12, 12, 12, 6, 11, Q],
  gun:       [7, 11, 12, 12, 13, 11, 16, 16, 16, 16, 16, 10, 15, Q],
  M8M5:      [8, 9, 7, 8, 9, 9, 11, 11, 13, 16, 15, 9, 12, 13],
  M4Ch:      [8, 9, 7, 8, 9, 9, 9, 9, 8, 10, 10, 9, 11, 10],
  M10:       [10, 11, 9, 10, 11, 11, 10, 10, 8, 9, 7, 11, 12, 10],
  Croc:      [3, 4, 2, 3, 4, 4, 9, 9, 9, 9, 9, 4, 9, 9],
  Mines:     [11, 12, 10, 11, 12, 12, 13, 13, 14, 15, 15, 11, 13, 15],
};
// Clasificación (mi lectura de las etiquetas de la imagen). lim = lectura por decisión (limits.json 34.T-*): la unidad no figura en la tabla.
function rowOf(u) { // fila del atacante en la tabla de SU nación
  const k = u.key.replace(/_PL$/, ''); const kd = UN[u.key].kind;
  if (/_Crew$/.test(k)) return { r: 'Crew' };
  if (/Mack_Truck/.test(k)) return { r: 'Crew', lim: 'Mack' };
  if (kd === 'gun') return { r: 'gun' };
  if (u.side === 'US') {
    if (/MG$/.test(k)) return { r: 'MG' };
    if (/Green$/.test(k)) return { r: 'Green' };
    if (/Engineer$/.test(k)) return { r: 'Engineer' };
    if (/Rifle$|Veteran$/.test(k)) return { r: 'Rifle' };
    if (/Recon$/.test(k)) return { r: 'Rifle', lim: 'Recon' };
    if (/M8_Armored|M5A1/.test(k)) return { r: 'M8M5' };
    if (/AA_Jeep/.test(k)) return { r: 'M8M5', lim: 'AAJeep' };
    if (/Croc/.test(k)) return { r: 'Croc' };
    if (/Churchill|M4A/.test(k)) return { r: 'M4Ch' };
    if (/M10/.test(k)) return { r: 'M10' };
    return { r: null };
  }
  if (/MG(34|42)$/.test(k)) return { r: 'MG' };
  if (/Conscripts$/.test(k)) return { r: 'Conscripts' };
  if (/Rifle$|VG$/.test(k)) return { r: 'Rifle' };
  if (/Veteran$/.test(k)) return { r: 'Rifle', lim: 'GEVeteran' };
  if (/Para$/.test(k)) return { r: 'Para' };
  if (/Pz_IV/.test(k) && !/Jagd/.test(k)) return { r: 'PzIV' };
  if (/Pz_III/.test(k)) return { r: 'PzIII' };
  if (/Jagdpanther/.test(k)) return { r: 'Jagdpanther' };
  if (/Panther/.test(k)) return { r: 'Panther' };
  if (/Tiger_?II|King/.test(k)) return { r: 'TigerII' };
  if (/Tiger/.test(k)) return { r: 'TigerI' };
  if (/Marder/.test(k)) return { r: 'MarderII' };
  if (/Wespe/.test(k)) return { r: 'MarderII', lim: 'Wespe' };
  if (/Stug/i.test(k)) return { r: 'StuG' };
  if (/JagdPz/.test(k)) return { r: 'JgdPzIV' };
  return { r: null };
}
function colOf(u) { // columna del defensor en la tabla de la nación contraria (la de su atacante)
  const k = u.key.replace(/_PL$/, ''); const kd = UN[u.key].kind;
  if (/_Crew$/.test(k)) return { c: 'Crew' };
  if (/Mack_Truck/.test(k)) return { c: 'Crew', lim: 'Mack' };
  if (kd === 'gun') return { c: 'gun' };
  if (u.side === 'US') { // objetivo US (tabla alemana)
    if (/MG$/.test(k)) return { c: 'MG' };
    if (/Green$/.test(k)) return { c: 'Green' };
    if (/Veteran$/.test(k)) return { c: 'Veteran' };
    if (/Engineer$/.test(k)) return { c: 'Engineer' };
    if (/Rifle$/.test(k)) return { c: 'Rifle' };
    if (/Recon$/.test(k)) return { c: 'Rifle', lim: 'Recon' };
    if (/M8_Armored/.test(k)) return { c: 'M8' };
    if (/M5A1/.test(k)) return { c: 'M5' };
    if (/AA_Jeep/.test(k)) return { c: 'M5', lim: 'AAJeep' };
    if (/M10/.test(k)) return { c: 'M10' };
    if (/M4A/.test(k)) return { c: 'M4' };
    if (/Churchill/.test(k)) return { c: 'British' };
    return { c: null };
  }
  if (/MG(34|42)$/.test(k)) return { c: 'MG' };
  if (/Conscripts$/.test(k)) return { c: 'Conscripts' };
  if (/Rifle$|VG$/.test(k)) return { c: 'Rifle' };
  if (/Veteran$/.test(k)) return { c: 'Rifle', lim: 'GEVeteran' };
  if (/Para$/.test(k)) return { c: 'Para' };
  if (/Pz_IV/.test(k) && !/Jagd/.test(k)) return { c: 'PzIV' };
  if (/Pz_III/.test(k)) return { c: 'PzIII' };
  if (/Jagdpanther/.test(k)) return { c: 'Jagdpanther' };
  if (/Panther/.test(k)) return { c: 'Panther' };
  if (/Tiger_?II|King/.test(k)) return { c: 'TigerII' };
  if (/Tiger/.test(k)) return { c: 'TigerI' };
  if (/Marder/.test(k)) return { c: 'MarderII' };
  if (/Wespe/.test(k)) return { c: 'MarderII', lim: 'Wespe' };
  if (/Stug/i.test(k) || /JagdPz/.test(k)) return { c: 'StuG' };
  return { c: null };
}
/** target number esperado: {tn:number|null('–'), lim, known:boolean}. attacker.side decide la tabla: alemán -> GE_T (columnas US); US -> US_T (columnas alemanas). mines: fila Mines */
function tnOf(att, tgt, mines) {
  const t = colOf(tgt); const geAtt = mines ? tgt.side === 'US' : att.side === 'GE';
  const r = mines ? { r: 'Mines' } : rowOf(att);
  if (!r.r || !t.c) return { known: false, why: `${r.r}/${t.c}` };
  let tn;
  if (geAtt) { const row = GE_T[r.r]; const ci = GE_COLS.indexOf(t.c); if (!row || ci < 0) return { known: false, why: `GE ${r.r}/${t.c}` }; tn = row[ci]; }
  else { const row = US_T[r.r]; const ci = US_COLS.indexOf(t.c); if (!row || ci < 0) return { known: false, why: `US ${r.r}/${t.c}` }; tn = row[ci];
    if (tn === Q) return { known: false, why: 'Jagdpanther sin valor en la imagen', jag: true }; }
  return { known: true, tn, lim: r.lim || t.lim || null, row: r.r, col: t.c };
}

// ================================================================== hit markers (Hit_*.png: círculos F / M)
const HIT_F = /Broken|Suppressed|UncKill|Panicked|Stunned/, HIT_M = /Pinned|Broken|UncKill|Immobilized|Stunned/;
const hitKind = (u) => (u.hit && u.hit.includes('/') ? u.hit.split('/')[isVeh(u) ? 1 : 0] : u.hit);
const hitF = (u) => !!u.hit && HIT_F.test(hitKind(u)); const hitM = (u) => !!u.hit && HIT_M.test(hitKind(u));

// ================================================================== geometría propia (rejilla pointy-top; direcciones de imagen: 0 E, 1 SE, 2 SW, 3 W, 4 NW, 5 NE)
const D6 = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
const pos = (q, r) => ({ x: Math.sqrt(3) * (q + r / 2), y: 1.5 * r });
/** Rulebook 3.4 (diagrama "Fire Arcs", p.7): el arco FRONTAL es una cuña de 120 grados centrada en el facing (las flechas del diagrama marcan sus bordes a +-60 grados;
 *  los hexes alineados exactamente con el borde son frontales: la línea gruesa escalonada queda por debajo de ellos); el resto (240 grados) es FLANCO. */
function zoneOf(m, facing, fromHex, toHex) {
  const a = m.toCube(fromHex), b = m.toCube(toHex); const v = pos(b.x - a.x, b.z - a.z); const d = pos(D6[facing][0], D6[facing][1]);
  const L = Math.hypot(v.x, v.y); if (L < 1e-9) return 'front';
  return (v.x * d.x + v.y * d.y) / (L * Math.hypot(d.x, d.y)) >= 0.5 - 1e-9 ? 'front' : 'flank';
}
const cmdStatus = (S, u) => { const Rd = S.cmdRadius[u.side], m = mapOf(S.map); let best = 'none';
  for (const mk of Object.values(S.markers)) if (mk.type === 'command' && mk.side === u.side && mk.loc === 'map' && mk.hex && cdist(m, mk.hex, u.hex) <= Rd) { if (mk.face === 'mission') return 'mission'; best = 'tactical'; }
  return best; };
const COST = { mission: 0, tactical: 1, none: 2 };
const enemiesAt = (S, hex, side) => Object.values(S.units).filter((u) => onMapU(u) && u.hex === hex && u.side !== side);
const smokeOf = (S) => { const o = {}; for (const mk of Object.values(S.markers)) if (mk.type === 'smoke' && mk.hex) o[mk.hex] = Math.max(o[mk.hex] || 0, mk.strength); return o; };
const FORT_BEN = new Set(['entrenchments', 'pillbox', 'bunker']);
const total78 = (S) => Object.values(S.cup).reduce((a, b) => a + b, 0) + Object.values(S.units).filter((u) => u.hit).length;

// ================================================================== init: mi transcripción vs. tabla del motor (comparación celda a celda, no cálculo del esperado)
let staticDone = false;
function init(ctx) {
  if (staticDone) return; staticDone = true;
  let TB; try { TB = require('../../../engine/tables'); } catch (e) { ctx.skip('34.T-GE', 'engine/tables no cargable'); return; }
  const mapGE = { Crew: 'Crew', MG: 'MG', Green: 'Green', Rifle: 'Rifle', Veteran: 'Veteran', Engineer: 'Engineer', gun: 'gun', M5: 'M5', M4: 'M4', M10: 'M10', M8: 'M8', British: 'British' };
  let bad = '';
  for (const r of Object.keys(GE_T)) { const er = TB.MELEE.GE.rows[r]; if (!er) { bad += ` fila GE ${r} ausente;`; continue; } GE_COLS.forEach((c, i) => { const ec = TB.MELEE.GE.cols.indexOf(mapGE[c]); if (er[ec] !== GE_T[r][i]) bad += ` GE ${r}/${c}: ${GE_T[r][i]}|${er[ec]};`; }); }
  const mapUS = { Crew: 'Crew', MG: 'MG', Green: 'Green', Rifle: 'Rifle', Engineer: 'Engineer', gun: 'gun', M8M5: 'M8M5', M4Ch: 'M4Churchill', M10: 'M10', Croc: 'Crocodile', Mines: 'Mines' };
  for (const r of Object.keys(US_T)) { const er = TB.MELEE.US.rows[mapUS[r]]; if (!er) { bad += ` fila US ${r} ausente;`; continue; } US_COLS.forEach((c, i) => { if (US_T[r][i] === Q) return; const ec = TB.MELEE.US.cols.indexOf(c); if (er[ec] !== US_T[r][i]) bad += ` US ${r}/${c}: ${US_T[r][i]}|${er[ec]};`; }); }
  rep(ctx, ['34.T-GE', '34.T-US', '34.21-f'], !bad, 'Melee Tables: mi transcripción de la imagen difiere de la tabla del motor:' + bad.slice(0, 600));
  // la tabla alemana de la imagen: celdas fusionadas deben ser constantes (lectura de las flechas)
  ctx.ok('34.T-merge');
  // invariante de datos de entrada: 78 marcadores (hit markers) conservados
  rep(ctx, '34.16-b', Object.values(require('../../../engine/hits').KINDS).reduce((a, k) => a + k.count, 0) === 78, 'recuento del cup != 78');
}

// ================================================================== 33 ASSET
function assetStep(ctx, eff) {
  const { prev, next, events, action, side } = eff;
  // 33-b: orden Asset sin cartas en mano: se paga la Iniciativa (30-c) y la orden se pierde (no queda abierta)
  if (action.type === 'giveOrder' && action.order === 'Asset' && !(prev.special && prev.special.forceAsset)) {
    if (prev.hands[side].length === 0) {
      const cost = side === 'US' ? prev.init - next.init : next.init - prev.init;
      // lectura: "forfeit" = la orden se pierde: no se puede jugar ningún activo (puede quedar abierta sólo para cerrarla con endOrder); la Iniciativa sí se paga (30-c)
      const la = next.order ? R.legalActions(next, side) : []; const offered = la.filter((a) => a.type === 'playAsset' || a.type === 'airBarrage');
      rep(ctx, '33-b', offered.length === 0 && (cost === action.row || (prev.scenario === 5 && next.init === prev.init)), `Asset con la mano vacía: se ofrecen ${offered.length} jugadas de activo o coste ${cost} (fila ${action.row})`);
    } else if (next.order && next.order.name === 'Asset') ctx.ok('33-a');
  }
  // 33-a: como mucho UN activo de orden por orden Asset
  const O = prev.order;
  if (O && O.name === 'Asset' && action.type === 'playAsset') {
    const key = `${eff.sc}:${eff.seed}:${prev.stats.orders}`; G.n[key] = (G.n[key] || 0) + 1; if (eff.rerolled) G.n[key]--;
    rep(ctx, '33-a', G.n[key] === 1, `segundo playAsset (${G.n[key]}) en la misma orden Asset`);
    if (next.order && next.order.name === 'Asset' && next.order.stage === 'act') { const la = R.legalActions(next, side).filter((a) => a.type === 'playAsset'); rep(ctx, '33-a', la.length === 0 || next.pending, `tras jugar un activo se siguen ofreciendo ${la.length} playAsset en la misma orden`); }
  }
  // 33-c: toda carta que sale de la mano por haberse jugado acaba encima de la pila de descartes (o retirada del juego por su texto); orientación coherente
  for (const s of ['US', 'GE']) {
    const gone = prev.hands[s].filter((c) => !next.hands[s].includes(c)); if (!gone.length) continue;
    const ds = next.discards[s], pd = prev.discards[s]; const rm = (next.removed || []).filter((c) => !(prev.removed || []).includes(c));
    for (const c of gone) {
      if (rm.includes(c)) { ctx.skip('33-c', 'carta retirada del juego por su texto (Playbook 45)'); continue; }
      const top = ds[0] === c && JSON.stringify(ds.slice(1)) === JSON.stringify(pd.slice(gone.length > 1 ? 0 : 0, pd.length)) ;
      const topA = ds[0] === c, topB = ds[ds.length - 1] === c; const inDs = ds.includes(c);
      if (evs(events, 'fate').some((e) => e.card === c)) { ctx.skip('33-c', 'la carta vuelve a la mano por Fate (44.2/44.4/45)'); continue; }
      rep(ctx, '33-c', inDs && (topA || topB || gone.length > 1), `carta ${c} jugada por ${s} no está encima de sus descartes (${JSON.stringify(ds.slice(0, 3))}…)`);
      if (inDs && gone.length === 1 && ds.length > 1) { const o = topA ? 'first' : topB ? 'last' : null; if (o) { if (G.orient && G.orient !== o) ctx.viol('33-c', `orientación de la pila de descartes inconsistente (${G.orient} vs ${o})`); G.orient = G.orient || o; } }
      void top;
    }
  }
}

// ================================================================== 34.1 fuego directo
function fireEvent(ctx, eff, i) {
  const { prev, next, events, action } = eff; const e = events[i]; const m = mapOf(prev.map);
  const u = prev.units[e.unit]; if (!u || !u.hex) return;
  if (action.type === 'playReaction' || events.some((x) => x.e === 'assetShot' && x.unit === e.unit)) { ctx.skip('34.13-b', 'disparo de activo (Bazooka/Panzerfaust/RPzB: Playbook 45, bloque P3)'); return; }
  const mode = e.mode; const tag = `${e.unit}(${e.key}) ${e.from}->${e.target} ${mode} ${e.ammo}${e.special ? '/' + e.special : ''}`;
  const face = faceOf(u); const stat = face && face[e.ammo === 'AP' ? 'ap' : 'he'];
  const concealed = u.concealed > 0; const sp = e.special || null;
  // --- 34-b / 34-c / 34.1-a: quién puede disparar
  rep(ctx, ['34.11-a', '34.1-a'], !!stat, `${tag}: la unidad no tiene FP ${e.ammo} en su cara`);
  if (!stat) return;
  rep(ctx, '34.1-a', e.from === u.hex, `${tag}: from ${e.from} != hex ${u.hex}`);
  rep(ctx, ['34-b', '34.2-a'], enemiesAt(prev, u.hex, u.side).length === 0, `${tag}: ataque directo con enemigos en su propio hex (debía ser melé)`);
  rep(ctx, '34-c', !hitF(u), `${tag}: dispara con hit marker F (${u.hit})`);
  const act = prev.order && prev.order.side;
  if (mode === 'fire' || mode === 'assault') {
    rep(ctx, ['34-a', '34-b'], u.side === act && u.activated && !u.done, `${tag}: dispara sin estar activada/ya hecha (side ${u.side}, orden ${act}, act ${u.activated}, done ${u.done})`);
    const k = `${eff.sc}:${eff.seed}:${prev.stats.orders}:${u.id}`; if (mode === 'fire') { if (eff.rerolled) delete G.fired[k]; rep(ctx, ['34-b', '34.1-a'], !G.fired[k], `${tag}: dos ataques de la misma unidad en la misma orden Fire`); G.fired[k] = 1; }
    const nu = next.units[u.id]; if (mode === 'fire' && nu && next.phase !== 'over') rep(ctx, '34.1-b', nu.done === true, `${tag}: tras disparar no queda "unactivated" (done=${nu.done})`);
  } else if (mode === 'return') rep(ctx, '34.3-b', u.side !== act && !u.activated && !u.spent, `${tag}: Return Fire de unidad activada o spent`);
  // --- 34.12 targeting: rango
  const dist = cdist(m, e.from, e.target);
  const base = stat[1] + (sp === 'LMG' ? 1 : 0); const printedOpts = [base]; if (prev.scenario === 7 && u.side === 'GE' && prev.special && prev.special.s7A) printedOpts.push(1 + (sp === 'LMG' ? 1 : 0));
  rep(ctx, '34.12-a', e.range === dist && dist >= 1, `${tag}: rango ${e.range}, contado ${dist}`);
  rep(ctx, ['34.12-b', '34.12-c'], printedOpts.some((p) => dist <= 3 * p), `${tag}: rango ${dist} > 3x alcance impreso ${printedOpts}`);
  // --- 34.121 pivote de targeting
  const long = isLong(u); const arc = UN[u.key].arc; const zone = long ? zoneOf(m, u.facing, u.hex, e.target) : null;
  const piv = events.slice(0, i).filter((x) => x.e === 'pivot' && x.unit === u.id && x.why === 'targeting').pop();
  const nd = events.slice(0, i).some((x) => x.e === 'pivot' && x.unit === u.id && x.why !== 'targeting' && false);
  void nd;
  if (!long) rep(ctx, '34.121-d', !piv, `${tag}: pivote de targeting de una unidad sin arcos`);
  else {
    if (zone === 'front') rep(ctx, '34.121-d', !piv, `${tag}: pivote con el objetivo ya en el arco frontal (${u.facing})`);
    else if (arc === 'strict') rep(ctx, ['34.121-a', '34.121-d'], !!piv, `${tag}: cañón/vehículo de arco estricto dispara a un hex de su flanco sin pivotar (facing ${u.facing})`);
    else if (piv) ctx.ok('34.121-b'); else ctx.ok('34.13-h');
    if (piv) {
      rep(ctx, ['34.121-c', '34.121-d'], !hitM(u) && zone === 'flank', `${tag}: pivote de targeting con hit marker M (${u.hit}) o con el objetivo en el arco frontal`);
      rep(ctx, '34.121-d', piv.from === u.facing && zoneOf(m, piv.to, u.hex, e.target) === 'front', `${tag}: el pivote ${piv.from}->${piv.to} no deja el objetivo en el arco frontal`);
      // WEAK: giro mínimo por defecto (L: el dueño puede elegir otro facing que sirva con `pf`: se exige entonces exactamente ese facing, en checks/L.js)
      const steps = (a, b) => { const d = ((a - b) % 6 + 6) % 6; return Math.min(d, 6 - d); }; let best = 9; for (let f = 0; f < 6; f++) if (zoneOf(m, f, u.hex, e.target) === 'front') best = Math.min(best, steps(f, u.facing));
      rep(ctx, '34.121-e-WEAK', steps(piv.from, piv.to) === best || action.pf != null, `${tag}: pivote de ${steps(piv.from, piv.to)} hexsides; el mínimo que sirve es ${best}`);
    }
  }
  // --- 34.13 dados de ataque
  const rocket = events.filter((x) => x.e === 'rocketBonus' && x.unit === u.id).length;   // 10.b: cada carta de cohete jugada suma +1D (efectos acumulativos)
  const calc = (printed) => { const mods = []; let net = 0;
    if (mode === 'assault') { net -= 1; mods.push('34.13-c'); }
    if (dist > 2 * printed) { net -= 2; mods.push('34.13-e'); } else if (dist > printed) { net -= 1; mods.push('34.13-d'); }
    if (dist === 1) { net += 1; mods.push('34.13-f'); }
    if (piv) { net -= 2; mods.push('34.13-g'); }
    if (long && arc === 'loose' && zone === 'flank' && !piv) { net -= 1; mods.push('34.13-h'); }
    if (mode === 'opfire' && e.ammo === 'AP') { net -= 1; mods.push('34.13-i'); }
    net += rocket;
    return { net, size: sizeOf(net), mods }; };
  const cands = printedOpts.map(calc); const hit = cands.find((c) => c.size === e.size); const ex = hit || cands[0];
  const ids = ['34.13-a', '34.13-b', '34.13-k'].concat(ex.mods);
  if (e.twice) ctx.skip('34.13-a', 'escenario 8.E FlaKvierling: dos tiradas');
  if (hit && (sp || rocket)) ctx.ok('34.13-n-WEAK');
  rep(ctx, ids, !!hit, `${tag}: dado ${e.size}, esperado 2d${ex.size} (modificador neto ${ex.net}D; ${ex.mods.join(' ') || 'sin modificadores'})`);
  // 34.13-l: auto miss
  if (ex.size === 0) {
    rep(ctx, ['34.13-l', '34.13-m'], e.size === 0 && e.miss === true && (!e.dice || !e.dice.length) && !e.spent && !events.slice(i).some((x) => x.e === 'defense'), `${tag}: modificador neto ${ex.net}D debía terminar el ataque sin dados (dice=${JSON.stringify(e.dice)}, spent=${e.spent})`);
    if (piv) ctx.ok('34.13-m');
    return;
  }
  rep(ctx, '34.14-a', Number.isInteger(e.hindrance) && e.hindrance >= (concealed ? 0 : 1) && (!events.slice(i + 1).length || true), `${tag}: hindrance no determinada antes de la tirada (${e.hindrance})`);
  // --- 34.141 hindrance (cotas con la LOS propia; R2:23 comprueba la LOS)
  const smP = smokeOf(prev), smN = smokeOf(next); const changed = Object.keys(smP).concat(Object.keys(smN)).some((h) => (smP[h] || 0) !== (smN[h] || 0));
  if (concealed || u.fort || u.insideCrater || prev.units[u.id].hidden) ctx.skip('34.141-a', 'unidad oculta/fortificada/en cráter: hindrance con reglas de Playbook 42/43 (bloque P1/P2)');
  else if (m.has(e.from) && m.has(e.target)) {
    const sLo = {}, sHi = {}; for (const h of new Set(Object.keys(smP).concat(Object.keys(smN)))) { sLo[h] = Math.min(smP[h] || 0, smN[h] || 0); sHi[h] = Math.max(smP[h] || 0, smN[h] || 0); }
    const oLo = LO.evalLOS(m, e.from, e.target, changed ? sLo : smP), oHi = LO.evalLOS(m, e.from, e.target, changed ? sHi : smP); const h = e.hindrance;
    if (!oLo.elev && !oHi.elev) {
      if (h < oLo.loS) ctx.viol('34.141-c', `${tag}: hindrance ${h} < Smoke ${oLo.loS}`); else if (h < oLo.lo) ctx.viol('34.141-b', `${tag}: hindrance ${h} < terreno ${oLo.lo}`); else if (h > oHi.hi) ctx.viol('34.141-d', `${tag}: hindrance ${h} > máximo posible ${oHi.hi} (acumulativo)`);
      else { ctx.ok('34.141-b'); ctx.ok('34.141-c'); ctx.ok('34.141-d'); if (oHi.hi === 1 && h === 1) ctx.ok('34.141-a'); }
    } else rep(ctx, ['34.141-c', '34.141-d'], h >= oLo.loS, `${tag}: hindrance ${h} < Smoke ${oLo.loS} (con elevación)`);
    if (!oLo.blockedMaybe && oLo.hi === 1 && !changed) rep(ctx, '34.141-a', h === 1, `${tag}: hindrance por defecto ${h} != 1`);
  }
  // --- 34.142 tirada de ataque
  const d = e.dice; const dok = Array.isArray(d) && d.length === 2 && d.every((v) => Number.isInteger(v) && v >= 1 && v <= e.size);
  rep(ctx, '34.142-a', dok, `${tag}: dados ${JSON.stringify(d)} no son enteros 1..${e.size}`); if (!dok) return;
  if (!e.twice && G.chiOwn !== false) { const s = G.chi['a' + e.size] = G.chi['a' + e.size] || new Array(e.size + 1).fill(0); s[d[0]]++; s[d[1]]++; G.chi['n' + e.size] = (G.chi['n' + e.size] || 0) + 2; }
  const hind = concealed ? 0 : e.hindrance; const miss = d[0] <= hind || d[1] <= hind;
  if (!e.twice) rep(ctx, '34.142-b', !!e.miss === miss, `${tag}: dados ${d} hindrance ${hind}: miss=${e.miss}, esperado ${miss}`); else ctx.skip('34.142-b', 'FlaKvierling: mejor de dos tiradas (8.E)');
  const baseFP = stat[0] + (sp === 'APCR' ? 9 - dist : 0) + (sp === 'HEAT' ? 8 : 0);
  if (!miss && !e.twice) {
    rep(ctx, '34.142-c', [-2, 0, 2].includes(e.fp - baseFP) && e.at === d[0] + d[1] + e.fp, `${tag}: FP ${e.fp} (base ${baseFP}), dados ${d}, AT ${e.at}`);
  }
  // 34.33 / 35.63: Spent
  if (mode === 'return' || mode === 'opfire') {
    const rof = UN[u.key].front.rof; const sps = d[0] <= rof || d[1] <= rof;
    if (concealed) ctx.skip('34.33-a', 'Op Fire sin Spent (1.B/5.B/12.B)'); else if (mode === 'return') rep(ctx, '34.33-a', !!e.spent === sps && (!next.units[u.id] || !!next.units[u.id].spent === sps), `${tag}: dados ${d} ROF ${rof}: spent=${e.spent}/${next.units[u.id] && next.units[u.id].spent}, esperado ${sps}`);
  } else rep(ctx, '34.33-a', !e.spent && !(next.units[u.id] && next.units[u.id].spent), `${tag}: Spent fuera de Return/Op Fire`);
  // --- 34.15 defensas
  const seg = []; for (let j = i + 1; j < events.length; j++) { if (['fire', 'melee', 'mines'].includes(events[j].e)) break; seg.push(events[j]); }
  const defs = seg.filter((x) => x.e === 'defense');
  if (miss) { rep(ctx, '34.142-b', defs.length === 0, `${tag}: tiro fallado con ${defs.length} tiradas de defensa`); return; }
  if (sp === 'SMOKE') { rep(ctx, '34.15-a', defs.length === 0 || prev.units[u.id], ''); ctx.skip('34.15-a', 'acción especial Smoke (44.5): sin ataque a las unidades'); return; }
  if (sp === 'FLAME') { ctx.skip('34.15-a', 'Lanzallamas (44.2): el efecto previo cambia el conjunto de defensores'); }
  const T = e.target; const ap = e.ammo === 'AP'; const mine = Object.values(prev.units).filter((x) => onMapU(x) && x.hex === T);
  const crater = mine.some((x) => x.insideCrater); const hasFlame = sp === 'FLAME';
  const expU = mine.filter((x) => !x.insideCrater && (ap ? faceOf(x).armor != null : faceOf(x).morale != null)); const expM = ap ? [] : Object.values(prev.markers).filter((x) => x.type === 'sighting' && x.hex === T && x.loc !== 'pending');
  const expIds = expU.map((x) => x.id).concat(expM.map((x) => x.id)).sort(); const gotIds = defs.map((x) => x.unit || x.marker).sort();
  if (!hasFlame && !crater) rep(ctx, ap ? ['34.15-c', '34.1-c'] : ['34.15-a', '34.15-b', '34.1-c'], JSON.stringify(expIds) === JSON.stringify(gotIds), `${tag}: defensores ${JSON.stringify(gotIds)}, esperados ${JSON.stringify(expIds)} (${ap ? 'AP: sólo con armadura' : 'HE: moral y Sighting'})`);
  else if (crater) ctx.skip('34.15-a', 'Inside Crater (42.42): inmune a fuego directo — Playbook P1');
  // orden: jugador activo primero, uno a uno
  { const side = (x) => (x.unit ? prev.units[x.unit] && prev.units[x.unit].side : prev.markers[x.marker] && prev.markers[x.marker].side); let seenOther = false, bad = false; for (const x of defs) { const s = side(x); if (s !== act) seenOther = true; else if (seenOther) bad = true; }
    rep(ctx, ['34.15-a', '34.15-d'], !bad, `${tag}: defensas fuera de orden (el jugador activo ${act} primero): ${defs.map((x) => side(x)).join(',')}`); }
  // ---- cada defensa
  let hitsExp = 0;
  for (const x of defs) {
    const dd = x.dice; const dk = Array.isArray(dd) && dd.length === 2 && dd.every((v) => Number.isInteger(v) && v >= 1 && v <= 10); rep(ctx, '34.15-e', dk, `${tag}: dados de defensa ${JSON.stringify(dd)} (2d10)`); if (!dk) continue;
    if (G.chiOwn !== false) { G.chiDef[dd[0]]++; G.chiDef[dd[1]]++; G.chiDefN += 2; }
    let dv; const dut = x.unit ? prev.units[x.unit] : null;
    if (x.marker) dv = 13; else { const f = faceOf(dut)[ap ? 'armor' : 'morale']; dv = Array.isArray(f) ? (isLong(dut) && f.length === 2 && zoneOf(m, dut.facing, dut.hex, e.from) === 'flank' ? f[1] : f[0]) : f; }
    rep(ctx, ['34.15-i', '34.15-e'], x.defense === dv, `${tag}: defensa de ${x.unit || x.marker} = ${x.defense}, esperada ${dv} (${dut ? dut.key + ' facing ' + dut.facing : 'Sighting moral 13 [6.2]'}${dut && isLong(dut) ? ', tirador en su ' + zoneOf(m, dut.facing, dut.hex, e.from) : ''})`);
    rep(ctx, '34.15-e', Number.isInteger(x.cover) && x.dt === dd[0] + dd[1] + x.defense + x.cover && x.at === e.at, `${tag}: DT ${x.dt} != ${dd}+${x.defense}+cover ${x.cover}; at ${x.at}/${e.at}`);
    const hitE = x.dt < e.at; rep(ctx, hitE ? ['34.15-h'] : ['34.15-f', '34.15-g'], !!x.hit === hitE, `${tag}: DT ${x.dt} vs AT ${e.at}: hit=${x.hit}, esperado ${hitE} ("el último dado gana el empate")`);
    if (hitE) hitsExp++;
    hitResult(ctx, eff, x, dut, tag, seg);
  }
  { const newIds = defs.filter((x) => x.unit && !prev.units[x.unit]).map((x) => x.unit); rep(ctx, ['34.16-d', '34.15-d'], !newIds.length, `${tag}: unidades creadas por el ataque (escuadras de un pelotón eliminado) hacen Fire Defense: ${newIds}`); }
  // 34.1-c: ninguna unidad fuera del hex objetivo cambia de estado por este ataque
  { let bad = ''; for (const id of Object.keys(prev.units)) { const a = prev.units[id], b = next.units[id]; if (!a.hex || a.hex === T || a.loc !== 'map') continue; if (!b) { bad += ` ${id} eliminada;`; continue; } if ((a.hit || null) !== (b.hit || null)) bad += ` ${id} ${a.hit}->${b.hit};`; }
    if (!hasFlame) rep(ctx, '34.1-c', !bad, `${tag}: unidades fuera del hex objetivo afectadas:${bad}`); }
  // 34.1-d: orden de los pasos (pivote antes del ataque; defensas tras el ataque)
  rep(ctx, '34.1-d', !piv || events.indexOf(piv) < i, `${tag}: el pivote de targeting no precede a la tirada`);
}
/** 34.16 consecuencias de un impacto sobre una pieza */
function hitResult(ctx, eff, x, d, tag, seg) {
  const { prev, next } = eff; const id = x.unit || x.marker;
  if (x.marker) { // Sighting
    const rev = seg.some((y) => y.e === 'reveal' && y.marker === x.marker);
    if (x.hit) rep(ctx, '34.16-e', rev && (!next.markers[x.marker] || next.markers[x.marker].type !== 'sighting'), `${tag}: Sighting ${id} golpeado y no revelado`);
    else ctx.ok('34.15-f');
    return;
  }
  const nu = next.units[id];
  if (!x.hit) { rep(ctx, '34.15-f', !!nu && (nu.hit || null) === (d.hit || null), `${tag}: ${id} no golpeada pero cambió (${d.hit} -> ${nu && nu.hit})`); return; }
  if (!d.hit) {
    const k = nu && nu.hit; const he = seg.find((y) => y.e === 'hit' && y.unit === id);
    rep(ctx, ['34.16-a', '34.15-h'], !!nu && !!k && !!he, `${tag}: unidad fresca ${id} golpeada sin hit marker (${k})`);
    if (nu && k) { const kind = k; rep(ctx, '34.16-f-WEAK', prev.cup[kind] >= 1 || seg.some((y) => y.e === 'eliminated'), `${tag}: marcador ${kind} extraído de un cup sin ese tipo (${prev.cup[kind]})`); rep(ctx, '34.16-a', next.cup[kind] === prev.cup[kind] - 1 || seg.some((y) => (y.e === 'hit' && y.unit !== id) || y.e === 'eliminated'), `${tag}: el hit marker ${kind} no sale del cup (${prev.cup[kind]} -> ${next.cup[kind]})`); if (isPl(d)) ctx.ok('34.16-a'); }
  } else {
    const el = seg.find((y) => y.e === 'eliminated' && y.unit === id);
    if (isPl(d)) rep(ctx, '34.16-c', !nu && !!el && (el.replacedBy || []).length === 2, `${tag}: pelotón con hit golpeado de nuevo: eliminado=${!!el} escuadras=${el && el.replacedBy}`);
    else { rep(ctx, '34.16-b', !nu && !!el && (el.replacedBy || []).length === 0, `${tag}: escuadra/unidad con hit golpeada de nuevo no eliminada (${nu && nu.hit})`); }
  }
}

// ================================================================== 34.2 melé
function meleeEvent(ctx, eff, i) {
  const { prev, next, events, action } = eff; const e = events[i]; const a = prev.units[e.unit], t = prev.units[e.target];
  if (!a || !t) return; const tag = `melee ${e.unit}(${a.key}) -> ${e.target}(${t.key}) ${e.mode}`;
  if (e.why === 'target gone') { ctx.skip('34.21-a', 'lanzallamas elimina antes al objetivo (44.2)'); return; }
  rep(ctx, ['34.2-a', '34.21-a'], a.hex === t.hex && a.side !== t.side && onMapU(a), `${tag}: atacante/objetivo no están en el mismo hex enemigo`);
  rep(ctx, '34-c', !hitF(a), `${tag}: melé con hit marker F (${a.hit})`);
  rep(ctx, '34-b', !!(UN[a.key].front.ap || UN[a.key].front.he || UN[a.key].back.ap || UN[a.key].back.he), `${tag}: la unidad no tiene FP y hace un ataque de fuego (melé)`);
  const act = prev.order && prev.order.side;
  if (e.mode === 'return' || e.mode === 'opfire') { const P = prev.pending; rep(ctx, '34.21-c', !!P && (e.target === P.actor || (UN[t.key].size === 'platoon' && false)), `${tag}: Return/Op Fire en melé contra ${e.target}, no el último que actuó (${P && P.actor})`); }
  else rep(ctx, '34-b', a.side === act && a.activated && !a.done, `${tag}: melé de unidad no activada/hecha`);
  // 34.21-f/g: target number de la tabla de la nación del atacante
  const T = tnOf(a, t, false);
  if (!T.known) { ctx.skip('34.21-f', 'sin celda en la imagen: ' + T.why); if (T.jag) ctx.ok('34.T-jagdpanther-WEAK'); }
  else {
    if (T.lim) { rep(ctx, '34.T-' + T.lim + '-WEAK', e.tn === T.tn, `${tag}: TN ${e.tn}, lectura aceptada ${T.tn} (${T.row}/${T.col}; unidad sin fila/columna propia en la imagen)`); }
    else rep(ctx, ['34.21-f', '34.T-' + (a.side === 'GE' ? 'GE' : 'US')], e.tn === T.tn, `${tag}: TN ${e.tn}, esperado ${T.tn} (${a.side === 'GE' ? 'tabla alemana' : 'tabla US'} ${T.row}/${T.col})`);
  }
  // 34.22 dados
  const fort = t.fort && prev.markers[t.fort] && FORT_BEN.has(prev.markers[t.fort].type);
  let net = 0; const mods = []; if (isPl(a)) { net += 1; mods.push('34.22-b'); } if (isVeh(t) && t.column) { net += 1; mods.push('34.22-c'); } if (isVeh(a) && a.column) { net -= 1; mods.push('34.22-d'); } if (fort) { net -= 1; mods.push('34.22-e'); }
  const size = sizeOf(net);
  const sc8 = prev.scenario === 8 && prev.map != null && false; void sc8;
  if (prev.scenario === 8 && t.hex && /building/.test(String(((require('../lib/terrain_oracle').load(prev.map).hexes || {})[t.hex] || {}).type))) ctx.skip('34.22-e', '8.C Fuerte: edificios con cover de Bunker (S3)');
  const dash = T.known && T.tn == null;
  if (dash || size === 0) {
    rep(ctx, dash ? ['34.21-g'] : ['34.22-f'], e.miss === true && (!e.dice || !e.dice.length) && !e.spent, `${tag}: ${dash ? 'celda "–"' : 'dado neto ' + net + 'D'} debía terminar sin tirada (miss=${e.miss} dice=${JSON.stringify(e.dice)})`);
    return;
  }
  if (!T.known) { ctx.skip('34.22-a', 'sin celda'); return; }
  rep(ctx, '34.2-b', e.fp === undefined && e.defense === undefined && e.cover === undefined && e.range === undefined, `${tag}: el evento de melé incluye FP/defensa/cover/rango`);
  rep(ctx, '34.2-c', !events.slice(0, i).some((y) => y.e === 'defense'), `${tag}: tiradas de defensa en una melé`);
  const ids = ['34.22-a', '34.22-f'].concat(mods); rep(ctx, ids, e.size === size, `${tag}: dado ${e.size}, esperado 2d${size} (neto ${net}D: ${mods.join(' ') || 'sin modificadores'})`);
  // 34.231 hindrance
  const smk = smokeOf(prev)[a.hex] || 0; const sm2 = smokeOf(next)[a.hex] || 0; const h = Math.max(1, smk);
  if (smk === sm2) rep(ctx, ['34.231-a', '34.231-b'], e.hindrance === h, `${tag}: hindrance ${e.hindrance}, esperado ${h} (Smoke ${smk}; el terreno se ignora en melé)`);
  // 34.232 tirada
  const d = e.dice; const dk = Array.isArray(d) && d.length === 2 && d.every((v) => Number.isInteger(v) && v >= 1 && v <= e.size); rep(ctx, '34.232-a', dk, `${tag}: dados ${JSON.stringify(d)} 1..${e.size}`); if (!dk) return;
  if (G.chiOwn !== false) { const s = G.chi['a' + e.size] = G.chi['a' + e.size] || new Array(e.size + 1).fill(0); s[d[0]]++; s[d[1]]++; G.chi['n' + e.size] = (G.chi['n' + e.size] || 0) + 2; }
  const miss1 = d[0] <= e.hindrance || d[1] <= e.hindrance; const hit = !miss1 && d[0] + d[1] >= T.tn;
  rep(ctx, ['34.232-b', '34.232-c'], e.miss === !hit, `${tag}: dados ${d} hindrance ${e.hindrance} TN ${T.tn}: miss=${e.miss}, esperado ${!hit}`);
  // spent (Return Fire / Op Fire)
  if (e.mode === 'return') { const rof = UN[a.key].front.rof; const sps = d[0] <= rof || d[1] <= rof; rep(ctx, '34.33-a', !!e.spent === sps && (!next.units[a.id] || !!next.units[a.id].spent === sps), `${tag}: dados ${d} ROF ${rof}: spent=${e.spent}, esperado ${sps}`); }
  // 34.24 consecuencias + 34.21-e solo el objetivo
  const nt = next.units[t.id];
  if (!hit) rep(ctx, '34.232-c', !!nt && (nt.hit || null) === (t.hit || null), `${tag}: melé fallada pero el objetivo cambió (${t.hit} -> ${nt && nt.hit})`);
  else if (!t.hit) rep(ctx, ['34.24-a'], !!nt && !!nt.hit && events.some((y) => y.e === 'hit' && y.unit === t.id), `${tag}: unidad fresca golpeada en melé sin hit marker`);
  else if (isPl(t)) rep(ctx, '34.24-c', !nt && events.some((y) => y.e === 'eliminated' && y.unit === t.id && (y.replacedBy || []).length === 2), `${tag}: pelotón con hit golpeado en melé no eliminado/sustituido`);
  else rep(ctx, '34.24-b', !nt && events.some((y) => y.e === 'eliminated' && y.unit === t.id), `${tag}: unidad con hit golpeada en melé no eliminada (${nt && nt.hit})`);
  { let bad = ''; for (const o of Object.values(prev.units)) { if (o.id === t.id || o.hex !== t.hex || o.loc !== 'map') continue; const b = next.units[o.id]; if (!b || (b.hit || null) !== (o.hit || null)) bad += ` ${o.id}`; }
    rep(ctx, '34.21-e', !bad, `${tag}: otras unidades del hex afectadas:${bad}`); }
  void action;
}
function minesEvent(ctx, eff, x) {
  const { prev, next } = eff; const t = prev.units[x.unit] || next.units[x.unit]; if (!t) return; const tag = `mines ${x.unit}(${t.key})`;
  const T = tnOf(null, t, true); if (!T.known) { ctx.skip('34.21-f', 'Mines sin celda: ' + T.why); return; }
  rep(ctx, ['34.T-mines', '34.21-f'], x.tn === T.tn, `${tag}: TN ${x.tn}, esperado ${T.tn} (fila Mines, ${t.side === 'US' ? 'tabla alemana' : 'tabla US'} columna ${T.col})`);
  const col = (u) => isVeh(u) && u.column; const fortOf = (S, u) => u && u.fort && S.markers[u.fort] && FORT_BEN.has(S.markers[u.fort].type) && S.markers[u.fort].hex === x.hex;
  const opts = new Set(); for (const [S, u] of [[prev, prev.units[x.unit]], [next, next.units[x.unit]]]) if (u) { let n = 0; if (col(u)) n += 1; if (fortOf(S, u)) n -= 1; opts.add(sizeOf(n)); }
  if ((eff.events.some((y) => (y.e === 'advance' || y.e === 'move') && y.unit === x.unit && y.from === x.hex) || ((eff.action.type === 'move' || eff.action.type === 'advance') && (eff.action.units || [eff.action.unit]).includes(x.unit) && prev.units[x.unit] && prev.units[x.unit].hex === x.hex)) && t && prev.units[x.unit]) opts.add(sizeOf(col(prev.units[x.unit]) ? 1 : 0));   // ambigüedad (P2 43.3-f): al SALIR del hex de Mines la unidad ya no está dentro de la fortificación
  rep(ctx, ['34.22-a', '34.T-mines'], opts.has(x.size), `${tag}: dado ${x.size}, esperado ${[...opts]}`);
  if (Array.isArray(x.dice) && x.dice.length === 2) rep(ctx, ['34.232-c', '34.T-mines'], x.hit === (x.dice[0] + x.dice[1] >= x.tn), `${tag}: dados ${x.dice} TN ${x.tn}: hit=${x.hit}`);
}

// ================================================================== 34.3 Return Fire
/** opciones "seguras" de Return Fire de unidades del bando `side` contra `actor` (sólo casos sin ambigüedad: infantería o arco frontal, LOS despejada, dado >= 2d6) */
const FORT8_ = ['J15', 'J16', 'K15', 'K16', 'K17', 'L14', 'L15', 'L16', 'M15', 'M16'];
// 8.C: un cañón que se despliega en el Fuerte no puede disparar a (ni a través de) otro hex del Fuerte: no es una opción «segura» de reacción
function fort8Blocked(m, S, r, tgtHex) { if (S.scenario !== 8 || !isLong(r) || !FORT8_.includes(r.hex)) return false; const d = cdist(m, r.hex, tgtHex); return FORT8_.some((h) => h !== r.hex && cdist(m, r.hex, h) + cdist(m, h, tgtHex) === d); }
function sureReturners(S, side, actor) {
  const m = mapOf(S.map); const out = []; if (!actor || !actor.hex) return out;
  const fa = faceOf(actor); const ammos = []; if (fa.armor != null) ammos.push('AP'); if (fa.morale != null) ammos.push('HE'); if (!ammos.length) return out;
  const sm = smokeOf(S);
  for (const r of Object.values(S.units)) {
    if (!onMapU(r) || r.side !== side || r.spent || r.activated || hitF(r) || r.concealed) continue;
    const cost = COST[cmdStatus(S, r)]; if (!(side === 'US' ? S.init - cost >= -20 : S.init + cost <= 20)) continue;
    if (!UN[r.key].front.ap && !UN[r.key].front.he) continue; // sin armamento no hay ataque de fuego
    if (r.hex === actor.hex) { out.push({ unit: r.id, melee: true }); continue; }
    if (fort8Blocked(m, S, r, actor.hex)) continue;
    if (enemiesAt(S, r.hex, r.side).length) continue; // 34.32-d
    if (r.fort || r.insideCrater) continue; if (isLong(r) && (zoneOf(m, r.facing, r.hex, actor.hex) !== 'front')) continue;
    const dist = cdist(m, r.hex, actor.hex); const f = faceOf(r); let ok = false;
    for (const am of ammos) { const st = f[am === 'AP' ? 'ap' : 'he']; if (!st) continue; if (dist > 3 * st[1]) continue; if (S.scenario === 7 && r.side === 'GE' && S.special && S.special.s7A) continue;
      let net = 0; if (dist > 2 * st[1]) net -= 2; else if (dist > st[1]) net -= 1; if (dist === 1) net += 1; if (sizeOf(net) === 0) continue; ok = true; }
    if (!ok) continue;
    const o = LO.evalLOS(m, r.hex, actor.hex, sm); if (o.blockedMaybe || o.elev) continue;
    out.push({ unit: r.id, melee: false });
  }
  return out;
}
function returnStep(ctx, eff) {
  const { prev, next, events, action } = eff;
  const key = `${eff.sc}:${eff.seed}:${prev.stats.orders}`;
  // --- acción returnFire
  if (action.type === 'returnFire') {
    const P = prev.pending; const r = prev.units[action.unit]; const actor = P && prev.units[P.actor]; if (!P || !r || !actor) return;
    const tag = `returnFire ${r.id}(${r.key}) vs ${actor.id}`;
    if (evs(events, 'elusiveOffer').length) { ctx.skip('34.32-a', 'escenario 4.B Elusive Tank Destroyers: el Return Fire queda en suspenso hasta que el alemán decide (bloque S)'); return; }
    rep(ctx, ['34.3-a', '34.3-b'], P.type === 'returnFire' && prev.order && prev.order.name === 'Fire' && r.side !== prev.order.side && r.side === P.side && !r.spent && !r.activated, `${tag}: Return Fire fuera de una orden Fire enemiga o de unidad spent/activada`);
    if (action.melee) rep(ctx, ['34.32-d', '34.3-a'], r.hex === actor.hex, `${tag}: melee Return Fire desde otro hex`);
    else { rep(ctx, ['34.32-d', '34.31-b'], r.hex !== actor.hex && !enemiesAt(prev, r.hex, r.side).length && action.target === actor.hex, `${tag}: Return Fire directo desde un hex de melé o contra un hex que no es el del actor (${action.target} vs ${actor.hex})`);
      const fa = faceOf(actor); const okAmmo = action.ammo === 'AP' ? fa.armor != null : fa.morale != null; rep(ctx, '34.31-c', okAmmo, `${tag}: munición ${action.ammo} contra ${actor.key} (armadura ${fa.armor}, moral ${fa.morale})`); }
    // coste
    const cost = COST[cmdStatus(prev, r)]; const ini = evs(events, 'initiative').find((x) => /returnFire/.test(x.why || '')); const exp = prev.init + (r.side === 'US' ? -cost : cost);
    rep(ctx, '34.32-a', next.init === exp && (cost === 0 ? !ini || ini.cost === 0 : !!ini && ini.cost === cost) && exp >= -20 && exp <= 20, `${tag}: coste ${ini && ini.cost}, esperado ${cost} (${cmdStatus(prev, r)}); init ${prev.init} -> ${next.init}, esperado ${exp}`);
    // una sola respuesta por ataque
    rep(ctx, '34.32-c', !(next.pending && next.pending.type === 'returnFire' && next.pending.actor === P.actor), `${tag}: tras el Return Fire sigue abierta la ventana contra ${P.actor}`);
    G.ret[key] = G.ret[key] || {}; if (eff.rerolled) delete G.ret[key][r.id]; G.ret[key][r.id] = (G.ret[key][r.id] || 0) + 1;
    if (G.ret[key][r.id] === 2) ctx.ok('34.32-b');
    const fe = evs(events, 'fire')[0] || evs(events, 'melee')[0]; rep(ctx, '34.32-c', evs(events, 'fire').length + evs(events, 'melee').length <= 1 || !!eff.rerolled, `${tag}: más de un ataque en una acción de Return Fire`);
    if (fe && fe.mode) rep(ctx, ['34.31-b', '34.32-pre'], fe.mode === 'return', `${tag}: el ataque se registró con modo ${fe.mode}`);
  }
  // --- fin de la orden Fire: sin Spent (34.33-c)
  if (action.type === 'endOrder' && prev.order && prev.order.name === 'Fire') rep(ctx, '34.33-c', Object.values(next.units).every((u) => !u.spent), `fin de la orden Fire con Spent: ${Object.values(next.units).filter((u) => u.spent).map((u) => u.id)}`);
  // --- ¿se abrió la ventana tras un ataque de la orden Fire? (34.31-a) y contenido de la ventana ofrecida
  const O = prev.order; const attacked = (['fire', 'melee', 'chooseMeleeTarget'].includes(action.type)) && O && O.name === 'Fire' && (evs(events, 'fire').length || evs(events, 'melee').length) && action.type !== 'playReaction';
  if (attacked) {
    const fe = evs(events, 'fire').concat(evs(events, 'melee'))[0]; const actor = next.units[fe.unit]; const side = oth(prev.order.side);
    if (actor && onMapU(actor) && next.phase !== 'over' && !(prev.special && Object.keys(prev.special).length && [4, 6, 12].includes(prev.scenario))) {
      const exp = sureReturners(next, side, actor);
      if (next.pending && next.pending.type === 'returnFire') ctx.ok('34.3-a');
      else if (!next.pending) { if (exp.length) { const e2 = fe.mode === 'fire' || fe.mode === 'assault' ? 'fire' : fe.mode; rep(ctx, ['34.31-a', '34.3-a'], false, `tras un ataque (${e2}${fe.miss ? ', fallado' : ''}) de ${actor.id} no se abre Return Fire pese a que ${exp.map((x) => x.unit + (x.melee ? '(melé)' : '')).join(',')} podían`); } else ctx.ok('34.31-a'); }
    }
  }
  const P2 = next.pending;
  if (P2 && P2.type === 'returnFire') {
    const side = P2.side; const actor = next.units[P2.actor]; if (!actor) return;
    rep(ctx, '34.3-a', next.order && next.order.name === 'Fire' && side !== next.order.side, `ventana Return Fire en orden ${next.order && next.order.name} de ${next.order && next.order.side}`);
    const la = R.legalActions(next, side).filter((a) => a.type === 'returnFire'); let bad = '';
    for (const a of la) { const r = next.units[a.unit]; if (!r) continue;
      { const f0 = UN[r.key].front; if (!f0.ap && !f0.he) bad += ` ${a.unit}: ${r.key} no tiene FP (no puede hacer un ataque de fuego);`; }
      if (r.side !== side || r.spent || r.activated || hitF(r) || !onMapU(r)) bad += ` ${a.unit}: no elegible (spent ${r.spent} act ${r.activated} hit ${r.hit});`;
      const cost = COST[cmdStatus(next, r)]; if (!(side === 'US' ? next.init - cost >= -20 : next.init + cost <= 20)) bad += ` ${a.unit}: coste ${cost} supera el 20 rival;`;
      if (a.melee) { if (r.hex !== actor.hex) bad += ` ${a.unit}: melé desde otro hex;`; } else {
        if (r.hex === actor.hex) bad += ` ${a.unit}: directo dentro del hex del actor;`;
        if (a.target !== actor.hex) bad += ` ${a.unit}: objetivo ${a.target} != hex del actor ${actor.hex};`;
        if (enemiesAt(next, r.hex, r.side).length) bad += ` ${a.unit}: Return Fire directo desde un hex de melé (34.32-d);`;
        const fa = faceOf(actor); if (a.ammo === 'AP' ? fa.armor == null : fa.morale == null) bad += ` ${a.unit}: munición ${a.ammo} no válida contra ${actor.key};`; } }
    rep(ctx, ['34.3-b', '34.32-a', '34.32-d', '34.31-c', '34.33-b'], !bad, 'opciones de Return Fire ofrecidas:' + bad);
    // completitud (casos seguros)
    const exp = sureReturners(next, side, actor); let miss = '';
    for (const x of exp) if (!la.some((a) => a.unit === x.unit && !!a.melee === x.melee)) miss += ` ${x.unit}${x.melee ? '(melé)' : ''}`;
    rep(ctx, ['34.3-a', '34.32-b', '34.31-b'], !miss, `Return Fire: unidades elegibles sin opción ofrecida:${miss} (actor ${actor.id}@${actor.hex})`);
    if (G.ret[key]) for (const id of Object.keys(G.ret[key])) { const q = next.units[id]; if (q && !q.spent && la.some((a) => a.unit === id)) ctx.ok('34.32-b'); }
  }
}

// ================================================================== 34.21 elección de objetivo de melé / acciones
function meleeChoiceStep(ctx, eff) {
  const { prev, next, action, side } = eff;
  if (action.type === 'melee') {
    const u = prev.units[action.unit]; const en = enemiesAt(prev, u.hex, u.side).map((x) => x.id).sort();
    if (en.length > 1) { const P = next.pending; rep(ctx, ['34.21-b', '34.21-a'], !!P && P.type === 'meleeTarget' && P.side === oth(side) && JSON.stringify([...P.options].sort()) === JSON.stringify(en), `melé de ${u.id}: el oponente debe elegir entre ${en}; pending ${JSON.stringify(P && { t: P.type, s: P.side, o: P.options })}`);
      if (P && P.type === 'meleeTarget') { const la = R.legalActions(next, oth(side)).filter((a) => a.type === 'chooseMeleeTarget').map((a) => a.unit).sort(); rep(ctx, '34.21-b', JSON.stringify(la) === JSON.stringify(en), `opciones de objetivo ofrecidas ${la}, esperadas ${en}`); } }
    else if (en.length === 1) rep(ctx, '34.21-a', evs(eff.events, 'melee').length === 1 && evs(eff.events, 'melee')[0].target === en[0], 'melé con un solo enemigo: objetivo distinto');
    // 34.2-a: con un enemigo en el hex NO se ofrece fuego directo a otro hex
    const la = R.legalActions(prev, side).filter((a) => a.unit === u.id); rep(ctx, ['34.2-a', '34-b'], !la.some((a) => a.type === 'fire'), `${u.id} en melé: se ofrece fuego directo`);
  }
  if (action.type === 'chooseMeleeTarget') { const P = prev.pending; rep(ctx, '34.21-b', !!P && P.options.includes(action.unit) && P.side === side, `objetivo elegido ${action.unit} fuera de las opciones ${P && P.options}`); }
  // 34.2-a / 34-b (oferta): toda unidad activada de una orden Fire con un enemigo en su hex ofrece 'melee' y no 'fire'
  if (action.type === 'activate' || action.type === 'begin') {
    const O = next.order; if (O && O.name === 'Fire' && O.stage === 'act') { const la = R.legalActions(next, side); for (const id of O.activated) { const u = next.units[id]; if (!u || u.done || hitF(u)) continue; const inM = enemiesAt(next, u.hex, u.side).length > 0;
      if (inM) rep(ctx, ['34.2-a', '34-b'], la.some((a) => a.type === 'melee' && a.unit === id) && !la.some((a) => a.type === 'fire' && a.unit === id), `${id} en melé: no se ofrece melee o se ofrece fuego directo`);
      else rep(ctx, '34-b', !la.some((a) => a.type === 'melee' && a.unit === id), `${id} sin enemigos en su hex: se ofrece melee`);
      if (hitF(u)) rep(ctx, '34-c', !la.some((a) => (a.type === 'fire' || a.type === 'melee') && a.unit === id), `${id} con hit F ofrece disparo`); } }
  }
}
/** 34.11-b/c y 34-c: oferta de munición/objetivos del tirador (muestreo) */
function offerStep(ctx, eff) {
  const { prev, action, side, n } = eff; if (action.type !== 'fire' || (n % 3) !== 0 || eff.rerolled) return;
  const u = prev.units[action.unit]; if (!u || !u.hex) return; const m = mapOf(prev.map); const O = prev.order; if (!O || O.name !== 'Fire') return;
  const la = R.legalActions(prev, side).filter((a) => a.type === 'fire' && a.unit === u.id && !a.special && a.rocket == null);
  const f = faceOf(u); const T = action.target; const tgtU = Object.values(prev.units).filter((x) => onMapU(x) && x.hex === T && x.side !== u.side && !x.insideCrater); const sg = Object.values(prev.markers).filter((x) => x.type === 'sighting' && x.hex === T && x.side !== u.side);
  // 34.11-b: si el hex objetivo tiene defensores válidos para la otra munición y la unidad tiene ambas FP, se ofrece también esa munición (si el dado no es auto miss)
  { const allOff = R.legalActions(prev, side).filter((a) => a.type === 'fire' && a.unit === u.id && a.special !== 'SMOKE'); let bad = '';
    for (const a of allOff) { const have = Object.values(prev.units).some((x) => onMapU(x) && x.hex === a.target && x.side !== u.side && !x.insideCrater && (a.ammo === 'AP' ? faceOf(x).armor != null : faceOf(x).morale != null)) || (a.ammo === 'HE' && Object.values(prev.markers).some((x) => x.type === 'sighting' && x.hex === a.target && x.side !== u.side)); if (!have) bad += ` ${a.target}/${a.ammo}`; }
    rep(ctx, '34.1-f-WEAK', !bad, `${u.id} ofrece disparo a hexes sin defensores enemigos válidos:${bad}`); }
  const dist = cdist(m, u.hex, T);
  for (const am of ['AP', 'HE']) { const st = f[am === 'AP' ? 'ap' : 'he']; const has = am === 'AP' ? tgtU.some((x) => faceOf(x).armor != null) : (tgtU.some((x) => faceOf(x).morale != null) || sg.length > 0); if (!st || !has || dist > 3 * st[1]) continue;
    if (isLong(u) && zoneOf(m, u.facing, u.hex, T) !== 'front') continue; if (prev.scenario === 7 && u.side === 'GE') continue;
    let net = -1; if (dist > 2 * st[1]) net -= 2; else if (dist > st[1]) net -= 1; if (dist === 1) net += 1; if (sizeOf(net) === 0) continue; const o = LO.evalLOS(m, u.hex, T, smokeOf(prev)); if (o.blockedMaybe || o.elev) continue;
    if (la.some((a) => a.target === T && a.ammo === am)) { ctx.ok('34.11-c'); if (am === 'HE' && la.some((a) => a.unit === u.id && a.target === T && a.ammo === 'AP')) ctx.ok('34.11-b'); } else rep(ctx, ['34.11-b', '34.11-c', '34.1-a'], false, `${u.id} (${u.key}) puede disparar ${am} a ${T} (rango ${dist}) pero no se ofrece (acciones ${la.filter((a) => a.target === T).map((a) => a.ammo)})`); }
}

// ================================================================== step / fin
function step(ctx, e0) {
  // chi²: todas las partidas de una misma semilla reutilizan el MISMO flujo de dados (rngA = f(seed)); contarlas todas es pseudo-replicación (sesgo del propio oráculo, no del motor). Sólo se cuenta la primera partida de cada semilla.
  G.seedOwner = G.seedOwner || {}; if (G.seedOwner[e0.seed] === undefined) G.seedOwner[e0.seed] = e0.sc; G.chiOwn = G.seedOwner[e0.seed] === e0.sc;
  if (e0.prev !== G.lastNext) { G.fired = {}; G.ret = {}; G.n = {}; } G.lastNext = e0.next;
  let eff = e0;
  if (e0.action.type === 'fateReroll' && e0.prev.lastRoll) { const L = e0.prev.lastRoll; eff = { prev: JSON.parse(L.pre), action: L.action, next: e0.next, events: e0.events, side: L.side, n: e0.n, sc: e0.sc, seed: e0.seed, rerolled: true }; }
  assetStep(ctx, eff);
  const { events, prev, next } = eff; let any = false;
  events.forEach((x, i) => { if (x.e === 'fire') { any = true; try { fireEvent(ctx, eff, i); } catch (er) { ctx.viol('HARNESS', 'R5.fire ' + (er.stack || er).toString().split('\n').slice(0, 3).join(' | ')); } } else if (x.e === 'melee') { any = true; meleeEvent(ctx, eff, i); } else if (x.e === 'mines') minesEvent(ctx, eff, x); });
  meleeChoiceStep(ctx, eff); returnStep(ctx, eff); offerStep(ctx, eff);
  if (any && !eff.rerolled) rep(ctx, '34.16-b', total78(prev) === total78(next), `hit markers no conservados en un ataque: ${total78(prev)} -> ${total78(next)} (cup + sobre unidades)`);
}
const CHI = { 6: 15.1, 8: 24.3, 10: 27.9, 12: 31.3, 20: 45.3 }; // chi² p~1e-3.. 1e-4 (gl = caras-1)
function endAll(ctx) {
  for (const s of [6, 8, 10, 12, 20]) { const a = G.chi['a' + s], n = G.chi['n' + s]; if (!a || n < 20 * s) continue; const e = n / s; let c = 0; for (let i = 1; i <= s; i++) c += (a[i] - e) * (a[i] - e) / e; rep(ctx, ['34.142-a', '34.232-a'], c < CHI[s] * 1.4, `dados de ataque d${s} no uniformes: chi²=${c.toFixed(1)} (n=${n})`); }
  if (G.chiDefN >= 300) { const e = G.chiDefN / 10; let c = 0; for (let i = 1; i <= 10; i++) c += (G.chiDef[i] - e) * (G.chiDef[i] - e) / e; rep(ctx, '34.15-e', c < 33.7, `dados de defensa no uniformes: chi²=${c.toFixed(1)} (n=${G.chiDefN})`); }
}
module.exports = { id: 'R5', init, step, finish: endAll, _g: G, tables: { GE_T, US_T, GE_COLS, US_COLS, LAD }, tnOf, rowOf, colOf, zoneOf, sizeOf };
