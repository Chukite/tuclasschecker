"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MotionPresence } from "@/components/Motion";
import { AlertOctagon, Bell, CheckCircle2, CircleAlert, Info, X } from "lucide-react";
import {
  localizedNotification,
  notificationDismissalKey,
  type DonorShoutout,
  type SiteNotification,
} from "@/lib/content-types";
import type { Language } from "@/lib/types";
import styles from "./PublicNotifications.module.css";

type PublicFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
const defaultPublicFetch = globalThis.fetch.bind(globalThis) as PublicFetch;

export function usePublicNotifications(fetcher: PublicFetch = defaultPublicFetch) {
  const [notifications, setNotifications] = useState<SiteNotification[]>([]);
  const [shoutouts, setShoutouts] = useState<DonorShoutout[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const controller = new AbortController();
    let lastLoadedAt = 0;
    let pending = false;
    function load() {
      if (pending || Date.now() - lastLoadedAt < 1_000) return;
      pending = true;
      lastLoadedAt = Date.now();
      fetcher("/api/public/notifications", { signal: controller.signal })
        .then((response) => response.ok ? response.json() : Promise.reject(new Error("Unavailable")))
        .then((body: { notifications?: SiteNotification[]; shoutouts?: DonorShoutout[] }) => {
          const next = Array.isArray(body.notifications) ? body.notifications : [];
          setNotifications(next);
          setShoutouts(Array.isArray(body.shoutouts) ? body.shoutouts : []);
          const stored = new Set<string>();
          for (const notification of next) {
            const key = notificationDismissalKey(notification);
            try { if (localStorage.getItem(key) === "1") stored.add(key); } catch {}
          }
          setDismissed(stored);
        })
        .catch(() => undefined)
        .finally(() => { pending = false; });
    }
    function refreshVisibleContent() { if (document.visibilityState === "visible") load(); }
    load();
    window.addEventListener("focus", load);
    document.addEventListener("visibilitychange", refreshVisibleContent);
    return () => {
      controller.abort();
      window.removeEventListener("focus", load);
      document.removeEventListener("visibilitychange", refreshVisibleContent);
    };
  }, [fetcher]);

  function dismiss(notification: SiteNotification) {
    const key = notificationDismissalKey(notification);
    try { localStorage.setItem(key, "1"); } catch {}
    setDismissed((current) => new Set(current).add(key));
  }

  return {
    notifications: notifications.filter((notification) => !dismissed.has(notificationDismissalKey(notification))),
    shoutouts,
    dismiss,
  };
}

function SeverityIcon({ severity }: Pick<SiteNotification, "severity">) {
  if (severity === "critical") return <AlertOctagon size={18} />;
  if (severity === "warning") return <CircleAlert size={18} />;
  if (severity === "success") return <CheckCircle2 size={18} />;
  return <Info size={18} />;
}

type NotificationsProps = Pick<ReturnType<typeof usePublicNotifications>, "notifications" | "dismiss"> & { language: Language };

export function NotificationBanners({ notifications, dismiss, language }: NotificationsProps) {
  const [sessionHidden, setSessionHidden] = useState<Set<string>>(() => new Set());
  const banners = notifications.filter((notification) => notification.showInBanner ?? notification.placement === "banner");
  const notification = banners.find((item) => !sessionHidden.has(notificationDismissalKey(item)));
  if (typeof document === "undefined") return null;
  const content = notification ? localizedNotification(notification, language) : null;
  const close = () => {
    if (!notification) return;
    if (notification.isDismissible) dismiss(notification);
    else setSessionHidden((current) => new Set(current).add(notificationDismissalKey(notification)));
  };
  return createPortal(
    <MotionPresence>{notification && content && <div className={styles.notificationOverlay} onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <article aria-labelledby={`notification-${notification.id}`} aria-modal="true" className={`${styles.notificationDialog} ${styles[notification.severity]}`} role={notification.severity === "critical" ? "alertdialog" : "dialog"}>
        <header><span className={styles.severityIcon}><SeverityIcon severity={notification.severity} /></span><div><small>{language === "th" ? "ประกาศจากระบบ" : "SITE ANNOUNCEMENT"}</small><strong id={`notification-${notification.id}`}>{content.title}</strong></div><button aria-label={language === "th" ? `ปิดประกาศ ${content.title}` : `Dismiss ${content.title}`} onClick={close} type="button"><X size={18} /></button></header>
        <p>{content.body}</p>
        <footer><button onClick={close} type="button">{language === "th" ? "รับทราบ" : "Got it"}</button></footer>
      </article>
    </div>}</MotionPresence>,
    document.body,
  );
}

export function NotificationCenter({ notifications, dismiss, language }: NotificationsProps) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const items = notifications.filter((notification) => notification.showInNotificationCenter ?? notification.placement === "notification-center");

  useEffect(() => {
    if (!open) return;
    function close(event: MouseEvent) {
      if (wrapper.current && !wrapper.current.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) { if (event.key === "Escape") setOpen(false); }
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", escape); };
  }, [open]);

  return (
    <div className={styles.centerWrap} ref={wrapper}>
      <button aria-expanded={open} aria-haspopup="dialog" aria-label={language === "th" ? `การแจ้งเตือน ${items.length} รายการ` : `${items.length} notifications`} className={styles.centerTrigger} onClick={() => setOpen((value) => !value)} type="button">
        <Bell size={16} />{items.length > 0 && <b>{items.length > 9 ? "9+" : items.length}</b>}
      </button>
      <MotionPresence kind="popover">{open && <div aria-label={language === "th" ? "ศูนย์การแจ้งเตือน" : "Notification center"} className={styles.centerPanel} role="dialog">
        <header><div><small>{language === "th" ? "อัปเดตจากระบบ" : "SITE UPDATES"}</small><strong>{language === "th" ? "การแจ้งเตือน" : "Notifications"}</strong></div><button aria-label={language === "th" ? "ปิด" : "Close"} onClick={() => setOpen(false)} type="button"><X size={16} /></button></header>
        <div className={styles.centerList}>{items.length ? items.map((notification) => {
          const content = localizedNotification(notification, language);
          return <article className={styles.centerItem} key={notification.id}>
            <span className={`${styles.centerIcon} ${styles[notification.severity]}`}><SeverityIcon severity={notification.severity} /></span>
            <div><strong>{content.title}</strong><p>{content.body}</p></div>
            {notification.isDismissible && <button aria-label={language === "th" ? `ปิด ${content.title}` : `Dismiss ${content.title}`} onClick={() => dismiss(notification)} type="button"><X size={14} /></button>}
          </article>;
        }) : <p className={styles.emptyCenter}>{language === "th" ? "ไม่มีการแจ้งเตือนใหม่" : "You’re all caught up."}</p>}</div>
      </div>}</MotionPresence>
    </div>
  );
}
