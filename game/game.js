/* PokeTree web client bootstrap — state and UI components are modular. */
(() => {
  "use strict";
  const startup=window.PokeTreeStartup;
  if(startup?.failed)return;
  const G=window.PokeTree,$=G.$,state=G.state;
  const MAX_LOG=160;
  function make(tag,cls,text) {
    const el=document.createElement(tag);if(cls)el.className=cls;
    if(text!==undefined)el.textContent=text;
    return el;
  }
  function logRow(item) {
    const row=make("div","logentry");
    const time=make("em","",item.time);
    const area=item.regionId?G.db.regions[item.regionId]?.name+" · ":"";
    row.append(time,document.createTextNode(area+item.message));
    return row;
  }
  function notificationRow(item) {
    return make("div","notification-row",item.time+"  "+item.message);
  }
  let lastLog=null,lastNotification=null;
  // A batched update may represent multiple new records.
  function addLog() {
    const el=$("eventLog");
    if(state.log.length) {
      const previous=state.log.indexOf(lastLog);
      el.prepend(...state.log.slice(0,previous<0?undefined:previous).map(logRow));
      lastLog=state.log[0];
      while(el.children.length>MAX_LOG)el.lastElementChild.remove();
    }
  }
  function addNotification() {
    const el=$("notifications");
    if(!lastNotification)el.replaceChildren();
    if(state.notifications.length){
      const previous=state.notifications.indexOf(lastNotification);
      el.prepend(...state.notifications.slice(0,previous<0?undefined:previous).map(notificationRow));
      lastNotification=state.notifications[0];
      while(el.children.length>30)el.lastElementChild.remove();
    }
  }
  function updateActiveCount() {
    const active=Object.values(state.regions).filter(e=>e.mode!=="idle").length;
    G.text("activity","탐험 "+active+"곳");
  }
  function updateSpeedButtons() {
    document.querySelectorAll(".speed").forEach(b=>{
      b.classList.toggle("selected",Number(b.dataset.speed)===state.speedMs);
    });
  }
  function updateSaveStatus(){
    const message=G.saveGame.message;
    G.text("saveStatus",message);
    $("retrySave").hidden=G.saveGame.phase!=="failed";
  }
  G.onChange((type,id)=>{
    if(type==="saveStatus")updateSaveStatus();
    if(type==="log")addLog();
    if(type==="notification")addNotification();
    if(type==="expedition")updateActiveCount();
    if(type==="speed")updateSpeedButtons();
  });
  $("clearLog").addEventListener("click",()=>{
    lastLog=null;state.log.length=0; $("eventLog").replaceChildren();
  });
  $("clearNotifications").addEventListener("click",()=>{
    lastNotification=null;state.notifications.length=0;
    $("notifications").textContent="아직 알림이 없습니다.";
  });
  document.querySelectorAll(".speed").forEach(button=>{
    button.addEventListener("click",()=>{
      G.exploration.setIntervalMs(Number(button.dataset.speed));
    });
  });
  $("retrySave").addEventListener("click",()=>G.saveGame.save());
  updateActiveCount();updateSpeedButtons();updateSaveStatus();
  let started=false;
  function beginGame(){
    if(started||!state.starterChosen)return;
    started=true;
    for(const el of document.querySelectorAll(".app-shell > [inert]"))el.inert=false;
    state.lastTime=performance.now();
    setInterval(()=>G.tools?.advance(Date.now()),1000);
    G.record(null,"PokeTree 탐험 프로토타입 시작 · 지역 카드를 눌러 탐험하세요.");
    setInterval(()=>G.exploration.frame(performance.now()),100);
  }
  G.onChange(type=>{if(type==="starter"&&G.starter.durable)beginGame();});
  if(startup)startup.ready=true;
  G.saveGame.ready.then(loaded=>{
    if(!loaded)return;
    if(state.starterChosen)beginGame();
    else G.uiStarter.open();
  });
})();
