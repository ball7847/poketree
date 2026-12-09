/* Versioned browser persistence. Active expeditions are deliberately transient. */
(() => {
 "use strict";
 const G=window.PokeTree,KEY="poketree-save-v1",VERSION=3;
 const locks=window.navigator?.locks,indexedDB=window.indexedDB;
 let storage,expected=null,pending=null,revisionDB=null,blocked=false,restoring=false,lastState=null;
 const conflictMessage="다른 탭에서 저장했습니다. 이 탭의 저장을 중지했습니다. 최신 진행을 이어가려면 새로고침하세요.";
 let message="";
 try {storage=window.localStorage;}catch(e){storage=null;}
 const allowed=(list,valid)=>Array.isArray(list)?[...new Set(list.filter(valid))]:[];
 function status(text){
   if(message===text)return;
   message=text;
   G.change("saveStatus");
 }
 function snapshot(){
   return {version:VERSION,roster:G.state.roster.map(u=>({
     id:u.id,species:u.species,form:u.form,level:u.level,experience:u.experience,
     nature:u.nature,gender:u.gender,nickname:u.nickname,iv:u.iv,ev:u.ev,
     learnedMoves:[...u.learnedMoves],moves:[...u.moves],toolSlots:[...G.tools.slots(u)]
   })),technicalMachines:[...G.state.technicalMachines],materialDex:[...G.state.materialDex],
   materials:{...G.state.materials},collected:[...G.state.collected],unlockedRegions:[...G.state.unlockedRegions],bossFirstWins:[...G.state.bossFirstWins],...G.tools.snapshot()};
 }
 function prepare(raw){
   if(!raw||![1,2,VERSION].includes(raw.version)||!Array.isArray(raw.roster))return null;
   const T=G.techniques,P=G.Pokemon;
   const roster=[];
   for(const entry of raw.roster){
     if(!entry||!Object.hasOwn(G.db.species,entry.species)||!entry.id||roster.some(u=>u.id===entry.id))return null;
     // v1/v2 executable IDs are retired, even if reused in a future release.
     const previous=[...(Array.isArray(entry.learnedMoves)?entry.learnedMoves:[]),...(Array.isArray(entry.moves)?entry.moves:[])];
     const learned=allowed(previous,id=>raw.version<3?Object.hasOwn(T.imported.moves,id):T.knownMove(id));
     const moves=raw.version<3?[]:(Array.isArray(entry.moves)?entry.moves.slice(0,2).map((id,slot)=>window.PokeMoveSlots.slot(id)===slot?id:null):[]);
     while(moves.length&&moves[moves.length-1]===null)moves.pop();
     const unit=P.create({...entry,learnedMoves:learned,moves,toolSlots:[null,null],side:"ally"});
     unit.toolSlots=Array.isArray(entry.toolSlots)?entry.toolSlots.slice(0,2):[null,null];
     T.initialize(unit);roster.push(unit);
   }
   if(roster.length!==G.state.roster.length||roster.length===0)return null;
   const materialDex=allowed(raw.materialDex,id=>Object.hasOwn(T.data.materials,id));
   return {
     roster,materialDex,technicalMachines:allowed(raw.technicalMachines,id=>Object.hasOwn(T.data.recipes,id)),
     materials:Object.fromEntries(Object.keys(T.data.materials).map(id=>
       [id,materialDex.includes(id)&&Number.isSafeInteger(raw.materials?.[id])&&raw.materials[id]>=0?raw.materials[id]:0])),
     collected:allowed(raw.collected,x=>typeof x==="string"),
     ...G.tools.prepareRestore(raw,roster),
     ...G.regions.prepareRestore(raw.unlockedRegions,raw.bossFirstWins)
   };
 }
 function apply(model){
   const {roster,...progress}=model;
   G.state.roster.splice(0,G.state.roster.length,...roster);
   Object.assign(G.state,progress);
   for(const exp of Object.values(G.state.regions)){
     Object.assign(exp,{mode:"idle",error:null,locationId:null,party:[],enemies:[],order:[],
       plans:null,roundMoves:null,speeds:null,tiebreak:null,weather:null,terrain:null,
       turnIndex:0,round:0,actions:0,steps:0,remainingMs:G.state.speedMs});
   }
   restoring=true;
   try{
     for(const type of ["regions","roster","materials","tools"])G.change(type);
   }finally{restoring=false;}
 }
 function restore(raw){
   let model;
   try{model=prepare(raw);}catch(e){return false;}
   if(!model)return false;
   apply(model);return true;
 }
 function load(){
   if(!storage)return false;
   let raw,parsed,model;
   try{
     raw=storage.getItem(KEY);
     if(raw!==null){parsed=JSON.parse(raw);model=prepare(parsed);}
   }catch(e){model=null;}
   if(raw===undefined||(raw!==null&&!model)||(raw===null&&(blocked||expected!==null))){
     blocked=true;
     status("저장 데이터를 불러올 수 없습니다. 원본을 보존하며 이 탭의 저장을 중지했습니다.");
     return false;
   }
   expected=raw;
   blocked=false;
   status("");
   if(!model)return false;
   apply(model);
   lastState=parsed.version===VERSION?stateSignature(snapshot()):null;
   if(parsed.version<VERSION)save();
   return true;
 }
 function stateSignature(value){
   // Without active work, the crafting clock is irrelevant to saved progress.
   return JSON.stringify(value.toolQueue.some(q=>q.status!=="done")?value:{...value,toolLastAt:0});
 }
 function openRevisionDB(){
   if(!revisionDB)revisionDB=new Promise((resolve,reject)=>{
     const request=indexedDB.open("poketree-save-coordination",1);
     request.onupgradeneeded=()=>request.result.createObjectStore("revisions");
     request.onsuccess=()=>resolve(request.result);
     request.onerror=()=>reject(request.error);
   }).catch(error=>{revisionDB=null;throw error;});
   return revisionDB;
 }
 async function commitInBrowser(){
   if(blocked)return false;
   const db=await openRevisionDB();
   return new Promise((resolve,reject)=>{
     const tx=db.transaction("revisions","readwrite");
     const revisions=tx.objectStore("revisions");
     const read=revisions.get(KEY);
     let saved=false;
     // The revision in IndexedDB is shared across renderers. A previous
     // lock holder's localStorage change may still be in this tab's cache.
     read.onsuccess=()=>{saved=commit(read.result,revision=>revisions.put(revision,KEY));};
     tx.oncomplete=()=>resolve(saved);
     tx.onabort=()=>reject(tx.error);
   });
 }
 function commit(committedRevision,markRevision){
   if(blocked||restoring)return false;
   try{
     const previous=expected===null?0:JSON.parse(expected).revision;
     const revision=Number.isSafeInteger(previous)&&previous>=0?previous:0;
     if(committedRevision>revision||storage.getItem(KEY)!==expected){
       blocked=true;
       status(conflictMessage);
       return false;
     }
     const value=snapshot(),signature=stateSignature(value);
     if(signature===lastState)return true;
     if(revision===Number.MAX_SAFE_INTEGER)throw Error("저장 리비전 범위 오류");
     const next=JSON.stringify({...value,revision:revision+1});
     storage.setItem(KEY,next);
     expected=next;lastState=signature;
     markRevision?.(revision+1);
     status("");
     return true;
   }catch(e){
     status("브라우저에 저장할 수 없습니다. 브라우저 저장 공간과 설정을 확인하세요.");
     return false;
   }
 }
 function save(){
   if(!storage||blocked||restoring)return false;
   // Hold one origin-wide lock through the revision check and both writes.
   // Single-context engine tests have no browser or shared localStorage.
   if(!window.navigator)return commit();
   if(!locks||!indexedDB){
     status("이 환경에서는 탭 간 저장을 보호할 수 없어 저장을 중지했습니다.");
     return false;
   }
   if(!pending){
     pending=locks.request(KEY,commitInBrowser).catch(()=>{
       status("브라우저 저장 잠금을 사용할 수 없습니다.");
       return false;
     }).finally(()=>{pending=null;});
   }
   return pending;
 }
 G.saveGame={snapshot,restore,save,load,version:VERSION,get message(){return message;}};
 load();
 if(!storage)status("이 환경에서는 브라우저 저장소를 사용할 수 없습니다.");
 else if(window.navigator&&(!locks||!indexedDB)&&!blocked)status("이 환경에서는 탭 간 저장을 보호할 수 없어 저장을 중지했습니다.");
 G.onChange(type=>{if(["roster","level","materials","progression","nickname","tools","regions"].includes(type))save();});
 window.addEventListener?.("storage",event=>{
   if(!storage||event.storageArea!==storage||(event.key!==KEY&&event.key!==null)||blocked)return;
   try{
     if(storage.getItem(KEY)!==expected){
       blocked=true;
       status(conflictMessage);
     }
   }catch(e){status("브라우저 저장 상태를 확인할 수 없습니다.");}
 });
 window.document?.addEventListener("visibilitychange",()=>{if(window.document.hidden)save();});
 window.addEventListener?.("pagehide",save);
})();
