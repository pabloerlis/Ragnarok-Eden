'use strict';
const assert=require('node:assert/strict');
const {build,elementsForQuest,canonicalElement,sharedTargets,efficiency,rankCandidates,accessConfirmed}=require('../web/route-engine.js');
const data=require('../web/quests.json');
const quest=(id,maps,group,xpBase,xpJob,objectives=[{action:'caçar',target:'Poring',count:5}],mapEvidence='source')=>({id,name:id,maps,group,xpBase,xpJob,objectives,mapEvidence});
const sample=[
  quest('A',['prt_fild01'],'Prontera',100,150),
  quest('B',['prt_fild01'],'Prontera',200,100,[{action:'caçar',target:'Fabre',aliases:['Lagarta'],count:5}]),
  quest('C',['prt_fild03'],'Prontera',50,300,[{action:'caçar',target:'Pupa',count:5}]),
  quest('D',['gef_fild00'],'Geffen',1000,10,[{action:'caçar',target:'Desconhecido'}]),
  quest('E',['pay_fild01','pay_fild02'],'Payon',10,null,[{action:'caçar',target:'Poring',element:'Água 2'}],'suggested'),
  quest('F',[],'Outros',null,null,[{action:'coletar',target:'Tronco'}])
];
const db={monsterElements:{Poring:{element:'Água',source:'teste'},Lagarta:'Terra',Pupa:'Terra'},mapAdjacency:{prt_fild01:['prt_fild02'],prt_fild02:['prt_fild03'],prt_fild03:[]}};
const find=(p,id)=>p.steps.find(s=>s.quests.some(q=>q.id===id));
assert.deepEqual(elementsForQuest(sample[1],db),{elements:['Terra'],unknownElementCount:0,huntObjectives:1});
assert.deepEqual(elementsForQuest(sample[1],db,()=>({checks:[0]})),{elements:[],unknownElementCount:0,huntObjectives:0});
assert.deepEqual(elementsForQuest(sample[3],db),{elements:[],unknownElementCount:1,huntObjectives:1});
assert.equal(canonicalElement('Fogo Nv. 2'),'Fogo');
assert.equal(canonicalElement({property:'Undead'}),'Maldito');
assert.equal(canonicalElement('constructor'),null);
assert.equal(canonicalElement('qualquer'),null);
assert.deepEqual(elementsForQuest(quest('dup',[],'',0,0,[{action:'caçar',target:'Lagarta',aliases:['Poring']}]),db),{elements:[],unknownElementCount:1,huntObjectives:1});
const p=build(sample,db,{mode:'proximity',startMap:'prt_fild01'});
assert.equal(p.steps.length,5);
assert.deepEqual(p.steps[0].quests.map(q=>q.id),['A','B']);
assert.deepEqual([p.steps[0].distance,p.steps[0].distanceEvidence],[0,'same-map']);
assert.deepEqual([p.steps[1].distance,p.steps[1].distanceEvidence],[2,'graph']);
assert.equal(p.steps.at(-1).map,null);
assert.equal(p.totals.xpBase,1360);
assert.equal(p.totals.xpJob,560);
assert.equal(p.totals.unknownBaseXpCount,1);
assert.equal(p.totals.unknownJobXpCount,2);
assert.equal(p.totals.unknownElementCount,1);
assert.equal(p.totals.huntObjectives,5);
assert.equal(p.totals.questCount,6);
const multi=find(p,'E');
assert.equal(multi.map,null);
assert.deepEqual(multi.maps,['pay_fild01','pay_fild02']);
assert.deepEqual(multi.alternativeMaps,multi.maps);
assert.equal(multi.confidence,'suggested');
assert.equal(find(p,'F').confidence,'unknown');
assert.equal(find(p,'D').distance,null);
const noGraph=build(sample,{monsterElements:db.monsterElements},{startMap:'prt_fild01'});
assert.equal(noGraph.steps[1].distanceEvidence,'region');
assert.equal(noGraph.steps[1].distance,null);
const noImplicitBackwards=build([sample[0],sample[2]],db,{startMap:'prt_fild03'});
assert.equal(noImplicitBackwards.steps[1].distanceEvidence,'region');
assert.equal(noImplicitBackwards.steps[1].distance,null);
const x=build(sample,db,{mode:'xp'}), j=build(sample,db,{mode:'job'});
assert.equal(x.steps[0].quests[0].id,'D');
assert.equal(j.steps[0].quests[0].id,'C');
const el=build(sample,db,{mode:'element',preferredElement:'Terra'});
assert.equal(el.steps.length,6);
assert.ok(el.steps.slice(0,2).every(s=>s.elements.includes('Terra')));
assert.ok(el.steps.flatMap(s=>s.quests).some(q=>q.id==='D'),'Elemento desconhecido não é excluído.');
assert.equal(el.totals.questCount,sample.length);
assert.equal(build([...sample,sample[0]],db).totals.questCount,sample.length);
assert.deepEqual(build([],db).steps,[]);
assert.deepEqual(build(sample,db),build(sample,db),'Roteiro determinístico.');
for(const mode of ['proximity','xp','job','element']) {
  const real=build(data.quests,data,{mode,preferredElement:'Fogo'});
  const ids=real.steps.flatMap(s=>s.quests.map(q=>q.id));
  assert.equal(real.totals.questCount,data.quests.length);
  assert.equal(ids.length,new Set(ids).size);
  assert.equal(real.totals.xpBase,data.quests.reduce((x,q)=>x+(q.xpBase??0),0));
  assert.equal(real.totals.xpJob,data.quests.reduce((x,q)=>x+(q.xpJob??0),0));
  for(const step of real.steps) for(const q of step.quests) assert.deepEqual([...step.maps].sort(),[...new Set(q.maps)].sort());
}
console.log('OK: agrupamento de mapas sem duplicar missões, rotas com conexões dirigidas, alternativas, regiões sem distância, XP, elementos, objetivos pendentes, dados incompletos e catálogo completo.');

// Guided hunts: same target and one common map, original objectives retained.
const repeat={...sample[0],id:'H',name:'H',objectives:[{action:'caçar',target:'Poring',count:11}],level:100};
const first={...sample[0],level:90}, other={...sample[2],level:120}, missing={...sample[3],level:90};
const grouped=build([first,repeat],db).steps[0], group=sharedTargets(grouped)[0];
assert.equal(group.refs.length,2);
assert.equal(group.max,11);
assert.equal(group.total,16);
assert.equal(sharedTargets(grouped,q=>({checks:q.id==='H'?[0]:[]}))[0].refs.length,1);
assert.equal(sharedTargets({...grouped,maps:['a','b']}).length,2,'uncertain alternatives never merge objectives');
assert.deepEqual(efficiency(first),{reward:100,kills:5,ratio:20});
assert.equal(efficiency(missing),null);
assert.equal(efficiency(sample[5]),null);
assert.equal(accessConfirmed(first,new Set(['prt_fild01'])),true);
assert.equal(accessConfirmed(sample[4],new Set(['pay_fild01'])),false);
const ranked=rankCandidates([first,repeat,other,missing],db,{level:100,target:120,order:'near',startMap:'prt_fild01'});
assert.equal(ranked.length,4);
assert.equal(ranked.at(-1).quest.id,'C','future quests remain after available');
assert.equal(ranked[0].distance,0);
assert.equal(ranked.find(x=>x.quest.id==='D').distance,null);
const combination=rankCandidates([first,other,missing],db,{level:100,target:120,order:'combine',activeQuests:[repeat]});
assert.equal(combination[0].quest.id,'A');
assert.equal(combination[0].inRouteMap,1);
assert.deepEqual(rankCandidates([first,repeat,other,missing],db,{level:100,target:120,confirmed:['prt_fild01'],onlyConfirmed:true}).map(x=>x.quest.id).sort(),['A','H']);
console.log('OK: alvo compartilhado, progresso individual, índice XP/abate, proximidade, combinações e acessos.');

// Individual XP ordering is not the same as summed XP per map.
const individual=build(sample,db,{mode:'xpQuest'});
assert.equal(individual.steps.length,sample.length);
assert.deepEqual(individual.steps.map(s=>s.quests[0].id),['D','B','A','C','E','F']);
const boardSample=[{...sample[0],board:'130+',level:130},{...sample[1],board:'120–140',level:120},{...sample[2],board:'120–140',level:130}];
const byBoard=build(boardSample,db,{mode:'board'});
assert.deepEqual(byBoard.steps.map(s=>s.board),['120–140','120–140','130+']);
assert.equal(byBoard.totals.questCount,3);
// Prove the small connected case reaches the actual minimum of every permutation.
const graph={start:['a','b'],a:['start','b'],b:['start','a','c'],c:['b','d'],d:['c']};
const targets=['a','b','c','d'].map(m=>quest(m,[m],'',1,1));
const exactPlan=build(targets,{mapAdjacency:graph},{mode:'proximity',startMap:'start'});
function distance(a,b){const q=[a],d=new Map([[a,0]]);for(const m of q)for(const next of graph[m]||[])if(!d.has(next)){d.set(next,d.get(m)+1);q.push(next);}return d.get(b);}
function permutations(arr){return arr.length?arr.flatMap((item,i)=>permutations(arr.filter((_,j)=>j!==i)).map(rest=>[item,...rest])):[[]];}
const best=Math.min(...permutations(targets.map(q=>q.maps[0])).map(seq=>seq.reduce((n,m,i)=>n+distance(i?seq[i-1]:'start',m),0)));
assert.equal(exactPlan.totals.knownHops,best);
assert.equal(exactPlan.totals.unknownMoves,0);
for(const step of exactPlan.steps){assert.equal(step.path.at(-1),step.map);assert.equal(step.path.length-1,step.distance);for(let i=1;i<step.path.length;i++)assert.ok(graph[step.path[i-1]].includes(step.path[i]));}
const disconnected=build(targets,{mapAdjacency:{a:['b']}},{startMap:'a'});
assert.ok(disconnected.totals.unknownMoves>0);
assert.ok(disconnected.steps.some(s=>s.distance===null&&!s.path.length));
console.log('OK: XP individual, placas, ótimo exato em grafo pequeno e caminhos dirigidos sem inventar conexões.');
