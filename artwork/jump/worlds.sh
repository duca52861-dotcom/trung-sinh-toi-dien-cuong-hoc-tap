#!/bin/bash
# Run after artwork/azure/render.sh NEW_DIRECTORY proof or movies.
set -euo pipefail
export P="$(cd "$(dirname "$0")/../.." && pwd)"
out="$(cd "$1" && pwd)"
cd "$out/render"
test -e film.metal && test -f approach-earth_daymap.json
mkdir -p "$out/worlds"
scratch="$out/worlds"
swiftc -O "$P/artwork/jump/WorldLabels.swift" -o "$scratch/labels"
"$scratch/labels" "$scratch"
maps=(mercury venus_atmosphere earth_daymap mars jupiter saturn uranus neptune)
ids=$(node -e 'console.log(Array.from({length:600},(_,i)=>i+588).join(","))')
for i in "${!maps[@]}";do
 map=${maps[$i]}
 ./orbit-render "$P/web" film.metal "approach-$map.json" 960 540 "$ids" "$map" |
 ffmpeg -loglevel error -nostdin -f rawvideo -video_size 960x540 -pixel_format rgba -framerate 60 -i pipe:0 -an -c:v libx264rgb -threads 4 -preset ultrafast -crf 0 -y "$scratch/$i.mkv"
 echo "$map"
done
cd "$scratch"
for n in 0 1; do
 ffmpeg -nostdin -v error -i "$((n*4)).mkv" -i "$((n*4+1)).mkv" -i "$((n*4+2)).mkv" -i "$((n*4+3)).mkv" -i "labels-$n.png" -filter_complex '[0:v][1:v][2:v][3:v]xstack=inputs=4:layout=0_0|960_0|0_540|960_540:shortest=1,format=rgb24[grid];[grid][4:v]overlay=format=rgb:eof_action=repeat,fade=t=in:s=0:n=8,fade=t=out:s=586:n=14,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[movie]' -map '[movie]' -an -c:v libx264 -threads 5 -crf 16 -preset fast -color_trc bt709 -colorspace bt709 -color_primaries bt709 -y "group-$n.mp4"
done
printf "file 'group-0.mp4'\nfile 'group-1.mp4'\n" >join.txt
ffmpeg -nostdin -v error -f concat -safe 1 -i join.txt -c copy -movflags +faststart -metadata title="Orbit 4.4 · Tám thành phố" -metadata comment="Planet textures adapted from Solar System Scope, https://www.solarsystemscope.com/textures/ under CC BY 4.0 https://creativecommons.org/licenses/by/4.0/. Flight and compositing by Orbit using the provided spacecraft." -y "$out/movies/cities.mp4"
ffprobe -v error -show_entries stream=width,height,avg_frame_rate,nb_frames:format=duration,size -of compact "$out/movies/cities.mp4"
