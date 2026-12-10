import { Link } from 'react-router-dom';
import SiteHeader from '../components/SiteHeader.jsx';

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="page notfound">
        <h1>ไม่พบหน้านี้</h1>
        <p className="muted">ลิงก์อาจไม่ถูกต้องหรือถูกย้ายแล้ว</p>
        <Link to="/" className="btn">กลับหน้าหลัก</Link>
      </main>
    </>
  );
}
