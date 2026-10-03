import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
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
    google.load.mockResolvedValue({ initialize: google.initialize, renderButton: google.renderButton });
    google.config.mockResolvedValue("client.apps.googleusercontent.com");
  });

  it("requests an explicit Google button with a nonce, not automatic sign-in", async () => {
    const { onCredential } = renderButton();
    await waitFor(() => expect(google.renderButton).toHaveBeenCalled());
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
});
