import type { ReactNode } from "react";
import styles from "./template.module.css";

/** Next remounts this boundary on route changes; search/filter updates stay put. */
export default function Template({ children }: { children: ReactNode }) {
  return <div className={styles.page}>{children}</div>;
}
