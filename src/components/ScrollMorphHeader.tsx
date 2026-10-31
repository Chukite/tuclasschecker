"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Menu } from "lucide-react";
import type { Language } from "@/lib/types";
import { SPRING_DURATION } from "@/lib/motion";
import styles from "./ScrollMorphHeader.module.css";

const TOP_ZONE = 24;
const COLLAPSE_AFTER = 96;
const DOWN_TRAVEL = 18;
const UP_TRAVEL = 10;
// Match the longest geometry transition in the motion stylesheet.
const MORPH_DURATION = SPRING_DURATION;

type HeaderGeometry = {
  top: number;
  right: number;
  width: number;
  height: number;
  contentRight: number;
  contentWidth: number;
  contentHeight: number;
  radius: number;
};

/** Adds motion around the existing header's styles and children. The empty
 * measuring element keeps its original space and responsive/theme geometry. */
export default function ScrollMorphHeader({ children, className, language, surface }: {
  children: ReactNode;
  className: string;
  language: Language;
  surface?: ReactNode;
}) {
  const contentId = useId();
  const slotRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const collapsedRef = useRef(false);
  const manualOpenUntilY = useRef<number | null>(null);
  const restoreKeyboardFocus = useRef(false);
  const [geometry, setGeometry] = useState<HeaderGeometry | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [morphing, setMorphing] = useState(false);

  useLayoutEffect(() => {
    const marker = measureRef.current;
    const slot = slotRef.current;
    if (!marker || !slot) return;

    const measure = () => {
      const rect = marker.getBoundingClientRect();
      if (!rect.width) return;
      const css = getComputedStyle(marker);
      const paddingLeft = parseFloat(css.paddingLeft) || 0;
      const paddingRight = parseFloat(css.paddingRight) || 0;
      const next: HeaderGeometry = {
        top: marker.offsetTop,
        right: slot.clientWidth - marker.offsetLeft - rect.width,
        width: rect.width,
        height: rect.height,
        contentRight: paddingRight,
        contentWidth: marker.clientWidth - paddingLeft - paddingRight,
        contentHeight: marker.clientHeight,
        // CSS uses a capsule radius; interpolate the rendered radius, not 999px.
        radius: Math.min(parseFloat(css.borderTopLeftRadius) || 0, rect.height / 2),
      };
      setGeometry((current) => current && Object.keys(next).every(
        (key) => current[key as keyof HeaderGeometry] === next[key as keyof HeaderGeometry],
      ) ? current : next);
    };

    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(marker);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const changeCollapsed = useCallback((next: boolean) => {
    if (collapsedRef.current === next) return;
    collapsedRef.current = next;
    setMorphing(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    setCollapsed(next);
  }, []);

  useEffect(() => {
    let previousY = Math.max(0, window.scrollY);
    let direction = 0;
    let travel = 0;
    let frame = 0;

    const update = () => {
      frame = 0;
      // Ignore rubber-band overscroll at both ends of the page.
      const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const y = Math.max(0, Math.min(window.scrollY, maxY));
      const delta = y - previousY;
      previousY = y;

      if (y <= TOP_ZONE) {
        travel = 0;
        direction = 0;
        manualOpenUntilY.current = null;
        changeCollapsed(false);
        return;
      }
      if (Math.abs(delta) < .5) return;
      const nextDirection = Math.sign(delta);
      if (nextDirection !== direction) travel = 0;
      direction = nextDirection;
      travel += Math.abs(delta);

      if (direction < 0) {
        manualOpenUntilY.current = null;
        if (travel >= UP_TRAVEL) changeCollapsed(false);
        return;
      }
      if (y < COLLAPSE_AFTER || travel < DOWN_TRAVEL) return;
      if (manualOpenUntilY.current !== null && y < manualOpenUntilY.current) return;

      // An open dropdown or keyboard interaction must remain usable.
      const content = contentRef.current;
      const focused = document.activeElement;
      if (content?.querySelector('[aria-expanded="true"], [role="dialog"]')) return;
      if (focused instanceof HTMLElement && content?.contains(focused) && focused.matches(":focus-visible")) return;
      changeCollapsed(true);
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const initialFrame = window.requestAnimationFrame(() => {
      if (window.scrollY > COLLAPSE_AFTER) changeCollapsed(true);
    });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(initialFrame);
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, [changeCollapsed]);

  useEffect(() => {
    if (morphing) {
      // Also finish if a resize or reduced-motion change cancels transitionend.
      const timer = window.setTimeout(() => setMorphing(false), MORPH_DURATION + 50);
      return () => window.clearTimeout(timer);
    }
    if (!collapsed && restoreKeyboardFocus.current) {
      restoreKeyboardFocus.current = false;
      contentRef.current?.querySelector<HTMLElement>('a[href], button:not(:disabled)')?.focus({ preventScroll: true });
    }
  }, [collapsed, morphing]);

  const shellStyle: CSSProperties = geometry ? {
    position: "absolute",
    margin: 0,
    padding: 0,
    left: "auto",
    right: geometry.right,
    top: geometry.top,
    width: collapsed ? 64 : geometry.width,
    height: collapsed ? 48 : geometry.height,
    borderRadius: collapsed ? 24 : geometry.radius,
  } : { position: "absolute", top: 0, left: 0, right: 0 };

  return (
    <div className={styles.slot} ref={slotRef}>
      <div aria-hidden="true" className={`${className} ${styles.measure}`} ref={measureRef} style={{ position: "relative", top: 0 }} />
      <header
        className={`${className} ${styles.shell}`}
        data-collapsed={collapsed}
        data-morphing={morphing}
        data-ready={!!geometry}
        onTransitionEnd={(event) => {
          if (event.target === event.currentTarget && event.propertyName === "width") setMorphing(false);
        }}
        style={shellStyle}
      >
        {surface}
        <div
          aria-hidden={collapsed || undefined}
          className={styles.content}
          id={contentId}
          inert={collapsed}
          ref={contentRef}
          style={geometry ? { right: geometry.contentRight, width: geometry.contentWidth, height: geometry.contentHeight } : undefined}
        >
          {children}
        </div>
        <button
          aria-controls={contentId}
          aria-expanded={!collapsed}
          aria-hidden={!collapsed}
          aria-label={language === "th" ? "เปิดเมนูนำทาง" : "Expand navigation"}
          className={styles.trigger}
          onClick={(event) => {
            restoreKeyboardFocus.current = event.detail === 0;
            if (event.detail !== 0) event.currentTarget.blur();
            manualOpenUntilY.current = window.scrollY + 48;
            changeCollapsed(false);
          }}
          tabIndex={collapsed ? 0 : -1}
          type="button"
        >
          <Menu aria-hidden="true" size={22} strokeWidth={2} />
        </button>
      </header>
    </div>
  );
}
