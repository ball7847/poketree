/* First-region one-owned-species encounter protection. */
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
function boot(){
 const context=vm.createContext({window:{},console,Date,Math:Object.create(Math),Map,Set,performance:{now:()=>0}});
 const html=fs.readFileSync(path.join(__dirname,"../game/index.html"),"utf8");
 for(const [,file] of html.matchAll(/src="([^"]+)"/g)){
   if(!file.startsWith("./data")&&!file.startsWith("./engine"))continue;
   if(!file.endsWith(".js"))continue;
   const relative=file.slice(2);
   vm.runInContext(fs.readFileSync(path.join(__dirname,"../game",relative),"utf8"),context,{filename:relative});
 }
 }
 const G=context.window.PokeTree;
 const unit=G.Pokemon.create({id:"starter",species:"bulbasaur",level:10});
 G.state.roster.push(unit);
 return {G,context,unit};
}
function encounter(region,dex,location){
 const {G,context,unit}=boot();
 Object.assign(G.state.dex,dex);
 assert.equal(G.exploration.start(region,[unit.id]),null);
 const exp=G.state.regions[region];
 if(location)exp.locationId=location;
 // Pick maximum count and level from the original region distribution.
 const previous=context.Math.random;context.Math.random=()=>0.999999;
 try{G.combat.start(exp);}finally{context.Math.random=previous;}
 return {G,exp};
}
test("First-region protection limits one owned species to one Lv.1–3 enemy on road and grass",()=>{
 for(const loc of ["road","grass"]){
   const {exp}=encounter("windy",{"bulbasaur/normal":"owned"},loc);
   assert.equal(exp.enemies.length,1);
   assert.ok(exp.enemies[0].level>=1&&exp.enemies[0].level<=3);
   assert.equal(exp.enemies[0].level,3);
 }
});
test("Owned is species-based, not individual/form based; encountered entries do not count",()=>{
 const dex={"bulbasaur/normal":"owned","bulbasaur/gmax":"owned","pidgey/normal":"encountered"};
 const {exp}=encounter("windy",dex,"grass");
 assert.equal(exp.enemies.length,1);
 assert.equal(exp.enemies[0].level,3);
});
test("Second owned species restores original first-region count and levels at next encounter",()=>{
 const dex={"bulbasaur/normal":"owned","pidgey/normal":"owned"};
 for(const loc of ["road","grass"]){
   const {exp}=encounter("windy",dex,loc);
   assert.equal(exp.enemies.length,loc==="road"?2:3);
   assert.ok(exp.enemies.every(u=>u.level===6));
 }
});
test("Other regions and zero owned species use original encounter distribution",()=>{
 const meadow=encounter("meadow",{"bulbasaur/normal":"owned"},"trail").exp;
 assert.equal(meadow.enemies.length,2);
 assert.ok(meadow.enemies.every(u=>u.level===9));
 const empty=encounter("windy",{},"grass").exp;
 assert.equal(empty.enemies.length,3);
 assert.ok(empty.enemies.every(u=>u.level===6));
});
test("Owned registration changes only the next encounter, not active combat enemy state",()=>{
 const {G,exp}=encounter("windy",{"bulbasaur/normal":"owned"},"grass");
 const enemies=exp.enemies,level=enemies[0].level;
 G.state.dex["pidgey/normal"]="owned";
 assert.equal(exp.enemies,enemies);
 assert.equal(exp.enemies.length,1);
 assert.equal(exp.enemies[0].level,level);
});
