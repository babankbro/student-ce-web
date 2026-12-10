import ce6921Meta from './generated/ce6921-meta.json';
import examsMeta from './generated/exams-meta.json';

// One entry per card on the home page. To add a project: add an object here
// and a <Route> for its path in src/main.jsx.
// fullReload: link with a real page load (needed when nginx guards the path with a password)
export const projects = [
  {
    id: 'ce6921',
    path: '/ce6921',
    code: 'CE.6921',
    title: 'การเทียบโอนและลงรายวิชา',
    subtitle: 'นักศึกษาเทียบโอน ปวส. รุ่นปีการศึกษา 2569',
    description:
      'ผลการเรียน ปวส. รายบุคคล ร่างการเทียบโอนตามบรรทัดฐานรุ่น 67 แผนการเรียน และรายวิชาที่ต้องลงในภาค 2/2569',
    tags: ['เทียบโอน', 'แผนการเรียน', 'ตารางเรียน'],
    stats: [
      { label: 'นักศึกษา', value: ce6921Meta.students ?? '–', unit: 'คน' },
      { label: 'หลักสูตร', value: 126, unit: 'นก.' },
    ],
    updatedAt: ce6921Meta.syncedAt,
  },
  {
    id: 'exams',
    path: '/exams',
    fullReload: true,
    code: 'สอบ 1/2569',
    title: 'สรุปคะแนนสอบรายวิชา',
    subtitle: 'กลางภาค + ปลายภาค ภาค 1/2569 · ต้องใช้รหัสผ่าน',
    description: `คะแนนสอบแยกห้องและรายคน พร้อมสถิติ ของรายวิชา ${examsMeta.courses.map((c) => c.code).join(', ')}`,
    tags: ['คะแนนสอบ', 'รหัสผ่าน'],
    stats: [
      { label: 'รายวิชา', value: examsMeta.courses.length, unit: 'วิชา' },
      { label: 'ห้อง', value: new Set(examsMeta.courses.flatMap((c) => c.rooms)).size, unit: 'ห้อง' },
    ],
    updatedAt: examsMeta.syncedAt,
  },
];

export const findProject = (id) => projects.find((p) => p.id === id);
