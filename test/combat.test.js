const assert=require('assert');const c=require('../engine/combat');
// escalera
assert.equal(c.dieSize(0),10);assert.equal(c.dieSize(1),12);assert.equal(c.dieSize(2),20);assert.equal(c.dieSize(-2),6);assert.equal(c.dieSize(-3),0);
// ejemplo del reglamento: cañón que pivota y dispara adyacente => 2d8
assert.equal(c.dieSize(c.directFireDiceMod({range:1,printedRange:5,pivoted:true})),8);
// mismo en rango extremo => imposible
assert.equal(c.dieSize(c.directFireDiceMod({range:9,printedRange:3,pivoted:true})),0);
assert.equal(c.directFireDiceMod({range:7,printedRange:3}),-2);assert.equal(c.directFireDiceMod({range:5,printedRange:3}),-1);
// defensa: empate lo gana el defensor
assert.equal(c.isHit(15,15),false);assert.equal(c.isHit(14,15),true);
// melé: Para alemán vs Rifle US = 10; Rifle US vs Pz IV = 14
assert.equal(c.meleeTarget('GE','Para','Rifle'),10);assert.equal(c.meleeTarget('US','Rifle','PzIV'),14);
assert.equal(c.meleeDiceMod({firerPlatoon:true,targetFortified:true}),0);
// barrage: Heavy vs Morale 10 = 6, +cover 2 = 8
assert.equal(c.barrageTarget('HeavyBattery','Morale10',2),8);assert.equal(c.barrageTarget('LightMortars','Bunker',0),null);
assert.equal(c.barrageTarget('MediumBattery','Morale12',2,{woodsArtillery:true}),15);
// precisión: 13 = 1 hex al norte ; 1 = 3 hexes al norte ; 19 = centro
assert.deepEqual(c.accuracyOffset(13),[0,-1]);assert.deepEqual(c.accuracyOffset(1),[0,-3]);assert.deepEqual(c.accuracyOffset(20),[0,0]);
// ROF
assert.equal(c.becomesSpent([3,9],3),true);assert.equal(c.becomesSpent([4,9],3),false);
// ataque con dados deterministas
const dice=c.makeDice(()=>0.5);const r=c.attackRoll(dice,10,1,8);assert.equal(r.total,6+6+8);
console.log('combat tests ok');
