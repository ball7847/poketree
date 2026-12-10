/* Legacy engine scenarios explicitly create a demo party; shipping builds never do. */
module.exports=function legacyParty(G){
 const demos=[["partner1","pikachu","hardy"],["partner2","eevee","adamant"],["partner3","pidgey","timid"]];
 const party=demos.map(([id,species,nature])=>({id,species,nature,moves:[]}));
 G.db.demoParty.push(...party);
 for(const p of party)G.state.roster.push(G.Pokemon.create({...p,level:5,side:"ally"}));
 G.state.starterChosen=true;
};
