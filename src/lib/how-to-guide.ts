import type { Language } from "./types";

export type GuideScene = "search" | "plan" | "conflicts" | "exemptions" | "report" | "curriculum" | "sharing" | "exports" | "account" | "settings";

type GuideStep = { title: string; description: string };
export type GuideSection = {
  id: GuideScene;
  title: string;
  summary: string;
  steps: GuideStep[];
  tip: string;
};

export const guideSections: Record<Language, GuideSection[]> = {
  en: [
    {
      id: "search", title: "Find the right course", summary: "Start with the teaching year and term, then compare the sections that work for you.",
      steps: [
        { title: "Choose the academic year and semester", description: "Academic year selects the university’s course offerings, such as 2569. Semester selects Term 1, Term 2, or Summer. This is different from your study year (Year 1, 2, 3, or 4). Changing the semester also changes the open plan term and clears the previous search." },
        { title: "Search by code, name, or section", description: "Enter at least two characters. Try EL105, a Thai or English course name, or a section code such as 910003, then press Search. Pick an autocomplete suggestion or a suggested course to search faster. A section-code search looks for that section specifically." },
        { title: "Narrow down the results", description: "Choose a campus and education level, select one or more class days, and set a time window from 07:00 to 23:00 using the time controls or sliders. These filters affect search results. Use Reset filters if a course seems to be missing." },
        { title: "Read the section before adding it", description: "Compare section codes, meeting times, campus, and credits. Open More information for the instructor, description, program, room, quota, and notes when provided. Use Show more to reveal additional results. Check quota and program restrictions before registration." },
      ],
      tip: "If the selected year has no results, the planner may show an earlier academic year with a notice. Treat that as a reference for planning; it does not confirm that the course is offered in your target year.",
    },
    {
      id: "plan", title: "Build your plan, term by term", summary: "Choose where a course belongs before you add it. Your other years and terms stay together in one plan.",
      steps: [
        { title: "Open your study year and term", description: "In My schedule, select a Study year tab and Term 1, Term 2, or Summer. The highlighted tabs show the destination for the next course. The planner shows Year 1–4 and also displays later years already present in an imported or saved plan." },
        { title: "Add a section to the open term", description: "Find a course and select Add to schedule. Its offering semester must match the open plan term. Its academic year remains attached to that course, while the study-year tab chooses its position in your personal plan." },
        { title: "Read the three credit totals", description: "This term counts courses in the open year and term. This year counts the terms in the open study year. All years counts the complete plan and exemptions. The planner currently limits each term to 22 credits; confirm your own registration rules separately." },
        { title: "Edit without starting over", description: "Use × on a selected course to remove it after confirmation. Clear this term removes only the open term after confirmation. Undo and Redo restore recent planner edits, including course changes and exemptions, and return you to the affected year and term. This edit history is for the current session." },
      ],
      tip: "Changing the open year or term does not delete its courses. If the timetable looks empty, first check which tabs are highlighted.",
    },
    {
      id: "conflicts", title: "Read the timetable and fix clashes", summary: "Review both classes and exams. A weekly timetable alone cannot show every possible clash.",
      steps: [
        { title: "Open a timetable block", description: "Each colored block represents a class meeting. Select it to see the full course information, section, room, and time. A course can appear more than once a week. On a narrow screen, scroll the timetable sideways to see later hours." },
        { title: "Check the schedule status and conflict list", description: "The planner checks class meetings and announced exam times for the open term. Conflicting blocks and the list below the timetable identify the affected course pair and time. Schedule looks good means no clash was found in the available data." },
        { title: "Compare another section", description: "In Selected courses, use Change section when other sections are available. Compare their meeting times and choose the one that fits. When a recommended alternative appears, Switch to section applies it. Review the exams again after switching; fewer class clashes does not guarantee an exam will fit." },
        { title: "Review the midterm and final lists", description: "Scroll to Exam plan. Check the separate Midterm and Final groups, including dates, times, and rooms. N/A or Exam date not announced means information is unavailable, so that detail cannot yet be used to rule out a conflict." },
      ],
      tip: "Read quota and program restrictions as well as time warnings. Adding a course here does not reserve a seat or register you with the university.",
    },
    {
      id: "exemptions", title: "Record exempted courses", summary: "Keep approved exemptions in your credit totals without putting them into a weekly timetable.",
      steps: [
        { title: "Find the course you are exempted from", description: "Search for its course code in the planner and check the course identity and credits. Choose Exempt course on the search result. Use this for an exemption that applies to you; the website does not grant an exemption." },
        { title: "Check the Exempted courses list", description: "The course appears in the separate Exempted courses area. It contributes to All years, rather than a specific term’s timetable. Marking a course as exempted removes that course code from your planned terms." },
        { title: "Correct an exemption when needed", description: "Use × in the exemption list to remove it after confirmation. If you choose Add to schedule for an already exempted course, the planner asks whether to add it back to the plan. Review the open year and term before confirming." },
        { title: "Check its curriculum group", description: "In the signed-in study report, exempted courses also appear for review. Check that they are assigned to an appropriate curriculum group. The planner’s overall credit total and the report’s curriculum credit total serve different purposes." },
      ],
      tip: "Seed sharing includes exemptions as well as planned courses. Before importing a friend’s plan, check that their exemptions also apply to you.",
    },
    {
      id: "report", title: "Set up your study report", summary: "Tell the report what you actually completed so it can distinguish progress from future plans.",
      steps: [
        { title: "Sign in and open Study progress", description: "Use Log in in the planner header, then select Study progress above My schedule. You can also open /study-report. The report uses your account’s plan and exemptions, so it requires an account. Choose Print advisor report to print or save a PDF using your browser." },
        { title: "Check your faculty and curriculum", description: "Select your faculty or college and your major or program. Where requested, also choose a pathway and focus option. Save the academic profile. Account settings can set the faculty and program; the report provides the additional pathway and focus choices. Match the curriculum version to your actual program." },
        { title: "Open Update courses and choose real statuses", description: "Expand a study year and term. Set each course to Completed, In progress, or In your plan. These are your selections; an earlier year in the plan does not automatically prove a course is completed. Changes save automatically. Exemptions retain their exemption status." },
        { title: "Update a whole term when appropriate", description: "Open the bulk term-status controls, choose a status for that term, and confirm the update. Only use this when all courses in that term share the status. Otherwise update the individual courses. Search and status filters help you find the courses to review." },
      ],
      tip: "Completed credits are earned progress. In-progress and planned credits help show what your plan covers, but they are not completed credits.",
    },
    {
      id: "curriculum", title: "Check requirements and find what is missing", summary: "Use the curriculum overview, course assignments, and plan gaps together.",
      steps: [
        { title: "Read Curriculum overview one group at a time", description: "Open a curriculum group to see its courses. Compare the required target with Completed, In progress, Planned, and Still to plan. Parent rows already include their subgroups, so do not add the parent and child totals together. Some requirements count courses rather than credits." },
        { title: "Resolve unassigned courses", description: "An unassigned course does not count toward curriculum progress yet. Choose Assign remaining courses or filter for unassigned courses in Update courses. Check your curriculum source, then use Add to curriculum group or Change course group to select an eligible group. Reset to curriculum match restores the source-based assignment." },
        { title: "Open What to take next", description: "Review missing required courses and remaining choices or elective credits. Open a course link to find its offerings in the planner, then select a suitable section. A choice pool is a set of options: follow its stated course or credit target rather than adding every listed course. Mutually exclusive pathways must follow one route." },
        { title: "Use the curriculum source for unresolved details", description: "Browse the course directory under What to take next and open the linked official curriculum source for exact requirements. A dash or an unverified target means the source does not establish that requirement. Some programs have only partial structure or course lists, so use those reports as a starting point for discussion with an advisor." },
      ],
      tip: "Still to plan subtracts assigned completed, in-progress, and planned courses. A fully covered plan means you have planned the requirements; graduation still depends on completing them and meeting the university’s other rules.",
    },
    {
      id: "sharing", title: "Share a plan and review an import", summary: "A Seed moves course choices between people, devices, or your guest and account plans.",
      steps: [
        { title: "Choose Share Seed", description: "In the planner, select Share Seed and copy either the Seed code or Copy Share Link. It includes the complete plan across years and terms plus exemptions, up to 84 courses in total. It contains course and section references and plan positions, without account credentials. Academic-profile settings and report status selections are not included." },
        { title: "Open a share link or paste a Seed", description: "Open the sender’s link, or select Import Seed in the planner, paste the complete Seed code or share link, and choose Review before importing. The preview resolves the references against current course data. Opening a link alone does not change your saved plan." },
        { title: "Read the preview", description: "Review additions, section replacements, skipped duplicates, courses that could not be found, exemptions, and updated course details. Check clashes within the shared plan and new clashes against your own courses. A missing course or a changed time needs a decision before you continue." },
        { title: "Choose Merge or Replace, then confirm", description: "Merge keeps your other courses and adds or updates matching entries using the shared plan, including exemption changes. Replace substitutes your entire plan and exemption list with the resolved import and asks for an extra confirmation. Back up your existing plan with a Seed before replacing it." },
        { title: "Check the saved result", description: "After confirmation, open My plan and check the imported years and terms. The result page tells you whether the import is saved locally and whether account sync succeeded. If copying is blocked, the share dialog offers text you can select and copy manually." },
      ],
      tip: "Anyone with a share link can read the shared course choices. Share it with the intended recipients, and use a new Seed when you want to send an updated plan.",
    },
    {
      id: "exports", title: "Save an image, PDF, or calendar", summary: "Export the open term as a timetable, or take its weekly class meetings into your calendar.",
      steps: [
        { title: "Open the term you want to export", description: "Choose the study year and term in My schedule. The timetable export actions use the courses in that open term and are unavailable when it has no courses. A Seed is the option for moving the full plan across all terms." },
        { title: "Save a timetable image or PDF", description: "Select Export Image to download an image, or Export PDF to download a PDF of the timetable. Check the downloaded file before sharing it. Use the separate Print advisor report control on the study-report page for the curriculum report." },
        { title: "Provide the teaching period for a calendar", description: "Select Export Calendar, enter Teaching starts and Teaching ends, and choose Download .ics file. The end date must be on or after the start date. The planner uses your dates to create recurring weekly class events in Asia/Bangkok (UTC+7). It does not guess the term dates." },
        { title: "Import the .ics file into your calendar app", description: "Use your calendar app’s import-file option, then check the event dates, times, and timezone. These are weekly class meetings, not a live subscription or a separate exam export. Review holidays, cancelled classes, and exam dates yourself. Later planner changes do not update an already imported file." },
      ],
      tip: "If no valid meeting times are available, the planner cannot create calendar events for them. Check course details and announced information before exporting.",
    },
    {
      id: "account", title: "Save locally or sync with an account", summary: "Understand which plan is open and what the save status means before switching devices.",
      steps: [
        { title: "Use the planner as a guest", description: "An account is optional for searching, planning, sharing, and timetable exports. Your guest plan is saved automatically in this browser when browser storage is available. Another browser or device has its own local storage. Clearing site data or ending a private session can remove local plans, so keep a Seed backup." },
        { title: "Sign in with Google or email", description: "Open Log in. Use Continue with Google, or create an email account and follow the email verification instructions. Check spam if the verification message is missing. For an existing email account, use its password. Forgot password sends a recovery link to the account email." },
        { title: "Move a guest plan into your account deliberately", description: "Guest and account plans are separate. Copy a Seed while the guest plan is open, sign in, then import that Seed and review how to merge it into the account plan. Signing out returns to the guest plan on that browser; it does not copy account courses into it." },
        { title: "Read the save status", description: "Saved automatically on this device means a local plan. Syncing schedule means an account save is underway. Synced to your account means the save succeeded. Sync failed · still saved on this device means you can keep your local plan and retry when connected. Check this status before changing devices." },
        { title: "Manage Google and realtime sync in Settings", description: "For a signed-in account, Settings includes connected Google-account controls and the optional Realtime Schedule Sync setting. Realtime availability and active-device limits are shown there. To disconnect Google, follow the prompts; a Google-only account needs a password first so you keep a way to sign in." },
      ],
      tip: "A Seed is a portable copy of course choices. Account sync also keeps your private account plan available on your other signed-in devices.",
    },
    {
      id: "settings", title: "Personalize the app and get help", summary: "Keep your preferred campus, timetable layout, language, and appearance close at hand.",
      steps: [
        { title: "Set your preferred campus and timetable", description: "Open your account menu and Settings. My campus sets the starting campus for course searches; you can still change the search filter. Timetable layout switches between hourly columns and Thammasat’s 90-minute periods. The period layout displays 08:00–21:30; use the hourly layout to review meetings outside that range." },
        { title: "Switch language or appearance", description: "Use EN / ไทย in the header to switch Thai and English. Use the theme button for light or dark mode. This guide has the same language and theme controls. If your device requests reduced motion, the guide keeps the same information while reducing animated transitions." },
        { title: "Read announcements and revisit the guide", description: "The notification button in the planner header opens announcements when available. How to use reopens the quick guide at any time. Don’t show this again hides its automatic appearance; the help button and full guide still work." },
        { title: "Report a problem with useful details", description: "Choose Report Bug / Feedback in the planner footer. Explain the steps, expected result, actual result, course code, academic year, term, and section when relevant. Choose the appropriate feedback category and add a reply contact only if you want one. You can also find What’s new, User stats, Terms of Service, Privacy Policy, and support links around the site." },
      ],
      tip: "Before registering, check course offerings, seats, restrictions, rooms, exam dates, and degree requirements in REG TU and your official curriculum documents.",
    },
  ],
  th: [
    {
      id: "search", title: "ค้นหารายวิชา", summary: "เริ่มจากปีที่เปิดสอนและภาคเรียน แล้วเปรียบเทียบกลุ่มเรียนที่เหมาะกับคุณ",
      steps: [
        { title: "เลือกปีการศึกษาและภาคเรียน", description: "ปีการศึกษา เช่น 2569 คือปีของข้อมูลวิชาที่มหาวิทยาลัยเปิดสอน ส่วนภาคเรียนเลือกได้ทั้งภาค 1 ภาค 2 และฤดูร้อน ซึ่งต่างจากชั้นปีของคุณ เช่น ปี 1 หรือปี 2 เมื่อเปลี่ยนภาคเรียน ระบบจะเปลี่ยนภาคในแผนที่เปิดอยู่และล้างผลค้นหาเดิมด้วย" },
        { title: "ค้นหาด้วยรหัส ชื่อวิชา หรือรหัสกลุ่ม", description: "พิมพ์อย่างน้อย 2 ตัวอักษร เช่น EL105 ชื่อวิชาภาษาไทยหรืออังกฤษ หรือรหัสกลุ่มอย่าง 910003 แล้วกดค้นหา เลือกรายการแนะนำขณะพิมพ์หรือปุ่มวิชาแนะนำเพื่อค้นหาได้เร็วขึ้น หากใช้รหัสกลุ่ม ระบบจะค้นหากลุ่มนั้นโดยตรง" },
        { title: "ใช้ตัวกรองให้ตรงกับเวลาของคุณ", description: "เลือกศูนย์การศึกษาและระดับการศึกษา เลือกวันเรียนได้หลายวัน และกำหนดช่วงเวลา 07:00–23:00 ด้วยช่องเวลาหรือแถบเลื่อน ตัวกรองมีผลกับรายการค้นหา ถ้าหาวิชาไม่เจอ ให้ลองกดล้างตัวกรองก่อน" },
        { title: "อ่านรายละเอียดก่อนเลือกกลุ่ม", description: "เปรียบเทียบรหัสกลุ่ม เวลาเรียน ศูนย์การศึกษา และหน่วยกิต เปิดข้อมูลเพิ่มเติมเพื่อดูผู้สอน คำอธิบายวิชา โครงการ ห้องเรียน โควตา และหมายเหตุที่มีให้ กดแสดงเพิ่มเติมเพื่อดูผลลัพธ์ที่เหลือ ตรวจสอบเงื่อนไขโควตาและโครงการก่อนลงทะเบียนจริง" },
      ],
      tip: "ถ้าปีที่เลือกยังไม่มีข้อมูล ระบบอาจแสดงข้อมูลจากปีก่อนพร้อมข้อความแจ้ง ใช้ประกอบการวางแผนได้ แต่ไม่ได้ยืนยันว่าวิชานั้นเปิดสอนในปีเป้าหมาย",
    },
    {
      id: "plan", title: "จัดแผนทีละปี ทีละภาค", summary: "เลือกปลายทางก่อนเพิ่มวิชา แล้วเก็บทุกปีและทุกภาคไว้ในแผนเดียวกัน",
      steps: [
        { title: "เปิดชั้นปีและภาคที่ต้องการ", description: "ในตารางของฉัน เลือกแท็บชั้นปี แล้วเลือกภาค 1 ภาค 2 หรือฤดูร้อน แท็บที่เน้นสีคือปลายทางของวิชาที่จะเพิ่ม ระบบแสดงชั้นปี 1–4 และแสดงปีที่สูงกว่านั้นเมื่อมีอยู่ในแผนที่นำเข้าหรือบันทึกไว้แล้ว" },
        { title: "เพิ่มกลุ่มเรียนลงภาคที่เปิดอยู่", description: "ค้นหาวิชาแล้วกดเพิ่มลงตาราง ภาคที่เปิดสอนของวิชาต้องตรงกับภาคในแผนที่เปิดอยู่ ปีการศึกษาจะติดมากับข้อมูลวิชา ส่วนแท็บชั้นปีเป็นตำแหน่งในแผนส่วนตัวของคุณ" },
        { title: "อ่านยอดหน่วยกิตทั้งสามแบบ", description: "ภาคนี้นับวิชาในปีและภาคที่เปิดอยู่ ปีนี้รวมทุกภาคในชั้นปีนั้น ส่วนรวมทุกปีนับทั้งแผนและวิชาที่ยกเว้น ขณะนี้ตัวจัดตารางจำกัด 22 หน่วยกิตต่อภาค ควรตรวจเกณฑ์ลงทะเบียนที่ใช้กับคุณจากมหาวิทยาลัยด้วย" },
        { title: "แก้ไขแผนโดยไม่ต้องเริ่มใหม่", description: "กด × ที่รายวิชาแล้วตรวจคำยืนยันเพื่อนำออก ปุ่มล้างรายวิชาภาคนี้ลบเฉพาะภาคที่เปิดอยู่หลังยืนยัน ใช้ย้อนกลับและทำซ้ำเพื่อคืนการแก้ไขล่าสุด รวมถึงการเปลี่ยนกลุ่มและการยกเว้นวิชา โดยระบบจะกลับไปปีและภาคที่ได้รับผลด้วย ประวัตินี้ใช้ในรอบการใช้งานปัจจุบัน" },
      ],
      tip: "การเปลี่ยนแท็บชั้นปีหรือภาคไม่ได้ลบรายวิชา ถ้าตารางดูว่าง ให้ตรวจแท็บที่เลือกก่อน",
    },
    {
      id: "conflicts", title: "อ่านตารางและแก้เวลาชน", summary: "ตรวจทั้งเวลาเรียนและเวลาสอบ เพราะดูแค่ตารางรายสัปดาห์อาจยังไม่ครบ",
      steps: [
        { title: "แตะบล็อกวิชาในตาราง", description: "บล็อกสีแต่ละอันคือเวลาเรียนหนึ่งช่วง กดเพื่อดูรายละเอียดครบ ทั้งวิชา กลุ่ม ห้อง และเวลา วิชาเดียวอาจมีหลายช่วงต่อสัปดาห์ บนหน้าจอเล็ก เลื่อนตารางในแนวนอนเพื่อดูช่วงเวลาที่เหลือได้" },
        { title: "อ่านสถานะตารางและรายการเวลาชน", description: "ระบบตรวจเวลาเรียนและเวลาสอบที่ประกาศแล้วในภาคที่เปิดอยู่ บล็อกและรายการแจ้งเตือนจะระบุคู่วิชาและเวลาที่ชนกัน คำว่าตารางลงตัวหมายถึงยังไม่พบการชนจากข้อมูลที่มีในขณะนั้น" },
        { title: "เปรียบเทียบและเปลี่ยนกลุ่มเรียน", description: "ในรายวิชาที่เลือก กดเปลี่ยนกลุ่มเมื่อมีตัวเลือกอื่น เปรียบเทียบเวลาแล้วเลือกกลุ่มที่เหมาะ หากมีข้อเสนอแนะ กดเปลี่ยนเป็นกลุ่มเพื่อใช้ตัวเลือกนั้นได้ จากนั้นตรวจเวลาสอบซ้ำ เพราะการลดเวลาเรียนชนไม่ได้รับประกันว่าสอบจะไม่ชน" },
        { title: "ตรวจรายการกลางภาคและปลายภาค", description: "เลื่อนลงไปกำหนดการสอบ ตรวจสองกลุ่มแยกกัน ทั้งวันที่ เวลา และห้อง หากแสดง N/A หรือยังไม่ระบุวันสอบ แปลว่ายังไม่มีข้อมูล จึงยังใช้ยืนยันว่าไม่ชนไม่ได้" },
      ],
      tip: "อ่านข้อจำกัดโครงการและโควตาควบคู่กับเวลา การเพิ่มวิชาในเว็บไซต์ไม่ได้จองที่นั่งหรือลงทะเบียนให้คุณ",
    },
    {
      id: "exemptions", title: "บันทึกวิชาที่ได้รับการยกเว้น", summary: "นับหน่วยกิตจากการยกเว้นที่ใช้กับคุณ โดยไม่ใส่เวลาเรียนลงในตาราง",
      steps: [
        { title: "ค้นหาวิชาที่คุณได้รับการยกเว้น", description: "ค้นหารหัสวิชา ตรวจชื่อและหน่วยกิต แล้วกดยกเว้นวิชาที่ผลค้นหา ใช้กับสิทธิยกเว้นที่คุณได้รับจริง เว็บไซต์ไม่ได้เป็นผู้อนุมัติการยกเว้นให้" },
        { title: "ตรวจรายการวิชาที่ได้รับการยกเว้น", description: "วิชาจะไปอยู่ในรายการแยก และนับในยอดรวมทุกปี ไม่ผูกกับตารางของภาคใด การยกเว้นวิชาจะนำรหัสวิชานั้นออกจากทุกภาคในแผนการเรียน" },
        { title: "แก้ไขเมื่อบันทึกผิด", description: "กด × ในรายการยกเว้นแล้วตรวจคำยืนยันเพื่อนำออก หากกดเพิ่มลงตารางกับวิชาที่ยกเว้นอยู่ ระบบจะถามให้นำกลับเข้าแผน ตรวจชั้นปีและภาคที่เปิดอยู่ก่อนยืนยัน" },
        { title: "ตรวจหมวดในรายงานการเรียน", description: "ผู้ที่เข้าสู่ระบบสามารถดูวิชายกเว้นในรายงานด้วย ตรวจให้วิชาอยู่ในหมวดหลักสูตรที่ถูกต้อง ยอดหน่วยกิตรวมของตัวจัดตารางและยอดตามหลักสูตรในรายงานมีวัตถุประสงค์ต่างกัน" },
      ],
      tip: "Seed รวมวิชาที่ยกเว้นด้วย ก่อนนำเข้าแผนของเพื่อน ให้ตรวจว่าสิทธิยกเว้นของเพื่อนตรงกับของคุณหรือไม่",
    },
    {
      id: "report", title: "ตั้งค่ารายงานการเรียนของคุณ", summary: "บอกสถานะจริงของแต่ละวิชา เพื่อแยกสิ่งที่เรียนจบแล้วออกจากสิ่งที่วางแผนไว้",
      steps: [
        { title: "เข้าสู่ระบบแล้วเปิดความคืบหน้าการเรียน", description: "กดเข้าสู่ระบบที่แถบด้านบน แล้วกดความคืบหน้าการเรียนเหนือหัวข้อตารางของฉัน หรือเปิด /study-report รายงานใช้แผนและวิชายกเว้นของบัญชี จึงต้องเข้าสู่ระบบก่อน ใช้พิมพ์รายงานสำหรับอาจารย์ที่ปรึกษาเพื่อพิมพ์หรือบันทึก PDF ผ่านเบราว์เซอร์" },
        { title: "ตรวจคณะและหลักสูตรให้ตรง", description: "เลือกคณะหรือวิทยาลัย สาขาหรือหลักสูตร และเลือกแผนการเรียนหรือเน้นหนักหากระบบร้องขอ แล้วบันทึกโปรไฟล์การศึกษา เมนูการตั้งค่าบัญชีใช้ตั้งคณะและสาขาได้ ส่วนตัวเลือกแผนและเน้นหนักเพิ่มเติมอยู่ในรายงาน ตรวจฉบับหลักสูตรให้ตรงกับของคุณ" },
        { title: "เปิดอัปเดตรายวิชาแล้วเลือกสถานะจริง", description: "เปิดชั้นปีและภาค เลือกเรียนจบแล้ว กำลังเรียน หรืออยู่ในแผนให้แต่ละวิชา คุณเป็นผู้เลือกสถานะเอง การอยู่ในชั้นปีก่อนหน้าไม่ได้แปลว่าเรียนจบโดยอัตโนมัติ ระบบบันทึกเมื่อเปลี่ยนสถานะ ส่วนวิชายกเว้นคงสถานะยกเว้นไว้" },
        { title: "เปลี่ยนสถานะทั้งภาคเมื่อเหมาะสม", description: "เปิดส่วนเปลี่ยนสถานะทั้งภาคเรียน เลือกสถานะแล้วกดยืนยัน ใช้เมื่อทุกวิชาในภาคนั้นมีสถานะเดียวกัน หากต่างกันให้แก้เป็นรายวิชา ใช้ช่องค้นหาและตัวกรองสถานะช่วยหาวิชาที่ต้องตรวจได้" },
      ],
      tip: "เรียนจบแล้วคือหน่วยกิตที่สำเร็จ ส่วนกำลังเรียนและวางแผนไว้ช่วยบอกว่าแผนครอบคลุมแค่ไหน แต่ยังไม่นับเป็นหน่วยกิตที่เรียนจบ",
    },
    {
      id: "curriculum", title: "เช็กหลักสูตรและหาวิชาที่ยังขาด", summary: "ใช้ภาพรวมหลักสูตร การจัดหมวดวิชา และรายการที่ยังต้องเพิ่มร่วมกัน",
      steps: [
        { title: "อ่านภาพรวมหลักสูตรทีละหมวด", description: "เปิดชื่อหมวดเพื่อดูวิชาที่นับอยู่ เปรียบเทียบเป้าหมายกับเรียนจบ กำลังเรียน อยู่ในแผน และต้องเติมในแผน แถวหมวดหลักรวมหมวดย่อยไว้แล้ว อย่าบวกซ้ำ บางข้อกำหนดนับเป็นจำนวนวิชาแทนหน่วยกิต" },
        { title: "จัดหมวดวิชาที่ยังไม่นับหน่วยกิต", description: "วิชาที่ยังไม่จัดหมวดจะยังไม่เพิ่มยอดความคืบหน้าตามหลักสูตร กดจัดหมวดวิชาที่เหลือหรือกรองเฉพาะวิชาที่ยังไม่จัดหมวดในอัปเดตรายวิชา อ่านแหล่งข้อมูลหลักสูตรก่อน แล้วกดเพิ่มเข้าหมวดหลักสูตรหรือเปลี่ยนหมวดวิชาเพื่อเลือกหมวดที่เข้าเกณฑ์ ปุ่มกลับไปใช้หมวดจากหลักสูตรคืนค่าการจับคู่จากเอกสาร" },
        { title: "เปิดวิชาที่ยังต้องเพิ่ม", description: "ตรวจวิชาบังคับที่ขาด รวมถึงหน่วยกิตหรือจำนวนวิชาในกลุ่มตัวเลือกและวิชาเลือก กดลิงก์วิชาเพื่อค้นหากลุ่มที่เปิดสอนในตัวจัดตาราง กลุ่มตัวเลือกไม่ได้หมายถึงต้องเรียนทุกวิชา ให้ทำตามเป้าหมายจำนวนวิชาหรือหน่วยกิต และเลือกเพียงหนึ่งเส้นทางเมื่อหลักสูตรระบุว่าทดแทนกัน" },
        { title: "เปิดเอกสารเมื่อข้อมูลยังไม่ครบ", description: "ค้นรายวิชาในเอกสารหลักสูตรได้ใต้หัวข้อวิชาที่ยังต้องเพิ่ม และเปิดแหล่งข้อมูลทางการเพื่อตรวจข้อกำหนด เครื่องหมาย — หรือเกณฑ์ที่ยังไม่ยืนยันหมายถึงแหล่งข้อมูลยังสรุปข้อนั้นไม่ได้ บางหลักสูตรมีเพียงโครงสร้างหรือรายวิชาบางส่วน ควรใช้ประกอบการคุยกับอาจารย์ที่ปรึกษา" },
      ],
      tip: "ต้องเติมในแผนหักวิชาที่จัดหมวดแล้วทั้งเรียนจบ กำลังเรียน และวางแผนไว้ การวางแผนครบไม่ได้แปลว่าเรียนจบ ต้องสำเร็จรายวิชาและผ่านเงื่อนไขอื่นของมหาวิทยาลัยด้วย",
    },
    {
      id: "sharing", title: "แชร์แผนและตรวจสอบก่อนนำเข้า", summary: "ใช้ Seed ย้ายรายวิชาระหว่างเพื่อน อุปกรณ์ หรือแผนผู้ใช้ทั่วไปกับบัญชีของคุณ",
      steps: [
        { title: "กดส่งต่อ Seed", description: "เลือกส่งต่อ Seed แล้วคัดลอกรหัสหรือคัดลอกลิงก์แชร์ ระบบรวมแผนทุกปีทุกภาคและวิชายกเว้น รวมได้สูงสุด 84 วิชา ข้อมูลมีรหัสอ้างอิงวิชา กลุ่ม และตำแหน่งในแผน โดยไม่มีข้อมูลเข้าสู่ระบบ การตั้งค่าโปรไฟล์การศึกษาและสถานะที่เลือกในรายงานไม่ได้รวมอยู่ด้วย" },
        { title: "เปิดลิงก์หรือวางรหัส Seed", description: "เปิดลิงก์ที่ได้รับ หรือกดนำเข้า Seed ในตัวจัดตาราง วางรหัสหรือลิงก์แบบครบถ้วน แล้วกดตรวจสอบก่อนนำเข้า ระบบค้นข้อมูลวิชาปัจจุบันมาเทียบ การเปิดลิงก์อย่างเดียวยังไม่แก้แผนที่บันทึกไว้" },
        { title: "อ่านตัวอย่างแผนก่อนยืนยัน", description: "ตรวจวิชาที่จะเพิ่ม เปลี่ยนกลุ่ม ข้ามเพราะซ้ำ วิชาที่ไม่พบ วิชายกเว้น และรายละเอียดที่เปลี่ยน ตรวจทั้งเวลาชนในแผนที่แชร์และเวลาชนใหม่เมื่อรวมกับแผนคุณ หากวิชาหายหรือเวลาเปลี่ยน ให้พิจารณาก่อนดำเนินการ" },
        { title: "เลือกการรวมแผนหรือแทนที่แล้วจึงยืนยัน", description: "รวมกับแผนของฉันเก็บวิชาอื่นไว้ และเพิ่มหรืออัปเดตรายการที่ตรงกัน รวมถึงสถานะยกเว้นจาก Seed ส่วนแทนที่ทั้งแผนของฉันเปลี่ยนแผนและรายการยกเว้นทั้งหมดเป็นข้อมูลนำเข้าที่ค้นพบ โดยถามยืนยันเพิ่มอีกครั้ง ควรสำรองแผนเดิมเป็น Seed ก่อนแทนที่" },
        { title: "ตรวจผลการบันทึก", description: "หลังยืนยัน เปิดแผนของฉันแล้วตรวจแต่ละปีและภาค หน้าผลลัพธ์บอกว่าบันทึกในเครื่องและซิงก์บัญชีสำเร็จหรือไม่ หากคัดลอกอัตโนมัติไม่ได้ หน้าส่งต่อมีข้อความให้เลือกและคัดลอกเอง" },
      ],
      tip: "ผู้ที่มีลิงก์แชร์อ่านรายวิชาในแผนได้ ส่งให้ผู้ที่ตั้งใจแชร์ด้วย และสร้าง Seed ใหม่เมื่อต้องการส่งแผนฉบับที่แก้ไขแล้ว",
    },
    {
      id: "exports", title: "บันทึกรูป PDF และปฏิทิน", summary: "เก็บตารางของภาคที่เปิดอยู่ หรือย้ายเวลาเรียนรายสัปดาห์เข้าแอปปฏิทิน",
      steps: [
        { title: "เปิดภาคที่ต้องการส่งออก", description: "เลือกชั้นปีและภาคในตารางของฉัน ปุ่มส่งออกตารางใช้รายวิชาในภาคที่เปิดอยู่ และใช้ไม่ได้เมื่อภาคนั้นไม่มีวิชา ถ้าต้องการย้ายแผนทุกภาค ให้ใช้ Seed" },
        { title: "บันทึกตารางเป็นรูปหรือ PDF", description: "กดบันทึกรูปภาพเพื่อดาวน์โหลดภาพ หรือบันทึก PDF เพื่อดาวน์โหลดตารางแบบ PDF เปิดตรวจไฟล์ก่อนส่งต่อ หากต้องการรายงานหลักสูตร ให้ใช้พิมพ์รายงานสำหรับอาจารย์ที่ปรึกษาในหน้ารายงานการเรียนแทน" },
        { title: "ระบุช่วงเปิดสอนสำหรับปฏิทิน", description: "กดส่งออกปฏิทิน เลือกวันเริ่มสอนและวันสิ้นสุดการสอน แล้วดาวน์โหลดไฟล์ .ics วันสิ้นสุดต้องไม่ก่อนวันเริ่ม ระบบสร้างกิจกรรมเรียนซ้ำรายสัปดาห์ตามวันที่คุณระบุ ในเขตเวลา Asia/Bangkok (UTC+7) โดยไม่เดาวันเปิดและปิดภาคให้" },
        { title: "นำไฟล์ .ics เข้าแอปปฏิทิน", description: "ใช้เมนูนำเข้าไฟล์ของแอปปฏิทิน แล้วตรวจวันที่ เวลา และเขตเวลา กิจกรรมเหล่านี้เป็นเวลาเรียนรายสัปดาห์ ไม่ใช่การเชื่อมแบบอัปเดตสดหรือไฟล์สอบแยก ตรวจวันหยุด วันงดสอน และวันสอบเองด้วย การแก้แผนภายหลังไม่อัปเดตไฟล์ที่นำเข้าไปแล้ว" },
      ],
      tip: "ถ้าวิชาไม่มีเวลาเรียนที่อ่านได้ ระบบสร้างกิจกรรมให้ไม่ได้ ตรวจรายละเอียดและประกาศล่าสุดก่อนส่งออก",
    },
    {
      id: "account", title: "บันทึกในเครื่องหรือซิงก์กับบัญชี", summary: "รู้ว่ากำลังเปิดแผนไหนและสถานะบันทึกหมายถึงอะไร ก่อนย้ายอุปกรณ์",
      steps: [
        { title: "เริ่มแบบไม่สมัครบัญชีได้", description: "ค้นหา จัดแผน แชร์ และส่งออกตารางได้โดยไม่ต้องมีบัญชี แผนผู้ใช้ทั่วไปบันทึกอัตโนมัติในเบราว์เซอร์นี้เมื่อพื้นที่จัดเก็บพร้อมใช้งาน เบราว์เซอร์หรืออุปกรณ์อื่นมีพื้นที่ของตัวเอง การล้างข้อมูลเว็บไซต์หรือจบโหมดส่วนตัวอาจทำให้แผนหาย ควรสำรอง Seed ไว้" },
        { title: "เข้าสู่ระบบด้วย Google หรืออีเมล", description: "เปิดเข้าสู่ระบบ เลือกดำเนินการต่อด้วย Google หรือสร้างบัญชีอีเมลแล้วทำตามคำแนะนำยืนยันอีเมล ตรวจโฟลเดอร์สแปมหากไม่พบข้อความ บัญชีอีเมลเดิมใช้รหัสผ่านเข้าสู่ระบบได้ หากลืม ให้เลือกลืมรหัสผ่านเพื่อรับลิงก์กู้คืนทางอีเมล" },
        { title: "ย้ายแผนผู้ใช้ทั่วไปเข้าบัญชีด้วย Seed", description: "แผนผู้ใช้ทั่วไปและแผนบัญชีแยกกัน คัดลอก Seed ขณะเปิดแผนผู้ใช้ทั่วไป แล้วเข้าสู่ระบบ นำเข้า Seed และตรวจวิธีรวมเข้ากับแผนบัญชี เมื่อออกจากระบบจะกลับมาแผนผู้ใช้ทั่วไปของเบราว์เซอร์นั้น ไม่ได้คัดลอกวิชาจากบัญชีมาให้อัตโนมัติ" },
        { title: "อ่านสถานะบันทึกข้างตาราง", description: "บันทึกอัตโนมัติในเครื่องนี้คือแผนในเบราว์เซอร์ กำลังซิงก์ตารางคือกำลังส่งเข้าบัญชี ซิงก์กับบัญชีแล้วคือบันทึกสำเร็จ หากซิงก์ไม่สำเร็จ · ตารางยังอยู่ในเครื่องนี้ ให้เก็บแผนในเครื่องและลองใหม่เมื่อเชื่อมต่อได้ ตรวจสถานะก่อนย้ายอุปกรณ์" },
        { title: "จัดการ Google และซิงก์เรียลไทม์ในการตั้งค่า", description: "บัญชีที่เข้าสู่ระบบมีส่วนบัญชี Google ที่เชื่อมต่อและตัวเลือกซิงก์ตารางแบบเรียลไทม์ ตรวจสถานะความพร้อมและข้อจำกัดอุปกรณ์ที่แสดงในหน้านั้น หากต้องการยกเลิกการเชื่อม Google ให้ทำตามคำแนะนำ บัญชีที่ใช้ Google อย่างเดียวต้องตั้งรหัสผ่านก่อนเพื่อให้ยังเข้าใช้บัญชีได้" },
      ],
      tip: "Seed เป็นสำเนารายวิชาที่นำไปใช้ต่อได้ ส่วนการซิงก์บัญชีช่วยให้เปิดแผนส่วนตัวบนอุปกรณ์อื่นที่เข้าสู่ระบบบัญชีเดียวกัน",
    },
    {
      id: "settings", title: "ปรับการแสดงผลและขอความช่วยเหลือ", summary: "เลือกศูนย์การศึกษา รูปแบบตาราง ภาษา และธีมให้เหมาะกับการใช้งาน",
      steps: [
        { title: "ตั้งศูนย์การศึกษาและรูปแบบตาราง", description: "เปิดเมนูบัญชีแล้วเลือกการตั้งค่า ศูนย์การศึกษาของฉันเป็นค่าเริ่มต้นของการค้นหา แต่ยังเปลี่ยนตัวกรองได้ รูปแบบตารางเลือกได้ทั้งรายชั่วโมงและคาบเรียน 90 นาทีของ มธ. แบบคาบแสดงช่วง 08:00–21:30 หากมีเรียนอยู่นอกช่วงนี้ ให้ใช้แบบรายชั่วโมงตรวจด้วย" },
        { title: "เปลี่ยนภาษาและธีม", description: "ใช้ปุ่ม EN / ไทย ที่แถบด้านบนเพื่อสลับภาษา และปุ่มธีมเพื่อเปลี่ยนโหมดสว่างหรือมืด คู่มือนี้มีตัวเลือกเดียวกัน หากอุปกรณ์ตั้งค่าลดการเคลื่อนไหว คู่มือยังแสดงข้อมูลครบโดยลดภาพเคลื่อนไหวลง" },
        { title: "อ่านประกาศและเปิดคู่มืออีกครั้ง", description: "ปุ่มการแจ้งเตือนบนหน้าจัดตารางใช้เปิดประกาศเมื่อมีข้อมูล กดวิธีใช้งานเพื่อเปิดคำแนะนำแบบย่อได้ทุกเมื่อ ไม่ต้องแสดงหน้านี้อีกซ่อนเฉพาะการแสดงอัตโนมัติ คุณยังเปิดคู่มือและหน้าแบบเต็มได้" },
        { title: "แจ้งปัญหาพร้อมรายละเอียดที่ช่วยตรวจสอบ", description: "เลือกแจ้งปัญหาการใช้งาน / ข้อเสนอแนะที่ท้ายหน้าจัดตาราง ระบุขั้นตอน สิ่งที่คาดหวัง สิ่งที่เกิดขึ้นจริง รวมถึงรหัสวิชา ปี ภาค และกลุ่มถ้าเกี่ยวข้อง เลือกประเภทข้อความให้ตรงและใส่ช่องทางตอบกลับเมื่อสะดวก เว็บไซต์ยังมีมีอะไรใหม่ สถิติผู้ใช้งาน ข้อกำหนด นโยบายความเป็นส่วนตัว และช่องทางสนับสนุน" },
      ],
      tip: "ก่อนลงทะเบียน ตรวจวิชาที่เปิด ที่นั่ง เงื่อนไข ห้องเรียน วันสอบ และข้อกำหนดจบจาก REG TU กับเอกสารหลักสูตรทางการอีกครั้ง",
    },
  ],
};

/** Short actions sit beside the example; the original descriptions provide the full details. */
export const guideActions: Record<Language, Record<GuideScene, string[]>> = {
  en: {
    search: [
      "Choose the university's academic year and Term 1, Term 2, or Summer in the search panel.",
      "Type a code such as EL105, a course name, or a section code. Enter at least two characters, then press Search.",
      "Use the campus, level, day, and time filters. If nothing appears, reset the filters and try the course code again.",
      "Compare the section's time, campus, and credits. Open More information for notes and restrictions before adding it.",
    ],
    plan: [
      "In My schedule, choose the Study year and term where you want the course to go.",
      "On a search result, press Add to schedule. The offering semester must match the open term.",
      "Check This term, This year, and All years. Exemptions count in All years; each term is limited to 22 credits.",
      "Remove a course with × or use Clear this term. Confirm the change. Undo and Redo restore recent edits.",
    ],
    conflicts: [
      "Select a colored timetable block to read the full course details. Scroll sideways for later hours.",
      "Read the status above the timetable and the conflict list below it. Check which course pair and time overlap.",
      "Choose Change section in Selected courses, or use Switch to section on a recommended alternative.",
      "Check both Midterm and Final under Exam plan. N/A means the exam information is still unknown.",
    ],
    exemptions: [
      "Search for the approved course exemption, check its code and credits, then choose Exempt course.",
      "Find it under Exempted courses. Its credits count in All years, and it is removed from your planned terms.",
      "Use × to remove an incorrect exemption. To study the course again, choose Add to schedule and review the confirmation.",
      "In your study report, check that the exemption belongs to the right curriculum group so its credits count.",
    ],
    report: [
      "Sign in, then choose Study progress above My schedule. You can also open /study-report.",
      "Select your faculty and program. Choose a pathway or focus if asked, then save your academic profile.",
      "Open Update courses and expand a year and term. Choose Completed, In progress, or In your plan for each course.",
      "Use bulk term status only when every course has the same status. Otherwise change them individually.",
    ],
    curriculum: [
      "In Curriculum overview, open a group and compare Required with Completed, In progress, Planned, and Still to plan.",
      "Use Assign remaining courses to place unassigned courses in eligible curriculum groups. They do not count until assigned.",
      "Open What to take next. Choose a missing course to search for its sections in the planner.",
      "Open the curriculum source for exact requirements. A dash means the target is not verified; ask your advisor when needed.",
    ],
    sharing: [
      "Select Share Seed in the planner. Copy the Seed code or Copy Share Link for your complete plan and exemptions.",
      "Open a share link, or choose Import Seed, paste it, and press Review before importing.",
      "Check additions, replaced sections, missing courses, exemptions, and time clashes in the preview.",
      "Choose Merge with my current plan to keep other courses, or Replace my entire plan to substitute the whole plan. Review the confirmation.",
      "Open My plan and check each imported term. Read the result's local-save and account-sync status.",
    ],
    exports: [
      "In My schedule, choose a year and term that has courses. The export uses only that open term.",
      "Select Export Image for a picture or Export PDF for a printable timetable.",
      "Select Export Calendar. Enter Teaching starts and Teaching ends, then choose Download .ics file.",
      "Import the .ics file in your calendar app. Check the timezone, holidays, and exam dates separately.",
    ],
    account: [
      "As a guest, your plan saves automatically in this browser. Keep a Seed backup before clearing browser data.",
      "Choose Log in and use Google or email. Follow email verification if creating an account.",
      "To move a guest plan, copy its Seed before signing in, then import it into your account and review the merge.",
      "Look for Synced to your account before changing devices. A sync error still keeps the local copy.",
      "Open account Settings for Google connection controls and optional Realtime Schedule Sync.",
    ],
    settings: [
      "Open your account menu, then Settings. Choose My campus and an hourly or 90-minute timetable layout.",
      "Use EN / ไทย and the theme button in the header to change language and appearance.",
      "Open the notification button for announcements. Choose How to use to return to this quick guide.",
      "Use Report Bug / Feedback in the footer. Include the steps and course details so the problem can be reproduced.",
    ],
  },
  th: {
    search: [
      "เลือกปีการศึกษาของมหาวิทยาลัย และภาค 1 ภาค 2 หรือภาคฤดูร้อนในแผงค้นหา",
      "พิมพ์รหัส เช่น EL105 ชื่อวิชา หรือรหัสกลุ่มเรียน อย่างน้อย 2 ตัวอักษร แล้วกดค้นหา",
      "เลือกตัวกรองศูนย์ ระดับ วัน และเวลา หากไม่พบวิชา ลองล้างตัวกรองแล้วค้นด้วยรหัสวิชาอีกครั้ง",
      "เทียบเวลาเรียน ศูนย์ หน่วยกิต และที่นั่ง เปิดข้อมูลเพิ่มเติมเพื่ออ่านหมายเหตุและข้อจำกัดก่อนเพิ่มวิชา",
    ],
    plan: [
      "ในตารางของฉัน เลือกชั้นปีและภาคที่ต้องการเก็บวิชาไว้",
      "กดเพิ่มลงตารางที่ผลค้นหา ภาคที่เปิดสอนของวิชาต้องตรงกับภาคในแผนที่เลือก",
      "ตรวจหน่วยกิตภาคนี้ ปีนี้ และรวมทุกปี วิชายกเว้นนับเฉพาะรวมทุกปี แต่ละภาคเพิ่มได้สูงสุด 22 หน่วยกิต",
      "กด × เพื่อลบวิชา หรือใช้ล้างรายวิชาภาคนี้แล้วกดยืนยัน ใช้ย้อนกลับและทำซ้ำเพื่อคืนการแก้ไขล่าสุดได้",
    ],
    conflicts: [
      "แตะบล็อกสีในตารางเพื่ออ่านรายละเอียดวิชา เลื่อนแนวนอนเพื่อดูเวลาช่วงหลัง",
      "อ่านสถานะเหนือตารางและรายการเวลาชนด้านล่าง ตรวจคู่วิชาและช่วงเวลาที่ทับกัน",
      "กดเปลี่ยนกลุ่มในรายวิชาที่เลือก หรือกดเปลี่ยนเป็นกลุ่มที่ระบบแนะนำ",
      "ตรวจทั้งกลางภาคและปลายภาคในแผนการสอบ หากเป็น N/A แปลว่ายังไม่ทราบข้อมูลสอบ",
    ],
    exemptions: [
      "ค้นหาวิชาที่ได้รับอนุมัติให้ยกเว้น ตรวจรหัสและหน่วยกิต แล้วกดยกเว้นวิชา",
      "ตรวจในวิชาที่ได้รับการยกเว้น หน่วยกิตรวมทุกปีจะเพิ่ม และวิชานี้จะถูกนำออกจากภาคต่าง ๆ ในแผน",
      "กด × เพื่อนำการยกเว้นที่ผิดออก หากต้องการกลับมาเรียน ให้กดเพิ่มลงตารางแล้วอ่านคำยืนยัน",
      "ในรายงานการเรียน ตรวจว่าวิชายกเว้นอยู่ในหมวดหลักสูตรที่ถูกต้องเพื่อให้นับหน่วยกิต",
    ],
    report: [
      "เข้าสู่ระบบ แล้วกดความคืบหน้าการเรียนเหนือตารางของฉัน หรือเปิด /study-report",
      "เลือกคณะและหลักสูตร หากมีตัวเลือกแผนการเรียนหรือเน้นหนักให้เลือกด้วย แล้วบันทึกโปรไฟล์การศึกษา",
      "เปิดอัปเดตรายวิชา เลือกชั้นปีและภาค แล้วตั้งแต่ละวิชาเป็นเรียนจบแล้ว กำลังเรียน หรืออยู่ในแผน",
      "ใช้เปลี่ยนสถานะทั้งภาคเมื่อทุกวิชามีสถานะเดียวกัน หากต่างกันให้เปลี่ยนแยกทีละวิชา",
    ],
    curriculum: [
      "เปิดหมวดในภาพรวมหลักสูตร เทียบเกณฑ์กับเรียนจบแล้ว กำลังเรียน อยู่ในแผน และต้องเติมในแผน",
      "กดจัดหมวดวิชาที่เหลือ แล้วเลือกหมวดที่เข้าเกณฑ์ วิชาที่ยังไม่จัดหมวดจะยังไม่นับความคืบหน้า",
      "เปิดวิชาที่ยังต้องเพิ่ม แล้วเลือกวิชาที่ขาดเพื่อค้นหากลุ่มเรียนในหน้าจัดตาราง",
      "เปิดแหล่งข้อมูลหลักสูตรเพื่อตรวจข้อกำหนด เครื่องหมาย — หมายถึงเกณฑ์ที่ยังไม่ยืนยัน หากไม่ชัดเจนให้ปรึกษาอาจารย์",
    ],
    sharing: [
      "กดส่งต่อ Seed ในหน้าจัดตาราง แล้วคัดลอกรหัส Seed หรือลิงก์แชร์ ซึ่งรวมแผนทุกภาคและวิชายกเว้น",
      "เปิดลิงก์แชร์ หรือกดนำเข้า Seed วางรหัส แล้วกดตรวจสอบก่อนนำเข้า",
      "ตรวจวิชาที่เพิ่ม กลุ่มที่เปลี่ยน วิชาที่หาไม่พบ วิชายกเว้น และเวลาชนในหน้าตัวอย่าง",
      "เลือกรวมกับแผนของฉันเพื่อเก็บวิชาอื่นไว้ หรือแทนที่ทั้งแผนของฉันเพื่อเปลี่ยนแผนทั้งหมด อ่านคำยืนยันก่อนบันทึก",
      "เปิดแผนของฉันแล้วตรวจแต่ละภาค อ่านสถานะการบันทึกในเครื่องและการซิงก์บัญชีจากหน้าผลลัพธ์",
    ],
    exports: [
      "ในตารางของฉัน เลือกชั้นปีและภาคที่มีวิชา การส่งออกใช้เฉพาะภาคที่เปิดอยู่",
      "กดบันทึกรูปภาพเพื่อเก็บเป็นรูป หรือบันทึก PDF เพื่อดาวน์โหลดตารางสำหรับพิมพ์",
      "กดส่งออกปฏิทิน ระบุวันเริ่มและสิ้นสุดการเรียน แล้วกดดาวน์โหลดไฟล์ .ics",
      "นำเข้าไฟล์ .ics ในแอปปฏิทิน ตรวจเขตเวลา วันหยุด และวันสอบเพิ่มเติมด้วย",
    ],
    account: [
      "แผนผู้เยี่ยมชมบันทึกอัตโนมัติในเบราว์เซอร์นี้ เก็บ Seed สำรองก่อนล้างข้อมูลเบราว์เซอร์",
      "กดเข้าสู่ระบบ ใช้ Google หรืออีเมล หากสร้างบัญชีใหม่ให้ทำตามขั้นตอนยืนยันอีเมล",
      "หากจะย้ายแผนผู้เยี่ยมชม ให้คัดลอก Seed ก่อนเข้าสู่ระบบ แล้วนำเข้าและตรวจวิธีรวมกับแผนบัญชี",
      "ตรวจว่าซิงก์กับบัญชีแล้วก่อนเปลี่ยนอุปกรณ์ หากซิงก์ผิดพลาดยังมีสำเนาในเครื่อง",
      "เปิดการตั้งค่าบัญชีเพื่อจัดการการเชื่อมต่อ Google และการซิงก์ตารางแบบเรียลไทม์",
    ],
    settings: [
      "เปิดเมนูบัญชีแล้วเลือกการตั้งค่า เลือกศูนย์ของฉันและรูปแบบตารางรายชั่วโมงหรือคาบ 90 นาที",
      "ใช้ EN / ไทย และปุ่มธีมที่แถบด้านบนเพื่อเปลี่ยนภาษาและรูปแบบสี",
      "กดปุ่มแจ้งเตือนเพื่ออ่านประกาศ กดวิธีใช้งานเพื่อกลับมาเปิดคำแนะนำนี้",
      "กดแจ้งบั๊ก / เสนอแนะที่ท้ายหน้า ระบุขั้นตอนและรายละเอียดวิชาเพื่อช่วยตรวจปัญหา",
    ],
  },
};

export const quickGuideSteps: Record<Language, { scene: GuideScene; label: string; title: string; summary: string; points: string[] }[]> = {
  en: [
    { scene: "search", label: "Search", title: "Find a course", summary: "Choose the academic year and semester. Type a course code such as EL105, then press Search.", points: ["Search by code, name, or section number.", "Compare meeting times, campus, and credits.", "Use the filters to narrow down your results."] },
    { scene: "plan", label: "Plan", title: "Choose where each course goes", summary: "Select a study year and term in My schedule, then choose Add to schedule on a course.", points: ["Highlighted tabs show the open year and term.", "Switching tabs keeps the courses in their original term.", "Check credits for this term, this year, and all years."] },
    { scene: "conflicts", label: "Clashes", title: "Check for time clashes", summary: "Read the status above your timetable. A warning tells you which classes or exams overlap.", points: ["Tap a timetable block for course details.", "Switch to another section to change the meeting time.", "Check Midterm and Final too. N/A means the time is unknown."] },
    { scene: "report", label: "Progress", title: "See what your degree still needs", summary: "Sign in and open Study progress. Choose your curriculum, then update your course statuses.", points: ["Set courses to Completed, In progress, or In your plan.", "Assign ungrouped courses so their credits count.", "Check Curriculum overview and What to take next."] },
    { scene: "sharing", label: "Share", title: "Save and share your plan", summary: "Guest plans save in this browser. A Seed is a code you can copy to share or move the whole plan.", points: ["Share Seed includes every term and your exemptions.", "Review an import before choosing Merge or Replace.", "Sign in to keep your account plan on other devices."] },
  ],
  th: [
    { scene: "search", label: "ค้นหา", title: "หาวิชาที่ตรงกับเทอมของคุณ", summary: "เลือกปีการศึกษาและภาค พิมพ์รหัสวิชา เช่น EL105 แล้วกดค้นหา", points: ["ใช้รหัส ชื่อวิชา หรือเลขกลุ่มเรียนค้นหาได้", "เทียบเวลาเรียน ศูนย์ และหน่วยกิต", "ใช้ตัวกรองช่วยเลือกผลลัพธ์ให้ตรงกับคุณ"] },
    { scene: "plan", label: "จัดแผน", title: "เลือกปี เลือกภาค แล้วเติมแผน", summary: "เลือกชั้นปีและภาคในตารางของฉัน แล้วกดเพิ่มลงตารางที่รายวิชา", points: ["แท็บที่เน้นสีคือชั้นปีและภาคที่เปิดอยู่", "สลับแท็บได้ วิชายังอยู่ในภาคเดิม", "ดูหน่วยกิตภาคนี้ ปีนี้ และรวมทุกปี"] },
    { scene: "conflicts", label: "เวลาชน", title: "เห็นเวลาชน ก่อนลงทะเบียนจริง", summary: "อ่านสถานะเหนือตาราง ระบบแจ้งเตือนเมื่อเวลาเรียนหรือเวลาสอบทับกัน", points: ["แตะบล็อกในตารางเพื่ออ่านรายละเอียดวิชา", "ลองเปลี่ยนกลุ่มเพื่อใช้เวลาเรียนอื่น", "ตรวจกลางภาคและปลายภาคด้วย N/A คือยังไม่ทราบเวลา"] },
    { scene: "report", label: "รายงาน", title: "รู้ว่าหลักสูตรยังต้องเติมอะไร", summary: "เข้าสู่ระบบแล้วเปิดความคืบหน้าการเรียน เลือกหลักสูตรและอัปเดตสถานะวิชา", points: ["เลือกเรียนจบแล้ว กำลังเรียน หรืออยู่ในแผน", "จัดหมวดวิชาที่เหลือเพื่อให้รายงานนับหน่วยกิต", "ดูภาพรวมหลักสูตรและวิชาที่ยังต้องเพิ่ม"] },
    { scene: "sharing", label: "แชร์", title: "บันทึก แชร์ และใช้ต่อได้ทุกที่", summary: "แผนผู้เยี่ยมชมเก็บในเบราว์เซอร์นี้ Seed คือรหัสที่คัดลอกเพื่อแชร์หรือย้ายแผนได้", points: ["ส่งต่อ Seed รวมทุกภาคและวิชายกเว้น", "ตรวจแผนก่อนเลือกการรวมหรือแทนที่", "เข้าสู่ระบบเพื่อใช้แผนบัญชีบนอุปกรณ์อื่น"] },
  ],
};

export const guideFaqs: Record<Language, { question: string; answer: string; topic: GuideScene }[]> = {
  en: [
    { question: "Does adding a course register me with TU?", answer: "No. TU Class Check helps you plan. Complete registration, quota requests, and any payment in the university’s official systems.", topic: "conflicts" },
    { question: "Why can’t I find a course?", answer: "Check the academic year and semester, reset campus/day/time/level filters, and try the course code. Read any earlier-year notice. A missing result may mean the source has not published an offering for that term.", topic: "search" },
    { question: "Why did my courses disappear after logging in?", answer: "Guest and account plans are separate. Sign out to return to the guest plan on that browser. Copy its Seed, sign in, and review an import to move it into the account plan.", topic: "account" },
    { question: "Why are my planner and report credit totals different?", answer: "The planner counts your selected courses and exemptions. The study report counts eligible courses assigned to the selected curriculum and distinguishes completed, in-progress, and planned credits. Review unassigned courses and your academic profile.", topic: "curriculum" },
    { question: "Does a fully covered plan mean I can graduate?", answer: "It means the available requirements are covered by the courses and statuses you supplied. Planned courses are not completed courses, and missing source details or other university requirements still need checking with your advisor.", topic: "report" },
    { question: "Is a shared Seed a live link to my plan?", answer: "No. It is a copy of course references at the time you shared it. Export another Seed after edits. Imports look up current course data, which may differ from the sender’s saved details.", topic: "sharing" },
    { question: "Why is an export button disabled?", answer: "Image, PDF, and calendar exports need courses in the open term. Choose a term with courses. Calendar export also needs readable meeting times and a valid teaching-date range.", topic: "exports" },
    { question: "How do I reopen help after hiding it?", answer: "Select How to use in the planner header, or return to this full guide using the footer link. Hiding the automatic popup does not remove access to help.", topic: "settings" },
  ],
  th: [
    { question: "เพิ่มวิชาแล้วถือว่าลงทะเบียนกับ มธ. หรือยัง?", answer: "ยัง เว็บไซต์ช่วยวางแผนเท่านั้น ต้องลงทะเบียน ขอเข้าโควตา และชำระเงินที่ระบบทางการของมหาวิทยาลัยตามขั้นตอน", topic: "conflicts" },
    { question: "ทำไมค้นหาวิชาไม่เจอ?", answer: "ตรวจปีการศึกษาและภาค ล้างตัวกรองศูนย์ วัน เวลา และระดับ แล้วลองค้นด้วยรหัสวิชา อ่านข้อความแจ้งข้อมูลปีก่อนด้วย หากยังไม่พบ อาจยังไม่มีข้อมูลเปิดสอนของภาคนั้นในแหล่งข้อมูล", topic: "search" },
    { question: "ทำไมเข้าสู่ระบบแล้ววิชาเดิมหาย?", answer: "แผนผู้ใช้ทั่วไปกับแผนบัญชีแยกกัน ออกจากระบบเพื่อกลับแผนผู้ใช้ทั่วไปในเบราว์เซอร์นี้ คัดลอก Seed แล้วเข้าสู่ระบบเพื่อนำเข้าและตรวจวิธีรวมกับแผนบัญชี", topic: "account" },
    { question: "ทำไมหน่วยกิตในตารางกับรายงานไม่เท่ากัน?", answer: "ตัวจัดตารางนับวิชาที่เลือกและวิชายกเว้น ส่วนรายงานนับวิชาที่เข้าเกณฑ์และจัดหมวดในหลักสูตรที่เลือก พร้อมแยกเรียนจบ กำลังเรียน และวางแผนไว้ ตรวจวิชาที่ยังไม่จัดหมวดกับโปรไฟล์การศึกษาอีกครั้ง", topic: "curriculum" },
    { question: "แผนครบแล้วแปลว่าจบการศึกษาได้เลยไหม?", answer: "หมายถึงข้อมูลข้อกำหนดที่มีถูกครอบคลุมด้วยวิชาและสถานะที่คุณระบุ วิชาที่วางแผนไว้ยังไม่ใช่วิชาที่เรียนจบ และยังต้องตรวจข้อมูลที่ไม่ครบกับข้อกำหนดอื่นของมหาวิทยาลัยร่วมกับอาจารย์ที่ปรึกษา", topic: "report" },
    { question: "ลิงก์ Seed อัปเดตตามแผนของผู้ส่งตลอดไหม?", answer: "ไม่ ลิงก์เป็นสำเนารหัสอ้างอิงวิชาตอนที่แชร์ หากแก้แผนต้องส่ง Seed ใหม่ การนำเข้าจะค้นข้อมูลวิชาปัจจุบัน จึงอาจต่างจากรายละเอียดที่ผู้ส่งบันทึกไว้", topic: "sharing" },
    { question: "ทำไมปุ่มส่งออกกดไม่ได้?", answer: "รูป PDF และปฏิทินต้องมีวิชาในภาคที่เปิดอยู่ เลือกภาคที่มีวิชาก่อน ส่วนปฏิทินต้องมีเวลาเรียนที่อ่านได้และช่วงวันเปิดสอนที่ถูกต้องด้วย", topic: "exports" },
    { question: "ซ่อนคำแนะนำแล้วเปิดใหม่ได้อย่างไร?", answer: "กดวิธีใช้งานที่แถบด้านบนของหน้าจัดตาราง หรือเปิดคู่มือฉบับเต็มจากลิงก์ท้ายหน้า การซ่อนป๊อปอัปอัตโนมัติไม่ได้ปิดการเข้าถึงคู่มือ", topic: "settings" },
  ],
};

export function guideHref(language: Language, section?: GuideScene) {
  return `/how-to-use?lang=${language}${section ? `#${section}` : ""}`;
}
