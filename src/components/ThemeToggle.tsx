"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import styles from "./ThemeToggle.module.css";

export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "tu-class-check-theme";

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export default function ThemeToggle({ language = "th" }: { language?: "th" | "en" }) {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setTheme(currentTheme()));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const nextTheme = theme === "dark" ? "light" : "dark";
  const label = language === "th"
    ? nextTheme === "dark" ? "ใช้โหมดมืด" : "ใช้โหมดสว่าง"
    : nextTheme === "dark" ? "Use dark mode" : "Use light mode";

  return (
    <button
      aria-label={label}
      className={styles.toggle}
      onClick={() => {
        const next = currentTheme() === "dark" ? "light" : "dark";
        document.documentElement.dataset.theme = next;
        let liquidGlassEnabled = false;
        try { liquidGlassEnabled = window.localStorage.getItem("tu-class-check-liquid-glass") === "on"; } catch {}
        document.documentElement.dataset.liquidGlass = next === "light" && liquidGlassEnabled ? "on" : "off";
        document.documentElement.style.colorScheme = next;
        try { window.localStorage.setItem(THEME_STORAGE_KEY, next); } catch {}
        setTheme(next);
      }}
      title={label}
      type="button"
    >
      {theme === "dark" ? <Sun aria-hidden="true" size={16} /> : <Moon aria-hidden="true" size={16} />}
    </button>
  );
}
