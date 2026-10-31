import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GoogleSignInButton from "./GoogleSignInButton";
import type { GoogleIdentity } from "@/lib/google-identity";

const google = vi.hoisted(() => ({ initialize: vi.fn(), renderButton: vi.fn(), load: vi.fn(), config: vi.fn() }));
vi.mock("@/lib/google-identity", () => ({ loadGoogleIdentity: google.load, getGoogleClientId: google.config }));

function renderButton(disabled = false) {
  const onCredential = vi.fn().mockResolvedValue(undefined);
  const onError = vi.fn();
  const props = { label: "Continue with Google", language: "en" as const, disabled, onCredential, onError };
  return { ...render(<GoogleSignInButton {...props} />), props, onCredential, onError };
}

describe("Google sign-in button", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.documentElement.dataset.theme = "light";
    google.load.mockResolvedValue({ initialize: google.initialize, renderButton: google.renderButton });
    google.config.mockResolvedValue("client.apps.googleusercontent.com");
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("requests an explicit Google button with a nonce, not automatic sign-in", async () => {
    const { onCredential } = renderButton();
    await waitFor(() => expect(google.renderButton).toHaveBeenCalled());
    expect(google.renderButton.mock.calls[0][1]).toMatchObject({ theme: "outline", shape: "pill", size: "large" });
    const options = google.initialize.mock.calls[0][0] as Parameters<GoogleIdentity["initialize"]>[0];
    expect(options).toMatchObject({ auto_select: false, button_auto_select: false, use_fedcm_for_button: true });
    expect(options.nonce).toMatch(/^[\da-f-]{36}$/);
    expect(onCredential).not.toHaveBeenCalled();
    await act(async () => options.callback({ credential: "test-id-token" }));
    expect(onCredential).toHaveBeenCalledWith("test-id-token", options.nonce);
  });

  it("ignores duplicate callbacks, disabled actions, and callbacks after closing", async () => {
    const view = renderButton();
    let finish!: () => void;
    view.onCredential.mockImplementation(() => new Promise<void>((resolve) => { finish = resolve; }));
    await waitFor(() => expect(google.initialize).toHaveBeenCalled());
    const options = google.initialize.mock.calls[0][0] as Parameters<GoogleIdentity["initialize"]>[0];
    act(() => { options.callback({ credential: "test-id-token" }); options.callback({ credential: "test-id-token" }); });
    expect(view.onCredential).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    view.rerender(<GoogleSignInButton {...view.props} disabled />);
    act(() => options.callback({ credential: "test-id-token" }));
    expect(view.onCredential).toHaveBeenCalledTimes(1);
    expect(view.container.querySelector("[inert]")).not.toBeNull();
    view.unmount();
    act(() => options.callback({ credential: "test-id-token" }));
    expect(view.onCredential).toHaveBeenCalledTimes(1);
  });

  it("offers retry and reports only a generic failure when Google cannot load", async () => {
    google.load.mockRejectedValueOnce(new Error("private diagnostic"));
    const { onError } = renderButton();
    fireEvent.click(await screen.findByRole("button", { name: "Retry Google sign-in" }));
    await waitFor(() => expect(google.renderButton).toHaveBeenCalled());
    expect(onError).toHaveBeenCalledTimes(1);
    expect(document.body.textContent).not.toContain("private diagnostic");
  });

  it("adapts to dark mode and mobile width without restarting authentication", async () => {
    let width = 364;
    let onResize!: ResizeObserverCallback;
    const disconnect = vi.fn();
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => width);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => { callback(performance.now()); return 1; });
    vi.stubGlobal("ResizeObserver", class {
      constructor(callback: ResizeObserverCallback) { onResize = callback; }
      observe = vi.fn();
      disconnect = disconnect;
    });
    const view = renderButton();
    await waitFor(() => expect(google.renderButton).toHaveBeenCalledTimes(1));
    expect(google.renderButton.mock.calls[0][1]).toMatchObject({ theme: "outline", width: 364 });

    act(() => { document.documentElement.dataset.theme = "dark"; });
    await waitFor(() => expect(google.renderButton.mock.lastCall?.[1]).toMatchObject({ theme: "outline_dark", width: 364 }));
    width = 279;
    act(() => onResize([], {} as ResizeObserver));
    expect(google.renderButton.mock.lastCall?.[1]).toMatchObject({ theme: "outline_dark", width: 279 });
    expect(google.initialize).toHaveBeenCalledTimes(1);
    expect(view.onCredential).not.toHaveBeenCalled();
    const renderCount = google.renderButton.mock.calls.length;
    act(() => onResize([], {} as ResizeObserver));
    expect(google.renderButton).toHaveBeenCalledTimes(renderCount);

    view.unmount();
    expect(disconnect).toHaveBeenCalledOnce();
    act(() => { document.documentElement.dataset.theme = "light"; });
    await act(async () => { await Promise.resolve(); });
    expect(google.renderButton).toHaveBeenCalledTimes(renderCount);
  });
});
