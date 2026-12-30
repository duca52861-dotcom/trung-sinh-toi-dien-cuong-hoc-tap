#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
root=$(brew --prefix)
bin=$(mktemp -d)
trap 'rm -rf "$bin"' EXIT
mkdir -p web/assets/lumen tests/lumen/art
clang++ -std=c++17 -O3 -I"$root/include" -L"$root/lib" -lwebp -ljpeg artwork/sky.cpp -o "$bin/atelier"
"$bin/atelier" "$@"
