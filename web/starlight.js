'use strict';
// Limit the cost of a moving sky to one small transparent layer above the
// still scenery. On a 2× display the artwork remains native-resolution.
// Only sparse stars and glints need an animated buffer, never the landscape.
const Starlight=(()=>{
 const tau=Math.PI*2;
 let active=null;
 let seed=7417;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const stars=Array.from({length:136},(_,i)=>({
  x:random(),y:.055+random()*.595,
  r:i%13===0?1.03:.38+.54*random(),intensity:.36+.61*random(),
  phase:tau*random(),speed:.48+random()*1.09,
  color:i%8===3?'#ffdfb2':i%3===1?'#94bdff':'#ddf7ff'
 }));
 const flare={dawn:[.707,.446,.67,.49],frost:[.584,.571,.70,.52],spiral:[.634,.54,.68,.48]};
 function beam(c,x,y,size,alpha){
  const g=c.createRadialGradient(x,y,0,x,y,size);
  g.addColorStop(0,'#ffe8adb0');g.addColorStop(.32,'#fbb27a3a');g.addColorStop(1,'#ffae6c00');
  c.globalAlpha=alpha;c.fillStyle=g;c.fillRect(x-size,y-size,size*2,size*2);
  const band=c.createLinearGradient(x-size*2,0,x+size*2,0);
  band.addColorStop(0,'#ffe2ad00');band.addColorStop(.5,'#fff4dc');band.addColorStop(1,'#ffe2ad00');
  c.fillStyle=band;c.fillRect(x-size*2,y-.43,size*4,.86);
 }
 function shoot(c,x,y,dx,dy,level){
  c.globalAlpha=Math.min(1,level);
  const g=c.createLinearGradient(x,y,x-dx,y-dy);
  g.addColorStop(0,'#f4fdff');g.addColorStop(.36,'#aad8ff86');g.addColorStop(1,'#8bc8ff00');
  c.strokeStyle=g;c.lineWidth=1.08;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(x-dx,y-dy);c.stroke();
  c.fillStyle='#e2f1ff';c.beginPath();c.arc(x,y,1.15,0,tau);c.fill();
 }
 function frame(a){
  a.next=0;
  if(active!==a||a.halted||sceneHidden()||!a.el.isConnected)return;
  const t=performance.now()/1000-a.offset,c=a.ctx,W=a.w,H=a.h;
  const world=document.body.dataset.world,photo=a.photo,zone=photo?world:S.page;
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,a.el.width,a.el.height);
  c.translate(-a.x,-a.y);
  for(const star of stars){
   const {x:u,y:v,r,phase,speed,color}=star;
   const limit=zone==='dawn'?.97-.68*u:zone==='frost'?.635-u*.23:zone==='plan'?.65:zone==='spiral'||zone==='notes'?.90-.62*u:.65;
   if(v>limit)continue;
   const x=(u+.00097*Math.sin(t*.1+phase))*W,y=v*H;
   if(x<a.x-5||x>a.x+a.el.width+5||y<a.y-5||y>a.y+a.el.height+5)continue;
   const pulse=.57+.43*Math.sin(t*speed+phase);
   c.globalAlpha=(.16+.84*pulse)*star.intensity;
   c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
   if(r>1){
    const h=1.8+2.7*pulse;c.globalAlpha*=.66;
    c.fillRect(x-h,y-.35,h*2,.7);c.fillRect(x-.35,y-h*.78,.7,h*1.56);
   }
  }
  let fast=false;
  for(let i=0;i<2;i++){
   const time=(t+(i?11.9:0))%(i?23.5:16.4);
   if(time>1.42)continue;
   fast=true;
   const k=time/1.42,dx=(i?-.26:.28)*W,dy=.265*H;
   const alpha=.88*Math.pow(Math.sin(Math.PI*k),1.3);
   shoot(c,(i?.81:.28)*W+dx*k,(i?.055:.10)*H+dy*k,dx*.29,dy*.29,alpha);
  }
  const f=flare[zone];
  if(f&&photo?.naturalWidth){
   const scale=Math.max(W/photo.naturalWidth,H/photo.naturalHeight),w=photo.naturalWidth*scale,h=photo.naturalHeight*scale;
   const x=w*f[0]+(W-w)*f[2],y=h*f[1]+(H-h)*f[3];
   beam(c,x,y,Math.min(72,W*.047)*(.93+.12*Math.cos(t*.67)),.34+.21*Math.sin(t*.82));
  }
  // A reflected point follows a separate, much slower trajectory.
  if(photo){
   const p=(t%28)/28;
   if(p<.83)shoot(c,(.28+.52*p)*W,(.43-.33*p)*H,W*.013,-H*.008,.62*Math.sin(p/.83*Math.PI));
  }
  c.globalAlpha=1;
  a.next=setTimeout(()=>frame(a),fast?34:144);
 }
 function sync(){
  const a=active;
  if(!a)return;
  const el=a.el,w=a.plate.clientWidth,h=a.plate.clientHeight;
  const stop=!w||!h||!a.plate.isConnected||!Motion.allowed()||document.body.classList.contains('quietSky')||
      (S.page==='focus'&&((D.timer&&!D.timer.until)||a.plate.closest('.focusPlanetActive')));
  if(stop){
   clearTimeout(a.next);a.next=0;
   if(!a.halted)a.paused=performance.now()/1000;
   a.halted=true;
   if((sceneHidden()||!w||!h)&&el.width!==1){el.width=el.height=1}
   return;
  }
  if(a.halted){a.offset+=performance.now()/1000-a.paused;a.halted=false}
  // Isolate the moving part above the backdrop. A painting below a translucent
  // inspector caused WebKit to allocate backing stores for every calendar cell.
  const top=h>.38*innerHeight?Math.min(68,h*.17):Math.min(65,h*.31),left=w*.24;
  const width=w*.64,height=Math.max(45,h*(a.photo ? .78 : .83)-top);
  const scale=Math.min(1.18,1024/width,Math.sqrt(267000/(width*height)));
  const tw=Math.round(width*scale),th=Math.round(height*scale);
  if(!a.ctx||el.width!==tw||el.height!==th){
   const bounds=a.plate.getBoundingClientRect();
   el.style.cssText='width:'+width+'px;height:'+height+'px;left:'+(bounds.left+scrollX+left)+'px;top:'+(bounds.top+scrollY+top)+'px';
   a.w=w*scale;a.h=h*scale;a.x=left*scale;a.y=top*scale;el.width=tw;el.height=th;
   a.ctx=el.getContext('2d',{alpha:true});
  }
  if(!a.next&&a.ctx)frame(a);
 }
 function stop(){
  if(!active)return;
  clearTimeout(active.next);active.observe.disconnect();active.el.width=active.el.height=1;active.el.remove();active=null;
 }
 function mount(){
  stop();
  const el=$('.nightPass');
  if(!el)return;
  const plate=el.parentElement,photo=plate.querySelector('img');
  if(photo?.dataset.fallback){el.remove();return}
  const observe=new ResizeObserver(sync);
  document.body.append(el);
  active={el,plate,observe,photo,next:0,offset:performance.now()/1000+.18};
  observe.observe(plate);sync();
 }
 return {mount,stop,sync};
})();
