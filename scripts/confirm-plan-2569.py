"""Confirmed transfer decisions for term 2/2569 -> per-student study plans + groups (CE.6921).

Decisions by the advisor (14 พ.ย. 2569):
  * EN-001-017 วิศวกรรมหุ่นยนต์เบื้องต้น            confirmed for everyone who has a matching ปวส. course
  * EN-001-018 ปฏิบัติการออกแบบวงจรฯ ด้วยคอมพิวเตอร์  confirmed for everyone who has a matching ปวส. course
  * EN-012-313 ระบบฐานข้อมูล  confirmed only where the ปวส. credits are enough (>= 3);
    a 2-credit source needs a second supporting course (2 -> 1 transfer), proposed below
  * every other term-2/2569 course is studied normally (no other transfer, no other room swaps)
  * the freed time slot is used for a CE.6741 course in the same slot:
      EN-001-017 (พุธ 13-17)      -> EN-013-325 คอมพิวเตอร์วิชั่น     (พุธ 13-17)
      EN-001-018 (พฤหัสบดี 09-12) -> EN-012-315 วิศวกรรมซอฟต์แวร์     (พฤหัสบดี 08-12)
      EN-012-313 (พฤหัสบดี 13-17) -> EN-013-317 การเขียนโปรแกรมบนเครือข่ายคอมพิวเตอร์ (พฤหัสบดี 13-17)

Reads  : ../69/CE.6921/ใบเกรด CE.6921.html (const DATA), หลักสูตร/ตารางเรียน 2-2569.json
Writes : เทียบโอน/แผนการเรียน 69 ยืนยัน.json + .md, แผนการเรียน CE.6921.html,
         a marked section in every เทียบโอน/แผนการเรียน 69/<student>.md, links in CE.6921.md
Usage  : python scripts/confirm-plan-2569.py [--dry-run]
"""
import html
import json
import re
import sys
from collections import OrderedDict
from datetime import date
from pathlib import Path

VAULT = Path(__file__).resolve().parents[2] / "69" / "CE.6921"
HTML_SRC = VAULT / "ใบเกรด CE.6921.html"
SECTIONS = VAULT / "หลักสูตร" / "ตารางเรียน 2-2569.json"
OUT_JSON = VAULT / "เทียบโอน" / "แผนการเรียน 69 ยืนยัน.json"
OUT_MD = VAULT / "เทียบโอน" / "แผนการเรียน 69 ยืนยัน.md"
OUT_HTML = VAULT / "แผนการเรียน CE.6921.html"
PLAN_NOTES = VAULT / "เทียบโอน" / "แผนการเรียน 69"
DECIDED = "14 พ.ย. 2569"
CAP_NORMAL, CAP_MAX = 22, 25

CONFIRM = ["EN-001-017", "EN-001-018", "EN-012-313"]
REPLACE = {  # transferred course -> course to study in its time slot instead
    "EN-001-017": ("CE.6741", "EN-013-325"),
    "EN-001-018": ("CE.6741", "EN-012-315"),
    "EN-012-313": ("CE.6741", "EN-013-317"),
}
# 2 -> 1 transfer for EN-012-313 when the ปวส. database course has only 2 credits (advisor, 14 พ.ย. 2569).
# 30105-2013 covers the relational core; 30105-2012 adds the cloud/NoSQL/distributed part of EN-012-313.
# Content of the ปวส. courses comes from the teachers' course pages (no official description found yet).
DB_SUPPORT = {
    "pick": "30105-2012",
    "why": "30105-2013 ครอบคลุมแกนฐานข้อมูลเชิงสัมพันธ์ (ER, Normalization, SQL) แต่มี 2 นก.; 30105-2012 อินเทอร์เน็ตของสรรพสิ่ง เสริมส่วนการเก็บข้อมูลจากอุปกรณ์ขึ้นฐานข้อมูลบนคลาวด์ (NoSQL/ฐานข้อมูลแบบกระจาย) รวม 4 นก. ≥ 3 นก.",
    "coverage": [
        ["แนวคิดระบบฐานข้อมูล แฟ้มข้อมูลและฐานข้อมูล สถาปัตยกรรมระบบฐานข้อมูล", "30105-2013"],
        ["การออกแบบด้วยแผนภาพอีอาร์และนอร์มัลไลเซชัน", "30105-2013"],
        ["ภาษาฐานข้อมูลและภาษาเรียกค้น (SQL)", "30105-2013"],
        ["โครงสร้างฐานข้อมูลที่ไม่ใช้เอสคิวแอล และฐานข้อมูลแบบกระจาย", "30105-2012 (ฐานข้อมูลคลาวด์ของระบบ IoT)"],
        ["กรณีศึกษาการใช้ฐานข้อมูล", "30105-2013 (โรงงานอัจฉริยะ) + 30105-2012 (Smart Home/Farm)"],
    ],
    "rejected": {
        "30105-2010": "เน้นเทคโนโลยีการผลิตและการออกแบบโรงงาน ไม่พบเนื้อหาฐานข้อมูลโดยตรง",
        "30105-2011": "เป็นโปรแกรมจำลองระบบการผลิต ไม่ใช่การจัดการข้อมูล",
    },
}
NON_COURSE = ("กิจกรรม", "ปรับพื้นฐาน")


# The draft as it was before the advisor's decisions. apply-confirmed-to-html.py rewrites DATA in the HTML,
# so later runs must start from this snapshot (created from the HTML the first time) to stay repeatable.
SNAPSHOT = VAULT / "ใบเกรด" / "ข้อมูล" / "DATA ร่างก่อนยืนยัน.json"


def load_data():
    if SNAPSHOT.exists():
        return json.loads(SNAPSHOT.read_text(encoding="utf-8"))
    m = re.search(r"^const DATA = (\[.*\]);\s*$", HTML_SRC.read_text(encoding="utf-8"), re.M)
    SNAPSHOT.write_text(m.group(1), encoding="utf-8")
    return json.loads(m.group(1))


def num(g):
    try:
        return float(g)
    except (TypeError, ValueError):
        return None


def t(x):
    return f"{x:02d}:00"


def slot_text(slots):
    return ", ".join(f"{s['day']} {t(s['start'])}-{t(s['end'])}" for s in slots)


def parse_swap(sw):
    """'30105-2030 การวิเคราะห์วงจร… (3.5) ✅ รุ่น 67 เคยเทียบ ปัจจุบันใช้เป็น EN-013-XXX'"""
    m = re.match(r"(\S+) (.+?) \(([^)]*)\)(.*)$", sw)
    if not m:
        return None
    return {"code": m.group(1), "name": m.group(2), "grade": m.group(3),
            "precedent": "✅" in m.group(4), "busy": "ปัจจุบันใช้เป็น" in m.group(4)}


def course_info(sections, sec, code):
    c = next(x for x in sections[sec]["courses"] if x["code"] == code)
    return {"code": code, "name": c["name"], "credits": c["credits"], "section": sec,
            "teacher": c.get("teacher", ""), "slots": c["slots"], "time": slot_text(c["slots"])}


def plan_student(s, sections):
    p = s["plan"]
    tr = s.get("transfer") or {}
    transcript = (s.get("main") or {}).get("courses", [])  # empty when there is no transcript yet
    courses = {c["code"]: c for c in transcript}
    transfer = [dict(x) for x in p["transfer"]]  # draft transfer rows (ce_code, src_code, ...)
    used = {}
    for r in transfer:
        used.setdefault(r["src_code"], []).append(r["ce_code"])
    alt_specific = {a["src_code"] for a in tr.get("alt", []) if any("XXX" not in c for c in a["cands"])}
    unmatched = {u["src_code"] for u in tr.get("unmatched", [])}
    conflict = {a["src_code"] for a in tr.get("plan_conflict", [])}
    reserved = set()
    notes, changes = [], []
    confirmed, pending = [], []
    vacated = []  # plan slots whose source moved away and nothing could replace it

    # --- rule (advisor, 14 พ.ย. 2569): one ปวส. course transfers to at most ONE course ---
    # The draft used one project course for both EN-012-211 and EN-012-212. Keep the first target;
    # the other gets an unused alternative listed by the draft (e.g. a second project course) or must be studied.
    for src, targets in list(used.items()):
        for ce in targets[1:]:
            row = next(r for r in transfer if r["src_code"] == src and r["ce_code"] == ce)
            alt = next((a["src_code"] for a in tr.get("alt", []) if ce in a["cands"]
                        and a["src_code"] not in used and a["src_code"] in courses), None)
            if alt:
                c = courses[alt]
                row.update(src_code=c["code"], src_name=c["name"], src_credits=c["credits"], src_grade=c["grade"],
                           credit_short=c["credits"] < row["credits"], basis=f"แยกจาก {src} (วิชาเดียวเทียบได้วิชาเดียว)")
                used.setdefault(alt, []).append(ce)
                changes.append({"slot": ce, "slot_name": row["ce_name"], "from": src,
                                "to": f"{c['code']} {c['name']} ({c['credits']} นก., {c['grade']})",
                                "why": "วิชาเดียวเทียบได้วิชาเดียว"})
            else:
                transfer.remove(row)
                vacated.append({"code": ce, "name": row["ce_name"], "credits": row["credits"], "group": row.get("group", ""),
                                "why": f"{src} ใช้เทียบ {targets[0]} แล้ว (วิชาเดียวเทียบได้วิชาเดียว)"})
                changes.append({"slot": ce, "slot_name": row["ce_name"], "from": src,
                                "to": "— ต้องเรียน", "why": f"{src} ใช้เทียบ {targets[0]} แล้ว (วิชาเดียวเทียบได้วิชาเดียว)"})
            used[src].remove(ce)

    def free_courses(min_credits=3):
        out = []
        for c in transcript:
            g = num(c["grade"])
            if (c["code"] in used or c["code"] in reserved or c["code"] in conflict or g is None
                    or g < 2.0 or c["credits"] < min_credits or c["category"].startswith(NON_COURSE)):
                continue
            out.append(c)
        # unused-by-anything courses first, then ones not needed for a specific swap, then by grade
        out.sort(key=lambda c: (c["code"] not in unmatched, c["code"] in alt_specific, -num(c["grade"])))
        return out

    # --- EN-012-313 first (it may reserve a supporting course) ---
    db = next((r for r in transfer if r["ce_code"] == "EN-012-313"), None)
    if db and not db.get("credit_short"):
        confirmed.append({"code": "EN-012-313", "name": db["ce_name"], "credits": 3,
                          "sources": [{"code": db["src_code"], "name": db["src_name"],
                                       "credits": db["src_credits"], "grade": db["src_grade"]}],
                          "status": "ยืนยัน"})
    elif db:
        sup = courses.get(DB_SUPPORT["pick"])
        if sup and sup["code"] not in used:
            reserved.add(sup["code"])
            alts = [courses[a] for a in DB_SUPPORT["rejected"] if a in courses and a not in used]
            alt_for = next((a["cands"] for a in tr.get("alt", []) if a["src_code"] == sup["code"]), [])
            check = (f"ตรวจแล้ว: {sup['code']} ไม่เคยใช้เทียบวิชาใดในร่างเทียบโอนและแผนนี้"
                     + (f" (ร่างระบุเป็นเพียงตัวเลือกสำรองของ {', '.join(alt_for)} ซึ่งเทียบจากวิชาอื่นแล้ว)" if alt_for else ""))
            g = [num(db["src_grade"]), num(sup["grade"])]
            cr = [db["src_credits"], sup["credits"]]
            confirmed.append({
                "code": "EN-012-313", "name": db["ce_name"], "credits": 3, "status": "ยืนยัน (เทียบ 2→1)",
                "combo": True, "coverage": DB_SUPPORT["coverage"], "check": check,
                "grade": round((g[0] * cr[0] + g[1] * cr[1]) / sum(cr), 2) if None not in g else None,
                "sources": [{"code": db["src_code"], "name": db["src_name"], "credits": db["src_credits"], "grade": db["src_grade"]},
                            {"code": sup["code"], "name": sup["name"], "credits": sup["credits"], "grade": sup["grade"]}],
                "why": DB_SUPPORT["why"],
                "alts": [f"{a['code']} {a['name']}: {DB_SUPPORT['rejected'][a['code']]}" for a in alts],
                "fallback": "ยื่นกรรมการพร้อมคำอธิบายรายวิชา ปวส. ทั้งสองวิชา ถ้าไม่ผ่านให้ลงเรียน EN-012-313 (พฤหัสบดี 13:00-17:00 เวลาเดียวกับ EN-013-317) ตารางเรียนไม่ต้องเปลี่ยน",
            })
            db.update(src_code=f"{db['src_code']} + {sup['code']}", src_name=f"{db['src_name']} + {sup['name']}",
                      src_credits=sum(cr), credit_short=False)
            used.setdefault(sup["code"], []).append("EN-012-313")
        else:
            notes.append(f"EN-012-313 หน่วยกิตไม่ครบ และ {DB_SUPPORT['pick']} ใช้เทียบวิชาอื่นแล้วหรือไม่มีในใบเกรด: ต้องลงเรียน")
            transfer.remove(db)
            db = None

    # --- EN-001-017 / EN-001-018 from the term-2 opportunities ---
    for opp in p["sched"].get("opportunities", []):
        if opp["code"] not in ("EN-001-017", "EN-001-018"):
            continue
        srcs = sorted(opp["sources"], key=lambda x: (bool(x["used_for"]), -(num(x["grade"]) or 0)))
        src = srcs[0]
        row = {"code": opp["code"], "name": opp["name"], "credits": opp["credits"], "status": "ยืนยัน",
               "sources": [{"code": src["src_code"], "name": src["src_name"], "credits": src["credits"], "grade": src["grade"]}]}
        if src["used_for"]:
            slot = src["used_for"]
            old = next(r for r in transfer if r["src_code"] == src["src_code"] and r["ce_code"] == slot)
            # 1) a listed swap (prefers precedent from รุ่น 67), 2) any unused course for elective slots
            swaps = [x for x in map(parse_swap, src.get("swap", [])) if x and not x["busy"]
                     and x["code"] not in used and x["code"] not in reserved]
            swaps.sort(key=lambda x: (not x["precedent"], -(num(x["grade"]) or 0)))
            new = None
            if swaps:
                w = swaps[0]
                c = courses[w["code"]]
                new = {"code": c["code"], "name": c["name"], "credits": c["credits"], "grade": c["grade"],
                       "why": "✅ รุ่น 67 เคยเทียบ" if w["precedent"] else "สลับตามร่าง"}
            elif "XXX" in slot or slot.startswith("EN-013"):
                fc = free_courses()
                if fc:
                    c = fc[0]
                    new = {"code": c["code"], "name": c["name"], "credits": c["credits"], "grade": c["grade"],
                           "why": "💡 เสนอใหม่ (วิชาที่ยังไม่ได้ใช้)"}
            used[src["src_code"]].remove(slot)
            if new:
                old.update(src_code=new["code"], src_name=new["name"], src_credits=new["credits"],
                           src_grade=new["grade"], basis=f"สลับ: เดิมใช้ {src['src_code']} ซึ่งย้ายไปเทียบ {opp['code']}",
                           credit_short=new["credits"] < old["credits"])
                if "XXX" in slot or slot.startswith("EN-013"):
                    old.update(ce_code="EN-013-XXX" if slot.startswith("EN-013") else slot,
                               ce_name="วิชาเลือกสาขา (เสนอ)" if slot.startswith("EN-013") else old["ce_name"])
                used.setdefault(new["code"], []).append(slot)
                changes.append({"slot": slot, "slot_name": old["ce_name"], "from": src["src_code"],
                                "to": f"{new['code']} {new['name']} ({new['credits']} นก., {new['grade']})", "why": new["why"]})
            else:
                transfer.remove(old)
                vacated.append({"code": slot, "name": old["ce_name"], "credits": old["credits"],
                                "group": old.get("group", "")})
                changes.append({"slot": slot, "slot_name": old["ce_name"], "from": src["src_code"],
                                "to": "— ไม่มีวิชาแทน ต้องเรียน", "why": ""})
        used.setdefault(src["src_code"], []).append(opp["code"])
        confirmed.append(row)
        transfer.append({"ce_code": opp["code"], "ce_name": opp["name"], "credits": opp["credits"],
                         "group": "วิชาแกน/พื้นฐานวิศวกรรม", "src_code": src["src_code"], "src_name": src["src_name"],
                         "src_grade": src["grade"], "src_credits": src["credits"], "tier": src["tier"],
                         "credit_short": src["credits"] < opp["credits"], "basis": src["basis"] + f" (ยืนยัน {DECIDED})"})

    xfer_codes = [c["code"] for c in confirmed + pending]

    # --- term 2/2569 timetable ---
    base = sections["CE.6921"]["courses"]
    term2 = []
    for c in base:
        if c["code"] in xfer_codes:
            continue
        term2.append({"code": c["code"], "name": c["name"], "credits": c["credits"], "section": "CE.6921",
                      "teacher": c.get("teacher", ""), "slots": c["slots"], "time": slot_text(c["slots"]), "kind": "ตามแผน"})
    replacements = []
    for code in CONFIRM:
        if code in xfer_codes:
            sec, rc = REPLACE[code]
            r = course_info(sections, sec, rc)
            r.update(kind="แทน", instead_of=code)
            term2.append(r)
            replacements.append(r)

    # --- plan bookkeeping for the replacement courses ---
    t1570 = [dict(c) for c in next(x for x in p["later"] if x["key"] == "1/2570")["courses"]]
    extras = [dict(e) for e in p.get("extra", [])]
    # old cross-room picks (term 2) are replaced by the advisor's decision
    for e in extras:
        if e.get("suggest") == "2/2569":
            e.update(suggest="1/2570", moved=True, with_old=e.get("with", ""), **{"with": ""})
    for v in vacated:
        extras.append({"code": v["code"], "name": v["name"], "credits": v["credits"], "group": v["group"],
                       "status": v.get("why", "ต้นทางย้ายไปเทียบวิชาอื่น"), "suggest": "1/2570", "with": "", "vacated": True})
    fills = []
    for r in replacements:
        if r["code"] == "EN-012-315":
            t1570 = [c for c in t1570 if c["code"] != "EN-012-315"]
            fills.append(f"{r['code']} เรียนล่วงหน้า (แผนเดิมอยู่ภาค 1/2570)")
            continue
        # elective: fill a missing elective first, then วิชาชีพเลือก 4 / 5 of 1/2570
        miss = next((e for e in extras if e["code"].startswith("EN-013") and not e.get("filled")), None)
        if miss:
            miss["filled"] = r["code"]
            fills.append(f"{r['code']} ใช้เป็น {miss['name']} (วิชาที่ต้องเรียนเพิ่ม)")
            continue
        slot = next((c for c in t1570 if c["code"] == "EN-013-XXX"), None)
        if slot:
            t1570.remove(slot)
            fills.append(f"{r['code']} ใช้เป็น {slot['name']} (แผนเดิมอยู่ภาค 1/2570)")
        else:
            fills.append(f"{r['code']} ใช้เป็นวิชาเลือกเสรี")
    extras = [e for e in extras if not e.get("filled")]

    load1570 = sum(c["credits"] for c in t1570)
    sem1570, summer = [], []
    # keep what the draft already put in 1/2570; a course moved out of 2/2569 may go up to 25 นก.;
    # anything else fills 1/2570 up to 22 นก. and the rest goes to summer
    for e in extras:
        if e.get("suggest") == "1/2570" and not e.get("moved") and not e.get("vacated"):
            sem1570.append(e)
            load1570 += e["credits"]
    for e in extras:
        if e in sem1570:
            continue
        if (e.get("moved") or e.get("vacated")) and load1570 + e["credits"] <= CAP_MAX:
            sem1570.append(e)
            load1570 += e["credits"]
        else:
            summer.append(e)
    for e in list(summer):
        if load1570 + e["credits"] <= CAP_NORMAL:
            summer.remove(e)
            sem1570.append(e)
            load1570 += e["credits"]

    count = {}
    for r in transfer:
        for code in r["src_code"].split(" + "):
            count.setdefault(code, []).append(r["ce_code"])
    for code, targets in count.items():
        if len(targets) > 1:
            notes.append(f"⚠️ {code} ถูกใช้เทียบซ้ำ {len(targets)} วิชา: {', '.join(targets)}")

    term2_credits = int(sum(c["credits"] for c in term2))
    transfer_credits = int(sum(r["credits"] for r in transfer))
    load1570 = int(load1570)
    earned = int(p["t1_credits"]) + transfer_credits
    later = int(term2_credits + load1570 + 6 + sum(e["credits"] for e in summer))
    total = earned + later
    if total != 126:
        notes.append(f"⚠️ ตรวจหน่วยกิตรวมได้ {total} (ควรเป็น 126)")
    if term2_credits > sections["CE.6921"]["credits"]:
        notes.append(f"ภาค 2/2569 ลง {term2_credits} นก. มากกว่าตารางกลุ่ม ({sections['CE.6921']['credits']} นก.) ต้องตรวจเพดานหน่วยกิต/ขออนุมัติ")
    if load1570 > CAP_NORMAL:
        notes.append(f"ภาค 1/2570 ลง {load1570} นก. เกิน {CAP_NORMAL} นก. ต้องยื่นขออนุมัติเรียนเกินหน่วยกิต")

    return {
        "no": s["no"], "sid": s["sid"], "name": s["name"], "field": p.get("field", ""),
        "confirmed": confirmed, "pending": pending, "swaps": changes,
        "replacements": [{k: r[k] for k in ("code", "name", "credits", "section", "time", "teacher", "instead_of", "slots")} for r in replacements],
        "fills": fills,
        "terms": [
            {"key": "2/2569", "label": "ปี 1 ภาค 2 (2/2569)", "credits": term2_credits,
             "courses": [{k: c.get(k, "") for k in ("code", "name", "credits", "section", "time", "teacher", "kind", "instead_of", "slots")} for c in term2]},
            {"key": "1/2570", "label": "ปี 2 ภาค 1 (1/2570)", "credits": load1570,
             "courses": [{"code": c["code"], "name": c["name"], "credits": c["credits"], "kind": "ตามแผน"} for c in t1570]
                        + [{"code": e["code"], "name": e["name"], "credits": e["credits"], "kind": "เรียนเพิ่ม", "note": e.get("status", "")} for e in sem1570]},
            {"key": "2/2570", "label": "ปี 2 ภาค 2 (2/2570)", "credits": 6,
             "courses": [{"code": "EN-015-420", "name": "สหกิจศึกษา", "credits": 6, "kind": "ตามแผน"}]},
        ] + ([{"key": "summer", "label": "ภาคฤดูร้อน/ภาคเพิ่ม", "credits": int(sum(e["credits"] for e in summer)),
               "courses": [{"code": e["code"], "name": e["name"], "credits": e["credits"], "kind": "เรียนเพิ่ม", "note": e.get("status", "")} for e in summer]}]
             if summer else []),
        "credits": {"t1": int(p["t1_credits"]), "transfer": transfer_credits, "earned": earned,
                    "remaining": later, "total": total},
        "transfer": transfer,
        "notes": notes,
    }


def group_of(st):
    xs = [c["code"] for c in st["confirmed"]] + [c["code"] + "*" for c in st["pending"]]
    return tuple(sorted(xs))


GROUP_TITLE = {
    (): "เรียนตามตาราง CE.6921 ทุกวิชา",
}


def group_label(key, reps, ref=None):
    if not key:
        return "เรียนตามตาราง CE.6921 ทุกวิชา (ไม่มีวิชาเทียบในเทอมนี้)"
    parts = []
    for k in key:
        code = k.rstrip("*")
        combo = ref and any(c.get("combo") and c["code"] == code for c in ref["confirmed"])
        parts.append(f"{code}{' (รอกรรมการ 2→1)' if k.endswith('*') else ' (2→1)' if combo else ''}")
    return "เทียบ " + " + ".join(parts) + " → เรียน " + " + ".join(f"{r['code']} {r['name']}" for r in reps)


def ints(o):
    """3.0 -> 3 everywhere (credits come from several sources, some as floats)."""
    if isinstance(o, float) and o.is_integer():
        return int(o)
    if isinstance(o, list):
        return [ints(x) for x in o]
    if isinstance(o, dict):
        return {k: ints(v) for k, v in o.items()}
    return o


def build():
    data = load_data()
    sections = json.loads(SECTIONS.read_text(encoding="utf-8"))["sections"]
    students = [plan_student(s, sections) for s in data if s.get("plan")]
    groups = OrderedDict()
    order = [("EN-001-017",), ("EN-001-018",), ("EN-001-017", "EN-001-018"),
             ("EN-001-017", "EN-001-018", "EN-012-313"), ("EN-012-313",), ()]
    rank = lambda k: order.index(k) if k in order else len(order)
    for st in sorted(students, key=lambda x: (rank(group_of(x)), group_of(x), x["no"])):
        groups.setdefault(group_of(st), []).append(st)
    out_groups = []
    for i, (key, members) in enumerate(groups.items()):
        gid = chr(ord("A") + i)
        ref = members[0]
        for m in members:
            m["group"] = gid
        out_groups.append({
            "id": gid, "label": group_label(key, ref["replacements"], ref),
            "transfer": [k.rstrip("*") for k in key], "pending": [k.rstrip("*") for k in key if k.endswith("*")],
            "replacements": ref["replacements"], "term2_credits": ref["terms"][0]["credits"],
            "term2": ref["terms"][0]["courses"],
            "members": [m["no"] for m in members],
        })
    return ints({
        "title": "แผนการเรียนรายบุคคล CE.6921 (ยืนยันรายวิชาเทียบโอนภาค 2/2569)",
        "decided": DECIDED, "generated": date.today().isoformat(),
        "decisions": [
            {"code": "EN-001-017", "name": "วิศวกรรมหุ่นยนต์เบื้องต้น", "credits": 3, "time": "พุธ 13:00-17:00",
             "rule": "ยืนยันทุกคนที่มีวิชา ปวส. ตรง", "then": "EN-013-325 คอมพิวเตอร์วิชั่น (CE.6741 พุธ 13:00-17:00)"},
            {"code": "EN-001-018", "name": "ปฏิบัติการการออกแบบวงจรอิเล็กทรอนิกส์ด้วยคอมพิวเตอร์", "credits": 1, "time": "พฤหัสบดี 09:00-12:00",
             "rule": "ยืนยันทุกคนที่มีวิชา ปวส. ตรง", "then": "EN-012-315 วิศวกรรมซอฟต์แวร์ (CE.6741 พฤหัสบดี 08:00-12:00)"},
            {"code": "EN-012-313", "name": "ระบบฐานข้อมูล", "credits": 3, "time": "พฤหัสบดี 13:00-17:00",
             "rule": "คนที่หน่วยกิตครบเทียบตรง · คนที่ 9, 14 (30105-2013 มี 2 นก.) เทียบ 2→1 ร่วมกับ 30105-2012 อินเทอร์เน็ตของสรรพสิ่ง",
             "then": "EN-013-317 การเขียนโปรแกรมบนเครือข่ายคอมพิวเตอร์ (CE.6741 พฤหัสบดี 13:00-17:00)"},
        ],
        "rest": "วิชาอื่นในภาค 2/2569 ทุกคนเรียนตามตาราง CE.6921 ตามปกติ · วิชา ปวส. หนึ่งวิชาเทียบได้เพียงหนึ่งวิชา (โครงงาน ปวส. วิชาเดียวจึงเทียบได้แค่ EN-012-211 ส่วน EN-012-212 ต้องเรียน ยกเว้นคนที่มีวิชาโครงงาน 2 วิชา)",
        "groups": out_groups,
        "students": sorted(students, key=lambda x: x["no"]),
    })


# ---------------------------------------------------------------- markdown
def note_link(st):
    return f"[[เทียบโอน/แผนการเรียน 69/{st['sid']} {st['name'].replace('นางสาว', '').replace('นาย', '', 1)}|แผนเดิม]]"


def md_student(st, level="###"):
    L = [f"{level} {st['no']}. {st['name']} (กลุ่ม {st['group']})", ""]
    c = st["credits"]
    L.append(f"ได้แล้ว **{c['earned']}** นก. (พื้นฐานร่วม {c['t1']} + เทียบโอน {c['transfer']}) · ต้องเรียนต่อ **{c['remaining']}** นก. · รวม {c['total']}/126")
    L.append("")
    if st["confirmed"] or st["pending"]:
        L += ["| วิชาที่เทียบเทอมนี้ | วิชา ปวส. | สถานะ |", "|---|---|---|"]
        for x in st["confirmed"] + st["pending"]:
            src = " + ".join(f"{s['code']} {s['name']} ({s['credits']} นก., {s['grade']})" for s in x["sources"])
            L.append(f"| {x['code']} {x['name']} ({x['credits']} นก.) | {src} | {x['status']} |")
        L.append("")
    for x in st["confirmed"] + st["pending"]:
        if not x.get("why"):
            continue
        L.append(f"- เทียบ 2→1 {x['code']}: {x['why']}" + (f" · เกรดเฉลี่ยถ่วงน้ำหนัก {x['grade']}" if x.get("grade") else ""))
        for topic, by in x.get("coverage", []):
            L.append(f"    - {topic} ← {by}")
        if x.get("check"):
            L.append(f"    - {x['check']}")
        if x["alts"]:
            L.append(f"    - วิชาที่พิจารณาแต่ไม่เลือก: {'; '.join(x['alts'])}")
        L.append(f"    - {x['fallback']}")
    for w in st["swaps"]:
        L.append(f"- สลับต้นทาง {w['slot']} {w['slot_name']}: เดิม {w['from']} → {w['to']} {w['why']}")
    for f in st["fills"]:
        L.append(f"- {f}")
    for n in st["notes"]:
        L.append(f"- {n}")
    L.append("")
    L += ["| ภาค | รหัส | ชื่อวิชา | นก. | หมายเหตุ |", "|---|---|---|---|---|"]
    for term in st["terms"]:
        for i, co in enumerate(term["courses"]):
            head = f"**{term['label']}** ({term['credits']} นก.)" if i == 0 else ""
            note = ""
            if co.get("kind") == "แทน":
                note = f"แทน {co['instead_of']} · {co['section']} {co['time']}"
            elif co.get("kind") == "เรียนเพิ่ม":
                note = f"เรียนเพิ่ม ({co.get('note') or 'เทียบไม่ได้'})"
            elif co.get("time"):
                note = co["time"]
            L.append(f"| {head} | {co['code']} | {co['name']} | {co['credits']} | {note} |")
    L.append("")
    return L


def write_md(res):
    L = ["---", f"ชื่อ: {res['title']}", f"ยืนยันเมื่อ: {res['decided']}", "สถานะ: ยืนยันโดยอาจารย์ที่ปรึกษา (EN-012-313 ของคนที่ 9 และ 14 เทียบ 2→1 ยื่นพร้อมคำอธิบายรายวิชา)",
         "tags: [แผนการเรียน, รุ่น69, 2-2569, ยืนยัน]", "---", "", f"# {res['title']}", "",
         f"> [!success] อาจารย์ที่ปรึกษายืนยันรายวิชาเทียบโอนภาค 2/2569 เมื่อ {res['decided']} · หน้า HTML: [[แผนการเรียน CE.6921.html]]",
         "", "## การยืนยันรายวิชา", "", "| วิชา | นก. | เวลา | เงื่อนไข | เวลาที่ว่างให้เรียน |", "|---|---|---|---|---|"]
    for d in res["decisions"]:
        L.append(f"| {d['code']} {d['name']} | {d['credits']} | {d['time']} | {d['rule']} | {d['then']} |")
    L += ["", f"- {res['rest']}",
          "- วิชาทดแทนเปิดสอนในห้อง CE.6741 ในช่วงเวลาเดียวกับวิชาที่เทียบได้ จึงไม่ชนกับวิชาอื่นในตาราง CE.6921",
          "- EN-012-315 วิศวกรรมซอฟต์แวร์ เป็นวิชาตามแผนภาค 1/2570 (เรียนล่วงหน้า) · EN-013-325 และ EN-013-317 ใช้เป็นวิชาชีพเลือก",
          "", "## กลุ่มตามแผนการเรียนภาค 2/2569", ""]
    by_no = {s["no"]: s for s in res["students"]}
    L += ["| กลุ่ม | แผน | นก. 2/2569 | สมาชิก |", "|---|---|---|---|"]
    for g in res["groups"]:
        names = ", ".join(f"{n} {by_no[n]['name']}" for n in g["members"])
        L.append(f"| {g['id']} | {g['label']} | {g['term2_credits']} | {names} |")
    L.append("")
    for g in res["groups"]:
        L += [f"## กลุ่ม {g['id']}: {g['label']}", "", f"สมาชิก {len(g['members'])} คน · ลงเรียนภาค 2/2569 {g['term2_credits']} นก.", ""]
        for n in g["members"]:
            L += md_student(by_no[n])
    OUT_MD.write_text("\n".join(L), encoding="utf-8")


START, END = "<!-- confirmed-2569:start -->", "<!-- confirmed-2569:end -->"


def upsert(path, block, after_heading=True):
    text = path.read_text(encoding="utf-8")
    block = f"{START}\n{block}\n{END}"
    if START in text:
        text = re.sub(re.escape(START) + r".*?" + re.escape(END), lambda _: block, text, flags=re.S)
    else:
        m = re.search(r"^# .*$", text, re.M) if after_heading else None
        if m:
            text = text[: m.end()] + "\n\n" + block + text[m.end():]
        else:
            text = text.rstrip() + "\n\n" + block + "\n"
    path.write_text(text, encoding="utf-8")


def update_notes(res):
    for st in res["students"]:
        f = next(PLAN_NOTES.glob(f"{st['sid']} *.md"), None)
        if not f:
            continue
        body = [f"> [!success] ฉบับยืนยัน {res['decided']} (แทนส่วนภาค 2/2569 ของร่างด้านล่าง) · ภาพรวม [[แผนการเรียน 69 ยืนยัน]]", ""]
        body += md_student(st, "##")
        upsert(f, "\n".join(body))
    ce = VAULT / "CE.6921.md"
    upsert(ce, "- [[แผนการเรียน 69 ยืนยัน]] **ฉบับยืนยัน " + res["decided"]
           + "** รายวิชาเทียบโอนภาค 2/2569 ที่ยืนยัน วิชาที่เรียนแทน แผนการเรียนรายคน และกลุ่มคนที่แผนเดียวกัน · หน้า HTML [[แผนการเรียน CE.6921.html]]",
           after_heading=False)
    t2 = VAULT / "เทียบโอน" / "ตารางเรียน 2-2569 รายคน.md"
    upsert(t2, f"> [!success] อาจารย์ที่ปรึกษายืนยันรายวิชาเทียบโอนแล้ว {res['decided']} ดูผลล่าสุดที่ [[แผนการเรียน 69 ยืนยัน]] (โน้ตนี้เป็นร่างก่อนยืนยัน)")


# ---------------------------------------------------------------- standalone HTML
def write_html(res):
    payload = json.dumps(res, ensure_ascii=False).replace("</", "<\\/")
    tpl = (Path(__file__).with_name("plan-page.template.html")).read_text(encoding="utf-8")
    OUT_HTML.write_text(tpl.replace("/*__DATA__*/null", payload).replace("__TITLE__", html.escape(res["title"])), encoding="utf-8")


def main():
    res = build()
    for g in res["groups"]:
        print(f"กลุ่ม {g['id']} ({g['term2_credits']} นก.) {g['label']}\n    สมาชิก {g['members']}")
    for st in res["students"]:
        c = st["credits"]
        print(f"{st['no']:>2} {st['group']} ได้แล้ว {c['earned']:>3} ต้องเรียน {c['remaining']:>3} รวม {c['total']} "
              + " | ".join(f"{t['key']} {t['credits']}" for t in st["terms"]) + ("  " + "; ".join(st["notes"]) if st["notes"] else ""))
        for w in st["swaps"]:
            print("     swap", w)
    if "--dry-run" in sys.argv:
        return
    OUT_JSON.write_text(json.dumps(res, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    write_md(res)
    update_notes(res)
    write_html(res)
    print(f"\nบันทึกแล้ว: {OUT_JSON.name}, {OUT_MD.name}, {OUT_HTML.name} และโน้ตรายคน {len(res['students'])} ไฟล์")


if __name__ == "__main__":
    main()
