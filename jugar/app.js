/* generado por web/build.js */

/* ===== names.js ===== */
'use strict';
// Textos en español, nombres de unidades y formateo del registro de eventos.
(function (global) {
  const SIDE = { US: 'EE. UU.', GE: 'Alemania' };
  const SIDE_ADJ = { US: 'estadounidense', GE: 'alemán' };
  const ORDER = { Advance: 'Avance', Assault: 'Asalto', Asset: 'Apoyo', Fire: 'Fuego', Move: 'Movimiento', Rally: 'Reagrupar', Sniper: 'Francotirador', Battalion: 'Batallón', Regiment: 'Regimiento', Division: 'División' };
  const ORDER_HELP = {
    Advance: 'Las unidades avanzan un hex y pueden disparar con fuego de asalto.', Assault: 'Mueven y asaltan en melé.',
    Asset: 'Juega cartas de apoyo (artillería, aviación...).', Fire: 'Las unidades activadas disparan.', Move: 'Las unidades se mueven a su velocidad.',
    Rally: 'Intenta recuperar unidades con marcadores de impacto.', Sniper: 'Francotirador y, después, una orden inferior.',
    Battalion: 'Orden de mando: ejecuta una orden inferior y roba cartas.', Regiment: 'Orden de mando superior.', Division: 'Orden de mando máxima.',
  };
  const ASSET_TYPE = { Counterbattery: 'Contrabatería', LightMortars: 'Morteros ligeros', MortarBattery: 'Batería de morteros', MediumBattery: 'Batería media', HeavyBattery: 'Batería pesada', SuperHeavyBattery: 'Batería superpesada', LightBattery: 'Batería ligera', SmokeGrenades: 'Granadas de humo', Demolitions: 'Demoliciones', CommandControl: 'Mando y control', Bazooka: 'Bazooka', Fighter: 'Caza', FighterBomber: 'Caza-bombardero', LetsGo: '¡Vamos!', Panzerfaust: 'Panzerfaust', RPzB: 'RPzB (Panzerschreck)' };
  const HITS = { Pinned: 'Clavada', Broken: 'Rota', Shaken: 'Sacudida', Suppressed: 'Suprimida', UncKill: 'Baja sin confirmar', Immobilized: 'Inmovilizado', Panicked: 'Pánico', Rattled: 'Aturdido', Stunned: 'Fuera de combate' };
  const TERRAIN = { open: 'Terreno abierto', field: 'Campo', rough: 'Terreno difícil', woods: 'Bosque', building: 'Edificio', commTrench: 'Trinchera de comunicación' };
  const EDGE = { bocage: 'Seto (bocage)', wall: 'Muro', stream: 'Arroyo', tankObstacle: 'Obstáculo antitanque', trench: 'Trinchera' };
  const DIRS = ['E', 'SE', 'SO', 'O', 'NO', 'NE'];
  const DIR_ARROW = ['→', '↘', '↙', '←', '↖', '↗'];
  const MARKER = { command: 'Mando', sighting: 'Avistamiento', entrenchments: 'Trincheras', pillbox: 'Casamata', bunker: 'Búnker', wire: 'Alambrada', roadblock: 'Barricada', mines: 'Minas', obstacleBreach: 'Brecha', commTrenchMarker: 'Trinchera de com.', smoke: 'Humo', wreck: 'Restos' };
  const KIND = { inf: 'Infantería', veh: 'Vehículo', gun: 'Cañón / arma de apoyo' };
  const ACTION = {
    move: 'Mover', advance: 'Avanzar', pivot: 'Pivotar', fire: 'Disparar', melee: 'Melé', rally: 'Reagrupar', exit: 'Salir del mapa', unhook: 'Desenganchar',
    insideCrater: 'Cráter', breachObstacle: 'Abrir brecha', tankObstacle: 'Obstáculo', doneUnit: 'Unidad terminada', activate: 'Activar',
    deployPlatoon: 'Dividir pelotón', setupDeploy: 'Dividir pelotón (despliegue inicial)', muster: 'Juntar pelotón', abandon: 'Abandonar vehículo', enterFort: 'Entrar en la fortificación', leaveFort: 'Salir de la fortificación', smokeGrenades: 'Granadas de humo', placeCommand: 'Colocar mando',
    playAsset: 'Jugar carta', airBarrage: 'Ataque aéreo', sniperTarget: 'Objetivo del francotirador', sniperResponse: 'Respuesta al francotirador',
    returnFire: 'Fuego de respuesta', opFire: 'Fuego de oportunidad', chooseMeleeTarget: 'Elegir defensor de la melé', meleeTarget: 'Elegir defensor de la melé',
    counterbattery: 'Contrabatería', airImpact: 'Elegir hex de impacto aéreo', airSecond: 'Segunda pasada', letsGo: '¡Vamos!', playReaction: 'Jugar reacción', deploy: 'Desplegar', placeMarker: 'Colocar marcador',
    placeBreach: 'Colocar brecha', fateReroll: 'Repetir tirada (Destino)', splitForce: 'Dividir fuerzas', hide: 'Ocultar unidad', placeConcealed: 'Colocar unidad oculta', skipPlacement: 'Saltar despliegue', flakPick: 'Usar esta tirada del FlaKvierling', fortDone: 'Terminar de meter unidades en fortificaciones', giveOrder: 'Dar orden',
    begin: 'Comenzar orden', endOrder: 'Terminar orden', passReaction: 'Pasar',
    chooseAxis: 'Elegir eje de avance', hideFort: 'Ocultar fortificación', placeMines: 'Colocar minas', reinfElect: 'Refuerzos', eventChoice: 'Evento', cunningMove: 'Plan astuto (mover un cubo)',
    elusiveDiscard: 'Descartar batería (unidad escurridiza)', elusivePass: 'No usar la regla', elusiveMove: 'Mover unidad escurridiza', fieldsOfFire: 'Campos de fuego',
    cutWire: 'Cortar alambrada', commTrench: 'Abrir trinchera de comunicación', revealSighting: 'Revelar avistamiento', faceRevealed: 'Orientar pieza revelada', panzerfaustRecover: 'Recuperar Panzerfaust (cede el Destino)',
    smokePlace: 'Colocar humo', smokeDone: 'Terminar de colocar humo', bocage: 'Abrir brecha en el seto',
  };
  const ACTION_HELP = {
    fateReroll: 'Quien tiene el Destino repite la última tirada y cede el Destino al rival.', panzerfaustRecover: 'Alemania cede el Destino para devolver el Panzerfaust descartado a su mano.',
    revealSighting: 'Revela voluntariamente un marcador de avistamiento propio.', faceRevealed: 'Reglamento 6.52: la pieza recién revelada se orienta en la dirección que se quiera.', splitForce: 'Escenario 13: reparte las fuerzas entre las que empiezan en el mapa y los refuerzos.',
    chooseAxis: 'Escenario 13: esquina del mapa que sirve de zona de entrada de EE. UU.', skipPlacement: 'No hay hexes legales: se descarta lo que quede por desplegar.',
  };
  // eventos opcionales del Playbook (50): [nombre, descripción]
  const EVENT = {
    'Breeze': ['Brisa', 'El viento desplaza todos los marcadores de humo un hex (los que salen del mapa se pierden).'],
    'Command Confusion': ['Confusión de mando', 'El peón de iniciativa vuelve a la casilla 0. Quien tenga el Destino puede cederlo para cancelar el evento.'],
    'Corps Assets': ['Apoyos del cuerpo', 'Se puede pagar iniciativa (Alemania 11, EE. UU. 12) para robar cartas de apoyo (4 / 5). Después puede hacerlo el rival.'],
    'Cunning Plan': ['Plan astuto', 'Tras rellenar la matriz, quien tiene la iniciativa puede mover un cubo de una fila a otra.'],
    'Dash': ['Carrera (Dash)', 'Por 1 de iniciativa, una unidad ejecuta una orden de Movimiento, Avance o Asalto al instante.'],
    'Dogfight': ['Combate aéreo', 'Quien tiene el Destino puede cederlo para cancelar el evento; si no, el apoyo aéreo pasa al otro bando.'],
    'Field Promotion': ['Ascenso de campo', 'Se puede pagar iniciativa (el radio de mando) para obtener un marcador de mando adicional. Después puede hacerlo el rival.'],
    'Hero': ['Héroe', 'Por 1 de iniciativa, una unidad propia pasa a ser un héroe hasta que reciba un impacto.'],
    'Interrogation': ['Interrogatorio', 'Ambos tiran 1d6; el ganador ve la mano de cartas del rival.'],
    'Medic': ['Médico', 'Quien tiene el Destino puede cederlo para retirar un marcador de impacto de una de sus unidades.'],
    'Reserves': ['Reservas', 'Pagando su coste en iniciativa, se despliega una unidad de reserva junto a un marcador de mando propio. Después puede hacerlo el rival.'],
    'Snap Shot': ['Disparo rápido (Snap Shot)', 'Por 1 de iniciativa, una unidad dispara al instante como si tuviera una orden de Fuego.'],
    'Steady On': ['Calma', 'Los eventos ya sacados (salvo los que siguen en juego) vuelven a la copa.'],
    'Weapon Malfunction': ['Fallo del arma', 'Por 1 de iniciativa, una unidad enemiga sufre un fallo del arma (activarla cuesta 2 más).'],
  };
  const evName = (n) => (EVENT[n] ? EVENT[n][0] : n);
  const PRIMARY = { fortDone: 1, begin: 1, endOrder: 1, passReaction: 1, skipPlacement: 1, smokeDone: 1, elusivePass: 1 };

  const units = () => global.FFEngine.require('./units.json');
  const hits = () => global.FFEngine.require('./hits.js');
  const assets = () => global.FFEngine.require('./assets.js').ASSETS;

  function baseName(key) {
    if (!key) return '?';
    return key.replace(/^(US|GE|BR)_/, '').replace(/_PL$/, '').replace(/_/g, ' ').replace(/ cm /, 'cm ');
  }
  const NAMES = {};
  function remember(S) { for (const id in S.units) { const u = S.units[id]; if (u && u.key) NAMES[id] = unitName(u); } }
  function unitName(u, withId) {
    if (!u || !u.key) return withId && u ? `unidad ${u.id}` : 'unidad oculta';
    const pl = /_PL$/.test(u.key) ? ' (pel.)' : '';
    return baseName(u.key) + pl + (withId ? ' ' + u.id : '');
  }
  function keyName(key) { return key ? baseName(key) + (/_PL$/.test(key) ? ' (pel.)' : '') : '?'; }
  function cardType(id) { const c = assets()[id]; return c ? (ASSET_TYPE[c.type] || c.type) : 'Carta ' + id; }
  function hitName(kind, isVeh) {
    if (!kind) return '';
    if (kind.indexOf('/') < 0) return HITS[kind] || kind;
    const f = hits().face(kind, isVeh); return HITS[f.name] || f.name;
  }
  function hitFile(kind, isVeh) {
    const f = hits().face(kind, isVeh);
    return `Hit_${isVeh ? 'Veh' : 'Inf'}_${f.name === 'UncKill' ? 'Unc_Kill' : f.name}.png`;
  }
  function unitFile(key, face) {
    if (!key) return null;
    const base = /_PL$/.test(key) ? key : key + '_SQ';
    return `${base}_${face}.png`.replace(/ /g, '_');
  }

  // ---------------------------------------------------------------- etiquetas de valores de acciones
  function valueLabel(field, v, S) {
    switch (field) {
      case 'ammo': return v === 'AP' ? 'Perforante (AP)' : v === 'HE' ? 'Explosiva (HE)' : String(v);
      case 'pivot': return v === true ? 'Girando para apuntar' : v === false || v === 0 ? 'Sin girar' : v === 1 ? 'Girar 60° a la derecha' : v === -1 ? 'Girar 60° a la izquierda' : String(v);
      case 'pf': return v == null ? 'Giro mínimo (por defecto)' : `Girar para quedar mirando ${DIR_ARROW[v]} ${DIRS[v]}`;
      case 'flakUse': return v ? '2.ª tirada' : '1.ª tirada';
      case 'use': return v ? 'Usar la 2.ª tirada' : 'Usar la 1.ª tirada';
      case 'facing': return v == null ? 'Sin cambiar' : `Orientación ${DIR_ARROW[v]} ${DIRS[v]}`;
      case 'order': return ORDER[v] || v;
      case 'then': return v ? 'y luego ' + (ORDER[v] || v) : 'sin orden posterior';
      case 'row': return 'Fila ' + v;
      case 'card': return cardType(v) + ' (#' + v + ')';
      case 'unit': return S && S.units[v] ? unitName(S.units[v], true) + (S.units[v].hex ? ' en ' + S.units[v].hex : '') : String(v);
      case 'units': return Array.isArray(v) ? v.map((id) => (S && S.units[id] ? unitName(S.units[id], true) : id)).join(' + ') : String(v);
      case 'ca': return Array.isArray(v) && v.length ? 'Reclama cobertura 0: ' + v.map((id) => (S && S.units[id] ? unitName(S.units[id], true) : id)).join(' + ') : 'Ninguna';
      case 'carry': return Array.isArray(v) && v.length ? 'Llevando marcador de mando' : 'Sin llevar nada';
      case 'breach': return v ? 'Abriendo brecha en el seto' : 'Movimiento normal';
      case 'smoke': return v ? 'Con humo' : 'Sin humo';
      case 'wp': return v ? 'Fósforo blanco (WP): humo «2» + ataque' : 'Humo «5» / proyectil normal';
      case 'preplot': return v ? 'Preplanificado' : 'En el momento';
      case 'mode': return ({ barrage: 'Bombardeo', airStrike: 'Ataque aéreo', preRegistered: 'Fuego preregistrado', airFlip: 'Cambiar apoyo aéreo', flipCommand: 'Dar la vuelta a un marcador de mando', demolish: 'Demoler' })[v] || String(v);
      case 'choice': return v === 'eliminate' ? 'Eliminar la unidad' : v === 'lowerCnC' ? 'Reducir Mando y Control' : String(v);
      case 'special': return v == null ? 'Disparo normal' : ({ LMG: 'Ametralladora ligera (LMG)', FLAME: 'Lanzallamas', APCR: 'Munición APCR', HEAT: 'Munición HEAT', SMOKE: 'Proyectil de humo' })[v] || String(v);
      case 'discard': return v == null ? 'Sin descartar carta' : cardType(v);
      case 'melee': return v ? 'Melé: atacar al enemigo del mismo hex' : 'Disparo a distancia';
      case 'id': return S && S.units[v] ? unitName(S.units[v], true) + (S.units[v].hex ? ' en ' + S.units[v].hex : '') : S && S.markers[v] ? (MARKER[S.markers[v].type] || S.markers[v].type) + (S.markers[v].hex ? ' en ' + S.markers[v].hex : '') : String(v);
      case 'rocket': return v == null ? 'Sin cohete adicional' : 'Descartar ' + cardType(v) + ' (+1D, HE)';
      case 'rocketX': return v == null ? 'Sin más cohetes' : 'y además ' + v.map((c) => cardType(c)).join(', ') + ' (+1D cada una)';
      case 'flameTarget': return v == null ? 'Objetivo automático' : S && S.units[v] ? unitName(S.units[v], true) + (S.units[v].hex ? ' en ' + S.units[v].hex : '') : String(v);
      case 'marker': return S && S.markers[v] ? (MARKER[S.markers[v].type] || S.markers[v].type) + (S.markers[v].hex ? ' en ' + S.markers[v].hex : '') : String(v);
      case 'spotter': return S && S.markers[v] ? 'Observador en ' + (S.markers[v].hex || '?') : String(v);
      case 'reinforce': return Array.isArray(v) ? (v.length ? v.length + ' unidad(es) como refuerzo: ' + v.map((id) => (S && S.units[id] ? unitName(S.units[id]) : id)).join(', ') : 'Ninguna como refuerzo') : String(v);
      case 'enter': return v ? 'Entrar en el cráter' : 'Salir del cráter';
      case 'fateReturn': return v ? 'Entregando el Destino (la carta vuelve a la mano)' : 'Sin entregar el Destino';
      case 'double': return v ? 'Movimiento doble (cruza el campo de minas)' : 'Movimiento normal';
      case 'fort': return S && S.markers[v] ? (MARKER[S.markers[v].type] || S.markers[v].type) + (S.markers[v].hex ? ' en ' + S.markers[v].hex : '') : String(v);
      case 'edge': return typeof v === 'string' ? 'arista ' + v.split('|').join(' – ') : String(v);
      case 'corner': return ({ A1: 'A1 (esquina noroeste)', R1: 'R1 (esquina suroeste)', R24: 'R24 (esquina sureste)', A25: 'A25 (esquina noreste)' })[v] || String(v);
      case 'take': return v ? 'Recibir los refuerzos ahora' : 'No recibirlos todavía';
      case 'cancel': return v ? 'Cancelar el evento (cede el Destino)' : 'No cancelar';
      case 'skip': return v ? 'Pasar (no hacer nada)' : 'Actuar';
      case 'buy': return v ? 'Pagar y obtener el beneficio' : 'No pagar';
      case 'reserve': return keyName(v);
      case 'key': return keyName(v);
      case 'plusD': return v ? 'Con +1 al dado (carta jugada)' : 'Sin bonificación';
      case 'cmd': return v + ' marcador(es) de mando para los refuerzos';
      case 'from': case 'to': return typeof v === 'number' ? 'Fila ' + v : String(v);
      case 'a': case 'b': return 'hex ' + v;
      case 'target': return v == null ? 'Melé (mismo hex)' : S && S.units[v] ? unitName(S.units[v], true) + (S.units[v].hex ? ' en ' + S.units[v].hex : '') : String(v);
      case 'side': return SIDE[v] || String(v);
      case 'group': return 'Tirada n.º ' + (v + 1) + ' de la acción';
      case 'of': return ROLL_KIND[v] || 'Tirada';
      case 'noFort': return v ? 'Quedándose fuera de la fortificación' : 'Entrando en la fortificación';
      default: return v == null ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    }
  }
  function fieldTitle(field) {
    return ({ group: 'Tirada', of: 'Tipo de tirada', noFort: 'Fortificación', ammo: 'Munición', pivot: 'Giro', pf: 'Orientación final del giro de puntería (34.121)', use: 'Tirada elegida (8.E)', id: 'Pieza', discard: 'Carta descartada', melee: 'Tipo de ataque', rocketX: 'Cohetes adicionales (cada uno +1D)', rocket: 'Cohete (+1D)', flameTarget: 'Objetivo del lanzallamas', side: 'Bando', facing: 'Orientación', order: 'Orden', then: 'Orden posterior', row: 'Fila de la matriz', card: 'Carta', unit: 'Unidad', units: 'Unidades',
      carry: 'Marcador de mando', ca: 'Infantería que reclama cobertura 0 (35.3)', breach: 'Tipo de movimiento', smoke: 'Humo', wp: 'Proyectil', preplot: 'Momento', mode: 'Modo', choice: 'Elección', special: 'Disparo especial',
      marker: 'Marcador', spotter: 'Observador', edge: 'Arista', enter: 'Cráter', fateReturn: 'Destino', reinforce: 'Refuerzos', target: 'Objetivo', to: 'Destino', hex: 'Hex', sr: 'Hex de referencia',
      double: 'Movimiento doble', fort: 'Fortificación', corner: 'Esquina', take: 'Refuerzos', reserve: 'Unidad de reserva', key: 'Unidad', plusD: 'Bonificación', cmd: 'Mando', from: 'Origen', a: 'Primer hex', b: 'Segundo hex', cancel: 'Cancelar', skip: 'Decisión', buy: 'Pago' })[field] || field;
  }

  // ---------------------------------------------------------------- eventos -> texto
  const ROLL_KIND = { accuracy: 'Precisión del bombardeo', barrageRoll: 'Tirada de bombardeo', suddenDeath: 'Muerte súbita', reseedRoll: 'Cubo de la matriz de órdenes', sniperRoll: 'Francotirador', fire: 'Tirada de fuego', defense: 'Tirada de defensa', rally: 'Reagrupamiento', mines: 'Minas', wp: 'Fósforo blanco', assetShot: 'Disparo de apoyo', bog: 'Atasco', roll: 'Tirada' };
  const ROLL_EVENTS = new Set(['fire', 'defense', 'rally', 'mines', 'barrageRoll', 'accuracy', 'wp', 'assetShot', 'sniperRoll', 'smokeGrenades', 'suddenDeath', 'hit', 'eliminated']);
  function fmtEvent(e, S) {
    const U = (id) => (S && S.units[id] ? unitName(S.units[id]) : NAMES[id] || id);
    const sd = (s) => SIDE[s] || s;
    const dice = (d) => (Array.isArray(d) && d.length === 1 ? String(d[0]) : Array.isArray(d) ? d.join('+') + '=' + d.reduce((a, b) => a + b, 0) : d);
    switch (e.e) {
      case 'initiative': {
        const why = String(e.why || '').replace(/^cube row (\d+)/, 'cubo de la fila $1').replace(/^activate (\w+)/, (m, id) => 'activar ' + U(id)).replace(/^returnFire (\w+)/, (m, id) => 'fuego de respuesta de ' + U(id)).replace(/^opFire (\w+)/, (m, id) => 'fuego de oportunidad de ' + U(id)).replace(/^re-roll$/, 'repetir tirada');
        return { t: `${sd(e.side)} ${e.cost ? 'paga ' + e.cost + ' de iniciativa' : 'mueve la iniciativa'} (${EVENT[why] ? EVENT[why][0] : why}). Peón en ${e.pos}.`, side: e.side };
      }
      case 'order': return { t: `${sd(e.side)} da la orden ${ORDER[e.order] || e.order}${e.then ? ' → ' + (ORDER[e.then] || e.then) : ''} (fila ${e.row}).`, side: e.side, cls: 'order' };
      case 'placeCommand': return { t: `${sd(e.side)} coloca un marcador de mando en ${e.hex}.`, side: e.side };
      case 'begin': return { t: `Comienza la ejecución de la orden ${ORDER[e.order] || e.order || ''}.` };
      case 'orderEnd': return { t: `${sd(e.side)} termina la orden ${ORDER[e.order] || e.order || ''}.`, side: e.side };
      case 'activate': return { t: `${U(e.unit)} se activa${e.cost ? ' (coste ' + e.cost + ')' : ''}.`, side: sideOfUnit(S, e.unit) };
      case 'advance': return { t: `${U(e.unit)} avanza ${e.from || ''} → ${e.to || '(solo gira)'}.`, side: sideOfUnit(S, e.unit) };
      case 'move': return { t: `${U(e.unit)} se mueve ${e.from} → ${e.to} (${e.cost} PM).`, side: sideOfUnit(S, e.unit) };
      case 'pivot': return { t: `${U(e.unit)} gira hacia ${DIRS[e.to] || e.to}.`, side: sideOfUnit(S, e.unit) };
      case 'draw': return { t: `${sd(e.side)} roba ${e.n} carta${e.n === 1 ? '' : 's'}.`, side: e.side };
      case 'turn': return { t: `Turno ${e.turn}`, cls: 'turn' };
      case 'sniperRoll': return { t: `Francotirador (${sd(e.side)}): sacas ${e.roll} (necesita ≤ ${e.count}).`, side: e.side, cls: 'roll' };
      case 'cnc': return { t: `Mando y Control de ${sd(e.side)}: nivel ${e.level}.`, side: e.side };
      case 'sniper': return { t: `El francotirador de ${sd(e.side)} entra en acción.`, side: e.side };
      case 'discard': return { t: `${sd(e.side)} descarta ${cardType(e.card)}${e.why ? ' (' + e.why + ')' : ''}.`, side: e.side };
      case 'flipCommand': return { t: `Marcador de mando girado a ${e.face === 'mission' ? 'Misión' : e.face === 'tactical' ? 'Táctico' : e.face}.` };
      case 'abandon': return { t: `${U(e.unit)} es abandonado por su dotación.`, side: sideOfUnit(S, e.unit) };
      case 'deployPlatoon': return { t: `${U(e.unit)} se divide en escuadras.`, side: sideOfUnit(S, e.unit) };
      case 'setupDeploy': return { t: `${U(e.unit)} se divide en escuadras (despliegue inicial).`, side: sideOfUnit(S, e.unit) };
      case 'enterFort': return { t: `${U(e.unit)} entra en la fortificación.`, side: sideOfUnit(S, e.unit) };
      case 'leaveFort': return { t: `${U(e.unit)} sale de la fortificación.`, side: sideOfUnit(S, e.unit) };
      case 'muster': return { t: `Tres escuadras se juntan en un pelotón.` };
      case 'airSupport': return { t: `Apoyo aéreo para ${sd(e.side)}.`, side: e.side };
      case 'smokeGrenades': return { t: `Granadas de humo: tirada ${e.roll}; humo en ${(e.hexes || []).join(', ') || 'ninguno'}.`, cls: 'roll' };
      case 'smoke': return { t: `Humo (${e.strength}) en ${e.hex}.` };
      case 'asset': return { t: `${sd(e.side)} juega ${ASSET_TYPE[e.type] || e.type}${e.sr ? ' sobre ' + e.sr : ''}.`, side: e.side, cls: 'order' };
      case 'accuracy': return { t: e.roll == null ? `Precisión automática: ${e.landed ? 'cae en ' + e.landed : 'cae fuera del mapa'}.` : `Precisión: tirada ${e.roll}${e.bonus ? ' (+' + e.bonus + ')' : ''}, ${e.landed ? 'aterriza en ' + e.landed : 'cae fuera del mapa'}.`, cls: 'roll' };
      case 'suddenDeath': return { t: `Muerte súbita: tirada ${e.roll} en el turno ${e.turn}${e.end ? ' → la partida termina' : ' → continúa'}.`, cls: 'roll' };
      case 'gameOver': return { t: `FIN DE LA PARTIDA. Gana ${sd(e.winner)}${e.reason ? ' (' + reasonEs(e.reason) + ')' : ''}.`, cls: 'turn' };
      case 'deploy': return { t: `${U(e.unit)} se despliega en ${e.hex}.`, side: sideOfUnit(S, e.unit) };
      case 'placeMarker': return { t: `Marcador ${MARKER[e.type] || e.type} colocado en ${e.hex}.` };
      case 'reveal': return { t: `Avistamiento en ${e.hex} revelado: ${e.content}.` };
      case 'placementDone': return { t: 'Despliegue terminado.' };
      case 'flakRolls': return { t: `FlaKvierling (8.E): dos tiradas ${(e.rolls || []).map((r, i) => (i + 1) + '.ª [' + r.dice.join('+') + '] ' + (r.miss ? 'falla' : 'acierta con ' + r.total) + (r.spent ? ' (Spent)' : '')).join(' / ')}; el jugador alemán elige cuál usa.`, cls: 'roll' };
      case 'flakPick': return { t: `El jugador alemán usa la ${e.use ? '2.ª' : '1.ª'} tirada del FlaKvierling.`, side: 'GE' };
      case 'fortStage': return { t: `${sd(e.side)} decide qué unidades entran en las fortificaciones de su hex (60.5).`, side: e.side };
      case 'fortDone': return { t: `${sd(e.side)} no mete más unidades en fortificaciones.`, side: e.side };
      case 'fate': return { t: `El Destino pasa a ${sd(e.to)}${e.why ? ' (' + e.why + ')' : ''}.`, side: e.to };
      case 'barrageRoll': return { t: `Bombardeo sobre ${e.unit ? U(e.unit) : (e.marker && S && S.markers[e.marker] ? MARKER[S.markers[e.marker].type] || 'un marcador' : e.piece === 'fort' ? 'una fortificación' : 'un avistamiento') + (e.hex ? ' en ' + e.hex : '')}: tirada ${dice(e.dice)} vs ${e.tn} → ${e.hit ? 'IMPACTO' : 'sin efecto'}.`, cls: 'roll' };
      case 'hit': return { t: `${U(e.unit)} recibe marcador: ${hitName(e.marker, isVehKey(e.key))}.`, side: sideOfUnit(S, e.unit), cls: 'hit' };
      case 'reinforcements': return { t: `Llegan refuerzos: ${(e.sides || []).map(sd).join(', ')}.` };
      case 'wp': return { t: `Fósforo blanco sobre ${e.unit ? U(e.unit) : 'marcador Sighting en ' + e.hex}: ataque ${e.at} vs defensa ${e.dt} → ${e.hit ? 'impacto' : 'sin efecto'}.`, cls: 'roll' };
      case 'control': return { t: `${sd(e.side)} controla el objetivo ${e.hex}.`, side: e.side };
      case 'fire': return { t: `${U(e.unit)} (${e.from}) dispara ${e.ammo} a ${e.target}${e.mode && e.mode !== 'fire' ? ' [' + e.mode + ']' : ''}: rango ${e.range}, dados ${dice(e.dice)} (FP ${e.fp}${e.size ? ', dado ' + e.size : ''}).`, side: sideOfUnit(S, e.unit), cls: 'roll' };
      case 'defense': return { t: `Defensa de ${e.unit ? U(e.unit) : 'un marcador de Avistamiento'}: dados ${dice(e.dice)} → ${e.dt} contra ${e.at} → ${e.hit ? 'IMPACTO' : 'resiste'}.`, side: sideOfUnit(S, e.unit), cls: 'roll' };
      case 'eliminated': return { t: `${keyName(e.key)} (${sd(e.side)}) eliminado en ${e.hex || '?'}.`, side: e.side, cls: 'hit' };
      case 'letsGo': return { t: `¡Vamos! ${U(e.unit)} recupera la moral.`, side: 'US' };
      case 'commandEliminated': return { t: `Marcador de mando de ${sd(e.side)} eliminado.`, side: e.side };
      case 'barrageOffMap': return { t: 'El bombardeo cae fuera del mapa.' };
      case 'airImpact': return { t: `Empate aéreo (26.6): ${sd(e.side)} elige el hex de impacto ${e.hex}.`, side: e.side };
      case 'counterbattery': return { t: `Contrabatería de ${sd(e.by)}: bombardeo cancelado.`, side: e.by };
      case 'rally': return { t: `${U(e.unit)} intenta reagruparse: ${dice(e.roll)} (objetivo ${e.target}) → ${e.ok ? 'se reagrupa' : e.red ? 'ELIMINADA' : 'fracasa'}.`, side: sideOfUnit(S, e.unit), cls: 'roll' };
      case 'mines': return { t: `Minas en ${e.hex} contra ${U(e.unit)}: ${dice(e.dice)} vs ${e.tn} → ${e.hit ? 'IMPACTO' : 'sin efecto'}.`, cls: 'roll' };
      case 'vp': return { t: `${sd(e.side)} gana ${e.n} PV (${e.why}). Marcador de PV: ${e.track > 0 ? '+' : ''}${e.track}.`, side: e.side };
      case 'demolish': return { t: 'Fortificación demolida.' };
      case 'assetShot': return { t: `Disparo de apoyo sobre ${e.target}: dados ${dice(e.dice)} (FP ${e.fp}) → ${e.miss ? 'falla' : 'impacta'}.`, cls: 'roll' };
      case 'placeConcealed': return { t: `${U(e.unit)} se coloca oculta en ${e.hex}.` };
      case 'skipPlacement': return { t: `${sd(e.side)} omite el despliegue restante.`, side: e.side };
      case 'split': return { t: `${sd(e.side)} reparte sus fuerzas (${(e.reinforce || []).length} como refuerzo).`, side: e.side };
      case 'breach': return { t: `Brecha abierta (${EDGE[e.type] || e.type}) en ${e.edge}.` };
      case 'event': return { t: `EVENTO: ${evName(e.name)}.`, cls: 'order' };
      case 'eventChit': return { t: `${evName(e.ev)}: ${U(e.unit)} recibe el marcador${e.ev === 'Hero' ? ' de héroe (se activa por 0 de iniciativa)' : e.ev === 'Weapon Malfunction' ? ' de fallo de arma (su próxima activación cuesta +2 de iniciativa)' : ''}.`, side: sideOfUnit(S, e.unit), cls: 'order' };
      case 'eventMedic': return { t: `Médico: ${U(e.unit)} retira su marcador de impacto${e.hit ? ' (' + e.hit + ')' : ''}.`, side: sideOfUnit(S, e.unit) };
      case 'axis': return { t: `Eje de avance de EE. UU.: esquina ${e.corner}.` };
      case 'fateReroll': return { t: `${sd(e.side)} usa el Destino y repite la tirada (${e.of || ''}).`, side: e.side, cls: 'roll' };
      case 'fateGiven': return { t: `${sd(e.side)} recibe el Destino${e.why ? ' (' + (EVENT[e.why] ? EVENT[e.why][0] : e.why) + ')' : ''}.`, side: e.side };
      case 'faceRevealed': return { t: 'Se orienta una pieza revelada.', side: null };
      case 'panzerfaustRecover': return { t: 'Alemania recupera el Panzerfaust descartado (cede el Destino a EE. UU.).', side: 'GE' };
      case 'reserves': return { t: `${sd(e.side)} despliega la reserva ${keyName(e.key)} en ${e.hex} (coste ${e.cost}).`, side: e.side };
      case 'cunningPlan': return { t: `Plan astuto: un cubo pasa de la fila ${e.from} a la fila ${e.to}.` };
      case 'interrogation': return { t: `Interrogatorio: EE. UU. ${e.roll[0]} contra Alemania ${e.roll[1]}.`, cls: 'roll' };
      case 'peek': return { t: `${sd(e.side)} ve la mano de cartas del rival.`, side: e.side };
      case 'breezeRoll': return { t: `Brisa: tirada ${dice(e.roll)}; el humo se desplaza.`, cls: 'roll' };
      case 'smokeBlown': return { t: 'Un marcador de humo sale del mapa arrastrado por el viento.' };
      case 'smokeDepleted': return { t: `El humo de ${e.hex} se debilita.` };
      case 'cardRemoved': return { t: `${sd(e.side)} retira la carta ${cardType(e.card)} de la partida${e.why ? ' (' + e.why + ')' : ''}.`, side: e.side };
      case 'reshuffle': return { t: `${sd(e.side)} baraja de nuevo su mazo de apoyo.`, side: e.side };
      case 'reinfRoll': return { t: `Refuerzos de ${sd(e.side)}: 2d10 = ${dice(e.roll)} (hace falta menos de ${e.turn}) → ${e.ok ? 'pueden entrar' : 'no llegan este turno'}.`, side: e.side, cls: 'roll' };
      case 'reseedRoll': return { t: `Matriz de órdenes: nuevo cubo en la fila ${dice(e.roll)}.` };
      case 'hide': return { t: `${U(e.unit)} se oculta bajo un marcador.`, side: sideOfUnit(S, e.unit) };
      case 'hideFort': return { t: 'Una fortificación se oculta bajo un marcador.' };
      case 'fortEliminated': return { t: `${MARKER[e.type] || e.type} destruido en ${e.hex}.` };
      case 'heroRemoved': return { t: `${U(e.unit)} pierde su condición de héroe.`, side: sideOfUnit(S, e.unit) };
      case 'commandCaptured': return { t: `Marcador de mando de ${sd(e.side)} capturado en ${e.hex}.`, side: e.side };
      case 'minesMoved': return { t: `Minas desplazadas de ${e.from} a ${e.to}.` };
      case 'wpAttack': return { t: `Fósforo blanco en ${e.hex}: dados ${dice(e.dice)} → ataque ${e.at}.`, cls: 'roll' };
      case 'cutWire': return { t: 'Alambrada cortada (Mulligan).', side: 'US' };
      case 'commTrench': return { t: `Trinchera de comunicación abierta en ${e.edge}.`, side: 'US' };
      case 'fieldsOfFire': return { t: `Campos de fuego sobre ${U(e.target)}: ${e.tn != null ? 'objetivo ' + e.tn : ''}${e.hindrance ? ' (estorbo ' + e.hindrance + ')' : ''}.`, cls: 'roll' };
      case 'elusiveOffer': return { t: `${U(e.unit)} puede escabullirse (4.B).`, side: 'GE' };
      case 'elusive': return { t: `${U(e.unit)} se escabulle y cancela el disparo.`, side: 'GE' };
      case 'elusiveMove': return { t: `${U(e.unit)} se desplaza al escabullirse${e.to ? ' a ' + e.to : ''}.`, side: 'GE' };
      case 'bog': return { t: `${U(e.unit)}: comprobación de atasco${e.immobilized ? ' → INMOVILIZADO' : ''}.`, side: sideOfUnit(S, e.unit), cls: 'roll' };
      case 'bogged': return { t: `${U(e.unit)} se atasca y no entra en ${e.hex || 'el hex'}.`, side: sideOfUnit(S, e.unit) };
      case 'flame': return { t: e.none ? `${U(e.unit)} no tiene objetivo para el lanzallamas.` : `${U(e.unit)} usa el lanzallamas${e.effect === 'reveal' ? ' y revela un avistamiento' : ''}.`, side: sideOfUnit(S, e.unit) };
      case 'unhook': return { t: `${U(e.from)} se desengancha de su cañón.`, side: sideOfUnit(S, e.from) };
      case 'exit': return { t: `${U(e.unit)} sale del mapa.`, side: sideOfUnit(S, e.unit) };
      case 'insideCrater': return { t: `${U(e.unit)} ${e.enter === false ? 'sale del' : 'entra en el'} cráter.`, side: sideOfUnit(S, e.unit) };
      case 'melee': return { t: e.miss ? `Melé: el objetivo de ${U(e.unit)} ya no está.` : `Melé: ${U(e.unit)} contra ${U(e.target)} (tirada objetivo ${e.tn}).`, side: sideOfUnit(S, e.unit), cls: 'roll' };
      case 'avMinefield': return { t: e.exempt ? `${U(e.unit)} cruza el campo de minas sin riesgo.` : `Campo de minas en ${e.hex} contra ${U(e.unit)}: ${e.hit ? 'IMPACTO' : 'sin efecto'}.`, side: sideOfUnit(S, e.unit), cls: 'roll' };
      case 'reinforce': return { t: `${sd(e.side)} recibe sus refuerzos.`, side: e.side };
      case 'rocketBonus': return { t: `${U(e.unit)} descarta ${cardType(e.card)} para añadir +1D al ataque con cohete (HE; los +1D de varias cartas se acumulan).`, side: sideOfUnit(S, e.unit) };
      case 'fireInvalid': return { t: `${U(e.unit)}: disparo no válido${e.why ? ' (' + e.why + ')' : ''}.`, side: sideOfUnit(S, e.unit) };
      case 'barrageInvalid': return { t: 'Bombardeo no válido (sin hex de referencia en el mapa).' };
      case 'trenchline': return { t: `${U(e.unit)} rompe el fuego de oportunidad desde la trinchera.`, side: sideOfUnit(S, e.unit) };
      default: return { t: '' };
    }
  }
  /** frase en español para cualquier acción (botones de listas cortas, confirmaciones) */
  function describe(a, S) {
    const V = (f) => valueLabel(f, a[f], S);
    switch (a.type) {
      case 'eventChoice':
        if (a.skip) return V('skip'); if (a.cancel) return V('cancel'); if (a.buy) return V('buy');
        if (a.reserve) return `Reserva: ${keyName(a.reserve)} en ${a.hex}${a.facing != null ? ' mirando ' + DIR_ARROW[a.facing] + ' ' + DIRS[a.facing] : ''}`;
        if (a.unit && a.order) return `${V('unit')} → ${ORDER[a.order] || a.order}`;
        if (a.unit) return V('unit');
        break;
      case 'cunningMove': return a.skip ? 'No mover ningún cubo' : `Mover un cubo de la fila ${a.from} a la fila ${a.to}`;
      case 'reinfElect': return V('take');
      case 'giveOrder': return `${ORDER[a.order] || a.order}${a.then ? ' y luego ' + (ORDER[a.then] || a.then) : ''} (fila ${a.row})`;
      case 'chooseAxis': return V('corner');
      case 'elusiveMove': return a.to ? 'Moverse a ' + a.to : 'Quedarse donde está';
      case 'splitForce': return `${(a.reinforce || []).length} grupo(s) de refuerzo, ${a.cmd} mando(s) con ellos`;
      case 'passReaction': return 'Pasar (no reaccionar)';
      default: break;
    }
    const parts = Object.keys(a).filter((k) => k !== 'type' && k !== 'side' && a[k] != null && a[k] !== false && !(Array.isArray(a[k]) && !a[k].length)).map((k) => fieldTitle(k) + ': ' + V(k));
    return (ACTION[a.type] || a.type) + (parts.length ? ' — ' + parts.join(' · ') : '');
  }
  function isVehKey(key) { const d = units()[key]; return !!d && d.kind === 'veh'; }
  /** traduce el texto de motivo de fin de partida (victory.js) */
  function reasonEs(r) {
    if (!r) return '';
    return String(r).replace(/sudden death/g, 'muerte súbita').replace(/turn limit/g, 'límite de turnos').replace(/ \(tie: Fate\)/g, ' (empate: gana quien tiene el Destino)')
      .replace(/objectives US (\d+) GE (\d+)/, 'objetivos EE. UU. $1 · Alemania $2').replace(/objectives (\d+)-(\d+)/, 'objetivos $1-$2')
      .replace('US controls all objectives', 'EE. UU. controla todos los objetivos').replace(/US controls (\d+)\/(\d+)/, 'EE. UU. controla $1/$2')
      .replace(/GE controls only (\d+)/, 'Alemania controla sólo $1 objetivos').replace(/GE controls (\d+) objectives/, 'Alemania controla $1 objetivos')
      .replace('fresh US infantry holds a Fort hex', 'infantería estadounidense sin impactos ocupa un hex del Fuerte').replace('US does not hold a Fort hex', 'EE. UU. no ocupa ningún hex del Fuerte')
      .replace('fresh US unit in a building hex with improved road', 'unidad estadounidense sin impactos en un edificio con carretera mejorada').replace('no fresh US unit in building+road hex', 'ninguna unidad estadounidense sin impactos en edificio con carretera')
      .replace(/VP net US \+(\d+)/, 'puntos netos: EE. UU. +$1').replace(/VP net GE \+(\d+)/, 'puntos netos: Alemania +$1');
  }
  function sideOfUnit(S, id) { const u = S && S.units[id]; return u ? u.side : undefined; }

  global.FFN = { SIDE, SIDE_ADJ, ORDER, ORDER_HELP, ASSET_TYPE, HITS, TERRAIN, EDGE, DIRS, DIR_ARROW, MARKER, KIND, ACTION, PRIMARY, ROLL_EVENTS,
    unitName, keyName, baseName, cardType, hitName, hitFile, unitFile, valueLabel, fieldTitle, fmtEvent, reasonEs, describe, remember, ACTION_HELP, EVENT, evName };
})(window);


/* ===== board.js ===== */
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


/* ===== ai.js ===== */
'use strict';
// Cliente de IA para la interfaz.
//  * La IA real vive en ai/ai.js (window.FFAI.choose, cargada antes que este archivo desde dist/ai/*.js) y se ejecuta en un Web Worker
//    (dist/ai.worker.js) para que el nivel difícil (rollouts de cientos de ms) no congele la interfaz.
//  * Si el Worker no puede crearse (p. ej. abierto con file://) se ejecuta en el hilo principal, en un setTimeout propio y con un
//    presupuesto de tiempo menor.
//  * `lastResort` (antes fallbackChoose) sólo se usa si la IA falla (excepción, acción ilegal o tiempo agotado).
(function (global) {
  const FFAI = (global.FFAI = global.FFAI || {});
  const rules = () => global.FFEngine.require('./rules.js');
  const core = () => global.FFEngine.require('./core.js');

  // ------------------------------------------------------------------ último recurso (heurística ponderada, no es la IA)
  FFAI.lastResort = function (state, side, level) {
    const R = rules(), C = core();
    const legal = R.legalActions(state, side);
    if (!legal.length) return null;
    if (legal.length === 1) return legal[0];
    const wType = { fire: 4, opFire: 4, returnFire: 4, melee: 4, rally: 3, playAsset: 3, airBarrage: 3, activate: 2.2, begin: 2, deployPlatoon: 0.3, setupDeploy: 0.3, move: 2, advance: 2, exit: 1.5, endOrder: 0.5, doneUnit: 0.4, passReaction: 0.8, pivot: 0.4, abandon: 0.01, enterFort: 0.6, leaveFort: 0.02, insideCrater: 0.3, muster: 0.2, smokeGrenades: 0.5, fateReroll: 0.01, revealSighting: 0.05, panzerfaustRecover: 0.05 };
    const m = C.getMap(state);
    const objs = Object.values(m.hexes).filter((h) => h.terrain && h.terrain.objective).map((h) => h.label);
    const dist = (a, list) => { let d = 99; for (const b of list) { try { d = Math.min(d, m.distance(a, b)); } catch (e) { /* hex desconocido */ } } return d; };
    const weights = legal.map((a) => {
      let w = wType[a.type] == null ? 1 : wType[a.type];
      if (a.type === 'giveOrder') w = 2 / Math.sqrt(a.row);
      if ((a.type === 'move' || a.type === 'advance') && a.to && objs.length) {
        const u = state.units[a.unit || (a.units && a.units[0])];
        if (u && u.hex) w *= 1 + Math.max(0, dist(u.hex, objs) - dist(a.to, objs)) * 1.5;
      }
      return w;
    });
    let r = Math.random() * weights.reduce((x, y) => x + y, 0);
    for (let i = 0; i < legal.length; i++) { r -= weights[i]; if (r <= 0) return legal[i]; }
    return legal[legal.length - 1];
  };
  FFAI.fallbackChoose = FFAI.lastResort; // compatibilidad

  // ------------------------------------------------------------------ cliente (Worker o hilo principal)
  // Presupuesto de la IA difícil (ms por decisión, máx. 2000): configurable con FFAI.config.hardTimeMs (o localStorage 'ff29.ai.hardMs').
  FFAI.config = FFAI.config || { hardTimeMs: 1000 };
  try { const v = +global.localStorage.getItem('ff29.ai.hardMs'); if (v >= 250) FFAI.config.hardTimeMs = v; } catch (e) { /* sin storage */ }
  const hardMs = () => Math.max(250, Math.min(2000, FFAI.config.hardTimeMs || 1000));
  const T_WORKER = { easy: 0, medium: 0, get hard() { return hardMs(); } }, T_MAIN = { easy: 0, medium: 0, get hard() { return Math.min(300, hardMs()); } };
  const WATCHDOG = 25000;
  const S = { worker: null, mode: 'init', seq: 0, pend: new Map(), url: 'ai.worker.js' };

  function toMain(reason) {
    if (S.mode === 'main') return;
    S.mode = 'main'; FFAI.mode = 'main';
    if (S.worker) { try { S.worker.terminate(); } catch (e) { /* nada */ } S.worker = null; }
    console.warn('IA en el hilo principal (' + reason + ').');
    for (const [id, p] of [...S.pend]) { S.pend.delete(id); clearTimeout(p.timer); runMain(p.req, p.res, p.rej); }
  }
  function ensureWorker() {
    if (S.mode !== 'init') return;
    try {
      if (typeof Worker === 'undefined' || /^file:/.test(global.location.protocol)) return toMain(typeof Worker === 'undefined' ? 'sin Web Workers' : 'file://');
      const w = new Worker(S.url); S.worker = w; S.mode = 'worker'; FFAI.mode = 'worker';
      w.onmessage = (ev) => {
        const m = ev.data || {}; const p = S.pend.get(m.id); if (!p) return;
        S.pend.delete(m.id); clearTimeout(p.timer);
        if (m.error) p.rej(new Error(m.error)); else p.res(m.action);
      };
      w.onerror = (ev) => { if (ev.preventDefault) ev.preventDefault(); toMain('el worker falló: ' + (ev.message || 'error de carga')); };
    } catch (e) { toMain(e.message); }
  }
  function runMain(req, res, rej) {
    setTimeout(() => {
      const O = FFAI.online, was = O && O.enabled; if (O) O.enabled = false; // las simulaciones de la IA no cuentan como partidas
      try { res((FFAI.innerChoose || FFAI.choose)(req.state, req.side, req.level, null, Object.assign({}, req.opts, { timeMs: T_MAIN[req.level] || 0 }))); } catch (e) { rej(e); } finally { if (O) O.enabled = was; }
    }, 20);
  }
  /** Devuelve una Promise con la acción elegida (o null). Cancelable con FFAI.cancel(). */
  FFAI.chooseAsync = function (state, side, level) {
    ensureWorker();
    return new Promise((res, rej) => {
      const id = ++S.seq;
      const req = { id, state, side, level, opts: {} };
      try { if (FFAI.adapt) { const w0 = FFAI.getWeights(); req.opts.weights = FFAI.adapt.weightsFor(w0, side, level); } } catch (e) { /* sin adaptación */ }
      try { if (FFAI.online && FFAI.online.observe) FFAI.online.observe(state, side, level); } catch (e) { /* nunca romper la partida */ }
      if (S.mode === 'worker') {
        const timer = setTimeout(() => { S.pend.delete(id); try { S.worker.terminate(); } catch (e) { /* nada */ } S.worker = null; S.mode = 'init'; rej(new Error('tiempo agotado')); }, WATCHDOG);
        S.pend.set(id, { res, rej, timer, req });
        let weights = null; try { weights = FFAI.getWeights(); } catch (e) { /* pesos por defecto */ }
        try { if (FFAI.adapt && weights) weights = FFAI.adapt.weightsFor(weights, side, level); } catch (e) { /* sin adaptación */ }
        S.worker.postMessage({ id, state, side, level, weights, opts: { timeMs: T_WORKER[level] || 0 } });
      } else runMain(req, res, rej);
    });
  };
  /** Descarta las peticiones en curso (deshacer, nueva partida...). Si había una en el worker se reinicia el worker. */
  FFAI.cancel = function () {
    if (S.mode === 'worker' && S.pend.size) {
      for (const p of S.pend.values()) clearTimeout(p.timer);
      S.pend.clear();
      try { S.worker.terminate(); } catch (e) { /* nada */ }
      S.worker = null; S.mode = 'init';
    }
  };
  FFAI.levels = FFAI.levels || ['easy', 'medium', 'hard'];
  FFAI.ready = typeof FFAI.choose === 'function';
  if (!FFAI.ready) console.warn('ai/ai.js no está cargado: la IA usará sólo el último recurso.');
})(window);


/* ===== rules.js ===== */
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


/* ===== faq.js ===== */
'use strict';
// FAQ contextual: resumen (en español) de las reglas que se aplican a una acción, con enlace al texto original (visor de reglas).
// Resúmenes basados en el Reglamento de la serie (GMT 2024); los números entre corchetes son reglas del libro.
(function (global) {
  const FAQ = {
    giveOrder: { t: 'Dar una orden', r: '30', q: '30. GENERAL RULES', l: [
      'Hay que tener la iniciativa: el peón está en tu lado del 0, o en el 0 si tienes la carta de Destino. [30]',
      'Se retira un cubo de la matriz y el peón se mueve hacia el rival tantas casillas como el número de esa fila. [30]',
      'Eliges la orden de esa fila (según tu nacionalidad) o cualquiera de las de debajo. [30]',
      'Una orden anunciada debe completarse entera antes de dar otra (por cualquiera de los dos jugadores). [30]'] },
    activate: { t: 'Activar unidades', r: '30.1', q: '30.1 UNIT ACTIVATION', l: [
      'Unidades con Mando de Misión: se activan gratis. [30.1a]',
      'Unidades con Mando Táctico: se activan perdiendo 1 de iniciativa por unidad. [30.1b]',
      'Unidades Fuera de Mando: se activan perdiendo 2 de iniciativa por unidad. [30.1c]',
      'No puedes activar una unidad si el peón pasaría del “20” rival. Una unidad puede activarse para varias órdenes en el turno. [30]'] },
    deployPlatoon: { t: 'Dividir un pelotón (Deploy)', r: '30.21', q: '30.21 Deploy', l: [
      'Un pelotón activado puede dividirse en tres escuadras iguales antes de que ninguna unidad empiece a actuar. [30.21]',
      'Necesita Mando de Misión o Táctico (Fuera de Mando no puede). [30.21]',
      'Si el pelotón tenía marcador de impacto, se coloca en una de las tres escuadras; las otras dos salen frescas. [30.21]',
      'Las escuadras resultantes siguen activadas para la orden en curso. [30.21]'] },
    muster: { t: 'Juntar escuadras en un pelotón (Muster)', r: '30.22', q: '30.22 Muster', l: [
      'Hacen falta tres escuadras activadas, con el mismo nombre, en el mismo hex y frescas (sin marcadores de impacto). [30.22]',
      'Todas con Mando de Misión o Táctico; Fuera de Mando no puede. [30.22]',
      'El pelotón resultante sigue activado para la orden en curso. [30.22]'] },
    abandon: { t: 'Abandonar un cañón o vehículo', r: '25', q: '25. ABANDONING GUNS & VEHICLES', l: ['Se hace tras activar, antes de actuar con las demás unidades. Consulta la regla 25 para las consecuencias. [25]'] },
    advance: { t: 'Avanzar (orden Avance)', r: '31', q: '31. ADVANCE', l: [
      'La infantería entra en un hex adyacente y debe detenerse allí. [31.1]',
      'Cañones y vehículos sólo avanzan al hex justo delante o detrás según su arco; pueden cambiar el arco antes o después de avanzar, nunca ambos. [31.1]',
      'Se ignoran la velocidad y los costes de movimiento (pero no el terreno impasable). [31.1]',
      'Unidades con impacto marcado con una M rodeada no pueden avanzar. [31.1]',
      'Sólo la infantería puede entrar o salir de un hex con enemigos (melé). [31.2]'] },
    move: { t: 'Mover (orden Movimiento / Asalto)', r: '35', q: '35. MOVE', l: [
      'La unidad gasta PM (su velocidad; la mitad en Asalto, sin redondear) igual al coste del terreno del hex al que entra. [35, 35.1, 32.1]',
      'Cañones y vehículos sólo entran en el hex de enfrente (con un pivote gratuito de un lado tras entrar); marcha atrás cuesta el triple. [35.21, 35.22]',
      'Pivotar sin moverse cuesta 1 PM. [35.23]',
      'Tras cada gasto de PM el rival puede hacer Fuego de oportunidad (Op Fire). [35.6]',
      'Sólo los cañones pueden entrar/salir de melé en Movimiento; sólo los vehículos en Asalto. [35.4, 32.2]',
      'Unidades con impacto M rodeada no pueden mover. [35]',
      'Armas combinadas: una escuadra de infantería que se mueve con un vehículo blindado puede reclamar cobertura 0 contra el Op Fire. [35.3]'] },
    pivot: { t: 'Pivotar en el sitio', r: '35.23', q: '35.23 Stationary Pivoting', l: ['Cuesta 1 PM y permite orientar el arco hacia cualquier lado. Está sujeto a Fuego de oportunidad. [35.23]'] },
    fire: { t: 'Disparar (fuego directo / melé)', r: '34', q: '34. FIRE', l: [
      'Cada unidad activada hace un disparo: directo si no hay enemigos en su hex, melé si los hay. [34]',
      'Dados base 2d10. −1D en Asalto; −1D alcance largo (hasta el doble); −2D alcance extremo (hasta el triple); +1D hex adyacente; −2D si pivotó para apuntar; −1D arco de flanco suelto; −1D con AP en Op Fire. Si el neto baja de 2d6, es fallo automático. [34.13]',
      'Obstáculo/impedimento: base 1; el mayor entre terreno y humo (no se acumulan). Si algún dado es ≤ el impedimento, falla. [34.141]',
      'Total de ataque = suma de dados + FP. Defensa = defensa + cobertura + 2d10; si la defensa es ≥ al ataque, no hay efecto (el último dado gana el empate). [34.14–34.16]',
      'HE afecta a unidades con moral; AP a unidades con blindaje. Una unidad fresca impactada recibe un marcador de impacto; si ya lo tenía, se elimina. [34.16]',
      'Tras tu disparo, el rival puede hacer Fuego de respuesta. [34.3]'] },
    melee: { t: 'Melé (disparo en el mismo hex)', r: '34.2', q: '34.2 MELEE FIRE ATTACK', l: [
      'Si hay enemigos en tu hex debes hacer melé, no fuego directo. Se ignoran FP, defensa, arcos, alcance y cobertura. [34.2]',
      'Dados 2d10: +1D si atacas con un pelotón; +1D si el objetivo es un vehículo en columna; −1D si tú vas en columna; −1D si el objetivo está en una fortificación. [34.22]',
      'El rival elige qué unidad de su hex es el objetivo (sólo una resulta afectada). [34.21]',
      'Un fallo ocurre si algún dado ≤ impedimento (sólo humo cuenta en melé). Si no, la suma debe alcanzar el número objetivo de la tabla de melé. [34.231, 34.232]'] },
    returnFire: { t: 'Fuego de respuesta', r: '34.3', q: '34.3 RETURN FIRE', l: [
      'Sólo durante una orden de Fuego enemiga, justo después de un ataque de la unidad activa. [34.3]',
      'Usa una unidad propia sin marcador de Agotada (Spent). Debe usar AP contra blindados y HE contra unidades con moral. [34.31]',
      'Cuesta 2 de iniciativa si está Fuera de Mando, 1 si tiene Mando Táctico y es gratis con Mando de Misión; no se puede si el peón pasaría del “20” rival. [34.32a]',
      'La unidad queda Agotada si algún dado ≤ su ROF. [34.33]'] },
    opFire: { t: 'Fuego de oportunidad (Op Fire)', r: '35.6', q: '35.6 OPPORTUNITY (OP) FIRE', l: [
      'Tras cada gasto de PM del enemigo en Movimiento/Asalto puedes hacer cualquier número de ataques contra esa unidad/hex. [35.6]',
      'AP contra blindados, HE contra unidades con moral. Ninguna unidad dispara más de una vez por gasto de PM. [35.61, 35.62c]',
      'Coste: 2 de iniciativa Fuera de Mando, 1 con Mando Táctico, gratis con Mando de Misión. AP en Op Fire: −1D. [35.62a, e]',
      'Si algún dado ≤ ROF, la unidad queda Agotada y no puede volver a disparar en esa orden. [35.63]',
      'Una unidad en un hex de melé no puede hacer Op Fire contra fuera de su hex. [35.62d]'] },
    rally: { t: 'Reagrupar (Rally)', r: '36', q: '36. RALLY', l: [
      'Sólo unidades con marcador de impacto; una tirada por unidad. [36]',
      'Dados 2d10: −2D si está en melé; +1D si tiene cobertura de 1 o más; +1D si comparte hex con un marcador de Mando amigo. [36]',
      'Si el resultado es ≥ el número de reagrupamiento del marcador (en el círculo), se retira el marcador. [36]'] },
    playAsset: { t: 'Jugar una carta de apoyo', r: '33', q: '33. ASSET', l: ['La orden Apoyo permite jugar como máximo una carta de la mano; si no hay cartas, se pierde la orden (pero se paga la iniciativa). [33]', 'La carta jugada va boca arriba sobre el descarte. Efectos concretos de cada carta: Playbook. [33]'] },
    airBarrage: { t: 'Ataque aéreo / bombardeo', r: '26', q: '26. BARRAGE', l: ['Un bombardeo necesita observación (26.1), tirada de precisión (26.2) y luego impacto (26.5). Modificadores de terreno: 26.4. [26]'] },
    sniperTarget: { t: 'Francotirador', r: '37', q: '37. SNIPER', l: ['La orden Francotirador permite el ataque del francotirador y, después, una orden inferior. [37]'] },
    enterFort: { t: 'Entrar en una fortificación', r: '7', q: '7.', l: ['Una fortificación admite 1 pelotón o 3 escuadras de la misma nacionalidad; no admite vehículos. Se entra gratis al desplegar o al activar para Avance/Asalto/Movimiento. [Playbook 43.11]'] },
    leaveFort: { t: 'Salir de una fortificación', r: '7', q: '7.', l: ['Se puede salir en cualquier momento de tu propia orden; quien salió no puede volver a entrar en la misma orden. [Playbook 43]'] },
    exit: { t: 'Salir del mapa', r: '22.2', q: '22.2 EXIT VICTORY POINTS', l: ['Algunos escenarios dan puntos de victoria por salir del mapa por un borde concreto. [22.2]'] },
    passReaction: { t: 'Pasar (no reaccionar)', r: '34.3', q: '34.3 RETURN FIRE', l: ['No haces Fuego de respuesta / de oportunidad esta vez; la orden continúa. [35.64]'] },
    begin: { t: 'Comenzar la orden', r: '30', q: '30. GENERAL RULES', l: ['Pasas de la preparación (activar, dividir, juntar, abandonar) a ejecutar la orden. [30]'] },
    endOrder: { t: 'Terminar la orden', r: '30.3', q: '30.3 UNIT UNACTIVATION', l: ['Las unidades activadas se desactivan (tras posible Fuego de respuesta/oportunidad) y la orden acaba; el rival retira sus marcadores de Agotada. [30, 30.3]'] },
    fateReroll: { t: 'Repetir tirada con el Destino', r: '9.1', q: '9.1 RE-ROLL', l: ['Quien tiene la carta de Destino puede repetir la última tirada y entrega el Destino al rival. [9.1]'] },
  };
  const ALIAS = { chooseMeleeTarget: 'melee', meleeTarget: 'melee', doneUnit: 'endOrder', advance: 'advance', airSecond: 'airBarrage', counterbattery: 'airBarrage', smokePlace: 'airBarrage', smokeDone: 'airBarrage', smokeGrenades: 'playAsset', playReaction: 'playAsset', sniperResponse: 'sniperTarget', tankObstacle: 'move', breachObstacle: 'move', bocage: 'move', cutWire: 'move', insideCrater: 'move' };
  function entry(type) { return FAQ[type] || FAQ[ALIAS[type]] || null; }
  const h = (tag, attrs, ...kids) => {
    if (attrs != null && (typeof attrs !== 'object' || attrs.nodeType || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
    const m = /^([a-z0-9]+)((?:\.[\w-]+)*)$/i.exec(tag); const el = document.createElement(m[1]); if (m[2]) el.className = m[2].slice(1).replace(/\./g, ' ');
    for (const k in (attrs || {})) { const v = attrs[k]; if (v == null || v === false) continue; if (k === 'style') Object.assign(el.style, v); else if (k.startsWith('on')) el[k] = v; else el.setAttribute(k, v === true ? '' : v); }
    for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
    return el;
  };
  /** Contenido DOM del FAQ para una acción (o tipo). Devuelve {title, body, q}. */
  function content(a) {
    const type = typeof a === 'string' ? a : a && a.type; const e = entry(type);
    const extra = [];
    if (a && a.special) extra.push(`Acción especial «${a.special}»: consulta la ficha de la unidad (3.27) y el Playbook.`);
    if (a && a.type === 'move' && a.double) extra.push('Movimiento doble: consulta la regla correspondiente del Playbook.');
    if (!e) return { title: 'Reglas de esta acción', q: null, body: h('div', 'No hay una ficha de FAQ para esta acción. Usa «Ver en el reglamento» para buscar en el texto completo.') };
    return { title: 'FAQ · ' + e.t, q: e.q, body: h('div', h('ul', { style: { paddingLeft: '18px', margin: '0 0 6px' } }, e.l.concat(extra).map((x) => h('li', { style: { margin: '4px 0' } }, x))), h('div.muted', { style: { fontSize: '0.75rem' } }, 'Regla principal: ' + e.r + ' (Reglamento de la serie)')) };
  }
  global.FFFaq = { content, entry };
})(window);


/* ===== net.js ===== */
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


/* ===== tutorial.js ===== */
'use strict';
// Tutoriales: (1) lecciones de conceptos («Aprender a jugar»), (2) partida guiada con entrenador (cfg.tutorial) que explica cada paso
// según el estado real de la partida y resalta los botones útiles. Los textos resumen el Reglamento de la serie (entre corchetes, la regla).
(function (global) {
  const h = (tag, attrs, ...kids) => {
    if (attrs != null && (typeof attrs !== 'object' || attrs.nodeType || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
    const m = /^([a-z0-9]+)((?:\.[\w-]+)*)$/i.exec(tag); const el = document.createElement(m[1]); if (m[2]) el.className = m[2].slice(1).replace(/\./g, ' ');
    for (const k in (attrs || {})) { const v = attrs[k]; if (v == null || v === false) continue; if (k === 'style') Object.assign(el.style, v); else if (k.startsWith('on')) el[k] = v; else el.setAttribute(k, v === true ? '' : v); }
    for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
    return el;
  };
  const store = {
    get(k) { try { return global.localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { global.localStorage.setItem(k, v); } catch (e) { /* nada */ } },
  };
  const load = (k, d) => { try { return JSON.parse(store.get(k)) || d; } catch (e) { return d; } };

  // ------------------------------------------------------------------ lecciones
  // pics: [archivo, pie]; cada diapositiva: t (título), p (párrafos), ul (viñetas), tip (consejo)
  const LESSONS = [
    { id: 'app', icon: '🖱', title: 'Manejo de la aplicación', sum: 'Mapa, panel, botones y atajos.', slides: [
      { t: 'El mapa', p: ['Arrastra para desplazar el mapa y usa la rueda, los botones + / − o dos dedos para acercar o alejar. «⤢» encaja todo el mapa en pantalla.', 'Pasa el cursor por un hex para ver su terreno. Doble pulsación sobre un hex: desglose de todas las unidades que hay en él.'], ul: ['▦ rejilla y A1 coordenadas: ayudan a localizar hexes por su nombre.', '◌ oculta las fichas para ver el terreno; vuelve a pulsarlo para recuperarlas.', '👣 resalta lo que ha hecho el rival (recorridos, disparos y bajas).'] },
      { t: 'Cómo das una acción', p: ['La barra inferior del mapa dice qué toca hacer y ofrece los botones disponibles. Si pulsas una unidad propia, aparecen sus acciones (Mover, Disparar, Activar…).', 'Muchas acciones se hacen en varios pasos: eliges la unidad, luego el destino o el objetivo (los hexes legales se resaltan en el mapa). «✕ Cancelar acción» deshace el paso en curso.'], tip: 'Solo se ofrecen jugadas legales: si algo no aparece, es porque la regla no lo permite en ese momento. Pulsa ❓ FAQ para ver por qué.' },
      { t: 'Ayudas y control', ul: ['❓ FAQ: reglas que se aplican a la acción en curso, con enlace al reglamento.', '📖 Reglas: el reglamento y el Playbook completos, con búsqueda.', '↶ ↷ Deshacer y rehacer (Ctrl+Z / Ctrl+Y).', '💾 Partida: guardar, cargar y exportar. La partida se autoguarda siempre.', '⚙ Ajustes: velocidad de la IA, «Confirmar mis acciones» (pide confirmación antes de ejecutar), animaciones…'], tip: 'Doble pulsación sobre una carta o ficha de la lista: zoom.' },
    ] },
    { id: 'goal', icon: '🎯', title: 'Qué es y cómo se gana', sum: 'Objetivo del juego, objetivos del mapa y fin de partida.', slides: [
      { t: 'Una batalla, dos bandos', p: ['Fighting Formations es un juego táctico de la Segunda Guerra Mundial (29.ª División de Infantería, Normandía 1944). Cada jugador manda un bando, EE. UU. o Alemania, con unidades que se mueven y disparan sobre un mapa de hexágonos (unos 75 m por hex).', 'No hay turnos alternos de «mueve todo y luego dispara todo»: el juego se divide en órdenes sueltas. Quien tiene la iniciativa da una orden; después la iniciativa puede seguir siendo suya o pasar al rival [20].'] },
      { t: 'Cómo se gana [22]', p: ['Se ganan puntos de victoria (VP) de tres maneras, según el escenario: eliminando unidades enemigas, sacando unidades por un borde del mapa o controlando objetivos.', 'Objetivos: son hexes con borde rojo. Controlas uno si fuiste el último en ocuparlo tú solo con una unidad; se marca con una ficha de Control [22.3].'], tip: 'En el escenario 0 (introductorio) gana quien controle más objetivos de los 7 marcados cuando acabe la partida.' },
      { t: 'El fin de la partida [21]', p: ['Un turno termina cuando la matriz de órdenes se queda sin cubos (son 10 órdenes por turno). Entonces el marcador de turno avanza.', 'Desde el turno marcado como muerte súbita, cada vez que avanza el turno se tiran 2d10: si sale menos que el número del turno, la partida termina en el acto y gana quien tenga más VP [21.22, 21.3].'], tip: 'En el escenario 0 se empieza en el turno 12 y la muerte súbita entra en el 16.' },
    ] },
    { id: 'units', icon: '🪖', title: 'Unidades y fichas', sum: 'Pelotones, escuadras, cañones, vehículos y sus números.', slides: [
      { t: 'Tipos de unidad [3.1]', p: ['Infantería: ficha cuadrada grande. Hay pelotones (tres escuadras en una ficha) y escuadras sueltas. Cañones y vehículos: fichas alargadas, con un arco de fuego (hacia dónde miran).'], pics: [['US_Rifle_PL_front.png', 'Pelotón'], ['US_Rifle_SQ_front.png', 'Escuadra'], ['US_M1_57mm_AT_Gun_SQ_front.png', 'Cañón'], ['US_M4A1_SQ_front.png', 'Vehículo'], ['GE_Rifle_SQ_front.png', 'Alemania']], tip: 'Un pelotón puede dividirse en tres escuadras iguales al activarse (Dividir pelotón) y tres escuadras pueden volver a juntarse [30.2].' },
      { t: 'Activada o no', p: ['La cara delantera es la unidad sin activar. Al activarla para una orden se voltea a la cara trasera (con la franja blanca), que muestra su velocidad [30.1, 3.24]. Cuando la orden acaba, la unidad se desactiva y vuelve a su cara delantera.'], pics: [['US_Rifle_SQ_front.png', 'Sin activar'], ['US_Rifle_SQ_back.png', 'Activada']] },
      { t: 'Los números de la ficha [3.2]', ul: ['FP (abajo a la izquierda): fuerza de fuego. Tipo AP (blanco sobre negro) o HE (negro sobre blanco); el superíndice es el alcance en hexes.', 'Defensa (abajo a la derecha): blindaje (blanco sobre negro) o moral (negro sobre blanco). El AP solo afecta a unidades con blindaje y el HE solo a las que tienen moral [3.25].', 'ROF (rombo): al hacer fuego de respuesta u oportunidad, si algún dado ≤ ROF la unidad queda agotada [3.23].', 'Velocidad (cara trasera): PM por activación; verde = a pie, azul = oruga, rojo = ruedas [3.24].', 'Arco de fuego (cañones y vehículos): círculo = amplio (torreta), triángulo = estricto [3.26].'] },
      { t: 'Marcadores de impacto', p: ['Cuando una unidad fresca recibe un impacto se le añade un marcador de impacto sacado al azar; cada uno tiene un número de reagrupamiento, y algunos impiden mover o avanzar. Si una unidad que ya tiene marcador recibe otro impacto, es eliminada [34.16].', 'Un pelotón impactado por segunda vez no desaparece entero: se sustituye por dos escuadras (una cuenta como eliminada) [22.1].'], pics: [['Hit_Inf_Pinned.png', ''], ['Hit_Inf_Suppressed.png', ''], ['Hit_Inf_Shaken.png', ''], ['Hit_Inf_Broken.png', '']] },
    ] },
    { id: 'orders', icon: '🎲', title: 'Iniciativa y órdenes', sum: 'El peón, la matriz de cubos y cómo se da una orden.', slides: [
      { t: 'El peón de iniciativa [20, 30]', p: ['Tiene la iniciativa el jugador de cuyo lado del «0» está el peón. Si está justo en el 0, la tiene quien posea la carta de Destino.', 'Cada orden cuesta iniciativa: el peón se mueve hacia el rival. Al terminar cada orden, quien tenga la iniciativa da la siguiente, que puede ser el mismo jugador.'], pics: [['InitiativePawn.png', 'Peón de iniciativa'], ['OrderCube.png', 'Cubo de orden']] },
      { t: 'La matriz de órdenes', p: ['La matriz tiene filas numeradas y 10 cubos repartidos al azar entre ellas (un d10 por cubo, se vuelve a repartir cada turno) [21.12f].', 'Para dar una orden: (1) quita un cubo; (2) mueve el peón hacia el rival tantas casillas como el número de su fila; (3) elige la orden de esa fila (según tu nacionalidad) o cualquiera de las filas de debajo [30].'], tip: 'Una fila alta gasta mucha iniciativa de golpe; una baja es barata pero te limita a las órdenes de abajo. Decidir qué cubo gastar es el corazón del juego.' },
      { t: 'Las órdenes', ul: ['Movimiento y Asalto: las unidades se mueven (en Asalto, a media velocidad y pueden entrar en combate cuerpo a cuerpo).', 'Avance: la infantería entra en un hex adyacente.', 'Fuego: las unidades activadas disparan.', 'Reagrupar: intenta quitar marcadores de impacto.', 'Apoyo: juega una carta (artillería, aviación…).', 'Hay además otras órdenes, como Francotirador y las de mando (Batallón, Regimiento, División).'], tip: 'Mientras conserves la iniciativa puedes dar órdenes seguidas, viendo el resultado de cada una antes de elegir la siguiente [20.1]. También puedes «pasar», pero el cubo ya se ha pagado.' },
      { t: 'Las fases de una orden [30]', ul: ['1. Quitas el cubo y mueves el peón.', '2. Activas unidades (cuesta iniciativa según su mando). Pueden dividirse, juntarse o abandonar vehículos.', '3. Pulsas «Comenzar orden» y la ejecutas con las unidades activadas.', '4. «Terminar orden»: las unidades se desactivan y se comprueba si acaba el turno.'], tip: 'No puedes activar una unidad si el peón pasaría del «20» del rival [30.1]. Una unidad puede activarse para varias órdenes en el mismo turno.' },
    ] },
    { id: 'command', icon: '🚩', title: 'Mando', sum: 'Marcadores de mando, radio y por qué importan.', slides: [
      { t: 'Marcadores de mando [4]', p: ['Cada bando tiene marcadores de Mando. Empiezan «disponibles» y puedes colocarlos en cualquier momento en cualquier hex; así pasan a estar activos, con la cara de Misión (0) hacia arriba [4.2].', 'Al final del turno los de Misión se voltean a Táctico (1); los Tácticos vuelven a la caja de Pendientes y regresan disponibles el turno siguiente [21.12d].'], pics: [['US_Mission_Command_72px.png', 'Misión (0)'], ['US_Tactical_Command_NEW.png', 'Táctico (1)']] },
      { t: 'Radio de mando [4.31]', p: ['Cada marcador activo tiene un radio en hexes igual al nivel de Mando y Control de tu bando (incluye su propio hex). No importan el terreno ni los enemigos.', 'Las unidades dentro del radio están bajo Mando de Misión o Táctico, según la cara del marcador (Misión gana a Táctico). Fuera de todos los radios, están Fuera de Mando.'] },
      { t: 'Para qué sirve [4.32]', ul: ['Activar una unidad para una orden cuesta 0 de iniciativa con Mando de Misión, 1 con Táctico y 2 Fuera de Mando.', 'Hacer Fuego de respuesta o de oportunidad cuesta igual: 0 / 1 / 2.', 'Solo con Misión o Táctico se puede dividir un pelotón o juntar escuadras.', 'Ayuda a reagrupar: +1D si la unidad comparte hex con un mando amigo.'], tip: 'Colócalos justo después de anunciar la orden y antes de activar: así las activaciones salen gratis.' },
      { t: 'Cuidado con tus mandos [4.33, 4.34]', p: ['Un mando puede acompañar a una unidad que mueva o avance. Nunca se retira voluntariamente, y si un enemigo entra en su hex sin ninguna unidad amiga, se elimina.', 'Además, al final del turno el bando con el Francotirador a su favor cuenta tus mandos activos y puede intentar eliminar uno o bajar tu nivel de mando [21.12c].'] },
    ] },
    { id: 'move', icon: '👣', title: 'Mover y avanzar', sum: 'PM, terreno, Avance, Asalto y fuego de oportunidad.', slides: [
      { t: 'Movimiento [35]', p: ['Una unidad activada gasta puntos de movimiento (PM): su velocidad, o la mitad en Asalto, es lo que puede gastar. Cada hex al que entra cuesta según su terreno [35.1, 24.2].', 'Cañones y vehículos solo entran en el hex de enfrente; marchar hacia atrás cuesta el triple y pivotar sin mover cuesta 1 PM [35.21–35.23].'], tip: 'Pasa el cursor sobre un hex para ver su terreno antes de decidir.' },
      { t: 'Avance [31]', p: ['La infantería entra en un hex adyacente y debe detenerse allí; se ignoran la velocidad y los costes de movimiento. Es la forma de dar pasos cortos sin gastar mucha iniciativa.', 'Cañones y vehículos solo avanzan al hex justo delante o detrás, y pueden cambiar de arco antes o después de avanzar, pero no ambos.'] },
      { t: 'Fuego de oportunidad [35.6]', p: ['Después de cada gasto de PM del enemigo, tú puedes disparar contra esa unidad con cualquier número de tus unidades. Cuesta iniciativa según el mando (0 / 1 / 2).', 'Las armas AP pierden 1 dado en fuego de oportunidad. Si algún dado ≤ ROF, la unidad queda agotada y no puede volver a disparar en esa orden.'], tip: 'Por eso un movimiento largo a campo abierto frente a enemigos es peligroso: cada paso les da una oportunidad.' },
      { t: 'Terreno y cobertura [24]', p: ['El terreno cambia el coste de movimiento, da cobertura (se suma a la defensa) y puede bloquear o dificultar la línea de visión [23, 24.3]. Bosques, edificios y trincheras protegen; el terreno abierto no.', 'Para entrar en un hex con enemigos hay reglas especiales (combate cuerpo a cuerpo): consulta ❓ FAQ cuando llegue el momento.'] },
    ] },
    { id: 'fire', icon: '💥', title: 'Disparar', sum: 'Alcance, dados, cobertura y reacciones.', slides: [
      { t: 'Quién dispara [34]', p: ['Con una orden de Fuego, cada unidad activada hace un disparo: fuego directo contra un hex a la vista, o fuego cuerpo a cuerpo si hay enemigos en su propio hex.', 'Necesita línea de visión [23] y estar al alcance: hasta el alcance impreso sin penalización; hasta el doble, −1 dado; hasta el triple, −2 dados. Un hex adyacente da +1 dado [34.13].'] },
      { t: 'Cómo se resuelve [34.14–34.16]', ul: ['Ataque = suma de 2d10 (más o menos dados según las circunstancias) + FP.', 'Defensa = defensa de la unidad + cobertura del terreno + 2d10.', 'Si la defensa es mayor o igual que el ataque, no pasa nada. Si no, hay impacto.', 'Un obstáculo en el camino hace fallar el disparo si algún dado ≤ su valor (base 1).', 'HE solo afecta a unidades con moral; AP, a unidades con blindaje.'], tip: 'La app te enseña todos los modificadores en la ventana de tirada.' },
      { t: 'Fuego de respuesta [34.3]', p: ['Justo después de un disparo enemigo, puedes devolver el fuego con una unidad tuya que no esté agotada. Usa AP contra blindados y HE contra unidades con moral. Cuesta 0 / 1 / 2 de iniciativa según el mando.', 'Si algún dado ≤ ROF, la unidad queda agotada. El rival retira sus marcadores de Agotada al final de la orden.'] },
    ] },
    { id: 'morale', icon: '🩹', title: 'Impactos, reagrupar y melé', sum: 'Qué pasa tras un impacto y cómo recuperarse.', slides: [
      { t: 'Reagrupar [36]', p: ['La orden Reagrupar permite a cada unidad con marcador de impacto tirar 2d10; si el resultado es igual o mayor que el número de reagrupamiento del marcador, se retira.', 'Modificadores: −2 dados si está en cuerpo a cuerpo; +1 dado si tiene cobertura de 1 o más; +1 dado si comparte hex con un mando amigo.'], tip: 'Una unidad con marcador de impacto suele ser mejor reagruparla que arriesgar un segundo impacto, que la eliminaría.' },
      { t: 'Cuerpo a cuerpo [34.2]', p: ['Si hay enemigos en tu hex debes disparar en melé, no a distancia. Se ignoran FP, defensa, arcos, alcance y cobertura. Tiras 2d10 (+1 dado si atacas con pelotón, −1 si el objetivo está en fortificación).', 'El rival elige cuál de las unidades de su hex defiende; solo esa puede resultar afectada.'] },
      { t: 'Eliminaciones y puntos', p: ['En muchos escenarios cada unidad eliminada da VP al rival. Divide pelotones con cuidado: cada escuadra eliminada puede puntuar por separado.', 'Mira siempre las condiciones de victoria del escenario antes de empezar: deciden si importa más eliminar, salir del mapa o controlar objetivos.'] },
    ] },
    { id: 'veh', icon: '🛡', title: 'Vehículos y cañones', sum: 'Arcos de fuego, orientación, blindaje y movimiento.', slides: [
      { t: 'Orientación y arco de fuego [3.26, 35.2]', p: ['Los cañones y vehículos tienen un frente: la ficha apunta hacia un lado del hex. Solo pueden disparar a objetivos dentro de su arco de fuego: círculo = arco amplio (torreta), triángulo = estricto.', 'Pivotar para cambiar de frente cuesta 1 PM; marchar hacia atrás cuesta el triple y solo se entra en el hex que tiene delante (o detrás).'], pics: [['US_M4A1_SQ_front.png', 'Vehículo'], ['US_M1_57mm_AT_Gun_SQ_front.png', 'Cañón antitanque'], ['GE_8.8cm_PaK43_SQ_front.png', 'Cañón 8,8 cm']], tip: 'En el mapa la flecha de la ficha indica su frente. «Pivotar (n)» te deja elegir el nuevo frente.' },
      { t: 'Blindaje y armas AP [3.25]', p: ['La defensa de un vehículo o cañón blindado se muestra blanca sobre negro: solo le afectan las armas AP (antitanque). Las armas HE (explosivas) afectan a unidades con moral, es decir, infantería.', 'Por eso el fuego HE normal no afecta a un vehículo blindado, y para dañarlo hacen falta armas AP, como los cañones antitanque.'] },
      { t: 'Abandonar y cuerpo a cuerpo', p: ['Un vehículo puede abandonarse al activarlo («Abandonar vehículo»). Los vehículos solo pueden entrar en un hex con enemigos con la orden Asalto.', 'Los cañones solo entran o salen de un cuerpo a cuerpo con la orden Movimiento. Cada ficha especial tiene sus excepciones: pulsa ❓ FAQ cuando dudes.'] },
    ] },
    { id: 'los', icon: '👁', title: 'Visión y terreno', sum: 'Línea de visión, obstáculos, obstáculos parciales y cobertura.', slides: [
      { t: 'Línea de visión [23]', p: ['Para disparar a una unidad, tu unidad debe poder verla: se traza una línea recta desde el centro de su hex hasta el centro del hex objetivo. Es recíproca: si A ve a B, B ve a A. Las unidades que haya entre medias no bloquean la vista.', 'El terreno en el hex que mira o en el hex objetivo no afecta a la línea de visión (salvo el humo).'] },
      { t: 'Obstáculos y estorbos [23.2, 23.3]', p: ['Un obstáculo (la tabla de terreno indica cuáles lo son) bloquea la línea de visión. Un estorbo (hindrance) no la bloquea pero dificulta el disparo: por defecto es 1; el terreno puede subirlo (p. ej. terreno accidentado = 2, humo = 5). No se acumulan: se usa el mayor.', 'Un disparo falla si alguno de los dados que tiras es igual o menor que el estorbo.'], tip: 'Un disparo a través de dos hexes de terreno accidentado tiene estorbo 2, no 4.' },
      { t: 'Cobertura y altura [24.3, 24.5]', p: ['Cada terreno tiene un valor de cobertura que se suma a la defensa de las unidades que están en él. No es acumulable: se usa solo la mejor cobertura (por ejemplo, una trinchera dentro de un edificio no suma ambas). Con cobertura mayor que 0 también ayuda al reagrupar.', 'Las colinas añaden altura: una unidad en alto ve más lejos y las crestas pueden bloquear la vista a los que están más abajo.'] },
    ] },
    { id: 'hidden', icon: '❓', title: 'Marcadores de avistamiento', sum: 'Unidades ocultas, señuelos y cómo se revelan.', slides: [
      { t: 'Qué son [6]', p: ['Algunos escenarios dan a un bando marcadores de Avistamiento (Sighting): el rival solo ve el marcador, que puede esconder fuerzas ocultas, una fortificación o ser un señuelo (False Sighting). Se colocan en el mapa igual que el resto de las fuerzas [6.1].', 'Aunque no son unidades, un marcador de avistamiento tiene moral 13, así que puede ser atacado por barrera de artillería o por fuego HE.'] },
      { t: 'Revelar [6.3, 6.4]', p: ['Su dueño puede revelarlo cuando quiera (por ejemplo, para desplegar y activar enseguida unidades ocultas). Es obligatorio revelarlo si recibe un ataque de fuego en su hex o si una unidad enemiga entra en el mismo hex o en uno adyacente.', 'Al revelarse: si es un señuelo, se retira; si es una fortificación dañina (alambrada, bloqueo), se queda; si oculta fuerzas, las unidades (y fortificaciones beneficiosas) aparecen en ese hex, con el frente que quiera su dueño y frescas [6.52].'] },
      { t: 'Cómo se usa en la app', p: ['Si juegas con un bando con avistamientos, el despliegue empieza colocando los marcadores («Colocar marcador») y después asignas qué unidades ocultan («Ocultar unidad»). Durante la partida puedes pulsar «Revelar avistamiento» cuando quieras.'] , tip: 'Prueba la práctica guiada «Emboscada» para ver todo esto en acción.' },
    ] },
    { id: 'extras', icon: '🃏', title: 'Cartas y extras', sum: 'Apoyos, Destino, francotirador y fin de turno.', slides: [
      { t: 'Cartas de apoyo [33]', p: ['La orden Apoyo permite jugar como máximo una carta de tu mano: artillería, aviación… Si no tienes cartas, la orden se pierde (pero se paga la iniciativa). Algunas cartas son reacciones y se juegan en el momento adecuado.'] },
      { t: 'La carta de Destino [9]', p: ['Una sola carta que pasa de mano en mano. Desempata la iniciativa cuando el peón está en el 0, y quien la tiene puede cederla al rival para repetir la última tirada de dados [9.1].', 'Sirve como equilibrio: la mala suerte suele devolverte el Destino.'] },
      { t: 'Al final del turno [21.12]', ul: ['Muerte súbita (si toca).', 'El humo pleno se debilita y el debilitado desaparece.', 'Francotirador: el bando con el marcador a su favor puede intentar eliminar un mando enemigo.', 'Regrupar mandos: los tácticos van a Pendiente y los de Misión pasan a Táctico.', 'Llegan refuerzos programados.', 'Se reparten de nuevo los 10 cubos en la matriz.'] },
    ] },
    { id: 'tips', icon: '🧠', title: 'Consejos para jugar mejor', sum: 'Ideas de estrategia (no son reglas).', slides: [
      { t: 'Gasta la iniciativa con cabeza', ul: ['Mira cuántos cubos quedan en cada fila antes de elegir: el cubo que quitas ya no estará.', 'Las órdenes de filas bajas son baratas: úsalas para acciones pequeñas y reserva las caras para el momento decisivo.', 'Si el rival se queda sin iniciativa, tú das varias órdenes seguidas: el efecto sorpresa es enorme.'] },
      { t: 'Cuida tus mandos', ul: ['Un marcador de Mando de Misión hace gratis activar y reaccionar a todo lo que tiene en su radio: ponlo antes de activar.', 'Mantén tus unidades dentro del radio; sal de él solo si compensa el coste.', 'Protege los mandos: un enemigo en su hex sin tus unidades los elimina.'] },
      { t: 'Muévete con cobertura', ul: ['Un paso a campo abierto frente a enemigos invita al fuego de oportunidad. Avanza de cobertura en cobertura (bosques, edificios, setos).', 'Si estás cerca de un objetivo, un Avance de un hex suele ser más barato que un Movimiento.', 'Dispara a los que están en terreno abierto; los que están en edificios o con cobertura alta son más difíciles.'] },
      { t: 'Reagrupa antes de arriesgar', ul: ['Una unidad con un marcador de impacto se elimina con el siguiente impacto: reagrupar suele salir más barato.', 'Divide pelotones solo cuando necesites cubrir más hexes; las escuadras sueltas puntúan por separado si caen.', 'Lee siempre las condiciones de victoria del escenario antes de decidir tu plan.'] },
    ] },
  ];

  // ------------------------------------------------------------------ visor de lecciones
  const done = () => load('ff29.tut.done', {});
  function markDone(id) { const d = done(); d[id] = 1; store.set('ff29.tut.done', JSON.stringify(d)); }
  function close() { const w = document.querySelector('.tut-wrap'); if (w) w.remove(); document.removeEventListener('keydown', onKey); }
  let curKey = null;
  function onKey(e) { if (e.key === 'Escape') { if (curKey) curKey(); close(); } }
  function shell(title, body, back) {
    close(); document.addEventListener('keydown', onKey);
    const w = h('div.tut-wrap', h('div.tut-top', back ? h('button', { onclick: back }, '← Lecciones') : null, h('b', title), h('span.sp'), h('button', { onclick: close }, '✕ Cerrar')), h('div.tut-body', body));
    document.body.append(w); return w;
  }
  function open() {
    curKey = null;
    const d = done();
    const nDone = LESSONS.filter((l) => d[l.id]).length;
    const body = h('div.tut-index',
      h('div.tut-hero', h('h1', '🎓 Aprender a jugar'), h('p', 'Empieza por la primera partida guiada si quieres aprender jugando: un entrenador te explica cada paso en una partida real. Las lecciones cortas explican los conceptos por separado y puedes consultarlas cuando quieras.')),
      h('h3', 'Partidas guiadas'),
      h('div.tut-guided', GUIDED.filter((g) => !g.ch).map((g, i) => h('div', { class: 'tut-card big' + (i ? ' sm' : '') }, h('div.ic', g.ic), h('div', h('h2', g.title), h('p', g.sum)), h('button.pri', { onclick: () => { close(); startGuided(g.id); } }, 'Empezar')))),
      h('p.dim', 'En todas, el entrenador te dice qué pulsar, resalta los botones y explica las reglas según se presentan. Puedes deshacer cuanto quieras.'),
      h('h3', 'Retos prácticos'),
      h('div.tut-guided', GUIDED.filter((g) => g.ch).map((g) => h('div', { class: 'tut-card big sm' }, h('div.ic', g.ic), h('div', h('h2', g.title), h('p', g.sum)), h('button.pri', { onclick: () => { close(); startGuided(g.id); } }, 'Empezar')))),
      h('h3', `Lecciones (${nDone}/${LESSONS.length})`),
      h('div.tut-grid', LESSONS.map((l, i) => h('button.tut-card', { onclick: () => lesson(i, 0) }, h('div.ic', l.icon), h('div', h('h2', (i + 1) + '. ' + l.title), h('p', l.sum)), d[l.id] ? h('span.ok', '✓') : null))));
    shell('Tutoriales', body);
  }
  const PRACTICE = { units: ['c5'], command: ['c4'], move: ['c3'], fire: ['c1', 'c9', 'c10'], los: ['c12'], hidden: ['c11'], extras: ['c7'], veh: ['c8'], morale: ['c2', 'c6'] };
  function lesson(li, si) {
    const L = LESSONS[li], S = L.slides[si], last = si === L.slides.length - 1;
    const go = (d) => lesson(li, si + d);
    const slide = h('div.tut-slide',
      h('div.tut-prog', L.slides.map((_, k) => h('i', { class: k === si ? 'on' : k < si ? 'past' : '' })), h('span', ` ${si + 1} / ${L.slides.length}`)),
      h('h2', S.t),
      (S.p || []).map((x) => h('p', x)),
      S.pics ? h('div.tut-pics', S.pics.map(([f, cap]) => h('figure', h('img', { src: 'img/' + f, alt: cap || '', draggable: 'false' }), cap ? h('figcaption', cap) : null))) : null,
      S.ul ? h('ul', S.ul.map((x) => h('li', x))) : null,
      S.tip ? h('div.tip', h('b', '💡 '), S.tip) : null);
    const nav = h('div.tut-nav',
      h('button', { disabled: si === 0, onclick: () => go(-1) }, '← Anterior'),
      h('span.sp'),
      last ? [li + 1 < LESSONS.length ? h('button', { onclick: () => { markDone(L.id); lesson(li + 1, 0); } }, 'Siguiente lección →') : null,
        ...(PRACTICE[L.id] || []).map((cid) => { const G1 = GUIDED.find((x) => x.id === cid); return h('button.pri', { onclick: () => { markDone(L.id); close(); startGuided(cid); } }, '🎯 ' + G1.title); }),
        h('button' + ((PRACTICE[L.id] || []).length ? '' : '.pri'), { onclick: () => { markDone(L.id); close(); startGuided('g1'); } }, '▶ Partida guiada'),
        h('button', { onclick: () => { markDone(L.id); open(); } }, 'Terminar')]
        : h('button.pri', { onclick: () => go(1) }, 'Siguiente →'));
    const w = shell(`${li + 1}. ${L.title}`, h('div.tut-lesson', slide, nav), open);
    const key = (e) => { if (!document.body.contains(w)) { document.removeEventListener('keydown', key); return; } if (e.key === 'ArrowRight' && !last) go(1); else if (e.key === 'ArrowLeft' && si > 0) go(-1); };
    document.addEventListener('keydown', key); curKey = () => document.removeEventListener('keydown', key);
  }

  // ------------------------------------------------------------------ partida guiada
  const GUIDED = [
    { id: 'g1', ic: '▶', title: 'Primera partida · EE. UU.', sum: 'Escenario 0 (introductorio) contra una IA fácil. Lo básico: órdenes, activar, mover, disparar.', scenario: 0, side: 'US', seed: 1944,
      brief: 'Mandas a los EE. UU. Para ganar, controla más objetivos (hexes con borde rojo) que Alemania cuando acabe la partida.' },
    { id: 'g2', ic: '🛡', title: 'Jugar con Alemania', sum: 'El mismo escenario desde el otro bando: otra matriz de órdenes y otros objetivos de movimiento.', scenario: 0, side: 'GE', seed: 1945,
      brief: 'Mandas a Alemania (columna derecha de la matriz de órdenes). El objetivo es el mismo: controlar más hexes con borde rojo que los EE. UU.' },
    { id: 'g3', ic: '🌫', title: 'Emboscada · unidades ocultas', sum: 'Escenario 1 como Alemania: despliegue con marcadores de avistamiento, unidades ocultas y cañón de 8,8 cm.', scenario: 1, side: 'GE', seed: 2024,
      brief: 'Mandas a Alemania en «March into Ambush». Los EE. UU. ganan solo si controlan los cinco objetivos; cualquier otro resultado es victoria alemana. Empieza escondiendo tus fuerzas.' },
    { id: 'g4', ic: '🔥', title: 'Aguantar el avance · EE. UU.', sum: 'Escenario 7 como EE. UU.: unidades ya en el mapa, apoyos y objetivos por tiempo.', scenario: 7, side: 'US', seed: 1007,
      brief: 'Mandas a los EE. UU., que empiezan con sus fuerzas sobre el mapa. Cada vez que avanza el turno, cada bando gana 1 VP por objetivo controlado y 1 VP por unidad enemiga eliminada.' },
    { id: 'c1', ch: { firer: 'u4', target: 'u14', from: 'E4', to: 'F4' }, ic: '🎯', title: 'Reto · Mover y disparar', sum: 'Situación preparada: tu pelotón no ve al enemigo. Llévalo al hex señalado y dispara. El mapa te marca cada paso con flechas verdes.', scenario: 0, side: 'US', seed: 77,
      brief: 'Reto práctico: un pelotón de fusileros (flecha verde) tiene delante una ametralladora alemana MG34 que no puede ver por un obstáculo. Muévelo al hex señalado y dispárale. Como acaba de disparar, está agotada y no puede hacer fuego de oportunidad mientras te mueves; en una partida normal, moverte a la vista de un enemigo sin agotar le da esa oportunidad.' },
    { id: 'c3', ic: '🚩', title: 'Reto · Avance y objetivo', sum: 'Un Avance de un hex para ocupar un objetivo y ganar su control (la forma de puntuar en el escenario 0).', scenario: 0, side: 'US', seed: 79,
      ch: { kind: 'blocks', setup: { units: { u4: { hex: 'E5' } } }, labels: ['Dar una orden de Avance', 'Activar la unidad', 'Comenzar la orden', 'Avanzar al objetivo'],
        blocks: [{ order: 'Avance', key: 'Advance', unit: 'u4', act: { type: 'advance', hl: ['advance'], faq: 'advance', title: 'Avanza al objetivo',
          text: 'Pulsa tu pelotón (flecha verde), elige «Avanzar» y luego el hex del objetivo (borde rojo con la flecha). Un Avance mueve a un hex adyacente sin gastar puntos de movimiento: así se llega a un objetivo [31].',
          wiz: 'Pulsa el hex del objetivo (flecha verde).', ptr: () => ({ units: [{ id: 'u4', label: 'Tu unidad' }], hexes: [{ hex: 'F5', label: 'Objetivo' }] }), done: (c) => c.st.control.F5 === c.me } }],
        success: { title: '¡Objetivo conquistado!', text: 'Has ocupado el hex F5 y ahora lo controlas (ficha de Control de tu bando). En el escenario 0, gana quien controle más de los 7 objetivos al terminar. Mantén el control: si un enemigo lo ocupa solo, pasa a él [22.3].', more: ['Mira el panel: el control se refleja en el marcador de objetivos.', 'Para conquistar un objetivo también valen Movimiento y Asalto, pero el Avance es la forma más barata de dar el último paso.'] } },
      brief: 'Reto práctico: tu pelotón (flecha verde) está a un hex de un objetivo (borde rojo). Dale una orden de Avance y ocúpalo.' },
    { id: 'c4', ic: '🚩', title: 'Reto · Mando', sum: 'Coloca un marcador de Mando sobre tu pelotón y comprueba que activarlo sale gratis.', scenario: 0, side: 'US', seed: 80,
      ch: { kind: 'blocks', setup: { units: { u4: { hex: 'D5' } } }, labels: ['Colocar un mando sobre la unidad', 'Dar una orden de Movimiento', 'Activar la unidad con mando'],
        pre: [{ type: 'placeCommand', title: 'Coloca un mando', hl: ['placeCommand'], faq: 'placeCommand', text: 'Pulsa «Colocar mando» y elige el hex de tu pelotón (flecha verde). Un marcador de Mando de Misión se puede colocar en cualquier momento [4.2].', wiz: 'Pulsa el hex de tu pelotón (flecha verde).', ptr: () => ({ hexes: [{ hex: 'D5', label: 'Aquí' }] }), done: (c) => Object.values(c.st.markers).some((m) => m.type === 'command' && m.side === c.me && m.loc === 'map' && m.hex === 'D5') }],
        blocks: [{ order: 'Movimiento', key: 'Move', unit: 'u4', activateOnly: true }],
        success: { title: '¡Activación gratis!', text: 'Mira la barra de iniciativa: la orden costó su fila, pero activar tu pelotón no ha gastado nada porque está bajo Mando de Misión. Sin el marcador (Fuera de Mando) habría costado 2 de iniciativa [4.32, 30.1].', more: ['Con Mando Táctico (cara reverso) cuesta 1.', 'El radio del mando son tantos hexes como tu nivel de Mando y Control (aquí 3).', 'Puedes terminar la orden o seguir jugando libremente.'] } },
      brief: 'Reto práctico: tu pelotón (flecha verde) está lejos de cualquier mando. Coloca un marcador de Mando de Misión sobre él y luego actívalo con una orden de Movimiento.' },
    { id: 'c5', ic: '✂', title: 'Reto · Dividir un pelotón', sum: 'Divide un pelotón en tres escuadras para cubrir más hexes (requiere estar bajo mando).', scenario: 0, side: 'US', seed: 81,
      ch: { kind: 'blocks', setup: { units: { u4: { hex: 'D5' } }, markers: { m10: 'D5' } }, labels: ['Dar una orden de Movimiento', 'Activar el pelotón', 'Dividir en escuadras'],
        blocks: [{ order: 'Movimiento', key: 'Move', unit: 'u4', prep: { type: 'deployPlatoon', hl: ['deployPlatoon'], faq: 'deployPlatoon', title: 'Divide el pelotón', text: 'Pulsa tu pelotón activado (flecha verde) y elige «Dividir pelotón»: se sustituye por tres escuadras iguales. Hace falta estar bajo Mando de Misión o Táctico: aquí ya hay un marcador de mando en su hex [30.2].', ptr: () => ({ units: [{ id: 'u4', label: 'Tu pelotón' }] }), done: (c) => !c.st.units.u4 || c.st.units.u4.loc !== 'map' } }],
        success: { title: '¡Pelotón dividido!', text: 'Ahora tienes tres escuadras en el hex. Pueden activarse y moverse por separado, cubrir más hexes y puntuar por separado si caen. Tres escuadras en el mismo hex bajo mando pueden volver a juntarse con «Juntar pelotón» [30.2].', more: ['Las escuadras tienen menos fuerza de fuego cada una que el pelotón, pero suman más objetivos.', 'Un pelotón impactado por segunda vez se divide solo en dos escuadras [22.1].'] } },
      brief: 'Reto práctico: tu pelotón (flecha verde) ya tiene un marcador de Mando de Misión en su hex. Dale una orden de Movimiento y divídelo en escuadras.' },
    { id: 'c6', ic: '⚔', title: 'Reto · Cuerpo a cuerpo', sum: 'Un pelotón y una ametralladora enemiga comparten hex: resuélvelo con una orden de Fuego (combate cuerpo a cuerpo).', scenario: 0, side: 'US', seed: 82,
      ch: { kind: 'blocks', setup: { units: { u4: { hex: 'H6' }, u14: { hex: 'H6' } } }, labels: ['Dar una orden de Fuego', 'Activar la unidad', 'Comenzar la orden', 'Combate cuerpo a cuerpo'],
        blocks: [{ order: 'Fuego', key: 'Fire', unit: 'u4', act: { type: 'melee', hl: ['melee'], faq: 'melee', title: 'Cuerpo a cuerpo', text: 'Con enemigos en tu hex no se dispara a distancia: pulsa tu pelotón y elige «Combate cuerpo a cuerpo». Se ignoran FP, defensa, alcance y cobertura: solo cuentan 2d10 (+1 dado si atacas con un pelotón) [34.2].', ptr: () => ({ units: [{ id: 'u4', label: 'Tu unidad' }] }), done: (c) => c.acts.some((a) => a.type === 'melee') } }],
        success: { title: '¡Combate resuelto!', text: 'Mira el Registro: ataque cuerpo a cuerpo y su efecto. El defensor elige cuál de sus unidades en el hex recibe el ataque; solo esa puede resultar afectada [34.2].', more: ['En cuerpo a cuerpo, reagrupar tiene −2 dados.', 'Para entrar en un hex con enemigos: infantería con Movimiento o Avance, cañones solo con Movimiento y vehículos solo con Asalto.'] } },
      brief: 'Reto práctico: tu pelotón (flecha verde) comparte hex con una ametralladora alemana: están en cuerpo a cuerpo. Dale una orden de Fuego y resuélvelo.' },
    { id: 'c7', ic: '🎯', title: 'Reto · Apoyo de mortero', sum: 'Juega una carta de Apoyo (mortero ligero): una unidad tuya hace de observador y la carta bombardea un hex enemigo.', scenario: 0, side: 'US', seed: 83,
      ch: { kind: 'blocks', setup: { units: { u4: { hex: 'F4' }, u14: { hex: 'H6', spent: true } } }, labels: ['Dar una orden de Apoyo', 'Jugar la carta de mortero'],
        blocks: [{ order: 'Apoyo', key: 'Asset', unit: 'u4', noActivate: true, len: 2, act: { type: 'playAsset', hl: ['playAsset'], faq: 'playAsset', title: 'Juega el mortero', text: 'Con la orden de Apoyo no hace falta activar nada: pulsa «Jugar apoyo», elige la carta de Mortero ligero, tu pelotón como observador (flecha verde) y el hex enemigo H6 como objetivo. El observador debe ver el hex y estar a 2–24 hexes [26.1, 33].', wiz: 'Elige tu pelotón como observador y el hex H6 como objetivo (flecha).', ptr: () => ({ units: [{ id: 'u4', label: 'Observador' }], hexes: [{ hex: 'H6', label: 'Objetivo' }] }), done: (c) => c.acts.some((a) => a.type === 'playAsset') } }],
        success: { title: '¡Bombardeo realizado!', text: 'Mira el Registro: primero se tira la precisión (dónde cae realmente el proyectil) y luego el bombardeo contra las unidades del hex. La carta se descarta y la orden de Apoyo termina sola [26, 33].', more: ['Las baterías pesadas usan un marcador de Mando como observador; el mortero ligero, una unidad de infantería fresca.', 'Los cohetes de humo y el Fate pueden mejorar la precisión.', 'El rival puede cancelar tu bombardeo con una carta de Contrabatería.'] } },
      brief: 'Reto práctico: tienes una carta de Mortero ligero. Tu pelotón (flecha verde) ve una ametralladora enemiga a distancia: dale una orden de Apoyo y bombardéala.' },
    { id: 'c8', ic: '🛡', title: 'Reto · Tanque contra blindado', sum: 'Dispara con tu Sherman contra un cañón de asalto alemán: elige la munición correcta (AP).', scenario: 0, side: 'US', seed: 84,
      ch: { kind: 'blocks', setup: { units: { u1: { hex: 'F4', column: false }, u12: { hex: 'H6', spent: true } } }, labels: ['Dar una orden de Fuego', 'Activar el tanque', 'Comenzar la orden', 'Disparar con munición AP'],
        blocks: [{ order: 'Fuego', key: 'Fire', unit: 'u1', act: { type: 'fire', hl: ['fire'], faq: 'fire', title: 'Dispara con AP', text: 'Pulsa tu tanque (flecha verde), «Disparar», elige el StuG (flecha en H6) y munición AP (perforante): es la que sirve contra vehículos. HE (explosiva) es mejor contra infantería y cañones con moral [34.1].', wiz: { ammo: 'Elige munición AP (perforante): es la adecuada contra blindados.' }, ptr: () => ({ units: [{ id: 'u1', label: 'Tu tanque' }], hexes: [{ hex: 'H6', label: 'StuG' }] }), done: (c) => c.acts.some((a) => a.type === 'fire' && a.unit === 'u1' && a.ammo === 'AP') } }],
        success: { title: '¡Disparo de tanque hecho!', text: 'Mira el Registro: la tirada contra la defensa del blindado depende del arco por el que se le ataca (frontal, lateral o trasero) y de la cobertura. Un impacto en un vehículo puede dejarlo inmovilizado o destruirlo [36].', more: ['Los vehículos tienen frente y arcos: girar (pivotar) para encarar al enemigo importa.', 'El humo del tanque puede tapar la línea de visión del rival.', 'Un cañón antitanque es difícil de ver y muy letal, pero casi no se mueve.'] } },
      brief: 'Reto práctico: tu Sherman (flecha verde) tiene un StuG alemán a tiro. Dale una orden de Fuego y dispáralo con munición AP.' },
    { id: 'c9', ic: '⚡', title: 'Reto · Fuego de oportunidad', sum: 'Juegas con Alemania: un pelotón enemigo se mueve a la vista de tu ametralladora y puedes dispararle mientras lo hace.', scenario: 0, side: 'GE', seed: 86,
      ch: { kind: 'blocks', react: true, setup: { init: 10, units: { u4: { hex: 'E4' }, u14: { hex: 'H6' } } }, labels: ['Reaccionar al movimiento rival'],
        script: [{ side: 'US', type: 'giveOrder', order: 'Move' }, { side: 'US', type: 'activate', unit: 'u4' }, { side: 'US', type: 'begin' }, { side: 'US', type: 'move', unit: 'u4', to: 'F4' }],
        pre: [{ type: 'opFire', title: 'Fuego de oportunidad', hl: ['opFire', 'passReaction'], faq: 'opFire', text: 'El pelotón enemigo acaba de gastar movimiento en F4, a la vista de tu ametralladora (flecha verde). Pulsa «Fuego de oportunidad», elige la MG y el objetivo (el pelotón enemigo) y la munición HE, mejor contra infantería. Si prefieres no disparar, «Pasar» [35.6].', wiz: 'Elige la MG, el hex F4 como objetivo y munición HE (la adecuada contra unidades con moral).', ptr: () => ({ units: [{ id: 'u14', label: 'Tu MG' }], hexes: [{ hex: 'F4', label: 'Enemigo' }] }), done: (c) => c.acts.some((a) => a.type === 'opFire' || a.type === 'passReaction') }],
        blocks: [], success: { title: '¡Reacción resuelta!', text: 'Has usado tu turno de reacción: el fuego de oportunidad se hace mientras el rival gasta movimiento, sin gastar tu orden. Cuesta iniciativa según el mando de tu unidad (gratis con Mando de Misión) y, si algún dado es ≤ ROF, la unidad queda Agotada [35.62, 35.63].', more: ['Una unidad agotada no puede volver a disparar en esa orden.', 'Con fuego de oportunidad el rival se lo piensa dos veces antes de cruzar terreno abierto.'] } },
      brief: 'Reto práctico (juegas con Alemania): el rival acaba de mover un pelotón a la vista de tu ametralladora. Dispárale con fuego de oportunidad.' },
    { id: 'c10', ic: '↩', title: 'Reto · Fuego de respuesta', sum: 'Juegas con Alemania: el rival acaba de disparar a tu ametralladora; devuelve el fuego.', scenario: 0, side: 'GE', seed: 86,
      ch: { kind: 'blocks', react: true, setup: { init: 10, units: { u4: { hex: 'F4' }, u14: { hex: 'H6' } } }, labels: ['Responder al fuego rival'],
        script: [{ side: 'US', type: 'giveOrder', order: 'Fire' }, { side: 'US', type: 'activate', unit: 'u4' }, { side: 'US', type: 'begin' }, { side: 'US', type: 'fire', unit: 'u4', target: 'H6', special: null }],
        pre: [{ type: 'returnFire', title: 'Fuego de respuesta', hl: ['returnFire', 'passReaction'], faq: 'returnFire', text: 'El pelotón enemigo (flecha) acaba de disparar a tu ametralladora. Pulsa «Fuego de respuesta», elige tu MG (flecha verde) y dispara al pelotón que ha disparado; o «Pasar» [34.3].', wiz: 'Elige tu MG y el hex F4 como objetivo; usa munición HE contra infantería.', ptr: () => ({ units: [{ id: 'u14', label: 'Tu MG' }], hexes: [{ hex: 'F4', label: 'Enemigo' }] }), done: (c) => c.acts.some((a) => a.type === 'returnFire' || a.type === 'passReaction') }],
        blocks: [], success: { title: '¡Respuesta dada!', text: 'El fuego de respuesta solo se puede hacer justo después de un ataque enemigo durante una orden de Fuego, con una unidad no agotada. Cuesta iniciativa según el mando de la unidad y, si algún dado ≤ ROF, la unidad queda Agotada [34.3, 34.32, 34.33].', more: ['Debe usar AP contra blindados y HE contra unidades con moral.', 'No se puede si el peón de iniciativa pasaría del «20» rival.'] } },
      brief: 'Reto práctico (juegas con Alemania): el rival acaba de disparar a tu ametralladora. Devuelve el fuego.' },
    { id: 'c11', ic: '🌫', title: 'Reto · Esconder una unidad', sum: 'Juegas con Alemania en el escenario 1: esconde una unidad bajo un marcador de avistamiento «Hidden».', scenario: 1, side: 'GE', seed: 2024,
      ch: { kind: 'blocks', autoPlace: true, setup: {}, labels: ['Esconder una unidad'],
        pre: [{ type: 'hide', title: 'Esconde una unidad', hl: ['hide'], faq: 'hide', text: 'Ya están desplegados los marcadores de avistamiento. Pulsa «Ocultar unidad», elige una unidad y un marcador «Hidden» (flecha): la unidad queda debajo y el rival solo ve el marcador. Los marcadores de avistamiento se revelan si les disparan o un enemigo entra en su hex o en uno adyacente; entonces la unidad aparece y está fresca [6.3, 6.5].', wiz: 'Elige la unidad y el marcador de avistamiento resaltados.', ptr: (c) => { const hs = []; for (const a of c.A.legal()) if (a.type === 'hide' && c.st.markers[a.marker] && c.st.markers[a.marker].hex && !hs.some((x) => x.hex === c.st.markers[a.marker].hex)) hs.push({ hex: c.st.markers[a.marker].hex, label: 'Hidden' }); return { hexes: hs.slice(0, 3) }; }, done: (c) => c.acts.some((a) => a.type === 'hide') }],
        blocks: [], success: { title: '¡Unidad escondida!', text: 'Tu unidad está bajo un marcador: el rival no sabe qué hay debajo ni si es un farol (hay marcadores «False Sighting»). Al revelarse, las unidades se colocan en ese hex frescas y no les afecta el ataque que reveló el marcador [6.4, 6.52].', more: ['Puedes revelar tú un marcador cuando quieras (por ejemplo, para activar una unidad oculta) [6.3].', 'Las unidades y fortificaciones «Hiding» se guardan fuera de la vista del rival [6.52].'] } },
      brief: 'Reto práctico (juegas con Alemania): ya están colocados tus marcadores de avistamiento. Esconde una unidad bajo uno de ellos.' },
    { id: 'c12', ic: '👁', title: 'Reto · Línea de visión', sum: 'Un edificio tapa la vista a una ametralladora enemiga: muévete a un hex desde el que la veas.', scenario: 0, side: 'US', seed: 85,
      ch: { kind: 'blocks', setup: { units: { u4: { hex: 'E5' }, u14: { hex: 'H6', spent: true } } }, labels: ['Dar una orden de Movimiento', 'Activar la unidad', 'Comenzar la orden', 'Moverte a un hex con visión'],
        blocks: [{ order: 'Movimiento', key: 'Move', unit: 'u4', act: { type: 'move', hl: ['move'], faq: 'move', title: 'Busca un hex con visión', text: 'Desde tu hex (flecha verde) no ves la ametralladora: el edificio marcado bloquea la línea de visión (los edificios son obstáculos). Pulsa tu pelotón, «Mover» y elige un hex señalado desde el que sí la veas [23.2].', wiz: { to: 'Elige un hex señalado («Ves la MG»): desde ahí la línea de visión no está bloqueada.' }, ptr: (c) => { const r = c.los(c.st.units.u4.hex, 'H6'); const hs = []; if (r && !r.los && r.blockedAt) hs.push({ hex: r.blockedAt, label: 'Bloquea' }); hs.push({ hex: 'H6', label: 'MG enemiga' }); if (!r || !r.los) for (const a of c.A.legal()) if (a.type === 'move' && (a.units || []).includes('u4') && a.to !== r.blockedAt && c.los(a.to, 'H6') && c.los(a.to, 'H6').los && hs.length < 4) hs.push({ hex: a.to, label: 'Ves la MG' }); return { units: [{ id: 'u4', label: 'Tu unidad' }], hexes: hs }; }, done: (c) => { const r = c.los(c.st.units.u4.hex, 'H6'); return !!(r && r.los); } } }],
        success: { title: '¡Ya la ves!', text: 'Desde tu nuevo hex la línea recta hasta la MG ya no pasa por el obstáculo: ahora podrías dispararle. La visión es recíproca: ella también te ve a ti, y los obstáculos (edificios, bosques…) la bloquean mientras que los estorbos solo la dificultan [23].', more: ['Pulsa un hex y mira la información: el panel indica si hay línea de visión y qué la bloquea.', 'Un estorbo (hindrance) no bloquea la vista, pero resta al disparo.'] } },
      brief: 'Reto práctico: una ametralladora enemiga está a 3 hexes, pero un edificio te tapa la vista. Muévete a un hex desde el que la veas.' },
    { id: 'c2', ch: { kind: 'rally', unit: 'u5', hex: 'D3', marker: 'Pinned/Immobilized' }, ic: '🩹', title: 'Reto · Reagrupar', sum: 'Un pelotón clavado en el suelo por un impacto (no puede mover). Dale una orden de Reagrupar y quítale el marcador.', scenario: 0, side: 'US', seed: 78,
      brief: 'Reto práctico: el pelotón de la flecha verde lleva un marcador de impacto «Pinned» (clavado): no puede moverse hasta quitárselo. Está en un bosque, que da cobertura. Dale una orden de Reagrupar y tira para retirar el marcador: necesitas sacar 8 o más con 2 dados.' },
  ];
  function prepare(S, cfg) { // monta la situación del reto (se llama al crear/recrear el estado)
    const g = GUIDED.find((x) => x.id === cfg.challenge); if (!g || !g.ch) return;
    if (g.ch.kind === 'blocks') {
      const st = g.ch.setup || {};
      for (const id in (st.units || {})) Object.assign(S.units[id], st.units[id]);
      for (const id in (st.markers || {})) { S.markers[id].loc = 'map'; S.markers[id].hex = st.markers[id]; }
      S.init = st.init != null ? st.init : cfg.side === 'US' ? 10 : -10;
      const R = global.FFEngine.require('./rules.js'), swap = (ns) => { for (const k of Object.keys(S)) delete S[k]; Object.assign(S, ns); };
      for (const sc of g.ch.script || []) {
        const la = R.legalActions(S, sc.side);
        const a = la.find((x) => x.type === sc.type && (sc.order == null || x.order === sc.order) && (sc.unit == null || x.unit === sc.unit || (x.units || []).includes(sc.unit)) && (sc.to == null || x.to === sc.to) && (sc.target == null || x.target === sc.target) && (sc.special === undefined || x.special === sc.special));
        if (!a) break;
        const r = R.apply(S, a); swap(r.state || r);
      }
      if (g.ch.autoPlace) {
        for (let i = 0; i < 400; i++) {
          const sd = R.toAct(S); if (!sd) break; const la = R.legalActions(S, sd);
          if (sd === cfg.side && la.some((x) => x.type === 'hide')) break;
          if (!la.length) break;
          const r = R.apply(S, la[0]); swap(r.state || r);
        }
      }
      return;
    }
    if (g.ch.kind === 'rally') { const u = S.units[g.ch.unit]; u.hex = g.ch.hex; u.hit = g.ch.marker; if (S.cup && S.cup[g.ch.marker] > 0) S.cup[g.ch.marker]--; S.init = cfg.side === 'US' ? 10 : -10; return; }
    S.units[g.ch.firer].hex = g.ch.from; S.units[g.ch.target].hex = 'H6'; S.units[g.ch.target].spent = true; // agotada: no puede reaccionar mientras te mueves
    S.init = cfg.side === 'US' ? 10 : -10; // el jugador empieza con la iniciativa
  }
  function startGuided(id) {
    const A = global.FFApp; if (!A) return; chState = null;
    const g = GUIDED.find((x) => x.id === id) || GUIDED[0];
    store.set('ff29.tut.seen', '{}');
    A.newGame({ scenario: g.scenario, mode: 'ai', side: g.side, level: 'easy', seed: g.seed, axis: 'A1', events: false, tutorial: g.id, challenge: g.ch ? g.id : undefined });
  }

  // ---- entrenador
  const seen = () => load('ff29.tut.seen', {});
  let ptr = null, chState = null;
  const coach = { key: null, sig: '', open: null, more: null, min: store.get('ff29.tut.min') === '1' };
  const ORDER_ES = { Advance: 'Avance', Assault: 'Asalto', Asset: 'Apoyo', Fire: 'Fuego', Move: 'Movimiento', Rally: 'Reagrupar', Sniper: 'Francotirador' };

  /** Qué ha hecho el jugador (para la lista de misiones). */
  function progress(A) {
    const G = A.G, me = G.cfg.side, acts = G.hist.slice(1, G.idx + 1).filter((e) => e.side === me && e.action).map((e) => e.action);
    const has = (...t) => acts.some((a) => t.includes(a.type));
    const S0 = G.hist[0].S, S = A.S(); const ctrl = (st) => Object.values(st.control || {}).filter((s) => s === me).length;
    const ctl = ctrl(S) > ctrl(S0), turn = S.turn !== S0.turn;
    if (chState && chState.id === G.cfg.tutorial) return chState.labels.map((l, i) => [l, i < chState.idx || chState.done]);
    if (G.cfg.tutorial === 'c2') return [
      ['Dar una orden de Reagrupar', acts.some((a) => a.type === 'giveOrder' && a.order === 'Rally')],
      ['Activar la unidad', has('activate')],
      ['Intentar reagrupar', has('rally')],
      ['Quitar el marcador de impacto', has('rally') && !(A.S().units.u5 || {}).hit],
    ];
    if (G.cfg.tutorial === 'c1') return [
      ['Dar una orden de Movimiento', acts.some((a) => a.type === 'giveOrder' && a.order === 'Move')],
      ['Activar la unidad', has('activate')],
      ['Moverla al hex señalado', has('move')],
      ['Dar una orden de Fuego', acts.some((a) => a.type === 'giveOrder' && a.order === 'Fire')],
      ['Disparar al enemigo', has('fire')],
    ];
    if (G.cfg.tutorial === 'g3') return [
      ['Colocar marcadores de avistamiento', has('placeMarker')],
      ['Ocultar unidades bajo ellos', has('hide')],
      ['Dar una orden', has('giveOrder')],
      ['Revelar un avistamiento o disparar', has('revealSighting', 'fire')],
      ['Terminar un turno (10 órdenes)', turn],
    ];
    return [
      ['Dar una orden', has('giveOrder')],
      ['Activar una unidad', has('activate')],
      ['Mover o avanzar', has('move', 'advance')],
      ['Disparar', has('fire')],
      ['Ganar el control de un objetivo', ctl],
      ['Terminar un turno (10 órdenes)', turn],
    ];
  }

  function situation(A) { const r = situationRaw(A); const g = GUIDED.find((x) => x.id === A.G.cfg.tutorial); const mine = A.G.hist.slice(1, A.G.idx + 1).some((e) => e.side === A.G.cfg.side && e.action); if (r && g && !mine && !r.pre && r.key !== 'ai') r.pre = g.brief; return r; }
  function situationRaw(A) {
    const G = A.G, st = A.S(), side = A.toAct(), me = G.cfg.side;
    if (st.phase === 'over') return { key: 'over', title: 'Fin de la partida', text: 'La partida ha terminado. Pulsa «Ver resultado». Cuando quieras, empieza otra en el menú: prueba otro escenario o sube la dificultad de la IA. ¡Y consulta 📖 Reglas para ir más a fondo!' };
    if (!side) return null;
    if (side !== me) { const g0 = GUIDED.find((x) => x.id === G.cfg.tutorial); if (g0 && g0.ch && g0.ch.kind === 'blocks') { const r0 = blockSit(A, g0, { o: st.order, ui: A.ui, st, me, L: [], T: new Set() }); if (r0 && /:done$/.test(r0.key)) return r0; } }
    if (side !== me) return { key: 'ai', title: 'Juega el rival', text: 'Espera a que la IA acabe su acción. Fíjate en qué orden da y en cuánta iniciativa gasta: el peón de iniciativa del panel se mueve hacia ti.', more: ['Si hace movimientos, la opción 👣 resalta por dónde ha pasado y qué ha disparado.', 'Cuando mueve a la vista de tus unidades, te ofrecerá la posibilidad de hacer Fuego de oportunidad.'] };
    const ui = A.ui, L = A.legal(), T = new Set(L.map((a) => a.type)), o = st.order, p = st.pending;
    const g = GUIDED.find((x) => x.id === G.cfg.tutorial);
    if (g && g.ch && (!p || g.ch.react)) { const r = (g.ch.kind === 'blocks' ? blockSit : g.ch.kind === 'rally' ? rallySit : challengeSit)(A, g, { T, L, o, ui, st, me }); if (r) return r; }
    if (st.phase === 'placement' && !ui.wiz) {
      const PL = T.has('placeMarker') || T.has('hide')
        ? { key: 'place:mark', title: 'Despliegue con unidades ocultas', text: 'Primero coloca marcadores de avistamiento sobre el mapa con «Colocar marcador» y después «Ocultar unidad»: elige qué unidad queda escondida bajo cada marcador. El rival solo verá el marcador, que puede esconder fuerzas o ser un señuelo [6].', more: ['Un marcador debe revelarse si recibe un ataque en su hex o si un enemigo entra en su hex o en uno adyacente [6.3].', 'Un marcador puede esconder fuerzas, una fortificación o ser un señuelo (False Sighting): el rival no lo sabe hasta que se revela [6.4].', 'Pulsa «Ocultar unidad» para asignar las unidades que te queden.'], hl: ['placeMarker', 'hide'] }
        : { key: 'place:deploy', title: 'Despliegue inicial', text: 'Coloca tus unidades en el mapa: pulsa «Desplegar», elige la unidad y un hex resaltado dentro de tu zona de despliegue. Cuando acabes, empezará la partida.', more: ['Piensa dónde te conviene tener cobertura y línea de visión sobre los objetivos.'], hl: ['deploy'] };
      return PL;
    }
    if (ui.wiz && ui.wiz.step) {
      const f = ui.wiz.step.field;
      const M = { unit: 'Pulsa sobre una de las unidades resaltadas en el mapa.', units: 'Pulsa sobre una de las unidades resaltadas en el mapa.', to: 'Pulsa sobre un hex resaltado para elegir el destino.', target: 'Pulsa sobre el objetivo resaltado.', hex: 'Pulsa sobre un hex resaltado.' };
      return { key: 'wiz', title: 'Elige en el mapa', text: (M[f] || 'Elige una de las opciones resaltadas en el mapa.') + ' Si te equivocas, usa «✕ Cancelar acción».', more: ['Solo se resaltan opciones legales.'] };
    }
    if (ui.wiz) return { key: 'wiz0', title: 'Acción en curso', text: 'Termina la acción que has empezado o cancélala con «✕ Cancelar acción».' };
    if (p) {
      const P = {
        opFire: { title: 'Fuego de oportunidad', text: 'El rival está gastando movimiento a la vista de tus unidades. Puedes disparar contra ella con una unidad sin agotar, o «Pasar».', more: ['Cuesta iniciativa si no tiene Mando de Misión (0 de iniciativa con Misión, 1 con Táctico, 2 Fuera de Mando).', 'Si algún dado ≤ ROF, tu unidad queda agotada.', 'Pasar no te cuesta nada.'], faq: 'opFire', hl: ['opFire', 'passReaction'] },
        returnFire: { title: 'Fuego de respuesta', text: 'El rival acaba de disparar. Puedes devolver el fuego con una unidad no agotada, o «Pasar».', more: ['Usa AP contra blindados y HE contra unidades con moral.', 'Cuesta iniciativa según el mando de la unidad.'], faq: 'returnFire', hl: ['returnFire', 'passReaction'] },
        sniperTarget: { title: 'Francotirador', text: 'Elige el marcador de mando enemigo al que quieres disparar con el francotirador.', faq: 'sniperTarget' },
        meleeTarget: { title: 'Cuerpo a cuerpo: elige defensor', text: 'Hay enemigos en un hex con tus unidades. Eliges cuál de ellas defiende; solo esa puede resultar afectada por el ataque [34.2].', faq: 'meleeTarget' },
        sniperResponse: { title: 'Francotirador enemigo', text: 'El francotirador enemigo ha apuntado a uno de tus marcadores de mando. Elige: perderlo o bajar en 1 tu nivel de mando [21.12c].' },
        airSecond: { title: 'Apoyo aéreo: segunda pasada', text: 'Se te ofrece una segunda pasada de tu apoyo aéreo. Lee el mensaje de la barra inferior para ver las opciones y pulsa ❓ FAQ si quieres la regla.', faq: 'airSecond' },
        letsGo: { title: 'Carta «¡Vamos!»', text: 'Se te ofrece una opción de la carta jugada. Lee el mensaje de la barra inferior y elige; ❓ FAQ explica la regla.', faq: 'letsGo' },
        event: { title: 'Evento del escenario', text: 'Ha ocurrido un evento del escenario. Lee el mensaje de la barra inferior y elige una de las opciones.' },
        eventChoice: { title: 'Evento del escenario', text: 'Ha ocurrido un evento del escenario. Lee el mensaje de la barra inferior y elige una de las opciones.' },
        smokePlace: { title: 'Granadas de humo', text: 'Coloca los marcadores de humo en los hexes resaltados y pulsa «Terminar de colocar humo» cuando quieras. El humo dificulta la línea de visión.', faq: 'airBarrage', hl: ['smokePlace', 'smokeDone'] },
      }[p.type];
      return Object.assign({ key: 'pend:' + p.type, title: 'Reacción', text: 'Se te ofrece una reacción. Lee el mensaje de la barra inferior; ❓ FAQ explica las reglas.' }, P || {});
    }
    if (!o) {
      const extra = (T.has('placeCommand') ? ['Antes de dar la orden puedes «Colocar mando»: pon un marcador de Mando sobre tus unidades; las unidades con Mando de Misión se activan gratis [4.2, 4.32].'] : [])
        .concat(T.has('revealSighting') ? ['Puedes «Revelar avistamiento» cuando quieras [6.3]; es obligatorio si le impacta un ataque o un enemigo llega a su hex o a uno adyacente.'] : [])
        .concat(T.has('fateReroll') ? ['«Repetir tirada (Destino)»: repite la última tirada de dados, pero cedes el Destino al rival [9.1].'] : []);
      return { key: 'giveOrder', title: 'Tienes la iniciativa: da una orden', text: 'Pulsa «Dar orden» y elige un cubo de la matriz. El número de su fila es la iniciativa que pagas, y decide qué órdenes puedes dar [30].',
        more: ['Cuanto más alta la fila, más iniciativa gastas de golpe.', 'Objetivo de esta partida: controlar más objetivos (hexes con borde rojo) que el rival cuando acabe. Lo normal al principio es acercar tus unidades con Movimiento o Avance.'].concat(extra),
        hl: ['giveOrder'].concat(T.has('placeCommand') ? ['placeCommand'] : []), faq: 'giveOrder' };
    }
    const name = ORDER_ES[o.name] || o.name;
    const actv = Object.values(st.units).filter((u) => u.side === me && u.activated && u.loc === 'map').length;
    if (o.stage === 'prep') {
      return { key: 'prep:' + o.name + ':' + Math.min(actv, 1), title: `Orden de ${name}: prepara las unidades`,
        text: actv ? `Ya tienes ${actv} unidad${actv > 1 ? 'es' : ''} activada${actv > 1 ? 's' : ''}. Activa más o pulsa «Comenzar orden» para ejecutarla.` : 'Pulsa una unidad tuya en el mapa y elige «Activar». Solo las unidades activadas podrán actuar en esta orden. Después pulsa «Comenzar orden».',
        ptr: actv ? null : (() => { const a = L.find((x) => x.type === 'activate' && x.unit); return a ? { units: [{ id: a.unit, label: 'Activa una' }] } : null; })(),
        more: ['Activar cuesta iniciativa: 0 con Mando de Misión, 1 con Táctico, 2 Fuera de Mando [30.1].', 'Si tienes un pelotón activado, puedes dividirlo en tres escuadras («Dividir pelotón») antes de empezar [30.21].', 'Puedes activar el mismo pelotón o escuadra en varias órdenes del mismo turno.'], hl: ['activate', 'begin'], faq: 'activate' };
    }
    const ACT = {
      Move: { text: 'Pulsa una unidad activada y elige «Mover»; después el hex de destino. Gasta PM según el terreno. Cada gasto puede provocar Fuego de oportunidad del rival. Pulsa «Unidad terminada» cuando acabes con una unidad.', more: ['Recuerda: tus unidades se activan y desactivan en cada orden.', 'Cuando hayas terminado con todas, pulsa «Terminar orden».'], hl: ['move', 'pivot', 'doneUnit', 'endOrder'], faq: 'move' },
      Assault: { text: 'Igual que Movimiento pero con la mitad de PM; los vehículos pueden entrar en cuerpo a cuerpo. Pulsa «Mover» sobre una unidad activada.', hl: ['move', 'doneUnit', 'endOrder'], faq: 'move' },
      Advance: { text: 'Pulsa una unidad activada y elige «Avanzar»: entra en un hex adyacente y se detiene. Ideal para acercarte a un objetivo sin gastar mucha iniciativa.', hl: ['advance', 'endOrder'], faq: 'advance' },
      Fire: { text: 'Pulsa una unidad activada y elige «Disparar»; después el objetivo. Cada unidad dispara una vez. Tras el disparo el rival puede responder.', more: ['Cuanto más cerca esté el objetivo y menos cobertura tenga, mejor.', 'HE contra infantería, AP contra vehículos.'], hl: ['fire', 'endOrder'], faq: 'fire' },
      Rally: { text: 'Pulsa una unidad con marcador de impacto y elige «Reagrupar». Se quita el marcador si sacas lo bastante.', hl: ['rally', 'endOrder'], faq: 'rally' },
      Asset: { text: 'Elige una carta de tu mano para jugarla (un apoyo por orden) o termina la orden.', hl: ['playAsset', 'endOrder'], faq: 'playAsset' },
    }[o.name] || { text: 'Usa las unidades activadas y termina la orden cuando acabes.', hl: ['endOrder'] };
    const only = L.length > 0 && L.every((a) => ['endOrder', 'placeCommand'].includes(a.type));
    return Object.assign({ key: 'act:' + o.name + (only ? ':end' : ''), title: `Orden de ${name}` }, ACT, only ? { text: 'Ya no queda nada más por hacer con las unidades en esta orden: pulsa «Terminar orden».', hl: ['endOrder'] } : {});
  }

  /** Retos por bloques (c3+): lista de pasos deducida del estado real; cada bloque = una orden con su acción. */
  function blockSit(A, g, X) {
    const { o, ui, st, me } = X, c = g.ch, G = A.G;
    const acts = G.hist.slice(1, G.idx + 1).filter((e) => e.side === me && e.action).map((e) => e.action);
    const losFn = (a, b) => { try { const E = global.FFEngine; return E.require('./los.js').hasLOS(E.require('./core.js').getMap(st), a, b, { terrainOnly: false, smoke: {} }); } catch (e) { return null; } };
    const ctx = { A, st, me, ui, o, acts, los: losFn };
    const w = ui.wiz && ui.wiz.step ? ui.wiz.step.field : null;
    const label = (i) => c.labels[Math.min(i, c.labels.length - 1)];
    let base = 0; const mk = (off, key, title, text, extra) => { const n = Math.min(base + off, c.labels.length - 1); chState = { id: g.id, labels: c.labels, idx: n, done: false }; return Object.assign({ key: g.id + ':' + key, title: `Paso ${n + 1} · ${title}`, text }, extra); };
    for (const pre of c.pre || []) {
      if (!pre.done(ctx)) return mk(0, 'pre', pre.title, w && pre.wiz ? pre.wiz : pre.text, { ptr: pre.ptr(ctx), hl: pre.hl, faq: pre.faq });
      base++;
    }
    for (const b of c.blocks) {
      const u = st.units[b.unit]; const actDone = b.act ? b.act.done(ctx) : false, prepDone = b.prep ? b.prep.done(ctx) : false;
      const blockDone = b.activateOnly ? !!(u && u.activated) : b.act ? actDone : prepDone;
      const len = b.len || (b.activateOnly ? 2 : b.act ? 4 : 3);
      if (blockDone) { base += len; continue; }
      const mePtr = { units: [{ id: b.unit, label: 'Tu unidad' }] };
      if (!o) return mk(0, 'order', `Orden de ${b.order}`, `Pulsa «Dar orden» y elige un cubo cuya orden sea «${b.order}».`, { ptr: mePtr, hl: ['giveOrder'], faq: 'giveOrder' });
      if (o.name !== b.key) return mk(0, 'wrong', 'No es la orden del reto', `Para este reto necesitas una orden de ${b.order}. Pulsa ↶ Deshacer para volver a elegir, o «Terminar orden» y seguir.`, { hl: ['endOrder'] });
      if (o.stage === 'prep') {
        if (u && !u.activated) return mk(1, 'act', 'Activa la unidad', 'Pulsa tu unidad (flecha verde) y elige «Activar»: solo las unidades activadas pueden actuar. Cuesta iniciativa según su mando.', { ptr: mePtr, hl: ['activate'], faq: 'activate' });
        if (b.prep) return mk(2, 'prep', b.prep.title, b.prep.text, { ptr: b.prep.ptr(ctx), hl: b.prep.hl, faq: b.prep.faq });
        return mk(2, 'begin', 'Comenzar la orden', 'Pulsa «Comenzar orden».', { hl: ['begin'], ptr: mePtr });
      }
      if (b.act) return mk(b.noActivate ? 1 : 3, 'do', b.act.title, (b.act.wiz && typeof b.act.wiz === 'object' ? b.act.wiz[w] : w && b.act.wiz) || b.act.text, { ptr: b.act.ptr(ctx), hl: b.act.hl, faq: b.act.faq });
      return mk(len - 1, 'end', 'Terminar la orden', 'Pulsa «Terminar orden».', { hl: ['endOrder'] });
    }
    chState = { id: g.id, labels: c.labels, idx: c.labels.length, done: true };
    return { key: g.id + ':done', title: c.success.title, text: c.success.text, more: c.success.more };
  }

  /** Reto «Reagrupar»: quitar un marcador de impacto con la orden Reagrupar (36). */
  function rallySit(A, g, X) {
    const { o, ui, st, me } = X, c = g.ch, u = st.units[c.unit];
    const tried = A.G.hist.slice(1, A.G.idx + 1).some((e) => e.side === me && e.action && e.action.type === 'rally' && e.action.unit === c.unit);
    if (!u || u.loc !== 'map') return { key: 'c2:lost', title: 'Reto interrumpido', text: 'La unidad ya no está en el mapa. Pulsa ↶ Deshacer o vuelve a empezar el reto desde 🎓 Tutorial.' };
    if (tried && !u.hit) return { key: 'c2:done', title: '¡Reto superado!', text: 'Has quitado el marcador: el pelotón vuelve a ser una unidad normal y puede moverse y disparar. Mira el Registro para ver la tirada: 2 dados contra el número de reagrupamiento del marcador.', more: ['Modificadores: +1 dado por cobertura de 1 o más, +1 dado si hay un mando amigo en el hex, −2 dados en cuerpo a cuerpo [36].', 'Si hubiera sido un marcador con número rojo, fallar la tirada habría eliminado la unidad.'] };
    const ptr = { units: [{ id: c.unit, label: 'Con impacto' }] };
    if (!o) return { key: 'c2:order' + (tried ? ':retry' : ''), title: tried ? 'No ha salido: inténtalo otra vez' : 'Paso 1 · Orden de Reagrupar', ptr, hl: ['giveOrder'], faq: 'giveOrder',
      text: tried ? 'La tirada no ha bastado y el marcador sigue ahí. Da otra orden de Reagrupar y vuelve a intentarlo (o pulsa ↶ Deshacer para repetir la tirada).' : 'Pulsa «Dar orden» y elige un cubo cuya orden sea «Reagrupar» (la de la fila 3 es la más barata).',
      more: ['Reagrupar es la única forma de quitar un marcador de impacto; mientras lo tenga, una unidad no puede mover (Pinned) o disparar según el marcador.'] };
    if (o.name !== 'Rally') return { key: 'c2:wrong:' + o.name, title: 'No es la orden del reto', text: 'Para este reto necesitas una orden de Reagrupar. Pulsa ↶ Deshacer para volver a elegir, o «Terminar orden» y seguir.', hl: ['endOrder'] };
    if (o.stage === 'prep') return u.activated
      ? { key: 'c2:begin', title: 'Paso 3 · Comenzar la orden', text: 'La unidad ya está activada. Pulsa «Comenzar orden».', hl: ['begin'], ptr }
      : { key: 'c2:act', title: 'Paso 2 · Activa la unidad', text: 'Pulsa el pelotón con la flecha verde y elige «Activar». Cuesta iniciativa según su mando.', hl: ['activate'], ptr, faq: 'activate' };
    if (u.done || tried) return { key: 'c2:end', title: 'Terminar la orden', text: 'Ya has hecho la tirada. Pulsa «Terminar orden».', hl: ['endOrder'] };
    return { key: 'c2:rally', title: 'Paso 4 · Reagrupar', text: 'Pulsa el pelotón (flecha verde) y elige «Reagrupar». Se tiran 2 dados (de un tamaño que depende de la cobertura y del mando) y el marcador se retira si la suma llega a su número de reagrupamiento [36].', ptr, hl: ['rally'], faq: 'rally', more: ['Aquí el pelotón está en un bosque (cobertura ≥ 1): +1 dado.', 'Solo puedes intentarlo una vez por orden; si falla, da otra orden de Reagrupar.'] };
  }

  /** Pasos del reto «Mover y disparar», deducidos del estado real (no hay guion fijo: si te desvías, se adapta). */
  function challengeSit(A, g, X) {
    const { T, o, ui, st, me } = X, c = g.ch, u = st.units[c.firer], t = st.units[c.target];
    const fired = A.G.hist.slice(1, A.G.idx + 1).some((e) => e.side === me && e.action && e.action.type === 'fire' && e.action.unit === c.firer);
    if (fired) return { key: 'ch:done', title: '¡Reto superado!', text: 'Has movido y disparado. Mira el Registro (pestaña de la derecha) para ver la tirada: ataque contra defensa y el efecto. Ahora puedes seguir jugando esta partida libremente, o probar las partidas guiadas desde 🎓 Lecciones.', more: ['Si el rival ha sobrevivido, la unidad tendrá un marcador de impacto o ninguno: depende del resultado de los dados.', 'Recuerda: ataque = 2d10 + FP; defensa = defensa + cobertura + 2d10 [34.14].'] };
    if (!u || u.loc !== 'map') return { key: 'ch:lost', title: 'Tu pelotón ha caído', text: 'El enemigo te ha disparado al moverte (fuego de oportunidad) y tu pelotón ha sufrido un segundo impacto: se sustituye por escuadras o desaparece. Pulsa ↶ Deshacer para volver atrás y probar otra vez, o sigue jugando con lo que queda.', more: ['Así funciona el fuego de oportunidad [35.6]: cada paso a la vista del enemigo le da una oportunidad de disparar.', 'Si repites el reto, la tirada puede salir distinta.'] };
    if (!t || t.loc !== 'map') return { key: 'ch:tdead', title: 'Enemigo eliminado', text: 'El enemigo ya no está en el mapa. Puedes seguir jugando libremente.' };
    const me1 = [{ id: c.firer, label: 'Tu unidad' }], arrived = u.hex === c.to, want = o ? (o.name === 'Move' || o.name === 'Fire' ? o.name : (arrived ? 'Fire' : 'Move')) : (arrived ? 'Fire' : 'Move'), wantEs = ORDER_ES[want], w = ui.wiz && ui.wiz.step ? ui.wiz.step.field : null;
    const enemy = [{ hex: t.hex, label: 'Enemigo' }];
    if (!o) return { key: 'ch:order:' + want, title: arrived ? 'Paso 6 · Orden de Fuego' : 'Paso 1 · Orden de Movimiento', ptr: { units: me1 }, hl: ['giveOrder'], faq: 'giveOrder',
      text: arrived ? 'Ya estás en posición: ves al enemigo sin obstáculos y está a tiro. Pulsa «Dar orden» y elige un cubo cuya orden sea «Fuego».' : 'Tu unidad (flecha verde) no ve al enemigo: hay un obstáculo en medio. Pulsa «Dar orden» y elige un cubo cuya orden sea «Movimiento».',
      more: ['La fila del cubo es la iniciativa que gastas. Elige una fila barata: aquí no hace falta más.'] };
    if (o.name !== 'Move' && o.name !== 'Fire') return { key: 'ch:wrong:' + o.name, title: 'No es la orden del reto', text: `Para este reto necesitas una orden de ${arrived ? 'Fuego' : 'Movimiento'}. Pulsa ↶ Deshacer para volver a elegir, o «Terminar orden» y seguir.`, hl: ['endOrder'] };
    if (o.stage === 'prep') return u.activated
      ? { key: 'ch:begin', title: `Paso ${want === 'Fire' ? 8 : 3} · Comenzar la orden`, text: 'Tu unidad ya está activada (ficha volteada). Pulsa «Comenzar orden».', hl: ['begin'], ptr: { units: me1 } }
      : { key: 'ch:act', title: `Paso ${want === 'Fire' ? 7 : 2} · Activa la unidad`, text: 'Pulsa tu unidad (flecha verde) y elige «Activar»: solo las unidades activadas pueden actuar.', hl: ['activate'], ptr: { units: me1 }, faq: 'activate', more: ['Activar cuesta iniciativa según el mando: 0, 1 o 2.'] };
    if (want === 'Move') {
      if (w === 'to' || w === 'hex') return { key: 'ch:to', title: 'Elige el hex señalado', text: 'Pulsa el hex de la flecha verde: desde ahí verás al enemigo sin obstáculos y estará a distancia de tiro.', ptr: { hexes: [{ hex: c.to, label: 'Destino' }] } };
      if (arrived) return { key: 'ch:moved', title: 'Paso 5 · ¡En posición!', text: 'Bien: ya estás donde querías. Pulsa «Unidad terminada» y después «Terminar orden». Luego darás una orden de Fuego.', hl: ['doneUnit', 'endOrder'] };
      return { key: 'ch:move', title: 'Paso 4 · Muévete', text: 'Pulsa tu unidad, elige «Mover» y después el hex señalado. Cada paso gasta puntos de movimiento según el terreno.', ptr: { units: me1, hexes: [{ hex: c.to, label: 'Destino' }] }, hl: ['move'], faq: 'move' };
    }
    if (w === 'target') return { key: 'ch:tgt', title: 'Elige el objetivo', text: 'Pulsa al enemigo (flecha verde).', ptr: { hexes: enemy } };
    return { key: 'ch:fire', title: 'Paso 9 · ¡Fuego!', text: 'Activa y comienza la orden si hace falta; después pulsa tu unidad, elige «Disparar» y luego al enemigo (flecha verde).', ptr: { units: me1, hexes: enemy }, hl: ['fire'], faq: 'fire', more: ['Antes de tirar, la ventana te muestra los modificadores: alcance, cobertura y estorbos.'] };
  }

  function ensureEl() {
    let el = document.getElementById('coach');
    if (!el) { el = h('div', { id: 'coach' }); const st = document.getElementById('stage'); if (!st) return null; st.append(el); }
    return el;
  }
  function removeEl() { const el = document.getElementById('coach'); if (el) el.remove(); coach.key = null; coach.sig = ''; }

  function update() {
    const A = global.FFApp;
    if (!A || !A.G || !A.G.cfg || !A.G.cfg.tutorial) { removeEl(); ptr = null; return; }
    let sit; try { sit = situation(A); } catch (e) { console.warn('coach', e); sit = null; }
    const el = ensureEl(); if (!el) return;
    ptr = sit && sit.ptr ? { units: sit.ptr.units || [], hexes: sit.ptr.hexes || [] } : null;
    if (!sit) { el.style.display = 'none'; return; }
    el.style.display = '';
    const prog = progress(A), S = seen();
    if (coach.key !== sit.key) { if (coach.key) { S[coach.key] = 1; store.set('ff29.tut.seen', JSON.stringify(S)); } coach.key = sit.key; coach.more = null; }
    const more = coach.more == null ? (!S[sit.key] && global.innerWidth > 900) : coach.more;
    const sig = [sit.key, sit.text, !!sit.pre, more, coach.min, prog.map((x) => (x[1] ? 1 : 0)).join('')].join('|');
    if (sig !== coach.sig) {
      coach.sig = sig; el.replaceChildren(); el.className = coach.min ? 'min' : '';
      if (coach.min) { el.append(h('button.chip', { title: 'Mostrar el entrenador', onclick: () => { coach.min = false; store.set('ff29.tut.min', '0'); update(); } }, '🎓 Entrenador')); }
      else {
        el.append(h('div.ch', h('b', '🎓 ' + sit.title), h('button.ghost', { title: 'Minimizar', onclick: () => { coach.min = true; store.set('ff29.tut.min', '1'); update(); } }, '–')));
        const wide = global.innerWidth > 900;
        if (sit.pre && (wide || more)) el.append(h('p.pre', sit.pre));
        el.append(h('p', sit.text));
        if ((sit.more && sit.more.length) || (sit.pre && !wide)) {
          if (more && sit.more) el.append(h('ul', sit.more.map((x) => h('li', x))));
          el.append(h('div.cb', h('button.ghost', { onclick: () => { coach.more = !more; coach.sig = ''; update(); } }, more ? 'Menos ▲' : 'Más ▾'), sit.faq ? h('button.ghost', { onclick: () => A.faq({ type: sit.faq }) }, '❓ Regla') : null));
        } else if (sit.faq) el.append(h('div.cb', h('button.ghost', { onclick: () => A.faq({ type: sit.faq }) }, '❓ Regla')));
        if (wide || more) el.append(h('div.mis', h('b', 'Misiones'), prog.map(([t, ok]) => h('span', { class: ok ? 'ok' : '' }, (ok ? '✓ ' : '○ ') + t))));
        el.append(h('div.cb', h('button.ghost', { onclick: open }, '📚 Lecciones')));
      }
    }
    // resalta los botones útiles (la barra de acciones se reconstruye en cada refresh)
    document.querySelectorAll('#prompt .coach-hl').forEach((b) => b.classList.remove('coach-hl'));
    (sit.hl || []).forEach((t) => document.querySelectorAll(`#prompt button[data-t="${t}"]`).forEach((b) => b.classList.add('coach-hl')));
  }

  global.FFTutorial = { open, startGuided, update, LESSONS, GUIDED, situation, prepare, pointers: () => ptr };
})(window);


/* ===== app.js ===== */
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

