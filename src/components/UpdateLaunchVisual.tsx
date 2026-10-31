"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import type { Language } from "@/lib/types";
import { createLaunchRenderer, type LaunchRenderer } from "./update-launch-renderer";
import styles from "./UpdatePage.module.css";

export default function UpdateLaunchVisual({ language }: { language: Language }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<LaunchRenderer | null>(null);
  const [reducedMotion, setReducedMotion] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const hero = canvas?.closest<HTMLElement>("[data-launch-hero]");
    const sequence = hero?.closest<HTMLElement>("[data-launch-sequence]");
    if (!canvas || !hero || !sequence || reducedMotion === null) return;

    const renderer = createLaunchRenderer(canvas, hero, sequence, reducedMotion, () => {
      sequence.dataset.renderer = "fallback";
      hero.style.setProperty("--launch-progress", "0");
      hero.dataset.expanded = "false";
      setReady(false);
    });
    sequence.dataset.renderer = renderer ? "gpu" : "fallback";
    rendererRef.current = renderer;
    setReady(Boolean(renderer));
    return () => {
      renderer?.dispose();
      rendererRef.current = null;
    };
  }, [reducedMotion]);

  useEffect(() => {
    rendererRef.current?.pause(paused);
  }, [paused, reducedMotion]);

  const replay = () => {
    setPaused(false);
    rendererRef.current?.replay();
  };
  const th = language === "th";
  const interactive = ready && reducedMotion === false;
  const canRotate = interactive && !paused;

  return (
    <>
      <div className={styles.launchField}>
        <canvas
          aria-label={canRotate
            ? th ? "ลากหรือใช้ปุ่มลูกศรเพื่อหมุนกลุ่มดาว TU" : "Drag or use arrow keys to rotate the TU star field"
            : th ? "กลุ่มดาวรูปสัญลักษณ์ TU" : "A star field forming the TU mark"}
          className={`${styles.launchCanvas} ${ready ? styles.launchCanvasReady : ""}`}
          ref={canvasRef}
          role={canRotate ? "button" : "img"}
          tabIndex={canRotate ? 0 : -1}
        />
      </div>
      {interactive && (
        <div aria-label={th ? "ควบคุมภาพเคลื่อนไหว" : "Animation controls"} className={styles.launchControls} role="group">
          <button
            aria-label={paused
              ? th ? "เล่นภาพเคลื่อนไหว" : "Play animation"
              : th ? "หยุดภาพเคลื่อนไหวชั่วคราว" : "Pause animation"}
            className={styles.replayButton}
            onClick={() => setPaused((value) => !value)}
            type="button"
          >
            {paused ? <Play aria-hidden="true" size={16} /> : <Pause aria-hidden="true" size={16} />}
          </button>
          <button
            aria-label={th ? "เล่นภาพเปิดตัวอีกครั้ง" : "Replay launch animation"}
            className={styles.replayButton}
            onClick={replay}
            type="button"
          >
            <RotateCcw aria-hidden="true" size={17} />
          </button>
        </div>
      )}
    </>
  );
}
