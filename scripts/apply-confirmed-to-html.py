"""Write the advisor-confirmed transfers and plans back into `const DATA` of "ใบเกรด CE.6921.html".

The draft before confirmation is kept in ใบเกรด/ข้อมูล/DATA ร่างก่อนยืนยัน.json (made by confirm-plan-2569.py);
this script always starts from that snapshot + เทียบโอน/แผนการเรียน 69 ยืนยัน.json, so it can be re-run safely.
Per student it rebuilds: transfer.result (+ totals, alt/unmatched without used courses) and plan
(transfer, later, extra, load, sched: term2 / dropped / picks for the courses taken in the freed slots).

Usage (from student-ce-web): python scripts/confirm-plan-2569.py && python scripts/apply-confirmed-to-html.py
The HTML is backed up next to itself before it is overwritten.
"""
import copy
import json
import re
import shutil
from collections import Counter
from datetime import datetime
from pathlib import Path

VAULT = Path(__file__).resolve().parents[2] / "69" / "CE.6921"
HTML = VAULT / "ใบเกรด CE.6921.html"
SNAPSHOT = VAULT / "ใบเกรด" / "ข้อมูล" / "DATA ร่างก่อนยืนยัน.json"
PLAN = VAULT / "เทียบโอน" / "แผนการเรียน 69 ยืนยัน.json"
SECTIONS = VAULT / "หลักสูตร" / "ตารางเรียน 2-2569.json"
CURR = VAULT / "หลักสูตร" / "รายวิชาหลักสูตร.json"

GROUP_ORDER = ["หมวดศึกษาทั่วไป", "วิชาแกน/พื้นฐานวิศวกรรม", "วิชาเฉพาะสาขา", "วิชาเลือกสาขา", "หมวดเลือกเสรี"]
HOW = {1: "ตรง", 2: "รหัสเดิม", 3: "เสนอใหม่"}
SUMMER = "ภาคฤดูร้อน/ภาคเพิ่ม"


def srcs(code):
    return [c for c in (code or "").split(" + ") if c]


def result_rows(e, conf, curr):
    """Draft table rows: every confirmed transfer + one empty row per slot that must be studied."""
    old = e["transfer"]["result"]
    terms = {c["code"]: c["term"] for c in (e["main"] or {}).get("courses", [])}
    out = []
    for r in conf["transfer"]:
        o = next((x for x in old if x["ce_code"] == r["ce_code"] and x["src_code"] == r["src_code"]), None)
        row = copy.deepcopy(o) if o else {
            "ce_code": r["ce_code"], "ce_name": r["ce_name"], "credits": r["credits"], "group": r.get("group", ""),
            "in_curr": not r["ce_code"].startswith("EN-013"), "src_term": "", "tier": r.get("tier", 3),
            "how": HOW.get(r.get("tier", 3), "เสนอใหม่"), "count67": 0, "fallback_of": ""}
        row.update({k: r[k] for k in ("ce_code", "ce_name", "credits", "src_code", "src_name", "src_grade",
                                       "src_credits", "credit_short") if k in r})
        row["group"] = row.get("group") or r.get("group") or curr.get(r["ce_code"], {}).get("group", "")
        row["basis"] = r.get("basis", row.get("basis", ""))
        row["src_term"] = ", ".join(terms.get(c, "") for c in srcs(r["src_code"]) if terms.get(c))
        out.append(row)
    for t in conf["terms"]:
        for co in t["courses"]:
            if co.get("kind") == "เรียนเพิ่ม":
                out.append({"ce_code": co["code"], "ce_name": co["name"], "credits": co["credits"],
                            "group": curr.get(co["code"], {}).get("group") or ("วิชาเลือกสาขา" if co["code"].startswith("EN-013")
                                                                               else "หมวดเลือกเสรี" if co["code"].startswith("XX") else ""),
                            "in_curr": not co["code"].startswith("EN-013"), "src_code": "", "src_name": "", "src_grade": None,
                            "src_credits": None, "src_term": "", "tier": 0, "how": "", "count67": 0,
                            "basis": co.get("note", ""), "credit_short": False, "fallback_of": ""})
    rank = lambda g: GROUP_ORDER.index(g) if g in GROUP_ORDER else len(GROUP_ORDER)
    out.sort(key=lambda r: (rank(r["group"]), r["ce_code"], not r["src_code"]))
    return out


def apply_transfer(e, conf, curr):
    t = e.get("transfer")
    if not t:  # no transcript yet: nothing to transfer
        return []
    res = result_rows(e, conf, curr)
    filled = [r for r in res if r["src_code"]]
    tot = sum(r["credits"] for r in filled)
    short = sum(r["credits"] for r in filled if r["credit_short"])
    cbg, cbt = Counter(), Counter()
    for r in filled:
        cbg[r["group"]] += r["credits"]
        cbt[str(r["tier"])] += r["credits"]
    used = {c for r in filled for c in srcs(r["src_code"])}
    t.update(result=res, total_credits=tot, credits_short=short, credits_full=tot - short,
             ge_credits=cbg["หมวดศึกษาทั่วไป"], spec_credits=tot - cbg["หมวดศึกษาทั่วไป"],
             credits_by_group=dict(cbg), credits_by_tier=dict(cbt), n_transfer=len(filled),
             alt=[a for a in t.get("alt", []) if a["src_code"] not in used],
             unmatched=[a for a in t.get("unmatched", []) if a["src_code"] not in used])
    return filled


def apply_plan(e, conf, filled, sections, curr):
    p = e["plan"]
    s = p["sched"]
    t2, t1570, t2570 = conf["terms"][:3]
    summer = conf["terms"][3]["courses"] if len(conf["terms"]) > 3 else []
    xfer = {c["code"] for c in conf["confirmed"] + conf["pending"]}
    reps = conf["replacements"]

    old2 = {c["code"]: c for c in p["later"][0]["courses"] + p["later"][0].get("dropped", [])}
    old1570 = p["later"][1]["courses"]

    def full(co):
        if co["code"] in old2:
            return copy.deepcopy(old2[co["code"]])
        sec = next(x for x in sections[co["section"]]["courses"] if x["code"] == co["code"])
        cu = curr.get(co["code"], {})
        return {"code": co["code"], "name": co["name"], "credits": co["credits"], "hours": sec.get("hours", ""),
                "prereq": "", "group": cu.get("group", ""), "time": co["time"], "teacher": co.get("teacher", ""),
                "slots": co["slots"], "transfer_ok": False, "section": co["section"],
                "note": f"เรียนแทน {co.get('instead_of')} (เทียบโอนได้) ที่ห้อง {co['section']}"}

    courses2 = [full(c) for c in t2["courses"]]
    dropped = []
    for code in sorted(xfer):
        d = copy.deepcopy(old2[code])
        d["transfer_ok"] = True
        dropped.append(d)
    plan1570 = []
    pool = list(old1570)
    for co in t1570["courses"]:
        if co.get("kind") != "ตามแผน":
            continue
        m = next(x for x in pool if x["code"] == co["code"] and x["name"] == co["name"])
        pool.remove(m)
        plan1570.append(m)
    later = [
        dict(p["later"][0], credits=sum(c["credits"] for c in courses2), courses=courses2, dropped=dropped),
        dict(p["later"][1], credits=sum(c["credits"] for c in plan1570), courses=plan1570, dropped=[]),
        p["later"][2],
    ]
    extra = [{"code": c["code"], "name": c["name"], "credits": c["credits"],
              "group": curr.get(c["code"], {}).get("group", ""), "status": c.get("note") or "เทียบไม่ได้",
              "suggest": "1/2570", "with": ""} for c in t1570["courses"] if c.get("kind") == "เรียนเพิ่ม"]
    extra += [{"code": c["code"], "name": c["name"], "credits": c["credits"], "group": curr.get(c["code"], {}).get("group", ""),
               "status": c.get("note") or "เทียบไม่ได้", "suggest": SUMMER, "with": ""} for c in summer]
    load = {"2/2569": t2["credits"], "1/2570": t1570["credits"], "2/2570": t2570["credits"]}

    # ---- term-2 schedule ----
    own = [c for c in t2["courses"] if c["section"] == "CE.6921"]
    options = []
    rep_left = list(reps)
    for o in s.get("options", []):
        o = copy.deepcopy(o)
        o["pick"] = None
        r = next((r for r in rep_left if any(c["code"] == r["code"] and c["section"] == r["section"] for c in o["candidates"])), None)
        if r:  # the course taken in a freed slot also fills this slot
            o["pick"] = {"section": r["section"], "code": r["code"], "name": r["name"], "time": r["time"]}
            for c in o["candidates"]:  # its old clash was with the course that is now transferred
                if c["code"] == r["code"] and c["section"] == r["section"]:
                    c.update(status="ว่าง", clash=[], moves=[])
            rep_left.remove(r)
        if o["pick"] or any(x["code"] == o["code"] for x in extra):
            options.append(o)
    for r in rep_left:
        options.append({"code": r["code"], "name": f"{r['name']} (เรียนแทน {r['instead_of']} ที่เทียบโอนได้)",
                        "credits": r["credits"], "offered": True, "blocked": "",
                        "candidates": [{"section": r["section"], "code": r["code"], "name": r["name"], "credits": r["credits"],
                                        "time": r["time"], "teacher": r.get("teacher", ""), "status": "ว่าง", "clash": [],
                                        "moves": [], "slots": r["slots"]}],
                        "pick": {"section": r["section"], "code": r["code"], "name": r["name"], "time": r["time"]}})
    term2_credits = sum(c["credits"] for c in own)
    s.update(
        term2=[{k: c[k] for k in ("code", "name", "credits", "time", "teacher", "slots")} for c in own],
        term2_dropped=[{k: d[k] for k in ("code", "name", "credits", "time")} for d in dropped],
        term2_credits=term2_credits,
        opportunities=[], opp_credits=0,
        options=options,
        load_with_picks=term2_credits + sum(o["credits"] for o in options if o["pick"]),
        early=[x for x in s.get("early", []) if x["code"] not in {r["code"] for r in reps}],
    )
    later_credits = sum(t["credits"] for t in later)
    extra_credits = sum(x["credits"] for x in extra)
    p.update(
        transfer=[{k: r.get(k) for k in ("ce_code", "ce_name", "credits", "group", "src_code", "src_name", "src_grade",
                                         "src_credits", "tier", "credit_short", "basis")} for r in filled],
        transfer_credits=sum(r["credits"] for r in filled),
        transfer_short_credits=sum(r["credits"] for r in filled if r["credit_short"]),
        later=later, later_credits=later_credits, extra=extra, extra_credits=extra_credits, load=load,
        # the group timetable itself is 23 นก.; flag only loads above it (2/2569) or above 22 (other terms)
        over=[k for k, v in load.items() if v > (sections["CE.6921"]["credits"] if k == "2/2569" else 22)],
        earned_credits=conf["credits"]["earned"], remaining_credits=later_credits + extra_credits,
    )
    total = p["t1_credits"] + p["transfer_credits"] + later_credits + extra_credits
    assert round(total) == 126, (e["no"], total)


def main():
    data = json.loads(SNAPSHOT.read_text(encoding="utf-8"))
    plan = json.loads(PLAN.read_text(encoding="utf-8"))
    sections = json.loads(SECTIONS.read_text(encoding="utf-8"))["sections"]
    curr = {c["code"]: c for c in json.loads(CURR.read_text(encoding="utf-8"))["courses"]}
    conf = {s["no"]: s for s in plan["students"]}
    for e in data:
        c = conf.get(e["no"])
        if not c or not e.get("plan"):
            continue
        filled = apply_transfer(e, c, curr)
        apply_plan(e, c, filled, sections, curr)
        e["confirmed"] = {"decided": plan["decided"], "group": c["group"]}
        print(f"{e['no']:>2} เทียบโอน {(e['transfer'] or {}).get('total_credits', 0):>3} · 2/2569 {e['plan']['load']['2/2569']} "
              f"· 1/2570 {e['plan']['load']['1/2570']} · ต้องเรียนเพิ่ม {e['plan']['extra_credits']}")
    html = HTML.read_text(encoding="utf-8")
    line = "const DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";"
    new, n = re.subn(r"^const DATA = \[.*\];\s*$", lambda _: line, html, count=1, flags=re.M)
    assert n == 1, "DATA line not found"
    backup = HTML.with_name(f"{HTML.stem}.bak-{datetime.now():%Y%m%d-%H%M%S}.html")
    shutil.copy2(HTML, backup)
    HTML.write_text(new, encoding="utf-8")
    print(f"\nเขียน DATA ใหม่ลง {HTML.name} แล้ว (สำรองเดิมไว้ที่ {backup.name})")


if __name__ == "__main__":
    main()
