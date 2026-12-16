import { cookies } from "next/headers";
import { classDatesAround, toDateOnly, todayInSeoul } from "@/lib/date";
import { requireStaff } from "@/server/auth/session";
import { signOut } from "@/server/auth/login";
import { scopeFor } from "@/server/auth/scope";
import { getFeedbackBoard } from "@/server/feedback/board";
import { listWeeks } from "@/server/lessons/queries";
import { listClasses } from "@/server/roster/queries";
import { ClassWeekBar } from "@/components/teacher/ClassWeekBar";
import { SaveStatusProvider } from "@/components/teacher/SaveStatusProvider";
import { TeacherNav } from "@/components/teacher/TeacherNav";
import styles from "@/components/teacher/teacher-shell.module.css";

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  const classRows = await listClasses(scope);

  const cookieStore = await cookies();
  const cookieClassId = cookieStore.get("cosmo_class")?.value;
  const currentClass =
    classRows.find((c) => c.id === cookieClassId) ?? classRows[0] ?? null;

  const weeks = currentClass ? await listWeeks(scope, currentClass.id) : [];
  const todayDate = currentClass
    ? toDateOnly(
        classDatesAround(currentClass.weekday, todayInSeoul(), 0, 0)[0]!,
      )
    : null;

  const todayWeekId = weeks.find((w) => w.date === todayDate)?.weekId;
  const reviewBoard = todayWeekId
    ? await getFeedbackBoard(scope, todayWeekId)
    : null;
  const reviewBadge = reviewBoard
    ? reviewBoard.students.filter(
        (s) => s.status === "draft" || s.status === "needs_fix",
      ).length
    : 0;

  return (
    <SaveStatusProvider>
      <div className={styles.app}>
        <aside className={styles.side}>
          <div className={styles.logo}>
            <span className={styles.orb} />
            <div>
              COSMO Teacher
              <small>문해와 사유 강사 페이지</small>
            </div>
          </div>
          <TeacherNav badges={{ review: reviewBadge }} />
        </aside>

        <div className={styles.main}>
          <div className={styles.top}>
            <ClassWeekBar
              classes={classRows.map((c) => ({ id: c.id, name: c.name }))}
              currentClassId={currentClass?.id ?? null}
              weeks={weeks}
              todayDate={todayDate}
            />
            <span className={styles.topName}>{staff.name}</span>
            <form action={signOut}>
              <button type="submit" className={styles.logoutButton}>
                로그아웃
              </button>
            </form>
          </div>
          <div className={styles.wrap}>{children}</div>
        </div>
      </div>
    </SaveStatusProvider>
  );
}
