import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getPublicUniqueUserCounts } from "@/lib/cloudflare-analytics";
import { EMPTY_UNIQUE_USER_COUNTS, UNIQUE_USER_SOURCE_DESCRIPTION } from "@/lib/public-user-stats";
import { getStatusPageUrl } from "@/lib/status-page-config";
import UniqueUserCounts from "./UniqueUserCounts";
import StatsScene from "./StatsScene";
import InteractiveAsciiBackground from "./InteractiveAsciiBackground";
import styles from "./stats.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Users | TU Class Check",
  description: "Unique user estimates for TU Class Check.",
  alternates: { canonical: "/stats" },
  openGraph: {
    title: "Users | TU Class Check",
    description: "Unique user estimates for TU Class Check.",
    url: "/stats",
  },
};

async function LiveUniqueUserCounts() {
  return <UniqueUserCounts initialCounts={await getPublicUniqueUserCounts()} />;
}

export default function PublicStatsPage() {
  return (
    <main className={styles.page} lang="en">
      <div className={styles.overview}>
        <StatsScene />
        <section aria-describedby="unique-user-source" aria-labelledby="unique-users-title" className={styles.content}>
          <InteractiveAsciiBackground />
          <h1 className={styles.title} id="unique-users-title" title={UNIQUE_USER_SOURCE_DESCRIPTION}>Users</h1>
          <p className={styles.screenReaderOnly} id="unique-user-source">{UNIQUE_USER_SOURCE_DESCRIPTION}</p>
          <Suspense fallback={<UniqueUserCounts initialCounts={EMPTY_UNIQUE_USER_COUNTS} pending />}>
            <LiveUniqueUserCounts />
          </Suspense>
        </section>
        <Link className={`${styles.footerLink} ${styles.homeLink}`} href="/" prefetch={false}>
          <span aria-hidden="true">←</span>
          <span>Back to home</span>
        </Link>
        <a aria-label="Open system status on Better Stack (opens a new tab)" className={`${styles.footerLink} ${styles.statusLink}`}
          href={getStatusPageUrl()} rel="noreferrer" target="_blank">
          System status <span aria-hidden="true">↗</span>
        </a>
      </div>
    </main>
  );
}
