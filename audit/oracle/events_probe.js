'use strict';
// Recoge tipos de evento y un ejemplo de cada uno, y tipos de acción, jugando partidas rápidas (genera EVENTS.md)
const R = require('../../engine/rules'), C = require('../../engine/core'), AI = require('../../ai/ai');
const ev = {}, ac = {};
for (const sc of [0, 3, 5, 8, 10, 13]) { let S = R.createState(sc, { seed: 11 }); const rng = C.makeRng(5), rngA = C.makeRng(9); let n = 0;
  while (S.phase !== 'over' && n++ < 4000) { const side = R.toAct(S); const a = AI.choose(S, side, 'easy', rng, {}); const r = R.apply(S, a, rngA, { validate: false }); if (!r.ok) break;
    (ac[a.type] = ac[a.type] || { n: 0, ex: JSON.stringify(a).slice(0, 200) }).n++;
    for (const e of r.events) { const k = e.e || e.t; (ev[k] = ev[k] || { n: 0, ex: JSON.stringify(e).slice(0, 260) }).n++; } S = r.state; } }
let o = '# Eventos y acciones observados (autogenerado por audit/oracle/events_probe.js)\n\n## Eventos (campo `e`)\n';
for (const k of Object.keys(ev).sort()) o += `- **${k}** (${ev[k].n}): \`${ev[k].ex}\`\n`;
o += '\n## Acciones\n'; for (const k of Object.keys(ac).sort()) o += `- **${k}** (${ac[k].n}): \`${ac[k].ex}\`\n`;
require('fs').writeFileSync(__dirname + '/EVENTS.md', o); console.log(Object.keys(ev).length, 'eventos', Object.keys(ac).length, 'acciones');
