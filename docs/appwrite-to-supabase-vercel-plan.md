# แผนย้าย Backend: เก็บ Appwrite Auth, ย้ายส่วนอื่น

## เป้าหมาย

คง Appwrite ไว้เป็นระบบบัญชีผู้ใช้และ login เท่านั้น ส่วนฐานข้อมูล, ไฟล์, API/backend logic และ realtime ย้ายไป Supabase กับ Vercel เป็นลำดับ โดยคง Appwrite user ID เดิมเป็น identity key เพื่อไม่ต้องย้ายรหัสผ่านหรือสร้างบัญชีใหม่

จากภาพมี 129 MAU; หากเพิ่ม 10 เท่าจะประมาณ 1,290 MAU เทียบ Appwrite Free ที่ 75,000 MAU จึงมีพื้นที่เหลือมากสำหรับ Auth แต่ DB reads 132.3K หากเพิ่ม 4 เท่าจะราว 529K และ 10 เท่าราว 1.323M เทียบ Appwrite Free 500K reads/เดือน จึงควรย้าย database ออก

ข้อจำกัดที่ต้องวางแผนก่อนเลือกทุกบริการเป็น Free: Appwrite Free ใช้อีเมลระบบทั่วไป ไม่มี custom SMTP และ Phone/SMS OTP ไม่มีใน Free; Supabase Free มี storage 1 GB ขณะที่ภาพ Appwrite แสดง Storage 1.06 GB จึงย้ายไฟล์ทั้งหมดเข้า Supabase Storage Free ตรง ๆ ไม่พอ ต้องลบ/บีบอัดอย่างน้อยส่วนที่เกิน หรือใช้ object storage เจ้าอื่น/แผนที่มีพื้นที่เพิ่ม

## สถาปัตยกรรมเป้าหมาย

```text
Browser ── Appwrite Auth ── email/password, email OTP, verification, Google, sessions
   │
   └── Vercel Next.js API ── ตรวจ Appwrite session ก่อนทำรายการแทนผู้ใช้
                                  ├── Supabase PostgreSQL / Realtime
                                  └── Object storage (เลือกหลังวัดไฟล์จริง)
```

Supabase จะไม่เชื่อถือ Appwrite session ให้อัตโนมัติ; Appwrite ไม่อยู่ในรายชื่อ third-party Auth integrations ที่ Supabase รองรับโดยตรงในปัจจุบัน. แนวทางเริ่มต้นจึงให้ protected data ผ่าน Vercel API: API ตรวจ session กับ Appwrite, อ่าน Appwrite user ID จากผลตรวจ, แล้วจำกัดทุก query ให้ตรงกับ ID นั้น. เก็บ Supabase service key ฝั่ง server เท่านั้น ห้ามให้ browser ส่ง user ID ที่เชื่อเองหรือเรียก service key โดยตรง. เนื่องจาก service key ข้าม RLS ได้ ต้องทดสอบ authorization ของทุก route อย่างเข้มงวด

ข้อมูลรายวิชา/ประกาศที่เป็น public สามารถอ่านจาก Supabase ด้วย public key และ RLS แบบ read-only ได้. หากต้องการให้ browser เรียก Supabase โดยตรงสำหรับข้อมูล private หรือ Realtime ต้องออกแบบและทดสอบการส่ง identity claims ที่ Supabase เชื่อถือก่อน; อย่าถือว่า Appwrite cookie/JWT ใช้กับ Supabase RLS ได้เอง

## ขอบเขตการย้าย

| ส่วนปัจจุบัน | ปลายทาง | วิธีรักษา identity/behavior |
|---|---|---|
| Appwrite Auth | คง Appwrite | password, email verification/reset, Google identity และ sessions อยู่เดิม |
| `class_sections` / course catalog | Supabase Postgres | คง course IDs เดิมเป็น text keys; public read ผ่าน RLS/cache |
| `user_schedules` | Supabase Postgres | เพิ่ม `appwrite_user_id` text; ทุกการอ่าน/เขียนผ่าน Vercel หลังตรวจ session |
| Account preferences | Supabase `profiles` | export Appwrite prefs; ใช้ Appwrite user ID เป็น owner key |
| notifications, donor shoutouts, site settings | Supabase Postgres | public read เฉพาะข้อมูลที่เผยแพร่; write ผ่าน admin API |
| Appwrite Storage files | Supabase Storage หรือ object storage อื่น | ย้าย metadata/URLs และตรวจ bucket/file permissions; Free Supabase มี 1 GB |
| Appwrite Functions/backend logic | Vercel API/Functions | ย้ายทีละ route; คง input/output และตรวจ admin guard |
| Appwrite Realtime | Supabase Realtime หรือ API sync | ต้องแก้ auth boundary; Appwrite session ใช้ยืนยันกับ Supabase ไม่ได้โดยอัตโนมัติ |
| Discord feedback | คง Vercel route เดิม | ไม่จำเป็นต้องย้าย |

## ขั้นตอน

### 1. สำรวจและสำรอง

1. ตรวจ schema, indexes, record counts, read/write hotspots, realtime subscriptions, Appwrite Functions และ bucket ทั้งหมด
2. แยก Appwrite Storage 1.06 GB ว่ามีไฟล์ใดใช้จริง/ลบหรือบีบอัดได้; วัดขนาด PostgreSQL แยกจากขนาดไฟล์
3. export tables, Appwrite account preferences, files และ metadata พร้อม checksums; เก็บ backup นอก Git และห้ามพิมพ์ข้อมูลส่วนบุคคลหรือ secrets ลง logs
4. บันทึก baseline ของ latency, bandwidth, storage, reads และจำนวน auth/email OTP ต่อรอบ

### 2. เตรียม Supabase และ file storage

1. สร้าง staging project ใน Singapore (`ap-southeast-1`); ตั้ง SQL migrations สำหรับ tables, indexes, constraints และ RLS
2. คง IDs ของ content เดิม และใช้ `appwrite_user_id` เป็น owner key ของ profiles/schedules เพื่อไม่ต้องสร้าง Supabase Auth users
3. ใช้ public read policies เฉพาะข้อมูลที่เปิดเผยได้; private records เข้าผ่าน server API ที่ตรวจ Appwrite session
4. เก็บ Supabase secret/service key เฉพาะ Vercel server environment; browser ใช้ได้แค่ public/publishable key สำหรับข้อมูล public
5. เลือกที่เก็บไฟล์หลังผ่านข้อจำกัดขนาดรวม, max upload/file, egress, signed URL และ access-control; Appwrite 1.06 GB เกิน Supabase Free Storage 1 GB

### 3. ย้ายข้อมูลและ backend

1. ทำ importer แบบ idempotent สำหรับ catalog, schedules, profiles, announcements, supporters และ site settings
2. ย้ายไฟล์พร้อมตรวจจำนวน, checksum, content type, public/private permission และ URL ที่ฝังในข้อมูล
3. ย้าย API ทีละ route ไป Vercel โดยตรวจ Appwrite session จาก server SDK/verified session; ใช้ user ID ที่ server ตรวจแล้ว ไม่รับ owner ID จาก client เป็นแหล่งยืนยัน
4. สำหรับทุก private query ใส่เงื่อนไข owner/admin ที่ server บังคับเอง; เขียน authorization tests สำหรับอ่าน/แก้ข้อมูลข้ามบัญชี
5. ย้าย realtime หลังพิสูจน์วิธีผูก identity กับ Supabase; ถ้าทำ JWT integration ที่ปลอดภัยไม่ได้ ให้ใช้ API-based refresh/sync แทนการเปิด private Realtime ให้ client
6. ย้าย admin authorization ไปตรวจ verified Appwrite account + allowlist ฝั่ง Vercel; ไม่ให้ client ได้ service key

### 4. ตรวจบน Preview และ cutover

1. ตั้ง Vercel Preview env แยกสำหรับ Supabase staging และ Appwrite Auth
2. ทดสอบ email/password, email verification, recovery, email OTP, Google login, session renewal/logout โดย Auth ยังมาจาก Appwrite
3. ทดสอบ public search, schedule CRUD ด้วยบัญชี 2 คน, preferences, notifications, admin routes, file permissions และ realtime/sync
4. เทียบ row counts, IDs, checksums, search results และไฟล์ก่อน/หลัง import; จำลอง traffic ใกล้ peak และติดตาม DB size, egress, storage, latency และ Appwrite Auth/email delivery
5. ก่อน cutover ทำ final export/delta, หยุด writes ชั่วคราวเท่าที่จำเป็น, deploy Vercel และเฝ้าดู errors/authorization
6. เก็บ Appwrite data export กับ backup ไว้สำหรับ rollback; ย้อน API/data adapter ได้โดยไม่ย้าย Auth กลับ เพราะ Auth ยังอยู่ Appwrite ตลอด

## OTP และอีเมล

- **Email OTP 6 หลัก, email verification, password reset, magic link:** ใช้ Appwrite ต่อได้; การย้าย DB ไม่ทำให้ flow เหล่านี้ต้องย้ายตาม เพราะยังสร้าง Appwrite sessions เหมือนเดิม
- **Google login:** คง Appwrite OAuth config และ callback ที่ใช้กับโดเมน Vercel; ตรวจ redirect allowlist หลัง deploy
- **Phone/SMS OTP:** Appwrite Free ไม่มี Phone OTP ตามตารางราคา; ถ้าใช้อยู่ต้องซื้อแผนที่รองรับหรือเปลี่ยนเป็น provider/flow อื่น
- **อีเมลบน Free:** Appwrite มี default SMTP แต่เป็นอีเมลทั่วไปและแก้ template/ใช้ custom SMTP ไม่ได้; ควรทดสอบ OTP, verification และ recovery กับ inbox จริงก่อน cutover
- rate-limit การขอ OTP และป้องกันส่งซ้ำ/abuse; อย่าเชื่อ secret/OTP ที่ client สร้างเอง ให้ Appwrite เป็นผู้ยืนยัน

## เกณฑ์ก่อนเริ่ม production

- catalog และ transactional data ผ่าน counts/checksum; backup restore ได้
- Appwrite Auth flows ใช้จริงได้บน Free รวม email OTP/recovery/Google; ทราบข้อจำกัด branding และ SMS
- Supabase DB ไม่เกิน 500 MB, file storage ไม่เกิน 1 GB (ถ้าใช้ Free) และ egress มี headroom จาก peak
- ทุก user route ตรวจ Appwrite session ที่ server และไม่มีการเข้าถึงข้าม owner; service key ไม่อยู่ใน browser
- ที่เก็บไฟล์ผ่านขนาด, signed URL/access rules และโหลดช่วง peak
- realtime ใช้ identity ที่ Supabase เชื่อถือได้ หรือเปลี่ยนเป็น API sync ที่ผ่านการทดสอบแล้ว
- มี rollback plan, monitoring และกำหนดว่าจะยอมรับการพัก Free project หลังไม่มี activity 7 วันหรือจะใช้ paid plan

## เอกสารอ้างอิง

- Appwrite pricing: https://appwrite.io/pricing
- Appwrite Email OTP: https://appwrite.io/docs/products/auth/email-otp
- Appwrite Phone OTP rates: https://appwrite.io/docs/advanced/billing/phone-otp
- Appwrite email templates/SMTP: https://appwrite.io/docs/products/auth/message-templates
- Supabase third-party Auth: https://supabase.com/docs/guides/auth/third-party/overview
- Supabase billing and quotas: https://supabase.com/docs/guides/platform/billing-on-supabase
- Vercel regions: https://vercel.com/docs/regions
