import styles from "./PlannerSkeleton.module.css";

// Fixed [left%, width%] pairs per day row: varied enough to read as a real
// week, deterministic so server and client render the same markup.
const TIMETABLE_BLOCKS: [number, number][][] = [
  [[6, 20], [42, 16]],
  [[28, 18]],
  [[12, 16], [58, 22]],
  [[40, 20]],
  [[4, 14], [66, 18]],
  [[22, 24]],
  [[50, 16]],
];

function Bone({ className }: { className: string }) {
  return <span className={`${styles.bone} ${className}`} />;
}

export function ScheduleSkeleton() {
  return (
    <div aria-hidden="true" className={styles.week}>
      <div className={styles.weekHeader}>
        <Bone className={styles.cornerBone} />
        <div className={styles.timeRow}>
          {Array.from({ length: 6 }, (_, index) => <Bone className={styles.timeBone} key={index} />)}
        </div>
      </div>
      {TIMETABLE_BLOCKS.map((blocks, rowIndex) => (
        <div className={styles.dayRow} key={rowIndex}>
          <Bone className={styles.dayLabel} />
          <div className={styles.dayTrack}>
            {blocks.map(([left, width]) => (
              <span
                className={`${styles.bone} ${styles.block}`}
                key={left}
                style={{ left: `${left}%`, width: `${width}%` }}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function PlannerSkeleton() {
  return (
    <div aria-label="กำลังโหลด / Loading" className={styles.shell} role="status">
      <header className={styles.header}>
        <div className={styles.brand}>
          <Bone className={styles.brandMark} />
          <div className={styles.brandLines}>
            <Bone className={styles.brandTitle} />
            <Bone className={styles.brandSub} />
          </div>
        </div>
        <div className={styles.headerActions}>
          {Array.from({ length: 5 }, (_, index) => <Bone className={styles.pill} key={index} />)}
        </div>
      </header>

      <main>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <Bone className={styles.heroLineWide} />
            <Bone className={styles.heroLineNarrow} />
            <Bone className={styles.heroSub} />
          </div>
          <Bone className={styles.heroCard} />
        </section>

        <section className={styles.workspace}>
          <aside className={`${styles.panel} ${styles.searchPanel}`}>
            <div className={styles.stepRow}>
              <Bone className={styles.stepDot} />
              <Bone className={styles.titleLine} />
            </div>
            <Bone className={`${styles.textLine} ${styles.w85}`} />
            <Bone className={`${styles.textLine} ${styles.w60}`} />
            <div className={styles.fieldRow}>
              <Bone className={styles.field} />
              <Bone className={styles.field} />
            </div>
            <Bone className={styles.input} />
            <div className={styles.filterCard}>
              <Bone className={`${styles.textLine} ${styles.w60}`} />
              <div className={styles.chipRow}>
                {Array.from({ length: 4 }, (_, index) => <Bone className={styles.chip} key={index} />)}
              </div>
              <div className={styles.chipRow}>
                {Array.from({ length: 6 }, (_, index) => <Bone className={styles.chip} key={index} />)}
              </div>
            </div>
          </aside>

          <section className={`${styles.panel} ${styles.schedulePanel}`}>
            <div className={styles.scheduleHead}>
              <div className={styles.stepRow}>
                <Bone className={styles.stepDot} />
                <div className={styles.scheduleTitle}>
                  <Bone className={styles.titleLine} />
                  <Bone className={`${styles.textLine} ${styles.w85}`} />
                </div>
              </div>
              <div className={styles.actionRow}>
                {Array.from({ length: 3 }, (_, index) => <Bone className={styles.action} key={index} />)}
              </div>
            </div>
            <div className={styles.planBar}>
              <Bone className={styles.termBone} />
              {Array.from({ length: 4 }, (_, index) => <Bone className={styles.yearBone} key={index} />)}
            </div>
            <div className={styles.creditRow}>
              {Array.from({ length: 3 }, (_, index) => <Bone className={styles.creditCard} key={index} />)}
            </div>
            <Bone className={styles.statusCard} />
            <ScheduleSkeleton />
          </section>
        </section>
      </main>
    </div>
  );
}
