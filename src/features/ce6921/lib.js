import { useEffect, useState } from 'react';

// ---- grade colours (CSS vars defined in ce6921.css) ----
const GC = { '4.0': '--g4', '3.5': '--g35', '3.0': '--g3', '2.5': '--g25', '2.0': '--g2', '1.5': '--g15', '1.0': '--g1', 0: '--g0', '0.0': '--g0' };
const LETTER = { A: '--g4', 'B+': '--g35', B: '--g3', 'C+': '--g25', C: '--g2', 'D+': '--g15', D: '--g1', F: '--g0' };
export const GORDER = ['4.0', '3.5', '3.0', '2.5', '2.0', '1.5', '1.0', '0'];
export const gcolor = (g) => `var(${GC[g] || LETTER[g] || '--gp'})`;

// transfer evidence tiers
export const TL = { 1: 'บรรทัดฐาน 67', 2: 'รหัสเดิม', 3: 'เสนอใหม่' };
export const TIER_SYM = { 1: '✅', 2: '🔁', 3: '💡' };

// study-plan bar segments: [field, css class, label]
export const PSEG = [
  ['t1_credits', 'p1', 'พื้นฐานร่วม 1/2569'],
  ['transfer_credits', 'p2', 'เทียบโอน'],
  ['later_credits', 'p3', 'ตามแผน'],
  ['extra_credits', 'p4', 'เรียนเพิ่มนอกแผน'],
];
export const TOTAL_CREDITS = 126;

export const WEEKDAYS = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์'];

// Why nobody can transfer into these term-2 courses (written by the advisor)
export const T2_NONE = {
  'SC-061-104': 'บางคนเคยเรียนแคลคูลัส 1 ใน ปวส. แต่ตรงกับ SC-061-103 (เรียนแล้วในภาค 1/2569) ไม่ใช่แคลคูลัส 2',
  'EN-012-101': 'มีเพียงคณิตศาสตร์และสถิติเพื่องานอาชีพ ซึ่งไม่ใช่เนื้อหาคณิตศาสตร์ดิสครีต',
  'EN-012-206': 'ไม่มีผู้ใดเรียนวิชาสถาปัตยกรรมคอมพิวเตอร์หรือไมโครโพรเซสเซอร์',
};

export const VERIFY_ITEMS = [
  ['transcript', 'ใบเกรดตรงต้นฉบับ'],
  ['transfer', 'ร่างเทียบโอน'],
  ['plan', 'แผนการเรียน'],
  ['term2', 'ตารางภาค 2/2569'],
];

export const isSummer = (e) => e.suggest?.startsWith('ภาคฤดูร้อน');
export const sum = (arr, f) => arr.reduce((s, x) => s + f(x), 0);
export const shortName = (name) => name.replace(/^(นางสาว|นาย|นาง)/, '');
export const slotText = (x) =>
  `${x.day} ${String(x.start).padStart(2, '0')}:00-${String(x.end).padStart(2, '0')}:00`;

// ---- data + files ----
export const BASE = '/ce6921';
export const studentPath = (no) => `${BASE}/student/${no}`;
const DATA_BASE = '/data/ce6921';
export const docUrl = (p) => `${DATA_BASE}/${encodeURIComponent('ใบเกรด')}/${encodeURIComponent(p).replace(/%2F/g, '/')}`;

let cache = null;
function loadData() {
  if (!cache) {
    cache = fetch(`${DATA_BASE}/data.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .catch((e) => {
        cache = null;
        throw e;
      });
  }
  return cache;
}

export function useCe6921Data() {
  const [state, setState] = useState({ data: null, error: null });
  useEffect(() => {
    let alive = true;
    loadData().then(
      (data) => alive && setState({ data, error: null }),
      (error) => alive && setState({ data: null, error }),
    );
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

// ---- term 2/2569 timetables of the other CE sections ----
export const OTHER_SECTIONS = ['CE.6941', 'CE.6841', 'CE.6741'];
export const timetablePdfUrl = (pdf) =>
  `${DATA_BASE}/${encodeURIComponent('ตารางเรียน')}/${encodeURIComponent(pdf.replace(/\s*\(.*\)$/, ''))}`;

let sectionsCache = null;
export function useSections() {
  const [state, setState] = useState({ sections: null, error: null });
  useEffect(() => {
    let alive = true;
    sectionsCache ??= fetch(`${DATA_BASE}/sections-2-2569.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .catch((e) => {
        sectionsCache = null;
        throw e;
      });
    sectionsCache.then(
      (j) => alive && setState({ sections: j.sections, error: null }),
      (error) => alive && setState({ sections: null, error }),
    );
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

// confirmed term-2/2569 transfers + per-student plans (vault: เทียบโอน/แผนการเรียน 69 ยืนยัน.json)
let planCache = null;
export function usePlanConfirmed() {
  const [state, setState] = useState({ plan: null, error: null });
  useEffect(() => {
    let alive = true;
    planCache ??= fetch(`${DATA_BASE}/plan-confirmed.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .catch((e) => {
        planCache = null;
        throw e;
      });
    planCache.then(
      (plan) => alive && setState({ plan, error: null }),
      (error) => alive && setState({ plan: null, error }),
    );
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

// classroom of a course slot, from the section timetables ({room, building} or {})
export function roomOf(sections, section, code, day, start) {
  const c = sections?.[section]?.courses.find((x) => x.code === code);
  const sl = c?.slots.find((x) => x.day === day && x.start === start) ?? c?.slots.find((x) => x.day === day);
  return sl?.room ? { room: sl.room, building: sl.building } : {};
}

// all classrooms a course uses in a section, e.g. "ห้อง 115 อาคาร 1 / ห้อง 116 อาคาร 1"
export function roomsText(sections, section, code) {
  const c = sections?.[section]?.courses.find((x) => x.code === code);
  const all = (c?.slots || []).filter((x) => x.room).map((x) => `${x.room} ${x.building || ''}`.trim());
  return [...new Set(all)].join(' / ');
}

// true when two slot lists share any hour on the same day
export const slotsOverlap = (a, b) =>
  a.some((x) => b.some((y) => x.day === y.day && x.start < y.end && y.start < x.end));

// ---- per-browser review checkboxes (same keys as the original HTML page) ----
const vkey = (no, k) => `ce6921-verify-${no}-${k}`;
export function getVerified(no, k) {
  try {
    return localStorage.getItem(vkey(no, k)) === '1';
  } catch {
    return false;
  }
}
export function setVerified(no, k, on) {
  try {
    localStorage.setItem(vkey(no, k), on ? '1' : '0');
  } catch {
    /* storage blocked: the checkbox still works for this visit */
  }
}
