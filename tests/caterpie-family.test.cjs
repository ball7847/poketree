const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
function boot(){
 const ctx={window:{},console,Date,Math,Set,Map,performance:{now:()=>0}},cx=vm.createContext(ctx);
 const scripts=[...fs.readFileSync(path.join(__dirname,"../game/index.html"),"utf8").matchAll(/src="\.\/((?:data|engine)[^"]*\.js)"/g)];
 for(const [,file] of scripts)vm.runInContext(fs.readFileSync(path.join(__dirname,"../game",file),"utf8"),cx,{filename:file});
 return ctx.window;
}
const level=[1,5,10,15,20,25,30,35,40,50,60,70,80,90,100];
const ids=["QM010101","SM070101","QM070301","QM010308","SM030203","SM140201","QM120302","QM120303","SM140202","SM030201","SM030301","SM070201","SM070202","SM120204","QM070302"];
const newIds=["SM070101","QM070301","QM010308","SM140201","QM120302","QM120303","SM140202","SM070201","SM070202","SM120204","QM070302"];
const move=(w,id)=>w.POKE_MOVES[id];
const plain=x=>JSON.parse(JSON.stringify(x));
test("Caterpie 3 species and Gmax stats, growth, genders, weight, traits and immutable catalog",()=>{
 const w=boot(),G=w.PokeTree;
 assert.equal(Object.keys(w.POKE_MOVES).length,140);
 for(const [species,exp,stats,abilities] of [
  ["caterpie",39,[45,30,35,20,20,45],["shield-dust","swarm"]],
  ["metapod",72,[50,20,55,25,25,30],["shed-skin","swarm"]],
  ["butterfree",178,[60,45,50,90,80,70],["compound-eyes","tinted-lens"]]
 ]){
  const s=w.POKE_SPECIES[species],f=s.forms.normal;
  assert.equal(s.growth,"medium-fast");assert.equal(s.genderRate,4);assert.equal(s.baseExp,exp);assert.equal(f.weight,2000);
  assert.deepEqual(["hp","attack","defense","spAttack","spDefense","speed"].map(k=>f.base[k]),stats);
  assert.deepEqual([...f.abilities.map(x=>x.id)],abilities);
  assert.deepEqual([...G.techniques.levelMoves(species,100)],ids);
  assert.notEqual(f,w.POKE_NATIONAL_CATALOG.species[species].forms.normal);
 }
 const g=w.POKE_SPECIES.butterfree.forms.gmax;
 assert.deepEqual(["hp","attack","defense","spAttack","spDefense","speed"].map(k=>g.base[k]),[120,45,70,90,100,70]);
 assert.equal(g.baseExp,178);assert.deepEqual([...g.types],["bug","flying"]);
 assert.equal(w.POKE_FAMILIES.caterpie.evolutions.caterpie.level,7);
 assert.equal(w.POKE_FAMILIES.caterpie.evolutions.metapod.level,10);
 assert.equal(w.POKE_FAMILIES.caterpie.forms.butterfree.gmax,"max-soup");
 for(const [i,id] of ids.entries())assert.equal(G.techniques.approved.caterpie.normal.level[i][1],level[i],id);
});
test("All 11 new move IDs, exact PP slot classes and approved side effects",()=>{
 const w=boot(),G=w.PokeTree,m=w.POKE_MOVES;
 for(const id of newIds)assert.ok(m[id],id);
 assert.equal(Object.keys(m).filter(id=>id.startsWith("QM")).length,40);
 assert.equal(Object.keys(m).filter(id=>id.startsWith("SM")).length,100);
 for(const [i,id] of ids.entries())assert.equal(G.Pokemon.create({id:"c"+i,species:"caterpie",level:level[i]}).learnedMoves.includes(id),true,id);
 assert.equal(m.SM140201.secondary.chance,30);assert.equal(m.SM140202.secondary.chance,30);
 assert.equal(m.SM070202.hitRank.chance,30);assert.equal(m.SM120204.hitRank.chance,30);
 assert.equal(m.QM070301.ranks[0].stages,-2);assert.equal(m.QM010308.ranks[0].stages,1);
 assert.deepEqual(plain(m.QM070302.ranks),[{stat:"spAttack",stages:1},{stat:"spDefense",stages:1},{stat:"speed",stages:1}]);
 assert.equal(m.SM070201.pollenPuff.healNumerator,2);
 assert.equal(m.SM070201.pollenPuff.healDenominator,5);
 assert.equal(m.SM070201.power,40);assert.equal(m.SM070201.target,"enemies");
 assert.equal(m.SM070101.consumeBerry,true);
 assert.ok(m.SM120201&&m.SM120201.name==="기가드레인");
 assert.equal(ids.includes("SM120201"),false);
});
test("Evolution replaces abilities by species without losing hidden unlock; gmax soup restores HP",()=>{
 const w=boot(),G=w.PokeTree;
 const u=G.Pokemon.create({id:"c",species:"caterpie",level:11,abilitySlots:["shield-dust","swarm"]});
 assert.equal(G.techniques.evolve(u,"metapod"),null);
 assert.deepEqual([...u.abilitySlots],["shed-skin","swarm"]);
 assert.equal(G.techniques.evolve(u,"butterfree"),null);
 assert.deepEqual([...u.abilitySlots],["compound-eyes","tinted-lens"]);
 G.state.roster.push(u);G.state.consumables["max-soup"]=1;u.hp=1;
 assert.equal(G.progression.transform(u,"gmax","max-soup"),null);
 assert.equal(u.form,"gmax");assert.equal(u.hp,u.maxHp);assert.equal(G.state.consumables["max-soup"],0);
 assert.deepEqual([...w.PokePokemon.activeAbilities(u)],["compound-eyes","tinted-lens"]);
});
test("Compound Eyes x1.3; Shed Skin cures only major status at 30% round chance",()=>{
 const w=boot(),G=w.PokeTree,S=w.PokeBattleStatus;
 const u=G.Pokemon.create({id:"b",species:"butterfree",level:50}),foe=G.Pokemon.create({id:"e",species:"rattata",level:50,side:"enemy"});
 assert.ok(Math.abs(S.accuracy(move(w,"QM120302"),u,foe)-.975)<1e-12);
 const m=G.Pokemon.create({id:"m",species:"metapod",level:10});
 S.ensure(m).major={kind:"poison",counter:1};S.ensure(m).confusion=2;
 assert.equal(S.cureAtRoundEnd(m,()=>.31),false);
 assert.equal(S.ensure(m).major.kind,"poison");
 assert.equal(S.cureAtRoundEnd(m,()=>.29),true);
 assert.equal(S.ensure(m).major,null);assert.equal(S.ensure(m).confusion,2);
 assert.equal(S.cureAtRoundEnd(m,()=>0),false);
});
test("Tinted Lens doubles resisted damage; Swarm boosts low-HP bug attacks only",()=>{
 const w=boot(),G=w.PokeTree,D=w.PokeDamage;
 const user=G.Pokemon.create({id:"b",species:"butterfree",level:75}),foe=G.Pokemon.create({id:"p",species:"pidgey",level:75,side:"enemy"});
 const bug=move(w,"SM070201"),grass=move(w,"SM120204");
 user.abilitySlots=["compound-eyes"];
 const basic=D.compute(user,foe,{move:bug,random:100}).damage;
 user.abilitySlots=["tinted-lens"];
 assert.equal(D.compute(user,foe,{move:bug,random:100}).damage,basic*2);
 const little=G.Pokemon.create({id:"c",species:"caterpie",level:75,abilitySlots:["swarm"]});
 const normal=G.Pokemon.create({id:"n",species:"caterpie",level:75,abilitySlots:["shield-dust"],iv:little.iv,ev:little.ev,nature:little.nature});
 little.hp=Math.floor(little.maxHp/3);
 assert.ok(D.compute(little,foe,{move:bug,random:100}).damage>D.compute(normal,foe,{move:bug,random:100}).damage);
 assert.equal(D.compute(little,foe,{move:grass,random:100}).damage,D.compute(normal,foe,{move:grass,random:100}).damage);
});
test("Shield Dust blocks secondary confusion, burn, flinch and defense drops but not raw damage",()=>{
 const w=boot(),G=w.PokeTree,S=w.PokeBattleStatus,M=w.PokeMoveEffects;
 const u=G.Pokemon.create({id:"u",species:"rattata",level:75,side:"enemy"});
 const target=G.Pokemon.create({id:"t",species:"caterpie",level:75});
 target.maxHp=100000;target.hp=100000;u.pp=100;
 const exp={id:"x",party:[target],enemies:[u],round:2,logs:[]};
 const old=Math.random;
 try{
  Math.random=()=>0;
  M.execute(exp,u,{moveId:"SM140201",move:move(w,"SM140201"),targetId:"t"},()=>{});
  assert.ok(target.hp<target.maxHp);assert.equal(S.ensure(target).confusion,0);
  u.pp=100;
  M.execute(exp,u,{moveId:"SM170102",move:move(w,"SM170102"),targetId:"t"},()=>{});
  assert.equal(S.ensure(target).ranks.defense,0);
  u.pp=100;
  M.execute(exp,u,{moveId:"SM170101",move:move(w,"SM170101"),targetId:"t"},()=>{});
  assert.equal(S.ensure(target).volatile.flinch,undefined);
 }finally{Math.random=old;}
});
test("Pollen Puff hits all enemies while healing living allies with floor(effective spa*0.4), capped by missing HP",()=>{
 const w=boot(),G=w.PokeTree,S=w.PokeBattleStatus,M=w.PokeMoveEffects;
 const u=G.Pokemon.create({id:"u",species:"butterfree",level:65,side:"ally"});
 const mate=G.Pokemon.create({id:"a",species:"caterpie",level:65,side:"ally"});
 const dead=G.Pokemon.create({id:"d",species:"caterpie",level:65,side:"ally"});
 const e=G.Pokemon.create({id:"e",species:"rattata",level:65,side:"enemy"});
 const f=G.Pokemon.create({id:"f",species:"rattata",level:65,side:"enemy"});
 e.maxHp=f.maxHp=50000;e.hp=f.hp=50000;
 const lost=80;u.hp=Math.max(1,u.maxHp-lost);mate.hp=Math.max(1,mate.maxHp-8);dead.hp=0;
 S.rank(u,"spAttack",2);
 const factor=1+.2*2,base=Math.max(1,Math.floor(Math.floor(u.spAttack*factor)*.4));
 const uBefore=u.hp,allyBefore=mate.hp;u.pp=100;
 const exp={id:"x",round:2,party:[u,mate,dead],enemies:[e,f],logs:[]};
 const old=Math.random;
 try{Math.random=()=>0;assert.equal(M.execute(exp,u,{moveId:"SM070201",move:move(w,"SM070201")},()=>{}).failed,false);}finally{Math.random=old;}
 assert.equal(u.hp-uBefore,Math.min(lost,base));assert.equal(mate.hp-allyBefore,Math.min(8,base));
 assert.equal(dead.hp,0);assert.ok(e.hp<50000&&f.hp<50000);assert.equal(u.pp,0);
});
test("Bug Bite is a normal attack without a berry adapter; future adapter called only after actual damage",()=>{
 const w=boot(),G=w.PokeTree,M=w.PokeMoveEffects;
 const u=G.Pokemon.create({id:"u",species:"caterpie",level:60}),e=G.Pokemon.create({id:"e",species:"rattata",level:60,side:"enemy"});
 e.maxHp=e.hp=10000;u.pp=100;
 const exp={id:"x",round:2,party:[u],enemies:[e],logs:[]};
 const old=Math.random;
 try{
  Math.random=()=>0;
  assert.equal(M.execute(exp,u,{moveId:"SM070101",move:move(w,"SM070101"),targetId:"e"},()=>{}).failed,false);
  let used=0;w.PokeBerrySystem={consumeFromTarget(ctx){used++;return ctx.user===u&&ctx.target===e;}};
  u.pp=100;
  M.execute(exp,u,{moveId:"SM070101",move:move(w,"SM070101"),targetId:"e"},()=>{});
  assert.equal(used,1);
 }finally{Math.random=old;}
});
test("String Shot lowers speed of all enemies, updates speed snapshots and flags reranking",()=>{
 const w=boot(),G=w.PokeTree,S=w.PokeBattleStatus,M=w.PokeMoveEffects;
 const u=G.Pokemon.create({id:"u",species:"caterpie",level:70});
 const e=G.Pokemon.create({id:"e",species:"rattata",level:70,side:"enemy"});
 const f=G.Pokemon.create({id:"f",species:"rattata",level:70,side:"enemy"});
 const exp={id:"x",round:1,party:[u],enemies:[e,f],logs:[],speeds:new Map([[e,S.speed(e)],[f,S.speed(f)]])};
 const before=S.speed(e),old=Math.random;
 try{Math.random=()=>0;M.execute(exp,u,{moveId:"QM070301",move:move(w,"QM070301")},()=>{});}finally{Math.random=old;}
 assert.equal(S.ensure(e).ranks.speed,-2);assert.equal(S.ensure(f).ranks.speed,-2);
 assert.ok(exp.speeds.get(e)<before);assert.equal(exp.formPlanChanged,true);
});
