/* Persistent per-expedition status, with per-battle transient effects. */
(() => {
  "use strict";
  const stats=["attack","defense","spAttack","spDefense","speed","accuracy","evasion"];
  const create=()=>({ranks:Object.fromEntries(stats.map(k=>[k,0])),major:null,confusion:0,volatile:{}});
  function ensure(u){return u.battleStatus||(u.battleStatus=create());}
  function rank(u,key,delta){
    if(!stats.includes(key)||!Number.isInteger(delta))throw Error("랭크 변경 오류");
    const s=ensure(u),abilities=window.PokePokemon?.activeAbilities(u)||[];
    if(key==="accuracy"&&delta<0&&abilities.includes("keen-eye"))return s.ranks[key];
    if(key==="defense"&&delta<0&&abilities.includes("big-pecks"))return s.ranks[key];
    const old=s.ranks[key];
    s.ranks[key]=Math.max(-6,Math.min(6,s.ranks[key]+delta));
    if(s.ranks[key]>old)s.volatile.rankRaisedThisRound=true;
    return s.ranks[key];
  }
  function contactStatic(attacker,defender,exp,roll=Math.random){
    for(const [owner,other] of [[attacker,defender],[defender,attacker]]){
      if(window.PokePokemon.activeAbilities(owner).includes("static")&&roll()<.3)inflict(other,"paralysis",exp);
      if(window.PokePokemon.activeAbilities(owner).includes("cute-charm")&&roll()<.3)infatuate(other,owner);
    }
  }
  function stage(value){
    const rank=Math.max(-6,Math.min(6,value));
    return rank>=0?(3+rank)/3:3/(3-rank);
  }
  function infatuate(target,source){
    if(!target||!source||target.hp<=0||source.hp<=0||target.gender==="genderless"||source.gender==="genderless"||target.gender===source.gender)return false;
    const v=ensure(target).volatile;if(v.infatuatedBy)return false;
    v.infatuatedBy=source.id;return true;
  }
  function accuracy(move,attacker,defender,weather){
    const P=window.PokePokemon;
    if(P.activeAbilities(attacker).includes("no-guard")||P.activeAbilities(defender).includes("no-guard"))return 1;
    if(move.accuracy==null||move.alwaysHitType&&P.template(attacker.species,attacker.form).form.types.includes(move.alwaysHitType))return 1;
    const a=P.activeAbilities(attacker).includes("keen-eye")?Math.max(0,ensure(attacker).ranks.accuracy):ensure(attacker).ranks.accuracy;
    const d=P.activeAbilities(attacker).includes("keen-eye")?Math.min(0,ensure(defender).ranks.evasion):ensure(defender).ranks.evasion;
    const multiplier=P.activeAbilities(attacker).includes("compound-eyes")?1.3:1;
    const snow=weather?.kind==="snow"&&P.activeAbilities(defender).includes("snow-cloak")?.8:1;
    return Math.max(0,Math.min(1,move.accuracy/100*stage(a-d)*multiplier*snow));
  }
  function types(u){return window.PokePokemon.template(u.species,u.form).form.types.filter(t=>t!==u.battleStatus?.volatile?.removedType);}
  function grounded(u){
    // Flying typing is supported; Levitate, Air Balloon and forced grounding
    // require their own confirmed ability/item/move implementations.
    return !types(u).includes("flying");
  }
  function inflict(u,kind,field={}){
    if(u.hp<=0)return false;
    if(field.terrain?.kind==="misty"&&grounded(u))return false;
    if(kind==="sleep"&&field.terrain?.kind==="electric"&&grounded(u))return false;
    if(kind==="freeze"&&field.weather?.kind==="sun")return false;
    const status=ensure(u);
    if(kind==="confusion"){
      if(status.confusion>0)return false;
      status.confusion=1+Math.floor(Math.random()*4); // Champions: 1–4 attempts
      return true;
    }
    if(status.major)return false;
    if(field.weather?.kind==="sun"&&window.PokePokemon.activeAbilities(u).includes("leaf-guard"))return false;
    const activeTypes=types(u);
    if((kind==="burn"&&activeTypes.includes("fire"))||
       (kind==="paralysis"&&activeTypes.includes("electric"))||
       ((kind==="poison"||kind==="toxic")&&(activeTypes.includes("steel")||activeTypes.includes("poison")))||
       (kind==="freeze"&&activeTypes.includes("ice")))return false;
    status.major={kind,counter:0};
    if(field.party&&["burn","poison","toxic","paralysis"].includes(kind)&&window.PokePokemon.activeAbilities(u).includes("synchronize")&&!field._sync){
      const origin=field.source;if(origin&&origin!==u)inflict(origin,kind,{...field,_sync:true});
    }
    return true;
  }
  function beforeAction(u,roll=Math.random,exp){
    const s=ensure(u),m=s.major;
    if(s.volatile.flinch){delete s.volatile.flinch;if(!window.PokePokemon.activeAbilities(u).includes("inner-focus"))return "풀죽어서 행동하지 못했습니다.";}
    if(m?.kind==="sleep"){
      m.counter++;
      if(m.counter===1||(m.counter===2&&roll()>=1/3))return "잠들어 행동하지 못했습니다.";
      s.major=null; // Champions: 1st blocked, 2nd 1/3 wake, 3rd guaranteed
    }
    if(m?.kind==="freeze"){
      m.counter++;
      if(m.counter<3&&roll()>=.25)return "얼어서 행동하지 못했습니다.";
      s.major=null;
    }
    if(m?.kind==="paralysis"&&roll()<.125)return "몸이 마비되어 행동하지 못했습니다.";
    if(s.confusion>0){
      // The final confused attempt can also trigger self-damage.
      s.confusion--;
      if(roll()<1/3)return "confusion";
    }
    if(s.volatile.infatuatedBy){
      const source=[...(exp?.party||[]),...(exp?.enemies||[])].find(x=>x.id===s.volatile.infatuatedBy&&x.hp>0);
      if(!source)delete s.volatile.infatuatedBy;
      else if(roll()<.5)return "헤롱헤롱해서 행동하지 못했습니다.";
    }
    return null;
  }
  function afterPersonalTurn(u,exp){
    const v=ensure(u).volatile;
    if(v.yawnPending){delete v.yawnPending;return inflict(u,"sleep",exp);}
    return false;
  }
  function afterAction(u){
    const m=ensure(u).major;if(!m)return 0;
    if(!["burn","poison","toxic"].includes(m.kind))return 0;
    m.counter++;
    const ratio=m.kind==="burn"?1/16:m.kind==="poison"?1/8:Math.min(15,m.counter)/16;
    return Math.min(u.hp,window.PokeDamage.fixedAmount(Math.max(1,Math.floor(u.maxHp*ratio))));
  }
  function cureAtRoundEnd(u,roll=Math.random,exp){
    const status=ensure(u);
    const ids=window.PokePokemon.activeAbilities(u);
    if(!status.major||u.hp<=0)return false;
    const hydration=ids.includes("hydration")&&exp?.weather?.kind==="rain";
    if(!hydration&&(!ids.includes("shed-skin")||roll()>=.3))return false;
    status.major=null;
    return true;
  }
  function advanceExploration(u){
    const s=ensure(u);
    for(const stat of stats)s.ranks[stat]-=Math.sign(s.ranks[stat]);
  }
  function thawFromFire(u){
    const s=ensure(u);
    if(s.major?.kind!=="freeze")return false;
    s.major=null;
    return true;
  }
  function endBattle(u){
    const s=ensure(u);
    if(s.volatile.knockedOffTools?.length){
      for(const {slot,id} of s.volatile.knockedOffTools){if(u.toolSlots?.[slot]===null)u.toolSlots[slot]=id;}
      window.PokeTree?.tools?.recalculate(u);
    }
    s.volatile={};
    // In a new encounter the Toxic damage sequence restarts at 1/16.
    if(s.major?.kind==="toxic")s.major.counter=0;
  }
  function fieldEndRound(exp){
    const effects=[];
    for(const u of [...exp.party,...exp.enemies].filter(x=>x.hp>0)){
      const activeTypes=types(u);
      if(exp.weather?.kind==="sandstorm"&&!activeTypes.some(t=>["rock","ground","steel"].includes(t))){
        const amount=Math.min(u.hp,Math.max(1,Math.floor(u.maxHp/16)));
        u.hp-=amount;effects.push({unit:u,amount,kind:"sandstorm"});
      }
      if(u.hp>0&&exp.terrain?.kind==="grassy"&&grounded(u)){
        const amount=Math.min(u.maxHp-u.hp,Math.max(1,Math.floor(u.maxHp/16)));
        u.hp+=amount;if(amount)effects.push({unit:u,amount,kind:"grassy"});
      }
    }
    return effects;
  }
  function endExpedition(u){u.battleStatus=create();}
  function speed(u){
    const s=ensure(u),rank=s.ranks.speed;
    const factor=rank>=0?1+.2*rank:1/(1+.2*Math.abs(rank));
    const abilities=window.PokePokemon.activeAbilities(u);
    return Math.floor(u.speed*factor*(abilities.includes("quick-feet")&&s.major?1.5:s.major?.kind==="paralysis"?.5:1));
  }
  window.PokeBattleStatus=Object.freeze({create,ensure,rank,contactStatic,infatuate,accuracy,inflict,beforeAction,afterPersonalTurn,afterAction,advanceExploration,thawFromFire,endBattle,endExpedition,speed,grounded,types,fieldEndRound,cureAtRoundEnd});
})();