#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p web/assets/battle
for src in artwork/battle/*.png; do
 file=${src##*/}; name=${file%.png}
 dest="web/assets/battle/$name.webp"
 if [[ ! -s "$dest" || "$src" -nt "$dest" ]];then
  opt=(-q 94);case "$name" in
  ark|interceptor) opt=(-q 97);;
  rear) opt=(-q 96);;
  manta) opt=(-q 95 -resize 1120 0);;
  titan) opt=(-q 95 -resize 1060 0);;
  eruption) opt=(-q 93 -resize 840 0);;
  esac
  cwebp -mt -m 5 -quiet "${opt[@]}" "$src" -o "$dest"
 fi
done
