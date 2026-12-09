/* Equipment UI; original learnsets are not gameplay learning data. */
(() => {
 "use strict";
 const G=window.PokeTree,$=G.$,T=G.techniques,moveData=window.POKE_MOVES;
  const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;};
 const name=id=>moveData[id]?.name||T.imported.moves[id]?.name||id;
 function renderPokemon(unit){
   const available=T.availableMoves(unit);
   const root=$("pokemonMoveSlots"),list=$("pokemonLearnedMoves");
   root.replaceChildren();list.replaceChildren();
   const blocked=T.canEdit(unit);
   for(let i=0;i<2;i++){
     const line=el("div","technique-row");
     const title=el("span","",i===0?"속공":"강공");
     const select=el("select");select.setAttribute("aria-label",i===0?"속공 기술":"강공 기술");
     const empty=el("option","","미장착");empty.value="";select.append(empty);
     for(const id of available){if(window.PokeMoveSlots.slot(id)!==i)continue;const opt=el("option","",name(id));opt.value=id;select.append(opt);}
     select.value=unit.moves[i]||"";select.disabled=!!blocked;
     select.addEventListener("change",()=>{const err=T.equip(unit,select.value||null,i);G.text("pokemonMoveMessage",err||"장착 변경 완료 · PP 유지");renderPokemon(unit);});
     line.append(title,select);root.append(line);
   }
   for(const id of available)list.append(el("div","technique-row",name(id)+(T.formMoves(unit).includes(id)&&!unit.learnedMoves.includes(id)?" · 폼 전용":"")));
   if(!available.length)list.append(el("p","hint","습득 기술 없음"));
   G.text("pokemonMoveMessage",blocked||"");
 }
 G.uiTechniques={renderPokemon};
})();
