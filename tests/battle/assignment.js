// Two different emergencies on Earth in a single WebView. Check what was
// actually requested from the packaged origin, not just the visible score.
const r={checks:[],ok:false},wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const check=(p,why)=>{if(!p)throw Error(why);r.checks.push(why)};
const until=async(fn,name,limit=6200)=>{const end=performance.now()+limit;while(!fn()){if(performance.now()>end)throw Error('Timeout '+name);await wait(23)}};
try{
 if(!orbitMotionQA||!window.orbitMac||location.port==='47871'||window.orbitHasPendingSeed)throw Error('QA only');
 await orbitReady;check(!D.tasks.length&&!D.timer,'fresh vault');await sample();
 project(task('demo1').project).solarSlot=2;
 r.encounters=[];
 for(const id of ['demo0','demo1']){
  const t=task(id);t.steps.forEach(step=>step.done=true);
  await Mission.accept(id,25);
  await until(()=>Mission.readout()?.frames>4,'start');
  const original=Mission.readout().kind;
  check(D.timer.targetBody===2&&original===FlightCamera.opponent(2,id),'one assignment '+id);
  actions.flightSkip();await actions.flightPause();
  const record=JSON.stringify(D.timer);go('notes');D.timer=JSON.parse(record);go('mission');
  check(Mission.readout().kind===original&&!D.timer.until,'same after paused remount '+id);
  await actions.flightPause();await until(()=>Mission.readout()?.loaded,'return to flight');
  performance.clearResourceTimings();await actions.flightComplete();
  await until(()=>Mission.readout()?.exit>10.1,'monster',15000);
  const resources=performance.getEntriesByType('resource').map(x=>x.name.split('/').pop());
  const models=resources.filter(x=>['titan.webp','manta.webp'].includes(x));
  check(models.length===1&&models[0]===(original?'manta.webp':'titan.webp'),'one texture only '+id);
  const visible=$('.battleTrack strong').textContent;
  check(visible===FlightCamera.battle(10,2,original).target&&$('.battleScore').textContent.includes('0 / 1'),'one living creature '+id);
  actions.flightSkip();await until(()=>$('.victory'),'receipt');
  check($$('.battleTally b').map(v=>v.textContent).join(',')==='1'&&$('.battleTally div').title===visible,'exact receipt '+id);
  const snapshot=JSON.stringify(D);$('.flightResult [data-a=flightReplay]').click();
  await until(()=>Mission.readout()?.exit>.32,'replay');
  check(Mission.readout().kind===original&&!D.timer,'same during replay '+id);
  actions.flightSkip();await until(()=>$('.victory'),'replay stopped');
  check(JSON.stringify(D)===snapshot&&!Mission.readout(),'no timer or data changes '+id);
  r.encounters.push({models,kind:original,visible});
  go('notes');await wait(183);
 }
 check(r.encounters[0].kind!==r.encounters[1].kind,'different emergencies can show different opponents on the same planet');
 r.errors=window.__orbitErrors;r.ok=!r.errors;
}catch(e){r.failure=String(e)}
return r;
