const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

const game=path.join(__dirname,"../game");
const sharedLevels=[1,5,10,15,20,25,30,35,40,50,60,70,80,90,100];

function loadContent(directory=game){
 const html=fs.readFileSync(path.join(directory,"index.html"),"utf8");
 const window={};
 const context=vm.createContext({window,performance:{now:()=>0}});
 for(const [,script] of html.matchAll(/src="\.\/((?:data|engine\/)[^"]*\.js)"/g)){
   vm.runInContext(fs.readFileSync(path.join(directory,script),"utf8"),context,{filename:script});
   if(script==="engine/progression.js")return window;
 }
 throw Error("게임 실행 경로에 콘텐츠 초기화가 없습니다.");
}

function checkContent(W){
 const failures=[];
 const {species,regions}=W.POKE_DATA;
 const approved=W.POKE_GAME_LEARNSETS,abilities=W.POKE_ABILITIES,types=W.POKE_TYPE_CHART;
 const dexNumbers=new Set();
 for(const [id,ability] of Object.entries(abilities)){
   if(!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id)||typeof ability?.name!=="string"||!ability.name.trim())
     failures.push(id+" · 특성 ID/이름 오류");
 }
 for(const [id,entry] of Object.entries(species)){
   if(!Number.isSafeInteger(entry.dex)||entry.dex<1||dexNumbers.has(entry.dex))
     failures.push(id+" · 도감 번호 오류/중복: "+entry.dex);
   dexNumbers.add(entry.dex);
   for(const [form,row] of Object.entries(entry.forms)){
     if(!row.approved)continue;
     const key=id+"/"+form;
     if(!approved[id]?.[form])failures.push(key+" · 승인 습득표 누락");
     for(const ability of [...row.abilities.map(a=>a.id),...(row.replaceAbility?[row.replaceAbility]:[])]){
       if(!Object.hasOwn(abilities,ability))failures.push(key+" · 실행 특성 누락: "+ability);
     }
     if(!row.types.every(type=>Object.hasOwn(types,type)))failures.push(key+" · 타입 오류");
   }
 }
 for(const [id,forms] of Object.entries(approved)){
   const levels=forms.normal?.level?.map(([,level])=>level);
   if(levels?.join()!==sharedLevels.join())failures.push(id+" · 공통 습득 레벨 오류");
   for(const [form,row] of Object.entries(forms)){
     if(form!=="normal"&&!species[id]?.forms[form]?.approved)failures.push(id+"/"+form+" · 미승인 폼 습득표");
     if(row.formOnly?.some(([move])=>forms[row.baseForm]?.level?.some(([permanent])=>permanent===move)))
       failures.push(id+"/"+form+" · 공통·폼 전용 기술 중복");
   }
 }
 for(const [id,region] of Object.entries(regions)){
   if(new Set(region.mainTypes).size!==3||region.mainTypes.some(label=>typeof label!=="string"||!label.trim()))
     failures.push(id+" · 지역 주타입 표시 오류");
 }
 return failures;
}

if(require.main===module){
 try{
   const W=loadContent();
   const failures=checkContent(W);
   if(failures.length)throw Error(failures.join("\n"));
   console.log("Content contract passed:",Object.keys(W.POKE_DATA.species).length,"species,",
     Object.keys(W.POKE_MOVES).length,"executable moves,",Object.keys(W.POKE_FAMILIES).length,"families.");
 }catch(error){
   console.error(error.message);
   process.exitCode=1;
 }
}
module.exports={loadContent,checkContent};
