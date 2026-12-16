import { cookies } from "next/headers";
import {
  classDatesAround,
  toDateOnly,
  todayInSeoul,
  weekLabel,
} from "@/lib/date";
import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { ensureWeek } from "@/server/lessons/queries";
import { listClasses, listStudents } from "@/server/roster/queries";
import { listAssigned, listDueWithStatus } from "@/server/assignments/queries";
import { HomeworkBoard } from "@/components/teacher/HomeworkBoard";
import styles from "@/components/teacher/record-screen.module.css";

export default async function TeacherHomeworkPage() {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);

  const classRows = await listClasses(scope);
  if (classRows.length === 0) {
    return (
      <section>
        <h1 className={styles.title}>과제 관리</h1>
        <p>담당 반이 아직 없습니다</p>
      </section>
    );
  }

  const cookieStore = await cookies();
  const cookieClassId = cookieStore.get("cosmo_class")?.value;
  const currentClass =
    classRows.find((c) => c.id === cookieClassId) ?? classRows[0]!;

  const [thisDateObj, nextDateObj] = classDatesAround(
    currentClass.weekday,
    todayInSeoul(),
    0,
    1,
  );
  const thisDate = toDateOnly(thisDateObj!);
  const nextDate = toDateOnly(nextDateObj!);
  const weekId = await ensureWeek(scope, currentClass.id, thisDate);

  const assigned = await listAssigned(scope, weekId);
  const commonAssigned = assigned.filter((a) => !a.studentId);
  const personalAssignedRaw = assigned.filter((a) => a.studentId);

  const { due, statuses } = await listDueWithStatus(
    scope,
    currentClass.id,
    thisDate,
  );
  const commonDue = due.filter((a) => !a.studentId);
  const personalDue = due.filter((a) => a.studentId);

  const studentRows = await listStudents(scope, { classId: currentClass.id });
  const studentNameById = new Map(studentRows.map((s) => [s.id, s.name]));

  const commonDueCols = commonDue.map((a) => ({ id: a.id, title: a.title }));
  const matrixRows = studentRows.map((s) => {
    const personal = personalDue.find((a) => a.studentId === s.id);
    return {
      studentId: s.id,
      name: s.name,
      personal: personal ? { id: personal.id, title: personal.title } : null,
    };
  });
  const initialDone = Object.fromEntries(
    statuses
      .filter((st) => st.done)
      .map((st) => [`${st.assignmentId}:${st.studentId}`, true]),
  );

  return (
    <section>
      <h1 className={styles.title}>과제 관리</h1>
      <p className={styles.lead}>
        반 공통 과제와 학생별 과제를 정하고, 다음 수업에서 완료 여부를
        체크합니다. 완료율은 리포트 숫자 칸에 자동으로 들어갑니다.
      </p>
      <HomeworkBoard
        classId={currentClass.id}
        weekId={weekId}
        nextDueDate={nextDate}
        thisLabel={weekLabel(thisDateObj!)}
        nextLabel={weekLabel(nextDateObj!)}
        students={studentRows.map((s) => ({ id: s.id, name: s.name }))}
        commonAssigned={commonAssigned.map((a) => ({
          id: a.id,
          title: a.title,
        }))}
        personalAssigned={personalAssignedRaw.map((a) => ({
          id: a.id,
          studentId: a.studentId!,
          studentName: studentNameById.get(a.studentId!) ?? "",
          title: a.title,
        }))}
        commonDueCols={commonDueCols}
        matrixRows={matrixRows}
        initialDone={initialDone}
      />
    </section>
  );
}
