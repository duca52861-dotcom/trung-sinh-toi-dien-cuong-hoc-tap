// Native QA fixtures only. Exercise the real planet -> task -> Accept route.
const r={ok:false,checks:[],index,kind},wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const check=(x,what)=>{if(!x)throw Error(what);r.checks.push(what)};
const until=async(f,label,ms=6000)=>{const end=Date.now()+ms;while(!f()){if(Date.now()>end)throw Error('timeout '+label);await wait(22)}};
try{
 check(orbitMotionQA&&window.orbitMac&&location.port!=='47871'&&!window.orbitHasPendingSeed,'isolated');
 await orbitReady;check(!D.projects.length&&!D.tasks.length&&!D.timer,'empty');await sample();
 const t=task('demo1'),p=D.projects.find(x=>x.id===t.project);
 p.solarSlot=index;S.planet=p.id;t.date=addDay(dayKey(),-1);
 const fix=PlanetTasks.fix(t),where=Solar.names[index],priorSessions=D.sessions.length;
 if(kind==='quiet')D.settings.stillSky=true;
 if(kind==='paused')D.timer={mode:'focus',projectId:t.project,taskId:t.id,title:t.title,total:3300,started:Date.now()-1000,until:null,left:3299,held:3298950};
 await Vault.save();go('system');
 const sel='.planet[data-slot="'+index+'"]';
 await until(()=>$(sel+' canvas')&&$('.starReady'),'system');
 check($(sel).dataset.id===p.id,'project slot');
 $(sel).click();await until(()=>$('.rescueRow[data-id="demo1"]'),'project');
 $('.rescueRow[data-id="demo1"]').click();await until(()=>$('.missionAccept')?.dataset.id===t.id,'accept button');
 await wait(430);$('.missionAccept').click();
 await until(()=>Mission.readout(),'mounted');
 check(D.timer?.targetBody===index&&Mission.readout().body===index,'clock and film');
 check(D.timer.signalFix.lon===fix.lon&&D.timer.signalFix.lat===fix.lat,'same beacon as map');
 check($('.destination').textContent.includes(where)&&$('.flightBack').textContent.includes(where),'target name');
 if(kind==='quiet'){
  await wait(250);check(!Mission.readout().loaded&&Mission.readout().frames===0,'still mode');
 }else{
  if(kind==='paused'){
   check(D.timer.held===3298950&&!D.timer.until&&$('.chase.warming')&&!Mission.readout().frames,'hold preserved');
   await actions.flightPause();check(Math.abs(D.timer.until-Date.now()-3298950)<600,'original time resumed');
  }
  await until(()=>Mission.readout().frames>3||Mission.readout().failed,'GL');
  check(!Mission.readout().failed,'GPU');
  if(['paused','launch','launch-mid','warp','cruise'].includes(kind)){
   const time=({'launch':.23,'launch-mid':2.84,'warp':5.31,'paused':.39,'cruise':8.02})[kind];
   await until(()=>Mission.readout().elapsed>=time,'shot',12000);
   r.film=Mission.readout();r.ui=$('.stageName').textContent;
   check(r.film.elapsed<time+.72,'shot time');
   if(kind==='paused'||kind==='launch')check(r.ui.includes('Tàu mẹ'),'mothership');
   r.ok=!window.__orbitErrors;return r;
  }
  if(kind!=='immediate')actions.flightSkip();await wait(210);
 }
 if(kind==='pinned'||kind==='extend'){
  // Simulate a move while the timer is retained and the view is remounted.
  p.solarSlot=(index+4)%8;t.project=D.projects[1].id;
  const original=JSON.stringify(D.timer);
  go('notes');D.timer=JSON.parse(original);go('mission');
  await until(()=>Mission.readout()?.loaded,'remount');
  check($('.destination').textContent.includes(where)&&Mission.readout().body===index,'remount pins target');
 }
 if(kind==='extend'||kind==='expired'){
  D.timer.until=Date.now()-2;await tick();await until(()=>$('.flightResult'),'timeout');
  check(!t.done&&!D.timer&&$('.flightResult').dataset.leg==='interval','timeout is not completion');
  if(kind==='extend'){
   await actions.flightExtend();await until(()=>Mission.readout()?.loaded,'extra time');
   check(D.timer.targetBody===index&&D.timer.total===600&&D.timer.signalFix.lon===fix.lon,'extended route');
  }else t.steps.forEach(x=>x.done=true);
 }
 if(kind!=='expired')for(const step of t.steps.filter(x=>!x.done))await actions.flightStep(step.id);
 const start=performance.now();
 await actions.flightComplete();
 if(kind!=='quiet'){
  await until(()=>Mission.readout()?.exit>=0||$('.flightResult'),'approach');
  if(kind==='immediate'){
   check(Mission.readout()?.routeDelay>3&&Mission.readout()?.elapsed<2,'no jump cut inside hangar');
   await until(()=>Mission.readout()?.exit>2.2,'finished launch then approached',12000);
   check(Mission.readout().elapsed>FlightCamera.launch,'complete launch');
  }
  if(['skip','extend','replay','replay-skip'].includes(kind))actions.flightSkip();
  else {
   await until(()=>Mission.readout()?.exit>=3.95,'continuous approach',6500);
   r.flight=Mission.readout();check(r.flight.body===index&&r.flight.failed===0,'flight route');
   check(r.flight.objects===12&&$('.chase').clientWidth===innerWidth,'full battle surface');
   await until(()=>Mission.readout()?.exit>=9.96,'district reveal',10500);
   check($('.battlePlace').textContent.includes(FlightCamera.districts[index]),'correct city');
   const selected=FlightCamera.opponent(index,t.id);
   check(Mission.readout().kind===selected&&$('.battleTrack strong').textContent===FlightCamera.battle(10,index,selected).target,'one assigned monster');
   const files=performance.getEntriesByType('resource').map(e=>e.name.split('/').pop()).filter(s=>s==='titan.webp'||s==='manta.webp');
   check(files.includes(selected?'manta.webp':'titan.webp')&&!files.includes(selected?'titan.webp':'manta.webp'),'fetched just one creature');
   await until(()=>Mission.readout()?.exit>=14.51,'first volley',7200);
   check($('.battleScore').textContent.includes('0 / 1')&&$('.battleTrack strong').textContent.includes('bị thương'),'wounded, still the same target');
   await until(()=>Mission.readout()?.exit>=17.63,'second volley',6700);
   check($('.battleScore').textContent.includes('1 / 1')&&Mission.readout().kind===selected,'one target defeated');
  }
 }
 await until(()=>$('.flightResult[data-leg="arrival"]'),'result',24500);
 r.travel=+((performance.now()-start)/1000).toFixed(2);
 const art=$('.landingArt'),cv=$('canvas',art);
 r.picture=getComputedStyle(art).backgroundImage.split('/').at(-1).replace(/[^a-z0-9.-]/g,'');
 check(art.dataset.world===String(index)&&$('.flightResult').dataset.world===String(index),'receipt world');
 check($('.arrivalTarget strong').textContent===where,'receipt name');
 check($('.arrivalTarget').textContent.includes(FlightCamera.districts[index])&&$('.victory').textContent==='Chiến thắng','district secured');
 check($$('.battleTally b').map(it=>it.textContent).join(',')==='1','battle score');
 check(!$('.battleTrack')&&!$('.hyperdrive'),'combat released');
 if(['quiet','skip','extend','replay','replay-skip'].includes(kind)){
  check(!cv&&r.picture==='arrival-'+index+'.webp','static destination');
  const img=new Image();img.src='assets/flight/'+r.picture;await img.decode();
  check(img.naturalWidth>1000&&img.naturalHeight>900,'poster decoded');
 }else{
  check(cv&&cv.width>700&&r.travel>=FlightCamera.landing-.12&&r.travel<FlightCamera.landing+(kind==='immediate'?10:3.7),'full animated arrival');
  const tiny=document.createElement('canvas');tiny.width=52;tiny.height=52;
  const ctx=tiny.getContext('2d');ctx.drawImage(cv,0,0,52,52);
  const data=ctx.getImageData(0,0,52,52).data;
  r.hash=0;r.lit=0;
  for(let i=0;i<data.length;i+=4){
   r.hash=(Math.imul(r.hash,31)+data[i]+7*data[i+1]+121*data[i+2])>>>0;
   if(data[i]+data[i+1]+data[i+2]>130)r.lit++;
  }
  check(r.lit>80,'nonempty pixels');
 }
 check(!D.timer&&t.done&&!Mission.readout()&&!$('.chase'),'no active GL or timer');
 check($('.flightResult').scrollWidth<=innerWidth+2,'fits viewport');
 const replay=$('[data-a=flightReplay]');
 check(!!replay===(kind!=='quiet'),'replay respects motion settings');
 if(kind==='replay'||kind==='replay-skip'){
  const before=JSON.stringify(D);
  replay.click();
  await until(()=>Mission.readout()?.exit>=0,'replay starts');
  check(!D.timer&&Mission.readout().body===index&&Mission.readout().kind===FlightCamera.opponent(index,t.id),'replay is independent and has the same opponent');
  if(kind==='replay-skip')actions.flightSkip();
  else {
   await until(()=>Mission.readout()?.exit>10.25,'replays city',15100);
   check($('.battlePlace').textContent.includes(FlightCamera.districts[index]),'replays original city');
  }
  await until(()=>$('.victory'),'replay ends',14500);
  check(!Mission.readout()&&!$('.hyperdrive')&&!!$('.landingArt canvas')===(kind==='replay'),'replay releases compositor');
  check(before===JSON.stringify(D),'replay does not change a single record');
 }
 r.sessionDelta=D.sessions.length-priorSessions;r.errors=window.__orbitErrors;
 await wait(720);r.ok=!r.errors;
}catch(e){r.failure=String(e);r.film=Mission.readout();r.ui=$('.stageName')?.textContent}
return r;
