"use client";

import { useState } from "react";
import { Check, Eye, EyeOff, Info } from "lucide-react";
import AuthFormReveal from "@/components/AuthFormReveal";
import { MIN_PASSWORD_LENGTH } from "@/lib/appwrite";
import { getPasswordStrength } from "@/lib/password-strength";
import type { Language } from "@/lib/types";
import styles from "./AuthMenu.module.css";

type AuthPasswordFieldsProps = {
  language: Language;
  isSignup: boolean;
  email: string;
  password: string;
  confirmation: string;
  confirmationTouched: boolean;
  disabled: boolean;
  onPasswordChange: (value: string) => void;
  onConfirmationChange: (value: string) => void;
  onConfirmationBlur: () => void;
};

export default function AuthPasswordFields({
  language, isSignup, email, password, confirmation, confirmationTouched, disabled,
  onPasswordChange, onConfirmationChange, onConfirmationBlur,
}: AuthPasswordFieldsProps) {
  const [visibility, setVisibility] = useState({ mode: isSignup, password: false, confirmation: false });
  if (visibility.mode !== isSignup) setVisibility({ mode: isSignup, password: false, confirmation: false });
  const showPassword = visibility.mode === isSignup && visibility.password;
  const showConfirmation = visibility.mode === isSignup && visibility.confirmation;
  const strength = getPasswordStrength(password, email, MIN_PASSWORD_LENGTH);
  const matches = Boolean(password && confirmation === password);
  const mismatch = confirmationTouched && confirmation !== password;
  const labels = language === "th" ? {
    password: "รหัสผ่าน", confirmation: "ยืนยันรหัสผ่าน",
    show: "แสดงรหัสผ่าน", hide: "ซ่อนรหัสผ่าน",
    showConfirmation: "แสดงรหัสผ่านที่ยืนยัน", hideConfirmation: "ซ่อนรหัสผ่านที่ยืนยัน",
    strength: "ความแข็งแรงของรหัสผ่าน",
    levels: ["ยังไม่ได้กรอก", "อ่อน", "พอใช้", "ดี", "แข็งแรง"],
    minimum: `ใช้อย่างน้อย ${MIN_PASSWORD_LENGTH} ตัวอักษร`,
    improve: "ลองใช้รหัสผ่านที่ยาวขึ้นและเดายาก หลีกเลี่ยงคำทั่วไปและอีเมลของคุณ",
    strong: "ใช้รหัสผ่านนี้กับบัญชีนี้เท่านั้น",
    confirmHint: "กรอกรหัสผ่านเดิมอีกครั้ง",
    matches: "รหัสผ่านตรงกัน", mismatch: "รหัสผ่านไม่ตรงกัน กรุณาตรวจสอบอีกครั้ง",
  } : {
    password: "Password", confirmation: "Confirm password",
    show: "Show password", hide: "Hide password",
    showConfirmation: "Show confirmed password", hideConfirmation: "Hide confirmed password",
    strength: "Password strength",
    levels: ["Not set", "Weak", "Fair", "Good", "Strong"],
    minimum: `Use at least ${MIN_PASSWORD_LENGTH} characters.`,
    improve: "Try a longer passphrase. Avoid common passwords and your email.",
    strong: "Keep this password unique to this account.",
    confirmHint: "Enter the same password again.",
    matches: "Passwords match", mismatch: "Passwords do not match. Check and try again.",
  };

  return (
    <div className={styles.passwordFields}>
      <div className={styles.passwordField}>
        <label htmlFor="auth-password">{labels.password}</label>
        <div className={styles.passwordControl}>
          <input
            aria-describedby={isSignup ? "auth-password-strength auth-password-hint" : undefined}
            autoComplete={isSignup ? "new-password" : "current-password"}
            disabled={disabled}
            id="auth-password"
            minLength={isSignup ? MIN_PASSWORD_LENGTH : undefined}
            name="password"
            onChange={(event) => onPasswordChange(event.target.value)}
            required
            type={showPassword ? "text" : "password"}
            value={password}
          />
          <button
            aria-controls="auth-password"
            aria-label={showPassword ? labels.hide : labels.show}
            aria-pressed={showPassword}
            className={styles.visibilityToggle}
            disabled={disabled}
            onClick={() => setVisibility({ mode: isSignup, password: !showPassword, confirmation: showConfirmation })}
            type="button"
          >
            {showPassword ? <EyeOff aria-hidden="true" size={17} /> : <Eye aria-hidden="true" size={17} />}
          </button>
        </div>
      </div>
      <AuthFormReveal open={isSignup}>
          <div className={styles.strength} data-strength={strength}>
            <div className={styles.strengthHeading} id="auth-password-strength">
              <span>{labels.strength}</span>
              <strong aria-live="polite"><span key={strength}>{labels.levels[strength]}</span></strong>
            </div>
            <div
              aria-label={labels.strength}
              aria-valuemax={4}
              aria-valuemin={0}
              aria-valuenow={strength}
              aria-valuetext={labels.levels[strength]}
              className={styles.strengthBars}
              role="meter"
            >
              {[1, 2, 3, 4].map((step) => <span aria-hidden="true" data-filled={strength >= step} key={step} />)}
            </div>
            <p className={styles.passwordHint} id="auth-password-hint">
              {password.length < MIN_PASSWORD_LENGTH ? labels.minimum : strength < 4 ? labels.improve : labels.strong}
            </p>
          </div>
        <div className={styles.passwordField}>
          <label htmlFor="auth-confirm-password">{labels.confirmation}</label>
          <div className={styles.passwordControl} data-match={matches} data-invalid={mismatch}>
            <input
              aria-describedby="auth-password-confirmation-hint"
              aria-invalid={mismatch || undefined}
              autoComplete="new-password"
              disabled={disabled || !isSignup}
              id="auth-confirm-password"
              name="confirmPassword"
              onBlur={onConfirmationBlur}
              onChange={(event) => onConfirmationChange(event.target.value)}
              required={isSignup}
              type={showConfirmation ? "text" : "password"}
              value={confirmation}
            />
            <button
              aria-controls="auth-confirm-password"
              aria-label={showConfirmation ? labels.hideConfirmation : labels.showConfirmation}
              aria-pressed={showConfirmation}
              className={styles.visibilityToggle}
              disabled={disabled || !isSignup}
              onClick={() => setVisibility({ mode: isSignup, password: showPassword, confirmation: !showConfirmation })}
              type="button"
            >
              {showConfirmation ? <EyeOff aria-hidden="true" size={17} /> : <Eye aria-hidden="true" size={17} />}
            </button>
          </div>
          <p
            aria-live="polite"
            className={styles.confirmationHint}
            data-match={matches}
            data-invalid={mismatch}
            id="auth-password-confirmation-hint"
            role={mismatch ? "alert" : "status"}
          >
            <span key={matches ? "match" : mismatch ? "mismatch" : "hint"}>
              {matches ? <Check aria-hidden="true" size={14} /> : mismatch ? <Info aria-hidden="true" size={14} /> : null}
              {matches ? labels.matches : mismatch ? labels.mismatch : labels.confirmHint}
            </span>
          </p>
        </div>
      </AuthFormReveal>
    </div>
  );
}
