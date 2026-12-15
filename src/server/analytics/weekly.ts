export function vocabPercent(score: number, max: number): number {
  const percent = Math.round((score / max) * 100);
  return Math.min(100, Math.max(0, percent));
}

export function homeworkSummary(
  due: { id: string }[],
  statuses: { assignmentId: string; done: boolean }[],
): { done: number; total: number } {
  const doneIds = new Set(
    statuses
      .filter((status) => status.done)
      .map((status) => status.assignmentId),
  );
  const done = due.filter((item) => doneIds.has(item.id)).length;
  return { done, total: due.length };
}

export type WeekCompare = {
  kind: "up" | "same" | "down" | "none";
  diff: number;
};

export function compareWeeks(
  cur: number | null,
  prev: number | null,
): WeekCompare {
  if (cur === null || prev === null) return { kind: "none", diff: 0 };
  const diff = cur - prev;
  if (diff > 0) return { kind: "up", diff };
  if (diff < 0) return { kind: "down", diff };
  return { kind: "same", diff: 0 };
}
