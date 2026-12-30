// Boundary cases where there is no live final frame to retain.
const r={checks:[],ok:false},delay=t=>new Promise(resolve=>setTimeout(resolve,t));
const assert=(ok,why)=>{if(!ok)throw Error(why);r.checks.push(why)};
const until=async(f,why)=>{const stop=performance.now()+6200;while(!f()){if(performance.now()>stop)throw Error('timeout '+why);await delay(24)}};
try{
 if(!orbitMotionQA||!window.orbitMac||location.port==='47871'||window.orbitHasPendingSeed)throw Error('isolated QA only');
 await orbitReady;assert(!D.tasks.length&&!D.timer,'empty fixture');await sample();
 for(let i=0;i<8;i++){
  const t=task('demo0');t.done=false;t.steps=[];
  const p=project(t.project);p.solarSlot=8+i;
  S.planet=p.id;go('system');
  await until(()=>$('.planet[data-slot="'+(8+i)+'"] canvas'),'second system');
  $('.planet[data-slot="'+(8+i)+'"]').click();
  await until(()=>$('.rescueRow[data-id="demo0"]'),'task row');
  $('.rescueRow[data-id="demo0"]').click();$('.missionAccept').click();
  await until(()=>Mission.readout()?.loaded,'engine');
  assert(D.timer.targetBody===i&&Mission.readout()?.body===i,'system 2 body '+i);
  await actions.flightComplete();actions.flightSkip();
  await until(()=>$('.flightResult'),'skip');
  const art=$('.landingArt'),img=new Image();
  img.src='assets/flight/arrival-'+i+'.webp';await img.decode();
  assert(getComputedStyle(art).backgroundImage.includes('arrival-'+i+'.webp')&&img.naturalWidth===1680&&img.naturalHeight===1092&&$('.arrivalTarget strong').textContent===Solar.names[i]&&$('.arrivalTarget').textContent.includes(FlightCamera.districts[i]),'poster '+i);
  go('notes');await delay(95);
 }
 const t=task('demo0');t.done=false;project(t.project).solarSlot=0;
 await Mission.accept(t.id,50);await until(()=>Mission.readout()?.loaded,'new');
 const clock=D.timer;delete clock.targetBody;delete clock.signalFix;
 go('notes');go('mission');await until(()=>Mission.readout()?.loaded,'legacy timer');
 assert(Mission.readout().body===0&&$('.destination').textContent.includes(Solar.names[0]),'legacy clock with Mercury');
 const gl=$('.hyperdrive').getContext('webgl2');gl.getExtension('WEBGL_lose_context').loseContext();
 await until(()=>Mission.readout()?.failed,'loss');
 await actions.flightComplete();await until(()=>$('.flightResult'),'poster after loss');
 assert($('.landingArt').dataset.world==='0'&&getComputedStyle($('.landingArt')).backgroundImage.includes('arrival-0.webp'),'device loss retains Mercury');
 r.errors=window.__orbitErrors;r.ok=!r.errors;
}catch(e){r.failure=String(e);r.body=Mission.readout()?.body;r.page=S.page;r.slot=S.solarPage}
return r;
