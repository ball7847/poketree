/* Equipment UI; original learnsets are not gameplay learning data. */
(() => {
 "use strict";
 const G=window.PokeTree,$=G.$,T=G.techniques,moveData=window.POKE_MOVES;
  const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;};
 const name=id=>moveData[id]?.name||T.imported.moves[id]?.name||id;
 let lastUnit,lastView;
 function renderPokemon(unit){
   const available=T.availableMoves(unit);
   const root=$("pokemonMoveSlots"),list=$("pokemonLearnedMoves");
   const blocked=T.canEdit(unit),formOnly=T.formMoves(unit);
   const view=JSON.stringify([available,unit.moves,formOnly,unit.learnedMoves,blocked]);
   if(lastUnit===unit&&lastView===view)return;
   lastUnit=unit;lastView=view;
   root.replaceChildren();list.replaceChildren();
   for(let i=0;i<2;i++){
     const line=el("div","technique-row");
     const title=el("span","",i===0?"속공":"강공");
     const select=el("select");select.setAttribute("aria-label",i===0?"속공 기술":"강공 기술");
     const empty=el("option","","미장착");empty.value="";select.append(empty);
     for(const id of available){if(window.PokeMoveSlots.slot(id)!==i)continue;const opt=el("option","",name(id));opt.value=id;select.append(opt);}
     select.value=unit.moves[i]||"";select.disabled=!!blocked;
     select.addEventListener("change",()=>{const err=T.equip(unit,select.value||null,i);renderPokemon(unit);G.text("pokemonMoveMessage",err||"장착 변경 완료 · PP 유지");});
     line.append(title,select);root.append(line);
   }
   for(const id of available)list.append(el("div","technique-row",name(id)+(formOnly.includes(id)&&!unit.learnedMoves.includes(id)?" · 폼 전용":"")));
   if(!available.length)list.append(el("p","hint","습득 기술 없음"));
   G.text("pokemonMoveMessage",blocked||"");
 }
 const dexDialog=$("dexDialog"),select=$("dexSpecies");
 const statusNames={unseen:"미조우",encountered:"조우",owned:"동료"};
 function renderDex(){
   const id=select.value;
   if(!id)return;
   const species=G.db.species[id];
   $("dexForms").replaceChildren(...Object.entries(species.forms).map(([form,row])=>
     el("li","",(form==="normal"?species.name:row.name)+" · "+statusNames[G.progression.dexStatus(id,form)])));
   G.text("dexEggs",G.progression.eggCandidates().map(id=>G.db.species[id].name+"의 알").join(", ")||"해금된 후보 없음");
   G.text("eggQueueStatus","대기 중인 알 "+G.state.eggs.length+"개");
   $("eggClaimList").replaceChildren(...G.state.incubators.map(job=>{
     const button=el("button","",job.readyAt<=Date.now()?"완료된 알 수령":"부화 중");
     button.type="button";button.disabled=job.readyAt>Date.now();
     button.addEventListener("click",()=>{
       const error=G.progression.claimEgg(job.egg.id);
       renderDex();
       if(error)G.text("eggQueueStatus",error);
     });
     return button;
   }));
 }
 $("openDex").addEventListener("click",()=>{
   if(!select.options.length)select.append(...Object.entries(G.db.species).map(([id,s])=>{
     const option=el("option","",String(s.dex).padStart(4,"0")+" · "+s.name);
     option.value=id;return option;
   }));
   renderDex();G.uiNav.open("dexDialog",$("openDex"));
 });
 select.addEventListener("change",renderDex);
 G.onChange(type=>{if(type==="progression"&&dexDialog.open)renderDex();});
 G.uiTechniques={renderPokemon};
})();
