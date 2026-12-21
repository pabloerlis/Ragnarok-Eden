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
async function waitForHall(page) {
  await page.waitForSelector('.hall-shell');
}
async function openHallBoard(page, board='100–110') {
  await page.locator('.hall-grid [data-board="'+board+'"]').click();
  await page.waitForSelector('[data-quest]');
}
async function waitForCatalog(page) {
  await page.waitForFunction(() => Boolean(document.querySelector('[data-quest]')));
}
async function screenshot(page, name) { await page.screenshot({path:path.join(out, `${name}.png`),animations:'disabled'}); }
async function clickView(page, view) { await visible(page, `[data-view="${view}"]`).click(); }
async function noOverflow(page, stage) {
  const sizes = await page.evaluate(() => ({scroll:document.documentElement.scrollWidth, viewport:document.documentElement.clientWidth}));
  assert.ok(sizes.scroll<=sizes.viewport+1, `${stage}: horizontal viewport overflow (${sizes.scroll} > ${sizes.viewport})`);
}
async function createContext(browser, viewport, mobile=false) {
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
  await waitForHall(page);
  return {ctx,page,pageErrors,blockedRequests};
}
async function testFlow(browser, viewport, name, mobile=false) {
  const {ctx,page,pageErrors,blockedRequests}=await createContext(browser,viewport,mobile);
  try {
    await noOverflow(page,`${name}: hall`);
    assert.equal(await page.locator('.hall-grid [data-board]').count(),8);
    await page.waitForSelector('.hall-plaque[data-board="100–110"]:visible');
    await screenshot(page,`${name}-salao`);
    assert.match(await page.locator('[data-hall-focus]').textContent(),/100–110/);
    // Move sideways using the 3D controls; test projected plaque hit target.
    await page.locator('[data-hall-move="1"]').click();
    await page.waitForFunction(()=>document.querySelector('[data-hall-focus]').textContent.includes('120–140'));
    await page.waitForTimeout(500);
    await page.locator('.hall-viewport').focus();
    await page.keyboard.press('ArrowLeft');
    await page.waitForFunction(()=>document.querySelector('[data-hall-focus]').textContent.includes('100–110'));
    await page.waitForTimeout(500);
    // Drag the scene left, then move back to the board using the navigation control.
    const scene=await page.locator('.hall-viewport').boundingBox();
    if(mobile){
      const cdp=await ctx.newCDPSession(page),y=scene.y+scene.height*.66;
      const from=scene.x+scene.width*.74,to=scene.x+scene.width*.22;
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:from,y}]});
      for(let i=1;i<=12;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from+(to-from)*i/12,y}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await cdp.detach();
    }else{
      await page.mouse.move(scene.x+scene.width*.74,scene.y+scene.height*.75);
      await page.mouse.down();await page.mouse.move(scene.x+scene.width*.22,scene.y+scene.height*.75,{steps:12});await page.mouse.up();
    }
    await page.waitForFunction(()=>document.querySelector('[data-hall-focus]').textContent.includes('120–140'));
    await page.locator('[data-hall-move="-1"]').click();await page.waitForTimeout(500);
    // Move to the end of the long hall and return to the recommended board.
    await page.locator('.hall-viewport').focus();await page.keyboard.press('End');
    await page.waitForFunction(()=>document.querySelector('[data-hall-focus]').textContent.includes('8 de 8'));
    assert.equal(await page.locator('[data-hall-move="1"]').isDisabled(),true);
    await page.keyboard.press('Home');
    assert.equal(await page.locator('[data-hall-move="-1"]').isDisabled(),true);
    for(let i=0;i<3;i++)await page.locator('[data-hall-move="1"]').click();
    await page.waitForTimeout(650);
    const plaque=page.locator('.hall-plaque[data-board="100–110"]');
    if(mobile)await plaque.tap();else await plaque.click();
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
    await page.waitForFunction(()=>document.querySelectorAll('[data-quest]').length===48);
    await page.locator('[data-action="show-more"]').click();
    assert.equal(await page.locator('[data-quest]').count(),96);
    await visible(page,'[data-board="100–110"]').click();
    await card(page).waitFor();
    // Check a single objective, then reload (offline) to confirm progress persists.
    await card(page).locator('[data-action="objective"]').first().check();
    await card(page).locator('[data-action="objective"]').first().waitFor();
    assert.equal(await card(page).locator('[data-action="objective"]').first().isChecked(),true);
    await page.reload(); await waitForHall(page); await openHallBoard(page);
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
    await card(page).waitFor();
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
    // Accessibility basics: each mission checkbox has a label, linked source URLs use HTTPS,
    // buttons are navigable, no uncaught exceptions or violations of the shell CSP.
    await clickView(page,'catalog');await waitForHall(page);await openHallBoard(page);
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
    await seed(); await page.reload(); await waitForHall(page);
    const initial=await readProgress();
    assert.deepEqual(initial.checks,[0]);
    assert.equal(initial.objectiveKeys.length,quest.objectives.length);
    [current.objectives[0],current.objectives[1]]=[current.objectives[1],current.objectives[0]];
    await page.reload(); await waitForHall(page);
    const reordered=await readProgress();
    assert.deepEqual(reordered.checks,[1]);
    // Changed objective count needs reconfirmation rather than carrying over a mark.
    current.objectives[1].count=(current.objectives[1].count||0)+1;
    await page.reload(); await waitForHall(page);
    assert.deepEqual((await readProgress()).checks,[]);
    // The first upgrade from 1.0.x also needs to detect altered objectives.
    current.legacyObjectives=JSON.parse(JSON.stringify(current.objectives));
    current.legacyObjectives[0].count=(current.objectives[0].count||0)+1;
    await seed(); await page.reload(); await waitForHall(page);
    assert.deepEqual((await readProgress()).checks,[]);
    assert.equal((await readProgress()).selected,true);
    assert.equal((await readProgress('history')).delivered,true);
    assert.deepEqual(pageErrors,[]);
    console.log('OK: migração do progresso legado, remapeamento de objetivos reordenados, revisão de quantidades modificadas e histórico entregue.');
  } finally { await ctx.close(); }
}
async function testFallback(browser) {
  const ctx=await browser.newContext({viewport:{width:360,height:800}});
  try {
    await ctx.route('**/*', async route=>{
      const url=new URL(route.request().url());
      const name=url.pathname.slice(1)||'index.html';
      const file=path.join(root,name);
      if(url.origin!==ORIGIN||!fs.existsSync(file)||!MIME[path.extname(file)])return route.abort();
      await route.fulfill({body:fs.readFileSync(file),contentType:MIME[path.extname(file)]});
    });
    await ctx.addInitScript(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...rest){if(type==='webgl')return null;return old.call(this,type,...rest);}});
    const page=await ctx.newPage();await page.goto(ORIGIN+'/index.html');
    await page.locator('.hall-fallback').waitFor({state:'visible'});
    await openHallBoard(page);await page.locator('[data-action="back-hall"]').click();
    await page.locator('#hall-search').fill('magmaring');await page.locator('[data-action="hall-search"]').click();
    await page.waitForFunction(()=>document.querySelectorAll('[data-quest]').length===1);
    assert.equal(await page.locator('[data-quest]').getAttribute('data-quest'),'100-110-100-mutacao-vulcanica');
    console.log('OK: fallback sem WebGL, navegação por placa e busca global.');
  } finally {await ctx.close();}
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--enable-unsafe-swiftshader']});
  try {
    await testFlow(browser,{width:1440,height:900},'desktop');
    await testFlow(browser,{width:393,height:873},'mobile',true);
    await testFlow(browser,{width:360,height:800},'mobile-estreito',true);
    await testMigration(browser);
    await testFallback(browser);
  } finally { await browser.close(); }
  console.log(`Capturas: ${out}`);
})().catch(error=>{console.error(error);process.exitCode=1;});
