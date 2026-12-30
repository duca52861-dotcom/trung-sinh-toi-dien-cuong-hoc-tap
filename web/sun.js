'use strict';
const SolarStar=(()=>{
 const extent=1.88,frameInterval=1000/25;
 const vertex=`#version 300 es
 out vec2 point;
 void main(){
  vec2 xy=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  point=2.*xy-1.;
  gl_Position=vec4(point,0.,1.);
 }`;
 const fragment=`#version 300 es
 precision highp float;
 in vec2 point;
 out vec4 pixel;
 uniform sampler2D photosphere;
 uniform float seconds,edge;
 const float TAU=6.283185307;
 const float PI=3.141592654;

 float arch(vec2 p,float angle,float width,float height,float bend,float age){
  vec2 axis=vec2(cos(angle),sin(angle));
  vec2 tangent=vec2(-axis.y,axis.x);
  float u=dot(p,tangent)/width;
  float v=(dot(p,axis)-.967)/height;
  v+=bend*u+.045*sin(u*5.+seconds*.17+age);
  float distanceToLoop=abs(length(vec2(u,v))-1.);
  float root=smoothstep(-.18,.18,v)*(1.-smoothstep(1.02,1.14,abs(u)));
  float filament=exp(-distanceToLoop*19.);
  float sheath=exp(-distanceToLoop*7.);
  float flow=.68+.32*sin(u*5.-v*4.+seconds*.42+age);
  return root*(.61*filament+.39*sheath)*flow;
 }

 void main(){
  vec2 p=point*1.88;
  float r=length(p);
  if(r>1.82){pixel=vec4(0.);return;}
  float disc=1.-smoothstep(1.-edge,1.+edge,r);
  float a=atan(p.y,p.x);
  float altitude=max(0.,r-1.);
  float regions=.58+.21*sin(a*3.+.7)+.13*sin(a*5.-1.5)+.08*cos(a*9.+3.1);
  float corona=(.19*exp(-altitude*17.)+.10*exp(-altitude*5.))
              *(.47+regions*.81)*(1.-smoothstep(1.46,1.80,r));
  // Filaments drift at three different angular frequencies. Avoid a fixed
  // radial starburst while retaining the fine edge at small display sizes.
  float filaments=.50+.19*sin(a*36.+sin(a*7.-seconds*.6)*3.5+altitude*8.)
                   +.18*cos(a*72.+seconds*.32+altitude*23.+2.*sin(a*9.))
                   +.13*sin(a*119.-seconds*.53+sin(a*26.)*2.);
  corona+=pow(max(.0,filaments),2.8)*(.47+.6*regions)*exp(-altitude*7.8);
  float chromosphere=.46*exp(-altitude*(70.+22.*sin(a*11.+1.)))*(.42+.65*regions);
  float flare=0.;
  if(r>.995&&r<1.27){
   flare+=arch(p,.70,.184,.158,.13,1.4);
   flare+=.63*arch(p,.75,.215,.133,-.04,2.2);
   flare+=arch(p,2.56,.115,.113,-.10,3.1);
   flare+=.73*arch(p,-1.99,.133,.101,.18,4.8);
   flare+=.59*arch(p,-.37,.082,.076,-.22,7.2);
  }
  float glow=clamp(corona+chromosphere+.55*flare,0.,.88);
  vec3 glowColor=mix(vec3(.90,.16,.032),vec3(1.,.54,.18),clamp(chromosphere+flare,0.,1.));
  vec3 body=vec3(0.);
  if(disc>0.){
   float z=sqrt(max(0.,1.-dot(p,p)));
   vec3 normal=vec3(p,z)*vec3(1.,-1.,1.);
   vec2 polar=mat2(.976,-.219,.219,.976)*normal.xy;
   float lat=asin(clamp(polar.y,-.9999,.9999));
   float lon=atan(polar.x,normal.z);
   vec2 uv=vec2(.40+lon/TAU+seconds*(.0047-.0008*abs(polar.y)),.5+lat/PI);
   vec2 dx=dFdx(uv),dy=dFdy(uv);
   vec3 source=textureGrad(photosphere,uv,dx,dy).rgb;
   float waves=sin(uv.x*31.+lat*16.+seconds*.76);
   vec2 cells=uv*4.1+vec2(.17+.0015*seconds,.13+.009*waves);
   float grain=textureGrad(photosphere,cells,dx*4.1,dy*4.1).g;
   float granulation=(grain-.44)*(.13+.09*sin(seconds*.58+lat*21.));
   float heat=clamp(.17+source.g*.68+source.b*.15+granulation,0.,1.);
   vec3 low=vec3(.53,.082,.013),mid=vec3(1.,.425,.096),high=vec3(1.,.91,.59);
   body=mix(mix(low,mid,smoothstep(.03,.62,heat)),high,smoothstep(.50,.97,heat));
   body*=.68+.32*pow(z,.54);
   body+=vec3(.24,.087,.016)*exp(-abs(r-.991)*95.)*(.50+regions);
  }
  float alpha=disc+(1.-disc)*glow;
  vec3 emission=body*disc+glowColor*glow*(1.-disc);
  pixel=vec4(min(vec3(alpha),emission),alpha);
 }`;

 function mount(element){
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false,
   premultipliedAlpha:true,powerPreference:'low-power'});
  if(!gl)return null;
  const program=gl.createProgram();
  for(const [source,type] of [[vertex,gl.VERTEX_SHADER],[fragment,gl.FRAGMENT_SHADER]]){
   const shader=gl.createShader(type);
   gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
   console.warn('SolarStar',gl.getProgramInfoLog(program));
   gl.deleteProgram(program);gl.getExtension('WEBGL_lose_context')?.loseContext();
   return null;
  }
  gl.useProgram(program);
  const texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  const timeLoc=gl.getUniformLocation(program,'seconds'),edgeLoc=gl.getUniformLocation(program,'edge');
  canvas.className='solarStarCanvas';
  canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style,{
   position:'absolute',left:'50%',top:'50%',width:'188%',height:'188%',
   transform:'translate(-50%,-50%)',pointerEvents:'none',visibility:'hidden'
  });
  element.append(canvas);

  let ready=false,shown=false,disposed=false,seconds=0,lastSecond=NaN,nextPaint=-Infinity;
  function paint(force=false){
   if(!ready||disposed||gl.isContextLost())return;
   const now=performance.now();
   if(!force&&(seconds===lastSecond||now<nextPaint))return;
   lastSecond=seconds;
   nextPaint=(force||now-nextPaint>=frameInterval?now:nextPaint)+frameInterval;
   gl.uniform1f(timeLoc,seconds);
   gl.drawArrays(gl.TRIANGLES,0,3);
   if(!shown){
    canvas.style.visibility='visible';
    element.classList.add('starReady');
    shown=true;
   }
  }
  function resize(diameterCSS){
   if(disposed||!Number.isFinite(diameterCSS)||diameterCSS<=0)return;
   const size=Math.max(96,Math.min(736,Math.round(diameterCSS*extent*Math.min(2,devicePixelRatio||1))));
   if(canvas.width===size&&canvas.height===size)return;
   canvas.width=canvas.height=size;
   gl.viewport(0,0,size,size);gl.uniform1f(edgeLoc,extent/size*1.35);
   paint(true);
  }
  function dispose(){
   if(disposed)return;
   disposed=true;
   element.classList.remove('starReady');
   canvas.removeEventListener('webglcontextlost',dispose);
   canvas.remove();
   if(!gl.isContextLost()){
    gl.deleteTexture(texture);gl.deleteProgram(program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
   }
   canvas.width=canvas.height=1;
  }
  canvas.addEventListener('webglcontextlost',dispose,{once:true});
  resize(element.clientWidth||96);
  const image=new Image();
  image.decoding='async';image.src='assets/lumen/s9.webp';
  image.decode().then(()=>{
   if(disposed)return;
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
   gl.generateMipmap(gl.TEXTURE_2D);
   if(gl.getError()!==gl.NO_ERROR){dispose();return}
   ready=true;paint(true);
  }).catch(dispose);
  return {resize,draw(time){if(Number.isFinite(time)){seconds=time;paint()}},dispose};
 }
 return {mount};
})();
