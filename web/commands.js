'use strict';
// All native shortcuts arrive through the same responder as keyboard events.
// Never navigate away from an incomplete modal form.
const WorkspaceCommands=(()=>{
 const pages=['home','plan','system','notes','focus'];
 function handleKey(e){
  if(!e.metaKey&&!e.ctrlKey||e.isComposing||e.defaultPrevented||e.altKey||window.orbitHasPendingSeed)return;
  const k=e.key.toLowerCase();
  const capture=e.shiftKey&&k==='n';
  if(!capture&&(e.shiftKey||(!/^[1-5]$/.test(k)&&k!=='t'&&k!=='/')))return;
  e.preventDefault();
  if(panel.open||writing)return;
  if(capture){addNote().catch(handle);return}
  if(k==='t'){Promise.resolve(Daily.actions.dayDesk()).catch(handle);return}
  if(k==='/'){shortcuts();return}
  const dst=pages[Number(k)-1];
  if(S.page!==dst)go(dst);
 }
 window.addEventListener('keydown',handleKey);
 function shortcuts(){
  const groups=[['Điều hướng',[['Tổng quan, Lịch, Dự án, Sổ tay, Tập trung','⌘1 – ⌘5'],['Việc hôm nay','⌘T'],['Tìm kiếm và lệnh','⌘K'],['Cài đặt','⌘,']]],
   ['Soạn thảo',[['Tạo nhanh ghi chú','⇧⌘N'],['Tạo mới theo màn hình','⌘N'],['In đậm, in nghiêng','⌘B · ⌘I'],['Danh sách kiểm tra','⇧⌘7'],['Soạn thảo / Xem trước','⇧⌘P'],['Chế độ viết','⇧⌘F']]],
   ['Trong nhiệm vụ và chuyến bay tự do',[['Tạm dừng hoặc tiếp tục','Space'],['Toàn cảnh chuyến bay','V'],['Trở về hành tinh','Esc']]],
   ['Trong không gian 3D',[['Bay quanh hệ / Dừng bay','Bấm Mặt Trời'],['Xoay hành tinh','Kéo hoặc ↑ ↓ ← →'],['Thu phóng','Cuộn hoặc + −'],['Thoát chế độ xem','Esc']]]];
  modal('Phím tắt',groups.map(([title,keys])=>'<section class="keyGroup"><h3>'+title+'</h3>'+keys.map(([title,key])=>'<p>'+title+'<kbd>'+key+'</kbd></p>').join('')+'</section>').join(''),'keysDialog');
 }
 function credits(){
  const lines=[
   ['Hành tinh và Mặt Trăng','Solar System Scope · CC BY 4.0. Họa tiết bề mặt được thu nhỏ, phối mây và chiếu sáng trong ứng dụng.','https://www.solarsystemscope.com/textures/','Nguồn họa tiết'],
   ['Giấy phép họa tiết','Creative Commons Ghi công 4.0 Quốc tế.','https://creativecommons.org/licenses/by/4.0/','CC BY 4.0'],
   ['Quỹ đạo hành tinh','NASA/JPL Solar System Dynamics. Vị trí gần đúng, khoảng cách và kích thước đã điều chỉnh để dễ quan sát.','https://ssd.jpl.nasa.gov/planets/approx_pos.html','Dữ liệu JPL'],
   ['Pha Mặt Trăng','Ước tính tại 12 giờ trưa theo ngày địa phương. Đối chiếu theo bảng pha của Fred Espenak, NASA GSFC.','https://eclipse.gsfc.nasa.gov/phase/phases2001.html','Bảng pha Trăng'],
   ['Biểu tượng','Lucide · Giấy phép ISC và MIT. Các bản ghi công đầy đủ đi kèm ứng dụng.','https://lucide.dev/license','Giấy phép Lucide']
  ];
  modal('Giới thiệu ứng dụng','<div class="aboutOrbit">'+logo+'<div><strong>'+esc(productName)+'</strong><small>'+esc(productVersion)+' · Lưu cục bộ trên Mac</small></div></div>'+
   lines.map(([title,detail,url,label])=>'<section class="credit"><h3>'+title+'</h3><p>'+detail+'</p><a href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+icon('arrow-up-right',13)+'</a></section>').join(''),'orbitInfo');
 }
 return {actions:{shortcuts,credits,atlas:()=>{if(panel.open)closePanel(false);S.page='notes';S.zen=false;Notebook.actions.shelf('atlas');window.scrollTo(0,0)}}};
})();
