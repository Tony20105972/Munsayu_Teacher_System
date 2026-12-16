import type { WeeklyReportView } from "@/lib/report-types";
import styles from "./weekly-report.module.css";

// "85%" -> 큰 숫자 85 + 작은 단위 % / "3/3" -> 큰 숫자 3 + 작은 단위 / 3 / "—"는 그대로
function splitValue(value: string): { main: string; unit: string | null } {
  const percent = value.match(/^(\d+)%$/);
  if (percent) return { main: percent[1]!, unit: "%" };
  const fraction = value.match(/^(\d+)\/(\d+)$/);
  if (fraction) return { main: fraction[1]!, unit: `/ ${fraction[2]}` };
  return { main: value, unit: null };
}

function KpiTile({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string | null;
}) {
  const { main, unit } = splitValue(value);
  return (
    <div className={styles.kpi}>
      <div className={styles.kpiLabel}>{label}</div>
      <div className={styles.kpiNum}>
        {main}
        {unit ? <small className={styles.kpiNumUnit}>{unit}</small> : null}
      </div>
      {note ? <div className={styles.kpiNote}>{note}</div> : null}
    </div>
  );
}

export function KpiTiles({ kpis }: { kpis: WeeklyReportView["kpis"] }) {
  return (
    <div className={styles.kpis}>
      <KpiTile
        label="어휘 성취도"
        value={kpis.vocab.value}
        note={kpis.vocab.note}
      />
      <KpiTile
        label="과제"
        value={kpis.homework.value}
        note={kpis.homework.note}
      />
    </div>
  );
}
