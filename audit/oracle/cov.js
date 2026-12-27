'use strict';
// uso: node audit/oracle/cov.js <bloque> out1.json [out2.json ...]  -> IDs D/S/F/E sin ok en las partidas (de harness --json) ni en dirigidos (directed/<B>.js --json)
const fs = require('fs'); const [blk, ...files] = process.argv.slice(2);
const { C } = require(`./clauses/${blk}.src.js`); const ok = new Set();
for (const f of files) { if (!fs.existsSync(f)) continue; const j = JSON.parse(fs.readFileSync(f, 'utf8')); for (const k of Object.keys(j.checked || j)) if (k[0] !== '~') ok.add(k); }
const miss = C.filter(([id, , , c]) => ['D', 'S', 'F', 'E'].includes(c) && !ok.has(id)).map((x) => x[0]);
const weak = C.filter(([, , , c]) => c === 'L').map((x) => x[0] + '-WEAK').filter((id) => !ok.has(id));
console.log(`cobertura ${blk}: ${C.filter(([, , , c]) => ['D', 'S', 'F', 'E'].includes(c)).length - miss.length}/${C.filter(([, , , c]) => ['D', 'S', 'F', 'E'].includes(c)).length} IDs con ok>=1; sin ok: ${miss.join(' ') || '-'}; WEAK sin ok: ${weak.join(' ') || '-'}`);
