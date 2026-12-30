'use strict';
// One stored stopwatch. Rendering and the one-second UI tick never write its state.
// A running interval survives sleep or reopening Orbit, a paused one has no anchor.
const FocusClock=(()=>{
 const endless=t=>t?.mode==='endless';
 const flight=t=>!!t&&t.mode!=='mission'&&t.taskId==='';
 const running=t=>!!t&&(endless(t)?t.runningSince!=null:!!t.until);
 const create=now=>({mode:'endless',title:'Tập trung tự do',taskId:'',projectId:'',started:now,runningSince:now,elapsedMs:0,dayMs:{}});
 const stamp=n=>Number.isSafeInteger(n)&&n>0&&n<=8640000000000000;
 const ms=(t,now=Date.now())=>t.elapsedMs+(running(t)?Math.max(0,now-t.runningSince):0);
 const spent=(t,now=Date.now())=>endless(t)?Math.floor(ms(t,now)/1000):Math.max(0,t.total-remaining(t));
 const format=s=>s<3600?clockString(s):Math.floor(s/3600)+':'+pad(Math.floor(s/60)%60)+':'+pad(s%60);
 function valid(t){
  return endless(t)&&t.taskId===''&&typeof t.title==='string'&&stamp(t.started)&&
   (t.runningSince===null||stamp(t.runningSince))&&Number.isSafeInteger(t.elapsedMs)&&t.elapsedMs>=0&&
   t.dayMs&&typeof t.dayMs==='object'&&!Array.isArray(t.dayMs)&&
   Object.entries(t.dayMs).every(([k,v])=>/^\d{4}-\d\d-\d\d$/.test(k)&&Number.isSafeInteger(v)&&v>=0)&&
   Object.values(t.dayMs).reduce((a,b)=>a+b,0)===t.elapsedMs;
 }
 function interval(t,now){
  const days={...t.dayMs};
  if(running(t)){
   for(let from=t.runningSince;from<now;){
    const date=new Date(from),key=dayKey(date);
    // Use local midnight, including on 23- and 25-hour calendar days.
    date.setHours(24,0,0,0);
    const until=Math.min(now,date.getTime());
    if(!(until>from))break;
    days[key]=(days[key]||0)+until-from;from=until;
   }
  }
  return days;
 }
 function toggle(t,now=Date.now()){
  if(running(t))return {...t,dayMs:interval(t,now),elapsedMs:ms(t,now),runningSince:null};
  return {...t,runningSince:now};
 }
 // A pre-update stopwatch may be a paused, unlinked countdown. Only the
 // user's explicit action converts it. Keep its original ID-free history
 // and credit active time only, even if it has been paused for days.
 function unlimit(t,now=Date.now()){
  if(!flight(t)||endless(t))return null;
  const left=t.until?Math.max(0,t.until-now):t.held??t.left*1000;
  const prior=Math.max(0,Math.round(t.total*1000-left));
  const seed=create(t.started);
  return {...seed,elapsedMs:prior,dayMs:interval(seed,t.started+prior),runningSince:now};
 }
 function entry(t,now,auto=false){
  const seconds=spent(t,now);
  if(!seconds)return null;
  const ended=Math.max(t.started,auto&&t.until?t.until:now);
  const record={id:uid(),projectId:t.projectId??task(t.taskId)?.project??'',taskId:t.taskId,title:t.title,started:t.started,ended,seconds};
  if(endless(t)){
   const parts=interval(t,now),daily={};
   let carry=0;
   for(const day of Object.keys(parts).sort()){
    const amount=carry+parts[day];carry=amount%1000;
    if(amount>=1000)daily[day]=Math.floor(amount/1000);
   }
   if(daily[dayKey(new Date(ended))]!==seconds)record.dailySeconds=daily;
  }
  return record;
 }
 function days(s){
  const d=s.dailySeconds;
  if(d&&typeof d==='object'&&!Array.isArray(d)&&Object.entries(d).every(([k,v])=>/^\d{4}-\d\d-\d\d$/.test(k)&&Number.isSafeInteger(v)&&v>=0)&&
     Object.values(d).reduce((a,b)=>a+b,0)===s.seconds)return d;
  return {[dayKey(new Date(s.ended))]:s.seconds};
 }
 return {create,valid,endless,flight,running,spent,format,toggle,unlimit,entry,days};
})();
