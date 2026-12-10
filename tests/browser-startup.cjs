const assert=require("node:assert/strict");

module.exports=async(browser,url)=>{
 const page=await browser.newPage();
 try{
   const missing="**/data/imported-techniques.js";
   await page.route(missing,route=>route.abort());
   await page.goto(url);
   assert.ok(await page.locator("#startupError").isVisible());
   assert.equal(await page.locator("#mainContent").evaluate(node=>node.inert),true);
   await page.unroute(missing);
   await page.reload();
   await page.locator('[data-starter="charmander"]').click();
   await page.locator("#starterConfirm").press("Enter");
   await page.waitForFunction(()=>document.activeElement.id==="nav-village");
   assert.equal(await page.evaluate(()=>PokeTree.exploration.start("windy",["starter-1"])),null);
   await page.locator("#nav-pokemon").click();
   await page.locator("#partySelect button").first().click();
   await page.locator("#pokemonMoveSlots select").first().focus();
   const focused=await page.evaluate(()=>{
     const G=PokeTree,node=document.activeElement;
     G.exploration.frame(G.state.lastTime+G.state.speedMs);
     return node.isConnected&&document.activeElement===node;
   });
   assert.equal(focused,true);
 }finally{await page.close();}
 console.log("Chromium startup: failed module, recovery and keyboard focus PASS");
};
