"use client";

import { useEffect, useRef } from "react";
import { mount } from "@/components/ascii/mount";
import * as earthrise from "@/components/ascii/pieces/earthrise";
import type { Frame } from "@/components/ascii/types";
import type { Language } from "@/lib/types";
import styles from "./credit.module.css";

/** The original ascii.rest Earthrise, rendered locally with its palette. */
export default function CreditHeroVisual({ language }: { language: Language }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<Frame | null>(null);
  const th = language === "th";

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Reuse the precomputed lunar terrain when React remounts the effect.
    frameRef.current ??= earthrise.default();
    const renderFrame = frameRef.current;
    const piece = {
      meta: earthrise.meta,
      default: () => renderFrame,
    };
    // mount handles visibility, resizing, reduced motion and listener cleanup.
    return mount(canvas, piece);
  }, []);

  return (
    <figure className={styles.earthrise}>
      <div className={styles.sceneViewport}>
        <canvas aria-label={th ? "ศิลปะ ASCII โลกค่อย ๆ หมุนเหนือขอบฟ้าดวงจันทร์ที่เต็มไปด้วยหลุมอุกกาบาต" : "ASCII art of Earth slowly turning above a cratered lunar horizon"} className={styles.earthriseCanvas} height={600} ref={canvasRef} role="img" width={1200} />
      </div>
      <figcaption className={styles.sceneCaption}>
        <a href="https://ascii.rest/earthrise/" rel="noreferrer" target="_blank">earthrise by ascii.rest <span aria-hidden="true">↗</span></a>
      </figcaption>
    </figure>
  );
}
