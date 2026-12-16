import type { WeeklyReportView } from "@/lib/report-types";
import styles from "./weekly-report.module.css";

export function HomeQuestionCard({
  homeQuestion,
}: {
  homeQuestion: NonNullable<WeeklyReportView["homeQuestion"]>;
}) {
  return (
    <section className={styles.sec}>
      <div className={styles.q}>
        <span className={styles.badge}>함께 나눌 질문</span>
        <div className={styles.qq}>{homeQuestion.text}</div>
        <div className={styles.gd}>{homeQuestion.guide}</div>
      </div>
    </section>
  );
}
