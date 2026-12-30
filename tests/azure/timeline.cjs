// Mathematical coverage of every cue for one 90-minute synthetic 60 Hz run.
// Rendering rate and memory are measured independently in the Mac app.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const C=vm.runInNewContext(fs.readFileSync('web/flight-camera.js','utf8')+';FlightCamera',{Math});
const N=90*60*60;
const samples=[0,0,0,0,0];
const frames=s=>Array.from(C.cue(s));
const at=frames({phase:0});
assert.deepEqual(at,frames({phase:C.period}));
assert.deepEqual(at,frames({phase:0,elapsed:C.launch}));
const exit0=frames({phase:0,exit:0});
assert.equal(at.filter((v,i)=>v!==exit0[i]).length,1);
let travel=0,wraps=0,previous=0,peak=0;
for(let i=0;i<N;i++){
 const elapsed=i/60,p=i/N,k=C.sector(p),weather=C.climates[k];
 samples[k]++;
 const dt=1/60,advance=elapsed<C.launch?1:weather[3];
 const cue=C.cue({phase:travel,elapsed,p,weather,planet:2,wide:false});
 if(!cue.every(Number.isFinite)||cue.length!==24)throw Error('cue '+i);
 if(cue[4]<previous)wraps++;
 const angle=(cue[4]-previous+Math.PI*2)%(Math.PI*2);
 peak=Math.max(peak,angle);
 if(!(angle<.019))throw Error('discontinuity '+i);
 previous=cue[4];travel+=dt*advance;
}
assert.deepEqual(samples,[81000,81000,81000,48600,32400]);
assert.deepEqual([0,.25,.5,.75,.90,1].map(C.sector),[0,1,2,3,4,4]);
console.log(JSON.stringify({frames:N,seconds:N/60,synthetic:true,samples,wraps,maxRadiansPerFrame:peak,period:C.period}));
