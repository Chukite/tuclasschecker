"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ArrowUpRight, Check, FileText, ShieldCheck } from "lucide-react";
import type { Language } from "@/lib/types";
import { MotionPresence } from "@/components/Motion";
import styles from "./Planner.module.css";

type AcknowledgementModalProps = {
  isOpen: boolean;
  language: Language;
  onAccept: () => void;
};

const WAIT_SECONDS = 5;

export default function AcknowledgementModal({ isOpen, language, onAccept }: AcknowledgementModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(WAIT_SECONDS);
  const [hasAgreed, setHasAgreed] = useState(false);
  const [wasOpen, setWasOpen] = useState(isOpen);
  const dialogRef = useRef<HTMLElement>(null);
  const termsLinkRef = useRef<HTMLAnchorElement>(null);
  const checkboxRef = useRef<HTMLInputElement>(null);

  if (wasOpen !== isOpen) {
    setWasOpen(isOpen);
    setSecondsLeft(WAIT_SECONDS);
    setHasAgreed(false);
  }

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
    if (!isOpen) return;
    const dialog = dialogRef.current;
    termsLinkRef.current?.focus();
    if (!dialog) return;

    const trapFocus = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])',
      ));
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", trapFocus, true);
    return () => document.removeEventListener("keydown", trapFocus, true);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && secondsLeft === 0) checkboxRef.current?.focus();
  }, [isOpen, secondsLeft]);

  if (typeof document === "undefined") return null;

  const labels = language === "th" ? {
    eyebrow: "ก่อนเริ่มใช้งาน",
    title: "ข้อกำหนดและความเป็นส่วนตัว",
    intro: "โปรดอ่านข้อมูลสำคัญและเอกสารนโยบายก่อนใช้ TU Class Check",
    documentsTitle: "เอกสารสำหรับผู้ใช้",
    terms: "ข้อกำหนดการใช้งาน",
    termsHint: "ขอบเขตบริการและความรับผิดชอบ",
    privacy: "นโยบายความเป็นส่วนตัว",
    privacyHint: "ข้อมูลที่เก็บและวิธีใช้งาน",
    summaryTitle: "ข้อมูลสำคัญ",
    paragraphs: [
      "TU Class Check เป็นโครงการที่พัฒนาขึ้นเพื่อช่วยอำนวยความสะดวกในการค้นหารายวิชาและวางแผนตารางเรียนเท่านั้น ไม่ใช่ระบบอย่างเป็นทางการของมหาวิทยาลัยธรรมศาสตร์",
      "แม้ว่าผู้พัฒนาจะพยายามตรวจสอบและอัปเดตข้อมูลให้ถูกต้องอยู่เสมอ แต่ไม่สามารถรับประกันได้ว่าข้อมูลทั้งหมดจะถูกต้อง ครบถ้วน หรือเป็นปัจจุบันตลอดเวลา เนื่องจากข้อมูลรายวิชา ตารางเรียน ตารางสอบ จำนวนที่นั่ง เงื่อนไขการลงทะเบียน หรือรายละเอียดอื่น ๆ อาจมีการเปลี่ยนแปลงได้โดยมหาวิทยาลัยโดยไม่แจ้งให้ทราบล่วงหน้า",
      "ผู้ใช้งานมีหน้าที่ตรวจสอบข้อมูลทั้งหมดกับระบบและประกาศอย่างเป็นทางการของมหาวิทยาลัยก่อนดำเนินการลงทะเบียนหรือใช้ข้อมูลเพื่อประกอบการตัดสินใจทุกครั้ง",
      "ผู้พัฒนาไม่รับผิดชอบต่อความเสียหาย ความผิดพลาด การลงทะเบียนผิดพลาด การพลาดรายวิชา การชนกันของตารางเรียนหรือการสอบ รวมถึงผลกระทบใด ๆ ที่เกิดจากการใช้หรือการไม่สามารถใช้บริการนี้ ไม่ว่าทางตรงหรือทางอ้อม",
      "หากพบข้อมูลที่ไม่ถูกต้อง ข้อผิดพลาดของระบบ หรือมีข้อเสนอแนะในการปรับปรุง กรุณาแจ้งผู้พัฒนาผ่านช่องทาง Feedback เพื่อช่วยให้โครงการนี้มีความถูกต้องและมีประโยชน์ยิ่งขึ้น",
    ],
    wait: (seconds: number) => `กรุณาอ่านอีก ${seconds} วินาที`,
    agreement: "ฉันได้อ่านข้อกำหนดการใช้งานและนโยบายความเป็นส่วนตัว และยอมรับเพื่อดำเนินการต่อ",
    accept: "ยอมรับและดำเนินการต่อ",
  } : {
    eyebrow: "BEFORE YOU CONTINUE",
    title: "Terms & privacy",
    intro: "Review this important information and the linked policies before using TU Class Check.",
    documentsTitle: "Policies to review",
    terms: "Terms of Service",
    termsHint: "Service scope and responsibilities",
    privacy: "Privacy Policy",
    privacyHint: "What data is collected and how it is used",
    summaryTitle: "Important information",
    paragraphs: [
      "TU Class Check is an independent tool created only to help users find courses and plan schedules. It is not an official Thammasat University system.",
      "Although the developer aims to keep information accurate and current, course, class, exam, seat, registration, and other details may change without notice. Accuracy, completeness, and timeliness cannot be guaranteed.",
      "You are responsible for checking all information against official university systems and announcements before registration or any related decision.",
      "The developer is not responsible for losses, mistakes, incorrect registration, missed courses, timetable or exam clashes, or any direct or indirect effect arising from using or being unable to use this service.",
      "Please report incorrect information, system errors, or suggestions through Feedback so the project can be improved.",
    ],
    wait: (seconds: number) => `Please read for ${seconds} more second${seconds === 1 ? "" : "s"}`,
    agreement: "I have read the Terms of Service and Privacy Policy and agree to continue.",
    accept: "Agree and continue",
  };

  return createPortal(
    <MotionPresence>{isOpen && <div className={styles.acknowledgementOverlay}>
      <section aria-describedby="acknowledgement-intro" aria-labelledby="acknowledgement-title" aria-modal="true" className={styles.acknowledgementDialog} ref={dialogRef} role="alertdialog">
        <header className={styles.acknowledgementHeader}>
          <span aria-hidden="true"><ShieldCheck size={25} /></span>
          <div><small>{labels.eyebrow}</small><h2 id="acknowledgement-title">{labels.title}</h2><p id="acknowledgement-intro">{labels.intro}</p></div>
        </header>
        <div className={styles.acknowledgementBody}>
          <section aria-labelledby="acknowledgement-documents-title" className={styles.acknowledgementDocuments}>
            <div className={styles.acknowledgementDocumentsHeading}>
              <div><h3 id="acknowledgement-documents-title">{labels.documentsTitle}</h3></div>
            </div>
            <nav aria-label={labels.documentsTitle} className={styles.acknowledgementDocumentLinks}>
              <Link className={styles.acknowledgementDocumentLink} href="/terms" prefetch={false} ref={termsLinkRef} rel="noreferrer" target="_blank">
                <FileText aria-hidden="true" size={19} />
                <span><strong>{labels.terms}</strong><small>{labels.termsHint}</small></span>
                <ArrowUpRight aria-hidden="true" size={15} />
              </Link>
              <Link className={styles.acknowledgementDocumentLink} href="/privacy" prefetch={false} rel="noreferrer" target="_blank">
                <ShieldCheck aria-hidden="true" size={19} />
                <span><strong>{labels.privacy}</strong><small>{labels.privacyHint}</small></span>
                <ArrowUpRight aria-hidden="true" size={15} />
              </Link>
            </nav>
          </section>
          <section aria-labelledby="acknowledgement-summary-title" className={styles.acknowledgementSummary}>
            <h3 id="acknowledgement-summary-title">{labels.summaryTitle}</h3>
            <ol>{labels.paragraphs.map((paragraph, index) => <li key={paragraph}>
              <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span><p>{paragraph}</p>
            </li>)}</ol>
          </section>
        </div>
        <footer className={styles.acknowledgementFooter}>
          <div className={styles.acknowledgementConsent}>
            {secondsLeft > 0 && <span aria-live="polite" className={styles.acknowledgementCountdown} role="status">
              <i aria-hidden="true" />{labels.wait(secondsLeft)}
            </span>}
            <label className={styles.acknowledgementCheckbox} data-disabled={secondsLeft > 0}>
              <input checked={hasAgreed} disabled={secondsLeft > 0} onChange={(event) => setHasAgreed(event.target.checked)} ref={checkboxRef} type="checkbox" />
              <span>{labels.agreement}</span>
            </label>
          </div>
          <button disabled={secondsLeft > 0 || !hasAgreed} onClick={onAccept} type="button"><Check aria-hidden="true" size={17} />{labels.accept}</button>
        </footer>
      </section>
    </div>}</MotionPresence>,
    document.body,
  );
}
