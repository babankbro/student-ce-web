import { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  GORDER, PSEG, T2_NONE, TIER_SYM, TL, TOTAL_CREDITS,
  gcolor, shortName, slotText, studentPath,
} from './lib.js';
import { GradeLegend, Note, SrcNote, Tabs } from './ui.jsx';
import { usePlanConfirmed } from './lib.js';

const SORTS = [
  ['no', 'เรียงตามลำดับ'],
  ['gpa', 'เรียงตาม GPA'],
  ['school', 'เรียงตามสถานศึกษา'],
];

export default function Overview() {
  const { data } = useOutletContext();
  const [sortKey, setSortKey] = useState('no');

  return (
    <>
      <Tiles data={data} />

      <h2>ภาพรวม GPA สะสม ปวส. (คลิกชื่อเพื่อดูรายละเอียด)</h2>
      <div className="card">
        <Tabs items={SORTS} value={sortKey} onChange={setSortKey} />
        <GpaBars data={data} sortKey={sortKey} />
        <GradeLegend />
      </div>

      <h2>นักศึกษา</h2>
      <StudentGrid data={data} />

      <h2>ภาค 2/2569 — รายวิชาที่เรียน และใครมีโอกาสเทียบจากวิชา ปวส. อะไร</h2>
      <Term2Summary data={data} />

      <h2>
        รายวิชาที่ได้แล้วและที่ต้องเรียนเพิ่ม (หลักสูตร 126 นก.) — หน่วยกิตพื้นฐานร่วม + เทียบโอน เทียบกับแผนการเรียน
      </h2>
      <div className="card">
        <Note style={{ marginBottom: 8 }}>
          ได้แล้ว = <b>หน่วยกิตพื้นฐานร่วม 24 นก. เหมือนกันทุกคน</b> (รายวิชาภาค 1/2569 ตามตารางเรียนของณัฐพรรดิ
          กำหนดโดยอาจารย์ที่ปรึกษา) + เทียบโอน (ร่าง) · ต้องเรียนเพิ่ม = วิชาตามแผนภาค 2/2569–2/2570 (46 นก.
          เหมือนกันทุกคน) + วิชาที่เทียบไม่ได้ (นอกแผน) — คลิกชื่อเพื่อดูรายวิชาแยกภาค
        </Note>
        <PlanBars data={data} sortKey={sortKey} />
        <div className="legend">
          <span><i className="p1" />หน่วยกิตพื้นฐานร่วม 1/2569 (24 นก.)</span>
          <span><i className="p2" />เทียบโอน (ร่าง)</span>
          <span><i className="p3" />ต้องเรียนตามแผน</span>
          <span><i className="p4" />ต้องเรียนเพิ่มนอกแผน</span>
        </div>
      </div>

      <h2>ร่างการเทียบโอน (อิงบรรทัดฐานรุ่น 67) — หน่วยกิตที่เทียบได้ในร่าง แยกตามระดับหลักฐาน</h2>
      <div className="card">
        <Note style={{ marginBottom: 8 }}>
          ร่างอัตโนมัติจากชื่อวิชา ปวส. 2567 เทียบกับวิชาที่รุ่น 67 เคยเทียบได้ · ใช้เฉพาะวิชาที่มีเกรด ≥ 2.0 ·
          ยังไม่ผ่านการพิจารณา — คลิกชื่อเพื่อดูตารางเทียบรายวิชา
        </Note>
        <TransferBars data={data} sortKey={sortKey} />
        <div className="legend">
          <span><i className="t1" />บรรทัดฐาน 67 (ชื่อวิชาตรง/ใกล้เคียงกับที่รุ่น 67 เคยเทียบได้)</span>
          <span><i className="t2" />รหัสเดิม ชื่อใหม่ (วิชาสามัญ 30000-/30001-)</span>
          <span><i className="t3" />เสนอใหม่ จากคำสำคัญ (ต้องพิจารณา)</span>
        </div>
      </div>
    </>
  );
}

function Tiles({ data }) {
  const withData = data.filter((d) => d.main);
  const gpas = withData.map((d) => d.main.gpa).filter((x) => typeof x === 'number');
  const avg = gpas.length ? gpas.reduce((a, b) => a + b, 0) / gpas.length : 0;
  const best = withData.slice().sort((a, b) => b.main.gpa - a.main.gpa)[0];
  const schools = new Set(withData.map((d) => d.main.school));
  const t1 = data.find((d) => d.plan)?.plan.t1_credits ?? 0;
  const tiles = [
    ['นักศึกษาในกลุ่ม', data.length, 'คน'],
    ['มีใบเกรดแล้ว', withData.length, `ยังขาด ${data.length - withData.length} คน`],
    ['GPA เฉลี่ยของกลุ่ม', avg.toFixed(2), 'จาก GPA สะสม ปวส.'],
    ['GPA สูงสุด', best ? best.main.gpa.toFixed(2) : '-', best ? best.name : ''],
    ['สถานศึกษาเดิม', schools.size, 'แห่ง'],
    ['หน่วยกิตพื้นฐานร่วม', t1, 'นก. ภาค 1/2569 เท่ากันทุกคน'],
  ];
  return (
    <div className="tiles">
      {tiles.map(([k, v, s]) => (
        <div className="tile" key={k}>
          <div className="k">{k}</div>
          <div className="v">{v}</div>
          <div className="s">{s}</div>
        </div>
      ))}
    </div>
  );
}

function GpaBars({ data, sortKey }) {
  const rows = useMemo(() => {
    const a = data.slice();
    if (sortKey === 'gpa') a.sort((x, y) => (y.main?.gpa ?? -1) - (x.main?.gpa ?? -1));
    else if (sortKey === 'school')
      a.sort((x, y) => (x.main?.school ?? '~').localeCompare(y.main?.school ?? '~', 'th') || x.no - y.no);
    return a;
  }, [data, sortKey]);
  return (
    <div className="bars">
      {rows.map((d) => {
        const g = d.main?.gpa;
        return (
          <Link key={d.no} to={studentPath(d.no)} className={`bar ${g == null ? 'none' : ''}`}>
            <span className="no">{d.no}</span>
            <span className="nm" title={d.name}>{d.name}</span>
            <div className="tr">
              <div className="fl" style={{ width: `${g != null ? (g / 4) * 100 : 0}%` }} />
            </div>
            <span className="gp">{g != null ? g.toFixed(2) : 'ไม่มีข้อมูล'}</span>
          </Link>
        );
      })}
    </div>
  );
}

function GradeStrip({ dist = {} }) {
  const total = Object.values(dist).reduce((a, b) => a + b, 0) || 1;
  return (
    <div className="strip">
      {GORDER.filter((g) => dist[g]).map((g) => (
        <i key={g} style={{ width: `${(dist[g] / total) * 100}%`, background: gcolor(g) }} title={`${g}: ${dist[g]} วิชา`} />
      ))}
    </div>
  );
}

function StudentGrid({ data }) {
  return (
    <div className="grid">
      {data.map((d) => {
        const m = d.main;
        return (
          <Link key={d.no} to={studentPath(d.no)} className={`st ${m ? '' : 'none'}`}>
            <div className="no">{d.no} · {d.sid}</div>
            <div className="nm">{d.name}</div>
            {m ? (
              <>
                <div className="sch" title={m.school}>{m.school}</div>
                <div className="sch">{m.field}</div>
                <div className="gpa">
                  <b>{m.gpa.toFixed(2)}</b>
                  <span>GPA · {m.credits_earned} นก.</span>
                </div>
                <GradeStrip dist={d.dist} />
              </>
            ) : (
              <div className="sch">ยังไม่มีใบเกรดในโฟลเดอร์</div>
            )}
          </Link>
        );
      })}
    </div>
  );
}

function PlanBars({ data, sortKey }) {
  const rows = data
    .filter((d) => d.plan)
    .sort((a, b) => (sortKey === 'gpa' ? b.plan.remaining_credits - a.plan.remaining_credits : a.no - b.no));
  return (
    <div className="tbars">
      {rows.map((d) => {
        const p = d.plan;
        return (
          <Link key={d.no} to={studentPath(d.no)} className="tbar">
            <span className="no">{d.no}</span>
            <span className="nm">{d.name}</span>
            <div className="tr">
              {PSEG.map(([k, c, l]) => (
                <i key={k} className={c} style={{ width: `${(p[k] / TOTAL_CREDITS) * 100}%` }} title={`${l} ${p[k]} นก.`} />
              ))}
            </div>
            <span className="tt">
              เรียนเพิ่ม {p.remaining_credits} <span className="note">(นอกแผน {p.extra_credits})</span>
            </span>
          </Link>
        );
      })}
    </div>
  );
}

function TransferBars({ data, sortKey }) {
  const rows = data
    .filter((d) => d.transfer)
    .sort((a, b) => (sortKey === 'gpa' ? b.transfer.total_credits - a.transfer.total_credits : a.no - b.no));
  const max = Math.max(1, ...rows.map((d) => d.transfer.total_credits));
  return (
    <div className="tbars">
      {rows.map((d) => {
        const t = d.transfer;
        const bt = t.credits_by_tier || {};
        return (
          <Link key={d.no} to={studentPath(d.no)} className="tbar">
            <span className="no">{d.no}</span>
            <span className="nm">{d.name}</span>
            <div className="tr">
              {[1, 2, 3].map((k) => (
                <i key={k} className={`t${k}`} style={{ width: `${((bt[k] || 0) / max) * 100}%` }} title={`${TL[k]} ${bt[k] || 0} นก.`} />
              ))}
            </div>
            <span className="tt">
              {t.total_credits} นก. <span className="note">(GE {t.ge_credits})</span>
            </span>
          </Link>
        );
      })}
      {data
        .filter((d) => !d.transfer)
        .map((d) => (
          <div key={d.no} className="tbar none">
            <span className="no">{d.no}</span>
            <span className="nm">{d.name}</span>
            <div className="tr" />
            <span className="tt note">ไม่มีใบเกรด</span>
          </div>
        ))}
    </div>
  );
}

function Term2Summary({ data }) {
  const ps = data.filter((d) => d.plan?.sched);
  const { plan } = usePlanConfirmed();
  if (!ps.length) return null;
  // advisor's confirmation (plan-confirmed.json) for a student + course, if any
  const conf = (no, code) => plan?.students.find((x) => x.no === no)?.confirmed.find((x) => x.code === code);
  const Confirmed = ({ x }) =>
    x ? (
      <>
        {' '}· <b className="ok">✔ {x.status}</b>
        {x.combo && ` (${x.sources.map((y) => `${y.code} ${y.credits} นก.`).join(' + ')})`}
      </>
    ) : null;

  const courses = {};
  ps.forEach((d) =>
    [...d.plan.sched.term2, ...d.plan.sched.term2_dropped].forEach((c) => {
      courses[c.code] = courses[c.code] || c;
    }),
  );
  const who = (d) => <Link to={studentPath(d.no)}>{d.no} {shortName(d.name)}</Link>;

  return (
    <div className="card">
      <Note style={{ marginBottom: 6 }}>
        ตารางเรียน CE.6921 ภาค 2/2569 (9 วิชา 23 นก.) · ✅ = รุ่น 67 เคยเทียบ · 💡 = เสนอใหม่
        ต้องดูคำอธิบายรายวิชาและเสนอกรรมการก่อนลงทะเบียน · คลิกชื่อเพื่อเปิดหน้าตรวจรายบุคคล
      </Note>
      {Object.values(courses)
        .sort((a, b) => a.code.localeCompare(b.code))
        .map((c) => {
          const rows = [];
          ps.forEach((d) => {
            const s = d.plan.sched;
            if (s.term2_dropped.some((x) => x.code === c.code)) {
              const r = (d.transfer?.result || []).find((r) => r.tier && r.ce_code === c.code);
              rows.push(
                <li key={`${d.no}-drop`}>
                  {who(d)} — {r && `${TIER_SYM[r.tier]} ${r.src_code} ${r.src_name} (${r.src_credits} นก., ${r.src_grade})`} ·{' '}
                  <b className="ok">อยู่ในร่างเทียบโอนแล้ว ไม่ต้องลงเรียน</b>
                  {r?.credit_short && !conf(d.no, c.code)?.combo && ' ⚠️ หน่วยกิตไม่ครบ'}
                  <Confirmed x={conf(d.no, c.code)} />
                </li>,
              );
            }
            s.opportunities
              .filter((o) => o.code === c.code)
              .forEach((o, oi) => {
                rows.push(
                  <li key={`${d.no}-op${oi}`}>
                    {who(d)} —{' '}
                    {o.sources.map((x, i) => (
                      <span key={i}>
                        {i > 0 && '; '}
                        {TIER_SYM[x.tier] || ''} {x.src_code} {x.src_name} ({x.credits} นก., {x.grade})
                        {x.used_for && <span className="note"> [<SrcNote x={x} inline />]</span>}
                      </span>
                    ))}
                    <Confirmed x={conf(d.no, c.code)} />
                  </li>,
                );
              });
          });
          const time = c.time || (c.slots ? c.slots.map(slotText).join(', ') : '');
          return (
            <div className="t2c" key={c.code}>
              <h4>
                <span>{c.code} {c.name}</span>
                <span className="note">{c.credits} นก. · {time}</span>
                <span className="cnt">{rows.length ? `${rows.length} คน` : 'ไม่มี'}</span>
              </h4>
              {rows.length ? (
                <ul>{rows}</ul>
              ) : (
                <Note>
                  ไม่มีนักศึกษาที่มีวิชา ปวส. ตรงกับวิชานี้{T2_NONE[c.code] ? ` · ${T2_NONE[c.code]}` : ''}
                </Note>
              )}
            </div>
          );
        })}
    </div>
  );
}
