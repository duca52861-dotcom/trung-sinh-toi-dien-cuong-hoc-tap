'use strict';
// The render scale is deliberately compact. The orbital elements and relative
// periods come from Solar.ephemeris. At 1× each second advances two days.
const lanes=[
 [.214,31],[.31,48],[.409,62],[.506,44],
 [.652,111],[.784,90],[.897,66],[.995,63]
];
function mapSelection(){
 if(Number.isInteger(S.emptyPage))return;
 if(!S.planet||!project(S.planet)||project(S.planet).archived){
  const open=new Set(D.tasks.filter(t=>!t.deleted&&!t.done).map(t=>t.project));
  S.planet=D.projects.find(p=>!p.archived&&open.has(p.id))?.id||D.projects.find(p=>!p.archived)?.id||'';
 }
 return project(S.planet);
}
function systemView(){
 const selected=mapSelection(),{assigned,slots,pages}=Solar.layout();
 const page=S.emptyPage!=null&&S.emptyPage<pages?S.emptyPage:
  S.solarNew&&slots.size===pages*8?pages:Math.floor((assigned.get(selected?.id)??0)/8);
 S.solarPage=page;S.solarNew=page===pages;
 const todo=new Map();
 for(const t of live(D.tasks))if(!t.done)todo.set(t.project,(todo.get(t.project)||0)+1);
 const nodes=lanes.map(([,size],i)=>{
  const s=page*8+i,p=slots.get(s),name=Solar.names[i],count=todo.get(p?.id)||0;
  const tip=p?p.name+' · '+name+' · '+count+' việc còn lại':'Tạo dự án trên '+name;
  const label=p?'<span class="planetLabel"><i class="orbitalBeacon" aria-hidden="true"></i><span>'+esc(p.name)+'</span><b class="'+(count?'alertNum':'')+'">'+count+'</b></span>':'<span class="emptyMark" aria-hidden="true">'+icon('plus',16)+'</span>';
  const skin='<span class="sphere" style="--span:'+(i===5?'212%':'117%')+';--poster:url(assets/lumen/disk'+i+'.webp)"></span>'+(i===2?'<span aria-hidden="true" class="lunar"></span>':'');
  return btn(p?'planet':'emptyPlanet',tip,skin+label,'planet'+(p?(selected===p?' current':''):' unassigned'),p?.id||'',
   'data-slot="'+s+'" data-body="'+i+'" style="--hue:'+(p?.color||Solar.colors[i])+';--size:'+size+'"'+(p?' aria-pressed="'+(selected===p)+'"':''));
 }).join('');
 const tracks=lanes.map(()=>'<circle cx="0" cy="0" r="1" vector-effect="non-scaling-stroke"/>').join('');
 const more=slots.size===pages*8?1:0,total=pages+more;
 const pageControls=total===2&&pages===1&&!S.solarNew?'<div class="systemPages">'+ib('mapPage','Mở hệ mới','plus',1,'',14)+'</div>':total>1?'<div class="systemPages">'+ib('mapPage','Hệ trước','chevron-left',-1,'',14)+'<span>'+(page===pages?'Hệ mới':pages===1?'':(page+1)+' / '+pages)+'</span>'+ib('mapPage',page===pages-1&&more?'Mở hệ mới':'Hệ sau',page===pages-1&&more?'plus':'chevron-right',1,'',14)+'</div>':'';
 return '<div class="system" aria-label="Hệ Mặt Trời"><section class="spaceField" aria-label="Quỹ đạo dự án">'+
  '<div class="systemPlot"><canvas class="ether" aria-hidden="true"></canvas><svg class="tracks" fill="none" aria-hidden="true">'+tracks+'</svg>'+
  btn('cruise','Mặt Trời · Bay quanh hệ','<i aria-hidden="true"></i><b aria-hidden="true"></b>','core','','aria-pressed="false"')+nodes+'</div>'+
  '<div class="mapfoot">'+Daily.dock()+
  '<div class="orbitControls">'+ib('orbitMotion','Tạm dừng chuyển động','pause','','orbitSwitch',13)+btn('orbitSpeed','Tốc độ quỹ đạo','1×','orbitSpeed')+
  '<i></i>'+ib('worlds','Đổi nền vũ trụ','images','','fieldChoice',14)+ib('orbitView','Đổi góc quan sát','telescope','','orbitView',14)+ib('orbitReset','Đặt lại góc nhìn','rotate-ccw','','orbitReset',14)+ib('orbitExpand','Mở rộng bản đồ','maximize-2','','orbitExpand',14)+'</div>'+pageControls+'</div></section></div>';
}
function changeSystem(delta){
 const {slots,pages}=Solar.layout(),total=pages+Number(slots.size===pages*8);
 const page=((S.solarPage||0)+Number(delta)+total)%total;
 S.solarNew=page===pages;
 if(!S.solarNew)S.planet=Array.from(slots).find(([n])=>Math.floor(n/8)===page)?.[1].id||'';
 S.emptyPage=!S.solarNew&&!S.planet?page:null;
 render();
}
function selectPlanet(id){
 if(!project(id))return;
 const change=S.solarPage!==Math.floor(Solar.slot(id)/8);
 S.planet=id;S.solarNew=false;S.emptyPage=null;
 if(change){render();return}
 $$('.planet:not(.unassigned)').forEach(b=>{const active=b.dataset.id===id;b.classList.toggle('current',active);b.setAttribute('aria-pressed',String(active))});
 orbital.selection();
}
function enterPlanet(){
 if(panel.open&&panel.classList.contains('planetDialog'))return $('.rescueNew',panel)?.click();
 if(panel.open)closePanel(false);
 if(S.page!=='system')go('system');
 toast('Chọn một hành tinh để thêm việc.');
 $('.planet.current')?.focus({preventScroll:true});
}
// Orbit time and spin time are independent, so hovering can hold a button in
// place while clouds and surface details continue to cross its day/night line.
const orbital=(()=>{
 const camera={azimuth:0,tilt:0,zoom:1,factor:1};
 const viewpoints=[
  {name:'Toàn cảnh',azimuth:0,tilt:0,roll:-.17},
  {name:'Ngang quỹ đạo',azimuth:.66,tilt:-.23,roll:.12},
  {name:'Từ trên cao',azimuth:-.54,tilt:.76,roll:-.01}
 ];
 let angleIndex=0;
 try{angleIndex=Math.max(0,viewpoints.findIndex(v=>v.name===localStorage.getItem('orbit.map.perspective')))}catch{}
 Object.assign(camera,viewpoints[angleIndex]);
 const media=matchMedia('(prefers-reduced-motion: reduce)');
 const TAU=2*Math.PI;
 let motion=null,rate=1,expanded=false,scene=null,recycled=null;
 let orbitTime=0,spinTime=0,spinRate=1;
 let manualPause=false;
 try{manualPause=localStorage.getItem('orbit.map.paused')==='yes';rate=Number(localStorage.getItem('orbit.map.rate'))||1}catch{}
 if(![.5,1,2,4].includes(rate))rate=1;
 const playing=()=>!manualPause&&(motion??!media.matches);
 const PI=Math.PI;
 function controls(){
  if(!scene)return;
  const toggle=$('.orbitSwitch'),exp=$('.orbitExpand'),speed=$('.orbitSpeed'),on=playing();
  for(const [b,name,glyph] of [[toggle,on?'Tạm dừng chuyển động':'Phát chuyển động',on?'pause':'play'],[exp,expanded?'Thu nhỏ bản đồ (Esc)':'Mở rộng bản đồ',expanded?'minimize-2':'maximize-2']]){
   b.setAttribute('aria-label',name);b.title=name;b.innerHTML=icon(glyph,15);
  }
  toggle.setAttribute('aria-pressed',String(!on));exp.setAttribute('aria-pressed',String(expanded));
  speed.textContent=String(rate).replace('.',',')+'×';speed.title='Tốc độ quỹ đạo · '+speed.textContent;
  speed.setAttribute('aria-label',speed.title);document.body.classList.toggle('starTheater',expanded);
  scene.plot.classList.toggle('motionOff',!on);
 }
 function toggle(){
  if(playing()){manualPause=true;motion=null}else{manualPause=false;motion=true}
  try{localStorage.setItem('orbit.map.paused',manualPause?'yes':'no')}catch{}
  controls();scene?.sync();
 }
 function speed(){
  rate=({'0.5':1,'1':2,'2':4,'4':.5})[rate];
  try{localStorage.setItem('orbit.map.rate',String(rate))}catch{}
  if(!playing())toggle();controls();
 }
 function expand(){
  if(!scene)return;
  expanded=!expanded;controls();scene.resize();
  if(expanded){window.scrollTo(0,0);$('.orbitExpand').focus({preventScroll:true})}
 }
 media.addEventListener('change',()=>{motion=null;controls();scene?.sync()});
 function dispose(next){
  clearTimeout(sleepTimer);sleeping=false;
  if(scene){scene.stop(next==='system');scene=null}
  if(next!=='system'){Celestial.deferRelease(next==='mission'||next==='focus'||next==='home');resumeFlight=false;expanded=false;document.body.classList.remove('starTheater')}
 }
 // Planet and orbit use one projected basis so the track meets the center of
 // the moving disk exactly, even while rotating or changing the viewport.
 let epoch=Date.now(),bodies=Solar.ephemeris(epoch),width=0,height=0,axisX=0,axisY=0,scale=1;
 let geometry=[];
 function projectOrbits(){
  const ang=camera.azimuth-.48,ca=Math.cos(ang),sa=Math.sin(ang);
  const elev=Math.min(1.45,Math.max(.22,Math.asin(Math.min(.95,axisY/axisX))+camera.tilt));
  const sy=Math.sin(elev),cy=Math.cos(elev);
  const roll=camera.roll,cr=Math.cos(roll),sr=Math.sin(roll);
  const bound=Math.hypot(sy*cr,sr);
  camera.factor=camera.zoom*Math.min(1,axisY/(axisX*bound));
  const radial=axisX*camera.factor;
  const proj=([x,y,z],r)=>{
   const X=x*ca+y*sa,Y=(x*sa-y*ca)*sy-z*cy;
   return [r*(X*cr-Y*sr),r*(X*sr+Y*cr),r*((x*sa-y*ca)*cy+z*sy)]
  };
  geometry=bodies.map((body,i)=>{
   const r=lanes[i][0]*radial;
   const P=proj(body.P,r),Q=proj(body.Q,r*Math.sqrt(1-body.e*body.e));
   return {P,Q,r,body,cx:width/2-body.e*P[0],cy:height/2-body.e*P[1]};
  });
  camera.belt={r:.57*radial,sy,roll};
 }
 function at(i,t){
  const {P,Q,cx,cy,body,r}=geometry[i];
  const angle=Solar.anomaly(body,t*2),c=Math.cos(angle),s=Math.sin(angle);
  const x=cx+P[0]*c+Q[0]*s,y=cy+P[1]*c+Q[1]*s;
  const depth=(P[2]*(c-body.e)+Q[2]*s)/r,lx=(width/2-x)/r,ly=(height/2-y)/r,lz=.48-.68*depth,L=Math.hypot(lx,ly,lz);
  const diameter=lanes[i][1]*scale*camera.zoom*(1+.065*depth);
  return {x,y,z:depth,angle,diameter,light:[lx/L,ly/L,lz/L]};
 }
 // The atlas and animation frames are shared across re-renders. No competing clocks.
 let sleepTimer=0,sleeping=false,resumeFlight=false;
 function power(){
  clearTimeout(sleepTimer);
  if(sceneHidden()){
   if(!scene||sleeping)return;
   // Leave an open inspector intact, including its selection and in-progress edits.
   sleepTimer=setTimeout(()=>{
    if(!scene||!sceneHidden()||(panel.open&&panel.classList.contains('planetDialog')))return;
    resumeFlight=camera.sailing;scene.stop();scene=null;sleeping=true;Celestial.deferRelease();
   },12000);
  }else if(sleeping&&S.page==='system'&&$('.systemPlot')){
   sleeping=false;mount();if(resumeFlight&&playing())scene?.cruise();resumeFlight=false;
  }
 }
 document.addEventListener('visibilitychange',power);
 document.addEventListener('orbit-visibility',power);
 function mount(){
  clearTimeout(sleepTimer);sleeping=false;
  const plot=$('.systemPlot');if(!plot)return;
  plot.classList.toggle('atRest',sceneHidden());plot.classList.remove('flying');
  // A synchronous map refresh (for example, editing a project label) keeps
  // the star and the debris canvas alive, alongside the eight cached globes.
  const prior=recycled;recycled=null;
  if(prior){
   $('.ether',plot).replaceWith(prior.canvas);
   if(prior.star){
    $('.core',plot).replaceWith(prior.core);
    prior.core.title='Mặt Trời · Bay quanh hệ';
    prior.core.setAttribute('aria-label',prior.core.title);
    prior.core.setAttribute('aria-pressed','false');
   }
  }
  const controller=new AbortController(),signal=controller.signal;
  const nodes=$$('.planet',plot).map((el,i)=>({el,i,id:el.dataset.id,surface:$('.sphere',el),label:$('.planetLabel',el),color:project(el.dataset.id)?.color||Solar.colors[i],hover:false}));
  const moon=$('.lunar',plot),canvas=$('.ether',plot),c=canvas.getContext('2d',{alpha:true});
  const sky=makeSpace(c);
  let parked=false,visible=true,raf=0,stamp=0,priorShader=-10,priorSpace=-10,W=0,H=0,sun=50,dpr=1,layoutDirty=true,active=true;
  let pressed=false,focusHold=false,lastLabels=-10,drag=null,dragged=false;
  const tracks=$$('.tracks circle',plot),core=$('.core',plot),star=prior?.star||SolarStar.mount(core);
  // The sun doubles as a control for a continuous camera flight. Moving
  // paths share the particle buffer, instead of rasterising a new 2× SVG.
  let pilot=null;
  function setPilot(on){
   cancelTravel();pilot=on?{t:0,tilt:camera.tilt,roll:camera.roll,azimuth:camera.azimuth}:null;
   camera.sailing=!!on;
   const label=on?'Mặt Trời · Dừng bay':'Mặt Trời · Bay quanh hệ';
   core.setAttribute('aria-pressed',String(!!on));core.title=label;core.setAttribute('aria-label',label);
   plot.classList.toggle('flying',!!on);
   if(on&&!playing())toggle();
   cameraView();
  }
  function advance(seconds){
   pilot.t+=seconds;
   const t=pilot.t,k=1-Math.exp(-t*.51);
   camera.azimuth=pilot.azimuth+.082*(t-(1-Math.exp(-2*t))*.5);
   camera.tilt=pilot.tilt*(1-k)+k*(-.082+.116*Math.sin(.204*t));
   camera.roll=pilot.roll*(1-k)+k*(-.15+.102*Math.sin(.135*t));
   projectOrbits();
  }
  function alignTracks(){
   tracks.forEach((track,i)=>{
    const {P,Q,cx,cy}=geometry[i];
    track.setAttribute('transform','matrix('+[P[0],P[1],Q[0],Q[1],cx,cy].join(' ')+')');
   });
  }
  function cameraView(){
   if(!W||!H)return;
   projectOrbits();alignTracks();
   plot.classList.toggle('cameraZoom',camera.zoom>1.02);
   core.style.transform='translate(-50%,-50%) scale('+camera.zoom+')';
   $('.orbitReset').classList.toggle('modified',Math.abs(camera.azimuth)>.001||Math.abs(camera.tilt)>.001||Math.abs(camera.zoom-1)>.001);
   layoutDirty=true;draw(true);
  }
  let transition=0,transitionTarget=null;
  function cancelTravel(finish=false){
   if(transition)cancelAnimationFrame(transition);
   transition=0;
   if(finish&&transitionTarget)Object.assign(camera,transitionTarget);
   transitionTarget=null;
  }
  function viewpoint(index){
   if(pilot)setPilot(false);
   cancelTravel();
   angleIndex=index;
   const target={...viewpoints[index],zoom:1},prior={...camera},begin=performance.now();
   try{localStorage.setItem('orbit.map.perspective',target.name)}catch{}
   describe();
   if(media.matches||sceneHidden()){Object.assign(camera,target);cameraView();return}
   transitionTarget=target;
   const move=ms=>{
    transition=0;
    if(!active||sceneHidden()||panel.open){cancelTravel(true);if(active&&!sceneHidden())cameraView();return}
    const p=Math.min(1,(ms-begin)/810),a=p*p*p*(p*(6*p-15)+10);
    for(const k of ['tilt','azimuth','zoom','roll'])camera[k]=prior[k]+(target[k]-prior[k])*a;
    cameraView();
    if(p<1)transition=requestAnimationFrame(move);else cancelTravel(true);
   };
   transition=requestAnimationFrame(move);
  }
  function describe(){
   const b=$('.orbitView'),current=viewpoints[angleIndex].name,next=viewpoints[(angleIndex+1)%3].name;
   b.title=current+' · Chuyển sang '+next.toLowerCase();b.setAttribute('aria-label',b.title);
   b.setAttribute('data-angle',String(angleIndex));
  }
  function reset(){
   orbitTime=0;epoch=Date.now();bodies=Solar.ephemeris(epoch);viewpoint(0);
  }
  function dragMove(e){
   if(!drag||e.pointerId!==drag.id)return;
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(!dragged&&Math.hypot(dx,dy)<4)return;
   if(!dragged){cancelTravel();if(pilot)setPilot(false);dragged=true;plot.setPointerCapture(e.pointerId);plot.classList.add('rotating')}
   camera.azimuth=drag.a+dx/W*TAU*.76;
   camera.tilt=Math.min(.72,Math.max(-.37,drag.b+dy/H*1.58));cameraView();
  }
  function dragEnd(e){
   if(!drag||e.pointerId!==drag.id)return;
   drag=null;pressed=false;plot.classList.remove('rotating');
  }
  let fixed=[];
  const box=(x,y,w,h)=>({x,y,w,h});
  const overlap=(a,b,gap=3)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)+gap)*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)+gap);
  function positionLabels(force){
   if(!nodes.length)return;
   const rr=sun*camera.zoom+5,obstacles=[...fixed,box(W*.5-rr,H*.5-rr,rr*2,rr*2)];
   for(const n of nodes){
    const pad=n.i===5?1.65:1;
    const r=n.r+(n.id&&n.id===S.planet?5:1);
    obstacles.push(box(n.x-r*pad,n.y-r,r*pad*2,r*2));
   }
   const ordered=nodes.slice().sort((a,b)=>Number(b.id===S.planet)-Number(a.id===S.planet)||b.z-a.z);
   for(const n of ordered){
    if(!n.label)continue;
    const w=n.w,h=n.h,r=n.r,x=n.x,y=n.y;
    const gap=(n.id&&n.id===S.planet?12:8)+(n.i===5?r*.15:0);
    const xx=r*((n.i===5)?1.94:1)+8;
    const options=[[x-w/2,y+r+gap],[x-w/2,y-r-gap-h],[x+xx,y-h/2],[x-xx-w,y-h/2],[x+r*.6,y+r*.8+gap],[x-r*.6-w,y+r*.8+gap],[x+r*.6,y-r*.8-gap-h],[x-r*.6-w,y-r*.8-gap-h]];
    let best=Infinity,target=null,choice=0;
    for(let i=0;i<options.length;i++){
     const [px,py]=options[i],a=box(Math.max(2,Math.min(W-w-2,px)),Math.min(H-h-1,Math.max(1,py)),w,h);
     let score=i*5+(i===n.slot?-22:0)+.22*(Math.abs(a.x-px)+Math.abs(a.y-py));
     for(const obs of obstacles)score+=overlap(a,obs)*6;
     if(score<best){target=a;best=score;choice=i}
    }
    n.slot=choice;obstacles.push(target);
    const dx=target.x-x,dy=target.y-y;
    if(force||Math.abs(dx-n.labelX)>.25||Math.abs(dy-n.labelY)>.25||n.labelX===undefined){
     n.label.style.transform='translate3d('+dx.toFixed(2)+'px,'+dy.toFixed(2)+'px,0)';
     n.labelX=dx;n.labelY=dy;
    }
   }
  }
  function draw(force=false){
   if(!active||(!force&&sceneHidden())||!W||!H||geometry.length!==lanes.length)return;
   const repaint=force||spinTime-priorShader>=1/27;
   const drift=force||spinTime-priorSpace>=(pilot?.022:1/20);
   for(const n of nodes){
    const p=at(n.i,orbitTime);
    n.x=p.x;n.y=p.y;n.z=p.z;n.angle=p.angle;
    n.r=Math.max(n.minSize,p.diameter)/2;n.light=p.light;
   }
   // Keep individual disks selectable during conjunctions. The center of
   // every planet stays on its orbit, only the displayed radius is reduced.
   for(let i=0;i<nodes.length;i++){
    const n=nodes[i];
    const separation=Math.hypot(n.x-W*.5,n.y-H*.5)-sun*camera.zoom-3;
    n.r=Math.max(8,Math.min(n.r,separation));
    for(let j=0;j<i;j++){
     const o=nodes[j],d=Math.hypot(n.x-o.x,n.y-o.y),f=Math.min(1,Math.max(.43,(d-3)/(n.r+o.r)));
     if(f<1){o.r=Math.max(8,o.r*f);n.r=Math.max(8,n.r*f)}
    }
   }
   for(const n of nodes){
    const p=n;
    const s=n.r*2/n.base;
    n.el.style.transform='translate3d('+n.x.toFixed(3)+'px,'+n.y.toFixed(3)+'px,0) translate(-50%,-50%)';
    n.surface.style.setProperty('--depth',s.toFixed(4));
    const z=30+Math.round(n.z*24);if(n.order!==z){n.order=z;n.el.style.zIndex=String(z)}
    if(repaint&&n.surface.firstElementChild?.tagName==='CANVAS')n.painter?.draw(spinTime,n.light,0,camera.tilt*.37,camera.azimuth/TAU);
    if(n.i===2&&moon){
     const a=orbitTime*TAU/10.8+.5,x=n.r*1.57*Math.cos(a),y=n.r*.57*Math.sin(a);
     const mx=x*.935+y*.355,my=y*.935-x*.355;
     moon.style.transform='translate(-50%,-50%) translate3d('+mx.toFixed(2)+'px,'+my.toFixed(2)+'px,0) rotate('+Math.atan2(p.light[1],p.light[0]).toFixed(3)+'rad)';
     moon.style.zIndex=Math.sin(a)<0?0:2;
    }
   }
   if(repaint)priorShader=spinTime;
   star?.draw(spinTime);camera.starActive=core.classList.contains('starReady');
   if(force||layoutDirty||spinTime-lastLabels>.048){positionLabels(force||layoutDirty);layoutDirty=false;lastLabels=spinTime}
   if(drift&&c){sky(spinTime,W,H,nodes,dpr,camera,geometry,sun);priorSpace=spinTime}
  }
  function resize(){
   if(!active||parked)return;
   W=plot.clientWidth;H=plot.clientHeight;if(!W||!H)return;
   const origin=plot.getBoundingClientRect();
   fixed=$$('.orbitControls,.systemPages,.dayDock').map(el=>{const b=el.getBoundingClientRect();return box(b.x-origin.x,b.y-origin.y,b.width,b.height)});
   width=W;height=H;scale=Math.max(.68,Math.min(1.74,W/1310,H/760));
   sun=59*scale;core.style.width=(sun*2)+'px';star?.resize(sun*2);
   axisX=W/2-Math.max(35,scale*54);axisY=H/2-Math.max(38,scale*49);
   // Orbit paths and dust share one modest backing. Planet textures and
   // labels still have their own high-resolution layers.
   dpr=Math.min(devicePixelRatio||1,1.12,Math.sqrt(1370000/(W*H)));
   const pxWidth=Math.round(W*dpr),pxHeight=Math.round(H*dpr);
   if(canvas.width!==pxWidth||canvas.height!==pxHeight){canvas.width=pxWidth;canvas.height=pxHeight}
   for(const n of nodes){
    n.base=Math.max(30,lanes[n.i][1]*scale);n.minSize=21;
    n.el.style.width=n.el.style.height=n.base+'px';
   }
   for(const n of nodes){
    n.w=n.label?.offsetWidth||0;n.h=n.label?.offsetHeight||0;
    if(n.surface.firstElementChild?.tagName==='CANVAS')n.painter?.resize(n.base*1.15);
   }
   cameraView();
  }
  function animate(now){
   raf=0;if(!active||!playing()||sceneHidden()||!visible||panel.open)return;
   if(stamp===0)stamp=now;
   // Move every display frame. Texture and particle passes have separate budgets.
   if(!transition&&now-stamp>=0.01){
    const dt=Math.max(0,Math.min(.07,(now-stamp)/1000));stamp=now;
    const hold=pressed||focusHold||nodes.some(n=>n.hover);
    spinRate=hold?0:1-(1-spinRate)*Math.exp(-dt*5);
    if(!hold){
     orbitTime+=dt*rate*spinRate;
     if(pilot)advance(dt*spinRate);
    }
    spinTime+=dt*Math.sqrt(rate);draw();
   }
   raf=requestAnimationFrame(animate);
  }
  function sync(){
   if(raf)cancelAnimationFrame(raf);
   stamp=0;raf=0;
   // The inspector has borrowed one sphere. Park the entire debris buffer
   // and the other seven backing stores while its opaque view is in front.
   const covering=panel.open&&panel.classList.contains('planetDialog');
   if(parked!==covering){
    parked=covering;
    if(parked){
     canvas.width=canvas.height=1;
     for(const n of nodes)if(n.surface.querySelector('canvas'))n.painter?.park();
    }else if(active&&!sceneHidden())resize();
   }
   const on=active&&playing()&&!sceneHidden()&&visible&&!panel.open;
   plot.classList.toggle('motionOff',!on);
   if(on)raf=requestAnimationFrame(animate);
  }
  const on=(target,type,fn)=>target.addEventListener(type,fn,{signal});
  for(const n of nodes){
   on(n.el,'pointerenter',e=>{if(e.pointerType!=='touch')n.hover=true});
   on(n.el,'pointerleave',()=>{n.hover=false});
   
   on(n.el,'focus',()=>{focusHold=n.el.matches(':focus-visible')});
   on(n.el,'blur',()=>{focusHold=false});
  }
  on(plot,'pointerdown',e=>{
   if(e.button!==0)return;
   pressed=true;dragged=false;drag={x:e.clientX,y:e.clientY,a:camera.azimuth,b:camera.tilt,id:e.pointerId};
  });
  on(plot,'pointermove',dragMove);on(window,'pointerup',dragEnd);on(window,'pointercancel',dragEnd);
  plot.addEventListener('click',e=>{if(dragged&&e.detail>0){e.preventDefault();e.stopPropagation()}},{capture:true,signal});
  plot.addEventListener('wheel',e=>{
   if(e.metaKey||e.ctrlKey||!e.deltaY)return;
   e.preventDefault();cancelTravel();if(pilot)setPilot(false);camera.zoom=Math.max(.72,Math.min(1.53,camera.zoom*Math.exp(-e.deltaY*(e.deltaMode===1?.049:.0018))));
   cameraView();
  },{passive:false,signal});
  on(plot,'dblclick',e=>{if(!e.target.closest('.planet,.core')&&!dragged)reset()});
  on(window,'blur',()=>{drag=null;pressed=false;plot.classList.remove('rotating');for(const n of nodes)n.hover=false});
  function visibility(){
   plot.classList.toggle('atRest',sceneHidden());sync();
   if(sceneHidden()){
    cancelTravel(true);alignTracks();canvas.width=canvas.height=1;
    for(const n of nodes)n.painter?.park();
   }else resize();
  }
  on(document,'visibilitychange',visibility);
  on(document,'orbit-visibility',visibility);
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()});
  const sizer=new ResizeObserver(resize),modals=new MutationObserver(sync);
  observer.observe(plot);sizer.observe(plot);modals.observe(panel,{attributes:true,attributeFilter:['open']});
  scene={plot,resize,sync,reset,cruise:()=>setPilot(!pilot),travel:()=>viewpoint((angleIndex+1)%3),lookup:id=>nodes.find(n=>n.id===id),selection(){layoutDirty=true;draw(true)},stop(keep=false){
   active=false;cancelTravel(true);camera.sailing=false;plot.classList.remove('flying');plot.classList.add('atRest');
   if(keep)recycled={canvas,core,star};
   else{star?.dispose();canvas.width=canvas.height=1}
   for(const n of nodes)n.painter?.detach();
   controller.abort();observer.disconnect();sizer.disconnect();modals.disconnect();if(raf)cancelAnimationFrame(raf)
  }};
  controls();describe();resize();sync();Daily.refresh(true);if(sceneHidden())power();
  Celestial.ready().then(()=>{
   if(!active)return;
   function materialize(i){
    if(!active||i>=nodes.length)return;
    const n=nodes[i];n.painter=Celestial.mount(n.surface,n.i,Solar.colors[n.i],resize,n.i);
    if(parked)n.painter.park();else{n.painter.resize(n.base*1.15);draw(true)}
    if(i+1<nodes.length){
     // WebKit throttles rAF in covered windows. Lay out the initial frame
     // exactly once there and attach remaining textures when visible again.
     if(sceneHidden())setTimeout(()=>materialize(i+1),28);
     else requestAnimationFrame(()=>materialize(i+1));
    }
   }
   materialize(0);
  }).catch(error=>console.warn('Không tải được bề mặt hành tinh',error.message));
 }
 return {mount,dispose,toggle,speed,expand,cruise:()=>scene?.cruise(),travel:()=>scene?.travel(),reset:()=>scene?.reset(),lookup:id=>scene?.lookup(id),get time(){return spinTime},get playing(){return playing()},refresh:()=>scene?.resize(),selection(){scene?.selection()},get expanded(){return expanded},at};
})();
function paintSky(){orbital.mount()}
// A stationary high-definition sky behind one composited pass for flying
// debris, moving starlight, field stars and the local solar wind.
function makeSpace(ctx){
 let seed=3559;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const stars=Array.from({length:196},()=>[rand(),rand(),rand()*.73+.4,rand()*6]);
 const dust=Array.from({length:630},()=>[rand()*Math.PI*2,(rand()+rand()-1)*.045,rand()*.91+.31,rand()*2]);
 const corona=Array.from({length:86},()=>[rand()*Math.PI*2,rand()*.23+1.03,rand()*1.05+.48,rand()*6,rand()*.5+.45]);
 return (t,W,H,nodes,dpr,camera,geometry,sun)=>{
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
  if(!sceneHidden()){
   // Singular values of the two projected basis vectors give the axes of
   // exactly the same ellipse as the static path, including the focus offset.
   ctx.globalAlpha=1;ctx.lineWidth=camera.sailing?.96:.93;ctx.strokeStyle=camera.sailing?'#a3c9fc54':'#96b3e249';
   for(const {cx,cy,P,Q} of geometry){
    const a=P[0]*P[0]+Q[0]*Q[0],b=P[0]*P[1]+Q[0]*Q[1],d=P[1]*P[1]+Q[1]*Q[1];
    const disc=Math.hypot(a-d,2*b);
    ctx.beginPath();ctx.ellipse(cx,cy,Math.sqrt((a+d+disc)/2),Math.sqrt(Math.max(0,(a+d-disc)/2)),.5*Math.atan2(2*b,a-d),0,Math.PI*2);ctx.stroke();
   }
  }
  ctx.fillStyle='#e8f5ff';
  const px=Math.sin(camera.azimuth),py=camera.tilt;
  for(const [x,y,r,p] of stars){
   ctx.globalAlpha=(.4+.28*Math.sin(t*.77+p));
   ctx.fillRect(W*x+px*r*20,H*y+py*r*16,r,r);
  }
  if(!D.settings.stillSky){
  // A sparse set of diffraction spikes with a parallax response to the camera.
  ctx.save();ctx.lineWidth=.83;ctx.lineCap='round';
  for(let j=0;j<12;j++){
   const [u,v,w,f]=stars[j],pulse=.5+.5*Math.sin(f+t*.95+j*.85),
    x=W*u+Math.sin(camera.azimuth)*20*w,y=H*v+camera.tilt*16*w,
    span=(1.6+pulse*4)*w;
   ctx.strokeStyle=j%4?'#bbdcff':'#ffdead';ctx.globalAlpha=.17+.54*pulse;
   ctx.beginPath();ctx.moveTo(x-span,y);ctx.lineTo(x+span,y);
   ctx.moveTo(x,y-span*.71);ctx.lineTo(x,y+span*.71);ctx.stroke();
   ctx.globalAlpha=.86;ctx.fillRect(x-1,y-1,2,2);
  }
  // Rare, staggered streaks with a tapered tail. The same fragment budget is
  // shared with the asteroid belt. Nothing runs when the map is paused.
  for(let i=0;i<2;i++){
   const period=i?21.9:16.6,phase=(t+(i?12.4:0))%period;
   if(phase>1.72)continue;
   const k=phase/1.72,cycle=Math.floor((t+(i?12.4:0))/period);
   const sx=i?.48:.95,sy=i?.69:.067,dx=(i?-.26:-.38)*W,dy=(i?.21:.23)*H;
   const x=(sx-.03*Math.sin(cycle*2.97))*W+dx*k,y=(sy+.05*Math.sin(cycle*4.93))*H+dy*k;
   const grad=ctx.createLinearGradient(x,y,x-dx*.28,y-dy*.28);
   grad.addColorStop(0,'#f4feff');grad.addColorStop(.22,'#85cfff94');grad.addColorStop(1,'#9bb7ff00');
   ctx.globalAlpha=Math.sin(k*Math.PI)**1.8*.93;ctx.strokeStyle=grad;ctx.lineWidth=1.16;
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-dx*.28,y-dy*.28);ctx.stroke();
   ctx.fillRect(x-1,y-1,2,2);
  }
  ctx.restore();
  }
  const {r,sy,roll}=camera.belt;
  ctx.save();ctx.translate(W/2,H/2);ctx.rotate(roll);ctx.fillStyle='#f3dec2';
  for(const [phase,dist,size,speed] of dust){
   const a=phase+t*(.007+speed*.003)+camera.azimuth,R=r*(1+dist);
   const front=1+.26*Math.sin(a),px=size*front;
   ctx.globalAlpha=(.12+.22*size)*(.86+.14*Math.cos(a*3+t));ctx.fillRect(Math.cos(a)*R,Math.sin(a)*R*sy,px,px);
  }
  ctx.restore();
  for(const n of nodes){
   const {P,Q,cx,cy}=geometry[n.i],a=n.angle;
   ctx.strokeStyle=n.color;ctx.lineCap='round';
   for(let k=0;k<17;k++){
    const marked=n.id&&n.id===S.planet;
    ctx.globalAlpha=(1-k/17)**1.4*(marked?.91:.52);
    ctx.lineWidth=(marked?2.25:1.65)-.95*k/17;
    const a0=a-k*.026,a1=a0-.027;
    ctx.beginPath();ctx.moveTo(cx+P[0]*Math.cos(a0)+Q[0]*Math.sin(a0),cy+P[1]*Math.cos(a0)+Q[1]*Math.sin(a0));
    ctx.lineTo(cx+P[0]*Math.cos(a1)+Q[0]*Math.sin(a1),cy+P[1]*Math.cos(a1)+Q[1]*Math.sin(a1));ctx.stroke();
   }
  }
  // Small satellites on their own inclined orbits, occulted by the giant.
  for(const i of [4,5]){
   const planet=nodes[i],r=planet.r;
   for(let j=0;j<(i===4?3:1);j++){
    const a=t*(.31+j*.062)+j*2.4+.8,d=r*((i===5?2.32:1.27)+.41*j);
    const dx=Math.cos(a)*d,dy=Math.sin(a)*d*(i===5?.42:.25);
    const co=i===5?.946:.992,si=i===5?.325:-.117;
    const rr=(j===0?2.6:1.8)*Math.min(1.2,r/36);
    ctx.fillStyle=i===4?['#e0c3a0','#c6d8ec','#e0ad6d'][j]:'#e6c28e';
    ctx.globalAlpha=.68+.28*Math.sin(a);ctx.beginPath();
    ctx.arc(planet.x+co*dx-si*dy,planet.y+si*dx+co*dy,rr,0,Math.PI*2);ctx.fill();
   }
  }
  ctx.globalAlpha=1;
  if(camera.starActive)return;
  ctx.save();ctx.translate(W/2,H/2);ctx.strokeStyle='#ffbd69';
  const R=sun*camera.zoom;
  for(const [a,r,w,off,v] of corona){
   const angle=a+t*.028+Math.sin(t*v+off)*.018,dist=R*(r+Math.sin(off+t*v)*.055);
   ctx.globalAlpha=.24+.13*Math.sin(t*1.7+off);ctx.lineWidth=w;
   ctx.beginPath();ctx.moveTo(Math.cos(angle)*R*.974,Math.sin(angle)*R*.974);
   ctx.quadraticCurveTo(dist*Math.cos(angle+.086),dist*Math.sin(angle+.086),Math.cos(angle+.14)*R*.989,Math.sin(angle+.14)*R*.989);ctx.stroke();
  }
  ctx.restore();ctx.globalAlpha=1;
 };
}
