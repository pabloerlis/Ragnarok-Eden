'use strict';
// Test the user-facing episode view against the WebView-like offline origin.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..','web'),origin='https://eden.local';
const out=process.env.QUALITY_ARTIFACTS||path.join(os.tmpdir(),'ragnarok-eden-episode');
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png'};
const csp="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";
async function test(browser,width,mobile){
  const ctx=await browser.newContext({viewport:{width,height:850},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,locale:'pt-BR'});
  const errors=[],external=[];
  await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.origin!==origin){external.push(u.href);return route.abort();}
    const name=u.pathname.slice(1)||'index.html',file=path.join(root,name),type=mime[path.extname(file)];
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
    await nav('plan').click();assert.deepEqual(Object.keys((await saved()).profiles.default.progress),[]);
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  }finally{await ctx.close();}
}
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--enable-unsafe-swiftshader']});
 try{await test(browser,360,true);await test(browser,1200,false);console.log('Episódios: mobile/desktop offline, navegação, cópia, checklist, restauração e layout OK.');}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
