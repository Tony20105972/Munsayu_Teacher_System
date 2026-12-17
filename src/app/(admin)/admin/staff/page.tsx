import Link from "next/link";
import { headers } from "next/headers";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { listBranches, listStaff } from "@/server/org/queries";
import { newRequestId, runWithTiming, time } from "@/server/perf/timing";
import { inviteStaffAction } from "./actions";
import styles from "@/components/admin/admin-table.module.css";

const ROLE_LABEL: Record<string, string> = {
  hq_admin: "본사",
  branch_manager: "지점장",
  teacher: "강사",
};

export default async function StaffPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const reqId = (await headers()).get("x-request-id") ?? newRequestId();
  const { error } = await searchParams;
  const { current, staffRows, branchRows } = await runWithTiming(
    reqId,
    "page:admin/staff",
    async () => {
      const current = await time("db:requireRole", () =>
        requireRole("hq_admin", "branch_manager"),
      );
      const scope = await time("db:scopeFor", () => scopeFor(current));
      const [staffRows, branchRows] = await time(
        "db:listStaffAndBranches",
        () => Promise.all([listStaff(scope), listBranches(scope)]),
      );
      return { current, staffRows, branchRows };
    },
  );
  const branchName = new Map(branchRows.map((b) => [b.id, b.name]));

  return (
    <section>
      <h1 className={styles.title}>직원</h1>
      {error && (
        <p className={styles.errorNotice} role="alert">
          {error}
        </p>
      )}

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>이름</th>
              <th>이메일</th>
              <th>역할</th>
              <th>지점</th>
              <th>상태</th>
              <th>마지막 로그인</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {staffRows.map((row) => (
              <tr key={row.id}>
                <td>{row.name}</td>
                <td>{row.email}</td>
                <td>{ROLE_LABEL[row.role]}</td>
                <td>
                  {row.branchId ? (branchName.get(row.branchId) ?? "-") : "-"}
                </td>
                <td>{row.active ? "활성" : "비활성"}</td>
                <td>
                  {row.lastLoginAt
                    ? new Date(row.lastLoginAt).toLocaleDateString("ko-KR")
                    : "-"}
                </td>
                <td>
                  <Link
                    href={`/admin/staff/${row.id}`}
                    className={styles.editLink}
                  >
                    수정
                  </Link>
                </td>
              </tr>
            ))}
            {staffRows.length === 0 && (
              <tr>
                <td colSpan={7}>등록된 직원이 없습니다.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h2 className={styles.subtitle}>직원 초대</h2>
      <form action={inviteStaffAction} className={styles.form}>
        <input
          name="name"
          placeholder="이름"
          required
          className={styles.input}
        />
        <input
          name="email"
          type="email"
          placeholder="이메일"
          required
          className={styles.input}
        />
        {current.role === "hq_admin" ? (
          <>
            <select name="role" className={styles.input} defaultValue="teacher">
              <option value="teacher">강사</option>
              <option value="branch_manager">지점장</option>
              <option value="hq_admin">본사</option>
            </select>
            {branchRows.length === 0 ? (
              <p className={styles.hint}>먼저 지점을 만들어 주세요.</p>
            ) : (
              <select name="branchId" className={styles.input} required>
                <option value="">지점 선택</option>
                {branchRows.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}
          </>
        ) : (
          <p className={styles.hint}>
            {branchName.get(current.branchId ?? "") ?? ""} 강사로 초대됩니다.
          </p>
        )}
        <button type="submit" className={styles.button}>
          초대
        </button>
      </form>
    </section>
  );
}
