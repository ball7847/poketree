const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
function boot(){
 const store=require("./fixtures/memory-indexed-db.cjs")();
 const ctx={window:{indexedDB:store,addEventListener(){}},performance:{now:()=>0},Date,console,Set,Map,Math};
 const context=vm.createContext(ctx);
 const scripts=["data/national-catalog.js","data/species.js","data/provenance.js","data/natures.js","data/type-chart.js","data.js","engine/move-tags.js","data/moves.js","data/imported-techniques.js","data/techniques.js","data/tools.js","engine/experience.js","engine/pokemon.js","engine/damage.js","engine/battle-status.js","engine/core.js","engine/techniques.js","engine/regions.js","engine/tools.js","engine/save.js","engine/battle-experience.js","engine/targeting.js","engine/move-effects.js","engine/combat.js","engine/exploration.js"];
 for(const script of scripts){{vm.runInContext(fs.readFileSync(path.join(__dirname,"../game",script),"utf8"),context,{filename:script});if(script==="engine/core.js")require("./fixtures/legacy-party.cjs")(context.window.PokeTree);}if(script==="data/moves.js")require("./fixtures/retired-moves.cjs")(context);if(script==="data/techniques.js")require("./fixtures/approved-learnsets.cjs")(context);}
 return {G:ctx.window.PokeTree,store};
}
test("individual learning and equipment do not share state or reset PP",()=>{
 const {G}=boot(),T=G.techniques,u=G.state.roster[0],other=G.state.roster[1];
 assert.ok(u.learnedMoves.includes("QM010104"));assert.ok(!other.learnedMoves.includes("thunderbolt"));
 u.pp=86;assert.equal(T.equip(u,null,1),null);assert.equal(u.pp,86);
 assert.equal(T.equip(u,"unknown",0),"습득하지 않은 기술입니다.");
 assert.equal(T.equip(u,"QM010104",0),null);
 assert.match(T.equip(u,"QM010104",1),/슬롯 구분/);
});
test("levelup grants approved fixture moves without source aliases",()=>{
 const {G}=boot(),T=G.techniques;
 const beginner=T.levelMoves("bulbasaur",1),advanced=T.levelMoves("bulbasaur",15);
 assert.ok(advanced.length>beginner.length,"approved fixture level-up data must advance");
 const newcomer=G.Pokemon.create({id:"new",species:"bulbasaur",level:15});
 T.initialize(newcomer);
 assert.deepEqual([...newcomer.learnedMoves].sort(),[...advanced].sort());
 const other=G.Pokemon.create({id:"low",species:"bulbasaur",level:1});
 T.initialize(other);
 assert.deepEqual([...other.learnedMoves].sort(),[...beginner].sort());
 G.Pokemon.grantExperience(other,G.Experience.total(15,other.growth));
 for(const id of advanced)assert.ok(other.learnedMoves.includes(id),id);
 assert.equal(T.sourceInfo("bulbasaur").missing,false);
});
test("move equipment allowed during exploration/combat/recovery; TM always disabled",()=>{
 const {G}=boot(),T=G.techniques,u=G.state.roster[0];
 assert.equal(G.exploration.start("windy",[u.id]),null);
 assert.equal(T.equip(u,null,0),null);
 assert.match(T.useTM(u,"thunderbolt"),/삭제/);
 const exp=G.state.regions.windy;exp.mode="combat";assert.equal(T.equip(u,"QM010104",0),null);
 exp.mode="recovery";assert.equal(T.equip(u,"QM010104",0),null);
 G.exploration.recall("windy");assert.match(T.useTM(u,"thunderbolt"),/삭제/);
});
test("material codex remains; retired TM recipes cannot consume materials",()=>{
 const {G}=boot(),T=G.techniques;
 assert.equal(T.materialDisplay("leaf"),"???");
 T.discover("leaf",4);assert.equal(T.recipeStatus("gust"),"disabled");
 assert.match(T.craft("gust"),/삭제/);assert.equal(T.unlock("gust"),false);
 assert.equal(G.state.materials.leaf,4);assert.ok(T.materialDisplay("leaf").includes("시연용"));
});
test("loot from expedition is credited only on recall; TMs cannot be obtained",()=>{
 const {G}=boot(),T=G.techniques,u=G.state.roster[0];
 G.exploration.start("windy",[u.id]);u.bag.push("material:ore","tm:gust");
 assert.equal(G.state.materials.ore,undefined);G.exploration.recall("windy");
 assert.equal(G.state.materials.ore,1);assert.equal(G.state.technicalMachines.includes("gust"),false);
 for(let i=0;i<20;i++)assert.ok(!T.demoFind({actions:i}).startsWith("tm:"));
});
test("save/load preserves legacy TM archive and learned skills while excluding runtime combat",async()=>{
 const {G,store}=boot(),T=G.techniques,S=G.saveGame;
 assert.equal(await S.ready,true);
 const u=G.state.roster[0];
 T.discover("ore",4);G.state.technicalMachines.push("gust");T.equip(u,null,1);
 assert.equal(await S.save(),true);const saved=JSON.stringify(store.record("poketree-save-v1").payload);
 assert.ok(saved);
 G.state.materials.ore=0;G.state.technicalMachines=[];u.moves=["thunderbolt"];
 assert.equal(S.restore(JSON.parse(saved)),true);
 assert.equal(G.state.materials.ore,4);
 assert.equal(G.state.technicalMachines.includes("gust"),true);
 assert.equal(G.state.roster[0].moves.includes("thunderbolt"),false);
 assert.equal(G.state.roster[0].expedition,null);
});

test("slot 2 remains in slot 2 through a save/restore, and tool guard blocks expedition",()=>{
 const {G}=boot(),T=G.techniques,u=G.state.roster[0];
 assert.equal(T.equip(u,null,0),null);
 assert.equal(T.learn(u,"SM010101"),null);
 assert.equal(T.equip(u,"SM010101",1),null);
 assert.equal(u.moves[0],null);assert.equal(u.moves[1],"SM010101");
 const raw=JSON.parse(JSON.stringify(G.saveGame.snapshot()));
 assert.equal(G.saveGame.restore(raw),true);
 assert.equal(G.state.roster[0].moves[0],null);
 assert.equal(G.state.roster[0].moves[1],"SM010101");
 assert.equal(G.exploration.start("windy",["partner1"]),null);
 assert.match(T.canEditTools(G.state.roster[0]),/귀환/);
 G.exploration.recall("windy");assert.equal(T.canEditTools(G.state.roster[0]),null);
});

test("save restore does not add null entries to learned moves; duplicate TM pending in any region excluded",()=>{
 const {G}=boot(),T=G.techniques,u=G.state.roster[0];
 T.equip(u,null,0);G.saveGame.restore(JSON.parse(JSON.stringify(G.saveGame.snapshot())));
 assert.ok(!G.state.roster[0].learnedMoves.includes(null));
 G.exploration.start("windy",["partner1"]);
 G.state.roster[0].bag.push("tm:gust");
 const choice=T.demoFind({actions:2,party:[]});assert.notEqual(choice,"tm:gust");
});

test("original reference IDs cannot be learned or equipped; old history survives restoration",()=>{
 const {G}=boot(),T=G.techniques,u=G.state.roster[0];
 const id=Object.keys(T.imported.moves).find(key=>!T.executable(key));
 assert.ok(id);
 const oldMoves=[...u.moves];assert.match(T.learn(u,id),/구현되지 않은/);
 assert.ok(!u.learnedMoves.includes(id));assert.match(T.equip(u,id,0),/구현되지 않은/);
 const snapshot=JSON.parse(JSON.stringify(G.saveGame.snapshot()));
 snapshot.roster[0].learnedMoves.push(id);
 assert.equal(G.saveGame.restore(snapshot),true);
 assert.ok(G.state.roster[0].learnedMoves.includes(id));
 assert.ok(!T.availableMoves(G.state.roster[0]).includes(id));
 assert.deepEqual([...G.state.roster[0].moves],oldMoves);
});

test("initial acquisition learns all eligible ancestor tables, evolution retains history, and future ancestor levels are not retroactive",()=>{
 const {G}=boot(),T=G.techniques;
 const p=G.Pokemon.create({id:"early",species:"ivysaur",level:16});
 assert.deepEqual([...p.learnedMoves].sort(),["QM010301","QM120301","SM010103","SM120101"].sort());
 const high=G.Pokemon.create({id:"high",species:"venusaur",level:30});
 for(const id of ["QM010301","QM120301","SM010103","SM120101","SM010101","SM010102"])assert.ok(high.learnedMoves.includes(id));
 assert.equal(high.learnedMoves.filter(x=>x==="SM120101").length,1);
 p.level=20;T.onLevel(p);assert.ok(!p.learnedMoves.includes("SM010101"));
 assert.equal(T.equip(p,"QM120301",0),null);assert.equal(T.evolve(p,"venusaur"),null);
 assert.ok(p.learnedMoves.includes("SM010103"));assert.equal(p.moves[0],"QM120301");assert.ok(!p.learnedMoves.includes("SM010102"));
 p.level=25;T.onLevel(p);assert.ok(p.learnedMoves.includes("SM010102"));
});
test("form-only moves obey level, do not enter history, auto-unequip on return and never auto-restore",()=>{
 const {G}=boot(),T=G.techniques,p=G.Pokemon.create({id:"form",species:"venusaur",level:24});
 assert.equal(T.equip(p,"QM010104",0),"습득하지 않은 기술입니다.");
 assert.equal(T.changeForm(p,"mega"),null);
 assert.ok(T.availableMoves(p).includes("QM010104"));assert.ok(!T.availableMoves(p).includes("SM010106"));
 assert.ok(!p.learnedMoves.includes("QM010104"));assert.ok(T.availableMoves(p).includes("SM010103"));
 assert.equal(T.equip(p,"QM010104",0),null);assert.equal(T.equip(p,"SM010103",1),null);
 p.level=25;T.onLevel(p);assert.ok(T.availableMoves(p).includes("SM010106"));assert.ok(p.learnedMoves.includes("SM010102"));
 assert.equal(T.changeForm(p,"normal"),null);assert.deepEqual([...p.moves],[null,"SM010103"]);
 assert.ok(!T.availableMoves(p).includes("QM010104"));assert.equal(T.changeForm(p,"mega"),null);
 assert.deepEqual([...p.moves],[null,"SM010103"]);
});
test("form-only move does not become permanent through save/load and round snapshot is invalidated",()=>{
 const {G}=boot(),T=G.techniques;
 const p=G.Pokemon.create({id:"form",species:"venusaur",level:30});
 G.state.roster[0]=p;T.changeForm(p,"mega");T.equip(p,"QM010104",0);
 const saved=JSON.parse(JSON.stringify(G.saveGame.snapshot()));assert.equal(G.saveGame.restore(saved),true);
 const restored=G.state.roster[0];assert.equal(restored.form,"mega");assert.equal(restored.moves[0],"QM010104");
 assert.ok(!restored.learnedMoves.includes("QM010104"));
 G.exploration.start("windy",[restored.id]);const exp=G.state.regions.windy;G.combat.start(exp);
 assert.equal(exp.plans.get(restored).moveId,"QM010104");T.changeForm(restored,"normal");
 assert.equal(exp.plans.get(restored),null);assert.equal(exp.roundMoves.get(restored)[0],null);
 assert.equal(restored.moves.length,0);assert.ok(!T.availableMoves(restored).includes("QM010104"));
});
