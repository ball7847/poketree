/* National catalog is the source of species data.
 * Per-field provenance and unverified status are kept in data/provenance.js.
 * Demo encounter weights and the initial party remain in game/data.js.
 * Approved PokeTree overlays do not mutate the original catalog.
 */
const cosplayForms=["rock-star","belle","pop-star","phd","libre","cosplay"];
const cosplayAbility=Object.freeze([{id:"lightning-rod",hidden:false,slot:1}]);
const applyCosplayAbilities=species=>({
  ...species,
  forms:{
    ...species.forms,
    ...Object.fromEntries(cosplayForms.map(id=>[
      id,{...species.forms[id],abilities:cosplayAbility}
    ]))
  }
});
// Approved overrides are separate from the pinned source catalog.
const grassStarterAbilities=Object.freeze([
  {id:"overgrow",hidden:false,slot:1},{id:"chlorophyll",hidden:true,slot:3}
]);
const grassStarterForms={
  bulbasaur:{normal:[64,[45,49,49,65,65,45],"이상해씨"]},
  ivysaur:{normal:[142,[60,62,63,80,80,60],"이상해풀"]},
  venusaur:{
    normal:[236,[80,82,83,100,100,80],"이상해꽃"],
    mega:[281,[80,100,123,122,120,80],"메가이상해꽃"],
    gmax:[236,[160,82,93,100,110,80],"거다이맥스 이상해꽃"]
  }
};
const familyStats=["hp","attack","defense","spAttack","spDefense","speed"];
const approvedForms=(id,species)=>{
  const rows=grassStarterForms[id];
  if(!rows)return species;
  return {...species,genderRate:1,growth:"medium-slow",baseExp:rows.normal[0],
    forms: Object.fromEntries(Object.entries(rows).map(([form,[baseExp,stats,name]])=>[form,{
      ...species.forms[form],name,baseExp,approved:true,replaceAbility:form==="mega"?"thick-fat":null,weight:333,types:["grass","poison"],
      base:Object.fromEntries(familyStats.map((key,index)=>[key,stats[index]])),
      abilities:form==="mega"?[{id:"thick-fat",hidden:false,slot:1}]:grassStarterAbilities
    }]))
  };
};
window.POKE_FAMILIES=Object.freeze({
  bulbasaur:{base:"bulbasaur",evolutions:{bulbasaur:{to:"ivysaur",level:16},ivysaur:{to:"venusaur",level:32}},
    forms:{venusaur:{mega:"venusaurite",gmax:"max-soup"}}}
});
window.POKE_ABILITIES=Object.freeze({
  overgrow:{name:"심록",damage:{role:"attacker",types:["grass"],maxHpRatio:[1,3],multiplier:1.5}},
  chlorophyll:{name:"엽록소",speed:{weather:"sun",multiplier:2}},
  "thick-fat":{name:"두꺼운지방",damage:{role:"defender",types:["fire","ice"],multiplier:.5}}
});
window.POKE_SPECIES=Object.freeze(Object.fromEntries(
  Object.entries(window.POKE_NATIONAL_CATALOG.species).map(([id,species])=>[
    id,id==="pikachu"?applyCosplayAbilities(species):approvedForms(id,species)
  ])
));
