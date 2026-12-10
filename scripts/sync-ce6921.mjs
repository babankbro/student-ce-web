// Pull the latest CE.6921 data out of the Obsidian vault for the React app.
//  - `const DATA = [...]` in "ใบเกรด CE.6921.html"  -> public/data/ce6921/data.json
//  - folder "ใบเกรด/" (PDF/JPG originals + page PNGs) -> public/data/ce6921/ใบเกรด/
//  - small meta (student count, sync time)          -> src/generated/ce6921-meta.json (home card)
// The page itself is rendered by React (src/features/ce6921); only the data comes from the HTML.
//
// Usage: npm run sync        (source folder can be overridden with CE6921_SRC=...)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.resolve(root, process.env.CE6921_SRC ?? '../69/CE.6921');
const htmlSrc = path.join(src, 'ใบเกรด CE.6921.html');
const docsSrc = path.join(src, 'ใบเกรด');
const outDir = path.join(root, 'public', 'data', 'ce6921');
const metaOut = path.join(root, 'src', 'generated', 'ce6921-meta.json');

if (!fs.existsSync(htmlSrc)) {
  console.error(`ไม่พบไฟล์ต้นฉบับ: ${htmlSrc}`);
  process.exit(1);
}

const html = fs.readFileSync(htmlSrc, 'utf8');
// The page keeps all of its data on one line: `const DATA = [...];`
const m = html.match(/^const DATA = (\[.*\]);\s*$/m);
if (!m) {
  console.error('ไม่พบบรรทัด `const DATA = [...]` ในไฟล์ HTML (รูปแบบไฟล์อาจเปลี่ยน)');
  process.exit(1);
}
const data = JSON.parse(m[1]);

fs.rmSync(outDir, { recursive: true, force: true });
fs.rmSync(path.join(root, 'public', 'embed'), { recursive: true, force: true }); // old iframe layout
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'data.json'), JSON.stringify(data));
fs.cpSync(docsSrc, path.join(outDir, 'ใบเกรด'), { recursive: true });

// Term 2/2569 timetables of every CE section (other rooms are shown on each student's schedule)
const schedJson = path.join(src, 'หลักสูตร', 'ตารางเรียน 2-2569.json');
const schedPdfDir = path.join(src, 'หลักสูตร', 'ตารางเรียน 2-2569');
if (fs.existsSync(schedJson)) {
  fs.copyFileSync(schedJson, path.join(outDir, 'sections-2-2569.json'));
  if (fs.existsSync(schedPdfDir)) fs.cpSync(schedPdfDir, path.join(outDir, 'ตารางเรียน'), { recursive: true });
} else {
  console.warn(`ไม่พบ ${schedJson} — จะไม่แสดงตารางเรียนห้องอื่น`);
}

// Confirmed transfers + per-student plans (written by scripts/confirm-plan-2569.py)
const planJson = path.join(src, 'เทียบโอน', 'แผนการเรียน 69 ยืนยัน.json');
if (fs.existsSync(planJson)) {
  fs.writeFileSync(path.join(outDir, 'plan-confirmed.json'), JSON.stringify(JSON.parse(fs.readFileSync(planJson, 'utf8'))));
} else {
  console.warn(`ไม่พบ ${planJson} — หน้าแผนการเรียน (ยืนยัน) จะว่าง`);
}

// Rows of the transfer forms (สวท.ทบ.15) for the "แบบฟอร์มเทียบโอน" page (student-ce-work/forms/make_forms_json.py)
const formsJson = path.join(src, 'เทียบโอน', 'แบบฟอร์ม 69.json');
if (fs.existsSync(formsJson)) {
  fs.copyFileSync(formsJson, path.join(outDir, 'forms.json'));
} else {
  console.warn(`ไม่พบ ${formsJson} — หน้าแบบฟอร์มเทียบโอนจะว่าง`);
}

// Clean Word copies of the forms (no highlight) offered for download on the "แบบฟอร์มเทียบโอน" page
const formsDocs = path.join(src, 'เทียบโอน', 'แบบฟอร์ม 69 Word');
if (fs.existsSync(formsDocs)) fs.cpSync(formsDocs, path.join(outDir, 'แบบฟอร์ม'), { recursive: true });
// PDF copies of the same forms (exported by Word), same GE/ and เฉพาะสาขา/ folders
const formsPdf = path.join(src, 'เทียบโอน', 'แบบฟอร์ม 69 PDF');
if (fs.existsSync(formsPdf)) fs.cpSync(formsPdf, path.join(outDir, 'แบบฟอร์ม PDF'), { recursive: true });

fs.mkdirSync(path.dirname(metaOut), { recursive: true });
fs.writeFileSync(
  metaOut,
  JSON.stringify({ students: data.length, syncedAt: new Date().toISOString() }, null, 2) + '\n',
);

const files = fs.readdirSync(path.join(outDir, 'ใบเกรด'), { recursive: true }).length;
console.log(`sync CE.6921: ${data.length} students, data.json ${fs.statSync(path.join(outDir, 'data.json')).size} bytes, ใบเกรด ${files} entries`);
