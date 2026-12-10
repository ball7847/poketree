const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const memoryIndexedDB=require("./fixtures/memory-indexed-db.cjs");

const root=path.join(__dirname,"../game");
const scripts=[...fs.readFileSync(path.join(root,"index.html"),"utf8").matchAll(/src="\.\/((?:data|engine)[^"]*\.js)"/g)];
const plain=value=>JSON.parse(JSON.stringify(value));
function boot(raw,db=memoryIndexedDB()){
 const W={indexedDB:db,localStorage:{getItem:()=>raw&&JSON.stringify(raw)},addEventListener(){}};
 const math=Object.create(Math);math.random=()=>0;
 const ctx=vm.createContext({window:W,performance:{now:()=>0},Math:math,console});
 for(const [,file] of scripts){vm.runInContext(fs.readFileSync(path.join(root,file),"utf8"),ctx,{filename:file});if(file==="engine/core.js")require("./fixtures/legacy-party.cjs")(ctx.window.PokeTree);}
 return {G:W.PokeTree,W,db,roll:n=>{math.random=()=>n;}};
}

test("approved family data keeps reference stats and registers 85 executable techniques",()=>{
 const {G,W}=boot();
 const counts=Object.keys(W.POKE_MOVES);
 assert.equal(counts.filter(id=>id.startsWith("QM")).length,40);
 assert.equal(counts.filter(id=>id.startsWith("SM")).length,100);
 assert.equal(G.db.species.venusaur.forms.gmax.base.hp,160);
 assert.notEqual(W.POKE_NATIONAL_CATALOG.species.venusaur.forms.gmax.base.hp,160);
 for(const [species,level] of [["bulbasaur",1],["ivysaur",100],["venusaur",100]]){
   const u=G.Pokemon.create({id:species,species,level});
   assert.equal(u.learnedMoves.length,level===1?1:15);
   assert.equal(u.learnedMoves[0],"QM010101");
 }
 assert.ok(Object.values(G.db.regions).every(r=>Object.values(r.locations).every(l=>!l.species.includes("bulbasaur"))));
});

test("Bulbasaur early family learnset matches approved five-level ordering",()=>{
 const {G}=boot();
 const expected=[
  ["QM010101",1],["SM120101",5],["QM120301",10],["SM120102",15],["QM040301",20]
 ];
 for(const species of ["bulbasaur","ivysaur","venusaur"]){
   const row=G.techniques.approved[species].normal.level;
   assert.deepEqual(plain(row.slice(0,5)),expected);
   for(const level of [1,5,10,15,20]){
     const unit=G.Pokemon.create({id:species+level,species,level});
     assert.deepEqual(plain(unit.learnedMoves.slice(0,expected.filter(([,at])=>at<=level).length)),
      expected.filter(([,at])=>at<=level).map(([id])=>id));
   }
 }
 const mega=G.Pokemon.create({id:"mega",species:"venusaur",form:"mega",level:20});
 const gmax=G.Pokemon.create({id:"gmax",species:"venusaur",form:"gmax",level:20});
 for(const u of [mega,gmax])assert.ok(expected.every(([id])=>u.learnedMoves.includes(id)));
 assert.ok(G.techniques.formMoves(gmax).includes("SM120203"));
});

test("manual evolution carries damage; mega and gmax protect slots, inventory and form-only moves",()=>{
 const {G,W}=boot(),F=G.progression;
 const u=G.Pokemon.create({id:"family",species:"bulbasaur",level:32,abilitySlots:["overgrow","chlorophyll"]});
 G.state.roster[0]=u;
 u.hp-=7;
 assert.equal(F.requestEvolution(u),null);
 assert.equal(u.species,"ivysaur");assert.equal(u.maxHp-u.hp,7);
 assert.equal(F.requestEvolution(u),null);
 assert.equal(u.species,"venusaur");assert.equal(u.maxHp-u.hp,7);
 G.state.consumables.venusaurite=1;G.state.consumables["max-soup"]=1;
 u.expedition="windy";assert.ok(F.transform(u,"mega","venusaurite"));
 u.expedition=null;assert.equal(F.transform(u,"mega","venusaurite"),null);
 assert.deepEqual(plain(G.Pokemon.activeAbilities(u)),["thick-fat","chlorophyll"]);
 assert.equal(u.hp,u.maxHp);assert.equal(G.state.consumables.venusaurite,0);
 assert.ok(F.transform(u,"gmax","max-soup"));
 W.POKE_FAMILY_RETURN_ITEMS={venusaur:{mega:"return",gmax:"return"}};
 G.state.consumables.return=2;
 assert.equal(F.transform(u,"normal","return"),null);
 assert.deepEqual(plain(G.Pokemon.activeAbilities(u)),["overgrow","chlorophyll"]);
 assert.equal(F.transform(u,"gmax","max-soup"),null);
 assert.equal(G.techniques.equip(u,"SM120203",1),null);
 assert.equal(F.transform(u,"normal","return"),null);
 assert.equal(u.moves[1]??null,null);
 assert.equal(F.dexStatus("venusaur","mega"),"owned");assert.equal(F.dexStatus("venusaur","gmax"),"owned");
});

test("an interrupted battle settles pending normal evolution once across IndexedDB reloads",async()=>{
 const {G,db}=boot();await G.saveGame.ready;
 const u=G.Pokemon.create({id:"family",species:"bulbasaur",level:16});
 G.state.roster[0]=u;G.exploration.start("windy",[u.id]);
 G.state.regions.windy.mode="combat";u.hp-=9;
 assert.equal(G.progression.requestEvolution(u),null);assert.equal(u.species,"bulbasaur");
 assert.equal(await G.saveGame.save(),true);
 const next=boot(null,db).G;
 assert.equal(await next.saveGame.ready,true);
 const revived=next.state.roster[0];
 assert.equal(revived.species,"ivysaur");assert.equal(revived.maxHp-revived.hp,9);
 assert.equal(revived.evolutionPending,null);assert.equal(next.progression.dexStatus("ivysaur"),"owned");
 const repeat=boot(null,db).G;assert.equal(await repeat.saveGame.ready,true);
 assert.equal(repeat.state.roster[0].species,"ivysaur");
});

test("form sightings unlock only the basic egg, and a configured incubation hatches once",()=>{
 const {G}=boot(),F=G.progression;
 const mega=G.Pokemon.create({id:"mega",species:"venusaur",form:"mega"});
 const gmax=G.Pokemon.create({id:"gmax",species:"venusaur",form:"gmax"});
 assert.deepEqual(plain(F.eggCandidates()),[]);
 F.registerDex(mega,"encountered");F.registerDex(gmax,"encountered");
 assert.equal(F.dexStatus("bulbasaur"),"unseen");
 assert.deepEqual(plain(F.eggCandidates()),["bulbasaur"]);
 assert.ok(F.acquireEgg("ivysaur"));
 assert.equal(F.acquireEgg("bulbasaur"),null);
 assert.ok(F.startEgg());
 G.state.eggEnergy=2;
 assert.equal(F.startEgg(()=>({baseMs:100,energy:2}),0),null);
 const job=G.state.incubators[0];
 assert.ok(F.claimEgg(job.egg.id,job.readyAt-1));
 G.state.roster.pop();
 assert.equal(F.claimEgg(job.egg.id,job.readyAt),null);
 assert.ok(F.claimEgg(job.egg.id,job.readyAt));
 const u=G.state.roster.at(-1);
 assert.equal(u.level,1);assert.deepEqual(plain(u.learnedMoves),["QM010101"]);
 assert.equal(F.dexStatus("bulbasaur"),"owned");
});

test("sun changes Weather Ball and Solar Beam; charged PP refunds once and release is free",()=>{
 const {G,W}=boot(),M=W.PokeMoveEffects;
 const user=G.Pokemon.create({id:"user",species:"venusaur",level:35});
 const target=G.Pokemon.create({id:"target",species:"snorlax",side:"enemy",level:70});
 const exp={party:[user],enemies:[target],logs:[],weather:null};
 const id="SM120202",plan={moveId:id,move:W.POKE_MOVES[id],targetId:target.id};
 user.pp=100;assert.equal(M.execute(exp,user,plan,()=>{}).charging,true);
 assert.equal(user.pp,0);M.cancelCharge(exp,user);M.cancelCharge(exp,user);assert.equal(user.pp,100);
 M.execute(exp,user,plan,()=>{});M.execute(exp,user,plan,()=>{});
 assert.equal(user.pp,0);assert.equal(user.charge,null);assert.ok(target.hp<target.maxHp);
 exp.weather={kind:"sun"};user.pp=100;
 assert.equal(M.execute(exp,user,plan,()=>{}).charging,undefined);
 assert.equal(M.resolve(W.POKE_MOVES.SM010201,exp.weather).type,"fire");
 assert.equal(M.resolve(plan.move,{kind:"rain"}).power,60);
});

test("independent effects survive direct misses or immunity; hazard lasts four ticks",()=>{
 const {G,W,roll}=boot(),M=W.PokeMoveEffects;
 const user=G.Pokemon.create({id:"user",species:"venusaur",form:"gmax",level:30});
 const immune=G.Pokemon.create({id:"immune",species:"pidgey",side:"enemy",level:50});
 const grass=G.Pokemon.create({id:"grass",species:"ivysaur",side:"enemy",level:50});
 const exp={party:[user],enemies:[immune,grass],logs:[]};
 function use(id){
   user.pp=100;M.execute(exp,user,{moveId:id,move:W.POKE_MOVES[id],targetId:immune.id},()=>{});
   assert.equal(user.pp,0);
 }
 use("SM050202");
 assert.equal(immune.hp,immune.maxHp);assert.equal(W.PokeBattleStatus.ensure(user).ranks.spDefense,1);
 roll(.999);
 user.accuracy=1;W.PokeBattleStatus.rank(user,"accuracy",-6);
 use("SM120203");
 assert.equal(immune.hp,immune.maxHp);
 for(let i=1;i<=4;i++){
   M.endRoundHazards(exp,()=>{});
   assert.equal(immune.hp,immune.maxHp-i*Math.floor(immune.maxHp/6));
   assert.equal(grass.hp,grass.maxHp);
 }
 assert.equal(exp.hazards.size,0);
});

test("battle start does not register a sighting; defeating the exact form does",()=>{
 const {G}=boot(),F=G.progression;
 assert.equal(G.exploration.start("windy",["partner1"]),null);
 const exp=G.state.regions.windy;
 const enemy=G.Pokemon.create({id:"wave",species:"venusaur",form:"mega",side:"enemy"});
 enemy.hp=1;enemy.speed=0;
 Object.assign(exp,{mode:"combat",round:0,plans:null,enemies:[enemy]});
 assert.equal(F.dexStatus("venusaur","mega"),"unseen");
 G.combat.step(exp);
 assert.equal(F.dexStatus("venusaur","mega"),"encountered");
 assert.equal(F.dexStatus("venusaur"),"unseen");
 assert.deepEqual(plain(F.eggCandidates()),["bulbasaur"]);
});

test("ability damage uses the HP threshold and actual dynamic type",()=>{
 const {G,W}=boot(),D=G.Damage;
 const a=G.Pokemon.create({id:"a",species:"bulbasaur",level:45});
 const b=G.Pokemon.create({id:"b",species:"venusaur",form:"mega",level:45});
 const grass=W.POKE_MOVES.SM120101;
 a.hp=Math.floor(a.maxHp/3)+1;
 const normal=D.compute(a,b,{move:grass}).damage;
 a.hp--;
 assert.equal(D.compute(a,b,{move:grass}).damage,Math.floor(normal*1.5));
 const fire=W.PokeMoveEffects.resolve(W.POKE_MOVES.SM010201,{kind:"sun"});
 const triggered=[];
 D.compute(a,b,{move:fire,onAbility:(_,name)=>triggered.push(name)});
 assert.deepEqual(triggered,["두꺼운지방"]);
});
