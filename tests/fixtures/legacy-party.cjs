/* Legacy engine regressions use explicit test-only party (not the new-game roster). */
module.exports=function legacyParty(G){
 const natures=["hardy","adamant","timid"];
 G.db.demoParty.forEach((p,i)=>G.state.roster.push(
   G.Pokemon.create({...p,level:5,nature:natures[i]||"hardy",side:"ally"})));
 G.state.starterChosen=true;
};
