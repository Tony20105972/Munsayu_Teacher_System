import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import {
  getGuardians,
  getStudent,
  getStudentEnrollment,
  listClasses,
} from "@/server/roster/queries";
import { formatPhone } from "@/lib/phone";
import { withJosa } from "@/lib/josa";
import {
  moveEnrollmentAction,
  updateStudentAction,
  upsertGuardianAction,
} from "../actions";
import styles from "@/components/admin/admin-table.module.css";

const STATUS_LABELS: Record<string, string> = {
  enrolled: "재원",
  paused: "휴원",
  left: "퇴원",
};

export default async function StudentEditPage({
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
  const studentRow = await getStudent(scope, id);
  if (!studentRow) {
    notFound();
  }
  const [guardianRows, currentClassId, classRows] = await Promise.all([
    getGuardians(scope, id),
    getStudentEnrollment(scope, id),
    listClasses(scope),
  ]);
  const className = new Map(classRows.map((c) => [c.id, c.name]));

  return (
    <section>
      <h1 className={styles.title}>{studentRow.name} 학생 수정</h1>
      {error && (
        <p className={styles.errorNotice} role="alert">
          {error}
        </p>
      )}

      <form action={updateStudentAction} className={styles.editForm}>
        <input type="hidden" name="id" value={studentRow.id} />
        <p className={styles.hint}>이름: {studentRow.name}</p>
        <label className={styles.label}>
          호칭용 이름
          <input
            name="givenName"
            defaultValue={studentRow.givenName}
            required
            className={styles.input}
          />
        </label>
        <p className={styles.hint}>
          {withJosa(studentRow.givenName, "는")} /{" "}
          {withJosa(studentRow.givenName, "가")}
        </p>
        <label className={styles.label}>
          학년
          <input
            name="grade"
            defaultValue={studentRow.grade}
            required
            className={styles.input}
          />
        </label>
        <label className={styles.label}>
          학교
          <input
            name="school"
            defaultValue={studentRow.school ?? ""}
            className={styles.input}
          />
        </label>
        <label className={styles.label}>
          상태
          <select
            name="status"
            defaultValue={studentRow.status}
            className={styles.input}
          >
            <option value="enrolled">{STATUS_LABELS.enrolled}</option>
            <option value="paused">{STATUS_LABELS.paused}</option>
            <option value="left">{STATUS_LABELS.left}</option>
          </select>
        </label>
        <div className={styles.actions}>
          <button type="submit" className={styles.button}>
            저장
          </button>
          <Link href="/admin/students" className={styles.cancelLink}>
            목록으로
          </Link>
        </div>
      </form>

      <h2 className={styles.subtitle}>보호자</h2>
      {guardianRows.map((guardian) => (
        <form
          key={guardian.id}
          action={upsertGuardianAction}
          className={styles.editForm}
        >
          <input type="hidden" name="studentId" value={studentRow.id} />
          <input type="hidden" name="id" value={guardian.id} />
          <label className={styles.label}>
            이름
            <input
              name="name"
              defaultValue={guardian.name ?? ""}
              className={styles.input}
            />
          </label>
          <label className={styles.label}>
            관계
            <select
              name="relation"
              defaultValue={guardian.relation ?? ""}
              className={styles.input}
            >
              <option value="">선택 안 함</option>
              <option value="모">모</option>
              <option value="부">부</option>
              <option value="기타">기타</option>
            </select>
          </label>
          <label className={styles.label}>
            휴대폰
            <input
              name="phone"
              defaultValue={formatPhone(guardian.phone)}
              required
              className={styles.input}
            />
          </label>
          <label className={styles.label}>
            <input
              type="checkbox"
              name="isPrimary"
              defaultChecked={guardian.isPrimary}
            />{" "}
            대표 연락처
          </label>
          <button type="submit" className={styles.button}>
            보호자 저장
          </button>
        </form>
      ))}
      <form action={upsertGuardianAction} className={styles.editForm}>
        <input type="hidden" name="studentId" value={studentRow.id} />
        <label className={styles.label}>
          이름
          <input name="name" className={styles.input} />
        </label>
        <label className={styles.label}>
          관계
          <select name="relation" defaultValue="" className={styles.input}>
            <option value="">선택 안 함</option>
            <option value="모">모</option>
            <option value="부">부</option>
            <option value="기타">기타</option>
          </select>
        </label>
        <label className={styles.label}>
          휴대폰
          <input name="phone" required className={styles.input} />
        </label>
        <label className={styles.label}>
          <input type="checkbox" name="isPrimary" /> 대표 연락처
        </label>
        <button type="submit" className={styles.button}>
          보호자 추가
        </button>
      </form>

      <h2 className={styles.subtitle}>수강 반</h2>
      <p className={styles.hint}>
        현재 반:{" "}
        {currentClassId ? (className.get(currentClassId) ?? "-") : "없음"}
      </p>
      {currentClassId && (
        <form action={moveEnrollmentAction} className={styles.editForm}>
          <input type="hidden" name="studentId" value={studentRow.id} />
          <input type="hidden" name="fromClassId" value={currentClassId} />
          <label className={styles.label}>
            옮길 반
            <select name="toClassId" required className={styles.input}>
              <option value="">반 선택</option>
              {classRows
                .filter((c) => c.id !== currentClassId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </label>
          <label className={styles.label}>
            옮기는 날짜
            <input name="date" type="date" required className={styles.input} />
          </label>
          <button type="submit" className={styles.button}>
            반 이동
          </button>
        </form>
      )}
    </section>
  );
}
