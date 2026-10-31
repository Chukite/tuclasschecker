import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useRef } from "react";
import { MotionPresence, MotionTabList, useLayoutMotion } from "./Motion";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function motionPreference(reduced = false) {
  const listeners = new Set<() => void>();
  const media = {
    matches: reduced,
    addEventListener: (_: string, callback: () => void) => listeners.add(callback),
    removeEventListener: (_: string, callback: () => void) => listeners.delete(callback),
  };
  vi.stubGlobal("matchMedia", () => media);
  return { reduce: () => { media.matches = true; for (const listener of listeners) listener(); } };
}

describe("shared motion", () => {
  it("removes a closing dialog from interaction immediately and releases it after its exit", async () => {
    motionPreference();
    vi.useFakeTimers();
    const overlay = <div><section aria-label="Example" role="dialog"><button>Close</button></section></div>;
    const view = render(<MotionPresence>{overlay}</MotionPresence>);

    view.rerender(<MotionPresence>{null}</MotionPresence>);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(view.container.firstElementChild).toHaveAttribute("inert");
    expect(view.container.firstElementChild).toHaveAttribute("data-motion-state", "closing");
    await act(async () => { await vi.advanceTimersByTimeAsync(180); });
    expect(view.container).toBeEmptyDOMElement();
  });

  it("keeps a quickly reopened dialog interactive after the previous exit would have ended", async () => {
    motionPreference();
    vi.useFakeTimers();
    const overlay = <div><section aria-label="Example" role="dialog" /></div>;
    const view = render(<MotionPresence>{overlay}</MotionPresence>);
    view.rerender(<MotionPresence>{null}</MotionPresence>);
    await act(async () => { await vi.advanceTimersByTimeAsync(80); });
    view.rerender(<MotionPresence>{overlay}</MotionPresence>);
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(view.container.firstElementChild).not.toHaveAttribute("inert");
  });

  it("skips dialog retention when reduced motion is enabled", () => {
    motionPreference(true);
    const view = render(<MotionPresence><div><section role="dialog" /></div></MotionPresence>);
    view.rerender(<MotionPresence>{null}</MotionPresence>);
    expect(view.container).toBeEmptyDOMElement();
  });

  it("releases a closing dialog when reduced motion is enabled mid-exit", () => {
    const preference = motionPreference();
    const view = render(<MotionPresence><div><section role="dialog" /></div></MotionPresence>);
    view.rerender(<MotionPresence>{null}</MotionPresence>);
    act(() => preference.reduce());
    expect(view.container).toBeEmptyDOMElement();
  });
});

function springClock() {
  const frames = new Map<number, FrameRequestCallback>();
  let now = 0;
  let sequence = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
    frames.set(++sequence, callback);
    return sequence;
  });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => { frames.delete(id); });
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(80);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(40);
  vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockReturnValue(0);
  vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) {
    return Number(this.dataset.x ?? 0);
  });
  return {
    frames,
    advance(milliseconds: number) {
      act(() => {
        for (let elapsed = 0; elapsed < milliseconds; elapsed += 16) {
          now += 16;
          const current = [...frames.values()];
          frames.clear();
          for (const callback of current) callback(now);
        }
      });
    },
  };
}

function tabs(value: number) {
  return <MotionTabList indicatorClassName="test-indicator" role="tablist" value={value}>
    {[0, 1, 2].map((item) => <button aria-selected={value === item} data-x={item * 90} key={item} role="tab">Tab {item}</button>)}
  </MotionTabList>;
}

describe("spring selection indicator", () => {
  it("retargets from the visible position during rapid switching and settles on the last tab", () => {
    motionPreference();
    const clock = springClock();
    const view = render(tabs(0));
    const indicator = view.container.querySelector<HTMLElement>(".test-indicator")!;
    view.rerender(tabs(2));
    clock.advance(64);
    const moving = indicator.style.transform;
    expect(moving).not.toBe("translate3d(0px, 0px, 0)");
    view.rerender(tabs(1));
    expect(indicator.style.transform).toBe(moving);
    clock.advance(1200);
    expect(indicator.style.transform).toBe("translate3d(90px, 0px, 0)");
    expect(clock.frames.size).toBe(0);
  });

  it("finishes immediately when reduced motion is enabled during a spring", () => {
    const preference = motionPreference();
    const clock = springClock();
    const view = render(tabs(0));
    view.rerender(tabs(2));
    clock.advance(48);
    act(() => preference.reduce());
    expect(view.container.querySelector<HTMLElement>(".test-indicator")!.style.transform).toBe("translate3d(180px, 0px, 0)");
    expect(clock.frames.size).toBe(0);
  });
});

function MovingCourse({ revision }: { revision: string }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutMotion(root, revision);
  return <div ref={root}><article data-motion-key="course">Course</article></div>;
}

it("keeps a moving course at its visible position when another layout change interrupts it", () => {
  motionPreference();
  const view = render(<MovingCourse revision="initial" />);
  const course = view.container.querySelector("article")!;
  let top = 100;
  Object.defineProperty(course, "offsetTop", { configurable: true, get: () => top });
  const animation = { currentTime: 105, cancel: vi.fn() };
  const animate = vi.fn().mockReturnValue(animation);
  Object.defineProperty(course, "animate", { configurable: true, value: animate });

  view.rerender(<MovingCourse revision="first-move" />);
  const firstFrames = animate.mock.calls[0][0] as Keyframe[];
  const y = (frame: Keyframe) => Number(String(frame.transform).match(/translate3d\([^,]+, ([^p]+)px/)?.[1]);
  // Sample seven is 105ms into the first animation, matching currentTime.
  const before = top + y(firstFrames[7]);
  top = 50;
  view.rerender(<MovingCourse revision="interrupted" />);
  const nextFrames = animate.mock.calls[1][0] as Keyframe[];
  expect(top + y(nextFrames[0])).toBeCloseTo(before, 5);
  expect(animation.cancel).toHaveBeenCalled();
});
