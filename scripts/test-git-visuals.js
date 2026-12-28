'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const manifest=JSON.parse(fs.readFileSync('web/manifest.json'));
const deferred=manifest.files.filter(f=>f.deferred);
assert.ok(deferred.length>=159);
assert.ok(deferred.every(f=>/^assets\/(?:mobs|npcs|boards|episode-visuals)\/[a-z0-9-]+\.png$/.test(f.path)));
assert.ok(!manifest.files.some(f=>f.deferred&&['index.html','quests.json','app.js','git-visuals.js'].includes(f.path)));
const sample=deferred[0].path, fixture='git-visuals/npc-123.png';
let calls=[],saved=[];
const responses={'manifest.json':{schema:1,files:[{path:sample,deferred:true},{path:'quests.json',deferred:false}]},'git-visuals.json':{schema:1,images:[{key:'npc-123',path:fixture}]},'git-visual-status.json':{paths:saved}};
const window={EdenHost:{supportsGitVisuals:()=>true},fetch:async p=>{
  calls.push(p);
  return p in responses?{ok:true,json:async()=>responses[p]}:
    {ok:p===sample||p===fixture,arrayBuffer:async()=>{saved.push(p);return new Uint8Array([1]).buffer;}};
}};
const c=vm.createContext({window});vm.runInContext(fs.readFileSync('web/git-visuals.js','utf8'),c);
const api=window.EdenGitVisuals;
(async()=>{
 await api.load();
 assert.deepEqual(calls,['manifest.json','git-visuals.json','git-visual-status.json']);
 assert.equal(api.get('npc',123),fixture);assert.equal(api.get('npc','../123'),'');
 assert.equal(api.stats().available,2);assert.equal(api.stats().saved,0);
 const snapshots=[];await api.downloadAll(s=>snapshots.push({...s}));
 assert.equal(api.stats().saved,2);assert.equal(api.stats().done,2);assert.equal(api.stats().failed,0);
 assert.equal(snapshots[0].running,true);assert.equal(snapshots.at(-1).running,false);
 assert.ok(!calls.includes('quests.json'));
 window.EdenHost={};assert.equal(api.get('npc',123),'');assert.equal(api.supported(),false);
 console.log('OK: manifesto sob demanda, caminhos por ID, download em lote, progresso, cache e APK antigo.');
})().catch(e=>{console.error(e);process.exitCode=1;});
