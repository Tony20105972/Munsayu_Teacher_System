"use client";

import { useRouter, usePathname } from "next/navigation";
import { useSaveStatus } from "./SaveStatusProvider";
import styles from "./teacher-shell.module.css";

export type ClassOption = { id: string; name: string };
export type WeekOption = { date: string; label: string; weekId?: string };

export function ClassWeekBar({
  classes,
  currentClassId,
  weeks,
  todayDate,
}: {
  classes: ClassOption[];
  currentClassId: string | null;
  weeks: WeekOption[];
  todayDate: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { state, retry } = useSaveStatus();

  if (classes.length === 0) {
    return <span className={styles.ctx}>담당 반 없음</span>;
  }

  const sectionMatch = /^\/t\/(record|review|send)\/([^/]+)/.exec(pathname);
  const section = sectionMatch?.[1] ?? "record";
  const urlWeekId = sectionMatch?.[2];
  const byUrl = urlWeekId
    ? weeks.find((w) => w.weekId === urlWeekId)
    : undefined;
  const byToday = todayDate
    ? weeks.find((w) => w.date === todayDate)
    : undefined;
  const selectedWeek = byUrl ?? byToday ?? weeks[0];

  function handleClassChange(classId: string) {
    document.cookie = `cosmo_class=${classId}; path=/; max-age=31536000`;
    router.refresh();
  }

  function handleWeekChange(date: string) {
    const week = weeks.find((w) => w.date === date);
    if (!week) {
      return;
    }
    router.push(
      week.weekId
        ? `/t/${section}/${week.weekId}`
        : `/t/record?date=${week.date}`,
    );
  }

  return (
    <>
      {classes.length > 1 ? (
        <select
          aria-label="반 선택"
          className={styles.select}
          value={currentClassId ?? ""}
          onChange={(e) => handleClassChange(e.target.value)}
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      ) : (
        <span className={styles.ctx}>{classes[0]!.name}</span>
      )}

      <select
        aria-label="주차 선택"
        className={styles.select}
        value={selectedWeek?.date ?? ""}
        onChange={(e) => handleWeekChange(e.target.value)}
      >
        {weeks.map((w) => (
          <option key={w.date} value={w.date}>
            {w.label}
          </option>
        ))}
      </select>

      <span className={styles.sp} />

      {state === "saving" && <span className={styles.save}>저장 중...</span>}
      {state === "saved" && (
        <span className={styles.save}>모든 내용 저장됨</span>
      )}
      {state === "error" && (
        <span className={styles.save}>
          저장 실패
          <button type="button" onClick={retry} className={styles.retryButton}>
            다시 시도
          </button>
        </span>
      )}
    </>
  );
}
