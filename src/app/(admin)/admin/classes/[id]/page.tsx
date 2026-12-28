import Link from "next/link";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import {
  getClass,
  listBranchTeachers,
  listClassTeacherIds,
} from "@/server/roster/queries";
import {
  archiveClassAction,
  assignTeachersAction,
  updateClassAction,
} from "../actions";
import styles from "@/components/admin/admin-table.module.css";

const WEEKDAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"];

export default async function ClassEditPage({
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
  const classRow = await getClass(scope, id);
  const [teacherRows, assignedIds] = await Promise.all([
    listBranchTeachers(scope, classRow.branchId, undefined, id),
    listClassTeacherIds(scope, id),
  ]);
  const assigned = new Set(assignedIds);

  return (
    <section>
      <h1 className={styles.title}>반 수정</h1>
      {error && (
        <p className={styles.errorNotice} role="alert">
          {error}
        </p>
      )}

      <form action={updateClassAction} className={styles.editForm}>
        <input type="hidden" name="id" value={classRow.id} />
        <label className={styles.label}>
          이름
          <input
            name="name"
            defaultValue={classRow.name}
            required
            className={styles.input}
          />
        </label>
        <label className={styles.label}>
          학년
          <input
            name="grade"
            defaultValue={classRow.grade}
            required
            className={styles.input}
          />
        </label>
        <label className={styles.label}>
          요일
          <select
            name="weekday"
            defaultValue={classRow.weekday}
            className={styles.input}
          >
            {WEEKDAY_LABELS.map((label, index) => (
              <option key={label} value={index}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.label}>
          시작 시간
          <input
            name="startTime"
            type="time"
            defaultValue={classRow.startTime ?? ""}
            className={styles.input}
          />
        </label>
        <label className={styles.label}>
          종료 시간
          <input
            name="endTime"
            type="time"
            defaultValue={classRow.endTime ?? ""}
            className={styles.input}
          />
        </label>
        <label className={styles.label}>
          과정
          <select
            name="track"
            defaultValue={classRow.track}
            className={styles.input}
          >
            <option value="독해반">독해반</option>
            <option value="논리반">논리반</option>
          </select>
        </label>
        <label className={styles.label}>
          클래스데이 출석반
          <input
            name="classdayLabel"
            defaultValue={classRow.classdayLabel ?? ""}
            className={styles.input}
          />
        </label>
        <div className={styles.actions}>
          <button type="submit" className={styles.button}>
            저장
          </button>
          <Link href="/admin/classes" className={styles.cancelLink}>
            목록으로
          </Link>
        </div>
      </form>

      <h2 className={styles.subtitle}>담당 강사</h2>
      <form action={assignTeachersAction} className={styles.editForm}>
        <input type="hidden" name="classId" value={classRow.id} />
        {teacherRows.map((teacher) => (
          <label key={teacher.id} className={styles.label}>
            <input
              type="checkbox"
              name="staffIds"
              value={teacher.id}
              defaultChecked={assigned.has(teacher.id)}
            />{" "}
            {teacher.name}
          </label>
        ))}
        {teacherRows.length === 0 && (
          <p className={styles.hint}>이 지점에 등록된 강사가 없습니다.</p>
        )}
        <button type="submit" className={styles.button}>
          담당 강사 저장
        </button>
      </form>

      {classRow.active && (
        <form action={archiveClassAction} className={styles.form}>
          <input type="hidden" name="id" value={classRow.id} />
          <button type="submit" className={styles.button}>
            반 종료
          </button>
        </form>
      )}
    </section>
  );
}
