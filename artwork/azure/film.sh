#!/bin/bash
set -eu -o pipefail
cd "$(dirname "$0")"
: "${P:?Orbit source folder required}"
mkdir -p ../movies
node bake.cjs
destination=${ORBIT_WORLD:-earth_daymap}
case "$destination" in
 mercury|venus_atmosphere|earth_daymap|mars|jupiter|saturn|uranus|neptune) ;;
 *) echo 'Unknown destination' >&2; exit 64;;
esac
credit="Original fleet refit based on supplied spacecraft. Film and original creature designs by Orbit. Planetary imagery adapted from Solar System Scope https://www.solarsystemscope.com/textures/ (CC BY 4.0) https://creativecommons.org/licenses/by/4.0/"
cp "approach-$destination.json" return.json
# Unencoded validation is independent of the H.264 quantizer and includes the end pose.
for s in launch cruise return; do
 case "$s" in
 launch) t='Rời tàu mẹ';;
 cruise) t='Bước nhảy không gian';;
 return) t='Trận chiến tại thành phố';;
 esac
 n=$(node -e "process.stdout.write(String(require('./$s.json').length-1))")
 ./orbit-render "$P/web" film.metal "$s.json" 1920 1080 "0,$n" "$destination" > "../review/$s-bound.rgba"
 ./orbit-render "$P/web" film.metal "$s.json" 1920 1080 all "$destination" | ffmpeg -nostdin -hide_banner -loglevel error -f rawvideo -video_size 1920x1080 -pixel_format rgba -framerate 60 -i pipe:0 -an -vf 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p' -c:v libx264 -threads 6 -preset fast -crf 15 -g 120 -pix_fmt yuv420p -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -metadata title="Orbit · $t" -metadata comment="$credit" -movflags +faststart -y "../movies/$s.mp4"
 ffprobe -v error -show_entries stream=codec_name,width,height,avg_frame_rate,nb_frames:format=duration,size -of compact "../movies/$s.mp4"
 echo "$s complete"
done
node - <<'JS'
const fs=require('fs'),size=1920*1080*4,read=(s)=>fs.readFileSync('../review/'+s+'-bound.rgba');
let A=read('launch'),B=read('cruise'),C=read('return');
for(let f of [A,B,C])if(f.length!==size*2)throw Error('endpoint byte count');
for(let [l,m,n] of [['launch to cruise',A.subarray(size),B.subarray(0,size)],['loop',B.subarray(size),B.subarray(0,size)],['cruise to return',B.subarray(size),C.subarray(0,size)]]){
 if(!m.equals(n)){let max=0,sum=0;for(let j=0;j<m.length;j++){let d=Math.abs(m[j]-n[j]);max=Math.max(max,d);sum+=d}console.log(l,'max',max,'mean',sum/size);if(max>4||sum/size>.01)throw Error(l)}
 else console.log(l,'pixel-identical unencoded endpoints');
}
JS
printf "file 'launch.mp4'\nfile 'cruise.mp4'\nfile 'return.mp4'\n" > ../movies/film.txt
ffmpeg -loglevel error -nostdin -f concat -safe 0 -i ../movies/film.txt -c copy -movflags +faststart -metadata title="Orbit 4.4 · Chiến dịch cứu viện" -metadata comment="$credit" -y ../movies/film.mp4
python3 ./check_loop.py ../movies/cruise.mp4 --frames "$(node -e "console.log(require('./cruise.json').length-1)")" --roi 'helmet:0.51,0.23,0.21,0.21' --roi 'engines:0.66,0.18,0.34,0.29' --sheet ../review/seam-01.jpg
