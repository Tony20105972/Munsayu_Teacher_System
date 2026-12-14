import { requireRole } from "@/server/auth/session";
import { signOut } from "@/server/auth/login";
import { AdminNav } from "@/components/admin/AdminNav";
import styles from "@/components/admin/admin-shell.module.css";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staff = await requireRole("hq_admin", "branch_manager");

  return (
    <div className={styles.app}>
      <aside className={styles.side}>
        <div className={styles.logo}>
          <span className={styles.orb} />
          <div>
            COSMO Admin
            <small>문해와 사유 관리자 페이지</small>
          </div>
        </div>
        <AdminNav role={staff.role} />
      </aside>

      <div className={styles.main}>
        <div className={styles.top}>
          <span className={styles.topName}>{staff.name}</span>
          <span className={styles.sp} />
          <form action={signOut}>
            <button type="submit" className={styles.logoutButton}>
              로그아웃
            </button>
          </form>
        </div>
        <div className={styles.wrap}>{children}</div>
      </div>
    </div>
  );
}
