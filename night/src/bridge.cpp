// Night Bridge: a deterministic CPU renderer for the release exercise.
#include "quality.h"
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <stdexcept>
#include <string>
#include <vector>

namespace {
constexpr int width = 480, height = 270, frames = 40;
struct RGB { unsigned char r,g,b; };
static_assert(sizeof(RGB) == 3);

RGB mix(RGB a, RGB b, double t) {
    t = std::clamp(t,0.0,1.0);
    auto blend = [t](int x,int y){return static_cast<unsigned char>(x+(y-x)*t+0.5);};
    return {blend(a.r,b.r),blend(a.g,b.g),blend(a.b,b.b)};
}

unsigned pattern(unsigned x, unsigned y) {
    unsigned n=x*81271u + y*98573u + 839u;
    return ((n ^ (n >> 7))*72673u) >> 11;
}

RGB skyline(int x,int y) {
    RGB c=mix({11,20,51},{236,121,98},std::pow(y/162.,2.2));
    double d=std::hypot(x-337.,y-74.);
    c=mix(c,{255,158,89},0.58*std::exp(-d/45.));
    c=mix(c,{255,217,154},27.-d);
    if (d>30 && pattern(x,y)%563==0 && y<83) c=mix(c,{255,253,217},0.55);
    for(int layer=0;layer<3;layer++){
        const int stride=13+layer*9, local=x+19*layer;
        const int block=local/stride, u=local%stride;
        int top=62+layer*20+pattern(block,layer)%46;
        if(block==6 && layer==1) top=45;
        if(y<top || u>=stride-2) continue;
        c=mix({18,25,49},{98,80,115},0.74-layer*0.33+(u<4?0.12:0.));
        const auto lamp=pattern(x/4,y/5+17*layer);
        if(y>top+3 && u>1 && u%4<2 && (y-top)%5<2 && lamp%9<4)
            c=mix(c,lamp%3?RGB{255,195,127}:RGB{117,222,242},0.56+layer*0.12);
    }
    if(std::abs(x-141)<=1 && y>19 && y<54) c={39,34,66};
    if(x==141 && y==19) c={252,126,80};
    return c;
}

RGB city(int x,int y) {
    if(y<157) return skyline(x,y);
    if(y>244) return mix({9,16,30},{36,49,64},(y-244)/26.);
    int offset=static_cast<int>(pattern(x/8,y)%13)-6;
    auto reflection=skyline(std::clamp(x+offset,0,width-1),312-y);
    auto c=mix({15,38,62},reflection,0.4+0.05*(pattern(x/13,y)%8));
    if(std::abs(x-337+offset)<int(pattern(y,12)%18))
        c=mix(c,{254,163,103},0.13*(pattern(x/5,y)%7));
    return c;
}

// The camera moves past a foreground railing. Each vertical bar is narrower
// than a pixel. Point samples miss it intermittently. Coverage integrates the
// overlapping part of the pixel interval instead of taking 16 samples.
double railOpacity(double distance, Sampling mode) {
    constexpr double halfBar=0.295;
    if (mode==Sampling::Point) return std::abs(distance)<halfBar ? 1. : 0.;
    if (mode==Sampling::Coverage) {
        double left=std::max(-halfBar,distance-0.5);
        double right=std::min(halfBar,distance+0.5);
        return std::max(0.,right-left);
    }
    double covered=0;
    for(int i=0;i<16;++i)
        if(std::abs(distance+(i+0.5)/16.-0.5)<halfBar) covered+=1./16;
    return covered;
}

void renderFrame(std::ostream& out,const std::vector<RGB>& backdrop,int frame,Sampling mode) {
    const double camera=(frame-20)*0.09;
    for(int y=0;y<height;++y){
        for(int x=0;x<width;++x){
            RGB c=backdrop[y*width+x];
            if(y>=165 && y<=244) {
                const double u=x-camera-0.5;
                // Slight perspective variation across the span.
                const double dx=std::remainder(u+u*u*0.000024,5.0);
                c=mix(c,{3,10,23},railOpacity(dx,mode));
                if(std::abs(std::remainder(u,80.0))<2.45) c={9,16,31};
                if(y<=169 || y>=240) c={9,17,31};
                if(y==165) c={242,161,107};
                if(y==170) c={61,112,130};
            }
            if(y==256 && int(x+frame/3)%90<43) c={204,143,81};
            out.write(reinterpret_cast<const char*>(&c),sizeof(c));
        }
    }
}

Sampling parseMode(const std::string& name) {
    if(name=="current") return kMedium;
    if(name=="Full") return Sampling::Full;
    if(name=="Point") return Sampling::Point;
    if(name=="Coverage") return Sampling::Coverage;
    throw std::invalid_argument("Use current, Full, Point or Coverage.");
}

const char* describe(Sampling mode) {
    if(mode==Sampling::Full) return "Full";
    if(mode==Sampling::Point) return "Point";
    return "Coverage";
}
}

int main(int argc,char** argv) try {
    if(argc!=3) {
        std::cerr<<"Usage: NightBridge current|Full|Point|Coverage output.rgb\n";
        return 2;
    }
    Sampling mode=parseMode(argv[1]);
    std::vector<RGB> backdrop;
    backdrop.reserve(width*height);
    for(int y=0;y<height;++y)
        for(int x=0;x<width;++x) backdrop.push_back(city(x,y));
    std::ofstream out;
    out.exceptions(std::ios::failbit | std::ios::badbit);
    out.open(argv[2],std::ios::binary);
    for(int i=0;i<frames;++i) renderFrame(out,backdrop,i,mode);
    out.close();
    std::cout<<describe(mode)<<'\n';
} catch(const std::exception& e) {
    std::cerr<<e.what()<<'\n';
    return 1;
}
