const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

const root=path.join(__dirname,"../game");
const scripts=[...fs.readFileSync(path.join(root,"index.html"),"utf8").matchAll(/src="\.\/((?:data|engine)[^"]*\.js)"/g)];
const key="poketree-save-v1";
const memoryIndexedDB=require("./fixtures/memory-indexed-db.cjs");
function boot(original=null,indexedDB=memoryIndexedDB()){
 const values=new Map(),events=new Map();
 let roll=.99;
 if(original!==null)values.set(key,original);
 const storage={getItem:id=>values.get(id)??null,setItem(id,value){values.set(id,value);}};
 const math=Object.create(Math);math.random=()=>roll;
 const W={localStorage:storage,indexedDB,addEventListener:(type,fn)=>events.set(type,fn)};
 const ctx=vm.createContext({window:W,performance:{now:()=>0},Math:math,console});
 for(const [,file] of scripts){vm.runInContext(fs.readFileSync(path.join(root,file),"utf8"),ctx,{filename:file});if(file==="engine/core.js")require("./fixtures/legacy-party.cjs")(ctx.window.PokeTree);}
 return {W,G:W.PokeTree,storage,events,indexedDB,roll:value=>{roll=value;},writes:indexedDB.writes};
}
const plain=value=>JSON.parse(JSON.stringify(value));
function combat(G,ids=["partner1"]){
 assert.equal(G.exploration.start("windy",ids),null);
 const exp=G.state.regions.windy;
 const enemy=G.Pokemon.create({id:"enemy",species:"rattata",level:5,side:"enemy"});
 Object.assign(exp,{mode:"combat",round:0,plans:null,enemies:[enemy]});
 return {exp,enemy,ally:exp.party[0]};
}

test("restore rejects damaged roster and queue, protects original, and remains atomic if preparation throws",async()=>{
 const raw=plain(boot().G.saveGame.snapshot());
 raw.roster[0].nickname="손상 저장";
 raw.unlockedRegions.push("apple");
 for(const corrupt of [
   data=>{data.toolQueue=[null];},
   data=>{data.toolQueue=[{id:"missing"}];},
   data=>{data.toolInventory["training-band"]=-1;},
   data=>{data.roster[1].level=0;}
 ]){
   const data=plain(raw);corrupt(data);
   const original=JSON.stringify(data);
   const {G,storage,events,indexedDB}=boot(original);
   const previous=G.state.roster[0];
   assert.equal(await G.saveGame.ready,false);
   assert.equal(G.state.roster[0],previous);
   assert.deepEqual(plain(G.state.unlockedRegions),["windy","meadow"]);
   G.techniques.discover("ore");events.get("pagehide")();
   assert.equal(await G.saveGame.save(),false);
   assert.equal(storage.getItem(key),original);
   assert.equal(indexedDB.record(key),undefined);
 }
 const original=JSON.stringify(raw);
 const failed=boot(original);
 const previous=failed.G.state.roster[0];
 failed.G.tools.prepareRestore=()=>{throw Error("preparation failed");};
 assert.equal(await failed.G.saveGame.ready,false);
 assert.equal(failed.G.state.roster[0],previous);
 assert.equal(failed.storage.getItem(key),original);
 const {G,indexedDB}=boot(original);
 assert.equal(await G.saveGame.ready,true);
 assert.equal(G.state.roster[0].nickname,"손상 저장");
 assert.ok(G.regions.isUnlocked("apple"));
 G.techniques.discover("ore");
 assert.equal(await G.saveGame.save(),true);
 assert.equal(indexedDB.record(key).payload.materials.ore,1);
 assert.equal(indexedDB.record(key).legacyOriginal,original);
});

for(const version of [1,2,3])test("loads and preserves version "+version+" progression through storage",async()=>{
 const raw=plain(boot().G.saveGame.snapshot());
 raw.version=version;raw.roster[0].experience=3;
 raw.roster[0].learnedMoves=["giga-drain","QM010104"];raw.roster[0].moves=["QM010104"];
 raw.materialDex=["ore"];raw.materials.ore=7;raw.toolInventory["training-band"]=1;
 raw.unlockedRegions.push("apple");
 const original=JSON.stringify(raw);
 const {G,storage,indexedDB}=boot(original);
 assert.equal(await G.saveGame.ready,true);
 const unit=G.state.roster[0];
 assert.equal(unit.experience,3);
 assert.ok(unit.learnedMoves.includes("giga-drain"));
 assert.ok(!unit.learnedMoves.includes("QM010104"));
 assert.equal(unit.moves.length,0);
 assert.equal(G.state.materials.ore,7);
 assert.equal(G.tools.owned("training-band"),1);
 assert.ok(G.regions.isUnlocked("apple"));
 assert.equal(indexedDB.record(key).payload.version,3);
 assert.equal(indexedDB.record(key).legacyOriginal,original);
 assert.equal(storage.getItem(key),original);
});

test("303 seconds preserve independent backlog, and batch save combines rewards and region unlocks",async()=>{
 const h=boot(),{G,indexedDB}=h;
 assert.equal(await G.saveGame.ready,true);
 h.roll(0);
 const {exp,enemy,ally}=combat(G);
 ally.speed=999;enemy.hp=1;
 assert.equal(G.exploration.start("meadow",["partner2"]),null);
 const before=h.writes(),regionEvents=new Map();
 G.onChange((type,id)=>{if(type==="expedition")regionEvents.set(id,(regionEvents.get(id)||0)+1);});
 G.exploration.frame(303000);
 assert.equal(exp.actions,100);
 assert.equal(G.state.regions.meadow.actions,100);
 assert.equal(exp.remainingMs,0);
 assert.equal(G.state.regions.meadow.remainingMs,0);
 assert.deepEqual([...regionEvents],[["windy",1],["meadow",1]]);
 assert.equal(await G.saveGame.save(),true);
 assert.equal(h.writes()-before,1);
 const saved=indexedDB.record(key).payload;
 assert.ok(saved.unlockedRegions.includes("apple"));
 assert.ok(saved.unlockedRegions.includes("spark"));
 assert.equal(saved.roster[0].experience,ally.experience);
 assert.ok(ally.experience>0||ally.level>5);
 G.exploration.frame(303000);
 assert.equal(exp.actions,101);
 assert.equal(G.state.regions.meadow.actions,101);
 assert.equal(h.writes()-before,1);
});

test("initialization gates writes and unchanged state does not advance a committed revision",async()=>{
 const {G,indexedDB}=boot();
 assert.equal(await G.saveGame.save(),false);
 assert.equal(await G.saveGame.ready,true);
 const first=indexedDB.record(key);
 assert.equal(first.revision,1);
 assert.deepEqual(await Promise.all([G.saveGame.save(),G.saveGame.save()]),[true,true]);
 assert.equal(indexedDB.writes(),1);
 assert.deepEqual(indexedDB.record(key),first);
});

test("reopening an authoritative IndexedDB save ignores a subsequent legacy rewrite",async()=>{
 const first=boot();
 assert.equal(await first.G.saveGame.ready,true);
 first.G.techniques.discover("ore",7);
 assert.equal(await first.G.saveGame.save(),true);
 const previous=plain(first.G.saveGame.snapshot());
 previous.materials.ore=4;
 const revisedLegacy=JSON.stringify(previous);
 const reopened=boot(revisedLegacy,first.indexedDB);
 assert.equal(await reopened.G.saveGame.ready,true);
 assert.equal(reopened.G.state.materials.ore,7);
 assert.equal(reopened.storage.getItem(key),revisedLegacy);
 assert.equal(first.indexedDB.record(key).revision,2);
});

test("an invalid location pauses only one expedition and preserves its loot until recall",()=>{
 const {G,roll}=boot();roll(0);
 assert.equal(G.exploration.start("windy",["partner1"]),null);
 assert.equal(G.exploration.start("meadow",["partner2"]),null);
 const {windy,meadow}=G.state.regions;
 windy.locationId="missing";windy.party[0].bag.push("material:ore");
 G.exploration.frame(3000);
 assert.equal(windy.mode,"error");
 assert.match(windy.error,/missing/);
 assert.equal(windy.party[0].expedition,"windy");
 assert.equal(meadow.steps,1);
 G.exploration.recall("windy");
 assert.equal(windy.mode,"idle");
 assert.equal(G.state.materials.ore,1);
});

for(const [name,knockout] of [["양측", "both"],["아군","ally"],["적군","enemy"],["아군 일부 생존","survivor"]]){
 test("battle settlement for "+name+" knockout is performed once",()=>{
   const {G,W,roll}=boot();roll(.9);
   const {exp,ally,enemy}=combat(G,knockout==="survivor"?["partner1","partner2"]:["partner1"]);
   exp.steps=49;
   ally.hp=knockout==="enemy"?ally.maxHp:1;
   enemy.hp=knockout==="ally"?enemy.maxHp:1;
   ally.bag.push("material:ore","material:ore","material:ore","material:ore");
   ally.experience=1;
   exp.weather={kind:"sandstorm",remaining:2};
   for(const u of [...exp.party,enemy])W.PokeBattleStatus.inflict(u,"sleep");
   for(let i=0;i<3&&exp.mode==="combat";i++)G.combat.step(exp);
   const wins=knockout==="enemy"||knockout==="survivor";
   assert.equal(exp.wins,Number(wins));
   assert.equal(exp.mode,wins?"exploration":"idle");
   assert.equal(exp.steps,wins?50:0);
   assert.equal(G.regions.isUnlocked("apple"),wins);
   if(!wins){
     assert.equal(ally.expedition,null);
     assert.equal(ally.experience,0);
     assert.deepEqual(plain(G.state.collected),["material:ore","material:ore"]);
   }
   const snapshot=plain(G.saveGame.snapshot());
   G.combat.step(exp);assert.deepEqual(plain(G.saveGame.snapshot()),snapshot);
 });
}

for(const cause of ["혼란","기본공격","상태이상","날씨"])test("enemy faint through "+cause+" grants XP to living allies once",()=>{
 const {G,W,roll}=boot();roll(0);
 const {exp,ally,enemy}=combat(G,["partner1","partner2"]);
 const fainted=exp.party[1];fainted.hp=0;fainted.experience=0;
 const expected=G.battleExperience.calculate(enemy,ally,1).gained;
 const outcome={level:ally.level,growth:ally.growth,experience:ally.experience};
 G.Experience.gain(outcome,expected);
 enemy.hp=1;enemy.speed=cause==="혼란"?200:1;ally.speed=100;
 if(cause==="혼란")enemy.battleStatus.confusion=1;
 if(cause==="상태이상"||cause==="날씨"){
   W.PokeBattleStatus.inflict(ally,"sleep");W.PokeBattleStatus.inflict(enemy,"sleep");
   if(cause==="상태이상")enemy.battleStatus.major={kind:"burn",counter:0};
   else exp.weather={kind:"sandstorm",remaining:2};
 }
 for(let i=0;i<3&&exp.mode==="combat";i++)G.combat.step(exp);
 assert.equal(exp.mode,"exploration");
 assert.equal(ally.level,outcome.level);assert.equal(ally.experience,outcome.experience);
 assert.equal(fainted.experience,0);
 G.combat.step(exp);assert.equal(ally.experience,outcome.experience);
});

test("ally confusion applies faint penalty and no enemy experience",()=>{
 const {G,roll}=boot();roll(0);
 const {exp,ally,enemy}=combat(G);
 ally.speed=100;enemy.speed=1;
 ally.hp=1;ally.experience=3;ally.battleStatus.confusion=1;
 G.combat.step(exp);
 assert.equal(exp.mode,"idle");
 assert.equal(ally.experience,0);assert.equal(enemy.experience,0);assert.equal(exp.wins,0);
});

test("registry checks both ID fields, special type codes, and preserves tag checks and approved live registry",()=>{
 const {W}=boot();
 const {registry}=W.PokeMoveTags;
 const raw={name:"test",type:"fire",category:"special",power:10,accuracy:100,tags:["단일-적1체"]};
 const valid=registry({QM100201:raw,SM100201:raw,SM190201:{...raw,type:"???"},SM200201:{...raw,type:"stellar"}});
 assert.equal(valid.QM100201.usage,"quick");
 assert.equal(valid.SM100201.usage,"strong");
 assert.throws(()=>registry({QM010201:raw}),/type 불일치/);
 assert.throws(()=>registry({QM100101:raw}),/category 불일치/);
 assert.throws(()=>registry({QM990201:raw}),/정의되지 않은 타입/);
 assert.throws(()=>registry({QM109901:raw}),/정의되지 않은 공격 분류/);
 assert.throws(()=>registry({M100201:raw}),/기술 ID/);
 assert.throws(()=>registry({QM100201:{...raw,tags:[]}}),/대상 태그/);
 assert.equal(Object.keys(W.POKE_MOVE_DEFINITIONS).length,50);
 assert.equal(Object.keys(W.POKE_MOVES).length,50);
 assert.equal(Object.keys(W.POKE_MOVE_CUSTOM_MAP).length,0);
});
