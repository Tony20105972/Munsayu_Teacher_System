import { config } from "@/server/config";
import type { ParsedSheet } from "./parse";

const WEEKDAY_MAP: Record<string, number> = {
  일: 0,
  월: 1,
  화: 2,
  수: 3,
  목: 4,
  금: 5,
  토: 6,
};

export type CourseItem = {
  name: string;
  weekday: number;
  startTime: string;
  endTime: string | null;
  grade: string;
  track: string | null;
  classdayLabel: string;
};

export type CourseExisting = {
  classdayLabel: string;
  name: string;
  weekday: number;
  startTime: string | null;
  endTime: string | null;
  grade: string;
  track: string;
};

export type CourseClassification =
  | { kind: "add"; item: CourseItem }
  | {
      kind: "update";
      item: CourseItem;
      existing: CourseExisting;
      changes: Partial<CourseItem>;
    }
  | { kind: "same"; item: CourseItem; existing: CourseExisting };

function padTime(time: string): string {
  const [hour, minute] = time.split(":");
  return `${hour!.padStart(2, "0")}:${minute}`;
}

export function readCourses(parsed: ParsedSheet): CourseItem[] {
  const cfg = config.classdayImport.courses;
  const columns = cfg.columns;
  const attendanceClassPattern = new RegExp(cfg.attendanceClassPattern);
  const courseNamePattern = new RegExp(cfg.courseNamePattern);
  const skipHeader =
    columns[cfg.skipWhenEmpty as keyof typeof columns] ?? cfg.skipWhenEmpty;

  const items: CourseItem[] = [];
  for (const row of parsed.rows) {
    const attendanceClassRaw = (row[skipHeader] ?? "").trim();
    if (!attendanceClassRaw) continue;

    const attendanceMatch = attendanceClassPattern.exec(attendanceClassRaw);
    if (!attendanceMatch?.groups) continue;
    const { name, weekday: weekdayChar, time } = attendanceMatch.groups;
    const weekday = WEEKDAY_MAP[weekdayChar!];
    if (weekday === undefined) continue;

    const courseNameRaw = (row[columns.courseName] ?? "").trim();
    const courseMatch = courseNamePattern.exec(courseNameRaw);
    const endTime = courseMatch?.groups
      ? padTime(courseMatch.groups.end!)
      : null;

    const grade = (row[columns.grade] ?? "").trim();
    const track =
      Object.entries(cfg.trackKeywords).find(([keyword]) =>
        attendanceClassRaw.includes(keyword),
      )?.[1] ?? null;

    items.push({
      name: name!.trim(),
      weekday,
      startTime: padTime(time!),
      endTime,
      grade,
      track,
      classdayLabel: attendanceClassRaw,
    });
  }
  return items;
}

const COMPARE_KEYS = [
  "name",
  "weekday",
  "startTime",
  "endTime",
  "grade",
  "track",
] as const;

export function classifyCourses(
  existing: CourseExisting[],
  items: CourseItem[],
): CourseClassification[] {
  const byLabel = new Map(existing.map((row) => [row.classdayLabel, row]));

  return items.map((item) => {
    const match = byLabel.get(item.classdayLabel);
    if (!match) return { kind: "add", item };

    const changes: Partial<CourseItem> = {};
    for (const key of COMPARE_KEYS) {
      if (match[key] !== item[key]) {
        (changes as Record<string, unknown>)[key] = item[key];
      }
    }
    if (Object.keys(changes).length === 0) {
      return { kind: "same", item, existing: match };
    }
    return { kind: "update", item, existing: match, changes };
  });
}
