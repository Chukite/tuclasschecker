import Link from "next/link";
import { RefreshCw } from "lucide-react";
import styles from "./UnderUpdatePage.module.css";

const DAYS = ["MON", "TUE", "WED", "THU", "FRI"];

export default function UnderUpdatePage({ message }: { message?: string }) {
  return (
    <main className={styles.pageShell}>
      <section className={styles.updateCard}>
        <header className={styles.brandRow}>
          <span className={styles.brandMark}>TU</span>
          <span className={styles.brandName}>Class Check</span>
          <span className={styles.statusPill}><i />UPDATE MODE</span>
        </header>

        <div className={styles.contentGrid}>
          <div className={styles.copyBlock}>
            <span className={styles.eyebrow}>ระบบหยุดให้บริการชั่วคราว</span>
            <h1>TU Class Check<br />กำลังปรับปรุง</h1>
            {message ? (
              <p className={styles.customMessage}>{message}</p>
            ) : (
              <>
                <p className={styles.thaiCopy}>เรากำลังอัปเดตระบบเพื่อให้การค้นหาและจัดตารางเรียนทำงานได้ดีขึ้น กรุณากลับมาใหม่อีกครั้งในอีกสักครู่</p>
                <p className={styles.englishCopy}>We&apos;re updating the planner. Course search and shared-plan import are temporarily unavailable.</p>
              </>
            )}
            <Link className={styles.retryButton} href="/">
              <RefreshCw size={17} />
              ตรวจสอบอีกครั้ง
            </Link>
          </div>

          <div aria-hidden="true" className={styles.scheduleVisual}>
            <div className={styles.scheduleTopbar}>
              <div><span /><span /><span /></div>
              <small>WEEKLY PLAN · PAUSED</small>
            </div>
            <div className={styles.dayLabels}>{DAYS.map((day) => <span key={day}>{day}</span>)}</div>
            <div className={styles.scheduleGrid}>
              <span className={`${styles.courseBlock} ${styles.blockOne}`}>SEARCH</span>
              <span className={`${styles.courseBlock} ${styles.blockTwo}`}>SYNC</span>
              <span className={`${styles.courseBlock} ${styles.blockThree}`}>PLAN</span>
              <div className={styles.updateWindow}>
                <span className={styles.pauseBars}><i /><i /></span>
                <div><small>MAINTENANCE WINDOW</small><strong>กำลังจัดตารางให้ระบบใหม่</strong></div>
              </div>
              <span className={styles.scanLine} />
            </div>
          </div>
        </div>

        <footer className={styles.footerRow}>
          <span>THAMMASAT UNIVERSITY STUDENT TOOL</span>
          <span>กลับมาเปิดให้บริการหลังอัปเดตเสร็จ</span>
        </footer>
      </section>
    </main>
  );
}
