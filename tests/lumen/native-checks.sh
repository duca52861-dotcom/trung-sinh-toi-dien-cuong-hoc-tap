#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
logs="$PWD/tests/lumen/checks/$1"
mkdir -p "$logs"
xcrun swiftc -parse-as-library -swift-version 5 -target arm64-apple-macosx14.0 -module-cache-path "$PWD/mac/work/cache" mac/Daily.swift tests/daily/mac-check.swift -o "$logs/daily-native" >"$logs/compile.log" 2>&1 || { tail -12 "$logs/compile.log";exit 1; }
"$logs/daily-native" >"$logs/daily-native.log" 2>&1 || { tail -12 "$logs/daily-native.log";exit 1; }
tail -3 "$logs/daily-native.log"
bash mac/check.sh >"$logs/host.log" 2>&1 || { tail -12 "$logs/host.log" |cut -c1-180;exit 1; }
tail -3 "$logs/host.log"|cut -c1-154
