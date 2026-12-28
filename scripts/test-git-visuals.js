'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const manifest=JSON.parse(fs.readFileSync('web/manifest.json'));
const pattern=/^assets\/(?:mobs|npcs|boards|episode-visuals|items)\/[a-z0-9-]+\.png$|^assets\/maps\/[a-z0-9_]+\.webp$/;
const historical=manifest.files.filter(f=>pattern.test(f.path));
assert.ok(historical.length>=159);
assert.ok(historical.every(f=>!f.deferred),'APK 4 recovery must download every historical PNG through normal sync');
assert.ok(!manifest.files.some(f=>f.deferred&&['index.html','quests.json','app.js','git-visuals.js'].includes(f.path)));
const code=fs.readFileSync('web/git-visuals.js','utf8');
function setup(records,images=[],bad=new Set(),packed={}){
 const calls=[],saved=[];
 const responses={'manifest.json':{schema:1,files:records},'git-visuals.json':{schema:1,images},'git-visual-status.json':{paths:saved}};
 const window={EdenPackedVisuals:packed,EdenHost:{supportsGitVisuals:()=>true},fetch:async p=>{
  calls.push(p);
  if(p in responses)return {ok:true,json:async()=>responses[p]};
  if(bad.has(p))return {ok:true,arrayBuffer:async()=>new Uint8Array([1,2,3]).buffer};
  const f=records.find(r=>r.path===p)||images.find(r=>r.path===p);
  if(!f)return {ok:false};
  const bytes=fs.readFileSync('web/'+(fs.existsSync('web/'+p)?p:historical.find(f=>f.path.startsWith('assets/mobs/')).path));
  if(f.deferred||images.includes(f))saved.push(p);
  return {ok:true,arrayBuffer:async()=>bytes};
 }};
 const c=vm.createContext({window,atob});vm.runInContext(code,c);
 return {api:window.EdenGitVisuals,calls,window};
}
(async()=>{
 const recovery=setup(historical);
 await recovery.api.load();
 assert.equal(recovery.api.stats().available,historical.length);
 assert.equal(recovery.api.stats().installed,historical.length);
 assert.equal(recovery.api.stats().onDemand,0);
 assert.equal(recovery.api.stats().saved,0,'do not report unverified files as read');
 const snapshots=[];await recovery.api.downloadAll(s=>snapshots.push({...s}));
 assert.equal(recovery.api.stats().done,historical.length);
 assert.equal(recovery.api.stats().saved,historical.length);
 assert.equal(recovery.api.stats().failed,0);
 assert.equal(snapshots[0].running,true);assert.equal(snapshots.at(-1).running,false);
 const packedContext=vm.createContext({window:{}});
 for(const f of manifest.files.filter(f=>/^packed-visuals-\d{3}\.js$/.test(f.path)))vm.runInContext(fs.readFileSync('web/'+f.path,'utf8'),packedContext);
 const packed=packedContext.window.EdenPackedVisuals||{};
 assert.ok(Object.keys(packed).length>=68);
 for(const [p,row] of Object.entries(packed)){
  const raw=fs.readFileSync('visuals/packed/'+p);
  assert.equal(row[0],raw.length);assert.equal(row[1],raw.toString('base64'));
 }
 const grouped=setup(historical,[],new Set(),packed);
 await grouped.api.downloadAll();
 assert.equal(grouped.api.stats().available,historical.length+Object.keys(packed).length);
 assert.equal(grouped.api.stats().done,grouped.api.stats().available);
 assert.equal(grouped.api.stats().failed,0);
 assert.ok(Object.keys(packed).every(p=>!grouped.calls.includes(p)));
 const corrupted=setup([],[],new Set(),{'assets/npcs/123.png':[12,'AAAAAAAAAAAAAAAA']});
 await corrupted.api.downloadAll();assert.equal(corrupted.api.stats().failed,1);assert.equal(corrupted.api.stats().saved,0);
 const sample=historical.find(f=>f.path.startsWith('assets/mobs/')),next=historical.filter(f=>f.path.startsWith('assets/mobs/'))[1],fixture='git-visuals/npc-123.png';
 const mixed=setup([sample,{...next,deferred:true},{path:'quests.json'}],[{key:'npc-123',path:fixture,size:sample.size}]);
 await mixed.api.load();
 assert.deepEqual(mixed.calls,['manifest.json','git-visuals.json','git-visual-status.json']);
 assert.equal(mixed.api.get('npc',123),fixture);assert.equal(mixed.api.get('npc','../123'),'');
 assert.equal(mixed.api.stats().installed,1);assert.equal(mixed.api.stats().onDemand,2);
 await mixed.api.downloadAll();assert.equal(mixed.api.stats().saved,3);assert.equal(mixed.api.stats().failed,0);
 assert.ok(!mixed.calls.includes('quests.json'));
 const broken=setup([sample],[],new Set([sample.path]));await broken.api.downloadAll();
 assert.equal(broken.api.stats().failed,1);assert.equal(broken.api.stats().saved,0);
 mixed.window.EdenHost={};assert.equal(mixed.api.get('npc',123),'');assert.equal(mixed.api.supported(),false);
 console.log('OK: verificação de todos os PNGs/WebPs reais, modo misto futuro, PNG inválido, progresso, cache e APK antigo.');
})().catch(e=>{console.error(e);process.exitCode=1;});
