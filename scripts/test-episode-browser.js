'use strict';
// Test the user-facing episode view against the WebView-like offline origin.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const root=path.join(__dirname,'..','web'),origin='https://eden.local';
const out=process.env.QUALITY_ARTIFACTS||path.join(os.tmpdir(),'ragnarok-eden-episode');
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png'};
const fixturePNG='iVBORw0KGgoAAAANSUhEUgAAAAYAAAAGCAYAAADgzO9IAAAAFUlEQVR4nGP8sNToPwMWwIRNkF4SAJ1hAtJfS0CzAAAAAElFTkSuQmCC';
const bundleRecord=(kind,id,name)=>({key:kind+':'+id,name,source:'https://ragnaplace.com/pt/ro/latam/'+kind+'/'+id,imageSource:'https://render.ragnaplace.com/test-fixture.png',mime:'image/png',data:fixturePNG,permission:'Fixture sintética criada apenas para teste.'});
const csp="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";
async function test(browser,width,mobile){
  const ctx=await browser.newContext({viewport:{width,height:850},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,locale:'pt-BR'});
  const errors=[],external=[];
  await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.origin!==origin){external.push(u.href);return route.abort();}
    const name=u.pathname.slice(1)||'index.html',file=path.join(root,name),type=mime[path.extname(file)];
    if(name==='visual-bundle.json')return route.fulfill({status:200,body:JSON.stringify({schema:1,images:[bundleRecord('npc',4543,'Missões 40–69')]}),contentType:'application/json'});
    if(name.includes('..')||!type||!fs.existsSync(file))return route.fulfill({status:404,body:''});
    return route.fulfill({status:200,body:fs.readFileSync(file),headers:{'Content-Type':type,...(name==='index.html'?{'Content-Security-Policy':csp}:{})}});
  });
  await ctx.addInitScript(()=>{window.EdenHost={copy(t){window.__copied=t;},sync(){}};});
  await ctx.setOffline(true);
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  const nav=(name)=>p.locator((mobile?'.bottom-nav':'.sidebar-nav')+' [data-view="'+name+'"]');
  const noOverflow=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),'page overflow '+width);
  const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('eden.state.v1')));
  try{
    await p.goto(origin+'/index.html');await p.waitForSelector('.board-list');
    await p.waitForFunction(()=>window.EdenVisuals?.stats().bundled===1);
    assert.match(await p.evaluate(()=>window.EdenVisuals.get('npc',4543)),/^data:image\/png;base64,/);
    assert.equal(await p.evaluate(()=>window.EdenVisuals.stats().total),0);
    await nav('episodes').click();await p.locator('#episode-select').waitFor();
    assert.equal(await nav('episodes').getAttribute('aria-current'),'page');
    assert.match(await p.locator('.episode-overview').first().textContent(),/Nível insuficiente/);
    const first=p.locator('#ep-17-1--intro--nihil');
    assert.ok(await first.isDisabled());
    if(mobile)await p.locator('.profile-mobile>summary').click();
    const level=p.locator(mobile?'#mobile-level':'#character-level');
    await level.fill('130');await level.press('Tab');
    if(mobile&&await p.locator('.profile-mobile').evaluate(d=>d.open))await p.locator('.profile-mobile>summary').click();
    assert.ok(await first.isEnabled());
    await first.check();assert.match(await p.locator('.episode-progress-heading').nth(1).textContent(),/1 de 40/);
    assert.deepEqual((await saved()).profiles.default.episodeChecks,['ep-17-1--intro--nihil']);
    await p.locator('[data-value="/navi prt_cas_q 21/39"]').click();assert.equal(await p.evaluate(()=>window.__copied),'/navi prt_cas_q 21/39');
    await p.locator('#episode-phase-regenschirm').click();
    assert.match(await p.locator('.episode-phase-body:visible').textContent(),/0315/);
    assert.equal(await p.locator('.episode-phase-body:visible').count(),1);
    await noOverflow();await p.screenshot({path:path.join(out,'episode-story-'+width+'.png')});
    await p.locator('[data-action="episode-tab"][data-key="daily"]').click();
    const morning=p.locator('details.episode-phase').filter({hasText:'Café da Morning'});
    await morning.locator('summary').click();
    assert.equal(await morning.getByRole('link',{name:'Morning',exact:true}).getAttribute('href'),'https://ragnaplace.com/pt/ro/latam/npc/7345/morning');
    await noOverflow();
    await p.locator('#ep-17-1--daily--morning').check();
    assert.ok(await p.locator('#ep-17-1--daily--morning').isChecked());
    await p.locator('[data-action="episode-reset-daily"]').click();assert.deepEqual((await saved()).profiles.default.episodeChecks,['ep-17-1--intro--nihil']);
    await p.locator('[data-action="episode-tab"][data-key="equipment"]').click();
    await p.locator('details.episode-phase').filter({hasText:'Equipamentos Ilusión A/B'}).locator('summary').click();
    assert.match(await p.locator('.episode-phase-body:visible').textContent(),/250 Núcleos COR/);
    await noOverflow();await p.screenshot({path:path.join(out,'episode-equipment-'+width+'.png')});
    await p.locator('#episode-select').selectOption('17-2');
    assert.match(await p.locator('.episode-progress-heading').nth(1).textContent(),/0 de 41/);
    const prep=p.locator('#ep-17-2--preparacao--itens');
    assert.ok(await prep.isEnabled());await prep.check();
    assert.match(await p.locator('.episode-progress-heading').nth(1).textContent(),/1 de 41/);
    await p.locator('[data-action="episode-tab"][data-key="daily"]').click();
    await p.locator('#episode-phase-armazem').click();assert.ok(await p.locator('#ep-17-2--armazem--sibila').isDisabled());
    const bio=p.locator('details.episode-phase').filter({hasText:'Interferência Bioeletrônica'});
    await bio.locator('summary').click();assert.ok(await p.locator('#ep-17-2--daily--bioeletronica').isDisabled());
    await noOverflow();
    await p.locator('[data-action="episode-tab"][data-key="equipment"]').click();
    const autom=p.locator('details.episode-phase').filter({hasText:'Evoluir Ilusión em Automatron A/B'});
    await autom.locator('summary').click();
    assert.match(await autom.textContent(),/630 ou 900/);
    assert.equal(await autom.getByRole('link',{name:'Epsilon',exact:true}).getAttribute('href'),'https://ragnaplace.com/pt/ro/latam/npc/697/epsilon');
    await noOverflow();await p.screenshot({path:path.join(out,'episode-172-equipment-'+width+'.png')});
    await p.reload();await p.waitForSelector('.board-list');await nav('episodes').click();await p.locator('#episode-select').waitFor();
    assert.ok(await p.locator('#ep-17-1--intro--nihil').isChecked(),'progress after reload');
    await p.locator('#episode-select').selectOption('17-2');
    assert.ok(await prep.isChecked(),'17.2 progress after reload');
    await p.locator('#episode-select').selectOption('16-1');
    assert.match(await p.locator('.episode-progress-heading').nth(1).textContent(),/0 de 27/);
    assert.equal(await p.getByRole('link',{name:'Andarilho Real',exact:true}).getAttribute('href'),'https://ragnaplace.com/pt/ro/latam/npc/5883/andarilho-real');
    await p.locator('#ep-16-1--convite--andarilho').check();
    await p.locator('[data-action="episode-tab"][data-key="daily"]').click();
    await p.locator('#episode-phase-conflito').click();
    const major=p.locator('.episode-visual img[src="assets/mobs/majoruros.png"]');
    await major.scrollIntoViewIfNeeded();await p.waitForFunction(()=>{const i=document.querySelector(".episode-visual img[src='assets/mobs/majoruros.png']");return i?.complete&&i.naturalWidth>0;});
    const fort=p.locator('details.episode-phase').filter({hasText:'Invasão da Fortaleza Voadora'});
    await fort.locator('summary').click();assert.ok(await p.locator('#ep-16-1--daily--fortaleza').isDisabled());
    await noOverflow();
    await p.locator('[data-action="episode-tab"][data-key="equipment"]').click();
    const nobre=p.locator('details.episode-phase').filter({hasText:'Equipamentos Nobres'});
    await nobre.locator('summary').click();
    assert.match(await nobre.textContent(),/10 Marcas de Honra por peça/);
    assert.equal(await nobre.getByRole('link',{name:'Marca de Honra',exact:true}).getAttribute('href'),'https://ragnaplace.com/pt/ro/latam/item/6919');
    await noOverflow();await p.screenshot({path:path.join(out,'episode-161-equipment-'+width+'.png')});
    await p.locator('#episode-select').selectOption('16-2');
    assert.match(await p.locator('.episode-progress-heading').nth(1).textContent(),/0 de 33/);
    await p.locator('#ep-16-2--investigacao--nihil').check();
    await p.locator('#episode-phase-werner-historia').click();
    assert.match(await p.locator('.episode-phase-body:visible').textContent(),/Aurora, Sonho, Eternidade, Pureza/);
    await noOverflow();
    await p.locator('[data-action="episode-tab"][data-key="daily"]').click();
    const quim=p.locator('details.episode-phase').filter({hasText:'Pesquisa de Quimeras'});
    await quim.locator('summary').click();
    assert.equal(await quim.getByRole('link',{name:'Quimera Humana',exact:true}).getAttribute('href'),'https://ragnaplace.com/pt/ro/latam/mob/3631');
    await quim.locator('#ep-16-2--daily--quimeras').check();
    await p.locator('[data-action="episode-reset-daily"]').click();
    assert.ok(!(await saved()).profiles.default.episodeChecks.includes('ep-16-2--daily--quimeras'));
    assert.ok((await saved()).profiles.default.episodeChecks.includes('ep-16-2--investigacao--nihil'));
    await p.locator('[data-action="episode-tab"][data-key="equipment"]').click();
    const ilustre=p.locator('details.episode-phase').filter({hasText:'Equipamentos Ilustres'}).first();
    await ilustre.locator('summary').click();
    assert.match(await ilustre.textContent(),/10 Brasões de Honra por peça/);
    await noOverflow();await p.screenshot({path:path.join(out,'episode-162-equipment-'+width+'.png')});
    // Alternative access paths have separate checklists and no empty tabs.
    await p.locator('#episode-select').selectOption('novo-mundo');
    assert.match(await p.locator('.episode-progress-heading').nth(1).textContent(),/Roteiro de acesso.*0 de 4/);
    assert.equal(await p.locator('.episode-tabs').count(),0);
    await p.locator('[data-value="/navi moc_para01 44/19"]').click();
    assert.equal(await p.evaluate(()=>window.__copied),'/navi moc_para01 44/19');
    await p.locator('#ep-novo-mundo--acesso--agente').check();
    await p.locator('#episode-select').selectOption('outra-dimensao');
    assert.match(await p.locator('.episode-progress-heading').nth(1).textContent(),/0 de 18/);
    await p.locator('#ep-outra-dimensao--recrutamento--recrutador').check();
    await p.locator('#episode-select').selectOption('novo-mundo');
    assert.ok(await p.locator('#ep-novo-mundo--acesso--agente').isChecked());
    await noOverflow();await p.screenshot({path:path.join(out,'episode-new-world-'+width+'.png')});
    // Import only raster test fixtures, preserving character and episode progress.
    const beforeVisuals=await saved();
    const png=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=6;c.height=6;const g=c.getContext('2d');g.fillStyle='#e9a83b';g.fillRect(1,1,4,4);return c.toDataURL('image/png').split(',')[1];});
    const row=(kind,id,name)=>({key:kind+':'+id,name,source:'https://ragnaplace.com/pt/ro/latam/'+kind+'/'+id,imageSource:'https://render.ragnaplace.com/test-fixture.png',mime:'image/png',data:png});
    const ownItem={...row('item',6919,'Marca de Honra'),provenance:{type:'local',filename:'fixture.png',description:'captura de teste',confirmed:true}};
    delete ownItem.imageSource;
    const pack=JSON.stringify({schema:1,images:[row('npc',4541,'Placa 1–39'),row('npc',5883,'Andarilho Real'),ownItem]});
    await nav('settings').click();
    const visuals=p.locator('[data-settings="visuals"]');
    await visuals.locator('summary').click();
    await visuals.locator('[data-action="visual-import"]').click();
    await p.locator('#visual-text').fill(pack);
    await p.locator('#visual-submit').click();
    await p.waitForFunction(()=>!document.querySelector('#visual-import-dialog').open);
    assert.match(await visuals.textContent(),/3 imagens privadas/);
    assert.equal(await p.evaluate(()=>window.EdenVisuals.stats().local),1);
    assert.deepEqual((await saved()).profiles,beforeVisuals.profiles);
    // Prepare an exact Database LATAM monster from a local raster. The
    // browser picker uses the catalog reference (not a fabricated RagnaPlace URL).
    await visuals.locator('[data-action="visual-import"]').click();
    await p.locator('#visual-local-panel summary').click();
    await p.locator('#visual-local-query').fill('2912');
    await p.locator('#visual-local-id option[value="mob:2912"]').waitFor({state:'attached'});
    await p.locator('#visual-local-id').selectOption('mob:2912');
    assert.match(await p.locator('#visual-local-match').textContent(),/https:\/\/latamro\.com\/monstro\/2912\//);
    await p.locator('#visual-local-file').setInputFiles({name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')});
    await p.waitForFunction(()=>document.querySelector('#visual-local-status').textContent.includes('Formato raster inválido'));
    await p.locator('#visual-local-file').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
    await p.waitForFunction(()=>{const img=document.querySelector('#visual-local-preview');return !img.hidden&&img.complete&&img.naturalWidth>0;});
    await p.locator('#visual-local-description').fill('captura de teste no Nidhogg');
    await p.locator('#visual-local-prepare').click();
    assert.match(await p.locator('#visual-local-status').textContent(),/confirme/);
    await p.locator('#visual-local-confirm').check();
    assert.ok(await p.locator('#visual-import-dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1),'local visual picker overflow');
    await p.locator('#visual-local-prepare').click();
    const prepared=JSON.parse(await p.locator('#visual-text').inputValue()).images[0];
    assert.equal(prepared.key,'mob:2912');
    assert.equal(prepared.source,'https://latamro.com/monstro/2912/');
    assert.equal(prepared.provenance.filename,'fixture.png');
    assert.equal(prepared.imageSource,undefined);
    await p.locator('#visual-submit').click();
    await p.waitForFunction(()=>!document.querySelector('#visual-import-dialog').open);
    assert.match(await visuals.textContent(),/4 imagens privadas/);
    assert.equal(await p.evaluate(()=>window.EdenVisuals.stats().local),2);
    assert.deepEqual((await saved()).profiles,beforeVisuals.profiles);
    await nav('catalog').click();
    const board=p.locator('.board-plaque.visual-plaque img').first();
    await board.waitFor();await p.waitForFunction(()=>document.querySelector('.board-plaque.visual-plaque img')?.naturalWidth>0);
    await noOverflow();
    await p.reload();await p.waitForFunction(()=>window.EdenVisuals?.stats().total===4);
    assert.equal(await p.evaluate(()=>window.EdenVisuals.stats().local),2);
    assert.match(await p.evaluate(()=>window.EdenVisuals.get('mob',2912)),/^data:image\/png;base64,/);
    assert.ok(await p.locator('.board-plaque.visual-plaque img').first().isVisible());
    await nav('episodes').click();await p.locator('#episode-select').selectOption('16-1');
    const npc=p.locator('.npc-reference img[alt="Andarilho Real"]');
    await npc.first().waitFor();assert.match(await npc.first().getAttribute('src'),/^data:image\/png;base64,/);
    await p.locator('[data-action="episode-tab"][data-key="equipment"]').click();
    await p.locator('details.episode-phase').filter({hasText:'Equipamentos Nobres'}).locator('summary').click();
    const item=p.locator('details.episode-phase[open]').locator('.episode-visual img[alt="Marca de Honra"]').first();
    await item.waitFor();assert.match(await item.getAttribute('src'),/^data:image\/png;base64,/);
    await nav('settings').click();
    if(!await visuals.evaluate(d=>d.open))await visuals.locator('summary').click();
    await visuals.locator('[data-action="visual-import"]').click();await p.locator('#visual-text').fill('{"schema":1,"images":[]}');
    await p.locator('#visual-submit').click();await p.waitForFunction(()=>document.querySelector('#visual-import-status').textContent.includes('incompatível'));
    await p.locator('#visual-cancel').click();
    await visuals.locator('[data-action="visual-clear"]').click();
    await p.waitForFunction(()=>window.EdenVisuals?.stats().total===0);
    assert.equal(await p.evaluate(()=>window.EdenVisuals.stats().bundled),1);
    assert.ok(await p.evaluate(()=>!!window.EdenVisuals.get('npc',4543)));
    assert.deepEqual((await saved()).profiles,beforeVisuals.profiles);
    await nav('plan').click();assert.deepEqual(Object.keys((await saved()).profiles.default.progress),[]);
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  }finally{await ctx.close();}
}
// The standalone helper shares the actual app validator, so no separate list
// of accepted hosts or fabricated source URLs can drift from the importer.
async function testHelper(browser){
  const page=await browser.newPage({viewport:{width:360,height:800},acceptDownloads:true});
  const errors=[],remote=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(/^https?:\/\//,route=>{remote.push(route.request().url());return route.abort();});
  const project=path.join(root,'..'),inventory=JSON.parse(fs.readFileSync(path.join(project,'docs/inventario-visual-lote-02.json'),'utf8'));
  const html=fs.readFileSync(path.join(project,'scripts/visual-lot-helper.template.html'),'utf8')
    .replace('__INVENTORY__',()=>JSON.stringify(inventory).replace(/</g,'\\u003c'))
    .replace('__VISUAL_VALIDATOR__',()=>fs.readFileSync(path.join(root,'private-visuals.js'),'utf8'));
  try{
    await page.setContent(html);
    assert.match(await page.locator('#pendingCount').textContent(),/339 pendentes/);
    await page.locator('#q').fill('2912');
    const entry=page.locator('#results details').filter({hasText:'Acidus Brutal'});
    await entry.locator('summary').click();
    assert.equal(await entry.locator('input[type=text]').first().inputValue(),'https://latamro.com/monstro/2912/');
    const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=6;c.height=6;c.getContext('2d').fillRect(1,1,4,4);return c.toDataURL('image/png').split(',')[1]});
    await entry.locator('input[type=file]').setInputFiles({name:'fixture-local.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
    await page.waitForFunction(()=>{const img=document.querySelector('#results img.preview');return img&&!img.hidden&&img.complete&&img.naturalWidth>0;});
    await entry.getByRole('textbox',{name:'Procedência do arquivo local'}).fill('captura de teste');
    await entry.locator('input[type=checkbox]').check();
    await entry.getByRole('button',{name:'Preparar neste lote'}).click();
    assert.match(await page.locator('#readyCount').textContent(),/1 preparadas/);
    const dl=page.waitForEvent('download');
    await page.locator('#exportPack').click();
    assert.equal((await dl).suggestedFilename(),'Ragnarok-Eden-imagens-lote-02.json');
    const record=JSON.parse(await page.locator('#chunks textarea').first().inputValue()).images[0];
    assert.equal(record.key,'mob:2912');assert.equal(record.source,'https://latamro.com/monstro/2912/');assert.equal(record.provenance.filename,'fixture-local.png');
    assert.equal(await page.evaluate(record=>window.EdenVisuals.validateRecord(record).key,record),'mob:2912');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),'helper mobile overflow');
    assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
  }finally{await page.close();}
}
// The real HTML generator is tested with synthetic images, not the owner's
// private pack. All data and pixels must be readable from a single local file.
async function testPersonalCopy(browser){
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'eden-personal-'));
  const pack=path.join(temp,'pack.json'),html=path.join(temp,'guide.html');
  fs.writeFileSync(pack,JSON.stringify({schema:1,images:[bundleRecord('npc',4541,'Placa 1–39'),bundleRecord('npc',5883,'Andarilho Real'),bundleRecord('item',6919,'Marca de Honra')].map(({permission,...r})=>r)}));
  execFileSync('python3',[path.join(root,'../scripts/build-personal-offline.py'),'--pack',pack,'--output',html]);
  const ctx=await browser.newContext({viewport:{width:360,height:850},isMobile:true,hasTouch:true});
  const page=await ctx.newPage(),errors=[],remote=[];
  page.on('pageerror',e=>errors.push(e.message));
  await ctx.route(/^https?:\/\//,route=>{remote.push(route.request().url());return route.abort();});
  await ctx.setOffline(true);
  try{
    await page.goto(pathToFileURL(html).href);
    await page.waitForFunction(()=>window.EdenVisuals?.stats().bundled===3);
    assert.ok(await page.locator('#sync').isDisabled());
    await page.waitForFunction(()=>document.querySelector('.board-plaque.visual-plaque img')?.naturalWidth>0);
    await page.locator('.bottom-nav [data-view="episodes"]').click();
    await page.locator('#episode-select').selectOption('16-1');
    await page.waitForFunction(()=>document.querySelector('.npc-reference img[alt="Andarilho Real"]')?.naturalWidth>0);
    await page.locator('#episode-phase-familias').click();
    await page.locator('#episode-phase-convite').click();
    await page.locator('[data-action="episode-tab"][data-key="equipment"]').click();
    await page.locator('details.episode-phase').filter({hasText:'Equipamentos Nobres'}).locator('summary').click();
    await page.waitForFunction(()=>document.querySelector('.episode-visual img[alt="Marca de Honra"]')?.naturalWidth>0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));
    assert.deepEqual(remote,[]);assert.deepEqual(errors,[]);
    await page.screenshot({path:path.join(out,'personal-offline.png')});
  }finally{await ctx.close();fs.rmSync(temp,{recursive:true,force:true});}
}
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--enable-unsafe-swiftshader']});
 try{await test(browser,360,true);await test(browser,1200,false);await testHelper(browser);await testPersonalCopy(browser);console.log('Episódios: mobile/desktop offline, navegação, checklist, restauração, imagens locais, Database LATAM e assistente OK.');}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
