"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, CircleAlert, LoaderCircle, MailCheck } from "lucide-react";
import { confirmEmailVerification, sendEmailVerification } from "@/lib/appwrite";
import styles from "./verify-email.module.css";

export default function VerifyEmailPage() {
  const [state, setState] = useState<"checking" | "success" | "error" | "resent">("checking");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const userId = params.get("userId");
    const secret = params.get("secret");
    if (!userId || !secret) {
      queueMicrotask(() => setState("error"));
      return;
    }
    confirmEmailVerification(userId, secret).then(
      () => setState("success"),
      () => setState("error"),
    );
  }, []);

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
    <main className={styles.shell}>
      <section className={styles.card}>
        <span className={styles.mark}>TU</span>
        {state === "checking" ? <LoaderCircle className={styles.spinner} size={32} /> : state === "success" ? <BadgeCheck size={34} /> : state === "resent" ? <MailCheck size={34} /> : <CircleAlert size={34} />}
        <h1>{state === "checking" ? "กำลังยืนยันอีเมล" : state === "success" ? "ยืนยันอีเมลแล้ว" : state === "resent" ? "ส่งอีเมลอีกครั้งแล้ว" : "ไม่สามารถยืนยันอีเมลได้"}</h1>
        <p>{state === "checking" ? "Please keep this page open." : state === "success" ? "Email verified. You can safely return to TU Class Check." : state === "resent" ? "Check your inbox and spam folder for a fresh verification link." : "The link may be invalid or expired. Sign in, then request a new link."}</p>
        <div className={styles.actions}>
          <Link href="/">กลับไป TU Class Check</Link>
          {(state === "error" || state === "resent") && <button disabled={busy} onClick={resend} type="button">{busy ? "กำลังส่ง…" : "ส่งลิงก์ใหม่"}</button>}
        </div>
      </section>
    </main>
  );
}
