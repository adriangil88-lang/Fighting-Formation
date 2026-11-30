# Auditoría 7-G: ejemplos resueltos del libro vs. motor

Enfoque: reproducir cada ejemplo (Example / Play Hint / Play Note / Design Note con consecuencias) con R.apply / R.legalActions. Test: `node test/audit7_G.test.js`.

Resultado: **96 casos OK ejecutados, 0 BUG, 2 DOUBT, 5 NO-COMPROBABLE.** Solo se marca OK lo ejecutado en el test.

## Tabla

| Ejemplo | Regla | Resultado |
|---|---|---|
| platoon eliminado por un ataque -> dos escuadras del mismo nombre, mismo hex; el hit marker del pelotón va a UNA; Spent en AMBAS; las escuadras no sufren el mismo ataque | 3.31 | OK |
| pelotón de cañón/vehículo eliminado: las escuadras conservan el MISMO fire arc; y el estado (activada / MP restantes / done / fired) de la unidad original ("the same unit ... activated/unactivated, remaining movement points") | 3.31 | OK |
| "When a squad is eliminated ... its hit marker back into the draw cup": la copa recupera el marcador | 3.31 | OK |
| una unidad con hit marker que recibe otro hit es eliminada (escuadra: desaparece; pelotón: 2 escuadras) | 5.2/3.31 | OK |
| hit marker en fresca: "soldier" para infantería/cañón, "tank" para vehículos (la cara del hit depende del tipo) | 5.1 | OK |
| F: no puede disparar (assault, melé, Return Fire, Op Fire); M: no puede mover, avanzar, pivotar ni gastar MP en acción especial | 5.2 | OK |
| Command disponible se coloca "just after announcing an order but prior to activating units": placeCommand ofrecido en la preparación de la orden (antes de activar) | 4.2 Play Hint | OK |
| el jugador inactivo coloca Command "just before making an Op Fire or Return Fire attack" y entonces el disparo es gratis (Mission) | 4.2 Play Hint | OK |
| Command capturado: un enemigo entra en su hex y no hay unidad amiga -> eliminado en el acto; con una unidad amiga presente NO | 4.34 | OK |
| fin de turno: Pending -> Available (Mission) ; Tactical en mapa -> Pending ; Mission en mapa -> Tactical (en ese orden) | 4.3/21.12d | OK |
| Command son marcadores: no sufren fuego (el hex con sólo Command no es objetivo válido) | 4.35 | OK |
| Sighting: revelado voluntario "at any time" (p. ej. para activar de inmediato la unidad oculta); la unidad revelada se puede activar en esa misma orden | 6.3 | OK |
| Sighting alcanzado por un ataque de fuego se revela; las piezas reveladas están frescas y NO sufren el ataque que revela (sólo hay UNA tirada de defensa, la del marcador, con moral 13) | 6.3a/6.52 | OK |
| Sighting se revela si un enemigo ocupa su hex o uno adyacente (tras mover) | 6.3b | OK |
| False Sighting: se retira sin efecto; Hidden: las unidades se colocan en ese hex (con facing a elegir) | 6.4a/6.4c | OK |
| fortificación perjudicial revelada (Wire): un vehículo de ruedas en el hex queda en hex impasable y se ELIMINA de inmediato (el rival puntúa); de orugas no | 6.4b | OK |
| humo: al acabar el turno se retiran los "2" y los "5" pasan a "2" (en ese orden) | 8.3/21.12b | OK |
| humo: hindrance 5 (lleno) / 2 (debilitado) a cualquier ataque, dentro, fuera, a través y dentro del propio hex (melé) | 8.2/23.33 | OK |
| Re-roll de Fate: quien posee Fate cancela la última tirada; el rival pasa a poseerla; "unlimited ... even during the same die roll" (encadenado) | 9.1 | OK |
| Re-roll durante el reseed: sólo se repite UN dado (no las diez tiradas) | 9.1 reseed | OK |
| empate (0 VP tras Sudden Death): gana quien tiene Fate | 9.2/21.3 | OK |
| Sudden Death: al avanzar el marcador hasta o más allá de la casilla SD se tira 2d10; termina si resultado < nº de la casilla del marcador de TURNO (no la del SD); si no, se sigue | 21.22 | OK |
| la tirada de Sudden Death se puede repetir con Fate (el que la posee) | 21.22 Play Hint | OK |
| disparo directo a través de terreno rough: hindrance 2 en lugar de 1 -> un dado 2 falla, un dado 3 no | 23.31 Example | OK |
| infantería dispara a un cañón a 3 hexes con 2 hexes rough intermedios: hindrance 2 (no 4); con "5" Smoke en uno de ellos, 5 | 23.32 Example | OK |
| si el hex del tirador contiene un Smoke "5", el hindrance del mismo ejemplo es 5 | 23.33 continuación | OK |
| Smoke en el hex OBJETIVO también cuenta, y el humo debilitado "2" sólo vale 2 aunque haya rough (mayor de los dos) | 23.33 | OK |
| jerarquía: edificio con rough "derramado" es hex edificio; "open ground" sólo si no contiene ningún Terrain Type superior (puede tener features) | 24.1 Example | OK |
| Advance ignora velocidad y costes de terreno (pero no impasable): infantería avanza a woods/edificio; vehículo de ruedas NO puede avanzar a un hex impasable para ruedas | 24.2/24.8 | OK |
| a) oruga de depresión (-1) a colina nivel 1: +6 MP; b) infantería de edificio L1 a edificio L2: 3 MP, y cuesta abajo sólo 2 (stepInfo sobre mapa sintético con niveles) | 24.55 Example | OK |
| el movimiento real descuenta exactamente los MP del ejemplo (R.apply): infantería con 3 MP no puede entrar en edificio L1->L2 con 2 MP; con 3 sí y le quedan 0 | 24.55 aplicado | OK |
| altura: FP +2 al disparar cuesta abajo, -2 cuesta arriba (se refleja en el AT del ataque real) | 24.56 | OK |
| vehículo escuadra En Columna en un hex edificio: un PELOTÓN de vehículos (amigo o enemigo) NO puede entrar; una escuadra más sí | 24.102 Example | OK |
| el límite se aplica en todo momento: 3 escuadras En Columna llenan el hex; una 4ª no entra aunque sea amiga | 24.102 | OK |
| abandonar: escuadra -> UNA Crew, pelotón -> TRES Crew (no hay Crew platoon); el hit marker vuelve a la copa; Crew "rally" sin hit; sin VP al rival | 25 Design Note/texto | OK |
| Advance de vehículo: sólo al hex frontal o trasero (centro del arco frontal / del flanco); pivote libre antes O después (nunca ambos); o girar sin salir | 31.1 | OK |
| Advance de infantería: un hex adyacente (cualquiera de los 6), el coste de terreno y la velocidad se ignoran; el avance es inmune a fuego (no hay Op Fire) | 31.1 | OK |
| Advance: sólo la INFANTERÍA entra/sale de melé; guns y vehículos no | 31.2 | OK |
| velocidad 6: a) sólo mover = tres hexes abiertos | 32.1 Example | OK |
| b) disparar y luego mover (1 + 1 + 1) | 32.1 Example | OK |
| c) mover 1 hex, disparar, entrar otro hex | 32.1 Example | OK |
| d) 2 hexes y luego disparar (último MP)  /  e) sólo disparar (y no una segunda vez) | 32.1 Example | OK |
| el disparo de asalto cuenta como gasto de MP: ABRE ventana de Op Fire (varias), no un único Return Fire; y con Assault se mueve ya con "half means half": speed 5 -> 2.5 | 32.1 | OK |
| Assault: los vehículos pueden entrar Y salir de melé (no guns ni infantería) y el movimiento del vehículo vale 1 MP de terreno + Op Fire | 32.2 | OK |
| gun que pivota al disparar a un hex ADYACENTE tira 2d8: -2D pivote (a d6) y +1D alcance corto (de nuevo d8) | 34.121 Example | OK |
| objetivo a alcance EXTREMO con pivote: -4D neto -> imposible, SIN dados; el cañón SÍ hizo el pivote libre; en Return/Op Fire no queda Spent | 34.121 Example | OK |
| vehículo activado: 1 MP pivote -> Op Fire; 2 MP a hex rough adyacente -> Op Fire; 1 MP disparo de asalto -> Op Fire. Una unidad no gastada dispara 3 veces (1 tras cada gasto distinto); bajo Tactical Command cuesta 1 cada una (3 en total) | 35.62 Example | OK |
| misma unidad NO puede disparar dos veces contra el mismo gasto de MP | 35.62 Example (cont.) | OK |
| ROF != hindrance: falla por hindrance alto y SIGUE sin gastar (ROF bajo); acierta y queda Spent si ROF > hindrance | 35.63 Play Note | OK |
| Spent: ya no puede Op Fire el resto de la orden; el marcador se retira al terminar la orden (y por tanto no hay ventana tras otro gasto) | 35.63 | OK |
| números de rally y color: Pinned 8, Panicked 10, Stunned 12 (negros: fallo sin efecto); Immobilized 18 (rojo: fallo = eliminada); éxito si resultado >= número | 36 | OK |
| dados del rally: base 2d10; -2D en melé (2d6), +1D si cover >= 1 (2d12), +1D con Command en el hex (2d12), ambos (2d20), melé+cover+Command = 2d10 | 36 | OK |
| las unidades frescas no se pueden activar para Rally; sólo las que llevan hit marker | 36 | OK |
| rally FALLIDO con número rojo en un PELOTÓN: eliminado -> se sustituye por dos escuadras (una con el hit marker del pelotón) | 36 + 3.31 | OK |
| Sniper en la fila s: quitando un cubo de las filas s..10 y eligiendo Sniper se hace además cualquier orden de las filas 1..s-1 (se paga la fila del cubo); y se vuelve la cara del Sniper | 37 Example | OK |
| quien tiene su cara del Sniper al final del turno realiza la Sniper Activity: cuenta Command ACTIVOS enemigos, elige uno, 1d10: > cuenta nada; <= cuenta: el rival elige eliminar el Command o bajar su C&C en 1 (mín. 0) | 37 Play Note | OK |
| Support: robar al mazo; si el mazo se AGOTA al robar se baraja YA el descarte (aunque justo se vacíe) y se sigue robando | 38 | OK |
| Light Mortar US contra bosque con Rifle alemán (moral 11): número objetivo 24 (24; +2 bosque; -2 air burst); con Pillbox 30 (24; +8; -2) | 42.91 Example | OK |
| el -2 de air burst es sólo para artillería: una barrage de AVIACIÓN (Fighter Bomber) contra bosque NO lo recibe (cover 2 sin descuento) | 42.91 | OK |
| el air burst se aplica "even if ... alternate means of cover (Pillbox)" y a TODAS las unidades del hex bosque, también de los 6 hexes adyacentes que sean bosque (cada pieza según SU hex) | 42.91 | OK |
| Smoke "2" + ataque inmediato HE FP 11, 2d10, SIN cover ni modificadores, contra TODAS las unidades con moral del hex (amigas y enemigas): AT = 2d10 + 11; DT = moral + 2d10 | 41.21 WP | OK |
| WP no recibe cover: Rifle alemán en EDIFICIO (cover 4) con AT 21 y DT 8+11=19 sigue siendo impactado; con tirada de defensa que iguala (5+5+11=21) falla (empate a favor del defensor) | 41.21 WP | OK |
| WP a un Sighting: moral 13 (se revela si hit); y sólo el US puede elegir WP (un GE no obtiene "2" + ataque) | 41.21 WP | OK |
| carta "Battery" del US con Air Support de su lado: el Spotting Round puede ir a CUALQUIER hex (sin Command/LOS); con el Air en el lado GE no; Light Mortars/Fighter no son "Battery" | 41.22 Piper Cubs | OK |
| cover normal Pillbox 5 / Bunker 8 contra fuego de su frente; entre paréntesis (8 / 11) contra flanco y barrage; no acumulable con el terreno; "-1D" a los ataques de melé contra ocupantes | 43.4 / 43.12 Pillbox/Bunker | OK |
| ocupantes de Bunker/Pillbox no tienen LOS fuera de su arco frontal; un tirador en el arco de flanco SÍ ve el hex y su HE afecta a los ocupantes con la cover entre paréntesis | 43.13 Apertures | OK |
| Mines: ataque (tabla de melé, hindrance ignorado) a TODA unidad que se mueva dentro o fuera, incluida la propia; las unidades que YA estaban en el hex son inmunes al entrar/salir otra | 43.3 / 43.2 texto | OK |
| unidad fresca que recibe hit al SALIR de un hex minado queda colocada en el hex al que entraba (con el hit); un PELOTÓN eliminado al salir deja sus dos escuadras en el hex de destino | 43.3 texto | OK |
| Mines reveladas: su dueño puede dejarlas en el hex del Sighting o en cualquiera de los 6 adyacentes (7 posibles hexes) | 43.3 Design Note | OK |
| Roadblock: leg x2 al entrar, oruga sólo Advance, rueda impasable. Wire: leg sólo Advance, oruga x2, rueda impasable (stepInfo) | 43.5 / 43.6 | OK |
| FP +8/+7/+6/+5/+4/+3/+2/+1 a alcance 1..8 (AP); a alcance 9 no se puede; sólo fresca, descarta un activo, una vez | 44.1 APCR | OK |
| sin unidad fresca (hit marker) o sin activo en mano no se ofrece/ejecuta ninguna acción especial; HEAT: +8 FP a cualquier alcance (sólo AP) | 44.1 / 44.3 / 44.4 | OK |
| LMG: el Rifle alemán pasa de alcance 3 a 4 (long range 8 y extreme 12): bandas y modificadores de dados exactos | 44.4 Example | OK |
| LMG: sólo fresca, descarta activo; con Fate se puede ceder y recuperar la carta; sólo una vez por ataque | 44.4 | OK |
| Smoke especial: dados normales; si falla por hindrance no hay efecto; si no, Smoke "5" en el hex objetivo SIN tiradas de defensa; sólo en el lado activado (no en Op/Return Fire) | 44.5 | OK |
| Mack Truck: 6 MP en Move/Assault (no combinable), retirado ANTES de cualquier Op Fire, sustituido por el cañón en corchetes del MISMO tamaño (PL/escuadra) con fire arc OPUESTO, activado y con los MP del camión ya gastados; "0 MP" -> sólo Advance después | 44.6 Unhook Example | OK |
| escenario introductorio (s0): US puede comprar M4A1 platoon por 36 (19 AP + 17 HE); Alemania tiene CINCO opciones: StuG III G platoon 35, StuG III G squad 29, MG 34 squad 9, MG 42 squad 11, Rifle platoon 13 | 50 Reserves Example | OK |
| el US ve M4A1 platoon (36) cuando puede pagarlo; no se ofrece lo que excede el "20" del rival; cada opción sólo en hex de Command amigo | 50 Reserves Example (US) | OK |
| quien tiene la Iniciativa paga 11 y roba 4 (GE) o paga 12 y roba 5 (US); luego el rival puede hacer lo mismo con su propio coste/cartas | 50 Corps Assets | OK |
| el que tiene Iniciativa paga X = su nivel C&C y obtiene un Command Available; sólo si lo hace, el rival puede hacer lo mismo | 50 Field Promotion | OK |
| Initiative marker a 0; quien tiene Iniciativa puede ceder Fate para cancelarlo | 50 Command Confusion | OK |
| el que tiene Iniciativa paga 1 y pone el chit en una unidad propia: esa unidad se activa por 0 Iniciativa; el chit se retira si despliega, muster o recibe un hit | 50 Hero | OK |
| el rival puede ponerlo (1 Iniciativa) en una unidad: la PRÓXIMA activación cuesta +2 Iniciativa y el chit se retira; si es un platoon eliminado, pasa a una de las dos escuadras | 50 Weapon Malfunction | OK |
| cada jugador tira 1d6; el más alto ve todas las cartas de la mano rival; empate: sólo el que tiene Iniciativa | 50 Interrogation | OK |
| Medic: quien posee Fate puede cederlo para quitar un hit marker de una unidad propia; Dogfight: se voltea Air Support salvo que quien tiene Fate lo ceda para cancelar | 50 Medic / Dogfight | OK |
| devuelve al recipiente los chits ya retirados (menos los que están marcando algo en juego, y él mismo) y se retira | 50 Steady On | OK |
| 1d6: desplaza todos los Smoke 1 hex en la dirección de la tirada ("1" = hexrow "1" del mapa; luego en sentido horario); el humo que sale del mapa se retira | 50 Breeze | OK |
| Reacción US: AP FP 17 a alcance 1 o 2 de la unidad (+1D si adyacente: 2d12), sin long/extreme; unidad fresca infantería US que no comparte hex con enemigo | 45.2 Bazooka | OK |
| Panzerfaust: AP FP 41 sólo hex ADYACENTE; RPzB: AP FP 33 a 1 o 2 hexes | 45.13 / 45.14 | OK |
| orden: voltea un Command del mapa Mission->Tactical o Tactical->Mission (propio o enemigo; "any one Command marker currently on the map") | 45.3 C&C | OK |
| se juega al anunciar un Battery rival (antes de cualquier efecto, incl. ceder Fate): el Battery se cancela y se RETIRA del juego (no a descartes); Light Mortars/Fighter no son Battery | 45.4 Counterbattery | OK |
| precisión por defecto +6; entregando Fate +12 (Light Mortars +12 sin Fate); 1d20 + bonus con tope 19+ = centro | 45.8-45.16 Pre-Plotted | OK |
| SR a no menos de 2 ni más de 24 hexes de la unidad elegida (infantería US fresca fuera de melé) | 45.10 Light Mortars | OK |
| orden: si el Air Support es enemigo se voltea y acaba; si ya es propio: DOS barrages aéreos consecutivos y separados | 45.6/45.7 Fighter/Fighter Bomber | OK |
| elimina UN marcador de fortificación en el hex de una unidad US fresca (Engineer: también adyacente); con Fate cedido la carta vuelve a la mano | 45.5 Demolitions | OK |
| reacción al inicio de Advance/Assault/Move tras activar: tirada 1d10 = nº máximo de "5" Smoke en o junto a unidades frescas activadas (infantería / vehículo blindado); se deprecian al terminar la orden | 45.15 Smoke Grenades | OK |
| Minas: pelotón eliminado al salir; sustitutos en hex destino | 3.31/34.1 | DOUBT |
| Coste Op/Return Fire con pivote sin dados | 34.3 | DOUBT |
| Cartas Battery con humo | Assets | NO-COMPROBABLE |
| Figura hex I14 nivel 3 | 24.5 | NO-COMPROBABLE |
| Example of Play (folleto) | - | NO-COMPROBABLE |
| Design Note terminología squad/platoon | 3.2 | NO-COMPROBABLE |
| Design Notes históricas | varias | NO-COMPROBABLE |

## BUGs

Ninguno detectado.

## DOUBTs

1. **Minas (3.31/34.1)**: si un pelotón muere por minas al salir del hex origen, el bucle de relocate hace break y los escuadrones sustitutos no son atacados por las minas del hex destino. El libro ("same unit" / "different attack") no lo aclara. Observación por lectura del código, no ejecutada.
2. **Coste de iniciativa de un pivote sin dados en Op/Return Fire (34.3)**: no especificado; el motor cobra el coste normal. Observación por lectura del código.

## No cubierto (pendiente)

Melee 34.2 (modificadores de dados), 22.1/22.2 (VP por pelotón), 35.3 Combined Arms, 44.2 Lanzallamas, 45.15 candidatos no blindados: no se escribieron casos dedicados; no se afirma nada sobre ellos.
