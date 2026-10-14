"use client";

import { useEffect, useRef } from "react";
import type { LiquidGlass } from "@ybouane/liquidglass";
import styles from "./LiquidGlassSurface.module.css";

/** A decorative shader layer. React keeps ownership of all text and controls;
 * the library only captures the small, empty lens and its canvas backdrop. */
export default function LiquidGlassSurface() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const host = root?.parentElement;
    if (!root || !host || typeof IntersectionObserver === "undefined" || typeof ResizeObserver === "undefined") return;

    const reducedTransparency = matchMedia("(prefers-reduced-transparency: reduce)");
    let visible = false;
    let disposed = false;
    let generation = 0;
    let frame = 0;
    let instance: LiquidGlass | undefined;
    let failed = false;
    let activeSize = "";

    const stop = () => {
      generation += 1;
      if (instance) destroyGlass(instance);
      instance = undefined;
      activeSize = "";
      root.replaceChildren();
      delete root.dataset.ready;
    };

    const update = async () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      const dpr = window.devicePixelRatio || 1;
      const enabled = document.documentElement.dataset.liquidGlass === "on"
        && !reducedTransparency.matches && !document.hidden && visible && !failed;
      // Bound GPU memory on high-density phones and long, populated schedules.
      const withinBudget = width * height * dpr * dpr <= 4_000_000
        && Math.max(width, height) * dpr <= 4096;
      if (!enabled || !withinBudget || width < 1 || height < 1) {
        if (activeSize) stop();
        return;
      }
      const radius = parseFloat(getComputedStyle(host).borderTopLeftRadius) || 20;
      const size = `${width}:${height}:${dpr}:${radius}`;
      if (activeSize === size) return;
      stop();
      activeSize = size;
      const currentGeneration = generation;

      // Each async initialization owns its own detached-able stage. A late
      // completion cannot remove a newer instance's canvas after a theme swap.
      const stage = document.createElement("div");
      stage.className = styles.stage;
      const background = document.createElement("canvas");
      background.className = styles.backdrop;
      background.width = Math.ceil(width);
      background.height = Math.ceil(height);
      const context = background.getContext("2d");
      if (!context) { failed = true; stop(); return; }
      paintBackdrop(context, width, height);
      const lens = document.createElement("div");
      lens.className = styles.lens;
      stage.append(background, lens);
      root.append(stage);

      try {
        // Check support before the library allocates/injects its own renderer.
        const probe = document.createElement("canvas").getContext("webgl");
        if (!probe) { failed = true; stop(); return; }
        probe.getExtension("WEBGL_lose_context")?.loseContext();
        const { LiquidGlass: Glass } = await import("@ybouane/liquidglass");
        if (disposed || currentGeneration !== generation) return;
        const glass = await Glass.init({
          root: stage,
          glassElements: [lens],
          defaults: {
            cornerRadius: radius,
            zRadius: 14,
            refraction: .7,
            blurAmount: .08,
            chromAberration: .025,
            edgeHighlight: .12,
            specular: .04,
            fresnel: .5,
            shadowOpacity: 0,
            brightness: -.04,
            saturation: -.15,
          },
        });
        if (disposed || currentGeneration !== generation) { destroyGlass(glass); return; }
        instance = glass;
        // init() schedules the first shader frame; reveal only after it paints.
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        if (!disposed && currentGeneration === generation) root.dataset.ready = "true";
      } catch {
        // The CSS material is complete on its own (including CSP/WebGL failure).
        if (!disposed && currentGeneration === generation) { failed = true; stop(); }
      }
    };

    const scheduleUpdate = () => {
      window.clearTimeout(frame);
      frame = window.setTimeout(() => { void update(); }, 100);
    };
    const themeObserver = new MutationObserver(scheduleUpdate);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-liquid-glass"] });
    const resizeObserver = new ResizeObserver(scheduleUpdate);
    resizeObserver.observe(host);
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      scheduleUpdate();
    });
    visibilityObserver.observe(host);
    const followScroll = () => { root.style.transform = `translateY(${host.scrollTop}px)`; };
    host.addEventListener("scroll", followScroll, { passive: true });
    reducedTransparency.addEventListener("change", scheduleUpdate);
    document.addEventListener("visibilitychange", scheduleUpdate);

    return () => {
      disposed = true;
      window.clearTimeout(frame);
      themeObserver.disconnect();
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      host.removeEventListener("scroll", followScroll);
      reducedTransparency.removeEventListener("change", scheduleUpdate);
      document.removeEventListener("visibilitychange", scheduleUpdate);
      stop();
    };
  }, []);

  return <div aria-hidden="true" className={styles.surface} data-liquid-glass-surface="" ref={rootRef} />;
}

function destroyGlass(glass: LiquidGlass) {
  // The library frees textures, but explicit context loss also releases the
  // browser's limited context slot before another resize/theme initialization.
  const context = glass.renderer.gl.getExtension("WEBGL_lose_context");
  glass.destroy();
  context?.loseContext();
}

function paintBackdrop(context: CanvasRenderingContext2D, width: number, height: number) {
  const wash = context.createLinearGradient(0, 0, width, height);
  wash.addColorStop(0, "#eddae4");
  wash.addColorStop(.46, "#f2f5f9");
  wash.addColorStop(1, "#cddfea");
  context.fillStyle = wash;
  context.fillRect(0, 0, width, height);

  // A quiet curved ribbon gives the lens an edge to refract, in TU crimson.
  // It is painted once per size; there is no continuously animated backdrop.
  const ribbon = context.createLinearGradient(0, 0, width, height);
  ribbon.addColorStop(0, "rgba(166,29,63,.12)");
  ribbon.addColorStop(.5, "rgba(190,153,173,.04)");
  ribbon.addColorStop(1, "rgba(109,151,188,.13)");
  context.strokeStyle = ribbon;
  context.lineWidth = Math.max(24, Math.min(width, height) * .24);
  context.beginPath();
  context.moveTo(-width * .1, height * .5);
  context.bezierCurveTo(width * .25, -height * .4, width * .5, height * 1.2, width * 1.1, height * .35);
  context.stroke();
}
