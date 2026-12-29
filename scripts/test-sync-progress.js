/* Sync UI contract: measured progress, legacy bridge, restore after load and terminal states. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const elements=new Map();
function el(k){
  if(!elements.has(k))elements.set(k,{hidden:true,textContent:'',value:'',disabled:false,classes:new Set(),classList:{toggle(c,v){const set=elements.get(k).classes;v?set.add(c):set.delete(c);}},removeAttribute(n){delete this[n];},addEventListener(n,fn){this[n]=fn;}});
  return elements.get(k);
}
let calls=0;
const host={sync(){calls++;},getSyncProgress(){return 'null';}};
const context=vm.createContext({window:{EdenHost:host,EdenFilters:require('../web/filter-engine.js'),scrollTo(){}},document:{querySelector:el,querySelectorAll:()=>[],addEventListener(){}},localStorage:{getItem:()=>null,setItem(){}},fetch:()=>new Promise(()=>{}),console,setTimeout:()=>0,clearTimeout(){}});
vm.runInContext(fs.readFileSync('web/app.js','utf8'),context);
const run=code=>vm.runInContext(code,context);
const notify=data=>{context.event=data;run('window.edenSyncProgress(event)');};
assert.equal(el('#sync-progress').hidden,true);
run('sync()');assert.equal(calls,1);assert.equal(el('#sync').disabled,true);assert.equal(el('#sync-stage').textContent,'Verificando atualização');assert.equal(el('#sync-progress-bar').value,undefined);
run('sync()');assert.equal(calls,1);
notify({phase:'manifest'});assert.equal(el('#sync-progress-bar').value,undefined);
notify({phase:'reusing',file:'Conferindo arquivos já instalados'});assert.equal(el('#sync-stage').textContent,'Reaproveitando arquivos locais');assert.match(el('#sync-detail').textContent,/Conferindo/);
notify({phase:'archive'});assert.equal(el('#sync-stage').textContent,'Baixando pacote compactado');assert.equal(el('#sync-progress-bar').value,undefined);
notify({phase:'downloading',bytes:25,totalBytes:100,files:3,totalFiles:10,file:'assets/file.png'});assert.equal(el('#sync-progress-bar').value,25);assert.equal(el('#sync-percent').textContent,'25% dos dados');assert.match(el('#sync-detail').textContent,/3 de 10 arquivos verificados.*assets\/file.png/);
notify({phase:'verifying',bytes:29,totalBytes:100,files:3,totalFiles:10});assert.equal(el('#sync-stage').textContent,'Verificando arquivo');assert.equal(el('#sync-progress-bar').value,29);
notify({phase:'validating',bytes:100,totalBytes:100,files:10,totalFiles:10});assert.equal(el('#sync').disabled,true);assert.equal(el('#sync-stage').textContent,'Validando pacote');
notify({phase:'installing',bytes:100,totalBytes:100});assert.equal(el('#sync').disabled,true);
notify({phase:'installed',bytes:100,totalBytes:100,message:'Atualização instalada com sucesso.'});assert.equal(el('#sync').disabled,false);assert.equal(el('#sync-dismiss').hidden,false);assert.equal(el('#sync-stage').textContent,'Atualização instalada');assert.equal(el('#sync-progress-bar').value,100);
host.getSyncProgress=()=>JSON.stringify({phase:'installed',bytes:200,totalBytes:200,message:'Atualização instalada com sucesso.'});run('restoreNativeSync()');assert.equal(el('#sync-stage').textContent,'Atualização instalada');
el('#sync-dismiss').click();assert.equal(el('#sync-progress').hidden,true);
run('sync()');notify({phase:'error',message:'Atualização não aplicada. A versão local foi preservada.'});assert.equal(el('#sync').disabled,false);assert.equal(el('#sync-progress-bar').hidden,true);assert.equal(el('#sync-percent').textContent,'');assert.match(el('#sync-detail').textContent,/preservada/);
run("window.edenSyncResult('Resultado legado duplicado')");assert.match(el('#sync-detail').textContent,/preservada/);
run('sync()');notify({phase:'current',message:'Você já está na versão mais recente.'});assert.equal(el('#sync-stage').textContent,'Você já está atualizado');
delete host.getSyncProgress;run('sync()');assert.equal(el('#sync-stage').textContent,'Sincronizando atualização');assert.equal(el('#sync-progress-bar').value,undefined);assert.match(el('#sync-detail').textContent,/APK-base 2/);
run("window.edenSyncResult('Você já está na versão mais recente.')");assert.equal(el('#sync').disabled,false);assert.equal(el('#sync-stage').textContent,'Você já está atualizado');
host.sync=()=>{throw Error('bridge');};run('sync()');assert.equal(el('#sync-stage').textContent,'Atualização não aplicada');assert.equal(el('#sync').disabled,false);assert.equal(el('#sync-icon').classes.has('sync-spinning'),false);
console.log('OK: progresso medido, etapas, bloqueio de duplo toque, snapshot nativo, erros, compatibilidade com shell 1 e finalização.');
