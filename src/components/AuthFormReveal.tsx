"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import styles from "./AuthMenu.module.css";

const DECAY = 9.5;
const OSCILLATION = 7.8;

/** Expand real form content in the document flow, preserving spring velocity on reversal. */
export default function AuthFormReveal({ open, children, className = "" }: {
  open: boolean;
  children: ReactNode;
  className?: string;
}) {
  const [present, setPresent] = useState(open);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const spring = useRef({ value: open ? 1 : 0, velocity: 0 });
  if (open && !present) setPresent(true);

  useLayoutEffect(() => {
    const wrapper = wrapperRef.current;
    const content = contentRef.current;
    if (!present || !wrapper || !content) return;
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const destination = open ? 1 : 0;
    // Measure layout size: the dialog's entrance scale must not clip its fields.
    let height = content.offsetHeight;
    let frame = 0;
    let previousTime = performance.now();
    const started = previousTime;
    const paint = () => {
      const progress = Math.max(0, spring.current.value);
      wrapper.style.height = `${height * progress}px`;
      content.style.opacity = String(Math.min(1, Math.max(0, (progress - .12) / .88)));
      content.style.transform = `translateY(${(1 - Math.min(progress, 1)) * -6}px)`;
    };
    const finish = () => {
      window.cancelAnimationFrame(frame);
      spring.current = { value: destination, velocity: 0 };
      paint();
      if (open) wrapper.style.height = "auto";
      if (!open) setPresent(false);
    };
    if (!media || media.matches || !height) {
      finish();
      return;
    }

    const tick = (now: number) => {
      const seconds = Math.min((now - previousTime) / 1000, .064);
      previousTime = now;
      const displacement = spring.current.value - destination;
      const coefficient = (spring.current.velocity + DECAY * displacement) / OSCILLATION;
      const decay = Math.exp(-DECAY * seconds);
      const cosine = Math.cos(OSCILLATION * seconds);
      const sine = Math.sin(OSCILLATION * seconds);
      spring.current = {
        value: destination + decay * (displacement * cosine + coefficient * sine),
        velocity: decay * ((coefficient * OSCILLATION - DECAY * displacement) * cosine
          - (displacement * OSCILLATION + DECAY * coefficient) * sine),
      };
      paint();
      if (now - started > 1000
        || (Math.abs(spring.current.value - destination) < .0005 && Math.abs(spring.current.velocity) < .005)) finish();
      else frame = window.requestAnimationFrame(tick);
    };
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(([entry]) => {
      height = entry?.borderBoxSize?.[0]?.blockSize ?? content.offsetHeight;
      paint();
    });
    const onPreferenceChange = () => { if (media.matches) finish(); };
    paint();
    frame = window.requestAnimationFrame(tick);
    resize?.observe(content);
    media.addEventListener?.("change", onPreferenceChange);
    return () => {
      window.cancelAnimationFrame(frame);
      resize?.disconnect();
      media.removeEventListener?.("change", onPreferenceChange);
    };
  }, [open, present]);

  return (
    <div aria-hidden={!open || undefined} className={`${styles.reveal} ${className}`} data-open={open} inert={!open} ref={wrapperRef}>
      {present && <div className={styles.revealContent} ref={contentRef}>{children}</div>}
    </div>
  );
}
