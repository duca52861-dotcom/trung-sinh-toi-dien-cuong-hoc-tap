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
 float angle=atann(p.y,p.x)/TAU+.5;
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
