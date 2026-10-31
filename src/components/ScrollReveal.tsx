"use client";

import { useEffect, useMemo, useRef } from "react";
import type { CSSProperties } from "react";
import styles from "./ScrollReveal.module.css";

/** Play a staggered blur and fade once when the text enters the viewport. */
export default function ScrollReveal({ children, locale }: { children: string; locale: string }) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const segments = useMemo(() => {
    // Thai words need language-aware boundaries rather than splitting on spaces.
    if (typeof Intl.Segmenter === "undefined") return children.split(/(\s+)/u);
    const segmenter = new Intl.Segmenter(locale, { granularity: "word" });
    return Array.from(segmenter.segment(children), ({ segment }) => segment);
  }, [children, locale]);
  const wordCount = segments.filter((segment) => /\S/u.test(segment)).length;
  const stagger = Math.min(32, 320 / Math.max(1, wordCount - 1));

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !("IntersectionObserver" in window)) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    // Content stays readable before hydration and when motion is reduced.
    if (media.matches) return;
    let observer: IntersectionObserver | undefined;
    const observe = () => {
      observer?.disconnect();
      observer = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.2)) return;
        root.dataset.scrollReveal = "visible";
        observer?.disconnect();
        window.removeEventListener("resize", observe);
      }, {
        threshold: 0.2,
        // Wait until the text reaches the lower third, away from the bottom edge.
        rootMargin: `0px 0px -${Math.round(window.innerHeight * 0.24)}px 0px`,
      });
      observer.observe(root);
    };
    const settle = () => {
      if (!media.matches) return;
      root.dataset.scrollReveal = "settled";
      observer?.disconnect();
      window.removeEventListener("resize", observe);
    };

    root.dataset.scrollReveal = "pending";
    observe();
    window.addEventListener("resize", observe);
    media.addEventListener("change", settle);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", observe);
      media.removeEventListener("change", settle);
      root.dataset.scrollReveal = "";
    };
  }, [children, locale]);

  let wordIndex = 0;
  return (
    <span className={styles.text} data-scroll-reveal="" ref={rootRef}>
      {segments.map((segment, index) => /\S/u.test(segment) ? (
        <span className={styles.word} data-scroll-reveal-word="" key={index} style={{ "--scroll-reveal-delay": `${wordIndex++ * stagger}ms` } as CSSProperties}>{segment}</span>
      ) : segment)}
    </span>
  );
}
