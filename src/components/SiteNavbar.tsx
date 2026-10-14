"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Activity } from "lucide-react";
import { getStatusPageUrl } from "@/lib/status-page-config";
import navbarIcon from "@/components/navbar-icon.png";
import type { Language } from "@/lib/types";
import ScrollMorphHeader from "@/components/ScrollMorphHeader";
import styles from "./SiteNavbar.module.css";

export default function SiteNavbar({ language, children, className }: {
  language: Language;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <ScrollMorphHeader className={`${styles.header} ${styles.floatingHeader} ${className ?? ""}`} language={language}>
      <Link aria-label="TU Class Check" className={styles.brand} href="/">
        <span className={styles.siteLogo}><Image alt="" priority sizes="(max-width: 590px) 36px, 42px" src={navbarIcon} /></span>
        <span><strong>TU class check</strong><small>{language === "th" ? "ตัวช่วยจัดตารางเรียน" : "Schedule planner"}</small></span>
      </Link>
      <div className={styles.headerActions}>
        <a aria-label={language === "th" ? "สถานะระบบ (เปิดแท็บใหม่)" : "System status (opens a new tab)"}
          className={styles.navigationAction} href={getStatusPageUrl()} rel="noreferrer" target="_blank">
          <Activity aria-hidden="true" size={15} />
          <span className={styles.navigationActionLabel}>{language === "th" ? "สถานะระบบ" : "Status"}</span>
        </a>
        {children}
      </div>
    </ScrollMorphHeader>
  );
}
