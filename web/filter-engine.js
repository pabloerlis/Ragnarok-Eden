/* Faceted quest search. AND across categories, OR within each selection.
   Proximity uses only directed edges explicitly present in the LATAM catalog. */
(function(global){
  'use strict';
  const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const collator=new Intl.Collator('pt-BR',{sensitivity:'base',numeric:true});
  const keys=['levels','elements','monsters','maps','groups','kinds','access','statuses','mapEvidence','mapHunts','boards'];
  const labels={levels:'Níveis',elements:'Elementos',monsters:'Monstros-alvo',maps:'Mapas',groups:'Regiões / grupos',kinds:'Tipo de missão',access:'Acesso',statuses:'Estado',mapEvidence:'Evidência do mapa',mapHunts:'Caçadas extras no mapa',boards:'Placas'};
  const elements=['Neutro','Água','Terra','Fogo','Vento','Veneno','Sagrado','Sombrio','Fantasma','Maldito'];
  const accessLabels={normal:'Sem quest documentada',npc:'Entrada por NPC',quest:'Quest indicada',item:'Item de acesso',unknown:'Acesso a confirmar',unconfirmed:'Sem confirmação completa'};
  const statusLabels={available:'Na placa',working:'Em andamento',ready:'Pronta',delivered:'Entregue'};
  const boardNames={'1–39':'Placa 1–39','40–69':'Placa 40–69','70–99':'Placa 70–99','100–110':'Placa 100–110','120–140':'Placa 120–140','130+':'Placa avançada · 130–190+','Especiais':'Caçadas especiais','Entrega':'Entrega de itens','SJM':'Sociedade de Monstros','Diárias':'Caçadas diárias'};
  const kindLabels={plate:'Placa por nível',special:'Caçada especial',delivery:'Entrega de itens',sjm:'Sociedade de Monstros',daily:'Caçada diária de mapa'};
  const evidenceLabels={source:'Mapa citado em fonte',suggested:'Mapa sugerido',unknown:'Sem mapa conhecido'};
  const option=(value,label,search='')=>({value:String(value),label:String(label),search:normalize(label+' '+search+' '+value)});
  const unique=a=>[...new Set(a)];
  function empty(){return {...Object.fromEntries(keys.map(k=>[k,[]])),nearMap:'',hops:2,minBase:'',minJob:''};}
  function sanitize(value,legacy={}){
    const f=empty(), raw=value&&typeof value==='object'&&!Array.isArray(value)?value:null;
    if(raw){
      for(const key of keys)if(Array.isArray(raw[key]))f[key]=unique(raw[key].filter(v=>typeof v==='string'&&v.length>0&&v.length<=180)).slice(0,400);
      if(typeof raw.nearMap==='string'&&/^[a-zA-Z0-9_]{0,64}$/.test(raw.nearMap))f.nearMap=raw.nearMap;
      if(Number.isInteger(raw.hops)&&raw.hops>=0&&raw.hops<=15)f.hops=raw.hops;
      for(const k of ['minBase','minJob'])if(typeof raw[k]==='string'&&/^\d{1,12}$/.test(raw[k]))f[k]=String(Number(raw[k]));
    }else{
      if(legacy.elementFilter&&legacy.elementFilter!=='all')f.elements=[String(legacy.elementFilter)];
      if(legacy.access&&legacy.access!=='all')f.access=[String(legacy.access)];
      if(legacy.status&&legacy.status!=='all')f.statuses=[String(legacy.status)];
    }
    return f;
  }
  function createIndex(db){
    const quests=db.quests||[], monsterMap=new Map(), maps=new Set(), graphNodes=new Set(), groups=new Set(), levels=new Set();
    for(const q of quests){
      levels.add(String(q.level));groups.add(q.group);
      for(const map of q.maps||[])maps.add(map);
      for(const o of q.objectives||[]){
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
  function prepare(f,db,level=Infinity){
    const sets=Object.fromEntries(keys.map(k=>[k,new Set(f[k]||[])]));
    const distances=f.nearMap?knownDistances(db.mapAdjacency,f.nearMap,f.hops):new Map();
    return {f,sets,distances,hunts:huntIndex(db),level};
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
    // Element + monster must describe the SAME hunting objective.
    if(s.elements.size||s.monsters.size){
      const matched=(q.objectives||[]).some(o=>{
        if(normalize(o.action)!=='cacar'||o.anyMonster)return false;
        const names=[normalize(o.target),...(Array.isArray(o.aliases)?o.aliases.map(normalize):[])];
        if(s.monsters.size&&!names.some(n=>s.monsters.has(n)))return false;
        const element=o.elementSource&&elements.includes(o.element)?o.element:'unknown';
        return any('elements',element);
      });
      if(!matched)return false;
    }
    return true;
  }
  function count(f){return keys.reduce((n,k)=>n+(f[k]?.length?1:0),0)+Number(Boolean(f.nearMap))+Number(f.minBase!=='')+Number(f.minJob!=='');}
  const api=Object.freeze({keys,labels,empty,sanitize,createIndex,validForIndex,knownDistances,huntIndex,relatedHunts,prepare,matches,distance,count,normalize});
  if(typeof module==='object'&&module.exports)module.exports=api;else global.EdenFilters=api;
})(typeof globalThis==='object'?globalThis:this);
