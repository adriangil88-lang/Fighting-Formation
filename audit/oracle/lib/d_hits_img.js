'use strict';
// Transcripción INDEPENDIENTE de los 10 marcadores de impacto (Hit_Inf_*.png / Hit_Veh_*.png del vmod, ampliados x6) y del recuento por pareja
// (buildFile.xml del vmod: 78 CardSlot "INF - X (Y)"; el recuento NO está impreso en el reglamento).
// rally = número del círculo (rojo = true si el número está en rojo: el rally fallido elimina, 36); F/M = círculos "F" (no dispara) y "M" (no mueve) impresos.
const INF = { Pinned: { rally: 8, red: false, F: false, M: true }, Broken: { rally: 12, red: false, F: true, M: true }, Shaken: { rally: 6, red: false, F: false, M: false }, Suppressed: { rally: 10, red: false, F: true, M: false }, UncKill: { rally: 14, red: true, F: true, M: true } };
const VEH = { Immobilized: { rally: 18, red: true, F: false, M: true }, Stunned: { rally: 12, red: false, F: true, M: true }, Rattled: { rally: 14, red: false, F: false, M: false }, Panicked: { rally: 10, red: false, F: true, M: false }, UncKill: { rally: 16, red: true, F: true, M: true } };
// "INF - <cara infantería> (<cara vehículo>)" : n.º de piezas
const PAIRS = { 'Broken/Panicked': 6, 'Broken/Rattled': 2, 'Broken/Stunned': 6, 'Pinned/Immobilized': 10, 'Pinned/UncKill': 10, 'Shaken/Immobilized': 5, 'Shaken/Panicked': 1, 'Shaken/Rattled': 8, 'Shaken/Stunned': 1, 'Shaken/UncKill': 5, 'Suppressed/Immobilized': 5, 'Suppressed/Panicked': 5, 'Suppressed/Stunned': 5, 'Suppressed/UncKill': 5, 'UncKill/Rattled': 4 };
module.exports = { INF, VEH, PAIRS };
