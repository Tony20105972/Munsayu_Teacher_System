import { normalizePhone } from "@/lib/phone";
import { config } from "@/server/config";
import type { ParsedSheet } from "./parse";
import type { Slot } from "./slot";

export type RosterRow = {
  name: string;
  school: string | null;
  statusRaw: string;
  status: string | null;
  guardianPhoneRaw: string;
  guardianPhone: string | null;
  classKey: string;
};

// classKeyFor: 기본 출석반 이름(없으면 빈 문자열) + 시간대로 반 열쇠를 만든다.
// 기본 출석반 열이 없는 파일은 모든 행이 같은(빈 이름) 열쇠를 갖게 되고,
// preview/apply가 그 열쇠 하나에 사람이 고르거나 새로 만든 반을 연결한다.
export function classKeyFor(baseClass: string, slot: Slot): string {
  return `${baseClass} ${slot.day} ${slot.start}`;
}

export function readRoster(parsed: ParsedSheet, slot: Slot): RosterRow[] {
  const columns = config.classdayImport.roster.columns;
  const statusMap = config.classdayImport.roster.statusMap;

  return parsed.rows.map((row) => {
    const name = (row[columns.name] ?? "").trim();
    const school = (row[columns.school] ?? "").trim() || null;
    const statusRaw = (row[columns.status] ?? "").trim();
    const status = statusMap[statusRaw] ?? null;
    const guardianPhoneRaw = (row[columns.guardianPhone] ?? "").trim();
    const guardianPhone = normalizePhone(guardianPhoneRaw);
    const baseClass = (row[columns.baseClass] ?? "").trim();
    const classKey = classKeyFor(baseClass, slot);

    return {
      name,
      school,
      statusRaw,
      status,
      guardianPhoneRaw,
      guardianPhone,
      classKey,
    };
  });
}

export type StudentExisting = {
  id: string;
  name: string;
  guardianPhone: string | null;
  school: string | null;
  status: string;
  classId: string | null;
};

export type RosterClassification =
  | { kind: "error"; row: RosterRow; reason: string }
  | { kind: "add"; row: RosterRow; classId: string }
  | {
      kind: "update";
      row: RosterRow;
      classId: string;
      existing: StudentExisting;
    }
  | {
      kind: "same";
      row: RosterRow;
      classId: string;
      existing: StudentExisting;
    };

export function classifyRoster(
  existing: StudentExisting[],
  rows: RosterRow[],
  classesByLabel: Record<string, string>,
): RosterClassification[] {
  return rows.map((row) => {
    if (!row.name) return { kind: "error", row, reason: "이름 없음" };
    if (row.status === null)
      return { kind: "error", row, reason: "모르는 상태" };
    if (row.guardianPhone === null) {
      return { kind: "error", row, reason: "휴대폰 형식" };
    }
    const classId = classesByLabel[row.classKey];
    if (!classId) return { kind: "error", row, reason: "없는 반" };

    const match = existing.find(
      (student) =>
        student.name === row.name &&
        student.guardianPhone === row.guardianPhone,
    );
    if (!match) return { kind: "add", row, classId };

    const changed =
      match.status !== row.status ||
      match.school !== row.school ||
      match.classId !== classId;
    return changed
      ? { kind: "update", row, classId, existing: match }
      : { kind: "same", row, classId, existing: match };
  });
}
