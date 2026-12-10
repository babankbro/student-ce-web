# Student CE — เว็บรวมโครงการ สาขาวิศวกรรมคอมพิวเตอร์ มกส.

React (Vite) + React Router เสิร์ฟด้วย nginx ใน Docker · https://student-ce.iaaaiksu.com

| เส้นทาง | หน้า |
|---|---|
| `/` | หน้าหลัก (การ์ดโครงการจาก `src/projects.js`) |
| `/ce6921` | CE.6921 ภาพรวมกลุ่ม |
| `/ce6921/student/:no` | CE.6921 ตรวจรายบุคคล |
| `/ce6921/plan` | CE.6921 แผนการเรียนฉบับยืนยัน (กลุ่ม + รายคน) |
| `/exams` | สรุปคะแนนสอบรายวิชา ภาค 1/2569 (ต้องใช้รหัสผ่าน) |
| `/exams/:id` | หน้าสรุปคะแนนของรายวิชา (`en-001-019`, `en-001-020`, `en-012-314`) |
| `/exams/:id?view=sheets` | กระดาษคำตอบที่ตรวจแล้วรายคน ของรายวิชานั้น แยกตามการสอบและห้อง พร้อมคะแนนรวม |
| `/exams/:id?view=sheets&g=<mid\|final>-<ห้อง>&s=<เลขที่>` | หลักฐานการตรวจของนักศึกษา 1 คนใน 1 การสอบ: ภาพกระดาษคำตอบ (PDF) คำตอบที่ถอดความ ระดับ % และเหตุผลรายข้อ ปรนัยเทียบเฉลย บันทึกการถอดความ |

## สรุปคะแนนสอบ (`/exams`)
`scripts/sync-exams.mjs` (รันใน `npm run sync`) คัดลอกหน้าสรุปคะแนนที่สร้างไว้ในแต่ละรายวิชาไปไว้ที่ `public/data/exams/<id>.html`
และเขียนรายชื่อวิชา (ไม่มีข้อมูลนักศึกษา) ลง `src/generated/exams-meta.json` รายวิชาและไฟล์ต้นทางกำหนดไว้ในส่วนต้นของสคริปต์
ถ้าคะแนนเปลี่ยน ให้สร้างหน้าสรุปใหม่ก่อน แล้วจึง deploy:
- EN-001-019 `python D:/work/KSU/COM_CORE/exams/summary/build_summary.py`
- EN-001-020 `python D:/work/KSU/Problem/exams/summary/build_summary.py`
- EN-012-314 `python D:/work/KSU/Lecture/AI/exams/build_summary.py --web` (ฉบับเว็บ มีแต่คะแนน ไม่มีภาพกระดาษคำตอบ)

หน้าสรุปต้องมีแต่คะแนน สคริปต์จะไม่ยอมคัดลอกหน้าสรุปที่มีภาพฝังอยู่ (`data:image`)
ส่วนกระดาษคำตอบที่ตรวจแล้ว (หลักฐานการตรวจ) ขึ้นเว็บเป็น PDF แยกรายคน: สคริปต์คัดลอก PDF จากโฟลเดอร์ `กระดาษคำตอบ … แยกรายคน`
ของแต่ละการสอบ (กำหนดใน `sheets` ของแต่ละวิชาในสคริปต์) ไปที่ `exam-files/<id>/<mid|final>-<ห้อง>/`
และเขียนรายการ (ชื่อ รหัส ลิงก์) ลง `public/data/exams/<id>.files.json` หน้าเว็บโหลดรายการนี้ตอนเปิด จึงไม่มีชื่อนักศึกษาใน JS สาธารณะ
ผลการตรวจรายคนอ่านจากโฟลเดอร์ grading ของแต่ละการสอบ (`grading` ใน `sheets`: `exam.json`, `students.json`, `grades/`)
เขียนเป็น `public/data/exams/detail/<id>/<mid|final>-<ห้อง>.json` คะแนนคำนวณแบบเดียวกับ `build_summary.py` ของแต่ละวิชา
(รวมการบวกแบบ `sum()` ของ Python และปัดเศษแบบ `round()`) จึงตรงกับหน้าสรุปทุกค่า คะแนนที่อาจารย์ปรับในหน้า HTML สำหรับตรวจ
อยู่ใน localStorage ของเบราว์เซอร์ ไม่ได้มาด้วย ถ้าแก้คะแนนให้แก้ใน `grades/*.json` แล้วสร้างหน้าสรุปใหม่และ deploy
`exam-files/` อยู่นอก `public/data` deploy จึงเทียบ checksum กับเซิร์ฟเวอร์แล้วส่งเฉพาะ PDF ที่ใหม่หรือเปลี่ยน
(ครั้งแรกประมาณ 400 MB) ห้าม commit `exam-files/` (มีใน `.gitignore` แล้ว)
nginx ล็อก `/exams`, `/data/exams/` และ `/data/exams/files/` (PDF) ด้วย basic auth จากไฟล์ `/opt/student-ce/auth/exams.htpasswd` บนเซิร์ฟเวอร์
(ไม่เก็บไว้ในโปรเจ็คนี้) ถ้ายังไม่มีไฟล์ หน้าเหล่านี้จะตอบ 500 ตั้งหรือเปลี่ยนรหัสผ่านด้วย:
```bash
ssh -t spinal 'mkdir -p /opt/student-ce/auth && read -p "username: " u && h=$(openssl passwd -apr1) && printf "%s:%s\n" "$u" "$h" > /opt/student-ce/auth/exams.htpasswd && echo saved'
```

## ข้อมูล CE.6921
ข้อมูลไม่ได้เขียนไว้ในโค้ด `npm run sync` จะอ่านบรรทัด `const DATA = [...]` จาก
`../69/CE.6921/ใบเกรด CE.6921.html` ไปเขียนเป็น `public/data/ce6921/data.json` และคัดลอกโฟลเดอร์ `ใบเกรด/` ไปไว้ด้วย
และคัดลอก `../69/CE.6921/หลักสูตร/ตารางเรียน 2-2569.json` (ตารางเรียนทุกห้อง) พร้อม PDF ไปด้วย
ตารางของห้อง CE.6941, CE.6841 และ CE.6741 จะแสดงในส่วนตารางเรียนของนักศึกษาแต่ละคน
ห้องเรียนของแต่ละคาบ (`room`, `building` ใน slot) ดึงมาจาก PDF ตารางเรียนด้วย
`python scripts/extract-rooms.py` (ต้องมี PyMuPDF; ใส่ `--dry-run` เพื่อดูผลก่อนบันทึก) ถ้า PDF ตารางเรียนเปลี่ยน ให้รันใหม่
แผนการเรียนฉบับยืนยัน (รายวิชาเทียบโอนภาค 2/2569 ที่อาจารย์ที่ปรึกษายืนยันและวิชาที่เรียนแทน) สร้างด้วย
`python scripts/confirm-plan-2569.py` (ใส่ `--dry-run` เพื่อดูผลก่อน) ซึ่งเขียน `เทียบโอน/แผนการเรียน 69 ยืนยัน.json/.md`
หน้า `แผนการเรียน CE.6921.html` และส่วนที่มีเครื่องหมาย `confirmed-2569` ในโน้ตรายคนของ vault การตัดสินใจอยู่ที่ส่วนต้นของสคริปต์
จากนั้น `python scripts/apply-confirmed-to-html.py` เขียนผลฉบับยืนยันกลับเข้า `const DATA` ของไฟล์ HTML (สำรองไฟล์เดิมก่อนทุกครั้ง)
ทั้งสองสคริปต์เริ่มจากร่างก่อนยืนยันที่เก็บไว้ใน `ใบเกรด/ข้อมูล/DATA ร่างก่อนยืนยัน.json` จึงรันซ้ำได้ ถ้าจะแก้ร่างของนักศึกษา (เช่น ได้ใบเกรดใหม่) ให้แก้ในไฟล์นี้
`python scripts/write-transfer-notes.py` เขียนโน้ตร่างเทียบโอนรายคน ส่วนแผน/ร่างในโน้ตนักศึกษา และ `ร่างเทียบโอน 69.md/.json` ใหม่จาก DATA
ถ้าแก้ข้อมูลในไฟล์ HTML แล้ว deploy ใหม่ เว็บก็จะใช้ข้อมูลล่าสุด
ส่วนการแสดงผลอยู่ใน `src/features/ce6921/` ถ้าไปแก้ส่วน `<script>` หรือ `<style>` ในไฟล์ HTML
ต้องแก้ component ฝั่ง React ให้ตรงกันเองด้วย

> `public/data` มีข้อมูลส่วนบุคคลของนักศึกษา ห้าม commit (มีใน `.gitignore` แล้ว)

## คำสั่ง
```bash
npm install
npm run sync      # ดึงข้อมูลล่าสุดจาก vault
npm run dev       # พัฒนาในเครื่อง http://localhost:5173
npm run deploy    # sync + อัปโหลดขึ้นเซิร์ฟเวอร์ spinal + build container ใหม่
```

## บนเซิร์ฟเวอร์ (`spinal:/opt/student-ce`)
- `app/` ซอร์สโปรเจ็คนี้ (build เป็น image `student-ce-web`)
- `data/` ข้อมูลที่ mount เข้า nginx ที่ `/data` แบบอ่านอย่างเดียว
- `exam-files/` PDF กระดาษคำตอบที่ตรวจแล้ว mount เข้า nginx แล้วเปิดที่ `/data/exams/files/` (ต้องใช้รหัสผ่าน)
- `auth/exams.htpasswd` รหัสผ่านของ `/exams` (สร้างบนเซิร์ฟเวอร์เท่านั้น)
- `cloudflared/` Cloudflare Tunnel `student-ce` → `student-ce.iaaaiksu.com`
- `docker compose ps | logs | up -d --build web`
