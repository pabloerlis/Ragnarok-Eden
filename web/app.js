'use strict';

const $ = s => document.querySelector(s);
const F = window.EdenFilters;
const $$ = s => Array.from(document.querySelectorAll(s));

const boards = ['Todas', '1–39', '40–69', '70–99', '100–110', '120–140', '130+', 'Especiais', 'Entrega', 'SJM', 'Diárias', 'Semanais'];
const boardSortOptions = [['general','Ordem geral'],['xp','Maior XP base'],['xp-asc','Menor XP base'],['job','Maior XP classe'],['job-asc','Menor XP classe'],['az','Nome A–Z'],['za','Nome Z–A'],['level','Menor nível'],['level-desc','Maior nível'],['map','Mapa A–Z'],['efficiency','XP por abate']];
const journeyModes=[['proximity','Menor deslocamento entre mapas'],['xpQuest','Maior XP base por missão'],['jobQuest','Maior XP classe por missão'],['xp','Maior XP base por mapa'],['job','Maior XP classe por mapa'],['board','Por placa'],['efficiency','Maior XP base por abate'],['element','Agrupar elementos'],['level','Menor nível'],['az','Nome A–Z'],['map','Mapa A–Z']];
const journeyModeValues=new Set(journeyModes.map(([v])=>v));
const boardSortValues = new Set(boardSortOptions.map(([value])=>value));
const boardLabels = { Todas:'Todas as missões', '130+':'130–190+', Especiais:'Caçadas especiais', Entrega:'Entrega de itens', SJM:'Sociedade de Monstros', 'Diárias':'Caçadas diárias de mapas', 'Semanais':'Missões semanais' };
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
const safeIds=(raw,limit=5000)=>Array.isArray(raw)?[...new Set(raw.filter(validId))].slice(0,limit):[];
const safeMaps=raw=>Array.isArray(raw)?[...new Set(raw.filter(m=>typeof m==='string'&&/^[a-zA-Z0-9_]{1,64}$/.test(m)))].slice(0,5000):[];
const safeName=v=>typeof v==='string'?v.trim().slice(0,40):'';
// Level modes are mutually exclusive; the range remains independent of all other facets.
function normalizeLevelMode(p){
  p.rangeMode=p.rangeMode===true||F.hasLevelRange(p.facets);
  if(p.rangeMode){p.exact='';p.eligible=false;p.facets.levels=[];}
  else if(p.facets.levels.length){p.exact='';p.eligible=false;}
  return p;
}
const cleanFilterSet=raw=>{
  const r=isRecord(raw)?raw:{};
  const f={board:boards.includes(r.board)?r.board:'Todas',exact:typeof r.exact==='string'&&/^(?:[1-9]\d{0,2})?$/.test(r.exact)?r.exact:'',eligible:r.eligible!==false,rangeMode:r.rangeMode===true,sort:['region','map','xp','job','level','proximity','efficiency'].includes(r.sort)?r.sort:'level',facets:F.sanitize(r.facets),query:typeof r.query==='string'?r.query.slice(0,160):'',favoritesOnly:r.favoritesOnly===true};
  if(f.facets.boards.length)f.board='Todas';
  normalizeLevelMode(f);
  if(f.sort==='proximity'&&!f.facets.nearMap)f.sort='level';
  return f;
};
const fresh = () => ({
  active:'default', profiles:{default:{name:'Meu personagem',level:100,progress:{}}},
  prefs:{board:'Todas',exact:'',eligible:true,rangeMode:false,sort:'level',boardSorts:{},query:'',facets:F.empty(),journeyMode:'proximity',startMap:'',preferredElement:'',boardLimit:1,missionLimit:1,pageSize:12,theme:'dark',density:'standard',listMode:'boards',missionPresentation:'sheets',favorites:[],favoritesOnly:false,presets:[],savedRoutes:[],guideConfirmed:false}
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
      if(id==='weekly-maze-purificacao'&&Number.isInteger(e.weeklyVariant)&&e.weeklyVariant>=20521&&e.weeklyVariant<=20524)progress[id].weeklyVariant=e.weeklyVariant;
      if (Array.isArray(e.objectiveKeys) && e.objectiveKeys.length <= 1000 && e.objectiveKeys.every(k=>typeof k==='string'&&k.length<=500)) progress[id].objectiveKeys=[...e.objectiveKeys];
    }
    profiles[key] = {name:p.name.trim().slice(0,40),level:p.level,progress};
    if(Array.isArray(p.unlocked))profiles[key].unlocked=safeMaps(p.unlocked);
    if(Array.isArray(p.episodeChecks))profiles[key].episodeChecks=safeIds(p.episodeChecks).filter(id=>id.startsWith('ep-'));
    if(isRecord(p.leaguePlans)){
      profiles[key].leaguePlans={};
      // Only the published quest IDs, no arbitrary keys from imported backups.
      const ids=[...Array.from({length:42},(_,i)=>1017+i*2),100101,100103,100105,100107,100109,100111,100113,100115];
      for(const id of ids){
        const k='liga-'+id,r=p.leaguePlans[k];if(!isRecord(r))continue;
        const n=[1049,1073].includes(id)?3:[1065,1069,1093].includes(id)?2:1;
        const checks=Array.isArray(r.checks)?[...new Set(r.checks.filter(i=>Number.isInteger(i)&&i>=0&&i<n))]:[];
        profiles[key].leaguePlans[k]={selected:r.selected===true,checks,delivered:r.delivered===true&&checks.length===n};
      }
    }
    if(isRecord(p.instancePlans)){
      profiles[key].instancePlans={};
      const modes={fazenda:[20659],sweety:[20642],jardim:[20620,20621],ortus:[20667,20668]};
      for(const [id,allowed] of Object.entries(modes)){
        const k='ep-17-2--daily--'+id,r=p.instancePlans[k];
        if(!isRecord(r))continue;
        profiles[key].instancePlans[k]={selected:r.selected===true,...(allowed.includes(r.bossId)?{bossId:r.bossId}:{})};
      }
    }
  }
  const prefs = fresh().prefs, old = isRecord(raw.prefs) ? raw.prefs : {};
  const compact=Number.isInteger(old.boardLimit)&&old.boardLimit>=0&&old.boardLimit<=boards.length-1&&Number.isInteger(old.missionLimit)&&old.missionLimit>=0&&old.missionLimit<=20;
  if (compact&&boards.includes(old.board)) prefs.board=old.board;
  if (compact&&typeof old.exact==='string' && /^(?:[1-9]\d{0,2})?$/.test(old.exact)) prefs.exact=old.exact;
  if (['region','map','xp','job','level','proximity','efficiency'].includes(old.sort)) prefs.sort=old.sort;
  if(isRecord(old.boardSorts))for(const b of boards.slice(1)){
    if(hasOwn(old.boardSorts,b)&&boardSortValues.has(old.boardSorts[b])&&old.boardSorts[b]!=='general')prefs.boardSorts[b]=old.boardSorts[b];
  }
  prefs.facets=F.sanitize(old.facets,old);
  if (compact&&typeof old.eligible==='boolean') prefs.eligible=old.eligible;
  if (compact){prefs.boardLimit=old.boardLimit;prefs.missionLimit=old.missionLimit;}
  if([0,6,12,24].includes(old.pageSize))prefs.pageSize=old.pageSize;
  if (journeyModeValues.has(old.journeyMode)) prefs.journeyMode=old.journeyMode;
  if (typeof old.startMap==='string' && /^[a-zA-Z0-9_]{0,64}$/.test(old.startMap)) prefs.startMap=old.startMap;
  if (typeof old.preferredElement==='string' && old.preferredElement.length<=40) prefs.preferredElement=old.preferredElement;
  if(['dark','light','auto'].includes(old.theme))prefs.theme=old.theme;
  if(['standard','compact','comfortable'].includes(old.density))prefs.density=old.density;
  if(['boards','list'].includes(old.listMode))prefs.listMode=old.listMode;
  if(['sheets','inline'].includes(old.missionPresentation))prefs.missionPresentation=old.missionPresentation;
  prefs.favorites=safeIds(old.favorites);
  prefs.favoritesOnly=old.favoritesOnly===true;
  prefs.guideConfirmed=old.guideConfirmed===true;
  if(Array.isArray(old.presets))prefs.presets=old.presets.filter(x=>isRecord(x)&&safeName(x.name)).slice(0,30).map(x=>({name:safeName(x.name),filters:cleanFilterSet(x.filters)}));
  if(Array.isArray(old.savedRoutes))prefs.savedRoutes=old.savedRoutes.filter(x=>isRecord(x)&&safeName(x.name)).slice(0,30).map(x=>({name:safeName(x.name),ids:safeIds(x.ids)}));
  if(prefs.facets.boards.length)prefs.board='Todas';
  prefs.rangeMode=old.rangeMode===true;normalizeLevelMode(prefs);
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
let sheetStack=[],sheetRootScroll=0,sheetRootFocus='',sheetRootView='',sheetHistoryPending=false,sheetCloseTimer=0;
const sheetSession=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
let bulkOpen=false, displayOpen=false, profileOpen=false, settingsOpen='', appliedOpen=false;
let routeQuery='', routeMode='checklist', routeSummaryOpen=false,routeMoreOpen=false,journeyControlsOpen=false;
const pages=new Map();
let savedFiltersOpen=false,toolsOpen=false,selectionMode=false,selectedIds=new Set(),guideKey='',guideSettingsOpen=false;
const undoByProfile=new Map(),undoInstancesByProfile=new Map();
let fuzzySearch=false,accessMapQuery='',accessMapManagerOpen=false;
const optimizer={minimum:1,target:0,metric:'base',order:'efficiency',element:'',startMap:'',onlyConfirmed:false};
const accessSet=()=>new Set(profile().unlocked||[]);
const routeAPI=()=>window.EdenRoute;
const favorite=q=>getPrefs().favorites?.includes(q.id);
const selectedInRoute=()=>db.quests.filter(q=>entry(q).selected);
// Route lookup is a display-only projection of the character's accepted quests.
// Match partial words, ignore accents, and combine terms across quest/target/map fields.
const collectionTargetNames=q=>(q.collectionSources||[]).map(c=>db?.campaignMonsterProfiles?.[c.mobId]?.name).filter(Boolean);
function routeSearchMatch(q,query=routeQuery){
  const terms=norm(query).trim().split(/\s+/).filter(Boolean);
  if(!terms.length)return true;
  const mapTerms=(q.maps||[]).flatMap(m=>{
    const bio=/^lhz_dun0([1-4])$/.exec(m);
    return [m,db.mapLabels?.[m],...(bio?['BioLab '+bio[1],'Bio '+bio[1]]:[])];
  });
  const hay=norm([q.name,q.group,q.npc,q.board,...mapTerms,...(Array.isArray(q.aliases)?q.aliases:[]),
    ...displayObjectives(q).flatMap(o=>[o.target,...(Array.isArray(o.aliases)?o.aliases:[])]),...F.boardMapCandidates(q,db).map(o=>o.target),...collectionTargetNames(q)].join(' '));
  return terms.every(t=>hay.includes(t));
}
const searchedRoute=()=>selectedInRoute().filter(q=>routeSearchMatch(q));
const routeInstanceKeys=()=>[...(typeof episodeInstanceSelections==='function'?episodeInstanceSelections():[]),...(typeof leagueSelectedKeys==='function'?leagueSelectedKeys():[])];
const routeInstanceMatches=()=> (typeof episodeInstanceRouteRows==='function'?episodeInstanceRouteRows().length:0)+(typeof leagueRouteRows==='function'?leagueRouteRows().length:0);
function routeSearchCount(total=selectedInRoute().length+routeInstanceKeys().length,count=searchedRoute().length+routeInstanceMatches()){
  return routeQuery.trim()?count+' de '+total+' '+(total===1?'missão':'missões')+' na rota':'';
}
function routeSearchField(total){
  return '<div class="route-search-panel"><div class="field search"><label class="visually-hidden" for="route-search">Buscar nas missões da rota</label><input id="route-search" type="search" placeholder="Buscar monstro, missão ou mapa" value="'+esc(routeQuery)+'" autocomplete="off" maxlength="160" aria-controls="route-results" aria-describedby="route-search-count"><button type="button" class="search-clear" data-action="clear-route-search" aria-label="Limpar busca da rota" '+(!routeQuery?'hidden':'')+'>×</button></div><p id="route-search-count" role="status" aria-live="polite" '+(!routeQuery.trim()?'hidden':'')+'>'+esc(routeSearchCount(total))+'</p></div>';
}
function updateRouteSearch(value){
  if(view!=='plan')return;
  routeQuery=String(value??'').slice(0,160);
  pages.delete('journey');for(const key of pages.keys())if(key.startsWith('route:'))pages.delete(key);
  guideKey='';
  const results=$('#route-results');if(!results)return;
  // Keep the input itself mounted so typing, caret, keyboard and composition are uninterrupted.
  const focusedSummary=$('.route-summary'),more=$('.route-more'),guide=$('.guide-settings'),display=$('.display-options');
  if(typeof focusedSummary?.open==='boolean')routeSummaryOpen=focusedSummary.open;
  if(typeof more?.open==='boolean')routeMoreOpen=more.open;
  if(typeof guide?.open==='boolean')guideSettingsOpen=guide.open;
  if(typeof display?.open==='boolean')displayOpen=display.open;
  const matches=searchedRoute(),count=$('#route-search-count'),clear=$('[data-action="clear-route-search"]');
  if(count){count.textContent=routeSearchCount(selectedInRoute().length+routeInstanceKeys().length,matches.length+routeInstanceMatches());count.hidden=!routeQuery.trim();}
  if(clear)clear.hidden=!routeQuery;
  results.innerHTML=routeResults(matches);
}
const clearSelection=()=>{selectionMode=false;selectedIds.clear();};
const setThemes=()=>{const root=document.documentElement;if(root?.dataset){const theme=getPrefs().theme;root.dataset.theme=theme==='auto'?(window.matchMedia?.('(prefers-color-scheme: light)').matches?'light':'dark'):theme;root.dataset.density=getPrefs().density;}};

window.matchMedia?.('(prefers-color-scheme: light)')?.addEventListener?.('change',()=>{if(getPrefs().theme==='auto')setThemes();});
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
// The fixed search dock and the selection bar must stack below the sticky
// topbar, whose height changes with the sync progress section. Measure it
// instead of hard-coding pixels; the unit-test sandbox has no layout engine,
// so every read is optional-chained and the whole routine is a safe no-op there.
function updateStickyMetrics(){
  const barBox=$('.topbar')?.getBoundingClientRect?.(),dockBox=$('.search-dock')?.getBoundingClientRect?.();
  const style=document.documentElement?.style;
  if(!style?.setProperty)return;
  if(barBox&&barBox.height>0)style.setProperty('--top-offset',barBox.height+'px');
  style.setProperty('--dock-h',dockBox&&dockBox.height>0?dockBox.height+'px':'0px');
}
const scheduleStickyMetrics=()=>{(window.requestAnimationFrame||(f=>f()))(updateStickyMetrics)};
window.addEventListener?.('resize',()=>scheduleStickyMetrics());
function revealBoardContents(id){
  const header=$('#'+id);
  if(!header||header.getAttribute('aria-expanded')!=='true'){keepHeaderInView(id);return;}
  // Opening a long board must expose the mission names, not just its bulk button.
  // Use window scroll explicitly rather than WebView-dependent scrollIntoView alignment.
  const r=header.getBoundingClientRect(), bar=$('.topbar')?.getBoundingClientRect();
  // Boards open below the fixed search dock as well, not just the topbar.
  const dockBottom=$('.search-dock')?.getBoundingClientRect?.()?.bottom;
  const dockInset=dockBottom&&dockBottom>(bar?.bottom??64)&&dockBottom<window.innerHeight?dockBottom-(bar?.bottom??64):0;
  const inset=Math.max(8,(bar?.bottom??64)+8+dockInset);
  const top=Math.max(0,window.scrollY+r.top-inset);
  // A board portrait and its navigation row can make the expanded header
  // taller on short screens. Reveal at least the whole first mission when
  // there is room, without scrolling past it or removing its board image.
  const first=header.parentElement?.querySelector('.quest-toggle')?.getBoundingClientRect();
  const nav=$('.bottom-nav')?.getBoundingClientRect();
  const visibleBottom=nav&&nav.height>0?Math.min(window.innerHeight,nav.top):window.innerHeight;
  let target=top;
  if(first&&Number.isFinite(visibleBottom)&&first.height<=visibleBottom-inset-4){
    const needed=window.scrollY+first.bottom-visibleBottom+4;
    const max=window.scrollY+first.top-inset;
    target=Math.max(top,Math.min(needed,max));
  }
  window.scrollTo(0,Math.max(0,target));
}
function setDisclosureLimit(key,value){const n=Number(value), max=key==='boardLimit'?boards.length-1:20;if(!Number.isInteger(n)||n<0||n>max)return;getPrefs()[key]=n;trimOpen(key==='boardLimit'?openBoards:openMissions,n);if(key==='missionLimit')trimOpen(openSteps,n);persist();render();}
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
    if(q.weeklyGuide&&!weeklyVariant(q,e)){
      if(e.weeklyVariant!==undefined||e.delivered||checks.length){delete e.weeklyVariant;e.delivered=false;checks.length=0;changed=true;}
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
  const local=$('#sheet-toast');if(local){local.textContent=msg;local.hidden=!sheetStack.length;}
  clearTimeout(timer);timer=setTimeout(()=>{t.hidden=true;if(local)local.hidden=true;},3400);
}
function entry(q) {
  return profile().progress[q.id] || {selected:false,checks:[],delivered:false,objectiveKeys:objectiveKeys(q)};
}
function weeklyGuide(q){return q.weeklyGuide?(db?.standaloneAccesses||[]).find(a=>a.id===q.weeklyGuide)?.weekly:null;}
function weeklyVariant(q,e){const w=weeklyGuide(q);return w?w.variants.find(v=>v.mobId===(e||entry(q)).weeklyVariant)||null:null;}
function weeklyNeedsChoice(q){return Boolean(q?.weeklyGuide&&!weeklyVariant(q));}
function displayObjectives(q){
  const v=weeklyVariant(q);
  return v?F.weeklyCandidates(q,db).filter(o=>o.weeklyBossId===v.mobId):q.objectives;
}
function displayRewards(q){const v=weeklyVariant(q);return q.weeklyGuide?(v?[v.reward]:[]):q.rewardItems||[];}
function chooseWeeklyVariant(q,id){
  const w=weeklyGuide(q),old=entry(q);
  if(!w||q.level>profile().level||old.delivered||old.checks.length||!w.variants.some(v=>v.mobId===id))return false;
  const had=hasOwn(profile().progress,q.id);
  profile().progress[q.id]={...old,selected:true,weeklyVariant:id,checks:[],delivered:false,objectiveKeys:objectiveKeys(q)};
  if(!persist()){if(had)profile().progress[q.id]=old;else delete profile().progress[q.id];render();return false;}
  render();return true;
}
function weeklyChoice(q){
  const w=weeklyGuide(q);if(!w)return '';
  const e=entry(q),v=weeklyVariant(q);
  return '<div class="map-section"><label><strong>Purificação recebida de Agnes</strong><select data-action="weekly-variant" data-id="'+esc(q.id)+'" aria-label="Purificação sorteada" '+(e.delivered||e.checks.length||q.level>profile().level?'disabled':'')+'><option value="" '+(!v?'selected':'')+' disabled>Selecione a missão sorteada</option>'+w.variants.map(x=>'<option value="'+x.mobId+'" '+(v?.mobId===x.mobId?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select></label><small>Selecione somente a missão recebida no jogo. Há uma recompensa por semana.</small></div>';
}
function status(q) {
  const e=entry(q);
  return e.delivered&&!weeklyNeedsChoice(q)?'delivered':e.selected&&!weeklyNeedsChoice(q)&&q.objectives.every((_,i)=>e.checks.includes(i))?'ready':e.selected?'working':'available';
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
  const eligible=db.quests.filter(q=>q.level<=profile().level).length;
  return '<div class="overview '+(context==='catalog'?'catalog-overview':'')+'"><div class="metric route-metric"><span class="metric-label">Entregues na minha rota</span><strong>'+done+' <span>/ '+selected.length+'</span></strong>'+
    '<div class="progress" role="progressbar" aria-label="Missões entregues" aria-valuemin="0" aria-valuemax="'+Math.max(selected.length,1)+'" aria-valuenow="'+done+'"><span style="width:'+(selected.length?100*done/selected.length:0)+'%"></span></div><small>'+ready+' pronta'+(ready===1?'':'s')+' para entregar</small></div>'+
    '<div class="metric"><span class="metric-label">XP base pendente</span><strong>'+number(xp)+'</strong><small>XP de referência</small></div>'+
    '<div class="metric"><span class="metric-label">Missões no nível</span><strong>'+number(eligible)+'</strong><small>Nível mínimo atingido</small></div></div>';
}
function typoMatch(term,word){
  if(!/^[a-z]{4,}$/.test(term)||Math.abs(term.length-word.length)>2)return false;
  const limit=term.length>=7?2:1;
  if(Math.abs(term.length-word.length)>limit)return false;
  let prev=Array.from({length:word.length+1},(_,i)=>i);
  for(let i=1;i<=term.length;i++){const row=[i];for(let j=1;j<=word.length;j++)row[j]=Math.min(prev[j]+1,row[j-1]+1,prev[j-1]+Number(term[i-1]!==word[j-1]));prev=row;}
  return prev[word.length]<=limit;
}
function selectedBoards(p=getPrefs()){return p.facets.boards.length?p.facets.boards:p.board==='Todas'?[]:[p.board];}
function inBoardScope(q,p=getPrefs()){const list=selectedBoards(p);return !list.length||list.includes(q.board);}
function filtered() {
  const p=getPrefs(), s=norm(p.query).trim();
  filterContext=F.prepare(p.facets,db,profile().level);
  // A text search is exploratory: bypass only the implicit current-level limit.
  // Explicit level selections and all other user-selected facets still apply.
  fuzzySearch=false;
  let qs=db.quests.filter(q=>
    (!p.favoritesOnly||favorite(q))&&inBoardScope(q,p)&&(p.exact===''||q.level===+p.exact)&&(!p.eligible||Boolean(s)||q.level<=profile().level)&&F.matches(q,filterContext,status));
  if(s) {
    const terms=s.split(/\s+/);
    const indexed=qs.map(q=>{
      const hay=norm([q.name,q.group,q.level,...q.maps,...q.maps.map(m=>db.mapLabels?.[m]),q.npc,q.npcCoord,q.access.title,q.access.navi,q.access.note,q.reviewNote,q.note,q.guideNote,q.repeat?.resetItem,
        ...(Array.isArray(q.aliases)?q.aliases:[]),...q.objectives.flatMap(o=>[o.target,o.note,...(Array.isArray(o.aliases)?o.aliases:[])]),...F.boardMapCandidates(q,db).map(o=>o.target),...F.weeklyCandidates(q,db).flatMap(o=>[o.target,'Purificar '+o.target]),...collectionTargetNames(q)].join(' '));
      return {q,hay};
    });
    qs=indexed.filter(({hay})=>terms.every(t=>hay.includes(t))).map(x=>x.q);
    if(!qs.length&&terms.some(t=>/^[a-z]{4,}$/.test(t))){
      qs=indexed.filter(({hay})=>{const words=hay.match(/[a-z]+/g)||[];return terms.every(t=>hay.includes(t)||words.some(w=>typoMatch(t,w)));}).map(x=>x.q);
      fuzzySearch=qs.length>0;
    }
  }
  const alpha=(a,b)=>a.name.localeCompare(b.name,'pt-BR');
  const byLevel=(a,b)=>a.level-b.level||alpha(a,b);
  if(p.sort==='proximity'&&p.facets.nearMap)qs.sort((a,b)=>F.distance(a,filterContext)-F.distance(b,filterContext)||byLevel(a,b));
  else if(p.sort==='xp') qs.sort((a,b)=>(b.xpBase??-1)-(a.xpBase??-1)||byLevel(a,b));
  else if(p.sort==='job') qs.sort((a,b)=>(b.xpJob??-1)-(a.xpJob??-1)||byLevel(a,b));
  else if(p.sort==='efficiency'&&routeAPI())qs.sort((a,b)=>(routeAPI().efficiency(b)?.ratio??-1)-(routeAPI().efficiency(a)?.ratio??-1)||byLevel(a,b));
  else if(p.sort==='level') qs.sort(byLevel);
  else if(p.sort==='map') qs.sort((a,b)=>(a.maps[0]||'').localeCompare(b.maps[0]||'')||byLevel(a,b));
  else qs.sort((a,b)=>boards.indexOf(a.board)-boards.indexOf(b.board)||a.level-b.level||a.group.localeCompare(b.group,'pt-BR')||alpha(a,b));
  return qs;
}

// Batch acceptance follows catalog minimum levels, not live server cooldowns.
function bulkCandidates(scope,board=null) {
  if(!db||!['board','level','filtered'].includes(scope))return [];
  const p=getPrefs();
  if(scope==='level'&&p.rangeMode&&!F.hasLevelRange(p.facets))return [];
  const exact=Number(p.exact||profile().level);
  const list=scope==='filtered'?filtered().filter(q=>!board||q.board===board):db.quests.filter(q=>
    scope==='level'?((!p.facets.boards.length||p.facets.boards.includes(q.board))&&(p.rangeMode?F.levelInRange(q.level,p.facets):p.facets.levels.length?p.facets.levels.includes(String(q.level)):q.level===exact)):(board?q.board===board:inBoardScope(q,p)));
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
  const globallyUnscoped=!board&&!selectedBoards(p).length&&(scope==='board'||(scope==='filtered'&&!p.query.trim()&&!p.exact&&!F.count(p.facets)&&!p.favoritesOnly));
  const matched=new Set(bulkCandidates('filtered',board).map(q=>q.id));
  const ignoresFilters=scope!=='filtered'&&candidates.some(q=>!matched.has(q.id));
  if((globallyUnscoped||ignoresFilters||(!board&&selectedBoards(p).length>1))&&candidates.length>1&&!confirm('Adicionar '+missionCount(candidates.length)+' à rota de '+profile().name+'? '+(!board&&selectedBoards(p).length>1?'Placas: '+selectedBoards(p).map(plaqueLabel).join(', ')+'. ':'')+(ignoresFilters?'Esta opção inclui missões fora dos filtros atuais. ':'')+'O registro é local, não no jogo.'))return 0;
  return acceptBulk(scope,board);
}
function acceptPanel() {
  const p=getPrefs(), board=bulkCandidates('board'), level=bulkCandidates('level'), results=bulkCandidates('filtered'), chosen=selectedBoards(p);
  const primary=activeAdvanced(p)||p.query||p.favoritesOnly?'filtered':p.exact?'level':'board';
  const button=(scope, label, items, extra='')=>'<button class="'+(primary===scope?'primary':'secondary')+'" data-action="accept-bulk" data-scope="'+scope+'" '+(!items.length?'disabled':'')+' '+extra+'>'+esc(label)+' · '+number(items.length)+'</button>';
  return '<div class="accept-summary"><div><h2>Aceitar missões</h2><p>Nv. '+profile().level+' · '+number(board.length)+' '+(board.length===1?'missão nova elegível':'missões novas elegíveis')+' '+(!chosen.length?'no catálogo':chosen.length===1?'nesta placa':'nas '+chosen.length+' placas selecionadas')+'.</p></div><button class="link-button" data-view="plan">Minha rota ›</button></div>'+
    '<div class="accept-actions">'+
    button('board',!chosen.length?'Aceitar catálogo elegível':chosen.length===1?'Aceitar todas da placa':'Aceitar todas das placas selecionadas',board,'title="Considera a placa inteira, sem aplicar filtros de busca"')+
    button('level',p.rangeMode?(F.hasLevelRange(p.facets)?'Aceitar faixa de níveis':'Defina a faixa de níveis'):p.facets.levels.length?'Aceitar níveis selecionados':'Aceitar nível '+(p.exact||profile().level)+(p.facets.boards.length?' nas selecionadas':' em todas'),level,'title="Aceita as missões do nível escolhido; respeita a seleção múltipla de placas, sem aplicar outros filtros"')+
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
// External reference by exact location; never infer an NPC from its name.
function verifiedNpcLink(ref,label) {
  if(!ref||!Number.isInteger(ref.id)||ref.id<=0||typeof ref.name!=='string'||typeof ref.url!=='string')return '';
  const valid=new RegExp('^https://ragnaplace\\.com/(?:pt|en|es)/ro/latam/npc/'+ref.id+'(?:/[a-z0-9-]+)?/?$');
  return valid.test(ref.url)?externalLink(ref.url,label||ref.name):'';
}
// Local reference portraits must match the exact database ID. A link alone
// is not a portrait. Assets are included only after provenance validation.
function visualAssetSrc(path){
  const packed=window.EdenPackedVisuals;
  const row=packed&&Object.prototype.hasOwnProperty.call(packed,path)?packed[path]:null;
  if(Array.isArray(row)&&Number.isInteger(row[0])&&typeof row[1]==='string')return 'data:image/'+(path.endsWith('.webp')?'webp':'png')+';base64,'+row[1];
  const uri=window.EdenPersonalOffline===true&&window.EdenOfflineAssets?.[path];
  const mime=path.endsWith('.webp')?'webp':'png';
  return typeof uri==='string'&&new RegExp('^data:image/'+mime+';base64,[A-Za-z0-9+/]+={0,2}$').test(uri)?uri:path;
}
function privateVisualThumbnail(kind,id,name){
  if(!Number.isInteger(id)||id<1)return '';
  const uri=window.EdenVisuals?.get(kind,id);
  if(uri)return '<img class="monster-thumbnail private-visual" src="'+esc(uri)+'" alt="'+esc(name||'')+'" width="56" height="56" loading="lazy" decoding="async">';
  return gitVisualThumbnail(kind,id,name);
}
function gitVisualThumbnail(kind,id,name){
  // Private map references use the exact map code, not a numeric monster ID.
  if(kind==='map'&&typeof id==='string'&&/^[a-z0-9_]{1,40}$/.test(id)){
    const uri=window.EdenVisuals?.get('map',id);
    if(uri)return '<img class="monster-thumbnail private-visual" src="'+esc(uri)+'" alt="'+esc(name||id)+'" width="56" height="56" loading="lazy" decoding="async">';
  }

  const maps=window.EdenMapSprites||{};
  const local=kind==='map'&&Object.prototype.hasOwnProperty.call(maps,id)&&maps[id]==='assets/maps/'+id+'.webp';
  const path=local?maps[id]:window.EdenGitVisuals?.get(kind,id);
  return path?'<img class="monster-thumbnail git-visual" src="'+esc(visualAssetSrc(path))+'" alt="'+esc(name||'')+'" width="56" height="56" loading="lazy" decoding="async">':'';
}
function referenceThumbnail(ref,kind) {
  if(!ref||!Number.isInteger(ref.id)||ref.id<=0||!['npcs','boards'].includes(kind))return '';
  const imported=privateVisualThumbnail('npc',ref.id,ref.name);
  if(imported)return imported;
  const img=ref.image;
  const direct='assets/'+kind+'/'+ref.id+'.png';
  const aliasId=img?.sharedSpriteFromNpc;
  const donor=kind==='npcs'&&Number.isInteger(aliasId)&&aliasId>0&&aliasId!==ref.id&&img.path!==direct
    ?Object.values(db?.npcReferences||{}).find(r=>r.id===aliasId):null;
  const aliasOk=donor&&img.path==='assets/npcs/'+aliasId+'.png'&&donor.image?.path===img.path
    &&img.spriteEvidence===donor.url&&img.source===donor.image.source&&img.permission===donor.image.permission;
  if(!img||(img.path!==direct&&!aliasOk)||typeof img.source!=='string'||!img.source.trim()||typeof img.permission!=='string'||!img.permission.trim())return '';
  return '<img class="monster-thumbnail reference-thumbnail" src="'+esc(visualAssetSrc(img.path))+'" alt="'+esc(ref.name)+'" width="56" height="56" loading="lazy" decoding="async">';
}
function npcReferenceLink(coord) {
  if(typeof coord!=='string')return '';
  const key=coord.trim().replace(/^(\S+)\s+(\d+)\s+(\d+)$/,'$1 $2/$3');
  const refs=db?.npcReferences;
  const ref=refs&&Object.prototype.hasOwnProperty.call(refs,key)?refs[key]:null;
  const link=verifiedNpcLink(ref);
  const thumbnail=link?referenceThumbnail(ref,'npcs'):'';
  return link?'<span class="monster-reference npc-reference'+(thumbnail?' has-thumbnail':'')+'">'+thumbnail+'<span>'+(thumbnail?'<strong>'+esc(ref.name)+'</strong>':'<strong>'+esc(ref.name)+'</strong> · Imagem pendente · '+externalLink(ref.url,'Ver ficha online'))+'</span></span>':'';
}
// Regional objects are keyed by their documented quest identity, not an
// invented numeric NPC ID. Pending objects never present a broken image.
function regionalObjectThumbnail(o){
  const ref=db?.regionalObjectReferences?.[o?.objectKey];
  if(!ref||ref.name!==o.name||!window.EdenVisuals?.sourceMatches?.('object:'+o.objectKey,ref.source))return '';
  const uri=window.EdenVisuals?.get('object',o.objectKey);
  return uri?'<img class="monster-thumbnail reference-thumbnail" src="'+esc(uri)+'" alt="'+esc(ref.name)+'" width="56" height="56" loading="lazy" decoding="async">':'';
}
function regionalObjectVisual(o){
  const thumbnail=regionalObjectThumbnail(o),ref=db?.regionalObjectReferences?.[o.objectKey],code=ref?.map;
  const position=o.coord||code;
  const location=position?'<div class="map-line">'+gitVisualThumbnail('map',code||position.split(' ')[0],db.mapLabels?.[code]||code)+'<span>Mapa de localização</span>'+mapButton(position.replace('/',' '))+'</div>':'';
  return '<div class="map-section regional-object"><div class="map-line">'+thumbnail+'<strong>'+esc(o.name)+'</strong></div>'+location+'<p class="muted">'+esc(o.note)+(thumbnail?'':' · Foto do objeto pendente')+'</p>'+(!thumbnail&&ref?.referenceScreenshot?externalLink(ref.referenceScreenshot,'Consultar captura de referência'):'')+'</div>';
}
function interactionPointValid(v){
  const r=v?.interactionPoint;
  return !!(v?.kind==='npc'&&v.id===undefined&&v.url===undefined&&v.image===undefined&&v.instanceSprite===undefined&&r&&
    ['CLEAR_NPC','HIDDEN_NPC'].includes(r.class)&&typeof r.evidence==='string'&&/^https:\/\/github\.com\/rathena\/rathena\/blob\/[0-9a-f]{40}\/npc\/re\/(?:instances|quests)\/[A-Za-z0-9_]+\.txt$/.test(r.evidence));
}
function interactionPointLabel(v){
  return interactionPointValid(v)?'Ponto de interação · sem sprite próprio':'';
}
// Access coordinates can also denote a portal or generic point. Only render an
// NPC when the exact coordinate is already registered, never by title similarity.
function accessVisualImage(v){
  if(!v||!Number.isInteger(v.id)||v.id<1||!['mob','item','npc'].includes(v.kind))return '';
  const direct=privateVisualThumbnail(v.kind,v.id,v.name);
  if(direct)return direct;
  if(v.image&&v.image.path==='assets/episode-visuals/'+v.kind+'-'+v.id+'.png')
    return '<img class="monster-thumbnail" src="'+esc(visualAssetSrc(v.image.path))+'" alt="'+esc(v.name)+'" width="56" height="56" loading="lazy" decoding="async">';
  if(v.kind==='npc'){
    const r=v.mobSprite;
    const file=r&&window.EdenMobSprites?.[r.name];
    if(!r||!Number.isInteger(r.id)||r.id<1||db?.monsterReferences?.[r.name]?.id!==r.id||db?.monsterProfiles?.[r.name]?.id!==r.id||typeof file!=='string'||!/^assets\/mobs\/[a-z0-9-]+\.png$/.test(file)||typeof r.evidence!=='string'||!new RegExp('^https://ragnaplace\\.com/(?:pt|en|es)/ro/latam/npc/'+v.id+'(?:/[a-z0-9-]+)?/?$').test(r.evidence))return '';
    return '<img class="monster-thumbnail" src="'+esc(visualAssetSrc(file))+'" alt="'+esc(v.name)+'" width="56" height="56" loading="lazy" decoding="async">';
  }
  if(v.kind==='mob')return (db?.monsterProfiles?.[v.name]?.id??db?.monsterReferences?.[v.name]?.id)===v.id?monsterThumbnail({action:'caçar',target:v.name}):'';
  const ref=db?.itemReferences?.[v.name];
  return ref?.id===v.id?monsterThumbnail({action:'coletar',target:v.name}):'';
}
function accessVisuals(a){
  const list=a.visuals||[];
  return list.length?'<div class="access-entities episode-visuals" aria-label="Entidades do acesso">'+list.map(v=>{
    const img=accessVisualImage(v),name=(v.count?number(v.count)+' × ':'')+v.name;
    return '<span class="episode-visual">'+img+'<span>'+esc(name)+'<small>'+esc(v.role)+(v.coord?' · '+esc(v.coord):'')+(!img?' · Imagem pendente':'')+'</small>'+(!img?externalLink(v.url,'Ver ficha online'):'')+'</span></span>';
  }).join('')+'</div>'+entityCombatCards(list):'';
}
// Shared campaign snapshots are generated from episodes.json. Keep every phase
// collapsed, and clearly separate the alternative route from mandatory history.
function accessRoutes(a){
  return [...(a?.routeIds||[]),...(a?.alternativeRoute?[a.alternativeRoute]:[])].map(id=>db?.accessRoutes?.[id]).filter(Boolean);
}
function accessRouteSteps(a){
  return accessRoutes(a).flatMap(r=>r.phases.flatMap(p=>p.steps));
}
// Instanced or scripted NPC appearances may be known even when a LATAM
// navigation ID is not indexed. Never treat the donor as the target NPC.
function instanceSpriteDonor(v){
  const r=v?.instanceSprite;
  if(v?.kind!=='npc'||v.id!==undefined||v.url!==undefined||v.image!==undefined||!r||
    !Number.isInteger(r.donorNpc)||r.donorNpc<1||!Number.isInteger(r.classId)||r.classId<1||
    typeof r.class!=='string'||!/^JT_[A-Z0-9_]+$/.test(r.class)||typeof r.map!=='string'||typeof r.scriptEvidence!=='string')return null;
  const instance=/^\d+@[a-z0-9_]+$/.test(r.map)&&/^https:\/\/github\.com\/rathena\/rathena\/blob\/[0-9a-f]{40}\/npc\/re\/instances\/[A-Za-z0-9]+\.txt$/.test(r.scriptEvidence);
  const scripted=/^[a-z0-9_]+$/.test(r.map)&&/^https:\/\/github\.com\/rathena\/rathena\/blob\/[0-9a-f]{40}\/npc\/re\/quests\/quests_[0-9_]+\.txt$/.test(r.scriptEvidence);
  if(!instance&&!scripted)return null;
  const source='https://render.ragnaplace.com/c/gateway-laro_job-'+r.classId+'_action-0_enableShadow-false.png';
  return Object.values(db?.npcReferences||{}).find(n=>n.id===r.donorNpc&&n.url===r.classEvidence&&n.image?.path==='assets/npcs/'+n.id+'.png'&&n.image?.source===source)||null;
}
function instanceSpriteThumbnail(v){
  const donor=instanceSpriteDonor(v);
  return donor?referenceThumbnail({...donor,name:v.name},'npcs'):'';
}
function accessRouteImage(v){
  if(v.instanceSprite)return instanceSpriteThumbnail(v);
  if(!v.id)return '';
  const imported=privateVisualThumbnail(v.kind,v.id,v.name);
  if(imported)return imported;
  if(v.image&&v.image.path==='assets/episode-visuals/'+v.kind+'-'+v.id+'.png')
    return '<img class="monster-thumbnail" src="'+esc(visualAssetSrc(v.image.path))+'" alt="'+esc(v.name)+'" width="56" height="56" loading="lazy" decoding="async">';
  if(v.kind==='npc'){
    const ref=Object.values(db.npcReferences||{}).find(r=>r.id===v.id&&r.image);
    return ref?referenceThumbnail(ref,'npcs'):'';
  }
  return accessVisualImage(v);
}
function accessRouteVisuals(step){
  const pointIds=new Set(step.navi.map(c=>db.npcReferences?.[c]?.id).filter(Boolean));
  const entities=(step.visuals||[]).filter(v=>!(v.kind==='npc'&&pointIds.has(v.id)));
  return entities.length?'<div class="episode-visuals" aria-label="Entidades da etapa">'+entities.map(v=>{
    const img=accessRouteImage(v);
    return '<span class="episode-visual">'+img+'<span>'+esc(v.name)+(!img?'<small>'+esc(interactionPointLabel(v)||'Imagem pendente')+'</small>':'')+'</span></span>';
  }).join('')+'</div>'+entityCombatCards(entities):'';
}
function accessDisclosure(cls,title,part,attrs,lazy,content){
  return '<details class="map-section '+cls+'"'+(lazy?' data-access-part="'+part+'" '+attrs:'')+'><summary>'+esc(title)+'</summary>'+
    (lazy?'<div data-access-body></div>':content())+'</details>';
}
function accessCoordinate(coord){
  const code=coord.split(' ')[0];
  return '<div class="map-line">'+gitVisualThumbnail('map',code,db.mapLabels?.[code]||code)+mapButton(coord)+pendingMapLink(code)+'</div>'+npcReferenceLink(coord);
}
function accessPhaseContent(p){
  return p.steps.map(step=>'<div class="map-section"><strong>'+esc(step.title)+'</strong><p>'+esc(step.text)+'</p>'+step.navi.map(accessCoordinate).join('')+accessRouteVisuals(step)+'</div>').join('');
}
function accessRouteContent(r,i,lazy){
  return '<p>'+esc(r.requirement)+'</p>'+r.phases.map((p,j)=>accessDisclosure('',p.title+' · '+p.steps.length,'phase','data-route-index="'+i+'" data-phase-index="'+j+'"',lazy,()=>accessPhaseContent(p))).join('');
}
function accessRoutesContent(a,lazy){
  const routes=accessRoutes(a);
  return '<p>Se já concluiu uma etapa, não precisa repeti-la. Para o Novo Mundo, escolha apenas uma das duas rotas. Verifique atalhos ou passes aplicáveis no servidor.</p>'+routes.map((r,i)=>accessDisclosure('access-prerequisite',(a.alternativeRoute&&i===routes.length-1?'Alternativa ao acesso rápido · ':'')+r.title,'route','data-route-index="'+i+'"',lazy,()=>accessRouteContent(r,i,false))).join('');
}
function accessRoutePanels(a,lazy=false){
  return accessRoutes(a).length?accessDisclosure('access-prerequisites','Roteiros de acesso e pré-requisitos','routes','',lazy,()=>accessRoutesContent(a,false)):'';
}
function accessChainContent(a){
  const visuals=a.visuals||[],assigned=new Set();
  const steps=(a.steps||[]).map(step=>{
    const keys=new Set(step.visualKeys||[]);
    const here=visuals.filter(v=>keys.has(v.kind+':'+v.id));
    here.forEach(v=>assigned.add(v.kind+':'+v.id));
    return '<div class="map-section"><strong>'+esc(step.label)+'</strong>'+step.navi.map(accessCoordinate).join('')+(step.pendingNpcs?.length?'<p class="muted">Identidade visual pendente: '+esc(step.pendingNpcs.join(', '))+'</p>':'')+accessVisuals({visuals:here})+'</div>';
  }).join('');
  return steps+accessVisuals({visuals:visuals.filter(v=>!assigned.has(v.kind+':'+v.id))});
}
function resolveAccessGuide(a){
  if(!a||a.id)return a;
  const guide=(db?.standaloneAccesses||[]).find(g=>g.type===a.type&&g.title===a.title);
  return guide?{...a,...guide}:a;
}
function illusionAgency(a){
  const r=a.agency;if(!r)return '';
  const q=db.quests.find(q=>q.agencyGuide===a.id);
  return '<details class="map-section"><summary>Agência Ilusional · nível '+r.level+'</summary><p>Cadastre-se com Joel em Prontera. Derrote '+r.count+' monstros quaisquer do mapa indicado; reinício diário às '+String(r.resetHour).padStart(2,'0')+'h (servidor).</p>'+mapButton('prontera 47/228')+'<p><strong>'+esc(r.npc)+'</strong></p>'+accessCoordinate(r.coord)+(r.note?'<p class="muted">'+esc(r.note)+'</p>':'')+(r.alternateCoord?accessCoordinate(r.alternateCoord):'')+mapButton(r.map)+'<p>XP base: '+r.xpBase.toLocaleString('pt-BR')+' · XP classe: '+r.xpJob.toLocaleString('pt-BR')+'</p>'+(q?'<button class="secondary" data-action="sheet-mission" data-id="'+esc(q.id)+'">Abrir caçada no planejador ›</button>':'')+'</details>';
}
function illusionWeekly(a){
  const w=a.weekly;if(!w)return '';
  const q=db.quests.find(q=>q.weeklyGuide===a.id);
  return '<details class="map-section"><summary>Purificações semanais · Labirinto</summary><p>Agnes sorteia apenas uma das quatro missões. Entregue a missão a Silvano. XP base: '+number(w.xpBase)+' · XP classe: '+number(w.xpJob)+'</p><strong>Solicitante: '+esc(w.npc)+'</strong>'+accessCoordinate(w.coord)+'<strong>Entrega: '+esc(w.deliveryNpc)+'</strong>'+accessCoordinate(w.deliveryCoord)+w.variants.map(v=>{
    const b=specialBossById(db,v.mobId),r=v.reward,image=dropItemImage(r);
    return '<details class="map-section"><summary>'+esc(v.name)+'</summary><div class="compact-objective">'+populationImage(b)+'<span>Derrote '+w.count+' × '+esc(b.name)+'</span></div><div class="episode-visual">'+image+'<span>'+number(r.count)+' × '+esc(r.name)+'<small>Recompensa'+(!image?' · Imagem pendente':'')+'</small></span></div>'+renderCombatCard(combatInfo(b.name,b.profile.element,b.profile.elementLevel,b.profile,b.profile.source))+'</details>';
  }).join('')+(q?'<button class="secondary" data-action="sheet-mission" data-id="'+esc(q.id)+'">Abrir missão semanal no planejador ›</button>':'')+externalLink(db.sources[w.source],'Nota oficial LATAM')+'</details>';
}
// Population is a separate database snapshot, not a quest objective or a live count.
function populationImage(v){
  const direct=privateVisualThumbnail('mob',v.id,v.name);
  if(direct)return direct;
  const path='assets/episode-visuals/mob-'+v.id+'.png';
  if(Object.prototype.hasOwnProperty.call(window.EdenPackedVisuals||{},path))return '<img class="monster-thumbnail" src="'+esc(visualAssetSrc(path))+'" alt="" width="56" height="56" loading="lazy" decoding="async">';
  const name=Object.keys(window.EdenMobSprites||{}).find(n=>(db?.monsterReferences?.[n]?.id??db?.monsterProfiles?.[n]?.id)===v.id);
  return name?monsterThumbnail({action:'caçar',target:name}):'';
}
// Format identical groups compactly without merging or losing their counts.
function spawnTime(seconds){
  if(seconds>=3600&&seconds%3600===0)return number(seconds/3600)+'h';
  if(seconds>=60&&seconds%60===0)return number(seconds/60)+' min';
  return number(seconds)+'s';
}
function spawnGroupText(groups){
  const compact=new Map();
  for(const g of groups||[]){const key=number(g.count)+' × '+spawnTime(g.seconds);compact.set(key,(compact.get(key)||0)+1);}
  return [...compact].map(([label,n])=>(n>1?n+' grupos de ':'')+label).join(' + ');
}
function regularSpawnCondition(v,p){
  const c=v.condition;if(!c)return '';
  const requirements=c.requirements.map(r=>{const mob=p.entries.find(m=>m.id===r.id);return '<li>'+esc(mob?.name||'#'+r.id)+' · '+number(r.count)+' abates</li>';}).join('');
  return '<details class="combat-subsection"><summary>Condição de surgimento (não confirmada no Nidhogg)</summary><p class="combat-legend">'+esc(c.note)+'</p>'+(requirements?'<ul>'+requirements+'</ul>':'')+externalLink(c.source,'Fonte comunitária')+(c.classificationSource?' · '+externalLink(c.classificationSource,'Lista LATAM de MVPs'):'')+'</details>';
}
function populationPhases(pop,entries=pop.entries,selectedPhase='all'){
  const ph=pop.phases;if(!ph)return '';
  const labels=ph.entries.map(p=>{const rows=entries.filter(v=>p.monsterIds.includes(v.id)),total=pop.entries.filter(v=>p.monsterIds.includes(v.id)).reduce((n,v)=>n+v.count,0),eligible=rows.filter(v=>v.eligible).reduce((n,v)=>n+v.count,0);return '<li>'+esc(p.label)+' · '+number(total)+' unid. cadastradas'+(rows.some(v=>'eligible' in v)?' · '+number(eligible)+' elegíveis':'')+'</li>';}).join('');
  return '<div class="combat-legend"><strong>Tribos alternadas</strong><p>'+esc(ph.note)+'</p><ul>'+labels+'</ul>'+(selectedPhase!=='all'?'<small>Comparação de uma fase hipotética, não detecção em tempo real.</small>':'')+externalLink(ph.source,'Nota oficial sobre a alternância')+'</div>';
}
function spawnDetails(v,p,boss=false){
  const source=v.spawnSource||v.source||p.source;
  const groups=Array.isArray(v.groups)?'<small>Respawn registrado: '+esc(spawnGroupText(v.groups))+(source?' · '+externalLink(source,'Fonte dos grupos'):'')+'</small>':'<small>Tempo de respawn não confirmado.</small>';
  const alt=v.alternateCount;
  const alternative=alt?'<small>Outra fonte: '+number(alt.count)+' unid.'+(alt.groups?.length?' · '+esc(spawnGroupText(alt.groups)):'')+' · '+externalLink(alt.source,'Conferir divergência')+'</small>':'';
  return groups+alternative+(boss?'<small>Chefe/MVP: registro cadastral, não é confirmação do intervalo real de surgimento.</small>':'');
}
function specialBosses(catalog,code){return catalog?.illusionSpecialBosses?.[code]||[];}
function specialBossById(catalog,id){return Object.values(catalog?.illusionSpecialBosses||{}).flat().find(v=>v.id===id);}
function monsterDropRecord(id){return db?.illusionMonsterDrops?.[id]||specialBossById(db,id)?.drops;}
function mapDropRecord(id,code){return db?.illusionMapDrops?.[code]?.[id]||specialBosses(db,code).find(v=>v.id===id)?.mapDrops;}
function specialBossPanel(code){
  const bosses=specialBosses(db,code);if(!bosses.length)return '';
  return '<details class="map-section special-bosses"><summary>Encontros especiais · '+bosses.length+' (fora da população)</summary><p class="muted">Não entram nos totais, filtros de unidades ou médias de EXP, mesmo com chefes regulares ativados. Tempo de surgimento não confirmado.</p>'+bosses.map(b=>{
    const p=b.profile,c=b.condition,img=populationImage(b);
    const requirements=[...c.requirements,...(c.specialRequirements||[])].map(r=>{const v=db.illusionMapPopulations[code].entries.find(v=>v.id===r.id)||bosses.find(v=>v.id===r.id);return '<li>'+esc(v?.name||'#'+r.id)+' · '+number(r.count)+(r.count===1?' abate':' abates')+'</li>';}).join('');
    return '<div class="combat-support"><span class="compact-objective">'+img+'<span>'+esc(b.name)+' · '+esc(p.classification||"Classe não publicada")+'<small>Nv. '+p.level+' · HP '+number(p.hp)+' · '+esc(p.element)+' '+p.elementLevel+(!img?' · Imagem pendente':'')+'</small></span></span><small>'+esc(c.note)+'</small><details><summary>Condições de invocação documentadas (não confirmadas no LATAM)</summary>'+(requirements?'<ul>'+requirements+'</ul>':'')+(c.navi?.length?'<div class="map-line">'+c.navi.map(mapButton).join('')+'</div>':'')+externalLink(c.source,'Fonte comunitária')+(c.classificationSource?' · '+externalLink(c.classificationSource,'Lista LATAM de MVPs'):'')+'</details>'+renderCombatCard(combatInfo(b.name,p.element,p.elementLevel,p,p.source))+externalLink(b.associationSource,'Evidência do mapa / evento')+'</div>';
  }).join('')+'</details>';
}
function accessPopulationContent(a){
  const maps=(a.maps||[]).filter(code=>db?.illusionMapPopulations?.[code]);
  return '<p class="muted">Unidades cadastradas na base LATAM; não é contagem ao vivo nem meta da missão. Grupos, chefes e regras de surgimento podem variar.</p>'+maps.map(code=>{
    const p=db.illusionMapPopulations[code],rows=p.entries;
    return '<div class="map-section"><strong>'+esc(db.mapLabels?.[code]||code)+' · '+number(rows.reduce((n,v)=>n+v.count,0))+(p.phases?' unidades cadastradas (soma das fases)':' unidades')+'</strong>'+populationPhases(p)+(p.note?'<p class="muted">'+esc(p.note)+'</p>':'')+mapDropCoverageNote(code)+mapDropConflictNote(code)+rows.map(v=>{
      const img=populationImage(v),profile=db?.campaignMonsterProfiles?.[v.id]||Object.values(db?.monsterProfiles||{}).find(x=>x.id===v.id);
      const stats=profile?.id===v.id&&profile.element===v.element&&profile.elementLevel===v.elementLevel?profile:null;
      const spawn=spawnDetails(v,p,['Chefe','MVP'].includes(stats?.classification));
      return '<div class="combat-support"><span class="compact-objective">'+img+'<span>'+esc(v.name)+' · '+number(v.count)+' unid.<small> Nível '+v.level+' · '+esc(v.element)+' '+v.elementLevel+(!img?' · Imagem pendente':'')+'</small>'+spawn+'</span></span>'+regularSpawnCondition(v,p)+renderCombatCard(combatInfo(v.name,v.element,v.elementLevel,stats,v.source||p.source))+(!db.illusionMonsterDrops?.[v.id]?renderMonsterDrops(v.id,true):'')+externalLink(v.spawnSource||v.source||'https://latamro.com/monstro/'+v.id+'/',v.source||v.spawnSource?'Ficha e grupos de spawn':'Ficha do monstro')+'</div>';
    }).join('')+specialBossPanel(code)+(p.source?externalLink(p.source,'Fonte das quantidades'):'')+(p.comparisonSource?externalLink(p.comparisonSource,'Tabela de mapa para comparação'):'')+'</div>';
  }).join('');
}
function accessPopulationPanel(a,lazy=false){
  if(!(a.maps||[]).some(code=>db?.illusionMapPopulations?.[code]))return '';
  return accessDisclosure('access-population','Monstros e população dos mapas','population','',lazy,()=>accessPopulationContent(a));
}
// Direct navigation only when the catalog actually documents a requirement.
function accessDescriptor(id){
  const q=sheetQuest(id),standalone=(db?.standaloneAccesses||[]).find(a=>a.id===id);
  const raw=q?.access||standalone;
  if(!raw||!['quest','npc','item'].includes(raw.type))return null;
  const a=resolveAccessGuide(raw);
  return {a,q,maps:[...new Set([...(q?.maps||[]),...(a.maps||[])])]};
}
function accessTag(q,map=''){
  const a=q.access,label=(a.type==='quest'?'⚿':a.type==='npc'?'⌖':a.type==='item'?'◈':'?')+' '+(accessLabels[a.type]||accessLabels.unknown)+(a.title?' · '+a.title:'');
  const cls='access-tag '+esc(a.type);
  const descriptor=accessDescriptor(q.id);
  if(!descriptor)return '<span class="'+cls+'">'+esc(label)+'</span>';
  const maps=map?[map]:q.maps,unlocked=accessSet(),confirmed=maps.length&&maps.every(m=>unlocked.has(m));
  return '<button type="button" class="'+cls+' access-link" data-action="sheet-access" data-id="'+esc(q.id)+'"'+(map?' data-map="'+esc(map)+'"':'')+' aria-haspopup="dialog"><span>'+esc(label)+(confirmed?' · ✓ Liberado':'')+'</span><span aria-hidden="true">›</span></button>';
}
function mapAccessDescriptors(map){
  const entries=new Map();
  for(const q of db.quests){
    if(!q.maps.includes(map)||q.mapEvidence!=='source'||q.kind==='delivery')continue;
    const d=accessDescriptor(q.id);
    if(d){const key=d.a.id||d.a.type+'|'+d.a.title+'|'+d.a.navi+'|'+JSON.stringify(d.a.routeIds||[]);if(!entries.has(key))entries.set(key,{id:d.a.id||q.id,...d});}
  }
  for(const a of db.standaloneAccesses||[])if((a.maps||[]).includes(map)){
    const d=accessDescriptor(a.id);if(d)entries.set(a.id,{id:a.id,...d});
  }
  return [...entries.values()];
}
function mapAccessContent(map){
  const rows=mapAccessDescriptors(map);
  if(!rows.length)return '';
  return '<section class="sheet-section"><h3>Acesso ao mapa</h3>'+rows.map(({id,a})=>'<button class="sheet-list-row access-map-link" data-action="sheet-access" data-id="'+esc(id)+'" data-map="'+esc(map)+'" aria-haspopup="dialog"><div class="sheet-list-text"><strong>'+esc(a.title||accessLabels[a.type])+'</strong><small>'+esc(accessLabels[a.type])+'</small></div><span class="sheet-list-side">›</span></button>').join('')+mapAccessConfirmation([map])+'</section>';
}
function mapAccessConfirmation(maps){
  const known=maps.filter(m=>facetIndex.nearMap.some(x=>x.value===m)),unlocked=accessSet();
  if(!known.length)return '';
  return '<div class="access-confirmation"><small>Confirme somente depois de liberar no jogo.</small>'+known.map(m=>'<div class="map-manager-row"><span>'+esc(db.mapLabels?.[m]||m)+'</span><button class="secondary" data-action="access-toggle" data-value="'+esc(m)+'" aria-pressed="'+unlocked.has(m)+'">'+(unlocked.has(m)?'✓ Liberado':'Marcar liberado')+'</button></div>').join('')+'</div>';
}
function accessSheetContent(f){
  const d=accessDescriptor(f.id),a=d.a,maps=f.map?[f.map]:d.maps;
  const refs=[...(a.sources||[]),...(a.stepsSource?[a.stepsSource]:[])].map(k=>externalLink(db.sources[k]||k,db.sourceLabels?.[k]||'Fonte do acesso')).filter(Boolean);
  return '<section class="sheet-detail-content details"><p>'+esc(a.note||'Confirme os requisitos no jogo.')+'</p>'+accessReference(a)+
    (!a.steps?.length&&!accessRoutes(a).length?'<p class="muted">O catálogo tem a orientação acima; ainda não há um roteiro completo para este acesso.</p>':'')+
    (refs.length?'<div class="source-list">'+[...new Set(refs)].join(' · ')+'</div>':'')+'</section>'+
    '<section class="sheet-section"><h3>Confirmar acesso</h3>'+mapAccessConfirmation(maps)+'<p class="muted">Registro local por personagem. A caçada e seus objetivos não serão alterados.</p></section>';
}
function accessReference(a,lazy=false){
  a=resolveAccessGuide(a);
  if(!a?.navi)return a?accessVisuals(a)+accessRoutePanels(a,lazy):'';
  const portrait=['npc','quest'].includes(a.type)?npcReferenceLink(a.navi):'';
  const steps=Array.isArray(a.steps)?a.steps:[];
  const code=a.navi.split(' ')[0];
  const chain=steps.length?accessDisclosure('access-chain','Etapas de acesso · '+steps.length,'chain','',lazy,()=>accessChainContent(a)):'';
  return '<div class="access-point">'+portrait+'<div class="map-line">'+gitVisualThumbnail('map',code,db.mapLabels?.[code]||code)+mapButton(a.navi)+'</div>'+chain+(!steps.length?accessVisuals(a):'')+accessRoutePanels(a,lazy)+illusionAgency(a)+illusionWeekly(a)+accessPopulationPanel(a,lazy)+'</div>';
}
function accessDeferredContent(a,part,routeIndex,phaseIndex){
  a=resolveAccessGuide(a);
  if(!a)return '';
  if(part==='chain')return accessChainContent(a);
  if(part==='population')return accessPopulationContent(a);
  if(part==='routes')return accessRoutesContent(a,true);
  const r=accessRoutes(a)[Number(routeIndex)];
  if(!r)return '';
  if(part==='route')return accessRouteContent(r,Number(routeIndex),true);
  if(part==='phase'&&r.phases[Number(phaseIndex)])return accessPhaseContent(r.phases[Number(phaseIndex)]);
  return '';
}
function boardReferenceLink(board) {
  const refs=db?.boardReferences;
  const ref=refs&&Object.prototype.hasOwnProperty.call(refs,board)?refs[board]:null;
  const link=verifiedNpcLink(ref,'Ver placa online');
  const thumbnail=link?referenceThumbnail(ref,'boards'):'';
  return link?'<div class="board-reference map-line">'+thumbnail+(thumbnail?'<span>'+esc(ref.name)+'</span>':'<span>'+esc(ref.name)+' · Imagem pendente · '+link+'</span>')+mapButton(ref.coord)+'</div>':'';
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
const opportunityMaps=new Map();
function agencyEnrollment(q){
  if(!q.agencyGuide)return '';
  const r=db.standaloneAccesses.find(a=>a.id===q.agencyGuide)?.agency;
  if(!r)return '';
  return '<div class="map-section"><strong>Cadastro na Agência</strong><p>Fale com Joel antes de solicitar a caçada.</p>'+accessCoordinate('prontera 47/228')+(r.note?'<p class="muted">'+esc(r.note)+'</p>':'')+(r.alternateCoord?'<small>Local alternativo a conferir</small>'+accessCoordinate(r.alternateCoord):'')+'</div>';
}
function repeatInfo(q){
  const r=q.repeat;
  if(!r)return '';
  return '<div class="repeat-info"><strong>'+(q.objectives.some(o=>o.action==='caçar')?'Caçada repetível':'Missão repetível')+(r.frequency==='weekly'?' · semanal':' · diária')+(q.boss?(q.weeklyGuide?' · Chefe':' · MVP'):'')+'</strong><p>'+(r.frequency==='weekly'?'Dia de reinício não confirmado; inicie novo ciclo somente após a nova missão no jogo. ':r.resetHour!=null?'Reinício diário às '+String(r.resetHour).padStart(2,'0')+'h (horário do servidor). ':'')+(r.resetItem?'Reinício antecipado com '+r.resetCount+' Águas Minerais no agente.':'Confira a liberação de um novo ciclo no jogo.')+'</p><small>Solicitante: '+esc(q.npc)+'</small><div class="map-line">'+mapButton(q.npcCoord)+'</div>'+(npcReferenceLink(q.npcCoord)||'<small class="muted">Imagem do solicitante pendente</small>')+agencyEnrollment(q)+(q.deliveryCoord?'<small>Entrega: '+esc(q.deliveryNpc||'')+'</small><div class="map-line">'+mapButton(q.deliveryCoord)+'</div>'+npcReferenceLink(q.deliveryCoord):'')+'</div>';
}
function opportunityOrigin(q,maps=q.maps){
  const available=q.kind!=='delivery'&&q.mapEvidence==='source'?(maps||[]):[];
  const chosen=opportunityMaps.get(q.id);
  return available.includes(chosen)?chosen:available[0]||'';
}
function opportunityPlan(q,origin){
  return F.mapOpportunity(q,db,origin,profile().level,status);
}
function opportunityCandidates(q,origin,map){
  if(!q||!q.maps.includes(origin))return [];
  const groups=opportunityPlan(q,origin).groups;
  if(map==='all')return [...new Map(groups.flatMap(g=>opportunityCandidates(q,origin,g.map)).map(h=>[h.id,h])).values()];
  const group=groups.find(g=>g.map===map);
  if(!group)return [];
  return [...(map===origin?[q]:[]),...group.rows.map(r=>r.quest)].filter(h=>h.level<=profile().level&&status(h)==='available');
}
function acceptOpportunity(q,origin,map){
  const candidates=opportunityCandidates(q,origin,map);
  if(!candidates.length)return;
  const progress=profile().progress,previous=new Map(candidates.map(h=>[h.id,progress[h.id]]));
  for(const h of candidates)progress[h.id]={selected:true,checks:[],delivered:false,objectiveKeys:objectiveKeys(h)};
  if(!persist()){for(const [id,record] of previous){if(record===undefined)delete progress[id];else progress[id]=record;}render();return;}
  render();toast(candidates.length+' '+(candidates.length===1?'missão adicionada':'missões adicionadas')+' à rota local.');
}
function relatedHuntPanel(q,relations,maps,defaultMap){
  const origin=opportunityOrigin(q,maps.includes(defaultMap)?[defaultMap,...maps.filter(m=>m!==defaultMap)]:maps);
  const plan=opportunityPlan(q,origin);
  // Delivery/drop relations remain separate from a farming route.
  const other=origin?plan.other:relations;
  const level=profile().level;
  const mapName=m=>(db.mapLabels?.[m]||m)+' ('+m+')';
  const row=(r,groupMap='')=>{
    const h=r.quest,locked=h.level>level,st=status(h);
    const reasons=[...r.drops.map(d=>'Drop confirmado: '+d.mob+' → '+d.item),...r.mobs.map(m=>'Mesmo alvo: '+m),...r.items.map(i=>'Mesmo item: '+i),...r.maps.map(m=>'Mesmo mapa: '+mapName(m))];
    if(!groupMap&&!r.maps.length)reasons.push(h.kind==='delivery'?'Entrega separada no Éden':'Confira local e contador da missão');
    const action=st==='available'?'<button class="op-add secondary" data-action="related-accept" data-id="'+esc(h.id)+'" '+(locked?'disabled':'')+'>Adicionar à rota</button>':st==='working'||st==='ready'?'<button class="op-add secondary" data-action="related-progress" data-id="'+esc(h.id)+'" data-state="'+st+'" '+(locked||weeklyNeedsChoice(h)?'disabled':'')+'>'+(st==='working'?'Concluir objetivos':'Marcar entregue')+'</button>':'';
    const goals=h.weeklyGuide?compactObjectiveSummary(displayObjectives(h))+'<button class="secondary" data-action="sheet-mission" data-id="'+esc(h.id)+'">Abrir purificação ›</button>':['working','ready'].includes(st)&&!locked?'<div class="compact-objectives opportunity-checks">'+h.objectives.map((o,i)=>'<label class="compact-objective"><input type="checkbox" data-action="related-objective" data-id="'+esc(h.id)+'" data-index="'+i+'" '+(entry(h).checks.includes(i)?'checked':'')+'>'+monsterThumbnail(o)+'<span>'+esc((o.count!=null?number(o.count)+' × ':'')+o.target)+'</span></label>').join('')+'</div>':compactObjectiveSummary(h.objectives);
    const extra=h.npcCoord?'<div class="op-npc">'+mapButton(h.npcCoord)+'<details><summary>NPC / entrega</summary>'+npcReferenceLink(h.npcCoord)+'</details></div>':'';
    const access=accessDescriptor(h.id)?'<div class="op-access-detail">'+accessTag(h,groupMap&&h.maps.includes(groupMap)?groupMap:'')+'</div>':'';
    return '<div class="related-hunt opportunity-row" data-related-quest="'+esc(h.id)+'"><div class="op-row-title">'+(getPrefs().missionPresentation==='sheets'?'<button class="context-link" data-action="sheet-mission" data-id="'+esc(h.id)+'"><strong>'+esc(h.name)+'</strong><span aria-hidden="true">›</span></button>':'<strong>'+esc(h.name)+'</strong>')+statusChip(h,st)+'</div><small class="op-meta">'+esc(plaqueLabel(h.board))+' · Nv. '+h.level+' · '+number(h.xpBase)+' XP'+(h.repeat?(h.repeat.frequency==='weekly'?' · Semanal':' · Diária'):'')+'</small>'+goals+(reasons.length?'<small class="related-reason">'+esc(reasons.join(' · '))+'</small>':'')+(h.maps.length>1?'<small>Outros mapas citados: '+esc(h.maps.filter(m=>m!==groupMap).map(m=>db.mapLabels?.[m]||m).join(', '))+'</small>':'')+access+'<div class="op-row-actions">'+(locked?'<small class="op-locked">Requer nível '+h.level+'</small>':'')+action+extra+'</div></div>';
  };
  const groups=plan.groups.filter(g=>g.map===origin?g.rows.length||plan.groups.length>1:g.rows.length);
  if(!groups.length&&!other.length&&maps.length<2)return '';
  const allFresh=opportunityCandidates(q,origin,'all');
  const groupHtml=groups.map((g,i)=>{
    const fresh=opportunityCandidates(q,origin,g.map), live=g.rows.filter(r=>r.quest.level<=level&&status(r.quest)!=='delivered'), later=g.rows.filter(r=>!live.includes(r));
    const xp=live.reduce((sum,r)=>sum+(Number.isFinite(r.quest.xpBase)?r.quest.xpBase:0),0);
    const move=g.map===origin?'Neste mapa':!live.length?'Só para consulta':(g.hops===1?'1 conexão':g.hops+' conexões')+' desde '+(db.mapLabels?.[g.from]||g.from);
    const branch=g.map!==origin&&i>0&&g.from!==groups[i-1].map?' · ramo a partir do mapa inicial':'';
    const via=g.path.length>2?'<small class="op-via">Via '+esc(g.path.slice(1,-1).map(m=>db.mapLabels?.[m]||m).join(' → '))+'</small>':'';
    return '<section class="opportunity-stop '+(g.map===origin?'op-current':'op-near')+'" data-opportunity-map="'+esc(g.map)+'"><header class="op-stop-head"><span class="op-stop-number">'+(i+1)+'</span>'+gitVisualThumbnail('map',g.map,mapName(g.map))+'<div><strong>'+esc(move+branch)+'</strong><small>'+esc(mapName(g.map))+'</small>'+via+'</div>'+(getPrefs().missionPresentation==='sheets'?'<button class="op-copy sheet-map-link" data-action="sheet-map" data-id="'+esc(q.id)+'" data-map="'+esc(g.map)+'" aria-label="'+esc('Abrir mapa '+mapName(g.map))+'" title="Abrir mapa">›</button>':'')+(g.map===origin?'':'<button class="op-copy" data-action="copy" data-value="/navi '+esc(g.map)+'" aria-label="'+esc('Copiar /navi '+g.map)+'" title="Copiar comando de mapa">⧉</button>')+'</header><div class="op-stop-body">'+(g.map===origin?'<small class="op-stop-caption">Inclui a missão aberta; '+g.rows.length+' outra(s) neste mapa.</small>':'')+(live.length?'<small class="op-stop-caption">'+live.length+' missões no seu nível · '+number(xp)+' XP base adicional</small>':'')+(fresh.length?'<button class="op-bulk" data-action="opportunity-accept" data-id="'+esc(q.id)+'" data-origin="'+esc(origin)+'" data-map="'+esc(g.map)+'">Adicionar '+fresh.length+' à rota deste mapa</button>':'')+live.map(r=>row(r,g.map)).join('')+(later.length?'<details class="op-later"><summary>'+later.length+' acima do nível ou entregues</summary>'+later.map(r=>row(r,g.map)).join('')+'</details>':'')+'</div></section>';
  }).join('');
  return '<section class="related-hunts opportunity-panel" data-hunt-panel="'+esc(q.id)+'" aria-label="Aproveitamento do mapa"><header class="op-panel-head"><div><h3>Aproveitamento do mapa</h3><small>Mesmo mapa primeiro · vizinhos até 2 conexões do inicial.</small></div></header>'+(maps.length>1&&q.kind!=='delivery'&&q.mapEvidence==='source'?'<label class="op-map-select">Mapa de referência<select data-action="opportunity-map" data-id="'+esc(q.id)+'">'+options(maps.map(m=>[m,mapName(m)]),origin)+'</select></label>':'')+(groups.length>1&&allFresh.length?'<button class="op-bulk op-bulk-all" data-action="opportunity-accept" data-id="'+esc(q.id)+'" data-origin="'+esc(origin)+'" data-map="all">Adicionar '+allFresh.length+' missões da sequência</button>':'')+groupHtml+(!groups.length&&origin?'<p class="muted">Nenhuma outra missão confirmada neste mapa ou nos mapas a até 2 conexões.</p>':'')+(other.length?'<section class="op-other"><h4>Outras relações · local separado</h4>'+other.map(r=>row(r)).join('')+'</section>':'')+'<p class="op-footnote">Sugestões de todo o catálogo, independentemente dos filtros. Conexões conhecidas por código de mapa; confirme acessos e contadores no jogo. Itens de entrega têm quantidades próprias.</p></section>';
}
function monsterThumbnail(o) {
  if(o.weeklyBossId)return populationImage({id:o.weeklyBossId,name:o.target});
  if(o.mobIds?.length)return o.mobIds.length===1?populationImage({id:o.mobIds[0],name:o.target}):'';
  if(o.action==='falar')return referenceThumbnail(db?.npcReferences?.[o.npcCoord],'npcs');
  if(o.action!=='caçar'){
    const refs=db?.itemReferences;
    const ref=refs&&Object.prototype.hasOwnProperty.call(refs,o.target)?refs[o.target]:null;
    if(!ref||!Number.isInteger(ref.id)||ref.id<1)return '';
    const img=ref.image;
    if(img?.path==='assets/items/'+ref.id+'.png')return '<img class="monster-thumbnail" src="'+esc(visualAssetSrc(img.path))+'" alt="" width="56" height="56" loading="lazy" decoding="async">';
    return dropItemImage({id:ref.id,name:o.target});
  }
  if(o.action!=='caçar'||o.anyMonster)return '';
  const refs=db?.monsterReferences;const ref=refs&&Object.prototype.hasOwnProperty.call(refs,o.target)?refs[o.target]:null;
  const imported=ref?privateVisualThumbnail('mob',ref.id,o.target):'';
  if(imported)return imported;
  const sprites=window.EdenMobSprites;
  const file=sprites&&Object.prototype.hasOwnProperty.call(sprites,o.target)?sprites[o.target]:null;
  if(typeof file!=='string'||!/^assets\/mobs\/[a-z0-9-]+\.png$/.test(file))return '';
  return '<img class="monster-thumbnail" src="'+esc(visualAssetSrc(file))+'" alt="" width="56" height="56" loading="lazy" decoding="async">';
}
// LATAM elemental multipliers are keyed by the DEFENDING property and level.
let monsterObjectiveCatalog=null, monsterObjectiveIndex=null;
function catalogMonster(name){
  if(monsterObjectiveCatalog!==db){
    monsterObjectiveCatalog=db;monsterObjectiveIndex=new Map();
    for(const q of db?.quests||[])for(const o of q.objectives||[]){
      if(o.action!=='caçar'||o.anyMonster||!o.element)continue;
      const previous=monsterObjectiveIndex.get(o.target);
      if(previous===null)continue;
      if(previous&&(previous.element!==o.element||previous.elementLevel!==o.elementLevel))monsterObjectiveIndex.set(o.target,null);
      else monsterObjectiveIndex.set(o.target,o);
    }
  }
  return monsterObjectiveIndex?.get(name)||null;
}
function monsterCombatInfo(o){
  if(o.action!=='caçar'||o.anyMonster||o.variantRequired||o.target==='Monstros do mapa'||o.target==='Monstros elegíveis do mapa')return null;
  const name=o.target, profile=o.weeklyBossId?specialBossById(db,o.weeklyBossId)?.profile:o.mobIds?.length===1?db?.campaignMonsterProfiles?.[o.mobIds[0]]:Object.prototype.hasOwnProperty.call(db?.monsterProfiles||{},name)?db.monsterProfiles[name]:null;
  const known=o.element?o:catalogMonster(name);
  const element=known?.element||profile?.element, level=known?.elementLevel||profile?.elementLevel;
  // A profile is only shown when its defensive property agrees with the specific objective.
  const stats=profile&&profile.element===element&&profile.elementLevel===level?profile:null;
  return combatInfo(name,element,level,stats,known?.elementSource||profile?.source);
}
function combatInfo(name,element,level,stats,elementSource){
  const chart=db?.elementalDamage, row=chart?.rows?.[element]?.[level];
  const values=row?.values;
  const attacks=Array.isArray(values)&&values.length===chart.attackOrder?.length?chart.attackOrder.map((attack,i)=>({attack,value:values[i]})):[];
  const max=attacks.length?Math.max(...attacks.map(x=>x.value)):null;
  return {name,element,level,stats,row,elementSource,attacks,best:attacks.filter(x=>x.value===max),immune:attacks.filter(x=>x.value===0),max};
}
function combatEffect(value){
  return value<0?'Absorção':value===0?'Imune':value<100?'Resistente':value===100?'Normal':'Fraco';
}
function monsterCombatHint(info){
  if(!info?.attacks.length)return '<small class="combat-pending">Afinidade a confirmar</small>';
  const best=info.best.map(x=>x.attack).join(' / ');
  const resisted=info.attacks.filter(x=>x.value>0&&x.value<100).sort((a,b)=>a.value-b.value);
  return '<span class="combat-hint '+(info.max>100?'weak':'normal')+'">'+(info.max>100?'Melhor dano: ':'Maior dano: ')+esc(info.max===100&&info.best.length===10?'todos os elementos':info.max===100&&info.best.length>=7?'elementos não resistidos':best)+' · '+info.max+'%</span>'+
    (info.immune.length?'<span class="combat-hint immune">Imune: '+esc(info.immune.map(x=>x.attack).join(' / '))+'</span>':'')+
    (resisted.length?'<span class="combat-hint resisted">Resiste: '+esc(resisted.map(x=>x.attack+' '+x.value+'%').join(' · '))+'</span>':'');
}
function monsterCombatCard(o){
  const info=monsterCombatInfo(o);
  return renderCombatCard(info,(o.mobIds?.length===1||o.weeklyBossId)?monsterThumbnail(o):"");
}
// Exact monster IDs only; map-specific and MVP rewards are not merged with regular drops.
function dropItemImage(item){
  const directPath='assets/items/'+item.id+'.png',episodePath='assets/episode-visuals/item-'+item.id+'.png';
  const ref=Object.values(db?.itemReferences||{}).find(r=>r.id===item.id&&r.image?.path===directPath);
  const path=[directPath,episodePath].find(p=>Object.prototype.hasOwnProperty.call(window.EdenPackedVisuals||{},p))||(ref?directPath:'');
  return privateVisualThumbnail('item',item.id,item.name)||(path?'<img class="monster-thumbnail" src="'+esc(visualAssetSrc(path))+'" alt="'+esc(item.name)+'" width="32" height="32" loading="lazy" decoding="async">':'');
}
function dropChance(item){
  return (item.percent===null?'Não confirmada':number(item.percent)+'%')+(Object.prototype.hasOwnProperty.call(item,'alternatePercent')?' · alternativa: '+(item.alternatePercent===null?'desconhecida':number(item.alternatePercent)+'%'):'');
}
function monsterDropBody(id){
  const record=monsterDropRecord(id);if(!record)return '';
  const itemRows=items=>'<ul class="monster-drop-list">'+items.map(item=>{
    const image=dropItemImage(item);
    return '<li>'+image+'<span>'+esc(item.name)+'<small>#'+item.id+(!image?' · Imagem pendente':'')+'</small></span><strong>'+esc(dropChance(item))+'</strong></li>';
  }).join('')+'</ul>';
  return itemRows(record.entries)+(record.mvp.length?'<h4>Recompensas MVP (separadas)</h4>'+itemRows(record.mvp):'')+'<p class="combat-legend">Chance cadastrada por item, sem bônus. Drops adicionais do mapa, quando documentados, aparecem separadamente.</p>'+(record.sourceNote?'<p class="combat-legend">'+esc(record.sourceNote)+'</p>':'')+externalLink(record.source,'Fonte das chances LATAM')+(record.idSource!==record.source?' · '+externalLink(record.idSource,'Fonte dos IDs / alternativa LATAM'):'');
}
function renderMonsterDrops(id,showPending=false,lazy=false){
  const record=monsterDropRecord(id);
  if(!record)return showPending?'<small class="muted">Drops individuais ainda não pesquisados.</small>':'';
  return '<details class="combat-subsection monster-drops" '+(lazy?'data-monster-drop-id="'+id+'"':'')+'><summary>Drops base · '+record.entries.length+' registros'+(record.mvp.length?' + '+record.mvp.length+' MVP':'')+'</summary><div class="combat-subsection-body" data-drop-body'+(lazy?'':' data-loaded="1"')+'>'+(lazy?'':monsterDropBody(id))+'</div></details>';
}
// Additional map drops are scoped to exact map + monster; different published
// rates are unresolved alternatives, not independent slots or live rates.
function mapDropChance(item){
  return item.reportedPercents.map(p=>p===null?'desconhecida':number(p)+'%').join(' / ');
}
function mapDropBody(id,code){
  const record=mapDropRecord(id,code);if(!record)return '';
  if(record.status==='notPublished')return '<p class="combat-legend">A ficha consultada não publica drops adicionais para este mapa. Isso não prova ausência de drop. '+externalLink(record.source,'Ficha LATAM')+'</p>';
  const policy=db.illusionMapDropPolicies?.[code];
  return '<ul class="monster-drop-list">'+record.entries.map(item=>{
    const image=dropItemImage(item);
    return '<li>'+image+'<span>'+esc(item.name)+'<small>#'+item.id+(!image?' · Imagem pendente':'')+(item.reportedPercents.length>1?' · Contexto das taxas não confirmado':'')+'</small></span><strong>'+esc(mapDropChance(item))+'</strong></li>';
  }).join('')+'</ul><p class="combat-legend">Taxas adicionais publicadas para este mapa, não somadas. Taxas alternativas e eventos vigentes não confirmados.</p>'+externalLink(record.source,'Fonte LATAM do drop de mapa')+(policy?'<p class="combat-legend">'+esc(policy.note)+' '+externalLink(policy.source,'Nota oficial')+'</p>':'');
}
function renderMapDrops(id,code,lazy=true){
  const record=mapDropRecord(id,code);if(!record)return '';
  return '<details class="combat-subsection map-drops" '+(lazy?'data-map-drop-id="'+id+'" data-map-drop-code="'+esc(code)+'"':'')+'><summary>Drops adicionais · '+esc(db.mapLabels?.[code]||code)+' · '+(record.status==='notPublished'?'sem publicação':record.entries.length+' itens')+'</summary><div class="combat-subsection-body" data-map-drop-body'+(lazy?'':' data-loaded="1"')+'>'+(lazy?'':mapDropBody(id,code))+'</div></details>';
}
function mapDropCoverageNote(code){
  const count=Object.keys(db?.illusionMapDrops?.[code]||{}).length,total=db?.illusionMapPopulations?.[code]?.entries?.length||0;
  return total?'<small class="muted">Drops adicionais: '+count+'/'+total+' monstros pesquisados'+(count<total?' · cobertura parcial':'')+'.</small>':'';
}
function mapDropConflictNote(code){
  const rows=(db?.illusionMapDropUnmatched||[]).filter(r=>r.code===code);
  if(!rows.length)return '';
  const unique=[...new Map(rows.map(r=>[r.monsterId,r])).values()];
  return '<p class="combat-legend">A fonte de drops também lista '+unique.map(r=>externalLink(r.source,'#'+r.monsterId)).join(', ')+' neste mapa, mas esses IDs não constam na população cadastrada. Não aparecem nos resultados de caça até confirmação.</p>';
}
function renderKnownMapDrops(id){
  return [...new Set([...Object.keys(db?.illusionMapDrops||{}),...Object.keys(db?.illusionSpecialBosses||{})])].map(code=>renderMapDrops(id,code)).join('');
}
function renderCombatCard(info,thumbnail=""){
  if(!info)return '';
  const {stats,attacks,row}=info;
  const fields=stats?[[ 'Nível',stats.level ],['HP',stats.hp],['Raça',stats.race],['Tamanho',stats.size],['DEF',stats.def],['MDEF',stats.mdef],['Precisão necessária (100% acerto)',stats.hit],['Esquiva necessária (95%)',stats.flee],['Esquiva necessária alternativa (95%)',stats.alternateFlee?.value],['Classe',stats.classification],[stats.attackBasis==='base'?'ATQ base':'ATQ',stats.attack],[stats.attackBasis==='base'?'ATQM base':'ATQM',stats.magicAttack],['RES',stats.res],['MRES',stats.mres],['EXP base do monstro',stats.expBase],['EXP classe do monstro',stats.expJob],['ID LATAM',stats.id]].filter(([,v])=>v!=null&&v!==''):[];
  const attributes=stats?[['FOR',stats.str],['AGI',stats.agi],['VIT',stats.vit],['INT',stats.int],['DES',stats.dex],['SOR',stats.luk],['Alcance (células)',stats.range]].filter(([,v])=>v!=null):[];
  const behavior=Array.isArray(stats?.behavior)?stats.behavior:[];
  const skills=Array.isArray(stats?.skills)?stats.skills:[];
  const aggression=behavior.find(v=>['Agressivo','Passivo','Enfurecido'].includes(v));
  const statsGrid=rows=>'<dl class="combat-stats">'+rows.map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(typeof value==='number'?number(value):value)+'</dd></div>').join('')+'</dl>';
  const advanced=(attributes.length||behavior.length)?'<details class="combat-subsection"><summary>Atributos e comportamento</summary><div class="combat-subsection-body">'+(attributes.length?statsGrid(attributes):'')+(behavior.length?'<div class="combat-behavior">'+behavior.map(b=>'<span class="combat-hint behavior">'+esc(b)+'</span>').join('')+'</div>':'')+(stats.detailSource?'<p class="combat-legend">'+externalLink(stats.detailSource,'Fonte dos atributos e comportamento')+'</p>':'')+'</div></details>':'';
  const skillSection=skills.length?'<details class="combat-subsection"><summary>Habilidades registradas · '+skills.length+'</summary><div class="combat-subsection-body"><ul class="combat-skills">'+skills.map(skill=>'<li>'+esc(skill.name)+'</li>').join('')+'</ul><p class="combat-legend">Lista de habilidades documentadas, não garante uso em toda luta nem cobertura completa. Nomes mantidos conforme a fonte.</p>'+externalLink(stats.skillsSource,'Fonte das habilidades')+'</div></details>':stats?.skillsStatus==='unpublished'?'<p class="combat-legend">A fonte LATAM não publica dados de habilidades para este ID. Isso não significa que o monstro não tenha habilidades. '+externalLink(stats.skillsEvidence,'Consultar fonte')+'</p>':stats?'<p class="combat-legend">Habilidades individuais ainda não confirmadas.</p>':'';
  return '<details class="combat-card"><summary>'+thumbnail+'<span class="combat-title">'+esc(info.name)+(info.element?' <span class="objective-element" data-element="'+esc(norm(info.element))+'">'+esc(info.element)+' '+esc(info.level||'')+'</span>':'')+'</span><span class="combat-hints">'+monsterCombatHint(info)+(aggression?'<span class="combat-hint behavior">'+esc(aggression)+'</span>':'')+'</span></summary>'+
    '<div class="combat-content">'+(fields.length?statsGrid(fields):'<p class="combat-legend">Atributos individuais (HP, raça, tamanho e defesas) ainda não registrados.</p>')+
    (attacks.length?'<div class="combat-grid" aria-label="Dano recebido por elemento de ataque">'+attacks.map(({attack,value})=>'<div class="combat-cell" data-effect="'+esc(norm(combatEffect(value)))+'"><span>'+esc(attack)+'</span><b>'+value+'%</b><small>'+combatEffect(value)+(value>0&&value!==100?' · '+(value>100?'+':'')+(value-100)+'%':'')+'</small></div>').join('')+'</div><p class="combat-legend">100% = dano normal; 0% = imunidade elemental. Valores antes dos demais modificadores de dano. Não incluem imunidades específicas de habilidades ou estados.</p>':'<p class="combat-legend">Não há dados elementais suficientes confirmados para este alvo. Nenhum multiplicador presumido.</p>')+
    advanced+skillSection+renderMonsterDrops(stats?.id,false,true)+renderKnownMapDrops(stats?.id)+(stats?.sourceNote?'<p class="combat-legend">'+esc(stats.sourceNote)+'</p>':'')+'<div class="source-list">'+[stats?externalLink(stats.source,'Ficha LATAM'):info.elementSource?externalLink(info.elementSource,'Propriedade do alvo'):null,row?externalLink(row.source,'Multiplicadores LATAM'):null,stats?.classificationSource?externalLink(stats.classificationSource,stats.expSource===stats.classificationSource?'Fonte da EXP e classificação':'Fonte da classificação'):null,stats?.expSource&&stats.expSource!==stats.classificationSource?externalLink(stats.expSource,'Fonte da EXP'):null].filter(Boolean).join(' · ')+'</div></div></details>';
}
// A campaign can contain an event variant with the same name as an Eden mob.
// Only exact LATAM numeric identities may share the combat profile.
function entityCombatCards(entities){
  const targets=new Map((entities||[]).filter(v=>v.kind==='mob'&&Number.isInteger(v.id)&&v.id>0).map(v=>[v.id,v]));
  if(!targets.size)return '';
  const known=new Map(Object.values(db?.monsterProfiles||{}).map(p=>[p.id,p]));
  const cards=[];
  for(const [id,v] of targets){
    const p=db?.campaignMonsterProfiles?.[id]||known.get(id);
    if(p&&p.id===id)cards.push(renderCombatCard(combatInfo(v.name,p.element,p.elementLevel,p,p.source)));
  }
  return cards.length?'<div class="combat-panel" aria-label="Ficha de combate dos monstros da etapa">'+cards.join('')+'</div>':'';
}
function collectionSourcePanel(q){
  const rows=(q.collectionSources||[]).map(c=>{
    const p=db?.campaignMonsterProfiles?.[c.mobId];if(!p)return '';
    const image=populationImage(p);
    const questDrop=c.method==='quest';
    const rate=questDrop?'Item de missão · inserção direta no inventário · '+(c.alternatePercent!=null?'ficha #'+c.questId+': '+number(c.percent)+'% · guia: '+number(c.alternatePercent)+'%':'guia: '+number(c.percent)+'%')+' · taxa ativa não confirmada':'Drop base: '+number(c.percent)+'%';
    const alreadyHunted=q.objectives.some(o=>o.mobIds?.includes(c.mobId));
    return '<div class="combat-support"><small>'+esc(p.name)+' · '+esc(rate)+' · '+esc(db.mapLabels?.[c.map]||c.map)+' · '+(alreadyHunted?'também alvo da caçada':'não é objetivo de abates')+'</small>'+(alreadyHunted?'':renderCombatCard(combatInfo(p.name,p.element,p.elementLevel,p,p.source),image||'<small class="muted">Imagem pendente</small>'))+externalLink(c.source,questDrop?(c.alternateSource?'Ficha do item de missão':'Guia comunitário LATAM'):'Fonte LATAM do drop')+(c.alternateSource?' · '+externalLink(c.alternateSource,'Guia comunitário LATAM'):'')+(c.questEvidence?' · '+externalLink(c.questEvidence,'Ficha da missão #'+c.questId):'')+'</div>';
  }).filter(Boolean);
  return rows.length?'<section class="combat-panel"><h3>Monstros que fornecem os itens</h3>'+rows.join('')+'</section>':'';
}
function monsterCombatPanel(quest){
  const targets=new Map();
  for(const o of (quest.weeklyGuide?displayObjectives(quest):F.questCombatObjectives(quest,db)))if(monsterCombatInfo(o))targets.set(o.target,o);
  if(!targets.size)return '';
  return '<section class="combat-panel" aria-label="Fraquezas e resistências"><h3>Fraquezas e resistências</h3><p class="muted">Escolha o elemento de ataque. Abra o monstro para ver os dez multiplicadores e os atributos disponíveis.</p>'+[...targets.values()].map(monsterCombatCard).join('')+'</section>';
}
// The same verified objective images are also used in compact related-hunt
// and Booster rows. Keep text even when the individual image is missing.
// Direct board references, independent of the access campaign.
function boardSupportMonsters(names){
  return '<div class="compact-objectives">'+[...new Set(names)].map(name=>{
    const img=monsterThumbnail({action:'caçar',target:name});
    const o={action:'caçar',target:name};const info=monsterCombatInfo(o);
    return '<div class="combat-support"><span class="compact-objective">'+img+'<span>'+esc(name)+(!img?' <small class="muted">· imagem pendente</small>':'')+'</span></span>'+(info?.attacks.length?monsterCombatCard(o):'')+'</div>';
  }).join('')+'</div>';
}
function boardDropVisuals(q){
  const rows=q.objectives.filter(o=>o.action!=='caçar'&&db.dropRelations?.[o.target]?.monsters?.length);
  if(!rows.length)return '';
  return '<details class="map-section board-drop-visuals"><summary>Monstros que fornecem os itens</summary>'+rows.map(o=>{
    const rel=db.dropRelations[o.target];
    return '<div class="map-section"><strong>'+esc(o.target)+'</strong>'+boardSupportMonsters(rel.monsters)+externalLink(rel.source,'Fonte do drop')+'</div>';
  }).join('')+'</details>';
}
// Exact map+ID roster. The map population is informational, not a new quest objective.
function boardMapMonsterImage(v){
  const imported=privateVisualThumbnail('mob',v.id,v.name);
  if(imported)return imported;
  const path=v.imagePath;
  return typeof path==='string'&&/^assets\/(?:mobs\/[a-z0-9-]+|episode-visuals\/mob-\d+)\.png$/.test(path)?'<img class="monster-thumbnail" src="'+esc(visualAssetSrc(path))+'" alt="'+esc(v.name)+'" width="56" height="56" loading="lazy" decoding="async">':'';
}
function boardMapRoster(code){
  const roster=db?.boardMapMonsters?.[code];if(!roster)return '';
  return '<section class="map-section board-map-roster" data-board-roster="'+esc(code)+'"><h4>'+esc(db.mapLabels?.[code]||code)+'</h4><div class="combat-panel">'+roster.entries.map(v=>{
    const img=boardMapMonsterImage(v),info=combatInfo(v.name,v.element,v.elementLevel,v,roster.source);
    return renderCombatCard(info,img||'<small class="muted">Imagem pendente</small>');
  }).join('')+'</div><small class="muted">População documentada do mapa, usada nos filtros de missões com abates genéricos; cada espécie pode não contar para a missão. '+externalLink(roster.source,'Fonte LATAM do mapa')+'</small></section>';
}
function boardMapMonsterVisuals(q){
  if(q.agencyGuide)return accessPopulationPanel({maps:q.maps});
  const maps=q.maps.filter(m=>Array.isArray(db.mapMonsters?.[m])&&db.mapMonsters[m].length);
  if(!maps.length)return '';
  if(q.board==='130+'&&maps.some(m=>db.boardMapMonsters?.[m])){
    const total=new Set(maps.flatMap(m=>(db.boardMapMonsters?.[m]?.entries||[]).map(v=>v.id))).size;
    return '<details class="map-section board-map-monsters"><summary>Monstros do mapa · '+total+' fichas de combate</summary>'+maps.map(boardMapRoster).join('')+'</details>';
  }
  return '<details class="map-section board-map-monsters"><summary>Monstros registrados nos mapas</summary>'+maps.map(m=>'<div class="map-section"><strong>'+esc(db.mapLabels?.[m]||m)+'</strong>'+boardSupportMonsters(db.mapMonsters[m])+'</div>').join('')+'</details>';
}
function boardNpcVisuals(q){
  if(!q.npcCoord||q.repeat)return '';
  const special=q.npc==='Monstrólogo'&&q.npcCoord==='moc_para01 16 33';
  const coord=special?'moc_para01 18/35':q.npcCoord;
  if((q.regionalNpcCoords||[]).includes(coord.replace(/^(\S+) (\d+) (\d+)$/,'$1 $2/$3')))return '';
  return '<div class="map-section board-npc-visuals"><div class="map-section-heading"><span>Solicitante / modo história</span></div><div class="map-line">'+gitVisualThumbnail('map',coord.split(' ')[0],coord.split(' ')[0])+mapButton(coord)+'</div>'+(npcReferenceLink(coord)||'<span>'+esc(q.npc||coord)+' · Imagem pendente</span>')+(special?'<small>Quadro das Missões Especiais em 16/33; Monstrólogo em 18/35.</small>':'')+'</div>';
}
function compactObjectiveSummary(objectives){
  return '<div class="compact-objectives">'+(objectives||[]).map(o=>'<span class="compact-objective">'+monsterThumbnail(o)+'<span>'+esc((o.count!=null?number(o.count)+' × ':'')+o.target)+'</span></span>').join('')+'</div>';
}
document.addEventListener('error',ev=>{
  if(ev.target?.classList?.contains('monster-thumbnail')){
    ev.target.hidden=true;
    if(window.EdenGitVisuals?.supported()&&!ev.target.nextElementSibling?.classList?.contains('git-visual-error')){
      const note=document.createElement('small');note.className='git-visual-error';note.textContent='Imagem indisponível';ev.target.after(note);
    }
  }
},true);
function monsterReferenceLinks(q) {
  const refs=db.monsterReferences;
  if(!refs)return '';
  const targets=(q.weeklyGuide?displayObjectives(q):F.questCombatObjectives(q,db)).filter(o=>o.action==='caçar'&&!o.anyMonster&&o.target!=='Monstros do mapa'&&!monsterThumbnail(o));
  const links=targets.map(o=>{
    const target=o.target;if(o.weeklyBossId)return externalLink('https://latamro.com/monstro/'+o.weeklyBossId+'/',target);if(o.mobIds?.length===1)return externalLink('https://latamro.com/monstro/'+o.mobIds[0]+'/',target);
    const ref=Object.prototype.hasOwnProperty.call(refs,target)?refs[target]:null;
    if(!ref||!Number.isInteger(ref.id)||ref.id<=0||typeof ref.url!=='string')return '';
    const validURL=new RegExp('^https://(?:ragnaplace\\.com/(?:pt|en|es)/ro/latam/mob/'+ref.id+'(?:/[a-z0-9-]+)?/?|latamro\\.com/monstro/'+ref.id+'/?)$');
    return validURL.test(ref.url)?externalLink(ref.url,target):'';
  }).filter(Boolean);
  return links.length?'<p class="monster-reference">Imagem pendente · Ficha e imagem online: '+[...new Set(links)].join(' · ')+'</p>':'';
}

// Source-site consultation is intentional navigation, not a downloaded asset.
// Existing local imagery takes priority; no unverified external image requests.
function pendingItemLinks(q){
  const refs=db?.itemReferences||{};
  const targets=[...new Set(q.objectives.filter(o=>o.action!=='caçar'&&!monsterThumbnail(o)).map(o=>o.target))];
  const links=targets.map(name=>{
    const r=Object.prototype.hasOwnProperty.call(refs,name)?refs[name]:null;
    if(!r||!Number.isInteger(r.id)||r.id<1||typeof r.url!=='string')return '';
    const expected=new RegExp('^https://ragnaplace\\.com/(?:pt|en|es)/ro/latam/item/'+r.id+'(?:/[a-z0-9-]+)?/?$');
    return expected.test(r.url)?externalLink(r.url,name):'';
  }).filter(Boolean);
  return links.length?'<p class="monster-reference">Itens com imagem pendente · Ficha online: '+links.join(' · ')+'</p>':'';
}
function pendingMapLink(code){
  if(!/^[a-z0-9_]{1,40}$/.test(code)||gitVisualThumbnail('map',code,code))return '';
  const url=db?.mapLinks?.[code];
  if(typeof url!=='string')return '';
  const expected=new RegExp('^https://(?:latamro\\.com/mapa/'+code+'/?|ragnaplace\\.com/(?:pt|en|es)/(?:ro/latam|laro-pt)/map/'+code+'(?:/[a-z0-9-]+)?/?)$');
  return expected.test(url)?externalLink(url,'Ver mapa online'):'';
}

function missionDetails(q,imageCredit=''){
  const e=entry(q),id=esc(q.id),access=q.access,mapSourced=q.mapEvidence==='source';
  const aliases=q.objectives.flatMap(o=>Array.isArray(o.aliases)&&o.aliases.length?[o.target+': '+o.aliases.join(', ')]:[]);
  const links=q.maps.map(m=>externalLink(db.mapLinks?.[m],db.mapLabels?.[m]||m)).filter(Boolean);
  const elementSources=[...new Set(q.objectives.map(o=>o.elementSource).filter(Boolean))].map(v=>externalLink(db.sources[v]||v,'Fonte do elemento')).filter(Boolean);
  return '<strong>Acesso</strong>'+accessTag(q)+'<p>'+esc(access.note||'Requisito não documentado. Confirme no jogo.')+'</p>'+
    accessReference(access)+
    (q.npc&&!q.npcCoord?'<strong>Solicitante / modo história</strong><p>'+esc(q.npc)+'</p>':'')+
    '<strong>Confiabilidade do mapa</strong><p>'+(!q.maps.length?'O catálogo não registrou um mapa válido para esta missão. Confira fontes e a placa no jogo.':mapSourced?'Mapa registrado em fonte consultada. A citação não confirma, por si só, todos os objetivos ou regras de acesso do Nidhogg.':'Mapa sugerido por associação de monstros ou área. Verifique a presença dos objetivos no LATAM.')+'</p>'+
    (links.length?'<strong>Referências de mapa</strong><div class="source-list">'+links.join(' · ')+'</div>':'')+
    (q.objectiveEvidence?'<strong>Confiabilidade dos objetivos</strong><p>'+esc(q.objectiveEvidence==='client'?'Descrição do cliente PT-LATAM encontrada. Confira nomes, quantidades e eventuais divergências com o contador da missão.':'Objetivos de referência comunitária; confirme na placa.')+'</p>':'')+
    (elementSources.length?'<strong>Propriedades dos alvos</strong><p>Elementos consultados em base de dados LATAM.</p><div class="source-list">'+elementSources.join(' · ')+'</div>':'')+

    (aliases.length?'<strong>Outros nomes dos alvos</strong><p>'+esc(aliases.join(' · '))+'</p>':'')+
    '<strong>Fontes da ficha</strong><div class="source-list">'+(sourceLinks(q)||'<span class="muted">Sem referência específica.</span>')+'</div>'+imageCredit+
    (e.selected?'<button class="secondary danger mini-btn" data-action="remove" data-id="'+id+'">Remover da rota e zerar progresso</button>':'')+'';
}
function card(q,forceOpen=false,rewardKind='base',sheet=false) {
  const e=entry(q), s=status(q), id=esc(q.id), expandedRow=forceOpen||(getPrefs().missionPresentation==='inline'&&openMissions.has(q.id));
  const complete=q.objectives.filter((_,i)=>e.checks.includes(i)).length, locked=q.level>profile().level;
  const activeContext=view==='catalog'&&(!sheet||sheetStack.length===1)?filterContext:null;
  const compatibleMaps=q.maps.filter(m=>!activeContext?.sets.maps.size||activeContext.sets.maps.has(m));
  const previewMap=activeContext?.f.nearMap?compatibleMaps.slice().sort((a,b)=>(activeContext.distances.get(a)??Infinity)-(activeContext.distances.get(b)??Infinity))[0]:compatibleMaps[0];
  const chosenMap=previewMap||q.maps[0];
  const matchingHuntMaps=compatibleMaps.filter(m=>!activeContext?.f.nearMap||activeContext.distances.has(m));
  const relatedHunts=F.relatedHunts(q,activeContext?.hunts||F.huntIndex(db),matchingHuntMaps);
  const eligibleHunts=relatedHunts.filter(h=>h.level<=profile().level).length;
  const relations=F.relatedMissions(q,F.relationIndex(db),matchingHuntMaps);
  const mapPreview=chosenMap?(db.mapLabels?.[chosenMap]||chosenMap)+(q.maps.length>1?' +'+(q.maps.length-1):''):'Mapa a confirmar';
  const nearDistance=activeContext?.f.nearMap?F.distance(q,activeContext):null;
  const targetPreview=displayObjectives(q).slice(0,2).map(o=>(o.count!=null?number(o.count)+' × ':'')+o.target).join(' · ')+(q.objectives.length>2?' · +'+(q.objectives.length-2):'');
  const selection=!sheet&&selectionMode&&['catalog','plan'].includes(view)?'<label class="select-mission"><input type="checkbox" data-action="pick-mission" data-id="'+id+'" '+(selectedIds.has(q.id)?'checked':'')+'><span>Selecionar '+esc(q.name)+'</span></label>':'';
  const start=sheet?'<article class="quest sheet-quest" data-sheet-quest="'+id+'" data-mission-state="'+s+'">':'<article class="quest compact-quest '+(s==='delivered'?'done ':'')+(expandedRow?'expanded':'')+'" data-quest="'+id+'" data-mission-state="'+s+'" aria-labelledby="title-'+id+'">'+selection+
    '<button type="button" class="quest-toggle" id="quest-toggle-'+id+'" data-action="mission-toggle" data-id="'+id+'" aria-expanded="'+expandedRow+'" '+(getPrefs().missionPresentation==='sheets'?'aria-haspopup="dialog"':'aria-controls="quest-body-'+id+'"')+'>'+
      '<span class="mini-plaque mission-plaque"><small>NV.</small><strong>'+q.level+'</strong></span>'+
      '<span class="quest-preview"><strong id="title-'+id+'">'+(favorite(q)?'<span class="favorite-mark" aria-label="Favorita">★ </span>':'')+esc(q.name)+'</strong><span class="quest-preview-target">'+esc(targetPreview)+'</span><span class="quest-preview-map">'+esc(mapPreview)+(Number.isFinite(nearDistance)?' · '+(nearDistance===0?'Mesmo mapa':nearDistance+' conexão(ões)'):'')+'</span>'+(relatedHunts.length?'<span class="hunt-indicator">＋ '+relatedHunts.length+' '+(relatedHunts.length===1?'caçada extra':'caçadas extras')+(eligibleHunts<relatedHunts.length?' · '+eligibleHunts+' no nível':'')+'</span>':relations.length?'<span class="hunt-indicator">＋ '+relations.length+' miss'+(relations.length===1?'ão relacionada':'ões relacionadas')+'</span>':q.repeat?'<span class="hunt-indicator">'+(q.repeat.frequency==='weekly'?'Semanal':'Diária')+(q.kind==='sjm'?' · Água Mineral':'')+'</span>':'')+'</span>'+
      '<span class="quest-preview-meta">'+statusChip(q,s)+'<span class="quest-preview-xp">'+(rewardKind==='job'?number(q.xpJob)+' XP classe':number(q.xpBase)+' XP base')+'</span>'+(e.selected?'<span class="quest-preview-progress">'+(e.delivered?'Entregue':complete+'/'+q.objectives.length+' objetivos')+'</span><span class="quest-mini-progress" aria-hidden="true"><i style="width:'+(100*(e.delivered?1:complete/Math.max(1,q.objectives.length)))+'%"></i></span>':'')+'</span>'+
      '<span class="disclosure-chevron" aria-hidden="true"></span>'+
      (locked?'<span class="level-warning"><strong>Indisponível para seu nível</strong><small>Seu nível: '+profile().level+' · Requer nível '+q.level+'</small></span>':'')+'</button>';
  if(!expandedRow)return start+'<div id="quest-body-'+id+'" hidden></div></article>';
  const act=s==='available'?(locked?'Planejar para depois':'Aceitar missão'):s==='working'?'Concluir todos':s==='ready'?'Marcar entregue':q.repeat?'Iniciar novo ciclo':'Reabrir missão';
  const checkedCount=q.objectives.filter((_,i)=>e.checks.includes(i)).length;
  const nums=displayObjectives(q).map((o,i)=>'<label class="obj-row '+(e.checks.includes(i)?'checked':'')+'"><input type="checkbox" class="objective-check" data-action="objective" data-id="'+id+'" data-index="'+i+'" '+(e.checks.includes(i)?'checked':'')+' '+(e.delivered||weeklyNeedsChoice(q)||(q.weeklyGuide&&locked)?'disabled':'')+'>'+monsterThumbnail(o)+'<span class="obj-text"><span class="verb">'+esc(o.action)+'</span> <b>'+(o.count==null?'':number(o.count)+' × ')+esc(o.target)+'</b>'+(o.count==null?' <span class="unknown-count">Quantidade a confirmar</span>':'')+(o.element?'<span class="objective-element" data-element="'+esc(norm(o.element))+'"> '+esc(o.element)+(o.elementLevel?' '+esc(o.elementLevel):'')+'</span>':'')+(o.note?'<span class="objective-note">'+esc(o.note)+'</span>':'')+'</span></label>'+ (o.npcCoord?'<div class="map-line">'+mapButton(o.npcCoord)+'</div>'+npcReferenceLink(o.npcCoord):'')).join('');
  const imageCredit=nums.includes('class="monster-thumbnail"')?'<p class="monster-credit">© Gravity Co., Ltd. &amp; Lee MyoungJin(studio DTDS). All Rights Reserved. Published by GungHo Online Entertainment, Inc. Reutilização e redistribuição proibidas. · '+externalLink('https://ragnarokonline.gungho.jp/support/play-manner/copyright.html','Créditos e condições de uso')+'</p>':'';
  const access=q.access;
  const mapSourced=q.mapEvidence==='source';
  const mapBadge=!q.maps.length?'Mapa não localizado':mapSourced?'Mapa citado em fonte':'Mapa sugerido · confirme no jogo';
  const expanded=openDetails.has(q.id);
  const title=q.board==='130+'?'Placa avançada · '+q.group:q.group+' · '+(boardLabels[q.board]||q.board);
  const review=[q.reviewNote,q.note,q.guideNote].filter(x=>typeof x==='string'&&x.trim()).join(' ');


  return start+'<div class="quest-body" id="'+(sheet?'sheet-':'')+'quest-body-'+id+'">'+
    '<div class="quest-context"><span>'+esc(title)+'</span></div>'+
    '<div class="obj-list" role="group" aria-label="Objetivos de '+esc(q.name)+'"><div class="obj-summary"><span>Objetivos</span><span>'+(e.delivered&&checkedCount<q.objectives.length?'Entrega registrada':checkedCount+' de '+q.objectives.length)+'</span></div>'+weeklyChoice(q)+nums+monsterReferenceLinks(q)+pendingItemLinks(q)+'</div>'+monsterCombatPanel(q)+collectionSourcePanel(q)+
    '<div class="map-section"><div class="map-section-heading"><span>'+(q.kind==='delivery'?'Local da entrega':'Mapa'+(q.maps.length>1?'s':''))+'</span><span class="evidence '+(mapSourced?'sourced':'suggested')+'">'+esc(mapBadge)+'</span></div><div class="map-line">'+(q.maps.length?q.maps.map(m=>gitVisualThumbnail('map',m,db.mapLabels?.[m]||m)+mapButton(m)+(sheet?'<button class="sheet-map-open" data-action="sheet-map" data-id="'+id+'" data-map="'+esc(m)+'">Ver mapa ›</button>':'')+pendingMapLink(m)).join(''):'<span class="muted">Mapa a confirmar</span>')+'</div></div>'+
    '<div class="access-row">'+accessTag(q)+'</div>'+(q.board==='130+'?boardMapMonsterVisuals(q):'')+
    (review?'<p class="review-note">'+esc(review)+'</p>':'')+
    '<dl class="rewards"><div><dt>XP base</dt><dd>'+number(q.xpBase)+'</dd></div><div><dt>XP classe</dt><dd>'+number(q.xpJob)+'</dd></div>'+(q.coins?'<div class="coin"><dt>Moedas do Éden</dt><dd>'+number(q.coins)+'</dd></div>':'')+'</dl>'+
    (displayRewards(q).length?'<div class="episode-visuals" aria-label="Itens de recompensa">'+displayRewards(q).map(item=>{const image=dropItemImage(item);return '<span class="episode-visual">'+image+'<span>'+number(item.count)+' × '+esc(item.name)+'<small>Recompensa da missão'+(!image?' · Imagem pendente':'')+'</small>'+(!image?externalLink('https://ragnaplace.com/pt/ro/latam/item/'+item.id,'Ver ficha online'):'')+'</span></span>';}).join('')+'</div>':'')+
    '<div class="actions"><button class="'+(s==='delivered'||(s==='available'&&locked)?'secondary':'primary')+'" data-action="advance" data-id="'+id+'" '+(s==='working'&&weeklyNeedsChoice(q)?'disabled':'')+'>'+act+'</button><button class="secondary favorite-button" data-action="favorite" data-id="'+id+'" aria-pressed="'+Boolean(favorite(q))+'">'+(favorite(q)?'★ Favorita':'☆ Favoritar')+'</button><button class="secondary" data-action="'+(sheet?'sheet-details':'detail')+'" data-id="'+id+'" '+(sheet?'aria-haspopup="dialog"':'aria-expanded="'+expanded+'" aria-controls="details-'+id+'"')+'>'+(sheet?'Acesso e detalhes ›':expanded?'Fechar detalhes':'Detalhes')+'</button></div>'+
    relatedHuntPanel(q,relations,matchingHuntMaps,chosenMap)+
    (q.regionalNpcCoords?.length?'<div class="map-section"><div class="map-section-heading"><span>NPCs da história regional</span></div><p class="muted">'+esc(q.regionalNote||'')+'</p>'+q.regionalNpcCoords.map(coord=>'<div class="map-line">'+mapButton(coord.replace('/',' '))+'</div>'+npcReferenceLink(coord)).join('')+(q.regionalObjects||[]).map(regionalObjectVisual).join('')+'</div>':'')+
    (q.regionalTargetCoords?.length?'<details class="map-section"><summary>Pontos de interação · '+esc(db.npcReferences?.[q.regionalTargetCoords[0]]?.name||'Alvos regionais')+' ('+q.regionalTargetCoords.length+')</summary>'+q.regionalTargetCoords.map(coord=>'<div class="map-line">'+mapButton(coord.replace('/',' '))+'</div>'+npcReferenceLink(coord)).join('')+'</details>':'')+
    boardNpcVisuals(q)+boardDropVisuals(q)+(q.board==='130+'?'':boardMapMonsterVisuals(q))+repeatInfo(q)+
    (sheet?'':'<div class="details" id="details-'+id+'" '+(expanded?'':'hidden')+'>'+missionDetails(q,imageCredit)+'</div>')+'</div></article>';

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
    if(order==='efficiency')return (routeAPI()?.efficiency(b)?.ratio??-1)-(routeAPI()?.efficiency(a)?.ratio??-1)||alpha(a,b);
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
  const scoped=selectedBoards(p),list=scoped.length?missionBoards.filter(b=>scoped.includes(b)):missionBoards;
  const visible=list.filter(b=>groups.has(b)||(!p.query&&!p.exact&&!F.count(p.facets)&&!p.favoritesOnly));
  if(p.sort==='proximity'&&p.facets.nearMap)visible.sort((a,b)=>Math.min(...(groups.get(a)||[]).map(q=>F.distance(q,filterContext)))-Math.min(...(groups.get(b)||[]).map(q=>F.distance(q,filterContext))));
  return '<div class="board-list">'+visible.map(b=>{
    const order=boardSort(b), rows=sortBoardRows(groups.get(b)||[],order), all=db.quests.filter(q=>q.board===b), eligible=rows.filter(q=>q.level<=profile().level&&status(q)==='available').length;
    const active=all.filter(q=>entry(q).selected&&status(q)!=='delivered').length, unavailable=rows.filter(q=>q.level>profile().level).length;
    const allAvailable=bulkCandidates('board',b).length, filteredScope=Boolean(p.query||p.exact||F.count(p.facets)||p.favoritesOnly);
    const open=openBoards.has(b), key=missionBoards.indexOf(b), recommended=b===recommendedBoard(), pageKey='board:'+b;
    const rewardKind=(order==='general'?p.sort:order).startsWith('job')?'job':'base';
    const title=plaqueLabel(b);
    return '<section class="board-accordion'+(open?' expanded':'')+(recommended?' recommended-board':'')+'" data-board-tone="'+key+'">'+
      '<button type="button" class="board-toggle" id="board-toggle-'+key+'" data-action="board-toggle" data-key="'+esc(b)+'" aria-expanded="'+open+'" aria-controls="board-body-'+key+'">'+
      '<span class="mini-plaque board-plaque'+(db.boardReferences?.[b]&&referenceThumbnail(db.boardReferences[b],'boards')?' visual-plaque':'')+'" aria-hidden="true">'+(db.boardReferences?.[b]?referenceThumbnail(db.boardReferences[b],'boards'):'')+'<strong>▤</strong></span>'+
      '<span class="board-preview"><strong>'+esc(title)+'</strong><small>'+(rows.length===0?all.length+' no catálogo · 0 disponíveis':eligible===rows.length?rows.length+' disponíveis':rows.length+' missões · '+eligible+' novas')+(active?' · '+active+' na rota':'')+'</small>'+(unavailable?'<small class="board-level-warning">'+unavailable+' '+(unavailable===1?'indisponível':'indisponíveis')+' para seu nível</small>':'')+'</span>'+
      (recommended?'<span class="board-recommended">Seu nível</span>':'')+'<span class="disclosure-chevron" aria-hidden="true"></span></button>'+
      '<div class="board-body" id="board-body-'+key+'" '+(open?'':'hidden')+'>'+(open?boardReferenceLink(b)+
        (rows.length?'<div class="board-body-tools"><label class="board-sort-control" for="board-sort-'+key+'"><span>Ordenar</span><select id="board-sort-'+key+'" data-action="board-sort" data-key="'+esc(b)+'" aria-label="Ordenar missões de '+esc(plaqueLabel(b))+'">'+options(boardSortOptions,order)+'</select></label><div class="board-batch-actions">'+(filteredScope?'<button class="primary" data-action="accept-board-filtered" data-key="'+esc(b)+'" '+(!eligible?'disabled':'')+'>Aceitar filtradas · '+eligible+'</button>':'')+'<button class="'+(filteredScope?'secondary':'primary')+'" data-action="accept-board" data-key="'+esc(b)+'" '+(!allAvailable?'disabled':'')+'>'+ (filteredScope?'Placa inteira':'Aceitar placa')+' · '+allAvailable+'</button></div></div>'+pager(pageKey,rows)+'<div class="mission-list" role="list" aria-label="Missões de '+esc(plaqueLabel(b))+'">'+pageOf(pageKey,rows).rows.map(q=>'<div class="mission-list-item" role="listitem">'+card(q,false,rewardKind)+'</div>').join('')+'</div>'+pager(pageKey,rows):'<p class="board-empty">Nenhuma missão para o nível ou filtros atuais. Selecione “Todos os níveis” para planejar outras missões.</p>'):'')+'</div></section>';
  }).join('')+'</div>';
}
function maybeRevealMatchingBoard(quests) {
  const p=getPrefs(), matching=[...new Set(quests.map(q=>q.board))];
  if((p.query.trim()||p.exact||p.board!=='Todas'||F.count(p.facets))&&matching.length===1)expandItem(openBoards,matching[0],p.boardLimit);
  else if((p.query.trim()||p.rangeMode&&F.hasLevelRange(p.facets))&&matching.length>1&&!matching.some(b=>openBoards.has(b)))expandItem(openBoards,matching[0],p.boardLimit);
}
function disclosureControls() {
  const p=getPrefs(), choices=max=>[['0','Sem limite'],...Array.from({length:max},(_,i)=>[String(i+1),String(i+1)])];
  return '<div class="disclosure-controls"><label class="filter-label">Placas abertas<select id="board-limit" aria-label="Quantidade de placas abertas">'+options(choices(boards.length-1),String(p.boardLimit))+'</select></label>'+
    '<label class="filter-label">Missões / etapas abertas<select id="mission-limit" aria-label="Quantidade de missões ou etapas abertas">'+options(choices(20),String(p.missionLimit))+'</select></label><label class="filter-label">Itens por página<select id="page-size">'+options([['6','6 · Compacta'],['12','12 · Padrão'],['24','24'],['0','Todas']],String(p.pageSize))+'</select></label><label class="filter-label">Densidade<select id="density">'+options([['compact','Compacta'],['standard','Padrão'],['comfortable','Confortável']],p.density)+'</select></label><label class="filter-label">Tema<select id="theme">'+options([['dark','Escuro'],['light','Claro'],['auto','Automático']],p.theme)+'</select></label><label class="filter-label">Lista do catálogo<select id="list-mode">'+options([['boards','Por placas'],['list','Lista contínua']],p.listMode)+'</select></label><label class="filter-label">Abrir missões<select id="mission-presentation">'+options([['sheets','Janelas sobrepostas'],['inline','Expandir na lista']],p.missionPresentation)+'</select></label></div><p class="display-help">'+(p.missionPresentation==='sheets'?'Missões abrem em telas separadas; o limite continua válido para as etapas expansíveis.':'Ao atingir o limite, a abertura mais antiga fecha. Sem limite, todas permanecem abertas.')+'</p>';
}
function displayOptions() {
  const p=getPrefs(), label=n=>n===0?'∞':String(n);
  return '<details class="display-options" '+(displayOpen?'open':'')+'><summary><span>Exibição</span><span class="disclosure-count">'+label(p.boardLimit)+(p.boardLimit===1?' placa':' placas')+' · '+(p.missionPresentation==='sheets'?'Janelas':label(p.missionLimit)+(p.missionLimit===1?' missão':' missões'))+'</span></summary>'+disclosureControls()+'</details>';
}
function options(opts,val) {
  return opts.map(([key,label])=>'<option value="'+esc(key)+'" '+(key===val?'selected':'')+'>'+esc(label)+'</option>').join('');
}
function boardName(b) {return boardLabels[b]||b}
function activeAdvanced(p) {return F.count(p.facets)+Number(p.board!=='Todas');}
function plaqueLabel(b) {return b==='130+'?'Placa avançada · 130–190+':boardLabels[b]||'Placa '+b}
function recommendedBoard() {
  const l=profile().level;
  return l>=130?'130+':l>=120?'120–140':l>=100?'100–110':l>=70?'70–99':l>=40?'40–69':'1–39';
}
function openBoard(b,{query='',keepQuery=false}={}) {
  if(!boards.includes(b))return;
  const changed=state.prefs.board!==b||state.prefs.facets.boards.length;
  state.prefs.board=b;state.prefs.facets.boards=[];
  if(changed){for(const key of pages.keys())if(key.startsWith('board:'))pages.delete(key);if(!keepQuery)state.prefs.query='';}
  if(query)state.prefs.query=query;
  if(b!=='Todas')expandItem(openBoards,b,state.prefs.boardLimit);else{openBoards.clear();maybeRevealMatchingBoard(filtered());}
  visibleLimit=48;persist();switchView('catalog');
}
function quickLevelOptions(p) {
  return options([['eligible','Até nv. '+profile().level],['','Todos os níveis'],['range','Intervalo de níveis'],...(p.facets.levels.length?[['multi',p.facets.levels.length+' níveis selecionados']]:[]),...facetIndex.levels.map(o=>[o.value,o.label])],p.rangeMode?'range':p.facets.levels.length?'multi':p.exact||(p.eligible?'eligible':''));
}
function levelRangeLabel(f){
  return f.minLevel&&f.maxLevel?'Nv. '+f.minLevel+'–'+f.maxLevel:f.minLevel?'Nv. '+f.minLevel+' ou mais':f.maxLevel?'Até nv. '+f.maxLevel:'Todos os níveis';
}
function levelRangeError(f){return f.minLevel&&f.maxLevel&&Number(f.minLevel)>Number(f.maxLevel)?'O nível mínimo não pode ser maior que o máximo.':'';}
function levelRangeFields(p){
  return '<div id="level-range" class="level-range" '+(!p.rangeMode?'hidden':'')+'><div class="level-range-fields">'+
    '<label class="filter-label">Nível mínimo<input type="number" inputmode="numeric" min="1" max="300" step="1" id="level-min" value="'+esc(p.facets.minLevel)+'" placeholder="Sem mínimo" aria-describedby="level-range-error"></label>'+
    '<label class="filter-label">Nível máximo<input type="number" inputmode="numeric" min="1" max="300" step="1" id="level-max" value="'+esc(p.facets.maxLevel)+'" placeholder="Sem máximo" aria-describedby="level-range-error"></label></div>'+
    '<small id="level-range-error" role="status" aria-live="polite">'+esc(levelRangeError(p.facets))+'</small></div>';
}
function changeMissionLevelMode(value){
  const p=getPrefs();
  if(value==='multi')return;
  if(value==='range'){p.rangeMode=true;p.exact='';p.eligible=false;p.facets.levels=[];}
  else{p.rangeMode=false;p.facets.minLevel='';p.facets.maxLevel='';p.facets.levels=[];p.exact=value==='eligible'?'':value;p.eligible=value==='eligible';}
  persist();renderResults();
}
function changeLevelRangeBound(t,commit=false){
  const p=getPrefs(),key=t.id==='level-min'?'minLevel':'maxLevel',raw=t.value.trim(),parsed=F.parseLevelBound(raw);
  if(!p.rangeMode)return;
  if((raw&&!parsed)||t.validity?.badInput){
    if(!commit){t.setAttribute?.('aria-invalid','true');const error=$('#level-range-error');if(error)error.textContent='Informe um nível inteiro de 1 a 300. O último valor válido foi mantido.';return;}
    t.value=p.facets[key];
  }else{p.facets[key]=parsed;if(commit)t.value=parsed;}
  t.removeAttribute?.('aria-invalid');persist();renderResults();
}
function facetLabel(key,value) {
  return facetIndex?.[key]?.find(o=>o.value===value)?.label||value;
}
function facetSummary(key,p) {
  if(key==='nearMap')return p.facets.nearMap?facetLabel(key,p.facets.nearMap):'Qualquer localização';
  const selected=key==='boards'?selectedBoards(p):p.facets[key];return selected.length?selected.length+(selected.length===1?(key==='boards'?' selecionada':' selecionado'):(key==='boards'?' selecionadas':' selecionados')):key==='boards'?'Todas':'Qualquer';
}
function facetPicker(key) {
  const p=getPrefs(), selected=key==='nearMap'?[p.facets.nearMap]:key==='boards'?selectedBoards(p):p.facets[key], single=key==='nearMap', term=facetSearches[key]||'';
  const choices=facetIndex[key], searchNeeded=choices.length>9&&key!=='boards';
  const label=single?'Proximidade':key==='boards'?'Selecionar placas':F.labels[key];
  return '<details class="facet-picker" data-facet="'+key+'" '+(openFacets.has(key)?'open':'')+'><summary><span>'+esc(label)+'</span><span class="facet-summary-value" data-facet-summary="'+key+'">'+esc(facetSummary(key,p))+'</span></summary>'+
    '<div class="facet-body">'+(searchNeeded?'<label class="visually-hidden" for="facet-search-'+key+'">Buscar '+esc(label)+'</label><input type="search" id="facet-search-'+key+'" class="facet-search" data-facet-search="'+key+'" autocomplete="off" placeholder="Buscar '+esc(label.toLowerCase())+'" value="'+esc(term)+'">':'')+
    '<div class="facet-choices" role="group" aria-label="'+esc(label)+'">'+(single?'<label class="facet-choice" data-choice-search="qualquer localização"><input type="radio" name="near-map" data-action="facet-check" data-facet-key="'+key+'" value="" '+(!p.facets.nearMap?'checked':'')+'> <span>Sem mapa de referência</span></label>':'')+
    choices.map(o=>'<label class="facet-choice" data-choice-search="'+esc(o.search)+'" '+(term&&!o.search.includes(F.normalize(term))?'hidden':'')+'><input type="'+(single?'radio" name="near-map':'checkbox')+'" data-action="facet-check" data-facet-key="'+key+'" value="'+esc(o.value)+'" '+(selected.includes(o.value)?'checked':'')+'> <span>'+esc(o.label)+(key==='boards'?' <small class="board-eligible-count">'+db.quests.filter(q=>q.board===o.value&&q.level<=profile().level&&status(q)==='available').length+' novas</small>':'')+'</span></label>').join('')+
    '</div>'+(single?'<label class="filter-label">Máximo de conexões cadastradas<select id="near-hops" '+(!p.facets.nearMap?'disabled':'')+'>'+options(Array.from({length:16},(_,i)=>[String(i),i===0?'0 · Mesmo mapa':String(i)+' conexão(ões)']),String(p.facets.hops))+'</select></label><p class="facet-hint">Somente conexões cadastradas; mapas sem ligação conhecida não entram no filtro. Não é distância física.</p>':'<button class="link-button facet-clear" data-action="clear-facet" data-key="'+key+'" '+(!selected.length?'disabled':'')+'>Limpar '+(key==='boards'?'seleção de placas':esc(label.toLowerCase()))+'</button>')+(key==='boards'?'<button class="primary board-scope-accept" id="accept-selected-boards" data-action="accept-selected-boards" '+(!selected.length||!bulkCandidates('filtered').length?'disabled':'')+'>Adicionar elegíveis das placas · '+(selected.length?bulkCandidates('filtered').length:0)+'</button><p class="facet-hint">Respeita o nível do personagem e os demais filtros ativos.</p>':'')+'</div></details>';
}
function activeFilterChips(){
  const p=getPrefs(), f=p.facets, chips=[];
  for(const key of F.keys)for(const v of f[key])chips.push([key,v,facetLabel(key,v)]);
  if(F.hasLevelRange(f))chips.push(['levelRange','range',levelRangeLabel(f)]);
  if(f.nearMap)chips.push(['nearMap',f.nearMap,'Perto de '+facetLabel('nearMap',f.nearMap)+' · até '+f.hops+' conexões']);
  if(f.minBase!=='')chips.push(['minBase',f.minBase,'XP base ≥ '+number(f.minBase)]);
  if(f.minJob!=='')chips.push(['minJob',f.minJob,'XP classe ≥ '+number(f.minJob)]);
  if(p.favoritesOnly)chips.unshift(['favorites','true','Favoritas']);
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
    '<div class="facet-panel"><p class="facet-rule">Combine categorias; dentro de cada categoria, selecione uma ou várias opções. Ataque vantajoso encontra alvos que recebem mais de 100% de dano; imunidade indica 0%.</p>'+
    '<div class="filter-row facet-top"><label class="filter-label">Ordem geral<select id="sort" aria-label="Ordenar">'+options([['region','Região'],['map','Mapa'],['xp','Maior XP base'],['job','Maior XP classe'],['level','Menor nível'],['proximity','Proximidade de mapas'],['efficiency','XP base por abate']],p.sort)+'</select></label><label class="filter-label">Ir para uma placa<select id="board-filter" aria-label="Filtrar placa">'+options(boards.map(b=>[b,boardName(b)]),p.board)+'</select></label></div>'+
    '<div class="facet-grid">'+['levels','elements','attackElements','immuneElements','races','sizes','behaviors','monsters','maps','nearMap','groups','kinds','access','statuses','mapHunts','mapEvidence'].map(facetPicker).join('')+
    '<details class="facet-picker" data-facet="xp" '+(openFacets.has('xp')?'open':'')+'><summary><span>XP mínimo</span><span id="xp-filter-summary" class="facet-summary-value">'+xpFilterSummary(f)+'</span></summary><div class="facet-body"><div class="filter-row"><label class="filter-label">XP base<input id="min-base" type="number" inputmode="numeric" min="0" max="999999999999" value="'+esc(f.minBase)+'" placeholder="Qualquer"></label><label class="filter-label">XP de classe<input id="min-job" type="number" inputmode="numeric" min="0" max="999999999999" value="'+esc(f.minJob)+'" placeholder="Qualquer"></label></div></div></details></div>'+
    '<div class="facet-footer"><button class="secondary" data-action="clear-filters">Limpar filtros</button><button class="primary" data-action="show-filter-results" id="facet-result-button">Ver '+missionCount(filtered().length)+'</button></div></div></details>';
}
function updateFilterUI(qs){
  const p=getPrefs(),f=p.facets;
  const exact=$('#exact');if(exact)exact.innerHTML=quickLevelOptions(p);
  const range=$('#level-range');if(range)range.hidden=!p.rangeMode;
  for(const [id,key] of [['level-min','minLevel'],['level-max','maxLevel']]){
    const input=$('#'+id);if(input&&document.activeElement!==input){input.value=f[key];input.removeAttribute?.('aria-invalid');}
  }
  const rangeError=$('#level-range-error');if(rangeError)rangeError.textContent=levelRangeError(f);
  for(const node of $$('[data-facet-summary]'))node.textContent=facetSummary(node.dataset.facetSummary,p);
  for(const node of $$('[data-action="facet-check"]')){
    const key=node.dataset.facetKey;node.checked=key==='nearMap'?f.nearMap===node.value:key==='boards'?selectedBoards(p).includes(node.value):f[key].includes(node.value);
  }
  for(const node of $$('.facet-clear'))node.disabled=node.dataset.key==='boards'?!selectedBoards(p).length:!f[node.dataset.key]?.length;
  const sort=$('#sort');if(sort)sort.value=p.sort;
  const xpSummary=$('#xp-filter-summary');if(xpSummary)xpSummary.textContent=xpFilterSummary(f);
  const hops=$('#near-hops');if(hops){hops.disabled=!f.nearMap;hops.value=String(f.hops);}
  const chips=$('#active-filters');if(chips){const applied=chips.querySelector?.('.applied-filters');if(typeof applied?.open==='boolean')appliedOpen=applied.open;chips.innerHTML=activeFilterChips();}
  const add=$('#accept-selected-boards');if(add){const n=selectedBoards(p).length?bulkCandidates('filtered').length:0;add.disabled=!n;add.textContent='Adicionar elegíveis das placas · '+n;}
  const done=$('#facet-result-button');if(done)done.textContent='Ver '+missionCount(qs.length);
}
function applyFacet(key,value,on=true){
  const p=getPrefs(),f=p.facets;
  if(key==='boards'){
    if(!facetIndex.boards.some(o=>o.value===value))return;
    const chosen=selectedBoards(p);p.board='Todas';f.boards=on?[...new Set([...chosen,value])]:chosen.filter(v=>v!==value);
    openFacets.add('boards');pages.clear();persist();render();return;
  }
  if(key==='nearMap'){
    if(!value||facetIndex.nearMap.some(o=>o.value===value)){f.nearMap=value;if(value)p.sort='proximity';else if(p.sort==='proximity')p.sort='level';}
  }else if(F.keys.includes(key)&&facetIndex[key].some(o=>o.value===value)){
    f[key]=on?[...new Set([...f[key],value])]:f[key].filter(v=>v!==value);
    if(key==='levels'&&on){p.exact='';p.eligible=false;p.rangeMode=false;f.minLevel='';f.maxLevel='';}
  }
  persist();renderResults();
}
function removeFacet(key,value){
  const p=getPrefs();
  if(key==='favorites'){p.favoritesOnly=false;persist();render();return;}
  if(key==='board'){openBoard('Todas',{keepQuery:true});return;}
  if(key==='levelRange'){p.facets.minLevel='';p.facets.maxLevel='';p.rangeMode=false;p.exact='';p.eligible=false;persist();renderResults();return;}
  if(key==='minBase'||key==='minJob'){p.facets[key]='';const input=$('#'+(key==='minBase'?'min-base':'min-job'));if(input)input.value='';persist();renderResults();return;}
  applyFacet(key,key==='nearMap'?'':value,false);
}
function missionCount(n){return n+' '+(n===1?'missão':'missões');}
function searchLevelNotice(qs) {
  const p=getPrefs();
  if(!p.query.trim()||!p.eligible||p.exact||p.rangeMode||p.facets.levels.length)return '';
  const unavailable=qs.filter(q=>q.level>profile().level).length;
  return '<p class="search-level-notice">Busca em todos os níveis'+(unavailable?' · <strong>'+unavailable+' '+(unavailable===1?'indisponível':'indisponíveis')+' para seu nível</strong>':'')+'. Os demais filtros continuam ativos.</p>';
}
function searchSuggestions(qs){
  const term=norm(getPrefs().query).trim();
  if(term.length<3||qs.some(q=>norm(q.name)===term))return '';
  const names=[...new Set(qs.map(q=>q.name))].filter(n=>norm(n)!==term).slice(0,3);
  return (fuzzySearch?'<small class="approx-note">Resultados aproximados · confira o nome da missão</small>':'')+(names.length?'<div class="suggestions">'+names.map(n=>'<button class="link-button" data-action="suggestion" data-value="'+esc(n)+'">'+esc(n)+'</button>').join('')+'</div>':'');
}
function catalogResults(qs){
  if(getPrefs().listMode!=='list')return boardAccordion(qs);
  if(!qs.length)return boardAccordion(qs);
  return '<div class="flat-catalog">'+pager('catalog-list',qs)+'<div class="mission-list">'+pageOf('catalog-list',qs).rows.map(q=>'<div class="flat-row"><small class="flat-board">'+esc(plaqueLabel(q.board))+'</small>'+card(q,false,getPrefs().sort==='job'?'job':'base')+'</div>').join('')+'</div>'+pager('catalog-list',qs)+'</div>';
}
function selectionPanel(){
  if(!selectionMode)return '';
  return '<div class="selection-bar" aria-live="polite"><strong>'+selectedIds.size+' selecionadas</strong><div class="tool-actions">'+(view==='catalog'?'<button class="primary" data-action="batch-selected-accept" '+(!selectedIds.size?'disabled':'')+'>Aceitar selecionadas</button>':'<button class="secondary danger" data-action="batch-selected-remove" '+(!selectedIds.size?'disabled':'')+'>Remover selecionadas</button>')+'<button class="secondary" data-action="clear-selection">Desmarcar</button><button class="link-button" data-action="toggle-selection">Sair</button></div></div>';
}
function savedList(items,type){
  const action=type==='preset'?'Aplicar':'Adicionar';
  return items.length?'<div class="saved-list">'+items.map((x,i)=>'<div class="saved-row"><span><strong>'+esc(x.name)+'</strong>'+(type==='route'?'<small>'+missionCount(x.ids.length)+'</small>':'')+'</span><button class="secondary" data-action="'+type+'-apply" data-index="'+i+'">'+action+'</button><button class="link-button" data-action="'+type+'-rename" data-index="'+i+'" aria-label="Renomear '+esc(x.name)+'">✎</button>'+(type==='route'?'<button class="link-button" data-action="route-duplicate" data-index="'+i+'" aria-label="Duplicar '+esc(x.name)+'">⧉</button>':'')+'<button class="link-button danger" data-action="'+type+'-delete" data-index="'+i+'" aria-label="Excluir '+esc(x.name)+'">×</button></div>').join('')+'</div>':'<p class="muted">Nenhum salvo.</p>';
}
function catalogTools(){
  const p=getPrefs();
  return '<details class="catalog-tools disclosure-section" '+(toolsOpen?'open':'')+'><summary>Ferramentas <small>'+(p.favoritesOnly?'Favoritas · ':'')+'Guias de evolução, Planejar XP e seleção</small></summary><div class="tools-content"><div class="tool-actions"><button class="primary" data-view="guides">Guias de evolução</button><button class="secondary" data-view="optimizer">Planejar XP</button><button class="secondary" data-action="toggle-selection" aria-pressed="'+selectionMode+'">'+(selectionMode?'Sair da seleção':'Selecionar missões')+'</button><button class="secondary" data-action="toggle-favorites" aria-pressed="'+p.favoritesOnly+'">'+(p.favoritesOnly?'Exibir todas':'★ Só favoritas')+'</button></div><details class="saved-disclosure" '+(savedFiltersOpen?'open':'')+'><summary>Filtros salvos · '+p.presets.length+'</summary><button class="secondary" data-action="preset-save">Salvar filtros atuais</button>'+savedList(p.presets,'preset')+'</details></div></details>';
}
function catalog() {
  const p=getPrefs(), qs=filtered();
  return '<div class="heading compact-heading"><div><h1>Éden e caçadas</h1>'+(selectedBoards(p).length?'<p>'+esc(selectedBoards(p).length===1?plaqueLabel(selectedBoards(p)[0]):selectedBoards(p).length+' placas selecionadas')+'</p>':'')+'</div></div>'+mobileProfile()+
    '<div class="search-dock" role="search" aria-label="Busca fixa de missões"><div class="field search"><label class="visually-hidden" for="search">Buscar missão, monstro ou mapa</label><input id="search" type="search" placeholder="Buscar missão, monstro ou mapa" value="'+esc(p.query)+'" autocomplete="off" maxlength="160"><button class="search-clear" data-action="clear-search" aria-label="Limpar busca" '+(!p.query?'hidden':'')+'>×</button></div></div>'+
    '<section class="filters compact-filters" aria-label="Filtros de missão"><div id="search-suggestions">'+searchSuggestions(qs)+'</div>'+
    '<div class="filter-row primary-filters"><label class="filter-label">Nível<select id="exact" aria-label="Nível da missão">'+quickLevelOptions(p)+'</select></label>'+
    '<button id="global-search" data-action="global-search" class="link-button" '+(!selectedBoards(p).length?'hidden':'')+'>Todas as placas</button></div>'+
    advancedFilters()+levelRangeFields(p)+'<div class="board-selector">'+facetPicker('boards')+'</div><div id="active-filters">'+activeFilterChips()+'</div><div id="search-level-notice" aria-live="polite">'+searchLevelNotice(qs)+'</div>'+
    '</section>'+
    '<div class="compact-toolbar">'+displayOptions()+'<details class="bulk-disclosure" '+(bulkOpen?'open':'')+'><summary><span>Aceitar em lote</span><span class="disclosure-count">'+bulkCandidates('filtered').length+' elegíveis</span></summary><section class="accept-panel" id="accept-panel" aria-label="Aceitação em lote">'+acceptPanel()+'</section></details></div>'+catalogTools()+selectionPanel()+undoPanel()+
    '<div class="list-heading compact-list-heading"><h2 id="result-count" role="status" aria-live="polite">'+missionCount(qs.length)+'</h2></div><div id="results">'+catalogResults(qs)+'</div>';
}
function makeJourney(working) {
  const p=getPrefs();
  return window.EdenRoute?.build(working,db,{mode:p.journeyMode,startMap:p.startMap,preferredElement:p.preferredElement,progress:entry});
}
function undoPanel(){
  const records=undoByProfile.get(state.active);if(!records)return '';
  const count=Object.keys(records).filter(id=>!hasOwn(profile().progress,id)).length+(undoInstancesByProfile.get(state.active)||[]).filter(k=>!routeInstanceKeys().includes(k)).length;
  return count?'<div class="undo-panel"><span>'+missionCount(count)+' removidas nesta sessão</span><button class="secondary" data-action="undo-removal">Desfazer</button></div>':'';
}
function removeRecords(ids){
  const prev=profile().progress, next=Object.assign(Object.create(null),prev), removed=Object.create(null);
  for(const id of ids)if(hasOwn(next,id)){removed[id]=next[id];delete next[id];}
  if(!Object.keys(removed).length)return false;
  profile().progress=next;
  if(!persist()){profile().progress=prev;render();return false;}
  undoByProfile.set(state.active,removed);undoInstancesByProfile.delete(state.active);if(!selectedInRoute().length)routeQuery='';clearSelection();guideKey='';render();toast(missionCount(Object.keys(removed).length)+' removidas. Você pode desfazer nesta sessão.');return true;
}
function undoRemoval(){
  const removed=undoByProfile.get(state.active);if(!removed)return false;
  const previous=profile().progress,next=Object.assign(Object.create(null),previous);
  let count=0;
  for(const [id,e] of Object.entries(removed))if(!hasOwn(next,id)){next[id]=e;count++;}
  const prevPlans=profile().instancePlans,prevLeague=profile().leaguePlans,keys=undoInstancesByProfile.get(state.active)||[];
  if(keys.length){profile().instancePlans={...prevPlans};profile().leaguePlans={...prevLeague};for(const key of keys){const plans=key.startsWith('liga-')?profile().leaguePlans:profile().instancePlans;if(!plans[key]?.selected){plans[key]={...plans[key],selected:true};count++;}}}
  profile().progress=next;
  if(!persist()){profile().progress=previous;profile().instancePlans=prevPlans;profile().leaguePlans=prevLeague;render();return false;}
  undoByProfile.delete(state.active);undoInstancesByProfile.delete(state.active);render();toast(missionCount(count)+' restauradas sem substituir progresso atual.');return true;
}
function addRecords(quests,allowFuture=false){
  const candidates=quests.filter(q=>status(q)==='available'&&(allowFuture||q.level<=profile().level));
  if(!candidates.length){toast('Nenhuma missão nova elegível.');return 0;}
  const previous=profile().progress, next=Object.assign(Object.create(null),previous);
  for(const q of candidates)next[q.id]={selected:true,checks:[],delivered:false,objectiveKeys:objectiveKeys(q)};
  profile().progress=next;
  if(!persist()){profile().progress=previous;render();return 0;}
  clearSelection();render();toast(missionCount(candidates.length)+' adicionadas à rota. Registro local.');return candidates.length;
}
function acceptPicked(){
  const qs=db.quests.filter(q=>selectedIds.has(q.id)&&q.level<=profile().level&&status(q)==='available');
  if(!qs.length){toast('Nenhuma seleção nova disponível para seu nível.');return;}
  if(confirm('Adicionar '+missionCount(qs.length)+' elegíveis das '+selectedIds.size+' selecionadas? A seleção inclui outras páginas.'))addRecords(qs);
}
function removePicked(){
  const ids=db.quests.filter(q=>selectedIds.has(q.id)&&entry(q).selected).map(q=>q.id);
  if(ids.length&&confirm('Remover '+missionCount(ids.length)+' e seus objetivos locais?'))removeRecords(ids);
}
function saveNamed(type){
  const p=getPrefs(), items=type==='preset'?p.presets:p.savedRoutes;
  const ids=type==='route'?selectedInRoute().map(q=>q.id):[];
  if(type==='route'&&!ids.length){toast('Adicione missões para salvar um modelo de rota.');return;}
  if(items.length>=30){toast('Limite de 30 modelos. Exclua um modelo antigo.');return;}
  const name=safeName(prompt(type==='preset'?'Nome do conjunto de filtros':'Nome do modelo de rota'));
  if(!name)return;
  items.push(type==='preset'?{name,filters:cleanFilterSet(getPrefs())}:{name,ids});
  persist();render();toast('Modelo salvo.');
}
function manageNamed(action,index){
  const [type,op]=action.split('-'),items=type==='preset'?getPrefs().presets:getPrefs().savedRoutes;
  const item=items[index];if(!item)return;
  if(op==='apply'){
    if(type==='preset'){
      const filters=cleanFilterSet(item.filters);filters.facets=F.validForIndex(filters.facets,facetIndex);
      if(filters.sort==='proximity'&&!filters.facets.nearMap)filters.sort='level';
      Object.assign(getPrefs(),filters);pages.clear();openBoards.clear();openMissions.clear();clearSelection();persist();maybeRevealMatchingBoard(filtered());render();toast('Filtros aplicados.');
    }else{
      const qs=db.quests.filter(q=>item.ids.includes(q.id)&&status(q)==='available'),future=qs.filter(q=>q.level>profile().level).length;
      if(!qs.length){toast('Todas as missões deste modelo já estão na rota ou não existem mais.');return;}
      if(confirm('Adicionar '+missionCount(qs.length)+' deste modelo ao personagem ativo?'+(future?' '+missionCount(future)+' são de nível futuro (apenas planejamento).':'')+' O progresso existente será mantido.'))addRecords(qs,true);
    }
    return;
  }
  if(op==='rename'){
    const name=safeName(prompt('Novo nome',item.name));if(!name)return;item.name=name;
  }else if(op==='delete'){
    if(!confirm('Excluir o modelo "'+item.name+'"? Sua rota atual será mantida.'))return;items.splice(index,1);
  }else if(op==='duplicate'&&type==='route'){
    if(items.length>=30){toast('Limite de 30 modelos.');return;}
    const name=safeName(prompt('Nome da cópia',item.name+' (cópia)'));if(!name)return;
    items.push({name,ids:[...item.ids]});
  }else return;
  persist();render();
}
function routeLibrary(){
  const items=getPrefs().savedRoutes;
  return '<details class="route-library disclosure-section" '+(routeLibraryOpen?'open':'')+'><summary>Rotas salvas <small>'+items.length+' modelos</small></summary><div class="tools-content"><p class="muted">Modelos guardam as missões de campo, não instâncias, Liga ou objetivos já cumpridos. Adicione a qualquer personagem sem apagar o progresso atual.</p><button class="secondary" data-action="route-save" '+(!selectedInRoute().length?'disabled':'')+'>Salvar rota atual</button>'+savedList(items,'route')+'</div></details>';
}
let routeLibraryOpen=false;
function optimizerRows(){
  const api=routeAPI();if(!api)return [];
  return api.rankCandidates(db.quests.filter(q=>status(q)==='available'),db,{...optimizer,level:profile().level,target:Math.max(profile().level,optimizer.target||Math.min(300,profile().level+10)),confirmed:[...accessSet()],activeQuests:db.quests.filter(q=>status(q)==='working')});
}
function optimizerPage(){
  const p=profile(), rows=optimizerRows(), pg=pageOf('optimizer',rows);
  const target=Math.max(p.level,optimizer.target||Math.min(300,p.level+10));
  const maps=facetIndex.nearMap.map(m=>[m.value,m.label]);
  const select=(key,label,values,val)=>'<label class="filter-label">'+label+'<select id="opt-'+key+'" data-action="optimizer-field" data-key="'+key+'">'+options(values,val)+'</select></label>';
  return '<div class="heading"><div><h1>Planejar XP</h1><p>'+esc(p.name)+' · Nv. '+p.level+'</p></div><button class="secondary" data-view="catalog">Voltar</button></div>'+
    '<details class="disclosure-section optimizer-config" '+(optimizerOpen?'open':'')+'><summary>Configurar objetivo <small>Nv. '+p.level+' → '+target+'</small></summary><div class="tools-content">'+
    '<div class="optimizer-grid"><label class="filter-label">Nível mínimo da missão<input id="opt-minimum" type="number" min="1" max="'+target+'" value="'+optimizer.minimum+'" data-action="optimizer-field" data-key="minimum"></label><label class="filter-label">Nível desejado<input id="opt-target" type="number" min="'+p.level+'" max="300" value="'+target+'" data-action="optimizer-field" data-key="target"></label>'+
    select('metric','Recompensa',[['base','XP base'],['job','XP classe']],optimizer.metric)+select('order','Priorizar',[['efficiency','XP por abate'],['reward','Maior recompensa'],['near','Proximidade registrada'],['combine','Combinar mapas']],optimizer.order)+
    select('element','Elemento preferido',[['','Qualquer'],...facetIndex.elements.filter(x=>x.value!=='unknown').map(x=>[x.value,x.label])],optimizer.element)+
    select('startMap','Mapa atual',[['','Não informado'],...maps],optimizer.startMap)+'</div><label class="setting-check"><input type="checkbox" id="opt-confirmed" data-action="optimizer-field" data-key="onlyConfirmed" '+(optimizer.onlyConfirmed?'checked':'')+'> Somente mapas marcados por mim como acessíveis</label></div></details>'+
    '<details class="disclosure-section optimizer-info"><summary>Como o ranking é calculado</summary><div class="tools-content"><p>XP da recompensa dividido pelo total solicitado de abates. Só há índice para caçadas com quantidade e XP conhecidos. Não inclui XP dos monstros, bônus, tempo, população nem garante alcançar o nível desejado. A proximidade usa conexões dirigidas conhecidas; o nível desejado limita o catálogo. Missões acima do seu nível ficam depois das elegíveis.</p></div></details>'+
    '<div class="list-heading" id="optimizer-results" tabindex="-1"><h2>'+missionCount(rows.length)+' novas</h2><small>'+rows.filter(x=>x.eligible).length+' elegíveis agora</small></div>'+
    (rows.length?pager('optimizer',rows)+'<div class="optimizer-list">'+pg.rows.map((r,i)=>{
      const q=r.quest, rank=pg.current*pg.size+i+1, reward=q[optimizer.metric==='job'?'xpJob':'xpBase'];
      const map=q.maps[0]?(db.mapLabels?.[q.maps[0]]||q.maps[0])+(q.maps.length>1?' +'+(q.maps.length-1):''):'Mapa a confirmar';
      return '<article class="optimizer-card"><div class="opt-heading"><div><small>Nv. '+q.level+' · '+esc(plaqueLabel(q.board))+'</small><h3>'+esc(q.name)+'</h3></div><span class="opt-rank" aria-label="Posição '+rank+'">'+rank+'</span></div><div class="opt-reward"><strong>'+number(reward)+' XP '+(optimizer.metric==='job'?'classe':'base')+'</strong><span>'+(r.efficiency?number(Math.round(r.efficiency.ratio))+' XP/abate · '+number(r.efficiency.kills)+' alvos':'Índice indisponível')+'</span></div><p>'+esc(map)+(r.distance!=null?' · '+(r.distance===0?'Mesmo mapa':r.distance+' conexões registradas'):'')+' · '+(r.verified?'✓ Acesso confirmado por você':'Acesso não confirmado')+'</p>'+(r.inRouteMap||r.sameMap?'<p class="combination-note">Mesmo mapa: '+r.inRouteMap+' na rota · '+r.sameMap+' outras elegíveis</p>':'')+
      (!r.eligible?'<div class="level-warning"><strong>Indisponível para seu nível</strong><small>Requer nível '+q.level+' · Seu nível: '+p.level+'</small></div>':'')+
      '<details class="opt-details"><summary>Objetivos e mapas</summary><div>'+q.objectives.map(o=>'<p>'+esc(o.action)+' '+(o.count==null?'':number(o.count)+' × ')+esc(o.target)+'</p>').join('')+'<div class="map-line">'+q.maps.map(mapButton).join('')+'</div></div></details><button class="'+(r.eligible?'primary':'secondary')+'" data-action="optimizer-add" data-id="'+esc(q.id)+'">'+(r.eligible?'Aceitar missão':'Planejar para depois')+'</button></article>';
    }).join('')+'</div>'+pager('optimizer',rows):'<div class="empty"><h3>Nenhuma missão encontrada</h3><p>Revise o nível, elemento ou confirmação de acessos em Acessos.</p></div>');
}
let optimizerOpen=false;
function currentGuide(){
  const all=searchedRoute().filter(q=>status(q)==='working');
  const eligible=all.filter(q=>q.level<=profile().level);
  const access=accessSet(), allowed=eligible.filter(q=>!getPrefs().guideConfirmed||routeAPI()?.accessConfirmed(q,access));
  const j=makeJourney(allowed);
  const steps=j?.steps||[];
  let i=steps.findIndex(s=>s.key===guideKey);if(i<0)i=0;
  const step=steps[i];guideKey=step?.key||'';
  return {all,eligible,allowed,steps,i,step,groups:step?routeAPI().sharedTargets({...step,quests:step.quests.map(q=>({...q,objectives:displayObjectives(q)}))},entry):[]};
}
function moveGuide(delta){
  const g=currentGuide();if(!g.steps.length)return;
  guideKey=g.steps[(g.i+delta+g.steps.length)%g.steps.length].key;render();$('#guide-heading')?.scrollIntoView?.({block:'start'});
}
function finishGuideGroup(index){
  const g=currentGuide(), group=g.groups[index];if(!group||group.refs.length<2)return;
  if(!confirm('Você conferiu no jogo que todos os '+group.refs.length+' objetivos de '+group.target+' foram concluídos?'))return;
  const previous=profile().progress,next=Object.assign(Object.create(null),previous);
  for(const r of group.refs){
    const q=db.quests.find(q=>q.id===r.id);if(!q||weeklyNeedsChoice(q)||status(q)!=='working'||q.level>profile().level)continue;
    const old=next[q.id];next[q.id]={...old,checks:[...new Set([...old.checks,r.index])],objectiveKeys:objectiveKeys(q)};
  }
  profile().progress=next;
  if(!persist()){profile().progress=previous;render();return;}
  render();toast('Objetivos confirmados. Verifique a próxima etapa.');
}
function guidedPanel(ready){
  const g=currentGuide(), step=g.step, maps=step?.maps||[], verified=maps.length&&maps.every(m=>accessSet().has(m));
  const notice=(g.all.length-g.eligible.length?'<small class="guided-notice">'+missionCount(g.all.length-g.eligible.length)+' de nível futuro aguardam evolução.</small>':'')+(g.eligible.length-g.allowed.length?'<small class="guided-notice">'+missionCount(g.eligible.length-g.allowed.length)+' ocultas por acesso não confirmado.</small>':'');
  const readyButton=ready.length?'<button class="secondary" data-action="guide-ready">'+missionCount(ready.length)+' prontas para entregar ›</button>':'';
  return '<section class="guided-panel"><p class="guided-hint" id="guide-heading">Marque os objetivos após conferir no jogo.</p><details class="guide-settings disclosure-section" '+(guideSettingsOpen?'open':'')+'><summary>Configurar guia</summary><div class="tools-content"><label class="setting-check"><input type="checkbox" id="guide-confirmed" '+(getPrefs().guideConfirmed?'checked':'')+'> Somente mapas que marquei como acessíveis</label><button class="secondary" data-view="access">Gerenciar acessos</button><button class="secondary" data-action="route-mode" data-key="journey">Alterar ordem da expedição</button></div></details>'+notice+readyButton+
    (step?'<div class="guide-location"><div><small>Etapa '+(g.i+1)+' de '+g.steps.length+' pendentes</small><h3>'+esc((getPrefs().journeyMode==='board'?plaqueLabel(step.board)+' · ':'')+(maps.length===1?(db.mapLabels?.[maps[0]]||maps[0]):maps.length?'Mapas possíveis':'Mapa a confirmar'))+'</h3></div><div class="guide-step-nav"><button class="secondary" data-action="guide-prev" aria-label="Etapa anterior" '+(g.steps.length<2?'disabled':'')+'>‹</button><button class="secondary" data-action="guide-next" aria-label="Próxima etapa" '+(g.steps.length<2?'disabled':'')+'>›</button></div><small>'+(verified?'✓ Mapas marcados como acessíveis':'Acesso não confirmado por você')+(step.confidence!=='source'?' · Mapa a verificar':'')+'</small><div class="map-line">'+maps.map(mapButton).join('')+'</div>'+connectionDetail(step)+'<div class="guide-reward">'+number(step.xpBase)+(step.unknownBaseXpCount?' + ?':'')+' XP base · '+number(step.xpJob)+(step.unknownJobXpCount?' + ?':'')+' XP classe</div></div>'+
    (step.quests?.some(q=>q.kind==='sjm')&&step.quests.some(q=>q.kind!=='sjm')?'<p class="combination-note">Caçada SJM junto com outros objetivos: confira se os mesmos abates avançam ambos os contadores.</p>':'')+
    '<div class="guide-targets">'+g.groups.map((group,i)=>{
      const shared=group.refs.length>1, element=group.element;
      return '<article class="guide-target"><div class="guide-target-head"><div><strong>'+esc(group.target)+'</strong><small>'+esc(group.action)+(shared?' · '+group.refs.length+' objetivos em comum':'')+'</small></div>'+(element?'<span class="objective-element" data-element="'+esc(norm(element))+'">'+esc(element)+'</span>':'')+'</div>'+
      (shared?'<p class="guide-shared">'+(group.max!=null?'Até '+number(group.max)+' abates se a contagem for simultânea; '+number(group.total)+' se não for.':'Quantidade a confirmar no jogo.')+'</p>':'')+
      '<div class="guide-objectives">'+group.refs.map(r=>{const q=db.quests.find(q=>q.id===r.id);return weeklyNeedsChoice(q)?'<button class="secondary" data-action="sheet-mission" data-id="'+esc(r.id)+'">Selecionar purificação sorteada ›</button>':'<label class="obj-row"><input class="objective-check" type="checkbox" data-action="objective" data-id="'+esc(r.id)+'" data-index="'+r.index+'"><span class="obj-text"><b>'+(r.count==null?'Quantidade a confirmar':number(r.count)+' ×')+'</b> '+esc(r.name)+'</span></label>';}).join('')+'</div>'+
      (shared?'<button class="secondary" data-action="guide-finish-group" data-index="'+i+'">Confirmar todos os contadores</button>':'')+'</article>';
    }).join('')+'</div>':'<div class="empty"><h3>Nenhuma etapa executável</h3><p>'+(routeQuery.trim()?'Nenhuma missão executável corresponde à busca. Abra o checklist para ver os outros estados.':ready.length?'Entregue as missões prontas no jogo.':'Adicione missões elegíveis ou revise seus acessos.')+'</p>'+(routeQuery.trim()?'<button class="secondary" data-action="journey-checklist">Ver checklist</button>':'')+'</div>')+'</section>';
}
function toggleMap(map){
  if(!facetIndex.nearMap.some(x=>x.value===map))return;
  const set=accessSet();if(set.has(map))set.delete(map);else set.add(map);
  profile().unlocked=[...set];persist();
  // Preserve open comparator results underneath the access sheet across the
  // refresh needed to sync the per-character access indicators.
  const opened=view==='access'?[...$$('[data-illusion-map] .illusion-monsters[open]')].map(el=>el.closest('[data-illusion-map]').dataset.illusionMap):[];
  render();
  if(opened.length)for(const el of $$('[data-illusion-map] .illusion-monsters'))if(opened.includes(el.closest('[data-illusion-map]').dataset.illusionMap))el.open=true;
}
function mapManagerResults(){
  const query=norm(accessMapQuery).trim(), unlocked=accessSet();
  const rows=facetIndex.nearMap.filter(x=>(query?x.search.includes(query):unlocked.has(x.value)));
  return '<p class="muted">'+rows.length+' mapas'+(!query?' confirmados por você':' encontrados')+(rows.length>12?' · refine a busca para ver os demais':'')+'</p>'+
    rows.slice(0,12).map(x=>'<div class="map-manager-row"><span>'+esc(x.label)+'</span><button class="secondary" data-action="access-toggle" data-value="'+esc(x.value)+'" aria-pressed="'+unlocked.has(x.value)+'">'+(unlocked.has(x.value)?'✓ Liberado':'Confirmar')+'</button></div>').join('');
}
function mapManager(){
  return '<details class="map-manager disclosure-section" '+(accessMapManagerOpen?'open':'')+'><summary>Meus mapas liberados <small>'+accessSet().size+'</small></summary><div class="tools-content"><p class="muted">'+esc(profile().name)+' · marque apenas mapas que você confirmou no jogo.</p><input id="access-map-query" type="search" placeholder="Buscar nome ou código do mapa" value="'+esc(accessMapQuery)+'" aria-label="Buscar mapas para confirmar"><div id="access-map-results">'+mapManagerResults()+'</div></div></details>';
}

function routeSettings(working){
  const p=getPrefs(), elementOptions=[...new Set(working.flatMap(q=>routeAPI()?.elementsForQuest(q,db,entry).elements||[]))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  const mapOptions=facetIndex.nearMap.map(o=>[o.value,o.label]);
  if(p.startMap&&!mapOptions.some(([m])=>m===p.startMap))mapOptions.unshift([p.startMap,p.startMap]);
  return '<div class="route-order-controls"><label class="filter-label" for="journey-mode">Organizar rota<select id="journey-mode">'+options(journeyModes,p.journeyMode)+'</select></label>'+
    '<details class="journey-config disclosure-section" '+(journeyControlsOpen?'open':'')+'><summary>Configurar deslocamento <small>'+esc(p.startMap?(db.mapLabels?.[p.startMap]||p.startMap):'Partida automática')+'</small></summary><div class="journey-controls"><label class="filter-label">Mapa atual / partida<select id="journey-start">'+options([['','Automática'],...mapOptions],p.startMap)+'</select></label>'+
    '<label class="filter-label">Preferência de elemento<select id="journey-element" '+(!elementOptions.length||p.journeyMode!=='element'?'disabled':'')+'>'+options([['','Qualquer elemento'],...elementOptions.map(e=>[e,e])],elementOptions.includes(p.preferredElement)?p.preferredElement:'')+'</select></label></div></details></div>';
}
function routeRows(qs){
  if(!qs.length)return [];
  const j=makeJourney(qs);return j?j.steps.flatMap(step=>step.quests):qs.slice();
}
function routeLaneRows(key,qs){
  const sorted=routeRows(qs), rows=pageOf('route:'+key,sorted).rows, p=getPrefs();
  return rows.map((q,i)=>(p.journeyMode==='board'&&(i===0||rows[i-1].board!==q.board)?'<h3 class="route-board-heading">'+esc(plaqueLabel(q.board))+'</h3>':'')+card(q,false,['job','jobQuest'].includes(p.journeyMode)?'job':'base')).join('');
}
function connectionDetail(step){
  const path=step.path||[];
  if(path.length<2)return '';
  return '<details class="portal-detail"><summary>'+path.length+' mapas no trajeto · '+(path.length-1)+' conexões</summary><ol>'+path.map(m=>'<li>'+esc(db.mapLabels?.[m]||m)+' <code>'+esc(m)+'</code></li>').join('')+'</ol></details>';
}
function journeyPanel(working,ready) {
  if(!working.length) return '<section class="journey-panel"><div class="journey-head"><h2>Expedição</h2><p>'+ (routeQuery.trim()?'Nenhuma caçada pendente corresponde à busca.':ready.length?'Caçadas concluídas. Entregue as missões prontas abaixo.':'Nenhuma caçada pendente na sua rota.')+'</p>'+(routeQuery.trim()?'<button class="secondary" data-action="journey-checklist">Ver checklist</button>':'')+'</div></section>';
  if(!window.EdenRoute) return '<section class="journey-panel"><p>Planejador indisponível. O checklist continua funcionando.</p></section>';
  const p=getPrefs(), j=makeJourney(working), t=j.totals, stepPage=pageOf('journey',j.steps);
  const xp=(n,unknown)=>number(n)+(unknown?' + ?':'');
  const distanceLabels={'same-map':'Mesmo mapa','graph':'Conexão registrada','region':'Mesma região (aprox.)','family':'Família de mapas (aprox.)','unknown':'Distância não confirmada'};
  return '<section class="journey-panel" aria-labelledby="journey-title"><div class="journey-head"><div><h2 id="journey-title">Expedição planejada</h2><p>Sequência sugerida das missões aceitas e ainda em andamento.</p></div><div class="journey-actions"><button class="secondary" data-action="journey-checklist">Ir ao checklist</button><button class="secondary" data-action="copy-route">'+(routeQuery.trim()?'Copiar sequência filtrada /navi':'Copiar sequência /navi')+'</button></div></div>'+
    '<div class="journey-summary"><div><strong>'+t.stepCount+'</strong><span> etapas · '+t.questCount+' missões</span></div><div><strong>'+xp(t.xpBase,t.unknownBaseXpCount)+'</strong><span> XP base</span></div><div><strong>'+xp(t.xpJob,t.unknownJobXpCount)+'</strong><span> XP classe</span></div></div>'+
    (p.journeyMode==='proximity'?'<div class="route-movement"><strong>'+number(t.knownHops)+' conexões conhecidas</strong><span>'+number(t.unknownMoves)+' '+(t.unknownMoves===1?'deslocamento sem caminho confirmado':'deslocamentos sem caminho confirmado')+'</span></div>':'')+
    '<details class="journey-warning"><summary>Rota de referência · alertas</summary><p>Revise os acessos e mapas alternativos. Conexões registradas não garantem uma rota ótima ou disponível ao seu personagem. '+(t.unknownElementCount?t.unknownElementCount+' objetivo(s) de caça sem elemento confirmado. ':'')+(t.unknownMapCount?t.unknownMapCount+' missão(ões) sem mapa.':'')+'</p>'+
    (j.warnings?.length?'<ul>'+j.warnings.map(w=>'<li>'+esc(w)+'</li>').join('')+'</ul>':'')+'</details>'+
    pager('journey',j.steps)+'<ol class="journey-timeline journey-list">'+stepPage.rows.map((step,offset)=>{const i=stepPage.current*stepPage.size+offset;
      const stepOpen=openSteps.has(step.key), stepId='journey-step-'+i;
      const maps=step.maps||[], mapName=maps.length===1?(db.mapLabels?.[maps[0]]||maps[0]):maps.length>1?'Vários mapas possíveis':'Mapa a confirmar', name=['xpQuest','jobQuest','az','level','efficiency'].includes(p.journeyMode)?step.quests[0].name:p.journeyMode==='board'?plaqueLabel(step.board)+' · '+mapName:mapName;
      const shared=routeAPI().sharedTargets(step,entry).filter(g=>g.refs.length>1).length;
      const tags=[...step.elements.map(e=>'<span class="journey-badge">'+esc(e)+'</span>'),...(step.unknownElementCount?['<span class="journey-badge">Elemento a confirmar</span>']:[])].join('');
      return '<li class="journey-step compact-step'+(stepOpen?' expanded':'')+'"><div class="journey-step-main"><button type="button" class="step-toggle" data-action="step-toggle" data-key="'+esc(step.key)+'" id="'+stepId+'-toggle" aria-expanded="'+stepOpen+'" aria-controls="'+stepId+'"><span class="journey-step-marker journey-marker" aria-hidden="true">'+(i+1)+'</span><span class="step-preview"><strong>'+esc(name)+'</strong><small>'+step.quests.length+' missão(ões) · '+(['job','jobQuest'].includes(p.journeyMode)?xp(step.xpJob,step.unknownJobXpCount)+' XP classe':xp(step.xpBase,step.unknownBaseXpCount)+' XP base')+(shared?' · '+shared+' alvos em comum':'')+'</small></span><span class="disclosure-chevron" aria-hidden="true"></span></button><div class="step-body" id="'+stepId+'" '+(stepOpen?'':'hidden')+'>'+
        '<div class="journey-step-meta journey-meta">'+esc(step.region||'Região a confirmar')+' · '+esc(step.confidence==='source'?'Mapa citado em fonte':step.confidence==='suggested'?'Mapa sugerido':'Mapa sem confirmação')+(i||p.startMap?' · '+esc(step.distanceEvidence==='graph'?step.distance+' conexão(ões) de mapa registradas':distanceLabels[step.distanceEvidence]||'Distância não confirmada'):'')+'</div>'+
        '<div class="map-line">'+maps.map(mapButton).join('')+'</div>'+connectionDetail(step)+(tags?'<div class="journey-badges">'+tags+'</div>':'')+
        '<div class="journey-step-meta">'+xp(step.xpBase,step.unknownBaseXpCount)+' XP base · '+xp(step.xpJob,step.unknownJobXpCount)+' XP classe</div>'+
        '<ul class="journey-quests">'+step.quests.map(q=>'<li><button class="link-button" data-action="journey-open" data-id="'+esc(q.id)+'">'+esc(q.name)+'</button><small>'+esc(plaqueLabel(q.board))+' · '+number(q.xpBase)+' XP base · '+number(q.xpJob)+' XP classe'+(q.level>profile().level?' · Nível futuro':'')+'</small><small>'+displayObjectives(q).filter((_,idx)=>!entry(q).checks.includes(idx)).map(o=>(o.count==null?'':number(o.count)+' × ')+esc(o.target)).join(' · ')+'</small></li>').join('')+'</ul></div></div></li>';
    }).join('')+'</ol>'+pager('journey',j.steps)+'</section>';
}
function clearRouteButton() {
  return '<button type="button" class="secondary clear-route-button" data-action="clear-route" '+(!Object.keys(profile().progress).length&&!routeInstanceKeys().length?'disabled':'')+'>Limpar toda a rota</button>';
}
function routeResults(selected=searchedRoute()){
  const working=selected.filter(q=>status(q)==='working'),ready=selected.filter(q=>status(q)==='ready'),done=selected.filter(q=>status(q)==='delivered');
  const lanes=[['working','Em andamento',working],['ready','Prontas para entregar',ready],['delivered','Entregues',done]];
  const shown=lanes.filter(([k,,qs])=>planFilter==='all'?qs.length>0:planFilter===k);
  const noMatches=routeQuery.trim()&&!selected.length&&!routeInstanceMatches();
  const empty='<div class="empty route-search-empty"><h3>Nenhuma missão da rota encontrada</h3><p>Tente outro nome de missão, monstro ou mapa.</p><button class="secondary" data-action="clear-route-search">Limpar busca</button></div>';
  const instancePanel=(typeof episodeInstanceRoutePanel==='function'?episodeInstanceRoutePanel():'')+(typeof leagueRoutePanel==='function'?leagueRoutePanel():'');
  if(!selected.length&&instancePanel)return instancePanel;
  return instancePanel+'<section class="route-journey-pane" '+(routeMode!=='journey'?'hidden':'')+'>'+(routeMode==='journey'?(noMatches?empty:journeyPanel(working,ready)):'')+'</section>'+
    '<section class="route-guided-pane" '+(routeMode!=='guided'?'hidden':'')+'>'+(routeMode==='guided'?(noMatches?empty:guidedPanel(ready)):'')+'</section>'+
    '<section class="route-checklist-pane" '+(routeMode!=='checklist'?'hidden':'')+'>'+(routeMode==='checklist'?'<details class="route-summary disclosure-section" '+(routeSummaryOpen?'open':'')+'><summary>Resumo de progresso e XP'+(routeQuery.trim()?' · rota completa':'')+'</summary>'+metrics()+'</details><div class="route-tools" id="route-checklist" tabindex="-1"><div class="chips" role="group" aria-label="Estados da rota">'+[['all','Todas',selected],...lanes].map(([k,l,qs])=>'<button class="chip '+(k===planFilter?'active':'')+'" data-action="route-filter" data-filter="'+k+'" aria-pressed="'+(k===planFilter)+'">'+l+' <span>'+qs.length+'</span></button>').join('')+'</div></div>'+
    (noMatches?empty:'<div class="kanban compact-kanban '+(planFilter!=='all'?'single-lane':'')+'">'+shown.map(([key,title,qs])=>'<section class="lane" id="route-lane-'+key+'" tabindex="-1" aria-label="'+esc(title)+'"><h2 class="lane-title">'+title+' <span>'+qs.length+'</span></h2>'+(qs.length?'<div class="lane-cards">'+routeLaneRows(key,qs)+'</div>'+pager('route:'+key,qs):'<div class="empty lane-empty">Nenhuma missão '+(routeQuery.trim()?'da busca ':'')+'neste estado.</div>')+'</section>').join('')+'</div>')+
    '<details class="route-more disclosure-section" '+(routeMoreOpen?'open':'')+'><summary>Opções do checklist</summary>'+displayOptions()+'<button class="secondary" data-action="reset-progress">Reiniciar objetivos (manter missões)</button></details>':'')+'</section>';
}
function route() {
  const selected=selectedInRoute(),working=selected.filter(q=>status(q)==='working'),ready=selected.filter(q=>status(q)==='ready');
  const instances=routeInstanceKeys().length;
  return '<div class="heading"><div><h1>Minha rota</h1><p>'+missionCount(selected.length)+' · '+ready.length+' prontas'+(instances?' · '+instances+' tarefas de instância/Liga':'')+'</p></div></div>'+mobileProfile()+'<div class="episode-commands"><button class="secondary" data-action="episode-instance-browse">Adicionar instâncias</button><button class="secondary" data-action="episode-league-browse">Liga dos Desbravadores</button></div>'+
    ((routeMode==='checklist'||!selected.length)?'<div class="route-top-actions">'+clearRouteButton()+'<button class="secondary" data-action="toggle-selection" '+(!selected.length?'disabled':'')+'>'+ (selectionMode?'Sair da seleção':'Selecionar') +'</button></div>'+undoPanel()+routeLibrary()+selectionPanel():'')+
    ((selected.length||instances)?'<div class="search-dock" role="search" aria-label="Busca fixa da rota">'+routeSearchField(selected.length+instances)+'</div>'+routeSettings(working)+'<div class="route-tabs" role="group" aria-label="Modo da rota">'+[['checklist','Checklist'],['journey','Expedição'],['guided','Guiada']].map(([key,label])=>'<button data-action="route-mode" data-key="'+key+'" aria-pressed="'+(routeMode===key)+'">'+label+'</button>').join('')+'</div><div id="route-results">'+routeResults()+'</div>'
    :'<div class="empty"><h2>Monte sua rota</h2><p>Adicione uma missão no catálogo ou marque um objetivo para começar.</p><button class="primary" data-view="catalog">Explorar missões</button></div>');
}
// Compare documented populations, not kills/hour or live spawn density.
let illusionCompareOpen=false;
const illusionCompare={level:'profile',attack:'',effect:'damage',sort:'population',bosses:false,xpMode:'raw',luandaPhase:'all'};
const illusionSorts=[['population','Mais unidades elegíveis'],['base','Maior EXP base / abate'],['job','Maior EXP classe / abate'],['hp','Menor HP médio'],['level','Menor nível de acesso']];
// Official LATAM general rule, normal monsters only. Boss exception differs
// between the community wiki and the individual database calculator.
function levelExperiencePercent(rule,monsterLevel,characterLevel,classification){
  if(rule?.delta!=='monsterMinusPlayer'||!Array.isArray(rule.bands)||classification!=='Normal'||
     !Number.isInteger(monsterLevel)||monsterLevel<1||!Number.isInteger(characterLevel)||characterLevel<1)return null;
  const delta=monsterLevel-characterLevel;
  const band=rule.bands.slice().reverse().find(b=>b.minDelta===null||delta>=b.minDelta);
  return Number.isFinite(band?.percent)?band.percent:null;
}
// Map-specific official notices override the generic table. On exempt
// maps, only non-bonus ranges have a known multiplier: no penalty = 100%.
function illusionLevelExp(rule,policy,monsterLevel,characterLevel,classification){
  const general=levelExperiencePercent(rule,monsterLevel,characterLevel,classification);
  if(general===null)return {percent:null,reason:'Classe ou regra de EXP não confirmada'};
  if(policy?.penalty!=='exempt')return {percent:null,reason:'Regra de nível deste mapa não confirmada'};
  if(general>100)return {percent:null,reason:'Bônus positivo não confirmado nesta Ilusão'};
  return {percent:100,reason:general<100?'Isento de penalidade de nível':'Sem ajuste de nível'};
}
function adjustedMonsterExp(value,percent){
  return Number.isFinite(value)&&value>=0&&Number.isFinite(percent)?Math.floor(value*percent/100):null;
}
function illusionComparisonRows(catalog, filters, characterLevel){
  const maxLevel=filters.level==='all'?Infinity:filters.level==='profile'?characterLevel:Number(filters.level);
  const adjusted=filters.xpMode==='adjusted';
  const profiles=new Map([...Object.values(catalog.monsterProfiles||{}),...Object.values(catalog.campaignMonsterProfiles||{})].map(p=>[p.id,p]));
  const attackIndex=catalog.elementalDamage?.attackOrder?.indexOf(filters.attack)??-1;
  const rows=[];
  for(const [code,pop] of Object.entries(catalog.illusionMapPopulations||{})){
    const guide=(catalog.standaloneAccesses||[]).find(a=>a.maps.includes(code));
    if(!guide||!Number.isInteger(pop.accessLevel)||pop.accessLevel>maxLevel)continue;
    const phase=pop.phases?.entries.find(p=>p.id===filters.luandaPhase);
    const entries=pop.entries.map(v=>{
      const p=profiles.get(v.id),stats=p?.element===v.element&&p.elementLevel===v.elementLevel?p:null;
      const boss=['MVP','Chefe'].includes(stats?.classification);
      const noXp=stats?.expBase===0&&stats?.expJob===0;
      const multiplier=attackIndex>=0?catalog.elementalDamage?.rows?.[v.element]?.[v.elementLevel]?.values?.[attackIndex]:null;
      const elementOK=attackIndex<0||(Number.isFinite(multiplier)&&(filters.effect==='weak'?multiplier>100:filters.effect==='normal'?multiplier>=100:multiplier>0));
      const levelAdjustment=illusionLevelExp(catalog.levelExperience,pop.levelExpPolicy,stats?.level===v.level?v.level:null,characterLevel,stats?.classification),levelPercent=levelAdjustment.percent;
      const expBaseAdjusted=adjustedMonsterExp(stats?.expBase,levelPercent),expJobAdjusted=adjustedMonsterExp(stats?.expJob,levelPercent);
      return {...v,stats,boss,noXp,multiplier,levelPercent,expBaseAdjusted,expJobAdjusted,levelReason:levelAdjustment.reason,eligible:!noXp&&(!boss||filters.bosses)&&elementOK};
    });
    const count=items=>items.reduce((n,v)=>n+v.count,0);
    const phaseEntries=phase?entries.filter(v=>phase.monsterIds.includes(v.id)):entries;
    const selected=phaseEntries.filter(v=>v.eligible);
    const phaseCounts=(pop.phases?.entries||[]).map(p=>({eligible:count(entries.filter(v=>p.monsterIds.includes(v.id)&&v.eligible)),total:count(entries.filter(v=>p.monsterIds.includes(v.id)))}));
    const average=(key,apply=false)=>{
      const value=v=>apply?v[key+'Adjusted']:v.stats?.[key];
      const known=selected.filter(v=>Number.isFinite(value(v))&&value(v)>=0);
      const units=count(known);
      return {value:units?Math.round(known.reduce((n,v)=>n+v.count*value(v),0)/units):null,units};
    };
    rows.push({code,name:catalog.mapLabels?.[code]||code,guide,level:pop.accessLevel,pop,entries:phaseEntries,allEntries:entries,phase,phaseCounts,selected,total:count(phaseEntries),eligible:count(selected),
      bosses:count(phaseEntries.filter(v=>v.boss)),noXp:count(phaseEntries.filter(v=>v.noXp)),unknownClass:count(selected.filter(v=>!v.stats?.classification)),
      base:average('expBase',adjusted),job:average('expJob',adjusted),hp:average('hp'),rawBase:average('expBase'),rawJob:average('expJob')});
  }
  const score=r=>filters.sort==='base'?r.base.value:filters.sort==='job'?r.job.value:filters.sort==='hp'?r.hp.value:filters.sort==='level'?r.level:(!r.phase&&r.phaseCounts.length?Math.max(...r.phaseCounts.map(p=>p.eligible)):r.eligible);
  return rows.sort((a,b)=>{
    const x=score(a),y=score(b);
    if(x==null||y==null){if(x==null&&y!=null)return 1;if(y==null&&x!=null)return -1;}
    return ((filters.sort==='hp'||filters.sort==='level')?(x??0)-(y??0):(y??0)-(x??0))||a.level-b.level||a.name.localeCompare(b.name,'pt-BR');
  });
}
function illusionComparisonResults(){
  const rows=illusionComparisonRows(db,illusionCompare,profile().level),adjusted=illusionCompare.xpMode==='adjusted';
  const rule=db.levelExperience;
  const metric=(label,m,r)=>'<div><dt>'+label+'</dt><dd>'+number(m.value)+'</dd>'+(m.units<r.eligible?'<small>'+number(m.units)+'/'+number(r.eligible)+' unidades com dados</small>':'')+'</div>';
  const modeNote=adjusted?'<p class="muted illusion-source-note">EXP pelo nível '+profile().level+' do personagem atual, sem bônus externos. Dez mapas têm isenção de penalidade oficial; bônus positivos, Lua e chefes/MVPs permanecem inconclusivos. Só valores com ajuste conhecido entram nas médias; EXP bruta sempre visível. '+externalLink(rule?.source,'Regra oficial')+' · '+externalLink(rule?.wikiSource,'Wiki LATAM')+' · '+externalLink(rule?.bossConflictSource,'Divergência MVP')+'</p>':'';
  return modeNote+'<p class="muted" role="status">'+rows.length+' de '+Object.keys(db.illusionMapPopulations||{}).length+' mapas pelo nível selecionado</p>'+
    (rows.length?rows.map(r=>{
      const detail=r.entries.map(v=>{
        const status=v.boss?(v.stats.classification):v.noXp?'Sem EXP':!v.stats?.classification?'Classe não informada':v.stats.classification;
        return '<div class="illusion-monster '+(!v.eligible?'illusion-excluded':'')+'"><div><strong>'+esc(v.name)+'</strong><small>'+number(v.count)+' unid. · Nv. '+v.level+' · '+esc(v.element)+' '+v.elementLevel+' · '+esc(v.stats?.race||'Raça a confirmar')+' · '+esc(status)+(v.eligible?'':' · Fora do filtro')+'</small></div><div class="illusion-monster-stats"><span>HP <b>'+number(v.stats?.hp)+'</b></span><span>Base '+(adjusted?'bruta ':'')+'<b>'+number(v.stats?.expBase)+'</b></span><span>Classe '+(adjusted?'bruta ':'')+'<b>'+number(v.stats?.expJob)+'</b></span>'+(illusionCompare.attack?'<span>Dano <b>'+ (v.multiplier==null?'—':number(v.multiplier)+'%')+'</b></span>':'')+'</div>'+(adjusted?'<small>'+(v.levelPercent===null?('EXP ajustada não confirmada · '+esc(v.levelReason)):('Diferença de nível: '+(v.level-profile().level>0?'+':'')+(v.level-profile().level)+' · '+v.levelPercent+'% · '+esc(v.levelReason)+' · Base estimada '+number(v.expBaseAdjusted)+' · Classe estimada '+number(v.expJobAdjusted)))+'</small>':'')+spawnDetails(v,r.pop,v.boss)+regularSpawnCondition(v,r.pop)+renderMonsterDrops(v.id,true,true)+renderMapDrops(v.id,r.code)+'</div>';
      }).join('');
      const range=values=>Math.min(...values)===Math.max(...values)?number(values[0]):number(Math.min(...values))+'–'+number(Math.max(...values));
      const combined=!r.phase&&r.phaseCounts.length;
      const countLabel=combined?range(r.phaseCounts.map(p=>p.eligible))+'<small> / '+range(r.phaseCounts.map(p=>p.total))+' por fase</small>':number(r.eligible)+'<small> / '+number(r.total)+' unid.</small>';
      return '<article class="illusion-map-card" data-illusion-map="'+esc(r.code)+'"><div class="illusion-map-head"><div><h3>'+esc(r.name)+'</h3><small>Nível mínimo '+r.level+' · '+esc(r.code)+(r.pop.phases?' · '+(r.phase?esc(r.phase.label):'soma das fases'):'')+'</small></div><strong class="illusion-map-count">'+countLabel+'</strong></div>'+
        (combined?'<small>Médias cadastrais das duas fases; ordenação por população usa a maior fase elegível.</small>':'')+'<dl class="illusion-metrics">'+metric(adjusted?'EXP base ajustada / abate':'EXP base / abate',r.base,r)+metric(adjusted?'EXP classe ajustada / abate':'EXP classe / abate',r.job,r)+metric('HP médio',r.hp,r)+'</dl>'+
        (adjusted?'<small>EXP bruta média: base '+number(r.rawBase.value)+' · classe '+number(r.rawJob.value)+'</small>':'')+(r.pop.levelExpPolicy?'<small>'+(r.pop.levelExpPolicy.penalty==='exempt'?'Sem penalidade de nível':'Regra de penalidade não confirmada')+' · '+externalLink(r.pop.levelExpPolicy.source,'Nota oficial do mapa')+'</small>':'')+
        '<p class="muted illusion-count-note">'+(r.bosses?number(r.bosses)+' chefe(s)/MVP · ':'')+(r.noXp?number(r.noXp)+' sem EXP · ':'')+(r.unknownClass?number(r.unknownClass)+' elegíveis sem classe confirmada · ':'')+number(r.eligible)+(combined?' unidades no cadastro agregado (não simultâneas).':' unidades no filtro.')+'</p>'+
        populationPhases(r.pop,r.allEntries,r.phase?.id||'all')+(r.pop.note?'<p class="muted illusion-source-note">'+esc(r.pop.note)+'</p>':'')+(r.pop.source?'<small>'+externalLink(r.pop.source,'Fonte da população')+'</small>':'')+
        mapDropCoverageNote(r.code)+mapDropConflictNote(r.code)+'<details class="illusion-monsters"><summary>Monstros e dados por abate · '+r.entries.length+'</summary>'+detail+'</details>'+specialBossPanel(r.code)+'<div class="illusion-map-actions"><button class="secondary" data-action="illusion-guide" data-id="'+esc(r.guide.id)+'" data-map="'+esc(r.code)+'" aria-haspopup="dialog">Ver acesso</button>'+mapButton(r.code)+'</div></article>';
    }).join(''):'<div class="empty"><h3>Nenhum mapa neste nível</h3><p>Selecione outro nível para comparar.</p></div>');
}
function illusionComparisonContent(){
  const levels=[...new Set(Object.values(db.illusionMapPopulations||{}).map(p=>p.accessLevel))].sort((a,b)=>a-b);
  return '<div class="illusion-compare-controls"><label class="filter-label">Nível de acesso<select id="illusion-level">'+options([['profile','Meu nível ('+profile().level+')'],['all','Todos os níveis'],...levels.map(n=>[String(n),'Até nível '+n])],illusionCompare.level)+'</select></label>'+
    '<label class="filter-label">Elemento de ataque<select id="illusion-attack">'+options([['','Qualquer'],...(db.elementalDamage?.attackOrder||[]).map(e=>[e,e])],illusionCompare.attack)+'</select></label>'+
    '<label class="filter-label">Dano recebido<select id="illusion-effect" '+(!illusionCompare.attack?'disabled':'')+'>'+options([['damage','Acima de 0%'],['normal','100% ou mais'],['weak','Fraqueza (>100%)']],illusionCompare.effect)+'</select></label>'+
    '<label class="filter-label">Ordenar por<select id="illusion-sort">'+options(illusionSorts,illusionCompare.sort)+'</select></label>'+
    '<label class="filter-label">Experiência<select id="illusion-xp-mode">'+options([['raw','EXP bruta'],['adjusted','Ajustada ao meu nível ('+profile().level+')']],illusionCompare.xpMode)+'</select></label>'+
    '<label class="filter-label">Fase de Luanda<select id="illusion-luanda-phase">'+options([['all','Ambas (soma cadastral)'],['wootan','Wootan'],['megalito','Megalito']],illusionCompare.luandaPhase)+'</select></label>'+
    '<label class="illusion-boss-toggle"><input type="checkbox" id="illusion-bosses" '+(illusionCompare.bosses?'checked':'')+'> Incluir chefes/MVPs (EXP bruta e população)</label></div>'+
    '<p class="muted illusion-compare-note">Nível mínimo não garante acesso liberado. Médias ponderadas pela quantidade cadastrada, apenas entre unidades elegíveis com dado publicado; não são EXP/hora nem população ao vivo. EXP bruta sem ajuste; modo ajustado considera apenas regras de nível confirmadas no mapa, sem eventos, manuais, equipamentos ou grupo. Bônus positivos ainda não confirmados. Filtro de nível de acesso não muda o nível do personagem usado na EXP. Monstros com zero EXP base e classe são excluídos; classe ou EXP desconhecida é indicada.</p>'+
    '<div id="illusion-compare-results" class="illusion-compare-results">'+illusionComparisonResults()+'</div>';
}
function illusionComparisonPanel(){
  const n=Object.keys(db.illusionMapPopulations||{}).length;
  return n?'<details class="illusion-compare disclosure-section" '+(illusionCompareOpen?'open':'')+'><summary>Comparar mapas das Ilusões <small>'+n+' mapas</small></summary><div class="access-content" id="illusion-compare-body" '+(illusionCompareOpen?'data-loaded="1"':'')+'>'+(illusionCompareOpen?illusionComparisonContent():'')+'</div></details>':'';
}
function changeIllusionComparison(t){
  if(t.id==='illusion-level')illusionCompare.level=t.value;
  else if(t.id==='illusion-attack'){illusionCompare.attack=t.value;const effect=$('#illusion-effect');if(effect)effect.disabled=!t.value;}
  else if(t.id==='illusion-effect')illusionCompare.effect=t.value;
  else if(t.id==='illusion-sort')illusionCompare.sort=t.value;
  else if(t.id==='illusion-luanda-phase'&&['all','wootan','megalito'].includes(t.value))illusionCompare.luandaPhase=t.value;
  else if(t.id==='illusion-bosses')illusionCompare.bosses=t.checked;
  else if(t.id==='illusion-xp-mode'&&['raw','adjusted'].includes(t.value))illusionCompare.xpMode=t.value;
  else return false;
  const list=$('#illusion-compare-results');if(list)list.innerHTML=illusionComparisonResults();
  return true;
}

let accessQuery='',accessOpen='',dropSearchMode=false,dropQuery='',dropSearchLimit=60;
let accessIndexDb=null,accessIndex=new Map(),accessSearchIndex=null;
function accessEntryIndex(){
  if(accessIndexDb===db)return accessIndex;
  const d=new Map();
  for(const q of db.quests){
    const a=q.access;
    if(['npc','quest','item'].includes(a.type)||(a.type==='normal'&&(a.title||a.navi))){
      const key=a.type+'|'+(a.title||q.maps.join(',')), old=d.get(key)||{...a,qs:[]};
      old.qs.push(q);d.set(key,old);
    }
  }
  for(const a of db.standaloneAccesses||[]){
    const key=a.type+'|'+a.title,old=d.get(key);
    d.set(key,{...old,...a,qs:old?.qs||[]});
  }
  accessIndexDb=db;accessIndex=d;accessSearchIndex=null;
  return d;
}
function accessEntries(){
  const d=accessEntryIndex(),terms=norm(accessQuery).trim().split(/\s+/).filter(Boolean);
  if(!terms.length)return [...d.entries()];
  if(!accessSearchIndex)accessSearchIndex=new Map([...d].map(([key,a])=>{
    const hay=norm([a.title,a.type,accessLabels[a.type],a.note,a.navi,a.level,...(a.aliases||[]),a.agency?.npc,a.agency?.coord,a.agency?.map,a.agency?.level,a.weekly?.npc,a.weekly?.deliveryNpc,...(a.weekly?.variants||[]).flatMap(v=>[v.name,v.reward.name]),...(a.maps||[]).flatMap(m=>[m,db.mapLabels?.[m],...(db.illusionMapPopulations?.[m]?.entries||[]).map(v=>v.name),...specialBosses(db,m).map(v=>v.name)]),...(a.steps||[]).flatMap(s=>[s.label,...s.navi]),...(a.visuals||[]).map(v=>v.name),...accessRoutes(a).map(r=>r.title),...accessRouteSteps(a).flatMap(s=>[s.title,...s.navi,...(s.visuals||[]).map(v=>v.name)]),...a.qs.flatMap(q=>[q.name,...q.maps,...q.maps.map(m=>db.mapLabels?.[m]),...q.objectives.map(o=>o.target)])].join(' '));
    return [key,hay];
  }));
  return [...d].filter(([key])=>terms.every(t=>accessSearchIndex.get(key).includes(t)));
}
function accessCardContent(a){
  const maps=[...new Set([...(a.maps||[]),...a.qs.flatMap(q=>q.maps)])];
  const refs=(a.sources||[]).map(k=>externalLink(db.sources[k],db.sourceLabels?.[k]||k)).filter(Boolean);
  return '<p>'+esc(a.note)+'</p>'+accessReference(a,true)+(a.qs.length?'<small>'+missionCount(a.qs.length)+' relacionadas</small>':'')+'<div class="map-line">'+maps.map(m=>gitVisualThumbnail('map',m,db.mapLabels?.[m]||m)+mapButton(m)+(a.id?pendingMapLink(m):'')).join('')+'</div>'+(refs.length?'<div class="map-section"><small>Fontes</small>'+refs.join(' ')+'</div>':'');
}
// Independent search: the same exact ID may appear in multiple maps or slots.
function illusionDropSearch(catalog,query){
  const terms=norm(query).trim().split(/\s+/).filter(Boolean);
  if(!terms.length)return [];
  const result=[];
  for(const [code,pop] of Object.entries(catalog.illusionMapPopulations||{})){
    const map=catalog.mapLabels?.[code]||code,guide=(catalog.standaloneAccesses||[]).find(a=>a.maps.includes(code));
    for(const mob of [...pop.entries,...specialBosses(catalog,code)]){
      const record=catalog.illusionMonsterDrops?.[mob.id]||mob.drops;if(!record)continue;
      for(const group of ['entries','mvp']){
        const byId=new Map();
        for(const item of record[group]){
          const hay=norm([item.name,...(item.aliases||[]),item.id,mob.name,mob.id,map,code,guide?.title].join(' '));
          if(!terms.every(t=>hay.includes(t)))continue;
          const row=byId.get(item.id)||{item,mob,map,code,guide,group,slots:[],record,level:pop.accessLevel};
          row.slots.push(item);byId.set(item.id,row);
        }
        result.push(...byId.values());
      }
      const mapRecord=catalog.illusionMapDrops?.[code]?.[mob.id]||mob.mapDrops;
      for(const item of mapRecord?.entries||[]){
        const hay=norm([item.name,item.id,mob.name,mob.id,map,code,guide?.title].join(' '));
        if(terms.every(t=>hay.includes(t)))result.push({item,mob,map,code,guide,group:'map',slots:[],record:mapRecord,level:pop.accessLevel});
      }
    }
  }
  const maxChance=r=>r.group==='map'?(r.item.reportedPercents.length===1?r.item.reportedPercents[0]??-1:-1):Math.max(-1,...r.slots.map(i=>i.percent??-1));
  const exact=r=>Number(norm(r.item.name)===norm(query).trim()||String(r.item.id)===query.trim());
  return result.sort((a,b)=>exact(b)-exact(a)||maxChance(b)-maxChance(a)||a.item.name.localeCompare(b.item.name,'pt-BR')||a.map.localeCompare(b.map,'pt-BR')||a.mob.id-b.mob.id);
}
function illusionDropSearchResults(){
  if(!dropQuery.trim())return '<div class="empty"><h3>Buscar drops das Ilusões</h3><p>Digite o nome ou ID do item, monstro ou mapa. As chances base são exibidas por fonte e por slot.</p></div>';
  const rows=illusionDropSearch(db,dropQuery);
  if(!rows.length)return '<div class="empty"><h3>Nenhum drop encontrado</h3><p>Tente outro nome ou ID. A pesquisa de drops adicionais ainda tem lacunas por monstro.</p></div>';
  return '<p class="access-count" role="status">'+rows.length+' combinações de item, monstro e mapa · '+Math.min(rows.length,dropSearchLimit)+' visíveis</p><div class="drop-search-results">'+rows.slice(0,dropSearchLimit).map(r=>{
    const chances=r.slots.map(dropChance),same=chances.every(v=>v===chances[0]),image=dropItemImage(r.item),rate=r.group==='map'?mapDropChance(r.item):(same?chances[0]+(chances.length>1?' × '+chances.length+' slots':''):chances.join(' / '));
    return '<article class="illusion-map-card drop-result"><div class="drop-result-head">'+image+'<div><strong>'+esc(r.item.name)+'</strong><small>#'+r.item.id+' · '+(r.group==='mvp'?'Recompensa MVP':r.group==='map'?'Drop adicional do mapa':'Drop normal')+(!image?' · Imagem pendente':'')+'</small></div><b>'+esc(rate)+'</b></div><span>'+esc(r.mob.name)+(r.mob.condition?(r.mob.count==null?' · Encontro especial; surgimento não confirmado':' · MVP com condição de surgimento não confirmada'):' · '+number(r.mob.count)+' unid. cadastradas')+'</span><small>'+esc(r.map)+' · Nv. '+r.level+'</small>'+(r.group==='map'&&r.item.reportedPercents.length>1?'<small>Taxas publicadas alternativas; contexto não confirmado.</small>':'')+(r.record.sourceNote?'<small>'+esc(r.record.sourceNote)+'</small>':'')+'<div class="illusion-map-actions">'+(r.guide?'<button class="secondary" data-action="illusion-guide" data-id="'+esc(r.guide.id)+'" data-map="'+esc(r.code)+'">Ver acesso</button>':'')+mapButton(r.code)+externalLink(r.record.source,'Fonte LATAM')+(r.record.idSource!==r.record.source?externalLink(r.record.idSource,'Fonte alternativa / IDs'):'')+'</div></article>';
  }).join('')+'</div>'+(rows.length>dropSearchLimit?'<button class="secondary" data-action="drop-search-more">Mostrar mais resultados</button>':'')+'<p class="muted combat-legend">Slots cadastrados e taxas adicionais alternativas nunca são somados. Não estima bônus, preços ou drops por hora.</p>';
}
function accessResults(){
  if(dropSearchMode)return illusionDropSearchResults();
  const entries=accessEntries();
  return '<p class="access-count" role="status">'+entries.length+' '+(entries.length===1?'acesso encontrado':'acessos encontrados')+'</p>'+
    (entries.length?'<div class="access-list">'+entries.map(([key,a])=>{
      const open=accessOpen===key;
      return '<details name="access-sections" class="access-card disclosure-section" data-access-key="'+esc(key)+'" '+(open?'open':'')+'><summary><span>'+esc(a.title||'Requisito registrado')+'</span><small>'+esc(a.level?'Nível '+a.level:accessLabels[a.type])+'</small></summary><div class="access-content" data-access-content'+(open?' data-loaded="1"':'')+'>'+(open?accessCardContent(a):'')+'</div></details>';
    }).join('')+'</div>':'<div class="empty"><h3>Nenhum acesso encontrado</h3><p>Tente o nome do mapa, missão ou monstro.</p><button class="secondary" data-action="clear-access-search">Limpar busca</button></div>');
}
function mountAccessBody(body,open,renderContent){
  if(!body)return;
  if(open&&!body.dataset.loaded){body.innerHTML=renderContent();body.dataset.loaded='1';}
  else if(!open){body.replaceChildren();delete body.dataset.loaded;}
}
function toggleAccessCard(target){
  const key=target.dataset.accessKey;
  if(target.open){
    accessOpen=key;
    $$('.access-card').filter(d=>d!==target).forEach(d=>{
      if(d.open)d.open=false;
      const body=d.querySelector(':scope > [data-access-content]');
      if(body?.dataset.loaded)mountAccessBody(body,false);
    });
  }else if(accessOpen===key)accessOpen='';
  mountAccessBody(target.querySelector(':scope > [data-access-content]'),target.open,()=>accessCardContent(accessEntryIndex().get(key)));
}
function toggleAccessPart(target){
  const a=accessEntryIndex().get(target.closest('[data-access-key]')?.dataset.accessKey);
  mountAccessBody(target.querySelector(':scope > [data-access-body]'),target.open,()=>accessDeferredContent(a,target.dataset.accessPart,target.dataset.routeIndex,target.dataset.phaseIndex));
}
function accessPage(){
  const unknown=db.quests.filter(q=>q.access.type==='unknown'||q.access.type==='normal').length;
  return '<div class="heading"><div><h1 class="access-title">Acessos</h1></div></div>'+
    '<div class="search-dock" role="search" aria-label="Busca fixa de acessos"><div class="field search access-search"><label class="visually-hidden" for="access-search">'+(dropSearchMode?'Buscar item, monstro ou mapa':'Buscar mapa, missão ou monstro')+'</label><input type="search" id="access-search" placeholder="'+(dropSearchMode?'Buscar drop, monstro ou mapa':'Buscar mapa, missão ou monstro')+'" autocomplete="off" value="'+esc(dropSearchMode?dropQuery:accessQuery)+'"><button class="search-clear" data-action="clear-access-search" aria-label="Limpar busca" '+(!(dropSearchMode?dropQuery:accessQuery)?'hidden':'')+'>×</button></div><button class="secondary drop-search-mode" data-action="drop-search-mode" aria-pressed="'+dropSearchMode+'">'+(dropSearchMode?'Voltar aos acessos':'Buscar drops das Ilusões')+'</button></div>'+(dropSearchMode?'':mapManager()+illusionComparisonPanel())+
    (dropSearchMode?'':'<details class="disclosure-section access-notice"><summary>Acessos a confirmar <small>'+unknown+' fichas</small></summary><div class="access-content"><p>A ausência de requisito na fonte não significa entrada livre. Verifique a ficha da missão e confirme no servidor.</p><button class="secondary" data-action="access-unknown">Ver fichas a confirmar</button></div></details>')+
    '<div id="access-results">'+accessResults()+'</div>'+
    (dropSearchMode?'':'<details class="disclosure-section access-notice"><summary>Referência oficial</summary><div class="access-content"><p>A atualização oficial de fevereiro de 2026 documenta entradas facilitadas em cinco áreas: '+externalLink(db.sources.official,'ler patch oficial')+'.</p></div></details>');
}
function updateAccessSearch(){
  accessOpen='';
  $('#access-results').innerHTML=accessResults();
  const clear=$('.access-search [data-action="clear-access-search"]');if(clear)clear.hidden=!(dropSearchMode?dropQuery:accessQuery);
}
// One persistent application key; the native APK-base 3 vault remains the
// source of truth. The encrypted visual envelope is the first protected payload.
function applicationKeySettings(){
  const host=window.EdenHost,stats=window.EdenVisuals?.stats();
  const heading='<section class="panel application-key"><h2>Chave de criptografia</h2>';
  if(typeof host?.importVisualKey!=='function')return heading+'<p>Para carregar uma chave, use o APK-base 3 ou superior.</p></section>';
  const hasKey=host.hasVisualKey(),status=stats?.encryptedStatus;
  const message=!hasKey?'Carregue o arquivo TXT uma única vez. O aplicativo baixa e instala as atualizações automaticamente após a importação.':
    status==='error'||status==='locked'?'Chave armazenada, mas o pacote protegido não foi desbloqueado. Verifique se a chave corresponde ao pacote.':
    status==='ready'?'Chave instalada · '+stats.encrypted+' imagens protegidas disponíveis.':
    status==='empty'?'Chave instalada. Os próximos pacotes protegidos compatíveis serão desbloqueados automaticamente.':
    'Chave instalada. Verificando conteúdo protegido…';
  return heading+'<p role="status" id="application-key-status">'+esc(message)+'</p>'+
    '<button class="primary" data-action="visual-key-import" '+(syncing?'disabled':'')+'>Carregar chave'+(hasKey?' novamente':'')+'</button>'+
    '<details class="disclosure-section application-key-options"><summary>Gerenciar chave</summary><div class="settings-content">'+
    '<button class="secondary" data-action="visual-key-create">Gerar nova chave TXT</button>'+
    '<button class="secondary" data-action="visual-key-public" '+(!hasKey?'disabled':'')+'>Copiar chave pública</button>'+
    '<button class="secondary danger" data-action="visual-key-remove" '+(!hasKey?'disabled':'')+'>Remover chave do aparelho</button>'+
    '<small>Arquivo TXT RSA-3072/PKCS#8. Guarde-o em local seguro; somente a chave pública pode ser compartilhada.</small></div></details></section>';
}
// APK-base 3 reports the result with these exact success strings. Only a
// successful import/creation triggers sync; errors, removal and copy do not.
window.edenVisualKeyChanged=async(message)=>{
  const installed=message==='Chave privada importada.'||message==='Chave privada criada e protegida. Guarde o TXT em local seguro.';
  try{await window.EdenVisuals?.reloadEncrypted();}finally{
    render();
    if(installed){toast('Chave carregada. Buscando atualizações…');sync();}
    else toast(message);
  }
};
function gitVisualSettings(){
  const api=window.EdenGitVisuals;
  if(!api?.supported())return '<p><small>Imagens sob demanda do Git requerem APK-base 4.</small></p>';
  const s=api.stats();
  return '<p><strong>Imagens do GitHub</strong> · '+s.available+' arquivos cadastrados.</p>'+
    (s.installed?'<p>'+s.installed+' imagens incluídas na atualização normal do catálogo. Não é necessário baixá-los novamente.</p>':'')+
    (s.onDemand?'<p>'+s.onDemand+' imagens sob demanda.</p>':'')+
    '<button class="primary" data-action="git-visual-download" '+(s.running||!s.available?'disabled':'')+'>'+((s.onDemand??s.available)>0?'Baixar todas as imagens do Git':'Verificar imagens baixadas')+'</button><p id="git-visual-progress" role="status">'+esc(gitVisualProgress(s))+'</p>';
}
function gitVisualProgress(s){
  return s.running?(s.onDemand?'Baixando/verificando: ':'Verificando: ')+(s.done+s.failed)+'/'+s.total+' · '+s.failed+' falhas':
    s.total?'Concluído: '+s.done+'/'+s.total+' · '+s.failed+' indisponíveis · '+s.saved+' verificadas':s.saved?s.saved+' imagens verificadas no aparelho.':s.installed?'Toque em Verificar para confirmar a leitura das imagens.':'Nenhuma imagem confirmada no aparelho.';
}
function paintGitVisualProgress(s){
  const el=$('#git-visual-progress');if(el)el.textContent=gitVisualProgress(s);
  const button=$('[data-action="git-visual-download"]');if(button)button.disabled=s.running||!s.available;
}
function visualSettings(){
  const stats=window.EdenVisuals?.stats();
  if(!stats)return '<p>Importação de imagens indisponível.</p>';
  const boards=Object.values(db.boardReferences||{}),npcs=Object.values(db.npcReferences||{});
  const hasNpc=(r,kind)=>Boolean(referenceThumbnail(r,kind));
  const boardCount=boards.filter(r=>hasNpc(r,'boards')).length;
  const npcCount=npcs.filter(r=>hasNpc(r,'npcs')).length;
  const objects=Object.entries(db.regionalObjectReferences||{}),objectCount=objects.filter(([objectKey,r])=>Boolean(regionalObjectThumbnail({...r,objectKey}))).length;
  const targets=new Set([...Object.keys(window.EdenMobSprites||{}),...Object.keys(db.monsterReferences||{})]);
  const totalMonsters=[...targets].filter(target=>Boolean(monsterThumbnail({action:'caçar',target}))).length;
  const advancedMonsters=new Map(Object.values(db.boardMapMonsters||{}).flatMap(p=>p.entries.map(v=>[v.id,v])));
  const advancedCount=[...advancedMonsters.values()].filter(v=>Boolean(boardMapMonsterImage(v))).length;
  const items=Object.keys(db.itemReferences||{}),itemCount=items.filter(target=>Boolean(monsterThumbnail({action:'coletar',target}))).length;
  const accesses=[...db.quests.map(q=>q.access),...(db.standaloneAccesses||[])];
  const accessEntities=new Map(accesses.flatMap(a=>(a?.visuals||[]).filter(v=>v.kind!=='npc').map(v=>[v.kind+':'+v.id,v])));
  const accessCount=[...accessEntities.values()].filter(v=>Boolean(accessVisualImage(v))).length;
  const populationEntities=new Map(Object.values(db.illusionMapPopulations||{}).flatMap(p=>p.entries.map(v=>[v.id,v])));
  const populationCount=[...populationEntities.values()].filter(v=>Boolean(populationImage(v))).length;
  const variants=new Map(accesses.flatMap(a=>(a?.visuals||[]).filter(v=>v.kind==='npc').map(v=>[v.id,v])));
  const variantsCovered=[...variants.values()].filter(v=>Boolean(accessVisualImage(v))).length;
  const prerequisites=new Map(db.quests.flatMap(q=>accessRouteSteps(q.access).flatMap(s=>(s.visuals||[]).map(v=>[v.kind+':'+(v.id??v.name),v]))));
  const prerequisiteCount=[...prerequisites.values()].filter(v=>Boolean(accessRouteImage(v))).length;
  const maps=new Set([...db.quests.flatMap(q=>[...(q.maps||[]),...(q.access?.navi?[q.access.navi.split(' ')[0]]:[]),...[...(q.access?.steps||[]),...accessRouteSteps(q.access)].flatMap(s=>s.navi.map(n=>n.split(' ')[0]))]),...(db.standaloneAccesses||[]).flatMap(a=>[...a.maps,a.navi.split(' ')[0],...a.steps.flatMap(s=>s.navi.map(n=>n.split(' ')[0]))])]),mapCount=[...maps].filter(code=>Boolean(gitVisualThumbnail('map',code,code))).length;
  return gitVisualSettings()+'<p><strong>'+stats.total+' imagens privadas</strong> neste dispositivo. '+stats.bundled+' imagens adicionais incorporadas ao pacote web.</p><div class="visual-coverage"><span>Placas <b>'+boardCount+'/'+boards.length+'</b></span><span>NPCs cadastrados <b>'+npcCount+'/'+npcs.length+'</b></span>'+(variants.size?'<span>Variantes de NPC <b>'+variantsCovered+'/'+variants.size+'</b></span>':'')+'<span>Objetos regionais <b>'+objectCount+'/'+objects.length+'</b></span><span>Monstros do Éden <b>'+totalMonsters+'/'+targets.size+'</b></span>'+(advancedMonsters.size?'<span>Monstros da placa 130+ <b>'+advancedCount+'/'+advancedMonsters.size+'</b></span>':'')+'<span>Itens de missões <b>'+itemCount+'/'+items.length+'</b></span><span>Mapas de missões <b>'+mapCount+'/'+maps.size+'</b></span><span>Itens/monstros de acesso <b>'+accessCount+'/'+accessEntities.size+'</b></span>'+(populationEntities.size?'<span>Monstros dos mapas ilusionais <b>'+populationCount+'/'+populationEntities.size+'</b></span>':'')+'<span>Entidades dos pré-requisitos <b>'+prerequisiteCount+'/'+prerequisites.size+'</b></span><span>Itens adicionais <b>'+stats.availableCounts.item+'</b></span><span>Mapas adicionais <b>'+(stats.availableCounts.map||0)+'</b></span></div>'+
    (stats.problem?'<p class="error-text">'+esc(stats.problem)+'</p>':'')+(stats.bundleProblem?'<p class="error-text">'+esc(stats.bundleProblem)+'</p>':'')+
    (stats.local?'<small>'+stats.local+' imagem(ns) com procedência de arquivo local.</small>':'')+
    '<button data-action="visual-import" class="primary" '+(!stats.ready||stats.problem?'disabled':'')+'>Importar pacote de imagens</button><button data-action="visual-clear" class="secondary danger" '+(!stats.total?'disabled':'')+'>Remover imagens importadas</button><small>As imagens importadas ficam separadas do backup dos personagens. Mantenha uma cópia dos pacotes.</small>';
}
// The optional browser picker prepares an ordinary schema-1 pack; the same
// transactional importer is used whether the user selects a file or pastes JSON.
let localVisualRefs=[],localVisualRaster=null,localVisualRead=0,localVisualEpisodes=null,localVisualLoading=null;
function visualLocalMatch(){
  const ref=localVisualRefs.find(r=>r.key===$('#visual-local-id').value);
  $('#visual-local-match').textContent=ref?ref.key+' · '+ref.source:'Escolha uma entidade identificada no catálogo.';
  $('#visual-local-confirm').checked=false;
}
function visualLocalChoices(){
  const select=$('#visual-local-id'),current=select.value,terms=norm($('#visual-local-query').value).trim().split(/\s+/).filter(Boolean);
  const results=localVisualRefs.filter(r=>terms.every(t=>norm([r.key,...r.names].join(' ')).includes(t))).slice(0,40);
  select.innerHTML='<option value="">'+(results.length?'Escolher entidade (até 40 resultados)':'Nenhum resultado')+'</option>'+results.map(r=>'<option value="'+esc(r.key)+'">'+esc(r.name+' · '+r.key)+(window.EdenVisuals.get(r.kind,r.id)?' · já possui imagem':'')+'</option>').join('');
  select.value=results.some(r=>r.key===current)?current:'';
  visualLocalMatch();
}
function loadVisualLocalRefs(){
  if(!window.EdenVisuals||!db)return;
  const known=typeof episodeData!=='undefined'&&episodeData?episodeData:localVisualEpisodes;
  localVisualRefs=window.EdenVisuals.references(db,known);
  visualLocalChoices();
  if(known||localVisualLoading)return;
  localVisualLoading=fetch('episodes.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Episódios indisponíveis.');return r.json();})
    .then(data=>{if(typeof episodeValidate!=='function'||!episodeValidate(data))throw Error('Episódios inválidos.');localVisualEpisodes=data;localVisualRefs=window.EdenVisuals.references(db,data);if($('#visual-local-panel').open)visualLocalChoices();})
    .catch(()=>{if($('#visual-local-panel').open)$('#visual-local-status').textContent='O catálogo do Éden está disponível; não foi possível carregar os itens dos episódios.';})
    .finally(()=>{localVisualLoading=null;});
}
function resetVisualLocal(){
  localVisualRead++;localVisualRaster=null;
  $('#visual-local-panel').open=false;
  $('#visual-local-query').value='';$('#visual-local-id').innerHTML='<option value="">Escolher entidade</option>';
  $('#visual-local-file').value='';$('#visual-local-description').value='';$('#visual-local-confirm').checked=false;
  $('#visual-local-preview').hidden=true;$('#visual-local-preview').removeAttribute?.('src');$('#visual-local-status').textContent='';$('#visual-local-match').textContent='';
}
async function visualLocalFileChanged(ev){
  const token=++localVisualRead,preview=$('#visual-local-preview'),status=$('#visual-local-status');
  localVisualRaster=null;preview.hidden=true;preview.removeAttribute?.('src');$('#visual-local-confirm').checked=false;
  const file=ev.target.files?.[0];if(!file){status.textContent='';return;}
  status.textContent='Validando imagem local…';
  try{
    const raster=await window.EdenVisuals.readLocalFile(file);
    if(token!==localVisualRead)return;
    localVisualRaster=raster;preview.src='data:'+raster.mime+';base64,'+raster.data;preview.hidden=false;
    status.textContent='Confira a prévia, o ID e a procedência.';
  }catch(e){if(token===localVisualRead)status.textContent=e.message||'Não foi possível ler a imagem.';}
}
function prepareVisualLocal(){
  const status=$('#visual-local-status');
  try{
    if($('#visual-submit').disabled)throw Error('Aguarde a importação.');
    if($('#visual-text').value.trim())throw Error('Importe ou limpe o pacote já escrito antes de preparar outra imagem.');
    const ref=localVisualRefs.find(r=>r.key===$('#visual-local-id').value);
    if(!ref||!localVisualRaster||!$('#visual-local-confirm').checked)throw Error('Selecione a entidade, o arquivo e confirme a identificação.');
    const {mime,data,filename}=localVisualRaster;
    const record=window.EdenVisuals.validateRecord({key:ref.key,name:ref.name,source:ref.source,mime,data,provenance:{type:'local',filename,description:$('#visual-local-description').value,confirmed:true}});
    $('#visual-text').value=JSON.stringify({schema:1,images:[record]});
    $('#visual-import-status').textContent='Imagem preparada. Toque em Importar para salvar neste dispositivo.';
    resetVisualLocal();
  }catch(e){status.textContent=e.message||'Não foi possível preparar a imagem.';}
}
function settings() {
  const panel=(key,title)=>'<details name="settings-sections" class="settings-panel disclosure-section panel" data-settings="'+key+'" '+(settingsOpen===key?'open':'')+'><summary>'+title+'</summary><div class="settings-content">';
  return '<div class="heading"><div><h1>Configurações</h1><p>Gerencie personagens, backups e atualizações.</p></div></div><div class="settings-grid">'+
    applicationKeySettings()+panel('profiles','Personagens')+'<label>Personagem ativo<select id="settings-profile">'+listOfProfiles()+'</select></label><label>Nível base<input id="settings-level" type="number" inputmode="numeric" min="1" max="300" value="'+profile().level+'"></label><button data-action="new-profile" class="primary">Criar outro personagem</button><button data-action="rename-profile" class="secondary">Renomear personagem</button><button data-action="reset-progress" class="secondary danger">Reiniciar objetivos (manter missões)</button>'+clearRouteButton()+'<button data-action="delete-profile" class="secondary danger" '+(Object.keys(state.profiles).length<2?'disabled':'')+'>Excluir personagem ativo</button></div></details>'+
    panel('interface','Interface')+disclosureControls()+'</div></details>'+
    panel('updates','Atualizações')+'<p><strong>Catálogo v'+esc(db.version)+'</strong> · '+esc(db.updated)+'</p><p>'+db.quests.length+' missões cadastradas. '+(window.EdenHost?'O APK atualiza a interface, dados e imagens incorporadas do GitHub, sem reinstalar.':window.EdenPersonalOffline?'Cópia pessoal integral, funciona sem Internet. Para receber uma versão nova, abra o APK ou substitua esta cópia.':'Atualize a página para obter o catálogo mais recente hospedado neste endereço.')+'</p><button class="primary" data-action="sync" '+(syncing?'disabled':'')+'>'+(syncing?'Atualizando…':'Verificar atualização')+'</button><p id="sync-status" role="status"></p>'+externalLink('https://github.com/pabloerlis/Ragnarok-Eden','Repositório do projeto')+'</div></details>'+
    panel('visuals','Imagens')+visualSettings()+'</div></details>'+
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
  $('#side-boards').innerHTML=boards.map(b=>'<button data-board="'+esc(b)+'" aria-pressed="'+((b==='Todas'?!selectedBoards().length:selectedBoards().includes(b))&&view==='catalog')+'" class="'+((b==='Todas'?!selectedBoards().length:selectedBoards().includes(b))&&view==='catalog'?'active':'')+'">'+esc(boardName(b))+'<span class="board-count">'+(b==='Todas'?db.quests.length:db.quests.filter(q=>q.board===b).length)+'</span></button>').join('');
  $$('.sidebar-nav [data-view], .bottom-nav [data-view]').forEach(b=>{
    const active=b.dataset.view===view||(view==='optimizer'&&b.dataset.view==='catalog')||(['episodes','league','instances'].includes(view)&&b.dataset.view==='activities');
    b.classList.toggle('active',active);
    if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
  });
  $('#breadcrumb').textContent={catalog:'Quadro de missões · '+(selectedBoards().length>1?selectedBoards().length+' placas':boardName(selectedBoards()[0]||'Todas')),plan:'Minha rota',access:'Acessos',settings:'Configurações',optimizer:'Planejador de XP',guides:'Builds e guias',episodes:'Episódios e quests'}[view];
}
function focusKey(el) {
  if(!el||el===document.body)return null;
  if(el.id)return '#'+el.id;
  const d=el.dataset||{};
  if(d.action==='access-toggle'&&/^[a-zA-Z0-9_]{1,64}$/.test(d.value||''))return '[data-action="access-toggle"][data-value="'+d.value+'"]';
  if(['sheet-access','illusion-guide'].includes(d.action)&&validId(d.id)&&/^[a-zA-Z0-9_]{1,64}$/.test(d.map||''))return '[data-action="'+d.action+'"][data-id="'+d.id+'"][data-map="'+d.map+'"]';
  if(d.action==='sheet-map'&&d.id&&validId(d.id)&&/^[a-zA-Z0-9_]+$/.test(d.map||''))return '[data-action="sheet-map"][data-id="'+d.id+'"][data-map="'+d.map+'"]';
  if(d.action==='opportunity-accept'&&d.id&&validId(d.id)&&/^[a-zA-Z0-9_]+$/.test(d.map||''))return '[data-action="opportunity-accept"][data-id="'+d.id+'"][data-map="'+d.map+'"]';
  if(d.id&&validId(d.id)&&d.action) return '[data-id="'+d.id+'"][data-action="'+d.action+'"]'+(d.index!=null?'[data-index="'+d.index+'"]':'');
  if(d.board)return (el.closest?.('.side-boards')?'.side-boards ':'.chips ')+'[data-board="'+d.board+'"]';
  if(d.facetKey&&d.action==='facet-check')return '[data-facet-key="'+d.facetKey+'"][value="'+CSS.escape(el.value)+'"]';
  if(d.filter)return '[data-action="route-filter"][data-filter="'+d.filter+'"]';
  if(d.action==='route-mode')return '[data-action="route-mode"][data-key="'+d.key+'"]';
  return null;
}
/* One modal surface, a bounded navigation stack. The catalog stays mounted
   underneath; each frame restores its own scroll and focus after returning. */
function sheetQuest(id){return db?.quests.find(q=>q.id===id);}
function sheetFrameValid(f){
  if(!f||!validId(f.id))return false;
  if(f.kind==='access'){const d=accessDescriptor(f.id);return !!d&&(!f.map||d.maps.includes(f.map));}
  if(!['mission','details','map'].includes(f.kind)||!sheetQuest(f.id))return false;
  if(f.kind!=='map')return true;
  return typeof f.map==='string'&&/^[a-zA-Z0-9_]{1,64}$/.test(f.map)&&
    (sheetQuest(f.id).maps.includes(f.map)||Object.prototype.hasOwnProperty.call(db.mapLabels||{},f.map)||Object.prototype.hasOwnProperty.call(db.mapAdjacency||{},f.map)||Object.values(db.mapAdjacency||{}).some(v=>v.includes(f.map)));
}
function sheetKey(f){return f.kind+':'+(f.kind==='map'?f.map:f.kind==='access'?(accessDescriptor(f.id)?.a.id||f.id):f.id);}
function sheetName(f){const q=sheetQuest(f.id);return f.kind==='access'?(accessDescriptor(f.id)?.a.title||'Acesso'):f.kind==='map'?(db.mapLabels?.[f.map]||f.map):f.kind==='details'?'Acesso e detalhes':q?.name||'Missão';}
function sheetRootName(){const first=sheetQuest(sheetStack[0]?.id);return sheetRootView==='plan'?'Minha rota':sheetRootView==='access'?'Acessos':first?plaqueLabel(first.board):'Placas do Éden';}
let sheetHistoryManaged=false;
function sheetHistoryData(){return {session:sheetSession,frames:sheetStack.map(f=>({...f})),rootScroll:sheetRootScroll,rootFocus:sheetRootFocus,rootView:sheetRootView};}
function saveSheetHistory(){
  if(!sheetHistoryManaged)return;
  try{window.history.replaceState({...window.history.state,edenSheets:sheetHistoryData()},'');}catch{sheetHistoryManaged=false;}
}
function captureSheetFrame(trigger){
  const f=sheetStack.at(-1);if(!f)return;
  const body=$('#sheet-body');
  f.scroll=Math.max(0,body?.scrollTop||0);f.focus=focusKey(trigger||document.activeElement)||'';
  f.disclosures=[...(body?.querySelectorAll?.('details')||[])].map((d,i)=>d.open?i:-1).filter(i=>i>=0);
  saveSheetHistory();
}
function mapSheetContent(f){
  const m=f.map,rows=(F.relationIndex(db).byMap.get(m)||[]).slice().sort((a,b)=>
    Number(a.level>profile().level)-Number(b.level>profile().level)||Number(status(a)==='delivered')-Number(status(b)==='delivered')||a.name.localeCompare(b.name,'pt-BR'));
  const neighbors=(db.mapAdjacency?.[m]||[]).filter(x=>typeof x==='string');
  return '<section class="sheet-map-card"><div class="sheet-map-portrait">'+gitVisualThumbnail('map',m,db.mapLabels?.[m]||m)+'</div><div>'+mapButton(m)+pendingMapLink(m)+'</div></section>'+
    mapAccessContent(m)+(db.boardMapMonsters?.[m]?'<details class="map-section board-map-monsters"><summary>Monstros do mapa · '+db.boardMapMonsters[m].entries.length+' fichas</summary>'+boardMapRoster(m)+'</details>':'')+'<section class="sheet-section"><h3>Missões neste mapa</h3>'+(rows.length?rows.map(q=>'<button class="sheet-list-row" data-action="sheet-mission" data-id="'+esc(q.id)+'"><div class="sheet-list-text"><strong>'+esc(q.name)+'</strong><small>'+esc(plaqueLabel(q.board))+' · Nv. '+q.level+' · '+number(q.xpBase)+' XP base</small>'+compactObjectiveSummary(displayObjectives(q))+'</div><span class="sheet-list-side">'+statusChip(q,status(q))+'<span aria-hidden="true">›</span></span></button>').join(''):'<p class="muted">Nenhuma missão de caça com esse mapa confirmado no catálogo.</p>')+'</section>'+
    (neighbors.length?'<section class="sheet-section"><h3>Mapas conectados</h3>'+neighbors.map(n=>'<button class="sheet-list-row" data-action="sheet-map" data-id="'+esc(f.id)+'" data-map="'+esc(n)+'"><div class="sheet-list-text"><strong>'+esc(db.mapLabels?.[n]||n)+'</strong><small>'+esc(n)+' · conexão registrada</small></div><span aria-hidden="true">›</span></button>').join('')+'<p class="muted">Acesso e passagem sujeitos às condições do jogo.</p></section>':'');
}
function sheetMeta(f,q){
  if(f.kind==='access'){const a=accessDescriptor(f.id).a;return '<span class="sheet-chip">'+esc(accessLabels[a.type])+'</span>'+(a.level?'<span class="sheet-chip '+(a.level>profile().level?'sheet-locked':'')+'">Nível '+a.level+'</span>':'');}
  if(f.kind==='map')return '<span class="sheet-chip">Mapa · '+esc(f.map)+'</span><span class="sheet-chip">'+(F.relationIndex(db).byMap.get(f.map)||[]).length+' missões</span>';
  return '<span class="sheet-chip">'+esc(plaqueLabel(q.board))+'</span><span class="sheet-chip '+(q.level>profile().level?'sheet-locked':'')+'">Nível '+q.level+(q.level>profile().level?' · acima do seu nível':'')+'</span>'+statusChip(q,status(q));
}
function sheetDetailCredit(q){return q.objectives.some(o=>monsterThumbnail(o))?'<p class="monster-credit">© Gravity Co., Ltd. &amp; Lee MyoungJin(studio DTDS). All Rights Reserved. Published by GungHo Online Entertainment, Inc. Reutilização e redistribuição proibidas. · '+externalLink('https://ragnarokonline.gungho.jp/support/play-manner/copyright.html','Créditos e condições de uso')+'</p>':'';}
function renderSheet(direction='refresh',focus=null){
  const f=sheetStack.at(-1),dialog=$('#mission-sheet'),body=$('#sheet-body');
  if(!f||!dialog||!body)return;
  if(!sheetFrameValid(f)){applySheetStack([], 'back');return;}
  clearTimeout(sheetCloseTimer);
  const q=sheetQuest(f.id),depth=sheetStack.length,scroll=direction==='refresh'?(body.scrollTop||0):(f.scroll||0);
  const active=focus||(direction==='refresh'?focusKey(document.activeElement):f.focus);
  const disclosed=direction==='refresh'?[...(body.querySelectorAll?.('details')||[])].map((d,i)=>d.open?i:-1).filter(i=>i>=0):(f.disclosures||[]);
  dialog.classList.remove?.('sheet-exiting');
  if(dialog.dataset){dialog.dataset.depth=String(depth);dialog.dataset.kind=f.kind;dialog.dataset.motion=direction;}
  $('#sheet-context').textContent=f.kind==='access'?'Guia de acesso':f.kind==='details'?q.name:f.kind==='map'?'Explorar mapa':'Missão · '+(q.group||plaqueLabel(q.board));
  $('#sheet-title').textContent=sheetName(f);
  $('#sheet-meta').innerHTML=sheetMeta(f,q);
  $('#sheet-trail').innerHTML='<button data-action="sheet-ancestor" data-depth="0">'+esc(sheetRootName())+'</button>'+sheetStack.map((x,i)=>'<span class="sheet-trail-divider" aria-hidden="true">›</span>'+(i===depth-1?'<span aria-current="page" class="sheet-trail-current" title="'+esc(sheetName(x))+'">'+esc(sheetName(x))+'</span>':'<button data-action="sheet-ancestor" data-depth="'+(i+1)+'" title="'+esc(sheetName(x))+'">'+esc(sheetName(x))+'</button>')).join('');
  body.innerHTML=f.kind==='mission'?card(q,true,'base',true):f.kind==='map'?mapSheetContent(f):f.kind==='access'?accessSheetContent(f):'<section class="sheet-detail-content details">'+missionDetails(q,sheetDetailCredit(q))+'</section>';
  const disclosures=body.querySelectorAll?.('details')||[];for(const i of disclosed)if(disclosures[i])disclosures[i].open=true;
  if(!dialog.open){try{dialog.showModal();}catch{dialog.setAttribute?.('open','');}}
  document.documentElement?.classList?.add('sheet-open');
  if(direction!=='refresh'){
    // Restart CSS animation only when moving across the hierarchy, not on checks.
    body.classList.remove?.('sheet-enter','sheet-return');void body.offsetWidth;
    body.classList.add?.(direction==='back'?'sheet-return':'sheet-enter');
    const trail=$('#sheet-trail');if(trail)trail.scrollLeft=trail.scrollWidth||0;
  }
  body.scrollTop=scroll;
  if(active&&direction!=='forward'&&direction!=='open'){try{body.querySelector?.(active)?.focus?.({preventScroll:true});}catch{}}
  else if(direction!=='refresh')$('#sheet-title')?.focus?.({preventScroll:true});
}
function closeSheetSurface(){
  const dialog=$('#mission-sheet');if(!dialog)return;
  const finish=()=>{
    if(sheetStack.length)return;
    if(dialog.open)dialog.close();
    document.documentElement?.classList?.remove('sheet-open');
    dialog.classList.remove?.('sheet-exiting');
    $('#sheet-body').innerHTML='';$('#sheet-toast').hidden=true;
    if(sheetRootView===view){window.scrollTo(0,sheetRootScroll);if(sheetRootFocus)($(sheetRootFocus)||$('#page'))?.focus?.({preventScroll:true});}
  };
  if(dialog.open&&!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches){dialog.classList.add?.('sheet-exiting');sheetCloseTimer=setTimeout(finish,170);}
  else finish();
}
function applySheetStack(frames,direction='back'){
  sheetStack=frames.filter(sheetFrameValid).slice(0,12).map(f=>({...f}));
  if(sheetStack.length)renderSheet(direction);else closeSheetSurface();
}
function openSheet(frame,trigger){
  if(!sheetFrameValid(frame)||sheetHistoryPending)return false;
  const existing=sheetStack.findIndex(f=>sheetKey(f)===sheetKey(frame));
  if(existing!==-1){sheetGoTo(existing+1);return true;}
  if(sheetStack.length>=12){toast('Limite de janelas atingido. Volte a uma janela anterior.');return false;}
  const first=!sheetStack.length;
  if(first){
    sheetRootScroll=window.scrollY||0;sheetRootFocus=focusKey(trigger)||'';sheetRootView=view;
    sheetHistoryManaged=false;
    try{if(window.history?.pushState){window.history.replaceState({...window.history.state,edenSheets:sheetHistoryData()},'');sheetHistoryManaged=true;}}catch{}
  }else{
    const parent=sheetStack.at(-1);
    if(parent.kind==='map'&&frame.kind==='mission'&&sheetQuest(frame.id).maps.includes(parent.map))opportunityMaps.set(frame.id,parent.map);
    captureSheetFrame(trigger);
  }
  sheetStack.push({...frame,scroll:0,focus:''});
  if(sheetHistoryManaged)try{window.history.pushState({...window.history.state,edenSheets:sheetHistoryData()},'');}catch{sheetHistoryManaged=false;}
  renderSheet(first?'open':'forward');
  return true;
}
function sheetGoTo(depth){
  if(!Number.isInteger(depth)||depth<0||depth>=sheetStack.length||sheetHistoryPending)return;
  const steps=sheetStack.length-depth,target=sheetStack.slice(0,depth);
  if(sheetHistoryManaged){
    try{
      sheetHistoryPending=true;
      window.history.go(-steps);
      applySheetStack(target,'back');
      // Browser/WebView implementations may refuse history traversal.
      setTimeout(()=>{if(sheetHistoryPending){sheetHistoryPending=false;sheetHistoryManaged=false;}},500);
      return;
    }catch{sheetHistoryPending=false;sheetHistoryManaged=false;}
  }
  applySheetStack(target,'back');
}
window.addEventListener?.('popstate',ev=>{
  const h=ev.state?.edenSheets,wasPending=sheetHistoryPending;sheetHistoryPending=false;
  if(h?.session===sheetSession&&h.rootView===view){
    const frames=Array.isArray(h.frames)?h.frames:[];
    sheetHistoryManaged=true;sheetRootScroll=h.rootScroll||0;sheetRootFocus=h.rootFocus||'';sheetRootView=h.rootView;
    if(wasPending&&frames.length===sheetStack.length&&frames.every((f,i)=>sheetKey(f)===sheetKey(sheetStack[i])))return;
    applySheetStack(frames,frames.length>sheetStack.length?'forward':'back');
  }else if(sheetStack.length){sheetHistoryManaged=false;applySheetStack([],'back');}
});
$('#mission-sheet').addEventListener('cancel',ev=>{ev.preventDefault();sheetGoTo(sheetStack.length-1);});
// The Android shell consults this hook on the system back: it closes the
// top-most native dialog (profile, backup, import, clear-route). The mission
// window is deliberately excluded — it owns the browser history, so the
// shell's WebView goBack() walks it through popstate instead.
window.edenAndroidBack=function(){
  const open=[...document.querySelectorAll('dialog[open]')].filter(d=>d.id!=='mission-sheet');
  if(open.length){open[open.length-1].close();return true;}
  return false;
};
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
  const library=$('.route-library'),optimizerCfg=$('.optimizer-config'),guideCfg=$('.guide-settings'),manager=$('.map-manager');if(typeof library?.open==='boolean')routeLibraryOpen=library.open;if(typeof optimizerCfg?.open==='boolean')optimizerOpen=optimizerCfg.open;if(typeof guideCfg?.open==='boolean')guideSettingsOpen=guideCfg.open;if(typeof manager?.open==='boolean')accessMapManagerOpen=manager.open;
  const saved=$('.saved-disclosure');if(typeof saved?.open==='boolean')savedFiltersOpen=saved.open;
  const oldTools=$('.catalog-tools');if(typeof oldTools?.open==='boolean')toolsOpen=oldTools.open;
  setThemes();refreshSide();
  $('#page').innerHTML=view==='guides'?boosterPage():view==='episodes'?episodePage():['league','instances'].includes(view)?activityDetailPage(view):view==='activities'?activitiesPage():({catalog,plan:route,access:accessPage,settings,optimizer:optimizerPage})[view]();
  syncingUI();
  if(sheetStack.length)renderSheet('refresh',focus);else if(focus) $(focus)?.focus?.({preventScroll:true});
  if(view==='catalog'){const chip=$('.filters .chip.active'),parent=chip?.parentElement;if(parent&&parent.scrollWidth>parent.clientWidth)parent.scrollLeft=Math.max(0,chip.offsetLeft-parent.offsetLeft-(parent.clientWidth-chip.offsetWidth)/2);}
  scheduleStickyMetrics();
}
function renderResults(resetLimit=true) {
  if(view!=='catalog')return;
  if(resetLimit){visibleLimit=48;pages.delete('catalog-list');for(const key of pages.keys())if(key.startsWith('board:'))pages.delete(key);}
  const qs=filtered();
  $('#result-count').textContent=missionCount(qs.length);
  $('#search-level-notice').innerHTML=searchLevelNotice(qs);
  const panel=$('#accept-panel');if(panel)panel.innerHTML=acceptPanel();
  if(resetLimit)maybeRevealMatchingBoard(qs);
  const focus=focusKey(document.activeElement);
  $('#results').innerHTML=catalogResults(qs);
  $('#search-suggestions').innerHTML=searchSuggestions(qs);
  if(focus)$(focus)?.focus?.({preventScroll:true});
  const bulkCount=$('.bulk-disclosure .disclosure-count');if(bulkCount)bulkCount.textContent=bulkCandidates('filtered').length+' elegíveis';
  $('#advanced-count').textContent=activeAdvanced(getPrefs());updateFilterUI(qs);
  const clear=$('[data-action="clear-search"]');if(clear)clear.hidden=!getPrefs().query;
}
function switchView(v) {
  if(!['catalog','plan','access','settings','optimizer','guides','episodes','activities','league','instances'].includes(v)||!db)return;
  const changed=v!==view;
  if(changed&&sheetStack.length)sheetGoTo(0);
  if(changed)clearSelection();view=v;if(v==='guides')boosterLoad();if(v==='episodes'&&changed)episodeResetStage();if(['episodes','league','instances'].includes(v))episodeLoad();if(v==='plan'&&routeInstanceKeys().length)episodeLoad();render();window.scrollTo(0,0);
  if(changed) $('#page').focus?.({preventScroll:true});
}
// Bridge v2 reports actual transferred bytes; v1 only reports the final result.
const syncLabels={
  checking:'Verificando atualização', manifest:'Validando manifesto',
  reusing:'Reaproveitando arquivos locais', archive:'Baixando pacote compactado',
  downloading:'Baixando arquivos', verifying:'Verificando arquivo',
  validating:'Validando pacote', installing:'Instalando atualização',
  installed:'Atualização instalada', current:'Você já está atualizado',
  error:'Atualização não aplicada', legacy:'Sincronizando atualização', result:'Sincronização concluída'
};
const syncTerminal=new Set(['installed','current','error','result']);
let syncSnapshot=null;
function syncCount(n){return Number.isSafeInteger(n)&&n>=0?n:0;}
function syncBytes(n){return n>=1048576?(n/1048576).toFixed(2).replace('.',',')+' MiB':(n/1024).toFixed(1).replace('.',',')+' KiB';}
function syncView(snapshot){
  const phase=snapshot.phase;
  const total=syncCount(snapshot.totalBytes), bytes=Math.min(total,syncCount(snapshot.bytes));
  const totalFiles=syncCount(snapshot.totalFiles), files=Math.min(totalFiles,syncCount(snapshot.files));
  const terminal=syncTerminal.has(phase);
  const measured=total>0&&['downloading','verifying','validating','installing','installed'].includes(phase);
  const percent=measured?Math.floor(100*bytes/total):null;
  const detail=terminal?(snapshot.message||syncLabels[phase]):phase==='legacy'?'O APK atual não informa etapas nem quantidade baixada. Instale o APK-base 2 para progresso detalhado.':[
    totalFiles?files+' de '+totalFiles+' arquivos verificados':'',
    measured?syncBytes(bytes)+' / '+syncBytes(total):'',
    snapshot.file?String(snapshot.file):''
  ].filter(Boolean).join(' · ');
  return {phase,terminal,percent,detail,label:syncLabels[phase]};
}
function syncingUI() {
  $('#sync').disabled=syncing||window.EdenPersonalOffline===true;
  $('#sync-label').textContent=syncing?'Atualizando…':'Atualizar';
  $('#sync-icon').classList.toggle('sync-spinning',syncing);
  $$('[data-action="visual-key-import"]').forEach(b=>{b.disabled=syncing;});
  $$('[data-action="sync"]').forEach(b=>{b.disabled=syncing||window.EdenPersonalOffline===true;if(view==='settings')b.textContent=syncing?'Atualizando…':'Verificar atualização';});
  const panel=$('#sync-progress');
  panel.hidden=!syncSnapshot;
  if(!syncSnapshot){const status=$('#sync-status');if(status)status.textContent='';scheduleStickyMetrics();return;}
  const display=syncView(syncSnapshot),bar=$('#sync-progress-bar');
  if($('#sync-stage').textContent!==display.label)$('#sync-stage').textContent=display.label;
  $('#sync-percent').textContent=display.percent===null?'':display.percent+'% dos dados';
  $('#sync-detail').textContent=display.detail;
  $('#sync-dismiss').hidden=!display.terminal;
  bar.hidden=display.terminal&&display.phase!=='installed';
  if(display.percent===null)bar.removeAttribute?.('value');else bar.value=display.percent;
  const status=$('#sync-status');if(status)status.textContent=display.label+(display.detail?' — '+display.detail:'');
  scheduleStickyMetrics();
}
function receiveSyncProgress(snapshot){
  if(!snapshot||typeof snapshot.phase!=='string'||!Object.prototype.hasOwnProperty.call(syncLabels,snapshot.phase))return;
  syncSnapshot=snapshot;
  syncing=!syncTerminal.has(snapshot.phase);
  syncingUI();
}
window.edenSyncProgress=receiveSyncProgress;
function restoreNativeSync(){
  try{
    if(typeof window.EdenHost?.getSyncProgress==='function'){
      const snapshot=JSON.parse(window.EdenHost.getSyncProgress());
      receiveSyncProgress(snapshot);
    }
  }catch{/* Old shell or unavailable native snapshot. */}
}
function sync() {
  if(syncing||window.EdenPersonalOffline===true)return;
  if(window.EdenHost){
    receiveSyncProgress({phase:typeof window.EdenHost.getSyncProgress==='function'?'checking':'legacy'});
    try {window.EdenHost.sync();} catch {receiveSyncProgress({phase:'error',message:'Falha ao iniciar atualização.'});}
  }else location.reload();
}
window.edenSyncResult=function(msg) {
  // Native v2 already emitted an explicit terminal event before the legacy callback.
  if(syncSnapshot&&syncTerminal.has(syncSnapshot.phase)&&typeof window.EdenHost?.getSyncProgress==='function')return;
  const message=String(msg||'Sincronização concluída.');
  receiveSyncProgress({phase:/não aplicada|falha/i.test(message)?'error':/versão mais recente/i.test(message)?'current':'result',message});
  toast(message);
};
$('#sync-dismiss').addEventListener('click',()=>{if(!syncing){syncSnapshot=null;syncingUI();}});
restoreNativeSync();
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
    state.active=k;routeQuery='';clearSelection();guideKey='';optimizer.target=0;if(typeof boosterResetStage==='function')boosterResetStage();if(typeof episodeResetStage==='function')episodeResetStage();pages.clear();openDetails.clear();openMissions.clear();openBoards.clear();openSteps.clear();persist();render();
  }
}
function changeLevel(value) {
  const n=Number(value);
  if(!Number.isInteger(n)||n<1||n>300){toast('Informe um nível inteiro entre 1 e 300.');render();return;}
  profile().level=n;optimizer.target=0;if(typeof boosterResetStage==='function')boosterResetStage();pages.clear();persist();render();
}
function resetFilters() {
  const old=getPrefs();state.prefs={...old,...cleanFilterSet({})};pages.clear();openBoards.clear();openMissions.clear();openFacets.clear();appliedOpen=false;for(const k of Object.keys(facetSearches))delete facetSearches[k];visibleLimit=48;advancedOpen=false;persist();render();
}
function newProfile() {
  const d=$('#profile-dialog');
  if(Object.keys(state.profiles).length>=100){toast('Limite de 100 personagens atingido.');return;}
  $('#profile-name').value='';$('#profile-level').value=profile().level;
  if(!d.open)d.showModal();
}
function advance(q) {
  const s=status(q);
  if(q.weeklyGuide&&s!=='available'&&(q.level>profile().level||weeklyNeedsChoice(q))){toast('Selecione a purificação recebida de Agnes.');return;}
  if(s==='delivered'&&q.repeat&&!confirm(q.weeklyGuide?'Agnes já liberou uma nova missão semanal no jogo? Iniciar novo ciclo limpa a variante e o abate anteriores.':'Já reiniciou esta caçada no jogo? Iniciar um novo ciclo zera apenas os objetivos desta missão no aplicativo.'))return;
  if(s==='working'&&q.objectives.length-entry(q).checks.length>1&&!confirm('Marcar todos os objetivos desta missão como concluídos?'))return;
  setEntry(q,e=>{
    if(s==='available')e.selected=true;
    else if(s==='working')e.checks=q.objectives.map((_,i)=>i);
    else if(s==='ready')e.delivered=true;
    else {e.delivered=false;if(q.repeat)e.checks=[];if(q.weeklyGuide)delete e.weeklyVariant;}
  });
}
function requestClearRoute() {
  const records=Object.values(profile().progress);
  if(!records.length&&!routeInstanceKeys().length)return;
  const count=records.filter(e=>e.selected).length+routeInstanceKeys().length, dialog=$('#clear-route-dialog');
  clearRouteProfile=state.active;
  $('#clear-route-summary').textContent='Personagem: '+profile().name+' · '+count+' '+(count===1?'missão na rota':'missões na rota')+'.';
  if(!dialog.open)dialog.showModal();
}
function clearRoute() {
  const active=profile(), previous=active.progress;
  const keys=routeInstanceKeys(),previousPlans=active.instancePlans,previousLeague=active.leaguePlans;
  if(!Object.keys(previous).length&&!keys.length)return false;
  active.progress=Object.create(null);
  if(keys.length){active.instancePlans={...previousPlans};active.leaguePlans={...previousLeague};for(const key of keys){const plans=key.startsWith('liga-')?active.leaguePlans:active.instancePlans;plans[key]={...plans[key],selected:false};}}
  // If storage fails, retain the original progress instead of showing a false reset.
  if(!persist()){active.progress=previous;active.instancePlans=previousPlans;active.leaguePlans=previousLeague;render();return false;}
  undoByProfile.set(state.active,previous);undoInstancesByProfile.set(state.active,keys);clearSelection();guideKey='';
  planFilter='all';routeQuery='';routeMode='checklist';pages.clear();openMissions.clear();openSteps.clear();openDetails.clear();
  render();window.scrollTo(0,0);
  toast('Rota limpa. Você pode desfazer nesta sessão.');
  return true;
}
function resetProgress() {
  if(!confirm('Reiniciar os objetivos e as entregas das missões de campo do personagem ativo? As instâncias têm ciclo próprio. As missões continuarão na rota.'))return;
  for(const e of Object.values(profile().progress)){e.checks=[];e.delivered=false;delete e.weeklyVariant;}
  persist();render();toast('Ciclo reiniciado.');
}
function deleteProfile() {
  if(Object.keys(state.profiles).length<2)return;
  if(!confirm('Excluir "'+profile().name+'" e todo o seu progresso local? Esta ação não pode ser desfeita sem backup.'))return;
  undoByProfile.delete(state.active);undoInstancesByProfile.delete(state.active);routeQuery='';clearSelection();guideKey='';delete state.profiles[state.active];state.active=Object.keys(state.profiles)[0];if(typeof episodeResetStage==='function')episodeResetStage();persist();render();toast('Personagem excluído.');
}
document.addEventListener('click',ev=>{
  const b=ev.target.closest?.('button');if(!b)return;
  if(b.dataset.view){switchView(b.dataset.view);return;}
  if(b.dataset.board){
    openBoard(b.dataset.board);if(b.dataset.board!=='Todas')revealBoardContents('board-toggle-'+missionBoards.indexOf(b.dataset.board));return;
  }
  const a=b.dataset.action,id=b.dataset.id,q=db?.quests.find(q=>q.id===id);
  if(a?.startsWith('booster-')){boosterAction(b);return;}
  if(a?.startsWith('episode-')){episodeAction(b);return;}
  switch(a){
    case 'board-toggle':if(missionBoards.includes(b.dataset.key)){toggleItem(openBoards,b.dataset.key,getPrefs().boardLimit);renderResults(false);revealBoardContents(b.id);}break;
    case 'sheet-back':sheetGoTo(sheetStack.length-1);break;
    case 'sheet-close':sheetGoTo(0);break;
    case 'sheet-ancestor':sheetGoTo(Number(b.dataset.depth));break;
    case 'sheet-mission':if(q)openSheet({kind:'mission',id:q.id},b);break;
    case 'sheet-access':openSheet({kind:'access',id,map:b.dataset.map||''},b);break;
    case 'sheet-details':if(q)openSheet({kind:'details',id:q.id},b);break;
    case 'sheet-map':if(q)openSheet({kind:'map',id:q.id,map:b.dataset.map},b);break;
    case 'mission-toggle':if(q){if(getPrefs().missionPresentation==='sheets')openSheet({kind:'mission',id:q.id},b);else{toggleItem(openMissions,q.id,getPrefs().missionLimit);render();keepHeaderInView(b.id);}}break;
    case 'step-toggle':toggleItem(openSteps,b.dataset.key,getPrefs().missionLimit);render();keepHeaderInView(b.id);break;
    case 'accept-board':if(missionBoards.includes(b.dataset.key))requestAcceptBulk('board',b.dataset.key);break;
    case 'accept-board-filtered':if(missionBoards.includes(b.dataset.key))requestAcceptBulk('filtered',b.dataset.key);break;
    case 'remove-filter':removeFacet(b.dataset.key,b.dataset.value);break;
    case 'clear-facet':if(b.dataset.key==='boards'){getPrefs().board='Todas';getPrefs().facets.boards=[];pages.clear();persist();render();}else if(F.keys.includes(b.dataset.key)){getPrefs().facets[b.dataset.key]=[];persist();renderResults();}break;
    case 'show-filter-results':{const d=$('.filter-advanced');if(d)d.open=false;advancedOpen=false;$('#result-count')?.scrollIntoView?.({block:'start'});break;}
    case 'copy':copy(b.dataset.value);break;
    case 'clear-filters':resetFilters();break;
    case 'clear-route-search':{const input=$('#route-search');if(input){input.value='';updateRouteSearch('');input.focus?.({preventScroll:true});}break;}
    case 'clear-search':getPrefs().query='';$('#search').value='';persist();renderResults();$('#search').focus?.();break;
    case 'global-search':openBoard('Todas',{keepQuery:true});$('#search').focus?.({preventScroll:true});break;
    case 'page-prev':case 'page-next':{
      const key=b.dataset.key,delta=a==='page-next'?1:-1;
      if(!key?.startsWith('board:')&&!key?.startsWith('route:')&&!['journey','catalog-list','optimizer'].includes(key))break;
      pages.set(key,Math.max(0,(pages.get(key)||0)+delta));render();
      const anchor=key==='optimizer'?$('#optimizer-results'):key==='catalog-list'?$('#result-count'):key==='journey'?$('#journey-title'):key.startsWith('board:')?$('#board-toggle-'+missionBoards.indexOf(key.slice(6))):$('#route-lane-'+key.slice(6));
      anchor?.scrollIntoView?.({block:'start'});anchor?.focus?.({preventScroll:true});break;
    }
    case 'toggle-selection':selectionMode=!selectionMode;selectedIds.clear();if(view==='plan'&&selectionMode)routeMode='checklist';render();break;
    case 'clear-selection':selectedIds.clear();render();break;
    case 'batch-selected-accept':acceptPicked();break;
    case 'batch-selected-remove':removePicked();break;
    case 'undo-removal':undoRemoval();break;
    case 'favorite':if(q){const f=getPrefs().favorites;getPrefs().favorites=f.includes(id)?f.filter(x=>x!==id):[...f,id];persist();render();}break;
    case 'toggle-favorites':getPrefs().favoritesOnly=!getPrefs().favoritesOnly;pages.clear();persist();render();break;
    case 'suggestion':getPrefs().query=b.dataset.value;$('#search').value=b.dataset.value;persist();renderResults();break;
    case 'preset-save':saveNamed('preset');break;
    case 'route-save':saveNamed('route');break;
    case 'preset-apply':case 'preset-rename':case 'preset-delete':case 'route-apply':case 'route-rename':case 'route-delete':case 'route-duplicate':manageNamed(a,Number(b.dataset.index));break;
    case 'guide-next':case 'guide-prev':moveGuide(a==='guide-next'?1:-1);break;
    case 'guide-ready':routeMode='checklist';planFilter='ready';render();break;
    case 'guide-finish-group':finishGuideGroup(Number(b.dataset.index));break;
    case 'related-accept':if(q&&q.level<=profile().level&&status(q)==='available')advance(q);break;
    case 'related-progress':if(q&&q.level<=profile().level&&['working','ready'].includes(b.dataset.state)&&status(q)===b.dataset.state)advance(q);break;
    case 'opportunity-accept':if(q)acceptOpportunity(q,b.dataset.origin,b.dataset.map);break;
    case 'optimizer-add':if(q&&status(q)==='available')advance(q);break;
    case 'access-toggle':toggleMap(b.dataset.value);break;
    case 'show-more':visibleLimit+=48;renderResults(false);break;
    case 'route-mode':if(['checklist','journey','guided'].includes(b.dataset.key)){if(b.dataset.key!=='checklist')clearSelection();routeMode=b.dataset.key;render();window.scrollTo(0,0);}break;
    case 'route-filter':planFilter=b.dataset.filter;render();break;
    case 'detail':{
      if(!q)break;
      if(openDetails.has(id))openDetails.delete(id);else openDetails.add(id);
      const d=b.closest('.quest').querySelector('.details');d.hidden=!openDetails.has(id);
      b.textContent=d.hidden?'Detalhes':'Fechar detalhes';b.setAttribute('aria-expanded',String(!d.hidden));break;
    }
    case 'accept-selected-boards':if(selectedBoards().length)requestAcceptBulk('filtered');break;
    case 'accept-bulk':requestAcceptBulk(b.dataset.scope);break;
    case 'advance':if(q)advance(q);break;
    case 'remove':if(q&&confirm('Remover esta missão e seus objetivos da sua rota?'))removeRecords([q.id]);break;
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
    case 'journey-checklist':routeMode='checklist';if(routeQuery.trim())planFilter='all';render();$('#route-checklist')?.scrollIntoView?.({block:'start'});break;
    case 'journey-open':{
      if(!q)break;
      if(getPrefs().missionPresentation==='sheets'){openSheet({kind:'mission',id:q.id},b);break;}
      if(planFilter!=='all'&&planFilter!==status(q))planFilter='all';
      routeMode='checklist';const lane=status(q), members=routeRows(searchedRoute().filter(x=>status(x)===lane));pages.set('route:'+lane,Math.floor(Math.max(0,members.findIndex(x=>x.id===q.id))/(pageSize()||Math.max(1,members.length))));
      expandItem(openMissions,q.id,getPrefs().missionLimit);render();
      const target=$('[data-quest="'+q.id+'"]');
      if(target){target.scrollIntoView?.({block:'start'});target.querySelector?.('[data-action="advance"]')?.focus?.({preventScroll:true});}
      break;
    }
    case 'copy-route':{
      const working=searchedRoute().filter(q=>status(q)==='working'), journey=makeJourney(working);
      const maps=journey?journey.steps.flatMap(s=>s.maps):[...new Set(working.flatMap(q=>q.maps))];
      if(!maps.length)toast('Nenhum mapa pendente.');else copy(maps.map(m=>'/navi '+m).join('\n'),maps.length+' comando(s) /navi copiados na ordem sugerida.');
      break;
    }
    case 'visual-key-create':window.EdenHost?.createVisualKey?.();break;
    case 'visual-key-import':window.EdenHost?.importVisualKey?.();break;
    case 'visual-key-public':window.EdenHost?.copyVisualPublicKey?.();break;
    case 'visual-key-remove':window.EdenHost?.removeVisualKey?.();break;
    case 'git-visual-download':window.EdenGitVisuals?.downloadAll(paintGitVisualProgress).then(s=>toast('Imagens Git: '+s.done+' disponíveis; '+s.failed+' indisponíveis.'));break;
    case 'visual-import':{
      $('#visual-file').value='';$('#visual-text').value='';$('#visual-import-status').textContent='';$('#visual-import-progress').hidden=true;resetVisualLocal();$('#visual-import-dialog').showModal();break;
    }
    case 'close-visual-import':if(!$('#visual-submit').disabled)$('#visual-import-dialog').close();break;
    case 'visual-clear':if(confirm('Remover somente as imagens importadas? O catálogo e seu progresso serão mantidos.'))window.EdenVisuals.clear().then(()=>{render();toast('Imagens importadas removidas.');}).catch(e=>toast(e.message));break;
    case 'copy-backup':copy(JSON.stringify(state),'Backup JSON copiado. Guarde-o em um local seguro.');break;
    case 'import-backup':$('#backup-text').value='';$('#backup-error').hidden=true;$('#backup-dialog').showModal();break;
    case 'close-backup':$('#backup-dialog').close();break;
    case 'illusion-guide':openSheet({kind:'access',id,map:b.dataset.map||''},b);break;
    case 'drop-search-mode':dropSearchMode=!dropSearchMode;dropSearchLimit=60;render();$('#access-search')?.focus?.();break;
    case 'drop-search-more':dropSearchLimit+=60;updateAccessSearch();break;
    case 'clear-access-search':if(dropSearchMode){dropQuery='';dropSearchLimit=60;}else accessQuery='';$('#access-search').value='';updateAccessSearch();$('#access-search').focus?.();break;
    case 'access-unknown':state.prefs={...getPrefs(),...cleanFilterSet({facets:{...F.empty(),access:['unconfirmed']}})};visibleLimit=48;persist();switchView('catalog');break;
  }
});
document.addEventListener('change',ev=>{
  const t=ev.target,id=t.id,p=getPrefs();
  if(id?.startsWith('illusion-')&&changeIllusionComparison(t))return;
  if(id==='episode-select'||['league-eligible','league-board','league-sort'].includes(id)||t.dataset.action==='episode-check'||t.dataset.action?.startsWith('episode-instance-')||t.dataset.action?.startsWith('episode-league-')){episodeChange(t);return;}
  if(id==='booster-stage-select'){boosterSelectStage(t.value);return;}
  if(id==='booster-equipment-path'){boosterSetPath(t.value);return;}
  if(t.dataset.action==='pick-mission'){
    if(db.quests.some(q=>q.id===t.dataset.id)){if(t.checked)selectedIds.add(t.dataset.id);else selectedIds.delete(t.dataset.id);render();}
    return;
  }
  if(t.dataset.action==='optimizer-field'){
    const key=t.dataset.key;
    if(['target','minimum'].includes(key))optimizer[key]=Math.max(1,Math.min(300,Number(t.value)||1));
    else if(key==='onlyConfirmed')optimizer[key]=t.checked;
    else if(['metric','order','element','startMap'].includes(key))optimizer[key]=t.value;
    pages.delete('optimizer');render();return;
  }
  if(id==='guide-confirmed'){p.guideConfirmed=t.checked;guideKey='';persist();render();return;}
  if(id==='mission-presentation'){if(['sheets','inline'].includes(t.value)){p.missionPresentation=t.value;openMissions.clear();openDetails.clear();persist();render();}return;}
  if(id==='theme'||id==='density'||id==='list-mode'){
    const opts={theme:['dark','light','auto'],density:['compact','standard','comfortable'],'list-mode':['boards','list']};
    if(opts[id].includes(t.value)){p[id==='list-mode'?'listMode':id]=t.value;pages.clear();persist();render();}
    return;
  }
  if(t.dataset.action==='board-sort'){
    const b=t.dataset.key, order=t.value;
    if(missionBoards.includes(b)&&boardSortValues.has(order)){
      if(order==='general')delete p.boardSorts[b];else p.boardSorts[b]=order;
      pages.delete('board:'+b);persist();renderResults(false);
    }
    return;
  }
  if(t.dataset.action==='facet-check'){applyFacet(t.dataset.facetKey,t.value,t.checked);return;}
  if(t.dataset.action==='opportunity-map'){
    const q=db?.quests.find(q=>q.id===t.dataset.id);
    if(q&&q.mapEvidence==='source'&&q.maps.includes(t.value)){opportunityMaps.set(q.id,t.value);render();}
    return;
  }
  if(t.dataset.action==='weekly-variant'){const q=db?.quests.find(q=>q.id===t.dataset.id);if(q)chooseWeeklyVariant(q,Number(t.value));return;}
  if(t.dataset.action==='related-objective'){
    const q=db?.quests.find(q=>q.id===t.dataset.id),i=Number(t.dataset.index);
    if(q&&!weeklyNeedsChoice(q)&&q.level<=profile().level&&['working','ready'].includes(status(q))&&Number.isInteger(i)&&i>=0&&i<q.objectives.length)setEntry(q,e=>{e.checks=t.checked?[...new Set([...e.checks,i])]:e.checks.filter(x=>x!==i);});
    return;
  }
  if(t.dataset.action==='objective'){
    const q=db?.quests.find(q=>q.id===t.dataset.id),i=Number(t.dataset.index);
    if(q&&!weeklyNeedsChoice(q)&&(!q.weeklyGuide||q.level<=profile().level&&!entry(q).delivered)&&Number.isInteger(i)&&i>=0&&i<q.objectives.length)setEntry(q,e=>{
      e.selected=true;e.delivered=false;e.checks=t.checked?[...new Set([...e.checks,i])]:e.checks.filter(x=>x!==i);
    });return;
  }
  if(['profile','mobile-profile','settings-profile'].includes(id))setProfile(t.value);
  else if(['character-level','mobile-level','settings-level'].includes(id))changeLevel(t.value);
  else if(id==='page-size'){p.pageSize=[0,6,12,24].includes(Number(t.value))?Number(t.value):12;pages.clear();persist();render();}
  else if(id==='board-limit'||id==='mission-limit')setDisclosureLimit(id==='board-limit'?'boardLimit':'missionLimit',t.value);
  else if(id==='board-filter')openBoard(t.value,{keepQuery:true});
  else if(id==='search')persist();
  else if(id==='exact'){changeMissionLevelMode(t.value);}
  else if(id==='level-min'||id==='level-max'){changeLevelRangeBound(t,true);}
  else if(id==='near-hops'){p.facets.hops=Math.max(0,Math.min(15,Number(t.value)||0));persist();renderResults();}
  else if(id==='min-base'||id==='min-job'){const raw=t.value.trim();p.facets[id==='min-base'?'minBase':'minJob']=/^\d{1,12}$/.test(raw)?String(Number(raw)):'';t.value=p.facets[id==='min-base'?'minBase':'minJob'];persist();renderResults();}
  else if(['journey-mode','journey-start','journey-element'].includes(id)){
    const key={'journey-mode':'journeyMode','journey-start':'startMap','journey-element':'preferredElement'}[id];
    if(id==='journey-mode'&&!journeyModeValues.has(t.value))return;
    p[key]=t.value;pages.delete('journey');for(const k of pages.keys())if(k.startsWith('route:'))pages.delete(k);guideKey='';openSteps.clear();persist();render();
  }
  else if(id==='sort'){if(t.value==='proximity'&&!p.facets.nearMap){toast('Escolha um mapa de referência para ordenar por proximidade.');t.value=p.sort;return;}p.sort=t.value;persist();renderResults();}
});
document.addEventListener('input',ev=>{const t=ev.target;if(t.id==='search'){getPrefs().query=t.value;renderResults();}else if(t.id==='level-min'||t.id==='level-max'){changeLevelRangeBound(t);}else if(t.id==='route-search'){updateRouteSearch(t.value);}else if(t.id==='league-search'){leagueQuery=t.value.slice(0,160);$('#league-results').innerHTML=leagueCatalogRows();}else if(t.id==='access-search'){if(dropSearchMode){dropQuery=t.value;dropSearchLimit=60;}else accessQuery=t.value;updateAccessSearch();}else if(t.id==='access-map-query'){accessMapQuery=t.value;$('#access-map-results').innerHTML=mapManagerResults();}else if(t.dataset.facetSearch){const key=t.dataset.facetSearch;facetSearches[key]=t.value;const term=F.normalize(t.value);t.closest('.facet-picker')?.querySelectorAll('[data-choice-search]').forEach(node=>node.hidden=!node.dataset.choiceSearch.includes(term));}});
document.addEventListener('toggle',ev=>{if(ev.target.isConnected===false)return;if(ev.target.dataset?.mapDropId)mountAccessBody(ev.target.querySelector(':scope > [data-map-drop-body]'),ev.target.open,()=>mapDropBody(Number(ev.target.dataset.mapDropId),ev.target.dataset.mapDropCode));else if(ev.target.dataset?.monsterDropId)mountAccessBody(ev.target.querySelector(':scope > [data-drop-body]'),ev.target.open,()=>monsterDropBody(Number(ev.target.dataset.monsterDropId)));else if(ev.target.classList?.contains('saved-disclosure'))savedFiltersOpen=ev.target.open;else if(ev.target.classList?.contains('optimizer-config'))optimizerOpen=ev.target.open;else if(ev.target.classList?.contains('route-library'))routeLibraryOpen=ev.target.open;else if(ev.target.classList?.contains('route-summary'))routeSummaryOpen=ev.target.open;else if(ev.target.classList?.contains('route-more'))routeMoreOpen=ev.target.open;else if(ev.target.classList?.contains('guide-settings'))guideSettingsOpen=ev.target.open;else if(ev.target.classList?.contains('illusion-compare')){illusionCompareOpen=ev.target.open;mountAccessBody(ev.target.querySelector('#illusion-compare-body'),ev.target.open,illusionComparisonContent);}else if(ev.target.classList?.contains('map-manager'))accessMapManagerOpen=ev.target.open;else if(ev.target.classList?.contains('catalog-tools'))toolsOpen=ev.target.open;else if(ev.target.classList?.contains('facet-picker')){const key=ev.target.dataset.facet;if(ev.target.open)openFacets.add(key);else openFacets.delete(key);}else if(ev.target.classList?.contains('filter-advanced'))advancedOpen=ev.target.open;else if(ev.target.classList?.contains('display-options'))displayOpen=ev.target.open;else if(ev.target.classList?.contains('bulk-disclosure'))bulkOpen=ev.target.open;else if(ev.target.classList?.contains('profile-mobile'))profileOpen=ev.target.open;else if(ev.target.classList?.contains('applied-filters'))appliedOpen=ev.target.open;else if(ev.target.classList?.contains('journey-config'))journeyControlsOpen=ev.target.open;else if(ev.target.dataset?.accessKey)toggleAccessCard(ev.target);else if(ev.target.dataset?.accessPart)toggleAccessPart(ev.target);else if(ev.target.dataset?.settings){const key=ev.target.dataset.settings;if(ev.target.open){settingsOpen=key;$$('.settings-panel[open]').filter(d=>d!==ev.target).forEach(d=>d.open=false);}else if(settingsOpen===key)settingsOpen='';}},true);
$('#clear-route-dialog').addEventListener('cancel',()=>{clearRouteProfile=null;});
$('#new-profile').addEventListener('click',newProfile);
$('#sync').addEventListener('click',sync);
$('#profile-form').addEventListener('submit',ev=>{
  ev.preventDefault();
  const name=$('#profile-name').value.trim(),level=Number($('#profile-level').value);
  if(!name||!Number.isInteger(level)||level<1||level>300){toast('Informe nome e nível válido.');return;}
  const id='p'+Date.now().toString(36);
  state.profiles[id]={name,level,progress:{}};state.active=id;routeQuery='';clearSelection();guideKey='';optimizer.target=0;if(typeof episodeResetStage==='function')episodeResetStage();persist();
  $('#profile-dialog').close();render();toast('Personagem criado.');
});
$('#visual-file')?.addEventListener('change',async ev=>{
  const f=ev.target.files?.[0];if(!f)return;
  if(f.size>16000000){$('#visual-import-status').textContent='Arquivo muito grande.';return;}
  try{$('#visual-text').value=await f.text();$('#visual-import-status').textContent='Arquivo carregado. Toque em Importar.';}catch{$('#visual-import-status').textContent='Não foi possível ler o arquivo.';}
});
$('#visual-local-panel')?.addEventListener('toggle',()=>{if($('#visual-local-panel').open)loadVisualLocalRefs();});
$('#visual-local-query')?.addEventListener('input',visualLocalChoices);
$('#visual-local-id')?.addEventListener('change',visualLocalMatch);
$('#visual-local-file')?.addEventListener('change',visualLocalFileChanged);
$('#visual-local-prepare')?.addEventListener('click',prepareVisualLocal);
$('#visual-import-dialog')?.addEventListener('close',resetVisualLocal);
$('#visual-import-form')?.addEventListener('submit',async ev=>{
  ev.preventDefault();const btn=$('#visual-submit'),cancel=$('#visual-cancel'),status=$('#visual-import-status'),bar=$('#visual-import-progress');
  if(btn.disabled||!window.EdenVisuals)return;
  btn.disabled=true;cancel.disabled=true;bar.hidden=false;bar.value=0;bar.max=1;status.textContent='Lendo pacote…';
  try{
    const r=await window.EdenVisuals.importPack($('#visual-text').value,(done,total)=>{bar.max=total;bar.value=done;status.textContent='Validando '+done+' de '+total+' imagens…';});
    $('#visual-text').value='';$('#visual-file').value='';$('#visual-import-dialog').close();render();toast(r.added+' novas imagens, '+r.replaced+' atualizadas.');
  }catch(e){status.textContent=e.message||'Não foi possível importar as imagens.';bar.hidden=true;}
  finally{btn.disabled=false;cancel.disabled=false;}
});
$('#backup-form').addEventListener('submit',ev=>{
  ev.preventDefault();
  try {
    const data=$('#backup-text').value;
    if(data.length>8000000)throw Error('Arquivo muito grande');
    const next=cleanState(JSON.parse(data));
    if(!confirm('Substituir os personagens e progresso atuais pelo backup?'))return;
    state=next;if(typeof episodeResetStage==='function')episodeResetStage();routeQuery='';undoByProfile.clear();undoInstancesByProfile.clear();clearSelection();guideKey='';optimizer.target=0;pages.clear();state.prefs.facets=F.validForIndex(state.prefs.facets,facetIndex);if(state.prefs.sort==='proximity'&&!state.prefs.facets.nearMap)state.prefs.sort='level';openDetails.clear();openBoards.clear();openMissions.clear();openSteps.clear();reconcileProgress();persist();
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
  window.EdenVisuals?.load().then(()=>render());
  window.EdenGitVisuals?.load().then(()=>render());
  if(restoreWarning)toast('Não foi possível ler o progresso anterior. Confira seu backup antes de adicionar missões.');
  else if(adjusted)toast('Alguns objetivos mudaram na atualização. Confira as missões da sua rota.');
}).catch(e=>{
  $('#page').innerHTML='<div class="empty"><h2>Não foi possível carregar as missões</h2><p>'+esc(e.message)+'</p><button data-action="sync" class="primary">Tentar novamente</button></div>';
});
