'use strict';
// Shared film program. Coordinates are measured down from the top of the plate.
const FlightGLSL=`#version 300 es
precision highp float;
uniform vec4 u[6];
uniform sampler2D ship,carrier,sky,stream,globe,cities,rear,altitude,skyline,creature,eruption;
out vec4 fragColor;
#define HULL(p) textureLod(ship,p,0.)
#define CARRIER(p) textureLod(carrier,p,0.)
#define SKY(p) textureLod(sky,p,0.).rgb
#define STREAM(p) textureLod(stream,p,0.).rgb
#define WORLD(p) textureLod(globe,p,0.).rgb
#define CITIES(p) textureLod(cities,p,0.).rgb
#define REAR(p) textureLod(rear,p,0.)
#define ALTITUDE(p) textureLod(altitude,p,0.).rgb
#define SKYLINE(p) textureLod(skyline,p,0.).rgb
#define ERUPTION(p) textureLod(eruption,p,0.)
#define PLATE sampler2D
#define TAP(t,p) textureLod(t,p,0.)
// Local frame: positive X points towards the engines, Y down. Velocities
// of the stars are integrated analytically along a camera ray.
#define TAU 6.28318530718
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float bell(float x){return exp(-x*x);}
float pulse(vec2 d,vec2 ext){vec2 q=d/ext;return exp(-dot(q,q));}
vec2 turn(vec2 p,float r){float c=cos(r),s=sin(r);return vec2(p.x*c-p.y*s,p.x*s+p.y*c);}
float hash2(vec2 p){
 vec3 q=fract(vec3(p.x,p.y,p.x)*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
float noise2(vec2 s){
 vec2 k=floor(s),f=fract(s);f=f*f*(3.-2.*f);
 return mix(mix(hash2(k),hash2(k+vec2(1.,0.)),f.x),mix(hash2(k+vec2(0.,1.)),hash2(k+1.),f.x),f.y);
}
vec2 coverPlate(vec2 q,float aspect,float original){
 return vec2(.5)+(q-.5)*min(vec2(1.),vec2(aspect/original,original/aspect));
}
vec3 scratch(vec2 p,float seed,float rows,float cols,float cycles,float time,float speed,float width,float cr){
 // Cylindrical coordinates in flight space. Wrapping by an integer number
 // of cells gives the same geometry and velocity at both ends of a loop.
 float r=length(p);
 float az=atan(p.y,p.x)/TAU+.5;
 vec2 grid=vec2(log(max(.021,r))*cols+time*cycles,az*rows);
 vec2 cell=floor(grid);
 cell.x-=cycles*floor(cell.x/cycles);cell.y-=rows*floor(cell.y/rows);
 cell+=vec2(seed,.317*seed);
 float k=hash2(cell);
 if(k<cr)return vec3(0.);
 vec2 offset=vec2(.32+.36*hash2(cell+1.53),.13+.74*hash2(cell+5.05));
 vec2 d=(fract(grid)-offset)*vec2(r/cols,r*TAU/rows);
 float halfWidth=width*(.54+.85*hash2(cell+3.39))*(.84+.18*r);
 float halfLen=halfWidth*(1.2+speed*r*25.*(.36+1.43*hash2(cell+7.26)));
 float radial=d.x/max(halfLen,.00015),tangent=d.y/max(halfWidth,.0001);
 float fade=smoothstep(.085,.30,r)*(1.-smoothstep(.39,.496,abs(fract(grid.x)-.5)));
 float streak=exp(-radial*radial-tangent*tangent)+.145*exp(-.65*radial*radial-.085*tangent*tangent);
 float warm=hash2(cell+28.33);
 vec3 tint=mix(vec3(.42,.68,1.),vec3(.94,.975,1.),warm);
 if(warm>.96)tint=vec3(1.,.77,.55);
 return tint*fade*streak*(.22+.94*pow(k,4.));
}
vec3 plasma(vec2 q,vec2 origin,float rot,float a,float seed,float power,float peak){
 vec2 p=turn(q-origin,rot);
 float x=p.x,y=p.y;
 float z=max(x,0.);
 float jitter=(1.-exp(-z*.016))*(sin(z*.034-8.*a+seed)*.73+1.56*sin(z*.013-4.*a+seed));
 float d=abs(y+jitter-.004*z*sin(3.*a+seed));
 float strength=power*(.96+.055*sin(7.*a+seed)+.022*cos(15.*a));
 float size=(7.3*exp(-z*.014)+1.28+.45*sin(4.*a+seed))*(.82+.28*strength+.38*peak);
 float cover=smoothstep(-26.,6.,x)*exp(-z/(218.+140.*peak+power*150.));
 float gases=(.98+.125*sin(.068*x-15.*a)+.065*sin(.15*x-31.*a+seed));
 float core=bell(d/size);
 float ribbon=exp(-d/(size*3.12))*(.55+.45*bell(z*.004));
 vec3 light=vec3(1.25,1.48,1.75)*core+vec3(.13,.41,.91)*ribbon+vec3(.048,.144,.4)*exp(-d/(24.+z*.03));
 return light*(cover*strength*gases*(1.+.42*peak));
}
vec3 glint(vec2 p,vec2 center,float k){
 vec2 d=turn(p-center,.49);
 return vec3(.77,.86,1.)*k*(pulse(d,vec2(8.4,4.1))+.59*pulse(d,vec2(39.,1.18))+.38*pulse(d,vec2(1.58,14.))+.13*pulse(d,vec2(42.,22.)));
}
// Ray / inclined plate intersection. The supplied hull plates retain their exact
// silhouettes. Their depths, planes, optical axes and lighting vary independently.
vec2 planeAt(vec2 v,vec2 incline){
 return v/max(.52,1.-dot(v,incline));
}
vec3 flare(vec2 v,vec3 rgb,float k,float r){
 vec2 f=v/r;
 float h=dot(f,f);
 return k*rgb*(.21/(.27+h*3.1)+1.68*exp(-63.*h)+.29*pulse(f,vec2(2.7,.024))+.25*pulse(f,vec2(.024,.46)));
}
vec3 planetTint(float i){
 if(i==0.)return vec3(.77,.8,.88);
 if(i==1.)return vec3(1.,.61,.255);
 if(i==2.)return vec3(.18,.53,1.);
 if(i==3.)return vec3(1.,.44,.22);
 if(i==4.)return vec3(1.,.75,.54);
 if(i==5.)return vec3(1.,.81,.55);
 if(i==6.)return vec3(.32,.91,.96);
 return vec3(.24,.48,1.);
}
// All distances shared by the two cameras are in frame heights. Screen y is down.
// Visibility, energy and recoil are authored in seconds, independent of frame rate.
float gate(float x,float a,float b,float c,float d){return smoothstep(a,b,x)*(1.-smoothstep(c,d,x));}
float hump(float t,float centerTime,float falloff){return bell((t-centerTime)/falloff);}
float fnoise(vec2 p){
 return noise2(p)*.54+noise2(p*2.142+1.82)*.29+noise2(p*4.49-.98)*.17;
}
vec2 jolts(float t){
 return vec2(.42*cos(61.*t)+.58*sin(39.4*t),.63*sin(48.*t+.13)+.37*cos(80.45*t+.4));
}
vec2 axisUnit(vec2 p){return p/max(length(p),.00001);}
vec2 basis(vec2 p,vec2 axis){return vec2(dot(axis,p),p.y*axis.x-axis.y*p.x);}
vec4 isolated(PLATE tex,vec2 p){
 if(p.x<=0.||p.y<=0.||p.x>=1.||p.y>=1.)return vec4(0.);
 return TAP(tex,p)*smoothstep(0.,.005,min(min(p.x,p.y),min(1.-p.x,1.-p.y)));
}
vec3 overPlate(vec3 c,vec4 layer){return c*(1.-layer.a)+layer.rgb;}
vec3 blaze(vec2 p,vec3 tone,float r,float power){
 vec2 f=p/max(.0001,r);
 float d=length(f);
 float glow=1.15*exp(-d*3.13)+.088*exp(-d*.86);
 return ((.53*vec3(.835,.965,1.)+.79*tone)*exp(-d*d*19.)+
         tone*(glow+.36*pulse(f,vec2(3.5,.032))+.16*pulse(f,vec2(.041,.51))))*power;
}
// Long-exposure slivers. The angular index is fixed in time, and a particle's
// radius and projected length follow its own depth, drag and delayed birth.
vec3 fragments(vec2 p,float life,float seed,float count,float extent,vec3 tone){
 if(life<=0.||life>=1.65)return vec3(0.);
 float angle=atan(p.y,p.x)/TAU+.5;
 float sector=angle*count;
 float cell=floor(sector);
 vec2 key=vec2(cell+seed,seed+1.7);
 float h=hash2(key),v=hash2(key+9.32);
 float t=life-.16*h;
 float duration=.47+.99*v;
 if(t<=0.||t>=duration)return vec3(0.);
 float speed=.58+1.58*hash2(key+.46);
 float r=length(p),reach=extent*(.037+(1.-exp(-1.91*t))*speed*.57);
 float len=.002+extent*(.012+.116*sq(v))*(1.-sat(t/duration));
 float side=((fract(sector)-.5)*.99+.61*(h-.5))*(TAU/count)*r;
 float transverse=side/(.00065+.00124*v);
 float longitudinal=(r-reach)/len;
 float streak=bell(longitudinal)*(bell(transverse)+.193*bell(transverse*.33));
 return mix(tone,vec3(1.,.97,.883),.81*h)*streak*(1.-smoothstep(.21*duration,duration,t))*(.66+v);
}
// A turbulent pressure front. A thin hot shock is followed by two colder
// expanding shells. The illumination is anisotropic along the firing axis.
vec3 shockArc(vec2 p,float r,float w,float strength,vec3 rgb,float t){
 if(strength<.00001)return vec3(0.);
 float d=length(p),band=d-r;
 if(abs(band)>w*31.)return vec3(0.);
 vec2 a=p/max(.008,d);
 float n=noise2(a*16.+t*.83);
 float teeth=noise2(a*67.+t*1.3);
 float v=band/max(.0006,w)+.64*(n-.5)+.21*(teeth-.5);
 float line=bell(v*.82)+.319*bell((v+3.1)*1.65)+.14*bell((v+5.9)*1.7);
 float fog=exp(-abs(v)*.153)*(.127+.214*n);
 return strength*((rgb*.62+vec3(.32,.49,.58))*line*(.65+.8*teeth)+rgb*fog);
}
vec3 torpedo(vec2 p,vec2 u,vec2 v,float frequency,float time,float start,float size,vec3 rgb){
 vec2 s=v-u;float len=length(s);
 vec2 d=basis(p-u,s/max(.0001,len));
 float t=time-start;
 if(t<0.||t>frequency+.33)return vec3(0.);
 float progress=t/frequency;
 float delta=d.x-len*progress;
 float k=smoothstep(-.015,.022,d.x)*(1.-smoothstep(len,len+.06,d.x));
 return (vec3(1.,.935,.76)*pulse(vec2(delta,d.y),vec2(size*8.,size*.58))+
         rgb*pulse(vec2(delta+.036,d.y),vec2(size*21.,size*1.45))+
         rgb*.23*pulse(vec2(delta+.047,d.y),vec2(size*22.,size*4.67)))*k;
}
// Unit film gate for the low-altitude passes. Tracks are sampled at launch
// and hit time too, so tails do not slide when the vehicle or camera banks.
vec2 interceptorTrack(float t){
 return vec2(.439-.061*(t-14.8)-.206*smoothstep(16.21,17.79,t),
             -.126-.067*cos((t-14.8)*2.7)+.253*smoothstep(15.62,17.69,t));
}
float interceptorSpan(float t){return .721-.165*smoothstep(14.72,16.33,t)-.237*smoothstep(16.31,17.69,t);}
float interceptorAngle(float t){return .108+.146*sin((t-14.82)*3.26)-.059*smoothstep(16.,16.94,t);}
vec2 rearTrack(float t){
 if(t<12.){
  float j=t-7.12;
  return vec2(.182*sin(j*2.193-.64)+.139*cos(j*1.381)+.286*smoothstep(10.31,11.43,t),
              .048+.079*cos(j*3.26)+.33*smoothstep(10.04,11.44,t));
 }
 return vec2(-.376+.163*sin((t-12.35)*1.92)+.537*smoothstep(13.4,14.89,t),
             .261+.061*cos((t-12.7)*3.8)+.305*smoothstep(14.06,14.93,t));
}
float rearSpan(float t){
 if(t<12.)return .277+.386*sq(1.-smoothstep(7.12,8.46,t))+.157*hump(t,9.387,.47)-.145*smoothstep(9.81,11.46,t);
 return .469+.143*hump(t,12.61,.41)-.232*smoothstep(13.11,14.72,t);
}
float rearAngle(float t){return t<12.?.172*sin(2.9*(t-7.12))-.245*hump(t,10.92,.53):.246*cos((t-12.53)*2.41)+.153;}
vec2 atlasFoot(float t){
 return vec2(-.104-.083*smoothstep(10.68,13.19,t)-.093*smoothstep(14.47,15.54,t)+.011*sin(5.032*t),
           .232+.028*sin(t*2.26)+.08*smoothstep(11.19,15.9,t));
}
float atlasScale(float t){return .466+.147*smoothstep(10.34,11.93,t)+.097*smoothstep(13.4,15.52,t);}
// The airborne opponent circles in front of the camera, takes the first
// volley on its wing, then dives to port before the last salvo strikes.
vec2 wingTrack(float t){
 float pass=smoothstep(11.93,13.64,t);
 float dive=smoothstep(13.74,15.59,t);
 float breakaway=smoothstep(16.33,17.51,t);
 float recoil=hump(t,14.067,.202);
 return vec2(.034+.081*sin((t-10.62)*2.98)+.202*pass-.493*dive-.138*breakaway+.035*recoil,
   -.168+.039*cos((t-10.3)*4.07)+.065*pass+.021*dive+.492*breakaway-.063*recoil);
}
float wingSpan(float t){return .421+.353*smoothstep(9.86,11.89,t)+.135*hump(t,13.63,.57)+.062*smoothstep(15.32,16.32,t);}
float wingAngle(float t){return -.073+.159*sin(t*3.856)+.384*hump(t,14.26,.324)-.162*hump(t,15.17,.38)-1.35*smoothstep(16.385,17.51,t);}
float exitSide(float j){return j<.5||(j>1.5&&j<2.5)?-1.:1.;}
// The two rows of tubes and wing emitters are fixed in vehicle space.
vec2 hardpoint(float t,float j,bool rearView){
 float signX=exitSide(j);
 if(rearView)return rearTrack(t)+turn(vec2(signX*.241,-.063-.016*floor(j*.5)),rearAngle(t))*rearSpan(t);
 vec2 p=signX<0.?vec2(-.0342,-.047):vec2(.101,-.031);
 p+=vec2(.008,.012)*(floor(j*.5)-.5);
 return interceptorTrack(t)+turn(p,interceptorAngle(t))*interceptorSpan(t);
}
vec2 targetAt(float t,float j,bool flying){
 if(flying)return wingTrack(t)+turn(vec2(.071+.079*exitSide(j),-.087+.044*floor(j*.5))*wingSpan(t),wingAngle(t));
 return atlasFoot(t)+vec2(.059+.087*exitSide(j),-.633+.099*floor(j*.5))*atlasScale(t);
}
vec3 rocketSalvo(vec2 p,vec2 origin,vec2 target,float elapsed,float duration,float j,vec3 plate){
 if(elapsed<-.048||elapsed>duration+.72)return plate;
 vec2 axis=axisUnit(target-origin);
 float len=max(.008,length(target-origin));
 vec2 local=basis(p-origin,axis);
 float u=sat(local.x/len);
 float bow=exitSide(j)*(.061+.047*floor(j*.5))-.034;
 float ys=4.*bow*u*(1.-u);
 float edge=elapsed/duration;
 float fraction=sat(edge);
 float z=fraction*(.77+.23*fraction);
 float y=4.*bow*z*(1.-z);
 vec2 tangent=axisUnit(vec2(len,4.*bow*(1.-2.*z)));
 vec2 head=basis(local-vec2(len*z,y),tangent);
 float scale=.95-.55*z+.06*j;
 
 float hot=(1.-smoothstep(.977,1.037,edge))*smoothstep(-.007,.022,elapsed);
 float x=head.x/max(.0001,scale);
 float v=abs(head.y)/max(.0001,scale);
 float visibleTail=gate(local.x,-.009,.025,len*z-.029,len*z-.019)*gate(edge-u,-.05,.03,.36,.834);
 float age=max(0.,edge-u);
 if(visibleTail>.0001){
  float width=(.003+.009*age+.003*sq(age))*scale;
  float yy=local.y-ys;
  float turbulence=fnoise(vec2(local.x*74.+j*3.54,yy*151.-elapsed*1.3));
  float off=yy+(.004+.017*age)*(turbulence-.46)+age*age*(.016+.013*sin(47.*u+j));
  float haze=bell(off/max(.001,width*(.73+1.44*turbulence)))*.86;
  float core=bell((off-.0012)*1.39/width);
  float amount=sat((.52+.43*turbulence)*haze+.237*core);
  vec3 vapor=mix(vec3(.29,.322,.38),vec3(1.,.945,.848),sat(.42+turbulence-.93*age));
  plate=mix(plate,vapor,visibleTail*amount*(1.-smoothstep(.16,.7,age)));
  plate+=visibleTail*bell(off/(width*.82))*exp(-age*11.)*vec3(1.,.48,.113);
 }
 if(hot>0.&&x>-.254&&x<.099&&v<.119){
  vec2 q=head/scale;
  float barrel=gate(x,-.032,-.029,.012,.029);
  float casing=1.-smoothstep(.0041,.0056,v+.254*max(0.,x-.011));
  float fins=gate(x,-.036,-.032,-.027,-.014)*(1.-smoothstep(.004,.006,v-.009*sat((-x-.014)*53.)));
  vec3 alloy=mix(vec3(.094,.143,.186),vec3(.889,.952,1.),smoothstep(-.004,.003,q.y));
  alloy=mix(alloy,vec3(.954,.183,.036),smoothstep(.005,.009,x)+.84*bell((x+.016)*581.));
  plate=mix(plate,alloy,sat((barrel*casing+fins)*hot));
  vec2 tip=q+vec2(.035,0.);
  plate+=hot*(blaze(tip,vec3(1.,.446,.083),.025,1.4)+vec3(1.38,.889,.327)*pulse(tip+vec2(.029,0.),vec2(.038,.003))+
              vec3(1.1,.367,.076)*pulse(tip+vec2(.04,0.),vec2(.051,.009))*.64);
 }
 return plate+blaze(local,vec3(1.,.577,.217),.059,.86*bell((elapsed-.023)/.045));
}
// Break up the plumes, then layer independent billows with depth and drag.
// Lit smoke persists while the bright interior rapidly burns out.
vec3 detonation(PLATE atlas,vec2 p,vec3 back,float t,float size,float seed){
 if(t<-.105||t>2.681)return back;
 float age=max(.0,t),progress=1.-exp(-6.4*age);
 float seen=gate(t,-.03,.092,1.03,2.454);
 float heat=gate(t,-.086,.017,.211,1.04);
 vec2 pos=p/max(.001,size);
 float radius=length(pos);
 if(radius>1.72)return back;
 float flash=hump(t,.029,.095);
 vec3 hot=vec3(1.,.468,.101);
 vec3 smoke=back;
 float energy=0.;
 if(t>.0&&seen>.001){
  for(int b=0;b<3;b++){
   float f=float(b);
   float u=max(0.,age-.071*f);
   if(u<.001)continue;
   float s=(.769+.363*exp(-f))*(1.-exp(-u*(5.56+f*.9)))*(.94+.178*u);
   float phi=seed+f*2.447;
   vec2 center=vec2(.235*sin(phi)*progress,-u*(.12+.109*f)+.079*cos(phi));
   vec2 local=turn((pos-center)/max(s,.008),sin(phi)*.614+u*(.174-f*.117));
   if(abs(local.x)>.574||abs(local.y)>.591)continue;
   float n=noise2(local*8.47+vec2(.17*age,age*.59)+phi);
   vec2 c=.5+local*(1.+.097*(n-.48));
   if(b==1)c.x=1.-c.x;
   vec4 v=isolated(atlas,c);
   float burn=1.-smoothstep(.291+f*.092,1.131+f*.067,u);
   float a=seen*smoothstep(0.,.093,u)*(1.-smoothstep(.88,2.49,u));
   float ash=dot(v.rgb,vec3(.51,.326,.164));
   vec3 soot=mix(vec3(.091,.102,.131)*v.a,vec3(.344,.363,.384)*v.a,ash*.88+.29*n);
   vec3 layer=mix(soot,v.rgb*(1.26+.31*heat),burn);
   smoke=smoke*(1.-v.a*a)+layer*a;
   energy+=burn*ash*a;
  }
 }
 vec3 glow=hot*(.54*heat*exp(-2.31*radius)+energy*.07);
 glow+=blaze(pos,vec3(1.,.612,.213),.334,flash*1.18);
 glow+=vec3(1.,.785,.39)*flash*pulse(pos,vec2(.91,.027));
 glow+=shockArc(pos,progress*.773,.009,heat*.373,hot,t);
 glow+=fragments(pos,age*1.3,2.28+seed,104.,1.027,hot)+fragments(pos,age*1.6,88.+seed,61.,.661,vec3(1.,.771,.34))*.86;
 return smoke+glow;
}
// The camera projects a banked aircraft on its own local plane. The nose,
// emissive inlets, canopy, two thrusters and tail plumes move together.
vec3 chaseShip(PLATE tex,vec2 p,vec3 c,float t,float thrust,float heat,float sun){
 float scale=rearSpan(t);
 vec2 mid=rearTrack(t);
 vec2 local=turn(p-mid,-rearAngle(t))/scale;
 if(abs(local.x)>.756||local.y<-.397)return c;
 vec2 plate=planeAt(local,vec2(.057*sin(3.04*t),-.18-.16*sin(t*2.27)));
 plate.y*=1.767;
 vec4 hull=isolated(tex,plate+.5);
 hull.rgb*=.831+.167*sun;
 float sweep=bell((plate.x+.433*plate.y-.376*sin(3.42*t))*12.);
 hull.rgb+=vec3(.119,.262,.523)*sweep*hull.a*.49;
 hull.rgb+=vec3(1.,.278,.067)*heat*hull.a*(.076+.176*bell((abs(plate.x)-.35)*7.));
 for(int n=0;n<2;n++){
  float side=n==0?-1.:1.;
  vec2 port=vec2(side*.276,.337);
  vec2 pos=(plate-port)*vec2(1.,.564);
  float z=max(pos.y,0.);
  float flap=sin(41.*t+side*.36)+.37*sin(t*31.6+z*49.);
  float fall=exp(-z/(.147+.128*thrust));
  float width=(.078+.006*flap)*(.36+.64*exp(-z*15.5));
  float smoke=bell((pos.x-side*z*.042+.009*sin(z*9.6+t*9.7)*z)/width);
  float jet=smoothstep(-.005,.026,pos.y)*fall;
  float core=exp(-abs(pos.x)/(width*.71))*jet;
  vec3 burn=mix(vec3(.03,.451,1.1),vec3(1.,.218,.041),heat*.54);
  c+=(burn*smoke*(.731*jet)+vec3(.51,.849,1.)*core*1.49)*thrust;
  c+=burn*.22*pulse(pos-vec2(0.,.139),vec2(.172,.241))*thrust;
  hull.rgb+=hull.a*(blaze(pos,vec3(.231,.688,1.),.101,.84*thrust)+vec3(.408,.819,1.)*pulse(pos,vec2(.112,.042))*.238);
 }
 c=overPlate(c,hull);
 c+=vec3(.351,.632,1.)*pulse(plate-vec2(.0,.336),vec2(.67,.024))*.085*thrust;
 return c;
}
// The port district is built around an open channel. Low and high layers
// have a shared vanishing point and different depths along the camera path.
vec3 metropolis(PLATE tex,vec2 p,float ar,float t,float body,vec3 sunlight){
 vec2 g=p;
 float age=t-9.;
 float rise=smoothstep(9.31,12.14,t);
 float end=smoothstep(17.5,19.8,t);
 float speed=sin(age*.76);
 float bank=.031*cos(2.51*age)+.082*hump(t,10.18,.45)-.031*hump(t,14.75,.5);
 float wide=max(1.,ar/1.777);
 vec2 pc=turn(g,bank);
 float nearLayer=smoothstep(.037,.56,pc.y)+.39*smoothstep(.421,.886,abs(pc.x));
 float dolly=1.137+rise*.077+.045*speed+nearLayer*(.067+.047*speed);
 vec2 sampleUV=vec2(.495+.021*sin(age*.91)+.008*nearLayer,.477-.013*cos(t*2.14)+.017*end)+pc/vec2(1.777,1.)/(wide*dolly);
 float sea=smoothstep(.481,.908,sampleUV.y)*(1.-smoothstep(.164,.329,abs(sampleUV.x-.5)));
 if(sea>.001){
  float r=noise2(sampleUV*vec2(82.,212.)+vec2(.17*t,t*2.18));
  sampleUV+=vec2(.0053*(r-.5),.00171*sin(r*6.+t*2.1))*sea;
 }
 vec3 city=TAP(tex,sampleUV).rgb;
 float clouds=smoothstep(.124,.456,-p.y);
 if(clouds>0.)city=mix(city,TAP(tex,sampleUV+vec2(.009*sin(.4*age),.0011*t-.011)).rgb,clouds*.51);
 float storm=(body==2.||body==4.||body==7.)?1.:.16;
 float light=storm*(hump(t,10.82,.096)+.52*hump(t,12.09,.126)+hump(t,15.183,.169));
 city*=vec3(.917,.942,1.008)*(.969+.12*end+.39*light);
 city+=vec3(.246,.378,.578)*light*(.26+.74*clouds);
 city+=sunlight*.026*bell((p.y+.049)*9.);
 return city;
}
// After the first pass a small ember mark travels with the armor. Its
// coordinates are in the surface itself, so it follows a turn or wingbeat.
vec3 emberMark(vec3 skin,float alpha,vec2 d,float t){
 if(t<13.78||alpha<.01||dot(d,d)>.0625)return skin;
 float onset=smoothstep(13.79,14.31,t);
 float grain=noise2(d*135.)*.42+noise2(d*62.)*.58;
 float wound=length(d*vec2(.91,1.14))-.078*grain;
 float soot=1.-smoothstep(.029,.123,wound);
 float crack=bell((grain-.585)*14.)+bell((grain-.37)*21.)*.4;
 float ember=crack*soot*onset*(.65+.19*sin(t*14.+d.y*71.));
 return skin*(1.-.669*soot*onset)+alpha*vec3(1.,.265,.042)*ember;
}
vec3 seaKing(PLATE tex,vec2 p,vec3 city,float time,float body,vec3 air){
 float t=time;
 vec2 foot=atlasFoot(t);
 float scale=atlasScale(t);
 vec2 ground=(p-foot)/scale;
 float lift=smoothstep(9.77,11.47,t);
 float roar=hump(t,11.92,.336)+.62*hump(t,15.39,.37);
 float impact=.69*hump(t,13.863,.119)+.55*hump(t,14.076,.118)+hump(t,16.349,.11)+.68*hump(t,16.559,.13);
 float sink=smoothstep(16.437,17.498,t);
 float roll=-.054*sin(t*2.36)+.039*roar-.661*sink;
 vec2 base=vec2(-.026*impact-.086*sink,.812*(1.-lift)+.748*sink);
 vec2 stem=turn(ground-base-vec2(0.,-.049),-roll)+vec2(0.,-.049);
 float sternum=smoothstep(.0,.667,-stem.y);
 float gait=sin((t-9.94)*3.86);
 // Chest, wrists and jaw use separate moving pivots. The legs stay planted
 // through the roar, then fold under the body on the last impact.
 vec2 pose=stem;
 pose.x-=sternum*(.033*sin(2.28*t)+.026*roar-.081*impact);
 pose.y+=sternum*(.013*gait+.045*roar-.05*impact);
 vec2 uv0=pose+vec2(.5,.958);
 float arms=smoothstep(.19,.407,abs(uv0.x-.5))*(1.-smoothstep(.52,.736,uv0.y));
 float lr=uv0.x<.5?-1.:1.;
 vec2 shoulder=vec2(.50+.273*lr,.226);
 vec2 fore=turn(uv0-shoulder,lr*(.163*roar+.083*sin(3.36*t+lr)-.156*impact))+shoulder;
 uv0=mix(uv0,fore,arms);
 float head=(1.-smoothstep(.146,.299,uv0.y))*(1.-smoothstep(.14,.277,abs(uv0.x-.591)));
 vec2 neck=vec2(.536,.227);
 uv0=mix(uv0,neck+turn(uv0-neck,.088*sin(3.52*t)+.108*roar-.281*impact),head);
 float jaw=smoothstep(.106,.214,uv0.y)*head;
 uv0.y-=jaw*.024*roar;
 vec4 beast=isolated(tex,uv0);
 float sea=body==2.||body==7.?1.:0.;
 float wave=0.;
 if(abs(ground.x)<.883&&abs(ground.y)<.383){
  wave=noise2(vec2(ground.x*39.+1.3*t,ground.y*81.+2.*t));
 }
 float surfaceMask=1.-smoothstep(-.092+.029*wave,.026+.024*wave,ground.y);
 float opacity=(1.-smoothstep(16.831,17.51,t))*smoothstep(9.601,10.36,t);
 float shadow=pulse(ground+vec2(.021,.05),vec2(.47,.095))*lift*opacity;
 if(sea>.5&&ground.y>-.08&&ground.y<.72&&abs(ground.x)<.596){
  vec2 mirror=vec2(ground.x+.042*(wave-.5)+.021*sin(ground.y*63.+t*2.7),.822-max(.0,ground.y)*1.271);
  vec4 reflected=isolated(tex,mirror+vec2(.0,-base.y));
  city=mix(city,reflected.rgb*vec3(.84,.971,1.09),reflected.a*opacity*(.136+.32*wave)*exp(-ground.y*3.2));
 }
 city*=1.-.449*shadow;
 float eyes=bell(length(uv0-vec2(.565,.101))/.041)+bell(length(uv0-vec2(.669,.106))/.019);
 float mouth=bell(length(uv0-vec2(.628,.179))/.068);
 float orange=sat((beast.r-beast.g)*2.18);
 vec3 radiance=vec3(1.,.237,.027);
 beast.rgb*=vec3(.86,.914,1.)*(.961+.095*roar);
 beast.rgb+=beast.a*(air*(.045+.146*smoothstep(.53,.983,uv0.y))+
       radiance*(.23*orange+.51*eyes+.32*mouth)*(.71+.86*roar+.222*sin(8.115*t)));
 beast.rgb+=beast.a*vec3(.864,.513,.288)*impact*.339;
 beast.rgb=emberMark(beast.rgb,beast.a,uv0-vec2(.541,.328),t);
 float breakup=smoothstep(16.583,17.412,t);
 if(breakup>0.&&beast.a>.002){
  float scaleNoise=fnoise(uv0*41.7+.056);
  float frontier=scaleNoise-breakup*.996;
  beast.rgb+=radiance*bell(frontier/.083)*beast.a;
  beast*=smoothstep(-.043,.046,frontier);
 }
 city=overPlate(city,beast*(opacity*surfaceMask));
 if(t<17.98){
  float eventPower=.72*hump(t,10.95,.549)+.28*hump(t,12.3,.334)+1.1*hump(t,17.11,.376);
  vec2 fracPos=ground*vec2(1.,3.096);
  float r=length(fracPos);
  float wash=(.14+.67*eventPower)*bell((r-.403-(wave-.5)*.106)*10.8)*opacity;
  vec3 surfTint=mix(air*1.24,vec3(.652,.807,.879),sea);
  float foam=pulse(ground,vec2(.513,.103))*(.19+.83*eventPower)*(.55+.66*wave);
  city+=surfTint*(wash*.491+foam*.41);
  if(abs(ground.x)<.93&&ground.y<.029&&ground.y>-.327){
   float pits=fnoise(vec2(ground.x*23.17,ground.y*8.63+t*2.675));
   float crest=.047+.273*sq(pits)*eventPower;
   float spray=bell((ground.y+.017)/crest)*bell((abs(ground.x)-.354)/.267);
   city=mix(city,surfTint,sat(spray*(.091+eventPower*.76)*(.331+pits)));
  }
 }
 return city;
}
vec3 skyKing(PLATE tex,vec2 p,vec3 c,float t,vec3 haze){
 vec2 current=wingTrack(t);
 float width=wingSpan(t)*smoothstep(9.429,10.391,t);
 if(width<.009||t>17.61)return c;
 vec2 v=turn((p-current)/width,-wingAngle(t));
 if(abs(v.x)>.71||abs(v.y)>.688)return c;
 // Perspective-folded wings. Ease by span so shoulder joints remain attached.
 float envelope=smoothstep(.117,.472,abs(v.x));
 float flap=sin(t*6.078-.98*envelope);
 float fold=(.154*flap+.051*sin(t*12.156))*envelope;
 vec2 loc=planeAt(v,vec2(-.101*sin(t*3.14),.052));
 loc.y-=fold;
 loc.x*=1.+.109*sq(flap)*envelope;
 vec2 st=loc*vec2(1.,1.777)+.5;
 vec4 bird=isolated(tex,st);
 float flash=hump(t,13.85,.116)+hump(t,14.11,.117)+1.25*hump(t,16.32,.133)+hump(t,16.57,.112);
 float glow=sat((bird.b-bird.r)*2.37);
 bird.rgb=bird.rgb*vec3(.884,.958,1.091)+bird.a*(haze*.039+glow*vec3(.027,.439,.597)*(.34+.24*cos(7.05*t))+.363*flash*vec3(1.,.492,.155));
 bird.rgb=emberMark(bird.rgb,bird.a,st-vec2(.558,.406),t);
 float burn=smoothstep(16.476,17.394,t);
 if(burn>0.&&bird.a>.002){
  float field=fnoise(st*32.21);
  bird.rgb+=vec3(1.,.58,.215)*bell((field-burn)*17.)*bird.a;
  bird*=smoothstep(-.069,.067,field-burn);
 }
 c=overPlate(c,bird*(1.-smoothstep(16.796,17.49,t)));
 c+=blaze(st-vec2(.602,.329),vec3(.117,.936,1.),.045,.61*(1.-burn));
 return c;
}

void main(){
 vec2 uv=vec2(gl_FragCoord.x/u[0].x,1.-gl_FragCoord.y/u[0].y);
 float ar=u[0].x/u[0].y,wide=u[0].z,body=u[0].w;
 float a=u[1].x,engine=u[1].y,warp=u[1].z,boost=u[1].w;
 float depart=u[2].x,arrival=u[2].y,zoom=u[2].z,banking=u[2].w;
 vec3 tint=u[3].xyz;
 float pace=u[3].w,progress=u[4].x,drift=u[4].y;
 vec2 st=vec2(ar,1.);
 vec3 ice=vec3(.54,.81,1.),warmLight=vec3(1.,.594,.267),rimColor=planetTint(body);
 vec3 col=vec3(0.);
 if(arrival>=7.12){
  // Low-altitude camera. The cut to the rear view is hidden by a white cloud.
// Atmospheric scattering, rain and the splash vary with the chosen world.
  // Ease the rig to a gentle hold for the victory readout. The standalone
  // film continues to breathe at the same rate after the in-app receipt.
  bool flying=u[5].x>.5;
  float tailT=max(0.,arrival-18.76);
  float t=min(18.76,arrival)+.72*(1.-exp(-tailT*1.39))+.036*tailT;
  float scaleGate=min(1.,ar/1.466);
  vec2 ray=(uv-.5)*st;
  vec3 sunlight=mix(vec3(.49,.669,.909),rimColor,.43);
  vec3 thermal=vec3(1.,.302,.047);
  float entry=smoothstep(7.12,7.81,t);
  float reveal=smoothstep(9.135,10.037,t);
  vec2 baseRay=ray/scaleGate;
  float rainAmount=(body==2.||body==7.)?1.:(body==4.?.56:0.);
  float friction=gate(t,7.245,7.801,8.31,9.033);
  float floorImpact=hump(t,16.326,.122)+.76*hump(t,16.62,.143);
  float wingImpact=hump(t,13.858,.143)+.81*hump(t,14.106,.116);
  float roar=hump(t,11.925,.191);
  float cameraKick=.0068*wingImpact+.0128*floorImpact+.0041*roar+.00119*friction;
  baseRay+=jolts(t)*cameraKick;
  float tSky=t-7.12;
  vec3 cloudMist=vec3(.66,.769,.871);
  if(t<10.084){
   vec2 c=ray;
   float descent=smoothstep(7.16,9.67,t);
   float airRoll=.092*sin(tSky*3.783)-.042*descent;
   vec2 adv=turn(c,airRoll);
   float planeScale=1.+descent*1.41;
   vec2 path=vec2(.5+.067*sin(tSky*2.22),.513+.183*descent);
   vec2 wideGate=vec2(max(1.777,ar),max(1.,ar/1.777));
   vec2 cloudUV=path+adv/(wideGate*(1.182+.135*descent)*planeScale);
   vec3 plates=ALTITUDE(cloudUV);
   vec2 cloudRay=adv/wideGate;
   // Distinct depth planes accelerate past the camera as it descends.
   float cover1=gate(t,7.674,8.236,8.869,9.527);
   float cover2=gate(t,8.176,8.937,9.512,10.076);
   vec2 shift=vec2(-.061,.053);
   vec3 closeBank=ALTITUDE(vec2(.34,.546)+cloudRay/(1.763+1.94*smoothstep(7.667,8.967,t))+shift*sin(3.76*t));
   vec3 secondBank=ALTITUDE(vec2(.732,.579)+cloudRay/(1.867+1.97*smoothstep(8.376,9.586,t))-shift*sin(2.36*t));
   float fadeLeft=1.-smoothstep(-.39,.052,c.x+closeBank.g*.487-.17+.38*(t-8.356));
   float fadeRight=smoothstep(.019,.457,c.x+secondBank.g*.46-.183+.54*(t-9.183));
   plates=mix(plates,closeBank*.914,cover1*fadeLeft*.931);
   plates=mix(plates,secondBank,cover2*fadeRight*.861);
   vec3 climate=mix(vec3(.846,.951,1.),normalize(rimColor)*1.379,.563);
   if(body==2.)climate=vec3(.96,1.,1.04);
   plates*=climate;
   vec2 diff=ray+vec2(.048,.034);
   float r=length(diff);
   float streaks=gate(t,7.08,7.61,9.424,10.166);
   vec3 scuff=scratch(diff,91.,157.,3.22,19.,-tSky*.519,1.75,.00124,.64);
   plates+=scuff*streaks*(.319+.511*friction)*mix(vec3(.629,.82,1.),thermal,friction);
   plates+=vec3(.228,.082,.021)*friction*smoothstep(.191,.84,r);
   float sluice=hump(t,9.459,.286);
   plates=mix(plates,cloudMist,sluice*(.26+.527*plates.g));
   vec3 mist=ALTITUDE(coverPlate((uv-.5)*.591+.5,ar,1.777))*.38+vec3(.543,.655,.752);
   col=mix(mist,plates,entry);
  }
  if(t>=9.135){
   // A continuous wide view, a short low-angle cut to the roar, and two
   // separate passes. Each missile follows a launch and contact position
   // sampled from the same vehicle and creature tracks.
   float changeAngle=smoothstep(11.212,11.479,t);
   float roarClose=changeAngle*(1.-smoothstep(12.291,12.63,t));
   float attack=gate(t,12.043,12.67,14.352,14.927);
   float clean=smoothstep(17.19,18.932,t);
   float cut=hump(t,11.342,.081)+hump(t,12.444,.109)+hump(t,14.664,.104);
   float cinematic=1.015+.757*roarClose+.178*hump(t,13.952,.51)+.111*hump(t,16.587,.72);
   float rigRoll=.039*sin(2.636*t)-.048*roarClose+.046*wingImpact-.035*floorImpact;
   vec2 focus=(flying?vec2(.003,-.162):vec2(-.098,-.221))*roarClose;
   focus+=(flying?vec2(.079,-.045):vec2(-.016,-.045))*attack+vec2(-.044,.041)*hump(t,16.342,.739);
   vec2 p=turn(baseRay,rigRoll)/cinematic+focus;
   vec2 viewRay=p*mix(scaleGate,1.,.734);
   vec3 background=metropolis(skyline,viewRay,ar,t,body,sunlight);
   float fiery=body==0.||body==1.||body==3.||body==4.?1.:0.;
   vec3 air=mix(sunlight,vec3(.711,.479,.348),fiery*.419);
   vec3 env=background;
   float wake=gate(t,9.9,10.93,16.991,18.441);
   env*=1.-.131*wake;
   env+=.099*air*hump(t,10.09,.563);
   vec2 foot=atlasFoot(t);
   vec2 upper=foot-vec2(-.085,.732)*atlasScale(t);
   vec2 threat=flying?wingTrack(t):upper;
   vec3 glowColor=flying?vec3(.063,.919,1.):vec3(1.,.401,.085);
   float thunder=.722*hump(t,10.868,.127)+.89*hump(t,11.975,.151);
   env+=vec3(.207,.473,.771)*thunder*exp(-length(p-(threat+vec2(-.13,-.19)))*4.24);
   float water=body==2.||body==7.?1.:0.;
   vec2 reflectedPos=p-vec2(foot.x,.322);
   env+=thermal*floorImpact*.418*pulse(reflectedPos,vec2(.283,.206));
   if(!flying&&water>.5)env+=thermal*wake*.168*pulse(reflectedPos,vec2(.093,.214))*(.52+.47*sin(279.*p.y+5.6*t));
   // One sampler, one silhouette. The first impact knocks this creature
   // back. Both passes converge on the same animated body.
   if(t<17.98){
    if(flying)env=skyKing(creature,p,env,t,air);
    else env=seaKing(creature,p,env,t,body,air);
   }
   if(t>10.401&&t<12.779){
    float p0=gate(t,10.45,10.825,11.24,11.472);
    vec2 mouth=flying?threat+turn(vec2(.097,-.091)*wingSpan(t),wingAngle(t)):
     foot+vec2(.10,-.783+.812*(1.-smoothstep(9.77,11.47,t)))*atlasScale(t);
    env+=blaze(p-mouth,glowColor,.06,p0);
    env+=torpedo(p,mouth,vec2(-.613,.529),.571,t,10.932,.0113,glowColor);
    env+=torpedo(p,mouth,vec2(-.474,.511),.552,t,11.02,.0067,mix(glowColor,vec3(1.),.22));
   }
   // Strips of backlit rain, mixed air and drifting particulate layers.
   float veil=noise2(vec2(p.x*6.2+t*.39,p.y*12.148+.317*t));
   float low=bell((p.y-.224)*12.)*(.116+.143*veil);
   env=mix(env,air*.74,low*wake);
   if(t>12.49&&t<14.89){
    for(int j=0;j<4;j++){
     float id=float(j),birth=12.739+.135*id,fly=.991-.014*id;
     vec2 origin=hardpoint(birth,id,true);
     vec2 dest=targetAt(birth+fly,id,flying);
     env=rocketSalvo(p,origin,dest,t-birth,fly,id,env);
    }
   }
   if(t>13.609&&t<16.423){
    vec2 sootVec=p-vec2(.0,.149*sq(max(0.,t-13.912)));
    for(int j=0;j<2;j++){
     float id=float(j),when=13.754+id*.251;
     vec2 det=targetAt(when,id*2.,flying);
     env=detonation(eruption,sootVec-det,env,t-when,.229+.046*id,.4+id*1.722);
    }
   }
   if(t>=14.712&&t<17.99){
    float roll=interceptorAngle(t),scale=interceptorSpan(t);
    vec2 sc=interceptorTrack(t);
    float bankBack=smoothstep(16.29,17.001,t);
    float sweep=smoothstep(16.672,17.912,t);
    sc+=vec2(-.941,.361)*sweep+vec2(.65,-.095)*(1.-smoothstep(14.717,15.124,t));
    roll+=.043*bankBack-.165*sweep;
    vec2 q=turn(p-sc,-roll)*1417./scale+vec2(753.,519.);
    vec2 tc=q/vec2(1672.,941.);
    vec4 plane=isolated(ship,tc);
    float flick=hump(t,15.396,.17)+.5*floorImpact;
    plane.rgb*=vec3(.934,.99,1.045);
    plane.rgb+=plane.a*thermal*(.17*flick+.036*gate(t,15.069,15.446,16.232,16.98));
    env+=plasma(q,vec2(1173.,173.),.132,t*.88,.3,.85,.16)+plasma(q,vec2(1433.,216.),.335,t*.88,3.2,.96,.21);
    env=overPlate(env,plane);
    env+=glint(q,vec2(597.,445.),.8*hump(t,15.195,.144));
    env+=glint(q,vec2(394.,779.),.6*hump(t,15.73,.133));
    for(int j=0;j<4;j++){
     float id=float(j),birth=15.202+.127*id,fly=1.046+.012*id;
     vec2 origin=hardpoint(birth,id,false);
     vec2 dest=targetAt(birth+fly,id,flying);
     env=rocketSalvo(p,origin,dest,t-birth,fly,id,env);
    }
   }
   if(t>=16.129&&t<19.32){
    for(int j=0;j<3;j++){
     float id=float(j),when=16.249+id*.182;
     vec2 det=targetAt(when,id,flying);
     det+=vec2(.008*id,.05-.07*id);
     float age=t-when;
     det.y+=.051*age*age;
     env=detonation(eruption,p-det,env,age,.394+.137*id,id*1.37+2.237);
    }
    float t0=max(.0,t-16.672);
    vec2 burstVec=p-(flying?vec2(-.244,.023):vec2(-.274,.228));
    env+=shockArc(burstVec*vec2(.93,3.59),.049+t0*.829,.009,gate(t0,0.,.159,.382,1.246)*.74,vec3(1.,.758,.441),t);
    float dustMask=pulse(burstVec+vec2(0.,.021),vec2(.489,.083+.171*sat(t0)));
    if(dustMask>.001){
     float wisps=fnoise(vec2(.0,t0*.983)+burstVec*vec2(9.,14.)+3.55);
     env=mix(env,air*(.527+.433*wisps),sat(dustMask*(wisps+.22)*gate(t0,0.,.42,.797,2.117)));
    }
   }
   if(t>17.51){
    // Re-establish the saved district with a low victory fly-by.
    float glide=smoothstep(17.54,19.43,t);
    vec2 pos=vec2(1.172-.867*glide,.014+.047*sin(glide*3.7)+.015*sin(tailT*1.3));
    float l=.289+.408*glide;
    float angle=.087-.32*(1.-glide)+.012*sin(tailT*1.97);
    vec2 craft=turn(p-pos,-angle)*1417./l+vec2(753.,519.);
    vec4 plane=isolated(ship,craft/vec2(1672.,941.));
    plane.rgb*=vec3(1.,1.041,1.071);
    plane.rgb+=plane.a*(.044+.047*sin(craft.x*.0051+t*3.217))*sunlight;
    env+=plasma(craft,vec2(1173.,173.),.132,t,.7,.687,.01)+plasma(craft,vec2(1433.,216.),.335,t,3.,.727,.07);
    env=overPlate(env,plane);
    env+=glint(craft,vec2(609.,430.),.76*hump(t,19.177,.234));
   }
   float wet=rainAmount*wake;
   if(wet>.013){
    vec2 rain=turn(p,-.164);
    float strip=floor(rain.x*116.);
    float jitter=hash2(vec2(strip,9.61));
    vec2 cell=vec2(rain.x*116.,rain.y*(5.4+3.01*jitter)+37.187*jitter-t*(8.61+5.14*jitter));
    float phase=hash2(floor(cell));
    float sheet=bell((fract(cell.x)-(.13+phase*.71))*19.)*bell((fract(cell.y)-.5)*5.6);
    env+=vec3(.593,.748,1.)*sheet*wet*.274*smoothstep(.527,.913,phase);
   }
   env+=vec3(.321,.137,.028)*gate(t,17.02,18.929,19.7,20.5)*pulse(p-vec2(-.459,-.383),vec2(.548,.268))*.329;
   env+=vec3(1.,.672,.371)*(.083*wingImpact+.151*floorImpact);
   env=mix(env,env*vec3(.96,.979,1.)+air*.094,cut);
   col=mix(col,env,reveal);
  }
  if(t<11.386||(t>=12.573&&t<14.773)){
   float backLight=gate(t,7.13,7.859,10.928,11.378)+gate(t,12.566,12.83,14.356,14.713);
   vec2 chase=(t<11.9?baseRay:turn(baseRay,.039*sin(2.636*t)+.046*wingImpact)/(1.015+.178*hump(t,13.952,.51))+(flying?vec2(.079,-.045):vec2(-.016,-.045))*gate(t,12.043,12.67,14.352,14.927));
   vec3 fighter=chaseShip(rear,chase,col,t,.92+.29*friction,friction,1.);
   col=mix(col,fighter,sat(backLight));
  }
  if(t<10.079){
   float wall=hump(t,9.463,.271);
   float billow=ALTITUDE(.5+ray/vec2(3.617,2.73)+.086*vec2(sin(t*3.51),cos(t*4.74))).g;
   col=mix(col,cloudMist,wall*sat(billow*.821+.296)*.86);
  }
  col*=1.-entry*.381*dot(uv-.5,uv-.5);

 }else{
 float detach=smoothstep(1.18,3.84,depart);
 float pull=smoothstep(1.87,4.73,depart);
 float incoming=smoothstep(1.73,2.44,arrival);
 float approach=smoothstep(1.71,4.71,arrival);
 float settle=smoothstep(3.17,5.64,arrival);
 float clearBay=1.-smoothstep(3.67,5.09,depart);
 float charge=smoothstep(3.39,4.92,depart)*(1.-smoothstep(4.95,6.52,depart));
 float leap=bell((depart-4.94)/.197)+bell((arrival-1.683)/.194);
 float ejection=bell((depart-2.11)/.17), ignition=bell((depart-2.74)/.29);
 float flight=1.-smoothstep(1.91,5.38,arrival);
 float moving=(.49+.51*warp)*flight*detach;
 float stepTime=a/TAU-.179*(1.-smoothstep(4.26,5.51,depart))+.183*smoothstep(.34,1.72,arrival);
 // The dolly pushes towards the illuminated hangar. Only after the launch
 // rail clears the keel does the tracking camera outrun the fighter.
 float push=smoothstep(-.34,2.12,depart);
 float driftOut=smoothstep(2.21,5.04,depart);
 vec2 bay=vec2(mix(.538,.455,wide),mix(.578,.65,wide));
 bay+=vec2(.041,-.09)*push+vec2(.236,-.259)*pull;
 float motherWidth=min(ar*mix(.768,.871,wide),1.70)*(.959+.71*push-1.405*pull);
 float motherPitch=-.104+.084*push-.126*driftOut;
 float runOut=smoothstep(1.11,3.58,depart);
 vec2 launchPoint=bay+vec2(-.103,.17)*runOut;
 float amount=(.81+.19*wide)*moving;
 vec2 center=vec2(mix(.581,.468,wide),.539);
 center+=vec2(.046*sin(a+.59)+.018*cos(2.*a+.36)+.007*sin(4.*a),
             .052*sin(2.*a-.96)+.023*sin(3.*a+.42)+.012*sin(a))*amount;
 center+=vec2(.027*sin(drift),.034*sin(drift*1.74))*moving;
 center+=vec2(-.029,.043)*boost+vec2(.051,-.033)*charge;
 float chase=smoothstep(1.86,3.95,depart);
 center=mix(launchPoint,center,chase);
 center+=vec2(-.069,.048)*bell((depart-3.155)/.592);
 float breath=(.103*sin(a-.94)+.047*sin(2.*a+.7)+.018*cos(3.*a))*amount;
 float span=mix(.612,.657,wide)*(1.+breath)*zoom*(1.-.165*boost);
 float startSpan=.011+.065*smoothstep(1.15,2.26,depart)+.105*smoothstep(1.76,2.68,depart);
 span=mix(startSpan,span,smoothstep(2.12,3.68,depart));
 span+=.049*bell((depart-3.48)/.438);
 float pitch=(-.019+(.093*sin(2.*a+1.)+.054*sin(a-.22)+.021*cos(3.*a+.48))*amount*banking);
 pitch+=.138*(1.-chase)-.151*bell((depart-2.94)/.46)+.057*boost;
 float roll=(.082*sin(a+.8)+.035*cos(3.*a-.45))*amount*banking+.033*boost;
 // The planet is the destination. Bank into the selected surface signal,
 // keeping both the approach camera and the navigation marker on that fix.
 float dive=smoothstep(4.82,7.156,arrival);
 float flyby=smoothstep(2.71,5.53,arrival);
 float isRing=(body==5.||body==6.)?1.:0.;
 float screenFit=min(1.,ar*.81);
 float rMax=mix(.393,.327,isRing)*screenFit;
 float rPlanet=.026+rMax*(.166*smoothstep(1.73,3.,arrival)+.861*approach+.085*flyby);
 rPlanet*=1.+.24*smoothstep(5.62,6.91,arrival)+3.43*sq(dive);
 float slope=body==5.?.278:(body==6.?-1.041:.166);
 bool hasFix=u[4].w>-2.;
 float pinLat=hasFix?u[4].w:.113,pinLon=hasFix?u[4].z:0.;
 float heading=.053-.014*isRing;
 float tilt=hasFix?pinLat*(.763+.076*isRing):.048;
 float ct=cos(tilt),ss=sin(tilt);
 float offset=(1.-settle)*.028+(1.-approach)*.048;
 float lam=TAU*(heading+offset);
 vec2 site=turn(vec2(cos(pinLat)*sin(lam),sin(pinLat)*ct-cos(pinLat)*cos(lam)*ss),-slope);
 vec2 ctr=vec2(.311+.035*approach,.492+.061*approach);
 ctr+=vec2(.031,-.036)*flyby;
 ctr=mix(ctr,vec2(.497,.53)-site*rPlanet/st,dive);
 vec2 lock=ctr+site*rPlanet/st;
 float swing=smoothstep(1.55,3.73,arrival);
 float sweepToPort=smoothstep(3.18,6.25,arrival);
 vec2 track=vec2(.766-.058*sweepToPort,.446-.177*sin(3.14159*flyby)+.038*flyby);
 center=mix(center,track,swing);
 center=mix(center,lock+vec2(-.062,.02),dive);
 span=mix(span,.334-.061*flyby,swing);
 span=mix(span,.026,dive);
 vec2 targetDir=(lock-center)*st;
 float aim=atan(-targetDir.y,-targetDir.x)+.464;
 pitch=mix(pitch,aim,gate(arrival,2.01,3.67,5.38,5.9));
 pitch+=.141*hump(arrival,2.8,.326)+.271*bell((arrival-5.46)/.46);
 roll-=.102*bell((arrival-2.83)/.447)+.111*bell((arrival-5.34)/.54);
 float keelWidth=max(.006,min(ar*span,mix(1.376,1.504,wide)));
 float shake=(.00039+.0014*boost+.0026*leap)*moving+.00053*ignition;
 vec2 cam=vec2(.71*sin(17.*a)+.32*sin(29.*a),.81*sin(13.*a)+.32*sin(22.*a))*shake;
 vec2 world=(uv-center+cam)*st;
 vec2 d=turn(world*1417./keelWidth,-pitch);
 vec2 dir=vec2(.90282,-.43001),side=vec2(-dir.y,dir.x);
 vec2 lens=vec2(dot(d,dir),dot(d,side));
 float relief=pulse(d-vec2(247.,-200.),vec2(193.,99.));
 lens.y=(lens.y+relief*roll*96.)/(1.+roll*1.52);
 lens.x-=lens.y*roll*.71;
 lens=planeAt(lens,-vec2(.000014*sin(2.*a),.00005*sin(a+.9))*amount);
 vec2 q=vec2(753.,519.)+lens.x*dir+lens.y*side;
 vec2 texUV=q/vec2(1672.,941.);
 float visible=smoothstep(1.096,1.52,depart)*(1.-smoothstep(.68,.932,dive));
 vec4 hull=vec4(0.);
 if(visible>.0001&&texUV.x>0.&&texUV.x<.92&&texUV.y>.13&&texUV.y<.96){
  hull=HULL(texUV);
  float fp=1417./(keelWidth*u[0].y);
  if(fp>1.13){
   vec2 pad=vec2(.255*fp)/vec2(1672.,941.);
   vec4 sampled=(HULL(texUV+pad)+HULL(texUV-pad)+HULL(texUV+vec2(pad.x,-pad.y))+HULL(texUV+vec2(-pad.x,pad.y)))*.25;
   hull=mix(hull,sampled,smoothstep(1.13,1.67,fp));
  }
 }
 vec3 fg=hull.rgb/max(.001,hull.a);
 hull.a*=visible;
 vec3 bg=vec3(.009,.017,.043);
 vec2 horizon=vec2(mix(.838,.835,wide)+.049*cos(a)+.023*sin(3.*a+.27),.281+.082*sin(a+.64)+.041*sin(2.*a+.2));
 horizon+=vec2(.016,-.034)*drift+vec2(-.121,.023)*charge;
 horizon=mix(horizon,bay,clearBay);
 vec2 delta=(uv-horizon+cam)*st;
 float rr=length(delta),radius=max(.004,rr);
 vec2 axis=delta/radius;
 vec2 shift=vec2(.022*sin(a+.3),.023*cos(2.*a+.64));
 vec2 cameraSweep=vec2(-.064,.046)*(1.-pull)*clearBay+vec2(.054,-.036)*approach;
 vec2 skyUv=coverPlate(.5+(uv-.5)*(.821-.054*push*clearBay-.078*approach)+shift+cameraSweep,ar,1.599);
 vec3 haze=SKY(skyUv);
 if(hull.a<.9999){
  vec3 skyColor=vec3(.005,.013,.032)+haze*vec3(.83,1.,1.22);
  if(clearBay>.00001){
   vec2 cp=turn((uv-bay+cam)*st,-motherPitch)/motherWidth;
   cp=planeAt(cp,vec2(.093-.117*push,-.132+.216*pull));
   vec2 h=cp*1672.+vec2(750.,661.);
   vec2 photo=h/vec2(1672.,941.);
   vec4 m=vec4(0.);
   if(photo.x>=0.&&photo.x<=1.&&photo.y>=0.&&photo.y<=1.){
    m=CARRIER(photo);
    float f=1672./(motherWidth*u[0].y);
    if(f>1.21){
     vec2 pad=vec2(.23*f)/vec2(1672.,941.);
     vec4 f4=(CARRIER(photo+pad)+CARRIER(photo-pad)+CARRIER(photo+vec2(pad.x,-pad.y))+CARRIER(photo+vec2(-pad.x,pad.y)))*.25;
     m=mix(m,f4,smoothstep(1.21,1.81,f));
    }
   }
   vec2 key=(uv-vec2(.086+.116*push,.363-.158*push))*st;
   vec3 neb=STREAM(vec2(.07,.231)+uv*vec2(.804,.56)+cameraSweep*.32);
   vec3 starwash=neb*vec3(.41,.55,.74)*(.35+.78*sat(1.14-uv.y));
   skyColor+=starwash*clearBay;
   vec3 sunlight=flare(key,vec3(1.,.774,.491),1.05,.093);
   sunlight+=vec3(.31,.13,.058)*exp(-2.49*length(key));
   vec3 paint=m.rgb*(1.+.059*cos(h.x*.0024+depart*2.5));
   // Light circulates in the exposed spine. The hangar lights respond in
   // sequence across the deck, followed by the fighter's launch impulse.
   float blue=sat((m.b-m.r)*2.8);
   float conduit=pulse(turn(h-vec2(1110.,384.),.107),vec2(381.,34.));
   float wave=.26+.74*bell((fract(h.x*.00096+depart*.635)-.5)*9.);
   paint+=vec3(.15,.68,1.)*conduit*(.28+blue)*wave*m.a;
   float enamelLight=bell((h.x+1.29*h.y-634.-353.*depart)/148.);
   paint+=vec3(.31,.54,.93)*enamelLight*blue*.166*m.a;
   vec2 port=turn(h-vec2(750.,661.),-.082);
   float sequence=pow(sat(cos(.262*port.x-14.*depart)),5.);
   float flash=.18+.08*cos(depart*7.)+.5*smoothstep(.18,1.38,depart)+ejection;
   paint+=ice*(.16+.54*sequence)*flash*pulse(port,vec2(78.,12.))*m.a;
   paint+=warmLight*pow(sat(cos(h.x*.105+depart*3.3)),8.)*sat((m.r-m.b)*2.43)*.19*m.a;
   vec3 composite=paint+(skyColor+sunlight)*(1.-m.a);
   float rails=.32+.68*sqrt(sat(1.-pull));
   composite+=flare(port,ice,.31*flash*rails,61.)+ice*pulse(port,vec2(104.,29.))*(.086+.15*ejection);
   composite+=flare(port-vec2(-74.,3.),warmLight,.18+.26*sq(sin(depart*5.)),9.);
   composite+=flare(port-vec2(74.,3.),warmLight,.18+.26*sq(sin(depart*5.)),9.);
   composite+=glint(h,vec2(368.,529.),.32+.68*bell((depart-1.12)/.21));
   composite+=glint(h,vec2(620.,315.),.61*bell((depart-1.81)/.19));
   for(int j=0;j<3;j++){
    vec2 socket=j==0?vec2(1626.,353.):(j==1?vec2(1628.,455.):vec2(1596.,546.));
    vec2 exhaust=turn(h-socket,.05);
    composite+=flare(exhaust,vec3(.284,.668,1.),.491+.04*sin(depart*8.+float(j)),81.);
    composite+=vec3(.146,.391,.93)*pulse(exhaust-vec2(97.,0.),vec2(151.,14.))*smoothstep(-3.,18.,exhaust.x);
   }
   skyColor=mix(skyColor,composite,clearBay);
  }
  // The tunnel is sampled on a moving cylindrical wall. Two interleaved
  // projections hide both wrapping seams without dissolving the whole shot.
  vec3 wave=vec3(0.);
  if(warp>.00001){
   float r=max(.019,radius),z=log(r);
   float az=atan(axis.y,axis.x)/TAU+.5;
   float turnIn=.022*sin(3.*a+1.3*z)+.016*sin(a-2.23*z)+.035*z;
   float v=az+turnIn+.034*sin(2.*a+.23);
   float t=z*.476+stepTime*2.+.041*sin(3.*a+TAU*az);
   float y=.045+abs(fract(v+.16)-.5)*1.753;
   float y2=.027+abs(fract(v+.41)-.5)*1.841;
   float seam=smoothstep(.29,.489,abs(fract(t)-.5));
   vec3 wall=mix(STREAM(vec2(fract(t),y)),STREAM(vec2(fract(t+.5),y)),seam);
   float back=stepTime*3.+z*.713+.038*sin(5.*a+z);
   float seam2=smoothstep(.29,.489,abs(fract(back)-.5));
   vec3 threads=mix(STREAM(vec2(fract(back),y2)),STREAM(vec2(fract(back+.5),y2)),seam2);
   float hot=sat(wall.b*1.8+threads.g*.62-.15);
   float turbulence=(.107*wall.g+.087*threads.b-.032)*smoothstep(.067,.34,r);
   float opening=.107+.022*sin(2.*a-.6)+.016*cos(3.*a);
   float skirt=r-opening-turbulence*.21;
   float wallOn=smoothstep(-.03,.19,skirt);
   float corona=exp(-abs(skirt)*49.)+.14*exp(-abs(skirt)*9.);
   float dust=exp(-r*.67);
   vec3 climate=mix(tint,vec3(.184,.494,1.),.18);
   vec3 accent=mix(vec3(.55,.398,1.),vec3(1.,.453,.27),sat(progress*.77+.171*(1.+axis.y)));
   float fil=smoothstep(.09,.74,threads.b);
   float knots=.23+.77*sat(.58+.39*sin(4.*a+1.98*z+axis.y*3.)+.21*axis.x);
   vec3 plasmaTint=climate*(.197+.46*hot)+accent*.31*fil;
   vec3 cloud=wall*vec3(.79,1.01,1.11)*(.54+.56*knots)+threads*(.17+.243*knots);
   vec3 wallColor=cloud*.73+plasmaTint*(.113+.51*hot*hot);
   vec3 aurora=climate*(.22+hot*.53)*exp(-4.25*r)+ice*.41*exp(-8.*r);
   vec3 halo=(mix(climate,ice,.45)+vec3(.024,.06,.081))*(.31+hot*.6)*corona;
   wave=vec3(.006,.014,.039)+(wallColor*(.71+.18*pace)*wallOn+aurora+halo)*(.95+.41*boost);
   wave+=haze*vec3(.42,.63,.88)*(.53+.48*hot);
   float flow=fract(.61*z+stepTime*5.+.013*cos(TAU*v*3.+a));
   float wavefront=(.36*bell((flow-.5)*109.)+.24*bell((flow-.49)*24.))*(.08+.45*hot*hot);
   wave+=(ice*.72+accent*.36)*wavefront*wallOn*dust;
   float thick=1.-smoothstep(.41,.91,r);
   vec2 bent=turn(delta,turnIn*.52+.018*sin(2.*a+z));
   float speed=.66+.29*pace+1.26*boost;
   vec3 stars=scratch(bent,11.,417.,6.9,32.,stepTime,speed,.00076,.50)*.77;
   stars+=scratch(bent,31.,203.,3.7,36.,stepTime,speed*1.85,.00115,.52)*.93;
   stars+=scratch(bent,68.,98.,2.27,44.,stepTime,speed*2.6,.00163,.56)*1.05;
   stars+=scratch(bent,87.,52.,1.63,36.,stepTime,speed*4.5,.00213,.76)*1.12;
   wave+=stars*(.88+.75*boost)*smoothstep(.01,.219,r);
   wave+=flare(delta,ice,.29+.11*boost,.053+.012*sin(2.*a));
   wave+=vec3(.089,.182,.361)*boost*(.42+.58*thick);
  }
  bg=mix(skyColor,wave,warp);
  if(charge>.0001){
   float edge=radius-.031-.39*sq(1.-charge);
   bg+=ice*charge*exp(-55.*abs(edge))*(.29+.39*charge);
   bg+=flare(delta,vec3(.34,.76,1.),charge*.57,.16);
  }
  // The aperture opens onto the actual spherical texture of the target.
  // Orbit is a consistent end point for both rocky and gaseous planets.
  if(incoming>.0001){
   vec2 surf=(uv-ctr+cam)*st/rPlanet;
   float len=length(surf);
   vec2 surface=turn(surf,slope);
   vec3 normal=vec3(surface.x,-surface.y,sqrt(max(0.,1.-len*len)));
   vec3 sun=normalize(vec3(.864,.653,.315+.128*settle));
   float ndl=dot(normal,sun);
   float lit=smoothstep(-.51,.78,ndl);
   vec2 solarPos=vec2(.663,-.717)*(1.67-.69*approach+.051*settle);
   vec2 coronaV=(surf-solarPos)*rPlanet;
   vec3 behind=bg+flare(coronaV,vec3(1.,.793,.521),.951,.089);
   behind+=rimColor*.111*exp(-1.6*max(0.,len-1.));
   vec3 atmo=rimColor*(.735*exp(-abs(len-1.)*89.)+.237*exp(-abs(len-1.)*19.)+.069*exp(-abs(len-1.)*3.9))*lit;
   if(body==0.)atmo*=.34;
   float aa=1.17/(rPlanet*u[0].y);
   float b=body==6.?.197:.279;
   vec3 ringNormal=normalize(vec3(0.,1.,-b));
   float rn=dot(ringNormal,sun);
   if(len<1.+aa){
    float lon=body==2.?.551:(body==4.?.377:(body==3.?.612:.52));
    if(hasFix)lon=pinLon-heading;
    vec3 mapped=vec3(normal.x,-normal.y*ct+normal.z*ss,normal.z*ct+normal.y*ss);
    vec2 mapUV=vec2(fract(lon-offset+atan(mapped.x,mapped.z)/TAU),.5+asin(clamp(mapped.y,-1.,1.))/3.14159265);
    vec3 day=WORLD(mapUV);
    float fres=pow(1.-normal.z,2.6);
    float light=.054+1.093*pow(sat(ndl+.102),.66);
    vec3 planet=day*light+.018*rimColor;
    if(body==2.){
     float night=1.-smoothstep(-.263,.061,ndl);
     planet+=CITIES(mapUV)*vec3(1.17,.94,.684)*night*.974;
     float water=sat((day.b-day.r)*3.);
     planet+=vec3(.66,.786,.891)*water*.37*pow(sat(dot(normal,normalize(sun+vec3(0.,0.,1.)))),42.);
    }
    if(isRing>.5){
     float planeDist=-dot(normal,ringNormal)/rn;
     vec3 meeting=normal+sun*planeDist;
     float shadowRadius=length(meeting);
     float overlap=smoothstep(1.21,1.29,shadowRadius)*(1.-smoothstep(2.,2.08,shadowRadius))*step(0.,planeDist);
     planet*=1.-overlap*(body==5.?.372:.073);
    }
    planet+=rimColor*(.69*fres+.042)*lit;
    behind=mix(behind,planet,1.-smoothstep(1.-aa,1.+aa,len));
   }
   behind+=atmo;
   if(isRing>.5){
    // Intersect the tilted ring plane; compare its depth to the sphere,
    // then intersect its light ray with the planet for the long cast shadow.
    vec3 rp=vec3(surface.x,-surface.y,-surface.y/b);
    float ringR=length(rp);
    if(ringR>1.127&&ringR<2.35&&(len>1.||rp.z>normal.z)){
     float x=ringR;
     float broad=smoothstep(1.14,1.28,x)*(1.-smoothstep(2.22,2.321,x));
     float outer=smoothstep(2.018,2.067,x);
     float middle=smoothstep(1.47,1.57,x);
     float fd=1.-smoothstep(.003,.016,aa);
     float lines=.094*sin(64.*x+.72*sin(97.*x))+.036*sin(114.*x)+.022*sin(223.*x)*fd;
     float band=(.218+.647*middle-.271*outer)*(1.-.923*bell((x-1.989)*66.))*(1.-.633*bell((x-2.235)*131.));
     float rings=broad*sat(band+lines);
     if(body==6.)rings=.51*bell((x-1.936)*91.)+.23*bell((x-1.879)*133.)+.31*bell((x-1.736)*114.)+.06*broad;
     float shadow=step(0.,-dot(rp,sun))*(1.-smoothstep(.969,1.038,length(rp-sun*dot(rp,sun))));
     vec3 ringColor=mix(vec3(.855,.748,.601),vec3(1.,.948,.863),sat(.56+lines));
     if(body==6.)ringColor=vec3(.594,.906,.974);
     ringColor*=1.-.87*shadow;
     behind=mix(behind,ringColor,rings);
    }
   }
   // A distant rescue beacon travels with the projected surface. Its light
// stays local to the city. The only encounter takes place below the clouds.
   float signalGate=gate(arrival,2.57,3.31,5.48,6.29);
   if(signalGate>.001){
    vec2 deltaSite=(uv-lock+cam)*st;
    float dist=length(deltaSite);
    float rScale=min(.078,rPlanet*.154);
    float wave=dist/max(rScale,.001);
    float cycle=fract((arrival-2.57)*.89);
    float sweepRing=bell((wave-.116-.88*cycle)*36.)*sin(3.141593*cycle);
    float locator=bell((wave-.269)*45.)*.58;
    float glow=.761+.239*cos(5.59*(arrival-2.7));
    vec3 signalLight=vec3(1.,.552,.215);
    behind*=1.-signalGate*.22*bell(wave*1.57);
    behind+=signalGate*(vec3(1.,.859,.562)*bell(wave*13.7)*glow*1.34+
      signalLight*(sweepRing*.97+locator+.55*glow*bell(wave*3.64)));
   }

   bg=mix(bg,behind,incoming);
  }
  if(visible>0.){
   bg+=plasma(q,vec2(1173.,173.),.132,a,.3,engine,boost)+plasma(q,vec2(1433.,216.),.335,a,3.2,engine,boost);
  }
 }
 float enamel=sat((fg.b-fg.r)*2.69);
 float ridge=q.x+q.y*.23;
 float sweep=pow(sat(cos(ridge*.0065-3.*a+.24)),16.);
 float broad=.064*cos(a+q.x*.0045)+.033*sin(3.*a-.011*q.x-.012*q.y);
 fg*=1.+broad*moving;
 fg+=enamel*mix(ice,tint,.33)*(.109*sweep+.029*pow(sat(sin(.025*ridge-5.*a)),8.))*moving;
 vec2 glass=q-vec2(1001.,303.);
 float visor=pulse(turn(glass,.442),vec2(133.,57.));
 fg+=visor*ice*(.029+.09*pow(sat(cos(a*2.+q.x*.018)),3.))*(1.-.53*settle);
 fg+=vec3(.95,.58,.17)*pulse(q-vec2(968.,306.),vec2(17.,9.))*(.085+.19*pow(sat(cos(a*2.+.32)),6.));
 vec2 nozzleA=turn(q-vec2(1110.,191.),.16),nozzleB=turn(q-vec2(1380.,245.),.46);
 float ports=max(pulse(nozzleA,vec2(59.,21.)),pulse(nozzleB,vec2(39.,25.)));
 fg*=1.-sat(ports*1.65)*(1.-engine)*.613;
 fg+=ice*ports*.07*(1.-engine);
 fg+=rimColor*approach*(.061*enamel+.041*visor)*(1.+.41*sweep);
 col=mix(bg,fg,hull.a);
 float motor=visible*engine*(.915+.051*sin(8.*a)+.043*sin(13.*a+.31));
 col+=vec3(.33,.51,.84)*motor*(pulse(q-vec2(1172.,177.),vec2(49.,19.))+.92*pulse(q-vec2(1430.,217.),vec2(43.,19.)));
 col+=ice*(.156+.07*boost)*motor*(pulse(nozzleA,vec2(94.,38.))+pulse(nozzleB,vec2(72.,40.)));
 col+=glint(q,vec2(610.,427.),(.14+.75*pow(sat(cos(3.*a-.75)),8.))*moving);
 col+=glint(q,vec2(386.,790.),(.11+.66*pow(sat(cos(2.*a+1.)),12.))*moving);
 col+=glint(q,vec2(835.,380.),.54*pow(sat(cos(a+.93)),14.)*moving);
 col+=glint(q,vec2(1149.,311.),.43*pow(sat(cos(3.*a+.86)),14.)*moving);
 col+=ice*(.23+.17*sin(10.*depart))*ejection*pulse((uv-center)*st,vec2(.082,.029));
 col+=ice*leap*(.114+.16*exp(-radius*2.3))*(1.-.47*hull.a);
 col+=ice*.12*ignition*pulse(q-vec2(1264.,211.),vec2(422.,112.));
 float fogArc=pow(sat(cos(2.*a-2.8)),8.)*.076;
 col+=vec3(.94,.77,.57)*moving*(.018+fogArc)*pulse(q-vec2(966.,302.),vec2(21.,14.));
 float vignette=dot(uv-.5,uv-.5);
 col*=1.-.32*vignette;
 col=mix(col,vec3(.846,.946,1.),leap*.32);
 if(arrival>6.64){
  // A veil of clouds hides the transition to the rear-mounted chase camera.
  float cover=smoothstep(6.647,7.1,arrival);
  if(cover>0.){
   vec2 sc=coverPlate((uv-.5)*(.731-.14*cover)+.5,ar,1.777);
   vec3 mist=ALTITUDE(sc)*.38+vec3(.543,.655,.752);
   col=mix(col,mist,cover);
  }
 }
 }
 col=clamp(col,vec3(0.),vec3(1.));

fragColor=vec4(col,1.);
}
`;
