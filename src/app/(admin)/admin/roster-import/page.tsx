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
  setSlotAction,
  startImportAction,
} from "./actions";
import styles from "@/components/admin/admin-table.module.css";

type Tab = "courses" | "roster";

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
  tab,
  importId,
  active,
  counts,
  kinds,
}: {
  tab: Tab;
  importId: string;
  active: string;
  counts: Record<string, number>;
  kinds: string[];
}) {
  const total = kinds.reduce((sum, k) => sum + (counts[k] ?? 0), 0);
  const base = `/admin/roster-import?tab=${tab}&importId=${importId}`;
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
  tab,
  importId,
  classification,
  warnings,
  filter,
}: {
  tab: Tab;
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
        tab={tab}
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
          <input type="hidden" name="tab" value={tab} />
          <button type="submit" className={styles.button}>
            반영
          </button>
        </form>
        <form action={cancelImportAction}>
          <input type="hidden" name="importId" value={importId} />
          <input type="hidden" name="tab" value={tab} />
          <button type="submit" className={styles.cancelLink}>
            취소
          </button>
        </form>
      </div>
    </>
  );
}

function RosterPreview({
  tab,
  importId,
  classification,
  filter,
}: {
  tab: Tab;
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
        tab={tab}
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
                <td>{entry.row.classKey}</td>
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
          <input type="hidden" name="tab" value={tab} />
          <button type="submit" className={styles.button}>
            반영
          </button>
        </form>
        <form action={cancelImportAction}>
          <input type="hidden" name="importId" value={importId} />
          <input type="hidden" name="tab" value={tab} />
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
    tab?: string;
    importId?: string;
    filter?: string;
    error?: string;
    applied?: string;
  }>;
}) {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const {
    tab: tabParam,
    importId,
    filter: filterParam,
    error,
    applied,
  } = await searchParams;
  const tab: Tab = tabParam === "roster" ? "roster" : "courses";
  const filter = filterParam ?? "all";
  const branchRows =
    current.role === "hq_admin" ? await listBranches(scope) : [];

  const preview: ImportPreview | null = importId
    ? await getImportPreview(scope, importId)
    : null;

  return (
    <section>
      <h1 className={styles.title}>명단 올리기</h1>

      {error && (
        <p className={styles.errorNotice} role="alert">
          {error}
        </p>
      )}
      {applied && !preview && <p className={styles.hint}>반영했습니다.</p>}

      {!preview && (
        <>
          <div className={styles.actions}>
            <Link
              href="/admin/roster-import?tab=courses"
              className={
                tab === "courses" ? styles.editLink : styles.cancelLink
              }
            >
              반 가져오기
            </Link>
            <Link
              href="/admin/roster-import?tab=roster"
              className={tab === "roster" ? styles.editLink : styles.cancelLink}
            >
              학생 가져오기
            </Link>
          </div>

          <form action={startImportAction} className={styles.editForm}>
            <input type="hidden" name="tab" value={tab} />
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
              {tab === "courses" ? "과정 현황 파일" : "학생명부 파일"} (xlsx)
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
        </>
      )}

      {preview && preview.kind === "roster" && preview.needsSlot && (
        <>
          <p className={styles.hint}>
            파일 이름에서 시간대를 읽지 못했습니다. 반 시간대를 확인하세요.
          </p>
          <form action={setSlotAction} className={styles.editForm}>
            <input type="hidden" name="importId" value={preview.importId} />
            <label className={styles.label}>
              요일
              <select name="day" defaultValue="토" className={styles.input}>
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
                required
                className={styles.input}
              />
            </label>
            <label className={styles.label}>
              종료
              <input type="time" name="end" required className={styles.input} />
            </label>
            <button type="submit" className={styles.button}>
              확인
            </button>
          </form>
          <form action={cancelImportAction}>
            <input type="hidden" name="importId" value={preview.importId} />
            <input type="hidden" name="tab" value="roster" />
            <button type="submit" className={styles.cancelLink}>
              취소
            </button>
          </form>
        </>
      )}

      {preview && preview.kind === "courses" && (
        <CoursesPreview
          tab={tab}
          importId={preview.importId}
          classification={preview.classification}
          warnings={preview.warnings}
          filter={filter}
        />
      )}

      {preview && preview.kind === "roster" && !preview.needsSlot && (
        <RosterPreview
          tab={tab}
          importId={preview.importId}
          classification={preview.classification}
          filter={filter}
        />
      )}
    </section>
  );
}
