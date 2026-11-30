# INTERFACES — hooks para engine/fire.js (combate)

rules.js carga `fire.js` (implementación fiel del reglamento; el stub provisional fue eliminado). Campos extra de `shot`: `bonusD` (+1D), `wp` (humo -> WP, US), `flameTarget` (id). `assetShot` admite `plusD`, `minRange/maxRange` (Bazooka/Panzerfaust/RPzB) y aviación (`air`, `srs[]`). Otros exports: `flameEffect`, `placeSmoke`, `scatter(S,sr,roll)`, `rowDir`, `barrageCover`, `meleeRow/Col`, `barrageCol`.
Todas las funciones reciben el estado de trabajo `S` (ya clonado por apply: MUTAR libremente), el `rng` (función 0..1) y `log` (array donde `push` de eventos JSON). No deben tirar fuera de `rng`.

| Función | Firma | Uso |
|---|---|---|
| `directFire` | `(S, shot, rng, log)` | Fire, Return Fire, Op Fire, Assault. `shot = {attacker, target(hex), ammo, mode:'fire'\|'assault'\|'opfire'\|'return', special, pivot, combinedArms, noHindrance, neverSpent}` |
| `meleeFire` | `(S, {attacker, target, mode}, rng, log)` | Melé (24.x/Playbook) |
| `minesAttack` | `(S, mine, unitId, rng, log)` | Minas al entrar |
| `barrage` | `(S, req, rng, log)` | `req = {card, asset, side, sr, smoke, wp, air, accBonus, autoAccurate}` |
| `assetShot` | `(S, req, rng, log)` | Assets de disparo directo (Fighter Bomber, etc.) |
| `wpAttack`, `addSmoke` | `(S, ...)` | Humo / fósforo |

Ayudantes compartidos (usar, no reimplementar):
- `core.hitUnit(S,u,kind?,log)`, `core.eliminateUnit(S,u,log,why)` (pelotón -> 2 escuadras, transfiere hit markers, notifica victoria), `core.revealSighting`.
- `shots.shotInfo(S,shot)` (rango, LOS, modificadores), `shots.coverFor`, `shots.defenseValue`, `shots.candidateTargets`.
- `hits.drawKind(S,type,rng)` / `returnKind` / `face` / `pImmobilized`.
- `fire.scatter`, `meleeRow/meleeCol/barrageCol` como mapeo de unidades a filas/columnas de las tablas (tables.js).
Tras fire.js, `rules.js` hace `cleanup` (unidades muertas, control, VP) — no es necesario hacerlo dentro.
