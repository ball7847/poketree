/* Expedition detail + three-slot preparation + Pokémon picker.
 * Prototype presentation; no unapproved battle/level rules are introduced.
 */
(() => {
  "use strict";
  const G=window.PokeTree, $=G.$, db=G.db, state=G.state;
  const slots=[null,null,null];
  const picker={open:false,slot:null,view:"icon",sort:"acquired",ascending:true};
  let regionId=null;
  const $set=(id,value)=>G.text(id,value);
  const create=(tag,cls,text)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!==undefined)el.textContent=text;
    return el;
  };
  const pokemonPicture=(unit)=>{
    const img=create("img","picker-sprite");
    const dex=db.species[unit.species]?.dex;
    img.alt=unit.name;
    img.loading="lazy";
    if(Number.isInteger(dex)){
      // Public PokeAPI demo sprites; local image mapping can replace these URLs later.
      img.src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/"+dex+".png";
    }
    img.addEventListener("error",()=>{
      img.hidden=true;
      if(img.parentNode && !img.parentNode.querySelector(".sprite-fallback"))img.after(create("span","sprite-fallback","◇"));
    },{once:true});
    return img;
  };
  const getUnit=id=>state.roster.find(u=>u.id===id);
  const selectedIds=()=>slots.filter(Boolean);
  function disabledReason(unit){
    if(unit.expedition!==null)return "다른 지역에서 탐험 중인 포켓몬입니다.";
    if(unit.hp!==unit.maxHp)return "HP가 가득 차야 탐험에 배치할 수 있습니다.";
    if(slots.includes(unit.id))return "이미 배치된 포켓몬입니다.";
    return "";
  }
  function renderSlots(){
    const root=$("detailParty");
    // Stable slot buttons to preserve focus; update only their content.
    while(root.children.length<3){
      const i=root.children.length;
      const b=create("button","party-slot");
      b.type="button";
      b.dataset.slot=String(i);
      b.addEventListener("click",()=>{
        if(slots[i]){
          slots[i]=null;
          $set("detailError","");
          renderSlots();
        } else openPicker(i);
      });
      root.appendChild(b);
    }
    slots.forEach((id,i)=>{
      const btn=root.children[i];
      const u=id&&getUnit(id);
      const label=(i+1)+"번 슬롯";
      const signature=u ? "unit:"+u.id+":"+u.name+":"+u.hp+":"+u.maxHp : "empty";
      if(btn.dataset.signature===signature)return;
      btn.dataset.signature=signature;
      btn.classList.toggle("filled",!!u);
      btn.replaceChildren();
      const index=create("span","slot-index",label);
      const body=create("span","slot-body");
      if(u){
        body.append(pokemonPicture(u),create("span","slot-name",u.name));
        const sub=create("small","slot-description","HP "+u.hp+"/"+u.maxHp+" · 클릭 시 해제");
        body.appendChild(sub);
        btn.setAttribute("aria-label",label+": "+u.name+" 배치됨. 클릭하여 해제");
      } else {
        body.append(create("span","slot-plus","+"),create("span","slot-empty","포켓몬 선택"));
        btn.setAttribute("aria-label",label+": 비어 있음. 클릭하여 포켓몬 선택");
      }
      btn.append(index,body);
    });
    const count=selectedIds().length;
    $set("detailSelectedCount",count+"/3");
    $("detailStart").disabled=count===0;
  }
  function openPicker(i){
    if(!regionId||state.regions[regionId].mode!=="idle")return;
    picker.slot=i;picker.open=true;
    $("pokemonPicker").hidden=false;
    $("pickerSort").value=picker.sort;
    renderPicker();
    $("pickerBack").focus();
  }
  function closePicker(){
    picker.open=false;const i=picker.slot;
    picker.slot=null;
    $("pokemonPicker").hidden=true;
    $set("pickerMessage","");
    if(i!==null)$("detailParty").children[i]?.focus();
  }
  function sortedRoster(){
    return state.roster.map((unit,index)=>({unit,index})).sort((a,b)=>{
      let compare=0;
      if(picker.sort==="dex"){
        compare=(db.species[a.unit.species].dex??Infinity)-(db.species[b.unit.species].dex??Infinity);
      }else if(picker.sort==="level"){
        // Level data is not implemented yet; equal/unknown levels preserve acquisition order.
        const x=a.unit.level,y=b.unit.level;
        if(Number.isFinite(x)&&Number.isFinite(y))compare=x-y;
      }
      if(compare===0)compare=a.index-b.index;
      return (picker.ascending?1:-1)*compare;
    }).map(item=>item.unit);
  }
  const pickerButtons=new Map();
  function renderPicker(){
    if(!picker.open)return;
    const root=$("pickerPokemonList");
    root.className="picker-pokemon-list "+(picker.view==="icon"?"icon-view":"list-view");
    const toggle=$("pickerViewToggle");
    toggle.textContent=picker.view==="icon"?"☷":"▦";
    toggle.setAttribute("aria-label",picker.view==="icon"?"목록형으로 전환":"아이콘형으로 전환");
    const direction=$("pickerDirection");
    direction.textContent=picker.ascending?"↑":"↓";
    direction.setAttribute("aria-label",picker.ascending?"오름차순 (누르면 내림차순)":"내림차순 (누르면 오름차순)");
    const sorted=sortedRoster();
    const present=new Set(sorted.map(u=>u.id));
    for(const [id,btn] of pickerButtons){
      if(!present.has(id)){btn.remove();pickerButtons.delete(id);}
    }
    sorted.forEach((unit,i)=>{
      let btn=pickerButtons.get(unit.id);
      if(!btn){
        btn=create("button","picker-pokemon");
        btn.type="button";
        btn.appendChild(pokemonPicture(unit));
        const info=create("span","picker-row-info");
        info.append(create("strong"),create("small"));
        btn.appendChild(info);
        btn.addEventListener("click",()=>{
          const reason=disabledReason(unit);
          if(reason){$set("pickerMessage",reason);return;}
          if(picker.slot===null)return;
          slots[picker.slot]=unit.id;
          closePicker();renderSlots();$set("detailError","");
        });
        pickerButtons.set(unit.id,btn);
      }
      const reason=disabledReason(unit);
      btn.classList.toggle("unavailable",!!reason);
      const title=reason?unit.name+" · "+reason:unit.name;
      if(btn.title!==title)btn.title=title;
      btn.setAttribute("aria-label",unit.name+(reason?" · 선택 불가: "+reason:" · 선택"));
      btn.setAttribute("aria-disabled",reason?"true":"false");
      const info=btn.children[1];
      info.hidden=picker.view!=="list";
      if(picker.view==="list"){
        const dex=db.species[unit.species]?.dex;
        const level=Number.isFinite(unit.level)?"Lv."+unit.level:"레벨 미구현";
        const sub=reason||"HP "+unit.hp+"/"+unit.maxHp+" · "+level+(dex?" · No."+dex:"");
        if(info.children[0].textContent!==unit.name)info.children[0].textContent=unit.name;
        if(info.children[1].textContent!==sub)info.children[1].textContent=sub;
      }
      if(root.children[i]!==btn)root.insertBefore(btn,root.children[i]||null);
    });
  }
  $("pickerBack").addEventListener("click",closePicker);
  $("pickerSort").addEventListener("change",e=>{
    picker.sort=e.target.value;
    renderPicker();
  });
  $("pickerDirection").addEventListener("click",()=>{
    picker.ascending=!picker.ascending;
    renderPicker();
  });
  $("pickerViewToggle").addEventListener("click",()=>{
    picker.view=picker.view==="icon"?"list":"icon";
    renderPicker();
  });
  const typeNames={normal:"노말",fire:"불꽃",water:"물",electric:"전기",grass:"풀",ice:"얼음",fighting:"격투",poison:"독",ground:"땅",flying:"비행",psychic:"에스퍼",bug:"벌레",rock:"바위",ghost:"고스트",dragon:"드래곤",dark:"악",steel:"강철",fairy:"페어리"};
  const statNames={hp:"HP",attack:"공격",defense:"방어",spAttack:"특수공격",spDefense:"특수방어",speed:"스피드"};
  const rankNames={attack:"공격",defense:"방어",spAttack:"특수공격",spDefense:"특수방어",speed:"스피드",accuracy:"명중률",evasion:"회피율"};
  const statusNames={burn:"화상",paralysis:"마비",poison:"독",toxic:"맹독",sleep:"잠듦",freeze:"얼음"};
  const combatSelection={side:null,id:null,unit:null,removed:false};
  const combatDialog=$("battleUnitDialog");
  const number=value=>Number.isFinite(value)?Math.round(value).toLocaleString("ko-KR"):"—";
  const percent=(value,max)=>Math.max(0,Math.min(100,100*value/(max||1))).toFixed(1)+"%";
  const spriteSrc=u=>{
    const dex=db.species[u.species]?.dex;
    return Number.isInteger(dex)?"https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/"+dex+".png":null;
  };
  const currentCombatUnit=()=>{
    if(!combatSelection.id||!regionId)return null;
    const exp=state.regions[regionId];
    if(!exp||exp.mode==="idle")return null;
    const target=(combatSelection.side==="ally"?exp.party:exp.enemies).find(u=>u.id===combatSelection.id)||null;
    if(combatSelection.removed||combatSelection.unit&&combatSelection.unit!==target)return null;
    return target;
  };
  function addEntries(root,values,className){
    const entries=values.map(item=>create("div",className||"",item));
    root.replaceChildren(...entries);
  }
  function renderCombatModal(){
    if(!combatDialog.open)return;
    const u=currentCombatUnit();
    if(!u){
      combatSelection.removed=true;
      $("battleUnitPresent").hidden=true;$("battleUnitMissing").hidden=false;
      G.text("battleUnitMissing","선택한 포켓몬이 현재 탐험 또는 전투에서 이탈했습니다. 다른 개체로 자동 변경하지 않습니다.");
      return;
    }
    combatSelection.unit=u;
    $("battleUnitPresent").hidden=false;$("battleUnitMissing").hidden=true;
    const spec=db.species[u.species],form=spec.forms[u.form];
    G.text("battleUnitSide",combatSelection.side==="ally"?"아군 포켓몬":"상대 포켓몬");
    G.text("battleUnitTitle",u.name+" · Lv."+u.level+(u.hp<=0?" · 기절":""));
    G.text("battleUnitIdentity",spec.name+" · No."+spec.dex+" · "+form.name);
    G.text("battleUnitTypes",form.types.map(t=>typeNames[t]||t).join(" / "));
    const gender={male:"♂",female:"♀",genderless:"무성"}[u.gender]||"—";
    G.text("battleUnitNature",(G.Pokemon.natures[u.nature]?.name||u.nature||"—")+" · "+gender);
    const img=$("battleUnitImage"),src=spriteSrc(u);
    if(src&&img.getAttribute("src")!==src){img.hidden=false;img.src=src;}
    if(!src)img.hidden=true;
    img.alt=u.name;img.onerror=()=>{img.hidden=true;};
    G.text("battleUnitHP",number(u.hp)+" / "+number(u.maxHp));
    $("battleUnitHPFill").style.width=percent(u.hp,u.maxHp);
    G.text("battleUnitPP",number(u.pp)+" / 100");
    $("battleUnitPPFill").style.width=percent(u.pp,100);
    const stats=$("battleUnitStats");
    stats.replaceChildren(...Object.entries(statNames).map(([k,label])=>{
      const line=create("div","battle-stat-row"),term=create("dt","",label),value=create("dd","",number(k==="hp"?u.maxHp:u[k]));
      line.append(term,value);return line;
    }));
    const abilityNames=G.Pokemon.activeAbilities(u).map(id=>window.POKE_ABILITIES[id]?.name||id);
    G.text("battleUnitAbilities","활성 특성 · "+(abilityNames.join(" / ")||"없음"));
    const b=u.battleStatus||{};
    const statuses=[b.major?.kind?statusNames[b.major.kind]||b.major.kind:null,b.confusion>0?"혼란":null,b.volatile?.infatuatedBy?"헤롱헤롱":null,u.hp<=0?"기절":null].filter(Boolean);
    G.text("battleUnitStatus","상태 · "+(statuses.join(" / ")||"정상"));
    const ranks=Object.entries(b.ranks||{}).filter(([,v])=>v!==0).map(([k,v])=>(rankNames[k]||k)+" "+(v>0?"+":"")+v);
    G.text("battleUnitRanks","랭크 · "+(ranks.join(" / ")||"변화 없음"));
    const equipped=Array.isArray(u.moves)?u.moves:[];
    addEntries($("battleUnitMoves"),["속공","강공"].map((name,i)=>name+" · "+(window.POKE_MOVES[equipped[i]]?.name||"없음")),"battle-unit-item");
    addEntries($("battleUnitTools"),Array.from({length:2},(_,i)=>"도구 "+(i+1)+" · "+(window.POKE_TOOL_DATA?.items?.[u.toolSlots?.[i]]?.name||"없음")),"battle-unit-item");
  }
  function openCombatModal(side,id,trigger){
    const exp=state.regions[regionId];
    if(!exp||exp.mode==="idle")return;
    combatSelection.side=side;combatSelection.id=id;combatSelection.removed=false;
    combatSelection.unit=null;
    G.uiNav.open("battleUnitDialog",trigger);
    renderCombatModal();
  }
  function closeCombatModal(){
    G.uiNav.close("battleUnitDialog");
  }
  combatDialog.addEventListener("close",()=>{combatSelection.side=null;combatSelection.id=null;combatSelection.unit=null;combatSelection.removed=false;});
  function makeUnit(u,side){
    const row=create("button","detail-unit detail-combat-unit");
    row.type="button";row.dataset.unitId=u.id;row.dataset.side=side;
    const img=create("img","detail-unit-sprite"),src=spriteSrc(u);
    img.alt="";img.loading="lazy";if(src)img.src=src;else img.hidden=true;
    img.addEventListener("error",()=>{img.hidden=true;},{once:true});
    const label=create("span","detail-unit-name",u.name);
    const level=create("small","detail-unit-level","Lv."+u.level);
    const hp=create("small","detail-unit-hp",number(u.hp)+"/"+number(u.maxHp));
    const hpBar=create("div","detail-hp"),hpFill=create("div");hpFill.style.width=percent(u.hp,u.maxHp);hpBar.append(hpFill);
    const ppBar=create("div","detail-pp"),ppFill=create("div");ppFill.style.width=percent(u.pp,100);ppBar.append(ppFill);
    const stateLabel=create("small","detail-unit-status","");
    row.append(img,label,level,hp,hpBar,ppBar,stateLabel);
    row.addEventListener("click",()=>openCombatModal(side,u.id,row));
    updateUnit(row,u);
    return row;
  }
  function updateUnit(row,u){
    const hp=u.hp+"/"+u.maxHp;
    row.children[1].textContent=u.name;
    row.children[2].textContent="Lv."+u.level;
    row.children[3].textContent=hp;
    row.children[4].firstElementChild.style.width=percent(u.hp,u.maxHp);
    row.children[5].firstElementChild.style.width=percent(u.pp,100);
    const b=u.battleStatus,major=b?.major?.kind;
    const status=u.hp<=0?"기절":major?statusNames[major]||major:b?.confusion>0?"혼란":b?.volatile?.infatuatedBy?"헤롱헤롱":"";
    row.children[6].textContent=status;
    row.classList.toggle("fainted",u.hp<=0);
    row.classList.toggle("status-affected",!!status);
    row.setAttribute("aria-label",(row.dataset.side==="ally"?"아군 ":"상대 ")+u.name+" Lv."+u.level+" HP "+hp+" PP "+number(u.pp)+(status?" · "+status:"")+" · 상세정보 열기");
  }
  function reconcileRoster(root,units,side){
    const signature=units.map(u=>u.id+":"+u.species+":"+u.form).join("|");
    if(root.dataset.signature!==signature){
      root.dataset.signature=signature;
      root.replaceChildren(...units.map(u=>makeUnit(u,side)));
    }else units.forEach((u,i)=>{if(root.children[i])updateUnit(root.children[i],u);});
  }
  function recentLogs(exp){
    const container=$("detailRecentLog");
    container.hidden=exp.mode==="idle"||!exp.logs?.length;
    if(container.hidden)return;
    const recent=exp.logs.slice(0,3);
    const root=$("detailLogEntries"),signature=recent.map(x=>x.time+"|"+x.message).join("\n");
    if(root.dataset.signature===signature)return;
    root.dataset.signature=signature;
    root.replaceChildren(...recent.map(item=>create("div","detail-log-row",item.message)));
  }
  function progress(){
    if(!regionId)return;
    const exp=state.regions[regionId];
    const value=exp.mode==="idle"?0:100*(1-exp.remainingMs/state.speedMs);
    const width=Math.max(0,Math.min(100,value)).toFixed(1)+"%";
    if($("detailProgressFill").style.width!==width)$("detailProgressFill").style.width=width;
    $set("detailCountdown",exp.mode==="error"?"일시 중지":exp.mode==="idle"?"–":(Math.max(0,exp.remainingMs)/1000).toFixed(1)+"초");
  }
  function render(){
    if(!regionId)return;
    const exp=state.regions[regionId],region=db.regions[regionId];
    $set("detailTitle",region.name);
    const classname="detail-scene theme-"+(region.theme||"default");
    if($("detailScene").className!==classname)$("detailScene").className=classname;
    const idle=exp.mode==="idle";
    $("detailScene").hidden=idle;
    $("detailProgress").hidden=idle;
    $("detailInfo").hidden=idle;
    $("detailSetup").hidden=!idle;
    $("detailStart").hidden=!idle;
    $("detailRetreat").hidden=idle;
    if(idle){
      $set("detailLocation","출발 준비");
      $set("detailMode","");
      $set("detailMessage","포켓몬을 선택하여 탐험을 시작하세요.");
      $set("detailRound","");
      $set("detailSteps","이동 0회");
      $set("detailBagCount","0개");
      reconcileRoster($("detailAllies"),[],"ally");
      reconcileRoster($("detailEnemies"),[],"enemy");
      $("detailEnemiesWrap").hidden=true;
      renderSlots();
    }else{
      $set("detailLocation",G.place(exp)?.name||"알 수 없는 세부지역");
      $set("detailMessage",exp.mode==="error"?"탐험 중지 · "+exp.error+" · 후퇴할 수 있습니다.":exp.lastEvent);
      const modes={exploration:"탐험 중",combat:"전투 중",recovery:"전원 기절 · 회복 중",error:"오류 · 탐험 일시 중지"};
      $set("detailMode",modes[exp.mode]||"");
      reconcileRoster($("detailAllies"),exp.party,"ally");
      reconcileRoster($("detailEnemies"),exp.enemies,"enemy");
      $("detailEnemiesWrap").hidden=exp.mode!=="combat";
      $set("detailRound",exp.mode==="combat"?"라운드 "+exp.round:"");
      const next=Object.entries(db.regions).find(([id,v])=>v.unlock?.type==="steps"&&v.unlock.region===regionId&&!G.regions.isUnlocked(id));
      $set("detailSteps","이동 "+exp.steps+(next?"/"+next[1].unlock.count:"")+"회");
      $set("detailBagCount",exp.party.reduce((n,u)=>n+u.bag.length,0)+"개");
    }
    recentLogs(exp);
    if(combatDialog.open)renderCombatModal();
    progress();
  }
  function resetPreparation(){
    slots.fill(null);
     picker.open=false;
    picker.slot=null;
    $("pokemonPicker").hidden=true;
    $set("pickerMessage","");
    $set("detailError","");
  }
  function open(id,source){
    if(!G.regions.isPlayable(id))return;
    regionId=id;
    resetPreparation();render();
    G.uiNav.open("explorationDialog",source);
  }
  $("detailStart").addEventListener("click",()=>{
    if(!regionId)return;
    const ids=selectedIds();
    if(!ids.length){$set("detailError","포켓몬을 1마리 이상 배치하세요.");return;}
    const message=G.exploration.start(regionId,ids);
    if(message){$set("detailError",message);return;}
    resetPreparation();render();
  });
  $("detailRetreat").addEventListener("click",()=>{
    if(!regionId)return;
    G.exploration.recall(regionId);
    resetPreparation();render();
  });
  $("explorationDialog").addEventListener("cancel",event=>{
    // Escape/Android back closes the picker first instead of discarding the prep.
    if(picker.open){event.preventDefault();closePicker();}
  });
  $("explorationDialog").addEventListener("close",()=>{
    if(combatDialog.open)closeCombatModal();
    resetPreparation();regionId=null;
  });
  let renderQueued=false;
  function queueRender(){
    if(renderQueued)return;
    renderQueued=true;
    requestAnimationFrame(()=>{
      renderQueued=false;
      if(regionId&&$("explorationDialog").open)render();
    });
  }
  G.onChange((type,id)=>{
    if(!regionId)return;
    if(type==="progress"&&id===regionId&&$("explorationDialog").open)progress();
    if((type==="expedition"||type==="log"||type==="bags"||type==="regionSteps")&&id===regionId){
      queueRender();
    }
    if(["roster","level","nickname"].includes(type)){
      if(state.regions[regionId].mode==="idle"&&picker.open)renderPicker();
      if($("explorationDialog").open)queueRender();
    }
    if(type==="speed")progress();
  });
  G.uiDetail={open,render};
})();
