"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { MousePointer2 } from "lucide-react";
import styles from "./GuideCursor.module.css";

type CursorPosition = { x: number; y: number; clicking: boolean };
export type GuideCursorAction = {
  target: string | ((root: HTMLElement) => HTMLElement | null);
  activate?: (target: HTMLElement) => void;
  click?: boolean;
  pause?: number;
};

/** Point to the rendered control, then use its own click handler. */
export function useGuideCursor(root: RefObject<HTMLElement | null>, actions: GuideCursorAction[]) {
  const [playing, setPlaying] = useState(false);
  const [session, setSession] = useState(0);
  const [position, setPosition] = useState<CursorPosition | null>(null);
  const actionRef = useRef(actions);
  const abortRef = useRef<AbortController | null>(null);
  const isActing = useRef(false);
  useEffect(() => { actionRef.current = actions; });

  const stop = useCallback(() => {
    abortRef.current?.abort();
    setPlaying(false);
    setPosition(null);
  }, []);
  const start = useCallback(() => {
    abortRef.current?.abort();
    setPosition(null);
    setSession((value) => value + 1);
    setPlaying(true);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const controller = new AbortController();
    abortRef.current = controller;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wait = (milliseconds: number) => new Promise<boolean>((resolve) => {
      if (controller.signal.aborted) { resolve(false); return; }
      const onAbort = () => { window.clearTimeout(timer); resolve(false); };
      const timer = window.setTimeout(() => {
        controller.signal.removeEventListener("abort", onAbort);
        resolve(true);
      }, milliseconds);
      controller.signal.addEventListener("abort", onAbort, { once: true });
    });
    let highlighted: HTMLElement | null = null;
    const play = async () => {
      if (!await wait(450)) return;
      for (const action of actionRef.current) {
        if (controller.signal.aborted || !root.current) return;
        const target = typeof action.target === "string"
          ? root.current.querySelector<HTMLElement>(action.target) : action.target(root.current);
        if (!target || target.hasAttribute("disabled")) break;
        target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
        const parentBox = root.current.getBoundingClientRect();
        const targetBox = target.getBoundingClientRect();
        const x = targetBox.left - parentBox.left + targetBox.width * .55;
        const y = targetBox.top - parentBox.top + targetBox.height * .55;
        if (!reduced) {
          setPosition((previous) => previous ?? { x: Math.max(16, x - 90), y: Math.max(16, y - 65), clicking: false });
          if (!await wait(60)) return;
          setPosition({ x, y, clicking: false });
        }
        highlighted = target;
        target.setAttribute("data-guide-cursor-target", "");
        if (!await wait(reduced ? 450 : 950)) return;
        if (!reduced && action.click !== false) setPosition({ x, y, clicking: true });
        if (!await wait(reduced ? 0 : 180)) return;
        isActing.current = true;
        try {
          if (action.activate) action.activate(target);
          else if (action.click !== false) target.click();
        } finally { isActing.current = false; }
        target.removeAttribute("data-guide-cursor-target");
        highlighted = null;
        if (!reduced) setPosition({ x, y, clicking: false });
        if (!await wait(action.pause ?? 1400)) return;
      }
      setPosition(null);
      setPlaying(false);
    };
    void play();
    return () => {
      controller.abort();
      highlighted?.removeAttribute("data-guide-cursor-target");
      isActing.current = false;
    };
  }, [playing, session, root]);

  return { playing, start, stop, position, isActing };
}

export default function GuideCursor({ position }: { position: CursorPosition | null }) {
  if (!position) return null;
  return <span aria-hidden="true" className={styles.cursor} data-clicking={position.clicking}
    style={{ transform: `translate3d(${position.x}px, ${position.y}px, 0)` }}>
    <span className={styles.ripple} />
    <MousePointer2 className={styles.pointer} fill="white" size={30} stroke="#17201d" strokeWidth={1.8} />
  </span>;
}
