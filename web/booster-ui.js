'use strict';

// Read-only class guides. The existing quest catalog remains the only source
// of mission IDs, acceptance eligibility and persisted progress.
let boosterData=null, boosterLoading=false, boosterError=false;
let boosterId='', boosterStageId='', boosterTab='build', boosterPath='all';
const boosterTabs=[['route','Rota'],['build','Build'],['equipment','Equipamentos'],['tips','Dicas']];
const boosterAPI=()=>window.EdenBooster;
function boosterLoad(){
  if(boosterData||boosterLoading||boosterError)return;
  boosterLoading=true;
  fetch('booster-guides.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(d=>{
    if(!boosterAPI()?.validateData(d).valid)throw Error('Guia inválido');
    boosterData=d;
  }).catch(()=>{boosterError=true;}).finally(()=>{boosterLoading=false;if(view==='guides')render();});
}
function boosterGuide(){return boosterAPI()?.getGuide(boosterData,boosterId);}
function boosterResetStage(){boosterStageId='';}
function boosterStage(g){
  if(!g)return null;
  return g.stages.find(s=>s.id===boosterStageId)||boosterAPI().filterStages(g,{level:profile().level})[0]||
    (profile().level<g.stages[0].minLevel?g.stages[0]:g.stages[g.stages.length-1]);
}
function boosterRange(s){return s.minLevel===s.maxLevel?'Nv. '+s.minLevel:'Nv. '+s.minLevel+'–'+s.maxLevel;}
function boosterSource(g,t,label){
  const source=typeof g.source==='string'?{url:g.source}:g.source||{};
  const url=source.url;
  if(!url||!/^https:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\//i.test(url))return '';
  let seconds=null;
  if(Number.isInteger(t)&&t>=0)seconds=t;
  else if(typeof t==='string'&&/^\d{1,2}:\d{2}(?::\d{2})?$/.test(t))seconds=t.split(':').reduce((a,b)=>a*60+Number(b),0);
  if(seconds==null)return externalLink(url,label||source.title||'Vídeo original');
  const time=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  return externalLink(url+(url.includes('?')?'&':'?')+'t='+seconds,label||'▶ '+time);
}
function boosterSourceBlock(g,t){
  const link=boosterSource(g,t);return link?'<div class="booster-source">'+link+'</div>':'';
}
function boosterText(str){
  const raw=String(str??''), re=/\/navi [a-z0-9_]+(?: \d{1,3}(?: |\/)\d{1,3})?/gi;
  let result='',at=0;
  for(const match of raw.matchAll(re)){
    result+=esc(raw.slice(at,match.index));
    const command=match[0].replace(/^(\/navi \S+) (\d+) (\d+)$/,'$1 $2/$3');
    result+='<button class="secondary booster-navi" data-action="copy" data-value="'+esc(command)+'" title="Copiar '+esc(command)+'">'+esc(command)+' ⧉</button>';
    at=match.index+match[0].length;
  }
  return result+esc(raw.slice(at));
}
function boosterTextList(items){
  if(!Array.isArray(items)||!items.length)return '';
  return '<ul>'+items.map(x=>'<li>'+boosterText(typeof x==='string'?x:x.text||x.note||x.title||'')+'</li>').join('')+'</ul>';
}
function boosterSection(title,contents,meta='',open=false){
  return '<details class="booster-details" '+(open?'open':'')+'><summary>'+esc(title)+(meta?'<small>'+esc(meta)+'</small>':'')+'</summary><div class="booster-detail-body">'+contents+'</div></details>';
}
function boosterReference(url,label='Consultar referência'){
  return url?'<div class="booster-source">'+externalLink(url,label)+'</div>':'';
}
function boosterEntry(g,item){
  if(typeof item==='string')return '<p>'+esc(item)+'</p>';
  if(!item)return '';
  const title=item.title||item.name||item.label;
  const description=item.summary||item.description||item.note||item.text;
  const range=Number.isInteger(item.minLevel)?(Number.isInteger(item.maxLevel)?boosterRange(item):'A partir do Nv. '+item.minLevel):'';
  const nested=Array.isArray(item.items)?item.items.map(x=>boosterEntry(g,x)).join(''):'';
  return (item.slot?'<small>'+esc(item.slot)+'</small>':'')+
    (title?'<strong>'+esc((Number.isInteger(item.refine)?'+'+item.refine+' ':'')+title)+'</strong>':'')+
    (range?'<small>'+esc(range)+'</small>':'')+(item.itemId?'<small>ID '+esc(item.itemId)+'</small>':'')+
    (description?'<p>'+boosterText(description)+'</p>':'')+
    (item.enchants?.length?'<small>Encantos: '+esc(item.enchants.join(' · '))+'</small>':'')+
    (item.options?.length?'<p>'+esc(item.options.join(' · '))+'</p>':'')+
    boosterTextList(item.notes)+nested+
    (item.timestamp!=null?boosterSourceBlock(g,item.timestamp):'')+boosterReference(item.source);
}
function boosterSections(g,items,fallback){
  if(!Array.isArray(items)||!items.length)return '<p class="booster-note">'+esc(fallback)+'</p>';
  return items.map((x,i)=>{
    if(typeof x==='string')return '<p>'+esc(x)+'</p>';
    const title=x.title||x.name||x.label||x.slot||'Recomendação '+(i+1);
    const range=Number.isInteger(x.minLevel)?(Number.isInteger(x.maxLevel)?boosterRange(x):'Nv. '+x.minLevel+'+'):''; 
    const path=({free:'Gratuito',premium:'Premium',both:'Ambos'})[x.path]||'';
    const priority=Array.isArray(x.priority)&&x.priority.length?'<div class="booster-note"><strong>Prioridade</strong><p>'+esc(x.priority.join(' → '))+'</p></div>':'';
    const values=x.values&&typeof x.values==='object'?'<div class="booster-stat-grid">'+Object.entries(x.values).map(([label,value])=>'<div><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>').join('')+'</div>':'';
    const skills=Array.isArray(x.allocations)?'<div class="booster-mission-list">'+x.allocations.map(a=>'<div class="booster-row"><div class="booster-row-copy"><strong>'+esc(a.name)+'</strong></div><span class="booster-status">Nv. '+esc(a.level)+'</span></div>').join('')+'</div>':'';
    const body=(x.summary||x.description||x.note||x.text?'<p>'+boosterText(x.summary||x.description||x.note||x.text)+'</p>':'')+
      priority+values+skills+boosterTextList(x.notes)+
      (x.options?.length?'<p>'+esc(x.options.join(' · '))+'</p>':'')+
      (Array.isArray(x.items)?x.items.map(item=>'<div class="booster-row"><div class="booster-row-copy">'+boosterEntry(g,item)+'</div></div>').join(''):'')+
      (x.timestamp!=null?boosterSourceBlock(g,x.timestamp):'')+boosterReference(x.source);
    return boosterSection(title,body,[range,path].filter(Boolean).join(' · '));
  }).join('');
}
function boosterBuild(g){
  const n=profile().level;
  const focus=g.buildHighlights?.find(x=>n>=x.minLevel&&n<=x.maxLevel);
  const attrs=focus&&g.attributes?.[focus.attributeGroup], skills=focus&&g.skills?.[focus.skillGroup];
  const attributes=attrs?.priority?.length?attrs.priority.join(' → '):attrs?.values?Object.entries(attrs.values).map(([k,v])=>k+' '+v).join(' · '):'';
  let quick='';
  if(focus&&(attributes||skills?.priority?.length))quick='<section class="booster-overview booster-build-overview" aria-label="Prioridades para o seu nível"><div class="booster-stage-heading"><div><h2>'+esc(focus.label)+'</h2><small>Recomendação do guia · Nv. '+n+'</small></div></div>'+
    (attributes?'<div class="booster-priority"><strong>Atributos</strong><p>'+esc(attributes)+'</p></div>':'')+
    (skills?.priority?.length?'<div class="booster-priority"><strong>Habilidades prioritárias</strong><p>'+esc(skills.priority.join(' → '))+'</p></div>':'')+
    '<div class="booster-actions">'+(attrs?'<button class="secondary" data-action="booster-build-detail" data-key="attributes" data-index="'+focus.attributeGroup+'">Ver atributos</button>':'')+
    (skills?'<button class="primary" data-action="booster-build-detail" data-key="skills" data-index="'+focus.skillGroup+'">Ver distribuição de habilidades</button>':'')+'</div></section>';
  return quick+'<h2>Atributos por etapa</h2><div id="booster-build-attributes" class="booster-panel">'+boosterSections(g,g.attributes,'Confira os atributos no vídeo.')+'</div><h2>Habilidades por classe</h2><div id="booster-build-skills" class="booster-panel">'+boosterSections(g,g.skills,'Confira as habilidades no vídeo.')+'</div>';
}
function boosterCoins(g){
  if(!Array.isArray(g.coins)||!g.coins.length)return '';
  const detail=g.coins.map(x=>{
    const buys=(x.purchases||[]).map(p=>'<div class="booster-row"><div class="booster-row-copy"><strong>'+esc(p.name)+'</strong>'+
      (p.requiresPremium?'<small>Desconto somente com Sino Premium ativo · preço normal '+number(p.regularCost)+'</small>':'')+'</div><span class="booster-status">'+number(p.cost)+'</span></div>').join('');
    const body='<div class="booster-stat-grid"><div><small>Recebe</small><strong>'+number(x.earned)+'</strong></div><div><small>Disponível</small><strong>'+number(x.available)+'</strong></div><div><small>Saldo</small><strong>'+number(x.remaining)+'</strong></div></div>'+
      (buys||'<p>Guardar moedas nesta etapa.</p>')+boosterSourceBlock(g,x.timestamp);
    return boosterSection('Nível '+x.level,body,'Saldo '+number(x.remaining));
  }).join('');
  return '<h2>Moedas de Apoio</h2><p class="booster-note">Planejamento de compras do vídeo, com os descontos Dínamo condicionados ao Sino Premium ativo (150 MiauMiau). Cachecol: 150 com desconto / 300 sem desconto. Máscara: 75 / 150. Sem o Sino, não conte com os saldos projetados após o nível 160.</p>'+(g.coinNotes?.length?boosterSection('Condições e alternativa gratuita',boosterTextList(g.coinNotes)):'')+detail;
}
function boosterEquipment(g){
  const list=(g.equipment||[]).filter(x=>boosterPath==='all'||x.path==='both'||x.path===boosterPath||!x.path);
  const choices=[['all','Todos'],['free','Gratuito'],['premium','Premium']];
  return '<div class="booster-path"><label for="booster-equipment-path">Caminho de equipamentos</label><select id="booster-equipment-path">'+choices.map(([v,l])=>'<option value="'+v+'" '+(v===boosterPath?'selected':'')+'>'+l+'</option>').join('')+'</select></div>'+
    boosterSections(g,list,'Confira os equipamentos no vídeo.')+(g.cards?.length?'<h2>Cartas recomendadas</h2>'+boosterSections(g,g.cards,''):'');
}
function boosterSetPath(value){if(['all','free','premium'].includes(value)){boosterPath=value;render();}}
function boosterMatches(stage){
  return boosterAPI().mapQuests(stage,db,{level:profile().level});
}
function boosterMapCandidates(stage,code){
  const row=boosterMatches(stage).find(m=>m.code===code);
  return (row?.eligible||[]).filter(q=>status(q)==='available');
}
function boosterRoute(g,s){
  const linked=boosterMatches(s);
  const mapRows=s.maps.map(m=>{
    const result=linked.find(x=>m.code&&x.code===m.code);
    const all=result?.quests||[], candidates=result?boosterMapCandidates(s,m.code):[];
    const access=m.code&&accessSet().has(m.code);
    const mapTitle=esc(m.label||db.mapLabels?.[m.code]||m.code);
    let body='<div class="booster-row">'+(m.code?gitVisualThumbnail('map',m.code,m.label||m.code):'')+'<div class="booster-row-copy"><strong>'+mapTitle+'</strong>'+
      (m.note?'<small>'+esc(m.note)+'</small>':'')+
      (m.code?'<small>'+esc(m.code)+' · '+(access?'Acesso marcado como liberado':'Acesso não confirmado por você')+'</small>':'<small>Código de mapa não confirmado</small>')+'</div>'+
      (m.code?mapButton(m.code):'')+'</div>'+boosterReference(m.source,'Referência do mapa');
    if(all.length){
      const rows=all.map(q=>{
        const st=status(q), locked=q.level>profile().level;
        return '<div class="booster-row"><div class="booster-row-copy"><strong>'+esc(q.name)+'</strong><small>Nv. '+q.level+' · '+esc(plaqueLabel(q.board))+
          (q.xpBase!=null?' · '+number(q.xpBase)+' XP base':'')+'</small>'+compactObjectiveSummary(q.objectives)+
          (q.repeat?'<small>Caçada repetível · confira o ciclo no jogo</small>':'')+'</div><button class="secondary" data-action="booster-add-one" data-id="'+esc(q.id)+'" data-key="'+esc(m.code)+'" '+(locked||st!=='available'?'disabled':'')+'>'+(locked?'Nv. '+q.level:st==='available'?'Adicionar':esc(statusLabels[st]))+'</button></div>';
      }).join('');
      body+=boosterSection('Missões no mesmo mapa','<p class="booster-note">Associação pelo mapa documentado no catálogo. Não garante crédito simultâneo, acesso ou disponibilidade no jogo.</p>'+
        '<div class="booster-mission-list">'+rows+'</div>'+(candidates.length?'<div class="booster-actions"><button class="primary" data-action="booster-add-map" data-key="'+esc(m.code)+'">Adicionar '+missionCount(candidates.length)+' elegíveis</button></div>':''),String(all.length));
    }else if(m.code)body+='<p class="booster-source">Nenhuma missão com esse mapa confirmado está cadastrada.</p>';
    return boosterSection(m.label||m.code,body,all.length?missionCount(all.length):'');
  }).join('');
  return (s.summary?'<p>'+boosterText(s.summary)+'</p>':'')+boosterSourceBlock(g,s.timestamp)+mapRows+
    (s.notes?.length?boosterSection('Instruções da etapa',boosterTextList(s.notes)):'')+
    '<p class="booster-note">As faixas seguem a recomendação do criador. Verifique o desempenho, as missões e o equipamento no seu servidor.</p>';
}
function boosterPage(){
  const g=boosterGuide();
  const header=(title,sub,back)=>'<div class="booster-header"><div><h1>'+esc(title)+'</h1>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</div>'+back+'</div>';
  const toCatalog='<button class="secondary" data-view="catalog">Voltar</button>';
  if(!boosterData)return '<section class="booster-page">'+header('Builds e guias','',toCatalog)+(boosterError?'<div class="empty"><p>Não foi possível carregar os guias. As placas continuam disponíveis.</p><button class="secondary" data-action="booster-retry">Tentar novamente</button></div>':'<div class="loading" role="status">Carregando guias…</div>')+'</section>';
  if(!g)return '<section class="booster-page">'+header('Builds e guias','Escolha sua classe e estilo de jogo.',toCatalog)+mobileProfile()+
    '<div class="booster-list">'+boosterData.guides.map(k=>'<button class="booster-guide-card" data-action="booster-open" data-id="'+esc(k.id)+'"><span class="booster-guide-copy"><strong>'+esc(k.title)+'</strong><small>'+esc(k.build)+' · Nv. '+k.stages[0].minLevel+'–'+k.stages[k.stages.length-1].maxLevel+'</small></span><span class="booster-chevron" aria-hidden="true">›</span></button>').join('')+'</div></section>';
  const s=boosterStage(g), i=g.stages.indexOf(s), activeStage=profile().level>=s.minLevel&&profile().level<=s.maxLevel, inGuide=profile().level>=g.stages[0].minLevel&&profile().level<=g.stages[g.stages.length-1].maxLevel;
  const source=g.source&&typeof g.source==='object'?g.source:{};
  const selectedOptions=g.stages.map(st=>'<option value="'+esc(st.id)+'" '+(st.id===s.id?'selected':'')+'>'+esc(boosterRange(st)+' · '+st.title)+'</option>').join('');
  const pageHeader=header(g.title,g.build,'<button class="secondary" data-action="booster-back">Guias</button>')+mobileProfile();
  const tabButtons='<div class="booster-tabs" aria-label="Seções do guia">'+boosterTabs.map(([key,label])=>'<button data-action="booster-tab" data-key="'+key+'" aria-pressed="'+(boosterTab===key)+'">'+label+'</button>').join('')+'</div>';
  const stageSelector='<div class="booster-stage-picker"><label for="booster-stage-select">Faixa de evolução</label><div class="booster-stage-nav"><button class="secondary" data-action="booster-prev" aria-label="Etapa anterior" '+(!i?'disabled':'')+'>‹</button><select class="booster-stage-select" id="booster-stage-select">'+selectedOptions+'</select><button class="secondary" data-action="booster-next" aria-label="Próxima etapa" '+(i===g.stages.length-1?'disabled':'')+'>›</button></div><div class="booster-actions">'+(activeStage?'<span class="booster-status">Faixa atual</span>':'<span class="booster-meta">Seu personagem: Nv. '+profile().level+'</span>'+(inGuide?'<button class="secondary" data-action="booster-current">Ir para meu nível</button>':'<span class="booster-status">Fora da faixa do guia</span>'))+'</div></div>';
  let content='';
  if(boosterTab==='route')content=stageSelector+'<div class="booster-stage-heading"><div><h2>'+esc(s.title)+'</h2><p>'+esc(boosterRange(s))+'</p></div></div>'+boosterRoute(g,s);
  if(boosterTab==='build')content=boosterBuild(g);
  if(boosterTab==='equipment')content=boosterEquipment(g);
  if(boosterTab==='tips')content=boosterSections(g,g.tips,'Confira as dicas no vídeo.')+boosterCoins(g);
  return '<section class="booster-page">'+pageHeader+tabButtons+'<div class="booster-panel" id="booster-panel">'+content+'</div>'+
    boosterSection('Fonte e escopo','<p>'+esc(source.title||'Guia em vídeo')+(source.author?' · '+esc(source.author):'')+(source.published?' · '+esc(source.published):'')+'</p>'+
      (g.note?'<p>'+esc(g.note)+'</p>':'')+boosterTextList(source.warnings)+(source.supplemental?.length?'<div class="booster-source">'+source.supplemental.map((url,i)=>externalLink(url,'Referência auxiliar '+(i+1))).join(' · ')+'</div>':'')+(source.method?'<p>'+esc(source.method)+'</p>':'')+'<p>Recomendações de terceiros para LATAM/Booster, não dados oficiais em tempo real. Custos e regras podem mudar.</p>'+boosterSourceBlock(g,null))+'</section>';
}
function boosterSelectStage(id){
  const g=boosterGuide();if(g?.stages.some(s=>s.id===id)){boosterStageId=id;render();$('#booster-stage-select')?.focus?.({preventScroll:true});}
}
function boosterAction(b){
  const a=b.dataset.action,g=boosterGuide(),s=boosterStage(g);
  if(a==='booster-retry'){boosterError=false;boosterLoad();render();return;}
  if(a==='booster-open'&&boosterAPI()?.getGuide(boosterData,b.dataset.id)){boosterId=b.dataset.id;boosterResetStage();boosterTab='build';boosterPath='all';render();window.scrollTo(0,0);return;}
  if(a==='booster-back'){boosterId='';boosterResetStage();render();window.scrollTo(0,0);return;}
  if(!g||!s)return;
  if(a==='booster-tab'&&boosterTabs.some(x=>x[0]===b.dataset.key)){boosterTab=b.dataset.key;render();$('[data-action="booster-tab"][data-key="'+boosterTab+'"]')?.focus?.({preventScroll:true});return;}
  if(a==='booster-build-detail'){
    const key=b.dataset.key,index=Number(b.dataset.index);
    if(['skills','attributes'].includes(key)&&Number.isInteger(index)&&index>=0){
      const d=$('#booster-build-'+key)?.querySelectorAll('.booster-details')?.[index];
      if(d){d.open=true;d.scrollIntoView?.({block:'start',behavior:'smooth'});d.querySelector('summary')?.focus?.({preventScroll:true});}
    }
    return;
  }
  if(a==='booster-current'){boosterResetStage();render();return;}
  if(a==='booster-prev'||a==='booster-next'){const adjacent=g.stages[g.stages.indexOf(s)+(a==='booster-next'?1:-1)];if(adjacent)boosterSelectStage(adjacent.id);return;}
  const eligible=boosterMapCandidates(s,b.dataset.key);
  const add=qs=>{
    const open=$$('.booster-details').map(d=>d.open);
    addRecords(qs);
    $$('.booster-details').forEach((d,i)=>{if(open[i])d.open=true;});
  };
  if(a==='booster-add-one'){const q=eligible.find(q=>q.id===b.dataset.id);if(q)add([q]);}
  if(a==='booster-add-map'&&eligible.length&&confirm('Adicionar '+missionCount(eligible.length)+' ao registro local da sua rota? Confirme as missões no jogo.'))add(eligible);
}
