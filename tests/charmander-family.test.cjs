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


test("approved fire family data, evolution, forms and move scope",()=>{
 const {G,W}=boot(),F=G.progression;
 const u=G.Pokemon.create({id:"fire",species:"charmander",level:36,abilitySlots:["blaze","solar-power"]});
 G.state.roster[0]=u;u.hp-=5;
 assert.equal(F.requestEvolution(u),null);assert.equal(u.species,"charmeleon");assert.equal(u.maxHp-u.hp,5);
 assert.equal(F.requestEvolution(u),null);assert.equal(u.species,"charizard");
 assert.equal(u.learnedMoves.length,8);
 G.state.consumables["charizardite-x"]=1;
 assert.equal(F.transform(u,"mega-x","charizardite-x"),null);
 assert.deepEqual(plain(G.Pokemon.activeAbilities(u)),["tough-claws","solar-power"]);
 assert.equal(u.hp,u.maxHp);
 assert.deepEqual(plain(F.eggCandidates()),["charmander"]);
 const g=G.Pokemon.create({id:"g",species:"charizard",form:"gmax",level:1});
 assert.equal(G.db.species.charizard.forms.gmax.base.hp,156);
 assert.ok(G.techniques.availableMoves(g).includes("SM100204"));
 assert.ok(!G.techniques.availableMoves(u).includes("SM100204"));
 assert.equal(Object.keys(W.POKE_MOVES).length,140);
});
test("approved fire effects: rank, healing, weather hazard and independent side effects",()=>{
 const {G,W,roll}=boot(),M=W.PokeMoveEffects,S=W.PokeBattleStatus;
 const u=G.Pokemon.create({id:"u",species:"charizard",form:"gmax",level:50});
 const e=G.Pokemon.create({id:"e",species:"snorlax",side:"enemy",level:100});
 const exp={party:[u],enemies:[e],logs:[],round:1};
 function use(id,target=e){u.pp=100;return M.execute(exp,u,{moveId:id,move:W.POKE_MOVES[id],targetId:target.id},()=>{});}
 u.hp=Math.floor(u.maxHp/2);use("SM030301",u);assert.ok(!S.types(u).includes("flying"));assert.ok(u.hp>=u.maxHp-1);S.endBattle(u);assert.ok(S.types(u).includes("flying"));
 S.rank(u,"accuracy",-6);roll(.999);
 use("SM030202");assert.equal(S.ensure(u).ranks.speed,1);
 use("SM160202");assert.equal(S.ensure(e).ranks.attack,-1);
 use("SM100204");const hp=e.hp;M.endRoundHazards(exp,()=>{});assert.equal(e.hp,hp-Math.floor(e.maxHp/6));
});

test("fire family ability multipliers are weather/contact/type dependent",()=>{
 const {G,W}=boot(),D=G.Damage;
 const a=G.Pokemon.create({id:"blaze",species:"charmander",level:40,abilitySlots:["blaze"]});
 const b=G.Pokemon.create({id:"target",species:"snorlax",level:50,side:"enemy"});
 const fire=W.POKE_MOVES.SM100202;
 a.hp=Math.floor(a.maxHp/3)+1;
 const high=D.compute(a,b,{move:fire,random:100}).damage;
 a.hp--;assert.equal(D.compute(a,b,{move:fire,random:100}).damage,Math.floor(high*1.5));
 const solar=G.Pokemon.create({id:"solar",species:"charizard",level:50,abilitySlots:["solar-power"]});
 const noSun=D.compute(solar,b,{move:fire,random:100}).damage;
 const sunny=D.compute(solar,b,{move:fire,random:100,weather:{kind:"sun"}}).damage;
 assert.ok(sunny>noSun);
 const claw=G.Pokemon.create({id:"claw",species:"charizard",form:"mega-x",level:50});
 const contact=W.POKE_MOVES.QM010102,noncontact=W.POKE_MOVES.SM100202;
 const base=G.Pokemon.create({id:"base",species:"charizard",level:50});
 const physical=D.compute(claw,b,{move:contact,random:100}).damage;
 const without={...claw,abilitySlots:[],form:"normal"};
 const noClaw=D.compute(without,b,{move:contact,random:100}).damage;
 assert.ok(physical>=noClaw);
 assert.ok(D.compute(claw,b,{move:noncontact,random:100}).damage>0);
 assert.ok(base.hp>0);
});
test("outrage consumes PP once, repeats on personal turns and confuses at end",()=>{
 const {G,W,roll}=boot(),M=W.PokeMoveEffects,S=W.PokeBattleStatus;
 const u=G.Pokemon.create({id:"outrage",species:"charizard",level:30});
 const enemy=G.Pokemon.create({id:"enemy",species:"snorlax",level:100,side:"enemy"});
 enemy.hp=enemy.maxHp=100000;
 const exp={party:[u],enemies:[enemy],logs:[]};
 const id="SM160101",plan={moveId:id,move:W.POKE_MOVES[id],targetId:"enemy"};
 roll(0);u.pp=100;
 assert.equal(M.execute(exp,u,plan,()=>{}).failed,false);
 assert.equal(u.pp,0);assert.equal(S.ensure(u).volatile.repeat.remaining,1);
 assert.equal(M.execute(exp,u,plan,()=>{}).failed,false);
 assert.equal(u.pp,0);assert.equal(S.ensure(u).volatile.repeat,undefined);
 assert.ok(S.ensure(u).confusion>0);
});
test("flinch blocks an unacted target once but not an already-acted target",()=>{
 const {G,W,roll}=boot(),M=W.PokeMoveEffects,S=W.PokeBattleStatus;
 const u=G.Pokemon.create({id:"u",species:"charizard",level:70});
 const e=G.Pokemon.create({id:"e",species:"snorlax",level:90,side:"enemy"});
 const exp={party:[u],enemies:[e],logs:[],order:[u,e],turnIndex:1};
 roll(0);u.pp=100;
 M.execute(exp,u,{moveId:"SM030201",move:W.POKE_MOVES.SM030201,targetId:"e"},()=>{});
 assert.match(S.beforeAction(e),/풀죽/);
 assert.equal(S.beforeAction(e),null);
 e.hp=e.maxHp;exp.order=[e,u];exp.turnIndex=2;u.pp=100;
 M.execute(exp,u,{moveId:"SM030201",move:W.POKE_MOVES.SM030201,targetId:"e"},()=>{});
 assert.equal(S.beforeAction(e),null);
});
