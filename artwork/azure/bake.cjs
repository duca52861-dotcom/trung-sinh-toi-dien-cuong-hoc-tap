const fs=require('fs'),vm=require('vm'),path=require('path');
const run=(fn,v)=>vm.runInNewContext(fs.readFileSync(fn,'utf8')+'\n;'+v);
const C=run("timeline.js","FlightCamera");
const movie=(name,dur,clock)=>fs.writeFileSync(name+'.json',JSON.stringify(Array.from({length:Math.round(dur*60)+1},(_,i)=>C.cue(clock(i/60)))));
movie('launch',C.launch,t=>({phase:t-C.launch,elapsed:t}));
movie('cruise',C.period,t=>({phase:t}));
const maps=['mercury','venus_atmosphere','earth_daymap','mars','jupiter','saturn','uranus','neptune'];
for(const [planet,id] of maps.entries()){
 movie('approach-'+id,C.landing,t=>({phase:t,exit:t,planet}));
 const reel=Array.from({length:Math.round((C.landing+3.2)*60)+1},(_,i)=>{
  const t=i/60,frame=C.cue({phase:t,exit:t,planet});frame[9]=t;return frame;
 });
 fs.writeFileSync('battle-'+id+'.json',JSON.stringify(reel));
}
movie('return',C.landing,t=>({phase:t,exit:t,planet:2}));
const posters=[C.cue({phase:2,wide:false}),C.cue({phase:-C.launch,elapsed:0,wide:false}),
 ...maps.map((id,planet)=>C.cue({phase:C.landing,exit:C.landing,wide:true,planet}))];
fs.writeFileSync('posters.json',JSON.stringify(posters));
for(const id of ['launch','cruise','return']) {
 const f=JSON.parse(fs.readFileSync(id+'.json','utf8'));for(const row of f)row[2]=0;
 fs.writeFileSync('panel-'+id+'.json',JSON.stringify(f));
}
const read=name=>fs.readFileSync(name+'.glsl','utf8');
const shared=read('math')+read('effects');
const body=read('scene').replace('// @ORBITAL',read('orbital')).replace('// @ATMOSPHERE',read('atmosphere'));
const metal=fs.readFileSync('prefix.metal','utf8')+shared+fs.readFileSync('kernel.metal','utf8')+body+'\ndst.write(float4(col,1.),id);\n}\n';
fs.writeFileSync('film.metal',metal.replace(/\bvec([234])\b/g,'float$1').replace(/\bmod\(/g,'fmod(').replace(/\batann\(/g,'atan2('));
const js="'use strict';\n// Shared film program. Coordinates are measured down from the top of the plate.\nconst FlightGLSL=\x60"+fs.readFileSync('prefix.glsl','utf8')+shared+'\nvoid main(){\n vec2 uv=vec2(gl_FragCoord.x/u[0].x,1.-gl_FragCoord.y/u[0].y);\n'+body+'\nfragColor=vec4(col,1.);\n}\n\x60;\n';
fs.writeFileSync('flight-glsl.js',js.replace(/\batann\(/g,'atan('));
