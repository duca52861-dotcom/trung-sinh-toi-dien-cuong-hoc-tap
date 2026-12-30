// The deadline jumps below happen only in the fresh, nonpersistent Mac fixture.
// Do not treat this test as a real-time 90-minute performance run.
const r={ok:false,checks:[],stages:[]},delay=ms=>new Promise(done=>setTimeout(done,ms));
const check=(cond,what)=>{if(!cond)throw Error(what);r.checks.push(what)};
const until=async(q,n,limit=6400)=>{const stop=Date.now()+limit;while(!q()){if(Date.now()>stop)throw Error('timeout '+n);await delay(30)}};
const read=()=>Mission.readout(),live=()=>read()?.loaded&&read()?.active&&read()?.frames>2;
try{
 if(!orbitMotionQA||!window.orbitMac||location.port==='47871'||window.orbitHasPendingSeed)throw Error('isolated QA only');
 await orbitReady;check(!D.projects.length&&!D.tasks.length&&!D.notes.length,'empty temporary vault');await sample();
 const item=task('demo1'),written=D.sessions.length;
 await Mission.accept(item.id,90);await until(live,'start');
 const clock=D.timer;
 check(clock.total===5400&&read().body===2&&read().film==='azure','90 minutes and Earth');
 check($('.hyperdrive').dataset.film==='azure'&&$('.chase.live')&&read().objects===7,'one live photograph compositor');
 actions.flightSkip();await delay(200);
 check(read().elapsed>=FlightCamera.launch&&$('.flightSkip').hidden,'skip launch');
 await actions.flightStep('s1');await delay(320);
 check(item.steps[1].done&&$('.stageName').textContent==='Tăng lực đẩy','step boosts flight');
 await actions.flightPause();const pause=read().frames,held=D.timer.held;
 await delay(400);check(!read().active&&!D.timer.until&&read().frames===pause&&D.timer.held===held,'freeze animation and clock');
 await actions.flightPause();await until(()=>read().frames>pause+2,'resume');
 check(Math.abs(D.timer.until-Date.now()-held)<850,'resume preserves time');
 actions.flightWide();await delay(230);
 check($('.flight.vista')&&$('.flightHUD b').textContent===$('#flightTime').textContent,'panorama clock');actions.flightWide();
 for(let n of [1,2,3,0]){const f=$('#flightView');f.value=String(n);f.dispatchEvent(new Event('change',{bubbles:true}));await delay(180);check(read().view===n&&read().loaded&&!read().failed,'camera '+n)}
 actions.flightQuiet();const still=read().frames;await delay(650);
 check(read().frames===still&&D.timer.until&&$('.flightQuiet').getAttribute('aria-pressed')==='true','reduced effects keep clock');
 actions.flightQuiet();await until(live,'motion on');
 orbitVisibility(true);const heldFrame=read().frames;await delay(380);
 check(!read().active&&read().frames===heldFrame,'hidden window freezes rendering');
 orbitVisibility(false);await until(()=>read().frames>heldFrame+3,'window restored');check(!read().failed,'visible resumes');
 for(const [n,seconds] of [5300,3900,2500,1100,400].entries()){
  clock.until=Date.now()+seconds*1000;await tick();await delay(330);r.stages.push(read().sector);
  check(read().sector===n&&$$('.stageMeter .passed').length===n+1&&read().active,'time stage '+n);
 }
 clock.until=Date.now()-2;clock.started=clock.until-5400000;await tick();
 await until(()=>!!$('.flightResult[data-leg=interval]'),'time receipt');
 check(!D.timer&&!item.done&&!read()&&!!$('.flightResult [data-a=flightExtend]'),'expiry leaves task open and frees renderer');
 check(D.sessions.length===written+1&&D.sessions.at(-1).seconds===5400,'record 5400 s once');
 await actions.flightExtend();await until(live,'extend');check(D.timer.total===600&&D.timer.previousSeconds===5400,'extend by 10 minutes');
 await actions.flightStep('s2');await delay(1050);await actions.flightComplete();await until(()=>read()?.exit>=0,'return');
 actions.flightSkip();await until(()=>!!$('.flightResult[data-leg=arrival]'),'result');
 check(item.done&&!read()&&D.sessions.length===written+2&&D.sessions.at(-1).seconds<8,'user completion and one additional session');
 for(let j=0;j<4;j++){
  await Mission.accept('demo0',25);await until(live,'new flight '+j);
  check(!read().failed&&read().objects===7&&$$('.chase').length===1,'separate flight '+j);
  await endTimer(false);go('notes');await delay(190);
  check(!read()&&!$('.hyperdrive')&&!D.timer,'free flight '+j);
 }
 r.errors=window.__orbitErrors;check(!r.errors,'no script errors');r.ok=true;
}catch(e){r.failure=String(e);r.view=Mission.readout()}
return r;
