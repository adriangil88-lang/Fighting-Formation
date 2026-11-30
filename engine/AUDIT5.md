# AUDIT5 — reglas 33-38 (fin del reglamento: no existen 39-40), Resumen de órdenes (p28), ayudas p26-27, Playbook 41-45 y 50
Tests: test/audit5.test.js (~57 casos). OK = conforme sin cambios; FIX = corregido; DOUBT = ver RULES_DOUBTS.md (A5-n).

| Regla | Estado | Código / test |
|---|---|---|
| 33 Asset order, Corps Assets, coste y robo | OK | assets.js, rules.js genPrep; test Asset |
| 33 Command and Control, Demolitions, Counterbattery | OK | idem; tests C&C/Demolitions/CB |
| 33 Fighter / Fighter Bomber, 2ª barrage | FIX (A5-3) | rules.js `airSecond` |
| 33 Let's Go | OK | pending letsGo |
| 34 Eventos (14): Breeze, Command Confusion, Cunning Plan, Dogfight, Field Promotion, Hero, Weapon Malfunction, Interrogation, Medic, Steady On, Corps Assets | OK; Hero/Malfunction DOUBT A5-1 | events.js, core.js `reactionCost` |
| 35 / 35.3 Combined Arms | FIX (A5-5) | `reactionOptions` forceAmmo |
| 36 Rally (modificadores y resultados) | OK | test Rally |
| 37 Sniper | OK | test Sniper |
| 38 Support, reshuffle | OK | test Support |
| Wire / Roadblock (salida, coste doble, reverse x3, trinchera) | OK | movement.js entryCost; tests Wire |
| Bazooka/Panzerfaust/RPzB | FIX (A5-2) | `rocketVariants`, `rocketAPPlays` |
| Resumen de órdenes (p28) | OK | genPrep/genAct |
| Hit markers F/M, Spent, Initiative 20, Op Fire tras MP | OK | tests varios |
| Playbook 41 (Bog, breach, cráteres, minas 43.3) | OK | tests 42.11/42.12/43.3 |
| Playbook 44.1-44.6 especiales (APCR/HEAT/LMG/Smoke/WP/Flame/Unhook) | FIX Flame (A5-6) | `flameTarget` |
| Playbook 45.15 Smoke Grenades, Light Mortars, Piper Cub | FIX (A5-4) | smokePlace en events.js |
| Playbook 50 / recuento de cartas (54) | OK | test cartas |
