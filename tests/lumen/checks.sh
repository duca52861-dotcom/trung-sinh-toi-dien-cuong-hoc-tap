#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
dir="tests/lumen/checks/$1"
mkdir -p "$dir"
run(){
  local t="$1";shift
  "$@" > "$dir/$t.log" 2>&1 || { printf '\nFAIL %s\n' "$t"; tail -16 "$dir/$t.log" |cut -c1-200;return 1; }
  echo "$t OK $(tail -1 "$dir/$t.log" |cut -c1-155)"
}
run interaction python3 -Bu tests/lumen/interaction.py
run advanced python3 -Bu tests/lumen/advanced.py
run daily python3 -Bu tests/daily/accept.py "${SITE:-web}"
run pause python3 -Bu tests/daily/power.py
run rest python3 -Bu tests/lumen/rest.py "$1"
run scene python3 -Bu tests/daily/scene.py "$dir/scene"
run repeat node --test tests/daily/repeat.test.js
run core bash tests/daily/core.sh
run inspect python3 -Bu tests/daily/inspect-local.py
