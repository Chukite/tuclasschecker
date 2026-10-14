"use client";

import { FormEvent, Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, KeyRound, Languages, LoaderCircle } from "lucide-react";
import {
  confirmPasswordRecovery,
  getPasswordRecoveryErrorKind,
  isAppwriteConfigured,
  MIN_PASSWORD_LENGTH,
} from "@/lib/appwrite";
import { consumeAuthCallbackFragment, type AuthCallbackCredentials } from "@/lib/auth-callback";
import type { Language } from "@/lib/types";
import SiteNavbar from "@/components/SiteNavbar";
import styles from "@/components/Planner.module.css";

const copy = {
  th: {
    title: "ตั้งรหัสผ่านใหม่",
    description: "ตั้งรหัสผ่านใหม่สำหรับบัญชี TUclasscheck ของคุณ",
    newPassword: "รหัสผ่านใหม่",
    confirmPassword: "ยืนยันรหัสผ่านใหม่",
    passwordHint: `รหัสผ่านต้องมีอย่างน้อย ${MIN_PASSWORD_LENGTH} ตัวอักษร`,
    passwordTooShort: `รหัสผ่านต้องมีอย่างน้อย ${MIN_PASSWORD_LENGTH} ตัวอักษร`,
    passwordsDoNotMatch: "รหัสผ่านไม่ตรงกัน",
    invalidLink: "ลิงก์ตั้งรหัสผ่านใหม่ไม่ถูกต้องหรือหมดอายุแล้ว",
    passwordUpdated: "อัปเดตรหัสผ่านสำเร็จแล้ว",
    successHint: "คุณสามารถเข้าสู่ระบบด้วยรหัสผ่านใหม่ได้แล้ว",
    submit: "ตั้งรหัสผ่านใหม่",
    submitting: "กำลังอัปเดต...",
    returnToApp: "กลับไป TUclasscheck",
    configuration: "ยังไม่ได้ตั้งค่า Appwrite สำหรับการกู้คืนรหัสผ่าน",
    network: "ไม่สามารถเชื่อมต่อบริการกู้คืนรหัสผ่านได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง",
    passwordRejected: "รหัสผ่านนี้ไม่ผ่านข้อกำหนดด้านความปลอดภัย กรุณาเลือกรหัสผ่านอื่น",
    genericFailure: "ไม่สามารถตั้งรหัสผ่านใหม่ได้ กรุณาขอลิงก์ใหม่แล้วลองอีกครั้ง",
    switchLanguage: "Switch to English",
    loading: "กำลังโหลด...",
  },
  en: {
    title: "Reset password",
    description: "Set a new password for your TUclasscheck account.",
    newPassword: "New password",
    confirmPassword: "Confirm new password",
    passwordHint: `Password must contain at least ${MIN_PASSWORD_LENGTH} characters`,
    passwordTooShort: `Password must contain at least ${MIN_PASSWORD_LENGTH} characters`,
    passwordsDoNotMatch: "Passwords do not match",
    invalidLink: "Invalid or expired reset link",
    passwordUpdated: "Password updated successfully",
    successHint: "You can now log in with your new password.",
    submit: "Reset password",
    submitting: "Updating...",
    returnToApp: "Return to TUclasscheck",
    configuration: "Appwrite password recovery has not been configured yet.",
    network: "Unable to reach the password recovery service. Check your connection and try again.",
    passwordRejected: "This password does not meet the security requirements. Please choose a different password.",
    genericFailure: "Unable to reset your password. Please request a new link and try again.",
    switchLanguage: "เปลี่ยนเป็นภาษาไทย",
    loading: "Loading...",
  },
} as const;

function readStoredLanguage(): Language | null {
  const activeOwner = localStorage.getItem("tu-class-check:active-owner")?.trim();
  const storedValues = [
    activeOwner
      ? localStorage.getItem(`tu-class-check:language:user:${encodeURIComponent(activeOwner)}`)
      : null,
    localStorage.getItem("tu-class-check:language:guest"),
    localStorage.getItem("tu-class-check:language"),
  ];
  return storedValues.find((value): value is Language => value === "th" || value === "en") ?? null;
}

function subscribeToLanguagePreference() {
  return () => undefined;
}

function resolveClientLanguage(languageParam: string | null): Language {
  if (languageParam === "th" || languageParam === "en") return languageParam;
  const storedLanguage = readStoredLanguage();
  if (storedLanguage) return storedLanguage;
  return navigator.language.toLowerCase().startsWith("en") ? "en" : "th";
}

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const languageParam = searchParams.get("lang");
  const [credentials, setCredentials] = useState<AuthCallbackCredentials | null | undefined>(undefined);
  const preferredLanguage = useSyncExternalStore(
    subscribeToLanguagePreference,
    () => resolveClientLanguage(languageParam),
    () => languageParam === "en" ? "en" : "th",
  );
  const [languageOverride, setLanguageOverride] = useState<Language | null>(null);
  const language = languageOverride ?? preferredLanguage;
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const successRef = useRef<HTMLDivElement>(null);
  const t = copy[language];

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setCredentials(consumeAuthCallbackFragment());
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    if (isSuccess) successRef.current?.focus();
  }, [isSuccess]);

  function switchLanguage() {
    const nextLanguage = language === "th" ? "en" : "th";
    setLanguageOverride(nextLanguage);

    const activeOwner = localStorage.getItem("tu-class-check:active-owner")?.trim();
    const storageKey = activeOwner
      ? `tu-class-check:language:user:${encodeURIComponent(activeOwner)}`
      : "tu-class-check:language:guest";
    localStorage.setItem(storageKey, nextLanguage);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || isSuccess) return;

    setError("");
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(t.passwordTooShort);
      return;
    }
    if (password !== confirmation) {
      setError(t.passwordsDoNotMatch);
      return;
    }

    setIsSubmitting(true);
    try {
      if (!credentials) throw new Error("Invalid password recovery callback");
      await confirmPasswordRecovery(credentials.userId, credentials.secret, password);
      setPassword("");
      setConfirmation("");
      setCredentials(null);
      setIsSuccess(true);
    } catch (recoveryError) {
      const errorKind = getPasswordRecoveryErrorKind(recoveryError);
      if (errorKind === "invalid-token" || errorKind === "not-found") {
        setError(t.invalidLink);
      } else if (errorKind === "validation") {
        setError(t.passwordRejected);
      } else if (errorKind === "network") {
        setError(t.network);
      } else if (errorKind === "configuration") {
        setError(t.configuration);
      } else {
        console.error("Unexpected Appwrite password reset error", recoveryError instanceof Error ? recoveryError.name : "UnknownError");
        setError(t.genericFailure);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <SiteNavbar language={language}>
        <div className={styles.headerActions}>
          <button aria-label={t.switchLanguage} className={styles.navigationAction} onClick={switchLanguage} type="button">
            <Languages size={16} />
            {language === "th" ? "EN" : "ไทย"}
          </button>
        </div>
      </SiteNavbar>
      <main className={styles.recoveryPage}>
      <section aria-labelledby="reset-password-title" className={`${styles.authDialog} ${styles.recoveryCard}`}>
        <span className={styles.authIcon}><KeyRound size={24} /></span>

        {credentials === undefined ? (
          <div aria-live="polite" className={`${styles.authForm} ${styles.recoveryLoading}`}>
            <LoaderCircle aria-hidden="true" className={styles.spinner} size={22} />
            <span>{t.loading}</span>
          </div>
        ) : isSuccess ? (
          <div className={styles.authForm}>
            <h1 id="reset-password-title">{t.title}</h1>
            <div aria-live="polite" className={styles.authSuccess} ref={successRef} role="status" tabIndex={-1}>
              <CheckCircle2 aria-hidden="true" size={19} />
              <strong>{t.passwordUpdated}</strong>
              <span>{t.successHint}</span>
            </div>
            <Link className={styles.recoveryPrimaryLink} href="/">{t.returnToApp}</Link>
          </div>
        ) : !credentials ? (
          <div className={styles.authForm}>
            <h1 id="reset-password-title">{t.title}</h1>
            <div aria-live="assertive" className={styles.authError} role="alert">{t.invalidLink}</div>
            <Link className={styles.recoveryPrimaryLink} href="/">{t.returnToApp}</Link>
          </div>
        ) : (
          <form className={styles.authForm} noValidate onSubmit={submit}>
            <h1 id="reset-password-title">{t.title}</h1>
            <p>{t.description}</p>
            {!isAppwriteConfigured && <div aria-live="assertive" className={styles.authError} role="alert">{t.configuration}</div>}
            {error && <div aria-live="assertive" className={styles.authError} id="reset-password-error" role="alert">{error}</div>}
            <label htmlFor="new-password">
              {t.newPassword}
              <input
                aria-describedby={error ? "reset-password-error password-hint" : "password-hint"}
                aria-invalid={Boolean(error)}
                autoComplete="new-password"
                autoFocus
                id="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />
            </label>
            <span className={styles.recoveryHint} id="password-hint">{t.passwordHint}</span>
            <label htmlFor="confirm-new-password">
              {t.confirmPassword}
              <input
                aria-describedby={error ? "reset-password-error" : undefined}
                aria-invalid={Boolean(error)}
                autoComplete="new-password"
                id="confirm-new-password"
                minLength={MIN_PASSWORD_LENGTH}
                onChange={(event) => setConfirmation(event.target.value)}
                required
                type="password"
                value={confirmation}
              />
            </label>
            <button disabled={isSubmitting || !isAppwriteConfigured} type="submit">
              {isSubmitting && <LoaderCircle aria-hidden="true" className={styles.spinner} size={17} />}
              {isSubmitting ? t.submitting : t.submit}
            </button>
          </form>
        )}
      </section>
      </main>
    </>
  );
}

function ResetPasswordFallback() {
  return (
    <main aria-live="polite" className={styles.recoveryPage}>
      <div className={`${styles.authDialog} ${styles.recoveryCard} ${styles.recoveryLoading}`}>
        <LoaderCircle aria-hidden="true" className={styles.spinner} size={22} />
        <span>{copy.th.loading}</span>
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<ResetPasswordFallback />}>
      <ResetPasswordContent />
    </Suspense>
  );
}
