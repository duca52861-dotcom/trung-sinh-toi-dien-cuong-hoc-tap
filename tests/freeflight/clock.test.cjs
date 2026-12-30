'use strict';
const fs=require('node:fs'),test=require('node:test'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('web/clock.js','utf8');
function api(){
 const pad=n=>String(n).padStart(2,'0');
 const dayKey=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
 return vm.runInNewContext(source+';FocusClock',{dayKey,pad,uid:()=>'test',clockString:n=>pad(Math.floor(n/60))+':'+pad(n%60),Date});
}
const c=api(),copy=o=>JSON.parse(JSON.stringify(o)),start=+new Date(2026,11,27,22,55);
test('one durable interval has no countdown and runs beyond three hours, 24 hours and 100 hours',()=>{
 const t=c.create(start);
 assert.ok(c.valid(t)&&c.running(t)&&c.endless(t));assert.ok(!Object.hasOwn(t,'until')&&!Object.hasOwn(t,'total'));
 for(const [s,want] of [[0,'00:00'],[59,'00:59'],[60,'01:00'],[3599,'59:59'],[3600,'1:00:00'],[10801,'3:00:01'],[86410,'24:00:10'],[367678,'102:07:58']]){
  assert.equal(c.format(c.spent(copy(t),start+s*1000)),want);
 }
});
test('subsecond pauses do not discard time and paused reopening does not count the gap',()=>{
 const t=c.create(start);let here=start,v=t;
 for(let i=0;i<123;i++){
  here+=314;v=c.toggle(v,here);assert.ok(!c.running(v)&&c.valid(v));
  const spent=c.spent(copy(v),here);here+=360023;assert.equal(c.spent(copy(v),here),spent);v=c.toggle(copy(v),here);
 }
 const row=c.entry(v,here);assert.equal(row.seconds,Math.floor(123*314/1000));assert.equal(row.started,start);assert.equal(row.ended,here);
});
test('midnight and month change split statistics, without splitting the session',()=>{
 const at=+new Date(2026,11,31,23,59,39,640);
 let t=c.create(at);t=c.toggle(t,at+33333);t=c.toggle(t,at+49333);
 const row=c.entry(t,at+61639);
 assert.deepEqual(copy(c.days(row)),{'2026-12-31':20,'2027-01-01':25});assert.equal(row.seconds,45);
 const stopped=c.toggle(c.create(at),at+14000);
 assert.deepEqual(copy(c.days(c.entry(stopped,at+40000))),{'2026-12-31':14});
 assert.equal(c.entry(c.create(at),at+590),null);
});
test('legacy records and malformed timers stay separate',()=>{
 assert.equal(c.valid({...c.create(start),elapsedMs:-1}),false);
 assert.equal(c.valid({...c.create(start),runningSince:'now'}),false);
 assert.equal(c.running({until:null}),false);assert.equal(c.running({until:start}),true);
 assert.deepEqual(copy(c.days({ended:start,seconds:323})),{'2026-12-27':323});
 assert.deepEqual(copy(c.days({ended:start,seconds:111,dailySeconds:{'2026-12-27':-1}})),{'2026-12-27':111});
});
test('switching a paused unlinked countdown keeps one second and does not count a day away',()=>{
 const old={started:start,taskId:'',title:'Tập trung tự do',left:1499,total:1500,until:null};
 const before=copy(old),later=start+86400000,t=c.unlimit(old,later);
 assert.deepEqual(old,before);assert.ok(c.valid(t)&&c.running(t));
 assert.equal(c.spent(t,later+11001),12);
 const entry=c.entry(t,later+11001);assert.equal(entry.seconds,12);
 assert.equal(entry.started,old.started);assert.equal(entry.ended,later+11001);
 assert.equal(c.unlimit({...old,taskId:'selected'},later),null);
 assert.equal(c.unlimit({...old,mode:'mission'},later),null);
 assert.equal(c.unlimit(t,later),null);
});
test('legacy countdown can convert in flight without losing fractional seconds',()=>{
 const now=start+5091,old={started:start,taskId:'',title:'Tập trung tự do',total:1800,until:start+1800000,left:1800};
 const next=c.unlimit(old,now);
 assert.equal(next.elapsedMs,5091);assert.equal(c.format(c.spent(next,now+909)),'00:06');
 const paused={...old,until:null,left:1795,held:1794909};
 assert.equal(c.unlimit(paused,now+15111).elapsedMs,5091);
});
test('a paused day and a month boundary produce no phantom credit',()=>{
 const at=+new Date(2026,0,31,23,59,50),first=c.toggle(c.create(at),at+10000);
 const afterBreak=c.toggle(first,at+86420000),logged=c.entry(afterBreak,at+86440150);
 assert.equal(logged.seconds,30);
 assert.deepEqual(copy(c.days(logged)),{'2026-01-31':10,'2026-02-02':20});
});
test('a year without UI ticks credits the real length of each local day',()=>{
 const midnight=i=>+new Date(2026,0,i),first=midnight(1),last=midnight(366);
 const restored=copy(c.toggle(c.create(first),last));
 assert.ok(c.valid(restored)&&!c.running(restored));
 const row=c.entry(restored,last+3600000),days=c.days(row);
 assert.equal(row.seconds,(last-first)/1000);
 assert.equal(Object.keys(days).length,365);
 for(let i=1;i<=365;i++){
  const d=new Date(midnight(i)),key=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  assert.equal(days[key],(midnight(i+1)-midnight(i))/1000,key);
 }
});
