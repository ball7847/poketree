/* Approved new-game starter initialization, selection and one-time legacy reset. */
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const memoryIndexedDB=require("./fixtures/memory-indexed-db.cjs");
const root=path.join(__dirname,"../game");
const scripts=[...fs.readFileSync(path.join(root,"index.html"),"utf8").matchAll(/src="\.\/((?:data|engine)[^"]*\.js)"/g)];
function boot(db=memoryIndexedDB()){
 const W={indexedDB:db,localStorage:{getItem:()=>null},addEventListener(){}};
 const context=vm.createContext({window:W,performance:{now:()=>0},Math,console});
 for(const [,p] of scripts)vm.runInContext(fs.readFileSync(path.join(root,p),"utf8"),context,{filename:p});
 return {G:W.PokeTree,W,db};
}
const plain=value=>JSON.parse(JSON.stringify(value));
async function putRecord(db,payload,revision=3){
 const conn=await new Promise((resolve,reject)=>{
   const request=db.open();request.onupgradeneeded=()=>{for(const n of ["saves","revisions"])if(!request.result.objectStoreNames.contains(n))request.result.createObjectStore(n);};
   request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
 await new Promise((resolve,reject)=>{const tx=conn.transaction(["saves"],"readwrite");
   tx.oncomplete=resolve;tx.onabort=reject;
   tx.objectStore("saves").put({format:1,revision,payload},"poketree-save-v1");
   tx.objectStore("saves").get("poketree-save-v1").onsuccess=()=>{};
 });
}
test("fresh v4 account has zero roster and blocks auto-granted partners",async()=>{
 const {G,db}=boot();assert.equal(await G.saveGame.ready,true);
 assert.equal(G.saveGame.version,4);assert.equal(G.state.starterChosen,false);
 assert.equal(G.state.roster.length,0);
 const rec=db.record("poketree-save-v1");assert.equal(rec.payload.version,4);
 assert.equal(rec.payload.starterChosen,false);assert.equal(rec.payload.roster.length,0);
});
test("all approved starters are Hardy 6V level five, with exactly one equipped partner",async()=>{
 for(const [species,quick,strong] of [["bulbasaur","QM010101","SM120101"],["charmander","QM010102","SM100201"],["squirtle","QM010101","SM110201"]]){
   const {G,db}=boot();assert.equal(await G.saveGame.ready,true);
   assert.equal(await G.starter.confirm(species),true);
   assert.equal(G.starter.durable,true);assert.equal(G.state.starterChosen,true);
   assert.equal(G.state.roster.length,1);
   const u=G.state.roster[0];assert.equal(u.id,"starter-1");
   assert.equal(u.species,species);assert.equal(u.level,5);assert.equal(u.nature,"hardy");
   assert.deepEqual(plain(u.iv),Object.fromEntries(G.Pokemon.keys.map(k=>[k,31])));
   assert.deepEqual(plain(u.ev),Object.fromEntries(G.Pokemon.keys.map(k=>[k,0])));
   assert.ok(["male","female"].includes(u.gender));
   assert.deepEqual(plain(u.moves),strong?[quick,strong]:[quick]);
   assert.equal(await G.starter.confirm(species),false);
   assert.equal(G.state.roster.length,1);
   assert.equal(db.record("poketree-save-v1").payload.starterChosen,true);
   const next=boot(db).G;assert.equal(await next.saveGame.ready,true);
   assert.equal(next.state.starterChosen,true);assert.equal(next.state.roster.length,1);
   assert.equal(next.state.roster[0].species,species);
 }
});
test("reloading an old v3 record resets it once, then preserves chosen v4 progress",async()=>{
 const db=memoryIndexedDB(),source=boot(db).G;assert.equal(await source.saveGame.ready,true);
 const v3=source.saveGame.snapshot();v3.version=3;
 v3.roster=[{id:"partner1",species:"pikachu",form:"normal",level:5}];
 await putRecord(db,v3,7);
 const newer=boot(db).G;assert.equal(await newer.saveGame.ready,true);
 assert.equal(newer.state.roster.length,0);assert.equal(newer.state.starterChosen,false);
 assert.equal(db.record("poketree-save-v1").revision,8);
 assert.equal(db.record("poketree-save-v1").payload.version,4);
 assert.equal(await newer.starter.confirm("charmander"),true);
 const third=boot(db).G;assert.equal(await third.saveGame.ready,true);
 assert.equal(third.state.roster[0].species,"charmander");
 assert.equal(db.record("poketree-save-v1").payload.version,4);
});
test("unapproved starter IDs and repeated selection do not grant Pokémon",async()=>{
 const {G}=boot();assert.equal(await G.saveGame.ready,true);
 assert.equal(await G.starter.confirm("pikachu"),false);
 assert.equal(await G.starter.confirm("bulbasaur"),true);
 assert.equal(await G.starter.confirm("squirtle"),false);
 assert.equal(G.state.roster.length,1);
 assert.equal(G.starter.preview("pikachu"),null);
});
