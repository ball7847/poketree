/* Verified original move snapshots. Champions data preferred when available;
 * no move is invented to fill incomplete technical effects.
 * Sources: pokemon-zone.com/champions/moves and Bulbapedia (Gen IX).
 * PP in the PokeTree battle engine is a SHARED energy gauge, always costs 100.
 */
/* Only the ten explicitly approved custom techniques are executable.
 * The pinned original 937 move definitions and learnsets stay in imported-techniques.js.
 */
window.POKE_MOVE_DEFINITIONS=Object.freeze({
  // Player-authored PokeTree move IDs; source learnset aliases are mapped below.
  "SM010101":{name:"몸통박치기",type:"normal",category:"physical",power:40,accuracy:100,tags:["접촉","단일-적1체"],source:"poketree"},
  "SM010102":{name:"막치기",type:"normal",category:"physical",power:40,accuracy:100,tags:["접촉","단일-적1체"],source:"poketree"},
  "SM010103":{name:"할퀴기",type:"normal",category:"physical",power:40,accuracy:100,tags:["접촉","베기","단일-적1체"],source:"poketree"},
  "QM010104":{name:"전광석화",type:"normal",category:"physical",power:40,accuracy:100,priority:1,tags:["접촉","선공기","단일-적1체"],source:"poketree"},
  "SM010201":{name:"에코보이스",type:"normal",category:"special",power:30,accuracy:100,hits:{mode:"fixed",count:2},tags:["비접촉","소리","연속","단일-적1체"],source:"poketree"},
  "SM010105":{name:"더블어택",type:"normal",category:"physical",power:35,accuracy:90,hits:{mode:"fixed",count:2},tags:["접촉","연속","단일-적1체"],source:"poketree"},
  "SM010106":{name:"풀베기",type:"normal",category:"physical",power:50,accuracy:95,critical:{mode:"conditional",targetTypes:["grass"]},tags:["접촉","베기","급소","단일-적1체"],source:"poketree"},
  "QM010301":{name:"울음소리",type:"normal",category:"status",power:null,accuracy:100,rank:{attack:1},tags:["랭크다운","광역-상대"],source:"poketree"},
  "SM120101":{name:"덩굴채찍",type:"grass",category:"physical",power:45,accuracy:100,tags:["접촉","단일-적1체"],source:"poketree"},
  "QM120301":{name:"성장",type:"grass",category:"status",power:null,accuracy:null,rank:{attack:1,spAttack:1},conditions:{sun:{rank:{attack:2,spAttack:2}}},tags:["랭크업","자신"],source:"poketree"}
});
window.POKE_MOVES=window.PokeMoveTags.registry(window.POKE_MOVE_DEFINITIONS);
window.POKE_LEGACY_MOVE_IDS=Object.freeze({"M010101":"SM010101","M010102":"SM010102","M010103":"SM010103","M010104":"QM010104","M010105":"SM010105","M010106":"SM010106","M010201":"SM010201","M010301":"QM010301","M120101":"SM120101","M120301":"QM120301"});
window.PokeMoveSlots=Object.freeze({
  slot:id=>window.POKE_MOVES[id]?.usage==="quick"?0:window.POKE_MOVES[id]?.usage==="strong"?1:-1,
  canonical:id=>window.POKE_LEGACY_MOVE_IDS[id]||id,
  migrate(ids){
    const result=[];
    for(const old of ids||[]){
      const id=this.canonical(old),slot=this.slot(id);
      if(slot>=0&&result[slot]==null){while(result.length<=slot)result.push(null);result[slot]=id;}
    }
    return result;
  }
});
// Pinned original move IDs are retained for old saves and raw learnsets.
// New M IDs are additional canonical PokeTree learning/equipment options.
window.POKE_MOVE_CUSTOM_MAP=Object.freeze({
  "tackle":"SM010101","pound":"SM010102","scratch":"SM010103",
  "quick-attack":"QM010104","echoed-voice":"SM010201",
  "double-hit":"SM010105","cut":"SM010106",
  "growl":"QM010301","vine-whip":"SM120101","growth":"QM120301"
});