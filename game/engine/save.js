/* Versioned browser persistence. Active expeditions are deliberately transient. */
(() => {
 "use strict";
 const G=window.PokeTree,KEY="poketree-save-v1",VERSION=4;
 const DB="poketree-save-coordination",STORE="saves",LEGACY="revisions";
 let db,channel,revision=null,lastState=null,requested=0,completed=0,running=false,restoring=false;
 let phase="loading",message="저장 데이터를 불러오는 중입니다.",loaded=false;
 let waiters=[],observedRevision=0;
 const allowed=(list,valid)=>Array.isArray(list)?[...new Set(list.filter(valid))]:[];
 function status(next,text){
   if(phase===next&&message===text)return;
   phase=next;message=text;
   G.batchChanges(()=>G.change("saveStatus"));
 }
 function storedRoster(roster){
   return roster.map(u=>({
     id:u.id,species:u.species,form:u.form,level:u.level,experience:u.experience,blessings:u.blessings??0,
     nature:u.nature,gender:u.gender,nickname:u.nickname,iv:u.iv,ev:u.ev,
     abilitySlots:[...u.abilitySlots],
     ...(u.evolutionPending?{evolutionPending:u.evolutionPending,evolutionLostHp:u.maxHp-u.hp}:{}),
     learnedMoves:[...u.learnedMoves],moves:[...u.moves],toolSlots:[...G.tools.slots(u)]
   }));
 }
 function snapshot(){
   return {version:VERSION,familyRegistration:1,starterChosen:G.state.starterChosen===true,roster:storedRoster(G.state.roster),...G.progression?.snapshot(),
     technicalMachines:[...G.state.technicalMachines],materialDex:[...G.state.materialDex],
     materials:{...G.state.materials},collected:[...G.state.collected],
     unlockedRegions:[...G.state.unlockedRegions],bossFirstWins:[...G.state.bossFirstWins],
     ap:G.state.ap,apUpgrades:{...G.state.apUpgrades},eggOptOut:[...G.state.eggOptOut],...G.tools.snapshot()};
 }
 function prepare(raw){
   if(!raw||raw.version!==VERSION||!Array.isArray(raw.roster)||typeof raw.starterChosen!=="boolean")return null;
   if(!raw.starterChosen&&raw.roster.length!==0||raw.starterChosen&&raw.roster.length<1)return null;
   const T=G.techniques,P=G.Pokemon;
   const roster=[];
   const legacy=false; // Version 4 is a fresh generation; old v1/v2/v3 are deliberately reset.
   for(const entry of raw.roster){
     if(!entry||!Object.hasOwn(G.db.species,entry.species)||!entry.id||roster.some(u=>u.id===entry.id))return null;
     // Historical executable IDs remain retired, even if reused by an approved definition.
     const previous=Array.isArray(entry.learnedMoves)?entry.learnedMoves:[];
     const learned=allowed(previous,id=>legacy?Object.hasOwn(T.imported.moves,id):T.knownMove(id));
     const moves=legacy?[]:(Array.isArray(entry.moves)?entry.moves.slice(0,2).map((id,slot)=>window.PokeMoveSlots.slot(id)===slot?id:null):[]);
     while(moves.length&&moves[moves.length-1]===null)moves.pop();
     const unit=P.create({...entry,learnedMoves:learned,moves,toolSlots:[null,null],side:"ally",restoreLearnsets:true});
     unit.toolSlots=Array.isArray(entry.toolSlots)?entry.toolSlots.slice(0,2):[null,null];
     if(!legacy&&entry.evolutionPending!=null){
       if(G.progression?.evolution(unit)?.to!==entry.evolutionPending||
         !Number.isSafeInteger(entry.evolutionLostHp)||entry.evolutionLostHp<0)throw Error("진화 예약 저장 오류");
       unit.evolutionPending=entry.evolutionPending;
       unit.evolutionLostHp=entry.evolutionLostHp;
     }
     T.initialize(unit,{acquisition:false});roster.push(unit);
   }
   if(roster.length>3)return null;
   const materialDex=allowed(raw.materialDex,id=>Object.hasOwn(T.data.materials,id));
   for(const id of Object.keys(T.data.materials)){
     if(Object.hasOwn(raw.materials??{},id)&&
        (!Number.isSafeInteger(raw.materials[id])||raw.materials[id]<0))
       throw Error("재료 수량 범위 오류");
   }
   return {
     roster,starterChosen:raw.starterChosen,...(G.blessing?.prepareRestore(raw)??{}),materialDex,technicalMachines:allowed(raw.technicalMachines,id=>T.data.legacyTmIds.includes(id)),
     materials:Object.fromEntries(Object.keys(T.data.materials).map(id=>
       [id,materialDex.includes(id)&&Number.isSafeInteger(raw.materials?.[id])&&raw.materials[id]>=0?raw.materials[id]:0])),
     collected:allowed(raw.collected,x=>typeof x==="string"),
     ...G.progression?.prepareRestore(raw),
     ...G.tools.prepareRestore(raw,roster),
     ...G.regions.prepareRestore(raw.unlockedRegions,raw.bossFirstWins)
   };
 }
 function apply(model){
   const {roster,...progress}=model;
   G.state.roster.splice(0,G.state.roster.length,...roster);
   Object.assign(G.state,progress);
   for(const unit of roster)G.blessing?.recompute(unit);
   for(const exp of Object.values(G.state.regions)){
     Object.assign(exp,{mode:"idle",error:null,locationId:null,party:[],enemies:[],order:[],
       plans:null,roundMoves:null,speeds:null,tiebreak:null,weather:null,terrain:null,
       turnIndex:0,round:0,actions:0,steps:0,remainingMs:G.state.speedMs});
   }
   restoring=true;
   try{
     G.batchChanges(()=>{for(const type of ["regions","roster","materials","tools"])G.change(type);});
   }finally{restoring=false;}
 }
 function restore(raw){
   let model;
   try{model=prepare(raw);}catch(e){return false;}
   if(!model)return false;
   try{G.progression?.resolveInterrupted(model);}catch(e){return false;}
   apply(model);return true;
 }
 function signature(value){
   // An idle crafting clock does not represent a progression change.
   return JSON.stringify(value.toolQueue.some(q=>q.status!=="done")?value:{...value,toolLastAt:0});
 }
 function nextRevision(previous){
   if(!Number.isSafeInteger(previous)||previous<0||previous===Number.MAX_SAFE_INTEGER)
     throw Error("저장 리비전 범위 오류");
   return previous+1;
 }
 function openDB(){
   return new Promise((resolve,reject)=>{
     const request=window.indexedDB.open(DB,2);
     request.onupgradeneeded=()=>{
       const database=request.result;
       if(!database.objectStoreNames.contains(LEGACY))database.createObjectStore(LEGACY);
       if(!database.objectStoreNames.contains(STORE))database.createObjectStore(STORE);
     };
     request.onsuccess=()=>{
       const database=request.result;
       database.onversionchange=()=>database.close();
       resolve(database);
     };
     request.onerror=()=>reject(request.error);
     request.onblocked=()=>{
       status("loading","다른 탭이 이전 저장소를 사용 중입니다. 해당 탭을 닫으면 불러오기를 계속합니다.");
     };
   });
 }
 function transaction(stores,run){
   return new Promise((resolve,reject)=>{
     const tx=db.transaction(stores,"readwrite",{durability:"strict"});
     let result,error;
     tx.oncomplete=()=>resolve(result);
     tx.onabort=()=>reject(error||tx.error||Error("저장 작업 중단"));
     const read=(store,key,consume)=>{
       const request=tx.objectStore(store).get(key);
       request.onsuccess=()=>{
         try{consume(request.result);}catch(e){error=e;tx.abort();}
       };
     };
     run(read,(store,key,value)=>tx.objectStore(store).put(value,key),value=>{result=value;});
   });
 }
 function readRecord(record){
   if(!record||record.format!==1||!Number.isSafeInteger(record.revision)||record.revision<1||
      record.payload?.version!==VERSION)throw Error("IndexedDB 저장 형식 오류");
   const model=prepare(record.payload);
   if(!model)throw Error("IndexedDB 저장 데이터 오류");
   return model;
 }
 function notifyRevision(){
   try{channel?.postMessage(revision);}catch(e){/* The durable commit already succeeded. */}
 }
 function conflict(){
   status("conflict","다른 탭이 최신 진행을 저장했습니다. 이 탭의 미저장 변경은 반영되지 않습니다. 최신 저장을 불러오려면 새로고침하세요.");
 }
 function normalizedPayload(model){
   const {roster,toolInventory,toolQueue,toolQueueCapacity,toolLastAt,
     starterChosen,technicalMachines,materialDex,materials,collected,unlockedRegions,bossFirstWins,ap,apUpgrades,eggOptOut,...progression}=model;
   return {version:VERSION,familyRegistration:1,starterChosen:starterChosen===true,roster:storedRoster(roster),...progression,toolInventory,toolQueue,toolQueueCapacity,toolLastAt,
     technicalMachines,materialDex,materials,collected,unlockedRegions,bossFirstWins,ap,apUpgrades,eggOptOut};
 }
 // One-time v4 generation reset: an old tab can write only a v3 record.
 // v4 is rejected by v3 clients, and existing revision checks reject stale writers.
 // Legacy localStorage is NEVER re-imported after the reset.
 function initializeRecord(){
   return transaction([STORE,LEGACY],(read,put,finish)=>{
     read(STORE,KEY,existing=>{
       if(existing?.payload?.version===VERSION){
         const model=readRecord(existing);
         const evolved=G.progression?.resolveInterrupted(model);
         if(evolved||model.toolQueue.some(job=>job.status==="done"&&
           existing.payload.toolQueue?.find(saved=>saved.uid===job.uid)?.status!=="done")){
           const updated={...existing,revision:nextRevision(existing.revision),payload:normalizedPayload(model)};
           put(STORE,KEY,updated);finish({record:updated,model,changed:true});
         }else finish({record:existing,model});
         return;
       }
       if(existing!==undefined&&(!existing||existing.format!==1||!Number.isSafeInteger(existing.revision)||
          existing.revision<1||![1,2,3].includes(existing.payload?.version)))
         throw Error("저장된 게임 데이터 검증 실패");
       const base=existing===undefined?0:existing.revision;
       const fresh={format:1,revision:nextRevision(base),payload:snapshot()};
       put(STORE,KEY,fresh);
       finish({record:fresh,model:null,changed:true});
     });
   });
 }
 async function initialize(){
   if(!window.indexedDB){
     status("unavailable","IndexedDB를 사용할 수 없어 게임을 시작할 수 없습니다.");
     return false;
   }
   try{db=await openDB();}
   catch(e){status("unavailable","저장소를 열 수 없습니다. 브라우저 저장소 설정을 확인하세요.");return false;}
   try{
     const {record,model,changed}=await initializeRecord();
     if(model)apply(model);
     revision=record?.revision??null;
     lastState=signature(snapshot());
     loaded=true;
     if(changed)notifyRevision();
     if(observedRevision>revision)conflict();
     else status("saved","저장 완료");
     return true;
   }catch(e){
     status("loadFailed","저장 데이터를 불러올 수 없습니다. 원본을 보존했습니다. 저장소를 확인한 뒤 새로고침하세요.");
     return false;
   }
 }
 function commit(){
   return transaction(STORE,(read,put,finish)=>{
     read(STORE,KEY,record=>{
       if((record?.revision??null)!==revision){finish({conflict:true});return;}
       if(record!==undefined)readRecord(record);
       const through=requested,payload=snapshot(),state=signature(payload);
       if(state===lastState){finish({through,state,revision});return;}
       const next={format:1,revision:nextRevision(revision??0),payload};
       if(record?.legacyOriginal!==undefined)next.legacyOriginal=record.legacyOriginal;
       put(STORE,KEY,next);
       finish({through,state,revision:next.revision});
     });
   });
 }
 function settle(through,result){
   const remaining=[];
   for(const waiter of waiters){
     if(waiter.sequence<=through)waiter.resolve(result);
     else remaining.push(waiter);
   }
   waiters=remaining;
 }
 async function drain(){
   try{
     while(completed<requested){
       const previous=revision;
       const result=await commit();
       if(result.conflict){conflict();settle(requested,false);return;}
       revision=result.revision;
       lastState=result.state;
       completed=result.through;
       if(revision!==previous)notifyRevision();
       if(phase==="conflict"){settle(completed,true);settle(requested,false);return;}
       status(completed===requested?"saved":"saving",completed===requested?"저장 완료":"저장 중 · 대기 중인 변경 사항이 있습니다.");
       settle(completed,true);
     }
   }catch(e){
     if(phase!=="conflict")status("failed","저장 실패 · 저장되지 않은 변경 사항이 있습니다.");
     settle(requested,false);
   }finally{running=false;}
 }
 function save(){
   if(!loaded||restoring||phase==="conflict")return Promise.resolve(false);
   const sequence=++requested;
   const request=new Promise(resolve=>waiters.push({sequence,resolve}));
   if(!running){
     if(signature(snapshot())===lastState&&completed===sequence-1){
       completed=sequence;
       settle(sequence,true);
     }else{
       running=true;
       status("saving","저장 중 · 저장되지 않은 변경 사항이 있습니다.");
       // Multiple synchronous game events can share the next snapshot.
       Promise.resolve().then(drain);
     }
   }
   return request;
 }
 if(window.indexedDB&&window.BroadcastChannel){
   try{
     channel=new window.BroadcastChannel(DB);
     channel.onmessage=event=>{
       if(!Number.isSafeInteger(event.data))return;
       observedRevision=Math.max(observedRevision,event.data);
       if(loaded&&observedRevision>revision)conflict();
     };
   }catch(e){/* Transactional revision checks also cover missed notifications. */}
 }
 const startup=window.PokeTreeStartup;
 const ready=startup?new Promise(resolve=>{
   window.document.addEventListener("DOMContentLoaded",()=>{
     resolve(startup.ready&&!startup.failed?initialize():false);
   },{once:true});
 }):initialize();
 G.saveGame={snapshot,restore,save,ready,version:VERSION,get message(){return message;},get phase(){return phase;}};
 G.onChange(type=>{if(["roster","level","materials","progression","nickname","tools","regions","blessing"].includes(type))G.saveGame.save();});
 window.document?.addEventListener("visibilitychange",()=>{if(window.document.hidden)save();});
 window.addEventListener?.("pagehide",save);
})();
