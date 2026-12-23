/* Booster guide data and exact map joins. No inferred routes or game automation. */
(function(global) {
  'use strict';

  const validId = id => typeof id==='string' && /^[a-z0-9][a-z0-9_-]{0,159}$/i.test(id) && !['__proto__','constructor','prototype'].includes(id);
  const validCode = code => typeof code==='string' && /^[a-z0-9_]{1,64}$/.test(code);
  const validLevel = n => Number.isInteger(n) && n>=1 && n<=300;
  const isRecord = value => value!==null && typeof value==='object' && !Array.isArray(value);
  const text = value => typeof value==='string' && Boolean(value.trim());
  const optionalCode = value => value==null || value==='';
  const collator = new Intl.Collator('pt-BR',{sensitivity:'base',numeric:true});
  const compareText = (a,b) => collator.compare(String(a??''),String(b??''));

  // Deliberately accepts strings from numeric inputs without interpreting
  // arbitrary expressions, booleans or decimal values as character levels.
  function readLevel(value) {
    if(typeof value==='string' && /^[1-9]\d{0,2}$/.test(value))value=Number(value);
    return validLevel(value)?value:null;
  }

  function validateData(data) {
    const errors=[];
    const fail=(path,message)=>errors.push(path+': '+message);
    if(!isRecord(data)||data.schema!==1||!Array.isArray(data.guides)||!data.guides.length) {
      return {valid:false,errors:['Catálogo Booster: esperado schema 1 e lista não vazia de guias.']};
    }
    const guideIds=new Set();
    for(const [i,guide] of data.guides.entries()) {
      const path='guides['+i+']';
      if(!isRecord(guide)){fail(path,'guia inválido');continue;}
      if(!validId(guide.id)||guideIds.has(guide.id))fail(path+'.id','ID inválido ou duplicado');
      else guideIds.add(guide.id);
      for(const field of ['title','className'])if(!text(guide[field]))fail(path+'.'+field,'texto obrigatório');
      if(!Array.isArray(guide.stages)||!guide.stages.length){fail(path+'.stages','lista de etapas obrigatória');continue;}
      const stageIds=new Set();
      let lastMax=0;
      for(const [j,stage] of guide.stages.entries()) {
        const p=path+'.stages['+j+']';
        if(!isRecord(stage)){fail(p,'etapa inválida');continue;}
        if(!validId(stage.id)||stageIds.has(stage.id))fail(p+'.id','ID inválido ou duplicado no guia');
        else stageIds.add(stage.id);
        if(!text(stage.title))fail(p+'.title','texto obrigatório');
        if(!validLevel(stage.minLevel)||!validLevel(stage.maxLevel)||stage.maxLevel<stage.minLevel)fail(p,'faixa de níveis inválida');
        else {
          if(stage.minLevel<=lastMax)fail(p,'etapas fora de ordem ou sobrepostas; os limites são inclusivos');
          lastMax=Math.max(lastMax,stage.maxLevel);
        }
        if(!Array.isArray(stage.maps)){fail(p+'.maps','lista de mapas obrigatória (pode ser vazia)');continue;}
        const codes=new Set();
        stage.maps.forEach((map,k)=>{
          const m=p+'.maps['+k+']';
          if(!isRecord(map)){fail(m,'mapa inválido; esperado objeto');return;}
          if(optionalCode(map.code)) {
            if(!text(map.label))fail(m+'.label','nome obrigatório quando o código não foi registrado');
          } else if(!validCode(map.code)||codes.has(map.code))fail(m+'.code','código inválido ou duplicado na etapa');
          else codes.add(map.code);
          if(map.label!=null&&!text(map.label))fail(m+'.label','nome inválido');
        });
      }
    }
    return {valid:errors.length===0,errors};
  }

  function listGuides(data) {
    return data?.schema===1&&Array.isArray(data.guides)?data.guides:[];
  }
  function getGuide(data,id) {
    return listGuides(data).find(guide=>guide?.id===id)||null;
  }

  // Inclusive ranges; filtering a profile's current level never silently
  // picks another stage. Unknown levels cannot imply eligibility.
  function filterStages(guide,filters={}) {
    const stages=Array.isArray(guide?.stages)?guide.stages:[];
    if(!isRecord(filters))return [];
    let min=1,max=300;
    for(const field of ['level','minLevel','maxLevel']) {
      if(filters[field]==null||filters[field]==='')continue;
      const n=readLevel(filters[field]);if(n===null)return [];
      if(field==='level'||field==='minLevel')min=Math.max(min,n);
      if(field==='level'||field==='maxLevel')max=Math.min(max,n);
    }
    if(min>max)return [];
    return stages.filter(stage=>validLevel(stage?.minLevel)&&validLevel(stage?.maxLevel)&&stage.minLevel<=stage.maxLevel&&stage.minLevel<=max&&stage.maxLevel>=min);
  }

  function isHunt(q) {
    return Boolean(q.repeat)||q.kind==='sjm'||q.kind==='daily';
  }

  function mapQuests(stage,db,options={}) {
    const level=readLevel(options?.level);
    const includeHunts=options?.includeHunts!==false;
    const tuples=Array.isArray(stage?.maps)?stage.maps:[];
    const catalog=Array.isArray(db?.quests)?db.quests:[];
    const codes=new Set(tuples.filter(map=>validCode(map?.code)).map(map=>map.code));
    const index=new Map([...codes].map(code=>[code,new Map()]));
    for(const q of catalog) {
      if(!isRecord(q)||!validId(q.id)||q.mapEvidence!=='source'||!Array.isArray(q.maps)||(!includeHunts&&isHunt(q)))continue;
      for(const code of q.maps) {
        // The maps field is the documented quest location, never the
        // NPC code, map label, prefix, portal graph or monster-name match.
        if(index.has(code)&&!index.get(code).has(q.id))index.get(code).set(q.id,q);
      }
    }
    const compareQuests=(a,b)=>(validLevel(a.level)?a.level:Infinity)-(validLevel(b.level)?b.level:Infinity)||compareText(a.name,b.name)||compareText(a.id,b.id);
    const seen=new Set();
    const rows=[];
    for(const map of tuples) {
      if(!isRecord(map))continue;
      const code=validCode(map.code)?map.code:null;
      if(code&&seen.has(code))continue;
      if(code)seen.add(code);
      const label=text(map.label)?map.label:(code&&typeof db?.mapLabels?.[code]==='string'?db.mapLabels[code]:code||'Mapa a confirmar');
      const quests=code?[...index.get(code).values()].sort(compareQuests):[];
      rows.push({code,label,quests,eligible:level===null?[]:quests.filter(q=>validLevel(q.level)&&q.level<=level)});
    }
    return rows;
  }

  function associatedQuests(stage,db,options={}) {
    const seen=new Set();
    return mapQuests(stage,db,options).flatMap(row=>row.quests.filter(q=>{
      if(seen.has(q.id))return false;
      seen.add(q.id);return true;
    }));
  }

  const api=Object.freeze({validateData,listGuides,getGuide,filterStages,mapQuests,associatedQuests});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else global.EdenBooster=api;
})(typeof globalThis==='object'?globalThis:this);
