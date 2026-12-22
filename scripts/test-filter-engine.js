'use strict';
const assert=require('node:assert/strict');
const F=require('../web/filter-engine.js');
const db=require('../web/quests.json');
const q={level:100,kind:'plate',group:'A',maps:['a','d'],access:{type:'normal'},mapEvidence:'source',xpBase:150,xpJob:100,objectives:[
  {action:'caçar',target:'Árvore',element:'Terra',elementSource:'source'},
  {action:'caçar',target:'Fênix',aliases:['Phoenix'],element:'Fogo',elementSource:'source'},
  {action:'caçar',target:'Sem fonte',element:'Água'}
]};
const testDb={quests:[q],mapAdjacency:{a:['b'],b:['c']},mapLabels:{a:'Origem'}};
const match=(changes,quest=q,source=testDb,status='available')=>F.matches(quest,F.prepare({...F.empty(),...changes},source),()=>status);
assert.ok(match({levels:['100','110'],elements:['Fogo','Água'],monsters:['fenix'],maps:['a','x'],groups:['A'],kinds:['plate'],access:['normal'],statuses:['available'],mapEvidence:['source'],minBase:'150',minJob:'100',nearMap:'a',hops:0}));
assert.ok(!match({levels:['110','120'],elements:['Fogo']}));
assert.ok(!match({elements:['Fogo'],monsters:['arvore']}),'Different objectives must not be conflated');
assert.ok(match({elements:['Fogo'],monsters:['phoenix']}));
assert.ok(match({elements:['unknown'],monsters:['sem fonte']}));
assert.ok(!match({elements:['Água'],monsters:['sem fonte']}));
assert.ok(!match({maps:['d'],nearMap:'a',hops:0}),'Map selections and proximity must match the same map');
assert.ok(match({nearMap:'d',hops:0}),'An unconnected origin is still its own map');
assert.ok(!match({nearMap:'b',hops:5}),'Directed routes cannot be reversed');
assert.equal(F.knownDistances(testDb.mapAdjacency,'a',2).get('c'),2);
assert.ok(!F.knownDistances(testDb.mapAdjacency,'a',1).has('c'));
assert.ok(!match({minBase:'151'}));
assert.ok(!match({minJob:'1'},{...q,xpJob:null}));
assert.ok(!match({statuses:['delivered']}));
assert.ok(match({access:['unconfirmed']}));
assert.ok(!match({mapEvidence:['unknown']}));
assert.ok(match({mapEvidence:['unknown']},{...q,maps:[]}));
assert.deepEqual(F.sanitize(null,{elementFilter:'Fogo',access:'quest',status:'working'}).elements,['Fogo']);
assert.deepEqual(F.sanitize({levels:['100','100',100],hops:-1}).levels,['100']);
assert.equal(F.sanitize({hops:-1}).hops,2);
const idx=F.createIndex(db);
assert.ok(idx.monsters.some(x=>x.value==='magmaring'));
assert.ok(idx.maps.some(x=>x.value==='ve_fild03'));
assert.ok(idx.levels.length>20);
const valid=F.validForIndex({...F.empty(),levels:['100','999'],nearMap:'fake'},idx);
assert.deepEqual(valid.levels,['100']);assert.equal(valid.nearMap,'');
const ctx=F.prepare({...F.empty(),levels:['100','110'],monsters:['magmaring'],elements:['Fogo'],maps:['ve_fild03'],nearMap:'ve_fild03',hops:0},db);
assert.deepEqual(db.quests.filter(q=>F.matches(q,ctx)).map(q=>q.id),['100-110-100-mutacao-vulcanica']);
console.log('OK: seleção OR, combinação AND, alvos coerentes, mapas compatíveis, proximidade dirigida, XP, migração e catálogo real.');
