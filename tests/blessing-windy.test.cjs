const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
function boot(){
 const context=vm.createContext({window:{},performance:{now:()=>0},Date,console,Set,Map,Math});
 const game=path.resolve(__dirname,"../game");
 const names=["data/national-catalog.js","data/species.js","data/provenance.js","data/natures.js","data/type-chart.js","data.js","engine/move-tags.js","data/moves.js","data/imported-techniques.js","data/techniques.js","data/tools.js","engine/experience.js","engine/pokemon.js","engine/damage.js","engine/battle-status.js","engine/core.js","engine/techniques.js","engine/progression.js","engine/regions.js","engine/tools.js","engine/blessing.js","engine/battle-experience.js","engine/targeting.js","engine/move-effects.js","engine/combat.js","engine/exploration.js"];
 for(const name of names)vm.runInContext(fs.readFileSync(path.join(game,name),"utf8"),context,{filename:name});
 return context.window.PokeTree;
}
test("windy roads and grass exactly match approved spawn distributions",()=>{
 const G=boot(),w=G.db.regions.windy;
 assert.deepEqual(Array.from(w.locations.road.species),["rattata","pidgey"]);
 assert.deepEqual(Array.from(w.locations.grass.species),["rattata","pidgey","caterpie","weedle","pikachu","eevee"]);
 assert.deepEqual(Array.from(w.locations.grass.enemyCount.map(x=>x.weight)),[65,30,5]);
 assert.deepEqual(Array.from(w.locations.grass.actions.map(x=>x.weight)),[35,40,20,5]);
 assert.equal(w.locations.road.species.map(id=>G.db.species[id].weight).reduce((a,b)=>a+b,0),10000);
 assert.equal(G.db.species.eevee.weight,333);
 assert.equal(G.validateData().length,0);
});
test("Rattata has Guts initially, unlocks Hustle at first blessing and retains tools",()=>{
 const G=boot(),P=G.Pokemon;
 const u=P.create({id:"bless-1",species:"rattata",level:100,experience:0,toolSlots:["a","b"]});
 G.state.roster.push(u);assert.deepEqual(Array.from(P.activeAbilities(u)),["guts"]);
 assert.equal(G.blessing.canBless(u),null);
 assert.equal(G.blessing.bless(u),null);
 assert.equal(u.level,1);assert.equal(u.blessings,1);assert.equal(u.hp,u.maxHp);
 assert.equal(u.experience,0);assert.equal(G.state.ap,3);
 assert.deepEqual(Array.from(P.activeAbilities(u)),["guts","hustle"]);
 assert.deepEqual(Array.from(u.toolSlots),["a","b"]);
 assert.deepEqual(Array.from(u.moves),[]);
 assert.deepEqual(Array.from(u.learnedMoves),["QM010101"]);
});
test("AP upgrades apply to existing blessings and cost individually",()=>{
 const G=boot(),P=G.Pokemon,u=P.create({id:"bless-2",species:"rattata",level:100});
 G.state.roster.push(u);G.blessing.bless(u);
 assert.equal(G.blessing.maxLevel(u),100);
 assert.equal(G.blessing.upgrade("limit"),null);assert.equal(G.blessing.maxLevel(u),110);
 const start=u.attack;
 assert.equal(G.blessing.upgrade("guard"),null);assert.ok(u.attack>=start);
 assert.equal(G.blessing.upgrade("learning"),null);
 assert.equal(G.blessing.experienceMultiplier(u),1.2);
 assert.equal(G.state.ap,0);
 assert.match(G.blessing.upgrade("limit"),/AP/);
});
test("third blessing unlocks account egg filtering without changing other families",()=>{
 const G=boot(),P=G.Pokemon,u=P.create({id:"bless-3",species:"rattata",level:1,blessings:3,abilitySlots:["guts","hustle"]});
 G.state.roster.push(u);G.progression.registerDex(u,"owned");
 assert.equal(G.blessing.eggUnlocked("rattata"),true);
 assert.ok(G.progression.eggCandidates().includes("rattata"));
 assert.equal(G.blessing.setEggEnabled("rattata",false),null);
 assert.equal(G.progression.eggCandidates().includes("rattata"),false);
 assert.equal(G.blessing.setEggEnabled("rattata",true),null);
 assert.equal(G.progression.eggCandidates().includes("rattata"),true);
});
