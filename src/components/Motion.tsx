"use client";

import { cloneElement, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { HTMLAttributes, ReactElement, ReactNode, RefObject } from "react";
import styles from "./Motion.module.css";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const EXIT_DURATION = 180;

/** Defer optional UI until first use, then keep it mounted for exit animations. */
export function DeferredMount({ active, children }: { active: boolean; children: ReactNode }) {
  const [hasMounted, setHasMounted] = useState(active);
  if (active && !hasMounted) setHasMounted(true);
  return active || hasMounted ? children : null;
}

type PresenceProps = HTMLAttributes<HTMLElement> & {
  "data-motion-state"?: "open" | "closing";
  "data-motion-kind"?: "dialog" | "popover";
};

/** Keep the last overlay mounted for its exit, then release its DOM and content. */
export function MotionPresence({ children, kind = "dialog" }: {
  children: ReactElement<PresenceProps> | false | null | undefined;
  kind?: "dialog" | "popover";
}) {
  const [retained, setRetained] = useState(children);
  if (children && children !== retained) setRetained(children);

  useEffect(() => {
    if (children || !retained) return;
    const timer = window.setTimeout(
      () => setRetained(null),
      window.matchMedia?.(REDUCED_MOTION).matches ? 0 : EXIT_DURATION,
    );
    return () => window.clearTimeout(timer);
  }, [children, retained]);

  const content = children || retained;
  if (!content) return null;
  if (!children && (!window.matchMedia || window.matchMedia(REDUCED_MOTION).matches)) return null;

  return cloneElement(content, {
    className: `${content.props.className ?? ""} ${styles.presence}`,
    "data-motion-kind": kind,
    "data-motion-state": children ? "open" : "closing",
    // Closing content must immediately leave keyboard and screen reader navigation.
    inert: children ? undefined : true,
    "aria-hidden": children ? undefined : true,
  });
}

/** Update just the visible text each frame; assistive technology gets the final value. */
export function AnimatedNumber({ value }: { value: number }) {
  const element = useRef<HTMLSpanElement>(null);
  const displayed = useRef(value);

  useLayoutEffect(() => {
    const node = element.current;
    if (!node) return;
    const from = displayed.current;
    const media = window.matchMedia?.(REDUCED_MOTION);
    let frame = 0;
    const finish = () => {
      window.cancelAnimationFrame(frame);
      displayed.current = value;
      node.textContent = String(value);
    };

    if (!media || media.matches || from === value) {
      finish();
      return;
    }

    const started = performance.now();
    const precision = Number.isInteger(value) ? 0 : 1;
    node.textContent = String(from);
    const tick = (now: number) => {
      const progress = Math.min((now - started) / 460, 1);
      const next = from + (value - from) * (1 - Math.pow(1 - progress, 4));
      displayed.current = next;
      node.textContent = progress === 1 ? String(value) : next.toFixed(precision);
      if (progress < 1) frame = window.requestAnimationFrame(tick);
    };
    const onPreferenceChange = () => { if (media?.matches) finish(); };
    frame = window.requestAnimationFrame(tick);
    media?.addEventListener("change", onPreferenceChange);
    return () => {
      window.cancelAnimationFrame(frame);
      media?.removeEventListener("change", onPreferenceChange);
    };
  }, [value]);

  return <span className={styles.number}><span className={styles.srOnly}>{value}</span><span aria-hidden="true" ref={element}>{value}</span></span>;
}

/** Move surviving course cards into their new slots without animating page layout. */
export function useLayoutMotion(root: RefObject<HTMLElement | null>, revision: string) {
  const positions = useRef(new Map<string, { left: number; top: number }>());

  useLayoutEffect(() => {
    const container = root.current;
    const nodes = Array.from(container?.querySelectorAll<HTMLElement>("[data-motion-key]") ?? []);
    const next = new Map(nodes.map((node) => [node.dataset.motionKey!, { left: node.offsetLeft, top: node.offsetTop }]));
    const animations: Animation[] = [];
    if (!window.matchMedia?.(REDUCED_MOTION).matches) {
      for (const node of nodes) {
        const previous = positions.current.get(node.dataset.motionKey!);
        const current = next.get(node.dataset.motionKey!)!;
        if (!previous || typeof node.animate !== "function") continue;
        const x = previous.left - current.left;
        const y = previous.top - current.top;
        if (Math.abs(x) + Math.abs(y) < 1) continue;
        animations.push(node.animate([
          { transform: `translate3d(${x}px, ${y}px, 0)` },
          { transform: "none" },
        ], { duration: 480, easing: "cubic-bezier(.22, 1, .36, 1)" }));
      }
    }
    positions.current = next;
    const media = window.matchMedia?.(REDUCED_MOTION);
    const stop = () => { if (media?.matches) for (const animation of animations) animation.cancel(); };
    media?.addEventListener("change", stop);
    let previousWidth = container?.clientWidth;
    const resize = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => {
      if (!container || container.clientWidth === previousWidth) return;
      previousWidth = container.clientWidth;
      for (const animation of animations) animation.cancel();
      positions.current = new Map(nodes.map((node) => [node.dataset.motionKey!, { left: node.offsetLeft, top: node.offsetTop }]));
    }) : null;
    if (container) resize?.observe(container);
    return () => {
      for (const animation of animations) animation.cancel();
      media?.removeEventListener("change", stop);
      resize?.disconnect();
    };
  }, [root, revision]);
}

export function SlidingTabs<T extends string | number>({
  value, onChange, options, label, className, activeClassName, indicatorClassName,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: ReactNode }[];
  label: string;
  className: string;
  activeClassName: string;
  indicatorClassName: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const root = container.current;
    const pill = indicator.current;
    if (!root || !pill) return;

    const measure = () => {
      const active = root.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
      if (!active) return;
      pill.style.width = `${active.offsetWidth}px`;
      pill.style.height = `${active.offsetHeight}px`;
      pill.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
      root.dataset.indicatorReady = "true";
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    for (const button of root.querySelectorAll("button")) observer.observe(button);
    return () => observer.disconnect();
  }, [value, options]);

  return (
    <div aria-label={label} className={`${className} ${styles.tabs}`} ref={container} role="group">
      <span aria-hidden="true" className={`${styles.indicator} ${indicatorClassName}`} ref={indicator} />
      {options.map((option) => (
        <button aria-pressed={value === option.value} className={value === option.value ? activeClassName : undefined} key={option.value} onClick={() => onChange(option.value)} type="button">
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Reveal sections once, using native scrolling and a single observer. */
export function useMotionScene(root: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const scene = root.current;
    if (!scene || !("IntersectionObserver" in window)) return;
    const media = window.matchMedia?.(REDUCED_MOTION);
    if (media?.matches) return;

    const sections = Array.from(scene.querySelectorAll<HTMLElement>("[data-motion-reveal]"));
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        (entry.target as HTMLElement).dataset.motionReveal = "visible";
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.06 });

    for (const section of sections) {
      section.dataset.motionReveal = "pending";
      observer.observe(section);
    }
    const finish = () => {
      if (!media?.matches) return;
      observer.disconnect();
      for (const section of sections) section.dataset.motionReveal = "visible";
    };
    media?.addEventListener("change", finish);
    return () => {
      observer.disconnect();
      media?.removeEventListener("change", finish);
      for (const section of sections) section.dataset.motionReveal = "";
    };
  }, [root]);
}
