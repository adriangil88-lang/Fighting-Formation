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
