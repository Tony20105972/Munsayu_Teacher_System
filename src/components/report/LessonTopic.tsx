import type { WeeklyReportView } from "@/lib/report-types";
import styles from "./weekly-report.module.css";

export function LessonTopic({
  lesson,
}: {
  lesson: NonNullable<WeeklyReportView["lesson"]>;
}) {
  return (
    <section className={styles.sec}>
      <h2 className={styles.h}>이번 주 수업</h2>
      <div className={styles.lesson}>
        <div className={styles.lessonTitle}>{lesson.topic}</div>
        {lesson.note ? (
          <div className={styles.lessonNote}>{lesson.note}</div>
        ) : null}
      </div>
    </section>
  );
}
