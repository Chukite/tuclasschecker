import type { ReactNode } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { scopedStorageKey } from "@/lib/schedule-storage";
import LegalPage from "./LegalPage";

vi.mock("@/components/SiteNavbar", () => ({
  default: ({ children }: { children: ReactNode }) => <header>{children}</header>,
}));
vi.mock("@/components/ThemeToggle", () => ({ default: () => null }));

let reveal: IntersectionObserverCallback;
let motionChanged: (() => void) | undefined;
let reducedMotion = false;
const cancelAnimation = vi.fn();
const disconnectObserver = vi.fn();
const animate = vi.fn(() => ({ cancel: cancelAnimation, onfinish: null }));

function rectangle(top: number, height: number): DOMRect {
  return { x: 0, y: top, top, bottom: top + height, left: 0, right: 800, width: 800, height, toJSON: () => ({}) };
}

beforeEach(() => {
  localStorage.clear();
  reducedMotion = false;
  motionChanged = undefined;
  vi.clearAllMocks();
  vi.stubGlobal("scrollY", 0);
  vi.stubGlobal("innerHeight", 800);
  vi.stubGlobal("matchMedia", () => ({
    get matches() { return reducedMotion; },
    addEventListener: (_event: string, callback: () => void) => { motionChanged = callback; },
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: IntersectionObserverCallback) { reveal = callback; }
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = disconnectObserver;
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this.id === "legal-document") return rectangle(900 - window.scrollY, 2200);
    if (this.hasAttribute("data-legal-section")) {
      const index = Array.from(this.parentElement!.children).indexOf(this);
      return rectangle(1100 + index * 240 - window.scrollY, 220);
    }
    return rectangle(0, 0);
  });
  Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: animate });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
});

describe("LegalPage reading experience", () => {
  it("follows scrolling through the document and reaches 100% at its end", async () => {
    render(<LegalPage kind="terms" />);
    const contents = screen.getByRole("navigation", { name: "หัวข้อในเอกสาร" });
    const progress = screen.getByRole("progressbar", { name: "ตำแหน่งในเอกสาร" });
    await waitFor(() => expect(progress).toHaveAttribute("value", "0"));
    expect(within(contents).getByRole("link", { name: /01 ขอบเขตของบริการ/ })).toHaveAttribute("aria-current", "location");

    vi.stubGlobal("scrollY", 1450);
    fireEvent.scroll(window);
    await waitFor(() => expect(progress).toHaveAttribute("value", "45"));
    expect(within(contents).getByRole("link", { name: /03 ข้อมูลอย่างเป็นทางการต้องมาก่อน/ })).toHaveAttribute("aria-current", "location");
    expect(within(contents).getByRole("link", { name: /01 ขอบเขตของบริการ/ })).not.toHaveAttribute("aria-current");

    vi.stubGlobal("scrollY", 2450);
    fireEvent.scroll(window);
    await waitFor(() => expect(progress).toHaveAttribute("value", "100"));
    expect(within(contents).getByRole("link", { name: /07 ขอบเขตความรับผิดชอบ/ })).toHaveAttribute("aria-current", "location");
  });

  it("restores the saved language and keeps anchors and mobile navigation usable", async () => {
    localStorage.setItem(scopedStorageKey("language"), "en");
    render(<LegalPage kind="terms" />);
    await screen.findByRole("heading", { level: 1, name: "Terms of Service" });
    expect(screen.getByRole("article", { name: "Terms of Service" }).closest("[lang]")).toHaveAttribute("lang", "en");
    expect(screen.getByRole("link", { name: /Check before you register Always confirm/ })).toHaveAttribute("href", "#official-information");

    const mobileContents = document.querySelector("details")!;
    fireEvent.click(mobileContents.querySelector("summary")!);
    expect(mobileContents.open).toBe(true);
    fireEvent.click(within(mobileContents).getByRole("link", { name: /03 Official information comes first/ }));
    expect(mobileContents.open).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Change language" }));
    expect(screen.getByRole("heading", { level: 1, name: "ข้อกำหนดการใช้งาน" })).toBeInTheDocument();
    expect(localStorage.getItem(scopedStorageKey("language"))).toBe("th");
  });

  it("cancels reveals immediately when reduced motion is enabled", () => {
    const { unmount } = render(<LegalPage kind="terms" />);
    const section = screen.getByRole("region", { name: "ขอบเขตของบริการ" });
    act(() => reveal([{ isIntersecting: true, target: section } as unknown as IntersectionObserverEntry], {} as IntersectionObserver));
    expect(animate).toHaveBeenCalledOnce();

    reducedMotion = true;
    act(() => motionChanged?.());
    expect(cancelAnimation).toHaveBeenCalledOnce();
    expect(disconnectObserver).toHaveBeenCalledOnce();
    expect(section).toHaveTextContent("TU Class Check เป็นโครงการอิสระ");
    unmount();
  });

  it("keeps every privacy section readable when motion and browser storage are unavailable", () => {
    reducedMotion = true;
    vi.stubGlobal("IntersectionObserver", undefined);
    vi.spyOn(localStorage, "getItem").mockImplementation(() => { throw new Error("Storage is blocked"); });
    vi.spyOn(localStorage, "setItem").mockImplementation(() => { throw new Error("Storage is blocked"); });
    render(<LegalPage kind="privacy" />);
    fireEvent.click(screen.getByRole("button", { name: "เปลี่ยนภาษา" }));
    expect(screen.getByRole("heading", { level: 1, name: "Privacy Policy" })).toBeInTheDocument();
    const article = screen.getByRole("article", { name: "Privacy Policy" });
    expect(within(article).getAllByRole("region")).toHaveLength(7);
    expect(within(article).getByRole("region", { name: "When information is shared" })).toHaveTextContent("Discord");
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("aria-current", "page");
    expect(animate).not.toHaveBeenCalled();
  });
});
