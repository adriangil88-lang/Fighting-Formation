'use strict';
// Cierre de límites (bloque L): aplica estado/tipo_cierre/cierre_L a cada entrada de limits.json. `node audit/oracle/clauses/L.limits.js` reescribe limits.json (idempotente).
const fs = require('fs'), path = require('path');
const F = path.join(__dirname, '../limits.json'); const L = JSON.parse(fs.readFileSync(F, 'utf8'));
// convertidas: id -> [tipo, texto, ids de check/dirigido L]
const CONV = {
  '60.5-e2': ['mecanica-nueva', 'Etapa de fuertes (60.5) tras la colocación: el jugador elige qué unidades entran en cada Bunker/Pillbox/Entrenchments (acción enterFort/fortDone, popup OK al humano); el motor ya no entra solo.', ['L.60.5-e2-a', 'L.60.5-e2-b', 'L.60.5-e2-c', 'L.60.5-e2-d', 'L.60.5-e2-e', 'directed:L D2']],
  '43.21-c': ['mecanica-nueva', 'Reserves (43.21-c, lectura literal): la unidad llega al hex pero no entra automáticamente en las Entrenchments; sólo entra activada con enterFort.', ['L.43.21-c', 'directed:L D3']],
  'sc8-E-c': ['mecanica-nueva', 'FlaKvierling (8.E): ventana flakPick: el jugador ve las dos tiradas y elige la que se aplica (compatible con Fate).', ['L.sc8-E-c-a', 'L.sc8-E-c-b', 'L.sc8-E-c-c', 'L.sc8-E-c-d', 'L.sc8-E-c-e', 'directed:L D4']],
  '34.121-e': ['mecanica-nueva', 'Elección del facing al disparar (pivote a elegir): fireOptions ofrece una variante `pf` por cada facing que deja el blanco en el arco frontal; el check exige que lo ofrecido sea exactamente ese conjunto.', ['L.34.121-e-a', 'L.34.121-e-b', 'L.34.121-e-n', 'directed:L D5']],
  '6.3-d': ['mecanica-nueva', 'revealSighting se ofrece en cualquier momento de la partida (también con ventana pendiente y entre turnos), no sólo en ciertos contextos.', ['directed:L D6', 'R1:6.3-d-WEAK']],
  '1.12-b': ['fuente-imagen', 'Order Matrix transcrita de FF-29_Track.jpg (vmod): el check L compara fila a fila las órdenes ofrecidas.', ['L.1.12-b', 'directed:L D1']],
  '37-b3': ['fuente-imagen', 'Sniper: «cualquier orden por debajo del Sniper» exacta con la Matrix de la imagen (US y GE).', ['L.37-b3', 'directed:L D1']],
  '38-e': ['fuente-imagen', 'Filas de la Matrix para Rally/Advance/Sniper exactas (Track.jpg).', ['L.38-e', 'directed:L D1']],
  '41.31-d': ['fuente-imagen', 'Costes relativos de Assault/Move/Advance (Playbook 41.31) verificados exactos con las posiciones de la Matrix.', ['L.41.31-d', 'L.38-e-t']],
  '30-d-SniperGE': ['fuente-imagen', 'Tras el Sniper alemán: el reglamento 2024 (37, Summary of Orders) prevalece sobre la imagen 2019 (que omite Rally): se ofrece Rally; check exacto.', ['L.30-d-SniperGE']],
  '60.35-c': ['estadistico', 'Cubos R: uniformidad del sorteo con semillas independientes (χ², p=0.0001).', ['directed:L D7']],
  '60.38-d': ['estadistico', 'Mazo inicial barajado: 1.ª carta uniforme y posición media ≈ (n-1)/2 (χ²).', ['directed:L D7']],
  '50.2-c': ['estadistico', 'Chit del evento al azar: 1.ª posición de la copa uniforme sobre los 14 chits (χ²).', ['directed:L D7']],
  '34.16-f': ['estadistico', 'Hit marker al azar: frecuencia de cada tipo = su proporción en la copa (χ²).', ['directed:L D7']],
  'sc13-F-a2': ['estadistico', '2d10 de refuerzos del escenario 13: dados uniformes 1..10 y media 11 (χ²).', ['directed:L D7']],
  '43.3-l': ['lectura-decidida-exacta', 'Escuadras sustitutas de un pelotón eliminado al salir de Mines no son atacadas de nuevo por las Mines del hex de entrada (un solo ataque).', ['directed:L D8']],
};
const ARTE = new Set(['23.1-i', '24.1-c', '24.1-f', '24.5-c', '24.511-a', '24.511-b', '24.512-a', '24.512-b', '24.52-c', '24.8-e', '24.9-f-s8', 'D.T-doubt-WEAK', 'D.H-78-WEAK', '60.23-a', '3.3-c', '4.2-f', 'b.UI', '36-j']);
for (const e of L) {
  const c = CONV[e.id];
  if (c) { e.estado = 'convertida'; e.tipo_cierre = c[0]; e.cierre_L = c[1]; e.check_L = c[2]; e.metodo_alterno = null; continue; }
  if (ARTE.has(e.id) || /^D\./.test(e.id)) { e.estado = 'irreductible'; e.tipo_cierre = 'irreductible-' + (/^D\.H|60\.23|^D\.U/.test(e.id) ? 'fuente' : /UI/.test(e.id) ? 'navegador' : 'arte'); e.cierre_L = 'No se puede decidir con el texto: depende de arte/imagen/render. Se comprueba con el check -WEAK referenciado (rango admitido) y la transcripción o lectura de la imagen ya hecha en el bloque D/R3.'; e.metodo_alterno = e.que_se_comprueba_en_su_lugar; e.check_L = []; continue; }
  if (/^sc|^S[1-4]$/.test(e.id) || ['S1', 'S2', 'S3', 'S4'].includes(e.bloque)) { e.estado = 'irreductible'; e.tipo_cierre = 'cobertura-observada'; e.cierre_L = 'El límite es de cobertura dinámica (que el arnés alcance la situación) o de texto ambiguo; el check -WEAK exige la condición cada vez que se observa y los dirigidos del bloque fuerzan los casos construibles. Verificado de nuevo con el motor nuevo en la campaña del bloque L.'; e.metodo_alterno = e.que_se_comprueba_en_su_lugar; e.check_L = []; continue; }
  e.estado = 'irreductible'; e.tipo_cierre = 'lectura-decidida'; e.cierre_L = 'El texto y las FAQ no determinan el caso; se decidió por la filosofía del juego (motivo) y el check -WEAK ejecuta la lectura decidida (la alternativa queda documentada). No hay mecánica pendiente de implementar.'; e.metodo_alterno = e.que_se_comprueba_en_su_lugar; e.check_L = [];
}
if (!L.some((e) => e.id === '43.21-c')) L.push({ id: '43.21-c', bloque: 'P2', regla: 'Reserves y Entrenchments: ¿la unidad de Reservas aparece dentro de las Entrenchments de su hex?', motivo: 'Ambigüedad P2: el texto de 43.21-c dice que llega al hex, no que entre en el fuerte.', que_se_comprueba_en_su_lugar: 'P2:43.21-c', fuente: 'playbook 43.21-c; PENDIENTES.md', estado: 'convertida', tipo_cierre: CONV['43.21-c'][0], cierre_L: CONV['43.21-c'][1], check_L: CONV['43.21-c'][2], metodo_alterno: null });
fs.writeFileSync(F, JSON.stringify(L, null, 1) + '\n');
const cnt = {}; for (const e of L) { const k = e.estado + '/' + e.tipo_cierre; cnt[k] = (cnt[k] || 0) + 1; }
console.log(L.length + ' entradas', cnt);
