import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useMatch, useNavigate } from 'react-router-dom';
import SiteHeader from '../../components/SiteHeader.jsx';
import { BASE, studentPath, useCe6921Data } from './lib.js';
import './ce6921.css';

export default function Ce6921Layout() {
  const { data, error } = useCe6921Data();
  const location = useLocation();
  const navigate = useNavigate();
  const personMatch = useMatch(`${BASE}/student/:no`);
  const onPlan = useMatch(`${BASE}/plan`);
  const onForms = useMatch(`${BASE}/forms/*`);
  const currentNo = personMatch ? Number(personMatch.params.no) : null;
  const [lastNo, setLastNo] = useState(null);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    if (currentNo) setLastNo(currentNo);
  }, [currentNo]);

  useEffect(() => {
    document.title = 'CE.6921 การเทียบโอนและลงรายวิชา · Student CE';
    const onScroll = () => setShowTop(window.scrollY > 600);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.title = 'Student CE · วิศวกรรมคอมพิวเตอร์ มกส.';
    };
  }, []);

  // old links from the single-file page used "#p=<no>"
  const legacy = location.hash.match(/p=(\d+)/);
  if (legacy) return <Navigate to={studentPath(legacy[1])} replace />;

  const idx = data && currentNo ? data.findIndex((d) => d.no === currentNo) : -1;
  const step = (k) => navigate(studentPath(data[(idx + k + data.length) % data.length].no));

  return (
    <div className="ce6921">
      <SiteHeader>
        <Link to="/" className="btn btn--ghost">← หน้าหลัก</Link>
      </SiteHeader>

      <div className="wrap">
        <header className="ce-head">
          <span className="chip chip--code">CE.6921</span>
          <h1>ผลการเรียน ปวส. ของนักศึกษาเทียบโอน กลุ่ม CE.6921</h1>
          <p>
            สาขาวิศวกรรมคอมพิวเตอร์ คณะวิศวกรรมศาสตร์และเทคโนโลยีอุตสาหกรรม มหาวิทยาลัยกาฬสินธุ์ ·
            อาจารย์ที่ปรึกษา ผศ.สรายุทธ กรวิรัตน์ · ข้อมูลถอดจากใบ รบ.1 ปวส. ด้วย OCR
            และร่างเทียบโอนอิงบรรทัดฐานรุ่น 67 (ควรตรวจกับต้นฉบับก่อนนำไปใช้ทางการ)
          </p>
        </header>

        <nav className="viewtabs" aria-label="มุมมอง">
          <Link to={BASE} className={`tab ${currentNo || onPlan || onForms ? '' : 'on'}`}>ภาพรวมกลุ่ม</Link>
          <Link
            to={studentPath(lastNo ?? data?.[0]?.no ?? 1)}
            className={`tab ${currentNo ? 'on' : ''}`}
          >
            ตรวจรายบุคคล
          </Link>
          <Link to={`${BASE}/plan`} className={`tab ${onPlan ? 'on' : ''}`}>แผนการเรียน (ยืนยัน)</Link>
          <Link to={`${BASE}/forms/${lastNo ?? 1}`} className={`tab ${onForms ? 'on' : ''}`}>แบบฟอร์มเทียบโอน</Link>
          {currentNo && data && (
            <span className="pnav">
              <button type="button" className="tab" title="คนก่อนหน้า" onClick={() => step(-1)}>◀</button>
              <select
                aria-label="เลือกนักศึกษา"
                value={currentNo}
                onChange={(e) => navigate(studentPath(e.target.value))}
              >
                {data.map((d) => (
                  <option key={d.no} value={d.no}>
                    {d.no}. {d.name}
                    {d.main ? '' : ' (ไม่มีใบเกรด)'}
                  </option>
                ))}
              </select>
              <button type="button" className="tab" title="คนถัดไป" onClick={() => step(1)}>▶</button>
              <button type="button" className="tab" onClick={() => window.print()}>พิมพ์</button>
            </span>
          )}
        </nav>

        {error ? (
          <div className="card empty">โหลดข้อมูลไม่สำเร็จ ({String(error.message)}) — ลองรีเฟรชหน้า</div>
        ) : !data ? (
          <div className="empty">กำลังโหลดข้อมูล…</div>
        ) : (
          <Outlet context={{ data }} />
        )}
      </div>

      {showTop && (
        <button
          type="button"
          className="topbtn"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          ▲ ขึ้นบน
        </button>
      )}
    </div>
  );
}
