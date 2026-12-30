'use strict';
// Orbit's moving layers are small. A still backdrop never gets its own animation,
// and no page owns a second full-window renderer.
const Motion=(()=>{
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const ease='cubic-bezier(.16,.76,.22,1)';
 let starsLater=0,ambientDelay=false;
 let lastPage='',activeHero=null,inFrame=true,lastClock='',lastMinute='';
 const allowed=()=>!sceneHidden()&&!motion.matches&&D.settings.stillSky!==true;
 function pauseLayers(){
  document.body.classList.toggle('quietSky',!allowed()||!inFrame||panel.open);
  document.body.toggleAttribute('data-low-motion',motion.matches||D.settings.stillSky===true);
  Starlight.sync();
 }
 const io=new IntersectionObserver(groups=>{
  for(const entry of groups)if(entry.target===activeHero){inFrame=entry.isIntersecting;pauseLayers()}
 });
 const dialogs=new MutationObserver(pauseLayers);
 dialogs.observe(panel,{attributes:true,attributeFilter:['open']});
 document.addEventListener('orbit-visibility',pauseLayers);
 document.addEventListener('visibilitychange',pauseLayers);
 motion.addEventListener('change',pauseLayers);
 function mounted(){
  io.disconnect();activeHero=$('.hero,.pageArt');inFrame=true;
  if(activeHero)io.observe(activeHero);
  // Avoid promoting the whole idle dial and summary cards to Retina backing
  // layers while the map is still releasing its surfaces. The controls and
  // launch respond immediately. Only idle background stars wait a moment.
  clearTimeout(starsLater);
  ambientDelay=!D.timer&&(S.page==='focus'||S.page==='home')&&!FocusScene.selection();
  pauseLayers();
  if(ambientDelay)starsLater=setTimeout(()=>{if(!D.timer)Starlight.mount()},2200);
  else Starlight.mount();
  const arrived=S.page!==lastPage;
  lastPage=S.page;lastMinute='';lastClock='';
  const clockEl=$('#clock');
  if(clockEl){lastClock=clockEl.textContent;renderTime(clockEl,lastClock,false)}
  tick(true);
  if(arrived&&allowed()&&!ambientDelay){
   const el=$('.chapterName h1');
   if(el)el.animate([{opacity:.12,transform:'translate3d(0,7px,0)'},{opacity:1,transform:'translate3d(0,0,0)'}],{duration:510,easing:ease});
   for(const arc of $$('.summary .dataArc')){
    const finish=arc.getAttribute('stroke-dasharray').split(' ')[0];
    arc.animate([{strokeDasharray:'0 100'},{strokeDasharray:finish+' 100'}],{duration:940,easing:ease});
   }
  }
 }
 function shift(oldRect){
  const spot=$('#bar nav .selected .navComet');
  if(!spot||!oldRect||!oldRect.width||!allowed())return;
  const dest=spot.getBoundingClientRect(),delta=oldRect.left-dest.left;
  if(!dest.width||Math.abs(delta)<3)return;
  spot.animate([{transform:'translateX('+delta+'px) scaleX('+(oldRect.width/dest.width)+')'},
    {transform:'translateX(0) scaleX(1)'}],{duration:435,easing:ease});
 }
 function enter(root){
  if(!allowed()||ambientDelay&&root===main)return;
  const nodes=root===main?$$('.heroText,.sessions>.sectionhead,.agenda>.sectionhead,.queue>.sectionhead,.calendar>.sectionhead'): [root];
  nodes.forEach((item,i)=>item.animate([{opacity:.62,transform:'translate3d(0,8px,0)'},{opacity:1,transform:'translate3d(0,0,0)'}],{duration:405,delay:Math.min(i,3)*27,easing:ease}));
 }
 function renderTime(el,str,roll){
  let digits=el.children;
  if(digits.length!==str.length){
   el.replaceChildren(...Array.from(str,v=>{
    const span=document.createElement('span');span.className=v===':'?'colon':'digit';span.textContent=v;return span;
   }));
  }else{
   for(let i=0;i<str.length;i++){
    const child=digits[i];
    if(child.textContent===str[i])continue;
    child.textContent=str[i];
    if(roll&&allowed()&&inFrame&&!panel.open)
     child.animate([{transform:'translateY(-.058em)',opacity:.58},{transform:'none',opacity:1}],{duration:305,easing:ease});
   }
  }
  lastClock=str;
 }
 function navTime(){
  const button=$('nav [data-id="focus"]'),label=button?.querySelector('span');
  if(!label)return;
  const timer=D.timer,visible=timer&&!['system','focus'].includes(S.page);
  if(visible){
   const text=clock();
   if(label.textContent!==text)label.textContent=text;
   button.title=(FocusClock.running(timer)?'Đang tập trung':'Tạm dừng')+' · '+timer.title+' · '+text;
   button.dataset.countdown=FocusClock.running(timer)?'running':'paused';
  }else if(button.dataset.countdown){
   label.textContent='Tập trung';button.title='Tập trung';delete button.dataset.countdown;
  }
 }
 function tick(instant=false){
  navTime();
  const clockEl=$('#clock');
  if(!clockEl){if(S.page==="plan")window.Planner?.updateNow();return}
  const now=new Date(),t=D.timer;
  const display=S.page==='focus'&&!t?idleClock():clock();
  if(display!==lastClock)renderTime(clockEl,display,!instant);
  if(FocusClock.flight(t)){
   clockEl.classList.toggle('hours',display.length>5);
   clockEl.classList.toggle('longHours',display.length>8);
   const hud=$('.freeFlight .flightHUD b');if(hud&&hud.textContent!==display)hud.textContent=display;
   return;
  }
  const dial=$('.watchDial'),p=t?Math.min(1,Math.max(0,(t.total-remaining(t))/t.total)):0;
  if(dial){
   const arc=$('.watchElapsed',dial),satellite=$('.watchMarker',dial);
   arc.setAttribute('stroke-dasharray',(p*100).toFixed(4)+' 100');
   satellite.setAttribute('transform','rotate('+(p*248).toFixed(3)+' 200 200)');
  }
  if(t&&$('#elapsed'))$('#elapsed').style.width=100*p+'%';
  const stamp=localTime(now);
  if(!instant&&stamp!==lastMinute&&S.page==='home'&&!t){
   const next=$('.upNext');
   if(next&&!next.contains(document.activeElement))next.outerHTML=upNext();
  }
  lastMinute=stamp;
 }
 function upNext(){
  const now=localTime(new Date()),today=dayKey();
  const next=live(D.tasks).filter(t=>!t.done&&t.date===today&&t.time&&t.time>=now).sort(sorter)[0];
  if(!next)return '<div class="upNext" hidden></div>';
  return btn('edit','Tiếp theo lúc '+next.time+' · '+next.title, icon('calendar-clock',15)+'<b>'+esc(next.time)+'</b><span>'+esc(next.title)+'</span>'+icon('chevron-right',13),'upNext',next.id);
 }
 function dial(){
  // A real 248-degree instrument. The hand only advances with the saved timer.
  const r=170,xy=a=>[200+r*Math.sin(a*Math.PI/180),200-r*Math.cos(a*Math.PI/180)];
  const start=xy(-124),end=xy(124),d='M'+start.join(' ')+'A170 170 0 1 1 '+end.join(' ');
  const grad='<defs><linearGradient id="timeLight"><stop stop-color="#84a8ff"/><stop offset=".5" stop-color="#b8faff"/><stop offset="1" stop-color="#fff8e6"/></linearGradient></defs>';
  let marks='';
  for(let i=0;i<=60;i++){
   const major=i%5===0;
   marks+='<path d="M200 '+(major?7:12)+'V18" transform="rotate('+(-124+248*i/60)+' 200 200)" opacity="'+(major?.95:.42)+'"/>';
  }
  return '<svg class="watchDial" viewBox="0 0 400 400" aria-hidden="true" fill="none">'+grad+
   '<g stroke="#d0e4ff" stroke-width="1.2">'+marks+'</g><path d="'+d+'" stroke="#b7d3ff36" stroke-width="2"/>'+
   '<path class="watchElapsed" d="'+d+'" stroke="url(#timeLight)" pathLength="100" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="0 100"/>'+
   '<g class="watchMarker"><g transform="translate('+start.join(' ')+')"><circle r="9" fill="#8bcdff2e"/><circle r="4" fill="#d5f1ff"/></g></g></svg>';
 }
 function orbitArt(done,time){
  const progress=(r,value,id,color)=>{
   const f=Math.max(0,Math.min(1,value)),a=(f-.25)*Math.PI*2;
   const mark=f>0?'<circle cx="'+(68+r*Math.cos(a)).toFixed(2)+'" cy="'+(68+r*Math.sin(a)).toFixed(2)+'" r="3.2" fill="'+color+'" stroke="none"/>':'';
   return '<circle cx="68" cy="68" r="'+r+'" stroke="var(--track'+id+')" stroke-width="6.5"/>'+
    '<circle class="dataArc" cx="68" cy="68" r="'+r+'" transform="rotate(-90 68 68)" pathLength="100" stroke="url(#g'+id+')" stroke-width="6.5" stroke-dasharray="'+(100*f).toFixed(3)+' 100" stroke-linecap="'+(f?'round':'butt')+'"/>'+mark;
  };
  return '<svg class="rings starMeter" aria-hidden="true" viewBox="0 0 136 136" fill="none"><defs>'+
   '<linearGradient id="g1" x2=".7" y2=".7"><stop stop-color="#6f95ff"/><stop offset="1" stop-color="#93e6ff"/></linearGradient>'+
   '<linearGradient id="g2"><stop stop-color="#a286ff"/><stop offset="1" stop-color="#f1c0ff"/></linearGradient>'+
   '<radialGradient id="coreglow" cx=".22" cy=".09" r=".94"><stop stop-color="#e5faff"/><stop offset=".42" stop-color="#80b5f6"/><stop offset=".8" stop-color="#2b4374"/><stop offset="1" stop-color="#101c32"/></radialGradient></defs>'+
   '<circle cx="68" cy="68" r="65" stroke="currentColor" opacity=".32" stroke-dasharray=".8 6"/>'+
   progress(56,done,1,'#c0f5ff')+progress(43.4,time,2,'#f5d4ff')+
   '<g class="meterPlanet" transform="rotate(-24 68 68)"><ellipse cx="68" cy="68" rx="30" ry="8" stroke="#8bbef9" stroke-width="1.35"/>'+
   '<circle cx="68" cy="68" r="15.5" fill="url(#coreglow)"/>'+
   '<path d="M38 68a30 8 0 0 0 60 0" stroke="#e4e5ff" stroke-width="1.6"/><circle fill="#fbdfae" cx="96.4" cy="65" r="2.6"/></g></svg>';
 }
 function sky(){return '<canvas width="1" height="1" class="nightPass" aria-hidden="true"></canvas>'}
 function dayRecord(){
  const last=Array.from({length:7},(_,i)=>addDay(dayKey(),i-6));
  const dates=new Map(last.map(k=>[k,0]));
  for(const s of D.sessions)for(const [date,seconds] of Object.entries(FocusClock.days(s)))if(dates.has(date))dates.set(date,dates.get(date)+seconds);
  const minutes=last.map(k=>Math.round(dates.get(k)/60)),max=Math.max(goalMinutes(),...minutes);
  return btn('progress','Xem thời gian tập trung trong 7 ngày',last.map((date,i)=>{
    const day=dateOf(date).getDay(),mins=minutes[i],label=shortDate(date)+' · '+duration(mins);
    return '<span aria-label="'+label+'" title="'+label+'"><i><b style="height:'+Math.max(3,mins/max*100)+'%"></b></i><small>'+(day?'T'+(day+1):'CN')+'</small></span>';
   }).join(''),'dayRecord');
 }
 function celebrate(rect){
  if(!allowed()||!rect?.width)return;
  const fx=document.createElement('i');
  fx.className='orbitPing';fx.setAttribute('aria-hidden','true');
  fx.style.left=(rect.left+rect.width/2)+'px';fx.style.top=(rect.top+rect.height/2)+'px';
  (panel.open?panel:document.body).append(fx);
  const anim=fx.animate([{opacity:.85,transform:'translate(-50%,-50%) scale(.55)'},{opacity:0,transform:'translate(-50%,-50%) scale(1.76)'}],{duration:540,easing:'ease-out'});
  anim.finished.then(()=>fx.remove(),()=>fx.remove());
 }
 return {tick,shift,enter,mounted,allowed,dial,upNext,orbitArt,sky,dayRecord,celebrate};
})();
