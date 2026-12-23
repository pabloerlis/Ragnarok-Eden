'use strict';

const $ = s => document.querySelector(s);
const F = window.EdenFilters;
const $$ = s => Array.from(document.querySelectorAll(s));

const boards = ['Todas', '1–39', '40–69', '70–99', '100–110', '120–140', '130+', 'Especiais', 'Entrega'];
const boardSortOptions = [['general','Ordem geral'],['xp','Maior XP base'],['xp-asc','Menor XP base'],['job','Maior XP classe'],['job-asc','Menor XP classe'],['az','Nome A–Z'],['za','Nome Z–A'],['level','Menor nível'],['level-desc','Maior nível'],['map','Mapa A–Z']];
const boardSortValues = new Set(boardSortOptions.map(([value])=>value));
const boardLabels = { Todas:'Todas as placas', '130+':'130–190+', Especiais:'Caçadas especiais', Entrega:'Entrega de itens' };
const accessLabels = {
  npc:'Entrada por NPC', quest:'Quest indicada', item:'Item de acesso',
  normal:'Sem quest documentada', unknown:'Acesso a confirmar'
};
const statusLabels = {available:'Na placa', working:'Em andamento', ready:'Pronta', delivered:'Entregue'};
const sourcesLabels = {
  eden:'Catálogo comunitário', official:'Atualização oficial LATAM', route:'Guia LATAM de mapas',
  fire:'Mapa LATAM Círculo de Fogo', bifrost:'Mapa Bifröst', rachel:'Mapa Planície de Ida',
  optatio:'Mapa OPTATIO', juperos:'Mapa Juperos', bunker:'Monstro / mapa', carat:'Mapa LATAM Carat',
  arclouse:'Mapa LATAM Arclouse', anolian:'Banco de dados LATAM Anolian', sting:'Banco de dados LATAM Sting',
  nightmare:'Monstro campeão LATAM', castle:'Mapa LATAM Castelo Amaldiçoado', mapdb:'Banco de mapas LATAM', routeHigh:'Guia LATAM 2026'
};
const number = n => n == null || !Number.isFinite(Number(n)) ? '—' : Number(n).toLocaleString('pt-BR');
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const isRecord = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const hasOwn = (x,k) => Object.prototype.hasOwnProperty.call(x,k);
const validId = id => typeof id === 'string' && /^[\w-]{1,160}$/.test(id) && !['__proto__','constructor','prototype'].includes(id);
const fresh = () => ({
  active:'default', profiles:{default:{name:'Meu personagem',level:100,progress:{}}},
  prefs:{board:'Todas',exact:'',eligible:true,sort:'level',boardSorts:{},query:'',facets:F.empty(),journeyMode:'proximity',startMap:'',preferredElement:'',boardLimit:1,missionLimit:1,pageSize:12}
});

function cleanState(raw) {
  if (!isRecord(raw) || !isRecord(raw.profiles) || !validId(raw.active) || !hasOwn(raw.profiles,raw.active)) throw Error('Personagem ativo inválido');
  const pairs = Object.entries(raw.profiles);
  if (!pairs.length || pairs.length > 100) throw Error('Número de personagens inválido');
  const profiles = Object.create(null);
  for (const [key,p] of pairs) {
    if (!validId(key) || !isRecord(p) || typeof p.name !== 'string' || !p.name.trim() || !Number.isInteger(p.level) || p.level < 1 || p.level > 300 || !isRecord(p.progress)) throw Error('Personagem inválido');
    const progress = Object.create(null);
    const entries = Object.entries(p.progress);
    if (entries.length > 5000) throw Error('Limite de progresso excedido');
    for (const [id,e] of entries) {
      if (!validId(id) || !isRecord(e) || typeof e.selected !== 'boolean' || !Array.isArray(e.checks) || e.checks.length > 1000 || e.checks.some(i=>!Number.isInteger(i)||i<0||i>999)) throw Error('Progresso inválido');
      progress[id] = {selected:e.selected || e.delivered===true || e.checks.length>0, checks:[...new Set(e.checks)], delivered:e.delivered===true};
      if (Array.isArray(e.objectiveKeys) && e.objectiveKeys.length <= 1000 && e.objectiveKeys.every(k=>typeof k==='string'&&k.length<=500)) progress[id].objectiveKeys=[...e.objectiveKeys];
    }
    profiles[key] = {name:p.name.trim().slice(0,40),level:p.level,progress};
  }
  const prefs = fresh().prefs, old = isRecord(raw.prefs) ? raw.prefs : {};
  const compact=Number.isInteger(old.boardLimit)&&old.boardLimit>=0&&old.boardLimit<=8&&Number.isInteger(old.missionLimit)&&old.missionLimit>=0&&old.missionLimit<=20;
  if (compact&&boards.includes(old.board)) prefs.board=old.board;
  if (compact&&typeof old.exact==='string' && /^(?:[1-9]\d{0,2})?$/.test(old.exact)) prefs.exact=old.exact;
  if (['region','map','xp','job','level','proximity'].includes(old.sort)) prefs.sort=old.sort;
  if(isRecord(old.boardSorts))for(const b of boards.slice(1)){
    if(hasOwn(old.boardSorts,b)&&boardSortValues.has(old.boardSorts[b])&&old.boardSorts[b]!=='general')prefs.boardSorts[b]=old.boardSorts[b];
  }
  prefs.facets=F.sanitize(old.facets,old);
  if (compact&&typeof old.eligible==='boolean') prefs.eligible=old.eligible;
  if (compact){prefs.boardLimit=old.boardLimit;prefs.missionLimit=old.missionLimit;}
  if([0,6,12,24].includes(old.pageSize))prefs.pageSize=old.pageSize;
  if (['proximity','xp','job','element'].includes(old.journeyMode)) prefs.journeyMode=old.journeyMode;
  if (typeof old.startMap==='string' && /^[a-zA-Z0-9_]{0,64}$/.test(old.startMap)) prefs.startMap=old.startMap;
  if (typeof old.preferredElement==='string' && old.preferredElement.length<=40) prefs.preferredElement=old.preferredElement;
  if(prefs.facets.levels.length){prefs.exact='';prefs.eligible=false;}
  if(prefs.sort==='proximity'&&!prefs.facets.nearMap)prefs.sort='level';
  return {active:raw.active,profiles,prefs};
}

let restoreWarning = false;
function restore() {
  try {
    const saved=localStorage.getItem('eden.state.v1');
    return saved ? cleanState(JSON.parse(saved)) : fresh();
  } catch { restoreWarning=true; return fresh(); }
}
let state=restore(), view='catalog', db=null, planFilter='all', openDetails=new Set();
let timer, syncing=false, advancedOpen=false, visibleLimit=48, clearRouteProfile=null;
const openBoards=new Set(), openMissions=new Set(), openSteps=new Set();
let bulkOpen=false, displayOpen=false, profileOpen=false, settingsOpen='', appliedOpen=false;
let routeMode='checklist', routeSummaryOpen=false,routeMoreOpen=false,journeyControlsOpen=false;
const pages=new Map();
const pageSize=()=>getPrefs().pageSize||0;
function pageOf(key,items){
  const size=pageSize()||Math.max(1,items.length);
  const total=Math.max(1,Math.ceil(items.length/size));
  const current=Math.min(Math.max(0,pages.get(key)||0),total-1);
  pages.set(key,current);return {rows:items.slice(current*size,(current+1)*size),current,total,size};
}
function pager(key,items){
  const {current,total,size}=pageOf(key,items);if(total<=1)return '';
  return '<nav class="pager" aria-label="Paginação de missões"><button type="button" data-action="page-prev" data-key="'+esc(key)+'" '+(!current?'disabled':'')+'>‹ Anterior</button><span aria-live="polite">'+(current+1)+' / '+total+'<small>'+number(current*size+1)+'–'+number(Math.min((current+1)*size,items.length))+' de '+number(items.length)+'</small></span><button type="button" data-action="page-next" data-key="'+esc(key)+'" '+(current===total-1?'disabled':'')+'>Próxima ›</button></nav>';
}
let facetIndex=null,filterContext=null;
const openFacets=new Set(), facetSearches=Object.create(null);
function trimOpen(set,limit){while(limit>0&&set.size>limit)set.delete(set.values().next().value);}
function expandItem(set,key,limit){if(!set.has(key)){set.add(key);trimOpen(set,limit);}}
function toggleItem(set,key,limit){if(set.has(key))set.delete(key);else expandItem(set,key,limit);}
function keepHeaderInView(id){const el=$('#'+id),r=el?.getBoundingClientRect?.();if(r&&(r.top<72||r.bottom>window.innerHeight-70))el.scrollIntoView?.({block:'start'});}
function revealBoardContents(id){
  const header=$('#'+id);
  if(!header||header.getAttribute('aria-expanded')!=='true'){keepHeaderInView(id);return;}
  // Opening a long board must expose the mission names, not just its bulk button.
  // Use window scroll explicitly rather than WebView-dependent scrollIntoView alignment.
  const r=header.getBoundingClientRect(), bar=$('.topbar')?.getBoundingClientRect();
  const inset=Math.max(8,(bar?.bottom??64)+8);
  window.scrollTo(0,Math.max(0,window.scrollY+r.top-inset));
}
function setDisclosureLimit(key,value){const n=Number(value), max=key==='boardLimit'?8:20;if(!Number.isInteger(n)||n<0||n>max)return;getPrefs()[key]=n;trimOpen(key==='boardLimit'?openBoards:openMissions,n);if(key==='missionLimit')trimOpen(openSteps,n);persist();render();}
const missionBoards=boards.filter(b=>b!=='Todas');
const profile=()=>state.profiles[state.active], getPrefs=()=>state.prefs;
const objectiveKey=o=>JSON.stringify([norm(o.action),norm(o.target),o.count??null]);
const objectiveKeys=q=>q.objectives.map(objectiveKey);

// Convert the original index-based marks to objective identities. The catalog
// contains legacyObjectives where the initial release's objective list changed.
function reconcileProgress() {
  let changed=false, adjusted=0;
  for (const p of Object.values(state.profiles)) for (const q of db.quests) {
    const e=p.progress[q.id];
    if (!e) continue;
    const keys=objectiveKeys(q);
    const oldKeys=e.objectiveKeys || (Array.isArray(q.legacyObjectives)?q.legacyObjectives.map(objectiveKey):keys);
    const done=new Map();
    for(const i of e.checks){
      const key=oldKeys[i];
      if(key)done.set(key,(done.get(key)||0)+1);
    }
    const checks=[];
    for(let i=0;i<keys.length;i++){
      const key=keys[i], n=done.get(key)||0;
      if(n>0){checks.push(i);done.set(key,n-1);}
    }
    // Do not reset historical deliveries. Partial matching marks alone are
    // invalidated when the quantity or target no longer matches the catalog.
    if(!e.delivered&&checks.length<e.checks.length)adjusted++;
    if(JSON.stringify(e.checks)!==JSON.stringify(checks)||JSON.stringify(e.objectiveKeys)!==JSON.stringify(keys)){
      e.checks=checks;e.objectiveKeys=keys;changed=true;
    }
  }
  if(changed)persist();
  return adjusted;
}
function persist() {
  try {localStorage.setItem('eden.state.v1',JSON.stringify(state));return true;}
  catch {toast('Não foi possível salvar o progresso. Faça uma cópia em Ajustes.'); return false;}
}
function toast(msg) {
  const t=$('#toast');
  t.textContent=msg; t.hidden=false;
  clearTimeout(timer);timer=setTimeout(()=>t.hidden=true,3400);
}
function entry(q) {
  return profile().progress[q.id] || {selected:false,checks:[],delivered:false,objectiveKeys:objectiveKeys(q)};
}
function status(q) {
  const e=entry(q);
  return e.delivered?'delivered':e.selected&&q.objectives.every((_,i)=>e.checks.includes(i))?'ready':e.selected?'working':'available';
}
function setEntry(q,fn) {
  const previous=status(q), e={...entry(q),checks:[...entry(q).checks],objectiveKeys:objectiveKeys(q)};
  fn(e);profile().progress[q.id]=e;
  const saved=persist();render();
  if(!saved)return;
  const next=status(q);
  if(previous!==next&&next==='ready') toast('Missão pronta para entregar.');
  else if(previous!==next&&next==='delivered') toast('Missão marcada como entregue.');
  else if(previous==='available'&&next==='working') toast(q.level<=profile().level?'Missão registrada na minha rota.':'Missão planejada para um nível futuro.');
}

function listOfProfiles() {
  return Object.entries(state.profiles).map(([k,v])=>'<option value="'+esc(k)+'" '+(k===state.active?'selected':'')+'>'+esc(v.name)+'</option>').join('');
}
function mobileProfile() {
  return '<details class="profile-mobile" '+(profileOpen?'open':'')+'><summary><span class="profile-summary-name">'+esc(profile().name)+'</span><span class="profile-summary-level">Nv. '+profile().level+'</span></summary><div class="profile-mobile-fields"><label class="profile-person"><span>Personagem</span><select id="mobile-profile" aria-label="Personagem ativo">'+listOfProfiles()+'</select></label>'+
    '<label class="profile-level"><span>Nível base</span><input class="mobile-level" id="mobile-level" aria-label="Nível base" type="number" inputmode="numeric" min="1" max="300" value="'+profile().level+'"></label>'+
    '<button class="icon-button" data-action="new-profile" aria-label="Novo personagem" title="Novo personagem">+</button></div></details>';
}
function metrics(context='') {
  const selected=db.quests.filter(q=>entry(q).selected), done=selected.filter(q=>status(q)==='delivered').length;
  const ready=selected.filter(q=>status(q)==='ready').length;
  const xp=selected.filter(q=>status(q)!=='delivered').reduce((a,q)=>a+Number(q.xpBase||0),0);
  const eligible=db.quests.filter(q=>q.level<=profile().level&&q.kind==='plate').length;
  return '<div class="overview '+(context==='catalog'?'catalog-overview':'')+'"><div class="metric route-metric"><span class="metric-label">Entregues na minha rota</span><strong>'+done+' <span>/ '+selected.length+'</span></strong>'+
    '<div class="progress" role="progressbar" aria-label="Missões entregues" aria-valuemin="0" aria-valuemax="'+Math.max(selected.length,1)+'" aria-valuenow="'+done+'"><span style="width:'+(selected.length?100*done/selected.length:0)+'%"></span></div><small>'+ready+' pronta'+(ready===1?'':'s')+' para entregar</small></div>'+
    '<div class="metric"><span class="metric-label">XP base pendente</span><strong>'+number(xp)+'</strong><small>XP de referência</small></div>'+
    '<div class="metric"><span class="metric-label">Missões no nível</span><strong>'+number(eligible)+'</strong><small>Nível mínimo atingido</small></div></div>';
}
function filtered() {
  const p=getPrefs(), s=norm(p.query).trim();
  filterContext=F.prepare(p.facets,db);
  // A text search is exploratory: bypass only the implicit current-level limit.
  // Explicit level selections and all other user-selected facets still apply.
  let qs=db.quests.filter(q=>
    (p.board==='Todas'||q.board===p.board)&&(p.exact===''||q.level===+p.exact)&&(!p.eligible||Boolean(s)||q.level<=profile().level)&&F.matches(q,filterContext,status));
  if(s) {
    const terms=s.split(/\s+/);
    qs=qs.filter(q=>{
      const hay=norm([q.name,q.group,q.level,...q.maps,...q.maps.map(m=>db.mapLabels?.[m]),q.npc,q.npcCoord,q.access.title,q.access.navi,q.access.note,q.reviewNote,q.note,q.guideNote,
        ...(Array.isArray(q.aliases)?q.aliases:[]),...q.objectives.flatMap(o=>[o.target,o.note,...(Array.isArray(o.aliases)?o.aliases:[])])].join(' '));
      return terms.every(t=>hay.includes(t));
    });
  }
  const alpha=(a,b)=>a.name.localeCompare(b.name,'pt-BR');
  const byLevel=(a,b)=>a.level-b.level||alpha(a,b);
  if(p.sort==='proximity'&&p.facets.nearMap)qs.sort((a,b)=>F.distance(a,filterContext)-F.distance(b,filterContext)||byLevel(a,b));
  else if(p.sort==='xp') qs.sort((a,b)=>(b.xpBase??-1)-(a.xpBase??-1)||byLevel(a,b));
  else if(p.sort==='job') qs.sort((a,b)=>(b.xpJob??-1)-(a.xpJob??-1)||byLevel(a,b));
  else if(p.sort==='level') qs.sort(byLevel);
  else if(p.sort==='map') qs.sort((a,b)=>(a.maps[0]||'').localeCompare(b.maps[0]||'')||byLevel(a,b));
  else qs.sort((a,b)=>boards.indexOf(a.board)-boards.indexOf(b.board)||a.level-b.level||a.group.localeCompare(b.group,'pt-BR')||alpha(a,b));
  return qs;
}

// Batch acceptance follows catalog minimum levels, not live server cooldowns.
function bulkCandidates(scope,board=null) {
  if(!db||!['board','level','filtered'].includes(scope))return [];
  const p=getPrefs();
  const exact=Number(p.exact||profile().level);
  const list=scope==='filtered'?filtered().filter(q=>!board||q.board===board):db.quests.filter(q=>
    scope==='level'?(p.facets.levels.length?p.facets.levels.includes(String(q.level)):q.level===exact):(board?q.board===board:(p.board==='Todas'||q.board===p.board)));
  return list.filter(q=>q.level<=profile().level&&status(q)==='available');
}
function acceptBulk(scope,board=null) {
  const candidates=bulkCandidates(scope,board);
  if(!candidates.length){toast('Nenhuma missão nova disponível neste grupo.');return 0;}
  // Commit once and never modify missions already selected, ready or delivered.
  for(const q of candidates) {
    profile().progress[q.id]={selected:true,checks:[],delivered:false,objectiveKeys:objectiveKeys(q)};
  }
  const saved=persist();
  render();
  if(saved)toast(candidates.length+' '+(candidates.length===1?'missão adicionada':'missões adicionadas')+' à minha rota.');
  return candidates.length;
}
function requestAcceptBulk(scope,board=null) {
  const candidates=bulkCandidates(scope,board), p=getPrefs();
  if(!candidates.length)return 0;
  const globallyUnscoped=!board&&p.board==='Todas'&&(scope==='board'||(scope==='filtered'&&!p.query.trim()&&!p.exact&&!F.count(p.facets)));
  const matched=new Set(bulkCandidates('filtered',board).map(q=>q.id));
  const ignoresFilters=scope!=='filtered'&&candidates.some(q=>!matched.has(q.id));
  if((globallyUnscoped||ignoresFilters)&&candidates.length>1&&!confirm('Adicionar '+missionCount(candidates.length)+' à rota de '+profile().name+'? '+(ignoresFilters?'Esta opção inclui missões fora dos filtros atuais. ':'')+'O registro é local, não no jogo.'))return 0;
  return acceptBulk(scope,board);
}
function acceptPanel() {
  const p=getPrefs(), board=bulkCandidates('board'), level=bulkCandidates('level'), results=bulkCandidates('filtered');
  const primary=activeAdvanced(p)||p.query?'filtered':p.exact?'level':'board';
  const button=(scope, label, items, extra='')=>'<button class="'+(primary===scope?'primary':'secondary')+'" data-action="accept-bulk" data-scope="'+scope+'" '+(!items.length?'disabled':'')+' '+extra+'>'+esc(label)+' · '+number(items.length)+'</button>';
  return '<div class="accept-summary"><div><h2>Aceitar missões</h2><p>Nv. '+profile().level+' · '+number(board.length)+' '+(board.length===1?'missão nova elegível':'missões novas elegíveis')+' '+(p.board==='Todas'?'no catálogo':'nesta placa')+'.</p></div><button class="link-button" data-view="plan">Minha rota ›</button></div>'+
    '<div class="accept-actions">'+
    button('board',p.board==='Todas'?'Aceitar catálogo elegível':'Aceitar todas da placa',board,'title="Considera a placa inteira, sem aplicar filtros de busca"')+
    button('level',p.facets.levels.length?'Aceitar níveis selecionados':'Aceitar nível '+(p.exact||profile().level)+' em todas',level,'title="Aceita as missões desse nível em todo o catálogo, independentemente da placa e da busca"')+
    button('filtered','Aceitar resultados filtrados',results,'title="Considera todos os resultados dos filtros, inclusive as missões ainda não exibidas"')+
    '</div><p class="accept-note">É um registro local das missões que você aceita no jogo. Elegibilidade pelo nível mínimo do catálogo; confirme disponibilidade no servidor.</p>';
}

function mapButton(m) {
  const name=db?.mapLabels?.[m];
  const command='/navi '+String(m).trim().replace(/^(\S+)\s+(\d+)\s+(\d+)$/,'$1 $2/$3');
  return '<button class="map-code" data-action="copy" data-value="'+esc(command)+'" aria-label="'+esc('Copiar comando '+command)+'" title="'+esc('Copiar '+command)+'"><span class="map-code-info">'+(name?'<span class="map-label">'+esc(name)+'</span>':'')+'<code>'+esc(command.slice(6))+'</code></span><span class="copy-sign" aria-hidden="true">⧉</span></button>';
}
function externalLink(url,label) {
  if(typeof url!=='string'||!/^https:\/\/[^\s<>]+$/i.test(url)) return '';
  // Main frame navigation on the native WebView hands HTTPS links off to Android.
  return '<a href="'+esc(url)+'" '+(window.EdenHost?'':'target="_blank" ')+'rel="noopener noreferrer">'+esc(label)+'</a>';
}
function sourceLabel(id) {
  if (db.sourceLabels?.[id]) return db.sourceLabels[id];
  if (sourcesLabels[id]) return sourcesLabels[id];
  const url=db.sources[id]||'';
  const domain=url.match(/^https:\/\/([^/]+)/i)?.[1];
  if(domain?.endsWith('gnjoyamericas.com')) return 'Atualização oficial LATAM '+(url.split('/').pop()||'');
  return domain || 'Fonte consultada';
}
function sourceLinks(q) {
  return [...new Set(q.sources||[])].map(s=>externalLink(db.sources[s],sourceLabel(s))).filter(Boolean).join(' · ');
}
function statusChip(q,s) {
  return '<span class="status '+(s==='delivered'?'finished':s)+'">'+esc(statusLabels[s])+'</span>';
}
function card(q,forceOpen=false,rewardKind='base') {
  const e=entry(q), s=status(q), id=esc(q.id), expandedRow=forceOpen||openMissions.has(q.id);
  const complete=q.objectives.filter((_,i)=>e.checks.includes(i)).length, locked=q.level>profile().level;
  const activeContext=view==='catalog'?filterContext:null;
  const compatibleMaps=q.maps.filter(m=>!activeContext?.sets.maps.size||activeContext.sets.maps.has(m));
  const previewMap=activeContext?.f.nearMap?compatibleMaps.slice().sort((a,b)=>(activeContext.distances.get(a)??Infinity)-(activeContext.distances.get(b)??Infinity))[0]:compatibleMaps[0];
  const chosenMap=previewMap||q.maps[0];
  const mapPreview=chosenMap?(db.mapLabels?.[chosenMap]||chosenMap)+(q.maps.length>1?' +'+(q.maps.length-1):''):'Mapa a confirmar';
  const nearDistance=activeContext?.f.nearMap?F.distance(q,activeContext):null;
  const targetPreview=q.objectives.slice(0,2).map(o=>(o.count!=null?number(o.count)+' × ':'')+o.target).join(' · ')+(q.objectives.length>2?' · +'+(q.objectives.length-2):'');
  const start='<article class="quest compact-quest '+(s==='delivered'?'done ':'')+(expandedRow?'expanded':'')+'" data-quest="'+id+'" aria-labelledby="title-'+id+'">'+
    '<button type="button" class="quest-toggle" id="quest-toggle-'+id+'" data-action="mission-toggle" data-id="'+id+'" aria-expanded="'+expandedRow+'" aria-controls="quest-body-'+id+'">'+
      '<span class="mini-plaque mission-plaque"><small>NV.</small><strong>'+q.level+'</strong></span>'+
      '<span class="quest-preview"><strong id="title-'+id+'">'+esc(q.name)+'</strong><span class="quest-preview-target">'+esc(targetPreview)+'</span><span class="quest-preview-map">'+esc(mapPreview)+(Number.isFinite(nearDistance)?' · '+(nearDistance===0?'Mesmo mapa':nearDistance+' conexão(ões)'):'')+'</span></span>'+
      '<span class="quest-preview-meta">'+statusChip(q,s)+'<span class="quest-preview-xp">'+(rewardKind==='job'?number(q.xpJob)+' XP classe':number(q.xpBase)+' XP base')+'</span>'+(e.selected?'<span class="quest-preview-progress">'+(e.delivered?'Entregue':complete+'/'+q.objectives.length+' objetivos')+'</span>':'')+'</span>'+
      '<span class="disclosure-chevron" aria-hidden="true"></span>'+
      (locked?'<span class="level-warning"><strong>Indisponível para seu nível</strong><small>Seu nível: '+profile().level+' · Requer nível '+q.level+'</small></span>':'')+'</button>';
  if(!expandedRow)return start+'<div id="quest-body-'+id+'" hidden></div></article>';
  const act=s==='available'?(locked?'Planejar para depois':'Aceitar missão'):s==='working'?'Concluir todos':s==='ready'?'Marcar entregue':'Reabrir missão';
  const checkedCount=q.objectives.filter((_,i)=>e.checks.includes(i)).length;
  const nums=q.objectives.map((o,i)=>'<label class="obj-row '+(e.checks.includes(i)?'checked':'')+'"><input type="checkbox" class="objective-check" data-action="objective" data-id="'+id+'" data-index="'+i+'" '+(e.checks.includes(i)?'checked':'')+' '+(e.delivered?'disabled':'')+'><span class="obj-text"><span class="verb">'+esc(o.action)+'</span> <b>'+(o.count==null?'':number(o.count)+' × ')+esc(o.target)+'</b>'+(o.count==null?' <span class="unknown-count">Quantidade a confirmar</span>':'')+(o.element?'<span class="objective-element"> '+esc(o.element)+(o.elementLevel?' '+esc(o.elementLevel):'')+'</span>':'')+(o.note?'<span class="objective-note">'+esc(o.note)+'</span>':'')+'</span></label>').join('');
  const access=q.access, accessible=accessLabels[access.type]||accessLabels.unknown;
  const mapSourced=q.mapEvidence==='source';
  const mapBadge=!q.maps.length?'Mapa não localizado':mapSourced?'Mapa citado em fonte':'Mapa sugerido · confirme no jogo';
  const expanded=openDetails.has(q.id);
  const title=q.board==='130+'?'Placa avançada · '+q.group:q.group+' · '+(boardLabels[q.board]||q.board);
  const review=[q.reviewNote,q.note,q.guideNote].filter(x=>typeof x==='string'&&x.trim()).join(' ');
  const aliases=q.objectives.flatMap(o=>Array.isArray(o.aliases)&&o.aliases.length?[o.target+': '+o.aliases.join(', ')]:[]);
  const links=q.maps.map(m=>externalLink(db.mapLinks?.[m],db.mapLabels?.[m]||m)).filter(Boolean);
  const elementSources=[...new Set(q.objectives.map(o=>o.elementSource).filter(Boolean))].map(v=>externalLink(db.sources[v]||v,'Fonte do elemento')).filter(Boolean);
  const monsters=q.maps.filter(m=>Array.isArray(db.mapMonsters?.[m])&&db.mapMonsters[m].length).map(m=>'<p><strong>'+esc(db.mapLabels?.[m]||m)+'</strong> · '+esc(db.mapMonsters[m].join(', '))+'</p>').join('');
  return start+'<div class="quest-body" id="quest-body-'+id+'">'+
    '<div class="quest-context"><span>'+esc(title)+'</span></div>'+
    '<div class="obj-list" role="group" aria-label="Objetivos de '+esc(q.name)+'"><div class="obj-summary"><span>Objetivos</span><span>'+(e.delivered&&checkedCount<q.objectives.length?'Entrega registrada':checkedCount+' de '+q.objectives.length)+'</span></div>'+nums+'</div>'+
    '<div class="map-section"><div class="map-section-heading"><span>'+(q.kind==='delivery'?'Local da entrega':'Mapa'+(q.maps.length>1?'s':''))+'</span><span class="evidence '+(mapSourced?'sourced':'suggested')+'">'+esc(mapBadge)+'</span></div><div class="map-line">'+(q.maps.length?q.maps.map(mapButton).join(''):'<span class="muted">Mapa a confirmar</span>')+'</div></div>'+
    '<div class="access-row"><span class="access-tag '+esc(access.type)+'">'+(access.type==='quest'?'⚿':access.type==='npc'?'⌖':access.type==='item'?'◈':'?')+' '+esc(accessible)+(access.title?' · '+esc(access.title):'')+'</span></div>'+
    (review?'<p class="review-note">'+esc(review)+'</p>':'')+
    '<dl class="rewards"><div><dt>XP base</dt><dd>'+number(q.xpBase)+'</dd></div><div><dt>XP classe</dt><dd>'+number(q.xpJob)+'</dd></div>'+(q.coins?'<div class="coin"><dt>Moedas do Éden</dt><dd>'+number(q.coins)+'</dd></div>':'')+'</dl>'+
    '<div class="actions"><button class="'+(s==='delivered'||(s==='available'&&locked)?'secondary':'primary')+'" data-action="advance" data-id="'+id+'">'+act+'</button><button class="secondary" data-action="detail" data-id="'+id+'" aria-expanded="'+expanded+'" aria-controls="details-'+id+'">'+(expanded?'Fechar detalhes':'Detalhes')+'</button></div>'+
    '<div class="details" id="details-'+id+'" '+(expanded?'':'hidden')+'><strong>Acesso</strong><p>'+esc(access.note||'Requisito não documentado. Confirme no jogo.')+'</p>'+
    (access.navi?'<div class="map-line">'+mapButton(access.navi)+'</div>':'')+
    (q.npc?'<strong>Solicitante / modo história</strong><p>'+esc(q.npc)+'</p>':'')+
    (q.npcCoord?'<div class="map-line">'+mapButton(q.npcCoord)+'</div>':'')+
    '<strong>Confiabilidade do mapa</strong><p>'+(!q.maps.length?'O catálogo não registrou um mapa válido para esta missão. Confira fontes e a placa no jogo.':mapSourced?'Mapa registrado em fonte consultada. A citação não confirma, por si só, todos os objetivos ou regras de acesso do Nidhogg.':'Mapa sugerido por associação de monstros ou área. Verifique a presença dos objetivos no LATAM.')+'</p>'+
    (links.length?'<strong>Referências de mapa</strong><div class="source-list">'+links.join(' · ')+'</div>':'')+
    (q.objectiveEvidence?'<strong>Confiabilidade dos objetivos</strong><p>'+esc(q.objectiveEvidence==='client'?'Descrição do cliente PT-LATAM encontrada. Confira nomes, quantidades e eventuais divergências com o contador da missão.':'Objetivos de referência comunitária; confirme na placa.')+'</p>':'')+
    (elementSources.length?'<strong>Propriedades dos alvos</strong><p>Elementos consultados em base de dados LATAM.</p><div class="source-list">'+elementSources.join(' · ')+'</div>':'')+
    (monsters?'<strong>Exemplos de monstros nos mapas (não são objetivos adicionais)</strong>'+monsters:'')+
    (aliases.length?'<strong>Outros nomes dos alvos</strong><p>'+esc(aliases.join(' · '))+'</p>':'')+
    '<strong>Fontes da ficha</strong><div class="source-list">'+(sourceLinks(q)||'<span class="muted">Sem referência específica.</span>')+'</div>'+
    (e.selected?'<button class="secondary danger mini-btn" data-action="remove" data-id="'+id+'">Remover da rota e zerar progresso</button>':'')+'</div></div></article>';
}
function boardSort(b){return getPrefs().boardSorts[b]||'general';}
function sortBoardRows(rows,order){
  if(order==='general')return rows;
  const alpha=(a,b)=>a.name.localeCompare(b.name,'pt-BR',{sensitivity:'base'})||a.id.localeCompare(b.id);
  const xpKey=order.startsWith('xp')?'xpBase':order.startsWith('job')?'xpJob':null;
  const ascending=order.endsWith('-asc');
  const compare=(a,b)=>{
    if(xpKey){
      // Unknown rewards always come last, including when sorting low to high.
      const av=a[xpKey],bv=b[xpKey],ak=Number.isFinite(av),bk=Number.isFinite(bv);
      return Number(bk)-Number(ak)||(ak&&bk?(ascending?av-bv:bv-av):0)||alpha(a,b);
    }
    if(order==='az'||order==='za')return (order==='za'?-1:1)*alpha(a,b);
    if(order==='level'||order==='level-desc')return (order==='level'?a.level-b.level:b.level-a.level)||alpha(a,b);
    if(order==='map'){
      const am=a.maps[0],bm=b.maps[0];
      return Number(Boolean(bm))-Number(Boolean(am))||(db.mapLabels?.[am]||am||'').localeCompare(db.mapLabels?.[bm]||bm||'','pt-BR',{sensitivity:'base'})||alpha(a,b);
    }
    return 0;
  };
  return rows.slice().sort(compare);
}
function boardAccordion(quests) {
  const p=getPrefs(), groups=new Map();
  for(const q of quests){if(!groups.has(q.board))groups.set(q.board,[]);groups.get(q.board).push(q);}
  if(!quests.length)return '<div class="empty"><h3>Nenhuma missão encontrada</h3><p>Ajuste o nível ou os filtros para procurar em outras placas.</p><button data-action="clear-filters" class="secondary">Limpar filtros</button></div>';
  const list=p.board==='Todas'?missionBoards:[p.board];
  const visible=list.filter(b=>groups.has(b)||(!p.query&&!p.exact&&!F.count(p.facets)));
  if(p.sort==='proximity'&&p.facets.nearMap)visible.sort((a,b)=>Math.min(...(groups.get(a)||[]).map(q=>F.distance(q,filterContext)))-Math.min(...(groups.get(b)||[]).map(q=>F.distance(q,filterContext))));
  return '<div class="board-list">'+visible.map(b=>{
    const order=boardSort(b), rows=sortBoardRows(groups.get(b)||[],order), all=db.quests.filter(q=>q.board===b), eligible=rows.filter(q=>q.level<=profile().level&&status(q)==='available').length;
    const active=all.filter(q=>entry(q).selected&&status(q)!=='delivered').length, unavailable=rows.filter(q=>q.level>profile().level).length;
    const allAvailable=bulkCandidates('board',b).length, filteredScope=Boolean(p.query||p.exact||F.count(p.facets));
    const open=openBoards.has(b), key=missionBoards.indexOf(b), recommended=b===recommendedBoard(), pageKey='board:'+b;
    const rewardKind=(order==='general'?p.sort:order).startsWith('job')?'job':'base';
    const title=b==='Especiais'?'Caçadas especiais':b==='Entrega'?'Entrega de itens':b==='130+'?'Placa 130–190+':'Placa '+b;
    return '<section class="board-accordion'+(open?' expanded':'')+(recommended?' recommended-board':'')+'">'+
      '<button type="button" class="board-toggle" id="board-toggle-'+key+'" data-action="board-toggle" data-key="'+esc(b)+'" aria-expanded="'+open+'" aria-controls="board-body-'+key+'">'+
      '<span class="mini-plaque board-plaque" aria-hidden="true"><strong>▤</strong></span>'+
      '<span class="board-preview"><strong>'+esc(title)+'</strong><small>'+(rows.length===0?all.length+' no catálogo · 0 disponíveis':eligible===rows.length?rows.length+' disponíveis':rows.length+' missões · '+eligible+' novas')+(active?' · '+active+' na rota':'')+'</small>'+(unavailable?'<small class="board-level-warning">'+unavailable+' '+(unavailable===1?'indisponível':'indisponíveis')+' para seu nível</small>':'')+'</span>'+
      (recommended?'<span class="board-recommended">Seu nível</span>':'')+'<span class="disclosure-chevron" aria-hidden="true"></span></button>'+
      '<div class="board-body" id="board-body-'+key+'" '+(open?'':'hidden')+'>'+(open?
        (rows.length?'<div class="board-body-tools"><label class="board-sort-control" for="board-sort-'+key+'"><span>Ordenar</span><select id="board-sort-'+key+'" data-action="board-sort" data-key="'+esc(b)+'" aria-label="Ordenar missões de '+esc(plaqueLabel(b))+'">'+options(boardSortOptions,order)+'</select></label><div class="board-batch-actions">'+(filteredScope?'<button class="primary" data-action="accept-board-filtered" data-key="'+esc(b)+'" '+(!eligible?'disabled':'')+'>Aceitar filtradas · '+eligible+'</button>':'')+'<button class="'+(filteredScope?'secondary':'primary')+'" data-action="accept-board" data-key="'+esc(b)+'" '+(!allAvailable?'disabled':'')+'>'+ (filteredScope?'Placa inteira':'Aceitar placa')+' · '+allAvailable+'</button></div></div>'+pager(pageKey,rows)+'<div class="mission-list" role="list" aria-label="Missões de '+esc(plaqueLabel(b))+'">'+pageOf(pageKey,rows).rows.map(q=>'<div class="mission-list-item" role="listitem">'+card(q,false,rewardKind)+'</div>').join('')+'</div>'+pager(pageKey,rows):'<p class="board-empty">Nenhuma missão para o nível ou filtros atuais. Selecione “Todos os níveis” para planejar outras missões.</p>'):'')+'</div></section>';
  }).join('')+'</div>';
}
function maybeRevealMatchingBoard(quests) {
  const p=getPrefs(), matching=[...new Set(quests.map(q=>q.board))];
  if((p.query.trim()||p.exact||p.board!=='Todas'||F.count(p.facets))&&matching.length===1)expandItem(openBoards,matching[0],p.boardLimit);
  else if(p.query.trim()&&matching.length>1&&!matching.some(b=>openBoards.has(b)))expandItem(openBoards,matching[0],p.boardLimit);
}
function disclosureControls() {
  const p=getPrefs(), choices=max=>[['0','Sem limite'],...Array.from({length:max},(_,i)=>[String(i+1),String(i+1)])];
  return '<div class="disclosure-controls"><label class="filter-label">Placas abertas<select id="board-limit" aria-label="Quantidade de placas abertas">'+options(choices(8),String(p.boardLimit))+'</select></label>'+
    '<label class="filter-label">Missões / etapas abertas<select id="mission-limit" aria-label="Quantidade de missões ou etapas abertas">'+options(choices(20),String(p.missionLimit))+'</select></label><label class="filter-label">Itens por página<select id="page-size">'+options([['6','6 · Compacta'],['12','12 · Padrão'],['24','24'],['0','Todas']],String(p.pageSize))+'</select></label></div><p class="display-help">Ao atingir o limite, a abertura mais antiga fecha. Sem limite, todas permanecem abertas.</p>';
}
function displayOptions() {
  const p=getPrefs(), label=n=>n===0?'∞':String(n);
  return '<details class="display-options" '+(displayOpen?'open':'')+'><summary><span>Exibição</span><span class="disclosure-count">'+label(p.boardLimit)+(p.boardLimit===1?' placa':' placas')+' · '+label(p.missionLimit)+(p.missionLimit===1?' missão':' missões')+'</span></summary>'+disclosureControls()+'</details>';
}
function options(opts,val) {
  return opts.map(([key,label])=>'<option value="'+esc(key)+'" '+(key===val?'selected':'')+'>'+esc(label)+'</option>').join('');
}
function boardName(b) {return boardLabels[b]||b}
function activeAdvanced(p) {return F.count(p.facets)+Number(p.board!=='Todas');}
function plaqueLabel(b) {return b==='Especiais'?'Caçadas especiais':b==='Entrega'?'Entrega de itens':b==='130+'?'Placa avançada · 130–190+':'Placa '+b}
function recommendedBoard() {
  const l=profile().level;
  return l>=130?'130+':l>=120?'120–140':l>=100?'100–110':l>=70?'70–99':l>=40?'40–69':'1–39';
}
function openBoard(b,{query='',keepQuery=false}={}) {
  if(!boards.includes(b))return;
  const changed=state.prefs.board!==b;
  state.prefs.board=b;
  if(changed){for(const key of pages.keys())if(key.startsWith('board:'))pages.delete(key);if(!keepQuery)state.prefs.query='';}
  if(query)state.prefs.query=query;
  if(b!=='Todas')expandItem(openBoards,b,state.prefs.boardLimit);else{openBoards.clear();maybeRevealMatchingBoard(filtered());}
  visibleLimit=48;persist();switchView('catalog');
}
function quickLevelOptions(p) {
  return options([['eligible','Até nv. '+profile().level],['','Todos os níveis'],...(p.facets.levels.length?[['multi',p.facets.levels.length+' níveis selecionados']]:[]),...facetIndex.levels.map(o=>[o.value,o.label])],p.facets.levels.length?'multi':p.exact||(p.eligible?'eligible':''));
}
function facetLabel(key,value) {
  return facetIndex?.[key]?.find(o=>o.value===value)?.label||value;
}
function facetSummary(key,p) {
  if(key==='nearMap')return p.facets.nearMap?facetLabel(key,p.facets.nearMap):'Qualquer localização';
  const selected=p.facets[key];return selected.length?selected.length+(selected.length===1?' selecionado':' selecionados'):'Qualquer';
}
function facetPicker(key) {
  const p=getPrefs(), selected=key==='nearMap'?[p.facets.nearMap]:p.facets[key], single=key==='nearMap', term=facetSearches[key]||'';
  const choices=facetIndex[key], searchNeeded=choices.length>9;
  const label=single?'Proximidade':F.labels[key];
  return '<details class="facet-picker" data-facet="'+key+'" '+(openFacets.has(key)?'open':'')+'><summary><span>'+esc(label)+'</span><span class="facet-summary-value" data-facet-summary="'+key+'">'+esc(facetSummary(key,p))+'</span></summary>'+
    '<div class="facet-body">'+(searchNeeded?'<label class="visually-hidden" for="facet-search-'+key+'">Buscar '+esc(label)+'</label><input type="search" id="facet-search-'+key+'" class="facet-search" data-facet-search="'+key+'" autocomplete="off" placeholder="Buscar '+esc(label.toLowerCase())+'" value="'+esc(term)+'">':'')+
    '<div class="facet-choices" role="group" aria-label="'+esc(label)+'">'+(single?'<label class="facet-choice" data-choice-search="qualquer localização"><input type="radio" name="near-map" data-action="facet-check" data-facet-key="'+key+'" value="" '+(!p.facets.nearMap?'checked':'')+'> <span>Sem mapa de referência</span></label>':'')+
    choices.map(o=>'<label class="facet-choice" data-choice-search="'+esc(o.search)+'" '+(term&&!o.search.includes(F.normalize(term))?'hidden':'')+'><input type="'+(single?'radio" name="near-map':'checkbox')+'" data-action="facet-check" data-facet-key="'+key+'" value="'+esc(o.value)+'" '+(selected.includes(o.value)?'checked':'')+'> <span>'+esc(o.label)+'</span></label>').join('')+
    '</div>'+(single?'<label class="filter-label">Máximo de conexões cadastradas<select id="near-hops" '+(!p.facets.nearMap?'disabled':'')+'>'+options(Array.from({length:16},(_,i)=>[String(i),i===0?'0 · Mesmo mapa':String(i)+' conexão(ões)']),String(p.facets.hops))+'</select></label><p class="facet-hint">Somente conexões cadastradas; mapas sem ligação conhecida não entram no filtro. Não é distância física.</p>':'<button class="link-button facet-clear" data-action="clear-facet" data-key="'+key+'" '+(!selected.length?'disabled':'')+'>Limpar '+esc(label.toLowerCase())+'</button>')+'</div></details>';
}
function activeFilterChips(){
  const p=getPrefs(), f=p.facets, chips=[];
  for(const key of F.keys)for(const v of f[key])chips.push([key,v,facetLabel(key,v)]);
  if(f.nearMap)chips.push(['nearMap',f.nearMap,'Perto de '+facetLabel('nearMap',f.nearMap)+' · até '+f.hops+' conexões']);
  if(f.minBase!=='')chips.push(['minBase',f.minBase,'XP base ≥ '+number(f.minBase)]);
  if(f.minJob!=='')chips.push(['minJob',f.minJob,'XP classe ≥ '+number(f.minJob)]);
  if(p.board!=='Todas')chips.unshift(['board',p.board,boardName(p.board)]);
  const chip=([key,v,label])=>'<button class="active-filter-chip" data-action="remove-filter" data-key="'+esc(key)+'" data-value="'+esc(v)+'" aria-label="Remover filtro '+esc(label)+'">'+esc(label)+' <span aria-hidden="true">×</span></button>';
  if(!chips.length)return '';
  const more=chips.length>3;
  return '<div class="active-filter-rail" aria-label="Filtros aplicados">'+(more?'<details class="applied-filters" '+(appliedOpen?'open':'')+'><summary>'+chips.length+' filtros aplicados</summary><div class="applied-filter-list">'+chips.map(chip).join('')+'</div></details>':chips.map(chip).join(''))+'<button class="link-button" data-action="clear-filters">Limpar todos</button></div>';
}
function xpFilterSummary(f){const n=Number(f.minBase!=='')+Number(f.minJob!=='');return n?n+' ativos':'Qualquer';}
function advancedFilters(){
  const p=getPrefs(),f=p.facets;
  return '<details class="filter-advanced" '+(advancedOpen?'open':'')+'><summary>Mais filtros <span id="advanced-count">'+activeAdvanced(p)+'</span></summary>'+
    '<div class="facet-panel"><p class="facet-rule">Combine categorias; dentro de cada categoria, selecione uma ou várias opções.</p>'+
    '<div class="filter-row facet-top"><label class="filter-label">Ordem geral<select id="sort" aria-label="Ordenar">'+options([['region','Região'],['map','Mapa'],['xp','Maior XP base'],['job','Maior XP classe'],['level','Menor nível'],['proximity','Proximidade de mapas']],p.sort)+'</select></label><label class="filter-label">Placa<select id="board-filter" aria-label="Filtrar placa">'+options(boards.map(b=>[b,boardName(b)]),p.board)+'</select></label></div>'+
    '<div class="facet-grid">'+['levels','elements','monsters','maps','nearMap','groups','kinds','access','statuses','mapEvidence'].map(facetPicker).join('')+
    '<details class="facet-picker" data-facet="xp" '+(openFacets.has('xp')?'open':'')+'><summary><span>XP mínimo</span><span id="xp-filter-summary" class="facet-summary-value">'+xpFilterSummary(f)+'</span></summary><div class="facet-body"><div class="filter-row"><label class="filter-label">XP base<input id="min-base" type="number" inputmode="numeric" min="0" max="999999999999" value="'+esc(f.minBase)+'" placeholder="Qualquer"></label><label class="filter-label">XP de classe<input id="min-job" type="number" inputmode="numeric" min="0" max="999999999999" value="'+esc(f.minJob)+'" placeholder="Qualquer"></label></div></div></details></div>'+
    '<div class="facet-footer"><button class="secondary" data-action="clear-filters">Limpar filtros</button><button class="primary" data-action="show-filter-results" id="facet-result-button">Ver '+missionCount(filtered().length)+'</button></div></div></details>';
}
function updateFilterUI(qs){
  const p=getPrefs(),f=p.facets;
  const exact=$('#exact');if(exact)exact.innerHTML=quickLevelOptions(p);
  for(const node of $$('[data-facet-summary]'))node.textContent=facetSummary(node.dataset.facetSummary,p);
  for(const node of $$('[data-action="facet-check"]')){
    const key=node.dataset.facetKey;node.checked=key==='nearMap'?f.nearMap===node.value:f[key].includes(node.value);
  }
  for(const node of $$('.facet-clear'))node.disabled=!f[node.dataset.key]?.length;
  const sort=$('#sort');if(sort)sort.value=p.sort;
  const xpSummary=$('#xp-filter-summary');if(xpSummary)xpSummary.textContent=xpFilterSummary(f);
  const hops=$('#near-hops');if(hops){hops.disabled=!f.nearMap;hops.value=String(f.hops);}
  const chips=$('#active-filters');if(chips){const applied=chips.querySelector?.('.applied-filters');if(typeof applied?.open==='boolean')appliedOpen=applied.open;chips.innerHTML=activeFilterChips();}
  const done=$('#facet-result-button');if(done)done.textContent='Ver '+missionCount(qs.length);
}
function applyFacet(key,value,on=true){
  const p=getPrefs(),f=p.facets;
  if(key==='nearMap'){
    if(!value||facetIndex.nearMap.some(o=>o.value===value)){f.nearMap=value;if(value)p.sort='proximity';else if(p.sort==='proximity')p.sort='level';}
  }else if(F.keys.includes(key)&&facetIndex[key].some(o=>o.value===value)){
    f[key]=on?[...new Set([...f[key],value])]:f[key].filter(v=>v!==value);
    if(key==='levels'&&on){p.exact='';p.eligible=false;}
  }
  persist();renderResults();
}
function removeFacet(key,value){
  const p=getPrefs();
  if(key==='board'){openBoard('Todas',{keepQuery:true});return;}
  if(key==='minBase'||key==='minJob'){p.facets[key]='';const input=$('#'+(key==='minBase'?'min-base':'min-job'));if(input)input.value='';persist();renderResults();return;}
  applyFacet(key,key==='nearMap'?'':value,false);
}
function missionCount(n){return n+' '+(n===1?'missão':'missões');}
function searchLevelNotice(qs) {
  const p=getPrefs();
  if(!p.query.trim()||!p.eligible||p.exact||p.facets.levels.length)return '';
  const unavailable=qs.filter(q=>q.level>profile().level).length;
  return '<p class="search-level-notice">Busca em todos os níveis'+(unavailable?' · <strong>'+unavailable+' '+(unavailable===1?'indisponível':'indisponíveis')+' para seu nível</strong>':'')+'. Os demais filtros continuam ativos.</p>';
}
function catalog() {
  const p=getPrefs(), qs=filtered();
  return '<div class="heading compact-heading"><div><h1>Placas do Éden</h1>'+(p.board==='Todas'?'':'<p>'+esc(plaqueLabel(p.board))+'</p>')+'</div></div>'+mobileProfile()+
    '<section class="filters compact-filters" aria-label="Filtros de missão"><div class="field search"><label class="visually-hidden" for="search">Buscar missão, monstro ou mapa</label><input id="search" type="search" placeholder="Buscar missão, monstro ou mapa" value="'+esc(p.query)+'" autocomplete="off"><button class="search-clear" data-action="clear-search" aria-label="Limpar busca" '+(!p.query?'hidden':'')+'>×</button></div>'+
    '<div class="filter-row primary-filters"><label class="filter-label">Nível<select id="exact" aria-label="Nível da missão">'+quickLevelOptions(p)+'</select></label>'+
    '<button id="global-search" data-action="global-search" class="link-button" '+(p.board==='Todas'?'hidden':'')+'>Todas as placas</button></div>'+
    advancedFilters()+'<div id="active-filters">'+activeFilterChips()+'</div><div id="search-level-notice" aria-live="polite">'+searchLevelNotice(qs)+'</div>'+
    '</section>'+
    '<div class="compact-toolbar">'+displayOptions()+'<details class="bulk-disclosure" '+(bulkOpen?'open':'')+'><summary><span>Aceitar em lote</span><span class="disclosure-count">'+bulkCandidates('filtered').length+' elegíveis</span></summary><section class="accept-panel" id="accept-panel" aria-label="Aceitação em lote">'+acceptPanel()+'</section></details></div>'+
    '<div class="list-heading compact-list-heading"><h2 id="result-count" role="status" aria-live="polite">'+missionCount(qs.length)+'</h2></div><div id="results">'+boardAccordion(qs)+'</div>';
}
function makeJourney(working) {
  const p=getPrefs();
  return window.EdenRoute?.build(working,db,{mode:p.journeyMode,startMap:p.startMap,preferredElement:p.preferredElement,progress:entry});
}
function journeyPanel(working,ready) {
  if(!working.length) return '<section class="journey-panel"><div class="journey-head"><h2>Expedição</h2><p>'+ (ready.length?'Caçadas concluídas. Entregue as missões prontas abaixo.':'Nenhuma caçada pendente na sua rota.')+'</p></div></section>';
  if(!window.EdenRoute) return '<section class="journey-panel"><p>Planejador indisponível. O checklist continua funcionando.</p></section>';
  const p=getPrefs(), j=makeJourney(working), t=j.totals, stepPage=pageOf('journey',j.steps);
  const elementOptions=[...new Set(working.flatMap(q=>window.EdenRoute.elementsForQuest(q,db,entry).elements))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  const mapOptions=[...new Set([...working.flatMap(q=>q.maps),...(p.startMap&&(/^[a-zA-Z0-9_]+$/.test(p.startMap))?[p.startMap]:[])])].sort((a,b)=>(db.mapLabels?.[a]||a).localeCompare(db.mapLabels?.[b]||b,'pt-BR'));
  const modes=[['proximity','Proximidade de mapas'],['xp','Maior XP base por etapa'],['job','Maior XP classe por etapa'],['element','Agrupar elementos']];
  const xp=(n,unknown)=>number(n)+(unknown?' + ?':'');
  const distanceLabels={'same-map':'Mesmo mapa','graph':'Conexão registrada','region':'Mesma região (aprox.)','family':'Família de mapas (aprox.)','unknown':'Distância não confirmada'};
  return '<section class="journey-panel" aria-labelledby="journey-title"><div class="journey-head"><div><h2 id="journey-title">Expedição planejada</h2><p>Sequência sugerida das missões aceitas e ainda em andamento.</p></div><div class="journey-actions"><button class="secondary" data-action="journey-checklist">Ir ao checklist</button><button class="secondary" data-action="copy-route">Copiar sequência /navi</button></div></div>'+
    '<details class="journey-config disclosure-section" '+(journeyControlsOpen?'open':'')+'><summary>Configurar expedição <small>'+esc(modes.find(([v])=>v===p.journeyMode)?.[1]||'Proximidade de mapas')+'</small></summary><div class="journey-controls"><label class="filter-label">Priorizar<select id="journey-mode">'+options(modes,p.journeyMode)+'</select></label>'+
    '<label class="filter-label">Partida<select id="journey-start">'+options([['','Automática'],...mapOptions.map(m=>[m,(db.mapLabels?.[m]||m)+' · '+m])],mapOptions.includes(p.startMap)?p.startMap:'')+'</select></label>'+
    '<label class="filter-label">Preferência de elemento<select id="journey-element" '+(!elementOptions.length||p.journeyMode!=='element'?'disabled':'')+'>'+options([['','Qualquer elemento'],...elementOptions.map(e=>[e,e])],elementOptions.includes(p.preferredElement)?p.preferredElement:'')+'</select></label></div></details>'+
    '<div class="journey-summary"><div><strong>'+t.stepCount+'</strong><span> etapas · '+t.questCount+' missões</span></div><div><strong>'+xp(t.xpBase,t.unknownBaseXpCount)+'</strong><span> XP base</span></div><div><strong>'+xp(t.xpJob,t.unknownJobXpCount)+'</strong><span> XP classe</span></div></div>'+
    '<details class="journey-warning"><summary>Rota de referência · alertas</summary><p>Revise os acessos e mapas alternativos. Conexões registradas não garantem uma rota ótima ou disponível ao seu personagem. '+(t.unknownElementCount?t.unknownElementCount+' objetivo(s) de caça sem elemento confirmado. ':'')+(t.unknownMapCount?t.unknownMapCount+' missão(ões) sem mapa.':'')+'</p>'+
    (j.warnings?.length?'<ul>'+j.warnings.map(w=>'<li>'+esc(w)+'</li>').join('')+'</ul>':'')+'</details>'+
    pager('journey',j.steps)+'<ol class="journey-timeline journey-list">'+stepPage.rows.map((step,offset)=>{const i=stepPage.current*stepPage.size+offset;
      const stepOpen=openSteps.has(step.key), stepId='journey-step-'+i;
      const maps=step.maps||[], name=maps.length===1?(db.mapLabels?.[maps[0]]||maps[0]):maps.length>1?'Vários mapas possíveis':'Mapa a confirmar';
      const tags=[...step.elements.map(e=>'<span class="journey-badge">'+esc(e)+'</span>'),...(step.unknownElementCount?['<span class="journey-badge">Elemento a confirmar</span>']:[])].join('');
      return '<li class="journey-step compact-step'+(stepOpen?' expanded':'')+'"><div class="journey-step-main"><button type="button" class="step-toggle" data-action="step-toggle" data-key="'+esc(step.key)+'" id="'+stepId+'-toggle" aria-expanded="'+stepOpen+'" aria-controls="'+stepId+'"><span class="journey-step-marker journey-marker" aria-hidden="true">'+(i+1)+'</span><span class="step-preview"><strong>'+esc(name)+'</strong><small>'+step.quests.length+' missão(ões) · '+xp(step.xpBase,step.unknownBaseXpCount)+' XP base</small></span><span class="disclosure-chevron" aria-hidden="true"></span></button><div class="step-body" id="'+stepId+'" '+(stepOpen?'':'hidden')+'>'+
        '<div class="journey-step-meta journey-meta">'+esc(step.region||'Região a confirmar')+' · '+esc(step.confidence==='source'?'Mapa citado em fonte':step.confidence==='suggested'?'Mapa sugerido':'Mapa sem confirmação')+(i||p.startMap?' · '+esc(step.distanceEvidence==='graph'?step.distance+' conexão(ões) de mapa registradas':distanceLabels[step.distanceEvidence]||'Distância não confirmada'):'')+'</div>'+
        '<div class="map-line">'+maps.map(mapButton).join('')+'</div>'+(tags?'<div class="journey-badges">'+tags+'</div>':'')+
        '<div class="journey-step-meta">'+xp(step.xpBase,step.unknownBaseXpCount)+' XP base · '+xp(step.xpJob,step.unknownJobXpCount)+' XP classe</div>'+
        '<ul class="journey-quests">'+step.quests.map(q=>'<li><button class="link-button" data-action="journey-open" data-id="'+esc(q.id)+'">'+esc(q.name)+'</button><small>'+q.objectives.filter((_,idx)=>!entry(q).checks.includes(idx)).map(o=>(o.count==null?'':number(o.count)+' × ')+esc(o.target)).join(' · ')+'</small></li>').join('')+'</ul></div></div></li>';
    }).join('')+'</ol>'+pager('journey',j.steps)+'</section>';
}
function clearRouteButton() {
  return '<button type="button" class="secondary clear-route-button" data-action="clear-route" '+(!Object.keys(profile().progress).length?'disabled':'')+'>Limpar toda a rota</button>';
}
function route() {
  const selected=db.quests.filter(q=>entry(q).selected),
    working=selected.filter(q=>status(q)==='working'), ready=selected.filter(q=>status(q)==='ready'), done=selected.filter(q=>status(q)==='delivered');
  const lanes=[['working','Em andamento',working],['ready','Prontas para entregar',ready],['delivered','Entregues',done]];
  const shown=lanes.filter(([k,,qs])=>planFilter==='all'?qs.length>0:planFilter===k);
  return '<div class="heading"><div><h1>Minha rota</h1><p>'+selected.length+' missões · '+ready.length+' prontas</p></div></div>'+mobileProfile()+
    '<div class="route-top-actions">'+clearRouteButton()+'</div>'+
    (selected.length?'<div class="route-tabs" role="group" aria-label="Modo da rota">'+[['checklist','Checklist'],['journey','Expedição']].map(([key,label])=>'<button data-action="route-mode" data-key="'+key+'" aria-pressed="'+(routeMode===key)+'">'+label+'</button>').join('')+'</div><section class="route-journey-pane" '+(routeMode!=='journey'?'hidden':'')+'>'+(routeMode==='journey'?journeyPanel(working,ready):'')+'</section><section class="route-checklist-pane" '+(routeMode!=='checklist'?'hidden':'')+'>'+(routeMode==='checklist'?'<details class="route-summary disclosure-section" '+(routeSummaryOpen?'open':'')+'><summary>Resumo de progresso e XP</summary>'+metrics()+'</details><div class="route-tools" id="route-checklist" tabindex="-1"><div class="chips" role="group" aria-label="Estados da rota">'+[['all','Todas',selected],...lanes].map(([k,l,qs])=>'<button class="chip '+(k===planFilter?'active':'')+'" data-action="route-filter" data-filter="'+k+'" aria-pressed="'+(k===planFilter)+'">'+l+' <span>'+qs.length+'</span></button>').join('')+'</div>'+
    '</div>'+
    '<div class="kanban compact-kanban '+(planFilter!=='all'?'single-lane':'')+'">'+shown.map(([key,title,qs])=>'<section class="lane" id="route-lane-'+key+'" tabindex="-1" aria-label="'+esc(title)+'"><h2 class="lane-title">'+title+' <span>'+qs.length+'</span></h2>'+(qs.length?'<div class="lane-cards">'+pageOf('route:'+key,qs).rows.map(q=>card(q)).join('')+'</div>'+pager('route:'+key,qs):'<div class="empty lane-empty">Nenhuma missão neste estado.</div>')+'</section>').join('')+'</div><details class="route-more disclosure-section" '+(routeMoreOpen?'open':'')+'><summary>Opções do checklist</summary>'+displayOptions()+'<button class="secondary" data-action="reset-progress">Reiniciar objetivos (manter missões)</button></details>':'')+'</section>'
    :'<div class="empty"><h2>Monte sua rota</h2><p>Adicione uma missão no catálogo ou marque um objetivo para começar.</p><button class="primary" data-view="catalog">Explorar missões</button></div>');
}
let accessQuery='',accessOpen='';
function accessEntries(){
  const d=new Map();
  for(const q of db.quests){
    const a=q.access;
    if(['npc','quest','item'].includes(a.type)||(a.type==='normal'&&(a.title||a.navi))){
      const key=a.type+'|'+(a.title||q.maps.join(',')), old=d.get(key)||{...a,qs:[]};
      old.qs.push(q);d.set(key,old);
    }
  }
  const terms=norm(accessQuery).trim().split(/\s+/).filter(Boolean);
  return [...d.entries()].filter(([key,a])=>{
    const hay=norm([a.title,a.type,accessLabels[a.type],a.note,a.navi,...a.qs.flatMap(q=>[q.name,...q.maps,...q.maps.map(m=>db.mapLabels?.[m]),...q.objectives.map(o=>o.target)])].join(' '));
    return terms.every(t=>hay.includes(t));
  });
}
function accessResults(){
  const entries=accessEntries();
  return '<p class="access-count" role="status">'+entries.length+' '+(entries.length===1?'acesso encontrado':'acessos encontrados')+'</p>'+
    (entries.length?'<div class="access-list">'+entries.map(([key,a])=>'<details name="access-sections" class="access-card disclosure-section" data-access-key="'+esc(key)+'" '+(accessOpen===key?'open':'')+'><summary><span>'+esc(a.title||'Requisito registrado')+'</span><small>'+esc(accessLabels[a.type])+'</small></summary><div class="access-content"><p>'+esc(a.note)+'</p>'+(a.navi?'<div class="map-line">'+mapButton(a.navi)+'</div>':'')+'<small>'+missionCount(a.qs.length)+' relacionadas</small><div class="map-line">'+[...new Set(a.qs.flatMap(q=>q.maps))].map(mapButton).join('')+'</div></div></details>').join('')+'</div>':'<div class="empty"><h3>Nenhum acesso encontrado</h3><p>Tente o nome do mapa, missão ou monstro.</p><button class="secondary" data-action="clear-access-search">Limpar busca</button></div>');
}
function accessPage(){
  const unknown=db.quests.filter(q=>q.access.type==='unknown'||q.access.type==='normal').length;
  return '<div class="heading"><div><h1 class="access-title">Acessos</h1></div></div>'+
    '<div class="field search access-search"><label class="visually-hidden" for="access-search">Buscar mapa, missão ou monstro</label><input type="search" id="access-search" placeholder="Buscar mapa, missão ou monstro" autocomplete="off" value="'+esc(accessQuery)+'"><button class="search-clear" data-action="clear-access-search" aria-label="Limpar busca de acessos" '+(!accessQuery?'hidden':'')+'>×</button></div>'+
    '<details class="disclosure-section access-notice"><summary>Acessos a confirmar <small>'+unknown+' fichas</small></summary><div class="access-content"><p>A ausência de requisito na fonte não significa entrada livre. Verifique a ficha da missão e confirme no servidor.</p><button class="secondary" data-action="access-unknown">Ver fichas a confirmar</button></div></details>'+
    '<div id="access-results">'+accessResults()+'</div>'+
    '<details class="disclosure-section access-notice"><summary>Referência oficial</summary><div class="access-content"><p>A atualização oficial de fevereiro de 2026 documenta entradas facilitadas em cinco áreas: '+externalLink(db.sources.official,'ler patch oficial')+'.</p></div></details>';
}
function updateAccessSearch(){
  accessOpen='';
  $('#access-results').innerHTML=accessResults();
  const clear=$('.access-search [data-action="clear-access-search"]');if(clear)clear.hidden=!accessQuery;
}
function settings() {
  const panel=(key,title)=>'<details name="settings-sections" class="settings-panel disclosure-section panel" data-settings="'+key+'" '+(settingsOpen===key?'open':'')+'><summary>'+title+'</summary><div class="settings-content">';
  return '<div class="heading"><div><h1>Configurações</h1><p>Gerencie personagens, backups e atualizações.</p></div></div><div class="settings-grid">'+
    panel('profiles','Personagens')+'<label>Personagem ativo<select id="settings-profile">'+listOfProfiles()+'</select></label><label>Nível base<input id="settings-level" type="number" inputmode="numeric" min="1" max="300" value="'+profile().level+'"></label><button data-action="new-profile" class="primary">Criar outro personagem</button><button data-action="rename-profile" class="secondary">Renomear personagem</button><button data-action="reset-progress" class="secondary danger">Reiniciar objetivos (manter missões)</button>'+clearRouteButton()+'<button data-action="delete-profile" class="secondary danger" '+(Object.keys(state.profiles).length<2?'disabled':'')+'>Excluir personagem ativo</button></div></details>'+
    panel('interface','Interface')+disclosureControls()+'</div></details>'+
    panel('updates','Atualizações')+'<p><strong>Catálogo v'+esc(db.version)+'</strong> · '+esc(db.updated)+'</p><p>'+db.quests.length+' missões cadastradas. '+(window.EdenHost?'O APK atualiza a interface e os dados do GitHub, sem reinstalar.':'Atualize a página para obter o catálogo mais recente hospedado neste endereço.')+'</p><button class="primary" data-action="sync" '+(syncing?'disabled':'')+'>'+(syncing?'Verificando…':'Verificar atualização')+'</button><p id="sync-status" role="status"></p>'+externalLink('https://github.com/pabloerlis/Ragnarok-Eden','Repositório do projeto')+'</div></details>'+
    panel('backup','Backup do progresso')+'<p>Seu progresso fica neste dispositivo por personagem, separado do catálogo. Copie o backup antes de desinstalar ou limpar os dados do aplicativo.</p><button data-action="copy-backup">Copiar backup JSON</button><button data-action="import-backup">Importar backup JSON</button></div></details>'+
    panel('sources','Fontes e cobertura')+'<p>Guia independente, com XP de referência. A indicação “mapa citado em fonte” não garante que o acesso ou os objetivos sejam iguais no Nidhogg. Confira o jogo em caso de divergência.</p>'+
    '<p>'+esc(db.note)+'</p><div class="settings-sources">'+Object.keys(db.sources).filter(s=>s==='eden'||s==='route'||/gnjoyamericas\.com\//i.test(db.sources[s])).map(s=>externalLink(db.sources[s],sourceLabel(s))).filter(Boolean).join('')+'</div></div></details></div>';
}
function refreshSide() {
  if(!db)return;
  const select=$('#profile'), html=listOfProfiles();
  if(select.innerHTML!==html)select.innerHTML=html;
  select.value=state.active;
  $('#character-level').value=profile().level;
  const count=db.quests.filter(q=>entry(q).selected).length;
  $('#plan-count').textContent=count;
  const mobileCount=$('#mobile-plan-count');mobileCount.textContent=count;mobileCount.hidden=!count;
  $('#side-version').textContent='Catálogo v'+db.version+' · '+db.quests.length+' missões';
  $('#side-boards').innerHTML=boards.map(b=>'<button data-board="'+esc(b)+'" aria-pressed="'+(state.prefs.board===b&&view==='catalog')+'" class="'+(state.prefs.board===b&&view==='catalog'?'active':'')+'">'+esc(boardName(b))+'<span class="board-count">'+(b==='Todas'?db.quests.length:db.quests.filter(q=>q.board===b).length)+'</span></button>').join('');
  $$('.sidebar-nav [data-view], .bottom-nav [data-view]').forEach(b=>{
    const active=b.dataset.view===view;
    b.classList.toggle('active',active);
    if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
  });
  $('#breadcrumb').textContent={catalog:'Quadro de missões · '+boardName(state.prefs.board),plan:'Minha rota',access:'Acessos',settings:'Configurações'}[view];
}
function focusKey(el) {
  if(!el||el===document.body)return null;
  if(el.id)return '#'+el.id;
  const d=el.dataset||{};
  if(d.id&&validId(d.id)&&d.action) return '[data-id="'+d.id+'"][data-action="'+d.action+'"]'+(d.index!=null?'[data-index="'+d.index+'"]':'');
  if(d.board)return (el.closest?.('.side-boards')?'.side-boards ':'.chips ')+'[data-board="'+d.board+'"]';
  if(d.filter)return '[data-action="route-filter"][data-filter="'+d.filter+'"]';
  if(d.action==='route-mode')return '[data-action="route-mode"][data-key="'+d.key+'"]';
  return null;
}
function render() {
  if(!db)return;
  const focus=focusKey(document.activeElement);
  const previousBulk=$('.bulk-disclosure'),previousDisplay=$('.display-options'), previousProfile=$('.profile-mobile');
  const applied=$('.applied-filters'),journeyConfig=$('.journey-config');if(typeof applied?.open==='boolean')appliedOpen=applied.open;if(typeof journeyConfig?.open==='boolean')journeyControlsOpen=journeyConfig.open;
  const summary=$('.route-summary'),more=$('.route-more');if(typeof summary?.open==='boolean')routeSummaryOpen=summary.open;if(typeof more?.open==='boolean')routeMoreOpen=more.open;
  if(typeof previousProfile?.open==='boolean')profileOpen=previousProfile.open;
  if(typeof previousBulk?.open==='boolean')bulkOpen=previousBulk.open;
  if(typeof previousDisplay?.open==='boolean')displayOpen=previousDisplay.open;
  if(view==='settings'&&$('.settings-panel[open]')?.dataset?.settings)settingsOpen=$('.settings-panel[open]').dataset.settings;
  refreshSide();
  $('#page').innerHTML=({catalog,plan:route,access:accessPage,settings})[view]();
  if(focus) $(focus)?.focus?.({preventScroll:true});
  if(view==='catalog'){const chip=$('.filters .chip.active'),parent=chip?.parentElement;if(parent&&parent.scrollWidth>parent.clientWidth)parent.scrollLeft=Math.max(0,chip.offsetLeft-parent.offsetLeft-(parent.clientWidth-chip.offsetWidth)/2);}
}
function renderResults(resetLimit=true) {
  if(view!=='catalog')return;
  if(resetLimit){visibleLimit=48;for(const key of pages.keys())if(key.startsWith('board:'))pages.delete(key);}
  const qs=filtered();
  $('#result-count').textContent=missionCount(qs.length);
  $('#search-level-notice').innerHTML=searchLevelNotice(qs);
  const panel=$('#accept-panel');if(panel)panel.innerHTML=acceptPanel();
  if(resetLimit)maybeRevealMatchingBoard(qs);
  const focus=focusKey(document.activeElement);
  $('#results').innerHTML=boardAccordion(qs);
  if(focus)$(focus)?.focus?.({preventScroll:true});
  const bulkCount=$('.bulk-disclosure .disclosure-count');if(bulkCount)bulkCount.textContent=bulkCandidates('filtered').length+' elegíveis';
  $('#advanced-count').textContent=activeAdvanced(getPrefs());updateFilterUI(qs);
  const clear=$('[data-action="clear-search"]');if(clear)clear.hidden=!getPrefs().query;
}
function switchView(v) {
  if(!['catalog','plan','access','settings'].includes(v)||!db)return;
  const changed=v!==view;
  view=v;render();window.scrollTo(0,0);
  if(changed) $('#page').focus?.({preventScroll:true});
}
function syncingUI() {
  $('#sync').disabled=syncing;
  $('#sync-label').textContent=syncing?'Verificando…':'Atualizar';
  $$('[data-action="sync"]').forEach(b=>{b.disabled=syncing;if(view==='settings')b.textContent=syncing?'Verificando…':'Verificar atualização';});
}
function sync() {
  if(syncing)return;
  if(window.EdenHost){
    syncing=true;syncingUI();
    const s=$('#sync-status');if(s)s.textContent='Verificando atualização no GitHub…';
    toast('Verificando atualização…');
    try {window.EdenHost.sync();} catch {window.edenSyncResult('Falha ao iniciar atualização.');}
  }else location.reload();
}
window.edenSyncResult=function(msg) {
  syncing=false;syncingUI();
  const s=$('#sync-status');if(s)s.textContent=msg;
  toast(msg);
};
async function copy(text,notice) {
  const done=notice||(text.length<=100?'Copiado: '+text:'Conteúdo copiado.');
  try {
    if(window.EdenHost) {
      if(text.length>250000) throw Error('Limite do clipboard do APK');
      window.EdenHost.copy(text);toast(done);return;
    }
    if(navigator.clipboard) {await navigator.clipboard.writeText(text);toast(done);return;}
    throw Error('clipboard');
  } catch {
    const a=document.createElement('textarea');a.className='clipboard-temp';a.value=text;document.body.append(a);
    a.select();let ok=false;try{ok=document.execCommand('copy');}catch{}a.remove();
    toast(ok?done:'Não foi possível copiar neste dispositivo.');
  }
}
function setProfile(k) {
  if(hasOwn(state.profiles,k)) {
    state.active=k;pages.clear();openDetails.clear();openMissions.clear();openBoards.clear();openSteps.clear();persist();render();
  }
}
function changeLevel(value) {
  const n=Number(value);
  if(!Number.isInteger(n)||n<1||n>300){toast('Informe um nível inteiro entre 1 e 300.');render();return;}
  profile().level=n;pages.clear();persist();render();
}
function resetFilters() {
  const old=getPrefs();state.prefs={...fresh().prefs,boardLimit:old.boardLimit,missionLimit:old.missionLimit,pageSize:old.pageSize,boardSorts:old.boardSorts,journeyMode:old.journeyMode,startMap:old.startMap,preferredElement:old.preferredElement};pages.clear();openBoards.clear();openMissions.clear();openFacets.clear();appliedOpen=false;for(const k of Object.keys(facetSearches))delete facetSearches[k];visibleLimit=48;advancedOpen=false;persist();render();
}
function newProfile() {
  const d=$('#profile-dialog');
  if(Object.keys(state.profiles).length>=100){toast('Limite de 100 personagens atingido.');return;}
  $('#profile-name').value='';$('#profile-level').value=profile().level;
  if(!d.open)d.showModal();
}
function advance(q) {
  const s=status(q);
  if(s==='working'&&q.objectives.length-entry(q).checks.length>1&&!confirm('Marcar todos os objetivos desta missão como concluídos?'))return;
  setEntry(q,e=>{
    if(s==='available')e.selected=true;
    else if(s==='working')e.checks=q.objectives.map((_,i)=>i);
    else if(s==='ready')e.delivered=true;
    else e.delivered=false;
  });
}
function requestClearRoute() {
  const records=Object.values(profile().progress);
  if(!records.length)return;
  const count=records.filter(e=>e.selected).length, dialog=$('#clear-route-dialog');
  clearRouteProfile=state.active;
  $('#clear-route-summary').textContent='Personagem: '+profile().name+' · '+count+' '+(count===1?'missão na rota':'missões na rota')+'.';
  if(!dialog.open)dialog.showModal();
}
function clearRoute() {
  const active=profile(), previous=active.progress;
  if(!Object.keys(previous).length)return false;
  active.progress=Object.create(null);
  // If storage fails, retain the original progress instead of showing a false reset.
  if(!persist()){active.progress=previous;render();return false;}
  planFilter='all';routeMode='checklist';pages.clear();openMissions.clear();openSteps.clear();openDetails.clear();
  render();window.scrollTo(0,0);
  toast('Rota limpa. Adicione novas missões para começar de novo.');
  return true;
}
function resetProgress() {
  if(!confirm('Reiniciar os objetivos e as entregas do personagem ativo? As missões continuarão na rota.'))return;
  for(const e of Object.values(profile().progress)){e.checks=[];e.delivered=false;}
  persist();render();toast('Ciclo reiniciado.');
}
function deleteProfile() {
  if(Object.keys(state.profiles).length<2)return;
  if(!confirm('Excluir "'+profile().name+'" e todo o seu progresso local? Esta ação não pode ser desfeita sem backup.'))return;
  delete state.profiles[state.active];state.active=Object.keys(state.profiles)[0];persist();render();toast('Personagem excluído.');
}
document.addEventListener('click',ev=>{
  const b=ev.target.closest?.('button');if(!b)return;
  if(b.dataset.view){switchView(b.dataset.view);return;}
  if(b.dataset.board){
    openBoard(b.dataset.board);if(b.dataset.board!=='Todas')revealBoardContents('board-toggle-'+missionBoards.indexOf(b.dataset.board));return;
  }
  const a=b.dataset.action,id=b.dataset.id,q=db?.quests.find(q=>q.id===id);
  switch(a){
    case 'board-toggle':if(missionBoards.includes(b.dataset.key)){toggleItem(openBoards,b.dataset.key,getPrefs().boardLimit);renderResults(false);revealBoardContents(b.id);}break;
    case 'mission-toggle':if(q){toggleItem(openMissions,q.id,getPrefs().missionLimit);render();keepHeaderInView(b.id);}break;
    case 'step-toggle':toggleItem(openSteps,b.dataset.key,getPrefs().missionLimit);render();keepHeaderInView(b.id);break;
    case 'accept-board':if(missionBoards.includes(b.dataset.key))requestAcceptBulk('board',b.dataset.key);break;
    case 'accept-board-filtered':if(missionBoards.includes(b.dataset.key))requestAcceptBulk('filtered',b.dataset.key);break;
    case 'remove-filter':removeFacet(b.dataset.key,b.dataset.value);break;
    case 'clear-facet':if(F.keys.includes(b.dataset.key)){getPrefs().facets[b.dataset.key]=[];persist();renderResults();}break;
    case 'show-filter-results':{const d=$('.filter-advanced');if(d)d.open=false;advancedOpen=false;$('#result-count')?.scrollIntoView?.({block:'start'});break;}
    case 'copy':copy(b.dataset.value);break;
    case 'clear-filters':resetFilters();break;
    case 'clear-search':getPrefs().query='';$('#search').value='';persist();renderResults();$('#search').focus?.();break;
    case 'global-search':openBoard('Todas',{keepQuery:true});$('#search').focus?.({preventScroll:true});break;
    case 'page-prev':case 'page-next':{
      const key=b.dataset.key,delta=a==='page-next'?1:-1;
      if(!key?.startsWith('board:')&&!key?.startsWith('route:')&&key!=='journey')break;
      pages.set(key,Math.max(0,(pages.get(key)||0)+delta));render();
      const anchor=key==='journey'?$('#journey-title'):key.startsWith('board:')?$('#board-toggle-'+missionBoards.indexOf(key.slice(6))):$('#route-lane-'+key.slice(6));
      anchor?.scrollIntoView?.({block:'start'});anchor?.focus?.({preventScroll:true});break;
    }
    case 'show-more':visibleLimit+=48;renderResults(false);break;
    case 'route-mode':if(['checklist','journey'].includes(b.dataset.key)){routeMode=b.dataset.key;render();window.scrollTo(0,0);}break;
    case 'route-filter':planFilter=b.dataset.filter;render();break;
    case 'detail':{
      if(!q)break;
      if(openDetails.has(id))openDetails.delete(id);else openDetails.add(id);
      const d=b.closest('.quest').querySelector('.details');d.hidden=!openDetails.has(id);
      b.textContent=d.hidden?'Detalhes':'Fechar detalhes';b.setAttribute('aria-expanded',String(!d.hidden));break;
    }
    case 'accept-bulk':requestAcceptBulk(b.dataset.scope);break;
    case 'advance':if(q)advance(q);break;
    case 'remove':if(q&&confirm('Remover esta missão e seus objetivos da sua rota?')){delete profile().progress[q.id];persist();render();toast('Missão removida da rota.');}break;
    case 'new-profile':newProfile();break;
    case 'close-dialog':$('#profile-dialog').close();break;
    case 'sync':sync();break;
    case 'clear-route':requestClearRoute();break;
    case 'cancel-clear-route':$('#clear-route-dialog').close();clearRouteProfile=null;break;
    case 'confirm-clear-route':{
      const d=$('#clear-route-dialog'), allowed=d.open&&clearRouteProfile===state.active;
      if(d.open)d.close();clearRouteProfile=null;
      if(allowed)clearRoute();
      break;
    }
    case 'reset-progress':resetProgress();break;
    case 'delete-profile':deleteProfile();break;
    case 'rename-profile':{
      const n=prompt('Nome do personagem',profile().name);
      if(n?.trim()){profile().name=n.trim().slice(0,40);persist();render();}
      break;
    }
    case 'journey-checklist':routeMode='checklist';render();$('#route-checklist')?.scrollIntoView?.({block:'start'});break;
    case 'journey-open':{
      if(!q)break;
      if(planFilter!=='all'&&planFilter!==status(q))planFilter='all';
      routeMode='checklist';const lane=status(q), members=db.quests.filter(x=>entry(x).selected&&status(x)===lane);pages.set('route:'+lane,Math.floor(Math.max(0,members.findIndex(x=>x.id===q.id))/(pageSize()||Math.max(1,members.length))));
      expandItem(openMissions,q.id,getPrefs().missionLimit);render();
      const target=$('[data-quest="'+q.id+'"]');
      if(target){target.scrollIntoView?.({block:'start'});target.querySelector?.('[data-action="advance"]')?.focus?.({preventScroll:true});}
      break;
    }
    case 'copy-route':{
      const working=db.quests.filter(q=>status(q)==='working'), journey=makeJourney(working);
      const maps=journey?journey.steps.flatMap(s=>s.maps):[...new Set(working.flatMap(q=>q.maps))];
      if(!maps.length)toast('Nenhum mapa pendente.');else copy(maps.map(m=>'/navi '+m).join('\n'),maps.length+' comando(s) /navi copiados na ordem sugerida.');
      break;
    }
    case 'copy-backup':copy(JSON.stringify(state),'Backup JSON copiado. Guarde-o em um local seguro.');break;
    case 'import-backup':$('#backup-text').value='';$('#backup-error').hidden=true;$('#backup-dialog').showModal();break;
    case 'close-backup':$('#backup-dialog').close();break;
    case 'clear-access-search':accessQuery='';$('#access-search').value='';updateAccessSearch();$('#access-search').focus?.();break;
    case 'access-unknown':state.prefs={...fresh().prefs,boardLimit:getPrefs().boardLimit,missionLimit:getPrefs().missionLimit,pageSize:getPrefs().pageSize,boardSorts:getPrefs().boardSorts,board:'Todas',facets:{...F.empty(),access:['unconfirmed']}};visibleLimit=48;persist();switchView('catalog');break;
  }
});
document.addEventListener('change',ev=>{
  const t=ev.target,id=t.id,p=getPrefs();
  if(t.dataset.action==='board-sort'){
    const b=t.dataset.key, order=t.value;
    if(missionBoards.includes(b)&&boardSortValues.has(order)){
      if(order==='general')delete p.boardSorts[b];else p.boardSorts[b]=order;
      pages.delete('board:'+b);persist();renderResults(false);
    }
    return;
  }
  if(t.dataset.action==='facet-check'){applyFacet(t.dataset.facetKey,t.value,t.checked);return;}
  if(t.dataset.action==='objective'){
    const q=db?.quests.find(q=>q.id===t.dataset.id),i=Number(t.dataset.index);
    if(q&&Number.isInteger(i)&&i>=0&&i<q.objectives.length)setEntry(q,e=>{
      e.selected=true;e.delivered=false;e.checks=t.checked?[...new Set([...e.checks,i])]:e.checks.filter(x=>x!==i);
    });return;
  }
  if(['profile','mobile-profile','settings-profile'].includes(id))setProfile(t.value);
  else if(['character-level','mobile-level','settings-level'].includes(id))changeLevel(t.value);
  else if(id==='page-size'){p.pageSize=[0,6,12,24].includes(Number(t.value))?Number(t.value):12;pages.clear();persist();render();}
  else if(id==='board-limit'||id==='mission-limit')setDisclosureLimit(id==='board-limit'?'boardLimit':'missionLimit',t.value);
  else if(id==='board-filter')openBoard(t.value,{keepQuery:true});
  else if(id==='search')persist();
  else if(id==='exact'){if(t.value!=='multi'){p.facets.levels=[];p.exact=t.value==='eligible'?'':t.value;p.eligible=t.value==='eligible';}persist();renderResults();}
  else if(id==='near-hops'){p.facets.hops=Math.max(0,Math.min(15,Number(t.value)||0));persist();renderResults();}
  else if(id==='min-base'||id==='min-job'){const raw=t.value.trim();p.facets[id==='min-base'?'minBase':'minJob']=/^\d{1,12}$/.test(raw)?String(Number(raw)):'';t.value=p.facets[id==='min-base'?'minBase':'minJob'];persist();renderResults();}
  else if(['journey-mode','journey-start','journey-element'].includes(id)){
    const key={'journey-mode':'journeyMode','journey-start':'startMap','journey-element':'preferredElement'}[id];
    p[key]=t.value;pages.delete('journey');openSteps.clear();persist();render();
  }
  else if(id==='sort'){if(t.value==='proximity'&&!p.facets.nearMap){toast('Escolha um mapa de referência para ordenar por proximidade.');t.value=p.sort;return;}p.sort=t.value;persist();renderResults();}
});
document.addEventListener('input',ev=>{const t=ev.target;if(t.id==='search'){getPrefs().query=t.value;renderResults();}else if(t.id==='access-search'){accessQuery=t.value;updateAccessSearch();}else if(t.dataset.facetSearch){const key=t.dataset.facetSearch;facetSearches[key]=t.value;const term=F.normalize(t.value);t.closest('.facet-picker')?.querySelectorAll('[data-choice-search]').forEach(node=>node.hidden=!node.dataset.choiceSearch.includes(term));}});
document.addEventListener('toggle',ev=>{if(ev.target.isConnected===false)return;if(ev.target.classList?.contains('facet-picker')){const key=ev.target.dataset.facet;if(ev.target.open)openFacets.add(key);else openFacets.delete(key);}else if(ev.target.classList?.contains('filter-advanced'))advancedOpen=ev.target.open;else if(ev.target.classList?.contains('display-options'))displayOpen=ev.target.open;else if(ev.target.classList?.contains('bulk-disclosure'))bulkOpen=ev.target.open;else if(ev.target.classList?.contains('profile-mobile'))profileOpen=ev.target.open;else if(ev.target.classList?.contains('applied-filters'))appliedOpen=ev.target.open;else if(ev.target.classList?.contains('journey-config'))journeyControlsOpen=ev.target.open;else if(ev.target.dataset?.accessKey){const key=ev.target.dataset.accessKey;if(ev.target.open){accessOpen=key;$$('.access-card[open]').filter(d=>d!==ev.target).forEach(d=>d.open=false);}else if(accessOpen===key)accessOpen='';}else if(ev.target.dataset?.settings){const key=ev.target.dataset.settings;if(ev.target.open){settingsOpen=key;$$('.settings-panel[open]').filter(d=>d!==ev.target).forEach(d=>d.open=false);}else if(settingsOpen===key)settingsOpen='';}},true);
$('#clear-route-dialog').addEventListener('cancel',()=>{clearRouteProfile=null;});
$('#new-profile').addEventListener('click',newProfile);
$('#sync').addEventListener('click',sync);
$('#profile-form').addEventListener('submit',ev=>{
  ev.preventDefault();
  const name=$('#profile-name').value.trim(),level=Number($('#profile-level').value);
  if(!name||!Number.isInteger(level)||level<1||level>300){toast('Informe nome e nível válido.');return;}
  const id='p'+Date.now().toString(36);
  state.profiles[id]={name,level,progress:{}};state.active=id;persist();
  $('#profile-dialog').close();render();toast('Personagem criado.');
});
$('#backup-form').addEventListener('submit',ev=>{
  ev.preventDefault();
  try {
    const data=$('#backup-text').value;
    if(data.length>8000000)throw Error('Arquivo muito grande');
    const next=cleanState(JSON.parse(data));
    if(!confirm('Substituir os personagens e progresso atuais pelo backup?'))return;
    state=next;pages.clear();state.prefs.facets=F.validForIndex(state.prefs.facets,facetIndex);if(state.prefs.sort==='proximity'&&!state.prefs.facets.nearMap)state.prefs.sort='level';openDetails.clear();openBoards.clear();openMissions.clear();openSteps.clear();reconcileProgress();persist();
    $('#backup-dialog').close();render();toast('Backup importado.');
  }catch {
    const error=$('#backup-error');error.textContent='Backup inválido. Confira se copiou o JSON completo.';error.hidden=false;
  }
});
fetch('quests.json',{cache:'no-cache'}).then(r=>{
  if(!r.ok)throw Error('HTTP '+r.status);return r.json();
}).then(d=>{
  if(d.schema!==1||!Array.isArray(d.quests)||!isRecord(d.sources)||!d.quests.every(q=>validId(q.id)&&Array.isArray(q.objectives)&&q.objectives.length&&Array.isArray(q.maps)&&isRecord(q.access)))throw Error('Dados inválidos');
  db=d;facetIndex=F.createIndex(db);state.prefs.facets=F.validForIndex(state.prefs.facets,facetIndex);if(state.prefs.sort==='proximity'&&!state.prefs.facets.nearMap)state.prefs.sort='level';const adjusted=reconcileProgress();maybeRevealMatchingBoard(filtered());render();
  if(restoreWarning)toast('Não foi possível ler o progresso anterior. Confira seu backup antes de adicionar missões.');
  else if(adjusted)toast('Alguns objetivos mudaram na atualização. Confira as missões da sua rota.');
}).catch(e=>{
  $('#page').innerHTML='<div class="empty"><h2>Não foi possível carregar as missões</h2><p>'+esc(e.message)+'</p><button data-action="sync" class="primary">Tentar novamente</button></div>';
});
