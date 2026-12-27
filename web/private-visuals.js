'use strict';
// Private image packs live in IndexedDB on eden.local. The package updater and
// character backup never touch this store. No remote images or scripts execute.
(function(root){
  const MAX_IMAGE=350000,MAX_PACK=16000000,MAX_TOTAL=24000000,MAX_ENTRIES=1800;
  const KEY=/^(npc|mob|item):([1-9]\d{0,8})$/;
  const cache=new Map();
  let dbPromise=null,loadPromise=null,ready=false,problem='',busy=false;
  const fail=message=>{throw Error(message);};
  function validateRecord(row){
    if(!row||typeof row!=='object'||!KEY.test(row.key)||typeof row.name!=='string'||!row.name.trim()||row.name.length>160)fail('Identificação de imagem inválida.');
    const [kind,id]=row.key.split(':');
    if(typeof row.source!=='string'||!new RegExp('^https://ragnaplace\\.com/(?:pt|en|es|de|zh-s|zh-t|ja)/ro/latam/'+kind+'/'+id+'(?:/[a-z0-9-]+)?/?$').test(row.source))fail('A ficha não corresponde ao ID '+row.key+'.');
    if(typeof row.imageSource!=='string'||!/^https:\/\/(?:render|game)\.ragnaplace\.com\/[^\s<>"']+$/.test(row.imageSource)||row.imageSource.length>1024)fail('Origem da imagem inválida.');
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
    return {key:row.key,name:row.name,source:row.source,imageSource:row.imageSource,mime,data:row.data};
  }
  function parse(text){
    if(typeof text!=='string'||text.length>MAX_PACK)fail('Pacote de imagens muito grande.');
    let raw;try{raw=JSON.parse(text);}catch{fail('JSON de imagens inválido ou incompleto.');}
    if(raw?.schema!==1||!Array.isArray(raw.images)||raw.images.length<1||raw.images.length>MAX_ENTRIES)fail('Pacote incompatível.');
    const unique=new Set(),rows=raw.images.map(v=>{const r=validateRecord(v);if(unique.has(r.key))fail('ID duplicado: '+r.key+'.');unique.add(r.key);return r;});
    return rows;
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
    if(!loadPromise)loadPromise=(async()=>{try{
      const rows=await readAll(await openStore());
      for(const r of rows){try{const v=validateRecord(r);cache.set(v.key,v);}catch{/* Ignore legacy corrupt records rather than display them. */}}
      ready=true;problem='';
    }catch(e){problem=e.message;ready=true;}return stats();})();
    return loadPromise;
  }
  function inspectImage(row){return new Promise((resolve,reject)=>{
    const img=new root.Image();let settled=false;
    const finish=(ok)=>{if(settled)return;settled=true;root.clearTimeout(timer);ok?resolve():reject(Error('Imagem ilegível ou dimensões inválidas: '+row.key+'.'));};
    const timer=root.setTimeout(()=>finish(false),8000);
    img.onload=()=>finish(img.naturalWidth>0&&img.naturalHeight>0&&img.naturalWidth<=1024&&img.naturalHeight<=1024);
    img.onerror=()=>finish(false);img.src='data:'+row.mime+';base64,'+row.data;
  });}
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
    const row=cache.get(kind+':'+id);
    return row?'data:'+row.mime+';base64,'+row.data:'';
  }
  function stats(){const counts={npc:0,mob:0,item:0};for(const k of cache.keys())counts[k.split(':')[0]]++;return {ready,problem,total:cache.size,counts};}
  root.EdenVisuals=Object.freeze({load,importPack,clear,get,stats,parse,validateRecord});
})(typeof window!=='undefined'?window:globalThis);
