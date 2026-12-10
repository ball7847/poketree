const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const asJSON=x=>JSON.parse(JSON.stringify(x));
function boot(){
 const ctx=vm.createContext({window:{},console,Date,Math,Map,Set,performance:{now:()=>0}});
 const paths=[...fs.readFileSync(path.join(__dirname,"../game/index.html"),"utf8").matchAll(/src="\.\/((?:data|engine)[^"]*\.js)"/g)].map(x=>x[1]);
 for(const file of paths)vm.runInContext(fs.readFileSync(path.join(__dirname,"../game",file),"utf8"),ctx,{filename:file});
 return ctx.window;
}
const rows=[
 ["SM040101",1,"strong"],["QM070301",5,"quick"],["QM010308",10,"quick"],["SM070102",15,"strong"],
 ["QM040302",20,"quick"],["SM030101",25,"strong"],["QM140301",30,"quick"],["SM040102",35,"strong"],
 ["QM010305",40,"quick"],["SM070103",50,"strong"],["SM070104",60,"strong"],["SM050102",70,"strong"],
 ["SM170104",80,"strong"],["SM070105",90,"strong"],["SM070106",100,"strong"]
];
const newIds=["SM040101","SM070102","SM030101","QM140301","SM040102","SM070103","SM070104","SM050102","SM170104","SM070105","SM070106"];
function scene(W,id,opts={}){
 const G=W.PokeTree,unit=G.Pokemon.create({id:"w",species:opts.species||"beedrill",level:opts.level||100,side:"ally"});
 const foe=G.Pokemon.create({id:"f",species:opts.foe||"rattata",level:opts.foeLevel||90,side:"enemy"});
 foe.hp=foe.maxHp=opts.foeHp||100000;unit.pp=300;
 const exp=G.state.regions.windy;
 Object.assign(exp,{mode:"combat",round:2,party:[unit],enemies:[foe],protection:{},screens:{},hazards:new Map(),plans:new Map(),order:[unit,foe],turnIndex:0,
  roundMoves:new Map([[unit,[null,null]],[foe,[null,null]]]),speeds:new Map([[unit,1000],[foe,1]]),
  tiebreak:new Map([[unit,0],[foe,1]]),formPlanChanged:false,tailwindDirty:false,orderWeather:undefined});
 const exec=(moveId=id,attacker=unit,target=foe)=>W.PokeMoveEffects.execute(exp,attacker,{moveId,move:W.POKE_MOVES[moveId],targetId:target.id},()=>{});
 return {G,unit,foe,exp,exec};
}
test("registered 4 Weedle forms, exact stats, hidden traits, evolution, 15 exact levels and original snapshot",()=>{
 const W=boot(),G=W.PokeTree;assert.equal(Object.keys(W.POKE_MOVES).length,96);
 assert.equal(Object.keys(W.POKE_MOVES).filter(x=>x.startsWith("QM")).length,27);
 assert.equal(Object.keys(W.POKE_MOVES).filter(x=>x.startsWith("SM")).length,69);
 for(const [name,baseExp,stats,abilities] of [
  ["weedle",39,[40,35,30,20,20,50],["shield-dust","swarm"]],
  ["kakuna",72,[45,25,50,25,25,35],["shed-skin","swarm"]],
  ["beedrill",178,[65,90,40,45,80,75],["swarm","sniper"]]]){
  const species=W.POKE_SPECIES[name];assert.equal(species.growth,"medium-fast");
  assert.equal(species.genderRate,4);assert.equal(species.baseExp,baseExp);
  assert.equal(species.forms.normal.weight,2000);assert.deepEqual([...species.forms.normal.types],["bug","poison"]);
  assert.deepEqual(Object.values(asJSON(species.forms.normal.base)),stats);
  assert.deepEqual(species.forms.normal.abilities.map(x=>x.id),abilities);
  assert.deepEqual(asJSON(G.techniques.approved[name].normal.level),rows.map(([id,l])=>[id,l]));
  assert.deepEqual([...G.techniques.levelMoves(name,100)],rows.map(([id])=>id));
  assert.notEqual(species.forms.normal,W.POKE_NATIONAL_CATALOG.species[name].forms.normal);
 }
 const mega=W.POKE_SPECIES.beedrill.forms.mega;
 assert.equal(mega.baseExp,223);assert.deepEqual(Object.values(asJSON(mega.base)),[65,150,40,15,80,145]);
 assert.deepEqual(mega.abilities.map(x=>x.id),["adaptability"]);
 assert.equal(W.POKE_FAMILIES.weedle.evolutions.weedle.level,7);
 assert.equal(W.POKE_FAMILIES.weedle.evolutions.kakuna.level,10);
 assert.equal(W.POKE_FAMILIES.weedle.forms.beedrill.mega,"beedrillite");
 for(const [id,,kind] of rows)assert.equal(W.POKE_MOVES[id].usage,kind);
 for(const id of newIds)assert.ok(W.POKE_MOVES[id],id);
});
test("evolution preserves hidden unlock and Mega Beedrill uses Adaptability exclusively",()=>{
 const W=boot(),G=W.PokeTree;
 const u=G.Pokemon.create({id:"u",species:"weedle",level:20,abilitySlots:["shield-dust","swarm"]});
 assert.equal(G.techniques.evolve(u,"kakuna"),null);assert.deepEqual([...u.abilitySlots],["shed-skin","swarm"]);
 assert.equal(G.techniques.evolve(u,"beedrill"),null);assert.deepEqual([...u.abilitySlots],["swarm","sniper"]);
 G.state.roster.push(u);G.state.consumables.beedrillite=1;u.hp=1;
 assert.equal(G.progression.transform(u,"mega","beedrillite"),null);
 assert.equal(u.form,"mega");assert.equal(u.hp,u.maxHp);assert.equal(G.state.consumables.beedrillite,0);
 assert.deepEqual([...W.PokePokemon.activeAbilities(u)],["adaptability"]);
});
test("Sniper applies only on critical damage; Adaptability changes STAB 1.5 to 2 without boosting basic",()=>{
 const W=boot(),G=W.PokeTree,D=W.PokeDamage;
 const user=G.Pokemon.create({id:"u",species:"beedrill",level:100,abilitySlots:["swarm","sniper"]});
 const foe=G.Pokemon.create({id:"f",species:"rattata",level:70,side:"enemy"});
 const move=W.POKE_MOVES.SM070105;
 user.abilitySlots=["swarm"];
 const n=D.compute(user,foe,{move,critical:true,random:100}).damage;
 const normal=D.compute(user,foe,{move,critical:false,random:100}).damage;
 user.abilitySlots=["swarm","sniper"];
 assert.equal(D.compute(user,foe,{move,critical:false,random:100}).damage,normal);
 assert.ok(D.compute(user,foe,{move,critical:true,random:100}).damage>n);
 const mega=G.Pokemon.create({id:"m",species:"beedrill",form:"mega",level:100});
 const adapted=D.compute(mega,foe,{move,random:100});
 mega.form="normal";mega.abilitySlots=["swarm"];
 const baseline=D.compute(mega,foe,{move,random:100});
 assert.equal(adapted.stab,2);assert.equal(baseline.stab,1.5);
 const basic=D.compute(mega,foe,{random:100});mega.form="mega";
 assert.equal(D.compute(mega,foe,{random:100}).stab,1);
 assert.equal(basic.stab,1);
});
test("new attacks compile with exact values, fixed double hits and special descriptors",()=>{
 const W=boot(),m=W.POKE_MOVES;
 assert.equal(m.SM040101.secondary.chance,100);
 assert.equal(m.SM070102.power,35);assert.equal(m.SM070102.fixedHits,2);assert.equal(m.SM070102.secondary.chance,20);
 assert.equal(m.SM030101.power,40);assert.equal(m.SM030101.fixedHits,2);
 assert.equal(m.QM140301.ranks[0].stages,2);
 assert.equal(m.SM040102.secondary.chance,50);
 assert.equal(m.SM070103.nextBasicDouble,true);
 assert.equal(m.SM170104.soundBlockTurns,2);
 assert.equal(m.SM070106.onKnockoutRank.attack,3);
 assert.equal(m.SM050102.criticalRankBonus,1);
 assert.equal(m.SM070105.power,120);assert.equal(m.SM070105.accuracy,85);
 for(const id of ["QM070301","QM010308","QM040302","QM010305"])assert.ok(m[id]);
});
test("Twineedle rolls poison separately per successful hit and remains blocked by Shield Dust",()=>{
 const W=boot(),S=W.PokeBattleStatus,{unit,foe,exec}=scene(W,"SM070102");
 const old=Math.random;try{
  Math.random=()=>0;exec();assert.equal(S.ensure(foe).major.kind,"poison");
 }finally{Math.random=old;}
 const {unit:attacker,foe:shield,exec:again}=scene(W,"SM070102",{foe:"caterpie"});
 shield.maxHp=shield.hp=100000;
 const prev=Math.random;try{Math.random=()=>0;again();assert.equal(S.ensure(shield).major,null);}finally{Math.random=prev;}
});
test("U-turn arms next personal turn and independently earns PP and normalAttackCount twice",()=>{
 const W=boot(),{G,unit,foe,exp,exec}=scene(W,"SM070103");
 const old=Math.random;try{
  Math.random=()=>.5;exec();
  assert.equal(W.PokeBattleStatus.ensure(unit).volatile.nextBasicDouble,true);
  unit.moves=[];unit.pp=0;exp.order=[unit,foe];exp.turnIndex=0;exp.plans.set(unit,null);
  const prior=unit.normalAttackCount;
  G.combat.step(exp);
  assert.equal(unit.normalAttackCount,prior+2);
  assert.equal(unit.pp,2*G.Pokemon.ppGain(unit));
  assert.equal(W.PokeBattleStatus.ensure(unit).volatile.nextBasicDouble,undefined);
  assert.ok(foe.hp<foe.maxHp);
 }finally{Math.random=old;}
});
test("U-turn effect expires when next personal action is a strong move or interrupted",()=>{
 const W=boot(),{G,unit,foe,exp,exec}=scene(W,"SM070103");
 const old=Math.random;try{
  Math.random=()=>.5;exec();unit.pp=100;
  const move=W.POKE_MOVES.SM070105;exp.plans.set(unit,{move,moveId:"SM070105"});
  G.combat.step(exp);assert.equal(unit.normalAttackCount,0);
  assert.equal(W.PokeBattleStatus.ensure(unit).volatile.nextBasicDouble,undefined);
  W.PokeBattleStatus.ensure(unit).volatile.nextBasicDouble=true;
  exp.turnIndex=0;exp.order=[unit,foe];exp.plans.set(unit,null);unit.moves=[];
  W.PokeBattleStatus.ensure(unit).volatile.flinch=true;const prior=unit.normalAttackCount;
  G.combat.step(exp);assert.equal(unit.normalAttackCount,prior);
  assert.equal(W.PokeBattleStatus.ensure(unit).volatile.nextBasicDouble,undefined);
 }finally{Math.random=old;}
});
test("Throat Chop silences sound actions for two target personal turns, not nonsound attacks",()=>{
 const W=boot(),{G,unit,foe,exp,exec}=scene(W,"SM170104");
 const old=Math.random;try{
  Math.random=()=>.5;exec();assert.equal(W.PokeBattleStatus.ensure(foe).volatile.soundBlockTurns,2);
  const sound=W.POKE_MOVES.SM070202;foe.moves=[null,"SM070202"];foe.pp=100;
  exp.plans.set(foe,{moveId:"SM070202",move:sound});
  exp.order=[foe,unit];exp.turnIndex=0;exp.roundMoves=new Map([[foe,[null,"SM070202"]],[unit,[]]]);
  exp.speeds=new Map([[foe,100],[unit,1]]);exp.tiebreak=new Map([[foe,0],[unit,1]]);
  const before=foe.normalAttackCount;
  G.combat.step(exp);assert.equal(foe.normalAttackCount,before+1);
  assert.equal(W.PokeBattleStatus.ensure(foe).volatile.soundBlockTurns,1);
  exp.turnIndex=0;exp.order=[foe,unit];exp.plans.set(foe,{moveId:"SM070202",move:sound});
  G.combat.step(exp);assert.equal(foe.normalAttackCount,before+2);
  assert.equal(W.PokeBattleStatus.ensure(foe).volatile.soundBlockTurns,undefined===0?undefined:0);
  W.PokeBattleStatus.endBattle(foe);assert.equal(W.PokeBattleStatus.ensure(foe).volatile.soundBlockTurns,undefined);
 }finally{Math.random=old;}
});
test("Fell Stinger ranks attack +3 only for direct knockout, not later poison damage",()=>{
 const W=boot(),S=W.PokeBattleStatus,{unit,foe,exec}=scene(W,"SM070106");
 foe.hp=1;const old=Math.random;try{
  Math.random=()=>0;exec();assert.equal(foe.hp,0);assert.equal(S.ensure(unit).ranks.attack,3);
 }finally{Math.random=old;}
 const next=scene(W,"SM070106");next.foe.hp=100000;next.exec();
 assert.equal(S.ensure(next.unit).ranks.attack,0);
});
