import { cookies } from "next/headers";
import Link from "next/link";
import { classDatesAround, toDateOnly, todayInSeoul } from "@/lib/date";
import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { ensureWeek, getWeekBoard } from "@/server/lessons/queries";
import { listClasses } from "@/server/roster/queries";
import styles from "@/components/teacher/home-screen.module.css";

export default async function TeacherHomePage() {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  const classRows = await listClasses(scope);

  if (classRows.length === 0) {
    return (
      <section>
        <h1 className={styles.title}>홈</h1>
        <p>담당 반이 아직 없습니다</p>
      </section>
    );
  }

  const cookieStore = await cookies();
  const cookieClassId = cookieStore.get("cosmo_class")?.value;
  const currentClass =
    classRows.find((c) => c.id === cookieClassId) ?? classRows[0]!;

  const todayDate = toDateOnly(
    classDatesAround(currentClass.weekday, todayInSeoul(), 0, 0)[0]!,
  );
  const weekId = await ensureWeek(scope, currentClass.id, todayDate);
  const board = await getWeekBoard(scope, weekId);
  const total = board.students.length;
  const done = board.students.filter((s) => s.attendance !== null).length;

  return (
    <section>
      <h1 className={styles.title}>홈</h1>
      <div className={styles.card}>
        <div className={styles.cardHead}>이번 주 수업 기록</div>
        <p className={styles.progress}>
          이번 주 수업 기록{" "}
          <span className={styles.progressCount}>
            {done}/{total}명
          </span>{" "}
          입력
        </p>
        <Link href={`/t/record/${weekId}`} className={styles.linkButton}>
          수업 기록 바로 가기
        </Link>
      </div>
    </section>
  );
}
