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
    return r<.35?2:r<.70?3:r<.85?4:5;
  }
  function execute(exp,user,plan,applyFaint){
    const G=window.PokeTree,move=plan.move;
    // Every recoil attack is single-target in PokeTree, including originally
    // spread moves. Reject invalid data rather than silently attacking a group.
    if(move.effect==="recoil"&&move.target!=="enemy")
      throw Error("반동 공격은 단일 적 대상이어야 합니다.");
    const quick=move.usage==="quick";
    if(!quick&&(!Number.isFinite(user.pp)||user.pp<100))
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
    if(!chosen.length)return {failed:true,reason:"no-target"};
    if(!quick)user.pp-=100;
    G.record(exp,user.name+" · "+move.name+(quick?" 속공 사용 (PP 변화 없음)":" 강공 사용 (PP -100)"));
    const faintCandidates=new Set();
    let recoil=0;
    for(const target of chosen){
      // Psychic Terrain protects grounded foes from positive-priority attacks.
      if(exp.terrain?.kind==="psychic"&&move.priority>0&&
         (["enemy","twoEnemies"].includes(move.target))&&S.grounded(target)){
        G.record(exp,target.name+" · 사이코필드로 우선도 기술 차단");continue;
      }
      const probability=S.accuracy(move,user,target);
      if(move.accuracyMode!=="per-hit"&&Math.random()>=probability){G.record(exp,move.name+" · "+target.name+"에게 빗나감");continue;}
      if(move.effect==="heal"){
        const actual=Math.min(target.maxHp-target.hp,healAmount(user,target,move.target==="allies"));
        target.hp+=actual;G.record(exp,target.name+" HP "+actual+" 회복");continue;
      }
      if(move.effect==="rank"){
        for(const change of (exp.weather?.kind==="sun"&&move.sunRanks?move.sunRanks:move.ranks||[move.rank])){
          S.rank(target,change.stat,change.stages);G.record(exp,target.name+"의 "+change.stat+" 랭크 변화");
        }
        continue;
      }
      if(move.effect==="status"){
        // E.g. Thunder Wave cannot paralyze Ground targets (Electric immunity).
        if(move.type==="electric"&&D.effectiveness(move.type,target)===0){
          G.record(exp,target.name+"에게 "+move.name+" 효과 없음");continue;
        }
        if(S.inflict(target,move.status,exp))G.record(exp,target.name+" · "+move.status+" 상태이상");
        continue;
      }
      if(move.effect==="weather"){exp.weather={kind:move.weather,remaining:move.duration};G.record(exp,"날씨: "+move.weather);continue;}
      if(move.effect==="terrain"){exp.terrain={kind:move.terrain,remaining:move.duration};G.record(exp,"필드: "+move.terrain);continue;}
      // Two distinct target slots are not two strikes on a lone opponent.
      const count=move.target==="twoEnemies"?1:hitCount(move);
      for(let i=0;i<count;i++){
        // Certain original multi-hit moves check accuracy on every hit and
        // terminate on their first miss. Others check only once above.
        if(move.accuracyMode==="per-hit"&&Math.random()>=probability){
          G.record(exp,move.name+" · "+(i+1)+"타 빗나감 · 연속 공격 종료");break;
        }
        // Confirmed PokeTree rule: run every hit, even after reaching 0 HP.
        const result=D.roll(user,target,{move,weather:exp.weather,terrain:exp.terrain});
        const actual=Math.min(target.hp,result.damage);
        target.hp=Math.max(0,target.hp-result.damage);
        if(move.type==="fire"&&result.effectiveness>0&&S.thawFromFire(target))
          G.record(exp,target.name+" 얼음 상태 해제 (불꽃 기술)");
        G.record(exp,move.name+" → "+target.name+" "+(i+1)+"타 · "+actual+" 피해"+(result.critical?" · 급소":""));
        if(result.damage>0&&move.secondary&&Math.random()*100<move.secondary.chance&&S.inflict(target,move.secondary.kind,exp))
          G.record(exp,target.name+" · "+move.secondary.kind+" 상태이상");
        if(move.effect==="drain"&&actual>0){
          const amount=Math.max(1,Math.floor(actual*move.drain));
          const recovered=Math.min(user.maxHp-user.hp,amount);
          user.hp+=recovered;G.record(exp,user.name+" HP "+recovered+" 흡수");
        }
        if(move.effect==="recoil")recoil+=actual;
      }
      if(target.hp===0)faintCandidates.add(target);
    }
    if(move.effect==="recoil"&&recoil>0){
      const damage=Math.max(1,Math.floor(recoil*move.recoil));
      user.hp=Math.max(0,user.hp-damage);
      G.record(exp,user.name+" 반동 "+damage+" 피해");
    }
    if(move.effect==="selfdestruct"){
      user.hp=0;G.record(exp,user.name+" 자폭");
    }
    // All self-inflicted fainting resolves before enemy experience distribution.
    if(user.hp===0)applyFaint(user,false);
    for(const target of faintCandidates)if(target!==user&&target.hp===0)applyFaint(target,target.side==="enemy");
    return {failed:false};
  }
  window.PokeMoveEffects=Object.freeze({execute,healAmount,hitCount});
})();