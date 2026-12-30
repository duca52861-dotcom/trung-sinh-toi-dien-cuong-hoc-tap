#!/bin/bash
set -eu
for case in tests/store/check.py tests/blank/empty.py tests/lite/check.py tests/flow.py;do
 d=$(basename "$(dirname "$case")");f=tests/daily/core-$d.log
 python3 -Bu "$case" >"$f" 2>&1 || { tail -15 "$f";exit 1; }
 echo "$d" "$(grep -Ec '^PASS|^✓' "$f")";tail -1 "$f"
done
