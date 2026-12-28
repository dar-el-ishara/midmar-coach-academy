#!/bin/bash
# Screenshot the main routes at phone size, for visual inspection.
set -u
APP="/workspace/midmar-coach-academy"
PORT=8124
OUT="/downloads/mca-shots"
rm -rf "$OUT"; mkdir -p "$OUT"

cd "$APP" || exit 1
python3 -m http.server "$PORT" >/tmp/serve-shots.log 2>&1 &
SRV=$!
sleep 1.2

CH="google-chrome --headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage --hide-scrollbars --force-device-scale-factor=2 --window-size=390,844 --virtual-time-budget=9000 --user-data-dir=/tmp/cprof-shots"

shot () { # name route [height]
  local h="${3:-844}"
  $CH --window-size=390,"$h" --screenshot="$OUT/$1.png" "http://127.0.0.1:$PORT/index.html#/$2" >/dev/null 2>&1
  echo "$1 $(wc -c < "$OUT/$1.png")"
}

shot 01-home ""
shot 02-entry "entry" 1200
shot 03-lesson "lesson/P0-01" 1400
shot 04-lesson-e8 "lesson/P0-01?s=E8" 3000
shot 05-curriculum "curriculum" 1000
shot 06-tasks "tasks" 900
shot 07-competencies "competencies" 900
shot 08-competency "competency/11" 1100
shot 09-measure "measure" 1000
shot 10-quiz "quiz/P0-01" 1200
shot 11-progress "progress" 800
shot 12-plan "plan/MCA-S1-D01-U01-L01" 800

kill $SRV 2>/dev/null
wait $SRV 2>/dev/null
