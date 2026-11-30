> Registro histórico: los BUG de este fichero ya están corregidos. Estado vigente en engine/PENDIENTES.md.

# AUDIT6_D: Fuego (34), Rally (36), Sniper (37), tablas de ayuda p26-28 y Hit Markers (5)

Auditoría independiente. Test: `node test/audit6_D.test.js` (exit 0; 79 OK, 0 FAIL, 1 BUG conocido, 5 DOUBT). No se modificó engine/, ai/, data/ ni web/.

## BUGs

| Id | Regla | Fallo | Ubicación | Cambio mínimo |
|---|---|---|---|---|
| A6D-1 (ARREGLADO) | 34.2 Melee Tables | `GE_JagdPz_IV` casaba la regex `Pz_IV` y caía en la fila/columna PzIV en vez de JgdPz IV / StuG | engine/fire.js:40,69,86 | Corregido ya con `(?<!Jagd)Pz_IV`; test de regresión pasa |
| A6D-2 | 34.13 (ejemplo del cañón) | En Return Fire / Op Fire un disparo "imposible" (-3D) cuyo único efecto es el pivote de targeting no se ofrece como acción; el libro dice que se hace el pivote y no queda Spent | engine/shots.js:148 | Permitir también modos opfire/return cuando `info.pivoted` (`F.directFire` ya lo resuelve bien) |

## DOUBTs

| Regla | Duda |
|---|---|
| 60.23 | Cup de 78 piezas (vmod) frente a "80" del Scenario Book; el motor usa 78 |
| 5 / 34.24 | Cup vacío: el libro no dice qué pasa; el motor no repone |
| Melee Tables | La imagen del vmod es un borrador de 2019; coincide celda a celda con tables.js pero no hay otra fuente |
| Matrix / 37 | Wespe / AA Jeep / Mack Truck: fila de fuego no explícita en el libro |
| 3.31 | Pelotón eliminado con escuadras de pasos iguales: el libro no dice cuál recibe el marcador |

## NO-COMPROBABLE / SOLO-UI

- SOLO-UI: presentación de la ventana de Return Fire, selección de objetivo de melé y del Sniper (la lógica sí está comprobada).
- NO-COMPROBABLE: imagen del vmod (borrador) frente a la edición impresa; composición exacta del cup (78 vs 80).
- Fields of Fire (s11 B, scen.js) reutiliza la fila MG de melé; revisado sin discrepancias, sin test propio.

## Reglas comprobadas

| Regla | Comportamiento | Estado | Test o fichero:línea | Detalle |
|---|---|---|---|---|
| 34.13 | escalera: -3D o peor = fallo automático; -2D=2d6, -1D=2d8, 0=2d10, +1D=2d12, +2D o más = 2d20 (sin más allá de 2d20) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.13 | directFireDiceMod: barrido exhaustivo (alcance impreso 1..12 x alcance 1..3p+2 x asalto/pivote/flanco/AP-OpFire) = tabla de la p26 | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.12 | rangeBand: normal <=p, largo <=2p, extremo <=3p, >3p fuera (barrido p 1..12) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.13 | invariante: ninguna combinación de modificadores produce un tamaño fuera de {0,6,8,10,12,20}; mod neto > -2D (< 2d6) => fallo automático | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.13 | ejemplo del libro: cañón que pivota y dispara adyacente = 2d8; en extremo = imposible, el pivote SÍ se hace y no hay Spent (no se tiraron dados) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.12/34.13 | shotInfo: infantería HE impreso 3: alcances 1..9 y modos fire/assault/opfire/return => tamaño de dado y rango máximo 3x | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.12/34.13 | shotInfo: vehículo de arco suelto M4A1 (AP 8 / HE 6) al este: AP en Op Fire -1D, HE no; blanco en flanco: -1D sin pivote, -2D con pivote (M-hit lo impide) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.121 | cañón de arco estricto con hit M y blanco en flanco: no puede apuntar (pivote prohibido); con hit sin M (Shaken) sí pivota | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.121 | el pivote de targeting sólo se hace si el blanco está en el flanco y el pivote lo lleva al frente: blanco ya en el frente => sin pivote | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.1 | unidad en melé (enemigo en su hex) no puede disparar fuego directo; unidad con hit F no puede disparar (5.2) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.11 | unidad que sólo tiene HE (o sólo AP) no puede elegir la otra munición; con ambas, elige | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.12 | sin defensor válido para la munición elegida no hay disparo: AP a un hex sólo con infantería, HE a un hex sólo con vehículo sin moral | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 24.56 | elevación: -2 FP si el blanco está más alto, +2 si más bajo (se suma al FP del ataque) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.141 | hindrance por defecto 1: dado 1 en CUALQUIERA de los dos dados = fallo sin defensa; ambos >= 2 = no falla | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.141 | hindrance >= 2: barrido de dados 1..10 x 1..10: falla sii algún dado <= hindrance (hindrance 1..6 con humo) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.141 | Smoke: el hindrance del humo se aplica si el disparo ENTRA, SALE o PASA por un hex con Smoke (hex del blanco, del tirador, intermedio); "2" y "5" | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.141/23.32 | hindrances no acumulativos: se usa el mayor (rough 2 + rough 2 = 2; rough 2 + humo 5 = 5; humo 2 + rough 2 = 2; humo 5 en 2 hexes = 5) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.142 | ataque: AT = suma de los 2 dados + FP; FP activa (dorso) cuando la unidad está activada | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.15 | DT = 2d10 + defensa + cover; DT >= AT => sin efecto ("el último dado gana el empate"); DT < AT => impacto: barrido de los 100 pares de dados | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.15 | AP sólo afecta a unidades con blindaje y HE sólo a Sighting y unidades con moral: M10 (ambos) se defiende con blindaje vs AP y con moral vs HE; Mack Truck (moral) sólo HE | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.15 | defensa de flanco subescrita: se usa si el disparo viene de un hex del arco de flanco del defensor; frente en caso contrario; sin subíndice (blindaje de un solo número) = el mismo valor | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.15 | orden de las tiradas de defensa: primero las unidades del jugador ACTIVO, luego las del inactivo (aunque estén en la lista al revés); amigos del hex también se defienden | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.15 | las unidades que NO están en el hex objetivo, aunque estén intermedias, no sufren el ataque | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 24.3/34.15 | cover por terreno: edificio 4, bosque 2, rough 1, field 0, abierto 0; no acumulable | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 24.3/34.15 | cover fortificación: Entrenchments 3, Pillbox 5 (8 vs flanco), Bunker 8 (11 vs flanco); el MAYOR de terreno/fortificación, nunca suma | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 24.102/34.15 | vehículo En Columna: todo cover beneficioso se reduce a 0 (bosque/edificio) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 24.6/35.3 | unidad ACTIVADA para Move/Assault en terreno abierto: cover -1 (sólo en Open); en bosque no; Combined Arms lo anula sólo a infantería (35.3) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 5 | hit markers: número de rally, rojo/negro y símbolos F/M de las 10 caras = imágenes del módulo (y libro: Panicked 10 / Stunned 12 negro / Immobilized 18 rojo) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 5 | hit markers: 78 piezas dobles; cada marcador = cara soldado + cara tanque (parejas y recuentos del vmod); la cara correcta según el tipo de unidad (soldado: infantería y cañón; tanque: vehículo) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 5.1/34.16a | unidad fresca que recibe impacto: marcador al azar del cup (cada uno de los 15 tipos, probabilidad = recuento/78), con la cara según el tipo; el cup baja en 1 | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 5.2/34.16b | escuadra con hit marker que recibe otro impacto: eliminada y su marcador vuelve al cup; unidad sin marcador en el hex no afectada | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.16c/3.31/22.1 | pelotón FRESCO impactado: recibe marcador (no se divide). Pelotón con hit impactado de nuevo: eliminado => dos escuadras del mismo nombre; el marcador pasa a UNA de ellas (no vuelve al cup); las escuadras no se defienden de ese ataque; el rival puntúa | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 3.31 | escuadra eliminada: su marcador vuelve al cup (squad) / pelotón sin marcador: no puede ser "eliminado" en un solo impacto (el primero sólo marca) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 5.3 | los marcadores salen sólo al eliminar, abandonar, salir del mapa o rally; el cup nunca pierde ni gana fichas (invariante: unidades con hit + cup = 78) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.16d/6.4 | Sighting impactado por HE: se revela (hit/miss por defensa 13); Sighting no es afectado por AP | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.16 | invariante (aleatorio, 4000 ataques): AT y DT coherentes; unidades con hit nunca tienen dos marcadores; hit => marcador o eliminación; cup consistente; ningún tamaño de dado imposible | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.33/35.63 | Spent sii algún dado de ataque <= ROF (ROF 1..6 x dados 1..10): sólo en Return/Op Fire; nunca en Fire/Assault; también si el disparo falla por hindrance o acierta | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.33 | ROF de la CARA FRONTAL (diamante): la unidad de Return Fire no está activada; un Rifle US tiene ROF 5 | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.13/34.33 | disparo imposible (neto <= -3D): no hay tirada de dados, el Return/Op Fire NO queda Spent y no se llega a defensa | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.3/34.32a | coste de Return Fire: Out of Command 2, Tactical 1, Mission 0 (Iniciativa); el peón se mueve hacia el lado del activo | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.32a | límite de Iniciativa: no se puede si el coste llevaría el peón más allá del 20 del rival (barrido init 14..20 x Out/Tactical/Mission); sí exactamente hasta el 20 | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.31 | Return Fire: la munición se impone según la unidad activa: AP si tiene blindaje, HE si tiene moral, a elección si tiene ambos (M10/M8 AC activados) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.32b/c | Return Fire: una unidad NO gastada puede devolver varias veces en la misma orden (cada ataque del activo = una oportunidad); un solo Return Fire por ataque; una Spent no vuelve a poder hasta que termine la orden y se retiran los Spent | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.1/5.2 | Return Fire: una unidad con hit F no puede; con hit M (sin F) sí puede disparar (no necesita pivotar) y un arco estricto con M no puede pivotar a un blanco en flanco | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.32d | unidad que está en un hex de melé no puede devolver el fuego a una unidad de FUERA de su hex | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.31 | Return Fire sólo durante una orden FIRE del rival (no en Move/Rally); tras fuego de melé también hay Return Fire (melé contra la unidad activa) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.34 | tras el Return Fire (o rechazarlo con passReaction) el activo sigue con su orden | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.2/Melee Tables | tabla alemana: cada fila x columna = imagen (14 filas x 12 columnas) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.2/Melee Tables | tabla US: cada fila x columna = imagen (10 filas x 14 columnas; Jagdpanther en infantería/cañón = columna StuG, hueco de la imagen) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.2/Melee Tables | meleeTarget lanza error ante fila/columna inexistente (no devuelve undefined silencioso); "-" de la imagen sólo en la fila [placeholder] (sin unidad) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.2 | mapeo unidad -> fila/columna de las Melee Tables: todas las unidades de combate (escuadra y pelotón) caen en la fila/columna que dice la imagen; cañones = "any gun"; sin excepción ni hueco | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.2 | barrido ENGINE melé: todos los pares (unidad atacante, unidad objetivo) de bandos opuestos (squads): objetivo numérico de la imagen; suma = TN impacta, TN-1 falla (cuando los dados lo permiten, hindrance 1) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.2 [A6D-1] | JagdPz IV: fila "JgdPz IV" y columna "StuG / JgdPz IV" de las Melee Tables (la clave "GE_JagdPz_IV" contiene "Pz_IV": antes caía en PzIV); columna de Barrage "StuG/JgdPz/Hetzer" | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.22 | dados de melé: +1D pelotón atacante, +1D blanco vehículo En Columna, -1D atacante vehículo En Columna, -1D blanco en fortificación beneficiosa; acumulativos; barrido de los 16 subconjuntos | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.22 | dados de melé (casos puros con unidades simples): pelotón 2d12; blanco vehículo En Columna 2d12 (infantería atacante); vehículo En Columna atacante 2d8; blanco en Entrenchments 2d8; pelotón vs fortificado 2d10; -3D = sin efecto | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.22 | el marcador de columna sólo cuenta para VEHÍCULOS (infantería con flag column no da +1D al blanco ni -1D al tirador) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.231 | hindrance de melé: 1 por defecto; terreno ignorado (field 3, rough 2, woods); sólo cuenta el Smoke del hex de melé ("2" ó "5"); humo adyacente no cuenta | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.232 | tirada de melé: dado <= hindrance en cualquiera de los dos = fallo (barrido 1..10 x 1..10 con hindrance 1 y 5); si no, impacta sii suma >= TN (Rifle US vs Rifle GE = 9) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.21 | objetivo de la melé: el JUGADOR INACTIVO elige uno de sus unidades del hex (pending meleeTarget con todas las enemigas); Return Fire / Op Fire: sólo la última unidad que actuó; las demás no sufren | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.21/34.31 | Return Fire de melé: el objetivo es la unidad que acaba de actuar (única); fusilero GE que devuelve contra el US activo que acaba de hacer melé | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.24 | resultados de melé: fresca => marcador al azar; con hit => eliminada (marcador al cup); pelotón fresco => marcador; pelotón con hit => dos escuadras (marcador a una); amigos del hex no afectados | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.2 | melé ignora FP, defensa, cover (edificio 4), arco de fuego (cañón estricto mirando al otro lado) y alcance; un cañón con hit M puede hacer melé; con hit F no | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.2/34.33 | melé en Return/Op Fire: Spent si algún dado <= ROF (aunque falle); en Fire/Assault nunca; si no hay tirada (-3D o TN "-") sin Spent | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.2 | Assault: el disparo de asalto en melé NO tiene el -1D de Assault (la ayuda: "-1D unless in melee") ni modificadores de rango; se paga 1 MP | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 36 | Rally: 2d10 base; éxito sii suma >= número del marcador (barrido de los 100 pares x 15 marcadores x cara soldado/tanque/cañón); fallo rojo = eliminada, negro = sin efecto | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 36 | Rally dados: -2D en melé, +1D con cover >= 1, +1D con Command amigo: 8 combinaciones => 2d6..2d20; éxito exacto en la frontera de cada tamaño | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 36/24.3 | cover >= 1 para el Rally: edificio 4, bosque 2, rough 1, Entrenchments 3, Pillbox 5, Bunker 8 dan +1D; field 0, abierto 0 no; vehículo En Columna (cover 0) no; vehículo en rough sí | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 36/24.3 | cover no acumulativo para el Rally (bosque 2 + Entrenchments 3 sigue siendo +1D, no +2D) y Command + cover = +2D (2d20) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 36 | unidad CON hit y Command ENEMIGO en el hex: no cuenta (sólo "friendly Command"); Command amigo en hex vecino no cuenta | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 36 | pelotón eliminado por rally rojo: dos escuadras, hit marker a una (3.31) y siguen "hechas" (done); el rival puntúa (22.1) | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 36 | Rally sólo para unidades con hit marker activadas; frescas no se activan; una unidad rally-eada con éxito queda hecha y sin marcador; una sola tirada por activación | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 36 | Rally: nunca se queda un marcador "fantasma": invariantes aleatorias (3000 rallies): unidades con hit + cup = 78; hit eliminado sólo con rojo; tamaño de dado en la escalera | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 37 | orden Sniper: las órdenes elegibles son EXACTAMENTE las situadas por debajo del Sniper en la Matrix de su bando (US fila 9 => filas 1..8; GE fila 7 => filas 1..6); la propia Sniper y las superiores no; coste = fila del cubo | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 37 | orden Sniper: voltea el marcador a tu bando (aunque ya lo estuviera) y ejecuta UNA orden: la que se elige; el Sniper no puede encadenar otro Sniper; Iniciativa = fila del cubo | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 21.12c | Sniper Activity: cuenta TODOS los Command enemigos activos (Mission y Tactical), el dueño del Sniper elige uno, tira 1d10: > cuenta = sin efecto; <= cuenta = el rival elige eliminar ese Command o bajar C&C en 1 (mín. 0). Barrido cuenta 1..6 x dado 1..10 | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 21.12c | Sniper Activity: respuesta "eliminar" quita el Command elegido (vuelve a la caja de piezas, no a Available); "bajar C&C" resta 1 al radio del bando del que recibe el golpe, mínimo 0; sin Command enemigo activo no hay nada que hacer | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 21.12c | Sniper Activity la hace el bando con SU cara del marcador visible (US o GE) y sólo contra Command del OTRO bando; los Command propios no cuentan | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 21.12c/21.12 | orden de fin de turno: Sniper se resuelve ANTES del Regroup (cuenta los Command Mission+Tactical aún en el mapa) y después de depurar el humo | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.1/34.3 | la unidad que acaba de disparar sigue ACTIVADA (cara de dorso: moral 9 el fusilero US) mientras el rival decide el Return Fire; se desactiva al cerrarse la ventana; sólo un disparo por activación | OK | test/audit6_D.test.js | barrido/caso con dados controlados |
| 34.13 [A6D-2] | Return/Op Fire solo-pivote | BUG | test/audit6_D.test.js (known); engine/shots.js:148 | ver BUGs |
