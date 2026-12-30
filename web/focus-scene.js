'use strict';
window.FocusScene=(()=>{
 const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
 let current,held;

 function selection(){
  if(S.page!=='focus'||D.settings.focusPlanet===false)return;
  const selected=task(D.timer?D.timer.taskId:S.focusId);
  if(!selected?.project||selected.deleted||selected.done||selected.archived||selected.archivedAt)return;
  const owner=project(selected.project);
  if(!owner||owner.deleted||owner.archived||owner.archivedAt)return;
  const slot=Solar.layout().assigned.get(owner.id);
  if(slot===undefined)return;
  return {owner,slot,index:slot%Solar.names.length};
 }

 function starfield(canvas){
  const scale=Math.min(1.25,1440/canvas.clientWidth);
  const width=Math.round(canvas.clientWidth*scale),height=Math.round(canvas.clientHeight*scale);
  if(!width||!height||(width===canvas.width&&height===canvas.height))return;
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  let seed=79;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  for(let i=0;i<880;i++){
   const x=random(),cluster=i>=240;
   const y=cluster ? .81-x*.61+(random()+random()+random()-1.5)*.32 : random();
   if(y<0||y>1)continue;
   const brightness=random(),size=cluster ? .36+brightness*.35 : .44+brightness*brightness*.93;
   const alpha=(cluster ? .06+brightness*.17 : .12+brightness*.59)*(.45+.55*x);
   ctx.fillStyle=`rgba(${i%7===0?'237,197,172':'177,208,250'},${alpha})`;
   ctx.beginPath();ctx.arc(x*width,y*height,size*scale,0,Math.PI*2);ctx.fill();
  }
 }

 function paint(art){
  // The first frame must exist even if the task picker or another window
  // covered Orbit during decoding. Only the animation loop needs visibility.
  if(!art.ready||current!==art)return;
  art.painter.draw(art.elapsed/1000);
  if(art.moon&&art.diameter){
   const a=art.elapsed*.000255+.46;
   const x=.547*Math.cos(a),y=.20*Math.sin(a),r=art.diameter;
   art.moon.style.transform='translate(-50%,-50%) translate3d('+((x*.962+y*.27)*r).toFixed(2)+'px,'+((y*.962-x*.27)*r).toFixed(2)+'px,0)';
   art.moon.style.zIndex=y>0?'2':'0';
  }
 }

 function shouldAnimate(art){
  return art.ready&&art.visible&&!sceneHidden()&&!reducedMotion.matches&&!panel.open&&(!D.timer||!!D.timer.until);
 }

 function halt(art){
  clearTimeout(art.frame);art.frame=null;art.lastAt=0;
 }

 function tick(){
  const art=current;
  if(!art)return;
  if(!shouldAnimate(art)){halt(art);return}
  if(art.frame!==null)return;
  art.lastAt=performance.now();
  const frame=()=>{
   if(current!==art||!shouldAnimate(art)){halt(art);return}
   const now=performance.now();
   art.elapsed+=Math.min(now-art.lastAt,120);
   art.lastAt=now;
   paint(art);art.frame=setTimeout(frame,50);
  };
  art.frame=setTimeout(frame,50);
 }

 function dispose(art){
  art.load.abort();
  art.painter.canvas.removeEventListener('webglcontextlost',art.fallback);
  art.painter.dispose();
  art.painter.canvas.width=art.painter.canvas.height=art.stars.width=art.stars.height=1;
 }

 function stop(){
  const art=current;
  if(!art)return;
  current=null;
  halt(art);art.dialogTracker.disconnect();art.resizeObserver.disconnect();art.intersection.disconnect();art.listeners.abort();
  art.hero.classList.remove('focusPlanetActive');
  const choice=art.hero.querySelector('.worldName span');if(choice)choice.textContent=world()[1];
  art.backdrop.remove();art.figure.remove();art.hero=null;
  // Reuse the same texture only if the next render immediately remounts it.
  held=art;
  queueMicrotask(()=>{if(held===art){held=null;dispose(art)}});
 }

 function createArt(index,slot){
  const painter=Celestial.createFocus(index);
  if(!painter)return;
  const figure=document.createElement('figure'),caption=document.createElement('figcaption');
  const name=document.createElement('strong'),planet=document.createElement('span');
  figure.className='focusPlanetArt';figure.dataset.body=String(index);
  figure.classList.toggle('focusPlanetRinged',!!painter.ring);
  painter.canvas.className='focusPlanetCanvas';painter.canvas.setAttribute('aria-hidden','true');
  caption.className='focusPlanetIdentity';caption.append(planet,name);figure.append(painter.canvas,caption);

  const backdrop=document.createElement('div'),stars=document.createElement('canvas');
  backdrop.className='focusPlanetBackdrop';backdrop.setAttribute('aria-hidden','true');backdrop.append(stars);
  const art={painter,figure,backdrop,stars,name,planet,slot,elapsed:0,frame:null,ready:false,
   load:new AbortController()};
  if([2,4,7].includes(index)){
   art.moon=document.createElement('span');art.moon.className='focusMoon';
   art.moon.setAttribute('aria-hidden','true');figure.append(art.moon);
  }
  art.fallback=()=>{if(current===art){stop();revealSky()}};
  painter.canvas.addEventListener('webglcontextlost',art.fallback,{once:true});
  return art;
 }

 function revealSky(){
  const el=document.querySelector('.immersion img[data-fallback]');
  if(!el)return;
  el.src=el.dataset.fallback;el.removeAttribute('data-fallback');
  if(!document.querySelector('.nightPass')){
   el.insertAdjacentHTML('afterend',Motion.sky());Starlight.mount();
  }
 }
 function mount(){
  const selected=selection(),hero=document.querySelector('.immersion');
  const stage=hero?.querySelector('.scene');
  if(!selected||!stage||current)return;
  const {owner,index,slot}=selected;
  if(held&&held.slot!==slot){dispose(held);held=null}
  let art=held;
  held=null;
  const reused=!!art;
  if(!art){
   try{art=createArt(index,slot)}catch{revealSky();return}
   if(!art){revealSky();return}
  }
  current=art;art.hero=hero;art.visible=false;
  art.planet.textContent=Solar.names[index]+(slot>=Solar.names.length?' · Hệ '+(Math.floor(slot/Solar.names.length)+1):'');
  art.name.textContent=owner.name;
  art.backdrop.style.setProperty('--focus-tint',Solar.colors[index]);
  art.backdrop.hidden=art.figure.hidden=!art.ready;
  hero.append(art.backdrop);stage.prepend(art.figure);
  let paintedSize=0;
  const resize=(force=false)=>{
   if(current!==art||!art.ready)return;
   starfield(art.stars);
   const width=art.painter.canvas.getBoundingClientRect().width;
   if(!width)return;
   art.diameter=width;
   const size=Math.min(1040,Math.max(1,Math.round(width*Math.min(devicePixelRatio,2))));
   if(!force&&paintedSize===size)return;
   art.painter.resize(size);
   paint(art);paintedSize=size;
  };
  art.dialogTracker=new MutationObserver(tick);art.dialogTracker.observe(panel,{attributes:true,attributeFilter:['open']});
  art.resizeObserver=new ResizeObserver(()=>resize());
  art.resizeObserver.observe(hero);art.resizeObserver.observe(art.figure);
  art.intersection=new IntersectionObserver(([entry])=>{
   if(current!==art)return;
   art.visible=entry.isIntersecting;tick();
  });
  art.intersection.observe(art.figure);
  art.listeners=new AbortController();
  const visibility=()=>{if(!sceneHidden())resize(true);tick()};
  document.addEventListener('visibilitychange',visibility,{signal:art.listeners.signal});
  document.addEventListener('orbit-visibility',visibility,{signal:art.listeners.signal});
  reducedMotion.addEventListener('change',tick,{signal:art.listeners.signal});

  const reveal=()=>{
   if(current!==art)return;
   art.ready=true;art.backdrop.hidden=art.figure.hidden=false;
   hero.classList.add('focusPlanetActive');
   const choice=hero.querySelector('.worldName span');
   if(choice)choice.textContent='Đổi khung cảnh';
   resize(true);tick();
  };
  if(art.ready)reveal();
  else if(!reused)art.painter.load(art.load.signal).then(()=>{
   if(current===art)art.reveal();
  }).catch(art.fallback);
  art.reveal=reveal;
 }

 return {mount,stop,tick,selection};
})();
