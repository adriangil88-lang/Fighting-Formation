'use strict';
const { DIE_LADDER, MELEE, BARRAGE, BARRAGE_COLS, ACCURACY } = require('./tables');

// RNG inyectable (para IA/tests). rng() -> [0,1)
function makeDice(rng) {
  const d = (n) => 1 + Math.floor(rng() * n);
  return { d, roll2: (n) => [d(n), d(n)] };
}
// Escalera de dados: base 2d10 (índice 3). mod en pasos de "D". Devuelve tamaño de dado o 0 (fallo automático).
function dieSize(netMod) {
  const idx = 3 + netMod;
  if (idx < 1) return 0; // menos de 2d6 => fallo automático (34.13)
  return DIE_LADDER[Math.min(idx, 5)];
}

// --- Fuego directo (34.1). Devuelve descripción del modificador de dados y rango.
function directFireDiceMod(o) {
  // o: {assault, range, printedRange, adjacent, pivoted, flankLoose, apOpFire}
  let m = 0;
  if (o.assault) m -= 1;
  if (o.range > 2 * o.printedRange) m -= 2; else if (o.range > o.printedRange) m -= 1;
  if (o.range === 1) m += 1; // fuego a hex adyacente
  if (o.pivoted) m -= 2;
  if (o.flankLoose) m -= 1;
  if (o.apOpFire) m -= 1;
  return m;
}
function rangeAllowed(range, printedRange) { return range <= 3 * printedRange; }

// Tirada de ataque: devuelve {miss, dice, total}
function attackRoll(dice, size, hindrance, fp) {
  if (size === 0) return { miss: true, auto: true, dice: [], total: 0 };
  const r = dice.roll2(size);
  if (r[0] <= hindrance || r[1] <= hindrance) return { miss: true, dice: r, total: 0 };
  return { miss: false, dice: r, total: r[0] + r[1] + fp };
}
// Defensa (34.15): DT >= AT => sin efecto. Empate gana el último dado (defensor).
function defenseRoll(dice, defense, cover) {
  const r = dice.roll2(10);
  const dt = r[0] + r[1] + defense + cover;
  return { dice: r, dt };
}
const isHit = (dt, at) => dt < at;

// ROF (34.33/35.63): spent si algún dado de ataque <= ROF
const becomesSpent = (dice, rof) => dice.length > 0 && (dice[0] <= rof || dice[1] <= rof);

// --- Melé (34.2)
function meleeDiceMod(o) { // o:{firerPlatoon, targetInColumn, firerInColumn, targetFortified}
  let m = 0;
  if (o.firerPlatoon) m += 1;
  if (o.targetInColumn) m += 1;
  if (o.firerInColumn) m -= 1;
  if (o.targetFortified) m -= 1;
  return m;
}
function meleeTarget(side, firerKey, targetKey) {
  const t = MELEE[side]; const row = t.rows[firerKey]; const ci = t.cols.indexOf(targetKey);
  if (!row || ci < 0) throw new Error(`melee lookup ${side} ${firerKey} -> ${targetKey}`);
  return row[ci];
}
function meleeRoll(dice, size, hindrance, target) {
  if (size === 0) return { miss: true, auto: true };
  const r = dice.roll2(size);
  if (r[0] <= hindrance || r[1] <= hindrance) return { miss: true, dice: r };
  const sum = r[0] + r[1];
  return { miss: sum < target, dice: r, sum };
}

// --- Barrage (26)
function barrageTarget(asset, col, cover, opts = {}) {
  const base = BARRAGE[asset][BARRAGE_COLS.indexOf(col)];
  if (base === null || base === undefined) return null;
  let t = base + (cover || 0);
  if (opts.woodsArtillery) t -= 2; // 4b
  return t;
}
const barrageHit = (dice, target) => { const r = dice.roll2(20); return { dice: r, hit: r[0] + r[1] >= target }; };

// Hex cúbico/axial para flat-top: dir 0=N,1=NE,2=SE,3=S,4=SW,5=NW (axial q,r)
const DIRS = [[0,-1],[1,-1],[1,0],[0,1],[-1,1],[-1,0]];
function accuracyOffset(roll, rotation = 0) { // rotation: giro por orientación del mapa (0 = norte de mapa hacia fila 1)
  const a = ACCURACY[Math.min(roll, 20)];
  if (a.dist === 0) return [0, 0];
  const d = DIRS[(a.dir + rotation) % 6];
  return [d[0] * a.dist, d[1] * a.dist];
}
module.exports = { makeDice, dieSize, directFireDiceMod, rangeAllowed, attackRoll, defenseRoll, isHit, becomesSpent,
  meleeDiceMod, meleeTarget, meleeRoll, barrageTarget, barrageHit, accuracyOffset, DIRS };
