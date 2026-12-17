import Link from "next/link";
import { headers } from "next/headers";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { listClasses, listStudents } from "@/server/roster/queries";
import { formatPhone } from "@/lib/phone";
import { newRequestId, runWithTiming, time } from "@/server/perf/timing";
import styles from "@/components/admin/admin-table.module.css";

const STATUS_LABELS: Record<string, string> = {
  enrolled: "재원",
  paused: "휴원",
  left: "퇴원",
};

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; classId?: string; status?: string }>;
}) {
  const reqId = (await headers()).get("x-request-id") ?? newRequestId();
  const { error, classId, status } = await searchParams;
  const [studentRows, classRows] = await runWithTiming(
    reqId,
    "page:admin/students",
    async () => {
      const current = await time("db:requireRole", () =>
        requireRole("hq_admin", "branch_manager"),
      );
      const scope = await time("db:scopeFor", () => scopeFor(current));
      return time("db:listStudentsAndClasses", () =>
        Promise.all([
          listStudents(scope, { classId, status }),
          listClasses(scope),
        ]),
      );
    },
  );

  return (
    <section>
      <h1 className={styles.title}>학생</h1>
      <p className={styles.hint}>
        <a href="/admin/roster-export" className={styles.editLink}>
          명단 내려받기 (xlsx)
        </a>
      </p>
      {error && (
        <p className={styles.errorNotice} role="alert">
          {error}
        </p>
      )}

      <form className={styles.form}>
        <select
          name="classId"
          defaultValue={classId ?? ""}
          className={styles.input}
        >
          <option value="">전체 반</option>
          {classRows.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          name="status"
          defaultValue={status ?? ""}
          className={styles.input}
        >
          <option value="">전체 상태</option>
          <option value="enrolled">재원</option>
          <option value="paused">휴원</option>
          <option value="left">퇴원</option>
        </select>
        <button type="submit" className={styles.button}>
          필터
        </button>
      </form>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>이름</th>
              <th>학년</th>
              <th>학교</th>
              <th>상태</th>
              <th>보호자 연락처</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {studentRows.map((row) => (
              <tr key={row.id}>
                <td>{row.name}</td>
                <td>{row.grade}</td>
                <td>{row.school ?? "-"}</td>
                <td>{STATUS_LABELS[row.status] ?? row.status}</td>
                <td>
                  {row.guardianPhone ? formatPhone(row.guardianPhone) : "-"}
                </td>
                <td>
                  <Link
                    href={`/admin/students/${row.id}`}
                    className={styles.editLink}
                  >
                    수정
                  </Link>
                </td>
              </tr>
            ))}
            {studentRows.length === 0 && (
              <tr>
                <td colSpan={6}>등록된 학생이 없습니다.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
