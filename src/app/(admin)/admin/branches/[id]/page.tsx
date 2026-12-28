import Link from "next/link";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { getBranch } from "@/server/org/queries";
import { deleteBranchAction, updateBranchAction } from "../actions";
import styles from "@/components/admin/admin-table.module.css";

export default async function BranchEditPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const current = await requireRole("hq_admin");
  const scope = await scopeFor(current);
  const { id } = await params;
  const { error } = await searchParams;
  const branch = await getBranch(scope, id);

  return (
    <section>
      <h1 className={styles.title}>지점 수정</h1>
      {error && (
        <p className={styles.errorNotice} role="alert">
          {error}
        </p>
      )}

      <form action={updateBranchAction} className={styles.editForm}>
        <input type="hidden" name="id" value={branch.id} />
        <label className={styles.label}>
          이름
          <input
            name="name"
            defaultValue={branch.name}
            required
            className={styles.input}
          />
        </label>
        <label className={styles.label}>
          전화
          <input
            name="phone"
            defaultValue={branch.phone ?? ""}
            className={styles.input}
          />
        </label>
        <label className={styles.label}>
          주소
          <input
            name="address"
            defaultValue={branch.address ?? ""}
            className={styles.input}
          />
        </label>
        <div className={styles.actions}>
          <button type="submit" className={styles.button}>
            저장
          </button>
          <Link href="/admin/branches" className={styles.cancelLink}>
            목록으로
          </Link>
        </div>
      </form>

      <h2 className={styles.subtitle}>지점 삭제</h2>
      <p className={styles.hint}>
        직원, 반, 학생이 모두 없는 지점만 지울 수 있습니다. 지우면 되돌릴 수
        없습니다.
      </p>
      <form action={deleteBranchAction} className={styles.form}>
        <input type="hidden" name="id" value={branch.id} />
        <label>
          <input type="checkbox" required /> {branch.name} 지점을 지웁니다
        </label>
        <button type="submit" className={styles.button}>
          지점 삭제
        </button>
      </form>
    </section>
  );
}
