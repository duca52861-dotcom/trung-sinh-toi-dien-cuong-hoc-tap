#!/bin/bash
# Reconstruct the plate, compare it with Orbit, then render in a new directory.
set -euo pipefail
umask 077
if [[ $# -lt 1 || $# -gt 2 || -e "$1" ]]; then echo 'Use render.sh NEW_DIRECTORY [proof|movies]' >&2; exit 64; fi
out=$1
mode=${2:-movies}
case "$mode" in proof|movies) ;; *) echo 'Unknown render mode' >&2; exit 64 ;; esac
export P="$(cd "$(dirname "$0")/../.." && pwd)"
mkdir -p "$out"/{review,render,movies}
cp "$P"/artwork/azure/{Canopy.swift,Project.swift,bake.cjs,film.sh,posters.sh,kernel.metal,math.glsl,prefix.glsl,prefix.metal,scene.glsl,effects.glsl,orbital.glsl,atmosphere.glsl,source.png,pilot.png,check_loop.py,mask.json} "$out/render/"
cp "$P/web/flight-camera.js" "$out/render/timeline.js"
cd "$out/render"
swiftc -O Canopy.swift -o canopy
./canopy mask.json source.png craft-pilot.png pilot.png 1
swiftc -O Project.swift -o orbit-render
node bake.cjs
cmp flight-glsl.js "$P/web/flight-glsl.js"
# Only decoded pixels matter across different ImageIO encoders.
for entry in "$P/web/assets/flight/azure.png" craft-pilot.png;do
  ffmpeg -nostdin -v error -i "$entry" -f rawvideo -pix_fmt rgba - | shasum -a 256
done > ../review/decoded.sha256
test "$(sort -u ../review/decoded.sha256 |wc -l |tr -d ' ')" = 1
if [[ $mode == movies ]]; then bash film.sh; else
  ./orbit-render "$P/web" film.metal cruise.json 960 540 0,360,720 earth_daymap |
  ffmpeg -v error -f rawvideo -video_size 960x540 -pixel_format rgba -framerate 60 -i pipe:0 -fps_mode passthrough ../review/film-%d.png
  cmp ../review/film-1.png ../review/film-3.png
  echo 'Shader, pilot plate and phase endpoints verified.'
fi
