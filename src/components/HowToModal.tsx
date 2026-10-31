"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, ArrowUpRight, BookOpen, Check, ChevronLeft, X } from "lucide-react";
import { MotionPresence, MotionTabList } from "./Motion";
import GuideVisual from "./GuideVisual";
import brandIcon from "./navbar-icon.png";
import { guideHref, quickGuideSteps } from "@/lib/how-to-guide";
import type { Language } from "@/lib/types";
import styles from "./HowToModal.module.css";

type HowToModalProps = {
  isOpen: boolean;
  language: Language;
  dontShowAgain: boolean;
  onDontShowAgainChange: (value: boolean) => void;
  onClose: () => void;
};

export default function HowToModal({ isOpen, language, dontShowAgain, onDontShowAgainChange, onClose }: HowToModalProps) {
  const [activeStep, setActiveStep] = useState(0);
  const dialogRef = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const th = language === "th";
  const steps = quickGuideSteps[language];
  const step = steps[activeStep];
  const last = activeStep === steps.length - 1;
  const close = () => { setActiveStep(0); onClose(); };
  const chooseStep = (index: number) => {
    setActiveStep(index);
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  };

  useEffect(() => { closeRef.current = onClose; }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const dialog = dialogRef.current;
    const background = Array.from(document.body.children)
      .filter((element): element is HTMLElement => element instanceof HTMLElement && !element.contains(dialog))
      .map((element) => ({ element, inert: element.inert }));
    for (const { element } of background) element.inert = true;
    dialog?.querySelector<HTMLButtonElement>("[data-guide-close]")?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") {
        event.preventDefault(); setActiveStep(0); closeRef.current();
      }
      if (event.key !== "Tab" || !dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>("*"))
        .filter((element) => element.tabIndex >= 0 && !element.hasAttribute("disabled") && !element.closest("[hidden], [inert], [aria-hidden='true']"));
      const first = focusable[0];
      const final = focusable.at(-1);
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault(); final?.focus();
      } else if (!event.shiftKey && (document.activeElement === final || !dialog.contains(document.activeElement))) {
        event.preventDefault(); first?.focus();
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previousOverflow;
      for (const { element, inert } of background) element.inert = inert;
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) previouslyFocused.focus();
    };
  }, [isOpen]);

  if (typeof document === "undefined") return null;
  return createPortal(<MotionPresence>{isOpen && <div className={styles.overlay} onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
    <section aria-describedby="how-to-intro" aria-labelledby="how-to-title" aria-modal="true" className={styles.dialog} lang={language} ref={dialogRef} role="dialog" tabIndex={-1}>
      <header className={styles.header}>
        <Image alt="" height={36} src={brandIcon} width={36} />
        <div className={styles.heading}><span>TU CLASS CHECK</span><h2 id="how-to-title">{th ? "เริ่มใช้งานใน 5 ขั้นตอน" : "How to use your planner"}</h2></div>
        <Link aria-label={th ? "เปิดคู่มือฉบับเต็ม" : "Open the full guide"} className={styles.fullGuideLink} href={guideHref(language)} onClick={close}>
          <BookOpen aria-hidden="true" size={17} /><span>{th ? "คู่มือฉบับเต็ม" : "Full guide"}</span><ArrowUpRight aria-hidden="true" size={14} />
        </Link>
        <button aria-label={th ? "ปิดคำแนะนำการใช้งาน" : "Close how-to guide"} className={styles.close} data-guide-close onClick={close} type="button"><X aria-hidden="true" size={20} /></button>
      </header>
      <MotionTabList as="nav" aria-label={th ? "ขั้นตอนการใช้งาน" : "Guide steps"} className={styles.steps} indicatorClassName={styles.stepIndicator} value={activeStep}>
        {steps.map(({ scene, label }, index) => <button aria-current={activeStep === index ? "step" : undefined} aria-label={`${th ? "ขั้นตอน" : "Step"} ${index + 1}: ${label}`} key={scene} onClick={() => chooseStep(index)} type="button"><span>{index + 1}</span><b>{label}</b></button>)}
      </MotionTabList>
      <div className={styles.body} ref={bodyRef}>
        <div className={styles.slide} key={step.scene}>
          <div className={styles.copy}>
            <div aria-atomic="true" aria-live="polite"><span className={styles.counter}>{th ? "ขั้นตอน" : "STEP"} {activeStep + 1} / {steps.length}</span><h3>{step.title}</h3></div>
            <p id="how-to-intro">{step.summary}</p>
            <ul>{step.points.map((point) => <li key={point}><Check aria-hidden="true" size={16} /><span>{point}</span></li>)}</ul>
            <Link className={styles.topicLink} href={guideHref(language, step.scene)} onClick={close}>{th ? "อ่านวิธีทำแบบละเอียด" : "See the detailed instructions"}<ArrowUpRight aria-hidden="true" size={15} /></Link>
          </div>
          <GuideVisual compact key={`${step.scene}-${language}`} language={language} scene={step.scene} />
        </div>
      </div>
      <footer className={styles.footer}>
        <label className={styles.preference}><input checked={dontShowAgain} onChange={(event) => onDontShowAgainChange(event.target.checked)} type="checkbox" /><span>{th ? "ไม่ต้องแสดงหน้านี้อีก" : "Don’t show this again"}</span></label>
        <div className={styles.actions}>
          <button aria-label={th ? "ขั้นตอนก่อนหน้า" : "Previous step"} className={styles.back} disabled={activeStep === 0} onClick={() => chooseStep(activeStep - 1)} type="button"><ChevronLeft aria-hidden="true" size={17} /><span>{th ? "ก่อนหน้า" : "Back"}</span></button>
          <button className={styles.next} onClick={() => last ? close() : chooseStep(activeStep + 1)} type="button">{last ? th ? "เริ่มวางแผน" : "Start planning" : th ? "ถัดไป" : "Next"}{last ? <Check aria-hidden="true" size={16} /> : <ArrowRight aria-hidden="true" size={16} />}</button>
        </div>
      </footer>
    </section>
  </div>}</MotionPresence>, document.body);
}
