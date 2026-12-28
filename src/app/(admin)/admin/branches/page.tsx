import Link from "next/link";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { listBranches } from "@/server/org/queries";
import { createBranchAction, deleteBranchesAction } from "./actions";
import {
  BulkBar,
  BulkSubmit,
  SelectAll,
} from "@/components/common/BulkControls";
import bulk from "@/components/common/bulk.module.css";
import styles from "@/components/admin/admin-table.module.css";

export default async function BranchesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; done?: string }>;
}) {
  const current = await requireRole("hq_admin");
  const scope = await scopeFor(current);
  const { error, done } = await searchParams;
  const branchRows = await listBranches(scope);

  return (
    <section>
      <h1 className={styles.title}>지점</h1>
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

      <form>
        <input type="hidden" name="back" value="/admin/branches" />
        <BulkBar>
          <BulkSubmit
            action={deleteBranchesAction}
            danger
            confirmText="고른 지점 {n}곳을 지웁니다. 되돌릴 수 없습니다. 지울까요?"
          >
            선택 삭제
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
                <th>전화</th>
                <th>주소</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {branchRows.map((branch) => (
                <tr key={branch.id}>
                  <td>
                    <input
                      type="checkbox"
                      name="ids"
                      value={branch.id}
                      aria-label={`${branch.name} 선택`}
                    />
                  </td>
                  <td>{branch.name}</td>
                  <td>{branch.phone ?? "-"}</td>
                  <td>{branch.address ?? "-"}</td>
                  <td>
                    <Link
                      href={`/admin/branches/${branch.id}`}
                      className={styles.editLink}
                    >
                      이름 변경, 삭제
                    </Link>
                  </td>
                </tr>
              ))}
              {branchRows.length === 0 && (
                <tr>
                  <td colSpan={5}>등록된 지점이 없습니다.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </form>

      <h2 className={styles.subtitle}>지점 추가</h2>
      <form action={createBranchAction} className={styles.form}>
        <input
          name="name"
          placeholder="이름"
          required
          className={styles.input}
        />
        <input name="phone" placeholder="전화" className={styles.input} />
        <input name="address" placeholder="주소" className={styles.input} />
        <button type="submit" className={styles.button}>
          추가
        </button>
      </form>
    </section>
  );
}
