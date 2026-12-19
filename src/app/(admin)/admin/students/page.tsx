import Link from "next/link";
import { headers } from "next/headers";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { listClasses, listStudents } from "@/server/roster/queries";
import { formatPhone } from "@/lib/phone";
import { newRequestId, runWithTiming, time } from "@/server/perf/timing";
import styles from "@/components/admin/admin-table.module.css";
import {
  deleteStudentsAction,
  hideStudentsAction,
  restoreStudentsAction,
} from "./actions";
import {
  BulkBar,
  BulkSubmit,
  SelectAll,
} from "@/components/common/BulkControls";
import bulk from "@/components/common/bulk.module.css";

const STATUS_LABELS: Record<string, string> = {
  enrolled: "재원",
  paused: "휴원",
  left: "퇴원",
};

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    done?: string;
    classId?: string;
    status?: string;
    hidden?: string;
  }>;
}) {
  const reqId = (await headers()).get("x-request-id") ?? newRequestId();
  const { error, done, classId, status, hidden } = await searchParams;
  const showHidden = hidden === "1";
  const query = new URLSearchParams();
  if (classId) query.set("classId", classId);
  if (status) query.set("status", status);
  const hiddenQuery = new URLSearchParams(query);
  hiddenQuery.set("hidden", "1");
  const back = `/admin/students${showHidden ? `?${hiddenQuery}` : query.size ? `?${query}` : ""}`;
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
          listStudents(scope, { classId, status, hidden: showHidden }),
          listClasses(scope),
        ]),
      );
    },
  );

  return (
    <section>
      <h1 className={styles.title}>{showHidden ? "숨긴 학생" : "학생"}</h1>
      <p className={styles.hint}>
        <a href="/admin/roster-export" className={styles.editLink}>
          명단 내려받기 (xlsx)
        </a>{" "}
        <Link
          href={
            showHidden
              ? `/admin/students${query.size ? `?${query}` : ""}`
              : `/admin/students?${hiddenQuery}`
          }
          className={styles.editLink}
        >
          {showHidden ? "학생 목록으로" : "숨긴 학생 보기"}
        </Link>
      </p>
      {error && (
        <p className={styles.errorNotice} role="alert">
          {error}
        </p>
      )}
      {done && (
        <p className={bulk.notice} role="status">
          {done}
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
        {showHidden && <input type="hidden" name="hidden" value="1" />}
        <button type="submit" className={styles.button}>
          필터
        </button>
      </form>

      <form>
        <input type="hidden" name="back" value={back} />
        <BulkBar>
          {showHidden ? (
            <BulkSubmit action={restoreStudentsAction}>
              선택 다시 보이기
            </BulkSubmit>
          ) : (
            <BulkSubmit action={hideStudentsAction}>선택 숨기기</BulkSubmit>
          )}
          <BulkSubmit
            action={deleteStudentsAction}
            danger
            confirmText="고른 학생 {n}명을 완전히 지웁니다. 보호자 연락처, 수업 기록, 점수, 사진, 피드백, 보낸 리포트 링크도 함께 지워지고 되돌릴 수 없습니다. 지울까요?"
          >
            선택 영구 삭제
          </BulkSubmit>
        </BulkBar>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>
                  <SelectAll />
                </th>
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
                  <td>
                    <input
                      type="checkbox"
                      name="ids"
                      value={row.id}
                      aria-label={`${row.name} 선택`}
                    />
                  </td>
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
                  <td colSpan={7}>
                    {showHidden
                      ? "숨긴 학생이 없습니다."
                      : "등록된 학생이 없습니다."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </form>
    </section>
  );
}
