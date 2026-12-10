/* Approved family transitions and permanent discovery/egg records. */
(() => {
 "use strict";
 const G=window.PokeTree,P=G.Pokemon,T=G.techniques,{state}=G;
 const families=Object.values(window.POKE_FAMILIES);
 const familyBySpecies=new Map();
 const consumableNames={"venusaurite":"이상해꽃나이트","charizardite-x":"리자몽나이트X","charizardite-y":"리자몽나이트Y","max-soup":"거다이수프","blastoisinite":"거북왕나이트","pidgeotite":"피죤투나이트","beedrillite":"독침붕나이트","thunder-stone":"천둥의돌","pancake":"팬케이크","raichunite-x":"라이츄나이트X","raichunite-y":"라이츄나이트Y","water-stone":"물의돌","fire-stone":"불꽃의돌","sun-stone":"태양의돌","moon-stone":"달의돌","leaf-stone":"리프의돌","ice-stone":"얼음의돌","dawn-stone":"각성의돌","white-mochi":"백색떡"};
 for(const family of families){
   const lineage=new Set();
   let species=family.base;
   while(species){
     if(lineage.has(species)||familyBySpecies.has(species)||!G.db.species[species]?.forms?.normal)
       throw Error("진화 계열 데이터 오류: "+species);
     lineage.add(species);
     familyBySpecies.set(species,family);
     const rule=family.evolutions[species];
     if(!rule)break;
     if(typeof rule.to!=="string"||!rule.to||!Number.isSafeInteger(rule.level)||rule.level<1)
       throw Error("진화 조건 오류: "+species);
     species=rule.to;
   }
   const levelLineage=new Set(lineage);
   for(const [source,rules] of Object.entries(family.itemEvolutions||{})){
     if(!lineage.has(source))throw Error("아이템 진화 출발점 오류: "+source);
     const items=new Set();
     for(const rule of rules){
       const owner=familyBySpecies.get(rule.to),form=rule.form??"normal";
       if(!G.db.species[rule.to]?.forms?.[form]||!Object.hasOwn(consumableNames,rule.item)||
          items.has(rule.item)||rule.to===source||levelLineage.has(rule.to)||
          owner&&owner!==family)
         throw Error("아이템 진화 데이터 오류: "+source+"/"+rule.item);
       items.add(rule.item);
       familyBySpecies.set(rule.to,family);lineage.add(rule.to);
     }
   }
   for(const source of Object.keys(family.evolutions)){
     if(!lineage.has(source))throw Error("기본형에서 연결되지 않은 진화: "+source);
   }
   for(const [source,forms] of Object.entries(family.forms)){
     for(const [form,item] of Object.entries(forms)){
       if(!lineage.has(source)||form==="normal"||!Object.hasOwn(G.db.species[source].forms,form)||
          !Object.hasOwn(consumableNames,item))
         throw Error("폼 변경 데이터 오류: "+source+"/"+form);
     }
   }
 }
 const key=(species,form)=>species+"/"+form;
 const owns=unit=>state.roster.includes(unit);
 const ranks={unseen:0,encountered:1,owned:2};
 function registerDex(unit,next){
   if(!G.db.species[unit.species]?.forms?.[unit.form]||!ranks[next])return false;
   const id=key(unit.species,unit.form);
   if((ranks[state.dex[id]]||0)>=ranks[next])return false;
   state.dex[id]=next;G.change("progression");return true;
 }
 const dexStatus=(species,form="normal")=>state.dex[key(species,form)]||"unseen";
 function evolution(unit){
   if(unit.form!=="normal")return null;
   return familyBySpecies.get(unit.species)?.evolutions[unit.species]||null;
 }
 function itemEvolutionOptions(unit){
   if(unit.form!=="normal")return [];
   return familyBySpecies.get(unit.species)?.itemEvolutions?.[unit.species]||[];
 }
 function requestItemEvolution(unit,to,form="normal",item){
   const rule=itemEvolutionOptions(unit).find(row=>row.to===to&&(row.form||"normal")===form&&row.item===item);
   if(!owns(unit)||unit.expedition!==null||!rule||!(state.consumables[item]>0))return "아이템 진화를 진행할 수 없습니다.";
   return G.batchChanges(()=>{
     const error=T.evolve(unit,to,form);if(error)return error;
     state.consumables[item]--;
     registerDex(unit,"owned");G.change("progression");G.change("roster");return null;
   });
 }
 function evolveNow(unit,rule,exp){
   const error=T.evolve(unit,rule.to);
   if(error)return error;
   registerDex(unit,"owned");
   G.record(exp,unit.name+" · 진화 완료");
   return null;
 }
 function requestEvolution(unit){
   const rule=evolution(unit);
   if(!owns(unit)||!rule||unit.level<rule.level||unit.evolutionPending)return "지금은 진화할 수 없습니다.";
   const exp=state.regions[unit.expedition];
   if(exp?.mode==="combat"){
     unit.evolutionPending=rule.to;
     G.record(exp,unit.name+" · 전투 종료 후 진화 예약");
     G.change("progression");G.change("roster");
     return null;
   }
   return G.batchChanges(()=>evolveNow(unit,rule,exp));
 }
 function applyPending(unit,exp=null){
   if(!unit.evolutionPending)return;
   const rule=evolution(unit),pending=unit.evolutionPending;
   G.batchChanges(()=>{
     unit.evolutionPending=null;
     if(rule?.to===pending&&unit.level>=rule.level)evolveNow(unit,rule,exp);
     G.change("progression");
   });
 }
 // Live expeditions are not resumed. The abandoned encounter ends before
 // loading the UI; persist the resolved transition in the same transaction.
 function resolveInterrupted(model){
   let changed=false;
   for(const unit of model.roster){
     if(!unit.evolutionPending)continue;
     const rule=evolution(unit);
     if(rule?.to!==unit.evolutionPending||unit.level<rule.level)throw Error("진화 예약 정보 오류");
     unit.evolutionPending=null;
     unit.hp=Math.max(0,unit.maxHp-unit.evolutionLostHp);
     T.evolve(unit,rule.to,"normal",{notify:false});
     model.dex[key(unit.species,unit.form)]="owned";
     changed=true;
   }
   return changed;
 }
 function formOptions(unit){
   if(unit.form==="normal")return Object.entries(familyBySpecies.get(unit.species)?.forms[unit.species]||{});
   const item=window.POKE_FAMILY_RETURN_ITEMS?.[unit.species]?.[unit.form];
   return item?[["normal",item]]:[];
 }
 function transform(unit,form,item){
   if(!owns(unit)||unit.expedition!==null)return "귀환한 포켓몬만 폼을 변경할 수 있습니다.";
   const familiesForms=familyBySpecies.get(unit.species)?.forms[unit.species];
   const required=form==="normal"&&familiesForms?.[unit.form]?window.POKE_FAMILY_RETURN_ITEMS?.[unit.species]?.[unit.form]:Object.fromEntries(formOptions(unit))[form];
   if(!required||required!==item||unit.form===form||!(state.consumables[item]>0))return "사용할 수 있는 폼 변경 아이템이 없습니다.";
   return G.batchChanges(()=>{
     const error=T.changeForm(unit,form);
     if(error)return error;
     unit.hp=unit.maxHp;
     state.consumables[item]--;
     registerDex(unit,"owned");
     G.change("progression");G.change("roster");
     return null;
   });
 }
 const eggBase=species=>{
   const family=familyBySpecies.get(species);
   if(family)return family.base;
   // Other evolved species and species with unregistered family rules are
   // resolved from the original lineage for eligibility only, not evolution.
   let current=species;
   for(let remaining=Object.keys(G.db.species).length;remaining>0;remaining--){
     const entry=G.db.species[current];
     if(!entry)return null;
     if(!entry.evolvesFrom)return current;
     current=entry.evolvesFrom;
   }
   return null;
 };
 function eggCandidates(){
   return [...new Set(Object.keys(state.dex).map(id=>eggBase(id.split("/")[0])).filter(Boolean))].filter(id=>!state.eggOptOut.includes(id));
 }
 function acquireEgg(species,genetics={}){
   if(species!==eggBase(species)||!eggCandidates().includes(species))return "아직 이 알은 파밍할 수 없습니다.";
   const id="egg-"+state.nextEggId;
   const {nature,gender,iv}=P.create({id,species,level:1,nature:genetics.nature,gender:genetics.gender,iv:genetics.iv});
   state.nextEggId++;
   state.eggs.push({id,species,nature,gender,iv});
   G.change("progression");
   return null;
 }
 function startEgg(policy,now=Date.now()){
   const egg=state.eggs[0];
   if(!egg||state.incubators.length>=2)return "대기 중인 알 또는 빈 부화 슬롯이 없습니다.";
   const config=policy?.(egg.species);
   if(!config||!Number.isSafeInteger(config.baseMs)||config.baseMs<=0||
     !Number.isSafeInteger(config.energy)||config.energy<0||!Number.isSafeInteger(state.eggEnergy))
     return "부화 시간과 에너지 설정이 아직 준비되지 않았습니다.";
   if(state.eggEnergy<config.energy)return "에너지가 부족합니다.";
   const readyAt=now+config.baseMs+Object.values(egg.iv).filter(v=>v===31).length*50*60000;
   if(!Number.isSafeInteger(readyAt))return "부화 시간 범위 오류";
   state.eggEnergy-=config.energy;
   state.incubators.push({egg:state.eggs.shift(),readyAt});
   G.change("progression");
   return null;
 }
 function claimEgg(id,now=Date.now()){
   const index=state.incubators.findIndex(job=>job.egg.id===id&&job.readyAt<=now);
   if(index<0||state.roster.length>=3)return "수령할 알 또는 포켓몬 보관 공간이 없습니다.";
   return G.batchChanges(()=>{
     const {egg}=state.incubators[index];
     const unit=P.create({...egg,level:1});
     state.incubators.splice(index,1);
     state.roster.push(unit);
     registerDex(unit,"owned");G.change("roster");
     return null;
   });
 }
 function snapshot(){
   return {dex:{...state.dex},eggs:state.eggs.map(egg=>({...egg,iv:{...egg.iv}})),
     incubators:state.incubators.map(job=>({readyAt:job.readyAt,egg:{...job.egg,iv:{...job.egg.iv}}})),
     consumables:{...state.consumables},nextEggId:state.nextEggId,eggEnergy:state.eggEnergy};
 }
 function prepareRestore(raw){
   const dex={};
   for(const [id,status] of Object.entries(raw.dex||{})){
     const [species,form,extra]=id.split("/");
     if(extra!==undefined||!G.db.species[species]?.forms?.[form]||!["owned","encountered"].includes(status))throw Error("도감 저장 오류");
     dex[id]=status;
   }
   const consumables={};
   for(const [id,count] of Object.entries(raw.consumables||{})){
     if(!Object.hasOwn(consumableNames,id)||!Number.isSafeInteger(count)||count<0)throw Error("소모품 저장 오류");
     consumables[id]=count;
   }
   const eggs=raw.eggs??[],incubators=raw.incubators??[],nextEggId=raw.nextEggId??1;
   if(!Array.isArray(eggs)||!Array.isArray(incubators)||incubators.length>2||
      !Number.isSafeInteger(nextEggId)||nextEggId<1||
      raw.eggEnergy!=null&&(!Number.isSafeInteger(raw.eggEnergy)||raw.eggEnergy<0))throw Error("부화 저장 오류");
   const ids=new Set(raw.roster.map(u=>u.id));
   for(const egg of [...eggs,...incubators.map(job=>job?.egg)]){
     const sequence=Number(egg?.id?.match(/^egg-([1-9]\d*)$/)?.[1]);
     if(!Number.isSafeInteger(sequence)||sequence>=nextEggId||ids.has(egg.id)||
       egg.species!==eggBase(egg.species)||!egg.nature||!egg.gender||
       !P.keys.every(k=>Number.isInteger(egg.iv?.[k])))throw Error("알 개체 저장 오류");
     P.create({...egg,level:1});ids.add(egg.id);
   }
   if(incubators.some(job=>!Number.isSafeInteger(job.readyAt)||job.readyAt<0))throw Error("부화 시간 저장 오류");
   return {dex,consumables,eggs,incubators,nextEggId,eggEnergy:raw.eggEnergy??null};
 }
 G.progression={evolution,requestEvolution,itemEvolutionOptions,requestItemEvolution,applyPending,formOptions,transform,consumableNames,
   registerDex,dexStatus,eggBase,eggCandidates,acquireEgg,startEgg,claimEgg,snapshot,prepareRestore,resolveInterrupted};
})();
