import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import StudentRecord from './StudentRecord.jsx';

const num = (x) => String(parseFloat(Number(x).toFixed(2)));
const hasSid = (sid) => sid && sid !== '-';

// The graded answer sheets of one course, grouped by exam and room. Each student opens their
// grading record (?g=<exam-room>&s=<no>): transcription, per-question level + reason, MC, PDF.
// The list (/data/exams/<id>.files.json) and the records sit behind the exams password, so names
// and student IDs are fetched at runtime and never built into the public JS bundle.
export default function AnswerSheets({ course }) {
  const [params] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let alive = true;
    setData(null);
    setError(null);
    fetch(`/data/exams/${course.id}.files.json`, { cache: 'no-cache' })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((j) => alive && setData(j))
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [course.id]);

  const group = data?.groups.find((g) => g.slug === params.get('g'));
  const student = group?.students.find((s) => s.key === params.get('s'));
  if (group && student) return <StudentRecord group={group} student={student} />;

  const q = query.trim().toLowerCase();
  const match = (s) => !q || s.name.toLowerCase().includes(q) || (s.sid ?? '').includes(q) || s.no === q.padStart(2, '0');

  return (
    <main className="page sheets">
      <div className="sheets__bar">
        <p className="muted">
          คลิกชื่อนักศึกษาเพื่อดูหลักฐานการตรวจ: ภาพกระดาษคำตอบ (PDF) คำตอบที่ถอดความ
          และผลประเมินรายข้อ
        </p>
        <input
          type="search"
          className="sheets__search"
          placeholder="ค้นหาชื่อ รหัส หรือเลขที่"
          aria-label="ค้นหานักศึกษา"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {error && <p className="sheets__msg">โหลดรายการกระดาษคำตอบไม่สำเร็จ ({error})</p>}
      {!data && !error && <p className="sheets__msg muted">กำลังโหลด…</p>}

      {data?.groups.map((g) => {
        const shown = g.students.filter(match);
        if (q && shown.length === 0) return null;
        const full = g.full.w + g.full.m;
        return (
          <section key={g.slug} className="sheet-group" aria-labelledby={`h-${g.slug}`}>
            <div className="section-head">
              <h2 id={`h-${g.slug}`}>
                {g.label} <span className="chip">{g.room}</span>
              </h2>
              <span className="muted">
                {q ? `${shown.length} / ` : ''}
                {g.students.length} คน · เต็ม {num(full)}
              </span>
            </div>
            <ul className="sheet-list">
              {shown.map((s) => (
                <li key={s.key}>
                  <Link className="sheet-link" to={{ search: `?view=sheets&g=${g.slug}&s=${s.key}` }}>
                    <span className="sheet-link__no">{s.no ?? '–'}</span>
                    <span className="sheet-link__body">
                      <span className="sheet-link__name">{s.name}</span>
                      <small>
                        {hasSid(s.sid) ? s.sid : 'ไม่มีรหัสบนกระดาษ'}
                        {s.no === null && ' · ไม่อยู่ในรายชื่อห้อง'}
                      </small>
                    </span>
                    {s.score && (
                      <span className="sheet-link__score" title={`อัตนัย ${num(s.score.w)}${g.hasMc ? ` + ปรนัย ${num(s.score.m)}` : ''}`}>
                        {num(s.score.total)}
                        <small>/{num(full)}</small>
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {data && q && data.groups.every((g) => !g.students.some(match)) && (
        <p className="sheets__msg muted">ไม่พบนักศึกษาที่ตรงกับ “{query}”</p>
      )}
    </main>
  );
}
