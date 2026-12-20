// Lightweight offline unit test of the application state/rendering logic.
const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
const data = JSON.parse(fs.readFileSync("web/quests.json","utf8"));
const elements = new Map();
function element(k) {
  if (!elements.has(k)) elements.set(k,{innerHTML:"",textContent:"",value:"",hidden:true,classList:{toggle(){}},addEventListener(){},showModal(){},close(){}});
  return elements.get(k);
}
const store = {};
const context = vm.createContext({
   document:{querySelector:element,querySelectorAll:()=>[],addEventListener(){}},
   localStorage:{getItem:k=>store[k],setItem:(k,v)=>store[k]=v},
   fetch:async()=>({ok:true,json:async()=>data}),
   window:{scrollTo(){}}, console, setTimeout:()=>0,clearTimeout:()=>{},confirm:()=>true
});
vm.runInContext(fs.readFileSync("web/app.js","utf8"),context);
setImmediate(()=>{
  const run=code=>vm.runInContext(code,context);
  assert.equal(run("db.quests.length"),304);
  assert.equal(run("filtered().length"),40);
  run("state.prefs.exact='100'; state.prefs.query='magmaring'");
  assert.equal(run("filtered().length"),1);
  assert.equal(run("filtered()[0].name"),"Mutação Vulcânica");
  run("var qTest=filtered()[0]; setEntry(qTest,e=>{e.selected=true})");
  assert.equal(run("status(qTest)"),"working");
  run("setEntry(qTest,e=>{e.checks=[0]})");
  assert.equal(run("status(qTest)"),"ready");
  run("setEntry(qTest,e=>{e.delivered=true})");
  assert.equal(run("status(qTest)"),"delivered");
  assert.equal(JSON.parse(store["eden.state.v1"]).profiles.default.progress["100-110-100-mutacao-vulcanica"].delivered,true);
  run("state.prefs.board='130+'; state.prefs.exact='140'; state.prefs.query='prisão'");
  assert.equal(run("filtered()[0].maps[0]"),"prt_prison");
  assert.equal(run("filtered()[0].access.type"),"quest");
  assert.ok(run("card(filtered()[0]).includes('/navi prt_prison')"));
  assert.ok(run("route().includes('Entregues')"));
  console.log("OK: catálogo, filtros, busca, estados do checklist, persistência, comando navi e acesso.");
});
