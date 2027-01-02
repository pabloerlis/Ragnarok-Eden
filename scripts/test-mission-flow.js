'use strict';
// Regression test for selecting catalog missions in batches. Runs offline with node.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const data = JSON.parse(fs.readFileSync('web/quests.json','utf8'));
const elements = new Map(), store = {};
let writes = 0, rejectWrites = false;
function element(k) {
  if(!elements.has(k))elements.set(k,{innerHTML:'',textContent:'',value:'',hidden:true,classList:{toggle(){}},addEventListener(){},showModal(){},close(){}});
  return elements.get(k);
}
const context=vm.createContext({
  document:{querySelector:element,querySelectorAll:()=>[],addEventListener(){}},
  localStorage:{getItem:k=>store[k],setItem:(k,v)=>{if(rejectWrites)throw Error('storage failure');writes++;store[k]=v;}},
  fetch:async()=>({ok:true,json:async()=>data}),
  window:{scrollTo(){},EdenFilters:require('../web/filter-engine.js')},console,setTimeout:()=>0,clearTimeout:()=>{},confirm:()=>true
});
vm.runInContext(fs.readFileSync('web/app.js','utf8'),context);
setImmediate(()=>{
  const run=code=>vm.runInContext(code,context);
  const plain=code=>JSON.parse(run('JSON.stringify('+code+')'));
  const board='100–110', expected=data.quests.filter(q=>q.board===board&&q.level<=100);
  assert.equal(expected.length>1,true);
  run("state.prefs.board='100–110'");
  assert.equal(run("bulkCandidates('board').length"),expected.length);
  run("state.prefs.query='magmaring'");
  assert.equal(run("bulkCandidates('board').length"),expected.length,'plate-wide action ignores search');
  assert.equal(run("bulkCandidates('filtered').length"),1);
  const global100=data.quests.filter(q=>q.level===100);
  assert.equal(run("bulkCandidates('level').length"),global100.length,'default exact level equals character level across all boards');
  // Do not select an exact, higher-level quest group that the character has not unlocked.
  run("state.prefs.exact='110'");
  assert.equal(run("bulkCandidates('level').length"),0);
  // Persist single batch even when the UI search hides all its other missions.
  run("state.prefs.exact='100'");
  const before=writes;
  assert.equal(run("acceptBulk('filtered')"),1);
  assert.equal(writes,before+1,'one write per batch');
  assert.equal(run("status(db.quests.find(q=>q.id==='100-110-100-mutacao-vulcanica'))"),'working');
  run("var tracked=db.quests.find(q=>q.id==='100-110-100-mutacao-vulcanica');setEntry(tracked,e=>{e.checks=tracked.objectives.map((_,i)=>i);e.delivered=true})");
  const preserved=plain('entry(tracked)');
  assert.equal(run("acceptBulk('board')"),expected.length-1);
  assert.deepEqual(plain('entry(tracked)'),preserved,'must preserve previous objectives and delivery');
  assert.equal(run("acceptBulk('board')"),0,'idempotent selection');
  const exactRemain=global100.filter(q=>!expected.includes(q));
  assert.equal(run("acceptBulk('level')"),exactRemain.length,'exact level includes all plates');
  assert.equal(run("acceptBulk('level')"),0);
  const firstBatch=[...new Set([...expected,...global100].map(q=>q.id))];
  assert.deepEqual(new Set(Object.keys(JSON.parse(store['eden.state.v1']).profiles.default.progress)),new Set(firstBatch));
  // Exact-level acceptance in the chosen plate permits newly reached levels.
  run("profile().level=110;state.prefs.exact='110';state.prefs.query='nonexistent'");
  const expected110=data.quests.filter(q=>q.level===110);
  assert.equal(run("bulkCandidates('filtered').length"),0);
  assert.equal(run("acceptBulk('level')"),expected110.length);
  // All filtered results means all, not just the first 48 rendered cards.
  run("state.profiles.alt={name:'Alt',level:300,progress:{}};state.active='alt';state.prefs={...fresh().prefs,board:'Todas'};visibleLimit=48");
  assert.ok(data.quests.length>48);
  assert.equal(run("bulkCandidates('filtered').length"),data.quests.length);
  assert.equal(run("acceptBulk('filtered')"),data.quests.length);
  assert.equal(run("Object.keys(profile().progress).length"),data.quests.length);
  assert.equal(run("Object.keys(state.profiles.default.progress).length"),firstBatch.length+expected110.length,'independent characters');
  assert.equal(run("bulkCandidates('bad-scope').length"),0);
  assert.match(run("acceptPanel()"),/data-scope="board" disabled/);
  // Full reset removes every local record, including delivered and partial.
  run("var first=Object.keys(profile().progress)[0];profile().progress[first].delivered=true;profile().progress[first].checks=[0];profile().progress.legacy={selected:true,checks:[],delivered:false};planFilter='delivered';openMissions.add(first);openSteps.add('test-step');openDetails.add(first);persist()");
  const otherBefore=plain('state.profiles.default'), prefsBefore=plain('state.prefs'), activeBefore=plain('profile()');
  assert.match(run("route()"),/data-action="clear-route"[^>]*>Limpar toda a rota/);
  rejectWrites=true;
  assert.equal(run("clearRoute()"),false,'Storage failure must restore all original records');
  assert.deepEqual(plain('profile()'),activeBefore);
  rejectWrites=false;
  const beforeClear=writes;
  assert.equal(run("clearRoute()"),true);
  assert.equal(writes,beforeClear+1,'one write for the destructive reset');
  assert.deepEqual(plain('profile()'),{name:'Alt',level:300,progress:{}});
  assert.deepEqual(plain('state.profiles.default'),otherBefore);
  assert.deepEqual(plain('state.prefs'),prefsBefore);
  assert.equal(run("planFilter"),'all');
  assert.equal(run("openMissions.size+openSteps.size+openDetails.size"),0);
  assert.deepEqual(JSON.parse(store['eden.state.v1']).profiles.alt.progress,{});
  assert.match(run("route()"),/data-action="clear-route" disabled/);
  assert.equal(run("clearRoute()"),false,'second reset is a no-op');
  assert.equal(run("acceptBulk('filtered')"),data.quests.length,'new cycle can start normally');
  run("var agencyQuest=db.quests.find(q=>q.id==='daily-agency-iz-d05-i');var localQuest=db.quests.find(q=>q.id==='daily-sea-peixes');setEntry(localQuest,e=>{e.checks=[0];e.delivered=false})");
  const localProgress=plain('entry(localQuest)');
  run('advance(agencyQuest)');
  assert.equal(run('status(agencyQuest)'),'ready');
  run('advance(agencyQuest)');
  assert.equal(run('status(agencyQuest)'),'delivered');
  run('advance(agencyQuest)');
  assert.equal(run('status(agencyQuest)'),'working');
  assert.deepEqual(plain('entry(agencyQuest).checks'),[]);
  assert.deepEqual(plain('entry(localQuest)'),localProgress);
  run("var weeklyQuest=db.quests.find(q=>q.kind==='weekly')");
  assert.equal(run('status(weeklyQuest)'),'working');
  run('advance(weeklyQuest)');
  assert.equal(run('status(weeklyQuest)'),'working','cannot finish without selecting the actual variant');
  assert.equal(run('chooseWeeklyVariant(weeklyQuest,99999)'),false);
  assert.equal(run('chooseWeeklyVariant(weeklyQuest,20521)'),true);
  assert.equal(run('displayObjectives(weeklyQuest)[0].target'),'Andrea');
  assert.equal(run('displayRewards(weeklyQuest)[0].id'),25781);
  assert.equal(run('chooseWeeklyVariant(weeklyQuest,20524)'),true,'correction before completing');
  assert.equal(run('displayObjectives(weeklyQuest)[0].target'),'Cecília');
  assert.equal(run('displayRewards(weeklyQuest)[0].id'),25784);
  assert.match(run('card(weeklyQuest,true)'),/3 × Lanterna Fraca/);
  assert.equal(run('cleanState(JSON.parse(JSON.stringify(state))).profiles.alt.progress[weeklyQuest.id].weeklyVariant'),20524);
  run('advance(weeklyQuest)');
  assert.equal(run('status(weeklyQuest)'),'ready');
  assert.equal(run('chooseWeeklyVariant(weeklyQuest,20522)'),false,'cannot transfer a completed kill');
  run('advance(weeklyQuest)');
  assert.equal(run('status(weeklyQuest)'),'delivered');
  const preservedLocal=plain('entry(localQuest)');
  run('advance(weeklyQuest)');
  assert.equal(run('status(weeklyQuest)'),'working');
  assert.equal(run('weeklyNeedsChoice(weeklyQuest)'),true);
  assert.equal(run('displayRewards(weeklyQuest).length'),0);
  assert.deepEqual(plain('entry(localQuest)'),preservedLocal);
  assert.deepEqual(plain('entry(weeklyQuest).checks'),[]);
  run("state.profiles.alt.progress[weeklyQuest.id].checks=[0];state.profiles.alt.progress[weeklyQuest.id].delivered=true;reconcileProgress()");
  assert.equal(run('status(weeklyQuest)'),'working');
  assert.deepEqual(plain('entry(weeklyQuest).checks'),[]);
  console.log('OK: lote por placa, nível e filtros, elegibilidade, seleção integral, persistência, idempotência, entregas, personagens, limpeza total, falha de armazenamento e novo ciclo.');
});
