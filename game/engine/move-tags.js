/* Compile approved tag data once at startup. Runtime consumers retain the
 * established combat contract; legacy engine fixtures are not registered here. */
(()=>{
 "use strict";
 const targets=Object.freeze({"광역-전체":"others","광역-아군":"allies","광역-상대":"enemies","단일-아군1체":"otherAlly","단일-적1체":"enemy","단일-적2체":"twoEnemies","자신":"self","필드":"field"});
 const names=Object.freeze(["접촉","비접촉","베기","소리","선공기",...Object.keys(targets),"연속","급소","랭크업","랭크다운","가루","상태이상","회복","날씨","필드","폭탄","흡수","충전","장판","풀죽음","연속행동","혼란","반동","파동","방어막","바람","재충전","소리봉쇄"]);
 const stats=["attack","defense","spAttack","spDefense","speed","accuracy","evasion"];
 const fail=message=>{throw Error("기술 태그 오류: "+message);};
 const has=(move,tag)=>Array.isArray(move?.tags)&&move.tags.includes(tag);
 const rankList=(map,sign)=>{
   if(!map||typeof map!=="object"||Array.isArray(map)||!Object.keys(map).length)fail("랭크 상세값 누락");
   return Object.entries(map).map(([stat,n])=>{
     if(!stats.includes(stat)||!Number.isInteger(n)||n<1||n>6)fail("랭크 상세값 "+stat);
     return Object.freeze({stat,stages:sign*n});
   });
 };
 // Generic formula descriptors; no actual move values are defined here.
 function fixedSpec(spec){
   const integer=n=>Number.isSafeInteger(n)&&n>=0;
   if(!spec||typeof spec!=="object"||Array.isArray(spec))fail("고정 피해 공식 누락");
   if(spec.source==="constant"){
     if(Object.keys(spec).length!==2||!integer(spec.amount))fail("고정 피해 상수");
     return Object.freeze({source:"constant",amount:spec.amount});
   }
   if(!["attackerLevel","attackerHp","targetHp","targetMaxHp"].includes(spec.source)||
      Object.keys(spec).some(k=>!["source","numerator","denominator","minimum"].includes(k))||
      !integer(spec.numerator)||!integer(spec.denominator)||spec.denominator===0||
      (Object.hasOwn(spec,"minimum")&&!integer(spec.minimum)))fail("고정 피해 비율");
   return Object.freeze({...spec});
 }
 const weathers=["sun","rain","sandstorm","snow"];
 const statuses=["burn","poison","toxic","paralysis","freeze","sleep","confusion"];
 const chance=value=>Number.isFinite(value)&&value>=0&&value<=100;
 const positive=value=>Number.isSafeInteger(value)&&value>0;
 function validateEffects(raw,h,damage){
   if(raw.accuracy!==null&&raw.accuracy!==undefined&&!chance(raw.accuracy))fail("명중률");
   if(raw.status!==undefined&&(!h("상태이상")||damage||!statuses.includes(raw.status)))fail("상태이상");
   if(h("상태이상")&&!(damage?(raw.secondary||raw.confuseIfRankRaisedThisRound||raw.gmaxParalysis||raw.gmaxInfatuation):raw.status))fail("상태이상 누락");
   if(raw.secondary&&(!damage||!chance(raw.secondary.chance)||!statuses.includes(raw.secondary.kind)))fail("공격 후 상태이상");
   if(raw.alwaysHitType&&!Object.hasOwn(window.POKE_TYPE_CHART,raw.alwaysHitType))fail("필중 타입");
   if(raw.nextBasicDouble!==undefined&&(raw.nextBasicDouble!==true||!damage||!h("단일-적1체")||!h("접촉")))fail("유턴 연속 기본공격");
   if(raw.soundBlockTurns!==undefined&&(raw.soundBlockTurns!==2||!damage||!h("단일-적1체")||!h("소리봉쇄")))fail("소리봉쇄 효과");
   if(h("소리봉쇄")!==(raw.soundBlockTurns!==undefined))fail("소리봉쇄 태그");
   if(raw.onKnockoutRank!==undefined&&(!damage||!h("랭크업")||
     Object.keys(raw.onKnockoutRank).length!==1||raw.onKnockoutRank.attack!==3))fail("처치 후 공격 상승");
   if(raw.consumeBerry!==undefined&&(raw.consumeBerry!==true||!damage||!h("단일-적1체")||!h("접촉")))fail("벌레먹기 나무열매 조건");
   if(raw.pollenPuff!==undefined&&(!damage||raw.category!=="special"||!h("광역-상대")||!h("폭탄")||
      raw.pollenPuff?.healNumerator!==2||raw.pollenPuff?.healDenominator!==5||
      Object.keys(raw.pollenPuff).length!==2))fail("꽃가루경단 회복 공식");
   if(raw.hitRank&&(!damage||!h("랭크다운")||!chance(raw.hitRank.chance)))fail("공격 후 랭크다운");
   if(raw.selfHitRank&&(!damage||!h("랭크업")||!chance(raw.selfHitRank.chance)))fail("공격 후 자신 랭크업");
   if(raw.tailwind&&(!(!damage&&h("광역-아군")&&raw.tailwind.duration===4&&raw.tailwind.multiplier===2)))fail("순풍");
   if(raw.defenseStat!==undefined&&(raw.defenseStat!=="defense"||raw.category!=="special"||!damage))fail("특수 물리 방어 참조");
   if(raw.confuseIfRankRaisedThisRound!==undefined&&(raw.confuseIfRankRaisedThisRound!==true||!damage||!h("상태이상")))fail("랭크 상승 혼란");
   if(raw.gmaxInfatuation!==undefined&&(raw.gmaxInfatuation!==true||!damage||!h("상태이상")))fail("거다이포옹 헤롱헤롱");
    if(raw.foulPlay!==undefined&&(raw.foulPlay!==true||!damage||raw.category!=="physical"))fail("속임수 공격 참조");
    if(raw.knockOff!==undefined&&(raw.knockOff!==true||!damage||!h("단일-적1체")))fail("탁쳐서떨구기");
    if(raw.freezeDry!==undefined&&(raw.freezeDry!==true||!damage||raw.type!=="ice"))fail("프리즈드라이 물 상성");
    if(raw.gmaxParalysis!==undefined&&(raw.gmaxParalysis!==true||!damage||!h("상태이상")))fail("거다이만뢰 마비");
   if(raw.terrainOnUse!==undefined&&(!damage||!h("필드")||!["electric","grassy","psychic","misty"].includes(raw.terrainOnUse)||!positive(raw.duration)))fail("공격 필드");
   if(raw.terrain!==undefined&&(!(!damage&&h("필드")&&raw.terrain==="electric"&&positive(raw.duration))))fail("필드 변화기");
   if(raw.weatherAccuracy&&(!damage||Object.entries(raw.weatherAccuracy).some(([k,v])=>!weathers.includes(k)||v!==null&&!chance(v))))fail("날씨별 명중률");
   if(raw.rechargeOnDamage!==undefined&&(raw.rechargeOnDamage!==true||!damage||!h("재충전")))fail("재충전");
   if(h("재충전")!==!!raw.rechargeOnDamage)fail("재충전 태그");
   if(h("풀죽음")!==(raw.flinch!==undefined)||raw.flinch!==undefined&&(!damage||!chance(raw.flinch)))fail("풀죽음");
   if(h("반동")!==(raw.recoil!==undefined)||raw.recoil!==undefined&&(!damage||!(raw.recoil>0&&raw.recoil<=1)||!h("단일-적1체")))fail("반동");
   if(h("연속행동")!==!!raw.repeatTurns||raw.repeatTurns&&(!damage||!Array.isArray(raw.repeatTurns)||raw.repeatTurns.join()!=="2,3"||!h("단일-적1체")))fail("연속행동");
   if(h("혼란")!==!!raw.selfConfusion||raw.selfConfusion&&!raw.repeatTurns)fail("자신 혼란");
   if(raw.removeType&&(!h("회복")||!Object.hasOwn(window.POKE_TYPE_CHART,raw.removeType)||!h("자신")))fail("타입 제거");
   if(raw.requiresTargetAttack!==undefined&&(raw.requiresTargetAttack!==true||!damage||!h("단일-적1체")||!h("선공기")))fail("기습 공격 조건");
   if(raw.stealTool!==undefined&&(raw.stealTool!==true||!damage||!h("단일-적1체")))fail("도둑질 탈취 조건");
   if(raw.statusPowerMultiplier!==undefined&&(raw.statusPowerMultiplier!==2||!damage||raw.category!=="physical"))fail("객기 위력 조건");
   if(raw.selfFaintOnHit!==undefined&&(raw.selfFaintOnHit!==true||!damage||!h("단일-적1체")||raw.damageType!=="fixed"))fail("목숨걸기 자진 기절");
   if(raw.checkTypeImmunity!==undefined&&(raw.checkTypeImmunity!==true||!damage||raw.damageType!=="fixed"))fail("고정 피해 타입 무효 판정");
   if(raw.blockPpGainOnUse!==undefined&&(raw.blockPpGainOnUse!==true||!damage||!h("단일-적1체")))fail("PP 획득 봉쇄");
   if(raw.spin!==undefined&&(raw.spin!==true||!damage||!h("단일-적1체")))fail("고속스핀");
   if(raw.selfDebuff&&(!h("랭크업")||damage))fail("복합 랭크 변화");
   if(raw.attackStat!==undefined&&(raw.attackStat!=="defense"||!damage||raw.category!=="physical"))fail("방어 기반 공격");
   if(raw.terrainPulse!==undefined&&(raw.terrainPulse!==true||!damage||raw.category!=="special"))fail("필드의파동");
   if(raw.hpScaledPower!==undefined&&(!damage||!positive(raw.hpScaledPower)))fail("HP 비례 위력");
   if(h("방어막")!==!!raw.ward||raw.ward&&(!(!damage&&h("광역-아군")&&h("선공기")&&raw.ward.duration===2&&raw.ward.physical===.5&&raw.ward.special===.5)))fail("다이월");
   if(raw.enemyRank&&(!damage||!h("랭크다운")))fail("진영 랭크다운");
   if(raw.allyRank&&(!damage||!h("랭크업")))fail("진영 랭크업");
   if(h("회복")!==!!raw.healByWeather||raw.healByWeather&&(!raw.healByWeather.default||
     Object.entries(raw.healByWeather).some(([key,ratio])=>!["default",...weathers].includes(key)||
     !Array.isArray(ratio)||ratio.length!==2||!ratio.every(positive))))fail("날씨별 회복");
   if(h("날씨")!==!!raw.weather||raw.weather&&(!weathers.includes(raw.weather)||!positive(raw.duration)))fail("날씨");
   if(raw.weatherVariants&&(!damage||Object.entries(raw.weatherVariants).some(([key,value])=>
     !weathers.includes(key)||!value||Object.keys(value).some(k=>!["type","power"].includes(k))||
     !positive(value.power)||value.type&&!Object.hasOwn(window.POKE_TYPE_CHART,value.type))))fail("날씨별 기술");
   if(h("흡수")!==(raw.drain!==undefined)||raw.drain!==undefined&&(!(raw.drain>0)||raw.drain>1))fail("흡수 비율");
   if(h("충전")!==!!raw.charge||raw.charge&&(Object.keys(raw.charge).some(k=>k!=="skipWeather")||raw.charge.skipWeather!==undefined&&!weathers.includes(raw.charge.skipWeather)))fail("충전");
   if(h("장판")!==!!raw.hazard||raw.hazard&&(!raw.hazard.id||!positive(raw.hazard.duration)||
     !Object.hasOwn(window.POKE_TYPE_CHART,raw.hazard.immuneType)))fail("장판");
 }
 function compile(raw){
   if(!Array.isArray(raw.tags)||raw.tags.some(t=>!names.includes(t))||new Set(raw.tags).size!==raw.tags.length)fail("미등록 또는 중복 태그");
   const h=t=>has(raw,t);
   for(const [a,b] of [["접촉","비접촉"],["자신","광역-상대"],["랭크업","랭크다운"]])if(h(a)&&h(b))fail(a+" / "+b+" 충돌");
   const targetTags=raw.tags.filter(t=>Object.hasOwn(targets,t)&&!(t==="필드"&&raw.terrainOnUse));
   if(targetTags.length!==1)fail("대상 태그는 정확히 하나");
   if(!["physical","special","status"].includes(raw.category))fail("분류");
   if(["effect","target","ranks","sunStages","sunRanks","fixedHits","criticalAgainstTypes","criticalAlways","criticalRankBonus","hitCount","criticalTypes"].some(k=>Object.hasOwn(raw,k)))fail("파생 필드 직접 지정");
   const rank=h("랭크업")||h("랭크다운"),damage=raw.category!=="status";
   const primary=["랭크업","랭크다운","상태이상","회복","날씨"].filter(h);
   if(!damage&&(primary.length!==(h("방어막")||raw.tailwind||raw.terrain||raw.yawn||raw.helpingHand||raw.wish||raw.aquaRing?0:1)||["흡수","충전","장판"].some(h)))fail("변화 기술 효과");
   if(damage&&((rank&&!raw.hitRank&&!raw.selfHitRank&&!raw.allyRank&&!raw.enemyRank&&!raw.onKnockoutRank)||h("회복")||h("날씨")))fail("공격 기술 부가 효과");
   if((targetTags[0]==="필드")!==!!(h("날씨")||raw.terrain))fail("필드/날씨 대상");
   validateEffects(raw,h,damage);
   const damageType=damage?(raw.damageType??raw.category):undefined;
   if(damage&&!["physical","special","fixed"].includes(damageType))fail("피해 유형");
   if(!damage&&Object.hasOwn(raw,"damageType"))fail("직접 피해 없는 기술의 피해 유형");
   let fixedDamage;
   if(damageType==="fixed"){
     if(raw.power!=null||h("급소")||Object.hasOwn(raw,"critical"))fail("고정 피해 위력/급소 충돌");
     fixedDamage=fixedSpec(raw.fixedDamage);
   }else if(Object.hasOwn(raw,"fixedDamage"))fail("고정 피해 공식과 피해 유형 불일치");
   if(!damage&&(h("연속")||h("급소")))fail("변화 기술 공격 태그");
   if(h("단일-적2체")&&h("연속"))fail("적 2체와 연속의 결합 규칙 미확정");
   if(h("선공기")?(!Number.isInteger(raw.priority)||raw.priority<=0):Object.hasOwn(raw,"priority"))fail("선공기 우선도");
   const hits=raw.hits,critical=raw.critical;
   const exact=(v,keys)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
   if(h("연속")){
     if(!(exact(hits,["mode","count"])&&hits.mode==="fixed"&&Number.isSafeInteger(hits.count)&&hits.count>=2)&&!(exact(hits,["mode","min","max"])&&hits.mode==="random"&&hits.min===2&&hits.max===5))fail("연속 횟수");
   }else if(Object.hasOwn(raw,"hits"))fail("연속 태그 누락");
   if(h("급소")){
     const valid=exact(critical,["mode"])&&critical.mode==="always"||
       exact(critical,["mode","targetTypes"])&&critical.mode==="conditional"&&Array.isArray(critical.targetTypes)&&critical.targetTypes.length>0&&critical.targetTypes.every(t=>Object.hasOwn(window.POKE_TYPE_CHART,t))||
       exact(critical,["mode","bonus"])&&critical.mode==="rank"&&critical.bonus===1;
     if(!valid)fail("급소 조건");
   }else if(Object.hasOwn(raw,"critical"))fail("급소 태그 누락");
   if(!rank&&(Object.hasOwn(raw,"rank")||Object.hasOwn(raw,"conditions")))fail("랭크 태그 누락");
   const {rank:rankMap,conditions,hits:hitSpec,critical:critSpec,...fields}=raw;
   const result={...fields,tags:Object.freeze([...raw.tags]),priority:h("선공기")?raw.priority:0,target:targets[targetTags[0]],effect:damage?(h("흡수")?"drain":h("연속")?"multi":h("반동")?"recoil":"damage"):(h("방어막")?"ward":raw.tailwind?"tailwind":rank?"rank":h("회복")?"heal":h("날씨")?"weather":raw.terrain?"terrain":raw.yawn?"yawn":raw.helpingHand?"helpingHand":raw.wish?"wish":raw.aquaRing?"aquaRing":"status")};
   if(damage)result.damageType=damageType;
   if(fixedDamage)result.fixedDamage=fixedDamage;
   if(h("연속")){
     if(hitSpec.mode==="fixed")result.fixedHits=hitSpec.count;
     else result.hits=Object.freeze([2,3,4,5]);
   }
   if(h("급소")){
     if(critSpec.mode==="always")result.criticalAlways=true;
     else if(critSpec.mode==="rank")result.criticalRankBonus=critSpec.bonus;
     else result.criticalAgainstTypes=Object.freeze([...critSpec.targetTypes]);
   }
   if(damage&&raw.hitRank)result.hitRank={chance:raw.hitRank.chance,ranks:rankList(raw.hitRank.rank,-1)};
   if(damage&&raw.selfHitRank)result.selfHitRank={chance:raw.selfHitRank.chance,ranks:rankList(raw.selfHitRank.rank,1)};
   if(damage&&raw.allyRank)result.allyRank=rankList(raw.allyRank,1);
   if(damage&&raw.enemyRank)result.enemyRank=rankList(raw.enemyRank,-1);
   if(raw.hazard)result.hazard={...raw.hazard,damage:fixedSpec(raw.hazard.damage)};
   if(rank&&!damage){
     const sign=h("랭크업")?1:-1;
     result.ranks=Object.freeze(rankList(rankMap,sign));
     if(raw.selfDebuff)result.selfDebuff=Object.freeze(rankList(raw.selfDebuff,-1));
     if(conditions!==undefined){
       if(!conditions||typeof conditions!=="object"||Object.keys(conditions).some(k=>k!=="sun")||!conditions.sun||Object.keys(conditions.sun).some(k=>k!=="rank"))fail("지원하지 않는 조건");
       result.sunRanks=Object.freeze(rankList(conditions.sun.rank,sign));
       if(result.sunRanks.map(x=>x.stat).sort().join()!==result.ranks.map(x=>x.stat).sort().join())fail("조건부 랭크 대상 불일치");
     }
   }
   return Object.freeze(result);
 }
 const typeCodes=[null,"normal","fighting","flying","poison","ground","rock","bug","ghost","steel",
   "fire","water","grass","electric","psychic","ice","dragon","dark","fairy","???","stellar"];
 const categoryCodes=[null,"physical","special","status"];
 // Fields recognized by the shipped content contract. Engine fixtures may
 // still compile isolated descriptors through compile() or registry().
 const definitionFields=new Set([
   "name","type","category","power","accuracy","tags","priority","damageType","fixedDamage",
   "rank","conditions","hits","critical","status","secondary","alwaysHitType","nextBasicDouble",
   "soundBlockTurns","onKnockoutRank","consumeBerry","pollenPuff","hitRank","selfHitRank",
   "tailwind","defenseStat","confuseIfRankRaisedThisRound","gmaxParalysis","terrainOnUse",
   "terrain","weatherAccuracy","rechargeOnDamage","flinch","recoil","repeatTurns","selfConfusion",
   "removeType","requiresTargetAttack","stealTool","statusPowerMultiplier","selfFaintOnHit",
   "checkTypeImmunity","blockPpGainOnUse","spin","selfDebuff","attackStat","terrainPulse",
   "hpScaledPower","ward","enemyRank","allyRank","healByWeather","weather","duration",
   "weatherVariants","drain","charge","hazard","thawSelf",
    "yawn","helpingHand","wish","aquaRing","foulPlay","knockOff","freezeDry","gmaxInfatuation"
 ]);
 function definitions(entries){
   const seen=new Set();
   for(const [id,move] of entries){
     if(typeof move?.name!=="string"||!move.name.trim())fail("기술 이름: "+id);
     const unexpected=Object.keys(move).find(key=>!definitionFields.has(key));
     if(unexpected)fail("알 수 없는 기술 필드: "+id+"/"+unexpected);
     const noPower=move.category==="status"||move.damageType==="fixed";
     if(noPower?move.power!==null:!positive(move.power))fail("기술 위력: "+id);
     if(seen.has(id))fail("중복 기술 ID: "+id);
     seen.add(id);
   }
   return Object.freeze(Object.fromEntries(entries));
 }
 function registry(raw){return Object.freeze(Object.fromEntries(Object.entries(raw).map(([id,m])=>{
   if(!/^(QM|SM)\d{6}$/.test(id))fail("기술 ID "+id);
   const type=typeCodes[Number(id.slice(2,4))],category=categoryCodes[Number(id.slice(4,6))];
   if(!type)fail("정의되지 않은 타입 코드: "+id);
   if(!category)fail("정의되지 않은 공격 분류 코드: "+id);
   if(m.charge&&id.startsWith("QM"))fail("충전에는 강공 슬롯이 필요합니다: "+id);
   if(type!==m.type)fail("타입 코드와 type 불일치: "+id);
   if(category!==m.category)fail("공격 분류 코드와 category 불일치: "+id);
   return [id,Object.freeze({...compile(m),usage:id.startsWith("QM")?"quick":"strong"})];
 })));}
 window.PokeMoveTags=Object.freeze({names,has,compile,definitions,registry,fixedSpec});
})();
