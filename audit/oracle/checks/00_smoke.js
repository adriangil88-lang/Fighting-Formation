'use strict';
// Ejemplo mínimo de check (formato). Regla 1.2 (Initiative Track): la posición se mantiene en -20..20.
module.exports = { id: 'SMOKE', step(ctx, e) { const i = e.next.init; if (i < -20 || i > 20) ctx.viol('INIT-RANGE', 'init fuera de rango ' + i); else ctx.ok('INIT-RANGE'); } };
