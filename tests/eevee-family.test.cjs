const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const stats=["hp","attack","defense","spAttack","spDefense","speed"];
function boot(){
 const ctx=vm.createContext({window:{},console,Date,Math,Map,Set,performance:{now:()=>0}});
 const html=fs.readFileSync(path.join(__dirname,"../game/index.html"),"utf8");
 for(const [,file] of html.matchAll(/src="\.\/((?:data|engine)[^"]*\.js)"/g))
  vm.runInContext(fs.readFileSync(path.join(__dirname,"../game",file),"utf8"),ctx,{filename:file});
 return ctx.window;
}
function battle(W,species="eevee",foe="vaporeon"){
 const G=W.PokeTree;
 const a=G.Pokemon.create({id:"a",species,level:70,gender:"male"});
 const b=G.Pokemon.create({id:"b",species:foe,level:60,gender:"female",side:"enemy"});
 a.pp=1000;b.hp=b.maxHp=100000;
 return {G,a,b,exp:{id:"windy",round:2,party:[a],enemies:[b],logs:[],protection:{},screens:{},hazards:new Map(),order:[],turnIndex:0}};
}
test("Eevee family has all nine species, ten forms, precise stats, and pinned source unchanged",()=>{
 const W=boot();
 const rows=[["eevee","normal",65,[55,55,50,45,65,55]],["eevee","gmax",65,[255,55,50,45,65,55]],["vaporeon","normal",184,[130,65,60,110,95,65]],["jolteon","normal",184,[65,65,60,110,95,130]],["flareon","normal",184,[65,130,60,95,110,65]],["espeon","normal",184,[65,65,60,130,95,110]],["umbreon","normal",184,[95,65,110,60,130,65]],["leafeon","normal",184,[65,110,130,60,65,95]],["glaceon","normal",184,[65,60,110,130,95,65]],["sylveon","normal",184,[95,65,65,110,130,60]]];
 for(const [id,form,exp,values] of rows){const s=W.POKE_SPECIES[id],f=s.forms[form];assert.equal(s.genderRate,1);assert.equal(s.growth,"medium-fast");assert.equal(f.baseExp,exp);assert.deepEqual(stats.map(k=>f.base[k]),values);assert.equal(f.approved,true);}
 assert.equal(W.POKE_NATIONAL_CATALOG.species.eevee.forms.gmax.base.hp,55);
 assert.equal(Object.keys(W.POKE_MOVES).length,140);
 assert.equal(Object.keys(W.POKE_MOVES).filter(id=>id.startsWith("QM")).length,40);
 assert.equal(Object.keys(W.POKE_MOVES).filter(id=>id.startsWith("SM")).length,100);
});
test("All Eevee branches share fifteen levels and have precisely three exclusive moves",()=>{
 const W=boot(),G=W.PokeTree,L=G.techniques,expected=["QM010309","QM010101","QM010304","QM050301","QM180301","QM010107","SM010205","SM050203","SM120103","QM180302","QM170302","QM010310","QM010311","QM010312","SM010110"];
 for(const species of ["eevee","vaporeon","jolteon","flareon","espeon","umbreon","leafeon","glaceon","sylveon"]){
  assert.deepEqual([...L.levelMoves(species,100)],expected);
  assert.equal(L.formMoves({species,form:"normal",level:100}).length,species==="eevee"?0:3);
 }
 assert.deepEqual([...L.formMoves({species:"eevee",form:"gmax",level:1})],["SM010101","SM010304","SM010102"]);
 assert.deepEqual([...L.formMoves({species:"glaceon",form:"normal",level:1})],["SM150202","SM080201","SM180201"]);
 assert.equal(new Set(["eevee","vaporeon","jolteon","flareon","espeon","umbreon","leafeon","glaceon","sylveon"].flatMap(id=>Object.values(W.POKE_GAME_LEARNSETS[id]).flatMap(r=>(r.formOnly||[]).map(e=>e[0])))).size,26);
});
test("Eight stone branches consume exactly one item and map the hidden slot on evolution",()=>{
 const W=boot(),G=W.PokeTree;
 for(const [species,item] of [["vaporeon","water-stone"],["jolteon","thunder-stone"],["flareon","fire-stone"],["espeon","sun-stone"],["umbreon","moon-stone"],["leafeon","leaf-stone"],["glaceon","ice-stone"],["sylveon","dawn-stone"]]){
  const u=G.Pokemon.create({id:species,species:"eevee",level:45,abilitySlots:["adaptability","normalize"]});G.state.roster.push(u);u.hp-=5;
  const lost=u.maxHp-u.hp;G.state.consumables[item]=1;
  assert.equal(G.progression.requestItemEvolution(u,species,"normal",item),null,species);
  assert.equal(u.species,species);assert.equal(G.state.consumables[item],0);
  assert.equal(u.maxHp-u.hp,lost);
  assert.equal(u.abilitySlots[1],W.POKE_SPECIES[species].forms.normal.abilities[1].id);
  assert.equal(G.techniques.formMoves(u).length,3);
 }
});
test("Gigantamax Eevee consumes Max Soup and returns by White Mochi with full healing",()=>{
 const W=boot(),G=W.PokeTree,u=G.Pokemon.create({id:"e",species:"eevee",level:60});
 G.state.roster.push(u);G.state.consumables["max-soup"]=1;u.hp=1;
 assert.equal(G.progression.transform(u,"gmax","max-soup"),null);
 assert.equal(u.hp,u.maxHp);assert.equal(W.POKE_SPECIES.eevee.forms.gmax.base.hp,255);
 assert.deepEqual(Array.from(G.progression.formOptions(u),row=>row[0]),["normal"]);
 G.state.consumables["white-mochi"]=1;u.hp=1;
 assert.equal(G.progression.transform(u,"normal","white-mochi"),null);
 assert.equal(u.hp,u.maxHp);assert.equal(u.form,"normal");
 assert.equal(G.state.consumables["white-mochi"],0);
});
test("Approved unique move effects preserve existing shared ID semantics",()=>{
 const W=boot(),m=W.POKE_MOVES;
 assert.equal(m.SM080201.hitRank.chance,50);
 assert.equal(m.SM150202.secondary.chance,30);
 assert.equal(m.SM150202.freezeDry,true);
 assert.equal(m.SM170105.foulPlay,true);
 assert.equal(m.SM170106.knockOff,true);
 assert.equal(m.SM140203.hitRank.chance,50);
 assert.equal(m.SM130204.secondary.chance,50);
 assert.equal(m.SM010304.ward.duration,2);
 assert.equal(m.SM010101.gmaxInfatuation,true);
 assert.equal(m.SM010102.enemyRank[0].stat,"speed");
});
test("Freeze-Dry specifically inverts the Water interaction without changing the global chart",()=>{
 const W=boot(),D=W.PokeDamage,{a,b}=battle(W,"glaceon","vaporeon");
 const dry=W.POKE_MOVES.SM150202;
 const a1=D.compute(a,b,{move:dry,random:100});
 const a2=D.compute(a,b,{move:{...dry,freezeDry:false},random:100});
 assert.equal(a1.effectiveness,2);
 assert.equal(a2.effectiveness,.5);
 assert.ok(a1.damage>a2.damage);
 assert.equal(W.POKE_TYPE_CHART.ice.water,.5);
});
test("Foul Play calculates power using the defender's Attack stat and stage",()=>{
 const W=boot(),D=W.PokeDamage,{a,b}=battle(W,"umbreon","vaporeon"),move=W.POKE_MOVES.SM170105;
 b.attack=50;let low=D.compute(a,b,{move,random:100}).damage;
 b.attack=300;let high=D.compute(a,b,{move,random:100}).damage;
 assert.ok(high>low);
 W.PokeBattleStatus.rank(b,"attack",2);
 assert.ok(D.compute(a,b,{move,random:100}).damage>high);
});
test("Yawn does not instantly sleep and resolves at the target's next personal turn end",()=>{
 const W=boot(),S=W.PokeBattleStatus,{a,b,exp}=battle(W);
 assert.equal(W.PokeMoveEffects.execute(exp,a,{moveId:"QM010310",move:W.POKE_MOVES.QM010310,targetId:b.id},()=>{}).failed,false);
 assert.equal(S.ensure(b).major,null);
 assert.equal(S.ensure(b).volatile.yawnPending,true);
 assert.equal(S.afterPersonalTurn(b,exp),true);
 assert.equal(S.ensure(b).major.kind,"sleep");
});
test("Wish schedules next full round heal and Helping Hand marks only allies other than caster",()=>{
 const W=boot(),G=W.PokeTree,S=W.PokeBattleStatus,{a,b,exp}=battle(W);
 const friend=G.Pokemon.create({id:"friend",species:"jolteon",level:70});exp.party.push(friend);
 assert.equal(W.PokeMoveEffects.execute(exp,a,{moveId:"QM010312",move:W.POKE_MOVES.QM010312,targetId:a.id},()=>{}).failed,false);
 assert.equal(exp.wishes[0].dueRound,3);
 assert.equal(exp.wishes[0].amount,Math.floor(a.maxHp/10));
 assert.equal(W.PokeMoveEffects.execute(exp,a,{moveId:"QM010311",move:W.POKE_MOVES.QM010311,targetId:a.id},()=>{}).failed,false);
 assert.equal(S.ensure(a).volatile.helpingHand,undefined);
 assert.equal(S.ensure(friend).volatile.helpingHand,true);
});
test("Infatuation requires opposite sexes and has 50 percent action-failure probability",()=>{
 const W=boot(),S=W.PokeBattleStatus,{a,b,exp}=battle(W);
 assert.equal(S.infatuate(b,a),true);assert.match(S.beforeAction(b,()=>0,exp),/헤롱헤롱/);
 assert.equal(S.beforeAction(b,()=>.9,exp),null);
 assert.equal(S.infatuate(a,a),false);
 const genderless=W.PokeTree.Pokemon.create({id:"g",species:"magnemite",level:20});
 assert.equal(S.infatuate(genderless,a),false);
});
test("Gigantamax Cuddle infatuates opposite-sex enemies; Max Strike debuffs every foe",()=>{
 const W=boot(),G=W.PokeTree,S=W.PokeBattleStatus,{a,b,exp}=battle(W,"eevee","vaporeon");
 a.form="gmax";a.gender="male";b.gender="female";
 const same=G.Pokemon.create({id:"same",species:"flareon",level:50,gender:"male",side:"enemy"});same.hp=same.maxHp=100000;exp.enemies.push(same);
 assert.equal(W.PokeMoveEffects.execute(exp,a,{moveId:"SM010101",move:W.POKE_MOVES.SM010101,targetId:b.id},()=>{}).failed,false);
 assert.equal(S.ensure(b).volatile.infatuatedBy,a.id);assert.equal(S.ensure(same).volatile.infatuatedBy,undefined);
 a.pp=100;
 assert.equal(W.PokeMoveEffects.execute(exp,a,{moveId:"SM010102",move:W.POKE_MOVES.SM010102,targetId:b.id},()=>{}).failed,false);
 assert.equal(S.ensure(b).ranks.speed,-1);assert.equal(S.ensure(same).ranks.speed,-1);
});
test("Pixilate and Normalize transform only eligible non-Max attack types",()=>{
 const W=boot(),G=W.PokeTree,M=W.PokeMoveEffects;
 const fairy=G.Pokemon.create({id:"f",species:"sylveon",level:80,abilitySlots:["cute-charm","pixilate"]});
 const normal=G.Pokemon.create({id:"n",species:"eevee",level:80,abilitySlots:["adaptability","normalize"]});
 const a=M.resolve(W.POKE_MOVES.SM010206,null,null,fairy),b=M.resolve(W.POKE_MOVES.SM080201,null,null,normal);
 assert.equal(a.type,"fairy");assert.equal(a.power,108);
 assert.equal(b.type,"normal");assert.equal(b.power,96);
 assert.equal(M.resolve(W.POKE_MOVES.SM010101,null,null,normal).power,130);
});

test("Knock Off disables a held tool during combat and restores the owned tool at battle end",()=>{
 const W=boot(),G=W.PokeTree,S=W.PokeBattleStatus,{a,b,exp}=battle(W,"leafeon","vaporeon");
 b.toolSlots[0]="guard-charm";G.tools.recalculate(b);b.hp=b.maxHp=100000;
 const old=Math.random;try{
  Math.random=()=>.5;
  const result=W.PokeMoveEffects.execute(exp,a,{moveId:"SM170106",move:W.POKE_MOVES.SM170106,targetId:b.id},()=>{});
  assert.equal(result.failed,false);assert.equal(b.toolSlots[0],"guard-charm");
  assert.deepEqual(Array.from(S.ensure(b).volatile.knockedOffSlots),[0]);
  const suppressed=b.defense;
  S.endBattle(b);assert.equal(b.toolSlots[0],"guard-charm");
  assert.ok(b.defense>suppressed,"tool stat bonus returns after encounter");
 }finally{Math.random=old;}
});
test("Water Absorb and Volt Absorb cancel attacks, while Flash Fire preserves a 1.5x fire boost",()=>{
 const W=boot(),G=W.PokeTree,S=W.PokeBattleStatus;
 const a=G.Pokemon.create({id:"user",species:"jolteon",level:70,side:"ally"});
 const random=Math.random;Math.random=()=>.5;
 try {
 for(const [species,id] of [["vaporeon","SM110206"],["jolteon","SM130204"]]){
  const b=G.Pokemon.create({id:"foe",species,level:70,side:"enemy"});
  b.hp=Math.floor(b.maxHp/2);a.pp=100;
  const exp={id:"windy",round:2,party:[a],enemies:[b],logs:[],protection:{},screens:{},hazards:new Map(),order:[],turnIndex:0};
  const result=W.PokeMoveEffects.execute(exp,a,{moveId:id,move:W.POKE_MOVES[id],targetId:b.id},()=>{});
  assert.equal(result.failed,false);assert.ok(b.hp>Math.floor(b.maxHp/2),species);
 }
 const fire=G.Pokemon.create({id:"fire",species:"flareon",level:50,side:"enemy"});
 const exp={id:"windy",round:2,party:[a],enemies:[fire],logs:[],protection:{},screens:{},hazards:new Map(),order:[],turnIndex:0};
 a.pp=100;
 const result=W.PokeMoveEffects.execute(exp,a,{moveId:"SM100206",move:W.POKE_MOVES.SM100206,targetId:fire.id},()=>{});
 assert.equal(result.failed,false);assert.equal(S.ensure(fire).volatile.flashFire,true);
 }finally{Math.random=random;}
});
test("Cute Charm contact checks genders, Quick Feet boosts statused Speed, and Leaf Guard blocks status in sun",()=>{
 const W=boot(),G=W.PokeTree,S=W.PokeBattleStatus;
 const cute=G.Pokemon.create({id:"cute",species:"sylveon",gender:"female",level:60,side:"enemy"});
 const a=G.Pokemon.create({id:"a",species:"leafeon",gender:"male",level:60});
 S.contactStatic(a,cute,{},()=>0);
 assert.equal(S.ensure(a).volatile.infatuatedBy,cute.id);
 const fast=G.Pokemon.create({id:"fast",species:"jolteon",level:60,abilitySlots:["volt-absorb","quick-feet"]});
 const baseline=S.speed(fast);S.ensure(fast).major={kind:"paralysis",counter:0};
 assert.equal(S.speed(fast),Math.floor(baseline*1.5));
 const guard=G.Pokemon.create({id:"g",species:"leafeon",level:60,abilitySlots:["leaf-guard"]});
 assert.equal(S.inflict(guard,"burn",{weather:{kind:"sun"}}),false);
});

test("Synchronize copies major status to its inflictor without recursive reflection",()=>{
 const W=boot(),G=W.PokeTree,S=W.PokeBattleStatus;
 const sync=G.Pokemon.create({id:"s",species:"umbreon",level:60});
 const source=G.Pokemon.create({id:"o",species:"vaporeon",level:60,side:"enemy"});
 const exp={party:[sync],enemies:[source],source,weather:null,terrain:null};
 assert.equal(S.inflict(sync,"burn",exp),true);
 assert.equal(S.ensure(sync).major.kind,"burn");
 assert.equal(S.ensure(source).major.kind,"burn");
});
test("Magic Bounce reflects an opposing rank-lowering status move to its user",()=>{
 const W=boot(),G=W.PokeTree,S=W.PokeBattleStatus;
 const a=G.Pokemon.create({id:"a",species:"eevee",level:50});
 const b=G.Pokemon.create({id:"b",species:"espeon",level:50,side:"enemy",abilitySlots:["synchronize","magic-bounce"]});
 const exp={id:"windy",round:2,party:[a],enemies:[b],logs:[],protection:{},screens:{},hazards:new Map(),order:[],turnIndex:0};
 const old=Math.random;try{
  Math.random=()=>.5;
  assert.equal(W.PokeMoveEffects.execute(exp,a,{moveId:"QM010309",move:W.POKE_MOVES.QM010309},()=>{}).failed,false);
  assert.equal(S.ensure(b).ranks.attack,0);
  assert.equal(S.ensure(a).ranks.attack,-1);
 }finally{Math.random=old;}
});
test("Hydration cures status only in rain and Snow Cloak modifies incoming accuracy",()=>{
 const W=boot(),G=W.PokeTree,S=W.PokeBattleStatus;
 const water=G.Pokemon.create({id:"w",species:"vaporeon",level:50,abilitySlots:["water-absorb","hydration"]});
 S.ensure(water).major={kind:"burn",counter:0};
 assert.equal(S.cureAtRoundEnd(water,()=>1,{weather:{kind:"sun"}}),false);
 assert.equal(S.cureAtRoundEnd(water,()=>1,{weather:{kind:"rain"}}),true);
 const attacker=G.Pokemon.create({id:"a",species:"eevee",level:50});
 const snow=G.Pokemon.create({id:"i",species:"glaceon",level:50,side:"enemy",abilitySlots:["snow-cloak"]});
 const move=W.POKE_MOVES.SM110206;
 assert.equal(S.accuracy(move,attacker,snow,{kind:"snow"}),S.accuracy(move,attacker,snow,{kind:"rain"})*.8);
});
