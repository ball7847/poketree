// Small engine-test adapter. Cross-tab isolation and native failure timing are
// exercised in Chromium, not simulated by this adapter.
module.exports=function memoryIndexedDB(){
 const stores=new Map();
 let writes=0;
 const database={
   objectStoreNames:{contains:name=>stores.has(name)},
   createObjectStore:name=>stores.set(name,new Map()),
   transaction(){
     const staged=[];
     let pending=0,aborted=false;
     const tx={
       abort(){aborted=true;queueMicrotask(()=>tx.onabort());},
       objectStore(name){
         return {
           get(key){
             const request={};
             pending++;
             queueMicrotask(()=>{
               if(aborted)return;
               request.result=structuredClone(stores.get(name).get(key));
               request.onsuccess();
               if(--pending===0&&!aborted){
                 for(const [store,id,value] of staged){stores.get(store).set(id,value);writes++;}
                 tx.oncomplete();
               }
             });
             return request;
           },
           put(keyValue,key){staged.push([name,key,structuredClone(keyValue)]);}
         };
       }
     };
     return tx;
   }
 };
 return {
   open(){
     const request={result:database};
     queueMicrotask(()=>{request.onupgradeneeded();request.onsuccess();});
     return request;
   },
   record:key=>structuredClone(stores.get("saves")?.get(key)),
   writes:()=>writes
 };
};
