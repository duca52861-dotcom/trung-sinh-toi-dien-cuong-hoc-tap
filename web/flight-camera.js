'use strict';
// All three pieces use the same phase origin. Phase zero is the first cruise
// frame, the frame just after ignition and the first frame of the return movie.
const FlightCamera=(()=>{
 const names=['Tự động','Bám theo','Cận cảnh','Góc rộng'];
 const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(x,h)),ease=x=>x*x*x*(10+x*(-15+6*x));
 const ramp=(l,h,t)=>ease(clamp((t-l)/(h-l)));
 const launch=6.6,landing=19.8,period=12;
 const climates=[
  [.22,.54,1.0,1.00,'Khởi hành'],[.11,.80,.95,.84,'Hành trình'],
  [.52,.34,1.00,1.06,'Chuyển pha'],[.15,.57,1.0,1.23,'Tăng tốc'],
  [.79,.52,1.0,1.42,'Bứt tốc']
 ];
 // The same itinerary drives the on-screen captions and the result.
 const districts=['Căn cứ Hừng Đông','Vân Đô','Cảng Lam Hải','Thung lũng Ares','Thành lũy Bão Đỏ','Kinh thành Vành Đai','Thành phố Lăng Kính','Cảng Vực Xanh'];
 const chapters=[[0,'Thoát bước nhảy'],[1.72,'Vào quỹ đạo'],[2.86,'Nhận tín hiệu cấp cứu'],[4.61,'Tiếp cận điểm đến'],[6.14,'Tiến vào khí quyển'],[8.41,'Xuyên tầng mây'],[9.82,'Phát hiện quái vật'],[12.47,'Khai hỏa'],[14.31,'Mục tiêu bị thương'],[15.14,'Khai hỏa lần hai'],[17.39,'Đã hạ quái vật'],[18.25,'Khu vực an toàn']];
 // A mission has a single opponent. The original planet and task ID are
 // already pinned across pause, extension, restoration and replay.
 function opponent(planet,id=''){
  let pick=planet;
  for(const c of id||'')pick^=c.codePointAt(0);
  return pick&1;
 }
 function battle(time,planet,kind=opponent(planet)){
  let chapter=0;
  while(chapter+1<chapters.length&&time>=chapters[chapter+1][0])chapter++;
  const target=kind?'Quái vật có cánh':'Quái vật bọc giáp';
  return {chapter,text:chapters[chapter][0]===9.82?target:chapters[chapter][1],target,city:districts[planet],monsters:Number(time>=17.39)};
 }
 const sector=p=>p>=.9?4:p>=.75?3:p>=.50?2:p>=.25?1:0;
 function cue({phase=0,elapsed=launch,exit=-1,wide=true,planet=2,weather=climates[0],p=0,burst=0,zoom=1,bank=1,drift=0,fix=null,kind=opponent(planet)}={}){
  // The hangar, the launch impulse and the horizon each have their own beat.
  // Every signal is at its continuous cruise value at both edit points.
  let engine=ramp(1.12,1.94,elapsed)*(.42+.58*ramp(1.95,3.24,elapsed)),warp=ramp(4.36,5.56,elapsed);
  let rush=ramp(3.63,4.91,elapsed)*(1-ramp(5.01,6.48,elapsed));
  if(exit>=0){
   rush=ramp(0,.98,exit)*(1-ramp(1.19,2.38,exit));
   warp=1-ramp(1.13,2.26,exit);
   engine=1-.61*ramp(1.86,3.62,exit)+.61*ramp(5.12,6.37,exit);
  }
  const hasFix=Number.isFinite(fix?.lon)&&Number.isFinite(fix?.lat)&&Math.abs(fix.lat)<=Math.PI*.5;
  const angle=((phase%period+period)%period)*(2*Math.PI/period);
  return [1,1,wide?1:0,planet,angle,engine,warp,Math.max(burst,rush),clamp(elapsed,0,launch),Math.min(exit,landing),zoom,bank,
   weather[0],weather[1],weather[2],weather[3],p,drift,hasFix?fix.lon:0,hasFix?fix.lat:-4,kind,0,0,0];
 }
 return {names,clamp,ease,ramp,launch,landing,period,climates,sector,cue,battle,opponent,districts,chapters};
})();
