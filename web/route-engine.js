/* Deterministic, dependency-free planner. No inferred portal connections. */
(function(global) {
  'use strict';
  const collator = new Intl.Collator('pt-BR', {sensitivity:'base', numeric:true});
  const compareText = (a,b) => collator.compare(String(a??''),String(b??''));
  const normalize = value => String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const compareNames = (a,b) => compareText(a.name,b.name)||compareText(a.id,b.id);
  const boardOrder=['1–39','40–69','70–99','100–110','120–140','130+','Especiais','Entrega','SJM','Diárias','Semanais'];
  const modes=['proximity','xp','job','xpQuest','jobQuest','board','element','efficiency','az','level','map'];
  const boardRank=b=>{const i=boardOrder.indexOf(b);return i<0?boardOrder.length:i;};
  const distinct = values => [...new Set(values.filter(Boolean))];
  const knownXP = value => typeof value==='number' && Number.isFinite(value) && value>=0;
  const elements = {
    neutro:'Neutro', neutral:'Neutro', agua:'Água', water:'Água', terra:'Terra', earth:'Terra',
    fogo:'Fogo', fire:'Fogo', vento:'Vento', wind:'Vento', veneno:'Veneno', poison:'Veneno',
    sagrado:'Sagrado', holy:'Sagrado', sombrio:'Sombrio', sombra:'Sombrio', dark:'Sombrio', shadow:'Sombrio',
    fantasma:'Fantasma', ghost:'Fantasma', maldito:'Maldito', morto_vivo:'Maldito', 'morto-vivo':'Maldito',
    'morto vivo':'Maldito', undead:'Maldito'
  };
  function canonicalElement(raw) {
    if(raw && typeof raw==='object') raw=raw.element??raw.property;
    if(typeof raw!=='string') return null;
    const key=normalize(raw).replace(/\s+(?:nv\.?\s*|nivel\s*)?[1-4]$/,'');
    return Object.prototype.hasOwnProperty.call(elements,key)?elements[key]:null;
  }
  function monsterElementIndex(db) {
    const index=new Map();
    if(!db?.monsterElements || typeof db.monsterElements!=='object') return index;
    for(const [name,raw] of Object.entries(db.monsterElements)) {
      const element=canonicalElement(raw);
      if(!element) continue;
      const key=normalize(name);
      if(index.has(key) && index.get(key)!==element) index.set(key,null);
      else index.set(key,element);
    }
    return index;
  }
  function lookupObjectiveElement(o,index) {
    const explicit=canonicalElement(o.element);
    if(explicit) return explicit;
    const names=distinct([o.target,...(Array.isArray(o.aliases)?o.aliases:[])]);
    const candidate=distinct(names.map(name=>index.get(normalize(name))));
    return candidate.length===1?candidate[0]:null;
  }
  function questElements(q,index,progress) {
    const checks=new Set(typeof progress==='function'?(progress(q)?.checks||[]):[]);
    const found=[];
    let unknownElementCount=0,huntObjectives=0;
    (Array.isArray(q.objectives)?q.objectives:[]).forEach((o,i)=>{
      if(checks.has(i)||normalize(o.action)!=='cacar') return;
      huntObjectives++;
      const element=lookupObjectiveElement(o,index);
      if(element) found.push(element);
      else unknownElementCount++;
    });
    return {elements:distinct(found).sort(compareText),unknownElementCount,huntObjectives};
  }
  function elementsForQuest(q,db,progress) {
    return questElements(q,monsterElementIndex(db),progress);
  }
  function mapsForQuest(q) {
    // Keep the complete set. Two listed maps can be alternatives OR require
    // two visits: the source does not specify which, so never pick one for the user.
    return distinct((Array.isArray(q.maps)?q.maps:[]).filter(m=>typeof m==='string').map(m=>m.trim())).sort(compareText);
  }
  function regionForQuest(q) {
    const value=String(q.group??'').trim();
    if(!value||/^(?:n[ií]vel\s*)?\d+\+?$/.test(value.toLowerCase())||/^(outros|outras regiões|estoquista|dungeons|geral|especiais|entregas)$/i.test(value)) return null;
    return value;
  }
  function mapFamily(map) {
    // Map-code families are labels, NOT physical adjacency.
    return typeof map==='string'?map.match(/^([a-z]{2,5})_/i)?.[1]?.toLowerCase()||null:null;
  }
  function uniqueRegions(members) {
    return distinct(members.map(q=>q.region)).sort(compareText);
  }
  function sumXP(members,key) {
    let sum=0,unknown=0;
    for(const {quest:q} of members) {
      if(knownXP(q[key])) sum+=q[key];
      else unknown++;
    }
    return {sum,unknown};
  }
  function confidenceFor(members,maps) {
    if(!maps.length) return 'unknown';
    return members.every(m=>m.quest.mapEvidence==='source')?'source':'suggested';
  }
  function createStep(key,members) {
    const maps=members[0].maps;
    const regions=uniqueRegions(members);
    const xpBase=sumXP(members,'xpBase'), xpJob=sumXP(members,'xpJob');
    return {
      key,map:maps.length===1?maps[0]:null,maps:[...maps],
      region:regions.length===1?regions[0]:null,regions,
      family:maps.length===1?mapFamily(maps[0]):null,
      quests:members.map(m=>m.quest).sort(compareNames),
      board:members.every(m=>m.quest.board===members[0].quest.board)?members[0].quest.board:null,
      elements:distinct(members.flatMap(m=>m.elements)).sort(compareText),
      unknownElementCount:members.reduce((s,m)=>s+m.unknownElementCount,0),
      huntObjectives:members.reduce((s,m)=>s+m.huntObjectives,0),
      xpBase:xpBase.sum,xpJob:xpJob.sum,
      unknownBaseXpCount:xpBase.unknown,unknownJobXpCount:xpJob.unknown,
      confidence:confidenceFor(members,maps),
      // Not a declaration that these are interchangeable.
      alternativeMaps:maps.length>1?[...maps]:[],
      distance:null,distanceEvidence:'unknown'
    };
  }
  // Directed BFS provides actual hop counts and reconstructible paths.
  function pathIndex(graph,start) {
    const distances=new Map(), previous=new Map();
    if(!start)return {distances,previous};
    const queue=[start];distances.set(start,0);
    for(let i=0;i<queue.length;i++){
      const map=queue[i];
      if(!graph||!Object.prototype.hasOwnProperty.call(graph,map)||!Array.isArray(graph[map]))continue;
      for(const next of graph[map])if(typeof next==='string'&&!distances.has(next)){
        distances.set(next,distances.get(map)+1);previous.set(next,map);queue.push(next);
      }
    }
    return {distances,previous};
  }
  function knownDistances(graph,start){return pathIndex(graph,start).distances;}
  function connectionPath(index,start,end){
    if(!start||!end||!index.distances.has(end))return [];
    const result=[end];
    while(result.at(-1)!==start){const prev=index.previous.get(result.at(-1));if(!prev)return [];result.push(prev);}
    return result.reverse();
  }
  function relationship(step,position,distances) {
    if(!step.maps.length) return {distance:null,distanceEvidence:'unknown',rank:4};
    if(position.map && step.maps.includes(position.map))
      return {distance:0,distanceEvidence:'same-map',rank:0};
    const d=step.maps.map(m=>distances.get(m)).filter(Number.isFinite);
    if(d.length) return {distance:Math.min(...d),distanceEvidence:'graph',rank:1};
    if(position.region && step.regions.includes(position.region))
      return {distance:null,distanceEvidence:'region',rank:2};
    const family=mapFamily(position.map);
    if(family && step.family===family) return {distance:null,distanceEvidence:'family',rank:3};
    return {distance:null,distanceEvidence:'unknown',rank:4};
  }
  function positionAfter(step) {
    return {map:step.map||'',region:step.region||''};
  }
  function orderByProximity(steps,db,position) {
    // Unlocated and multi-map tasks retain a separate, explicitly uncertain suffix.
    const exact=steps.filter(s=>s.maps.length===1&&s.confidence==='source');
    const rest=steps.filter(s=>!exact.includes(s));
    const cache=new Map();
    const info=map=>{if(!cache.has(map))cache.set(map,pathIndex(db?.mapAdjacency,map));return cache.get(map);};
    function greedy(items,start){
      const remaining=[...items], ordered=[];let pos=start;
      while(remaining.length){
        const distances=info(pos.map).distances, relationships=remaining.map(step=>relationship(step,pos,distances));
        const compare=(a,b)=>{
          const ra=relationships[a],rb=relationships[b],sa=remaining[a],sb=remaining[b];
          return Number(!sa.maps.length)-Number(!sb.maps.length)||ra.rank-rb.rank
            ||(ra.distance??Infinity)-(rb.distance??Infinity)||sb.quests.length-sa.quests.length||compareText(sa.key,sb.key);
        };
        let best=0;for(let i=1;i<remaining.length;i++)if(compare(i,best)<0)best=i;
        const step=remaining.splice(best,1)[0];ordered.push(step);pos=positionAfter(step);
      }
      return ordered;
    }
    let ordered=greedy(exact,position);
    // Minimize unknown movements first, then the number of documented portal hops.
    // Small routes with known pairwise paths can be solved exactly (open-ended TSP).
    const n=exact.length, dist=(a,b)=>info(a).distances.get(b);
    const complete=n>1&&n<=12&&exact.every(a=>exact.every(b=>Number.isFinite(dist(a.map,b.map))))&&(!position.map||exact.every(a=>Number.isFinite(dist(position.map,a.map))));
    if(complete){
      const count=1<<n, dp=new Float64Array(count*n).fill(Infinity), parent=new Int16Array(count*n).fill(-1);
      for(let i=0;i<n;i++)dp[(1<<i)*n+i]=position.map?dist(position.map,exact[i].map):0;
      for(let mask=1;mask<count;mask++)for(let i=0;i<n;i++)if(mask&(1<<i)){
        const v=dp[mask*n+i];if(!Number.isFinite(v))continue;
        for(let j=0;j<n;j++)if(!(mask&(1<<j))){
          const next=(mask|(1<<j))*n+j,cost=v+dist(exact[i].map,exact[j].map);
          if(cost<dp[next]){dp[next]=cost;parent[next]=i;}
        }
      }
      let mask=count-1,end=0;for(let i=1;i<n;i++)if(dp[mask*n+i]<dp[mask*n+end])end=i;
      const result=[];while(end>=0){result.unshift(exact[end]);const prev=parent[mask*n+end];mask^=1<<end;end=prev;}
      if(result.length===n)ordered=result;
    }else if(n>1){
      // Bounded deterministic local improvement; unknown edges never count as free.
      const score=rows=>{
        let unknown=0,hops=0,prev=position.map;
        for(const row of rows){if(prev){const d=dist(prev,row.map);if(Number.isFinite(d))hops+=d;else unknown++;}prev=row.map;}
        return [unknown,hops];
      };
      const better=(a,b)=>a[0]<b[0]||(a[0]===b[0]&&a[1]<b[1]);
      let best=score(ordered), trials=0;
      // Relocate steps globally for moderate routes; cap work on large catalog imports.
      for(let pass=0;pass<3&&trials<12000;pass++){
        let move=false;
        outer:for(let i=0;i<n;i++)for(let j=0;j<n;j++){
          if(i===j)continue;if(++trials>12000)break outer;
          const rows=ordered.slice(),item=rows.splice(i,1)[0];rows.splice(j,0,item);
          const cost=score(rows);if(better(cost,best)){ordered=rows;best=cost;move=true;break outer;}
        }
        if(!move)break;
      }
    }
    const after=ordered.length?positionAfter(ordered.at(-1)):position;
    return annotateRelationships([...ordered,...greedy(rest,after)],db,position);
  }
  function xpCompare(a,b,base) {
    const key=base?'xpBase':'xpJob', unknown=base?'unknownBaseXpCount':'unknownJobXpCount';
    const aAllUnknown=a[unknown]===a.quests.length,bAllUnknown=b[unknown]===b.quests.length;
    return Number(aAllUnknown)-Number(bAllUnknown)||b[key]-a[key]||a[unknown]-b[unknown]||compareText(a.key,b.key);
  }
  function annotateRelationships(steps,db,position) {
    return steps.map(step=>{
      const index=pathIndex(db?.mapAdjacency,position.map);
      const {distance,distanceEvidence}=relationship(step,position,index.distances);
      // No exact path claim for a multi-map or merely suggested destination.
      const path=step.confidence==='source'&&step.map?connectionPath(index,position.map,step.map):[];
      position=step.confidence==='source'?positionAfter(step):{map:'',region:''};
      return {...step,distance,distanceEvidence,path};
    });
  }
  function compareQuest(a,b,mode,db){
    if(mode==='xpQuest'||mode==='jobQuest'){
      const key=mode==='jobQuest'?'xpJob':'xpBase';
      return Number(knownXP(b[key]))-Number(knownXP(a[key]))||(knownXP(a[key])&&knownXP(b[key])?b[key]-a[key]:0)||compareNames(a,b);
    }
    if(mode==='efficiency')return (efficiency(b)?.ratio??-1)-(efficiency(a)?.ratio??-1)||compareNames(a,b);
    if(mode==='board')return boardRank(a.board)-boardRank(b.board)||(a.level??0)-(b.level??0)||compareNames(a,b);
    if(mode==='level')return (a.level??0)-(b.level??0)||compareNames(a,b);
    if(mode==='map')return Number(!a.maps?.length)-Number(!b.maps?.length)||compareText(db?.mapLabels?.[a.maps?.[0]]||a.maps?.[0],db?.mapLabels?.[b.maps?.[0]]||b.maps?.[0])||compareNames(a,b);
    return compareNames(a,b);
  }
  function build(quests,db,options={}) {
    const mode=modes.includes(options.mode)?options.mode:'proximity';
    const preferred=canonicalElement(options.preferredElement);
    const index=monsterElementIndex(db), groups=new Map(), seen=new Set(), members=[];
    for(const quest of Array.isArray(quests)?quests:[]) {
      if(!quest||typeof quest.id!=='string'||seen.has(quest.id)) continue;
      seen.add(quest.id);
      const maps=mapsForQuest(quest), region=regionForQuest(quest);
      const elementData=questElements(quest,index,options.progress);
      const member={quest,maps,region,...elementData};members.push(member);
      // In elemental mode, separate different monster-element sets even if
      // they share a map. Unknown/mixed elements retain their explicit labels.
      const elementKey=mode==='element'?[elementData.elements.join('|'),Boolean(elementData.unknownElementCount),Boolean(elementData.huntObjectives)]:[];
      const perQuest=['xpQuest','jobQuest','az','level','efficiency'].includes(mode);
      const key=JSON.stringify([maps,...(!maps.length||perQuest?[quest.id]:[]),...(mode==='board'?[quest.board||'']:[]),...elementKey]);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(member);
    }
    let steps=[...groups].map(([key,m])=>createStep(key,m));
    const position={map:typeof options.startMap==='string'?options.startMap.trim():'',region:typeof options.startRegion==='string'?options.startRegion.trim():''};
    if(!position.region && position.map) {
      const regions=uniqueRegions(members.filter(m=>m.maps.length===1&&m.maps[0]===position.map));
      if(regions.length===1) position.region=regions[0];
    }
    if(mode==='proximity') steps=orderByProximity(steps,db,position);
    else {
      if(mode==='xp'||mode==='job') steps.sort((a,b)=>xpCompare(a,b,mode==='xp'));
      else if(mode==='board')steps.sort((a,b)=>boardRank(a.board)-boardRank(b.board)||Math.min(...a.quests.map(q=>q.level??0))-Math.min(...b.quests.map(q=>q.level??0))||compareText(a.key,b.key));
      else if(['xpQuest','jobQuest','az','level','efficiency','map'].includes(mode))steps.sort((a,b)=>compareQuest(a.quests[0],b.quests[0],mode,db)||compareText(a.key,b.key));
      else {
        const priority=s=>preferred&&s.elements.includes(preferred)?0:s.elements.length?1:s.huntObjectives?2:3;
        steps.sort((a,b)=>priority(a)-priority(b)||compareText(a.elements.join(', '),b.elements.join(', '))||a.unknownElementCount-b.unknownElementCount||compareText(a.key,b.key));
      }
      steps=annotateRelationships(steps,db,position);
    }
    const base=sumXP(members,'xpBase'),job=sumXP(members,'xpJob');
    const totals={
      questCount:members.length,stepCount:steps.length,xpBase:base.sum,xpJob:job.sum,
      unknownBaseXpCount:base.unknown,unknownJobXpCount:job.unknown,
      unknownMapCount:members.filter(m=>!m.maps.length).length,
      unknownElementCount:members.reduce((s,m)=>s+m.unknownElementCount,0),
      huntObjectives:members.reduce((s,m)=>s+m.huntObjectives,0),
      knownHops:steps.reduce((sum,s)=>sum+Math.max(0,(s.path?.length||0)-1),0),
      unknownMoves:steps.filter((s,i)=>(i>0||Boolean(options.startMap))&&!s.path?.length).length
    };
    const warnings=[];
    if(mode==='proximity') warnings.push('Agrupa missões por mapa; otimiza o caminho aberto nas rotas pequenas com todas as conexões conhecidas e melhora a sequência por heurística nas demais. Mapas alternativos ou sugeridos ficam separados. Distâncias são conexões de portal registradas, não tempo ou distância física. Conexões ausentes e acessos não confirmados impedem garantir uma rota globalmente mínima.');
    if(steps.some(s=>s.maps.length>1)) warnings.push('Há missões com mais de um mapa listado. Confirme se são alternativas ou se precisam de múltiplas visitas.');
    if(steps.some(s=>s.confidence==='suggested')) warnings.push('Mapas sugeridos precisam de confirmação no jogo.');
    if(totals.unknownMapCount) warnings.push('Missões sem mapa conhecido continuam no roteiro, separadamente.');
    if(totals.unknownElementCount) warnings.push('Alguns objetivos de caça não possuem elemento documentado; nenhum elemento foi inferido pelo nome.');
    if(totals.unknownBaseXpCount||totals.unknownJobXpCount) warnings.push('XP somado usa apenas valores informados; as recompensas desconhecidas não são consideradas zero.');
    return {steps,totals,warnings,mode};
  }
  // Merge only identical hunting targets on a single documented/suggested map.
  // Never promise concurrent credit: report each original objective separately.
  function sharedTargets(step,progress=()=>({checks:[]})){
    const groups=new Map();
    for(const q of step.quests||[]){
      const checks=new Set(progress(q)?.checks||[]);
      (q.objectives||[]).forEach((o,index)=>{
        if(checks.has(index))return;
        const hunt=normalize(o.action)==='cacar', shared=hunt&&!q.weeklyGuide&&step.maps?.length===1;
        const key=shared?JSON.stringify(['hunt',normalize(o.target)]):JSON.stringify([q.id,index]);
        if(!groups.has(key))groups.set(key,{key,target:o.target,action:o.action,element:canonicalElement(o.element),refs:[],max:null,total:null});
        const g=groups.get(key);g.refs.push({id:q.id,name:q.name,index,count:o.count??null});
      });
    }
    return [...groups.values()].map(g=>{
      const known=g.refs.every(r=>Number.isFinite(r.count)&&r.count>0);
      return {...g,max:known?Math.max(...g.refs.map(r=>r.count)):null,total:known?g.refs.reduce((n,r)=>n+r.count,0):null};
    }).sort((a,b)=>b.refs.length-a.refs.length||compareText(a.target,b.target));
  }
  function efficiency(q,kind='base'){
    const reward=q[kind==='job'?'xpJob':'xpBase'], objectives=q.objectives||[];
    if(q.boss||!knownXP(reward)||!objectives.length||objectives.some(o=>normalize(o.action)!=='cacar'||!Number.isInteger(o.count)||o.count<=0))return null;
    const kills=objectives.reduce((n,o)=>n+o.count,0);
    return {reward,kills,ratio:reward/kills};
  }
  function accessConfirmed(q,confirmed){
    return Boolean(q.maps?.length)&&q.maps.every(m=>confirmed.has(m));
  }
  function rankCandidates(quests,db,options={}){
    const level=Number(options.level)||1, top=Math.max(level,Number(options.target)||level), floor=Math.max(1,Number(options.minimum)||1);
    const metric=options.metric==='job'?'job':'base', preferred=canonicalElement(options.element);
    const confirmed=new Set(options.confirmed||[]), distances=knownDistances(db?.mapAdjacency,options.startMap);
    if(options.startMap)distances.set(options.startMap,0);
    const index=monsterElementIndex(db);
    const rows=[];
    for(const q of quests){
      if(q.level<floor||q.level>top)continue;
      const elems=questElements(q,index).elements;
      if(preferred&&!elems.includes(preferred))continue;
      const verified=accessConfirmed(q,confirmed);
      if(options.onlyConfirmed&&!verified)continue;
      const ds=mapsForQuest(q).map(m=>distances.get(m)).filter(Number.isFinite);
      rows.push({quest:q,efficiency:efficiency(q,metric),eligible:q.level<=level,verified,distance:ds.length?Math.min(...ds):null,elementMatch:!preferred||elems.includes(preferred)});
    }
    // A common single map is a grounded opportunity to finish distinct hunts.
    // Multi-map alternatives cannot safely be treated as the same location.
    const eligibleByMap=new Map(), activeByMap=new Map();
    for(const row of rows)if(row.eligible&&row.quest.maps?.length===1){const map=row.quest.maps[0];eligibleByMap.set(map,(eligibleByMap.get(map)||0)+1);}
    for(const q of options.activeQuests||[])if(q.level<=level&&q.maps?.length===1){const map=q.maps[0];activeByMap.set(map,(activeByMap.get(map)||0)+1);}
    for(const row of rows){
      const map=row.quest.maps?.length===1?row.quest.maps[0]:null;
      row.sameMap=map?Math.max(0,(eligibleByMap.get(map)||0)-Number(row.eligible)):0;
      row.inRouteMap=map?(activeByMap.get(map)||0):0;
    }
    const metricKey=metric==='job'?'xpJob':'xpBase';
    const distance=(a,b)=>(a.distance??Infinity)-(b.distance??Infinity);
    const reward=(a,b)=>(knownXP(b.quest[metricKey])?b.quest[metricKey]:-1)-(knownXP(a.quest[metricKey])?a.quest[metricKey]:-1);
    const ratio=(a,b)=>Number(!a.efficiency)-Number(!b.efficiency)||(b.efficiency?.ratio??0)-(a.efficiency?.ratio??0);
    return rows.sort((a,b)=>Number(b.eligible)-Number(a.eligible)||
      (options.order==='near'?distance(a,b)||ratio(a,b):options.order==='reward'?reward(a,b)||distance(a,b):options.order==='combine'?b.inRouteMap-a.inRouteMap||b.sameMap-a.sameMap||ratio(a,b)||distance(a,b):ratio(a,b)||distance(a,b))||
      compareNames(a.quest,b.quest));
  }
  const api=Object.freeze({build,compareQuest,elementsForQuest,canonicalElement,sharedTargets,efficiency,rankCandidates,accessConfirmed});
  if(typeof module==='object'&&module.exports) module.exports=api;
  else global.EdenRoute=api;
})(typeof globalThis==='object'?globalThis:this);
