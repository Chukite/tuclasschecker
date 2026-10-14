import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

vi.mock("server-only", () => ({}));

// Next supplies image dimensions at build time; Vite supplies a URL instead.
vi.mock("@/components/navbar-icon.png", () => ({
  default: { src: "/test-navbar-icon.png", width: 64, height: 64 },
}));

// Node 26 exposes an optional global localStorage that shadows jsdom unless a
// file is configured. A small standards-compatible in-memory store keeps the
// browser tests isolated and deterministic.
const values = new Map<string, string>();
const testStorage: Storage = {
  get length() {
    return values.size;
  },
  clear() {
    values.clear();
  },
  getItem(key) {
    return values.get(key) ?? null;
  },
  key(index) {
    return Array.from(values.keys())[index] ?? null;
  },
  removeItem(key) {
    values.delete(key);
  },
  setItem(key, value) {
    values.set(key, String(value));
  },
};

Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: testStorage,
});

afterEach(() => {
  cleanup();
});
