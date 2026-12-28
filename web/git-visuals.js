'use strict';
// Only validated repository paths, not arbitrary external URLs. The APK
// verifies each response against the manifest/index and caches it privately.
(function(root){
  const visualPath=/^assets\/(?:mobs|npcs|boards|episode-visuals|items)\/[a-z0-9-]+\.png$|^assets\/maps\/[a-z0-9_]+\.webp$/;
  const keyPattern=/^(?:(?:npc|mob|item)-[1-9]\d{0,8}|map-[a-z0-9_]{1,40})$/;
  const entries=new Map();
  let paths=[],sizes=new Map(),installed=new Set(),verified=new Set(),cached=new Set(),promise=null,busy=false,progress={total:0,done:0,failed:0,running:false};
  function supported(){return root.EdenHost?.supportsGitVisuals?.()===true;}
  function get(kind,id){
    const key=kind+'-'+id;
    return supported()&&keyPattern.test(key)?entries.get(key)||'':'';
  }
  async function read(path){const res=await root.fetch(path,{cache:'no-cache'});if(!res.ok)throw Error('Arquivo Git não disponível.');return res.json();}
  async function status(){
    if(!supported())return;
    try{const result=await read('git-visual-status.json');if(Array.isArray(result.paths))cached=new Set(result.paths.filter(p=>paths.includes(p)));}catch{/* No false coverage. */}
  }
  function load(){
    if(!supported())return Promise.resolve();
    if(!promise)promise=(async()=>{
      const [manifest,index]=await Promise.all([read('manifest.json'),read('git-visuals.json')]);
      if(manifest.schema!==1||index.schema!==1||!Array.isArray(manifest.files)||!Array.isArray(index.images))throw Error('Índice Git inválido.');
      const list=new Set();
      for(const f of manifest.files)if(typeof f.path==='string'&&visualPath.test(f.path)){
        list.add(f.path);sizes.set(f.path,f.size);if(f.deferred!==true)installed.add(f.path);
      }
      for(const [path,row] of Object.entries(root.EdenPackedVisuals||{})){
        if(!visualPath.test(path)||!Array.isArray(row)||!Number.isInteger(row[0])||row[0]<12||row[0]>524288||typeof row[1]!=='string'||list.has(path))throw Error('Grupo visual inválido.');
        list.add(path);sizes.set(path,row[0]);installed.add(path);
      }
      for(const row of index.images){
        if(typeof row.key!=='string'||!keyPattern.test(row.key)||row.path!=='git-visuals/'+row.key+'.png'||entries.has(row.key))throw Error('Imagem Git inválida.');
        entries.set(row.key,row.path);list.add(row.path);sizes.set(row.path,row.size);
      }
      paths=[...list];await status();
    })().catch(()=>{paths=[];entries.clear();sizes.clear();installed.clear();verified.clear();cached.clear();promise=null;});
    return promise;
  }
  function stats(){return {supported:supported(),available:paths.length,installed:installed.size,onDemand:paths.length-installed.size,saved:new Set([...verified,...cached]).size,...progress};}
  async function downloadAll(onProgress=()=>{}){
    if(!supported()||busy)return stats();
    busy=true;
    try{
      await load();progress={total:paths.length,done:0,failed:0,running:true};onProgress(stats());
      // Sequential: do not flood GitHub or consume a burst of mobile data.
      for(const path of paths){
        try{
          const packed=root.EdenPackedVisuals;
          let bytes;
          if(packed&&Object.prototype.hasOwnProperty.call(packed,path)){
            bytes=Uint8Array.from(atob(packed[path][1]),ch=>ch.charCodeAt(0));
          }else{
            const r=await root.fetch(path,{cache:'no-cache'});
            if(!r.ok)throw Error('Imagem indisponível.');
            bytes=new Uint8Array(await r.arrayBuffer());
          }
          const expected=sizes.get(path);
          const png=[137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n),webp=bytes.length>=12&&[82,73,70,70].every((n,i)=>bytes[i]===n)&&[87,69,66,80].every((n,i)=>bytes[i+8]===n);
          if((Number.isInteger(expected)&&bytes.length!==expected)||!(path.endsWith('.webp')?webp:png))throw Error('Imagem inválida.');
          verified.add(path);progress.done++;
        }catch{verified.delete(path);cached.delete(path);progress.failed++;}
        onProgress(stats());
      }
      await status();
    }finally{busy=false;progress.running=false;onProgress(stats());}
    return stats();
  }
  root.EdenGitVisuals=Object.freeze({load,get,stats,downloadAll,supported,status});
})(typeof window!=='undefined'?window:globalThis);
