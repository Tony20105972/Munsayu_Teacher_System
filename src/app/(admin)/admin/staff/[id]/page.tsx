import Link from "next/link";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { db } from "@/server/db/client";
import { getStaffMember, listBranches } from "@/server/org/queries";
import { changeRoleAction, setActiveAction } from "../actions";
import styles from "@/components/admin/admin-table.module.css";

export default async function StaffEditPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const { id } = await params;
  const { error } = await searchParams;
  const target = await getStaffMember(scope, id, db);
  const branchRows = await listBranches(scope, db);
  const branchName = new Map(branchRows.map((b) => [b.id, b.name]));
  const isSelf = current.id === target.id;

  return (
    <section>
      <h1 className={styles.title}>직원 수정</h1>
      {error && (
        <p className={styles.errorNotice} role="alert">
          {error}
        </p>
      )}

      <dl className={styles.detail}>
        <dt>이름</dt>
        <dd>{target.name}</dd>
        <dt>이메일</dt>
        <dd>{target.email}</dd>
        <dt>지점</dt>
        <dd>
          {target.branchId ? (branchName.get(target.branchId) ?? "-") : "-"}
        </dd>
        <dt>상태</dt>
        <dd>{target.active ? "활성" : "비활성"}</dd>
      </dl>

      {current.role === "hq_admin" && (
        <form action={changeRoleAction} className={styles.form}>
          <input type="hidden" name="staffId" value={target.id} />
          <select
            name="role"
            defaultValue={target.role}
            className={styles.input}
          >
            <option value="teacher">강사</option>
            <option value="branch_manager">지점장</option>
            <option value="hq_admin">본사</option>
          </select>
          <button type="submit" className={styles.button}>
            역할 변경
          </button>
        </form>
      )}

      {!isSelf && (
        <form action={setActiveAction} className={styles.form}>
          <input type="hidden" name="staffId" value={target.id} />
          <input
            type="hidden"
            name="active"
            value={(!target.active).toString()}
          />
          <button type="submit" className={styles.button}>
            {target.active ? "비활성화" : "활성화"}
          </button>
        </form>
      )}

      <Link href="/admin/staff" className={styles.cancelLink}>
        목록으로
      </Link>
    </section>
  );
}
