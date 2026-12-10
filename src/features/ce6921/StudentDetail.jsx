import { useEffect, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { BASE, TL, VERIFY_ITEMS, getVerified, isSummer, setVerified, sum } from './lib.js';
import { CardTitle, GradeBadge, Note, Stat, SubTitle, TierBadge } from './ui.jsx';
import Term2Schedule from './Term2Schedule.jsx';
import { StudentConfirmedPlan } from './PlanConfirmed.jsx';
import Transcript from './Transcript.jsx';

export default function StudentDetail() {
  const { data } = useOutletContext();
  const { no } = useParams();
  const d = data.find((x) => x.no === Number(no));

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [no]);

  if (!d) {
    return (
      <div className="card empty">
        ไม่พบนักศึกษาลำดับที่ {no} · <Link to={BASE}>กลับภาพรวมกลุ่ม</Link>
      </div>
    );
  }

  return (
    <section className="detail" key={d.no}>
      <h2>{d.no}. {d.name} · {d.sid}</h2>
      <div className="stack">
        <CheckSummary d={d} />
        <StudentConfirmedPlan no={d.no} />
        {d.plan?.sched && <Term2Schedule s={d.plan.sched} />}
        {d.plan && <PlanDetail p={d.plan} />}
        <TransferDetail t={d.transfer} />
        <Transcript d={d} />
      </div>
    </section>
  );
}

function CheckSummary({ d }) {
  const p = d.plan;
  const t = d.transfer;
  const s = p?.sched;
  const m = d.main;

  const a = [];
  a.push(
    m
      ? ['c-ok', `ใบเกรด ปวส.: ${m.school} สาขา${m.field} GPA ${m.gpa}`]
      : ['c-flag', 'ยังไม่มีใบเกรด ปวส.'],
  );
  if (p?.partial) a.push(['c-flag', 'ใบเกรดที่ได้รับยังไม่ครบ ร่างเทียบโอนยังไม่ครบ']);

  const b = [];
  if (p) {
    b.push(['', <>หน่วยกิตพื้นฐานร่วม 1/2569: <b>{p.t1_credits}</b> นก. (เหมือนกันทุกคน)</>]);
    b.push(['', <>เทียบโอน (ร่าง): <b>{p.transfer_credits}</b> นก.</>]);
    if (p.transfer_short_credits)
      b.push(['c-warn', `⚠️ ในจำนวนนี้ ${p.transfer_short_credits} นก. ใช้วิชา ปวส. ที่หน่วยกิตน้อยกว่า`]);
    b.push(['', <>ได้แล้ว <b>{p.earned_credits}</b> · ต้องเรียนเพิ่ม <b>{p.remaining_credits}</b> (นอกแผน {p.extra_credits}) จาก 126 นก.</>]);
  }

  const c = [];
  if (s) {
    c.push([
      '',
      <>
        ลงเรียนจริงกับ CE.6921: <b>{s.term2_credits}</b> นก.
        {s.load_with_picks !== s.term2_credits && <> → รวมวิชาห้องอื่น <b>{s.load_with_picks}</b> นก.</>}
      </>,
    ]);
    if (s.term2_dropped.length)
      c.push(['c-ok', 'ไม่ต้องลง (เทียบได้ตามร่าง): ' + s.term2_dropped.map((x) => `${x.code} ${x.name}`).join(', ')]);
    if (s.opportunities.length)
      c.push(['c-warn', 'มีโอกาสเทียบ (เสนอกรรมการ): ' + s.opportunities.map((x) => `${x.code} ${x.name}`).join(', ')]);
    const picks = s.options.filter((o) => o.pick);
    if (picks.length)
      c.push(['c-ok', 'เสนอไปเรียนห้องอื่น: ' + picks.map((o) => `${o.pick.code} กับ ${o.pick.section}`).join(', ')]);
  }

  const f = [];
  (t?.result || [])
    .filter((r) => r.credit_short)
    .forEach((r) => f.push(['c-warn', `${r.ce_code} เทียบจาก ${r.src_name} (${r.src_credits} นก.) หน่วยกิตไม่ครบ`]));
  if (t?.low?.length)
    f.push(['c-warn', 'วิชาที่เข้าข่ายแต่เกรดต่ำกว่า 2.0: ' + t.low.map((x) => `${x.src_name} ${x.grade}`).join(', ')]);
  if (p) {
    const summer = p.extra.filter(isSummer);
    if (summer.length)
      f.push([
        'c-flag',
        `วิชานอกแผนที่ต้องไปภาคฤดูร้อน/ภาคเพิ่ม ${sum(summer, (e) => e.credits)} นก.: ` + summer.map((e) => e.code).join(', '),
      ]);
    Object.entries(p.load).forEach(([k, v]) => {
      if (v > 22) f.push(['c-warn', `ภาค ${k} รวม ${v} นก. เกิน 22 ต้องขออนุมัติ`]);
    });
  }
  if (!f.length) f.push(['c-ok', 'ไม่มีประเด็นค้าง']);

  const box = (title, items) => (
    <div className="box">
      <h4>{title}</h4>
      <ul>
        {items.length ? items.map(([cls, txt], i) => <li key={i} className={cls}>{txt}</li>) : <li>—</li>}
      </ul>
    </div>
  );

  return (
    <div className="card">
      <CardTitle>สรุปสำหรับตรวจ · {d.name} ({d.sid})</CardTitle>
      <div className="chk">
        {box('ข้อมูลเดิม', a)}
        {box('หน่วยกิต', b)}
        {box('ภาค 2/2569', c)}
        {box('ประเด็นที่ควรตรวจ', f)}
      </div>
      <VerifyChecks no={d.no} />
    </div>
  );
}

function VerifyChecks({ no }) {
  const [state, setState] = useState(() => Object.fromEntries(VERIFY_ITEMS.map(([k]) => [k, getVerified(no, k)])));
  const toggle = (k, on) => {
    setVerified(no, k, on);
    setState((s) => ({ ...s, [k]: on }));
  };
  return (
    <div className="verify">
      <span className="note">บันทึกการตรวจ (เก็บในเบราว์เซอร์นี้เท่านั้น):</span>
      {VERIFY_ITEMS.map(([k, label]) => (
        <label key={k}>
          <input type="checkbox" checked={state[k]} onChange={(e) => toggle(k, e.target.checked)} /> {label}
        </label>
      ))}
    </div>
  );
}

function PlanDetail({ p }) {
  const Course = ({ c, cls, sfx }) => (
    <li className={cls}>
      {c.code} {c.name} ({c.credits}){sfx}
    </li>
  );
  const summer = p.extra.filter(isSummer);
  return (
    <div className="card">
      <CardTitle>รายวิชาที่ได้แล้วและที่ต้องเรียนเพิ่ม · สถานะ: ร่าง</CardTitle>
      {!p.has_transcript && <Note>⚠️ ยังไม่มีใบเกรด ปวส. วิชาในช่องเทียบโอนทั้งหมดถือเป็น &quot;รอใบเกรด&quot;</Note>}
      {p.partial && <Note>⚠️ ใบเกรดที่ได้รับยังไม่ครบ รายวิชาเทียบโอนยังไม่ครบ</Note>}
      <div className="tsum">
        <Stat value={p.earned_credits} label="ได้แล้ว" />
        <Stat value={p.t1_credits} label="พื้นฐานร่วม 1/2569" />
        <Stat value={p.transfer_credits} label="เทียบโอน (ร่าง)" />
        <Stat value={p.remaining_credits} label="ต้องเรียนเพิ่ม" />
        <Stat value={p.later_credits} label="ตามแผน" />
        <Stat value={p.extra_credits} label="นอกแผน" />
      </div>
      <div className="pterms">
        <div className="pterm">
          <h4><span>✔ หน่วยกิตพื้นฐานร่วม 1/2569</span><span>{p.t1_credits} นก.</span></h4>
          <ul>{p.t1.map((c) => <Course key={c.code} c={c} />)}</ul>
          <Note>เหมือนกันทุกคน ตามตารางเรียนของณัฐพรรดิ</Note>
        </div>
        <div className="pterm">
          <h4><span>✔ เทียบโอน (ร่าง)</span><span>{p.transfer_credits} นก.</span></h4>
          <ul>
            {p.transfer.length ? (
              p.transfer.map((t) => (
                <li key={t.ce_code} className="tr">
                  {t.ce_code} {t.ce_name} ({t.credits}) ← {t.src_name}
                  {t.credit_short ? ' ⚠️' : ''}
                </li>
              ))
            ) : (
              <li>รอใบเกรด</li>
            )}
          </ul>
        </div>
        {p.later.map((term) => {
          const add = p.extra.filter((e) => e.suggest === term.key);
          const load = p.load[term.key];
          return (
            <div className="pterm" key={term.key}>
              <h4><span>{term.label}</span><span>{load} นก.</span></h4>
              {load > 22 && <div className="over">⚠️ เกิน 22 นก. ต้องขออนุมัติ</div>}
              <ul>
                {term.courses.map((c) => <Course key={c.code} c={c} />)}
                {add.map((e) => <Course key={`x${e.code}`} c={e} cls="add" sfx=" ➕ นอกแผน" />)}
              </ul>
            </div>
          );
        })}
        {summer.length > 0 && (
          <div className="pterm">
            <h4><span>ภาคฤดูร้อน/ภาคเพิ่ม (เสนอ)</span><span>{sum(summer, (e) => e.credits)} นก.</span></h4>
            <ul>{summer.map((e) => <Course key={e.code} c={e} cls="add" sfx=" ➕" />)}</ul>
          </div>
        )}
      </div>
      <Note style={{ marginTop: 8 }}>
        ➕ = วิชาในช่องเทียบโอนที่เทียบไม่ได้ ต้องเรียนเพิ่ม · ภาคที่เสนอเติมได้ถึง 25 นก./ภาค (ต้องขออนุมัติเกิน 22 นก.)
        ที่เหลือจัดภาคฤดูร้อน/ภาคเพิ่ม
      </Note>
    </div>
  );
}

function TransferDetail({ t }) {
  if (!t) return <div className="card empty">ยังไม่มีร่างเทียบโอน (ไม่มีใบเกรด)</div>;
  const bt = t.credits_by_tier || {};
  const bg = t.credits_by_group || {};
  let lastGroup = null;
  const rows = [];
  (t.result || []).forEach((r, i) => {
    if (r.group !== lastGroup) {
      lastGroup = r.group;
      rows.push(<tr key={`g${i}`} className="cat"><td colSpan={7}>{r.group}</td></tr>);
    }
    if (r.tier) {
      rows.push(
        <tr key={i}>
          <td />
          <td><b>{r.ce_code}</b> {r.ce_name}</td>
          <td className="n">{r.credits}</td>
          <td className="src">
            {r.src_code} {r.src_name} <span className="note">({r.src_credits} นก. {r.src_term})</span>
            {r.credit_short && <> <span className="tb" style={{ background: 'var(--g1)' }}>⚠️ หน่วยกิตไม่ครบ</span></>}
          </td>
          <td><GradeBadge grade={r.src_grade} /></td>
          <td><TierBadge tier={r.tier}>{TL[r.tier]}{r.count67 ? ` · ${r.count67} คน` : ''}</TierBadge></td>
          <td className="basis">{r.basis}</td>
        </tr>,
      );
    } else {
      const low = (r.low || []).map((x) => `${x.src_code} ${x.src_name} เกรด ${x.grade}`).join('; ');
      rows.push(
        <tr key={i} style={{ opacity: 0.6 }}>
          <td />
          <td>{r.ce_code} {r.ce_name}</td>
          <td className="n">{r.credits}</td>
          <td className="src">—</td>
          <td />
          <td />
          <td className="basis">{low ? `เข้าข่ายแต่เกรดไม่ถึง: ${low}` : ''}</td>
        </tr>,
      );
    }
  });

  const List = ({ title, arr, withCands = true }) =>
    arr?.length ? (
      <>
        <SubTitle>{title} ({arr.length})</SubTitle>
        <Note>
          {arr
            .map((x) => `${x.src_code} ${x.src_name} [${x.grade}]` + (withCands ? ` → ${x.cands.join(', ')}` : ''))
            .join(' · ')}
        </Note>
      </>
    ) : null;

  return (
    <div className="card">
      <CardTitle>ร่างการเทียบโอน (อิงบรรทัดฐานรุ่น 67) · สถานะ: ร่าง ยังไม่ผ่านการพิจารณา</CardTitle>
      <div className="tsum">
        <Stat value={t.total_credits} label="หน่วยกิตรวมในร่าง" />
        {Object.keys(bg).map((g) => <Stat key={g} value={bg[g]} label={g} />)}
      </div>
      <div className="tsum">
        {[1, 2, 3].map((k) => <TierBadge key={k} tier={k}>{TL[k]} {bt[k] || 0} นก.</TierBadge>)}
        <span className="tb" style={{ background: 'var(--g1)' }}>⚠️ ต้นทางหน่วยกิตไม่ครบ {t.credits_short || 0} นก.</span>
        <span className="c">ต้นทางครบ <b>{t.credits_full != null ? t.credits_full : t.total_credits}</b>นก.</span>
      </div>
      <Note style={{ marginBottom: 8 }}>
        ⚠️ = วิชา ปวส. ที่ใช้เทียบมีหน่วยกิตน้อยกว่าวิชาปลายทาง (ปวส. 2567 ลดวิชาสามัญเหลือ 1–2 นก.)
        ควรตรวจกับข้อบังคับการเทียบโอน หรือรวมหลายวิชาเทียบหนึ่งวิชา
      </Note>
      <div className="tblwrap">
        <table>
          <thead>
            <tr>
              <th>กลุ่ม</th><th>วิชาหลักสูตร มกส.</th><th className="n">นก.</th><th>วิชา ปวส. ที่ใช้เทียบ</th>
              <th>เกรด</th><th>หลักฐาน</th><th>ที่มา</th>
            </tr>
          </thead>
          <tbody>{rows}</tbody>
        </table>
      </div>
      <List title="วิชา ปวส. ที่เทียบได้แต่ยังไม่ถูกใช้ (ช่องเป้าหมายถูกใช้แล้ว/เกินช่องวิชาเลือก)" arr={t.alt} />
      <List title="เข้าข่ายแต่เกรดต่ำกว่า 2.0" arr={t.low} />
      <List title="วิชาปรับพื้นฐาน (ผ.) ที่รุ่น 67 เคยเทียบ — ไม่นับในร่าง" arr={t.pass_prec} />
      <List title="ยังไม่มีคู่เทียบ (พิจารณา/เลือกเสรี)" arr={t.unmatched} withCands={false} />
    </div>
  );
}
