import { useEffect, useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { BASE, docUrl, shortName } from './lib.js';
import { Note } from './ui.jsx';

// Same rows as the Word forms (สวท.ทบ.15): one table for GE, one for the major courses,
// then the ปวส. transcript with every transferred course highlighted (evidence).
// Data: /data/ce6921/forms.json written by student-ce-work/forms/make_forms_json.py

let cache = null;
function useForms() {
  const [state, setState] = useState({ forms: null, error: null });
  useEffect(() => {
    let alive = true;
    cache ??= fetch('/data/ce6921/forms.json')
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .catch((e) => {
        cache = null;
        throw e;
      });
    cache.then(
      (forms) => alive && setState({ forms, error: null }),
      (error) => alive && setState({ forms: null, error }),
    );
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

const GROUPS = [
  ['GE', 'หมวดวิชาศึกษาทั่วไป (GE)'],
  ['เฉพาะสาขา', 'หมวดวิชาเฉพาะ / เลือกเสรี'],
];
const num = (x) => (Number.isInteger(x) ? String(x) : String(x ?? ''));
const descClass = (kind) => (kind === 'missing' ? 'fm-miss' : kind === 'near' ? 'fm-near' : '');

// Words highlighted in the descriptions of a transfer row, by KSU course — same as MARKS in forms/make_forms.py
// (advisor 3 ธ.ค. 2569: ภาษาไทยเชิงสร้างสรรค์ — "การนำเสนอ" / "การสื่อสาร" + the phrase of each paired course)
const MARKS = {
  'GE-020-003': new RegExp(
    '(' +
      [
        'การบริหารจัดการความต้องการและการสื่อสาร', // 31910-2001
        'การจัดเตรียมเอกสารที่เกี่ยวข้องกับการขอรับรองตามกระบวนการ', // 30001-1002
        'การเขียนและนำเสนอโครงงาน', 'จัดทำสื่อประกอบการนำเสนอ', // 30000-1202
        'การสาธิตและการนำเสนอ', 'การเขียนบันทึก\\s*รายงานการปฏิบัติงาน', // 30000-1203
        'พูดนำเสนอ\\s*สาธิตและเขียนรายงานขั้นตอนการปฏิบัติงาน', // 30000-1204
        'การเขียนแผนธุรกิจ', // 30001-1001
        '(?:การ)?(?:นำเสนอ|สื่อสาร)',
      ].join('|') +
      ')',
  ),
};
const marked = (text, re) =>
  re ? String(text ?? '').split(re).map((part, i) => (i % 2 ? <mark key={i} className="fm-mark">{part}</mark> : part)) : text;

const formDocUrl = (f, dir = 'แบบฟอร์ม') => `/data/ce6921/${encodeURIComponent(dir)}/${encodeURIComponent(f).replace(/%2F/g, '/')}`;
const formPdfUrl = (f) => formDocUrl(f, 'แบบฟอร์ม PDF');

function FormTable({ title, group, docx }) {
  return (
    <div className="card fm-card">
      <div className="fm-title">
        {title}
        {docx && (
          <a className="fm-btn fm-btn--sm" href={formDocUrl(docx)} download>⬇ ดาวน์โหลด Word</a>
        )}
      </div>
      <div className="scroll">
        <table className="fm">
          <thead>
            <tr>
              <th colSpan={6}>รายวิชาที่ขอเทียบโอน (ปวส.)</th>
              <th colSpan={5}>รายวิชาในหลักสูตร วศ.บ.วิศวกรรมคอมพิวเตอร์ (ที่เทียบโอนได้)</th>
            </tr>
            <tr>
              <th>ที่</th><th>รหัสวิชา</th><th>ชื่อวิชา</th><th>คำอธิบายรายวิชา</th><th>นก.</th><th>เกรด</th>
              <th>ที่</th><th>รหัสวิชา</th><th>ชื่อวิชา</th><th>คำอธิบายรายวิชา</th><th>นก.</th>
            </tr>
          </thead>
          {/* one row per ปวส. course; ลำดับ and the KSU course span the rows of a 2→1 pair (same as the Word form) */}
          {group.rows.map((r, i) => {
            const n = r.left.length;
            const pick = r.ce_code.includes('XXX');
            return (
              <tbody key={`${r.ce_code}-${i}`} className={`fm-grp ${r.approved ? '' : 'fm-wait'}`}>
                {r.left.map((x, k) => (
                  <tr key={x.code}>
                    {k === 0 && <td className="c" rowSpan={n}>{i + 1}</td>}
                    <td>{x.code}</td>
                    <td>{x.name}</td>
                    <td className={`fm-d ${descClass(x.kind)}`} title={x.used ? `ใช้คำอธิบายของ ${x.used}` : undefined}>{marked(x.desc, MARKS[r.ce_code])}</td>
                    <td className="c">{num(x.credits)}</td>
                    <td className="c">{x.grade}</td>
                    {k === 0 && (
                      <>
                        <td className="c" rowSpan={n}>{i + 1}</td>
                        <td rowSpan={n} className={pick ? 'fm-miss' : ''}>{pick ? '[ระบุรหัสวิชา]' : r.ce_code}</td>
                        <td rowSpan={n} className={pick ? 'fm-miss' : ''}>{r.ce_name}</td>
                        <td rowSpan={n} className={`fm-d ${r.ce_missing ? 'fm-miss' : ''}`}>
                          {marked(r.ce_desc, MARKS[r.ce_code])}
                          <div className="fm-basis">{r.approved ? '✔ อนุมัติแล้ว' : '⏳ รอยืนยัน'} · {r.basis}</div>
                        </td>
                        <td className="c" rowSpan={n}>{num(r.credits)}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            );
          })}
        </table>
      </div>
      <div className="fm-total">
        รวมเทียบโอนได้ <b>{group.courses}</b> รายวิชา จำนวน <b>{num(group.credits)}</b> หน่วยกิต
      </div>
    </div>
  );
}

function Evidence({ student, used, scans }) {
  const m = student.main;
  const files = m.local_files || [];
  const hit = m.courses.filter((c) => used[c.code]);
  return (
    <div className="card fm-card">
      <div className="fm-title">หลักฐาน: ผลการเรียน ปวส. (ใบ รบ.1) — ไฮไลต์ = วิชาที่ใช้เทียบโอน</div>
      <p className="fm-files">
        {m.school} · {m.field} · GPA {m.gpa} · ใช้เทียบโอน {hit.length} จาก {m.courses.length} วิชา · ต้นฉบับ:{' '}
        {files.map((f) => (
          <a key={f} href={docUrl(f)} download={f} target="_blank" rel="noopener noreferrer">⬇ {f}</a>
        ))}
      </p>
      {scans && (
        <div className="fm-scans">
          <p className="fm-files">
            <b>ภาพสแกนใบ รบ.1 ที่ไฮไลต์แล้ว ({scans.courses} วิชา):</b>{' '}
            <a href={docUrl(scans.pdf)} download target="_blank" rel="noopener noreferrer">⬇ ดาวน์โหลด PDF</a>
            {scans.pages.map((f, i) => (
              <a key={f} href={docUrl(f)} download target="_blank" rel="noopener noreferrer">⬇ หน้า {i + 1}</a>
            ))}
          </p>
          {scans.pages.map((f) => <img key={f} src={docUrl(f)} alt={f} loading="lazy" />)}
        </div>
      )}
      <div className="fm-title" style={{ marginTop: 12 }}>ตารางที่ถอดจากใบ รบ.1</div>
      <div className="scroll">
        <table className="fm fm-ev">
          <thead>
            <tr><th>ภาค</th><th>รหัสวิชา</th><th>ชื่อวิชา</th><th>นก.</th><th>เกรด</th><th>เทียบโอนเป็น</th></tr>
          </thead>
          <tbody>
            {m.courses.map((c, i) => (
              <tr key={`${c.code}-${c.term}-${i}`} className={used[c.code] ? 'fm-hit' : ''}>
                <td>{c.term}</td>
                <td>{c.code}</td>
                <td>{c.name}</td>
                <td className="c">{num(c.credits)}</td>
                <td className="c">{c.grade}</td>
                <td>{(used[c.code] || []).join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function FormsView() {
  const { data } = useOutletContext();
  const { forms, error } = useForms();
  const { no } = useParams();
  const navigate = useNavigate();
  const [show, setShow] = useState('all');

  if (error) return <div className="card empty">โหลดข้อมูลแบบฟอร์มไม่สำเร็จ ({String(error.message)})</div>;
  if (!forms) return <div className="empty">กำลังโหลดแบบฟอร์ม…</div>;

  const list = forms.students;
  const cur = list.find((s) => s.no === Number(no)) || list[0];
  const student = data.find((d) => d.no === cur.no);
  const idx = list.indexOf(cur);
  const go = (k) => navigate(`${BASE}/forms/${list[(idx + k + list.length) % list.length].no}`);

  const used = {};
  for (const [key] of GROUPS) {
    for (const r of cur.groups[key].rows) {
      const tgt = r.ce_code.includes('XXX') ? r.ce_name : r.ce_code;
      for (const x of r.left) (used[x.code] ||= []).push(tgt);
    }
  }
  const total = GROUPS.reduce((s, [key]) => s + cur.groups[key].credits, 0);

  return (
    <section className="fmv">
      <div className="fm-bar">
        <button type="button" className="tab" onClick={() => go(-1)}>◀</button>
        <select aria-label="เลือกนักศึกษา" value={cur.no} onChange={(e) => navigate(`${BASE}/forms/${e.target.value}`)}>
          {list.map((s) => (
            <option key={s.no} value={s.no}>
              {s.no}. {shortName(s.name)} — {GROUPS.reduce((t, [key]) => t + s.groups[key].credits, 0)} นก.
            </option>
          ))}
        </select>
        <button type="button" className="tab" onClick={() => go(1)}>▶</button>
        {[['all', 'ทั้งหมด'], ['GE', 'GE'], ['เฉพาะสาขา', 'วิชาเฉพาะ'], ['ev', 'หลักฐานใบเกรด']].map(([k, label]) => (
          <button key={k} type="button" className={`tab ${show === k ? 'on' : ''}`} onClick={() => setShow(k)}>{label}</button>
        ))}
        <button type="button" className="tab" onClick={() => window.print()}>พิมพ์ / บันทึก PDF</button>
      </div>

      <div className="fm-head">
        <b>แบบขอเทียบโอนผลการเรียน (สวท.ทบ.15)</b>
        <span>ชื่อ – สกุล {cur.name} · รหัสนักศึกษา {cur.sid}</span>
        <span>
          รวม {GROUPS.reduce((t, [key]) => t + cur.groups[key].courses, 0)} รายวิชา <b>{num(total)}</b> หน่วยกิต
          (GE {num(cur.groups.GE.credits)} + วิชาเฉพาะ/เลือกเสรี {num(cur.groups['เฉพาะสาขา'].credits)})
        </span>
      </div>
      {(cur.docx || forms.zip) && (
        <div className="fm-dlbar">
          <span>ดาวน์โหลดแบบฟอร์ม Word (ฉบับสะอาด ไม่มีไฮไลต์ร่าง):</span>
          {GROUPS.filter(([key]) => cur.docx?.[key]).map(([key]) => (
            <a key={key} className="fm-btn" href={formDocUrl(cur.docx[key])} download>
              ⬇ {key === 'GE' ? 'GE' : 'วิชาเฉพาะ'} · {shortName(cur.name)}
            </a>
          ))}
          {forms.zip && (
            <a className="fm-btn fm-btn--all" href={formDocUrl(forms.zip)} download>⬇ ทุกคน 32 ไฟล์ (.zip)</a>
          )}
          {(cur.pdf || forms.pdf_zip) && (
            <>
              <span className="fm-dlsep" aria-hidden="true" />
              <span>PDF:</span>
              {GROUPS.filter(([key]) => cur.pdf?.[key]).map(([key]) => (
                <a key={key} className="fm-btn fm-btn--pdf" href={formPdfUrl(cur.pdf[key])} target="_blank" rel="noopener noreferrer">
                  📄 {key === 'GE' ? 'GE' : 'วิชาเฉพาะ'} · {shortName(cur.name)}
                </a>
              ))}
              {forms.pdf_zip && (
                <a className="fm-btn fm-btn--all" href={formPdfUrl(forms.pdf_zip)} download>⬇ PDF ทุกคน 32 ไฟล์ (.zip)</a>
              )}
            </>
          )}
        </div>
      )}
      <Note>
        <span className="fm-near fm-lg">เขียว</span> ใช้คำอธิบายของวิชาใกล้เคียงหรือแหล่งรอง ควรตรวจก่อนยื่น ·{' '}
        <span className="fm-miss fm-lg">เหลือง</span> ยังต้องเติม ·{' '}
        <span className="fm-wait-lg fm-lg">แถบซ้ายสีส้ม</span> แถวที่รอยืนยัน · ข้อมูลชุดเดียวกับไฟล์ Word
        (สร้างเมื่อ {forms.generated})
      </Note>

      {GROUPS.filter(([key]) => show === 'all' || show === key).map(([key, title]) => (
        <FormTable key={key} title={title} group={cur.groups[key]} docx={cur.docx?.[key]} />
      ))}
      {(show === 'all' || show === 'ev') && student?.main && <Evidence student={student} used={used} scans={cur.evidence} />}
    </section>
  );
}
