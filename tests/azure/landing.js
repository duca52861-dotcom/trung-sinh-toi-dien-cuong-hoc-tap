// Trigger a short occlusion in the middle of the arrival. A momentary cover
// should not turn the complete battle into an instantaneous result screen.
const r={ok:false,marks:[]},delay=ms=>new Promise(done=>setTimeout(done,ms));
const until=async(q,state,limit=9200)=>{const stop=Date.now()+limit;while(!q()){if(Date.now()>stop)throw Error('timeout '+state);await delay(24)}};
try{
 if(!orbitMotionQA||!window.orbitMac||location.port==='47871'||window.orbitHasPendingSeed)throw Error('fresh QA only');
 await orbitReady;if(D.tasks.length)throw Error('vault is not empty');
 await sample();await Mission.accept('demo0',25);await until(()=>Mission.readout()?.frames>5,'mission');actions.flightSkip();
 await delay(1100);const start=performance.now();
 function record(label){r.marks.push([label,Math.round(performance.now()-start),Mission.readout()?.exit??null,sceneHidden()])}
 const trace=()=>{const o=Mission.readout();return [Math.round(performance.now()-start),sceneHidden(),document.hidden,Motion.allowed(),o?.active??null,o?.exit??null,o?.frames??null,o?.failed??null]};
 r.visibility=[];r.track=[];
 document.addEventListener('visibilitychange',()=>r.visibility.push(trace()));
 const th=setInterval(()=>r.track.push(trace()),500);
 await actions.flightComplete();await until(()=>Mission.readout()?.exit>11.86,'leaving',16000);record('moving');
 orbitVisibility(true);record('covered');await delay(470);record('still');orbitVisibility(false);record('uncovered');
 await until(()=>$('.flightResult'),'result',17500);clearInterval(th);record('receipt');
 r.seconds=(performance.now()-start)*.001;
 r.ok=r.marks[1][2]!==null&&r.marks[1][2]===r.marks[2][2]&&r.seconds>=FlightCamera.landing+.36&&r.seconds<FlightCamera.landing+4.6&&!!$('.landingArt canvas')&&!window.__orbitErrors&&task('demo0').done;
}catch(e){r.failure=String(e)}
return r;
