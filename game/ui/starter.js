/* New-game starter selection; only basic Pokémon information is shown. */
(()=>{
 "use strict";
 const G=window.PokeTree,$=G.$,overlay=$("starterOverlay"),cards=[...overlay.querySelectorAll("[data-starter]")];
 const name=$("starterName"),type=$("starterType"),ability=$("starterAbility"),confirm=$("starterConfirm"),message=$("starterMessage");
 const labels={grass:"풀",poison:"독",fire:"불꽃",water:"물"};
 let selected=null;
 function choose(species){
   const view=G.starter.preview(species);if(!view)return;
   selected=species;name.textContent=view.name;
   type.textContent=view.types.map(t=>labels[t]||t).join(" / ");ability.textContent=view.ability;
   confirm.disabled=false;
   for(const card of cards){const active=card.dataset.starter===species;
     card.setAttribute("aria-pressed",String(active));card.classList.toggle("selected",active);}
   message.textContent="";
 }
 cards.forEach(card=>card.addEventListener("click",()=>choose(card.dataset.starter)));
 confirm.addEventListener("click",async()=>{
   if(!selected)return;
   confirm.disabled=true;cards.forEach(card=>card.disabled=true);
   message.textContent="스타팅 포켓몬을 저장 중입니다.";
   const ok=G.state.starterChosen?await G.starter.retry():await G.starter.confirm(selected);
   if(ok){overlay.hidden=true;$("nav-village").focus();return;}
   if(G.saveGame.phase==="conflict"){
     confirm.textContent="다른 탭에서 선택 완료";
     message.textContent="다른 탭에서 새 진행이 저장되었습니다. 페이지를 새로고침하세요.";
     return;
   }
   if(G.state.starterChosen){
     confirm.textContent="저장 다시 시도";
     message.textContent="저장 실패 · 저장 완료 전 게임을 시작할 수 없습니다.";
   }else{
     cards.forEach(card=>card.disabled=false);
     message.textContent="시작하지 못했습니다. 다시 선택해 주세요.";
   }
   confirm.disabled=false;
 });
 G.uiStarter={open(){
   selected=null;name.textContent="포켓몬을 선택하세요";type.textContent="—";ability.textContent="—";
   confirm.textContent="이 포켓몬으로 시작";confirm.disabled=true;
   cards.forEach(card=>{card.disabled=false;card.classList.remove("selected");card.setAttribute("aria-pressed","false");});
   message.textContent="세 마리 중 한 마리를 선택한 뒤 확정하세요.";
   overlay.hidden=false;cards[0]?.focus();
 }};
})();
