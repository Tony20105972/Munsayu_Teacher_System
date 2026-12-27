import Link from "next/link";
import styles from "./manual-entry.module.css";

// 담당 반이 없는 강사(새로 온 강사 등)가 반이 필요한 화면에 들어왔을 때: 404 대신 다음에 할 일을 보여 준다
export function NoClassNotice({ title }: { title: string }) {
  return (
    <section>
      <h1 className={styles.pageTitle}>{title}</h1>
      <div className={styles.empty}>
        <p className={styles.emptyTitle}>담당 반이 아직 없습니다</p>
        <p className={styles.emptyText}>
          반을 만들고 학생을 넣으면 이 화면을 쓸 수 있습니다. 엑셀 명단이 없어도
          한 명씩 직접 넣을 수 있습니다.
        </p>
        <div className={styles.actions}>
          <Link href="/t/students" className={styles.primary}>
            반 만들고 학생 넣기
          </Link>
          <Link href="/t/students/import" className={styles.secondary}>
            엑셀로 명단 올리기
          </Link>
        </div>
      </div>
    </section>
  );
}

// 이 날짜에 수강하는 학생이 없는 수업 기록: 빈 화면에 피드백 버튼만 남지 않게 한다
export function NoStudentsNotice() {
  return (
    <div className={styles.empty}>
      <p className={styles.emptyTitle}>이 날짜에 수강하는 학생이 없습니다</p>
      <p className={styles.emptyText}>
        학생을 넣었거나, 학생이 수강을 시작한 주를 골라 주세요.
      </p>
      <div className={styles.actions}>
        <Link href="/t/students" className={styles.primary}>
          반과 학생으로 가기
        </Link>
      </div>
    </div>
  );
}
