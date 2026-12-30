#!/bin/bash
# Match the motion-reduced and context-loss paths to the same eight planets.
set -euo pipefail
cd "$(dirname "$0")"
: "${P:?Orbit source folder is required}"
mkdir -p ../review
poster(){
 local tag=$1 idx=$2 map=$3 w=1440 h=1280
 if [[ "$tag" == arrival-* ]]; then w=1680;h=1092;fi
 ./orbit-render "$P/web" film.metal posters.json "$w" "$h" "$idx" "$map" | ffmpeg -loglevel error -nostdin -f rawvideo -video_size "${w}x${h}" -pixel_format rgba -i pipe:0 -frames:v 1 -y "../review/$tag.png"
 cwebp -quiet -q 90 -m 4 "../review/$tag.png" -o "$P/web/assets/flight/$tag.webp"
}
poster quiet 0 earth_daymap
poster warm 1 earth_daymap
i=0
for surface in mercury venus_atmosphere earth_daymap mars jupiter saturn uranus neptune; do
 poster "arrival-$i" "$((i+2))" "$surface"
 i=$((i+1))
done
