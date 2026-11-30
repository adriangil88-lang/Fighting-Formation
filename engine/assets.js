'use strict';
// 54 cartas de activos (US29_card01..54). Identificadas por OCR del título y texto de cada carta; cuadran con los recuentos del Playbook 45.
// kind: order | reaction. Las baterías usan filas de la Barrage Table; 'smoke' = puede hacer barrage de humo; 'pre' = +6 precisión (+12 entregando Fate) salvo LightMortars (+12 fijo).
const A = {};
const add = (ids, side, def) => ids.forEach(n => { A[n] = Object.assign({ id: n, side }, def); });
// US
add([1,2,3], 'US', { type:'Counterbattery', kind:'reaction', cancels:'GE Battery', removeCanceled:true });
add([4,5], 'US', { type:'LightMortars', kind:'order', barrage:'LightMortars', spotter:'freshInfantry', srMin:2, srMax:24, accuracy:12, fateNeeded:false });
add([6], 'US', { type:'MortarBattery', kind:'order', barrage:'MortarBattery', accuracy:6, accuracyFate:12 });
add([7,8,9], 'US', { type:'MortarBattery', kind:'order', barrage:'MortarBattery', smoke:true, accuracy:6, accuracyFate:12 });
add([10], 'US', { type:'MediumBattery', kind:'order', barrage:'MediumBattery', accuracy:6, accuracyFate:12 });
add([11,12], 'US', { type:'MediumBattery', kind:'order', barrage:'MediumBattery', smoke:true, accuracy:6, accuracyFate:12 });
add([13,14], 'US', { type:'HeavyBattery', kind:'order', barrage:'HeavyBattery', smoke:true, accuracy:6, accuracyFate:12 });
add([15], 'US', { type:'SuperHeavyBattery', kind:'order', barrage:'SuperHeavyBattery', accuracy:6, accuracyFate:12 }); // ver nota: OCR "HEAVY"; 45.16 da 1 carta US Super Heavy
add([16,17,18], 'US', { type:'SmokeGrenades', kind:'reaction', when:'startOfAdvanceAssaultMove' });
add([19], 'US', { type:'Demolitions', kind:'order', fateReturnsToHand:true });
add([20,21], 'US', { type:'CommandControl', kind:'order' });
add([22,23,24,25,26,27], 'US', { type:'Bazooka', kind:'reaction', fp:17, minRange:1, maxRange:2 });
add([28], 'US', { type:'Fighter', kind:'order', barrage:'Fighter', air:true });
add([29,30,31,32,33], 'US', { type:'FighterBomber', kind:'order', barrage:'FighterBomber', air:true });
add([34], 'US', { type:'LetsGo', kind:'reaction', when:'turnAdvance' });
// Alemania
add([35,36,37], 'GE', { type:'Counterbattery', kind:'reaction', cancels:'US Battery', removeCanceled:true });
add([38], 'GE', { type:'LightBattery', kind:'order', barrage:'LightBattery', accuracy:6, accuracyFate:12 });
add([39,40], 'GE', { type:'MediumBattery', kind:'order', barrage:'MediumBattery', smoke:true, accuracy:6, accuracyFate:12 });
add([41], 'GE', { type:'MediumBattery', kind:'order', barrage:'MediumBattery', accuracy:6, accuracyFate:12 });
add([42], 'GE', { type:'HeavyBattery', kind:'order', barrage:'HeavyBattery', accuracy:6, accuracyFate:12 });
add([43], 'GE', { type:'HeavyBattery', kind:'order', barrage:'HeavyBattery', smoke:true, accuracy:6, accuracyFate:12 });
add([44], 'GE', { type:'MortarBattery', kind:'order', barrage:'MortarBattery', accuracy:6, accuracyFate:12 });
add([45], 'GE', { type:'MortarBattery', kind:'order', barrage:'MortarBattery', smoke:true, accuracy:6, accuracyFate:12 });
add([46], 'GE', { type:'Fighter', kind:'order', barrage:'Fighter', air:true });
add([47], 'GE', { type:'FighterBomber', kind:'order', barrage:'FighterBomber', air:true });
add([48], 'GE', { type:'SmokeGrenades', kind:'reaction', when:'startOfAdvanceAssaultMove' });
add([49], 'GE', { type:'Panzerfaust', kind:'reaction', fp:41, minRange:1, maxRange:1, ubiquitous:true });
add([50,51,52], 'GE', { type:'RPzB', kind:'reaction', fp:33, minRange:1, maxRange:2 });
add([53,54], 'GE', { type:'CommandControl', kind:'order' });
const DECK = { US: Object.values(A).filter(c=>c.side==='US').map(c=>c.id), GE: Object.values(A).filter(c=>c.side==='GE').map(c=>c.id) };
const isBattery = (c) => /Battery$/.test(c.type);
module.exports = { ASSETS: A, DECK, isBattery };
