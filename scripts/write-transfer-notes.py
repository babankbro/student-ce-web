"""Rewrite the vault's transfer-draft notes from the (confirmed) DATA in "ใบเกรด CE.6921.html".

Writes, for CE.6921 รุ่น 69:
  * เทียบโอน/รุ่น 69/<student>.md          whole note per student (draft table + what changed at confirmation)
  * นักศึกษา/<student>.md                   sections "แผนการเรียน / ภาค 2/2569 / ร่างเทียบโอน (รุ่น 69)"
  * เทียบโอน/ร่างเทียบโอน 69.md             status, per-student summary, per-course counts, unmatched list
  * เทียบโอน/ร่างเทียบโอน 69.json           transfer fields per student (candidate "rows" kept)
Run after apply-confirmed-to-html.py:  python scripts/write-transfer-notes.py
"""
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

VAULT = Path(__file__).resolve().parents[2] / "69" / "CE.6921"
HTML = VAULT / "ใบเกรด CE.6921.html"
PLAN = VAULT / "เทียบโอน" / "แผนการเรียน 69 ยืนยัน.json"
SYM = {1: "✅ บรรทัดฐาน 67", 2: "🔁 รหัสเดิม", 3: "💡 เสนอใหม่"}
GO = ["หมวดศึกษาทั่วไป", "วิชาแกน/พื้นฐานวิศวกรรม", "วิชาเฉพาะสาขา", "วิชาเลือกสาขา", "หมวดเลือกเสรี"]


def stem(e):
    first = re.sub(r"^(นางสาว|นาย|นาง)", "", e["name"])
    return f"{e['sid']} {first}"


def tiers(t):
    return {int(k): v for k, v in (t.get("credits_by_tier") or {}).items()}


def replace_section(text, head, body):
    pat = re.compile(rf"^{re.escape(head)}\n.*?(?=^## |\Z)", re.S | re.M)
    if not pat.search(text):
        return text
    return pat.sub(lambda _: f"{head}\n{body.rstrip()}\n\n", text, count=1)


def draft_note(e, c, decided):
    m, t = e["main"], e["transfer"]
    bt, bg = tiers(t), t["credits_by_group"]
    L = ["---", f"รหัสนักศึกษา: {e['sid']}", f"ชื่อ: {e['name']}", "รุ่น: 69", f"สาขาเดิม: {m['field']}",
         f"สถานศึกษาเดิม: {m['school']}", f"GPA_ปวส: {m['gpa']}", f"หน่วยกิตเทียบได้_ร่าง: {t['total_credits']}",
         f"หน่วยกิต_GE_ร่าง: {t['ge_credits']}", f"หน่วยกิต_เฉพาะ_ร่าง: {t['spec_credits']}",
         f"หน่วยกิต_ต้นทางครบ_ร่าง: {t['credits_full']}", f"สถานะ: ร่าง ปรับตามที่อาจารย์ที่ปรึกษายืนยัน {decided}",
         "tags: [เทียบโอน, รุ่น69, ร่าง]", "---", "", f"# ร่างเทียบโอน {e['name']} (รุ่น 69)", "",
         f"> [!warning] ร่างจากใบเกรดที่ถอดด้วย OCR และบรรทัดฐานรุ่น 67 ปรับตามที่อาจารย์ที่ปรึกษายืนยัน {decided}"
         " (รายวิชาภาค 2/2569 และกฎ วิชา ปวส. หนึ่งวิชาเทียบได้หนึ่งวิชา) ยังไม่ผ่านการพิจารณาของคณะกรรมการ", "",
         f"- นักศึกษา: [[{stem(e)}]] · แผน: [[แผนการเรียน 69 ยืนยัน]] (กลุ่ม {c['group']}) · "
         f"[[เทียบโอน/แผนการเรียน 69/{stem(e)}|แผนการเรียนรายคน]]",
         f"- สาขาเดิม: {m['field']} · {m['school']} · GPA ปวส. {m['gpa']} · เอกสาร: {m['doc_type']}",
         "- เกณฑ์: วิชา ปวส. เกรด ≥ 2.0 · หนึ่งวิชาเทียบได้หนึ่งวิชา (เทียบ 2→1 ได้เมื่อหน่วยกิตไม่ครบ) · "
         "บรรทัดฐาน [[ประวัติการเทียบโอน 67]] · [[รายวิชาหลักสูตร วศ.บ. วิศวกรรมคอมพิวเตอร์]]", ""]
    changes = [f"✔ ยืนยันเทียบ {x['code']} {x['name']} ← " + " + ".join(f"{s['code']} {s['name']}" for s in x["sources"])
               + (f" ({x['status']})" if x["status"] != "ยืนยัน" else "") for x in c["confirmed"] + c["pending"]]
    changes += [f"สลับต้นทาง {w['slot']} {w['slot_name']}: เดิม {w['from']} → {w['to']} ({w['why']})".replace(" ()", "")
                for w in c["swaps"]]
    changes += [f"เรียนแทนในภาค 2/2569: {r['code']} {r['name']} ({r['section']} {r['time']}) แทน {r['instead_of']}"
                for r in c["replacements"]]
    if changes:
        L += [f"## สิ่งที่เปลี่ยนเมื่อยืนยัน {decided}", ""] + [f"- {x}" for x in changes] + [""]
    L += ["## สรุปหน่วยกิตในร่าง", "", "| กลุ่ม | หน่วยกิต |", "|---|---|"]
    L += [f"| {g} | {bg[g]} |" for g in GO if g in bg] + [f"| **รวม** | **{t['total_credits']}** |", "",
                                                          "| ระดับหลักฐาน | หน่วยกิต |", "|---|---|"]
    L += [f"| {SYM[k]} | {v} |" for k, v in sorted(bt.items()) if k in SYM]
    L += [f"| ⚠️ วิชาต้นทางมีหน่วยกิตน้อยกว่าวิชาปลายทาง | {t['credits_short']} (หน่วยกิตที่ต้นทางครบ {t['credits_full']}) |", "",
          "## ตารางเทียบรายวิชา (เรียงตามรายวิชาหลักสูตร)", "",
          "| กลุ่ม | รหัส มกส. | ชื่อวิชา มกส. | นก. | วิชา ปวส. ที่ใช้เทียบ | เกรด | หลักฐาน | ที่มา/หมายเหตุ |",
          "|---|---|---|---|---|---|---|---|"]
    for r in t["result"]:
        if r["src_code"]:
            L.append(f"| {r['group']} | {r['ce_code']} | {r['ce_name']} | {r['credits']} | {r['src_code']} {r['src_name']} "
                     f"({r['src_credits']} นก. {r['src_term']}){' ⚠️' if r['credit_short'] else ''} | {r['src_grade']} | "
                     f"{SYM.get(r['tier'], '')} | {r['basis']} |")
        else:
            L.append(f"| {r['group']} | {r['ce_code']} | {r['ce_name']} | {r['credits']} | — | | | {r.get('basis') or 'ต้องเรียน'} |")

    def table(title, rows, cols, fmt):
        out = ["", f"## {title}", "", "| " + " | ".join(cols) + " |", "|" + "---|" * len(cols)]
        return out + ([fmt(x) for x in rows] or ["| " + " | ".join(["—"] + [""] * (len(cols) - 1)) + " |"])

    cand = lambda x: f"| {x['src_code']} | {x['src_name']} | {x['grade']} | {', '.join(x.get('cands', []))} |"
    L += table("วิชา ปวส. ที่เข้าข่ายแต่เกรดต่ำกว่าเกณฑ์", t["low"], ["รหัส", "ชื่อวิชา", "เกรด", "คู่เทียบที่เป็นไปได้"], cand)
    L += table("วิชา ปวส. ที่เทียบได้แต่ยังไม่ถูกใช้", t["alt"], ["รหัส", "ชื่อวิชา", "เกรด", "คู่เทียบที่เป็นไปได้"], cand)
    L += table("วิชา ปวส. ที่ตรงกับวิชาในแผน (ต้องเรียนอยู่แล้ว ไม่นับในร่าง)", t["plan_conflict"],
               ["รหัส", "ชื่อวิชา", "เกรด", "วิชาในแผน"], cand)
    L += table("วิชา ปวส. ที่ยังไม่มีคู่เทียบ (ให้อาจารย์พิจารณา/อาจเสนอเป็นเลือกเสรี)", t["unmatched"],
               ["รหัส", "ชื่อวิชา", "นก.", "เกรด"],
               lambda x: f"| {x['src_code']} | {x['src_name']} | {x.get('credits', '')} | {x['grade']} |")
    if t.get("pass_prec"):
        L += ["", "## วิชาปรับพื้นฐาน (ผ.) ที่รุ่น 67 เคยเทียบ (ไม่นับในร่าง)", ""]
        L += [f"- {x['src_code']} {x['src_name']} ({x['grade']}) → {', '.join(x.get('cands', []))}" for x in t["pass_prec"]]
    return "\n".join(L) + "\n"


def student_sections(text, e, c, decided):
    extra = [co for tm in c["terms"] for co in tm["courses"] if co.get("kind") == "เรียนเพิ่ม"]
    cr = c["credits"]
    text = replace_section(text, "## แผนการเรียน (รุ่น 69)", "\n".join([
        f"- โน้ตแผน: [[เทียบโอน/แผนการเรียน 69/{stem(e)}|แผนการเรียนรายคน]] · ฉบับยืนยัน {decided}: "
        f"[[แผนการเรียน 69 ยืนยัน]] (กลุ่ม {c['group']})",
        f"- ได้แล้ว {cr['earned']} นก. (พื้นฐานร่วม 1/2569 {cr['t1']} + เทียบโอน {cr['transfer']}) · ต้องเรียนต่อ {cr['remaining']} นก.",
        "- วิชาเรียนเพิ่มนอกแผน: " + (", ".join(f"{x['code']} {x['name']}" for x in extra) or "ไม่มี"),
    ]))
    t2 = c["terms"][0]
    xfer = [f"{x['code']} {x['name']}" for x in c["confirmed"] + c["pending"]]
    reps = [f"{r['code']} {r['name']} ({r['section']} {r['time']})" for r in c["replacements"]]
    text = replace_section(text, "## ภาค 2/2569 (รุ่น 69)", "\n".join([
        f"- ลงเรียน {t2['credits']} นก." + (f" · ไม่ต้องลง (เทียบโอนได้): {', '.join(xfer)}" if xfer else " ตามตาราง CE.6921 ทุกวิชา"),
        *([f"- เรียนแทนในเวลาที่ว่าง: {', '.join(reps)}"] if reps else []),
        f"- รายละเอียด: [[แผนการเรียน 69 ยืนยัน]] · [[เทียบโอน/แผนการเรียน 69/{stem(e)}|แผนการเรียนรายคน]]",
    ]))
    t = e.get("transfer")
    if t:
        bt = tiers(t)
        text = replace_section(text, "## ร่างเทียบโอน (รุ่น 69)", "\n".join([
            f"- โน้ตร่าง: [[เทียบโอน/รุ่น 69/{stem(e)}|ร่างเทียบโอน]] (ปรับตามที่อาจารย์ที่ปรึกษายืนยัน {decided})",
            f"- หน่วยกิตในร่าง: รวม {t['total_credits']} (GE {t['ge_credits']} / เฉพาะ-แกน-เลือก {t['spec_credits']}) · "
            + " · ".join(f"{SYM[k]} {v}" for k, v in sorted(bt.items()) if k in SYM) + f" · ⚠️ ต้นทางหน่วยกิตไม่ครบ {t['credits_short']}",
            f"- วิชา ปวส. ที่ยังไม่มีคู่เทียบ {len(t['unmatched'])} วิชา · เกรดไม่ถึงเกณฑ์ {len(t['low'])} วิชา",
        ]))
    return text


def summary_note(data, plan):
    f = VAULT / "เทียบโอน" / "ร่างเทียบโอน 69.md"
    text = f.read_text(encoding="utf-8")
    decided = plan["decided"]
    text = re.sub(r"^สถานะ: .*$", f"สถานะ: ร่าง ปรับตามที่อาจารย์ที่ปรึกษายืนยัน {decided}", text, count=1, flags=re.M)
    text = re.sub(r"^> \[!warning\] .*$",
                  f"> [!warning] ร่างอัตโนมัติ สร้าง 13 พ.ย. 2569 ปรับตามที่อาจารย์ที่ปรึกษายืนยัน {decided} "
                  "(รายวิชาภาค 2/2569, เทียบ EN-012-313 แบบ 2→1, วิชา ปวส. หนึ่งวิชาเทียบได้หนึ่งวิชา) ดู [[แผนการเรียน 69 ยืนยัน]] "
                  "ยังไม่ผ่านการพิจารณาของคณะกรรมการ", text, count=1, flags=re.M)
    text = text.replace("วิชา ปวส. หนึ่งวิชาใช้เทียบได้หนึ่งวิชา ยกเว้นโครงงานที่รุ่น 67 เทียบเป็น EN-012-211 + EN-012-212",
                        "วิชา ปวส. หนึ่งวิชาใช้เทียบได้หนึ่งวิชาเท่านั้น (อาจารย์ที่ปรึกษากำหนด 14 พ.ย. 2569 รวมถึงโครงงาน "
                        "ซึ่งรุ่น 67 เคยเทียบเป็นทั้ง EN-012-211 และ EN-012-212) · หน่วยกิตไม่ครบเทียบ 2→1 ได้")
    text = re.sub(r"^- นักศึกษาที่ยังไม่มีใบเกรด.*$",
                  "- นักศึกษาที่ยังไม่มีใบเกรด (15 กฤตยชญ์) ยังทำร่างไม่ได้ · 13 ภูริช ได้ รบ.1 หน้า 1 แล้ว (14 พ.ย. 2569) "
                  "ร่างปรับใหม่ ยังขาดหน้า 2", text, count=1, flags=re.M)
    rows = ["| ลำดับ | ชื่อ | สาขาเดิม | GE | เฉพาะ/แกน/เลือก | รวม | ต้นทางครบ | ✅ 67 | 🔁 รหัสเดิม | 💡 ใหม่ | ไม่มีคู่เทียบ | เกรดไม่ถึง | โน้ต |",
            "|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
    per = defaultdict(lambda: Counter())
    srcs = defaultdict(Counter)
    unmatched = Counter()
    names = {}
    for e in data:
        t = e.get("transfer")
        if not t:
            continue
        bt = tiers(t)
        rows.append(f"| {e['no']} | {e['name']} | {e['main']['field']} | {t['ge_credits']} | {t['spec_credits']} | "
                    f"**{t['total_credits']}** | {t['credits_full']} | {bt.get(1, 0)} | {bt.get(2, 0)} | {bt.get(3, 0)} | "
                    f"{len(t['unmatched'])} | {len(t['low'])} | [[เทียบโอน/รุ่น 69/{stem(e)}\\|ร่าง]] |")
        for r in t["result"]:
            if r["src_code"]:
                per[(r["ce_code"], r["ce_name"], r["group"])][r["tier"]] += 1
                srcs[r["ce_code"]][f"{r['src_code']} {r['src_name']}"] += 1
        for u in t["unmatched"]:
            unmatched[u["src_code"], u["src_name"]] += 1
    text = re.sub(r"(## สรุปรายคน \(หน่วยกิตในร่าง\)\n\n).*?(?=\n\n)", lambda mm: mm.group(1) + "\n".join(rows), text, count=1, flags=re.S)
    rank = lambda g: GO.index(g) if g in GO else len(GO)
    crow = ["| รหัส | ชื่อวิชา | กลุ่ม | ✅ 67 | 🔁 | 💡 | รวม | วิชา ปวส. ที่ใช้ (จำนวน) |", "|---|---|---|---|---|---|---|---|"]
    for (code, name, grp), cnt in sorted(per.items(), key=lambda kv: (rank(kv[0][2]), kv[0][0])):
        used = "; ".join(f"{k} ({v})" for k, v in srcs[code].most_common())
        crow.append(f"| {code} | {name} | {grp} | {cnt[1]} | {cnt[2]} | {cnt[3]} | {sum(cnt.values())} | {used} |")
    text = re.sub(r"(## รายวิชาหลักสูตรที่มีผู้เทียบได้ในร่าง \(จำนวนคน\)\n\n).*?(?=\n\n|\Z)",
                  lambda mm: mm.group(1) + "\n".join(crow), text, count=1, flags=re.S)
    urow = ["| จำนวนคน | รหัส | ชื่อวิชา |", "|---|---|---|"]
    urow += [f"| {n} | {code} | {name} |" for (code, name), n in sorted(unmatched.items(), key=lambda kv: (-kv[1], kv[0]))]
    text = re.sub(r"(## วิชา ปวส\. 2567 ที่ยังไม่มีคู่เทียบเลย[^\n]*\n\n).*?(?=\n\n|\Z)",
                  lambda mm: mm.group(1) + "\n".join(urow), text, count=1, flags=re.S)
    f.write_text(text.rstrip() + "\n", encoding="utf-8")


def main():
    html = HTML.read_text(encoding="utf-8")
    data = json.loads(re.search(r"^const DATA = (\[.*\]);\s*$", html, re.M).group(1))
    plan = json.loads(PLAN.read_text(encoding="utf-8"))
    conf = {s["no"]: s for s in plan["students"]}
    decided = plan["decided"]
    n_draft = n_student = 0
    for e in data:
        c = conf.get(e["no"])
        if not c:
            continue
        if e.get("transfer") and e.get("main"):
            (VAULT / "เทียบโอน" / "รุ่น 69" / f"{stem(e)}.md").write_text(draft_note(e, c, decided), encoding="utf-8")
            n_draft += 1
        sf = VAULT / "นักศึกษา" / f"{stem(e)}.md"
        if sf.exists():
            sf.write_text(student_sections(sf.read_text(encoding="utf-8"), e, c, decided), encoding="utf-8")
            n_student += 1
    summary_note(data, plan)
    J = VAULT / "เทียบโอน" / "ร่างเทียบโอน 69.json"
    dj = json.loads(J.read_text(encoding="utf-8"))
    by_no = {e["no"]: e for e in data}
    for x in dj:
        t = (by_no.get(x.get("roster_no")) or {}).get("transfer")
        if t:
            x.update({k: v for k, v in t.items() if k in x and k != "rows"})
    J.write_text(json.dumps(dj, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"โน้ตร่างรายคน {n_draft} ไฟล์ · โน้ตนักศึกษา {n_student} ไฟล์ · ร่างเทียบโอน 69.md/.json")


if __name__ == "__main__":
    main()
