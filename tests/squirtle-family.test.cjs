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


test("approved water family data, full learnset, evolution and form-only moves",()=>{
 const {G,W}=boot(),F=G.progression;
 const species=G.db.species;
 assert.deepEqual(plain(species.blastoise.forms.mega.types),["water","steel"]);
 assert.deepEqual(plain(species.blastoise.forms.gmax.base),{hp:158,attack:83,defense:110,spAttack:85,spDefense:116,speed:78});
 assert.equal(species.squirtle.forms.normal.baseExp,63);
 assert.equal(species.wartortle.forms.normal.baseExp,142);
 assert.equal(species.blastoise.forms.mega.baseExp,284);
 assert.equal(species.squirtle.genderRate,1);
 assert.equal(species.blastoise.growth,"medium-slow");
 assert.equal(species.blastoise.forms.normal.weight,333);
 assert.equal(G.Pokemon.validateSpecies().length,0);
 const u=G.Pokemon.create({id:"water",species:"squirtle",level:36,abilitySlots:["torrent","rain-dish"]});
 G.state.roster[0]=u;u.hp-=7;
 assert.equal(F.requestEvolution(u),null);assert.equal(u.species,"wartortle");assert.equal(u.maxHp-u.hp,7);
 assert.equal(F.requestEvolution(u),null);assert.equal(u.species,"blastoise");assert.equal(u.maxHp-u.hp,7);
 assert.equal(u.learnedMoves.length,8);
 F.registerDex(u,"owned");assert.deepEqual(plain(F.eggCandidates()),["squirtle"]);
 G.state.consumables.blastoisinite=1;
 assert.equal(F.transform(u,"mega","blastoisinite"),null);
 assert.deepEqual(plain(G.Pokemon.activeAbilities(u)),["mega-launcher","rain-dish"]);
 assert.deepEqual(plain(G.Pokemon.template(u.species,u.form).form.types),["water","steel"]);
 const g=G.Pokemon.create({id:"g",species:"blastoise",form:"gmax"});
 for(const id of ["SM110204","SM010304","SM090202"])assert.ok(G.techniques.availableMoves(g).includes(id));
 assert.ok(!G.techniques.availableMoves(u).includes("SM010304"));
 assert.equal(Object.keys(W.POKE_MOVES).length,113);
});
test("15 approved water moves have exact levels and usage; source catalog is unchanged",()=>{
 const {G,W}=boot();
 const ids=["QM010101","SM110201","QM010103","SM110202","QM090301","QM110301","SM170201","QM010303","SM020201","SM150201","SM020101","SM090201","SM010202","SM020202","SM110203"];
 const levels=[1,5,10,15,20,25,30,35,40,50,60,70,80,90,100];
 for(const species of ["squirtle","wartortle","blastoise"]){
  const u=G.Pokemon.create({id:species,species,level:100});
  assert.deepEqual(plain(u.learnedMoves),ids);
  for(let i=0;i<ids.length;i++)assert.ok(G.techniques.levelMoves(species,levels[i]).includes(ids[i]));
 }
 for(const id of ids)assert.equal(W.POKE_MOVES[id].usage,["QM010101","QM010103","QM090301","QM110301","QM010303"].includes(id)?"quick":"strong");
 assert.notEqual(W.POKE_NATIONAL_CATALOG.species.blastoise.forms.mega.types.join(","),"water,steel");
});
test("torrent damage threshold, mega launcher pulse only, body press and water spout",()=>{
 const {G,W}=boot(),D=W.PokeDamage;
 const b=G.Pokemon.create({id:"enemy",species:"snorlax",side:"enemy",level:55});
 const a=G.Pokemon.create({id:"a",species:"squirtle",level:55});
 const gun=W.POKE_MOVES.SM110201;a.hp=Math.floor(a.maxHp/3)+1;
 const before=D.compute(a,b,{move:gun}).damage;a.hp--;
 assert.equal(D.compute(a,b,{move:gun}).damage,Math.floor(before*1.5));
 const mega=G.Pokemon.create({id:"mega",species:"blastoise",form:"mega",level:55});
 const without=G.Pokemon.create({id:"without",species:"blastoise",level:55});
 const pulse=W.POKE_MOVES.SM110202;
 assert.ok(D.compute(mega,b,{move:pulse}).damage>D.compute(without,b,{move:pulse}).damage);
 const x={...mega,abilitySlots:[],form:"mega"};
 assert.equal(D.compute(mega,b,{move:gun}).damage,D.compute(x,b,{move:gun}).damage);
 const press=W.POKE_MOVES.SM020101;
 const initial=D.compute(mega,b,{move:press}).damage;
 W.PokeBattleStatus.rank(mega,"defense",2);
 assert.ok(D.compute(mega,b,{move:press}).damage>initial);
 const spout=W.POKE_MOVES.SM110203;mega.hp=mega.maxHp;
 const full=D.compute(mega,b,{move:spout}).damage;mega.hp=Math.floor(mega.maxHp/2);
 assert.ok(full>D.compute(mega,b,{move:spout}).damage);
});
test("shell smash self debuffs, rain weather, terrain pulse and rapid spin cleanup",()=>{
 const {G,W,roll}=boot(),M=W.PokeMoveEffects,S=W.PokeBattleStatus;
 const a=G.Pokemon.create({id:"a",species:"blastoise",level:60});
 const b=G.Pokemon.create({id:"b",species:"snorlax",level:100,side:"enemy"});
 const exp={round:1,party:[a],enemies:[b],logs:[],hazards:new Map(),terrain:null,weather:null};
 function use(id,target=b){a.pp=100;return M.execute(exp,a,{moveId:id,move:W.POKE_MOVES[id],targetId:target.id},()=>{});}
 use("QM010303",a);
 assert.equal(S.ensure(a).ranks.attack,2);assert.equal(S.ensure(a).ranks.spAttack,2);
 assert.equal(S.ensure(a).ranks.speed,2);assert.equal(S.ensure(a).ranks.defense,-1);assert.equal(S.ensure(a).ranks.spDefense,-1);
 use("QM110301",a);assert.equal(exp.weather.kind,"rain");assert.equal(exp.weather.remaining,5);
 exp.terrain={kind:"electric",remaining:2};assert.equal(M.resolve(W.POKE_MOVES.SM010202,null,exp.terrain,a).type,"electric");
 assert.equal(M.resolve(W.POKE_MOVES.SM010202,null,exp.terrain,a).power,100);
 exp.hazards.set("ally:vine-lash",{side:"ally",duration:4});
 roll(0);b.hp=b.maxHp=100000;
 use("QM010103");assert.equal(S.ensure(a).ranks.speed,3);assert.equal(exp.hazards.size,0);
});
test("max guard blocks all attacks and status effects in current round and always succeeds",()=>{
 const {G,W,roll}=boot(),M=W.PokeMoveEffects,S=W.PokeBattleStatus;
 const ally=G.Pokemon.create({id:"ally",species:"blastoise",form:"gmax",level:40});
 const friend=G.Pokemon.create({id:"friend",species:"squirtle",level:40});
 const enemy=G.Pokemon.create({id:"enemy",species:"venusaur",level:50,side:"enemy"});
 const exp={round:3,party:[ally,friend],enemies:[enemy],logs:[],screens:{},protection:{}};
 ally.pp=100;
 const ward=W.POKE_MOVES.SM010304;
 assert.equal(ward.usage,"strong");assert.equal(ward.priority,4);
 assert.equal(M.execute(exp,ally,{moveId:"SM010304",move:ward},()=>{}).failed,false);
 assert.equal(ally.pp,0);assert.equal(exp.protection.ally,3);
 assert.deepEqual(plain(exp.screens.ally),{reflect:2,light:2});
 roll(0);enemy.pp=100;
 const before=friend.hp;
 M.execute(exp,enemy,{moveId:"SM120101",move:W.POKE_MOVES.SM120101,targetId:"friend"},()=>{});
 assert.equal(friend.hp,before);
 enemy.pp=100;
 M.execute(exp,enemy,{moveId:"QM040301",move:W.POKE_MOVES.QM040301,targetId:"friend"},()=>{});
 assert.equal(S.ensure(friend).ranks.evasion,0);
 exp.round=4;enemy.pp=100;
 M.execute(exp,enemy,{moveId:"SM120101",move:W.POKE_MOVES.SM120101,targetId:"friend"},()=>{});
 assert.ok(friend.hp<before);
 ally.pp=100;assert.equal(M.execute(exp,ally,{moveId:"SM010304",move:ward},()=>{}).failed,false);
 assert.equal(exp.protection.ally,4);
});
test("screens halve physical and special damage, not fixed damage, for protected side only",()=>{
 const {G,W}=boot(),D=W.PokeDamage;
 const a=G.Pokemon.create({id:"a",species:"venusaur",side:"enemy",level:50});
 const b=G.Pokemon.create({id:"b",species:"blastoise",side:"ally",level:50});
 const phys=W.POKE_MOVES.SM050101,spec=W.POKE_MOVES.SM120201;
 for(const move of [phys,spec]){
  const full=D.compute(a,b,{move}).damage;
  const reduced=D.compute(a,b,{move,screens:{ally:{reflect:2,light:2}}}).damage;
  assert.equal(reduced,Math.max(1,Math.floor(full/2)));
  assert.equal(D.compute(a,b,{move,screens:{enemy:{reflect:2,light:2}}}).damage,full);
 }
});
test("rain dish heals at battle end without exceeding max HP",()=>{
 const {G,W}=boot();
 const u=G.Pokemon.create({id:"rain",species:"blastoise",level:50,abilitySlots:["rain-dish"]});
 G.state.roster[0]=u;
 assert.equal(G.exploration.start("windy",[u.id]),null);
 const exp=G.state.regions.windy;
 G.combat.start(exp);
 exp.weather={kind:"rain",remaining:3};
 for(const enemy of exp.enemies){enemy.attack=1;enemy.spAttack=1;enemy.hp=100000;enemy.maxHp=100000;}
 u.speed=10000;u.moves=[null,null];u.hp=u.maxHp-1;
 let count=0;while(exp.round===1&&count++<12)G.combat.step(exp);
 assert.ok(count<12);
 assert.equal(u.hp,u.maxHp);
});
test("gmax cannonade and max steelspike preserve established side-effect rules",()=>{
 const {G,W,roll}=boot(),M=W.PokeMoveEffects,S=W.PokeBattleStatus;
 const a=G.Pokemon.create({id:"a",species:"blastoise",form:"gmax",level:50});
 const b=G.Pokemon.create({id:"b",species:"venusaur",level:90,side:"enemy"});
 const c=G.Pokemon.create({id:"c",species:"squirtle",level:90});
 const exp={round:1,party:[a,c],enemies:[b],logs:[]};
 roll(.999);S.rank(a,"accuracy",-6);
 for(const id of ["SM090202","SM110204"]){
  a.pp=100;M.execute(exp,a,{moveId:id,move:W.POKE_MOVES[id],targetId:"b"},()=>{});
  assert.equal(a.pp,0);
 }
 assert.equal(S.ensure(a).ranks.defense,1);assert.equal(S.ensure(c).ranks.defense,1);
 assert.ok(exp.hazards.has("enemy:cannonade"));
 const hp=b.hp;M.endRoundHazards(exp,()=>{});assert.equal(b.hp,hp-Math.floor(b.maxHp/6));
});

test("terrain pulse leaves flying attacker unboosted",()=>{
 const {G,W}=boot(),M=W.PokeMoveEffects;
 const fly=G.Pokemon.create({id:"fly",species:"pidgey"});
 const water=G.Pokemon.create({id:"water",species:"squirtle"});
 const terrain={kind:"electric",remaining:2},move=W.POKE_MOVES.SM010202;
 assert.equal(M.resolve(move,null,terrain,fly).type,"normal");
 assert.equal(M.resolve(move,null,terrain,fly).power,50);
 assert.equal(M.resolve(move,null,terrain,water).type,"electric");
 assert.equal(M.resolve(move,null,terrain,water).power,100);
});
test("max guard blocks secondary side-effects while paying PP",()=>{
 const {G,W,roll}=boot(),M=W.PokeMoveEffects,S=W.PokeBattleStatus;
 const a=G.Pokemon.create({id:"a",species:"blastoise",form:"gmax",level:60});
 const e=G.Pokemon.create({id:"e",species:"venusaur",form:"gmax",level:60,side:"enemy"});
 const exp={round:1,party:[a],enemies:[e],logs:[],screens:{},protection:{}};
 a.pp=100;M.execute(exp,a,{moveId:"SM010304",move:W.POKE_MOVES.SM010304},()=>{});
 e.pp=100;roll(0);
 const out=M.execute(exp,e,{moveId:"SM040202",move:W.POKE_MOVES.SM040202,targetId:"a"},()=>{});
 assert.equal(out.blocked,true);assert.equal(e.pp,0);
 assert.equal(S.ensure(e).ranks.spAttack,0);
 e.pp=100;
 const fire=M.execute(exp,e,{moveId:"SM120203",move:W.POKE_MOVES.SM120203,targetId:"a"},()=>{});
 assert.equal(fire.blocked,true);
 assert.ok(!exp.hazards?.size);
});
test("combat round timing: max guard protects basic attacks and screens expire after next round",()=>{
 const {G,W}=boot();
 const a=G.Pokemon.create({id:"guard-unit",species:"blastoise",form:"gmax",level:50});
 G.state.roster[0]=a;
 assert.equal(G.techniques.equip(a,"SM010304",1),null);
 assert.equal(G.exploration.start("windy",[a.id]),null);
 const exp=G.state.regions.windy;G.combat.start(exp);
 const e=exp.enemies[0];e.hp=e.maxHp=100000;e.attack=1;e.spAttack=1;e.moves=[null,null];e.pp=0;
 for(const foe of exp.enemies.slice(1)){foe.hp=0;}
 a.hp=a.maxHp;a.pp=100;
 // Refresh the first round frozen plan for the confirmed equipped strong move.
 exp.plans.set(a,{moveId:"SM010304",move:W.POKE_MOVES.SM010304});
 exp.order=[a,e];exp.turnIndex=0;exp.tiebreak=new Map([[a,0],[e,1]]);
 G.combat.step(exp);
 assert.equal(exp.protection.ally,1);
 const hp=a.hp;
 G.combat.step(exp);
 assert.equal(a.hp,hp);assert.equal(exp.screens.ally.reflect,1);
 G.combat.step(exp);
 G.combat.step(exp);
 assert.equal(exp.screens.ally,undefined);
 assert.equal(exp.round,2);
});
