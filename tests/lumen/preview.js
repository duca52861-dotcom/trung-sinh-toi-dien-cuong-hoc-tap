// Fictional, one-process-only workspace for the packaging and artwork checks.
async function studio(){
 if(location.port==='47871'||!window.orbitMac||D.tasks.length||D.notes.length||D.projects.length||D.timer)throw Error('Nonempty workspace');
 await sample();
 const now=Date.now();
 D.folders.push({id:'film',name:'Điện ảnh'},{id:'design',name:'Thiết kế'});
 Object.assign(D.notes[0],{
  title:'Phim ngắn · Điểm hẹn',folder:'film',
  text:'## Cảnh mở đầu\nTrên một hành tinh băng, người gác trạm nhận được tín hiệu **từ chính mình** cách đây mười năm.\n\n> Có những lời nhắn phải đi hết một vòng quỹ đạo mới về được nhà.\n\n## Trước buổi quay\n- [x] Phác thảo ánh sáng qua vành đai\n- [ ] Thu tiếng gió trên mặt hồ đóng băng\n- [ ] Dựng thử đoạn mở đầu 15 giây',
  relatedNoteIds:['sample1','story','audio']});
 Object.assign(D.notes[1],{folder:'design',title:'Bảng màu và chất liệu',text:'Xanh băng, bạc lạnh, một vệt cam rất mảnh ở đường chân trời.'});
 for(const [id,title,text,folder,links] of [
  ['story','Nhịp kể','Để khán giả nghe tiếng máy thu trước khi thấy nó.','film',['sample1']],
  ['audio','Thiết kế âm thanh','Gió ngừng thổi khi tín hiệu xuất hiện.','film',[]],
  ['font','Chữ trên màn hình','Thử chữ hẹp, giãn khoảng cách.','design',['sample1']],
  ['lens','Góc máy','Cận cảnh vết xước trên tấm kính.','film',['story']],
  ['week','Kế hoạch tuần','Quay ngoại cảnh vào sáng thứ Bảy.','',[]],
  ['research','Tham khảo','Đọc lại đoạn mô tả về những vì sao.','',['sample2']]
 ]){
  const created=now-D.notes.length*86400000;
  D.notes.push({id,title,text,folder,relatedNoteIds:links,created,updated:created,pinned:false,images:[],deleted:null});
 }
 D.tasks[0].noteId='sample0';
 for(let i=0;i<12;i++){
  const day=[-12,-8,-4,-2,2,3,5,6,8,10,12,14][i],done=day<0;
  const t=D.tasks[i%5];
  D.tasks.push({...t,id:'studio'+i,date:addDay(dayKey(),day),title:['Mượn ống kính góc rộng','Gửi bản phối màu','Kiểm tra lịch quay','Họp nhóm dựng phim','Ghi hình cảnh cuối','Chỉnh tiếng môi trường','Xem lại bản nháp','Lọc âm thanh','Gửi storyboard','Sắp xếp tư liệu','Duyệt màu','Kiểm tra phụ đề'][i],noteId:'',steps:[],time:pad(8+i%10)+':00',order:20+i,done,doneAt:done?now+day*86400000:null,created:now-36*86400000+i,updated:now});
 }
 await Vault.save();
}
