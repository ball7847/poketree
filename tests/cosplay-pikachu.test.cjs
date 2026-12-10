const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
function load(){
 const ctx=vm.createContext({window:{}});
 for(const file of ["national-catalog.js","species.js"])
  vm.runInContext(fs.readFileSync(path.join(__dirname,"../game/data",file),"utf8"),ctx,{filename:file});
 return ctx.window;
}
test("ORAS Cosplay Pikachu and five costume forms all have sole regular Lightning Rod",()=>{
 const {POKE_NATIONAL_CATALOG:n,POKE_SPECIES:s}=load();
 for(const id of ["rock-star","belle","pop-star","phd","libre","cosplay"]){
  assert.deepEqual(JSON.parse(JSON.stringify(s.pikachu.forms[id].abilities)),[
   {id:"lightning-rod",hidden:false,slot:1}
  ],id);
  assert.deepEqual(JSON.parse(JSON.stringify(n.species.pikachu.forms[id].abilities)),[
   {id:"static",hidden:false,slot:1},{id:"lightning-rod",hidden:true,slot:3}
  ],"Pinned snapshot remains unmodified");
  for(const k of ["types","base","baseExp","sourcePokemonId"])
   assert.deepEqual(JSON.parse(JSON.stringify(s.pikachu.forms[id][k])),JSON.parse(JSON.stringify(n.species.pikachu.forms[id][k])),id+"/"+k);
 }
});
test("approved Pikachu overlays preserve source catalog and unrelated species",()=>{
 const {POKE_NATIONAL_CATALOG:n,POKE_SPECIES:s}=load();
 assert.equal(JSON.stringify(s.pikachu.forms.normal.abilities),JSON.stringify(n.species.pikachu.forms.normal.abilities),"ordinary Pikachu abilities must match pinned snapshot");
 assert.equal(Object.keys(s).length,1025);
 for(const [key,value] of Object.entries(n.species)){
  if(["pichu","pikachu","raichu","bulbasaur","ivysaur","venusaur","charmander","charmeleon","charizard","squirtle","wartortle","blastoise","rattata","raticate","pidgey","pidgeotto","pidgeot","caterpie","metapod","butterfree","weedle","kakuna","beedrill","eevee","vaporeon","jolteon","flareon","espeon","umbreon","leafeon","glaceon","sylveon"].includes(key))continue;
  assert.equal(JSON.stringify(s[key].forms),JSON.stringify(value.forms),key);
 }
});

test("Rattata line overlays only ordinary forms; source and Alola forms remain pinned",()=>{
 const {POKE_NATIONAL_CATALOG:n,POKE_SPECIES:s}=load();
 for(const id of ["rattata","raticate"]){
  assert.equal(JSON.stringify(s[id].forms.alola),JSON.stringify(n.species[id].forms.alola));
  assert.deepEqual(Array.from(s[id].forms.normal.abilities.map(a=>a.id)),["guts","hustle"]);
  assert.equal(n.species[id].forms.normal.abilities[0].id,"run-away");
 }
});
