'use strict';
// The inspection camera borrows the selected sphere and its WebGL resources.
// No extra GPU context, downloaded imagery or duplicate project data.
const observatory=(()=>{
 let release=null;
 function close(){const cleanup=release;release=null;cleanup?.()}
 function open(id,prefer=null){
  const node=orbital.lookup(id),p=project(id);
  if(!node||!p)return;
  if(!node.painter){
   if(S.page==='system'&&S.planet===id&&!panel.open){
    let tries=0;const wait=()=>{if(S.page!=='system'||S.planet!==id||panel.open)return;
     if(orbital.lookup(id)?.painter)open(id,prefer);else if(++tries<65)setTimeout(wait,60);else toast('Không tải được hành tinh. Hãy mở lại Dự án.')};
    setTimeout(wait,60);
   }return;
  }
  close();
  const parent=node.surface,canvas=$('canvas',parent);
  const entry=parent.getBoundingClientRect();
  
  const slice=$$('.systemPlot .planet:not(.unassigned)').map(btn=>btn.dataset.id),index=slice.indexOf(id);
  const ring=node.painter.ring,fract=ring?.435:.603;
  const title=esc(p.name);
  modal('Quỹ đạo dự án',`
  <div class="exhibit" tabindex="0" role="group" aria-label="Mô hình 3D của ${title}. Kéo để xoay, cuộn để thu phóng hoặc dùng các phím mũi tên, cộng và trừ.">
   <div class="viewerSky"></div>
   <div class="planetArea"><div class="bodyFrame"><div class="globeStage" style="--span:${ring?'212%':'117%'};--poster:url(assets/lumen/disk${node.i}.webp)"><div class="surfaceTargets"></div></div></div></div>
   <div class="objectInfo"><div class="littleOrbit"><i style="--dot:${p.color}"></i>${esc(Solar.names[node.i])}</div><h2>${title}</h2><div class="projectSub"><span class="rescueStatus"></span>${btn('projectFiles','Tài liệu của dự án',icon('folder-open',15)+'Tài liệu','projectFiles',id)}</div></div>
   <div class="rescueFeedback" hidden role="status"></div>
   <aside class="rescuePanel" aria-labelledby="planetTasks"></aside>
   ${btn('rescueVisibility','Chỉ xem hành tinh',icon('orbit',16)+'<span>Chỉ xem hành tinh</span>','rescueVisibility','','aria-pressed="false"')}
   <div class="lensButtons">
    ${slice.length>1?ib('previousBody','Hành tinh trước','chevron-left'):''}
    ${ib('inspectPause','Dừng tự xoay','pause')}
    ${ib('inspectMinus','Thu nhỏ','minus')}
    ${ib('inspectPlus','Phóng to','plus')}
    ${ib('inspectReset','Đặt lại góc nhìn','rotate-ccw')}
    ${slice.length>1?ib('nextBody','Hành tinh tiếp theo','chevron-right'):''}
   </div>
  </div>`,'planetDialog');
  const display=$('.exhibit',panel),globe=$('.globeStage',panel);
  const ctrl=new AbortController(),signal=ctrl.signal;
  const on=(el,type,fn,opts={})=>el.addEventListener(type,fn,{...opts,signal});
  const pause=$('[data-a=inspectPause]',panel),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0,last=0,drag=null,zoom=1,want=1,turn=0,elevation=0,yaw=0,tilt=0;
  let rescue=null,flight=null;
  let spin=orbital.time,moving=orbital.playing,exiting=false,diameter=0;
  const limit=(v,min,max)=>Math.min(max,Math.max(min,v));
  const lighting=[.76,-.24,.60];lighting[0]*=index%2?1:-1;
  // A planet starts life as a small disk. Let the map retire its
  // backing stores before upgrading the same canvas to the 4K close-up.
  let approaching=Motion.allowed()&&entry.width>0,upgradeTimer=0;
  const fit=()=>{
   const area=$('.planetArea',display),natural=display.classList.contains('naturalView');
   diameter=Math.floor(natural?Math.min(innerHeight*fract,innerWidth*(ring?.40:.58)):
    Math.min(area.clientHeight*(ring?.79:.95),area.clientWidth*(ring?.486:.81)));
   globe.style.width=diameter+'px';globe.style.height=diameter+'px';
   // Retina already covers the display scale. Extra oversampling here also
   // multiplies the three backing surfaces of the planet inspector.
   node.painter.resize(approaching?diameter*.68:diameter,!approaching);
  };
  const redraw=()=>{
   globe.style.transform='scale('+zoom.toFixed(4)+')';
   // The view vector changes as the camera moves, independently of axial spin.
   const angle=yaw*.86,Lx=lighting[0]*Math.cos(angle)-lighting[2]*Math.sin(angle),
         Lz=lighting[0]*Math.sin(angle)+lighting[2]*Math.cos(angle),
         Ly=lighting[1]*Math.cos(tilt)+Lz*Math.sin(tilt);
   const light=[Lx,Ly,Lz*Math.cos(tilt)-lighting[1]*Math.sin(tilt)];
   node.painter.draw(spin,light,tilt*.17,tilt,turn-yaw/(Math.PI*2),rescue?.scan??1);
   rescue?.drawPose(node.painter.pose(spin,tilt*.17,tilt,turn-yaw/(Math.PI*2)));
   globe.style.setProperty('--zoom',String(zoom));
  };
  function play(now){
   frame=0;if(exiting||sceneHidden())return;
   const dt=Math.min(.06,Math.max(0,(now-(last||now))/1000));last=now;
   if(flight){
    const f=limit((now-flight.start)/flight.ms,0,1),m=f*f*(3-2*f);
    turn=flight.a+(flight.b-flight.a)*m;tilt=flight.c+(flight.d-flight.c)*m;
    if(flight.magnify!==null)want=flight.origin+(flight.magnify-flight.origin)*m+.069*Math.sin(m*Math.PI);
    if(f>=1)flight=null;
   }else if(!drag&&moving&&!rescue?.held)spin+=dt*(rescue?.natural?.55:.17);
   if(!drag&&Math.abs(elevation)>.00005){tilt=limit(tilt+elevation*dt,-1.13,1.11);elevation*=Math.exp(-dt*5)}
   if(!drag&&Math.abs(turnVelocity)>.0001){turn+=turnVelocity*dt;turnVelocity*=Math.exp(-dt*4.2)}
   zoom=reduce.matches?want:zoom+(want-zoom)*(1-Math.exp(-dt*13));
   if(Math.abs(zoom-want)<.0008)zoom=want;
   redraw();
   if(flight||rescue?.scan<1||(moving&&!drag&&!rescue?.held)||Math.abs(turnVelocity)>.0001||Math.abs(elevation)>.00005||zoom!==want)schedule();
  }
  function schedule(){if(!frame&&!exiting&&!sceneHidden())frame=requestAnimationFrame(play)}
  function toggle(v){
   moving=v;if(v)rescue?.release();
   pause.title=moving?'Dừng tự xoay':'Tiếp tục tự xoay';
   pause.setAttribute('aria-label',pause.title);
   pause.innerHTML=icon(moving?'pause':'play',16);
   last=0;schedule();
  }
  function magnify(scale){if(flight)flight.magnify=null;want=limit(want*scale,.50,2.6);schedule()}
  function reset(){flight=null;zoom=want=1;turn=tilt=yaw=elevation=turnVelocity=0;spin=orbital.time;rescue?.release();schedule()}
  function pointAt(cell,initial,count){
   const pose=node.painter.pose(spin);
   const target=initial&&count>1?.547:cell.lon;
   const x=target-pose.phase+yaw/(Math.PI*2),desired=x+Math.round(turn-x);
   const aim=limit((initial&&count>1?0:cell.lat)-pose.pitch,-1.13,1.11);
   elevation=turnVelocity=0;
   const magnify=initial?1:innerHeight<651?1.095:1.16;
   if(reduce.matches||D.settings.stillSky||initial){turn=desired;tilt=aim;flight=null;want=zoom=magnify}
   else flight={a:turn,b:desired,c:tilt,d:aim,start:performance.now(),ms:770,origin:zoom,magnify};
   schedule();
  }
  function step(delta){
   const next=slice[(index+delta+slice.length)%slice.length];
   closePanel(false);selectPlanet(next);open(next);
  }
  let turnVelocity=0;
  const ops={previousBody:()=>step(-1),nextBody:()=>step(1),inspectPause:()=>toggle(!moving),inspectReset:reset,inspectMinus:()=>magnify(.80),inspectPlus:()=>magnify(1.25)};
  on(display,'click',e=>{const act=e.target.closest('button')?.dataset.a;if(Object.hasOwn(ops,act)){e.stopPropagation();ops[act]()}});
  on(display,'pointerdown',e=>{
   if(e.button!==0||e.target.closest('button,.rescuePanel,.objectInfo'))return;
   flight=null;
   display.setPointerCapture(e.pointerId);display.classList.add('turning');
   turnVelocity=elevation=0;drag={id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp};
  });
  on(display,'pointermove',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const dx=(e.clientX-drag.x)/(diameter*zoom),dy=(e.clientY-drag.y)/(diameter*zoom);
   const dt=limit((e.timeStamp-drag.at)*.001,.009,.08);
   const delta=-dx*.54;
   turn+=delta;tilt=limit(tilt+dy*1.7,-1.13,1.11);
   yaw=limit(yaw+dx*.86,-1.15,1.15);
   if(!reduce.matches){turnVelocity=limit(delta/dt,-.72,.72);elevation=limit(dy*1.7/dt,-1,1)}
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp};schedule();
  });
  function drop(e){
   if(!drag||drag.id!==e.pointerId)return;
   if(e.timeStamp-drag.at>90)turnVelocity=elevation=0;
   drag=null;display.classList.remove('turning');last=0;schedule();
  }
  on(display,'pointerup',drop);on(display,'lostpointercapture',drop);on(display,'pointercancel',drop);
  on(display,'wheel',e=>{if(e.metaKey||e.ctrlKey||e.target.closest('.rescuePanel'))return;e.preventDefault();magnify(Math.exp(-e.deltaY*(e.deltaMode===1?.07:.0023)))},{passive:false});
  on(display,'dblclick',e=>{if(!e.target.closest('button,.rescuePanel'))reset()});
  on(display,'keydown',e=>{
   if(e.metaKey||e.altKey||e.ctrlKey||e.target.closest('button,.rescuePanel,input,textarea'))return;
   const op={ArrowRight:()=>turn-=.045,ArrowLeft:()=>turn+=.045,ArrowUp:()=>tilt=limit(tilt-.10,-1.13,1.11),ArrowDown:()=>tilt=limit(tilt+.10,-1.13,1.11),'+':ops.inspectPlus,'=':ops.inspectPlus,'-':ops.inspectMinus,' ':ops.inspectPause,'0':reset}[e.key];
   if(typeof op==='function'){e.preventDefault();op();schedule()}
  });
  on(reduce,'change',()=>{if(reduce.matches){turnVelocity=elevation=0;toggle(false)}});
  on(globe,'rendererchanged',()=>{fit();redraw()});
  on(window,'resize',()=>{fit();schedule()});
  const visibility=()=>{last=0;if(!sceneHidden()){fit();redraw();schedule()}};
  on(document,'visibilitychange',visibility);
  on(document,'orbit-visibility',visibility);
  release=()=>{
   exiting=true;clearTimeout(upgradeTimer);ctrl.abort();rescue?.cleanup();if(frame)cancelAnimationFrame(frame);
   if(parent.isConnected){node.painter.park();parent.append($('canvas',globe)||canvas);orbital.refresh()}
  };
  globe.prepend(canvas);fit();toggle(moving);
  rescue=PlanetTasks.mount({id,display,globe,signal,pointAt,resize:fit,schedule,prefer});
  redraw();
  display.focus({preventScroll:true});
  if(approaching){
   upgradeTimer=setTimeout(()=>{
    approaching=false;
    if(!exiting&&!sceneHidden()){fit();redraw();schedule()}
   },570);
   const end=globe.getBoundingClientRect(),dx=entry.left+entry.width*.5-end.left-end.width*.5,dy=entry.top+entry.height*.5-end.top-end.height*.5;
   $('.bodyFrame',display).animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+entry.width/end.width+')'},{transform:'translate(0px,0px) scale(1)'}],{duration:570,easing:'cubic-bezier(.21,.82,.21,1)'});
  }
 }
 return {open,close};
})();
