import { describe, expect, it } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import {
  auditLogs,
  branches,
  classes,
  enrollments,
  students,
} from "@/server/db/schema";
import { applyStartDateFixes, findStartDateFixes } from "./fix-start-date";

describe("직접 넣은 학생의 수강 시작일 바로잡기", () => {
  it("넣은 날로 저장된 직접 입력 행만 바꾸고, 두 번 돌려도 같다", async () => {
    const { db } = await createTestDb();
    const [branch] = await db
      .insert(branches)
      .values({ name: "대치본원" })
      .returning();
    const [cls] = await db
      .insert(classes)
      .values({
        branchId: branch!.id,
        name: "수요반",
        grade: "중1",
        weekday: 3,
        track: "독해반",
      })
      .returning();
    // 2026-12-27은 일요일, 가장 최근 수요일은 12-23
    const make = async (name: string, startDate: string, manual: boolean) => {
      const [student] = await db
        .insert(students)
        .values({
          branchId: branch!.id,
          name,
          givenName: name,
          grade: "중1",
        })
        .returning();
      await db
        .insert(enrollments)
        .values({ studentId: student!.id, classId: cls!.id, startDate });
      if (manual) {
        await db.insert(auditLogs).values({
          action: "student.create",
          targetType: "student",
          targetId: student!.id,
          createdAt: new Date("2026-12-27T12:00:00+09:00"),
        });
      }
      return student!.id;
    };
    const target = await make("가상직접", "2026-12-27", true);
    await make("가상엑셀", "2026-12-27", false);
    await make("가상고친행", "2026-12-30", true);

    const fixes = await findStartDateFixes(db);
    expect(fixes).toMatchObject([
      { studentId: target, from: "2026-12-27", to: "2026-12-23" },
    ]);
    await applyStartDateFixes(db, fixes);
    expect(await findStartDateFixes(db)).toEqual([]);
  });
});
