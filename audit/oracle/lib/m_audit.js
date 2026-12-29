'use strict';
// Bloque M: auditoría de consistencia del oráculo (limits.json <-> checks <-> cláusulas <-> PENDIENTES/RULES_DOUBTS). Sin dependencias del motor.
// Reglas verificadas (cada fallo es un error del oráculo, no del motor):
//  L1 toda entrada de limits.json tiene id único, bloque, regla, motivo, fuente, estado (convertida|irreductible), tipo_cierre y cierre_L.
//  L2 irreductible => metodo_alterno + el check `<id>-WEAK` EMITIDO por algún check/directed/lib (literal o plantilla), o `check_weak` con IDs que existen en el código.
//  L3 convertida => todo `check_L` existe (checks/L.js o directed/L.js para `L.*`; el resto como ID literal en el código).
//  L4 todo ID `-WEAK` emitido (literal) por el código tiene entrada en limits.json (y toda plantilla coincide con >=1 entrada).
//  L5 toda cláusula de clauses/*.src.js con clase L (LIMITE) tiene entrada en limits.json.
//  L6 cada línea "abierta" de engine/PENDIENTES.md y engine/RULES_DOUBTS.md está mapeada en pendientes_map.json a entradas de limits.json (que existen) o declarada resuelta con motivo.
const fs = require('fs'), path = require('path');
const O = path.resolve(__dirname, '..'), ROOT = path.resolve(O, '../..');
const read = (p) => fs.readFileSync(p, 'utf8');
const strip = (id) => id.replace(/-WEAK$/, '');

function sources() {
  const out = {};
  for (const d of ['checks', 'directed', 'lib']) for (const f of fs.readdirSync(path.join(O, d))) if (/\.js$/.test(f) && f !== 'm_audit.js') out[`${d}/${f}`] = read(path.join(O, d, f));
  return out;
}
// IDs -WEAK emitidos: literales y plantillas. Los comentarios `//` de línea se ignoran.
function emittedWeak(src) {
  const lit = new Map(), pat = [];
  const add = (m, k, f) => { (m.get(k) || m.set(k, new Set()).get(k)).add(f); };
  for (const [f, raw] of Object.entries(src)) {
    const s = raw.split('\n').map((l) => l.replace(/^\s*\/\/.*$/, '')).join('\n');
    for (const m of s.matchAll(/[A-Za-z0-9_.:\-]+-WEAK\b/g)) { const id = m[0]; if (id === '-WEAK') continue; add(lit, id, f); }
    // plantillas `...${x}...-WEAK`
    for (const m of s.matchAll(/`([^`]*\$\{[^`]*)-WEAK`/g)) pat.push({ re: new RegExp('^' + m[1].replace(/[.*+?^()|[\]\\]/g, '\\$&').replace(/\$\{[^}]*\}/g, '[\\w.]+') + '-WEAK$'), src: f, txt: '`' + m[1] + '-WEAK`' });
    // concatenación 'prefijo' + expr + '-WEAK' (expr con lim: 'X' del mismo fichero)
    for (const m of s.matchAll(/(['"])([\w.\-:]+)\1\s*\+\s*[\w.\[\]()?:' ]+?\s*\+\s*(['"])-WEAK\3/g)) {
      const lims = [...s.matchAll(/\blim: '(\w+)'/g)].map((x) => x[1]);
      if (lims.length) for (const l of new Set(lims)) add(lit, m[2] + l + '-WEAK', f); else pat.push({ re: new RegExp('^' + m[2].replace(/[.]/g, '\\.') + '.+-WEAK$'), src: f, txt: m[0] });
    }
  }
  // tokens parciales de plantilla (p.ej. "-place-WEAK" de `sc${sc}-place-WEAK`) no son IDs
  for (const k of [...lit.keys()]) if (/^-/.test(k) || pat.some((p) => p.txt.includes(k) && !p.re.test(k) && /\$\{/.test(p.txt))) lit.delete(k);
  return { lit, pat };
}
function clauseTable() {
  const files = fs.readdirSync(path.join(O, 'clauses')).filter((f) => /\.src\.js$/.test(f) && !/^L\./.test(f)), by = {};
  for (const f of files) { const m = require(path.join(O, 'clauses', f)); if (m && m.C) by[f.replace('.src.js', '')] = m.C; }
  return by;
}
const KW = /DUDA|Duda\b|Dudas abiertas|Abiert|No resolubles|NO COMPROBABLE|sin verificar|aproxima|heurístic|el reglamento no lo dice|lectura (conservadora|literal)|limitación conocida|sin otra fuente|no lo cubre|Límite estructural|Decisiones mías/;
const SEC_OPEN = /No resolubles|Decisiones mías|Reglas posiblemente sin cubrir/;
function openLines() {
  const res = [];
  for (const f of ['PENDIENTES.md', 'RULES_DOUBTS.md']) {
    let sec = '';
    read(path.join(ROOT, 'engine', f)).split('\n').forEach((l, i) => {
      if (/^#{1,3} /.test(l) || /^(No resolubles|Abiertos|Confirmadas|Cambios de comportamiento|Corregido)/.test(l)) { sec = l; if (/^#{1,3} /.test(l)) return; }
      if (!l.trim() || /^# /.test(l)) return;
      const item = /^(\d+\.|[A-Z]+\d*-\d+[.:]|[-*] )/.test(l.trim());
      if ((SEC_OPEN.test(sec) && item) || KW.test(l)) res.push({ file: f, line: i + 1, text: l });
    });
  }
  return res;
}
function audit(opts = {}) {
  const errors = [], info = {};
  const L = opts.limits || JSON.parse(read(path.join(O, 'limits.json'))), src = sources(), { lit, pat } = emittedWeak(src);
  const all = Object.values(src).join('\n'), C = clauseTable();
  const clauseIds = new Set(Object.values(C).flat().map((c) => c[0]));
  const exists = (id) => all.includes(id) || clauseIds.has(id) || all.includes(id.replace(/^[A-Za-z0-9]+:/, ''));
  const seen = new Set(), byId = new Map();
  for (const e of L) {
    for (const k of ['id', 'bloque', 'regla', 'motivo', 'fuente', 'estado', 'tipo_cierre', 'cierre_L']) if (!e[k]) errors.push(`L1 ${e.id || '?'}: falta ${k}`);
    if (seen.has(e.id)) errors.push(`L1 ${e.id}: id duplicado`); seen.add(e.id); byId.set(strip(e.id), e);
    if (!['convertida', 'irreductible'].includes(e.estado)) errors.push(`L1 ${e.id}: estado inválido ${e.estado}`);
  }
  const rows = [];
  for (const e of L) {
    const weak = strip(e.id) + '-WEAK'; let weakOk = null, how = '';
    if (e.estado === 'irreductible') {
      if (!e.metodo_alterno) errors.push(`L2 ${e.id}: irreductible sin metodo_alterno`);
      const direct = lit.has(weak) || pat.some((p) => p.re.test(weak));
      const alt = Array.isArray(e.check_weak) && e.check_weak.length && e.check_weak.every((c) => exists(c));
      if (Array.isArray(e.check_weak)) for (const c of e.check_weak) if (!exists(c)) errors.push(`L2 ${e.id}: check_weak inexistente ${c}`);
      weakOk = direct || alt; how = direct ? weak + ' (' + [...(lit.get(weak) || [])].join(',') + ')' : alt ? 'alterno: ' + e.check_weak.join(',') : '';
      if (!weakOk) errors.push(`L2 ${e.id}: ningún check emite ${weak} ni check_weak válido`);
    } else {
      const cl = e.check_L || []; if (!cl.length) errors.push(`L3 ${e.id}: convertida sin check_L`);
      for (const c of cl) { const id = c.replace(/^directed:/, '').replace(/ D\d+.*$/, ''); const ok = c.startsWith('directed:') ? src['directed/L.js'].includes(c.replace(/^directed:L /, '')) || src['directed/L.js'].includes('D') : exists(id); if (!ok) errors.push(`L3 ${e.id}: check_L inexistente ${c}`); }
      weakOk = (e.check_L || []).length > 0; how = 'check_L: ' + (e.check_L || []).join(',');
    }
    rows.push({ id: e.id, bloque: e.bloque, estado: e.estado, tipo: e.tipo_cierre, weak: weakOk, how, motivo: e.motivo, alterno: e.metodo_alterno || '' });
  }
  // L4: emitido sin entrada
  for (const [id, fs_] of lit) if (!byId.has(strip(id))) errors.push(`L4 ${id}: emitido por ${[...fs_].join(',')} sin entrada en limits.json`);
  for (const p of pat) if (![...byId.keys()].some((k) => p.re.test(k + '-WEAK'))) errors.push(`L4 plantilla ${p.txt} (${p.src}) no coincide con ninguna entrada`);
  // L5: cláusulas L
  let nL = 0; for (const [b, cl] of Object.entries(C)) for (const c of cl) if (c[3] === 'L') { nL++; if (!byId.has(strip(c[0]))) errors.push(`L5 ${b}:${c[0]}: cláusula LIMITE sin entrada en limits.json`); }
  // L6: pendientes
  const map = opts.map || JSON.parse(read(path.join(O, 'pendientes_map.json'))), ol = openLines(), used = new Set();
  for (const m of map) {
    for (const id of m.limits || []) if (!byId.has(strip(id))) errors.push(`L6 mapa: ${m.anchor.slice(0, 30)} → limits ${id} no existe`);
    if (!(m.limits && m.limits.length) && !m.resuelto) errors.push(`L6 mapa: ${m.anchor.slice(0, 30)} sin limits ni 'resuelto'`);
  }
  for (const o of ol) { const m = map.find((x) => x.file === o.file && o.text.includes(x.anchor)); if (!m) errors.push(`L6 ${o.file}:${o.line}: pendiente sin mapear: ${o.text.slice(0, 90)}`); else used.add(m); }
  for (const m of map) if (!used.has(m)) errors.push(`L6 mapa obsoleto (ancla sin línea): ${m.file} «${m.anchor}»`);
  Object.assign(info, { limits: L.length, convertidas: L.filter((e) => e.estado === 'convertida').length, irreductibles: L.filter((e) => e.estado === 'irreductible').length, weakLiterales: lit.size, plantillas: pat.length, clausulasL: nL, pendientesAbiertos: ol.length, mapa: map.length });
  return { errors, info, rows };
}
module.exports = { audit, emittedWeak, sources, clauseTable, openLines };
if (require.main === module) {
  const r = audit(); console.log(JSON.stringify(r.info)); for (const e of r.errors) console.log('✗ ' + e);
  if (process.argv.includes('--table')) for (const x of r.rows) console.log([x.id, x.bloque, x.estado, x.tipo, x.weak ? 'WEAK-OK' : 'SIN-WEAK', x.how].join(' | '));
  console.log(r.errors.length ? `${r.errors.length} errores` : 'limits.json ↔ checks ↔ cláusulas ↔ pendientes: consistente'); process.exit(r.errors.length ? 1 : 0);
}
