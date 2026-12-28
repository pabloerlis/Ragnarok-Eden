'use strict';
// APK-base 3 bridge simulation: the real key remains native. No personal key is used.
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const elements=new Map();
function element(key){
 if(!elements.has(key))elements.set(key,{hidden:true,textContent:'',disabled:false,classList:{toggle(){}},removeAttribute(){},addEventListener(){}});
 return elements.get(key);
}
let syncCalls=0,reloads=0,hasKey=false,encryptedStatus='locked';
const host={sync(){syncCalls++;},getSyncProgress(){return 'null';},importVisualKey(){},createVisualKey(){},hasVisualKey(){return hasKey;}};
const visuals={stats(){return {encryptedStatus,encrypted:12};},async reloadEncrypted(){reloads++;}};
const context=vm.createContext({window:{EdenHost:host,EdenVisuals:visuals,EdenFilters:require('../web/filter-engine.js'),scrollTo(){}},document:{querySelector:element,querySelectorAll:()=>[],addEventListener(){}},localStorage:{getItem:()=>null,setItem(){}},fetch:()=>new Promise(()=>{}),console,setTimeout:()=>0,clearTimeout(){}});
vm.runInContext(fs.readFileSync('web/app.js','utf8'),context);
const run=code=>vm.runInContext(code,context);
const keyPanel=()=>run('applicationKeySettings()');
const result=message=>{context.message=message;return run('window.edenVisualKeyChanged(message)');};
const endSync=()=>run("window.edenSyncProgress({phase:'current'})");
(async()=>{
 assert.match(keyPanel(),/Chave de criptografia/);
 assert.match(keyPanel(),/data-action="visual-key-import"[^>]*>Carregar chave</);
 assert.match(keyPanel(),/uma única vez/);
 assert.match(run('settings.toString()'),/applicationKeySettings\(\)\+panel\('profiles'/);
 assert.doesNotMatch(run('visualSettings.toString()'),/applicationKeySettings|visual-key-import|encryptedVisualSettings/);
 await result('Não foi possível instalar a chave.');assert.equal(syncCalls,0);
 hasKey=true;encryptedStatus='ready';
 await result('Chave privada importada.');assert.equal(syncCalls,1);assert.equal(reloads,2);
 assert.match(keyPanel(),/12 imagens protegidas disponíveis/);
 assert.match(keyPanel(),/visual-key-import" disabled/);
 // Avoid duplicate sync while current download is running.
 await result('Chave privada importada.');assert.equal(syncCalls,1);endSync();
 await result('Chave pública copiada. Somente ela pode ser compartilhada.');assert.equal(syncCalls,1);
 encryptedStatus='error';assert.match(keyPanel(),/não foi desbloqueado/);
 encryptedStatus='empty';assert.match(keyPanel(),/próximos pacotes protegidos compatíveis/);
 await result('Chave privada criada e protegida. Guarde o TXT em local seguro.');assert.equal(syncCalls,2);endSync();
 hasKey=false;encryptedStatus='locked';await result('Chave removida do aparelho.');assert.equal(syncCalls,2);
 delete host.importVisualKey;assert.match(keyPanel(),/APK-base 3/);assert.doesNotMatch(keyPanel(),/data-action="visual-key-import"/);
 console.log('OK: chave global, importação única, sincronização automática, erro, remoção, pacote vazio e compatibilidade.');
})().catch(e=>{console.error(e);process.exitCode=1;});
