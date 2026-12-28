'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../web'),m=JSON.parse(fs.readFileSync(path.join(root,'manifest.json')));
const images=m.files.filter(f=>/^assets\/(mobs|npcs|boards|episode-visuals|items)\/.*\.png$|^assets\/maps\/.*\.webp$/.test(f.path));
assert.ok(images.length>=159);
assert.ok(images.every(f=>!f.deferred),'APK-base 4 recovery must install PNGs via sync');
const vm=require('node:vm'),packedCtx=vm.createContext({window:{}});
for(const f of m.files.filter(f=>/^packed-visuals-\d{3}\.js$/.test(f.path)))vm.runInContext(fs.readFileSync(path.join(root,f.path),'utf8'),packedCtx);
const packedPaths=Object.keys(packedCtx.window.EdenPackedVisuals||{}),allPaths=images.map(f=>f.path).concat(packedPaths);
const mime={'.html':'text/html','.js':'application/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.webp':'image/webp'};
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  // Simulate exactly the post-update APK4 filesystem: only eager files exist,
  // no deferred-image network transport, no internet, no private import.
  const installed=new Set(m.files.filter(f=>!f.deferred).map(f=>f.path).concat('manifest.json'));
  const blocked=[];
  await ctx.route('**/*',async route=>{
   const u=new URL(route.request().url()),p=u.pathname.slice(1)||'index.html';
   if(u.origin!=='https://eden.local'){blocked.push(u.href);return route.abort();}
   if(p==='git-visual-status.json')return route.fulfill({json:{paths:[]}});
   if(!installed.has(p))return route.fulfill({status:404,body:''});
   const ext=path.extname(p);
   return route.fulfill({body:fs.readFileSync(path.join(root,p)),contentType:mime[ext]||'application/octet-stream',headers:{'Cache-Control':'no-store'}});
  });
  await ctx.addInitScript(()=>window.EdenHost={supportsGitVisuals:()=>true,copy(){},sync(){}});
  await ctx.setOffline(true);
  const page=await ctx.newPage();
  await page.goto('https://eden.local/index.html');
  await page.waitForFunction(n=>window.EdenGitVisuals?.stats().available===n,allPaths.length);
  const result=await page.evaluate(async files=>{
   const stats=await window.EdenGitVisuals.downloadAll();
   const decoded=await Promise.all(files.map(async p=>{
    const img=new Image(),row=window.EdenPackedVisuals?.[p];img.src=row?'data:image/'+(p.endsWith('.webp')?'webp':'png')+';base64,'+row[1]:p;
    try{await img.decode();return img.naturalWidth>0&&img.naturalHeight>0;}catch{return false;}
   }));
   return {stats,decoded:decoded.filter(Boolean).length};
  },allPaths);
  assert.equal(result.stats.done,allPaths.length);
  assert.equal(result.stats.failed,0);
  assert.equal(result.stats.saved,allPaths.length);
  assert.equal(result.decoded,allPaths.length);
  assert.deepEqual(blocked,[]);
  console.log('OK: '+allPaths.length+' imagens reais lidas e decodificadas offline após atualização simulada.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
