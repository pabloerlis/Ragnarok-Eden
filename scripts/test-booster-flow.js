'use strict';
// Offline integration of the guide screen with existing per-character route state.
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const catalog=JSON.parse(fs.readFileSync('web/quests.json','utf8'));
const guideData=JSON.parse(fs.readFileSync('web/booster-guides.json','utf8'));
const engine=require('../web/booster-engine.js');
const elements=new Map(), saved={}, events={};
function element(k){
  if(!elements.has(k))elements.set(k,{innerHTML:'',textContent:'',value:'',hidden:true,classList:{toggle(){}},addEventListener(){},focus(){},showModal(){},close(){}});
  return elements.get(k);
}
const context=vm.createContext({
  document:{querySelector:element,querySelectorAll:()=>[],addEventListener(k,cb){events[k]=cb;}},
  localStorage:{getItem:k=>saved[k],setItem:(k,v)=>saved[k]=v},
  fetch:async(path)=>({ok:true,json:async()=>path==='booster-guides.json'?guideData:catalog}),
  window:{scrollTo(){},EdenFilters:require('../web/filter-engine.js'),EdenBooster:engine},
  console,setTimeout:()=>0,clearTimeout:()=>{},confirm:()=>true
});
for(const f of ['web/map-sprites.js','web/monster-sprites.js'])vm.runInContext(fs.readFileSync(f,'utf8'),context);
vm.runInContext(fs.readFileSync('web/booster-ui.js','utf8'),context);
vm.runInContext(fs.readFileSync('web/app.js','utf8'),context);
const run=code=>vm.runInContext(code,context);
const click=(action,data={})=>events.click({target:{closest:()=>({dataset:{action,...data}})}});
const plain=expr=>JSON.parse(run('JSON.stringify('+expr+')'));
setImmediate(()=>{
  assert.ok(engine.validateData(guideData).valid);
  assert.equal(run('db.quests.length'),catalog.quests.length);
  assert.ok(run("catalogTools().includes('Guias de evolução')"));
  events.click({target:{closest:()=>({dataset:{view:'guides'}})}});
  setImmediate(()=>{
    assert.ok(run("boosterPage().includes('Guardião Imperial')"));
    const guide=guideData.guides[0];
    const visualStage=guide.stages.find(s=>s.maps.some(m=>m.code==='pay_fild08'));
    context.guideFixture=guide;context.stageFixture=visualStage;
    const visual=run('boosterRoute(guideFixture,stageFixture)');
    assert.match(visual,/assets\/maps\/pay_fild08.webp/);
    assert.match(visual,/class="compact-objective"/);
    assert.match(visual,/assets\/mobs\//);

    assert.equal(guide.stages[0].minLevel,1);assert.equal(guide.stages.at(-1).maxLevel,240);
    for(let n=1;n<=240;n++)assert.equal(engine.filterStages(guide,{level:n}).length,1,'coverage '+n);
    click('booster-open',{id:guide.id});
    assert.equal(run('boosterStage(boosterGuide()).minLevel'),engine.filterStages(guide,{level:100})[0].minLevel);
    assert.equal(run('boosterTab'),'build');
    assert.ok(run("boosterPage().includes('Guardião Real (RG)')"));
    assert.ok(run("boosterPage().includes('INT 120')"));
    assert.ok(run("boosterPage().includes('Luz da Criação 10')"));
    click('booster-tab',{key:'route'});
    assert.ok(run("boosterPage().includes('Faixa atual')"));
    const old=plain('profile()');
    click('booster-next');assert.equal(run('profile().level'),old.level);assert.equal(run('boosterTab'),'route');
    assert.notEqual(run('boosterStage(boosterGuide()).id'),engine.filterStages(guide,{level:100})[0].id);
    click('booster-current');assert.equal(run('boosterStage(boosterGuide()).id'),engine.filterStages(guide,{level:100})[0].id);
    for(const tab of ['build','equipment','tips','route']){click('booster-tab',{key:tab});assert.equal(run('boosterTab'),tab);assert.ok(run("boosterPage().includes('booster-panel')"));}
    const stage=guide.stages.find(s=>engine.mapQuests(s,catalog,{level:s.minLevel}).some(m=>m.eligible.length));
    assert.ok(stage,'at least one stage must have documented associated missions');
    const row=engine.mapQuests(stage,catalog,{level:stage.minLevel}).find(m=>m.eligible.length);
    run('changeLevel('+stage.minLevel+')');
    assert.equal(run('boosterStage(boosterGuide()).id'),stage.id);
    assert.ok(run('boosterPage().includes('+JSON.stringify('Missões no mesmo mapa')+')'));
    const first=row.eligible[0], second=row.eligible[1];
    const progressBefore=plain('profile().progress');
    click('booster-add-one',{key:row.code,id:first.id});
    assert.equal(run('status(db.quests.find(q=>q.id==='+JSON.stringify(first.id)+'))'),'working');
    run('setEntry(db.quests.find(q=>q.id==='+JSON.stringify(first.id)+'),e=>{e.checks=[0]})');
    const tracked=plain('profile().progress['+JSON.stringify(first.id)+']');
    click('booster-add-map',{key:row.code});
    assert.deepEqual(plain('profile().progress['+JSON.stringify(first.id)+']'),tracked);
    if(second)assert.equal(run('status(db.quests.find(q=>q.id==='+JSON.stringify(second.id)+'))'),'working');
    assert.equal(Object.keys(plain('profile().progress')).length,Object.keys(progressBefore).length+row.eligible.length);
    const before=plain('profile().progress');click('booster-add-map',{key:row.code});
    assert.deepEqual(plain('profile().progress'),before);
    click('booster-add-one',{key:'false_map',id:catalog.quests[0].id});assert.deepEqual(plain('profile().progress'),before);
    run('changeLevel(300)');assert.ok(run("boosterPage().includes('Fora da faixa do guia')"));
    click('booster-back');assert.ok(run("boosterPage().includes('Escolha sua classe')"));
    assert.ok(run("typeof localStorage.getItem('eden.state.v1')==='string'"));
    console.log('OK: guia, níveis 1–240, abas, seleção de etapa, catálogo associado, lote idempotente, progresso preservado e nível fora do guia.');
  });
});
