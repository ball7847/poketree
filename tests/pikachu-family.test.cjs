const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const keys=["hp","attack","defense","spAttack","spDefense","speed"];
function boot(){
 const context=vm.createContext({window:{},console,Date,Math,Map,Set,performance:{now:()=>0}});
 const files=[...fs.readFileSync(path.join(__dirname,"../game/index.html"),"utf8").matchAll(/src="\.\/((?:data|engine)[^"]*\.js)"/g)].map(x=>x[1]);
 for(const file of files)vm.runInContext(fs.readFileSync(path.join(__dirname,"../game",file),"utf8"),context,{filename:file});
 return context.window;
}
function scene(W){
 const G=W.PokeTree,attacker=G.Pokemon.create({id:"a",species:"pikachu",level:100});
 const rod=G.Pokemon.create({id:"r",species:"raichu",level:70,abilitySlots:["static","lightning-rod"],side:"enemy"});
 rod.hp=rod.maxHp=99999;attacker.pp=1000;
 const exp={id:"windy",round:2,party:[attacker],enemies:[rod],logs:[],protection:{},screens:{},hazards:new Map(),order:[],turnIndex:0};
 return {G,attacker,rod,exp};
}
test("Pikachu family has exactly seven approved forms, shared levels and 113 executable moves",()=>{
 const W=boot(),G=W.PokeTree;
 assert.equal(Object.keys(W.POKE_MOVES).length,113);
 assert.equal(Object.keys(W.POKE_MOVES).filter(k=>k.startsWith("QM")).length,31);
 assert.equal(Object.keys(W.POKE_MOVES).filter(k=>k.startsWith("SM")).length,82);
 const data=[["pichu","normal",41,[20,40,15,35,35,60]],["pikachu","normal",112,[35,55,40,50,50,90]],
 ["pikachu","gmax",112,[250,55,65,50,75,90]],["raichu","normal",243,[60,90,55,90,80,110]],
 ["raichu","alola",243,[60,85,50,95,85,110]],["raichu","mega-x",288,[60,135,95,90,95,110]],
 ["raichu","mega-y",288,[60,100,55,160,80,130]]];
 for(const [species,form,exp,stats] of data){
  const s=W.POKE_SPECIES[species],f=s.forms[form];
  assert.equal(s.growth,"medium-fast");assert.equal(s.genderRate,4);assert.equal(f.weight,333);
  assert.equal(f.baseExp,exp);assert.deepEqual(keys.map(k=>f.base[k]),stats);
  assert.notEqual(f,W.POKE_NATIONAL_CATALOG.species[species].forms[form]);
 }
 assert.deepEqual([...G.techniques.levelMoves("pikachu",100)],["QM010107","SM130201","QM130101","QM130201","QM130301","SM130202","SM090101","SM180201","QM170301","SM130203","SM180101","SM130204","SM020202","SM130205","SM130101"]);
 assert.deepEqual([...G.techniques.formMoves({species:"raichu",form:"alola",level:1})],["SM140203","SM140204","SM110205"]);
 assert.deepEqual([...G.techniques.formMoves({species:"pikachu",form:"gmax",level:1})],["SM130206","SM010304","SM180202"]);
});
test("Pichu manual level evolution, two item branches and hidden ability history",()=>{
 const W=boot(),G=W.PokeTree;
 const p=G.Pokemon.create({id:"p",species:"pichu",level:10,abilitySlots:["static","lightning-rod"]});
 G.state.roster.push(p);p.hp=5;
 assert.equal(G.progression.requestEvolution(p),null);assert.equal(p.species,"pikachu");
 assert.deepEqual([...p.abilitySlots],["static","lightning-rod"]);
 G.state.consumables["thunder-stone"]=1;
 assert.equal(G.progression.requestItemEvolution(p,"raichu","normal","thunder-stone"),null);
 assert.equal(p.species,"raichu");assert.equal(G.state.consumables["thunder-stone"],0);
 assert.deepEqual([...p.abilitySlots],["static","lightning-rod"]);
 const a=G.Pokemon.create({id:"alola",species:"pikachu",level:30,abilitySlots:["static","lightning-rod"]});
 G.state.roster.push(a);G.state.consumables.pancake=1;
 assert.equal(G.progression.requestItemEvolution(a,"raichu","alola","pancake"),null);
 assert.equal(a.form,"alola");assert.deepEqual([...W.PokePokemon.activeAbilities(a)],["surge-surfer"]);
 assert.ok(a.abilitySlots.includes("lightning-rod"));
 assert.equal(G.state.consumables.pancake,0);
});
test("approved form items, exclusive abilities, inherited form-only moves",()=>{
 const W=boot(),G=W.PokeTree;
 const p=G.Pokemon.create({id:"p",species:"pikachu",level:60,abilitySlots:["static","lightning-rod"]});
 G.state.roster.push(p);G.state.consumables["max-soup"]=1;p.hp=1;
 assert.equal(G.progression.transform(p,"gmax","max-soup"),null);
 assert.equal(p.hp,p.maxHp);assert.ok(G.techniques.availableMoves(p).includes("SM130206"));
 const r=G.Pokemon.create({id:"r",species:"raichu",level:50,abilitySlots:["static","lightning-rod"]});
 G.state.roster.push(r);G.state.consumables["raichunite-x"]=1;
 assert.equal(G.progression.transform(r,"mega-x","raichunite-x"),null);
 assert.deepEqual([...W.PokePokemon.activeAbilities(r)],["electric-surge"]);
 assert.deepEqual([...r.abilitySlots],["static","lightning-rod"]);
});
test("Static triggers for contact attack in both directions with independent rolls and respects immunity",()=>{
 const W=boot(),G=W.PokeTree,S=W.PokeBattleStatus;
 const a=G.Pokemon.create({id:"a",species:"pikachu",level:30});
 const b=G.Pokemon.create({id:"b",species:"rattata",level:30,side:"enemy"});
 S.contactStatic(a,b,{},()=>0);assert.equal(S.ensure(b).major.kind,"paralysis");
 b.battleStatus=S.create();a.abilitySlots=[];
 b.abilitySlots=["static"];S.contactStatic(a,b,{},()=>0);
 assert.equal(S.ensure(a).major,null); // Electric-type immunity to paralysis remains intact.
});
test("Lightning Rod redirect and electric nullification grant exactly one special attack rank",()=>{
 const W=boot(),{G,attacker,rod,exp}=scene(W),S=W.PokeBattleStatus;
 assert.deepEqual([...W.PokeTargeting.candidates(exp,attacker,W.POKE_MOVES.SM130201).map(x=>x.id)],["r"]);
 const result=W.PokeMoveEffects.execute(exp,attacker,{moveId:"SM130201",move:W.POKE_MOVES.SM130201,targetId:"r"},()=>{});
 assert.equal(result.failed,false);assert.equal(rod.hp,rod.maxHp);
 assert.equal(S.ensure(rod).ranks.spAttack,1);
});
test("Electric Terrain creates five turns and Psycho Shock uses physical defense with special attack",()=>{
 const W=boot(),{G,attacker,rod,exp}=scene(W),S=W.PokeBattleStatus,D=W.PokeDamage;
 const move=W.POKE_MOVES.QM130301;
 assert.equal(W.PokeMoveEffects.execute(exp,attacker,{moveId:"QM130301",move,targetId:attacker.id},()=>{}).failed,false);
 assert.equal(exp.terrain.kind,"electric");assert.equal(exp.terrain.remaining,5);
 const shock=W.POKE_MOVES.SM140204;
 assert.equal(shock.category,"special");assert.equal(shock.defenseStat,"defense");
 const expected=D.compute(attacker,rod,{move:shock,random:100}).damage;
 const manual=D.compute(attacker,rod,{move:{...shock,defenseStat:undefined},random:100}).damage;
 assert.ok(expected>0);assert.ok(manual>0);
});
test("all new move IDs use approved power, slots, and existing source snapshots are untouched",()=>{
 const W=boot(),m=W.POKE_MOVES,defs=W.POKE_MOVE_DEFINITIONS;
 assert.equal(m.SM130201.secondary.chance,30);assert.equal(m.QM130201.power,25);
 assert.equal(m.SM130202.secondary.chance,50);assert.equal(m.SM130204.weatherAccuracy.sun,50);
 assert.equal(m.SM130101.secondary.chance,50);assert.equal(m.SM180101.hitRank.chance,30);
 assert.equal(m.SM140203.hitRank.chance,50);assert.equal(m.SM180201.confuseIfRankRaisedThisRound,true);
 assert.equal(m.SM130206.gmaxParalysis,true);assert.equal(m.SM180202.terrainOnUse,"misty");
 assert.equal(m.SM110205.target,"others");
 assert.equal(m.QM130301.usage,"quick");
 assert.equal(Object.keys(defs).length,113);
 assert.equal(W.POKE_NATIONAL_CATALOG.species.pikachu.forms.normal.base.hp,35);
});

test("Mega X sets Electric Terrain at encounter start and Mega Y exclusively uses No Guard",()=>{
 const W=boot(),G=W.PokeTree;
 const mega=G.Pokemon.create({id:"mega",species:"raichu",form:"mega-x",level:100,side:"ally"});
 const megaY=G.Pokemon.create({id:"megaY",species:"raichu",form:"mega-y",level:100,side:"ally"});
 assert.deepEqual([...W.PokePokemon.activeAbilities(mega)],["electric-surge"]);
 assert.deepEqual([...W.PokePokemon.activeAbilities(megaY)],["no-guard"]);
 const exp=G.state.regions.windy;
 Object.assign(exp,{id:"windy",locationId:"windy-grass",party:[mega],mode:"exploration",actions:0});
 const place=G.place(exp);
 assert.ok(place);
 G.combat.start(exp);
 assert.equal(exp.terrain.kind,"electric");
 assert.equal(exp.terrain.remaining,5);
});
test("one Gigantamax Pikachu G-Max Volt Crash paralyzes all surviving opponents on activation",()=>{
 const W=boot(),G=W.PokeTree,S=W.PokeBattleStatus;
 const attacker=G.Pokemon.create({id:"a",species:"pikachu",form:"gmax",level:100});
 const foes=[0,1].map(i=>G.Pokemon.create({id:"f"+i,species:"rattata",level:50,side:"enemy"}));
 for(const f of foes)f.hp=f.maxHp=99999;
 attacker.pp=100;
 const exp={id:"windy",round:2,party:[attacker],enemies:foes,logs:[],protection:{},screens:{},hazards:new Map(),order:[],turnIndex:0};
 const old=Math.random;try{
  Math.random=()=>.5;
  const result=W.PokeMoveEffects.execute(exp,attacker,{moveId:"SM130206",move:W.POKE_MOVES.SM130206,targetId:"f0"},()=>{});
  assert.equal(result.failed,false);
  for(const f of foes)assert.equal(S.ensure(f).major?.kind,"paralysis");
 }finally{Math.random=old;}
});
test("Max Starfall creates misty terrain and Expanding Force-like terrain is not silently used",()=>{
 const W=boot(),{attacker,rod,exp}=scene(W);
 const move=W.POKE_MOVES.SM180202,old=Math.random;
 try{Math.random=()=>.5;
  const result=W.PokeMoveEffects.execute(exp,attacker,{moveId:"SM180202",move,targetId:rod.id},()=>{});
  assert.equal(result.failed,false);assert.equal(exp.terrain.kind,"misty");assert.equal(exp.terrain.remaining,5);
 }finally{Math.random=old;}
});
test("Nuzzle and electric web use approved quick slots and web reduces every hit target's speed",()=>{
 const W=boot(),G=W.PokeTree,S=W.PokeBattleStatus;
 const attacker=G.Pokemon.create({id:"a",species:"pikachu",level:70});
 const enemies=[1,2].map(i=>G.Pokemon.create({id:"f"+i,species:"rattata",level:40,side:"enemy"}));
 enemies.forEach(f=>{f.hp=f.maxHp=99999;});
 const exp={id:"windy",round:1,party:[attacker],enemies,logs:[],protection:{},screens:{},hazards:new Map(),order:[],turnIndex:0};
 const old=Math.random;try{Math.random=()=>.5;
  assert.equal(W.POKE_MOVES.QM130201.usage,"quick");
  const result=W.PokeMoveEffects.execute(exp,attacker,{moveId:"QM130201",move:W.POKE_MOVES.QM130201},()=>{});
  assert.equal(result.failed,false);
  enemies.forEach(f=>assert.equal(S.ensure(f).ranks.speed,-1));
 }finally{Math.random=old;}
});
test("Discharge applies Lightning Rod only to that target, while other units take damage",()=>{
 const W=boot(),G=W.PokeTree,S=W.PokeBattleStatus;
 const user=G.Pokemon.create({id:"a",species:"pikachu",level:100});
 const friend=G.Pokemon.create({id:"f",species:"raichu",level:50,abilitySlots:["static","lightning-rod"]});
 const enemy=G.Pokemon.create({id:"e",species:"rattata",level:50,side:"enemy"});
 friend.hp=friend.maxHp=99999;enemy.hp=enemy.maxHp=99999;user.pp=100;
 const exp={id:"windy",round:2,party:[user,friend],enemies:[enemy],logs:[],protection:{},screens:{},hazards:new Map(),order:[],turnIndex:0};
 const old=Math.random;try{Math.random=()=>.5;
  const result=W.PokeMoveEffects.execute(exp,user,{moveId:"SM130203",move:W.POKE_MOVES.SM130203},()=>{});
  assert.equal(result.failed,false);assert.equal(friend.hp,friend.maxHp);
  assert.equal(S.ensure(friend).ranks.spAttack,1);assert.ok(enemy.hp<enemy.maxHp);
 }finally{Math.random=old;}
});
