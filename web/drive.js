'use strict';
// Orrery and hyperspace never draw at the same time. Flight duration is read
// from the persisted deadline, visual time advances only on presented frames.
const StarDrive=(()=>{
 const {clamp,ramp,climates,sector,launch:launchSeconds,landing:touchdown}=FlightCamera;
 function scenery(index,free=false){
  return `<div class="chase" data-world="${index}" data-surface="poster" aria-hidden="true"><canvas class="hyperdrive"></canvas></div>
   ${free?'':`<div class="battleTrack" aria-hidden="true"><span class="battlePlace">${icon('orbit',16)}<span></span></span><strong></strong><div class="battleScore"></div></div>`}
   <div class="flightStage"><span class="stageMeter" aria-hidden="true">${Array.from({length:5},()=>'<i></i>').join('')}</span><span class="stageName"></span>
    ${btn(free?'freeSkip':'flightSkip','Bỏ qua chuyển cảnh','Bỏ qua'+icon('arrow-right',13),'flightSkip','','hidden')}
   </div>`;
 }
 function mount(stage,enter,options={}){
  const box=$('.chase',stage),body=Number(box.dataset.world);
  const kind=FlightCamera.opponent(body,options.taskId);
  const status=$('.stageName',stage),skip=$('.flightSkip',stage),indicator=$('.stageMeter',stage);
  let canvas=$('.hyperdrive',box),renderer=null,loading=null,listeners=null;
  let id=0,release=0,failed=0,loaded=false,run=false,closed=false,serial=0,frames=0,last=0;
  let elapsed=enter?0:launchSeconds,travel=0,phase=elapsed-launchSeconds,stepFlash=-100,exit=-1,stageDone=null;
  let p=0,level=0,previous=-1,lastState='',quality=1,samples=0,slow=0,halfRate=0;
  let hue=climates[0].slice(0,4),frozen=false,manual=options.view||0;
  let targetReady=false,routeDelay=0,cssH=0,fadeClass=null,finishWait=0,zoom=1,bank=1,drift=0;
  const statusPanel=$('.battleTrack',stage),locality=$('.battlePlace span',stage),score=$('.battleScore',stage),eventLabel=statusPanel&&$('strong',statusPanel);
  let chapter=-1;
  if(options.free){
   indicator.hidden=true;
   if(!enter)phase=travel=Math.max(0,(options.offset||0)-launchSeconds)%FlightCamera.period;
  }
  const names=FlightCamera.names,view=()=>stage.classList.contains('vista');
  const report=()=>({frames,elapsed,travel,exit,routeDelay,chapter,sector:level,active:run,loaded,closed,failed,body,kind,view:manual,
   film:'azure',objects:renderer?.buffers||0,buffer:renderer?.resolution||[1,1],phase,zoom,speed:hue[3],quality});
  function hint(message,skippable){
   if(message!==lastState){lastState=message;status.textContent=message}
   skip.hidden=!skippable;
  }
  function updateHint(){
   if(exit>=0&&routeDelay<=0){
    const b=FlightCamera.battle(exit,body,kind);
    if(b.chapter!==chapter){
     chapter=b.chapter;stage.dataset.combat=String(chapter);
     locality.textContent=exit<9.82?Solar.names[body]:b.city+' · '+Solar.names[body];
     eventLabel.textContent=b.text;
     score.hidden=exit<9.82;
     score.textContent=score.hidden?'':b.monsters+' / 1 quái vật';
     if(chapter>0)eventLabel.animate([{opacity:.35,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:205});
    }
    hint(b.text,exit<touchdown);
   }else if(elapsed<launchSeconds&&run){
    hint(elapsed<1.31?'Tàu mẹ nhận tín hiệu':elapsed<3.46?'Rời khoang phóng':elapsed<4.79?'Nạp động cơ':'Nhảy không gian',true);
   }else if(options.free)hint('',false);
   else if(!run&&elapsed<launchSeconds&&!frozen)hint('Chờ phóng · '+Solar.names[body],false);
   else hint(stepFlash>elapsed-1.35&&run?'Tăng lực đẩy':level===0?'Bay tới '+Solar.names[body]:climates[level][4],false);
  }
  function progress(value){
   p=clamp(value);level=sector(p);
   if(previous!==level){
    const start=previous===-1;previous=level;
    if(start)hue=climates[level].slice(0,4);
    for(const [i,dot] of Array.from(indicator.children).entries())dot.classList.toggle('passed',i<=level);
    stage.dataset.sector=String(level);
    updateHint();
   }
  }
  function dispose(){
   loaded=false;serial++;
   loading?.abort();loading=null;listeners?.abort();listeners=null;
   const old=renderer;renderer=null;
   old?.destroy();
   if(canvas){
    canvas.width=canvas.height=1;
    if(!closed){
     const fresh=document.createElement('canvas');fresh.className='hyperdrive';fresh.width=fresh.height=1;
     canvas.replaceWith(fresh);canvas=fresh;
    }
   }
   box.classList.remove('live');box.dataset.surface='poster';
  }
  function resize(){
   if(!renderer||closed)return;
   const w=box.clientWidth,h=box.clientHeight;
   if(!w||!h)return;
   cssH=h;
   // 1.32 megapixel budget regardless of external display or Retina scale.
   const dpr=Math.min(devicePixelRatio||1,1.64,Math.sqrt(1320000/(w*h)))*quality;
   renderer.resize(Math.max(4,Math.round(w*dpr)),Math.max(4,Math.round(h*dpr)));
   if(loaded&&!run&&!sceneHidden())paint(0,true);
  }
  function paint(dt,quiet=false){
   if(!loaded||closed||!renderer||!cssH)return;
   const weather=climates[level],k=1-Math.exp(-dt*1.27);
   for(let i=0;i<4;i++)hue[i]+=(weather[i]-hue[i])*k;
   const t=elapsed-stepFlash;
   const burst=quiet||exit>=0||t<0?0:ramp(0,.18,t)*(1-ramp(.21,1.59,t));
   const launching=elapsed<launchSeconds&&(exit<0||routeDelay>0);
   const after=clamp(elapsed-launchSeconds,0,1);
   const speed=exit>=0?1:1+(hue[3]-1)*after+.72*burst;
   phase+=dt*speed;travel+=dt*speed;
   if(launching)phase=elapsed-launchSeconds;
   else if(elapsed>=launchSeconds&&elapsed-dt<launchSeconds&&exit<0)phase=elapsed-launchSeconds;
   const target=manual===2?1.28:manual===3?.73:manual===1?.96:1+(.033*Math.sin(travel*.223)-.018)*after;
   const steady=manual===1?.42:1;
   const blend=1-Math.exp(-dt*3.2);
   zoom+=(target-zoom)*blend;bank+=(steady-bank)*blend;
   if(exit<0)drift=after*(.62*Math.sin(travel*.147)+.32*Math.sin(travel*.267));
   else drift*=1-blend;
   renderer.draw(FlightCamera.cue({phase,elapsed,exit:routeDelay>0?-1:exit,wide:exit>=0||view()||box.clientWidth<640&&stage.clientWidth<=705,planet:body,weather:hue,p,burst,zoom,bank,drift,fix:options.fix,kind}));
   if(!box.classList.contains('live')){
    box.dataset.surface='film';box.classList.remove('warming');box.classList.add('live');
   }
   frames++;
   if(launching||fadeClass!==level||exit>=0||stepFlash>elapsed-1.6||!skip.hidden||lastState==='Tăng lực đẩy'){
    updateHint();fadeClass=level;
   }
  }
  function finish(still=null){
   if(exit<0||!stageDone)return;
   const then=stageDone;stageDone=null;
   clearTimeout(finishWait);finishWait=0;
   then(still);
  }
  function frame(now){
   id=0;if(!run||closed||!loaded||sceneHidden())return;
   const ms=last?now-last:0;
   const dt=clamp(ms*.001,0,.072);
   last=now;
   if(ms>0&&exit<0){
    samples++;if(ms>23.3&&ms<155)slow++;if(ms>=27.5&&ms<=39.5)halfRate++;
    if(samples>=120){
     // An idle display can settle at a steady 30 Hz even on a paused page.
     // Reducing the resolution cannot raise that refresh rate. React to
     // irregularly missed frames, not a stable change of display cadence.
     const capped=halfRate>=samples*.82;
     const updated=capped?Math.min(1,quality+.13):slow>13?Math.max(.76,quality-.1):slow<3?Math.min(1,quality+.04):quality;
     if(Math.abs(quality-updated)>.01){quality=updated;resize()}
     halfRate=slow=samples=0;
    }
   }
   // Bound camera acceleration across an OS hiccup. A pause resets last.
   elapsed+=dt;
   if(routeDelay>0){
    // A quick completion can happen before the fighter has left the bay.
    // Finish the continuous launch before changing to the approach camera.
    routeDelay=Math.max(0,launchSeconds-elapsed);
    if(routeDelay===0)phase=elapsed-launchSeconds;
   }else if(exit>=0){
    // Keep the exit tunnel moving if the local surface is still decoding.
    exit=Math.min(targetReady?touchdown:1.04,exit+dt);
   }
   paint(dt);
   if(exit>=touchdown){
    // Preserve the last projected frame for the receipt, then release
    // the GL device and all live camera resources immediately.
    const still=document.createElement('canvas');
    still.width=canvas.width;still.height=canvas.height;
    const ctx=still.getContext('2d',{alpha:false});
    if(ctx)ctx.drawImage(canvas,0,0);
    finish(ctx?still:null);return;
   }
   if(run&&!closed)id=requestAnimationFrame(frame);
  }
  function fallback(){
   cancelAnimationFrame(id);id=0;failed++;
   dispose();
   if(stageDone){finish();return}
   box.dataset.surface='poster';hint('Góc nhìn tĩnh',false);
   if(run&&failed===1&&!closed){
    clearTimeout(release);
    release=setTimeout(()=>{if(run&&!closed&&!sceneHidden())boot()},900);
   }
  }
  function boot(){
   if(renderer||closed||failed>1||sceneHidden())return;
   const token=++serial;
   loading=new AbortController();listeners=new AbortController();
   canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();if(!closed&&serial===token)fallback()},
    {once:true,signal:listeners.signal});
   try{renderer=FlightRenderer.prepare(canvas,loading.signal,elapsed<launchSeconds);resize()}
   catch(e){console.warn('Orbit · Phi thuyền',e.message);fallback();return}
   renderer.ready.then(()=>{
    if(closed||serial!==token)return;
    loaded=true;
    if(stageDone)loadDestination();
    canvas.dataset.driver='gl';canvas.dataset.film='azure';
    resize();last=0;
    if(run&&!sceneHidden()&&!id)id=requestAnimationFrame(frame);
   }).catch(e=>{if(token===serial&&!closed){console.warn('Orbit · Phi thuyền',e.message);fallback()}});
  }
  function sync(animate){
   if(closed)return;
   const on=!!animate&&!sceneHidden();
   if(on===run&&(id||renderer&&!loaded)&&on)return;
   clearTimeout(release);release=0;
   run=on;last=0;
   if(!run){
    cancelAnimationFrame(id);id=0;
    if(stageDone){
     // A transient WebKit occlusion must not cut the approach short.
     // For a prolonged absence the receipt is already saved, so release GL.
     if(sceneHidden()){
      clearTimeout(finishWait);finishWait=0;
      release=setTimeout(()=>{if(!closed&&!run&&stageDone)finish()},12000);
     }else finish();
     return;
    }
    if(!renderer){canvas.width=canvas.height=1;box.dataset.surface='poster'}
    if(sceneHidden()||!Motion.allowed()||!FocusClock.running(D.timer)||frozen)release=setTimeout(dispose,12000);
    if(!sceneHidden()&&!panel.open)updateHint();
    return;
   }
   if(stageDone&&!finishWait)finishWait=setTimeout(finish,Math.ceil((touchdown+routeDelay-exit)*1000)+3600);
   boot();
   if(loaded&&!id)id=requestAnimationFrame(frame);
  }
  function loadDestination(){
   renderer.destination(body,kind).then(()=>{targetReady=true}).catch(()=>{if(!closed)finish()});
  }
  function touchdownSequence(callback){
   if(options.free||closed||failed&&!loaded||sceneHidden()||!Motion.allowed()||frozen){
    callback();return;
   }
   stageDone=callback;exit=0;manual=0;routeDelay=Math.max(0,launchSeconds-elapsed);
   stage.dataset.outbound='true';
   if(!stage.classList.contains('vista'))stage.classList.add('openBattle');
   stage.classList.remove('vista');
   document.body.classList.remove('flightVista');
   indicator.hidden=true;resize();
   if(loaded)loadDestination(); // A fresh replay boots the same renderer below.
   updateHint();sync(true);
   if(!closed&&!finishWait)finishWait=setTimeout(finish,Math.ceil((touchdown+routeDelay)*1000)+3600);
  }
  if(enter)box.classList.add('warming');
  const watcher=new ResizeObserver(()=>{if(!sceneHidden())resize()});
  watcher.observe(box);
  return {sync,progress,report,dock:touchdownSequence,
   get landing(){return exit>=0},
   setQuiet(v){frozen=v},
   setView(i){
    if(!Number.isInteger(i)||!names[i]||exit>=0)return;
    if(elapsed<launchSeconds){elapsed=launchSeconds;phase=0}
    manual=i;
    if(!run&&loaded&&!sceneHidden()){zoom=i===2?1.28:i===3?.73:i===1?.96:1;paint(0,true)}
    updateHint();
   },
   skip(){
    if(exit>=0){finish();return}
    if(elapsed<launchSeconds){elapsed=launchSeconds;phase=0;last=0;updateHint();if(loaded)paint(0)}
   },
   burst(){
    if(!run||closed||exit>=0)return;
    stepFlash=Math.max(elapsed,3.67);
    const lane=$('.flightRoute',stage);
    lane?.animate([{opacity:.7},{opacity:1,boxShadow:'0 0 16px 1px #68dfff'},{boxShadow:'none'}],{duration:900});
   },
   stop(){
    closed=true;run=false;
    clearTimeout(finishWait);clearTimeout(release);cancelAnimationFrame(id);watcher.disconnect();dispose();stageDone=null;
   }};
 }
 return {scenery,mount,sector};
})();
