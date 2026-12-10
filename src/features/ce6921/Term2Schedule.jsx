import { Fragment, useState } from 'react';
import {
  OTHER_SECTIONS, TL, WEEKDAYS, roomOf, roomsText, slotsOverlap, timetablePdfUrl, useSections,
} from './lib.js';
import { CardTitle, GradeBadge, Note, SrcNote, SubTitle, Tabs, TierBadge } from './ui.jsx';

const HOURS = Array.from({ length: 11 }, (_, i) => 8 + i); // 08:00 – 18:00 columns

function SlotStatus({ c }) {
  if (c.status === 'ว่าง') return <span className="st-ok">ว่าง เรียนได้</span>;
  if (c.status === 'ว่างแบบมีเงื่อนไข')
    return (
      <span className="st-c">
        ว่าง ถ้า{c.moves.map((m) => (m.how === 'เทียบ' ? `เทียบ ${m.code} ได้` : `ย้าย ${m.code} ไป ${m.to}`)).join(' และ ')}
      </span>
    );
  return <span className="st-x">ชนกับ {c.clash.join(', ')}</span>;
}

function WeekGrid({ items }) {
  return (
    <div className="tblwrap">
      <table className="wk">
        <thead>
          <tr>
            <th>วัน</th>
            {HOURS.map((h) => <th key={h}>{String(h).padStart(2, '0')}:00</th>)}
          </tr>
        </thead>
        <tbody>
          {WEEKDAYS.map((day) => {
            const cells = [];
            for (let h = 8; h < 19; ) {
              const it = items.find((x) => x.slots.some((sl) => sl.day === day && sl.start === h));
              if (it) {
                const sl = it.slots.find((sl) => sl.day === day && sl.start === h);
                const span = Math.min(sl.end, 19) - h;
                cells.push(
                  <td key={h} className={it.cls} colSpan={span} title={it.title}>
                    <b>{it.code}</b>
                    {it.name}
                    {it.sub && <small>{it.sub}</small>}
                    {sl.room && (
                      <span className="wk-room" title={`${sl.room} ${sl.building || ''}`}>
                        📍 {sl.room}
                        {sl.building && <small>{sl.building}</small>}
                      </span>
                    )}
                    {it.tag && <span className={`wk-tag ${it.tagCls || ''}`}>{it.tag}</span>}
                  </td>,
                );
                h += span;
              } else {
                cells.push(<td key={h} />);
                h++;
              }
            }
            return (
              <tr key={day}>
                <td>{day}</td>
                {cells}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const STATUS_SHORT = { ว่าง: ['ว่าง เรียนได้', 'ok'], ว่างแบบมีเงื่อนไข: ['ว่างแบบมีเงื่อนไข', 'c'] };

// What a course in another room means for this student: proposed pick, needed (out-of-plan
// course offered there) or early (next-term plan course offered there), plus its clash status.
function relevanceIn(s, section) {
  const rel = {};
  s.options.forEach((o) =>
    o.candidates
      .filter((c) => c.section === section)
      .forEach((c) => {
        const picked = o.pick && o.pick.section === section && o.pick.code === c.code;
        rel[c.code] = { kind: picked ? 'pick' : 'need', status: c.status, clash: c.clash, forCode: o.code };
      }),
  );
  s.early
    .filter((e) => e.section === section)
    .forEach((e) => {
      rel[e.code] ??= { kind: 'early', status: e.status, clash: e.clash, slot: e.plan_slot };
    });
  return rel;
}

const OWN_ROOM = 'CE.6921';
const ME = 'me';

// The student's own room: which courses they actually sit, which are dropped (transferable)
// and which might still be transferable.
function ownRoomItems(s, info) {
  const dropped = new Set(s.term2_dropped.map((c) => c.code));
  const opp = new Set(s.opportunities.map((c) => c.code));
  return info.courses.map((c) => {
    const base = { code: c.code, name: c.name, sub: `${c.credits} นก. · ${c.teacher}`, slots: c.slots };
    if (dropped.has(c.code)) return { ...base, cls: 'dropped', tag: '✔ เทียบได้ตามร่าง ไม่ต้องลง', tagCls: 'ok' };
    if (opp.has(c.code)) return { ...base, cls: 'k', tag: '💡 มีโอกาสเทียบ (เสนอกรรมการ)', tagCls: 'c' };
    return { ...base, cls: 'k' };
  });
}

function otherRoomItems(s, info, rel, ownItems) {
  const ownSlots = ownItems.filter((it) => it.cls === 'k').flatMap((it) => it.slots);
  return info.courses.map((c) => {
    const r = rel[c.code];
    const clashOwn = slotsOverlap(c.slots, ownSlots);
    let cls = 'other';
    let tag = null;
    let tagCls = '';
    if (r?.kind === 'pick') {
      cls = 'add';
      tag = '➕ เสนอเรียนเทอมนี้';
    } else if (r) {
      cls = 'need';
      const [txt, k] = STATUS_SHORT[r.status] ?? [`ชนกับ ${(r.clash || []).join(', ')}`, 'x'];
      tag = `${r.kind === 'early' ? 'เรียนล่วงหน้าได้?' : `ต้องเรียน${r.forCode !== c.code ? ` (แทน ${r.forCode})` : ''}`} · ${txt}`;
      tagCls = k;
    } else if (clashOwn) {
      cls = 'other clash';
    }
    return {
      code: c.code,
      name: c.name,
      sub: `${c.credits} นก. · ${c.teacher}`,
      slots: c.slots,
      cls,
      tag,
      tagCls,
      title: clashOwn && cls !== 'add' ? 'เวลาชนกับตารางเรียนของนักศึกษา' : undefined,
    };
  });
}

// Week timetable with one tab per room: the student's own timetable, then each CE room's
// timetable for term 2/2569 (what that room studies and when), highlighted for this student.
function RoomSchedule({ s, ownItems }) {
  const { sections, error } = useSections();
  const [tab, setTab] = useState(ME);

  const rooms = sections ? [OWN_ROOM, ...OTHER_SECTIONS].filter((k) => sections[k]) : [];
  const rels = Object.fromEntries(OTHER_SECTIONS.filter((k) => rooms.includes(k)).map((k) => [k, relevanceIn(s, k)]));
  const current = tab !== ME && rooms.includes(tab) ? tab : ME;

  // teacher + classroom for the student's own grid, taken from the room it is studied with
  const meItems = ownItems.map((it) => {
    const code = it.code.replace(/^➕ /, '');
    const src = sections?.[it.section]?.courses.find((c) => c.code === code);
    if (!src) return it;
    return {
      ...it,
      sub: `${src.credits} นก. · ${src.teacher}`,
      slots: it.slots.map((sl) => ({ ...sl, ...roomOf(sections, it.section, code, sl.day, sl.start) })),
    };
  });

  const tabs = [[ME, `ตารางของนักศึกษา (${s.load_with_picks} นก.)`]].concat(
    rooms.map((k) => {
      if (k === OWN_ROOM) return [k, `${k} ห้องตัวเอง`];
      const n = Object.keys(rels[k]).length;
      return [k, `${k} · ปี ${sections[k].year}${n ? ` (${n})` : ''}`];
    }),
  );

  let items = meItems;
  let legend = (
    <>
      <span><i className="lg-k" />ลงเรียนกับห้อง CE.6921</span>
      <span><i className="lg-add" />วิชานอกแผนที่เสนอให้ไปเรียนกับห้องอื่น</span>
    </>
  );
  if (current === OWN_ROOM) {
    items = ownRoomItems(s, sections[OWN_ROOM]);
    legend = (
      <>
        <span><i className="lg-k" />นักศึกษาลงเรียนวิชานี้</span>
        <span><i className="lg-dropped" />เทียบโอนได้ตามร่าง ไม่ต้องลงเรียน</span>
      </>
    );
  } else if (current !== ME) {
    items = otherRoomItems(s, sections[current], rels[current], ownItems);
    legend = (
      <>
        <span><i className="lg-add" />เสนอให้นักศึกษาไปเรียนห้องนี้</span>
        <span><i className="lg-need" />วิชาที่นักศึกษาต้องเรียน/เรียนล่วงหน้าได้ (ตัวเลขบนแท็บ = จำนวนวิชา)</span>
        <span><i className="lg-clash" />วิชาอื่นที่เวลาชนกับตารางของนักศึกษา</span>
      </>
    );
  }
  const info = current !== ME ? sections[current] : null;

  return (
    <>
      <Tabs className="tabs room-tabs" items={tabs} value={current} onChange={setTab} />
      {error && <Note style={{ marginBottom: 8 }}>โหลดตารางเรียนห้องอื่นไม่สำเร็จ แสดงเฉพาะตารางของนักศึกษา</Note>}
      <div className="room-bar">
        <div className="legend">{legend}</div>
        {info && (
          <span className="note">
            ห้อง {current} · ปี {info.year} · {info.credits} นก. · {info.courses.length} วิชา
            {info.pdf && (
              <>
                {' · '}
                <a href={timetablePdfUrl(info.pdf)} target="_blank" rel="noopener noreferrer">PDF ต้นฉบับ ↗</a>
              </>
            )}
          </span>
        )}
      </div>
      <WeekGrid items={items} />
    </>
  );
}

export default function Term2Schedule({ s }) {
  const { sections } = useSections();
  const items = s.term2.map((c) => ({ code: c.code, name: c.name, slots: c.slots, cls: 'k', section: 'CE.6921' }));
  s.options.forEach((o) => {
    if (!o.pick) return;
    const c = o.candidates.find((x) => x.section === o.pick.section && x.code === o.pick.code);
    if (c)
      items.push({ code: `➕ ${c.code}`, name: `${c.name} (${c.section})`, slots: c.slots, cls: 'add', section: c.section });
  });
  const roomNote = (section, code) => {
    const r = roomsText(sections, section, code);
    return r ? <div className="note">📍 {r}</div> : null;
  };

  return (
    <div className="card">
      <CardTitle>
        ภาค 2/2569 · ตารางเรียนจริง {s.term2_credits} นก.
        {s.load_with_picks !== s.term2_credits && ` + วิชาห้องอื่น = ${s.load_with_picks} นก.`}
      </CardTitle>
      <Note style={{ marginBottom: 8 }}>
        เลือกแท็บเพื่อดูตารางเรียนของแต่ละห้อง (เรียนวิชาอะไร คาบไหน) · ตรวจเวลาชนจากตาราง CE.6921 / 6941 / 6841 / 6741
      </Note>
      <RoomSchedule s={s} ownItems={items} />

      {s.term2_dropped.length > 0 && (
        <>
          <SubTitle>ไม่ต้องลงเรียนเทอมนี้ (เทียบโอนได้ตามร่าง)</SubTitle>
          <Note>
            {s.term2_dropped.map((c, i) => (
              <Fragment key={c.code}>
                {i > 0 && ' · '}
                <s>{c.code} {c.name}</s> ({c.time})
              </Fragment>
            ))}
          </Note>
        </>
      )}

      <SubTitle>วิชาในตารางเทอมนี้ที่มีโอกาสเทียบได้ (ควรเสนอกรรมการก่อนลงทะเบียน)</SubTitle>
      {s.opportunities.length ? (
        <div className="tblwrap">
          <table>
            <thead>
              <tr><th>วิชาเทอมนี้</th><th>วิชา ปวส. ที่อาจใช้เทียบ</th><th>เกรด</th><th>หลักฐาน</th><th>หมายเหตุ</th></tr>
            </thead>
            <tbody>
              {s.opportunities.map((o) =>
                o.sources.slice(0, 4).map((x, i) => (
                  <tr key={`${o.code}-${i}`}>
                    <td>
                      {i === 0 && (
                        <>
                          <b>{o.code}</b> {o.name}
                          <Note>{o.time}</Note>
                        </>
                      )}
                    </td>
                    <td>
                      {x.src_code} {x.src_name} <span className="note">({x.credits} นก.)</span>
                    </td>
                    <td><GradeBadge grade={x.grade} /></td>
                    <td><TierBadge tier={x.tier}>{TL[x.tier]}</TierBadge></td>
                    <td className="basis"><SrcNote x={x} /></td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <Note>ไม่มี</Note>
      )}

      <SubTitle>วิชานอกแผน (เทียบไม่ได้): เปิดห้องไหน ว่างไปเรียนหรือไม่</SubTitle>
      {s.options.length ? (
        <div className="tblwrap">
          <table>
            <thead>
              <tr><th>ต้องเรียนเพิ่ม</th><th>เปิดที่</th><th>เวลา</th><th>สถานะ</th></tr>
            </thead>
            <tbody>
              {s.options.map((o) =>
                !o.candidates.length ? (
                  <tr key={o.code}>
                    <td><b>{o.code}</b> {o.name}</td>
                    <td colSpan={3} className="note">ไม่เปิดในห้อง CE ภาคนี้ → ภาค 1/2570 หรือภาคฤดูร้อน</td>
                  </tr>
                ) : (
                  o.candidates.map((c, i) => {
                    const picked = o.pick && o.pick.section === c.section && o.pick.code === c.code;
                    return (
                      <tr key={`${o.code}-${i}`}>
                        <td>{i === 0 && <><b>{o.code}</b> {o.name}</>}</td>
                        <td>
                          {c.section} {c.code !== o.code ? `${c.code} ${c.name}` : ''}
                          {roomNote(c.section, c.code)}
                        </td>
                        <td>{c.time}</td>
                        <td>
                          <SlotStatus c={c} />
                          {picked ? <> · <b>เสนอเรียนเทอมนี้</b></> : o.blocked && c.status === 'ว่าง' ? ` · ${o.blocked}` : ''}
                        </td>
                      </tr>
                    );
                  })
                ),
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <Note>ไม่มีวิชานอกแผน</Note>
      )}

      {s.early.length > 0 && (
        <>
          <SubTitle>วิชาตามแผนภาค 1/2570 ที่เปิดเทอมนี้ (เรียนล่วงหน้าได้หรือไม่)</SubTitle>
          <div className="tblwrap">
            <table>
              <thead>
                <tr><th>วิชา</th><th>ห้อง</th><th>เวลา</th><th>สถานะ</th></tr>
              </thead>
              <tbody>
                {s.early.map((e, i) => (
                  <tr key={`${e.code}-${i}`}>
                    <td>
                      <b>{e.code}</b> {e.name}
                      {e.plan_slot && <Note>ใช้เป็น{e.plan_slot}</Note>}
                    </td>
                    <td>
                      {e.section}
                      {roomNote(e.section, e.code)}
                    </td>
                    <td>{e.time}</td>
                    <td><SlotStatus c={e} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Note style={{ marginTop: 8 }}>
        ยังไม่ได้ตรวจที่นั่งว่าง ห้องของสาขาอื่น และเงื่อนไขการลงทะเบียนข้ามห้อง · เพดาน 25 นก./ภาคเป็นข้อสมมติ (ต้องขออนุมัติเกิน 22)
      </Note>
    </div>
  );
}
