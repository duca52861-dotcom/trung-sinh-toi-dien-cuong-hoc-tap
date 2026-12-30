#!/bin/bash
# Assemble without another lossy encode. Render the three matching files first.
set -euo pipefail
cd "$1/movies"
maps=(mercury venus_atmosphere earth_daymap mars jupiter saturn uranus neptune)
districts=('Căn cứ Hừng Đông' 'Vân Đô' 'Cảng Lam Hải' 'Thung lũng Ares' 'Thành lũy Bão Đỏ' 'Kinh thành Vành Đai' 'Thành phố Lăng Kính' 'Cảng Vực Xanh')
index=${2:-2}
[[ $index =~ ^[0-7]$ ]] || { echo 'Expected a world number from 0 through 7.' >&2;exit 64; }
world=${maps[$index]}
for part in launch cruise "battle-$world";do test -s "$part.mp4";done
printf "file 'launch.mp4'\nfile 'cruise.mp4'\nfile 'battle-%s.mp4'\n" "$world" > "journey-$world.txt"
ffmpeg -v error -nostdin -f concat -safe 1 -i "journey-$world.txt" -c copy -movflags +faststart -metadata title="Orbit 4.4 · Giải cứu ${districts[$index]}" -metadata comment="Original fleet, creatures and cities by Orbit. Planet textures adapted from Solar System Scope https://www.solarsystemscope.com/textures/ under CC BY 4.0 https://creativecommons.org/licenses/by/4.0/" -y "journey-$world.mp4"
ffprobe -v error -show_entries stream=codec_name,width,height,avg_frame_rate,nb_frames:format=duration,size -of compact "journey-$world.mp4"
