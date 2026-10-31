"use client";

import { cloneElement, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { HTMLAttributes, ReactElement, ReactNode, RefObject } from "react";
import { advanceSpring, REDUCED_MOTION, SPRING_DURATION, springKeyframes, springProgress, type SpringValue } from "@/lib/motion";
import styles from "./Motion.module.css";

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
    const media = window.matchMedia?.(REDUCED_MOTION);
    const finish = () => setRetained(null);
    const timer = window.setTimeout(
      finish,
      media?.matches ? 0 : EXIT_DURATION,
    );
    const onPreferenceChange = () => { if (media?.matches) finish(); };
    media?.addEventListener?.("change", onPreferenceChange);
    return () => {
      window.clearTimeout(timer);
      media?.removeEventListener?.("change", onPreferenceChange);
    };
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
      const response = Math.max(0, Math.min(1, springProgress(progress * SPRING_DURATION)));
      const next = from + (value - from) * response;
      displayed.current = next;
      node.textContent = progress === 1 ? String(value) : next.toFixed(precision);
      if (progress < 1) frame = window.requestAnimationFrame(tick);
    };
    const onPreferenceChange = () => { if (media?.matches) finish(); };
    frame = window.requestAnimationFrame(tick);
    media?.addEventListener?.("change", onPreferenceChange);
    return () => {
      window.cancelAnimationFrame(frame);
      media?.removeEventListener?.("change", onPreferenceChange);
    };
  }, [value]);

  return <span className={styles.number}><span className={styles.srOnly}>{value}</span><span aria-hidden="true" ref={element}>{value}</span></span>;
}

/** Move surviving course cards into their new slots without animating page layout. */
export function useLayoutMotion(root: RefObject<HTMLElement | null>, revision: string) {
  const positions = useRef(new Map<string, { left: number; top: number }>());
  const interrupted = useRef(new Map<string, { x: SpringValue; y: SpringValue }>());

  useLayoutEffect(() => {
    const container = root.current;
    const movingOffsets = interrupted.current;
    const nodes = Array.from(container?.querySelectorAll<HTMLElement>("[data-motion-key]") ?? []);
    const next = new Map(nodes.map((node) => [node.dataset.motionKey!, { left: node.offsetLeft, top: node.offsetTop }]));
    const animations: { key: string; animation: Animation; x: SpringValue; y: SpringValue }[] = [];
    if (!window.matchMedia?.(REDUCED_MOTION).matches) {
      for (const node of nodes) {
        const key = node.dataset.motionKey!;
        const previous = positions.current.get(key);
        const current = next.get(key)!;
        if (!previous || typeof node.animate !== "function") continue;
        const moving = movingOffsets.get(key);
        const x = { value: previous.left - current.left + (moving?.x.value ?? 0), velocity: moving?.x.velocity ?? 0 };
        const y = { value: previous.top - current.top + (moving?.y.value ?? 0), velocity: moving?.y.velocity ?? 0 };
        if (Math.abs(x.value) + Math.abs(y.value) < 1 && Math.abs(x.velocity) + Math.abs(y.velocity) < .1) continue;
        const animation = node.animate(springKeyframes((_, milliseconds) => {
          const nextX = milliseconds === SPRING_DURATION ? 0 : advanceSpring(x, 0, milliseconds / 1000).value;
          const nextY = milliseconds === SPRING_DURATION ? 0 : advanceSpring(y, 0, milliseconds / 1000).value;
          return { transform: `translate3d(${nextX}px, ${nextY}px, 0)` };
        }), { duration: SPRING_DURATION, easing: "linear" });
        animations.push({ key, animation, x, y });
      }
    }
    movingOffsets.clear();
    positions.current = next;
    const media = window.matchMedia?.(REDUCED_MOTION);
    const stop = () => { if (media?.matches) for (const { animation } of animations) animation.cancel(); };
    media?.addEventListener("change", stop);
    let previousWidth = container?.clientWidth;
    const resize = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => {
      if (!container || container.clientWidth === previousWidth) return;
      previousWidth = container.clientWidth;
      for (const { animation } of animations) animation.cancel();
      positions.current = new Map(nodes.map((node) => [node.dataset.motionKey!, { left: node.offsetLeft, top: node.offsetTop }]));
    }) : null;
    if (container) resize?.observe(container);
    return () => {
      for (const { key, animation, x, y } of animations) {
        const time = animation.currentTime;
        if (typeof time === "number" && time < SPRING_DURATION) {
          movingOffsets.set(key, {
            x: advanceSpring(x, 0, time / 1000), y: advanceSpring(y, 0, time / 1000),
          });
        }
        animation.cancel();
      }
      media?.removeEventListener("change", stop);
      resize?.disconnect();
    };
  }, [root, revision]);
}

/** Shared capsule for segmented controls; caller-owned buttons keep their semantics. */
export function MotionTabList({
  value, children, className = "", indicatorClassName, as: Tag = "div", ...props
}: HTMLAttributes<HTMLElement> & {
  value: string | number;
  indicatorClassName: string;
  as?: "div" | "nav";
}) {
  const container = useRef<HTMLElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  const geometry = useRef<Record<"x" | "y" | "width" | "height", SpringValue> | null>(null);

  useLayoutEffect(() => {
    const root = container.current;
    const pill = indicator.current;
    if (!root || !pill) return;
    const axes = ["x", "y", "width", "height"] as const;
    const media = window.matchMedia?.(REDUCED_MOTION);
    let target = { x: 0, y: 0, width: 0, height: 0 };
    let frame = 0;
    let lastTime = 0;
    const paint = () => {
      const position = geometry.current!;
      pill.style.width = `${position.width.value}px`;
      pill.style.height = `${position.height.value}px`;
      pill.style.transform = `translate3d(${position.x.value}px, ${position.y.value}px, 0)`;
      root.dataset.indicatorReady = "true";
    };
    const finish = () => {
      window.cancelAnimationFrame(frame);
      geometry.current = {
        x: { value: target.x, velocity: 0 }, y: { value: target.y, velocity: 0 },
        width: { value: target.width, velocity: 0 }, height: { value: target.height, velocity: 0 },
      };
      paint();
    };
    const tick = (now: number) => {
      const seconds = Math.max(0, (now - lastTime) / 1000);
      lastTime = now;
      for (const axis of axes) geometry.current![axis] = advanceSpring(geometry.current![axis], target[axis], seconds);
      const settled = axes.every((axis) => Math.abs(geometry.current![axis].value - target[axis]) < .02
        && Math.abs(geometry.current![axis].velocity) < .1);
      if (settled) finish();
      else {
        paint();
        frame = window.requestAnimationFrame(tick);
      }
    };
    const measure = () => {
      const active = root.querySelector<HTMLElement>('[aria-selected="true"], [aria-pressed="true"], [aria-current="step"]');
      if (!active?.offsetWidth || !active.offsetHeight) return;
      const next = { x: active.offsetLeft, y: active.offsetTop, width: active.offsetWidth, height: active.offsetHeight };
      if (geometry.current && axes.every((axis) => target[axis] === next[axis])) return;
      target = next;
      window.cancelAnimationFrame(frame);
      if (!geometry.current || !media || media.matches) finish();
      else {
        lastTime = performance.now();
        frame = window.requestAnimationFrame(tick);
      }
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(root);
    for (const button of root.querySelectorAll("button")) observer?.observe(button);
    const onPreferenceChange = () => { if (media?.matches) finish(); };
    media?.addEventListener("change", onPreferenceChange);
    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      media?.removeEventListener("change", onPreferenceChange);
    };
  }, [value]);

  return (
    <Tag {...props} className={`${className} ${styles.tabs}`} ref={(node) => { container.current = node; }}>
      <span aria-hidden="true" className={`${styles.indicator} ${indicatorClassName}`} ref={indicator} />
      {children}
    </Tag>
  );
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
  return (
    <MotionTabList aria-label={label} className={className} indicatorClassName={indicatorClassName} role="group" value={value}>
      {options.map((option) => (
        <button aria-pressed={value === option.value} className={value === option.value ? activeClassName : undefined} key={option.value} onClick={() => onChange(option.value)} type="button">
          {option.label}
        </button>
      ))}
    </MotionTabList>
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
