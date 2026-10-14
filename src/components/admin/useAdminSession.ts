"use client";

import { useCallback, useEffect, useState } from "react";
import { createAdminJwt } from "@/lib/appwrite";

export default function useAdminSession() {
  const [expired, setExpired] = useState(false);
  const expire = useCallback(() => setExpired(true), []);

  useEffect(() => {
    if (expired) return;
    let active = true;
    let refreshing = false;

    const refresh = async () => {
      if (refreshing) return;
      refreshing = true;
      try {
        const token = await createAdminJwt();
        const response = await fetch("/api/admin/session", {
          method: "POST",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jwt: token.jwt }),
        });
        if (!response.ok) throw new Error("Session renewal failed.");
      } catch {
        if (active) setExpired(true);
      } finally {
        refreshing = false;
      }
    };

    const interval = window.setInterval(() => void refresh(), 10 * 60 * 1_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [expired]);

  return { expired, expire };
}
