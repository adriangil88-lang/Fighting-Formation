'use strict';
// Visor de documentos: PDF originales (Reglamento, Playbook, Escenarios, Hoja de ayuda) con pdf.js sin conexión.
// Desplegable para elegir el documento y buscador de palabras (índice de texto por página en rules/index.js -> window.FF_RULES).
(function (global) {
  const h = (tag, attrs, ...kids) => {
    if (attrs != null && (typeof attrs !== 'object' || attrs.nodeType || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
    const m = /^([a-z0-9]+)((?:\.[\w-]+)*)$/i.exec(tag); const el = document.createElement(m[1]); if (m[2]) el.className = m[2].slice(1).replace(/\./g, ' ');
    for (const k in (attrs || {})) { const v = attrs[k]; if (v == null || v === false) continue; if (k === 'style') Object.assign(el.style, v); else if (k.startsWith('on')) el[k] = v; else el.setAttribute(k, v === true ? '' : v); }
    for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
    return el;
  };
  const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  let loading = null, lib = null; const docs = {};
  function load() {
    if (global.FF_RULES) return Promise.resolve(global.FF_RULES);
    if (!loading) loading = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'rules/index.js'; s.onload = () => res(global.FF_RULES); s.onerror = () => { loading = null; rej(new Error('No se pudieron cargar los documentos')); }; document.head.append(s); });
    return loading;
  }
  function pdfjs() {
    if (!lib) lib = import(new URL('pdfjs/pdf.min.mjs', document.baseURI).href).then((m) => { m.GlobalWorkerOptions.workerSrc = new URL('pdfjs/pdf.worker.min.mjs', document.baseURI).href; return m; }).catch((e) => { lib = null; throw e; });
    return lib;
  }
  function getDoc(b) {
    if (!docs[b.id]) docs[b.id] = pdfjs().then((m) => m.getDocument({ url: new URL('rules/' + b.file, document.baseURI).href, standardFontDataUrl: new URL('pdfjs/standard_fonts/', document.baseURI).href }).promise).catch((e) => { delete docs[b.id]; throw e; });
    return docs[b.id];
  }
  const st = { book: 0, page: 0, q: '', zoom: 1, rot: 0 };
  function open(opts) {
    opts = opts || {};
    load().then((D) => build(D, opts), (e) => alert(e.message));
  }
  function build(D, opts) {
    if (!D.books.length) return alert('No hay documentos incluidos en esta versión.');
    document.querySelector('.rules-wrap') && document.querySelector('.rules-wrap').remove();
    if (opts.book != null) { st.book = Math.min(opts.book, D.books.length - 1); st.page = 0; st.rot = 0; }
    if (opts.q != null) { st.q = opts.q; st.page = 0; const lq = norm(opts.q), bp = D.books[st.book].pages; const k = bp.findIndex((p, i) => i >= 2 && norm(p.text).includes(lq)); if (k >= 0) st.page = k; }
    const wrap = h('div.rules-wrap'), top = h('div.rules-top'), body = h('div.rules-body'), side = h('div.rules-side'), view = h('div.rules-view');
    const close = () => { wrap.remove(); document.removeEventListener('keydown', key); window.removeEventListener('resize', onResize); };
    const key = (e) => { if (e.key === 'Escape') close(); else if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'SELECT') { if (e.key === 'ArrowRight' || e.key === 'PageDown') go(1); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(-1); } };
    document.addEventListener('keydown', key);
    let rt = 0; const onResize = () => { clearTimeout(rt); rt = setTimeout(() => drawView(true), 200); }; window.addEventListener('resize', onResize);
    const bk = () => D.books[st.book];
    const sel = h('select.rules-sel', { 'aria-label': 'Documento', onchange: (e) => { st.book = +e.target.value; st.page = 0; st.rot = 0; draw(); } }, D.books.map((b, i) => h('option', { value: i, selected: i === st.book }, b.title)));
    let tm = 0;
    const inp = h('input', { type: 'search', placeholder: 'Buscar una palabra (en inglés), p. ej. bocage, 24.1…', value: st.q, 'aria-label': 'Buscar en los documentos', oninput: (e) => { st.q = e.target.value; clearTimeout(tm); tm = setTimeout(() => { drawSide(); drawView(true); }, 160); }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); step(e.shiftKey ? -1 : 1); } } });
    const prevB = h('button', { title: 'Resultado anterior', onclick: () => step(-1) }, '▲'), nextB = h('button', { title: 'Resultado siguiente', onclick: () => step(1) }, '▼');
    top.append(h('b', '📖'), sel, h('div.rules-find', inp, prevB, nextB), h('button', { onclick: close }, '✕ Cerrar'));
    let hits = [];
    function computeHits() { const q = norm(st.q.trim()); hits = []; if (!q) return; D.books.forEach((bb, bi) => bb.pages.forEach((p, i) => { if (norm(p.text).includes(q)) hits.push({ bi, i }); })); }
    function step(d) {
      if (!hits.length) return; let k = hits.findIndex((x) => x.bi === st.book && x.i === st.page);
      k = k < 0 ? (d > 0 ? hits.findIndex((x) => x.bi > st.book || (x.bi === st.book && x.i > st.page)) : -1) : k + d;
      if (k < 0 && d < 0) k = hits.length - 1; if (k < 0 || k >= hits.length) k = d > 0 ? 0 : hits.length - 1;
      const t = hits[k]; if (t.bi !== st.book) { st.book = t.bi; sel.value = t.bi; } st.page = t.i; drawSide(); drawView();
    }
    function go(d) { const n = bk().pages.length; const p = Math.max(0, Math.min(n - 1, st.page + d)); if (p !== st.page) { st.page = p; drawView(); highlightSide(); } }
    function setZoom(z) { st.zoom = Math.max(0.5, Math.min(4, z)); drawView(true); }
    let token = 0;
    const msg = (t) => h('div.muted', { style: { padding: '24px', textAlign: 'center' } }, t);
    async function drawView(keepScroll) {
      const my = ++token, b = bk(), n = b.pages.length, sy = view.scrollTop;
      const pn = h('input', { type: 'number', min: 1, max: n, value: st.page + 1, 'aria-label': 'Número de página', onchange: (e) => { const v = Math.max(1, Math.min(n, +e.target.value || 1)) - 1; st.page = v; drawView(); highlightSide(); }, onkeydown: (e) => { e.stopPropagation(); } });
      const nav = h('div.rules-nav', h('button', { onclick: () => go(-1), disabled: st.page === 0, 'aria-label': 'Página anterior' }, '◀'), h('span.pn', pn, ' / ' + n), h('button', { onclick: () => go(1), disabled: st.page === n - 1, 'aria-label': 'Página siguiente' }, '▶'),
        h('button', { title: 'Alejar', onclick: () => setZoom(st.zoom / 1.25) }, '−'), h('button', { title: 'Ajustar al ancho', onclick: () => setZoom(1) }, Math.round(st.zoom * 100) + '%'), h('button', { title: 'Acercar', onclick: () => setZoom(st.zoom * 1.25) }, '+'),
        h('button', { title: 'Girar la página 90°', onclick: () => { st.rot = (st.rot + 90) % 360; drawView(true); } }, '⟳'));
      const stage = h('div.rules-stage', msg('Cargando…'));
      view.replaceChildren(nav, stage); if (!keepScroll) view.scrollTop = 0;
      let doc, page;
      try { doc = await getDoc(b); if (my !== token) return; page = await doc.getPage(st.page + 1); } catch (e) {
        // Sin pdf.js (p. ej. index.html abierto con doble clic = file://): el visor PDF nativo del navegador, que también tiene buscador (Ctrl+F)
        if (my === token) { const src = 'rules/' + b.file + '#page=' + (st.page + 1) + (st.q.trim() ? '&search=' + encodeURIComponent(st.q.trim()) : '');
          stage.replaceChildren(h('div', { style: { width: '100%', display: 'flex', flexDirection: 'column', gap: '6px' } }, h('div.muted', { style: { fontSize: '.8rem' } }, 'Visor PDF del navegador (modo archivo local). Usa su buscador (Ctrl+F / ⌘F) para buscar palabras. '), h('a', { href: src, target: '_blank', style: { color: 'var(--brass,#d9b45a)' } }, 'Abrir en una pestaña nueva'), h('iframe', { src, title: b.title, style: { width: '100%', height: Math.max(360, view.clientHeight - 90) + 'px', border: 0, background: '#fff' } }))); }
        return; }
      if (my !== token) return;
      const M = await pdfjs(); if (my !== token) return;
      const avail = Math.max(240, view.clientWidth - 16), base = page.getViewport({ scale: 1, rotation: (page.rotate + st.rot) % 360 });
      let scale = (avail / base.width) * st.zoom; const dpr = Math.min(global.devicePixelRatio || 1, 2.5); let os = dpr;
      const maxPx = 12e6; while (base.width * scale * os * base.height * scale * os > maxPx && os > 1) os -= 0.25;
      if (base.width * scale * os * base.height * scale * os > maxPx) scale = Math.sqrt(maxPx / (base.width * base.height)) / os;
      const vp = page.getViewport({ scale, rotation: (page.rotate + st.rot) % 360 });
      const cv = h('canvas'); cv.width = Math.floor(vp.width * os); cv.height = Math.floor(vp.height * os); cv.style.width = Math.floor(vp.width) + 'px'; cv.style.height = Math.floor(vp.height) + 'px';
      const hl = h('div.rules-hl'), box = h('div.rules-img', { style: { width: Math.floor(vp.width) + 'px', height: Math.floor(vp.height) + 'px' } }, cv, hl);
      try { await page.render({ canvasContext: cv.getContext('2d'), viewport: vp, transform: os !== 1 ? [os, 0, 0, os, 0, 0] : null, background: '#ffffff' }).promise; } catch (e) { if (my === token) stage.replaceChildren(msg('Error al dibujar la página.')); return; }
      if (my !== token) return;
      stage.replaceChildren(box); if (keepScroll) view.scrollTop = sy;
      const q = norm(st.q.trim()); if (!q) return;
      try {
        const tc = await page.getTextContent(); if (my !== token) return; let first = null;
        for (const it of tc.items) {
          if (!it.str) continue; const s = norm(it.str); let from = 0, i;
          while ((i = s.indexOf(q, from)) >= 0) {
            from = i + q.length; const tx = M.Util.transform(vp.transform, it.transform), fh = Math.hypot(tx[2], tx[3]), w = it.width * vp.scale, len = it.str.length || 1;
            const ang = Math.atan2(tx[1], tx[0]); const d = h('div.rules-m', { style: { left: tx[4] + 'px', top: (tx[5] - fh * 0.85) + 'px', width: Math.max(4, (q.length / len) * w) + 'px', height: fh * 1.05 + 'px', transformOrigin: '0 0', transform: `translateX(${(i / len) * w * Math.cos(ang)}px) translateY(${(i / len) * w * Math.sin(ang)}px) rotate(${ang}rad)` } });
            hl.append(d); if (!first) first = d;
          }
        }
        if (first && !keepScroll) { const y = parseFloat(first.style.top) - 90; view.scrollTop = Math.max(0, y); }
      } catch (e) { /* sin resaltado */ }
    }
    function snippet(t, q) { const i = norm(t).indexOf(norm(q)); if (i < 0) return t.slice(0, 80); const s = Math.max(0, i - 40); return (s ? '…' : '') + t.slice(s, i + q.length + 60) + '…'; }
    function highlightSide() { side.querySelectorAll('.on').forEach((e) => e.classList.remove('on')); const cur = side.querySelector('[data-b="' + st.book + '"][data-p="' + st.page + '"]'); if (cur) { cur.classList.add('on'); cur.scrollIntoView({ block: 'nearest' }); } }
    function drawSide() {
      const q = st.q.trim(), b = bk(); side.replaceChildren(); computeHits(); prevB.disabled = nextB.disabled = !hits.length;
      if (!q) { b.pages.forEach((p, i) => side.append(h('button.rp', { 'data-b': st.book, 'data-p': i, class: i === st.page ? 'on' : '', onclick: () => { st.page = i; drawView(); highlightSide(); } }, h('b', 'Pág. ' + (i + 1)), h('span', p.text.slice(0, 70) + '…')))); return; }
      side.append(h('div.muted.rules-cnt', hits.length ? hits.length + ' página' + (hits.length > 1 ? 's' : '') + ' con «' + q + '» en todos los documentos' : 'Sin resultados.'));
      hits.forEach(({ bi, i }) => side.append(h('button.rp', { 'data-b': bi, 'data-p': i, class: bi === st.book && i === st.page ? 'on' : '', onclick: () => { st.book = bi; sel.value = bi; st.page = i; drawView(); highlightSide(); } }, h('b', D.books[bi].title.replace(/ \(.*/, '') + ' · pág. ' + (i + 1)), h('span', snippet(D.books[bi].pages[i].text, q)))));
    }
    function draw() { sel.value = st.book; drawSide(); drawView(); }
    body.append(side, view); wrap.append(top, body); document.body.append(wrap); draw();
  }
  global.FFRules = { open };
})(window);
