"use client";

import { useEffect, useRef } from "react";
import { mount } from "@/components/ascii/mount";
import type { Frame, Meta } from "@/components/ascii/types";
import { refractScene, RIPPLE_LIFETIME, type SceneRipple } from "./ascii-interaction";
import styles from "./stats.module.css";

export default function InteractiveAsciiBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const surface = canvas?.parentElement;
    if (!canvas || !surface || !canvas.getContext("2d")) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stop = () => {};
    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let time = 0;
    let lastRippleAt = -Infinity;
    let ripples: SceneRipple[] = [];

    const resize = () => {
      if (surface.clientWidth === width && surface.clientHeight === height) return;
      stop();
      width = surface.clientWidth;
      height = surface.clientHeight;
      if (!width || !height) return;
      cols = Math.max(8, Math.round(width / 12));
      rows = Math.max(4, Math.round(height / 12));
      ripples = [];
      const startTime = time;
      const particles = Array.from({ length: Math.ceil(cols * rows / 60) }, (_, index) => ({
        index: ((index * 7919 + 137) % (cols * rows)),
        phase: index * 2.39996,
      }));
      const meta: Meta = {
        name: "interactive dots",
        category: "effects",
        note: "independent mouse and touch ripples",
        cols,
        rows,
        cell: 1,
        fps: 20,
        palette: ["#2a1c36", "#a878b0", "#b58a62"],
      };
      const frame: Frame = (elapsed, env) => {
        time = startTime + elapsed;
        const glyphs = new Array<string>(cols * rows).fill(" ");
        for (const particle of particles) {
          glyphs[particle.index] = Math.sin(time * .65 + particle.phase) > .7 ? "·" : ".";
        }
        env?.color?.fill(0);
        const lines = Array.from({ length: rows }, (_, row) => glyphs.slice(row * cols, (row + 1) * cols).join(""));
        ripples = ripples.filter((ripple) => time - ripple.born < RIPPLE_LIFETIME);
        return refractScene(lines.join("\n"), env, ripples, time, cols, rows);
      };
      stop = mount(canvas, { meta, default: () => frame });
    };

    const disturb = (event: PointerEvent, strength: number) => {
      if (reducedMotion.matches) return;
      if (strength < 1 && time - lastRippleAt < .12) return;
      const rect = surface.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      lastRippleAt = time;
      ripples.push({
        x: (event.clientX - rect.left) / rect.width * cols,
        y: (event.clientY - rect.top) / rect.height * rows,
        born: time,
        strength,
      });
      if (ripples.length > 7) ripples.shift();
    };
    const onMove = (event: PointerEvent) => disturb(event, event.pointerType === "touch" ? .85 : .55);
    const onDown = (event: PointerEvent) => disturb(event, 1);
    const observer = new ResizeObserver(resize);
    resize();
    observer.observe(surface);
    surface.addEventListener("pointermove", onMove, { passive: true });
    surface.addEventListener("pointerdown", onDown, { passive: true });
    return () => {
      stop();
      observer.disconnect();
      surface.removeEventListener("pointermove", onMove);
      surface.removeEventListener("pointerdown", onDown);
    };
  }, []);

  return <canvas aria-hidden="true" className={styles.ambientCanvas} ref={canvasRef} />;
}
