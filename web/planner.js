'use strict';
// Uses the civil date at local noon, including on a change of UTC offset.
// The phase is an approximation, not an observing ephemeris. Principal phase
// dates were checked against https://eclipse.gsfc.nasa.gov/phase/phases2001.html
window.Planner=(()=>{
 const rad=Math.PI/180;
 const sin=x=>Math.sin(x*rad);
 const names=['Trăng mới','Trăng lưỡi liềm đầu tháng','Thượng huyền','Trăng khuyết đầu tháng','Trăng tròn','Trăng khuyết cuối tháng','Hạ huyền','Trăng lưỡi liềm cuối tháng'];
 let mode='month',lastAngle,texture=null,drag=null,calendarTab='';
 const labels=['T2','T3','T4','T5','T6','T7','CN'];
 const fmt=d=>d.slice(8)+'/'+d.slice(5,7);
 const count=list=>list.filter(t=>!t.done).length;
 function phase(value){
  const d=+value/86400000-10957.5;
  const D=297.8501921+12.19074912*d,S=357.5291092+.98560028*d,L=134.9633964+13.06499295*d;
  const angle=D+6.289*sin(L)-2.1*sin(S)+1.274*sin(2*D-L)+.658*sin(2*D)+.214*sin(2*L)+.11*sin(D);
  const deg=((angle%360)+360)%360;
  return {deg,percent:Math.round(50*(1-Math.cos(deg*rad))),label:names[Math.round(deg/45)%8]};
 }
 const side=284;
 async function albedo(){
  if(texture)return texture;
  const image=new Image();image.src='assets/lumen/moon.webp';image.decoding='async';await image.decode();
  const tile=document.createElement('canvas');tile.width=image.naturalWidth;tile.height=image.naturalHeight;
  const g=tile.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0);
  const data=g.getImageData(0,0,tile.width,tile.height).data;
  const normals=new Float32Array(side*side*4);
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
   const x=(i+.5)*2/side-1,y=(j+.5)*2/side-1,q=1-x*x-y*y;
   if(q<0)continue;
   const z=Math.sqrt(q),alpha=Math.atan2(x,z),beta=Math.asin(y),
    u=Math.floor((.5+alpha/(Math.PI*2))*tile.width),v=Math.floor((.5+beta/Math.PI)*tile.height),
    value=data[(v*tile.width+u)*4];
   const offset=(j*side+i)*4;
   normals[offset]=x;normals[offset+1]=y;normals[offset+2]=z;
   normals[offset+3]=Math.max(.09,(value*.0083-.26));
  }
  tile.width=tile.height=1;image.removeAttribute('src');texture=normals;
  return normals;
 }
 function moon(){
  const face=$('.moonFace');
  if(!face)return;
  const {deg}=phase(dateOf(S.date)),earlier=lastAngle??deg,from=deg-(((deg-earlier+540)%360)-180);
  lastAngle=deg;
  const ctx=face.getContext('2d'),frame=ctx.createImageData(side,side),rgb=frame.data;
  let job;
  function draw(a,n){
   const sx=Math.sin(a*rad)*.977,sy=-.214*Math.abs(Math.sin(a*rad)),sz=-Math.cos(a*rad);
   for(let k=0;k<n.length;k+=4){
    const v=n[k+3];if(!v)continue;
    const z=n[k+2],inc=n[k]*sx+n[k+1]*sy+z*sz;
    const lit=Math.sqrt(Math.max(0,inc)),shadow=Math.min(1,Math.max(0,.5+inc*16)),rim=(1-z)**4;
    const glow=lit*(.81+.29*z)+.19*shadow;
    const f=5+v*(23+176*glow)+rim*13;
    rgb[k]=f*.98;rgb[k+1]=f*1.022+3;rgb[k+2]=f*1.082+10;
    rgb[k+3]=Math.min(255,Math.max(0,255*z*z*side*.29));
   }
   ctx.putImageData(frame,0,0);
  }
  albedo().then(n=>{
   if(!face.isConnected)return;
   const start=performance.now();
   const paint=t=>{
    if(!face.isConnected)return;
    const s=Motion.allowed()&&Math.abs(deg-from)>.1?Math.min(1,(t-start)/450):1;
    draw(from+(deg-from)*s*s*(3-2*s),n);
    if(s<1)job=requestAnimationFrame(paint);
   };
   paint(start);face.classList.add('resolved');
  }).catch(()=>{if(job)cancelAnimationFrame(job)});
 }
 function heading(){
  const d=dateOf(S.date),luna=phase(d);
  const info=luna.label+' · khoảng '+luna.percent+'% được chiếu sáng';
  return `<div class="pageArt polarArt" aria-hidden="true">${Motion.sky(false)}</div>
  <div class="pageTitle chapterName"><div class="chapterTitle"><h1>Lịch làm việc</h1>
   <p class="lunaLabel">${icon('moon',14)}<span>${luna.label}</span><i></i><span>${luna.percent}%</span></p></div>
   <div class="skyMoon" title="${info}"><canvas class="moonFace" width="${side}" height="${side}" aria-label="${info}" role="img"></canvas></div>
   <div class="row">${btn('day','Đến hôm nay','Hôm nay','soft',dayKey())}${btn('new','Thêm việc',icon('plus')+'Thêm việc','primary')}</div>
  </div>`;
 }
 function weekStart(day=S.date){return addDay(day,-((dateOf(day).getDay()+6)%7))}
 function dayButton(k,subset,weekly=false){
  const list=subset.get(k)||[],open=list.filter(t=>!t.done),other=!weekly&&k.slice(0,7)!==S.date.slice(0,7);
  const markers=open.slice(0,3).map(t=>`<i style="--dot:${project(t.project)?.color||'#94c9ff'}"></i>`).join('');
  const selected=S.date===k,today=dayKey()===k;
  const caption=dayName(dateOf(k))+' · '+open.length+' việc còn lại';
  const badge=markers||(list.length?icon('check',12):'');
  const contents=weekly?`<span class="weekNumber">${Number(k.slice(8))}</span><span class="weekText"><b>${dayName(dateOf(k)).split(',')[0]}</b><small>${open.length?esc(open[0].title):list.length?'Đã xong':'Trống'}</small></span><span class="weekTail">${open.length?open.length:''}<span>${badge}</span></span>`:Number(k.slice(8))+'<span>'+badge+'</span>';
  return btn('day',caption,contents,(weekly?'weekRow':'day')+(selected?' chosen':'')+(other?' muted':'')+(today?' now':''),k,'aria-pressed="'+selected+'"'+(today?' aria-current="date"':''));
 }
 function panelMonth(all){
  const d=dateOf(S.date);d.setDate(1);
  const weekly=mode==='week',first=weekStart(weekly?S.date:dayKey(d));
  const title=weekly?fmt(first)+' – '+fmt(addDay(first,6)):'Tháng '+(d.getMonth()+1)+', '+d.getFullYear();
  const days=Array.from({length:weekly?7:42},(_,i)=>dayButton(addDay(first,i),all,weekly)).join('');
  return `<section class="surface calendar" aria-label="Chọn ngày"><div class="sectionhead"><div class="rangeTitle">${ib('month',weekly?'Tuần trước':'Tháng trước','chevron-left','-1','',16)}<h2>${title}</h2>${ib('month',weekly?'Tuần sau':'Tháng sau','chevron-right','1','',16)}</div>
   <div class="rangeOptions">${pill('Tháng',!weekly,'calendarMode','month')}${pill('Tuần',weekly,'calendarMode','week')}</div></div>
   <div class="${weekly?'weekList':'days'}">${weekly?'':labels.map(k=>'<small>'+k+'</small>').join('')}${days}</div></section>`;
 }
 function lightbar(list){
  // Each hour is a button. Timed deadlines are points, not fabricated ranges.
  const byHour=Array.from({length:24},()=>[]);
  for(const t of list)if(t.time)byHour[+t.time.slice(0,2)].push(t);
  const buttons=byHour.map((group,i)=>{
   const hh=pad(i)+':00',open=group.filter(t=>!t.done),current=open[0]||group[0],
     label=group.length?group.map(t=>t.time+' · '+t.title).join('\n'):'Thêm việc lúc '+hh;
   const color=current?(open.length?(project(current.project)?.color||'#95d8ff'):'#77869e'):'transparent';
   const point=current?'<i style="--task-tint:'+color+';--at:'+((+current.time.slice(3))*100/60)+'%"></i>':'';
   return btn('hourSlot',label,'<b></b>'+point+(i%6===0?'<small>'+pad(i)+'</small>':''),'hourUnit'+(current?' marked':''),String(i));
  }).join('');
  return '<div class="timeRibbon" role="group" aria-label="Các mốc trong ngày">'+buttons+'<small class="nightEnd">24</small>'+(S.date===dayKey()?'<span class="rightNow" aria-hidden="true"></span>':'')+'</div>';
 }
 function updateNow(){
  const line=$('.rightNow');if(!line)return;
  const now=new Date(),left=((now.getHours()*60+now.getMinutes())/14.4).toFixed(3)+'%';
  if(line.style.left!==left)line.style.left=left;
 }
 function calendar(){
  const all=new Map(),free=[];
  for(const t of live(D.tasks).sort(sorter)){
   if(!t.date){if(!t.done)free.push(t);continue}
   if(!all.has(t.date))all.set(t.date,[]);
   all.get(t.date).push(t);
  }
  const list=all.get(S.date)||[],open=count(list),mins=list.reduce((sum,t)=>sum+(t.done?0:t.minutes),0);
  return `<div class="width sub chapter planner">${heading()}<div class="split"><div>${panelMonth(all)}
   <section class="surface inbox"><div class="sectionhead"><h2>Chưa lên lịch <span class="count">${free.length}</span></h2></div>
   ${free.slice(0,5).map(t=>btn('place','Xếp vào '+shortDate(S.date),icon('grip-vertical',15)+'<span>'+esc(t.title)+'</span>'+icon('calendar-plus',16),'recentRow',t.id,'draggable="true" data-shift="'+esc(t.id)+'"')).join('')||'<p class="hint">Mọi việc đều đã có lịch.</p>'}${free.length>5?btn('unscheduled','Tất cả việc chưa lên lịch','Xem tất cả '+free.length+' việc'+icon('chevron-right',14),'inlineadd'):''}</section></div>
   <section class="surface agenda"><div class="sectionhead"><h2>${dayName(dateOf(S.date))}</h2><div class="row">${ib('nudge','Ngày trước','chevron-left','-1','',16)}${ib('nudge','Ngày sau','chevron-right','1','',16)}${ib('new','Thêm việc ngày này','plus','','smallAdd')}</div></div>
   <p class="hint">${open} việc còn lại${mins?' · '+duration(mins)+' dự kiến':''}</p>
   ${lightbar(list)}
   <div class="dayItems">${list.map(t=>taskRow(t,true)).join('')||empty('calendar-days','Ngày này còn trống','',btn('new','Thêm việc',icon('plus',16)+'Thêm việc','soft'))}</div>
   </section></div></div>`;
 }
 function slot(raw){
  const hour=Number(raw),key=pad(hour),items=live(D.tasks).filter(t=>t.date===S.date&&t.time.slice(0,2)===key).sort(sorter);
  if(items.length===1)return taskForm(items[0]);
  if(!items.length)return makeAt(raw);
  modal(key+' giờ · '+fmt(S.date),items.map(t=>choice('edit','clock-3',t.time+' · '+t.title,t.id)).join('')+choice('createAt','plus','Thêm việc',raw),'compact');
 }
 function makeAt(raw){
  if(!/^\d{1,2}$/.test(raw)||Number(raw)>23)return;
  taskForm(null,null,null,{at:pad(Number(raw))+':00'});
 }
 function choose(date,which='day'){
  if(!/^\d{4}-\d\d-\d\d$/.test(date)||date===S.date&&which==='day')return;
  const from=S.date;S.date=date;render();
  if(!Motion.allowed())return;
  const viewport=which==='mode'?$('.calendar .days,.calendar .weekList'):$('.dayItems');
  viewport?.animate([{opacity:.45,transform:'translateX('+(from>date?-9:9)+'px)'},{opacity:1,transform:'none'}],{duration:285,easing:'cubic-bezier(.22,.7,.2,1)'});
 }
 function move(amount){
  if(mode==='week')return choose(addDay(S.date,7*Number(amount)));
  const d=dateOf(S.date),n=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+Number(amount));
  const last=new Date(+d);last.setMonth(last.getMonth()+1,0);d.setDate(Math.min(n,last.getDate()));
  choose(dayKey(d));
 }
 function mount(){
  moon();updateNow();
  const planner=$('.planner');
  if(!planner)return;
  const target=e=>e.target.closest('.calendar [data-a=day]');
  const clear=()=>{calendarTab='';$('.dropTarget',planner)?.classList.remove('dropTarget')};
  planner.addEventListener('dragstart',e=>{
   const el=e.target.closest('[data-shift]');
   if(!el||!e.dataTransfer)return;
   const item=task(el.dataset.shift);
   if(!item||item.done||item.deleted)return e.preventDefault();
   drag=item;e.dataTransfer.effectAllowed='move';
   e.dataTransfer.setData('application/x-orbit-task',item.id);
   el.classList.add('shifting');
  });
  planner.addEventListener('dragover',e=>{
   const el=target(e);
   if(!drag||!el){clear();return}
   e.preventDefault();e.dataTransfer.dropEffect='move';
   if(el.dataset.id!==calendarTab){clear();calendarTab=el.dataset.id;el.classList.add('dropTarget')}
  });
  planner.addEventListener('dragleave',e=>{if(!planner.contains(e.relatedTarget))clear()});
  planner.addEventListener('dragend',()=>{clear();drag=null;$('.shifting',planner)?.classList.remove('shifting')});
  planner.addEventListener('drop',e=>{
   const el=target(e),item=drag;clear();drag=null;
   $('.shifting',planner)?.classList.remove('shifting');
   if(!item||!el||item!==task(item.id)||item.done||item.deleted||panel.open)return;
   e.preventDefault();
   if(e.dataTransfer?.getData('application/x-orbit-task')!==item.id||item.date===el.dataset.id)return;
   assign(item,el.dataset.id,item.time).catch(handle);
  });
  planner.addEventListener('keydown',e=>{
   const el=target(e);
   if(!el||e.altKey||e.metaKey||e.ctrlKey)return;
   const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:mode==='week'?-1:-7,ArrowDown:mode==='week'?1:7}[e.key];
   if(!delta)return;
   e.preventDefault();choose(addDay(el.dataset.id,delta));$('.calendar .chosen')?.focus({preventScroll:true});
  });
 }
 return {calendar,mount,phase,updateNow,actions:{hourSlot:slot,createAt:makeAt,month:move,day:id=>choose(id),
  calendarMode:v=>{if(mode===v)return;mode=v==='week'?'week':'month';choose(S.date,'mode')},
  nudge:n=>choose(addDay(S.date,Number(n)))}};
})();
