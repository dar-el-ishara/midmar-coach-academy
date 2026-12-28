#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generate the identifier lists main asked for:
   docs/competencies-118-no-lesson.csv  — the 118 competencies with no lesson text
   docs/competencies-6-with-lesson.csv  — the 6 that have one, with the lesson id
   Numbers come from data/competencies.json (built from the source CSV), not typed."""
import csv, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, "docs")
os.makedirs(DOCS, exist_ok=True)
comps = json.load(open(os.path.join(ROOT, "data", "competencies.json"), encoding="utf-8"))["competencies"]
lessons = json.load(open(os.path.join(ROOT, "data", "lessons.json"), encoding="utf-8"))["lessons"]

without = [c for c in comps if not c["hasLessonText"]]
with_lesson = [c for c in comps if c["hasLessonText"]]

with open(os.path.join(DOCS, "competencies-118-no-lesson.csv"), "w", encoding="utf-8-sig", newline="") as f:
    w = csv.writer(f)
    w.writerow(["رقم الكفاءة", "الكفاءة", "المجال", "المستوى", "المهمة الميدانية", "عندها قياس"])
    for c in without:
        w.writerow([c["n"], c["text"], c["domain"], c["level"],
                    " · ".join(c["taskIds"]) or "—", "نعم" if c["hasMeasurement"] else "لا"])

with open(os.path.join(DOCS, "competencies-6-with-lesson.csv"), "w", encoding="utf-8-sig", newline="") as f:
    w = csv.writer(f)
    w.writerow(["رقم الكفاءة", "الكفاءة", "معرّف الدرس", "عنوان الدرس", "الملف المصدر"])
    for c in with_lesson:
        for lid in c["writtenLessons"]:
            L = lessons.get(lid, {})
            w.writerow([c["n"], c["text"], lid, L.get("title", ""), L.get("source", "")])

print("without lesson:", len(without), "with lesson:", len(with_lesson),
      "rows in with-lesson file:", sum(len(c["writtenLessons"]) for c in with_lesson))
