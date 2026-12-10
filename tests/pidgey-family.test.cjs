const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
function boot(){
 const ctx={window:{},console,Date,Math,Set,Map,performance:{now:()=>0}},cx=vm.createContext(ctx);
 const paths=["data/national-catalog.js","data/species.js","data/provenance.js","data/natures.js","data/type-chart.js","data.js","engine/move-tags.js","data/moves.js","data/imported-techniques.js","data/techniques.js","data/tools.js","engine/experience.js","engine/pokemon.js","engine/damage.js","engine/battle-status.js","engine/core.js","engine/techniques.js","engine/regions.js","engine/tools.js","engine/save.js","engine/battle-experience.js","engine/targeting.js","engine/move-effects.js","engine/combat.js","engine/progression.js","engine/exploration.js"];
 for(const p of paths)vm.runInContext(fs.readFileSync(path.join(__dirname,"../game",p),"utf8"),cx,{filename:p});
 return ctx.window;
}
const ids=["QM010101","SM030203","QM050301","QM010107","SM160203","SM090102","QM010307","SM030201","QM030301","SM030301","SM100205","SM010203","SM020202","SM030204","SM010204"];
test("Pidgey lineage stats, abilities, evolution and 15 approved levels",()=>{
 const w=boot(),G=w.PokeTree;
 assert.equal(Object.keys(w.POKE_MOVES).length,113);
 for(const [species,stats,exp] of [["pidgey",[40,45,40,35,35,56],50],["pidgeotto",[63,60,55,50,50,71],122],["pidgeot",[83,80,75,70,70,101],216]]){
  const s=w.POKE_SPECIES[species];assert.equal(s.baseExp,exp);assert.equal(s.genderRate,4);
  assert.deepEqual(["hp","attack","defense","spAttack","spDefense","speed"].map(k=>s.forms.normal.base[k]),stats);
  assert.deepEqual([...s.forms.normal.abilities.map(a=>a.id)],["keen-eye","big-pecks"]);
  assert.deepEqual([...G.techniques.levelMoves(species,100)],ids);
 }
 assert.deepEqual(["hp","attack","defense","spAttack","spDefense","speed"].map(k=>w.POKE_SPECIES.pidgeot.forms.mega.base[k]),[83,80,80,135,80,121]);
 assert.equal(w.POKE_FAMILIES.pidgey.evolutions.pidgey.level,18);
 assert.equal(w.POKE_FAMILIES.pidgey.evolutions.pidgeotto.level,36);
 assert.equal(w.POKE_FAMILIES.pidgey.forms.pidgeot.mega,"pidgeotite");
 assert.ok(!w.POKE_ABILITIES["tangled-feet"]);
});
test("ten registered move IDs have precise approved classifications",()=>{
 const m=boot().POKE_MOVES;
 for(const id of ids)assert.ok(m[id],id);
 for(const id of ["SM030203","QM050301","SM160203","SM090102","QM010307","QM030301","SM100205","SM010203","SM030204","SM010204"])assert.ok(m[id]);
 assert.equal(m.SM090102.selfHitRank.chance,50);
 assert.equal(m.SM100205.secondary.chance,30);
 assert.equal(m.SM160203.flinch,20);
 assert.equal(m.SM010203.criticalRankBonus,1);
 assert.equal(m.SM030204.weatherAccuracy.sun,50);
 assert.equal(m.SM030204.weatherAccuracy.rain,null);
 assert.equal(m.SM010204.rechargeOnDamage,true);
 assert.equal(m.QM030301.tailwind.duration,4);
});
test("Keen Eye prevents accuracy drops and ignores raised evasion; Big Pecks prevents defense drops; No Guard guarantees both sides",()=>{
 const w=boot(),G=w.PokeTree,S=w.PokeBattleStatus;
 const keen=G.Pokemon.create({id:"k",species:"pidgey",level:30});
 const foe=G.Pokemon.create({id:"e",species:"rattata",level:30,side:"enemy"});
 S.rank(keen,"accuracy",-2);assert.equal(S.ensure(keen).ranks.accuracy,0);
 S.rank(foe,"evasion",4);
 assert.equal(S.accuracy(w.POKE_MOVES.SM030204,keen,foe),.7);
 keen.abilitySlots=["big-pecks"];S.rank(keen,"defense",-2);
 assert.equal(S.ensure(keen).ranks.defense,0);
 const mega=G.Pokemon.create({id:"m",species:"pidgeot",form:"mega",level:50});
 assert.equal(S.accuracy(w.POKE_MOVES.SM030204,mega,foe),1);
 assert.equal(S.accuracy(w.POKE_MOVES.SM030204,foe,mega),1);
});
test("Whirlwind style approved Gust/Twister and Tailwind compile and execute",()=>{
 const w=boot(),G=w.PokeTree,S=w.PokeBattleStatus,M=w.PokeMoveEffects;
 const u=G.Pokemon.create({id:"u",species:"pidgey",level:50}),a=G.Pokemon.create({id:"a",species:"pidgey",level:50}),e=G.Pokemon.create({id:"e",species:"rattata",level:50,side:"enemy"});
 const exp={id:"x",party:[u,a],enemies:[e],logs:[],round:1,tailwind:{}};
 assert.equal(M.execute(exp,u,{moveId:"QM030301",move:w.POKE_MOVES.QM030301},()=>{}).failed,false);
 assert.equal(exp.tailwind.ally.remaining,4);
 assert.equal(exp.tailwind.ally.multiplier,2);
 assert.ok(exp.tailwindDirty);
 assert.equal(M.resolve(w.POKE_MOVES.SM030204,{kind:"sun"}).accuracy,50);
 assert.equal(M.resolve(w.POKE_MOVES.SM030204,{kind:"rain"}).accuracy,null);
 assert.equal(M.resolve(w.POKE_MOVES.SM030204,null).accuracy,70);
});
test("Steel Wing user defense boost only with actual damage; Hyper Beam recharges on damage",()=>{
 const w=boot(),G=w.PokeTree,S=w.PokeBattleStatus,M=w.PokeMoveEffects;
 const u=G.Pokemon.create({id:"u",species:"pidgey",level:60}),e=G.Pokemon.create({id:"e",species:"rattata",level:60,side:"enemy"});
 e.hp=e.maxHp=100000;
 const exp={id:"x",party:[u],enemies:[e],logs:[],round:2};
 const old=Math.random;
 try{
  Math.random=()=>0;u.pp=100;
  const outcome=M.execute(exp,u,{moveId:"SM090102",move:w.POKE_MOVES.SM090102,targetId:e.id},()=>{});
  assert.equal(outcome.failed,false);
  assert.equal(S.ensure(u).ranks.defense,1);
  u.pp=100;
  M.execute(exp,u,{moveId:"SM010204",move:w.POKE_MOVES.SM010204,targetId:e.id},()=>{});
  assert.equal(S.ensure(u).volatile.recharge,true);
 }finally{Math.random=old;}
});
