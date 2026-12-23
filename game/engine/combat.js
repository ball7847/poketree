/* Automatic turn actions: priority first, then speed, then stable per-round tie. */
(() => {
  "use strict";
  const G=window.PokeTree,{db,choose,alive,record,Pokemon,Damage}=G;
  const S=window.PokeBattleStatus,T=window.PokeTargeting,M=window.PokeMoveEffects;
  function speed(u){return S.speed(u);}
  function priority(order){return order?.move?.priority??0;}
  function currentSpeed(exp,unit){
    let value=exp.speeds.get(unit);
    for(const id of Pokemon.activeAbilities(unit)){
      const bonus=window.POKE_ABILITIES?.[id]?.speed;
      if(bonus&&((bonus.weather&&bonus.weather===exp.weather?.kind)||(bonus.terrain&&bonus.terrain===exp.terrain?.kind)))value*=bonus.multiplier;
    }
    return value*(exp.tailwind?.[unit.side]?.remaining>0?exp.tailwind[unit.side].multiplier:1);
  }
  function sortRemaining(exp){
    exp.order.sort((a,b)=>priority(exp.plans.get(b))-priority(exp.plans.get(a))||
      currentSpeed(exp,b)-currentSpeed(exp,a)||(exp.tiebreak.get(a)-exp.tiebreak.get(b)));
  }
  function actionPlan(exp,u){
    if(u.battleStatus?.volatile?.recharge)return null;
    if(u.charge)return u.charge;
    const repeat=u.battleStatus?.volatile?.repeat;if(repeat)return {moveId:repeat.moveId,move:window.POKE_MOVES[repeat.moveId]};
    const [quick,strong]=exp.roundMoves.get(u)||[];
    const id=exp.round===1&&quick?quick:u.pp>=100?strong:null;
    const move=window.POKE_MOVES[id];
    if(!move)return null;
    return {moveId:id,move};
  }
  function beginRound(exp){
    const members=[...exp.party,...exp.enemies].filter(alive);
    // A previously fainted Pokémon may have been revived between rounds.
    // The next faint must apply its own experience/loot penalty exactly once.
    for(const member of members)member._faintedHandled=false;
    exp.formPlanChanged=false;exp.plans=new Map();
    // Freeze this round's eligible move loadout; equipment changes take effect
    // at the following round boundary, including PP-recovery reselection.
    exp.roundMoves=new Map(members.map(u=>[u,[...(u.moves||[])]]));
    exp.tiebreak=new Map(members.map(u=>[u,Math.random()]));
    exp.speeds=new Map(members.map(u=>[u,speed(u)])); // fixed for this round
    exp.round++; // Opening move eligibility is strictly round one.
    for(const u of members){
      // Fixed action precedence only; TP is evaluated at the personal turn.
      exp.plans.set(u,actionPlan(exp,u));
    }
    exp.orderWeather=exp.weather?.kind;exp.orderTerrain=exp.terrain?.kind;
    exp.order=members;sortRemaining(exp);exp.turnIndex=0;
    record(exp,exp.round+"라운드 시작");
  }
  // Starter-only safety applies to the first region when exactly one distinct
  // species has the persistent Pokédex "owned" status. Forms do not add species.
  function starterProtection(exp){
    if(exp.id!=="windy")return false;
    const ownedSpecies=new Set(Object.entries(G.state.dex)
      .filter(([,status])=>status==="owned")
      .map(([key])=>key.split("/")[0]));
    return ownedSpecies.size===1;
  }
  function startCombat(exp){
    const loc=G.place(exp),protectedEncounter=starterProtection(exp);
    const count=protectedEncounter?1:choose(loc.enemyCount,x=>x.weight).value;
    const candidates=loc.species.map(id=>G.encounterCandidate(id));
    exp.enemies=Array.from({length:count},(_,i)=>{
      const {species,form}=choose(candidates,candidate=>candidate.weight);
      const [min,originalMax]=loc.levelRange||G.region(exp).levelRange;
      const max=protectedEncounter?Math.min(3,originalMax):originalMax;
      const level=min+Math.floor(Math.random()*(max-min+1));
      const enemy=Pokemon.create({id:exp.id+"-"+exp.actions+"-"+i,species,form,level,side:"enemy"});
      G.techniques.equipRandomEnemy(enemy);
      return enemy;
    });
    // Revived allies can enter a later encounter with the same object identity.
    // Do not inherit the previous encounter's handled-faint marker.
    for(const member of exp.party)if(alive(member))member._faintedHandled=false;
    exp.hazards=new Map();exp.protection={};exp.screens={};exp.tailwind={};exp.wishes=[];exp.tailwindDirty=false;
    exp.mode="combat";exp.round=0;exp.order=[];exp.turnIndex=0;
    record(exp,loc.name+"에서 "+exp.enemies.map(u=>u.name).join(", ")+"을(를) 마주쳤습니다.");
    for(const member of [...exp.party,...exp.enemies].filter(alive))for(const id of Pokemon.activeAbilities(member)){
      const ability=window.POKE_ABILITIES?.[id];
      if(ability?.startWeather)exp.weather={...ability.startWeather};
      if(ability?.startTerrain)exp.terrain={...ability.startTerrain};
    }
    beginRound(exp);
  }
  function faint(exp,u){
    if(u.side==="ally"){
      if(u.experience!==0){u.experience=0;G.change("progression");}
      const losses=Math.floor(u.bag.length/2);
      for(let i=0;i<losses;i++)u.bag.splice(Math.floor(Math.random()*u.bag.length),1);
      record(exp,u.name+" 기절 · 전리품 "+losses+"개 손실");G.change("bags",exp.id);
    }else record(exp,u.name+" 기절");
  }
  function handleFaint(exp,u){
    if(u._faintedHandled)return;
    u._faintedHandled=true;M.cancelCharge(exp,u);faint(exp,u);
    if(u.side==="enemy"){
      G.progression?.registerDex(u,"encountered");
      G.battleExperience.award(exp,u);
    }
  }
  function clear(exp){
    for(const u of [...exp.party,...exp.enemies]){M.cancelCharge(exp,u);S.endBattle(u);}
    exp.hazards=null;exp.protection=null;exp.screens=null;exp.tailwind=null;exp.wishes=null;exp.tailwindDirty=false;
    for(const u of exp.party)G.progression?.applyPending(u,exp);
    exp.order=[];exp.plans=null;exp.roundMoves=null;exp.tiebreak=null;exp.speeds=null;exp.turnIndex=0;exp.round=0;
  }
  function finish(exp){
    exp.wins++;record(exp,"전투 승리");G.addLoot(exp,"시연용 전리품");
    clear(exp);exp.enemies=[];exp.mode="exploration";
    G.regions.addStep(exp.id);
  }
  function fallbackAttack(exp,u,count=1){
    const v=S.ensure(u).volatile;v.helpingHandActive=!!v.helpingHand;delete v.helpingHand;
    // Every strike is an actual basic attack, including independent critical,
    // PP, tool and ability calculations. Re-select a living target each strike.
    for(let hit=0;hit<count;hit++){
      const enemies=(u.side==="ally"?exp.enemies:exp.party).filter(alive);
      if(!enemies.length)break;
      const victim=enemies[Math.floor(Math.random()*enemies.length)];
      if(exp.protection&&exp.round!=null&&exp.protection[victim.side]===exp.round){
        Pokemon.usedNormalAttack(u);
        record(exp,victim.name+" · 다이월로 기본공격 차단");
        continue;
      }
      const result=Damage.roll(u,victim,{weather:exp.weather,terrain:exp.terrain,screens:exp.screens});
      Pokemon.usedNormalAttack(u);
      const actual=Math.min(victim.hp,result.damage);
      victim.hp=Math.max(0,victim.hp-result.damage);
      if(actual>0&&!u.battleStatus?.volatile?.blockPpGain)u.pp+=Pokemon.ppGain(u);
      if(actual>0)S.contactStatic(u,victim,exp);
      record(exp,u.name+" → "+victim.name+" · "+actual+" 피해"+(result.critical?" · 급소":"")+" ("+result.type+")"+(count===2?" · "+(hit+1)+"타":""));
      if(victim.hp===0)handleFaint(exp,victim);
    }
    delete v.helpingHandActive;
  }
  function finalize(exp){
    if(!exp.party.some(alive)){
      G.exploration.recall(exp.id,"파티 전멸 · 탐험 종료");
    }else if(!exp.enemies.some(alive))finish(exp);
  }
  function step(exp){
    if(exp.mode!=="combat")return;
    if(!exp.plans)beginRound(exp);
    // Fainted members need no extra timer turn.
    while(exp.turnIndex<exp.order.length&&!alive(exp.order[exp.turnIndex]))exp.turnIndex++;
    if(exp.turnIndex>=exp.order.length)beginRound(exp);
    // Revalidate every remaining actor, not just the next one. A PP gain or
    // loss can change a strong move's priority before its personal turn.
    // Opening moves are fixed and PP independent; no late opening selection.
    const done=exp.order.slice(0,exp.turnIndex);
    const pending=exp.order.slice(exp.turnIndex).filter(alive);
    const weatherChanged=exp.orderWeather!==exp.weather?.kind;
    const terrainChanged=exp.orderTerrain!==exp.terrain?.kind;
    let changed=!!exp.formPlanChanged||weatherChanged||terrainChanged||!!exp.tailwindDirty;
    if(weatherChanged)for(const unit of pending){
      for(const id of Pokemon.activeAbilities(unit)){
        const ability=window.POKE_ABILITIES?.[id];
        if(ability?.speed&&ability.speed.weather===exp.weather?.kind)record(exp,unit.name+" · "+ability.name+" 발동");
      }
    }
    exp.formPlanChanged=false;exp.tailwindDirty=false;exp.orderWeather=exp.weather?.kind;exp.orderTerrain=exp.terrain?.kind;
    for(const u of pending){
      if(u.charge||u.battleStatus?.volatile?.repeat)continue;
      const initial=exp.plans.get(u);
      if(initial&&initial.move.usage!=="quick"&&u.pp<100){
        exp.plans.set(u,null);changed=true;
      }else if(!initial&&u.pp>=100){
        const id=exp.roundMoves.get(u)?.[1],move=window.POKE_MOVES[id];
        if(move?.usage==="strong"){exp.plans.set(u,{moveId:id,move});changed=true;}
      }
    }
    if(changed){
      const next=exp.order[exp.turnIndex];
      exp.order=pending;sortRemaining(exp);exp.order=done.concat(exp.order);
      if(exp.order[exp.turnIndex]!==next)record(exp,"PP 변화 · 행동 순서 재계산");
    }
    const unit=exp.order[exp.turnIndex++];
    if(!unit||!alive(unit))return;
    const volatile=S.ensure(unit).volatile;
    // U-turn applies to precisely the next personal turn; a strong move,
    // status interruption or recharge still consumes its one-turn window.
    const doubleBasic=!!volatile.nextBasicDouble;
    delete volatile.nextBasicDouble;
    const finishPersonalTurn=()=>{
      if(S.afterPersonalTurn(unit,exp))record(exp,unit.name+" · 하품으로 잠듦");
      if(volatile.soundBlockTurns>0){
        if(--volatile.soundBlockTurns===0)record(exp,unit.name+" · 소리 기술 봉쇄 종료");
      }
    };
    if(unit.battleStatus?.volatile?.recharge){
      delete unit.battleStatus.volatile.recharge;
      record(exp,unit.name+" · 재충전으로 행동 불가");
      finishPersonalTurn();
      finalize(exp);
      if(exp.mode!=="combat")return;
      let next=exp.turnIndex;
      while(next<exp.order.length&&!alive(exp.order[next]))next++;
      if(next>=exp.order.length)resolveRoundEnd(exp);
      return;
    }
    const interruption=S.beforeAction(unit,Math.random,exp);
    if(interruption)M.cancelCharge(exp,unit);
    if(interruption==="confusion"){
      const amount=Damage.confusionDamage(unit);
      unit.hp=Math.max(0,unit.hp-amount);
      record(exp,unit.name+" 혼란 자해 · "+amount+" 피해");
      if(unit.hp===0)handleFaint(exp,unit);
    } else if(interruption)record(exp,unit.name+" · "+interruption);
    else {
      const plan=exp.plans.get(unit);
      if(plan?.move?.tags?.includes("소리")&&volatile.soundBlockTurns>0){
        record(exp,unit.name+" · 소리 기술 봉쇄로 기본공격 실행");
        fallbackAttack(exp,unit,doubleBasic?2:1);
      }else if(plan&&(unit.charge||unit.battleStatus?.volatile?.repeat||plan.move.usage==="quick"||unit.pp>=100)){
        // Select the target NOW using current HP, status and living members.
        const withTarget=T.selectTarget(exp,unit,{...plan,move:M.resolve(plan.move,exp.weather,exp.terrain,unit)});
        if(withTarget)M.execute(exp,unit,{...withTarget,move:plan.move},u=>handleFaint(exp,u));
        else if(unit.charge)M.cancelCharge(exp,unit);
        else record(exp,unit.name+" · 대상 없음 · 행동 실패 (PP 유지)");
      }else fallbackAttack(exp,unit,doubleBasic?2:1);
    }
    finishPersonalTurn();
    finalize(exp);
    if(exp.mode!=="combat")return;
    // End-of-round effects apply after every living combatant has had its chance.
    // Fainted members cannot require an extra timer tick.
    let next=exp.turnIndex;
    while(next<exp.order.length&&!alive(exp.order[next]))next++;
    if(next<exp.order.length)return;
    resolveRoundEnd(exp);
  }
  function resolveRoundEnd(exp){
    for(const member of [...exp.party,...exp.enemies].filter(alive)){
      const residual=S.afterAction(member);
      if(residual){
        member.hp=Math.max(0,member.hp-residual);
        record(exp,member.name+" 상태이상 피해 "+residual);
        if(member.hp===0)handleFaint(exp,member);
      }
    }
    // The terrain/weather effects resolve before their duration decreases.
    for(const effect of S.fieldEndRound(exp)){
      const desc=effect.kind==="sandstorm"?"모래바람 피해":"그래스필드 회복";
      record(exp,effect.unit.name+" · "+desc+" "+effect.amount);
      if(effect.unit.hp===0)handleFaint(exp,effect.unit);
    }
    M.endRoundHazards(exp,u=>handleFaint(exp,u));
    // Eevee family Wish is delayed until the next complete round end.
    for(const wish of [...(exp.wishes||[])])if(wish.dueRound<=exp.round){
      for(const ally of (wish.side==="ally"?exp.party:exp.enemies).filter(u=>u.hp>0)){
        const amount=Math.min(ally.maxHp-ally.hp,wish.amount);
        ally.hp+=amount;if(amount)record(exp,ally.name+" · 희망사항 HP "+amount+" 회복");
      }
    }
    if(exp.wishes)exp.wishes=exp.wishes.filter(w=>w.dueRound>exp.round);
    for(const member of [...exp.party,...exp.enemies].filter(alive))if(S.ensure(member).volatile.aquaRing){
      const amount=Math.min(member.maxHp-member.hp,Math.floor(member.maxHp/16));
      member.hp+=amount;if(amount)record(exp,member.name+" · 아쿠아링 HP "+amount+" 회복");
    }
    for(const member of [...exp.party,...exp.enemies].filter(alive)){
      if(S.cureAtRoundEnd(member,Math.random,exp))record(exp,member.name+" · 탈피로 주요 상태이상 치료");
    }
    for(const member of [...exp.party,...exp.enemies]){
      const v=S.ensure(member).volatile;delete v.removedType;delete v.flinch;delete v.rankRaisedThisRound;
      if(!alive(member))continue;
      for(const id of Pokemon.activeAbilities(member)){
        const a=window.POKE_ABILITIES?.[id],r=a?.residual;
        if(r&&r.weather===exp.weather?.kind){const amount=Math.min(member.hp,Math.floor(member.maxHp/r.denominator));member.hp-=amount;record(exp,member.name+" · "+a.name+" "+amount+" 피해");if(!alive(member)){handleFaint(exp,member);break;}}
        const h=a?.healing;
        if(h&&h.weather===exp.weather?.kind&&member.hp<member.maxHp){
          const amount=Math.min(member.maxHp-member.hp,Math.max(1,Math.floor(member.maxHp/h.denominator)));
          member.hp+=amount;record(exp,member.name+" · "+a.name+" "+amount+" 회복");
        }
      }
    }
    for(const [side,walls] of Object.entries(exp.screens||{})){
      for(const key of ["reflect","light"])if(walls[key]>0)walls[key]--;
      if(!walls.reflect&&!walls.light)delete exp.screens[side];
    }
    for(const [side,wind] of Object.entries(exp.tailwind||{})){
      if(--wind.remaining<=0){delete exp.tailwind[side];record(exp,side+" 진영 순풍 종료");}
    }
    for(const key of ["weather","terrain"]){
      if(exp[key]&&--exp[key].remaining<=0){record(exp,key+" 효과 종료");exp[key]=null;}
    }
    finalize(exp);
  }
  G.combat={start:startCombat,step,clear};
})();