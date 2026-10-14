export type BilingualText = {
  th: string;
  en: string;
};

export type UpdatePreviewType = "report" | "curriculum" | "sharing";

export type UpdateHighlight = {
  id: string;
  title: BilingualText;
  description: BilingualText;
  benefits: BilingualText[];
  destination?: {
    href: string;
    label: BilingualText;
  };
  preview: UpdatePreviewType;
};

export type UpdateChange = {
  category: "new" | "improved" | "qualityOfLife" | "fixed";
  title: BilingualText;
  description?: BilingualText;
};

export type ReleaseUpdate = {
  id: string;
  version?: string;
  publishedAt?: string;
  title: BilingualText;
  summary: BilingualText;
  highlights: UpdateHighlight[];
  changes: UpdateChange[];
};

// No release version, publication date, or launch-specific notes have been
// confirmed. These are general product highlights, not claims about when a
// capability became available.
export const updates: ReleaseUpdate[] = [
  {
    id: "product-highlights",
    title: {
      th: "ตั้งแต่วางแผนเทอมถัดไป\nจนวางแผนจนเรียนจบ",
      en: "Your next term.\nYour last term.",
    },
    summary: {
      th: "ค้นหารายวิชา จัดตารางเรียน และดูความคืบหน้าตามหลักสูตร",
      en: "Find your courses, build your timetable, and see how every term fits into your degree.",
    },
    highlights: [
      {
        id: "study-report",
        title: {
          th: "รายงานความคืบหน้าการเรียน",
          en: "Study progress report",
        },
        description: {
          th: "ดูหน่วยกิตที่เรียนจบ กำลังเรียน และวางแผนไว้ พร้อมภาพรวมความคืบหน้าตามหลักสูตรที่เลือก",
          en: "See completed, current, and planned credits alongside progress against your selected curriculum.",
        },
        benefits: [
          { th: "แยกสถานะหน่วยกิตให้เห็นชัด", en: "Separate completed, current, and planned credits" },
          { th: "เห็นความคืบหน้าตามหลักสูตร", en: "Review progress against your curriculum" },
          { th: "กลับมาวางแผนวิชาที่ยังขาดได้", en: "Spot courses that may still need a place in your plan" },
        ],
        destination: {
          href: "/study-report",
          label: { th: "ดูรายงานการเรียน", en: "View study report" },
        },
        preview: "report",
      },
      {
        id: "curriculum",
        title: {
          th: "เช็กวิชาตามโครงสร้างหลักสูตร",
          en: "Check curriculum requirements",
        },
        description: {
          th: "ดูว่ารายวิชาในแผนอยู่ในหมวดใด เปิดดูวิชาที่นับในแต่ละหมวด และตรวจสอบเกณฑ์จากเอกสารหลักสูตร",
          en: "See which groups your courses count toward, open the courses in each group, and check the source requirements.",
        },
        benefits: [
          { th: "ดูหน่วยกิตแยกตามหมวด", en: "See credits by requirement group" },
          { th: "แยกวิชาเรียนจบ กำลังเรียน และวางแผน", en: "Distinguish completed, current, and planned courses" },
          { th: "เปิดเอกสารหลักสูตรที่ใช้อ้างอิง", en: "Open the curriculum source used for reference" },
        ],
        destination: {
          href: "/study-report",
          label: { th: "ดูโครงสร้างหลักสูตร", en: "View curriculum progress" },
        },
        preview: "curriculum",
      },
      {
        id: "sharing",
        title: {
          th: "แชร์แผนการเรียนของเรา",
          en: "Share plans with other.",
        },
        description: {
          th: "ส่งต่อลิงก์แผนการเรียนที่นำเข้าไปตรวจสอบก่อนเพิ่มได้",
          en: "Share a compact plan link that classmates can review before importing",
        },
        benefits: [
          { th: "แชร์แผนเป็นลิงก์สั้น", en: "Share a compact plan link" },
          { th: "ดูตัวอย่างก่อนนำเข้า", en: "Preview a plan before importing it" },
          { th: "คงรายการวิชาที่ยกเว้นไว้ในแผน", en: "Keep exempted courses with the plan" },
        ],
        destination: {
          href: "/",
          label: { th: "เปิดตัววางแผน", en: "Open the planner" },
        },
        preview: "sharing",
      },
    ],
    changes: [
      {
        category: "new",
        title: {
          th: "เลือกคณะ สาขา และเส้นทางหลักสูตรได้ละเอียดขึ้น",
          en: "Choose from a broader program and pathway catalog",
        },
        description: {
          th: "เลือกได้จากรายการคณะและสาขา 162 รายการ พร้อมตัวเลือกแผนหรือแขนงเมื่อมีข้อมูลจากหลักสูตร และระบบจะแจ้งเมื่อข้อมูลอ้างอิงยังไม่ครบ",
          en: "Choose from 162 faculty and major entries, with pathway or focus options where curriculum sources provide them. Incomplete source coverage is called out instead of guessed.",
        },
      },
      {
        category: "new",
        title: {
          th: "รองรับการเพิ่มวิชาที่ Exempt",
          en: "Supports adding exempted subjects.",
        },
        description: {
          th: "สามารถเพิ่มวิชาที่เซ้มแล้วได้",
          en: "You can add courses that have already been exempted.",
        },
      },
      {
        category: "new",
        title: {
          th: "ดูหน่วยกิตที่ยังขาดและตัวเลือกวิชาในแต่ละหมวด",
          en: "See remaining credits and course options by requirement group",
        },
        description: {
          th: "เทียบวิชาที่เรียนจบ กำลังเรียน และวางแผนไว้กับเกณฑ์ที่มีแหล่งอ้างอิง พร้อมดูตัวเลือกวิชาและเปิดค้นหากลุ่มเรียนในภาคที่เลือก",
          en: "Compare completed, in-progress, and planned courses with source-backed targets, review eligible options, and open course search for the selected term.",
        },
      },
      {
        category: "new",
        title: {
          th: "ค้นหารายวิชาศึกษาทั่วไปตามชื่อ รหัส หรือหมวด",
          en: "Search General Education courses by name, code, or area",
        },
        description: {
          th: "เปิดดูหมวดและหน่วยกิตที่ระบุในเอกสาร แล้วไปค้นหาหรือวางแผนรายวิชาต่อได้ ควรตรวจหลักสูตรของตนและภาคที่เปิดสอนก่อนเลือก",
          en: "Browse areas and credits listed in curriculum documents, then jump to course search or planning. Check your own curriculum and current offerings before choosing.",
        },
      },
      {
        category: "new",
        title: {
          th: "เข้าสู่ระบบด้วย Google และเชื่อมบัญชีเดิมได้",
          en: "Sign in with Google and keep your existing account",
        },
        description: {
          th: "เชื่อม Google กับบัญชีที่ใช้อยู่ หรือจับคู่อีเมลกับบัญชีเดิม เพื่อใช้แผนและค่าตั้งค่าต่อเนื่อง",
          en: "Connect Google to the account you are using, or match an existing account by email so its plan and preferences stay with the same account.",
        },
      },
      {
        category: "new",
        title: {
          th: "ยืนยันอีเมลและกู้คืนรหัสผ่านได้ในแอป",
          en: "Verify your email and recover account access",
        },
        description: {
          th: "สมัครด้วยรหัสยืนยันทางอีเมล และขอลิงก์ตั้งรหัสผ่านใหม่เมื่อเข้าใช้งานไม่ได้",
          en: "Complete email verification during sign-up and request a password reset link if you cannot sign in.",
        },
      },
      {
        category: "new",
        title: {
          th: "อัปเดตข้อมูลกลุ่มเรียนจากทั้ง 4 ศูนย์",
          en: "Refreshed class sections across all four campuses",
        },
        description: {
          th: "ข้อมูลปีการศึกษา 2567–2569 มีการเพิ่ม 1,283 กลุ่มเรียนและปรับปรุงอีก 3,715 รายการ โดยเก็บรายการเดิมที่ไม่พบในชุดข้อมูลใหม่ไว้",
          en: "For academic years 2567–2569, 1,283 sections were added and 3,715 updated across four campuses. Existing rows missing from the fresh extraction were retained.",
        },
      },
      {
        category: "qualityOfLife",
        title: {
          th: "เพิ่มอนิเมชั่นและปรับ UI ให้ใช้งาน และเข้าใจง่ายยิ่งขึ้น",
          en: "Added animations and refined the UI to make it easier to use and understand.",
        },
        description: {
          th: "ปรับปรุง UI บางส่วนให้ใช้ง่ายขึ้น และเพิ่มอนิเมชั่นเพื่อความสบายตาในการใช้งาน",
          en: "Improved parts of the UI for better usability and added animations for a more pleasant visual experience.",
        },
      },
      {
        category: "qualityOfLife",
        title: {
          th: "เพิ่มหน้าสำหรับดูสถิติผู้ใช้งาน",
          en: "Add a page to view user statistics.",
        },
        description: {
          th: "ดูจำนวนผู้ใช้งานเว็ปไซต์ตลอดหนึ่งวัน หนึ่งสัปดาห์ และหนึ่งเดือน",
          en: "View the number of website users over the course of a day, a week, and a month.",
        },
      },
      {
        category: "qualityOfLife",
        title: {
          th: "ปรับปรุงหน้าเครดิตใหม่",
          en: "Revamp credit page",
        },
        description: {
          th: "หน้าเครดิตอันเก่าดูแก่เกินไป ก็เลยปรับปรุง",
          en: "The old credits page looked too dated, so I revamped it.",
        },
      },
      {
        category: "improved",
        title: {
          th: "ตรวจทั้งเวลาเรียนและเวลาสอบ พร้อมทางเลือกกลุ่มเรียน",
          en: "Check class and exam conflicts, with section suggestions",
        },
        description: {
          th: "เห็นรายการเวลาที่ชนกัน รับคำแนะนำกลุ่มเรียนอื่นเมื่อช่วยลดการชน และดูหมายเหตุเรื่องโควตาหรือเงื่อนไขลงทะเบียน",
          en: "Review class and exam clashes, see alternative sections when they can reduce a class conflict, and read quota or registration notes.",
        },
      },
      {
        category: "qualityOfLife",
        title: {
          th: "ย้อนกลับและทำซ้ำการแก้แผนได้สูงสุด 20 ขั้น",
          en: "Undo and redo up to 20 planner changes",
        },
        description: {
          th: "ครอบคลุมการเพิ่ม ลบ เปลี่ยนกลุ่ม นำเข้า seed ล้างภาค และสลับชั้นปีหรือภาคเรียน",
          en: "History covers adding or removing courses, changing sections, importing a seed, clearing a term, and switching plan years or terms.",
        },
      },
      {
        category: "qualityOfLife",
        title: {
          th: "ปรับปรุงระบบ seed",
          en: "Improve seed system",
        },
        description: {
          th: "ตอนนี้ระบบ seed แบบใหม่ใช้ตัวอักษรน้อยลงกว่าเดิมสูงสุดถึง 70%",
          en: "The new seed system now uses up to 70% fewer characters than before.",
        },
      },
      {
        category: "improved",
        title: {
          th: "ตรวจแผนที่แชร์ก่อนนำเข้า",
          en: "Review shared plans before importing",
        },
        description: {
          th: "รหัสแชร์แบบตรวจสอบความถูกต้องเก็บวิชา กลุ่มเรียน ภาค และตำแหน่งในแผน รวมปีเรียนที่ขยายได้ วาง seed หรือลิงก์เพื่อดูรายการซ้ำ วิชาที่หาไม่พบ และการเปลี่ยนแปลงก่อนยืนยัน แล้วเลือกผสานหรือแทนที่ได้",
          en: "Checksummed seeds preserve courses, sections, academic terms, and plan positions, including extended study years. Paste a seed or share link to review duplicates, missing courses, and changes, then merge or replace.",
        },
      },
      {
        category: "improved",
        title: {
          th: "ซิงก์แผนบัญชีโดยแยกจากบัญชีแบบ Guest",
          en: "Keep account sync separate from guest plans",
        },
        description: {
          th: "ผู้ใช้ที่เข้าสู่ระบบซิงก์แผนข้ามอุปกรณ์ได้ ส่วนแผนของบัญชี Guest แยกไว้และกลับมาแสดงเมื่อออกจากระบบ",
          en: "Signed-in users can sync plans across devices, while the separate guest plan is restored after signing out.",
        },
      },
      {
        category: "improved",
        title: {
          th: "ดูหน่วยกิตได้ทั้งรายภาค รายปี และทั้งแผน",
          en: "See credits by term, year, and across the full plan",
        },
        description: {
          th: "ติดตามยอดหน่วยกิตของภาคเรียน ปีการศึกษา และแผน 4 ปี พร้อมดูตารางรายสัปดาห์",
          en: "Track credits for each term, academic year, and the four-year plan, with a weekly timetable",
        },
      },
    ],
  },
];

