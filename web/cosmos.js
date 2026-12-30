'use strict';
// Orthographic ray / sphere intersection in the fragment shader. The north pole,
// observer and ring plane share coordinates. Screen Y increases downwards.
const Celestial=(()=>{
 const vertex=`#version 300 es
 out vec2 point;
 void main(){
  vec2 xy=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  gl_Position=vec4(2.*xy-1.,0.,1.);
  point=(2.*xy-1.)*vec2(1.,-1.);
 }`;
 const fragment=`#version 300 es
 precision highp float;
 in vec2 point;
 out vec4 outColor;
 uniform sampler2D surface,ringProfile,cityLights,cirrus;
 uniform bool nightReady,skyReady;
 uniform float wind,scanPhase;
 uniform vec3 tint,light;
 uniform vec4 axis;
 uniform float phase,extent,atmosphere,seam;
 uniform bool earth,realRing;
 const float TAU=6.283185307;
 const vec3 white=vec3(1.,.984,.942);
 const vec3 space=vec3(.012,.019,.042);
 float sat(float x){return clamp(x,0.,1.);}
 vec3 local(vec3 v){
  vec2 q=mat2(axis.x,-axis.y,axis.y,axis.x)*v.xy;
  return vec3(q.x,q.y*axis.z+v.z*axis.w,v.z*axis.z-q.y*axis.w);
 }
 float ringDensity(float r){
  float disk=smoothstep(1.18,1.24,r)*(1.-smoothstep(1.98,2.035,r));
  float d=.60+.09*sin(39.*r)+.09*sin(141.*r)+.07*sin(252.*r)+.038*sin(428.*r);
  d+=.28*smoothstep(1.37,1.44,r)-.28*smoothstep(1.76,1.84,r);
  return disk*sat(d)*(1.-.95*(1.-smoothstep(.011,.022,abs(r-1.74))))*(1.-.85*(1.-smoothstep(.003,.008,abs(r-1.928))));
 }
 vec4 ringsAt(float r){
  if(realRing){
   float t=(r-1.17)/.87;
   if(t<=0.||t>=1.)return vec4(0.);
   vec4 ring=textureLod(ringProfile,vec2(t,.5),0.);
   return vec4(ring.rgb*1.13+.17,ring.a);
  }
  vec3 color=mix(vec3(.73,.60,.46),white,smoothstep(1.23,1.65,r)*.56);
  return vec4(color*(.90+.10*sin(90.*r)),ringDensity(r));
 }
 vec3 readMap(vec2 uv){
  float x=fract(uv.x);
  vec2 st=vec2(x,clamp(uv.y,.012,.988));
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  vec3 color=textureGrad(surface,st,dx,dy).rgb;
  // Short feather at the equirectangular seam. Never rotate the terminator with the geography.
  float k=1.-smoothstep(0.,seam,min(x,1.-x));
  if(k<=0.)return color;
  vec2 mirror=vec2(1.-st.x,st.y);
  return mix(color,textureGrad(surface,mirror,dx,dy).rgb,.5*k);
 }
 void main(){
  vec2 p=point*extent;
  float d=length(p),edge=max(.001,fwidth(d)*.65);
  bool rings=extent>2.;
  vec3 L=normalize(light);
  vec3 N=vec3(p,sqrt(max(.0,1.-dot(p,p))));
  vec3 A=local(N),B=local(L);
  float cosNL=dot(N,L);
  float lit=smoothstep(-.38,.7,cosNL);
  vec3 color=vec3(0.);
  float alpha;
  float a=1.-smoothstep(1.-edge,1.+edge,d);
  // Empty space must be transparent black, even on wide-gamut Metal surfaces.
  alpha=a;
  if(d<1.+edge){
   float lat=asin(clamp(A.y,-1.,1.));
   float lon=atan(A.x,A.z)/TAU;
   vec2 uv=vec2(lon+phase,lat/3.141593+.5);
   vec3 base=readMap(uv);
   float cloud=0.,cloudShadow=0.;
   if(earth&&skyReady){
    // The weather layer is not glued to the relief. Shear changes by latitude,
    // wraps continuously, and depends on simulated time, never on a drag.
    vec2 drift=vec2(.0005*wind+.0027*sin(lat*10.+wind*.038),.00052*cos(19.*lat+.19*wind));
    vec2 skyUV=uv+drift;
    vec2 du=dFdx(skyUV),dv=dFdy(skyUV);
    cloud=textureGrad(cirrus,skyUV,du,dv).r;
    vec2 dirs=vec2(A.z*B.x-A.x*B.z,B.y-A.y*cosNL);
    cloudShadow=textureGrad(cirrus,skyUV+dirs*vec2(.0016,.0021),du,dv).r;
    base*=1.-.24*cloudShadow;
    base=mix(base,vec3(.99,.995,1.),.76*cloud);
   }
   float sunlight=pow(smoothstep(-.17,.95,cosNL),.62);
   float limb=pow(1.-N.z,3.5);
   float shadow=1.;
   if(rings&&abs(B.y)>.00001){
    float h=-A.y/B.y;
    if(h>0.)shadow=1.-.72*ringsAt(length(A+h*B)).a;
   }
   // Low, cool fill preserves geography through the terminator and full rotations.
   vec3 bounce=space+.105*base+.008*tint;
   float terminator=exp(-abs(cosNL)*13.);
   float fresnel=pow(1.-max(N.z,0.),4.8);
   color=bounce+(base*vec3(1.005,.985,.982)+.006)*sunlight*shadow;
   // Thin upper haze from grazing sunlight, with cooler reflected fill.
   color+=vec3(.13,.24,.47)*fresnel*(.11+atmosphere*lit);
   color+=vec3(.18,.067,.017)*terminator*atmosphere*shadow;
   if(earth){
    if(nightReady){
     vec3 lights=texture(cityLights,vec2(fract(uv.x),uv.y)).rgb;
     color+=max(vec3(0.),lights-vec3(.042))*(1.-smoothstep(-.28,.13,cosNL))*1.19*(1.-.46*cloud);
    }
    float ocean=sat((base.b-base.r)*3.5)*(1.-.85*cloud);
    color+=cloud*vec3(.24,.104,.042)*exp(-abs(cosNL)*10.);
    float spec=pow(max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),68.);
    color+=spec*ocean*vec3(.61,.75,.96)*.42;
    float day=smoothstep(-.2,.5,cosNL);
    color+=vec3(.035,.29,.84)*(fresnel*.51+limb*.38)*day;
    // Subtle polar ribbons follow the magnetic latitude, not the screen.
    float pole=abs(A.y)+.019*sin(uv.x*33.+phase*5.)+.011*sin(uv.x*86.-phase*19.);
    float curtain=exp(-abs(pole-.946)*79.)*(.55+.36*sin(uv.x*121.+lat*30.+phase*56.));
    color+=vec3(.025,.35,.24)*curtain*(1.-day);
   }
   color+=limb*tint*atmosphere*(.23+1.45*lit);
   color+=pow(1.-N.z,1.7)*atmosphere*lit*(earth?vec3(.05,.28,.76):tint*.29);
  }
  if(d>1.&&d<1.155&&atmosphere>.01&&!rings){
   float glow=exp(-(d-1.)*42.)*atmosphere*(.06+lit*.88);
   if(glow>alpha){alpha=glow;color=tint*1.17;}
  }
  if(rings){
   vec2 screen=mat2(axis.x,-axis.y,axis.y,axis.x)*p;
   vec3 intersection=vec3(screen.x,0.,-screen.y/axis.w);
   float z=intersection.z*axis.z;
   float r=length(intersection);
   if(r>1.17&&r<2.04 && (z>N.z || d>1.)){
    float t=dot(intersection,-B);
    float dist=length(intersection+t*B);
    float shadow=t>0.?smoothstep(.94,1.035,dist):1.;
    vec4 ring=ringsAt(r);
    float opacity=ring.a;
    vec3 rColor=ring.rgb*(.34+shadow*.66)*mix(vec3(.88,.86,.91),vec3(1.07,1.035,.98),sat(.5+B.y*.81));
    rColor+=vec3(.11,.09,.06)*pow(sat(-dot(L,vec3(0.,0.,1.))),3.)*opacity;
    float total=opacity+alpha*(1.-opacity);
    color=(color*alpha*(1.-opacity)+rColor*opacity)/max(.0001,total);
    alpha=total;
   }
  }
  // The scanner is part of the existing sphere pass. A full Retina layer
  // rotated over a zoomed globe otherwise needs several large scratch buffers.
  if(scanPhase>0.&&scanPhase<1.&&d<.996){
   float f=1.-pow(1.-scanPhase,2.18);
   float weight=smoothstep(0.,.14,scanPhase)*(1.-smoothstep(.41,1.,scanPhase));
   float angle=fract(f-atan(p.y,p.x)/TAU+.295);
   float sector=(1.-smoothstep(.006,.294,angle))*.151;
   float lead=(1.-smoothstep(.0001,.0043,angle))*.456;
   float circles=(1.-smoothstep(.004,.028,abs(fract(d*5.8)-.5)))*exp(-angle*16.);
   float rim=smoothstep(.958,.996,d)*.057;
   color=mix(color,vec3(.581,.914,1.),weight*(sector+lead+circles*.157+rim));
  }
  if(alpha<.001){outColor=vec4(0.);return;}
  outColor=vec4(clamp(color,0.,1.)*alpha,alpha);
 }`;
 const tiles=[],pool=[];
 // Solar System Scope maps use north-up, equirectangular coordinates.
 const planets=[
  {map:'mercury',period:40,phase:.19,tilt:.05,pitch:.13,air:0,color:'#a39e97'},
  {map:'venus_atmosphere',period:53,phase:.52,tilt:-.13,pitch:.12,air:.15,color:'#d4a367'},
  {map:'earth_daymap',period:30,phase:.63,tilt:-.32,pitch:.13,air:.36,color:'#609ce1'},
  {map:'mars',period:33,phase:.50,tilt:-.36,pitch:.21,air:.09,color:'#d48157'},
  {map:'jupiter',period:23,phase:.365,tilt:-.11,pitch:.08,air:.11,color:'#e3bc95'},
  {map:'saturn',period:27,phase:.48,tilt:.33,pitch:-.44,air:.13,color:'#e8c99d',ring:true},
  {map:'uranus',period:34,phase:.46,tilt:-.95,pitch:.25,air:.18,color:'#94cbd6'},
  {map:'neptune',period:31,phase:.52,tilt:-.37,pitch:-.17,air:.26,color:'#648fe1'}
 ];
 let releaseTimer=0,epoch=0;
 let loading,ringTile,atlasLoad;
 const direct=()=>window.orbitMac===true;
 const mapPath=(size,name,ext='jpg')=>'assets/solarmaps/'+size+'k_'+name+'.'+ext;
 async function withSource(path,signal,use,asImage=false){
  let source,objectURL;
  try{
   const response=await fetch(path,{cache:'no-store',signal});
   if(!response.ok)throw new Error(path);
   const blob=await response.blob();
   if(signal.aborted)return;
   if(!asImage&&typeof createImageBitmap==='function'){
    try{source=await createImageBitmap(blob)}catch{} // Fall back to the browser image decoder.
   }
   if(!source&&!signal.aborted){
    objectURL=URL.createObjectURL(blob);
    source=new Image();source.decoding='async';source.src=objectURL;
    await source.decode();
   }
   if(!signal.aborted)return use(source);
  }finally{
   if(source instanceof HTMLImageElement)source.removeAttribute('src');
   else source?.close();
   if(objectURL)URL.revokeObjectURL(objectURL);
  }
 }
 function makeTile(width,height){
  const tile=document.createElement('canvas');tile.width=width;tile.height=height;
  return tile;
 }
 async function withSurface(index,size,signal,use,thumbnail=false){
  const ext=size===4?'webp':'jpg',path=mapPath(size,planets[index].map,ext);
  // Preserve the same JPEG downsampling path as the previous image upload.
  if(index!==2)return withSource(path,signal,use,thumbnail);
  let composite;
  try{
   await withSource(path,signal,image=>{
    composite=makeTile(image.width,image.height);
    composite.getContext('2d').drawImage(image,0,0);
   });
   if(signal.aborted)return;
   const ctx=composite.getContext('2d');
   ctx.globalCompositeOperation='screen';ctx.globalAlpha=size===4?.66:.79;
   try{
    await withSource(mapPath(size,'earth_clouds',ext),signal,cloud=>ctx.drawImage(cloud,0,0,composite.width,composite.height));
   }catch(error){if(size===4)throw error}
   if(!signal.aborted)use(composite);
  }finally{if(composite)composite.width=composite.height=1}
 }
 async function loadDirectAtlas(signal){
  const thumbnails=[];
  let rings;
  try{
   // Offline Lanczos reduction. Assets are selected for the projected
   // diameter, never decode eight inspection-scale globes on the map.
   for(const [index,{color}] of planets.entries()){
    if(signal.aborted)return;
    try{
     const stage=source=>{
      // Match the map thumbnail to the projected angular resolution.
      // Keep the Earth atlas at 1K and load full detail only when borrowed.
      const ceiling=index===2?1024:index===4||index===5?768:512;
      const width=Math.min(ceiling,source.width),tile=makeTile(width,width/2);
      tile.getContext('2d').drawImage(source,0,0,tile.width,tile.height);
      thumbnails.push(tile);
     };
     try{await withSource('assets/lumen/s'+index+'.webp',signal,stage)}
     catch{if(!signal.aborted)await withSurface(index,2,signal,stage,true)}
    }catch{
     if(signal.aborted)return;
     console.warn('Không tải được bề mặt hành tinh',planets[index].map);
     const tile=makeTile(2,1),ctx=tile.getContext('2d');
     ctx.fillStyle=color;ctx.fillRect(0,0,2,1);
     thumbnails.push(tile);
    }
   }
   if(signal.aborted)return;
   try{
    await withSource(mapPath(2,'saturn_ring_alpha','png'),signal,image=>{
     rings=makeTile(image.width,1);
     rings.getContext('2d').drawImage(image,0,Math.floor(image.height/2),image.width,1,0,0,image.width,1);
    });
   }catch{} // The shader already supplies a procedural ring when needed.
   if(signal.aborted)return;
   tiles.push(...thumbnails);
   ringTile=rings;
  }finally{
   if(signal.aborted){
    for(const tile of thumbnails)tile.width=tile.height=1;
    if(rings)rings.width=rings.height=1;
   }
  }
 }
 // Hold GPU resources across synchronous map updates, never across work sessions.
 function deferRelease(immediate=false){
  clearTimeout(releaseTimer);
  releaseTimer=setTimeout(()=>{
   epoch++;
   atlasLoad?.abort();atlasLoad=null;
   for(const p of pool){
    if(!p)continue;
    p.stopListening?.();p.canvas.remove();
    p.dispose?.();p.canvas.width=p.canvas.height=1;
   }
   pool.length=0;
   for(const t of tiles)if(t instanceof HTMLCanvasElement)t.width=t.height=1;
   if(ringTile){ringTile.width=ringTile.height=1;ringTile=null}
   tiles.length=0;loading=null;
  },immediate?0:100);
 }
 const ready=()=>{
  clearTimeout(releaseTimer);
  if(tiles.length)return Promise.resolve();
  if(loading)return loading;
  if(direct()){
   atlasLoad=new AbortController();
   loading=loadDirectAtlas(atlasLoad.signal);
   return loading;
  }
  const ticket=epoch;
  async function load(name,ext='jpg'){
   const path='assets/solarmaps/2k_'+name+'.'+ext;
   const image=new Image();image.decoding='async';image.src=path;
   try{await image.decode();return image}
   catch{console.warn('Không tải được bề mặt hành tinh',path);return null}
  }
  loading=Promise.all([...planets.map(({map})=>load(map)),load('earth_clouds'),load('saturn_ring_alpha','png')]).then(maps=>{
   if(ticket!==epoch)return;
   const clouds=maps[planets.length];
   planets.forEach(({color},index)=>{
    const map=maps[index],clouded=index===2&&map&&clouds;
    if(map&&!clouded){
     tiles.push(map);return;
    }
    const c=document.createElement('canvas');c.width=clouded?map.naturalWidth:2;c.height=clouded?map.naturalHeight:1;
    const ctx=c.getContext('2d');
    if(clouded){
     ctx.drawImage(map,0,0);
     // The grayscale cloud overlay uses black for clear skies.
     ctx.globalCompositeOperation='screen';ctx.globalAlpha=.79;
     ctx.drawImage(clouds,0,0,c.width,c.height);
    }else{
     ctx.fillStyle=color;ctx.fillRect(0,0,c.width,c.height);
    }
    tiles.push(c);
   });
   const rings=maps[planets.length+1];
   if(rings){
    ringTile=document.createElement('canvas');ringTile.width=rings.naturalWidth;ringTile.height=1;
    ringTile.getContext('2d').drawImage(rings,0,Math.floor(rings.naturalHeight/2),ringTile.width,1,0,0,ringTile.width,1);
   }
  });
  return loading;
 };
 const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
 function createGL(index,standalone=false){
  const directRender=direct();
  const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true,preserveDrawingBuffer:false,powerPreference:'low-power'});
  if(!gl)return;
  const program=gl.createProgram();
  function attach(src,stage){
   const s=gl.createShader(stage);gl.shaderSource(s,src);gl.compileShader(s);gl.attachShader(program,s);gl.deleteShader(s);
  }
  attach(vertex,gl.VERTEX_SHADER);attach(fragment,gl.FRAGMENT_SHADER);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniform=n=>gl.getUniformLocation(program,n),loc={};
  for(const name of ['axis','extent','tint','phase','light','earth','atmosphere','seam','ringProfile','realRing','cityLights','nightReady','cirrus','skyReady','wind','scanPhase'])loc[name]=uniform(name);
  const {tilt:angle,pitch:p,ring,air,color}=planets[index];
  gl.uniform4f(loc.axis,Math.cos(angle),Math.sin(angle),Math.cos(p),Math.sin(p));
  gl.uniform1i(loc.earth,index===2);gl.uniform1f(loc.extent,ring?2.12:1.17);
  gl.uniform1f(loc.atmosphere,air);gl.uniform1f(loc.seam,.022);gl.uniform3fv(loc.tint,rgb(color));
  function surfaceTexture(){
   const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   return texture;
  }
  let tex=surfaceTexture();
  let uploaded,detailEpoch=0,nightTex=null,cloudTex=null,lastPose=null,closed=false,detailLoad;
  function dropNight(){
   if(cloudTex){gl.deleteTexture(cloudTex);cloudTex=null;gl.uniform1i(loc.skyReady,0);gl.uniform1i(loc.cirrus,0);delete canvas.dataset.clouds}
   if(nightTex){gl.deleteTexture(nightTex);nightTex=null;gl.uniform1i(loc.nightReady,0);gl.uniform1i(loc.cityLights,0);delete canvas.dataset.night}
  }
  function uploadSurface(tile,width=tile.width){
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,tile);gl.generateMipmap(gl.TEXTURE_2D);
   canvas.dataset.detail=String(width);delete canvas.dataset.compression;
  }
  function uploadClouds(image){
   if(closed||gl.isContextLost())return;
   const cloud=gl.createTexture();gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,cloud);
   try{
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    // WebGL 2 converts greyscale coverage to a single-channel mip chain.
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,gl.RED,gl.UNSIGNED_BYTE,image);
    if(gl.getError()!==gl.NO_ERROR){
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
     if(gl.getError()!==gl.NO_ERROR)throw Error('Missing cloud texture');
    }
    gl.generateMipmap(gl.TEXTURE_2D);gl.uniform1i(loc.cirrus,3);gl.uniform1i(loc.skyReady,1);
    cloudTex=cloud;canvas.dataset.clouds=String(image.width);
   }finally{if(cloudTex!==cloud)gl.deleteTexture(cloud);gl.activeTexture(gl.TEXTURE0)}
  }
  function uploadNight(image){
   nightTex=gl.createTexture();gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,nightTex);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.generateMipmap(gl.TEXTURE_2D);
   gl.uniform1i(loc.cityLights,2);gl.uniform1i(loc.nightReady,1);gl.activeTexture(gl.TEXTURE0);
  }
  // A KTX1 file contains a complete, GPU-native ASTC mip chain. On Apple
  // Silicon it can be uploaded without expanding a 4K image into RGBA on
  // both sides of WebKit's process boundary. Validate every level first.
  async function packedDetail(name,slot,signal){
   if(!gl.getExtension('WEBGL_compressed_texture_astc'))return false;
   let next;
   const active=()=>!signal.aborted&&!closed&&!gl.isContextLost();
   try{
    const r=await fetch('assets/atlas/'+name+'.ktx',{signal,cache:'no-store'});
    if(!r.ok||!active())return false;
    const payload=await r.arrayBuffer();
    if(!active()||payload.byteLength<68)return false;
    const h=new DataView(payload),int=i=>h.getUint32(i,true);
    if(int(0)!==0x58544bab||int(4)!==0xbb313120||int(8)!==0x0a1a0a0d||int(12)!==0x04030201||
       int(16)!==0||int(24)!==0||int(36)!==4096||int(40)!==2048||int(44)||int(48)||int(52)!==1||int(56)!==13||int(60)!==0)return false;
    const fmt=int(28),bs=fmt===0x93b4?6:fmt===0x93b7?8:0;
    if(!bs)return false;
    const levels=[];let pos=64;
    for(let level=0;level<13;level++){
     const w=Math.max(1,4096>>level),h=Math.max(1,2048>>level);
     const bytes=Math.ceil(w/bs)*Math.ceil(h/bs)*16;
     if(pos+4+bytes>payload.byteLength||int(pos)!==bytes)return false;
     levels.push([level,w,h,new Uint8Array(payload,pos+4,bytes)]);pos+=4+bytes;
    }
    if(pos!==payload.byteLength)return false;
    next=gl.createTexture();gl.activeTexture(gl.TEXTURE0+slot);gl.bindTexture(gl.TEXTURE_2D,next);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    for(const [level,w,h,data] of levels)gl.compressedTexImage2D(gl.TEXTURE_2D,level,fmt,w,h,0,data);
    if(gl.getError()!==gl.NO_ERROR||!active())return false;
    if(slot===0){
     gl.deleteTexture(tex);tex=next;canvas.dataset.detail='4096';canvas.dataset.compression='astc';
    }else if(slot===3){
     cloudTex=next;gl.uniform1i(loc.cirrus,3);gl.uniform1i(loc.skyReady,1);canvas.dataset.clouds='4096';
    }else{
     nightTex=next;gl.uniform1i(loc.cityLights,2);gl.uniform1i(loc.nightReady,1);canvas.dataset.night='4096';
    }
    next=null;return true;
   }catch{return false}
   finally{
    if(next)gl.deleteTexture(next);
    if(!closed){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex)}
   }
  }
  async function loadDirectDetail(signal){
   const paintCurrent=()=>{if(lastPose)paint(...lastPose)};
   const show=tile=>{if(!closed&&!gl.isContextLost()){uploadSurface(tile);paintCurrent()}};
   // Keep the small globe visible until its final texture is ready. Allocating
   // an intermediate 2K mip chain here doubles the peak during rapid switching.
   const cancelled=()=>signal.aborted||closed||gl.isContextLost();
   if(cancelled())return;
   let ready=false;
   if(index<=5&&gl.getParameter(gl.MAX_TEXTURE_SIZE)>=4096){
    try{
     const native=await packedDetail(planets[index].map,0,signal);
     if(cancelled())return;
     if(native)paintCurrent();
     else await withSource(mapPath(4,planets[index].map,'webp'),signal,show);
     ready=true;
     if(index===2&&!cancelled()){
      if(await packedDetail('earth_clouds',3,signal))paintCurrent();
      else if(!cancelled())await withSource(mapPath(4,'earth_clouds','webp'),signal,image=>{
       if(!cancelled()){uploadClouds(image);paintCurrent()}
      });
     }
    }catch{}
   }
   if(!ready&&!cancelled())try{await withSurface(index,2,signal,show)}catch{}
   if(cancelled())return;
   if(index===2&&!signal.aborted){
    try{
     if(await packedDetail('earth_nightmap',2,signal))paintCurrent();
     else if(!cancelled())await withSource(mapPath(4,'earth_nightmap','webp'),signal,image=>{
      if(!cancelled()){uploadNight(image);paintCurrent()}
     });
    }catch{}
   }
  }
  // Only the globe being inspected needs the highest mip chain. Release it
  // on return to the orrery and reject late completions from other views.
  function loadDetail(){
   const ticket=++detailEpoch;
   const valid=()=>!closed&&uploaded&&ticket===detailEpoch&&!gl.isContextLost();
   if(index>5||gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096)return;
   async function read(name){
    const img=new Image();img.decoding='async';img.src='assets/solarmaps/4k_'+name+'.webp';await img.decode();return img
   }
   const surface=read(planets[index].map),clouds=index===2?read('earth_clouds'):null;
   Promise.all([surface,clouds]).then(([image,cloud])=>{
    if(!valid())return;
    let tile=image;
    if(cloud){
     tile=document.createElement('canvas');tile.width=image.naturalWidth;tile.height=image.naturalHeight;
     const ctx=tile.getContext('2d');ctx.drawImage(image,0,0);
     ctx.globalCompositeOperation='screen';ctx.globalAlpha=.66;ctx.drawImage(cloud,0,0);
    }
    uploadSurface(tile,4096);
    if(cloud)tile.width=tile.height=1;
    if(lastPose)paint(...lastPose);
   }).catch(()=>{}); // Keep the 2K map if the higher-resolution variant is missing.
   if(index===2)read('earth_nightmap').then(img=>{
    if(!valid())return;
    uploadNight(img);
    if(lastPose)paint(...lastPose);
   }).catch(()=>{});
  }
  function upload(detail){
   if(directRender){
    if(detail===uploaded)return;
    if(uploaded===undefined||!detail){
     detailLoad?.abort();detailLoad=null;
     dropNight();delete canvas.dataset.compression;delete canvas.dataset.night;
     // Drop the whole detail mip chain before allocating the thumbnail.
     if(uploaded){gl.deleteTexture(tex);tex=surfaceTexture()}
     uploadSurface(tiles[index]);
    }
    uploaded=detail;
    if(detail){detailLoad=new AbortController();loadDirectDetail(detailLoad.signal)}
    return;
   }
   const surface=tiles[index],full=detail||surface.width<=1024;
   if(full===uploaded)return;
   const thumbnail=full?null:document.createElement('canvas');
   if(thumbnail){
    thumbnail.width=1024;thumbnail.height=512;
    thumbnail.getContext('2d').drawImage(surface,0,0,1024,512);
   }
   uploadSurface(thumbnail||surface);
   if(thumbnail)thumbnail.width=thumbnail.height=1;
   uploaded=full;
   if(full&&detail)loadDetail();
   else{
    detailEpoch++;
    dropNight();
   }
  }
  let ringTex;
  function uploadRing(tile){
   ringTex=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,ringTex);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,tile);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   gl.uniform1i(loc.ringProfile,1);gl.uniform1i(loc.realRing,1);
  }
  if(!standalone&&ring&&ringTile)uploadRing(ringTile);
  async function loadSingle(signal){
   const day=source=>{if(!closed&&!gl.isContextLost())uploadSurface(source)};
   if(index===2){
    await withSource(mapPath(2,'earth_daymap'),signal,day);
    if(!closed&&!signal.aborted){
     try{await withSource(mapPath(2,'earth_clouds'),signal,uploadClouds)}catch{} // Daylight still works offline.
    }
   }else await withSurface(index,2,signal,day);
   if(!ring||closed||signal.aborted||gl.isContextLost())return;
   try{
    await withSource(mapPath(2,'saturn_ring_alpha','png'),signal,image=>{
     if(closed||gl.isContextLost())return;
     const strip=makeTile(image.width,1);
     try{
      strip.getContext('2d').drawImage(image,0,Math.floor(image.height/2),image.width,1,0,0,image.width,1);
      uploadRing(strip);
     }finally{strip.width=1}
    });
   }catch{} // Saturn's shader has its own fallback ring profile.
  }
  function paint(phase,light,angleOffset=0,pitchOffset=0,seconds=0,scan=0){
   lastPose=[phase,light,angleOffset,pitchOffset,seconds,scan];
   gl.uniform1f(loc.scanPhase,scan);
   if(index===2)gl.uniform1f(loc.wind,seconds);
   const az=angle+angleOffset;
   let elev=p+pitchOffset;
   if(Math.abs(elev)<.002)elev=elev<0?-.002:.002;
   gl.uniform4f(loc.axis,Math.cos(az),Math.sin(az),Math.cos(elev),Math.sin(elev));
   gl.uniform1f(loc.phase,phase);gl.uniform3fv(loc.light,light);
   gl.drawArrays(gl.TRIANGLES,0,3);
  }
  return {canvas,mode:'webgl2',loadSingle,get lost(){return gl.isContextLost()},dispose(){
   closed=true;detailLoad?.abort();if(cloudTex)gl.deleteTexture(cloudTex);if(nightTex)gl.deleteTexture(nightTex);gl.deleteTexture(tex);if(ringTex)gl.deleteTexture(ringTex);gl.deleteProgram(program);
   gl.getExtension('WEBGL_lose_context')?.loseContext();
  },resize(size,detail){
   if(canvas.width!==size||canvas.height!==size){canvas.width=canvas.height=size;gl.viewport(0,0,size,size)}
   if(detail!==undefined)upload(detail);
  },paint};
 }
 function createFocus(index){
  const painter=createGL(index,true);
  if(!painter)return;
  const {phase,period,ring}=planets[index],light=[-.66,-.30,.68];
  return {canvas:painter.canvas,ring,load:painter.loadSingle,resize:painter.resize,dispose:painter.dispose,
   draw(seconds){painter.paint(phase+seconds/(period*5),light,0,0,seconds)}};
 }
 // Software path uses the same spherical UV projection and time-based lighting.
 function createCPU(index){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const tile=document.createElement('canvas');tile.width=1024;tile.height=512;
  const sampler=tile.getContext('2d');sampler.drawImage(tiles[index],0,0,1024,512);
  const data=sampler.getImageData(0,0,1024,512).data;
  tile.width=tile.height=1;
  const {tilt:a,pitch:b,ring,color,air}=planets[index],shade=rgb(color);
  const ringData=ring&&ringTile&&ringTile.getContext('2d').getImageData(0,0,ringTile.width,1).data;
  const c=Math.cos(a),s=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
  let table,rings,buf;
  return {canvas,mode:'canvas2d',resize(size,detail){
   size=Math.min(detail?320:192,size);if(buf&&canvas.width===size)return;
   canvas.width=canvas.height=size;buf=ctx.createImageData(size,size);
   const extent=ring?2.12:1.17,rows=[],overlay=[];
   for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4,X=((x+.5)/size*2-1)*extent,Y=((y+.5)/size*2-1)*extent,z2=1-X*X-Y*Y;
    const u=X*c+Y*s,v=-X*s+Y*c;
    if(ring&&(z2<0||-v*cb/sb>Math.sqrt(z2))){
     const r=Math.hypot(u,v/sb);
     if(ringData&&r>1.17&&r<2.04){
      const q=Math.floor((r-1.17)/.87*(ringData.length/4))*4;
      const opacity=ringData[q+3]/255;
      if(opacity>0)overlay.push(i,ringData[q]*1.13+43,ringData[q+1]*1.13+43,ringData[q+2]*1.13+43,opacity,z2>0);
     }else if(!ringData&&r>1.22&&r<2.01&&Math.abs(r-1.74)>.013){
      overlay.push(i,202,174,138,.6+.19*Math.sin(68*r)+.13*Math.sin(150*r),z2>0);
     }
    }
    if(z2<=0)continue;
    const Z=Math.sqrt(z2);
    const lat=Math.asin(Math.min(1,Math.max(-1,v*cb+Z*sb))),lon=Math.atan2(u,Z*cb-v*sb);
    rows.push(i,X,Y,Z,lon*1024/(2*Math.PI),Math.min(511,Math.floor(256+512*lat/Math.PI))*1024,(1-Z)**3);
   }
   table=new Float32Array(rows);
   rings=new Float32Array(overlay);
  },paint(phase,L){
   const out=buf.data,shift=phase*1024;
   for(let i=0;i<table.length;i+=7){
    const j=table[i],rim=table[i+6];
    const q=((Math.floor(table[i+4]+shift)&1023)+table[i+5])*4;
    const diffuse=table[i+1]*L[0]+table[i+2]*L[1]+table[i+3]*L[2];
    const light=Math.sqrt(Math.max(0,Math.min(1,(diffuse+.31)/1.28)));
    for(let k=0;k<3;k++)out[j+k]=5+data[q+k]*(.29+light*.63)+rim*shade[k]*air*(62+light*150);
    out[j+3]=255;
   }
   for(let i=0;i<rings.length;i+=6){
    const p=rings[i],alpha=rings[i+4],overBody=rings[i+5];
    for(let k=0;k<3;k++)out[p+k]=overBody?out[p+k]*(1-alpha)+rings[i+k+1]*alpha:rings[i+k+1];
    out[p+3]=overBody?255:alpha*255;
   }
   ctx.putImageData(buf,0,0);
  }};
 }
 function mount(node,i,_color,redraw,slot=i){
  if(pool[slot]&&pool[slot].realm!==i){
   const old=pool[slot];old.stopListening?.();old.dispose?.();old.canvas.remove();pool[slot]=null;
  }
  let painter;
  const {ring=false,period,phase,tilt,pitch}=planets[i];
  const item={node,ring,
   detach(){painter?.stopListening?.();painter=null},
   park(){if(painter?.mode==='webgl2')painter.resize(1,false)},
   pose(time,roll=0,elevation=0,longitude=0){
    const gl=painter?.mode==='webgl2';
    return {phase:phase+time/period+longitude,angle:tilt+(gl?roll:0),pitch:pitch+(gl?elevation:0),gl};
   },resize(diameter,detail=false){
   const size=Math.min(detail?(ring?1696:1472):512,Math.max(96,Math.round(diameter*(ring?2.12:1.17)*Math.min(2,Math.max(1.5,devicePixelRatio)))));
   if(painter)painter.resize(size,detail);
  },draw(t,light,roll=0,elevation=0,longitude=0,scan=0){
   if(!painter)return;
   painter.paint(phase+t/period+longitude,light,roll,elevation,t,scan);
  }};
  function install(p){
   const prior=painter?.canvas;
   const borrowed=prior?.parentElement?.classList.contains('globeStage');
   p.realm=i;painter=p;node.classList.add('textured');
   node.style.setProperty('--span',ring?'212%':'117%');
   p.canvas.setAttribute('aria-hidden','true');node.dataset.renderer=p.mode;
   if(borrowed){prior.replaceWith(p.canvas);p.canvas.parentElement.dispatchEvent(new Event('rendererchanged'))}
   else node.replaceChildren(p.canvas);
   p.stopListening?.();
   if(p.mode==='webgl2'){
    const fallback=e=>{
     e.preventDefault();if(!node.isConnected){pool[slot]=null;return}
     install(pool[slot]=createCPU(i));redraw();
    };
    p.canvas.addEventListener('webglcontextlost',fallback,{once:true});
    p.stopListening=()=>p.canvas.removeEventListener('webglcontextlost',fallback);
   }
  }
  if(!pool[slot]){
   try{pool[slot]=createGL(i)}catch(error){console.warn('WebGL',error.message)}
   if(!pool[slot])pool[slot]=createCPU(i);
  }else if(pool[slot].lost){
   pool[slot].stopListening?.();pool[slot].canvas.remove();pool[slot]=createCPU(i);
  }
  install(pool[slot]);return item;
 }
 function releaseSlot(slot){
  const item=pool[slot];if(!item)return;
  item.stopListening?.();item.dispose?.();item.canvas.remove();pool[slot]=null
 }
 return {ready,mount,deferRelease,releaseSlot,createFocus,arrivalMap:(i,signal,cb)=>withSurface(i,2,signal,cb)};
})();
