#!/bin/bash
# Create the GitHub repo, push, and turn on Pages. Token is read from .ghtoken
# and never printed.
set -u
cd /workspace/midmar-coach-academy || exit 1
TOKEN=$(cat .ghtoken)
OWNER=dar-el-ishara
REPO=midmar-coach-academy
API="https://api.github.com"

echo "== 1. create repo"
code=$(curl -s -o /tmp/repo.json -w '%{http_code}' -X POST "$API/user/repos" \
  -H "Authorization: token $TOKEN" -H "Accept: application/vnd.github+json" \
  -d "{\"name\":\"$REPO\",\"description\":\"MIDMAR COACH ACADEMY — منهج إعداد مدرب كرة قدم من الصفر (تطبيق مستقل، PWA يشتغل أوفلاين)\",\"homepage\":\"https://$OWNER.github.io/$REPO/\",\"private\":false,\"has_issues\":true,\"has_wiki\":false}")
echo "http=$code"
python3 -c "import json;d=json.load(open('/tmp/repo.json'));print('full_name:',d.get('full_name'));print('html_url:',d.get('html_url'));print('message:',d.get('message',''))"

echo "== 2. commit"
git init -q -b main 2>/dev/null || true
git config user.name "Instinct"
git config user.email "instinct@dar-el-ishara.local"
git add -A
git -c user.name="Instinct" -c user.email="instinct@dar-el-ishara.local" commit -q -m "MIDMAR COACH ACADEMY v1.0.0

تطبيق PWA مستقل لمنهج إعداد مدرب كرة قدم من الصفر.
- ٢٥ درس مرحلة صفر + ٦ دروس كفاءات بنص كامل (٣١ درسًا)
- ٨٢ مهمة ميدانية · ٢١٧ سؤال · ٥٤ رسمة · ١٢٤ كفاءة · ٤٩ مؤشر قياس
- خريطة المنهج ٣٣٥ درسًا: ٦٨ غير معزولة ظاهرة كأماكن، ٢٦٧ معزولة وغير منشورة
- واجهة عربية RTL · حفظ تقدم محلي · نسخ احتياطي واستعادة · بحث · أوفلاين" || echo "(nothing new to commit)"
git log --oneline -1
echo "files: $(git ls-files | wc -l)"

echo "== 3. push"
git remote remove origin 2>/dev/null
git remote add origin "https://github.com/$OWNER/$REPO.git"
GIT_TERMINAL_PROMPT=0 git push -q "https://x-access-token:$TOKEN@github.com/$OWNER/$REPO.git" main:main 2>&1 | sed "s/$TOKEN/***/g"
echo "push exit=$?"
git ls-remote --heads "https://x-access-token:$TOKEN@github.com/$OWNER/$REPO.git" 2>/dev/null | sed "s/$TOKEN/***/g"

echo "== 4. pages"
curl -s -o /tmp/pages.json -w 'http=%{http_code}\n' -X POST "$API/repos/$OWNER/$REPO/pages" \
  -H "Authorization: token $TOKEN" -H "Accept: application/vnd.github+json" \
  -d '{"source":{"branch":"main","path":"/"}}'
python3 -c "import json;d=json.load(open('/tmp/pages.json'));print('url:',d.get('html_url') or d.get('url'));print('status:',d.get('status'));print('message:',d.get('message',''))"
