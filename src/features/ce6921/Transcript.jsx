import { Fragment, useState } from 'react';
import { GORDER, docUrl, gcolor } from './lib.js';
import { GradeBadge, Tabs } from './ui.jsx';

const ALL = 'ทั้งหมด';

// ปวส. transcript: document info, GPA per term, grade distribution, course table, original files
export default function Transcript({ d }) {
  const docs = (d.main ? [d.main] : []).concat(d.extra || []);
  const [docIdx, setDocIdx] = useState(0);

  if (!docs.length) {
    return <div className="card empty">ยังไม่มีไฟล์ใบเกรดของนักศึกษาคนนี้ในโฟลเดอร์ที่แชร์มา</div>;
  }
  const m = docs[Math.min(docIdx, docs.length - 1)];

  return (
    <>
      <div className="two">
        <div className="card">
          {docs.length > 1 && (
            <Tabs
              items={docs.map((x, i) => [i, x.doc_type])}
              value={docIdx}
              onChange={setDocIdx}
            />
          )}
          <DocInfo m={m} />
          {m.remarks && (
            <div className="note" style={{ marginTop: 8 }}>
              <b>บันทึก:</b> {m.remarks}
            </div>
          )}
          {m.ocr_notes && <div className="warn">หมายเหตุ OCR: {m.ocr_notes}</div>}
        </div>
        <div className="card">
          <div className="card-title">GPA รายภาค</div>
          <TermChart terms={m.terms} />
          <div className="card-title" style={{ margin: '16px 0 6px' }}>การกระจายของเกรด (จำนวนวิชา)</div>
          <GradeDist courses={m.courses} />
        </div>
      </div>
      {/* key: reset the category filter when switching document */}
      <CourseTable key={docIdx} courses={m.courses} />
      <DocViewer key={`v${docIdx}`} files={m.local_files || []} pages={m.pages || []} />
    </>
  );
}

function DocInfo({ m }) {
  const kv = [
    ['เอกสาร', `${m.doc_type} ${m.doc_no || ''}`],
    ['สถานศึกษา', `${m.school} จ.${m.province}`],
    ['สาขาวิชา', m.field + (m.program_type ? ` (ประเภทวิชา${m.program_type})` : '')],
    ['วุฒิเดิม', [m.prev_level, m.prev_field].filter(Boolean).join(' ') || '-'],
    ['เข้าศึกษา / สำเร็จ', `${m.enrolled || '-'} / ${m.graduated || '-'}`],
    ['หน่วยกิต', `ได้ ${m.credits_earned} (เรียน ${m.credits_studied})`],
    ['GPA สะสม', <b key="g" style={{ fontSize: 20 }}>{(+m.gpa).toFixed(2)}</b>],
    ['ความมั่นใจ OCR', m.ocr_confidence || '-'],
  ];
  return (
    <div className="kv">
      {kv.map(([k, v]) => (
        <Fragment key={k}>
          <div className="k">{k}</div>
          <div>{v}</div>
        </Fragment>
      ))}
    </div>
  );
}

function TermChart({ terms = [] }) {
  if (!terms.length) return <div className="empty">ไม่มีข้อมูลรายภาค</div>;
  return (
    <div className="terms">
      {terms.map((t) => (
        <div className="term" key={t.term}>
          <div className="col" style={{ height: `${Math.max(4, (+t.gpa / 4) * 100)}%` }}>
            <b>{(+t.gpa).toFixed(2)}</b>
          </div>
          <div className="lb">
            {t.term}
            <br />
            {t.credits} นก.
          </div>
        </div>
      ))}
    </div>
  );
}

function GradeDist({ courses }) {
  const dist = {};
  courses.forEach((c) => {
    dist[c.grade] = (dist[c.grade] || 0) + 1;
  });
  const keys = GORDER.filter((g) => dist[g]).concat(Object.keys(dist).filter((g) => !GORDER.includes(g)));
  return (
    <div className="dist">
      {keys.map((g) => (
        <div className="d" key={g} style={{ background: gcolor(g), color: '#fff' }}>
          <b>{dist[g]}</b>
          {g}
        </div>
      ))}
    </div>
  );
}

function CourseTable({ courses }) {
  const [cat, setCat] = useState(ALL);
  const cats = [ALL, ...new Set(courses.map((c) => c.category))];
  const rows = courses.filter((c) => cat === ALL || c.category === cat);

  let sumCr = 0;
  let sumPts = 0;
  let lastCat = null;
  const body = [];
  rows.forEach((c, i) => {
    if (c.category !== lastCat) {
      lastCat = c.category;
      body.push(<tr key={`c${i}`} className="cat"><td colSpan={6}>{c.category}</td></tr>);
    }
    const num = parseFloat(c.grade);
    if (!Number.isNaN(num) && c.credits) {
      sumCr += c.credits;
      sumPts += num * c.credits;
    }
    body.push(
      <tr key={i}>
        <td>{c.term}</td>
        <td>{c.code}</td>
        <td>{c.name} <span className="note">{c.note || ''}</span></td>
        <td className="n">{c.credits || ''}</td>
        <td><GradeBadge grade={c.grade} /></td>
        <td className="note">{c.group || ''}</td>
      </tr>,
    );
  });

  return (
    <div className="card">
      <Tabs items={cats.map((c) => [c, c])} value={cat} onChange={setCat} />
      <div className="tblwrap">
        <table>
          <thead>
            <tr><th>ภาค</th><th>รหัสวิชา</th><th>ชื่อวิชา</th><th className="n">นก.</th><th>เกรด</th><th>กลุ่ม</th></tr>
          </thead>
          <tbody>{body}</tbody>
          <tfoot>
            <tr>
              <td colSpan={3} style={{ fontWeight: 600 }}>
                รวม {rows.length} รายวิชา (เฉพาะที่มีเกรดตัวเลข {sumCr} นก.)
              </td>
              <td className="n">{sumCr}</td>
              <td colSpan={2}>GPA คำนวณ {sumCr ? (sumPts / sumCr).toFixed(2) : '-'}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

function DocViewer({ files, pages }) {
  const [mode, setMode] = useState('img');
  if (!files.length) return <div className="card viewer empty">ไม่พบไฟล์ต้นฉบับ</div>;

  const body =
    mode === 'img'
      ? pages.map((p) => <img key={p} src={docUrl(p)} alt={p} loading="lazy" />)
      : files.map((f) =>
          /\.pdf$/i.test(f) ? (
            <iframe key={f} src={`${docUrl(f)}#toolbar=1&view=FitH`} title={f} />
          ) : (
            <img key={f} src={docUrl(f)} alt={f} />
          ),
        );

  return (
    <div className="card viewer">
      <div className="files">
        <b>ต้นฉบับ:</b>
        {files.map((x, i) => (
          <Fragment key={x}>
            {i > 0 && ' · '}
            <a href={docUrl(x)} target="_blank" rel="noopener noreferrer">{x} ↗</a>
          </Fragment>
        ))}
        <span style={{ flex: 1 }} />
        <Tabs
          className="tabs tabs--inline"
          items={[['img', 'ภาพหน้าเอกสาร'], ['pdf', 'ไฟล์ต้นฉบับในหน้า']]}
          value={mode}
          onChange={setMode}
        />
      </div>
      <div className="frame">{body.length ? body : <div className="empty">ไม่มีภาพ</div>}</div>
      <div className="note" style={{ marginTop: 6 }}>
        ภาพหน้าเอกสาร render จากไฟล์ต้นฉบับที่ 130 dpi; กดชื่อไฟล์เพื่อเปิด PDF/รูปต้นฉบับเต็มความละเอียด
      </div>
    </div>
  );
}
