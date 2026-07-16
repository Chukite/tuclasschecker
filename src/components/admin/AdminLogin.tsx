"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, LoaderCircle, ShieldCheck } from "lucide-react";
import { createAdminJwt, getCurrentUser, signIn, signOut, type AuthUser } from "@/lib/appwrite";
import styles from "./Admin.module.css";

export default function AdminLogin() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(() => { if (active) setLoading(false); }, 5_000);
    getCurrentUser().then(
      (user) => { if (active) setCurrentUser(user); },
      () => { if (active) setCurrentUser(null); },
    ).finally(() => { if (active) setLoading(false); });
    return () => { active = false; window.clearTimeout(timeout); };
  }, []);

  async function exchangeSession() {
    const token = await createAdminJwt();
    const response = await fetch("/api/admin/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jwt: token.jwt }),
    });
    if (!response.ok) throw new Error("Access unavailable. Confirm that this account is verified and authorized.");
    window.location.assign("/admin");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      if (!currentUser || currentUser.email.trim().toLowerCase() !== email.trim().toLowerCase()) {
        if (currentUser) await signOut();
        await signIn(email.trim(), password);
      }
      await exchangeSession();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Access unavailable.");
      setLoading(false);
    }
  }

  return (
    <main className={styles.loginShell}>
      <Link className={styles.backLink} href="/"><ArrowLeft size={16} />TU Class Check</Link>
      <section className={styles.loginCard}>
        <span className={styles.adminMark}><ShieldCheck size={23} /></span>
        <small>RESTRICTED CONTENT DESK</small>
        <h1>Administrator sign in</h1>
        <p>Access requires an active Appwrite session, a verified email, and the server-side administrator allowlist.</p>
        {currentUser && !loading ? (
          <div className={styles.currentSession}>
            <span>Current Appwrite session</span>
            <strong>{currentUser.email}</strong>
            <button onClick={() => { setLoading(true); setError(""); exchangeSession().catch((sessionError) => { setError(sessionError instanceof Error ? sessionError.message : "Access unavailable."); setLoading(false); }); }} type="button">
              <KeyRound size={16} />Continue securely
            </button>
          </div>
        ) : null}
        <form onSubmit={submit}>
          <label>Email<input autoComplete="email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} /></label>
          <label>Password<input autoComplete="current-password" minLength={8} onChange={(event) => setPassword(event.target.value)} required type="password" value={password} /></label>
          {error && <div aria-live="assertive" className={styles.formError} role="alert">{error}</div>}
          {error && <Link className={styles.verificationLink} href="/verify-email">Request or complete email verification</Link>}
          <button disabled={loading} type="submit">{loading ? <LoaderCircle className={styles.spinner} size={17} /> : <KeyRound size={17} />}{loading ? "Checking…" : "Sign in and verify"}</button>
        </form>
      </section>
    </main>
  );
}
