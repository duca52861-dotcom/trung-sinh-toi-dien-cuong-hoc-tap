'use strict';
// The task and any linked clock are one transaction. A failure puts the
// original task object and its running deadline back in place.
const TaskTrash=(()=>{
 let dialog=null;
 const opening=()=>!!dialog?.open;
 const announce=()=>document.dispatchEvent(new Event('orbit-trash-dialog'));
 async function move(t){
  if(!t||t.deleted||task(t.id)!==t||mutations.has(t.id)||timerWriting||Mission.writing)throw Error('busy');
  const saved={...t},stamp=Date.now(),linked=D.timer?.taskId===t.id?D.timer:null;
  const record=linked?FocusClock.entry(linked,stamp):null;
  mutations.add(t.id);timerWriting=true;
  t.deleted=t.updated=stamp;if(t.repeatPristine)t.repeatPristine=false;
  if(linked)D.timer=null;
  if(record)D.sessions.push(record);
  try{await persist()}
  catch(e){
   Object.assign(t,saved);
   if(linked)D.timer=linked;
   if(record){const i=D.sessions.indexOf(record);if(i>=0)D.sessions.splice(i,1)}
   throw e;
  }finally{mutations.delete(t.id);timerWriting=false}
  if(S.focusId===t.id)S.focusId='';
  if(linked){S.zen=false;S.duration=D.settings.duration||25;S.freeTimed=false}
  Mission.forget(t.id);
  return {t,stamp,record,linked,undo:()=>recover(t,stamp)};
 }
 async function recover(t,stamp=t?.deleted){
  if(!stamp||task(t.id)!==t||t.deleted!==stamp||mutations.has(t.id))return false;
  const before=t.updated;mutations.add(t.id);t.deleted=null;t.updated=Date.now();
  try{await persist();return true}
  catch(e){t.deleted=stamp;t.updated=before;throw e}
  finally{mutations.delete(t.id)}
 }
 function done(result){
  const {t,record,undo}=result;
  if(panel.open)closePanel(false);
  if(S.page==='mission'){S.planet=t.project;go('system')}
  else render();
  toast(record?'Đã xóa nhiệm vụ và lưu thời gian tập trung.':'Đã chuyển nhiệm vụ vào Thùng rác.',async()=>{
   if(await undo()){render();toast('Đã khôi phục nhiệm vụ.')}
  });
 }
 function ask(id,onSuccess=done){
  const t=task(id);if(!t||t.deleted||opening()||mutations.has(id)||timerWriting||Mission.writing)return;
  const active=D.timer?.taskId===id;
  const box=document.createElement('dialog');box.className='compact taskRemoval';dialog=box;
  box.setAttribute('aria-labelledby','removeTitle');box.setAttribute('aria-describedby','removeDetail');
  box.innerHTML=`<div class="dialogTop"><h2 id="removeTitle">Xóa nhiệm vụ?</h2><button class="ib close" type="button" aria-label="Đóng">${icon('x',18)}</button></div>
   <form><div class="dialogBody"><p class="subject">${esc(t.title)}</p>
    <p id="removeDetail" class="hint">${active?'Phiên này sẽ kết thúc. Thời gian đã tập trung sẽ được lưu. ':''}Bạn có thể khôi phục nhiệm vụ trong Cài đặt → Thùng rác.</p>
    <div class="validation" role="alert" hidden></div>
   </div><div class="dialogFoot"><div class="row">
    <button type="button" autofocus class="ghost keepTask">Hủy</button>
    <button type="submit" class="primary confirmRemoval">${icon('trash-2',16)}Xóa nhiệm vụ</button>
   </div></div></form>`;
  function close(){
   if(box.open)box.close();box.remove();if(dialog===box)dialog=null;announce();
  }
  box.addEventListener('keydown',e=>e.stopPropagation());
  box.addEventListener('cancel',e=>{e.preventDefault();if(!box.hasAttribute('aria-busy'))close()});
  for(const b of $$('button[type=button]',box))b.onclick=()=>{if(!box.hasAttribute('aria-busy'))close()};
  box.addEventListener('submit',async e=>{
   e.preventDefault();if(box.hasAttribute('aria-busy'))return;
   box.setAttribute('aria-busy','true');$('form',box).inert=true;
   let result;
   try{result=await move(t)}
   catch{
    const error=$('.validation',box);
    error.textContent='Chưa xóa được nhiệm vụ. Hãy thử lại.';error.hidden=false;
    $('form',box).inert=false;box.removeAttribute('aria-busy');return;
   }
   close();onSuccess(result);
  });
  document.body.append(box);box.showModal();$('.keepTask',box).focus({preventScroll:true});announce();
 }
 return {ask,recover,opening};
})();
