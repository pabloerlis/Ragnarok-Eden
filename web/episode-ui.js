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
// League objectives are a separate contract from each instance's own reward.
let leagueQuery='',leagueLevelOnly=true,leagueBoard='all',leagueSort='level';
const leagueMissions=()=>episodeData?.league?.missions||[];
const leagueKey=q=>'liga-'+q.id;
const leagueSelectedKeys=()=>Object.keys(profile().leaguePlans||{}).filter(k=>profile().leaguePlans[k].selected);
const leagueRecord=q=>profile().leaguePlans?.[leagueKey(q)]||{selected:false,checks:[],delivered:false};
const leagueEligible=q=>profile().level>=q.level&&profile().level<=(q.maxLevel||300);
const leagueMatches=(q,query)=>norm(query).trim().split(/\s+/).filter(Boolean).every(t=>norm([q.title,q.id,q.board,...q.targets.map(x=>x.name),'liga desbravadores alberta'].join(' ')).includes(t));
const leagueRouteRows=(query=routeQuery)=>leagueMissions().filter(q=>leagueRecord(q).selected&&leagueMatches(q,query));
function leagueValidate(l){
  if(l===undefined)return true; // support the previous catalog in cache
  const pos=n=>Number.isInteger(n)&&n>0,txt=x=>typeof x==='string'&&x.trim().length>0;
  const elements=['Neutro','Água','Terra','Fogo','Vento','Veneno','Sagrado','Sombrio','Fantasma','Maldito'];
  const combatOK=(c)=>c&&typeof c==='object'&&!Array.isArray(c)&&Object.entries(c).every(([id,p])=>p&&String(p.id)===id&&pos(p.id)&&pos(p.level)&&p.level<=300&&pos(p.hp)&&txt(p.race)&&txt(p.size)&&elements.includes(p.element)&&pos(p.elementLevel)&&p.elementLevel<=4&&(p.source==='https://latamro.com/monstro/'+id+'/'||p.source==='https://ragnaplace.com/pt/ro/latam/mob/'+id));
  const url=(kind,id)=>'https://ragnaplace.com/pt/ro/latam/'+kind+'/'+id;
  return !!(l?.schema===1&&combatOK(l.combat)&&l.entry==='alberta 116/71'&&l.coin?.itemId===1002750&&l.coin.source===url('item',1002750)&&txt(l.coin.name)&&Array.isArray(l.npcs)&&l.npcs.every(x=>txt(x.name))&&l.official==='https://ro.gnjoyamericas.com/pt/news/notice/288'&&l.table==='https://ragnaplace.com/pt/ro/wiki/browiki/liga_dos_desbravadores'&&l.guide==='https://ragnaplace.com/pt/guides/liga-dos-desbravadores-melhores-missoes-por-nivel-e-o-que-comprar-5eca1987'&&Array.isArray(l.missions)&&new Set(l.missions.map(q=>q.id)).size===l.missions.length&&l.missions.every(q=>pos(q.id)&&[null,'A','B','C'].includes(q.board)&&pos(q.level)&&q.level<=300&&(!q.maxLevel||pos(q.maxLevel)&&q.maxLevel>=q.level&&q.maxLevel<=300)&&txt(q.title)&&pos(q.xpBase)&&pos(q.xpJob)&&pos(q.coins)&&[1,3,7].includes(q.instanceReturnDays)&&q.source===url('quest',q.id)+'/liga-dos-desbravadores'&&Array.isArray(q.targets)&&q.targets.length>0&&q.targets.length<=10&&q.targets.every(t=>txt(t.name)&&pos(t.count)&&(!t.mobId||pos(t.mobId)&&t.source===url('mob',t.mobId)))&&(!q.episodeInstance||['fazenda','jardim','ortus'].includes(q.episodeInstance))));
}
function leagueVisual(t){
  if(!t.mobId)return '<small class="muted">ID e imagem pendentes</small>';
  const name=t.name, id=t.mobId;
  const image=populationImage({id,name});
  const stats=episodeData?.league?.combat?.[id];
  const info=stats?renderCombatCard(combatInfo(name,stats.element,stats.elementLevel,stats,stats.source)):entityCombatCards([{kind:'mob',id,name}]);
  return '<div class="episode-visual">'+image+'<span>'+externalLink(t.source,'Ficha LATAM #'+id)+(!image?'<small>Imagem não instalada</small>':'')+'</span></div>'+(info||'<small class="muted">Atributos elementais ainda não auditados.</small>');
}
function leagueCard(q){
  const k=leagueKey(q),r=leagueRecord(q),eligible=leagueEligible(q),ready=q.targets.every((_,i)=>r.checks.includes(i));
  const status=r.delivered?'Entregue':r.selected?(ready?'Pronta para entregar':'Na rota · '+r.checks.length+'/'+q.targets.length):'';
  const controls='<div class="episode-commands"><button class="secondary" data-action="episode-league-'+(r.selected?'remove':'add')+'" data-id="'+k+'" '+(!r.selected&&!eligible?'disabled':'')+'>'+(r.selected?'Remover da rota':'Adicionar à rota')+'</button><button class="secondary" data-action="episode-league-reset" data-id="'+k+'" '+(!r.delivered&&!r.checks.length?'disabled':'')+'>Novo ciclo</button></div>';
  const objectives=q.targets.map((t,i)=>'<div class="episode-step"><label><input type="checkbox" id="'+k+'-target-'+i+'" data-action="episode-league-target" data-id="'+k+'" data-index="'+i+'" '+(r.checks.includes(i)?'checked ':'')+(!r.selected||!eligible||r.delivered?'disabled':'')+'><span><strong>'+t.count+' × '+esc(t.name)+'</strong></span></label>'+leagueVisual(t)+'</div>').join('');
  return '<details id="'+k+'" class="episode-phase league-card"><summary><span><strong>'+esc(q.title)+'</strong><small>Nv. '+q.level+(q.maxLevel?'–'+q.maxLevel:'')+' · '+number(q.coins)+' moedas · '+number(q.xpBase)+' EXP base'+(status?' · '+status:'')+(!eligible?' · Nível fora da faixa':'')+'</small></span></summary><div class="episode-phase-body"><p><strong>Missão #'+q.id+'</strong> · '+(q.board?'Quadro '+q.board:'Quadro não confirmado')+' · Retorno da instância: '+(q.instanceReturnDays===1?'diário':q.instanceReturnDays===3?'3 dias':'semanal')+' (referência)</p>'+(q.requirement?'<p>Requisito: '+esc(q.requirement)+'</p>':'')+
    '<p class="episode-reward">'+number(q.xpBase)+' EXP base · '+number(q.xpJob)+' EXP classe · '+number(q.coins)+' Moedas do Desbravador (somente Liga)</p>'+controls+objectives+
    '<label class="episode-daily-check"><input type="checkbox" id="'+k+'-delivered" data-action="episode-league-deliver" data-id="'+k+'" '+(r.delivered?'checked ':'')+(!r.selected||!eligible||!ready?'disabled':'')+'> Entregue no quadro da Liga</label>'+
    (q.note?'<p class="muted">'+esc(q.note)+'</p>':'')+(q.episodeInstance?'<button class="secondary" data-action="episode-league-instance" data-id="'+esc(q.episodeInstance)+'">Abrir roteiro da instância 17.2 ›</button>':'')+
    externalLink(q.source,'Ficha da missão LATAM #'+q.id)+'</div></details>';
}
function leagueFiltered(){
  return leagueMissions().filter(q=>(!leagueLevelOnly||leagueEligible(q))&&(leagueBoard==='all'||(q.board||'unknown')===leagueBoard)&&leagueMatches(q,leagueQuery)).sort((a,b)=>(leagueSort==='xp'?b.xpBase-a.xpBase:leagueSort==='coins'?b.coins-a.coins:a.level-b.level)||a.id-b.id);
}
function leagueCatalogRows(){
  const rows=leagueFiltered();
  return '<p role="status">'+rows.length+' de '+leagueMissions().length+' missões</p>'+rows.map(leagueCard).join('');
}
function leaguePage(){
  const l=episodeData.league;if(!l)return '<p>Catálogo da Liga indisponível. Atualize o aplicativo.</p>';
  const coin=dropItemImage({id:l.coin.itemId,name:l.coin.name});
  return '<section class="episode-overview"><h2>Como participar</h2><p>Receba e entregue as missões no prédio de Alberta. Os quadros reiniciam às 4h; a instância tem seu próprio intervalo. Confirme a liberação no jogo antes de reiniciar. Lammir oferece teleporte por 20.000 zeny, ou gratuito em acessos elegíveis.</p>'+episodeNavi([l.entry])+'<div class="episode-visual">'+coin+'<span>'+externalLink(l.coin.source,l.coin.name)+' · #'+l.coin.itemId+(!coin?'<small>Imagem não instalada</small>':'')+'</span></div><p class="muted">Yanoma troca as moedas. Quadro D (conversão de itens) ainda não integrado. EXP e moedas de referência da Liga, separadas da instância.</p>'+externalLink(l.official,'Nota oficial')+' · '+externalLink(l.guide,'Guia de recompensas e níveis')+'</section>'+
    '<div class="search-dock" role="search"><label class="visually-hidden" for="league-search">Buscar na Liga</label><input id="league-search" type="search" placeholder="Buscar instância, alvo ou ID" value="'+esc(leagueQuery)+'"><label class="episode-daily-check"><input type="checkbox" id="league-eligible" '+(leagueLevelOnly?'checked':'')+'> Somente no meu nível</label><div class="episode-commands"><label>Quadro<select id="league-board">'+[['all','Todos'],['A','A'],['B','B'],['C','C'],['unknown','Não confirmado']].map(([k,v])=>'<option value="'+k+'" '+(leagueBoard===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label><label>Ordenar<select id="league-sort">'+[['level','Nível'],['xp','Maior EXP'],['coins','Mais moedas']].map(([k,v])=>'<option value="'+k+'" '+(leagueSort===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label></div><button class="secondary" data-action="episode-league-bulk">Adicionar elegíveis da busca à rota</button></div><div id="league-results">'+leagueCatalogRows()+'</div>';
}
function leagueRoutePanel(){
  if(!leagueSelectedKeys().length)return '';
  if(!episodeData){episodeLoad();return '<section class="episode-overview">'+(episodeError?'Catálogo da Liga indisponível. <button data-action="episode-retry">Tentar novamente</button>':'Carregando Liga…')+'</section>';}
  const rows=leagueRouteRows();if(!rows.length)return '';
  return '<section class="episode-overview"><h2>Liga dos Desbravadores · '+rows.length+'</h2><p>Missões adicionais de instância, sem somar recompensas de campo ou da instância. Marque a entrega no quadro da Liga.</p>'+rows.map(leagueCard).join('')+'</section>';
}
function leagueSave(q,next){
  const p=profile(),old=p.leaguePlans;p.leaguePlans={...old,[leagueKey(q)]:next};
  if(!persist()){p.leaguePlans=old;return false;}return true;
}
function leagueApply(t){
  const action=t.dataset.action,k=t.dataset.id,q=leagueMissions().find(x=>leagueKey(x)===k);
  if(!q)return;const r=leagueRecord(q),next={...r,checks:[...r.checks]};
  if(action==='episode-league-add'){if(!leagueEligible(q))return;next.selected=true;}
  else if(action==='episode-league-remove')next.selected=false;
  else if(action==='episode-league-reset'){if(!confirm('A Liga e a instância já liberaram um novo ciclo no jogo?'))return;next.checks=[];next.delivered=false;}
  else if(action==='episode-league-target'){
    const i=Number(t.dataset.index);if(!r.selected||!leagueEligible(q)||r.delivered||!Number.isInteger(i)||i<0||i>=q.targets.length)return;
    next.checks=t.checked?[...new Set([...next.checks,i])]:next.checks.filter(x=>x!==i);
  }else if(action==='episode-league-deliver'){
    if(!r.selected||!leagueEligible(q)||!q.targets.every((_,i)=>r.checks.includes(i)))return;
    if(t.checked&&[1077,1097].includes(q.id)&&profile().leaguePlans?.['liga-'+(q.id===1077?1097:1077)]?.delivered){toast('Ortus Aqua permite um modo por ciclo. Reinicie o ciclo anterior somente após o jogo liberar.');render();const card=document.getElementById(k);if(card)card.open=true;return;}
    next.delivered=t.checked;
  }else return;
  leagueSave(q,next);render();const card=document.getElementById(k);if(card)card.open=true;
}
function leagueBrowse(){switchView('league');}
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
  return !!(data?.schema===1&&leagueValidate(data.league)&&arr(data.episodes,e=>e&&id(e.id)&&str(e.title)&&str(e.requirement)&&str(e.campaignNote)&&str(e.equipmentNote)&&str(e.sideNote)&&str(e.completeNote)&&str(e.equipmentRequirement)&&str(e.equipmentLabel)&&Number.isInteger(e.minLevel)&&e.minLevel>0&&e.minLevel<=300&&Number.isInteger(e.equipmentLevel)&&e.equipmentLevel>=e.minLevel&&e.equipmentLevel<=300&&phases(e.main)&&e.main.length>0&&phases(e.side)&&[...e.main,...e.side].every(p=>level(e,p))&&unique([...e.main,...e.side])&&arr(e.daily,d=>d&&id(d.id)&&level(e,d)&&str(d.title)&&str(d.npc)&&str(d.requirement)&&str(d.text)&&str(d.reward)&&coords(d.navi)&&visuals(d)&&episodeInstanceValid(d)&&(!d.plannerQuestId||id(d.plannerQuestId)))&&unique(e.daily)&&arr(e.equipment,g=>g&&id(g.id)&&level(e,g)&&str(g.title)&&str(g.cost)&&str(g.text)&&coords(g.navi)&&visuals(g)&&(!g.items||arr(g.items,str))&&(!g.note||str(g.note)))&&unique(e.equipment)&&arr(e.sources,s=>s&&str(s.name)&&typeof s.url==='string'&&/^https:\/\/(?:ro\.gnjoyamericas\.com|ragnaplace\.com|myroverse\.com)\/[^\s<>]+$/.test(s.url))&&e.sources.length>0)&&data.episodes.length>0&&unique(data.episodes));
}
function episodeLoad(){
  if(episodeData||episodeLoading||episodeError)return;
  episodeLoading=true;
  fetch('episodes.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();})
    .then(data=>{if(!episodeValidate(data))throw Error('Dados de episódio inválidos');episodeData=data;})
    .catch(()=>{episodeError=true;})
    .finally(()=>{episodeLoading=false;if(['episodes','league','instances','plan'].includes(view))render();});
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
    ep.daily.map(d=>episodeDailyCard(ep,d,checks)).join('');
}
function episodeDailyCard(ep,d,checks){
      const key=episodeDailyKey(ep,d),done=checks.has(key);
      return '<details name="episode-daily" class="episode-phase"><summary><span><strong>'+esc(d.title)+'</strong><small>'+esc(d.npc+episodeLevelLabel(ep,d))+(done?(d.instance?.commonRewards?' · Chefe concluído':' · Concluída'):'')+(d.instance?.commonRewards&&checks.has(episodeInstanceCommonKey(key))?' · Jardineiras entregues':'')+'</small></span></summary><div class="episode-phase-body"><p><strong>Requisito:</strong> '+esc(d.requirement)+'</p><p>'+esc(d.text)+'</p><div class="episode-commands">'+episodeNavi(d.navi)+'</div>'+episodeInstancePanel(d)+(d.instance?'':'<p class="episode-reward">'+esc(d.reward)+'</p>')+(d.plannerQuestId&&db?.quests.some(q=>q.id===d.plannerQuestId)?'<button type="button" class="secondary" data-action="sheet-mission" data-id="'+esc(d.plannerQuestId)+'">Abrir no planejador ›</button><small class="muted">O checklist deste episódio é independente da rota.</small>':'')+(d.instance?episodeInstanceControls(ep,d):'<label class="episode-daily-check" for="'+esc(key)+'"><input id="'+esc(key)+'" type="checkbox" data-action="episode-check" data-id="'+esc(key)+'" '+(done?'checked ':'')+(profile().level<episodeEntryLevel(ep,d)?'disabled ':'')+'> Concluída neste ciclo</label>')+'</div></details>';
}
function episodeEquipment(ep,checks){
  const done=episodeProgress(ep,ep.main,checks).complete,available=profile().level>=ep.equipmentLevel;
  return '<section class="episode-overview"><strong>'+esc(ep.equipmentLabel)+' · nível '+ep.equipmentLevel+'</strong><p>'+esc(done?'Campanha marcada como concluída.':ep.equipmentRequirement+' Seu checklist ainda tem passos pendentes.')+' '+esc(available?'Nível para equipar o conjunto atingido.':'Seu personagem ainda não atingiu o nível para equipar o conjunto.')+'</p><p>'+esc(ep.equipmentNote)+'</p></section>'+
    ep.equipment.map(g=>'<details name="episode-equipment" class="episode-phase"><summary><span><strong>'+esc(g.title)+'</strong><small>'+esc(g.cost+episodeLevelLabel(ep,g))+'</small></span></summary><div class="episode-phase-body"><p>'+esc(g.text)+'</p>'+episodeVisuals(g)+'<div class="episode-commands">'+episodeNavi(g.navi)+'</div>'+(g.items?'<ul>'+g.items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+(g.note?'<p class="episode-reward">'+esc(g.note)+'</p>':'')+'</div></details>').join('');
}
// Primary activity hub: no episode selector or campaign steps needed.
function activitiesPage(){
  const link=(target,title,subtitle,board=false)=>'<button class="activity-link" '+(board?'data-board':'data-view')+'="'+esc(target)+'"><span><strong>'+esc(title)+'</strong><small>'+esc(subtitle)+'</small></span><span aria-hidden="true">›</span></button>';
  return '<div class="episode-page"><div class="heading"><h1>Atividades</h1></div>'+mobileProfile()+
    '<div class="activity-links">'+link('league','Liga dos Desbravadores','Missões, EXP e moedas')+
    link('instances','Instâncias','Roteiros, chefes e recompensas')+
    link('Diárias','Missões diárias','Caçadas e objetivos repetíveis',true)+
    link('Semanais','Missões semanais','Objetivos de ciclo semanal',true)+
    link('episodes','Episódios e quests','Campanhas, acessos e equipamentos')+'</div></div>';
}
function activityDetailPage(kind){
  const isLeague=kind==='league',title=isLeague?'Liga dos Desbravadores':'Instâncias';
  const head='<div class="episode-page"><div class="heading"><h1>'+title+'</h1></div>'+mobileProfile()+'<div class="episode-commands"><button class="secondary" data-view="activities">‹ Atividades</button><button class="secondary" data-view="plan">Minha rota ›</button></div>';
  if(!episodeData)return head+(episodeError?'<div class="episode-overview"><p role="alert">Não foi possível ler o catálogo.</p><button data-action="episode-retry">Tentar novamente</button></div>':'<div class="loading" role="status">Carregando…</div>')+'</div>';
  if(isLeague)return head+leaguePage()+'</div>';
  const rows=episodeInstanceEntries(),checks=episodeChecks();
  return head+'<section class="episode-overview"><p>'+rows.length+' instâncias com roteiro. Toque no nome para ver requisitos, modalidades e adicionar à rota.</p></section>'+
    rows.map(({ep,d})=>episodeDailyCard(ep,d,checks)).join('')+'</div>';
}
function episodePage(){
  const head='<div class="episode-page"><div class="heading"><div><h1>Episódios e quests</h1><p>Campanhas, instâncias e equipamentos</p></div></div>'+mobileProfile();
  if(!episodeData)return head+(episodeError?'<div class="episode-overview"><p role="alert">Não foi possível ler o catálogo de episódios.</p><button data-action="episode-retry">Tentar novamente</button></div>':'<div class="loading" role="status">Carregando episódios…</div>')+'</div>';
  const ep=episodeCurrent(),checks=episodeChecks();
  const tabs=episodeTabs(ep);
  if(!tabs.some(([key])=>key===episodeTab))episodeTab='main';
  const nav=tabs.length>1?'<div class="episode-tabs">'+tabs.map(([key,name])=>'<button type="button" data-action="episode-tab" data-key="'+key+'" aria-pressed="'+(episodeTab===key)+'">'+name+'</button>').join('')+'</div>':'';
  const selected='<label class="episode-select">Episódio ou acesso<select id="episode-select">'+episodeData.episodes.map(e=>'<option value="'+esc(e.id)+'" '+(e.id===ep.id?'selected':'')+'>'+esc(e.title)+'</option>').join('')+'</select></label>';
  return head+'<div class="episode-commands"><button class="secondary" data-view="activities">‹ Atividades</button><button class="secondary" data-view="league">Liga dos Desbravadores ›</button><button class="secondary" data-view="instances">Instâncias ›</button></div>'+selected+'<section class="episode-overview"><div class="episode-progress-heading"><strong>Requisito · Nv. '+ep.minLevel+'</strong><span>'+esc(profile().level>=ep.minLevel?'Nível atingido':'Nível insuficiente')+'</span></div><p>'+esc(ep.requirement)+'</p><small>Progresso local por personagem; não consulta o servidor nem valida pré-requisitos automaticamente.</small></section>'+nav+
    (episodeTab==='daily'?episodeDaily(ep,checks):episodeTab==='equipment'?episodeEquipment(ep,checks):episodeStory(ep,checks))+
    '<details class="episode-phase episode-sources"><summary>Fontes LATAM e referências</summary><div class="episode-phase-body">'+ep.sources.map(s=>externalLink(s.url,s.name)).join('')+'<small>Dados pesquisados em '+esc(episodeData.updated)+'. As fontes comunitárias complementam os requisitos oficiais; confirme diálogos e recompensas em jogo.</small></div></details></div>';
}
function episodeAction(b){
  const ep=episodeCurrent(),action=b.dataset.action;
  if(action==='episode-retry'){episodeError=false;episodeLoad();render();return;}
  if(action==='episode-league-browse'){leagueBrowse();return;}
  if(action==='episode-league-close'){switchView('activities');return;}
  if(action==='episode-league-bulk'){
    const rows=leagueFiltered().filter(q=>leagueEligible(q)&&!leagueRecord(q).selected);
    if(!rows.length){toast('Nenhuma nova missão elegível.');return;}
    if(!confirm('Adicionar '+rows.length+' missões da Liga à rota? Isso não aceita missões no jogo.'))return;
    const p=profile(),old=p.leaguePlans;p.leaguePlans={...old};for(const q of rows)p.leaguePlans[leagueKey(q)]={...leagueRecord(q),selected:true};
    if(!persist())p.leaguePlans=old;render();return;
  }
  if(action==='episode-league-instance'){
    switchView('instances');const c=document.getElementById('ep-17-2--daily--'+b.dataset.id);if(c?.closest('details')){c.closest('details').open=true;c.closest('details').scrollIntoView?.({block:'start'});}return;
  }
  if(action.startsWith('episode-league-')){leagueApply(b);return;}
  if(action==='episode-instance-browse'){switchView('instances');return;}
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
  if(t.id==='league-eligible'){leagueLevelOnly=t.checked;$('#league-results').innerHTML=leagueCatalogRows();return;}
  if(t.id==='league-board'||t.id==='league-sort'){
    if(t.id==='league-board'&&['all','A','B','C','unknown'].includes(t.value))leagueBoard=t.value;
    if(t.id==='league-sort'&&['level','xp','coins'].includes(t.value))leagueSort=t.value;
    $('#league-results').innerHTML=leagueCatalogRows();return;
  }
  if(t.dataset?.action?.startsWith('episode-league-')){leagueApply(t);return;}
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
