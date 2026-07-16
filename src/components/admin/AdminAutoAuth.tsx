"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LoaderCircle, ShieldCheck } from "lucide-react";
import { createAdminJwt, getCurrentUser } from "@/lib/appwrite";
import styles from "./Admin.module.css";

export default function AdminAutoAuth() {
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function authorize() {
      try {
        const user = await getCurrentUser();
        if (!user) {
          window.location.replace("/?admin=login");
          return;
        }
        const token = await createAdminJwt();
        const response = await fetch("/api/admin/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jwt: token.jwt }),
        });
        if (!response.ok) throw new Error("This signed-in account is not authorized as an administrator.");
        window.location.replace("/admin");
      } catch (authorizationError) {
        if (active) setError(authorizationError instanceof Error ? authorizationError.message : "Admin access is unavailable.");
      }
    }
    void authorize();
    return () => { active = false; };
  }, []);

  return (
    <main className={styles.loginShell}>
      <section className={styles.loginCard}>
        <span className={styles.adminMark}><ShieldCheck size={23} /></span>
        <small>SECURE CONTENT DESK</small>
        <h1>Checking administrator access</h1>
        {!error ? <p><LoaderCircle className={styles.spinner} size={18} /> Using your current TU Class Check session…</p> : <><div className={styles.formError} role="alert">{error}</div><Link className={styles.verificationLink} href="/">Return to TU Class Check</Link></>}
      </section>
    </main>
  );
}
