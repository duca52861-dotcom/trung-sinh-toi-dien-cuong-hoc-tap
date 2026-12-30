const r={ok:false,checks:[]},wait=ms=>new Promise(d=>setTimeout(d,ms));
const check=(condition,label)=>{if(!condition)throw Error(label);r.checks.push(label)};
const until=async(fn,what,ms=8000)=>{const limit=performance.now()+ms;while(!fn()){if(performance.now()>limit)throw Error('timeout '+what);await wait(23)}};
const press=selector=>{const el=$(selector);if(!el)throw Error('missing '+selector);el.click()};
const entries=()=>performance.getEntriesByType('resource').map(x=>x.name.split('/').pop());
const free=()=>FreeFlight.readout(),fighter=()=>Mission.readout();
async function planet(t){
 S.planet=t.project;go('system');await until(()=>$('.starReady'),'stars');
 observatory.open(t.project,t.id);await until(()=>$('.rescueRow[aria-pressed=true]')?.dataset.id===t.id,'inspector');
}
async function confirmDelete(){
 press('.taskRemoval .confirmRemoval');
 await until(()=>!TaskTrash.opening(),'move to trash');
}
try{
 if(!orbitMotionQA||!window.orbitMac||location.port==='47871'||window.orbitHasPendingSeed)throw Error('isolated fixture required');
 await orbitReady;check(!D.tasks.length&&!D.timer,'empty vault');
 await sample();const n=D.sessions.length,t=task('demo1'),other=task('demo0');project(t.project).solarSlot=2;
 if(mode==='endless'){
  go('focus');check($('#clock').textContent==='00:00'&&$('.launch [data-a=duration]').textContent.includes('Không giới hạn'),'untimed by default');
  performance.clearResourceTimings();press('[data-a=start]');
  await until(()=>free()?.frames>4,'launch');
  check(FocusClock.endless(D.timer)&&FocusClock.running(D.timer)&&!Mission.active()&&!D.timer.until&&!D.timer.total,'stopwatch without deadline');
  check(free().elapsed<4&&$('.freeFlight .flightSkip')&&!$('.battleTrack'),'launch with no battle');
  press('[data-a=freeSkip]');await until(()=>free().elapsed>6.85,'cruise');
  check(free().exit===-1&&free().objects===7&&$('.chase').dataset.surface==='film','one flight renderer');
  const start=free().frames;
  actions.freeWide();check($('.vista')&&$('.flightHUD b').textContent===$('#clock').textContent,'wide flight shows stopwatch');actions.freeWide();
  await wait(780);check(free().frames>start+4,'flight always moves');
  const a=Date.now();D.timer.started=a-10842000;D.timer.runningSince=D.timer.started;await tick();
  check($('#clock').textContent.startsWith('3:00:4')&&D.timer&&D.sessions.length===n,'no expiry after three hours');
  await pause();const frozen=free().frames,data=JSON.stringify(D.timer);await wait(340);
  check(free().frames===frozen&&!free().active&&$('.freeFlight.paused')&&JSON.stringify(D.timer)===data,'pause freezes canvas and time');
  go('system');check(!free()&&$('#dockTime').textContent===clock(),'clock in map dock and release');
  go('notes');check($('nav [data-id=focus]').dataset.countdown==='paused','nav paused');
  go('focus');await wait(170);check(!free().loaded&&D.timer.runningSince===null,'paused remount is static');
  await pause();await until(()=>free()?.frames>3,'resume');
  check(free().elapsed>=FlightCamera.launch&&D.timer.runningSince>0,'resume skips intro');
  const frame=free().frames;orbitVisibility(true);await wait(275);check(free().frames===frame&&!free().active,'covered window freezes');
  orbitVisibility(false);await until(()=>free().frames>frame+3,'show');
  actions.freeQuiet();const stop=free().frames;await wait(160);check(free().frames===stop&&FocusClock.running(D.timer),'still art keeps time');
  actions.freeQuiet();await until(()=>free().frames>stop,'motion returns');
  const prior=D.timer;await Mission.accept(t.id,25);
  check(D.timer===prior&&panel.open&&$('#panel').textContent.includes('Đã tập trung')&&!$('#panel').textContent.includes('NaN'),'no second timer');
  closePanel(false);
  check(!entries().some(s=>/^(city-\d|hostile|titan|manta|eruption|altitude|rear)\.webp$/.test(s)),'never loads any battle assets');
  actions.stop();check($('.stopDialog')&&$('.stopDialog').textContent.includes('3:00:4')&&!$('.stopDialog input[name=complete]'),'manual ending');
  $('form',panel).requestSubmit();
  await until(()=>!D.timer&&!free()&&$('.launch'),'saved');
  check(D.sessions.length===n+1&&D.sessions.at(-1).seconds>=10842&&D.sessions.at(-1).seconds<=10854,'ends once with active duration');
  check(!$('.victory')&&!$('.chase')&&$('#clock').textContent==='00:00','no victory on free flight');
 }else if(mode==='erase'){
  await planet(t);const cached=JSON.stringify(D),fix=PlanetTasks.fix(other),before=$$('.rescueRow').length;
  press('.rescueActions .removeTask');
  check($('.taskRemoval')&&$('#removeDetail').textContent.includes('Thùng rác')&&document.activeElement.classList.contains('keepTask'),'confirm with cancel selected');
  press('.keepTask');check(!TaskTrash.opening()&&$('.rescueRow[aria-pressed=true]').dataset.id===t.id&&cached===JSON.stringify(D),'cancel preserves selection and data');
  press('.rescueActions .removeTask');await confirmDelete();
  check(t.deleted&&$$('.rescueRow').length===before-1&&!$('.hotspot[data-id=demo1]')&&$('.removalNotice'),'deletes one marker and row');
  check(!t.done&&JSON.stringify(PlanetTasks.fix(other))===JSON.stringify(fix)&&D.sessions.length===n,'other tasks and pins unchanged');
  check($('.rescueStatus').textContent.includes(String(before-1)),'correct remaining count');
  press('[data-a=rescueRecover]');await until(()=>!$('.removalNotice'),'undo');
  check(!t.deleted&&$('.rescueRow[aria-pressed=true]').dataset.id===t.id&&$$('.rescueRow').length===before,'inline restore');
  const past=$('.completedTask'),done=task(past.dataset.id),doneAt=done.doneAt;
  $('.completedTasks').open=true;past.open=true;$('[data-a=rescueDelete]',past).click();await confirmDelete();
  check(done.deleted&&done.done&&done.doneAt===doneAt&&$$('.rescueRow').length===before,'completed item is removable');
  closePanel(false);trash();press('[data-a=recover][data-id="'+done.id+'"]');
  await until(()=>!done.deleted&&!$('[data-a=recover][data-id="'+done.id+'"]'),'settings recovery');
  check(done.done&&done.doneAt===doneAt,'restoring a completed item preserves completion');
  closePanel(false);await planet(t);t.repeat='daily';t.repeatAnchor=t.date;
  const count=D.tasks.length;press('.removeTask[data-id="demo1"]');await confirmDelete();
  check(t.deleted&&D.tasks.length===count&&!t.repeatNextId,'no recurrence spawned by deletion');
  press('[data-a=rescueRecover]');await until(()=>!$('.removalNotice'),'restore repeating item');
  check(t.repeat==='daily'&&!t.deleted&&t.steps.length===3,'repeating task retains steps and rule');
 }else if(mode==='active'){
  await Mission.accept(t.id,25);await until(()=>fighter()?.frames>3,'active');actions.flightSkip();
  D.timer.until-=128700;D.timer.started-=128700;
  await actions.flightPause();const original=JSON.stringify(D.timer),seconds=FocusClock.spent(D.timer);
  press('.flightDelete');check($('#removeDetail').textContent.includes('được lưu'),'explains saved time');
  press('.keepTask');check(original===JSON.stringify(D.timer)&&!t.deleted,'cancellation keeps paused session');
  press('.flightDelete');await confirmDelete();
  check(t.deleted&&!t.done&&!D.timer&&!fighter()&&S.page==='system'&&!$('.victory'),'no battle on deletion');
  check(D.sessions.length===n+1&&D.sessions.at(-1).seconds===seconds&&D.sessions.at(-1).taskId===t.id,'keeps focus time exactly once');
  await actions.undo();check(!t.deleted&&!t.done&&!D.timer&&D.sessions.length===n+1,'undo does not restart clock or duplicate history');
  await Mission.accept(t.id,25);await until(()=>fighter()?.frames>2,'second');D.timer.started-=30000;D.timer.until-=30000;
  await planet(other);const running=D.timer;
  press('.rescueActions .removeTask');await confirmDelete();
  check(D.timer===running&&!t.deleted&&other.deleted&&D.sessions.length===n+1,'deleting another task leaves active mission running');
  press('.rescueRow[data-id=demo1]');press('.rescueActions .removeTask');await confirmDelete();
  check(!D.timer&&!$('.dayTimer')&&!$('.rescueRow[data-id=demo1]')&&t.deleted&&D.sessions.length===n+2,'active mission removed from inspector');
  closePanel(false);go('home');await start();
  const unlimited=D.timer;await planet(task('demo8'));press('.rescueActions .removeTask');await confirmDelete();
  check(D.timer===unlimited&&FocusClock.endless(D.timer),'unrelated free flight is preserved');
 }else if(mode==='orbit'){
  await Mission.accept(t.id,25);await until(()=>fighter()?.frames>2,'start');
  actions.flightSkip();t.steps.forEach(step=>step.done=true);
  await actions.flightComplete();await until(()=>fighter()?.exit>=3.28,'orbit');
  check(fighter().objects===12&&$('.battleScore').hidden&&!$('.battleScore').textContent,'no space enemy or score');
  check(!entries().includes('hostile.webp')&&!/chiến hạm/i.test($('.battleTrack').textContent),'no ship asset or combatant');
  await until(()=>fighter().exit>=10.24,'one monster',11000);
  check(!$('.battleScore').hidden&&$('.battleScore').textContent.includes('0 / 1'),'one surface target');
  await until(()=>fighter().exit>=14.55,'wounded');check($('.battleScore').textContent.includes('0 / 1'),'first volley wounds');
  await until(()=>fighter().exit>=17.62,'defeat');check($('.battleScore').textContent.includes('1 / 1'),'second volley defeats');
  await until(()=>$('.victory'),'victory');
  check($$('.battleTally b').length===1&&$('.battleTally b').textContent==='1'&&!/chiến hạm/i.test($('.flightResult').textContent),'single monster result only');
 }else if(mode==='timed'){
  go('focus');actions.duration();press('[data-a=preset][data-id="15"]');await until(()=>!panel.open,'duration');
  check(idleClock()==='15:00'&&$('.launch [data-a=duration]').textContent.includes('15 phút'),'explicit duration still available');
  await start();check(D.timer.total===900&&!!free()&&!!$('.removeLimit'),'optional countdown still works');
  D.timer.until=Date.now()-1;await tick();check(!D.timer&&D.sessions.at(-1).seconds===900&&openLength(),'timer ends normally, free default returns');
  actions.taskFocus(t.id);await start();check(D.timer.taskId===t.id&&D.timer.total===t.minutes*60,'linked task duration preserved');
  await endTimer(false);check(!D.timer&&D.sessions.length===n+1,'discard does not log');
  go('home');press('.launch [data-a=start]');await until(()=>free()?.frames>2,'quick start');
  check(FocusClock.endless(D.timer)&&S.page==='focus','home action starts endless flight');
  await endTimer(false);check(!free()&&D.sessions.length===n+1,'cancel free flight');
 }else if(mode==='legacy'){
  const now=Date.now();
  D.timer={title:'Tập trung tự do',projectId:'',taskId:'',started:now-86400000,total:1500,until:null,left:1499};
  const saved=JSON.stringify(D.timer);boot();
  check(JSON.stringify(D.timer)===saved&&$('#clock').textContent==='24:59'&&$('.freeFlight.paused'),'old saved countdown is untouched on boot');
  check(!free().active&&$('.removeLimit').textContent.includes('Bay không giới hạn'),'explicit switch offered');
  press('.removeLimit');await until(()=>FocusClock.endless(D.timer)&&free()?.frames>3,'unlimited launch');
  check(FocusClock.running(D.timer)&&D.timer.elapsedMs===1000&&D.sessions.length===n,'carries one active second, not the paused day');
  check($('.flightSkip')&&!$('.removeLimit')&&free().elapsed<4.5,'switch launches a single flight');
  await pause();await endTimer(true);
  check(D.sessions.length===n+1&&D.sessions.at(-1).seconds<10&&D.sessions.at(-1).seconds>=1,'single entry for both modes');
  D.timer={title:'Tập trung tự do',projectId:'',taskId:'',started:now-20000,total:1500,until:Date.now()+1480000,left:1500};
  boot();await until(()=>free()?.frames>2,'old running clock');await actions.unlimit();
  check(D.timer.elapsedMs>=20000&&D.timer.elapsedMs<30000,'running countdown keeps accumulated seconds');
  await endTimer(false);
 }else if(mode==='startup'){
  const at=Date.now()-92123456;D.timer=FocusClock.create(at);boot();
  check(S.page==='focus'&&$('#clock').textContent.startsWith('25:35:')&&D.timer.started===at,'25-hour simulation and boot');
  await until(()=>free().frames>2,'restored');check(free().elapsed>6.6&&free().exit===-1,'restored straight into cruise');
  await pause();const held=JSON.stringify(D.timer);boot();
  check(JSON.stringify(D.timer)===held&&$('.freeFlight.paused')&&!free().active,'paused startup preserves elapsed time');
  await endTimer(true);check(D.sessions.at(-1).seconds>=92123&&Object.keys(D.sessions.at(-1).dailySeconds).length>=2,'calendar credits span days');
  const row=D.sessions.at(-1);check(Object.values(row.dailySeconds).reduce((a,v)=>a+v,0)===row.seconds,'one session, exact totals');
  D.timer={mode:'endless',runningSince:null,elapsedMs:-1};boot();check(!D.timer,'reject invalid stopwatch');
 }
 r.errors=window.__orbitErrors;r.ok=!r.errors;
}catch(e){r.failure=String(e);r.trace=e.stack?.slice(0,185);r.page=S.page;r.timer=D.timer?.mode}
return r;
