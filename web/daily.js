'use strict';
// Local, event-driven tools. The user vault remains the sole source of tasks.
const Daily=(()=>{
 const native=()=>typeof window.orbitDaily==='function';
 const call=async payload=>{try{return await window.orbitDaily(payload)}catch{return {ok:false,reason:'bridge'}}};
 let savedDay='',backupBusy=null,backupRetry=0,backupError=false,lastItems='',sync=Promise.resolve(),alertError=false;
 let lastMinute='',panelMode='today',notice=null,agendaBusy=false;
 const openItems=()=>D.tasks.filter(t=>!t.deleted&&!t.done);
 const dueNow=t=>t.date&&t.date<=dayKey();
 const activeProject=id=>{const p=project(id);return p&&!p.archived?p:null};
 const nextLabel=(t,out)=>out?.created?'Đã xong · Lần tới '+shortDate(out.created.date).toLowerCase():t.done?'Đã hoàn thành việc':'Đã mở lại việc';
 const minutesFor=t=>Number.isInteger(t?.minutes)&&t.minutes>0&&t.minutes<=180?t.minutes:S.duration;
 function reminders(){
  if(D.settings.dueEnabled!==true)return [];
  const lead=[0,10,30,60].includes(D.settings.dueLead)?D.settings.dueLead:10;
  const now=Date.now(),items=[];
  for(const t of openItems()){
   if(!t.date)continue;
   const due=Date.parse(t.date+'T'+(t.time||'09:00')+':00');
   if(!Number.isFinite(due)||due<=now)continue;
   const early=due-(t.time?lead:0)*60000;
   // A passed early reminder must not be re-enqueued a second time at the deadline.
   const changed=Math.max(t.created,t.dueChanged||0,D.settings.dueEnabledAt||0);
   const at=early<=now&&changed>=early?due:early;
   if(at<=now)continue;
   items.push({id:t.id,at,title:t.title.slice(0,180),body:[project(t.project)?.name,t.time?'Đến hạn lúc '+t.time:'Đến hạn hôm nay'].filter(Boolean).join(' · ').slice(0,380)});
  }
  return items.sort((a,b)=>a.at-b.at||(a.id<b.id?-1:a.id>b.id?1:0)).slice(0,48);
 }
 function syncAlerts(force=false){
  if(!native()||window.orbitHasPendingSeed)return Promise.resolve();
  const items=reminders(),signature=JSON.stringify(items);
  if(!force&&signature===lastItems)return sync;
  lastItems=signature;
  sync=sync.then(async()=>{
   const r=await call({action:'sync',items});
   if(signature!==lastItems)return;
   alertError=!r?.ok||(D.settings.dueEnabled&&r.permission!=='granted');
   if(alertError)lastItems='';
  });
  return sync;
 }
 function backupOnce(){
  const key=dayKey();
  if(!native()||window.orbitHasPendingSeed||savedDay===key||Date.now()<backupRetry||
     ![D.projects,D.tasks,D.links,D.folders,D.notes,D.sessions].some(list=>list.length))return;
  if(backupBusy)return backupBusy;
  backupBusy=call({action:'backup',json:JSON.stringify(D)}).then(r=>{
   backupError=!r?.ok;
   if(r?.ok&&r.status!=='empty')savedDay=key;
   else backupRetry=Date.now()+60000;
  }).finally(()=>{backupBusy=null});
  return backupBusy;
 }
 function reconcile(force=false){
  syncAlerts(force);backupOnce();refresh(true);
 }
 async function flush(){
  if(!native()||window.orbitHasPendingSeed)return;
  await Promise.all([sync,backupBusy]);
 }
 function preferences(){
  const text=alertError?'Kiểm tra quyền thông báo':!D.settings.dueEnabled?'Đang tắt':D.settings.dueLead===0?'Đúng giờ':'Trước '+(D.settings.dueLead||10)+' phút';
  return native()?choice('duePreferences','calendar-clock','Nhắc hạn công việc','',text):'';
 }
 function backupChoice(){
  return native()?choice('dailyBackups','hard-drive','Bản sao tự động','',backupError?'Chưa lưu được bản sao hôm nay':savedDay===dayKey()?'Đã sao lưu hôm nay · Mở thư mục':'Giữ 7 ngày trên Mac · Mở thư mục'):'';
 }
 function duePreferences(){
  const selected=D.settings.dueEnabled?D.settings.dueLead??10:'off';
  const items=[['off','Tắt'],[0,'Đúng giờ'],[10,'Trước 10 phút'],[30,'Trước 30 phút'],[60,'Trước 1 giờ']];
  modal('Nhắc hạn công việc',selectField('Nhắc trên Mac','lead',opt(items.map(([id,name])=>({id,name})),selected))+
   '<p class="hint reminderInfo">Việc chỉ có ngày sẽ được nhắc lúc 9 giờ sáng. Việc vừa tạo sau giờ nhắc sẽ báo đúng giờ hẹn. Mac giữ tối đa 48 lời nhắc gần nhất sau khi bạn thoát ứng dụng.</p>',
   'compact',async f=>{
    const on=f.lead!=='off';
    const form=$('form',panel);
    if(on&&(!window.Notification||await Notification.requestPermission()!=='granted')){
     if(form.isConnected)fail('Chưa có quyền thông báo. Hãy cho phép '+productName+' trong Cài đặt hệ thống của Mac.');
     return;
    }
    if(!form.isConnected)return;
    const prefs=D.settings,was={...D.settings};if(on&&(!prefs.dueEnabled||prefs.dueLead!==Number(f.lead)))prefs.dueEnabledAt=Date.now();
    prefs.dueEnabled=on;prefs.dueLead=on?Number(f.lead):10;
    try{await persist()}catch{D.settings=was;return fail('Không thể lưu tuỳ chọn.')}
    await syncAlerts(true);
    if(!form.isConnected)return;
    if(alertError)return fail('Mac chưa cập nhật được lịch nhắc. Kiểm tra quyền thông báo rồi lưu lại.');
    settings();
   },'Lưu','',settings);
 }
 function sceneChoice(){
  const on=D.settings.focusPlanet!==false;
  return '<div class="scenePref">'+choice('focusPlanet','globe','Hành tinh của dự án','',on?'Đang bật khi tập trung vào việc có dự án':'Dùng ảnh nền đã chọn',icon(on?'circle-check':'circle-dashed',20))+'</div>';
 }
 function dock(){
  return '<div class="dayDock">'+btn('dayDesk','Việc hôm nay',icon('calendar-clock',16)+'<span>Hôm nay</span><b class="dayTotal"></b>','dayOpen')+
   (D.timer?btn('go',Mission.active()?'Trở lại nhiệm vụ':'Mở phiên tập trung',icon(!FocusClock.running(D.timer)?'pause':Mission.active()?'rocket':FocusClock.endless(D.timer)?'infinity':'timer',14)+(Mission.active()?'<span class="dutyBadge">Nhiệm vụ</span>':'')+'<span id="dockTime">'+clock()+'</span>','dayTimer','focus'):'')+'</div>';
 }
 function refresh(force=false){
  const minute=dayKey()+localTime(new Date());
  if(!force&&minute===lastMinute)return;
  lastMinute=minute;
  if(S.page!=='system')return;
  const list=openItems(),due=list.filter(dueNow),lateCount=due.filter(late).length;
  const dockButton=$('.dayOpen');
  if(dockButton){
   $('.dayTotal',dockButton).textContent=due.length||'';
   dockButton.dataset.late=String(lateCount>0);
   dockButton.title='Đến hôm nay còn '+due.length+' việc · '+lateCount+' quá hạn';
   dockButton.setAttribute('aria-label',dockButton.title);
  }
  const states=new Map();
  for(const t of list){
   if(!t.date)continue;
   const severity=late(t)?2:t.date===dayKey()?1:0;
   states.set(t.project,Math.max(states.get(t.project)||0,severity));
  }
  for(const b of $$('.systemPlot .planet:not(.unassigned)')){
   const level=states.get(b.dataset.id)||0;
   b.dataset.deadline=String(level);
   b.toggleAttribute('data-in-flight',Mission.active()&&D.timer.projectId===b.dataset.id);
   const p=project(b.dataset.id),n=$('b',b)?.textContent;
   if(p){
    const status=level===2?' · Có việc quá hạn':level===1?' · Có việc đến hạn hôm nay':'';
    b.title=p.name+' · '+Solar.names[Number(b.dataset.body)]+' · '+n+' việc còn lại'+status;
    b.setAttribute('aria-label',b.title);
   }
  }
 }
 function tick(){
  if($('#dockTime'))$('#dockTime').textContent=clock();
  const minute=dayKey()+localTime(new Date());
  if(lastMinute!==minute){
   refresh();syncAlerts();if(!pendingWrite)backupOnce();
   if(panel.open&&panel.classList.contains('dayDesk')&&!agendaBusy){
    const focused=document.activeElement?.dataset;
    drawDesk();
    if(focused?.a)$$('button',panel).find(b=>b.dataset.a===focused.a&&b.dataset.id===focused.id)?.focus({preventScroll:true});
   }
  }
 }
 function findProjects(test){
  const layout=Solar.layout().assigned,counts=new Map();
  for(const t of openItems())counts.set(t.project,(counts.get(t.project)||0)+1);
  return D.projects.filter(p=>!p.archived&&(test(p.name)||test(Solar.names[layout.get(p.id)%8]))).map(p=>{
   const n=counts.get(p.id)||0;
   return choice('jumpProject','orbit',p.name,p.id,Solar.names[layout.get(p.id)%8]+' · '+n+' việc còn lại',icon('arrow-up-right',16));
  });
 }
 function jumpProject(id,tid=''){
  if(!activeProject(id))return;
  S.planet=id;S.solarNew=false;S.emptyPage=null;go('system');observatory.open(id,tid);
 }
 function projectRows(one){
  const row=p=>'<div class="row optionRow">'+one(p.name,p.id,p.color)+
   (p.archived?ib('unarchive','Đưa trở lại hệ Mặt Trời','archive-restore',p.id,'',16):
    ib('jumpProject','Mở hành tinh','orbit',p.id,'',16)+ib('editProject','Sửa dự án','pencil',p.id,'',15)+ib('archive','Lưu trữ dự án','inbox',p.id,'',16))+'</div>';
  const archived=D.projects.filter(p=>p.archived);
  return D.projects.filter(p=>!p.archived).map(row).join('')+(archived.length?'<h3 class="archiveHead">Đã lưu trữ</h3>'+archived.map(row).join(''):'');
 }
 async function archive(id,hide){
  const p=project(id);if(!p||!!p.archived===hide)return;
  if(hide&&openItems().some(t=>t.project===id))return fail('Dự án còn việc chưa xong. Hãy hoàn tất hoặc chuyển việc sang dự án khác trước khi lưu trữ.');
  if(hide&&D.timer&&task(D.timer.taskId)?.project===id)return fail('Hãy kết thúc phiên tập trung của dự án này trước.');
  const contents=$('.dialogBody',panel);
  if(panel.getAttribute('aria-busy')==='true')return;
  panel.setAttribute('aria-busy','true');contents.inert=true;
  const before=D.projects,layout=Solar.layout();
  D.projects=before.map(v=>{
   if(v.id===id){
    const old=layout.assigned.get(id)??v.solarSlot;
    return {...v,archived:hide,solarSlot:!hide&&(!Number.isInteger(old)||layout.slots.has(old))?layout.free:old};
   }
   return v.archived?v:{...v,solarSlot:layout.assigned.get(v.id)};
  });
  try{await persist()}catch{D.projects=before;return fail('Chưa lưu được dự án.')}
  finally{contents.inert=false;panel.removeAttribute('aria-busy')}
  if(hide&&S.project===id)S.project='';
  if(S.planet===id||!hide){S.planet=hide?'':id;S.solarNew=false;S.emptyPage=null}
  render();if(contents.isConnected)projectPicker();
 }
 function monthReport(){
  const prefix=dayKey().slice(0,7),time=new Map(),lookup=new Map(D.tasks.map(t=>[t.id,t.project]));
  for(const s of D.sessions){
   const seconds=Object.entries(FocusClock.days(s)).reduce((sum,[date,value])=>date.startsWith(prefix)?sum+value:sum,0);
   if(!seconds)continue;
   const id=s.projectId??lookup.get(s.taskId)??'';
   time.set(id,(time.get(id)||0)+seconds);
  }
  if(!time.size)return '';
  const rows=[...time].sort((a,b)=>b[1]-a[1]),max=rows[0][1];
  return '<div class="monthReport"><h3>Tháng này theo dự án</h3>'+rows.map(([id,s])=>{
   const p=project(id),value=s<60?s+' giây':duration(Math.round(s/60));
   return `<div><span>${esc(p?.name||'Tập trung tự do')}</span><strong>${value}</strong><i style="--ink:${p?.color||'#b1b9cb'};--size:${max?s/max*100:0}%"></i></div>`;
  }).join('')+'</div>';
 }
 function openDesk(mode='today'){
  panelMode=mode;notice=null;
  modal('Việc cần làm','<div id="dailyBody"></div>','dayDesk');
  drawDesk();$('.dailyTabs .active',panel)?.focus({preventScroll:true});
 }
 function drawDesk(){
  const node=$('#dailyBody',panel);if(!node)return;
  const error=$('.validation',panel);if(error)error.hidden=true;
  const today=dayKey(),all=openItems().sort(sorter);
  const groups=panelMode==='today'?[['Quá hạn',all.filter(late)],['Hôm nay',all.filter(t=>t.date===today&&!late(t))]]:
   panelMode==='week'?Array.from({length:7},(_,i)=>{const date=addDay(today,i+1);return [shortDate(date),all.filter(t=>t.date===date)]}):
   [['Chưa lên lịch',all.filter(t=>!t.date)]];
  const rows=groups.flatMap(g=>g[1]),total=rows.reduce((sum,t)=>sum+t.minutes,0);
  const row=t=>{
   const p=activeProject(t.project),date=late(t)?when(t):t.time||'Cả ngày';
   const hint=[p?.name,t.minutes?duration(t.minutes):'',t.repeat?Recurrence.label(t.repeat):''].filter(Boolean).join(' · ');
   return `<div class="dayRow${late(t)?' isLate':''}" data-row="${esc(t.id)}">
    ${btn('dayDone','Đánh dấu xong · '+t.title,icon('check',13),'dayCheck',t.id)}
    ${btn('dayTask',t.title,'<strong>'+esc(t.title)+'</strong><small>'+esc(hint)+'</small>','dayText',t.id)}
    ${btn('daySchedule','Đổi lịch · '+t.title,esc(t.date?date:'Xếp lịch'),'dayDue',t.id)}
    ${panelMode==='today'?ib('dayLater','Dời sang ngày mai','calendar-plus',t.id,'',16):''}
    ${ib('dayRun','Bắt đầu tập trung · '+t.title,'play',t.id,'dayRun',14)}</div>`;
  };
  const tabs=[['today','Hôm nay'],['week','7 ngày tới'],['free','Chưa lên lịch']];
  const scroll=panel.scrollTop;
  node.innerHTML=`<div class="dailyTabs">${tabs.map(([key,text])=>pill(text,key===panelMode,'dayTab',key)).join('')}</div>
   <div class="daySummary"><strong>${rows.length} việc</strong>${total?'<span>'+icon('timer',14)+duration(total)+' dự kiến</span>':''}</div>
   ${notice?'<div role="status" class="dayMessage">'+esc(notice.text)+btn('dayUndo','Hoàn tác','Hoàn tác','textBtn')+'</div>':''}
   ${groups.filter(g=>g[1].length).map(([label,items])=>'<section class="dayGroup"><h3>'+esc(label)+'</h3>'+items.map(row).join('')+'</section>').join('')||
    empty('circle-check',panelMode==='today'?'Hôm nay đã xong':panelMode==='week'?'7 ngày tới đang trống':'Mọi việc đều đã có lịch')}
   <div class="deskFoot">${btn('go','Mở lịch',icon('calendar-days',15)+'Mở lịch','textBtn','plan')}${btn('go','Mở tổng quan','Tổng quan'+icon('arrow-up-right',15),'textBtn','home')}</div>`;
  panel.scrollTop=scroll;
 }
 async function saveDesk(id,operation){
  if(agendaBusy)return;
  const t=task(id);if(!t||t.deleted||t.done)return;
  agendaBusy=true;panel.setAttribute('aria-busy','true');
  try{
   if(operation==='complete'){
    const change=await setComplete(t,true);
    notice={text:nextLabel(t,change),undo:async()=>{if(task(id)===t&&t.done)await setComplete(t,false)}};
   }else{
    const old={...t};t.date=addDay(dayKey(),1);t.updated=t.dueChanged=Date.now();
    if(t.repeat)t.repeatAnchor=t.date;if(t.repeatPristine)t.repeatPristine=false;
    try{await persist()}catch{Object.assign(t,old);throw Error('schedule')}
    notice={text:'Đã dời sang ngày mai',undo:async()=>{if(task(id)===t){
     const i=D.tasks.indexOf(t);D.tasks[i]=old;
     try{await persist()}catch(e){D.tasks[i]=t;throw e}
    }}};
   }
   render();drawDesk();
  }catch{fail('Chưa lưu được thay đổi. Hãy thử lại.')}
  finally{agendaBusy=false;panel.removeAttribute('aria-busy')}
 }
 function resources(id){
  const owner=activeProject(id);if(!owner)return;
  const linked=new Set(D.tasks.filter(t=>t.project===id&&!t.deleted&&t.noteId).map(t=>t.noteId));
  const notes=notesSorted().filter(n=>linked.has(n.id)),links=D.links.filter(l=>l.project===id);
  const linkRows=links.map(l=>{
   const caption=esc(new URL(l.url).hostname);
   return `<div class="resourceRow"><a href="${esc(l.url)}" rel="noopener noreferrer" target="_blank">${icon('link',17)}<span>${esc(l.title)}<small>${caption}</small></span>${icon('external-link',14)}</a>${ib('editResource','Sửa liên kết','pencil',l.id,'',15)}</div>`;
  }).join('');
  const noteRows=notes.map(n=>choice('openNote',n.pinned?'pin':'file-text',noteName(n),n.id,stamp(n.updated),icon('arrow-up-right',15))).join('');
  modal('Tài liệu',`<div class="resourceOwner"><i style="background:${owner.color}"></i>${esc(owner.name)}</div>
   <div class="resourceHeading"><h3>Liên kết</h3>${btn('addResource','Thêm liên kết',icon('plus',15)+'Thêm liên kết','textBtn',id)}</div>
   ${linkRows||'<p class="hint">Chưa có liên kết.</p>'}
   <div class="resourceHeading"><h3>Ghi chú từ công việc</h3></div>
   ${noteRows||'<p class="hint">Chưa có ghi chú gắn với công việc.</p>'}`,'resources',null,'','',()=>jumpProject(id));
 }
 const actions={
  projectFiles:resources,addResource:id=>linkForm(null,id),editResource:id=>{const l=by(D.links,id);if(l)linkForm(l,l.project)},
  dayDesk:()=>openDesk(),dayTab:id=>{if(!agendaBusy){panelMode=id;drawDesk();$('.dailyTabs .active',panel)?.focus({preventScroll:true})}},
  dayRun:async id=>{
   if(D.timer){go('focus');return}
   const t=task(id);if(!t||t.deleted||t.done)return;
   S.focusId=id;S.duration=minutesFor(t);await start(id);
  },
  dayDone:id=>saveDesk(id,'complete'),dayLater:id=>saveDesk(id,'later'),
  dayUndo:async()=>{
   if(!notice||agendaBusy)return;
   const item=notice;agendaBusy=true;
   try{await item.undo();notice=null;render();drawDesk()}finally{agendaBusy=false}
  },
  dayTask:id=>{const t=task(id);if(!t)return;if(activeProject(t.project))jumpProject(t.project,id);else taskForm(t)},
  daySchedule:id=>schedule(task(id),task(id).date||dayKey(),()=>openDesk(panelMode)),
  jumpProject:id=>jumpProject(id),archive:id=>archive(id,true),unarchive:id=>archive(id,false),
  duePreferences,dailyBackups:async()=>{const r=await call({action:'backups'});if(!r.ok)fail('Chưa mở được thư mục sao lưu.')},
  focusPlanet:async()=>{D.settings.focusPlanet=D.settings.focusPlanet===false;await persist();closePanel(false);render()}
 };
 return {actions,resources,preferences,backupChoice,sceneChoice,findProjects,projectRows,monthReport,dock,refresh,reconcile,flush,tick,nextLabel,jumpProject};
})();
