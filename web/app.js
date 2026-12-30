'use strict';
let pendingWrite=0,writing=false;
function saveError(){
 const box=$('#error');box.hidden=false;
 box.innerHTML='Chưa lưu được thay đổi. Hãy giữ cửa sổ này mở. '+btn('retry','Thử lưu lại','Thử lưu lại');
}
async function persist(){
 clearTimeout(pendingWrite);pendingWrite=0;
 try{await Vault.save();Daily.reconcile();$('#error').hidden=true;if(!pendingWrite&&$('#saved'))$('#saved').textContent='Đã lưu trên Mac';return true}
 catch(e){saveError();throw e}
}
function queueNote(){
 $('#saved').textContent='Đang lưu…';
 clearTimeout(pendingWrite);pendingWrite=setTimeout(()=>persist().catch(()=>{}),240);
}
window.orbitFlush=async()=>{if(pendingWrite)await persist();await Vault.flush();await Daily.flush();return true};
function go(page){
 if(page==='focus'&&Mission.active())page='mission';
 if(panel.open)closePanel(false);S.page=page;S.zen=false;S.reading=false;render(true);
}
function openNote(id){
 S.noteId=id;S.reading=true;S.list='notes';if(panel.open)closePanel(false);
 if(S.page!=='notes'||S.folder&&S.folder!==note(id)?.folder||S.query&&!fold(note(id).title+' '+note(id).text).includes(fold(S.query))){S.folder='';S.query=''}
 const st=$('#entries')?.scrollTop||0;
 S.page='notes';S.zen=false;render();$('#entries').scrollTop=st;window.scrollTo(0,0);
}
async function addNote(){
 const now=Date.now(),n={id:uid(),title:'',text:'',folder:S.folder,pinned:false,created:now,updated:now,deleted:null,images:[]};
 D.notes.unshift(n);S.query='';await persist();openNote(n.id);$('#noteTitle').focus();
}
async function assign(t,date,time,back){
 if(time&&!date)return fail('Chọn ngày cho giờ đã nhập.');
 const old={...t};
 Object.assign(t,{date,time,updated:Date.now(),dueChanged:Date.now()});
 if(t.repeatPristine)t.repeatPristine=false;
 if(t.repeat&&date!==old.date){
  if(date)t.repeatAnchor=date;else{delete t.repeat;delete t.repeatAnchor}
 }
 try{await persist()}catch{Object.assign(t,old);throw Error('schedule')}
 closePanel(false);if(S.page==='plan'&&date)S.date=date;render();
 if(back){back();return}
 toast(date?'Đã xếp vào '+shortDate(date).toLowerCase():old.repeat?'Đã bỏ lịch và tắt lặp':'Đã bỏ lịch',async()=>{
  if(task(t.id)!==t||t.date!==date||t.time!==time)return;
  for(const k of ['date','time','repeat','repeatAnchor','repeatPristine','dueChanged'])if(k in old)t[k]=old[k];else delete t[k];
  t.updated=Date.now();await persist();render()
 });
}
const mutations=new Set();
async function setComplete(t,done){
 if(!t||t.deleted||mutations.has(t.id))throw Error('busy');
 mutations.add(t.id);const change=Recurrence.apply(t,done);
 try{await persist();return change}
 catch(e){change.rollback();throw e}
 finally{mutations.delete(t.id)}
}
async function check(t){
 if(!t||mutations.has(t.id))return;
 if(Mission.active()&&D.timer.taskId===t.id&&!t.done){go('mission');return actions.flightComplete()}
 const done=!t.done,change=await setComplete(t,done);
 render();toast(Daily.nextLabel(t,change),async()=>{
  if(task(t.id)===t&&t.done===done){await setComplete(t,!done);render()}
 });
}
async function remove(x){
 if(x.repeatPristine)x.repeatPristine=false;x.deleted=Date.now();await persist();closePanel(false);S.reading=false;render();
 toast('Đã chuyển vào Thùng rác',async()=>{x.deleted=null;await persist();render()});
}
async function setDuration(n){
 if(D.timer)return;
 if(n===0&&freeChoice()){S.freeTimed=false;closePanel(false);render();return}
 if(!Number.isInteger(n)||n<1||n>180)return fail('Nhập số phút từ 1 đến 180.');
 S.duration=n;if(freeChoice())S.freeTimed=true;
 D.settings.duration=n;await persist();closePanel();render();
}
let timerWriting=false;
async function start(id=''){
 if(timerWriting||Mission.writing)return;
 if(D.timer)return go('focus');
 const selected=id?task(id):S.page==='focus'&&task(S.focusId);
 if(id&&(!selected||selected.deleted||selected.done))return;
 const t=selected&&!selected.deleted&&!selected.done?selected:null,now=Date.now(),total=S.duration*60;
 const next=!t&&!S.freeTimed?FocusClock.create(now):{projectId:t?.project||'',taskId:t?.id||'',title:t?.title||'Tập trung tự do',started:now,total,until:now+total*1000,left:total};
 D.timer=next;timerWriting=true;
 try{await persist()}
 catch(e){if(D.timer===next)D.timer=null;throw e}
 finally{timerWriting=false}
 if(D.timer!==next)return;
 if(FocusClock.flight(next))FreeFlight.launch(next);
 go('focus');
}
async function pause(){
 const t=D.timer;if(!t||timerWriting)return;
 if(t.mode==='mission')return actions.flightPause();
 if(!FocusClock.endless(t)&&t.until&&remaining(t)===0)return endTimer(true,true);
 const next=FocusClock.endless(t)?FocusClock.toggle(t):{...t};
 if(!FocusClock.endless(t)){
  if(t.until){next.held=Math.max(0,t.until-Date.now());next.left=Math.ceil(next.held/1000);next.until=null}
  else{next.until=Date.now()+(t.held??t.left*1000);delete next.held}
 }
 D.timer=next;timerWriting=true;
 try{await persist()}
 catch(e){if(D.timer===next)D.timer=t;throw e}
 finally{timerWriting=false}
 if(D.timer!==next)return;
 if(FocusClock.flight(next)&&S.page==='focus')FreeFlight.refresh();
 else render();
}
async function endTimer(log=true,auto=false,complete=false){
 const t=D.timer;if(!t)return;
 if(timerWriting||t.mode==='mission'&&Mission.writing||auto&&FocusClock.endless(t))return;
 const record=log?FocusClock.entry(t,Date.now(),auto):null,elapsed=record?.seconds||0;
 const linked=task(t.taskId),length=D.sessions.length;
 timerWriting=true;D.timer=null;if(record)D.sessions.push(record);
 try{
  if(complete&&linked&&!linked.deleted&&!linked.done)await setComplete(linked,true);
  else await persist();
 }catch(e){D.timer=t;D.sessions.splice(length);throw e}
 finally{timerWriting=false}
 if(!auto||panel.classList.contains('stopDialog'))closePanel(false);S.zen=false;S.focusId='';S.freeTimed=false;S.duration=D.settings.duration||25;
 if(auto&&D.settings.alerts&&window.Notification?.permission==='granted')try{new Notification('Đã hết giờ tập trung',{body:duration(t.total/60)+' đã được ghi lại.'})}catch{}
 if(t.mode==='mission'&&Mission.settle(t,{log,auto,complete,elapsed}))return;
 if(!panel.open&&S.page!=='notes')render();
 else if(panel.open&&S.page!=='notes')refreshOnClose=true;
 Motion.tick(true);
 toast(auto?'Đã hoàn tất phiên '+duration(t.total/60):log&&elapsed?'Đã lưu phiên tập trung':'Đã dừng đồng hồ');
}
function askStop(){
 const t=D.timer;if(!t)return;
 const spent=FocusClock.spent(t);
 modal('Kết thúc phiên?',`<p class="subject">${esc(t.title)}</p><p class="hint">Thời gian tập trung · ${FocusClock.format(spent)}</p>`+(t.taskId&&task(t.taskId)&&!task(t.taskId).deleted?'<label class="complete"><input type="checkbox" name="complete"> Đánh dấu việc đã xong</label>':''),'compact stopDialog',f=>endTimer(true,false,!!f.complete),'Kết thúc',btn('cancelTimer','Huỷ phiên, không lưu','Bỏ phiên','textBtn danger'));
}
let refreshOnClose=false;
async function tick(){
 if(window.orbitHasPendingSeed||!document.body.dataset.page)return;
 if(!FocusClock.endless(D.timer)&&D.timer?.until&&remaining(D.timer)===0){await endTimer(true,true);return}
 if(dayKey()!==S.day&&!panel.open&&!TaskTrash.opening()){if(S.date===S.day)S.date=dayKey();S.day=dayKey();if(S.page!=='notes')render()}
 Daily.tick();window.FocusScene?.tick();Mission.tick();
 Motion.tick();
}
function safeTimer(t){
 if(FocusClock.endless(t))return FocusClock.valid(t);
 return t&&Number.isInteger(t.total)&&t.total>=1&&t.total<=10800&&Number.isInteger(t.left)&&t.left>=0&&t.left<=t.total&&(t.until===null||Number.isSafeInteger(t.until)&&t.until>0)&&Number.isSafeInteger(t.started)&&t.started>0&&typeof t.title==='string'&&typeof t.taskId==='string';
}
function boot(){
 if(D.timer&&!safeTimer(D.timer))D.timer=null;
 const m=D.settings.duration;S.duration=Number.isInteger(m)&&m>0&&m<=180?m:25;
 Object.assign(S,{emptyPage:null,solarNew:false,solarPage:0,page:window.orbitStartOnMap?'system':'home',tab:'open',project:'',folder:'',query:'',focusId:D.timer?.taskId||'',freeTimed:false,noteId:'',date:dayKey(),zen:false});
 Mission.reset();
 if(Mission.active())S.page='mission';
 else if(FocusClock.flight(D.timer))S.page='focus';
 render(true);Daily.reconcile(true);
}
const actions={
 ...Daily.actions,...WorkspaceCommands.actions,...Mission.actions,...FreeFlight.actions,
 worldArea:id=>worldsMenu(id),
 mapSky:async id=>{if(!['drift','veil','cloudbank'].includes(id))return;D.settings.mapSky=id;await persist();closePanel(false);document.body.dataset.field=id},
 quietSky:async()=>{D.settings.stillSky=!D.settings.stillSky;await persist();render();settings()},

 go,cruise:()=>{if(panel.open)closePanel(false);if(S.page!=='system')go('system');orbital.cruise()},viewPlanet:id=>observatory.open(id),orbitView:()=>orbital.travel(),orbitReset:()=>orbital.reset(),orbitMotion:()=>orbital.toggle(),orbitSpeed:()=>orbital.speed(),orbitExpand:()=>orbital.expand(),planet:(id,el)=>{
  selectPlanet(id);
  if(el?.classList.contains('planet'))observatory.open(id);
 },projectNew:id=>S.page==='system'?enterPlanet():taskForm(null,null,id),
 showProject:id=>{S.project=id;S.tab='open';go('home');$('#queue').scrollIntoView({block:'start'})},
 mapPage:changeSystem,emptyPlanet:(id,el)=>projectForm(null,Number(el.dataset.slot)),
 create:creation,search:palette,settings,trash,projects:projectPicker,worlds:worldsMenu,progress,duration:durationMenu,start,pause,stop:askStop,
 close:()=>{if(panel.getAttribute('aria-busy')==='true')return;closePanel();if(refreshOnClose){render();refreshOnClose=false}},retry:persist,
 dismiss:()=>{$('#toast').hidden=true;undoAction=null},
 undo:async()=>{const fn=undoAction;actions.dismiss();if(fn)await fn()},
 new:()=>S.page==='system'?enterPlanet():taskForm(null,null,null),edit:id=>taskForm(task(id)),check:(id,el)=>{if(el&&!task(id).done)Motion.celebrate(el.getBoundingClientRect());return check(task(id))},
 filter:id=>{S.tab=id;$('#queue').innerHTML=queue();showView($('.tasklist'))},
 schedule:id=>schedule(task(id)),place:id=>schedule(task(id),S.date),quickday:id=>{$('[name=date]',panel).value=id},
 unschedule:id=>assign(task(id),'',''),unscheduled:()=>modal('Chưa lên lịch',live(D.tasks).filter(t=>!t.date&&!t.done).map(t=>choice('place','calendar-plus',t.title,t.id)).join('')),
 newNote:addNote,note:openNote,openNote:openNote,fromNote:id=>taskForm(null,note(id)),
 backNotes:()=>{S.reading=false;render()},...Notebook.actions,
 newLink:()=>linkForm(),editLink:id=>linkForm(by(D.links,id)),
 deleteLink:async id=>{const i=D.links.findIndex(x=>x.id===id);const [l]=D.links.splice(i,1);await persist();closePanel();render();toast('Đã xoá liên kết',async()=>{D.links.splice(i,0,l);await persist();render()})},
 pin:async id=>{const n=note(id);n.pinned=!n.pinned;await persist();render()},
 deleteNote:id=>remove(note(id)),deleteTask:id=>TaskTrash.ask(id),
 recover:async id=>{const x=task(id)?.deleted?task(id):note(id);if(!x?.deleted)return;
  if(x===task(id)){if(!await TaskTrash.recover(x))return}
  else{const stamp=x.deleted;x.deleted=null;try{await persist()}catch(e){x.deleted=stamp;throw e}}
  render();trash();toast('Đã khôi phục')},
 newFolder:()=>modal('Thư mục mới',field('Tên thư mục','name','','autofocus required'),'compact',async f=>{if(!f.name.trim())return fail('Nhập tên thư mục.');S.folder=uid();D.folders.push({id:S.folder,name:f.name.trim()});await persist();S.query='';closePanel();render()},'Tạo'),
 chooseProject:id=>{S.project=id;go('home')},editProject:id=>projectForm(project(id)),
 addStep:()=>{$('#steps').insertAdjacentHTML('beforeend',step());$('.step:last-child input[type=text]').focus()},
 dropStep:(id,el)=>el.closest('.step').remove(),
 photo:()=>$('#photo').click(),image:id=>{const img=by(note(S.noteId).images,id);modal('Ảnh đính kèm','<img class="preview" alt="'+esc(img.name)+'" src="'+esc(img.data)+'">','imageView')},
 removeImage:async id=>{const n=note(S.noteId),i=n.images.findIndex(v=>v.id===id),[img]=n.images.splice(i,1);await persist();render();toast('Đã gỡ ảnh',async()=>{n.images.splice(i,0,img);await persist();render()})},
 ...Planner.actions,
 world:async id=>{if(!worlds.some(w=>w[0]===id))return;D.settings.world=id;const area=$('.worldChoices',panel)?.dataset.area||S.page;D.settings[area==='focus'?'focusSky':'homeSky']=id;if(area==='focus')D.settings.focusPlanet=false;await persist();closePanel(false);render();if(Motion.allowed()&&$('.worldName'))Motion.enter($('.worldName'))},
 theme:async id=>{D.settings.theme=id;await persist();render();settings()},
 alerts:async()=>{if(!D.settings.alerts&&(!window.Notification||await Notification.requestPermission()!=='granted'))return fail('Thông báo chưa được cấp quyền trong Cài đặt hệ thống.');D.settings.alerts=!D.settings.alerts;await persist();settings()},
 backup:async()=>{await window.orbitFlush();await Vault.backup();if(!window.orbitHost)toast('Đã tạo bản sao lưu')},
 restore:()=>$('#backupInput').click(),
 taskFocus:id=>{if(D.timer){go('focus');return toast('Hãy kết thúc phiên hiện tại trước khi đổi việc.')}S.focusId=id;const m=task(id).minutes;if(Number.isInteger(m)&&m>0&&m<=180)S.duration=m;go('focus')},
 endless:()=>setDuration(0),preset:id=>setDuration(+id),cancelTimer:()=>endTimer(false),zen:()=>{S.zen=!S.zen;render(true)}
};
function handle(e){
 if(e instanceof Error&&$('#error').hidden)fail('Thao tác chưa hoàn tất. Vui lòng thử lại.');
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('button[data-a]');if(!el||window.orbitHasPendingSeed||panel.getAttribute('aria-busy')==='true')return;
 const {a,id}=el.dataset;
 if(typeof actions[a]!=='function')return;
 try{await actions[a](id,el)}catch(err){handle(err)}
});
panel.addEventListener('submit',async e=>{
 e.preventDefault();if(!submit||writing)return;
 writing=true;try{await submit(Object.fromEntries(new FormData(e.target)))}catch(err){handle(err)}finally{writing=false}
});
panel.addEventListener('cancel',e=>{e.preventDefault();actions.close()});
panel.addEventListener('click',e=>{
 if(e.target!==panel)return;const r=panel.getBoundingClientRect();
 if((e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)&&!submit)actions.close();
});
document.addEventListener('input',e=>{
 const el=e.target;
 if(panel.open&&panel.contains(el)&&$('.validation',panel))$('.validation',panel).hidden=true;
 if(e.isComposing&&(el.id==='query'||el.id==='noteSearch'))return;
 if(el.id==='query')matches(el.value);
 if(el.id==='noteTitle'||el.id==='noteBody'){
  const n=note(S.noteId);n[el.id==='noteTitle'?'title':'text']=el.value;n.updated=Date.now();
  Notebook.edited(n);
  queueNote();
 }
 if(el.id==='noteSearch'){
  S.query=el.value;const end=el.selectionStart;render();$('#noteSearch').focus();$('#noteSearch').setSelectionRange(end,end);
 }
});
// A composing Vietnamese search must keep its native field until the text
// service commits the marked syllable. Some WebKit builds skip the final input.
document.addEventListener('compositionend',e=>{
 const field=e.target;
 if(!['noteSearch','starFilter','pairFilter','query'].includes(field.id))return;
 queueMicrotask(()=>{if(field.isConnected)field.dispatchEvent(new Event('input',{bubbles:true}))});
});
document.addEventListener('change',async e=>{
 const el=e.target;
 try{
 if(el.id==='focusTask'){S.focusId=el.value;S.freeTimed=false;const m=task(el.value)?.minutes;if(m&&Number.isInteger(m)&&m<=180)S.duration=m;render()}
 if(el.id==='folder'){S.folder=el.value;S.query='';render()}
 if(el.id==='noteFolder'){const n=note(S.noteId);n.folder=el.value;n.updated=Date.now();S.folder='';await persist();render()}
 if(el.id==='photo'&&el.files.length){
  const n=note(S.noteId),f=el.files[0];el.value='';
  if(!/^image\/(png|jpeg|gif|webp)$/.test(f.type)||f.size>8*1024*1024)return toast('Chọn ảnh JPG, PNG, GIF hoặc WebP dưới 8 MB.');
  const data=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f)});
  const img=new Image();img.src=data;await img.decode();
  n.images.push({id:uid(),name:f.name,data});n.updated=Date.now();await persist();render();
 }
 if(el.id==='backupInput'&&el.files.length){
  const file=el.files[0];el.value='';
  modal('Khôi phục dữ liệu?',`<p class="subject">${esc(file.name)}</p><p class="hint">Tệp này sẽ thay thế toàn bộ dữ liệu trong ứng dụng. Hãy sao lưu dữ liệu hiện tại trước khi tiếp tục.</p>`,'compact',async()=>{
   try{await window.orbitFlush();await Vault.restore(file);closePanel(false);toast('Đã khôi phục dữ liệu')}catch{fail('Không thể khôi phục. Kiểm tra lại tệp sao lưu.')}},'Thay thế',ib('backup','Sao lưu dữ liệu hiện tại','download'));
 }
 }catch(err){handle(err)}
});
window.addEventListener('keydown',e=>{
 if(e.isComposing||window.orbitHasPendingSeed||panel.getAttribute('aria-busy')==='true')return;
 const key=e.key.toLowerCase();
 if((e.metaKey||e.ctrlKey)&&!e.altKey&&!e.shiftKey&&['k','n',','].includes(key)){
 e.preventDefault();if(panel.open&&submit)return;
 if(key==='k')palette();if(key==='n'){if(S.page==='notes'){if(S.list==='links')actions.newLink();else actions.newNote().catch(handle)}else actions.new()}if(key===',')settings();return}
 if(key==='escape'&&!panel.open&&orbital.expanded){orbital.expand();return}
 if(key==='escape'&&!panel.open&&S.zen){actions.zen();return}
 if(e.target.id==='noteTitle'&&key==='enter'){e.preventDefault();($('#noteBody').hidden?$('#notePreview'):$('#noteBody')).focus()}
 if(e.target.id==='query'&&['arrowup','arrowdown','enter'].includes(key)){
  e.preventDefault();const entries=$$('#matches button');if(!entries.length)return;const curr=$('#matches .highlight');
  if(key==='enter'){curr?.click();return}
  curr?.classList.remove('highlight');const next=entries[(entries.indexOf(curr)+(key==='arrowdown'?1:-1)+entries.length)%entries.length];next.classList.add('highlight');next.scrollIntoView({block:'nearest'});
 }
});
document.addEventListener('orbit-visibility',()=>{
 if(sceneHidden()){if(pendingWrite)persist().catch(handle)}
 else{tick().catch(handle);Daily.reconcile(true)}
});
window.addEventListener('orbit-restored',boot);
window.addEventListener('orbit-file-saved',()=>{closePanel(false);toast('Đã lưu bản sao trên máy')});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&pendingWrite)persist().catch(()=>{});else if(!document.hidden){Daily.refresh(true);tick().catch(handle)}});
window.orbitReady=Vault.ready.then(()=>{
 if(!window.orbitHasPendingSeed)boot();
 else window.addEventListener('orbit-seed-ready',()=>Daily.reconcile(true),{once:true});
 setInterval(()=>{if(!sceneHidden()||D.timer?.until)tick().catch(handle)},1000);
 return true;
}).catch(e=>{main.innerHTML=empty('triangle-alert','Không mở được kho dữ liệu','Hãy đóng các cửa sổ khác của ứng dụng rồi mở lại.');throw e});
window.addEventListener('scroll',()=>document.body.classList.toggle('scrolled',scrollY>26),{passive:true});
