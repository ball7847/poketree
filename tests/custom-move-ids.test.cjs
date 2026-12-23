const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
function boot(fixture=true){
  const ctx={window:{},performance:{now:()=>0},Date,console,Set,Map,Math};
  const cx=vm.createContext(ctx);
  for(const p of ["data/national-catalog.js","data/species.js","data/provenance.js","data/natures.js","data/type-chart.js","data.js","engine/move-tags.js","data/moves.js","data/imported-techniques.js","data/techniques.js","data/tools.js","engine/experience.js","engine/pokemon.js","engine/damage.js","engine/battle-status.js","engine/core.js","engine/techniques.js","engine/regions.js","engine/tools.js","engine/save.js","engine/battle-experience.js","engine/targeting.js","engine/move-effects.js","engine/combat.js","engine/exploration.js"]){
    {vm.runInContext(fs.readFileSync(path.join(__dirname,"../game",p),"utf8"),cx,{filename:p});if(p==="engine/core.js")require("./fixtures/legacy-party.cjs")(cx.window.PokeTree);}
    if(fixture&&p==="data/moves.js")require("./fixtures/retired-moves.cjs")(cx);
    if(fixture&&p==="data/techniques.js")require("./fixtures/approved-learnsets.cjs")(cx);
  }
  return {G:ctx.window.PokeTree,W:ctx.window};
}
test("historical test fixtures compile with their sample stats/tags",()=>{
 const {W}=boot();
 assert.equal(Object.keys(W.POKE_MOVES).length,10);
 assert.equal(W.POKE_MOVES["giga-drain"],undefined);
 assert.equal(W.POKE_MOVES["bullet-seed"],undefined);
 assert.equal(W.POKE_MOVES["quick-attack"],undefined);
 const expected=[
 ["SM010101","몸통박치기","physical",40,100,0,["접촉","단일-적1체"]],
 ["SM010102","막치기","physical",40,100,0,["접촉","단일-적1체"]],
 ["SM010103","할퀴기","physical",40,100,0,["접촉","베기","단일-적1체"]],
 ["QM010104","전광석화","physical",40,100,1,["접촉","선공기","단일-적1체"]],
 ["SM010201","에코보이스","special",30,100,0,["비접촉","소리","연속","단일-적1체"]],
 ["SM010105","더블어택","physical",35,90,0,["접촉","연속","단일-적1체"]],
 ["SM010106","풀베기","physical",50,95,0,["접촉","베기","급소","단일-적1체"]]
 ];
 for(const [id,name,category,power,accuracy,priority,tags] of expected){
   const m=W.POKE_MOVES[id];assert.ok(m,id);assert.equal(m.name,name);
   assert.equal(m.type,"normal");assert.equal(m.category,category);assert.equal(m.power,power);
   assert.equal(m.accuracy,accuracy);assert.equal(m.priority,priority);assert.deepEqual([...m.tags],tags);
 }
 assert.equal(W.POKE_MOVES.SM010201.fixedHits,2);
 assert.equal(W.POKE_MOVES.SM010105.fixedHits,2);
 assert.deepEqual([...W.POKE_MOVES.SM010106.criticalAgainstTypes],["grass"]);
});
test("original aliases are reference only; only approved fixture levels grant game IDs",()=>{
 const {G,W}=boot(),T=G.techniques;
 for(const [old,id] of Object.entries(W.POKE_MOVE_CUSTOM_MAP)){assert.ok(T.imported.moves[old]);assert.ok(T.executable(id));}
 const bulba=G.Pokemon.create({id:"new",species:"bulbasaur",level:50});
 assert.ok(bulba.learnedMoves.includes("SM120101"));assert.ok(!bulba.learnedMoves.includes("vine-whip"));
 assert.ok(!bulba.learnedMoves.includes("SM010106"));assert.match(T.learn(bulba,"SM010106"),/자동 습득/);
});
test("fixed two-hit attacks never use random hit distribution",()=>{
 const {W}=boot();
 assert.equal(W.PokeMoveEffects.hitCount(W.POKE_MOVES.SM010201),2);
 assert.equal(W.PokeMoveEffects.hitCount(W.POKE_MOVES.SM010105),2);
});
test("Cut guaranteed crit applies only against grass-type targets",()=>{
 const {G,W}=boot(),attacker=G.Pokemon.create({id:"a",species:"eevee",level:20}),grass=G.Pokemon.create({id:"g",species:"bulbasaur",level:20}),other=G.Pokemon.create({id:"o",species:"charmander",level:20});
 const roll=()=>.99;
 assert.equal(W.PokeDamage.roll(attacker,grass,{move:W.POKE_MOVES.SM010106,rng:roll}).critical,true);
 assert.equal(W.PokeDamage.roll(attacker,other,{move:W.POKE_MOVES.SM010106,rng:roll}).critical,false);
});
test("combat loadout changes immediately but current round keeps its original skill choices",()=>{
 const {G,W}=boot(),u=G.state.roster[0],T=G.techniques;
 assert.equal(G.exploration.start("windy",[u.id]),null);
 const exp=G.state.regions.windy;G.combat.start(exp);u.pp=100;
 const original=[...exp.roundMoves.get(u)];
 assert.equal(T.equip(u,null,0),null);
 assert.deepEqual([...exp.roundMoves.get(u)],original);
 assert.equal(T.canEdit(u),null);
 assert.equal(T.canEditTools(u)===null,false);
});

test("removed original move effects remain in learnsets but cannot be equipped or reloaded",()=>{
 const {G,W}=boot(),T=G.techniques,unit=G.state.roster[0];
 assert.ok(T.imported.moves["giga-drain"]&&T.imported.moves["bullet-seed"]);
 assert.equal(T.executable("giga-drain"),false);
 assert.match(T.learn(unit,"giga-drain"),/구현되지 않은/);
 assert.match(T.equip(unit,"giga-drain",0),/구현되지 않은/);
 const saved=JSON.parse(JSON.stringify(G.saveGame.snapshot()));
 saved.roster[0].learnedMoves.push("giga-drain","bullet-seed");
 saved.roster[0].moves=["giga-drain","QM010104"];
 assert.equal(G.saveGame.restore(saved),true);
 const after=G.state.roster[0];
 assert.ok(after.learnedMoves.includes("giga-drain")&&after.learnedMoves.includes("bullet-seed"));
 assert.deepEqual([...after.moves],[]);
 assert.equal(after.level,unit.level);
});
test("fixture starter moves use valid registered test IDs",()=>{
 const {G,W}=boot();
 assert.equal(Object.keys(W.POKE_MOVES).length,10);
 for(const u of G.state.roster)for(const id of u.moves)if(id!==null)assert.ok(Object.hasOwn(W.POKE_MOVES,id));
});

test("starter loadouts match approved fixture level requirements",()=>{
 const {G,W}=boot();
 for(const u of G.state.roster){
   const eligible=G.techniques.levelMoves(u.species,u.level,u.form);
   for(const m of u.moves)if(m!==null)assert.ok(eligible.includes(m),u.species+" incorrectly equipped "+m);
 }
 assert.deepEqual([...G.state.roster[1].moves],[null,"SM010101"]);
 assert.deepEqual([...G.state.roster[2].moves],[null,"SM010101"]);
});
test("original TM compatibility remains visible but cannot grant a mapped game ID",()=>{
 const {G}=boot(),T=G.techniques;
 const unit=G.Pokemon.create({id:"tm-test",species:"rattata",level:5,side:"ally"});
 assert.ok(T.tmCompatibility(unit.species,unit.form).includes("cut"));
 G.state.technicalMachines.push("cut");assert.match(T.useTM(unit,"cut"),/삭제/);
 assert.ok(!unit.learnedMoves.includes("cut")&&!unit.learnedMoves.includes("SM010106"));
 assert.match(T.equip(unit,"SM010106",1),/습득하지 않은/);
});
test("invisible tab elapsed time never disappears; pending actions catch up in batches",()=>{
 const {G}=boot();
 const loc=G.db.regions.windy.locations.road;
 loc.actions=[{type:"walk",weight:100}];
 assert.equal(G.exploration.start("windy",["partner1"]),null);
 const exp=G.state.regions.windy;
 const start=G.state.lastTime;
 G.exploration.frame(start+3_000*250);
 assert.equal(exp.actions,100);
 assert.ok(exp.remainingMs<0);
 G.exploration.frame(start+3_000*250);
 G.exploration.frame(start+3_000*250);
 assert.equal(exp.actions,250);
 assert.equal(exp.remainingMs,3_000);
});

test("evolution keeps learned history and learns eligible new form levels without custom interval",()=>{
 const {G}=boot(),T=G.techniques;
 const p=G.Pokemon.create({id:"evolve-test",species:"bulbasaur",level:16});
 T.initialize(p);
 const before=[...p.learnedMoves];
 assert.equal(T.evolve(p,"ivysaur"),null);
 for(const id of before)assert.ok(p.learnedMoves.includes(id));
 for(const id of T.levelMoves("ivysaur",16))assert.ok(p.learnedMoves.includes(id));
});

test("all approved damaging moves execute with correct PP cost",()=>{
 const {G,W}=boot(),M=W.PokeMoveEffects,approved=Object.keys(W.POKE_MOVES).filter(id=>W.POKE_MOVES[id].category!=="status");
 const old=Math.random;
 try{
   Math.random=()=>0.01; // deterministic hit and damage rolls
   for(const id of approved){
     const user=G.Pokemon.create({id:"actor-"+id,species:"eevee",level:50,side:"ally"});
     const foe=G.Pokemon.create({id:"target-"+id,species:"snorlax",level:50,side:"enemy"});
     const exp={id:"test",party:[user],enemies:[foe],logs:[],terrain:null,weather:null};
     user.pp=100;const previous=foe.hp;
     const outcome=M.execute(exp,user,{moveId:id,move:W.POKE_MOVES[id],targetId:foe.id},()=>{});
     assert.equal(outcome.failed,false,id);
     assert.equal(user.pp,id.startsWith("QM")?100:0,id);
     assert.ok(foe.hp<previous,id+" must inflict damage");
     const hits=exp.logs.filter(v=>v.message.includes(" → ")).length;
     assert.equal(hits,W.POKE_MOVES[id].fixedHits||1,id+" hit count");
   }
 }finally{Math.random=old;}
});
test("mid-battle equipment switches become effective at the next round only",()=>{
 const {G}=boot(),T=G.techniques,u=G.state.roster[0];
 assert.equal(T.learn(u,"SM010101"),null);
 assert.equal(G.exploration.start("windy",[u.id]),null);
 const exp=G.state.regions.windy;G.combat.start(exp);
 for(const foe of exp.enemies){foe.maxHp=10000;foe.hp=10000;foe.attack=1;}
 assert.deepEqual([...exp.roundMoves.get(u)],["QM010104"]);
 assert.equal(T.equip(u,"SM010101",1),null);
 assert.deepEqual([...exp.roundMoves.get(u)],["QM010104"]);
 let n=0;
 while(exp.round===1&&n++<20)G.combat.step(exp);
 assert.equal(exp.round,2);
 assert.deepEqual([...exp.roundMoves.get(u)],["QM010104","SM010101"]);
});

test("three new moves have the exact approved data and aliases",()=>{
 const {W}=boot(),m=W.POKE_MOVES;
 assert.deepEqual(Object.keys(m).sort(),["SM010101","SM010102","SM010103","QM010104","SM010105","SM010106","SM010201","QM010301","SM120101","QM120301"].sort());
 for(const [id,type,category,power,accuracy,target,tags,key] of [
 ["QM010301","normal","status",null,100,"enemies",["랭크다운","광역-상대"],"growl"],
 ["SM120101","grass","physical",45,100,"enemy",["접촉","단일-적1체"],"vine-whip"],
 ["QM120301","grass","status",null,null,"self",["랭크업","자신"],"growth"]]){
 const x=m[id];assert.equal(x.type,type);assert.equal(x.category,category);assert.equal(x.power,power);assert.equal(x.accuracy,accuracy);assert.equal(x.target,target);assert.deepEqual([...x.tags],tags);assert.equal(W.POKE_MOVE_CUSTOM_MAP[key],id);
 }
});
test("Growl lowers all living opponents only, no HP damage, no PP payment and capped ranks",()=>{
 const {G,W}=boot(),S=W.PokeBattleStatus,M=W.PokeMoveEffects;
 const make=(id,side)=>G.Pokemon.create({id,species:"bulbasaur",level:10,side});
 const user=make("u","ally"),ally=make("a","ally"),e1=make("e1","enemy"),e2=make("e2","enemy"),dead=make("dead","enemy");
 dead.hp=0;S.rank(e2,"attack",-6);const exp={id:"test",party:[user,ally],enemies:[e1,e2,dead],logs:[]};
 const hp=e1.hp,old=Math.random;user.pp=100;
 try{Math.random=()=>0;assert.equal(M.execute(exp,user,{move:W.POKE_MOVES.QM010301,targetId:null},()=>{}).failed,false);}finally{Math.random=old;}
 assert.equal(user.pp,100);assert.equal(e1.hp,hp);
 assert.equal(S.ensure(e1).ranks.attack,-1);assert.equal(S.ensure(e2).ranks.attack,-6);
 for(const u of [user,ally,dead])assert.equal(S.ensure(u).ranks.attack,0);
});
test("Growth boosts both offensive ranks on self only, doubles in sun and respects cap",()=>{
 const {G,W}=boot(),S=W.PokeBattleStatus,M=W.PokeMoveEffects;
 const user=G.Pokemon.create({id:"u",species:"bulbasaur",level:10,side:"ally"});
 const foe=G.Pokemon.create({id:"e",species:"bulbasaur",level:10,side:"enemy"});
 const exp={id:"test",party:[user],enemies:[foe],logs:[],weather:null};
 for(const [weather,expected] of [[null,1],[{kind:"sun",remaining:3},3],[{kind:"rain",remaining:3},4],[{kind:"sun",remaining:3},6],[{kind:"sun",remaining:3},6]]){
 exp.weather=weather;user.pp=100;
 assert.equal(M.execute(exp,user,{move:W.POKE_MOVES.QM120301,targetId:user.id},()=>{}).failed,false);
 assert.equal(user.pp,100);assert.equal(S.ensure(user).ranks.attack,expected);assert.equal(S.ensure(user).ranks.spAttack,expected);
 }
 assert.equal(S.ensure(foe).ranks.attack,0);assert.equal(S.ensure(foe).ranks.spAttack,0);
});
test("full original level/TM reference remains intact and separate from approved game tables",()=>{
 const {G}=boot(),T=G.techniques,original=T.imported.forms[1];
 assert.equal(original.machine.length,34);assert.deepEqual([...T.tmCompatibility("bulbasaur")],[...original.machine]);
 for(const [id,level] of [["seed-bomb",18],["take-down",21],["solar-beam",36]]){
   assert.ok(original.machine.includes(id));assert.ok(original.level.some(([m,l])=>m===id&&l===level));
   assert.ok(!T.levelMoves("bulbasaur",level).includes(id));
 }
 for(const [id,level] of [["QM010301",1],["SM120101",3],["QM120301",6]]){
   assert.ok(T.levelMoves("bulbasaur",level).includes(id));if(level>1)assert.ok(!T.levelMoves("bulbasaur",level-1).includes(id));
 }
 for(const [species,s] of Object.entries(G.db.species))for(const [form,f] of Object.entries(s.forms))assert.deepEqual([...T.tmCompatibility(species,form)],[...(T.imported.forms[f.sourcePokemonId]?.machine||[])]);
});
test("tag compiler drives target, priority, hits, critical and rank without duplicated effect fields",()=>{
 const {W}=boot(),T=W.PokeMoveTags,R=W.POKE_MOVE_DEFINITIONS,M=W.POKE_MOVES;
 for(const [id,raw] of Object.entries(R)){
  assert.ok(!Object.hasOwn(raw,"target")&&!Object.hasOwn(raw,"effect"));
  assert.ok(Object.isFrozen(M[id])&&Object.isFrozen(M[id].tags));
  for(const tag of raw.tags)assert.equal(T.has(M[id],tag),true);
 }
 assert.equal(T.has(M.SM010101,"접촉"),true);assert.equal(T.has(M.SM010201,"비접촉"),true);
 assert.equal(T.has(M.SM010103,"베기"),true);assert.equal(T.has(M.SM010201,"소리"),true);
 assert.equal(T.compile({...R.QM010301,tags:["랭크다운","단일-적1체"]}).target,"enemy");
 const {priority,...normal}=R.QM010104;assert.equal(T.compile({...normal,tags:["접촉","단일-적1체"]}).priority,0);
});
test("tag compiler rejects conflicts, unknown/duplicate tags, missing details, and redundant overrides",()=>{
 const {W}=boot(),T=W.PokeMoveTags,R=W.POKE_MOVE_DEFINITIONS;
 for(const raw of [
 {...R.SM010101,tags:["접촉","비접촉"]},{...R.SM010101,tags:["접촉","접촉"]},
 {...R.SM010101,tags:["unknown"]},{...R.QM010301,tags:["랭크다운","자신","광역-상대"]},
 {...R.SM010101,tags:["연속"]},{...R.SM010101,tags:["급소"]},
 {...R.SM010101,tags:["선공기"]},{...R.QM010301,rank:undefined},
 {...R.SM010101,target:"self"},{...R.QM120301,conditions:{sun:{rank:{speed:2}}}}
 ])assert.throws(()=>T.compile(raw),/기술 태그 오류/);
});

test("all seven target tags select correct living sides, including enemy users",()=>{
 const {G,W}=boot(),T=W.PokeMoveTags,Q=W.PokeTargeting;
 const make=(id,side)=>G.Pokemon.create({id,species:"eevee",level:10,side});
 const a=make("a","ally"),b=make("b","ally"),c=make("c","ally"),x=make("x","enemy"),y=make("y","enemy"),z=make("z","enemy");
 z.hp=0;c.hp=0;const exp={party:[a,b,c],enemies:[x,y,z]};
 const expected={"광역-전체":["b","x","y"],"광역-아군":["a","b"],"광역-상대":["x","y"],"단일-아군1체":["b"],"단일-적1체":["x","y"],"단일-적2체":["x","y"],"자신":["a"]};
 const reverse={"광역-전체":["a","b","y"],"광역-아군":["x","y"],"광역-상대":["a","b"],"단일-아군1체":["y"],"단일-적1체":["a","b"],"단일-적2체":["a","b"],"자신":["x"]};
 for(const tag of Object.keys(expected)){
 const move=T.compile({...W.POKE_MOVE_DEFINITIONS.SM010101,tags:["접촉",tag]});
 assert.deepEqual([...Q.candidates(exp,a,move)].map(u=>u.id).sort(),expected[tag].sort());
 assert.deepEqual([...Q.candidates(exp,x,move)].map(u=>u.id).sort(),reverse[tag].sort());
 }
 b.hp=0;const move=T.compile({...W.POKE_MOVE_DEFINITIONS.SM010101,tags:["단일-아군1체"]});assert.equal(Q.selectTarget(exp,a,{move}),null);
});
test("two-enemy target draws distinct weighted TP, lone enemy receives one strike only",()=>{
 const {G,W}=boot(),Q=W.PokeTargeting,M=W.PokeMoveEffects;
 const make=(id,species,side)=>G.Pokemon.create({id,species,level:30,side});
 const a=make("a","bulbasaur","ally"),x=make("x","geodude","enemy"),y=make("y","squirtle","enemy"),z=make("z","charmander","enemy");
 const exp={id:"test",party:[a],enemies:[x,y,z],logs:[]};
 const move=W.PokeMoveTags.compile({...W.POKE_MOVE_DEFINITIONS.SM120101,tags:["접촉","단일-적2체"]});
 let plan=Q.selectTarget(exp,a,{move},()=>0);assert.deepEqual([...plan.targetIds],["x","y"]);
 const old=Math.random;
 try{Math.random=()=>0;a.pp=100;M.execute(exp,a,plan,()=>{});assert.equal(a.pp,0);assert.equal(exp.logs.filter(l=>l.message.includes(" → ")).length,2);
 x.hp=0;y.hp=0;exp.logs=[];a.pp=100;plan=Q.selectTarget(exp,a,{move});assert.deepEqual([...plan.targetIds],["z"]);
 M.execute(exp,a,plan,()=>{});assert.equal(exp.logs.filter(l=>l.message.includes(" → ")).length,1);assert.equal(a.pp,0);
 }finally{Math.random=old;}
});
test("all-other spread damages allies and enemies, awards enemy faint only, excludes user",()=>{
 const {G,W}=boot(),M=W.PokeMoveEffects,Q=W.PokeTargeting;
 const make=(id,side)=>G.Pokemon.create({id,species:"eevee",level:30,side});
 const a=make("a","ally"),b=make("b","ally"),x=make("x","enemy");b.hp=1;x.hp=1;
 const exp={id:"test",party:[a,b],enemies:[x],logs:[]},hp=a.hp,faints=[];
 const move=W.PokeMoveTags.compile({...W.POKE_MOVE_DEFINITIONS.SM010101,tags:["광역-전체"]});
 const old=Math.random;try{Math.random=()=>0;a.pp=100;M.execute(exp,a,Q.selectTarget(exp,a,{move}),(u,award)=>faints.push([u.id,award]));}finally{Math.random=old;}
 assert.equal(a.hp,hp);assert.equal(b.hp,0);assert.equal(x.hp,0);assert.deepEqual(faints,[["b",false],["x",true]]);assert.equal(a.pp,0);
});
test("fixed and random multi-hit tags and exact probability boundaries",()=>{
 const {W}=boot(),T=W.PokeMoveTags,M=W.PokeMoveEffects;
 const raw={...W.POKE_MOVE_DEFINITIONS.SM010101,tags:["연속","단일-적1체"]};
 const fixed=T.compile({...raw,hits:{mode:"fixed",count:3}}),random=T.compile({...raw,hits:{mode:"random",min:2,max:5}});
 assert.equal(M.hitCount(fixed,()=>.99),3);
 for(const [r,n] of [[0,2],[.349,2],[.35,3],[.699,3],[.70,4],[.849,4],[.85,5],[.999,5]])assert.equal(M.hitCount(random,()=>r),n);
});
test("critical tag modes, probability boundaries, and move-only bonus",()=>{
 const {G,W}=boot(),D=W.PokeDamage,T=W.PokeMoveTags;
 const a=G.Pokemon.create({id:"a",species:"eevee",level:30}),b=G.Pokemon.create({id:"b",species:"eevee",level:30});
 const raw={...W.POKE_MOVE_DEFINITIONS.SM010101,tags:["급소","단일-적1체"]};
 const always=T.compile({...raw,critical:{mode:"always"}}),bonus=T.compile({...raw,critical:{mode:"rank",bonus:1}});
 assert.equal(D.roll(a,b,{move:always,rng:()=>.99}).critical,true);
 assert.equal(D.roll(a,b,{move:bonus,rng:()=>.124}).critical,true);
 assert.equal(D.roll(a,b,{move:bonus,rng:()=>.125}).critical,false);
 assert.equal(D.roll(a,b,{move:W.POKE_MOVES.SM010101,rng:()=>.1}).critical,false);
 assert.equal(D.roll(a,b,{rng:()=>.1}).critical,false);
 assert.deepEqual([0,1,2,3,4].map(D.criticalChance),[.05,.125,.5,1,1]);
});
test("expanded tags reject missing or multiple target tags and malformed hit/critical details",()=>{
 const {W}=boot(),T=W.PokeMoveTags,r=W.POKE_MOVE_DEFINITIONS.SM010101;
 for(const bad of [{...r,tags:["접촉"]},{...r,tags:["자신","단일-적1체"]},{...r,tags:["연속","단일-적1체"],hits:{mode:"random",min:1,max:5}},{...r,tags:["급소","단일-적1체"],critical:{mode:"rank",bonus:2}}])assert.throws(()=>T.compile(bad),/기술 태그 오류/);
});

test("quick/strong slots and first-round precedence with isolated fixtures",()=>{
 const {G,W}=boot(),T=G.techniques,u=G.state.roster[0];
 assert.equal(T.learn(u,"SM010101"),null);
 assert.equal(T.equip(u,"SM010101",1),null);
 assert.match(T.equip(u,"SM010101",0),/슬롯 구분/);
 const raw=JSON.parse(JSON.stringify(G.saveGame.snapshot()));
 assert.equal(G.saveGame.restore(raw),true);
 const a=G.state.roster[0];assert.deepEqual([...a.moves],["QM010104","SM010101"]);
 assert.ok(a.learnedMoves.includes("QM010104")&&a.learnedMoves.includes("SM010101"));
 G.exploration.start("windy",[a.id]);const exp=G.state.regions.windy;a.pp=150;
 G.combat.start(exp);
 assert.equal(exp.plans.get(a).moveId,"QM010104");
 for(const e of exp.enemies){e.hp=e.maxHp=100000;e.attack=1;e.spAttack=1;}
 const old=Math.random;try{Math.random=()=>.5;G.combat.step(exp);assert.equal(a.pp,150);
 let n=0;while(exp.round===1&&n++<20)G.combat.step(exp);
 assert.equal(exp.plans.get(a).moveId,"SM010101");
 let guard=0;
 while(exp.mode==="combat"&&exp.round===2&&a.pp===150&&guard++<20)G.combat.step(exp);
 assert.equal(a.pp,50);
 }finally{Math.random=old;}
});

test("only the approved family registry ships; aliases and starter loadouts stay empty",()=>{
 const {G,W}=boot(false);
 assert.equal(Object.keys(W.POKE_MOVE_DEFINITIONS).length,140);
 assert.equal(Object.keys(W.POKE_MOVES).length,140);
 assert.equal(Object.keys(W.POKE_MOVE_CUSTOM_MAP).length,0);
 assert.equal(G.techniques.imported.stats.moves,937);
 for(const u of G.state.roster){
  assert.equal(u.moves.length,0);
  if(u.species==="pidgey")assert.deepEqual([...u.learnedMoves],["QM010101","SM030203"]);
  else if(u.species==="caterpie")assert.deepEqual([...u.learnedMoves],["QM010101","SM070101"]);
  else if(u.species==="pikachu")assert.deepEqual([...u.learnedMoves],["QM010107","SM130201"]);
  else if(u.species==="eevee")assert.deepEqual([...u.learnedMoves],[...G.techniques.levelMoves("eevee",u.level)]);
  else assert.equal(u.learnedMoves.length,0);
 }
 assert.equal(G.techniques.executable("QM010104"),false);
 assert.equal(G.techniques.executable("SM010101"),true);
});
test("v1/v2 old snapshots cannot bypass the approved v4 one-time reset",()=>{
 for(const version of [1,2]){
  const {G}=boot(false),raw=JSON.parse(JSON.stringify(G.saveGame.snapshot()));
  raw.version=version;raw.roster[0].nickname="keep";
  const original=G.state.roster[0];
  assert.equal(G.saveGame.restore(raw),false);
  assert.equal(G.state.roster[0],original);
  assert.equal(G.saveGame.snapshot().version,4);
 }
});
test("empty equipped slots on both sides use basic attacks even with PP above 100",()=>{
 const {G}=boot(false);G.exploration.start("windy",["partner1"]);const e=G.state.regions.windy;
 // Force an encounter where no QM/SM candidates exist; this is an explicit
 // empty-slot fixture, not a claim that enemy loadouts are always empty.
 const equip=G.techniques.equipRandomEnemy;
 try{
  G.techniques.equipRandomEnemy=u=>{u.moves=[null,null];return u.moves;};
  G.combat.start(e);
 }finally{G.techniques.equipRandomEnemy=equip;}
 const a=e.party[0];a.pp=150;for(const b of e.enemies){b.hp=b.maxHp=10000;b.pp=150;}
 assert.ok([...e.plans.values()].every(x=>x===null));
 const first=e.order[0],before=first.pp,count=first.normalAttackCount;
 G.combat.step(e);assert.equal(first.normalAttackCount,count+1);assert.equal(first.pp,before+G.Pokemon.ppGain(first));
});
test("opening interruption is permanent for encounter; next round uses strong slot",()=>{
 const {G,W}=boot(),a=G.state.roster[0];G.techniques.learn(a,"SM010101");G.techniques.equip(a,"SM010101",1);
 G.exploration.start("windy",[a.id]);a.pp=150;const e=G.state.regions.windy;G.combat.start(e);
 for(const b of e.enemies){b.hp=b.maxHp=10000;b.attack=1;b.spAttack=1;}
 assert.equal(W.PokeBattleStatus.inflict(a,"sleep"),true);
 const old=Math.random;try{Math.random=()=>0;G.combat.step(e);assert.equal(a.pp,150);assert.equal(a.normalAttackCount,0);assert.ok(!e.logs.some(l=>l.message.includes("속공 사용")));
 let n=0;while(e.round===1&&e.turnIndex<e.order.length&&n++<20)G.combat.step(e);
 Math.random=()=>.1;G.combat.step(e);assert.equal(e.round,2);assert.equal(e.plans.get(a).moveId,"SM010101");assert.ok(!e.logs.some(l=>l.message.includes("속공 사용")));
 }finally{Math.random=old;}
});

test("pending PP gain promotes strong priority without replaying earlier actions",()=>{
 const {G,W}=boot(),[a,b]=G.state.roster;
 // Test-only synthetic priority on a strong move, not a live registration.
 W.POKE_MOVES=Object.freeze({...W.POKE_MOVES,SM010101:Object.freeze({...W.POKE_MOVES.SM010101,priority:1})});
 a.moves=[null,"SM010101"];b.moves=[];
 G.exploration.start("windy",[a.id,b.id]);const e=G.state.regions.windy;
 a.speed=1;b.speed=1000;G.combat.start(e);
 for(const foe of e.enemies){foe.hp=foe.maxHp=100000;foe.attack=1;foe.spAttack=1;}
 assert.equal(e.plans.get(a),null);
 assert.equal(e.order[0],b);
 a.pp=100;
 G.combat.step(e);
 assert.equal(e.order[0],a);assert.equal(e.turnIndex,1);
 assert.equal(a.pp,0);assert.equal(a.normalAttackCount,0);
 G.combat.step(e);
 assert.equal(e.order[0],a);assert.equal(e.turnIndex,2);assert.equal(a.pp,0);
 assert.equal(e.logs.filter(x=>x.message.includes("강공 사용")).length,1);
});
