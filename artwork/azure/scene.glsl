 float ar=u[0].x/u[0].y,wide=u[0].z,body=u[0].w;
 float a=u[1].x,engine=u[1].y,warp=u[1].z,boost=u[1].w;
 float depart=u[2].x,arrival=u[2].y,zoom=u[2].z,banking=u[2].w;
 vec3 tint=u[3].xyz;
 float pace=u[3].w,progress=u[4].x,drift=u[4].y;
 vec2 st=vec2(ar,1.);
 vec3 ice=vec3(.54,.81,1.),warmLight=vec3(1.,.594,.267),rimColor=planetTint(body);
 vec3 col=vec3(0.);
 if(arrival>=7.12){
  // @ATMOSPHERE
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
 float aim=atann(-targetDir.y,-targetDir.x)+.464;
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
   float az=atann(axis.y,axis.x)/TAU+.5;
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
    vec2 mapUV=vec2(fract(lon-offset+atann(mapped.x,mapped.z)/TAU),.5+asin(clamp(mapped.y,-1.,1.))/3.14159265);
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
   // @ORBITAL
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
