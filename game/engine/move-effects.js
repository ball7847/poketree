/* Executable effects for verified move IDs. Incomplete original mechanics
 * remain unregistered instead of guessed. */
(() => {
  "use strict";
  const S=window.PokeBattleStatus,D=window.PokeDamage;
  function healAmount(user,target,area=false){
    const base=Math.floor((target.maxHp+user.spAttack)/4);
    return area||user!==target?Math.floor(base*2/3):base;
  }
  function hitCount(move,rng=Math.random){
    if(Number.isInteger(move.fixedHits)&&move.fixedHits>0)return move.fixedHits;
    if(!move.hits)return 1;
    const r=rng();
    if(move.name==="바늘미사일")return r<.375?2:r<.75?3:r<.875?4:5;
    return r<.35?2:r<.70?3:r<.85?4:5;
  }
  function resolve(move,weather,terrain,user){
    const variant=move?.weatherVariants?.[weather?.kind];
    let result=variant?{...move,...variant}:move;
    if(result?.weatherAccuracy&&Object.hasOwn(result.weatherAccuracy,weather?.kind)){
      result={...result,accuracy:result.weatherAccuracy[weather.kind]};
    }
    if(result?.terrainPulse&&user&&S.grounded(user)&&terrain&&terrain.kind&&terrain.kind!=="none"){
      const types={electric:"electric",grassy:"grass",psychic:"psychic",misty:"fairy"};
      return types[terrain.kind]?{...result,type:types[terrain.kind],power:100}:result;
    }
    const abilities=user?window.PokePokemon.activeAbilities(user):[];
    if(result?.category!=="status"&&!/^(거다이|다이)/.test(result?.name||"")){
      if(abilities.includes("normalize"))result={...result,type:"normal",power:Math.floor(result.power*1.2)};
      else if(abilities.includes("pixilate")&&result.type==="normal")result={...result,type:"fairy",power:Math.floor(result.power*1.2)};
    }
    return result;
  }
  const teams=(exp,user)=>user.side==="ally"?[exp.party,exp.enemies]:[exp.enemies,exp.party];
  function addHazard(exp,side,hazard){
    const hazards=exp.hazards||(exp.hazards=new Map());
    const key=side+":"+hazard.id;
    window.PokeTree.record(exp,hazards.has(key)?"장판 갱신 · "+hazard.id:"장판 생성 · "+hazard.id);
    hazards.set(key,{...hazard,side,remaining:hazard.duration});
  }
  function endRoundHazards(exp,applyFaint){
    for(const [key,hazard] of exp.hazards||[]){
      const units=hazard.side==="ally"?exp.party:exp.enemies;
      for(const unit of units){
        if(unit.hp<=0||window.PokePokemon.template(unit.species,unit.form).form.types.includes(hazard.immuneType))continue;
        const damage=Math.min(unit.hp,D.fixedValue(unit,unit,hazard.damage));
        unit.hp-=damage;
        window.PokeTree.record(exp,unit.name+" · 장판 고정 피해 "+damage);
        if(unit.hp===0)applyFaint(unit);
      }
      if(--hazard.remaining===0){exp.hazards.delete(key);window.PokeTree.record(exp,"장판 종료 · "+hazard.id);}
    }
  }
  function cancelCharge(exp,user){
    if(!user.charge)return;
    user.pp+=user.charge.paid;
    user.charge=null;
    window.PokeTree.record(exp,user.name+" · 충전 취소 (PP 반환)");
  }
  // Contract for a future berry catalog: an adapter may consume a documented
  // equipped berry and apply its effect. Without an adapter no items are invented.
  function consumeTargetBerry(exp,user,target,move){
    const system=window.PokeBerrySystem;
    if(!system||typeof system.consumeFromTarget!=="function")return false;
    return system.consumeFromTarget({exp,user,target,move})===true;
  }
  function effectiveSpAttack(user){
    const stage=S.ensure(user).ranks.spAttack;
    const factor=stage>=0?1+.2*stage:1/(1+.2*Math.abs(stage));
    return Math.floor(user.spAttack*factor);
  }
  function execute(exp,user,plan,applyFaint){
    const G=window.PokeTree,move=resolve(plan.move,exp.weather,exp.terrain,user),charging=user.charge;
    const release=charging?.move===plan.move;
    const repeating=!!user.battleStatus?.volatile?.repeat&&user.battleStatus.volatile.repeat.moveId===plan.moveId;
    // Every recoil attack is single-target in PokeTree, including originally
    // spread moves. Reject invalid data rather than silently attacking a group.
    if(move.effect==="recoil"&&move.target!=="enemy")
      throw Error("반동 공격은 단일 적 대상이어야 합니다.");
    const quick=move.usage==="quick";
    if(!quick&&!release&&!repeating&&(!Number.isFinite(user.pp)||user.pp<100))
      return {failed:true,reason:"insufficient-pp"};
    const targets=window.PokeTargeting.candidates(exp,user,move);
    let chosen=targets;
    if(move.target==="twoEnemies"){
      if(!Array.isArray(plan.targetIds)||plan.targetIds.length>2)return {failed:true,reason:"invalid-targets"};
      chosen=[...new Set(plan.targetIds)].map(id=>targets.find(u=>u.id===id)).filter(Boolean);
    }else if(!["enemies","allies","others","field"].includes(move.target)){
      const t=targets.find(u=>u.id===plan.targetId);
      if(!t)return {failed:true};
      chosen=[t];
    }
    if(!chosen.length){if(release)cancelCharge(exp,user);return {failed:true,reason:"no-target"};}
    if(!quick&&!release&&!repeating)user.pp-=100;
    if(!release&&move.charge&&(!move.charge.skipWeather||move.charge.skipWeather!==exp.weather?.kind)){
      user.charge={move:plan.move,moveId:plan.moveId,paid:100};
      G.record(exp,user.name+" · "+move.name+" 충전 시작 (PP -100)");
      return {failed:false,charging:true};
    }
    if(release)user.charge=null;
    if(move.thawSelf)S.thawFromFire(user);
    G.record(exp,user.name+" · "+move.name+(release?" 충전 기술 발사":repeating?" 연속행동 (PP 변화 없음)":quick?" 속공 사용 (PP 변화 없음)":" 강공 사용 (PP -100)"));
    const [allies]=teams(exp,user);
    if(move.effect==="aquaRing"){S.ensure(user).volatile.aquaRing=true;G.record(exp,user.name+" · 아쿠아링 유지");return {failed:false};}
    if(move.effect==="wish"){
      (exp.wishes||(exp.wishes=[])).push({side:user.side,dueRound:exp.round+1,amount:Math.floor(user.maxHp/10)});
      G.record(exp,user.name+" · 희망사항 다음 라운드 종료 예약");return {failed:false};
    }
    if(move.effect==="helpingHand"){
      for(const ally of allies.filter(x=>x!==user&&x.hp>0))S.ensure(ally).volatile.helpingHand=true;
      G.record(exp,user.name+" · 아군 다음 공격 위력 2배");return {failed:false};
    }
    if(move.effect==="tailwind"){
      const state=exp.tailwind||(exp.tailwind={});
      state[user.side]={remaining:move.tailwind.duration,multiplier:move.tailwind.multiplier};
      exp.tailwindDirty=true;
      G.record(exp,user.name+" · 순풍 4라운드 (스피드 ×2)");
      return {failed:false};
    }
    if(move.effect==="ward"){
      const side=user.side;
      (exp.protection||(exp.protection={}))[side]=exp.round;
      const screens=exp.screens||(exp.screens={});
      screens[side]={reflect:move.ward.duration,light:move.ward.duration};
      G.record(exp,user.name+" · 아군 전체 방어, 리플렉터·빛의장막 설치 (2라운드)");
      return {failed:false};
    }
    const volatile=S.ensure(user).volatile;
    if(move.category!=="status"){volatile.helpingHandActive=!!volatile.helpingHand;delete volatile.helpingHand;}
    let activated=false,blockedByWard=false,successfulSelfFaint=false;
    const faintCandidates=new Set();
    let recoil=0,damaged=false,knockoutByMove=false;
    for(let target of chosen){
      if(target.side!==user.side&&exp.protection&&exp.round!=null&&exp.protection[target.side]===exp.round){
        G.record(exp,target.name+" · 다이월로 기술 차단");
        blockedByWard=true;continue;
      }
      // Psychic Terrain protects grounded foes from positive-priority attacks.
      if(exp.terrain?.kind==="psychic"&&move.priority>0&&
         (["enemy","twoEnemies"].includes(move.target))&&S.grounded(target)){
        G.record(exp,target.name+" · 사이코필드로 우선도 기술 차단");continue;
      }
      activated=true;
      if(move.category==="status"&&target.side!==user.side&&G.Pokemon.activeAbilities(target).includes("magic-bounce")){
        G.record(exp,target.name+" · 매직미러 반사");target=user;
      }
      if(move.effect==="yawn"){
        if(target.battleStatus?.major||S.ensure(target).volatile.yawnPending||
          (S.grounded(target)&&["electric","misty"].includes(exp.terrain?.kind))||
          (exp.weather?.kind==="sun"&&G.Pokemon.activeAbilities(target).includes("leaf-guard")))G.record(exp,target.name+" · 하품 실패");
        else {S.ensure(target).volatile.yawnPending=true;G.record(exp,target.name+" · 다음 개인 턴 종료에 수면 예약");}
        continue;
      }
      if(move.requiresTargetAttack){
        // Sucker Punch checks the target's chosen action in this round, not merely its speed.
        const targetPlan=exp.plans?.get(target);
        if(targetPlan&&targetPlan.move?.category==="status"){
          G.record(exp,move.name+" · "+target.name+"은 공격 행동을 선택하지 않았습니다.");continue;
        }
      }
      if(move.blockPpGainOnUse)S.ensure(user).volatile.blockPpGain=true;
      const probability=S.accuracy(move,user,target,exp.weather)*(move.category==="physical"&&G.Pokemon.activeAbilities(user).includes("hustle")?.8:1);
      if(move.accuracyMode!=="per-hit"&&Math.random()>=probability){G.record(exp,move.name+" · "+target.name+"에게 빗나감");continue;}
      const defenseAbilities=G.Pokemon.activeAbilities(target);
      if(user!==target&&((move.type==="water"&&defenseAbilities.includes("water-absorb"))||(move.type==="electric"&&defenseAbilities.includes("volt-absorb")))){
        const healed=Math.min(target.maxHp-target.hp,Math.floor(target.maxHp/4));target.hp+=healed;
        G.record(exp,target.name+" · 타입 흡수, HP "+healed+" 회복");continue;
      }
      if(user!==target&&move.type==="fire"&&defenseAbilities.includes("flash-fire")){
        S.ensure(target).volatile.flashFire=true;G.record(exp,target.name+" · 타오르는불꽃 공격 무효 및 불꽃 강화");continue;
      }
      if(move.type==="electric"&&defenseAbilities.includes("lightning-rod")&&user!==target){
        S.rank(target,"spAttack",1);G.record(exp,target.name+" · 피뢰침: 전기 기술 무효 / 특공 +1");continue;
      }
      if(move.effect==="heal"){
        const ratio=move.healByWeather?.[exp.weather?.kind]??move.healByWeather?.default;
        const amount=ratio?Math.floor(target.maxHp*ratio[0]/ratio[1]):healAmount(user,target,move.target==="allies");
        const actual=Math.min(target.maxHp-target.hp,amount);
        target.hp+=actual;if(move.removeType)S.ensure(target).volatile.removedType=move.removeType;G.record(exp,target.name+" HP "+actual+" 회복");continue;
      }
      if(move.effect==="rank"){
        for(const change of (exp.weather?.kind==="sun"&&move.sunRanks?move.sunRanks:move.ranks||[move.rank])){
          S.rank(target,change.stat,change.stages);
          if(change.stat==="speed"){exp.speeds?.set(target,S.speed(target));exp.formPlanChanged=true;}
          G.record(exp,target.name+"의 "+change.stat+" 랭크 변화");
        }
        if(move.selfDebuff)for(const change of move.selfDebuff){
          S.rank(user,change.stat,change.stages);G.record(exp,user.name+"의 "+change.stat+" 랭크 변화");
        }
        continue;
      }
      if(move.effect==="status"){
        // Powders do not affect Grass Pokémon; do not change other status moves.
        if(move.tags?.includes("가루")&&S.types(target).includes("grass")){
          G.record(exp,target.name+" · 가루 기술 무효");continue;
        }
        // E.g. Thunder Wave cannot paralyze Ground targets (Electric immunity).
        if(move.type==="electric"&&D.effectiveness(move.type,target)===0){
          G.record(exp,target.name+"에게 "+move.name+" 효과 없음");continue;
        }
        if(S.inflict(target,move.status,{...exp,source:user}))G.record(exp,target.name+" · "+move.status+" 상태이상");
        continue;
      }
      if(move.effect==="weather"){exp.weather={kind:move.weather,remaining:move.duration};G.record(exp,"날씨: "+move.weather);continue;}
      if(move.effect==="terrain"){exp.terrain={kind:move.terrain,remaining:move.duration};exp.formPlanChanged=true;G.record(exp,"필드: "+move.terrain);continue;}
      // Two distinct target slots are not two strikes on a lone opponent.
      const count=move.target==="twoEnemies"?1:hitCount(move);
      for(let i=0;i<count;i++){
        // Certain original multi-hit moves check accuracy on every hit and
        // terminate on their first miss. Others check only once above.
        if(move.accuracyMode==="per-hit"&&Math.random()>=probability){
          G.record(exp,move.name+" · "+(i+1)+"타 빗나감 · 연속 공격 종료");break;
        }
        // Confirmed PokeTree rule: run every hit, even after reaching 0 HP.
        const result=D.roll(user,target,{move,weather:exp.weather,terrain:exp.terrain,screens:exp.screens,onAbility:(unit,name)=>G.record(exp,unit.name+" · "+name+" 발동")});
        const actual=Math.min(target.hp,result.damage);
        if(move.selfFaintOnHit&&result.effectiveness!==0)successfulSelfFaint=true;
        target.hp=Math.max(0,target.hp-result.damage);
        if(actual>0)damaged=true;
        if(actual>0&&target.hp===0)knockoutByMove=true;
        if(move.type==="fire"&&result.effectiveness>0&&S.thawFromFire(target))
          G.record(exp,target.name+" 얼음 상태 해제 (불꽃 기술)");
        G.record(exp,move.name+" → "+target.name+" "+(i+1)+"타 · "+actual+" 피해"+(result.critical?" · 급소":""));
        if(actual>0&&move.tags?.includes("접촉"))S.contactStatic(user,target,exp);
        const shieldDust=G.Pokemon.activeAbilities(target).includes("shield-dust");
        if(result.damage>0&&!shieldDust&&move.confuseIfRankRaisedThisRound&&S.ensure(target).volatile.rankRaisedThisRound&&S.inflict(target,"confusion",{...exp,source:user}))G.record(exp,target.name+" · 매혹의보이스 혼란");
        if(result.damage>0&&!shieldDust&&move.secondary&&Math.random()*100<move.secondary.chance&&S.inflict(target,move.secondary.kind,{...exp,source:user}))
          G.record(exp,target.name+" · "+move.secondary.kind+" 상태이상");
        if(actual>0&&!shieldDust&&target.hp>0&&move.flinch&&Math.random()*100<move.flinch&&!exp.order?.slice(0,exp.turnIndex).includes(target))S.ensure(target).volatile.flinch=true;
        if(actual>0&&!shieldDust&&target.hp>0&&move.hitRank&&Math.random()*100<move.hitRank.chance){
          for(const change of move.hitRank.ranks){S.rank(target,change.stat,change.stages);G.record(exp,target.name+"의 "+change.stat+" 랭크 변화");}
        }
        if(actual>0&&move.selfHitRank&&Math.random()*100<move.selfHitRank.chance){
          for(const change of move.selfHitRank.ranks){S.rank(user,change.stat,change.stages);G.record(exp,user.name+"의 "+change.stat+" 랭크 변화");}
        }
        if(move.soundBlockTurns&&actual>0&&target.hp>0){
          S.ensure(target).volatile.soundBlockTurns=move.soundBlockTurns;
          G.record(exp,target.name+" · 소리 기술 2회 개인 턴 동안 봉쇄");
        }
        if(move.consumeBerry&&actual>0&&consumeTargetBerry(exp,user,target,move))
          G.record(exp,user.name+" · "+target.name+"의 나무열매 섭취 효과 발동");
        if(move.effect==="drain"&&actual>0){
          const amount=move.tags?.includes("흡수")?Math.floor(actual*move.drain):Math.max(1,Math.floor(actual*move.drain));
          const recovered=Math.min(user.maxHp-user.hp,amount);
          user.hp+=recovered;G.record(exp,user.name+" HP "+recovered+" 흡수");
        }
        if(move.spin&&actual>0){
          S.rank(user,"speed",1);
          const v=S.ensure(user).volatile;delete v.bind;delete v.trap;
          for(const key of [...(exp.hazards?.keys()||[])])if(key.startsWith(user.side+":"))exp.hazards.delete(key);
          G.record(exp,user.name+" · 고속스핀: 스피드 +1 및 아군 진영 장판 해제");
        }
        if(move.knockOff&&actual>0){
          const volatile=S.ensure(target).volatile;
          const slot=target.toolSlots?.findIndex((id,i)=>id&&window.POKE_TOOL_DATA.items[id]&&!volatile.knockedOffSlots?.includes(i));
          if(slot>=0){const id=target.toolSlots[slot];
            (volatile.knockedOffSlots||(volatile.knockedOffSlots=[])).push(slot);
            G.tools.recalculate(target);
            G.record(exp,target.name+" · "+window.POKE_TOOL_DATA.items[id].name+" 전투 중 효과 제거");G.change("bags",exp.id);
          }
        }
        if(move.stealTool&&actual>0&&user.side==="ally"&&target.side==="enemy"){
          const slot=target.toolSlots?.findIndex(id=>id&&window.POKE_TOOL_DATA.items[id]);
          if(slot>=0&&user.bag.length<G.DEMO.bagCapacity){
            const id=target.toolSlots[slot];
            target.toolSlots[slot]=null;
            G.tools.recalculate(target);
            user.bag.push("tool:"+id);
            G.record(exp,user.name+" · "+target.name+"에게서 "+window.POKE_TOOL_DATA.items[id].name+" 탈취");
            G.change("bags",exp.id);
          }
        }
        if(move.effect==="recoil")recoil+=actual;
      }
      if(target.hp===0)faintCandidates.add(target);
    }
    if(!activated&&blockedByWard){delete volatile.helpingHandActive;return {failed:false,blocked:true};}
    if(!activated){
      if(!repeating&&(release||!quick)){user.pp+=release?charging.paid:100;G.record(exp,user.name+" · 발동 실패 (PP 반환)");}
      delete volatile.helpingHandActive;return {failed:true,reason:"blocked"};
    }
    if(move.terrainOnUse){exp.terrain={kind:move.terrainOnUse,remaining:move.duration};exp.formPlanChanged=true;G.record(exp,"필드 생성 · "+move.terrainOnUse);}
    if(move.gmaxInfatuation&&damaged)for(const enemy of teams(exp,user)[1].filter(u=>u.hp>0))if(S.infatuate(enemy,user))G.record(exp,enemy.name+" · 거다이포옹 헤롱헤롱");
    if(move.gmaxParalysis)for(const enemy of teams(exp,user)[1].filter(u=>u.hp>0))if(S.inflict(enemy,"paralysis",exp))G.record(exp,enemy.name+" · 거다이만뢰 마비");
    if(move.nextBasicDouble){
      S.ensure(user).volatile.nextBasicDouble=true;
      G.record(exp,user.name+" · 다음 개인 턴의 기본공격 2회 강화");
    }
    if(move.onKnockoutRank&&knockoutByMove){
      for(const [stat,stages] of Object.entries(move.onKnockoutRank)){
        S.rank(user,stat,stages);
        G.record(exp,user.name+" · 마지막일침 처치 보너스 "+stat+" +"+stages);
      }
    }
    if(move.pollenPuff){
      const healBase=Math.max(1,Math.floor(effectiveSpAttack(user)*move.pollenPuff.healNumerator/move.pollenPuff.healDenominator));
      for(const ally of allies.filter(t=>t.hp>0)){
        const restored=Math.min(ally.maxHp-ally.hp,healBase);
        ally.hp+=restored;
        if(restored)G.record(exp,move.name+" → "+ally.name+" HP "+restored+" 회복");
      }
    }
    if(move.rechargeOnDamage&&damaged)S.ensure(user).volatile.recharge=true;
    if(move.repeatTurns){
      const v=S.ensure(user).volatile;
      if(!repeating)v.repeat={moveId:plan.moveId,remaining:move.repeatTurns[Math.floor(Math.random()*move.repeatTurns.length)]};
      if(--v.repeat.remaining===0){delete v.repeat;if(move.selfConfusion)S.inflict(user,"confusion",exp);}
    }
    if(move.enemyRank)for(const enemy of teams(exp,user)[1].filter(u=>u.hp>0)){
      if(G.Pokemon.activeAbilities(enemy).includes("shield-dust"))continue;
      for(const change of move.enemyRank)S.rank(enemy,change.stat,change.stages);
    }
    if(move.hazard)addHazard(exp,chosen[0].side,move.hazard);
    if(move.allyRank)for(const ally of allies.filter(u=>u.hp>0)){
      for(const change of move.allyRank){S.rank(ally,change.stat,change.stages);G.record(exp,ally.name+"의 "+change.stat+" 랭크 변화");}
    }
    if(move.effect==="recoil"&&recoil>0){
      const damage=move.tags?.includes("반동")?Math.floor(recoil*move.recoil):Math.max(1,Math.floor(recoil*move.recoil));
      user.hp=Math.max(0,user.hp-damage);
      G.record(exp,user.name+" 반동 "+damage+" 피해");
    }
    if(successfulSelfFaint){
      user.hp=0;G.record(exp,user.name+" · 목숨걸기로 기절");
    }
    if(move.effect==="selfdestruct"){
      user.hp=0;G.record(exp,user.name+" 자폭");
    }
    // All self-inflicted fainting resolves before enemy experience distribution.
    delete volatile.helpingHandActive;
    if(user.hp===0)applyFaint(user,false);
    for(const target of faintCandidates)if(target!==user&&target.hp===0)applyFaint(target,target.side==="enemy");
    return {failed:false};
  }
  window.PokeMoveEffects=Object.freeze({execute,healAmount,hitCount,resolve,cancelCharge,endRoundHazards});
})();