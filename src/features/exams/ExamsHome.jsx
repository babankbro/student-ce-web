import { Link } from 'react-router-dom';
import SiteHeader from '../../components/SiteHeader.jsx';
import meta from '../../generated/exams-meta.json';

const fmtDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }) : null;

// /exams — one card per course; nginx asks for the exams password before this page loads
export default function ExamsHome() {
  return (
    <>
      <SiteHeader>
        <Link to="/" className="btn btn--ghost">← หน้าหลัก</Link>
      </SiteHeader>
      <main className="page">
        <section className="hero">
          <p className="hero__eyebrow">ภาคการศึกษาที่ 1/2569 · เฉพาะผู้มีรหัสผ่าน</p>
          <h1>สรุปคะแนนสอบรายวิชา</h1>
          <p className="hero__lead">
            คะแนนสอบกลางภาคและปลายภาค แยกห้องและรายคน พร้อมสถิติ
            และกระดาษคำตอบที่ตรวจแล้วของนักศึกษาทุกคน (PDF) เป็นหลักฐานการตรวจ
            คะแนนอัตนัยเป็นค่าที่ AI เสนอก่อนอาจารย์ปรับ
          </p>
        </section>

        <section aria-labelledby="exams-heading">
          <div className="section-head">
            <h2 id="exams-heading">รายวิชา</h2>
            <span className="muted">{meta.courses.length} รายการ</span>
          </div>
          <div className="card-grid">
            {meta.courses.map((c) => (
              <Link key={c.id} to={c.id} className="card project-card">
                <div className="project-card__top">
                  <span className="chip chip--code">{c.code}</span>
                  <span className="project-card__arrow" aria-hidden="true">→</span>
                </div>
                <h3>{c.title}</h3>
                <p className="project-card__subtitle">{c.exams}</p>
                {c.sheetCount > 0 && (
                  <p className="project-card__desc">กระดาษคำตอบที่ตรวจ {c.sheetCount} ไฟล์ (PDF)</p>
                )}
                <div className="project-card__foot">
                  <div className="tags">
                    {c.rooms.map((r) => (
                      <span key={r} className="chip">{r}</span>
                    ))}
                  </div>
                  {c.updatedAt && <small>อัปเดต {fmtDate(c.updatedAt)}</small>}
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
