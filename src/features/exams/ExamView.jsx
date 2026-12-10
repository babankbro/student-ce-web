import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import SiteHeader from '../../components/SiteHeader.jsx';
import NotFound from '../../pages/NotFound.jsx';
import meta from '../../generated/exams-meta.json';
import AnswerSheets from './AnswerSheets.jsx';

// /exams/:id — the course's summary page (a standalone HTML in /data/exams/, password-protected)
// and, under ?view=sheets, the graded answer-sheet PDFs of every student
export default function ExamView() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const [loaded, setLoaded] = useState(false);
  const course = meta.courses.find((c) => c.id === id);
  if (!course) return <NotFound />;

  const view = params.get('view') === 'sheets' && course.sheetCount ? 'sheets' : 'summary';
  const show = (v) => setParams(v === 'sheets' ? { view: 'sheets' } : {}, { replace: true });
  const src = `/data/exams/${course.file}`;
  return (
    <div className="embed-layout">
      <SiteHeader>
        <Link to="/exams" className="btn btn--ghost">← ทุกรายวิชา</Link>
        {view === 'summary' && (
          <a href={src} target="_blank" rel="noopener" className="btn">เปิดเต็มหน้า</a>
        )}
      </SiteHeader>
      <div className="embed-title">
        <span className="chip chip--code">{course.code}</span>
        <h1>{course.title}</h1>
        {course.sheetCount > 0 && (
          <div className="view-tabs" role="tablist" aria-label="มุมมอง">
            <button type="button" role="tab" aria-selected={view === 'summary'} onClick={() => show('summary')}>
              สรุปคะแนน
            </button>
            <button type="button" role="tab" aria-selected={view === 'sheets'} onClick={() => show('sheets')}>
              กระดาษคำตอบที่ตรวจ <span className="view-tabs__count">{course.sheetCount}</span>
            </button>
          </div>
        )}
      </div>
      {/* the summary stays mounted while the sheets are shown, so switching back does not reload it */}
      <div className="embed-frame" hidden={view !== 'summary'}>
        {!loaded && <div className="embed-loading">กำลังโหลด…</div>}
        <iframe key={src} src={src} title={`สรุปคะแนน ${course.code}`} onLoad={() => setLoaded(true)} />
      </div>
      {view === 'sheets' && <AnswerSheets course={course} />}
    </div>
  );
}
