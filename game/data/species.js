/* National catalog is the source of species data.
 * Per-field provenance and unverified status are kept in data/provenance.js.
 * Demo encounter weights and old party reference remain in game/data.js; new roster starts empty.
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
const fireStarterAbilities=Object.freeze([{id:"blaze",hidden:false,slot:1},{id:"solar-power",hidden:true,slot:3}]);
const fireStarterForms={
 charmander:{normal:[62,[39,52,43,60,50,65],"파이리",["fire"]]},
 charmeleon:{normal:[142,[58,64,58,80,65,80],"리자드",["fire"]]},
 charizard:{
 normal:[267,[78,84,78,109,85,100],"리자몽",["fire","flying"]],
 "mega-x":[285,[78,130,111,130,85,100],"메가리자몽X",["fire","dragon"],"tough-claws"],
 "mega-y":[285,[78,104,78,159,115,100],"메가리자몽Y",["fire","flying"],"drought"],
 gmax:[267,[156,84,89,109,96,100],"거다이맥스 리자몽",["fire","flying"]]
 }};
const waterStarterAbilities=Object.freeze([{id:"torrent",hidden:false,slot:1},{id:"rain-dish",hidden:true,slot:3}]);
const waterStarterForms={
 squirtle:{normal:[63,[44,48,65,50,64,43],"꼬부기",["water"]]},
 wartortle:{normal:[142,[59,63,80,65,80,58],"어니부기",["water"]]},
 blastoise:{
  normal:[239,[79,83,100,85,105,78],"거북왕",["water"]],
  mega:[284,[79,103,120,135,115,78],"메가거북왕",["water","steel"],"mega-launcher"],
  gmax:[239,[158,83,110,85,116,78],"거다이맥스 거북왕",["water"]]
 }
};
const familyStats=["hp","attack","defense","spAttack","spDefense","speed"];
const approvedForms=(id,species)=>{
  const rows=grassStarterForms[id]||fireStarterForms[id]||waterStarterForms[id];
  if(!rows)return species;
  return {...species,genderRate:1,growth:"medium-slow",baseExp:rows.normal[0],
    forms: Object.fromEntries(Object.entries(rows).map(([form,[baseExp,stats,name,types,replacement]])=>[form,{
      ...species.forms[form],name,baseExp,approved:true,replaceAbility:replacement||(form==="mega"?"thick-fat":null),weight:333,types:types||["grass","poison"],
      base:Object.fromEntries(familyStats.map((key,index)=>[key,stats[index]])),
      abilities:replacement?[{id:replacement,hidden:false,slot:1}]:form==="mega"?[{id:"thick-fat",hidden:false,slot:1}]:rows===waterStarterForms[id]?waterStarterAbilities:types?fireStarterAbilities:grassStarterAbilities
    }]))
  };
};
const pidgeyAbilities=Object.freeze([{id:"keen-eye",hidden:false,slot:1},{id:"big-pecks",hidden:true,slot:3}]);
const pidgeyStats={
 pidgey:{normal:[50,[40,45,40,35,35,56],"구구"]},
 pidgeotto:{normal:[122,[63,60,55,50,50,71],"피죤"]},
 pidgeot:{normal:[216,[83,80,75,70,70,101],"피죤투"],mega:[261,[83,80,80,135,80,121],"메가피죤투"]}
};
function approvedPidgey(id,species){
 const rows=pidgeyStats[id];if(!rows)return species;
 return {...species,genderRate:4,growth:"medium-slow",baseExp:rows.normal[0],forms:{
 ...species.forms,...Object.fromEntries(Object.entries(rows).map(([form,[baseExp,stats,name]])=>[form,{
 ...species.forms[form],name,baseExp,approved:true,weight:5000,types:["normal","flying"],
 base:Object.fromEntries(familyStats.map((key,index)=>[key,stats[index]])),
 abilities:form==="mega"?[{id:"no-guard",hidden:false,slot:1}]:pidgeyAbilities,
 ...(form==="mega"?{replaceAbility:"no-guard"}:{})
 }]))
 }};
}
const caterpieFamilies={
 caterpie:{normal:[39,[45,30,35,20,20,45],"캐터피",["bug"]]},
 metapod:{normal:[72,[50,20,55,25,25,30],"단데기",["bug"]]},
 butterfree:{normal:[178,[60,45,50,90,80,70],"버터플",["bug","flying"]],gmax:[178,[120,45,70,90,100,70],"거다이맥스 버터플",["bug","flying"]]}
};
const caterpieAbilities=Object.freeze([{id:"shield-dust",hidden:false,slot:1},{id:"swarm",hidden:true,slot:3}]);
const metapodAbilities=Object.freeze([{id:"shed-skin",hidden:false,slot:1},{id:"swarm",hidden:true,slot:3}]);
const butterfreeAbilities=Object.freeze([{id:"compound-eyes",hidden:false,slot:1},{id:"tinted-lens",hidden:true,slot:3}]);
function approvedCaterpie(id,species){
 const rows=caterpieFamilies[id];if(!rows)return species;
 const abilities=id==="caterpie"?caterpieAbilities:id==="metapod"?metapodAbilities:butterfreeAbilities;
 return {...species,genderRate:4,growth:"medium-fast",baseExp:rows.normal[0],forms:{
  ...species.forms,...Object.fromEntries(Object.entries(rows).map(([form,[baseExp,stats,name,types]])=>[form,{
   ...species.forms[form],name,baseExp,approved:true,weight:2000,types,
   base:Object.fromEntries(familyStats.map((key,index)=>[key,stats[index]])),abilities
  }]))
 }};
}
const weedleForms={
 weedle:{normal:[39,[40,35,30,20,20,50],"뿔충이"]},
 kakuna:{normal:[72,[45,25,50,25,25,35],"딱충이"]},
 beedrill:{normal:[178,[65,90,40,45,80,75],"독침붕"],mega:[223,[65,150,40,15,80,145],"메가독침붕"]}
};
const weedleAbilities={
 weedle:Object.freeze([{id:"shield-dust",hidden:false,slot:1},{id:"swarm",hidden:true,slot:3}]),
 kakuna:Object.freeze([{id:"shed-skin",hidden:false,slot:1},{id:"swarm",hidden:true,slot:3}]),
 beedrill:Object.freeze([{id:"swarm",hidden:false,slot:1},{id:"sniper",hidden:true,slot:3}])
};
function approvedWeedle(id,species){
 const rows=weedleForms[id];if(!rows)return species;
 return {...species,genderRate:4,growth:"medium-fast",baseExp:rows.normal[0],forms:{
  ...species.forms,...Object.fromEntries(Object.entries(rows).map(([form,[baseExp,stats,name]])=>[form,{
   ...species.forms[form],name,baseExp,approved:true,weight:2000,types:["bug","poison"],
   base:Object.fromEntries(familyStats.map((key,index)=>[key,stats[index]])),
   abilities:form==="mega"?[{id:"adaptability",hidden:false,slot:1}]:weedleAbilities[id],
   ...(form==="mega"?{replaceAbility:"adaptability",exclusiveAbility:true}:{})
  }]))
 }};
}

const pikachuStats={
  pichu:{normal:[41,[20,40,15,35,35,60],"피츄",["electric"]]},
  pikachu:{normal:[112,[35,55,40,50,50,90],"피카츄",["electric"]],
    gmax:[112,[250,55,65,50,75,90],"거다이맥스 피카츄",["electric"]]},
  raichu:{normal:[243,[60,90,55,90,80,110],"라이츄",["electric"]],
    alola:[243,[60,85,50,95,85,110],"알로라 라이츄",["electric","psychic"]],
    "mega-x":[288,[60,135,95,90,95,110],"메가라이츄X",["electric"]],
    "mega-y":[288,[60,100,55,160,80,130],"메가라이츄Y",["electric"]]}
};
const pikachuAbilities=[{id:"static",hidden:false,slot:1},{id:"lightning-rod",hidden:true,slot:3}];
function approvedPikachu(id,species){
 const rows=pikachuStats[id];if(!rows)return species;
 return {...species,genderRate:4,growth:"medium-fast",baseExp:rows.normal[0],
  forms:{...species.forms,...Object.fromEntries(Object.entries(rows).map(([form,[exp,stats,name,types]])=>[form,{
   ...species.forms[form],name,baseExp:exp,approved:true,weight:333,types,
   base:Object.fromEntries(familyStats.map((key,index)=>[key,stats[index]])),
   abilities:form==="alola"?[{id:"surge-surfer",hidden:false,slot:1}]:form==="mega-x"?[{id:"electric-surge",hidden:false,slot:1}]:
    form==="mega-y"?[{id:"no-guard",hidden:false,slot:1}]:pikachuAbilities,
   ...(["mega-x","mega-y","alola"].includes(form)?{replaceAbility:form==="mega-x"?"electric-surge":form==="mega-y"?"no-guard":"surge-surfer",exclusiveAbility:true}:{})
  }]))}
 };
}

// User-approved Eevee family: source catalog is deliberately left untouched.
const eeveeRows={
 eevee:{normal:[65,[55,55,50,45,65,55],"이브이","normal"],gmax:[65,[255,55,50,45,65,55],"거다이맥스 이브이","normal"]},
 vaporeon:{normal:[184,[130,65,60,110,95,65],"샤미드","water"]},
 jolteon:{normal:[184,[65,65,60,110,95,130],"쥬피썬더","electric"]},
 flareon:{normal:[184,[65,130,60,95,110,65],"부스터","fire"]},
 espeon:{normal:[184,[65,65,60,130,95,110],"에브이","psychic"]},
 umbreon:{normal:[184,[95,65,110,60,130,65],"블래키","dark"]},
 leafeon:{normal:[184,[65,110,130,60,65,95],"리피아","grass"]},
 glaceon:{normal:[184,[65,60,110,130,95,65],"글레이시아","ice"]},
 sylveon:{normal:[184,[95,65,65,110,130,60],"님피아","fairy"]}
};
const eeveeAbilities={
 eevee:["adaptability","normalize"],
 vaporeon:["water-absorb","hydration"],jolteon:["volt-absorb","quick-feet"],
 flareon:["flash-fire","guts"],espeon:["synchronize","magic-bounce"],
 umbreon:["synchronize","inner-focus"],leafeon:["leaf-guard","chlorophyll"],
 glaceon:["snow-cloak","ice-body"],sylveon:["cute-charm","pixilate"]
};
function approvedEevee(id,species){
 const rows=eeveeRows[id];if(!rows)return species;
 const slots=eeveeAbilities[id].map((ability,i)=>({id:ability,hidden:i===1,slot:i===1?3:1}));
 return {...species,genderRate:1,growth:"medium-fast",baseExp:rows.normal[0],
  forms:{...species.forms,...Object.fromEntries(Object.entries(rows).map(([form,[baseExp,stats,name,type]])=>[form,{
   ...species.forms[form],name,baseExp,approved:true,types:[type],
   base:Object.fromEntries(familyStats.map((key,i)=>[key,stats[i]])),abilities:slots
  }]))}
 };
}
const rattataAbilities=Object.freeze([{id:"guts",hidden:false,slot:1},{id:"hustle",hidden:false,slot:2}]);
window.POKE_FAMILIES=Object.freeze({
  eevee:{base:"eevee",evolutions:{},itemEvolutions:{eevee:[{to:"vaporeon",item:"water-stone"},{to:"jolteon",item:"thunder-stone"},{to:"flareon",item:"fire-stone"},{to:"espeon",item:"sun-stone"},{to:"umbreon",item:"moon-stone"},{to:"leafeon",item:"leaf-stone"},{to:"glaceon",item:"ice-stone"},{to:"sylveon",item:"dawn-stone"}]},forms:{eevee:{gmax:"max-soup"}}},
  pikachu:{base:"pichu",evolutions:{pichu:{to:"pikachu",level:10}},itemEvolutions:{pikachu:[{to:"raichu",item:"thunder-stone"},{to:"raichu",form:"alola",item:"pancake"}]},forms:{pikachu:{gmax:"max-soup"},raichu:{"mega-x":"raichunite-x","mega-y":"raichunite-y"}}},
  weedle:{base:"weedle",evolutions:{weedle:{to:"kakuna",level:7},kakuna:{to:"beedrill",level:10}},forms:{beedrill:{mega:"beedrillite"}}},
  caterpie:{base:"caterpie",evolutions:{caterpie:{to:"metapod",level:7},metapod:{to:"butterfree",level:10}},forms:{butterfree:{gmax:"max-soup"}}},
  pidgey:{base:"pidgey",evolutions:{pidgey:{to:"pidgeotto",level:18},pidgeotto:{to:"pidgeot",level:36}},forms:{pidgeot:{mega:"pidgeotite"}}},
  rattata:{base:"rattata",evolutions:{rattata:{to:"raticate",level:20}},forms:{}},
  bulbasaur:{base:"bulbasaur",evolutions:{bulbasaur:{to:"ivysaur",level:16},ivysaur:{to:"venusaur",level:32}},
    forms:{venusaur:{mega:"venusaurite",gmax:"max-soup"}}},
  charmander:{base:"charmander",evolutions:{charmander:{to:"charmeleon",level:16},charmeleon:{to:"charizard",level:36}},forms:{charizard:{"mega-x":"charizardite-x","mega-y":"charizardite-y",gmax:"max-soup"}}},
  squirtle:{base:"squirtle",evolutions:{squirtle:{to:"wartortle",level:16},wartortle:{to:"blastoise",level:36}},forms:{blastoise:{mega:"blastoisinite",gmax:"max-soup"}}}
});
window.POKE_FAMILY_RETURN_ITEMS=Object.freeze({...window.POKE_FAMILY_RETURN_ITEMS,eevee:{gmax:"white-mochi"}});
window.POKE_ABILITIES=Object.freeze({
  static:{name:"정전기"},
  "lightning-rod":{name:"피뢰침"},
  "surge-surfer":{name:"서핑테일",speed:{terrain:"electric",multiplier:2}},
  "electric-surge":{name:"일렉트릭메이커",startTerrain:{kind:"electric",remaining:5}},
  sniper:{name:"스나이퍼",criticalDamageMultiplier:1.5},
  adaptability:{name:"적응력",stabMultiplier:2},
  normalize:{name:"노말스킨"},
  "water-absorb":{name:"저수"},hydration:{name:"촉촉바디"},
  "volt-absorb":{name:"축전"},"quick-feet":{name:"속보"},
  "flash-fire":{name:"타오르는불꽃"},synchronize:{name:"싱크로"},
  "magic-bounce":{name:"매직미러"},"inner-focus":{name:"정신력"},
  "leaf-guard":{name:"리프가드"},"snow-cloak":{name:"눈숨기"},
  "ice-body":{name:"아이스바디",healing:{weather:"snow",denominator:16}},"cute-charm":{name:"헤롱헤롱바디"},
  pixilate:{name:"페어리스킨"},
  "shield-dust":{name:"인분"},
  "shed-skin":{name:"탈피",cureMajorChance:30},
  "compound-eyes":{name:"복안",accuracyMultiplier:1.3},
  "tinted-lens":{name:"색안경",resistedDamageMultiplier:2},
  swarm:{name:"벌레의알림",damage:{role:"attacker",types:["bug"],maxHpRatio:[1,3],multiplier:1.5}},
  "keen-eye":{name:"날카로운눈"},
  "big-pecks":{name:"부풀린가슴"},
  "no-guard":{name:"노가드"},
  guts:{name:"근성"},
  hustle:{name:"의욕"},
  overgrow:{name:"심록",damage:{role:"attacker",types:["grass"],maxHpRatio:[1,3],multiplier:1.5}},
  chlorophyll:{name:"엽록소",speed:{weather:"sun",multiplier:2}},
  blaze:{name:"맹화",damage:{role:"attacker",types:["fire"],maxHpRatio:[1,3],multiplier:1.5}},
  "solar-power":{name:"선파워",specialAttack:{weather:"sun",multiplier:1.5},residual:{weather:"sun",denominator:8}},
  "tough-claws":{name:"단단한발톱",damage:{role:"attacker",tag:"접촉",multiplier:1.3}},
  drought:{name:"가뭄",startWeather:{kind:"sun",remaining:5}},
  "thick-fat":{name:"두꺼운지방",damage:{role:"defender",types:["fire","ice"],multiplier:.5}},
  torrent:{name:"급류",damage:{role:"attacker",types:["water"],maxHpRatio:[1,3],multiplier:1.5}},
  "rain-dish":{name:"젖은접시",healing:{weather:"rain",denominator:16}},
  "mega-launcher":{name:"메가런처",damage:{role:"attacker",tag:"파동",multiplier:1.5}}
});
window.POKE_SPECIES=Object.freeze(Object.fromEntries(
  Object.entries(window.POKE_NATIONAL_CATALOG.species).map(([id,species])=>[
    id,["rattata","raticate"].includes(id)?{...species,forms:{...species.forms,normal:{...species.forms.normal,abilities:rattataAbilities,approved:true}}}:pidgeyStats[id]?approvedPidgey(id,species):caterpieFamilies[id]?approvedCaterpie(id,species):weedleForms[id]?approvedWeedle(id,species):pikachuStats[id]?approvedPikachu(id,id==="pikachu"?applyCosplayAbilities(species):species):eeveeRows[id]?approvedEevee(id,species):approvedForms(id,species)
  ])
));
