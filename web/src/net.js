'use strict';
// Conexión directa entre navegadores (WebRTC), sin servidor de partida: los dos dispositivos intercambian UNA vez un código
// (oferta -> respuesta) por el medio que prefieran (mensajería, copiar y pegar...) y después juegan en tiempo real.
// Sólo se usa un servidor STUN público (opcional, sólo para descubrir la dirección pública; no ve la partida). En la misma red local
// funciona también sin él. Configurable con localStorage 'ff29.ice' (JSON con la lista iceServers).
(function (global) {
  const ICE = () => { try { const v = JSON.parse(global.localStorage.getItem('ff29.ice') || 'null'); if (Array.isArray(v)) return v; } catch (e) { /* defecto */ } return [{ urls: 'stun:stun.l.google.com:19302' }]; };
  const b64 = (u8) => { let s = ''; u8.forEach((c) => { s += String.fromCharCode(c); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  async function pipe(u8, stream) { const w = new Blob([u8]).stream().pipeThrough(stream); return new Uint8Array(await new Response(w).arrayBuffer()); }
  async function encode(obj) {
    const raw = new TextEncoder().encode(JSON.stringify(obj));
    if (typeof CompressionStream === 'function') { try { return 'FF1z.' + b64(await pipe(raw, new CompressionStream('deflate-raw'))); } catch (e) { /* sin compresión */ } }
    return 'FF1.' + b64(raw);
  }
  async function decode(code) {
    code = String(code || '').trim().replace(/\s+/g, '');
    const m = /^(FF1z?)\.(.+)$/.exec(code); if (!m) throw new Error('Código no válido.');
    let u8 = unb64(m[2]);
    if (m[1] === 'FF1z') { if (typeof DecompressionStream !== 'function') throw new Error('Este navegador no puede leer ese código.'); u8 = await pipe(u8, new DecompressionStream('deflate-raw')); }
    return JSON.parse(new TextDecoder().decode(u8));
  }
  function gathered(pc, ms) {
    return new Promise((res) => {
      if (pc.iceGatheringState === 'complete') return res();
      const done = () => { pc.removeEventListener('icegatheringstatechange', ch); clearTimeout(t); res(); };
      const ch = () => { if (pc.iceGatheringState === 'complete') done(); };
      const t = setTimeout(done, ms || 6000); pc.addEventListener('icegatheringstatechange', ch);
    });
  }
  function wrap(pc) {
    const conn = { pc, dc: null, state: 'new', onmessage: null, onopen: null, onclose: null, queue: [],
      send(o) { if (conn.dc && conn.dc.readyState === 'open') { conn.dc.send(JSON.stringify(o)); return true; } return false; },
      close() { try { conn.dc && conn.dc.close(); } catch (e) { /* ya cerrado */ } try { pc.close(); } catch (e) { /* ya cerrado */ } } };
    const attach = (dc) => {
      conn.dc = dc;
      dc.onopen = () => { conn.state = 'open'; if (conn.onopen) conn.onopen(); };
      dc.onclose = () => { if (conn.state !== 'closed') { conn.state = 'closed'; if (conn.onclose) conn.onclose(); } };
      dc.onmessage = (ev) => { let m = null; try { m = JSON.parse(ev.data); } catch (e) { return; } if (conn.onmessage) conn.onmessage(m); else conn.queue.push(m); };
    };
    conn.attach = attach;
    pc.onconnectionstatechange = () => { if (['failed', 'closed', 'disconnected'].includes(pc.connectionState) && conn.state !== 'closed') { conn.state = 'closed'; if (conn.onclose) conn.onclose(); } };
    return conn;
  }
  /** Anfitrión: devuelve {code, accept(answerCode), conn}. `info` viaja dentro del código (configuración de la partida). */
  async function host(info) {
    const pc = new RTCPeerConnection({ iceServers: ICE() }), conn = wrap(pc);
    conn.attach(pc.createDataChannel('ff29', { ordered: true }));
    await pc.setLocalDescription(await pc.createOffer()); await gathered(pc);
    const code = await encode({ v: 1, k: 'offer', sdp: pc.localDescription.sdp, info });
    return { code, conn, async accept(answerCode) { const a = await decode(answerCode); if (a.k !== 'answer') throw new Error('Ese código no es una respuesta. Pega el código que te devuelve el otro jugador.'); await pc.setRemoteDescription({ type: 'answer', sdp: a.sdp }); } };
  }
  /** Invitado: recibe el código del anfitrión y devuelve {code (respuesta), info, conn}. */
  async function join(offerCode) {
    const o = await decode(offerCode); if (o.k !== 'offer') throw new Error('Ese código no es una invitación. Pega el código que te envía el anfitrión.');
    const pc = new RTCPeerConnection({ iceServers: ICE() }), conn = wrap(pc);
    pc.ondatachannel = (ev) => conn.attach(ev.channel);
    await pc.setRemoteDescription({ type: 'offer', sdp: o.sdp });
    await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc);
    return { code: await encode({ v: 1, k: 'answer', sdp: pc.localDescription.sdp }), info: o.info, conn };
  }
  global.FFNet = { host, join, supported: () => typeof RTCPeerConnection === 'function' && !global.FF_NO_NET };
})(window);
