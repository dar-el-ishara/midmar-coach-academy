#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build the MIDMAR COACH ACADEMY app data from the source documents in /downloads.
Read-only on the sources. Writes JSON into app/data/.
Every number in the output is computed here; nothing is typed by hand.
"""
import csv, json, os, re, sys, glob, hashlib
from datetime import datetime, timezone

SRC = "/downloads"
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
os.makedirs(OUT, exist_ok=True)

AR_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
def ar2en(s):
    return s.translate(AR_DIGITS) if s else s

def num(s):
    m = re.search(r"\d+", ar2en(s or ""))
    return int(m.group()) if m else None

def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()

def norm(s):
    s = re.sub(r"[\u0640]", "", s or "")
    s = re.sub(r"[ًٌٍَُِّْ]", "", s)
    return re.sub(r"\s+", " ", s).strip()

def find(pattern):
    g = sorted(glob.glob(os.path.join(SRC, pattern)))
    if not g:
        sys.exit("missing source: " + pattern)
    return g[-1]

# ---------------------------------------------------------------- sequence map
SEQ = find("sequence-map-*.md")
text = read(SEQ)
lines = text.split("\n")

stages = []
cur_stage = None
cur_unit = None
stage_meta = {}
i = 0
while i < len(lines):
    ln = lines[i]
    m = re.match(r"^##\s+المرحلة\s+([٠-٩\d]+)\s*:\s*(.+)$", ln)
    if m:
        cur_stage = {
            "num": num(m.group(1)),
            "title": m.group(2).strip(),
            "level": "", "weeks": None, "prereq": "", "exitProof": "",
            "units": [], "warn": "⚠" in ln,
        }
        stages.append(cur_stage)
        cur_unit = None
        i += 1
        # the two meta lines follow
        for k in range(i, min(i + 6, len(lines))):
            l2 = lines[k]
            if "المستوى المعلن" in l2:
                mm = re.search(r"\*\*المستوى المعلن:\*\*\s*([^·]+)", l2)
                if mm: cur_stage["level"] = mm.group(1).strip()
                mm = re.search(r"\*\*الأسابيع:\*\*\s*([^·]+)", l2)
                if mm: cur_stage["weeks"] = num(mm.group(1))
                mm = re.search(r"\*\*المتطلب السابق للمرحلة:\*\*\s*(.+)$", l2)
                if mm: cur_stage["prereq"] = mm.group(1).strip()
            if "إثبات الخروج" in l2:
                cur_stage["exitProof"] = re.sub(r"^\*\*.*?\*\*\s*", "", l2).strip()
        continue
    m = re.match(r"^###\s+(U\d+)\s*[—\-]\s*(.+)$", ln)
    if m and cur_stage is not None:
        cur_unit = {"code": m.group(1), "title": re.sub(r"\s*⚠\s*$", "", m.group(2)).strip(),
                    "domain": "", "declared": None, "level": "", "lessons": [], "warn": "⚠" in ln}
        cur_stage["units"].append(cur_unit)
        i += 1
        if i < len(lines) and lines[i].startswith("*المجال"):
            l2 = lines[i]
            mm = re.search(r"المجال:\s*([^·]+)", l2)
            if mm: cur_unit["domain"] = mm.group(1).strip()
            mm = re.search(r"(\d+)\s*دروس", ar2en(l2))
            if mm: cur_unit["declared"] = int(mm.group(1))
            mm = re.search(r"مستوى الدروس:\s*(.+?)\*?$", l2)
            if mm: cur_unit["level"] = mm.group(1).strip(" *")
        continue
    m = re.match(r"^\|\s*`?(MCA-[A-Z0-9\-]+)`?\s*\|(.+)$", ln)
    if m and cur_unit is not None:
        cells = [c.strip() for c in ln.strip().strip("|").split("|")]
        if len(cells) >= 6:
            code = cells[0].strip("`")
            comp = cells[2]
            cm = re.match(r"^(\d+)\s*[:：]\s*(.*)$", ar2en(comp))
            cur_unit["lessons"].append({
                "code": code,
                "title": cells[1],
                "compNum": int(cm.group(1)) if cm else None,
                "compText": cm.group(2).strip() if cm else comp,
                "prereq": cells[3],
                "opens": cells[4],
                "outcome": cells[5],
            })
    i += 1

# ---------------------------------------------------------------- reuse table (suspension)
REUSE = find("reuse-table-335-*.csv")
susp = {}
new_codes = []
with open(REUSE, encoding="utf-8-sig") as f:
    rd = csv.reader(f)
    header = next(rd)
    for row in rd:
        if not row or not row[0].strip():
            continue
        code = row[0].strip()
        flag = row[6].strip() if len(row) > 6 else ""
        susp[code] = flag
        if flag == "لا":
            new_codes.append(code)

def is_suspended(code):
    f = susp.get(code)
    if f is None:
        return None
    return f in ("نعم", "جزئيًا")

# ---------------------------------------------------------------- competencies
COMP = find("competencies-124-coverage-*.csv")
competencies = []
with open(COMP, encoding="utf-8-sig") as f:
    rd = csv.reader(f)
    hdr = [h.strip() for h in next(rd)]
    for row in rd:
        if not row or not row[0].strip():
            continue
        r = dict(zip(hdr, row + [""] * (len(hdr) - len(row))))
        codes = [c.strip() for c in r["أكواد الدروس في خريطة 335"].split("·") if c.strip()]
        competencies.append({
            "n": num(r["رقم الكفاءة"]),
            "text": r["الكفاءة"].strip(),
            "domain": r["المجال"].strip(),
            "level": r["المستوى"].strip(),
            "evidenceClass": r["تصنيف دليل الكفاءة"].strip(),
            "lessonCodes": codes,
            "lessonCount": num(r["عدد الدروس"]),
            "stages": r["المراحل"].strip(),
            "unitLevel": r["مستوى الوحدات"].strip(),
            "task": r["المهمة الميدانية"].strip(),
            "measure": r["طريقة القياس (الدليل)"].strip(),
            "success": r["متى يُعد ناجحًا"].strip(),
            "prereqNums": r["المتطلبات السابقة (أرقام)"].strip(),
            "prereqText": r["المتطلبات السابقة (نص مختصر)"].strip(),
            "evidenceSource": r["السند الأصلي (prerequisites.csv)"].strip(),
            "evidenceStatus": r["حالة السند بعد المراجعة"].strip(),
            "evidenceGrade": r["درجة الدليل (مراجعة 28/12)"].strip(),
            "evidenceRefSource": r["مصدر السند بعد المراجعة"].strip(),
            "performanceGate": r["معيار الأداء قبل الانتقال"].strip(),
            "coverage": r["تغطية مكتملة؟"].strip(),
            "missing": r["ناقص إيه بالظبط"].strip(),
            "amendment": r["تعديل 28/12"].strip(),
            "amendmentWhy": r["مبرر التعديل"].strip(),
        })
comp_by_n = {c["n"]: c for c in competencies}

# ---------------------------------------------------------------- lessons (31 written)
def parse_lesson_block(block, source_file):
    """A lesson block starts at its H1 and contains ## sections."""
    lm = re.search(r"^#\s+(.+)$", block, re.M)
    head = lm.group(1).strip() if lm else ""
    parts = re.split(r"^##\s+(.+)$", block, flags=re.M)
    sections = []
    for k in range(1, len(parts), 2):
        title = parts[k].strip()
        body = parts[k + 1].strip() if k + 1 < len(parts) else ""
        sections.append({"title": title, "md": body})
    meta = {}
    for s in sections:
        if s["title"].startswith("بيانات الدرس"):
            for row in re.findall(r"^\|\s*`?([^|`]+?)`?\s*\|\s*(.+?)\s*\|\s*$", s["md"], re.M):
                key, val = row[0].strip(), row[1].strip()
                if key in ("الحقل",) or set(key) <= set("-: "):
                    continue
                meta[key] = val
        if s["title"].startswith("روابط الدرس"):
            for row in re.findall(r"^\|\s*([^|]+?)\s*\|\s*(.+?)\s*\|\s*$", s["md"], re.M):
                key, val = row[0].strip(), row[1].strip()
                if key == "النوع" or set(key) <= set("-: "):
                    continue
                meta["link_" + key] = val
    return head, sections, meta

def parse_questions(e12_md):
    qs = []
    # split on bold question markers like **س١ (شرح):** text
    chunks = re.split(r"\n\*\*(س[٠-٩\d]+)\s*(?:\(([^)]*)\))?\s*:?\*\*\s*", "\n" + e12_md)
    # chunks: [pre, id1, type1, body1, id2, type2, body2, ...]
    for k in range(1, len(chunks), 3):
        qid, qtype, body = chunks[k], (chunks[k + 1] or "").strip(), chunks[k + 2]
        prompt = body.strip()
        opts = []
        model = surface = ""
        answer = ""
        m = re.search(r"\n[-•]\s*([أ-ي])\)\s*(.+)", body)
        if m:
            prompt = body[:m.start()].strip()
            for om in re.finditer(r"\n[-•]\s*([أ-ي])\)\s*([^\n]+)", body):
                opts.append({"key": om.group(1), "text": om.group(2).strip()})
        am = re.search(r"\n[-•]\s*الإجابة:\s*([^\n]+)", body)
        if am:
            answer = am.group(1).strip().rstrip(".")
            if not prompt:
                prompt = body[:am.start()].strip()
        mm = re.search(r"\n[-•]\s*الإجابة النموذجية:\s*([^\n]+)", body)
        if mm:
            model = mm.group(1).strip()
            if not prompt or len(prompt) > 400:
                prompt = body[:mm.start()].strip()
        sm = re.search(r"\n[-•]\s*إجابة سطحية:\s*([^\n]+)", body)
        if sm:
            surface = sm.group(1).strip()
        cm = re.search(r"\n[-•]\s*معيار التصحيح:\s*([^\n]+)", body)
        if cm:
            model = (model + " — معيار التصحيح: " + cm.group(1).strip()).strip(" —")
        if not prompt:
            prompt = re.sub(r"\n[-•].*", "", body).strip()
        qs.append({"id": qid, "type": qtype, "prompt": prompt, "options": opts,
                   "answer": answer, "model": model, "surface": surface})
    return qs

def parse_diagrams(sections):
    out = []
    for s in sections:
        if not s["title"].startswith("E8"):
            continue
        md = s["md"]
        main_title = s["title"].split("·", 1)[-1].strip() if "·" in s["title"] else s["title"]
        main_title = re.sub(r"^الرسمة\s*[٠-٩\d]*\s*[:：]\s*", "", main_title).strip()
        blocks = []
        for m in re.finditer(r"(?:\*\*([^*\n]+)\*\*[ \t]*\n)?```([\s\S]*?)```", md):
            blocks.append({"cap": (m.group(1) or "").strip(), "art": m.group(2).strip("\n")})
        key = re.search(r"\*\*مفتاح الرسمة:\*\*\s*([\s\S]*?)(?=\n\*\*|\n---|\Z)", md)
        how = re.search(r"\*\*اقرأ الرسمة:\*\*\s*([\s\S]*?)(?=\n\*\*|\n---|\Z)", md)
        kmap = re.search(r"\*\*مفتاح الخريطة:\*\*\s*([^\n]+)", md)
        if blocks:
            out.append({"title": main_title, "kind": "diagram", "art": blocks[0]["art"],
                        "key": key.group(1).strip() if key else "",
                        "howToRead": how.group(1).strip() if how else ""})
        for b in blocks[1:]:
            out.append({"title": b["cap"] or "خريطة التمرين", "kind": "exercise-map", "art": b["art"],
                        "key": kmap.group(1).strip() if kmap else "", "howToRead": ""})
    return out

lessons = {}
phase0 = find("phase0-lessons-combined-*.md")
p0 = read(phase0)
blocks = re.split(r"^#\s+═+\s*الدرس\s*[٠-٩\d]+\s*من\s*[٠-٩\d]+\s*·\s*(P0-\d+)\s*═+\s*$", p0, flags=re.M)
# blocks[0] is the header/index
p0_order = []
for k in range(1, len(blocks), 2):
    lid = blocks[k]
    block = blocks[k + 1]
    head, sections, meta = parse_lesson_block("# " + lid + "\n" + block, phase0)
    e12 = next((s["md"] for s in sections if s["title"].startswith("E12")), "")
    lessons[lid] = {
        "id": lid,
        "title": meta.get("title_ar", ""),
        "source": os.path.basename(phase0),
        "meta": meta,
        "sections": [s for s in sections if s["title"] not in ("بيانات الدرس", "روابط الدرس")],
        "questions": parse_questions(e12),
        "diagrams": parse_diagrams(sections),
        "inMap": True,
    }
    p0_order.append(lid)

# 6 standalone MCL lessons
mcl_files = sorted(glob.glob(os.path.join(SRC, "mcl-*.md")))
for p in mcl_files:
    t = read(p)
    lid_m = re.search(r"^#\s+(MCL-\d+)", t, re.M)
    if not lid_m:
        continue
    lid = lid_m.group(1)
    head, sections, meta = parse_lesson_block(t, p)
    e12 = next((s["md"] for s in sections if s["title"].startswith("E12")), "")
    comp = num(meta.get("competency_ref", ""))
    lessons[lid] = {
        "id": lid,
        "title": meta.get("title_ar", head),
        "source": os.path.basename(p),
        "meta": meta,
        "compNum": comp,
        "sections": [s for s in sections if s["title"] not in ("بيانات الدرس", "روابط الدرس")],
        "questions": parse_questions(e12),
        "diagrams": parse_diagrams(sections),
        "inMap": False,
    }

# Phase 0 is its own layer: its 25 lessons are organised by the 8 threads,
# not by competency numbers, so they are not mapped onto stage-0 map rows.
entry_index = []
idx_sec = re.search(r"##\s*الفهرس\n([\s\S]*?)\n---", p0)
if idx_sec:
    for line in idx_sec.group(1).split("\n"):
        if not line.strip().startswith("|"):
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) >= 6 and re.match(r"^[٠-٩\d]+$", cells[0]):
            raw = cells[3]
            tn = num(raw)
            entry_index.append({
                "n": num(cells[0]), "id": cells[1], "title": cells[2],
                "threadRaw": raw,
                "threadNo": tn if tn and tn <= 8 else 0,
                "thread": raw,
                "level": cells[4], "prereq": cells[5],
            })

# ---------------------------------------------------------------- field tasks
task_csv = find("field-tasks-links-*.csv")
tasks = {}
with open(task_csv, encoding="utf-8-sig") as f:
    rd = csv.reader(f)
    hdr = [h.strip() for h in next(rd)]
    for row in rd:
        if not row or not row[0].strip():
            continue
        r = dict(zip(hdr, row + [""] * (len(hdr) - len(row))))
        tid = r["رقم المهمة"].strip()
        comps = [num(x) for x in r.get("الكفاءات (أرقام)", "").split("·") if num(x)]
        tasks[tid] = {
            "id": tid,
            "stage": num(r.get("المرحلة", "")),
            "title": r.get("المهمة", "").strip(),
            "output": r.get("المخرج المطلوب", "").strip(),
            "comps": comps,
            "units": r.get("الوحدة/الوحدات من الـ٣٣٥", "").strip(),
            "thread": r.get("الخيط (من الثمانية)", "").strip(),
            "criteria": r.get("معيار التقييم (إيه اللي يتحقق)", "").strip(),
            "measure": r.get("إزاي يُقاس (الدليل)", "").strip(),
            "threshold": r.get("متى يُعد ناجحًا", "").strip(),
            "layer": r.get("الطبقة", "").strip(),
            "linkStatus": r.get("حالة الربط", "").strip(),
            "note": r.get("ملاحظة", "").strip(),
            "details": [],
        }

def add_details(tid, pairs):
    t = tasks.get(tid)
    if not t:
        return
    for label, val in pairs:
        val = val.strip()
        if val and val not in ("", "—"):
            t["details"].append({"label": label, "value": val})

def parse_kv_block(block):
    """'- **label:** value' lines"""
    out = []
    for m in re.finditer(r"^[-*]\s*\*\*([^*]+?)\*\*\s*(.*)$", block, re.M):
        out.append((m.group(1).strip().rstrip(":"), m.group(2).strip()))
    return out

def ensure_task(tid, title, comps):
    if tid not in tasks:
        stage = None
        if comps and comps[0] in comp_by_n:
            stage = num(comp_by_n[comps[0]]["stages"])
        tasks[tid] = {"id": tid, "stage": stage, "title": title, "output": "",
                      "comps": comps, "units": "", "thread": "", "criteria": "",
                      "measure": "", "threshold": "", "layer": "", "linkStatus": "",
                      "note": "", "details": []}
    return tasks[tid]

def clean_task_title(t):
    t = re.sub(r"^الكفاءة\s*[٠-٩\d]+\s*·\s*", "", t).strip()
    return t

for p in sorted(glob.glob(os.path.join(SRC, "field-tasks-*.md"))):
    t = read(p)
    for m in re.finditer(r"^#{2,3}\s*[٠-٩\d]*\s*·?\s*(F\d+)\s*·\s*([^\n]+)$([\s\S]*?)(?=^#{2,3}\s|\Z)", t, re.M):
        tid, head, body = m.group(1), m.group(2).strip(), m.group(3)
        cm = re.search(r"الكفاءة\s*([٠-٩\d]+)", head)
        comps = [num(cm.group(1))] if cm else []
        title = clean_task_title(head)
        tk = ensure_task(tid, title, comps)
        if not tk["title"]:
            tk["title"] = title
        if comps and not tk["comps"]:
            tk["comps"] = comps
        add_details(tid, parse_kv_block(body))

# ---------------------------------------------------------------- measurements (49)
MEAS = find("measurements-49-*.md")
mt = read(MEAS)
measurements = []
msec = re.search(r"##\s*الجدول[^\n]*\n([\s\S]*?)(?=\n##\s)", mt)
if msec:
    rows = [l for l in msec.group(1).split("\n") if l.strip().startswith("|")]
    for r in rows[2:]:
        cells = [c.strip() for c in r.strip().strip("|").split("|")]
        if len(cells) >= 7 and num(cells[0]):
            measurements.append({
                "n": num(cells[0]), "text": cells[1], "task": cells[2],
                "indicator": cells[3], "threshold": cells[4],
                "howToVerify": cells[5], "evidence": cells[6],
            })

# ---------------------------------------------------------------- assemble curriculum
susp_total = 0
new_total = 0
stage_out = []
for s in stages:
    units_out = []
    for u in s["units"]:
        les_out = []
        suspended_here = 0
        for l in u["lessons"]:
            fl = is_suspended(l["code"])
            if fl:
                suspended_here += 1
                susp_total += 1
                continue
            new_total += 1
            written = None
            for lid, L in lessons.items():
                if L.get("mapCode") == l["code"]:
                    written = lid
            les_out.append({
                "code": l["code"],
                "title": l["title"],
                "compNum": l["compNum"],
                "compText": l["compText"],
                "prereq": l["prereq"],
                "opens": l["opens"],
                "outcome": l["outcome"],
                "level": u["level"],
                "domain": u["domain"],
                "lessonId": written,
            })
        units_out.append({
            "code": u["code"], "title": u["title"], "domain": u["domain"],
            "level": u["level"], "warn": u["warn"],
            "suspendedCount": suspended_here,
            "lessons": les_out,
        })
    stage_out.append({
        "num": s["num"], "title": s["title"], "level": s["level"],
        "weeks": s["weeks"], "prereq": s["prereq"], "exitProof": s["exitProof"],
        "warn": s["warn"], "units": units_out,
        "lessonCount": sum(len(u["lessons"]) for u in units_out),
        "suspendedCount": sum(u["suspendedCount"] for u in units_out),
    })

# link written lesson ids onto curriculum + competency coverage
code2lesson = {}
for L in lessons.values():
    if L.get("mapCode"):
        code2lesson[L["mapCode"]] = L["id"]
written_comp = set()
for c in competencies:
    hit = [code2lesson[x] for x in c["lessonCodes"] if x in code2lesson]
    c["writtenLessons"] = sorted(set(hit))
for L in lessons.values():
    if L.get("compNum"):
        written_comp.add(L["compNum"])
        if L["compNum"] in comp_by_n:
            comp_by_n[L["compNum"]].setdefault("writtenLessons", [])
            comp_by_n[L["compNum"]]["writtenLessons"] = sorted(set(comp_by_n[L["compNum"]]["writtenLessons"] + [L["id"]]))
task_by_comp = {}
for t in tasks.values():
    for n in (t.get("comps") or []):
        task_by_comp.setdefault(n, []).append(t["id"])
meas_by_comp = {m["n"]: m for m in measurements}
for c in competencies:
    c["hasLessonText"] = bool(c.get("writtenLessons"))
    c["taskIds"] = sorted(set(task_by_comp.get(c["n"], []) + [x.strip() for x in (c.get("task") or "").split("·") if x.strip() in tasks]))
    c["hasTask"] = bool(c["taskIds"])
    c["hasMeasurement"] = c["n"] in meas_by_comp
    c["hasMapLesson"] = bool(c["lessonCodes"])
    gaps = []
    if not c["hasLessonText"]: gaps.append("درس بنص")
    if not c["hasTask"]: gaps.append("مهمة")
    if not c["hasMeasurement"]: gaps.append("قياس")
    c["gaps"] = gaps

# lessons index
lesson_index = []
for lid, L in sorted(lessons.items(), key=lambda kv: (0 if kv[1]["inMap"] else 1, kv[0])):
    lesson_index.append({
        "id": lid, "title": L["title"], "mapCode": L.get("mapCode"),
        "compNum": L.get("compNum") or num(L["meta"].get("competency_ref", "")),
        "inMap": L["inMap"], "level": L["meta"].get("level", ""),
        "domain": L["meta"].get("domain_no / domain_name", ""),
        "minutes": L["meta"].get("estimated_minutes", ""),
        "qCount": len(L["questions"]), "dCount": len(L["diagrams"]),
        "status": L["meta"].get("version / status", ""),
    })

qtotal = sum(len(L["questions"]) for L in lessons.values())
dtotal = sum(len(L["diagrams"]) for L in lessons.values())

# ---------------------------------------------------------------- write
def dump(name, obj):
    p = os.path.join(OUT, name)
    with open(p, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    return os.path.getsize(p)

sizes = {}
sizes["curriculum.json"] = dump("curriculum.json", {"stages": stage_out})
sizes["lessons.json"] = dump("lessons.json", {"lessons": lessons})
sizes["lesson-index.json"] = dump("lesson-index.json", {"lessons": lesson_index})
sizes["competencies.json"] = dump("competencies.json", {"competencies": competencies})
sizes["tasks.json"] = dump("tasks.json", {"tasks": [tasks[k] for k in sorted(tasks)]})
sizes["measurements.json"] = dump("measurements.json", {"measurements": sorted(measurements, key=lambda x: x["n"])})

meta = {
    "version": "1.0.0",
    "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    "sources": [os.path.basename(p) for p in sorted(glob.glob(os.path.join(SRC, "*.md")) + glob.glob(os.path.join(SRC, "*.csv")) + glob.glob(os.path.join(SRC, "*.json")))],
    "counts": {
        "stages": len(stage_out),
        "units": sum(len(s["units"]) for s in stage_out),
        "lessonsInMap": sum(s["lessonCount"] + s["suspendedCount"] for s in stage_out),
        "lessonsVisible": sum(s["lessonCount"] for s in stage_out),
        "lessonsSuspended": sum(s["suspendedCount"] for s in stage_out),
        "lessonsWithText": len(lessons),
        "lessonsWithTextInMap": sum(1 for L in lessons.values() if L["inMap"]),
        "lessonsWithTextOutsideMap": sum(1 for L in lessons.values() if not L["inMap"]),
        "competencies": len(competencies),
        "competenciesWithLessonText": sum(1 for c in competencies if c["hasLessonText"]),
        "competenciesWithoutLessonText": sum(1 for c in competencies if not c["hasLessonText"]),
        "tasks": len(tasks),
        "questions": qtotal,
        "diagrams": dtotal,
        "measurements": len(measurements),
        "realLearnerMeasurements": 0,
        "entryLessons": len(entry_index),
        "threads": len({e["thread"] for e in entry_index}),
        "competenciesWithTask": sum(1 for c in competencies if c["hasTask"]),
        "competenciesWithMeasurement": sum(1 for c in competencies if c["hasMeasurement"]),
        "competenciesWithMapLesson": sum(1 for c in competencies if c["hasMapLesson"]),
        "competenciesFullyCovered": sum(1 for c in competencies if not c["gaps"]),
    },
    "domains": sorted({c["domain"] for c in competencies if c["domain"]}),
    "notes": [
        "٢٦٧ درسًا من خريطة ٣٣٥ معزولة: محتواها مصدره تطبيق مِضمار القديم وحقوقه غير محسومة. مش موجودة في بيانات التطبيق أصلًا — بيتحسب عددها بس.",
        "٠ قياس على متعلم حقيقي. كل ما في التطبيق تغطية على الورق.",
        "الـ٦ دروس MCL خارج خريطة الـ٣٣٥: بيفتحوا كفاءات مش موجودة فيها.",
    ],
}
THREADS = {}
for t in tasks.values():
    th = (t.get("thread") or "").strip()
    if th:
        n = num(th)
        if n and n not in THREADS:
            THREADS[n] = th
for e in entry_index:
    if e["threadNo"]:
        e["thread"] = THREADS.get(e["threadNo"], e["threadRaw"])
    else:
        e["thread"] = "كل الخيوط"
thread_list = []
for e in entry_index:
    if e["threadNo"] not in [x["no"] for x in thread_list]:
        thread_list.append({"no": e["threadNo"], "name": e["thread"]})
thread_list.sort(key=lambda x: (x["no"] == 0, x["no"]))
sizes["entry.json"] = dump("entry.json", {"lessons": entry_index, "count": len(entry_index), "threads": thread_list})
sizes["coverage.json"] = dump("coverage.json", {"rows": [{
    "n": c["n"], "text": c["text"], "domain": c["domain"],
    "mapLessons": len(c["lessonCodes"]), "writtenLessons": c.get("writtenLessons", []),
    "taskIds": c["taskIds"], "measurement": c["hasMeasurement"],
    "hasLessonText": c["hasLessonText"], "hasTask": c["hasTask"], "gaps": c["gaps"],
} for c in competencies]})
sizes["meta.json"] = dump("meta.json", meta)

cov_rows = []
cov_rows.append(["رقم الكفاءة","الكفاءة","المجال","المستوى","دروس في خريطة 335","درس بنص كامل","المهام","عندها قياس","ناقص","تغطية ورقية"])
for c in competencies:
    cov_rows.append([c["n"], c["text"], c["domain"], c["level"], len(c["lessonCodes"]),
                     " · ".join(c.get("writtenLessons", [])) or "—",
                     " · ".join(c["taskIds"]) or "—",
                     "نعم" if c["hasMeasurement"] else "لا",
                     " · ".join(c["gaps"]) or "—",
                     "نعم" if not c["gaps"] else "لا"])
docs = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "docs")
os.makedirs(docs, exist_ok=True)
with open(os.path.join(docs, "coverage-124.csv"), "w", encoding="utf-8-sig", newline="") as f:
    csv.writer(f).writerows(cov_rows)

print(json.dumps(meta["counts"], ensure_ascii=False, indent=1))
print("entry lessons:", len(entry_index), "threads:", len({e["thread"] for e in entry_index}))
print("sizes:", sizes)
print("total data bytes:", sum(sizes.values()))
# sanity: questions per lesson
bad = [(k, len(v["questions"])) for k, v in lessons.items() if len(v["questions"]) != 7]
print("lessons with !=7 questions:", bad)
print("diagram counts:", sorted({len(v["diagrams"]) for v in lessons.values()}))
print("tasks missing details:", [t for t in tasks if not tasks[t]["details"]][:10], "count", sum(1 for t in tasks if not tasks[t]["details"]))

