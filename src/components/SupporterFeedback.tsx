"use client";

import { FormEvent, useEffect, useState } from "react";
import { Bug, HeartHandshake, Lightbulb, LoaderCircle, MessageSquareText, Send, ShieldAlert } from "lucide-react";
import type { DonorShoutout, FeedbackCategory } from "@/lib/content-types";
import type { Language } from "@/lib/types";
import styles from "./SupporterFeedback.module.css";

export function DonorShoutouts({ language, compact = false, shoutouts: suppliedShoutouts }: { language: Language; compact?: boolean; shoutouts?: DonorShoutout[] }) {
  const [loadedShoutouts, setLoadedShoutouts] = useState<DonorShoutout[]>([]);

  useEffect(() => {
    if (suppliedShoutouts) return;
    const controller = new AbortController();
    fetch("/api/public/donor-shoutouts", { signal: controller.signal })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Unavailable")))
      .then((body: { shoutouts?: DonorShoutout[] }) => setLoadedShoutouts(Array.isArray(body.shoutouts) ? body.shoutouts : []))
      .catch(() => undefined);
    return () => controller.abort();
  }, [suppliedShoutouts]);

  const shoutouts = suppliedShoutouts ?? loadedShoutouts;

  if (!shoutouts.length) return null;
  if (compact) {
    return (
      <section aria-labelledby="supporter-title-home" className={styles.supportersCompact}>
        <div className={styles.compactLead}>
          <span><HeartHandshake size={15} /></span>
          <div><small>{language === "th" ? "ผู้สนับสนุน" : "SUPPORTERS"}</small><strong id="supporter-title-home">{language === "th" ? "ขอบคุณที่ช่วยให้เว็บไปต่อ" : "Thanks for keeping us going"}</strong></div>
        </div>
        <div className={styles.compactRail}>{shoutouts.slice(0, 10).map((shoutout) => {
          const displayName = shoutout.isAnonymous && language === "th" ? "ไม่ประสงค์ออกนาม" : shoutout.displayName;
          return <article key={shoutout.id}>
            <strong>{displayName}</strong>
            {shoutout.donationAmount !== undefined && <b>฿{shoutout.donationAmount.toLocaleString(language === "th" ? "th-TH" : "en-US", { maximumFractionDigits: 2 })}</b>}
            {shoutout.message && <span>“{shoutout.message}”</span>}
          </article>;
        })}</div>
      </section>
    );
  }
  return (
    <section aria-labelledby="supporter-title" className={styles.supporters}>
      <header><span><HeartHandshake size={21} /></span><div><small>{language === "th" ? "ผู้ร่วมสนับสนุนโปรเจกต์" : "PROJECT SUPPORTERS"}</small><h2 id="supporter-title">{language === "th" ? "ขอบคุณที่ช่วยให้ TU Class Check ไปต่อ" : "Thank you for keeping TU Class Check going"}</h2><p>{language === "th" ? "ข้อความจากผู้สนับสนุนที่ช่วยให้เว็บนี้เปิดให้ทุกคนใช้งานได้ฟรี" : "Messages from the supporters helping keep this planner free for everyone."}</p></div></header>
      <div className={styles.supporterGrid}>{shoutouts.map((shoutout) => {
        const displayName = shoutout.isAnonymous && language === "th" ? "ผู้สนับสนุนไม่ประสงค์ออกนาม" : shoutout.displayName;
        return <article key={shoutout.id}>
          <small>{shoutout.donatedAt ? new Date(shoutout.donatedAt).toLocaleDateString(language === "th" ? "th-TH" : "en-GB", { year: "numeric", month: "short", day: "numeric" }) : language === "th" ? "ด้วยความขอบคุณ" : "WITH THANKS"}</small>
          <strong>{displayName}</strong>
          {shoutout.donationAmount !== undefined && <span>฿{shoutout.donationAmount.toLocaleString(language === "th" ? "th-TH" : "en-US", { maximumFractionDigits: 2 })}</span>}
          {shoutout.donationLabel && <span>{shoutout.donationLabel}</span>}
          {shoutout.message && <p>“{shoutout.message}”</p>}
        </article>;
      })}</div>
    </section>
  );
}

const FEEDBACK_COOLDOWN_MS = 30_000;
const COOLDOWN_KEY = "tu-class-check:feedback-cooldown";

export function FeedbackForm({ language, initialCategory = "bug" }: { language: Language; initialCategory?: FeedbackCategory }) {
  const [category, setCategory] = useState<FeedbackCategory>(initialCategory);
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [website, setWebsite] = useState("");
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<"" | "success" | "error" | "rate">("");
  const [cooldown, setCooldown] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    try {
      const remaining = Number(localStorage.getItem(COOLDOWN_KEY) || 0) + FEEDBACK_COOLDOWN_MS - Date.now();
      if (remaining > 0) {
        queueMicrotask(() => setCooldown(true));
        timer = window.setTimeout(() => setCooldown(false), remaining);
      }
    } catch {}
    return () => { if (timer) window.clearTimeout(timer); };
  }, []);

  const copy = language === "th" ? {
    eyebrow: "ส่งตรงถึงทีมพัฒนา",
    title: "แจ้งปัญหาและเสนอแนะ",
    intro: "ข้อความจะถูกส่งผ่านระบบของ TU Class Check ไปยัง Discord ของผู้พัฒนา โดยไม่ต้องสร้างบัญชี",
    category: "ประเภท",
    categories: { bug: "ปัญหาการใช้งาน", suggestion: "ข้อเสนอแนะ", "course-data": "ข้อมูลรายวิชา", other: "อื่น ๆ" },
    message: "รายละเอียด",
    placeholder: "เล่าให้เราฟังว่าเกิดอะไรขึ้น หรืออยากให้ปรับปรุงส่วนไหน…",
    contact: "ช่องทางติดต่อกลับ (ไม่บังคับ)",
    contactPlaceholder: "อีเมล หรือช่องทางที่สะดวก",
    warning: "อย่าส่งรหัสผ่าน ข้อมูลการชำระเงิน หรือข้อมูลส่วนบุคคลที่ละเอียดอ่อน",
    send: "ส่งความคิดเห็น",
    sending: "กำลังส่ง…",
    success: "ส่งความคิดเห็นแล้ว ขอบคุณที่ช่วยให้ระบบดีขึ้น",
    error: "ยังส่งไม่ได้ในขณะนี้ ข้อความของคุณยังอยู่ครบ กรุณาลองอีกครั้ง",
    rate: "ส่งถี่เกินไป กรุณารอสักครู่แล้วลองอีกครั้ง",
    cooldown: "กรุณารอสักครู่ก่อนส่งอีกครั้ง",
  } : {
    eyebrow: "DIRECT TO THE DEVELOPER",
    title: "Share feedback",
    intro: "Your message is sent through TU Class Check to the developer’s Discord. No account is required.",
    category: "Category",
    categories: { bug: "Bug", suggestion: "Suggestion", "course-data": "Course data", other: "Other" },
    message: "Message",
    placeholder: "Tell us what happened or what would make the planner more useful…",
    contact: "Contact (optional)",
    contactPlaceholder: "Email or another convenient contact",
    warning: "Do not submit passwords, payment data, or sensitive personal information.",
    send: "Send feedback",
    sending: "Sending…",
    success: "Feedback sent. Thank you for helping improve the planner.",
    error: "Feedback could not be sent yet. Your message is preserved; please try again.",
    rate: "Too many submissions. Wait a little and try again.",
    cooldown: "Please wait a moment before sending again.",
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending || cooldown) return;
    setSending(true);
    setStatus("");
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, message, contact: contact || undefined, page: window.location.pathname, website, startedAt }),
      });
      if (!response.ok) {
        setStatus(response.status === 429 ? "rate" : "error");
        return;
      }
      setStatus("success");
      setMessage("");
      setContact("");
      setWebsite("");
      setStartedAt(Date.now());
      setCooldown(true);
      try { localStorage.setItem(COOLDOWN_KEY, String(Date.now())); } catch {}
      window.setTimeout(() => setCooldown(false), FEEDBACK_COOLDOWN_MS);
    } catch {
      setStatus("error");
    } finally {
      setSending(false);
    }
  }

  const categoryIcons = { bug: <Bug size={15} />, suggestion: <Lightbulb size={15} />, "course-data": <MessageSquareText size={15} />, other: <MessageSquareText size={15} /> };

  return (
    <section className={styles.feedback} id="feedback">
      <div className={styles.feedbackIntro}><small>{copy.eyebrow}</small><h2>{copy.title}</h2><p>{copy.intro}</p><div><ShieldAlert size={17} /><span>{copy.warning}</span></div></div>
      <form onSubmit={submit}>
        <fieldset><legend>{copy.category}</legend><div className={styles.categories}>{(["bug", "suggestion", "course-data", "other"] as FeedbackCategory[]).map((value) => <label className={category === value ? styles.activeCategory : ""} key={value}><input checked={category === value} name="feedback-category" onChange={() => setCategory(value)} type="radio" value={value} />{categoryIcons[value]}<span>{copy.categories[value]}</span></label>)}</div></fieldset>
        <label>{copy.message}<textarea aria-label={copy.message} maxLength={2000} minLength={10} onChange={(event) => setMessage(event.target.value)} placeholder={copy.placeholder} required rows={6} value={message} /><small>{message.length}/2,000</small></label>
        <label>{copy.contact}<input aria-label={copy.contact} maxLength={200} onChange={(event) => setContact(event.target.value)} placeholder={copy.contactPlaceholder} value={contact} /></label>
        <label aria-hidden="true" className={styles.honeypot}>Website<input autoComplete="off" onChange={(event) => setWebsite(event.target.value)} tabIndex={-1} value={website} /></label>
        <div aria-live="polite" className={styles.feedbackStatus}>{status && <span className={status === "success" ? styles.statusSuccess : styles.statusError}>{status === "success" ? copy.success : status === "rate" ? copy.rate : copy.error}</span>}{!status && cooldown && <span>{copy.cooldown}</span>}</div>
        <button disabled={sending || cooldown || message.trim().length < 10} type="submit">{sending ? <LoaderCircle className={styles.spinner} size={17} /> : <Send size={17} />}{sending ? copy.sending : copy.send}</button>
      </form>
    </section>
  );
}
