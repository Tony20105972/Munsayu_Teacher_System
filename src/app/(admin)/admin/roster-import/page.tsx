import Link from "next/link";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { listBranches } from "@/server/org/queries";
import {
  getImportPreview,
  type ImportPreview,
} from "@/server/roster/import/preview";
import type { RowClassification } from "@/server/roster/import/roster";
import { formatPhone } from "@/lib/phone";
import {
  applyImportAction,
  cancelImportAction,
  setClassAction,
  setColumnsAction,
  startImportAction,
} from "./actions";
import styles from "@/components/admin/admin-table.module.css";

const KIND_LABELS: Record<string, string> = {
  add: "추가",
  same: "그대로",
  confirm: "확인 필요",
};

function FilterTabs({
  importId,
  active,
  counts,
}: {
  importId: string;
  active: string;
  counts: Record<string, number>;
}) {
  const kinds = ["add", "same", "confirm"];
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

function RosterReadyTable({
  importId,
  rows,
  filter,
  defaultStartDate,
}: {
  importId: string;
  rows: RowClassification[];
  filter: string;
  defaultStartDate: string;
}) {
  const counts = {
    add: rows.filter((r) => r.kind === "add").length,
    same: rows.filter((r) => r.kind === "same").length,
    confirm: rows.filter((r) => r.kind === "confirm").length,
  };
  // index는 원래 rows 배열 기준으로 유지한다 — applyRoster가 분류를 다시 계산할
  // 때도 같은 순서라 반영 시 수강 시작일을 같은 행에 맞춰 넘길 수 있다
  const visibleRows = rows
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => filter === "all" || entry.kind === filter);

  return (
    <>
      <FilterTabs importId={importId} active={filter} counts={counts} />
      <form action={applyImportAction}>
        <input type="hidden" name="importId" value={importId} />
        <input type="hidden" name="rowCount" value={rows.length} />
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>이름</th>
                <th>보호자 전화번호</th>
                <th>상태</th>
                <th>수강 시작일</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map(({ entry, index }) => (
                <tr key={index}>
                  <td>{entry.row.name || "-"}</td>
                  <td>
                    {entry.row.guardianPhone
                      ? formatPhone(entry.row.guardianPhone)
                      : "-"}
                  </td>
                  <td>{KIND_LABELS[entry.kind]}</td>
                  <td>
                    {entry.kind === "add" || entry.kind === "confirm" ? (
                      <input
                        type="date"
                        name={`startDate-${index}`}
                        defaultValue={defaultStartDate}
                        className={styles.input}
                      />
                    ) : (
                      "-"
                    )}
                  </td>
                </tr>
              ))}
              {visibleRows.length === 0 && (
                <tr>
                  <td colSpan={4}>해당하는 행이 없습니다.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p className={styles.hint}>
          확인 필요 행도 반영을 누르면 이름만으로 추가됩니다. 수강 시작일은 그
          반의 가장 최근 수업일로 미리 채워 두었으니 필요하면 바꾸세요.
        </p>
        <div className={styles.actions}>
          <button type="submit" className={styles.button}>
            반영
          </button>
        </div>
      </form>
      <form action={cancelImportAction}>
        <input type="hidden" name="importId" value={importId} />
        <button type="submit" className={styles.cancelLink}>
          취소
        </button>
      </form>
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
        xlsx, xls, csv 어떤 파일이든 이름과 보호자 전화번호만 찾아 뽑습니다.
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
            명단 파일 (xlsx, xls, csv)
            <input
              type="file"
              name="file"
              accept=".xlsx,.xls,.csv"
              required
              className={styles.input}
            />
          </label>
          <button type="submit" className={styles.button}>
            올리기
          </button>
        </form>
      )}

      {preview && preview.stage === "columns" && (
        <>
          <p className={styles.hint}>
            이름/전화번호 열을 자동으로 정하지 못했습니다. 아래에서 골라 주세요.
          </p>
          <form action={setColumnsAction} className={styles.editForm}>
            <input type="hidden" name="importId" value={preview.importId} />
            <input
              type="hidden"
              name="sheetCount"
              value={preview.sheets.length}
            />
            {preview.sheets.map((sheet, i) => (
              <fieldset key={sheet.sheetIndex} className={styles.label}>
                <legend>{sheet.sheetName} 시트</legend>
                <input
                  type="hidden"
                  name={`sheetIndex-${i}`}
                  value={sheet.sheetIndex}
                />
                <label className={styles.label}>
                  이름 열
                  <select
                    name={`nameColumn-${i}`}
                    required
                    className={styles.input}
                    defaultValue={sheet.nameOptions[0]?.index}
                  >
                    {sheet.nameOptions.map((opt) => (
                      <option key={opt.index} value={opt.index}>
                        {opt.header} ({opt.examples.join(", ")})
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.label}>
                  전화번호 열
                  <select
                    name={`phoneColumn-${i}`}
                    className={styles.input}
                    defaultValue={sheet.phoneOptions[0]?.index ?? ""}
                  >
                    <option value="">없음</option>
                    {sheet.phoneOptions.map((opt) => (
                      <option key={opt.index} value={opt.index}>
                        {opt.header} ({opt.examples.join(", ")})
                      </option>
                    ))}
                  </select>
                </label>
              </fieldset>
            ))}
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

      {preview && preview.stage === "class" && (
        <>
          <p className={styles.hint}>
            어느 반에 넣을지 고르거나 새 반 이름을 입력하세요.
          </p>
          {preview.candidates.length > 0 && (
            <form action={setClassAction} className={styles.editForm}>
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
                이 반으로 진행
              </button>
            </form>
          )}
          <form action={setClassAction} className={styles.editForm}>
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
            <button type="submit" className={styles.button}>
              새 반 만들어 진행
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

      {preview && preview.stage === "ready" && (
        <RosterReadyTable
          importId={preview.importId}
          rows={preview.rows}
          filter={filter}
          defaultStartDate={preview.defaultStartDate}
        />
      )}
    </section>
  );
}
