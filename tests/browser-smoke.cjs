/* Chromium UI smoke regression against the Pages artifact. */
const assert=require("node:assert/strict");
const path=require("node:path");
const {chromium}=require("playwright-core");
const {chromePath}=require("../scripts/browser-env.cjs");
const {createStaticServer,staticRoute}=require("../scripts/serve.cjs");
const root=path.resolve(__dirname,"../_site");
const previous=process.env.POKETREE_PREVIOUS_BUILD;
function server(){
 return createStaticServer(route=>previous&&route.startsWith("/previous/")
   ?staticRoute(path.resolve(previous),route.slice("/previous".length))
   :staticRoute(root,route));
}
(async()=>{
 const srv=server();await new Promise(resolve=>srv.listen(0,"127.0.0.1",resolve));
 let browser;
 try{
  browser=await chromium.launch({executablePath:chromePath(),headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-features=BackForwardCache"]});
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto("http://127.0.0.1:"+srv.address().port+"/game/index.html",{waitUntil:"load"});
  await page.waitForFunction(()=>!!window.PokeTree?.uiWarehouse && !!window.PokeTree?.uiTools);
  assert.deepEqual(errors,[],"Initial boot must not throw");
  assert.equal(await page.evaluate(()=>Object.keys(window.POKE_SPECIES).length),1025);
  assert.equal(await page.evaluate(()=>window.PokeTree.Pokemon.validateSpecies().length),0);
  // Explicitly complete the new-game starter gate before exercising the game.
  await page.locator('[data-starter="bulbasaur"]').click();
  await page.locator("#starterConfirm").click();
  await page.waitForFunction(()=>PokeTree.state.starterChosen&&PokeTree.saveGame.phase==="saved");
  assert.equal(await page.evaluate(()=>PokeTree.state.roster.length),1);
  // A second browser context gets its own approved starter, not the old demo party.
  const family=await browser.newPage();
  family.on("pageerror",error=>errors.push(error.message));
  await family.goto(page.url(),{waitUntil:"load"});
  await family.locator('[data-starter="bulbasaur"]').click();
  await family.locator("#starterConfirm").click();
  await family.evaluate(async()=>{
    const G=window.PokeTree;
    await G.saveGame.ready;
    G.state.roster[0]=G.Pokemon.create({id:"starter-1",species:"bulbasaur",level:32});
    G.state.consumables["max-soup"]=1;
    G.change("roster");
  });
  await family.locator("#nav-pokemon").click();
  await family.locator("#partySelect button").first().click();
  await family.locator("#pokemonEvolve").click();
  await family.locator("#pokemonEvolve").click();
  await family.locator("#pokemonDetailDialog [data-close-dialog]").first().click();
  await family.locator("#nav-village").click();
  await family.locator("#openWarehouse").click();
  await family.locator('.warehouse-filter[data-category="consumable"]').click();
  await family.locator(".warehouse-cell").click();
  await family.locator("#warehouseUse").click();
  await family.locator('#warehouseDialog [data-close-dialog="warehouseDialog"]').click();
  await family.locator("#openDex").click();
  await family.locator("#dexSpecies").selectOption("venusaur");
  assert.match(await family.locator("#dexForms").innerText(),/거다이맥스 이상해꽃 · 동료/);
  assert.match(await family.locator("#dexEggs").innerText(),/이상해씨의 알/);
  assert.equal(await family.evaluate(()=>window.PokeTree.saveGame.save()),true);
  await family.reload({waitUntil:"load"});
  assert.equal(await family.evaluate(async()=>{
    const G=window.PokeTree;
    await G.saveGame.ready;
    return G.state.roster[0].form;
  }),"gmax");
  await family.close();
  assert.deepEqual(errors,[],"Family UI must not throw");
  // Region cards: two playable demos and four explicitly undesigned locked regions.
  await page.locator("#nav-exploration").click();
  assert.equal(await page.locator(".region-card").count(),6);
  assert.equal(await page.locator(".region-card:not([disabled])").count(),2);
  assert.equal(await page.locator(".region-card[disabled]").count(),4);
  await page.locator("#nav-village").click();
  // Village > warehouse > filter > sort > detail > close.
  await page.locator("#openWarehouse").click();
  assert.equal(await page.locator("#warehouseDialog").evaluate(x=>x.open),true);
  await page.locator('.warehouse-filter[data-category="consumable"]').click();
  assert.equal(await page.locator("#warehouseEmpty").isVisible(),true);
  await page.locator('.warehouse-filter[data-category="material"]').click();
  await page.evaluate(()=>window.PokeTree.techniques.discover("ore",4));
  assert.equal(await page.locator(".warehouse-cell").count(),1);
  await page.locator("#warehouseSort").selectOption("desc");
  await page.locator(".warehouse-cell").click();
  assert.equal(await page.locator("#warehouseDetailDialog").evaluate(x=>x.open),true);
  assert.equal(await page.locator("#warehouseEquip").isVisible(),false);
  await page.locator("#warehouseDetailClose").click();
  await page.locator('#warehouseDialog [data-close-dialog="warehouseDialog"]').click();
  // Pokémon > equip slot > tool-only warehouse > tool detail > equip > back to Pokémon.
  await page.evaluate(()=>window.PokeTree.tools.add("training-band",1));
  await page.locator("#nav-pokemon").click();
  await page.locator("#partySelect button").first().click();
  assert.equal(await page.locator("#pokemonDetailDialog").evaluate(x=>x.open),true);
  await page.locator('button[aria-label="도구 슬롯 1 변경"]').click();
  assert.equal(await page.locator("#warehouseDialog").evaluate(x=>x.open),true);
  assert.equal(await page.locator('.warehouse-filter[data-category="tool"]').getAttribute("aria-pressed"),"true");
  assert.equal(await page.locator('.warehouse-filter[data-category="material"]').isDisabled(),true);
  await page.locator(".warehouse-cell").click();
  await page.locator("#warehouseEquip").click();
  const equipped=await page.evaluate(()=>window.PokeTree.state.roster[0].toolSlots[0]);
  assert.equal(equipped,"training-band");
  await page.waitForFunction(()=>!document.getElementById("warehouseDialog").open);
  assert.equal(await page.locator("#pokemonDetailDialog").evaluate(x=>x.open),true);
  // Real UI: approved Lv.5 Bulbasaur equips tackle (quick) and vine whip (strong).
  const slots=page.locator("#pokemonMoveSlots select");
  assert.equal(await slots.count(),2);
  assert.equal(await slots.nth(0).inputValue(),"QM010101");
  assert.equal(await slots.nth(1).inputValue(),"SM120101");
  assert.ok(await slots.nth(0).locator("option").count()>=2);
  assert.ok(await slots.nth(1).locator("option").count()>=2);
  await page.locator("#pokemonDetailDialog [data-close-dialog]").first().click();
  // Workshop > queue > cancellation confirmation > full material refund.
  await page.locator("#nav-village").click();
  await page.evaluate(()=>window.PokeTree.techniques.discover("leaf",4));
  await page.locator("#openWorkshop").click();
  assert.equal(await page.locator("#toolDialog").evaluate(x=>x.open),true);
  const prev=await page.evaluate(()=>window.PokeTree.state.materials.ore);
  await page.locator("#toolRecipes button").first().click();
  assert.equal(await page.evaluate(()=>window.PokeTree.state.toolQueue.length),1);
  await page.locator("#toolQueue button").first().click();
  assert.equal(await page.locator("#toolCancelDialog").evaluate(x=>x.open),true);
  await page.locator("#toolCancelYes").click();
  assert.equal(await page.evaluate(()=>window.PokeTree.state.toolQueue.length),0);
  assert.equal(await page.evaluate(()=>window.PokeTree.state.materials.ore),prev);
  // Real browser combat: basic attacks with empty executable registry.
  await page.evaluate(()=>{
    const G=window.PokeTree;
    G.exploration.start("windy",["starter-1"]);
    const exp=G.state.regions.windy;
    G.combat.start(exp);
    // Spawned enemy loadouts are genuine executable moves and remain fixed during combat.
    for(const enemy of exp.enemies){
      const allowed=G.techniques.availableMoves(enemy).filter(G.techniques.executable);
      for(let slot=0;slot<2;slot++){
        const id=enemy.moves[slot];
        if(id!==null&&id!==undefined){
          if(!allowed.includes(id)||window.PokeMoveSlots.slot(id)!==slot)throw Error("Invalid enemy equipment: "+id);
        }
      }
    }
    exp.party[0].pp=200;
    G.combat.step(exp);
  });
  assert.equal(await page.evaluate(()=>Object.keys(window.POKE_MOVES).length),140);
  // Approved expedition battle UI: independent read-only modal for allies and enemies.
  await page.locator('#toolDialog [data-close-dialog="toolDialog"]').click();
  await page.locator("#nav-exploration").click();
  await page.locator('.region-card[data-region="windy"]').click();
  assert.equal(await page.locator("#explorationDialog").evaluate(x=>x.open),true);
  assert.equal(await page.locator("#detailParty").isVisible(),false,"Preparation slots are hidden while exploring");
  const allyStage=page.locator('#detailAllies .detail-combat-unit');
  const enemyStage=page.locator('#detailEnemies .detail-combat-unit');
  assert.ok(await allyStage.count()>=1,"Live ally battle sprite visible");
  assert.ok(await enemyStage.count()>=1,"Live enemy battle sprite visible");
  assert.equal(await allyStage.first().locator(".detail-unit-sprite").count(),1);
  assert.equal(await allyStage.first().locator(".detail-pp").count(),1);
  await allyStage.first().click();
  assert.equal(await page.locator("#battleUnitDialog").evaluate(x=>x.open),true);
  assert.match(await page.locator("#battleUnitSide").innerText(),/아군/);
  assert.match(await page.locator("#battleUnitHP").innerText(),/\//);
  assert.match(await page.locator("#battleUnitPP").innerText(),/\//);
  assert.equal(await page.locator(".battle-stat-row").count(),6);
  assert.equal(await page.locator("#battleUnitMoves .battle-unit-item").count(),2);
  assert.equal(await page.locator("#battleUnitTools .battle-unit-item").count(),2);
  assert.equal(await page.locator('#battleUnitDialog button[data-close-dialog]').count(),2);
  await page.keyboard.press("Escape");
  await page.waitForFunction(()=>!document.getElementById("battleUnitDialog").open);
  assert.equal(await page.locator("#explorationDialog").evaluate(x=>x.open),true,"Closing detail must not dismiss expedition");
  await enemyStage.first().click();
  assert.match(await page.locator("#battleUnitSide").innerText(),/상대/);
  const enemyEquipment=await page.evaluate(()=>{
    const u=PokeTree.state.regions.windy.enemies[0];
    return ["속공","강공"].map((slot,i)=>slot+" · "+(window.POKE_MOVES[u.moves[i]]?.name||"없음"));
  });
  assert.deepEqual(await page.locator("#battleUnitMoves .battle-unit-item").allTextContents(),enemyEquipment,
    "Enemy inspection must show its actual randomly equipped moves");
  const target=await page.evaluate(()=>PokeTree.state.regions.windy.enemies[0].id);
  await page.evaluate(()=>{
    const G=PokeTree,exp=G.state.regions.windy,u=exp.enemies[0];
    u.pp=77;u.hp=Math.max(0,u.hp-1);G.change("expedition","windy");
  });
  await page.waitForFunction(()=>document.getElementById("battleUnitPP").textContent.includes("77"));
  assert.ok(await page.locator("#battleUnitMissing").isHidden());
  await page.evaluate(()=>{const G=PokeTree,exp=G.state.regions.windy;exp.enemies=[];exp.mode="exploration";G.change("expedition","windy");});
  await page.waitForFunction(()=>!document.getElementById("battleUnitMissing").hidden);
  assert.match(await page.locator("#battleUnitMissing").innerText(),/이탈/);
  assert.equal(await page.locator("#battleUnitDialog").evaluate(x=>x.open),true);
  await page.locator('#battleUnitDialog .popup-close').click();
  assert.equal(await page.locator("#explorationDialog").evaluate(x=>x.open),true);
  // Desktop and narrow mobile widths must fit without scene or dialog overflow.
  for(const width of [1024,320]){
    await page.setViewportSize({width,height:844});
    const fit=await page.locator("#detailScene").evaluate(el=>{
      const frame=el.closest("dialog"),rect=frame.getBoundingClientRect(),scene=el.getBoundingClientRect();
      return {dialogWidth:rect.width,sceneWidth:scene.width,viewport:document.documentElement.clientWidth};
    });
    assert.ok(fit.dialogWidth<=fit.viewport+1&&fit.sceneWidth<=fit.dialogWidth+1,JSON.stringify(fit));
  }
  await page.setViewportSize({width:390,height:844});
  await page.locator('#explorationDialog [data-close-dialog="explorationDialog"]').first().click();
  assert.equal(await page.locator("#explorationDialog").evaluate(x=>x.open),false);
  assert.equal(target.length>0,true);
  assert.deepEqual(errors,[],"No browser script exceptions in clicks or combat");
  console.log("Chromium smoke: starter, Pokémon equipment, approved move slots and combat PASS");
  const origin="http://127.0.0.1:"+srv.address().port;
  await require("./browser-startup.cjs")(browser,origin+"/game/index.html");
  await require("./browser-audit.cjs")(browser,origin+"/game/index.html");
  await require("./browser-save.cjs")(browser,origin,Boolean(previous));
 }finally{
   if(browser)await browser.close();
   await new Promise(resolve=>srv.close(resolve));
 }
})().catch(err=>{console.error(err);process.exitCode=1;});
