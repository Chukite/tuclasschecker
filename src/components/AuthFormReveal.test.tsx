import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AuthFormReveal from "./AuthFormReveal";

function motion(reduced = false) {
  let now = 0;
  let id = 0;
  const frames = new Map<number, FrameRequestCallback>();
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: reduced, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(120);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ height: 100 } as DOMRect);
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => { frames.set(++id, callback); return id; });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation((frame) => { frames.delete(frame); });
  return {
    advance(count: number) {
      for (let index = 0; index < count; index++) act(() => {
        now += 16;
        const callbacks = Array.from(frames.values());
        frames.clear();
        callbacks.forEach((callback) => callback(now));
      });
    },
    frames,
  };
}

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("auth form layout morph", () => {
  it("reverses from its current height and keeps the existing content during the spring", () => {
    const animation = motion();
    const content = <input aria-label="Confirmation" />;
    const view = render(<AuthFormReveal open={false}>{content}</AuthFormReveal>);
    const wrapper = view.container.firstElementChild as HTMLDivElement;
    expect(screen.queryByLabelText("Confirmation")).not.toBeInTheDocument();
    view.rerender(<AuthFormReveal open>{content}</AuthFormReveal>);
    const input = screen.getByLabelText("Confirmation");
    expect(wrapper.style.height).toBe("0px");
    animation.advance(6);
    const expandingHeight = parseFloat(wrapper.style.height);
    expect(expandingHeight).toBeGreaterThan(0);
    expect(expandingHeight).toBeLessThan(120);

    view.rerender(<AuthFormReveal open={false}>{content}</AuthFormReveal>);
    expect(parseFloat(wrapper.style.height)).toBeCloseTo(expandingHeight);
    expect(wrapper).toHaveAttribute("inert");
    expect(wrapper).toHaveAttribute("aria-hidden", "true");
    animation.advance(8);
    const collapsingHeight = parseFloat(wrapper.style.height);
    expect(collapsingHeight).toBeLessThan(expandingHeight);
    view.rerender(<AuthFormReveal open>{content}</AuthFormReveal>);
    expect(parseFloat(wrapper.style.height)).toBeCloseTo(collapsingHeight);
    expect(screen.getByLabelText("Confirmation")).toBe(input);
    animation.advance(70);
    expect(wrapper.style.height).toBe("auto");
    expect(wrapper).not.toHaveAttribute("inert");

    view.rerender(<AuthFormReveal open={false}>{content}</AuthFormReveal>);
    animation.advance(70);
    expect(wrapper.style.height).toBe("0px");
    expect(screen.queryByLabelText("Confirmation")).not.toBeInTheDocument();
    expect(animation.frames.size).toBe(0);
  });

  it("updates immediately when reduced motion is requested", () => {
    const animation = motion(true);
    const view = render(<AuthFormReveal open={false}><input aria-label="Confirmation" /></AuthFormReveal>);
    view.rerender(<AuthFormReveal open><input aria-label="Confirmation" /></AuthFormReveal>);
    expect(view.container.firstElementChild).toHaveStyle({ height: "auto" });
    view.rerender(<AuthFormReveal open={false}><input aria-label="Confirmation" /></AuthFormReveal>);
    expect(screen.queryByLabelText("Confirmation")).not.toBeInTheDocument();
    expect(animation.frames.size).toBe(0);
  });
});
