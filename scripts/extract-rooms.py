"""Add classroom info to "ตารางเรียน 2-2569.json" by reading the official timetable PDFs.

Each cell of the PDF timetable grid reads like:
    [EN-012-206] สถาปัตยกรรมและโครงสร้างคอมพิวเตอร์ (CE 6921)  411 อาคาร 4  อาจารย์ธนกร
This script takes the text between "(CE xxxx)" and the teacher title, splits it into room and
building, and writes them to every matching slot as  slot["room"], slot["building"]
(matched by course code + day, in time order; the section's own PDF wins over copies in others).

Usage (from student-ce-web):  python scripts/extract-rooms.py [--dry-run]
Requires PyMuPDF (fitz). The JSON is backed up next to itself before it is overwritten.
"""
import json
import re
import shutil
import sys
from datetime import datetime
from pathlib import Path

import fitz  # PyMuPDF

SRC = Path(__file__).resolve().parents[1].parent / "69" / "CE.6921" / "หลักสูตร"
JSON_PATH = SRC / "ตารางเรียน 2-2569.json"
PDF_DIR = SRC / "ตารางเรียน 2-2569"

DAYS = ["จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์", "อาทิตย์"]
TITLE = re.compile(r"(ผู้ช่วยศาสตราจารย์|รองศาสตราจารย์|ศาสตราจารย์|อาจารย์|ดร\.)")
# The PDF cuts long building names at the cell edge; end them with "ฯ" instead of guessing.
BUILDING_FIXES = [
    (re.compile(r"^อาคารโรงงานสาขาวิชาวิศวกรรมคอมพิวเตอร์และระบบอัต\S*$"), "อาคารโรงงานสาขาวิชาวิศวกรรมคอมพิวเตอร์ฯ"),
    (re.compile(r"^อาคารปฏิบัติการกลางคณะวิศวกรรมศาสตร์และเทคโนโลยีอ\S*$"), "อาคารปฏิบัติการกลางคณะวิศวกรรมศาสตร์ฯ"),
]


def split_room(raw: str):
    """'411 อาคาร 4' -> ('ห้อง 411', 'อาคาร 4'); 'ห้องปฏิบัติการฝึกอบรมอาคารโรงงาน…' -> (lab, building)."""
    s = re.sub(r"\s+", " ", raw).strip()
    i = s.find("อาคาร")
    room, building = (s[:i].strip(), s[i:].strip()) if i >= 0 else (s, "")
    for pat, rep in BUILDING_FIXES:
        building = pat.sub(rep, building)
    if re.match(r"^\d", room):
        room = "ห้อง " + room
    return room, building


def cells_from_pdf(path: Path):
    """Yield (day, code, section, room, building) for every grid cell on every page."""
    lines = []
    for page in fitz.open(path):
        lines += page.get_text().splitlines()
    in_grid = False
    day = None
    buf = []

    def flush():
        if not buf or day is None:
            return None
        # words are split across lines without spaces; spaces inside a line are kept
        text = "".join(buf)
        m = re.match(r"\[([A-Z]{2}-\d{3}-\d{3})\].*?\((CE\s*\d{4})\)(.*)$", text)
        if not m:
            return None
        code, section, rest = m.group(1), m.group(2).replace(" ", "."), m.group(3)
        t = TITLE.search(rest)
        return (day, code, section, *split_room(rest[: t.start()] if t else rest))

    for raw in lines:
        l = raw.strip()
        if not in_grid:
            if l == "จันทร์":  # the week grid of a timetable page starts here
                in_grid, day, buf = True, l, []
            continue
        if l in DAYS or l.startswith("ISSUE:"):
            if (c := flush()):
                yield c
            buf = []
            if l in DAYS:
                day = l
            else:
                in_grid, day = False, None
            continue
        if l.startswith("["):
            if (c := flush()):
                yield c
            buf = []
        buf.append(raw)
    if (c := flush()):
        yield c


def main():
    dry = "--dry-run" in sys.argv
    data = json.loads(JSON_PATH.read_text(encoding="utf-8"))
    # rooms[pdf name][(section, code, day)] = ordered unique (room, building) seen in that PDF
    rooms = {}
    for pdf in sorted(PDF_DIR.glob("*.pdf")):
        per = rooms.setdefault(pdf.name, {})
        for day, code, section, room, building in cells_from_pdf(pdf):
            lst = per.setdefault((section, code, day), [])
            if not lst or lst[-1] != (room, building):
                lst.append((room, building))

    def lookup(sec, info, key):
        own = re.sub(r"\s*\(.*\)$", "", info.get("pdf", ""))
        for name in [own] + [n for n in rooms if n != own]:
            if key in rooms.get(name, {}):
                return rooms[name][key]
        return []

    missing = []
    for sec, info in data["sections"].items():
        for c in info["courses"]:
            by_day = {}
            for slot in sorted(c["slots"], key=lambda s: s["start"]):
                by_day.setdefault(slot["day"], []).append(slot)
            for day, slots in by_day.items():
                found = lookup(sec, info, (sec, c["code"], day))
                for i, slot in enumerate(slots):
                    rb = found[min(i, len(found) - 1)] if found else None
                    if rb:
                        slot["room"], slot["building"] = rb
                    else:
                        missing.append(f"{sec} {c['code']} {day} {slot['start']}:00")
                    print(f"{sec:8} {c['code']} {day:9} {slot['start']:02}-{slot['end']:02}  {rb}")

    if missing:
        print("\nไม่พบห้องเรียน:", ", ".join(missing))
    if dry:
        return
    backup = JSON_PATH.with_name(f"{JSON_PATH.stem}.bak-{datetime.now():%Y%m%d-%H%M%S}.json")
    shutil.copy2(JSON_PATH, backup)
    JSON_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\nบันทึกแล้ว: {JSON_PATH.name} (สำรองเดิมไว้ที่ {backup.name})")


if __name__ == "__main__":
    main()
