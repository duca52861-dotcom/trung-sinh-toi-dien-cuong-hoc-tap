'use strict';
// This is the same small film program that produces the 60p deliverables.
// One draw call. No depth buffers, videos, per-frame readback or mesh loading.
const FlightRenderer=(()=>{
 const vs=`#version 300 es
 void main(){vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0.,1.);}`;
 function prepare(canvas,signal,launch){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
  if(!gl)throw Error('WebGL2 unavailable');
  const program=gl.createProgram(),textures=[],stages=[];
  let gone=false,loc=null,startReleased=false,pending=null,frames=0;
  function destroy(){
   if(gone)return;
   gone=true;
   for(const tex of textures)if(tex)gl.deleteTexture(tex);
   for(const shader of stages)gl.deleteShader(shader);
   gl.deleteProgram(program);textures.length=0;
   if(!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  function upload(slot,picture){
   if(gone||signal.aborted)return;
   gl.activeTexture(gl.TEXTURE0+slot);gl.bindTexture(gl.TEXTURE_2D,textures[slot]);
   gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,slot<2||slot===6||slot>=9);
   if(picture)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,picture);
   else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([2,5,14,255]));
   gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  }
  async function read(path,slot){
   const image=new Image();image.decoding='async';image.src='assets/'+path;
   try{await image.decode();if(!gone&&!signal.aborted)upload(slot,image)}
   finally{image.removeAttribute('src')}
  }
  const maps=['ship','carrier','sky','stream','globe','cities','rear','altitude','skyline','creature','eruption'];
  function allocate(i){
   textures[i]=gl.createTexture();upload(i,null);
   for(const f of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,f,i===3?gl.REPEAT:gl.CLAMP_TO_EDGE);
   for(const f of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,f,gl.LINEAR);
  }
  async function activate(){
   for(const [kind,code] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,FlightGLSL]]){
    const shader=gl.createShader(kind);stages.push(shader);
    gl.shaderSource(shader,code);gl.compileShader(shader);gl.attachShader(program,shader);
   }
   gl.linkProgram(program);
   for(let i=0;i<6;i++)allocate(i);
   // Decode and upload one plate at a time. A parallel launch held four CPU
   // copies alongside the previous screen and the new Metal-backed canvas.
   for(const [path,index] of [['veil.webp',2],['flight/filaments.webp',3],['battle/interceptor.webp',0],...(launch?[['battle/ark.webp',1]]:[])]){
    if(gone||signal.aborted)return;
    await read(path,index);
   }
   if(gone||signal.aborted)return;
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(stages.map(sh=>gl.getShaderInfoLog(sh)).join(' ')+gl.getProgramInfoLog(program));
   for(const sh of stages){gl.detachShader(program,sh);gl.deleteShader(sh)}
   stages.length=0;
   gl.useProgram(program);
   loc=gl.getUniformLocation(program,'u[0]');
   maps.forEach((k,i)=>gl.uniform1i(gl.getUniformLocation(program,k),i<6?i:0));
   gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
  }
  async function loadArrival(i,kind){
   // Keep the five arrival maps unallocated during long work sessions.
   for(let j=6;j<maps.length;j++){allocate(j);gl.uniform1i(gl.getUniformLocation(program,maps[j]),j)}
   await Promise.all([Celestial.arrivalMap(i,signal,img=>upload(4,img)),i===2?read('flight/night.webp',5).catch(()=>{}):null,
    read('battle/rear.webp',6)]);
   // Limit the number of decoded CPU copies simultaneously in flight.
   for(const pair of [[['altitude',7],['city-'+i,8]],[[kind?'manta':'titan',9],['eruption',10]]]){
    if(gone||signal.aborted)return;
    await Promise.all(pair.map(([name,slot])=>read('battle/'+name+'.webp',slot)));
   }
  }
  function destination(i,kind){return pending||(pending=loadArrival(i,kind))}
  function resize(w,h){
   if(gone||canvas.width===w&&canvas.height===h)return;
   canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);
  }
  function draw(uniforms){
   if(gone||!loc)return;
   if(!startReleased&&uniforms[8]>=FlightCamera.launch){startReleased=true;upload(1,null)}
   uniforms[0]=canvas.width;uniforms[1]=canvas.height;
   gl.uniform4fv(loc,uniforms);gl.drawArrays(gl.TRIANGLES,0,3);frames++;
  }
  const ready=activate();
  return {resize,draw,ready,destination,destroy,get frames(){return frames},get resolution(){return [canvas.width,canvas.height]},get buffers(){return textures.length+1}};
 }
 return {prepare};
})();
