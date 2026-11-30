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
