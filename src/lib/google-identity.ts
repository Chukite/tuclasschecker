export type GoogleIdentity = {
  initialize: (options: {
    client_id: string;
    nonce: string;
    auto_select: false;
    button_auto_select: false;
    use_fedcm_for_button: true;
    callback: (response: { credential?: string }) => void;
  }) => void;
  renderButton: (element: HTMLElement, options: {
    theme: "outline" | "outline_dark";
    size: "large";
    text: "continue_with";
    shape: "pill";
    width: number;
    locale: string;
  }) => void;
};

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleIdentity } };
  }
}

let scriptPromise: Promise<GoogleIdentity> | null = null;

/** Load only when the account dialog opens; never request One Tap automatically. */
export function loadGoogleIdentity(): Promise<GoogleIdentity> {
  const identity = window.google?.accounts?.id;
  if (identity) return Promise.resolve(identity);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    // The app uses a nonce + strict-dynamic CSP, not arbitrary script hosts.
    const nonce = document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce;
    if (nonce) script.nonce = nonce;
    const timeout = window.setTimeout(() => fail(), 15000);
    function fail() {
      window.clearTimeout(timeout);
      script.remove();
      scriptPromise = null;
      reject(new Error("Google sign-in could not load."));
    }
    script.onerror = fail;
    script.onload = () => {
      window.clearTimeout(timeout);
      const loaded = window.google?.accounts?.id;
      if (loaded) resolve(loaded);
      else fail();
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export async function getGoogleClientId(): Promise<string> {
  const response = await fetch("/api/auth/google/config", {
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Google sign-in is unavailable.");
  const config = await response.json() as { clientId?: unknown };
  if (typeof config.clientId !== "string" || !/^[\w-]+\.apps\.googleusercontent\.com$/.test(config.clientId)) {
    throw new Error("Google sign-in is unavailable.");
  }
  return config.clientId;
}
