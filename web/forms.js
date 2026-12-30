'use strict';
let submit, afterClose, undoAction, toastTimeout;
function toast(msg,undo=null,ttl=4200){
 const el=$('#toast');clearTimeout(toastTimeout);undoAction=undo;
 el.innerHTML=icon(undo?'check':'circle-check',17)+'<span>'+esc(msg)+'</span>'+(undo?btn('undo','Hoàn tác','Hoàn tác'):'')+ib('dismiss','Đóng','x','','',15);el.hidden=false;
 toastTimeout=setTimeout(()=>{el.hidden=true;undoAction=null},undo?7500:ttl);
}
function closePanel(fire=true){
 observatory.close();
 const callback=afterClose;afterClose=submit=null;
 if(panel.open)panel.close();panel.replaceChildren();
 if(fire&&callback)callback();
}
function modal(title,body,cls='',handler=null,action='',left='',back=null){
 if(panel.open)closePanel(false);
 submit=handler;afterClose=back;
 panel.className=cls;
 panel.setAttribute('aria-label',title);
 panel.innerHTML=`<div class="dialogTop"><h2>${title}</h2>${ib('close','Đóng','x','','close',18)}</div><form>
 <div class="dialogBody">${body}<div class="validation" role="alert" hidden></div></div>
 ${action?`<div class="dialogFoot">${left}<div class="row">${btn('close','Huỷ','Huỷ','ghost')}<button type="submit" class="primary">${action}</button></div></div>`:''}</form>`;
 panel.showModal();const el=$('[autofocus]',panel)||$('.dialogBody button',panel);el?.focus({preventScroll:true});panel.scrollTop=0;
}
function fail(message){
 const v=$('.validation',panel);
 if(v){v.textContent=message;v.hidden=false;v.scrollIntoView({block:'nearest'})}
 else toast(message);
}
const field=(label,name,value='',attrs='',type='text')=>`<label class="field"><span>${label}</span><input name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
const selectField=(label,name,options)=>`<label class="field"><span>${label}</span><select name="${name}">${options}</select></label>`;
const detailField=(value,rows=3,label='Chi tiết')=>`<label class="field"><span>${label}</span><textarea name="detail" placeholder="Thêm thông tin…" rows="${rows}">${esc(value)}</textarea></label>`;
const step=(text='',done=false,id='')=>`<div class="step" data-step="${esc(id)}"><input type="checkbox" aria-label="Bước hoàn tất" ${done?'checked':''}><input aria-label="Tên bước" type="text" value="${esc(text)}" placeholder="Tên bước">${ib('dropStep','Bỏ bước','x','','',16)}</div>`;
function taskForm(old,source=null,projectId=null,options={}){
 const returnToMap=(pid=options.returnTo,tid=old?.id)=>{
  if(!options.returnTo||!project(pid))return;
  S.planet=pid;go('system');selectPlanet(pid);observatory.open(pid,tid);
 };
 const t=old||{title:source?noteName(source):'',detail:'',project:projectId||(S.project&&!project(S.project)?.archived?S.project:'')||D.projects.find(p=>!p.archived)?.id||'',date:S.page==='plan'?S.date:dayKey(),time:options.at||'',priority:1,minutes:25,steps:[],noteId:source?.id||''};
 const n=note(t.noteId);
 modal(old?'Sửa việc':'Việc mới',
 `<section class="taskComposer" aria-label="Thông tin nhiệm vụ"><input class="mainInput" aria-label="Tên việc" name="title" placeholder="Bạn muốn làm gì?" value="${esc(t.title)}" required autofocus>
 ${n&&!n.deleted?'<div class="linked">'+icon('notebook-text',16)+'<span>'+esc(noteName(n))+'</span>'+btn('openNote','Mở ghi chú','Mở','textBtn',n.id)+'</div>':''}
 <div class="formGrid">${selectField('Dự án','project',projects(t.project,'Chưa phân loại'))}${selectField('Mức ưu tiên','priority',opt(['Thấp','Bình thường','Cao'].map((name,id)=>({name,id})),t.priority))}</div>
 <div class="formGrid three">${field('Hạn hoàn thành','date',t.date,'','date')}${field('Giờ','time',t.time,'','time')}${field('Số phút','minutes',t.minutes,'min="0"','number')}</div>
 <div class="formGrid cycleFields">${selectField('Lặp lại','repeat',Recurrence.options(t.repeat))}${selectField('Ghi chú liên quan','noteId','<option value="">Không gắn ghi chú</option>'+opt(notesSorted().map(n=>({id:n.id,name:noteName(n)})),t.noteId))}</div>
 ${detailField(t.detail,3)}<div class="taskStepsHeading">${icon('list-checks',16)}Các bước thực hiện</div><div id="steps">${t.steps.map(x=>step(x.text,x.done,x.id)).join('')}</div>
 ${btn('addStep','Thêm bước',icon('plus',16)+'Thêm bước','inlineadd')}</section>`,
 'taskForm',async f=>{
 const form=$('form',panel);
 if(!f.title.trim())return fail('Nhập tên việc.');
 const mins=form.elements.namedItem('minutes');
 if(mins.validity.badInput||!Number.isSafeInteger(Number(f.minutes))||Number(f.minutes)<0)return fail('Nhập số phút nguyên không âm.');
 if((f.date&&!/^\d{4}-\d{2}-\d{2}$/.test(f.date))||(f.time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(f.time)))return fail('Kiểm tra ngày và giờ.');
 if(f.time&&!f.date)return fail('Chọn ngày cho giờ đã nhập.');
 if(f.repeat&&!f.date)return fail('Chọn ngày đầu tiên cho việc lặp lại.');
 if(f.project&&project(f.project)?.archived&&old?.project!==f.project)return fail('Chọn một dự án đang hoạt động.');
 const steps=$$('.step',panel).map(r=>({id:r.dataset.step||uid(),done:$('input',r).checked,text:$('[type=text]',r).value.trim()})).filter(s=>s.text);
 const now=Date.now(),v=old?{...old}:{id:uid(),created:now,order:-now,done:false,deleted:null,doneAt:null,noteId:t.noteId};
 Object.assign(v,{title:f.title.trim(),project:f.project,date:f.date,time:f.time,priority:+f.priority,minutes:+f.minutes,detail:f.detail,updated:now,steps});
 if(old&&(v.date!==old.date||v.time!==old.time))v.dueChanged=now;
 if(f.repeat){v.repeat=f.repeat;v.repeatAnchor=old?.date===v.date&&old.repeat===v.repeat&&old.repeatAnchor||v.date}
 else{delete v.repeat;delete v.repeatAnchor}
 if(v.repeatPristine)v.repeatPristine=false;
 v.noteId=f.noteId||(!n||n.deleted?t.noteId:'');
 const at=old?D.tasks.indexOf(old):D.tasks.length;
 if(at<0)return fail('Việc này đã đổi. Hãy mở lại từ danh sách.');
 panel.setAttribute('aria-busy','true');form.inert=true;
 D.tasks[at]=v;
 try{await persist()}catch{
  if(D.tasks[at]===v){if(old)D.tasks[at]=old;else D.tasks.splice(at,1)}
  if(form.isConnected)fail('Chưa lưu được. Bản nháp vẫn còn, hãy thử lại.');
  return;
 }finally{form.inert=false;panel.removeAttribute('aria-busy')}
 if(!old){S.project='';S.tab='open'}
 if(!form.isConnected)return;
 closePanel(false);
 if(options.returnTo&&project(v.project)){returnToMap(v.project,v.id);return}
 if(S.page==='plan'&&v.date)S.date=v.date;render();toast(old?'Đã lưu thay đổi':'Đã thêm việc');
 },old?'Lưu thay đổi':'Thêm việc',old?ib('deleteTask','Chuyển vào thùng rác','trash-2',old.id,'danger'):'',options.returnTo?()=>returnToMap():null);
 // WebKit can reject the form when an optional date was cleared. Validate
 // required text, numeric bounds and date/time pairing in the submit handler.
 $('form',panel).noValidate=true;
}
function schedule(t,date=t.date||dayKey(),back=null){
 modal('Xếp lịch',`<p class="subject">${esc(t.title)}</p><div class="formGrid">${field('Ngày','date',date,'required','date')}${field('Giờ','time',t.time,'','time')}</div>
 <div class="row">${btn('quickday','Hôm nay','Hôm nay','soft',dayKey())}${btn('quickday','Ngày mai','Ngày mai','soft',addDay(dayKey(),1))}</div>`,'compact',async f=>assign(t,f.date,f.time,back),'Lưu lịch',t.date?btn('unschedule','Bỏ lịch',t.repeat?'Bỏ lịch và tắt lặp':'Bỏ lịch','textBtn',t.id):'',back);
}
function linkForm(l,owner=null){
 modal(l?'Sửa liên kết':'Lưu liên kết',field('Tên','title',l?.title,'autofocus required')+field('Đường dẫn','url',l?.url,'placeholder="https://…" required','url')+selectField('Dự án','project',projects(l?.project||owner,'Chưa phân loại'))+detailField(l?.detail,2),'',async f=>{
 let u;try{u=new URL(f.url)}catch{}
 if(!u||!['https:','http:'].includes(u.protocol)||u.username||u.password)return fail('Dùng địa chỉ web http hoặc https không kèm đăng nhập.');
 if(!f.title.trim())return fail('Nhập tên liên kết.');
 const previous=D.links;
 const link={...(l||{id:uid(),created:Date.now()}),...f,title:f.title.trim(),url:u.href};
 D.links=l?previous.map(x=>x===l?link:x):[link,...previous];
 try{await persist()}catch{D.links=previous;return fail('Chưa lưu được liên kết.')}
 closePanel(false);if(owner){Daily.resources(owner);return}
 S.list='links';go('notes');
 },'Lưu',l?ib('deleteLink','Xoá liên kết','trash-2',l.id,'danger'):'',owner?()=>Daily.resources(owner):null);
}
function projectPicker(){
 const one=(name,id,color)=>btn('chooseProject',name,`<i style="--dot:${color}"></i><span>${esc(name)}</span>${S.project===id?icon('check',17):''}`,'choice',id);
 modal('Dự án',one('Tất cả dự án','','#91accc')+Daily.projectRows(one)+btn('editProject','Tạo dự án',icon('plus')+'Tạo dự án','inlineadd'),'compact');
}
function projectForm(p,chosenSlot=null){
 const layout=Solar.layout(),fromGlobe=panel.open&&panel.classList.contains('planetDialog');
 const slot=p?(layout.assigned.get(p.id)??p.solarSlot??layout.free):chosenSlot??layout.free;
 if(!p&&(layout.slots.has(slot)||!Number.isSafeInteger(slot)||slot<0))return toast('Hành tinh này đã có dự án.');
 const body=slot%8;
 const colors=[Solar.colors[body],'#72aaff','#62d6b1','#ffae77','#b298ff','#ff89ab','#f3ca5c'];
 const back=fromGlobe&&p?()=>observatory.open(p.id):S.page==='system'?null:projectPicker;
 const caption='<div class="solarIdentity"><i style="--bodyColor:'+Solar.colors[body]+'"></i>'+esc(Solar.names[body])+'</div>';
 modal(p?'Sửa dự án':'Dự án mới',caption+field('Tên dự án','name',p?.name,'autofocus required')+'<div class="palette">'+[...new Set([p?.color,...colors].filter(Boolean))].map((c,i)=>`<label style="--dot:${c}"><input type="radio" aria-label="Màu ${c}" name="color" value="${c}" ${!i?'checked':''}>${icon('check')}</label>`).join('')+'</div>','compact',async f=>{
  if(!f.name.trim())return fail('Nhập tên dự án.');
  if(!p&&Solar.layout().slots.has(slot))return fail('Hành tinh này đã có dự án. Chọn hành tinh khác nhé.');
  const i=p?D.projects.indexOf(p):D.projects.length;
  if(i<0)return fail('Hãy mở lại dự án.');
  const v={...(p||{id:uid()}),solarSlot:slot,name:f.name.trim(),color:f.color};
  D.projects[i]=v;
  panel.setAttribute('aria-busy','true');
  try{await persist()}catch{
   if(p)D.projects[i]=p;else D.projects.splice(i,1);
   fail('Chưa lưu được dự án. Hãy thử lại.');return;
  }finally{panel.removeAttribute('aria-busy')}
  closePanel(false);
  if(S.page==='system'&&!v.archived){
   S.planet=v.id;S.solarNew=false;S.emptyPage=null;render();
   if(fromGlobe||chosenSlot!==null)observatory.open(v.id)
  }else{render();projectPicker()}
 },'Lưu','',back);
}
const choice=(a,i,label,id='',secondary='',suffix='')=>btn(a,label,icon(i,18)+'<span>'+esc(label)+(secondary?'<small>'+esc(secondary)+'</small>':'')+'</span>'+suffix,'choice',id);
function creation(){modal('Tạo mới',choice('new','circle-check','Việc mới','','','<kbd>⌘ N</kbd>')+choice('newNote','notebook-pen','Ghi chú')+choice('newLink','link-2','Liên kết')+choice('editProject','folder-plus','Dự án'),'compact')}
function worldsMenu(area){
 if(!['home','focus','system'].includes(area))area=['system','focus'].includes(S.page)?S.page:'home';
 const map=area==='system',options=map?[['cloudbank','Vách tinh vân'],['drift','Biển sao'],['veil','Dải Ngân Hà']]:worlds;
 const active=map?document.body.dataset.field:world(area)[0];
 const tabs='<div class="sceneTabs">'+[['home','Tổng quan'],['system','Dự án'],['focus','Tập trung']].map(([k,t])=>pill(t,area===k,'worldArea',k)).join('')+'</div>';
 modal('Chọn không gian',tabs+(area==='focus'?Daily.sceneChoice():'')+'<div class="worldChoices" data-area="'+area+'">'+options.map(([id,name])=>btn(map?'mapSky':'world',name,`<img src="assets/lumen/${id}-mini.webp" alt=""><b>${name}</b>${id===active?icon('circle-check',21):''}`,id===active?'chosen':'',id,'aria-pressed="'+(id===active)+'"')).join('')+'</div>','wide gallery');
 $('.sceneTabs .active')?.focus({preventScroll:true});
}
function durationMenu(){
 modal('Thời lượng',(freeChoice()?btn('endless','Không giới hạn',icon('infinity',19)+'<span>Không giới hạn</span>'+(openLength()?icon('check',16):''),'infiniteOption'):'')+`<div class="row presets">${[15,25,45,60].map(n=>pill(n+'′',!openLength()&&S.duration===n,'preset',n)).join('')}</div>`+field('Số phút','duration',S.duration,'required min="1" max="180"','number'),'compact',async f=>setDuration(+f.duration),'Áp dụng');
}
function progress(){
 const last=Array.from({length:7},(_,i)=>addDay(dayKey(),i-6)), data=last.map(k=>totals(k));
 const max=Math.max(1,...data.map(x=>x.mins)),mins=data.reduce((a,x)=>a+x.mins,0),done=data.reduce((a,x)=>a+x.finished,0);
 modal('7 ngày qua',`<div class="weekTotal"><strong>${duration(mins)}</strong><span>tập trung · ${done} việc đã hoàn thành</span></div>
 <div class="chart">${last.map((k,i)=>`<div><b>${data[i].mins}</b><div style="height:${Math.max(2,100*data[i].mins/max)}px"></div><small>${k.slice(-2)}/${k.slice(5,7)}</small></div>`).join('')}</div><p class="hint">Số phút tập trung mỗi ngày</p>
 ${Daily.monthReport()}
 ${field('Mục tiêu mỗi ngày (phút)','goal',goalMinutes(),'min="1" max="720" required','number')}`,'',async f=>{D.settings.goal=+f.goal;await persist();closePanel();render()},'Lưu mục tiêu');
}
function settings(){
 const a=D.settings;
 modal('Cài đặt',`<div class="settingsGroup"><p>Giao diện</p><div class="row">${pill('Tối',a.theme!=='light','theme','dark')}${pill('Sáng',a.theme==='light','theme','light')}</div></div>
 ${choice('worlds','images','Không gian', '',world('home')[1]+' · '+world('focus')[1])}
 ${choice('quietSky','sparkles','Chuyển động nền','',a.stillSky?'Đang tắt':'Tự dừng khi cửa sổ bị che',icon(a.stillSky?'circle-dashed':'circle-check',18))}
 ${choice('progress','target','Mục tiêu tập trung','',duration(goalMinutes())+' mỗi ngày')}
 ${Daily.preferences()}
 ${choice('alerts','alarm-clock','Báo khi hết giờ','',a.alerts?'Đang bật khi ứng dụng mở':'Đang tắt')}
 <hr>${choice('projects','folder','Quản lý dự án')}${choice('trash','trash-2','Thùng rác','',D.tasks.concat(D.notes).filter(x=>x.deleted).length+' mục')}
 ${Daily.backupChoice()}
 ${choice('backup','download','Sao lưu ra tệp')}${choice('restore','upload','Khôi phục từ tệp')}
 <hr>${choice('shortcuts','keyboard','Phím tắt','','','<kbd>⌘ /</kbd>')}${choice('credits','orbit','Giới thiệu ứng dụng','',productVersion+' · Dữ liệu trên Mac')}`,'compact settings');
}
function trash(){
 const deleted=[...D.tasks,...D.notes].filter(x=>x.deleted).sort((a,b)=>b.deleted-a.deleted);
 modal('Thùng rác',deleted.map(x=>choice('recover',x.steps?'list-checks':'file-text',x.steps?x.title:noteName(x),x.id,'Khôi phục '+(x.steps?'việc':'ghi chú')+' · '+stamp(x.deleted),icon('archive-restore',17))).join('')||empty('trash-2','Thùng rác trống'),'recycle');
}
function palette(){
 modal('Tìm kiếm',`<label class="searchField">${icon('search')}<input type="search" autofocus placeholder="Tìm dự án, việc, ghi chú hoặc lệnh…" aria-label="Tìm" id="query"></label><div id="matches"></div>`,'paletteDialog');
 matches('');
}
function matches(q){
 const query=fold(q.trim()),test=v=>fold(v).includes(query);
 const actions=[['dayDesk','calendar-clock','Việc hôm nay'],['projects','folder','Quản lý dự án'],['new','plus','Thêm việc'],['newNote','notebook-pen','Viết ghi chú'],['worlds','images','Đổi không gian'],['go','notebook-text','Mở sổ tay','notes'],['atlas','network','Chòm sao ghi chú'],['go','scan','Tập trung','focus'],['go','calendar-days','Mở lịch','plan'],['go','orbit','Quỹ đạo dự án','system'],['cruise','satellite','Bay quanh Hệ Mặt Trời'],['settings','settings-2','Cài đặt'],['shortcuts','keyboard','Phím tắt'],['trash','trash-2','Thùng rác']].filter(a=>test(a[2])).map(a=>choice(...a));
 const worldsFound=query?Daily.findProjects(test):[];
 const tasks=live(D.tasks).filter(t=>test(t.title+' '+t.detail)).sort(sorter).map(t=>choice('edit',t.done?'circle-check':'circle-dashed',t.title,t.id,'Việc · '+(when(t)||'Chưa lên lịch')));
 const notes=notesSorted().filter(n=>test(n.title+' '+n.text)).map(n=>choice('note','file-text',noteName(n),n.id,'Ghi chú'));
 const links=D.links.filter(l=>test(l.title+' '+l.url)).map(l=>choice('editLink','link',l.title,l.id,'Liên kết'));
 $('#matches').innerHTML=(query?[...worldsFound,...tasks,...notes,...links,...actions]:[...actions,...tasks.slice(0,3),...notes.slice(0,3)]).join('')||empty('search','Không có kết quả');
 $('#matches button')?.classList.add('highlight');
}
