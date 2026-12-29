'use strict';
// Aplicación: menú, flujo de partida, selección/acciones, paneles, diálogos, guardado.
(function (global) {
  const E = global.FFEngine, FFN = global.FFN;
  const R = E.require('./rules.js'), C = E.require('./core.js'), TB = E.require('./tables.js'), ASSETS = E.require('./assets.js').ASSETS;
  const UNITS = C.UNITS;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];

  // ---------------------------------------------------------------- utilidades DOM
  function h(tag, attrs, ...kids) {
    const m = /^([a-z0-9]+)((?:[.#][\w-]+)*)$/i.exec(tag); const el = document.createElement(m[1]);
    (m[2].match(/[.#][\w-]+/g) || []).forEach((p) => (p[0] === '.' ? el.classList.add(p.slice(1)) : (el.id = p.slice(1))));
    if (attrs && typeof attrs === 'object' && !(attrs instanceof Node) && !Array.isArray(attrs)) {
      for (const k in attrs) {
        const v = attrs[k]; if (v == null || v === false) continue;
        if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'html') el.innerHTML = v; else if (k === 'class') el.className += ' ' + v;
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v); else el.setAttribute(k, v === true ? '' : v);
      }
    } else if (attrs != null) kids.unshift(attrs);
    for (const k of kids.flat(3)) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(String(k)));
    return el;
  }
  const img = (name, cls, alt) => h('img', { src: 'img/' + name, class: cls || '', alt: alt || '', loading: 'lazy', draggable: 'false' });
  const sideCls = (s) => (s || '').toLowerCase();

  // ---------------------------------------------------------------- preferencias y almacenamiento (siempre con try/catch)
  const store = {
    get(k) { try { return global.localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { global.localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del(k) { try { global.localStorage.removeItem(k); } catch (e) { /* nada */ } },
  };
  let prefs = { grid: false, labels: false, rollDialog: true, sound: false, tokScale: 1, trail: true, anim: true, confirmActions: false, curtain: true, aiSpeed: 'normal', showMP: true, aiPace: 1, rpPace: 1, aiFollow: true };
  try { Object.assign(prefs, JSON.parse(store.get('ff29.prefs') || '{}')); } catch (e) { /* defecto */ }
  const savePrefs = () => store.set('ff29.prefs', JSON.stringify(prefs));

  // ---------------------------------------------------------------- estado de la aplicación
  const G = { cfg: null, hist: [], idx: 0, log: [], aiTimer: null, aiBusy: false, modalOpen: 0, lastViewer: null, over: false, aiSteps: 0, aiReq: 0, aiSeq: 0 };
  const ui = { sel: null, focusHex: null, wiz: null, tab: 'game', hover: null, legalKey: null, legal: [] };
  let board = null;
  const S = () => G.hist[G.idx].S;
  const isHuman = (side) => !!G.cfg && G.cfg.mode !== 'spec' && (G.cfg.mode === 'hot' || side === G.cfg.side);
  const toAct = () => { const s = S(); return s.phase === 'over' ? null : R.toAct(s); };
  const viewSide = () => (G.cfg.mode === 'hot' ? (toAct() || G.lastViewer || 'US') : G.cfg.side);

  function legal() {
    const key = G.idx + ':' + G.hist.length + ':' + (G.hist[G.idx].S.rngState);
    if (ui.legalKey === key) return ui.legal;
    const side = toAct(); let list = [];
    if (side && isHuman(side)) { try { list = R.legalActions(S(), side); } catch (e) { console.error(e); toast('Error del motor: ' + e.message, 'err'); } }
    ui.legalKey = key; ui.legal = list; return list;
  }

  // ---------------------------------------------------------------- toasts / modales
  function toast(msg, cls, ms) {
    const t = h('div.toast', { class: cls || '' }, msg); $('#toasts').append(t);
    setTimeout(() => { t.style.opacity = 0; t.style.transition = 'opacity .4s'; setTimeout(() => t.remove(), 450); }, ms || 3600);
    while ($('#toasts').children.length > 5) $('#toasts').firstChild.remove();
  }
  let modalSeq = 0;
  function modal(opts) {
    // opts: {title, body, buttons:[{label,cls,onclick,keep}], wide, onclose, dismiss}
    G.modalOpen++;
    const root = $('#modal-root'); let closed = false;
    const prevFocus = document.activeElement;
    const close = (silent) => { if (closed) return; closed = true; scrim.remove(); G.modalOpen--; try { if (prevFocus && prevFocus.isConnected && prevFocus.focus && !G.modalOpen) prevFocus.focus({ preventScroll: true }); } catch (e) { /* nada */ } if (!silent && opts.onclose) opts.onclose(); if (!G.modalOpen) advance(); };
    const foot = h('div.foot');
    (opts.buttons || []).forEach((b) => foot.append(b.el ? b.el : h('button', { class: b.cls || '', title: b.title, disabled: b.disabled, onclick: () => { if (b.onclick) b.onclick(); if (!b.keep) close(true); } }, b.label)));
    const mid = 'dlg' + (++modalSeq);
    const m = h('div.modal', { class: opts.wide ? 'wide' : '', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': opts.title ? mid : null, 'aria-label': opts.title ? null : 'Ventana' }, opts.title ? h('h2', { id: mid }, opts.title) : null, h('div.body', opts.body), foot.children.length ? foot : null);
    if (opts.x) { m.classList.add('hasx'); m.append(h('button.mx', { title: 'Cerrar', 'aria-label': 'Cerrar', onclick: () => close() }, '✕')); }
    const scrim = h('div.scrim', { onclick: (e) => { if (e.target === scrim && opts.dismiss !== false) close(); } }, m);
    if (opts.x) ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'dblclick'].forEach((t) => scrim.addEventListener(t, (e) => e.stopPropagation())); // los toques sobre el popup no llegan al mapa
    m.addEventListener('keydown', (e) => { if (e.key !== 'Tab') return; const f = $$('button:not([disabled]),input,select,textarea,a[href],[tabindex="0"]', m).filter((x) => x.offsetParent !== null); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } });
    root.append(scrim); const f = $('button.pri', m) || $('button', m); if (f && opts.focus !== false) f.focus({ preventScroll: true });
    return { close, el: m, scrim };
  }
  // accesibilidad: nombre accesible para botones de solo icono y elementos pulsables
  function a11yPass(root) {
    $$('button[title]:not([aria-label]),[role=button]:not([aria-label])', root || document).forEach((b) => { if (!/[\p{L}\p{N}]/u.test(b.textContent || '') || /^(A1)$/.test((b.textContent || '').trim())) { const t = b.getAttribute('title'); if (t) b.setAttribute('aria-label', t); } });
    $$('.tk[title],.sw[title]', root || document).forEach((b) => { if (!b.hasAttribute('role')) { b.setAttribute('role', 'button'); b.tabIndex = 0; b.setAttribute('aria-label', b.getAttribute('title')); } });
    $$('.tools button, #hud button', root || document).forEach((b) => { if (!b.getAttribute('aria-label') && b.title) b.setAttribute('aria-label', b.title); });
    $$('#hud .tog').forEach((b) => b.setAttribute('aria-pressed', b.classList.contains('on') ? 'true' : 'false'));
    $$('.seg button').forEach((b) => b.setAttribute('aria-pressed', b.classList.contains('on') ? 'true' : 'false'));
  }
  let a11yT = 0; new MutationObserver(() => { clearTimeout(a11yT); a11yT = setTimeout(() => a11yPass(), 60); }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  function a11yBoard() {
    const bd = $('#board'), ul = $('#a11y-units'); if (!bd || !ul || !G.cfg) return;
    const st = S(), V = pubView(); const us = Object.values(V.units || {}).filter((u) => u.loc === 'map' && u.hex);
    bd.setAttribute('aria-label', `Mapa de la partida. Turno ${st.turn}, fase ${st.phase}. ${us.length} unidades visibles. Usa la lista de unidades para seleccionarlas; + y − para el zoom, F para encuadrar.`);
    ul.replaceChildren(...us.slice(0, 120).map((u) => h('li', h('button', { onclick: () => { ui.sel = u.id; ui.focusHex = u.hex; refresh(); showTab('unit'); } }, `${FFN.unitName(u)} en ${u.hex}${u.id === ui.sel ? ' (seleccionada)' : ''}`))));
  }
  // sonido opcional (desactivado por defecto): pitidos breves con Web Audio
  let actx = null;
  function sfx(kind) {
    if (!prefs.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume();
      const seq = kind === 'roll' ? [[330, 0, .05], [440, .06, .05], [392, .12, .07]] : kind === 'turn' ? [[523, 0, .09], [659, .1, .12]] : [[300, 0, .08]];
      seq.forEach(([f, t, d]) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, actx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.12, actx.currentTime + t + .01); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + t + d); o.connect(g); g.connect(actx.destination); o.start(actx.currentTime + t); o.stop(actx.currentTime + t + d + .02); });
    } catch (e) { /* nada */ }
  }
  function closeAllModals() { $$('.scrim', $('#modal-root')).forEach((s) => s.remove()); G.modalOpen = 0; }

  // ---------------------------------------------------------------- partida: crear / historial
  function createOpts(cfg) {
    const o = { seed: cfg.seed };
    if (!(cfg.scenario === 13 && cfg.axis === 'ask')) o.axis = cfg.axis; // 'ask': el jugador de EE. UU. elige el eje durante la partida (fase de división)
    if (cfg.events) o.events = true;
    return o;
  }
  function mkState(cfg) { const s = R.createState(cfg.scenario, createOpts(cfg)); if (cfg.challenge && global.FFTutorial) global.FFTutorial.prepare(s, cfg); return s; }
  function newGame(cfg) {
    closeAllModals(); clearTimeout(G.aiTimer); G.aiBusy = false; G.aiReq = 0; if (global.FFAI.cancel) global.FFAI.cancel();
    if (G.net && cfg.mode !== 'net') { try { G.net.conn.close(); } catch (e) { /* nada */ } G.net = null; }
    G.netLost = false; G.cfg = cfg; G.over = false; G.aiSteps = 0;
    if (global.FFAI.adapt) global.FFAI.adapt.begin();
    const S0 = mkState(cfg);
    G.hist = [{ S: S0, action: null, events: [], logLen: 0 }]; G.idx = 0; G.log = [{ t: 'Turno ' + S0.turn, cls: 'turn', turn: S0.turn }];
    G.hist[0].logLen = G.log.length; G.lastViewer = null;
    resetUI(); startGameUI(); store.set('ff29.last', JSON.stringify({ cfg })); autosave();
  }
  function resetUI() { if (G.rp) { clearTimeout(rpTimer); G.rp = null; document.body.classList.remove('replaying'); const rb = $('#replay'); if (rb) rb.hidden = true; } ui.sel = null; ui.focusHex = null; ui.wiz = null; ui.legalKey = null; }
  function startGameUI() {
    $('#menu').classList.remove('on'); $('#app').hidden = false;
    if (!board) {
      board = global.FFBoard.create($('#board'), { onClick: onBoardClick, onDblClick: onBoardDblClick, onHover: onHover });
    }
    board.setMap(S().map);
    board.setTokenScale(prefs.tokScale || 1);
    $('#z-grid').classList.toggle('on', prefs.grid); $('#z-lab').classList.toggle('on', prefs.labels);
    focusStart();
    refresh(); advance();
  }
  function focusStart() {
    // centra en las unidades propias (o en los objetivos)
    const st = S(), mine = Object.values(st.units).filter((u) => u.loc === 'map' && u.hex && (G.cfg.mode === 'hot' || u.side === G.cfg.side));
    const ys = mine.map((u) => ({ hex: u.hex, y: (board.hexPos(u.hex) || { sy: 0 }).sy })).sort((p, q) => p.y - q.y);
    _ff = ys.length ? ys[Math.floor(ys.length / 2)].hex : null; board.setFitMode({ width: LANDSCAPE.matches, focus: _ff });
    board.fit();
  }
  const LANDSCAPE = window.matchMedia('(orientation:landscape) and (max-height:520px) and (pointer:coarse)');
  const onLandscapeChange = () => { if (!board || !G.cfg) return; const keep = fitFocusSaved(); board.setFitMode({ width: LANDSCAPE.matches, focus: keep }); board.fit(); };
  let _ff = null; const fitFocusSaved = () => _ff; 
  if (LANDSCAPE.addEventListener) LANDSCAPE.addEventListener('change', () => setTimeout(onLandscapeChange, 200));

  // Confirmación opcional de las acciones del jugador (Ajustes → «Confirmar mis acciones»; también en partida a dos).
  function doAction(a, opts) {
    opts = opts || {};
    if (G.cfg && G.cfg.mode === 'net' && G.netLost && !opts.fromNet) { toast('Sin conexión con el rival: no se puede jugar.', 'err'); return false; }
    if (!prefs.confirmActions || opts.fromAI || opts.confirmed || !isHuman(toAct()) || G.confirming) return doActionNow(a, opts);
    const st = S(); let txt = '';
    try { txt = FFN.describe(a, st) || ''; } catch (e) { /* sin descripción */ }
    const lines = [h('div', { style: { fontWeight: 600, marginBottom: '6px' } }, FFN.ACTION[a.type] || a.type)];
    if (txt) lines.push(h('div', txt));
    const done = () => { G.confirming = false; };
    G.confirming = true;
    const faqBtn = { label: '❓ FAQ', keep: true, title: 'Reglas que se aplican a esta acción', onclick: () => faqDialog(a) };
    modal({ title: 'Confirmar acción', body: h('div', lines), dismiss: false,
      buttons: [faqBtn, { label: 'Cancelar', onclick: () => { done(); ui.wiz = null; ui.legalKey = null; refresh(); } },
        { label: 'Confirmar', cls: 'pri', onclick: () => { done(); setTimeout(() => doActionNow(a, opts), 0); } }] });
    return true;
  }
  // FAQ: ventana con las reglas que se aplican a la acción (se abre encima de otros diálogos sin cerrarlos)
  function faqDialog(a) {
    const c = global.FFFaq.content(a);
    const btns = [{ label: 'Cerrar', cls: 'pri' }];
    if (c.q) btns.unshift({ label: '📖 Ver en el reglamento', onclick: () => global.FFRules.open({ book: 0, q: c.q }) });
    modal({ title: c.title, body: c.body, buttons: btns });
  }
  function doActionNow(a, opts) {
    opts = opts || {};
    const prev = S(); const actor = toAct(); try { FFN.remember(prev); } catch (e) { /* nombres de unidades para el registro */ }
    let res;
    try { res = R.apply(prev, a); } catch (err) { console.error(err, a); toast('Acción no válida: ' + (err.message || err), 'err'); return false; }
    if (res.ok === false) { console.warn('Acción rechazada por el motor', a, res.error); toast('Acción no válida: ' + (res.error || 'rechazada'), 'err'); refresh(); return false; }
    G.aiReq = 0; if (global.FFAI.cancel && !opts.fromAI) global.FFAI.cancel();
    if (G.cfg.mode === 'ai' && !opts.fromAI && actor === G.cfg.side && global.FFAI.adapt) { try { global.FFAI.adapt.observe(a); } catch (e) { /* la adaptación es opcional */ } }
    G.hist.length = G.idx + 1; // descarta rehacer
    G.log.length = G.hist[G.idx].logLen;
    const st = res.state; let turn = prev.turn;
    for (const ev of res.events) {
      const f = FFN.fmtEvent(ev, st); if (ev.e === 'turn') turn = ev.turn;
      if (f.t) G.log.push({ t: f.t, side: f.side, cls: f.cls, turn, e: ev.e });
    }
    G.hist.push({ S: st, action: a, events: res.events, logLen: G.log.length, side: actor }); G.idx++;
    if (G.cfg.mode === 'net' && !opts.fromNet) netSend(a, G.idx, st);
    if (prefs.anim !== false) {
      const ch = {}; for (const ev of res.events) if ((ev.e === 'move' || ev.e === 'advance') && ev.unit && ev.to && ev.from) { const p = ch[ev.unit] || (ch[ev.unit] = [ev.from]); if (p[p.length - 1] !== ev.from) p.push(ev.from); p.push(ev.to); }
      const list = Object.keys(ch).map((id) => ({ id, path: ch[id] })); if (list.length) board.slide(list, opts.fromAI ? 300 * paceF() : 220);
    } else board.clearSlides();
    ui.wiz = null; ui.legalKey = null;
    if (ui.sel && (!st.units[ui.sel] || st.units[ui.sel].loc === 'dead')) ui.sel = null;
    autosave();
    if (st.phase === 'over' && G.cfg.mode === 'ai') { try { if (global.FFAI.adapt) global.FFAI.adapt.end(); } catch (e) { /* idem */ } try { if (global.FFAI.online) global.FFAI.online.recordResult(st); } catch (e) { /* el aprendizaje online es opcional */ } }
    const rolls = res.events.filter((e) => FFN.ROLL_EVENTS.has(e.e));
    if (rolls.length) sfx('roll');
    refresh();
    if (opts.fromAI) followAI(res.events);
    if (rolls.length && opts.silent !== true) {
      if (isHuman(actor) && prefs.rollDialog) { showRolls(res.events, st); return true; }
      // la IA ha tirado: si un humano puede repetir la tirada con el Destino, se le ofrece
      const hs = humanSides().find((sd) => offLegal(sd).some((x) => x.type === 'fateReroll'));
      if (hs && prefs.rollDialog) { showRolls(res.events, st, hs); return true; }
      rolls.slice(0, 4).forEach((e) => { const f = FFN.fmtEvent(e, st); if (f.t) toast(f.t, sideCls(f.side), 4500); });
    }
    advance();
    return true;
  }
  const humanSides = () => (G.cfg.mode === 'spec' ? [] : G.cfg.mode === 'hot' ? ['US', 'GE'] : [G.cfg.side]);
  /** acciones fuera de turno (Destino, revelar avistamiento...) de un bando humano */
  function offLegal(side) {
    const st = S(); if (st.phase === 'over' && false) return [];
    try { return R.legalActions(st, side).filter((a) => ['fateReroll', 'panzerfaustRecover'].includes(a.type)); } catch (e) { return []; }
  }

  function jumpTo(i) {
    clearTimeout(G.aiTimer); G.aiBusy = false; G.aiReq = 0; if (global.FFAI.cancel) global.FFAI.cancel();
    G.idx = i; G.log.length = G.hist[i].logLen; G.over = false; if (board) board.clearSlides(); resetUI(); refresh(); advance();
  }
  // ---- zoom de imágenes (doble pulsación) y desglose de un hex
  function zoomImage(src, title) {
    const im = h('img', { src, alt: title || '', style: { maxWidth: '92vw', maxHeight: '82vh', borderRadius: '10px', display: 'block', margin: '0 auto' } });
    modal({ title: title || '', body: h('div', { style: { textAlign: 'center' } }, im), buttons: [{ label: 'Cerrar', cls: 'pri' }], wide: true });
  }
  // pulsación simple / doble sobre un mismo elemento (la doble evita disparar la simple)
  function tap2(single, dbl) { let t = null; return (e) => { if (t) { clearTimeout(t); t = null; dbl(e); } else t = setTimeout(() => { t = null; single(e); }, 260); }; }
  // fichas que el jugador puede elegir en esta casilla ahora mismo (paso del asistente, o unidades con acciones legales)
  function eligibleIds(hex) {
    const w = ui.wiz, sp = w && w.step, ids = [];
    if (sp) {
      if (sp.field !== 'unit' && sp.field !== 'units') return ids;
      sp.vals.forEach((x, i) => { if (sp.hexes[i] === hex) (sp.field === 'unit' ? [x.v] : x.v).forEach((id) => { if (!ids.includes(id)) ids.push(id); }); });
      return ids;
    }
    if (w) return ids;
    const st = S();
    legal().forEach((a) => actUnits(a).forEach((id) => { const u = st.units[id]; if (u && u.loc === 'map' && u.hex === hex && !ids.includes(id)) ids.push(id); }));
    return ids;
  }
  // popup del apilamiento: cada ficha real del módulo + «Elegir» (o «Añadir/Quitar» en decisiones de varias fichas); se cierra sólo con ✕
  function stackPopup(hex) {
    const V = pubView(); closeTop();
    const us = Object.values(V.units).filter((x) => x.loc === 'map' && x.hex === hex), mks = Object.values(V.markers).filter((x) => x.hex === hex && x.loc !== 'available');
    const ids = eligibleIds(hex), sp = ui.wiz && ui.wiz.step;
    const vals = sp ? sp.vals.filter((x, i) => sp.hexes[i] === hex).map((x) => (sp.field === 'unit' ? [x.v] : x.v)) : [];
    const multi = !!sp && sp.field === 'units' && vals.some((v) => v.length > 1);
    const pick = new Set(); const t0 = Date.now(); let confirmBtn = null, d = null;
    const sameSet = (v) => v.length === pick.size && v.every((id) => pick.has(id));
    const exact = () => vals.find(sameSet);
    const canAdd = (id) => vals.some((v) => v.includes(id) && [...pick].every((q) => v.includes(q)));
    const choose = (id) => {
      if (Date.now() - t0 < 350) return; // evita el «clic fantasma» del toque que abrió el popup
      if (sp && multi) {
        if (pick.has(id)) pick.delete(id); else if (canAdd(id)) pick.add(id); else return;
        const m = exact();
        if (m && !vals.some((v) => v.length > m.length && m.every((q) => v.includes(q)))) { d.close(true); G.topModal = null; wizPick('units', m); return; }
        draw(); return;
      }
      d.close(true); G.topModal = null;
      if (sp) { const i = sp.vals.findIndex((x, k) => sp.hexes[k] === hex && (sp.field === 'unit' ? x.v === id : x.v.includes(id))); if (i >= 0) wizPick(sp.field, sp.vals[i].v); return; }
      ui.sel = id; ui.focusHex = hex; ui.tab = 'unit'; refresh(); showTab('unit');
    };
    const body = h('div');
    function draw() {
      const grid = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(118px,1fr))', gap: '10px' } },
        us.map((x) => {
          const el = ids.includes(x.id), on = pick.has(x.id);
          const lab = multi ? (on ? 'Quitar' : 'Añadir') : 'Elegir';
          return h('div.card', { style: { textAlign: 'center', padding: '8px', opacity: el ? 1 : 0.55, borderColor: on ? 'var(--brass)' : x.side === 'US' ? 'var(--us)' : 'var(--ge)', boxShadow: on ? '0 0 0 3px rgba(224,182,90,.35)' : '' } },
            x.key ? h('img', { src: 'img/' + FFN.unitFile(x.key, x.activated ? 'back' : 'front'), alt: FFN.unitName(x), title: FFN.unitName(x), style: { maxWidth: '100%', maxHeight: '110px', objectFit: 'contain' }, draggable: 'false', onclick: tap2(() => {}, () => zoomImage('img/' + FFN.unitFile(x.key, x.activated ? 'back' : 'front'), FFN.unitName(x))) }) : null,
            el ? h('button.pri', { style: { marginTop: '6px', width: '100%', minHeight: '44px' }, disabled: multi && !on && !canAdd(x.id), onclick: () => choose(x.id) }, lab) : null);
        }));
      body.replaceChildren(...[grid, mks.length ? h('div', { style: { marginTop: '10px' } }, mks.map((m) => h('span.badge', (FFN.MARKER[m.type] || m.type) + (m.type === 'smoke' ? ' ' + m.strength : '')))) : null].filter(Boolean));
      if (confirmBtn) confirmBtn.disabled = !exact();
    }
    if (multi) confirmBtn = h('button.pri', { disabled: true, onclick: () => { const m = exact(); if (m) { d.close(true); G.topModal = null; wizPick('units', m); } } }, 'Confirmar');
    draw();
    d = modal({ title: 'Hex ' + hex, body: multi ? h('div', body, h('div', { style: { marginTop: '12px', textAlign: 'right' } }, confirmBtn)) : body, buttons: [], wide: true, x: true, dismiss: false, focus: false });
    G.topModal = d; return true;
  }
  function onBoardDblClick(p) {
    if (!G.cfg || !p || !p.hex) return false;
    const V = pubView(); const hex = p.hex;
    const us = Object.values(V.units).filter((x) => x.loc === 'map' && x.hex === hex), mks = Object.values(V.markers).filter((x) => x.hex === hex && x.loc !== 'available');
    if (!us.length && !mks.length) return false;
    return stackPopup(hex);
  }
  function closeTop() { if (G.topModal) { G.topModal.close(true); G.topModal = null; } }
  function undo() {
    if (G.cfg.mode === 'net') return toast('En una partida en línea no se puede deshacer.');
    if (G.idx === 0) return toast('No hay nada que deshacer.');
    let j = G.idx - 1;
    if (G.cfg.mode === 'ai') while (j > 0 && !isHuman(R.toAct(G.hist[j].S))) j--;
    jumpTo(j);
  }
  function redo() {
    if (G.cfg.mode === 'net') return toast('En una partida en línea no se puede rehacer.');
    if (G.idx >= G.hist.length - 1) return toast('No hay nada que rehacer.');
    let j = G.idx + 1;
    if (G.cfg.mode === 'ai') while (j < G.hist.length - 1 && !(G.hist[j].S.phase !== 'over' && isHuman(R.toAct(G.hist[j].S)))) j++;
    jumpTo(j);
  }

  // la cámara guía al jugador hacia donde actúa la IA (sólo lo que el jugador puede ver)
  function followAI(evs) {
    if (prefs.aiFollow === false || !board || !evs) return;
    try {
      const V = pubView(), vh = (id) => (V.units[id] && V.units[id].loc === 'map' ? V.units[id].hex : null), hs = [];
      for (const ev of evs) {
        if ((ev.e === 'move' || ev.e === 'advance') && ev.unit && vh(ev.unit)) hs.push(ev.from, ev.to);
        else if (ev.e === 'fire' && ev.unit && vh(ev.unit)) hs.push(ev.from, ev.target);
        else if ((ev.e === 'melee' || ev.e === 'rally' || ev.e === 'activate') && ev.unit && vh(ev.unit)) hs.push(vh(ev.unit));
        else if ((ev.e === 'eliminated' || ev.e === 'smoke') && ev.hex) hs.push(ev.hex);
      }
      const labels = [...new Set(hs.filter((x) => x && board.map.hexes[x]))]; if (!labels.length) return;
      const pr = $('#prompt'), bd = $('#board'); const ins = Math.max(ui.cover || 0, pr && bd && pr.offsetHeight ? Math.max(0, bd.getBoundingClientRect().bottom - pr.getBoundingClientRect().top) : 0);
      board.follow(labels, ins, 520 * paceF());
    } catch (e) { /* la guía de cámara es opcional */ }
  }
  // selector de velocidad (x½ / x1) para ver la IA o la repetición
  function paceSeg(key, onchange) {
    const mk = (v, t, title) => h('button', { class: +prefs[key] === v ? 'on' : '', title, 'aria-pressed': +prefs[key] === v ? 'true' : 'false', onclick: () => { prefs[key] = v; savePrefs(); onchange(); } }, t);
    return h('div.seg', mk(0.5, '×½', 'Media velocidad'), mk(1, '×1', 'Velocidad normal'));
  }

  // ---------------------------------------------------------------- IA y avance del flujo
  const AI_DELAY = { fast: 60, normal: 380, slow: 900 };
  const paceF = () => (+prefs.aiPace === 0.5 ? 2 : 1), rpF = () => (+prefs.rpPace === 0.5 ? 2 : 1); // x½ = el doble de tiempo
  function advance() {
    clearTimeout(G.aiTimer);
    if (G.modalOpen) return;
    const st = S();
    if (st.phase === 'over') { if (!G.over) { G.over = true; setTimeout(showGameOver, 350); } refresh(); return; }
    const side = R.toAct(st);
    if (!side) { refresh(); return; }
    if (isHuman(side)) {
      G.aiBusy = false; G.aiSteps = 0;
      if (G.cfg.mode === 'hot' && prefs.curtain && G.lastViewer && G.lastViewer !== side) {
        G.lastViewer = side; curtain(side); return;
      }
      G.lastViewer = side; refresh();
      // 60.5: «pueden» entrar en fuertes: aviso con OK antes de pedir la elección (el motor ya no mete a nadie solo)
      if (st.phase === 'placement' && st.placement && st.placement.stage === 'fort') { const fk = 'fort' + st.turn + st.placement.why + side + st.placement.fi; if (G.fortNote !== fk) { G.fortNote = fk;
        modal({ title: 'Fortificaciones del despliegue (60.5)', body: h('div', h('p', 'Tus unidades de infantería y cañones que comparten hex con un búnker, casamata o trinchera (Entrenchments) con sitio pueden entrar en ella (1 pelotón o 3 escuadras).'), h('p', 'Elige qué unidades entran con «Entrar en la fortificación»; cuando termines pulsa «Terminar de meter unidades en fortificaciones». Entrar no cuesta nada, pero las unidades que se quedan fuera no reciben el beneficio de la fortificación (43.11).')), buttons: [{ label: 'OK', cls: 'pri' }] }); } }
      if (st.phase === 'split' && !ui.wiz) { const L = legal(); if (L.length) startWizard(L, 'División de fuerzas'); }
      return;
    }
    if (G.cfg.mode === 'net') { G.aiBusy = false; refresh(); return; } // espera la jugada del rival remoto
    G.aiBusy = true; refresh();
    G.aiTimer = setTimeout(aiStep, (AI_DELAY[prefs.aiSpeed] || 380) * paceF());
  }
  function aiStep() {
    if (G.modalOpen) return;
    const st = S(), side = R.toAct(st);
    if (!side || isHuman(side)) return advance();
    if (G.aiReq) return; // ya hay una petición en curso
    if (++G.aiSteps > 4000) { toast('La IA se ha detenido (demasiadas jugadas seguidas).', 'err'); G.aiBusy = false; refresh(); return; }
    const level = G.cfg.level || 'medium';
    const ticket = ++G.aiSeq; G.aiReq = ticket; const at = G.idx + ':' + G.hist.length;
    const finish = (a) => {
      if (G.aiReq !== ticket || at !== G.idx + ':' + G.hist.length) return; // obsoleta (deshacer, nueva partida...)
      G.aiReq = 0; if (G.modalOpen) { G.aiTimer = setTimeout(aiStep, 250); return; }
      const cur = S(); const legalList = R.legalActions(cur, side);
      let ok = a && legalList.some((x) => R.canon(x) === R.canon(a));
      if (!ok) { if (a) console.warn('La IA devolvió una acción ilegal', a); a = global.FFAI.lastResort(cur, side, level); ok = !!a; }
      if (!a) { toast('No hay acciones legales para la IA.', 'err'); G.aiBusy = false; refresh(); return; }
      doAction(a, { fromAI: true });
    };
    global.FFAI.chooseAsync(st, side, level).then(finish, (e) => { console.warn('IA:', e && e.message ? e.message : e); finish(null); });
  }
  function curtain(side) {
    const mk = () => modal({
      title: 'Relevo de jugador', dismiss: false,
      body: h('div', { style: { textAlign: 'center', padding: '18px 0' } }, h('div.big', { style: { color: side === 'US' ? 'var(--us)' : 'var(--ge)' } }, FFN.SIDE[side]), h('p.muted', 'Pasa el dispositivo al jugador de este bando. Su mano de cartas se mostrará al continuar.')),
      buttons: [{ label: 'Soy ' + FFN.SIDE[side] + ' — continuar', cls: 'pri', onclick: () => {} }],
    });
    refresh(true); mk();
  }

  // ---------------------------------------------------------------- guardado
  function savePayload() {
    return { fmt: 'ff29-save', ver: 1, savedAt: new Date().toISOString(), cfg: G.cfg, actions: G.hist.slice(1, G.idx + 1).map((x) => x.action), state: S(), engineFire: E.hasFire,
      summary: { scenario: G.cfg.scenario, turn: S().turn, phase: S().phase } };
  }
  function loadPayload(p) {
    if (!p || p.fmt !== 'ff29-save' || !p.cfg || !p.state) throw new Error('Archivo de partida no reconocido.');
    closeAllModals(); clearTimeout(G.aiTimer);
    if (G.net) { try { G.net.conn.close(); } catch (e) { /* nada */ } G.net = null; }
    G.cfg = p.cfg.mode === 'net' ? Object.assign({}, p.cfg, { mode: 'hot' }) : p.cfg; G.netLost = false; G.over = false; G.aiSteps = 0;
    let hist = null; const OL = global.FFAI.online, olWas = OL && OL.enabled; if (OL) OL.enabled = false; // la repetición no cuenta para el aprendizaje online
    try { // reproducir para poder deshacer; verificar que coincide con el estado guardado
      let s = mkState(p.cfg);
      const hh = [{ S: s, action: null, events: [], logLen: 0 }]; const log = [{ t: 'Turno ' + s.turn, cls: 'turn', turn: s.turn }]; hh[0].logLen = 1;
      let turn = s.turn;
      for (const a of p.actions || []) {
        const r = R.apply(s, a); s = r.state;
        for (const ev of r.events) { const f = FFN.fmtEvent(ev, s); if (ev.e === 'turn') turn = ev.turn; log.push({ t: f.t, side: f.side, cls: f.cls, turn, e: ev.e }); }
        hh.push({ S: s, action: a, events: r.events, logLen: log.length });
      }
      if (JSON.stringify(s) === JSON.stringify(p.state)) { hist = hh; G.log = log; }
    } catch (e) { console.warn('Reproducción fallida; se carga sólo el estado guardado.', e); }
    if (OL) OL.enabled = olWas;
    try { if (global.FFAI.adapt) global.FFAI.adapt.rebuild(hist && G.cfg.mode === 'ai' ? hist.slice(1).map((x) => x.action).filter((a, i) => { const pr = hist[i].S; return R.toAct(pr) === G.cfg.side; }) : []); } catch (e) { /* idem */ }
    if (!hist) { hist = [{ S: p.state, action: null, events: [], logLen: 1 }]; G.log = [{ t: 'Partida cargada (sin historial para deshacer)', cls: 'turn', turn: p.state.turn }]; hist[0].logLen = 1; }
    G.hist = hist; G.idx = hist.length - 1; G.lastViewer = null; resetUI(); startGameUI();
    toast(hist.length > 1 ? 'Partida cargada.' : 'Partida cargada (sin historial).');
  }
  function autosave() { clearTimeout(autosave.t); autosave.t = setTimeout(() => { const ok = store.set('ff29.slot.auto', JSON.stringify(savePayload())); if (!ok) console.warn('No se pudo autoguardar'); }, 300); }
  const slotInfo = (k) => { try { const p = JSON.parse(store.get('ff29.slot.' + k) || 'null'); return p && p.fmt === 'ff29-save' ? p : null; } catch (e) { return null; } };

  const SLOTS = ['auto', '1', '2', '3', '4', '5', '6'];
  function saveDialog() {
    const body = h('div');
    const draw = () => {
      body.replaceChildren();
      SLOTS.forEach((k) => {
        const p = slotInfo(k);
        const info = p ? `Escenario ${p.summary.scenario} · turno ${p.summary.turn}${p.summary.phase === 'over' ? ' · terminada' : ''} · ${new Date(p.savedAt).toLocaleString('es-ES')}` : 'vacío';
        body.append(h('div.card', h('div.row', h('div', h('b', k === 'auto' ? 'Autoguardado' : 'Ranura ' + k), h('div.muted', { style: { fontSize: '0.7812rem' } }, info)),
          h('div', { style: { display: 'flex', gap: '6px' } },
            k !== 'auto' ? h('button.pri', { onclick: () => { if (store.set('ff29.slot.' + k, JSON.stringify(savePayload()))) toast('Guardada en la ranura ' + k + '.'); else toast('No se pudo guardar (almacenamiento bloqueado). Usa Exportar.', 'err'); draw(); } }, 'Guardar') : null,
            h('button', { disabled: !p, onclick: () => { try { loadPayload(p); } catch (e) { toast(e.message, 'err'); } } }, 'Cargar'),
            k !== 'auto' ? h('button.ghost', { disabled: !p, onclick: () => { store.del('ff29.slot.' + k); draw(); } }, '✕') : null))));
      });
      const file = h('input', { type: 'file', accept: 'application/json,.json', class: 'sr', onchange: async () => {
        const f = file.files[0]; if (!f) return; try { loadPayload(JSON.parse(await f.text())); } catch (e) { toast('No se pudo importar: ' + e.message, 'err'); } } });
      body.append(h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' } },
        h('button', { onclick: exportSave }, '⬇ Exportar JSON'), h('button', { onclick: () => file.click() }, '⬆ Importar JSON'), file));
    };
    draw(); modal({ title: 'Guardar y cargar partida', body, buttons: [{ label: 'Cerrar', cls: 'pri' }] });
  }
  function exportSave() {
    try {
      const blob = new Blob([JSON.stringify(savePayload())], { type: 'application/json' });
      const a = h('a', { href: URL.createObjectURL(blob), download: `ff29_escenario${G.cfg.scenario}_turno${S().turn}.json` }); document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (e) { toast('No se pudo exportar: ' + e.message, 'err'); }
  }

  // ---------------------------------------------------------------- ajustes
  function settingsDialog() {
    const tog = (key, label) => h('label', { style: { display: 'flex', gap: '10px', alignItems: 'center', padding: '8px 0' } }, h('input', { type: 'checkbox', checked: prefs[key] ? '' : null, onchange: (e) => { prefs[key] = e.target.checked; savePrefs(); applyPrefs(); } }), label);
    const sp = h('select', { onchange: (e) => { prefs.aiSpeed = e.target.value; savePrefs(); }, style: { background: 'var(--panel2)', color: 'var(--text)', border: '1px solid var(--line)', borderRadius: '8px', padding: '6px' } },
      ...[['fast', 'Rápida'], ['normal', 'Normal'], ['slow', 'Lenta']].map(([v, l]) => h('option', { value: v, selected: prefs.aiSpeed === v ? '' : null }, l)));
    const tsz = h('select', { 'aria-label': 'Tamaño de las fichas', onchange: (e) => { prefs.tokScale = +e.target.value; savePrefs(); applyPrefs(); }, style: { background: 'var(--panel2)', color: 'var(--text)', border: '1px solid var(--line)', borderRadius: '8px', padding: '6px' } },
      ...[[1, 'Normal'], [1.25, 'Grande'], [1.5, 'Muy grande']].map(([v, l]) => h('option', { value: v, selected: (prefs.tokScale || 1) === v ? '' : null }, l)));
    modal({ title: 'Ajustes', body: h('div', h('h3.sgh', 'Pantalla'), h('div', { style: { padding: '8px 0' } }, 'Tamaño de las fichas: ', tsz), tog('grid', 'Mostrar rejilla de hexágonos'), tog('labels', 'Mostrar coordenadas de hex'), tog('showMP', 'Mostrar puntos de movimiento restantes'),
      tog('anim', 'Animar el deslizamiento de las fichas'), tog('trail', 'Resaltar la actividad del rival (recorridos, disparos y bajas)'), h('h3.sgh', 'Partida'), tog('sound', 'Sonidos (tiradas)'), tog('confirmActions', 'Confirmar mis acciones (resumen con Confirmar / Cancelar antes de ejecutar)'), tog('rollDialog', 'Mostrar las tiradas en un diálogo (si no, sólo en el registro)'), tog('curtain', 'Pantalla de relevo entre jugadores (partida a dos)'),
      h('h3.sgh', 'Inteligencia artificial'), h('div', { style: { padding: '8px 0' } }, 'Velocidad de la IA: ', sp), aiBox()), buttons: [{ label: 'Listo', cls: 'pri' }] });
  }
  function aiBox() {
    const F = global.FFAI, O = F.online; const box = h('div.card', { style: { marginTop: '10px' } });
    const draw = () => {
      box.replaceChildren(h('h3', 'IA'));
      const w = F.getWeights ? F.getWeights() : null;
      box.append(h('div.muted', { style: { fontSize: '0.7812rem' } }, `Motor: ${F.mode === 'worker' ? 'Web Worker (no bloquea la interfaz)' : F.mode === 'main' ? 'hilo principal (sin Web Worker)' : 'aún no usado'} · pesos v${w ? w.version : '?'}`));
      if (O) {
        const st = O.stats(); const by = Object.entries(st.byLevel).map(([k, v]) => `${({ easy: 'fácil', medium: 'media', hard: 'difícil' })[k] || k}: ${v.aiWins}/${v.games} victorias de la IA`).join(' · ');
        box.append(h('label', { style: { display: 'flex', gap: '10px', alignItems: 'center', padding: '8px 0' } }, h('input', { type: 'checkbox', checked: O.enabled ? '' : null, onchange: (e) => { O.enable(e.target.checked); } }), 'La IA aprende de tus partidas (se guarda en este navegador)'),
          h('div.muted', { style: { fontSize: '0.7812rem' } }, `Partidas aprendidas: ${st.games}${by ? ' · ' + by : ''}`),
          h('div', { style: { marginTop: '6px' } }, h('button', { onclick: () => { O.reset(); toast('Aprendizaje online reiniciado.'); draw(); } }, 'Reiniciar aprendizaje')));
        if (F.adapt) {
          const AD = F.adapt, ds = AD.describe(), pr = ds.p, pc = (x) => Math.round(x * 100) + ' %';
          box.append(h('label', { style: { display: 'flex', gap: '10px', alignItems: 'center', padding: '8px 0 2px' } }, h('input', { type: 'checkbox', checked: AD.enabled ? '' : null, onchange: (e) => { AD.enabled = e.target.checked; draw(); } }), 'La IA se adapta a mi estilo de juego (cambia su estrategia según lo que hago)'),
            h('div.muted', { style: { fontSize: '0.7812rem' } }, `Tu estilo detectado: ${ds.text} · fuego ${pc(pr.share.fire)}, movimiento ${pc(pr.share.move)}, reagrupar ${pc(pr.share.rally)} · confianza ${pc(pr.conf)} · partidas guardadas: ${pr.games}`),
            h('div', { style: { marginTop: '6px' } }, h('button', { onclick: () => { AD.reset(); toast('Perfil de estilo reiniciado.'); draw(); } }, 'Reiniciar mi perfil')));
        }
        if (O.selfPlay) {
          const st2 = O.stats(); const sel = h('select', { style: { background: 'var(--panel2)', color: 'var(--text)', border: '1px solid var(--line)', borderRadius: '8px', padding: '6px' } },
            h('option', { value: 'all' }, 'Todos los escenarios'), ...Array.from({ length: 14 }, (_, i) => h('option', { value: i }, 'Escenario ' + i)));
          const num = h('input', { type: 'number', value: 20, min: 2, max: 500, style: { width: '70px', background: 'var(--panel2)', color: 'var(--text)', border: '1px solid var(--line)', borderRadius: '8px', padding: '6px' } });
          const info = h('div.muted', { style: { fontSize: '0.7812rem', marginTop: '4px' } }, `Partidas de autoentrenamiento acumuladas: ${st2.selfGames}`);
          let job = null; const btn = h('button', {}, 'Entrenar IA (IA contra IA)');
          btn.onclick = () => {
            if (job) { job.stop(); return; }
            btn.textContent = 'Detener entrenamiento';
            const scs = sel.value === 'all' ? Array.from({ length: 14 }, (_, i) => i) : [+sel.value];
            job = O.selfPlay({ games: Math.max(2, +num.value || 20), scenarios: scs,
              onProgress: (p) => { info.textContent = `Autoentrenamiento: partida ${p.done}/${p.total} (escenario ${p.scenario}${p.winner ? ', gana ' + p.winner : ''})`; },
              onDone: (r) => { job = null; btn.textContent = 'Entrenar IA (IA contra IA)'; info.textContent = r.error ? 'Error: ' + r.error : `Autoentrenamiento terminado: ${r.games} partidas. Pesos guardados en este navegador.`; } });
          };
          box.append(h('div', { style: { marginTop: '10px', display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' } }, sel, num, 'partidas', btn), info);
        }
      }
    };
    draw(); return box;
  }
  function applyPrefs() { if (board) board.setTokenScale(prefs.tokScale || 1); $('#z-trail').classList.toggle('on', prefs.trail !== false); $('#z-grid').classList.toggle('on', prefs.grid); $('#z-lab').classList.toggle('on', prefs.labels); refresh(); }

  // ---------------------------------------------------------------- acciones: utilidades
  const HEXF = ['to', 'target', 'hex', 'sr', 'a', 'b'];
  const FREE = { deploy: ['facing'], placeMarker: ['facing'], fire: ['discard', 'fateReturn'], melee: ['discard', 'fateReturn'], opFire: ['discard', 'fateReturn'], returnFire: ['discard', 'fateReturn'], move: ['discard'], breachObstacle: ['discard'], splitForce: ['cmd'] };
  const inv = (a, id) => a.unit === id || (a.units && a.units.includes(id));
  const actUnits = (a) => (a.units ? a.units : a.unit ? [a.unit] : []);
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  const kindOfType = (t) => (['fire', 'returnFire', 'opFire', 'melee', 'assetShot', 'fieldsOfFire', 'airBarrage'].includes(t) ? 'target' : ['move', 'advance', 'exit', 'elusiveMove'].includes(t) ? 'move' : t === 'deploy' || t === 'placeMarker' || t === 'placeConcealed' ? 'deploy' : 'pick');
  const hexExists = (l) => !!(board && board.map && board.map.hexes[l]);
  function hexOfValue(field, v, st) {
    if (v == null) return null;
    if (HEXF.includes(field)) { if (typeof v !== 'string') return null; if (st.units[v]) return st.units[v].hex || null; return hexExists(v) ? v : null; }
    if (field === 'unit' || field === 'flameTarget') return st.units[v] && st.units[v].hex || null;
    if (field === 'id') return (st.units[v] && st.units[v].hex) || (st.markers[v] && st.markers[v].hex) || null;
    if (field === 'units') return Array.isArray(v) && st.units[v[0]] ? st.units[v[0]].hex : null;
    if (field === 'marker' || field === 'spotter' || field === 'fort') return st.markers[v] && st.markers[v].hex || null;
    if (field === 'edge') return typeof v === 'string' && hexExists(v.split('|')[0]) ? v.split('|')[0] : null;
    return null;
  }
  const PRIO = ['unit', 'units', 'hex', 'to', 'target', 'sr', 'spotter', 'marker', 'fort', 'card', 'mode', 'order', 'row', 'then', 'choice', 'edge', 'facing', 'pivot', 'ammo', 'special', 'wp', 'smoke', 'preplot', 'ca', 'carry', 'breach', 'double', 'enter', 'fateReturn'];
  // orden de preguntas del asistente cuando el defecto no es natural
  const FIELD_ORDER = {
    playAsset: ['card', 'mode', 'marker', 'unit', 'spotter', 'sr', 'smoke', 'wp', 'preplot', 'fateReturn'], airBarrage: ['spotter', 'sr'],
    eventChoice: ['reserve', 'unit', 'order', 'hex', 'facing'], cunningMove: ['from', 'to'], cutWire: ['marker', 'card'], commTrench: ['a', 'b', 'card'],
    move: ['units', 'to', 'ca', 'double', 'pivot', 'breach', 'carry'], deploy: ['unit', 'hex', 'facing'], placeBreach: ['marker', 'edge'], hideFort: ['fort', 'marker'], hide: ['unit', 'marker'],
  };
  function diffFields(cands) {
    if (cands.length < 2) return [];
    const keys = new Set(); cands.forEach((a) => Object.keys(a).forEach((k) => k !== 'type' && keys.add(k)));
    const free = FREE[cands[0].type] || [];
    const out = [];
    for (const k of keys) { if (free.includes(k)) continue; const first = cands[0][k]; if (cands.some((a) => !same(a[k], first))) out.push(k); }
    const order = FIELD_ORDER[cands[0].type] || PRIO;
    const rank = (k) => { let i = order.indexOf(k); if (i < 0) i = 50 + (PRIO.indexOf(k) < 0 ? 40 : PRIO.indexOf(k)); return i; };
    return out.sort((a, b) => rank(a) - rank(b));
  }
  function distinct(cands, field) { const seen = new Map(); for (const a of cands) { const k = JSON.stringify(a[field]); if (!seen.has(k)) seen.set(k, { v: a[field], n: 0 }); seen.get(k).n++; } return [...seen.values()]; }

  // ---------------------------------------------------------------- asistente de acciones (wizard)
  function startWizard(cands, title) {
    if (!cands.length) return;
    ui.wiz = { title, cands, step: null }; stepWizard();
  }
  function cancelWizard() { ui.wiz = null; refresh(); }
  function stepWizard() {
    const w = ui.wiz; if (!w) return; const st = S();
    const cands = w.cands;
    if (cands.length === 1 || !diffFields(cands).length) { finishWizard(cands[0]); return; }
    if (cands[0].type === 'giveOrder') { w.step = null; orderDialog(cands); return; }
    if (cands[0].type === 'splitForce') { w.step = null; splitDialog(cands); return; }
    if (cands[0].type === 'chooseAxis') { w.step = null; axisDialog(cands); return; }
    const field = diffFields(cands)[0];
    const vals = distinct(cands, field);
    const hexes = vals.map((x) => hexOfValue(field, x.v, st));
    const mapField = HEXF.includes(field) || ['unit', 'units', 'marker', 'spotter', 'fort', 'edge', 'flameTarget', 'id'].includes(field);
    const mapped = vals.filter((x, i) => hexes[i]);
    if (mapField && mapped.length && mapped.length >= vals.length - 2 && (mapped.length > 1 || mapped.length < vals.length)) {
      // selección en el mapa; los valores sin hex (p. ej. «no moverse») salen como botones en la barra
      const extras = vals.filter((x, i) => !hexes[i]);
      w.step = { field, vals: mapped, hexes: hexes.filter(Boolean), extras, kind: HEXF.includes(field) ? kindOfType(cands[0].type) : 'pick' };
      if (field === 'unit' || field === 'units') ui.sel = null;
      refresh(); return;
    }
    w.step = null; choiceDialog(field, vals, cands); refresh();
  }
  function wizPick(field, value) {
    const w = ui.wiz; if (!w) return;
    w.cands = w.cands.filter((a) => same(a[field], value)); stepWizard();
  }
  function choiceDialog(field, vals, cands) {
    const st = S(); let body;
    const done = (v) => wizPick(field, v);
    const lab = (x) => {
      if (field === 'from') return `Fila ${x.v} (${st.matrix[x.v]} cubo${st.matrix[x.v] === 1 ? '' : 's'})`;
      if (field === 'to' && cands[0].type === 'cunningMove') return `Fila ${x.v} (${st.matrix[x.v]} cubo${st.matrix[x.v] === 1 ? '' : 's'})`;
      return FFN.valueLabel(field, x.v, st);
    };
    if (field === 'card' || field === 'rocket') {
      body = h('div.cards', vals.map((x) => x.v == null ? h('button', { onclick: () => { d.close(true); done(x.v); } }, h('span', FFN.valueLabel(field, x.v, st))) : h('button', { onclick: () => { d.close(true); done(x.v); } }, img('US29_card' + String(x.v).padStart(2, '0') + '.jpg', '', ''), h('span', FFN.cardType(x.v)))));
    } else if (field === 'facing' && vals.every((x) => typeof x.v === 'number')) {
      body = compass(vals.map((x) => x.v), (f) => { d.close(true); done(f); });
    } else {
      body = h('div.choices', vals.map((x) => h('button', { onclick: () => { d.close(true); done(x.v); } },
        (field === 'reserve' || field === 'key') && x.v ? img(FFN.unitFile(x.v, 'front'), 'mini') : null, lab(x), x.n > 1 && !['unit', 'from', 'to'].includes(field) ? h('small', x.n + ' variantes') : null)));
    }
    const hint = ({ reserve: 'Elige la unidad de reserva que entra en el mapa.', take: 'Tirada de refuerzos superada: ¿los recibes ahora?', edge: 'Elige la arista del obstáculo.' })[field];
    if (hint) body = h('div', h('p.muted', hint), body);
    const d = modal({ title: FFN.fieldTitle(field) + (ui.wiz ? ' — ' + ui.wiz.title : ''), body, buttons: [{ label: 'Cancelar', onclick: () => { ui.wiz = null; refresh(); } }], onclose: () => { if (ui.wiz && ui.wiz.step === null) { ui.wiz = null; refresh(); } } });
  }
  function compass(allowed, cb) {
    // disposición: fila1: NO · NE ; fila2: O · centro · E ; fila3: SO · SE
    const cells = [[4, 'NO'], [null], [5, 'NE'], [3, 'O'], [null, 'ctr'], [0, 'E'], [2, 'SO'], [null], [1, 'SE']];
    return h('div', h('p.muted', { style: { textAlign: 'center' } }, 'Elige hacia qué lado del hex mira el frente (arco de fuego).'),
      h('div.compass', cells.map(([f, n]) => (f == null ? h('div', n === 'ctr' ? { style: { display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--dim)' } } : {}, n === 'ctr' ? '⬡' : '') : h('button', { disabled: !allowed.includes(f), onclick: () => cb(f) }, FFN.DIR_ARROW[f], h('small', FFN.DIRS[f]))))));
  }
  function orderDialog(cands, rowFilter) {
    const list = rowFilter ? cands.filter((a) => a.row === rowFilter) : cands;
    const byOrder = new Map(); list.forEach((a) => { if (!byOrder.has(a.order)) byOrder.set(a.order, []); byOrder.get(a.order).push(a); });
    const pick = (a) => { d.close(true); finishWizard(a); };
    const body = h('div');
    for (const [order, arr] of byOrder) {
      const g = h('div.ordgrp', h('h4', FFN.ORDER[order] || order), h('p', FFN.ORDER_HELP[order] || ''));
      const byThen = new Map(); arr.forEach((a) => { const k = a.then || ''; if (!byThen.has(k)) byThen.set(k, []); byThen.get(k).push(a); });
      for (const [then, as] of byThen) {
        if (then || byThen.size > 1) g.append(h('div.sub', then ? 'Después: ' + FFN.ORDER[then] : 'Sin orden posterior'));
        g.append(h('div.costs', as.sort((x, y) => x.row - y.row).map((a) => h('button', { onclick: () => pick(a), title: 'Gastar el cubo de la fila ' + a.row }, '', h('b', 'Fila ' + a.row), h('small', 'cubo ' + a.row)))));
      }
      body.append(g);
    }
    const d = modal({ title: 'Elegir orden' + (rowFilter ? ' — fila ' + rowFilter : ''), wide: true, body, buttons: [{ label: 'Cancelar', onclick: () => { ui.wiz = null; refresh(); } }], onclose: () => { ui.wiz = null; refresh(); } });
  }

  // ---- escenario 13: asistente propio de la fase de división de fuerzas (13.D / 13.E) y elección del eje (13.B)
  const ST = () => E.require('./state.js');
  function splitDialog(cands) {
    const st = S(); const side = toAct() || cands[0].side; const sc = C.loadScenario(st.scenario);
    const groups = [...new Set(cands.flatMap((a) => a.reinforce))].sort((x, y) => x - y);
    const inf = (ST().S13_INF || {})[side] || [];
    const total = C.commandMarkers(st, side).length;
    const f0 = cands[0];
    const sel = new Set(f0.reinforce); let cmd = f0.cmd == null ? 0 : f0.cmd;
    const info = (g) => { const f = sc.forces[g] || {}; const us = (f.units || []).map((u) => ({ key: u.key, n: u.count || 1 })); const mk = (f.markers || []).filter((m) => m.type === 'Command').reduce((n, m) => n + (m.count || 1), 0); return { name: f.group || 'Grupo ' + g, us, mk, nu: us.reduce((n, u) => n + u.n, 0) }; };
    const body = h('div.split');
    const btnOk = h('button.pri', { onclick: confirm }, 'Confirmar división');
    const valid = () => cands.find((a) => same(a.reinforce, groups.filter((g) => sel.has(g))));
    function confirm() {
      const a = valid(); if (!a) return;
      d.close(true); const act = Object.assign({}, a, { cmd }); ui.wiz = null; doAction(act);
    }
    function draw() {
      body.replaceChildren();
      body.append(h('p', `${FFN.SIDE[side]}: separa tu fuerza en dos grupos. Las unidades que empiezan en el mapa entran por tu zona de entrada; los refuerzos llegan más tarde (tirada de 2d10 menor que el turno, al avanzar el turno).`));
      const rows = h('div.sgroups');
      let nStart = 0, nReinf = 0;
      for (const g of groups) {
        const i = info(g), isR = sel.has(g); if (isR) nReinf += i.nu; else nStart += i.nu;
        rows.append(h('div.sgrp', { class: isR ? 'reinf' : 'start' },
          h('div.sname', h('b', i.name.replace(/\s*\(.*\)$/, '')), h('small', (inf.includes(g) ? 'Compañía de infantería' : 'Apoyo') + (i.mk ? ' · ' + i.mk + ' mando' : ''))),
          h('div.sunits', i.us.map((u) => h('span.su', { title: FFN.keyName(u.key) }, img(FFN.unitFile(u.key, 'front'), 'mini'), u.n > 1 ? h('i', '×' + u.n) : null))),
          h('div.seg', h('button', { class: isR ? '' : 'on', onclick: () => { sel.delete(g); draw(); } }, 'En el mapa'), h('button', { class: isR ? 'on' : '', onclick: () => { sel.add(g); draw(); } }, 'Refuerzo'))));
      }
      body.append(rows);
      body.append(h('div.row', { style: { marginTop: '10px' } }, h('span', 'Mando con los refuerzos: ', h('b', cmd), ' de ', h('b', total)),
        h('span', h('button', { disabled: cmd <= 0, onclick: () => { cmd--; draw(); }, 'aria-label': 'Menos mando' }, '−'), ' ', h('button', { disabled: cmd >= total, onclick: () => { cmd++; draw(); }, 'aria-label': 'Más mando' }, '+'))));
      body.append(h('p.muted', `En el mapa al empezar: ${nStart} unidades y ${total - cmd} mando(s). Refuerzos: ${nReinf} unidades y ${cmd} mando(s).`));
      const ok = valid();
      body.append(h('p', { class: ok ? 'muted' : 'warn' }, ok ? 'Al menos una compañía de infantería es refuerzo: división válida.' : 'Debe haber al menos una compañía de infantería (Co. A–D / 1.ª–4.ª) entre los refuerzos.'));
      const pre = h('div.btns', h('span.lbl', 'Atajos'),
        h('button', { onclick: () => { const g = groups.find((x) => inf.includes(x) && valid && cands.some((a) => same(a.reinforce, [x]))); sel.clear(); if (g != null) sel.add(g); cmd = Math.round(total / groups.length); draw(); } }, 'Mínimo de refuerzos'),
        h('button', { onclick: () => { sel.clear(); groups.forEach((g, k) => { if (k % 2) sel.add(g); }); if (!inf.some((g) => sel.has(g))) sel.add(inf[0]); cmd = Math.round(total * sel.size / groups.length); draw(); } }, 'Mitad y mitad'),
        h('button', { onclick: () => { sel.clear(); groups.filter((g) => !inf.includes(g) || g === inf[inf.length - 1]).forEach((g) => sel.add(g)); cmd = Math.round(total * sel.size / groups.length); draw(); } }, 'Apoyos y una compañía'));
      body.append(pre);
      btnOk.disabled = !ok;
    }
    draw();
    const d = modal({ title: 'División de fuerzas — Escenario ' + st.scenario, wide: true, dismiss: false, body, buttons: [{ el: btnOk }] });
  }
  function axisDialog(cands) {
    const st = S(); const corners = cands.map((a) => a.corner);
    const pos = (l) => { const hx = board && board.map && board.map.hexes[l]; return hx ? { x: hx.x, y: hx.y } : { x: 0, y: 0 }; };
    const ps = corners.map((c) => Object.assign({ c }, pos(c))); const mx = ps.reduce((n, p) => n + p.x, 0) / ps.length, my = ps.reduce((n, p) => n + p.y, 0) / ps.length;
    const opp = { A1: 'R24', R24: 'A1', R1: 'A25', A25: 'R1' };
    const cell = (right, bottom) => ps.find((p) => (p.x > mx) === right && (p.y > my) === bottom);
    const mk = (p) => (p ? h('button.corner', { onclick: () => { d.close(true); wizPick('corner', p.c); } }, h('b', p.c), h('small', 'Entrada de EE. UU.'), h('small', 'Salida en ' + opp[p.c])) : h('div'));
    const body = h('div', h('p', 'Elige la esquina del mapa que será el centro de la zona de entrada de EE. UU. (13.B). Alemania defiende desde la esquina opuesta.'),
      h('div.axis', mk(cell(false, false)), mk(cell(true, false)), mk(cell(false, true)), mk(cell(true, true))));
    const d = modal({ title: 'Eje de avance — Escenario ' + st.scenario, dismiss: false, body });
  }

  // ---- carta que se descarta como «enabler» de una acción especial (3.27, 44) y, si procede, uso del Destino (44.2, 44.4)
  function discardDialog(a, side, cb) {
    const st = S(); const hand = st.hands[side] || [];
    const canFate = ['LMG', 'FLAME'].includes(a.special) && st.fate === side && ['fire', 'melee', 'opFire', 'returnFire'].includes(a.type);
    let fate = false;
    const why = a.special ? ({ LMG: 'ametralladora ligera (LMG)', FLAME: 'lanzallamas', APCR: 'munición APCR', HEAT: 'munición HEAT', SMOKE: 'humo' })[a.special] || a.special : a.type === 'breachObstacle' ? 'abrir la brecha' : 'abrir la brecha en el seto';
    const body = h('div', h('p', `Para ${why} hay que descartar una carta de apoyo. ¿Cuál?`),
      h('div.cards', hand.map((c) => h('button', { onclick: () => { d.close(true); const b = Object.assign({}, a, { discard: c }); if (canFate) b.fateReturn = fate; cb(b); } }, img('US29_card' + String(c).padStart(2, '0') + '.jpg', '', ''), h('span', FFN.cardType(c))))),
      canFate ? h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', marginTop: '10px' } }, h('input', { type: 'checkbox', onchange: (e) => { fate = e.target.checked; } }), 'Entregar el Destino al rival para que la carta vuelva a tu mano (44.2 / 44.4)') : null);
    const d = modal({ title: 'Descartar carta', body, buttons: [{ label: 'Cancelar', onclick: () => refresh() }], onclose: () => refresh() });
  }
  function finishWizard(a) {
    const st = S(); a = JSON.parse(JSON.stringify(a)); ui.wiz = null;
    const needFacing = ((a.type === 'deploy') && st.units[a.unit] && C.isLong(st.units[a.unit])) || (a.type === 'placeMarker' && st.markers[a.marker] && ['bunker', 'pillbox'].includes(st.markers[a.marker].type));
    const next = () => {
      const side = toAct(); const hand = (st.hands[side] || []);
      const needCard = ('discard' in a) && a.discard == null && (a.special || a.breach || a.type === 'breachObstacle') && hand.length > 0;
      if (needCard && (hand.length > 1 || (['LMG', 'FLAME'].includes(a.special) && st.fate === side))) return discardDialog(a, side, (b) => doAction(b));
      doAction(a);
    };
    if (needFacing && a.facing == null) {
      const d = modal({ title: 'Orientación', body: compass([0, 1, 2, 3, 4, 5], (f) => { d.close(true); a.facing = f; next(); }), buttons: [{ label: 'Cancelar', onclick: () => refresh() }], onclose: () => refresh() });
      return;
    }
    next();
  }

  // ---------------------------------------------------------------- mapa: clics y resaltados
  function computeHL() {
    const hl = new Map(); const rings = []; const w = ui.wiz; const st = S();
    if (!G.cfg || !toAct() || !isHuman(toAct())) return { hl, rings };
    const mark = (l, kind, n) => { const o = hl.get(l); if (o) { o.n += n || 1; if (kind === 'target') o.kind = 'target'; } else hl.set(l, { kind, n: n || 1 }); };
    if (w && w.step) {
      w.step.vals.forEach((x, i) => { mark(w.step.hexes[i], w.step.kind, 1); if (w.step.field === 'unit') rings.push(x.v); if (w.step.field === 'units') rings.push(x.v[0]); });
      return { hl, rings };
    }
    if (w) return { hl, rings };
    const L = legal();
    if (ui.sel) {
      for (const a of L) {
        if (!inv(a, ui.sel)) continue;
        for (const f of HEXF) if (typeof a[f] === 'string') mark(a[f], kindOfType(a.type), 1);
      }
      return { hl, rings };
    }
    if (st.phase === 'placement') {
      for (const a of L) if (a.type === 'deploy' || a.type === 'placeMarker' || a.type === 'placeConcealed') mark(a.hex, 'zone', 0);
      hl.forEach((o) => { o.n = 1; });
    }
    const ids = new Set(); for (const a of L) if (a.type !== 'doneUnit' && a.type !== 'deploy') actUnits(a).forEach((id) => ids.add(id));
    if (ids.size < 14) ids.forEach((id) => rings.push(id));
    return { hl, rings };
  }

  // ---- 23.1: herramienta de LOS — "a LOS check may be made at any time by either player": consulta pura entre dos hexes cualesquiera (no gasta orden ni Initiative)
  function losToolClick(p) {
    if (!p || !p.hex) { toast('Toca un hex del mapa (o vuelve a pulsar «Comprobar LOS» para cancelar).'); return; }
    if (!ui.los.from) { ui.los.from = p.hex; toast('Primer hex: ' + p.hex + '. Toca el segundo hex.'); return; }
    const from = ui.los.from, to = p.hex; ui.los = null;
    const r = R.losCheck(S(), from, to); if (!r) { toast('Hex no válido.'); return; }
    const E_ = r.elevation || {};
    modal({ title: 'Línea de visión ' + from + ' → ' + to, body: h('div', h('p', { style: { fontWeight: '600' } }, r.los ? '✔ Hay línea de visión (LOS).' : '✘ La LOS está bloqueada.'),
      h('dl.kv', h('dt', 'Distancia'), h('dd', r.distance + ' hex' + (r.distance === 1 ? '' : 'es')), h('dt', 'Hindrance'), h('dd', r.los ? String(r.hindrance) : '—'), h('dt', 'Motivo'), h('dd', r.reason || '—'),
        h('dt', 'Niveles'), h('dd', 'origen ' + (E_.from || 0) + ' · destino ' + (E_.to || 0)), r.blockedAt ? h('dt', 'Bloquea en') : null, r.blockedAt ? h('dd', String(r.blockedAt)) : null),
      h('p.muted', 'Consulta informativa (23.1): sólo cuenta el terreno y el Smoke; las unidades no estorban. No gasta orden ni Initiative.')), buttons: [{ label: 'Cerrar', cls: 'ghost' }] });
  }
  function toggleLosTool() { if (ui.los) { ui.los = null; toast('Comprobación de LOS cancelada.'); } else { ui.los = { from: null }; toast('Comprobar LOS: toca el primer hex y después el segundo.'); } }
  function onBoardClick(p) {
    if (!G.cfg) return;
    if (ui.los) { losToolClick(p); return; }
    const st = S(), side = toAct();
    const w = ui.wiz;
    if (w && w.step) { // paso de selección en el mapa
      const sp = w.step; const idxs = [];
      sp.hexes.forEach((hx, i) => { if (hx === p.hex) idxs.push(i); });
      if ((sp.field === 'unit' || sp.field === 'units') && p.hex) {
        const ids = eligibleIds(p.hex);
        if (ids.length > 1) { stackPopup(p.hex); return; }
      }
      if (p.hit && p.hit.type === 'unit' && (sp.field === 'unit' || sp.field === 'units')) {
        const i = sp.vals.findIndex((x) => (sp.field === 'unit' ? x.v : x.v[0]) === p.hit.id); if (i >= 0) { wizPick(sp.field, sp.vals[i].v); return; }
      }
      if (!idxs.length) { toast('Elige uno de los hexes resaltados.'); return; }
      if (idxs.length === 1) { wizPick(sp.field, sp.vals[idxs[0]].v); return; }
      const d = modal({ title: FFN.fieldTitle(sp.field), body: h('div.choices', idxs.map((i) => h('button', { onclick: () => { d.close(true); wizPick(sp.field, sp.vals[i].v); } }, FFN.valueLabel(sp.field, sp.vals[i].v, st)))), buttons: [{ label: 'Atrás' }] });
      return;
    }
    if (p.hex && !(w && w.step)) { // varias fichas elegibles en la casilla: popup; una sola: se elige directamente
      const tgt = ui.sel && legal().some((a) => inv(a, ui.sel) && HEXF.some((f) => a[f] === p.hex));
      const ids = tgt ? [] : eligibleIds(p.hex);
      if (ids.length > 1) { stackPopup(p.hex); return; }
      if (ids.length === 1 && !(p.hit && p.hit.type === 'unit' && p.hit.id === ids[0])) p = { hex: p.hex, hit: { type: 'unit', id: ids[0] } };
    }
    // clic sobre una unidad
    if (p.hit && p.hit.type === 'unit') {
      const id = p.hit.id;
      if (ui.sel && ui.sel !== id) { // ¿es un objetivo de la unidad seleccionada?
        const c = legal().filter((a) => inv(a, ui.sel) && HEXF.some((f) => a[f] && a[f] === (st.units[id] && st.units[id].hex)));
        if (c.length) return hexAction(c);
      }
      ui.sel = id; ui.focusHex = st.units[id] && st.units[id].hex; ui.tab = 'unit'; refresh(); showTab('unit', true);
      // táctil: si la ficha queda diminuta, acercar al seleccionarla (hex ≥ 46 px) y dejarla fuera de la hoja
      try { if (matchMedia('(pointer:coarse)').matches && ui.focusHex && board.hexPx() < 46) { board.ensureHexPx(ui.focusHex, 46); const pr = $('#prompt'), bd = $('#board'); board.reveal([ui.focusHex], Math.max(0, bd.getBoundingClientRect().bottom - (pr && pr.offsetHeight ? pr.getBoundingClientRect().top : bd.getBoundingClientRect().bottom))); } } catch (e) { /* nada */ }
      return;
    }
    if (p.hit && p.hit.type === 'marker') { ui.focusHex = p.hex; refresh(); return; }
    if (p.hex) {
      if (ui.sel) {
        const c = legal().filter((a) => inv(a, ui.sel) && HEXF.some((f) => a[f] === p.hex));
        if (c.length) return hexAction(c);
      }
      if (!ui.sel || true) {
        // sin unidad seleccionada: ¿acciones globales con este hex? (placeCommand, placeMarker, ...)
        const gl = legal().filter((a) => !actUnits(a).length && HEXF.some((f) => a[f] === p.hex));
        if (gl.length && !ui.sel) return hexAction(gl);
      }
      ui.focusHex = p.hex; if (ui.sel && !hexHasUnit(p.hex, ui.sel)) ui.sel = null; refresh(); showTab('unit', true);
    }
  }
  const hexHasUnit = (hex, id) => { const u = S().units[id]; return u && u.hex === hex; };
  function hexAction(cands) {
    const types = [...new Set(cands.map((a) => a.type))];
    const go = (t) => startWizard(cands.filter((a) => a.type === t), FFN.ACTION[t] || t);
    if (types.length === 1) return go(types[0]);
    const d = modal({ title: 'Elige acción', body: h('div.choices', types.map((t) => h('button', { onclick: () => { d.close(true); go(t); } }, FFN.ACTION[t] || t))), buttons: [{ label: 'Cancelar' }] });
  }
  function onHover(hex) {
    ui.hover = hex; const el = $('#hover');
    if (!hex || !board) { el.style.display = 'none'; return; }
    const t = board.map.hexes[hex].terrain; const st = S();
    let s = `<b>${hex}</b>`; if (t) { s += ' · ' + (FFN.TERRAIN[t.type] || t.type); if (t.level) s += ' · nivel ' + t.level; if (t.road) s += ' · carretera'; if (t.craters) s += ' · cráteres'; if (t.objective) s += ' · ★ objetivo'; }
    const us = Object.values(st.units).filter((u) => u.loc === 'map' && u.hex === hex);
    if (us.length && !(G.cfg.mode === 'ai' && false)) s += '<br>' + us.map((u) => FFN.unitName(R.publicView(st, viewSide()).units[u.id] || u)).join(', ');
    el.innerHTML = s; el.style.display = 'block';
  }

  // ---------------------------------------------------------------- render
  function refresh(noAdvance) {
    if (!G.cfg) return;
    renderTop(); renderPrompt(); renderPanel();
    if (global.FFTutorial) global.FFTutorial.update();
    renderBoard();
  }
  let pubCache = { key: null, V: null };
  function pubView() {
    const sv = G.rp ? G.hist[G.rp.i].S : S();
    const key = (G.rp ? 'r' + G.rp.i : '') + G.idx + ':' + G.hist.length + ':' + viewSide() + ':' + sv.rngState;
    if (pubCache.key !== key) pubCache = { key, V: R.publicView(sv, viewSide()) };
    return pubCache.V;
  }
  // Rastro de la actividad del rival (desde la última acción propia no reactiva): recorridos, disparos, bajas. Sólo lo visible para el jugador.
  const REACT = new Set(['opFire', 'returnFire', 'passReaction', 'playReaction', 'fateReroll', 'sniperResponse', 'meleeTarget', 'chooseMeleeTarget']);
  function rivalTrail(from, force) {
    if (from == null) from = G.idx;
    if (!G.cfg || G.cfg.mode === 'spec' || (prefs.trail === false && !force) || from < 1) return null;
    const me = viewSide(), V = pubView(), vis = (id) => !!(V.units[id] && V.units[id].loc === 'map');
    const ents = [];
    for (let i = from; i >= 1 && ents.length < 80; i--) {
      const e = G.hist[i]; if (!e || !e.side) break;
      if (e.side === me) { if (REACT.has(e.action.type)) continue; break; }
      ents.push(e);
    }
    if (!ents.length) return null;
    ents.reverse();
    const paths = [], shots = [], marks = [], active = new Set(), lines = [], last = {};
    const sd = G.hist[from].S;
    for (const e of ents) for (const ev of e.events || []) {
      if ((ev.e === 'move' || ev.e === 'advance') && ev.unit && vis(ev.unit) && ev.to) {
        const p = last[ev.unit] && last[ev.unit][last[ev.unit].length - 1] === ev.from ? last[ev.unit] : (last[ev.unit] = [ev.from]);
        p.push(ev.to); if (!paths.includes(p)) paths.push(p); active.add(ev.to);
      } else if (ev.e === 'activate' && ev.unit && vis(ev.unit) && V.units[ev.unit].hex) { active.add(V.units[ev.unit].hex);
      } else if (ev.e === 'fire' && ev.unit && vis(ev.unit) && ev.target) { shots.push([ev.from, ev.target]); active.add(ev.from); }
      else if (ev.e === 'melee' && ev.unit && vis(ev.unit) && V.units[ev.unit].hex) { marks.push({ hex: V.units[ev.unit].hex, kind: 'melee' }); active.add(V.units[ev.unit].hex); }
      else if (ev.e === 'eliminated' && ev.hex) marks.push({ hex: ev.hex, kind: 'elim' });
      else if (ev.e === 'hit' && ev.unit && V.units[ev.unit] && V.units[ev.unit].hex) marks.push({ hex: V.units[ev.unit].hex, kind: 'hit' });
      else if (ev.e === 'smoke' && ev.hex) marks.push({ hex: ev.hex, kind: 'smoke' });
      else if (ev.e === 'rally' && ev.unit && vis(ev.unit) && V.units[ev.unit].hex) { marks.push({ hex: V.units[ev.unit].hex, kind: 'rally' }); active.add(V.units[ev.unit].hex); }
      if (['activate', 'advance', 'move', 'pivot', 'fire', 'melee', 'rally', 'eliminated', 'hit', 'smoke', 'barrageRoll', 'giveOrder'].includes(ev.e) && !(ev.unit && !V.units[ev.unit] && ev.e !== 'eliminated' && ev.e !== 'hit')) {
        let f; try { f = FFN.fmtEvent(ev, sd); } catch (x) { f = null; } if (f && f.t) lines.push(f.t);
      }
    }
    for (const e of ents) if (e.action.type === 'giveOrder') lines.unshift('Orden del rival: ' + (FFN.describe ? FFN.describe(e.action, sd) : 'orden'));
    if (!paths.length && !shots.length && !marks.length && !active.size && !lines.length) return null;
    return { paths, shots, marks, active: [...active], lines };
  }
  function renderTrailCard(T) {
    let el = $('#trail'); if (!el) { el = h('div#trail'); $('#board').parentNode.append(el); }
    if (!T || !T.lines.length) { el.style.display = 'none'; return; }
    el.style.display = ''; el.replaceChildren(h('div.th', h('b', 'Actividad del rival'), h('button', { title: 'Repetir las acciones del rival', onclick: replayRival }, '⟲ Repetir'), h('button', { title: 'Ocultar el rastro', onclick: () => { prefs.trail = false; savePrefs(); refresh(); } }, '✕')), h('ul', T.lines.slice(-8).map((x) => h('li', x))));
  }
  // ---- repetición de las acciones del rival (último turno suyo)
  function rivalRun() {
    if (!G.cfg || G.cfg.mode === 'spec' || !G.hist) return null;
    const me = viewSide(); let i = G.idx;
    while (i >= 1 && !(G.hist[i].side && G.hist[i].side !== me)) i--;
    if (i < 1) return null; const end = i; let s = i;
    for (let j = i - 1; j >= 1; j--) { const e = G.hist[j]; if (!e.side) break; if (e.side !== me) s = j; else if (!REACT.has(e.action.type)) break; }
    return { s, end };
  }
  // ---- deshacer hasta un punto de TU turno en el que el rival obtuvo un beneficio por azar (dados de su reacción)
  function luckPoint() {
    if (!G.cfg || G.cfg.mode === 'net' || G.cfg.mode === 'spec' || G.rp || !G.hist || G.idx < 2) return null;
    const me = viewSide();
    for (let j = G.idx; j >= 1; j--) {
      const e = G.hist[j]; if (!e || !e.side) break;
      if (e.side === me) continue;
      if (!REACT.has(e.action.type)) break; // acción propia del rival (otro turno): se acaba mi tramo
      const before = G.hist[j - 1].S;
      const dmg = (e.events || []).filter((ev) => (ev.e === 'hit' || ev.e === 'eliminated') && ev.unit && before.units[ev.unit] && before.units[ev.unit].side === me);
      if (!dmg.length) continue;
      let p = j - 1; while (p >= 1 && G.hist[p].side !== me) p--;
      if (p < 1 || !G.hist[p].side) continue;
      return { to: p - 1, trigger: G.hist[p], rival: e, dmg };
    }
    return null;
  }
  function undoToLuck() {
    const lp = luckPoint(); if (!lp) return toast('No hay en tu turno ningún punto en el que el rival haya obtenido un beneficio por azar.');
    let mine = '', theirs = [];
    try { mine = FFN.describe(lp.trigger.action, G.hist[lp.to].S) || ''; } catch (x) { mine = ''; }
    for (const ev of lp.rival.events || []) { let f = null; try { f = FFN.fmtEvent(ev, lp.rival.S); } catch (x) { f = null; } if (f && f.t) theirs.push(f.t); }
    const d = modal({ title: 'Deshacer hasta el azar del rival', dismiss: false, body: h('div',
      h('p', 'Vuelves al momento justo antes de esta acción tuya:'), h('p', { style: { fontWeight: 600 } }, mine || (FFN.ACTION[lp.trigger.action.type] || lp.trigger.action.type)),
      h('p', 'Con ella, el rival obtuvo:'), h('ul', theirs.slice(0, 5).map((x) => h('li', x))),
      h('p.muted', 'Ese beneficio salió de una tirada de dados: si repites la jugada el resultado puede ser distinto (mejor o peor para ti). Con «Rehacer» puedes volver al resultado de ahora.')),
      buttons: [{ label: 'Cancelar' }, { label: 'Deshacer hasta ahí', cls: 'pri', onclick: () => { const i = lp.to; const e = G.hist[i]; G.hist[i] = Object.assign({}, e, { S: Object.assign({}, e.S, { rngState: (Math.random() * 4294967296) >>> 0 }) }); pubCache.key = null; jumpTo(i); } }] });
    return d;
  }
  let rpTimer = null;
  function stopReplay() {
    clearTimeout(rpTimer); if (!G.rp) return; G.rp = null; document.body.classList.remove('replaying');
    const b = $('#replay'); if (b) b.hidden = true; if (board) board.clearSlides(); refresh();
  }
  function replayRival() {
    if (!G.cfg || G.rp) return;
    if (G.aiBusy || !G.cfg.mode || (G.cfg.mode !== 'hot' && !isHuman(toAct()))) return toast('Espera a que termine el turno del rival para repetirlo.');
    const run = rivalRun(); if (!run) return toast('Aún no hay acciones del rival que repetir.');
    resetUI(); G.rp = { i: run.s - 1, run, k: run.s, play: true }; document.body.classList.add('replaying');
    $$('.scrim', $('#modal-root')).forEach((x) => x.click());
    stepReplay();
  }
  function replayBanner(text, lines, done) {
    const rp = G.rp, el = $('#replay'); if (!el) return; el.hidden = false;
    const total = rp.run.end - rp.run.s + 1, cur = Math.min(total, Math.max(0, rp.i - rp.run.s + 1));
    el.replaceChildren(
      h('div.rh', h('b', 'Repetición del rival'), h('span.muted', done ? 'fin' : cur + ' / ' + total), h('i.rbar', h('u', { style: { width: Math.round(100 * cur / total) + '%' } }))),
      h('div.rt', text || ''), lines && lines.length ? h('ul', lines.map((x) => h('li', x))) : '',
      h('div.rb', paceSeg('rpPace', () => { clearTimeout(rpTimer); if (rp.play && !done) rpTimer = setTimeout(stepReplay, 250); replayBanner(text, lines, done); }),
        h('button', { title: 'Empezar de nuevo', onclick: () => { clearTimeout(rpTimer); rp.i = rp.run.s - 1; rp.k = rp.run.s; rp.play = true; stepReplay(); } }, '⏮'),
        h('button', { title: rp.play ? 'Pausa' : 'Continuar', onclick: () => { rp.play = !rp.play; clearTimeout(rpTimer); if (rp.play) stepReplay(); else replayBanner(text, lines, done); } }, rp.play && !done ? '⏸' : '▶'),
        h('button', { title: 'Siguiente acción', disabled: rp.k > rp.run.end, onclick: () => { clearTimeout(rpTimer); rp.play = false; stepReplay(); } }, '⏭'),
        h('button.pri', { onclick: stopReplay }, 'Cerrar')));
  }
  function stepReplay() {
    const rp = G.rp; if (!rp) return; clearTimeout(rpTimer);
    if (rp.k > rp.run.end) { replayBanner('Fin de las acciones del rival.', null, true); renderBoard(); return; }
    const k = rp.k++, e = G.hist[k]; rp.i = k;
    const ch = {}; for (const ev of e.events || []) if ((ev.e === 'move' || ev.e === 'advance') && ev.unit && ev.to && ev.from) { const p = ch[ev.unit] || (ch[ev.unit] = [ev.from]); if (p[p.length - 1] !== ev.from) p.push(ev.from); p.push(ev.to); }
    const list = Object.keys(ch).map((id) => ({ id, path: ch[id] }));
    renderBoard(); if (list.length) board.slide(list, 380 * rpF());
    const lines = []; for (const ev of e.events || []) { let f = null; try { f = FFN.fmtEvent(ev, e.S); } catch (x) { f = null; } if (f && f.t) lines.push(f.t); }
    let head; try { head = FFN.describe ? FFN.describe(e.action, e.S) : ''; } catch (x) { head = ''; }
    const own = e.side === viewSide();
    replayBanner((own ? 'Tu reacción: ' : '') + (head || ''), lines.slice(0, 3), false);
    try { const hx = (e.events || []).map((ev) => ev.to || ev.hex || ev.target).filter(Boolean)[0]; if (hx && board.follow) board.follow([hx], 160, 450 * rpF()); else if (hx && board.reveal) board.reveal([hx], 160); } catch (x) { /* encuadre opcional */ }
    if (rp.play) rpTimer = setTimeout(stepReplay, (lines.length ? 1500 : 700) * rpF());
  }
  function renderBoard() {
    const { hl, rings } = G.rp ? { hl: new Map(), rings: [] } : computeHL();
    const trail = G.rp ? rivalTrail(G.rp.i, true) : rivalTrail(); renderTrailCard(G.rp ? null : trail);
    try { a11yBoard(); } catch (e) { /* nada */ }
    board.set({ trail, V: pubView(), sel: ui.sel, focusHex: ui.focusHex, hl, rings, coach: global.FFTutorial ? global.FFTutorial.pointers() : null, showGrid: prefs.grid, showLabels: prefs.labels, viewSide: viewSide(), showMP: prefs.showMP, fogged: true });
    // usabilidad: los hexes que hay que pulsar no deben quedar fuera de pantalla ni bajo el panel flotante
    { const pn = $('#panel'), bd0 = $('#board'); const cov0 = pn && bd0 && getComputedStyle(pn).position === 'fixed' && !pn.classList.contains('min') ? Math.max(0, bd0.getBoundingClientRect().bottom - pn.getBoundingClientRect().top) : 0; const cov = LANDSCAPE.matches ? 0 : Math.max(cov0, 72); if (Math.abs((ui.cover || 0) - cov) > 2) { ui.cover = cov; board.setInset(cov); } }
    const key = [...hl.keys()].sort().join(',');
    if (key && key !== ui.revealKey) { ui.revealKey = key; const pr = $('#prompt'), bd = $('#board'); const ins = Math.max(ui.cover || 0, pr && bd && pr.offsetHeight ? Math.max(0, bd.getBoundingClientRect().bottom - pr.getBoundingClientRect().top) : 0); board.reveal([...hl.keys()], ins); }
    else if (!key) ui.revealKey = null;
  }
  function openHand() {
    if (!G.cfg) return;
    const st = S(), V = pubView(), me = viewSide(), opp = C.other(me), hand = V.hands[me] || [];
    const img = (c) => 'img/US29_card' + String(c).padStart(2, '0') + '.jpg';
    const d = modal({ title: 'Cartas de apoyo de ' + FFN.SIDE[me], wide: true, buttons: [{ label: 'Cerrar', cls: 'pri' }],
      body: h('div',
        h('div.muted', { style: { marginBottom: '10px' } }, `Mano: ${hand.length} · mazo ${st.decks[me].length} · descartes ${st.discards[me].length} · ${FFN.SIDE[opp]}: ${(st.hands[opp] || []).length} en mano`),
        hand.length ? h('div.cards', hand.map((c) => h('button', { title: FFN.cardType(c), onclick: () => { d.close(true); cardPreview(c); } }, h('img', { src: img(c), alt: FFN.cardType(c) }), h('span', FFN.cardType(c)))))
          : h('div.muted', 'No tienes cartas en la mano.')) });
  }
  function updateHandBtn() {
    const b = $('#z-hand'); if (!b || !G.cfg) return;
    const st = S(), me = viewSide(), n = (pubView().hands[me] || []).length;
    const has = n > 0 || (st.decks[me] || []).length > 0 || (st.discards[me] || []).length > 0;
    b.hidden = !has; b.querySelector('.bdg').textContent = n;
  }
  function renderTop() {
    const st = S(), side = toAct();
    const chips = $('#chips'); chips.replaceChildren();
    const sc = C.loadScenario(st.scenario);
    chips.append(h('span.chip', h('b', 'Esc. ' + st.scenario), ' ', sc.title));
    chips.append(h('span.chip.turn', h('b', 'Turno ' + st.turn), st.suddenDeath ? h('span.muted', ' / muerte súbita ' + st.suddenDeath) : ''));
    if (st.phase === 'over') chips.append(h('span.chip', h('b', 'Fin de partida')));
    else if (side) chips.append(h('span.chip', { class: sideCls(side) }, h('span.dot', { class: sideCls(side) }), h('span.lbl', 'Juega '), h('b', FFN.SIDE[side]), G.aiBusy && !isHuman(side) ? h('span.lbl', ' (IA)') : ''));
    $('#b-undo').disabled = G.idx === 0 || !!G.rp; { const bu = $('#b-undopt'); if (bu) bu.disabled = !!G.rp || !luckPoint(); } $('#b-redo').disabled = G.idx >= G.hist.length - 1 || !!G.rp; updateHandBtn(); if ($('#b-replay')) $('#b-replay').disabled = !!G.rp || !rivalRun();
  }

  function promptInfo() {
    const st = S(), side = toAct();
    if (st.phase === 'over') return { msg: 'La partida ha terminado.', who: null };
    if (!side) return { msg: '', who: null };
    if (!isHuman(side) && G.cfg.mode === 'net') return { msg: G.netLost ? 'Conexión perdida con el rival. Guarda la partida (se continuará en este dispositivo) o vuelve al menú.' : `Esperando la jugada del rival (${FFN.SIDE[side]})`, who: side, thinking: !G.netLost };
    if (!isHuman(side)) return { msg: `La IA (${FFN.SIDE[side]}) está pensando`, who: side, thinking: true };
    const w = ui.wiz;
    if (w) {
      if (w.step) {
        const f = w.step.field;
        const m = { unit: 'Pulsa sobre la unidad que realizará la acción.', units: 'Elige la unidad.', to: 'Elige el hex de destino.', target: 'Elige el objetivo.', hex: 'Elige el hex.', sr: 'Elige el hex de referencia.', marker: 'Elige el marcador.', spotter: 'Elige el observador (marcador de mando).', flameTarget: 'Elige a qué enemigo del hex ataca el lanzallamas.', fort: 'Elige la fortificación.', edge: 'Elige la arista.' };
        return { msg: `${w.title}: ${m[f] || 'elige en el mapa'}`, who: side, wiz: true };
      }
      return { msg: w.title, who: side, wiz: true };
    }
    let msg = '';
    const p = st.pending, o = st.order;
    if (st.phase === 'split') msg = st.split && st.split.kind === 'axis' ? 'Elige la esquina del mapa que será la zona de entrada de EE. UU. (eje de avance).' : 'División de fuerzas (escenario 13): reparte los grupos entre «en el mapa» y «refuerzos» y asigna el mando.';
    else if (st.phase === 'placement') msg = st.placement && st.placement.stage === 'fort' ? 'Fortificaciones (60.5): elige qué unidades entran en la fortificación de su hex y pulsa «Terminar» cuando acabes.' : 'Despliegue: selecciona una pieza y colócala en un hex resaltado.';
    else if (p) {
      msg = ({ returnFire: 'Fuego de respuesta: puedes disparar con una unidad o pasar.', opFire: 'Fuego de oportunidad: elige una unidad que dispare contra la unidad que se mueve, o pasa.', meleeTarget: 'Melé: elige qué unidad defiende.', counterbattery: 'Contrabatería: puedes jugar una carta para cancelar el bombardeo.',
        flakPick: 'FlaKvierling (8.E): se han hecho dos tiradas; elige cuál usar y se ignora la otra.',
        airSecond: 'Segunda pasada aérea: elige otro objetivo o pasa.', airImpact: 'Ataque aéreo: hexes ocupados equidistantes del impacto; elige cuál sufre el ataque (26.6).', letsGo: '¡Vamos!: puedes recuperar una unidad con impacto.', sniperTarget: 'Francotirador: elige el marcador de mando enemigo al que disparar.', sniperResponse: 'Francotirador: elige la consecuencia.',
        reinfElect: 'Refuerzos: has superado la tirada de 2d10 (' + (p.total != null ? 'menor que ' + p.total : 'menor que el turno') + '); puedes recibir ahora todos tus refuerzos o esperar.',
        cunningPlan: 'Plan astuto: puedes mover un cubo de la matriz de una fila a otra, o dejarlo como está.',
        elusiveTD: 'Unidad escurridiza (4.B): puedes descartar una carta de batería para cancelar el disparo y mover el cañón.', elusiveMove: 'Unidad escurridiza: elige el hex al que se desplaza (o quédate).',
        smokePlace: p.fixed ? 'Barrage de humo (41.21): toca cada hex resaltado (' + (p.left != null ? p.left + ' por resolver' : '') + ') y elige humo «5» o fósforo blanco «2» + ataque; hay que resolverlos todos.' : 'Granadas de humo: coloca los marcadores en hexes resaltados (' + (p.left != null ? p.left + ' por colocar' : '') + ') y termina cuando quieras.', placeMines: 'Minas: elige el hex donde colocar el marcador de minas (puede ser el mismo u otro adyacente).',
        event: 'Evento «' + FFN.evName(p.ev) + '»: ' + ((FFN.EVENT[p.ev] || [])[1] || '') })[p.type] || ('Reacción: ' + p.type);
    } else if (o) {
      msg = o.stage === 'prep'
        ? `Orden ${FFN.ORDER[o.name] || o.name} — preparación: activa las unidades (pulsa sobre ellas) y pulsa “Comenzar orden”.`
        : `Orden ${FFN.ORDER[o.name] || o.name}: usa las unidades activadas (selecciónalas) y termina la orden cuando acabes.`;
    } else msg = 'Es tu iniciativa: elige una orden de la matriz.';
    return { msg, who: side };
  }
  function renderPrompt() {
    const el = $('#prompt'); el.replaceChildren(); const st = S(), side = toAct(); const pi = promptInfo();
    if (st.phase === 'over' || !side) { el.style.display = st.phase === 'over' ? 'flex' : 'none'; if (st.phase === 'over') el.append(h('div.msg', 'Partida terminada. ', h('button.pri', { onclick: showGameOver }, 'Ver resultado'), h('button', { onclick: showMenu }, 'Menú'))); return; }
    el.style.display = 'flex';
    el.append(h('div.msg', pi.who ? h('span.who', { class: sideCls(pi.who) }, FFN.SIDE[pi.who]) : null, h('span', { class: pi.thinking ? 'thinking' : '' }, pi.msg)));
    if (pi.thinking || !isHuman(side)) {
      if (pi.thinking && G.cfg.mode !== 'net') el.append(h('div.btns', h('span.lbl', 'Ver a'), paceSeg('aiPace', () => { renderPrompt(); }), h('button', { class: prefs.aiFollow === false ? '' : 'on', title: 'La cámara sigue las acciones de la IA', 'aria-pressed': prefs.aiFollow === false ? 'false' : 'true', onclick: () => { prefs.aiFollow = prefs.aiFollow === false; savePrefs(); renderPrompt(); } }, '🎥')));
      const fb = humanSides().flatMap((sd) => offLegal(sd));
      if (fb.length) el.append(h('div.btns', h('span.lbl', 'Destino'), fb.filter((a) => a.group == null).map((a) => h('button', { title: FFN.ACTION_HELP[a.type] || '', onclick: () => doAction(a) }, FFN.ACTION[a.type] || a.type)), fb.some((a) => a.group != null) ? h('button', { title: 'Repetir una tirada anterior de la misma acción [9.1]', onclick: () => pickReroll(fb.filter((a) => a.group != null)) }, 'Repetir otra tirada…') : null));
      return;
    }
    if (ui.wiz) {
      const ex = ui.wiz.step && ui.wiz.step.extras || [];
      el.append(h('div.btns', ex.map((x) => h('button.pri', { onclick: () => wizPick(ui.wiz.step.field, x.v) }, FFN.valueLabel(ui.wiz.step.field, x.v, st))), h('button', { onclick: cancelWizard }, '✕ Cancelar acción'))); return;
    }
    const L = legal();
    // bandeja de piezas por desplegar
    if (st.phase === 'placement') {
      const ids = [...new Set(L.filter((a) => ['deploy', 'hide', 'placeConcealed'].includes(a.type)).map((a) => a.unit))];
      // resumen: cuántas piezas de cada tipo quedan por desplegar
      const pend = Object.values(st.units).filter((x) => x.side === side && x.loc === 'pending'), cnt = new Map();
      pend.forEach((x) => cnt.set(FFN.unitName(x), (cnt.get(FFN.unitName(x)) || 0) + 1));
      const pm = Object.values(st.markers || {}).filter((x) => x.side === side && x.loc === 'pending'), mc = new Map();
      pm.forEach((x) => { const n = (FFN.MARKER[x.type] || x.type) + (x.type === 'sighting' && x.content ? ' (' + x.content + ')' : ''); mc.set(n, (mc.get(n) || 0) + 1); });
      if (cnt.size || mc.size) el.append(h('div.pendsum', h('b', `Por desplegar: ${pend.length} unidad${pend.length === 1 ? '' : 'es'}${pm.length ? ' + ' + pm.length + ' marcador' + (pm.length === 1 ? '' : 'es') : ''}`), mc.size ? h('div.pl', [...mc].map(([n, c]) => h('span.pc.mk', n, h('i', ' ×' + c)))) : null));
      if (ids.length) el.append(h('div.tray', ids.slice(0, 12).map((id) => { const u = st.units[id]; const same = pend.filter((x) => x.force === u.force && x.key === u.key).length; return h('div.tk', { class: ui.sel === id ? 'on' : '', title: FFN.unitName(u) + ' ×' + same, onclick: () => { ui.sel = id; ui.focusHex = null; refresh(); } }, img(FFN.unitFile(u.key, 'front')), same > 1 ? h('i.cn', '×' + same) : null); })));
    }
    // unidad seleccionada
    if (ui.sel && st.units[ui.sel]) {
      const u = pubView().units[ui.sel] || st.units[ui.sel];
      const acts = L.filter((a) => inv(a, ui.sel)); const groups = groupBy(acts);
      el.append(h('div.selu', u.key ? img(FFN.unitFile(u.key, u.activated ? 'back' : 'front')) : null, h('div.t', h('b', FFN.unitName(u)), h('br'), h('small', unitStatusText(u))),
        h('button.ghost', { onclick: () => { ui.sel = null; refresh(); }, title: 'Deseleccionar' }, '✕')));
      if (groups.length) el.append(h('div.btns', h('span.lbl', 'Unidad'), groups.map(([t, arr]) => groupButton(t, arr))));
      else el.append(h('div.msg.muted', { style: { fontSize: '0.7812rem' } }, 'Esta unidad no tiene acciones disponibles ahora.'));
    }
    // acciones globales
    const rest = L.filter((a) => !ui.sel || !inv(a, ui.sel));
    const prim = groupBy(rest.filter((a) => FFN.PRIMARY[a.type])), others = groupBy(rest.filter((a) => !FFN.PRIMARY[a.type]));
    if (others.length) el.append(h('div.btns', h('span.lbl', ui.sel ? 'Otras' : 'Acciones'), others.map(([t, arr]) => groupButton(t, arr))));
    if (prim.length) el.append(h('div.btns', prim.map(([t, arr]) => h('button', { class: t === 'begin' ? 'pri' : '', 'data-t': t, onclick: () => doAction(arr[0]) }, (t === 'begin' ? '▶ ' : t === 'endOrder' ? '■ ' : '') + (FFN.ACTION[t] || t)))));
    if (!L.length) el.append(h('div.msg.muted', 'No hay acciones legales (puede que el motor esté incompleto en esta situación).'));
  }
  const TYPE_ORDER = ['splitForce', 'chooseAxis', 'eventChoice', 'reinfElect', 'cunningMove', 'giveOrder', 'activate', 'deployPlatoon', 'setupDeploy', 'muster', 'enterFort', 'leaveFort', 'move', 'advance', 'fire', 'opFire', 'returnFire', 'melee', 'pivot', 'rally', 'playAsset', 'airBarrage'];
  function groupBy(acts) {
    const m = new Map(); acts.forEach((a) => { if (!m.has(a.type)) m.set(a.type, []); m.get(a.type).push(a); });
    return [...m.entries()].sort((x, y) => { const i = (t) => { const k = TYPE_ORDER.indexOf(t); return k < 0 ? 50 : k; }; return i(x[0]) - i(y[0]); });
  }
  /** divide un grupo de acciones en botones con sentido propio (eventos, plan astuto...) */
  function partitions(t, arr) {
    const st = S();
    if (t === 'eventChoice') {
      const ev = st.pending && st.pending.ev; const out = [];
      const add = (label, f, cls) => { const c = arr.filter(f); if (c.length) out.push({ label, cands: c, cls }); };
      add('Pasar (no hacer nada)', (a) => a.skip);
      add('Cancelar el evento (cede el Destino)', (a) => a.cancel);
      add(ev === 'Corps Assets' ? 'Pagar y robar cartas de apoyo' : ev === 'Field Promotion' ? 'Pagar y obtener un marcador de mando' : 'Pagar', (a) => a.buy, 'pri');
      add('Desplegar una reserva…', (a) => a.reserve, 'pri');
      add(ev === 'Dash' ? 'Elegir la unidad que corre…' : ev === 'Snap Shot' ? 'Elegir la unidad que dispara…' : 'Elegir unidad…', (a) => a.unit && a.order, 'pri');
      add(ev === 'Medic' ? 'Retirar un impacto a una unidad…' : ev === 'Hero' ? 'Nombrar un héroe…' : ev === 'Weapon Malfunction' ? 'Estropear el arma de una unidad enemiga…' : 'Elegir unidad…', (a) => a.unit && !a.order, 'pri');
      return out;
    }
    if (t === 'cunningMove') return [{ label: 'No mover ningún cubo', cands: arr.filter((a) => a.skip) }, { label: 'Mover un cubo a otra fila…', cands: arr.filter((a) => !a.skip), cls: 'pri' }].filter((x) => x.cands.length);
    if (t === 'elusiveMove') return [{ label: 'Quedarse donde está', cands: arr.filter((a) => a.to == null) }, { label: 'Moverse…', cands: arr.filter((a) => a.to != null), cls: 'pri' }].filter((x) => x.cands.length);
    if (t === 'reinfElect') return [{ label: 'Recibir los refuerzos ahora', cands: arr.filter((a) => a.take), cls: 'pri' }, { label: 'No recibirlos todavía', cands: arr.filter((a) => !a.take) }].filter((x) => x.cands.length);
    return null;
  }
  function groupButton(t, arr) {
    const parts = partitions(t, arr);
    if (parts) return parts.map((p) => h('button', { class: p.cls || '', 'data-t': t, onclick: () => startWizard(p.cands, p.label.replace(/…$/, '')) }, p.label));
    const n = arr.length;
    const sub = new Set(arr.map((a) => JSON.stringify(a.unit || a.units || a.card || a.row || a.sr || a.hex || a.to || a.target || a.choice))).size;
    const label = (t === 'splitForce' ? 'Abrir el asistente de división' : t === 'chooseAxis' ? 'Elegir el eje de avance' : (FFN.ACTION[t] || t) + (n > 1 ? ` (${t === 'giveOrder' ? sub : n > 99 ? '…' : sub > 1 ? sub : n})` : ''));
    return h('button', { class: t === 'giveOrder' || t === 'splitForce' || t === 'chooseAxis' ? 'pri' : '', 'data-t': t, title: FFN.ACTION_HELP[t] || '', onclick: () => {
      if (arr.length === 1 && !FFN.PRIMARY[t]) return finishWizard(arr[0]);
      startWizard(arr, FFN.ACTION[t] || t);
    } }, label);
  }
  function unitStatusText(u) {
    const d = UNITS[u.key]; if (!d) return '';
    const parts = [FFN.KIND[d.kind] || d.kind];
    if (u.hex) parts.push(u.hex);
    if (u.activated) parts.push(u.done ? 'terminada' : 'activada' + (u.mp ? ' · PM ' + u.mp : ''));
    if (u.hit) parts.push('⚠ ' + FFN.hitName(u.hit, d.kind === 'veh'));
    if (u.spent) parts.push('agotada');
    return parts.join(' · ');
  }

  // ---------------------------------------------------------------- paneles
  function showTab(t, soft) {
    ui.tab = t; $$('#tabs button[data-tab]').forEach((b) => { b.classList.toggle('on', b.dataset.tab === t); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', b.dataset.tab === t ? 'true' : 'false'); });
    ['game', 'unit', 'log'].forEach((k) => { $('#tab-' + k).hidden = k !== t; });
    if (t === 'log') { const l = $('#tab-log'); l.scrollTop = l.scrollHeight; }
    if (!soft) renderPanel();
  }
  function renderPanel() {
    if (!G.cfg) return;
    const t = ui.tab;
    if (t === 'game') renderGameTab(); else if (t === 'unit') renderUnitTab(); else renderLogTab();
  }
  function renderGameTab() {
    const st = S(), V = pubView(), root = $('#tab-game'); const keepScroll = root.scrollTop; root.replaceChildren();
    const sc = C.loadScenario(st.scenario), side = toAct();
    // turno
    root.append(h('div.card', h('div.row', h('div', h('div.muted', { style: { fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '.06em' } }, 'Turno'), h('div.big', st.turn)),
      h('div', { style: { textAlign: 'right' } }, h('div', sc.title), h('div.muted', { style: { fontSize: '0.7812rem' } }, sc.location + ' · ' + sc.date))),
      h('dl.kv', { style: { marginTop: '8px' } },
        h('dt', 'Muerte súbita'), h('dd', 'a partir del turno ' + st.suddenDeath),
        h('dt', 'Fase'), h('dd', st.phase === 'placement' ? 'Despliegue' : st.phase === 'over' ? 'Terminada' : st.order ? `Orden ${FFN.ORDER[st.order.name] || st.order.name} (${st.order.stage === 'prep' ? 'preparación' : 'ejecución'})` : st.pending ? 'Reacción' : 'Entre órdenes'),
        h('dt', 'Francotirador'), h('dd', FFN.SIDE[st.sniper]), h('dt', 'Apoyo aéreo'), h('dd', FFN.SIDE[st.air]), h('dt', 'Destino'), h('dd', FFN.SIDE[st.fate]),
        h('dt', 'Mando (radio)'), h('dd', `EE. UU. ${st.cmdRadius.US} · Alemania ${st.cmdRadius.GE}`))));
    // iniciativa
    const pos = ((st.init + 20) / 40) * 100;
    const holder = C.initiativeHolder(st);
    root.append(h('div.card', h('h3', 'Iniciativa', h('small', st.init === 0 ? 'Casilla 0: decide el Destino (' + FFN.SIDE[st.fate] + ')' : `${FFN.SIDE[holder]} ${Math.abs(st.init)}`)),
      h('div.track', h('div.mid'), h('div.pawn', { style: { left: pos + '%' } })), h('div.track-l', h('span', 'Alemania 20'), h('span', '0'), h('span', 'EE. UU. 20'))));
    // matriz
    const L = side && isHuman(side) ? legal() : []; const rowsAv = new Set(L.filter((a) => a.type === 'giveOrder').map((a) => a.row));
    const tb = h('table.mx', h('thead', h('tr', h('th', ''), h('th', 'EE. UU.'), h('th', 'Alemania'), h('th', 'Cubos'))));
    const tbody = h('tbody');
    for (let k = 10; k >= 1; k--) {
      const cubes = st.matrix[k] || 0;
      const tr = h('tr', { class: (rowsAv.has(k) ? 'av ' : '') + (cubes ? '' : 'empty'), onclick: rowsAv.has(k) ? () => { const c = legal().filter((a) => a.type === 'giveOrder'); ui.wiz = { title: 'Dar orden', cands: c, step: null }; orderDialog(c, k); } : null },
        h('td.n', k), h('td', FFN.ORDER[TB.ORDER_MATRIX.US[k]]), h('td', FFN.ORDER[TB.ORDER_MATRIX.GE[k]]), h('td', Array.from({ length: cubes }, () => h('span.cube'))));
      tbody.append(tr);
    }
    tb.append(tbody);
    root.append(h('div.card', h('h3', 'Matriz de órdenes', h('small', 'cubos usados: ' + st.used)), h('details', { open: (!matchMedia('(max-width:900px)').matches || rowsAv.size || ui.mxOpen) ? '' : null, ontoggle: (e) => { ui.mxOpen = e.target.open; } }, h('summary', 'Mostrar / ocultar la matriz'), tb), h('p.muted', { style: { fontSize: '0.75rem', margin: '6px 0 0' } }, 'Una orden se puede elegir en su fila o en cualquiera inferior. Su coste es el número de fila.')));
    // PV / objetivos
    const objs = C.objectives(st); const ctl = { US: 0, GE: 0, none: 0 };
    objs.forEach((l) => { const s = st.control && st.control[l]; ctl[s || 'none']++; });
    const vpCard = h('div.card', h('h3', 'Victoria', h('small', st.vpOn ? 'Puntos de victoria' : 'Objetivos')));
    if (st.vpOn) {
      const v = Math.max(-60, Math.min(60, st.vp)); vpCard.append(h('div.row', h('b', { style: { color: 'var(--ge)' } }, 'Alemania'), h('span.big', (st.vp > 0 ? '+' : '') + st.vp), h('b', { style: { color: 'var(--us)' } }, 'EE. UU.')), h('div.vpbar', h('i', { style: { left: ((v + 60) / 120) * 100 + '%' } })));
    }
    if (objs.length) vpCard.append(h('div.row', h('span', h('span.dot.us'), ' EE. UU. ', h('b', ctl.US)), h('span', h('span.dot'), ' Sin dueño ', h('b', ctl.none)), h('span', h('span.dot.ge'), ' Alemania ', h('b', ctl.GE))));
    vpCard.append(h('div.muted', { style: { fontSize: '0.75rem', marginTop: '6px' } }, sc.victory && sc.victory.text ? truncate(sc.victory.text, 300) : ''));
    root.append(vpCard);
    // mano
    const me = viewSide(); const opp = C.other(me);
    const hand = V.hands[me] || [];
    root.append(h('div.card', h('h3', 'Cartas de apoyo de ' + FFN.SIDE[me], h('small', `mazo ${st.decks[me].length} · descartes ${st.discards[me].length}`)),
      hand.length ? h('div.hand', hand.map((c) => h('img', { src: 'img/US29_card' + String(c).padStart(2, '0') + '.jpg', title: FFN.cardType(c) + ' — doble pulsación para ampliar', alt: FFN.cardType(c), onclick: tap2(() => cardPreview(c), () => zoomImage('img/US29_card' + String(c).padStart(2, '0') + '.jpg', FFN.cardType(c))) }))) : h('div.muted', 'Sin cartas en la mano.'),
      h('div.muted', { style: { marginTop: '8px', fontSize: '0.7812rem' } }, `${FFN.SIDE[opp]}: ${(st.hands[opp] || []).length} carta(s) en mano`)));
    // fuerzas
    const cnt = (s) => { const r = { map: 0, wait: 0, dead: 0 }; for (const u of Object.values(st.units)) { if (u.side !== s) continue; if (u.loc === 'map') r.map++; else if (u.loc === 'dead') r.dead++; else if (['pending', 'future', 'aside', 'off'].includes(u.loc)) r.wait++; } return r; };
    const fc = h('div.forces', h('span.h', 'Fuerzas'), h('span.h', 'Mapa'), h('span.h', 'Espera'), h('span.h', 'Bajas'));
    for (const s of ['US', 'GE']) { const c = cnt(s); fc.append(h('b', { style: { color: s === 'US' ? 'var(--us)' : 'var(--ge)' } }, FFN.SIDE[s]), h('span', c.map), h('span', c.wait), h('span', c.dead)); }
    root.append(h('div.card', h('h3', 'Unidades'), fc));
    root.scrollTop = keepScroll;
  }
  const truncate = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  function cardPreview(c) {
    const L = ui.legalKey ? legal() : []; const plays = L.filter((a) => a.card === c);
    const a = ASSETS[c];
    modal({ title: FFN.cardType(c), body: h('div', { style: { textAlign: 'center' } }, h('img', { src: 'img/US29_card' + String(c).padStart(2, '0') + '.jpg', style: { maxHeight: '55vh', borderRadius: '10px', cursor: 'zoom-in' }, title: 'Doble pulsación para ampliar', ondblclick: () => zoomImage('img/US29_card' + String(c).padStart(2, '0') + '.jpg', FFN.cardType(c)) }),
      h('p.muted', a ? (a.kind === 'order' ? 'Carta de orden: se juega con la orden de Apoyo.' : 'Carta de reacción: se juega como respuesta.') : '')),
      buttons: [plays.length ? { label: 'Jugar esta carta', cls: 'pri', onclick: () => setTimeout(() => startWizard(plays, FFN.cardType(c)), 0) } : null, { label: 'Cerrar' }].filter(Boolean) });
  }
  function renderUnitTab() {
    const st = S(), V = pubView(), root = $('#tab-unit'); root.replaceChildren();
    const hex = ui.focusHex || (ui.sel && V.units[ui.sel] && V.units[ui.sel].hex);
    const u = ui.sel && V.units[ui.sel];
    if (u && u.key) {
      const d = UNITS[u.key], f = u.activated ? d.back : d.front;
      const card = h('div.card', h('h3', FFN.unitName(u), h('small', FFN.SIDE[u.side])), h('div.ucard', img(FFN.unitFile(u.key, 'front')), img(FFN.unitFile(u.key, 'back'))));
      const dl = h('dl.kv', { style: { marginTop: '8px' } }, h('dt', 'Tipo'), h('dd', FFN.KIND[d.kind]), h('dt', 'Posición'), h('dd', u.hex || (u.loc === 'dead' ? 'eliminada' : u.loc)));
      if (u.facing != null && C.isLong(u)) dl.append(h('dt', 'Orientación'), h('dd', FFN.DIR_ARROW[u.facing] + ' ' + FFN.DIRS[u.facing]));
      dl.append(h('dt', 'Estado'), h('dd', u.activated ? (u.done ? 'activada · terminada' : 'activada (cara trasera)') : 'sin activar (cara delantera)'));
      if (u.activated) dl.append(h('dt', 'Mov. restante'), h('dd', String(u.mp)));
      dl.append(h('dt', 'Movimiento'), h('dd', `${d.back.speed} PM (${({ leg: 'a pie', track: 'orugas', wheel: 'ruedas' })[d.back.mode] || d.back.mode})`));
      if (u.hit) dl.append(h('dt', 'Impacto'), h('dd', h('span.badge.bad', FFN.hitName(u.hit, d.kind === 'veh'))));
      const flags = []; if (u.spent) flags.push('Agotada'); if (u.column) flags.push('En columna'); if (u.insideCrater) flags.push('En un cráter'); if (u.hidden) flags.push('Oculta');
      if (flags.length) dl.append(h('dt', 'Otros'), h('dd', flags.map((x) => h('span.badge.warn', x))));
      card.append(dl); root.append(card);
    } else if (ui.sel) root.append(h('div.card', 'Unidad ' + ui.sel + (st.units[ui.sel] ? ' (' + (st.units[ui.sel].loc === 'pending' ? 'pendiente de desplegar' : st.units[ui.sel].loc) + ')' : '')));
    if (hex && board.map.hexes[hex]) {
      const t = board.map.hexes[hex].terrain; const card = h('div.card', h('h3', 'Hex ' + hex, h('small', t ? FFN.TERRAIN[t.type] || t.type : '')));
      const dl = h('dl.kv');
      if (t) { dl.append(h('dt', 'Nivel'), h('dd', t.level), h('dt', 'Carretera'), h('dd', t.road ? 'Sí' : 'No'), h('dt', 'Cráteres'), h('dd', t.craters ? 'Sí' : 'No')); if (t.objective) dl.append(h('dt', 'Objetivo'), h('dd', '★ ' + (V.control && V.control[hex] ? 'controlado por ' + FFN.SIDE[V.control[hex]] : 'sin controlar'))); }
      const edges = board.map.neighbors(hex).filter((n) => n.edgeType).map((n) => `${FFN.DIRS[n.dir]}: ${FFN.EDGE[n.edgeType] || n.edgeType}`);
      if (edges.length) dl.append(h('dt', 'Aristas'), h('dd', edges.join(' · ')));
      card.append(dl);
      const us = Object.values(V.units).filter((x) => x.loc === 'map' && x.hex === hex), mks = Object.values(V.markers).filter((x) => x.hex === hex && x.loc !== 'available');
      if (us.length) card.append(h('div.ulist', { style: { marginTop: '8px' } }, us.map((x) => h('button', { onclick: () => { ui.sel = x.id; refresh(); } }, x.key ? img(FFN.unitFile(x.key, x.activated ? 'back' : 'front')) : null, h('span', FFN.unitName(x), x.hit ? ' ⚠ ' + FFN.hitName(x.hit, UNITS[x.key] && UNITS[x.key].kind === 'veh') : '')))));
      if (mks.length) card.append(h('div', { style: { marginTop: '6px' } }, mks.map((m) => h('span.badge', (FFN.MARKER[m.type] || m.type) + (m.type === 'smoke' ? ' ' + m.strength : '')))));
      root.append(card);
    }
    if (!root.children.length) root.append(h('div.card.muted', 'Pulsa una ficha o un hexágono del mapa para ver sus detalles.'));
  }
  function renderLogTab() {
    const root = $('#tab-log'); const atBottom = root.scrollHeight - root.scrollTop - root.clientHeight < 60;
    root.replaceChildren();
    G.log.forEach((l) => root.append(h('div.logline', { class: [sideCls(l.side), l.cls].filter(Boolean).join(' ') }, l.t)));
    if (atBottom || true) root.scrollTop = root.scrollHeight;
  }

  // ---------------------------------------------------------------- diálogos de tiradas y fin
  function showRolls(events, st, offerSide) {
    const items = events.filter((e) => FFN.ROLL_EVENTS.has(e.e));
    const body = h('div.dicewrap');
    for (const e of items) {
      const f = FFN.fmtEvent(e, st);
      let dice = Array.isArray(e.dice) ? e.dice : Array.isArray(e.roll) ? e.roll : typeof e.roll === 'number' ? [e.roll] : null;
      const hitc = ['hit', 'eliminated'].includes(e.e) || e.hit === true || e.miss === false;
      body.append(h('div.roll', { class: hitc ? 'hit' : '' }, dice ? h('div.dice', dice.map((d) => h('div.die', d)), dice.length > 1 ? h('div.die.sum', dice.reduce((a, b) => a + b, 0)) : null) : h('div.dice', h('div.die', { style: { opacity: .5 } }, '·')), h('div.t', f.t)));
    }
    const rrAll = humanSides().flatMap((sd) => offLegal(sd)).filter((a) => a.type === 'fateReroll');
    const rr = rrAll.find((a) => a.group == null), rrOther = rrAll.filter((a) => a.group != null);
    modal({ title: 'Resultado de las tiradas', body, buttons: [{ label: 'Continuar', cls: 'pri' }, rr ? { label: 'Repetir la última con el Destino', title: FFN.ACTION_HELP.fateReroll, onclick: () => doAction(rr) } : null,
      rrOther.length ? { label: 'Repetir otra tirada…', title: 'Repetir una tirada anterior de la misma acción [9.1]', onclick: () => pickReroll(rrOther) } : null].filter(Boolean), onclose: () => {} });
  }
  /** 9.1: elegir qué tirada anterior de la acción se repite con el Destino */
  function pickReroll(list) {
    const d = modal({ title: 'Repetir con el Destino', body: h('div.choices', list.map((a) => h('button', { onclick: () => { d.close(true); doAction(a); } }, `${FFN.valueLabel('group', a.group)}: ${FFN.valueLabel('of', a.of)}`))), buttons: [{ label: 'Cancelar' }], onclose: () => {} });
  }
  function showGameOver() {
    const st = S(); const r = st.result || {};
    const w = r.winner; const sc = C.loadScenario(st.scenario);
    modal({ title: 'Fin de la partida', dismiss: true, body: h('div', { style: { textAlign: 'center', padding: '10px 0' } },
      h('div.muted', 'Escenario ' + st.scenario + ' · ' + sc.title), h('div.big', { style: { margin: '10px 0', color: w === 'US' ? 'var(--us)' : w === 'GE' ? 'var(--ge)' : 'var(--text)' } }, w ? 'Victoria: ' + FFN.SIDE[w] : 'Empate'),
      h('p', FFN.reasonEs ? FFN.reasonEs(r.reason) : (r.reason || '')), r.vp != null ? h('p.muted', 'Puntos de victoria: ' + r.vp + ' · Turno ' + (r.turn || st.turn)) : null),
      buttons: [{ label: 'Ver el tablero' }, { label: 'Nueva partida', cls: 'pri', onclick: () => showMenu() }] });
  }

  // ---------------------------------------------------------------- menú
  // ---------------------------------------------------------------- partida en línea (WebRTC directo, sin servidor de partida)
  const stHash = (st) => { const s = JSON.stringify([st.turn, st.rngState, st.vp, st.init, st.phase, st.stats && st.stats.actions]); let x = 2166136261; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); return x >>> 0; };
  function netSend(a, idx, st) { if (G.net && !G.netLost) G.net.conn.send({ t: 'act', i: idx, a, h: stHash(st) }); }
  function netStart(conn, cfg) {
    G.net = { conn }; G.netLost = false;
    newGame(cfg);
    conn.onclose = () => { G.netLost = true; toast('Se ha perdido la conexión con el rival.', 'err', 8000); refresh(); };
    const onMsg = (m) => {
      if (m.t === 'act') {
        if (m.i !== G.idx + 1) { toast('Partida desincronizada (jugada ' + m.i + ', esperada ' + (G.idx + 1) + '). Guarda y reinicia la conexión.', 'err', 9000); return; }
        const ok = doAction(m.a, { fromAI: true, fromNet: true });
        if (ok === false) toast('El rival ha enviado una jugada no válida.', 'err', 8000);
        else if (m.h != null && stHash(S()) !== m.h) toast('Aviso: los dos dispositivos ya no coinciden (desincronizado).', 'err', 9000);
      } else if (m.t === 'bye') { G.netLost = true; toast('El rival ha salido de la partida.', 'err', 6000); refresh(); }
    };
    conn.onmessage = onMsg; const q = conn.queue.splice(0); q.forEach(onMsg);
  }
  function netDialog() {
    if (global.FF_NO_NET) return toast('La partida en línea no está disponible en la versión publicada. Usa el paquete descargable (ff29-offline.zip).', 'err', 7000);
    if (!global.FFNet || !global.FFNet.supported()) return toast('Este navegador no admite conexiones directas (WebRTC).', 'err');
    const ms = menuState; const body = h('div'); let md = null;
    const ta = (ph, ro) => h('textarea', { placeholder: ph || '', readonly: ro ? '' : null, rows: 5, style: { width: '100%', background: 'var(--panel2)', color: 'var(--text)', border: '1px solid var(--line)', borderRadius: '8px', padding: '8px', fontSize: '0.75rem', wordBreak: 'break-all' } });
    const copyBtn = (t) => h('button', { onclick: async () => { try { await navigator.clipboard.writeText(t.value); toast('Código copiado.'); } catch (e) { t.select(); toast('Selecciona y copia el código.'); } } }, 'Copiar');
    const shareBtn = (t) => (navigator.share ? h('button', { onclick: () => navigator.share({ text: t.value }).catch(() => {}) }, 'Compartir') : null);
    const err = (e) => toast(e && e.message ? e.message : String(e), 'err', 7000);
    function home() {
      body.replaceChildren(h('p', 'Juega contra otra persona en otro dispositivo, en tiempo real y sin servidor de partida. Hay que intercambiar un código una sola vez (por mensaje, correo, etc.) y después ambos deben tener la app abierta.'),
        h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
          h('button.pri', { onclick: hostFlow }, `Crear partida (escenario ${ms.scenario}, tú: ${ms.side === 'US' ? 'EE. UU.' : 'Alemania'})`),
          h('button', { onclick: joinFlow }, 'Unirme con un código')),
        h('p.muted', { style: { fontSize: '0.75rem' } }, 'Se elige el escenario y el bando en el menú antes de crear. Usa un servidor STUN público sólo para descubrir la dirección (en la misma red wifi funciona también sin internet). Las dos copias de la partida se calculan igual en cada dispositivo: el rival podría, técnicamente, ver tus cartas y unidades ocultas; jugad entre amigos.'));
    }
    async function hostFlow() {
      body.replaceChildren(h('p', 'Generando el código…'));
      try {
        const seed = ms.seed.trim() ? (/^\d+$/.test(ms.seed.trim()) ? +ms.seed.trim() : hashStr(ms.seed.trim())) : 1 + Math.floor(Math.random() * 2 ** 31);
        const cfg = { scenario: ms.scenario, mode: 'net', side: ms.side, level: 'medium', seed, axis: ms.axis, events: !!ms.events };
        const H = await global.FFNet.host(cfg);
        const t1 = ta('', true); t1.value = H.code; const t2 = ta('Pega aquí el código de respuesta que te devuelva el otro jugador');
        const st = h('p.muted', '');
        H.conn.onopen = () => { netStart(H.conn, cfg); };
        body.replaceChildren(h('b', '1. Envía este código al otro jugador'), t1, h('div', { style: { display: 'flex', gap: '6px', margin: '6px 0' } }, copyBtn(t1), shareBtn(t1)),
          h('b', '2. Pega aquí su código de respuesta'), t2,
          h('div', { style: { display: 'flex', gap: '6px', marginTop: '6px', alignItems: 'center' } }, h('button.pri', { onclick: async () => { try { st.textContent = 'Conectando…'; await H.accept(t2.value); } catch (e) { st.textContent = ''; err(e); } } }, 'Conectar'), st));
      } catch (e) { err(e); home(); }
    }
    function joinFlow() {
      const t1 = ta('Pega aquí el código que te ha enviado el anfitrión'), st = h('p.muted', '');
      body.replaceChildren(h('b', '1. Pega el código del anfitrión'), t1, h('div', { style: { margin: '6px 0' } }, h('button.pri', { onclick: async () => {
        try {
          st.textContent = 'Generando respuesta…'; const J = await global.FFNet.join(t1.value); const info = J.info || {};
          const cfg = Object.assign({}, info, { mode: 'net', side: info.side === 'US' ? 'GE' : 'US' });
          J.conn.onopen = () => { netStart(J.conn, cfg); };
          const t2 = ta('', true); t2.value = J.code;
          body.replaceChildren(h('b', '2. Devuelve este código al anfitrión'), t2, h('div', { style: { display: 'flex', gap: '6px', margin: '6px 0' } }, copyBtn(t2), shareBtn(t2)),
            h('p.muted', `Cuando él lo pegue y pulse «Conectar», la partida empezará sola (escenario ${cfg.scenario}, tú juegas con ${cfg.side === 'US' ? 'EE. UU.' : 'Alemania'}).`));
        } catch (e) { st.textContent = ''; err(e); }
      } }, 'Generar respuesta'), st));
    }
    home(); md = modal({ title: '🌐 Partida en línea (conexión directa)', body, buttons: [{ label: 'Cerrar' }], wide: true });
  }
  const menuState = { scenario: 0, side: 'US', mode: 'ai', level: 'medium', seed: '', axis: 'A1', events: false };
  function showMenu() {
    closeAllModals(); clearTimeout(G.aiTimer);
    const m = $('#menu'); m.className = 'menu-wrap on'; renderMenu(); 
  }
  function renderMenu() {
    const m = $('#menu'); m.replaceChildren();
    const ms = menuState; const sc = C.loadScenario(ms.scenario);
    const seg = (key, opts) => h('div.seg', opts.map(([v, l, cls]) => h('button', { class: (ms[key] === v ? 'on ' : '') + (cls || ''), onclick: () => { ms[key] = v; renderMenu(); } }, l)));
    const grid = h('div.scgrid', Array.from({ length: 14 }, (_, i) => { const s = C.loadScenario(i); return h('button.sc', { class: ms.scenario === i ? 'on' : '', onclick: () => { ms.scenario = i; renderMenu(); } }, h('span.n', i), h('span.tt', s.title), h('span.d', s.date)); }));
    const last = slotInfo('auto');
    const saves = SLOTS.map((k) => [k, slotInfo(k)]).filter(([, p]) => p);
    const modeName = { ai: 'Humano vs IA', hot: 'Dos jugadores', spec: 'IA vs IA', net: 'En línea' }, lvlName = { easy: 'fácil', medium: 'media', hard: 'difícil' };
    const savedBox = saves.length ? h('div.opt', h('h3', 'Partidas guardadas'), h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(250px,1fr))', gap: '10px' } },
      saves.map(([k, p]) => { const scn = C.loadScenario(p.summary.scenario); return h('div.card', { style: { padding: '10px' } },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '6px' } }, h('b', k === 'auto' ? 'Autoguardado' : 'Ranura ' + k), h('span.muted', { style: { fontSize: '0.75rem' } }, new Date(p.savedAt).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }))),
        h('div', { style: { margin: '4px 0' } }, `${p.summary.scenario}. ${scn.title}`),
        h('div.muted', { style: { fontSize: '0.7812rem' } }, `Turno ${p.summary.turn}${p.summary.phase === 'over' ? ' · terminada' : ''} · ${modeName[p.cfg.mode] || p.cfg.mode}${p.cfg.mode === 'ai' ? ' (' + (p.cfg.side === 'US' ? 'EE. UU.' : 'Alemania') + ', IA ' + (lvlName[p.cfg.level] || p.cfg.level) + ')' : ''}`),
        h('div', { style: { display: 'flex', gap: '6px', marginTop: '8px' } },
          h('button.pri', { onclick: () => { try { loadPayload(p); } catch (e) { toast(e.message, 'err'); } } }, p.summary.phase === 'over' ? 'Ver' : 'Continuar'),
          k !== 'auto' ? h('button.ghost', { title: 'Borrar esta partida guardada', onclick: () => { store.del('ff29.slot.' + k); renderMenu(); } }, '🗑') : null)); }))) : null;
    const side = ms.mode === 'hot' || ms.mode === 'spec' ? null : h('div.opt', h('h3', 'Tu bando'), seg('side', [['US', 'EE. UU.', 'us'], ['GE', 'Alemania', 'ge']]));
    const lvl = ms.mode === 'ai' || ms.mode === 'spec' ? h('div.opt', h('h3', 'Dificultad de la IA'), seg('level', [['easy', 'Fácil'], ['medium', 'Media'], ['hard', 'Difícil']])) : null;
    const forces = [...new Set((sc.forces || []).map((f) => f.side))];
    m.append(h('div.menu',
      h('div.hero', h('div', h('h1', 'Fighting ', h('em', 'Formations')), h('div.sub', 'Edición digital · 29.ª División de Infantería, Normandía 1944. Elige escenario, bando y modo de juego.'), h('button.pri', { class: 'learn', style: { marginTop: '10px' }, onclick: () => global.FFTutorial.open() }, '🎓 ¿Primera vez? Aprende a jugar'))),
      savedBox,
      h('div.cols',
        h('div', h('div.opt', h('h3', 'Escenario'), grid, h('select.scsel', { 'aria-label': 'Escenario', onchange: (e) => { ms.scenario = +e.target.value; renderMenu(); } }, Array.from({ length: 14 }, (_, i) => { const s2 = C.loadScenario(i); return h('option', { value: i, selected: ms.scenario === i ? '' : null }, `${i}. ${s2.title} — ${s2.date}`); })))),
        h('div',
          h('div.card.scinfo', h('h2', `${ms.scenario}. ${sc.title}`), h('div.muted', `${sc.location} · ${sc.date}`),
            h('dl.kv', { style: { marginTop: '8px' } }, h('dt', 'Mapa'), h('dd', String(sc.map ?? (sc.maps || []).join(', '))), h('dt', 'Turno inicial'), h('dd', `${sc.turn} (muerte súbita ${sc.suddenDeath})`), h('dt', 'Francotirador'), h('dd', FFN.SIDE[sc.sniper]), h('dt', 'Apoyo aéreo'), h('dd', FFN.SIDE[sc.airSupport])),
            h('div.vic', (sc.victory && sc.victory.text) || '')),
          h('div.opt', h('h3', 'Modo de juego'), seg('mode', [['ai', 'Humano vs IA'], ['hot', 'Dos jugadores (mismo dispositivo)'], ['spec', 'IA vs IA (espectador)']])),
          side, lvl,
          ms.scenario === 13 ? h('div.opt', h('h3', 'Esquina de entrada de EE. UU.'), seg('axis', [['A1', 'A1'], ['R1', 'R1'], ['R24', 'R24'], ['A25', 'A25'], ['ask', 'Elegir en la partida']])) : null,
          h('div.opt', h('h3', 'Eventos opcionales'), seg('events', [[false, 'Desactivados'], [true, 'Activados (Playbook 50)']])),
          h('div.opt', h('h3', 'Semilla de dados (opcional)'), h('input', { type: 'text', value: ms.seed, placeholder: 'aleatoria', oninput: (e) => { ms.seed = e.target.value; }, style: { background: 'var(--panel2)', color: 'var(--text)', border: '1px solid var(--line)', borderRadius: '8px', padding: '8px 10px', width: '100%' } })),
          h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
            h('button.pri', { style: { flex: 1, minWidth: '180px', fontSize: '1rem', padding: '12px' }, onclick: startFromMenu }, '▶ Empezar partida'),
            h('button', { onclick: netDialog }, '🌐 Partida en línea'),
            h('button', { onclick: () => global.FFRules.open() }, '📖 Reglas'),
            h('button', { onclick: () => global.FFTutorial.open() }, '🎓 Aprender a jugar'),
            last ? h('button', { onclick: () => { try { loadPayload(last); } catch (e) { toast(e.message, 'err'); } } }, 'Continuar (esc. ' + last.summary.scenario + ', turno ' + last.summary.turn + ')') : null,
            h('button', { onclick: () => { const f = h('input', { type: 'file', accept: '.json,application/json', onchange: async () => { try { loadPayload(JSON.parse(await f.files[0].text())); } catch (e) { toast('Importación fallida: ' + e.message, 'err'); } } }); f.click(); } }, 'Importar partida'))))));
    const sideTxt = ms.mode === 'hot' || ms.mode === 'spec' ? '' : ' · ' + (ms.side === 'US' ? 'EE. UU.' : 'Alemania');
    m.append(h('div.cta', h('div.sum', h('b', `Esc. ${ms.scenario}`), h('span', ` ${sc.title}`), h('small', `${modeName[ms.mode] || ms.mode}${sideTxt}${ms.mode === 'ai' || ms.mode === 'spec' ? ' · IA ' + (lvlName[ms.level] || ms.level) : ''}`)), h('button.pri', { onclick: startFromMenu }, '▶ Empezar partida')));
    if (G.cfg && !$('#app').hidden) m.firstChild.prepend(h('div', { style: { marginBottom: '10px' } }, h('button', { onclick: () => $('#menu').classList.remove('on') }, '← Volver a la partida en curso')));
  }
  function startFromMenu() {
    const ms = menuState; const seed = ms.seed.trim() ? (/^\d+$/.test(ms.seed.trim()) ? +ms.seed.trim() : hashStr(ms.seed.trim())) : 1 + Math.floor(Math.random() * 2 ** 31);
    newGame({ scenario: ms.scenario, mode: ms.mode, side: ms.side, level: ms.level, seed, axis: ms.axis, events: !!ms.events });
  }
  const hashStr = (s) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return x >>> 0; };

  // ---------------------------------------------------------------- arranque
  function openMore() {
    const objDlg = () => { const st = S(), sc = C.loadScenario(st.scenario), objs = C.objectives(st); const ctl = { US: 0, GE: 0, none: 0 }; objs.forEach((l) => { ctl[(st.control && st.control[l]) || 'none']++; });
      modal({ title: sc.title, body: h('div', h('div.muted', sc.location + ' · ' + sc.date), h('dl.kv', { style: { marginTop: '8px' } }, h('dt', 'Turno'), h('dd', String(st.turn)), h('dt', 'Muerte súbita'), h('dd', 'a partir del turno ' + st.suddenDeath), h('dt', 'Objetivos'), h('dd', `EE. UU. ${ctl.US} · sin dueño ${ctl.none} · Alemania ${ctl.GE}`)), h('p', (sc.victory && sc.victory.text) || '')), buttons: [{ label: 'Cerrar', cls: 'pri' }] }); };
    const rows = [['b-obj', '🎯', 'Objetivos del escenario'], ['b-los', '👁', 'Comprobar línea de visión (LOS)'], ['b-faq', '❓', 'FAQ de la acción en curso'], ['b-rules', '📖', 'Consultar las reglas'], ['b-tut', '🎓', 'Tutoriales'], ['b-save', '💾', 'Guardar / cargar partida'], ['b-set', '⚙', 'Ajustes'], ['b-menu', '☰', 'Menú principal']];
    let m; const close = () => { const sc = $$('.scrim', $('#modal-root')).pop(); sc && sc.click(); };
    const body = h('div.choices', rows.map(([id, ic, t]) => h('button', { onclick: () => { close(); setTimeout(() => (id === 'b-obj' ? objDlg() : id === 'b-los' ? toggleLosTool() : $('#' + id).click()), 60); } }, h('span', { style: { width: '26px', textAlign: 'center' } }, ic), t)));
    modal({ title: 'Más opciones', body, buttons: [{ label: 'Cerrar', cls: 'ghost' }] });
  }
  function init() {
    $('#b-undo').onclick = undo; if ($('#b-undopt')) $('#b-undopt').onclick = undoToLuck; $('#b-redo').onclick = redo; $('#b-replay').onclick = replayRival; $('#b-more').onclick = openMore; $('#z-layers').onclick = () => $('#hud').classList.toggle('open'); $('#b-rules').onclick = () => global.FFRules.open(); $('#b-tut').onclick = () => global.FFTutorial.open(); $('#b-faq').onclick = () => { const o = G.cfg && S() && S().order, T = { Move: 'move', Assault: 'move', Advance: 'advance', Fire: 'fire', Rally: 'rally', Asset: 'playAsset', Support: 'playAsset', Sniper: 'sniperTarget' }; faqDialog(o && o.type && !o.name ? o.type : o && T[o.name] ? { type: T[o.name] } : { type: 'giveOrder' }); }; $('#b-save').onclick = saveDialog; $('#b-set').onclick = settingsDialog; $('#b-menu').onclick = showMenu;
    $('#z-hand').onclick = openHand; $('#z-in').onclick = () => board.zoom(1.35); $('#z-out').onclick = () => board.zoom(1 / 1.35); $('#z-fit').onclick = () => { const w = !!(board.fitIsWidth && board.fitIsWidth()); board.fit(w); };
    $('#z-grid').onclick = () => { prefs.grid = !prefs.grid; savePrefs(); applyPrefs(); };
    $('#z-trail').onclick = () => { prefs.trail = prefs.trail === false; savePrefs(); applyPrefs(); };
    $('#z-tok').onclick = () => { const on = !$('#z-tok').classList.contains('on'); $('#z-tok').classList.toggle('on', on); board.setHideTokens(on); };
    $('#z-lab').onclick = () => { prefs.labels = !prefs.labels; savePrefs(); applyPrefs(); };
    // hoja inferior (móvil vertical): 3 alturas — min (asomada), mid (media), full (completa)
    const SHEET = ['min', 'mid', 'full'];
    const sheetGet = () => document.body.dataset.sheet || 'min';
    const sheetSet = (st) => {
      if (st === true) st = 'min'; else if (st === false) st = 'mid';
      const pn = $('#panel'); document.body.dataset.sheet = st; pn.classList.toggle('min', st === 'min'); document.body.classList.toggle('sheetmin', st === 'min');
      const sz = $('#sheet-size'); if (sz) { sz.setAttribute('aria-label', st === 'full' ? 'Reducir el panel' : 'Ampliar el panel'); sz.textContent = st === 'full' ? '⌄' : '⌃'; }
      $('#prompt').classList.remove('open');
      setTimeout(() => board && board.resize(), 300);
      if (st !== 'min') { const tb = $('#tabs button.on'); if (tb) setTimeout(() => { const body = $('#tab-' + tb.dataset.tab); body && body.scrollTo && body.scrollTo(0, 0); }, 0); }
    };
    const mobileSheet = () => matchMedia('(max-width:900px) and (orientation:portrait)').matches;
    const sheetStep = (d) => sheetSet(SHEET[Math.max(0, Math.min(2, SHEET.indexOf(sheetGet()) + d))]);
    global.__sheetSet = sheetSet;
    $$('#tabs button[data-tab]').forEach((b) => (b.onclick = () => {
      if (!mobileSheet()) return showTab(b.dataset.tab);
      const st = sheetGet();
      if (st === 'min') { showTab(b.dataset.tab); sheetSet('mid'); } else if (b.classList.contains('on')) sheetSet('min'); else showTab(b.dataset.tab);
    }));
    $('#sheet-size').onclick = () => { const st = sheetGet(); sheetSet(st === 'full' ? 'mid' : 'full'); if (st === 'min') { /* de asomada a completa pasa por media */ } };
    { let y0 = null; const tb = $('#tabs');
      tb.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; }, { passive: true });
      tb.addEventListener('touchend', (e) => { if (y0 == null || !mobileSheet()) return; const dy = e.changedTouches[0].clientY - y0; y0 = null; if (dy < -24) sheetStep(1); else if (dy > 24) sheetStep(-1); }, { passive: true }); }
    $('#ls-top').onclick = () => document.body.classList.toggle('ls-top'); $('#ls-panel').onclick = () => document.body.classList.toggle('ls-panel');
    $('#prompt').addEventListener('click', (e) => { const p = $('#prompt'); if (!(window.matchMedia('(orientation:landscape) and (max-height:520px) and (pointer:coarse)').matches || (mobileSheet() && sheetGet() === 'full'))) return; if (e.target.closest('.msg')) p.classList.toggle('open'); else if (e.target.closest('button')) setTimeout(() => p.classList.remove('open'), 0); });
    $('#top').addEventListener('click', (e) => { if (e.target.closest('button')) setTimeout(() => document.body.classList.remove('ls-top'), 0); });
    $('#sheet-toggle').onclick = () => { sheetSet(sheetGet() === 'min' ? 'mid' : 'min'); };
    if (matchMedia('(max-width:900px)').matches) sheetSet('min');
    document.addEventListener('keydown', (e) => {
      if (/input|select|textarea/i.test(e.target.tagName)) return;
      if (e.key === 'Escape') { if (G.modalOpen) { const s = $$('.scrim', $('#modal-root')).pop(); s && s.click(); } else if (ui.wiz) cancelWizard(); else if (ui.sel) { ui.sel = null; refresh(); } }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
      else if (e.key === '+' || e.key === '=') board && board.zoom(1.25); else if (e.key === '-') board && board.zoom(0.8); else if (e.key.toLowerCase() === 'f' && !e.ctrlKey) board && board.fit();
    });
    // hooks de depuración / pruebas
    global.FFApp = { get board() { return board; }, G, ui, S, legal, luckPoint, undoToLuck, faq: faqDialog, doAction, newGame, startWizard, undo, redo, refresh, showMenu, menuState, toAct, prefs, loadPayload, savePayload, selectUnit: (id) => { ui.sel = id; refresh(); } };
    showMenu();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
