'use strict';
// Terreno FF:29 (Terrain Chart + Playbook 42-43). Costes: leg/track/wheel. Infinity = impasable.
const INF = Infinity;
// Tipos de hex (jerarquía de arriba abajo; el primero presente manda)
const TYPE_ORDER = ['building','commTrench','woods','rough','field','open'];
const TYPES = {
  building:   { leg:2, track:2, wheel:3, cover:4, los:'obstacle', column:true,
                // si el punto central está sobre edificio: vehículos de oruga/rueda impasables salvo por carretera
                vehImpassableIfCenter:true },
  commTrench: { leg:2, track:INF, wheel:INF, cover:3, barrageCover:6, los:'clear', trench:true }, // 42.3: 1 MP a lo largo de trinchera conectada
  woods:      { leg:2, track:2, wheel:3, cover:2, los:'obstacle', column:true, vehImpassableIfCenter:true, airBurst:true },
  rough:      { leg:2, track:2, wheel:3, cover:1, los:{hinder:2} },
  field:      { leg:1.5, track:1, wheel:2.5, cover:0, los:{hinder:3} },
  open:       { leg:1, track:1, wheel:2, cover:0, coverMoving:-1, los:'clear' },
};
// Características de hex (modifican al tipo)
const FEATURES = {
  craters: { leg:1, track:2, wheel:3, bogCheck:['track','wheel'], cover:0, coverMoving:-1, los:'clear', insideCrater:true }, // 42.4 (reemplaza costes del open)
  road:    { leg:1, track:0.5, wheel:0.25, onlyAlongRoad:true },
};
// Terreno de hexside
const HEXSIDE = {
  bocage:       { leg:2, track:6, wheel:INF, bog:'track', los:{hinder:5, notAdjacentToEndpoints:true}, coverDirect:4 }, // +costes sobre el del hex; cover 4 vs fuego directo que cruza
  wall:         { leg:1, track:2, wheel:INF, los:{hinder:4}, coverDirect:3 },
  stream:       { leg:3, track:6, wheel:9, los:'clear' },
  tankObstacle: { leg:1, track:INF, wheel:INF, los:{hinder:2, notAdjacentToEndpoints:true}, coverDirect:1 },
  trench:       { leg:1, track:INF, wheel:INF, connected:true }, // 42.31 (vehículos: impasable, evita NaN)
};
// Elevación (24.5)
const ELEVATION = { upLeg:1, upVehicle:3, firepowerDownhill:+2, firepowerUphill:-2 };
// Fortificaciones (43). cover: [normal, vsFlank/barrage]
const FORTS = {
  bunker:       { cover:8, coverAlt:11, stack:'1 platoon or 3 squads', vehicles:false, apertures:true, meleeDiceMod:-1 },
  pillbox:      { cover:5, coverAlt:8,  stack:'1 platoon or 3 squads', vehicles:false, apertures:true, meleeDiceMod:-1 },
  entrenchments:{ cover:3, coverAlt:6,  stack:'1 platoon or 3 squads', vehicles:false, apertures:false, meleeDiceMod:-1 },
  mines:        { harmful:true, attacksOnEnterExit:true, noHindrance:true, revealMoveToAdjacent:true },
  roadblock:    { harmful:true, leg:{costMultiplier:2}, track:'advanceOnly', wheel:'prohibited' },
  wire:         { harmful:true, leg:'advanceOnly', track:{costMultiplier:2}, wheel:'prohibited' },
};
// Costes de movimiento calculados (ver rules de movimiento): devuelve coste de entrar a un hex
function entryCost(mode, hex, o = {}) {
  // hex: {type, features:[], centerOnArtwork:bool}; o:{alongRoad:bool, hexsides:[tipos cruzados], levelUp:n, forts:[]}
  const feats = hex.features || [];
  const t = TYPES[hex.type || 'open'];
  let c;
  if (o.alongRoad && feats.includes('road')) c = FEATURES.road[mode];
  else {
    c = t[mode];
    if (feats.includes('craters') && (hex.type||'open') === 'open') c = FEATURES.craters[mode];
    if (t.vehImpassableIfCenter && mode !== 'leg' && hex.centerOnArtwork) c = INF;
  }
  // 43.5/43.6: Roadblock/Wire doblan (o prohíben) el coste de ENTRAR en el hex (35.1: coste del terreno del hex); hexside y nivel se suman aparte
  let adv = false;
  for (const f of (o.forts || [])) {
    const F = FORTS[f]; if (!F) continue;
    if (f==='roadblock'){ if(mode==='leg') c*=2; else if(mode==='track') adv = true; else c=INF; }
    if (f==='wire'){ if(mode==='leg') adv = true; else if(mode==='track') c*=2; else c=INF; }
  }
  const road = !!(o.alongRoad && feats.includes('road'));
  for (const s of (o.hexsides || [])) {
    const h = HEXSIDE[s]; if (!h) continue;
    // 42.31: la trinchera conectada sólo afecta a la infantería/cañones; para vehículos la arista "trench" no tiene efecto (el hex commTrench ya es impasable salvo por carretera)
    if (s === 'trench') { if (o.connectedTrench && mode==='leg') c = 1; continue; }
    // 24.8 / 42.1 "(except along a road)" / 42.7 (puente): por carretera no se paga el hexside de bocage ni de arroyo (la carretera cruza por un hueco/puente)
    // El Tank Obstacle NO tiene excepción: en el arte (mapas 7 y 11) la zanja está dibujada SOBRE la carretera, cortándola, y no hay puente (42.2).
    if (road && (s === 'bocage' || s === 'stream')) continue;
    c = (h[mode] === INF || c === INF) ? INF : c + h[mode];
  }
  if (o.levelUp > 0) c += o.levelUp * (mode === 'leg' ? ELEVATION.upLeg : ELEVATION.upVehicle);
  if (adv && c !== INF) c = 'advanceOnly';
  return c;
}
module.exports = { INF, TYPE_ORDER, TYPES, FEATURES, HEXSIDE, ELEVATION, FORTS, entryCost };
