// Synthetic, user-approved-table-shaped samples for regression only.
 // Never load this file in game or use its levels for registration.
 module.exports=function installLearnsets(ctx){
 const W=ctx.window;
 W.POKE_GAME_LEARNSETS={
 pikachu:{normal:{level:[["QM010104",1],["SM010101",5]]}},
 eevee:{normal:{level:[["SM010101",1]]}},
 pidgey:{normal:{level:[["SM010101",1]]}},
 bulbasaur:{normal:{level:[["QM010301",1],["SM120101",3],["QM120301",6],["SM010101",18]]}},
 ivysaur:{normal:{previous:["bulbasaur","normal"],level:[["SM010103",10],["SM120101",3]]}},
 venusaur:{normal:{previous:["ivysaur","normal"],level:[["SM010102",25]]},mega:{baseForm:"normal",formOnly:[["QM010104",20],["SM010106",25]]}}
 };
 };
