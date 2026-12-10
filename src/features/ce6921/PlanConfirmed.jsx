import { useState } from 'react';
import { Link } from 'react-router-dom';
import { WEEKDAYS, roomOf, shortName, studentPath, usePlanConfirmed, useSections } from './lib.js';
import { CardTitle, Note, Tabs } from './ui.jsx';

// Confirmed term-2/2569 transfers, the course taken in each freed slot, and every student's plan.
// Data: vault "เทียบโอน/แผนการเรียน 69 ยืนยัน.json" (scripts/confirm-plan-2569.py) synced as plan-confirmed.json

const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];

export default function PlanConfirmed() {
  const { plan, error } = usePlanConfirmed();
  const [filter, setFilter] = useState('all');
  const [openAll, setOpenAll] = useState(null);

  if (error) return <div className="card empty">โหลดแผนการเรียนไม่สำเร็จ ({String(error.message)})</div>;
  if (!plan) return <div className="empty">กำลังโหลดแผนการเรียน…</div>;

  const byNo = Object.fromEntries(plan.students.map((s) => [s.no, s]));
  const shown = plan.students.filter((s) => filter === 'all' || s.group === filter);

  return (
    <section className="pc">
      <h2>แผนการเรียนรายบุคคล (ยืนยันรายวิชาเทียบโอนภาค 2/2569)</h2>
      <div className="stack">
        <div className="card">
          <CardTitle>การยืนยันรายวิชาเทียบโอน · อาจารย์ที่ปรึกษา {plan.decided}</CardTitle>
          <div className="scroll">
            <table>
              <thead>
                <tr><th>วิชา</th><th>เวลา</th><th>เงื่อนไข</th><th>เวลาที่ว่างให้เรียน</th></tr>
              </thead>
              <tbody>
                {plan.decisions.map((d) => (
                  <tr key={d.code}>
                    <td><b>{d.code}</b> {d.name} ({d.credits} นก.)</td>
                    <td>{d.time}</td>
                    <td>{d.rule}</td>
                    <td>{d.then}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Note style={{ marginTop: 8 }}>
            {plan.rest} · วิชาที่เรียนแทนเปิดที่ห้อง CE.6741 ในช่วงเวลาเดียวกับวิชาที่เทียบได้ จึงไม่ชนกับตาราง CE.6921 ·
            EN-012-315 เป็นวิชาภาค 1/2570 (เรียนล่วงหน้า) ส่วน EN-013-325 และ EN-013-317 ใช้เป็นวิชาชีพเลือก
          </Note>
        </div>

        <div className="pc-groups">
          {plan.groups.map((g) => (
            <div key={g.id} className={`card pc-group ${filter === g.id ? 'on' : ''}`}>
              <div className="pc-gh">
                <span className="gid">{g.id}</span>
                <b>{g.label}</b>
              </div>
              <Note>{g.members.length} คน · ลงเรียนภาค 2/2569 {g.term2_credits} นก.</Note>
              <div className="pc-members">
                {g.members.map((n) => (
                  <Link key={n} className="chip" to={studentPath(n)}>{n} {shortName(byNo[n].name)}</Link>
                ))}
              </div>
              <button type="button" className="tab" onClick={() => setFilter(filter === g.id ? 'all' : g.id)}>
                {filter === g.id ? 'แสดงทุกกลุ่ม' : 'ดูตารางและแผนของกลุ่มนี้'}
              </button>
            </div>
          ))}
        </div>

        {plan.groups
          .filter((g) => filter === 'all' || g.id === filter)
          .map((g) => (
            <div key={g.id} className="card">
              <CardTitle><span className="gid">{g.id}</span> ตารางเรียน 2/2569 ของกลุ่ม {g.id} ({g.term2_credits} นก.)</CardTitle>
              <WeekGrid courses={g.term2} />
            </div>
          ))}

        <div className="card">
          <div className="room-bar">
            <CardTitle>แผนการเรียนรายบุคคล ({shown.length} คน)</CardTitle>
            <span className="tabs tabs--inline">
              <button type="button" className="tab" onClick={() => setOpenAll(true)}>เปิดทั้งหมด</button>
              <button type="button" className="tab" onClick={() => setOpenAll(false)}>ปิดทั้งหมด</button>
            </span>
          </div>
          <Tabs
            items={[['all', 'ทุกกลุ่ม'], ...plan.groups.map((g) => [g.id, `กลุ่ม ${g.id} (${g.members.length})`])]}
            value={filter}
            onChange={setFilter}
          />
          {shown.map((s) => (
            <details key={`${s.no}-${openAll}`} className="pc-st" open={openAll ?? false}>
              <summary>
                <span className="gid">{s.group}</span>
                <b>{s.no}. {s.name}</b>
                <StatusChips s={s} />
                <span className="note pc-right">ได้แล้ว {s.credits.earned} · ต้องเรียน {s.credits.remaining} นก.</span>
              </summary>
              <StudentPlanBody s={s} />
              <Link className="pc-link" to={studentPath(s.no)}>ตรวจรายบุคคล →</Link>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

// card on the student page
export function StudentConfirmedPlan({ no }) {
  const { plan } = usePlanConfirmed();
  const s = plan?.students.find((x) => x.no === no);
  if (!s) return null;
  const g = plan.groups.find((x) => x.id === s.group);
  return (
    <div className="card pc">
      <CardTitle>
        แผนการเรียนฉบับยืนยัน {plan.decided} · <span className="gid">{s.group}</span> กลุ่ม {s.group}
      </CardTitle>
      <Note>{g?.label} · <Link to="/ce6921/plan">ดูทุกกลุ่ม</Link></Note>
      <div style={{ margin: '8px 0' }}><StatusChips s={s} /></div>
      <StudentPlanBody s={s} grid />
    </div>
  );
}

function StatusChips({ s }) {
  return (
    <>
      {s.confirmed.map((x) => <span key={x.code} className="chip pc-ok">✔ เทียบ {x.code}{x.combo ? ' (2→1)' : ''}</span>)}
      {s.pending.map((x) => <span key={x.code} className="chip pc-wait">⏳ {x.code} รอกรรมการ (2→1)</span>)}
      {s.replacements.map((x) => <span key={x.code} className="chip pc-add">＋ {x.code}</span>)}
      {!s.confirmed.length && !s.pending.length && <span className="chip">เรียนตามตาราง CE.6921</span>}
    </>
  );
}

function StudentPlanBody({ s, grid = false }) {
  const c = s.credits;
  const studied = c.remaining;
  const pct = (v) => `${(v / 126) * 100}%`;
  const combos = [...s.confirmed, ...s.pending].filter((x) => x.why);
  const notes = [
    ...combos.map((x) => `เทียบ 2→1 ${x.code}: ${x.why}${x.grade ? ` · เกรดเฉลี่ยถ่วงน้ำหนัก ${x.grade}` : ''} · ${x.fallback}`),
    ...combos.filter((x) => x.check).map((x) => `✔ ${x.check}`),
    ...combos.flatMap((x) => (x.alts.length ? [`วิชาที่พิจารณาแต่ไม่เลือก: ${x.alts.join('; ')}`] : [])),
    ...s.swaps.map((w) => `สลับวิชาต้นทางของ ${w.slot} ${w.slot_name}: เดิม ${w.from} → ${w.to} ${w.why}`),
    ...s.fills,
    ...s.notes.map((n) => `⚠️ ${n}`),
  ];
  return (
    <div className="pc-body">
      <div className="pc-bar" aria-hidden>
        <span className="p1" style={{ width: pct(c.t1) }} />
        <span className="p2" style={{ width: pct(c.transfer) }} />
        <span className="p3" style={{ width: pct(studied) }} />
      </div>
      <Note>
        พื้นฐานร่วม 1/2569 {c.t1} + เทียบโอน {c.transfer} = ได้แล้ว <b>{c.earned}</b> · ต้องเรียนต่อ <b>{c.remaining}</b> · รวม {c.total}/126 นก.
      </Note>

      {(s.confirmed.length > 0 || s.pending.length > 0) && (
        <div className="scroll">
          <table style={{ marginTop: 8 }}>
            <thead><tr><th>วิชาที่เทียบภาคนี้</th><th>วิชา ปวส.</th><th>สถานะ</th></tr></thead>
            <tbody>
              {[...s.confirmed, ...s.pending].map((x) => (
                <tr key={x.code}>
                  <td><b>{x.code}</b> {x.name} ({x.credits} นก.)</td>
                  <td>{x.sources.map((y) => `${y.code} ${y.name} (${y.credits} นก., ${y.grade})`).join(' + ')}</td>
                  <td><span className={`chip ${x.status.startsWith('ยืนยัน') ? 'pc-ok' : 'pc-wait'}`}>{x.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {notes.length > 0 && (
        <ul className="pc-notes">
          {notes.map((n) => <li key={n}>{n}</li>)}
        </ul>
      )}

      {combos.filter((x) => x.coverage).map((x) => (
        <div key={x.code} className="scroll">
          <table style={{ marginTop: 4 }}>
            <thead><tr><th>เนื้อหา {x.code} {x.name}</th><th>มาจากวิชา ปวส.</th></tr></thead>
            <tbody>
              {x.coverage.map(([topic, by]) => <tr key={topic}><td>{topic}</td><td>{by}</td></tr>)}
            </tbody>
          </table>
        </div>
      ))}

      {grid && <WeekGrid courses={s.terms[0].courses} />}

      <div className="scroll">
        <table className="pc-terms">
          <thead><tr><th>ภาค</th><th>รหัส</th><th>ชื่อวิชา</th><th className="n">นก.</th><th>หมายเหตุ</th></tr></thead>
          <tbody>
            {s.terms.map((t) =>
              t.courses.map((co, i) => (
                <tr key={`${t.key}-${co.code}-${i}`} className={co.kind === 'แทน' ? 'rep' : co.kind === 'เรียนเพิ่ม' ? 'addl' : ''}>
                  {i === 0 && (
                    <td rowSpan={t.courses.length} className="pc-term">
                      {t.label}
                      <br />
                      <span className="note">{t.credits} นก.</span>
                    </td>
                  )}
                  <td><b>{co.code}</b></td>
                  <td>{co.name}</td>
                  <td className="n">{co.credits}</td>
                  <td className="note">
                    {co.kind === 'แทน'
                      ? `เรียนแทน ${co.instead_of} · ${co.section} ${co.time}`
                      : co.kind === 'เรียนเพิ่ม'
                        ? `เรียนเพิ่ม (${co.note || 'เทียบไม่ได้'})`
                        : co.time || ''}
                  </td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function WeekGrid({ courses }) {
  const { sections } = useSections();
  const cell = {};
  for (const c of courses) for (const sl of c.slots || []) for (let h = sl.start; h < sl.end; h++) cell[`${sl.day}-${h}`] = [c, sl];
  return (
    <div className="scroll">
      <table className="wk">
        <thead>
          <tr><th />{HOURS.map((h) => <th key={h}>{String(h).padStart(2, '0')}</th>)}</tr>
        </thead>
        <tbody>
          {WEEKDAYS.map((d) => {
            const tds = [];
            for (let i = 0; i < HOURS.length; i++) {
              const hit = cell[`${d}-${HOURS[i]}`];
              if (!hit) {
                tds.push(<td key={i} />);
                continue;
              }
              const [c, sl] = hit;
              let span = 1;
              while (i + span < HOURS.length && cell[`${d}-${HOURS[i + span]}`]?.[0] === c) span++;
              const r = roomOf(sections, c.section, c.code, d, sl.start);
              tds.push(
                <td key={i} colSpan={span} className={c.kind === 'แทน' ? 'add' : 'k'}>
                  <b>{c.code}</b>
                  {c.name}
                  {c.kind === 'แทน' && <small>{c.section} · แทน {c.instead_of}</small>}
                  {r.room && (
                    <span className="wk-room" title={`${r.room} ${r.building || ''}`}>
                      📍 {r.room}
                      {r.building && <small>{r.building}</small>}
                    </span>
                  )}
                </td>,
              );
              i += span - 1;
            }
            return <tr key={d}><th>{d}</th>{tds}</tr>;
          })}
        </tbody>
      </table>
    </div>
  );
}
