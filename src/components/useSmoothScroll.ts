"use client";

import { useEffect } from "react";
import "lenis/dist/lenis.css";

export function useSmoothScroll() {
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false;
    let generation = 0;
    let cleanup: (() => void) | undefined;
    const update = () => {
      const currentGeneration = ++generation;
      cleanup?.();
      cleanup = undefined;
      if (disposed || media.matches) return;
      void import("@/lib/smooth-scroll").then(({ createSmoothScroll }) => {
        if (!disposed && currentGeneration === generation) cleanup = createSmoothScroll();
      }).catch(() => { /* Native scrolling remains available if the enhancement cannot load. */ });
    };
    update();
    media.addEventListener("change", update);
    return () => {
      disposed = true;
      generation += 1;
      media.removeEventListener("change", update);
      cleanup?.();
    };
  }, []);
}
