"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ShieldCheck } from "lucide-react";
import type { Language } from "@/lib/types";
import styles from "./Planner.module.css";

type AcknowledgementModalProps = {
  isOpen: boolean;
  language: Language;
  onAccept: () => void;
};

const WAIT_SECONDS = 5;

export default function AcknowledgementModal({ isOpen, language, onAccept }: AcknowledgementModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(WAIT_SECONDS);
  const acceptButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((current) => {
        if (current <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return current - 1;
      });
    }, 1_000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || secondsLeft !== 0) return;
    acceptButtonRef.current?.focus();
  }, [isOpen, secondsLeft]);

  if (!isOpen || typeof document === "undefined") return null;

  const labels = language === "th" ? {
    eyebrow: "ข้อตกลงก่อนใช้งาน",
    title: "โปรดอ่านและรับทราบ",
    intro: "ข้อมูลสำคัญเกี่ยวกับขอบเขตและความรับผิดชอบของ TU Class Check",
    paragraphs: [
      "TU Class Check เป็นโครงการที่พัฒนาขึ้นเพื่อช่วยอำนวยความสะดวกในการค้นหารายวิชาและวางแผนตารางเรียนเท่านั้น ไม่ใช่ระบบอย่างเป็นทางการของมหาวิทยาลัยธรรมศาสตร์",
      "แม้ว่าผู้พัฒนาจะพยายามตรวจสอบและอัปเดตข้อมูลให้ถูกต้องอยู่เสมอ แต่ไม่สามารถรับประกันได้ว่าข้อมูลทั้งหมดจะถูกต้อง ครบถ้วน หรือเป็นปัจจุบันตลอดเวลา เนื่องจากข้อมูลรายวิชา ตารางเรียน ตารางสอบ จำนวนที่นั่ง เงื่อนไขการลงทะเบียน หรือรายละเอียดอื่น ๆ อาจมีการเปลี่ยนแปลงได้โดยมหาวิทยาลัยโดยไม่แจ้งให้ทราบล่วงหน้า",
      "ผู้ใช้งานมีหน้าที่ตรวจสอบข้อมูลทั้งหมดกับระบบและประกาศอย่างเป็นทางการของมหาวิทยาลัยก่อนดำเนินการลงทะเบียนหรือใช้ข้อมูลเพื่อประกอบการตัดสินใจทุกครั้ง",
      "ผู้พัฒนาไม่รับผิดชอบต่อความเสียหาย ความผิดพลาด การลงทะเบียนผิดพลาด การพลาดรายวิชา การชนกันของตารางเรียนหรือการสอบ รวมถึงผลกระทบใด ๆ ที่เกิดจากการใช้หรือการไม่สามารถใช้บริการนี้ ไม่ว่าทางตรงหรือทางอ้อม",
      "หากพบข้อมูลที่ไม่ถูกต้อง ข้อผิดพลาดของระบบ หรือมีข้อเสนอแนะในการปรับปรุง กรุณาแจ้งผู้พัฒนาผ่านช่องทาง Feedback เพื่อช่วยให้โครงการนี้มีความถูกต้องและมีประโยชน์ยิ่งขึ้น",
      "การใช้งาน TU Class Check ถือว่าผู้ใช้งานรับทราบและยอมรับข้อกำหนดข้างต้น",
    ],
    wait: (seconds: number) => `กรุณาอ่านอีก ${seconds} วินาที`,
    accept: "รับทราบและยอมรับ",
  } : {
    eyebrow: "BEFORE YOU CONTINUE",
    title: "Please read and acknowledge",
    intro: "Important information about the scope and responsibility of TU Class Check.",
    paragraphs: [
      "TU Class Check is an independent tool created only to help users find courses and plan schedules. It is not an official Thammasat University system.",
      "Although the developer aims to keep information accurate and current, course, class, exam, seat, registration, and other details may change without notice. Accuracy, completeness, and timeliness cannot be guaranteed.",
      "You are responsible for checking all information against official university systems and announcements before registration or any related decision.",
      "The developer is not responsible for losses, mistakes, incorrect registration, missed courses, timetable or exam clashes, or any direct or indirect effect arising from using or being unable to use this service.",
      "Please report incorrect information, system errors, or suggestions through Feedback so the project can be improved.",
      "By using TU Class Check, you acknowledge and accept these terms.",
    ],
    wait: (seconds: number) => `Please read for ${seconds} more second${seconds === 1 ? "" : "s"}`,
    accept: "I understand and agree",
  };

  return createPortal(
    <div className={styles.acknowledgementOverlay}>
      <section aria-describedby="acknowledgement-intro" aria-labelledby="acknowledgement-title" aria-modal="true" className={styles.acknowledgementDialog} role="alertdialog">
        <header className={styles.acknowledgementHeader}>
          <span aria-hidden="true"><ShieldCheck size={25} /></span>
          <div><small>{labels.eyebrow}</small><h2 id="acknowledgement-title">{labels.title}</h2><p id="acknowledgement-intro">{labels.intro}</p></div>
        </header>
        <div className={styles.acknowledgementBody}>{labels.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}</div>
        <footer className={styles.acknowledgementFooter}>
          <span aria-live="polite">{secondsLeft > 0 ? labels.wait(secondsLeft) : ""}</span>
          <button disabled={secondsLeft > 0} onClick={onAccept} ref={acceptButtonRef} type="button"><Check size={17} />{labels.accept}</button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
