/* Approved level-only learning, form-scoped availability and materials.
 * Original move/level/TM tables are reference-only. */
(() => {
 "use strict";
 const G=window.PokeTree, data=window.POKE_TECH_DATA, moves=window.POKE_MOVES;
 const source=window.POKE_IMPORTED_TECHNIQUES;
 if(!source||source.schemaVersion!==1||source.stats?.moves!==937)throw Error("원본 기술 데이터 로딩 실패");
 const unique=ids=>[...new Set(ids)];
 const approved=window.POKE_GAME_LEARNSETS;
 const get=(species,form)=>approved[species]?.[form];
 const baseForm=(species,form)=>get(species,form)?.baseForm??form;
 function validateLearnsets(){
   const fail=()=>{throw Error("승인 기술 습득표 오류");};
   if(!approved||typeof approved!=="object"||Array.isArray(approved))fail();
   for(const [species,forms] of Object.entries(approved)){
     if(!G.db.species[species]||!forms||typeof forms!=="object"||Array.isArray(forms))fail();
     for(const [form,row] of Object.entries(forms)){
       if(!G.db.species[species].forms[form]||!row||typeof row!=="object"||Array.isArray(row)||
         Object.keys(row).some(k=>!["level","formOnly","previous","baseForm"].includes(k)))fail();
       for(const key of ["level","formOnly"]){
         const list=row[key]??[];
         if(!Array.isArray(list)||list.some(x=>!Array.isArray(x)||x.length!==2||!Object.hasOwn(moves,x[0])||!Number.isSafeInteger(x[1])||x[1]<1)||new Set(list.map(x=>x[0])).size!==list.length)fail();
       }
       if(row.baseForm!==undefined){
         if(typeof row.baseForm!=="string"||row.baseForm===form||!get(species,row.baseForm)||get(species,row.baseForm).baseForm!==undefined||(row.level??[]).length||row.previous!==undefined)fail();
       }else if((row.formOnly??[]).length&&!(window.POKE_FAMILIES.eevee?.itemEvolutions?.eevee||[]).some(r=>r.to===species&&form==="normal"))fail();
       if(row.previous!==undefined){
         const p=row.previous;
         if(!Array.isArray(p)||p.length!==2||p[0]===species||!get(p[0],p[1])||get(p[0],p[1]).baseForm!==undefined)fail();
       }
       const seen=new Set();let cursor=[species,baseForm(species,form)];
       while(cursor){const id=JSON.stringify(cursor);if(seen.has(id))fail();seen.add(id);cursor=get(...cursor)?.previous;}
     }
   }
 }
 validateLearnsets();
 const knownMove=id=>!!(source.moves[id]||moves[id]);
 const executable=id=>!!moves[id];
 function sourceForm(species,form="normal"){
   const pokemonId=G.db.species[species]?.forms?.[form]?.sourcePokemonId;
   return pokemonId==null?null:source.forms[pokemonId]||null;
 }
 // This is the unmodified selected original reference, never a learning grant.
 function sourceLearnset(species,form="normal"){return sourceForm(species,form);}
 function tmCompatibility(species,form="normal"){return sourceForm(species,form)?.machine||[];}
 function eligible(list,level){return (list||[]).filter(([,at])=>at<=level).map(([id])=>id);}
 function levelMoves(species,level,form="normal"){return eligible(get(species,baseForm(species,form))?.level,level);}
 function formMoves(unit){return eligible(get(unit.species,unit.form)?.formOnly,unit.level);}
 function acquisitionMoves(species,level,form="normal"){
   const ids=[];let cursor=[species,baseForm(species,form)];
   while(cursor){ids.push(...levelMoves(cursor[0],level,cursor[1]));cursor=get(...cursor)?.previous;}
   return unique(ids);
 }
 function availableMoves(unit){return unique([...(unit.learnedMoves||[]).filter(executable),...formMoves(unit)]);}
 // Encounter-only loadout: draw one executable approved move in each slot.
 // The two slot draws are independent and made once when the enemy spawns.
 function equipRandomEnemy(unit,roll=Math.random){
   if(unit.side!=="enemy")throw Error("적 전용 기술 무작위 장착");
   const available=availableMoves(unit).filter(executable);
   const pick=slot=>{
     const pool=available.filter(id=>window.PokeMoveSlots.slot(id)===slot);
     return pool.length?pool[Math.floor(roll()*pool.length)]:null;
   };
   unit.moves=[pick(0),pick(1)];
   return unit.moves;
 }
 function pruneSlots(unit){
   const available=new Set(availableMoves(unit));
   unit.moves=(unit.moves||[]).slice(0,2).map((id,i)=>available.has(id)&&window.PokeMoveSlots.slot(id)===i?id:null);
   while(unit.moves.length&&unit.moves.at(-1)===null)unit.moves.pop();
 }
 // A form-only move must become unavailable immediately, even in a round
 // with a frozen equipment snapshot. Ordinary equipment edits stay deferred.
 function invalidateFormMoves(unit,previous){
   const available=new Set(availableMoves(unit));
   const removed=new Set(previous.filter(id=>!available.has(id)));
   if(!removed.size)return;
   const exp=G.state.regions[unit.expedition];
   const slots=exp?.roundMoves?.get(unit);
   if(slots)exp.roundMoves.set(unit,slots.map(id=>removed.has(id)?null:id));
   if(exp?.plans?.has(unit)&&removed.has(exp.plans.get(unit)?.moveId)){
     exp.plans.set(unit,null);exp.formPlanChanged=true;
   }
 }
 function sourceInfo(species,form="normal"){
   const r=sourceForm(species,form);
   return r?{groupId:r.groupId,championsProvisional:r.championsProvisional,
    championsSourceAvailable:!!r.championsSourceAvailable,championsFallback:!!r.championsFallback,
    missing:r.missing,available:r.groupId!==null}:{
    groupId:null,championsProvisional:false,missing:true,available:false};
 }
 function initialize(unit,{acquisition=true}={}){
   // Old source-ID history stays in saves only; it cannot grant a new QM/SM.
   const history=(unit.learnedMoves||[]).filter(knownMove);
   const granted=acquisition?acquisitionMoves(unit.species,unit.level,unit.form):levelMoves(unit.species,unit.level,unit.form);
   unit.learnedMoves=unique([...history,...granted]);
   pruneSlots(unit);
   return unit.learnedMoves;
 }
 function learn(unit,id){
   // Compatibility API cannot bypass the level-only policy.
   if(!executable(id))return "전투 효과가 구현되지 않은 기술입니다.";
   initialize(unit,{acquisition:false});
   return availableMoves(unit).includes(id)?null:"지정된 레벨에 자동 습득하는 기술입니다.";
 }
 function onLevel(unit){initialize(unit,{acquisition:false});G.change("roster");}
 function updateIdentity(unit,newSpecies,newForm){
   const previous=availableMoves(unit),oldHp=unit.hp,oldMax=unit.maxHp;
   // Evolution changes this family's natural ability IDs while preserving
   // whether its hidden slot was unlocked before evolution.
   if(["pichu","pikachu","raichu"].includes(unit.species)&&["pichu","pikachu","raichu"].includes(newSpecies)&&unit.species!==newSpecies){
     const unlocked=(unit.abilitySlots||[]).includes("lightning-rod");
     unit.abilitySlots=["static",...(unlocked?["lightning-rod"]:[])];
   }
   if(["caterpie","metapod","butterfree"].includes(unit.species)&&
      ["caterpie","metapod","butterfree"].includes(newSpecies)&&unit.species!==newSpecies){
     const options=G.db.species[newSpecies].forms.normal.abilities;
     const unlocked=(unit.abilitySlots||[]).some(id=>["swarm","tinted-lens"].includes(id));
     const primary=options.find(a=>!a.hidden),hidden=options.find(a=>a.hidden);
     unit.abilitySlots=[primary.id,...(unlocked&&hidden?[hidden.id]:[])];
   }
   if(["weedle","kakuna","beedrill"].includes(unit.species)&&
      ["weedle","kakuna","beedrill"].includes(newSpecies)&&unit.species!==newSpecies){
     const options=G.db.species[newSpecies].forms.normal.abilities;
     const unlocked=(unit.abilitySlots||[]).some(id=>["swarm","sniper"].includes(id)&&
       G.db.species[unit.species].forms.normal.abilities.some(a=>a.id===id&&a.hidden));
     const primary=options.find(a=>!a.hidden),hidden=options.find(a=>a.hidden);
     unit.abilitySlots=[primary.id,...(unlocked&&hidden?[hidden.id]:[])];
   }
   if(unit.species==="eevee"&&newSpecies!=="eevee"&&(window.POKE_FAMILIES.eevee?.itemEvolutions?.eevee||[]).some(r=>r.to===newSpecies)){
     const options=G.db.species[newSpecies].forms.normal.abilities;
     const unlocked=(unit.abilitySlots||[]).includes("normalize");
     const primary=options.find(a=>!a.hidden),hidden=options.find(a=>a.hidden);
     unit.abilitySlots=[primary.id,...(unlocked&&hidden?[hidden.id]:[])];
   }
   unit.species=newSpecies;unit.form=newForm;unit.name=G.Pokemon.named(unit);
   const updated=G.tools?.modifiedStats(unit,G.Pokemon.stats(unit))||G.Pokemon.stats(unit);Object.assign(unit,updated);
   unit.maxHp=updated.hp;unit.hp=Math.max(0,Math.min(updated.hp,oldHp+updated.hp-oldMax));
   return previous;
 }
 function evolve(unit,newSpecies,newForm="normal",{notify=true}={}){
   // Eligibility and triggers remain outside this API.
   if(!G.db.species[newSpecies]?.forms?.[newForm]||unit.species===newSpecies)return "진화 종족/폼 정보가 없습니다.";
   initialize(unit,{acquisition:false});
   const previous=updateIdentity(unit,newSpecies,newForm);
   initialize(unit,{acquisition:false});
   if(notify){invalidateFormMoves(unit,previous);G.change("roster");}
   return null;
 }
 function changeForm(unit,newForm){
   // Transformation eligibility, duration and trigger are not defined here.
   if(!G.db.species[unit.species]?.forms?.[newForm]||
     baseForm(unit.species,unit.form)!==baseForm(unit.species,newForm))return "승인된 동일 기본형의 폼 정보가 없습니다.";
   if(unit.form===newForm)return null;
   const previous=updateIdentity(unit,unit.species,newForm);
   pruneSlots(unit);invalidateFormMoves(unit,previous);G.change("roster");return null;
 }
 function canEditTools(unit){
   if(unit.side!=="ally")return "보유 포켓몬만 도구를 변경할 수 있습니다.";
   return unit.expedition===null?null:"탐험에서 귀환한 뒤에만 도구를 변경할 수 있습니다.";
 }
 function canEdit(unit){
   if(unit.side!=="ally")return "보유 포켓몬만 변경할 수 있습니다.";
   if(unit.expedition===null)return null;
   const exp=G.state.regions[unit.expedition];
   return exp?null:"탐험 상태를 확인할 수 없습니다.";
 }
 function equip(unit,id,slot){
   if(!Number.isInteger(slot)||slot<0||slot>1)return "기술 슬롯은 1~2만 가능합니다.";
   const blocked=canEdit(unit);if(blocked)return blocked;
   if(id!==null&&!knownMove(id))return "습득하지 않은 기술입니다.";
   if(id!==null&&!executable(id))return "전투 효과가 구현되지 않은 기술입니다.";
   if(id!==null&&!availableMoves(unit).includes(id))return "습득하지 않은 기술입니다.";
   if(id!==null&&window.PokeMoveSlots.slot(id)!==slot)return "속공·강공 슬롯 구분에 맞지 않는 기술입니다.";
   const next=[...unit.moves];while(next.length<=slot)next.push(null);
   next[slot]=id;
   while(next.length&&next[next.length-1]===null)next.pop();
   unit.moves=next;G.change("roster");return null; // PP intentionally unchanged
 }
 // Retained compatibility entry points explicitly refuse all TM actions.
 const tmDisabled=()=>"인게임 기술머신 기능이 삭제되었습니다.";
 const canUseTM=tmDisabled,useTM=tmDisabled;
 function materialStatus(id){
   const amount=G.state.materials[id]||0;
   return {known:G.state.materialDex.includes(id),amount};
 }
 const recipeStatus=()=>"disabled";
 function discover(id,amount=1){
   if(!data.materials[id]||!Number.isSafeInteger(amount)||amount<=0)return false;
   const total=(G.state.materials[id]||0)+amount;
   if(!Number.isSafeInteger(total))return false;
   G.state.materials[id]=total;
   if(!G.state.materialDex.includes(id))G.state.materialDex.push(id);
   G.change("materials");return true;
 }
 const unlock=()=>false,craft=tmDisabled;
 function materialDisplay(id){
   const m=data.materials[id];if(!m)return "잘못된 재료";
   const s=materialStatus(id);
   return s.known?m.name+" "+s.amount:"???";
 }
 function collectLoot(loot){
   if(typeof loot!=="string")return false;
   if(loot.startsWith("material:"))return discover(loot.slice(9));
    return false;
 }
 function demoFind(exp){
   const choices=data.demoFinds;
   if(!choices.length)return null;
   const pick=choices[exp.actions%choices.length];
   return pick.startsWith("tool:")?pick:"material:"+pick;
 }
 G.techniques={initialize,levelMoves,acquisitionMoves,formMoves,availableMoves,equipRandomEnemy,sourceLearnset,tmCompatibility,sourceInfo,knownMove,executable,imported:source,approved,
   learn,onLevel,evolve,changeForm,canEdit,canEditTools,equip,canUseTM,useTM,
   materialStatus,recipeStatus,discover,unlock,craft,materialDisplay,collectLoot,demoFind,data};
 for(const u of G.state.roster)initialize(u);
})();
