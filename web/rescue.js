'use strict';
// Each open task is mapped to a stable point on its project's planet.
const PlanetTasks=(()=>{
 const hour=3600000,day=24*hour;
 const history=new Map();
 window.addEventListener('orbit-restored',()=>history.clear());
 function risk(t,now){
  if(!t||t.done||t.deleted)return {level:0};
  const age=Number.isFinite(t.created)?now-t.created:0;
  // A date without a time remains valid throughout that local calendar day.
  const left=t.date?Date.parse(t.date+'T'+(t.time||'23:59:59.999'))-now:Infinity;
  // The date is authoritative. A note created months early is not a crisis.
  // Gently resurface a long-waiting unscheduled item without a red deadline.
  const ageLevel=!t.date&&age>=7*day?1:0;
  const dueLevel=left<=hour?3:left<=6*hour?2:left<=day?1:0;
  const level=Math.max(ageLevel,dueLevel);
  const why=!level?'':dueLevel<ageLevel?'Đã chờ '+Math.floor(age/day)+' ngày':
    left<0?'Quá hạn':left===0?'Đến hạn':left<=hour?'Còn '+Math.ceil(left/60000)+' phút':'Còn '+Math.ceil(left/hour)+' giờ';
  return {level,why};
 }
 window.orbitUrgency=(task,nowMs=Date.now())=>risk(task,nowMs).level;
 const tau=2*Math.PI,cap=(x,a,b)=>Math.min(b,Math.max(a,x));
 const signalNames=['Đã lên kế hoạch','Cần chú ý','Sắp đến hạn','Ưu tiên xử lý'];
 const strength='<span class="signalStrength" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
 const starts=[[-.32,-.25],[.49,-.33],[.18,.45],[-.65,.34],[.84,.24],[-.97,-.45],[.16,-.88],[-.31,.95],[1.10,-.33]];
 function cells(items){
  const zones=new Map();
  // A generous front hemisphere for small projects. Larger collections wrap
  // onto the far side. A row can always orient the camera to the exact point.
  // Slot order includes finished and trashed tasks. Sorting the queue, completing
  // a task or appending a new one must not remap the survivors after a restart.
  items.sort((a,b)=>a.created-b.created||(a.id<b.id?-1:a.id>b.id?1:0)).forEach((t,i)=>{
   if(t.done||t.deleted)return;
   let lon,lat;
   if(i<starts.length)[lon,lat]=starts[i];
   else{
    // Two low-discrepancy coordinates independent of total task count.
    const j=i-starts.length+1;
    lon=((.5+j*.754877666247)%1-.5)*tau;
    lat=Math.asin(((.5+j*.569840290998)%1-.5)*1.76);
   }
   zones.set(t.id,{t,lat,lon:lon/tau+.547,sinLat:Math.sin(lat),cosLat:Math.cos(lat),front:i<starts.length});
  });
  return zones;
 }
 function mount({id,display,globe,signal,pointAt,resize,schedule,prefer}){
  const shell=$('.rescuePanel',display),spots=$('.surfaceTargets',display),status=$('.rescueStatus',display),feedback=$('.rescueFeedback',display);
  const all=D.tasks.filter(t=>t.project===id),tasks=live(all);
  const queue=tasks.filter(t=>!t.done).sort((a,b)=>Number(!!late(b))-Number(!!late(a))||b.priority-a.priority||sorter(a,b));
  const zones=cells(all);
  const undo=(history.get(id)||[]).filter(r=>r.t.done&&r.t.doneAt===r.stamp&&r.t.updated===r.stamp&&tasks.includes(r.t));
  history.set(id,undo);
  // Keep recently completed tasks in their original numbering when undone.
  for(const rec of undo){
   if(!queue.includes(rec.t))queue.push(rec.t);
  }
  let chosen=zones.has(prefer)?prefer:queue.find(t=>!t.done)?.id||'',busy=false,hidden=false,destroyed=false,hovered=false,noticeTimer=0,manual=false;
  const remaining=()=>queue.filter(t=>!t.done);
  const current=()=>queue.find(t=>t.id===chosen&&!t.done);
  const number=t=>pad(queue.indexOf(t)+1);
  const token=t=>'<span class="zoneToken" aria-hidden="true">'+number(t)+'</span>';
  let visibleOrder=[],removed=null;
  function sortSignals(){
   visibleOrder=[...zones.values()].filter(cell=>cell.el&&!cell.t.done).sort((a,b)=>
    Number(b.t.id===chosen)-Number(a.t.id===chosen)||(b.level||0)-(a.level||0));
  }
  function details(t){
   return [when(t),t.repeat?Recurrence.label(t.repeat):'',t.priority===2?'Ưu tiên cao':'',t.minutes?duration(t.minutes):'',t.steps.length?t.steps.filter(s=>s.done).length+'/'+t.steps.length+' bước':''].filter(Boolean).join('　·　');
  }
  function refreshAlerts(){
   if(destroyed)return;
   const now=Date.now();
   let level=0,resort=false;
   for(const cell of zones.values()){
    const {t,el,row}=cell;if(t.done||!el)continue;
    const signal=risk(t,now),state=signal.level===0&&!t.date?'Chưa lên lịch':signalNames[signal.level];
    const title=[t.title,state,signal.why].filter(Boolean).join(' · ');
    if(cell.level!==signal.level){cell.level=signal.level;resort=true}
    if(t.date){
     const meta=$('.targetData .taskMeta',row),text=details(t);
     if(meta&&meta.textContent!==text)meta.textContent=text;
    }
    for(const target of [el,row]){
     if(target.dataset.urgency!==String(signal.level))target.dataset.urgency=signal.level;
     if(target.title!==title){target.title=title;target.setAttribute('aria-label',title)}
    }
    const iconLabel=$('.signalName',el),readout=$('.signalName',row);
    const text=signal.why?state+' · '+signal.why:state;
    const flight=Mission.active()&&D.timer.taskId===t.id;
    el.toggleAttribute('data-tracked',flight);row.toggleAttribute('data-tracked',flight);
    const tag=flight?'Đang thực hiện':signal.why||state;
    if(iconLabel.textContent!==tag)iconLabel.textContent=tag;
    if(readout.textContent!==text)readout.textContent=text;
    level=Math.max(level,signal.level);
   }
   if(resort){sortSignals();schedule()}
   if(display.dataset.urgency!==String(level))display.dataset.urgency=level;
  }
  function paintPins(){
   spots.innerHTML=remaining().map(t=>{
    const glyph=`<span class="signalGlyph" aria-hidden="true">
     <span class="signalBloom"></span><span class="signalEcho"></span><span class="signalRing"></span>
     <span class="signalSweep"></span><span class="signalCore"></span>
     <span class="beaconStaff"><i></i><span class="beaconHead">
      <svg viewBox="0 0 36 39" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round">
       <path d="M18 2 32 10v16L18 36 4 26V10Z" fill="#06111cf5"/>
       <path d="m7.5 12 10.5-6 10.5 6M7.5 23l10.5 8 10.5-8" stroke-opacity=".46"/>
       <path d="M18 11 24 22 18 19.8 12 22Z" fill="currentColor"/>
      </svg></span></span>
    </span>`;
    const label=`<span class="signalTag" aria-hidden="true"><b>${number(t)}</b><span class="signalName"></span></span>`;
    return btn('locate',t.title,glyph+label,'hotspot'+(chosen===t.id?' picked':''),t.id,'hidden tabindex="-1" aria-pressed="'+(t.id===chosen)+'"');
   }).join('');
   for(const el of $$('.hotspot',spots))zones.get(el.dataset.id).el=el;
   hovered=false;
  }
  function placeSignal(el,localX,localY,zoom){
   const transform=`translate(${localX.toFixed(2)}px,${localY.toFixed(2)}px) translate(-50%,-50%) scale(${(1/zoom).toFixed(4)})`;
   if(el.style.transform!==transform)el.style.transform=transform;
  }
  function drawPose(pose){
   if(hidden)return;
   const a=Math.cos(pose.angle),b=Math.sin(pose.angle),cp=Math.cos(pose.pitch),sp=Math.sin(pose.pitch);
   const zoom=Number(globe.style.transform.slice(6,-1))||1;
   const radius=Number.parseFloat(globe.style.width)/2;
   function projectCell(cell){
    const lam=(cell.lon-pose.phase)*tau,u=cell.cosLat*Math.sin(lam),v=cell.sinLat,w=cell.cosLat*Math.cos(lam);
    const side=v*cp-w*sp;
    cell.x=u*a-side*b;cell.y=u*b+side*a;cell.z=v*sp+w*cp;
   }
   const shown=[];
   for(const cell of visibleOrder){
    const {t,el}=cell;
    projectCell(cell);
    const picked=t.id===chosen,x=cell.x*radius*zoom,y=cell.y*radius*zoom;
    const overlaps=cell.z>=.13&&shown.some(mark=>{
     const dx=x-mark.x,dy=y-mark.y,spacing=mark.picked?58:34;
     if(dx*dx+dy*dy<spacing*spacing)return true;
     if(mark.picked&&Math.abs(dx)<42&&dy<=0&&dy>-90)return true;
     // Only the tracked signal has an expanded tag. Reserve its line of sight.
     return mark.picked&&Math.abs(dy)<27&&dx*mark.direction>21&&dx*mark.direction<179;
    });
    const shouldHide=cell.z<.13||overlaps;
    if(el.hidden!==shouldHide)el.hidden=shouldHide;
    if(shouldHide)continue;
    const facing=cap((cell.z-.13)*4,0,1);
    const direction=Math.abs(x)<20?Number(el.dataset.side)||1:x>0?-1:1;
    shown.push({x,y,picked,direction});
    placeSignal(el,cell.x*radius,cell.y*radius,zoom);
    const opacity=String(Math.round(facing*100)/100);
    if(el.style.opacity!==opacity)el.style.opacity=opacity;
    if(picked){
     if(el.dataset.side!==String(direction))el.dataset.side=direction;
     // Tilt follows the radius seen by the camera. Shorten it near the limb.
     const tilt=cap(Math.round(cell.x*29),-23,23);
     const height=Math.max(30,Math.round((52+16*cell.z)*Math.min(1,radius/239)*(1+Math.min(0,cell.y)*.45)));
     if(cell.beamTilt!==tilt){cell.beamTilt=tilt;el.style.setProperty('--beam-turn',tilt+'deg')}
     if(cell.beamHeight!==height){cell.beamHeight=height;el.style.setProperty('--beam-h',height+'px')}
    }
   }
  }
  function header(openCount){
   const done=tasks.length-openCount;
   display.dataset.taskState=openCount?'open':done?'done':'empty';
   status.textContent=openCount?openCount+' việc còn lại':done?'Đã hoàn thành mọi việc':'';
   return `<div class="rescueHead"><div class="planetTasksHeading">
    <h3 id="planetTasks">Nhiệm vụ</h3>
    ${ib('editProject','Sửa dự án','pencil',id,'solarEdit',15)}
    ${btn('rescueNew','Thêm việc',icon('plus',15)+'Thêm việc','rescueNew',id)}
   </div>${tasks.length?`<div class="rescueSummary">${done} / ${tasks.length} việc đã hoàn thành</div>
   <div class="saveMeter" role="progressbar" aria-label="Tiến độ nhiệm vụ" aria-valuenow="${done}" aria-valuemin="0" aria-valuemax="${tasks.length}"><i style="width:${done*100/tasks.length}%"></i></div>`:''}</div>`;
  }
  function taskContent(t){
   const linked=note(t.noteId),detail=t.detail.trim(),result=typeof t.result==='string'?t.result.trim():'';
   const stepMarkup=t.steps.map(s=>{
    const content=icon(s.done?'circle-check':'circle-dashed',16)+'<span>'+esc(s.text)+'</span>';
    const cls='stepButton'+(s.done?' checked':'');
    return t.done?`<div class="${cls}">${content}</div>`:btn('rescueStep',s.text,content,cls,s.id,'role="checkbox" aria-checked="'+s.done+'"');
   }).join('');
   return (linked&&!linked.deleted?btn('openNote','Mở ghi chú liên quan',icon('notebook-text',14)+'<span>'+esc(noteName(linked))+'</span>','planetNote',linked.id):'')+
    (detail?'<p class="taskDetail">'+esc(detail)+'</p>':'')+
    (stepMarkup?'<div class="rescueSteps">'+stepMarkup+'</div>':'')+
    (result?'<div class="taskResult"><h4>Kết quả</h4><p>'+esc(result)+'</p></div>':'');
  }
  function paintList(){
   const open=remaining(),sel=current(),completed=tasks.filter(t=>t.done).sort(sorter);
   const oldList=$('.planetTaskList',shell),previous=oldList?.scrollTop||0;
   const expanded=new Set($$('.completedTask[open]',shell).map(el=>el.dataset.id));
   if(!oldList&&prefer&&completed.some(t=>t.id===prefer))expanded.add(prefer);
   const showCompleted=$('.completedTasks',shell)?.open||expanded.size>0;
   const rows=open.map(t=>{
    const active=chosen===t.id,meta=details(t);
    return `<div class="rescueItem ${active?'picked':''}">${btn('locate',t.title,token(t)+`<span class="targetData"><strong>${esc(t.title)}</strong><span class="signalReadout">${strength}<span class="signalName"></span></span>${meta?'<small class="taskMeta">'+esc(meta)+'</small>':''}</span>${icon(active?'scan':'chevron-right',16)}`,'rescueRow',t.id,'aria-pressed="'+active+'"')}
    ${active?taskContent(t):''}</div>`;
   }).join('');
   const past=completed.map(t=>`<details class="completedTask" data-id="${esc(t.id)}" ${expanded.has(t.id)?'open':''}>
    <summary>${icon('circle-check',16)}<span>${esc(t.title)}</span>${icon('chevron-right',14)}</summary>
    <div class="completedTaskBody">${taskContent(t)}<div class="completedActions">
     ${btn('rescueEdit','Sửa việc',icon('pencil',14)+'Sửa việc','taskSecondary',t.id)}
     ${btn('rescueReopen','Mở lại việc',icon('undo-2',14)+'Mở lại việc','taskSecondary',t.id)}
     ${btn('rescueDelete','Xóa nhiệm vụ',icon('trash-2',14)+'Xóa','taskSecondary removeTask',t.id)}
    </div></div></details>`).join('');
   const undoButton=undo.length?btn('rescueUndo','Hoàn tác lần hoàn thành vừa rồi',icon('undo-2',14)+'Hoàn tác','rescueUndo'):'';
   const restore=removed&&removed.t.deleted===removed.stamp;
   shell.innerHTML=header(open.length)+
    (restore?`<div class="removalNotice" role="status"><span>${removed.record?'Đã xóa và lưu thời gian.':'Đã chuyển vào Thùng rác.'}</span>${btn('rescueRecover','Hoàn tác xóa nhiệm vụ',icon('undo-2',14)+'Hoàn tác','rescueUndo',removed.t.id)}</div>`:'')+
    (open.length||undoButton?`<div class="chainHeading"><span>${open.length?'Việc cần làm':''}</span>${undoButton}</div>`:'')+
    (tasks.length?`<div class="planetTaskList">${rows}
    ${completed.length?`<details class="completedTasks" ${showCompleted?'open':''}><summary>${icon('chevron-right',15)}Đã hoàn thành (${completed.length})</summary>${past}</details>`:''}</div>`:'<p class="taskEmpty">Dự án này chưa có việc.</p>')+
    (sel?`<div class="rescueActions">
     ${Mission.launchBar(sel)}
     ${ib('rescueEdit','Sửa việc','pencil',sel.id,'editTask',16)}
     ${btn('rescueDelete','Xóa nhiệm vụ',icon('trash-2',15)+'<span>Xóa</span>','removeTask',sel.id)}
     ${btn('rescueFocus','Tập trung vào việc đã chọn',icon('play',13)+'Tập trung','focusRescue',sel.id)}
     ${btn('rescueDone','Hoàn thành việc đã chọn',icon('check',17)+'Hoàn thành','saveRegion',sel.id)}
    </div>`:'')+
    '<div class="rescueError" role="alert" hidden></div>';
   const list=$('.planetTaskList',shell),active=$('.rescueItem.picked',shell);
   if(list){
    list.scrollTop=previous;
    if(active){
     const row=$('.rescueRow',active).getBoundingClientRect(),outer=list.getBoundingClientRect();
     if(row.top<outer.top||row.bottom>outer.bottom)list.scrollTop+=row.top-outer.top-3;
    }
   }
   for(const row of $$('.rescueRow',shell))zones.get(row.dataset.id).row=row;
   for(const cell of zones.values()){
    if(!cell.el)continue;
    const pick=cell.t.id===chosen;cell.el.classList.toggle('picked',pick);
    cell.el.setAttribute('aria-pressed',String(pick));
   }
   sortSignals();
   refreshAlerts();
  }
  function message(text){
   clearTimeout(noticeTimer);feedback.innerHTML=icon('circle-check',16)+esc(text);
   feedback.hidden=false;noticeTimer=setTimeout(()=>{feedback.hidden=true},2600);
  }
  function pan(initial=false){
   const cell=zones.get(chosen);if(!cell)return;
   pointAt(cell,initial&&!prefer,cell.front?remaining().length:1);
  }
  let lockFx=[],scanStart=-Infinity;
  function clearScan(){
   for(const fx of lockFx)fx.cancel();
   lockFx=[];scanStart=-Infinity;
  }
  function scan(pointer){
   clearScan();
   if(!pointer||!Motion.allowed()||hidden)return;
   const crown=$('.signalRing',pointer);
   if(!crown)return;
   scanStart=performance.now();schedule();
   lockFx.push(
    crown.animate([{opacity:.08,transform:'scale(3.3)'},{opacity:.82,transform:'scale(.91)',offset:.77},{opacity:1,transform:'none'}],{duration:690,delay:150,easing:'ease-out'}),
    $('.signalEcho',pointer).animate([{opacity:.96,transform:'scale(.26)'},{opacity:0,transform:'scale(2.7)'}],{duration:960,delay:635,easing:'cubic-bezier(.18,.48,.23,1)'}),
    $('.beaconStaff',pointer).animate([{opacity:0,scale:'1 0'},{opacity:1,scale:'1 1'}],{duration:448,delay:554,fill:'backwards',easing:'cubic-bezier(.17,.83,.27,1)'})
   );
  }
  function choose(tid,keyboard=false){
   const cell=zones.get(tid);if(!cell||cell.t.done||busy)return;
   chosen=tid;manual=true;paintList();pan();
   const pointer=cell.el;
   if(pointer&&Motion.allowed()){
    for(const fx of $('.signalGlyph',pointer).getAnimations())fx.cancel();
    scan(pointer);
    $('.signalGlyph',pointer).animate([{opacity:.3,transform:'scale(1.7)'},{opacity:1,transform:'scale(.8)',offset:.7},{opacity:1,transform:'scale(1)'}],{duration:510,easing:'cubic-bezier(.16,.72,.31,1)'});
   }
   if(keyboard) $('.rescueRow[aria-pressed=true]',shell)?.focus({preventScroll:true});
  }
  function updateMapCount(){
   if(S.page!=='system')return;
   const mapButton=$$('.systemPlot .planet').find(b=>b.dataset.id===id),p=project(id);
   const number=mapButton&&$('b',mapButton);
   if(!number||!p)return;
   const count=remaining().length;
   number.textContent=count;number.classList.toggle('alertNum',count>0);
   mapButton.title=p.name+' · '+Solar.names[Solar.slot(id)%8]+' · '+count+' việc còn lại';
   mapButton.setAttribute('aria-label',mapButton.title);
   Daily.refresh(true);orbital.selection();
  }
  async function commit(action,taskId){
   if(busy||destroyed)return;
   const undoEntry=action==='rescueUndo'?undo.at(-1):null;
   const reopen=action==='rescueReopen';
   const t=reopen?by(tasks,taskId):undoEntry?.t||current();
   const step=action==='rescueStep'&&t?by(t.steps,taskId):null;
   if(!t||action==='rescueStep'&&!step||action==='rescueDone'&&t.id!==taskId||
      action==='rescueUndo'&&!undoEntry||reopen&&!t.done)return;
   const before={done:t.done,doneAt:t.doneAt,updated:t.updated},pristine=t.repeatPristine;
   const focus=shell.contains(document.activeElement)?document.activeElement.dataset:null;
   busy=true;shell.setAttribute('aria-busy','true');
   try{
    let change=null;
    try{
     if(step){step.done=!step.done;t.updated=Date.now();if(t.repeatPristine)t.repeatPristine=false;await persist()}
     else change=await setComplete(t,!(undoEntry||reopen));
    }catch{
     if(step){Object.assign(t,before);step.done=!step.done;if(pristine!==undefined)t.repeatPristine=pristine}
     if(!destroyed){const error=$('.rescueError',shell);error.hidden=false;error.textContent='Chưa lưu được thay đổi. Hãy thử lại.'}
     return;
    }
    if(change?.created){
     const next=change.created;all.push(next);tasks.push(next);queue.push(next);
     const cell=cells([...all]).get(next.id);if(cell)zones.set(next.id,cell);
    }
    if(change?.removed){
     const child=change.removed;
     for(const list of [queue,tasks,all]){const i=list.indexOf(child);if(i>=0)list.splice(i,1)}
     zones.delete(child.id);
    }
    if(undoEntry||reopen){
     const index=undo.findIndex(r=>r.t===t);
     if(index>=0)undo.splice(index,1);
     chosen=t.id;
     if(!queue.includes(t))queue.push(t);
     if(!zones.has(t.id))zones.set(t.id,cells([...all]).get(t.id));
    }else if(!step){
     undo.push({t,before,stamp:t.doneAt});
     if(undo.length>24)undo.shift();
     chosen=remaining()[0]?.id||'';
    }
    if(!step)updateMapCount();
    if(destroyed)return;
    if(!step)paintPins();
    paintList();
    if(focus){
     const replacement=$$('button',shell).find(b=>b.dataset.a===focus.a&&b.dataset.id===focus.id);
     (replacement||$('.rescueRow[aria-pressed=true]',shell)||$('.rescueNew',shell))?.focus({preventScroll:true});
    }
    if(!step){
     message(Daily.nextLabel(t,change));
     manual=!!chosen;if(chosen)pan();
    }
    schedule();
   }finally{busy=false;shell.removeAttribute('aria-busy')}
  }
  function onDelete(result){
   if(destroyed)return;
   const {t}=result;removed=result;
   // Keep the original slot in all. Deleting a neighbor must never move the pins.
   for(const list of [tasks,queue]){const i=list.indexOf(t);if(i>=0)list.splice(i,1)}
   for(let i=undo.length-1;i>=0;i--)if(undo[i].t===t)undo.splice(i,1);
   zones.delete(t.id);if(chosen===t.id)chosen=remaining()[0]?.id||'';
   if(result.linked)$('.dayTimer')?.remove();
   clearScan();paintPins();paintList();updateMapCount();
   if(chosen)pan();schedule();
   $('.removalNotice button',shell)?.focus({preventScroll:true});
  }
  async function recoverTask(tid){
   if(!removed||removed.t.id!==tid||busy)return;
   const entry=removed,t=entry.t;
   busy=true;shell.setAttribute('aria-busy','true');
   try{
    if(!await entry.undo()||destroyed)return;
    removed=null;tasks.push(t);
    if(!t.done){
     queue.push(t);queue.sort((a,b)=>Number(!!late(b))-Number(!!late(a))||b.priority-a.priority||sorter(a,b));
     zones.set(t.id,cells([...all]).get(t.id));chosen=t.id;
    }
    paintPins();paintList();updateMapCount();if(chosen)pan();schedule();
    message('Đã khôi phục nhiệm vụ.');
    ($('.rescueRow[aria-pressed=true]',shell)||$('.rescueNew',shell))?.focus({preventScroll:true});
   }catch{
    if(!destroyed){const e=$('.rescueError',shell);e.hidden=false;e.textContent='Chưa khôi phục được. Hãy thử lại.'}
   }finally{busy=false;shell.removeAttribute('aria-busy')}
  }
  function showToggle(){
   hidden=!hidden;display.classList.toggle('naturalView',hidden);
   const button=$('[data-a=rescueVisibility]',display),label=hidden?'Hiện nhiệm vụ':'Chỉ xem hành tinh';
   button.innerHTML=icon(hidden?'list-checks':'orbit',16)+'<span>'+label+'</span>';
   button.setAttribute('aria-pressed',String(hidden));button.setAttribute('aria-label',label);button.title=label;
   manual=false;resize();schedule();
  }
  const on=(target,event,handler)=>target.addEventListener(event,handler,{signal});
  on(display,'click',e=>{
   const el=e.target.closest('button');if(!el)return;
   const a=el.dataset.a,tid=el.dataset.id;
   if(a==='missionAccept'){
    e.stopPropagation();
    if(!busy&&tid===chosen)Mission.accept(tid,Number($('.flightLength',shell)?.value)).catch(handle);
    return;
   }
   if(a==='rescueVisibility'){e.stopPropagation();showToggle();return}
   if(!['editProject','rescueNew','locate','rescueDone','rescueStep','rescueUndo','rescueReopen','rescueEdit','rescueFocus','rescueDelete','rescueRecover'].includes(a))return;
   e.stopPropagation();
   if(busy)return;
   if(a==='rescueDelete'){if(tasks.some(t=>t.id===tid&&!t.deleted))TaskTrash.ask(tid,onDelete);return}
   if(a==='rescueRecover'){void recoverTask(tid);return}
   if(a==='rescueDone'&&Mission.active()&&D.timer.taskId===tid){
    e.stopPropagation();go('mission');actions.flightComplete().catch(handle);return;
   }
   if(a==='editProject'){projectForm(project(id));return}
   if(a==='locate'){choose(tid,e.detail===0);return}
   if(['rescueDone','rescueStep','rescueUndo','rescueReopen'].includes(a)){void commit(a,tid);return}
   closePanel(false);
   if(a==='rescueFocus'){actions.taskFocus(tid);return}
   taskForm(a==='rescueEdit'?task(tid):null,null,id,{returnTo:id});
  });
  on(spots,'pointerover',()=>{hovered=true});on(spots,'pointerout',()=>{hovered=false;schedule()});
  function cleanup(){
   destroyed=true;clearScan();clearTimeout(noticeTimer);clearInterval(alertTimer);
  }
  const alertTimer=setInterval(()=>{if(!busy)refreshAlerts()},60000);
  on(document,'visibilitychange',()=>{if(!document.hidden&&!busy)refreshAlerts()});
  paintPins();paintList();pan(true);
  scan(zones.get(chosen)?.el);
  on(document,'orbit-visibility',()=>{if(sceneHidden())clearScan()});
  return {drawPose,cleanup,
   get scan(){return !hidden&&Motion.allowed()?cap((performance.now()-scanStart)/1260,0,1):1},
   get held(){return !hidden&&(hovered||manual)},release(){manual=false},get natural(){return hidden}};
 }
 // Snapshot the same coordinates used by the interactive planetary globe.
 // Do not keep references to task objects in the timer or the receipt.
 function fix(t){
  if(!t)return null;
  const cell=cells(D.tasks.filter(x=>x.project===t.project)).get(t.id);
  return cell?{lon:cell.lon,lat:cell.lat}:null;
 }
 return {mount,fix};
})();
