/* Approved encounter-only random QM/SM equipment regression. */
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

function boot(){
  const context=vm.createContext({window:{},console,Date,Math,Map,Set,performance:{now:()=>0}});
  const html=fs.readFileSync(path.join(__dirname,"../game/index.html"),"utf8");
  for(const [,file] of html.matchAll(/src="\.\/((?:data|engine)[^"]*\.js)"/g)){
    vm.runInContext(fs.readFileSync(path.join(__dirname,"../game",file),"utf8"),context,{filename:file});
  }
  return context.window;
}
function enemy(G,config={}){
  return G.Pokemon.create({id:"foe",species:"eevee",level:100,side:"enemy",...config});
}
function pools(W,u){
  const L=W.PokeTree.techniques;
  const ids=L.availableMoves(u).filter(L.executable);
  return [0,1].map(i=>ids.filter(id=>W.PokeMoveSlots.slot(id)===i));
}
test("Enemy encounter equipment samples uniformly from eligible executable QM/SM only",()=>{
  const W=boot(),G=W.PokeTree,u=enemy(G),[quick,strong]=pools(W,u);
  assert.ok(quick.length>1&&strong.length>1);
  for(let i=0;i<quick.length;i++){
    for(let j=0;j<strong.length;j++){
      const rolls=[(i+.25)/quick.length,(j+.25)/strong.length];
      const chosen=G.techniques.equipRandomEnemy(u,()=>rolls.shift());
      assert.deepEqual(Array.from(chosen),[quick[i],strong[j]]);
      assert.equal(u.moves[0],quick[i]);assert.equal(u.moves[1],strong[j]);
    }
  }
});
test("Only currently approved level moves and form-exclusive moves enter enemy pools",()=>{
  const W=boot(),G=W.PokeTree;
  const low=enemy(G,{level:1});
  const [q,s]=pools(W,low);
  assert.ok(q.length>0);assert.equal(s.length,0);
  assert.deepEqual(Array.from(G.techniques.equipRandomEnemy(low,()=>0)),[q[0],null]);
  const gmax=enemy(G,{form:"gmax",level:1});
  const [,gs]=pools(W,gmax);
  assert.ok(gs.includes("SM010101")&&gs.includes("SM010102")&&gs.includes("SM010304"));
  assert.ok(!pools(W,low)[1].includes("SM010101"));
  assert.deepEqual(Array.from(G.techniques.equipRandomEnemy(gmax,()=>0))[1],gs[0]);
});
test("Missing QM, SM or both preserve empty slots; ally loadouts remain untouched",()=>{
  const W=boot(),G=W.PokeTree;
  const u=enemy(G,{level:1});
  u.learnedMoves=[];u.level=0; // isolated unit fixture for empty eligibility, not a valid spawned level
  assert.deepEqual(Array.from(G.techniques.equipRandomEnemy(u,()=>0)),[null,null]);
  const ally=G.Pokemon.create({id:"ally",species:"eevee",level:20});
  const old=[...ally.moves];
  assert.throws(()=>G.techniques.equipRandomEnemy(ally,()=>0),/적 전용/);
  assert.deepEqual(Array.from(ally.moves),old);
});
test("Loadout is stable during an encounter and fresh enemy creation can reroll",()=>{
  const W=boot(),G=W.PokeTree,u=enemy(G),[quick,strong]=pools(W,u);
  G.techniques.equipRandomEnemy(u,()=>0);
  const old=[...u.moves];
  u.pp=100;u.battleStatus.major={kind:"burn",counter:0};
  assert.deepEqual(Array.from(u.moves),old);
  const next=enemy(G,{id:"foe-2"});
  G.techniques.equipRandomEnemy(next,()=>.999999);
  assert.deepEqual(Array.from(next.moves),[quick.at(-1),strong.at(-1)]);
  assert.deepEqual(Array.from(u.moves),old);
});
