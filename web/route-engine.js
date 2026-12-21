/* Deterministic, dependency-free planner. No inferred portal connections. */
(function(global) {
  'use strict';
  const collator = new Intl.Collator('pt-BR', {sensitivity:'base', numeric:true});
  const compareText = (a,b) => collator.compare(String(a??''),String(b??''));
  const normalize = value => String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const compareNames = (a,b) => compareText(a.name,b.name)||compareText(a.id,b.id);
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
  // Optional future catalog field: explicit directed map connection graph
  // {mapId:[reachableMapId,...]}. The current catalog has no such graph.
  function knownDistances(graph,start) {
    const distances=new Map();
    if(!start||!graph||typeof graph!=='object'||!Array.isArray(graph[start])) return distances;
    const queue=[start];distances.set(start,0);
    for(let i=0;i<queue.length;i++) {
      const map=queue[i];
      if(!Object.prototype.hasOwnProperty.call(graph,map)||!Array.isArray(graph[map])) continue;
      for(const next of graph[map]) {
        if(typeof next==='string'&&!distances.has(next)) {
          distances.set(next,distances.get(map)+1);
          queue.push(next);
        }
      }
    }
    return distances;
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
    const remaining=[...steps], ordered=[];
    while(remaining.length) {
      const distances=knownDistances(db?.mapAdjacency,position.map);
      let bestIndex=0;
      const relationships=remaining.map(step=>relationship(step,position,distances));
      const compare=(a,b)=>{
        const ra=relationships[a],rb=relationships[b],sa=remaining[a],sb=remaining[b];
        return Number(!sa.maps.length)-Number(!sb.maps.length)
          ||ra.rank-rb.rank
          ||(ra.distance??Infinity)-(rb.distance??Infinity)
          ||sb.quests.length-sa.quests.length
          ||compareText(sa.key,sb.key);
      };
      for(let i=1;i<remaining.length;i++) if(compare(i,bestIndex)<0) bestIndex=i;
      const step=remaining.splice(bestIndex,1)[0];
      const {distance,distanceEvidence}=relationships[bestIndex];
      ordered.push({...step,distance,distanceEvidence});
      position=positionAfter(step);
    }
    return ordered;
  }
  function xpCompare(a,b,base) {
    const key=base?'xpBase':'xpJob', unknown=base?'unknownBaseXpCount':'unknownJobXpCount';
    const aAllUnknown=a[unknown]===a.quests.length,bAllUnknown=b[unknown]===b.quests.length;
    return Number(aAllUnknown)-Number(bAllUnknown)||b[key]-a[key]||a[unknown]-b[unknown]||compareText(a.key,b.key);
  }
  function annotateRelationships(steps,db,position) {
    return steps.map(step=>{
      const {distance,distanceEvidence}=relationship(step,position,knownDistances(db?.mapAdjacency,position.map));
      position=positionAfter(step);
      return {...step,distance,distanceEvidence};
    });
  }
  function build(quests,db,options={}) {
    const mode=['proximity','xp','job','element'].includes(options.mode)?options.mode:'proximity';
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
      const key=JSON.stringify([maps,...(!maps.length?[quest.id]:[]),...elementKey]);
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
      huntObjectives:members.reduce((s,m)=>s+m.huntObjectives,0)
    };
    const warnings=[];
    if(mode==='proximity') warnings.push('Agrupamento por mapa e região do catálogo. Quando há conexões registradas, o número indica o menor trajeto conhecido de portais até um dos mapas listados. Mesma região ou família de código não significa que os mapas são vizinhos; sem conexões documentadas, não há estimativa de distância.');
    if(steps.some(s=>s.maps.length>1)) warnings.push('Há missões com mais de um mapa listado. Confirme se são alternativas ou se precisam de múltiplas visitas.');
    if(steps.some(s=>s.confidence==='suggested')) warnings.push('Mapas sugeridos precisam de confirmação no jogo.');
    if(totals.unknownMapCount) warnings.push('Missões sem mapa conhecido continuam no roteiro, separadamente.');
    if(totals.unknownElementCount) warnings.push('Alguns objetivos de caça não possuem elemento documentado; nenhum elemento foi inferido pelo nome.');
    if(totals.unknownBaseXpCount||totals.unknownJobXpCount) warnings.push('XP somado usa apenas valores informados; as recompensas desconhecidas não são consideradas zero.');
    return {steps,totals,warnings,mode};
  }
  const api=Object.freeze({build,elementsForQuest,canonicalElement});
  if(typeof module==='object'&&module.exports) module.exports=api;
  else global.EdenRoute=api;
})(typeof globalThis==='object'?globalThis:this);
