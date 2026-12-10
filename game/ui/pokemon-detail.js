/* Owned Pokemon information panel. No speculative ability/EV gain rules. */
(() => {
  "use strict";
  const G=window.PokeTree,$=G.$,P=G.Pokemon,Exp=G.Experience,db=G.db;
  const dialog=$("pokemonDetailDialog");
  let selected=null;
  const typeKo={normal:"노말",fire:"불꽃",water:"물",electric:"전기",grass:"풀",ice:"얼음",fighting:"격투",poison:"독",ground:"땅",flying:"비행",psychic:"에스퍼",bug:"벌레",rock:"바위",ghost:"고스트",dragon:"드래곤",dark:"악",steel:"강철",fairy:"페어리"};
  const find=()=>G.state.roster.find(u=>u.id===selected);
  function render(syncNickname=false){
    const u=find();if(!u)return;
    const spec=db.species[u.species],form=spec.forms[u.form];
    G.text("pokemonInfoName",u.name);
    G.text("pokemonInfoSpecies",spec.name+" · No."+spec.dex);
    G.text("pokemonInfoIdentity",P.natures[u.nature].name+" / "+({male:"♂",female:"♀",genderless:"무성"}[u.gender]||"—")+" / "+form.name);
    G.text("pokemonInfoTypes",form.types.map(t=>typeKo[t]||t).join(" / "));
    G.text("pokemonInfoLevel","Lv."+u.level);
    G.text("pokemonInfoExp",u.experience.toLocaleString("ko-KR"));
    const remain=Exp.remaining(u);
    G.text("pokemonInfoRemaining",remain===null?"최대 레벨 또는 경험치 공식 미지원":remain.toLocaleString("ko-KR"));
    G.text("pokemonInfoHP",u.hp+"/"+u.maxHp);
    G.text("pokemonInfoPP",P.ppGain(u));
    G.text("pokemonInfoAttack",u.attack);
    G.text("pokemonInfoDefense",u.defense);
    G.text("pokemonInfoSpAttack",u.spAttack);
    G.text("pokemonInfoSpDefense",u.spDefense);
    G.text("pokemonInfoSpeed",u.speed);
    G.text("pokemonInfoCategory",P.attackCategory(u)==="physical"?"물리":"특수");
    const img=$("pokemonInfoImage");
    const src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/"+spec.dex+".png";
    if(img.getAttribute("src")!==src){img.hidden=false;img.src=src;}
    img.alt=spec.name;
    img.onerror=()=>{img.hidden=true;};
    const abilities=P.activeAbilities(u).map(id=>window.POKE_ABILITIES[id]?.name||id);
    G.text("pokemonAbilities","특성 · "+(abilities.join(" / ")||"—"));
    const evolution=G.progression.evolution(u),button=$("pokemonEvolve");
    const itemRules=G.progression.itemEvolutionOptions?.(u)||[];
    let choices=$("pokemonItemEvolutions");
    if(!choices){choices=document.createElement("div");choices.id="pokemonItemEvolutions";button.insertAdjacentElement("afterend",choices);}
    choices.replaceChildren();
    for(const rule of itemRules){
      const element=document.createElement("button");element.type="button";
      element.textContent="진화: "+(db.species[rule.to].forms[rule.form||"normal"].name)+" · "+(G.progression.consumableNames[rule.item]||rule.item)+" 1개";
      element.disabled=u.expedition!==null||!(G.state.consumables[rule.item]>0);
      element.addEventListener("click",()=>{G.progression.requestItemEvolution(u,rule.to,rule.form||"normal",rule.item);render();});
      choices.append(element);
    }
    button.hidden=!evolution;
    button.disabled=!evolution||u.level<evolution.level||!!u.evolutionPending;
    G.text("pokemonEvolutionStatus",u.evolutionPending?"전투 종료 후 진화 예약":
      evolution?(u.level>=evolution.level?"진화 가능":"Lv."+evolution.level+"부터 진화 가능"):"");
    G.uiTechniques?.renderPokemon?.(u);
    G.uiTools?.renderPokemon?.(u);
    if(syncNickname)$("pokemonNickname").value=u.nickname||"";
    if(syncNickname)G.text("pokemonNicknameMessage","");
  }
  function open(id,trigger){selected=id;render(true);G.uiNav.open("pokemonDetailDialog",trigger);}
  $("pokemonEvolve").addEventListener("click",()=>{
    const u=find();
    if(u)G.progression.requestEvolution(u);
    render();
  });
  $("savePokemonNickname").addEventListener("click",()=>{
    const u=find();if(!u)return;
    try{
      P.setNickname(u,$("pokemonNickname").value);
      G.change("nickname");G.change("roster");render(true);
      G.text("pokemonNicknameMessage","별명을 저장했습니다.");
    }catch(e){G.text("pokemonNicknameMessage",e.message);}
  });
  dialog.addEventListener("close",()=>{selected=null;});
  G.onChange(type=>{if(selected&&["roster","level","expedition"].includes(type)&&dialog.open)render();});
  G.uiPokemonDetail={open,render};
})();