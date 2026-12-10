const assert=require("node:assert/strict");

const key="poketree-save-v1";
const record=page=>page.evaluate(key=>new Promise((resolve,reject)=>{
 const request=indexedDB.open("poketree-save-coordination",2);
 request.onerror=()=>reject(request.error);
 request.onsuccess=()=>{
   const db=request.result,get=db.transaction("saves").objectStore("saves").get(key);
   get.onsuccess=()=>{db.close();resolve(get.result);};
   get.onerror=()=>reject(get.error);
 };
}),key);
const writeState=page=>page.evaluate(()=>PokeTree.saveGame.save());

async function inContext(browser,url,run,setup){
 const context=await browser.newContext({viewport:{width:390,height:620}});
 const errors=[];
 context.on("page",page=>page.on("pageerror",error=>errors.push(error.message)));
 await context.route("https://**/*",route=>route.abort());
 try{
   await setup?.(context);
   const open=async(target=url,options={})=>{
     const page=await context.newPage();
     await page.goto(target);
     await page.evaluate(()=>window.PokeTree?.saveGame.ready);
     if(target===url&&!options.noStarter&&await page.locator("#starterOverlay").isVisible()){
       await page.locator('[data-starter="bulbasaur"]').click();
       await page.locator("#starterConfirm").click();
       await page.waitForFunction(()=>PokeTree.state.starterChosen&&PokeTree.saveGame.phase==="saved");
     }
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
   const results=await Promise.all([a,b].map((page,i)=>page.evaluate(async n=>{
     const G=PokeTree;
     G.techniques.discover("ore",n);
     G.Pokemon.grantExperience(G.state.roster[0],3);
     G.tools.add("training-band");
     G.regions.restore(["apple"],[]);
     return G.saveGame.save();
   },i+2)));
   assert.equal(results.filter(Boolean).length,1);
   const winner=results[0]?a:b,loser=results[0]?b:a;
   assert.match(await loser.locator("#saveStatus").textContent(),/다른 탭/);
   assert.equal(await writeState(loser),false);
   const latest=await record(winner);
   assert.equal(latest.payload.materials.ore,results[0]?6:7);
   assert.equal(latest.payload.roster[0].experience,3);
   assert.equal(latest.payload.toolInventory["training-band"],1);
   assert.ok(latest.payload.unlockedRegions.includes("apple"));
   await loser.goto("about:blank");
   assert.deepEqual(await record(winner),latest);
   await winner.goto("about:blank");
   await loser.goto(url);
   await loser.evaluate(()=>PokeTree.saveGame.ready);
   await loser.evaluate(()=>PokeTree.techniques.discover("ore",1));
   assert.equal(await writeState(loser),true);
   assert.equal((await record(loser)).payload.materials.ore,latest.payload.materials.ore+1);
 },context=>context.addInitScript(()=>{window.BroadcastChannel=undefined;}));
 await inContext(browser,url,async open=>{
   const page=await open();
   assert.equal(await page.evaluate(()=>PokeTree.saveGame.ready),true);
   assert.equal(await page.evaluate(()=>PokeTree.state.starterChosen),true);
   assert.equal(await page.evaluate(()=>PokeTree.state.roster.length),1);
   assert.equal(await record(page).then(r=>r.payload.version),4);
   assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),"{broken");
 },context=>context.addInitScript(key=>{if(location.pathname==="/game/index.html")localStorage.setItem(key,"{broken");},key));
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
   await page.evaluate(()=>PokeTree.exploration.start("windy",["starter-1"]));
   await writeState(page);
   const result=await page.evaluate(async()=>{
     const G=PokeTree,exp=G.state.regions.windy,counts={writes:0,transactions:0,completed:0,requests:0,updates:0};
     const write=IDBObjectStore.prototype.put,transaction=IDBDatabase.prototype.transaction,save=G.saveGame.save,random=Math.random;
     IDBObjectStore.prototype.put=function(...args){if(this.name==="saves")counts.writes++;return write.apply(this,args);};
     IDBDatabase.prototype.transaction=function(...args){
       const tx=transaction.apply(this,args);
       if(tx.mode==="readwrite"){counts.transactions++;tx.addEventListener("complete",()=>counts.completed++);}
       return tx;
     };
     G.saveGame.save=()=>{counts.requests++;return save();};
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
         logsMatch:rendered.every((line,i)=>line.endsWith(G.state.log[i].message))};
     }finally{stop();IDBObjectStore.prototype.put=write;IDBDatabase.prototype.transaction=transaction;G.saveGame.save=save;Math.random=random;}
   });
   result.unlocked=(await record(page)).payload.unlockedRegions.includes("apple");
   assert.deepEqual(result,{writes:1,transactions:1,completed:1,requests:2,updates:2,first:100,remaining:0,actions:101,steps:101,logsMatch:true,unlocked:true});
   console.log("Chromium audit: 303s catch-up",JSON.stringify(result));
 },context=>context.addInitScript(()=>{
   const schedule=window.setInterval;
   window.setInterval=(callback,delay,...args)=>delay===100?null:schedule(callback,delay,...args);
 }));
 await inContext(browser,url,async open=>{
   const page=await open();
   await page.locator("#nav-exploration").click();
   const card=page.locator('[data-region="windy"]');
   await card.click();
   const outcome=await page.evaluate(()=>{
     const G=PokeTree;
     G.exploration.start("windy",["starter-1"]);
     G.state.roster.push(G.Pokemon.create({id:"audit-ally-2",species:"eevee",level:5,side:"ally"}));
     G.change("roster");
     G.exploration.start("meadow",["audit-ally-2"]);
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

module.exports.helpers={key,record,writeState,inContext};
