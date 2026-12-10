const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const {loadContent,checkContent}=require("../scripts/check-content.cjs");

test("the shipped HTML data path passes the content contract",()=>{
 const W=loadContent();
 assert.deepEqual(checkContent(W),[]);
 assert.equal(Object.keys(W.POKE_DATA.species).length,1025);
 assert.equal(Object.keys(W.POKE_IMPORTED_TECHNIQUES.moves).length,937);
 assert.equal(Object.keys(W.POKE_MOVES).length,140);
});

test("duplicate IDs and misspelled effects fail before building the move registry",()=>{
 const W=loadContent(),T=W.PokeMoveTags,id="QM010101",move=W.POKE_MOVE_DEFINITIONS[id];
 assert.throws(()=>T.definitions([[id,move],[id,move]]),/중복 기술 ID: QM010101/);
 assert.throws(()=>T.definitions([[id,{...move,rechagreOnDamage:true}]]),/rechagreOnDamage/);
 assert.throws(()=>T.definitions([[id,{...move,power:Infinity}]]),/기술 위력/);
});

test("bad approved ability and missing milestones fail with content paths",()=>{
 const W=loadContent(),{species}=W.POKE_DATA,normal=species.pichu.forms.normal;
 W.POKE_DATA={...W.POKE_DATA,species:{...species,pichu:{...species.pichu,forms:{
   ...species.pichu.forms,normal:{...normal,abilities:[{id:"unknown-ability"}]}
 }}}};
 W.POKE_GAME_LEARNSETS={...W.POKE_GAME_LEARNSETS,pichu:{normal:{level:[]}}};
 assert.deepEqual(checkContent(W),[
   "pichu/normal · 실행 특성 누락: unknown-ability","pichu · 공통 습득 레벨 오류"
 ]);
});

test("an item evolution cannot take a species already assigned to another family",()=>{
 const W=loadContent(),{pikachu,...families}=W.POKE_FAMILIES;
 W.POKE_FAMILIES={...families,pikachu:{...pikachu,itemEvolutions:{pikachu:[
   ...pikachu.itemEvolutions.pikachu,{to:"bulbasaur",item:"max-soup"}
 ]}}};
 const code=fs.readFileSync(path.join(__dirname,"../game/engine/progression.js"),"utf8");
 assert.throws(()=>vm.runInNewContext(code,{window:W}),/아이템 진화 데이터 오류: pikachu\/max-soup/);
});

test("ordinary change notifications still reach downstream observers after a listener error",()=>{
 const {PokeTree:G}=loadContent(),events=[];
 G.onChange(()=>{throw Error("isolated view failure");});
 G.onChange((type,id)=>events.push([type,id]));
 G.change("roster");
 G.batchChanges(()=>{G.change("expedition","windy");G.change("expedition","windy");});
 assert.deepEqual(events,[["roster",null],["expedition","windy"]]);
});
