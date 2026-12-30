const log={ok:false},sleep=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(f,name)=>{for(let i=0;i<155;i++){if(f())return;await sleep(42)}throw Error(name)};
const pick=s=>document.querySelector(s);
try{
 if(!orbitMotionQA||location.port==='47871'||!window.orbitMac||window.orbitHasPendingSeed)throw Error('unsafe');
 await orbitReady;
 const initial=S.page;
 if(target.startsWith('menu-')){
  log.menu=initial;log.dialog=panel.getAttribute('aria-label');log.blank=!!pick('#noteTitle')&&D.notes.length===1;
  if(target==='menu-sections')log.ok=initial==='notes';
  if(target==='menu-today')log.ok=!!pick('.dayDesk[open]');
  if(target==='menu-new')log.ok=log.blank;
  if(target==='menu-keys')log.ok=!!pick('.keysDialog[open]');
  return log;
 }
 await studio();
 const route=({earth:'system',pilot:'system',planet:'focus',clock:'focus',paused:'focus',edit:'notes',zen:'notes',atlas:'notes',week:'plan',form:'home',shortcut:'home'})[target]||target;
 go(route);
 const visible=()=>!document.hidden;
 if(route==='system'){
  await until(()=>document.querySelectorAll('.planet canvas').length===8&&pick('.starReady'),'system');
  if(target==='earth'){
   pick('.planet[data-slot="2"]').click();
   await until(()=>pick('.globeStage canvas')?.dataset.detail==='4096'&&pick('.globeStage canvas').dataset.clouds==='4096','4k');
   await sleep(410);
  }else if(target==='pilot'){
   if(!orbital.playing)orbital.toggle();
   pick('.core').click();await sleep(1700);
   log.flight=pick('.core').getAttribute('aria-pressed')==='true';if(!log.flight)throw Error('flight');
  }
 }
 if(target==='planet'||target==='paused'){
  const select=pick('#focusTask');select.value='demo0';select.dispatchEvent(new Event('change',{bubbles:true}));
  await until(()=>pick('.focusPlanetActive canvas.focusPlanetCanvas')?.dataset.clouds==='2048','material');
  log.layer=pick('.focusPlanetCanvas').dataset.clouds;
 }
 if(target==='clock'||target==='paused'){
  await start();
  D.timer.until-=547000;D.timer.started-=547000;await tick();
  if(target==='paused')await pause();
 }
 if(target==='notes'||target==='zen'){actions.readNote();if(target==='zen')actions.writeRoom()}
 if(target==='atlas')actions.shelf('atlas');
 if(target==='week')actions.calendarMode('week');
 if(target==='form')taskForm(task('demo1'));
 if(target==='shortcut')actions.shortcuts();
 if(route==='plan')await until(()=>pick('.moonFace.resolved'),'luna');
 await sleep(1120);
 log.screen=[innerWidth,innerHeight,devicePixelRatio];log.h=visible();
 log.rollover=document.documentElement.scrollWidth-innerWidth;
 log.parts=[...document.querySelectorAll('.heroText>.launch,.heroText>.actions,.chapter h1,.editFoot,.focusPlanetIdentity,.orbitControls,.dayDock,.agenda,.entry.current,.rescuePanel,.atlasTools,.worldName,#bar nav')].filter(e=>e.offsetWidth>0).map(e=>{const b=e.getBoundingClientRect();return [e.className||e.tagName,Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]});
 log.overlap=log.parts.filter(([name,x,y,w,h])=>x<-.5||x+w>innerWidth+1||(name==='launch'||name==='actions'||name==='orbitControls')&&y+h>innerHeight+1);
 log.errors=window.__orbitErrors||0;
 log.ok=!log.errors&&log.rollover<=1&&!log.overlap.length&&S.page===route;
}catch(e){log.failure=String(e)}
return log;
