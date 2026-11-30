# FF:29 — Playbook: reglas exclusivas, discrepancias con data/ y casos de test

Fuente: `5f143d98-FF-29_Playbook.pdf` (texto en scratchpad/playbook.txt; imágenes de págs. 8-9 revisadas). Las reglas del Playbook ("Exclusive Rules") prevalecen sobre las del Rulebook ("Core Rules") (pág. 2).
Referencias cruzadas: engine/terrain.js, engine/assets.js, engine/tables.js, engine/units.json, data/scenarios/s0..s13.json, PDF de escenarios (imágenes de las págs. de fuerzas 3-30 revisadas contador a contador).

Resumen de alcance: el Playbook NO contiene órdenes de batalla por escenario (su "Order of Battle" es la organización histórica real de la 29ª ID y las "Historical Notes" son narrativa). Los hechos por escenario salen del PDF de escenarios; la sección 2 es el resultado de contrastar los JSON con esas páginas.

---------------------------------------------------------------------------
## 1. Reglas que el Playbook añade o aclara

### 41. GENERAL
**41.11 Comm Trench markers**: "This game has two Comm Trench markers, used only in scenario 7." (El escenario 7 sólo representa UNO en su caja de fuerzas: ver 2.D.)
**41.12 Inside Crater markers**: doce marcadores, sólo escenario 8 [42.42].
**41.13 Breach markers**: dos tipos: Bocage Breach [42.12] y Obstacle Breach [42.81].
Componentes: 55 cartas = 54 de activos + carta Fate. Dados: 10 (2 de d6, d8, d10, d12, d20). 10 cubos de madera y un peón.

**41.21 White Phosphorus (WP)** — texto exacto:
> "Whenever the US player would place a "5" Smoke marker in a hex (whether by play of an Asset card or use of a Special Action), they have the option of placing a "2" Smoke marker instead. If they do, they make an immediate 11-FP HE attack in that hex. No cover or die modifiers of any kind apply to this attack."
Implementar: sólo EE.UU.; el marcador "2" es la cara débil de Smoke (los marcadores tienen caras 5 / 2). La decisión WP debe tomarse al anunciar la carta (45.8/45.11/45.12: "If the US player intends to use White Phosphorus [41.21], that decision must also be made at this point", antes de que el rival decida cancelar con Counterbattery). El ataque afecta a TODAS las unidades del hex (amigas y enemigas), HE, FP 11, sin cover ni modificadores de dados (2d10 normales, sin hindrance). Se aplica también a "Smoke Grenades" (45.15: "exception: White Phosphorus"; ahí cada marcador "5" puede cambiarse por "2"+ataque) y a la acción especial Smoke 44.5 ("exception: White Phosphorus [41.21]"; el ataque de fuego "ends with no further effect").

**41.22 Piper Cubs** — texto exacto:
> "Whenever the US player plays any "Battery" Asset card, if the Air Support marker is on the US side they may place the Spotting Round marker into any hex of the map (instead of the hex having to be within LOS of a friendly Command marker)."
Implementar: "Battery" = carta cuyo título contiene la palabra Battery (Light/Medium/Heavy/Super Heavy/Mortar Battery). NO aplica a Light Mortars, Fighter, Fighter Bomber. Sólo si la marca Air Support está cara EE.UU. Es opcional. (El resto de mecánicas [20-26] sin cambios.)

**41.31 Support** (tres órdenes): "Division" 4 cartas a EE.UU. / 3 a Alemania; "Regiment" 3 / 2; "Battalion" 2 / 1. Ya en tables.js `SUPPORT_DRAW` (OK).
Posición en la matriz (notas de diseño): US Assault cuesta más que Move/Advance; US Move cuesta algo más que el alemán; US Rally es más fácil que el alemán; US obtiene activos con más facilidad. tables.js ORDER_MATRIX cumple todo (US: Assault 7, Advance 5, Move 4, Rally 3; GE: Assault 5, Advance 6, Move 3, Rally 4).
Notas de diseño con relevancia numérica: moral de infantería US "ligeramente inferior activada y/o superior inactiva"; mayor FP US (BAR inherente).

### 42. TERRENO (todas las reglas de terreno específicas de FF:29)
**42.1 BOCAGE** (terreno de HEXSIDE)
- Leg: +2 al cruzar. Track: +6 y Bog Check al cruzar. Wheel: impasable (salvo a lo largo de carretera).
- Cover: ninguna; o 4 si un ataque de fuego directo cruza un hexside de bocage al entrar en el hex objetivo.
- LOS: 5 hindrance (sólo si el hexside NO es uno de los seis que forman el hex del observador o el del objetivo).
**42.11 Bog Check** (texto exacto): "Whenever a tracked vehicle crosses a bocage hexside (including during an Advance order), its owner must immediately—before any Op Fire or other reaction is made in the hex it would be entering—draw at random one hit marker from the cup:
- If it shows "Immobilized" on its vehicle side, place it on that vehicle in the hex it was attempting to leave, where it must end its movement. If this was during a Move or Assault order, the MPs were considered to have been spent so Op Fire by the opponent is allowed.
- If "Immobilized" is not drawn, put the hit marker back in the cup. The vehicle successfully crosses the bocage into the intended hex."
Implementar: el vehículo NO entra en el hex destino si queda inmovilizado (el marcador va sobre él en el hex de origen); se aplica también en Advance; el Op Fire se resuelve DESPUÉS del bog check. Probabilidad de Immobilized: ver casos de test TC-14 (20 de 78 marcadores según el vmod; NO verificado contra el reglamento impreso). El marcador Immobilized sirve como hit marker normal (el vehículo ahora tiene hit; otro impacto lo elimina) — la regla sólo dice "place it on that vehicle".
**42.12 Breaching Bocage**: "During a Move order (only), the active player may discard an asset card. If they do, an activated tracked vehicle may spend all of its available movement points (exception: it may spend 1 MP to first pivot in place) to cross a Bocage hexside. If the vehicle isn't immobilized due to the Bog Check (above), place a Bocage Breach marker onto the hexside crossed. For the rest of the game, that hexside is considered to be clear instead of bocage for all movement (but not LOS or cover) purposes."
Implementar: sólo orden Move; descarta 1 carta de activos (cualquiera); vehículo oruga activado; gasta TODOS los MP disponibles (permite 1 MP previo de pivote); sin Immobilized => marcador de brecha en el hexside; después el hexside cuesta como "clear" para movimiento (pero sigue siendo bocage para LOS y cover). Si queda inmovilizado no hay marcador.
**42.2 BRIDGE**: sin efecto (decoración).
**42.3 COMMUNICATION TRENCH**: Leg 2 (ver abajo), Track y Wheel impasable, Cover 3; 6 vs barrages; LOS clear.
**42.31 Connected Trenches**: "A leg unit may move along a trench—that is, cross a hexside containing a trench—by paying only 1 MP (instead of 2) and ignoring any Mines, Roadblock or Wire in both hexes as well as any other terrain along that hexside."
**42.4 CRATERS**: Leg 1; Track 2 + Bog Check; Wheel 3 + Bog Check; Cover 0, o -1 si la unidad está activada para Move o Assault; LOS clear (ver 42.42).
**42.41 Bog Check (cráteres)**: "Whenever a vehicle enters a craters hex (including during an Advance order, and even if traveling along a road), its owner must immediately—before any Op Fire or other reaction is made in the hex—draw one hit marker at random from the cup: if "Immobilized" (vehicle side): place it on that vehicle in the crater hex, where it must end its movement; otherwise put it back: the vehicle successfully navigates the level ground around the craters." (Aquí el vehículo SÍ entra al hex, a diferencia del bocage. Se aplica a cualquier vehículo, oruga o rueda, incluso por carretera.)
**42.42 Inside a Crater**: "If activated for a Move or Assault order, an Infantry unit (only) in a crater hex may spend 2 MPs to physically enter or leave crater cover. An infantry unit activated for an Advance order may freely enter or leave crater cover: it cannot do both in the same order. If a unit enters crater cover in this manner, place an Inside Crater marker atop it; if leaving crater cover, remove the Inside Crater marker. A unit underneath an Inside Crater marker has no LOS to any hex other than its own (and vice versa) and is unaffected by all direct fire attacks into its hex." (No dice cover; no afecta a barrages ni melee.) Sólo escenario 8, 12 marcadores.
**42.5 FIELD**: Leg 1½, Track 1, Wheel 2½, Cover 0, LOS 3 hindrance.
**42.6 RAILWAY**: sin efecto. 
**42.7 STREAM** (hexside): Leg +3, Track +6, Wheel +9 al cruzar; Cover ninguna; LOS clear.
**42.8 TANK OBSTACLE** (hexside): Leg +1; Track y Wheel impasable; Cover ninguna, o 1 si un ataque de fuego directo cruza el hexside al entrar en el hex objetivo; LOS 2 hindrance (sólo si el hexside no es uno de los seis del hex del observador o del objetivo).
**42.81 Breaching Tank Obstacles**: "During a Move order (only), the active player may discard an asset card. If they do, an activated tracked vehicle or Engineer infantry may spend all of its available movement points (exception: the vehicle may spend 1 MP to first pivot in place) to place an Obstacle Breach marker onto a tank obstacle hexside of its hex. For the rest of the game, that hexside is considered to be clear instead of a tank obstacle for all movement (but not LOS or cover) purposes."
Implementar: a diferencia de 42.12, el marcador se coloca en un hexside DEL HEX ACTUAL (no se cruza), sin bog check, y lo pueden hacer vehículos de oruga O infantería Engineer. Escenario 8 empieza con 2 marcadores Obstacle Breach ya colocados "across any two tank obstacle hexsides" (jugador EE.UU.).
**42.9 WOODS**: Leg 2. Track: impasable si el punto central del hex está sobre arte de bosque (salvo entrar/salir por carretera [24.8]); si no, 2. Wheel: igual pero 3. Cover 2. LOS obstacle; crea un hex ciego.
**42.91 Air Bursts**: "The target number of any artillery barrage (only – never an aircraft barrage) against a woods hex is decreased by 2. This is true even if one or more units in the targeted hex will be using an alternate means of cover (a Pillbox, for example)." (combat.js `barrageTarget(...,{woodsArtillery:true})` ya hace -2; hay que pasar la opción para barrages de artillería —incl. Light Mortars— nunca para Fighter/Fighter Bomber.)
**42.92 Vehicles & Woods**: "Vehicles cannot cross any hexside that is entirely covered by woods artwork (for example, the bottom of the woods hex pictured above). Vehicles must always be placed In Column while occupying any woods hex, however briefly [24.10]." (data/terrain `fullArtworkSides`.)
Terreno que el Playbook NO lista (viene del Rulebook/Terrain Chart): Building, Rough, Open, Wall, Road, Crest/Hill/Depression. Nota: el Terrain Chart del vmod es de 2019 ("GMTxxxx") y cita el Bog Check como [42.2]; la numeración final es 42.11/42.41; el Chart no incluye cráteres (42.4) ni Inside Crater.

### 43. FORTIFICACIONES
- **43.11 Bunker stacking**: máx. 1 pelotón o 3 escuadras de la misma nacionalidad; vehículos nunca; sólo infantería y cañones. Se entra libremente en el Bunker (en su hex) sólo en el setup o si se está activado para Advance, Assault o Move. Se puede salir en cualquier momento. Unidades en el hex pero no apiladas debajo no reciben beneficio.
- **43.12 Cover Bunker**: alternativa 8 (11 vs barrages o vs fuego directo desde su arco de flanco). No acumulable. Melee contra unidad en Bunker: -1D.
- **43.13 Apertures**: arco frontal definido por las 3 flechas verdes; el resto es arco de flanco. Debe colocarse con cada lado frente a un hexside; no cambia de orientación. Efectos: unidades dentro no tienen LOS a ningún hex fuera de su arco frontal; unidades en el arco de flanco SÍ tienen LOS al Bunker (no a los ocupantes) y sus ataques HE directos contra el hex afectan a los ocupantes, que usan la cover entre paréntesis (11).
- **43.21/43.22 Entrenchments**: igual stacking (1 PL o 3 escuadras; sin vehículos); cover 3 (6 vs barrages); melee -1D.
- **43.3 Mines** (dorso de Sighting): al revelarse, el dueño puede dejarlo en el hex del Sighting o ponerlo en cualquiera de los 6 hexes adyacentes (=posibles 7 hexes). Una vez revelado ataca a TODA unidad (amiga o enemiga) que se mueva/avance DENTRO o FUERA de su hex, incluida la que lo reveló; el ataque usa el procedimiento melee [34.2] (misma hex); unidades que ya estaban en el hex cuando otra entra/sale son inmunes; hindrances se ignoran siempre. Un pelotón eliminado al salir de un hex minado: sus dos escuadras se colocan en el hex al que entraba. Una unidad fresca que recibe hit al salir se coloca en el hex al que entraba (llegó, pero con un hit).
- **43.4 Pillbox**: como Bunker salvo cover normal 5, barrage/flanco 8.
- **43.5 Roadblock** (revelado): Leg: coste x2 al entrar; Track: sólo puede Advance hacia/desde el hex; Wheel: impasable.
- **43.6 Wire** (revelado): Leg: sólo Advance hacia/desde el hex; Track: coste x2 al entrar; Wheel: impasable.
engine/terrain.js FORTS ya recoge todo lo anterior (OK).

### 44. ACCIONES ESPECIALES (la letra en el contador; el unit debe estar FRESCA = sin hit marker)
- **44.1 APCR ("A")**: descartar 1 activo de la mano durante el paso 2 de un ataque de fuego directo; la unidad debe estar fresca y disparar AP a alcance ≤ 8; una vez por ataque. Efecto: FP +8/+7/+6/+5/+4/+3/+2/+1 según alcance 1/2/3/4/5/6/7/8 ("+8 FP at range 1, +7 FP at range 2, etc."). Ejemplo en el Playbook: M10 GMC (AP 20, alcance impreso 9, HE 12, ROF 3, blindaje 21/12, moral 15).
- **44.2 Flamethrower ("F")**: unidad fresca y el jugador US descarta 1 activo de su elección al inicio de un ataque de fuego (directo o melee). Si el US cede la carta Fate al rival, devuelve el activo a la mano en lugar de a descartes (decisión al anunciar la acción). Una vez por ataque. Efecto: el US elige una unidad enemiga o Sighting en el mismo hex o adyacente: fresca => hit (hit marker al azar); ya con hit => eliminada [3.31]; Sighting => revelado [6.4]. Luego el ataque de fuego sigue como siempre. (Churchill Crocodile: ap 19/8, he 16/6, rof 3, F, vel. 6, blindaje 28/22 activado; dorso F S.)
- **44.3 HEAT ("H")**: descartar 1 activo de su elección en el paso 2 de un ataque directo; unidad fresca disparando AP; una vez por ataque; FP +8 en ese disparo. (M4A3(105): ap 9/8, he 16/6, rof 5, blindaje 23/15.)
- **44.4 LMG ("L")**: unidad fresca; el jugador descarta 1 activo de su elección en el paso 2 de un ataque directo (Fate: igual que 44.2); una vez por ataque. Efecto: el alcance impreso aumenta en 1 en ese disparo. Ejemplo: Rifle alemán alcance 3 => 4 (long range 8, extreme 12).
- **44.5 Smoke ("S")**: sólo aparece en el lado activado (no disponible en Op Fire ni Return Fire). Descartar 1 activo en el paso 2 de un ataque directo (nunca melee) y anunciar "smoke" en lugar de AP o HE; unidad fresca; una vez por ataque. Efecto: determinar y tirar los dados de ataque normalmente; si falla por hindrance no hay efecto; si no, se coloca un Smoke "5" en el hex objetivo y el ataque termina sin más efecto (excepción WP).
- **44.6 Unhook ("U")**: unidad fresca; debe gastar 6 MPs mientras está activada para Move o Assault; este gasto no se combina con otro y puede provocar Op Fire. Efecto: el vehículo (Mack Truck) se retira inmediatamente (antes de cualquier Op Fire) y se sustituye en el mismo hex por el cañón indicado entre corchetes en su contador (M1 155mm Howitzer), del mismo tamaño (PL/escuadra), con arco de fuego OPUESTO al del transporte; el cañón se considera activado y que ya ha gastado tantos MP como el vehículo retirado. Los cañones con 0 MP no pueden pivotar luego salvo con Advance. units.json: `US_Mack_Truck(_PL)` tiene `unhook:"US_M1_155mm_Howitzer"`.
Regla general: "a unit must be fresh (no hit marker attached) in order to perform any special action".

### 45. ACTIVOS (54 cartas: US 34 + GE 20; ya mapeadas en engine/assets.js y cuadran)
Recuentos: "29, Let's Go!" 1 US; Bazooka 6 US; C&C 2 c/u; Counterbattery 3 c/u; Demolitions 1 US; Fighter 1 c/u; Fighter Bomber 5 US + 1 GE; Heavy Battery 2 c/u; Light Battery 1 GE; Light Mortars 2 US; Medium Battery 3 c/u; Mortar Battery 4 US + 2 GE; Panzerfaust 1 GE; RPzB 3 GE; Smoke Grenades 3 US + 1 GE; Super Heavy Battery 1 US. (Total 34 + 20.)
- **45.1 "29, Let's Go!"** reacción: sólo cuando se avanza el marcador Time al final de la última orden de cada turno: el US elige una unidad de infantería con hit marker, retira el hit y lo devuelve al cup.
- **45.2 Bazooka** reacción: el US elige un hex con unidad de infantería US FRESCA que no comparta hex con enemigo; elige: (a) ataque AP de fuego directo FP 17 contra un hex a alcance 1 o 2 de la unidad (sin long/extreme range); o (b) +1D si la unidad hace un ataque HE a alcance 1 o 2 contra un hex con edificio o fortificación.
- **45.3 Command & Control** (2 c/u) orden: elegir UNO: voltear un Command en mapa de su cara Mission a Tactical; o voltear uno en cara Tactical a Mission. (Se puede voltear el del oponente.)
- **45.4 Counterbattery Fire** (3 c/u) reacción: al momento en que el oponente anuncia un activo "Battery", antes de cualquier efecto (incluida la cesión de Fate): se cancela el efecto y ese activo se ELIMINA del juego (no va a descartes del oponente). Cancela cualquier activo con la palabra "Battery" en el título (excluye al propio Counterbattery). (Light Mortars no es "Battery" => no cancelable.)
- **45.5 Demolitions** orden: el US elige y elimina automáticamente una fortificación en el mismo hex que una unidad de infantería suya fresca; si la unidad es Engineer, puede eliminar una en hex adyacente. Si el US cede Fate al rival, la carta vuelve a su mano en lugar de a descartes.
- **45.6 Fighter** (1 c/u) orden: si Air Support está con cara enemiga, se voltea a la propia y la orden termina; si ya está en cara propia, DOS aircraft barrages consecutivos y separados [26] con la fila "Fighter" de la Barrage Table.
- **45.7 Fighter Bomber** (5 US + 1 GE): igual con fila "Fighter Bomber".
- **45.8 Heavy Battery** (2 c/u): orden —si no cancelada [45.4]— artillery barrage fila "Heavy Battery". Algunas dan opción de smoke barrage (anunciar al jugar la carta, antes de la decisión de Counterbattery; WP también). Pre-Plotted Fire: ambas cartas permiten ceder Fate al rival para añadir +12 a la tirada de precisión en vez del +6 por defecto; decidirlo antes de tirar.
- **45.9 Light Battery** (1 GE): fila "Light Battery"; Pre-Plotted Fire igual (+12 cediendo Fate).
- **45.10 Light Mortars** (2 US): el US elige una unidad de infantería fresca suya que no esté en el hex de un enemigo; barrage fila "Light Mortars". LOS del Spotting Round desde LA UNIDAD elegida (no desde Command); el SR no puede estar a menos de 2 hexes ni a más de 24 de ella. Suma automáticamente +12 a la tirada de precisión (no necesita ni tener Fate). (assets.js: srMin 2, srMax 24, accuracy 12 OK.)
- **45.11 Medium Battery** (3 c/u), **45.12 Mortar Battery** (4 US + 2 GE): filas "Medium/Mortar Battery"; opción smoke en algunas; Pre-Plotted Fire en todas (+12 cediendo Fate); "All six cards" para Mortar Battery.
- **45.13 Panzerfaust** (1 GE) reacción: el alemán elige un hex con infantería alemana fresca que no comparta hex con enemigo: (a) ataque AP de fuego directo FP 41 contra un hex ADYACENTE (sin long/extreme); o (b) +1D si hace un ataque HE contra un hex adyacente con edificio/fortificación. **Ubiquitous**: al final de cualquier orden (propia o enemiga) en que Panzerfaust esté en la pila de descartes, el alemán puede ceder la carta Fate al rival para moverla de descartes a su mano, lista para uso inmediato.
- **45.14 RPzB** (3 GE) reacción: igual que el Bazooka pero FP 33 (AP, alcance 1 o 2, sin long/extreme) o +1D HE a alcance 1 o 2 vs edificio/fortificación.
- **45.15 Smoke Grenades** (3 US + 1 GE) reacción: sólo al inicio de una orden Advance, Assault o Move propia, después de activar todas las unidades pero antes de actuar. El jugador activo tira 1d10 y coloca hasta ese número de marcadores Smoke "5" (WP posible) en o adyacentes a cualquier número de unidades de infantería y/o vehículos blindados frescos y activados. Se retiran ("deplete") todos los Smoke de esta carta al final de la orden en que se colocaron.
- **45.16 Super Heavy Battery** (1 US): fila "Super Heavy Battery"; Pre-Plotted Fire +12 cediendo Fate.
engine/assets.js: faltan (para implementar) la opción "+1D HE" de Bazooka/Panzerfaust/RPzB (b), la devolución de la carta al tomar Fate en Demolitions/LMG/Flamethrower (hay flag en Demolitions) y la regla especial del escenario 4 (Fighter Bomber jugable como Counterbattery).

### 50. EVENTOS (regla OPCIONAL, ambos jugadores deben aceptar)
- **50.1**: los 14 marcadores de evento van a un recipiente opaco (distinto del cup de hit markers).
- **50.2**: al final de cada turno —inmediatamente antes de avanzar el Turn marker— el jugador con Iniciativa roba UN evento al azar; se ejecuta y se retira del juego (salvo que su texto diga otra cosa). Se ignora la parte imposible de cumplir. Cuando un evento pide "gastar" Iniciativa, no puede hacerse si llevaría el marcador más allá de la casilla "20" del oponente.
- Eventos (orden alfabético): 
  - **Breeze**: tirar 1d6; todos los Smoke se desplazan 1 hex en la dirección ("1" = hexrow 1 del mapa, luego en sentido horario).
  - **Command Confusion**: Iniciativa a "0". El jugador con Iniciativa puede ceder Fate para cancelar.
  - **Corps Assets**: el jugador con Iniciativa puede gastar 11 de Iniciativa para robar 4 activos (si es Alemania) o 12 para robar 5 (si es US). Luego el oponente puede gastar 11/12 para robar 4/5, respectivamente (independientemente de lo que hiciera el primero).
  - **Cunning Plan**: tras la próxima reinicialización de la Order Matrix y antes de reanudar el juego normal, el jugador con Iniciativa puede mover un cubo a otra caja de su elección.
  - **Dash**: el jugador con Iniciativa gasta 1 Iniciativa (con independencia del Command) para activar una unidad para una orden inmediata Move, Advance o Assault. El oponente puede hacer Op Fire.
  - **Dogfight**: voltear Air Support; quien tiene Fate puede cederlo para cancelar.
  - **Field Promotion**: el jugador con Iniciativa puede gastar X Iniciativa para colocar un nuevo Command en su Available Command box, X = su nivel actual de Command & Control; si lo hace, el oponente puede hacer lo mismo.
  - **Hero**: gastar 1 Iniciativa para poner este chit en una unidad propia en juego: activa por 0 Iniciativa con independencia del Command; se retira si la unidad deploys, musters o recibe un hit.
  - **Interrogation**: cada jugador tira 1d6; el más alto puede ver toda la mano de activos del rival; en empate sólo el que tiene Iniciativa.
  - **Medic**: quien tiene Fate puede cederlo al rival para retirar un hit marker de una de sus unidades.
  - **Reserves**: el jugador con Iniciativa puede recibir un refuerzo inmediato; debe tener exactamente el mismo nombre y tamaño (escuadra/pelotón) que una unidad dibujada en el escenario que se juega. Coste X Iniciativa, X = HE FP + AP FP (lado frontal) de la unidad; se coloca en el hex de cualquier Command amigo que estuviera en mapa al sacar el chit. El oponente puede hacer lo mismo. (Ejemplo numérico en 3: TC-1.)
  - **Snap Shot**: gastar 1 Iniciativa (con independencia del Command) para activar una unidad para una orden inmediata Fire; el oponente puede Return Fire.
  - **Steady On**: devolver al cup todos los chits retirados (los que marcan algo en juego se quedan donde están); este chit se retira como siempre; sin otro efecto.
  - **Weapon Malfunction**: gastar 1 Iniciativa para poner el chit sobre una unidad ENEMIGA: la próxima vez que se active cuesta +2 Iniciativa al oponente; luego se retira. Si es un pelotón que es eliminado con el chit en juego, el chit pasa a una de las dos escuadras resultantes.

### Resumen de órdenes (pág. 32, para implementar/validar el motor)
- ALL [30]: activar unidad Out of Command cuesta 2 Iniciativa; Tactical 1; Mission 0. Girar a lado activado (franja blanca); girarlas de vuelta tras actuar. El turno termina al concluir la orden en que no quedan cubos en la Order Matrix [21.12].
- ADVANCE [31]: sólo la infantería entra/sale de melee. Máx. 1 hex; cañones/vehículos pueden pivotar una vez (antes, después o en vez de avanzar). MP ignorados. Command puede acompañar. Hit con M encerrada: no puede avanzar ni pivotar.
- ASSAULT [32] (Op Fire permitido): sólo los vehículos entran/salen de melee. Speed impresa a la mitad; MP como en Move; cada unidad puede disparar una vez gastando 1 MP con -1D (salvo en melee).
- FIRE [34]: hit con F no puede disparar; con M no puede pivotar. RETURN FIRE [34.3] (sólo jugador inactivo): hasta una unidad sin gastar dispara contra una unidad activada que acaba de completar su Fire; Out of Command pierde 2 Iniciativa, Tactical 1, Mission gratis; si algún dado de ataque ≤ ROF => marcador Spent (se retiran al final de la orden).
- MOVE [35] (Op Fire permitido): sólo los cañones entran/salen de melee. Hit con M no puede gastar MP. OP FIRE [35.6]: cualquier número de unidades sin gastar, una a una, contra unidades activadas que acaban de gastar MP; Out of Command -2 Iniciativa, Tactical -1, Mission gratis; Op Fire con AP -1D; Spent si algún dado ≤ ROF.
- RALLY [36]: tirada >= número del hit marker => éxito; si falla con número ROJO => unidad eliminada, si no sin efecto. Base 2d10; -2D en melee; +1D con Command amigo apilado; +1D si la unidad tiene cover >= 1.
- SNIPER [37]: voltear Sniper a la cara propia y realizar UNA orden situada por debajo de la orden Sniper de su lado. SUPPORT [38]: robar X activos según la matriz.

### Notas de diseño de escenarios (pág. 26-28) con valor para la IA/UI
- Estándar: la Special Rule A es siempre la enumeración de Sighting markers; "zero or one additional special rules with six of the standard 12 scenarios (Scenario 0 and Scenario 13 are special exceptions)". Coherente con s1, s2, s3, s6, s9, s10.
- Objetivos típicos: US = ganar terreno; Alemania = destruir material.
- Escenario 12: "It's possible or even likely that the famous side shot won't happen." Escenario 13: situación inventada; escenarios 7 y 8 usan reglas/material inusuales.
- Doctrina de blindados: US usa blindados de forma fragmentada hasta el escenario 11 ("more robust use of more armor integrated with the infantry attack in Scenario 11").

---------------------------------------------------------------------------
## 2. Discrepancias concretas (JSON de escenarios y datos del motor)

Método: cada contador de las páginas de fuerzas del PDF de escenarios se comparó con la clave usada. Contadores de PELOTÓN llevan TRES barras a la izquierda del nombre (⁝) y estadísticas de pelotón (p.ej. Rifle US "16³ 4 12"); los de ESCUADRA llevan UNA barra y estadísticas de escuadra (Rifle "10³ 5 12").

### A. Tamaño (squad vs PL) incorrecto en los JSON — ERRORES REALES
Los escenarios s0, s1, s2, s3, s8, s9, s10, s11, s12 y s13 coinciden con el PDF. Los siguientes NO:

| Esc. | Campo (forces[].units[].key) | Valor en JSON | Valor correcto (contador impreso) |
|---|---|---|---|
| s4 | todas las unidades US: `US_Veteran`, `US_Rifle`, `US_M1919_MG`, `US_Engineer`, `US_M1917_MG`, `US_.50cal_MG`, `US_M4A3` | escuadra | `US_Veteran_PL`, `US_Rifle_PL`, `US_M1919_MG_PL`, `US_Engineer_PL`, `US_M1917_MG_PL`, `US_.50cal_MG_PL`, `US_M4A3_PL` (M4A3 impreso 19⁸/17⁶ rof 2) |
| s4 | todas las unidades GE: `GE_Para`, `GE_Veteran`, `GE_MG34`, `GE_MG42`, `GE_8.8cm_PaK43` | escuadra | `GE_Para_PL` (15²/3/12), `GE_Veteran_PL` (13³/4/12), `GE_MG34_PL` (14⁶/2/12), `GE_MG42_PL` (17⁸/1/12), `GE_8.8cm_PaK43_PL` (37¹⁰/14⁷ rof 2) |
| s4 | `victory.elimVP` (claves US_M4A3, US_Veteran, US_Rifle, US_M1919_MG, US_Engineer, US_M1917_MG, US_.50cal_MG) | claves de escuadra | mismas claves con sufijo `_PL` (3 VP por vehículo, 1 por infantería, 2 por cañón, independiente del tamaño) |
| s5 | US: `US_Veteran`, `US_Rifle`, `US_M1919_MG`, `US_M10_GMC`, `US_M1917_MG`, `US_.50cal_MG` | escuadra | `US_Veteran_PL`, `US_Rifle_PL`, `US_M1919_MG_PL`, `US_M10_GMC_PL` (23⁹/15⁶ rof 2), `US_M1917_MG_PL`, `US_.50cal_MG_PL` |
| s5 | GE: `GE_Veteran`, `GE_MG34`, `GE_MG42`, `GE_Pz_IV_H` | escuadra | `GE_Veteran_PL`, `GE_MG34_PL`, `GE_MG42_PL`, `GE_Pz_IV_H_PL` (24⁹/17⁶ rof 3, arr. turno 11). `GE_JagdPz_IV` x3 (escuadra 19⁹/11³ rof 4) es CORRECTO |
| s5 | `victory.elimVP` (US_M10_GMC, US_Veteran, US_Rifle, US_M1919_MG, US_M1917_MG, US_.50cal_MG) | claves de escuadra | sufijo `_PL` |
| s6 | US: `US_Veteran`, `US_Rifle`, `US_M1919_MG`, `US_M1917_MG`, `US_.50cal_MG`, `US_M1_57mm_AT_Gun` | escuadra | `*_PL` (el 57mm impreso 19⁷/10⁶ rof 1 = `US_M1_57mm_AT_Gun_PL`) |
| s6 | GE: `GE_Veteran`, `GE_Rifle`, `GE_VG`, `GE_MG34`, `GE_MG42`, `GE_SdKfz_124_Wespe`, `GE_15cm_IG33` | escuadra | `*_PL` (Wespe impreso 11⁷/16⁶ rof 5; IG 33 impreso 20⁷/18⁷ rof 4) |
| s6 | `victory.elimVP` (GE_SdKfz_124_Wespe, GE_15cm_IG33, GE_Veteran, GE_Rifle, GE_VG, GE_MG34, GE_MG42) | claves de escuadra | sufijo `_PL` |
| s7 | A2, A3: `US_Rifle` | escuadra | `US_Rifle_PL` (impreso 16³/4/12) |
| s7 | A4: `US_M1919_MG` | escuadra | `US_M1919_MG_PL` (impreso 13⁵/2/12) |
| s7 | D11, E11, F11, I1, J1, K1: `US_Green` (x6) | escuadra | `US_Green_PL` (impreso 15²/4/11) |
| s7 | H5: `GE_2cm_FlaK38` | escuadra | `GE_2cm_FlaK38_PL` (impreso 6⁵/15⁵ rof 2). J5, J6, K6 siguen siendo escuadra `GE_2cm_FlaK38` (3⁵/12⁵ rof 3) y los 9 `GE_Para` también son escuadra (9²/4/12) |

(Los `notes` de s4-s7 no declaran el emparejamiento por estadísticas; los de s0-s3, s8-s13 sí y son correctos.)

### B. Otros hechos verificados en las páginas de escenarios
- s7 `forces`: Comm Trench `count:1` es correcto para el escenario (caja "Comm Trench 1^C"); el Playbook 41.11 dice que existen 2 marcadores en el juego (el segundo no se usa en ningún escenario).
- s7 orden de cubos `[1,1,1,4,R,...]`, Command radius US 2 / GE 1, iniciativa 7 (lado US), turno 8 / SD 13, Wire 23 hexes (verificado cuenta = 23): coinciden.
- s8: contadores PL correctos; `Mack Truck [M1 Howitzer]` = `US_Mack_Truck_PL` (sólo muestra moral 9). Pillbox 8^D, Entrenchments 12^D, Sighting 28^A (=4+8+8+8). Obstacle Breach x2.
- Asset cards: en todos los escenarios los números de carta pertenecen al bando correcto según assets.js y no hay duplicados dentro de un escenario. La carta 19 (Demolitions, única) aparece en s4, s8, s9, s10, s12, s13: correcto (una por partida).
- s2 Regla B: el mazo "artillery assets 38-45" = Light Battery (38), Medium x3 (39-41), Heavy x2 (42-43), Mortar Battery x2 (44-45) = 8 cartas: coincide con los recuentos del Playbook (1+3+2+2).
- s3 Regla B: "German Fighter and Fighter Bomber cards" = cartas 46 y 47 en assets.js (GE tiene 1 y 1: OK).
- s4 Regla C: el US tiene Fighter Bomber (carta 29 en su mano) para usar como Counterbattery contra un Heavy Battery alemán. Ambigüedad: el Playbook 45.4 dice que un Counterbattery elimina del juego el activo cancelado, pero la carta jugada es un Fighter Bomber; nada dice si éste también se elimina (suponer: se descarta normal).
- s3 Regla B: un Fighter/Fighter Bomber jugado "como Heavy Battery" es técnicamente un activo "Battery" => cancelable por Counterbattery (45.4); el escenario no lo aclara.

### C. Discrepancias Playbook vs datos del motor (revisar)
1. **engine/tables.js BARRAGE.LightMortars, Morale11 = 25** pero el ejemplo del Playbook 42.91 da base **24** (Light Mortar vs Rifle alemán de moral 11: "24; +2 woods; -2 air burst" = 24, y con Pillbox "24; +8 Pillbox; -2" = 30). Ni 25 ni la columna adyacente (Morale10 = 23) producen 24. La imagen de la Barrage Table del vmod lleva "© 2019 ... GMTxxxx" (borrador); probable que la tabla final tenga otro valor en la fila Light Mortars. Acción: verificar contra la Barrage Table impresa final (la fila Light Mortars) antes de fijar números; mientras tanto el caso TC-3 queda como test "esperado según Playbook".
2. **engine/units.json `US_Engineer(_PL)` dorso (activado) moral = 10**, pero la ilustración del Playbook (pág. 9, Smoke) muestra el contador Engineer PL activado con **HE 18², velocidad 6, moral 11**. La imagen del vmod (US_Engineer_PL_back.png) dice 10. Discrepancia entre Playbook y módulo; no se pudo resolver sin el contador físico. Impacto: Rally/morale del Engineer activado.
3. Los demás contadores ilustrados en el Playbook coinciden con units.json: M10 GMC front (20⁹/12⁶, rof 3, 21/12, moral 15, A); M4A3(105) front (9⁸/16⁶, rof 5, 23/15, H); Churchill Crocodile activado (19⁸/16⁶, F S, vel. 6, blindaje 28/22); GE Rifle PL front (13³, rof 4, moral 11, L); M4A1 PL activado (19⁸/17⁶, S, vel. 12, 21/13); M1 155mm Howitzer PL activado (22⁸/20⁷, S, vel. 0, moral 9); Mack Truck (vel. 10 rueda, moral 9, U).
4. **terrain.js**: el Playbook no lista Wall/Rough/Building (son del Rulebook; correcto mantenerlos) y no define coste del "Inside Crater" (42.42 es de estado de unidad, no de hex). terrain.js `craters` usa leg 1 / track 2 / wheel 3 + bogCheck: OK. Falta modelar en el motor: Bog Check de bocage como "vehículo no entra", Bog Check de cráteres "vehículo entra pero queda inmovilizado", breach markers por hexside, Inside Crater por unidad.
5. **assets.js**: no modela la segunda opción (+1D HE) de Bazooka/Panzerfaust/RPzB, la cesión de Fate para recuperar la carta (Flamethrower/LMG/Demolitions/Panzerfaust ubiquitous), ni Hero/Weapon Malfunction (eventos).

---------------------------------------------------------------------------
## 3. Ejemplos numéricos como casos de test

**TC-1 Reserves (50.2, ejemplo del escenario 0)**. Coste X = FP HE + FP AP del lado frontal. Con units.json:
- US `US_M4A1_PL`: AP 19 + HE 17 = **36** (el Playbook dice 36).
- GE `GE_Stug_III_PL`: 22 + 13 = **35**; `GE_Stug_III` (escuadra): 19 + 10 = **29**; `GE_MG34`: 9 (+0 AP) = **9**; `GE_MG42`: **11**; `GE_Rifle_PL`: **13**.
- Opciones alemanas = {StuG PL 35, StuG sq 29, MG34 9, MG42 11, Rifle PL 13} (5, las que aparecen en el escenario 0). Todas verificadas con units.json (OK).

**TC-2 Support (41.31)**: draws US Division 4 / Regiment 3 / Battalion 2; GE 3 / 2 / 1.

**TC-3 Air burst (42.91)**: barrage Light Mortars vs Rifle alemán (moral 11) en bosque: target = base + cover(2) - 2. Según Playbook = **24** (base 24); con Pillbox (cover barrage 8) = base + 8 - 2 = **30**. engine actual: base(LightMortars, Morale11)=25 => 25 y 31 (ver 2.C.1: pendiente de resolver).

**TC-4 WP (41.21)**: ataque HE FP 11, sin cover ni modificador de dados (2d10), sobre TODAS las unidades del hex; se sustituye el Smoke "5" por "2".

**TC-5 LMG (44.4)**: Rifle alemán (alcance 3): en el disparo con LMG alcance impreso 4 => alcance 1-4 normal (+1D a alcance 1), 5-8 long range (-1D), 9-12 extreme (-2D); 13+ no permitido. combat.js: `rangeAllowed(12,4)` true, `rangeAllowed(13,4)` false; `directFireDiceMod({range:8,printedRange:4})` = -1; con range 9 = -2.

**TC-6 APCR (44.1)**: M10 GMC (AP 20, alcance 9) fresca, descarta 1 activo, disparo AP a alcance r<=8: FP = 20 + (9 - r): r=1 => 28; r=2 => 27; r=4 => 25; r=8 => 21; r=9 => no APCR (FP 20).

**TC-7 HEAT (44.3)**: M4A3(105) AP 9 => 17 en ese disparo (+8), sólo AP, fresca, descarta 1 activo.

**TC-8 Unhook (44.6)**: Mack Truck PL (vel. 10 rueda) gasta 6 MP en Move/Assault (provoca Op Fire) => se sustituye por `US_M1_155mm_Howitzer_PL` activado, arco opuesto, MP gastados = los del camión (el cañón tiene vel. 0: no puede moverse más; moral 9 activado).

**TC-9 Bocage Leg/Track/Wheel (42.1)**: coste = coste del hex destino + hexside. Hex field→field cruzando bocage: Leg 1½+2 = **3½**; Track 1+6 = **7** (+ Bog Check); Wheel = **impasable**. Tras Breach => se paga sólo el hex (Leg 1½, Track 1).
**TC-10 Tank obstacle (42.8)**: Leg +1; Track/Wheel impasable; con Obstacle Breach => se trata como clear (movimiento). LOS: 2 hindrance mientras el hexside no sea de los seis del origen/destino de la línea; cover 1 para fuego directo que cruce.
**TC-11 Stream (42.7)**: Leg +3, Track +6, Wheel +9. Escenario 9 B: con un Engineer en un hex con hexside "B", ese hexside cuesta como open ground (sin el +3/+6/+9).
**TC-12 Comm Trench (42.31)**: Leg que cruza un hexside con trinchera paga 1 MP (en vez de 2) ignorando Mines/Roadblock/Wire en ambos hexes y cualquier otro terreno del hexside.
**TC-13 Cráteres (42.4/42.41/42.42)**: Leg 1, Track 2, Wheel 3 (+Bog Check); cover 0 o -1 si activada Move/Assault. Infantería con Move/Assault: 2 MP para entrar o salir del Inside Crater; con Advance, gratis pero no entrar y salir en la misma orden. Bajo el marcador: sin LOS a otros hexes (y viceversa), inmune a fuego directo.
**TC-14 Bog Check (42.11/42.41)**: probabilidad de "Immobilized" = nº de marcadores con cara vehicular Immobilized / marcadores del cup. Según el vmod: Pinned/Immob. x10 + Shaken/Immob. x5 + Suppressed/Immob. x5 = 20 de 78 marcadores (6+2+6 Broken, 10+10 Pinned, 5+1+8+1+5 Shaken, 5x4 Suppressed, 4 Unc.Kill) => p = 20/78 = 25,6 %. (Verificar con el reglamento: recuento derivado del módulo VASSAL, no impreso.)
**TC-15 Mines (43.3)**: un Sighting con Mines revelado puede dejarse o moverse a uno de los 6 hexes adyacentes (7 hexes posibles). Ataca con melee MG row "Mines" a toda unidad que entre/salga (incluida la que lo reveló y las amigas); hindrance ignorada; unidades ya presentes son inmunes.
**TC-16 Cover alternativa (43.12/43.4/43.22)**: Bunker 8 (11 vs barrage o flanco), Pillbox 5 (8), Entrenchments 3 (6); melee contra unidad en fortificación -1D.
**TC-17 Iniciativa (50.2)**: no se puede gastar Iniciativa si el marcador pasara de la casilla "20" del oponente (aplica a Corps Assets 11/12, Field Promotion X=nivel C&C, Dash 1, Snap Shot 1, Hero 1, Weapon Malfunction 1).
**TC-18 Corps Assets (evento)**: GE gasta 11 Iniciativa por 4 activos; US gasta 12 por 5; el rival puede hacer lo mismo aunque el primero no lo haya hecho.
**TC-19 Fighter/Fighter Bomber (45.6/45.7)**: con Air Support en cara propia = DOS aircraft barrages consecutivos (fila Fighter / Fighter Bomber). Con Air Support en cara enemiga = sólo se voltea el marcador y la orden termina.
**TC-20 Escenario 8 minefield (F)**: vehículo que entra en hex del campo minado AV => ataque AP FP 20 contra su defensa de FLANCO salvo (a) entró con Combined Arms Movement [35.3] y (b) el US paga doble coste de MP. El Mack Truck no puede entrar. Unidad en Fort hex: cover Bunker (8; 11 vs barrage/flanco) y vehículos prohibidos.
**TC-21 Escenarios 1/5/12 (Op Fire oculto)**: el cañón/JagdPz IV/AT gun puestos pueden hacer hasta 3 Op Fire contra la última unidad enemiga que gastó MP, no fallan por hindrance y no quedan Spent; se paga Iniciativa normalmente.
**TC-22 Escenario 12 C (Tiger)**: Tiger que cruce un hexside no cruzado también por carretera gris (mejorada) hace Bog Check como bocage [42.11] (misma mecánica: si Immobilized, queda en el hex de origen).
