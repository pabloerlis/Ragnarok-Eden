'use strict';

// Episode checklists are separate from the unordered Eden route. Each tick
// records an in-game action manually and is included in the character backup.
let episodeData=null, episodeLoading=false,episodeError=false;
let episodeId='',episodeTab='main',episodePhaseId='',episodeSideId='';
const episodeKey=(ep,phase,step)=>'ep-'+ep.id+'--'+phase.id+'--'+step.id;
const episodeDailyKey=(ep,d)=>episodeKey(ep,{id:'daily'},d);
const episodeChecks=()=>new Set(profile().episodeChecks||[]);
const episodeNavi=coords=>(coords||[]).map(c=>'<button type="button" class="secondary episode-navi" data-action="copy" data-value="'+esc('/navi '+c)+'" aria-label="'+esc('Copiar /navi '+c)+'"><code>'+esc('/navi '+c)+'</code> ⧉</button>'+npcReferenceLink(c)).join('');
const episodeTabs=ep=>[['main',ep.kind==='access'?'Passos':'História'],...((ep.side.length||ep.daily.length)?[['daily','Extras e diárias']]:[]),...(ep.equipment.length?[['equipment','Equipamentos']]:[])];
const episodeEntryLevel=(ep,entry)=>entry.minLevel??ep.minLevel;
const episodeLevelLabel=(ep,entry)=>entry.minLevel===undefined?'':' · Nv. '+episodeEntryLevel(ep,entry)+(profile().level<episodeEntryLevel(ep,entry)?' · Nível insuficiente':'');
const episodeValidCoord=c=>typeof c==='string'&&/^[a-z0-9_]+(?: \d{1,3}\/\d{1,3})?$/.test(c);
// Structured entity inventory for quest text that does not have a map point.
// A verified link is not counted as an embedded thumbnail.
function episodeVisualValid(v){
  if(!v||!['mob','item','npc'].includes(v.kind)||typeof v.name!=='string'||!v.name.trim())return false;
  if(v.interactionPoint!==undefined)return interactionPointValid(v);
  if(v.instanceSprite!==undefined)return !!instanceSpriteDonor(v);
  if(v.id===undefined)return v.url===undefined&&v.image===undefined;
  if(!Number.isInteger(v.id)||v.id<1||typeof v.url!=='string'||(!new RegExp('^https://ragnaplace\\.com/(?:pt|en|es)/ro/latam/'+v.kind+'/'+v.id+'(?:/[a-z0-9-]+)?/?$').test(v.url)&&!(v.kind==='mob'&&(v.url==='https://latamro.com/monstro/'+v.id||v.url==='https://latamro.com/monstro/'+v.id+'/'))))return false;
  const img=v.image;
  return img===undefined||(img&&img.path==='assets/episode-visuals/'+v.kind+'-'+v.id+'.png'&&typeof img.source==='string'&&img.source.trim()&&typeof img.permission==='string'&&img.permission.trim());
}
function episodeVisuals(entry){
  if(!entry.visuals?.length)return '';
  return '<div class="episode-visuals" aria-label="Entidades da missão">'+entry.visuals.map(v=>{
    const valid=episodeVisualValid(v);
    const npc=valid&&v.kind==='npc'&&v.id?Object.values(db?.npcReferences||{}).find(r=>r.id===v.id&&r.image):null;
    const imported=valid&&v.id?privateVisualThumbnail(v.kind,v.id,v.name):'';
    const local=imported||(valid?instanceSpriteThumbnail(v):'')||(valid&&v.image?'<img class="monster-thumbnail" src="'+esc(visualAssetSrc(v.image.path))+'" alt="" width="56" height="56" loading="lazy" decoding="async">':valid&&v.id&&v.kind==='mob'?populationImage(v):npc?referenceThumbnail(npc,'npcs'):'');
    const link=local||window.EdenGitVisuals?.supported()?esc(v.name):valid&&v.url?externalLink(v.url,v.name):esc(v.name);
    return '<span class="episode-visual">'+local+'<span>'+link+(!local?'<small>'+(interactionPointLabel(v)||(window.EdenGitVisuals?.supported()?'Imagem ainda não cadastrada':(valid&&v.url)?'Imagem não instalada · ficha online':'Imagem e ficha pendentes'))+'</small>':'')+'</span></span>';
  }).join('')+'</div>'+entityCombatCards(entry.visuals.filter(episodeVisualValid));
}
// One checklist slot per instance. Mode cards are reference alternatives, never additive.
function episodeInstanceValid(d){
  const i=d.instance;if(i===undefined)return true;
  const text=x=>typeof x==='string'&&x.trim().length>0;
  const uint=x=>Number.isInteger(x)&&x>=0;
  const entities=new Map((d.visuals||[]).filter(v=>v.id).map(v=>[v.kind+':'+v.id,v]));
  const rewardOk=r=>r&&text(r.title)&&(!('count' in r)||(Number.isInteger(r.count)&&r.count>0&&entities.has('item:'+r.itemId)))&&(!('itemId' in r)||entities.has('item:'+r.itemId))&&(!('xpBase' in r)||uint(r.xpBase))&&(!('xpJob' in r)||uint(r.xpJob));
  const rewards=rs=>Array.isArray(rs)&&rs.length>0&&rs.every(rewardOk);
  return i&&/^https:\/\/ragnaplace\.com\/[a-z-]+\/ro\/wiki\/browiki\/[A-Za-z_0-9%]+$/.test(i.source)&&i.durationMinutes===60&&i.resetHour===4&&i.minParty===1&&text(i.note)&&Array.isArray(i.steps)&&i.steps.length>0&&i.steps.every(text)&&Array.isArray(i.modes)&&i.modes.length>0&&i.modes.length<=2&&new Set(i.modes.map(m=>m?.label)).size===i.modes.length&&i.modes.every(m=>m&&text(m.label)&&Number.isInteger(m.minLevel)&&m.minLevel>=d.minLevel&&m.minLevel<=300&&Array.isArray(m.mobIds)&&m.mobIds.includes(m.bossId)&&new Set(m.mobIds).size===m.mobIds.length&&m.mobIds.every(id=>entities.has('mob:'+id))&&rewards(m.rewards))&&(!('exclusivePerDay' in i)||typeof i.exclusivePerDay==='boolean'&&i.modes.length===2)&&(!('firstReward' in i)||rewardOk(i.firstReward))&&(!('commonRewards' in i)||rewards(i.commonRewards));
}
function episodeInstanceReward(d,r){
  const item=d.visuals.find(v=>v.kind==='item'&&v.id===r.itemId);
  const parts=[r.count&&item?number(r.count)+' × '+item.name:'',r.xpBase!==undefined?number(r.xpBase)+' EXP base':'',r.xpJob!==undefined?number(r.xpJob)+' EXP classe':''].filter(Boolean);
  return '<p class="episode-reward"><strong>'+esc(r.title)+'</strong>'+(parts.length?' · '+esc(parts.join(' · ')):'')+'</p>';
}
// A single local slot per instance, shared by episode and route. Legacy ticks
// retain completion without reconstructing an unrecorded difficulty.
const episodeInstanceEntries=()=>episodeData?.episodes.flatMap(ep=>ep.daily.filter(d=>d.instance).map(d=>({ep,d,key:episodeDailyKey(ep,d)})))||[];
const episodeInstanceCommonKey=key=>key+'-jardineiras';
const episodeInstanceSelections=()=>Object.keys(profile().instancePlans||{}).filter(k=>profile().instancePlans[k].selected);
function episodeInstanceState(ep,d){
  const key=episodeDailyKey(ep,d),record=profile().instancePlans?.[key]||{},checks=episodeChecks();
  const mode=d.instance.modes.find(m=>m.bossId===record.bossId)||(d.instance.modes.length===1?d.instance.modes[0]:null);
  return {key,mode,selected:record.selected===true,done:checks.has(key),commonDone:!!d.instance.commonRewards&&checks.has(episodeInstanceCommonKey(key))};
}
function episodeInstanceSave(key,record,checks=episodeChecks()){
  const p=profile(),oldPlans=p.instancePlans,oldChecks=p.episodeChecks;
  p.instancePlans={...oldPlans,[key]:record};p.episodeChecks=[...checks];
  if(!persist()){p.instancePlans=oldPlans;p.episodeChecks=oldChecks;return false;}return true;
}
function episodeInstanceControls(ep,d){
  const x=episodeInstanceState(ep,d),key=x.key,i=d.instance,locked=x.done||x.commonDone&&!!x.mode;
  const level=profile().level,eligible=level>=episodeEntryLevel(ep,d);
  const input=(id,checked,disabled,label)=>'<label class="episode-daily-check"><input id="'+esc(id)+'" type="checkbox" data-action="episode-instance-check" data-id="'+esc(id)+'" '+(checked?'checked ':'')+(disabled?'disabled ':'')+'> '+esc(label)+'</label>';
  return '<div class="episode-instance-controls"><label>Modalidade do ciclo<select data-action="episode-instance-mode" data-id="'+esc(key)+'" '+(locked||i.modes.length===1?'disabled':'')+'><option value="" '+(!x.mode?'selected':'')+'>'+(x.done&&!x.mode?'Conclusão anterior · modo não registrado':'Selecionar modalidade')+'</option>'+i.modes.map(m=>'<option value="'+m.bossId+'" '+(x.mode?.bossId===m.bossId?'selected ':'')+(level<m.minLevel?'disabled ':'')+'>'+esc(m.label+' · Nv. '+m.minLevel+(level<m.minLevel?' · Nível insuficiente':''))+'</option>').join('')+'</select></label>'+
    input(key,x.done,!eligible||(!x.done&&(!x.mode||level<x.mode.minLevel)),i.commonRewards?'Entrega do chefe neste ciclo':'Concluída neste ciclo')+
    (i.commonRewards?input(episodeInstanceCommonKey(key),x.commonDone,!eligible,'Jardineiras entregues neste ciclo (independente do chefe)'):'')+
    '<p class="muted">'+(x.mode?'Recompensas da modalidade selecionada:':x.done?'Conclusão anterior preservada; EXP da modalidade desconhecida.':'Selecione uma modalidade para registrar a conclusão.')+'</p>'+
    (x.mode?x.mode.rewards.map(r=>episodeInstanceReward(d,r)).join(''):'')+
    (i.commonRewards?'<p class="muted">Recompensa separada das Jardineiras:</p>'+i.commonRewards.map(r=>episodeInstanceReward(d,r)).join(''):'')+
    '<div class="episode-commands"><button class="secondary" data-action="episode-instance-'+(x.selected?'remove':'add')+'" data-id="'+esc(key)+'" '+(!x.selected&&!eligible?'disabled':'')+'>'+(x.selected?'Remover da rota':'Adicionar à rota')+'</button><button class="secondary" data-action="episode-instance-reset" data-id="'+esc(key)+'" '+(!x.done&&!x.commonDone&&!profile().instancePlans?.[key]?.bossId?'disabled':'')+'>Novo ciclo</button></div></div>';
}
function episodeInstanceRouteRows(query=routeQuery){
  const terms=norm(query).trim().split(/\s+/).filter(Boolean);
  return episodeInstanceEntries().filter(({ep,d,key})=>profile().instancePlans?.[key]?.selected&&terms.every(t=>norm([d.title,d.npc,...d.navi,...d.visuals.map(v=>v.name),...d.instance.modes.map(m=>m.label)].join(' ')).includes(t)));
}
function episodeInstanceRoutePanel(){
  if(!episodeInstanceSelections().length)return '';
  if(!episodeData){episodeLoad();return '<section class="episode-overview">'+(episodeError?'Catálogo de instâncias indisponível. <button data-action="episode-retry">Tentar novamente</button>':'Carregando instâncias…')+'</section>';}
  const rows=episodeInstanceRouteRows();
  if(!rows.length)return '';
  return '<section class="episode-overview"><h2>Instâncias · '+rows.length+'</h2><p>Entradas separadas dos mapas de campo. Códigos internos LATAM não confirmados; use os comandos de entrada. Recompensas da instância não entram no total de XP da rota de campo.</p>'+rows.map(({ep,d,key})=>'<details class="episode-phase"><summary><strong>'+esc(d.title)+'</strong> · '+(episodeInstanceState(ep,d).done?'Chefe/entrega concluída':'Pendente')+'</summary><div class="episode-phase-body"><p>'+esc(d.requirement)+'</p><div class="episode-commands">'+episodeNavi(d.navi)+'</div>'+episodeInstanceControls(ep,d)+'<details><summary>Roteiro, fichas e recompensas disponíveis</summary>'+episodeInstancePanel(d)+'</details></div></details>').join('')+'</section>';
}
function episodeInstanceRerender(t,key){
  const open=t.closest?.('details')?.open;render();
  if(open){const control=document.getElementById(key);if(control?.closest('details'))control.closest('details').open=true;}
}
function episodeInstanceAction(b){
  const key=b.dataset.id, row=episodeInstanceEntries().find(x=>x.key===key);if(!row)return;
  const {ep,d}=row,x=episodeInstanceState(ep,d),record={...profile().instancePlans?.[key]};
  const checks=episodeChecks(),action=b.dataset.action;
  if(action==='episode-instance-add'){if(profile().level<episodeEntryLevel(ep,d))return;record.selected=true;}
  else if(action==='episode-instance-remove')record.selected=false;
  else if(action==='episode-instance-reset'){
    if(!confirm('O jogo já liberou um novo ciclo? Reiniciar apenas a modalidade e entregas desta instância.'))return;
    checks.delete(key);checks.delete(episodeInstanceCommonKey(key));delete record.bossId;
  }else return;
  episodeInstanceSave(key,record,checks);episodeInstanceRerender(b,key);
}
function episodeInstanceChange(t){
  const id=t.dataset.id,row=episodeInstanceEntries().find(x=>x.key===id||x.d.instance.commonRewards&&episodeInstanceCommonKey(x.key)===id);
  if(!row)return;
  const {ep,d,key}=row,x=episodeInstanceState(ep,d),record={...profile().instancePlans?.[key]},checks=episodeChecks();
  if(profile().level<episodeEntryLevel(ep,d))return;
  if(t.dataset.action==='episode-instance-mode'){
    const mode=d.instance.modes.find(m=>m.bossId===Number(t.value));
    if(x.done||x.commonDone&&x.mode||!mode||profile().level<mode.minLevel)return;
    record.bossId=mode.bossId;
  }else{
    const shared=id!==key;
    if(!shared&&t.checked&&(!x.mode||profile().level<x.mode.minLevel))return;
    if(t.checked){checks.add(id);if(!shared&&x.mode)record.bossId=x.mode.bossId;}else checks.delete(id);
  }
  episodeInstanceSave(key,record,checks);episodeInstanceRerender(t,key);
}
function episodeInstancePanel(d){
  const i=d.instance;if(!i)return episodeVisuals(d);
  const ids=new Set(i.modes.flatMap(m=>m.mobIds));
  const common=d.visuals.filter(v=>v.kind!=='mob'||!ids.has(v.id));
  return '<section class="episode-instance"><p><strong>Instância diária</strong> · '+i.durationMinutes+' min · solo ou grupo · reinício às '+i.resetHour+'h conforme guia (confirme no jogo).</p>'+
    (i.modes.length===2?'<p><strong>'+(i.exclusivePerDay?'Um único modo por dia.':'Compare os modos separadamente.')+'</strong></p>':'')+
    i.modes.map(m=>'<section class="episode-phase"><div class="episode-phase-body"><strong>'+esc(m.label)+' · Nv. '+m.minLevel+'</strong>'+(profile().level<m.minLevel?'<small> · Nível insuficiente</small>':'')+m.rewards.map(r=>episodeInstanceReward(d,r)).join('')+'<details><summary>Monstros e chefe · '+m.mobIds.length+' fichas</summary>'+episodeVisuals({visuals:m.mobIds.map(id=>d.visuals.find(v=>v.kind==='mob'&&v.id===id))})+'</details></div></section>').join('')+
    (i.commonRewards?' <div><strong>Missão disponível em ambos os modos (uma vez por ciclo)</strong>'+i.commonRewards.map(r=>episodeInstanceReward(d,r)).join('')+'</div>':'')+
    (i.firstReward?'<div><strong>Recompensa única, fora do ciclo diário</strong>'+episodeInstanceReward(d,i.firstReward)+'</div>':'')+
    '<details><summary>Roteiro da instância</summary><ol>'+i.steps.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol></details>'+
    episodeVisuals({visuals:common})+'<p class="muted">'+esc(i.note)+'</p>'+externalLink(i.source,'Fonte LATAM da instância')+'</section>';
}
function episodeValidate(data){
  const id=x=>typeof x==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x);
  const str=x=>typeof x==='string'&&x.trim().length>0;
  const arr=(x,valid)=>Array.isArray(x)&&x.every(valid);
  const unique=a=>new Set(a.map(x=>x.id)).size===a.length;
  const coords=x=>arr(x,episodeValidCoord);
  const visuals=x=>x.visuals===undefined||arr(x.visuals,episodeVisualValid)&&new Set(x.visuals.map(v=>v.kind+':'+(v.id??v.name))).size===x.visuals.length;
  const steps=x=>arr(x,s=>s&&id(s.id)&&str(s.title)&&str(s.text)&&coords(s.navi)&&visuals(s))&&x.length>0&&unique(x);
  const level=(e,x)=>x.minLevel===undefined||(Number.isInteger(x.minLevel)&&x.minLevel>=e.minLevel&&x.minLevel<=300);
  const phases=x=>arr(x,p=>p&&id(p.id)&&p.id!=='daily'&&str(p.title)&&str(p.summary)&&steps(p.steps)&&(!p.unlock||str(p.unlock))&&(!p.rewards||str(p.rewards)));
  return !!(data?.schema===1&&arr(data.episodes,e=>e&&id(e.id)&&str(e.title)&&str(e.requirement)&&str(e.campaignNote)&&str(e.equipmentNote)&&str(e.sideNote)&&str(e.completeNote)&&str(e.equipmentRequirement)&&str(e.equipmentLabel)&&Number.isInteger(e.minLevel)&&e.minLevel>0&&e.minLevel<=300&&Number.isInteger(e.equipmentLevel)&&e.equipmentLevel>=e.minLevel&&e.equipmentLevel<=300&&phases(e.main)&&e.main.length>0&&phases(e.side)&&[...e.main,...e.side].every(p=>level(e,p))&&unique([...e.main,...e.side])&&arr(e.daily,d=>d&&id(d.id)&&level(e,d)&&str(d.title)&&str(d.npc)&&str(d.requirement)&&str(d.text)&&str(d.reward)&&coords(d.navi)&&visuals(d)&&episodeInstanceValid(d)&&(!d.plannerQuestId||id(d.plannerQuestId)))&&unique(e.daily)&&arr(e.equipment,g=>g&&id(g.id)&&level(e,g)&&str(g.title)&&str(g.cost)&&str(g.text)&&coords(g.navi)&&visuals(g)&&(!g.items||arr(g.items,str))&&(!g.note||str(g.note)))&&unique(e.equipment)&&arr(e.sources,s=>s&&str(s.name)&&typeof s.url==='string'&&/^https:\/\/(?:ro\.gnjoyamericas\.com|ragnaplace\.com|myroverse\.com)\/[^\s<>]+$/.test(s.url))&&e.sources.length>0)&&data.episodes.length>0&&unique(data.episodes));
}
function episodeLoad(){
  if(episodeData||episodeLoading||episodeError)return;
  episodeLoading=true;
  fetch('episodes.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();})
    .then(data=>{if(!episodeValidate(data))throw Error('Dados de episódio inválidos');episodeData=data;})
    .catch(()=>{episodeError=true;})
    .finally(()=>{episodeLoading=false;if(view==='episodes'||view==='plan')render();});
}
function episodeCurrent(){return episodeData?.episodes.find(e=>e.id===episodeId)||episodeData?.episodes[0];}
function episodeResetStage(){episodePhaseId='';episodeSideId='';}
function episodeProgress(ep,phases=ep.main,checks=episodeChecks()){
  const all=phases.flatMap(p=>p.steps.map(s=>episodeKey(ep,p,s)));
  const done=all.filter(k=>checks.has(k)).length;
  return {done,total:all.length,complete:all.length>0&&done===all.length};
}
function episodeNext(ep,phases=ep.main,checks=episodeChecks()){
  return phases.find(p=>p.steps.some(s=>!checks.has(episodeKey(ep,p,s))))||null;
}
function episodeTick(ep,phase,step,checks,disabled=false){
  const key=episodeKey(ep,phase,step), done=checks.has(key);
  return '<div class="episode-step'+(done?' episode-done':'')+'"><label for="'+esc(key)+'"><input type="checkbox" id="'+esc(key)+'" data-action="episode-check" data-id="'+esc(key)+'" '+(done?'checked ':'')+(disabled?'disabled ':'')+'><span><strong>'+esc(step.title)+'</strong><small>'+esc(step.text)+'</small></span></label>'+episodeVisuals(step)+(step.navi.length?'<div class="episode-commands">'+episodeNavi(step.navi)+'</div>':'')+'</div>';
}
function episodePhase(ep,phase,checks,open,mode){
  const n=episodeProgress(ep,[phase],checks),disabled=profile().level<episodeEntryLevel(ep,phase);
  return '<section class="episode-phase"><button type="button" id="episode-phase-'+esc(phase.id)+'" class="episode-phase-toggle" aria-expanded="'+open+'" data-action="episode-phase" data-key="'+esc(phase.id)+'" data-mode="'+mode+'"><span><strong>'+esc(phase.title)+'</strong><small>'+esc(phase.summary+episodeLevelLabel(ep,phase))+'</small></span><span class="episode-phase-count">'+n.done+'/'+n.total+(n.complete?' ✓':'')+'</span><span aria-hidden="true">'+(open?'−':'+')+'</span></button>'+
    (open?'<div class="episode-phase-body">'+phase.steps.map(s=>episodeTick(ep,phase,s,checks,disabled)).join('')+(phase.rewards?'<p class="episode-reward">Moeda/item: '+esc(phase.rewards)+'</p>':'')+(phase.unlock?'<p class="episode-reward">Libera: '+esc(phase.unlock)+'</p>':'')+
    (n.complete?'<p class="episode-reward">Etapa marcada como concluída.</p>':'')+'</div>':'')+'</section>';
}
function episodeStory(ep,checks){
  const n=episodeProgress(ep,ep.main,checks),next=episodeNext(ep,ep.main,checks);
  const open=episodePhaseId||(next?.id||ep.main.at(-1).id);
  return '<section class="episode-overview"><div class="episode-progress-heading"><strong>'+ (ep.kind==='access'?'Roteiro de acesso':'Campanha principal') +'</strong><span>'+n.done+' de '+n.total+' passos</span></div><progress max="'+n.total+'" value="'+n.done+'" aria-label="Progresso da campanha"></progress><p>'+esc(n.complete?ep.completeNote:'Próxima etapa pendente: '+next.title)+'</p>'+
    (next?'<button type="button" class="primary" data-action="episode-next">Ir à próxima etapa</button>':ep.equipment.length?'<button type="button" class="primary" data-action="episode-tab" data-key="equipment">Ver equipamentos</button>':'')+
    '<small>Marque cada passo após concluí-lo no jogo. '+esc(ep.campaignNote)+'</small></section>'+
    ep.main.map(p=>episodePhase(ep,p,checks,open===p.id,'main')).join('');
}
function episodeDaily(ep,checks){
  const dailyDone=ep.daily.filter(d=>checks.has(episodeDailyKey(ep,d))).length;
  const resettable=dailyDone||ep.daily.some(d=>d.instance&&(checks.has(episodeInstanceCommonKey(episodeDailyKey(ep,d)))||profile().instancePlans?.[episodeDailyKey(ep,d)]?.bossId));
  const sideOpen=episodeSideId||'';
  return '<section class="episode-overview"><strong>Missões complementares</strong><p>'+esc(ep.sideNote)+'</p></section>'+
    ep.side.map(p=>episodePhase(ep,p,checks,sideOpen===p.id,'side')).join('')+
    '<section class="episode-overview"><div class="episode-progress-heading"><strong>Diárias e instâncias repetíveis</strong><span>'+dailyDone+'/'+ep.daily.length+'</span></div><p>Controle manual do ciclo. Confirme o reinício no jogo antes de limpar as marcações; a campanha não é alterada.</p><button type="button" class="secondary" data-action="episode-reset-daily" '+(!resettable?'disabled':'')+'>Reiniciar marcações das diárias</button></section>'+
    ep.daily.map(d=>{
      const key=episodeDailyKey(ep,d),done=checks.has(key);
      return '<details name="episode-daily" class="episode-phase"><summary><span><strong>'+esc(d.title)+'</strong><small>'+esc(d.npc+episodeLevelLabel(ep,d))+(done?(d.instance?.commonRewards?' · Chefe concluído':' · Concluída'):'')+(d.instance?.commonRewards&&checks.has(episodeInstanceCommonKey(key))?' · Jardineiras entregues':'')+'</small></span></summary><div class="episode-phase-body"><p><strong>Requisito:</strong> '+esc(d.requirement)+'</p><p>'+esc(d.text)+'</p><div class="episode-commands">'+episodeNavi(d.navi)+'</div>'+episodeInstancePanel(d)+(d.instance?'':'<p class="episode-reward">'+esc(d.reward)+'</p>')+(d.plannerQuestId&&db?.quests.some(q=>q.id===d.plannerQuestId)?'<button type="button" class="secondary" data-action="sheet-mission" data-id="'+esc(d.plannerQuestId)+'">Abrir no planejador ›</button><small class="muted">O checklist deste episódio é independente da rota.</small>':'')+(d.instance?episodeInstanceControls(ep,d):'<label class="episode-daily-check" for="'+esc(key)+'"><input id="'+esc(key)+'" type="checkbox" data-action="episode-check" data-id="'+esc(key)+'" '+(done?'checked ':'')+(profile().level<episodeEntryLevel(ep,d)?'disabled ':'')+'> Concluída neste ciclo</label>')+'</div></details>';
    }).join('');
}
function episodeEquipment(ep,checks){
  const done=episodeProgress(ep,ep.main,checks).complete,available=profile().level>=ep.equipmentLevel;
  return '<section class="episode-overview"><strong>'+esc(ep.equipmentLabel)+' · nível '+ep.equipmentLevel+'</strong><p>'+esc(done?'Campanha marcada como concluída.':ep.equipmentRequirement+' Seu checklist ainda tem passos pendentes.')+' '+esc(available?'Nível para equipar o conjunto atingido.':'Seu personagem ainda não atingiu o nível para equipar o conjunto.')+'</p><p>'+esc(ep.equipmentNote)+'</p></section>'+
    ep.equipment.map(g=>'<details name="episode-equipment" class="episode-phase"><summary><span><strong>'+esc(g.title)+'</strong><small>'+esc(g.cost+episodeLevelLabel(ep,g))+'</small></span></summary><div class="episode-phase-body"><p>'+esc(g.text)+'</p>'+episodeVisuals(g)+'<div class="episode-commands">'+episodeNavi(g.navi)+'</div>'+(g.items?'<ul>'+g.items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+(g.note?'<p class="episode-reward">'+esc(g.note)+'</p>':'')+'</div></details>').join('');
}
function episodePage(){
  const head='<div class="episode-page"><div class="heading"><div><h1>Episódios e quests</h1><p>Campanhas, instâncias e equipamentos</p></div></div>'+mobileProfile();
  if(!episodeData)return head+(episodeError?'<div class="episode-overview"><p role="alert">Não foi possível ler o catálogo de episódios.</p><button data-action="episode-retry">Tentar novamente</button></div>':'<div class="loading" role="status">Carregando episódios…</div>')+'</div>';
  const ep=episodeCurrent(),checks=episodeChecks();
  const tabs=episodeTabs(ep);
  if(!tabs.some(([key])=>key===episodeTab))episodeTab='main';
  const nav=tabs.length>1?'<div class="episode-tabs">'+tabs.map(([key,name])=>'<button type="button" data-action="episode-tab" data-key="'+key+'" aria-pressed="'+(episodeTab===key)+'">'+name+'</button>').join('')+'</div>':'';
  const selected='<label class="episode-select">Episódio ou acesso<select id="episode-select">'+episodeData.episodes.map(e=>'<option value="'+esc(e.id)+'" '+(e.id===ep.id?'selected':'')+'>'+esc(e.title)+'</option>').join('')+'</select></label>';
  return head+selected+'<section class="episode-overview"><div class="episode-progress-heading"><strong>Requisito · Nv. '+ep.minLevel+'</strong><span>'+esc(profile().level>=ep.minLevel?'Nível atingido':'Nível insuficiente')+'</span></div><p>'+esc(ep.requirement)+'</p><small>Progresso local por personagem; não consulta o servidor nem valida pré-requisitos automaticamente.</small></section>'+nav+
    (episodeTab==='daily'?episodeDaily(ep,checks):episodeTab==='equipment'?episodeEquipment(ep,checks):episodeStory(ep,checks))+
    '<details class="episode-phase episode-sources"><summary>Fontes LATAM e referências</summary><div class="episode-phase-body">'+ep.sources.map(s=>externalLink(s.url,s.name)).join('')+'<small>Dados pesquisados em '+esc(episodeData.updated)+'. As fontes comunitárias complementam os requisitos oficiais; confirme diálogos e recompensas em jogo.</small></div></details></div>';
}
function episodeAction(b){
  const ep=episodeCurrent(),action=b.dataset.action;
  if(action==='episode-retry'){episodeError=false;episodeLoad();render();return;}
  if(action==='episode-instance-browse'){episodeId='17-2';episodeTab='daily';switchView('episodes');return;}
  if(action.startsWith('episode-instance-')){episodeInstanceAction(b);return;}
  if(!ep)return;
  if(action==='episode-tab'&&episodeTabs(ep).some(([key])=>key===b.dataset.key)){episodeTab=b.dataset.key;render();return;}
  if(action==='episode-phase'){
    const key=b.dataset.key,side=b.dataset.mode==='side',phases=side?ep.side:ep.main;
    if(!phases.some(p=>p.id===key))return;
    if(side)episodeSideId=episodeSideId===key?'':key;
    else {const active=episodePhaseId||(episodeNext(ep)?.id||ep.main.at(-1).id);episodePhaseId=active===key?'closed':key;}
    render();return;
  }
  if(action==='episode-next'){
    episodePhaseId=episodeNext(ep)?.id||'closed';render();$('#episode-phase-'+episodePhaseId)?.scrollIntoView?.({block:'start'});return;
  }
  if(action==='episode-reset-daily'&&confirm('Reiniciar somente as marcações das diárias deste episódio?')){
    const p=profile(),keys=new Set(ep.daily.flatMap(d=>[episodeDailyKey(ep,d),...(d.instance?.commonRewards?[episodeInstanceCommonKey(episodeDailyKey(ep,d))]:[])]));
    const old=p.episodeChecks,oldPlans=p.instancePlans;p.episodeChecks=(old||[]).filter(k=>!keys.has(k));
    p.instancePlans={...oldPlans};for(const d of ep.daily.filter(d=>d.instance)){const k=episodeDailyKey(ep,d);if(p.instancePlans[k])p.instancePlans[k]={selected:p.instancePlans[k].selected===true};}
    if(!persist()){p.episodeChecks=old;p.instancePlans=oldPlans;}
    render();
  }
}
function episodeChange(t){
  if(t.id==='episode-select'){
    if(episodeData?.episodes.some(x=>x.id===t.value)){episodeId=t.value;episodeResetStage();episodeTab='main';render();}
    return;
  }
  if(t.dataset.action?.startsWith('episode-instance-')){episodeInstanceChange(t);return;}
  const ep=episodeCurrent();if(!ep||profile().level<ep.minLevel)return;
  const key=t.dataset.id;
  const phase=[...ep.main,...ep.side].find(p=>p.steps.some(s=>episodeKey(ep,p,s)===key));
  const daily=ep.daily.find(d=>episodeDailyKey(ep,d)===key);
  if(!phase&&!daily)return;
  if(daily?.instance){episodeInstanceChange(t);return;}
  if(profile().level<episodeEntryLevel(ep,phase||daily))return;
  const old=profile().episodeChecks,checks=episodeChecks();
  if(t.checked)checks.add(key);else checks.delete(key);
  profile().episodeChecks=[...checks];
  if(!persist())profile().episodeChecks=old;
  // Keep the selected section expanded on successful tick, including last step.
  if(phase){if(ep.main.includes(phase))episodePhaseId=phase.id;else episodeSideId=phase.id;render();}
  else {const details=t.closest?.('details');render();const checkbox=document.getElementById(key);if(details?.open&&checkbox?.closest('details')){checkbox.closest('details').open=true;checkbox.focus({preventScroll:true});}}
}
