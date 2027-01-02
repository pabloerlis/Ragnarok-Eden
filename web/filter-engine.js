/* Faceted quest search. AND across categories, OR within each selection.
   Proximity uses only directed edges explicitly present in the LATAM catalog. */
(function(global){
  'use strict';
  const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const collator=new Intl.Collator('pt-BR',{sensitivity:'base',numeric:true});
  const keys=['levels','elements','attackElements','immuneElements','races','sizes','behaviors','monsters','maps','groups','kinds','access','statuses','mapEvidence','mapHunts','boards'];
  const labels={levels:'Níveis',elements:'Elemento do monstro',attackElements:'Ataque vantajoso (>100%)',immuneElements:'Imune ao ataque',races:'Raça do monstro',sizes:'Tamanho do monstro',behaviors:'Comportamento do monstro',monsters:'Monstros-alvo',maps:'Mapas',groups:'Regiões / grupos',kinds:'Tipo de missão',access:'Acesso',statuses:'Estado',mapEvidence:'Evidência do mapa',mapHunts:'Caçadas extras no mapa',boards:'Placas'};
  const elements=['Neutro','Água','Terra','Fogo','Vento','Veneno','Sagrado','Sombrio','Fantasma','Maldito'];
  const accessLabels={normal:'Sem quest documentada',npc:'Entrada por NPC',quest:'Quest indicada',item:'Item de acesso',unknown:'Acesso a confirmar',unconfirmed:'Sem confirmação completa'};
  const statusLabels={available:'Na placa',working:'Em andamento',ready:'Pronta',delivered:'Entregue'};
  const boardNames={'1–39':'Placa 1–39','40–69':'Placa 40–69','70–99':'Placa 70–99','100–110':'Placa 100–110','120–140':'Placa 120–140','130+':'Placa avançada · 130–190+','Especiais':'Caçadas especiais','Entrega':'Entrega de itens','SJM':'Sociedade de Monstros','Diárias':'Caçadas diárias','Semanais':'Missões semanais'};
  const kindLabels={plate:'Placa por nível',special:'Caçada especial',delivery:'Entrega de itens',sjm:'Sociedade de Monstros',daily:'Missão diária de mapa',weekly:'Missão semanal'};
  const evidenceLabels={source:'Mapa citado em fonte',suggested:'Mapa sugerido',unknown:'Sem mapa conhecido'};
  const option=(value,label,search='')=>({value:String(value),label:String(label),search:normalize(label+' '+search+' '+value)});
  const unique=a=>[...new Set(a)];
  // Group explicit race subtypes by base race, but preserve full value on the combat card.
  const raceGroup=value=>String(value||'').replace(/\s*\([^)]*\)\s*$/,'').trim();
  const profileFor=(db,o)=>{const p=o.mobIds?.length===1?db?.campaignMonsterProfiles?.[o.mobIds[0]]:db?.monsterProfiles?.[o.target];return p&&p.element===o.element&&p.elementLevel===o.elementLevel?p:null;};
  const affinityFor=(db,o,attack)=>{
    const table=db?.elementalDamage,idx=table?.attackOrder?.indexOf(attack);
    return o.elementSource&&idx>=0?table.rows?.[o.element]?.[o.elementLevel]?.values?.[idx]:undefined;
  };

  function empty(){return {...Object.fromEntries(keys.map(k=>[k,[]])),nearMap:'',hops:2,minBase:'',minJob:'',minLevel:'',maxLevel:''};}
  function parseLevelBound(raw){
    return typeof raw==='string'&&/^\d{1,3}$/.test(raw)&&Number(raw)>=1&&Number(raw)<=300?String(Number(raw)):'';
  }
  function hasLevelRange(f){return Boolean(f.minLevel||f.maxLevel);}
  function levelInRange(level,f){return (!f.minLevel||level>=Number(f.minLevel))&&(!f.maxLevel||level<=Number(f.maxLevel));}
  function sanitize(value,legacy={}){
    const f=empty(), raw=value&&typeof value==='object'&&!Array.isArray(value)?value:null;
    if(raw){
      for(const key of keys)if(Array.isArray(raw[key]))f[key]=unique(raw[key].filter(v=>typeof v==='string'&&v.length>0&&v.length<=180)).slice(0,400);
      if(typeof raw.nearMap==='string'&&/^[a-zA-Z0-9_]{0,64}$/.test(raw.nearMap))f.nearMap=raw.nearMap;
      if(Number.isInteger(raw.hops)&&raw.hops>=0&&raw.hops<=15)f.hops=raw.hops;
      for(const k of ['minLevel','maxLevel'])f[k]=parseLevelBound(raw[k]);
      for(const k of ['minBase','minJob'])if(typeof raw[k]==='string'&&/^\d{1,12}$/.test(raw[k]))f[k]=String(Number(raw[k]));
    }else{
      if(legacy.elementFilter&&legacy.elementFilter!=='all')f.elements=[String(legacy.elementFilter)];
      if(legacy.access&&legacy.access!=='all')f.access=[String(legacy.access)];
      if(legacy.status&&legacy.status!=='all')f.statuses=[String(legacy.status)];
    }
    return f;
  }
  // Generic kill counters remain untouched; map monsters are search/filter candidates only.
  function boardMapCandidates(q,db,maps=q.maps||[]){
    if(!(q.objectives||[]).some(o=>normalize(o.action)==='cacar'&&(o.anyMonster||o.target==='Monstros do mapa')))return [];
    if(q.agencyGuide)return maps.flatMap(m=>(db.illusionMapPopulations?.[m]?.entries||[]).map(v=>{
      const p=db.campaignMonsterProfiles?.[v.id]||Object.values(db.monsterProfiles||{}).find(p=>p.id===v.id);
      return {action:'caçar',target:v.name,element:v.element,elementLevel:v.elementLevel,elementSource:v.spawnSource||v.source||db.illusionMapPopulations[m].source,mapProfile:p};
    }));
    if(q.board!=='130+')return [];
    return maps.flatMap(m=>(db.boardMapMonsters?.[m]?.entries||[]).map(v=>({action:'caçar',target:v.name,element:v.element,elementLevel:v.elementLevel,elementSource:db.boardMapMonsters[m].source,mapProfile:v})));
  }
  function weeklyCandidates(q,db){
    if(!q.weeklyGuide)return [];
    const w=(db.standaloneAccesses||[]).find(a=>a.id===q.weeklyGuide)?.weekly;
    if(!w)return [];
    const bosses=(db.illusionSpecialBosses?.[q.maps[0]]||[]);
    return w.variants.flatMap(v=>{
      const b=bosses.find(b=>b.id===v.mobId), p=b?.profile;
      return p?[{action:'caçar',target:b.name,count:w.count,element:p.element,elementLevel:p.elementLevel,elementSource:p.source,mapProfile:p,weeklyBossId:b.id}]:[];
    });
  }
  // A single checklist objective can represent one randomly selected monster.
  function questCombatObjectives(q,db){
    if(q.weeklyGuide)return weeklyCandidates(q,db);
    return (q.objectives||[]).flatMap(o=>o.mobIds?.length?o.mobIds.flatMap(id=>{
      const p=db.campaignMonsterProfiles?.[id];if(!p)return [];
      return [{action:'caçar',target:p.name,count:o.count,element:p.element,elementLevel:p.elementLevel,elementSource:p.source,mobIds:[id],mapProfile:p,aliases:o.mobIds.length===1?o.aliases:[]}];
    }):[o]);
  }
  function createIndex(db){
    const quests=db.quests||[], monsterMap=new Map(), maps=new Set(), graphNodes=new Set(), groups=new Set(), levels=new Set();
    for(const q of quests){
      levels.add(String(q.level));groups.add(q.group);
      for(const map of q.maps||[])maps.add(map);
      for(const o of [...questCombatObjectives(q,db),...boardMapCandidates(q,db)]){
        if(normalize(o.action)!=='cacar'||o.anyMonster)continue;
        const key=normalize(o.target);
        if(!key)continue;
        const aliases=Array.isArray(o.aliases)?o.aliases:[];
        if(!monsterMap.has(key))monsterMap.set(key,{label:o.target,aliases:new Set()});
        for(const a of aliases)monsterMap.get(key).aliases.add(a);
      }
    }
    for(const [from,to] of Object.entries(db.mapAdjacency||{})){
      graphNodes.add(from);if(Array.isArray(to))for(const dest of to)graphNodes.add(dest);
    }
    const sorted=arr=>arr.sort((a,b)=>collator.compare(a.label,b.label)||collator.compare(a.value,b.value));
    const mapOption=m=>option(m,db.mapLabels?.[m]?db.mapLabels[m]+' · '+m:m,m);
    const data={
      boards:Object.entries(boardNames).filter(([b])=>quests.some(q=>q.board===b)).map(([b,label])=>option(b,label)),
      levels:[...levels].sort((a,b)=>Number(a)-Number(b)).map(v=>option(v,'Nível '+v)),
      elements:[...elements.map(v=>option(v,v)),option('unknown','Sem elemento confirmado')],
      attackElements:elements.map(v=>option(v,v+' · dano bônus')),
      immuneElements:elements.map(v=>option(v,v+' · 0% de dano')),
      races:sorted(unique(Object.values(db.monsterProfiles||{}).map(p=>raceGroup(p.race)).filter(Boolean)).map(v=>option(v,'Raça: '+v))),
      sizes:sorted(unique(Object.values(db.monsterProfiles||{}).map(p=>p.size).filter(Boolean)).map(v=>option(v,'Tamanho: '+v))),
      behaviors:sorted(unique(Object.values(db.monsterProfiles||{}).flatMap(p=>p.behavior||[])).map(v=>option(v,v))),
      monsters:sorted([...monsterMap].map(([key,x])=>option(key,x.label,[...x.aliases].join(' ')))),
      maps:sorted([...maps].map(mapOption)),
      groups:sorted([...groups].filter(Boolean).map(v=>option(v,v))),
      kinds:Object.entries(kindLabels).map(([v,l])=>option(v,l)),
      access:Object.entries(accessLabels).map(([v,l])=>option(v,l)),
      statuses:Object.entries(statusLabels).map(([v,l])=>option(v,l)),
      mapEvidence:Object.entries(evidenceLabels).map(([v,l])=>option(v,l)),
      mapHunts:[option('has','Com caçadas extras cadastradas'),option('eligible','Com caçadas extras no meu nível'),option('none','Sem caçadas extras cadastradas')],
      nearMap:sorted(unique([...maps,...graphNodes,...Object.keys(db.mapLabels||{})]).map(mapOption))
    };
    return data;
  }
  function validForIndex(f,index){
    const clean=sanitize(f);
    for(const key of keys){const allowed=new Set(index[key].map(o=>o.value));clean[key]=clean[key].filter(v=>allowed.has(v));}
    if(clean.nearMap&&!index.nearMap.some(o=>o.value===clean.nearMap))clean.nearMap='';
    return clean;
  }
  function knownDistances(graph,start,limit=15){
    const distances=new Map();
    if(!start)return distances;
    distances.set(start,0);
    const queue=[start];
    for(let i=0;i<queue.length;i++){
      const map=queue[i],d=distances.get(map);
      if(d>=limit||!graph||!Object.prototype.hasOwnProperty.call(graph,map)||!Array.isArray(graph[map]))continue;
      for(const next of graph[map])if(typeof next==='string'&&!distances.has(next)){distances.set(next,d+1);queue.push(next);}
    }
    return distances;
  }
  function knownPath(graph,start,end,limit=15){
    const paths=new Map([[start,[start]]]),queue=[start];
    for(let i=0;i<queue.length;i++){
      const map=queue[i],path=paths.get(map);
      if(map===end)return path;
      if(path.length-1>=limit)continue;
      for(const next of Array.isArray(graph?.[map])?graph[map]:[])if(typeof next==='string'&&!paths.has(next)){
        paths.set(next,[...path,next]);queue.push(next);
      }
    }
    return [];
  }
  function huntIndex(db){
    const index=new Map();
    for(const q of db.quests||[])if(q.repeat&&q.mapEvidence==='source')for(const m of q.maps||[]){
      if(!index.has(m))index.set(m,[]);
      index.get(m).push(q);
    }
    return index;
  }
  // Relate only confirmed exact map codes; a generic hunt is not a specific monster objective.
  function relatedHunts(q,index,maps=q.maps||[]){
    if(q.repeat||q.mapEvidence!=='source')return [];
    return [...new Map(maps.flatMap(m=>(index.get(m)||[]).map(h=>[h.id,h]))).values()];
  }
  // The map of a delivery is its hand-in location, not a farming map.
  // Exact target strings preserve variants; only explicit LATAM drop records
  // connect a hunt to an item. No inference from labels or generic hunts.
  const relationCache=new WeakMap();
  const farmMaps=q=>q.kind!=='delivery'&&q.mapEvidence==='source'?(q.maps||[]):[];
  function relationIndex(db){
    if(relationCache.has(db))return relationCache.get(db);
    const byMap=new Map(), byMob=new Map(), byItem=new Map(), targets=new Map();
    const dropItems=new Map(), dropMobs=new Map();
    const add=(map,key,val)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(val);};
    for(const [item,r] of Object.entries(db.dropRelations||{})){
      if(!Array.isArray(r.monsters))continue;
      dropMobs.set(item,r.monsters);
      for(const mob of r.monsters)add(dropItems,mob,item);
    }
    for(const q of db.quests||[]){
      const mobs=unique((q.objectives||[]).filter(o=>o.action==='caçar'&&!o.anyMonster&&!o.variantRequired&&o.target!=='Monstros do mapa').map(o=>o.target));
      const items=unique((q.objectives||[]).filter(o=>['coletar','entregar'].includes(o.action)&&db.itemReferences?.[o.target]).map(o=>o.target));
      targets.set(q.id,{mobs,items});
      for(const m of farmMaps(q))add(byMap,m,q);
      for(const m of mobs)add(byMob,m,q);
      for(const i of items)add(byItem,i,q);
    }
    const index={byMap,byMob,byItem,targets,dropItems,dropMobs};
    relationCache.set(db,index);return index;
  }
  function relatedMissions(q,index,maps=q.maps||[]){
    const a=index.targets.get(q.id);
    if(!a)return [];
    const validMaps=farmMaps(q).filter(m=>maps.includes(m));
    const candidates=new Map();
    const include=rows=>{for(const h of rows||[])if(h.id!==q.id)candidates.set(h.id,h);};
    for(const m of validMaps)include(index.byMap.get(m));
    for(const m of a.mobs){
      include(index.byMob.get(m));
      for(const i of index.dropItems.get(m)||[])include(index.byItem.get(i));
    }
    for(const i of a.items){
      include(index.byItem.get(i));
      for(const m of index.dropMobs.get(i)||[])include(index.byMob.get(m));
    }
    const out=[];
    for(const h of candidates.values()){
      const b=index.targets.get(h.id), sharedMaps=validMaps.filter(m=>farmMaps(h).includes(m));
      const sameMobs=a.mobs.filter(m=>b.mobs.includes(m));
      const sameItems=a.items.filter(i=>b.items.includes(i));
      const drops=[];
      for(const [mobs,items] of [[a.mobs,b.items],[b.mobs,a.items]])for(const mob of mobs)for(const item of items)
        if(index.dropItems.get(mob)?.includes(item)&&!drops.some(d=>d.mob===mob&&d.item===item))drops.push({mob,item});
      // Same kill without a confirmed shared map is not promised as simultaneous.
      // Collect/deliver may overlap as farming, but quantities are independent.
      if(!sharedMaps.length&&!drops.length&&!sameItems.length)continue;
      const score=(drops.length?400:0)+(sameMobs.length&&sharedMaps.length?250:0)+(sameItems.length?200:0)+(sharedMaps.length?500:0);
      out.push({quest:h,maps:sharedMaps,mobs:sharedMaps.length?sameMobs:[],items:sameItems,drops,score});
    }
    return out.sort((a,b)=>b.score-a.score||b.maps.length-a.maps.length||collator.compare(a.quest.name,b.quest.name)||collator.compare(a.quest.id,b.quest.id));
  }
  // Local opportunity plan. A map is a candidate farming location, not a
  // promise that all objectives can be completed there. Only recorded directed
  // edges are used; no inference from map names, numbers or regional labels.
  function mapOpportunity(q,db,origin,level=Infinity,getStatus=()=> 'available'){
    const index=relationIndex(db);
    if(!farmMaps(q).includes(origin))return {groups:[],other:relatedMissions(q,index,[])};
    const related=relatedMissions(q,index,[origin]);
    const byId=new Map(related.map(r=>[r.quest.id,r]));
    const seen=new Set([q.id]);
    const sortRows=rows=>rows.sort((a,b)=>
      Number(getStatus(a.quest)==='delivered')-Number(getStatus(b.quest)==='delivered')||
      Number(a.quest.level>level)-Number(b.quest.level>level)||
      b.score-a.score||collator.compare(a.quest.name,b.quest.name)||collator.compare(a.quest.id,b.quest.id));
    const rowsAt=map=>sortRows((index.byMap.get(map)||[]).filter(h=>!seen.has(h.id)).map(h=>{
      const r=byId.get(h.id);
      return {...(r||{quest:h,mobs:[],items:[],drops:[],score:0}),maps:map===origin?[map]:[]};
    }));
    const groups=[];
    const add=(map,rows,from,hops)=>{
      rows.forEach(r=>seen.add(r.quest.id));
      groups.push({map,rows,from,hops,path:knownPath(db.mapAdjacency,from,map)});
    };
    add(origin,rowsAt(origin),origin,0);
    // Every further stop is within two documented connections of the original map. Choose
    // the next reachable stop with the fewest known hops, then most eligible
    // unfinished missions. Disconnected branches explicitly restart at origin.
    const initialDistances=knownDistances(db.mapAdjacency,origin,2);
    const neighbors=new Set([...initialDistances.keys()].filter(m=>m!==origin&&rowsAt(m).length));
    let current=origin;
    while(neighbors.size){
      const distances=knownDistances(db.mapAdjacency,current);
      const choices=[...neighbors].map(map=>{
        const rows=rowsAt(map);
        return {map,rows,hops:distances.get(map)??Infinity,useful:rows.filter(r=>r.quest.level<=level&&getStatus(r.quest)!=='delivered').length};
      }).filter(r=>r.rows.length).sort((a,b)=>Number(b.useful>0)-Number(a.useful>0)||a.hops-b.hops||b.useful-a.useful||collator.compare(a.map,b.map));
      if(!choices.length)break;
      const best=choices[0], reachable=Number.isFinite(best.hops);
      add(best.map,best.rows,reachable?current:origin,reachable?best.hops:initialDistances.get(best.map));
      neighbors.delete(best.map);current=best.map;
    }
    return {groups,other:sortRows(related.filter(r=>!seen.has(r.quest.id)))};
  }
  function prepare(f,db,level=Infinity){
    const sets=Object.fromEntries(keys.map(k=>[k,new Set(f[k]||[])]));
    const distances=f.nearMap?knownDistances(db.mapAdjacency,f.nearMap,f.hops):new Map();
    return {f,sets,distances,hunts:huntIndex(db),level,db};
  }
  function matchingMaps(q,c){
    return (q.maps||[]).filter(m=>!c.sets.maps.size||c.sets.maps.has(m));
  }
  function distance(q,c){
    const values=matchingMaps(q,c).map(m=>c.distances.get(m)).filter(Number.isFinite);
    return values.length?Math.min(...values):Infinity;
  }
  function matches(q,c,getStatus=()=>null){
    const {f,sets:s}=c;
    const any=(key,value)=>!s[key].size||s[key].has(value);
    if(!levelInRange(q.level,f))return false;
    if(!any('boards',q.board)||!any('levels',String(q.level))||!any('groups',q.group)||!any('kinds',q.kind)||!any('statuses',getStatus(q)))return false;
    if(s.access.size&&!s.access.has(q.access?.type)&&!(s.access.has('unconfirmed')&&['normal','unknown'].includes(q.access?.type)))return false;
    const evidence=!(q.maps||[]).length?'unknown':q.mapEvidence==='source'?'source':'suggested';
    if(!any('mapEvidence',evidence))return false;
    if(f.minBase!==''&&(typeof q.xpBase!=='number'||q.xpBase<Number(f.minBase)))return false;
    if(f.minJob!==''&&(typeof q.xpJob!=='number'||q.xpJob<Number(f.minJob)))return false;
    if(s.maps.size&&!matchingMaps(q,c).length)return false;
    if(f.nearMap&&!Number.isFinite(distance(q,c)))return false;
    if(s.mapHunts.size){
      if(q.repeat)return false;
      const maps=matchingMaps(q,c).filter(m=>!f.nearMap||c.distances.has(m));
      const related=relatedHunts(q,c.hunts,maps);
      if(!((s.mapHunts.has('has')&&related.length)||(s.mapHunts.has('eligible')&&related.some(h=>h.level<=c.level))||(s.mapHunts.has('none')&&!related.length)))return false;
    }
    // Property, attack modifiers, race, size and name must describe the SAME objective.
    if(s.elements.size||s.monsters.size||s.attackElements.size||s.immuneElements.size||s.races.size||s.sizes.size||s.behaviors.size){
      const mapCandidates=boardMapCandidates(q,c.db,matchingMaps(q,c).filter(m=>!f.nearMap||c.distances.has(m)));
      const objectives=questCombatObjectives(q,c.db).filter(o=>!mapCandidates.length||o.target!=='Monstros do mapa');
      const matched=[...objectives,...mapCandidates].some(o=>{
        if(normalize(o.action)!=='cacar'||o.anyMonster)return false;
        const names=[normalize(o.target),...(Array.isArray(o.aliases)?o.aliases.map(normalize):[])];
        if(s.monsters.size&&!names.some(n=>s.monsters.has(n)))return false;
        const element=o.elementSource&&elements.includes(o.element)?o.element:'unknown';
        if(!any('elements',element))return false;
        if(s.attackElements.size&&![...s.attackElements].some(a=>affinityFor(c.db,o,a)>100))return false;
        if(s.immuneElements.size&&![...s.immuneElements].some(a=>affinityFor(c.db,o,a)===0))return false;
        const p=o.mapProfile||profileFor(c.db,o);
        if(s.races.size&&(!p||!s.races.has(raceGroup(p.race))))return false;
        if(s.sizes.size&&(!p||!s.sizes.has(p.size)))return false;
        if(s.behaviors.size&&(!p||!p.behavior?.some(b=>s.behaviors.has(b))))return false;
        return true;
      });
      if(!matched)return false;
    }
    return true;
  }
  function count(f){return keys.reduce((n,k)=>n+(f[k]?.length?1:0),0)+Number(Boolean(f.nearMap))+Number(f.minBase!=='')+Number(f.minJob!=='')+Number(hasLevelRange(f));}
  const api=Object.freeze({keys,labels,empty,sanitize,createIndex,validForIndex,knownDistances,huntIndex,relatedHunts,relationIndex,relatedMissions,mapOpportunity,prepare,matches,distance,count,normalize,boardMapCandidates,questCombatObjectives,weeklyCandidates,parseLevelBound,hasLevelRange,levelInRange});
  if(typeof module==='object'&&module.exports)module.exports=api;else global.EdenFilters=api;
})(typeof globalThis==='object'?globalThis:this);
