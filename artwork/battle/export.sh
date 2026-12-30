#!/bin/bash
# Render the arrival plus the cinematic result. Starting from the shared
# flight program keeps planet choice and action timing identical to Orbit.
set -euo pipefail
export P="$(cd "$(dirname "$0")/../.." && pwd)"
out="$(cd "$1" && pwd)"
cd "$out/render"
test -e film.metal && test -e battle-earth_daymap.json
mkdir -p "$out"/{check,movies,cards}
swiftc -O "$P/artwork/battle/Report.swift" -o "$out/cards/report"
"$out/cards/report" "$out/cards"
worlds=(mercury venus_atmosphere earth_daymap mars jupiter saturn uranus neptune)
credit="Ships adapted from user-supplied artwork. Original city and creature designs, procedural combat and compositing by Orbit. Surface maps adapted from Solar System Scope https://www.solarsystemscope.com/textures/ CC BY 4.0 https://creativecommons.org/licenses/by/4.0/"
shift
for index in "$@"; do
 world=${worlds[$index]}
 ./orbit-render "$P/web" film.metal "battle-$world.json" 1920 1080 all "$world" |
 ffmpeg -nostdin -v error -xerror -f rawvideo -video_size 1920x1080 -pixel_format rgba -framerate 60 -i pipe:0 -loop 1 -framerate 60 -i "$out/cards/report-$index.png" \
   -filter_complex "[1:v]format=rgba,fade=t=in:st=18.94:d=0.62:alpha=1[report];[0:v][report]overlay=x=0:y='18*pow(1-clip((t-18.94)/.62,0,1),3)':format=rgb:shortest=1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[film]" \
   -map '[film]' -an -frames:v 1380 -c:v libx264 -threads 6 -preset fast -crf 15 -pix_fmt yuv420p -g 120 -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart -metadata title='Orbit · Trận chiến giải cứu' -metadata comment="$credit" -y "$out/movies/battle-$world.mp4"
 ffprobe -v error -show_entries stream=codec_name,width,height,avg_frame_rate,nb_frames:format=duration,size -of compact "$out/movies/battle-$world.mp4"
done
