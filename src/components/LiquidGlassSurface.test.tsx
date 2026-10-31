import { act, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LiquidGlassSurface from "./LiquidGlassSurface";

const library = vi.hoisted(() => ({ init: vi.fn() }));
vi.mock("@ybouane/liquidglass", () => ({ LiquidGlass: library }));

let intersect: (entries: { isIntersecting: boolean }[]) => void;
let reduceTransparency: boolean;
let webgl: boolean;

function instance() {
  return {
    destroy: vi.fn(),
    renderer: { gl: { getExtension: vi.fn(() => ({ loseContext: vi.fn() })) } },
  };
}

function mount() {
  return render(<section><LiquidGlassSurface /><button>Search courses</button></section>);
}

async function show() {
  act(() => intersect([{ isIntersecting: true }]));
  await waitFor(() => expect(library.init).toHaveBeenCalled());
}

beforeEach(() => {
  vi.clearAllMocks();
  reduceTransparency = false;
  webgl = true;
  document.documentElement.dataset.liquidGlass = "on";
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: typeof intersect) { intersect = callback; }
    observe() {}
    disconnect() {}
  });
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({
    get matches() { return reduceTransparency; },
    addEventListener() {}, removeEventListener() {},
  }));
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(400);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(300);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((type) => {
    if (type === "webgl") return (webgl ? { getExtension: () => ({ loseContext() {} }) } : null) as never;
    return {
      createLinearGradient: () => ({ addColorStop() {} }),
      fillRect() {}, beginPath() {}, moveTo() {}, bezierCurveTo() {}, stroke() {},
    } as never;
  });
  library.init.mockResolvedValue(instance());
});

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("LiquidGlassSurface lifecycle", () => {
  it("keeps live controls outside the shader and disposes when glass is disabled", async () => {
    const glass = instance();
    library.init.mockResolvedValue(glass);
    const { container } = mount();
    await show();
    await waitFor(() => expect(container.querySelector("[data-ready='true']")).not.toBeNull());
    const { root, glassElements } = library.init.mock.calls[0][0];
    expect(root.querySelector("button")).toBeNull();
    expect(glassElements[0].parentElement).toBe(root);
    expect(container.querySelector("button")).toHaveTextContent("Search courses");
    act(() => { document.documentElement.dataset.liquidGlass = "off"; });
    await waitFor(() => expect(glass.destroy).toHaveBeenCalledOnce());
    expect(container.querySelector("[data-ready]")).toBeNull();
    expect(container.querySelector("canvas")).toBeNull();
  });

  it("destroys an initialization that finishes after unmount", async () => {
    const glass = instance();
    let resolve!: (value: typeof glass) => void;
    library.init.mockReturnValue(new Promise((done) => { resolve = done; }));
    const view = mount();
    await show();
    view.unmount();
    await act(async () => { resolve(glass); });
    expect(glass.destroy).toHaveBeenCalledOnce();
  });

  it("releases offscreen effects and rebuilds them when visible again", async () => {
    const glass = instance();
    library.init.mockResolvedValue(glass);
    mount();
    await show();
    act(() => intersect([{ isIntersecting: false }]));
    await waitFor(() => expect(glass.destroy).toHaveBeenCalledOnce());
    act(() => intersect([{ isIntersecting: true }]));
    await waitFor(() => expect(library.init).toHaveBeenCalledTimes(2));
  });

  it.each(["reduced transparency", "WebGL unavailable", "large surface"])("uses CSS for %s", async (reason) => {
    reduceTransparency = reason === "reduced transparency";
    webgl = reason !== "WebGL unavailable";
    if (reason === "large surface") vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(12000);
    const { container } = mount();
    act(() => intersect([{ isIntersecting: true }]));
    await act(async () => { await new Promise((done) => setTimeout(done, 150)); });
    expect(library.init).not.toHaveBeenCalled();
    expect(container.querySelector("[data-ready]")).toBeNull();
    expect(container.querySelector("button")).toHaveTextContent("Search courses");
  });
});
