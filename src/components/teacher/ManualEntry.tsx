import styles from "./manual-entry.module.css";

// 엑셀 없이 손으로 넣는 폼: 반 만들기, 학생 한 명 넣기. 서버 동작은 페이지에서 받는다
type Action = (formData: FormData) => Promise<void>;

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

export function NewClassForm({
  action,
  branches,
  defaultBranchId,
}: {
  action: Action;
  // 비어 있으면 지점 칸을 보이지 않고 자기 지점에 만든다
  branches: { id: string; name: string }[];
  defaultBranchId: string | null;
}) {
  return (
    <form action={action} className={styles.form}>
      {branches.length > 0 && (
        <label className={styles.field}>
          <span>지점</span>
          <select
            name="branchId"
            defaultValue={defaultBranchId ?? ""}
            required
            className={styles.input}
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className={styles.field}>
        <span>반 이름</span>
        <input
          name="name"
          required
          placeholder="예) 중1 수요 독해"
          className={styles.input}
        />
      </label>
      <label className={styles.field}>
        <span>학년</span>
        <input name="grade" placeholder="예) 중1" className={styles.input} />
      </label>
      <label className={styles.field}>
        <span>수업 요일</span>
        <select name="weekday" defaultValue="1" className={styles.input}>
          {WEEKDAYS.map((label, i) => (
            <option key={label} value={i}>
              {label}요일
            </option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        <span>반 종류</span>
        <select name="track" defaultValue="독해반" className={styles.input}>
          <option value="독해반">독해반</option>
          <option value="논리반">논리반</option>
        </select>
      </label>
      <button type="submit" className={styles.primary}>
        반 만들기
      </button>
    </form>
  );
}

export function ClassBranchForm({
  action,
  classId,
  branchId,
  branches,
}: {
  action: Action;
  classId: string;
  branchId: string;
  branches: { id: string; name: string }[];
}) {
  return (
    <form action={action} className={styles.form}>
      <input type="hidden" name="classId" value={classId} />
      <label className={styles.field}>
        <span>지점</span>
        {/* key: 반을 바꿔 고르면 선택값도 그 반의 지점으로 다시 채운다 */}
        <select
          key={`${classId}:${branchId}`}
          name="branchId"
          defaultValue={branchId}
          className={styles.input}
        >
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className={styles.primary}>
        지점 바꾸기
      </button>
    </form>
  );
}

export function NewStudentForm({
  action,
  classId,
  className,
  defaultGrade,
}: {
  action: Action;
  classId: string;
  className: string;
  defaultGrade: string;
}) {
  return (
    <form action={action} className={styles.form}>
      <input type="hidden" name="classId" value={classId} />
      <label className={styles.field}>
        <span>학생 이름</span>
        <input
          name="name"
          required
          minLength={2}
          placeholder="예) 김가나"
          className={styles.input}
        />
      </label>
      <label className={styles.field}>
        <span>학년</span>
        <input
          name="grade"
          placeholder={defaultGrade || "예) 중1"}
          className={styles.input}
        />
      </label>
      <label className={styles.field}>
        <span>학교 (선택)</span>
        <input name="school" className={styles.input} />
      </label>
      <label className={styles.field}>
        <span>보호자 휴대폰 (선택)</span>
        <input
          name="guardianPhone"
          type="tel"
          inputMode="tel"
          placeholder="010-0000-0000"
          className={styles.input}
        />
      </label>
      <label className={styles.field}>
        <span>관계</span>
        <select
          name="guardianRelation"
          defaultValue=""
          className={styles.input}
        >
          <option value="">선택 안 함</option>
          <option value="모">모</option>
          <option value="부">부</option>
          <option value="기타">기타</option>
        </select>
      </label>
      <button type="submit" className={styles.primary}>
        {className}에 넣기
      </button>
    </form>
  );
}
