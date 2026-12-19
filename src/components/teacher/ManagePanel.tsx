import {
  BulkBar,
  BulkSubmit,
  SelectAll,
} from "@/components/common/BulkControls";
import styles from "./manage-panel.module.css";

type Action = (formData: FormData) => Promise<void>;
type Item = { id: string; label: string };

export type ManageActions = {
  hideStudents: Action;
  restoreStudents: Action;
  deleteStudents: Action;
  hideClasses: Action;
  restoreClasses: Action;
  deleteClasses: Action;
};

const DELETE_STUDENTS =
  "고른 학생 {n}명을 완전히 지웁니다. 보호자 연락처, 수업 기록, 점수, 사진, 피드백, 보낸 리포트 링크도 함께 지워지고 되돌릴 수 없습니다. 지울까요?";
const DELETE_CLASSES =
  "고른 반 {n}개를 완전히 지웁니다. 그 반의 수업 기록, 점수, 과제, 사진, 피드백도 함께 지워지고 되돌릴 수 없습니다. 학생은 남습니다. 지울까요?";

function Group({
  title,
  items,
  back,
  empty,
  children,
}: {
  title: string;
  items: Item[];
  back: string;
  empty: string;
  children: React.ReactNode;
}) {
  return (
    <form className={styles.group}>
      <input type="hidden" name="back" value={back} />
      <h3 className={styles.groupTitle}>
        <label>
          <SelectAll /> {title}
        </label>
      </h3>
      {items.length === 0 ? (
        <p className={styles.empty}>{empty}</p>
      ) : (
        <ul className={styles.list}>
          {items.map((item) => (
            <li key={item.id}>
              <label>
                <input type="checkbox" name="ids" value={item.id} />{" "}
                {item.label}
              </label>
            </li>
          ))}
        </ul>
      )}
      {items.length > 0 && <BulkBar>{children}</BulkBar>}
    </form>
  );
}

// 학생과 반 숨기기(복구 가능), 완전 삭제. 강사 반과 학생 화면 아래에 접어 둔다
export function ManagePanel({
  back,
  className,
  students,
  hiddenStudents,
  classes,
  hiddenClasses,
  actions,
  open,
}: {
  back: string;
  className: string | null;
  students: Item[];
  hiddenStudents: Item[];
  classes: Item[];
  hiddenClasses: Item[];
  actions: ManageActions;
  open: boolean;
}) {
  return (
    <details className={styles.panel} open={open}>
      <summary className={styles.summary}>
        학생과 반 정리 (숨기기, 삭제)
      </summary>
      <p className={styles.help}>
        숨기면 목록과 수업 기록에서 빠지고 언제든 다시 보이게 할 수 있습니다.
        영구 삭제는 되돌릴 수 없습니다. 다른 강사의 반에도 다니는 학생은
        지점장에게 요청하세요.
      </p>
      {className && (
        <Group
          title={`${className} 학생`}
          items={students}
          back={back}
          empty="이 반에 학생이 없습니다"
        >
          <BulkSubmit action={actions.hideStudents}>선택 숨기기</BulkSubmit>
          <BulkSubmit
            action={actions.deleteStudents}
            danger
            confirmText={DELETE_STUDENTS}
          >
            선택 영구 삭제
          </BulkSubmit>
        </Group>
      )}
      {hiddenStudents.length > 0 && (
        <Group title="숨긴 학생" items={hiddenStudents} back={back} empty="">
          <BulkSubmit action={actions.restoreStudents}>
            선택 다시 보이기
          </BulkSubmit>
          <BulkSubmit
            action={actions.deleteStudents}
            danger
            confirmText={DELETE_STUDENTS}
          >
            선택 영구 삭제
          </BulkSubmit>
        </Group>
      )}
      <Group
        title="담당 반"
        items={classes}
        back={back}
        empty="운영 중인 담당 반이 없습니다"
      >
        <BulkSubmit action={actions.hideClasses}>선택 숨기기</BulkSubmit>
        <BulkSubmit
          action={actions.deleteClasses}
          danger
          confirmText={DELETE_CLASSES}
        >
          선택 영구 삭제
        </BulkSubmit>
      </Group>
      {hiddenClasses.length > 0 && (
        <Group title="숨긴 반" items={hiddenClasses} back={back} empty="">
          <BulkSubmit action={actions.restoreClasses}>
            선택 다시 보이기
          </BulkSubmit>
          <BulkSubmit
            action={actions.deleteClasses}
            danger
            confirmText={DELETE_CLASSES}
          >
            선택 영구 삭제
          </BulkSubmit>
        </Group>
      )}
    </details>
  );
}
