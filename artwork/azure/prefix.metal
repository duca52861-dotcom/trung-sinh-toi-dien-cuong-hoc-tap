#include <metal_stdlib>
using namespace metal;
typedef texture2d<float,access::sample> Photo;
constexpr sampler edge(coord::normalized,address::clamp_to_edge,filter::linear);
constexpr sampler loopSampler(coord::normalized,address::repeat,filter::linear);
#define HULL(p) ship.sample(edge,p)
#define CARRIER(p) carrier.sample(edge,p)
#define SKY(p) sky.sample(edge,p).rgb
#define STREAM(p) stream.sample(loopSampler,p).rgb
#define WORLD(p) globe.sample(edge,p).rgb
#define CITIES(p) cities.sample(edge,p).rgb
#define REAR(p) rear.sample(edge,p)
#define ALTITUDE(p) altitude.sample(edge,p).rgb
#define SKYLINE(p) skyline.sample(edge,p).rgb
#define ERUPTION(p) eruption.sample(edge,p)
#define PLATE Photo
#define TAP(t,p) t.sample(edge,p)
