import Link from "next/link";
import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import {
  getGuardians,
  listClasses,
  listStudents,
} from "@/server/roster/queries";
import { maskPhone } from "@/lib/phone";
import { StudentsTable } from "@/components/teacher/StudentsTable";
import styles from "@/components/teacher/students-table.module.css";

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
  searchParams: Promise<{ classId?: string }>;
}) {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  const { classId } = await searchParams;

  const classRows = await listClasses(scope);

  if (classRows.length === 0) {
    return (
      <section>
        <h1 className={styles.title}>반과 학생</h1>
        <p>담당 반이 아직 없습니다</p>
      </section>
    );
  }

  const selected = classRows.find((c) => c.id === classId) ?? classRows[0]!;
  const studentRows = await listStudents(scope, { classId: selected.id });
  const guardiansByStudent = Object.fromEntries(
    await Promise.all(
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
  );

  return (
    <section>
      <h1 className={styles.title}>반과 학생</h1>
      <p className={styles.lead}>
        학생을 누르면 기본 정보와 보호자, 수강 반을 볼 수 있습니다.
      </p>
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

      <StudentsTable
        students={studentRows}
        guardiansByStudent={guardiansByStudent}
        classLabel={formatClassLabel(selected)}
      />
    </section>
  );
}
