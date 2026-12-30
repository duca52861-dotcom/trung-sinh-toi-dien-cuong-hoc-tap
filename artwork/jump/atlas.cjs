// Build native ASTC KTX1 mip chains in the work directory. All inputs are
// the offline Solar System Scope maps already shipped in Orbit.
const fs=require('node:fs'),path=require('node:path'),{execFileSync:run}=require('node:child_process');
const root=path.resolve(__dirname,'../..'),dir=path.join(root,'web/assets'),work=process.argv[2];
if(!work||!process.env.ASTCENC||!path.isAbsolute(work))throw Error('Pass a private absolute work directory and set ASTCENC');
fs.mkdirSync(work,{recursive:true});
fs.mkdirSync(path.join(dir,'atlas'),{recursive:true});
const maps=['earth_daymap','earth_clouds','earth_nightmap','mercury','mars','venus_atmosphere','jupiter','saturn'];
for(const name of (process.argv.length>3?process.argv.slice(3):maps)){
 const block=name==='earth_nightmap'?8:6,fmt=block===6?0x93b4:0x93b7;
 const stem=path.join(dir,'solarmaps','4k_'+name+'.webp');
 const out=path.join(dir,'atlas',name+'.ktx');
 const head=Buffer.alloc(64);
 Buffer.from('ab4b5458203131bb0d0a1a0a','hex').copy(head);
 [0x04030201,0,1,0,fmt,0x1908,4096,2048,0,0,1,13,0].forEach((v,i)=>head.writeUInt32LE(v,12+i*4));
 const parts=[head];let w=4096,h=2048;
 for(let level=0;level<13;level++){
  const file=path.join(work,name+'-'+level),raw=file+'.astc',png=file+'.png';
  run('ffmpeg',['-nostdin','-loglevel','error','-i',level===0?stem:path.join(work,name+'-'+(level-1)+'.png'),'-vf','scale='+w+':'+h+':flags=lanczos,format=rgb24','-frames:v','1','-y',png]);
  run(process.env.ASTCENC,['-cl',png,raw,block+'x'+block,'-medium','-silent','-j','3']);
  const data=fs.readFileSync(raw);if(data.readUInt32LE(0)!==0x5ca1ab13||data[4]!==block||data[5]!==block||data.length-16!==16*Math.ceil(w/block)*Math.ceil(h/block))throw Error(name);
  const count=Buffer.alloc(4);count.writeUInt32LE(data.length-16);parts.push(count,data.subarray(16));
  w=Math.max(1,w>>1);h=Math.max(1,h>>1);
 }
 const body=Buffer.concat(parts);fs.writeFileSync(out,body);console.log(name,block+'x'+block,body.length,'bytes');
}
