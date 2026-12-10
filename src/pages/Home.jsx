import SiteHeader from '../components/SiteHeader.jsx';
import ProjectCard from '../components/ProjectCard.jsx';
import { projects } from '../projects.js';

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="page">
        <section className="hero">
          <p className="hero__eyebrow">หลักสูตรวิศวกรรมศาสตรบัณฑิต สาขาวิชาวิศวกรรมคอมพิวเตอร์</p>
          <h1>ระบบสนับสนุนงานนักศึกษา</h1>
          <p className="hero__lead">
            รวมเครื่องมือและรายงานสำหรับอาจารย์ที่ปรึกษาและกรรมการหลักสูตร
            คณะวิศวกรรมศาสตร์และเทคโนโลยีอุตสาหกรรม มหาวิทยาลัยกาฬสินธุ์
          </p>
        </section>

        <section aria-labelledby="projects-heading">
          <div className="section-head">
            <h2 id="projects-heading">โครงการ</h2>
            <span className="muted">{projects.length} รายการ</span>
          </div>
          <div className="card-grid">
            {projects.map((p) => (
              <ProjectCard key={p.id} project={p} />
            ))}
          </div>
        </section>
      </main>
      <footer className="site-footer">
        สาขาวิศวกรรมคอมพิวเตอร์ มหาวิทยาลัยกาฬสินธุ์ · ข้อมูลภายในเพื่อการพิจารณาของหลักสูตร
      </footer>
    </>
  );
}
