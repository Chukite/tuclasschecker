# TU Class Check

เว็บจัดตารางเรียนสำหรับนักศึกษามหาวิทยาลัยธรรมศาสตร์ ค้นหารายวิชาจาก Appwrite เลือกกลุ่มเรียน และตรวจสอบเวลาเรียนหรือเวลาสอบที่ชนกันอัตโนมัติ รองรับภาษาไทยเป็นหลักและสลับเป็นภาษาอังกฤษได้

## Features

- ค้นหารายวิชาตามรหัส ปีการศึกษา และภาคเรียน
- แสดงกลุ่มเรียน เวลาเรียน ห้อง จำนวนที่นั่ง และกำหนดการสอบ
- จัดแผนการเรียน 4 ปี แยกภาค 1, 2 และฤดูร้อน
- จัดตารางรายสัปดาห์แบบ responsive สำหรับแต่ละภาคเรียน
- ตรวจสอบ class conflict และ exam conflict
- นับหน่วยกิตของภาคเรียน ปีการศึกษา และรวมทั้งแผน 4 ปี
- สลับภาษาไทย/English
- ใช้ฟอนต์ THAMMASAT จากไฟล์ที่จัดเก็บในโปรเจกต์
- บันทึกตารางไว้ใน `localStorage` โดยอัตโนมัติ
- เก็บ Appwrite API key ไว้ฝั่ง server เท่านั้น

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
```

API key ต้องมีสิทธิ์อ่าน TablesDB ตาราง `class_sections` โดยข้อมูลที่เว็บไซต์ใช้คือ `course_code`, `class_name_th`, `class_name_en`, `section`, `credits`, `study_time`, `test_time`, `campus_name`, `instructor`, `capacity`, `enrolled`, `available` และ `class_note`

## Commands

```bash
pnpm dev       # development server
pnpm lint      # ESLint
pnpm build     # production build
pnpm start     # production server
```
