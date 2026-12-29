'use strict';
const assert=require('assert/strict'),fs=require('fs'),vm=require('vm');
const raster='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aImUAAAAASUVORK5CYII=';
const row={key:'npc:1',name:'Synthetic test',source:'https://ragnaplace.com/pt/ro/latam/npc/1',imageSource:'https://render.ragnaplace.com/test.png',permission:'Original synthetic fixture',mime:'image/png',data:raster};
const mapRow={...row,key:'map:iz_dun02',source:'https://latamro.com/mapa/iz_dun02/'};
let response={status:'ready',text:JSON.stringify({schema:1,images:[row,mapRow]})};
class Image{set src(_){this.naturalHeight=1;this.naturalWidth=1;queueMicrotask(()=>this.onload());}}
const window={Image,setTimeout,clearTimeout,EdenHost:{decryptVisualBundle:()=>JSON.stringify(response)}};
const context=vm.createContext({window,atob});
vm.runInContext(fs.readFileSync('web/private-visuals.js','utf8'),context);
const api=window.EdenVisuals;
(async()=>{
 await api.reloadEncrypted();assert.equal(api.stats().encrypted,2);assert.ok(api.get('npc',1).startsWith('data:image/png'));assert.ok(api.get('map','iz_dun02').startsWith('data:image/png'));assert.equal(api.stats().availableCounts.map,1);
 response={status:'locked'};await api.reloadEncrypted();assert.equal(api.stats().encrypted,0);assert.equal(api.get('npc',1),'');assert.equal(api.get('map','iz_dun02'),'');
 response={status:'ready',text:JSON.stringify({schema:1,images:[{...row,permission:''}]})};
 await api.reloadEncrypted();assert.equal(api.stats().encryptedStatus,'error');assert.equal(api.stats().encrypted,0);
 response={status:'error'};await api.reloadEncrypted();assert.equal(api.stats().encryptedStatus,'error');
 response={status:'empty'};await api.reloadEncrypted();assert.equal(api.stats().encryptedStatus,'empty');
 delete window.EdenHost;await api.reloadEncrypted();assert.equal(api.stats().encryptedStatus,'unsupported');
 console.log('Encrypted visual cache: load, lock, invalid permissions, corruption and old shell passed.');
})().catch(e=>{console.error(e);process.exit(1);});
