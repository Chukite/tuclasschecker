# TU Class Check

เว็บจัดตารางเรียนสำหรับนักศึกษามหาวิทยาลัยธรรมศาสตร์ ค้นหารายวิชาจาก Appwrite เลือกกลุ่มเรียน และตรวจสอบเวลาเรียนหรือเวลาสอบที่ชนกันอัตโนมัติ รองรับภาษาไทยเป็นหลักและสลับเป็นภาษาอังกฤษได้

[Contributing](CONTRIBUTING.md) · [MIT license](LICENSE) · [Security guidance](docs/security.md)

## Features

Public user statistics remain at `/stats`, with a button opening the independent [Better Stack status page](https://tuclasscheck.betteruptime.com). Status is hosted separately: the application has no status poller, proxy or database probes. All Appwrite-facing monitors are paused to avoid scheduled Appwrite quota usage; incident and maintenance updates are manual. See [status operations](docs/status-operations.md).

- ค้นหารายวิชาตามรหัส ปีการศึกษา และภาคเรียน
- แสดงกลุ่มเรียน เวลาเรียน ห้อง จำนวนที่นั่ง และกำหนดการสอบ
- จัดแผนการเรียน 4 ปี แยกภาค 1, 2 และฤดูร้อน
- ตั้งค่าคณะ/สาขาวิชา/แผนการเรียนจากเมนูบัญชีสำหรับผู้ใช้ที่เข้าสู่ระบบแล้ว
- เปิดรายงานความคืบหน้าการเรียนแยกที่ `/study-report` เพื่อดูหน่วยกิตที่เรียนจบ กำลังเรียน วางแผนไว้ รายวิชาทุกวิชาในแผน และโครงสร้างกลุ่มข้อกำหนดตามเอกสารหลักสูตร (เช่น 2. วิชาเฉพาะ → 2.1 วิชาเอก → 2.1.1 วิชาบังคับร่วม)
- จัดตารางรายสัปดาห์แบบ responsive สำหรับแต่ละภาคเรียน
- ตรวจสอบ class conflict และ exam conflict
- แนะนำกลุ่มเรียนเวลาอื่นเมื่อช่วยลด class conflict
- แจ้งเตือนรายวิชาที่มีหมายเหตุเกี่ยวกับโควตาหรือเงื่อนไขการลงทะเบียน
- นับหน่วยกิตของภาคเรียน ปีการศึกษา และรวมทั้งแผน 4 ปี
- ย้อนกลับ/ทำซ้ำการแก้ตาราง (สูงสุด 20 ขั้น) ครอบคลุมการเพิ่ม ลบ ล้างภาค เปลี่ยนกลุ่ม นำเข้า seed และการสลับชั้นปี/ภาคเรียน
- แชร์แผนการเรียนและรายวิชาที่ได้รับการยกเว้นด้วย seed วางได้ทั้งรหัสหรือลิงก์แชร์ โดยไม่รวมข้อมูลบัญชี
- สลับภาษาไทย/English
- ใช้ฟอนต์ THAMMASAT จากไฟล์ที่จัดเก็บในโปรเจกต์
- บันทึกตารางไว้ใน `localStorage` โดยอัตโนมัติ
- สมัคร/เข้าสู่ระบบด้วยอีเมลหรือ Google ผ่าน Appwrite แบบไม่บังคับ และซิงก์ตารางส่วนตัวข้ามอุปกรณ์
- ตั้งค่าศูนย์การศึกษาประจำบัญชีได้จากเมนูผู้ใช้ เพื่อให้ตัวกรองการค้นหาเลือกศูนย์นั้นให้อัตโนมัติ (ยังเปลี่ยนเป็นศูนย์อื่นได้ตลอด)
- เลือกรูปแบบตารางเรียนได้จากเมนูผู้ใช้ ระหว่างแบบรายชั่วโมง (07:00–23:00 ค่าเริ่มต้น) และแบบคาบเรียน 90 นาทีของ มธ. (08:00–21:30)
- ขออีเมลกู้คืนและตั้งรหัสผ่านใหม่ผ่าน Appwrite Authentication
- เก็บ Appwrite API key ไว้ฝั่ง server เท่านั้น

ข้อมูล guest และข้อมูลของแต่ละบัญชีถูกแยก namespace ใน browser และใน Appwrite; เมื่อออกจากระบบ แอปจะคืนตาราง guest เดิมโดยไม่แสดงตารางของบัญชีที่เพิ่งออก

### Curriculum data coverage

The faculty and major selector is generated from `TU-Faculty-Major-Inventory.csv` and currently includes all 162 inventory rows across 26 faculties. Verified curriculum documents are mapped to exact degree totals and, where the source exposes enough course detail, to requirement groups and course codes. Architecture/Planning and TEP/TEPE programs expose an explicit pathway selector when the official total changes by route.

Programs listed in the inventory without an authoritative current total remain catalog-only in the UI and link to their official source page; the app shows that source coverage is incomplete instead of guessing a 120-credit default. Refresh the selector inventory with:

```bash
node scripts/generate-curriculum-catalog.mjs "../TU Faculty/TU-Faculty-Major-Inventory.csv" src/data/curriculum-catalog.json
```

Refresh source-backed credit groups from local PDFs (requires Python and `pypdf`) with:

```bash
python scripts/generate-curriculum-structure-groups.py "../TU Faculty"
```

The extractor keeps only category totals that reconcile with the curriculum total. Where the source does not provide a complete course-code list, students can assign planned courses to the published groups to track their credit totals.

The Study Report’s **Courses in curriculum** view lists source-backed course names, codes, credits, and requirement categories where the saved curriculum provides them. Shared multi-major documents are filtered to the selected major, and track headings remain visible in the course catalog. Official HTML tables that publish course names without codes are shown without invented codes. The UDDI entry uses the official 2025 undergraduate course-offering snapshot because its full curriculum PDF endpoint is unavailable; the report labels that list as offerings rather than degree requirements. Refresh the course catalog with:

```bash
python scripts/generate-curriculum-courses.py "../TU Faculty"
```

Some saved sources are overview pages or scanned PDFs without readable course lists. Those programs remain in the faculty/major selector and link to their official source; the report leaves the course list empty rather than guessing.

The source manifest and unresolved-source list remain outside this repository so future curriculum updates can be added without changing the planner data model.

## Run locally

Use the pinned pnpm 10.34.7 for local and deployment installs. `corepack pnpm install` uses that version without changing your global pnpm. Regenerate and commit `pnpm-lock.yaml` with the pinned version whenever dependency or patch settings change; deployment installs should keep using the frozen lockfile.

```bash
pnpm install --frozen-lockfile
cp .env.example .env.local
# Configure your own Appwrite project as described below.
pnpm dev
```

เปิด [http://localhost:3000](http://localhost:3000)

## Sharing study plans

- New exports choose the shorter of `TUCC3` and `TUCC2` for planned courses, and use `TUCC4` when exempted courses are included. Existing `TUCC1` through `TUCC3` seeds and links remain supported.
- `TUCC3` packs hexadecimal IDs and numeric sections, shares academic-term data, and compresses only when it saves space. It preserves complete course references and includes a checksum to detect damaged codes.
- `TUCC4` preserves planned and exempted courses in one checksummed seed. Import preview shows exemption additions, duplicates, missing courses, and planned courses that will move to the exempted list. Merge keeps unrelated exemptions; replace uses the exemptions resolved from the seed.
- The share dialog offers **Copy Share Link** and **Copy Seed**.
- Import accepts a raw seed, a wrapped code, or a complete `/import#...` share link. The preview still requires confirmation before changing the saved plan.
- Seed formats preserve course IDs, codes, sections, academic terms, and study-plan positions, including extended study years, with the existing limits of 84 total courses and 24,000 characters.
- Seeds stay in the URL fragment and contain no account data. Import fetches current course details before reviewing conflicts.

### Connect your plan to ChatGPT or Codex

The optional MCP connection lets a student look up courses, check their synced timetable and degree progress, and ask for course options for a specific semester. Students sign in and approve read access; they can disconnect at `/connect/ai`. See the [setup and testing guide](docs/mcp-setup.md) to enable it.

## Appwrite configuration

กำหนดค่าต่อไปนี้ใน `.env.local`:

```env
APPWRITE_ENDPOINT=https://sgp.cloud.appwrite.io/v1
APPWRITE_PROJECT_ID=...
APPWRITE_API_KEY=...
APPWRITE_DATABASE_ID=tu_classes
APPWRITE_TABLE_ID=class_sections
APPWRITE_SITE_SETTINGS_TABLE_ID=site_settings
APPWRITE_COURSE_CACHE_TTL_SECONDS=86400
COURSE_API_CACHE_TTL_SECONDS=604800
PUBLIC_CONTENT_CACHE_TTL_SECONDS=60
NEXT_PUBLIC_APPWRITE_ENDPOINT=https://appwrite.your-domain.example/v1
NEXT_PUBLIC_APPWRITE_PROJECT_ID=...
NEXT_PUBLIC_APPWRITE_DATABASE_ID=tu_classes
NEXT_PUBLIC_APPWRITE_SCHEDULE_TABLE_ID=user_schedules
```

API key ต้องมีสิทธิ์อ่าน TablesDB ตาราง `class_sections` โดยข้อมูลที่เว็บไซต์ใช้คือ `course_code`, `class_name_th`, `class_name_en`, `section`, `credits`, `study_time`, `test_time`, `campus_name`, `instructor`, `capacity`, `enrolled`, `available` และ `class_note`

การตั้งค่าส่วนตัว (`campusId`, `timetableStyle`, `facultyId`, `majorId`, `pathwayId`, `focusId` และ `courseProgress`) เก็บใน Appwrite account preferences (`account.updatePrefs`) ไม่ได้อยู่ในตาราง `user_schedules` จึงไม่ต้องแก้ schema ของฐานข้อมูล รายงานความคืบหน้าอ่านคณะ/สาขา แผน/แขนง และตัวเลือกเน้นหนักหรือ concentration ที่หลักสูตรนั้นมี รวมถึงสถานะรายวิชาที่ผู้ใช้เลือกเอง (`completed`, `in-progress`, `planned`) จากบัญชี แล้วใช้แผน 4 ปีเดิมคำนวณหน่วยกิตให้ทันที ไม่ผูกกับภาคเรียนที่กำลังเปิดในตัววางแผนอีกต่อไป ค่า `currentPlanYear`/`currentPlanTerm` เดิมที่อาจค้างอยู่ในบัญชียังรองรับไว้เพื่อความเข้ากันได้ย้อนหลังเท่านั้น

หมายเหตุสำหรับผู้พัฒนา: `account.updatePrefs` จะ**แทนที่ object ทั้งก้อน** ฟังก์ชันบันทึกทุกตัวจึงประกอบค่าใหม่จาก `user.prefs` เสมอ และผู้เรียกต้องนำ user ที่ได้กลับมาใส่ state ด้วย มิฉะนั้นการบันทึกค่าถัดไปจะลบค่าก่อนหน้าทิ้ง

ระบบ cache ข้อมูลรายวิชาเป็นหลายชั้นเพื่อลด database reads:

- `APPWRITE_COURSE_CACHE_TTL_SECONDS` คือ cache ของ Appwrite โดยตรง (60–86400 วินาที, ค่าเริ่มต้น 86400 หรือ 24 ชั่วโมง ซึ่งเป็นค่าสูงสุดที่ Appwrite รองรับ)
- `COURSE_API_CACHE_TTL_SECONDS` คือ cache ของ Next.js และ CDN ที่ใช้ร่วมกันระหว่างผู้ใช้ (300–31536000 วินาที, ค่าเริ่มต้น 604800 หรือ 7 วัน)
- `PUBLIC_CONTENT_CACHE_TTL_SECONDS` cache ประกาศและรายชื่อผู้สนับสนุนแบบ public ที่ Next.js, browser และ CDN (15–3600 วินาที, ค่าเริ่มต้น 60 วินาที); การแก้ข้อมูลจาก admin จะล้าง Next.js data cache ทันที
- browser เก็บผลค้นหาเดิมไว้สูงสุด 24 ชั่วโมง และ CDN สามารถส่งข้อมูลเก่าชั่วคราวหาก Appwrite ใช้งานไม่ได้

ข้อมูล cache เป็นเฉพาะ catalog รายวิชาสาธารณะเท่านั้น ไม่รวม session, บัญชี หรือแผนการเรียนของผู้ใช้ หากมีการ import ข้อมูลรายวิชาใหม่และต้องการให้แสดงทันที ให้ deploy ใหม่หรือปรับ `COURSE_API_CACHE_TTL_SECONDS` ลงชั่วคราว

### Database usage controls

- คำค้นหาที่เหมือนกันถูก cache ฝั่ง Next.js และ Appwrite เพื่อลดการอ่านซ้ำข้ามผู้ใช้
- autocomplete เริ่มเมื่อพิมพ์อย่างน้อย 4 ตัวอักษร, debounce 520ms และใช้ prefix query เดียวที่อ่านสูงสุด 20 rows
- การค้นหาแบบกว้างอ่านสูงสุด 80 rows; การค้นหารหัสวิชาแบบตรงยังคืนทุกกลุ่มที่จำเป็น (สูงสุด 500)
- Seed import ค้นหาด้วย `course_code + section + year + semester` จึงอ่านเฉพาะ row ที่ต้องใช้
- การซิงก์ตารางรอให้ผู้ใช้หยุดแก้ไข 2.5 วินาที และไม่เขียนซ้ำเมื่อข้อมูลเหมือน cloud snapshot ล่าสุด
- public notices/supporters เลือกเฉพาะ columns ที่ส่งออก, cache ผลสำเร็จร่วมกัน และไม่ cache fallback เมื่อ Appwrite ล้มเหลว
- admin dashboard โหลด update mode, notifications และ supporters ผ่าน request ที่ authorize เพียงครั้งเดียว; การ reorder เขียนเฉพาะ rows ที่ลำดับเปลี่ยนและไม่อ่านซ้ำหลังเขียน
- update mode เก็บใน singleton row ฝั่ง server; เมื่อ admin เปิดใช้งาน หน้า planner และหน้า import จะเปลี่ยนเป็นหน้าแจ้งปรับปรุง และ course API จะหยุดตอบข้อมูลจนกว่าจะปิดโหมด

### Optional account and schedule sync

ใน Appwrite Console:

1. เพิ่ม Web platform สำหรับ hostname ที่ใช้จริงและ `localhost` สำหรับพัฒนา
2. เปิด Auth > Email/Password
3. Run `pnpm setup:security` to review the Appwrite migration. For Vercel development sharing the older production database, run `pnpm setup:security --prepare`; it provisions shared security storage and retains production's schedule permissions. `vercel.json` enables the verified-owner compatibility bridge only on Vercel. For the coordinated Appwrite production cutover, run `pnpm setup:security --apply` in the intended environment; it makes `user_schedules` server-only with no table permissions and **Row security disabled**. Both modes preserve existing schedule contents.
4. เพิ่ม columns ต่อไปนี้:
   - `schedule`: encrypted longtext, required
   - `active_plan_year`: integer, required, min 1, max 20
   - `active_plan_term`: integer, required, min 1, max 3
   - `language`: varchar(2), required
5. Do not grant browser roles any table permissions. `/api/schedule` validates a verified Appwrite account and derives the row ID on the server. See [security migration and key scopes](docs/security.md#private-data-and-shared-limit-migration).

Private cloud schedules are accessed through authenticated server APIs. Disabling row security on the schedule table ignores legacy row grants while its empty table permission list blocks direct browser reads, writes and subscriptions. Public content tables retain their existing row-security model. `NEXT_PUBLIC_*` values are public client configuration; `APPWRITE_API_KEY` remains server-only. Production shared limits require the security migration; background schedule updates use authorized device leases and refresh about every 12 seconds.

ใน production ให้ `APPWRITE_ENDPOINT` ฝั่ง server ชี้ไป regional endpoint ของ Appwrite ตามเดิม แต่ตั้ง `NEXT_PUBLIC_APPWRITE_ENDPOINT` เป็น Appwrite API custom domain ที่อยู่ใต้ site เดียวกัน เช่น `https://appwrite.chukite.me/v1` สำหรับเว็บ `https://tuclasscheck.chukite.me` วิธีนี้ทำให้ Safari/iOS มอง session cookie เป็น first-party แทน third-party cookie ที่อาจถูกบล็อก หากใช้ Cloudflare ให้ CNAME ของ API hostname เป็น **DNS only** ไปยัง regional Appwrite hostname; Cloudflare proxy/WAF ของ hostname เว็บไซต์หลักยังคงเปิดใช้งานได้ตามเดิม

### Google OAuth

ปุ่ม Google ใช้ Google Identity Services เพื่อรับ ID token พร้อม nonce แล้วส่งตรงให้ Appwrite สร้าง session ผ่าน `/account/sessions/id-token` วิธีนี้ไม่ต้องแลก authorization code ผ่าน browser OAuth ของ Appwrite และไม่ต้องเก็บ Google Client Secret ในเว็บไซต์:

1. ไปที่ **Appwrite Console > Auth > Settings (Social providers) > Google** แล้วคัดลอก redirect URI ที่ Appwrite แสดง
2. ใน **Google Cloud Console > APIs & Services > Credentials** สร้าง OAuth client แบบ **Web application** และเพิ่ม redirect URI จาก Appwrite เป็น Authorized redirect URI เมื่อ production ใช้ API custom domain ให้เพิ่ม `https://appwrite.your-domain.example/v1/account/sessions/oauth2/callback/google/YOUR_PROJECT_ID` ด้วย โดยเก็บ regional redirect URI เดิมไว้ระหว่างการย้ายระบบ
3. ใน **Google Auth Platform > Data Access** เพิ่ม scope ที่ Appwrite ใช้ทั้งสามรายการ: `openid`, `https://www.googleapis.com/auth/userinfo.email` และ `https://www.googleapis.com/auth/userinfo.profile`
4. ใน Google provider ของ Appwrite เปิด **Native sign-in** และเพิ่ม Web client ID เดิมใน **Web client IDs**; เก็บ **Browser sign-in** และ redirect URI เดิมไว้สำหรับ callback ที่ยังค้างอยู่ ไม่ต้องเปลี่ยน Client Secret
5. ใน Google Cloud client เดิม เพิ่ม **Authorized JavaScript origins** สำหรับเว็บไซต์ production และการพัฒนา (`http://localhost` และ `http://localhost:3000`) โดยไม่ลบ Authorized redirect URIs เดิม
6. `NEXT_PUBLIC_GOOGLE_CLIENT_ID` เป็นตัวเลือกสำหรับ public Web client ID หากไม่ระบุ `/api/auth/google/config` จะอ่าน ID จาก redirect ของ provider เดิมโดยไม่ส่ง API key และไม่เปิดเผย secret
7. ตรวจสอบว่า production hostname และ `localhost` ถูกเพิ่มเป็น Appwrite Web platforms เพื่อให้ Appwrite ยอมรับคำขอสร้าง session จาก browser

ปุ่ม **ดำเนินการต่อด้วย Google** ใช้ได้ทั้งสมัครและเข้าสู่ระบบ ถ้ามี Appwrite session อยู่ OAuth identity จะถูกเชื่อมกับบัญชีที่กำลังใช้งาน ถ้าไม่มี session Appwrite จะจับคู่ email จาก Google กับบัญชีเดิมก่อนและใช้ user ID เดิม ทำให้ row ตารางและ preferences เดิมซิงก์ต่อทันที; ระบบจะสร้าง user ใหม่เฉพาะเมื่อไม่พบบัญชีที่ email ตรงกัน เว็บไซต์ไม่ทำการ merge ผู้ใช้จากฝั่ง browser เอง

### Password recovery

การกู้คืนรหัสผ่านใช้ Appwrite Account Web SDK โดยตรงและไม่ใช้ token ที่สร้างเอง ก่อนใช้งานให้ตั้งค่าใน Appwrite Console ดังนี้:

1. ลงทะเบียน hostname ของ production เป็น **Web Platform** ใน Appwrite project
2. ลงทะเบียน `localhost` เป็น Web Platform สำหรับ local development
3. ตรวจสอบว่า URL `/reset-password` ใช้ hostname ที่ลงทะเบียนไว้ เช่น `https://your-domain.example/reset-password` เพราะ Appwrite จะปฏิเสธ redirect URL จาก hostname อื่น
4. เปิดใช้งาน Auth > Email/Password ตามขั้นตอนการตั้งค่าบัญชีด้านบน

Appwrite เป็นผู้ส่งอีเมล password recovery และแนบ `userId` กับ recovery secret กลับมายัง reset URL ที่แอปกำหนด สามารถเลือกตั้งค่า custom SMTP ใน Appwrite Console ได้หากต้องการใช้ผู้ให้บริการอีเมลของตนเอง

production environment ต้องมี client configuration เดิมทั้งสองค่านี้:

```env
NEXT_PUBLIC_APPWRITE_ENDPOINT=https://appwrite.your-domain.example/v1
NEXT_PUBLIC_APPWRITE_PROJECT_ID=...
NEXT_PUBLIC_SITE_URL=https://your-production-host.example
```

`NEXT_PUBLIC_SITE_URL` ใช้เป็นฐาน URL สำหรับ Open Graph image และควรเป็น hostname production ที่ลงทะเบียนไว้ `NEXT_PUBLIC_APPWRITE_ENDPOINT` ต้องเป็น API custom domain ที่ผ่านการ verify ใน Appwrite และอยู่ใต้ registrable domain เดียวกับเว็บเพื่อให้ session ทำงานบน Safari/iOS ส่วนค่า Appwrite client ไม่ใช่ API key และจำเป็นสำหรับ Appwrite Account client ใน browser ห้ามนำ `APPWRITE_API_KEY` ไปใส่ในตัวแปร `NEXT_PUBLIC_*`

## Commands

```bash
pnpm dev       # development server
pnpm lint      # ESLint
pnpm build     # production build
pnpm start     # production server
```

Vercel deployments are pinned to Singapore (`sin1`) in `vercel.json` so the
Node.js functions run beside the Singapore Appwrite project instead of the
default US region. Fluid compute is enabled to reuse I/O-bound function
instances concurrently and reduce cold starts/resource duplication. Static
assets and cacheable API responses remain served through Vercel's CDN.

## Announcements, donor acknowledgements, admin, and feedback

The app includes public active-notification and published-supporter APIs, a verified-Appwrite-user admin desk, email verification, and a server-only Discord feedback relay. Configuration, exact Appwrite schemas/permissions, secrets, rate-limit limitations, and deployment checks are documented in [`docs/admin-content-setup.md`](docs/admin-content-setup.md).

The application-wide threat model, sensitive callback handling, security headers, production controls, and release checklist are documented in [`docs/security.md`](docs/security.md).

The protected admin page is intentionally absent from public navigation. Use `/admin/login` to establish the short-lived server-validated admin session; unauthorized requests to `/admin` receive the normal 404 page.

## Author

[Chukite](https://github.com/Chukite) created and maintains TU Class Check with development assistance from Codex.

## License

The [MIT license](LICENSE) covers original project code. Third-party code retains its own license, including the [ASCII component](src/components/ascii/LICENSE). The code license excludes course and curriculum data, fonts, logos, and images. Check redistribution rights for those materials before publishing a copy.
