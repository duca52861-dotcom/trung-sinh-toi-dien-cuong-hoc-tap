const r={ok:false,events:[]},startAt=performance.now(),sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function log(name){r.events.push([name,Math.round(performance.now()-startAt)])}
async function until(f,n,t=9400){const end=performance.now()+t;while(!f()){if(performance.now()>end)throw Error(n);await sleep(19)}}
const click=selector=>{const el=document.querySelector(selector);if(!el)throw Error(selector);el.click()};
try {
 if(!orbitMotionQA||!window.orbitMac||location.port==='47871'||window.orbitHasPendingSeed)throw Error('isolated QA only');
 await orbitReady;await studio();
 const t=task('demo1');Object.assign(t,{time:'10:30',date:addDay(dayKey(),-1),minutes:25});
 const planet=reel==='saturn'?5:2;
 if(reel==='saturn'){
  D.projects.find(p=>p.id===t.project).solarSlot=planet;
  await Vault.save();
 }
 if(reel==='free'){
  go('focus');log('focus');await sleep(2430);
  if(!openLength()||$('#clock').textContent!=='00:00')throw Error('expected unbounded session');
  click('.launch [data-a=start]');
  await until(()=>FreeFlight.readout()?.frames>1,'free flight');log('launch');
  await sleep(8400);if(FreeFlight.readout().exit!==-1)throw Error('unexpected destination');
  click('[data-a=freeWide]');log('panorama');await sleep(3830);
  click('[data-a=freeWide]');await sleep(1160);
  click('.freeFlight [data-a=pause]');await until(()=>!FocusClock.running(D.timer),'pause');log('pause');
  await sleep(1350);click('.freeFlight [data-a=pause]');
  await until(()=>FreeFlight.readout()?.active,'continue');log('resume');await sleep(3160);
  r.frames=FreeFlight.readout().frames;
  if(!FocusClock.endless(D.timer)||$('.battleTrack')||$('.victory'))throw Error('wrong scene');
  click('.freeFlight [data-a=stop]');log('end');await sleep(1020);
  click('.stopDialog button[type=submit]');await until(()=>!D.timer&&!FreeFlight.readout(),'stop');
  if(D.sessions.at(-1).taskId||D.sessions.at(-1).seconds<14)throw Error('session dismissed');
  log('history');await sleep(1990);
  go('system');await until(()=>$('.starReady')&&$$('.planet canvas').length===8,'map');await sleep(1380);
  click('.planet[data-slot="2"]');await until(()=>$('.rescueActions .removeTask'),'inspector');
  click('.rescueRow[data-id="demo1"]');await sleep(1920);log('select');
  click('.rescueActions .removeTask');await sleep(1710);log('confirm');
  click('.taskRemoval .confirmRemoval');await until(()=>$('.removalNotice')&&t.deleted,'trash');
  log('undo available');await sleep(1560);click('.removalNotice button');await until(()=>!t.deleted&&!$('.removalNotice'),'put back');log('restored');
  await sleep(2040);
 }else if(reel==='flight'||reel==='prerender'){
  await Mission.accept('demo1',25);
  if(reel==='prerender')actions.flightWide();
  await until(()=>Mission.readout()?.loaded,'mesh');log('init');
  await sleep(12100);
  r.frames=Mission.readout().frames;
 }else{
  go('system');await until(()=>$$('.planet canvas').length===8&&$('.starReady'),'system');log('system');
  await sleep(3020);
  click('.planet[data-slot="'+planet+'"]');await until(()=>$('.globeStage canvas')?.dataset.detail==='4096','globe');
  log('globe');await sleep(1810);
  click('.rescueRow[data-id="demo1"]');log('scan');await sleep(2810);
  click('.missionAccept');await until(()=>Mission.readout()?.loaded,'mesh');log('engines');
  await sleep(reel==='battle'?7220:7950);
  click('.flightStep.next');log('step');await sleep(reel==='battle'?2050:5250);
  click('.flightWide');log('panorama');await sleep(reel==='battle'?4280:reel==='saturn'?13100:22200);
  click('.flightWide');log('work');await sleep(reel==='battle'?1520:4320);
  click('.flightStep.next');log('step');await sleep(reel==='battle'?1390:5100);
  if(reel!=='battle'){click('.flightPause');log('pause');await sleep(2010);
  click('.flightPause');log('resume');await sleep(3800);}
  r.frames=Mission.readout().frames;
  click('.flightFinish');log('complete');await until(()=>qDone(),'arrival',27000);
  log('arrival');await sleep(4330);
  if(Number($('.landingArt')?.dataset.world)!==planet||!$('.landingArt canvas')||$('.arrivalTarget strong')?.textContent!==Solar.names[planet])throw Error('destination');
  if($$('.battleTally b').map(el=>el.textContent).join(',')!=='1')throw Error('single opponent');
  if(!t.done||t.steps.some(s=>!s.done)||D.sessions.at(-1).taskId!==t.id)throw Error('save');
  r.seconds=D.sessions.at(-1).seconds;
  function qDone(){return !!$('.flightResult[data-leg=arrival]')}
 }
 r.errors=window.__orbitErrors;
 r.ok=!r.errors&&r.frames>35;
}catch(e){r.failure=String(e)}
return r;
