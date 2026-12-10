const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
function boot(){
 const ctx=vm.createContext({window:{},performance:{now:()=>0},Date,console,Set,Map,Math});
 const filenames=["data/national-catalog.js","data/species.js","data/provenance.js","data/natures.js","data/type-chart.js","data.js","engine/move-tags.js","data/moves.js","data/imported-techniques.js","data/techniques.js","data/tools.js","engine/experience.js","engine/pokemon.js","engine/damage.js","engine/battle-status.js","engine/core.js","engine/techniques.js","engine/progression.js","engine/regions.js","engine/tools.js","engine/blessing.js","engine/battle-experience.js","engine/targeting.js","engine/move-effects.js","engine/combat.js","engine/exploration.js"];
 for(const name of filenames)vm.runInContext(fs.readFileSync(path.join(__dirname,"../game",name),"utf8"),ctx,{filename:name});
 return {G:ctx.window.PokeTree,W:ctx.window};
}
const moveTable=[
 ["QM010101",1,"quick"],["SM170101",5,"strong"],["QM010304",10,"quick"],["QM010107",15,"quick"],["QM010305",20,"quick"],
 ["SM170102",25,"strong"],["QM010306",30,"quick"],["SM170103",35,"strong"],["SM010107",40,"strong"],["SM010108",50,"strong"],
 ["QM170101",60,"quick"],["SM090101",70,"strong"],["SM020203",80,"strong"],["SM010109",90,"strong"],["SM010110",100,"strong"]
];
function scene(G,W,moveId,{userSpecies="rattata",targetSpecies="pidgey",userLevel=100,targetLevel=80}={}){
 const u=G.Pokemon.create({id:"u",species:userSpecies,level:userLevel,side:"ally"});
 const e=G.Pokemon.create({id:"e",species:targetSpecies,level:targetLevel,side:"enemy"});
 const exp=G.state.regions.windy;exp.mode="combat";exp.round=2;exp.party=[u];exp.enemies=[e];exp.protection={};exp.hazards=new Map();exp.screens={};exp.plans=new Map();exp.order=[u,e];exp.turnIndex=0;u.pp=300;
 const move=W.POKE_MOVES[moveId];
 const exec=(id=moveId,target=e)=>W.PokeMoveEffects.execute(exp,u,{moveId:id,move:W.POKE_MOVES[id],targetId:target.id},x=>{x._faintedHandled=true;});
 return {u,e,exp,move,exec};
}
test("15 exact levels, families share learnsets, all slots and IDs validated",()=>{
 const {G,W}=boot();const rows=W.POKE_GAME_LEARNSETS;
 for(const id of ["rattata","raticate"]){
  assert.deepEqual(JSON.parse(JSON.stringify(rows[id].normal.level)),moveTable.map(([key,level])=>[key,level]));
  for(const [key,,kind] of moveTable)assert.equal(W.POKE_MOVES[key].usage,kind);
  const u=G.Pokemon.create({id:"test-"+id,species:id,level:100,side:"ally"});
  assert.equal(u.learnedMoves.length,15);
 }
 const young=G.Pokemon.create({id:"lv5",species:"rattata",level:5,side:"ally"});
 assert.deepEqual(Array.from(young.learnedMoves),["QM010101","SM170101"]);
});
test("fixed damage: Super Fang uses target HP floor and minimum 1; Final Gambit uses attacker HP",()=>{
 const {G,W}=boot(),{u,e}=scene(G,W,"SM010109");
 e.hp=81;assert.equal(G.Damage.compute(u,e,{move:W.POKE_MOVES.SM010109}).damage,40);
 e.hp=1;assert.equal(G.Damage.compute(u,e,{move:W.POKE_MOVES.SM010109}).damage,1);
 e.hp=e.maxHp;
 assert.equal(G.Damage.compute(u,e,{move:W.POKE_MOVES.SM020203}).damage,u.hp);
 const ghost=G.Pokemon.create({id:"ghost",species:"gastly",level:25,side:"enemy"});
 assert.equal(G.Damage.compute(u,ghost,{move:W.POKE_MOVES.SM020203}).damage,0);
 assert.equal(G.Damage.compute(u,ghost,{move:W.POKE_MOVES.SM010109}).damage,0);
});
test("Final Gambit faints user on a hit, not on immunity, miss or protection",()=>{
 const {G,W}=boot();{
 const {u,e,exp,exec}=scene(G,W,"SM020203");
 u.hp=Math.min(60,u.hp);const hp=u.hp; e.hp=e.maxHp;
 const outcome=exec();assert.equal(outcome.failed,false);assert.equal(u.hp,0);assert.equal(e.hp,e.maxHp-hp);
 }
 {
 const {u,e,exp,exec}=scene(G,W,"SM020203",{targetSpecies:"gastly"});
 const hp=u.hp;const result=exec();assert.equal(result.failed,false);assert.equal(u.hp,hp);assert.equal(e.hp,e.maxHp);
 }
 {
 const {u,e,exp,exec}=scene(G,W,"SM020203");
 exp.protection.enemy=exp.round;const hp=u.hp;exec();assert.equal(u.hp,hp);
 }
 {
 const {u,e,exp,exec}=scene(G,W,"SM020203");W.PokeBattleStatus.ensure(u).ranks.accuracy=-6;W.PokeBattleStatus.ensure(e).ranks.evasion=6;
 const before=u.hp;const old=Math.random;try{Math.random=()=>.99999;exec();}finally{Math.random=old;}
 assert.equal(u.hp,before);
 }
});
test("Facade power doubles only for burn, poison, toxic, paralysis",()=>{
 const {G,W}=boot(),{u,e}=scene(G,W,"SM010107");const move=W.POKE_MOVES.SM010107;
 const plain=G.Damage.compute(u,e,{move,random:100}).damage;
 for(const kind of ["burn","poison","toxic","paralysis"]){
  W.PokeBattleStatus.ensure(u).major={kind,counter:0};
  const boosted=G.Damage.compute(u,e,{move,random:100}).damage;
  assert.ok(boosted>plain,kind);
 }
});
test("Last Resort consumes 100 PP, disables later basic PP gains, and resets after battle",()=>{
 const {G,W}=boot(),{u,e,exp,exec}=scene(G,W,"SM010110");
 const before=u.pp;exec();assert.equal(u.pp,before-100);assert.equal(u.battleStatus.volatile.blockPpGain,true);
 const blocked=u.pp;// A baseline attack can deal damage but no longer grants PP.
 u.moves=[];exp.protection={};exp.enemies=[G.Pokemon.create({id:"e2",species:"snorlax",level:100,side:"enemy"})];
 exp.order=[u,exp.enemies[0]];exp.turnIndex=0;exp.plans.set(u,null);exp.roundMoves=new Map([[u,[]],[exp.enemies[0],[]]]);
 G.combat.step(exp);assert.equal(u.pp,blocked);
 W.PokeBattleStatus.endBattle(u);assert.equal(u.battleStatus.volatile.blockPpGain,undefined);
});
test("Sucker Punch fails against a chosen status action and works against attacks",()=>{
 const {G,W}=boot(),{u,e,exp,exec}=scene(G,W,"QM170101");
 exp.plans.set(e,{move:W.POKE_MOVES.QM010305,moveId:"QM010305"});
 const before=e.hp;exec();assert.equal(e.hp,before);
 exp.plans.set(e,{move:W.POKE_MOVES.SM170101,moveId:"SM170101"});
 exec();assert.ok(e.hp<before);
});
test("Thief transfers one owned tool from wild foe to user's expedition bag, not equipped",()=>{
 const {G,W}=boot(),{u,e,exp,exec}=scene(G,W,"SM170103");
 const id=Object.keys(W.POKE_TOOL_DATA.items)[0];e.toolSlots=[id,null];
 const inventory=G.state.toolInventory[id]||0;
 exec();
 assert.equal(u.bag[0],"tool:"+id);assert.equal(e.toolSlots[0],null);
 assert.equal(G.state.toolInventory[id]||0,inventory);
 assert.equal(u.toolSlots.some(Boolean),false);
});
test("No theft when target has no item or bag is full",()=>{
 const {G,W}=boot(),{u,e,exp,exec}=scene(G,W,"SM170103");
 exec();assert.equal(u.bag.length,0);
 e.toolSlots=[Object.keys(W.POKE_TOOL_DATA.items)[0],null];u.bag=Array(G.DEMO.bagCapacity).fill("loot");
 exec();assert.notEqual(e.toolSlots[0],null);assert.equal(u.bag.length,G.DEMO.bagCapacity);
});
