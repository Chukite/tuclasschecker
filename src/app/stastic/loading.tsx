import styles from "@/components/admin/StatisticsDashboard.module.css";

export default function StatisticsLoading() {
  return (
    <main aria-busy="true" className={styles.loadingShell}>
      <div className={styles.loadingBrand} />
      <div className={styles.loadingTitle} />
      <div className={styles.loadingToolbar} />
      <div className={styles.loadingTabs} />
      <div className={styles.loadingCards}>
        <i /><i /><i /><i />
      </div>
      <div className={styles.loadingPanel} />
    </main>
  );
}
