import { headers } from "next/headers";
import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { getWeekBoard } from "@/server/lessons/queries";
import { newRequestId, runWithTiming, time } from "@/server/perf/timing";
import { LessonInfoCard } from "@/components/teacher/LessonInfoCard";
import { NoStudentsNotice } from "@/components/teacher/NoClassNotice";
import { RecordFooter } from "@/components/teacher/RecordFooter";
import { StudentCard } from "@/components/teacher/StudentCard";
import styles from "@/components/teacher/record-screen.module.css";

export default async function TeacherRecordWeekPage({
  params,
}: {
  params: Promise<{ weekId: string }>;
}) {
  const reqId = (await headers()).get("x-request-id") ?? newRequestId();
  const { weekId } = await params;

  const board = await runWithTiming(
    reqId,
    "page:t/record/[weekId]",
    async () => {
      const staff = await time("db:requireStaff", () => requireStaff());
      const scope = await time("db:scopeFor", () => scopeFor(staff));
      return time("db:getWeekBoard(total)", () => getWeekBoard(scope, weekId));
    },
  );
  const vocab = board.assessments.find((a) => a.kind === "vocab");
  const extraAssessments = board.assessments.filter(
    (a): a is typeof a & { kind: "reading" | "writing" } =>
      a.kind === "reading" || a.kind === "writing",
  );

  return (
    <section>
      <h1 className={styles.title}>수업 기록</h1>
      <p className={styles.lead}>
        수업이 끝나면 여기에 적습니다. 관찰 메모는 짧게 써도 됩니다.
      </p>
      <LessonInfoCard
        weekId={board.week.id}
        topic={board.week.topic}
        topicNote={board.week.topicNote}
        homeQuestion={board.week.homeQuestion}
        vocabMaxScore={vocab?.maxScore ?? null}
        extraAssessments={extraAssessments}
      />
      {board.students.length === 0 ? (
        <NoStudentsNotice />
      ) : (
        <>
          <div>
            {board.students.map((student) => (
              <StudentCard
                key={student.id}
                weekId={board.week.id}
                student={student}
                assessments={board.assessments}
              />
            ))}
          </div>
          <RecordFooter weekId={board.week.id} />
        </>
      )}
    </section>
  );
}
