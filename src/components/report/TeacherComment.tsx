import type { WeeklyReportView } from "@/lib/report-types";
import styles from "./weekly-report.module.css";

export function TeacherComment({
  comment,
}: {
  comment: WeeklyReportView["comment"];
}) {
  return (
    <section className={styles.sec}>
      <h2 className={styles.h}>선생님 코멘트</h2>
      <div className={styles.cmt}>
        <div className={styles.cmtWho}>담당 {comment.teacherName} 선생님</div>
        {comment.paragraphs.map((p, i) => (
          <p key={i} className={styles.cmtParagraph}>
            {p}
          </p>
        ))}
      </div>
    </section>
  );
}
