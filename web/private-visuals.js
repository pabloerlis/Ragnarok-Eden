'use strict';
// Private image packs live in IndexedDB on eden.local. The package updater and
// character backup never touch this store. No remote images or scripts execute.
(function(root){
  const MAX_IMAGE=350000,MAX_PACK=16000000,MAX_TOTAL=24000000,MAX_ENTRIES=1800;
  const KEY=/^(?:(?:npc|mob|item):[1-9]\d{0,8}|map:[a-z0-9_]{1,40}|object:[a-z0-9-]{1,60})$/;
  // These mission objects have a verified quest identity but no stable numeric
  // NPC ID. Only exact registered pairs can be imported, without fake IDs.
  const OBJECT_SOURCES=Object.freeze({
    'alberta-caixas-antigas':'https://ragnaplace.com/pt/ro/wiki/browiki/Miss%C3%A3o_Regional_de_Alberta',
    'alberta-objeto-suspeito':'https://ragnaplace.com/pt/ro/wiki/browiki/Miss%C3%A3o_Regional_de_Alberta',
    'payon-poco':'https://ragnaplace.com/en/ro/wiki/browiki/Miss%C3%A3o_Regional_de_Payon'
  });
  const cache=new Map(),bundled=new Map(),encrypted=new Map();
  let encryptedStatus="unsupported",encryptedProblem="",encryptedGeneration=0;
  let bundleProblem='';
  let dbPromise=null,loadPromise=null,ready=false,problem='',busy=false;
  const fail=message=>{throw Error(message);};
  // A database link identifies the entity, while provenance identifies the
  // actual raster supplied by the user. Neither URL is ever fetched here.
  function sourceMatches(key,source){
    if(typeof key!=='string'||!KEY.test(key)||typeof source!=='string'||source.length>1024||/\s/.test(source))return false;
    const [kind,id]=key.split(':');
    if(kind==='object')return Object.prototype.hasOwnProperty.call(OBJECT_SOURCES,id)&&OBJECT_SOURCES[id]===source;
    if(kind==='map'){
      const ragnaMap=new RegExp('^https://ragnaplace\\.com/(?:(?:pt|en|es|de|zh-s|zh-t|ja)/ro/latam|pt/laro-pt)/map/'+id+'(?:/[a-z0-9-]+)?/?$');
      return ragnaMap.test(source)||source==='https://latamro.com/mapa/'+id||source==='https://latamro.com/mapa/'+id+'/';
    }
    const ragna=new RegExp('^https://ragnaplace\\.com/(?:pt|en|es|de|zh-s|zh-t|ja)/ro/latam/'+kind+'/'+id+'(?:/[a-z0-9-]+)?/?$');
    return ragna.test(source)||(kind==='mob'&&(source==='https://latamro.com/monstro/'+id+'/'||source==='https://latamro.com/monstro/'+id));
  }
  function imageSourceValid(url){
    return typeof url==='string'&&url.length<=1024&&!/\s/.test(url)&&/^https:\/\/(?:(?:render|game)\.ragnaplace\.com|latamro\.com)\/[^\s<>"']+$/.test(url);
  }
  function localProvenance(p){
    // Do not retain directory paths or arbitrary objects from uploaded JSON.
    if(!p||typeof p!=='object'||Array.isArray(p)||p.type!=='local'||p.confirmed!==true||
      typeof p.filename!=='string'||!p.filename.trim()||p.filename.length>180||
      /[\\/\x00-\x1f\x7f]/.test(p.filename)||p.filename.trim()==='.'||p.filename.trim()==='..'||
      typeof p.description!=='string'||!p.description.trim()||p.description.length>300||
      /[\x00-\x1f\x7f]/.test(p.description))fail('Procedência do arquivo local inválida.');
    return {type:'local',filename:p.filename.trim(),description:p.description.trim(),confirmed:true};
  }
  function validateRecord(row){
    if(!row||typeof row!=='object'||typeof row.key!=='string'||!KEY.test(row.key)||typeof row.name!=='string'||!row.name.trim()||row.name.length>160)fail('Identificação de imagem inválida.');
    if(!sourceMatches(row.key,row.source))fail('A ficha não corresponde ao ID '+row.key+'.');
    let origin;
    if(row.provenance!==undefined){
      if(row.imageSource!==undefined)fail('Escolha uma única procedência para a imagem.');
      origin={provenance:localProvenance(row.provenance)};
    }else{
      if(!imageSourceValid(row.imageSource))fail('Origem da imagem inválida.');
      origin={imageSource:row.imageSource};
    }
    if(typeof row.data!=='string'||row.data.length<20||row.data.length>MAX_IMAGE||row.data.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(row.data))fail('Imagem inválida ou muito grande: '+row.key+'.');
    const bytes=atob(row.data.slice(0,32));
    const b=i=>bytes.charCodeAt(i);
    // Allow only raster formats and require their actual file signature.
    const png=b(0)===137&&bytes.slice(1,4)==='PNG'&&bytes.slice(4,8)==='\r\n\x1a\n';
    const jpg=b(0)===255&&b(1)===216&&b(2)===255;
    const gif=bytes.startsWith('GIF87a')||bytes.startsWith('GIF89a');
    const webp=bytes.startsWith('RIFF')&&bytes.slice(8,12)==='WEBP';
    const mime=png?'image/png':jpg?'image/jpeg':gif?'image/gif':webp?'image/webp':'';
    if(!mime||mime!==row.mime)fail('Formato de imagem incompatível: '+row.key+'.');
    return {key:row.key,name:row.name,source:row.source,...origin,mime,data:row.data};
  }
  function parse(text){
    if(typeof text!=='string'||text.length>MAX_PACK)fail('Pacote de imagens muito grande.');
    let raw;try{raw=JSON.parse(text);}catch{fail('JSON de imagens inválido ou incompleto.');}
    if(raw?.schema!==1||!Array.isArray(raw.images)||raw.images.length<1||raw.images.length>MAX_ENTRIES)fail('Pacote incompatível.');
    const unique=new Set(),rows=raw.images.map(v=>{const r=validateRecord(v);if(unique.has(r.key))fail('ID duplicado: '+r.key+'.');unique.add(r.key);return r;});
    return rows;
  }
  // Published visual bundles are part of the same integrity-checked local web
  // package. They are read directly from eden.local, never from external hosts.
  // The personal standalone export can provide a private pack without publishing it.
  function parseBundle(text,personal=false){
    if(typeof text!=='string'||text.length>8000000)fail('Pacote incorporado acima do limite.');
    let raw;try{raw=JSON.parse(text);}catch{fail('Pacote incorporado inválido.');}
    if(raw?.schema!==1||!Array.isArray(raw.images))fail('Pacote incorporado incompatível.');
    if(!raw.images.length)return [];
    if(!personal&&raw.images.some(r=>typeof r?.permission!=='string'||!r.permission.trim()||r.permission.length>500))fail('Imagem incorporada sem registro de autorização.');
    return parse(text);
  }
  async function loadBundle(){
    if(typeof root.fetch!=='function')return;
    try{
      const res=await root.fetch('visual-bundle.json',{cache:'no-cache'});
      if(!res.ok)fail('Pacote visual incorporado indisponível.');
      const rows=parseBundle(await res.text(),root.EdenPersonalOffline===true);
      // Do not report unreadable images as available.
      for(let i=0;i<rows.length;i+=12)await Promise.all(rows.slice(i,i+12).map(inspectImage));
      for(const row of rows)bundled.set(row.key,row);
    }catch(e){bundleProblem=e.message;}
  }
  // The private RSA key stays in the native vault. Only authenticated
  // plaintext for this local envelope enters the display cache (never IndexedDB).
  async function reloadEncrypted(){
    const generation=++encryptedGeneration,host=root.EdenHost;
    encrypted.clear();encryptedProblem='';
    if(typeof host?.decryptVisualBundle!=='function'){encryptedStatus='unsupported';return stats();}
    try{
      const result=JSON.parse(host.decryptVisualBundle());
      if(!['empty','locked','ready','error'].includes(result?.status))fail('Resposta do pacote criptografado inválida.');
      encryptedStatus=result.status;
      if(result.status==='error')fail('Não foi possível abrir o pacote criptografado. Verifique a chave.');
      if(result.status==='ready'){
        // Publication permission remains mandatory for encrypted bundles.
        const rows=parseBundle(result.text);
        for(let i=0;i<rows.length;i+=12)await Promise.all(rows.slice(i,i+12).map(inspectImage));
        if(generation===encryptedGeneration)for(const row of rows)encrypted.set(row.key,row);
      }
    }catch(e){if(generation===encryptedGeneration){encrypted.clear();encryptedStatus='error';encryptedProblem=e.message;}}
    return stats();
  }
  function openStore(){
    if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
      if(!root.indexedDB){reject(Error('Armazenamento de imagens indisponível.'));return;}
      const request=root.indexedDB.open('eden.visuals.v1',1);
      request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('images'))request.result.createObjectStore('images',{keyPath:'key'});};
      request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(Error('Não foi possível abrir o armazenamento de imagens.'));
      request.onblocked=()=>reject(Error('Feche outras janelas do guia e tente novamente.'));
    });
    return dbPromise;
  }
  function readAll(db){return new Promise((resolve,reject)=>{const tx=db.transaction('images','readonly'),req=tx.objectStore('images').getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(Error('Falha ao carregar imagens privadas.'));tx.onabort=()=>reject(Error('Falha ao carregar imagens privadas.'));});}
  function load(){
    if(!loadPromise)loadPromise=(async()=>{
    const bundleTask=loadBundle(),encryptedTask=reloadEncrypted();
    try{
      const rows=await readAll(await openStore());
      for(const r of rows){try{const v=validateRecord(r);cache.set(v.key,v);}catch{/* Ignore legacy corrupt records rather than display them. */}}
      ready=true;problem='';
    }catch(e){problem=e.message;ready=true;}await Promise.all([bundleTask,encryptedTask]);return stats();})();
    return loadPromise;
  }
  function inspectImage(row){return new Promise((resolve,reject)=>{
    const img=new root.Image();let settled=false;
    const finish=(ok)=>{if(settled)return;settled=true;root.clearTimeout(timer);ok?resolve():reject(Error('Imagem ilegível ou dimensões inválidas: '+row.key+'.'));};
    const timer=root.setTimeout(()=>finish(false),8000);
    img.onload=()=>finish(img.naturalWidth>0&&img.naturalHeight>0&&img.naturalWidth<=1024&&img.naturalHeight<=1024);
    img.onerror=()=>finish(false);img.src='data:'+row.mime+';base64,'+row.data;
  });}
  async function readLocalFile(file){
    if(!file||typeof file.arrayBuffer!=='function'||!Number.isInteger(file.size)||file.size<12||file.size>Math.floor(MAX_IMAGE*3/4))fail('Arquivo fora do limite de tamanho das imagens.');
    const bytes=new Uint8Array(await file.arrayBuffer());
    if(bytes.length!==file.size)fail('Não foi possível ler a imagem completa.');
    const ascii=(start,count)=>String.fromCharCode(...bytes.slice(start,start+count));
    const mime=bytes[0]===137&&ascii(1,3)==='PNG'&&ascii(4,4)==='\r\n\x1a\n'?'image/png':
      bytes[0]===255&&bytes[1]===216&&bytes[2]===255?'image/jpeg':
      ['GIF87a','GIF89a'].includes(ascii(0,6))?'image/gif':
      ascii(0,4)==='RIFF'&&ascii(8,4)==='WEBP'?'image/webp':'';
    if(!mime)fail('Formato raster inválido.');
    let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.slice(i,i+8192));
    const data=btoa(binary);
    if(data.length>MAX_IMAGE)fail('Imagem acima do limite de armazenamento.');
    await inspectImage({key:'arquivo local',mime,data});
    return {mime,data,filename:file.name};
  }
  // Collect only entities that already have an exact database identity in
  // the downloaded catalog. Repeated locations and episode entries share IDs.
  function references(catalog,episodes){
    const records=new Map();
    function add(kind,id,name,source){
      const key=kind+':'+id;
      if(typeof name!=='string'||!name.trim()||name.length>160||!sourceMatches(key,source))return;
      const old=records.get(key);
      if(old){if(!old.names.includes(name))old.names.push(name);return;}
      records.set(key,{key,kind,id,name,source,names:[name]});
    }
    for(const r of Object.values(catalog?.npcReferences||{}))add('npc',r.id,r.name,r.url);
    for(const [id,r] of Object.entries(catalog?.regionalObjectReferences||{}))add('object',id,r.name,r.source);
    for(const r of Object.values(catalog?.boardReferences||{}))add('npc',r.id,r.name,r.url);
    for(const [name,r] of Object.entries(catalog?.monsterReferences||{}))add('mob',r.id,name,r.url);
    for(const [name,r] of Object.entries(catalog?.itemReferences||{}))add('item',r.id,name,r.url);
    for(const q of catalog?.quests||[])for(const r of q.rewardItems||[])add('item',r.id,r.name,'https://ragnaplace.com/pt/ro/latam/item/'+r.id);
    // Map codes are exact identifiers too. Preserve the catalogue's existing
    // source when compatible, otherwise use a canonical database reference.
    const mapCodes=new Set([...(catalog?.quests||[]).flatMap(q=>q.maps||[]),...(catalog?.standaloneAccesses||[]).flatMap(a=>[...(a.maps||[]),a.navi?.split(' ')[0],...(a.steps||[]).flatMap(s=>(s.navi||[]).map(c=>c.split(' ')[0]))]).filter(Boolean)]);
    for(const code of mapCodes){
      if(!/^([a-z0-9_]{1,40})$/.test(code))continue;
      const key='map:'+code,source=catalog?.mapLinks?.[code];
      add('map',code,catalog?.mapLabels?.[code]||code,sourceMatches(key,source)?source:'https://latamro.com/mapa/'+code+'/');
    }
    for(const a of [...(catalog?.quests||[]).map(q=>q.access),...(catalog?.standaloneAccesses||[])])for(const r of a?.visuals||[])add(r.kind,r.id,r.name,r.url);
    for(const r of Object.values(catalog?.illusionMonsterDrops||{}))for(const v of [...r.entries,...r.mvp])add('item',v.id,v.name,'https://ragnaplace.com/pt/ro/latam/item/'+v.id);
    for(const ms of Object.values(catalog?.illusionMapDrops||{}))for(const r of Object.values(ms))for(const v of r.entries)add('item',v.id,v.name,'https://ragnaplace.com/pt/ro/latam/item/'+v.id);
    for(const p of Object.values(catalog?.boardMapMonsters||{}))for(const v of p.entries||[])add('mob',v.id,v.name,v.idSource);
    for(const p of Object.values(catalog?.illusionMapPopulations||{}))for(const v of p.entries||[])add('mob',v.id,v.name,'https://latamro.com/monstro/'+v.id+'/');
    for(const bs of Object.values(catalog?.illusionSpecialBosses||{}))for(const b of bs){add('mob',b.id,b.name,'https://latamro.com/monstro/'+b.id+'/');for(const v of [...b.drops.entries,...b.drops.mvp,...b.mapDrops.entries])add('item',v.id,v.name,'https://ragnaplace.com/pt/ro/latam/item/'+v.id);}
    for(const e of episodes?.episodes||[]){
      const entries=[...(e.main||[]).flatMap(p=>p.steps||[]),...(e.side||[]).flatMap(p=>p.steps||[]),...(e.daily||[]),...(e.equipment||[])];
      for(const entry of entries)for(const r of entry.visuals||[])add(r.kind,r.id,r.name,r.url);
    }
    const league=episodes?.league;
    if(league){
      add('item',league.coin.itemId,league.coin.name,league.coin.source);
      for(const q of league.missions||[])for(const t of q.targets||[])if(t.mobId)add('mob',t.mobId,t.name,t.source);
    }
    return [...records.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')||a.key.localeCompare(b.key));
  }
  function write(db,rows,clear=false){return new Promise((resolve,reject)=>{
    const tx=db.transaction('images','readwrite'),store=tx.objectStore('images');
    tx.oncomplete=()=>resolve();tx.onerror=()=>reject(Error('Falha ao salvar o pacote de imagens.'));tx.onabort=()=>reject(Error('Nenhuma imagem foi alterada; armazenamento indisponível.'));
    try{if(clear)store.clear();else for(const row of rows)store.put(row);}catch(e){tx.abort();reject(e);}
  });}
  async function importPack(text,onProgress=()=>{}){
    if(busy)fail('Já existe uma importação em andamento.');
    busy=true;
    try{
      await load();if(problem)fail(problem);
      const rows=parse(text),merged=new Map(cache);
      for(const row of rows)merged.set(row.key,row);
      if(merged.size>MAX_ENTRIES||[...merged.values()].reduce((n,r)=>n+r.data.length,0)>MAX_TOTAL)fail('Limite local de imagens atingido.');
      let checked=0;
      for(let i=0;i<rows.length;i+=12){await Promise.all(rows.slice(i,i+12).map(inspectImage));checked=Math.min(i+12,rows.length);onProgress(checked,rows.length);}
      await write(await openStore(),rows);
      let added=0;for(const r of rows){if(!cache.has(r.key))added++;cache.set(r.key,r);}
      return {added,replaced:rows.length-added,total:cache.size};
    }finally{busy=false;}
  }
  async function clear(){
    if(busy)fail('Aguarde a importação.');
    busy=true;try{await load();if(problem)fail(problem);await write(await openStore(),[],true);cache.clear();}finally{busy=false;}
  }
  function get(kind,id){
    const row=cache.get(kind+':'+id)||encrypted.get(kind+':'+id)||bundled.get(kind+':'+id);
    return row?'data:'+row.mime+';base64,'+row.data:'';
  }
  function stats(){const counts={npc:0,mob:0,item:0,map:0,object:0};let local=0;for(const [k,row] of cache){counts[k.split(':')[0]]++;if(row.provenance?.type==='local')local++;}const all=new Set([...cache.keys(),...bundled.keys(),...encrypted.keys()]),availableCounts={npc:0,mob:0,item:0,map:0,object:0};for(const key of all)availableCounts[key.split(':')[0]]++;return {ready,problem,bundleProblem,encryptedStatus,encryptedProblem,encrypted:encrypted.size,total:cache.size,bundled:bundled.size,available:all.size,availableCounts,counts,local};}
  root.EdenVisuals=Object.freeze({load,reloadEncrypted,importPack,clear,get,stats,parse,parseBundle,validateRecord,sourceMatches,imageSourceValid,readLocalFile,references});
})(typeof window!=='undefined'?window:globalThis);
