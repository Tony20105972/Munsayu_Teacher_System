import Link from "next/link";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { listBranches } from "@/server/org/queries";
import { listClasses } from "@/server/roster/queries";
import {
  createClassAction,
  deleteClassesAction,
  hideClassesAction,
  restoreClassesAction,
} from "./actions";
import {
  BulkBar,
  BulkSubmit,
  SelectAll,
} from "@/components/common/BulkControls";
import bulk from "@/components/common/bulk.module.css";
import styles from "@/components/admin/admin-table.module.css";

const WEEKDAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"];

function formatTimeRange(start: string | null, end: string | null): string {
  if (!start && !end) {
    return "-";
  }
  return `${start ?? "-"} ~ ${end ?? "-"}`;
}

export default async function ClassesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; done?: string }>;
}) {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const { error, done } = await searchParams;
  const [classRows, branchRows] = await Promise.all([
    listClasses(scope),
    listBranches(scope),
  ]);
  const branchName = new Map(branchRows.map((b) => [b.id, b.name]));

  return (
    <section>
      <h1 className={styles.title}>반</h1>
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
        <input type="hidden" name="back" value="/admin/classes" />
        <BulkBar>
          <BulkSubmit action={hideClassesAction}>선택 숨기기</BulkSubmit>
          <BulkSubmit action={restoreClassesAction}>
            선택 다시 보이기
          </BulkSubmit>
          <BulkSubmit
            action={deleteClassesAction}
            danger
            confirmText="고른 반 {n}개를 완전히 지웁니다. 그 반의 수업 기록, 점수, 과제, 사진, 피드백도 함께 지워지고 되돌릴 수 없습니다. 학생은 남습니다. 지울까요?"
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
                <th>지점</th>
                <th>학년</th>
                <th>요일</th>
                <th>시간</th>
                <th>과정</th>
                <th>상태</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {classRows.map((row) => (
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
                  <td>{branchName.get(row.branchId) ?? "-"}</td>
                  <td>{row.grade}</td>
                  <td>{WEEKDAY_LABELS[row.weekday]}</td>
                  <td>{formatTimeRange(row.startTime, row.endTime)}</td>
                  <td>{row.track}</td>
                  <td>{row.active ? "운영중" : "숨김"}</td>
                  <td>
                    <Link
                      href={`/admin/classes/${row.id}`}
                      className={styles.editLink}
                    >
                      수정
                    </Link>
                  </td>
                </tr>
              ))}
              {classRows.length === 0 && (
                <tr>
                  <td colSpan={9}>등록된 반이 없습니다.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </form>

      <h2 className={styles.subtitle}>반 추가</h2>
      <form action={createClassAction} className={styles.form}>
        {current.role === "hq_admin" ? (
          <select name="branchId" required className={styles.input}>
            <option value="">지점 선택</option>
            {branchRows.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        ) : (
          <p className={styles.hint}>
            {branchName.get(current.branchId ?? "") ?? ""}에 추가됩니다.
          </p>
        )}
        <input
          name="name"
          placeholder="이름"
          required
          className={styles.input}
        />
        <input
          name="grade"
          placeholder="학년 (예: 중1)"
          required
          className={styles.input}
        />
        <select name="weekday" defaultValue="1" className={styles.input}>
          {WEEKDAY_LABELS.map((label, index) => (
            <option key={label} value={index}>
              {label}
            </option>
          ))}
        </select>
        <input name="startTime" type="time" className={styles.input} />
        <input name="endTime" type="time" className={styles.input} />
        <select name="track" defaultValue="독해반" className={styles.input}>
          <option value="독해반">독해반</option>
          <option value="논리반">논리반</option>
        </select>
        <input
          name="classdayLabel"
          placeholder="클래스데이 출석반(선택)"
          className={styles.input}
        />
        <button type="submit" className={styles.button}>
          추가
        </button>
      </form>
    </section>
  );
}
