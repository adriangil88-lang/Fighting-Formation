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
