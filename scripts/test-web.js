// Lightweight offline unit test of the application state/rendering logic.
const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
const data = JSON.parse(fs.readFileSync("web/quests.json","utf8"));
// The offline pack validates signature, type, exact LATAM ID, and unique keys.
const visualSandbox=vm.createContext({window:{},atob});
vm.runInContext(fs.readFileSync("web/private-visuals.js","utf8"),visualSandbox);
const visuals=visualSandbox.window.EdenVisuals;
const visualRow={key:'mob:1310',name:'Fixture',source:'https://ragnaplace.com/pt/ro/latam/mob/1310',imageSource:'https://render.ragnaplace.com/test-fixture.png',mime:'image/png',data:fs.readFileSync('web/assets/mobs/majoruros.png').toString('base64')};
const visualPack=(images)=>JSON.stringify({schema:1,images});
assert.equal(visuals.parse(visualPack([visualRow]))[0].key,'mob:1310');
const mapRow={...visualRow,key:'map:iz_dun02',name:'Mapa de teste',source:'https://latamro.com/mapa/iz_dun02/'};
assert.equal(visuals.parse(visualPack([mapRow]))[0].key,'map:iz_dun02');
assert.equal(visuals.parseBundle(visualPack([{...mapRow,permission:'Original synthetic test fixture'}]))[0].key,'map:iz_dun02');
assert.throws(()=>visuals.parse(visualPack([{...mapRow,source:'https://latamro.com/mapa/pay_dun00/'}])),/corresponde/);
assert.throws(()=>visuals.parse(visualPack([{...mapRow,key:'map:../iz_dun02'}])),/Identificação/);
assert.throws(()=>visuals.parse(visualPack([{...mapRow,source:'https://latamro.com.evil.example/mapa/iz_dun02/'}])),/corresponde/);

assert.equal(visuals.parseBundle(visualPack([])).length,0);
assert.throws(()=>visuals.parseBundle(visualPack([visualRow])),/autorização/);
assert.equal(visuals.parseBundle(visualPack([{...visualRow,permission:'Imagem sintética de teste'}]))[0].key,'mob:1310');
assert.equal(visuals.parseBundle(visualPack([visualRow]),true)[0].key,'mob:1310');
assert.throws(()=>visuals.parseBundle(visualPack([visualRow,visualRow]),true),/duplicado/);

assert.throws(()=>visuals.parse(visualPack([visualRow,visualRow])),/duplicado/);
assert.throws(()=>visuals.parse(visualPack([{...visualRow,source:'https://ragnaplace.com/pt/ro/latam/mob/1311'}])),/corresponde/);
assert.throws(()=>visuals.parse(visualPack([{...visualRow,mime:'image/svg+xml'}])),/Formato/);
assert.throws(()=>visuals.parse(visualPack([{...visualRow,imageSource:'https://example.com/test.png'}])),/Origem/);
assert.throws(()=>visuals.parse(visualPack([{...visualRow,data:'AAAA'.repeat(100)}])),/Formato/);
// 1.22.1: an exact Database LATAM monster ID and explicit local provenance.
const latamRow={...visualRow,source:'https://latamro.com/monstro/1310/',imageSource:'https://latamro.com/fixture.png'};
assert.equal(visuals.parse(visualPack([latamRow]))[0].source,latamRow.source);
assert.throws(()=>visuals.parse(visualPack([{...latamRow,source:'https://latamro.com/monstro/1311/'}])),/corresponde/);
assert.throws(()=>visuals.parse(visualPack([{...latamRow,key:'npc:1310'}])),/corresponde/);
assert.throws(()=>visuals.parse(visualPack([{...latamRow,source:'https://latamro.com.evil.example/monstro/1310/'}])),/corresponde/);
assert.throws(()=>visuals.parse(visualPack([{...latamRow,source:'https://latamro.com/monstro/1310/?x=1'}])),/corresponde/);
assert.throws(()=>visuals.parse(visualPack([{...visualRow,source:visualRow.source+'\n'}])),/corresponde/);
const localRow={...latamRow,provenance:{type:'local',filename:'captura.png',description:'captura própria de teste',confirmed:true}};
delete localRow.imageSource;
const objectRow={...localRow,key:'object:payon-poco',name:'Poço',source:data.regionalObjectReferences['payon-poco'].source};
assert.equal(visuals.parse(visualPack([objectRow]))[0].key,'object:payon-poco');
assert.throws(()=>visuals.parse(visualPack([{...objectRow,key:'object:inventado'}])),/corresponde/);
assert.throws(()=>visuals.parse(visualPack([{...objectRow,source:data.regionalObjectReferences['alberta-objeto-suspeito'].source}])),/corresponde/);
const acceptedLocal=visuals.parse(visualPack([localRow]))[0];
assert.equal(acceptedLocal.provenance.filename,'captura.png');
assert.equal(acceptedLocal.provenance.description,'captura própria de teste');
assert.equal(acceptedLocal.imageSource,undefined);
assert.throws(()=>visuals.parse(visualPack([{...localRow,imageSource:visualRow.imageSource}])),/única procedência/);
for(const patch of [{confirmed:false},{filename:'C:\\Users\\capture.png'},{filename:'../captura.png'},{filename:' .. '},{description:''},{description:'x'.repeat(301)},{type:'remote'}]){
  assert.throws(()=>visuals.parse(visualPack([{...localRow,provenance:{...localRow.provenance,...patch}}])),/Procedência/);
}
assert.throws(()=>visuals.parse(visualPack([{...localRow,mime:'image/svg+xml'}])),/Formato/);
assert.throws(()=>visuals.parse(visualPack([{...localRow,key:['mob:1310']} ])),/Identificação/);
assert.throws(()=>visuals.parse(visualPack([visualRow,localRow])),/duplicado/);
assert.throws(()=>visuals.parse(visualPack([{...latamRow,imageSource:'https://latamro.com.evil.example/a.png'}])),/Origem/);
const episodeData=JSON.parse(fs.readFileSync('web/episodes.json','utf8'));
const knownRefs=visuals.references(data,episodeData),knownKeys=new Set(knownRefs.map(r=>r.key));
assert.equal(knownRefs.length,knownKeys.size);
for(const id of Object.keys(data.regionalObjectReferences))assert.ok(knownKeys.has("object:"+id));
for(const q of data.quests)for(const m of q.maps)assert.ok(knownKeys.has("map:"+m),m);
for(const [name,r] of Object.entries(data.monsterReferences))assert.ok(knownKeys.has('mob:'+r.id),name);
for(const r of Object.values(data.itemReferences))assert.ok(knownKeys.has('item:'+r.id));
for(const k of ['npc:5243','item:2707','item:7160','item:7027','mob:1406'])assert.ok(knownKeys.has(k),k);
for(const k of ['npc:1512','npc:1520','npc:1513','npc:1521','npc:496','npc:497','npc:498','npc:499','npc:500','npc:501','npc:1770','npc:1771','npc:2678'])assert.ok(knownKeys.has(k),k);
assert.ok(knownKeys.has('npc:6198'));assert.ok(!knownKeys.has('npc:3023'));
assert.ok(knownKeys.has('npc:4541'));assert.ok(knownKeys.has('item:6919'));
for(const k of ['npc:129','npc:7573','npc:7574','npc:7575','npc:7576','npc:7578','npc:7579','mob:3800','mob:3801','mob:3802','mob:3803','item:7564','item:25271','map:tur_d03_i','map:tur_d04_i','map:alberta'])assert.ok(knownKeys.has(k),k);
const audit=JSON.parse(fs.readFileSync('docs/inventario-visual-lote-02.json','utf8'));
assert.equal(audit.pending.length,339);
assert.equal(audit.pending.filter(r=>r.sources.some(s=>visuals.sourceMatches(r.key,s))).length,339);
assert.equal(visuals.get('mob',1310),'');

const elements = new Map();
function element(k) {
  if (!elements.has(k)) elements.set(k,{innerHTML:"",textContent:"",value:"",hidden:true,classList:{toggle(){}},addEventListener(){},showModal(){},close(){}});
  return elements.get(k);
}
const store = {};
const handlers={};
const context = vm.createContext({
   document:{querySelector:element,querySelectorAll:()=>[],addEventListener(name,fn){if(name==='click'||name==='change'||name==='input')handlers[name]=fn;}},
   localStorage:{getItem:k=>store[k],setItem:(k,v)=>store[k]=v},
   fetch:async()=>({ok:true,json:async()=>data}),
   window:{scrollTo(){},addEventListener(name,fn){handlers['window-'+name]=fn;},EdenFilters:require('../web/filter-engine.js')}, console, setTimeout:()=>0,clearTimeout:()=>{},confirm:()=>true
});
vm.runInContext(fs.readFileSync("web/map-sprites.js","utf8"),context);
vm.runInContext(fs.readFileSync("web/app.js","utf8"),context);
setImmediate(()=>{
  const run=code=>vm.runInContext(code,context);
  assert.equal(run("db.quests.length"),data.quests.length);
  const qid='100-110-100-monstro-das-neves', heartId='100-110-100-minhas-bebidas-geladas', titanId='100-110-100-cristais-sao-duros';
  assert.equal(Object.values(data.elementalDamage.rows).reduce((sum,levels)=>sum+Object.keys(levels).length,0),40);
  const yetiCombat=run("monsterCombatInfo({action:'caçar',target:'Yeti'})");
  assert.equal(yetiCombat.element,'Água');
  assert.equal(yetiCombat.level,2);
  assert.equal(yetiCombat.max,175);
  assert.equal(yetiCombat.best[0].attack,'Vento');
  assert.equal(yetiCombat.immune[0].attack,'Água');
  assert.equal(yetiCombat.attacks.find(x=>x.attack==='Fogo').value,80);
  assert.equal(yetiCombat.stats.hp,14227);
  assert.equal(run("monsterCombatInfo({action:'caçar',target:'Monstros do mapa',anyMonster:true})"),null);
  assert.equal(run("monsterCombatInfo({action:'caçar',target:'Monstro não catalogado'}).attacks.length"),0);
  assert.equal(run("monsterCombatInfo({action:'caçar',target:'Yeti',element:'Fogo',elementLevel:2}).stats"),null);
  assert.match(run("monsterCombatCard({action:'caçar',target:'Yeti'})"),/Melhor dano: Vento · 175%/);
  assert.match(run("monsterCombatCard({action:'caçar',target:'Yeti'})"),/Imune: Água/);
  assert.match(run("monsterCombatCard({action:'caçar',target:'Yeti'})"),/Resiste: Fogo 80%/);
  assert.match(run("monsterCombatCard({action:'caçar',target:'Yeti'})"),/Fraco · \+75%/);
  assert.match(run("monsterCombatCard({action:'caçar',target:'Yeti'})"),/Resistente · -20%/);
  assert.equal(Object.keys(data.monsterProfiles).length,345);
  assert.equal(data.monsterProfiles['Magmaring'].id,1836);
  assert.equal(data.monsterProfiles['Chifres Duplos'].id,2084);
  assert.match(run("entityCombatCards([{kind:'mob',id:1775,name:'Yeti'}])"),/Melhor dano: Vento · 175%/);
  assert.equal(run("entityCombatCards([{kind:'mob',id:999999,name:'Yeti'},{kind:'item',id:1775,name:'Yeti'}])"),'');
  assert.equal(Object.keys(data.campaignMonsterProfiles).length,108);
  const illusionCombat=[3750,3755,3764,3792,3793,3794,3795].map(id=>data.campaignMonsterProfiles[id]);
  assert.ok(illusionCombat.every(p=>['str','agi','vit','int','dex','luk','range'].every(k=>Number.isInteger(p[k]))&&p.behavior.length));
  assert.equal(illusionCombat[0].hp,242246); assert.equal(illusionCombat[0].level,137);
  assert.equal(illusionCombat[3].hp,57541); assert.equal(illusionCombat[3].expBase,9652); assert.equal(illusionCombat[3].expJob,4103);
  assert.equal(illusionCombat.reduce((n,p)=>n+(p.skills||[]).length,0),30);
  assert.equal(illusionCombat[6].skillsStatus,'unpublished');
  assert.match(run("entityCombatCards([{kind:'mob',id:3750,name:'Mattiliar'}])"),/Habilidades registradas/);
  assert.match(run("entityCombatCards([{kind:'mob',id:3795,name:'Cristal de Gelo'}])"),/A fonte LATAM não publica dados de habilidades/);

  assert.equal(data.campaignMonsterProfiles[20347].expBase,0); assert.equal(data.campaignMonsterProfiles[20346].expBase,1200000);
  assert.match(run("entityCombatCards([{kind:'mob',id:20347,name:'Miguel (história)'}])"),/8\.600\.000/);
  assert.match(run("entityCombatCards([{kind:'mob',id:20347,name:'Miguel (história)'}])"),/Melhor dano: Terra · 200%/);
  assert.match(run("entityCombatCards([{kind:'mob',id:20347,name:'Miguel (história)'}])"),/Miguel \(história\)/);
  assert.match(run("entityCombatCards([{kind:'mob',id:3629,name:'Rancor de Arma'}])"),/defesas e precisão não disponíveis/);
  assert.equal(run("entityCombatCards([{kind:'mob',id:999999,name:'Miguel (história)'}])"),'');
  assert.equal((run("entityCombatCards([{kind:'mob',id:20347,name:'Miguel'},{kind:'mob',id:20347,name:'Miguel'}])").match(/class="combat-card"/g)||[]).length,1);
  assert.ok(Object.values(data.monsterProfiles).every(p=>Number.isInteger(p.str)&&Number.isInteger(p.range)&&p.behavior.length));
  assert.equal(data.monsterProfiles.Yeti.str,91);
  assert.match(run("monsterCombatCard({action:'caçar',target:'Yeti'})"),/Atributos e comportamento/);
  assert.match(run("monsterCombatCard({action:'caçar',target:'Yeti'})"),/Agressivo/);
  assert.match(run("monsterCombatCard({action:'caçar',target:'Yeti'})"),/Martelo de Thor/);
  assert.match(run("monsterCombatCard({action:'caçar',target:'Yeti'})"),/Fonte das habilidades/);
  assert.match(run("monsterCombatCard({action:'caçar',target:'Carniçal Fedorento'})"),/A fonte LATAM não publica dados de habilidades/);
  assert.match(run("monsterCombatCard({action:'caçar',target:'Arenoso de Fogo'})"),/Habilidades individuais ainda não confirmadas/);
  assert.match(run("monsterCombatCard({action:'caçar',target:'Harpia'})"),/Habilidades registradas/);
  assert.match(run("entityCombatCards([{kind:'mob',id:20347,name:'Miguel (história)'}])"),/Habilidades registradas/);
  assert.match(run("entityCombatCards([{kind:'mob',id:20347,name:'Miguel (história)'}])"),/combat-behavior/);
  assert.match(run("entityCombatCards([{kind:'mob',id:20679,name:'Parte de Guardião'}])"),/A fonte LATAM não publica dados de habilidades/);
  const oldLevel=run('profile().level');
  const relatedHtml=run("card(db.quests.find(q=>q.id==='"+qid+"'),true)");
  assert.match(relatedHtml,/Coração Glacial.*Titã de Gelo/);
  assert.match(relatedHtml,/Drop confirmado: Yeti → Coração Glacial/);
  assert.match(relatedHtml,/Mesmo mapa: Caverna de Gelo \(2\) \(ice_dun02\)/);
  assert.match(relatedHtml,/Entrega separada no Éden/);
  const relatedClick=id=>handlers.click({target:{closest:()=>({dataset:{action:'related-accept',id}})}});
  run('profile().level=50');
  relatedClick(heartId);
  assert.equal(run("status(db.quests.find(q=>q.id==='"+heartId+"'))"),'available');
  run('profile().level=100');
  assert.equal(run("status(db.quests.find(q=>q.id==='"+heartId+"'))"),'available');
  relatedClick(heartId);
  assert.equal(run("status(db.quests.find(q=>q.id==='"+heartId+"'))"),'working');
  relatedClick(heartId);
  assert.equal(run("status(db.quests.find(q=>q.id==='"+heartId+"'))"),'working','second tap must not complete objectives');
  assert.equal(run("status(db.quests.find(q=>q.id==='"+titanId+"'))"),'available');
  run("profile().progress['"+heartId+"'].delivered=true");
  relatedClick(heartId);
  assert.equal(run("status(db.quests.find(q=>q.id==='"+heartId+"'))"),'delivered');
  run("delete profile().progress['"+heartId+"'];profile().level="+oldLevel+";persist()");

  // Context rows are present immediately, across filters and without a second disclosure.
  assert.match(relatedHtml,/<section class="related-hunts opportunity-panel"/);
  assert.match(relatedHtml,/data-opportunity-map="ice_dun02"/);
  assert.match(relatedHtml,/data-opportunity-map="ice_dun01"/);
  assert.match(relatedHtml,/data-action="opportunity-accept"/);
  const opportunityClick=(id,origin,map)=>handlers.click({target:{closest:()=>({dataset:{action:'opportunity-accept',id,origin,map}})}});
  run('var progressBeforeOpportunity=JSON.stringify(profile().progress); profile().level=100');
  opportunityClick(qid,'ice_dun02','ice_dun02');
  assert.equal(run("status(db.quests.find(q=>q.id==='"+qid+"'))"),'working');
  assert.equal(run("status(db.quests.find(q=>q.id==='"+heartId+"'))"),'working');
  assert.equal(run("status(db.quests.find(q=>q.id==='"+titanId+"'))"),'working');
  assert.equal(run("status(db.quests.find(q=>q.id==='entrega-coracao-glacial'))"),'available');
  run("profile().progress['"+heartId+"'].checks=[0]");
  opportunityClick(qid,'ice_dun02','ice_dun02');
  assert.equal(run("profile().progress['"+heartId+"'].checks.length"),1);
  const objectiveChange=(id,index,checked)=>handlers.change({target:{dataset:{action:'related-objective',id,index:String(index)},checked}});
  objectiveChange(heartId,0,false);
  assert.equal(run("profile().progress['"+heartId+"'].checks.length"),0);
  objectiveChange(heartId,0,true);
  assert.equal(run("profile().progress['"+heartId+"'].checks.length"),1);
  opportunityClick(qid,'ice_dun02','all');
  assert.equal(run("status(db.quests.find(q=>q.id==='entrega-coracao-glacial'))"),'available');
  assert.equal(run("profile().progress['"+heartId+"'].checks.length"),1);
  const beforeInvalid=run('JSON.stringify(profile().progress)');
  opportunityClick(qid,'ice_dun02','inventado');
  assert.equal(run('JSON.stringify(profile().progress)'),beforeInvalid);
  run("profile().level=120");
  const towerHtml=run("card(db.quests.find(q=>q.name==='Uma Caixa Viva'),true)");
  assert.match(towerHtml,/data-opportunity-map="tha_t06".*data-opportunity-map="tha_t07"/);
  assert.match(towerHtml,/Via Escadaria de Thanatos/);
  assert.match(towerHtml,/data-action="opportunity-map"/);
  run("profile().progress=JSON.parse(progressBeforeOpportunity); profile().level="+oldLevel+";persist()");
  assert.equal(run('getPrefs().missionPresentation'),'sheets');
  assert.equal(run("cleanState({...fresh(),prefs:{missionPresentation:'garbage'}}).prefs.missionPresentation"),'sheets');
  assert.equal(run("cleanState({...fresh(),prefs:{missionPresentation:'inline'}}).prefs.missionPresentation"),'inline');
  const navClick=(action,id,extra={})=>handlers.click({target:{closest:()=>({dataset:{action,id,...extra}})}});
  navClick('mission-toggle',qid);
  assert.equal(run('sheetStack.length'),1);
  assert.match(element('#sheet-body').innerHTML,/data-sheet-quest="100-110-100-monstro-das-neves"/);
  assert.match(element('#sheet-body').innerHTML,/Aproveitamento do mapa/);
  element('#sheet-body').scrollTop=145;
  navClick('sheet-mission',heartId);
  assert.equal(run('sheetStack.length'),2);
  assert.equal(run('sheetStack[0].scroll'),145);
  assert.match(element('#sheet-trail').innerHTML,/Monstro das Neves.*Minhas Bebidas Geladas/);
  navClick('sheet-details',heartId);
  assert.equal(run('sheetStack.length'),3);
  assert.match(element('#sheet-body').innerHTML,/Confiabilidade do mapa/);
  navClick('sheet-back');
  assert.equal(run('sheetStack.length'),2);
  navClick('sheet-ancestor',undefined,{depth:'1'});
  assert.equal(run('sheetStack.length'),1);
  assert.equal(element('#sheet-body').scrollTop,145);
  navClick('sheet-map',qid,{map:'ice_dun02'});
  assert.equal(run('sheetStack.length'),2);
  assert.match(element('#sheet-body').innerHTML,/Missões neste mapa/);
  navClick('sheet-mission',qid); // revisiting an ancestor closes the child instead of growing a loop.
  assert.equal(run('sheetStack.length'),1);
  navClick('sheet-close');
  assert.equal(run('sheetStack.length'),0);
  assert.equal(run("status(db.quests.find(q=>q.id==='"+heartId+"'))"),'available');
  // Every documented prerequisite opens its own internal guide, not a hunt
  // with the same name. Unknown/normal access labels stay noninteractive.
  const accessHunt=data.quests.find(q=>q.access.title==='Ilusão do Labirinto');
  const accessMap=accessHunt.maps.find(m=>m==='prt_mz03_i');
  assert.ok(accessHunt&&accessMap);
  const accessId=accessHunt.id, beforeAccess=run('JSON.stringify(profile().progress)');
  const unlockedBefore=run('JSON.stringify(profile().unlocked||[])');
  for(const q of data.quests){
    const tag=run('accessTag(sheetQuest('+JSON.stringify(q.id)+'))');
    assert.equal(tag.includes('data-action="sheet-access"'),['quest','npc','item'].includes(q.access.type),q.id);
  }
  navClick('sheet-mission',accessId);
  assert.match(element('#sheet-body').innerHTML,/data-action="sheet-access".*Ilusão do Labirinto/);
  element('#sheet-body').scrollTop=222;
  navClick('sheet-access',accessId);
  assert.equal(run("sheetStack.at(-1).kind"),'access');
  assert.equal(element('#sheet-title').textContent,'Ilusão do Labirinto');
  assert.match(element('#sheet-body').innerHTML,/Etapas de acesso/);
  assert.match(element('#sheet-body').innerHTML,/data-value="prt_mz03_i"/);
  navClick('access-toggle',undefined,{value:accessMap});
  assert.equal(run('accessSet().has("prt_mz03_i")'),true);
  assert.equal(run('JSON.stringify(profile().progress)'),beforeAccess);
  navClick('sheet-back');
  assert.equal(run("sheetStack.at(-1).kind"),'mission');
  assert.equal(element('#sheet-body').scrollTop,222);
  assert.match(element('#sheet-body').innerHTML,/Liberado/);
  navClick('sheet-map',accessId,{map:accessMap});
  assert.match(element('#sheet-body').innerHTML,/Acesso ao mapa/);
  assert.match(element('#sheet-body').innerHTML,/data-id="ilusao-labirinto" data-map="prt_mz03_i"/);
  element('#sheet-body').scrollTop=89;
  navClick('sheet-access','ilusao-labirinto',{map:accessMap});
  assert.equal(run('sheetStack.length'),3);
  navClick('sheet-back');
  assert.equal(run("sheetStack.at(-1).kind"),'map');
  assert.equal(element('#sheet-body').scrollTop,89);
  assert.equal(run("sheetFrameValid({kind:'access',id:'ilusao-labirinto',map:'prontera'})"),false);
  assert.equal(run("sheetFrameValid({kind:'access',id:'inventado'})"),false);
  navClick('sheet-close');
  assert.equal(run('sheetStack.length'),0);
  run('profile().unlocked='+unlockedBefore+';persist()');
  // Simulate same-document browser history separately from the synchronous fallback.
  let hIndex=0,hPending=null;const hStates=[null];
  context.window.history={
    get state(){return hStates[hIndex];},
    replaceState(v){hStates[hIndex]=JSON.parse(JSON.stringify(v));},
    pushState(v){hStates.splice(hIndex+1);hStates.push(JSON.parse(JSON.stringify(v)));hIndex++;},
    go(delta){hPending=hIndex+delta;}
  };
  const flushHistory=()=>{assert.ok(hPending!==null);hIndex=hPending;hPending=null;handlers['window-popstate']({state:hStates[hIndex]});};
  navClick('mission-toggle',qid);
  navClick('sheet-mission',heartId);
  navClick('sheet-details',heartId);
  assert.equal(hStates.length,4);
  navClick('sheet-back');assert.equal(run('sheetStack.length'),2);flushHistory();
  assert.equal(run('sheetHistoryPending'),false);
  navClick('sheet-close');flushHistory();
  assert.equal(hIndex,0);assert.equal(run('sheetStack.length'),0);
  context.window.history.go(1);flushHistory();
  assert.equal(run('sheetStack.length'),1);
  navClick('sheet-close');flushHistory();
  assert.equal(run('sheetStack.length'),0);
  run("getPrefs().missionPresentation='inline'");
  navClick('sheet-access',accessId);
  assert.equal(run('sheetStack.length'),1);
  context.window.history.go(-1);flushHistory();
  assert.equal(run('sheetStack.length'),0);
  context.window.history.go(1);flushHistory();
  assert.equal(run('sheetStack.length'),1);
  navClick('sheet-close');flushHistory();
  run("getPrefs().missionPresentation='sheets'");
  delete context.window.history;
  // The Android shell consults this hook on system back: it must close the
  // top-most native dialog and report true, or report false when none is open.
  assert.equal(run("window.edenAndroidBack()"),false);
  run("var edenDialogFake={id:'profile-dialog',closed:false,close(){edenDialogFake.closed=true}};var edenQSA=document.querySelectorAll;document.querySelectorAll=s=>s==='dialog[open]'?[edenDialogFake]:edenQSA(s);");
  assert.equal(run("window.edenAndroidBack()"),true);
  assert.equal(run("edenDialogFake.closed"),true);
  run("document.querySelectorAll=edenQSA");
  // The old inline presentation remains selectable.
  run("getPrefs().missionPresentation='inline'");
  navClick('mission-toggle',qid);
  assert.ok(run("openMissions.has('"+qid+"')"));
  navClick('mission-toggle',qid);
  run("getPrefs().missionPresentation='sheets'");
  run("window.EdenPackedVisuals={'assets/npcs/697.png':[12,'iVBORw0KGgoAAAAA']}");
  const regionalHtml=run("card(db.quests.find(q=>q.id==='1-39-30-churrasco-ruim'),true)");
  assert.match(regionalHtml,/NPCs da história regional/);
  for(const name of ['Churrasqueiro','Seravi','Bunny'])assert.ok(regionalHtml.includes(name),name);
  for(const coord of ['206/304','166/137','249/300'])assert.ok(regionalHtml.includes('/navi comodo '+coord),coord);
  const albertaHtml=run("card(db.quests.find(q=>q.id==='40-69-40-tesouro-do-mar'),true)");
  for(const name of ['Timothy','Kayle','Auxiliar da Zonda','Pesquisador de Naufrágios','Fantasma do Drake','Caixas Antigas','Objeto Suspeito'])assert.ok(albertaHtml.includes(name),name);
  assert.match(albertaHtml,/\/navi treasure01 60\/156/);
  assert.match(albertaHtml,/Foto do objeto pendente/);
  assert.match(albertaHtml,/Mapa de localização/);
  assert.match(albertaHtml,/Espada do Almirante/);
  const hugelHtml=run("card(db.quests.find(q=>q.id==='40-69-40-catador-de-ostras'),true)");
  assert.match(hugelHtml,/Pescador Raimundo/);
  assert.match(hugelHtml,/\/navi hugel 100\/149/);
  const spiritHtml=run("card(db.quests.find(q=>q.id==='40-69-50-oferenda-aos-espiritos'),true)");
  assert.match(spiritHtml,/Pontos de interação · Espírito Maligno \(16\)/);
  for(const coord of ['38/129','248/232'])assert.ok(spiritHtml.includes('/navi pay_dun03 '+coord),coord);
  const orcHtml=run("card(db.quests.find(q=>q.id==='40-69-40-orcs-infernais'),true)");
  assert.match(orcHtml,/Quadro de Caça/);
  assert.match(run("npcReferenceLink('ba_in01 87/383')"),/data:image\/png;base64,iVBORw0KGgoAAAAA/);
  // The current LATAM map resolves these exact mission coordinates.
  for(const [coord,id] of [['ice_dun01 149/168',2714],['morocc 228/104',5139],['ra_fild08 274/352',6746],['veins 183/91',7922],['veins 157/29',7923],['lighthalzen 200/314',3891],['lighthalzen 208/314',3894],['lighthalzen 328/202',3895],['veins 182/130',7921],['mora 101/53',4898],['hugel 69/121',2577]]){
    context.identityCoord=coord;
    assert.equal(run('db.npcReferences[identityCoord].id'),id,coord);
  }
  const lakeQuests=run("db.quests.filter(q=>['120-140-120-dragoes-do-lago','120-140-120-dragoes-do-subsolo','120-140-120-dragao-do-tesouro'].includes(q.id))");
  assert.equal(lakeQuests.length,3);
  for(const q of lakeQuests){assert.equal(q.npc,'Nahadan');assert.equal(q.npcCoord,'hugel 69 121');}
  const objectTest=run("db.quests.find(q=>q.id==='40-69-50-ritual-de-exorcismo').regionalObjects[0]");
  context.objectTest=objectTest;
  assert.match(run('regionalObjectVisual(objectTest)'),/Foto do objeto pendente/);
  assert.match(run('regionalObjectVisual(objectTest)'),/assets\/maps\/payon\.webp/);
  assert.match(run('regionalObjectVisual(objectTest)'),/\/navi payon\x22/);
  run("var previousVisuals=window.EdenVisuals;window.EdenVisuals={sourceMatches:(key,src)=>key==='object:payon-poco'&&src===db.regionalObjectReferences['payon-poco'].source,get:(kind,id)=>kind==='object'&&id==='payon-poco'?'data:image/png;base64,AAAA':''}");
  assert.match(run('regionalObjectVisual(objectTest)'),/<img[^>]+alt="Poço"/);
  assert.doesNotMatch(run('regionalObjectVisual(objectTest)'),/Foto do objeto pendente/);
  assert.doesNotMatch(run("regionalObjectVisual({...objectTest,objectKey:'inventado'})"),/<img/);
  run('window.EdenVisuals=previousVisuals');
  // Each verified alias must render an existing packed PNG, not an external link.
  for(const shard of fs.readdirSync('web').filter(x=>/^packed-visuals-\d+\.js$/.test(x)).sort()){vm.runInContext(fs.readFileSync('web/'+shard,'utf8'),context);}
  for(const file of fs.readdirSync('docs').filter(x=>/^visual-reuso-sprites-.*\.json$/.test(x))){
    const aliasReceipt=JSON.parse(fs.readFileSync('docs/'+file,'utf8'));
    for(const row of aliasReceipt.aliases){
      context.aliasCoord=row.map+' '+row.x+'/'+row.y;
      const html=run('npcReferenceLink(aliasCoord)');
      if(fs.existsSync('web/'+row.path)){
        assert.ok(html.includes('src="'+row.path+'"'),row.path);
      }else{
        assert.match(html,/<img[^>]+src="data:image\/png;base64,/);
      }
      assert.doesNotMatch(html,/href=/);
    }
  }
  run("var aliasImg=db.npcReferences['einbech 217/82'].image;var evidence=aliasImg.spriteEvidence;aliasImg.spriteEvidence='https://example.com/'");
  assert.doesNotMatch(run("npcReferenceLink('einbech 217/82')"),/<img/);
  run("aliasImg.spriteEvidence=evidence");
  // Existing access portraits must be displayed in mission details and Accesses.
  for(const a of [
    {type:'quest',navi:'ba_in01 384/38',name:'Esfriga'},
    {type:'quest',navi:'sp_cor 255/285',name:'Lukie'},
    {type:'quest',navi:'prt_cas_q 26/30',name:'Camareiro Belle'},
    {type:'quest',navi:'ba_in01 26/266',name:'Autômata Elly'},
    {type:'quest',navi:'ba_2whs01 150/51',name:'Sibila'}
  ]){
    context.accessFixture=a;
    const html=run('accessReference(accessFixture)');
    assert.match(html,/<img[^>]+class="monster-thumbnail reference-thumbnail"/);
    assert.ok(html.includes('alt="'+a.name+'"'),a.name);
    assert.equal((html.match(/data-action="copy"/g)||[]).length,1);
  }
  assert.match(run("card(db.quests.find(q=>q.name==='Sauna Meditatio'),true)"),/<div class="access-point">.*alt="Esfriga"/);
  assert.equal(data.standaloneAccesses.filter(a=>a.id.startsWith('ilusao-')).length,9);
  assert.equal(data.standaloneAccesses.filter(a=>a.agency).length,9);
  const moonAgency=run("illusionAgency(db.standaloneAccesses.find(a=>a.id==='ilusao-lua'))");
  assert.match(moonAgency,/pay_d03_i 149\/34/);
  assert.match(moonAgency,/pay_dun03 143\/46/);
  assert.match(moonAgency,/data-id="daily-agency-pay-d03-i"/);
  const agency=data.quests.filter(q=>q.agencyGuide);
  assert.equal(agency.length,9);
  for(const q of agency){
    assert.equal(q.objectives.length,1);
    assert.equal(q.objectives[0].count,100);
    assert.equal(q.repeat.resetHour,4);
  }
  const marAgency=run("card(db.quests.find(q=>q.id==='daily-agency-iz-d05-i'),true)");
  assert.match(marAgency,/65\.000\.000/);
  assert.match(marAgency,/prontera 47\/228/);
  assert.match(marAgency,/Rista/);
  assert.match(marAgency,/Peixe Abismal/);
  assert.match(marAgency,/Monstros e população dos mapas/);
  assert.doesNotMatch(marAgency,/Reinício antecipado com/);
  assert.equal(data.quests.find(q=>q.id==='daily-agency-iz-d05-i').level,180);
  assert.equal(data.quests.find(q=>q.id==='daily-agency-tur-d04-i').maps[0],'tur_d04_i');

  assert.equal(data.npcReferences['ein_d02_i 170/193'].id,1477);
  assert.equal(data.npcReferences['ein_d02_i 133/233'].id,1481);
  assert.equal(data.npcReferences['com_d02_i 253/232'].id,987);
  assert.equal(data.npcReferences['gef_dun01 132/223'].id,1823);
  assert.match(run("accessChainContent(db.standaloneAccesses.find(a=>a.id==='ilusao-luanda'))"),/Quadro de Tarefas/);

  run("accessQuery='Ilusão Submarina'");
  assert.equal(run("accessEntries().length"),1);
  assert.equal(run("accessEntries()[0][1].agency.level"),180);
  assert.match(run("accessCardContent(accessEntries()[0][1])"),/Agência Ilusional/);
  assert.match(run("accessReference(db.quests.find(q=>q.name==='Controle de Criaturas').access)"),/Etapas de acesso/);
  // Independent accesses are searchable without inserting artificial Eden quests.
  run("accessQuery='Ilusão da Tartaruga'");
  assert.equal(run("accessEntries().length"),1);
  assert.equal(run("accessEntries()[0][1].qs.length"),4);
  assert.equal(run("accessEntries()[0][1].level"),150);
  assert.match(run("accessChainContent(accessEntries()[0][1])"),/Leiphen/);
  assert.match(run("accessCardContent(accessEntries()[0][1])"),/tur_d04_i/);
  const turtleChain=run("accessChainContent(accessEntries()[0][1])");
  assert.match(turtleChain,/alt="Luz Oscilante"/);
  assert.match(turtleChain,/Soldado Bravo/);
  assert.match(turtleChain,/Moça Debilitada/);
  assert.match(turtleChain,/10 × Batedor Ominoso/);
  assert.match(turtleChain,/5 × Pedra Ilusional/);
  assert.equal((turtleChain.match(/10 × Batedor Ominoso/g)||[]).length,1);
  assert.match(turtleChain,/Ver ficha online/);
  assert.equal(run("accessVisualImage({kind:'mob',id:999999,name:'Yeti'})"),'');
  vm.runInContext(fs.readFileSync("web/monster-sprites.js","utf8"),context);
  const twinChain=run("accessChainContent(db.standaloneAccesses.find(a=>a.id==='ilusao-gemeas'))");
  assert.match(twinChain,/forma humanoide/);
  assert.match(twinChain,/forma Vitata/);
  assert.match(twinChain,/alt="Leila \(Ruelle\) — forma humanoide"/);
  assert.equal(run("db.npcReferences['ant_d02_i 86/189'].image.sharedSpriteFromNpc"),2954);
  assert.match(twinChain,/alt="Leila \(Ruelle\) — forma Vitata"/);
  assert.equal(run("db.npcReferences['prt_elib 57/18'].id"),6198);
  assert.equal(run("accessVisualImage({kind:'npc',id:496,name:'Leila',mobSprite:{id:1,name:'Vitata Diligente',evidence:'https://ragnaplace.com/pt/ro/latam/npc/496/ruelle'}})"),'');
  assert.equal(run("accessVisualImage({kind:'npc',id:496,name:'Leila',mobSprite:{id:21394,name:'Vitata Diligente',evidence:'https://ragnaplace.com/pt/ro/latam/npc/498/kahris'}})"),'');
  assert.match(run("accessCoordinate('gef_dun01 132/223')"),/alt="Grimm"/);
  for(const [code,source] of Object.entries({anthell02:'https://ragnaplace.com/pt/ro/latam/map/anthell02/formigueiro-infernal-2',prt_elib:'https://latamro.com/mapa/prt_elib/',prt_fild01:'https://ragnaplace.com/pt/ro/latam/map/prt_fild01/arredores-de-prontera-1'})){
    assert.equal(data.mapLinks[code],source);
    const html=run('accessCoordinate('+JSON.stringify(code+' 1/1')+')');
    assert.ok(html.includes(source),code);
    assert.match(html,/Ver mapa online/);
  }
  const icePop=run("accessPopulationContent(db.standaloneAccesses.find(a=>a.id==='ilusao-gelo'))");
  assert.match(icePop,/140 unidades/);assert.match(icePop,/Outra fonte: 30 unid./);assert.match(icePop,/40 × 5s/);
  assert.match(icePop,/100 \(30 Gazeti/);assert.match(icePop,/Outra fonte: 20 unid./);
  const pops=data.illusionMapPopulations,spawnRows=Object.values(pops).flatMap(p=>p.entries);
  assert.equal(spawnRows.length,74);
  for(const v of spawnRows){assert.ok(v.groups.length);assert.equal(v.groups.reduce((n,g)=>n+g.count,0),v.count);if(v.alternateCount)assert.equal(v.alternateCount.groups.reduce((n,g)=>n+g.count,0),v.alternateCount.count);}
  assert.deepEqual(pops.pay_d03_i.entries.find(v=>v.id===1185).groups,Array.from({length:4},()=>({count:1,seconds:1800})));
  assert.deepEqual(pops.ein_d02_i.entries.find(v=>v.id===20259).groups,[{count:25,seconds:35}]);
  const heat=pops.tur_d04_i.entries.find(v=>v.id===3803);assert.equal(heat.groups.length,7);assert.deepEqual([...new Set(heat.groups.map(g=>g.seconds))].sort((a,b)=>a-b),[5,8,15]);
  assert.equal(run("spawnGroupText(db.illusionMapPopulations.pay_d03_i.entries.find(v=>v.id===1185).groups)"),"4 grupos de 1 × 30 min");
  assert.match(run("accessPopulationContent(db.standaloneAccesses.find(a=>a.id==='ilusao-luanda'))"),/não é confirmação do intervalo real/);
  // Comparison is pure, based on exact IDs, recorded counts and known metrics.
  const cmp=(settings,level=100)=>run('illusionComparisonRows(db,'+JSON.stringify({level:'profile',attack:'',effect:'damage',sort:'population',bosses:false,...settings})+','+level+')');
  assert.equal(cmp({}).length,1);
  assert.equal(cmp({})[0].code,'pay_d03_i');assert.equal(cmp({})[0].total,95);assert.equal(cmp({})[0].noXp,8);
  assert.equal(cmp({level:'all'}).length,11);
  assert.ok(!cmp({},179).some(r=>r.code==='iz_d05_i'));assert.ok(cmp({},180).some(r=>r.code==='iz_d05_i'));
  const lua=cmp({attack:'Fogo',effect:'weak'})[0];
  assert.ok(lua.selected.length>0&&lua.selected.every(v=>v.multiplier>100&&!v.noXp&&!v.boss));
  const all=cmp({level:'all'}), luanda=all.find(r=>r.code==='com_d02_i');
  assert.ok(luanda.bosses>0&&luanda.selected.every(v=>!v.boss));
  for(const phase of ['wootan','megalito']){
    const r=cmp({level:'all',luandaPhase:phase}).find(r=>r.code==='com_d02_i');
    assert.equal(r.total,151);assert.equal(r.eligible,150);assert.equal(r.base.units,150);assert.equal(r.entries.length,4);assert.equal(r.selected.filter(v=>v.boss).length,0);
    assert.equal(cmp({level:'all',bosses:true,luandaPhase:phase}).find(r=>r.code==='com_d02_i').eligible,151);
  }
  assert.notEqual(cmp({level:'all'})[0].code,'com_d02_i','Luanda não lidera por soma de tribos alternadas');
  assert.match(run("accessPopulationContent(db.standaloneAccesses.find(a=>a.id==='ilusao-luanda'))"),/302 não representa população simultânea/);
  assert.match(run("accessPopulationContent(db.standaloneAccesses.find(a=>a.id==='ilusao-gemeas'))"),/Andre Diligente · 2.500 abates/);
  assert.match(run("accessPopulationContent(db.standaloneAccesses.find(a=>a.id==='ilusao-luanda'))"),/1.500 abates/);
  assert.match(run("illusionCompare.level='all';illusionComparisonContent()"),/150<small> \/ 151 por fase/);
  run("illusionCompare.level='profile'");

  assert.ok(cmp({level:'all',bosses:true}).find(r=>r.code==='com_d02_i').selected.some(v=>v.boss));
  for(const r of all){assert.equal(r.base.units,r.eligible,r.code);assert.equal(r.job.units,r.eligible,r.code);}
  // Independently assert every inclusive boundary, the +16 cliff and both XP metrics.
  const expectedRate=d=>d>=16?40:d>=3?140-5*Math.abs(d-10):d>=-5?100:d>=-10?95:d>=-15?90:d>=-20?85:d>=-25?60:d>=-30?35:10;
  for(let d=-60;d<=60;d++)assert.equal(run('levelExperiencePercent(db.levelExperience,'+(100+d)+',100,"Normal")'),expectedRate(d),'delta '+d);
  assert.equal(run('levelExperiencePercent(db.levelExperience,169,159,"MVP")'),null);
  assert.equal(run('levelExperiencePercent(db.levelExperience,169,159,"Chefe")'),null);
  assert.equal(run('levelExperiencePercent(db.levelExperience,169,159,null)'),null);
  assert.equal(run('adjustedMonsterExp(null,140)'),null);
  assert.equal(run('adjustedMonsterExp(100,null)'),null);
  assert.equal(run('adjustedMonsterExp(0,40)'),0);
  // Generic formula corroborates the sample, but it must NOT be applied
  // indiscriminately to Illusions with map-specific exceptions.
  assert.equal(run('adjustedMonsterExp(172143,140)'),241000);
  assert.equal(run('adjustedMonsterExp(120499,140)'),168698);
  const adjLab=cmp({level:'all',xpMode:'adjusted'},166).find(r=>r.code==='prt_mz03_i');
  const snake=adjLab.entries.find(v=>v.id===20526);
  assert.equal(snake.levelPercent,null);assert.equal(snake.expBaseAdjusted,null);
  assert.match(snake.levelReason,/Bônus positivo/);
  const highLab=cmp({level:'all',xpMode:'adjusted'},210).find(r=>r.code==='prt_mz03_i');
  assert.equal(highLab.entries.find(v=>v.id===20526).levelPercent,100);
  assert.equal(highLab.entries.find(v=>v.id===20526).expBaseAdjusted,172143);
  assert.equal(highLab.base.value,highLab.rawBase.value);
  const lowSea=cmp({level:'all',xpMode:'adjusted'},100).find(r=>r.code==='iz_d05_i');
  assert.ok(lowSea.selected.every(v=>v.levelPercent===100));
  const luaUnknown=cmp({level:'all',xpMode:'adjusted'},150).find(r=>r.code==='pay_d03_i');
  assert.equal(luaUnknown.base.value,null);assert.equal(luaUnknown.base.units,0);assert.ok(luaUnknown.rawBase.value>0);
  const adjBoss=cmp({level:'all',xpMode:'adjusted',bosses:true},180).find(r=>r.code==='com_d02_i');
  assert.equal(adjBoss.eligible,302);assert.equal(adjBoss.base.units,300);assert.equal(adjBoss.job.units,300);
  assert.ok(adjBoss.selected.filter(v=>v.boss).every(v=>v.levelPercent===null&&v.expBaseAdjusted===null));
  assert.equal(adjBoss.base.value,cmp({level:'all',xpMode:'adjusted'},180).find(r=>r.code==='com_d02_i').base.value);
  assert.equal(adjBoss.rawBase.units,302);
  const adjustedSort=cmp({level:'all',xpMode:'adjusted',sort:'base'},180);
  assert.ok(adjustedSort.every((r,i)=>!i||r.base.value===null||(adjustedSort[i-1].base.value!==null&&r.base.value<=adjustedSort[i-1].base.value)));
  run("illusionCompare.xpMode='adjusted';illusionCompare.level='all'");
  const adjHtml=run('illusionComparisonContent()');
  assert.match(adjHtml,/EXP base ajustada/);assert.match(adjHtml,/Base bruta/);assert.match(adjHtml,/EXP ajustada não confirmada/);assert.match(adjHtml,/Regra oficial/);
  run("illusionCompare.xpMode='raw';illusionCompare.level='profile'");
  const missingXp=run("(()=>{const copy=JSON.parse(JSON.stringify(db));const p=[...Object.values(copy.monsterProfiles),...Object.values(copy.campaignMonsterProfiles)].find(v=>v.id===20270);delete p.expBase;return illusionComparisonRows(copy,{level:'all',attack:'',effect:'damage',sort:'population',bosses:false},100).find(r=>r.code==='com_d02_i')})()");
  assert.ok(missingXp.base.units<missingXp.eligible,'missing XP is not treated as zero');
  assert.equal(luanda.base.value,Math.round(luanda.selected.filter(v=>Number.isFinite(v.stats?.expBase)).reduce((n,v)=>n+v.stats.expBase*v.count,0)/luanda.base.units));
  for(const sort of ['base','job','hp']){const rows=cmp({level:'all',sort});assert.ok(rows.every((r,i)=>i===0||r[sort].value==null||(rows[i-1][sort].value!=null&&(sort==='hp'?rows[i-1][sort].value<=r[sort].value:rows[i-1][sort].value>=r[sort].value))));}
  assert.doesNotMatch(run('illusionComparisonPanel()'),/data-illusion-map=/);
  assert.match(run('illusionComparisonContent()'),/EXP bruta/);
  assert.equal(Object.keys(data.illusionMonsterDrops).length,70);
  assert.equal(Object.values(data.illusionMonsterDrops).reduce((n,r)=>n+r.entries.length,0),504);
  assert.deepEqual(data.illusionMonsterDrops['20526'].entries.find(i=>i.id===926),{id:926,name:'Escamas de Cobra',percent:25});
  assert.match(run('renderMonsterDrops(20526)'),/Karvodailnirol/);
  assert.match(run('renderMonsterDrops(20526)'),/0,05%/);
  assert.match(run('renderMonsterDrops(20261)'),/Carta Mineradores/);
  assert.doesNotMatch(run('renderMonsterDrops(20261)'),/Cubo do Ursinho/);
  assert.equal(run('renderMonsterDrops(999999)'),'');
  assert.match(run('renderMonsterDrops(999999,true)'),/ainda não pesquisados/);
  assert.match(adjHtml,/data-monster-drop-id="20526"/);assert.doesNotMatch(adjHtml,/Escamas de Cobra/);
  assert.equal(Object.values(data.illusionMonsterDrops).reduce((n,r)=>n+r.mvp.length,0),9);
  assert.match(run('monsterDropBody(20273)'),/Recompensas MVP/);
  assert.match(run('monsterDropBody(1080)'),/35% · alternativa: 70%/);
  assert.match(run('monsterDropBody(1185)'),/Não confirmada/);
  assert.match(run('monsterDropBody(3795)'),/Oito registros/);
  assert.equal(run("illusionDropSearch(db,'25297 cristal de gelo').find(r=>r.mob.id===3795).slots.length"),8);
  assert.equal(run("illusionDropSearch(db,'carapaca de tartaruga tur_d03_i').length"),2);
  assert.equal(run("illusionDropSearch(db,'carapaca de tartaruga tur_d04_i').length"),5);
  assert.equal(run("illusionDropSearch(db,'carta maya silente')[0].group"),'entries');
  assert.equal(run("illusionDropSearch(db,'velha caixa roxa maya')[0].group"),'mvp');
  assert.equal(run("illusionDropSearch(db,'item nao existente')").length,0);
  assert.deepEqual(data.illusionMapDrops.ein_d02_i['20255'].entries.find(i=>i.id===19344).reportedPercents,[0.25,0.02]);
  assert.deepEqual(data.illusionMapDrops.prt_mz03_i['20525'].entries.find(i=>i.id===100423).reportedPercents,[null]);
  assert.match(run("mapDropBody(20255,'ein_d02_i')"),/0,25% \/ 0,02%/);
  assert.match(run("mapDropBody(20255,'ein_d02_i')"),/isenção de penalidade/);
  assert.equal(run("mapDropBody(20255,'prt_mz03_i')"),'');
  assert.equal(run("illusionDropSearch(db,'pedra ilusional ursinho').filter(r=>r.group==='map').length"),9);
  assert.equal(run("illusionDropSearch(db,'cubo do labirinto').filter(r=>r.group==='map').length"),9);
  assert.equal(run("illusionDropSearch(db,'cubo do labirinto').find(r=>r.item.id===100423).item.reportedPercents[0]"),null);
  assert.match(run("renderMapDrops(20525,'prt_mz03_i')"),/data-map-drop-code="prt_mz03_i"/);
  assert.doesNotMatch(run("renderMapDrops(20525,'prt_mz03_i')"),/Cubo do Labirinto/);
  assert.equal(Object.keys(data.illusionMapDrops).length,11);
  assert.equal(Object.values(data.illusionMapDrops).reduce((n,r)=>n+Object.keys(r).length,0),74);
  assert.equal(Object.values(data.illusionMapDrops).flatMap(Object.values).filter(r=>r.status==='notPublished').length,9);
  assert.deepEqual(data.illusionMapDrops.iz_d04_i['20804'].entries.find(i=>i.id===450145).reportedPercents,[0.25,0.02]);
  assert.deepEqual(data.illusionMapDrops.iz_d05_i['20807'].entries.find(i=>i.id===100425).reportedPercents,[0.05,null]);
  assert.match(run("mapDropBody(1082,'gef_d01_i')"),/não publica/);
  assert.match(run('monsterDropBody(1081)'),/Não confirmada · alternativa: 3%/);
  assert.deepEqual(Object.values(data.illusionSpecialBosses).flat().map(b=>b.id),[20260,20843,20811,3758,3764,3757,3756,3796,3804,20520,20521,20522,20523,20524]);
  assert.equal(run("illusionDropSearch(db,'27343').length"),4);
  assert.match(run("specialBossPanel('prt_mz03_i')"),/Andrea · 1 abate/);
  assert.match(run("specialBossPanel('prt_mz03_i')"),/Andrea · Chefe/);
  assert.equal(run("illusionDropSearch(db,'chifre de bafome bafome caotico')[0].item.id"),923);
  assert.equal(run("illusionDropSearch(db,'crescent scythe')[0].item.id"),1466);
  assert.equal(run("illusionDropSearch(db,'capa antigua')[0].item.id"),2525);
  assert.match(run("specialBossPanel('prt_mz03_i')"),/Esquiva necessária alternativa/);
  assert.equal(run("illusionDropSearch(db,'elunium ursinho brilhante').find(r=>r.group==='mvp').item.alternatePercent"),30);
  assert.match(run('monsterDropBody(20260)'),/Não confirmada · alternativa: 30%/);
  assert.equal(Object.values(data.illusionSpecialBosses).flat().reduce((n,b)=>n+b.drops.mvp.length,0),23);
  assert.equal(data.illusionSpecialBosses.prt_mz03_i[0].condition.specialRequirements.length,4);
  assert.match(run("specialBossPanel('iz_d04_i')"),/Bruxa do Mar/);
  assert.match(run("specialBossPanel('iz_d04_i')"),/fora da população/);
  assert.match(run("accessPopulationContent(db.standaloneAccesses.find(a=>a.id==='ilusao-ursinho'))"),/Ursinho Brilhante/);
  assert.match(run("monsterDropBody(20843)"),/Carta Bruxa do Mar/);
  assert.match(run("mapDropBody(20811,'iz_d05_i')"),/Super Cubo do Mar/);
  assert.equal(run("illusionDropSearch(db,'300151')[0].mob.id"),20811);
  assert.equal(run("illusionDropSearch(db,'300151')[0].mob.count"),undefined);
  assert.equal(run("illusionDropSearch(db,'300145')[0].code"),'iz_d04_i');
  assert.equal(run("illusionDropSearch(db,'300145')[0].mob.condition.status"),'unconfirmed');
  assert.match(run("dropSearchMode=true;dropQuery='300145';illusionDropSearchResults()"),/Encontro especial; surgimento não confirmado/);
  run("dropSearchMode=false;dropQuery=''");
  assert.match(run("specialBossPanel('ice_d03_i')"),/ice_d03_i 126\/126/);
  assert.match(run("specialBossPanel('gef_d01_i')"),/Bomi/);
  assert.match(run("specialBossPanel('pay_d03_i')"),/Veritas/);
  assert.equal(run("illusionDropSearch(db,'27119')[0].mob.id"),3804);
  assert.match(run("monsterDropBody(3796)"),/Fruto de Yggdrasil/);
  assert.equal(data.illusionSpecialBosses.ice_d03_i[0].drops.mvp.filter(i=>i.id===607).length,2);
  assert.equal(data.illusionSpecialBosses.gef_d01_i[1].profile.classification,'Chefe');
  assert.equal(data.illusionMapDropUnmatched.length,18);
  assert.match(run("mapDropConflictNote('tur_d03_i')"),/não constam/);
  assert.equal(run("illusionDropSearch(db,'huuma ilusional tur_d03_i').filter(r=>r.mob.id===3799).length"),0);
  assert.match(run("mapDropBody(1080,'pay_d03_i')"),/não publica/);
  assert.equal(data.illusionMonsterDrops['3763'].entries.filter(i=>i.id===1752&&i.percent===null).length,2);


  run("dropSearchMode=true;dropQuery='carapaca de tartaruga'");
  assert.match(run('accessPage()'),/Voltar aos acessos/);
  assert.match(run('accessResults()'),/Carapaça de Tartaruga/);
  assert.match(run('accessResults()'),/data-action="illusion-guide"/);
  run("dropSearchMode=false;dropQuery=''");
  const labPop=run("accessPopulationContent(db.standaloneAccesses.find(a=>a.id==='ilusao-labirinto'))");
  assert.match(labPop,/219 unidades/);assert.match(labPop,/Drops base/);assert.match(run('monsterDropBody(20525)'),/Carta Bafinho Caótico/);assert.doesNotMatch(labPop,/Carta Bafinho Caótico/);assert.match(labPop,/20 × 5s \+ 12 × 15s/);assert.match(labPop,/Ficha e grupos de spawn/);
  const population=run("accessPopulationContent(db.standaloneAccesses.find(a=>a.id==='ilusao-tartaruga'))");
  assert.match(population,/90 unidades/);assert.match(population,/140 unidades/);
  assert.match(population,/Agressor Ominoso/);
  assert.match(population,/592\.508/);
  assert.match(population,/ID LATAM/);
  const allProfiles=new Map([...Object.values(data.monsterProfiles),...Object.values(data.campaignMonsterProfiles)].map(p=>[p.id,p]));
  for(const map of Object.values(data.illusionMapPopulations))for(const v of map.entries){const p=allProfiles.get(v.id);assert.ok(p&&p.hp>0);assert.equal(p.element,v.element);assert.equal(p.elementLevel,v.elementLevel);}
  const popIds=new Set(Object.values(data.illusionMapPopulations).flatMap(p=>p.entries.map(v=>v.id)));
  assert.equal([...popIds].filter(id=>Number.isInteger(allProfiles.get(id).expBase)&&Number.isInteger(allProfiles.get(id).expJob)&&allProfiles.get(id).classification).length,70);
  for(const [id,base,job] of [[20255,56972,48503],[20256,56384,48165],[20257,58646,45117],[20270,75839,56880],[20272,77368,58026],[20276,79225,59418],[20526,172143,120499],[20529,169110,118377],[20531,168976,118283],[20532,168066,117646]]){
    const p=allProfiles.get(id);assert.equal(p.expBase,base);assert.equal(p.expJob,job);assert.equal(p.classification,'Normal');assert.equal(p.expSource,'https://latamro.com/monstro/'+id+'/');
  }
  for(const id of [3793,3794,3795])assert.equal(allProfiles.get(id).classification,'Normal');
  assert.match(icePop,/Fonte da classificação/);assert.match(icePop,/divergência não verificada no servidor/);
  assert.equal([...popIds].filter(id=>allProfiles.get(id).skills?.length).length,63);
  assert.equal([...popIds].filter(id=>allProfiles.get(id).skillsStatus==='unpublished').length,7);
  assert.equal([...popIds].reduce((n,id)=>n+(allProfiles.get(id).skills?.length||0),0),332);
  assert.match(population,/Lâmina Dançante/);
  const moonPop=run("accessPopulationContent(db.standaloneAccesses.find(a=>a.id==='ilusao-lua'))");
  assert.match(moonPop,/Rajada de Flechas/);
  assert.match(moonPop,/A fonte LATAM não publica dados de habilidades/);
  assert.ok(data.campaignMonsterProfiles[20277].skills.some(s=>s.id===476));
  assert.ok(data.campaignMonsterProfiles[21395].skills.some(s=>s.id===754));
  assert.equal(data.campaignMonsterProfiles[3753].hp,267379);
  assert.equal(data.campaignMonsterProfiles[21391].range,0);
  assert.equal(data.campaignMonsterProfiles[20277].classification,"MVP");
  assert.equal(data.campaignMonsterProfiles[1082].expBase,0);
  assert.match(population,/não é contagem ao vivo/);
  assert.ok(knownKeys.has('mob:3799'));
  assert.match(run("accessDeferredContent(db.standaloneAccesses.find(a=>a.id==='ilusao-lua'),'population')"),/95 unidades/);
  assert.match(run("accessPopulationPanel(db.standaloneAccesses.find(a=>a.id==='ilusao-lua'),true)"),/data-access-part="population"/);
  const bearChain=run("accessChainContent(db.standaloneAccesses.find(a=>a.id==='ilusao-ursinho'))");
  assert.match(bearChain,/196\/80/); assert.match(bearChain,/189\/87/);
  assert.doesNotMatch(bearChain,/Identidade visual pendente/);
  const vampireChain=run("accessChainContent(db.standaloneAccesses.find(a=>a.id==='ilusao-vampiro'))");
  assert.match(vampireChain,/npc\/1770/); assert.match(vampireChain,/npc\/1771/);

  run("accessQuery='tur_d03_i'");
  assert.equal(run("accessEntries().length"),1);
  run("accessQuery=''");
  const initialAccess=run("accessPage()");
  assert.ok(Buffer.byteLength(initialAccess)<100000,'access landing page exceeds 100 KB');
  assert.doesNotMatch(initialAccess,/<img\b|data:image\//);
  assert.equal((initialAccess.match(/data-access-key=/g)||[]).length,run("accessEntries().length"));
  run("accessOpen=accessEntries().find(([k,a])=>a.navi==='sp_cor 255/285')[0]");
  const openedAccess=run("accessResults()");
  assert.match(openedAccess,/<div class="access-point">.*alt="Lukie"/);
  assert.match(openedAccess,/data-access-part="routes"/);
  assert.doesNotMatch(openedAccess,/Consultar a Rekenber/);
  assert.equal((openedAccess.match(/data-loaded="1"/g)||[]).length,1);
  assert.match(run("accessDeferredContent(accessEntryIndex().get(accessOpen),'routes')"),/data-access-part="route"/);
  assert.match(run("accessDeferredContent(accessEntryIndex().get(accessOpen),'route',0)"),/data-access-part="phase"/);
  assert.equal(run("accessDeferredContent(accessEntryIndex().get(accessOpen),'phase',0,0)"),run("accessPhaseContent(accessRoutes(accessEntryIndex().get(accessOpen))[0].phases[0])"));
  run("accessOpen=''");
  assert.doesNotMatch(run("accessResults()"),/<img\b/);
  console.log('Access initial HTML:',Buffer.byteLength(initialAccess),'bytes; inline images:',(initialAccess.match(/<img\b/g)||[]).length);
  // Fixed search header: each main view keeps its search in the sticky dock,
  // above the filters panel, the route tabs and the map manager respectively.
  const dockCatalog=run("catalog()");
  assert.ok(dockCatalog.indexOf('class="search-dock"')>=0&&dockCatalog.indexOf('id="search"')>dockCatalog.indexOf('search-dock'),'dock da placa envolve o campo de busca');
  assert.ok(dockCatalog.indexOf('search-dock')<dockCatalog.indexOf('class="filters compact-filters"'),'dock fica acima do painel de filtros');
  assert.ok(dockCatalog.indexOf('id="search"')<dockCatalog.indexOf('id="search-suggestions"'),'sugestões seguem o campo');
  run("profile().progress['"+qid+"']={selected:true,checks:[],delivered:false,objectiveKeys:objectiveKeys(db.quests.find(q=>q.id==='"+qid+"'))}");
  const dockRoute=run("route()");
  assert.ok(dockRoute.indexOf('class="search-dock"')>=0&&dockRoute.indexOf('id="route-search"')>dockRoute.indexOf('search-dock'),'dock da rota envolve o campo de busca');
  assert.ok(dockRoute.indexOf('search-dock')<dockRoute.indexOf('class="route-tabs"'),'dock fica acima das abas da rota');
  assert.ok(dockRoute.indexOf('id="search"')<0,'busca da placa não vaza para a rota');
  const dockAccess=run("accessPage()");
  assert.ok(dockAccess.indexOf('class="search-dock"')>=0&&dockAccess.indexOf('id="access-search"')>dockAccess.indexOf('search-dock'),'dock de acessos envolve o campo de busca');
  assert.ok(dockAccess.indexOf('search-dock')<dockAccess.indexOf('map-manager'),'dock fica acima do gerenciador de mapas');
  run("delete profile().progress['"+qid+"'];persist()");
  const libraryAccess=run("card(db.quests.find(q=>q.name==='Corredor das Memórias'),true)");
  assert.match(libraryAccess,/Etapas de acesso/);
  for(const name of ['Tamarin','Bibliotecária Beta','Fonte'])assert.ok(libraryAccess.includes('alt="'+name+'"'),name);
  const warehouse=run("card(db.quests.find(q=>q.name==='Armazém Tártaro II'),true)");
  for(const name of ['Sibila','Portão','Chave de Emergência'])assert.ok(warehouse.includes('alt="'+name+'"'),name);
  const initial=run("card(db.quests.find(q=>q.name==='Estação de Esgoto'),true)");
  for(const name of ['Lukie','Larcis','Tamarin','Gerente Alpha'])assert.ok(initial.includes('alt="'+name+'"'),name);
  const border=run("card(db.quests.find(q=>q.name==='Itens Valiosos'),true)");
  for(const name of ['Senhora de Idade','Aluna da Academia','Ambulante'])assert.ok(border.includes(name),name);
  const einbroch=run("card(db.quests.find(q=>q.name==='Patrulhamento'),true)");
  for(const name of ['Enrico Schumacher','Fred Schumacher'])assert.ok(einbroch.includes(name),name);

  assert.doesNotMatch(run("accessReference({type:'normal',navi:'sp_cor 255/285'})"),/reference-thumbnail/);
  assert.doesNotMatch(run("accessReference({type:'quest',navi:'moc_para01 133/170'})"),/reference-thumbnail/);
  assert.match(run("accessReference({type:'quest',navi:'ayothaya 83 132'})"),/Dusit/);
  assert.match(run("accessReference({type:'quest',navi:'ayothaya 83 132'})"),/reference-thumbnail[^>]+alt="Dusit"/);
  vm.runInContext(fs.readFileSync('web/monster-sprites.js','utf8'),context);
  const whale=run("accessReference(db.quests.find(q=>q.name==='Pesadelo Soviético').access)");
  assert.match(whale,/alt="Primeiro Ministro Dimitri"/);
  for(const name of ['hidra','tritao','peixe-espada','obeaune'])assert.ok(whale.includes('assets/mobs/'+name+'.png'),name);
  assert.match(whale,/30 × Tora/);
  assert.match(whale,/1 × Gusli/);
  run("accessQuery='Gusli'");assert.equal(run("accessEntries().length"),1);run("accessQuery=''");
  const turtle=run("accessReference(db.quests.find(q=>q.name==='Passeio pela Ilha').access)");
  for(const name of ['Vovô Tartaruga','Diário de Bordo','Barqueiro'])assert.ok(turtle.includes(name),name);
  assert.match(run("accessReference(db.quests.find(q=>q.name==='Bonecas Delicadas').access)"),/1 × Passe Imperial/);
  assert.match(run("accessReference(db.quests.find(q=>q.name==='Arauto do Templo').access)"),/3 × Água Benta/);
  assert.match(run("accessReference(db.quests.find(q=>q.name==='Risadas no Subsolo').access)"),/1 × Chave para o Subterrâneo/);
  assert.match(run("accessReference(db.quests.find(q=>q.name==='Resgatar Amigos').access)"),/Paul/);
  const rudus=run("accessReference(db.quests.find(q=>q.name==='Depósito Rudus I').access)");
  for(const name of ['Tess (Philopontess)','Elena Bolkova','Lukie','Membro da Rebelião'])assert.ok(rudus.includes('alt="'+name+'"'),name);
  assert.match(rudus,/Caçar 10 Dolor/);
  // Direct plates: portraits are not hidden inside the access details, and
  // map examples and verified item drops reuse exact, existing monster PNGs.
  const drop=run("boardDropVisuals(db.quests.find(q=>q.objectives.some(o=>o.target==='Coração de Sereia')))");
  assert.match(drop,/Monstros que fornecem os itens/);
  assert.match(drop,/assets\/mobs\/obeaune.png/);
  assert.match(run("boardMapMonsterVisuals(db.quests.find(q=>q.maps.includes('verus01')))"),/Monstros do mapa · 3 fichas de combate/);
  const odin=run("boardMapRoster('odin_past')");
  assert.match(odin,/Angelgolt Rosa/);
  assert.match(odin,/Sagrado 4/);
  assert.match(odin,/Imune: Sagrado/);
  assert.match(odin,/Plasma Espectral/);
  const sauna=run("boardMapRoster('ba_bath')");
  assert.match(sauna,/<img[^>]+alt="Carpa Escaldada"/);
  assert.match(sauna,/Imagem pendente/);
  const nogg=run("boardMapRoster('mag_dun03')");
  assert.match(nogg,/Exterminador[^<]* <span[^>]*>Neutro 2/);
  assert.doesNotMatch(nogg,/assets\/mobs\/exterminador.png/);
  assert.equal(run("db.quests.find(q=>q.maps.includes('odin_past')).objectives.length"),1);
  assert.match(run("mapSheetContent({map:'odin_past',id:db.quests.find(q=>q.maps.includes('odin_past')).id})"),/Monstros do mapa/);
  for(const row of Object.values(data.boardMapMonsters).flatMap(r=>r.entries))assert.ok(knownKeys.has('mob:'+row.id));
  assert.match(run("boardNpcVisuals(db.quests.find(q=>q.npc==='Zeca'))"),/alt="Zeca"/);
  assert.match(run("boardNpcVisuals(db.quests.find(q=>q.npc==='Padre Lúcifer'))"),/Padre Lúcifer/);
  assert.match(run("boardNpcVisuals(db.quests.find(q=>q.npc==='Padre Lúcifer'))"),/<img[^>]+alt="Padre Lúcifer"/);

  // Shared prerequisites must remain scoped to the dependent Eden missions.
  for(const title of ['Banquete Real','Terra Gloria','Novo Mundo · acesso rápido','Alternativa ao acesso rápido · Outra Dimensão']) assert.ok(rudus.includes(title),title);
  assert.doesNotMatch(rudus,/17.1 · Ilusión<\/summary>/);
  assert.ok(rudus.includes('alt="Pessoa Incomum"'));
  assert.match(initial,/17.1 · Ilusión/);
  assert.match(initial,/alt="Secretário"/);
  assert.doesNotMatch(whale,/Roteiros de acesso e pré-requisitos/);
  const early=run("accessReference(db.quests.find(q=>q.access.title==='Para o Novo Mundo').access)");
  assert.match(early,/Agente Pata de Gato/);
  assert.match(early,/Outra Dimensão/);
  assert.doesNotMatch(early,/Terra Gloria/);
  run("accessQuery='Consultar a Rekenber'");assert.ok(run("accessEntries().length")>0);run("accessQuery=''");

  run("delete window.EdenPackedVisuals;delete window.EdenMobSprites");

  assert.equal(Object.keys(data.itemReferences).length,63);
  const sea=data.quests.find(q=>q.id==='daily-sea-essencias');
  assert.equal(sea.objectives[0].target,'Essência Abismal');
  assert.equal(sea.objectives[0].count,10);
  assert.equal(sea.xpBase,4441860);
  assert.equal(sea.rewardItems[0].id,25271);
  assert.equal(data.quests.filter(q=>q.group==='Ilusão do Mar'&&q.kind==='daily').length,4);
  assert.match(run("repeatInfo(db.quests.find(q=>q.id==='daily-maze-silvano-i'))"),/Entrega: Silvano/);
  const weekly=run("illusionWeekly(db.standaloneAccesses.find(a=>a.id==='ilusao-labirinto'))");
  assert.match(weekly,/apenas uma das quatro/);
  for(const n of ['Andrea','Agnes','Silvano','Cecília'])assert.match(weekly,new RegExp('Purificar '+n));
  assert.match(weekly,/3 × Lanterna Fraca/);
  assert.match(weekly,/data-id="weekly-maze-purificacao"/);
  const weeklyQuest=data.quests.find(q=>q.kind==='weekly');
  assert.equal(data.quests.filter(q=>q.kind==='weekly').length,1);
  assert.equal(weeklyQuest.objectives.length,1);
  assert.deepEqual(weeklyQuest.repeat,{frequency:'weekly'});
  const weeklyHtml=run("card(db.quests.find(q=>q.kind==='weekly'),true)");
  assert.match(weeklyHtml,/Selecione a missão sorteada/);
  assert.match(weeklyHtml,/data-action="objective"[^>]+disabled/);
  assert.match(weeklyHtml,/Dia de reinício não confirmado/);
  assert.doesNotMatch(weeklyHtml,/Reinício diário/);

  assert.equal(data.quests.filter(q=>q.group==='Ilusão do Labirinto'&&q.name.startsWith('Purificar ')).length,0);
  const frozen=data.quests.find(q=>q.id==='daily-frozen-sort');
  assert.equal(frozen.objectives.length,2);
  assert.equal(frozen.objectives[1].count,10);
  assert.deepEqual(frozen.objectives[1].mobIds,[3792,3793,3794,3795]);
  assert.equal(run("F.questCombatObjectives(db.quests.find(q=>q.id==='daily-frozen-sort'),db).filter(o=>o.action==='caçar').length"),4);
  assert.match(run("monsterCombatPanel(db.quests.find(q=>q.id==='daily-frozen-sort'))"),/Gazeti de Cristal/);
  assert.match(run("monsterCombatPanel(db.quests.find(q=>q.id==='daily-frozen-sort'))"),/Cristal de Gelo/);
  assert.match(run("card(db.quests.find(q=>q.id==='daily-turtle-memoria'),true)"),/tur_d04_i 26\/167/);
  assert.equal(data.quests.filter(q=>q.kind==='daily').length,57);
  for(const shard of fs.readdirSync('web').filter(x=>/^packed-visuals-\d+\.js$/.test(x)).sort())vm.runInContext(fs.readFileSync('web/'+shard,'utf8'),context);
  for(const [id,mob,level,map,xp,job,element] of [
    ['daily-172-armazem',20682,160,'ba_2whs01',4431108,3101760,'Sombrio'],
    ['daily-172-subsolo',20637,170,'ba_2whs02',5974540,4182156,'Neutro']
  ]){
    const q=data.quests.find(q=>q.id===id);
    assert.deepEqual([q.objectives[0].mobIds[0],q.objectives[0].count,q.level,q.maps[0],q.xpBase,q.xpJob,q.objectives[0].element,q.objectives[0].elementLevel],[mob,20,level,map,xp,job,element,2]);
    assert.match(run('monsterThumbnail(db.quests.find(q=>q.id==='+JSON.stringify(id)+').objectives[0])'),/src="data:image\/png;base64,/);
    assert.match(run('card(db.quests.find(q=>q.id==='+JSON.stringify(id)+'),true)'),/src="data:image\/png;base64,[^"]+" alt="Vale Varmida"/);
    assert.equal(episodeData.episodes.find(e=>e.id==='17-2').daily.find(d=>d.plannerQuestId===id).minLevel,level);
  }
  for(const [id,ids,base,job] of [['daily-172-faxina-esgoto',[20685,20686,20687],5065368,3545696],['daily-172-faxina-usina',[20688,20689,20690],5197368,3638096]]){
    const q=data.quests.find(q=>q.id===id);
    assert.deepEqual(q.objectives.map(o=>o.mobIds[0]),ids);
    assert.equal(q.objectives.reduce((sum,o)=>sum+o.count,0),132);
    assert.deepEqual([q.xpBase,q.xpJob,q.rewardItems[0].count],[base,job,2]);
  }
  const bio172=data.quests.find(q=>q.id==='daily-172-bioeletronica');
  assert.deepEqual(bio172.objectives,[{action:'coletar',target:'Chip de Batata',count:10}]);
  assert.equal(bio172.collectionSources[0].mobId,20692);
  assert.match(run("collectionSourcePanel(db.quests.find(q=>q.id==='daily-172-bioeletronica'))"),/Sanare Viciada/);
  assert.match(run("collectionSourcePanel(db.quests.find(q=>q.id==='daily-172-bioeletronica'))"),/Drop base: 20%/);
  assert.match(run("monsterThumbnail({action:'coletar',target:'Chip de Batata'})"),/src="data:image\/png;base64,/);
  assert.equal(run("populationImage({id:20688,name:'Bellare Elite'})"),'');
  assert.equal(data.campaignMonsterProfiles[20688].expBase,19701);
  assert.equal(data.campaignMonsterProfiles[20699].expBase,0);
  for(const [id,mob,map,base,job] of [
    ['daily-172-tracas',20683,'ba_lib',910040,637040],
    ['daily-172-livros',20684,'ba_lib',934000,653800],
    ['daily-172-sucata',20679,'ba_maison',500000,500000]
  ]){
    const q=data.quests.find(q=>q.id===id);
    assert.deepEqual([q.objectives[0].mobIds[0],q.objectives[0].count,q.maps[0],q.xpBase,q.xpJob,q.rewardItems[0].count],[mob,20,map,base,job,2]);
    assert.match(run('monsterThumbnail(db.quests.find(q=>q.id==='+JSON.stringify(id)+').objectives[0])'),/src="data:image\/png;base64,/);
    assert.equal(q.access.title,'Silêncio na Biblioteca — concluir investigação');
  }
  const tx172=data.quests.find(q=>q.id==='daily-172-transmissor');
  assert.equal(tx172.objectives[0].action,'coletar');
  assert.equal(tx172.objectives[0].count,10);
  assert.equal(tx172.collectionSources[0].questId,17340);
  assert.deepEqual([tx172.collectionSources[0].percent,tx172.collectionSources[0].alternatePercent],[50,30]);
  const txPanel=run("collectionSourcePanel(db.quests.find(q=>q.id==='daily-172-transmissor'))");
  assert.match(txPanel,/inserção direta no inventário/);assert.match(txPanel,/50% · guia: 30%/);assert.doesNotMatch(txPanel,/Drop base:/);
  assert.match(run("monsterThumbnail({action:'coletar',target:'Comunicador de Autômato'})"),/src="data:image\/png;base64,/);
  assert.equal(run("routeSearchMatch(db.quests.find(q=>q.id==='daily-172-transmissor'),'beta quebrada')"),true);

  const pitayas=data.quests.find(q=>q.id==='daily-172-pitayas');
  assert.equal(pitayas.objectives.length,1);
  assert.equal(pitayas.objectives[0].count,20);
  assert.deepEqual(pitayas.objectives[0].mobIds,[20649,20650,20651,20652,20653]);
  assert.deepEqual([pitayas.level,pitayas.xpBase,pitayas.xpJob,pitayas.rewardItems[0].count],[150,1800000,1320000,2]);
  assert.equal(run("F.questCombatObjectives(db.quests.find(q=>q.id==='daily-172-pitayas'),db).filter(o=>o.action==='caçar').length"),5);
  assert.match(run("monsterCombatPanel(db.quests.find(q=>q.id==='daily-172-pitayas'))"),/Pitaya Roxa/);
  const sauna172=data.quests.find(q=>q.id==='daily-172-sauna-agua');
  assert.deepEqual(sauna172.objectives.map(o=>o.count),[10,10,5]);
  assert.deepEqual(sauna172.collectionSources.map(c=>c.mobId),[20633,20634]);
  const saunaPanel=run("collectionSourcePanel(db.quests.find(q=>q.id==='daily-172-sauna-agua'))");
  assert.match(saunaPanel,/guia: 30%/);assert.match(saunaPanel,/também alvo da caçada/);
  assert.doesNotMatch(saunaPanel,/NaN|Drop base:/);
  assert.match(run("monsterThumbnail({action:'coletar',target:'Peça de Autômata Quebrada'})"),/src="data:image\/png;base64,/);
  assert.deepEqual(data.quests.find(q=>q.id==='daily-172-sauna-peixes').objectives.map(o=>o.count),[15,15]);

  run('delete window.EdenPackedVisuals');

  assert.equal(data.quests.find(q=>q.id==='daily-turtle-desejo').maps[0],'tur_d04_i');
  assert.equal(data.quests.find(q=>q.id==='daily-vampire-sonho').objectives[0].mobIds[0],3754);

  for(const group of ['Ilusão de Luanda','Ilusão das Gêmeas']){
    const rows=data.quests.filter(q=>q.group===group&&q.kind==='daily');
    assert.equal(rows.length,4);
    for(const q of rows){
      assert.equal(q.npcCoord,group==='Ilusão de Luanda'?'com_d02_i 238 266':'anthell02 177 190');
      assert.deepEqual(q.rewardItems,[{id:25271,name:'Pedra Ilusional',count:1}]);
      assert.match(run("card(db.quests.find(q=>q.id==="+JSON.stringify(q.id)+"),true)"),/1 × Pedra Ilusional/);
    }
  }
  assert.match(run("repeatInfo(db.quests.find(q=>q.id==='daily-twin-levantamento'))"),/Missão repetível/);
  for(const [id,target,count,base,job] of [
    ['daily-luanda-amostra-wootan','Símbolo de Wootan',3,4300000,2800000],
    ['daily-luanda-amostra-megalito','Símbolo de Megalito',3,4300000,2800000],
    ['daily-twin-levantamento','Areia Ressecada',20,2446980,1849650],
    ['daily-twin-fonte','Líquido Opaco',20,2423850,1842825],
    ['daily-twin-memorias','Pele de Formiga',20,2395320,1805400]
  ]){
    const q=data.quests.find(q=>q.id===id);
    assert.equal(q.objectives[0].target,target);assert.equal(q.objectives[0].count,count);
    assert.equal(q.xpBase,base);assert.equal(q.xpJob,job);
    assert.match(q.objectives[0].note,/Drops cadastrados/);
  }

  assert.match(run("compactObjectiveSummary([{action:'coletar',target:'Coração de Sereia',count:2},{action:'coletar',target:'Dobrão',count:1}])"),/assets\/items\/950.png.*2 × Coração de Sereia.*1 × Dobrão/);
  assert.match(run("monsterThumbnail({action:'coletar',target:'Coração de Sereia'})"),/assets\/items\/950.png/);
  run("var savedItemImg=db.itemReferences['Areia Molhada'].image;delete db.itemReferences['Areia Molhada'].image");
  assert.equal(run("monsterThumbnail({action:'coletar',target:'Areia Molhada'})"),'');
  run("window.EdenGitVisuals={get:(kind,id)=>kind==='item'&&id===7124?'fixture.png':''}");
  assert.match(run("monsterThumbnail({action:'esconder',target:'Areia Molhada'})"),/fixture\.png/);
  run("db.itemReferences['Areia Molhada'].image=savedItemImg");
  assert.equal(run("monsterThumbnail({action:'coletar',target:'Dobrão falso'})"),'');
  run("delete window.EdenGitVisuals");

  assert.equal(run("filtered().length"),data.quests.filter(q=>q.level<=100).length);
  // A reference is a voluntary external link only if an exact local thumbnail is unavailable.
  const sprites=JSON.parse(fs.readFileSync('web/monster-sprites.js','utf8').match(/Object.freeze\((\{[\s\S]*\})\)/)[1]);
  const targets=new Set(data.quests.flatMap(q=>q.objectives.filter(o=>o.action==='caçar'&&!o.anyMonster&&!o.variantRequired&&!o.mobIds&&o.target!=='Monstros do mapa').map(o=>o.target)));
  assert.ok(targets.size>=345);
  assert.ok(Object.keys(sprites).length>=159);
  for(const target of targets)assert.ok(sprites[target]||data.monsterReferences[target],target);
  assert.equal(data.monsterReferences['Golem Ancestral'].id,20271);
  assert.equal(data.monsterReferences['Ursinho Azul'].id,20259);
  assert.match(run("npcReferenceLink('moc_para01 29 35')"),/4559.*Estoquista/);
  assert.equal(run("npcReferenceLink('moc_para01 29/34')"),'');
  assert.match(run("boardReferenceLink('130+')"),/assets\/boards\/4551.png/);
  assert.match(run("boardReferenceLink('130+')"),/44\/38/);
  assert.equal(run("boardReferenceLink('Diárias')"),'');
  assert.equal(run("verifiedNpcLink({id:4559,name:'Estoquista',url:'https://ragnaplace.com/pt/ro/latam/npc/4560'})"),'');

  // Mock paths exercise rendering without bundling an invented or unauthorized portrait.
  run("var savedNpcImage=db.npcReferences['moc_para01 29/35'].image;delete db.npcReferences['moc_para01 29/35'].image");
  assert.doesNotMatch(run("npcReferenceLink('moc_para01 29/35')"),/<img/);
  run("db.npcReferences['moc_para01 29/35'].image={path:'assets/npcs/4559.png',source:'captura própria (teste)',permission:'autorização (teste)'}");
  assert.match(run("npcReferenceLink('moc_para01 29/35')"),/<img[^>]+src="assets\/npcs\/4559.png"[^>]+alt="Estoquista"/);
  run("db.npcReferences['moc_para01 29/35'].image.path='assets/npcs/4551.png'");
  assert.doesNotMatch(run("npcReferenceLink('moc_para01 29/35')"),/<img/);
  run("if(savedNpcImage)db.npcReferences['moc_para01 29/35'].image=savedNpcImage;else delete db.npcReferences['moc_para01 29/35'].image");
  run("var savedBoardImage=db.boardReferences['130+'].image;db.boardReferences['130+'].image={path:'assets/boards/4551.png',source:'captura própria (teste)',permission:'autorização (teste)'}");
  assert.match(run("boardReferenceLink('130+')"),/<img[^>]+src="assets\/boards\/4551.png"/);
  run("delete db.boardReferences['130+'].image.permission");
  assert.doesNotMatch(run("boardReferenceLink('130+')"),/<img/);
  run("if(savedBoardImage)db.boardReferences['130+'].image=savedBoardImage;else delete db.boardReferences['130+'].image");

  for(const [target,reference] of Object.entries(data.monsterReferences)){
    context.refTarget=target; context.refURL=reference.url;
    assert.ok(run("monsterReferenceLinks({objectives:[{action:'caçar',target:refTarget}]}).includes(refURL)"), target);
  }

  const missing = data.quests.find(q=>q.kind==='plate'&&q.objectives.some(o=>o.target==='Megalodon'));
  assert.ok(missing, 'Megalodon mission exists');
  context.missingQuest=missing;
  assert.ok(run("card(missingQuest,true).includes('Ficha e imagem online:')"));
  assert.ok(run("card(missingQuest,true).includes('https://ragnaplace.com/pt/ro/latam/mob/1064')"));
  assert.ok(!run("card(missingQuest,false).includes('Ficha e imagem online:')"));
  run("window.EdenMobSprites={'Megalodon':'assets/mobs/megalodon.png'}");
  assert.ok(!run("monsterReferenceLinks({objectives:[{action:'caçar',target:'Megalodon'}]}).includes('Megalodon')"));
  assert.ok(run("monsterThumbnail({action:'caçar',target:'Megalodon'}).includes('assets/mobs/megalodon.png')"));
  run("delete window.EdenMobSprites");
  assert.equal(run("monsterReferenceLinks({objectives:[{action:'caçar',target:'Megalodon',anyMonster:true},{action:'caçar',target:'Monstros do mapa'},{action:'coletar',target:'Megalodon'}]})"),"");
  assert.equal(run("monsterReferenceLinks({objectives:[{action:'caçar',target:'Megalodon'},{action:'caçar',target:'Megalodon'}]}).match(/href=/g).length"),1);
  run("var savedRef=db.monsterReferences.Megalodon; db.monsterReferences.Megalodon={id:1064,url:'https://example.com/mob/1064'}");
  assert.equal(run("monsterReferenceLinks({objectives:[{action:'caçar',target:'Megalodon'}]})"),"");
  run("db.monsterReferences.Megalodon=savedRef");
  assert.match(run("monsterThumbnail({action:'entregar',target:'Perna de Gafanhoto'})"),/assets\/items\/940.png/);
  assert.match(run("monsterThumbnail({action:'coletar',target:'Coração de Sereia'})"),/assets\/items\/950.png/);
  assert.equal(run("monsterThumbnail({action:'entregar',target:'Item inexistente'})"),'');
  assert.match(run("monsterThumbnail({action:'coletar',target:'Tronco Estéril'})"),/assets\/items\/1068.png/);
  assert.match(run("gitVisualThumbnail('map','pay_fild03','Payon')"),/assets\/maps\/pay_fild03.webp/);
  assert.doesNotMatch(run("gitVisualThumbnail('map','../pay_fild03','Payon')"),/assets\/maps/);
  run("window.EdenPersonalOffline=true;window.EdenOfflineAssets={'assets/maps/pay_fild03.webp':'data:image/webp;base64,UklGRg=='}");
  assert.match(run("gitVisualThumbnail('map','pay_fild03','Payon')"),/data:image\/webp;base64,UklGRg==/);
  run("delete window.EdenPersonalOffline;delete window.EdenOfflineAssets");

  // APK-base 4: an indexed entity renders an image directly, not an external link.
  run("window.EdenGitVisuals={supported:()=>true,get:(kind,id)=>kind==='mob'&&id===1064?'git-visuals/mob-1064.png':kind==='npc'&&id===4559?'git-visuals/npc-4559.png':'',stats:()=>({available:159,saved:0,running:false,total:0})}");
  assert.match(run("card(missingQuest,true)"),/<img[^>]+src="git-visuals\/mob-1064.png"/);
  assert.doesNotMatch(run("monsterReferenceLinks({objectives:[{action:'caçar',target:'Megalodon'}]})"),/href=/);
  assert.match(run("npcReferenceLink('moc_para01 29/35')"),/<img[^>]+src="git-visuals\/npc-4559.png"/);
  assert.doesNotMatch(run("npcReferenceLink('moc_para01 29/35')"),/href=/);
  // Even in the native shell, uninstalled reference images retain an explicit source.
  run("window.EdenGitVisuals.get=()=>''");
  assert.match(run("monsterReferenceLinks({objectives:[{action:'caçar',target:'Megalodon'}]})"),/href="https:\/\/ragnaplace\.com\/pt\/ro\/latam\/mob\/1064"/);
  run("seraviImageBackup=db.npcReferences['comodo 166/137'].image");
  run("delete db.npcReferences['comodo 166/137'].image");
  assert.match(run("npcReferenceLink('comodo 166/137')"),/Ver ficha online/);
  run("db.npcReferences['comodo 166/137'].image=seraviImageBackup");
  run("delete db.itemReferences['Areia Molhada'].image");
  assert.match(run("pendingItemLinks({objectives:[{action:'coletar',target:'Areia Molhada'}]})"),/href="https:\/\/ragnaplace\.com\/pt\/ro\/latam\/item\/7124"/);
  run("db.itemReferences['Areia Molhada'].image=savedItemImg");
  assert.equal(run("pendingItemLinks({objectives:[{action:'coletar',target:'Perna de Gafanhoto'}]})"),'');
  run("var savedMapSprites=window.EdenMapSprites;var mapCopy=Object.assign(Object.create(null),window.EdenMapSprites);delete mapCopy['moro_vol'];window.EdenMapSprites=mapCopy;");
  assert.match(run("pendingMapLink('moro_vol')"),/href="https:\/\/latamro\.com\/mapa\/moro_vol\/"/);
  run("window.EdenMapSprites=savedMapSprites");
  assert.equal(run("pendingMapLink('pay_fild03')"),'');
  assert.equal(run("pendingMapLink('../moro_vol')"),'');
  assert.match(run("gitVisualSettings()"),/Baixar todas as imagens do Git/);
  run("delete window.EdenGitVisuals");
  vm.runInContext(fs.readFileSync('web/monster-sprites.js','utf8'),context);
  run("window.EdenVisuals={get:()=>'',stats:()=>({total:0,bundled:0,availableCounts:{item:0}})}");
  const coverage=run("visualSettings()");
  run("window.EdenVisuals.get=(kind,id)=>kind==='map'&&id==='iz_dun02'?'data:image/png;base64,AAAA':''");
  assert.match(run("gitVisualThumbnail('map','iz_dun02','Navio')"),/private-visual[^>]+data:image\/png;base64,AAAA/);
  assert.match(run("visualSettings()"),/Mapas de missões <b>249\/257/);
  run("window.EdenVisuals.get=()=>''");

  for(const value of ['Placas <b>7/7','NPCs cadastrados <b>409/453','Variantes de NPC <b>3/5','Monstros do Éden <b>345/345','Monstros da placa 130+ <b>41/158','Itens de missões <b>43/63','Mapas de missões <b>249/257','Itens/monstros de acesso <b>34/52','Monstros dos mapas ilusionais <b>33/70'])assert.ok(coverage.includes(value),value);
  run("window.EdenGitVisuals={supported:()=>true,get:(kind,id)=>kind==='item'&&id===7124?'git-visuals/item-7124.png':'',stats:()=>({available:1,onDemand:1})}");
  assert.match(run("visualSettings()"),/Itens de missões <b>43\/63/);
  run("delete window.EdenGitVisuals;delete window.EdenVisuals;delete window.EdenMobSprites");
  // Mission ranges are live, inclusive, persisted, and independent of eligibility.
  run("var savedRangePrefs=JSON.stringify(getPrefs()), savedRangeLevel=profile().level, savedRangeView=view, savedRangeProgress=JSON.stringify(profile().progress); state.prefs={...getPrefs(),...cleanFilterSet({})}; profile().level=170; view='catalog'");
  handlers.change({target:{id:'exact',value:'range',dataset:{}}});
  assert.equal(run("getPrefs().rangeMode"),true);
  assert.equal(run("bulkCandidates('level').length"),0);
  const bound=(id,value)=>handlers.input({target:{id,value,dataset:{}}});
  bound('level-min','160');bound('level-max','190');
  assert.equal(run("filtered().length"),data.quests.filter(q=>q.level>=160&&q.level<=190).length);
  assert.equal(run("filtered().every(q=>q.level>=160&&q.level<=190)"),true);
  assert.equal(run("bulkCandidates('filtered').every(q=>q.level<=170)"),true);
  assert.equal(run("bulkCandidates('level').every(q=>q.level>=160&&q.level<=170)"),true);
  assert.match(run("activeFilterChips()"),/160–190/);
  assert.match(run("levelRangeFields(getPrefs())"),/Nível mínimo/);
  assert.equal(run("cleanState(JSON.parse(JSON.stringify(state))).prefs.facets.maxLevel"),'190');
  assert.equal(run("cleanFilterSet(getPrefs()).rangeMode"),true);
  bound('level-min','');assert.equal(run("filtered().length"),data.quests.filter(q=>q.level<=190).length);
  bound('level-min','160');bound('level-max','');assert.equal(run("filtered().length"),data.quests.filter(q=>q.level>=160).length);
  bound('level-max','150');assert.equal(run("filtered().length"),0);
  assert.match(run("levelRangeError(getPrefs().facets)"),/não pode/);
  bound('level-max','190');bound('level-max','301');assert.equal(run("getPrefs().facets.maxLevel"),'190');
  run("applyFacet('levels','180',true)");assert.equal(run("getPrefs().rangeMode"),false);
  assert.equal(run("filtered().length"),data.quests.filter(q=>q.level===180).length);
  handlers.change({target:{id:'exact',value:'range',dataset:{}}});bound('level-min','160');bound('level-max','190');
  run("removeFacet('levelRange','')");assert.equal(run("getPrefs().rangeMode"),false);
  assert.equal(run("JSON.stringify(profile().progress)===savedRangeProgress"),true);
  run("state.prefs=JSON.parse(savedRangePrefs);profile().level=savedRangeLevel;view=savedRangeView");
  // An exploratory text search includes above-level missions; bulk selection remains gated.
  run("profile().level=50; state.prefs.query='magmaring'");
  assert.equal(run("filtered().length"),1);
  assert.equal(run("filtered()[0].level"),100);
  assert.equal(run("bulkCandidates('filtered').length"),0);
  assert.ok(run("card(filtered()[0],true).includes('Indisponível para seu nível')"));
  assert.ok(run("card(filtered()[0],true).includes('Seu nível: 50 · Requer nível 100')"));
  assert.ok(run("card(filtered()[0],true).includes('/navi ve_fild03')"));
  assert.ok(run("card(filtered()[0],true).includes('Planejar para depois')"));
  run("state.prefs.query='mutacao vulcanica'");
  assert.equal(run("filtered()[0].name"),"Mutação Vulcânica");
  run("state.prefs.exact='40'");
  assert.equal(run("filtered().length"),0,'Explicit level still applies');
  run("state.prefs.exact=''; state.prefs.facets.elements=['Terra']");
  assert.equal(run("filtered().length"),0,'Other filters still apply');
  run("state.prefs.facets=F.empty(); state.prefs.query='   '");
  assert.equal(run("filtered().length"),data.quests.filter(q=>q.level<=50).length);
  run("profile().level=100;state.prefs.query='magmaring'");
  assert.equal(run("bulkCandidates('filtered').length"),1);
  assert.ok(!run("card(filtered()[0]).includes('Indisponível para seu nível')"));
  run("state.prefs.board='100–110'; state.prefs.exact='100'; state.prefs.query='magmaring'");
  assert.equal(run("filtered().length"),1);
  assert.equal(run("filtered()[0].name"),"Mutação Vulcânica");
  run("var qTest=filtered()[0]; setEntry(qTest,e=>{e.selected=true})");
  assert.equal(run("status(qTest)"),"working");
  run("setEntry(qTest,e=>{e.checks=[0]})");
  assert.equal(run("status(qTest)"),"ready");
  run("setEntry(qTest,e=>{e.delivered=true})");
  assert.equal(run("status(qTest)"),"delivered");
  assert.equal(JSON.parse(store["eden.state.v1"]).profiles.default.progress["100-110-100-mutacao-vulcanica"].delivered,true);
  run("state.prefs.board='130+'; state.prefs.eligible=false; state.prefs.exact='140'; state.prefs.query='prisão'");
  assert.equal(run("filtered()[0].maps[0]"),"prt_prison");
  assert.equal(run("filtered()[0].access.type"),"quest");
  assert.ok(run("card(filtered()[0],true).includes('/navi prt_prison')"));
  assert.ok(run("route().includes('Entregues')"));
  // A quest with unknown/removed map must not emit an invalid navigation command.
  assert.ok(run("card({...qTest,maps:[],mapEvidence:'suggested'},true).includes('Mapa a confirmar')"));
  assert.ok(!run("card({...qTest,maps:[],mapEvidence:'suggested'},true).includes('/navi undefined')"));
  assert.equal(run("externalLink('javascript:alert(1)','x')"),'');
  assert.ok(run("card({...qTest,name:'<script>erro</script>'}).includes('&lt;script&gt;erro&lt;/script&gt;')"));
  assert.throws(()=>run(`cleanState(JSON.parse('{"active":"__proto__","profiles":{"__proto__":{}}}'))`));
  run("var testSet=new Set(); expandItem(testSet,'a',2);expandItem(testSet,'b',2);expandItem(testSet,'c',2)");
  assert.equal(run("Array.from(testSet).join(',')"),"b,c");
  run("expandItem(testSet,'d',0);expandItem(testSet,'e',0)");
  assert.equal(run("testSet.size"),4);
  assert.equal(run("cleanState(fresh()).prefs.missionLimit"),1);
  assert.equal(run("cleanState({...fresh(),prefs:{board:'100–110',eligible:false}}).prefs.eligible"),true);
  assert.equal(run("cleanState({...fresh(),prefs:{...fresh().prefs,boardLimit:0,missionLimit:5}}).prefs.missionLimit"),5);
  run("state.prefs.pageSize=12; pages.clear(); var sample=Array.from({length:29},(_,i)=>i)");
  assert.equal(run("pageOf('test',sample).rows.length"),12);
  run("pages.set('test',1)");
  assert.equal(run("pageOf('test',sample).rows[0]"),12);
  run("pages.set('test',10)");
  assert.equal(run("pageOf('test',sample).current"),2);
  assert.equal(run("pageOf('test',sample).rows.length"),5);
  run("state.prefs.pageSize=0");
  assert.equal(run("pageOf('test',sample).rows.length"),29);
  assert.equal(run("cleanState({...fresh(),prefs:{...fresh().prefs,pageSize:0}}).prefs.pageSize"),0);
  // Independent saved board orders; unknown XP is never treated as zero.
  assert.equal(run("Object.keys(cleanState(fresh()).prefs.boardSorts).length"),0);
  assert.equal(run("JSON.stringify(cleanState({...fresh(),prefs:{boardSorts:{'1–39':'az','100–110':'xp','40–69':'bogus','Todas':'job'}}}).prefs.boardSorts)"),'{"1–39":"az","100–110":"xp"}');
  run("var sortSample=[{id:'b',name:'Bicho',xpBase:12,xpJob:50,level:10,maps:['pay_fild01']},{id:'a',name:'Água',xpBase:0,xpJob:50,level:20,maps:[]},{id:'c',name:'Caveira',xpBase:null,xpJob:null,level:5,maps:[]}]");
  assert.equal(run("sortBoardRows(sortSample,'xp').map(q=>q.id).join('')"),'bac');
  assert.equal(run("sortBoardRows(sortSample,'xp-asc').map(q=>q.id).join('')"),'abc');
  assert.equal(run("sortBoardRows(sortSample,'job').map(q=>q.id).join('')"),'abc');
  assert.equal(run("sortBoardRows(sortSample,'az').map(q=>q.id).join('')"),'abc');
  assert.equal(run("sortBoardRows(sortSample,'za').map(q=>q.id).join('')"),'cba');
  assert.equal(run("sortBoardRows(sortSample,'level-desc').map(q=>q.id).join('')"),'abc');
  assert.equal(run("sortSample.map(q=>q.id).join('')"),'bac','original list unchanged');
  // BioLab: the title exposes the LATAM name while retaining the old board label.
  const bio=data.quests.filter(q=>['lhz_dun02','lhz_dun03'].includes(q.maps[0])&&q.id.includes('-cobaia-'));
  assert.equal(bio.length,12);
  for(const q of bio)assert.ok(q.name.startsWith(q.objectives[0].target+' — Cobaia '));
  run("state.prefs= fresh().prefs; profile().level=131; state.prefs.query='laura wendell'");
  assert.equal(run("filtered()[0].id"),"120-140-130-cobaia-mago");
  assert.ok(run("card(filtered()[0]).includes('Laurell Weinder — Cobaia Mago')"));
  run("state.prefs.query='cobaia mago'");
  assert.equal(run("filtered()[0].id"),"120-140-130-cobaia-mago");
  run("state.prefs.query='laurell weinder';var bioQuest=db.quests.find(q=>q.id==='120-140-130-cobaia-mago');setEntry(bioQuest,e=>{e.selected=true;e.checks=[0]});reconcileProgress()");
  assert.equal(run("status(bioQuest)"),"ready");
  // The level 130 champion keeps its distinct identity, class label and search aliases.
  const champion=data.quests.find(q=>q.id==='especial-laurell-weinder-alfa');
  assert.equal(champion.name,'Laurell Weinder Alfa — Cobaia Mago');
  assert.equal(champion.board,'Especiais');
  assert.equal(champion.level,130);
  assert.equal(champion.objectives[0].target,'Laurell Weinder Alfa');
  assert.equal(champion.objectives[0].count,null);
  assert.ok(champion.objectives[0].note.includes('3 Laurell Weinder Alfa; respawn de 3 min'));
  assert.ok(champion.objectives[0].note.includes('meta de abates da missão especial não foi confirmada'));
  assert.ok(run("card(db.quests.find(q=>q.id==='especial-laurell-weinder-alfa'),true).includes('Quantidade a confirmar')"));
  assert.ok(run("card(db.quests.find(q=>q.id==='especial-laurell-weinder-alfa'),true).includes('População do mapa: 3 Laurell Weinder Alfa')"));

  assert.deepEqual(champion.maps,['lhz_dun02']);
  run("state.prefs.query='laura wendel alpha'");
  assert.equal(run("filtered().find(q=>q.id==='especial-laurell-weinder-alfa').name"),champion.name);
  assert.ok(run("card(db.quests.find(q=>q.id==='especial-laurell-weinder-alfa'),true).includes('Laurell Weinder Alfa — Cobaia Mago')"));
  // The route search is temporary, accent-insensitive and limited to accepted quests.
  run("profile().progress={}; profile().level=131; state.prefs.query='magmaring'; var testBio=db.quests.find(q=>q.id==='120-140-130-cobaia-mago'); setEntry(testBio,e=>{e.selected=true;e.checks=[0];e.delivered=true}); var testMagma=db.quests.find(q=>q.id==='100-110-100-mutacao-vulcanica');setEntry(testMagma,e=>e.selected=true); routeQuery='biolab 2 laur'");
  assert.equal(run("searchedRoute().length"),1);
  assert.equal(run("searchedRoute()[0].id"),"120-140-130-cobaia-mago");
  run("routeQuery='LH Z no-result'");
  assert.equal(run("searchedRoute().length"),0);
  run("routeQuery='lhz_dun02'");
  assert.equal(run("searchedRoute().length"),1);
  run("routeQuery='mutacao MAG'");
  assert.equal(run("searchedRoute()[0].id"),"100-110-100-mutacao-vulcanica");
  assert.equal(run("state.prefs.query"),"magmaring");
  assert.equal(run("status(testBio)"),"delivered");
  run("routeQuery='';");
  assert.equal(run("searchedRoute().length"),2);
  console.log("OK: catálogo, filtros, busca, estados do checklist, persistência, comando navi, acesso e entradas inválidas.");
});

// Run the isolated sync bridge regression in the existing CI unit-test job.
require('./test-sync-progress.js');
