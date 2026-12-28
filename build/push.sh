#!/bin/bash
set -u
cd /workspace/midmar-coach-academy || exit 1
TOKEN=$(cat .ghtoken)
git add -A
git commit -q -m "v1.1.0 — إصلاحات اختبار القبول: مسار واضح بعد الدرس، نتيجة الاختبار، شريط نتيجة مش بيغطي الأسئلة، شرح الخيوط، ورسالة للوحدات المعزولة" || true
git push -q "https://x-access-token:$TOKEN@github.com/dar-el-ishara/midmar-coach-academy.git" main:main 2>&1 | sed "s/$TOKEN/***/g"
echo "push_exit=$?"
echo "head=$(git rev-parse HEAD)"
echo "--- secrets check"
git ls-files | grep -iE "ghtoken|secret" || echo "no secret files tracked"
echo "tracked files: $(git ls-files | wc -l)"
