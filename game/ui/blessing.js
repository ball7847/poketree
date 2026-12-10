/* Blessing confirmation, AP upgrades and egg suppression UI. */
(()=>{
"use strict";
const G=window.PokeTree,$=G.$,B=G.blessing;
let target=null;
const detail=$("pokemonDetailDialog"),button=$("pokemonBless"),picked=()=>G.state.roster.find(u=>u.id===target);
function render(){
 const u=picked();if(!u){button.disabled=true;return;}
 const error=B.canBless(u);
 G.text("pokemonBlessingInfo","축복 "+u.blessings+"회 · 다음 축복 Lv."+B.required(u)+" · 현재 최대 Lv."+B.maxLevel(u)+(error?" · "+error:""));
 button.disabled=!!error;
}
button.addEventListener("click",()=>{
 const u=picked();if(!u||B.canBless(u))return;
 G.text("blessingConfirmBody",u.name+" Lv."+u.level+" · 축복 "+u.blessings+"회 → "+(u.blessings+1)+"회 · AP +"+B.nextReward(u)+"\nLv.1 기본 진화체로 복귀, 경험치·EV·기술 초기화, HP 완전 회복. 성격·성별·IV·별명·장착 도구 유지. 실행 후 취소할 수 없습니다.");
 G.uiNav.open("blessingConfirmDialog",button);
});
$("blessingConfirmYes").addEventListener("click",()=>{
 const u=picked();if(u){const err=B.bless(u);if(err)G.text("pokemonBlessingInfo",err);}
 G.uiNav.close("blessingConfirmDialog");render();
});
$("blessingConfirmNo").addEventListener("click",()=>G.uiNav.close("blessingConfirmDialog"));
function renderAP(){
 G.text("apBalance","보유 AP: "+G.state.ap);
 const list=$("apUpgrades");list.replaceChildren();
 for(const [kind,max] of Object.entries(B.limits)){
  const level=G.state.apUpgrades[kind],cost=level+1;
  const row=document.createElement("div");row.className="panel";
  const label=document.createElement("p");
  label.textContent=B.names[kind]+" Lv."+level+"/"+max+" · 축복당 +"+B.bonus(kind,level)+(kind==="learning"?"%":kind==="limit"?" 최대 레벨":" 각 종족값");
  const btn=document.createElement("button");btn.type="button";btn.textContent=level>=max?"최대 강화":cost+" AP 강화";btn.disabled=level>=max||G.state.ap<cost;
  btn.addEventListener("click",()=>{const error=B.upgrade(kind);G.text("apMessage",error||"강화 완료");renderAP();});
  row.append(label,btn);list.append(row);
 }
}
$("openAP").addEventListener("click",e=>{renderAP();G.uiNav.open("apDialog",e.currentTarget);});
detail.addEventListener("close",()=>{target=null;});
const oldOpen=G.uiPokemonDetail.open;
G.uiPokemonDetail.open=(id,trigger)=>{target=id;oldOpen(id,trigger);render();};
function renderEggSettings(){
 const container=$("blessingEggSettings");container.replaceChildren();
 const candidates=[...new Set(G.state.roster.map(u=>G.progression.eggBase(u.species)))].filter(id=>id&&B.eggUnlocked(id));
 for(const id of candidates){
  const label=document.createElement("label"),checkbox=document.createElement("input");
  checkbox.type="checkbox";checkbox.checked=!G.state.eggOptOut.includes(id);
  checkbox.addEventListener("change",()=>B.setEggEnabled(id,checkbox.checked));
  label.append(checkbox,document.createTextNode(" "+G.db.species[id].name+" 알 등장"));container.append(label);
 }
}
G.onChange(type=>{
 if(["roster","level","blessing","progression"].includes(type)){
  if(detail.open)render();
  if($("apDialog").open)renderAP();
  renderEggSettings();
 }
});
renderEggSettings();
})();
