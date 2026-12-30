// Orbit • offline texture workshop. This is NOT linked into the application.
// Input: the equirectangular Solar System Scope maps shipped with the app.
// Output: a purpose-sized texture for each small planet, astronomical sky,
// and precombined cloud cover for the smallest Earth. No service or network required.
#include <array>
#include <vector>
#include <cmath>
#include <algorithm>
#include <string>
#include <fstream>
#include <cstdio>
#include <random>
#include <thread>
#include <atomic>
#include <stdexcept>
#include <webp/encode.h>
#include <webp/decode.h>
#include <jpeglib.h>
using namespace std;
using U=unsigned char;
const double pi=3.141592653589793;
double sat(double t){return clamp(t,0.,1.);}
double blend(double a,double b,double x){return a+(b-a)*x;}
double sq(double v){return v*v;}
double ease(double a,double b,double x){double t=sat((x-a)/(b-a));return t*t*(3.-2.*t);}
struct C {
 double r=0,g=0,b=0;
 C operator*(double s)const{return {r*s,g*s,b*s};}
 C operator*(C c)const{return {r*c.r,g*c.g,b*c.b};}
 C operator+(C c)const{return {r+c.r,g+c.g,b+c.b};}
 C operator-(C c)const{return {r-c.r,g-c.g,b-c.b};}
 C& operator+=(C c){return *this=*this+c;}
 double maxv()const{return max({r,g,b});}
};
C mix(C a,C b,double s){return a*(1.-s)+b*s;}
C white={1,1,1};
double dot(C a,C b){return a.r*b.r+a.g*b.g+a.b*b.b;}
C norm(C a){return a*(1./sqrt(max(1.e-12,dot(a,a))));}
C cross(C a,C b){return {a.g*b.b-a.b*b.g,a.b*b.r-a.r*b.b,a.r*b.g-a.g*b.r};}
static const string src="web/assets/solarmaps/",out="web/assets/lumen/";
struct Picture{
 int w,h;vector<U> p;
 Picture(int w,int h):w(w),h(h),p(w*h*3){}
 Picture(string name){
  if(name.find(".webp")!=string::npos){
   ifstream f(name,ios::binary);vector<U> raw((istreambuf_iterator<char>(f)),{});
   U* v=WebPDecodeRGB(raw.data(),raw.size(),&w,&h);if(!v)throw runtime_error(name);
   p.assign(v,v+w*h*3);WebPFree(v);
  }else{
   auto file=fopen(name.c_str(),"rb");if(!file)throw runtime_error(name);
   jpeg_decompress_struct j{};jpeg_error_mgr err{};j.err=jpeg_std_error(&err);jpeg_create_decompress(&j);jpeg_stdio_src(&j,file);
   jpeg_read_header(&j,true);j.out_color_space=JCS_RGB;jpeg_start_decompress(&j);
   w=j.output_width;h=j.output_height;p.resize(w*h*3);
   while(j.output_scanline<(unsigned)h){U* row=p.data()+j.output_scanline*3*w;jpeg_read_scanlines(&j,&row,1);}
   jpeg_finish_decompress(&j);jpeg_destroy_decompress(&j);fclose(file);
  }
 }
 C get(int x,int y)const{int i=(y*w+x)*3;return C{double(p[i]),double(p[i+1]),double(p[i+2])};}
 C sample(double u,double v)const{
  u=(u-floor(u))*w;v=sat(v)*(h-1);int x=int(u),y=int(v),rx=x==w-1?0:x+1,by=min(h-1,y+1);
  return mix(mix(get(x,y),get(rx,y),u-x),mix(get(x,by),get(rx,by),u-x),v-y);
 }
 void set(int x,int y,C c){
  int i=(y*w+x)*3;p[i]=(U)clamp(c.r+.5,0.,255.);p[i+1]=(U)clamp(c.g+.5,0.,255.);p[i+2]=(U)clamp(c.b+.5,0.,255.);
 }
 void add(int x,int y,C c){if(x>=0&&x<w&&y>=0&&y<h)set(x,y,get(x,y)+c);}
 template<typename F> void pixels(F fn){
  atomic<int> row{0};vector<thread> pool;
  for(int i=0;i<5;i++)pool.emplace_back([&]{while(true){int y=row++;if(y>=h)return;for(int x=0;x<w;x++)set(x,y,fn((x+.5)/w,(y+.5)/h));}});
  for(auto& t:pool)t.join();
 }
 void save(string name,int quality=95){
  U* enc=nullptr;auto n=quality==100?WebPEncodeLosslessRGB(p.data(),w,h,3*w,&enc):WebPEncodeRGB(p.data(),w,h,3*w,quality,&enc);
  if(!n)throw runtime_error("encode "+name);
  ofstream f(name,ios::binary);f.write((const char*)enc,n);WebPFree(enc);
  if(!f.good())throw runtime_error(name);fprintf(stderr,"%s  %d×%d  %zuK\n",name.c_str(),w,h,n/1024);
 }
};
uint32_t hash2(int x,int y){
 uint32_t n=uint32_t(x)*0x4F6CDD1Du+uint32_t(y)*0xAD1C6F4Fu+13;
 n^=n>>16;n*=0x7FEB352Du;n^=n>>15;n*=0x846ca68Bu;n^=n>>16;return n;
}
double noise(double x,double y){
 int u=floor(x),v=floor(y);double a=x-u,b=y-v;
 auto grad=[](int i,int j,double dx,double dy){
  const C G[8]={{1,0,0},{-1,0,0},{0,1,0},{0,-1,0},{.707,.707,0},{-.707,.707,0},{.707,-.707,0},{-.707,-.707,0}};
  C g=G[hash2(i,j)&7];return g.r*dx+g.g*dy;
 };
 auto f=[](double t){return t*t*t*(t*(t*6.-15.)+10.);};
 return blend(blend(grad(u,v,a,b),grad(u+1,v,a-1,b),f(a)),blend(grad(u,v+1,a,b-1),grad(u+1,v+1,a-1,b-1),f(a)),f(b))*1.58;
}
double fbm(double x,double y,int levels=8,double gain=.55){
 double f=0,s=1.;
 for(int i=0;i<levels;i++){
  f+=noise(x,y)*s;
  double t=1.6149*x+1.2333*y+36.873;y=-1.2333*x+1.6149*y+2.883;x=t;s*=gain;
 }
 return f;
}
double grit(double a,double b){return hash2(a*18593,b*65369)/4294967295.-.5;}
void stars(Picture& im,int count,double gain,int seed=13,bool clusters=false){
 mt19937 rnd(seed);auto r=[&](){return generate_canonical<double,32>(rnd);};
 for(int i=0;i<count;i++){
  double u=r(),v=r();
  if(clusters&&i>count*.58){v=.93-u*.90+.10*sin(5.2*u+.9)+.29*(r()+r()+r()-1.5);if(v<0||v>1)continue;}
  double X=u*im.w,Y=v*im.h;
  double spec=r(),p=r(),mass=.14+pow(p,22.)*1.32,peak=(17+67*r()+235*pow(p,7))*gain;
  if(i<count/720){mass=1.3+r()*1.17;peak=364.;}else if(i%20!=0){mass*=.64;peak*=.75;}
  C c=spec<.18?C{1,.71,.46}:spec>.57?C{.55,.76,1}:C{.91,.96,1};
  double a=mass>.83?mass*12:2.,k=mass*.58+.29;
  for(int y=floor(Y-a);y<=Y+a;y++)for(int x=floor(X-a);x<=X+a;x++){
   double dx=x-X,dy=y-Y,d2=dx*dx+dy*dy,d=sqrt(d2);
   double flux=peak*exp(-d2/(2*k*k));
   if(mass>.83)flux+=peak*(.18*exp(-d/(1.6*mass))+.040*exp(-d/(4*mass)));
   if(mass>1.63){
    double xx=dx*.95-dy*.312,yy=dy*.95+dx*.312;
    flux+=peak*.155*(exp(-abs(xx)/.69)+exp(-abs(yy)/.69))*exp(-d/(mass*3.3));
   }
   im.add(x,y,c*flux);
  }
 }
}
void nebula(int variant){
 Picture sky(2496,1560);
 sky.pixels([=](double u,double v){
  double x=(u-.5)*1.6,y=v-.5;
  double kx=variant?x+y*.55:y-x*.41,ky=variant?y-x*.58:x+y*.39;
  double a=fbm(2.14*kx+12.3,2.27*ky-3.8,6),b=fbm(2.7*ky+5.1,1.65*kx+.4,6);
  double X=kx+.076*b+.075*a,Y=ky-.049*a+.066*b;
  double m=fbm(3.7*X-13.,4.9*Y+21.,9,.59),f=fbm(9.3*X-.075*m,8.3*Y+.085*b,8,.59);
  double e=fbm(6.5*X-.22*f+60,6.2*Y+.16*m-5,8,.57);
  double edge=v-.91+u*.88-.13*sin(5.1*u+1.1)+.106*b+.034*a+.018*f+.011*e;
  if(variant)edge=v-.56+.48*x+.27*cos(4.8*x+.3)+.087*a+.04*b+.019*f+.014*e;
  double band=exp(-abs(edge)*4.1),filament=exp(-abs(edge)*22.);
  double corner=sq(x*.96)+sq(y*1.45);
  double glow=(.2+.84*ease(.065,.64,corner))*(.18+1.2*band+.84*filament);
  double light=exp(.62*m+.44*f+.26*e);
  double cold=ease(-.8,.74,-.52*a+.56*m+.64*e+.42*y);
  C base=variant?mix({15,19,51},{16,60,82},cold):mix({26,24,58},{15,53,91},cold);
  C color=base*(glow*light*.57);
  double haze=exp(-abs(edge+.046+.071*e)*9.);
  double lane=(.22+1.28*exp(-abs(edge-.034+.065*b+.046*e)*12.));
  double dust=exp(-lane*exp(.69*f-.69*m+.94*e)*.89);
  color=color*(.145+dust*.855);
  color+=mix({56,31,47},{79,60,53},cold)*(glow*light*.32*ease(.04,.56,-x+.26*y+.47*a)*haze);
  color+=C{21,46,72}*(exp(-abs(edge+.036*f-.044*e)*23.)*(.6+f*.64)*dust*glow);
  color+=C{11,13,27}*(.15+.27*exp(.62*b+.58*a));
  double wisp=exp(-abs(edge-.078-.033*m+.017*f+.022*e)*19.);
  color+=mix({95,63,60},{47,111,148},cold)*dust*max(0.,wisp*(.22-.27*f+.12*m))*ease(.10,.48,corner);
  color=color*(.61+1.36*ease(.018,.46,corner));
  color=C{1,2.2,5.5}+color*(.78+.22*ease(0,.18,v))*(1./(1.+color.maxv()/248.));
  return color+white*(grit(u,v)*(1.8+min(10.,color.maxv()*.098)));
 });
 stars(sky,36600,.92,87,variant==0);
 sky.save(variant?"tests/lumen/art/polar.webp":out+"drift.webp",96);
}
void pack(){
 vector<string> names={"mercury","venus_atmosphere","earth_daymap","mars","jupiter","saturn","uranus","neptune","moon","sun"};
 int widths[]={384,512,1024,512,1024,1024,512,512,384,768};
 for(int i=0;i<(int)names.size();i++){
  Picture im(src+"2k_"+names[i]+".jpg");
  if(i==2){
   Picture cloud(src+"2k_earth_clouds.jpg");
   for(size_t j=0;j<im.p.size();j++)im.p[j]=round(255.-(255.-im.p[j])*(1.-cloud.p[j]*.79/255.));
  }
  int w=widths[i];Picture small(w,w/2);
  auto sinc=[](double x){if(abs(x)<1.e-8)return 1.;x*=pi;return sin(x)/x;};
  double s=double(im.w)/w;
  small.pixels([&](double u,double v){
   C color{};double sum=0,x=u*im.w-.5,y=v*im.h-.5;
   for(int j=ceil(y-2*s);j<=y+2*s;j++){
    double dy=(j-y)/s,yw=sinc(dy)*sinc(.5*dy);
    for(int k=ceil(x-2*s);k<=x+2*s;k++){
     double dx=(k-x)/s,t=yw*sinc(dx)*sinc(.5*dx);sum+=t;
     color+=im.get((k+im.w)%im.w,clamp(j,0,im.h-1))*t;
    }
   }
   return color*(1./sum);
  });
  small.save(out+"s"+to_string(i)+".webp",96);
 }

}
int main(int argc,char** argv){
 try{for(int i=1;i<argc;i++){string type=argv[i];if(type=="sky")nebula(0);if(type=="polar")nebula(1);if(type=="tiles")pack();}}
 catch(exception& e){fprintf(stderr,"Failure: %s\n",e.what());return 1;}return 0;
}
