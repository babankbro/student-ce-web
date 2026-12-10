import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

// one fetch per exam-room record, shared while moving between students of that group
const cache = new Map();
const loadDetail = (url) => {
  if (!cache.has(url)) {
    cache.set(
      url,
      fetch(url, { cache: 'no-cache' }).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      }),
    );
    cache.get(url).catch(() => cache.delete(url));
  }
  return cache.get(url);
};

const num = (x, d = 2) => String(parseFloat(Number(x).toFixed(d)));
const hasSid = (sid) => sid && sid !== '-';

function useWide(query = '(min-width: 1100px)') {
  const [wide, setWide] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [query]);
  return wide;
}

const sheetLink = (g, s) => ({ search: `?view=sheets&g=${g.slug}&s=${s.key}` });

// The grading record of one student in one exam: transcribed answers, the level and reason given
// per question, multiple-choice answers against the key, and the scanned answer sheet beside it.
export default function StudentRecord({ group, student }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState(null);
  const [showPdf, setShowPdf] = useState(true);
  const wide = useWide();

  useEffect(() => {
    let alive = true;
    setError(null);
    loadDetail(group.detail)
      .then((d) => alive && setDetail(d))
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [group.detail]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [student.key]);

  const i = group.students.indexOf(student);
  const prev = group.students[i - 1];
  const next = group.students[i + 1];
  const rec = detail?.students[student.key];
  const full = group.full.w + group.full.m;
  const sidePdf = wide && showPdf;

  return (
    <main className={`page record${sidePdf ? ' record--split' : ''}`}>
      <nav className="record__nav" aria-label="นักศึกษาในการสอบนี้">
        <Link to={{ search: '?view=sheets' }} className="btn btn--ghost">
          ← รายชื่อทั้งหมด
        </Link>
        <div className="record__pager">
          {prev ? (
            <Link to={sheetLink(group, prev)} className="btn btn--ghost" title={prev.name}>‹ ก่อนหน้า</Link>
          ) : (
            <span className="btn btn--ghost is-disabled" aria-disabled="true">‹ ก่อนหน้า</span>
          )}
          <span className="muted record__pos">
            {i + 1} / {group.students.length}
          </span>
          {next ? (
            <Link to={sheetLink(group, next)} className="btn btn--ghost" title={next.name}>ถัดไป ›</Link>
          ) : (
            <span className="btn btn--ghost is-disabled" aria-disabled="true">ถัดไป ›</span>
          )}
        </div>
      </nav>

      <header className="card record__head">
        <div className="record__who">
          <div className="tags">
            <span className="chip">{group.label}</span>
            <span className="chip">{group.room}</span>
            <span className="chip">เลขที่ {student.no ?? '– (ไม่อยู่ในรายชื่อห้อง)'}</span>
          </div>
          <h2>{student.name}</h2>
          <p className="muted">{hasSid(student.sid) ? `รหัส ${student.sid}` : 'ไม่มีรหัสบนกระดาษคำตอบ'}</p>
        </div>
        {student.score && (
          <dl className="record__scores">
            <div>
              <dt>อัตนัย</dt>
              <dd>
                {num(student.score.w)} <span>/ {num(group.full.w)}</span>
              </dd>
            </div>
            {group.hasMc && (
              <div>
                <dt>ปรนัย</dt>
                <dd>
                  {num(student.score.m)} <span>/ {num(group.full.m)}</span>
                </dd>
              </div>
            )}
            <div className="record__total">
              <dt>รวม</dt>
              <dd>
                {num(student.score.total)} <span>/ {num(full)}</span>
              </dd>
            </div>
          </dl>
        )}
        <div className="record__actions">
          <a className="btn" href={student.url} target="_blank" rel="noopener">เปิดกระดาษคำตอบ (PDF)</a>
          {wide && (
            <button type="button" className="btn btn--ghost" onClick={() => setShowPdf((v) => !v)}>
              {showPdf ? 'ซ่อนภาพข้างๆ' : 'แสดงภาพข้างๆ'}
            </button>
          )}
        </div>
      </header>

      <p className="record__legend muted">
        คำตอบถอดจากลายมือโดย AI ตามที่เขียนจริง (?) คือคำที่อ่านไม่ชัด ควรเทียบกับภาพกระดาษคำตอบ
        · ระดับคะแนนและเหตุผลเป็นค่าที่ AI เสนอตามเกณฑ์ ก่อนอาจารย์ปรับ
      </p>

      <div className="record__body">
        {sidePdf && (
          <aside className="record__pdf">
            <iframe key={student.url} src={`${student.url}#view=FitH&navpanes=0`} title={`กระดาษคำตอบ ${student.name}`} />
          </aside>
        )}
        <div className="record__main">
          {error && <p className="sheets__msg">โหลดผลการตรวจไม่สำเร็จ ({error})</p>}
          {!detail && !error && <p className="sheets__msg muted">กำลังโหลด…</p>}
          {detail && !rec && <p className="sheets__msg">ไม่มีผลการตรวจของนักศึกษาคนนี้</p>}
          {rec && <Written questions={detail.questions} rec={rec} />}
          {rec && detail.mc && <MultipleChoice mc={detail.mc} answers={rec.mc ?? {}} score={student.score?.m} />}
          {rec?.notes && (
            <section className="record__section">
              <h3>บันทึกการถอดความ</h3>
              <p className="muted record__hint">สิ่งที่ผู้ถอดสังเกตจากกระดาษคำตอบ เช่น คำที่อ่านยาก ข้อที่เว้นว่าง หรือรอยลบ</p>
              <pre className="record__notes">{rec.notes}</pre>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}

function Written({ questions, rec }) {
  const answered = questions.filter((q) => q.q in rec.written).length;
  return (
    <section className="record__section">
      <h3>
        อัตนัย <span className="muted">ตอบ {answered} จาก {questions.length} ข้อ</span>
      </h3>
      <ol className="qa-list">
        {questions.map((q) => {
          const text = rec.written[q.q];
          const g = rec.grades[q.q];
          const isAnswered = text !== undefined;
          const pct = isAnswered ? g?.pct ?? 0 : null;
          const score = isAnswered ? (q.pts * (pct ?? 0)) / 100 : 0;
          return (
            <li key={q.q} className={`qa${isAnswered ? '' : ' qa--blank'}`}>
              <div className="qa__head">
                <span className="qa__no">ข้อ {q.q}</span>
                <span className="qa__text">{q.text}</span>
                <span className={`qa__score lvl lvl-${pct ?? 'none'}`}>
                  {num(score, 3)}/{num(q.pts, 3)}
                </span>
              </div>
              {isAnswered ? (
                <>
                  <pre className="qa__answer">{text || '(เว้นว่าง)'}</pre>
                  {g ? (
                    <p className="qa__reason">
                      <span className={`lvl lvl-${pct}`}>ระดับ {pct}%</span> {g.reason}
                    </p>
                  ) : (
                    <p className="qa__reason muted">ยังไม่มีผลประเมินข้อนี้</p>
                  )}
                </>
              ) : (
                <p className="qa__reason muted">ไม่ได้ตอบ · 0 คะแนน</p>
              )}
              {q.key && (
                <details className="qa__key">
                  <summary>แนวคำตอบ</summary>
                  <pre>{q.key}</pre>
                </details>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function MultipleChoice({ mc, answers, score }) {
  const items = Object.entries(mc.key);
  const count = { right: 0, wrong: 0, blank: 0 };
  for (const [n, k] of items) {
    const a = answers[n];
    count[!a ? 'blank' : a === k ? 'right' : 'wrong'] += 1;
  }
  const rule = [`ถูก +${num(mc.correct)}`, mc.wrong ? `ผิด ${num(mc.wrong)}` : 'ผิด 0', mc.blank ? `ไม่ตอบ ${num(mc.blank)}` : 'ไม่ตอบ 0'];
  return (
    <section className="record__section">
      <h3>
        ปรนัย{' '}
        <span className="muted">
          ถูก {count.right} · ผิด {count.wrong} · ไม่ตอบ {count.blank} → {num(score ?? 0)} คะแนน
        </span>
      </h3>
      <p className="muted record__hint">เกณฑ์: {rule.join(', ')} (รวมไม่ต่ำกว่า 0)</p>
      <ol className="mc-grid">
        {items.map(([n, k]) => {
          const a = answers[n];
          const state = !a ? 'blank' : a === k ? 'right' : 'wrong';
          return (
            <li key={n} className={`mc mc--${state}`}>
              <span className="mc__n">{n}</span>
              <span className="mc__a">{a || '–'}</span>
              <span className="mc__k">
                {state === 'right' ? '✓' : state === 'wrong' ? `✗ เฉลย ${k}` : `เฉลย ${k}`}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
