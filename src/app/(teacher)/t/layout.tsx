import { requireStaff } from "@/server/auth/session";
import { signOut } from "@/server/auth/login";
import { TeacherNav } from "@/components/teacher/TeacherNav";
import styles from "@/components/teacher/teacher-shell.module.css";

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staff = await requireStaff();

  return (
    <div className={styles.app}>
      <aside className={styles.side}>
        <div className={styles.logo}>
          <span className={styles.orb} />
          <div>
            COSMO Teacher
            <small>문해와 사유 강사 페이지</small>
          </div>
        </div>
        <TeacherNav />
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
