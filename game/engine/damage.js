/* Damage supports physical, special and unmodified fixed damage.
 * PokeTree-specific per-modifier flooring remains unchanged.
 */
(() => {
  "use strict";
  const chart=window.POKE_TYPE_CHART,P=window.PokePokemon;
  function effectiveness(attackType,defender){
    const defending=window.PokeBattleStatus?.types(defender)??P.template(defender.species,defender.form).form.types;
    return defending.reduce((x,type)=>x*(chart[attackType]?.[type]??1),1);
  }
  function rankFactor(rank){
    if(!Number.isInteger(rank)||rank< -6||rank>6)throw Error("능력치 랭크는 -6~6");
    return rank>=0?1+0.2*rank:1/(1+0.2*Math.abs(rank));
  }
  function weatherDefenseMultiplier(weather,category,defenderTypes){
    if(weather?.kind==="sandstorm"&&category==="special"&&defenderTypes.includes("rock"))return 1.5;
    if(weather?.kind==="snow"&&category==="physical"&&defenderTypes.includes("ice"))return 1.5;
    return 1;
  }
  function fixedAmount(amount){
    if(!Number.isSafeInteger(amount)||amount<0)throw Error("고정 피해량 오류");
    return amount;
  }
  function fixedValue(attacker,defender,spec){
    const formula=window.PokeMoveTags.fixedSpec(spec);
    if(formula.source==="constant")return fixedAmount(formula.amount);
    const value=formula.source==="attackerLevel"?attacker.level:formula.source==="attackerHp"?attacker.hp:formula.source==="targetHp"?defender.hp:defender.maxHp;
    fixedAmount(value);
    // Integer ratio with explicit optional minimum; no implicit damage modifiers.
    const scaled=BigInt(value)*BigInt(formula.numerator)/BigInt(formula.denominator);
    if(scaled>BigInt(Number.MAX_SAFE_INTEGER))throw Error("고정 피해량 범위 오류");
    return fixedAmount(Math.max(formula.minimum??0,Number(scaled)));
  }
  function compute(attacker,defender,{random=100,critical=false,rankAttack,rankDefense,move=null,weather=null,terrain=null,screens=null,onAbility}={}){
    const category=move?.category||P.attackCategory(attacker);
    const damageType=move?.damageType??category;
    if(damageType==="fixed"){
      const eff=move.checkTypeImmunity?effectiveness(move.type,defender):1;
      return {damage:eff===0?0:fixedValue(attacker,defender,move.fixedDamage),
        category,damageType,type:move.type,stab:1,effectiveness:eff,critical:false,random:null};
    }
    if(!Number.isInteger(random)||random<85||random>100)throw Error("난수는 85~100 사이 정수");
    if(!["physical","special"].includes(damageType))throw Error("피해 유형 오류");
    const aKey=move?.attackStat??(damageType==="physical"?"attack":"spAttack"),dKey=move?.defenseStat??(damageType==="physical"?"defense":"spDefense");
    const aRank=rankAttack??(move?.foulPlay?defender.battleStatus?.ranks?.attack:attacker.battleStatus?.ranks?.[aKey])??0,dRank=rankDefense??defender.battleStatus?.ranks?.[dKey]??0;
    const atkRank=critical&&aRank<0?0:aRank;
    const defRank=critical&&dRank>0?0:dRank;
    let attack=Math.max(1,Math.floor((move?.foulPlay?defender.attack:attacker[aKey])*rankFactor(atkRank)));
    const attackerAbilities=P.activeAbilities(attacker);
    const status=attacker.battleStatus?.major?.kind;
    if(damageType==="physical"&&status&&attackerAbilities.includes("guts"))attack=Math.max(1,Math.floor(attack*1.5));
    if(damageType==="physical"&&status==="burn"&&!attackerAbilities.includes("guts"))attack=Math.max(1,Math.floor(attack*.5));
    if(damageType==="physical"&&move&&attackerAbilities.includes("hustle"))attack=Math.max(1,Math.floor(attack*1.5));
    if(damageType==="special")for(const id of P.activeAbilities(attacker)){const a=window.POKE_ABILITIES?.[id],r=a?.specialAttack;if(r&&r.weather===weather?.kind){attack=Math.floor(attack*r.multiplier);onAbility?.(attacker,a.name);}}
    let defense=Math.max(1,Math.floor(defender[dKey]*rankFactor(defRank)));
    const defendingTypes=window.PokeBattleStatus?.types(defender)??P.template(defender.species,defender.form).form.types;
    defense=Math.max(1,Math.floor(defense*weatherDefenseMultiplier(weather,damageType,defendingTypes)));
    const isBasicAttack=move===null;
    const type=isBasicAttack?P.normalAttackType(attacker):move.type;
    const types=window.PokeBattleStatus?.types(attacker)??P.template(attacker.species,attacker.form).form.types;
    // Basic attacks are always typeless: 1x effectiveness and no STAB.
    const stab=isBasicAttack?1:types.includes(type)?(attackerAbilities.includes("adaptability")?2:1.5):1;
    const eff=isBasicAttack?1:move?.freezeDry?defendingTypes.reduce((v,t)=>v*(t==="water"?2:chart[type]?.[t]??1),1):effectiveness(type,defender);
    let power=move?.hpScaledPower?Math.max(1,Math.floor(move.hpScaledPower*attacker.hp/attacker.maxHp)):move?.power??10;
    if(move?.knockOff&&defender.toolSlots?.some((id,slot)=>id&&window.POKE_TOOL_DATA.items[id]&&!defender.battleStatus?.volatile?.knockedOffSlots?.includes(slot)))power*=1.5;
    if(attacker.battleStatus?.volatile?.helpingHandActive)power*=2;
    if(move&&type==="fire"&&attacker.battleStatus?.volatile?.flashFire)power*=1.5;
    if(move?.statusPowerMultiplier&&["burn","poison","toxic","paralysis"].includes(attacker.battleStatus?.major?.kind))
      power*=move.statusPowerMultiplier;
    if(!Number.isFinite(power)||power<=0||(!move?.knockOff&&!Number.isSafeInteger(power)))throw Error("위력 정보 오류");
    const levelTerm=Math.floor(2*attacker.level/5)+2;
    const base=Math.floor(Math.floor(levelTerm*power*attack/defense)/50)+2;
    if(eff===0)return {damage:0,category,damageType,type,stab,effectiveness:eff,critical,random};
    let damage=base;
    if(critical){
      damage=Math.floor(damage*1.5);
      if(attackerAbilities.includes("sniper"))damage=Math.floor(damage*1.5);
    }
    damage=Math.floor(damage*random/100);
    damage=Math.floor(damage*stab);
    if(weather?.kind==="rain"){
      if(type==="water")damage=Math.floor(damage*1.5);
      if(type==="fire")damage=Math.floor(damage*.5);
    } else if(weather?.kind==="sun"){
      if(type==="fire")damage=Math.floor(damage*1.5);
      if(type==="water")damage=Math.floor(damage*.5);
    }
    // Terrain attack boosts require a grounded attacker.
    const grounded=!types.includes("flying");
    if(grounded&&terrain?.kind==="electric"&&type==="electric")damage=Math.floor(damage*1.3);
    if(grounded&&terrain?.kind==="grassy"&&type==="grass")damage=Math.floor(damage*1.3);
    if(grounded&&terrain?.kind==="psychic"&&type==="psychic")damage=Math.floor(damage*1.3);
    if(terrain?.kind==="misty"&&type==="dragon"&&!defendingTypes.includes("flying"))
      damage=Math.floor(damage*.5);
    for(const defendingType of defendingTypes)
      damage=Math.floor(damage*(move?.freezeDry&&defendingType==="water"?2:chart[type]?.[defendingType]??1));
    if(!isBasicAttack){
      for(const [role,unit] of [["attacker",attacker],["defender",defender]]){
        for(const id of P.activeAbilities(unit)){
          const ability=window.POKE_ABILITIES?.[id],rule=ability?.damage;
          if(rule?.role!==role||(rule.types&&!rule.types.includes(type))||(rule.tag&&!move.tags?.includes(rule.tag)))continue;
          if(rule.maxHpRatio&&unit.hp*rule.maxHpRatio[1]>unit.maxHp*rule.maxHpRatio[0])continue;
          damage=Math.floor(damage*rule.multiplier);
          onAbility?.(unit,ability.name);
        }
      }
    }
    if(screens&&attacker.side!==defender.side&&move?.damageType!=="fixed"){
      const wall=screens[defender.side];
      if(wall?.[damageType==="physical"?"reflect":"light"]>0)damage=Math.floor(damage*.5);
    }
    // Tinted Lens doubles the final resisted attack result; immunities remain zero.
    if(move&&eff>0&&eff<1&&P.activeAbilities(attacker).includes("tinted-lens"))damage=Math.floor(damage*2);
    damage=Math.max(1,damage);
    return {damage,category,damageType,type,stab,effectiveness:eff,critical,random};
  }
  function criticalChance(rank=0){return [.05,.125,.5,1][Math.min(3,Math.max(0,rank))];}
  function roll(attacker,defender,options={}){
    if(options.move?.damageType==="fixed")return compute(attacker,defender,options);
    const rng=options.rng||Math.random;
    const forced=options.move?.criticalAlways===true||options.move?.criticalAgainstTypes?.some(t=>P.template(defender.species,defender.form).form.types.includes(t))===true;
    const critical=forced||rng()<criticalChance(options.move?.criticalRankBonus??0);
    const random=85+Math.floor(rng()*16);
    return compute(attacker,defender,{...options,critical,random});
  }
  function confusionDamage(unit,rng=Math.random){
    // Original-style typeless, power 40 physical self-hit, never critical/STAB.
    const lvl=Math.floor(2*unit.level/5)+2;
    const atk=Math.max(1,Math.floor(unit.attack*rankFactor(unit.battleStatus?.ranks?.attack??0)));
    const def=Math.max(1,Math.floor(unit.defense*rankFactor(unit.battleStatus?.ranks?.defense??0)));
    const base=Math.floor(Math.floor(lvl*40*atk/def)/50)+2;
    return Math.max(1,Math.floor(base*(85+Math.floor(rng()*16))/100));
  }
  window.PokeDamage=Object.freeze({compute,roll,criticalChance,effectiveness,confusionDamage,weatherDefenseMultiplier,fixedAmount,fixedValue});
})();