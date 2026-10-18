"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import styles from "./OtpInput.module.css";

export type OtpInputState = "idle" | "verifying" | "verified" | "error";

type OtpInputProps = {
  id: string;
  value: string;
  state: OtpInputState;
  readOnly: boolean;
  errorId: string;
  verifiedLabel: string;
  verifyingLabel: string;
  onChange: (value: string) => void;
};

/** One native field preserves paste, autofill, and normal keyboard selection. */
export default function OtpInput({
  id, value, state, readOnly, errorId, verifiedLabel, verifyingLabel, onChange,
}: OtpInputProps) {
  const [selection, setSelection] = useState({ start: 0, end: 0 });

  return (
    <div className={styles.field} data-state={state}>
      <input
        aria-describedby={state === "error" ? errorId : undefined}
        aria-invalid={state === "error" || undefined}
        autoComplete="one-time-code"
        className={styles.input}
        data-auth-autofocus
        id={id}
        inputMode="numeric"
        minLength={6}
        onChange={(event) => {
          const next = event.target.value.replace(/\D/g, "").slice(0, 6);
          const caret = Math.min(event.target.selectionStart ?? next.length, next.length);
          setSelection({ start: caret, end: caret });
          onChange(next);
        }}
        onClick={(event) => {
          if (readOnly) return;
          const input = event.currentTarget;
          const bounds = input.getBoundingClientRect();
          const index = Math.max(0, Math.min(5, Math.floor((event.clientX - bounds.left) / (bounds.width / 6))));
          const start = Math.min(index, value.length);
          const end = Math.min(index + 1, value.length);
          input.setSelectionRange(start, end);
          setSelection({ start, end });
        }}
        onSelect={(event) => setSelection({
          start: event.currentTarget.selectionStart ?? value.length,
          end: event.currentTarget.selectionEnd ?? value.length,
        })}
        pattern="[0-9]{6}"
        readOnly={readOnly}
        required
        tabIndex={state === "verified" ? -1 : undefined}
        type="text"
        value={value}
      />
      <div aria-hidden="true" className={styles.slots}>
        {Array.from({ length: 6 }, (_, index) => (
          <span
            className={styles.slot}
            data-active={index === Math.min(selection.start, 5)}
            data-selected={index >= selection.start && index < selection.end}
            key={index}
          >
            {value[index] ? <span className={styles.digit} key={value[index]}>{value[index]}</span> : <span className={styles.caret} />}
          </span>
        ))}
      </div>
      <div aria-hidden="true" className={styles.verified}>
        <Check className={styles.check} size={20} strokeWidth={2.2} />
        <span>{verifiedLabel}</span>
      </div>
      <span aria-live="polite" className={styles.srOnly} role="status">
        {state === "verified" ? verifiedLabel : state === "verifying" ? verifyingLabel : ""}
      </span>
    </div>
  );
}
