'use strict';
// End-to-end regression of batch acceptance + journey planning in both desktop and mobile shell.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..','web');
const data=JSON.parse(fs.readFileSync(path.join(root,'quests.json'),'utf8'));
const origin='https://eden.local';
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2'};
const csp="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";
const all100=data.quests.filter(q=>q.board==='100–110'&&q.level===100);
const all110=data.quests.filter(q=>q.board==='100–110'&&q.level===110);
const questWithPartial=all100.find(q=>q.objectives.length>1&&q.name!=='Mutação Vulcânica');
const questDelivered=all100.find(q=>q.id!==questWithPartial.id&&q.name!=='Mutação Vulcânica');
const filteredQuest=all100.find(q=>q.name==='Mutação Vulcânica');
assert.ok(all100.length&&all110.length&&questWithPartial&&questDelivered&&filteredQuest,'Fixture unavailable');
const state=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('eden.state.v1')));
const progress=async page=>(await state(page)).profiles.default.progress;
const selectedIds=async page=>Object.entries(await progress(page)).filter(([,v])=>v.selected).map(([id])=>id).sort();
const idOf=qs=>qs.map(q=>q.id).sort();
const bulk=(page,scope)=>page.locator('[data-action="accept-bulk"][data-scope="'+scope+'"]');
const card=(page,id)=>page.locator('[data-quest="'+id+'"]');
const navigation=(page,name)=>page.locator('[data-view="'+name+'"]:visible').first();
const stepIds=step=>step.locator('[data-action="journey-open"]').evaluateAll(nodes=>nodes.map(node=>node.dataset.id));
async function setLevel(page,level,mobile=false) {
  if(mobile){const d=page.locator('.profile-mobile');if(!await d.evaluate(e=>e.open))await d.locator('summary').click();}
  const input=page.locator(mobile?'#mobile-level':'#character-level');
  await input.fill(String(level));
  await input.press('Tab');
  assert.equal((await state(page)).profiles.default.level,level);
}
async function openBoard(page,board) {
  const advanced=page.locator('.filter-advanced');if(!await advanced.evaluate(e=>e.open))await advanced.locator(':scope > summary').click();
  await page.locator('#board-filter').selectOption(board);
  await page.locator('.board-toggle[aria-expanded="true"]').waitFor();
  // These legacy assertions inspect all rows, so explicitly select the unlimited view.
  const display=page.locator('.display-options');
  if(!await display.evaluate(e=>e.open))await display.locator('summary').click();
  await page.locator('#page-size').selectOption('0');
  assert.equal((await state(page)).prefs.pageSize,0);
  if(await display.evaluate(e=>e.open))await display.locator('summary').click();
  await showBulk(page);
}
async function showBulk(page){const el=page.locator('.bulk-disclosure');if(!await el.evaluate(e=>e.open))await el.locator('summary').click();}
async function expandQuest(page,id){const el=card(page,id).locator('[data-action="mission-toggle"]');if(await el.getAttribute('aria-expanded')!=='true')await el.click();}
async function openStep(page,index=0){const button=page.locator('[data-action="step-toggle"]').nth(index);if(await button.getAttribute('aria-expanded')!=='true')await button.click();}
async function noOverflow(page,stage) {
 const size=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));
 assert.ok(size.scroll<=size.viewport+1,stage+': horizontal overflow '+JSON.stringify(size));
}
async function launchPage(browser,mobile=false){
 const ctx=await browser.newContext({viewport:mobile?{width:360,height:800}:{width:1280,height:900},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,locale:'pt-BR'});
 const badRequests=[],errors=[];
 await ctx.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin!==origin){badRequests.push(url.href);await route.abort();return;}
   const rel=url.pathname.slice(1)||'index.html';
   if(rel.includes('..')||!/^[a-zA-Z0-9_./-]+$/.test(rel))return route.abort();
   const file=path.join(root,rel),type=mime[path.extname(file)];
   if(!type||!fs.existsSync(file))return route.fulfill({status:404,body:''});
   await route.fulfill({status:200,body:fs.readFileSync(file),headers:{'Content-Type':type,'Cache-Control':'no-store',...(rel==='index.html'?{'Content-Security-Policy':csp}:{})}});
 });
 await ctx.addInitScript(()=>{
   window.__copied='';
   window.EdenHost={copy(value){window.__copied=value;},sync(){}};
 });
 const page=await ctx.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',msg=>{if(msg.type()==='error'&&msg.text().includes('Content Security Policy'))errors.push(msg.text());});
 page.on('dialog',d=>d.accept());
 await ctx.setOffline(true);
 await page.goto(origin+'/index.html');
 await page.waitForSelector('.board-list');
 await page.evaluate(()=>{getPrefs().missionPresentation='inline';persist();render();});
 return {ctx,page,badRequests,errors};
}
async function desktop(browser){
 const {ctx,page,badRequests,errors}=await launchPage(browser);
 try {
  await openBoard(page,'100–110');
  // Catalogue element results must match documented targets, not mere map associations.
  const boardQuests=data.quests.filter(q=>q.board==='100–110');
  const fire=boardQuests.filter(q=>q.objectives.some(o=>o.action==='caçar'&&o.element==='Fogo'&&o.elementSource));
  assert.ok(fire.length,'Documented Fogo targets must exist in the board fixture');
  await page.locator('#exact').selectOption('');
  if(!await page.locator('.filter-advanced').evaluate(e=>e.open))await page.locator('.filter-advanced > summary').click();
  await page.locator('[data-facet="elements"] > summary').click();
  const fireChoice=page.locator('[data-facet-key="elements"][value="Fogo"]');
  await fireChoice.check();
  const fireIds=await page.locator('[data-quest]').evaluateAll(nodes=>nodes.map(n=>n.dataset.quest).sort());
  assert.deepEqual(fireIds,idOf(fire),'Element filter must match documented fire target quests exactly');
  for(const q of fire){
   await expandQuest(page,q.id);
   assert.ok((await card(page,q.id).locator('.objective-element').allTextContents()).some(s=>s.includes('Fogo')));
  }
  await expandQuest(page,fire[0].id);
  const sourceCard=card(page,fire[0].id);
  await sourceCard.locator('[data-action="detail"]').click();
  assert.ok(await sourceCard.getByRole('link',{name:'Fonte do elemento'}).count());
  await fireChoice.uncheck();
  assert.equal(await page.locator('[data-quest]').count(),boardQuests.length);
  // Start with partial and delivered entries: a batch may not overwrite either.
  await expandQuest(page,questWithPartial.id);
  await card(page,questWithPartial.id).locator('[data-action="objective"]').first().check();
  await expandQuest(page,questDelivered.id);
  for(let i=0;i<questDelivered.objectives.length;i++)await card(page,questDelivered.id).locator('[data-action="objective"]').nth(i).check();
  await card(page,questDelivered.id).locator('[data-action="advance"]').click();
  const before=await progress(page);
  assert.equal(before[questDelivered.id].delivered,true);
  assert.deepEqual(before[questWithPartial.id].checks,[0]);
  // Search-filtered acceptance covers only matching eligible entries.
  await page.locator('#search').fill('magmaring');
  assert.equal(await page.locator('[data-quest]').count(),1);
  await bulk(page,'filtered').click();
  assert.deepEqual(await selectedIds(page),[questWithPartial.id,questDelivered.id,filteredQuest.id].sort());
  assert.equal(await bulk(page,'filtered').isDisabled(),true);
  // Whole-board selection ignores search scope but excludes locked-by-level entries.
  await bulk(page,'board').click();
  assert.deepEqual(await selectedIds(page),idOf(all100));
  assert.deepEqual((await progress(page))[questWithPartial.id],before[questWithPartial.id]);
  assert.deepEqual((await progress(page))[questDelivered.id],before[questDelivered.id]);
  assert.equal(await bulk(page,'board').isDisabled(),true);
  // A higher level unlocks the second tier. Exact-level selection does not re-add previous quests.
  await setLevel(page,110);
  await page.locator('#exact').selectOption('110');
  await bulk(page,'level').click();
  const afterIds=await selectedIds(page);
  assert.deepEqual(afterIds,idOf([...all100,...data.quests.filter(q=>q.level===110)]),'Global exact level includes every eligible mission across plates, regardless of search');
  assert.deepEqual((await progress(page))[questDelivered.id],before[questDelivered.id]);
  assert.equal(await bulk(page,'level').isDisabled(),true);
  await page.locator('#search').fill('qaqaqa_nonexistent');
  assert.equal(await bulk(page,'filtered').isDisabled(),true);
  await noOverflow(page,'desktop acceptance panel');
  // Route includes each pending mission exactly once, excludes delivered, and follows the chosen start.
  await navigation(page,'plan').click();
  await page.locator('[data-action="route-mode"][data-key="journey"]').click();
  await page.waitForSelector('.journey-step');
  const pending=afterIds.filter(id=>id!==questDelivered.id);
  const linkIds=await page.locator('.journey-quests [data-action="journey-open"]').evaluateAll(nodes=>nodes.map(n=>n.dataset.id));
  assert.deepEqual(linkIds.sort(),pending.slice().sort());
  const start=data.quests.find(q=>pending.includes(q.id)&&q.maps.length===1)?.maps[0];
  assert.ok(start);
  await page.locator('.journey-config > summary').click();
  await page.locator('#journey-mode').selectOption('proximity');
  await page.locator('#journey-start').selectOption(start);
  assert.ok((await page.locator('.journey-step').first().locator('[data-action="copy"]').evaluateAll(nodes=>nodes.map(n=>n.dataset.value))).includes('/navi '+start));
  // Check descending aggregate reward independently of implementation.
  const questById=new Map(data.quests.map(q=>[q.id,q]));
  for(const [mode,key] of [['xp','xpBase'],['job','xpJob']]){
   await page.locator('#journey-mode').selectOption(mode);
   const groups=await page.locator('.journey-step').evaluateAll(nodes=>nodes.map(node=>Array.from(node.querySelectorAll('[data-action="journey-open"]'),n=>n.dataset.id)));
   const xp=groups.map(ids=>ids.reduce((sum,id)=>sum+questById.get(id)[key],0));
   assert.deepEqual(xp,[...xp].sort((a,b)=>b-a),'Journey order '+key);
  }
  await page.locator('#journey-mode').selectOption('element');
  // Verify preferred-element priority whenever the catalogue supplies an element in the selected missions.
  const elementSelect=page.locator('#journey-element');
  if(await elementSelect.isEnabled()){
    const option=await elementSelect.locator('option').nth(1).getAttribute('value');
    await elementSelect.selectOption(option);
    assert.ok((await page.locator('.journey-step').first().locator('.journey-badges').textContent()).includes(option));
  }else{
    assert.match(await page.locator('.journey-warning').textContent(),/elemento.+confirmado|elemento.+documentado/i);
  }
  // The sequence copied must match the visible steps, preserving repeated visits when grouped by element.
  const advertised=await page.locator('.journey-step [data-action="copy"]').evaluateAll(nodes=>nodes.map(n=>n.dataset.value));
  await page.locator('[data-action="copy-route"]').click();
  assert.equal(await page.evaluate(()=>window.__copied),advertised.join('\n'));
  await openStep(page);
  const firstLink=page.locator('.journey-quests [data-action="journey-open"]').first();
  const firstId=await firstLink.getAttribute('data-id');
  await firstLink.click();
  assert.equal(await card(page,firstId).locator('[data-action="advance"]').evaluate(node=>document.activeElement===node),true);
  // Preferences and selected missions survive a reload.
  await page.reload();await page.waitForSelector('.board-list');await navigation(page,'plan').click();
  await page.locator('[data-action="route-mode"][data-key="journey"]').click();
  await page.waitForSelector('.journey-step');
  assert.equal(await page.locator('#journey-mode').inputValue(),'element');
  assert.equal(await page.locator('#journey-start').inputValue(),start);
  assert.deepEqual(await selectedIds(page),afterIds);
  assert.deepEqual((await progress(page))[questDelivered.id],before[questDelivered.id]);
  await noOverflow(page,'desktop journey');
  // A filtered bulk selection must include eligible records beyond the 48 rendered cards.
  await navigation(page,'catalog').click();
  await page.waitForSelector('.board-list');
  if(await page.locator('#global-search').isVisible())await page.locator('#global-search').click();
  await showBulk(page);
  await setLevel(page,300);
  await page.locator('#search').fill('');
  await page.locator('#exact').selectOption('');
  assert.ok(await page.locator('[data-quest]').count()<data.quests.length);
  await bulk(page,'filtered').click();
  assert.deepEqual(await selectedIds(page),idOf(data.quests),'Filtered batch must include non-rendered eligible entries');
  assert.deepEqual((await progress(page))[questDelivered.id],before[questDelivered.id]);
  assert.deepEqual(errors,[],'Desktop JS/CSP errors');
  assert.deepEqual(badRequests,[],'Desktop external requests');
  console.log('OK: desktop catalogue element filter, batch scopes, eligibility, partial/delivered state, XP/job/element/proximity, ordered copy, reload.');
 }finally{await ctx.close();}
}
async function mobile(browser){
 const {ctx,page,badRequests,errors}=await launchPage(browser,true);
 try{
  await openBoard(page,'100–110');
  await noOverflow(page,'360px mission board');
  await page.locator('#search').fill('magmaring');
  await bulk(page,'filtered').tap();
  assert.deepEqual(await selectedIds(page),[filteredQuest.id]);
  await navigation(page,'plan').tap();
  await page.locator('[data-action="route-mode"][data-key="journey"]').tap();
  await page.waitForSelector('.journey-step');
  await noOverflow(page,'360px journey');
  assert.equal(await page.locator('.journey-quests [data-action="journey-open"]').count(),1);
  await page.locator('.journey-config > summary').tap();
  await page.locator('#journey-mode').selectOption('xp');
  await openStep(page);
  await page.locator('.journey-quests [data-action="journey-open"]').tap();
  assert.equal(await card(page,filteredQuest.id).locator('[data-action="advance"]').evaluate(node=>document.activeElement===node),true);
  // A checked objective removes the completed mission from the hunting journey.
  for(let i=0;i<filteredQuest.objectives.length;i++)await card(page,filteredQuest.id).locator('[data-action="objective"]').nth(i).check();
  await page.locator('[data-action="route-mode"][data-key="journey"]').tap();
  assert.equal(await page.locator('.journey-step').count(),0);
  assert.match(await page.locator('.journey-panel').textContent(),/entreg/i);
  await page.locator('[data-action="route-mode"][data-key="checklist"]').tap();
  await card(page,filteredQuest.id).locator('[data-action="advance"]').tap();
  assert.equal((await progress(page))[filteredQuest.id].delivered,true);
  await noOverflow(page,'360px complete journey');
  assert.deepEqual(errors,[],'Mobile JS/CSP errors');
  assert.deepEqual(badRequests,[],'Mobile external requests');
  console.log('OK: 360px mobile touch acceptance, itinerary, checklist, delivery and no overflow.');
 }finally{await ctx.close();}
}
async function facets(browser){
 const {ctx,page,badRequests,errors}=await launchPage(browser,true);
 try{
  await page.locator('.filter-advanced > summary').tap();
  const choose=async(key,value,search='')=>{
   const picker=page.locator('[data-facet="'+key+'"]');
   if(!await picker.evaluate(e=>e.open))await picker.locator(':scope > summary').tap();
   const input=picker.locator('.facet-search');
   if(await input.count())await input.fill(search);
   await picker.locator('[data-facet-key="'+key+'"][value='+JSON.stringify(value)+']').check();
   await picker.locator(':scope > summary').tap();
  };
  await choose('levels','100','100');
  await choose('levels','110','110');
  assert.equal(await page.locator('#exact').inputValue(),'multi');
  await choose('elements','Fogo');
  await choose('monsters','magmaring','magmaring');
  await choose('maps','ve_fild03','ve_fild03');
  await choose('nearMap','ve_fild03','ve_fild03');
  await page.locator('[data-facet="nearMap"] > summary').tap();
  await page.locator('#near-hops').selectOption('0');
  await page.locator('[data-facet="nearMap"] > summary').tap();
  await choose('statuses','available');
  await choose('kinds','plate');
  await page.locator('[data-facet="xp"] > summary').tap();
  await page.locator('#min-base').fill('150000');
  await page.locator('#min-base').press('Tab');
  assert.equal(await page.locator('#result-count').textContent(),'1 missão');
  assert.equal(await card(page,filteredQuest.id).count(),1);
  assert.equal(await page.locator('.active-filter-chip').count(),9);
  assert.equal(await page.locator('#sort').inputValue(),'proximity');
  assert.match(await card(page,filteredQuest.id).textContent(),/Mesmo mapa/);
  await noOverflow(page,'multi-filter panel at 360px');
  if(process.env.QUALITY_ARTIFACTS){
    fs.mkdirSync(process.env.QUALITY_ARTIFACTS,{recursive:true});
    await page.screenshot({path:path.join(process.env.QUALITY_ARTIFACTS,'mobile-filtros-combinados.png')});
  }
  await page.locator('#facet-result-button').tap();
  assert.equal(await page.locator('.applied-filters').evaluate(e=>e.open),false);
  await page.locator('.applied-filters > summary').tap();
  await page.locator('[data-action="remove-filter"][data-key="levels"][data-value="110"]').tap();
  const saved=(await state(page)).prefs.facets;
  assert.deepEqual(saved.levels,['100']);
  assert.deepEqual(saved.elements,['Fogo']);
  assert.deepEqual(saved.maps,['ve_fild03']);
  await page.reload();await page.waitForSelector('[data-quest]');
  assert.equal(await page.locator('#result-count').textContent(),'1 missão');
  assert.deepEqual((await state(page)).prefs.facets,saved);
  await page.locator('[data-action="accept-board-filtered"][data-key="100–110"]').tap();
  assert.deepEqual(await selectedIds(page),[filteredQuest.id]);
  assert.equal(await page.locator('#result-count').textContent(),'0 missões');
  await noOverflow(page,'multi-filter empty results at 360px');
  assert.deepEqual(errors,[]);assert.deepEqual(badRequests,[]);
  console.log('OK: 360px combined filters, search within dropdowns, multi-level, proximity, chips, persistence and filtered batch.');
 }finally{await ctx.close();}
}
async function stickySearch(browser){
 const {ctx,page,badRequests,errors}=await launchPage(browser,true);
 try{
  const viewport=page.viewportSize();
  const fixedInView=async selector=>{
    const box=await page.locator(selector).boundingBox();
    assert.ok(box,selector+' existe');
    assert.ok(box.y>=0,selector+' não pode sair por cima');
    assert.ok(box.y+box.height<=viewport.height+1,selector+' deve permanecer visível');
    return box;
  };
  // Placas: the main search stays pinned below the topbar while the list scrolls.
  const topbar=await page.locator('.topbar').boundingBox();
  await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
  const search=await fixedInView('#search');
  assert.ok(search.y>=topbar.y+topbar.height-2,'a busca fixa fica abaixo do cabeçalho');
  await page.evaluate(()=>window.scrollTo(0,0));
  // Minha rota: after adding a mission, its search is fixed and still filters live.
  await page.evaluate(()=>{
    const quest=db.quests.find(q=>q.id==='100-110-100-dragoes-de-fogo');
    profile().progress[quest.id]={selected:true,checks:[],delivered:false,objectiveKeys:objectiveKeys(quest)};
    persist();switchView('plan');
  });
  await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
  await fixedInView('#route-search');
  await page.locator('#route-search').fill('dragões');
  assert.equal(await page.locator('#route-results [data-quest]').count(),1,'busca fixa da rota filtra ao digitar');
  await page.locator('#route-search').fill('qaqaqa_nonexistent');
  assert.equal(await page.locator('#route-results [data-quest]').count(),0);
  // Acessos: the fixed search stays visible and the internal map search keeps
  // its own scrollable list below it.
  await navigation(page,'access').tap();
  await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
  await fixedInView('#access-search');
  await page.locator('.map-manager > summary').tap();
  await page.locator('#access-map-query').fill('pron');
  assert.ok(await page.locator('#access-map-results .map-manager-row').count()>=1,'busca interna de mapas filtra a própria lista');
  const list=await page.locator('#access-map-results').evaluate(node=>getComputedStyle(node).maxHeight);
  assert.notEqual(list,'none','lista de mapas rola sob o próprio campo de busca');
  await noOverflow(page,'360px fixed search docks');
  assert.deepEqual(errors,[],'Sticky search JS/CSP errors');
  assert.deepEqual(badRequests,[],'Sticky search external requests');
  console.log('OK: busca fixa no topo em Placas, Minha rota e Acessos; busca interna acima da própria lista.');
 }finally{await ctx.close();}
}
async function illusionComparison(browser,mobile){
 const {ctx,page,badRequests,errors}=await launchPage(browser,mobile);
 try{
  await navigation(page,'access').click();
  const panel=page.locator('.illusion-compare'),cards=page.locator('[data-illusion-map]');
  assert.equal(await cards.count(),0,'comparison lazily mounted');
  await panel.locator(':scope > summary').click();
  await cards.first().waitFor();
  assert.equal(await cards.count(),1);
  const before=await state(page);
  await page.locator('#illusion-level').selectOption('all');
  assert.equal(await cards.count(),11);
  await page.locator('#illusion-attack').selectOption('Fogo');
  await page.locator('#illusion-effect').selectOption('weak');
  await page.locator('#illusion-sort').selectOption('base');
  await page.locator('#illusion-bosses').check();
  await page.locator('#illusion-xp-mode').selectOption('adjusted');
  assert.ok(await page.locator('.illusion-metrics').first().getByText('EXP base ajustada / abate',{exact:true}).isVisible());
  assert.ok(await page.getByText('Regra oficial',{exact:true}).isVisible());
  const luanda=page.locator('[data-illusion-map="com_d02_i"]');
  await luanda.locator('.illusion-monsters > summary').click();
  assert.ok(await luanda.getByText('Defensor Wootan',{exact:true}).isVisible());
  await noOverflow(page,'comparison '+(mobile?'mobile':'desktop'));
  if(process.env.QUALITY_ARTIFACTS)await page.screenshot({path:path.join(process.env.QUALITY_ARTIFACTS,mobile?'illusion-mobile.png':'illusion-desktop.png')});
  await luanda.getByRole('button',{name:'Ver acesso'}).click();
  await page.waitForSelector('#mission-sheet[open][data-kind="access"]');
  assert.equal(await page.locator('#sheet-title').textContent(),'Ilusão de Luanda');
  await page.locator('#mission-sheet [data-action="sheet-back"]').click();
  await page.waitForFunction(()=>!document.querySelector('#mission-sheet[open]'));
  assert.equal(await page.locator('#illusion-attack').inputValue(),'Fogo');
  assert.equal(await page.locator('#illusion-xp-mode').inputValue(),'adjusted');
  assert.ok(await luanda.locator('.illusion-monsters').evaluate(e=>e.open));
  await panel.locator(':scope > summary').click();
  await cards.first().waitFor({state:'detached'});
  assert.equal(await cards.count(),0,'comparison unmounted on close');
  assert.deepEqual(await state(page),before,'comparison does not change character progress or preferences');
  assert.deepEqual(errors,[]);assert.deepEqual(badRequests,[]);
  console.log('OK: comparação das Ilusões, filtros, ordenação, dados individuais, acesso e layout '+(mobile?'mobile':'desktop'));
 }finally{await ctx.close();}
}
async function accessNavigation(browser,mobile){
 const {ctx,page,badRequests,errors}=await launchPage(browser,mobile);
 try{
  const q=data.quests.find(q=>q.access.title==='Ilusão do Labirinto'),map='prt_mz03_i';
  await page.evaluate(id=>openSheet({kind:'mission',id}),q.id);
  const sheet=page.locator('#mission-sheet');
  await sheet.locator('.access-row [data-action="sheet-access"]').click();
  await page.waitForSelector('#mission-sheet[data-kind="access"]');
  assert.equal(await page.locator('#sheet-title').textContent(),'Ilusão do Labirinto');
  await sheet.locator('.access-chain > summary').click();
  assert.ok(await sheet.locator('.access-chain[open]').count());
  await sheet.locator('[data-action="access-toggle"][data-value="'+map+'"]').click();
  assert.ok((await state(page)).profiles.default.unlocked.includes(map));
  assert.deepEqual(await progress(page),{});
  await sheet.locator('[data-action="sheet-back"]').click();
  await page.waitForSelector('#mission-sheet[data-kind="mission"]');
  await page.waitForFunction(()=>!sheetHistoryPending);
  assert.match(await sheet.locator('.access-row').innerText(),/Liberado/);
  await sheet.locator('[data-action="sheet-map"][data-map="'+map+'"]').first().click();
  await page.waitForSelector('#mission-sheet[data-kind="map"]');
  await sheet.locator('[data-action="sheet-access"][data-map="'+map+'"]').first().click();
  await page.waitForSelector('#mission-sheet[data-kind="access"]');
  await page.goBack();
  await page.waitForSelector('#mission-sheet[data-kind="map"]');
  assert.ok(await sheet.locator('.access-map-link').count());
  await noOverflow(page,'access sheet '+(mobile?'mobile':'desktop'));
  await sheet.locator('[data-action="sheet-close"]').click();
  await page.waitForFunction(()=>!document.querySelector('#mission-sheet[open]'));
  assert.deepEqual(errors,[]);assert.deepEqual(badRequests,[]);
  console.log('OK: link interno de desbloqueio, confirmação local, retorno ao mapa e à caçada '+(mobile?'mobile':'desktop'));
 }finally{await ctx.close();}
}
async function androidBack(browser){
 const {ctx,page,badRequests,errors}=await launchPage(browser);
 try{
  // The shell routes Android back to WebView goBack(). Same-document history
  // pushed by the mission sheet must close it via popstate, like the in-app
  // Voltar button.
  await page.evaluate(()=>{getPrefs().missionPresentation='sheets';persist();render();});
  await page.waitForSelector('.board-list');
  const board=page.locator('.board-toggle');
  if(!await board.first().evaluate(e=>e.getAttribute('aria-expanded')==='true'))await board.first().click();
  await page.waitForSelector('[data-quest]:visible');
  const card=page.locator('[data-quest]').first();
  await card.locator('[data-action="mission-toggle"]').first().click();
  await page.waitForSelector('#mission-sheet[open]');
  await page.goBack();
  await page.waitForFunction(()=>!document.querySelector('#mission-sheet[open]'));
  // The page hook must close the top-most native dialog and report true;
  // with nothing open it reports false so the shell can exit.
  await page.locator('#new-profile').click();
  await page.waitForSelector('#profile-dialog[open]');
  assert.equal(await page.evaluate(()=>window.edenAndroidBack()),true);
  assert.equal(await page.locator('#profile-dialog[open]').count(),0,'gancho fecha o diálogo aberto');
  assert.equal(await page.evaluate(()=>window.edenAndroidBack()),false);
  assert.deepEqual(errors,[],'Android back JS/CSP errors');
  assert.deepEqual(badRequests,[],'Android back external requests');
  console.log('OK: voltar do Android fecha janela de missão pelo histórico e diálogos pelo gancho da página.');
 }finally{await ctx.close();}
}
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--enable-unsafe-swiftshader']});
 try{if(!process.env.ILLUSION_ONLY){await desktop(browser);await mobile(browser);await facets(browser);await stickySearch(browser);await androidBack(browser);}await illusionComparison(browser,true);await illusionComparison(browser,false);await accessNavigation(browser,true);await accessNavigation(browser,false);}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
