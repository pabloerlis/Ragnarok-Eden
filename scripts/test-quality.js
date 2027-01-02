'use strict';
// Browser regression using Chromium with the same origin/resource policy as Android.
// This is a browser simulation, not an Android emulator nor a real native updater test.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..', 'web');
const out = process.env.QUALITY_ARTIFACTS || path.join(require('node:os').tmpdir(), 'ragnarok-eden-quality');
const data = JSON.parse(fs.readFileSync(path.join(root, 'quests.json'), 'utf8'));
const ORIGIN = 'https://eden.local';
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";
const MIME = {'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json', '.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif','.ico':'image/x-icon','.woff':'font/woff','.woff2':'font/woff2','.txt':'text/plain'};
const QUEST = '100-110-100-dragoes-de-fogo';
const quest = data.quests.find(q=>q.id===QUEST);
assert.ok(quest && quest.objectives.length >= 2, 'Test fixture (multi-objective quest) must remain valid');
const visible = (page, css) => page.locator(`${css}:visible`).first();
const card = page => page.locator(`[data-quest="${QUEST}"]`);
async function waitForList(page) {await page.waitForSelector('.board-list');}
async function expandQuest(page){const button=card(page).locator('[data-action="mission-toggle"]');if(await button.getAttribute('aria-expanded')!=='true')await button.click();}
async function scopeBoard(page, board='100–110'){const details=page.locator('.filter-advanced');if(!await details.evaluate(e=>e.open))await details.locator(':scope > summary').click();await page.locator('#board-filter').selectOption(board);const button=page.locator('[data-action="board-toggle"][data-key="'+board+'"]');if(await button.getAttribute('aria-expanded')!=='true')await button.click();await waitForCatalog(page);await showAllMissions(page);}
async function showAllMissions(page){const d=page.locator('.display-options');if(!await d.evaluate(e=>e.open))await d.locator('summary').click();await page.locator('#page-size').selectOption('0');if(await d.evaluate(e=>e.open))await d.locator('summary').click();}
async function waitForCatalog(page) {
  await page.waitForFunction(() => Boolean(document.querySelector('[data-quest]')));
}
async function screenshot(page, name) { await page.screenshot({path:path.join(out, `${name}.png`),animations:'disabled'}); }
async function clickView(page, view) { await visible(page, `[data-view="${view}"]`).click(); }
async function noOverflow(page, stage) {
  const sizes = await page.evaluate(() => ({scroll:document.documentElement.scrollWidth, viewport:document.documentElement.clientWidth}));
  assert.ok(sizes.scroll<=sizes.viewport+1, `${stage}: horizontal viewport overflow (${sizes.scroll} > ${sizes.viewport})`);
}
async function createContext(browser, viewport, mobile=false, presentation="inline") {
  const ctx = await browser.newContext({viewport, isMobile:mobile, hasTouch:mobile, deviceScaleFactor:1, locale:'pt-BR'});
  // Serve only the installed local package via route interception. No external HTTP resources.
  const blockedRequests=[];
  await ctx.route('**/*', async route=>{
    const url = new URL(route.request().url());
    if (url.origin!==ORIGIN) { blockedRequests.push(url.href); await route.abort('blockedbyclient'); return; }
    const rel=decodeURIComponent(url.pathname).replace(/^\//,'')||'index.html';
    if (rel.includes('..') || !/^[A-Za-z0-9_./-]+$/.test(rel)) { await route.abort(); return; }
    const file=path.join(root,rel), ext=path.extname(file);
    if (!MIME[ext] || !fs.existsSync(file) || !fs.statSync(file).isFile()) { await route.fulfill({status:404,body:''}); return; }
    await route.fulfill({body:fs.readFileSync(file),status:200,headers:{'Content-Type':MIME[ext]+(/\.(html|css|js|json|svg|txt)$/.test(ext)?'; charset=utf-8':''),'Cache-Control':'no-store',...(ext==='.html'?{'Content-Security-Policy':CSP}:{})}});
  });
  await ctx.addInitScript(() => {
    window.__qaCopied = null;
    window.__qaSyncCalls = 0;
    window.EdenHost = {
      copy(text) { window.__qaCopied=text; },
      sync() {
        window.__qaSyncCalls++;
        setTimeout(()=>window.edenSyncResult?.('Atualização não aplicada. A versão local foi preservada. Verifique a conexão.'),100);
      }
    };
  });
  const page=await ctx.newPage();
  const pageErrors=[];
  page.on('pageerror', error=>pageErrors.push(error.message));
  page.on('console', message=>{if(message.type()==='error' && message.text().includes('Content Security Policy'))pageErrors.push(message.text());});
  page.on('dialog', d=>d.accept());
  await ctx.setOffline(true);
  await page.goto(`${ORIGIN}/index.html`);
  await waitForList(page);
  if(presentation==="inline")await page.evaluate(()=>{getPrefs().missionPresentation="inline";persist();render();});
  return {ctx,page,pageErrors,blockedRequests};
}
async function testFlow(browser, viewport, name, mobile=false) {
  const {ctx,page,pageErrors,blockedRequests}=await createContext(browser,viewport,mobile);
  try {
    await noOverflow(page,`${name}: list`);
    assert.equal(await page.locator('.board-toggle').count(),10);
    await screenshot(page,`${name}-lista`);
    assert.equal(await page.locator('[data-action="show-hall"],canvas,script[src="hall.js"]').count(),0);
    await scopeBoard(page);
    await waitForCatalog(page);
    await noOverflow(page,`${name}: catalog`);
    await screenshot(page,`${name}-catalogo`);
    // Navigate to known board and filter by exact level; accent-insensitive and map/name search.
    await page.locator('#search').fill('magmaring');
    await page.waitForFunction(()=>document.querySelectorAll('[data-quest]').length===1);
    assert.equal(await page.locator('[data-quest]').getAttribute('data-quest'),'100-110-100-mutacao-vulcanica');
    // Scoped search makes its scope explicit; global search finds a lower-level quest.
    await page.locator('#search').fill('trabalho bracal');
    await page.waitForFunction(()=>document.querySelectorAll('[data-quest]').length===0);
    await page.locator('#global-search').click();
    await page.waitForFunction(()=>Boolean(document.querySelector('[data-quest="1-39-1-trabalho-bracal"]')));
    await page.locator('#search').fill('');
    await page.waitForSelector('.board-list');
    assert.equal(await page.locator('.board-toggle').count(),10);
    await scopeBoard(page);
    await card(page).waitFor();
    // Check a single objective, then reload (offline) to confirm progress persists.
    await expandQuest(page);
    await card(page).locator('[data-action="objective"]').first().check();
    await card(page).locator('[data-action="objective"]').first().waitFor();
    assert.equal(await card(page).locator('[data-action="objective"]').first().isChecked(),true);
    await page.reload(); await waitForList(page); await scopeBoard(page);await expandQuest(page);
    assert.equal(await card(page).locator('[data-action="objective"]').first().isChecked(),true);
    assert.equal(await card(page).locator('[data-action="objective"]').nth(1).isChecked(),false);
    // Verify local origin and copy command through native bridge.
    const map = card(page).locator('[data-action="copy"]').first();
    const expected=await map.getAttribute('data-value');
    assert.ok(expected.startsWith('/navi '));
    await map.click();
    assert.equal(await page.evaluate(()=>window.__qaCopied),expected);
    await card(page).locator('[data-action="detail"]').click();
    assert.equal(await card(page).locator('[data-action="detail"]').getAttribute('aria-expanded'),'true');
    await noOverflow(page,`${name}: expanded details`);
    await screenshot(page,`${name}-detalhes`);
    // Open route, complete all objectives, deliver, and reload. Keep distinct profiles isolated.
    await clickView(page,'plan');
    await card(page).waitFor();await expandQuest(page);
    assert.equal(await card(page).locator('[data-action="objective"]').first().isChecked(),true);
    for(let i=0;i<quest.objectives.length;i++) {
      await card(page).locator('[data-action="objective"]').nth(i).check();
    }
    await card(page).locator('[data-action="advance"]').click();
    // On mobile a selected lane may hide delivered entries; persisted entry is definitive.
    assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem('eden.state.v1')).profiles.default.progress[id].delivered,QUEST),true);
    await noOverflow(page,`${name}: route`);
    await screenshot(page,`${name}-rota`);
    await clickView(page,'settings');
    await noOverflow(page,`${name}: settings`);
    await page.locator('[data-settings="profiles"] > summary').click();
    await visible(page,'[data-action="new-profile"]').click();
    await page.locator('#profile-name').fill('Perfil QA');
    await page.locator('#profile-level').fill('127');
    await page.locator('#profile-form button[type="submit"]').click();
    const state = await page.evaluate(()=>JSON.parse(localStorage.getItem('eden.state.v1')));
    assert.notEqual(state.active,'default'); assert.equal(state.profiles[state.active].name,'Perfil QA');
    assert.equal(state.profiles[state.active].level,127); assert.equal(state.profiles.default.progress[QUEST].delivered,true);
    assert.equal(Object.keys(state.profiles[state.active].progress).length,0);
    await page.locator('#settings-profile').selectOption('default');
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('eden.state.v1')).active),'default');
    // Backup copy and restore are local. Malformed imports must preserve progress.
    await page.locator('[data-settings="backup"] > summary').click();
    await page.locator('[data-action="copy-backup"]').click();
    const backup = await page.evaluate(()=>window.__qaCopied);
    assert.equal(JSON.parse(backup).profiles.default.progress[QUEST].delivered,true);
    await page.locator('[data-action="import-backup"]').click();
    await page.locator('#backup-text').fill('{"profiles":null}');
    await page.locator('#backup-form button[type="submit"]').click();
    assert.equal(await page.locator('#backup-error').isVisible(),true);
    assert.equal(await page.locator('#backup-dialog').isVisible(),true);
    assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem('eden.state.v1')).profiles.default.progress[id].delivered,QUEST),true);
    await page.locator('#backup-text').fill(backup);
    await page.locator('#backup-form button[type="submit"]').click();
    assert.equal(await page.locator('#backup-dialog').isVisible(),false);
    assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem('eden.state.v1')).profiles.default.progress[id].delivered,QUEST),true);
    // Failure path: local data remains intact, and the update control can be used again.
    await page.locator('#sync').click();
    await page.waitForFunction(()=>window.__qaSyncCalls===1 && !document.querySelector('#sync').disabled);
    assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem('eden.state.v1')).profiles.default.progress[id].delivered,QUEST),true);
    assert.ok((await page.locator('#toast').textContent()).includes('versão local foi preservada'));
    assert.ok(await page.locator('#sync-progress').isVisible());
    assert.match(await page.locator('#sync-stage').textContent(),/não aplicada/i);
    assert.ok(await page.locator('#sync-progress-bar').isHidden());
    await page.locator('#sync-dismiss').click();
    assert.ok(await page.locator('#sync-progress').isHidden());
    // Simulated shell-2 stream checks the actual accessible progress element, including small screens.
    await page.evaluate(()=>window.edenSyncProgress({phase:'downloading',bytes:50,totalBytes:100,files:1,totalFiles:3,file:'assets/mobs/example.png'}));
    assert.equal(await page.locator('#sync-progress-bar').evaluate(p=>p.value),50);
    assert.match(await page.locator('#sync-percent').textContent(),/50% dos dados/);
    assert.equal(await page.locator('#sync').isDisabled(),true);
    await noOverflow(page,name+' sync progress');
    await page.evaluate(()=>window.edenSyncProgress({phase:'installed',bytes:100,totalBytes:100,files:3,totalFiles:3,message:'Atualização instalada com sucesso.'}));
    assert.equal(await page.locator('#sync').isEnabled(),true);
    await page.locator('#sync-dismiss').click();

    // Accessibility basics: each mission checkbox has a label, linked source URLs use HTTPS,
    // buttons are navigable, no uncaught exceptions or violations of the shell CSP.
    await clickView(page,'catalog');await waitForList(page);await scopeBoard(page);await expandQuest(page);
    assert.equal(await page.locator('[data-action="objective"]').evaluateAll(elements=>elements.filter(e=>!e.labels?.length).length),0);
    await clickView(page,'access');
    await noOverflow(page,`${name}: access`);
    await screenshot(page,`${name}-acessos`);
    assert.ok(await page.locator('a[href^="https://"]').count()>0);
    for(const href of await page.locator('a[href]').evaluateAll(links=>links.map(a=>a.getAttribute('href')))) assert.ok(href.startsWith('https://') || href.startsWith('#'),`Insecure href ${href}`);
    assert.deepEqual(pageErrors,[],`${name}: page/CSP errors`);
    assert.deepEqual(blockedRequests,[],`${name}: attempted external network requests`);
    console.log(`OK: ${name} ${viewport.width}×${viewport.height}, offline shell simulation, search, checklist, navigation, profiles, copy, sync failure.`);
  } catch(err) {
    await screenshot(page,`${name}-falha`).catch(()=>{});
    throw err;
  } finally { await ctx.close(); }
}
async function testLevel50Board(browser) {
  // Reproduce the reported Android scenario and check rendered geometry, not just DOM presence.
  for(const viewport of [{width:393,height:873},{width:320,height:568}]){
    const {ctx,page,pageErrors,blockedRequests}=await createContext(browser,viewport,true);
    try{
      const expected=data.quests.filter(q=>q.board==='1–39').map(q=>q.id).sort();
      assert.equal(expected.length,12);
      await setMobileLevel(page,50);
      assert.equal(await page.locator('#exact').inputValue(),'eligible');
      const toggle=page.locator('[data-action="board-toggle"][data-key="1–39"]');
      await toggle.tap();
      const board=toggle.locator('..'), rows=board.locator('.quest-toggle'), missions=board.locator('[data-quest]');
      assert.equal(await rows.count(),expected.length);
      assert.deepEqual((await missions.evaluateAll(es=>es.map(e=>e.dataset.quest))).sort(),expected);
      assert.equal(await board.locator('[data-action="accept-board"]').isVisible(),true);
      assert.match(await board.locator('[data-action="accept-board"]').textContent(),/12/);
      const geometry=await board.evaluate(e=>{
        const row=e.querySelector('.quest-toggle'), rect=row.getBoundingClientRect();
        const bar=document.querySelector('.topbar').getBoundingClientRect(), nav=document.querySelector('.bottom-nav').getBoundingClientRect();
        const box=e.querySelector('.mission-list').getBoundingClientRect();
        return {first:rect.toJSON(),top:bar.bottom,bottom:nav.top,listHeight:box.height,all:[...e.querySelectorAll('.quest-toggle')].every(r=>r.getBoundingClientRect().height>0)};
      });
      assert.ok(geometry.first.top>=geometry.top-2 && geometry.first.bottom<=geometry.bottom+2, 'First mission not immediately visible: '+JSON.stringify(geometry));
      assert.ok(geometry.all&&geometry.listHeight>=expected.length*44,'Collapsed or clipped list');
      await screenshot(page,'nv50-placa-'+viewport.width);
      // Inspect before accepting: the objective and map must be available, not just the batch action.
      await rows.first().tap();
      assert.equal(await board.locator('.objective-check').count(),2);
      assert.equal(await board.locator('.obj-list').first().isVisible(),true);
      assert.match(await board.locator('.obj-list').first().textContent(),/Salgueiro/);
      assert.ok(await board.locator('.map-code').count()>0);
      await rows.first().tap();
      await board.locator('[data-action="accept-board"]').tap();
      assert.equal(await rows.count(),expected.length);
      assert.equal(await board.locator('.quest-toggle .status.working').count(),expected.length);
      await noOverflow(page,'level 50 board '+viewport.width);
      assert.deepEqual(pageErrors,[]);assert.deepEqual(blockedRequests,[]);
      console.log('OK: personagem nível 50, 12 missões visíveis na placa 1–39, inspeção e aceitação, '+viewport.width+'×'+viewport.height+'.');
    }finally{await ctx.close();}
  }
}
async function testFutureSearch(browser) {
  for(const viewport of [{width:320,height:568},{width:393,height:873}]){
    const {ctx,page,pageErrors,blockedRequests}=await createContext(browser,viewport,true);
    try{
      await setMobileLevel(page,50);
      const target=page.locator('[data-quest="100-110-100-mutacao-vulcanica"]');
      const input=page.locator('#search');
      await input.fill('magmaring');
      await target.waitFor();
      assert.equal(await page.locator('#exact').inputValue(),'eligible');
      assert.match(await page.locator('#search-level-notice').textContent(),/Busca em todos os níveis/);
      assert.match(await target.locator('.level-warning').textContent(),/Indisponível para seu nível.*Seu nível: 50 · Requer nível 100/);
      assert.ok(await target.locator('.level-warning').isVisible());
      assert.equal(await page.locator('[data-action="accept-board-filtered"]').isDisabled(),true);
      await target.locator('.quest-toggle').tap();
      assert.equal(await target.locator('[data-action="copy"][data-value="/navi ve_fild03"]').count(),1);
      assert.ok(await target.locator('[data-action="copy"][data-value="/navi ve_fild03"]').isVisible());
      assert.match(await target.locator('.obj-list').textContent(),/30 × Magmaring/);
      assert.equal(await target.locator('[data-action="advance"]').textContent(),'Planejar para depois');
      assert.ok(await target.locator('.access-row').isVisible());
      await noOverflow(page,'future result expanded '+viewport.width);
      await screenshot(page,'busca-nv50-futura-'+viewport.width);
      await input.fill('mutacao vulcanica');
      await target.waitFor();
      assert.equal(await page.locator('#result-count').textContent(),'1 missão');
      await page.locator('#exact').selectOption('40');
      assert.equal(await page.locator('#result-count').textContent(),'0 missões');
      await page.locator('#exact').selectOption('eligible');
      await target.waitFor();
      await input.fill(' ');
      assert.equal(await page.locator('#result-count').textContent(),data.quests.filter(q=>q.level<=50).length+' missões');
      assert.equal(await page.locator('.level-warning').count(),0);
      await page.locator('#exact').selectOption('range');
      await page.locator('#level-min').fill('160');
      await page.locator('#level-max').fill('190');
      assert.equal(await page.locator('#result-count').textContent(),data.quests.filter(q=>q.level>=160&&q.level<=190).length+' missões');
      await noOverflow(page,'mission level range '+viewport.width);
      await page.locator('#level-max').fill('150');
      assert.equal(await page.locator('#result-count').textContent(),'0 missões');
      assert.match(await page.locator('#level-range-error').textContent(),/não pode/);
      await page.locator('#exact').selectOption('eligible');
      assert.ok(await page.locator('#level-range').isHidden());
      await input.fill('magmaring');await target.waitFor();
      await setMobileLevel(page,100);
      await target.waitFor();
      assert.equal(await target.locator('.level-warning').count(),0);
      assert.equal(await page.locator('[data-action="accept-board-filtered"]').isEnabled(),true);
      await noOverflow(page,'future mission unlocked '+viewport.width);
      assert.deepEqual(pageErrors,[]);assert.deepEqual(blockedRequests,[]);
      console.log('OK: busca por monstro e missão acima do nível, aviso legível, mapa, objetivos, plano futuro, filtro explícito e nível atualizado, '+viewport.width+'px.');
    }finally{await ctx.close();}
  }
}
async function testClearRoute(browser) {
  const {ctx,page,pageErrors,blockedRequests}=await createContext(browser,{width:360,height:800},true);
  try{
    await setMobileLevel(page,300);
    await page.locator('.bulk-disclosure > summary').tap();
    const globalBatch=page.locator('[data-action="accept-bulk"][data-scope="filtered"]');
    page.removeAllListeners('dialog');
    page.once('dialog',async d=>{assert.match(d.message(),new RegExp(data.quests.length+' missões'));await d.dismiss();});
    await globalBatch.tap();
    const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('eden.state.v1')));
    assert.deepEqual((await read()).profiles.default.progress,{},'cancelled global batch must leave empty route');
    page.on('dialog',d=>d.accept());await globalBatch.tap();
    const initial=await read(), count=data.quests.length;
    assert.equal(Object.keys(initial.profiles.default.progress).length,count);
    // Add a delivered record, a partial record and another independent character.
    await page.evaluate(({first,second})=>{
      const state=JSON.parse(localStorage.getItem('eden.state.v1'));
      state.profiles.default.progress[first].delivered=true;
      state.profiles.default.progress[first].checks=[0];
      state.profiles.default.progress[second].checks=[0];
      state.profiles.other={name:'Outro personagem',level:100,progress:{[first]:{...state.profiles.default.progress[first]}}};
      localStorage.setItem('eden.state.v1',JSON.stringify(state));
    },{first:QUEST,second:data.quests.find(q=>q.id!==QUEST&&q.objectives.length>=2).id});
    await page.reload();await waitForList(page);
    const before=await read();
    await clickView(page,'plan');
    const button=page.locator('.route-top-actions [data-action="clear-route"]');
    assert.ok(await button.isVisible());
    const bounds=await button.boundingBox();
    assert.ok(bounds.y+bounds.height<=500,'Clear button must be above the long itinerary');
    await screenshot(page,'mobile-rota-limpar');
    await button.tap();
    const dialog=page.locator('#clear-route-dialog');
    await dialog.waitFor({state:'visible'});
    assert.match(await dialog.locator('#clear-route-summary').textContent(),new RegExp(count+' missões na rota'));
    assert.match(await dialog.textContent(),/objetivos marcados e entregas registradas/);
    await screenshot(page,'mobile-confirmar-limpeza-rota');
    await noOverflow(page,'clear route dialog');
    await dialog.locator('[data-action="cancel-clear-route"]').tap();
    assert.equal(await dialog.isVisible(),false);
    assert.deepEqual(await read(),before,'cancel must not modify stored data');
    await button.tap();
    await dialog.locator('[data-action="confirm-clear-route"]').tap();
    assert.equal(await dialog.isVisible(),false);
    assert.equal(await page.locator('[data-quest]').count(),0);
    assert.equal(await page.locator('.journey-step').count(),0);
    assert.ok(await page.getByRole('heading',{name:'Monte sua rota'}).isVisible());
    assert.ok(await button.isDisabled());
    assert.equal(await page.locator('#plan-count').textContent(),'0');
    const after=await read();
    assert.deepEqual(after.profiles.default,{name:before.profiles.default.name,level:300,progress:{}});
    assert.deepEqual(after.profiles.other,before.profiles.other);
    assert.deepEqual(after.prefs,before.prefs);
    await page.reload();await waitForList(page);
    await clickView(page,'plan');
    assert.ok(await page.getByRole('heading',{name:'Monte sua rota'}).isVisible());
    if(!await page.locator('.profile-mobile').evaluate(e=>e.open))await page.locator('.profile-mobile > summary').click();
    await page.locator('#mobile-profile').selectOption('other');
    assert.equal(await page.locator('[data-quest]').count(),1);
    await page.locator('#mobile-profile').selectOption('default');
    assert.ok(await page.getByRole('heading',{name:'Monte sua rota'}).isVisible());
    assert.deepEqual(pageErrors,[]);assert.deepEqual(blockedRequests,[]);
    console.log('OK: limpeza integral após aceitar todo o catálogo, botão no topo, confirmação, cancelamento, persistência e isolamento por personagem.');
  }finally{await ctx.close();}
}
async function testDisclosure(browser) {
  const {ctx,page,pageErrors,blockedRequests}=await createContext(browser,{width:360,height:800},true);
  try {
    const board=b=>page.locator('[data-action="board-toggle"][data-key="'+b+'"]');
    const openBoards=()=>page.locator('.board-toggle[aria-expanded="true"]').count();
    const openQuests=()=>page.locator('.quest-toggle[aria-expanded="true"]').count();
    assert.equal(await page.locator('#exact').inputValue(),'eligible');
    assert.equal(await page.locator('.board-toggle').count(),10);
    assert.equal(await openBoards(),0);
    await board('1–39').tap();await board('40–69').tap();
    assert.equal(await openBoards(),1);
    assert.equal(await board('1–39').getAttribute('aria-expanded'),'false');
    await page.locator('.display-options summary').tap();
    await page.locator('#board-limit').selectOption('2');
    await board('70–99').tap();
    assert.equal(await openBoards(),2);
    assert.equal(await board('40–69').getAttribute('aria-expanded'),'true');
    await board('100–110').tap();
    assert.equal(await openBoards(),2);
    assert.equal(await board('40–69').getAttribute('aria-expanded'),'false');
    // Open two missions without closing the first, then a third to enforce FIFO.
    await page.locator('#mission-limit').selectOption('2');
    const qs=board('100–110').locator('..').locator('.quest-toggle');
    const first=qs.nth(0), second=qs.nth(1), third=qs.nth(2);
    await first.tap();await second.tap();
    assert.equal(await openQuests(),2);
    assert.equal(await first.getAttribute('aria-expanded'),'true');
    await third.tap();assert.equal(await openQuests(),2);
    assert.equal(await first.getAttribute('aria-expanded'),'false');
    // Unlimited means no earlier expansion is closed.
    await page.locator('#board-limit').selectOption('0');
    await page.locator('#mission-limit').selectOption('0');
    await board('1–39').tap();await first.tap();
    assert.equal(await openBoards(),3);
    assert.equal(await openQuests(),3);
    assert.equal(await second.getAttribute('aria-expanded'),'true');
    assert.equal(await third.getAttribute('aria-expanded'),'true');
    await noOverflow(page,'compact multiple expansions');
    await screenshot(page,'mobile-expansoes');
    // Explicit future level overrides the default automatic eligibility.
    await page.locator('#exact').selectOption('140');
    assert.equal(await page.locator('#exact').inputValue(),'140');
    await board('120–140').tap();
    const future=page.locator('.quest-toggle').first();
    assert.ok((await future.textContent()).includes('Indisponível para seu nível'));
    await page.locator('#exact').selectOption('eligible');
    await setMobileLevel(page,120);
    assert.equal(await page.locator('#exact option:checked').textContent(),'Até nv. 120');
    await page.reload();await waitForList(page);
    await page.locator('.display-options summary').tap();
    assert.equal(await page.locator('#board-limit').inputValue(),'0');
    assert.equal(await page.locator('#mission-limit').inputValue(),'0');
    assert.deepEqual(pageErrors,[]);assert.deepEqual(blockedRequests,[]);
    console.log('OK: catálogo compacto, seleção automática por nível, limites independentes, ordem de fechamento, modo ilimitado e persistência.');
  }finally{await ctx.close();}
}
async function setMobileLevel(page,level){const d=page.locator('.profile-mobile');if(!await d.evaluate(e=>e.open))await d.locator('summary').click();const input=page.locator('#mobile-level');await input.fill(String(level));await input.press('Tab');}
async function testMinimalNavigation(browser) {
  const {ctx,page,pageErrors,blockedRequests}=await createContext(browser,{width:360,height:800},true);
  try {
    assert.equal(await page.locator('.profile-mobile').evaluate(e=>e.open),false);
    assert.equal(await page.locator('.board-toggle').count(),10);
    const board=page.locator('[data-action="board-toggle"][data-key="100–110"]');
    await board.tap();
    const panel=board.locator('..'), rows=panel.locator('[data-quest]');
    assert.equal(await rows.count(),12);
    const first=await rows.evaluateAll(es=>es.map(e=>e.dataset.quest));
    await panel.locator('[data-action="page-next"]').first().tap();
    const second=await rows.evaluateAll(es=>es.map(e=>e.dataset.quest));
    assert.equal(second.length,8);
    assert.equal(first.some(id=>second.includes(id)),false);
    // Pagination never changes batch acceptance: all eligible missions are included.
    assert.match(await panel.locator('[data-action="accept-board"]').textContent(),/20/);
    await panel.locator('[data-action="accept-board"]').tap();
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('eden.state.v1')));
    assert.equal(Object.keys(saved.profiles.default.progress).length,20);
    await clickView(page,'plan');
    assert.ok(await page.locator('.route-checklist-pane').isVisible());
    assert.equal(await page.locator('.route-journey-pane').isVisible(),false);
    assert.equal(await page.locator('.lane .quest').count(),12);
    assert.equal(await page.locator('.journey-step').count(),0,'inactive itinerary must not render');
    await page.locator('[data-action="route-mode"][data-key="journey"]').tap();
    assert.ok(await page.locator('.route-journey-pane').isVisible());
    assert.equal(await page.locator('.route-checklist-pane').isVisible(),false);
    assert.equal(await page.locator('.route-checklist-pane .quest').count(),0);
    assert.equal(await page.locator('.journey-config').evaluate(e=>e.open),false);
    await page.locator('.journey-config > summary').tap();
    assert.ok(await page.locator('#journey-mode').isVisible());
    await clickView(page,'settings');
    assert.equal(await page.locator('.settings-panel[open]').count(),0);
    await page.locator('[data-settings="profiles"] > summary').tap();
    assert.ok(await page.locator('#settings-profile').isVisible());
    await page.locator('[data-settings="interface"] > summary').tap();
    await page.waitForFunction(()=>document.querySelectorAll('.settings-panel[open]').length===1);
    assert.equal(await page.locator('.settings-panel[open]').count(),1);
    assert.ok(await page.locator('#page-size').isVisible());
    await page.locator('#page-size').selectOption('6');
    await clickView(page,'plan');
    await page.locator('[data-action="route-mode"][data-key="checklist"]').tap();
    assert.equal(await page.locator('.lane .quest').count(),6);
    await page.locator('[data-action="route-mode"][data-key="journey"]').tap();
    const totalSteps=await page.evaluate(()=>makeJourney(db.quests.filter(q=>status(q)==='working')).steps.length);
    assert.ok(totalSteps>6);
    assert.equal(await page.locator('.journey-step').count(),6);
    await page.locator('.journey-panel [data-action="page-next"]').first().tap();
    assert.equal(await page.locator('.journey-step-marker').first().textContent(),'7');
    const expected=await page.evaluate(()=>makeJourney(db.quests.filter(q=>status(q)==='working')).steps.flatMap(s=>s.maps).map(m=>'/navi '+m).join('\n'));
    await page.locator('[data-action="copy-route"]').tap();
    assert.equal(await page.evaluate(()=>window.__qaCopied),expected,'copy includes every itinerary page');
    await clickView(page,'catalog');await waitForList(page);
    assert.ok(await page.locator('.board-toggle').count());
    await noOverflow(page,'minimal navigation');
    assert.deepEqual(pageErrors,[]);assert.deepEqual(blockedRequests,[]);
    console.log('OK: paginação sem perda de missões, lote integral, abas da rota, perfil e ajustes recolhidos.');
  }finally{await ctx.close();}
}
async function testBoardSorting(browser) {
  const {ctx,page,pageErrors,blockedRequests}=await createContext(browser,{width:320,height:568},true);
  try{
    const board=b=>page.locator('[data-action="board-toggle"][data-key="'+b+'"]');
    const panel=b=>board(b).locator('..');
    const select=b=>panel(b).locator('[data-action="board-sort"]');
    const ids=b=>panel(b).locator('[data-quest]').evaluateAll(es=>es.map(e=>e.dataset.quest));
    const a='100–110',b='1–39';
    await page.locator('.display-options summary').tap();
    await page.locator('#board-limit').selectOption('2');
    await page.locator('#page-size').selectOption('6');
    await page.locator('.display-options summary').tap();
    await board(a).tap();
    assert.equal(await select(a).inputValue(),'general');
    const initial=await ids(a);
    await panel(a).locator('[data-action="page-next"]').first().tap();
    await select(a).selectOption('xp');
    const xp=await ids(a);
    const expected=data.quests.filter(q=>q.board===a&&q.level<=100).sort((x,y)=>(y.xpBase??-1)-(x.xpBase??-1)||x.name.localeCompare(y.name,'pt-BR',{sensitivity:'base'})||x.id.localeCompare(y.id)).map(q=>q.id);
    assert.deepEqual(xp,expected.slice(0,6),'sort all rows before first page');
    await panel(a).locator('[data-action="page-next"]').first().tap();
    assert.deepEqual(await ids(a),expected.slice(6,12));
    await board(b).tap();
    await select(b).selectOption('az');
    assert.equal(await select(a).inputValue(),'xp');
    assert.deepEqual(await ids(a),expected.slice(6,12),'other board page and order unchanged');
    const names=await panel(b).locator('.quest-preview>strong').allTextContents();
    assert.deepEqual(names,names.slice().sort((x,y)=>x.localeCompare(y,'pt-BR',{sensitivity:'base'})));
    await select(a).selectOption('job');
    assert.match(await panel(a).locator('.quest-preview-xp').first().textContent(),/XP classe/);
    await noOverflow(page,'independent order at 320px');
    await select(a).selectOption('xp');
    await select(a).scrollIntoViewIfNeeded();
    await screenshot(page,'mobile-ordenacao-placa');
    await page.reload();await waitForList(page);
    if(await board(a).getAttribute('aria-expanded')!=='true')await board(a).tap();
    if(await board(b).getAttribute('aria-expanded')!=='true')await board(b).tap();
    assert.equal(await select(a).inputValue(),'xp');
    assert.equal(await select(b).inputValue(),'az');
    await select(a).selectOption('general');
    assert.deepEqual(await ids(a),initial,'return to global order');
    assert.equal(await select(b).inputValue(),'az');
    assert.deepEqual(pageErrors,[]);assert.deepEqual(blockedRequests,[]);
    console.log('OK: ordens independentes por XP base/classe e nome, paginação, persistência e retorno à ordem geral, largura 320px.');
  }finally{await ctx.close();}
}
async function testAssistantTools(browser) {
  const {ctx,page,pageErrors,blockedRequests}=await createContext(browser,{width:360,height:800},true);
  try {
    page.removeAllListeners('dialog');
    page.on('dialog',d=>d.type()==='prompt'?d.accept('Modelo QA'):d.accept());
    const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('eden.state.v1')));
    const id='100-110-100-mutacao-vulcanica';
    // A typo yields the exploratory mission and a clear approximate-match notice.
    await page.locator('#search').fill('magmarimg');
    assert.ok(await page.locator('.approx-note').isVisible());
    const q=page.locator('[data-quest="'+id+'"]');
    await q.waitFor();
    await q.locator('.quest-toggle').click();
    await q.locator('[data-action="favorite"]').click();
    assert.ok((await saved()).prefs.favorites.includes(id));
    await page.locator('.catalog-tools > summary').click();
    await page.locator('[data-action="toggle-favorites"]').click();
    assert.equal(await page.locator('[data-quest]').count(),1);
    await page.locator('.saved-disclosure > summary').click();
    await page.locator('[data-action="preset-save"]').click();
    assert.equal((await saved()).prefs.presets[0].name,'Modelo QA');
    await page.locator('[data-action="toggle-selection"]').click();
    await q.locator('[data-action="pick-mission"]').check();
    await page.locator('[data-action="batch-selected-accept"]').click();
    assert.ok((await saved()).profiles.default.progress[id].selected);
    await clickView(page,'plan');
    await page.locator('.route-library > summary').click();
    await page.locator('[data-action="route-save"]').click();
    assert.deepEqual((await saved()).prefs.savedRoutes[0].ids,[id]);
    await page.locator('[data-action="route-duplicate"]').click();
    assert.equal((await saved()).prefs.savedRoutes.length,2);
    await page.locator('.route-library > summary').click();
    await page.locator('[data-action="route-mode"][data-key="guided"]').click();
    assert.ok(await page.locator('.guide-location').isVisible());
    assert.match(await page.locator('.guide-target-head').first().textContent(),/Magmaring/);
    await noOverflow(page,'guided expedição');
    await page.locator('#toast').waitFor({state:'hidden'});
    await screenshot(page,'mobile-guia');
    await page.locator('.guide-objectives [data-action="objective"]').click();
    assert.equal(await page.locator('.guide-target').count(),0);
    assert.deepEqual((await saved()).profiles.default.progress[id].checks,[0]);
    await page.locator('[data-action="guide-ready"]').click();
    await page.locator('[data-action="toggle-selection"]').click();
    await page.locator('[data-action="pick-mission"]').check();
    await page.locator('[data-action="batch-selected-remove"]').click();
    assert.equal((await saved()).profiles.default.progress[id],undefined);
    await page.locator('[data-action="undo-removal"]').click();
    assert.deepEqual((await saved()).profiles.default.progress[id].checks,[0]);
    // Clear route + session undo + templates without overwriting existing progress.
    await page.locator('.route-library > summary').click();
    await page.locator('[data-action="route-apply"]').first().click();
    assert.deepEqual((await saved()).profiles.default.progress[id].checks,[0]);
    await page.locator('.route-library > summary').click();
    await page.locator('[data-action="clear-route"]').click();
    await page.locator('[data-action="confirm-clear-route"]').click();
    assert.equal(Object.keys((await saved()).profiles.default.progress).length,0);
    await page.locator('[data-action="undo-removal"]').click();
    assert.deepEqual((await saved()).profiles.default.progress[id].checks,[0]);
    // Record a confirmed map and filter rank on it.
    await clickView(page,'access');
    await page.locator('.map-manager > summary').click();
    await page.locator('#access-map-query').fill('pay_fild08');
    await page.locator('[data-action="access-toggle"][data-value="pay_fild08"]').click();
    assert.deepEqual((await saved()).profiles.default.unlocked,['pay_fild08']);
    await clickView(page,'catalog');
    if(!await page.locator('.catalog-tools').evaluate(d=>d.open))await page.locator('.catalog-tools > summary').click();
    if(!await page.locator('.saved-disclosure').evaluate(d=>d.open))await page.locator('.saved-disclosure > summary').click();
    await page.locator('[data-action="preset-apply"]').first().click();
    assert.equal(await page.locator('#search').inputValue(),'magmarimg');
    assert.ok((await saved()).prefs.favoritesOnly);
    if(!await page.locator('.catalog-tools').evaluate(d=>d.open))await page.locator('.catalog-tools > summary').click();
    await page.locator('[data-view="optimizer"]').click();
    await page.locator('.optimizer-config > summary').click();
    await page.locator('#opt-confirmed').check();
    await page.locator('#opt-order').selectOption('combine');
    assert.equal(await page.locator('.optimizer-card').count(),2);
    assert.match(await page.locator('.combination-note').first().textContent(),/1 outras elegíveis/);
    assert.match(await page.locator('.opt-reward').first().textContent(),/XP\/abate/);
    await noOverflow(page,'optimizer');
    await page.locator('#toast').waitFor({state:'hidden'});
    await screenshot(page,'mobile-planejar-xp');
    await page.locator('.optimizer-card [data-action="optimizer-add"]').first().click();
    assert.equal(Object.keys((await saved()).profiles.default.progress).length,2);
    // Theme/density and list mode persist across reload.
    await clickView(page,'settings');
    await page.locator('[data-settings="interface"] > summary').click();
    await page.locator('#theme').selectOption('light');
    await page.locator('#density').selectOption('compact');
    await page.locator('#list-mode').selectOption('list');
    await clickView(page,'catalog');
    assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
    assert.equal(await page.locator('html').getAttribute('data-density'),'compact');
    assert.ok(await page.locator('.flat-catalog').isVisible());
    await noOverflow(page,'light theme and flat list');
    await page.locator('#toast').waitFor({state:'hidden'});
    await screenshot(page,'mobile-tema-claro');
    await page.reload();await page.waitForSelector('.flat-catalog');
    assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
    assert.equal((await saved()).prefs.savedRoutes.length,2);
    assert.deepEqual((await saved()).profiles.default.unlocked,['pay_fild08']);
    assert.deepEqual(pageErrors,[]);assert.deepEqual(blockedRequests,[]);
    console.log('OK: busca aproximada, favoritos, filtro salvo, seleção, rotas, guia, desfazer, acesso, ranking, tema e lista, persistência.');
  }finally{await ctx.close();}
}

async function testMigration(browser) {
  const {ctx,page,pageErrors}=await createContext(browser,{width:1280,height:900});
  try {
    const modified=JSON.parse(JSON.stringify(data)), current=modified.quests.find(q=>q.id===QUEST);
    delete current.legacyObjectives;
    await page.route('**/quests.json',route=>route.fulfill({status:200,contentType:'application/json; charset=utf-8',body:JSON.stringify(modified)}));
    // Seed the persisted structure written by the old 1.0.x web release, which
    // stores only positional marks. For unchanged quests preserve valid marks.
    const seed=()=>page.evaluate(id=>{
      const progress={selected:true,checks:[0],delivered:false};
      const previous={active:'default',profiles:{default:{name:'Perfil legado',level:100,progress:{[id]:progress}},history:{name:'Entregue',level:100,progress:{[id]:{...progress,delivered:true}}}},prefs:{board:'100–110',exact:'',eligible:false,sort:'region',query:'',status:'all',access:'all'}};
      localStorage.setItem('eden.state.v1',JSON.stringify(previous));
    },QUEST);
    const readProgress=(profile='default')=>page.evaluate(({id,profile})=>JSON.parse(localStorage.getItem('eden.state.v1')).profiles[profile].progress[id],{id:QUEST,profile});
    await seed(); await page.reload(); await waitForList(page);
    const initial=await readProgress();
    assert.deepEqual(initial.checks,[0]);
    assert.equal(initial.objectiveKeys.length,quest.objectives.length);
    [current.objectives[0],current.objectives[1]]=[current.objectives[1],current.objectives[0]];
    await page.reload(); await waitForList(page);
    const reordered=await readProgress();
    assert.deepEqual(reordered.checks,[1]);
    // Changed objective count needs reconfirmation rather than carrying over a mark.
    current.objectives[1].count=(current.objectives[1].count||0)+1;
    await page.reload(); await waitForList(page);
    assert.deepEqual((await readProgress()).checks,[]);
    // The first upgrade from 1.0.x also needs to detect altered objectives.
    current.legacyObjectives=JSON.parse(JSON.stringify(current.objectives));
    current.legacyObjectives[0].count=(current.objectives[0].count||0)+1;
    await seed(); await page.reload(); await waitForList(page);
    assert.deepEqual((await readProgress()).checks,[]);
    assert.equal((await readProgress()).selected,true);
    assert.equal((await readProgress('history')).delivered,true);
    assert.deepEqual(pageErrors,[]);
    console.log('OK: migração do progresso legado, remapeamento de objetivos reordenados, revisão de quantidades modificadas e histórico entregue.');
  } finally { await ctx.close(); }
}
async function testAccessSearch(browser) {
  const {ctx,page,pageErrors,blockedRequests}=await createContext(browser,{width:360,height:800},true);
  try{
    await clickView(page,'access');
    assert.equal(await page.locator('.access-card[open]').count(),0);
    const initial=await page.locator('.access-card').count();assert.ok(initial>1);
    await page.locator('#access-search').fill('prt_prison');
    const matches=page.locator('.access-card');
    assert.ok(await matches.count()>0&&await matches.count()<initial);
    await matches.first().locator(':scope > summary').tap();
    await matches.first().locator('[data-action="copy"][data-value="/navi prt_prison"]').first().waitFor();
    await page.locator('#access-search').fill('no-map-test-nonexistent');
    assert.ok(await page.getByRole('heading',{name:'Nenhum acesso encontrado'}).isVisible());
    await page.locator('.access-search [data-action="clear-access-search"]').tap();
    assert.equal(await page.locator('.access-card').count(),initial);
    await page.locator('.access-card').nth(0).locator(':scope > summary').tap();
    await page.locator('.access-card').nth(1).locator(':scope > summary').tap();
    await page.waitForFunction(()=>document.querySelectorAll('.access-card[open]').length===1);
    await noOverflow(page,'access search and single disclosure');
    await screenshot(page,'mobile-acessos-busca');
    assert.deepEqual(pageErrors,[]);assert.deepEqual(blockedRequests,[]);
    console.log('OK: busca de requisitos por mapa e acessos recolhíveis.');
  }finally{await ctx.close();}
}
async function testMapSynergy(browser){
  const {ctx,page,pageErrors,blockedRequests}=await createContext(browser,{width:360,height:800},true);
  try{
    await setMobileLevel(page,100);
    await page.locator('#search').fill('Yeti');
    const q=page.locator('[data-quest="100-110-100-monstro-das-neves"]');
    await q.waitFor();
    await q.locator('[data-action="mission-toggle"]').tap();
    const panel=q.locator('.related-hunts');
    assert.equal(await panel.isVisible(),true);
    assert.equal(await panel.locator('[data-opportunity-map=ice_dun02]').isVisible(),true);
    const heart=panel.locator('[data-related-quest="100-110-100-minhas-bebidas-geladas"]');
    const titan=panel.locator('[data-related-quest="100-110-100-cristais-sao-duros"]');
    assert.match(await heart.textContent(),/Drop confirmado: Yeti → Coração Glacial/);
    assert.match(await titan.textContent(),/Mesmo mapa:.*ice_dun02/);
    const delivery=panel.locator('[data-related-quest="entrega-coracao-glacial"]');
    assert.match(await delivery.textContent(),/Entrega separada/);
    const selected=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('eden.state.v1')).profiles.default.progress);
    assert.ok(!(await selected())['100-110-100-minhas-bebidas-geladas']?.selected);
    await heart.locator('[data-action="related-accept"]').tap();
    assert.equal((await selected())['100-110-100-minhas-bebidas-geladas'].selected,true);
    assert.equal(await heart.locator('[data-action="related-progress"]').isVisible(),true);
    assert.ok(!(await selected())['100-110-100-cristais-sao-duros']?.selected);
    await noOverflow(page,'related missions mobile');
    await screenshot(page,'mobile-aproveitamento-mapa');
    assert.deepEqual(pageErrors,[]);assert.deepEqual(blockedRequests,[]);
    console.log('OK: aproveitamento do mapa, drop, Titã, entrega separada e inclusão voluntária no celular.');
  }finally{await ctx.close();}
}
async function testComplementaryHunts(browser){
  const {ctx,page,pageErrors,blockedRequests}=await createContext(browser,{width:360,height:800},true);
  try{
    const q=page.locator('[data-quest="100-110-100-mutacao-vulcanica"]');
    const h=page.locator('[data-quest="sjm-ve-fild03"]');
    await page.locator('#search').fill('magmaring');
    await q.waitFor();
    assert.match(await q.locator('.hunt-indicator').textContent(),/1 caçada extra/);
    await q.locator('[data-action="mission-toggle"]').tap();
    const panel=q.locator('.related-hunts');
    assert.equal(await panel.isVisible(),true);
    await panel.locator('[data-action="copy"][data-value="/navi ve_fild03 348/230"]').tap();
    assert.equal(await page.evaluate(()=>window.__qaCopied),'/navi ve_fild03 348/230');
    await panel.locator('[data-action="related-accept"][data-id="sjm-ve-fild03"]').tap();
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('eden.state.v1')).profiles.default.progress['sjm-ve-fild03'].selected),true);
    await q.locator('[data-action="advance"]').tap();
    await noOverflow(page,'related hunts mobile');
    await screenshot(page,'mobile-cacadas-associadas');
    await clickView(page,'plan');
    await page.locator('[data-action="route-mode"][data-key="guided"]').tap();
    assert.match(await page.locator('.guided-panel').textContent(),/Caçada SJM junto/);
    await page.locator('[data-action="route-mode"][data-key="checklist"]').tap();
    await h.locator('[data-action="mission-toggle"]').tap();
    await h.locator('[data-action="advance"]').tap();
    await h.locator('[data-action="advance"]').tap();
    await h.locator('[data-action="advance"]').tap();
    const progress=await page.evaluate(()=>JSON.parse(localStorage.getItem('eden.state.v1')).profiles.default.progress);
    assert.equal(progress['sjm-ve-fild03'].delivered,false);
    assert.deepEqual(progress['sjm-ve-fild03'].checks,[]);
    assert.equal(progress['100-110-100-mutacao-vulcanica'].selected,true);
    await clickView(page,'catalog');
    await page.locator('#search').fill('');
    const adv=page.locator('.filter-advanced');if(!await adv.evaluate(e=>e.open))await adv.locator(':scope > summary').tap();
    const facet=adv.locator('[data-facet="mapHunts"]');await facet.locator('summary').tap();
    await facet.locator('input[value="eligible"]').check();
    assert.ok(await page.locator('.active-filter-chip').filter({hasText:'Com caçadas extras no meu nível'}).count());
    await noOverflow(page,'related hunts filter');
    assert.deepEqual(pageErrors,[]);assert.deepEqual(blockedRequests,[]);
    console.log('OK: caçada extra no dropdown do Éden, NPC copiável, inclusão na rota, guia combinado, novo ciclo e filtro no celular.');
  }finally{await ctx.close();}
}
async function testMultiBoardRoute(browser){
  const {ctx,page,pageErrors,blockedRequests}=await createContext(browser,{width:360,height:800},true);
  try{
    await setMobileLevel(page,131);
    const picker=page.locator('.board-selector [data-facet="boards"]');
    await picker.locator('summary').tap();
    await picker.locator('input[value="120–140"]').check();
    await picker.locator('input[value="130+"]').check();
    const expected=data.quests.filter(q=>['120–140','130+'].includes(q.board)&&q.level<=131);
    assert.equal(expected.length,42);
    assert.match(await page.locator('#accept-selected-boards').textContent(),/42/);
    assert.equal(await page.locator('.board-toggle').count(),2);
    await noOverflow(page,'multi-board scope');
    await screenshot(page,'mobile-selecao-multipla');
    // The bulk action must not be restricted to rendered or open accordions.
    await page.locator('#accept-selected-boards').tap();
    const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('eden.state.v1')));
    const progress=(await state()).profiles.default.progress;
    assert.deepEqual(Object.keys(progress).sort(),expected.map(q=>q.id).sort());
    assert.equal(await page.locator('#accept-selected-boards').isDisabled(),true);
    await clickView(page,'plan');
    const selector=page.locator('#journey-mode');
    const byId=new Map(data.quests.map(q=>[q.id,q]));
    await selector.selectOption('xpQuest');
    const lane=page.locator('#route-lane-working');
    const rewards=await lane.locator('[data-quest]').evaluateAll(es=>es.map(e=>e.dataset.quest));
    const amounts=rewards.map(id=>byId.get(id).xpBase);
    assert.deepEqual(amounts,amounts.slice().sort((a,b)=>b-a));
    const firstId=await lane.locator('[data-quest]').first().getAttribute('data-quest');
    const first=page.locator('[data-quest="'+firstId+'"]');
    await first.locator('[data-action="mission-toggle"]').tap();
    await first.locator('[data-action="objective"]').first().click();
    assert.ok((await state()).profiles.default.progress[firstId].checks.includes(0));
    const after=(await state()).profiles.default.progress;
    await selector.selectOption('board');
    assert.match(await lane.locator('.route-board-heading').first().textContent(),/120–140/);
    await noOverflow(page,'ordered checklist');
    await screenshot(page,'mobile-rota-por-placa');
    await page.locator('[data-action="route-mode"][data-key="journey"]').tap();
    await selector.selectOption('xpQuest');
    assert.match(await page.locator('.journey-step').first().locator('.step-preview strong').textContent(), /.+/);
    await selector.selectOption('proximity');
    const config=page.locator('.journey-config');
    if(!await config.evaluate(e=>e.open))await config.locator('summary').tap();
    const start=expected.find(q=>q.maps.length===1&&q.mapEvidence==='source').maps[0];
    await page.locator('#journey-start').selectOption(start);
    assert.match(await page.locator('.route-movement').textContent(),/conexões conhecidas/);
    await noOverflow(page,'route optimized mobile');
    await screenshot(page,'mobile-roteiro-otimizado');
    assert.deepEqual((await state()).profiles.default.progress,after);
    await page.reload();await waitForList(page);await clickView(page,'plan');
    assert.equal(await page.locator('#journey-mode').inputValue(),'proximity');
    assert.equal(await page.locator('#journey-start').inputValue(),start);
    assert.deepEqual((await state()).profiles.default.progress,after);
    assert.deepEqual(pageErrors,[]);assert.deepEqual(blockedRequests,[]);
    console.log('OK: 2 placas, nível 131, 42 missões em lote, XP individual, por placa, deslocamento, preservação de objetivos e persistência.');
  }finally{await ctx.close();}
}
async function testLiveRouteSearch(browser){
  const {ctx,page,pageErrors,blockedRequests}=await createContext(browser,{width:360,height:800},true);
  try{
    const mage='120-140-130-cobaia-mago', thief='120-140-130-cobaia-gatuna', magma='100-110-100-mutacao-vulcanica';
    await setMobileLevel(page,131);
    await page.evaluate(({mage,thief,magma})=>{
      const st=JSON.parse(localStorage.getItem('eden.state.v1'));
      st.profiles.default.progress={
        [mage]:{selected:true,checks:[0],delivered:true},
        [thief]:{selected:true,checks:[],delivered:false},
        [magma]:{selected:true,checks:[],delivered:false}
      };
      st.prefs.query='magmaring';localStorage.setItem('eden.state.v1',JSON.stringify(st));
    },{mage,thief,magma});
    await page.reload();await waitForList(page);await page.locator('#search').fill('magmaring');await clickView(page,'plan');
    const search=page.locator('#route-search');
    const progress=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('eden.state.v1')).profiles.default.progress);
    const before=await progress();
    await search.tap();await search.evaluate(el=>window.__routeInput=el);
    await search.pressSequentially('laur');
    assert.equal(await page.evaluate(()=>window.__routeInput===document.activeElement),true,'search field remains mounted and focused while typing');
    assert.equal(await page.locator('#route-search-count').textContent(),'1 de 3 missões na rota');
    assert.equal(await page.locator('#route-results [data-quest]').count(),1);
    assert.equal(await page.locator('#route-results [data-quest]').getAttribute('data-quest'),mage);
    assert.equal(await page.locator('#route-lane-delivered [data-quest]').count(),1);
    await search.fill('BioLab 2');assert.equal(await page.locator('#route-results [data-quest]').count(),2);
    await search.fill('lhz_dun02');assert.equal(await page.locator('#route-results [data-quest]').count(),2);
    await search.fill('cobaia arqueiro');
    assert.equal(await page.locator('#route-results [data-quest]').count(),0,'unaccepted catalog quests never appear');
    assert.match(await page.locator('.route-search-empty').textContent(),/Nenhuma missão da rota encontrada/);
    assert.deepEqual(await progress(),before);
    await search.fill('wickebine');assert.equal(await page.locator('#route-results [data-quest]').count(),1);
    await page.locator('[data-action="route-mode"][data-key="journey"]').tap();
    assert.equal(await search.inputValue(),'wickebine');
    assert.equal(await page.locator('.journey-quests [data-action="journey-open"]').count(),1);
    await page.locator('[data-action="copy-route"]').tap();
    assert.equal(await page.evaluate(()=>window.__qaCopied),'/navi lhz_dun02');
    await page.locator('[data-action="route-mode"][data-key="guided"]').tap();
    assert.equal(await page.locator('.guide-objectives [data-id="'+thief+'"]').count(),1);
    assert.equal(await page.locator('.guide-objectives [data-id="'+magma+'"]').count(),0);
    await page.locator('[data-action="route-mode"][data-key="checklist"]').tap();
    await search.fill('mutação mag');
    const target=page.locator('[data-quest="'+magma+'"]');
    await target.locator('[data-action="mission-toggle"]').tap();
    await target.locator('[data-action="objective"]').first().click();
    assert.equal(await search.inputValue(),'mutação mag');
    assert.ok((await progress())[magma].checks.includes(0));
    assert.deepEqual((await progress())[mage],before[mage]);
    await search.fill('ve_fild03');assert.equal(await page.locator('#route-results [data-quest]').count(),1);
    await noOverflow(page,'live route search mobile');
    await screenshot(page,'mobile-busca-rota');
    await page.locator('.route-search-panel [data-action="clear-route-search"]').tap();
    assert.equal(await search.inputValue(),'');
    assert.equal(await page.locator('#route-results [data-quest]').count(),3);
    await clickView(page,'catalog');assert.equal(await page.locator('#search').inputValue(),'magmaring');
    assert.deepEqual(pageErrors,[]);assert.deepEqual(blockedRequests,[]);
    console.log('OK: busca por caracteres, monstro, missão e mapa, nomes sem acento, estados, guia/expedição, cópia filtrada e progresso preservado.');
  }finally{await ctx.close();}
}
async function testAccessVisuals(browser) {
  const {ctx,page,pageErrors,blockedRequests}=await createContext(browser,{width:360,height:800},true);
  try {
    await clickView(page,'access');
    assert.equal(await page.locator('.access-card img').count(),0);
    const accessByNpc=async npc=>{
      const key=await page.evaluate(n=>accessEntries().find(([k,a])=>a.navi&&db.npcReferences?.[a.navi.trim().replace(/^(\S+)\s+(\d+)\s+(\d+)$/,'$1 $2/$3')]?.name===n)?.[0],npc);
      assert.ok(key,'Missing access for '+npc);
      return page.locator('.access-card[data-access-key='+JSON.stringify(key)+']');
    };
    for(const [title,npc] of [['Mistério na Sauna','Esfriga'],['Legado do Sábio','Lukie'],['Ritual de Coroação','Camareiro Belle'],['Caminho da Oração','Autômata Elly'],['Segredo no Armazém','Sibila']]){
      await page.locator('#access-search').fill(title);
      const entry=await accessByNpc(npc);
      await entry.locator(':scope > summary').tap();
      const img=entry.locator('.access-point > .npc-reference img[alt="'+npc+'"]');
      await img.scrollIntoViewIfNeeded();
      await page.waitForFunction(n=>[...document.querySelectorAll('.access-point img')].some(i=>i.alt===n&&i.complete&&i.naturalWidth>0),npc);
      assert.ok(await img.isVisible(),npc);
      assert.equal(await entry.locator('.access-point > .map-line [data-action="copy"]').count(),1);
      await noOverflow(page,'access portrait '+npc);
      if(title==='Segredo no Armazém'){
        const chain=entry.locator('.access-chain');
        await chain.locator(':scope > summary').tap();
        const keys=chain.locator('img[alt="Chave de Emergência"]');
        await keys.first().waitFor();
        assert.equal(await keys.count(),3);
        for(const key of await keys.all()){
          await key.scrollIntoViewIfNeeded();
          assert.ok(await key.isVisible());
          await key.evaluate(i=>i.decode());
          assert.ok(await key.evaluate(i=>i.naturalWidth>0));
        }
        await noOverflow(page,'access warehouse keys');
      }
    }
    await page.locator('#access-search').fill('Consultar a Rekenber');
    const prerequisite=await accessByNpc("Lukie");
    await prerequisite.locator(':scope > summary').tap();
    await prerequisite.locator('.access-prerequisites > summary').tap();
    await prerequisite.locator('.access-prerequisite').first().waitFor();
    const illusion=prerequisite.locator('.access-prerequisite').filter({hasText:'17.1 · Ilusión'});
    await illusion.locator(':scope > summary').tap();
    await illusion.locator('[data-access-part=phase]').first().waitFor();
    const rekenber=illusion.locator(':scope > [data-access-body] > .map-section').filter({hasText:'Crise na Rekenber'});
    await rekenber.locator(':scope > summary').tap();
    const secretary=rekenber.locator('img[alt="Secretário"]');
    await secretary.scrollIntoViewIfNeeded();
    await secretary.evaluate(i=>i.decode());
    assert.ok(await secretary.isVisible() && await secretary.evaluate(i=>i.naturalWidth>0));
    await noOverflow(page,'access prerequisite campaign');
    await prerequisite.locator(':scope > summary').tap();
    await page.waitForFunction(()=>!document.querySelector('.access-card [data-loaded]'));
    assert.equal(await page.locator('.access-card img').count(),0);
    await page.locator('#access-search').fill('Gusli');
    const whale=page.locator('.access-card').filter({hasText:'Encontrando a Ilha-Baleia'});
    await whale.locator(':scope > summary').tap();
    await whale.locator('.access-chain > summary').tap();
    const minister=whale.locator('img[alt="Primeiro Ministro Dimitri"]');
    await minister.scrollIntoViewIfNeeded();
    assert.ok(await minister.isVisible());
    await minister.evaluate(i=>i.decode());
    assert.ok(await minister.evaluate(i=>i.naturalWidth>0));
    const mobs=whale.locator('.access-entities img');
    assert.equal(await mobs.count(),14);
    for(const mob of await mobs.all()){
      await mob.scrollIntoViewIfNeeded();await mob.evaluate(i=>i.decode());assert.ok(await mob.evaluate(i=>i.naturalWidth>0));
    }
    await noOverflow(page,'access whale visuals');
    assert.deepEqual(pageErrors,[]);assert.deepEqual(blockedRequests,[]);
    console.log('OK: retratos e monstros de acesso carregados offline em mobile.');
  }finally{await ctx.close();}
}
async function testApplicationKey(browser) {
  const {ctx,page,pageErrors,blockedRequests}=await createContext(browser,{width:360,height:800},true);
  try {
    // Simulated APK-base 3; no private key or network traffic is used.
    await page.evaluate(()=>{
      let loaded=false;
      Object.assign(window.EdenHost,{
        hasVisualKey:()=>loaded,
        createVisualKey(){},
        importVisualKey(){loaded=true;window.edenVisualKeyChanged('Chave privada importada.');},
        decryptVisualBundle:()=>JSON.stringify({status:loaded?'empty':'locked'})
      });
    });
    await clickView(page,'settings');
    const key=page.locator('.application-key');
    assert.ok(await key.isVisible());
    const action=key.locator('[data-action="visual-key-import"]');
    assert.equal(await action.textContent(),'Carregar chave');
    assert.equal(await page.locator('[data-settings="visuals"] [data-action="visual-key-import"]').count(),0);
    assert.equal(await key.locator('details').evaluate(e=>e.open),false);
    await noOverflow(page,'chave global antes da importação');
    await screenshot(page,'mobile-chave-global');
    await action.tap();
    await page.waitForFunction(()=>window.__qaSyncCalls===1);
    await page.waitForFunction(()=>document.querySelector('#application-key-status').textContent.includes('Chave instalada'));
    await page.waitForFunction(()=>!document.querySelector('#sync').disabled);
    assert.equal(await action.textContent(),'Carregar chave novamente');
    assert.equal(await page.evaluate(()=>window.__qaSyncCalls),1);
    await page.evaluate(()=>window.edenVisualKeyChanged('Chave pública copiada. Somente ela pode ser compartilhada.'));
    assert.equal(await page.evaluate(()=>window.__qaSyncCalls),1);
    await noOverflow(page,'chave global instalada');
    await screenshot(page,'mobile-chave-instalada');
    assert.deepEqual(pageErrors,[]);assert.deepEqual(blockedRequests,[]);
    console.log('OK: chave global visível em mobile, importação dispara sync, controles avançados recolhidos.');
  }finally{await ctx.close();}
}
async function testSheetNavigation(browser, viewport, mobile=false) {
  const {ctx,page,pageErrors,blockedRequests}=await createContext(browser,viewport,mobile,"sheets");
  try{
    await setMobileLevelIfNeeded();
    await page.locator('#search').fill('Yeti');
    const id='100-110-100-monstro-das-neves', related='100-110-100-minhas-bebidas-geladas';
    const trigger=page.locator('[data-quest="'+id+'"] [data-action="mission-toggle"]');
    await trigger.waitFor();await trigger.click();
    const modal=page.locator('#mission-sheet'), body=modal.locator('#sheet-body');
    await modal.waitFor({state:'visible'});
    assert.equal(await modal.getAttribute('data-depth'),'1');
    assert.equal(await modal.locator('[data-sheet-quest="'+id+'"]').count(),1);
    assert.equal(await modal.locator('[data-opportunity-map="ice_dun02"]').isVisible(),true);
    assert.match(await modal.locator('#sheet-title').textContent(),/Monstro das Neves/);
    const combat=modal.locator('.combat-panel .combat-card').first();
    assert.match(await combat.locator('summary').textContent(),/Melhor dano: Vento · 175%/);
    assert.match(await combat.locator('summary').textContent(),/Imune: Água/);
    await combat.locator('summary').click();
    assert.equal(await combat.locator('.combat-cell').count(),10);
    assert.match(await combat.locator('.combat-content').textContent(),/HP/);
    await noOverflow(page,'ficha de combate');
    await combat.locator('summary').click();

    await body.locator('[data-related-quest="'+related+'"] [data-action="sheet-mission"]').click();
    await page.waitForFunction(()=>sheetStack.length===2);
    assert.equal(await modal.locator('[data-sheet-quest="'+related+'"]').count(),1);
    assert.match(await modal.locator('#sheet-trail').textContent(),/Monstro das Neves.*Minhas Bebidas Geladas/);
    await modal.locator('[data-action="advance"]').click();
    assert.equal(await page.evaluate(id=>profile().progress[id].selected,related),true);
    await modal.locator('[data-action="sheet-details"]').click();
    await page.waitForFunction(()=>sheetStack.length===3);
    assert.match(await modal.locator('#sheet-title').textContent(),/Acesso e detalhes/);
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>sheetStack.length===2&&!sheetHistoryPending);
    await modal.locator('[data-action="sheet-ancestor"][data-depth="1"]').click();
    await page.waitForFunction(()=>sheetStack.length===1&&!sheetHistoryPending);
    assert.equal(await modal.locator('[data-sheet-quest="'+id+'"]').count(),1);
    await modal.locator('[data-action="sheet-map"][data-map="ice_dun02"]').first().click();
    await page.waitForFunction(()=>sheetStack.length===2);
    assert.match(await modal.locator('#sheet-title').textContent(),/Caverna de Gelo/);
    assert.ok(await modal.locator('[data-action="sheet-mission"][data-id="'+related+'"]').count());
    await screenshot(page,mobile?'mobile-janelas-mapa':'desktop-janelas-mapa');
    await noOverflow(page,'janela sobreposta');
    await modal.locator('[data-action="sheet-close"]').click();
    await modal.waitFor({state:'hidden'});
    await page.waitForFunction(()=>!sheetHistoryPending);
    assert.equal(await page.locator('#search').inputValue(),'Yeti');
    assert.equal(await page.evaluate(id=>profile().progress[id].selected,related),true);
    assert.deepEqual(pageErrors,[]);assert.deepEqual(blockedRequests,[]);
    assert.equal(await page.evaluate(()=>getPrefs().missionPresentation),'sheets');
    console.log('OK: janelas de missão, mapa e detalhes, histórico, fechar tudo, filtro e progresso preservados.');
  }finally{await ctx.close();}
  async function setMobileLevelIfNeeded(){if(mobile)await setMobileLevel(page,100);}
}

(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--enable-unsafe-swiftshader']});
  try {
    if(process.env.QUALITY_SHEETS_ONLY){await testSheetNavigation(browser,{width:360,height:800},true);await testSheetNavigation(browser,{width:1280,height:900});return;}
    if(process.env.QUALITY_ACCESS_ONLY){await testAccessVisuals(browser);return;}
    await testAccessVisuals(browser);
    await testSheetNavigation(browser,{width:393,height:873},true);
    await testSheetNavigation(browser,{width:1280,height:900});
    if(process.env.QUALITY_RELATED_ONLY){await testMapSynergy(browser);await testComplementaryHunts(browser);return;}
    await testMapSynergy(browser);
    await testApplicationKey(browser);
    await testLiveRouteSearch(browser);
    await testMultiBoardRoute(browser);
    await testComplementaryHunts(browser);
    await testAssistantTools(browser);
    await testFlow(browser,{width:1440,height:900},'desktop');
    await testFlow(browser,{width:393,height:873},'mobile',true);
    await testFlow(browser,{width:360,height:800},'mobile-estreito',true);
    await testLevel50Board(browser);
    await testFutureSearch(browser);
    await testClearRoute(browser);
    await testDisclosure(browser);
    await testMinimalNavigation(browser);
    await testBoardSorting(browser);
    await testMigration(browser);
    await testAccessSearch(browser);
  } finally { await browser.close(); }
  console.log(`Capturas: ${out}`);
})().catch(error=>{console.error(error);process.exitCode=1;});
