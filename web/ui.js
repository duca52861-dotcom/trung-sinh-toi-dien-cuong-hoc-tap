'use strict';
const $=(selector,root=document)=>root.querySelector(selector), $$=(selector,root=document)=>[...root.querySelectorAll(selector)];
const main=$('#view'),panel=$('#panel'), D=Vault.data, uid=Vault.newID;
const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const fold=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
// WebKit can leave document.hidden false when a native window is completely covered.
let covered=false;
const sceneHidden=()=>document.hidden||covered;
window.orbitVisibility=value=>{
 if(covered===(value===true))return;
 covered=value===true;document.body.toggleAttribute('data-covered',covered);document.dispatchEvent(new Event('orbit-visibility'));
};
const dayKey=(d=new Date())=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const pad=n=>String(n).padStart(2,'0'), dateOf=s=>new Date(s+'T12:00:00');
const addDay=(key,n)=>{const d=dateOf(key);d.setDate(d.getDate()+n);return dayKey(d)};
const weekdays=['Chủ nhật','Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu','Thứ Bảy'];
const dayName=d=>weekdays[d.getDay()]+', '+d.getDate()+' tháng '+(d.getMonth()+1);
const shortDate=k=>k===dayKey()?'Hôm nay':k===addDay(dayKey(),1)?'Ngày mai':k===addDay(dayKey(),-1)?'Hôm qua':k.split('-').reverse().slice(0,k.startsWith(dayKey().slice(0,4))?2:3).join('/');
const localTime=d=>pad(d.getHours())+':'+pad(d.getMinutes());
const stamp=s=>shortDate(dayKey(new Date(s)));
const icon=(name,size=18)=>`<svg aria-hidden="true" class="i i-${name}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round">${glyphs[name]||''}</svg>`;
const btn=(act,label,content,cls='',id='',attrs='')=>`<button type="button" data-a="${act}" data-id="${esc(id)}" title="${esc(label)}" aria-label="${esc(label)}" class="${cls}" ${attrs}>${content}</button>`;
const ib=(a,label,i,id='',cls='',size=18)=>btn(a,label,icon(i,size),'ib '+cls,id);
const by=(a,id)=>a.find(v=>v.id===id), task=id=>by(D.tasks,id), note=id=>by(D.notes,id), project=id=>by(D.projects,id);
const live=xs=>xs.filter(x=>!x.deleted);
const projects=(selected,all='Tất cả dự án')=>(all?`<option value="">${all}</option>`:'')+opt(D.projects.filter(p=>!p.archived||p.id===selected),selected);
const opt=(xs,id)=>xs.map(x=>`<option value="${esc(x.id)}" ${x.id===id?'selected':''}>${esc(x.name)}</option>`).join('');
const empty=(i,title,txt='',action='')=>`<div class="no-results">${icon(i,28)}<strong>${title}</strong>${txt?`<span>${txt}</span>`:''}${action}</div>`;
const logo='<svg width="36" height="36" aria-hidden="true" viewBox="0 0 44 44" fill="none"><defs><radialGradient id="orbitLogo" cx="26%" cy="19%" r="80%"><stop stop-color="#fff"/><stop offset=".44" stop-color="#d4f5ff"/><stop offset=".77" stop-color="#86bdff"/><stop offset="1" stop-color="#355a9b"/></radialGradient></defs><circle cx="22" cy="22" r="16.6" stroke="#b7daff" stroke-width="1.25" opacity=".74"/><g class="brandOrbit" transform="rotate(-37 22 22)"><ellipse cx="22" cy="22" rx="22.5" ry="10" stroke="#a6cfff" stroke-width="1.55"/><circle cx="22" cy="22" r="10" fill="url(#orbitLogo)"/><path d="M-.5 22a22.5 10 0 0 0 45 0" stroke="white" stroke-width="2.5"/></g><circle cx="31.8" cy="8.5" r="2.1" fill="#fff"/></svg>';
const worlds=[['dawn','Bình minh Trái Đất'],['frost','Thung lũng băng'],['spiral','Thiên hà xoắn ốc'],['halo','Cổng quỹ đạo'],['luna','Vành băng'],['sol','Nhật thực']];
const world=(page=S.page)=>worlds.find(x=>x[0]===D.settings[page==='focus'?'focusSky':'homeSky'])||worlds[page==='focus'?1:0];
const productName=document.title, productVersion=$('meta[name="application-version"]').content;
const wordmark=logo+'<b class="wordmark"><span>Trùng sinh</span> <small>tôi điên cuồng học tập</small></b>';
const modes=[['home','layout-grid','Tổng quan'],['plan','calendar-days','Lịch'],['system','orbit','Dự án'],['notes','notebook-text','Sổ tay'],['focus','scan','Tập trung']];
const S={page:'home',tab:'open',project:'',date:dayKey(),list:'notes',folder:'',noteId:'',query:'',focusId:'',duration:25,freeTimed:false,day:dayKey(),zen:false};
const clockString=seconds=>pad(Math.floor(seconds/60))+':'+pad(seconds%60);
const remaining=t=>Math.max(0,t.until?Math.ceil((t.until-Date.now())/1000):t.left);
const clock=()=>!D.timer?localTime(new Date()):FocusClock.endless(D.timer)?FocusClock.format(FocusClock.spent(D.timer)):clockString(remaining(D.timer));
const freeChoice=()=>S.page!=='focus'||!task(S.focusId)||task(S.focusId).deleted||task(S.focusId).done;
const openLength=()=>freeChoice()&&!S.freeTimed;
const idleClock=()=>openLength()?'00:00':clockString(S.duration*60);
const goalMinutes=()=>Math.min(720,Math.max(1,Number(D.settings.goal)||90));
const notesSorted=()=>live(D.notes).sort((a,b)=>b.pinned-a.pinned||b.updated-a.updated);
const noteName=n=>n.title.trim()||n.text.trim().split('\n')[0].slice(0,90)||'Chưa có tiêu đề';
const sorter=(a,b)=>Number(a.done)-Number(b.done)||(a.done?b.doneAt-a.doneAt:(a.date||'9999').localeCompare(b.date||'9999')||(a.time||'99').localeCompare(b.time||'99')||b.priority-a.priority||a.order-b.order);
const when=t=>[t.date?shortDate(t.date):'',t.time].filter(Boolean).join(' · ');
const late=t=>!!t.date&&!t.done&&(t.date<dayKey()||t.date===dayKey()&&t.time&&t.time<localTime(new Date()));
const duration=n=>n>=60?Math.floor(n/60)+' giờ'+(n%60?' '+n%60+' phút':''):n+' phút';
const pill=(text,active,act,id)=>btn(act,text,esc(text),'segment'+(active?' active':''),id,`aria-pressed="${active}"`);
function header(){
 if($('#bar .selected')?.dataset.id===S.page)return;
 const prior=$('nav .navComet')?.getBoundingClientRect();
 $('#bar').innerHTML=btn('go',productName+' · Tổng quan',wordmark,'brand','home')+`<nav aria-label="Điều hướng chính">${modes.map(([key,i,n])=>btn('go',n,(S.page===key?'<i class="navComet" aria-hidden="true"></i>':'')+icon(i,17)+'<span>'+n+'</span>',S.page===key?'selected':'',key,S.page===key?'aria-current="page"':'')).join('')}</nav>
 <div class="tools">${btn('search','Tìm kiếm và lệnh (⌘K)',icon('search',17)+'<kbd>⌘ K</kbd>','searchBtn')}${ib('settings','Cài đặt (⌘,)','settings-2','','round',19)}${S.page==='system'?'':ib('create','Tạo mới (⌘N)','plus','','round add',21)}</div>`;
 Motion.shift(prior);
}
function atmosphere(){
 const key=world()[0];
 const backdrop=['dawn','frost','spiral'].includes(key)?' cinematic':'';
 return `<div class="sky${backdrop}" aria-hidden="true"><img ${FocusScene.selection()?'data-fallback':'src'}="assets/${key}.webp" alt="" fetchpriority="high">${Motion.sky(true)}</div>`;
}
function landscape(){
 return `<div class="landscape">${btn('worlds','Chọn không gian',icon('images',15)+'<span>'+world()[1]+'</span>','worldName glass')}${worlds.map(([k,n])=>btn('world',n,'<span></span>',k===world()[0]?'lit':'',k,'aria-pressed="'+(k===world()[0])+'"')).join('')}</div>`;
}
function focusButtons(){
 const t=D.timer;
 if(t)return `<div class="actions">${btn('pause',FocusClock.running(t)?'Tạm dừng':'Tiếp tục',icon(FocusClock.running(t)?'pause':'play',16)+(FocusClock.running(t)?'Tạm dừng':'Tiếp tục'),'primary')}${S.page==='focus'?btn('stop','Kết thúc phiên',icon('square',14)+'Kết thúc','ghost glass'):btn('go','Xem phiên tập trung',icon('maximize-2',16)+'Mở phiên','ghost glass','focus')}</div>`;
 return `<div class="launch">${btn('start','Bắt đầu tập trung',icon('play',16)+(S.page==='home'?'Tập trung':'Bắt đầu'))}${btn('duration','Đổi thời lượng',(openLength()?icon('infinity',17)+'Không giới hạn':S.duration+' phút')+icon('chevron-down',15))}</div>`;
}
function home(){
 const t=D.timer;
 return `<div class="hero">${atmosphere()}<div class="width scene">
 <div class="heroText"><div class="dateLabel">${t?icon(FocusClock.endless(t)?'infinity':'scan',17)+(FocusClock.running(t)?'Đang tập trung':'Đã tạm dừng'):icon('calendar-days',17)+dayName(new Date())}</div>
 <h1 id="clock" aria-label="${FocusClock.endless(t)?'Thời gian đã tập trung':t?'Thời gian còn lại':'Giờ hiện tại'}">${clock()}</h1>${focusButtons()}${t?`<p class="sessionName">${esc(t.title)}</p>`:Motion.upNext()}</div>
 ${landscape()}</div></div>
 <div class="width deck"><section class="surface queue" id="queue">${queue()}</section><aside>${stats()}${recent()}</aside></div>`;
}
function queue(){
 const list=live(D.tasks).filter(t=>!S.project||t.project===S.project);
 const subset=list.filter(t=>S.tab==='done'?t.done:!t.done&&(S.tab==='today'?t.date===dayKey():S.tab==='late'?late(t):true)).sort(sorter);
 const tabs=[['open','Chưa xong'],['today','Hôm nay'],['late','Quá hạn'],['done','Đã xong']];
 return `<div class="sectionhead"><h2>Việc cần làm <span class="count">${subset.length}</span></h2><div class="row">${btn('projects',S.project?'Lọc dự án · '+project(S.project)?.name:'Lọc dự án',icon('sliders-horizontal',17)+(S.project?'<span>'+esc(project(S.project)?.name)+'</span>':''),'filterBtn '+(S.project?'filtered':''))}${ib('new','Thêm việc','plus','','smallAdd',20)}</div></div>
 <div class="tabs">${tabs.map(([id,n])=>pill(n,S.tab===id,'filter',id)).join('')}</div>
 <div class="tasklist">${subset.map(t=>taskRow(t)).join('')||empty(S.tab==='done'?'circle-check':'inbox',S.tab==='late'?'Không có việc quá hạn':S.tab==='done'?'Chưa có việc hoàn tất':S.tab==='today'?'Hôm nay còn trống':'Không còn việc đang chờ',S.tab==='done'?'Việc đã đánh dấu xong sẽ xuất hiện ở đây.':'',S.tab==='done'?'':btn('new','Thêm việc',icon('plus',16)+'Thêm việc','soft'))}</div>
 ${subset.length?btn('new','Thêm việc',icon('plus',17)+'Thêm việc','inlineadd'):''}`;
}
function taskRow(t,plan=false){
 const p=project(t.project), tag=when(t), sub=t.steps.length, urgency=t.priority===2&&!t.done;
 return `<div class="task ${t.done?'done':''}"${plan&&!t.done?' draggable="true" data-shift="'+esc(t.id)+'"':''}>
 ${btn('check',t.done?'Đánh dấu chưa xong':'Đánh dấu hoàn tất',`<span>${icon('check',14)}</span>`,'tick',t.id,'role="checkbox" aria-checked="'+t.done+'"')}
 <button class="taskMain" data-a="edit" data-id="${esc(t.id)}" title="${esc(t.title)}"><span class="taskName">${esc(t.title)}</span>
 <span class="meta">${p?`<span class="project"><i style="--dot:${p.color}"></i>${esc(p.name)}</span>`:''}
 ${t.repeat?'<span title="'+Recurrence.label(t.repeat)+'">'+icon('refresh-cw',13)+Recurrence.label(t.repeat)+'</span>':''}
 ${sub?'<span>'+icon('list-checks',14)+t.steps.filter(s=>s.done).length+'/'+sub+'</span>':''}${t.noteId&&note(t.noteId)?icon('notebook-text',13):''}
 ${t.minutes?'<span>'+icon('clock-3',12)+duration(t.minutes)+'</span>':''}</span></button>
 <div class="taskTail">${urgency?'<span class="urgent" title="Ưu tiên cao">'+icon('flag',14)+'</span>':''}
 ${tag?btn('schedule','Đổi lịch · '+tag,icon('calendar-days',13)+esc(plan?t.time||'Cả ngày':tag),'due '+(late(t)?'late':''),t.id):ib('schedule','Đặt lịch','calendar-plus',t.id,'plainDate',16)}
 ${t.done?ib('edit','Sửa việc','chevron-right',t.id):ib('taskFocus','Tập trung vào việc này','play',t.id,'startTask',14)}</div></div>`;
}
function totals(day=dayKey()){
 const finished=live(D.tasks).filter(t=>t.done&&t.doneAt&&dayKey(new Date(t.doneAt))===day).length;
 const open=live(D.tasks).filter(t=>!t.done&&t.date===day).length;
 const mins=Math.round(D.sessions.reduce((a,s)=>a+(FocusClock.days(s)[day]||0),0)/60);
 return {finished,open,mins};
}
function rings(a,b){return Motion.orbitArt(a,b)}
function stats(){
 const {mins}=totals(),goal=goalMinutes(),items=live(D.tasks),expected=items.length,finished=items.filter(t=>t.done).length;
 return `<section class="surface summary"><div class="sectionhead"><h2>Tiến độ</h2>${ib('progress','Xem tiến độ tuần','arrow-up-right','','',18)}</div>
 ${btn('progress','Tiến độ trong tuần',rings(expected?finished/expected:0,mins/goal)+`<span class="metrics"><span><i></i>Việc đã xong<strong>${finished}<small> / ${expected} việc</small></strong></span><span><i></i>Tập trung hôm nay<strong>${mins}<small> / ${goal} phút</small></strong></span></span>`,'statbody')}${S.page==='focus'?Motion.dayRecord():''}</section>`;
}
function recent(){
 const ns=notesSorted().slice(0,3);
 return `<section class="surface recent"><div class="sectionhead"><h2>${btn('go','Mở sổ tay','Ghi chú'+icon('chevron-right',17),'','notes')}</h2>${ib('newNote','Tạo ghi chú','square-pen' in glyphs?'square-pen':'pen-line')}</div>
 ${ns.map(n=>btn('note','Mở ghi chú',icon(n.pinned?'pin':'file-text',16)+'<span>'+esc(noteName(n))+'</span><small>'+stamp(n.updated)+'</small>','recentRow',n.id)).join('')||btn('newNote','Tạo ghi chú',icon('plus',17)+'Viết ghi chú đầu tiên','inlineadd')}</section>`;
}
function pageTitle(title,actions=''){
 return `<div class="pageTitle"><h1>${title}</h1><div class="row">${actions}</div></div>`;
}
function calendar(){return Planner.calendar()}
function journal(){return Notebook.journal()}
function focusView(){
 if(FocusClock.flight(D.timer))return FreeFlight.page();
 const t=D.timer, current=task(t?t.taskId:S.focusId), list=live(D.tasks).filter(x=>!x.done).sort(sorter);
 const latest=[...D.sessions].reverse().slice(0,6);
 return `<div class="hero immersion${t?(t.until?' running':' paused'):''}">${atmosphere()}<div class="width scene">
 <div class="heroText"><div class="dateLabel">${icon('scan',18)}${t?t.until?'Đang tập trung':'Đã tạm dừng':'Phiên tập trung'}</div><div class="chronometer">${Motion.dial()}<h1 id="clock" aria-label="${!t&&openLength()?'Thời gian đã tập trung':'Thời gian còn lại'}">${t?clock():idleClock()}</h1></div>
 ${t?`<div class="timeProgress"><i id="elapsed" style="width:${100-100*remaining(t)/t.total}%"></i></div><p class="chosenTask">${esc(t.title)}</p>`:`<label class="selectTask">${icon('circle-dot',15)}<select id="focusTask" aria-label="Chọn việc tập trung"><option value="">Tập trung tự do</option>${opt(list.map(x=>({name:x.title,id:x.id})),current?.id)}</select>${icon('chevron-down',14)}</label>`}
 ${focusButtons()}</div>${landscape()}${ib('zen',S.zen?'Hiện điều khiển':'Ẩn thanh công cụ',S.zen?'minimize-2':'maximize-2','','zenToggle glass')}</div></div>
 <div class="width deck"><section class="surface sessions"><div class="sectionhead"><h2>Phiên gần đây</h2>${ib('progress','Xem hoạt động tuần','chart-no-axes-column')}</div>
 ${latest.map(s=>`<div class="session"><span>${icon('timer',17)}${esc(s.title)}</span><small>${stamp(s.ended)} · ${localTime(new Date(s.ended))}</small><b>${s.seconds<60?s.seconds+' giây':duration(Math.round(s.seconds/60))}</b></div>`).join('')||empty('timer','Chưa có phiên nào','Các phiên đã lưu sẽ xuất hiện ở đây.')}</section><aside>${stats()}</aside></div>`;
}
function render(reset=false){
 FreeFlight.unmount();Mission.unmount();
 if(S.page==='mission'&&!Mission.available())S.page='system';
 Starlight.stop();
 window.FocusScene?.stop();
 orbital.dispose(S.page);
 document.body.classList.toggle('host',!!window.orbitHost);
 document.body.classList.toggle('zen',!!S.zen);
 document.body.classList.toggle('light',D.settings.theme==='light');
 document.body.dataset.page=S.page;
 document.body.classList.toggle('freeCruise',S.page==='focus'&&FocusClock.endless(D.timer));
 document.body.dataset.world=world()[0];
 document.body.dataset.field=['drift','veil'].includes(D.settings.mapSky)?D.settings.mapSky:'cloudbank';
 if(S.page==='mission')$('#bar').innerHTML=Mission.header();
 else header();
 main.innerHTML=({home,plan:calendar,system:systemView,notes:journal,focus:focusView,mission:Mission.page})[S.page]();
 if(S.page==="system")paintSky();
 if(S.page==='plan')Planner.mount();
 Notebook.mount();
 if(S.page==="focus"&&!FocusClock.flight(D.timer))window.FocusScene?.mount();
 Motion.mounted();
 if(S.page==="mission")Mission.mount();
 if(S.page==="focus"&&FocusClock.flight(D.timer))FreeFlight.mount();
 if(reset){window.scrollTo(0,0);showView(main)}
}
function showView(el){Motion.enter(el)}
