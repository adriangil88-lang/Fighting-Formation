const a=require('assert');const t=require('../engine/terrain');
a.equal(t.entryCost('leg',{type:'rough'}),2);
a.equal(t.entryCost('leg',{type:'open',features:['road']},{alongRoad:true}),1);
a.equal(t.entryCost('wheel',{type:'open',features:['road']},{alongRoad:true}),0.25);
// ejemplo reglamento: leg hill+edificio: 2 + 1 por nivel = 3
a.equal(t.entryCost('leg',{type:'building'},{levelUp:1}),3);
// oruga de depresión(-1) a colina nivel 1 en abierto: 1 + 3*2 = 7 (nivel +2). Reglamento: +6 MP por cambio de 2 niveles
a.equal(t.entryCost('track',{type:'open'},{levelUp:2}),7);
a.equal(t.entryCost('track',{type:'building',centerOnArtwork:true}),Infinity);
a.equal(t.entryCost('track',{type:'open'},{hexsides:['bocage']}),7);
a.equal(t.entryCost('wheel',{type:'open'},{hexsides:['bocage']}),Infinity);
a.equal(t.entryCost('leg',{type:'open'},{forts:['roadblock']}),2);
a.equal(t.entryCost('leg',{type:'open'},{forts:['wire']}),'advanceOnly');
console.log('terrain ok');
