import { Link } from 'react-router-dom';

export default function SiteHeader({ children }) {
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link to="/" className="brand" aria-label="หน้าหลัก Student CE">
          <span className="brand__mark">CE</span>
          <span className="brand__text">
            <strong>Student CE</strong>
            <small>วิศวกรรมคอมพิวเตอร์ มหาวิทยาลัยกาฬสินธุ์</small>
          </span>
        </Link>
        {children && <div className="site-header__actions">{children}</div>}
      </div>
    </header>
  );
}
