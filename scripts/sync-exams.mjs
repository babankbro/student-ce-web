// Copy each course's exam score summary (built locally by that course's build_summary.py),
// the graded answer sheets (one PDF per student per exam) and the grading record behind them
// (transcribed answers, per-question level + reason, multiple-choice answers) into the app.
// All of it holds student names, IDs and scores, so nginx serves it only with the exams password
// (see nginx.conf, locations /data/exams/ and /data/exams/files/).
//  - one summary HTML per course below      -> public/data/exams/<id>.html
//  - answer-sheet list + scores per course   -> public/data/exams/<id>.files.json
//  - grading record per exam and room        -> public/data/exams/detail/<id>/<exam>-<room>.json
//  - answer-sheet PDFs                       -> exam-files/<id>/<exam>-<room>/<id>_<exam>-<room>_<NN>.pdf
//    (kept outside public/data so a deploy only uploads new or changed PDFs, see deploy.sh)
//  - course list + counts + sync time (no student data) -> src/generated/exams-meta.json (home card, /exams)
//
// The grading record comes from each exam's grading folder (exam-scan-grading skill):
// exam.json (questions, points, key, MC key + scoring), students.json (transcription, MC answers,
// transcription notes) and grades/<file>.json (AI-proposed level % + reason per question).
// Scores are computed the same way as the courses' build_summary.py: written = Σ points × level%
// over answered questions, MC = correct/wrong/blank per exam.json, not below 0. Adjustments the
// teacher made in the grading HTML live in that browser's localStorage and are not included.
//
// Rebuild a summary first when its grades change:
//   EN-001-019  python D:/work/KSU/COM_CORE/exams/summary/build_summary.py
//   EN-001-020  python D:/work/KSU/Problem/exams/summary/build_summary.py
//   EN-012-314  python D:/work/KSU/Lecture/AI/exams/build_summary.py --web   (scores only, no answer-sheet images)
//
// Usage: npm run sync        (source root can be overridden with EXAMS_SRC=...)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcRoot = path.resolve(root, process.env.EXAMS_SRC ?? '../../..'); // D:/work/KSU
const outDir = path.join(root, 'public', 'data', 'exams');
const filesDir = path.join(root, 'exam-files');
const metaOut = path.join(root, 'src', 'generated', 'exams-meta.json');

// sheets: one per exam and room — `dir` holds the per-student PDFs ("NN_ชื่อ.pdf"),
// `grading` is that exam's grading folder (exam.json, students.json, grades/; file names overridable)
const COURSES = [
  {
    id: 'en-001-019',
    code: 'EN-001-019',
    title: 'แก่นวิศวกรรมคอมพิวเตอร์',
    exams: 'กลางภาค + ปลายภาค (อัตนัย + ปรนัย)',
    rooms: ['CE6921', 'CE6941'],
    src: 'COM_CORE/exams/summary/สรุปคะแนน_EN-001-019_กลางภาค-ปลายภาค_1-2569.html',
    sheets: [
      { exam: 'mid', room: 'CE6921', dir: 'COM_CORE/exams/กระดาษคำตอบ CE6921 แยกรายคน', grading: 'COM_CORE/exams/grading' },
      { exam: 'mid', room: 'CE6941', dir: 'COM_CORE/exams/midterm_CE6941/กระดาษคำตอบ CE6941 กลางภาค แยกรายคน', grading: 'COM_CORE/exams/midterm_CE6941/grading' },
      { exam: 'final', room: 'CE6921', dir: 'COM_CORE/exams/final_CE6921/กระดาษคำตอบ CE6921 ปลายภาค แยกรายคน', grading: 'COM_CORE/exams/final_CE6921/grading' },
      { exam: 'final', room: 'CE6941', dir: 'COM_CORE/exams/final_CE6941/กระดาษคำตอบ CE6941 ปลายภาค แยกรายคน', grading: 'COM_CORE/exams/final_CE6941/grading' },
    ],
  },
  {
    id: 'en-001-020',
    code: 'EN-001-020',
    title: 'การเขียนโปรแกรมและแก้ปัญหา',
    exams: 'กลางภาค + ปลายภาค (อัตนัย + ปรนัย)',
    rooms: ['CE6841', 'CE6921'],
    src: 'Problem/exams/summary/สรุปคะแนน_PS_กลางภาค-ปลายภาค_1-2569.html',
    sheets: [
      { exam: 'mid', room: 'CE6841', dir: 'Problem/exams/กระดาษคำตอบ EN-001-020 แยกรายคน', grading: 'Problem/exams/grading' },
      { exam: 'mid', room: 'CE6921', dir: 'Problem/exams/กระดาษคำตอบ CE6921 แยกรายคน', grading: 'Problem/exams/grading-CE6921' },
      { exam: 'final', room: 'CE6841', dir: 'Problem/exams/กระดาษคำตอบปลายภาค CE6841 แยกรายคน', grading: 'Problem/exams/grading-final-CE6841' },
      { exam: 'final', room: 'CE6921', dir: 'Problem/exams/กระดาษคำตอบปลายภาค CE6921 แยกรายคน', grading: 'Problem/exams/grading-final-CE6921' },
    ],
  },
  {
    id: 'en-012-314',
    code: 'EN-012-314',
    title: 'ปัญญาประดิษฐ์',
    exams: 'กลางภาค + ปลายภาค (อัตนัยรายข้อ)',
    rooms: ['CE6741', 'CE6821'],
    src: 'Lecture/AI/exams/สรุปคะแนน AI ทุกการสอบ (เว็บ).html',
    sheets: [
      { exam: 'mid', room: 'CE6741', dir: 'Lecture/AI/exams/กระดาษคำตอบ AI midterm CE6741 แยกรายคน', grading: 'Lecture/AI/exams/grading_mid' },
      { exam: 'mid', room: 'CE6821', dir: 'Lecture/AI/exams/กระดาษคำตอบ AI midterm CE6821 แยกรายคน', grading: 'Lecture/AI/exams/grading_mid21' },
      { exam: 'final', room: 'CE6741', dir: 'Lecture/AI/exams/กระดาษคำตอบ AI final CE6741 แยกรายคน', grading: 'Lecture/AI/exams/grading_final', examFile: 'exam_CE6741.json', studentsFile: 'students_CE6741.json' },
      { exam: 'final', room: 'CE6821', dir: 'Lecture/AI/exams/กระดาษคำตอบ AI final CE6821 แยกรายคน', grading: 'Lecture/AI/exams/grading_final', examFile: 'exam_CE6821.json', studentsFile: 'students_CE6821.json' },
    ],
  },
];
const EXAM_LABEL = { mid: 'กลางภาค', final: 'ปลายภาค' };

const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
// Python's round(x, 2), which the summaries use: correctly rounded, exact ties to even.
// toFixed is correctly rounded too but breaks exact ties upward; for a double, an exact tie at
// 2 decimals is only ever …125/…375/…625/…875 (x·8 an odd integer).
const round2 = (x) => {
  const a = Math.abs(x);
  let cents = Math.round(Number(a.toFixed(2)) * 100);
  if (Number.isInteger(a * 8) && (a * 8) % 2 === 1) {
    const lo = Math.floor(a * 100);
    cents = lo % 2 === 0 ? lo : lo + 1;
  }
  return (Math.sign(x) * cents) / 100;
};
// Python's sum() of floats (3.12+): Neumaier compensated summation, so the written score is the
// same double the summaries' build_summary.py gets before rounding.
const pySum = (xs) => {
  let hi = 0;
  let lo = 0;
  for (const x of xs) {
    const t = hi + x;
    lo += Math.abs(hi) >= Math.abs(x) ? hi - t + x : x - t + hi;
    hi = t;
  }
  return lo && Number.isFinite(lo) ? hi + lo : hi;
};

// one exam's grading record: questions, MC rule and, per student file, answers + grades + scores
function loadGrading(course, sheet) {
  const base = path.join(srcRoot, sheet.grading);
  const examFile = path.join(base, sheet.examFile ?? 'exam.json');
  const studentsFile = path.join(base, sheet.studentsFile ?? 'students.json');
  for (const f of [examFile, studentsFile]) {
    if (!fs.existsSync(f)) fail(`${course.code} ${sheet.exam} ${sheet.room}: ไม่พบ ${f}`);
  }
  const exam = readJson(examFile);
  const pts = Object.fromEntries(exam.questions.map((q) => [q.q, Number(q.pts)]));
  const mc = exam.mc && Object.keys(exam.mc.key ?? {}).length
    ? { correct: 1, wrong: 0, blank: 0, ...exam.mc }
    : null;
  const full = {
    w: round2(Object.values(pts).reduce((a, b) => a + b, 0)),
    m: mc ? round2(Object.keys(mc.key).length * mc.correct) : 0,
  };

  const byFile = new Map();
  for (const s of readJson(studentsFile)) {
    const gp = path.join(base, 'grades', `${s.file}.json`);
    const grades = fs.existsSync(gp) ? readJson(gp).grades ?? {} : {};
    const written = s.written ?? {};
    const w = pySum(Object.keys(written).filter((q) => q in pts).map((q) => (pts[q] * (grades[q]?.pct ?? 0)) / 100));
    let m = 0;
    const answers = {};
    if (mc) {
      for (const [n, k] of Object.entries(mc.key)) {
        const a = String(s.mc?.[n] ?? '').trim().slice(0, 1).toUpperCase();
        answers[n] = a;
        m += !a ? mc.blank : a === k ? mc.correct : mc.wrong;
      }
    }
    byFile.set(s.file, {
      name: s.name,
      sid: s.sid,
      record: { written, grades, mc: mc ? answers : null, notes: s.notes || '' },
      w: round2(w),
      m: round2(Math.max(m, 0)),
      total: round2(w + Math.max(m, 0)),
      graded: fs.existsSync(gp),
    });
  }

  return {
    head: {
      title: exam.title ?? '',
      subtitle: exam.subtitle ?? '',
      levels: exam.levels ?? [],
      questions: exam.questions.map(({ q, pts: p, text, key }) => ({ q, pts: Number(p), text: text ?? '', key: key ?? '' })),
      mc: mc && { key: mc.key, correct: mc.correct, wrong: mc.wrong, blank: mc.blank },
      full,
    },
    byFile,
  };
}

// copy one course's answer-sheet PDFs and write each exam's grading record;
// returns the list written to <id>.files.json
function syncSheets(course, sheets, keep) {
  const groups = [];
  for (const sheet of sheets) {
    const dir = path.join(srcRoot, sheet.dir);
    if (!fs.existsSync(dir)) fail(`ไม่พบโฟลเดอร์กระดาษคำตอบ ${course.code} ${sheet.exam} ${sheet.room}: ${dir}`);
    const { head, byFile } = loadGrading(course, sheet);

    const slug = `${sheet.exam}-${sheet.room.toLowerCase()}`;
    const destDir = path.join(filesDir, course.id, slug);
    fs.mkdirSync(destDir, { recursive: true });
    const seen = new Set();
    const students = [];
    const records = {};
    // numbered files ("NN_ชื่อ.pdf") follow the roster; a file without a number is a student
    // not on this room's roster who sat the exam here — listed last, keyed x1, x2, …
    const pdfs = fs.readdirSync(dir).filter((f) => /\.pdf$/i.test(f)).sort();
    let extra = 0;
    for (const f of pdfs) {
      const base = f.replace(/\.pdf$/i, '');
      const m = base.match(/^(\d+)[_ ]+(.*)$/);
      const no = m ? m[1].padStart(2, '0') : null;
      const key = no ?? `x${++extra}`;
      if (seen.has(key)) fail(`${dir}: เลขลำดับ ${key} ซ้ำกัน`);
      seen.add(key);

      const name = `${course.id}_${slug}_${key}.pdf`;
      const from = path.join(dir, f);
      const to = path.join(destDir, name);
      const st = fs.statSync(from);
      const old = fs.existsSync(to) ? fs.statSync(to) : null;
      if (!old || old.size !== st.size || old.mtimeMs < st.mtimeMs) {
        fs.copyFileSync(from, to);
        fs.utimesSync(to, st.atime, st.mtime);
      }
      keep.add(to);

      const info = byFile.get(base);
      if (!info) console.warn(`  ! ${course.code} ${sheet.exam} ${sheet.room}: ไม่มีผลการตรวจของ ${f}`);
      else if (!info.graded) console.warn(`  ! ${course.code} ${sheet.exam} ${sheet.room}: ไม่มี grades/${base}.json`);
      if (info) records[key] = info.record;
      students.push({
        key,
        no,
        name: info?.name ?? (m ? m[2] : base).trim(),
        sid: info?.sid ?? null,
        url: `/data/exams/files/${course.id}/${slug}/${name}`,
        size: st.size,
        score: info ? { w: info.w, m: info.m, total: info.total } : null,
      });
    }
    for (const file of byFile.keys()) {
      if (!pdfs.some((f) => f.replace(/\.pdf$/i, '') === file)) {
        console.warn(`  ! ${course.code} ${sheet.exam} ${sheet.room}: ${file} มีผลการตรวจแต่ไม่มี PDF`);
      }
    }
    students.sort((a, b) => (a.no === null) - (b.no === null) || String(a.no).localeCompare(String(b.no)));

    const detail = `detail/${course.id}/${slug}.json`;
    fs.mkdirSync(path.dirname(path.join(outDir, detail)), { recursive: true });
    fs.writeFileSync(path.join(outDir, detail), JSON.stringify({ ...head, students: records }) + '\n');
    groups.push({
      slug,
      exam: sheet.exam,
      label: EXAM_LABEL[sheet.exam],
      room: sheet.room,
      full: head.full,
      hasMc: Boolean(head.mc),
      detail: `/data/exams/${detail}`,
      students,
    });
  }
  return groups;
}

// remove PDFs left over from a previous sync (renamed or dropped files)
function prune(dir, keep) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      prune(p, keep);
      if (fs.readdirSync(p).length === 0) fs.rmdirSync(p);
    } else if (!keep.has(p)) {
      fs.rmSync(p);
    }
  }
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const keep = new Set();
const courses = [];
let sheetTotal = 0;
for (const { src, sheets, ...course } of COURSES) {
  const file = path.join(srcRoot, src);
  if (!fs.existsSync(file)) fail(`ไม่พบไฟล์สรุปคะแนน ${course.code}: ${file}`);
  const html = fs.readFileSync(file, 'utf8');
  // the summary page itself stays scores only; the answer sheets are separate PDFs below
  if (/<img[^>]+src="data:image\//.test(html)) {
    fail(`${course.code}: ไฟล์ ${file} มีภาพกระดาษคำตอบ (data:image) — สร้างฉบับเว็บที่มีแต่คะแนนก่อน`);
  }
  const out = `${course.id}.html`;
  fs.writeFileSync(path.join(outDir, out), html);

  const groups = syncSheets(course, sheets, keep);
  const sheetCount = groups.reduce((n, g) => n + g.students.length, 0);
  sheetTotal += sheetCount;
  fs.writeFileSync(path.join(outDir, `${course.id}.files.json`), JSON.stringify({ course: course.code, groups }, null, 1) + '\n');

  courses.push({ ...course, file: out, sheetCount, updatedAt: fs.statSync(file).mtime.toISOString() });
}
prune(filesDir, keep);

fs.mkdirSync(path.dirname(metaOut), { recursive: true });
fs.writeFileSync(metaOut, JSON.stringify({ syncedAt: new Date().toISOString(), courses }, null, 2) + '\n');
console.log(`exams: ${courses.length} summaries + ${sheetTotal} answer sheets with grading records -> ${path.relative(root, outDir)}, exam-files/`);
