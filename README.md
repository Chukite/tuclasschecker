# TU Class Check

เว็บจัดตารางเรียนสำหรับนักศึกษามหาวิทยาลัยธรรมศาสตร์ ค้นหารายวิชาจาก Appwrite เลือกกลุ่มเรียน และตรวจสอบเวลาเรียนหรือเวลาสอบที่ชนกันอัตโนมัติ รองรับภาษาไทยเป็นหลักและสลับเป็นภาษาอังกฤษได้

## Features

- ค้นหารายวิชาตามรหัส ปีการศึกษา และภาคเรียน
- แสดงกลุ่มเรียน เวลาเรียน ห้อง จำนวนที่นั่ง และกำหนดการสอบ
- จัดแผนการเรียน 4 ปี แยกภาค 1, 2 และฤดูร้อน
- จัดตารางรายสัปดาห์แบบ responsive สำหรับแต่ละภาคเรียน
- ตรวจสอบ class conflict และ exam conflict
- แนะนำกลุ่มเรียนเวลาอื่นเมื่อช่วยลด class conflict
- แจ้งเตือนรายวิชาที่มีหมายเหตุเกี่ยวกับโควตาหรือเงื่อนไขการลงทะเบียน
- นับหน่วยกิตของภาคเรียน ปีการศึกษา และรวมทั้งแผน 4 ปี
- ส่งออกและนำเข้าแผนการเรียนด้วย `TUCC1` seed โดยไม่รวมข้อมูลบัญชี
- สลับภาษาไทย/English
- ใช้ฟอนต์ THAMMASAT จากไฟล์ที่จัดเก็บในโปรเจกต์
- บันทึกตารางไว้ใน `localStorage` โดยอัตโนมัติ
- สมัคร/เข้าสู่ระบบด้วย Appwrite แบบไม่บังคับ และซิงก์ตารางส่วนตัวข้ามอุปกรณ์
- เก็บ Appwrite API key ไว้ฝั่ง server เท่านั้น

ข้อมูล guest และข้อมูลของแต่ละบัญชีถูกแยก namespace ใน browser และใน Appwrite; เมื่อออกจากระบบ แอปจะคืนตาราง guest เดิมโดยไม่แสดงตารางของบัญชีที่เพิ่งออก

## Run locally

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

เปิด [http://localhost:3000](http://localhost:3000)

## Appwrite configuration

กำหนดค่าต่อไปนี้ใน `.env.local`:

```env
APPWRITE_ENDPOINT=https://sgp.cloud.appwrite.io/v1
APPWRITE_PROJECT_ID=...
APPWRITE_API_KEY=...
APPWRITE_DATABASE_ID=tu_classes
APPWRITE_TABLE_ID=class_sections
NEXT_PUBLIC_APPWRITE_ENDPOINT=https://sgp.cloud.appwrite.io/v1
NEXT_PUBLIC_APPWRITE_PROJECT_ID=...
NEXT_PUBLIC_APPWRITE_DATABASE_ID=tu_classes
NEXT_PUBLIC_APPWRITE_SCHEDULE_TABLE_ID=user_schedules
```

API key ต้องมีสิทธิ์อ่าน TablesDB ตาราง `class_sections` โดยข้อมูลที่เว็บไซต์ใช้คือ `course_code`, `class_name_th`, `class_name_en`, `section`, `credits`, `study_time`, `test_time`, `campus_name`, `instructor`, `capacity`, `enrolled`, `available` และ `class_note`

### Optional account and schedule sync

ใน Appwrite Console:

1. เพิ่ม Web platform สำหรับ hostname ที่ใช้จริงและ `localhost` สำหรับพัฒนา
2. เปิด Auth > Email/Password
3. สร้าง table `user_schedules` ใน database เดียวกัน พร้อมเปิด **Row security**
4. เพิ่ม columns ต่อไปนี้:
   - `schedule`: encrypted longtext, required
   - `active_plan_year`: integer, required, min 1, max 4
   - `active_plan_term`: integer, required, min 1, max 3
   - `language`: varchar(2), required
5. ที่ table permissions ให้ role **Users** มีสิทธิ์ **Create** เท่านั้น ไม่ต้องให้ Read/Update/Delete ระดับ table

แอปกำหนด Read/Update/Delete ของแต่ละ row ให้เฉพาะเจ้าของบัญชีโดยอัตโนมัติ จึงไม่ควรปิด Row security หรือเปิดสิทธิ์ Read ระดับ table ให้ผู้ใช้ทั้งหมด ค่า `NEXT_PUBLIC_*` เป็น client configuration ไม่ใช่ secret และ local development สามารถ fallback ไปใช้ค่า server ที่ชื่อเดียวกันโดยไม่ส่ง API key ไปยัง browser; `APPWRITE_API_KEY` ยังคงใช้เฉพาะ server route สำหรับค้นหารายวิชา

## Commands

```bash
pnpm dev       # development server
pnpm lint      # ESLint
pnpm build     # production build
pnpm start     # production server
```
