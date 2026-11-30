'use strict';
// Tablero: canvas con zoom/pan, fichas, marcadores y resaltados.
(function (global) {
  const R_HEX = 75.2;                 // radio del hex (vértice), paso horizontal = 130.2
  const HEXPOLY = [];
  for (let i = 0; i < 6; i++) { const a = (Math.PI / 180) * (60 * i - 90); HEXPOLY.push([R_HEX * Math.cos(a), R_HEX * Math.sin(a)]); }
  const SIDE_COL = { US: '#7fc45a', GE: '#aebccd' };
  const HL = {
    move: ['rgba(70,200,120,.36)', '#46c878'], target: ['rgba(235,70,60,.40)', '#ff5a4a'], deploy: ['rgba(90,150,255,.36)', '#5a9bff'],
    pick: ['rgba(255,196,50,.42)', '#ffc432'], info: ['rgba(255,255,255,.16)', '#ffffff'], zone: ['rgba(90,150,255,.04)', 'rgba(120,170,255,.35)'],
  };
  const MARKER_IMG = { wire: 'Terrain_Marker_Wire.png', roadblock: 'Terrain_Marker_Roadblock.png', mines: 'Terrain_Marker_Mines.png', pillbox: 'Terrain_Marker_Pillbox.png',
    bunker: 'Terrain_Marker_Bunker.png', entrenchments: 'Terrain_Marker_Entrenchments.png', wreck: 'Terrain_Marker_Wreck.png', commTrenchMarker: 'Comm_Trench.png', atDitch: 'Terrain_Marker_AT_Ditch.png' };
  const CMD_IMG = { US: { mission: 'US_Mission_Command_72px.png', tactical: 'US_Tactical_Command_NEW.png' }, GE: { mission: 'ge_missCom.png', tactical: 'ge_taccom.png' } };

  function create(canvas, handlers) {
    const ctx = canvas.getContext('2d');
    const imgs = {};
    let dirty = true, pulse = false, hideTok = false, anim = {}, animating = false;
    const cam = { x: 0, y: 0, k: 0.5 };
    let W = 0, H = 0, dpr = 1;
    let map = null, mapImg = null, geo = null, mapW = 1703, mapH = 2204, mapScale = 1;
    let model = null;
    let hitList = [];
    const pointers = new Map();
    let dragging = false, moved = false, startPt = null, pinch0 = null, camStart = null;
    let hoverHex = null;
    let fitK = 0.5;

    function I(name) {
      if (!name) return null;
      let im = imgs[name];
      if (im === undefined) {
        im = new Image(); imgs[name] = im; im.onload = () => { dirty = true; }; im.onerror = () => { imgs[name] = null; };
        im.src = 'img/' + name;
      }
      return im && im.complete && im.naturalWidth ? im : null;
    }
    const mapUrl = (n) => `maps/map${String(n).padStart(2, '0')}.jpg`;

    function setMap(n) {
      const eng = global.FFEngine.require('./core.js');
      map = eng.getMapN(n);
      const g = global.FFEngine.require('../data/maps/map' + String(n).padStart(2, '0') + '.json');
      mapW = g.width; mapH = g.height;
      mapImg = new Image(); mapImg.onload = () => { dirty = true; }; mapImg.src = mapUrl(n);
      // índice espacial simple
      geo = Object.values(map.hexes).map((h) => ({ label: h.label, x: h.x, y: h.y }));
      resize(); fit();
    }
    function resize() {
      dpr = Math.min(3, global.devicePixelRatio || 1);
      const r = canvas.getBoundingClientRect(); W = r.width; H = r.height;
      canvas.width = Math.max(1, Math.round(W * dpr)); canvas.height = Math.max(1, Math.round(H * dpr)); dirty = true;
    }
    let inset = 0, lastFit = null; // alto inferior tapado por el panel móvil
    let fitMode = { width: false, focus: null };
    function fit(whole) {
      if (!W || !H) return;
      const He = Math.max(80, H - inset), kAll = Math.min(W / mapW, He / mapH) * 0.98;
      if (fitMode.width && !whole && W / mapW * 0.98 > kAll * 1.05) { // móvil en horizontal: el mapa llena el ancho y se desplaza en vertical
        fitK = kAll; cam.k = W / mapW * 0.98; const fh = fitMode.focus && map && map.hexes[fitMode.focus]; const fy = fh ? fh.y : mapH / 2;
        cam.x = mapW / 2 - W / 2 / cam.k; cam.y = Math.max(-20, Math.min(mapH - He / cam.k + 20, fy - He / 2 / cam.k)); dirty = true; lastFit = { k: cam.k, x: cam.x, y: cam.y }; return;
      }
      fitK = kAll;
      cam.k = fitK; cam.x = mapW / 2 - W / 2 / cam.k; cam.y = mapH / 2 - He / 2 / cam.k; dirty = true; lastFit = { k: cam.k, x: cam.x, y: cam.y };
    }
    function zoomAt(sx, sy, f) {
      const wx = sx / cam.k + cam.x, wy = sy / cam.k + cam.y;
      cam.k = Math.max(fitK * 0.6, Math.min(3.2, cam.k * f));
      cam.x = wx - sx / cam.k; cam.y = wy - sy / cam.k; dirty = true;
    }
    let followId = 0;
    function centerOn(label, k) {
      const h = map && map.hexes[label]; if (!h) return;
      if (k) cam.k = Math.max(cam.k, k);
      cam.x = h.x - W / 2 / cam.k; cam.y = h.y - Math.max(80, H - inset) / 2 / cam.k; dirty = true; // centro de la zona visible (sin el panel)
    }
    /** Asegura que los hexes `labels` queden visibles y libres del panel flotante inferior (insetBottom px): sólo desplaza o aleja, nunca acerca. */
    function reveal(labels, insetBottom) {
      if (!map || !W || !H || !labels || !labels.length) return;
      const pts = labels.map((l) => map.hexes[l]).filter(Boolean); if (!pts.length) return;
      const M = 28, SR = 8, bot = Math.min(H * 0.7, insetBottom || 0) + 8; // margen y hueco de los botones de zoom a la derecha
      const x0 = Math.min(...pts.map((p) => p.x)) - R_HEX, x1 = Math.max(...pts.map((p) => p.x)) + R_HEX, y0 = Math.min(...pts.map((p) => p.y)) - R_HEX, y1 = Math.max(...pts.map((p) => p.y)) + R_HEX;
      const availW = W - M - SR, availH = H - bot - M;
      const sx0 = (x0 - cam.x) * cam.k, sx1 = (x1 - cam.x) * cam.k, sy0 = (y0 - cam.y) * cam.k, sy1 = (y1 - cam.y) * cam.k;
      if (sx0 >= M * 0.5 && sx1 <= W - SR && sy0 >= M * 0.5 && sy1 <= H - bot) return;
      if (lastFit && Math.abs(cam.k - lastFit.k) < 1e-9 && sx0 >= 0 && sx1 <= W && sy0 >= 0 && sy1 <= H - bot) return; // vista completa ya visible
      let k = cam.k; const need = Math.min(availW / (x1 - x0), availH / (y1 - y0));
      if (need < fitK * 0.75) { fit(); return; }
      if (need < k) k = Math.max(fitK * 0.6, need);
      cam.k = k; cam.x = (x0 + x1) / 2 - (M + availW / 2) / k; cam.y = (y0 + y1) / 2 - (M + availH / 2) / k; dirty = true;
    }
    function onResize() {
      const was = !lastFit || (Math.abs(cam.k - lastFit.k) < 1e-9 && Math.abs(cam.x - lastFit.x) < 1e-6 && Math.abs(cam.y - lastFit.y) < 1e-6);
      const cx = cam.x + W / 2 / cam.k, cy = cam.y + H / 2 / cam.k; resize();
      if (was && mapW) { fit(); return; }
      fitK = Math.min(W / mapW, Math.max(80, H - inset) / mapH) * 0.98; cam.x = cx - W / 2 / cam.k; cam.y = cy - H / 2 / cam.k;
    }
    const toWorld = (sx, sy) => [sx / cam.k + cam.x, sy / cam.k + cam.y];
    function hexAt(wx, wy) {
      if (!geo) return null;
      let best = null, bd = 1e12;
      for (const g of geo) { const d = (g.x - wx) * (g.x - wx) + (g.y - wy) * (g.y - wy); if (d < bd) { bd = d; best = g; } }
      return best && bd < R_HEX * R_HEX * 1.05 ? best.label : null;
    }
    function pick(sx, sy) {
      const [wx, wy] = toWorld(sx, sy);
      let unit = null;
      for (let i = hitList.length - 1; i >= 0; i--) {
        const h = hitList[i]; if ((h.x - wx) ** 2 + (h.y - wy) ** 2 <= h.r * h.r) { unit = h; break; }
      }
      return { hex: hexAt(wx, wy), hit: unit };
    }

    // ---------------------------------------------------------------- dibujo
    function hexPath(c, x, y, s) {
      c.beginPath();
      for (let i = 0; i < 6; i++) { const p = HEXPOLY[i]; if (i) c.lineTo(x + p[0] * s, y + p[1] * s); else c.moveTo(x + p[0] * s, y + p[1] * s); }
      c.closePath();
    }
    function textBadge(x, y, txt, bg, fg, size) {
      ctx.font = `700 ${size}px system-ui, sans-serif`; const w = ctx.measureText(txt).width + size * 0.7;
      ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x - w / 2, y - size * 0.7, w, size * 1.4, size * 0.5); ctx.fill();
      ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x, y + 1);
    }

    const SLOTS = {
      1: [[0, 0]], 2: [[-24, -14], [24, 14]], 3: [[-28, -16], [28, -16], [0, 24]], 4: [[-28, -24], [28, -24], [-28, 24], [28, 24]],
    };
    // como en VASSAL: la ficha de arriba va exactamente en el centro del hex y las de debajo asoman en cascada
    function slotsFor(n) {
      const k = Math.min(n, 6), pts = [];
      for (let i = 0; i < n; i++) { const d = Math.min(n - 1 - i, 5); pts.push([-d * 11, d * 11]); }
      return { pts, s: 1 };
    }

    let tokPref = 1, TK = 1; const STACK_CAP = [9, 9, 9, 9, 9, 9];
    function drawUnit(u, x, y, s, m) {
      s = s * TK;
      const V = m.V, long = u.facing != null && global.FFEngine.require('./core.js').isLong(u);
      const face = u.activated ? 'back' : 'front';
      const im = I(global.FFN.unitFile(u.key, face));
      const base = 0.82 * s;
      let w = 62 * base, h = 62 * base;
      if (im) { w = im.naturalWidth * base; h = im.naturalHeight * base; }
      ctx.save(); ctx.translate(x, y);
      ctx.globalAlpha = u.done ? 0.62 : (u.hidden ? 0.75 : 1);
      ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 8 * base; ctx.shadowOffsetY = 3 * base;
      if (long) ctx.rotate(u.facing * Math.PI / 3);
      if (im) ctx.drawImage(im, -w / 2, -h / 2, w, h);
      else { ctx.fillStyle = SIDE_COL[u.side]; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.fillStyle = '#111'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText((u.key || '?').slice(3, 9), 0, 4); }
      ctx.restore();
      const R = Math.max(w, h) / 2;
      // contorno de bando y estado
      ctx.save(); ctx.translate(x, y); ctx.globalAlpha = 1;
      if (u.activated && !u.done) { ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 3 * s; ctx.setLineDash([6 * s, 4 * s]); ctx.beginPath(); ctx.arc(0, 0, Math.min(R, 52 * s) + 3, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
      if (u.hit) { const hi = I(global.FFN.hitFile(u.hit, global.FFEngine.require('./core.js').isVeh(u))); const hs = 34 * s; if (hi) ctx.drawImage(hi, 22 * s, -22 * s - hs * 0.5, hs, hs); else textBadge(26 * s, -22 * s, '!', '#c33', '#fff', 14 * s); }
      if (u.spent) { const sp = I('Icon_Spent.png'); if (sp) ctx.drawImage(sp, -34 * s, 14 * s, 22 * s, 22 * s); }
      if (u.column) textBadge(-26 * s, -26 * s, 'COL', '#222', '#fc6', 11 * s);
      if (u.insideCrater) { const ci = I('Inside_Crater.png'); if (ci) ctx.drawImage(ci, -40 * s, -6 * s, 24 * s, 24 * s); }
      if (u.hidden && !m.fogged) textBadge(0, 30 * s, 'oculta', 'rgba(0,0,0,.7)', '#fff', 10 * s);
      if (u.activated && m.showMP && u.mp != null && !u.done) textBadge(0, 34 * s, 'PM ' + u.mp, 'rgba(20,20,20,.85)', '#ffe08a', 11 * s);
      ctx.restore();
      return R;
    }

    function drawMarkerImg(name, x, y, size, fallback) {
      const im = I(name);
      if (im) { const r = size / Math.max(im.naturalWidth, im.naturalHeight); ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 5; ctx.drawImage(im, x - im.naturalWidth * r / 2, y - im.naturalHeight * r / 2, im.naturalWidth * r, im.naturalHeight * r); ctx.restore(); }
      else textBadge(x, y, fallback || '?', '#444', '#fff', 12);
    }

    function draw(t) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#1b1f24'; ctx.fillRect(0, 0, W, H);
      if (!map) return;
      TK = tokPref * Math.max(1, Math.min(1.9, 36 / (59 * cam.k))); // fichas legibles: nunca menos de ~36 px en pantalla (hasta el tamaño del hex)
      ctx.save(); ctx.scale(cam.k, cam.k); ctx.translate(-cam.x, -cam.y);
      if (mapImg && mapImg.complete && mapImg.naturalWidth) ctx.drawImage(mapImg, 0, 0, mapW, mapH);
      else { ctx.fillStyle = '#39422f'; ctx.fillRect(0, 0, mapW, mapH); }
      const m = model; if (!m) { ctx.restore(); return; }
      const V = m.V, hexes = map.hexes;
      const z = cam.k;

      if (m.showGrid) {
        ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1.4 / z;
        for (const h of geo) { hexPath(ctx, h.x, h.y, 1); ctx.stroke(); }
      }
      if (m.showLabels && z > 0.35) {
        ctx.font = `700 ${Math.max(14, 16 / z * 0.6)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.fillStyle = '#fff';
        for (const h of geo) { ctx.strokeText(h.label, h.x, h.y - 50); ctx.fillText(h.label, h.x, h.y - 50); }
      }
      // objetivos
      for (const l in hexes) {
        const h = hexes[l]; if (!h.terrain || !h.terrain.objective) continue;
        const side = V.control && V.control[l];
        if (side) drawMarkerImg(side === 'US' ? 'US_Control.png' : 'Marker_Control_German.png', h.x, h.y, 36, '★');
      }
      // aristas con brecha
      for (const k in (V.breaches || {})) {
        const [a, b] = k.split('|'); if (!hexes[a] || !hexes[b]) continue;
        drawMarkerImg('Obstacle_Breach.jpg', (hexes[a].x + hexes[b].x) / 2, (hexes[a].y + hexes[b].y) / 2, 34, 'B');
      }
      // zona
      if (m.hl) for (const [l, o] of m.hl) {
        const h = hexes[l]; if (!h) continue; const c = HL[o.kind] || HL.info;
        hexPath(ctx, h.x, h.y, 0.97); ctx.fillStyle = c[0]; ctx.fill();
        ctx.lineWidth = (o.kind === 'zone' ? 2 : 4) / Math.max(z, 0.5); ctx.strokeStyle = c[1];
        if (o.kind === 'pick') { ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t / 220); }
        ctx.stroke(); ctx.globalAlpha = 1;
        if (o.n > 1) textBadge(h.x + 40, h.y + 44, '×' + o.n, 'rgba(0,0,0,.75)', '#fff', 15);
      }
      // cosas por hex
      const byHex = {};
      const add = (l, kind, obj) => { if (!l || !hexes[l]) return; (byHex[l] = byHex[l] || { u: [], m: [] })[kind].push(obj); };
      if (!hideTok) for (const id in V.units) { const u = V.units[id]; if (u.loc === 'map' && u.hex) add(u.hex, 'u', u); }
      if (!hideTok) for (const id in V.markers) { const mk = V.markers[id]; if (mk.hex && (mk.loc === 'map' || mk.loc === undefined)) add(mk.hex, 'm', mk); }
      hitList = []; const flying = [];
      for (const l in byHex) {
        const h = hexes[l], B = byHex[l];
        // marcadores de terreno
        let mi = 0;
        for (const mk of B.m) {
          if (mk.type === 'command' || mk.type === 'sighting' || mk.type === 'smoke') continue;
          drawMarkerImg(MARKER_IMG[mk.type], h.x, h.y + 30, 62, global.FFN.MARKER[mk.type]);
          if (mk.facing != null && (mk.type === 'bunker' || mk.type === 'pillbox')) { ctx.save(); ctx.translate(h.x, h.y + 30); ctx.rotate(mk.facing * Math.PI / 3); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(40, 0); ctx.lineTo(30, -6); ctx.lineTo(30, 6); ctx.fill(); ctx.restore(); }
          mi++;
        }
        for (const mk of B.m) if (mk.type === 'smoke') { drawMarkerImg('Marker_Smoke.png', h.x, h.y, 70); textBadge(h.x, h.y + 4, String(mk.strength), 'rgba(0,0,0,.6)', '#fff', 14); }
        const us = B.u, sl = slotsFor(us.length);
        // ordena: seleccionada al final (arriba)
        us.sort((a, b) => (a.id === m.sel) - (b.id === m.sel));
        us.forEach((u, i) => {
          if (anim[u.id]) { flying.push(u); return; }
          const p = sl.pts[i]; const T0 = TK; TK = Math.min(T0, STACK_CAP[Math.min(us.length, 5)]); // pilas: el conjunto debe caber centrado dentro del hex
          const R = drawUnit(u, h.x + p[0] * sl.s * TK, h.y + p[1] * sl.s * TK, sl.s, m);
          hitList.push({ id: u.id, type: 'unit', x: h.x + p[0] * sl.s * TK, y: h.y + p[1] * sl.s * TK, r: Math.min(R, 36 * TK) * 0.95 }); TK = T0;
        });
        if (us.length > 4) textBadge(h.x + 52, h.y - 40, String(us.length), '#000', '#fff', 14);
        // mando / avistamiento en esquinas
        let ci = 0; const alone = us.length === 0, MS = Math.max(1, TK) * (alone ? 1.1 : 1); // marcadores solos: al centro del hex; con unidades: en la esquina
        for (const mk of B.m) {
          if (mk.type === 'command') {
            const img = (CMD_IMG[mk.side] || {})[mk.face === 'mission' ? 'mission' : 'tactical'];
            ctx.save(); if (mk.face === 'ooc') ctx.globalAlpha = 0.6; drawMarkerImg(img, alone ? h.x + ci * 9 : h.x - 46 + ci * 8, alone ? h.y + ci * 9 : h.y - 44 + ci * 8, 36 * MS, 'M'); ctx.restore(); ci++;
          } else if (mk.type === 'sighting') {
            const known = mk.content && (m.viewSide === mk.side || mk.revealed);
            const nm = !mk.content ? 'Sighting_Marker_Back.png' : mk.content === 'hidden' ? 'Sighting_Marker_Hidden.png' : mk.content === 'false' ? 'Sighting_Marker_FalseSighting.png' : 'Sighting_Marker_Back.png';
            const mx = h.x + ci * 9, my = h.y + ci * 9; // como en VASSAL: el marcador de avistamiento va en el centro del hex (sobre las piezas)
            drawMarkerImg(known ? nm : 'Sighting_Marker_Back.png', mx, my, 34 * MS, '?');
            if (known && !['hidden', 'false'].includes(mk.content)) textBadge(mx, my, String(mk.content).slice(0, 4), 'rgba(0,0,0,.65)', '#fff', 9 * MS);
            ci++;
            hitList.push({ id: mk.id, type: 'marker', x: mx, y: my, r: 18 * MS });
          }
        }
      }
      // fichas en movimiento (deslizamiento animado por el recorrido)
      if (flying.length) {
        const now = performance.now();
        for (const u of flying) {
          const A = anim[u.id]; if (!A) continue; const pts = A.pts, segs = pts.length - 1; let f = Math.min(1, (now - A.t0) / A.dur); f = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
          const pos = Math.min(segs - 1e-9, f * segs), i = Math.max(0, Math.floor(pos)), r = pos - i, p0 = pts[i], p1 = pts[Math.min(segs, i + 1)];
          const x = p0.x + (p1.x - p0.x) * r, y = p0.y + (p1.y - p0.y) * r - Math.sin(Math.PI * r) * 6;
          drawUnit(u, x, y, 0.9, m);
        }
      }
      // rastro de la actividad del rival: recorridos, disparos y bajas
      if (m.trail) {
        const T = m.trail, k = 1 / Math.max(z, 0.5);
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const hx of T.active || []) { const h = hexes[hx]; if (!h) continue; hexPath(ctx, h.x, h.y, 0.97); ctx.fillStyle = 'rgba(255,150,50,.16)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,170,70,.9)'; ctx.lineWidth = 3 * k; ctx.stroke(); }
        for (const path of T.paths || []) {
          const pts = path.filter((l) => hexes[l]).map((l) => hexes[l]); if (pts.length < 2) continue;
          ctx.strokeStyle = 'rgba(20,10,0,.55)'; ctx.lineWidth = 9 * k; ctx.setLineDash([]); ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
          ctx.strokeStyle = '#ffa63d'; ctx.lineWidth = 5 * k; ctx.setLineDash([14 * k, 8 * k]); ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke(); ctx.setLineDash([]);
          const a = pts[pts.length - 2], e = pts[pts.length - 1], ang = Math.atan2(e.y - a.y, e.x - a.x), s = 20 * k;
          ctx.fillStyle = '#ffa63d'; ctx.beginPath(); ctx.moveTo(e.x - Math.cos(ang) * 28 * k + Math.cos(ang) * s, e.y - Math.sin(ang) * 28 * k + Math.sin(ang) * s); ctx.lineTo(e.x - Math.cos(ang) * 28 * k - Math.sin(ang) * s * 0.7, e.y - Math.sin(ang) * 28 * k + Math.cos(ang) * s * 0.7); ctx.lineTo(e.x - Math.cos(ang) * 28 * k + Math.sin(ang) * s * 0.7, e.y - Math.sin(ang) * 28 * k - Math.cos(ang) * s * 0.7); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.arc(pts[0].x, pts[0].y, 9 * k, 0, 7); ctx.fillStyle = '#ffa63d'; ctx.fill();
        }
        for (const [f, t] of T.shots || []) {
          const A = hexes[f], B = hexes[t]; if (!A || !B) continue;
          ctx.strokeStyle = 'rgba(255,60,50,.95)'; ctx.lineWidth = 4 * k; ctx.setLineDash([6 * k, 6 * k]); ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke(); ctx.setLineDash([]);
          ctx.beginPath(); ctx.arc(B.x, B.y, 26 * k + 8, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(B.x - 14, B.y); ctx.lineTo(B.x + 14, B.y); ctx.moveTo(B.x, B.y - 14); ctx.lineTo(B.x, B.y + 14); ctx.stroke();
        }
        for (const mk of T.marks || []) {
          const h = hexes[mk.hex]; if (!h) continue;
          textBadge(h.x - 40, h.y - 44, mk.kind === 'elim' ? '✖' : mk.kind === 'hit' ? '💥' : mk.kind === 'smoke' ? '☁' : mk.kind === 'rally' ? '✚' : '★', mk.kind === 'elim' ? 'rgba(160,20,20,.9)' : 'rgba(0,0,0,.75)', '#fff', 15);
        }
        ctx.restore();
      }
      // selección / hover / anillos de selección
      if (m.rings) for (const id of m.rings) {
        const u = V.units[id]; if (!u || !u.hex) continue; const h = hexes[u.hex];
        const hl = hitList.find((x) => x.id === id); const x = hl ? hl.x : h.x, y = hl ? hl.y : h.y;
        ctx.strokeStyle = '#ffc432'; ctx.lineWidth = 4 / Math.max(z, 0.6); ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t / 240); ctx.beginPath(); ctx.arc(x, y, 40, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
      }
      if (m.sel && V.units[m.sel] && V.units[m.sel].hex) {
        const hl = hitList.find((x) => x.id === m.sel); const h = hexes[V.units[m.sel].hex];
        const x = hl ? hl.x : h.x, y = hl ? hl.y : h.y;
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 5 / Math.max(z, 0.6); ctx.shadowColor = '#4af'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(x, y, 42, 0, 7); ctx.stroke(); ctx.shadowBlur = 0;
        hexPath(ctx, h.x, h.y, 0.97); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3 / Math.max(z, 0.6); ctx.stroke();
      }
      if (m.coach) { // punteros del tutorial: anillo + flecha animada sobre unidades / hexes
        const k = 1 / Math.max(z, 0.6), sc = Math.min(2.4, Math.max(1, 0.6 / Math.max(z, 0.2))), bob = Math.sin(t / 170) * 9 * sc;
        const point = (x, y, label) => {
          ctx.save(); ctx.fillStyle = '#7dff4f'; ctx.strokeStyle = '#0b2a00'; ctx.lineWidth = 3 * k; ctx.shadowColor = '#7dff4f'; ctx.shadowBlur = 16;
          ctx.beginPath(); ctx.moveTo(x, y - 54 * sc + bob); ctx.lineTo(x - 17 * sc, y - 84 * sc + bob); ctx.lineTo(x + 17 * sc, y - 84 * sc + bob); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
          if (label) textBadge(x, y - 100 * sc + bob, label, 'rgba(20,60,0,.92)', '#d8ffc0', 15 * sc);
        };
        for (const c of m.coach.units || []) {
          const u = V.units[c.id]; if (!u || !u.hex) continue; const h = hexes[u.hex]; const hl = hitList.find((x) => x.id === c.id); const x = hl ? hl.x : h.x, y = hl ? hl.y : h.y;
          ctx.strokeStyle = '#7dff4f'; ctx.lineWidth = 5 * k; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t / 200); ctx.beginPath(); ctx.arc(x, y, 46, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; point(x, y, c.label);
        }
        for (const c of m.coach.hexes || []) {
          const h = hexes[c.hex]; if (!h) continue; hexPath(ctx, h.x, h.y, 0.97); ctx.fillStyle = 'rgba(125,255,79,.20)'; ctx.fill();
          ctx.strokeStyle = '#7dff4f'; ctx.lineWidth = 5 * k; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t / 200); ctx.stroke(); ctx.globalAlpha = 1; point(h.x, h.y, c.label);
        }
      }
      if (m.focusHex && hexes[m.focusHex]) { const h = hexes[m.focusHex]; hexPath(ctx, h.x, h.y, 0.97); ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3.5 / Math.max(z, 0.6); ctx.stroke(); }
      if (hoverHex && hexes[hoverHex] && !('ontouchstart' in global)) { const h = hexes[hoverHex]; hexPath(ctx, h.x, h.y, 0.97); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2.5 / Math.max(z, 0.6); ctx.stroke(); }
      // línea de visión de apoyo
      if (m.line) { ctx.strokeStyle = m.line.ok ? '#6f6' : '#f66'; ctx.lineWidth = 4 / z; ctx.setLineDash([14 / z, 8 / z]); ctx.beginPath(); ctx.moveTo(hexes[m.line.a].x, hexes[m.line.a].y); ctx.lineTo(hexes[m.line.b].x, hexes[m.line.b].y); ctx.stroke(); ctx.setLineDash([]); }
      ctx.restore();
    }

    function frame(t) {
      if (animating) { const now = performance.now(); let any = false; for (const id in anim) { if (now - anim[id].t0 < anim[id].dur) any = true; else delete anim[id]; } animating = any; dirty = true; }
      if (dirty || pulse) { dirty = false; draw(t); }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    // ---------------------------------------------------------------- entrada
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (e) => { followId++;
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
      if (pointers.size === 1) { dragging = true; moved = false; startPt = { x: e.offsetX, y: e.offsetY }; camStart = { x: cam.x, y: cam.y }; }
      if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), k: cam.k }; moved = true; }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
      if (pointers.size === 2 && pinch0) {
        const [a, b] = [...pointers.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
        const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2; const target = pinch0.k * d / pinch0.d; zoomAt(cx, cy, target / cam.k); return;
      }
      if (dragging && pointers.size === 1) {
        const dx = e.offsetX - startPt.x, dy = e.offsetY - startPt.y;
        if (!moved && Math.hypot(dx, dy) > 6) moved = true;
        if (moved) { cam.x = camStart.x - dx / cam.k; cam.y = camStart.y - dy / cam.k; dirty = true; }
      } else {
        const [wx, wy] = toWorld(e.offsetX, e.offsetY); const h = hexAt(wx, wy);
        if (h !== hoverHex) { hoverHex = h; dirty = true; handlers.onHover && handlers.onHover(h); }
      }
    });
    const up = (e) => {
      const was = pointers.has(e.pointerId); pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch0 = null;
      if (was && pointers.size === 1 && dragging) { const [p] = [...pointers.values()]; startPt = { x: p.x, y: p.y }; camStart = { x: cam.x, y: cam.y }; moved = true; } // tras pellizcar, el dedo restante arrastra desde donde está
      if (was && dragging && pointers.size === 0) {
        dragging = false;
        if (!moved && e.type === 'pointerup') {
          const p = pick(e.offsetX, e.offsetY), now = Date.now();
          // iOS no lanza 'dblclick' con el dedo: doble toque propio sobre el mismo hex (la cámara puede haberse movido entre toques)
          if (e.pointerType !== 'mouse' && lastTap && now - lastTap.t < 450 && p && p.hex && p.hex === lastTap.hex) { lastTap = null; lastDbl = now; dbl(p, e); }
          else { lastTap = { t: now, hex: p && p.hex }; handlers.onClick && handlers.onClick(p, e); }
        }
      }
    };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', () => { if (hoverHex) { hoverHex = null; dirty = true; handlers.onHover && handlers.onHover(null); } });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
    let lastTap = null, lastDbl = 0;
    function dbl(p, e) { if (handlers.onDblClick && handlers.onDblClick(p, e)) return; zoomAt(e.offsetX, e.offsetY, 1.5); }
    canvas.addEventListener('dblclick', (e) => { if (Date.now() - lastDbl < 700) return; dbl(pick(e.offsetX, e.offsetY), e); });
    global.addEventListener('resize', () => { onResize(); });
    if (global.ResizeObserver) new ResizeObserver(() => { onResize(); }).observe(canvas);

    return {
      /** como reveal, pero con un desplazamiento suave de la cámara (ms) */
      follow(labels, insetBottom, ms) {
        const c0 = { x: cam.x, y: cam.y, k: cam.k }; reveal(labels, insetBottom); const c1 = { x: cam.x, y: cam.y, k: cam.k };
        if (c0.x === c1.x && c0.y === c1.y && c0.k === c1.k) return;
        cam.x = c0.x; cam.y = c0.y; cam.k = c0.k; const t0 = performance.now(), D = Math.max(120, ms || 500); const my = ++followId;
        const step = (now) => { if (my !== followId) return; const u = Math.min(1, (now - t0) / D), e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; cam.x = c0.x + (c1.x - c0.x) * e; cam.y = c0.y + (c1.y - c0.y) * e; cam.k = c0.k + (c1.k - c0.k) * e; dirty = true; if (u < 1) requestAnimationFrame(step); };
        requestAnimationFrame(step);
      },
      setMap, fit, resize, centerOn, reveal, setInset(v) { const was = lastFit && Math.abs(cam.k - lastFit.k) < 1e-9 && Math.abs(cam.x - lastFit.x) < 1e-6 && Math.abs(cam.y - lastFit.y) < 1e-6; inset = v || 0; if (was || !lastFit) fit(); },
      zoom: (f) => zoomAt(W / 2, H / 2, f),
      setTokenScale(v) { tokPref = v || 1; dirty = true; },
      hexPx() { return cam.k * R_HEX * 1.732; },
      ensureHexPx(label, px) { const cur = cam.k * R_HEX * 1.732; if (cur < px) centerOn(label, Math.min(3.2, px / (R_HEX * 1.732))); else centerOn(label); },
      set(mod) { model = mod; pulse = !!(mod && ((mod.hl && [...mod.hl.values()].some((o) => o.kind === 'pick')) || (mod.rings && mod.rings.length) || (mod.coach && ((mod.coach.units && mod.coach.units.length) || (mod.coach.hexes && mod.coach.hexes.length))))); dirty = true; },
      redraw() { dirty = true; },
      fitIsWidth() { return !!(fitMode.width && lastFit && Math.abs(cam.k - W / mapW * 0.98) < 1e-6); },
      setFitMode(m) { fitMode = Object.assign({ width: false, focus: null }, m || {}); },
      /** list: [{id, path:[hex,...]}] — desliza las fichas por el recorrido (ms por tramo configurable). */
      slide(list, segMs) {
        if (!map || !list) return; const now = performance.now(); let n = 0;
        for (const it of list) {
          const pts = (it.path || []).map((l) => map.hexes[l]).filter(Boolean).map((hx) => ({ x: hx.x, y: hx.y })); if (pts.length < 2) continue;
          anim[it.id] = { pts, t0: now, dur: Math.min(1400, Math.max(260, (segMs || 240) * (pts.length - 1))) }; n++;
        }
        if (n) { animating = true; dirty = true; }
      },
      clearSlides() { anim = {}; animating = false; },
      setHideTokens(b) { hideTok = !!b; dirty = true; },
      hexPos: (l) => { const h = map && map.hexes[l]; if (!h) return null; return { sx: (h.x - cam.x) * cam.k, sy: (h.y - cam.y) * cam.k }; },
      get cam() { return cam; },
      get map() { return map; },
    };
  }
  global.FFBoard = { create };
})(window);
