import { Link } from 'react-router-dom';

const fmtDate = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })
    : null;

export default function ProjectCard({ project }) {
  const updated = fmtDate(project.updatedAt);
  // a real page load lets nginx ask for the password of a protected section
  const [Tag, linkProps] = project.fullReload ? ['a', { href: project.path }] : [Link, { to: project.path }];
  return (
    <Tag {...linkProps} className="card project-card">
      <div className="project-card__top">
        <span className="chip chip--code">{project.code}</span>
        <span className="project-card__arrow" aria-hidden="true">→</span>
      </div>
      <h3>{project.title}</h3>
      <p className="project-card__subtitle">{project.subtitle}</p>
      <p className="project-card__desc">{project.description}</p>

      <dl className="project-card__stats">
        {project.stats.map((s) => (
          <div key={s.label}>
            <dt>{s.label}</dt>
            <dd>
              {s.value} <span>{s.unit}</span>
            </dd>
          </div>
        ))}
      </dl>

      <div className="project-card__foot">
        <div className="tags">
          {project.tags.map((t) => (
            <span key={t} className="chip">{t}</span>
          ))}
        </div>
        {updated && <small>อัปเดต {updated}</small>}
      </div>
    </Tag>
  );
}
