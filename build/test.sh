#!/bin/bash
# Render every route in headless Chrome and report what came out.
set -u
APP="/workspace/midmar-coach-academy"
PORT=8123
OUT="/tmp/dom"
rm -rf "$OUT"; mkdir -p "$OUT"

cd "$APP" || exit 1
python3 -m http.server "$PORT" >/tmp/serve.log 2>&1 &
SRV=$!
sleep 1.2

CH="google-chrome --headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage --hide-scrollbars --virtual-time-budget=8000 --user-data-dir=/tmp/cprof-$PORT"

ROUTES=(
  ""
  "curriculum"
  "entry"
  "stage/0"
  "unit/S0-U01"
  "lesson/P0-01"
  "lesson/MCL-11"
  "tasks"
  "task/F01"
  "task/F64"
  "competencies"
  "competency/11"
  "measure"
  "progress"
  "search"
  "quiz"
  "quiz/P0-01"
  "plan/MCA-S1-D01-U01-L01"
  "about"
)

for r in "${ROUTES[@]}"; do
  n=$(echo "${r:-home}" | tr '/' '_')
  $CH --dump-dom "http://127.0.0.1:$PORT/index.html#/$r" > "$OUT/$n.html" 2>"$OUT/$n.err"
  size=$(wc -c < "$OUT/$n.html")
  items=$(grep -o 'class="item' "$OUT/$n.html" | wc -l)
  err=$(grep -c 'حصل خطأ في الصفحة' "$OUT/$n.html")
  loading=$(grep -c 'id="app-loading" class="loading"' "$OUT/$n.html")
  echo "$n | bytes=$size | items=$items | error_page=$err | still_loading=$loading"
done

echo "--- errors in console (if any)"
grep -h -iE 'error|uncaught' "$OUT"/*.err | grep -v 'Fontconfig' | head -10

kill $SRV 2>/dev/null
wait $SRV 2>/dev/null
