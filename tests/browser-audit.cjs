const assert=require("node:assert/strict");

const key="poketree-save-v1";
const stored=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
const writeState=page=>page.evaluate(()=>PokeTree.saveGame.save());

async function inContext(browser,url,run){
 const context=await browser.newContext({viewport:{width:390,height:620}});
 const errors=[];
 context.on("page",page=>page.on("pageerror",error=>errors.push(error.message)));
 await context.route("https://**/*",route=>route.abort());
 try{
   const open=async()=>{
     const page=await context.newPage();
     await page.goto(url);
     return page;
   };
   await run(open);
   assert.deepEqual(errors,[]);
 }finally{await context.close();}
}

async function persistence(browser,url){
 await inContext(browser,url,async open=>{
   const a=await open();
   await a.evaluate(()=>PokeTree.techniques.discover("ore",4));
   assert.equal(await writeState(a),true);
   const b=await open();
   // Queue both requests behind the browser's origin lock, so neither tab
   // can update its baseline before both have asked to commit.
   await a.evaluate(key=>{
     window.auditLock=new Promise(resolve=>{
       navigator.locks.request(key,()=>new Promise(release=>{
         window.releaseAuditLock=release;resolve();
       }));
     });
     return window.auditLock;
   },key);
   await a.evaluate(()=>{
     const G=PokeTree;
     G.techniques.discover("ore",3);
     G.Pokemon.grantExperience(G.state.roster[0],3);
     G.tools.add("training-band");
     G.regions.restore(["apple"],[]);
     window.auditSave=G.saveGame.save();
   });
   await a.waitForFunction(async key=>(await navigator.locks.query()).pending.filter(lock=>lock.name===key).length===1,key);
   await b.evaluate(key=>{
     // Keep this renderer's localStorage read stale until both writes finish.
     const read=Storage.prototype.getItem;
     const cached=read.call(localStorage,key);
     Storage.prototype.getItem=function(id){return id===key?cached:read.call(this,id);};
     window.restoreStorageRead=()=>{Storage.prototype.getItem=read;};
     PokeTree.techniques.discover("ore",2);
     window.auditSave=PokeTree.saveGame.save();
   },key);
   await a.waitForFunction(async key=>(await navigator.locks.query()).pending.filter(lock=>lock.name===key).length===2,key);
   await a.evaluate(()=>window.releaseAuditLock());
   assert.equal(await a.evaluate(()=>window.auditSave),true);
   assert.equal(await b.evaluate(()=>window.auditSave),false);
   await b.evaluate(()=>window.restoreStorageRead());
   await b.locator("#saveStatus").waitFor({state:"visible"});
   assert.match(await b.locator("#saveStatus").textContent(),/다른 탭/);
   const latest=await stored(a);
   assert.equal(latest.materials.ore,7);
   assert.equal(latest.roster[0].experience,3);
   assert.equal(latest.toolInventory["training-band"],1);
   assert.ok(latest.unlockedRegions.includes("apple"));
   await b.goto("about:blank"); // actual pagehide with stale in-memory state
   assert.deepEqual(await stored(a),latest);

   // Loading the winner's revision restores writability after a tab handoff.
   await a.goto("about:blank");
   await b.goto(url);
   await b.evaluate(()=>PokeTree.techniques.discover("ore",1));
   assert.equal(await writeState(b),true);
   assert.equal((await stored(b)).materials.ore,8);
 });
 await inContext(browser,url,async open=>{
   const page=await open();
   const original=await page.evaluate(key=>{
     const saved=PokeTree.saveGame.snapshot();
     saved.roster[0].nickname="손상된 저장";
     saved.unlockedRegions.push("apple");
     saved.toolQueue=[null];
     const original=JSON.stringify(saved);
     localStorage.setItem(key,original);
     return original;
   },key);
   await page.reload();
   await page.locator("#saveStatus").waitFor({state:"visible"});
   assert.match(await page.locator("#saveStatus").textContent(),/불러올 수 없습니다/);
   assert.equal(await page.evaluate(()=>PokeTree.state.roster[0].nickname),null);
   await page.evaluate(()=>PokeTree.techniques.discover("ore",17));
   assert.equal(await writeState(page),false);
   await page.goto("about:blank");
   const next=await open();
   assert.equal(await next.evaluate(key=>localStorage.getItem(key),key),original);
 });
 console.log("Chromium audit: concurrent tabs, pagehide, storage handoff and corrupt save PASS");
}

async function workshop(browser,url){
 await inContext(browser,url,async open=>{
   const page=await open();
   await page.evaluate(()=>{
     const G=PokeTree;
     G.techniques.discover("ore",100);G.techniques.discover("leaf",100);
     if(G.tools.queue("training-band",1))throw Error("queue");
   });
   await page.locator("#openWorkshop").click();
   const amount=page.locator("#toolRecipes input").first();
   await amount.fill("1");
   await amount.press("End");
   await page.evaluate(()=>{
     const dialog=document.querySelector("#toolDialog");
     window.auditInput=document.activeElement;
     window.auditScroll=dialog.scrollTop;
   });
   await page.waitForFunction(()=>PokeTree.tools.running().remainingMs<59000);
   assert.equal(await amount.evaluate(el=>el===document.activeElement&&el===window.auditInput),true);
   assert.equal(await page.locator("#toolDialog").evaluate(el=>el.scrollTop),await page.evaluate(()=>window.auditScroll));
   await page.keyboard.type("2");
   assert.equal(await amount.inputValue(),"12");
   const row=page.locator(".tool-queue-row").first();
   await row.focus();
   const before=await page.evaluate(()=>PokeTree.tools.running().remainingMs);
   await page.waitForFunction(before=>PokeTree.tools.running().remainingMs<before,before);
   assert.equal(await row.evaluate(el=>el===document.activeElement),true);
   await row.click();
   await page.locator("#toolCancelYes").click();
   assert.equal(await row.count(),0);
   const baseline=await page.evaluate(()=>PokeTree.state.materials.ore);
   await amount.fill("2.9");
   await page.locator("#toolRecipes button").first().click();
   await page.evaluate(()=>{
     const G=PokeTree;
     G.tools.advance(G.state.toolLastAt+G.tools.running().remainingMs);
   });
   assert.match(await row.textContent(),/× 2.*수령 가능/);
   await row.click();
   assert.equal(await row.count(),0);
   assert.equal(await page.evaluate(()=>PokeTree.tools.owned("training-band")),2);
   assert.equal(await page.evaluate(()=>PokeTree.state.materials.ore),baseline-4);
 });
 console.log("Chromium audit: workshop typing, focus, scroll, cancellation and completion PASS");
}

async function expeditions(browser,url){
 await inContext(browser,url,async open=>{
   const page=await open();
   await page.evaluate(()=>PokeTree.exploration.start("windy",["partner1"]));
   await writeState(page);
   const result=await page.evaluate(async()=>{
     const G=PokeTree,exp=G.state.regions.windy,counts={writes:0,updates:0};
     const write=Storage.prototype.setItem,random=Math.random;
     Storage.prototype.setItem=function(...args){counts.writes++;return write.apply(this,args);};
     const stop=G.onChange((type,id)=>{if(type==="expedition"&&id==="windy")counts.updates++;});
     Math.random=()=>0;
     try{
       const now=G.state.lastTime+303000;
       G.exploration.frame(now);
       const first=exp.actions,remaining=exp.remainingMs;
       await G.saveGame.save(); // await the queued progression write
       G.exploration.frame(now);
       await new Promise(resolve=>requestAnimationFrame(resolve));
       const rendered=[...document.querySelector("#eventLog").children].map(row=>row.lastChild.textContent);
       return {...counts,first,remaining,actions:exp.actions,steps:exp.steps,
         logsMatch:rendered.every((line,i)=>line.endsWith(G.state.log[i].message)),
         unlocked:JSON.parse(localStorage.getItem("poketree-save-v1")).unlockedRegions.includes("apple")};
     }finally{stop();Storage.prototype.setItem=write;Math.random=random;}
   });
   assert.deepEqual(result,{writes:1,updates:2,first:100,remaining:0,actions:101,steps:101,logsMatch:true,unlocked:true});
   console.log("Chromium audit: 303s catch-up",JSON.stringify(result));
 });
 await inContext(browser,url,async open=>{
   const page=await open();
   await page.locator("#nav-exploration").click();
   const card=page.locator('[data-region="windy"]');
   await card.click();
   const outcome=await page.evaluate(()=>{
     const G=PokeTree;
     G.exploration.start("windy",["partner1"]);
     G.exploration.start("meadow",["partner2"]);
     G.state.regions.windy.locationId="missing";
     G.state.roster[0].bag.push("material:ore");
     G.exploration.frame(G.state.lastTime+3000);
     return {windy:G.state.regions.windy.mode,meadowActions:G.state.regions.meadow.actions};
   });
   assert.deepEqual(outcome,{windy:"error",meadowActions:1});
   await page.waitForFunction(()=>document.querySelector("#detailMessage").textContent.includes("missing"));
   assert.match(await card.textContent(),/missing/);
   await page.locator("#detailRetreat").click();
   assert.equal(await page.evaluate(()=>PokeTree.state.roster[0].expedition),null);
   assert.equal(await page.evaluate(()=>PokeTree.state.materials.ore),1);
   assert.notEqual(await page.evaluate(()=>PokeTree.state.regions.meadow.mode),"error");
 });
 console.log("Chromium audit: isolated location error and manual recall PASS");
}

module.exports=async(browser,url)=>{
 await persistence(browser,url);
 await workshop(browser,url);
 await expeditions(browser,url);
};
