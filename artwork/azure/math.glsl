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
 float az=atann(p.y,p.x)/TAU+.5;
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
