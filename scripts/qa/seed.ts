// pnpm qa:seed — 점검 지점 아래 점검 데이터를 지우고 다시 넣는다 (여러 번 돌려도 같은 결과).
// 운영과 같은 Supabase 프로젝트를 쓰므로 반드시 scripts/qa/env.mjs의 안전장치를 거친다.
import { assertQaSafe, qaEnv } from "./env.mjs";

import { eq, inArray } from "drizzle-orm";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { createClient } from "@supabase/supabase-js";
import { splitGivenName } from "../../src/lib/korean-name";
import {
  classDatesAround,
  defaultEnrollmentStartDate,
  toDateOnly,
  todayInSeoul,
} from "../../src/lib/date";
import { QA_ACCOUNTS } from "./accounts";
import {
  assessmentResults,
  assessments,
  assignmentStatus,
  assignments,
  auditLogs,
  branches,
  classWeeks,
  classes,
  enrollments,
  exportBatches,
  exportRows,
  feedbackDrafts,
  guardians,
  lessonRecords,
  mediaAssets,
  shareLinks,
  shareViews,
  staff,
  staffClassAssignments,
  students,
} from "../../src/server/db/schema";

const BRANCH_NAME = "점검 지점";
// QA-S04(남의 눈으로)용 두 번째 지점. 학생을 두지 않아(qa:doctor의 "점검 지점 밖 학생"
// 경고를 늘리지 않음) 교차 지점 차단만 확인한다
const OTHER_BRANCH_NAME = "점검 지점2";
const CLASS1_NAME = "점검반1 독해반";
const CLASS2_NAME = "점검반2 논리반";
// 반 요일. 등록일을 반 요일에 맞춰야 수업 기록 화면의 '이번 주'에 학생이 바로 보인다
// (명단 올리기의 defaultEnrollmentStartDate와 같은 이유, src/lib/date.ts)
const CLASS_WEEKDAY = { class1: 1, class2: 3 } as const;

// classKey: 어느 반에 넣을지. phone: 없으면 보호자 번호 없음(번호 없음 사례).
// status: 기본 enrolled. absent: true면 결석 lesson_record를 만든다.
// exportSample: true면 승인된 주간 피드백까지 만들어, 클래스데이 엑셀에 실제로
// 내보낼 수 있는 행(링크 포함)을 하나 확보한다 (QA-E04가 L열 링크 값을 읽을 대상).
type QaStudentSpec = {
  name: string;
  classKey: "class1" | "class2";
  phone: string | null;
  status?: "enrolled" | "paused" | "left";
  absent?: boolean;
  exportSample?: boolean;
};

const QA_STUDENTS: QaStudentSpec[] = [
  { name: "김하준", classKey: "class1" as const, phone: "01000000101" },
  { name: "이서윤", classKey: "class1" as const, phone: "01000000102" },
  { name: "박지호", classKey: "class1" as const, phone: "01000000103" },
  { name: "최수아", classKey: "class1" as const, phone: "01000000104" }, // 형제 A
  { name: "최수빈", classKey: "class1" as const, phone: "01000000104" }, // 형제 B (같은 보호자 번호)
  { name: "정유진", classKey: "class1" as const, phone: "01000000106" },
  { name: "강민서", classKey: "class1" as const, phone: "01000000107" }, // 동명이인 A
  { name: "강민서", classKey: "class2" as const, phone: "01000000108" }, // 동명이인 B
  { name: "윤도현", classKey: "class2" as const, phone: "01000000109" },
  {
    name: "임채원",
    classKey: "class2" as const,
    phone: "01000000110",
    exportSample: true,
  },
  { name: "한지우", classKey: "class2" as const, phone: null }, // 보호자 번호 없음
  {
    name: "오서준",
    classKey: "class2" as const,
    phone: "01000000112",
    status: "paused" as const,
  }, // 휴원
  {
    name: "조은우",
    classKey: "class2" as const,
    phone: "01000000113",
    absent: true,
  }, // 결석
  { name: "신아린", classKey: "class1" as const, phone: "01000000114" },
  { name: "홍시우", classKey: "class2" as const, phone: "01000000115" },
];

async function ensureAuthUser(
  admin: ReturnType<typeof createClient>["auth"]["admin"],
  email: string,
) {
  const { data: existing } = await admin.listUsers();
  const found = existing?.users.find((u) => u.email === email);
  if (found) return found.id;

  const { data, error } = await admin.createUser({
    email,
    email_confirm: true,
  });
  if (error)
    throw new Error(`auth 사용자 생성 실패 (${email}): ${error.message}`);
  return data.user.id;
}

async function main() {
  assertQaSafe();

  const sql = postgres(qaEnv.databaseUrl!, { prepare: false });
  const db = drizzle(sql);
  const admin = createClient(qaEnv.supabaseUrl!, qaEnv.serviceRoleKey!, {
    auth: { persistSession: false },
  }).auth.admin;

  try {
    // 지우기: 점검 지점 아래 업무 데이터 + @cosmo.test 계정 (설계 문서 2절)
    const [existingBranch] = await db
      .select({ id: branches.id })
      .from(branches)
      .where(eq(branches.name, BRANCH_NAME))
      .limit(1);

    if (existingBranch) {
      const branchId = existingBranch.id;
      const classRows = await db
        .select({ id: classes.id })
        .from(classes)
        .where(eq(classes.branchId, branchId));
      const classIds = classRows.map((c) => c.id);

      // export_batches/export_rows/share_links는 점검용 다운로드(QA-E04 등)가 만들어
      // class_weeks, students를 지우기 전에 먼저 지워야 한다 (외래 키).
      const batchRows = await db
        .select({ id: exportBatches.id })
        .from(exportBatches)
        .where(eq(exportBatches.branchId, branchId));
      const batchIds = batchRows.map((b) => b.id);
      if (batchIds.length) {
        await db
          .delete(exportRows)
          .where(inArray(exportRows.exportBatchId, batchIds));
        await db
          .delete(exportBatches)
          .where(inArray(exportBatches.id, batchIds));
      }

      if (classIds.length) {
        const weekRows = await db
          .select({ id: classWeeks.id })
          .from(classWeeks)
          .where(inArray(classWeeks.classId, classIds));
        const weekIds = weekRows.map((w) => w.id);
        if (weekIds.length) {
          const recordRows = await db
            .select({ id: lessonRecords.id })
            .from(lessonRecords)
            .where(inArray(lessonRecords.classWeekId, weekIds));
          const recordIds = recordRows.map((r) => r.id);
          if (recordIds.length) {
            await db
              .delete(feedbackDrafts)
              .where(inArray(feedbackDrafts.lessonRecordId, recordIds));
          }

          const assessmentRows = await db
            .select({ id: assessments.id })
            .from(assessments)
            .where(inArray(assessments.classWeekId, weekIds));
          const assessmentIds = assessmentRows.map((a) => a.id);
          if (assessmentIds.length) {
            await db
              .delete(assessmentResults)
              .where(inArray(assessmentResults.assessmentId, assessmentIds));
            await db
              .delete(assessments)
              .where(inArray(assessments.id, assessmentIds));
          }

          const assignmentRows = await db
            .select({ id: assignments.id })
            .from(assignments)
            .where(inArray(assignments.assignedWeekId, weekIds));
          const assignmentIds = assignmentRows.map((a) => a.id);
          if (assignmentIds.length) {
            await db
              .delete(assignmentStatus)
              .where(inArray(assignmentStatus.assignmentId, assignmentIds));
            await db
              .delete(assignments)
              .where(inArray(assignments.id, assignmentIds));
          }

          await db
            .delete(lessonRecords)
            .where(inArray(lessonRecords.classWeekId, weekIds));
          await db
            .delete(mediaAssets)
            .where(inArray(mediaAssets.classWeekId, weekIds));
          await db.delete(classWeeks).where(inArray(classWeeks.id, weekIds));
        }
      }

      const studentRows = await db
        .select({ id: students.id })
        .from(students)
        .where(eq(students.branchId, branchId));
      const studentIds = studentRows.map((s) => s.id);
      if (studentIds.length) {
        const shareLinkRows = await db
          .select({ id: shareLinks.id })
          .from(shareLinks)
          .where(inArray(shareLinks.studentId, studentIds));
        const shareLinkIds = shareLinkRows.map((s) => s.id);
        if (shareLinkIds.length) {
          await db
            .delete(shareViews)
            .where(inArray(shareViews.shareLinkId, shareLinkIds));
        }
        await db
          .delete(shareLinks)
          .where(inArray(shareLinks.studentId, studentIds));
        await db
          .delete(enrollments)
          .where(inArray(enrollments.studentId, studentIds));
        await db
          .delete(guardians)
          .where(inArray(guardians.studentId, studentIds));
        await db.delete(students).where(inArray(students.id, studentIds));
      }

      const staffRows = await db
        .select({ id: staff.id })
        .from(staff)
        .where(eq(staff.branchId, branchId));
      const staffIds = staffRows.map((s) => s.id);
      if (staffIds.length) {
        await db
          .delete(staffClassAssignments)
          .where(inArray(staffClassAssignments.staffId, staffIds));
        await db
          .delete(auditLogs)
          .where(inArray(auditLogs.actorStaffId, staffIds));
        // 이름 목록(QA_ACCOUNTS)에 없는 계정(수동으로 만든 점검 계정 등)도
        // 이 지점 소속이면 지운다 — 그래야 branches 삭제가 외래 키에 막히지 않는다
        await db.delete(staff).where(inArray(staff.id, staffIds));
      }
    }

    // hq 계정은 branchId가 없어 위 조건으로 못 지운다. 이메일로 따로 지운다.
    const cosmoStaffRows = await db
      .select({ id: staff.id })
      .from(staff)
      .where(eq(staff.email, "qa-hq@cosmo.test"));
    if (cosmoStaffRows.length) {
      await db.delete(staffClassAssignments).where(
        inArray(
          staffClassAssignments.staffId,
          cosmoStaffRows.map((r) => r.id),
        ),
      );
    }
    const qaStaffRows = await db
      .select({ id: staff.id })
      .from(staff)
      .where(
        inArray(
          staff.email,
          QA_ACCOUNTS.map((a) => a.email),
        ),
      );
    const qaStaffIds = qaStaffRows.map((s) => s.id);
    if (qaStaffIds.length) {
      // audit_logs는 점검용 승인/내보내기 동작(QA-E04 등)이 만든다.
      await db
        .delete(auditLogs)
        .where(inArray(auditLogs.actorStaffId, qaStaffIds));
    }
    await db.delete(staff).where(
      inArray(
        staff.email,
        QA_ACCOUNTS.map((a) => a.email),
      ),
    );
    if (existingBranch) {
      await db.delete(classes).where(eq(classes.branchId, existingBranch.id));
      await db.delete(branches).where(eq(branches.id, existingBranch.id));
    }
    await db.delete(branches).where(eq(branches.name, OTHER_BRANCH_NAME));

    // 다시 넣기
    const [branch, otherBranch] = await db
      .insert(branches)
      .values([{ name: BRANCH_NAME }, { name: OTHER_BRANCH_NAME }])
      .returning({ id: branches.id });
    const branchId = branch!.id;
    const otherBranchId = otherBranch!.id;

    const [class1, class2] = await db
      .insert(classes)
      .values([
        {
          branchId,
          name: CLASS1_NAME,
          grade: "중1",
          weekday: CLASS_WEEKDAY.class1,
          track: "독해반",
        },
        {
          branchId,
          name: CLASS2_NAME,
          grade: "중2",
          weekday: CLASS_WEEKDAY.class2,
          track: "논리반",
        },
      ])
      .returning({ id: classes.id });
    const classIdByKey = { class1: class1!.id, class2: class2!.id };
    const today = todayInSeoul();

    const staffIdByEmail = new Map<string, string>();
    for (const account of QA_ACCOUNTS) {
      await ensureAuthUser(admin, account.email);
      const [row] = await db
        .insert(staff)
        .values({
          email: account.email,
          name: account.name,
          role: account.role,
          branchId:
            account.role === "hq_admin"
              ? null
              : account.branch === "other"
                ? otherBranchId
                : branchId,
          active: account.active ?? true,
        })
        .returning({ id: staff.id });
      staffIdByEmail.set(account.email, row!.id);
    }
    for (const account of QA_ACCOUNTS) {
      if (!account.classKey) continue;
      await db.insert(staffClassAssignments).values({
        staffId: staffIdByEmail.get(account.email)!,
        classId: classIdByKey[account.classKey],
      });
    }

    let absentStudentId: string | null = null;
    let absentClassId: string | null = null;
    let absentClassKey: "class1" | "class2" | null = null;
    let exportSampleStudentId: string | null = null;
    for (const spec of QA_STUDENTS) {
      const [row] = await db
        .insert(students)
        .values({
          branchId,
          name: spec.name,
          givenName: splitGivenName(spec.name),
          grade: spec.classKey === "class1" ? "중1" : "중2",
          status: spec.status ?? "enrolled",
        })
        .returning({ id: students.id });
      const studentId = row!.id;
      const classId = classIdByKey[spec.classKey];

      await db.insert(enrollments).values({
        studentId,
        classId,
        startDate: defaultEnrollmentStartDate(
          CLASS_WEEKDAY[spec.classKey],
          today,
        ),
      });

      if (spec.phone) {
        await db.insert(guardians).values({
          studentId,
          relation: "모",
          phone: spec.phone,
          isPrimary: true,
        });
      }

      if (spec.absent) {
        absentStudentId = studentId;
        absentClassId = classId;
        absentClassKey = spec.classKey;
      }
      if (spec.exportSample) {
        exportSampleStudentId = studentId;
      }
    }

    if (absentStudentId && absentClassId && absentClassKey) {
      const [week] = await db
        .insert(classWeeks)
        .values({
          classId: absentClassId,
          date: toDateOnly(
            classDatesAround(CLASS_WEEKDAY[absentClassKey], today, 0, 0)[0]!,
          ),
        })
        .returning({ id: classWeeks.id });
      await db.insert(lessonRecords).values({
        classWeekId: week!.id,
        studentId: absentStudentId,
        attendance: "absent",
        updatedBy: staffIdByEmail.get("qa-teacher2@cosmo.test"),
      });

      if (exportSampleStudentId) {
        const teacherStaffId = staffIdByEmail.get("qa-teacher2@cosmo.test");
        const [record] = await db
          .insert(lessonRecords)
          .values({
            classWeekId: week!.id,
            studentId: exportSampleStudentId,
            attendance: "present",
            memo: "점검용 수업 메모: 집중해서 참여함",
            updatedBy: teacherStaffId,
          })
          .returning({ id: lessonRecords.id });
        await db.insert(feedbackDrafts).values({
          lessonRecordId: record!.id,
          finalStrength: "점검용 강점 문장",
          finalImprove: "점검용 보완점 문장",
          finalComment: "점검용 총평 문장",
          status: "approved",
          writtenBy: teacherStaffId,
          approvedBy: teacherStaffId,
          approvedAt: new Date(),
        });
      }
    }

    console.log(
      `ok: 점검 지점 2(두 번째는 학생 없음), 반 2, 학생 ${QA_STUDENTS.length}, 계정 ${QA_ACCOUNTS.length}개를 다시 넣었습니다.`,
    );
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
