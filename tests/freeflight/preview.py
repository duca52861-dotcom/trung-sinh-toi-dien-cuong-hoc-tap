"""Render the normal Mac UI using a private QA vault, never the installed user's store."""
from pathlib import Path
import os,sys,json
sys.path.insert(0,'tests/lumen')
from native import fixture
app,folder=(Path(arg).resolve() for arg in sys.argv[1:3])
for arg in sys.argv[3:] or ['start','hours','map','confirm','undo','active','endless','victory']:
 case,_,size=arg.partition(':')
 script='const shot='+json.dumps(case)+';\n'+Path('tests/fixture.js').read_text()+''' 
 const r={ok:false},wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const until=async(fn,limit=7500)=>{const deadline=Date.now()+limit;while(!fn()){if(Date.now()>deadline)throw Error('Timeout '+shot);await wait(30)}};
 try{
  if(!orbitMotionQA||!window.orbitMac||location.port==='47871'||window.orbitHasPendingSeed)throw Error('QA only');
  await orbitReady;if(D.tasks.length||D.timer)throw Error('empty vault only');await sample();
  const t=task('demo1');project(t.project).solarSlot=2;
  if(shot=='legacy'){
   D.timer={title:'Tập trung tự do',projectId:'',taskId:'',started:Date.now()-22000,total:1500,until:null,left:1499};boot();
  }else if(['start','hours','pause','endless','length','vista','home','homeHours','launch','quiet'].includes(shot)){
   go(shot==='home'?'home':'focus');
   if(shot==='length')actions.duration();
   else if(!['home','start'].includes(shot)){
    if(shot==='quiet')D.settings.stillSky=true;
    await start();
    if(shot!=='quiet')await until(()=>FreeFlight.readout()?.frames>=2);
    if(shot!=='launch')actions.freeSkip();
    if(shot==='hours'||shot==='homeHours'){D.timer.runningSince-=12345000;D.timer.started=D.timer.runningSince;await tick()}
    if(shot==='homeHours')go('home');
    if(shot==='pause')await pause();
    if(shot==='vista')actions.freeWide();
    r.flight=FreeFlight.readout();
   }
  }else if(['map','confirm','undo','past'].includes(shot)){
   S.planet=t.project;go('system');await until(()=>$('.starReady'));observatory.open(t.project,t.id);
   await until(()=>$('.rescueActions .removeTask'));
   if(shot==='confirm'||shot==='undo')$('.rescueActions .removeTask').click();
   if(shot==='undo'){$('.confirmRemoval').click();await until(()=>$('.removalNotice'))}
   if(shot==='past'){$('.completedTasks').open=true;$('.completedTask').open=true;$('.completedActions').scrollIntoView({block:'end'})}
  }else{
   await Mission.accept(t.id,25);await until(()=>Mission.readout()?.frames>3);actions.flightSkip();
   if(shot==='remove')$('.flightDelete').click();
   if(['victory','orbit','city','hit'].includes(shot)){
    t.steps.forEach(x=>x.done=true);await actions.flightComplete();
    if(shot==='victory')actions.flightSkip();
    else await until(()=>Mission.readout()?.exit>=({orbit:3.41,city:10.34,hit:14.08})[shot],19300);
   }
  }
  await wait(shot==='launch'?1900:shot==='hit'?290:shot==='city'?690:920);
  r.clock=$('#clock')?.textContent;r.overflow=document.documentElement.scrollWidth-innerWidth;
  r.visible=[...document.querySelectorAll('.rescueActions button,.freeFlight .flightActions button,.flightDelete,.confirmRemoval')].filter(b=>b.offsetWidth).map(b=>{
   const f=b.getBoundingClientRect();return [b.getAttribute('aria-label'),f.x,f.y,f.right,f.bottom,b.scrollWidth-b.clientWidth]
  });
  r.ok=!window.__orbitErrors&&r.overflow<=2&&r.visible.every(o=>o[1]>=0&&o[2]>=0&&o[3]<=innerWidth+1&&o[4]<=innerHeight+1);
 }catch(e){r.failure=String(e);r.trace=e.stack?.slice(0,300)}
 return r;
 '''
 r=fixture(app,folder,arg.replace(':','-'),script,size or '1291x910')
 print('PASS',arg,r.get('clock'),[row[-1] for row in r.get('visible',[])],flush=True)
