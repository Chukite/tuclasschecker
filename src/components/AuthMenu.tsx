"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { Cloud, LoaderCircle, LogIn, LogOut, UserRound, X } from "lucide-react";
import {
  isAppwriteConfigured,
  signIn,
  signOut,
  signUp,
  type AuthUser,
} from "@/lib/appwrite";
import type { Language } from "@/lib/types";
import styles from "./Planner.module.css";

type AuthMenuProps = {
  language: Language;
  user: AuthUser | null;
  isLoading: boolean;
  onAuthenticated: (user: AuthUser) => Promise<void>;
  onSignedOut: (userId: string) => void;
};

export default function AuthMenu({ language, user, isLoading, onAuthenticated, onSignedOut }: AuthMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isOpen]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");
    try {
      const nextUser = mode === "login"
        ? await signIn(email.trim(), password)
        : await signUp(email.trim(), password);
      await onAuthenticated(nextUser);
      setPassword("");
      setIsOpen(false);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Authentication failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function logout() {
    setIsSubmitting(true);
    setError("");
    try {
      await signOut();
      onSignedOut(user?.$id || "");
      setIsOpen(false);
    } catch (logoutError) {
      setError(logoutError instanceof Error ? logoutError.message : "Sign out failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  const labels = language === "th" ? {
    login: "เข้าสู่ระบบ",
    signup: "สร้างบัญชี",
    titleLogin: "เข้าสู่ระบบเพื่อซิงก์ตาราง",
    titleSignup: "สร้างบัญชีเพื่อเก็บตาราง",
    hint: "ไม่จำเป็นต้องเข้าสู่ระบบ คุณยังใช้และบันทึกตารางในเครื่องนี้ได้ตามปกติ",
    email: "อีเมล",
    password: "รหัสผ่าน",
    switchLogin: "มีบัญชีแล้ว? เข้าสู่ระบบ",
    switchSignup: "ยังไม่มีบัญชี? สร้างบัญชี",
    forgotPassword: "ลืมรหัสผ่าน? ติดต่อผู้พัฒนา",
    cloud: "ซิงก์ข้ามอุปกรณ์",
    logout: "ออกจากระบบ",
    config: "ยังไม่ได้ตั้งค่า Appwrite สำหรับการเข้าสู่ระบบ",
  } : {
    login: "Log in",
    signup: "Create account",
    titleLogin: "Log in to sync your schedule",
    titleSignup: "Create an account to save your schedule",
    hint: "Login is optional. You can keep using the planner and save on this device without an account.",
    email: "Email",
    password: "Password",
    switchLogin: "Already have an account? Log in",
    switchSignup: "New here? Create an account",
    forgotPassword: "Forgot your password? Contact the developer",
    cloud: "Sync across devices",
    logout: "Log out",
    config: "Appwrite login has not been configured yet",
  };

  return (
    <>
      <button
        className={styles.authTrigger}
        disabled={isLoading}
        onClick={() => setIsOpen(true)}
        type="button"
      >
        {isLoading ? <LoaderCircle className={styles.spinner} size={16} /> : user ? <Cloud size={16} /> : <UserRound size={16} />}
        <span>{user ? user.email : labels.login}</span>
      </button>

      {isOpen && typeof document !== "undefined" && createPortal(
        <div className={styles.authOverlay} onMouseDown={(event) => {
          if (event.target === event.currentTarget) setIsOpen(false);
        }}>
          <div aria-labelledby="auth-title" aria-modal="true" className={styles.authDialog} ref={dialogRef} role="dialog">
            <button aria-label="Close" className={styles.authClose} onClick={() => setIsOpen(false)} type="button"><X size={18} /></button>
            <span className={styles.authIcon}><Cloud size={24} /></span>

            {user ? (
              <div className={styles.authAccount}>
                <h2 id="auth-title">{labels.cloud}</h2>
                <p>{user.email}</p>
                {error && <div className={styles.authError}>{error}</div>}
                <button disabled={isSubmitting} onClick={logout} type="button">
                  {isSubmitting ? <LoaderCircle className={styles.spinner} size={17} /> : <LogOut size={17} />}
                  {labels.logout}
                </button>
              </div>
            ) : (
              <form className={styles.authForm} onSubmit={submit}>
                <h2 id="auth-title">{mode === "login" ? labels.titleLogin : labels.titleSignup}</h2>
                <p>{labels.hint}</p>
                {!isAppwriteConfigured && <div className={styles.authError}>{labels.config}</div>}
                {error && <div className={styles.authError}>{error}</div>}
                <label>{labels.email}<input autoComplete="email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} /></label>
                <label>{labels.password}<input autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} onChange={(event) => setPassword(event.target.value)} required type="password" value={password} /></label>
                <button disabled={isSubmitting || !isAppwriteConfigured} type="submit">
                  {isSubmitting ? <LoaderCircle className={styles.spinner} size={17} /> : <LogIn size={17} />}
                  {mode === "login" ? labels.login : labels.signup}
                </button>
                <button className={styles.authSwitch} onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); }} type="button">
                  {mode === "login" ? labels.switchSignup : labels.switchLogin}
                </button>
                {mode === "login" && <Link className={styles.authForgot} href="/credit#bug-report" onClick={() => setIsOpen(false)}>{labels.forgotPassword}</Link>}
              </form>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
