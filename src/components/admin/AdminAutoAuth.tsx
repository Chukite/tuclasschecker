"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, LoaderCircle, LogIn, ShieldCheck } from "lucide-react";
import { createAdminJwt, getCurrentUser, MIN_PASSWORD_LENGTH, signIn, signOut } from "@/lib/appwrite";
import styles from "./Admin.module.css";

async function authorizeCurrentSession(accessArea: string) {
  const token = await createAdminJwt();
  const response = await fetch("/api/admin/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jwt: token.jwt }),
  });
  if (!response.ok) throw new Error("This account is not authorized for " + accessArea + ".");
}

type AdminAutoAuthProps = {
  destination?: "/admin" | "/stastic";
};

export default function AdminAutoAuth({ destination = "/admin" }: AdminAutoAuthProps) {
  const successDestination = destination === "/stastic" ? "/stastic" : "/admin";
  const accessArea = successDestination === "/stastic" ? "website statistics" : "the content desk";
  const loginTitle = successDestination === "/stastic" ? "Statistics sign in" : "Administrator sign in";
  const loginButton = successDestination === "/stastic" ? "Sign in to website statistics" : "Sign in to content desk";
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [currentAccount, setCurrentAccount] = useState("");
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function authorize() {
      try {
        const user = await getCurrentUser();
        if (!active) return;
        if (!user) return;
        setCurrentAccount(user.email);
        await authorizeCurrentSession(accessArea);
        window.location.replace(successDestination);
      } catch (authorizationError) {
        if (active) setError(authorizationError instanceof Error ? authorizationError.message : "Administrator access is unavailable.");
      } finally {
        if (active) setChecking(false);
      }
    }
    void authorize();
    return () => { active = false; };
  }, [accessArea, successDestination]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (currentAccount) await signOut();
      await signIn(email.trim(), password);
      await authorizeCurrentSession(accessArea);
      window.location.replace(successDestination);
    } catch {
      await signOut().catch(() => undefined);
      setCurrentAccount("");
      setPassword("");
      setError("The email or password is incorrect, or this account is not authorized for " + accessArea + ".");
    } finally {
      setBusy(false);
    }
  }

  async function clearCurrentAccount() {
    if (busy) return;
    setBusy(true);
    try {
      await signOut();
      setCurrentAccount("");
      setError("");
    } catch {
      setError("Unable to sign out the current account. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.loginShell}>
      <Link className={styles.backLink} href="/"><ArrowLeft size={15} />Public site</Link>
      <section className={styles.loginCard}>
        <span className={styles.adminMark}><ShieldCheck size={23} /></span>
        <small>SECURE ADMIN ACCESS</small>
        <h1>{checking ? "Checking administrator access" : loginTitle}</h1>
        {checking ? (
          <p><LoaderCircle className={styles.spinner} size={18} /> Checking your current TU Class Check session…</p>
        ) : (
          <>
            <p>Use the verified Appwrite account authorized in the server configuration. This page remains available during update mode.</p>
            {currentAccount && <div className={styles.currentSession}><span>CURRENT ACCOUNT</span><strong>{currentAccount}</strong><button disabled={busy} onClick={() => void clearCurrentAccount()} type="button">Use another account</button></div>}
            {error && <div className={styles.formError} role="alert">{error}</div>}
            <form onSubmit={submit}>
              <label htmlFor="admin-email">Email<input autoComplete="username" disabled={busy} id="admin-email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} /></label>
              <label htmlFor="admin-password">Password<input autoComplete="current-password" disabled={busy} id="admin-password" minLength={MIN_PASSWORD_LENGTH} onChange={(event) => setPassword(event.target.value)} required type="password" value={password} /></label>
              <button disabled={busy} type="submit">{busy ? <LoaderCircle className={styles.spinner} size={17} /> : <LogIn size={17} />}{loginButton}</button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
