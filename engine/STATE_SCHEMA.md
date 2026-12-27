# STATE_SCHEMA — estado y acciones del motor (state.js / rules.js)

Estado = JSON puro (`JSON.parse(JSON.stringify(S))` es identidad). `apply` no muta su entrada: clona y devuelve `{state, events}`.

## API (rules.js)
- `createState(scenarioId, {seed, axis})` -> S. Empieza en `phase:'placement'` si hay unidades/marcadores sin hex, si no en `'play'`.
- `toAct(S)` -> `'US'|'GE'|null`: quién debe actuar (prioridad: colocación, `S.pending.side`, `S.order.side`, titular de la iniciativa).
- `legalActions(S, side)` -> array de acciones (vacío si no es el turno de `side`).
- `apply(S, action, rng?, {validate=true})` -> `{state, events}`. Si `rng` es null se usa el interno (`S.rngState`, mulberry32). Con rng externo (función 0..1 o `{getState,setState}`) el estado interno no avanza. Acción ilegal -> `RuleError`.
- `publicView(S, side)` oculta mano/mazo rival, contenidos de Sighting, unidades ocultas. `isOver(S)`. `canon(action)` = clave canónica.
- Validación: la acción debe estar en `legalActions` salvo "claves libres" (ignoradas al comparar): `deploy.facing`, `placeMarker.facing`, `fire.discard`, `move.discard`.

## Estado S (campos)
`v, scenario, map, phase('placement'|'play'|'over'), turn, suddenDeath, nextId`
`init` entero con signo: >0 ventaja US, <0 GE, 0 = la tiene quien posea Fate; pagar coste mueve el peón hacia el rival, tope ±20 (1.2).
`fate, sniper, air, cmdRadius{US,GE}`; `matrix[1..10]` nº de cubos por fila (`used` = cubos fuera); `hands/decks/discards{US,GE}` ids de carta de assets.js; `removed`.
`units{id:Unit}`, `markers{id:Marker}`, `breaches{edgeKey:type}`, `cup` (copa de hit markers, ver hits.js; 78 marcadores conservados).
`vp, vpOn` (pista firmada, + = US), `control{hex:side}`, `lockedControl`.
`order` (orden en curso o null), `pending` (ventana de reacción o null), `placement`, `turnEnd` (pausa en fin de turno), `special{}` (reglas de escenario), `concealed{US,GE}`, `axis`, `result`, `stats`, `rngState`.

### Unit
`{id,key,side,force,loc:'map'|'pending'|'aside'|'future'|'off'|'dead', hex, facing(0..5, convención hex.js; solo vehículos largos/cañones), mp, activated, done, hits:[marker kinds], fort(marker id|null), insideCrater, hidden, ...}` Los campos de datos estáticos están en units.json (`core.def(u)`).
### Marker
`{id,type:'command'|'sighting'|'entrenchments'|'pillbox'|'bunker'|'wire'|'roadblock'|'mines'|'obstacleBreach'|'commTrenchMarker'|'smoke'..., side, loc, hex, face('mission'|'tactical'|'ooc'), content (sighting), facing, force}`
### order
`{side,row,name,stage:'prep'|'act', then, units, ...}`; en `prep`: activate, deployPlatoon, muster, abandon, smokeGrenades, placeCommand, begin, endOrder. En `act`: acciones propias de la orden + doneUnit + endOrder.
### pending
`{type, side, ...}` tipos: `returnFire, opFire, meleeTarget, counterbattery, airSecond, letsGo, sniperTarget, sniperResponse, smokePlace (45.15: acciones smokePlace{hex,wp}|smokeDone), event (eventChoice; Dash/Snap Shot{unit,order}, Reserves{reserve,hex,facing})`. Solo se pueden jugar las acciones de esa ventana (o `passReaction`).

## Acciones (`type` + campos)
Colocación: `deploy{unit,hex,facing}`, `placeMarker{marker,hex,facing}`, `hide{unit,marker}`, `placeConcealed{unit,hex}`, `skipPlacement{}` (sin hex legal).
Iniciativa: `giveOrder{row,order,then}` (order: Rally|Move|Advance|Assault|Fire|Asset|Sniper|Battalion|Regiment|Division; `then` = orden dada por Batallón/Regimiento/División).
Preparación: `activate{unit}`, `deployPlatoon{unit}`, `muster{units}`, `abandon{unit}`, `enterFort{unit,fort}`, `leaveFort{unit}` (43.11/43.21/43.4: entrar gratis en el fort del propio hex sólo si activada para Advance/Assault/Move y cabe; salir en cualquier momento durante la propia orden, prep o act; `order.fortLeft` = ya salieron, no reentran), `smokeGrenades{card,wp}`, `placeCommand{marker,hex}`, `begin{}`, `endOrder{}`.
Orden: `move{units,to,pivot,carry,breach,discard}`, `advance{unit,to,facing,carry}`, `pivot{unit,facing}`, `fire{unit,target,ammo,pivot,special,discard}`, `melee{...}`, `rally{unit}`, `exit{...}`, `unhook`, `insideCrater`, `bocage`/`breachObstacle`/`tankObstacle`, `doneUnit{unit}`.
Assets: `playAsset{card,mode,spotter,sr,smoke,wp,preplot}`, `airBarrage{spotter,sr}`, `sniperTarget{marker}`.
Fuera de turno (EXT.off, el campo `side` identifica al actor): `fateReroll`, `revealSighting{side,marker}` (6.3), `panzerfaustRecover{side}` (45.13). `fire/melee/opFire/returnFire` aceptan la clave libre `fateReturn:true` con special LMG|FLAME (44.2/44.4). `insideCrater{unit,enter}` también en Advance (gratis).
Reacciones: `returnFire{unit,target,ammo,pivot,special}`, `opFire{...}`, `meleeTarget`/`chooseMeleeTarget`, `counterbattery{card}`, `airSecond`, `letsGo`, `sniperResponse{choice:'eliminate'|..}`, `playReaction`, `passReaction`.

## Eventos
Cada evento es `{t:'<tipo>', ...}` (JSON). Tipos relevantes: `roll`, `hit`, `eliminated`, `moved`, `initiative`, `cube`, `turn`, `vp`, `control`, `reinforce`, `suddenDeath`, `win`. La IA/UI debe tratarlos como informativos; la verdad es el estado.


Auditoría 5: claves libres nuevas `flameTarget` (fire/melee/opFire/returnFire) y `rocket:card` (variante HE de bazooka en fire/opFire/returnFire, +1D); `rocketAPPlays` ofrece `playReaction` AP en órdenes propias; `airSecond` es obligatorio salvo sin objetivos; `S.order.smokeMarkers` sustituye `smokeUsed`.

- `S.mineMovers` (transitorio, se reinicia en cada `runAction`): `[{unit, from, to, trench}]` movimientos de la acción en curso; `S.mineCause[markerId]` = copia de `mineMovers` al revelarse unas Mines; la ventana `placeMines` ataca a esos movimientos si el marcador queda en su origen o destino (43.3, "unidades que causaron el revelado").
