/* Approved PokeTree definitions. Original references remain read-only. */
(() => {
  "use strict";
  const move=(name,type,category,power,accuracy,target,tags=[],effects={})=>
    Object.freeze({name,type,category,power,accuracy,tags:Object.freeze([target,...tags]),...effects});
  window.POKE_MOVE_DEFINITIONS=Object.freeze({
    QM010101:move("몸통박치기","normal","physical",40,100,"단일-적1체",["접촉"]),
    QM120301:move("성장","grass","status",null,null,"자신",["랭크업"],{rank:{attack:1,spAttack:1},conditions:{sun:{rank:{attack:2,spAttack:2}}}}),
    SM120101:move("덩굴채찍","grass","physical",45,100,"단일-적1체",["접촉"]),
    QM040301:move("독가루","poison","status",null,50,"광역-상대",["가루","상태이상"],{status:"poison"}),
    SM120102:move("잎날가르기","grass","physical",55,95,"광역-상대",["비접촉","베기","급소"],{critical:{mode:"rank",bonus:1}}),
    QM010301:move("달콤한향기","normal","status",null,100,"광역-상대",["랭크다운"],{rank:{evasion:2}}),
    SM120301:move("광합성","grass","status",null,null,"자신",["회복"],
      {healByWeather:{default:[1,2],sun:[2,3],rain:[1,4],sandstorm:[1,4],snow:[1,4]}}),
    QM100301:move("쾌청","fire","status",null,null,"필드",["날씨"],{weather:"sun",duration:5}),
    SM010201:move("웨더볼","normal","special",50,100,"단일-적1체",["비접촉","폭탄"],
      {weatherVariants:{sun:{type:"fire",power:100},rain:{type:"water",power:100},sandstorm:{type:"rock",power:100},snow:{type:"ice",power:100}}}),
    SM120201:move("기가드레인","grass","special",75,100,"단일-적1체",["비접촉","흡수"],{drain:.5}),
    SM040201:move("오물폭탄","poison","special",90,100,"단일-적1체",["비접촉","폭탄","상태이상"],{secondary:{kind:"poison",chance:30}}),
    SM050201:move("대지의힘","ground","special",90,100,"단일-적1체",["비접촉","랭크다운"],{hitRank:{rank:{spDefense:1},chance:30}}),
    QM040302:move("맹독","poison","status",null,90,"단일-적1체",["상태이상"],{status:"toxic",alwaysHitType:"poison"}),
    SM050101:move("지진","ground","physical",100,100,"광역-전체",["비접촉"]),
    SM120202:move("솔라빔","grass","special",120,100,"단일-적1체",["비접촉","충전"],
      {charge:{skipWeather:"sun"},weatherVariants:{rain:{power:60},sandstorm:{power:60},snow:{power:60}}}),
    SM120203:move("거다이편달","grass","special",130,100,"단일-적1체",["비접촉","장판"],
      {hazard:{id:"vine-lash",duration:4,immuneType:"grass",damage:{source:"targetMaxHp",numerator:1,denominator:6}}}),
    SM040202:move("다이애시드","poison","special",90,100,"단일-적1체",["비접촉","랭크업"],{allyRank:{spAttack:1}}),
    SM050202:move("다이어스","ground","special",130,100,"단일-적1체",["비접촉","랭크업"],{allyRank:{spDefense:1}})
  });
  window.POKE_MOVES=window.PokeMoveTags.registry(window.POKE_MOVE_DEFINITIONS);
  window.POKE_MOVE_CUSTOM_MAP=Object.freeze({});
  window.PokeMoveSlots=Object.freeze({
    slot:id=>window.POKE_MOVES[id]?.usage==="quick"?0:window.POKE_MOVES[id]?.usage==="strong"?1:-1
  });
})();
