'use strict';

const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));

const boards = ['Todas', '1–39', '40–69', '70–99', '100–110', '120–140', '130+', 'Especiais', 'Entrega'];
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
  prefs:{board:'100–110',exact:'',eligible:false,sort:'region',query:'',status:'all',access:'all',journeyMode:'proximity',startMap:'',preferredElement:'',elementFilter:'all'}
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
  if (boards.includes(old.board)) prefs.board=old.board;
  if (typeof old.exact==='string' && /^(?:[1-9]\d{0,2})?$/.test(old.exact)) prefs.exact=old.exact;
  if (['region','map','xp','job','level'].includes(old.sort)) prefs.sort=old.sort;
  if (old.access==='all'||old.access==='unconfirmed'||hasOwn(accessLabels,old.access)) prefs.access=old.access;
  if (old.status==='all'||hasOwn(statusLabels,old.status)) prefs.status=old.status;
  if (typeof old.eligible==='boolean') prefs.eligible=old.eligible;
  if (['proximity','xp','job','element'].includes(old.journeyMode)) prefs.journeyMode=old.journeyMode;
  if (typeof old.startMap==='string' && /^[a-zA-Z0-9_]{0,64}$/.test(old.startMap)) prefs.startMap=old.startMap;
  if (typeof old.preferredElement==='string' && old.preferredElement.length<=40) prefs.preferredElement=old.preferredElement;
  if (typeof old.elementFilter==='string' && old.elementFilter.length<=40) prefs.elementFilter=old.elementFilter;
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
let timer, syncing=false, advancedOpen=false, visibleLimit=48;
let catalogPage='hall', hallIndex=null, hallDispose=null;
const hallBoards=boards.filter(b=>b!=='Todas');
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
  return '<div class="profile-mobile"><div class="profile-mobile-fields"><label class="profile-person"><span>Personagem</span><select id="mobile-profile" aria-label="Personagem ativo">'+listOfProfiles()+'</select></label>'+
    '<label class="profile-level"><span>Nível base</span><input class="mobile-level" id="mobile-level" aria-label="Nível base" type="number" inputmode="numeric" min="1" max="300" value="'+profile().level+'"></label>'+
    '<button class="icon-button" data-action="new-profile" aria-label="Novo personagem" title="Novo personagem">+</button></div></div>';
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
  const p=getPrefs();
  let qs=db.quests.filter(q=>
    (p.board==='Todas'||q.board===p.board)&&(p.exact===''||q.level===+p.exact)&&(!p.eligible||q.level<=profile().level)&&
    (p.access==='all'||q.access.type===p.access||(p.access==='unconfirmed'&&['unknown','normal'].includes(q.access.type)))&&(p.status==='all'||status(q)===p.status));
  if(p.elementFilter!=='all'&&window.EdenRoute) qs=qs.filter(q=>{
    const e=window.EdenRoute.elementsForQuest(q,db);
    return p.elementFilter==='unknown'?e.unknownElementCount>0:e.elements.includes(p.elementFilter);
  });
  const s=norm(p.query).trim();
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
  if(p.sort==='xp') qs.sort((a,b)=>(b.xpBase??-1)-(a.xpBase??-1)||byLevel(a,b));
  else if(p.sort==='job') qs.sort((a,b)=>(b.xpJob??-1)-(a.xpJob??-1)||byLevel(a,b));
  else if(p.sort==='level') qs.sort(byLevel);
  else if(p.sort==='map') qs.sort((a,b)=>(a.maps[0]||'').localeCompare(b.maps[0]||'')||byLevel(a,b));
  else qs.sort((a,b)=>boards.indexOf(a.board)-boards.indexOf(b.board)||a.level-b.level||a.group.localeCompare(b.group,'pt-BR')||alpha(a,b));
  return qs;
}

// Batch acceptance follows catalog minimum levels, not live server cooldowns.
function bulkCandidates(scope) {
  if(!db||!['board','level','filtered'].includes(scope))return [];
  const p=getPrefs();
  const exact=Number(p.exact||profile().level);
  const list=scope==='filtered'?filtered():db.quests.filter(q=>
    scope==='level'?q.level===exact:(p.board==='Todas'||q.board===p.board));
  return list.filter(q=>q.level<=profile().level&&status(q)==='available');
}
function acceptBulk(scope) {
  const candidates=bulkCandidates(scope);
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
function acceptPanel() {
  const p=getPrefs(), board=bulkCandidates('board'), level=bulkCandidates('level'), results=bulkCandidates('filtered');
  const primary=p.exact?'level':'board';
  const button=(scope, label, items, extra='')=>'<button class="'+(primary===scope?'primary':'secondary')+'" data-action="accept-bulk" data-scope="'+scope+'" '+(!items.length?'disabled':'')+' '+extra+'>'+esc(label)+' · '+number(items.length)+'</button>';
  return '<div class="accept-summary"><div><h2>Aceitar missões</h2><p>Nv. '+profile().level+' · '+number(board.length)+' '+(board.length===1?'missão nova elegível':'missões novas elegíveis')+' '+(p.board==='Todas'?'no catálogo':'nesta placa')+'.</p></div><button class="link-button" data-view="plan">Minha rota ›</button></div>'+
    '<div class="accept-actions">'+
    button('board',p.board==='Todas'?'Aceitar catálogo elegível':'Aceitar todas da placa',board,'title="Considera a placa inteira, sem aplicar filtros de busca"')+
    button('level','Aceitar nível '+(p.exact||profile().level)+' em todas',level,'title="Aceita as missões desse nível em todo o catálogo, independentemente da placa e da busca"')+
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
function card(q) {
  const e=entry(q), s=status(q), id=esc(q.id);
  const act=s==='available'?(q.level<=profile().level?'Aceitar missão':'Planejar missão'):s==='working'?'Concluir todos':s==='ready'?'Marcar entregue':'Reabrir missão';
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
  return '<article class="quest '+(s==='delivered'?'done':'')+'" data-quest="'+id+'" aria-labelledby="title-'+id+'">'+
    '<div class="quest-header"><div class="quest-heading"><div class="quest-meta"><span class="level-tag">Nv. '+q.level+(q.board==='130+'?'+':'')+'</span>'+statusChip(q,s)+(q.level>profile().level?'<span class="above-level">Acima do seu nível</span>':'')+'</div><h3 id="title-'+id+'">'+esc(q.name)+'</h3><small>'+esc(title)+'</small></div></div>'+
    '<div class="obj-list" role="group" aria-label="Objetivos de '+esc(q.name)+'"><div class="obj-summary"><span>Objetivos</span><span>'+(e.delivered&&checkedCount<q.objectives.length?'Entrega registrada':checkedCount+' de '+q.objectives.length)+'</span></div>'+nums+'</div>'+
    '<div class="map-section"><div class="map-section-heading"><span>'+(q.kind==='delivery'?'Local da entrega':'Mapa'+(q.maps.length>1?'s':''))+'</span><span class="evidence '+(mapSourced?'sourced':'suggested')+'">'+esc(mapBadge)+'</span></div><div class="map-line">'+(q.maps.length?q.maps.map(mapButton).join(''):'<span class="muted">Mapa a confirmar</span>')+'</div></div>'+
    '<div class="access-row"><span class="access-tag '+esc(access.type)+'">'+(access.type==='quest'?'⚿':access.type==='npc'?'⌖':access.type==='item'?'◈':'?')+' '+esc(accessible)+(access.title?' · '+esc(access.title):'')+'</span></div>'+
    (review?'<p class="review-note">'+esc(review)+'</p>':'')+
    '<dl class="rewards"><div><dt>XP base</dt><dd>'+number(q.xpBase)+'</dd></div><div><dt>XP classe</dt><dd>'+number(q.xpJob)+'</dd></div>'+(q.coins?'<div class="coin"><dt>Moedas do Éden</dt><dd>'+number(q.coins)+'</dd></div>':'')+'</dl>'+
    '<div class="actions"><button class="'+(s==='delivered'?'secondary':'primary')+'" data-action="advance" data-id="'+id+'">'+act+'</button><button class="secondary" data-action="detail" data-id="'+id+'" aria-expanded="'+expanded+'" aria-controls="details-'+id+'">'+(expanded?'Fechar detalhes':'Detalhes')+'</button></div>'+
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
    (e.selected?'<button class="secondary danger mini-btn" data-action="remove" data-id="'+id+'">Remover da rota e zerar progresso</button>':'')+'</div></article>';
}
function groupCards(quests,max=Infinity) {
  if(!quests.length) return '<div class="empty"><h3>Nenhuma missão encontrada</h3><p>Experimente mudar a placa ou remover algum filtro.</p><button data-action="clear-filters" class="secondary">Limpar filtros</button></div>';
  const shown=quests.slice(0,max);
  const sort=getPrefs().sort;
  let markup;
  if(sort!=='region'&&sort!=='map') markup='<div class="cards">'+shown.map(card).join('')+'</div>';
  else {
    const groups=new Map();
    const keyOf=q=>sort==='map'?(db.mapLabels?.[q.maps[0]]||q.maps[0]||'Mapa a verificar'):(q.board==='130+'?q.group+' · Avançadas':q.group+' · '+(boardLabels[q.board]||q.board));
    for(const q of shown){const key=keyOf(q);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(q);}
    markup=[...groups].map(([k,v])=>'<h3 class="group-title">'+esc(k)+' <small>('+v.length+')</small></h3><div class="cards">'+v.map(card).join('')+'</div>').join('');
  }
  if(shown.length<quests.length) markup+='<div class="load-more"><span>Exibindo '+shown.length+' de '+quests.length+' missões</span><button class="secondary" data-action="show-more">Mostrar mais '+Math.min(48,quests.length-shown.length)+'</button></div>';
  return markup;
}
function options(opts,val) {
  return opts.map(([key,label])=>'<option value="'+esc(key)+'" '+(key===val?'selected':'')+'>'+esc(label)+'</option>').join('');
}
function boardName(b) {return boardLabels[b]||b}
function boardChips(p) {
  return boards.map(b=>'<button class="chip '+(p.board===b?'active':'')+'" aria-pressed="'+(p.board===b)+'" data-board="'+esc(b)+'">'+esc(boardName(b))+'</button>').join('');
}
function activeAdvanced(p) {
  return Number(p.eligible)+Number(p.access!=='all')+Number(p.status!=='all')+Number(p.elementFilter!=='all');
}
function plaqueName(b) {return b==='130+'?'130–190+':b==='Especiais'?'Caçadas':b==='Entrega'?'Entregas':b}
function plaqueLabel(b) {return b==='Especiais'?'Caçadas especiais':b==='Entrega'?'Entrega de itens':b==='130+'?'Placa avançada · 130–190+':'Placa '+b}
function recommendedBoard() {
  const l=profile().level;
  return l>=130?'130+':l>=120?'120–140':l>=100?'100–110':l>=70?'70–99':l>=40?'40–69':'1–39';
}
function hall() {
  const recommended=recommendedBoard(), counts=b=>db.quests.filter(q=>q.board===b).length, available=b=>db.quests.filter(q=>q.board===b&&q.level<=profile().level&&status(q)==='available').length;
  const plaques=hallBoards.map(b=>'<button class="hall-plaque" data-board="'+esc(b)+'" data-label="'+esc(plaqueLabel(b))+'" aria-label="'+esc(plaqueLabel(b)+' — '+available(b)+' novas elegíveis entre '+counts(b)+' missões')+'" hidden><span class="plaque-caption">'+(b==='130+'?'AVANÇADAS':b==='Especiais'||b==='Entrega'?'OUTRAS MISSÕES':'NÍVEL')+'</span><strong>'+esc(plaqueName(b))+'</strong><span class="plaque-count">'+available(b)+' elegíveis</span></button>').join('');
  return '<div class="heading hall-heading"><div><h1>Salão do Éden</h1><p>Explore o salão e toque em uma placa para abrir suas missões.</p></div></div>'+mobileProfile()+
    '<section class="hall-shell" aria-label="Salão de missões tridimensional"><div class="hall-viewport" tabindex="0" aria-label="Salão 3D: arraste para os lados ou use as teclas de seta"><canvas aria-hidden="true"></canvas><div class="hall-scene-label"><span class="scene-dot" aria-hidden="true"></span> Salão 3D</div><div class="hall-plaques">'+plaques+'</div></div>'+
    '<p class="hall-fallback" hidden>O modo 3D não está disponível neste dispositivo. Use as placas abaixo para acessar as missões.</p>'+
    '<div class="hall-controls"><button type="button" class="hall-move" data-hall-move="-1" aria-label="Mover para a esquerda">‹</button><div class="hall-location"><strong data-hall-focus>Carregando salão…</strong><small>Arraste para os lados ou use as setas</small></div><button type="button" class="hall-move" data-hall-move="1" aria-label="Mover para a direita">›</button></div></section>'+
    '<div class="hall-search"><label class="visually-hidden" for="hall-search">Pesquisar em todas as placas</label><input id="hall-search" type="search" placeholder="Pesquisar em todas as placas" autocomplete="off"><button class="primary" data-action="hall-search">Buscar</button></div>'+
    '<div class="hall-shortcuts"><div class="hall-shortcut-heading"><h2>Acesso rápido</h2><button class="link-button" data-board="Todas">Todas as missões</button></div><div class="hall-grid">'+hallBoards.map(b=>'<button class="hall-shortcut'+(b===recommended?' recommended':'')+'" data-board="'+esc(b)+'"><span><strong>'+esc(plaqueLabel(b))+'</strong><small>'+available(b)+' elegíveis · '+counts(b)+' ao todo</small></span>'+(b===recommended?'<span class="hall-recommended">Seu nível</span>':'<span class="hall-chevron" aria-hidden="true">›</span>')+'</button>').join('')+'</div></div>';
}
function openBoard(b,{query='',keepQuery=false}={}) {
  if(!boards.includes(b))return;
  const changed=state.prefs.board!==b;
  if(b!=='Todas')hallIndex=hallBoards.indexOf(b);
  state.prefs.board=b;
  if(changed){state.prefs.exact='';if(!keepQuery)state.prefs.query='';}
  if(query)state.prefs.query=query;
  catalogPage='missions';visibleLimit=48;persist();switchView('catalog',true);
}
function catalog() {
  const p=getPrefs(), levels=[...new Set(db.quests.filter(q=>p.board==='Todas'||q.board===p.board).map(q=>q.level))].sort((a,b)=>a-b);
  if (p.exact && !levels.includes(Number(p.exact))) p.exact='';
  const qs=filtered(), elements=window.EdenRoute?[...new Set(db.quests.flatMap(q=>window.EdenRoute.elementsForQuest(q,db).elements))].sort((a,b)=>a.localeCompare(b,'pt-BR')):[];
  return '<div class="board-top"><button class="back-hall" data-action="back-hall" aria-label="Voltar ao salão 3D">‹ <span>Voltar ao salão</span></button></div><div class="heading board-heading"><div><h1>'+esc(p.board==='Todas'?'Todas as missões':plaqueLabel(p.board))+'</h1><p>Missões, objetivos, mapas e acessos.</p></div></div>'+mobileProfile()+metrics('catalog')+
    '<section class="filters" aria-label="Filtros de missão"><div class="field search"><label class="visually-hidden" for="search">Buscar missão, monstro ou mapa</label><input id="search" type="search" placeholder="Buscar missão, monstro ou mapa" value="'+esc(p.query)+'" autocomplete="off"><button class="search-clear" data-action="clear-search" aria-label="Limpar busca" '+(!p.query?'hidden':'')+'>×</button></div>'+
    '<div class="search-scope"><span id="search-scope">Busca: '+esc(boardName(p.board))+'</span><button id="global-search" data-action="global-search" class="link-button" '+(p.board==='Todas'?'hidden':'')+'>Buscar em todas</button></div>'+
    '<div class="chips" role="group" aria-label="Placas do Éden">'+boardChips(p)+'</div>'+
    '<div class="filter-row primary-filters"><label class="filter-label">Nível da missão<select id="exact" aria-label="Nível exato">'+options([['','Todos os níveis'],...levels.map(l=>[String(l),'Nível '+l])],String(p.exact))+'</select></label>'+
    '<label class="filter-label">Ordem<select id="sort" aria-label="Ordenar">'+options([['region','Região'],['map','Mapa'],['xp','Maior XP base'],['job','Maior XP classe'],['level','Menor nível']],p.sort)+'</select></label></div>'+
    '<div class="filter-extra"><details class="filter-advanced" '+(advancedOpen||activeAdvanced(p)?'open':'')+'><summary>Mais filtros <span id="advanced-count">'+activeAdvanced(p)+'</span></summary><div class="filter-row"><label class="filter-label">Acesso<select id="access" aria-label="Filtrar acesso">'+options([['all','Qualquer acesso'],['unconfirmed','Sem confirmação'],...Object.entries(accessLabels)],p.access)+'</select></label><label class="filter-label">Estado<select id="status-filter" aria-label="Estado da missão">'+options([['all','Todos os estados'],['available','Na placa'],['working','Em andamento'],['ready','Prontas'],['delivered','Entregues']],p.status)+'</select></label><label class="filter-label">Elemento do alvo<select id="element-filter" aria-label="Filtrar por elemento">'+options([['all','Todos os elementos'],...elements.map(e=>[e,e]),['unknown','Sem confirmação']],p.elementFilter)+'</select></label><label class="inline-check"><input id="eligible" type="checkbox" '+(p.eligible?'checked':'')+'> Nível mínimo atingido</label></div></details>'+
    '<div class="filter-footer"><button class="link-button" data-action="clear-filters">Limpar filtros</button></div></div></section>'+
    '<section class="accept-panel" id="accept-panel" aria-label="Aceitação em lote">'+acceptPanel()+'</section>'+
    '<div class="list-heading"><h2 id="result-count" role="status" aria-live="polite">'+qs.length+' missões</h2><span>XP de referência</span></div><div id="results">'+groupCards(qs,visibleLimit)+'</div><div class="note">'+esc(db.note)+'</div>';
}
function makeJourney(working) {
  const p=getPrefs();
  return window.EdenRoute?.build(working,db,{mode:p.journeyMode,startMap:p.startMap,preferredElement:p.preferredElement,progress:entry});
}
function journeyPanel(working,ready) {
  if(!working.length) return '<section class="journey-panel"><div class="journey-head"><h2>Expedição</h2><p>'+ (ready.length?'Caçadas concluídas. Entregue as missões prontas abaixo.':'Nenhuma caçada pendente na sua rota.')+'</p></div></section>';
  if(!window.EdenRoute) return '<section class="journey-panel"><p>Planejador indisponível. O checklist continua funcionando.</p></section>';
  const p=getPrefs(), j=makeJourney(working), t=j.totals;
  const elementOptions=[...new Set(working.flatMap(q=>window.EdenRoute.elementsForQuest(q,db,entry).elements))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  const mapOptions=[...new Set([...working.flatMap(q=>q.maps),...(p.startMap&&(/^[a-zA-Z0-9_]+$/.test(p.startMap))?[p.startMap]:[])])].sort((a,b)=>(db.mapLabels?.[a]||a).localeCompare(db.mapLabels?.[b]||b,'pt-BR'));
  const modes=[['proximity','Proximidade de mapas'],['xp','Maior XP base por etapa'],['job','Maior XP classe por etapa'],['element','Agrupar elementos']];
  const xp=(n,unknown)=>number(n)+(unknown?' + ?':'');
  const distanceLabels={'same-map':'Mesmo mapa','graph':'Conexão registrada','region':'Mesma região (aprox.)','family':'Família de mapas (aprox.)','unknown':'Distância não confirmada'};
  return '<section class="journey-panel" aria-labelledby="journey-title"><div class="journey-head"><div><h2 id="journey-title">Expedição planejada</h2><p>Sequência sugerida das missões aceitas e ainda em andamento.</p></div><div class="journey-actions"><button class="secondary" data-action="journey-checklist">Ir ao checklist</button><button class="secondary" data-action="copy-route">Copiar sequência /navi</button></div></div>'+
    '<div class="journey-controls"><label class="filter-label">Priorizar<select id="journey-mode">'+options(modes,p.journeyMode)+'</select></label>'+
    '<label class="filter-label">Partida<select id="journey-start">'+options([['','Automática'],...mapOptions.map(m=>[m,(db.mapLabels?.[m]||m)+' · '+m])],mapOptions.includes(p.startMap)?p.startMap:'')+'</select></label>'+
    '<label class="filter-label">Preferência de elemento<select id="journey-element" '+(!elementOptions.length||p.journeyMode!=='element'?'disabled':'')+'>'+options([['','Qualquer elemento'],...elementOptions.map(e=>[e,e])],elementOptions.includes(p.preferredElement)?p.preferredElement:'')+'</select></label></div>'+
    '<div class="journey-summary"><div><strong>'+t.stepCount+'</strong><span> etapas · '+t.questCount+' missões</span></div><div><strong>'+xp(t.xpBase,t.unknownBaseXpCount)+'</strong><span> XP base</span></div><div><strong>'+xp(t.xpJob,t.unknownJobXpCount)+'</strong><span> XP classe</span></div></div>'+
    '<div class="journey-warning"><strong>Rota de referência</strong><p>Revise os acessos e mapas alternativos. Conexões registradas não garantem uma rota ótima ou disponível ao seu personagem. '+(t.unknownElementCount?t.unknownElementCount+' objetivo(s) de caça sem elemento confirmado. ':'')+(t.unknownMapCount?t.unknownMapCount+' missão(ões) sem mapa.':'')+'</p>'+
    (j.warnings?.length?'<ul>'+j.warnings.map(w=>'<li>'+esc(w)+'</li>').join('')+'</ul>':'')+'</div>'+
    '<ol class="journey-timeline journey-list">'+j.steps.map((step,i)=>{
      const maps=step.maps||[], name=maps.length===1?(db.mapLabels?.[maps[0]]||maps[0]):maps.length>1?'Vários mapas possíveis':'Mapa a confirmar';
      const tags=[...step.elements.map(e=>'<span class="journey-badge">'+esc(e)+'</span>'),...(step.unknownElementCount?['<span class="journey-badge">Elemento a confirmar</span>']:[])].join('');
      return '<li class="journey-step"><div class="journey-step-marker journey-marker" aria-hidden="true">'+(i+1)+'</div><div class="journey-step-main"><div class="journey-title"><h3>'+esc(name)+'</h3><span>'+step.quests.length+' missão(ões)</span></div>'+
        '<div class="journey-step-meta journey-meta">'+esc(step.region||'Região a confirmar')+' · '+esc(step.confidence==='source'?'Mapa citado em fonte':step.confidence==='suggested'?'Mapa sugerido':'Mapa sem confirmação')+(i||p.startMap?' · '+esc(step.distanceEvidence==='graph'?step.distance+' conexão(ões) de mapa registradas':distanceLabels[step.distanceEvidence]||'Distância não confirmada'):'')+'</div>'+
        '<div class="map-line">'+maps.map(mapButton).join('')+'</div>'+(tags?'<div class="journey-badges">'+tags+'</div>':'')+
        '<div class="journey-step-meta">'+xp(step.xpBase,step.unknownBaseXpCount)+' XP base · '+xp(step.xpJob,step.unknownJobXpCount)+' XP classe</div>'+
        '<ul class="journey-quests">'+step.quests.map(q=>'<li><button class="link-button" data-action="journey-open" data-id="'+esc(q.id)+'">'+esc(q.name)+'</button><small>'+q.objectives.filter((_,idx)=>!entry(q).checks.includes(idx)).map(o=>(o.count==null?'':number(o.count)+' × ')+esc(o.target)).join(' · ')+'</small></li>').join('')+'</ul></div></li>';
    }).join('')+'</ol></section>';
}
function route() {
  const selected=db.quests.filter(q=>entry(q).selected),
    working=selected.filter(q=>status(q)==='working'), ready=selected.filter(q=>status(q)==='ready'), done=selected.filter(q=>status(q)==='delivered');
  const lanes=[['working','Em andamento',working],['ready','Prontas para entregar',ready],['delivered','Entregues',done]];
  const shown=lanes.filter(([k])=>planFilter==='all'||planFilter===k);
  return '<div class="heading"><div><h1>Minha rota</h1><p>Planeje a jornada e acompanhe objetivos, prontas e entregas.</p></div></div>'+mobileProfile()+metrics()+
    (selected.length?journeyPanel(working,ready)+'<div class="route-tools" id="route-checklist"><div class="chips" role="group" aria-label="Estados da rota">'+[['all','Todas',selected],...lanes].map(([k,l,qs])=>'<button class="chip '+(k===planFilter?'active':'')+'" data-action="route-filter" data-filter="'+k+'" aria-pressed="'+(k===planFilter)+'">'+l+' <span>'+qs.length+'</span></button>').join('')+'</div>'+
    '<div class="route-actions"><button class="secondary" data-action="reset-progress">Reiniciar ciclo</button></div></div>'+
    '<div class="kanban '+(planFilter!=='all'?'single-lane':'')+'">'+shown.map(([key,title,qs])=>'<section class="lane" aria-label="'+esc(title)+'"><h2 class="lane-title">'+title+' <span>'+qs.length+'</span></h2>'+(qs.length?'<div class="lane-cards">'+qs.map(card).join('')+'</div>':'<div class="empty lane-empty">Nenhuma missão neste estado.</div>')+'</section>').join('')+'</div>'
    :'<div class="empty"><h2>Monte sua rota</h2><p>Adicione uma missão no catálogo ou marque um objetivo para começar.</p><button class="primary" data-view="catalog">Explorar missões</button></div>');
}
function accessPage() {
  const d=new Map();
  for(const q of db.quests) {
    const a=q.access;
    if(['npc','quest','item'].includes(a.type)||(a.type==='normal'&&(a.title||a.navi))) {
      const key=a.type+'|'+(a.title||q.maps.join(',')), old=d.get(key)||{...a,qs:[]};
      old.qs.push(q);d.set(key,old);
    }
  }
  const unknown=db.quests.filter(q=>q.access.type==='unknown'||q.access.type==='normal').length;
  return '<div class="heading"><div><h1>Acessos</h1><p>Consulte os requisitos registrados para NPCs, mapas e áreas restritas.</p></div></div>'+
    '<div class="notice"><strong>'+unknown+' fichas sem confirmação completa de acesso</strong><p>A ausência de requisito na fonte não significa entrada livre. Verifique a ficha da missão e confirme no servidor.</p><button class="secondary" data-action="access-unknown">Ver fichas a confirmar</button></div>'+
    '<div class="access-list">'+[...d.values()].map(a=>'<article class="access-card"><span class="access-tag '+esc(a.type)+'">'+esc(accessLabels[a.type])+'</span><h2>'+esc(a.title||'Requisito registrado')+'</h2><p>'+esc(a.note)+'</p>'+(a.navi?'<div class="map-line">'+mapButton(a.navi)+'</div>':'')+'<small>'+a.qs.length+' missões relacionadas</small><div class="map-line">'+[...new Set(a.qs.flatMap(q=>q.maps))].map(mapButton).join('')+'</div></article>').join('')+'</div>'+
    '<div class="note">A atualização oficial de fevereiro de 2026 documenta entradas facilitadas em cinco áreas: '+externalLink(db.sources.official,'ler patch oficial')+'.</div>';
}
function settings() {
  return '<div class="heading"><div><h1>Configurações</h1><p>Gerencie personagens, backups e atualizações.</p></div></div><div class="settings-grid">'+
    '<section class="panel"><h2>Personagens</h2><label>Personagem ativo<select id="settings-profile">'+listOfProfiles()+'</select></label><label>Nível base<input id="settings-level" type="number" inputmode="numeric" min="1" max="300" value="'+profile().level+'"></label><button data-action="new-profile" class="primary">Criar outro personagem</button><button data-action="rename-profile" class="secondary">Renomear personagem</button><button data-action="reset-progress" class="secondary danger">Reiniciar ciclo deste personagem</button><button data-action="delete-profile" class="secondary danger" '+(Object.keys(state.profiles).length<2?'disabled':'')+'>Excluir personagem ativo</button></section>'+
    '<section class="panel"><h2>Atualizações</h2><p><strong>Catálogo v'+esc(db.version)+'</strong> · '+esc(db.updated)+'</p><p>'+db.quests.length+' missões cadastradas. '+(window.EdenHost?'O APK atualiza a interface e os dados do GitHub, sem reinstalar.':'Atualize a página para obter o catálogo mais recente hospedado neste endereço.')+'</p><button class="primary" data-action="sync" '+(syncing?'disabled':'')+'>'+(syncing?'Verificando…':'Verificar atualização')+'</button><p id="sync-status" role="status"></p>'+externalLink('https://github.com/pabloerlis/Ragnarok-Eden','Repositório do projeto')+'</section>'+
    '<section class="panel"><h2>Backup do progresso</h2><p>Seu progresso fica neste dispositivo por personagem, separado do catálogo. Copie o backup antes de desinstalar ou limpar os dados do aplicativo.</p><button data-action="copy-backup">Copiar backup JSON</button><button data-action="import-backup">Importar backup JSON</button></section>'+
    '<section class="panel"><h2>Fontes e cobertura</h2><p>Guia independente, com XP de referência. A indicação “mapa citado em fonte” não garante que o acesso ou os objetivos sejam iguais no Nidhogg. Confira o jogo em caso de divergência.</p>'+
    '<p>'+esc(db.note)+'</p><div class="settings-sources">'+Object.keys(db.sources).filter(s=>s==='eden'||s==='route'||/gnjoyamericas\.com\//i.test(db.sources[s])).map(s=>externalLink(db.sources[s],sourceLabel(s))).filter(Boolean).join('')+'</div></section></div>';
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
  $('#side-boards').innerHTML=boards.map(b=>'<button data-board="'+esc(b)+'" aria-pressed="'+(state.prefs.board===b&&view==='catalog'&&catalogPage==='missions')+'" class="'+(state.prefs.board===b&&view==='catalog'&&catalogPage==='missions'?'active':'')+'">'+esc(boardName(b))+'<span class="board-count">'+(b==='Todas'?db.quests.length:db.quests.filter(q=>q.board===b).length)+'</span></button>').join('');
  $$('.sidebar-nav [data-view], .bottom-nav [data-view]').forEach(b=>{
    const active=b.dataset.view===view;
    b.classList.toggle('active',active);
    if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
  });
  $('#breadcrumb').textContent={catalog:catalogPage==='hall'?'Salão do Éden':'Placas do Éden · '+boardName(state.prefs.board),plan:'Minha rota',access:'Acessos',settings:'Configurações'}[view];
}
function focusKey(el) {
  if(!el||el===document.body)return null;
  if(el.id)return '#'+el.id;
  const d=el.dataset||{};
  if(d.id&&validId(d.id)&&d.action) return '[data-id="'+d.id+'"][data-action="'+d.action+'"]'+(d.index!=null?'[data-index="'+d.index+'"]':'');
  if(d.board)return (el.closest?.('.side-boards')?'.side-boards ':el.closest?.('.hall-grid')?'.hall-grid ':el.closest?.('.hall-plaques')?'.hall-plaques ':el.closest?.('.hall-shortcut-heading')?'.hall-shortcut-heading ':'.chips ')+'[data-board="'+d.board+'"]';
  if(d.filter)return '[data-action="route-filter"][data-filter="'+d.filter+'"]';
  return null;
}
function render() {
  if(!db)return;
  const focus=focusKey(document.activeElement);
  if(hallDispose){hallDispose();hallDispose=null;}
  refreshSide();
  $('#page').innerHTML=({catalog:catalogPage==='hall'?hall:catalog,plan:route,access:accessPage,settings})[view]();
  if(view==='catalog'&&catalogPage==='hall'&&window.EdenHall&&$('.hall-shell')){
    const ix=hallIndex??Math.max(0,hallBoards.indexOf(recommendedBoard()));
    hallDispose=window.EdenHall.init($('.hall-shell'),{initialIndex:ix,onMove:i=>{hallIndex=i}});
  }
  if(focus) $(focus)?.focus?.({preventScroll:true});
  if(view==='catalog'&&catalogPage==='missions'){const chip=$('.filters .chip.active'),parent=chip?.parentElement;if(parent&&parent.scrollWidth>parent.clientWidth)parent.scrollLeft=Math.max(0,chip.offsetLeft-parent.offsetLeft-(parent.clientWidth-chip.offsetWidth)/2);}
}
function renderResults(resetLimit=true) {
  if(view!=='catalog'||catalogPage!=='missions')return;
  if(resetLimit)visibleLimit=48;
  const qs=filtered();
  $('#result-count').textContent=qs.length+' missões';
  const panel=$('#accept-panel');if(panel)panel.innerHTML=acceptPanel();
  $('#results').innerHTML=groupCards(qs,visibleLimit);
  $('#advanced-count').textContent=activeAdvanced(getPrefs());
  const clear=$('[data-action="clear-search"]');if(clear)clear.hidden=!getPrefs().query;
}
function switchView(v,keepCatalog=false) {
  if(!['catalog','plan','access','settings'].includes(v)||!db)return;
  const changed=v!==view||(v==='catalog'&&!keepCatalog&&catalogPage!=='hall');
  if(v==='catalog'&&!keepCatalog)catalogPage='hall';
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
    state.active=k;openDetails.clear();hallIndex=null;persist();render();
  }
}
function changeLevel(value) {
  const n=Number(value);
  if(!Number.isInteger(n)||n<1||n>300){toast('Informe um nível inteiro entre 1 e 300.');render();return;}
  profile().level=n;if(catalogPage==='hall')hallIndex=null;persist();render();
}
function resetFilters() {
  state.prefs={...fresh().prefs,board:state.prefs.board};visibleLimit=48;advancedOpen=false;persist();render();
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
    openBoard(b.dataset.board);return;
  }
  const a=b.dataset.action,id=b.dataset.id,q=db?.quests.find(q=>q.id===id);
  switch(a){
    case 'back-hall':switchView('catalog');break;
    case 'hall-search':{const query=$('#hall-search').value.trim();state.prefs.query=query;state.prefs.exact='';openBoard('Todas',{query,keepQuery:true});$('#search').focus?.({preventScroll:true});break;}
    case 'copy':copy(b.dataset.value);break;
    case 'clear-filters':resetFilters();break;
    case 'clear-search':getPrefs().query='';$('#search').value='';renderResults();$('#search').focus?.();break;
    case 'global-search':openBoard('Todas',{keepQuery:true});$('#search').focus?.({preventScroll:true});break;
    case 'show-more':visibleLimit+=48;renderResults(false);break;
    case 'route-filter':planFilter=b.dataset.filter;render();break;
    case 'detail':{
      if(!q)break;
      if(openDetails.has(id))openDetails.delete(id);else openDetails.add(id);
      const d=b.closest('.quest').querySelector('.details');d.hidden=!openDetails.has(id);
      b.textContent=d.hidden?'Detalhes':'Fechar detalhes';b.setAttribute('aria-expanded',String(!d.hidden));break;
    }
    case 'accept-bulk':acceptBulk(b.dataset.scope);break;
    case 'advance':if(q)advance(q);break;
    case 'remove':if(q&&confirm('Remover esta missão e seus objetivos da sua rota?')){delete profile().progress[q.id];persist();render();toast('Missão removida da rota.');}break;
    case 'new-profile':newProfile();break;
    case 'close-dialog':$('#profile-dialog').close();break;
    case 'sync':sync();break;
    case 'reset-progress':resetProgress();break;
    case 'delete-profile':deleteProfile();break;
    case 'rename-profile':{
      const n=prompt('Nome do personagem',profile().name);
      if(n?.trim()){profile().name=n.trim().slice(0,40);persist();render();}
      break;
    }
    case 'journey-checklist':$('#route-checklist').scrollIntoView?.({block:'start'});break;
    case 'journey-open':{
      if(!q)break;
      if(planFilter!=='all'&&planFilter!==status(q)){planFilter='all';render();}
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
    case 'access-unknown':state.prefs={...fresh().prefs,board:'Todas',access:'unconfirmed'};visibleLimit=48;catalogPage='missions';persist();switchView('catalog',true);break;
  }
});
document.addEventListener('change',ev=>{
  const t=ev.target,id=t.id,p=getPrefs();
  if(t.dataset.action==='objective'){
    const q=db?.quests.find(q=>q.id===t.dataset.id),i=Number(t.dataset.index);
    if(q&&Number.isInteger(i)&&i>=0&&i<q.objectives.length)setEntry(q,e=>{
      e.selected=true;e.delivered=false;e.checks=t.checked?[...new Set([...e.checks,i])]:e.checks.filter(x=>x!==i);
    });return;
  }
  if(['profile','mobile-profile','settings-profile'].includes(id))setProfile(t.value);
  else if(['character-level','mobile-level','settings-level'].includes(id))changeLevel(t.value);
  else if(['journey-mode','journey-start','journey-element'].includes(id)){
    const key={'journey-mode':'journeyMode','journey-start':'startMap','journey-element':'preferredElement'}[id];
    p[key]=t.value;persist();render();
  }
  else if(['exact','sort','access','status-filter','element-filter','eligible'].includes(id)){
    const key=id==='status-filter'?'status':id==='element-filter'?'elementFilter':id;p[key]=id==='eligible'?t.checked:t.value;persist();renderResults();
  }
});
document.addEventListener('keydown',ev=>{if(ev.target.id==='hall-search'&&ev.key==='Enter'){ev.preventDefault();$('[data-action="hall-search"]')?.click();}});
document.addEventListener('input',ev=>{if(ev.target.id==='search'){getPrefs().query=ev.target.value;renderResults();}});
document.addEventListener('toggle',ev=>{if(ev.target.classList?.contains('filter-advanced'))advancedOpen=ev.target.open;},true);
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
    state=next;state.prefs=fresh().prefs;openDetails.clear();reconcileProgress();persist();
    $('#backup-dialog').close();render();toast('Backup importado.');
  }catch {
    const error=$('#backup-error');error.textContent='Backup inválido. Confira se copiou o JSON completo.';error.hidden=false;
  }
});
fetch('quests.json',{cache:'no-cache'}).then(r=>{
  if(!r.ok)throw Error('HTTP '+r.status);return r.json();
}).then(d=>{
  if(d.schema!==1||!Array.isArray(d.quests)||!isRecord(d.sources)||!d.quests.every(q=>validId(q.id)&&Array.isArray(q.objectives)&&q.objectives.length&&Array.isArray(q.maps)&&isRecord(q.access)))throw Error('Dados inválidos');
  db=d;const adjusted=reconcileProgress();render();
  if(restoreWarning)toast('Não foi possível ler o progresso anterior. Confira seu backup antes de adicionar missões.');
  else if(adjusted)toast('Alguns objetivos mudaram na atualização. Confira as missões da sua rota.');
}).catch(e=>{
  $('#page').innerHTML='<div class="empty"><h2>Não foi possível carregar as missões</h2><p>'+esc(e.message)+'</p><button data-action="sync" class="primary">Tentar novamente</button></div>';
});
