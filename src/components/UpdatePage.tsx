"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSmoothScroll } from "@/components/useSmoothScroll";
import { ArrowDown, ArrowUpRight, ChevronDown } from "lucide-react";
import navbarIcon from "@/components/navbar-icon.png";
import ThemeToggle from "@/components/ThemeToggle";
import ScrollReveal from "@/components/ScrollReveal";
import UpdateLaunchVisual from "@/components/UpdateLaunchVisual";
import UpdateShowcase from "@/components/UpdateShowcase";
import { useMotionScene } from "@/components/Motion";
import type { ReleaseUpdate } from "@/data/updates";
import { readActiveLocalOwner, scopedStorageKey } from "@/lib/schedule-storage";
import type { Language } from "@/lib/types";
import type { UpdateDemoData } from "@/lib/update-demo-data";
import styles from "./UpdatePage.module.css";

function isLanguage(value: string | null): value is Language {
  return value === "th" || value === "en";
}

function readSavedLanguage(ownerId?: string): Language | null {
  try {
    const keys = [
      ...(ownerId ? [scopedStorageKey("language", ownerId)] : []),
      scopedStorageKey("language"),
      "tu-class-check:language",
    ];
    for (const key of keys) {
      const value = window.localStorage.getItem(key);
      if (isLanguage(value)) return value;
    }
  } catch {
    // The page remains usable with its Thai default when storage is blocked.
  }
  return null;
}

function formatPublishedDate(value: string, language: Language) {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(language === "th" ? "th-TH" : "en", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(date);
}

export default function UpdatePage({ update, demo }: { update: ReleaseUpdate; demo: UpdateDemoData }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const ownerIdRef = useRef<string | undefined>(undefined);
  const [language, setLanguage] = useState<Language>("th");

  useMotionScene(rootRef);
  useSmoothScroll();

  useEffect(() => {
    try {
      ownerIdRef.current = readActiveLocalOwner();
    } catch {
      ownerIdRef.current = undefined;
    }
    const preference = readSavedLanguage(ownerIdRef.current);
    if (preference) setLanguage(preference);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const changeLanguage = () => {
    const nextLanguage = language === "th" ? "en" : "th";
    setLanguage(nextLanguage);
    try {
      window.localStorage.setItem(scopedStorageKey("language", ownerIdRef.current), nextLanguage);
    } catch {
      // Switching language does not require persistent storage.
    }
  };

  const th = language === "th";
  const sectionLabels = {
    report: th ? "รายงานการเรียน" : "Study report",
    curriculum: th ? "หลักสูตร" : "Curriculum",
    sharing: th ? "การแชร์แผน" : "Sharing",
  };

  return (
    <div className={styles.pageShell} lang={language} ref={rootRef}>
      <a className={styles.skipLink} href="#introduction">{th ? "ข้ามไปยังเนื้อหา" : "Skip to content"}</a>

      <header className={styles.header}>
        <Link aria-label="TU Class Check" className={styles.brand} href="/">
          <Image alt="" className={styles.brandLogo} height={32} priority src={navbarIcon} width={32} />
          <span>TU Class Check</span>
        </Link>
        <div className={styles.headerActions}>
          <a className={styles.headerSectionLink} href="#introduction">{th ? "มีอะไรใหม่" : "What's new"}</a>
          <ThemeToggle language={language} />
          <button
            aria-label={th ? "Switch to English" : "เปลี่ยนเป็นภาษาไทย"}
            className={styles.languageButton}
            onClick={changeLanguage}
            type="button"
          >
            {th ? "EN" : "ไทย"}
          </button>
          <Link className={styles.plannerLink} href="/">
            <span>{th ? "ลองใช้ตัววางแผนเลยวันนี้" : "Try the planner today"}</span>
            <ArrowUpRight aria-hidden="true" size={15} />
          </Link>
        </div>
      </header>

      <main>
        <section aria-labelledby="launch-title" className={styles.launchSequence} data-launch-sequence="">
          <div className={styles.launchHero} data-launch-hero="">
            <UpdateLaunchVisual language={language} />
            <h1 className={styles.launchWordmark} id="launch-title">
              <span>TU</span>
              <span>Class Check</span>
            </h1>
            <div className={styles.launchBottom}>
              <p>{th ? "ตั้งแต่วางแผนเทอมถัดไป จนวางแผนจนเรียนจบ" : "From your next term to your final credit."}</p>
              <a className={styles.launchExplore} href="#introduction">
                <span>{th ? "ดูสิ่งที่เพิ่มเข้ามา" : "Explore what's new"}</span>
                <ArrowDown aria-hidden="true" size={16} />
              </a>
            </div>
            <div aria-hidden="true" className={styles.launchDestination}>
              <p>{th ? "ทุกวิชา ทุกเทอม" : "Every course. Every term."}</p>
              <p>{th ? "วางแผนได้อย่างละเอียด" : "In detailed"}</p>
            </div>
          </div>
        </section>

        <section aria-labelledby="introduction-title" className={`${styles.contentWidth} ${styles.introduction}`} id="introduction">
          <div className={styles.introductionCopy}>
            <p className={styles.eyebrow}>{th ? "TU Class Check · ภาพรวมการอัปเดต" : "TU Class Check · Update highlights"}</p>
            <h2 className={styles.introductionTitle} id="introduction-title">
              <ScrollReveal locale={language}>{update.title[language]}</ScrollReveal>
            </h2>
            {(update.version || update.publishedAt) && (
              <p className={styles.releaseMeta}>
                {update.version && <span>{th ? `เวอร์ชัน ${update.version}` : `Version ${update.version}`}</span>}
                {update.publishedAt && <time dateTime={update.publishedAt}>{formatPublishedDate(update.publishedAt, language)}</time>}
              </p>
            )}
            <p className={styles.introductionSummary}><ScrollReveal locale={language}>{update.summary[language]}</ScrollReveal></p>
            <Link className={styles.primaryAction} href="/">
              <span>{th ? "เริ่มวางแผนเรียน" : "Start planning"}</span>
              <ArrowUpRight aria-hidden="true" size={16} />
            </Link>
          </div>
          {update.highlights.length > 0 && (
            <nav aria-label={th ? "สำรวจฟีเจอร์" : "Explore features"} className={styles.sectionNav}>
              {update.highlights.map((highlight) => (
                <a href={`#${highlight.id}`} key={highlight.id}>{sectionLabels[highlight.preview]}<ArrowDown aria-hidden="true" size={13} /></a>
              ))}
            </nav>
          )}
        </section>

        <UpdateShowcase demo={demo} highlights={update.highlights} language={language} />

        {update.changes.length > 0 && (
          <section aria-labelledby="improvements-title" className={`${styles.readingWidth} ${styles.changesSection}`} id="other-improvements">
            <div>
              <h2 id="improvements-title"><ScrollReveal locale={language}>{th ? "การปรับปรุงอื่น ๆ" : "More to explore."}</ScrollReveal></h2>
              <p className={styles.sectionSummary}><ScrollReveal locale={language}>{th ? "สิ่งใหม่ๆที่ได้มีการเพิ่มเข้ามา" : "New features that have been added."}</ScrollReveal></p>
            </div>
            <div className={styles.changeGroups}>
              {(["new", "improved", "qualityOfLife", "fixed"] as const).map((category) => {
                const changes = update.changes.filter((change) => change.category === category);
                if (!changes.length) return null;
                const label = {
                  th: { new: "เครื่องมือและข้อมูล", improved: "การวางแผนและบัญชี", qualityOfLife: "คุณภาพชีวิต", fixed: "การแก้ไข" },
                  en: { new: "Tools and course data", improved: "Planning and your account", qualityOfLife: "Quality of Life", fixed: "Fixes" },
                }[language][category];
                return (
                  <details className={styles.changeGroup} key={category}>
                    <summary><span>{label}</span><span className={styles.changeCount}>{changes.length}</span><ChevronDown aria-hidden="true" size={18} /></summary>
                    <ul>
                      {changes.map((change, index) => (
                        <li key={`${category}-${index}`}>
                          <h3>{change.title[language]}</h3>
                          {change.description && <p>{change.description[language]}</p>}
                        </li>
                      ))}
                    </ul>
                  </details>
                );
              })}
            </div>
          </section>
        )}

        <section className={styles.closingSection}>
          <p className={styles.eyebrow}>TU Class Check</p>
          <h2><ScrollReveal locale={language}>{th ? "มาเริ่มสร้างตารางที่ชัดเจนกันเลย" : "Let's start by creating a clear schedule."}</ScrollReveal></h2>
          <Link className={styles.primaryAction} href="/">
            <span>{th ? "เปิดตัววางแผน" : "Open planner"}</span>
            <ArrowUpRight aria-hidden="true" size={16} />
          </Link>
        </section>
      </main>

      <footer className={`${styles.contentWidth} ${styles.footer}`}>
        <Link className={styles.footerBrand} href="/">TU Class Check</Link>
        <nav aria-label={th ? "ลิงก์ท้ายหน้า" : "Footer links"}>
          <Link href="/credit">{th ? "เครดิต" : "Credits"}</Link>
          <Link href="/terms">{th ? "ข้อกำหนดการใช้งาน" : "Terms"}</Link>
          <Link href="/privacy">{th ? "ความเป็นส่วนตัว" : "Privacy"}</Link>
        </nav>
      </footer>
    </div>
  );
}
