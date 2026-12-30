'use strict';
// An unlinked focus session borrows the existing flight deck. It has neither
// a destination nor a battle, so no surface imagery is requested on this path.
const FreeFlight=(()=>{
 let stage=null,drive=null,intro=null,view=0,wide=false,quiet=false;
 const key='orbit.freeFlight.still';
 const systemStill=matchMedia('(prefers-reduced-motion: reduce)');
 function launch(timer){intro=timer;view=0;wide=false}
 function page(){
  const t=D.timer,on=FocusClock.running(t),unlimited=FocusClock.endless(t);
  return `<section class="flight freeFlight ${on?'running':'paused'}" data-leg="${on?'boost':'rest'}" aria-label="Tập trung tự do">
   ${StarDrive.scenery(0,true)}
   <div class="flightHUD">${icon(unlimited?'infinity':'timer',19)}<span>Tập trung tự do</span><b>${clock()}</b></div>
   <div class="sortieInfo">
    <div class="flightPhase"><i></i><span>${on?'Đang tập trung':'Đã tạm dừng'}</span></div>
    <h1 id="freeTitle">Tập trung tự do</h1>
    <div id="clock" role="timer" aria-label="${unlimited?'Thời gian đã tập trung':'Thời gian còn lại'}">${clock()}</div>
    <div class="freeLength">${unlimited?icon('infinity',22)+'Không giới hạn':icon('timer',18)+'Đếm ngược'+
     btn('unlimit','Bay không giới hạn',icon('infinity',17)+'Bay không giới hạn','removeLimit')}</div>
    <div class="flightActions">
     ${btn('pause',on?'Tạm dừng':'Tiếp tục',icon(on?'pause':'play',16)+(on?'Tạm dừng':'Tiếp tục'),'flightFinish')}
     ${btn('stop','Kết thúc phiên',icon('square',13)+'Kết thúc','flightPause')}
    </div>
   </div>
   <div class="flightTools freeTools">
    <label class="cameraChoice">${icon('telescope',16)}<span id="freeAngle">${FlightCamera.names[view]}</span>
     <select id="freeView" aria-label="Góc máy phi thuyền">${FlightCamera.names.map((s,i)=>`<option value="${i}" ${i===view?'selected':''}>${s}</option>`).join('')}</select>${icon('chevron-down',12)}</label>
    ${btn('freeQuiet','Giảm hiệu ứng',icon('waves',17)+'<span>Giảm hiệu ứng</span>','flightQuiet')}
    ${ib('freeWide','Toàn cảnh chuyến bay','maximize-2','','flightWide',17)}
   </div>
  </section>`;
 }
 function panorama(next){
  if(!stage)return;
  wide=next;stage.classList.toggle('vista',wide);
  $('.sortieInfo',stage).inert=wide;
  const b=$('.flightWide',stage),name=wide?'Hiện đồng hồ':'Toàn cảnh chuyến bay';
  b.title=name;b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',String(wide));
  b.innerHTML=icon(wide?'minimize-2':'maximize-2',17);
 }
 function sync(){
  if(!stage||!drive||!FocusClock.flight(D.timer))return;
  const still=D.settings.stillSky===true||systemStill.matches,freeze=still||quiet;
  const b=$('.flightQuiet',stage),label=quiet?'Tăng hiệu ứng':'Giảm hiệu ứng';
  b.hidden=still;b.title=label;b.setAttribute('aria-label',label);b.setAttribute('aria-pressed',String(quiet));
  $('span',b).textContent=label;$('.cameraChoice',stage).hidden=freeze;
  drive.setQuiet(freeze);
  drive.sync(!freeze&&FocusClock.running(D.timer)&&!panel.open&&Motion.allowed());
 }
 function refresh(){
  if(!stage||!FocusClock.flight(D.timer))return;
  const on=FocusClock.running(D.timer),b=$('[data-a=pause]',stage),text=on?'Tạm dừng':'Tiếp tục';
  stage.classList.toggle('running',on);stage.classList.toggle('paused',!on);
  stage.dataset.leg=on?'boost':'rest';
  $('.flightPhase span',stage).textContent=on?'Đang tập trung':'Đã tạm dừng';
  b.innerHTML=icon(on?'pause':'play',16)+text;b.title=text;b.setAttribute('aria-label',text);
  sync();Motion.tick(true);
 }
 function mount(){
  stage=$('.freeFlight');if(!stage)return;
  try{quiet=localStorage.getItem(key)==='yes'}catch{}
  const enter=intro===D.timer&&Motion.allowed()&&!quiet;
  intro=null;
  drive=StarDrive.mount(stage,enter,{free:true,view,offset:FocusClock.spent(D.timer)});
  $('#freeView',stage).onchange=e=>{view=Number(e.target.value);$('#freeAngle',stage).textContent=FlightCamera.names[view];drive?.setView(view)};
  panorama(wide);refresh();
 }
 function unmount(){drive?.stop();drive=null;stage=null;wide=false}
 async function unlimit(){
  const old=D.timer;
  if(timerWriting||!stage||!FocusClock.flight(old)||FocusClock.endless(old))return;
  if(old.until&&remaining(old)===0)return endTimer(true,true);
  const next=FocusClock.unlimit(old);
  timerWriting=true;D.timer=next;
  try{await persist()}
  catch(e){if(D.timer===next)D.timer=old;throw e}
  finally{timerWriting=false}
  if(D.timer!==next||S.page!=='focus')return;
  S.freeTimed=false;
  if(!old.until)launch(next);
  render(true);
 }
 function toggleQuiet(){
  if(!stage)return;
  quiet=!quiet;
  try{localStorage.setItem(key,quiet?'yes':'no')}catch{}
  sync();
 }
 new MutationObserver(sync).observe(panel,{attributes:true,attributeFilter:['open']});
 for(const event of ['visibilitychange','orbit-visibility'])document.addEventListener(event,sync);
 systemStill.addEventListener('change',sync);
 window.addEventListener('keydown',e=>{
  if(!stage||panel.open||e.defaultPrevented||e.isComposing||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('select,input,textarea,[contenteditable]'))return;
  if(e.key==='Escape'&&wide){e.preventDefault();panorama(false);return}
  if(e.key.toLowerCase()==='v'){e.preventDefault();panorama(!wide);return}
  if(e.code==='Space'&&!e.target.closest?.('button')){e.preventDefault();pause().catch(handle)}
 });
 return {launch,page,mount,unmount,refresh,readout:()=>drive?.report(),
  actions:{unlimit,freeQuiet:toggleQuiet,freeWide:()=>panorama(!wide),freeSkip:()=>drive?.skip()}};
})();
