'use strict';
// A mission borrows Orbit's single, durable clock. An arrival is only a receipt:
// it never owns another timer and never writes a second focus session.
const Mission=(()=>{
 let receipt=null,busy=false,nextEntry='',drive=null,stage=null,renderEpoch=0;
 let lastMilestone=0,quiet=false,view=0,wide=false;
 const quietKey='orbit.hyperspace.still';
 const sectorCues=['','Đã qua một phần tư phiên. Cứ giữ nhịp này.','Đã đi được nửa chặng.','Còn một phần tư phiên. Chọn phần quan trọng nhất để chốt.','Chặng cuối. Kiểm tra lại kết quả nhé.'];
 const active=()=>D.timer?.mode==='mission';
 const available=()=>active()||!!receipt&&!D.timer;
 const state=()=>active()?D.timer:receipt;
 const work=()=>task(state()?.taskId);
 // Mercury (0) is a valid destination. An older saved timer has no route,
 // so it continues to use its original project until accepted again.
 function destination(clock){
  const i=clock?.targetBody;
  return Number.isInteger(i)&&i>=0&&i<Solar.names.length?i:Solar.slot(clock?.projectId||task(clock?.taskId)?.project)%8;
 }
 function reset(){receipt=null;nextEntry='';busy=false;lastMilestone=0;quiet=false;wide=false;view=0;
  try{quiet=localStorage.getItem(quietKey)==='yes'}catch{}
 }
 function forget(id){if(receipt?.taskId===id){receipt=null;nextEntry='';wide=false}}
 function minutes(t){
  const v=t?.minutes||D.settings.duration;
  return Number.isInteger(v)&&v>=1&&v<=180?v:25;
 }
 function launchBar(t){
  const same=active()&&D.timer.taskId===t.id;
  const label=same?'Trở lại nhiệm vụ':'Nhận nhiệm vụ';
  const m=minutes(t);
  const options=[...new Set([10,15,25,45,50,60,90,m])].sort((a,b)=>a-b).map(n=>`<option value="${n}" ${n===m?'selected':''}>${n} phút</option>`).join('');
  return `<div class="sortie">${btn('missionAccept',label,icon('rocket',18)+label,'missionAccept',t.id)}
   ${D.timer?'':`<label> <select class="flightLength" aria-label="Thời lượng nhiệm vụ">${options}</select>${icon('chevron-down',14)}</label>`}</div>`;
 }
 function conflict(){
  const prior=D.timer;
  modal('Đang có một phiên khác',`<p class="subject">${esc(prior.title)}</p><p class="hint">${FocusClock.endless(prior)?'Đã tập trung '+clock():'Còn '+clockString(remaining(prior))}. Hãy kết thúc phiên này trước khi nhận việc mới.</p>`,'compact',
   ()=>{if(D.timer===prior)go('focus');else closePanel(false)},'Về phiên đang mở');
 }
 async function accept(id,requested){
  const t=task(id);
  if(!t||t.deleted||t.done||busy||timerWriting||mutations.has(id))return;
  if(D.timer&&D.timer.taskId!==id){conflict();return}
  if(active())return go('mission');
  const m=Number.isInteger(requested)&&requested>0&&requested<=180?requested:minutes(t);
  const prior=D.timer,now=Date.now(),total=m*60;
  const clock=prior?{...prior,mode:'mission'}:{mode:'mission',projectId:t.project||'',taskId:t.id,title:t.title,started:now,total,until:now+total*1000,left:total};
  const continuation=!prior&&receipt&&!receipt.complete&&receipt.taskId===id?receipt:null;
  clock.projectId=continuation?.projectId??(t.project||'');
  clock.targetBody=continuation?destination(continuation):Solar.slot(t.project)%8;
  clock.signalFix=continuation?.signalFix??PlanetTasks.fix(t);
  if(continuation)clock.previousSeconds=continuation.elapsed;
  if(prior&&!clock.until)clock.awaitLaunch=true;
  busy=true;D.timer=clock;
  const box=$('.rescuePanel',panel);
  box?.setAttribute('aria-busy','true');
  try{await persist()}
  catch(e){if(D.timer===clock)D.timer=prior;throw e}
  finally{busy=false;box?.removeAttribute('aria-busy')}
  if(D.timer!==clock)return;
  S.focusId=t.id;S.planet=clock.projectId;receipt=null;nextEntry=continuation?'resume':'launch';lastMilestone=0;wide=false;view=0;
  go('mission');
 }
 function header(){
  const model=state(),p=project(model.projectId||work()?.project);
  const path=Solar.names[destination(model)]+(p&&!p.archived?' · '+p.name:'');
  return `<div class="flightTop">
   ${btn('flightBack','Quay lại hành tinh',icon('arrow-left',17)+'<span>'+esc(path)+'</span>','flightBack')}
   <div class="flightIdentity">${wordmark}</div>
   <div class="flightTools">${active()?`
    <label class="cameraChoice">${icon('telescope',16)}<span id="flightAngle">${FlightCamera.names[view]}</span><select id="flightView" aria-label="Góc máy phi thuyền">${FlightCamera.names.map((name,i)=>`<option value="${i}" ${i===view?'selected':''}>${name}</option>`).join('')}</select>${icon('chevron-down',12)}</label>
    ${btn('flightQuiet','Giảm hiệu ứng',icon('waves',17)+'<span>Giảm hiệu ứng</span>','flightQuiet')}
    ${ib('flightWide','Toàn cảnh chuyến bay','maximize-2','','flightWide',17)}`:ib('shortcuts','Phím tắt','keyboard','','flightKeys',18)}</div></div>`;
 }
 function description(t){
  const n=note(t?.noteId);
  return (t?.detail?.trim()?`<details class="flightDetails"><summary>${icon('file-text',15)}Chi tiết${icon('chevron-down',13)}</summary><p>${esc(t.detail)}</p></details>`:'')+
   (n&&!n.deleted?btn('openNote','Mở ghi chú liên quan',icon('notebook-text',15)+'<span>'+esc(noteName(n))+'</span>'+icon('arrow-up-right',12),'flightSource',n.id):'');
 }
 function itinerary(t){
  if(!t||t.deleted||t.done)return '';
  const done=t.steps.filter(s=>s.done).length,next=t.steps.find(s=>!s.done);
  return `<div class="trackTitle"><span>${t.steps.length?'Các bước':'Bước đầu tiên'}</span>${t.steps.length?`<b>${done} / ${t.steps.length}</b>`:''}
   ${btn('flightAdd','Thêm bước',icon('plus',15)+'Thêm bước','flightAdd')}</div>
   <div class="flightSteps" role="group" aria-label="Các bước thực hiện">${t.steps.map(s=>btn('flightStep',s.text,icon(s.done?'circle-check':'circle-dashed',17)+`<span>${esc(s.text)}</span>`,'flightStep'+(next===s?' next':''),s.id,`role="checkbox" aria-checked="${s.done}"`)).join('')}</div>`;
 }
 function cue(t){
  if(t?.deleted)return 'Việc này đã chuyển vào Thùng rác.';
  if(t?.done)return 'Việc đã xong. Anh có thể kết thúc phiên.';
  if(!t?.steps.length)return 'Chỉ cần bắt đầu từ một việc nhỏ.';
  const left=t.steps.filter(s=>!s.done).length;
  if(!left)return 'Đã xong hết các bước. Kiểm tra lần cuối nhé.';
  if(left===1&&t.steps.length>1)return 'Còn một bước nữa là về đích.';
  return left===t.steps.length?'Làm từng bước một. Bắt đầu từ dòng đầu tiên.':'Còn '+left+' bước. Cứ giữ nhịp này.';
 }
 function controls(t,clock){
  return `<div class="flightActions">
   ${!t||t.deleted||t.done?btn('stop','Kết thúc phiên',icon('square',14)+'Kết thúc phiên','flightFinish'):btn('flightComplete','Hoàn thành nhiệm vụ',icon('check',18)+'Hoàn thành','flightFinish')}
   ${btn('flightPause',clock.until?'Tạm dừng':'Tiếp tục',icon(clock.until?'pause':'play',14)+(clock.until?'Tạm dừng':'Tiếp tục'),'flightPause')}
   ${!t||t.deleted||t.done?'':btn('stop','Kết thúc phiên',icon('square',12)+'Kết thúc phiên','flightEnd')}
   </div>`;
 }
 function position(t,index){
  const where=Solar.names[index],tag=when(t);
  return `<span class="destination">${icon('orbit',16)}${esc(where)}</span>${tag?' <i></i> '+icon('calendar-clock',14)+' '+esc(tag):''}`;
 }
 function title(text){
  return `<h1 id="missionTitle" class="flightTitle ${text.length>65?'extended':text.length>30?'long':''}" tabindex="-1">${esc(text)}</h1>`;
 }
 function page(){
  if(receipt&&!active()){
   if(nextEntry==='battle'&&receipt.complete)return `<section class="flight" data-leg="boost" aria-label="Trận chiến giải cứu ${esc(Solar.names[destination(receipt)])}">${StarDrive.scenery(destination(receipt))}</section>`;
   return result();
  }
  const clock=state(),t=work(),index=destination(clock);
  return `<section class="flight" aria-labelledby="missionTitle" data-leg="${clock.until?'boost':'rest'}">
   ${StarDrive.scenery(index)}
   <div class="flightHUD">${icon('rocket',15)}<span>${esc(t?.title||clock.title)}</span><b>${clockString(remaining(clock))}</b></div>
   <div class="sortieInfo"><div class="flightPhase"><i></i><span>${clock.until?'Đang thực hiện':'Đã tạm dừng'}</span></div>
    ${title(t?.title||clock.title)}
    <div class="flightMeta">${t?position(t,index):''}${t?.priority===2?'<i></i>'+icon('flag',13)+'Ưu tiên cao':''}</div>
    <div class="flightChrono"><div id="flightTime" role="timer" aria-label="Thời gian còn lại">${clockString(remaining(clock))}</div>
     <div class="flightRoute" aria-hidden="true"><div></div><b>${icon('rocket',15)}</b><i></i><i></i><i></i></div>
    </div>
    <div class="flightPlan">${itinerary(t)}</div>
    <p class="flightCue" role="status">${esc(cue(t))}</p>
    ${controls(t,clock)}
    <div class="flightLinks">${description(t)}${t&&!t.deleted?btn('deleteTask','Xóa nhiệm vụ',icon('trash-2',14)+'Xóa nhiệm vụ','flightDelete',t.id):''}</div>
   </div></section>`;
 }
 function result(){
  const t=work(),done=receipt.complete,valid=t&&!t.deleted;
  const summary=receipt.elapsed<60?receipt.elapsed+' giây':clockString(receipt.elapsed);
  const count=t?.steps?.filter(s=>s.done).length||0;
  const next=task(t?.repeatNextId),index=destination(receipt);
  const score=FlightCamera.battle(FlightCamera.landing,index,FlightCamera.opponent(index,receipt.taskId));
  return `<section class="flight flightResult" data-world="${index}" data-leg="${done?'arrival':'interval'}" aria-labelledby="missionTitle">
   <div class="landingArt" data-world="${index}" aria-hidden="true" style="--arrival-scene:url('assets/flight/arrival-${index}.webp')"></div>
   <div class="sortieInfo">
   <div class="flightPhase">${icon(done?'circle-check-big':'timer',18)}${done?'Nhiệm vụ hoàn thành':'Đã hết giờ'}</div>
   ${done?`<h1 class="victory" id="missionTitle" tabindex="-1">Chiến thắng</h1>
    <div class="arrivalTarget">${icon('orbit',17)}<strong>${esc(Solar.names[index])}</strong><i></i>${esc(score.city)} an toàn</div>
    <div class="battleTally" aria-label="Kết quả trận chiến">
      <div title="${esc(score.target)}">${icon('target',20)}<b>${score.monsters}</b><span>${esc(score.target.toLowerCase())} bị hạ</span></div>
    </div><h2 class="victoryTask">${esc(t?.title||receipt.title)}</h2>`:
    title(t?.title||receipt.title)+`<div class="arrivalTarget">${icon('orbit',17)}Đích đến · <strong>${esc(Solar.names[index])}</strong></div>`}
   
   <div class="flightSummary"><span>${icon('timer',22)}<strong>${summary}</strong>tập trung</span>${t?.steps?.length?`<span>${icon('list-checks',20)}<strong>${count} / ${t.steps.length}</strong>bước</span>`:''}</div>
   <p class="flightCue">${done?(next&&!next.deleted?'Lần tiếp theo · '+esc(when(next)):receipt.elapsed?'Đã lưu vào lịch sử tập trung.':'Việc đã được đánh dấu xong.'):valid&&!t.done?'Thời gian đã được lưu. Việc vẫn đang mở.':'Đã lưu thời gian tập trung.'}</p>
   <div class="flightActions">
    ${!done&&valid&&!t.done?btn('flightComplete','Hoàn thành nhiệm vụ',icon('check',18)+'Hoàn thành','flightFinish')+btn('flightExtend','Làm tiếp 10 phút',icon('plus',16)+'10 phút','flightPause'):''}
    ${btn('flightBack','Về hành tinh',icon('orbit',18)+'Về hành tinh',done||!valid||t.done?'flightFinish':'flightEnd')}
    ${done&&canPlay()?btn('flightReplay','Xem lại trận chiến',icon('play',15)+'Xem lại','flightPause'):''}
    ${done&&valid&&t.done?btn('flightUndo','Mở lại việc',icon('undo-2',16)+'Mở lại việc','flightEnd'):''}
    ${!done&&valid?ib('deleteTask','Xóa nhiệm vụ','trash-2',t.id,'flightDelete',15):''}
   </div></div></section>`;
 }
 function settle(clock,{auto,log,complete,elapsed}){
  if(S.page!=='mission')return false;
  if(!auto&&!complete){receipt=null;go('system');if(log&&elapsed)toast('Đã lưu phiên tập trung');return true}
  const carry=Number.isSafeInteger(clock.previousSeconds)&&clock.previousSeconds>0?clock.previousSeconds:0;
  receipt={taskId:clock.taskId,projectId:clock.projectId,targetBody:destination(clock),signalFix:clock.signalFix,title:clock.title,elapsed:elapsed+carry,complete:!!complete};
  nextEntry=complete?'arrival':'interval';
  if(panel.open&&!panel.classList.contains('missionLimit')){refreshOnClose=true;return true}
  if(panel.open)closePanel(false);
  if(complete&&drive&&!quiet&&Motion.allowed()){
   $('.flightPhase span',stage).textContent='Đã hoàn thành';
   $('.flightCue',stage).textContent='Đã lưu kết quả. Đang tới '+Solar.names[receipt.targetBody]+'.';
   $('.flightActions',stage).hidden=true;
   $('.flightPlan',stage).inert=true;
   $('.flightLinks',stage).inert=true;
   showBattle();
  }else render(true);
  return true;
 }
 function canPlay(){return !quiet&&Motion.allowed()}
 // Replaying a result never restarts the clock or writes to the vault.
 function replay(){
  if(busy||drive||D.timer||!receipt?.complete||S.page!=='mission'||!canPlay())return;
  nextEntry='battle';render();
 }
 function showBattle(){
  const epoch=renderEpoch;
  $('#bar .flightTools').hidden=true;
  drive.dock(still=>{
   if(epoch!==renderEpoch||S.page!=='mission'||D.timer)return;
   nextEntry='arrival';render(true);
   const backdrop=$('.landingArt');if(still&&backdrop)backdrop.append(still);
  });
  if(drive?.landing)$('.flightSkip',stage)?.focus({preventScroll:true});
 }
 function back(){
  if(busy)return;
  if(drive?.landing){drive.skip();return}
  const t=work(),id=state()?.projectId||t?.project,p=project(id);
  receipt=null;
  if(p&&!p.archived){S.planet=p.id;S.emptyPage=null;S.solarNew=false}
  go('system');
  if(p&&!p.archived)observatory.open(id,t?.done||t?.project!==id?null:t?.id);
 }
 async function step(id,text=''){
  const t=work();if(!active()||!t||t.done||t.deleted||busy)return;
  const previous={steps:t.steps,updated:t.updated,pristine:t.repeatPristine};
  const selected=by(t.steps,id);if(!selected&&!text)return;
  busy=true;
  if(selected)t.steps=t.steps.map(s=>s.id===id?{...s,done:!s.done}:s);
  else t.steps=[...t.steps,{id:uid(),text,done:false}];
  t.updated=Date.now();if(t.repeatPristine)t.repeatPristine=false;
  try{await persist()}
  catch(e){
   t.steps=previous.steps;t.updated=previous.updated;
   if(previous.pristine===undefined)delete t.repeatPristine;else t.repeatPristine=previous.pristine;
   throw e;
  }finally{busy=false}
  if(!active()||work()!==t||!stage?.isConnected)return;
  const area=$('.flightPlan',stage),list=$('.flightSteps',area);
  const y=list?.scrollTop||0,wasFocused=area.contains(document.activeElement);
  area.innerHTML=itinerary(t);
  const next=$('.flightStep.next',area),after=$$('.flightStep',area).find(b=>b.dataset.id===(id||t.steps.at(-1).id));
  $('.flightSteps',area).scrollTop=y;
  if(wasFocused)after?.focus({preventScroll:true});
  (selected&&!selected.done?next:after)?.scrollIntoView({block:'nearest'});
  $('.flightCue',stage).textContent=cue(t);
  if(selected&&!selected.done)drive?.burst();
 }
 function addStep(){
  if(!active()||busy)return;
  modal('Thêm bước',field('Việc nhỏ tiếp theo','text','','autofocus required maxlength="500"'),'compact missionStep',async f=>{
   const s=f.text.trim();if(!s)return fail('Nhập nội dung bước.');
   if(!active())return fail('Phiên này đã kết thúc.');
   await step('',s);closePanel(false);
  },'Thêm');
 }
 async function complete(skip=false){
  const t=work();if(!t||t.done||t.deleted||busy||S.page!=='mission')return;
  const left=t.steps.filter(s=>!s.done).length;
  if(left&&!skip)return modal('Còn '+left+' bước chưa xong',`<p class="subject">${esc(t.title)}</p><p class="hint">Các bước còn lại sẽ giữ nguyên trạng thái.</p>`,'compact missionLimit',()=>complete(true),'Vẫn hoàn thành');
  if(active()){await endTimer(true,false,true);return}
  if(!receipt||receipt.complete||D.timer)return;
  busy=true;
  const previous=receipt;
  try{
   await setComplete(t,true);
   if(receipt!==previous||S.page!=='mission'||D.timer)return;
   receipt.complete=true;if(panel.open)closePanel(false);
   nextEntry=canPlay()?'battle':'arrival';render(true);
  }
  finally{busy=false}
 }
 async function undo(){
  const t=work();if(!receipt?.complete||!t?.done||busy)return;
  busy=true;
  try{await setComplete(t,false)}finally{busy=false}
  back();toast('Đã mở lại việc và giữ thời gian tập trung.');
 }
 function animate(){
  if(!stage)return false;
  const reduced=!Motion.allowed()||quiet;
  stage.classList.toggle('flightStill',reduced||panel.open||!D.timer?.until);
  const toggle=$('.flightQuiet'),label=quiet?'Tăng hiệu ứng':'Giảm hiệu ứng';
  if(toggle){
   toggle.setAttribute('aria-pressed',String(quiet));toggle.title=label;toggle.setAttribute('aria-label',label);
   $('span',toggle).textContent=label;
   toggle.hidden=D.settings.stillSky===true||matchMedia('(prefers-reduced-motion:reduce)').matches;
  }
  const run=!reduced&&!panel.open&&!TaskTrash.opening()&&(!!D.timer?.until||drive?.landing);
  const picker=$('.cameraChoice');if(picker)picker.hidden=toggle?.hidden||quiet;
  drive?.setQuiet(quiet);drive?.sync(run);return run;
 }
 function tick(){
  if(!active()||!stage||!stage.isConnected)return;
  const clock=D.timer,left=remaining(clock),text=clockString(left),el=$('#flightTime',stage);
  if(!el)return;
  const p=Math.max(0,Math.min(1,1-left/clock.total));
  if(el.textContent!==text)el.textContent=text;
  stage.style.setProperty('--travel',(p*100).toFixed(5)+'%');
  stage.dataset.finish=left<=Math.min(60,clock.total*.12)?'soon':'later';
  const hud=$('.flightHUD b',stage);if(hud&&hud.textContent!==text)hud.textContent=text;
  const milestone=StarDrive.sector(p);
  if(milestone>lastMilestone&&drive){
   lastMilestone=milestone;
   if(sectorCues[milestone]){
    $('.flightCue',stage).textContent=sectorCues[milestone];
    drive.burst();
   }
  }
  drive?.progress(p);
 }
 async function pauseFlight(){
  if(busy||!active())return;
  const t=D.timer,old={until:t.until,left:t.left,held:t.held,awaitLaunch:t.awaitLaunch};
  if(t.until&&remaining(t)===0)return endTimer(true,true);
  busy=true;
  try{
   const now=Date.now();
   if(t.until){t.held=Math.max(0,t.until-now);t.left=Math.ceil(t.held/1000);t.until=null}
   else{const exact=Number.isSafeInteger(t.held)&&t.held>0&&t.held<=t.total*1000?t.held:t.left*1000;t.until=now+exact;delete t.held;delete t.awaitLaunch}
   await persist();
  }catch(e){Object.assign(t,old);if(old.held===undefined)delete t.held;throw e}
  finally{busy=false}
  if(!stage||!active()){if(S.page!=='notes'&&!panel.open)render();return}
  stage.dataset.leg=t.until?'boost':'rest';
  $('.flightPhase span',stage).textContent=t.until?'Đang thực hiện':'Đã tạm dừng';
  const button=$('.flightPause',stage),label=t.until?'Tạm dừng':'Tiếp tục';
  button.innerHTML=icon(t.until?'pause':'play',14)+label;
  button.setAttribute('aria-label',label);button.title=label;
  animate();tick();if(t.until&&!old.awaitLaunch)drive?.burst();
 }
 function vista(mode){
  if(!active()||!stage)return;
  wide=mode;
  stage.classList.toggle('vista',wide);
  document.body.classList.toggle('flightVista',wide);
  const button=$('.flightWide');
  if(!button)return;
  button.innerHTML=icon(wide?'minimize-2':'maximize-2',17);
  button.title=wide?'Hiện bảng nhiệm vụ':'Toàn cảnh chuyến bay';
  button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed',String(wide));
  $('.sortieInfo',stage).inert=wide;
 }
 function mount(){
  stage=$('.flight');if(!stage)return;
  const entry=nextEntry;nextEntry='';
  const count=++renderEpoch;
  if(active()){
   if(entry==='launch'&&Motion.allowed()&&!quiet)stage.classList.add('enterFlight');
   vista(wide);
   drive=StarDrive.mount(stage,(entry==='launch'||!!D.timer.awaitLaunch)&&!quiet&&Motion.allowed(),{view,fix:D.timer.signalFix,taskId:D.timer.taskId});
   lastMilestone=StarDrive.sector(1-remaining(D.timer)/D.timer.total);
   tick();animate();
   if(entry==='launch')$('.flightStep.next',stage)?.scrollIntoView({block:'nearest'});
  }else if(entry==='battle'&&receipt?.complete){
   drive=StarDrive.mount(stage,false,{fix:receipt.signalFix,taskId:receipt.taskId});
   showBattle();
  }else if(entry==='arrival'&&canPlay()){
   stage.classList.add('enterArrival');
  }
  if(entry&&count===renderEpoch)$('#missionTitle',stage)?.focus({preventScroll:true});
 }
 function unmount(){document.body.classList.remove('flightVista');drive?.stop();drive=null;stage=null;++renderEpoch}
 const watch=new MutationObserver(()=>{if(stage)animate()});
 watch.observe(panel,{attributes:true,attributeFilter:['open']});
 for(const ev of ['orbit-visibility','visibilitychange','orbit-trash-dialog'])document.addEventListener(ev,()=>{if(stage)animate()});
 matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',()=>{if(stage)animate()});
 window.addEventListener('keydown',e=>{
  if(!stage||e.defaultPrevented||e.isComposing||e.metaKey||e.ctrlKey||e.altKey||panel.open||busy)return;
  if(e.key==='Escape'){
   e.preventDefault();
   if(drive?.landing)drive.skip();else if(wide)vista(false);else back();
   return;
  }
  if(!active())return;
  if(e.key.toLowerCase()==='v'&&!e.repeat&&!e.target.closest?.('input,textarea,select,[contenteditable]')){e.preventDefault();vista(!wide);return}
  if(e.code==='Space'&&active()&&!e.repeat&&!e.target.closest?.('button,input,textarea,select,summary,[contenteditable]')){
   e.preventDefault();pauseFlight().catch(handle);
  }
 });
 document.addEventListener('change',e=>{
  if(e.target.id!=='flightView'||!stage||!active())return;
  view=Number(e.target.value);$('#flightAngle').textContent=FlightCamera.names[view];drive?.setView(view);
 });
 function toggleQuiet(){
  quiet=!quiet;try{localStorage.setItem(quietKey,quiet?'yes':'no')}catch{}
  animate();
 }
 return {header,page,active,available,forget,mount,unmount,launchBar,accept,reset,tick,settle,get writing(){return busy},readout:()=>drive?.report(),
  actions:{flightBack:back,flightComplete:()=>complete(),flightAdd:addStep,flightStep:id=>step(id),flightUndo:undo,flightReplay:replay,
   flightPause:pauseFlight,flightQuiet:toggleQuiet,flightWide:()=>vista(!wide),flightSkip:()=>drive?.skip(),flightExtend:()=>accept(receipt?.taskId,10)}};
})();
