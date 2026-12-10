/* User-approved game learnsets are independent of immutable original references.
 * See dev-guide/design-summary.md for the schema and acquisition rules.
 */
(() => {
 const ids=["QM010101","SM120101","QM120301","SM120102","QM040301","QM010301","SM120301","QM100301",
   "SM010201","SM120201","SM040201","SM050201","QM040302","SM050101","SM120202"];
 const levels=[1,5,10,15,20,25,30,35,40,50,60,70,80,90,100];
 const shared=Object.freeze(ids.map((id,index)=>Object.freeze([id,levels[index]])));
 const fireIds=["QM010102","SM100201","QM010302","SM160201","SM060101","SM010201","SM100202","QM160301","SM030201","SM030301","SM100203","SM050101","SM160101","SM100101","SM120202"];
 const fireShared=Object.freeze(fireIds.map((id,index)=>Object.freeze([id,levels[index]])));
 const waterIds=["QM010101","SM110201","QM010103","SM110202","QM090301","QM110301","SM170201","QM010303","SM020201","SM150201","SM020101","SM090201","SM010202","SM020202","SM110203"];
 const waterShared=Object.freeze(waterIds.map((id,index)=>Object.freeze([id,levels[index]])));
 const weedleIds=["SM040101","QM070301","QM010308","SM070102","QM040302","SM030101","QM140301","SM040102","QM010305","SM070103","SM070104","SM050102","SM170104","SM070105","SM070106"];
 const weedleShared=Object.freeze(weedleIds.map((id,i)=>Object.freeze([id,levels[i]])));
 const caterpieIds=["QM010101","SM070101","QM070301","QM010308","SM030203","SM140201","QM120302","QM120303","SM140202","SM030201","SM030301","SM070201","SM070202","SM120204","QM070302"];
 const caterpieShared=Object.freeze(caterpieIds.map((id,i)=>Object.freeze([id,levels[i]])));
 const pidgeyIds=["QM010101","SM030203","QM050301","QM010107","SM160203","SM090102","QM010307","SM030201","QM030301","SM030301","SM100205","SM010203","SM020202","SM030204","SM010204"];
 const pidgeyShared=Object.freeze(pidgeyIds.map((id,i)=>Object.freeze([id,levels[i]])));
 const rattataIds=["QM010101","SM170101","QM010304","QM010107","QM010305","SM170102","QM010306","SM170103","SM010107","SM010108","QM170101","SM090101","SM020203","SM010109","SM010110"];
 const rattataShared=Object.freeze(rattataIds.map((id,i)=>Object.freeze([id,levels[i]])));

 const pikachuIds=["QM010107","SM130201","QM130101","QM130201","QM130301","SM130202","SM090101","SM180201","QM170301","SM130203","SM180101","SM130204","SM020202","SM130205","SM130101"];
 const pikachuShared=Object.freeze(pikachuIds.map((id,i)=>Object.freeze([id,levels[i]])));
  const eeveeIds=["QM010309","QM010101","QM010304","QM050301","QM180301","QM010107","SM010205","SM050203","SM120103","QM180302","QM170302","QM010310","QM010311","QM010312","SM010110"];
 const eeveeShared=Object.freeze(eeveeIds.map((id,i)=>Object.freeze([id,levels[i]])));
window.POKE_GAME_LEARNSETS=Object.freeze({
  eevee:{normal:{level:eeveeShared},gmax:{baseForm:"normal",formOnly:[["SM010101",1],["SM010304",1],["SM010102",1]]}},
  vaporeon:{normal:{level:eeveeShared,previous:["eevee","normal"],formOnly:[["QM110302",1],["SM110206",1],["QM040303",1]]}},
  jolteon:{normal:{level:eeveeShared,previous:["eevee","normal"],formOnly:[["SM130204",1],["SM080201",1],["SM070107",1]]}},
  flareon:{normal:{level:eeveeShared,previous:["eevee","normal"],formOnly:[["SM100101",1],["SM010107",1],["SM100102",1]]}},
  espeon:{normal:{level:eeveeShared,previous:["eevee","normal"],formOnly:[["SM140203",1],["SM060201",1],["SM180203",1]]}},
  umbreon:{normal:{level:eeveeShared,previous:["eevee","normal"],formOnly:[["SM170105",1],["QM040302",1],["SM170202",1]]}},
  leafeon:{normal:{level:eeveeShared,previous:["eevee","normal"],formOnly:[["SM120104",1],["QM010305",1],["SM170106",1]]}},
  glaceon:{normal:{level:eeveeShared,previous:["eevee","normal"],formOnly:[["SM150202",1],["SM080201",1],["SM180201",1]]}},
  sylveon:{normal:{level:eeveeShared,previous:["eevee","normal"],formOnly:[["SM010206",1],["SM100206",1],["SM140204",1]]}},

   pichu:{normal:{level:pikachuShared}},
   pikachu:{normal:{level:pikachuShared,previous:["pichu","normal"]},gmax:{baseForm:"normal",formOnly:[["SM130206",1],["SM010304",1],["SM180202",1]]}},
   raichu:{normal:{level:pikachuShared,previous:["pikachu","normal"]},alola:{baseForm:"normal",formOnly:[["SM140203",1],["SM140204",1],["SM110205",1]]},"mega-x":{baseForm:"normal"},"mega-y":{baseForm:"normal"}},
   weedle:{normal:{level:weedleShared}},
   kakuna:{normal:{level:weedleShared,previous:["weedle","normal"]}},
   beedrill:{normal:{level:weedleShared,previous:["kakuna","normal"]},mega:{baseForm:"normal"}},
   caterpie:{normal:{level:caterpieShared}},
   metapod:{normal:{level:caterpieShared,previous:["caterpie","normal"]}},
   butterfree:{normal:{level:caterpieShared,previous:["metapod","normal"]},gmax:{baseForm:"normal"}},
   pidgey:{normal:{level:pidgeyShared}},
   pidgeotto:{normal:{level:pidgeyShared,previous:["pidgey","normal"]}},
   pidgeot:{normal:{level:pidgeyShared,previous:["pidgeotto","normal"]},mega:{baseForm:"normal"}},
   rattata:{normal:{level:rattataShared}},
   raticate:{normal:{level:rattataShared,previous:["rattata","normal"]}},
   squirtle:{normal:{level:waterShared}},
   wartortle:{normal:{level:waterShared,previous:["squirtle","normal"]}},
   blastoise:{normal:{level:waterShared,previous:["wartortle","normal"]},mega:{baseForm:"normal"},gmax:{baseForm:"normal",formOnly:[["SM110204",1],["SM010304",1],["SM090202",1]]}},
   charmander:{normal:{level:fireShared}},
   charmeleon:{normal:{level:fireShared,previous:["charmander","normal"]}},
   charizard:{normal:{level:fireShared,previous:["charmeleon","normal"]},"mega-x":{baseForm:"normal"},"mega-y":{baseForm:"normal"},gmax:{baseForm:"normal",formOnly:[["SM100204",1],["SM030202",1],["SM160202",1]]}},
   bulbasaur:{normal:{level:shared}},
   ivysaur:{normal:{level:shared,previous:["bulbasaur","normal"]}},
   venusaur:{normal:{level:shared,previous:["ivysaur","normal"]},mega:{baseForm:"normal"},
     gmax:{baseForm:"normal",formOnly:[["SM120203",1],["SM040202",1],["SM050202",1]]}}
 });
})();
window.POKE_TECH_DATA=Object.freeze({
  // Historical save compatibility only: these unlocks are no longer usable.
  legacyTmIds:Object.freeze(["thunderbolt","swift","gust","quick-attack"]),
  materials:{ore:{name:"시연용 광석"},leaf:{name:"시연용 잎"}},
  demoFinds:["ore","leaf","tool:training-band","ore","leaf","tool:guard-charm"]
});
