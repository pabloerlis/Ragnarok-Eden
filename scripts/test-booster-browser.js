'use strict';
// Real Chromium smoke test: the local APK-like origin, no external resources.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..','web'),out=process.env.QUALITY_ARTIFACTS||path.join(os.tmpdir(),'ragnarok-eden-booster');
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json'};
const origin='https://eden.local';
const csp="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";
async function test(browser,width,mobile){
  const ctx=await browser.newContext({viewport:{width,height:850},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,locale:'pt-BR'});
  const errors=[],external=[];
  await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.origin!==origin){external.push(u.href);return route.abort();}
    const name=u.pathname.slice(1)||'index.html',file=path.join(root,name),type=mime[path.extname(file)];
    if(name.includes('..')||!type||!fs.existsSync(file))return route.fulfill({status:404,body:''});
    return route.fulfill({status:200,body:fs.readFileSync(file),headers:{'Content-Type':type+'; charset=utf-8',...(name==='index.html'?{'Content-Security-Policy':csp}:{})}});
  });
  await ctx.addInitScript(()=>{window.EdenHost={copy(t){window.__copied=t;},sync(){}};});
  await ctx.setOffline(true);
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  const click=(sel)=>page.locator(sel).first().click();
  const checkWidth=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),'horizontal overflow '+width);
  try{
    await page.goto(origin+'/index.html');await page.waitForSelector('.board-list');
    const nav=page.locator((mobile?'.bottom-nav':'.sidebar-nav')+' [data-view="guides"]');
    assert.ok(await nav.isVisible());
    await nav.click();
    await page.locator('.booster-guide-card').waitFor();
    await page.screenshot({path:path.join(out,'booster-list-'+width+'.png')});
    await click('.booster-guide-card');
    assert.match(await page.locator('.booster-page h1').textContent(),/Guardião Real \(RG\)/);
    assert.equal(await nav.getAttribute('aria-current'),'page');
    assert.equal(await page.locator('[data-action="booster-tab"][data-key="build"]').getAttribute('aria-pressed'),'true');
    const focus=page.locator('.booster-build-overview');
    assert.ok(await focus.isVisible());
    assert.match(await focus.textContent(),/INT 120/);
    assert.match(await focus.textContent(),/Luz da Criação 10/);
    await page.screenshot({path:path.join(out,'booster-direct-'+width+'.png')});
    await focus.locator('[data-key="skills"]').click();
    assert.ok(await page.locator('#booster-build-skills details').nth(2).evaluate(e=>e.open));
    await click('[data-action="booster-tab"][data-key="route"]');
    assert.match(await page.locator('#booster-stage-select').inputValue(),/magma-malaya/);
    await checkWidth();
    if(mobile){await click('.profile-mobile > summary');}
    const input=page.locator(mobile?'#mobile-level':'#character-level');
    await input.fill('140');await input.press('Tab');
    assert.equal(await page.locator('#booster-stage-select').inputValue(),'sea');
    if(mobile&&await page.locator('.profile-mobile').evaluate(d=>d.open))await click('.profile-mobile > summary');
    await page.screenshot({path:path.join(out,'booster-route-'+width+'.png')});
    await page.locator('.booster-details > summary').filter({hasText:'Ilusão do Mar'}).first().click();
    await page.locator('.booster-details > summary').filter({hasText:'Missões no mesmo mapa'}).first().click();
    await checkWidth();
    const copy=page.locator('[data-action="copy"][data-value="/navi iz_d04_i"]').first();
    await copy.click();assert.equal(await page.evaluate(()=>window.__copied),'/navi iz_d04_i');
    await click('[data-action="booster-add-map"]');
    const progress=await page.evaluate(()=>JSON.parse(localStorage.getItem('eden.state.v1')).profiles.default.progress);
    assert.ok(Object.keys(progress).length>0);
    await click('[data-action="booster-tab"][data-key="build"]');
    await page.locator('summary').filter({hasText:'Guardião Imperial'}).first().click();
    assert.match(await page.locator('#booster-panel').textContent(),/Crux Tempestas/);await checkWidth();
    await page.screenshot({path:path.join(out,'booster-build-'+width+'.png')});
    await click('[data-action="booster-tab"][data-key="equipment"]');
    await page.locator('#booster-equipment-path').selectOption('free');
    assert.equal(await page.locator('.booster-panel summary').filter({hasText:'Níveis 160–170: Automatron'}).count(),0);
    await page.locator('#booster-equipment-path').selectOption('premium');
    assert.ok(await page.locator('.booster-panel summary').filter({hasText:'Automatron'}).count());
    await page.locator('.booster-panel summary').filter({hasText:'Automatron'}).first().click();await checkWidth();
    await page.screenshot({path:path.join(out,'booster-equipment-'+width+'.png')});
    await click('[data-action="booster-tab"][data-key="tips"]');
    await page.locator('.booster-panel summary').filter({hasText:/^Nível 160/}).first().click();
    assert.match(await page.locator('#booster-panel').textContent(),/Sino Premium/);await checkWidth();
    await click('[data-action="booster-tab"][data-key="route"]');
    await page.locator('#booster-stage-select').selectOption('skip-230');
    // Stage browsing cannot change character level or accepted missions.
    const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('eden.state.v1')).profiles.default);
    assert.equal(after.level,140);assert.deepEqual(after.progress,progress);
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
    console.log('OK: guias offline, abas, navi, lote, caminhos de equipamento, moedas e sem overflow em '+width+'px.');
  }finally{await ctx.close();}
}
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--enable-unsafe-swiftshader']});
 try{for(const width of [320,393,1280])await test(browser,width,width<500);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
