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

// Complementary hunts: exact, sourced map association, level and map facets compose.
const eden=dataOrDb=>dataOrDb.quests.find(q=>q.id==='100-110-100-mutacao-vulcanica');
const dew=db.quests.find(q=>q.id==='sjm-ve-fild03');
assert.ok(dew);
const hunts=F.huntIndex(db);
assert.deepEqual(F.relatedHunts(eden(db),hunts).map(q=>q.id),[dew.id]);
const huntMatch=(quest,extra,level)=>F.matches(quest,F.prepare({...F.empty(),...extra},db,level));
assert.equal(huntMatch(eden(db),{mapHunts:['has']},50),true);
assert.equal(huntMatch(eden(db),{mapHunts:['eligible']},94),false);
assert.equal(huntMatch(eden(db),{mapHunts:['eligible']},95),true);
assert.equal(huntMatch(eden(db),{mapHunts:['eligible'],maps:['ve_fild03'],monsters:['magmaring']},100),true);
assert.equal(huntMatch(eden(db),{mapHunts:['eligible'],nearMap:'ve_fild04',hops:0},100),false);
assert.equal(huntMatch(eden(db),{mapHunts:['none']},100),false);
assert.equal(huntMatch(dew,{mapHunts:['has']},100),false);
assert.equal(huntMatch(dew,{monsters:['magmaring']},100),false);
assert.equal(huntMatch({...eden(db),mapEvidence:'suggested'},{mapHunts:['has']},100),false);
assert.equal(huntMatch({...eden(db),maps:['ve_fild03','pay_fild08']},{mapHunts:['has'],maps:['pay_fild08']},100),false);
assert.equal(F.createIndex(db).monsters.some(o=>o.value==='monstros elegíveis do mapa'),false);
console.log('OK: caçadas complementares, nível, filtros combinados, mapas alternativos e objetivos genéricos sem falsos positivos.');
const bScope=F.prepare({...F.empty(),boards:['120–140','130+']},db,131);
const scoped=db.quests.filter(q=>q.level<=131&&F.matches(q,bScope));
assert.equal(scoped.length,42);
assert.ok(scoped.every(q=>['120–140','130+'].includes(q.board)));
assert.ok(!F.matches(db.quests.find(q=>q.board==='100–110'),bScope));
console.log('OK: seleção múltipla de placas com união e nível.');

// Mission synergy across all boards; no city-only false positives.
const get=id=>db.quests.find(q=>q.id===id), rel=F.relationIndex(db);
const yeti=get('100-110-100-monstro-das-neves'), heart=get('100-110-100-minhas-bebidas-geladas'), titan=get('100-110-100-cristais-sao-duros');
const ice=F.relatedMissions(yeti,rel);
assert.equal(ice[0].quest.id,heart.id);
assert.equal(ice[1].quest.id,titan.id);
assert.deepEqual(ice[0].drops,[{mob:'Yeti',item:'Coração Glacial'}]);
assert.deepEqual(ice[1].maps,['ice_dun02']);
assert.ok(ice.some(r=>r.quest.id==='especial-yeti-brutal'));
assert.ok(ice.some(r=>r.quest.id==='entrega-coracao-glacial'&&r.maps.length===0));
assert.ok(F.relatedMissions(heart,rel).some(r=>r.quest.id===yeti.id&&r.drops.length));
assert.ok(F.relatedMissions(heart,rel).some(r=>r.quest.id===titan.id&&r.drops.some(d=>d.mob==='Titã de Gelo')));
assert.ok(!F.relatedMissions(get('entrega-coracao-glacial'),rel).some(r=>r.quest.kind==='delivery'&&r.quest.id!=='entrega-coracao-glacial'));
assert.ok(!F.relatedMissions(yeti,rel,['ice_dun01']).some(r=>r.quest.id===titan.id),'map filter must not claim unrelated maps');
const simple=(id,map,target,action='caçar',other={})=>({id,name:id,kind:'plate',maps:[map],mapEvidence:'source',objectives:[{action,target,...other}]});
const x=simple('x','ice_dun02','Yeti'), y=simple('y','ice_dun02','Yeti'), z=simple('z','ice_dun03','Yeti Brutal'), generic=simple('g','ice_dun02','Monstros do mapa','caçar',{anyMonster:true});
const synthetic={quests:[x,y,z,generic]};
const sr=F.relatedMissions(x,F.relationIndex(synthetic));
assert.equal(sr[0].quest.id,'y');assert.deepEqual(sr[0].mobs,['Yeti']);
assert.equal(sr.find(r=>r.quest.id==='g').mobs.length,0);
assert.ok(!sr.some(r=>r.quest.id==='z'));
assert.ok(!sr.some(r=>r.quest.id==='x'));
console.log('OK: Yeti, Coração Glacial, Titã, placas cruzadas, mapas exatos e entrega separada.');

// Immediate context: exact farming maps, no hand-in map or unconfirmed links.
const plan=F.mapOpportunity(yeti,db,'ice_dun02',100);
assert.equal(plan.groups[0].map,'ice_dun02');
assert.ok(plan.groups[0].rows.some(r=>r.quest.id===heart.id));
assert.ok(plan.groups[0].rows.some(r=>r.quest.id===titan.id));
assert.ok(plan.other.some(r=>r.quest.id==='entrega-coracao-glacial'));
assert.ok(plan.groups.some(g=>g.map==='ice_dun01'&&g.hops===1));
const thanatos=db.quests.find(q=>q.name==='Uma Caixa Viva');
const tower=F.mapOpportunity(thanatos,db,'tha_t06',120);
assert.equal(tower.groups[0].rows.length,5);
const seventh=tower.groups.find(g=>g.map==='tha_t07');
assert.equal(seventh.rows.length,4);
assert.deepEqual(seventh.path,['tha_t06','thana_step','tha_t07']);
assert.equal(seventh.hops,2);
assert.equal(F.mapOpportunity(thanatos,db,'tha_t02',110).groups[0].map,'tha_t02');
assert.equal(F.mapOpportunity(thanatos,db,'inventado',110).groups.length,0);
const overlap={...simple('o','ice_dun03','Yeti'),maps:['ice_dun02','ice_dun03'],level:80};
const delivery={...simple('delivery','ice_dun02','Yeti','entregar'),kind:'delivery',level:80};
const suggested={...simple('suggested','ice_dun02','Yeti'),mapEvidence:'suggested',level:80};
const reverse=simple('reverse','reverse_map','Yeti');
const fixture={quests:[x,y,z,generic,overlap,delivery,suggested,reverse],mapAdjacency:{ice_dun02:['ice_dun03'],reverse_map:['ice_dun02']}};
const locality=F.mapOpportunity(x,fixture,'ice_dun02',100);
const ids=locality.groups.flatMap(g=>g.rows.map(r=>r.quest.id));
assert.equal(ids.length,new Set(ids).size);
assert.ok(ids.includes('o')&&ids.includes('z'));
assert.ok(!ids.includes('delivery')&&!ids.includes('suggested')&&!ids.includes('reverse'));
console.log('OK: contexto de mapa, sequência dirigida, escadaria Thanatos, alternativas e deduplicação.');

// Combat facets are tied to a single verified named target, not just the quest.
assert.ok(idx.attackElements.some(x=>x.value==='Vento'));
assert.ok(idx.immuneElements.some(x=>x.value==='Água'));
assert.ok(idx.races.some(x=>x.value==='Amorfo'));
assert.ok(idx.sizes.some(x=>x.value==='Grande'));
assert.ok(huntMatch(yeti,{attackElements:['Vento'],immuneElements:['Água'],races:['Amorfo'],sizes:['Grande']},100));
assert.ok(huntMatch(yeti,{attackElements:['Fogo','Vento']},100));
assert.ok(!huntMatch(yeti,{attackElements:['Fogo']},100));
assert.ok(!huntMatch(yeti,{immuneElements:['Vento']},100));
assert.ok(!huntMatch(yeti,{races:['Dragão']},100));
const other={action:'caçar',target:'Petite Verde',element:'Terra',elementLevel:1,elementSource:'source'};
const mixed={...yeti,objectives:[...yeti.objectives,other]};
assert.ok(!huntMatch(mixed,{monsters:['yeti'],races:['Dragão']},100));
assert.ok(!huntMatch({...yeti,objectives:[{action:'caçar',target:'Monstros do mapa',anyMonster:true}]},{attackElements:['Vento']},100));
assert.deepEqual(F.validForIndex({...F.empty(),attackElements:['Vento','fake']},idx).attackElements,['Vento']);
console.log('OK: filtros de combate por objetivo exato, bônus, imunidade, raça, tamanho, genéricos e persistência.');

// Behavior facet must match the named objective, never another target in the quest.
assert.ok(idx.behaviors.some(x=>x.value==='Agressivo'));
assert.ok(huntMatch(yeti,{behaviors:['Agressivo'],attackElements:['Vento']},100));
assert.ok(!huntMatch(yeti,{behaviors:['Passivo']},100));
const passive={action:'caçar',target:'Pirralho Alfa',element:'Neutro',elementLevel:1,elementSource:'source'};
assert.ok(!huntMatch({...yeti,objectives:[...yeti.objectives,passive]},{monsters:['yeti'],behaviors:['Passivo']},100));
assert.ok(huntMatch({...yeti,objectives:[...yeti.objectives,passive]},{monsters:['pirralho alfa'],behaviors:['Passivo']},100));
assert.deepEqual(F.validForIndex({...F.empty(),behaviors:['Agressivo','fake']},idx).behaviors,['Agressivo']);
console.log('OK: comportamento documentado no mesmo objetivo e faceta persistente.');


// Inclusive, independent mission level bounds; never limited by character level.
const matchRange=(lo,hi,extra={})=>db.quests.filter(q=>F.matches(q,F.prepare({...F.empty(),minLevel:lo,maxLevel:hi,...extra},db,50)));
assert.deepEqual(matchRange('160','190'),db.quests.filter(q=>q.level>=160&&q.level<=190));
assert.deepEqual(matchRange('160',''),db.quests.filter(q=>q.level>=160));
assert.deepEqual(matchRange('','190'),db.quests.filter(q=>q.level<=190));
assert.equal(matchRange('190','160').length,0);
assert.deepEqual(matchRange('180','180'),db.quests.filter(q=>q.level===180));
assert.deepEqual(matchRange('160','190',{boards:['130+']}),db.quests.filter(q=>q.level>=160&&q.level<=190&&q.board==='130+'));
assert.equal(F.count({...F.empty(),minLevel:'160',maxLevel:'190'}),1);
assert.equal(F.sanitize({minLevel:'016',maxLevel:'301'}).minLevel,'16');
assert.equal(F.sanitize({minLevel:'1.5',maxLevel:'301'}).maxLevel,'');
assert.equal(F.validForIndex({...F.empty(),minLevel:'159',maxLevel:'191'},idx).minLevel,'159');
console.log('OK: faixa inclusiva, limites opcionais, nível futuro, intervalos invertidos, validação e facetas combinadas.');

// Advanced generic map kills use the exact roster for matching, not for creating objectives.
const odinQuest=db.quests.find(q=>q.id==='130-190-passado-do-templo');
const rMatch=(q,facets)=>F.matches(q,F.prepare({...F.empty(),...facets},db,200));
assert.ok(rMatch(odinQuest,{monsters:['angelgolt rosa'],elements:['Sagrado']}));
assert.ok(rMatch(odinQuest,{monsters:['angelgolt rosa'],immuneElements:['Sagrado']}));
assert.ok(!rMatch(odinQuest,{monsters:['angelgolt rosa'],elements:['Fantasma']}));
assert.ok(!rMatch(odinQuest,{monsters:['exterminador']}));
assert.equal(odinQuest.objectives.length,1);
assert.equal(F.boardMapCandidates(odinQuest,db).length,10);
assert.ok(F.createIndex(db).monsters.some(o=>o.value==='angelgolt rosa'));
console.log('OK: população da placa avançada em filtros combinados, sem alterar os objetivos.');

// Four possible targets share one real checklist objective, not four counters.
const frozenDaily=db.quests.find(q=>q.id==='daily-frozen-sort');
assert.equal(frozenDaily.objectives.length,2);
assert.ok(rMatch(frozenDaily,{monsters:['gazeti de cristal'],elements:['Água']}));
assert.ok(rMatch(frozenDaily,{monsters:['tita de cristal'],elements:['Água']}));
assert.ok(!rMatch(frozenDaily,{monsters:['gazeti de cristal'],elements:['Fogo']}));
assert.ok(!rMatch(frozenDaily,{monsters:['raposa raivosa']}));
assert.equal(F.questCombatObjectives(frozenDaily,db).filter(o=>o.action==='caçar').length,4);
console.log('OK: alternativas de caçada ilusionais por ID, filtro por espécie e checklist original.');

const agency=db.quests.find(q=>q.id==='daily-agency-iz-d05-i');
assert.ok(rMatch(agency,{monsters:['peixe abismal'],elements:['Água'],minLevel:'180',maxLevel:'190'}));
assert.ok(!rMatch(agency,{monsters:['sropho abismal']}));
assert.ok(!rMatch(agency,{monsters:['peixe abismal'],elements:['Fogo']}));
assert.ok(!rMatch(agency,{maxLevel:'179'}));
const local=db.quests.find(q=>q.id==='daily-sea-peixes');
assert.ok(F.mapOpportunity(local,db,'iz_d05_i',180).groups[0].rows.some(r=>r.quest.id===agency.id));
assert.equal(agency.objectives.length,1);
console.log('OK: Agência, população do piso correto, filtros, 100 abates únicos e oportunidade de mapa.');

const weeklyQuest=db.quests.find(q=>q.kind==='weekly');
assert.equal(F.weeklyCandidates(weeklyQuest,db).length,4);
assert.ok(rMatch(weeklyQuest,{boards:['Semanais'],monsters:['cecilia'],elements:['Neutro']}));
assert.ok(!rMatch(weeklyQuest,{boards:['Diárias']}));
assert.ok(!rMatch(weeklyQuest,{monsters:['bafome caotico']}));
assert.equal(weeklyQuest.objectives.length,1);
console.log('OK: variantes semanais de consulta, categoria separada e contador único.');
