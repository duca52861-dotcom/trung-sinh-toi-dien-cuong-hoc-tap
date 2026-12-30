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
