#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
host="$PWD"
# All runtime assets are included in a clean checkout.
if [ "$#" -eq 0 ]; then
  display=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleDisplayName' "$host/Info.plist")
  set -- "$host/../web" "$host/../build/$display.app"
elif [ "$#" -ne 2 ]; then
  echo 'usage: bash mac/build.sh [WEB_DIRECTORY TARGET.app]' >&2;exit 64
fi
# Resolve relative paths against the caller, not this script's location.
case "$1" in /*) src="$1";; *) src="$OLDPWD/$1";; esac
case "$2" in /*) target="$2";; *) target="$OLDPWD/$2";; esac
case "$target" in *.app) ;; *) echo 'Output must end in .app' >&2;exit 64;; esac
test -f "$src/index.html" && test -f "$src/assets/orbit.png" || { echo 'Web root or icon missing.' >&2;exit 1; }
if [ -e "$target" ] || [ -L "$target" ];then echo 'Target already exists. Choose a fresh staging destination.' >&2;exit 1;fi
mkdir -p "$host/work/cache" "$(dirname "$target")"
temp=$(mktemp -d "$host/work/pack.XXXXXXXX")
trap 'rm -rf "$temp"' EXIT
root="$temp/Orbit.app/Contents"
mkdir -p "$root/MacOS" "$root/Resources/web"
cp Info.plist "$root/Info.plist"
plutil -lint "$root/Info.plist"
# Package only front-end assets. Never include a migration seed, logs, archives or user data.
python3 - "$src" "$root/Resources/web" <<'PY'
from pathlib import Path
import sys,shutil
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
s,d=[Path(p).resolve() for p in sys.argv[1:]]
for p in s.rglob('*'):
 if p.is_symlink():raise SystemExit('Unexpected symlink in web directory')
 if not p.is_file():continue
 rel=p.relative_to(s)
 if len(rel.parts)>1 and rel.parts[0] not in {'assets','fonts','icons','css','js','vendor'}:continue
 if any(c.startswith('.') for c in rel.parts) or p.name.startswith('Import.'):continue
 if p.suffix.lower() not in ('.ktx','.glb','.html','.js','.mjs','.css','.webmanifest','.svg','.ico','.png','.webp','.jpg','.jpeg','.avif','.woff2','.woff','.ttf','.otf','.mp3','.wav','.m4a','.mp4','.webm','.gif','.wasm') and p.name not in ('version.json','OFL.txt','LICENSE','LICENSE.txt') and not p.name.endswith('-LICENSE.txt'):continue
 q=d/rel;q.parent.mkdir(exist_ok=True,parents=True);shutil.copyfile(p,q)
class Links(HTMLParser):
 def handle_starttag(self,tag,attrs):
  if tag not in ('script','link','img'):return
  url=dict(attrs).get('href' if tag=='link' else 'src')
  if not url or url.startswith('data:'):return
  ref=urlsplit(url)
  if ref.scheme or ref.netloc or ref.path.startswith('/') or '..' in Path(ref.path).parts:raise SystemExit('Asset must be relative and local: '+ref.path[:140])
  if not (d/unquote(ref.path)).is_file():raise SystemExit('Missing bundled asset: '+ref.path[:140])
Links().feed((d/'index.html').read_text())
PY
iconset="$temp/Orbit.iconset";mkdir -p "$iconset"
icon="$src/assets/orbit.png"
for side in 16 32 128 256 512; do
  sips -z "$side" "$side" "$icon" --out "$iconset/icon_${side}x${side}.png" >/dev/null
  n=$((side*2))
  sips -z "$n" "$n" "$icon" --out "$iconset/icon_${side}x${side}@2x.png" >/dev/null
done
iconutil -c icns "$iconset" -o "$root/Resources/Orbit.icns"
xcrun swiftc -swift-version 5 -target arm64-apple-macosx14.0 -module-cache-path "$host/work/cache" -O -framework AppKit -framework WebKit -framework Network -framework UserNotifications Daily.swift StaticSite.swift Workspace.swift main.swift -o "$root/MacOS/Orbit"
codesign --force --sign - --timestamp=none "$temp/Orbit.app"
codesign --verify --strict --deep "$temp/Orbit.app"
mv "$temp/Orbit.app" "$target"
codesign --verify --strict --deep "$target"
printf 'Verified %s\n' "$target"
