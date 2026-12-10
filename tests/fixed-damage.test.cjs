const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
function boot(){
 const ctx={window:{},performance:{now:()=>0},Date,console,Set,Map,Math};
 const cx=vm.createContext(ctx);
 for(const p of ["data/national-catalog.js","data/species.js","data/provenance.js","data/natures.js","data/type-chart.js","data.js","engine/move-tags.js","data/moves.js","data/imported-techniques.js","data/techniques.js","data/tools.js","engine/experience.js","engine/pokemon.js","engine/damage.js","engine/battle-status.js","engine/core.js","engine/techniques.js","engine/regions.js","engine/tools.js","engine/save.js","engine/battle-experience.js","engine/targeting.js","engine/move-effects.js","engine/combat.js","engine/exploration.js"])
  {vm.runInContext(fs.readFileSync(path.join(__dirname,"../game",p),"utf8"),cx,{filename:p});if(p==="engine/core.js")require("./fixtures/legacy-party.cjs")(cx.window.PokeTree);}
 return {G:ctx.window.PokeTree,W:ctx.window};
}
const raw={name:"test-only",type:"normal",category:"physical",damageType:"fixed",power:null,accuracy:100,tags:["단일-적1체"],fixedDamage:{source:"constant",amount:50}};
function pair(G){
 const a=G.Pokemon.create({id:"a",species:"eevee",level:50,side:"ally"});
 const b=G.Pokemon.create({id:"b",species:"gastly",level:50,side:"enemy"});
 b.hp=b.maxHp=200;
 return [a,b];
}
test("fixed damage ignores immunity, stats, ranks, weather, critical and RNG",()=>{
 const {G,W}=boot(),D=W.PokeDamage,[a,b]=pair(G);
 assert.equal(D.effectiveness("normal",b),0);
 const move=W.PokeMoveTags.registry({SM010199:raw}).SM010199;
 a.attack=1;b.defense=9999;W.PokeBattleStatus.rank(a,"attack",-6);W.PokeBattleStatus.rank(b,"defense",6);
 W.PokeBattleStatus.inflict(a,"burn");
 const result=D.roll(a,b,{move:{...move,criticalAlways:true},rng:()=>{throw Error("unexpected RNG");},weather:{kind:"sun"},terrain:{kind:"misty"}});
 assert.equal(result.damage,50);assert.equal(result.damageType,"fixed");assert.equal(result.critical,false);assert.equal(result.random,null);assert.equal(result.effectiveness,1);assert.equal(result.stab,1);
 assert.equal(D.compute(a,b,{move,random:85,critical:true,rankAttack:6,rankDefense:-6}).damage,50);
 assert.equal(W.PokeTargeting.points(a,move,b),0);
 assert.equal(Object.keys(W.POKE_MOVES).length,113);
});
test("fixed formula sources are explicit, ratio floors and minimum is opt-in",()=>{
 const {G,W}=boot(),D=W.PokeDamage,[a,b]=pair(G);
 b.hp=101;
 for(const [spec,value] of [[{source:"attackerLevel",numerator:1,denominator:1},50],[{source:"targetHp",numerator:1,denominator:2},50],[{source:"targetMaxHp",numerator:1,denominator:8},25],[{source:"targetHp",numerator:0,denominator:1},0],[{source:"targetHp",numerator:0,denominator:1,minimum:1},1]]){
   const move=W.PokeMoveTags.compile({...raw,fixedDamage:spec});
   assert.equal(D.compute(a,b,{move}).damage,value);
 }
});
test("category and damage type are independent and invalid fixed definitions rejected",()=>{
 const {G,W}=boot(),T=W.PokeMoveTags,D=W.PokeDamage,[a,b]=pair(G);
 const ordinary={name:"test-only",type:"normal",category:"physical",power:40,accuracy:100,tags:["단일-적1체"]};
 assert.equal(T.compile(ordinary).damageType,"physical");
 const special=T.compile({...ordinary,damageType:"special"});
 assert.equal(special.category,"physical");assert.equal(D.compute(a,b,{move:special}).damageType,"special");
 for(const bad of [{...raw,power:40},{...raw,fixedDamage:undefined},{...raw,fixedDamage:{source:"constant",amount:-1}},{...raw,fixedDamage:{source:"targetHp",numerator:1,denominator:0}},{...raw,tags:["단일-적1체","급소"],critical:{mode:"always"}},{...raw,damageType:"physical"},{...ordinary,damageType:"unknown"}])
   assert.throws(()=>T.compile(bad),/기술 태그 오류/);
 const rank=T.compile({name:"test",type:"normal",category:"status",power:null,accuracy:null,tags:["랭크업","자신"],rank:{attack:1}});
 assert.equal(Object.hasOwn(rank,"damageType"),false);
});
test("fixed move respects accuracy and existing action blocking, PP and faint callback",()=>{
 const {G,W}=boot(),[a,b]=pair(G),M=W.PokeMoveEffects,T=W.PokeMoveTags;
 const exp={id:"test",party:[a],enemies:[b],logs:[],terrain:null,weather:null};
 const move=T.registry({SM010199:raw}).SM010199;
 const faint=[];const execute=m=>{a.pp=100;return M.execute(exp,a,{move:m,targetId:b.id},(u,award)=>faint.push([u.id,award]));};
 const old=Math.random;
 try{
  Math.random=()=>.99;execute({...move,accuracy:1});assert.equal(b.hp,200);assert.equal(a.pp,0);
  exp.terrain={kind:"psychic"};Math.random=()=>0;execute({...move,priority:1});assert.equal(b.hp,200);
  exp.terrain=null;b.hp=30;execute(move);assert.equal(b.hp,0);assert.equal(a.pp,0);assert.deepEqual(faint,[["b",true]]);
 }finally{Math.random=old;}
});
test("existing status damage retains exact ratios and status eligibility",()=>{
 const {G,W}=boot(),[a,b]=pair(G),S=W.PokeBattleStatus;
 a.hp=a.maxHp=160;
 assert.equal(S.inflict(b,"poison"),false);
 assert.equal(S.inflict(a,"toxic"),true);
 assert.equal(S.afterAction(a),10);assert.equal(S.afterAction(a),20);
 a.battleStatus.major={kind:"burn",counter:0};assert.equal(S.afterAction(a),10);
 a.battleStatus.major={kind:"poison",counter:0};assert.equal(S.afterAction(a),20);
});
