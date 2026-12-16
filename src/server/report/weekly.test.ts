import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/server/media/storage", () => ({
  createSignedUrls: async (keys: string[]) =>
    Object.fromEntries(keys.map((k) => [k, `https://signed.example/${k}`])),
}));

import { createTestDb } from "@/server/db/test-db";
import {
  assessmentResults,
  assessments,
  branches,
  classWeeks,
  classes,
  enrollments,
  mediaAssets,
  shareLinks,
  staff,
  staffClassAssignments,
  students,
} from "@/server/db/schema";
import type { Scope } from "@/server/auth/types";
import { config } from "@/server/config";
import { approve, saveFeedback } from "@/server/feedback/actions";
import { getFeedbackBoard } from "@/server/feedback/board";
import { issueShareLink } from "./tokens";
import { buildWeeklyView, getWeeklyByToken } from "./weekly";

describe("report: weekly", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;
  let branchId: string;
  let classId: string;
  let studentId: string;
  let teacherId: string;
  let teacherScope: Scope;

  async function makeWeek(date: string) {
    const [week] = await db
      .insert(classWeeks)
      .values({ classId, date })
      .returning({ id: classWeeks.id });
    return week!.id;
  }

  async function approvedDraftId(
    weekId: string,
    input: { strength: string; improve: string; comment: string },
  ) {
    await saveFeedback(teacherScope, weekId, studentId, input, db);
    const board = await getFeedbackBoard(teacherScope, weekId, studentId, db);
    const draftId = board.selected!.draft.id!;
    await approve(teacherScope, draftId, db);
    return draftId;
  }

  async function addVocabScore(weekId: string, score: number) {
    const [assessment] = await db
      .insert(assessments)
      .values({ classWeekId: weekId, kind: "vocab", maxScore: "20" })
      .returning({ id: assessments.id });
    await db.insert(assessmentResults).values({
      assessmentId: assessment!.id,
      studentId,
      score: String(score),
    });
  }

  beforeAll(async () => {
    process.env.TOKEN_PEPPER = "weekly-test-pepper";
    const testDb = await createTestDb();
    db = testDb.db;
    close = testDb.close;

    const [branch] = await db
      .insert(branches)
      .values({ name: "대치본원" })
      .returning({ id: branches.id });
    branchId = branch!.id;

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
    classId = cls!.id;

    const [student] = await db
      .insert(students)
      .values({
        branchId: branch!.id,
        name: "김학생",
        givenName: "민준",
        grade: "중1",
      })
      .returning({ id: students.id });
    studentId = student!.id;

    await db
      .insert(enrollments)
      .values({ studentId, classId, startDate: "2026-01-01" });

    const [teacher] = await db
      .insert(staff)
      .values({
        branchId: branch!.id,
        email: "teacher@example.com",
        name: "강사",
        role: "teacher",
      })
      .returning({ id: staff.id });
    teacherId = teacher!.id;

    await db
      .insert(staffClassAssignments)
      .values({ staffId: teacherId, classId });

    teacherScope = {
      kind: "teacher",
      staffId: teacherId,
      branchId: branch!.id,
      classIds: [classId],
    };
  });

  afterAll(async () => {
    await close();
  });

  it("미승인 상태면 parent 모드는 오류, preview 모드는 된다", async () => {
    const weekId = await makeWeek("2026-01-07");
    await saveFeedback(
      teacherScope,
      weekId,
      studentId,
      {
        strength: "열심히 읽었습니다",
        improve: "조금 더 또박또박",
        comment: "좋았습니다",
      },
      db,
    );
    const board = await getFeedbackBoard(teacherScope, weekId, studentId, db);
    const draftId = board.selected!.draft.id!;

    await expect(
      buildWeeklyView(db, draftId, { mode: "parent" }),
    ).rejects.toThrow();
    await expect(
      buildWeeklyView(db, draftId, { mode: "preview" }),
    ).resolves.toBeDefined();
  });

  it("어휘 시험, 과제, 수업 주제, 질문, 사진이 없으면 숨김 값으로 나온다", async () => {
    const weekId = await makeWeek("2026-01-14");
    const draftId = await approvedDraftId(weekId, {
      strength: "열심히 읽었습니다",
      improve: "조금 더 또박또박",
      comment: "좋았습니다",
    });

    const view = await buildWeeklyView(db, draftId, { mode: "parent" });

    expect(view.lesson).toBeNull();
    expect(view.homeQuestion).toBeNull();
    expect(view.writing).toEqual([]);
    expect(view.gallery).toEqual([]);
    expect(view.kpis.vocab).toEqual({
      value: "—",
      note: config.messageFormat.empty.noVocabTest,
    });
    expect(view.kpis.homework).toEqual({
      value: "—",
      note: config.messageFormat.empty.noHomework,
    });
  });

  it("{호칭}을 학생 이름(받침 맞춘 조사)으로 치환하고, 코멘트는 빈 줄 기준 문단으로 나눈다", async () => {
    const weekId = await makeWeek("2026-01-21");
    const draftId = await approvedDraftId(weekId, {
      strength: "{호칭}은 열심히 읽었습니다",
      improve: "{호칭}을 더 연습해 봅시다",
      comment: "오늘도 성실했습니다.\n\n다음 주도 기대됩니다.",
    });

    const view = await buildWeeklyView(db, draftId, { mode: "parent" });

    expect(view.notes.strength).toBe("민준이는 열심히 읽었습니다");
    expect(view.notes.improve).toBe("민준이를 더 연습해 봅시다");
    expect(view.comment.teacherName).toBe("강사");
    expect(view.comment.paragraphs).toEqual([
      "오늘도 성실했습니다.",
      "다음 주도 기대됩니다.",
    ]);
  });

  it("비교 문구 4종: 기록 없음(없음), 오름, 내림, 같음", async () => {
    const feedbackInput = {
      strength: "열심히 읽었습니다",
      improve: "조금 더 또박또박",
      comment: "좋았습니다",
    };

    const weekA = await makeWeek("2026-02-04"); // 지난주 기록 없음
    await addVocabScore(weekA, 10); // 50%
    const draftA = await approvedDraftId(weekA, feedbackInput);

    const weekB = await makeWeek("2026-02-11"); // 50% -> 80%: 오름
    await addVocabScore(weekB, 16);
    const draftB = await approvedDraftId(weekB, feedbackInput);

    const weekC = await makeWeek("2026-02-18"); // 80% -> 60%: 내림
    await addVocabScore(weekC, 12);
    const draftC = await approvedDraftId(weekC, feedbackInput);

    const weekD = await makeWeek("2026-02-25"); // 60% -> 60%: 같음
    await addVocabScore(weekD, 12);
    const draftD = await approvedDraftId(weekD, feedbackInput);

    const viewA = await buildWeeklyView(db, draftA, { mode: "parent" });
    const viewB = await buildWeeklyView(db, draftB, { mode: "parent" });
    const viewC = await buildWeeklyView(db, draftC, { mode: "parent" });
    const viewD = await buildWeeklyView(db, draftD, { mode: "parent" });

    expect(viewA.kpis.vocab).toEqual({ value: "50%", note: null });
    expect(viewB.kpis.vocab).toEqual({
      value: "80%",
      note: config.messageFormat.compare.up.replace("{n}", "30"),
    });
    expect(viewC.kpis.vocab).toEqual({
      value: "60%",
      note: config.messageFormat.compare.down.replace("{n}", "60"),
    });
    expect(viewD.kpis.vocab).toEqual({
      value: "60%",
      note: config.messageFormat.compare.same,
    });
  });

  it("첨삭 원문을 강사가 쓴 그대로 보여 준다", async () => {
    const weekId = await makeWeek("2026-03-04");
    const draftId = await approvedDraftId(weekId, {
      strength: "열심히 읽었습니다",
      improve: "조금 더 또박또박",
      comment: "좋았습니다",
    });

    await db.insert(mediaAssets).values({
      branchId,
      classId,
      classWeekId: weekId,
      studentId,
      kind: "correction",
      stage: "marked",
      keyOriginal: "orig.jpg",
      keyDisplay: "display.webp",
      keyThumb: "thumb.webp",
      width: 100,
      height: 100,
      bytes: 1000,
      correctionNotes: ["오타 수정", "문장 호응"],
      uploadedBy: teacherId,
    });

    const view = await buildWeeklyView(db, draftId, { mode: "parent" });

    expect(view.writing).toHaveLength(1);
    expect(view.writing[0]!.title).toBe("이번 주 글쓰기");
    expect(view.writing[0]!.defaultTab).toBe("marked");
    expect(view.writing[0]!.correctionNotes).toEqual([
      "오타 수정",
      "문장 호응",
    ]);
    expect(view.writing[0]!.stages.marked?.url).toBe(
      "https://signed.example/display.webp",
    );
  });

  it("getWeeklyByToken: 만료되거나 취소된 링크는 expired, 없는 토큰도 expired", async () => {
    const weekId = await makeWeek("2026-03-11");
    const draftId = await approvedDraftId(weekId, {
      strength: "열심히 읽었습니다",
      improve: "조금 더 또박또박",
      comment: "좋았습니다",
    });

    const issued = await issueShareLink(db, {
      targetType: "weekly",
      targetId: draftId,
      studentId,
      createdBy: teacherId,
    });

    const ok = await getWeeklyByToken(issued.token, db);
    expect("expired" in ok || "unavailable" in ok).toBe(false);

    const expiredIssue = await issueShareLink(db, {
      targetType: "weekly",
      targetId: draftId,
      studentId,
      createdBy: teacherId,
    });
    await db
      .update(shareLinks)
      .set({ expiresAt: new Date(Date.now() - 24 * 60 * 60 * 1000) })
      .where(eq(shareLinks.id, expiredIssue.id));
    expect(await getWeeklyByToken(expiredIssue.token, db)).toEqual({
      expired: true,
    });

    expect(await getWeeklyByToken("존재하지-않는-토큰", db)).toEqual({
      expired: true,
    });

    const monthlyIssue = await issueShareLink(db, {
      targetType: "monthly",
      targetId: draftId,
      studentId,
      createdBy: teacherId,
    });
    expect(await getWeeklyByToken(monthlyIssue.token, db)).toEqual({
      expired: true,
    });
  });
});
