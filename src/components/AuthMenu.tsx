"use client";

import { FormEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { BadgeCheck, Cloud, LoaderCircle, LogIn, LogOut, Mail, Radio, TriangleAlert, Unlink2, UserRound, X } from "lucide-react";
import AccountDisplaySettings from "@/components/AccountDisplaySettings";
import AuthPasswordFields from "@/components/AuthPasswordFields";
import GoogleSignInButton from "@/components/GoogleSignInButton";
import GraduationProgress from "@/components/GraduationProgressLoader";
import { MotionPresence } from "@/components/Motion";
import OtpInput, { type OtpInputState } from "@/components/OtpInput";
import {
  getLinkedGoogleIdentity,
  getAuthenticationErrorKind,
  getPasswordRecoveryErrorKind,
  isAppwriteConfigured,
  MIN_PASSWORD_LENGTH,
  requestPasswordRecovery,
  resendEmailOtp,
  saveCampusPreference,
  saveRealtimeSyncPreference,
  saveTimetableStyle,
  signIn,
  signOut,
  signUp,
  signInWithGoogleIdToken,
  unlinkGoogleIdentity,
  verifyEmailOtp,
  type AuthUser,
  type AuthenticationErrorKind,
  type EmailOtpChallenge,
  type LinkedGoogleIdentity,
  type PasswordAuthResult,
  type TimetableStyle,
} from "@/lib/appwrite";
import { RANGSIT_CAMPUS_ID, type CampusFilter, type CampusId } from "@/lib/campus";
import {
  consumeGoogleOAuthResult,
  type GoogleOAuthCallback,
  type GoogleOAuthErrorKind,
} from "@/lib/oauth-callback";
import type { Language } from "@/lib/types";
import styles from "./Planner.module.css";
import authStyles from "./AuthMenu.module.css";

type AuthMenuProps = {
  language: Language;
  user: AuthUser | null;
  campusId: CampusId | null;
  timetableStyle: TimetableStyle;
  realtimeSync?: boolean;
  isLoading: boolean;
  onAuthenticated: (user: AuthUser) => Promise<void>;
  onCampusChange: (campusId: CampusId | null) => void;
  onTimetableStyleChange: (style: TimetableStyle) => void;
  onRealtimeSyncChange?: (enabled: boolean) => void;
  /**
   * Every prefs write replaces the whole object, so each saver rebuilds it from
   * `user.prefs`. The freshest user has to travel back up or the next setting
   * saved here would drop the one before it.
   */
  onUserUpdated: (user: AuthUser) => void;
  onSignedOut: (userId: string) => void;
};

function isEmailOtpChallenge(result: PasswordAuthResult): result is EmailOtpChallenge {
  return "kind" in result && result.kind === "email-verification-required";
}

function waitForOtpConfirmation(signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const finish = () => {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    const timer = window.setTimeout(finish,
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? 0 : 1100,
    );
    signal.addEventListener("abort", finish, { once: true });
    if (signal.aborted) finish();
  });
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M21.6 12.23c0-.71-.06-1.23-.2-1.78H12v3.4h5.52a4.72 4.72 0 0 1-2.05 3.09l2.91 2.26c1.7-1.57 3.22-3.88 3.22-6.97Z" fill="#4285F4" />
      <path d="M12 22c2.7 0 4.97-.89 6.63-2.42l-3.16-2.64c-.88.59-2 1-3.47 1a6.1 6.1 0 0 1-5.73-4.22l-3 .02v2.74A10 10 0 0 0 12 22Z" fill="#34A853" />
      <path d="M6.27 13.72A6.02 6.02 0 0 1 5.95 12c0-.6.11-1.18.3-1.72V7.54h-3A10 10 0 0 0 2 12c0 1.61.39 3.14 1.08 4.48l3.19-2.76Z" fill="#FBBC05" />
      <path d="M12 6.06c1.61 0 3.05.55 4.19 1.63l3.14-3.14A10.53 10.53 0 0 0 12 2a10 10 0 0 0-8.73 5.54l3 2.74A6.1 6.1 0 0 1 12 6.06Z" fill="#EA4335" />
    </svg>
  );
}

function authenticationErrorMessage(
  kind: AuthenticationErrorKind,
  mode: "login" | "signup",
  language: Language,
) {
  const thai = {
    "already-exists": "อีเมลนี้มีบัญชีอยู่แล้ว กรุณาเข้าสู่ระบบหรือใช้เมนูลืมรหัสผ่าน",
    blocked: "บัญชีนี้ถูกระงับชั่วคราว กรุณาติดต่อผู้ดูแลระบบ",
    capacity: "ระบบยังไม่สามารถสร้างบัญชีเพิ่มได้ในขณะนี้ กรุณาติดต่อผู้ดูแลระบบ",
    configuration: "การเข้าสู่ระบบยังไม่พร้อมสำหรับโดเมนนี้ กรุณาติดต่อผู้ดูแลระบบ",
    "invalid-credentials": "อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาลองอีกครั้ง",
    network: "เชื่อมต่อบริการบัญชีไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง",
    "password-reset-required": "บัญชีนี้ต้องตั้งรหัสผ่านใหม่ กรุณาใช้เมนูลืมรหัสผ่าน",
    "rate-limit": "ลองเข้าสู่ระบบถี่เกินไป กรุณารอสักครู่แล้วลองอีกครั้ง",
    server: "บริการบัญชีขัดข้องชั่วคราว กรุณาลองอีกครั้งภายหลัง",
    "session-conflict": "มีเซสชันเข้าสู่ระบบอยู่แล้ว กรุณารีเฟรชหน้าแล้วลองอีกครั้ง",
    validation: mode === "signup"
      ? "รูปแบบอีเมลหรือรหัสผ่านไม่ผ่านเงื่อนไข กรุณาตรวจสอบแล้วลองอีกครั้ง"
      : "อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาลองอีกครั้ง",
  } satisfies Record<AuthenticationErrorKind, string>;
  const english = {
    "already-exists": "An account already uses this email. Log in or reset your password instead.",
    blocked: "This account is temporarily suspended. Contact the site administrator.",
    capacity: "The service cannot create another account right now. Contact the site administrator.",
    configuration: "Account access is not configured for this site domain. Contact the site administrator.",
    "invalid-credentials": "The email or password is incorrect. Please try again.",
    network: "Unable to reach the account service. Check your connection and try again.",
    "password-reset-required": "This account requires a password reset. Use Forgot password to continue.",
    "rate-limit": "Too many attempts. Wait a little before trying again.",
    server: "The account service is temporarily unavailable. Please try again later.",
    "session-conflict": "A login session is already active. Refresh the page and try again.",
    validation: mode === "signup"
      ? "The email or password does not meet the account requirements. Check it and try again."
      : "The email or password is incorrect. Please try again.",
  } satisfies Record<AuthenticationErrorKind, string>;
  return (language === "th" ? thai : english)[kind];
}

function emailOtpErrorMessage(kind: AuthenticationErrorKind, language: Language) {
  if (kind !== "invalid-credentials" && kind !== "validation") {
    return authenticationErrorMessage(kind, "login", language);
  }
  return language === "th"
    ? "รหัสยืนยันไม่ถูกต้องหรือหมดอายุแล้ว กรุณาตรวจสอบรหัสแล้วลองอีกครั้ง"
    : "That code is incorrect or expired. Check it and try again.";
}

function googleOAuthErrorMessage(
  kind: GoogleOAuthErrorKind,
  intent: "link" | "login",
  language: Language,
) {
  const thai = {
    "account-conflict": intent === "link"
      ? "บัญชี Google นี้ถูกเชื่อมกับบัญชี TU Class Check อื่นอยู่แล้ว กรุณาเลือกบัญชี Google อื่น หรือออกจากระบบแล้วเข้าสู่ระบบด้วยบัญชี Google นั้น"
      : "บัญชี Google หรืออีเมลนี้ถูกใช้กับบัญชีอื่นอยู่แล้ว หากเป็นบัญชีของคุณ ให้เข้าสู่ระบบบัญชีเดิมด้วยอีเมลและรหัสผ่านก่อน แล้วเชื่อม Google จากเมนูบัญชี",
    blocked: "บัญชีนี้ถูกระงับชั่วคราว กรุณาติดต่อผู้ดูแลระบบ",
    capacity: "ระบบยังไม่สามารถสร้างบัญชีเพิ่มได้ในขณะนี้ กรุณาติดต่อผู้ดูแลระบบ",
    configuration: "Google OAuth ยังตั้งค่าไม่สมบูรณ์สำหรับเว็บไซต์นี้ กรุณาติดต่อผู้ดูแลระบบ",
    denied: "ยกเลิกการเข้าสู่ระบบ Google หรือไม่ได้อนุญาต ระบบไม่ได้เปลี่ยนแปลงบัญชีของคุณ",
    "invalid-provider-response": "Google ไม่ได้ส่งข้อมูลบัญชีที่จำเป็นกลับมา กรุณาเลือกบัญชี Google ที่มีอีเมลแล้วลองอีกครั้ง",
    provider: "Google หรือบริการบัญชีขัดข้องชั่วคราว กรุณาลองอีกครั้งภายหลัง",
    "rate-limit": "ลองเข้าสู่ระบบด้วย Google ถี่เกินไป กรุณารอสักครู่แล้วลองอีกครั้ง",
    unknown: "เข้าสู่ระบบหรือเชื่อม Google ไม่สำเร็จ กรุณาลองอีกครั้ง",
  } satisfies Record<GoogleOAuthErrorKind, string>;
  const english = {
    "account-conflict": intent === "link"
      ? "This Google account is already linked to another TU Class Check account. Choose a different Google account, or sign out and log in with that Google account."
      : "This Google account or email is already used by another account. If it is yours, log in to the existing account with email and password first, then link Google from account settings.",
    blocked: "This account is temporarily suspended. Contact the site administrator.",
    capacity: "The service cannot create another account right now. Contact the site administrator.",
    configuration: "Google OAuth is not configured correctly for this website. Contact the site administrator.",
    denied: "Google sign-in was cancelled or permission was denied. No changes were made to your account.",
    "invalid-provider-response": "Google did not return the required account information. Choose a Google account with an email address and try again.",
    provider: "Google or the account service is temporarily unavailable. Please try again later.",
    "rate-limit": "Too many Google sign-in attempts. Wait a little before trying again.",
    unknown: "Google sign-in or linking did not complete. Please try again.",
  } satisfies Record<GoogleOAuthErrorKind, string>;
  return (language === "th" ? thai : english)[kind];
}

function googleUnlinkErrorMessage(kind: AuthenticationErrorKind, language: Language) {
  const thai = {
    "already-exists": "ยกเลิกการเชื่อม Google ไม่สำเร็จ เนื่องจากข้อมูลบัญชีขัดแย้งกัน กรุณารีเฟรชหน้าแล้วลองอีกครั้ง",
    blocked: "บัญชีนี้ถูกระงับชั่วคราว จึงยังยกเลิกการเชื่อม Google ไม่ได้",
    capacity: "บริการบัญชีไม่พร้อมใช้งาน กรุณาลองอีกครั้งภายหลัง",
    configuration: "ยังไม่ได้ตั้งค่าการจัดการบัญชีสำหรับโดเมนนี้ กรุณาติดต่อผู้ดูแลระบบ",
    "invalid-credentials": "เซสชันหมดอายุ กรุณารีเฟรชหน้าและเข้าสู่ระบบอีกครั้งก่อนยกเลิกการเชื่อม Google",
    network: "เชื่อมต่อบริการบัญชีไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง",
    "password-reset-required": "ต้องตั้งรหัสผ่านใหม่ก่อนยกเลิกการเชื่อม Google",
    "rate-limit": "ส่งคำขอถี่เกินไป กรุณารอสักครู่แล้วลองอีกครั้ง",
    server: "ยกเลิกการเชื่อม Google ไม่สำเร็จในขณะนี้ กรุณาลองอีกครั้งภายหลัง",
    "session-conflict": "สถานะการเข้าสู่ระบบเปลี่ยนแปลง กรุณารีเฟรชหน้าแล้วลองอีกครั้ง",
    validation: "ข้อมูลบัญชี Google ไม่ถูกต้อง กรุณารีเฟรชหน้าแล้วลองอีกครั้ง",
  } satisfies Record<AuthenticationErrorKind, string>;
  const english = {
    "already-exists": "Google could not be unlinked because the account state conflicts. Refresh the page and try again.",
    blocked: "This account is temporarily suspended, so Google cannot be unlinked yet.",
    capacity: "The account service is unavailable. Please try again later.",
    configuration: "Account management is not configured for this site domain. Contact the site administrator.",
    "invalid-credentials": "Your session has expired. Refresh the page and log in again before unlinking Google.",
    network: "Unable to reach the account service. Check your connection and try again.",
    "password-reset-required": "Set a new password before unlinking Google.",
    "rate-limit": "Too many requests. Wait a little and try again.",
    server: "Google could not be unlinked right now. Please try again later.",
    "session-conflict": "Your login state changed. Refresh the page and try again.",
    validation: "The Google account information is invalid. Refresh the page and try again.",
  } satisfies Record<AuthenticationErrorKind, string>;
  return (language === "th" ? thai : english)[kind];
}

export default function AuthMenu({
  language,
  user,
  campusId,
  timetableStyle,
  realtimeSync = false,
  isLoading,
  onRealtimeSyncChange,
  onAuthenticated,
  onCampusChange,
  onTimetableStyleChange,
  onUserUpdated,
  onSignedOut,
}: AuthMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "recovery" | "signup">("login");
  const [modeMotion, setModeMotion] = useState<"native" | "fallback">("fallback");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [confirmationTouched, setConfirmationTouched] = useState(false);
  const [emailOtp, setEmailOtp] = useState("");
  const [emailOtpState, setEmailOtpState] = useState<OtpInputState>("idle");
  const [pendingEmailOtp, setPendingEmailOtp] = useState<EmailOtpChallenge | null>(null);
  const [emailOtpResent, setEmailOtpResent] = useState(false);
  const [error, setError] = useState("");
  const [settingError, setSettingError] = useState("");
  const [recoverySent, setRecoverySent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingSetting, setIsSavingSetting] = useState(false);
  const [realtimeStatus, setRealtimeStatus] = useState<{
    activeUsers: number;
    maxUsers: number;
    userActive: boolean;
    deviceCount: number;
    maxDevices: number;
  } | null>(null);
  const [googleIdentity, setGoogleIdentity] = useState<LinkedGoogleIdentity | null>(null);
  const [googleIdentityState, setGoogleIdentityState] = useState<"error" | "idle" | "linked" | "loading" | "unlinked">("idle");
  const [googleIdentityOwner, setGoogleIdentityOwner] = useState<string | null>(null);
  const [isGoogleUnlinkConfirming, setIsGoogleUnlinkConfirming] = useState(false);
  const [googleActionNotice, setGoogleActionNotice] = useState<"password-setup-sent" | "unlinked" | null>(null);
  const [oauthCallback, setOauthCallback] = useState<GoogleOAuthCallback | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const dialogHeightRef = useRef<number | null>(null);
  const modeTransitionRef = useRef<ViewTransition | null>(null);
  const modeTransitionVersionRef = useRef(0);
  const modeTargetRef = useRef<"login" | "signup" | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);
  const otpRequestRef = useRef<AbortController | null>(null);

  useEffect(() => () => otpRequestRef.current?.abort(), []);

  useEffect(() => () => {
    modeTransitionVersionRef.current += 1;
    const transition = modeTransitionRef.current;
    if (!transition) return;
    modeTransitionRef.current = null;
    transition.skipTransition();
    document.documentElement.classList.remove(authStyles.modeTransition);
    delete document.documentElement.dataset.authDirection;
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("admin") !== "login" && params.get("account") !== "1") return;
    const frame = window.requestAnimationFrame(() => setIsOpen(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const result = consumeGoogleOAuthResult();
    if (!result) return;
    const frame = window.requestAnimationFrame(() => setOauthCallback(result));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const isDialogOpen = isOpen
    || Boolean(oauthCallback && !isLoading);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!isDialogOpen || user || !dialog) {
      dialogHeightRef.current = null;
      modeTransitionRef.current?.skipTransition();
      return;
    }
    const height = dialog.getBoundingClientRect().height;
    const previousHeight = dialogHeightRef.current;
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    dialogHeightRef.current = height;
    if (previousHeight === null || previousHeight === height
      || media?.matches || modeTransitionRef.current) return;

    const animation = dialog.animate?.(
      [{ height: `${previousHeight}px` }, { height: `${height}px` }],
      { duration: 420, easing: "cubic-bezier(.22, 1, .36, 1)" },
    );
    const onPreferenceChange = () => { if (media?.matches) animation?.cancel(); };
    media?.addEventListener?.("change", onPreferenceChange);
    return () => {
      animation?.cancel();
      media?.removeEventListener?.("change", onPreferenceChange);
    };
  }, [isDialogOpen, mode, pendingEmailOtp, recoverySent, user]);

  const signedInUserId = user?.$id ?? null;
  useEffect(() => {
    if (!isDialogOpen || !signedInUserId) return;

    let active = true;
    getLinkedGoogleIdentity().then((identity) => {
      if (!active) return;
      setGoogleIdentityOwner(signedInUserId);
      setGoogleIdentity(identity);
      setGoogleIdentityState(identity ? "linked" : "unlinked");
      setIsGoogleUnlinkConfirming(false);
      setGoogleActionNotice(null);
    }).catch((identityError) => {
      if (!active) return;
      console.warn("Unable to check linked sign-in providers", getAuthenticationErrorKind(identityError));
      setGoogleIdentityOwner(signedInUserId);
      setGoogleIdentity(null);
      setGoogleIdentityState("error");
    });

    return () => { active = false; };
  }, [isDialogOpen, signedInUserId]);

  useEffect(() => {
    if (!isDialogOpen || !user) return;
    let cancelled = false;
    fetch("/api/realtime-sync/session")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) {
          setRealtimeStatus({
            activeUsers: typeof data.activeUsers === "number" ? data.activeUsers : 0,
            maxUsers: typeof data.maxUsers === "number" ? data.maxUsers : 250,
            userActive: Boolean(data.userActive),
            deviceCount: typeof data.deviceCount === "number" ? data.deviceCount : 0,
            maxDevices: typeof data.maxDevices === "number" ? data.maxDevices : 2,
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isDialogOpen, user]);

  useEffect(() => {
    if (!isDialogOpen) return;
    const handleDialogKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        setIsOpen(false);
        setError("");
        setPassword("");
        setConfirmPassword("");
        setConfirmationTouched(false);
        setOauthCallback(null);
        setIsGoogleUnlinkConfirming(false);
        setGoogleActionNotice(null);
        if (mode === "recovery") {
          setMode("login");
          setRecoverySent(false);
        }
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusableElements = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ));
      if (focusableElements.length === 0) return;

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };
    document.addEventListener("keydown", handleDialogKeyDown);
    return () => document.removeEventListener("keydown", handleDialogKeyDown);
  }, [isDialogOpen, isSubmitting, mode]);

  useEffect(() => {
    if (!isDialogOpen) return;
    const frame = window.requestAnimationFrame(() => {
      dialogRef.current?.querySelector<HTMLElement>("[data-auth-autofocus]")?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isDialogOpen, mode, recoverySent, pendingEmailOtp, emailOtpResent]);

  useEffect(() => {
    if (isDialogOpen) {
      wasOpenRef.current = true;
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      triggerRef.current?.focus();
    }
  }, [isDialogOpen]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    setError("");
    const authMode = mode === "signup" ? "signup" : "login";
    if (authMode === "signup" && password.length < MIN_PASSWORD_LENGTH) {
      setError(language === "th"
        ? `รหัสผ่านต้องมีอย่างน้อย ${MIN_PASSWORD_LENGTH} ตัวอักษร`
        : `Password must contain at least ${MIN_PASSWORD_LENGTH} characters.`);
      document.getElementById("auth-password")?.focus();
      return;
    }
    if (authMode === "signup" && confirmPassword !== password) {
      setConfirmationTouched(true);
      document.getElementById("auth-confirm-password")?.focus();
      return;
    }
    setIsSubmitting(true);
    try {
      const result = authMode === "login"
        ? await signIn(email.trim(), password)
        : await signUp(email.trim(), password);
      if (isEmailOtpChallenge(result)) {
        setPendingEmailOtp(result);
        setEmailOtp("");
        setEmailOtpState("idle");
        setEmailOtpResent(false);
        setPassword("");
        setConfirmPassword("");
        setConfirmationTouched(false);
        return;
      }
      const nextUser = result;
      await onAuthenticated(nextUser);
      setPassword("");
      setIsOpen(false);
      setOauthCallback(null);
      if (new URLSearchParams(window.location.search).get("admin") === "login") {
        window.location.assign("/admin");
      }
    } catch (submitError) {
      const errorKind = getAuthenticationErrorKind(submitError);
      // Invalid credentials and validation failures are normal user-facing
      // outcomes, not console errors. Keep unexpected diagnostics sanitized so
      // secrets or Appwrite internals never reach the browser log.
      if (errorKind === "configuration" || errorKind === "server") {
        console.warn("Authentication request did not complete", errorKind);
      }
      setError(authenticationErrorMessage(errorKind, authMode, language));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function submitEmailOtp(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting || otpRequestRef.current || !pendingEmailOtp || !/^\d{6}$/.test(emailOtp)) return;

    const request = new AbortController();
    otpRequestRef.current = request;
    setIsSubmitting(true);
    setEmailOtpState("verifying");
    setError("");
    try {
      const nextUser = await verifyEmailOtp(pendingEmailOtp.userId, emailOtp);
      if (request.signal.aborted) return;
      setEmailOtpState("verified");
      // Keep the OTP visible until its confirmation finishes, before the parent
      // switches to the signed-in account UI. Reduced motion skips this pause.
      await waitForOtpConfirmation(request.signal);
      if (request.signal.aborted) return;
      await onAuthenticated(nextUser);
      if (request.signal.aborted) return;
      setPendingEmailOtp(null);
      setEmailOtp("");
      setPassword("");
      setIsOpen(false);
      setOauthCallback(null);
      if (new URLSearchParams(window.location.search).get("admin") === "login") {
        window.location.assign("/admin");
      }
    } catch (otpError) {
      if (request.signal.aborted) return;
      const errorKind = getAuthenticationErrorKind(otpError);
      if (errorKind === "configuration" || errorKind === "server") {
        console.warn("Email verification did not complete", errorKind);
      }
      setError(emailOtpErrorMessage(errorKind, language));
      setEmailOtpState("error");
    } finally {
      otpRequestRef.current = null;
      if (!request.signal.aborted) setIsSubmitting(false);
    }
  }

  async function resendOtp() {
    if (isSubmitting || !pendingEmailOtp) return;

    setIsSubmitting(true);
    setError("");
    setEmailOtpResent(false);
    setEmailOtpState("idle");
    try {
      await resendEmailOtp(pendingEmailOtp);
      setEmailOtp("");
      setEmailOtpResent(true);
    } catch (otpError) {
      const errorKind = getAuthenticationErrorKind(otpError);
      if (errorKind === "configuration" || errorKind === "server") {
        console.warn("Email verification code could not be resent", errorKind);
      }
      setError(authenticationErrorMessage(errorKind, "login", language));
    } finally {
      setIsSubmitting(false);
    }
  }

  function returnFromEmailOtp() {
    if (!pendingEmailOtp || isSubmitting) return;
    setMode("login");
    setPendingEmailOtp(null);
    setEmailOtp("");
    setEmailOtpState("idle");
    setPassword("");
    setEmailOtpResent(false);
    setError("");
  }

  async function submitRecovery(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting || recoverySent) return;

    setIsSubmitting(true);
    setError("");
    try {
      await requestPasswordRecovery(email.trim());
      setRecoverySent(true);
    } catch (recoveryError) {
      const errorKind = getPasswordRecoveryErrorKind(recoveryError);
      if (errorKind === "not-found" || errorKind === "invalid-token") {
        setRecoverySent(true);
      } else if (errorKind === "configuration") {
        setError(language === "th"
          ? "ยังไม่ได้ตั้งค่า Appwrite สำหรับการกู้คืนรหัสผ่าน"
          : "Appwrite password recovery has not been configured yet");
      } else if (errorKind === "network") {
        setError(language === "th"
          ? "ไม่สามารถเชื่อมต่อบริการกู้คืนรหัสผ่านได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง"
          : "Unable to reach the password recovery service. Check your connection and try again.");
      } else {
        console.error("Unexpected Appwrite password recovery error:", recoveryError);
        setError(language === "th"
          ? "ไม่สามารถส่งลิงก์ตั้งรหัสผ่านใหม่ได้ในขณะนี้ กรุณาลองอีกครั้งภายหลัง"
          : "We could not send a password reset link right now. Please try again later.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function googleSignInUnavailable() {
    setError(language === "th"
      ? "ไม่สามารถโหลดการเข้าสู่ระบบ Google ได้ กรุณาลองอีกครั้งหรือใช้อีเมล"
      : "Google sign-in could not load. Try again or use email instead.");
  }

  async function completeGoogleSignIn(idToken: string, nonce: string) {
    if (isSubmitting || !isAppwriteConfigured) return;

    setError("");
    setGoogleActionNotice(null);
    setIsGoogleUnlinkConfirming(false);
    setIsSubmitting(true);
    try {
      const nextUser = await signInWithGoogleIdToken(idToken, nonce);
      if (user) {
        onUserUpdated(nextUser);
        setGoogleIdentity(await getLinkedGoogleIdentity());
        setGoogleIdentityOwner(nextUser.$id);
        setGoogleIdentityState("linked");
        setOauthCallback({ result: "google-link-success", error: null });
      } else {
        await onAuthenticated(nextUser);
        setIsOpen(false);
        setOauthCallback(null);
        if (new URLSearchParams(window.location.search).get("admin") === "login") {
          window.location.assign("/admin");
        }
      }
    } catch (oauthError) {
      const errorKind = getAuthenticationErrorKind(oauthError);
      if (errorKind === "configuration" || errorKind === "server") {
        console.warn("Google authentication did not complete", errorKind);
      }
      setError(errorKind === "already-exists"
        ? googleOAuthErrorMessage("account-conflict", user ? "link" : "login", language)
        : errorKind === "invalid-credentials" || errorKind === "validation"
          ? googleOAuthErrorMessage("unknown", user ? "link" : "login", language)
          : authenticationErrorMessage(errorKind, "login", language));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function confirmGoogleUnlink() {
    if (isSubmitting || !googleIdentity || !user?.passwordUpdate) return;

    setIsSubmitting(true);
    setError("");
    setGoogleActionNotice(null);
    setOauthCallback(null);
    try {
      await unlinkGoogleIdentity(googleIdentity.id);
      setGoogleIdentity(null);
      setGoogleIdentityState("unlinked");
      setIsGoogleUnlinkConfirming(false);
      setGoogleActionNotice("unlinked");
    } catch (unlinkError) {
      const errorKind = getAuthenticationErrorKind(unlinkError);
      if (errorKind === "configuration" || errorKind === "server") {
        console.warn("Google identity could not be unlinked", errorKind);
      }
      setError(googleUnlinkErrorMessage(errorKind, language));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function sendPasswordSetupLink() {
    if (isSubmitting || !user) return;

    setIsSubmitting(true);
    setError("");
    setGoogleActionNotice(null);
    try {
      await requestPasswordRecovery(user.email);
      setGoogleActionNotice("password-setup-sent");
    } catch (recoveryError) {
      const errorKind = getPasswordRecoveryErrorKind(recoveryError);
      if (errorKind === "not-found" || errorKind === "invalid-token") {
        setGoogleActionNotice("password-setup-sent");
      } else if (errorKind === "configuration") {
        setError(language === "th"
          ? "ยังไม่ได้ตั้งค่า Appwrite สำหรับการตั้งรหัสผ่าน กรุณาติดต่อผู้ดูแลระบบ"
          : "Password setup is not configured. Contact the site administrator.");
      } else if (errorKind === "network") {
        setError(language === "th"
          ? "เชื่อมต่อบริการบัญชีไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง"
          : "Unable to reach the account service. Check your connection and try again.");
      } else {
        console.warn("Password setup link could not be sent", errorKind);
        setError(language === "th"
          ? "ส่งลิงก์ตั้งรหัสผ่านไม่สำเร็จ กรุณาลองอีกครั้งภายหลัง"
          : "The password setup link could not be sent. Please try again later.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const saveFailedMessage = language === "th"
    ? "บันทึกการตั้งค่าไม่สำเร็จ กรุณาลองอีกครั้ง"
    : "Could not save your setting. Please try again.";

  async function changeCampus(selection: CampusFilter) {
    if (!user || isSavingSetting) return;
    const nextCampusId = selection === "all" ? null : selection;
    if (nextCampusId === campusId) return;

    const previousCampusId = campusId;
    setSettingError("");
    setIsSavingSetting(true);
    // Move the planner's filter straight away; the save is a background detail.
    onCampusChange(nextCampusId);
    try {
      onUserUpdated(await saveCampusPreference(user, nextCampusId));
    } catch (campusSaveError) {
      console.error("Failed to save the campus preference:", campusSaveError);
      onCampusChange(previousCampusId);
      setSettingError(saveFailedMessage);
    } finally {
      setIsSavingSetting(false);
    }
  }

  async function changeTimetableStyle(nextStyle: TimetableStyle) {
    if (!user || isSavingSetting) return;
    if (nextStyle === timetableStyle) return;

    const previousStyle = timetableStyle;
    setSettingError("");
    setIsSavingSetting(true);
    onTimetableStyleChange(nextStyle);
    try {
      onUserUpdated(await saveTimetableStyle(user, nextStyle));
    } catch (styleSaveError) {
      console.error("Failed to save the timetable style:", styleSaveError);
      onTimetableStyleChange(previousStyle);
      setSettingError(saveFailedMessage);
    } finally {
      setIsSavingSetting(false);
    }
  }

  async function changeRealtimeSync() {
    if (!user || isSavingSetting) return;
    const nextRealtimeSync = !realtimeSync;

    if (
      nextRealtimeSync &&
      realtimeStatus &&
      realtimeStatus.activeUsers >= realtimeStatus.maxUsers &&
      !realtimeStatus.userActive
    ) {
      setSettingError(
        language === "th"
          ? "ขณะนี้มีผู้ใช้งานครบ 250/250 คนแล้ว กรุณาลองใหม่อีกครั้งภายหลัง"
          : "Realtime sync capacity is full (250/250 users). Please try again later.",
      );
      return;
    }

    setSettingError("");
    setIsSavingSetting(true);
    onRealtimeSyncChange?.(nextRealtimeSync);
    try {
      onUserUpdated(await saveRealtimeSyncPreference(user, nextRealtimeSync));
      fetch("/api/realtime-sync/session")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data) {
            setRealtimeStatus({
              activeUsers: typeof data.activeUsers === "number" ? data.activeUsers : 0,
              maxUsers: typeof data.maxUsers === "number" ? data.maxUsers : 250,
              userActive: Boolean(data.userActive),
              deviceCount: typeof data.deviceCount === "number" ? data.deviceCount : 0,
              maxDevices: typeof data.maxDevices === "number" ? data.maxDevices : 2,
            });
          }
        })
        .catch(() => {});
    } catch (realtimeSaveError) {
      console.error("Failed to save the realtime sync preference:", realtimeSaveError);
      onRealtimeSyncChange?.(realtimeSync);
      setSettingError(saveFailedMessage);
    } finally {
      setIsSavingSetting(false);
    }
  }

  function showLogin() {
    setMode("login");
    setPassword("");
    setConfirmPassword("");
    setConfirmationTouched(false);
    setError("");
    setRecoverySent(false);
  }

  function switchAuthMode() {
    if (isSubmitting) return;
    const nextMode = (modeTargetRef.current ?? mode) === "login" ? "signup" : "login";
    const version = ++modeTransitionVersionRef.current;
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const native = typeof document.startViewTransition === "function" && !media?.matches;
    const root = document.documentElement;
    modeTargetRef.current = nextMode;
    modeTransitionRef.current?.skipTransition();
    modeTransitionRef.current = null;

    const update = () => {
      // A superseded snapshot may still call its update after being skipped.
      if (modeTransitionVersionRef.current !== version) return;
      setMode(nextMode);
      setModeMotion(native ? "native" : "fallback");
      setPassword("");
      setConfirmPassword("");
      setConfirmationTouched(false);
      setError("");
    };

    if (!native) {
      root.classList.remove(authStyles.modeTransition);
      delete root.dataset.authDirection;
      modeTargetRef.current = null;
      update();
      return;
    }

    root.classList.add(authStyles.modeTransition);
    root.dataset.authDirection = nextMode;
    const transition = document.startViewTransition(() => flushSync(update));
    modeTransitionRef.current = transition;
    const onPreferenceChange = () => { if (media?.matches) transition.skipTransition(); };
    media?.addEventListener?.("change", onPreferenceChange);
    void transition.ready.catch(() => transition.skipTransition());
    void transition.finished.catch(() => undefined).finally(() => {
      media?.removeEventListener?.("change", onPreferenceChange);
      if (modeTransitionRef.current !== transition) return;
      modeTransitionRef.current = null;
      modeTargetRef.current = null;
      root.classList.remove(authStyles.modeTransition);
      delete root.dataset.authDirection;
    });
  }

  function closeDialog() {
    if (isSubmitting) return;
    setIsOpen(false);
    setError("");
    setPassword("");
    setConfirmPassword("");
    setConfirmationTouched(false);
    setOauthCallback(null);
    setIsGoogleUnlinkConfirming(false);
    setGoogleActionNotice(null);
    if (mode === "recovery") {
      setMode("login");
      setRecoverySent(false);
    }
  }

  async function logout() {
    setIsSubmitting(true);
    setError("");
    try {
      await signOut();
      onSignedOut(user?.$id || "");
      setIsOpen(false);
      setOauthCallback(null);
    } catch (logoutError) {
      console.error("Sign-out request failed", logoutError instanceof Error ? logoutError.name : "UnknownError");
      setError(language === "th" ? "ออกจากระบบไม่สำเร็จ กรุณาลองอีกครั้ง" : "Sign out failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const labels = language === "th" ? {
    login: "เข้าสู่ระบบ",
    signup: "สร้างบัญชี",
    titleLogin: "เข้าสู่ระบบเพื่อซิงก์ตาราง",
    titleSignup: "สร้างบัญชีของคุณ",
    hint: "ไม่จำเป็นต้องเข้าสู่ระบบ คุณยังใช้และบันทึกตารางในเครื่องนี้ได้ตามปกติ",
    email: "อีเมล",
    password: "รหัสผ่าน",
    loggingIn: "กำลังเข้าสู่ระบบ...",
    creatingAccount: "กำลังสร้างบัญชี...",
    switchLogin: "มีบัญชีแล้ว? เข้าสู่ระบบ",
    switchSignup: "ยังไม่มีบัญชี? สร้างบัญชี",
    emailOtpTitle: "ยืนยันอีเมลของคุณ",
    emailOtpHint: "เราส่งรหัส 6 หลักไปที่",
    emailOtpCheckFolders: "ถ้ายังไม่พบอีเมล กรุณาตรวจสอบกล่องจดหมายขยะและถังขยะ",
    emailOtpExpiry: "รหัสนี้ใช้ได้ 15 นาที",
    emailOtpLabel: "รหัสยืนยันอีเมล",
    emailOtpSubmit: "ยืนยันอีเมล",
    emailOtpVerifying: "กำลังยืนยัน...",
    emailOtpVerified: "ยืนยันแล้ว",
    emailOtpResend: "ส่งรหัสอีกครั้ง",
    emailOtpResent: "ส่งรหัสใหม่แล้ว กรุณาตรวจสอบกล่องจดหมายและโฟลเดอร์สแปม",
    emailOtpBack: "กลับไปเข้าสู่ระบบ",
    forgotPassword: "ลืมรหัสผ่าน",
    recoveryTitle: "ลืมรหัสผ่าน",
    recoveryHint: "กรอกอีเมลที่ใช้สมัครบัญชีเพื่อรับลิงก์ตั้งรหัสผ่านใหม่",
    sendResetLink: "ส่งลิงก์ตั้งรหัสผ่านใหม่",
    sending: "กำลังส่ง...",
    backToLogin: "กลับไปเข้าสู่ระบบ",
    recoverySuccess: "หากมีบัญชีที่ใช้อีเมลนี้ ระบบได้ส่งลิงก์ตั้งรหัสผ่านใหม่แล้ว กรุณาตรวจสอบกล่องจดหมายและโฟลเดอร์สแปม",
    recoveryConfig: "ยังไม่ได้ตั้งค่า Appwrite สำหรับการกู้คืนรหัสผ่าน",
    cloud: "ซิงก์ข้ามอุปกรณ์",
    logout: "ออกจากระบบ",
    config: "ยังไม่ได้ตั้งค่า Appwrite สำหรับการเข้าสู่ระบบ",
    close: "ปิด",
    settings: "การตั้งค่า",
    campus: "ศูนย์การศึกษาของฉัน",
    campusHint: "ระบบจะเลือกศูนย์นี้ให้อัตโนมัติเมื่อค้นหารายวิชา และคุณยังเปลี่ยนเป็นศูนย์อื่นได้ตลอด",
    campusNone: "ไม่ได้ตั้งค่าไว้",
    campusSaving: "กำลังบันทึก",
    timetable: "รูปแบบตารางเรียน",
    timetableHint: "เลือกว่าจะให้ตารางแบ่งคอลัมน์ตามชั่วโมง หรือตามคาบเรียน 90 นาทีของ มธ.",
    timetableClassic: "แบบรายชั่วโมง",
    timetablePeriod: "แบบคาบเรียน 90 นาที",
    realtimeSync: "ซิงก์ตารางแบบเรียลไทม์",
    realtimeSyncHint: "ซิงก์ตารางระหว่าง 2 อุปกรณ์ทันทีแบบไม่ต้องรีหน้าเว็บ",
    realtimeActiveUsers: "ใช้งานอยู่",
    realtimeDevices: "อุปกรณ์",
    realtimeFullBadge: "เต็ม 250/250",
    continueWithGoogle: "ดำเนินการต่อด้วย Google",
    orWithEmail: "หรือใช้อีเมล",
    googleAutoLink: "ถ้าอีเมล Google ตรงกับบัญชีเดิม ระบบจะเชื่อมและซิงก์ข้อมูลบัญชีนั้นให้อัตโนมัติ",
    connectedAccounts: "บัญชีที่เชื่อมต่อ",
    googleAccount: "บัญชี Google",
    googleConnected: "เชื่อมแล้ว",
    googleLinkedAs: "เชื่อมด้วย",
    googleLink: "เชื่อมบัญชี Google",
    googleLinkHint: "เข้าสู่ระบบ Google เพื่อเพิ่มวิธีเข้าใช้บัญชีนี้ โดยข้อมูลและตารางเดิมจะยังอยู่ในบัญชีเดิม",
    googleChecking: "กำลังตรวจสอบการเชื่อมต่อ Google",
    googleCheckFailed: "ตรวจสอบสถานะ Google ไม่สำเร็จ คุณยังลองเชื่อมบัญชีได้",
    googleLoginSuccess: "เข้าสู่ระบบด้วย Google และซิงก์บัญชีเรียบร้อยแล้ว",
    googleLinkSuccess: "เชื่อมบัญชี Google กับบัญชีนี้เรียบร้อยแล้ว",
    googleUnlink: "ยกเลิกการเชื่อม Google",
    googleUnlinkConfirmTitle: "ยืนยันยกเลิกการเชื่อม Google",
    googleUnlinkConfirmHint: "หลังยกเลิก คุณจะเข้าสู่ระบบด้วย Google ไม่ได้อีก แต่ตาราง ข้อมูลบัญชี และเซสชันปัจจุบันจะยังอยู่",
    googleUnlinkCancel: "ไม่ยกเลิก",
    googleUnlinkConfirm: "ยืนยันยกเลิกการเชื่อม",
    googleUnlinked: "ยกเลิกการเชื่อม Google แล้ว คุณยังเข้าสู่ระบบด้วยอีเมลและรหัสผ่านได้",
    googleOnlyLogin: "ต้องตั้งรหัสผ่านก่อน เพื่อป้องกันไม่ให้คุณเข้าบัญชีนี้ไม่ได้หลังยกเลิก Google",
    googleSendPasswordSetup: "ส่งลิงก์ตั้งรหัสผ่าน",
    googlePasswordSetupSent: "ส่งลิงก์ตั้งรหัสผ่านแล้ว กรุณาตรวจสอบอีเมลและโฟลเดอร์สแปม เมื่อตั้งรหัสผ่านเสร็จแล้วให้เปิดเมนูบัญชีนี้ใหม่",
  } : {
    login: "Log in",
    signup: "Create account",
    titleLogin: "Log in to sync your schedule",
    titleSignup: "Create your account",
    hint: "Login is optional. You can keep using the planner and save on this device without an account.",
    email: "Email",
    password: "Password",
    loggingIn: "Logging in...",
    creatingAccount: "Creating account...",
    switchLogin: "Already have an account? Log in",
    switchSignup: "New here? Create an account",
    emailOtpTitle: "Verify your email",
    emailOtpHint: "We sent a 6-digit code to",
    emailOtpCheckFolders: "If you don’t find it, check your spam and trash folders.",
    emailOtpExpiry: "The code is valid for 15 minutes.",
    emailOtpLabel: "Email verification code",
    emailOtpSubmit: "Verify email",
    emailOtpVerifying: "Verifying...",
    emailOtpVerified: "Verified",
    emailOtpResend: "Resend code",
    emailOtpResent: "A new code was sent. Check your inbox and spam folder.",
    emailOtpBack: "Back to login",
    forgotPassword: "Forgot password",
    recoveryTitle: "Forgot password",
    recoveryHint: "Enter the email address you used to create your account.",
    sendResetLink: "Send reset link",
    sending: "Sending...",
    backToLogin: "Back to login",
    recoverySuccess: "If an account exists for this email address, a password reset link has been sent. Please check your inbox and spam folder.",
    recoveryConfig: "Appwrite password recovery has not been configured yet",
    cloud: "Sync across devices",
    logout: "Log out",
    config: "Appwrite login has not been configured yet",
    close: "Close",
    settings: "Settings",
    campus: "My campus",
    campusHint: "Searches start on this campus. You can still switch to another campus at any time.",
    campusNone: "Not set",
    campusSaving: "Saving",
    timetable: "Timetable layout",
    timetableHint: "Choose whether the timetable splits into hourly columns or Thammasat's 90-minute periods.",
    timetableClassic: "Hourly columns",
    timetablePeriod: "90-minute periods",
    realtimeSync: "Realtime Schedule Sync",
    realtimeSyncHint: "Sync schedules instantly between 2 devices without refreshing the webpage",
    realtimeActiveUsers: "Active",
    realtimeDevices: "Devices",
    realtimeFullBadge: "Full 250/250",
    continueWithGoogle: "Continue with Google",
    orWithEmail: "or use email",
    googleAutoLink: "If the Google email matches an existing account, it will be linked and that account's data will sync automatically.",
    connectedAccounts: "Connected accounts",
    googleAccount: "Google account",
    googleConnected: "Connected",
    googleLinkedAs: "Connected as",
    googleLink: "Link Google account",
    googleLinkHint: "Sign in with Google to add it as another way into this account. Your existing data and schedule stay on the same account.",
    googleChecking: "Checking the Google connection",
    googleCheckFailed: "We could not check the Google connection. You can still try linking it.",
    googleLoginSuccess: "Signed in with Google and synced your account.",
    googleLinkSuccess: "Google has been linked to this account.",
    googleUnlink: "Unlink Google",
    googleUnlinkConfirmTitle: "Unlink Google?",
    googleUnlinkConfirmHint: "You will no longer be able to sign in with Google. Your schedule, account data, and current session will remain.",
    googleUnlinkCancel: "Keep connected",
    googleUnlinkConfirm: "Confirm unlink",
    googleUnlinked: "Google has been unlinked. You can still sign in with your email and password.",
    googleOnlyLogin: "Set a password before unlinking Google so you cannot be locked out of this account.",
    googleSendPasswordSetup: "Send password setup link",
    googlePasswordSetupSent: "A password setup link was sent. Check your inbox and spam folder, then reopen this account menu after setting your password.",
  };

  const oauthResult = oauthCallback?.result ?? null;
  const oauthSucceeded = oauthResult?.endsWith("-success") === true && Boolean(user);
  const oauthIntent = oauthResult?.includes("-link-") ? "link" : "login";
  const oauthNotice = oauthCallback
    ? oauthSucceeded
      ? oauthResult === "google-link-success" ? labels.googleLinkSuccess : labels.googleLoginSuccess
      : googleOAuthErrorMessage(oauthCallback.error ?? "unknown", oauthIntent, language)
    : "";
  const displayedGoogleIdentityState = googleIdentityOwner === signedInUserId
    ? googleIdentityState
    : "loading";

  return (
    <>
      <button
        aria-label={user ? user.email : labels.login}
        className={styles.authTrigger}
        disabled={isLoading}
        onClick={() => setIsOpen(true)}
        ref={triggerRef}
        type="button"
      >
        {isLoading ? <LoaderCircle className={styles.spinner} size={16} /> : user ? <Cloud size={16} /> : <UserRound size={16} />}
        <span>{user ? user.email : labels.login}</span>
      </button>

      {typeof document !== "undefined" && createPortal(
        <MotionPresence>{isDialogOpen && <div className={styles.authOverlay} onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeDialog();
        }}>
          <div aria-labelledby="auth-title" aria-modal="true" className={`${styles.authDialog} ${!user ? authStyles.dialog : ""}`} ref={dialogRef} role="dialog">
            <button aria-label={labels.close} className={styles.authClose} disabled={isSubmitting} onClick={closeDialog} type="button"><X size={18} /></button>
            <span aria-hidden="true" className={`${styles.authIcon} ${authStyles.icon}`} data-auth-motion={modeMotion} data-state={pendingEmailOtp ? emailOtpState : "idle"}>
              {pendingEmailOtp ? emailOtpState === "verified" ? <BadgeCheck key="verified" size={24} /> : <Mail key="email" size={24} /> : !user && mode === "signup" ? <UserRound key="signup" size={24} /> : <Cloud key="cloud" size={24} />}
            </span>

            {user ? (
              <div className={styles.authAccount}>
                <h2 id="auth-title">{labels.cloud}</h2>
                <p>{user.email}</p>

                {oauthNotice && (
                  <div aria-live={oauthSucceeded ? "polite" : "assertive"} className={oauthSucceeded ? styles.authSuccess : styles.authError} role={oauthSucceeded ? "status" : "alert"}>
                    {oauthNotice}
                  </div>
                )}

                <section aria-label={labels.connectedAccounts} className={styles.authProviderCard}>
                  <span className={styles.googleMark}><GoogleMark /></span>
                  <div className={styles.authProviderDetails}>
                    <strong>{labels.googleAccount}</strong>
                    {displayedGoogleIdentityState === "linked" && googleIdentity ? (
                      <small>{labels.googleLinkedAs} {googleIdentity.email}</small>
                    ) : displayedGoogleIdentityState === "error" ? (
                      <small>{labels.googleCheckFailed}</small>
                    ) : displayedGoogleIdentityState === "idle" || displayedGoogleIdentityState === "loading" ? (
                      <small>{labels.googleChecking}</small>
                    ) : (
                      <small>{labels.googleLinkHint}</small>
                    )}
                  </div>
                  {displayedGoogleIdentityState === "linked" ? (
                    <span className={styles.authProviderBadge}><BadgeCheck size={14} />{labels.googleConnected}</span>
                  ) : displayedGoogleIdentityState === "idle" || displayedGoogleIdentityState === "loading" ? (
                    <LoaderCircle aria-label={labels.googleChecking} className={styles.spinner} size={16} />
                  ) : (
                    <GoogleSignInButton disabled={isSubmitting || !isAppwriteConfigured} label={labels.googleLink} language={language} onCredential={completeGoogleSignIn} onError={googleSignInUnavailable} />
                  )}

                  {displayedGoogleIdentityState === "linked" && user.passwordUpdate && !isGoogleUnlinkConfirming && (
                    <button
                      className={styles.authProviderUnlink}
                      disabled={isSubmitting}
                      onClick={() => { setError(""); setOauthCallback(null); setGoogleActionNotice(null); setIsGoogleUnlinkConfirming(true); }}
                      type="button"
                    >
                      <Unlink2 size={14} />
                      {labels.googleUnlink}
                    </button>
                  )}

                  {displayedGoogleIdentityState === "linked" && !user.passwordUpdate && (
                    <div className={styles.authProviderSafety}>
                      <span><TriangleAlert aria-hidden="true" size={15} />{labels.googleOnlyLogin}</span>
                      <button disabled={isSubmitting || googleActionNotice === "password-setup-sent"} onClick={() => void sendPasswordSetupLink()} type="button">
                        {isSubmitting ? <LoaderCircle className={styles.spinner} size={14} /> : <Mail size={14} />}
                        {labels.googleSendPasswordSetup}
                      </button>
                    </div>
                  )}

                  {displayedGoogleIdentityState === "linked" && isGoogleUnlinkConfirming && (
                    <div aria-describedby="google-unlink-hint" aria-labelledby="google-unlink-title" className={styles.authProviderConfirm} role="group">
                      <strong id="google-unlink-title"><TriangleAlert aria-hidden="true" size={15} />{labels.googleUnlinkConfirmTitle}</strong>
                      <small id="google-unlink-hint">{labels.googleUnlinkConfirmHint}</small>
                      <div>
                        <button disabled={isSubmitting} onClick={() => setIsGoogleUnlinkConfirming(false)} type="button">{labels.googleUnlinkCancel}</button>
                        <button className={styles.authProviderDanger} disabled={isSubmitting} onClick={() => void confirmGoogleUnlink()} type="button">
                          {isSubmitting ? <LoaderCircle className={styles.spinner} size={14} /> : <Unlink2 size={14} />}
                          {labels.googleUnlinkConfirm}
                        </button>
                      </div>
                    </div>
                  )}
                </section>

                {googleActionNotice && (
                  <div aria-live="polite" className={styles.authSuccess} role="status">
                    {googleActionNotice === "unlinked" ? labels.googleUnlinked : labels.googlePasswordSetupSent}
                  </div>
                )}
                {error && <div aria-live="assertive" className={styles.authError} role="alert">{error}</div>}

                <section aria-label={labels.settings} className={styles.authSettings}>
                  <AccountDisplaySettings campusId={campusId} isSavingSetting={isSavingSetting} language={language} onCampusChange={(value) => void changeCampus(value)} onTimetableChange={(value) => void changeTimetableStyle(value)} timetableStyle={timetableStyle} />

                  <div className={styles.authToggleRow}>
                    <span className={styles.authToggleIcon}><Radio size={15} /></span>
                    <div>
                      <span className={styles.authToggleTitle}>
                        <strong id="account-realtime-sync">{labels.realtimeSync}</strong>
                        {realtimeStatus ? (
                          <b
                            aria-label={`${labels.realtimeActiveUsers} ${realtimeStatus.activeUsers}/${realtimeStatus.maxUsers}`}
                            title={`${labels.realtimeActiveUsers} ${realtimeStatus.activeUsers}/${realtimeStatus.maxUsers}`}
                          >
                            {realtimeStatus.activeUsers >= realtimeStatus.maxUsers && !realtimeStatus.userActive
                              ? labels.realtimeFullBadge
                              : `${realtimeStatus.activeUsers}/${realtimeStatus.maxUsers}`}
                          </b>
                        ) : null}
                        {realtimeSync && realtimeStatus && realtimeStatus.deviceCount > 0 ? (
                          <b className={styles.authToggleDeviceBadge}>
                            {realtimeStatus.deviceCount}/{realtimeStatus.maxDevices} {labels.realtimeDevices}
                          </b>
                        ) : null}
                      </span>
                      <small id="account-realtime-sync-hint">{labels.realtimeSyncHint}</small>
                    </div>
                    <button
                      aria-checked={Boolean(realtimeSync)}
                      aria-describedby="account-realtime-sync-hint"
                      aria-labelledby="account-realtime-sync"
                      className={`${styles.authSwitchControl} ${realtimeSync ? styles.authSwitchControlOn : ""}`}
                      disabled={isSavingSetting}
                      onClick={() => void changeRealtimeSync()}
                      role="switch"
                      type="button"
                    >
                      <span aria-hidden="true" />
                    </button>
                  </div>

                  {settingError && <div aria-live="assertive" className={styles.authError} role="alert">{settingError}</div>}
                </section>

                {campusId === RANGSIT_CAMPUS_ID && (
                  <GraduationProgress
                    courses={[]}
                    language={language}
                    mode="settings"
                    onUserUpdated={onUserUpdated}
                    user={user}
                  />
                )}

                <button disabled={isSubmitting} onClick={logout} type="button">
                  {isSubmitting ? <LoaderCircle className={styles.spinner} size={17} /> : <LogOut size={17} />}
                  {labels.logout}
                </button>
              </div>
            ) : pendingEmailOtp ? (
              <form className={`${styles.authForm} ${authStyles.form}`} data-otp-state={emailOtpState} key="email-otp" onSubmit={submitEmailOtp}>
                <h2 id="auth-title">{labels.emailOtpTitle}</h2>
                <div className={authStyles.otpIntro}>
                  <span>{labels.emailOtpHint}</span>
                  <strong className={authStyles.otpEmail}><Mail aria-hidden="true" size={14} />{pendingEmailOtp.email}</strong>
                  <p className={authStyles.otpNote}>{labels.emailOtpCheckFolders} {labels.emailOtpExpiry}</p>
                </div>
                {!isAppwriteConfigured && <div aria-live="assertive" className={styles.authError} role="alert">{labels.config}</div>}
                {error && <div aria-live="assertive" className={styles.authError} id="auth-email-otp-error" role="alert">{error}</div>}
                {emailOtpResent && <div aria-live="polite" className={styles.authSuccess} role="status">{labels.emailOtpResent}</div>}
                <label className={authStyles.otpLabel} htmlFor="auth-email-otp">{labels.emailOtpLabel}</label>
                <OtpInput
                  errorId="auth-email-otp-error"
                  id="auth-email-otp"
                  onChange={(value) => { setEmailOtp(value); setEmailOtpState("idle"); setError(""); }}
                  readOnly={isSubmitting}
                  state={emailOtpState}
                  value={emailOtp}
                  verifiedLabel={labels.emailOtpVerified}
                  verifyingLabel={labels.emailOtpVerifying}
                />
                <button aria-busy={emailOtpState === "verifying"} disabled={isSubmitting || !isAppwriteConfigured || emailOtp.length !== 6} type="submit">
                  {emailOtpState === "verified" ? <BadgeCheck size={17} /> : isSubmitting ? <LoaderCircle className={styles.spinner} size={17} /> : <Mail size={17} />}
                  <span key={emailOtpState}>{emailOtpState === "verified" ? labels.emailOtpVerified : emailOtpState === "verifying" ? labels.emailOtpVerifying : isSubmitting ? labels.sending : labels.emailOtpSubmit}</span>
                </button>
                <button className={styles.authSwitch} disabled={isSubmitting || !isAppwriteConfigured} onClick={() => void resendOtp()} type="button">
                  {labels.emailOtpResend}
                </button>
                <button className={styles.authSwitch} disabled={isSubmitting} onClick={returnFromEmailOtp} type="button">
                  {labels.emailOtpBack}
                </button>
              </form>
            ) : mode === "recovery" ? (
              <form className={`${styles.authForm} ${authStyles.form}`} key="recovery" onSubmit={submitRecovery}>
                <h2 id="auth-title">{labels.recoveryTitle}</h2>
                <p>{labels.recoveryHint}</p>
                {!isAppwriteConfigured && <div aria-live="assertive" className={styles.authError} role="alert">{labels.recoveryConfig}</div>}
                {error && <div aria-live="assertive" className={styles.authError} role="alert">{error}</div>}
                {recoverySent ? (
                  <>
                    <div aria-live="polite" className={styles.authSuccess} role="status">{labels.recoverySuccess}</div>
                    <button className={styles.authSwitch} data-auth-autofocus onClick={showLogin} type="button">
                      {labels.backToLogin}
                    </button>
                  </>
                ) : (
                  <>
                    <label htmlFor="recovery-email">{labels.email}<input autoComplete="email" data-auth-autofocus id="recovery-email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} /></label>
                    <button disabled={isSubmitting || !isAppwriteConfigured} type="submit">
                      {isSubmitting ? <LoaderCircle className={styles.spinner} size={17} /> : <Mail size={17} />}
                      {isSubmitting ? labels.sending : labels.sendResetLink}
                    </button>
                    <button className={styles.authSwitch} onClick={showLogin} type="button">
                      {labels.backToLogin}
                    </button>
                  </>
                )}
              </form>
            ) : (
              <form className={`${styles.authForm} ${authStyles.form}`} data-auth-motion={modeMotion} data-auth-view={mode} key="password-auth" onSubmit={submit}>
                <h2 id="auth-title">{mode === "login" ? labels.titleLogin : labels.titleSignup}</h2>
                <p>{labels.hint}</p>
                {!isAppwriteConfigured && <div aria-live="assertive" className={styles.authError} role="alert">{labels.config}</div>}
                {oauthNotice && <div aria-live="assertive" className={styles.authError} role="alert">{oauthNotice}</div>}
                {error && <div aria-live="assertive" className={styles.authError} role="alert">{error}</div>}
                <GoogleSignInButton disabled={isSubmitting || !isAppwriteConfigured} label={labels.continueWithGoogle} language={language} onCredential={completeGoogleSignIn} onError={googleSignInUnavailable} />
                <small className={styles.googleAutoLinkHint}>{labels.googleAutoLink}</small>
                <div aria-hidden="true" className={styles.authDivider}><span>{labels.orWithEmail}</span></div>
                <label htmlFor="auth-email">{labels.email}<input autoComplete="email" data-auth-autofocus disabled={isSubmitting} id="auth-email" name="email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} /></label>
                <AuthPasswordFields
                  key={mode}
                  confirmation={confirmPassword}
                  confirmationTouched={confirmationTouched}
                  disabled={isSubmitting}
                  email={email}
                  isSignup={mode === "signup"}
                  language={language}
                  onConfirmationBlur={() => setConfirmationTouched(true)}
                  onConfirmationChange={setConfirmPassword}
                  onPasswordChange={setPassword}
                  password={password}
                />
                <button aria-busy={isSubmitting} disabled={isSubmitting || !isAppwriteConfigured} type="submit">
                  {isSubmitting ? <LoaderCircle className={styles.spinner} size={17} /> : <LogIn size={17} />}
                  <span key={isSubmitting ? "submitting" : mode}>{isSubmitting ? mode === "login" ? labels.loggingIn : labels.creatingAccount : mode === "login" ? labels.login : labels.signup}</span>
                </button>
                <button className={styles.authSwitch} disabled={isSubmitting} onClick={switchAuthMode} type="button">
                  {mode === "login" ? labels.switchSignup : labels.switchLogin}
                </button>
                {mode === "login" && <button className={styles.authForgot} disabled={isSubmitting} onClick={() => { setMode("recovery"); setPassword(""); setError(""); setRecoverySent(false); }} type="button">{labels.forgotPassword}</button>}
              </form>
            )}
          </div>
        </div>}</MotionPresence>,
        document.body,
      )}
    </>
  );
}
