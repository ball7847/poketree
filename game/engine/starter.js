/* One-time starter selection, available only after the new save generation is loaded. */
(()=>{
 "use strict";
 const G=window.PokeTree;
 const choices=Object.freeze({
   bulbasaur:{quick:"QM010101",strong:"SM120101"},
   charmander:{quick:"QM010102",strong:"SM100201"},
   squirtle:{quick:"QM010101",strong:"SM110201"}
 });
 let busy=false,durable=false;
 function preview(species){
   if(!Object.hasOwn(choices,species))return null;
   const entry=G.db.species[species],form=entry.forms.normal;
   return {name:entry.name,types:[...form.types],
    ability:window.POKE_ABILITIES?.[form.abilities.find(a=>!a.hidden)?.id]?.name||"—"};
 }
 async function confirm(species){
   if(!Object.hasOwn(choices,species)||busy||G.state.starterChosen)return false;
   if(!(await G.saveGame.ready)||G.state.roster.length||G.saveGame.phase==="conflict")return false;
   busy=true;
   try{
     const iv=Object.fromEntries(G.Pokemon.keys.map(key=>[key,31]));
     const ev=Object.fromEntries(G.Pokemon.keys.map(key=>[key,0]));
     const unit=G.Pokemon.create({id:"starter-1",species,form:"normal",level:5,nature:"hardy",iv,ev,side:"ally"});
     const {quick,strong}=choices[species];
     for(const [slot,id] of [[0,quick],[1,strong]])if(id!==null&&
       (!unit.learnedMoves.includes(id)||window.PokeMoveSlots.slot(id)!==slot))
       throw Error("스타팅 기술 습득/슬롯 오류");
     unit.moves=[quick,strong];while(unit.moves.at(-1)===null)unit.moves.pop();
     G.batchChanges(()=>{
       G.state.roster.push(unit);G.state.starterChosen=true;
       G.progression.registerDex(unit,"owned");
       G.change("roster");
     });
     const saved=await G.saveGame.save();
     if(saved&&G.saveGame.phase!=="conflict"){durable=true;G.change("starter");return true;}
     return false;
   }finally{busy=false;}
 }
 async function retry(){
   if(!G.state.starterChosen||durable||busy)return false;
   busy=true;
   try{const saved=await G.saveGame.save();
     if(saved&&G.saveGame.phase!=="conflict"){durable=true;G.change("starter");return true;}
     return false;
   }finally{busy=false;}
 }
 G.starter=Object.freeze({preview,confirm,retry,choices,get durable(){return durable;}});
})();
