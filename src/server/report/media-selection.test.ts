import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/server/media/storage", () => ({
  createSignedUrls: async (keys: string[]) =>
    Object.fromEntries(keys.map((k) => [k, `https://signed.example/${k}`])),
}));

import { createTestDb } from "@/server/db/test-db";
import {
  branches,
  classes,
  classWeeks,
  enrollments,
  mediaAssets,
  staff,
  staffClassAssignments,
  students,
} from "@/server/db/schema";
import type { Scope } from "@/server/auth/types";
import { getFeedbackBoard } from "@/server/feedback/board";
import { saveFeedback } from "@/server/feedback/actions";
import {
  defaultIncluded,
  listReportMedia,
  setReportMedia,
} from "./media-selection";

describe("report: defaultIncluded", () => {
  it("includes correction photos only for that student", () => {
    expect(defaultIncluded({ kind: "correction", studentId: "s1" }, "s1")).toBe(
      true,
    );
    expect(defaultIncluded({ kind: "correction", studentId: "s2" }, "s1")).toBe(
      false,
    );
  });

  it("includes whole-class board and worksheet photos", () => {
    expect(defaultIncluded({ kind: "board", studentId: null }, "s1")).toBe(
      true,
    );
    expect(defaultIncluded({ kind: "worksheet", studentId: null }, "s1")).toBe(
      true,
    );
  });

  it("excludes someone else's personal board or worksheet photos", () => {
    expect(defaultIncluded({ kind: "board", studentId: "s2" }, "s1")).toBe(
      false,
    );
  });

  it("excludes 'other' kind photos by default", () => {
    expect(defaultIncluded({ kind: "other", studentId: null }, "s1")).toBe(
      false,
    );
  });
});

describe("report: listReportMedia, setReportMedia", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;
  let studentA: string;
  let studentB: string;
  let weekId: string;
  let teacherScope: Scope;
  let draftIdA: string;

  beforeAll(async () => {
    const testDb = await createTestDb();
    db = testDb.db;
    close = testDb.close;

    const [branch] = await db
      .insert(branches)
      .values({ name: "대치본원" })
      .returning({ id: branches.id });

    const [cls] = await db
      .insert(classes)
      .values({
        branchId: branch!.id,
        name: "A반",
        grade: "중1",
        weekday: 3,
        track: "독해반",
      })
      .returning({ id: classes.id });

    const insertedStudents = await db
      .insert(students)
      .values([
        {
          branchId: branch!.id,
          name: "김학생",
          givenName: "민준",
          grade: "중1",
        },
        {
          branchId: branch!.id,
          name: "이학생",
          givenName: "서아",
          grade: "중1",
        },
      ])
      .returning({ id: students.id });
    studentA = insertedStudents[0]!.id;
    studentB = insertedStudents[1]!.id;

    await db.insert(enrollments).values([
      { studentId: studentA, classId: cls!.id, startDate: "2026-01-01" },
      { studentId: studentB, classId: cls!.id, startDate: "2026-01-01" },
    ]);

    const [teacher] = await db
      .insert(staff)
      .values({
        branchId: branch!.id,
        email: "teacher@example.com",
        name: "강사",
        role: "teacher",
      })
      .returning({ id: staff.id });
    await db
      .insert(staffClassAssignments)
      .values({ staffId: teacher!.id, classId: cls!.id });

    teacherScope = {
      kind: "teacher",
      staffId: teacher!.id,
      branchId: branch!.id,
      classIds: [cls!.id],
    };

    const [week] = await db
      .insert(classWeeks)
      .values({ classId: cls!.id, date: "2026-12-16", topic: "이번주 수업" })
      .returning({ id: classWeeks.id });
    weekId = week!.id;

    await saveFeedback(
      teacherScope,
      weekId,
      studentA,
      {
        strength: "열심히 읽었습니다",
        improve: "발표를 더 해 봅시다",
        comment: "성실했습니다",
      },
      db,
    );
    const board = await getFeedbackBoard(teacherScope, weekId, studentA, db);
    draftIdA = board.selected!.draft.id!;

    function asset(overrides: Partial<typeof mediaAssets.$inferInsert>) {
      return {
        branchId: branch!.id,
        classId: cls!.id,
        classWeekId: weekId,
        kind: "correction",
        keyOriginal: "orig.jpg",
        keyDisplay: "display.webp",
        keyThumb: "thumb.webp",
        width: 100,
        height: 100,
        bytes: 1000,
        uploadedBy: teacher!.id,
        ...overrides,
      };
    }

    await db.insert(mediaAssets).values([
      asset({
        studentId: studentA,
        stage: "draft",
        keyThumb: "a-draft-thumb.webp",
      }),
      asset({
        studentId: studentB,
        stage: "final",
        keyThumb: "b-final-thumb.webp",
      }),
      asset({
        studentId: null,
        kind: "board",
        stage: null,
        keyThumb: "board-thumb.webp",
      }),
      asset({
        studentId: null,
        kind: "other",
        stage: null,
        keyThumb: "other-thumb.webp",
      }),
    ]);
  });

  afterAll(async () => {
    await close();
  });

  it("그 학생의 첨삭본과 반 전체 판서만 보이고, 다른 학생 사진은 아예 빠진다", async () => {
    const items = await listReportMedia(teacherScope, draftIdA, db);
    const keys = items.map((i) => i.thumbUrl);
    expect(keys.some((k) => k?.includes("b-final-thumb"))).toBe(false);

    const byThumb = Object.fromEntries(items.map((i) => [i.thumbUrl, i]));
    expect(byThumb["https://signed.example/a-draft-thumb.webp"]?.included).toBe(
      true,
    );
    expect(byThumb["https://signed.example/board-thumb.webp"]?.included).toBe(
      true,
    );
    expect(byThumb["https://signed.example/other-thumb.webp"]?.included).toBe(
      false,
    );
    expect(items.every((i) => i.source === "default")).toBe(true);
  });

  it("setReportMedia로 끄면 override가 되어 다음 조회에도 반영된다", async () => {
    const items = await listReportMedia(teacherScope, draftIdA, db);
    const board = items.find((i) => i.thumbUrl?.includes("board-thumb"))!;
    expect(board.included).toBe(true);

    await setReportMedia(teacherScope, draftIdA, board.assetId, false, db);

    const after = await listReportMedia(teacherScope, draftIdA, db);
    const boardAfter = after.find((i) => i.assetId === board.assetId)!;
    expect(boardAfter.included).toBe(false);
    expect(boardAfter.source).toBe("override");
  });
});
