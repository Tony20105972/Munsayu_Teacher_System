import { cookies } from "next/headers";
import { classDatesAround, toDateOnly, todayInSeoul } from "@/lib/date";
import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { ensureWeek } from "@/server/lessons/queries";
import { getHomeBoard } from "@/server/report/home";
import { listClasses } from "@/server/roster/queries";
import { HomeBoard } from "@/components/teacher/HomeBoard";
import styles from "@/components/teacher/home-screen.module.css";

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
  const board = await getHomeBoard(scope, weekId);

  return (
    <HomeBoard
      staffName={staff.name}
      classLabel={formatClassLabel(currentClass)}
      board={board}
    />
  );
}
