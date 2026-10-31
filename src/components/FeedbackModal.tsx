"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import type { FeedbackCategory } from "@/lib/content-types";
import { FeedbackForm } from "./SupporterFeedback";
import { MotionPresence } from "@/components/Motion";
import type { Language } from "@/lib/types";
import styles from "./SupporterFeedback.module.css";

export default function FeedbackModal({ isOpen = true, language, onClose, initialCategory = "bug" }: { isOpen?: boolean; language: Language; onClose: () => void; initialCategory?: FeedbackCategory }) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = window.requestAnimationFrame(() => dialogRef.current?.querySelector<HTMLElement>("textarea")?.focus());
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab" || !dialogRef.current) return;
      const controls = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [href]'));
      if (!controls.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <MotionPresence>{isOpen && <div className={styles.feedbackModalBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div aria-label={language === "th" ? "แจ้งปัญหาและเสนอแนะ" : "Report a bug or send feedback"} aria-modal="true" className={styles.feedbackModal} ref={dialogRef} role="dialog">
        <button aria-label={language === "th" ? "ปิด" : "Close"} className={styles.feedbackModalClose} onClick={onClose} type="button"><X size={18} /></button>
        <FeedbackForm initialCategory={initialCategory} language={language} />
      </div>
    </div>}</MotionPresence>,
    document.body,
  );
}
