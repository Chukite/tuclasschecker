import Link from "next/link";
import { ArrowLeft, CalendarX2 } from "lucide-react";
import styles from "./not-found.module.css";

export default function NotFound() {
  return (
    <main className={styles.page}>
      <Link aria-label="TU Class Check" className={styles.brand} href="/">
        <span className={styles.brandMark}>TU</span>
        <span><strong>TU class check</strong><small>Schedule planner</small></span>
      </Link>

      <section aria-labelledby="not-found-title" className={styles.card}>
        <div className={styles.cardHeader}>
          <span className={styles.eyebrow}><CalendarX2 aria-hidden="true" size={15} /> ROUTE NOT FOUND</span>
          <span className={styles.routeCode}>404</span>
        </div>

        <div aria-hidden="true" className={styles.errorCode}>
          <span>4</span>
          <span className={styles.zero}><i /></span>
          <span>4</span>
        </div>

        <div aria-hidden="true" className={styles.timeline}>
          <span>08:00</span><i /><span>20:00</span>
        </div>

        <h1 id="not-found-title">หน้านี้ไม่มีอยู่จริงนะ</h1>
        <p>หน้านี้ไม่ได้อยู่ในตารางที่เปิดอยู่</p>
        <p className={styles.englishCopy}>We couldn&apos;t find this page on the current schedule.</p>

        <Link className={styles.homeLink} href="/">
          <ArrowLeft aria-hidden="true" size={17} />
          กลับไปหน้าจัดตาราง <span>· Return to planner</span>
        </Link>
      </section>

      <p className={styles.footerCopy}>TUCLASSCHECK / PLAN THE WEEK WITH LESS CLASH</p>
    </main>
  );
}
