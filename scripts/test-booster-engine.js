/* Pure Booster guide checks, including exact-map regression tests. */
'use strict';
const assert=require('node:assert/strict');
const B=require('../web/booster-engine.js');
const db=require('../web/quests.json');

const guide={
  id:'sample-guide',title:'Guia de teste',className:'Classe de teste',
  stages:[
    {id:'first',title:'Início',minLevel:1,maxLevel:99,maps:[{label:'Mapa 1',code:'map_01'}]},
    {id:'second',title:'Evolução',minLevel:100,maxLevel:199,maps:[{code:'map_02'},{label:'Mapa sem código'},{code:'map_01'}]},
    {id:'third',title:'Final',minLevel:200,maxLevel:240,maps:[]}
  ]
};
const data={schema:1,guides:[guide]};
assert.deepEqual(B.validateData(data),{valid:true,errors:[]});
assert.equal(B.getGuide(data,'sample-guide'),guide);
assert.equal(B.getGuide(data,'unknown'),null);
assert.deepEqual(B.listGuides(null),[]);
assert.deepEqual(B.filterStages(guide).map(s=>s.id),['first','second','third']);
assert.deepEqual(B.filterStages(guide,{level:1}).map(s=>s.id),['first']);
assert.deepEqual(B.filterStages(guide,{level:99}).map(s=>s.id),['first']);
assert.deepEqual(B.filterStages(guide,{level:'100'}).map(s=>s.id),['second']);
assert.deepEqual(B.filterStages(guide,{minLevel:99,maxLevel:100}).map(s=>s.id),['first','second']);
assert.deepEqual(B.filterStages(guide,{level:240}).map(s=>s.id),['third']);
assert.deepEqual(B.filterStages(guide,{level:241}),[]);
assert.deepEqual(B.filterStages(guide,{minLevel:200,maxLevel:100}),[]);
assert.deepEqual(B.filterStages(guide,{level:100,minLevel:200}),[]);
for(const v of [0,301,1.5,'100x',true])assert.deepEqual(B.filterStages(guide,{level:v}),[]);

function bad(change){
  const broken=JSON.parse(JSON.stringify(data));change(broken);
  assert.equal(B.validateData(broken).valid,false);
  assert.ok(B.validateData(broken).errors.length);
}
bad(d=>d.schema=2);
bad(d=>d.guides.push(d.guides[0]));
bad(d=>d.guides[0].stages[1].id='first');
bad(d=>d.guides[0].stages[1].minLevel=99); // inclusive overlap
bad(d=>d.guides[0].stages[0].minLevel=3.5);
bad(d=>d.guides[0].stages[0].maxLevel=301);
bad(d=>d.guides[0].stages[0].maps.push({code:'map_01'}));
bad(d=>d.guides[0].stages[1].maps[0].code='/navi map_02');
bad(d=>d.guides[0].stages[1].maps[0].code='../map_02');
bad(d=>d.guides[0].stages[1].maps[1].label='');

const stage=guide.stages[1];
const quest=(id,maps,level,kind='plate',overrides={})=>({id,name:id,maps,level,kind,mapEvidence:'source',...overrides});
const fake={mapLabels:{map_02:'Segundo mapa'},mapAdjacency:{map_02:['map_03']},quests:[
  quest('one',['map_02'],100),
  quest('multiple',['map_02','map_01'],120),
  quest('daily',['map_02'],90,'daily',{repeat:{resetHour:4}}),
  quest('sjm',['map_02'],80,'sjm'),
  quest('delivery',['map_02'],70,'delivery'),
  quest('prefix',['map_020'],1),
  quest('near',['map_03'],1),
  quest('npc',['town'],1,'plate',{npcCoord:'map_02 10 10'}),
  quest('label',['other'],1,'plate',{name:'Segundo mapa'}),
  quest('suggested',['map_02'],1,'plate',{mapEvidence:'suggested'}),
  quest('no-evidence',['map_02'],1,'plate',{mapEvidence:undefined})
]};
const rows=B.mapQuests(stage,fake,{level:100});
assert.deepEqual(rows.map(x=>x.code),['map_02',null,'map_01']);
assert.equal(rows[0].label,'Segundo mapa');
assert.deepEqual(rows[0].quests.map(q=>q.id),['delivery','sjm','daily','one','multiple']);
assert.deepEqual(rows[0].eligible.map(q=>q.id),['delivery','sjm','daily','one']);
assert.deepEqual(rows[1].quests,[]);
assert.equal(rows[1].label,'Mapa sem código');
assert.deepEqual(rows[2].quests.map(q=>q.id),['multiple']);
assert.deepEqual(rows[2].eligible,[]);
assert.deepEqual(B.mapQuests(stage,fake,{level:100,includeHunts:false})[0].quests.map(q=>q.id),['delivery','one','multiple']);
assert.deepEqual(B.mapQuests(stage,fake,{level:100,includeHunts:false})[0].eligible.map(q=>q.id),['delivery','one']);
assert.deepEqual(B.mapQuests(stage,fake)[0].eligible,[]);
assert.deepEqual(B.associatedQuests(stage,fake).map(q=>q.id),['delivery','sjm','daily','one','multiple']);
assert.deepEqual(B.mapQuests({maps:[{label:'Segundo mapa'}]},fake)[0].quests,[]);

// Verify mapping with a real catalog row and every actual match; the
// known-map association cannot accidentally accept suggested maps.
const documented=db.quests.find(q=>q.mapEvidence==='source'&&q.maps.length);
const code=documented.maps[0];
const actual=B.mapQuests({maps:[{code}]},db,{level:documented.level})[0];
assert.ok(actual.quests.some(q=>q.id===documented.id));
assert.ok(actual.quests.every(q=>q.maps.includes(code)&&q.mapEvidence==='source'));
assert.ok(actual.eligible.every(q=>q.level<=documented.level));
for(const q of db.quests.filter(q=>q.mapEvidence!=='source')){
  const found=B.associatedQuests({maps:q.maps.map(code=>({code}))},db);
  assert.ok(!found.some(x=>x.id===q.id));
}
console.log('Booster: filtros de nível, contrato de dados, elegibilidade, associação exata e deduplicação validados.');
