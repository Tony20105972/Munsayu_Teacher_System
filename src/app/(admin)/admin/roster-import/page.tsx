import Link from "next/link";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { listBranches } from "@/server/org/queries";
import {
  getImportPreview,
  type ImportPreview,
} from "@/server/roster/import/preview";
import type { CourseClassification } from "@/server/roster/import/courses";
import type { RosterClassification } from "@/server/roster/import/roster";
import { formatPhone } from "@/lib/phone";
import {
  applyImportAction,
  cancelImportAction,
  setClassChoiceAction,
  setSlotAction,
  startImportAction,
} from "./actions";
import styles from "@/components/admin/admin-table.module.css";

const WEEKDAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"];
const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"];
const KIND_LABELS: Record<string, string> = {
  add: "추가",
  update: "변경",
  same: "그대로",
  error: "오류",
};

function formatTimeRange(start: string | null, end: string | null): string {
  if (!start && !end) return "-";
  return `${start ?? "-"} ~ ${end ?? "-"}`;
}

function FilterTabs({
  importId,
  active,
  counts,
  kinds,
}: {
  importId: string;
  active: string;
  counts: Record<string, number>;
  kinds: string[];
}) {
  const total = kinds.reduce((sum, k) => sum + (counts[k] ?? 0), 0);
  const base = `/admin/roster-import?importId=${importId}`;
  return (
    <div className={styles.actions}>
      <Link
        href={base}
        className={active === "all" ? styles.editLink : styles.cancelLink}
      >
        전체 {total}
      </Link>
      {kinds.map((k) => (
        <Link
          key={k}
          href={`${base}&filter=${k}`}
          className={active === k ? styles.editLink : styles.cancelLink}
        >
          {KIND_LABELS[k]} {counts[k] ?? 0}
        </Link>
      ))}
    </div>
  );
}

function CoursesPreview({
  importId,
  classification,
  warnings,
  filter,
}: {
  importId: string;
  classification: CourseClassification[];
  warnings: string[];
  filter: string;
}) {
  const counts = {
    add: classification.filter((c) => c.kind === "add").length,
    update: classification.filter((c) => c.kind === "update").length,
    same: classification.filter((c) => c.kind === "same").length,
  };
  const rows =
    filter === "all"
      ? classification
      : classification.filter((c) => c.kind === filter);

  return (
    <>
      {warnings.length > 0 && (
        <p className={styles.errorNotice} role="alert">
          같은 반 이름인데 출석반 표기가 다릅니다: {warnings.join(" / ")}
        </p>
      )}
      <FilterTabs
        importId={importId}
        active={filter}
        counts={counts}
        kinds={["add", "update", "same"]}
      />
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>출석반</th>
              <th>이름</th>
              <th>요일</th>
              <th>시간</th>
              <th>학년</th>
              <th>트랙</th>
              <th>상태</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((entry) => (
              <tr key={entry.item.classdayLabel}>
                <td>{entry.item.classdayLabel}</td>
                <td>{entry.item.name}</td>
                <td>{WEEKDAY_LABELS[entry.item.weekday]}</td>
                <td>
                  {formatTimeRange(entry.item.startTime, entry.item.endTime)}
                </td>
                <td>{entry.item.grade}</td>
                <td>{entry.item.track ?? "-"}</td>
                <td>{KIND_LABELS[entry.kind]}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7}>해당하는 행이 없습니다.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className={styles.actions}>
        <form action={applyImportAction}>
          <input type="hidden" name="importId" value={importId} />
          <input type="hidden" name="kind" value="courses" />
          <button type="submit" className={styles.button}>
            반영
          </button>
        </form>
        <form action={cancelImportAction}>
          <input type="hidden" name="importId" value={importId} />
          <button type="submit" className={styles.cancelLink}>
            취소
          </button>
        </form>
      </div>
    </>
  );
}

function RosterPreview({
  importId,
  classification,
  filter,
}: {
  importId: string;
  classification: RosterClassification[];
  filter: string;
}) {
  const counts = {
    add: classification.filter((c) => c.kind === "add").length,
    update: classification.filter((c) => c.kind === "update").length,
    same: classification.filter((c) => c.kind === "same").length,
    error: classification.filter((c) => c.kind === "error").length,
  };
  const rows =
    filter === "all"
      ? classification
      : classification.filter((c) => c.kind === filter);

  return (
    <>
      <FilterTabs
        importId={importId}
        active={filter}
        counts={counts}
        kinds={["add", "update", "same", "error"]}
      />
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>이름</th>
              <th>학교</th>
              <th>반</th>
              <th>보호자 연락처</th>
              <th>상태</th>
              <th>사유</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((entry, index) => (
              <tr key={index}>
                <td>{entry.row.name || "-"}</td>
                <td>{entry.row.school ?? "-"}</td>
                <td>{entry.row.classKey.trim()}</td>
                <td>
                  {entry.row.guardianPhone
                    ? formatPhone(entry.row.guardianPhone)
                    : "-"}
                </td>
                <td>{KIND_LABELS[entry.kind]}</td>
                <td>{entry.kind === "error" ? entry.reason : "-"}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6}>해당하는 행이 없습니다.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className={styles.hint}>오류 행이 있어도 나머지는 반영됩니다.</p>
      <div className={styles.actions}>
        <form action={applyImportAction}>
          <input type="hidden" name="importId" value={importId} />
          <input type="hidden" name="kind" value="roster" />
          <button type="submit" className={styles.button}>
            반영
          </button>
        </form>
        <form action={cancelImportAction}>
          <input type="hidden" name="importId" value={importId} />
          <button type="submit" className={styles.cancelLink}>
            취소
          </button>
        </form>
      </div>
    </>
  );
}

export default async function RosterImportPage({
  searchParams,
}: {
  searchParams: Promise<{
    importId?: string;
    filter?: string;
    error?: string;
    applied?: string;
  }>;
}) {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const { importId, filter: filterParam, error, applied } = await searchParams;
  const filter = filterParam ?? "all";
  const branchRows =
    current.role === "hq_admin" ? await listBranches(scope) : [];

  const preview: ImportPreview | null = importId
    ? await getImportPreview(scope, importId)
    : null;

  return (
    <section>
      <h1 className={styles.title}>명단 올리기</h1>
      <p className={styles.hint}>
        과정 현황, 학생명부 파일을 올리면 머리글을 보고 종류를 알아서
        구분합니다.
      </p>

      {error && (
        <p className={styles.errorNotice} role="alert">
          {error}
        </p>
      )}
      {applied && !preview && <p className={styles.hint}>반영했습니다.</p>}

      {!preview && (
        <form action={startImportAction} className={styles.editForm}>
          {current.role === "hq_admin" && (
            <label className={styles.label}>
              지점
              <select name="branchId" required className={styles.input}>
                <option value="">지점 선택</option>
                {branchRows.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className={styles.label}>
            과정 현황 또는 학생명부 파일 (xlsx)
            <input
              type="file"
              name="file"
              accept=".xlsx"
              required
              className={styles.input}
            />
          </label>
          <button type="submit" className={styles.button}>
            올리기
          </button>
        </form>
      )}

      {preview &&
        preview.kind === "roster" &&
        preview.stage === "needsSlot" && (
          <>
            <p className={styles.hint}>
              {preview.prefill
                ? "파일 이름에서 읽은 시간대입니다. 확인해 주세요."
                : "파일 이름에서 시간대를 읽지 못했습니다. 반 시간대를 입력하세요."}
            </p>
            <form action={setSlotAction} className={styles.editForm}>
              <input type="hidden" name="importId" value={preview.importId} />
              <label className={styles.label}>
                요일
                <select
                  name="day"
                  defaultValue={preview.prefill?.day ?? "토"}
                  className={styles.input}
                >
                  {WEEKDAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.label}>
                시작
                <input
                  type="time"
                  name="start"
                  defaultValue={preview.prefill?.start}
                  required
                  className={styles.input}
                />
              </label>
              <label className={styles.label}>
                종료
                <input
                  type="time"
                  name="end"
                  defaultValue={preview.prefill?.end}
                  required
                  className={styles.input}
                />
              </label>
              <button type="submit" className={styles.button}>
                확인
              </button>
            </form>
            <form action={cancelImportAction}>
              <input type="hidden" name="importId" value={preview.importId} />
              <button type="submit" className={styles.cancelLink}>
                취소
              </button>
            </form>
          </>
        )}

      {preview &&
        preview.kind === "roster" &&
        preview.stage === "needsClassChoice" && (
          <>
            <p className={styles.hint}>
              이 파일에는 기본 출석반 열이 없습니다. 이 시간대(
              {preview.slot.day} {preview.slot.start}~{preview.slot.end})의 반을
              고르거나 새로 만드세요. 파일의 학생 모두 같은 반이 됩니다.
            </p>
            {preview.candidates.length > 0 && (
              <form action={setClassChoiceAction} className={styles.editForm}>
                <input type="hidden" name="importId" value={preview.importId} />
                <input type="hidden" name="mode" value="existing" />
                <label className={styles.label}>
                  기존 반
                  <select name="classId" required className={styles.input}>
                    {preview.candidates.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="submit" className={styles.button}>
                  이 반으로 반영
                </button>
              </form>
            )}
            <form action={setClassChoiceAction} className={styles.editForm}>
              <input type="hidden" name="importId" value={preview.importId} />
              <input type="hidden" name="mode" value="new" />
              <label className={styles.label}>
                새 반 이름
                <input
                  type="text"
                  name="name"
                  required
                  className={styles.input}
                />
              </label>
              <label className={styles.label}>
                트랙
                <select name="track" required className={styles.input}>
                  <option value="논리반">논리반</option>
                  <option value="독해반">독해반</option>
                </select>
              </label>
              <button type="submit" className={styles.button}>
                새 반 만들어 반영
              </button>
            </form>
            <form action={cancelImportAction}>
              <input type="hidden" name="importId" value={preview.importId} />
              <button type="submit" className={styles.cancelLink}>
                취소
              </button>
            </form>
          </>
        )}

      {preview && preview.kind === "courses" && (
        <CoursesPreview
          importId={preview.importId}
          classification={preview.classification}
          warnings={preview.warnings}
          filter={filter}
        />
      )}

      {preview && preview.kind === "roster" && preview.stage === "ready" && (
        <RosterPreview
          importId={preview.importId}
          classification={preview.classification}
          filter={filter}
        />
      )}
    </section>
  );
}
