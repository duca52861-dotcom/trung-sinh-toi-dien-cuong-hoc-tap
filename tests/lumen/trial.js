const report={ok:false,phases:[],visibilityChanges:0},wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(f,title){const deadline=Date.now()+6000;while(!f()){if(Date.now()>deadline)throw Error(title);await wait(50)}}
function q(k){return document.querySelector(k)}
async function measure(name,ms=2800){
 const a={name,from:Date.now(),hidden:document.hidden,frames:0,moves:0},gaps=[];let prior=0,raf,prev;
 const frame=now=>{
  if(prior&&now>prior)gaps.push(now-prior);
  const place=q('.planet[data-slot="0"]')?.style.transform;
  if(place&&place!==prev){a.moves++;prev=place}
  prior=now;a.frames++;raf=requestAnimationFrame(frame)
 };
 raf=requestAnimationFrame(frame);await wait(ms);cancelAnimationFrame(raf);
 a.to=Date.now();a.maxGap=Math.round(Math.max(0,...gaps));a.fps=+(a.frames*1000/(a.to-a.from)).toFixed(1);
 a.p95=Math.round(gaps.sort((a,b)=>a-b)[Math.floor(gaps.length*.95)]||0);
 a.contexts=[...document.querySelectorAll('canvas')].length;
 report.phases.push(a);
}
try{
 if(!orbitMotionQA||!window.orbitHost||location.port==='47871'||window.orbitHasPendingSeed||!window.orbitMac)throw Error('isolation');
 await orbitReady;if(D.tasks.length||D.notes.length||D.projects.length)throw Error('existing data');
 document.addEventListener('visibilitychange',()=>report.visibilityChanges++);
 await sample();
 const taskList=D.tasks.slice(),noteList=D.notes.slice();
 for(let i=0;i<72;i++){
  const id='st'+i,d=taskList[i%9];
  D.tasks.push({...d,id,title:d.title+' · '+(i+1),order:12+i,done:true,doneAt:d.created,steps:[]});
 }
 for(let i=3;i<19;i++){const n=noteList[i%3];D.notes.push({...n,id:'lt'+i,title:n.title+' '+(i+1),text:(n.text+'\n\n').repeat(8),pinned:false})}
 await Vault.save();
 report.counts=[D.tasks.length,D.notes.length,D.projects.length];
 report.size=[innerWidth,innerHeight,devicePixelRatio];report.motion=matchMedia('(prefers-reduced-motion: reduce)').matches;
 go('system');await until(()=>document.querySelectorAll('.planet canvas').length===8&&q('.starReady'),'bodies');
 if(!orbital.playing)orbital.toggle();
 await wait(1250);await measure('system',4350);
 q('.planet[data-slot="2"]').click();await until(()=>q('.globeStage canvas')?.dataset.detail==='4096','4k');
 await wait(780);report.weather=+(q('.globeStage canvas')?.dataset.clouds||0);await measure('earth',2550);
 closePanel(false);actions.taskFocus('demo0');await until(()=>q('.focusPlanetActive'),'focus');
 await wait(1590);report.focusWeather=+(q('.focusPlanetCanvas')?.dataset.clouds||0);await measure('focus');
 go('notes');await wait(1270);await measure('notes');
 go('plan');await wait(950);await measure('plan',2150);
 go('home');await wait(1060);await measure('home');
 go('system');await until(()=>document.querySelectorAll('.planet canvas').length===8&&q('.starReady'),'return');
 await wait(1360);await measure('return',3250);
 report.errors=window.__orbitErrors;report.ok=!report.errors&&report.phases[0].moves>5;
}catch(e){report.failure=String(e)}
return report;
