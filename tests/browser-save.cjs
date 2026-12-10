const assert=require("node:assert/strict");
const {key,record,writeState,inContext}=require("./browser-audit.cjs").helpers;
const database="poketree-save-coordination";

async function mutate(page,count){await page.evaluate(n=>PokeTree.techniques.discover("ore",n),count);}
async function storedOre(page){return (await record(page)).payload.materials.ore;}
async function beforeOpen(context){
 await context.route("**/audit-blank",route=>route.fulfill({contentType:"text/html",body:"<title>Storage test</title>"}));
}
async function seed(page,raw,marker){
 await page.evaluate(async ({raw,marker,database,key})=>{
   if(raw!==null)localStorage.setItem(key,raw);
   if(marker===undefined)return;
   await new Promise((resolve,reject)=>{
     const request=indexedDB.open(database,1);
     request.onupgradeneeded=()=>request.result.createObjectStore("revisions");
     request.onerror=()=>reject(request.error);
     request.onsuccess=()=>{
       const db=request.result,tx=db.transaction("revisions","readwrite");
       tx.objectStore("revisions").put(marker,key);
       tx.oncomplete=()=>{db.close();resolve();};
     };
   });
 },{raw,marker,database,key});
}
async function nativeUpdate(page,value){
 await page.evaluate(({database,key,value})=>new Promise((resolve,reject)=>{
   const r=indexedDB.open(database,2);
   r.onsuccess=()=>{
     const db=r.result,tx=db.transaction("saves","readwrite");
     tx.objectStore("saves").put(value,key);
     tx.oncomplete=()=>{db.close();resolve();};
     tx.onabort=()=>reject(tx.error);
   };
 }),{database,key,value});
}
async function holdTransactions(page){
 await page.evaluate(({database,key})=>new Promise((resolve,reject)=>{
   const request=indexedDB.open(database,2);
   request.onerror=()=>reject(request.error);
   request.onsuccess=()=>{
     const db=request.result,tx=db.transaction("saves","readwrite"),store=tx.objectStore("saves");
     let released=false;
     window.releaseStorage=()=>{released=true;};
     window.storageReleased=new Promise(done=>{tx.oncomplete=()=>{db.close();done();};});
     const next=()=>{store.get(key).onsuccess=()=>{resolve();if(!released)next();};};
     next();
   };
 }),{database,key});
}
async function releaseTransactions(page){
 await page.evaluate(()=>{window.releaseStorage();return window.storageReleased;});
}

async function queueAndFailure(browser,url){
 await inContext(browser,url,async open=>{
   const page=await open();
   await mutate(page,4);assert.equal(await writeState(page),true);
   const start=(await record(page)).revision;
   const result=await page.evaluate(async()=>{
     const G=PokeTree,put=IDBObjectStore.prototype.put;
     const written=[],phases=[],snapshots=[];
     let third;
     IDBObjectStore.prototype.put=function(value,key){
       const req=put.call(this,value,key);
       const ore=value.payload.materials.ore;
       written.push(ore);
       req.addEventListener("success",()=>{
         phases.push(G.saveGame.phase);
         if(ore===7)G.techniques.discover("ore",2);
         if(ore===9){
           G.techniques.discover("ore",2);
           third=G.saveGame.save().then(ok=>snapshots.push([ok,written.at(-1),G.saveGame.phase]));
         }
       });
       return req;
     };
     try{
       G.techniques.discover("ore",3);
       const first=G.saveGame.save().then(ok=>snapshots.push([ok,written.at(-1),G.saveGame.phase]));
       await first;
       const deadline=performance.now()+5000;
       while(!third&&performance.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10));
       if(!third)throw Error("후속 저장이 시작되지 않았습니다.");
       await third;
       return {written,phases,snapshots};
     }finally{IDBObjectStore.prototype.put=put;}
   });
   assert.deepEqual(result,{written:[7,9,11],phases:["saving","saving","saving"],snapshots:[[true,7,"saving"],[true,11,"saved"]]});
   const after=await record(page);
   assert.equal(after.revision,start+3);assert.equal(after.payload.materials.ore,11);
   assert.equal(await writeState(page),true);assert.deepEqual(await record(page),after);

   for(const mode of ["throw","request","abort"]){
     const before=await record(page);
     const failed=await page.evaluate(async mode=>{
       const put=IDBObjectStore.prototype.put;
       IDBObjectStore.prototype.put=function(value,key){
         if(mode==="throw")throw new DOMException("test write failure","QuotaExceededError");
         if(mode==="request")return this.add(value,key); // native ConstraintError on the existing key
         const request=put.call(this,value,key);
         request.onsuccess=()=>this.transaction.abort();
         return request;
       };
       try{
         PokeTree.techniques.discover("ore",2);
         const ok=await PokeTree.saveGame.save();
         return {ok,phase:PokeTree.saveGame.phase};
       }finally{IDBObjectStore.prototype.put=put;}
     },mode);
     assert.deepEqual(failed,{ok:false,phase:"failed"});
     assert.deepEqual(await record(page),before);
     if(mode==="request"){await mutate(page,1);assert.equal(await writeState(page),true);}
     else await page.locator("#retrySave").click();
     await page.waitForFunction(()=>PokeTree.saveGame.phase==="saved");
     assert.equal((await record(page)).revision,before.revision+1);
     assert.equal(await storedOre(page),before.payload.materials.ore+(mode==="request"?3:2));
   }
 });
 console.log("Chromium save: 7→9→11 without manual follow-up; native write failure, abort and retry PASS");
}

async function migration(browser,origin,url){
 let baseline;
 await inContext(browser,url,async open=>{baseline=await (await open()).evaluate(()=>PokeTree.saveGame.snapshot());});
 for(const version of [1,2,3])await inContext(browser,url,async open=>{
   const blank=await open(origin+"/audit-blank");
   const raw=structuredClone(baseline);
   raw.version=version;raw.roster[0].nickname="이전 별명";
   raw.materialDex=["ore"];raw.materials.ore=7;raw.unlockedRegions.push("apple");
   const original=JSON.stringify(raw);
   await seed(blank,original,version===3?8:undefined);
   const [a,b]=await Promise.all([open(url,{noStarter:true}),open(url,{noStarter:true})]);
   const latest=await record(a);
   assert.equal(latest.revision,1);
   assert.deepEqual(await record(b),latest);
   assert.equal(latest.payload.version,4);
   assert.equal(latest.payload.starterChosen,false);
   assert.deepEqual(latest.payload.roster,[]);
   assert.equal(latest.legacyOriginal,undefined);
   assert.equal(latest.payload.materials.ore??0,0);
   assert.equal(await blank.evaluate(key=>localStorage.getItem(key),key),original);
   await a.locator('[data-starter="bulbasaur"]').click();
   await a.locator("#starterConfirm").click();
   await a.waitForFunction(()=>PokeTree.state.starterChosen&&PokeTree.saveGame.phase==="saved");
   await b.reload();
   await b.waitForFunction(()=>!!window.PokeTree?.saveGame);
   assert.equal(await b.evaluate(()=>PokeTree.saveGame.ready),true);
   assert.equal(await b.evaluate(()=>PokeTree.state.roster[0].species),"bulbasaur");
   assert.equal((await record(b)).payload.version,4);
   await a.reload();
   await a.waitForFunction(()=>!!window.PokeTree?.saveGame);
   assert.equal(await a.evaluate(()=>PokeTree.saveGame.ready),true);
   assert.equal(await a.evaluate(()=>PokeTree.state.roster.length),1);
 },beforeOpen);
 // A legacy authoritative IndexedDB record is reset exactly once, then normal v4 writes persist.
 await inContext(browser,url,async open=>{
   const p=await open();
   const v4=await record(p),old={...v4,revision:v4.revision+1,payload:{...v4.payload,version:3}};
   old.payload.materials.ore=99;
   await nativeUpdate(p,old);
   await p.reload();
   await p.waitForFunction(()=>!!window.PokeTree?.saveGame);
   assert.equal(await p.evaluate(()=>PokeTree.saveGame.ready),true);
   const reset=await record(p);
   assert.equal(reset.revision,old.revision+1);
   assert.equal(reset.payload.version,4);
   assert.equal(reset.payload.starterChosen,false);
   assert.deepEqual(reset.payload.roster,[]);
   assert.equal(reset.payload.materials.ore??0,0);
   await p.locator('[data-starter="squirtle"]').click();
   await p.locator("#starterConfirm").click();
   await p.waitForFunction(()=>PokeTree.state.starterChosen&&PokeTree.saveGame.phase==="saved");
   await p.reload();
   await p.waitForFunction(()=>!!window.PokeTree?.saveGame);
   assert.equal(await p.evaluate(async()=>{
     await PokeTree.saveGame.ready;
     return PokeTree.state.roster[0].species;
   }),"squirtle");
 },beforeOpen);
 // A failed initial transaction does not silently unlock an unpersisted starter.
 await inContext(browser,url,async open=>{
   const p=await open(url,{noStarter:true});
   assert.equal(await p.evaluate(()=>PokeTree.saveGame.ready),false);
   assert.equal(await record(p),undefined);
   await p.reload();
   await p.waitForFunction(()=>!!window.PokeTree?.saveGame);
   assert.equal(await p.evaluate(()=>PokeTree.saveGame.ready),true);
   assert.equal((await record(p)).payload.starterChosen,false);
 },async context=>{
   await beforeOpen(context);
   await context.addInitScript(()=>{
     if(location.pathname!=="/game/index.html"||sessionStorage.getItem("aborted"))return;
     const put=IDBObjectStore.prototype.put;
     IDBObjectStore.prototype.put=function(...args){
       const req=put.apply(this,args);
       req.onsuccess=()=>{sessionStorage.setItem("aborted","yes");this.transaction.abort();};
       return req;
     };
   });
 });
 for(const raw of [null,JSON.stringify({...baseline,revision:3})])await inContext(browser,url,async open=>{
   const blank=await open(origin+"/audit-blank");await seed(blank,raw,4);
   const p=await open(url,{noStarter:true});
   assert.equal(await p.evaluate(()=>PokeTree.saveGame.ready),true);
   assert.equal((await record(p)).payload.version,4);
   assert.deepEqual((await record(p)).payload.roster,[]);
 },beforeOpen);
 await inContext(browser,url,async open=>{
   const p=await open();
   const original=await record(p),corrupt={...original,payload:{version:4,starterChosen:true,roster:[null]}};
   await nativeUpdate(p,corrupt);
   await p.reload();
   await p.waitForFunction(()=>!!window.PokeTree?.saveGame);
   assert.equal(await p.evaluate(()=>PokeTree.saveGame.ready),false);
   assert.equal(await writeState(p),false);
   assert.deepEqual(await record(p),corrupt);
 });
 console.log("Chromium save: one-time v1/v2/v3 reset, concurrent selection, old-tab isolation, failed migration and corrupted v4 guard PASS");
}

async function lifecycle(browser,origin,url){
 await inContext(browser,url,async open=>{
   const p=await open(),holder=await open(origin+"/audit-blank");
   await mutate(p,4);assert.equal(await writeState(p),true);
   await p.goto(origin+"/audit-blank");
   await p.goto(url);assert.equal(await p.evaluate(()=>PokeTree.saveGame.ready),true);
   assert.equal(await storedOre(p),4);
   const committed=await record(p);
   await holdTransactions(holder);
   await mutate(p,5);
   assert.match(await p.locator("#saveStatus").textContent(),/저장 중/);
   await p.goto(origin+"/audit-blank");await releaseTransactions(holder);
   const reopened=await open();
   assert.deepEqual(await record(reopened),committed);
   assert.equal(await reopened.evaluate(()=>PokeTree.state.materials.ore),4);
 },beforeOpen);
 await inContext(browser,url,async open=>{
   const p=await open(),holder=await open(origin+"/audit-blank"),waiting=await holder.context().newPage();
   await holdTransactions(holder);
   await waiting.goto(url);
   const workshop=await waiting.locator("#openWorkshop").boundingBox();
   await waiting.mouse.click(workshop.x+workshop.width/2,workshop.y+workshop.height/2);
   const state=await waiting.evaluate(async()=>{
     const G=PokeTree;
     const start=G.state.lastTime,clock=G.state.toolLastAt;
     const early=await G.saveGame.save();
     return {early,start,clock,phase:G.saveGame.phase,shown:document.querySelector("#toolDialog").open};
   });
   assert.deepEqual([state.early,state.phase,state.shown],[false,"loading",false]);
   await waiting.waitForTimeout(1100);
   assert.deepEqual(await waiting.evaluate(()=>[PokeTree.state.lastTime,PokeTree.state.toolLastAt]),[state.start,state.clock]);
   await releaseTransactions(holder);
   assert.equal(await waiting.evaluate(()=>PokeTree.saveGame.ready),true);
   await waiting.locator("#openWorkshop").click();
   assert.ok(await waiting.locator("#toolDialog").evaluate(x=>x.open));

   const initial=await record(p);
   await p.evaluate(()=>{
     const put=IDBObjectStore.prototype.put;
     IDBObjectStore.prototype.put=function(...args){const r=put.apply(this,args);r.onsuccess=()=>this.transaction.abort();return r;};
     PokeTree.techniques.discover("ore",8);
   });
   assert.equal(await writeState(p),false);
   await p.goto(origin+"/audit-blank");
   assert.deepEqual(await record(waiting),initial);
 },beforeOpen);
 await inContext(browser,url,async open=>{
   const p=await open();
   assert.equal(await p.evaluate(()=>PokeTree.saveGame.ready),false);
   assert.match(await p.locator("#saveStatus").textContent(),/IndexedDB/);
   assert.equal(await writeState(p),false);
   assert.equal(await p.evaluate(key=>localStorage.getItem(key),key),"untouched");
 },context=>context.addInitScript(key=>{
   if(location.pathname!=="/game/index.html")return;
   Object.defineProperty(window,"indexedDB",{value:undefined});
   localStorage.setItem(key,"untouched");
 },key));
 console.log("Chromium save: loading gate, normal and pending navigation, failure on exit, unavailable storage PASS");
}

async function coordination(browser,origin,url){
 await inContext(browser,url,async open=>{
   const p=await open(),observer=await open(),holder=await open(origin+"/audit-blank");
   const initial=await record(p);
   await holdTransactions(holder);
   await mutate(p,4);await mutate(p,3);
   assert.equal(await p.evaluate(()=>PokeTree.saveGame.phase),"saving");
   await releaseTransactions(holder);
   assert.equal(await writeState(p),true);
   const committed=await record(p);
   assert.equal(committed.revision,initial.revision+1);
   assert.equal(committed.payload.materials.ore,7);
   await observer.waitForFunction(()=>PokeTree.saveGame.phase==="conflict");
   assert.equal(await writeState(observer),false);
   await observer.reload();
   assert.equal(await observer.evaluate(()=>PokeTree.saveGame.ready),true);
   assert.equal(await observer.evaluate(()=>PokeTree.state.materials.ore),7);
   const fault=await p.evaluate(async()=>{
     const put=IDBObjectStore.prototype.put;
     IDBObjectStore.prototype.put=function(...args){
       const request=put.apply(this,args);
       request.onsuccess=()=>this.transaction.abort();
       return request;
     };
     try{PokeTree.techniques.discover("ore",2);return await PokeTree.saveGame.save();}
     finally{IDBObjectStore.prototype.put=put;}
   });
   assert.equal(fault,false);
   assert.deepEqual(await record(observer),committed);
   assert.equal(await observer.evaluate(()=>PokeTree.saveGame.phase),"saved");
   assert.equal(await writeState(p),true);
   await observer.waitForFunction(()=>PokeTree.saveGame.phase==="conflict");
   assert.equal(await storedOre(observer),9);
 },beforeOpen);
 await inContext(browser,url,async open=>{
   const p=await open();
   await p.evaluate(()=>{
     const G=PokeTree;
     G.techniques.discover("ore",10);G.techniques.discover("leaf",10);
     if(G.tools.queue("training-band",1))throw Error("queue");
   });
   assert.equal(await writeState(p),true);
   const original=await record(p),offline=structuredClone(original);
   offline.payload.toolLastAt=Date.now()-90000;
   await nativeUpdate(p,offline);
   await p.reload();assert.equal(await p.evaluate(()=>PokeTree.saveGame.ready),true);
   const completed=await record(p);
   assert.equal(completed.revision,original.revision+1);
   assert.equal(completed.payload.toolQueue[0].status,"done");
   await p.reload();await p.evaluate(()=>PokeTree.saveGame.ready);
   assert.deepEqual(await record(p),completed);
 });
 console.log("Chromium save: queued writes, live tab conflict, abort/retry with observer and offline completion PASS");
}

async function unknownVersions(browser,url){
 await inContext(browser,url,async open=>{
   const page=await open();
   const valid=await record(page);
   for(const version of [undefined,"3",0,5]){
     const damaged=structuredClone(valid);
     if(version===undefined)delete damaged.payload.version;
     else damaged.payload.version=version;
     await nativeUpdate(page,damaged);
     const reopened=await open(url,{noStarter:true});
     assert.equal(await reopened.evaluate(()=>PokeTree.saveGame.ready),false);
     assert.equal(await reopened.evaluate(()=>PokeTree.saveGame.phase),"loadFailed");
     assert.deepEqual(await record(reopened),damaged);
     await reopened.close();
   }
 });
 console.log("Chromium save: unknown version preserves the original record PASS");
}

async function actualPrevious(browser,origin,url){
 await inContext(browser,url,async open=>{
   const old=await open(origin+"/previous/game/index.html");
   if(await old.evaluate(()=>PokeTree.saveGame.version===4)){
     if(await old.locator("#starterOverlay").isVisible()){
       await old.locator('[data-starter="squirtle"]').click();
       await old.locator("#starterConfirm").click();
       await old.waitForFunction(()=>PokeTree.starter.durable);
     }
     await mutate(old,4);
     assert.equal(await writeState(old),true);
     const before=await record(old),current=await open();
     assert.deepEqual(await record(current),before);
     assert.equal(await current.evaluate(()=>PokeTree.state.roster[0].species),"squirtle");
     assert.equal(await current.evaluate(()=>PokeTree.state.materials.ore),4);
     await mutate(current,1);
     assert.equal(await writeState(current),true);
     const reopened=await open();
     assert.equal(await reopened.evaluate(()=>PokeTree.state.materials.ore),5);
     return;
   }
   await mutate(old,4);
   assert.equal(await writeState(old),true);
   const indexedLegacy=await old.evaluate(()=>PokeTree.saveGame.version===3&&!!PokeTree.saveGame.ready)&&await record(old);
   const current=await open();
   assert.equal((await record(current)).payload.version,4);
   assert.equal((await record(current)).legacyOriginal,undefined);
   await current.evaluate(()=>{
     const G=PokeTree;
     G.techniques.discover("ore",3);
     G.Pokemon.grantExperience(G.state.roster[0],3);
     G.tools.add("training-band");G.regions.restore(["apple"],[]);
   });
   assert.equal(await writeState(current),true);
   if(indexedLegacy?.payload?.version===3){
     await mutate(old,1);
     assert.equal(await writeState(old),false);
   }else{
     await old.goto(origin+"/audit-blank");
     assert.equal(await old.evaluate(key=>JSON.parse(localStorage.getItem(key)).materials.ore,key),4);
   }
   const reopened=await open(),saved=await record(reopened);
   assert.deepEqual([saved.payload.materials.ore,saved.payload.roster[0].experience,saved.payload.toolInventory["training-band"]],[3,3,1]);
   assert.ok(saved.payload.unlockedRegions.includes("apple"));
   assert.equal(saved.legacyOriginal,undefined);
   assert.equal(await reopened.evaluate(()=>PokeTree.state.materials.ore),3);
 },beforeOpen);
 console.log("Chromium save: actual previous build respects the current save generation PASS");
}

module.exports=async(browser,origin,withPrevious)=>{
 const url=origin+"/game/index.html";
 await unknownVersions(browser,url);
 await queueAndFailure(browser,url);
 await migration(browser,origin,url);
 await lifecycle(browser,origin,url);
 await coordination(browser,origin,url);
 if(withPrevious)await actualPrevious(browser,origin,url);
 else console.log("Chromium save: previous build unavailable (set POKETREE_PREVIOUS_BUILD to run)");
};
