import Link from "next/link";
import { headers } from "next/headers";
import { toDateOnly, todayInSeoul } from "@/lib/date";
import { requireStaff } from "@/server/auth/session";
import { listBranchChoices } from "@/server/org/queries";
import { scopeFor } from "@/server/auth/scope";
import {
  getGuardians,
  listClasses,
  listStudents,
} from "@/server/roster/queries";
import { vocabHistory } from "@/server/assessments/queries";
import { completionRate } from "@/server/assignments/queries";
import { maskPhone } from "@/lib/phone";
import { listStudentPortfolio } from "@/server/media/queries";
import { listSentWeeklyReports } from "@/server/report/weekly";
import { newRequestId, runWithTiming, time } from "@/server/perf/timing";
import { StudentsTable } from "@/components/teacher/StudentsTable";
import { ManagePanel } from "@/components/teacher/ManagePanel";
import {
  ClassBranchForm,
  NewClassForm,
  NewStudentForm,
} from "@/components/teacher/ManualEntry";
import manual from "@/components/teacher/manual-entry.module.css";
import { listHiddenClasses } from "@/server/deletion/queries";
import bulk from "@/components/common/bulk.module.css";
import {
  deleteClassesAction,
  addStudentAction,
  changeClassBranchAction,
  createOwnClassAction,
  deleteStudentsAction,
  hideClassesAction,
  hideStudentsAction,
  restoreClassesAction,
  restoreStudentsAction,
  updateStudentAction,
} from "./actions";

const MANAGE_ACTIONS = {
  hideStudents: hideStudentsAction,
  restoreStudents: restoreStudentsAction,
  deleteStudents: deleteStudentsAction,
  hideClasses: hideClassesAction,
  restoreClasses: restoreClassesAction,
  deleteClasses: deleteClassesAction,
};

function Notices({ done, error }: { done?: string; error?: string }) {
  return (
    <>
      {error && (
        <p className={bulk.error} role="alert">
          {error}
        </p>
      )}
      {done && (
        <p className={bulk.notice} role="status">
          {done}
        </p>
      )}
    </>
  );
}
import styles from "@/components/teacher/students-table.module.css";

const RECENT_WINDOW_DAYS = 28;

const WEEKDAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"];

function formatClassLabel(c: {
  name: string;
  weekday: number;
  startTime: string | null;
  endTime: string | null;
}): string {
  const time =
    c.startTime && c.endTime
      ? `${c.startTime.slice(0, 5)}~${c.endTime.slice(0, 5)}`
      : "";
  return `${c.name} (${WEEKDAY_LABELS[c.weekday]}${time ? ` ${time}` : ""})`;
}

export default async function TeacherStudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string; done?: string; error?: string }>;
}) {
  const reqId = (await headers()).get("x-request-id") ?? newRequestId();
  const { classId, done, error } = await searchParams;

  const data = await runWithTiming(reqId, "page:t/students", async () => {
    const staff = await time("db:requireStaff", () => requireStaff());
    const scope = await time("db:scopeFor", () => scopeFor(staff));
    const [classRows, hiddenClasses] = await time("db:listClasses", () =>
      Promise.all([listClasses(scope), listHiddenClasses(scope)]),
    );

    // 지점 선택은 강사만. 지점장은 자기 지점에만 만든다
    const newClass = {
      branches: staff.role === "teacher" ? await listBranchChoices(scope) : [],
      defaultBranchId: staff.branchId,
    };

    if (classRows.length === 0) {
      return { classRows, hiddenClasses, newClass, empty: true as const };
    }

    const selected = classRows.find((c) => c.id === classId) ?? classRows[0]!;
    const [studentRows, hiddenStudents] = await time("db:listStudents", () =>
      Promise.all([
        listStudents(scope, { classId: selected.id }),
        listStudents(scope, { classId: selected.id, hidden: true }),
      ]),
    );
    const guardiansByStudent = Object.fromEntries(
      await time(
        "db:guardiansByStudent",
        () =>
          Promise.all(
            studentRows.map(async (s) => [
              s.id,
              (await getGuardians(scope, s.id)).map((g) => ({
                id: g.id,
                name: g.name,
                relation: g.relation,
                phone: maskPhone(g.phone),
                isPrimary: g.isPrimary,
              })),
            ]),
          ),
        { count: studentRows.length },
      ),
    );

    const today = todayInSeoul();
    const todayDate = toDateOnly(today);
    const fromDate = new Date(today);
    fromDate.setDate(fromDate.getDate() - RECENT_WINDOW_DAYS);
    const fromDateStr = toDateOnly(fromDate);

    const vocabByStudent = Object.fromEntries(
      await time(
        "db:vocabByStudent",
        () =>
          Promise.all(
            studentRows.map(async (s) => [
              s.id,
              await vocabHistory(scope, s.id, todayDate),
            ]),
          ),
        { count: studentRows.length },
      ),
    );
    const homeworkRateByStudent = Object.fromEntries(
      await time(
        "db:homeworkRateByStudent",
        () =>
          Promise.all(
            studentRows.map(async (s) => {
              const { done, total } = await completionRate(
                scope,
                s.id,
                fromDateStr,
                todayDate,
              );
              return [
                s.id,
                total > 0 ? Math.round((done / total) * 100) : null,
              ];
            }),
          ),
        { count: studentRows.length },
      ),
    );

    const portfolioByStudent = Object.fromEntries(
      await time(
        "db:portfolioByStudent",
        () =>
          Promise.all(
            studentRows.map(async (s) => [
              s.id,
              await listStudentPortfolio(scope, s.id),
            ]),
          ),
        { count: studentRows.length },
      ),
    );
    const sentReportsByStudent = Object.fromEntries(
      await time(
        "db:sentReportsByStudent",
        () =>
          Promise.all(
            studentRows.map(async (s) => [
              s.id,
              await listSentWeeklyReports(scope, s.id),
            ]),
          ),
        { count: studentRows.length },
      ),
    );

    return {
      empty: false as const,
      newClass,
      classRows,
      hiddenClasses,
      hiddenStudents,
      selected,
      studentRows,
      guardiansByStudent,
      vocabByStudent,
      homeworkRateByStudent,
      portfolioByStudent,
      sentReportsByStudent,
    };
  });

  if (data.empty) {
    return (
      <section>
        <h1 className={styles.title}>반과 학생</h1>
        <Notices done={done} error={error} />
        <div className={manual.empty}>
          <p className={manual.emptyTitle}>담당 반이 아직 없습니다</p>
          <p className={manual.emptyText}>
            반을 먼저 만들면 학생을 한 명씩 넣을 수 있습니다. 엑셀 명단이 있으면
            한 번에 올려도 됩니다.
          </p>
          <h2 className={manual.sectionTitle}>반 만들기</h2>
          <NewClassForm action={createOwnClassAction} {...data.newClass} />
          <p
            className={manual.emptyText}
            style={{ marginTop: 16, marginBottom: 0 }}
          >
            <Link href="/t/students/import">엑셀로 명단 올리기</Link>
          </p>
        </div>
        {data.hiddenClasses.length > 0 && (
          <ManagePanel
            back="/t/students"
            className={null}
            students={[]}
            hiddenStudents={[]}
            classes={[]}
            hiddenClasses={data.hiddenClasses.map((c) => ({
              id: c.id,
              label: c.name,
            }))}
            actions={MANAGE_ACTIONS}
            open
          />
        )}
      </section>
    );
  }
  const {
    classRows,
    hiddenClasses,
    hiddenStudents,
    selected,
    studentRows,
    guardiansByStudent,
    vocabByStudent,
    homeworkRateByStudent,
    portfolioByStudent,
    sentReportsByStudent,
    newClass,
  } = data;

  return (
    <section>
      <h1 className={styles.title}>반과 학생</h1>
      <Notices done={done} error={error} />
      <p className={styles.lead}>
        학생을 누르면 기본 정보와 보호자, 수강 반을 볼 수 있습니다.
      </p>
      <p className={styles.lead}>
        <Link href="/t/students/import">엑셀로 명단 올리기</Link>
      </p>
      <details className={manual.box} open={Boolean(done || error)}>
        <summary className={manual.summary}>직접 넣기 (엑셀 없이)</summary>
        <h2 className={manual.sectionTitle}>{selected.name}에 학생 넣기</h2>
        <NewStudentForm
          action={addStudentAction}
          classId={selected.id}
          className={selected.name}
          defaultGrade={selected.grade}
        />
        <h2 className={manual.sectionTitle}>새 반 만들기</h2>
        <NewClassForm action={createOwnClassAction} {...newClass} />
      </details>
      <div className={styles.seg}>
        {classRows.map((c) => (
          <Link
            key={c.id}
            href={`/t/students?classId=${c.id}`}
            className={c.id === selected.id ? styles.segBtnOn : styles.segBtn}
          >
            {formatClassLabel(c)}
          </Link>
        ))}
      </div>

      {newClass.branches.length > 1 && (
        <details className={manual.box}>
          <summary className={manual.summary}>
            {selected.name} 지점:{" "}
            {newClass.branches.find((b) => b.id === selected.branchId)?.name}
          </summary>
          <ClassBranchForm
            action={changeClassBranchAction}
            classId={selected.id}
            branchId={selected.branchId}
            branches={newClass.branches}
          />
        </details>
      )}

      <StudentsTable
        students={studentRows}
        guardiansByStudent={guardiansByStudent}
        vocabByStudent={vocabByStudent}
        homeworkRateByStudent={homeworkRateByStudent}
        portfolioByStudent={portfolioByStudent}
        sentReportsByStudent={sentReportsByStudent}
        classLabel={formatClassLabel(selected)}
        classId={selected.id}
        updateAction={updateStudentAction}
        done={done}
        error={error}
      />

      <ManagePanel
        back={`/t/students?classId=${selected.id}`}
        className={selected.name}
        students={studentRows.map((st) => ({ id: st.id, label: st.name }))}
        hiddenStudents={hiddenStudents.map((st) => ({
          id: st.id,
          label: st.name,
        }))}
        classes={classRows.map((c) => ({
          id: c.id,
          label: formatClassLabel(c),
        }))}
        hiddenClasses={hiddenClasses.map((c) => ({ id: c.id, label: c.name }))}
        actions={MANAGE_ACTIONS}
        open={Boolean(done || error)}
      />
    </section>
  );
}
