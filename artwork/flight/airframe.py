"""ORBIT / Kestrel. Original hard-surface survey interceptor.
Right handed, +Y up, -Z nose. One baked assembly, millimetre-scale fasteners.
Run from the project root. No network or borrowed geometry.
"""
from pathlib import Path
from math import sin,cos,pi,sqrt,atan2
from random import Random
import numpy as np, struct,json,sys
rng=Random(4874)
# Base colour is sRGB. Conductors are coloured specular F0.
M=[]
def material(name,color,metal,rough,kind=0,emission=0):
 M.append((name,bytes.fromhex(color),metal,rough,kind,emission))
 return len(M)-1
ice=material('Ceramic / bone','e7ebeb',.17,.34)
pale=material('Enamel / lunar','c3ced2',.23,.38)
slate=material('Silicon carbide','798897',.58,.46)
dark=material('Coal / airframe','303947',.62,.37)
ink=material('Flex joints','111724',.38,.53)
void=material('Baffles','090d14',.12,.68)
alu=material('Milled aluminium','e7edf2',1,.31)
ti=material('Burnished titanium','b7c0c7',1,.24)
gun=material('Blue steel','637486',1,.34)
cu=material('Copper','f0ae7d',1,.29)
au=material('Bronze','d3995b',1,.36)
black=material('Smoked canopy','102a3e',.37,.08,1)
stripe=material('Saffron / flight','ff6e1e',.19,.32)
gold=material('Safety strip','ffb843',.24,.34)
marine=material('Polar marking','214b68',.27,.32)
teal=material('Navigation cyan','7bffff',.05,.23,2,2.1)
fire=material('Rescue amber','ff822e',.17,.27,2,2.5)
red=material('Navigation port','ff251d',.02,.25,2,2.5)
green=material('Navigation starboard','39ffb0',.03,.28,2,2.3)
plasma=material('Ion chamber','7ccfff',.02,.34,3,2.)
stream=material('Power rail','60e9ff',.36,.28,4,.4)
white=material('Landing lights','dcfaff',.02,.19,2,3.)
# Position and normal data are accumulated per planar face, with smooth
# lathe normals across azimuth. Bevel strips use their actual surface normals.
points=[];normals=[];mats=[];indices=[[] for _ in M]
def sub(a,b):return (a[0]-b[0],a[1]-b[1],a[2]-b[2])
def add(a,b):return (a[0]+b[0],a[1]+b[1],a[2]+b[2])
def mul(a,n):return (a[0]*n,a[1]*n,a[2]*n)
def dot(a,b):return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
def cross(a,b):return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
def length(a):return sqrt(dot(a,a))
def unit(a):return mul(a,1/(length(a) or 1))
def mix(a,b,t):return add(a,mul(sub(b,a),t))
def centroid(poly):return tuple(sum(p[k] for p in poly)/len(poly) for k in range(3))
def face(poly,m,hint=None,smooth=None):
 n=cross(sub(poly[1],poly[0]),sub(poly[2],poly[0]))
 if length(n)<1e-10:return
 if hint and dot(n,hint)<0:
  poly=poly[::-1];n=mul(n,-1)
  if smooth:smooth=smooth[::-1]
 i=len(points);points.extend(poly);normals.extend(smooth or [unit(n)]*len(poly));mats.extend([m]*len(poly))
 for j in range(1,len(poly)-1):indices[m].extend((i,i+j,i+j+1))
def strip(A,B,m,hint=None):
 for i,a in enumerate(A):
  j=(i+1)%len(A);P=[a,A[j],B[j],B[i]]
  face(P,m,hint(P) if callable(hint) else hint)
def prism(poly,up,thick,mat,bv=.015,edge=None,coat=None):
 # Convex machined facets, real walls and chamfers.
 c=centroid(poly);up=unit(up);edge=mat if edge is None else edge
 top=[add(x,mul(up,thick)) for x in poly]
 h=min(bv,.48*thick)
 if h>0:
  d=max(.04,min(length(sub(c,p)) for p in poly))
  def off(a,b):
   # move along the two edge directions independently; avoids thin-panel spikes
   v=sub(b,a);return mul(v,min(.19,h/max(.0001,length(v))))
  a=[add(v,mul(up,h)) for v in poly]
  b=[add(v,mul(up,thick-h)) for v in poly]
  lo=[add(v,add(off(v,poly[k-1]),off(v,poly[(k+1)%len(poly)]))) for k,v in enumerate(poly)]
  hi=[add(x,mul(up,thick)) for x in lo]
  outer=lambda P:sub(centroid(P),add(c,mul(up,thick*.5)))
  strip(lo,a,edge,outer);strip(b,hi,edge,outer)
 else:lo=poly;hi=top;a=lo;b=hi
 strip(a,b,edge,lambda P:sub(centroid(P),add(c,mul(up,thick*.5))))
 face(lo,mat,mul(up,-1));face(hi,mat if coat is None else coat,up)
def panel(pts,y,thick,mat,bv=.02,edge=None,dy=0,dz=0):
 A=[(x,y+dy*abs(x)+dz*z,z) for x,z in pts]
 prism(A,unit((-dy*(1 if pts[0][0]>=0 else -1),1,-dz)),thick,mat,bv,edge)
def rect(x,y,z,w,h,d,mat,bv=.012,edge=None):
 panel([(x-w/2,z-d/2),(x+w/2,z-d/2),(x+w/2,z+d/2),(x-w/2,z+d/2)],y-h/2,h,mat,bv,edge)
def tube(a,b,r,m,n=8,r1=None,cap=True):
 v=unit(sub(b,a));u=unit(cross(v,(0,1,0) if abs(v[1])<.91 else (1,0,0)));w=cross(v,u)
 ns=[add(mul(u,cos(i*2*pi/n)),mul(w,sin(i*2*pi/n))) for i in range(n)]
 A=[add(a,mul(p,r)) for p in ns];B=[add(b,mul(p,r if r1 is None else r1)) for p in ns]
 for i in range(n):
  j=(i+1)%n
  face([A[i],A[j],B[j],B[i]],m,ns[i],[ns[i],ns[j],ns[j],ns[i]])
 if cap:face(A,m,mul(v,-1));face(B,m,v)
def lathe(x,y,rings,n=36):
 # Each row gives z, radius and the material of the NEXT wall.
 for (z,r,m),(Z,R,_) in zip(rings,rings[1:]):
  def ring(pos,h):return [(x+h*cos(i*2*pi/n),y+h*sin(i*2*pi/n),pos) for i in range(n)]
  A=ring(z,r);B=ring(Z,R)
  ns=[unit(((Z-z)*cos(i*2*pi/n),(Z-z)*sin(i*2*pi/n),r-R)) for i in range(n)]
  for i in range(n):
   j=(i+1)%n
   face([A[i],A[j],B[j],B[i]],m,ns[i],[ns[i],ns[j],ns[j],ns[i]])
def arc(x,y,z,r,thick,depth,start,span,m,n=14):
 P=[];Q=[]
 for i in range(n+1):
  a=start+i*span/n;dx,dy=cos(a),sin(a)
  P.append([(x+dx*(r+t),y+dy*(r+t),z+d) for t,d in [(-thick,-depth),(0,-depth),(0,0),(-thick,0)]])
 for A,B in zip(P,P[1:]):
  for i in range(4):
   j=(i+1)%4
   poly=[A[i],B[i],B[j],A[j]]
   face(poly,m,sub(centroid(poly),mix(centroid(A),centroid(B),.5)))
 face(P[0],m,sub(centroid(P[0]),centroid(P[1])))
 face(P[-1],m,sub(centroid(P[-1]),centroid(P[-2])))
def ringshell(crossSections,center,materials,plate=False):
 for row,(a,b) in enumerate(zip(crossSections,crossSections[1:])):
  for i in range(len(a)):
   j=(i+1)%len(a);q=[a[i],a[j],b[j],b[i]]
   c=centroid(q)
   hint=sub(c,(center[0],center[1],c[2]))
   m=materials(i,row) if callable(materials) else materials
   face(q,m,hint)
   if plate and i in (0,1,2,3,9,10,11) and row not in (2,5):
    norm=unit(cross(sub(q[1],q[0]),sub(q[3],q[0])))
    if dot(norm,hint)<0:norm=mul(norm,-1)
    P=[mix(v,c,.035) for v in q]
    prism(P,norm,.021,materials(i,row),.009,slate)
 face(crossSections[0],dark,(0,0,-1));face(crossSections[-1],dark,(0,0,1))
def hullrow(z,w,h,dy=0,x=0):
 return [(x+w*a,dy+h*b,z) for a,b in [(0,1),(.53,.96),(.89,.61),(1,.09),(.97,-.38),(.58,-.89),(0,-1.01),(-.58,-.89),(-.97,-.38),(-1,.09),(-.89,.61),(-.53,.96)]]
# Pressure hull. Broad chine, needle bow, faceted underside with ventral keel.
profiles=[(-6.25,.105,.090,-.055),(-6.02,.28,.15,-.034),(-4.73,.51,.31,0),(-4.54,.55,.33,0),(-3.02,.815,.56,.018),(-1.26,1.20,.747,0),(-1.12,1.24,.756,0),(.75,1.49,.81,-.02),(2.02,1.39,.714,-.05),(3.27,1.09,.58,-.07),(3.81,.82,.507,-.085)]
def skin(i,r):
 if r in (2,5):return gun
 if i in (3,8):return dark
 if i in (4,5,6,7):return (ink if r in (0,6) else slate)
 return [slate,ice,pale,ice,pale,dark,ice,pale,ice,slate][r] if i not in (0,11) else (dark if r in (3,4,7,8) else pale)
ringshell([hullrow(*p) for p in profiles],(0,0),skin,True)
# A shock probe and paired spectral scanners follow the chine.
tube((0,-.05,-6.71),(0,-.05,-6.15),.013,gun,10,.05)
tube((0,-.05,-6.72),(0,-.05,-6.62),.016,cu)
for s in (-1,1):
 tube((.115*s,.021,-6.1),(.475*s,.211,-4.58),.018,ti)
 tube((.21*s,.025,-5.8),(.42*s,.089,-4.97),.012,teal,7)
 tube((.5*s,.08,-4.62),(.81*s,.14,-3.02),.037,dark)
 tube((.505*s,.086,-4.58),(.684*s,.137,-3.63),.018,cu)
 # Forward canards, clipped tip lights.
 def wing(P,base,h,m,b=.022,ed=None,dy=0,dz=0):
  panel([(x*s,z) for x,z in P],base,h,m,b,ed,dy,dz)
 wing([(.49,-4.02),(.68,-3.92),(1.63,-2.75),(1.61,-2.56),(.73,-2.82)],-.015,.087,dark,.018,ti,.035)
 wing([(.73,-3.72),(1.47,-2.81),(1.38,-2.71),(.76,-2.91)],.071,.027,ice,.007,slate,.035)
 wing([(1.25,-3.06),(1.33,-2.95),(1.25,-2.74),(1.16,-2.78)],.098,.009,stripe,.002,None,.035)
 # The primary wing, an anhedral, cranked delta with an exposed lower spar.
 def W(P,e,h,m,b=.02,ed=None):wing(P,.055+e,h,m,b,ed,-.044,.013)
 W([(.55,-3.32),(1.14,-2.76),(4.96,1.36),(5.22,2.46),(4.96,2.93),(2.63,3.37),(.63,2.455)],-.22,.32,dark,.06,gun)
 W([(.79,-2.84),(1.22,-2.53),(4.98,1.54),(5.11,2.42),(4.67,2.78),(2.62,3.31),(.76,2.421)],.091,.058,ink,.017,ti)
 # Leading-edge ceramic tiles and dark titanium leading strip.
 edge=[(1.07,-2.68),(1.77,-1.94),(2.46,-1.18),(3.32,-.249),(3.93,.416),(4.57,1.107),(4.96,1.55)]
 for k,((x0,z0),(x1,z1)) in enumerate(zip(edge,edge[1:])):
  W([(x0,z0+.015),(x1-.009,z1),(x1-.18,z1+.318),(x0-.14,z0+.325)],.15,.068,ice if k!=4 else stripe,.012,slate)
  W([(x0,z0),(x1,z1),(x1-.039,z1+.069),(x0-.038,z0+.069)],.22,.015,ti,.003)
 # Interlocking armour. Negative space exposes the wing spar and service wells.
 W([(1.08,-2.24),(2.17,-1.02),(2.01,-.51),(1.03,-1.47)],.15,.10,pale,.022,slate)
 W([(2.275,-.851),(3.015,-.065),(2.788,1.47),(2.37,1.87),(2.13,.98)],.15,.082,ice,.019,slate)
 W([(3.065,.004),(3.61,.58),(3.41,1.71),(2.82,1.48)],.15,.067,pale,.017,slate)
 W([(3.659,.631),(4.251,1.25),(4.13,1.919),(3.462,1.73)],.15,.065,ice,.013,slate)
 W([(4.301,1.306),(4.743,1.774),(4.911,2.30),(4.18,1.933)],.15,.063,marine,.012,ti)
 W([(2.84,1.535),(4.055,1.97),(3.888,2.322),(2.655,2.202)],.149,.058,dark,.008,ti)
 W([(2.61,2.278),(3.788,2.412),(3.53,2.985),(2.55,3.218)],.15,.08,pale,.016,gun)
 W([(3.865,2.421),(4.096,1.99),(4.848,2.358),(4.667,2.698),(3.582,2.979)],.15,.071,ice,.014,slate)
 W([(4.934,1.708),(5.169,2.442),(4.987,2.8),(4.743,2.682),(4.944,2.303)],.101,.087,stripe,.018,slate)
 W([(2.716,2.846),(4.81,2.349),(4.667,2.575),(2.716,3.054)],-.265,.041,slate,.011)
 # Slotted heat exchanger with tiny ceramic jaws.
 for j in range(10):
  x=2.845+j*.106;z=1.65+j*.038
  W([(x,z),(x+.062,z+.02),(x-.036,2.168+j*.013),(x-.106,2.162+j*.013)],.207,.043,gun,.008,ti)
 for j in range(3):
  x=3.77+j*.069;z=1.047+j*.073
  W([(x,z),(x+.042,z+.046),(x-.035,z+.51),(x-.082,z+.495)],.216,.009,marine,.002)
 # Outboard tracking rail, long steel needle and recessed power line.
 tube((s*4.899,-.001,1.42),(s*4.899,.037,2.93),.078,gun,12,.112)
 tube((s*4.899,-.012,.882),(s*4.899,.012,1.8),.016,ti,8,.052)
 tube((s*4.899,.105,1.51),(s*4.899,.158,2.782),.015,green if s>0 else red,8)
 tube((s*4.909,.061,2.912),(s*4.909,.061,3.052),.062,ti,12,.035)
 # Vertical outer tiplet, two colour ID, functional rake.
 tip=[(s*(4.78+y*.37),y,z) for y,z in [(-.01,1.566),(.51,2.285),(.548,2.49),(.093,2.55),(-.01,2.62)]]
 prism(tip,(s,-.37,0),.069,dark,.016,ti)
 tube((s*4.993,.528,2.29),(s*5.01,.548,2.49),.018,green if s>0 else red,8)
# Canopy: a faceted teardrop on a chamfered pressure seal, and heavy bright rails.
def canopy(z,w,b,h):
 return [(a*w,b+d*h,z) for a,d in [(-1,0),(-.865,.48),(-.586,.866),(-.278,.995),(.278,.995),(.586,.866),(.865,.48),(1,0),(0,-.1)]]
cp=[(-4.22,.226,.345,.026),(-3.51,.458,.46,.276),(-2.43,.594,.565,.539),(-1.73,.58,.621,.636),(-1.596,.571,.648,.617),(-.653,.511,.724,.458),(-.29,.33,.774,.181)]
can=[canopy(*p) for p in cp]
ringshell(can,(0,.495),lambda i,r:cu if r==3 else (black if i<7 else gun))
for n,A in enumerate(can):
 if n in (0,2,3,4,5,6):
  for a,b in zip(A[:7],A[1:8]):tube(a,b,.035 if n in (3,4,5) else .02,ti if n!=4 else dark,7)
for a,b in zip(can,can[1:]):
 for i in (0,7):
  tube(a[i],b[i],.056,gun,9);tube(add(a[i],(0,.043,0)),add(b[i],(0,.043,0)),.023,cu,8)
for s in (-1,1):
 # Long segmented cheek armour, flank position lights.
 for j,(A,B) in enumerate(zip(profiles[2:6],profiles[3:7])):
  z,w,h,_=A;Z,W,H,_=B
  if Z-z<.23:continue
  P=[(s*w*.793,h*.73,z+.032),(s*W*.79,H*.72,Z-.039),(s*W*1.03,H*.15,Z-.024),(s*w*1.017,h*.12,z+.027)]
  prism(P,(.89*s,.45,-.12),.051,ice if j!=2 else pale,.014,slate)
  tube(add(P[0],(.018*s,.024,.01)),add(P[1],(.018*s,.024,-.01)),.016,cu,8)
 tube((s*.573,.24,-4.41),(s*.824,.36,-3.1),.024,stream,7)
 tube((s*.835,.065,-2.98),(s*1.169,.11,-1.45),.019,teal,7)
 for j in range(4):
  z=-2.36+j*.152;x=s*(.937+j*.034)
  tube((x,.366+j*.013,z),(x+s*.109,.202+j*.014,z+.089),.034,ink,6)
 # Fuselage-to-nacelle strakes.
 wing([(.4,-1.361),(.77,-1.87),(1.453,-.851),(1.274,1.521),(.38,.782)],.401,.229,slate,.036,gun,.014)
 wing([(.73,-1.21),(.799,-1.391),(1.178,-.945),(1.032,.31),(.781,.155)],.641,.045,ice,.012,slate,.014)
 # Tail cooler under a staggered bank of cross-cut radiator vanes.
 for q in range(10):
  z=-.14+.18*q;y=.844-max(0,z-.7)*.08
  rect(.386*s,y,z,.686,.085,.132,gun if q%2 else dark,.015,ti)
  rect(.368*s,y+.049,z-.02,.52,.022,.018,cu if q in (0,6) else slate,.004)
 # Flared, canted main rudders. Their graphic follows the taper of the fin.
 def fin(poly,off,h,m,b=.011,ed=ti):
  A=[(s*(1.855+.336*y+.032*z+off),y,z) for z,y in poly]
  prism(A,(s,-.336,-.032),h,m,b,ed)
 fin([(.17,.447),(1.872,1.774),(2.36,1.879),(2.75,.64),(2.45,.442)],-.075,.139,gun,.027)
 fin([(.384,.583),(1.85,1.694),(2.237,1.763),(2.423,.958),(2.19,.663)],.067,.044,ice,.011,slate)
 fin([(.434,.581),(1.871,1.68),(2.141,1.728),(.833,.591)],.111,.008,marine,.002)
 fin([(1.719,1.508),(1.893,1.674),(2.227,1.746),(2.258,1.608)],.12,.009,stripe,.002)
 fin([(1.242,.827),(1.358,.922),(2.236,1.072),(2.214,1.002)],.111,.01,dark,.002)
 fin([(1.55,.848),(1.654,.944),(2.191,1.013),(2.183,.959)],-.102,.021,cu,.004)
 fin([(2.014,1.371),(2.148,1.623),(2.178,1.413),(2.045,1.312)],.119,.009,gun,.002)
 tube((2.532*s,1.787,1.914),(2.557*s,1.884,2.325),.017,red if s<0 else green,8)
 # Suspended support and dorsal hydraulic mechanisms.
 tube((.63*s,.468,1.542),(1.59*s,.747,2.293),.123,dark,11,.106)
 tube((.67*s,.556,1.411),(1.454*s,.797,2.021),.042,au,9)
 tube((.65*s,.51,1.228),(1.397*s,.78,1.84),.03,ti,8)
 for k in range(7):
  rect(s*(1.002+.014*k),.731-.013*k,1.586+k*.138,.31,.112,.098,dark if k%2 else gun,.012,ti)
# Dorsal spine and pale enamel armoured scoop.
panel([(-.39,-.585),(.39,-.585),(.52,.252),(.337,2.236),(-.337,2.236),(-.52,.252)],.779,.139,dark,.026,gun)
for s in (-1,1):
 panel([(.047*s,-.37),(.315*s,-.34),(.456*s,.335),(.279*s,2.134),(.048*s,2.177)],.911,.066,pale,.015,slate)
 tube((.039*s,.97,-.143),(.044*s,.97,2.079),.02,stream,8)
 for i in range(3):
  rect(.198*s,.984,.23+.17*i,.18,.017,.079,ink,.004)
  rect(.198*s,.996,.241+.17*i,.137,.006,.012,teal if i==2 else ti,.001)
# Aft motor cluster. Copper heat jackets, notched castings, segmented compression
# collars and concentric inner chambers are geometry, down to the injector blades.
def motor(x,y,z,r,s):
 def turn(R,n=36):lathe(x,y,[(z+r*a,r*b,c) for a,b,c in R],n)
 def P(w,t,a):return (x+w*r*cos(a),y+w*r*sin(a),z+t*r)
 turn([(-1.52,.92,gun),(-1.32,1.05,ink),(-.94,1.068,gun),(-.85,1.075,cu),(-.78,1.075,ink),(-.68,1.006,dark),(-.58,.98,gun),(-.46,1.,cu),(-.407,1.,au),(-.374,.99,ink),(-.245,.974,gun),(-.139,1.021,ti),(-.055,1.019,slate),(.018,.94,gun),(.02,.855,ink),(-.061,.806,cu),(-.126,.79,dark),(-.393,.716,teal),(-.435,.71,gun),(-.48,.685,ink),(-.48,.51,plasma),(-.528,.481,void)],44)
 # Injection face and lens.
 tube((x,y,z-.591*r),(x,y,z-.532*r),r*.533,plasma,36)
 turn([(-.455,.37,cu),(-.422,.35,teal),(-.409,.268,gun),(-.405,.23,white)],28)
 tube((x,y,z-.475*r),(x,y,z-.404*r),.223*r,white,24)
 for j in range(20):
  a=j*pi/10
  # Petals have visible wall thickness and radial clearance.
  w=.112
  def slab(verts,up,depth,m,b,ed):prism([P(*p) for p in verts],up,depth*r,m,b*r,ed)
  up=(cos(a),sin(a),0)
  slab([(.953,-.003,a-w),(.953,-.003,a+w),(1.,-.349,a+w*1.2),(1.,-.349,a-w*1.2)],up,.054,gun if j%2 else ti,.009,gun)
  slab([(1.012,-.553,a-w),(1.012,-.554,a+w),(1.045,-.734,a+w),(1.045,-.734,a-w)],up,.034,au if j%2 else ink,.008,dark)
  arc(x,y,z+.013*r,.884*r,.033*r,.027*r,a-.106,.208,fire if j%3 else au,3)
  arc(x,y,z-.21*r,.768*r,.026*r,.077*r,a-.098,.196,teal if j%2 else ti,3)
  tube(P(.777,-.065,a),P(.682,-.455,a+.09),r*.021,au if j%2 else ti,5)
  if j%2==1:
   a0=P(1.08,-.94,a);b0=P(1.114,-.726,a)
   tube(a0,b0,.037*r,cu,7)
   tube(b0,P(1.046,-.41,a),r*.029,ti,7)
 # Heat exchangers wound around the rear pressure vessel.
 for j,(h,m) in enumerate([(-.57,ti),(-.535,dark),(-.88,cu),(-.81,ti),(-.356,cu)]):
  turn([(h,1.02 if j<2 else 1.081 if j<4 else .993,m),(h+.022,1.024 if j<2 else 1.084 if j<4 else .996,m)],32)
# Nacelles with leading intakes, plates and conduits.
def nacelle(s):
 x=s*1.647;y=.024
 def section(z,w,h,dy):return hullrow(z,w,h,dy,x)
 nac=[section(*p) for p in [(-1.83,.371,.31,.132),(-1.527,.526,.51,.093),(-.796,.653,.636,.076),(-.62,.686,.654,.067),(.32,.711,.712,.045),(1.687,.765,.779,.026),(1.85,.754,.755,.016),(2.596,.736,.73,.015)]]
 ringshell(nac,(x,.027),lambda i,r:gun if r in (2,5) else (dark if i in (3,4,5,6,7,8) or r==0 else (ice if i in (0,11) or r in (3,4) else pale)),True)
 # Forward induction recess.
 lathe(x,.13,[(-1.581,.348,slate),(-1.875,.347,ti),(-1.906,.31,gun),(-1.856,.276,void),(-1.831,.24,ink)],24)
 tube((x,.13,-1.817),(x,.13,-1.839),.285,void,22)
 for i in range(-2,3):
  rect(x,.13+.082*i,-1.861,.466-.033*i*i,.037,.044,gun,.006,alu)
 for j in (-1,1):
  tube((x+.269*j,.624,-1.385),(x+.341*j,.786,.28),.026,gun,8)
  tube((x+.311*j,.763,.37),(x+.316*j,.831,1.672),.017,stream,8)
  tube((x+.326*j,.817,1.724),(x+.333*j,.757,2.369),.023,cu,7)
 for j in range(9):
  z=-.434+.144*j
  rect(x,.782+.022*j/2,z,.484,.024,.093,dark,.006)
  rect(x,.797+.022*j/2,z-.039,.433,.013,.024,ti,.002)
 for j in (0,1,2):
  rect(x,.845,1.017+.121*j,.417,.037,.083,stripe if j!=2 else gun,.006)
 for j in (-1,1):
  tube((x+j*.728,.158,.476),(x+j*.755,.157,1.873),.033,gun,8)
  tube((x+j*.744,.196,.59),(x+j*.762,.191,1.355),.017,teal,7)
 motor(x,y,3.497,.719,s)
for s in (-1,1):
 nacelle(s)
 # Inner rudder heat shields with scored panel lines, plumbing and a slotted
 # rear service bay. Directional recesses cast occlusion across nacelle shoulders.
 for j in range(5):
  z=.764+j*.152
  a=((1.78+.296*(.77+j*.095)+.032*z)*s,.71+j*.091,z)
  b=(a[0]+s*.008,a[1]+.019,a[2]+.439)
  tube(a,b,.036 if j==0 else .024,cu if j in (0,4) else gun,6)
 for j in range(7):
  z=1.397+j*.123
  tube((s*(2.073+.006*j),.665,z),(s*(2.341+.009*j),.363,z+.026),.034,ti if j%2 else gun,7)
 for j in (-1,1):
  for k in range(3):
   x=1.65*s+j*(.446+.052*k)
   tube((x,.59-.071*k,-.29),(x+.041*j,.65-.071*k,1.36),.015,gun if k!=1 else au,7)
 # Recesses in thick aerodynamic section.
 for j in range(8):
  x=3.22+j*.191;z=3.373-(x-2.63)*.189
  rect(x*s,-.149-.036*(x-3.22),z-.01,.138,.153,.095,ink,.009,gun)
  rect(x*s,-.117-.036*(x-3.22),z+.041,.107,.024,.012,fire if j in (0,6) else cu,.002)
 # Ribbed intake servicing panel and additional heat shield on the underside.
 for j in range(11):
  z=-1.18+j*.176
  tube((s*1.229,-.513,z),(s*1.984,-.538,z+.005),.041,dark if j not in (4,5) else cu,6)

motor(0,-.134,4.453,.527,0)
# Side thrusters recessed in chamfered fairings, ventral avionics keel.
for s in (-1,1):
 x=s*2.904
 rect(x,-.097,2.725,.641,.394,1.343,dark,.046,slate)
 rect(x,.118,2.66,.477,.083,1.201,pale,.016,ti)
 lathe(x,-.101,[(3.13,.213,ti),(3.392,.219,gun),(3.425,.207,cu),(3.441,.164,void),(3.401,.139,dark)],18)
 tube((x,-.101,3.332),(x,-.101,3.383),.148,teal,14)
 for j in range(5):rect(x,.177,2.216+j*.113,.315,.026,.078,gun,.004)
 # Top aft etched panels.
 panel([(.1*s,2.232),(.618*s,2.188),(.459*s,3.39),(.072*s,3.62)],.971,.069,ice,.014,gun,0,-.115)
 for j in range(7):
  z=2.451+j*.121
  rect(.317*s,1.056-.115*z,z,.295,.029,.067,gun,.004)
 tube((.055*s,.783,2.25),(.043*s,.614,3.676),.018,stream)
 rect(.662*s,-.659,.167,.218,.21,2.32,gun,.033)
 rect(.66*s,-.784,.167,.183,.072,1.71,dark,.016)
 tube((s*.661,-.843,-.652),(s*.662,-.856,.975),.028,au,8)
rect(0,-.735,.536,.571,.345,2.711,slate,.065,gun)
rect(0,-.913,.526,.379,.07,1.856,ink,.014)
# Outward-facing pinlights under the forward chine.
for s in (-1,1):
 tube((s*.58,.01,-3.69),(s*.58,.01,-3.779),.06,ti,10)
 tube((s*.58,.01,-3.773),(s*.58,.01,-3.794),.045,white,9)

# Retractable three-point landing gear. The renderer lowers this rigid assembly
# during final approach. _WEAR.z is a normalized deployment weight.
gearStart=len(points)
for x,station in [(0,-3.01),(-1.61,1.881),(1.61,1.881)]:
 sign=1 if x>=0 else -1
 wide=1 if x else .71
 pad=x*1.121
 rect(x,-.575,station,.371*wide,.287,.73,ink,.055,gun)
 for side in (-1,1):
  z=station+side*.192
  tube((x,-.59,z),(pad,-1.29,station+.074),.093*wide,gun,10,.114*wide)
  tube((x,-.67,z),(pad,-1.19,station+.074),.066*wide,au,10)
  tube((x+.093*side,-.625,station+side*.322),(pad+.137*side,-1.551,station+.105),.035,ti,8)
 tube((pad,-1.11,station+.074),(pad,-1.635,station+.074),.109*wide,ti,12)
 tube((pad,-1.45,station+.074),(pad,-1.544,station+.074),.137*wide,stripe,10)
 rect(pad,-1.648,station+.074,.487*wide,.123,.796*wide,gun,.036,ti)
 rect(pad,-1.735,station+.074,.528*wide,.091,.851*wide,ink,.026,dark)
def bake(vertices,norms,faces,passes=48):
 """Solid-angle quadrature. Orthographic visibility from a golden-angle sphere,
  applied to inward-biased samples at the edges of every separate plate."""
 from numba import njit
 @njit(cache=True)
 def sample(P,F,L,N,bias):
  depth=np.full((N,N),-1e6,dtype=np.float32)
  for f in F:
   a,b,c=P[f[0]],P[f[1]],P[f[2]]
   x0,y0,z0=a;ax,ay,az=b-a;bx,by,bz=c-a
   den=ax*by-bx*ay
   if abs(den)<.002:continue
   for y in range(max(0,int(min(y0,b[1],c[1]))),min(N,int(max(y0,b[1],c[1]))+1)):
    dy=y+.5-y0
    for x in range(max(0,int(min(x0,b[0],c[0]))),min(N,int(max(x0,b[0],c[0]))+1)):
     dx=x+.5-x0
     u=(dx*by-dy*bx)/den;v=(dy*ax-dx*ay)/den
     if u>=-.0002 and v>=-.0002 and u+v<=1.0002:
      depth[y,x]=max(depth[y,x],z0+u*az+v*bz)
  visible=np.zeros(len(P),np.float32)
  for i in range(len(P)):
   if L[i]<=.04:continue
   x,y,z=P[i]
   for j in range(2):
    for k in range(2):
     if depth[int(y-.5)+j,int(x-.5)+k]<z+bias:visible[i]+=.25*L[i]
  return visible
 sun=np.zeros(len(vertices));sky=np.zeros(len(vertices))
 N=1184
 for k in range(passes):
  y=1-2*(k+.5)/passes;w=sqrt(1-y*y);az=k*pi*(3-sqrt(5))
  f=(cos(az)*w,y,sin(az)*w);r=unit(cross(f,(0,1,0)));u=cross(r,f)
  axis=np.array([r,u,f],np.float32)
  proj=vertices@axis.T*(N/15.1)+N*.5
  light=np.clip(norms@axis[2],0,1).astype(np.float32)
  sun+=sample(proj,faces,light,N,2.1);sky+=light
 return np.clip(.19+.85*sun/np.maximum(.01,sky),.20,1)
def write(path):
 P=np.round(np.array(points,np.float32),6);N=np.round(np.array(normals,np.float32),6)
 mat=np.array(mats,'u1')
 # Share identical vertices within a hard-surface material. No UV seams.
 pack=np.c_[P,N,mat]
 _,unique,inv=np.unique(pack,axis=0,return_index=True,return_inverse=True)
 inv=inv.ravel();P=P[unique];N=N[unique];mat=mat[unique]
 assert np.isfinite(P).all() and np.allclose(np.linalg.norm(N,axis=1),1,atol=.0001)
 faces=inv[np.concatenate(indices).astype("i4")].astype('uint32').reshape((-1,3))
 if len(P)<65536:faces=faces.astype('uint16')
 ao=np.ones(len(P)) if '--fast' in sys.argv else bake(P,N,faces,int(next((arg[5:] for arg in sys.argv if arg.startswith('--ao=')),48)))
 # The three custom attributes eliminate material switches in the real-time renderer.
 V=np.zeros((len(P),36),np.uint8)
 V[:,:12]=P.copy(order='C').view('u1').reshape(-1,12)
 V[:,12:24]=N.copy(order='C').view('u1').reshape(-1,12)
 V[:,24:27]=np.array([list(m[1]) for m in M],np.uint8)[mat];V[:,27]=255
 V[:,28:32]=np.array([[round(m[2]*255),round(m[3]*255),m[4],round(m[5]*65)] for m in M],np.uint8)[mat]
 V[:,32]=np.rint(ao*255);V[:,33]=mat;V[:,34]=np.uint8(unique>=gearStart)*255
 data=V.tobytes()+faces.tobytes()
 def pad(b,char):return b+char*((-len(b))%4)
 attributes={'POSITION':0,'NORMAL':1,'_PAINT':2,'_FINISH':3,'_WEAR':4}
 views=[dict(buffer=0,byteOffset=0,byteLength=V.nbytes,byteStride=36,target=34962),dict(buffer=0,byteOffset=V.nbytes,byteLength=faces.nbytes,target=34963)]
 access=[dict(bufferView=0,byteOffset=o,componentType=5126 if o<24 else 5121,count=len(P),type='VEC3' if o<24 else 'VEC4') for o in [0,12,24,28,32]]
 access[0].update(min=P.min(axis=0).tolist(),max=P.max(axis=0).tolist())
 prim=[];materials=[];offset=0
 for i,(name,rgb,metal,rough,kind,emit) in enumerate(M):
  if not indices[i]:continue
  linear=[round(((q/255+.055)/1.055)**2.4,6) for q in rgb]
  access.append(dict(bufferView=1,byteOffset=offset,componentType=5123 if faces.itemsize==2 else 5125,count=len(indices[i]),type='SCALAR'))
  prim.append(dict(attributes=attributes,mode=4,material=len(materials),indices=len(access)-1))
  materials.append(dict(name=name,pbrMetallicRoughness=dict(baseColorFactor=linear+[1],metallicFactor=metal,roughnessFactor=rough),
                        emissiveFactor=[min(1,v*emit) for v in linear],doubleSided=True))
  offset+=len(indices[i])*faces.itemsize
 js=dict(asset=dict(version='2.0',generator='Orbit / Kestrel 01',copyright='Original design for Orbit'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0,name='Kestrel')],meshes=[dict(primitives=prim,name='Polar surveyor')],buffers=[dict(byteLength=len(data))],bufferViews=views,accessors=access,materials=materials)
 raw=pad(json.dumps(js,separators=(',',':')).encode(),b' ');data=pad(data,b'\0')
 path.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(raw)+len(data))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(data),b'BIN\0')+data)
 print('Kestrel',len(P),'vertices,',len(faces),'triangles,',len(materials),'materials,',path.stat().st_size,'bytes. AO range',np.round(np.percentile(ao,[0,25,50,75,100]),3))
if __name__=='__main__':write(Path('web/assets/flight/kestrel.glb'))
