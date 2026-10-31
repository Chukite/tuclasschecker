import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  options: {} as { autoRaf?: boolean; anchors?: { onStart?: () => void } },
  scrolling: false as false | "smooth",
  listeners: new Map<string, () => void>(),
  raf: vi.fn(), stop: vi.fn(), start: vi.fn(), destroy: vi.fn(),
}));
vi.mock("lenis", () => ({ default: class {
  constructor(options: typeof state.options) { state.options = options; }
  get isScrolling() { return state.scrolling; }
  on(event: string, callback: () => void) { state.listeners.set(event, callback); }
  raf = state.raf; stop = state.stop; start = state.start; destroy = state.destroy;
} }));

import { createSmoothScroll } from "./smooth-scroll";

describe("smooth scrolling frame budget", () => {
  const frames = new Map<number, FrameRequestCallback>();
  let id = 0;
  function advance(now: number) {
    const callbacks = [...frames.values()];
    frames.clear();
    callbacks.forEach((callback) => callback(now));
  }
  beforeEach(() => {
    vi.clearAllMocks();
    frames.clear(); state.listeners.clear(); state.scrolling = false; id = 0;
    vi.stubGlobal("requestAnimationFrame", vi.fn((callback: FrameRequestCallback) => { frames.set(++id, callback); return id; }));
    vi.stubGlobal("cancelAnimationFrame", vi.fn((frame: number) => frames.delete(frame)));
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it("does no frame work while idle and stops when interpolation finishes", async () => {
    const cleanup = createSmoothScroll();
    expect(state.options.autoRaf).toBe(false);
    expect(frames.size).toBe(0);
    state.listeners.get("virtual-scroll")?.();
    state.scrolling = "smooth";
    await Promise.resolve();
    expect(frames.size).toBe(1);
    advance(100);
    expect(frames.size).toBe(1);
    state.raf.mockImplementationOnce(() => { state.scrolling = false; });
    advance(116);
    expect(frames.size).toBe(0);
    cleanup();
  });

  it("starts anchor animation and excludes long idle gaps from the animation clock", () => {
    const cleanup = createSmoothScroll();
    state.scrolling = "smooth";
    state.options.anchors?.onStart?.();
    advance(100);
    state.raf.mockImplementationOnce(() => { state.scrolling = false; });
    advance(116);
    state.scrolling = "smooth";
    state.options.anchors?.onStart?.();
    advance(20_000);
    expect(state.raf.mock.calls.map(([time]) => time)).toEqual([1, 17, 17]);
    cleanup();
  });

  it("cancels pending input work when the page or effect is no longer active", async () => {
    const cleanup = createSmoothScroll();
    state.scrolling = "smooth";
    state.options.anchors?.onStart?.();
    vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(frames.size).toBe(0);
    expect(state.stop).toHaveBeenCalledOnce();
    state.listeners.get("virtual-scroll")?.();
    cleanup();
    await Promise.resolve();
    expect(frames.size).toBe(0);
    expect(state.destroy).toHaveBeenCalledOnce();
  });
});
