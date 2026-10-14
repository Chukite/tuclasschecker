import Lenis from "lenis";

/** Run the enhancement while it is scrolling, without an idle frame loop. */
export function createSmoothScroll() {
  let frame = 0;
  let disposed = false;
  let previousFrame: number | null = null;
  let scrollTime = 1;
  const schedule = () => {
    if (!disposed && !document.hidden && !frame && scroll.isScrolling === "smooth") frame = requestAnimationFrame(tick);
  };
  const scroll = new Lenis({
    autoRaf: false,
    lerp: 0.12,
    anchors: { onStart: schedule },
    allowNestedScroll: true,
    stopInertiaOnNavigate: true,
    respectReducedMotion: true,
    syncTouch: false,
  });
  const tick = (now: number) => {
    frame = 0;
    if (disposed || document.hidden) return;
    // Exclude idle time from Lenis's clock so a new gesture cannot jump ahead.
    if (previousFrame !== null) scrollTime += now - previousFrame;
    previousFrame = now;
    scroll.raf(scrollTime);
    if (scroll.isScrolling !== "smooth") previousFrame = null;
    schedule();
  };
  // Lenis emits this event before starting its interpolation.
  const onInput = () => queueMicrotask(schedule);
  const onVisibility = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    previousFrame = null;
    if (document.hidden) scroll.stop();
    else scroll.start();
  };
  scroll.on("virtual-scroll", onInput);
  scroll.on("scroll", schedule);
  document.addEventListener("visibilitychange", onVisibility);

  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    document.removeEventListener("visibilitychange", onVisibility);
    scroll.destroy();
  };
}
