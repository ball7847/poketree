/* Tool UI: 2-slot equipment, recipes, three filters, sequential queue, confirm/cancel/claim.
 * All display strings are inserted via textContent.
 */
(() => {
 "use strict";
 const G=window.PokeTree,$=G.$,T=G.tools;
 const element=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;};
 const label=id=>T.data.items[id]?.name||id;
 let pendingCancel=null;
 const recipeRows=new Map(),queueRows=new Map();
 const emptyRecipe=element("p","hint","조건에 해당하는 제작법이 없습니다.");
 const emptySlots=[];
 const text=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
 const fmt=ms=>{const sec=Math.ceil(ms/1000);return Math.floor(sec/3600)+"시간 "+Math.floor((sec%3600)/60)+"분 "+sec%60+"초";};
 function renderPokemon(unit){
   const root=$("pokemonToolSlots");root.replaceChildren();
   for(let slot=0;slot<2;slot++){
     const row=element("div","technique-row"),assigned=T.slots(unit)[slot];
     const choose=element("button","secondary",assigned?label(assigned)+" · 변경":"도구 선택");
     choose.type="button";choose.setAttribute("aria-label","도구 슬롯 "+(slot+1)+" 변경");
     choose.disabled=!!T.canEdit(unit);
     choose.addEventListener("click",()=>G.uiWarehouse.openForEquip(unit.id,slot,choose));
     row.append(element("span","","슬롯 "+(slot+1)),choose);
     if(assigned){
       const remove=element("button","secondary","해제");
       remove.type="button";remove.disabled=!!T.canEdit(unit);
       remove.addEventListener("click",()=>{
         const err=T.equip(unit,null,slot);
         G.text("pokemonToolMessage",err||"도구 해제 완료");
         G.uiPokemonDetail?.render?.();
       });
       row.append(remove);
     }
     root.append(row);
   }
   G.text("pokemonToolMessage",T.canEdit(unit)||"");
 }
 function makeRecipe(root,id,tool){
   const row=element("div","technique-card");
   const detail=element("small");
   const controls=element("div","tool-recipe-controls");
   const amount=element("input");
   amount.type="number";amount.min="1";amount.step="1";amount.value="1";
   amount.setAttribute("aria-label",tool.name+" 제작 수량");
   const button=element("button","secondary","예약");
   button.addEventListener("click",()=>{
     const v=amount.valueAsNumber;
     const count=Number.isFinite(v)?Math.max(1,Math.min(T.maxCraft(id),Math.floor(v))):1;
     amount.value=String(count);
     const error=T.queue(id,count);
     G.text("toolMessage",error||tool.name+" × "+count+" 제작 예약");
     render();
   });
   controls.append(amount,button);row.append(element("strong","",tool.name),detail,controls);
   root.append(row);
   return {row,detail,amount,button};
 }
 function renderRecipes(){
   const root=$("toolRecipes"),filter=$("toolFilter").value;
   let visible=0;
   for(const [id,tool] of Object.entries(T.data.items)){
     const status=T.recipeStatus(id);
     let entry=recipeRows.get(id);
     if(!entry){entry=makeRecipe(root,id,tool);recipeRows.set(id,entry);}
     const {row,detail,amount,button}=entry;
     row.hidden=filter!=="all"&&filter!==status;
     if(!row.hidden)visible++;
     text(detail,Object.entries(tool.recipe).map(([mat,n])=>G.techniques.materialDisplay(mat)+" / 필요 "+n).join(" · ")+" · 1개 "+fmt(tool.craftMs));
     const max=String(Math.max(1,T.maxCraft(id)));
     if(amount.max!==max)amount.max=max;
     button.disabled=status!=="available"||G.state.toolQueue.length>=G.state.toolQueueCapacity;
     amount.disabled=status!=="available";
   }
   if(!emptyRecipe.isConnected)root.append(emptyRecipe);
   emptyRecipe.hidden=visible>0;
 }
 function renderProgress(){
   const current=T.running();
   G.text("toolTimeLeft",current?"남은 시간 "+fmt(current.remainingMs):"대기 중");
   const fill=$("toolProgressFill");
   const width=current?(100*(1-current.remainingMs/current.durationMs)).toFixed(2)+"%":"0%";
   if(fill.style.width!==width)fill.style.width=width;
   if(current){
     const entry=queueRows.get(current.uid);
     if(entry)text(entry.detail,"제작 중 · "+fmt(current.remainingMs));
   }
 }
 function makeQueueRow(uid){
   const button=element("button","tool-queue-row");
   const title=element("strong"),detail=element("small");
   button.append(title,detail);
   button.addEventListener("click",()=>{
     const q=G.state.toolQueue.find(job=>job.uid===uid);
     if(!q)return;
     if(q.status==="done"){const err=T.claim(uid);G.text("toolMessage",err||"수령 완료");render();return;}
     pendingCancel=uid;
     G.text("toolCancelText",label(q.id)+" × "+q.count+" 제작을 취소할까요? 재료는 100% 반환됩니다.");
     G.uiNav.open("toolCancelDialog",button);
   });
   return {button,title,detail};
 }
 function renderQueue(){
   const current=T.running(),queue=G.state.toolQueue,capacity=G.state.toolQueueCapacity;
   G.text("toolCapacity",queue.length+" / "+capacity+"칸");
   G.text("toolCurrent",current?label(current.id)+" × "+current.count+" 제작 중":"현재 제작 중인 작업 없음");
   const root=$("toolQueue");
   const present=new Set(queue.map(q=>q.uid));
   for(const [uid,entry] of queueRows)if(!present.has(uid)){entry.button.remove();queueRows.delete(uid);}
   queue.forEach((q,i)=>{
     let entry=queueRows.get(q.uid);
     if(!entry){entry=makeQueueRow(q.uid);queueRows.set(q.uid,entry);}
     const {button,title,detail}=entry;
     if(root.children[i]!==button)root.insertBefore(button,root.children[i]||null);
     text(title,(i+1)+"번칸 · "+label(q.id)+" × "+q.count);
     if(q.status!=="working")text(detail,q.status==="done"?"수령 가능":"대기 중");
   });
   const emptyCount=capacity-queue.length;
   while(emptySlots.length>emptyCount)emptySlots.pop().remove();
   for(let i=0;i<emptyCount;i++){
     if(!emptySlots[i]){
       const slot=element("div","tool-empty-slot");
       emptySlots.push(slot);root.append(slot);
     }
     text(emptySlots[i],(queue.length+i+1)+"번칸 · 비어 있음");
   }
   $("toolClaimAll").disabled=!queue.some(x=>x.status==="done");
   renderProgress();
 }
 function render(){renderQueue();renderRecipes();}
 $("openWorkshop").addEventListener("click",()=>{G.uiNav.open("toolDialog",$("openWorkshop"));T.advance(Date.now());render();});
 $("toolFilter").addEventListener("change",render);
 $("toolClaimAll").addEventListener("click",()=>{const n=T.claimAll();G.text("toolMessage",n+"개 작업 수령 완료");render();});
 $("toolCancelNo").addEventListener("click",()=>{pendingCancel=null;G.uiNav.close("toolCancelDialog");});
 $("toolCancelYes").addEventListener("click",()=>{
   const err=T.cancel(pendingCancel);pendingCancel=null;
   G.uiNav.close("toolCancelDialog");G.text("toolMessage",err||"제작 취소 · 재료 100% 반환");render();
 });
 $("toolCancelDialog").addEventListener("close",()=>{pendingCancel=null;});
 G.onChange(type=>{
   if(!$("toolDialog").open)return;
   if(type==="toolProgress")renderProgress();
   if(["tools","materials"].includes(type))render();
 });
 G.uiTools={renderPokemon,render};
})();
