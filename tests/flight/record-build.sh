#!/bin/bash
# Produce an isolated capture harness. Read the shipping bytes from the source
# application and change only the native QA instrumentation surrounding WebKit.
set -euo pipefail
cd "$(dirname "$0")/../.."
src="$1"
out="$2"
test -d "$src/Contents/Resources/web" && test ! -e "$out"
mkdir -p "$out" "$PWD/tests/flight/meta"
tmp=$(mktemp -d "$PWD/tests/flight/meta/recorder.XXXXXX")
python3 - "$tmp" <<'PY'
from pathlib import Path
import sys
s=Path('mac/Workspace.swift').read_text()
def edit(a,b):
 global s
 assert s.count(a)==1,a
 s=s.replace(a,b)
edit('private var qaStopped=false', 'private var qaStopped=false\n    private var reel:OrbitFilm?')
edit('        let scriptURL=cfg.dir.appendingPathComponent("qa.js")','        if cfg.visibleQA { reel=OrbitFilm(web,cfg.dir) }\n        let scriptURL=cfg.dir.appendingPathComponent("qa.js")')
edit('        guard !qaStopped else{return}\n        qaStopped=true','''        guard !qaStopped else{return}
        if let movie=reel{
            reel=nil
            movie.end{ [weak self,movie] in _=movie;self?.recordQA(report) }
            return
        }
        qaStopped=true''')
Path(sys.argv[1],'Workspace.swift').write_text(s)
PY
ditto "$src" "$out/Orbit.app"
xcrun swiftc -swift-version 5 -target arm64-apple-macosx14.0 -module-cache-path "$PWD/mac/work/cache" -O -framework AppKit -framework WebKit -framework Network -framework UserNotifications -framework AVFoundation -framework AVKit tests/flight/Capture.swift mac/Daily.swift mac/StaticSite.swift "$tmp/Workspace.swift" mac/main.swift -o "$out/Orbit.app/Contents/MacOS/Orbit"
codesign --force --sign - --timestamp=none "$out/Orbit.app"
codesign --verify --strict --deep "$out/Orbit.app"
diff -qr "$src/Contents/Resources/web" "$out/Orbit.app/Contents/Resources/web"
