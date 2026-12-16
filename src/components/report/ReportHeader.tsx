import type { WeeklyReportView } from "@/lib/report-types";
import styles from "./weekly-report.module.css";

export function ReportHeader({
  header,
}: {
  header: WeeklyReportView["header"];
}) {
  return (
    <header className={styles.hd}>
      <div className={styles.brand}>
        <span className={styles.orb} />
        문해와 사유
      </div>
      <div className={styles.name}>{header.studentName} 학생</div>
      <div className={styles.sub}>이번 주 학습 리포트</div>
      <div className={styles.bar} />
      <div className={styles.meta}>
        {header.branchName} {header.className}
        <br />
        {header.dateLabel} 수업
      </div>
    </header>
  );
}
