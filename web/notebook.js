'use strict';
/*
 * Orbit notebooks are still plain, portable text. The editor uses the system
 * text control, including IME, selection, native undo, dictation and paste.
 * Preview constructs only a short allowlist of elements from escaped text.
 */
window.Notebook=(()=>{
 Object.assign(glyphs,{
  network:'<path d="M5 7l6 10m2 0 6-11M6 5l11-1M4 8l-1 9m9 2 6 1"/><circle cx="4" cy="5" r="2.4"/><circle cx="20" cy="4" r="2.4"/><circle cx="12" cy="19" r="2.5"/><circle cx="20" cy="20" r="1.6"/><circle cx="3" cy="19" r="1.5"/>',
  bold:'<path d="M6 4h7a4 4 0 0 1 0 8H6zm7 8h1a4 4 0 0 1 0 8H6v-8" stroke-width="2.7"/>',
  italic:'<path d="M10 4h9M5 20h9M14.5 4l-5 16" stroke-width="2"/>',
  heading:'<path d="M4 5v14M15 5v14M4 12h11M18 13l2-1v7"/>',
  pointlist:'<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.2M3 12h.2M3 18h.2" stroke-width="3"/>',
  eye:'<path d="M2 12C4.4 7.5 7.6 5 12 5s7.6 2.5 10 7c-2.4 4.5-5.6 7-10 7S4.4 16.5 2 12Z"/><circle cx="12" cy="12" r="3.4"/>',
  quote:'<path d="M4 14c0-5 1-8 7-9-3 2-4 4-4 6h3v7H4ZM14 14c0-5 1-8 7-9-3 2-4 4-4 6h3v7h-6Z"/>',
  code:'<path d="m7 8-5 4 5 4m10-8 5 4-5 4m-4-12-2 16"/>'
 });
 const verbs=[
  ['heading','Tiêu đề mục','heading'],['bold','In đậm (⌘B)','bold'],['italic','In nghiêng (⌘I)','italic'],
  ['check','Danh sách kiểm tra (⇧⌘7)','list-checks'],['list','Gạch đầu dòng','pointlist'],['quote','Trích dẫn','quote'],['code','Mã','code']
 ];
 const marks={heading:'## ',check:'- [ ] ',list:'- ',quote:'> '};
 const listMark=/^(\s*)([-*] \[[ xX]\] |[-*] |\d{1,6}\. |> )/;
 const checklist=/^(\s*)[-*] \[([ xX])\](?: |$)(.*)$/;
 let atlasPage=0,selection='',reading='',writing='',limit=100,cursor,atlasQuery='';
 const same=(a,b)=>a&&b&&a.id!==b.id&&!!(a.relatedNoteIds?.includes(b.id)||b.relatedNoteIds?.includes(a.id));
 const linked=(n,ns=live(D.notes))=>ns.filter(a=>same(n,a));
 const iconName=n=>n.pinned?'pin':n.images.length?'image':'file-text';
 const excerpt=(text,limit)=>text.slice(0,limit).replace(/^\s*(?:#{1,3} |> |[-*] \[[ xX]\] |[-*] )/gm,'')
  .replace(/\[([^\]\n]{1,180})\]\(https?:\/\/[^\s()]{1,1000}\)/gi,'$1')
  .replace(/(\*\*|\*|\x60)([^*\x60\n]+)\1/g,'$2').trim();
 const firstBody=n=>excerpt(n.text,160).replace(/\s+/g,' ')||'Chưa có nội dung';
 function noteRow(v,n){
  return btn('note',noteName(v),`<strong>${icon(iconName(v),14)}<span>${esc(noteName(v))}</span></strong><small><time>${stamp(v.updated)}</time><span>${esc(firstBody(v))}</span></small>`,'entry '+(n===v?'current':''),v.id,'aria-pressed="'+(n===v)+'"');
 }
 function wordInfo(n){
  const words=n.text.match(/\S+/gu)?.length||0;
  const boxes=n.text.match(/^\s*[-*] \[[ xX]\](?: |$)/gm)||[];
  const check=boxes.length?' · '+boxes.filter(k=>/\[[xX]\]/.test(k)).length+'/'+boxes.length+' mục':'';
  return words.toLocaleString('vi-VN')+' từ'+check;
 }
 function edited(n){
  const row=$('.entry.current');
  if(row){
   $('strong span',row).textContent=noteName(n);$('small span',row).textContent=firstBody(n);
   $('time',row).textContent='Hôm nay';row.title=noteName(n);row.setAttribute('aria-label',row.title);
  }
  const meter=$('#wordInfo');
  if(meter)meter.textContent=wordInfo(n);
 }
 function panelHead(){
  const link=S.list==='links';
  const actions=ib('trash','Thùng rác','trash-2','','binBtn',17)+btn(link?'newLink':'newNote',link?'Lưu liên kết':'Viết ghi chú',icon('plus')+(link?'Lưu liên kết':'Viết ghi chú'),'primary');
  const tabs=[['notes','Ghi chú','notebook-text'],['links','Liên kết','link-2'],['atlas','Chòm sao','network']];
  return `<div class="pageArt spiralArt" aria-hidden="true"></div><span aria-hidden="true" class="inkMeteor"></span><div class="pageTitle chapterName">
   <div class="chapterTitle"><h1>Sổ tay</h1><div class="tabs shelf">${tabs.map(([k,t,g])=>btn('shelf',t,icon(g,15)+t,'segment'+(S.list===k?' active':''),k,'aria-pressed="'+(S.list===k)+'"')).join('')}</div></div>
   <div class="row">${actions}</div></div>`;
 }
 function journal(){
  const link=S.list==='links',atlas=S.list==='atlas';
  if(link||atlas){
   return '<div class="width sub chapter journal">'+panelHead()+(link?bookmarks():constellation())+'</div>';
  }
  const q=fold(S.query);
  const ns=notesSorted().filter(n=>(!S.folder||n.folder===S.folder)&&(!q||fold(n.title+' '+n.text).includes(q)));
  const n=by(ns,S.noteId)||ns[0];S.noteId=n?.id||'';
  const stop=Math.max(limit,n?ns.indexOf(n)+1:0);
  const rows=ns.slice(0,stop).map(v=>noteRow(v,n)).join('');
  const extra=ns.length>stop?btn('moreNotes','Xem thêm ghi chú','Xem thêm '+Math.min(100,ns.length-stop)+' ghi chú','inlineadd'):''; 
  return `<div class="width sub chapter journal">${panelHead()}
   <div class="notebook ${S.reading?'reading':''}"><section class="surface catalogue">
   <div class="row filters"><select id="folder" aria-label="Lọc theo thư mục"><option value="">Tất cả thư mục</option>${opt(D.folders,S.folder)}</select>${ib('newFolder','Tạo thư mục','folder-plus')}</div>
   <label class="searchField">${icon('search',16)}<input placeholder="Tìm ghi chú" type="search" id="noteSearch" value="${esc(S.query)}" aria-label="Tìm ghi chú"></label>
   <div id="entries">${rows||empty('notebook-pen','Không có ghi chú',q?'Thử một từ khác.':'Thêm ghi chú để bắt đầu.')}${extra}</div>
   </section><section class="surface paper">${n?editor(n):empty('notebook-text',q?'Không có kết quả':'Trang mới','',btn('newNote','Viết ghi chú','Viết ghi chú','soft'))}</section></div></div>`;
 }
 function bookmarks(){
  return `<section class="surface bookmarks">${D.links.map(l=>`<div class="bookmark"><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${icon('link',20)}<div><strong>${esc(l.title)}</strong><small>${esc(new URL(l.url).hostname)} · ${esc(project(l.project)?.name||'Chung')}</small>${l.detail?'<p>'+esc(l.detail)+'</p>':''}</div>${icon('arrow-up-right',16)}</a>${ib('editLink','Sửa liên kết','pencil',l.id)}</div>`).join('')||empty('link-2','Chưa có liên kết','Lưu những trang thường mở vào cùng một chỗ.',btn('newLink','Lưu liên kết','Lưu liên kết','soft'))}</section>`;
 }
 function editor(n){
  const tasks=live(D.tasks).filter(t=>t.noteId===n.id),peers=linked(n);
  const read=reading===n.id,zen=writing===n.id;
  const tools=verbs.map(([id,title,g])=>ib('formatNote',title,g,id,'format',16)).join('');
  const toggle=btn('readNote',read?'Quay lại soạn thảo (⇧⌘P)':'Xem trước (⇧⌘P)',icon(read?'pen-line':'eye',15)+'<span>'+(read?'Soạn thảo':'Xem trước')+'</span>','viewNote',n.id,'aria-pressed="'+read+'"');
  return `<div class="editTools row">${ib('backNotes','Danh sách ghi chú','chevron-left','','backNotes')}<select id="noteFolder" aria-label="Thư mục ghi chú"><option value="">Chưa phân loại</option>${opt(D.folders,n.folder)}</select>
   <div class="row">${ib('pin',n.pinned?'Bỏ ghim':'Ghim',n.pinned?'pin-off':'pin',n.id,n.pinned?'pinned':'',16)}${ib('pairNote','Nối ghi chú','network',n.id,'',17)}${ib('photo','Đính kèm ảnh','image-plus','','',17)}
   ${ib('deleteNote','Chuyển vào thùng rác','trash-2',n.id,'erase',16)}<i></i>${ib('writeRoom',zen?'Thoát chế độ viết (Esc)':'Chế độ viết (⇧⌘F)',zen?'minimize-2':'maximize-2',n.id,'writeMode',16)}</div></div>
   <input hidden type="file" id="photo" accept="image/jpeg,image/png,image/webp,image/gif">
   <input id="noteTitle" aria-label="Tiêu đề" value="${esc(n.title)}" placeholder="Tiêu đề" ${read?'readonly':''}>
   <div class="toolsLine"><div class="formatBar" role="group" aria-label="Định dạng ghi chú" ${read?'hidden':''}>${tools}</div>${read?'<small>Chế độ đọc</small>':''}${toggle}</div>
   <textarea aria-label="Nội dung ghi chú" id="noteBody" placeholder="Viết ý tưởng ở đây…" ${read?'hidden':''}>${esc(n.text)}</textarea>
   <article class="article" id="notePreview" tabindex="0" ${read?'':'hidden'}>${read?markup(n.text):''}</article>
   ${n.images.length?'<div class="images">'+n.images.map(a=>'<div>'+btn('image',a.name||'Xem ảnh','<img loading="lazy" alt="'+esc(a.name)+'" src="'+esc(a.data)+'">','',a.id)+ib('removeImage','Xoá ảnh','x',a.id)+'</div>').join('')+'</div>':''}
   ${(tasks.length||peers.length)?'<div class="connections">'+peers.map(v=>btn('note',noteName(v),icon('network',14)+'<span>'+esc(noteName(v))+'</span>','noteRef',v.id)).join('')+tasks.map(t=>btn('edit','Việc liên quan',icon(t.done?'circle-check':'circle-dashed',14)+'<span>'+esc(t.title)+'</span>','noteRef',t.id)).join('')+'</div>':''}
   <div class="editFoot"><div class="saveStatus"><small id="saved">${pendingWrite?'Đang lưu…':'Đã lưu trên Mac'}</small><small id="wordInfo">${wordInfo(n)}</small></div>${btn('fromNote','Tạo việc từ ghi chú',icon('list-plus',16)+'Tạo việc từ ghi chú','soft',n.id)}</div>`;
 }
 function inline(text){
  // Token scans have a bounded length. Never interpret HTML or load a remote asset.
  const token=/(\x60[^\x60\n]{1,900}\x60|\*\*\*[^*\n]{1,900}\*\*\*|\*\*[^*\n]{1,900}\*\*|\*[^*\n]{1,900}\*|\[[^\]\n]{1,180}\]\(https?:\/\/[^\s()]{1,1000}\))/gi;
  let out='',offset=0;
  for(const match of text.matchAll(token)){
   const k=match[0];out+=esc(text.slice(offset,match.index));offset=match.index+k.length;
   if(k.startsWith('***'))out+='<strong><em>'+esc(k.slice(3,-3))+'</em></strong>';
   else if(k.startsWith('**'))out+='<strong>'+esc(k.slice(2,-2))+'</strong>';
   else if(k[0]==='*')out+='<em>'+esc(k.slice(1,-1))+'</em>';
   else if(k.charCodeAt(0)===96)out+='<code>'+esc(k.slice(1,-1))+'</code>';
   else{
    const split=k.indexOf('](');
    try{
     const url=new URL(k.slice(split+2,-1));
     if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error();
     out+='<a href="'+esc(url.href)+'" rel="noopener noreferrer" target="_blank">'+esc(k.slice(1,split))+'</a>';
    }catch{out+=esc(k)}
   }
  }
  return out+esc(text.slice(offset));
 }
 function markup(text){
  if(!text.trim())return '<p class="hint">Ghi chú này chưa có nội dung.</p>';
  let inside=false;
  const lines=text.split('\n');
  const html=lines.map((v,index)=>{
   if(v.startsWith('\x60\x60\x60')){inside=!inside;return inside?'<pre><code>':'</code></pre>'}
   if(inside)return esc(v)+'\n';
   const check=checklist.exec(v);
   if(check){
    const done=check[2]!==' ',label=check[3]||'Mục '+(index+1);
    return btn('markLine',label,'<i>'+icon('check',12)+'</i><span>'+inline(check[3]).replace(/<\/?a\b[^>]*>/g,'')+'</span>',
     'checkLine'+(done?' crossed':''),index,'role="checkbox" aria-checked="'+done+'"');
   }
   const title=/^(#{1,3}) +(.*)/.exec(v);
   if(title){const h='h'+(+title[1].length+1);return '<'+h+'>'+inline(title[2])+'</'+h+'>'}
   if(/^[-*] /.test(v))return '<p class="bullet">'+inline(v.slice(2))+'</p>';
   if(/^> /.test(v))return '<blockquote>'+inline(v.slice(2))+'</blockquote>';
   return v?'<p>'+inline(v)+'</p>':'<div class="emptyLine"></div>';
  }).join('');
  return html+(inside?'</code></pre>':'');
 }
 function writeRange(text,start,end,selA,selB){
  const body=$('#noteBody');if(!body||body.hidden)return;
  const before=body.value,top=body.scrollTop;
  body.focus({preventScroll:true});body.setSelectionRange(start,end);
  const expected=before.slice(0,start)+text+before.slice(end);
  try{document.execCommand(text?'insertText':'delete',false,text)}catch{}
  if(body.value!==expected){
   // Support a WebView that omits native editing commands.
   body.value=expected;
  }
  if(note(S.noteId)?.text!==expected)body.dispatchEvent(new Event('input',{bubbles:true}));
  body.setSelectionRange(selA,selB);body.scrollTop=top;
 }
 function format(id){
  const body=$('#noteBody');if(!body||body.hidden)return;
  const a=body.selectionStart,b=body.selectionEnd,v=body.value;
  if(['bold','italic','code'].includes(id)){
   const mark=id==='bold'?'**':id==='italic'?'*':'\x60',k=mark.length;
   const selected=v.slice(a,b);
   const outsideDouble=id==='italic'&&v.slice(a-2,a)==='**'&&v.slice(b,b+2)==='**'&&v[a-3]!=='*'&&v[b+2]!=='*';
   if(!outsideDouble&&a>=k&&v.slice(a-k,a)===mark&&v.slice(b,b+k)===mark)
    return writeRange(selected,a-k,b+k,a-k,b-k);
   if(!(id==='italic'&&/^\*\*[^*]/.test(selected))&&selected.length>=2*k&&selected.startsWith(mark)&&selected.endsWith(mark))
    return writeRange(selected.slice(k,-k),a,b,a,b-2*k);
   return writeRange(mark+selected+mark,a,b,a+k,b+k);
  }
  if(!Object.hasOwn(marks,id))return;
  const start=a?v.lastIndexOf('\n',a-1)+1:0;
  let end=v.indexOf('\n',b>a&&v[b-1]==='\n'?b-1:b);if(end===-1)end=v.length;
  const lines=v.slice(start,end).split('\n');
  const mark=marks[id],rx=id==='check'?/^[-*] \[[xX ]\] /:id==='heading'?/^#{1,3} /:id==='list'?/^[-*] /:/^> /;
  const remove=lines.every(row=>rx.test(row));
  const values=lines.map(row=>remove?row.replace(rx,''):mark+row.replace(/^(?:#(?:##?)? |[-*] \[[xX ]\] |[-*] |> )/,''));
  const newValue=values.join('\n'),pos=Math.max(start,a+values[0].length-lines[0].length);
  writeRange(newValue,start,end,a===b?pos:start,a===b?pos:start+newValue.length);
 }
 function insertLine(e){
  const body=e.target,a=body.selectionStart,v=body.value;
  if(a!==body.selectionEnd)return;
  const start=a?v.lastIndexOf('\n',a-1)+1:0,row=v.slice(start,a);
  const match=listMark.exec(row);if(!match)return;
  // Respect code blocks as literal text.
  if((v.slice(0,start).match(/^\x60\x60\x60/gm)||[]).length%2)return;
  e.preventDefault();
  if(!row.slice(match[0].length).trim()&&(a===v.length||v[a]==='\n'))return writeRange('',start,a,start,start);
  const next=match[1]+match[2].replace(/\[[xX]\]/,'[ ]').replace(/^\d+/,n=>String(+n+1));
  writeRange('\n'+next,a,a,a+next.length+1,a+next.length+1);
 }
 function flipRead(){
  const n=note(S.noteId),body=$('#noteBody'),view=$('#notePreview');
  if(!n||!body||!view)return;
  const on=reading!==n.id;
  if(on)cursor=[body.selectionStart,body.selectionEnd,body.scrollTop];
  reading=on?n.id:'';
  body.hidden=on;view.hidden=!on;
  $('#noteTitle').readOnly=on;
  $('.formatBar').hidden=on;
  const button=$('.viewNote');
  button.innerHTML=icon(on?'pen-line':'eye',15)+'<span>'+(on?'Soạn thảo':'Xem trước')+'</span>';
  button.setAttribute('aria-pressed',String(on));button.setAttribute('aria-label',button.title=on?'Quay lại soạn thảo (⇧⌘P)':'Xem trước (⇧⌘P)');
  $('.toolsLine small')?.remove();
  if(on){
   button.insertAdjacentHTML('beforebegin','<small>Chế độ đọc</small>');
   view.innerHTML=markup(n.text);view.focus({preventScroll:true});view.scrollTop=0;
  }else{
   view.replaceChildren();body.focus({preventScroll:true});
   if(cursor){body.setSelectionRange(cursor[0],cursor[1]);body.scrollTop=cursor[2]}
  }
 }
 function markLine(id,el){
  const n=note(S.noteId),index=+id;
  if(!n||reading!==n.id||!Number.isInteger(index))return;
  const rows=n.text.split('\n'),line=rows[index];
  const match=line?.match(checklist);if(!match)return;
  const on=match[2]===' ';
  rows[index]=line.replace(/\[[ xX]\]/,on?'[x]':'[ ]');
  const next=rows.join('\n'),body=$('#noteBody');
  // Keep preview, source, saved representation and the compact list in agreement.
  body.value=next;n.text=next;n.updated=Date.now();edited(n);queueNote();
  el.classList.toggle('crossed',on);el.setAttribute('aria-checked',String(on));
  if(on){Motion.celebrate($('i',el).getBoundingClientRect())}
 }
 function zen(){
  const n=note(S.noteId);if(!n)return;
  writing=writing?'':n.id;
  document.body.classList.toggle('writeRoom',!!writing);
  const b=$('.writeMode');b.title=writing?'Thoát chế độ viết (Esc)':'Chế độ viết (⇧⌘F)';
  b.setAttribute('aria-label',b.title);b.innerHTML=icon(writing?'minimize-2':'maximize-2',16);
  const target=reading===n.id?$('#notePreview'):$('#noteBody');target?.focus({preventScroll:true});
  window.scrollTo(0,0);
 }
 // Links are stored once, through stable note IDs. A backlink is visible on
 // both ends, survives renaming and comes back after restoring from Trash.
 let pairRoot='',pairQuery='';
 function pairRows(){
  const root=note(pairRoot),result=$('.pairResults',panel);
  if(!root||!result)return;
  const q=fold(pairQuery);
  const candidates=notesSorted().filter(v=>v!==root&&(!q||fold(noteName(v)).includes(q))).sort((a,b)=>Number(same(root,b))-Number(same(root,a)));
  result.innerHTML=candidates.slice(0,80).map(v=>{
   const connected=same(root,v);
   return btn('togglePair',(connected?'Ngắt nối với ':'Nối với ')+noteName(v),icon(iconName(v),16)+'<span>'+esc(noteName(v))+'</span>'+icon(connected?'circle-check':'plus',17),
    'pairRow'+(connected?' paired':''),v.id,'aria-pressed="'+connected+'"');
  }).join('')||empty('network',q?'Không có kết quả':'Chưa có ghi chú khác',q?'Thử một từ khác.':'Tạo thêm một ghi chú để nối hai ý tưởng.');
  if(candidates.length>80)result.insertAdjacentHTML('beforeend','<p class="hint">Tìm theo tên để xem thêm.</p>');
 }
 function pair(id){
  const n=note(id);if(!n||n.deleted)return;
  pairRoot=id;pairQuery='';
  modal('Nối ghi chú',`<p class="pairTitle">${esc(noteName(n))}</p><label class="searchField">${icon('search',16)}<input id="pairFilter" type="search" autocomplete="off" placeholder="Tìm ghi chú để nối" aria-label="Tìm ghi chú để nối" autofocus></label>
    <div class="pairResults"></div><div class="row pairBottom">${btn('close','Xong','Xong','primary')}</div>`,'pairDialog',null,'','',()=>{pairRoot='';pairQuery='';render()});
  pairRows();
 }
 let pairing=false;
 async function togglePair(id,el){
  const a=note(pairRoot),b=note(id);if(!a||!b||a===b||a.deleted||b.deleted||pairing)return;
  const beforeA=a.relatedNoteIds,beforeB=b.relatedNoteIds,was=same(a,b);
  if(was){
   for(const [n,other] of [[a,b],[b,a]]){
    if(!n.relatedNoteIds)continue;
    n.relatedNoteIds=n.relatedNoteIds.filter(k=>k!==other.id);
    if(!n.relatedNoteIds.length)delete n.relatedNoteIds;
   }
  }else a.relatedNoteIds=[...(beforeA||[]),b.id];
  pairing=true;
  try{await persist()}
  catch(err){
   for(const [n,value] of [[a,beforeA],[b,beforeB]]){if(value)n.relatedNoteIds=value;else delete n.relatedNoteIds}
   if(panel.open)fail('Chưa lưu được liên kết. Vui lòng thử lại.');
   throw err;
  }finally{pairing=false}
  if(el?.isConnected){
   el.classList.toggle('paired',!was);el.setAttribute('aria-pressed',String(!was));
   el.setAttribute('aria-label',el.title=(was?'Nối với ':'Ngắt nối với ')+noteName(b));
   el.lastElementChild.outerHTML=icon(!was?'circle-check':'plus',17);
  }
 }
 // Nine fixed label-safe anchors plus a paged neighbourhood. Pinned notes
 // are warm stars. Only explicit relationships ever produce a connecting line.
 const points=[[50,48],[28,22],[75,68],[23,67],[73,20],[49,82],[51,13],[14,43],[87,43]];
 const directed=(cx,cy,x,y)=>'M'+cx+' '+cy+'Q'+((cx+x)*.5+(cy-y)*.12)+' '+((cy+y)*.5+(x-cx)*.09)+' '+x+' '+y;
 function atlasCore(){
  const ns=notesSorted();
  const current=by(ns,selection)||by(ns,S.noteId)||ns[0];
  if(!current)return empty('network','Chòm sao còn trống','Mỗi ghi chú sẽ trở thành một ngôi sao.',btn('newNote','Viết ghi chú',icon('plus',17)+'Viết ghi chú','soft'));
  selection=current.id;
  const query=fold(atlasQuery),peers=linked(current,ns),keys=new Set(peers.map(n=>n.id));
  const others=[...peers,...ns.filter(n=>!keys.has(n.id)&&n.id!==selection)].filter(n=>!query||fold(noteName(n)).includes(query));
  const pages=Math.max(1,Math.ceil(others.length/8));
  atlasPage=Math.max(0,Math.min(pages-1,atlasPage));
  const group=[current,...others.slice(atlasPage*8,atlasPage*8+8)];
  const nodes=group.map((n,i)=>{
   const [x,y]=points[i],active=i===0;
   return btn(active?'note':'starNote',active?'Mở '+noteName(n):noteName(n),'<i></i><span>'+esc(noteName(n))+'</span>',
    'ideaStar'+(active?' primaryStar':'')+(n.pinned?' golden':'')+(keys.has(n.id)?' paired':''),
    n.id,`style="left:${x}%;top:${y}%;--delay:${-i*1.61}s"`);
  }).join('');
  let edges='';
  for(let i=0;i<group.length;i++)for(let j=0;j<i;j++){
   if(!same(group[i],group[j]))continue;
   const d=directed(...points[j],...points[i]);
   edges+='<path d="'+d+'" vector-effect="non-scaling-stroke"/>';
   if(j===0)edges+='<path class="pulseEdge" pathLength="100" stroke-dasharray="6 94" d="'+d+'" vector-effect="non-scaling-stroke"/>';
  }
  const connections=peers.slice(0,8).map(n=>btn('starNote',noteName(n),icon('network',14)+'<span>'+esc(noteName(n))+'</span>','recentRow',n.id)).join('');
  const tails=live(D.tasks).filter(t=>t.noteId===current.id).slice(0,5).map(t=>btn('edit',t.title,icon(t.done?'circle-check':'circle-dashed',14)+'<span>'+esc(t.title)+'</span>','recentRow',t.id)).join('');
  const folder=by(D.folders,current.folder)?.name;
  return `<div class="ideaField">
   <div class="chartSpace"><svg class="constellation" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">${edges}</svg>${nodes}</div>
   ${query&&!others.length?'<span class="starNone">Không tìm thấy ghi chú khác</span>':''}
   ${pages>1?'<div class="orbitPager">'+ib('starsPage','Trang trước','chevron-left','-1','',14)+'<span>'+(atlasPage+1)+' / '+pages+'</span>'+ib('starsPage','Trang sau','chevron-right','1','',14)+'</div>':''}
  </div><section class="surface ideaDetail"><div class="smallContext">${icon(iconName(current),15)}<span>${esc(folder||stamp(current.updated))}</span></div>
   <h2>${esc(noteName(current))}</h2><p>${esc(excerpt(current.text,320)||'Chưa có nội dung')}</p>
   <div class="row">${btn('note','Mở ghi chú','Mở ghi chú'+icon('arrow-up-right',15),'soft',current.id)}
   ${btn('pairNote','Nối ghi chú',icon('network',15)+'Nối','textBtn',current.id)}</div>
   <h3>${peers.length?peers.length+' ghi chú đã nối':'Chưa nối ghi chú'}</h3>
   ${connections}${tails}</section>`;
 }
 function constellation(){
  const ns=live(D.notes);
  const box=ns.length?`<div class="atlasTools"><label class="searchField">${icon('search',16)}<input name="filter" id="starFilter" placeholder="Tìm trong chòm sao" aria-label="Tìm trong chòm sao" type="search" value="${esc(atlasQuery)}"></label><span>${ns.length} ghi chú</span></div>`:'';
  return `<div class="atlasRoom${ns.length?'':' vacant'}">${box}<div id="atlasMain">${atlasCore()}</div></div>`;
 }
 function refreshAtlas(animate=false){
  const host=$('#atlasMain');if(!host)return;
  host.innerHTML=atlasCore();
  if(animate&&Motion.allowed()){
   $('.primaryStar i',host)?.animate([{transform:'scale(.55)',opacity:.6},{transform:'scale(1)',opacity:1}],{duration:450,easing:'ease-out'});
   $('.ideaDetail h2',host)?.animate([{transform:'translateY(7px)',opacity:.55},{transform:'none',opacity:1}],{duration:300,easing:'ease-out'});
  }
 }
 function mount(){
  if(S.page!=='notes'||S.list!=='notes'||!S.noteId){writing=reading=''}
  if(reading!==S.noteId)reading='';
  if(writing!==S.noteId)writing='';
  document.body.classList.toggle('writeRoom',!!writing);
  if(S.page!=='notes')return;
  $('.formatBar')?.addEventListener('mousedown',e=>e.preventDefault());
  if(S.list==='notes')selection=S.noteId;
 }
 function selected(id){if(!note(id)||note(id).deleted)return;selection=id;atlasPage=0;refreshAtlas(true)}
 function keydown(e){
  if(e.isComposing||panel.open||S.page!=='notes'||S.list!=='notes'||!S.noteId)return;
  const k=e.key.toLowerCase(),mod=e.metaKey||e.ctrlKey;
  if(k==='escape'&&writing){e.preventDefault();zen();return}
  if(mod&&e.shiftKey&&!e.altKey){
   if(k==='p'){e.preventDefault();flipRead();return}
   if(k==='f'){e.preventDefault();zen();return}
  }
  if(e.target.id!=='noteBody')return;
  if(!mod&&k==='enter'&&!e.altKey&&!e.shiftKey)return insertLine(e);
  if(!mod||e.altKey)return;
  const id=e.shiftKey?(e.code==='Digit7'?'check':null):({b:'bold',i:'italic'})[k];
  if(id){e.preventDefault();format(id)}
 }
 window.addEventListener('keydown',keydown);
 document.addEventListener('input',e=>{
  if(e.isComposing)return;
  if(e.target.id==='pairFilter'){pairQuery=e.target.value;pairRows()}
  if(e.target.id==='starFilter'){atlasQuery=e.target.value;atlasPage=0;refreshAtlas()}
 });
 function changeShelf(id){
  S.list=id;S.reading=false;writing=reading='';atlasQuery='';atlasPage=0;render();
  Motion.enter($('.atlasTools,.editTools,.bookmarks .bookmark')||$('.chapterName'));
 }
 function more(){const sc=$('#entries')?.scrollTop||0;limit+=100;render();$('#entries').scrollTop=sc}
 const actions={shelf:changeShelf,formatNote:format,markLine,pairNote:pair,readNote:flipRead,writeRoom:zen,
  moreNotes:more,togglePair,starNote:selected,starsPage:id=>{atlasPage+=Number(id);refreshAtlas(true)}};
 return {journal,edited,mount,markup,actions};
})();
