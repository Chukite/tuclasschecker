"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Search,
  Share2,
  X,
} from "lucide-react";
import type { Language } from "@/lib/types";
import styles from "./Planner.module.css";

type HowToModalProps = {
  isOpen: boolean;
  language: Language;
  dontShowAgain: boolean;
  onDontShowAgainChange: (value: boolean) => void;
  onClose: () => void;
};

const guideImages = {
  search: { src: "/tutorial/search-and-filter.png", width: 408, height: 673 },
  plan: { src: "/tutorial/plan-controls.png", width: 1249, height: 287 },
  review: { src: "/tutorial/courses-and-exams.png", width: 1204, height: 777 },
  account: { src: "/tutorial/account-sync.png", width: 462, height: 479 },
};

export default function HowToModal({
  isOpen,
  language,
  dontShowAgain,
  onDontShowAgainChange,
  onClose,
}: HowToModalProps) {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    if (!isOpen) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === "undefined") return null;

  const labels = language === "th" ? {
    eyebrow: "คู่มือใช้งาน",
    title: "วางแผนตั้งแต่ค้นหาจนพร้อมลงทะเบียน",
    intro: "ดูภาพจากหน้าจริงและทำตามทีละขั้นตอนได้เลย",
    closeLabel: "ปิดคำแนะนำการใช้งาน",
    dontShowAgain: "ไม่ต้องแสดงหน้านี้อีก",
    previous: "ก่อนหน้า",
    next: "ถัดไป",
    finish: "เริ่มวางแผน",
    guideNavigation: "ขั้นตอนการใช้งาน",
    stepLabel: "ขั้นตอน",
    note: "TU class check เป็นเครื่องมือช่วยวางแผน โปรดตรวจสอบกลุ่มเรียน ห้องเรียน และวันสอบกับ REG TU อีกครั้งก่อนลงทะเบียนจริง",
    steps: [
      {
        tab: "ค้นหาวิชา",
        icon: Search,
        image: guideImages.search,
        imageAlt: "หน้าค้นหารายวิชาพร้อมตัวกรองวันและเวลา",
        title: "ค้นหาให้ตรงปี ภาค และกลุ่ม",
        summary: "เริ่มจากฝั่งค้นหา เลือกข้อมูลเทอมให้ถูกก่อน แล้วค่อยค้นหารายวิชาที่ต้องการ",
        points: [
          "เลือกปีการศึกษาและภาคเรียนให้ตรงกับเทอมที่จะลงทะเบียน",
          "ค้นหาได้ทั้งรหัสวิชา ชื่อภาษาไทย/อังกฤษ หรือรหัสกลุ่ม เช่น EL105 หรือ 910003",
          "กรองวันเรียนและช่วงเวลาได้ตั้งแต่ 08:00 ถึง 22:00 แล้วกดค้นหา",
          "กดรายวิชาแนะนำด้านล่างเพื่อเริ่มค้นหาได้ทันที",
        ],
        tip: "ถ้าค้นด้วยรหัสกลุ่ม ระบบจะแสดงกลุ่มนั้นโดยตรง ไม่ขยายเป็นทุกกลุ่มของวิชา",
      },
      {
        tab: "จัดแผน",
        icon: CalendarDays,
        image: guideImages.plan,
        imageAlt: "แถบเลือกภาคเรียน ชั้นปี สรุปหน่วยกิต และปุ่มส่งออก",
        title: "เลือกชั้นปีและภาคเรียนก่อนเพิ่มวิชา",
        summary: "พื้นที่ตารางด้านขวาคือแผน 4 ปี วิชาที่กดเพิ่มจะเข้าไปอยู่ในชั้นปีและภาคเรียนที่เปิดอยู่",
        points: [
          "เลือกภาค 1 ภาค 2 หรือฤดูร้อน และเลือกชั้นปี 1–4 จากแถบด้านบน",
          "แท็บสีแดงคือแผนที่กำลังเปิดอยู่ ตรวจให้ถูกก่อนกดเพิ่มลงตาราง",
          "สรุปหน่วยกิตแสดงยอดของภาคนี้ ปีนี้ และรวมทั้ง 4 ปี",
          "ใช้ปุ่มด้านบนเพื่อบันทึกรูป PDF ปฏิทิน หรือส่งต่อ/นำเข้า Seed",
        ],
        tip: "Seed ใช้แชร์เฉพาะข้อมูลรายวิชา กลุ่ม และตำแหน่งในแผน ไม่มีรหัสผ่านหรือข้อมูลบัญชี",
      },
      {
        tab: "ตรวจตาราง",
        icon: Check,
        image: guideImages.review,
        imageAlt: "รายการวิชาที่เลือก ปุ่มเปลี่ยนกลุ่ม และกำหนดการสอบ",
        title: "ตรวจเวลา กลุ่มเรียน และวันสอบ",
        summary: "หลังเพิ่มวิชา ระบบจะรวมตารางเรียน รายการวิชา และกำหนดการสอบไว้ในหน้าเดียว",
        points: [
          "การ์ดแต่ละวิชาแสดงรหัสกลุ่ม วัน เวลา ห้องเรียน และหน่วยกิต",
          "กดเปลี่ยนกลุ่มเพื่อดูเวลาของกลุ่มอื่นในปีและภาคเรียนเดียวกัน",
          "ระบบจะแจ้งเตือนเมื่อเวลาเรียนหรือเวลาสอบชนกัน และแนะนำกลุ่มอื่นเมื่อมีตัวเลือก",
          "กด × เพื่อนำวิชาออก และตรวจวันสอบกลางภาค/ปลายภาคในส่วนกำหนดการสอบ",
        ],
        tip: "ข้อความ N/A หมายถึงแหล่งข้อมูลยังไม่ประกาศรายละเอียดนั้น ควรกลับมาตรวจใหม่ภายหลัง",
      },
      {
        tab: "บันทึกและซิงก์",
        icon: Share2,
        image: guideImages.account,
        imageAlt: "หน้าสร้างบัญชีเพื่อเก็บและซิงก์ตาราง",
        title: "ใช้งานแบบไม่สมัคร หรือซิงก์ข้ามอุปกรณ์",
        summary: "ไม่จำเป็นต้องสร้างบัญชี ตารางยังบันทึกในเบราว์เซอร์นี้ตามปกติ",
        points: [
          "ถ้าใช้อุปกรณ์เดิม ตารางจะถูกบันทึกอัตโนมัติในเบราว์เซอร์",
          "สร้างบัญชีหรือเข้าสู่ระบบเมื่อต้องการซิงก์ตารางส่วนตัวไปยังอุปกรณ์อื่น",
          "ดูสถานะการซิงก์ข้างหัวข้อตารางของฉันก่อนปิดหน้าเว็บ",
          "ถ้าไม่ต้องการบัญชี สามารถสำรองและย้ายแผนด้วย Seed ได้ตลอดเวลา",
        ],
        tip: "เมื่อออกจากระบบ เว็บไซต์จะกลับไปแสดงแผนของผู้ใช้ทั่วไปที่เก็บไว้ในอุปกรณ์นั้น",
      },
    ],
  } : {
    eyebrow: "QUICK GUIDE",
    title: "Plan from your first search to registration day",
    intro: "Follow the real screens one step at a time.",
    closeLabel: "Close how-to guide",
    dontShowAgain: "Don’t show this again",
    previous: "Previous",
    next: "Next",
    finish: "Start planning",
    guideNavigation: "Guide steps",
    stepLabel: "Step",
    note: "TU class check is a planning aid. Always verify sections, rooms, and exam dates with REG TU before registering.",
    steps: [
      {
        tab: "Find courses",
        icon: Search,
        image: guideImages.search,
        imageAlt: "Course search with day and time filters",
        title: "Search the correct year, term, and section",
        summary: "Start in the search panel. Confirm the term first, then find the course you need.",
        points: [
          "Choose the academic year and term that match your registration period.",
          "Search by course code, Thai or English name, or section code—for example EL105 or 910003.",
          "Filter by class day and any time from 08:00 through 22:00, then select Search.",
          "Use a suggested course below the form to begin a search immediately.",
        ],
        tip: "A section-code search opens that exact section instead of expanding to every section in the course.",
      },
      {
        tab: "Build the plan",
        icon: CalendarDays,
        image: guideImages.plan,
        imageAlt: "Term and study-year controls, credit totals, and export actions",
        title: "Choose a study year and term before adding",
        summary: "The schedule area is your four-year plan. Every added course goes into the study year and term currently open.",
        points: [
          "Choose Term 1, Term 2, or Summer, then select Study year 1–4.",
          "The red tabs show the plan currently open. Check them before adding a course.",
          "Credit totals show this term, this year, and the complete four-year plan.",
          "Use the top actions to export an image, PDF, calendar, or share/import a Seed.",
        ],
        tip: "Seeds contain only course, section, and plan-position references—never passwords or account details.",
      },
      {
        tab: "Review",
        icon: Check,
        image: guideImages.review,
        imageAlt: "Selected courses, section switching, and exam schedule",
        title: "Review times, sections, and exams",
        summary: "After adding courses, the site keeps the weekly timetable, course list, and exam plan together.",
        points: [
          "Each course card shows its section, day, time, room, and credits.",
          "Choose Change section to compare meeting times from the same academic year and term.",
          "The planner warns about class or exam conflicts and suggests alternatives when available.",
          "Use × to remove a course, and review midterm and final dates in the exam section.",
        ],
        tip: "N/A means the source has not announced that detail yet. Check again later and confirm it with REG TU.",
      },
      {
        tab: "Save and sync",
        icon: Share2,
        image: guideImages.account,
        imageAlt: "Optional account creation for saving and syncing a schedule",
        title: "Stay local or sync across devices",
        summary: "An account is optional. Your plan is still saved automatically in this browser.",
        points: [
          "On the same device, your schedule is saved automatically in the browser.",
          "Create an account or sign in only when you want your private plan on another device.",
          "Check the sync status beside My schedule before closing the site.",
          "Without an account, you can still back up and move a plan at any time with a Seed.",
        ],
        tip: "After signing out, the site returns to the guest plan stored on that device.",
      },
    ],
  };

  const step = labels.steps[activeStep];
  const ActiveStepIcon = step.icon;
  const isLastStep = activeStep === labels.steps.length - 1;

  return createPortal(
    <div
      className={styles.howToOverlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-describedby="how-to-intro"
        aria-labelledby="how-to-title"
        aria-modal="true"
        className={styles.howToDialog}
        role="alertdialog"
      >
        <div className={styles.howToHeader}>
          <div className={styles.howToHeaderMark} aria-hidden="true"><span>TU</span><Check size={15} /></div>
          <div className={styles.howToHeading}>
            <small>{labels.eyebrow}</small>
            <h2 id="how-to-title">{labels.title}</h2>
            <p id="how-to-intro">{labels.intro}</p>
          </div>
          <button aria-label={labels.closeLabel} className={styles.howToClose} onClick={onClose} type="button"><X size={18} /></button>
        </div>

        <nav aria-label={labels.guideNavigation} className={styles.howToProgress}>
          {labels.steps.map(({ icon: StepIcon, tab }, index) => (
            <button
              aria-current={activeStep === index ? "step" : undefined}
              className={activeStep === index ? styles.howToProgressActive : ""}
              key={tab}
              onClick={() => setActiveStep(index)}
              type="button"
            >
              <span>{index + 1}</span><StepIcon size={15} /><strong>{tab}</strong>
            </button>
          ))}
        </nav>

        <div className={styles.howToBody}>
          <div className={styles.howToSlide} key={activeStep}>
            <figure className={styles.howToVisual}>
              <Image
                alt={step.imageAlt}
                className={styles.howToImage}
                height={step.image.height}
                priority={activeStep === 0}
                src={step.image.src}
                width={step.image.width}
              />
              <figcaption>{labels.stepLabel} {activeStep + 1} / {labels.steps.length} · {step.tab}</figcaption>
            </figure>

            <div className={styles.howToStepCopy}>
              <span className={styles.howToStepEyebrow}><ActiveStepIcon size={16} />{labels.stepLabel} {activeStep + 1}</span>
              <h3>{step.title}</h3>
              <p className={styles.howToSummary}>{step.summary}</p>
              <ul>
                {step.points.map((point) => <li key={point}><Check size={15} /><span>{point}</span></li>)}
              </ul>
              <div className={styles.howToTip}><Lightbulb size={17} /><span>{step.tip}</span></div>
            </div>
          </div>
          <p className={styles.howToNote}>{labels.note}</p>
        </div>

        <div className={styles.howToFooter}>
          <label className={styles.howToPreference}>
            <input
              checked={dontShowAgain}
              onChange={(event) => onDontShowAgainChange(event.target.checked)}
              type="checkbox"
            />
            <span>{labels.dontShowAgain}</span>
          </label>
          <div className={styles.howToActions}>
            <button disabled={activeStep === 0} onClick={() => setActiveStep((current) => Math.max(0, current - 1))} type="button"><ChevronLeft size={16} />{labels.previous}</button>
            <button
              autoFocus
              className={styles.howToPrimary}
              onClick={() => {
                if (isLastStep) {
                  setActiveStep(0);
                  onClose();
                } else {
                  setActiveStep((current) => Math.min(labels.steps.length - 1, current + 1));
                }
              }}
              type="button"
            >
              {isLastStep ? labels.finish : labels.next}{isLastStep ? <Check size={16} /> : <ChevronRight size={16} />}
            </button>
          </div>
        </div>
      </section>
    </div>,
    document.body,
  );
}
