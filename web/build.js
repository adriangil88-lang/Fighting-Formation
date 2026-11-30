#!/usr/bin/env node
'use strict';
// Empaqueta motor (CommonJS) + datos + imágenes en web/dist/ (sin npm, sin bundler).
//   node web/build.js [--img DIR] [--no-images]
// Resultado: dist/index.html (abrible con file:// o `python3 -m http.server -d web/dist`).
const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const WEB = __dirname;
const ROOT = path.join(WEB, '..');
const DIST = path.join(WEB, 'dist');
const argv = process.argv.slice(2);
const argOf = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const IMG_CANDIDATES = [
  argOf('--img'), process.env.FF_IMG,
  '/tmp/claude-0/-home-claude/07baac3e-fae5-5ecf-a7e1-0548108240a2/scratchpad/ff/images',
  path.join(ROOT, 'data', 'images'),
].filter(Boolean);
const IMG = IMG_CANDIDATES.find((d) => fs.existsSync(d));

const mkdir = (d) => fs.mkdirSync(d, { recursive: true });
const clean = (s) => s.replace(/ /g, '_');
const hasConvert = (() => { try { cp.execSync('convert -version', { stdio: 'ignore' }); return true; } catch (e) { return false; } })();

mkdir(DIST); mkdir(path.join(DIST, 'img')); mkdir(path.join(DIST, 'maps'));

// ---------------------------------------------------------------- motor + datos -> engine.js
const files = {}; // ruta virtual -> texto
const mods = {};  // ruta virtual -> código
const V = '/ff';
for (const f of fs.readdirSync(path.join(ROOT, 'engine'))) {
  const p = path.join(ROOT, 'engine', f);
  if (f.endsWith('.js')) mods[`${V}/engine/${f}`] = fs.readFileSync(p, 'utf8');
  else if (f.endsWith('.json')) files[`${V}/engine/${f}`] = JSON.stringify(JSON.parse(fs.readFileSync(p, 'utf8')));
}
// JSON sueltos en data/ (p. ej. extra.json) hasta 400 KB: el motor puede requerirlos
for (const f of fs.readdirSync(path.join(ROOT, 'data'))) {
  const p = path.join(ROOT, 'data', f);
  if (f.endsWith('.json') && !/^(vsav_state|scenarios_raw)\.json$/.test(f) && fs.statSync(p).size < 400 * 1024) files[`${V}/data/${f}`] = JSON.stringify(JSON.parse(fs.readFileSync(p, 'utf8')));
}
for (const sub of ['maps', 'terrain', 'scenarios', 'crest']) {
  for (const f of fs.readdirSync(path.join(ROOT, 'data', sub))) {
    if (!f.endsWith('.json')) continue;
    files[`${V}/data/${sub}/${f}`] = JSON.stringify(JSON.parse(fs.readFileSync(path.join(ROOT, 'data', sub, f), 'utf8')));
  }
}

let out = `/* generado por web/build.js — no editar */\n(function(global){\n'use strict';\n`;
out += `var __FILES=${JSON.stringify(files)};\nvar __DEFS={};\nvar __CACHE={};\n`;
out += `function __norm(p){var a=p.split('/'),o=[];for(var i=0;i<a.length;i++){var s=a[i];if(s===''||s==='.')continue;if(s==='..')o.pop();else o.push(s);}return '/'+o.join('/');}\n`;
out += `function __dir(p){var i=p.lastIndexOf('/');return i<=0?'/':p.slice(0,i);}\n`;
out += `var __path={join:function(){return __norm([].slice.call(arguments).join('/'));},resolve:function(){return __norm([].slice.call(arguments).join('/'));},dirname:__dir,basename:function(p){return p.slice(p.lastIndexOf('/')+1);},sep:'/'};\n`;
out += `var __fs={readFileSync:function(p){var k=__norm(String(p));if(!(k in __FILES)){var e=new Error('ENOENT: '+p);e.code='ENOENT';throw e;}return __FILES[k];},existsSync:function(p){return __norm(String(p)) in __FILES;}};\n`;
out += `function __notFound(n){var e=new Error("Cannot find module '"+n+"'");e.code='MODULE_NOT_FOUND';return e;}\n`;
out += `function __makeRequire(dir){return function(name){\n  if(name==='fs')return __fs;if(name==='path')return __path;\n  if(name.charAt(0)!=='.'&&name.charAt(0)!=='/')throw __notFound(name);\n  var base=__norm(name.charAt(0)==='/'?name:dir+'/'+name);\n  var c=[base,base+'.js',base+'.json'];\n  for(var i=0;i<c.length;i++){var id=c[i];\n    if(id in __CACHE)return __CACHE[id].exports;\n    if(id in __DEFS){var m={exports:{}};__CACHE[id]=m;__DEFS[id](m,m.exports,__makeRequire(__dir(id)),id,__dir(id));return m.exports;}\n    if(id in __FILES&&/\\.json$/.test(id)){var j={exports:JSON.parse(__FILES[id])};__CACHE[id]=j;return j.exports;}\n  }\n  throw __notFound(name);};}\n`;
for (const [id, code] of Object.entries(mods)) {
  out += `__DEFS[${JSON.stringify(id)}]=function(module,exports,require,__filename,__dirname){\n${code}\n};\n`;
}
out += `global.FFEngine={require:__makeRequire('${V}/engine'),hasFire:${JSON.stringify(!!mods[V + '/engine/fire.js'])},modules:Object.keys(__DEFS)};\n})(typeof window!=='undefined'?window:self);\n`;
fs.writeFileSync(path.join(DIST, 'engine.js'), out);

// ---------------------------------------------------------------- imágenes
let nImg = 0;
if (IMG && !argv.includes('--no-images')) {
  const keep = (f) => /\.(png|jpg)$/i.test(f) && (
    /^(US|GE|BR|Ge|ge)[_-].*\.png$/.test(f) || /^Hit_.*\.png$/.test(f) || /^Terrain_Marker_.*\.png$/.test(f) ||
    /^Marker_.*\.png$/.test(f) || /^Sighting_.*\.png$/.test(f) || /^(Inside_Crater|OrderCube|InitiativePawn|Layer_Spent|Icon_Spent)\.png$/.test(f) ||
    /^Obstacle Breach\.jpg$/.test(f) || /^US29_card\d+\.jpg$/.test(f) || /^FF-29_Fate_(US|GE)\.jpg$/.test(f));
  for (const f of fs.readdirSync(IMG)) {
    if (!keep(f)) continue;
    const dst = path.join(DIST, 'img', clean(f));
    if (false) {}
    else fs.copyFileSync(path.join(IMG, f), dst);
    nImg++;
  }
  // mapas: reducidos a un máximo de 2560 px de ancho (las coordenadas de hex usan el tamaño original; app.js escala)
  for (let n = 0; n < 14; n++) {
    const pad = String(n).padStart(2, '0');
    const src = [path.join(ROOT, 'data', `FF-29_Map-${pad}.jpg`), path.join(IMG, `FF-29_Map-${pad}.jpg`)].find((p) => fs.existsSync(p));
    if (!src) { console.warn('falta mapa', pad); continue; }
    fs.copyFileSync(src, path.join(DIST, 'maps', `map${pad}.jpg`)); // imagen original de VASSAL, sin recomprimir
  }
} else console.warn('Sin directorio de imágenes: dist/img queda vacío (la app usa marcadores de texto).');

// ---------------------------------------------------------------- reglas (rules/*.pdf -> dist/rules/: PDF originales + índice de texto por página; visor pdf.js en dist/pdfjs/)
(function () {
  const { execFileSync } = require('child_process');
  const RD = path.join(DIST, 'rules'); mkdir(RD);
  const books = [['rulebook', 'Reglamento de la serie (Series Rulebook)'], ['playbook', 'Playbook de la 29.ª DI (reglas exclusivas)'], ['scenarios', 'Escenarios (Scenarios 2025)'], ['playaid', 'Hoja de ayuda (Play Aid)']];
  const idx = { books: [] };
  for (const [id, title] of books) {
    const pdf = path.join(ROOT, 'rules', id + '.pdf');
    if (!fs.existsSync(pdf)) { console.warn('Falta rules/' + id + '.pdf: sin ese documento'); continue; }
    try {
      fs.copyFileSync(pdf, path.join(RD, id + '.pdf'));
      const info = execFileSync('pdfinfo', [pdf]).toString('utf8'); const n = +/Pages:\s+(\d+)/.exec(info)[1];
      const pages = [];
      for (let i = 1; i <= n; i++) pages.push({ text: execFileSync('pdftotext', ['-f', String(i), '-l', String(i), pdf, '-']).toString('utf8').replace(/\s+/g, ' ').trim() });
      idx.books.push({ id, title, file: id + '.pdf', pages });
    } catch (e) { console.warn('No se pudo procesar ' + id + ': ' + e.message); }
  }
  fs.writeFileSync(path.join(RD, 'index.js'), 'window.FF_RULES = ' + JSON.stringify(idx) + ';\n');
  const PJ = '/opt/npm-tools/node_modules/pdfjs-dist', PD = path.join(DIST, 'pdfjs'); mkdir(PD);
  for (const f of ['pdf.min.mjs', 'pdf.worker.min.mjs']) fs.copyFileSync(path.join(PJ, 'build', f), path.join(PD, f));
  mkdir(path.join(PD, 'standard_fonts')); for (const f of fs.readdirSync(path.join(PJ, 'standard_fonts'))) fs.copyFileSync(path.join(PJ, 'standard_fonts', f), path.join(PD, 'standard_fonts', f));
  console.log('Documentos: ' + idx.books.map((b) => b.id + ' ' + b.pages.length + ' págs').join(', '));
})();

// ---------------------------------------------------------------- app
const SRC = path.join(WEB, 'src');
const order = ['names.js', 'board.js', 'ai.js', 'rules.js', 'faq.js', 'net.js', 'tutorial.js', 'app.js'];
// ---------------------------------------------------------------- IA (ai/): ai.js, online.js, pesos (weights.json -> weights.js) y worker
mkdir(path.join(DIST, 'ai'));
const W = JSON.parse(fs.readFileSync(path.join(ROOT, 'ai', 'weights.json'), 'utf8'));
fs.writeFileSync(path.join(DIST, 'ai', 'weights.js'), `// generado por web/build.js desde ai/weights.json (v${W.version})\n(typeof window !== 'undefined' ? window : globalThis).FFAI_WEIGHTS = ${JSON.stringify(W)};\n`);
fs.copyFileSync(path.join(ROOT, 'ai', 'weights.json'), path.join(DIST, 'ai', 'weights.json'));
for (const f of ['ai.js', 'online.js', 'adapt.js']) fs.copyFileSync(path.join(ROOT, 'ai', f), path.join(DIST, 'ai', f));
fs.copyFileSync(path.join(WEB, 'src', 'ai.worker.js'), path.join(DIST, 'ai.worker.js'));
fs.copyFileSync(path.join(WEB, 'src', 'train.worker.js'), path.join(DIST, 'train.worker.js'));
let app = '/* generado por web/build.js */\n';
for (const f of order) app += `\n/* ===== ${f} ===== */\n` + fs.readFileSync(path.join(SRC, f), 'utf8') + '\n';
fs.writeFileSync(path.join(DIST, 'app.js'), app);
fs.copyFileSync(path.join(SRC, 'style.css'), path.join(DIST, 'style.css'));
fs.copyFileSync(path.join(SRC, 'index.html'), path.join(DIST, 'index.html'));
console.log(`IA: pesos v${W.version}, ai/ai.js + ai/online.js + ai.worker.js`);
console.log(`dist listo: engine.js ${(out.length / 1024) | 0} KB, ${nImg} imágenes${hasConvert ? '' : ' (sin ImageMagick: mapas sin reducir)'}, motor fire.js: ${!!mods[V + '/engine/fire.js']}`);
try { require(path.join(ROOT, 'engine', 'rules.js')); } catch (e) { console.warn('AVISO: el motor no carga ahora mismo en node (' + e.message.split('\n')[0] + '); dist puede no funcionar hasta que se complete.'); }

// ---------------------------------------------------------------- modo sin conexión (PWA): manifest, iconos y service worker con precaché
(function () {
  const crypto = require('crypto'), { execFileSync } = require('child_process');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="90" fill="#e0a030"/><text x="256" y="330" font-size="240" font-weight="700" text-anchor="middle" font-family="sans-serif" fill="#1b1305">FF</text></svg>';
  fs.writeFileSync(path.join(DIST, 'icon.svg'), svg);
  for (const n of [192, 512]) { try { execFileSync('convert', ['-background', 'none', '-density', '300', path.join(DIST, 'icon.svg'), '-resize', n + 'x' + n, path.join(DIST, 'icon-' + n + '.png')]); } catch (e) { console.warn('Sin icono PNG ' + n + ': ' + e.message); } }
  const icons = [192, 512].filter((n) => fs.existsSync(path.join(DIST, 'icon-' + n + '.png'))).map((n) => ({ src: 'icon-' + n + '.png', sizes: n + 'x' + n, type: 'image/png', purpose: 'any' }));
  icons.push({ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' });
  if (fs.existsSync(path.join(WEB, 'LEEME.txt'))) fs.copyFileSync(path.join(WEB, 'LEEME.txt'), path.join(DIST, 'LEEME.txt'));
  fs.writeFileSync(path.join(DIST, 'manifest.webmanifest'), JSON.stringify({ name: 'Fighting Formations: 29th ID', short_name: 'FF-29', start_url: './index.html', scope: './', display: 'standalone', background_color: '#11141a', theme_color: '#11141a', lang: 'es', icons }));
  const files = []; (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else files.push(path.relative(DIST, p).split(path.sep).join('/')); } })(DIST);
  const list = files.filter((f) => f !== 'sw.js' && !/^rules\//.test(f)); // el reglamento y el playbook se guardan al abrirlos
  const h = crypto.createHash('sha1'); for (const f of list) { h.update(f); h.update(fs.readFileSync(path.join(DIST, f))); }
  const ver = h.digest('hex').slice(0, 12);
  fs.writeFileSync(path.join(DIST, 'sw.js'), `// generado por web/build.js: precaché de toda la aplicación para jugar sin conexión
const CACHE = 'ff29-${ver}';
const FILES = ${JSON.stringify(list)};
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('ff29-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => { if (e.request.method !== 'GET') return; e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request).then((n) => { if (n && n.ok && /\\/rules\\//.test(e.request.url)) { const cl = n.clone(); caches.open(CACHE).then((c) => c.put(e.request, cl)); } return n; }).catch(() => (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())))); });
`);
  console.log('Offline: sw.js ' + ver + ', ' + list.length + ' archivos en precaché');
})();
