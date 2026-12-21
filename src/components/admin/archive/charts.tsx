import styles from "./archive.module.css";

// 보관함 그래프: 라이브러리 없이 서버에서 그린다. 마우스를 올리면 브라우저 기본 말풍선(title)으로 숫자를 보인다
export const KIND_ORDER = [
  "correction",
  "worksheet",
  "board",
  "other",
] as const;
export type Kind = (typeof KIND_ORDER)[number];
export const KIND_LABEL: Record<Kind, string> = {
  correction: "첨삭본",
  worksheet: "활동지",
  board: "판서",
  other: "기타",
};
// 범주 색은 종류에 붙는다 (순위나 개수가 바뀌어도 같은 색)
export const KIND_CLASS: Record<Kind, string> = {
  correction: styles.k1!,
  worksheet: styles.k2!,
  board: styles.k3!,
  other: styles.k4!,
};

export function KindLegend({ kinds }: { kinds: readonly Kind[] }) {
  return (
    <ul className={styles.legend} aria-label="사진 종류 색">
      {kinds.map((k) => (
        <li key={k}>
          <span className={`${styles.swatch} ${KIND_CLASS[k]}`} />
          {KIND_LABEL[k]}
        </li>
      ))}
    </ul>
  );
}

// 묶음(강사나 반)마다 가로 막대 하나, 종류별로 이어 붙인다
export function KindBarChart({
  rows,
  kinds,
}: {
  rows: {
    key: string;
    label: string;
    total: number;
    byKind: Record<Kind, number>;
  }[];
  kinds: readonly Kind[];
}) {
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <div
      className={styles.barChart}
      role="img"
      aria-label="묶음별 사진 수 막대그래프"
    >
      {rows.map((r) => (
        <div key={r.key} className={styles.barRow}>
          <span className={styles.barLabel} title={r.label}>
            {r.label}
          </span>
          <span className={styles.barTrack}>
            <span
              className={styles.bar}
              style={{ width: `${(r.total / max) * 100}%` }}
            >
              {kinds
                .filter((k) => r.byKind[k] > 0)
                .map((k) => (
                  <span
                    key={k}
                    className={`${styles.seg} ${KIND_CLASS[k]}`}
                    style={{ flexGrow: r.byKind[k] }}
                    title={`${r.label} ${KIND_LABEL[k]} ${r.byKind[k]}장`}
                  />
                ))}
            </span>
            <span className={styles.barValue}>{r.total}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

function weekLabel(week: string) {
  const [, m, d] = week.split("-");
  return `${Number(m)}/${Number(d)}`;
}

// 주별 사진 수 세로 막대 (한 계열). compact면 묶음 제목 옆에 작게
export function WeeklyColumns({
  axis,
  values,
  label,
  compact = false,
}: {
  axis: string[];
  values: number[];
  label: string;
  compact?: boolean;
}) {
  const max = Math.max(1, ...values);
  return (
    <div
      className={compact ? styles.colsCompact : styles.cols}
      role="img"
      aria-label={`${label} 주별 사진 수: ${axis.map((w, i) => `${weekLabel(w)}주 ${values[i]}장`).join(", ")}`}
    >
      {axis.map((w, i) => (
        <span
          key={w}
          className={styles.colSlot}
          title={`${weekLabel(w)} 주 ${values[i]}장`}
        >
          <span
            className={styles.col}
            style={{
              height: `${values[i] ? Math.max(6, (values[i]! / max) * 100) : 0}%`,
            }}
          />
          {compact ? null : (
            <span className={styles.colLabel}>{weekLabel(w)}</span>
          )}
        </span>
      ))}
    </div>
  );
}
