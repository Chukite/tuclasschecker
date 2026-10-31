import { GraduationCap } from "lucide-react";
import SiteNavbar from "@/components/SiteNavbar";
import type { Language } from "@/lib/types";
import reportStyles from "./GraduationReport.module.css";
import pageStyles from "./StudyReportPage.module.css";
import styles from "./StudyReportSkeleton.module.css";

function Bone({ className }: { className: string }) {
  return <span className={`${styles.bone} ${className}`} />;
}

export function StudyReportContentSkeleton({ language = "th" }: { language?: Language }) {
  return (
    <div aria-busy="true" aria-live="polite" role="status">
      <span className={styles.srOnly}>{language === "th" ? "กำลังโหลดรายงาน" : "Loading report"}</span>
      <div aria-hidden="true" className={`${reportStyles.graduationPanel} ${styles.layout}`}>
        <div className={`${reportStyles.startHere} ${styles.start}`}>
          <Bone className={styles.icon} />
          <div className={styles.copy}>
            <Bone className={styles.label} />
            <Bone className={styles.title} />
            <Bone className={styles.line} />
          </div>
          <Bone className={styles.action} />
        </div>

        <div className={reportStyles.overviewCard}>
          <div className={reportStyles.graduationHeader}>
            <Bone className={styles.heading} />
            <Bone className={styles.action} />
          </div>
          <div className={reportStyles.academicProfileSummary}>
            {Array.from({ length: 2 }, (_, index) => (
              <div key={index}>
                <Bone className={styles.label} />
                <strong><Bone className={styles.line} /></strong>
              </div>
            ))}
          </div>
          <div className={reportStyles.degreeProgressHeading}>
            <Bone className={styles.title} />
            <Bone className={styles.label} />
          </div>
          <Bone className={styles.progress} />
          <div className={reportStyles.graduationMetrics}>
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index}>
                <Bone className={styles.label} />
                <strong><Bone className={styles.number} /></strong>
                <small><Bone className={styles.unit} /></small>
              </div>
            ))}
          </div>
          <div className={reportStyles.creditHint}><Bone className={styles.line} /></div>
        </div>

        <div className={reportStyles.reportWorkspace}>
          <div className={reportStyles.taskTabs}>
            {Array.from({ length: 3 }, (_, index) => (
              <div className={styles.tab} key={index}>
                <Bone className={styles.tabIcon} />
                <div className={styles.copy}>
                  <Bone className={styles.title} />
                  <Bone className={styles.tabHint} />
                </div>
              </div>
            ))}
          </div>
          <div className={styles.checklist}>
            <div className={styles.checklistHeading}>
              <Bone className={styles.heading} />
              <Bone className={styles.line} />
            </div>
            {Array.from({ length: 3 }, (_, index) => (
              <div className={styles.checklistRow} key={index}>
                <div className={styles.copy}>
                  <Bone className={styles.title} />
                  <Bone className={styles.line} />
                </div>
                {Array.from({ length: 5 }, (_, column) => <Bone className={styles.cell} key={column} />)}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function StudyReportSkeleton() {
  return (
    <div className={pageStyles.reportShell} lang="th">
      <SiteNavbar className={pageStyles.reportHeader} language="th">
        <div aria-hidden="true" className={styles.headerActions}>
          <Bone className={styles.headerLink} />
          <Bone className={styles.headerAction} />
          <Bone className={styles.headerAction} />
        </div>
      </SiteNavbar>
      <main className={pageStyles.reportMain}>
        <div aria-hidden="true" className={pageStyles.reportIntro}>
          <span><GraduationCap size={22} /></span>
          <div className={styles.introCopy}>
            <Bone className={styles.introTitle} />
            <Bone className={styles.introHint} />
          </div>
        </div>
        <StudyReportContentSkeleton />
      </main>
    </div>
  );
}
