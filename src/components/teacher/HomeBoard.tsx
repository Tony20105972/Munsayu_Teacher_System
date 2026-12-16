import Link from "next/link";
import styles from "./home-screen.module.css";

function formatTime(iso: string): string {
  const date = new Date(iso);
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${month}/${day} ${hh}:${mm}`;
}

type HomeStep = {
  key: string;
  label: string;
  state: "done" | "current" | "pending";
  detail: string;
  href: string;
};

type HomeTodo = { studentId: string; label: string; href: string };

type HomeLastWeekView = {
  studentId: string;
  name: string;
  viewedAt: string | null;
};

type HomeBoardData = {
  steps: HomeStep[];
  stats: {
    recordDone: number;
    recordTotal: number;
    photoDone: number;
    photoTotal: number;
    feedbackPending: number;
    lastWeekViewed: number;
    lastWeekTotal: number;
  };
  todos: HomeTodo[];
  lastWeek: { label: string | null; views: HomeLastWeekView[] };
};

export function HomeBoard({
  staffName,
  classLabel,
  board,
}: {
  staffName: string;
  classLabel: string;
  board: HomeBoardData;
}) {
  return (
    <section>
      <h1 className={styles.title}>{staffName} 선생님, 이번 주 할 일입니다</h1>
      <p className={styles.lead}>
        {classLabel} 수업입니다. 아래 순서대로 진행하세요.
      </p>

      <div className={styles.card}>
        <div className={styles.cardHead}>이번 주 진행 상황</div>
        <div className={styles.steps}>
          {board.steps.map((step) => (
            <Link
              key={step.key}
              href={step.href}
              className={`${styles.step} ${
                step.state === "done"
                  ? styles.stepDone
                  : step.state === "current"
                    ? styles.stepCurrent
                    : styles.stepPending
              }`}
            >
              <span className={styles.stepLabel}>{step.label}</span>
              <span className={styles.stepDetail}>{step.detail}</span>
            </Link>
          ))}
        </div>
      </div>

      <div className={styles.statGrid}>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>수업 기록 입력</div>
          <div className={styles.statNum}>
            {board.stats.recordDone}/{board.stats.recordTotal}
            <small>명</small>
          </div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>첨삭본 사진</div>
          <div className={styles.statNum}>
            {board.stats.photoDone}/{board.stats.photoTotal}
            <small>명</small>
          </div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>피드백 작성 전</div>
          <div className={styles.statNum}>
            {board.stats.feedbackPending}
            <small>명</small>
          </div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>지난주 열람</div>
          <div className={styles.statNum}>
            {board.stats.lastWeekTotal === 0 ? (
              "-"
            ) : (
              <>
                {board.stats.lastWeekViewed}/{board.stats.lastWeekTotal}
                <small>명</small>
              </>
            )}
          </div>
        </div>
      </div>

      <div className={styles.grid2}>
        <div className={styles.card}>
          <div className={styles.cardHead}>지금 할 일</div>
          {board.todos.length === 0 ? (
            <p className={styles.muted}>지금 할 일이 없습니다</p>
          ) : (
            <ul className={styles.todoList}>
              {board.todos.map((todo) => (
                <li key={`${todo.studentId}-${todo.label}`}>
                  <Link href={todo.href}>{todo.label}</Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className={styles.card}>
          <div className={styles.cardHead}>지난주 리포트 열람</div>
          {board.lastWeek.label === null ? (
            <p className={styles.muted}>지난주 수업 기록이 없습니다</p>
          ) : (
            <>
              <p className={`${styles.muted} ${styles.small}`}>
                {board.lastWeek.label} 발송분
              </p>
              {board.lastWeek.views.length === 0 ? (
                <p className={styles.muted}>아직 내보내지 않았습니다</p>
              ) : (
                <ul className={styles.viewList}>
                  {board.lastWeek.views.map((v) => (
                    <li key={v.studentId}>
                      <span>{v.name}</span>
                      <span
                        className={
                          v.viewedAt ? styles.viewedOk : styles.viewedWait
                        }
                      >
                        {v.viewedAt ? formatTime(v.viewedAt) : "미열람"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
