'use strict';
// G.F — Fuego directo (reglamento 34.1, 34.3, 35.6, 23.3, 24.3, 24.56, 3.25) re-escrito desde el texto.
const LOS = require('../lib/g_los'); const G = require('../lib/g_core'), T = require('../lib/g_state');
const ID = 'GF';
function printed(u, ammo, special, s7A) { const f = G.faceOf(u); const a = ammo === 'AP' ? f.ap : f.he; return a ? { fp: a[0], rng: (s7A && u.side === 'GE' ? 1 : a[1]) + (special === 'LMG' ? 1 : 0) } : null; }
let st = { geOrderDone: false };
module.exports = {
  id: ID,
  init() { st = { geOrderDone: false }; },
  step(ctx, t) {
    const { prev, next, events, action } = t; if (t.mid) return;
    let fireIdx = -1;
    events.forEach((e, i) => {
      if (e.e !== 'fire') return; fireIdx = i;
      const u = prev.units[e.unit]; if (!u) return;
      const lbl = `${e.mode} ${e.key} ${e.from}->${e.target}`;
      if (events.some((x) => x.e === 'assetShot')) return;
      const isDirect = typeof e.target === 'string' && !T.onMap(prev, e.from).some((x) => x.side !== u.side && !x.hidden && x.loc === 'map');
      if (!isDirect) return;
      const p = printed(u, e.ammo, e.special, t.sc === 7 && !st.geOrderDone);
      if (!p) { if (e.special !== 'SMOKE') ctx.viol('GF.34.11', `${lbl}: ammo ${e.ammo} sin FP impreso`); return; }
      // 34.12 alcance
      const rng = G.dist(prev.map, e.from, e.target);
      if (rng !== e.range) ctx.viol('GF.34.12-a', `${lbl}: rango evento ${e.range} vs geometría ${rng}`); else ctx.ok('GF.34.12-a');
      if (rng > 3 * p.rng) ctx.viol('GF.34.12-b', `${lbl}: rango ${rng} > 3x${p.rng}`); else ctx.ok('GF.34.12-b');
      // 34.13 dado
      let d = 0; const L = [];
      if (e.mode === 'assault') { d -= 1; L.push('assault'); }
      if (rng > 2 * p.rng) { d -= 2; L.push('extreme'); } else if (rng > p.rng) { d -= 1; L.push('long'); }
      if (rng === 1) { d += 1; L.push('short'); }
      if (e.ammo === 'AP' && e.mode === 'opfire') { d -= 1; L.push('apOp'); }
      for (const x of events) if (x.e === 'rocketBonus' && x.unit === e.unit) { d += 1; L.push('rocket'); }
      const def = G.def(u);
      let pivoted = false, flankLoose = false;
      if (def.kind !== 'inf') {
        const a0 = T.arcAngle(prev, e.from, e.target, u.facing);
        const fAfter = next.units[e.unit] ? next.units[e.unit].facing : u.facing;
        if (a0 > 60.05) { // objetivo en flanco antes de disparar
          if (def.arc === 'loose') { // loose: -1D sin pivote (si pivota: -2D)
            if (fAfter !== u.facing) { pivoted = true; d -= 2; L.push('pivot'); } else { flankLoose = true; d -= 1; L.push('flankLoose'); }
          } else { // strict: debe pivotar
            pivoted = true; d -= 2; L.push('pivot');
          }
        }
      }
      const idx = G.stepIdx(10, d); if (idx < 0) ctx.ok('GF.34.13-deep'); else if (idx < 1) ctx.ok('GF.34.13-auto');
      const expSize = idx < 1 ? 0 : G.SIZES[Math.min(idx, 5)];
      if (e.size == null || e.size === 0) { if (expSize !== 0) ctx.viol('GF.34.13-a', `${lbl}: sin dados pero esperado 2d${expSize} (${L})`); else ctx.ok('GF.34.13-a'); }
      else if (e.size !== expSize) ctx.viol('GF.34.13-a', `${lbl}: 2d${e.size} vs esperado 2d${expSize} [${L.join(',')}] fp=${p.fp} R=${p.rng} rng=${rng}`); else ctx.ok('GF.34.13-a');
      // 34.141 hindrance: >=1, >= humo en origen/destino
      const noMissShot = e.hindrance === 0 && [1, 5, 12].includes(t.sc); const noMiss = e.hindrance === 0 && [1, 5, 12].includes(t.sc); // escenarios 1.B (88), 5 (JagdPz IV) y 12: 'cannot miss due to hindrance'
      if (noMiss) ctx.ok('GF.sc-nomiss-hind'); else if (e.hindrance < 1) ctx.viol('GF.34.141-a', `${lbl}: hindrance ${e.hindrance}`); else ctx.ok('GF.34.141-a');
      if (!noMiss && e.hindrance >= 1 && e.from && e.target && e.from !== e.target) { // 23.3: cotas geométricas del hindrance (cuerda entre centros)
        const bd = LOS.bounds(prev, e.from, e.target);
        if (e.hindrance > bd.hi) ctx.viol('GF.23.3-hi', `${lbl}: hindrance ${e.hindrance} > cota superior ${bd.hi} (${e.from}->${e.target})`); else ctx.ok('GF.23.3-hi');
        if (e.hindrance < bd.lo) ctx.viol('GF.23.3-lo', `${lbl}: hindrance ${e.hindrance} < cota inferior ${bd.lo} (${e.from}->${e.target})`); else ctx.ok('GF.23.3-lo');
      }
      if (!noMiss) for (const h of [e.from, e.target]) for (const m of Object.values(prev.markers)) if (m.type === 'smoke' && (m.loc == null || m.loc === 'map') && m.hex === h) {
        const st = m.strength || m.str || m.face; const val = typeof st === 'number' ? st : (st === 'full' ? 5 : st === 'depleted' ? 2 : null);
        if (val != null && e.hindrance < val) ctx.viol('GF.23.33-a', `${lbl}: humo ${val} en ${h} pero hindrance ${e.hindrance}`); else if (val != null) ctx.ok('GF.23.33-a');
      }
      // 34.142 fallo por hindrance / FP / total
      if (e.dice && e.dice.length) {
        const lo = Math.min(e.dice[0], e.dice[1]);
        if (e.size && (e.dice[0] > e.size || e.dice[1] > e.size || lo < 1)) ctx.viol('GF.34.142-d', `${lbl}: dados ${e.dice} fuera de 2d${e.size}`); else ctx.ok('GF.34.142-d');
        const missH = lo <= e.hindrance && e.hindrance > 0;
        if (missH && !e.miss) ctx.viol('GF.34.142-a', `${lbl}: dado<=hindrance ${e.dice}/${e.hindrance} pero no es fallo`); else if (!missH && e.miss) ctx.viol('GF.34.142-a', `${lbl}: fallo sin dado<=hindrance ${e.dice}/${e.hindrance}`); else ctx.ok('GF.34.142-a');
        if (!e.miss) { // AT = FP + suma (24.56 elevación +-2)
          const dl = T.lvl(prev, e.target) - T.lvl(prev, e.from); const elev = dl > 0 ? -2 : dl < 0 ? 2 : 0;
          const exp = e.fp + e.dice[0] + e.dice[1];
          if (e.at !== exp) ctx.viol('GF.34.142-b', `${lbl}: AT ${e.at} vs fp+dados ${exp}`); else ctx.ok('GF.34.142-b');
          if (e.special === 'APCR' || e.special === 'HEAT') { // 44.1 / 44.3: APCR +8..+1 según alcance (1..8); HEAT +8 (siempre AP)
            const bonus = e.special === 'APCR' ? 9 - e.range : 8; const exS = p.fp + bonus + elev;
            if (e.special === 'APCR' && (e.range < 1 || e.range > 8)) ctx.viol('GF.44.1-b', `${lbl}: APCR a alcance ${e.range}`);
            if (e.fp !== exS) ctx.viol('GF.44.1-a', `${lbl}: ${e.special} fp ${e.fp} vs ${p.fp}+${bonus}${elev ? (elev > 0 ? '+' : '') + elev : ''} (alcance ${e.range})`); else ctx.ok('GF.44.1-a');
            if (e.ammo !== 'AP') ctx.viol('GF.44.1-c', `${lbl}: ${e.special} con munición ${e.ammo}`); else ctx.ok('GF.44.1-c');
          }
          if (!e.special) { // FP efectivo = impreso +-2 por altura (los especiales APCR/HEAT/cohete modifican más)
            const exF = p.fp + elev; if (e.fp !== exF && !(prev.options && 0)) ctx.viol('GF.24.56-a', `${lbl}: fp ${e.fp} vs ${p.fp}${elev >= 0 ? '+' : ''}${elev} (niveles ${T.lvl(prev, e.from)}->${T.lvl(prev, e.target)})`); else ctx.ok('GF.24.56-a');
          }
        }
        // 34.33 / 35.63 ROF
        if (e.mode === 'opfire' || e.mode === 'return') {
          const rof = def.front.rof; const sp = lo <= rof;
          if (noMissShot) { if (e.spent) ctx.viol('GF.sc-nospent', `${lbl}: tiro especial sin hindrance no debe agotarse`); else ctx.ok('GF.sc-nospent'); } else if (e.size && e.spent !== sp) ctx.viol(`GF.${e.mode === 'opfire' ? '35.63' : '34.33'}-a`, `${lbl}: spent=${e.spent} dado min ${lo} rof ${rof}`); else if (e.size) ctx.ok(`GF.${e.mode === 'opfire' ? '35.63' : '34.33'}-a`);
        }
      }
    });
    // Defensa (34.15) y resultado (34.16): cada 'defense' se liga al último 'fire'
    let lastFire = null; const hitNow = {};
    events.forEach((e) => {
      if (e.e === 'fire') lastFire = e;
      else if (e.e === 'defense' && lastFire) {
        const u = prev.units[e.unit]; if (!u) return; const f = G.def(u);
        if (e.dice[0] > 10 || e.dice[1] > 10) ctx.viol('GF.34.15-d', `dados defensa ${e.dice}`);
        const sum = e.dice[0] + e.dice[1] + e.defense + e.cover;
        if (sum !== e.dt) ctx.viol('GF.34.15-a', `DT ${e.dt} vs dados+def+cover ${sum}`); else ctx.ok('GF.34.15-a');
        if (e.at !== lastFire.at) ctx.viol('GF.34.15-b', `AT ${e.at} vs fire ${lastFire.at}`); else ctx.ok('GF.34.15-b');
        const hit = e.dt < e.at; if (hit !== e.hit) ctx.viol('GF.34.15-c', `dt ${e.dt} < at ${e.at} => ${hit}, evento ${e.hit}`); else ctx.ok('GF.34.15-c');
        // estadística de defensa: HE -> moral de la cara actual; AP -> blindaje (frente o flanco)
        const face = u.activated ? f.back : f.front; const mo = Array.isArray(face.morale) ? face.morale : [face.morale];
        if (lastFire.ammo === 'HE') { if (face.morale == null) ctx.viol('GF.34.15-e', `HE vs unidad sin moral ${u.key}`); else if (!mo.includes(e.defense)) ctx.viol('GF.34.15-f', `${u.key} def ${e.defense} vs moral ${mo}`); else ctx.ok('GF.34.15-f'); }
        else if (lastFire.ammo === 'AP') {
          if (!face.armor) ctx.viol('GF.34.15-e', `AP vs sin blindaje ${u.key}`);
          else { const ar = face.armor; const z = lastFire && u.facing != null && ar.length > 1 && G.def(u).kind === 'veh' && lastFire.from !== u.hex ? T.zone(prev, u.hex, lastFire.from, u.facing) : null; const okz = z == null || (ar.length === 2 ? e.defense === (z === 'flank' ? ar[1] : ar[0]) : true); if (!okz) ctx.viol('GF.34.15-z', `${u.key}: defensa ${e.defense} vs ${z === 'flank' ? 'flanco' : 'frente'} de ${ar} (ataque desde ${lastFire.from}, facing ${u.facing})`); else if (z) ctx.ok('GF.34.15-z');
            const ok = e.defense === ar[0] || e.defense === ar[1] || e.defense === ar[ar.length - 1]; if (!ok) ctx.viol('GF.34.15-g', `${u.key} def ${e.defense} vs armor ${ar}`); else ctx.ok('GF.34.15-g'); }
        }
        // cobertura base por terreno (24.3): sólo casos sin fortificación/columna/arista
        const th0 = T.tl(prev, u.hex);
        if (th0 && u.column && !u.insideCrater && u.loc === 'map') { if (e.cover > 0) ctx.viol('GF.24.102-a', `${u.key} En Columna con cover ${e.cover} (24.102: el cover positivo se anula)`); else ctx.ok('GF.24.102-a'); }
        if (th0 && u.fort && !u.column && u.loc === 'map' && prev.markers[u.fort] && lastFire && lastFire.from !== u.hex) { // 43: cobertura alternativa de la fortificación (no acumulable con la del terreno)
          const mk = prev.markers[u.fort]; const FC = { entrenchments: [3, 3], pillbox: [5, 8], bunker: [8, 11] }[mk.type];
          if (FC) { let fc = FC[0]; if ((mk.type === 'bunker' || mk.type === 'pillbox') && T.zone(prev, u.hex, lastFire.from, mk.facing || 0) === 'flank') fc = FC[1];
            let tc = G.TYPE_COVER[th0.type]; if (prev.scenario === 8 && G.FORT8.has(u.hex)) tc = 8; /* 8.C: hex de Fort = edificio con cover de Bunker (8) */ const want = Math.max(tc, fc); const ed = G.ter(prev.map).edges; const near = G.geo(prev.map).nb[u.hex].map((n) => ed[G.ekey(u.hex, n)]).filter(Boolean).length;
            if (e.cover === want || (near && e.cover > want)) ctx.ok('GF.43-cover'); else ctx.viol('GF.43-cover', `${u.key} en ${mk.type} cover ${e.cover} vs ${want} (terreno ${tc}, fort ${fc}, ataque desde ${lastFire.from})`); }
        }
        const th = T.tl(prev, u.hex); if (th && !u.fort && !u.column && !u.insideCrater && u.loc === 'map') {
          const base = G.TYPE_COVER[th.type]; const move = u.activated && prev.order && /Move|Assault/.test(prev.order.name || '');
          let exps = [base]; if (t.sc === 8 && th.type === 'building') exps = G.FORT8.has(u.hex) ? [8] : [4]; if (th.type === 'open') exps = move ? (u.combinedArms ? [-1, 0] : [-1]) : [0];
          if (th.type === 'open' && !move && e.cover === -1) ctx.viol('GF.24.6-a', `${u.key} cover -1 sin estar activada para Move/Assault`);
          else if (!exps.includes(e.cover)) {
            const ed = G.ter(prev.map).edges; const near = G.geo(prev.map).nb[u.hex].map((n) => ed[G.ekey(u.hex, n)]).filter(Boolean);
            const alt = near.length || (th.road && th.type === 'open'); // cobertura de arista (bocage 4, wall 3, obstáculo 1) o carretera: lectura tolerante
            if (e.cover >= 0 && e.cover <= 4 && alt) ctx.ok('GF.24.3-edge-WEAK'); else if (e.cover === 0 && u.column) ctx.ok('GF.24.102'); else ctx.viol('GF.24.3-a', `${u.key} en ${u.hex}(${th.type}) cover ${e.cover} vs ${exps}`);
          } else ctx.ok('GF.24.3-a');
        }
      }
    });
    // Consecuencias: marcador / eliminación
    for (const e of events) if (e.e === 'defense' && e.hit) {
      const u = prev.units[e.unit]; if (!u) continue;
      const hitEv = events.some((x) => x.e === 'hit' && x.unit === e.unit), elim = events.some((x) => x.e === 'eliminated' && x.unit === e.unit);
      if (hitNow[e.unit]) continue; hitNow[e.unit] = 1;
      if (!u.hit && !hitEv && !elim) ctx.viol('GF.34.16-a', `${u.key} impactada fresca sin marcador`); else if (!u.hit) ctx.ok('GF.34.16-a');
      if (u.hit && !elim) ctx.viol('GF.34.16-b', `${u.key} impactada con marcador no eliminada`); else if (u.hit) ctx.ok('GF.34.16-b');
    }
    if (events.some((x) => x.e === 'orderEnd' && x.side === 'GE')) st.geOrderDone = true;
    // Coste de iniciativa de Op/Return Fire (4.32-b, 34.32-a, 35.62-a)
    if ((action.type === 'opFire' || action.type === 'returnFire') && events.some((e) => e.e === 'fire')) {
      const u = prev.units[action.unit]; const exp = T.CMD_COST[T.cmdStatus(prev, u)];
      const mover = u.side === 'US' ? -1 : 1; // pagar mueve el peón hacia el rival (US paga: init baja)
      const real = (next.init - prev.init) * mover * -1 * -1; // coste positivo = movimiento hacia el rival
      const cost = u.side === 'US' ? prev.init - next.init : next.init - prev.init;
      if (cost !== exp) ctx.viol('GF.35.62-a', `${action.type} ${u.key} ${T.cmdStatus(prev, u)}: coste real ${cost} vs ${exp} (init ${prev.init}->${next.init})`); else ctx.ok('GF.35.62-a');
    }
  },
};
