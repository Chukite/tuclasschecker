"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, CircleAlert, LoaderCircle, MailCheck } from "lucide-react";
import { confirmEmailVerification, getCurrentUser, sendEmailVerification } from "@/lib/appwrite";
import { consumeAuthCallbackFragment, type AuthCallbackCredentials } from "@/lib/auth-callback";
import SiteNavbar from "@/components/SiteNavbar";
import ThemeToggle from "@/components/ThemeToggle";
import navbarStyles from "@/components/SiteNavbar.module.css";
import styles from "./verify-email.module.css";

export default function VerifyEmailPage() {
  const [state, setState] = useState<"checking" | "ready" | "success" | "error" | "resent">("checking");
  const [credentials, setCredentials] = useState<AuthCallbackCredentials | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const callback = consumeAuthCallbackFragment();
    if (!callback) {
      queueMicrotask(() => setState("error"));
      return () => { active = false; };
    }

    getCurrentUser({ allowUnverified: true }).then(
      (user) => {
        if (!active) return;
        if (!user || user.$id !== callback.userId) {
          setState("error");
          return;
        }
        setCredentials(callback);
        setState("ready");
      },
      () => { if (active) setState("error"); },
    );
    return () => { active = false; };
  }, []);

  async function confirm() {
    if (busy || !credentials) return;
    setBusy(true);
    try {
      await confirmEmailVerification(credentials.userId, credentials.secret);
      setCredentials(null);
      setState("success");
    } catch {
      setCredentials(null);
      setState("error");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (busy) return;
    setBusy(true);
    try {
      await sendEmailVerification();
      setState("resent");
    } catch {
      setState("error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SiteNavbar language="th">
        <div className={navbarStyles.headerActions}><ThemeToggle language="th" /></div>
      </SiteNavbar>
      <main className={styles.shell}>
      <section className={styles.card}>
        <span className={styles.mark}>TU</span>
        {state === "checking" ? <LoaderCircle className={styles.spinner} size={32} /> : state === "success" ? <BadgeCheck size={34} /> : state === "resent" ? <MailCheck size={34} /> : state === "ready" ? <MailCheck size={34} /> : <CircleAlert size={34} />}
        <h1>{state === "checking" ? "กำลังตรวจสอบลิงก์" : state === "ready" ? "ยืนยันว่าเป็นอีเมลของคุณ" : state === "success" ? "ยืนยันอีเมลแล้ว" : state === "resent" ? "ส่งอีเมลอีกครั้งแล้ว" : "ไม่สามารถยืนยันอีเมลได้"}</h1>
        <p>{state === "checking" ? "Please keep this page open." : state === "ready" ? "For your security, verification only continues after you confirm this action." : state === "success" ? "Email verified. You can safely return to TU Class Check." : state === "resent" ? "Check your inbox and spam folder for a fresh verification link." : "The link may be invalid, expired, or opened without the matching signed-in account."}</p>
        <div className={styles.actions}>
          <Link href="/">กลับไป TU Class Check</Link>
          {state === "ready" && <button disabled={busy} onClick={confirm} type="button">{busy ? "กำลังยืนยัน…" : "ยืนยันอีเมล"}</button>}
          {(state === "error" || state === "resent") && <button disabled={busy} onClick={resend} type="button">{busy ? "กำลังส่ง…" : "ส่งลิงก์ใหม่"}</button>}
        </div>
      </section>
      </main>
    </>
  );
}
