import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import {
  branches,
  classWeeks,
  classes,
  enrollments,
  exportBatches,
  exportRows,
  guardians,
  shareLinks,
  staff,
  staffClassAssignments,
  students,
} from "@/server/db/schema";
import type { Scope } from "@/server/auth/types";
import { config } from "@/server/config";
import { env } from "@/server/env";
import { approve, saveFeedback } from "@/server/feedback/actions";
import { getFeedbackBoard } from "@/server/feedback/board";
import { saveRecord } from "@/server/lessons/queries";
import {
  buildWeeklyRows,
  exportWeekly,
  getSendBoard,
  markSent,
  recordExportBatch,
} from "./rows";

describe("export: rows", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;
  let branchId: string;
  let classId: string;
  let teacherId: string;
  let teacherScope: Scope;

  const FEEDBACK = {
    strength: "또박또박 읽었습니다",
    improve: "조금 더 천천히",
    comment: "이번 주도 성실했습니다",
  };

  async function makeStudent(name: string, givenName: string) {
    const [student] = await db
      .insert(students)
      .values({ branchId, name, givenName, grade: "중1" })
      .returning({ id: students.id });
    await db
      .insert(enrollments)
      .values({ studentId: student!.id, classId, startDate: "2026-01-01" });
    return student!.id;
  }

  async function makeWeek(date: string, topic = "주장과 근거") {
    const [week] = await db
      .insert(classWeeks)
      .values({ classId, date, topic })
      .returning({ id: classWeeks.id });
    return week!.id;
  }

  async function approveFor(weekId: string, studentId: string) {
    await saveFeedback(teacherScope, weekId, studentId, FEEDBACK, db);
    const board = await getFeedbackBoard(teacherScope, weekId, studentId, db);
    const draftId = board.selected!.draft.id!;
    await approve(teacherScope, draftId, db);
    return draftId;
  }

  beforeAll(async () => {
    process.env.TOKEN_PEPPER = "rows-test-pepper";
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
        branchId,
        name: "A반",
        classdayLabel: "예비6 논리반 토 10:00",
        grade: "중1",
        weekday: 3,
        track: "독해반",
      })
      .returning({ id: classes.id });
    classId = cls!.id;

    const [teacher] = await db
      .insert(staff)
      .values({
        branchId,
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
      branchId,
      classIds: [classId],
    };
  });

  afterAll(async () => {
    await close();
  });

  it("제외 사유 5종: 미승인, 결석, 메모 없음, 연락처 없음, 문자 2000바이트 초과", async () => {
    const weekId = await makeWeek("2026-01-07");

    const eligibleId = await makeStudent("김도현", "도현");
    await saveRecord(
      teacherScope,
      weekId,
      eligibleId,
      { memo: "집중 잘함" },
      db,
    );
    await approveFor(weekId, eligibleId);
    await db
      .insert(guardians)
      .values({ studentId: eligibleId, phone: "01000000001", isPrimary: true });

    const notApprovedId = await makeStudent("이서준", "서준");
    await saveRecord(
      teacherScope,
      weekId,
      notApprovedId,
      { memo: "집중 잘함" },
      db,
    );
    await saveFeedback(teacherScope, weekId, notApprovedId, FEEDBACK, db);
    await db.insert(guardians).values({
      studentId: notApprovedId,
      phone: "01000000002",
      isPrimary: true,
    });

    const absentId = await makeStudent("박하은", "하은");
    await saveRecord(
      teacherScope,
      weekId,
      absentId,
      { attendance: "absent", memo: "결석" },
      db,
    );
    await db
      .insert(guardians)
      .values({ studentId: absentId, phone: "01000000003", isPrimary: true });

    const noMemoId = await makeStudent("최지안", "지안");
    await approveFor(weekId, noMemoId); // saveRecord를 부르지 않아 memo가 기본값("")
    await db
      .insert(guardians)
      .values({ studentId: noMemoId, phone: "01000000004", isPrimary: true });

    const noContactId = await makeStudent("정하람", "하람");
    await saveRecord(
      teacherScope,
      weekId,
      noContactId,
      { memo: "집중 잘함" },
      db,
    );
    await approveFor(weekId, noContactId); // 보호자 행 없음

    const board = await getSendBoard(teacherScope, weekId, db);
    const reasonFor = (id: string) =>
      board.excluded.find((e) => e.studentId === id)?.reason;

    expect(reasonFor(notApprovedId)).toBe("not_approved");
    expect(reasonFor(absentId)).toBe("absent");
    expect(reasonFor(noMemoId)).toBe("no_memo");
    expect(reasonFor(noContactId)).toBe("no_contact");
    expect(board.eligible.map((s) => s.studentId)).toContain(eligibleId);

    // 긴 수업 주제로 2000바이트를 넘기는 주는 over_limit로 빠진다
    const overLimitWeekId = await makeWeek("2026-01-14", "가".repeat(1200));
    const overLimitId = await makeStudent("한소율", "소율");
    await saveRecord(
      teacherScope,
      overLimitWeekId,
      overLimitId,
      { memo: "집중 잘함" },
      db,
    );
    await approveFor(overLimitWeekId, overLimitId);
    await db.insert(guardians).values({
      studentId: overLimitId,
      phone: "01000000006",
      isPrimary: true,
    });

    const overLimitBoard = await getSendBoard(
      teacherScope,
      overLimitWeekId,
      db,
    );
    expect(
      overLimitBoard.excluded.find((e) => e.studentId === overLimitId)?.reason,
    ).toBe("over_limit");
  });

  it("getSendBoard는 DB에 쓰지 않는다 (공유 링크를 만들지 않음)", async () => {
    const weekId = await makeWeek("2026-01-21");
    const studentId = await makeStudent("김민지", "민지");
    await saveRecord(
      teacherScope,
      weekId,
      studentId,
      { memo: "집중 잘함" },
      db,
    );
    await approveFor(weekId, studentId);
    await db
      .insert(guardians)
      .values({ studentId, phone: "01000000007", isPrimary: true });

    const before = await db.select().from(shareLinks);
    await getSendBoard(teacherScope, weekId, db);
    const after = await db.select().from(shareLinks);
    expect(after.length).toBe(before.length);
  });

  it("수신자 이름 형식은 '{학생명} 보호자'다", async () => {
    const weekId = await makeWeek("2026-01-28");
    const studentId = await makeStudent("오태양", "태양");
    await saveRecord(
      teacherScope,
      weekId,
      studentId,
      { memo: "집중 잘함" },
      db,
    );
    await approveFor(weekId, studentId);
    await db
      .insert(guardians)
      .values({ studentId, phone: "01000000008", isPrimary: true });

    const { rows } = await buildWeeklyRows(teacherScope, weekId, db);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.recipientName).toBe("오태양 보호자");
    expect(rows[0]!.phone).toBe("010-0000-0008");
  });

  it("문자에 들어갈 링크는 env REPORT_BASE_URL로 시작한다 (config의 임시값이 아니다)", async () => {
    const weekId = await makeWeek("2026-02-02");
    const studentId = await makeStudent("고링크", "링크");
    await saveRecord(
      teacherScope,
      weekId,
      studentId,
      { memo: "집중 잘함" },
      db,
    );
    await approveFor(weekId, studentId);
    await db
      .insert(guardians)
      .values({ studentId, phone: "01000000009", isPrimary: true });

    const { rows } = await buildWeeklyRows(teacherScope, weekId, db);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.variables["링크"]).toMatch(
      new RegExp(`^${env.REPORT_BASE_URL.replace(/\//g, "\\/")}`),
    );
  });

  it("바이트 초과는 buildWeeklyRows에서도 제외되고 공유 링크를 만들지 않는다", async () => {
    const weekId = await makeWeek("2026-02-04", "가".repeat(1200));
    const studentId = await makeStudent("백서아", "서아");
    await saveRecord(
      teacherScope,
      weekId,
      studentId,
      { memo: "집중 잘함" },
      db,
    );
    await approveFor(weekId, studentId);
    await db
      .insert(guardians)
      .values({ studentId, phone: "01000000009", isPrimary: true });

    const before = await db.select().from(shareLinks);
    const { rows, excluded } = await buildWeeklyRows(teacherScope, weekId, db);
    const after = await db.select().from(shareLinks);

    expect(rows).toHaveLength(0);
    expect(excluded.find((e) => e.studentId === studentId)).toMatchObject({
      studentId,
      reason: "over_limit",
    });
    expect(after.length).toBe(before.length);
  });

  it("다시 내려받아도 이전에 보낸 링크는 계속 열린다 (취소하지 않음)", async () => {
    const weekId = await makeWeek("2026-02-11");
    const studentId = await makeStudent("윤아린", "아린");
    await saveRecord(
      teacherScope,
      weekId,
      studentId,
      { memo: "집중 잘함" },
      db,
    );
    await approveFor(weekId, studentId);
    await db
      .insert(guardians)
      .values({ studentId, phone: "01000000010", isPrimary: true });

    const first = await buildWeeklyRows(teacherScope, weekId, db);
    const second = await buildWeeklyRows(teacherScope, weekId, db);

    expect(first.rows).toHaveLength(1);
    expect(second.rows).toHaveLength(1);
    expect(second.rows[0]!.shareLinkId).not.toBe(first.rows[0]!.shareLinkId);

    const [firstLink] = await db
      .select()
      .from(shareLinks)
      .where(eq(shareLinks.id, first.rows[0]!.shareLinkId))
      .limit(1);
    expect(firstLink!.revokedAt).toBeNull();
  });

  it("recordExportBatch로 저장한 배치는 markSent로 발송 완료 표시된다", async () => {
    const weekId = await makeWeek("2026-02-18");
    const studentId = await makeStudent("조은우", "은우");
    await saveRecord(
      teacherScope,
      weekId,
      studentId,
      { memo: "집중 잘함" },
      db,
    );
    await approveFor(weekId, studentId);
    await db
      .insert(guardians)
      .values({ studentId, phone: "01000000011", isPrimary: true });

    const built = await buildWeeklyRows(teacherScope, weekId, db);
    const batchId = await recordExportBatch(
      teacherScope,
      {
        branchId: built.week.branchId,
        classWeekId: built.week.id,
        rows: built.rows,
      },
      db,
    );

    const exportedRows = await db
      .select()
      .from(exportRows)
      .where(eq(exportRows.exportBatchId, batchId));
    expect(exportedRows).toHaveLength(1);

    await markSent(teacherScope, batchId, db);
    const [batch] = await db
      .select()
      .from(exportBatches)
      .where(eq(exportBatches.id, batchId))
      .limit(1);
    expect(batch!.sentMarkedBy).toBe(teacherId);
    expect(batch!.sentMarkedAt).not.toBeNull();
  });

  it("문자(C열에 들어갈 완성본)가 바이트 한도 안이면 config.messageFormat.limits.lmsBytes를 넘지 않는다", async () => {
    const weekId = await makeWeek("2026-02-25");
    const studentId = await makeStudent("신하준", "하준");
    await saveRecord(
      teacherScope,
      weekId,
      studentId,
      { memo: "집중 잘함" },
      db,
    );
    await approveFor(weekId, studentId);
    await db
      .insert(guardians)
      .values({ studentId, phone: "01000000012", isPrimary: true });

    const { rows } = await buildWeeklyRows(teacherScope, weekId, db);
    const bytesOf = (text: string) => {
      let bytes = 0;
      for (const char of text) bytes += char.charCodeAt(0) < 128 ? 1 : 2;
      return bytes;
    };
    expect(
      bytesOf(
        rows[0]!.variables[config.classdayExport.weekly.messageVariable]!,
      ),
    ).toBeLessThanOrEqual(config.messageFormat.limits.lmsBytes);
  });

  it("exportWeekly: 내려받기 라우트에서 쓰는 트랜잭션이 rows와 배치를 함께 기록한다", async () => {
    const weekId = await makeWeek("2026-03-04");
    const studentId = await makeStudent("문가온", "가온");
    await saveRecord(
      teacherScope,
      weekId,
      studentId,
      { memo: "집중 잘함" },
      db,
    );
    await approveFor(weekId, studentId);
    await db
      .insert(guardians)
      .values({ studentId, phone: "01000000013", isPrimary: true });

    const result = await exportWeekly(teacherScope, weekId, db);

    expect(result.className).toBe("A반");
    expect(result.weekDate).toBe("2026-03-04");
    expect(result.rows).toHaveLength(1);

    const [batch] = await db
      .select()
      .from(exportBatches)
      .where(eq(exportBatches.classWeekId, weekId))
      .limit(1);
    expect(batch!.rowCount).toBe(1);
  });

  it("다시 내려받으면 새 기록이 엑셀에 들어가고 발송 화면은 마지막 내보내기를 보인다", async () => {
    const weekId = await makeWeek("2026-03-11");
    const studentId = await makeStudent("서다온", "다온");
    await saveRecord(teacherScope, weekId, studentId, { memo: "집중" }, db);
    await approveFor(weekId, studentId);
    await db
      .insert(guardians)
      .values({ studentId, phone: "01000000014", isPrimary: true });
    const first = await exportWeekly(teacherScope, weekId, db);

    const added = await makeStudent("서하온", "하온");
    await saveRecord(teacherScope, weekId, added, { memo: "집중" }, db);
    await approveFor(weekId, added);
    await db
      .insert(guardians)
      .values({ studentId: added, phone: "01000000015", isPrimary: true });
    const second = await exportWeekly(teacherScope, weekId, db);

    expect(first.rows).toHaveLength(1);
    expect(second.rows).toHaveLength(2);
    const board = await getSendBoard(teacherScope, weekId, db);
    expect(board.batch!.rowCount).toBe(2);
    expect(board.history.find((h) => h.weekId === weekId)!.rowCount).toBe(2);
  });
});
