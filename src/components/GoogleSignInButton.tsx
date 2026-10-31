"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, RotateCw } from "lucide-react";
import { getGoogleClientId, loadGoogleIdentity } from "@/lib/google-identity";
import type { Language } from "@/lib/types";
import styles from "./GoogleSignInButton.module.css";

type Props = {
  language: Language;
  label: string;
  disabled: boolean;
  onCredential: (idToken: string, nonce: string) => Promise<void>;
  onError: () => void;
};

export default function GoogleSignInButton(props: Props) {
  const container = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  const pending = useRef(false);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => { latest.current = props; });

  useEffect(() => {
    let active = true;
    let resizeObserver: ResizeObserver | undefined;
    let themeObserver: MutationObserver | undefined;
    let resizeFrame = 0;
    const target = container.current;
    if (!target) return;

    void Promise.all([loadGoogleIdentity(), getGoogleClientId()]).then(([identity, clientId]) => {
      if (!active) return;
      const nonce = crypto.randomUUID();
      identity.initialize({
        client_id: clientId,
        nonce,
        auto_select: false,
        button_auto_select: false,
        use_fedcm_for_button: true,
        callback: (response) => {
          if (!active || latest.current.disabled || pending.current) return;
          if (!response.credential) {
            latest.current.onError();
            return;
          }
          pending.current = true;
          // Tokens travel directly to Appwrite, never via URLs, storage, or logs.
          void latest.current.onCredential(response.credential, nonce)
            .catch(() => { if (active) latest.current.onError(); })
            .finally(() => { pending.current = false; });
        },
      });
      let renderedAppearance = "";
      const render = () => {
        if (!active) return;
        const theme = document.documentElement.dataset.theme === "dark" ? "outline_dark" : "outline";
        const width = Math.min(400, target.clientWidth || 300);
        const appearance = `${theme}:${width}`;
        if (renderedAppearance === appearance) return;
        renderedAppearance = appearance;
        target.replaceChildren();
        identity.renderButton(target, {
          theme,
          size: "large",
          text: "continue_with",
          shape: "pill",
          width,
          locale: props.language,
        });
      };
      render();
      // Update the presentation without restarting Google or replacing its nonce.
      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(() => {
          window.cancelAnimationFrame(resizeFrame);
          resizeFrame = window.requestAnimationFrame(render);
        });
        resizeObserver.observe(target);
      }
      themeObserver = new MutationObserver(render);
      themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      setStatus("ready");
    }).catch(() => {
      if (!active) return;
      setStatus("failed");
      latest.current.onError();
    });

    return () => {
      active = false;
      resizeObserver?.disconnect();
      themeObserver?.disconnect();
      window.cancelAnimationFrame(resizeFrame);
      target.replaceChildren();
    };
  }, [props.language, attempt]);

  return (
    <div aria-busy={status === "loading" || props.disabled} aria-disabled={props.disabled} aria-label={props.label} className={styles.root} data-status={status} role="group">
      <div className={styles.button} inert={props.disabled} ref={container} />
      {status === "loading" && <span className={styles.loading} role="status"><LoaderCircle aria-hidden="true" size={18} />{props.language === "th" ? "กำลังโหลด Google…" : "Loading Google…"}</span>}
      {status === "failed" && (
        <button disabled={props.disabled} onClick={() => { setStatus("loading"); setAttempt(attempt + 1); }} type="button">
          <RotateCw aria-hidden="true" size={17} />
          {props.language === "th" ? "ลองโหลด Google อีกครั้ง" : "Retry Google sign-in"}
        </button>
      )}
    </div>
  );
}
