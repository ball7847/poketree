/* Arcewood blessings and account-wide permanent AP upgrades. */
(()=>{
"use strict";
const G=window.PokeTree,P=G.Pokemon,S=G.state;
const limits={limit:91,guard:91,learning:96},names={limit:"한계돌파",guard:"축복의 가호",learning:"조기학습"};
const bonus=(kind,level)=>level===0?0:kind==="learning"?18+2*level:9+level;
const count=u=>u.blessings??0;
const baseBonus=u=>count(u)*bonus("guard",S.apUpgrades.guard);
const maxLevel=u=>100+count(u)*bonus("limit",S.apUpgrades.limit);
const experienceMultiplier=u=>1+count(u)*bonus("learning",S.apUpgrades.learning)/100;
const required=u=>100+10*count(u),nextReward=u=>count(u)===0?3:count(u)===1?2:1;
function recompute(u,full=false){
 const lost=Math.max(0,(u.maxHp??0)-(u.hp??0));
 const stats=G.tools?.modifiedStats(u,P.stats(u))||P.stats(u);
 Object.assign(u,stats);u.maxHp=stats.hp;u.hp=full?u.maxHp:Math.max(0,Math.min(u.maxHp,u.maxHp-lost));
}
function canBless(u){
 if(!u||!S.roster.includes(u))return "보유 포켓몬만 축복할 수 있습니다.";
 if(u.expedition!==null)return "탐험·전투 중에는 축복할 수 없습니다.";
 if(u.level<required(u))return "축복에 필요한 레벨이 부족합니다.";
 return null;
}
function bless(u){
 const error=canBless(u);if(error)return error;
 const base=G.progression.eggBase(u.species);
 if(!base||!G.db.species[base]?.forms?.normal)return "기본 진화체 정보가 없습니다.";
 return G.batchChanges(()=>{
  const reward=nextReward(u);u.blessings=count(u)+1;
  u.species=base;u.form="normal";u.level=1;u.experience=0;
  u.ev=Object.fromEntries(P.keys.map(key=>[key,0]));
  u.learnedMoves=[];u.moves=[];u.pp=0;u.normalAttackCount=0;
  u.evolutionPending=null;u.evolutionLostHp=null;u.name=P.named(u);
  if(u.abilitySlots.length<2){
   const second=G.db.species[base].forms.normal.abilities.find(a=>!u.abilitySlots.includes(a.id));
   if(second)u.abilitySlots.push(second.id);
  }
  G.techniques.initialize(u,{acquisition:true});recompute(u,true);S.ap+=reward;
  G.progression.registerDex(u,"owned");
  G.notification(u.name+" 축복 "+u.blessings+"회 · AP +"+reward);
  G.change("blessing");G.change("roster");G.change("progression");
  return null;
 });
}
function upgrade(kind){
 if(!Object.hasOwn(limits,kind))return "존재하지 않는 강화입니다.";
 const lvl=S.apUpgrades[kind];if(lvl>=limits[kind])return "최대 강화 레벨입니다.";
 const price=lvl+1;if(S.ap<price)return "AP가 부족합니다.";
 return G.batchChanges(()=>{
  S.ap-=price;S.apUpgrades[kind]++;
  for(const u of S.roster)recompute(u);
  G.change("blessing");G.change("roster");return null;
 });
}
function eggUnlocked(species){
 const base=G.progression.eggBase(species);
 return S.roster.some(u=>G.progression.eggBase(u.species)===base&&count(u)>=3);
}
function setEggEnabled(species,enabled){
 const base=G.progression.eggBase(species);
 if(!base||!eggUnlocked(base))return "해당 계열의 축복 3회 달성이 필요합니다.";
 S.eggOptOut=S.eggOptOut.filter(id=>id!==base);
 if(!enabled)S.eggOptOut.push(base);
 G.change("blessing");G.change("progression");return null;
}
function prepareRestore(raw){
 const ap=raw.ap??0,upgrades=raw.apUpgrades??{},eggOptOut=raw.eggOptOut??[];
 if(!Number.isSafeInteger(ap)||ap<0||!Array.isArray(eggOptOut)||new Set(eggOptOut).size!==eggOptOut.length)
  throw Error("AP 저장 데이터 오류");
 const apUpgrades={};
 for(const [key,max] of Object.entries(limits)){
  const level=upgrades[key]??0;
  if(!Number.isSafeInteger(level)||level<0||level>max)throw Error("AP 강화 저장 오류");
  apUpgrades[key]=level;
 }
 if(eggOptOut.some(id=>typeof id!=="string"||!G.db.species[id]?.forms?.normal||
    G.progression.eggBase(id)!==id||!raw.roster.some(u=>G.progression.eggBase(u.species)===id&&(u.blessings??0)>=3)))
  throw Error("알 제외 저장 오류");
 return {ap,apUpgrades,eggOptOut:[...eggOptOut]};
}
G.blessing=Object.freeze({limits,names,bonus,baseBonus,maxLevel,experienceMultiplier,required,nextReward,recompute,canBless,bless,upgrade,eggUnlocked,setEggEnabled,prepareRestore});
})();
