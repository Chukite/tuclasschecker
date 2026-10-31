"use client";

import { useEffect, useRef } from "react";
import { mount } from "@/components/ascii/mount";
import * as alpineDawn from "@/components/ascii/pieces/alpine-dawn";
import type { Frame } from "@/components/ascii/types";
import styles from "./stats.module.css";

export default function StatsScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<Frame | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !canvas.getContext("2d")) return;
    frameRef.current ??= alpineDawn.default();
    const frame = frameRef.current;
    return mount(canvas, { meta: alpineDawn.meta, default: () => frame });
  }, []);

  return (
    <div aria-hidden="true" className={styles.stage} style={{ backgroundColor: alpineDawn.meta.ground }}>
      <div className={styles.scene}>
        <canvas className={styles.canvas} height={1000} ref={canvasRef} width={2000} />
      </div>
    </div>
  );
}
