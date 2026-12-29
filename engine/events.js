'use strict';
// Eventos opcionales del Playbook (50). Activar con createState(n, {events:true}).
// Se roba UN chit al final del turno (antes de avanzar el marcador) por quien tiene Iniciativa. Cada evento abre, si hace falta, una
// ventana `S.pending = {type:'event', ev, side, ...}` con acciones {type:'eventChoice', ...}. Dash y Snap Shot abren una orden "en línea"
// (S.order.via='event') con una única unidad activada; al terminarla (completeOrder) se reanuda el fin de turno. Reserves: refuerzo inmediato.
function install(api) {
  const { C, EXT, H$, other, drawCards, runTurnEnd, canActivate, T, autoFort } = api;
  const holder = (S) => C.initiativeHolder(S);
  const mapUnits = (S, side) => C.unitList(S).filter((u) => u.side === side && C.onMap(u));
  const cost = (S, side, c) => C.canPay(S, side, c);

  const mapCmdHexes = (S, side) => [...new Set(C.commandMarkers(S, side, 'map').map((m) => m.hex))];
  /** Dash/Snap Shot (50): 1 Iniciativa con independencia del Command (+2 si la unidad lleva Weapon Malfunction) */
  const inlineCost = (u) => 1 + (u.malfunction ? 2 : 0);
  function inlineOptions(S, side, names) {
    const out = [];
    for (const u of mapUnits(S, side)) {
      if (!cost(S, side, inlineCost(u))) continue;
      for (const name of names) if (canActivate(S, u, name)) out.push({ unit: u.id, order: name });
    }
    return out;
  }
  /** Reserves (50): nombres+tamaño de las unidades dibujadas en el escenario (clave exacta de units.json) -> {key, force, cost} */
  function scenarioKeys(S, side) {
    const out = {};
    C.scn(S).forces.forEach((f, fi) => { if (f.side !== side) return; for (const e of f.units) if (C.UNITS[e.key] && !out[e.key]) out[e.key] = fi; });
    return Object.keys(out).map((key) => { const f = C.UNITS[key].front; return { key, force: out[key], cost: ((f.he && f.he[0]) || 0) + ((f.ap && f.ap[0]) || 0) }; });
  }
  function reserveOptions(S, side, hexes) {
    const out = []; if (!hexes || !hexes.length) return out;
    for (const k of scenarioKeys(S, side)) {
      if (!cost(S, side, k.cost)) continue;
      const D = C.UNITS[k.key]; const long = D.kind !== 'inf';
      for (const h of hexes) {
        if (D.kind === 'veh') { // el vehículo no puede entrar en un hex impasable para él (ni superar el límite de columna)
          const c = T.entryCost(D.back.mode, C.terrainForCost(S, h), {}); if (c === Infinity) continue;
          const col = require('./movement').needsColumnType(C.terrainAt(S, h));
          if (col && C.columnLoad(S, h) + (D.size === 'platoon' ? 3 : 1) > 3) continue;
        }
        if ((EXT.deploy || []).some((f) => f(S, { key: k.key, side, force: k.force, loc: 'reserve' }, h))) continue; // prohibiciones de escenario (8.F Mack en el campo minado, 12.C Tigers apilados)
        if (long) for (let f = 0; f < 6; f++) out.push({ key: k.key, hex: h, facing: f }); else out.push({ key: k.key, hex: h, facing: null });
      }
    }
    return out;
  }
  /** abre la orden en línea de Dash/Snap Shot: una unidad activada, sin fase de preparación (el coste ya se pagó) */
  function startInline(S, side, name, uid, why, log) {
    const u = S.units[uid]; const c = inlineCost(u);
    C.pay(S, side, c, log, why); delete u.malfunction;
    S.order = { side, row: 0, name, via: 'event', stage: 'act', activated: [uid], autoEnd: false };
    u.activated = true; u.done = false; u.fired = false;
    u.mp = name === 'Move' ? C.speedOf(u) : name === 'Assault' ? C.speedOf(u) / 2 : 0;
    log.push({ e: 'order', side, row: 0, order: name, then: null, cost: c, via: why });
    log.push({ e: 'activate', unit: uid, cost: c, status: C.cmdStatus(S, u) });
  }

  function finish(S, rng, log) { S.pending = null; runTurnEnd(S, rng, log); }
  const win = (S, ev, side, extra) => { S.pending = Object.assign({ type: 'event', ev, side }, extra || {}); };

  EXT.turnEnd.event = (S, rng, log) => {
    const E = S.events; if (!E || !E.cup.length) return false;
    const ev = E.cup.shift(); E.removed.push(ev); const h = holder(S);
    log.push({ e: 'event', name: ev, holder: h });
    switch (ev) {
      case 'Breeze': {
        const d = C.dieRoll(rng, 6); log.push({ e: 'breezeRoll', roll: [d] });
        const m = C.getMap(S); const dir = (require('./fire').rowDir(m) + d - 1) % 6;
        const taken = new Set();
        for (const k of C.markerList(S).filter((x) => x.type === 'smoke' && x.hex)) {
          const nb = m.neighbors(k.hex, { onMapOnly: false }).find((n) => n.dir === dir);
          if (!nb || !m.has(nb.label)) { delete S.markers[k.id]; log.push({ e: 'smokeBlown', marker: k.id, from: k.hex }); } else { log.push({ e: 'smokeMoved', marker: k.id, from: k.hex, to: nb.label }); k.hex = nb.label; taken.add(k.id); }
        }
        return false;
      }
      case 'Command Confusion': {
        if (S.fate === h) { win(S, ev, h); return true; }   // el que tiene Iniciativa puede ceder Fate para cancelar
        S.init = 0; log.push({ e: 'initiative', side: h, cost: 0, why: 'Command Confusion', pos: 0 }); return false;
      }
      case 'Dogfight': { win(S, ev, S.fate); return true; }  // quien tiene Fate puede cederlo para cancelar
      case 'Medic': { if (C.unitList(S).some((u) => u.side === S.fate && u.hit && C.onMap(u))) { win(S, ev, S.fate); return true; } return false; }
      case 'Corps Assets': { win(S, ev, h, { stage: 0 }); return true; }
      case 'Field Promotion': { win(S, ev, h, { stage: 0 }); return true; }
      case 'Hero': case 'Weapon Malfunction': { if (cost(S, h, 1)) { win(S, ev, h); return true; } return false; }
      case 'Interrogation': {
        const r = { US: C.dieRoll(rng, 6), GE: C.dieRoll(rng, 6) }; log.push({ e: 'interrogation', roll: [r.US, r.GE] });
        const w = r.US > r.GE ? 'US' : r.GE > r.US ? 'GE' : h;
        S.peek[w] = S.hands[other(w)].slice(); log.push({ e: 'peek', side: w }); return false;
      }
      case 'Steady On': {
        const inPlay = C.unitList(S).some((u) => u.hero) ? ['Hero'] : []; if (C.unitList(S).some((u) => u.malfunction)) inPlay.push('Weapon Malfunction');
        const back = E.removed.filter((x) => !inPlay.includes(x) && x !== 'Steady On');
        E.removed = E.removed.filter((x) => !back.includes(x)); E.cup = C.shuffle(E.cup.concat(back), rng); log.push({ e: 'steadyOn', returned: back.slice() }); return false;
      }
      case 'Cunning Plan': E.cunning = true; return false;
      case 'Dash': case 'Snap Shot': { if (inlineOptions(S, h, ev === 'Dash' ? ['Move', 'Advance', 'Assault'] : ['Fire']).length) { win(S, ev, h); return true; } return false; }
      case 'Reserves': {
        const cmd = { US: mapCmdHexes(S, 'US'), GE: mapCmdHexes(S, 'GE') };   // Command en mapa AL SACAR el chit (50)
        const order = [h, other(h)].filter((sd) => reserveOptions(S, sd, cmd[sd]).length);
        if (!order.length) return false;
        win(S, ev, order[0], { stage: 0, cmd, order }); return true;
      }
      default: return false;
    }
  };

  EXT.pending.event = (S, side, P) => {
    const out = []; const pass = { type: 'eventChoice', skip: true };
    switch (P.ev) {
      case 'Command Confusion': case 'Dogfight': out.push({ type: 'eventChoice', cancel: true }, pass); break;
      case 'Medic': for (const u of mapUnits(S, side).filter((x) => x.hit)) out.push({ type: 'eventChoice', unit: u.id }); out.push(pass); break;
      case 'Corps Assets': { const c = side === 'GE' ? 11 : 12; if (cost(S, side, c)) out.push({ type: 'eventChoice', buy: true }); out.push(pass); break; }
      case 'Field Promotion': { const c = Math.max(S.cmdRadius[side], 0); if (cost(S, side, c)) out.push({ type: 'eventChoice', buy: true }); out.push(pass); break; }
      case 'Hero': for (const u of mapUnits(S, side)) out.push({ type: 'eventChoice', unit: u.id }); out.push(pass); break;
      case 'Weapon Malfunction': for (const u of mapUnits(S, other(side))) out.push({ type: 'eventChoice', unit: u.id }); out.push(pass); break;
      case 'Dash': case 'Snap Shot':
        for (const o of inlineOptions(S, side, P.ev === 'Dash' ? ['Move', 'Advance', 'Assault'] : ['Fire'])) out.push({ type: 'eventChoice', unit: o.unit, order: o.order });
        out.push(pass); break;
      case 'Reserves':
        for (const o of reserveOptions(S, side, P.cmd[side])) out.push({ type: 'eventChoice', reserve: o.key, hex: o.hex, facing: o.facing });
        out.push(pass); break;
    }
    return out;
  };
  H$('eventChoice', (S, a, rng, log, side) => {
    const P = S.pending; const ev = P.ev; S.pending = null;
    const flip = () => { S.fate = other(S.fate); log.push({ e: 'fateGiven', side: other(S.fate), why: ev }); log.push({ e: 'fate', to: S.fate, why: 'event ' + ev }); };
    switch (ev) {
      case 'Command Confusion': if (a.cancel) flip(); else { S.init = 0; log.push({ e: 'initiative', side, cost: 0, why: ev, pos: 0 }); } break;
      case 'Dogfight': if (a.cancel) flip(); else { S.air = other(S.air); log.push({ e: 'airSupport', side: S.air }); } break;
      case 'Medic': if (a.unit) { flip(); log.push({ e: 'eventMedic', unit: a.unit, hit: S.units[a.unit].hit }); C.removeHitMarker(S, S.units[a.unit], log); } break;
      case 'Corps Assets': case 'Field Promotion': {
        if (a.buy) {
          if (ev === 'Corps Assets') { C.pay(S, side, side === 'GE' ? 11 : 12, log, ev); drawCards(S, side, side === 'GE' ? 4 : 5, rng, log); }
          else {
            C.pay(S, side, Math.max(S.cmdRadius[side], 0), log, ev);
            const m = { id: C.newId(S, 'm'), type: 'command', side, loc: 'available', hex: null, face: 'mission', force: 0 }; S.markers[m.id] = m;
          }
        }
        // Corps Assets: el rival puede hacer lo mismo "regardless of what the first player chose"; Field Promotion: sólo "if they do" (el primero compró)
        if (P.stage === 0 && (ev === 'Corps Assets' || a.buy)) { win(S, ev, other(side), { stage: 1 }); return; }
        break;
      }
      case 'Dash': case 'Snap Shot':
        if (a.unit) { startInline(S, side, a.order, a.unit, ev, log); return; }   // la orden en línea reanuda el fin de turno al terminar
        break;
      case 'Reserves': {
        if (a.reserve) {
          const k = scenarioKeys(S, side).find((x) => x.key === a.reserve);
          C.pay(S, side, k.cost, log, ev);
          const u = C.spawnUnit(S, a.reserve, side, a.hex, { force: k.force, loc: 'map', facing: C.UNITS[a.reserve].kind === 'inf' ? null : a.facing });
          C.settleColumn(S, u); log.push({ e: 'reserves', side, unit: u.id, key: a.reserve, hex: a.hex, cost: k.cost });
          C.cleanup(S, log);
        }
        const nxt = P.order.filter((x) => x !== side && P.stage === 0 && reserveOptions(S, x, P.cmd[x]).length);
        if (nxt.length) { win(S, ev, nxt[0], { stage: 1, cmd: P.cmd, order: P.order }); return; }   // el rival puede hacer lo mismo
        break;
      }
      case 'Hero': if (a.unit) { C.pay(S, side, 1, log, ev); S.units[a.unit].hero = true; log.push({ e: 'eventChit', ev, unit: a.unit }); } break;
      case 'Weapon Malfunction': if (a.unit) { C.pay(S, side, 1, log, ev); S.units[a.unit].malfunction = true; log.push({ e: 'eventChit', ev, unit: a.unit }); } break;
    }
    finish(S, rng, log);
  });

  // Panzerfaust "Ubiquitous" (Playbook 45.13): al final de cualquier orden (propia o enemiga), si el Panzerfaust está en descartes,
  // Alemania puede ceder la carta Fate al rival para devolverlo a su mano. Se ofrece mientras no haya orden/ventana abierta (= entre órdenes).
  EXT.offTypes.add('panzerfaustRecover');
  const pfCard = (S) => S.discards.GE.find((id) => api.asset(id).type === 'Panzerfaust');
  EXT.off.push((S, side) => (side === 'GE' && S.phase === 'play' && !S.order && !S.pending && !S.turnEnd && !S.placement && S.fate === 'GE' && pfCard(S) != null
    ? [{ type: 'panzerfaustRecover', side: 'GE' }] : []));
  H$('panzerfaustRecover', (S, a, rng, log) => {
    const id = pfCard(S); S.discards.GE.splice(S.discards.GE.indexOf(id), 1); S.hands.GE.push(id);
    S.fate = 'US'; log.push({ e: 'panzerfaustRecover', card: id }); log.push({ e: 'fate', to: 'US', why: 'Panzerfaust ubiquitous' });
  });

  // Revelado voluntario de un Sighting (6.3): su dueño puede revelarlo en cualquier momento (p. ej. para activar de inmediato la unidad oculta)
  EXT.offTypes.add('revealSighting');
  EXT.off.push((S, side) => {
    if (S.phase !== 'play' || S.placement) return [];   // 6.3 "at any time": también durante ventanas pendientes y los pasos del fin de turno (L:6.3-d)
    return C.markerList(S).filter((m) => m.type === 'sighting' && m.side === side && m.hex).map((m) => ({ type: 'revealSighting', side, marker: m.id }));
  });
  H$('revealSighting', (S, a, rng, log) => { C.revealSighting(S, a.marker, log, 'voluntary'); });

  // Smoke Grenades (45.15): ventana de colocación de los n marcadores (tirada 1d10), en o junto a unidades frescas activadas
  EXT.pending.smokePlace = (S, side, P) => {
    const out = P.fixed ? [] : [{ type: 'smokeDone' }];   // P.fixed: barrage de humo (41.21): los siete hexes se colocan, WP o no hex a hex
    for (const h of P.fixed ? P.fixed : api.smokeCandidates(S, side)) {
      if (P.placed.includes(h)) continue;
      out.push({ type: 'smokePlace', hex: h, wp: false }); if (side === 'US') out.push({ type: 'smokePlace', hex: h, wp: true });
    }
    return out;
  };
  H$('smokePlace', (S, a, rng, log, side) => {
    const P = S.pending; const before = {}; for (const m of C.markersAt(S, a.hex, 'smoke')) before[m.id] = m.strength;
    api.fire('placeSmoke')(S, a.hex, side, !!a.wp, rng, log);                                 // WP: "2" + ataque HE FP 11 (41.21)
    for (const m of C.markersAt(S, a.hex, 'smoke')) if (!P.fixed && (!(m.id in before) || before[m.id] < m.strength)) S.order.smokeMarkers.push(m.id);   // sólo los de ESTA carta se debilitan al acabar la orden
    P.placed.push(a.hex); P.left--;
    if (P.left <= 0) S.pending = null;
  });
  H$('smokeDone', (S) => { S.pending = null; });

  // Cunning Plan: tras el reseed, el poseedor de Iniciativa puede mover un cubo a otra caja
  EXT.pending.cunningPlan = (S, side) => {
    const out = [{ type: 'cunningMove', skip: true }];
    for (let f = 1; f <= 10; f++) if (S.matrix[f] > 0) for (let t = 1; t <= 10; t++) if (t !== f) out.push({ type: 'cunningMove', from: f, to: t });
    return out;
  };
  H$('cunningMove', (S, a, rng, log) => {
    S.pending = null;
    if (!a.skip) { S.matrix[a.from]--; S.matrix[a.to]++; log.push({ e: 'cunningPlan', from: a.from, to: a.to }); }
    runTurnEnd(S, rng, log);
  });
}
module.exports = { install };
