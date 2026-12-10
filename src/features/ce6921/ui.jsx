import { GORDER, TL, gcolor } from './lib.js';

export const GradeBadge = ({ grade }) => (
  <span className="gb" style={{ background: gcolor(grade) }}>{grade}</span>
);

export const TierBadge = ({ tier, children }) => (
  <span className={`tb t${tier}`}>{children ?? TL[tier]}</span>
);

export const Note = ({ children, style }) => <div className="note" style={style}>{children}</div>;

export const CardTitle = ({ children }) => <div className="card-title">{children}</div>;

export const SubTitle = ({ children }) => <div className="sub-title">{children}</div>;

export const Stat = ({ value, label }) => (
  <span className="c">
    <b>{value}</b>
    {label}
  </span>
);

export function Tabs({ items, value, onChange, className = 'tabs' }) {
  return (
    <div className={className} role="tablist">
      {items.map(([key, label]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={key === value}
          className={`tab ${key === value ? 'on' : ''}`}
          onClick={() => onChange(key)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function GradeLegend() {
  return (
    <div className="legend">
      {GORDER.map((g) => (
        <span key={g}>
          <i style={{ background: gcolor(g) }} />
          {g}
        </span>
      ))}
      <span>
        <i style={{ background: 'var(--gp)' }} />
        ผ./อื่น ๆ
      </span>
    </div>
  );
}

// "already used for X" note for a ปวส. course that could transfer into a term-2 course
export function SrcNote({ x, inline = false }) {
  if (!x.used_for) return 'ยังไม่ได้ใช้';
  const swap = x.swap?.length ? `สลับได้: ใช้ ${x.swap[0]} เทียบ ${x.used_for} แทน` : null;
  if (inline) return `ใช้เทียบ ${x.used_for} อยู่แล้ว${swap ? ` · ${swap}` : ''}`;
  return (
    <>
      ใช้เทียบ {x.used_for} อยู่แล้ว
      {swap && <div>{swap}</div>}
    </>
  );
}
