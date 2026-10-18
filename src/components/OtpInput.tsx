"use client";

import { useLayoutEffect, useRef, useState } from "react";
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

const WIDTH = 304;
const HEIGHT = 64;
const GAP = 9;
const TILE_WIDTH = (WIDTH - GAP * 5) / 6;

function otpSurface(progress: number) {
  const joined = Math.max(0, Math.min(progress, 1));
  const width = WIDTH + (184 - WIDTH) * progress;
  const height = 60 - 4 * progress;
  const tileWidth = TILE_WIDTH + (width - TILE_WIDTH) * joined;
  const step = (width - tileWidth) / 5;
  const left = (WIDTH - width) / 2;
  const top = (HEIGHT - height) / 2;
  const radius = 16 + (height / 2 - 16) * joined;
  const control = radius * (.3 + (.447715 - .3) * joined);

  // The same six silhouettes overlap into one capsule. A single filled path
  // gives the joined surface one shadow, without fading or internal seams.
  return Array.from({ length: 6 }, (_, index) => {
    const x = left + index * step;
    const right = x + tileWidth;
    const bottom = top + height;
    return `M${x + radius},${top}H${right - radius}C${right - control},${top} ${right},${top + control} ${right},${top + radius}V${bottom - radius}C${right},${bottom - control} ${right - control},${bottom} ${right - radius},${bottom}H${x + radius}C${x + control},${bottom} ${x},${bottom - control} ${x},${bottom - radius}V${top + radius}C${x},${top + control} ${x + control},${top} ${x + radius},${top}Z`;
  }).join(" ");
}

/** One native field preserves paste, autofill, and normal keyboard selection. */
export default function OtpInput({
  id, value, state, readOnly, errorId, verifiedLabel, verifyingLabel, onChange,
}: OtpInputProps) {
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const fieldRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<SVGPathElement>(null);

  useLayoutEffect(() => {
    const field = fieldRef.current;
    const surface = surfaceRef.current;
    if (!field || !surface) return;

    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const destination = state === "verified" ? 1 : 0;
    let frame = 0;
    const paint = (progress: number) => {
      surface.setAttribute("d", otpSurface(progress));
      field.style.setProperty("--otp-progress", String(Math.max(0, Math.min(progress, 1))));
      field.style.setProperty("--otp-spring", String(progress));
    };
    const finish = () => {
      window.cancelAnimationFrame(frame);
      paint(destination);
    };

    if (!destination || !media || media.matches) {
      finish();
      return;
    }

    // An underdamped spring gives the contraction a small rebound and a soft
    // settling tail. Update only this SVG and its glyphs, without React renders.
    const damping = .78;
    const frequency = 17.5;
    const decay = damping * frequency;
    const oscillation = frequency * Math.sqrt(1 - damping * damping);
    const started = performance.now();
    const tick = (now: number) => {
      const elapsed = (now - started) / 1000;
      const progress = 1 - Math.exp(-decay * elapsed) * (
        Math.cos(oscillation * elapsed) + decay / oscillation * Math.sin(oscillation * elapsed)
      );
      paint(progress);
      if (elapsed < .72) frame = window.requestAnimationFrame(tick);
      else finish();
    };
    const onPreferenceChange = () => { if (media.matches) finish(); };
    paint(0);
    frame = window.requestAnimationFrame(tick);
    media.addEventListener("change", onPreferenceChange);
    return () => {
      window.cancelAnimationFrame(frame);
      media.removeEventListener("change", onPreferenceChange);
    };
  }, [state]);

  return (
    <div className={styles.field} data-state={state} ref={fieldRef}>
      <svg aria-hidden="true" className={styles.surface} preserveAspectRatio="none" viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        <path d={otpSurface(0)} ref={surfaceRef} />
      </svg>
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
        <Check className={styles.check} size={20} strokeWidth={2.4} />
        <span>{verifiedLabel}</span>
      </div>
      <span aria-live="polite" className={styles.srOnly} role="status">
        {state === "verified" ? verifiedLabel : state === "verifying" ? verifyingLabel : ""}
      </span>
    </div>
  );
}
